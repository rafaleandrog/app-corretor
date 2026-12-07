import { test } from 'node:test';
import assert from 'node:assert/strict';
import manifesto from '../manifesto.json';
import schema from '../schema.json';
import { rotas, webhooks, reagir } from '../backend/rotas';
import { limparLimites } from '../backend/publico';
import { atenderVisitante, limparContadoresAtendente } from '../backend/atendente';
import {
  CAMPANHA_ATENDENTE,
  conferirResposta,
  FRASES,
  historicoLimpo,
  LIMITE_FONTES_BYTES,
  montarFontes,
  RESPOSTAS_POR_CONVERSA,
  SCHEMA_ATENDENTE,
  validarAtendente,
} from '../comum/atendente';
import { BancoFalso, comServidor, type Ator } from './apoio';

// Atendente do site (#294; spike S1 na #293): regras puras, o handler do `wh` com IA falsa (resposta,
// honeypot, limites, relógio, falhas da IA), o listener, o lead pela conversa, as rotas do corretor e o
// isolamento entre contas. Nada do Negociador nem dado de fora da vitrine chega às fontes.

const UNICOS = {
  paginas_corretor: ['chave'],
  vitrine_publica: ['tipo+chave'],
  origens: ['canal+campanha'],
  contatos: ['telefone'],
  agentes_conta: ['modelo'],
  atendente_site: ['chave'],
  atendente_mensagens: ['evento_id'],
} as const;
const A: Ator = { usuario: 1, conta: 100, papeis: ['corretor'] };
const B: Ator = { usuario: 2, conta: 200, papeis: ['corretor'] };

let ingressos = 0;
const gerados: { webhook: string; conta: number }[] = [];
const revogados: { webhook: string; id: number }[] = [];
const shell = {
  gerarIngressoWh: async ({ webhook, contexto }: { webhook: string; contexto: { conta_id: number } }) => {
    ingressos++;
    gerados.push({ webhook, conta: contexto.conta_id });
    return { url: `https://corretor.exemplo/api/wh/portal_corretor/wh_${webhook}_${contexto.conta_id}_${ingressos}`, ingresso_id: ingressos, token: 'wh_x', expira_em: null };
  },
  revogarIngressoWh: async ({ webhook, ingresso_id }: { webhook: string; ingresso_id: number }) => {
    revogados.push({ webhook, id: ingresso_id });
    return { revogado: true };
  },
};

type Resposta = { resposta: string; imoveis_citados: string[]; sem_resposta: boolean; sugerir_contato: boolean };
/** `req.ia` falsa: a fila de respostas (ou erros), as chamadas e o estado do slot. */
function iaFalsa(opcoes: { efetivo?: boolean; atraso?: number } = {}) {
  const fila: (Resposta | Error)[] = [];
  const chamadas: any[] = [];
  return {
    fila,
    chamadas,
    estadoSlot: async (slot: string) => ({ pedido: slot, efetivo: opcoes.efetivo === false ? null : { slot, origem: 'global' }, backup: null }),
    consultar: async (o: any) => {
      chamadas.push(o);
      if (opcoes.atraso) await new Promise((r) => setTimeout(r, opcoes.atraso));
      const proxima = fila.shift() ?? { resposta: 'Tem, sim.', imoveis_citados: [], sem_resposta: false, sugerir_contato: false };
      if (proxima instanceof Error) throw proxima;
      return { dados: proxima, modelo: 'teste', tokens_entrada: 1200, tokens_saida: 80, duracao_ms: 5 };
    },
  };
}
const erroIa = (codigo: string) => Object.assign(new Error(codigo), { codigo });

const IMOVEL = (codigo: string, extra: Record<string, unknown> = {}) => ({
  codigo, titulo: `Casa ${codigo}`, tipo: 'casa', finalidade: 'venda', situacao: 'disponivel', preco_c: 145_000_000, condominio_c: 80_000, iptu_anual_c: 400_000,
  area_util_m2: 320, area_total_m2: 500, quartos: 4, suites: 2, banheiros: 3, vagas: 3, bairro: 'Jardim Botânico', cidade: 'Brasília', uf: 'DF',
  endereco: 'SMDB Conjunto 12 Casa 7', caracteristicas: ['Piscina', 'Churrasqueira'], descricao: 'Casa ampla com quintal.', fotos: [{ arquivo: 9, legenda: null }], ...extra,
});

/** Página da conta no ar na vitrine, com o Atendente ligado (direto no banco, como `sincronizarTudo` grava). */
function vitrineCom(banco: BancoFalso, conta: number, o: { ligado?: boolean; limite?: number; uso?: unknown; imoveis?: Record<string, unknown>[]; perguntas?: unknown[] } = {}) {
  banco.linhas('vitrine_publica').push({
    id: 9000 + conta, conta_id: 0, conta, tipo: 'pagina', chave: `pagina-${conta}`, codigo: null, publicado_em: new Date().toISOString(),
    dados: {
      nome: conta === 100 ? 'Ana Lima' : 'Bruno Reis',
      blocos: [{ tipo: 'apresentacao', ativo: true, texto: 'Atendo no Lago Sul.' }, { tipo: 'bairros', ativo: true, lista: ['Lago Sul'] }],
      atendente: o.ligado === false ? null : { ligado: true, saudacao: 'Oi!', url: 'https://x/wh', perguntas: o.perguntas ?? [{ pergunta: 'Aceita pet?', resposta: 'Depende do condomínio.' }], limite_dia: o.limite ?? 50 },
      atendente_uso: o.uso ?? null,
    },
  } as any);
  (o.imoveis ?? [IMOVEL(conta === 100 ? 'IM-A1' : 'IM-B1')]).forEach((im, n) =>
    banco.linhas('vitrine_publica').push({ id: 9100 + conta * 10 + n, conta_id: 0, conta, tipo: 'imovel', chave: `${conta}:${n + 1}`, codigo: im.codigo, publicado_em: new Date().toISOString(), dados: im } as any),
  );
}

/** Chama o handler do `wh` como a plataforma: contexto do ingresso, `dados` sem conta, IA e eventos. */
async function perguntar(banco: BancoFalso, conta: number | null, corpo: unknown, ia: any, ip = '10.1.0.1') {
  const publicados: { tipo: string; payload: any; opcoes: any }[] = [];
  const r: { status: number; corpo: any; res: any } = { status: 200, corpo: null, res: null };
  r.res = { status: (s: number) => ((r.status = s), r.res), json: (c: unknown) => ((r.corpo = c), r.res) };
  const req: any = {
    body: corpo, headers: {}, ip,
    wh: { webhook: 'atendente_site', modo: 'recorrente', ingresso_id: 1, contexto: conta ? { conta_id: conta } : null, contador_usos: 0, criado_por: 1 },
    eventos: { publicar: async (tipo: string, payload: any, o: any) => publicados.push({ tipo, payload, opcoes: o }) },
    dados: banco.dados(null),
    ia,
    arquivos: { url: async (id: number) => `/arq/${id}` },
  };
  await webhooks.atendente_site(req, r.res);
  return { status: r.status, corpo: r.corpo, publicados };
}

const zerar = () => {
  limparLimites();
  limparContadoresAtendente();
};

// ------------------------------------------------------------------------------------------------
// Regras puras

test('validarAtendente: saudação, até 20 pares, limites e frases em português', () => {
  const ok = validarAtendente({ saudacao: '  Oi!  ', perguntas: [{ pergunta: 'Aceita pet?', resposta: 'Depende.' }, { pergunta: '', resposta: '' }] });
  assert.deepEqual(ok, { ok: true, dados: { saudacao: 'Oi!', perguntas: [{ pergunta: 'Aceita pet?', resposta: 'Depende.' }] } }, 'par vazio é descartado');
  assert.deepEqual(validarAtendente({}), { ok: true, dados: { saudacao: null, perguntas: [] } });
  const ruim = validarAtendente({ saudacao: 'x'.repeat(201), perguntas: [{ pergunta: 'ok?', resposta: 'sim' }, { pergunta: 'p', resposta: 'r' }, { pergunta: 'Qual o prazo?', resposta: '' }] });
  assert.equal(ruim.ok, false);
  assert.deepEqual((ruim as any).erros, [
    'Saudação: até 200 caracteres.',
    'Pergunta 2: escreva a pergunta (de 3 a 200 caracteres).',
    'Pergunta 2: escreva a resposta (até 600 caracteres).',
    'Pergunta 3: escreva a resposta (até 600 caracteres).',
  ]);
  assert.match((validarAtendente({ perguntas: [{ pergunta: 'Qual?', resposta: 'x'.repeat(601) }] }) as any).erros[0], /Pergunta 1: escreva a resposta \(até 600/);
  const vinteUma = Array.from({ length: 21 }, (_, n) => ({ pergunta: `Pergunta ${n}`, resposta: 'Resposta' }));
  assert.deepEqual((validarAtendente({ perguntas: vinteUma }) as any).erros, ['Perguntas: até 20.']);
  assert.deepEqual((validarAtendente({ perguntas: 'x' }) as any).erros, ['Perguntas: envie uma lista.']);
});

test('montarFontes: só os campos permitidos, nunca endereço, proprietário ou comissão; até 40 KB e 60 imóveis', () => {
  const segredo = { ...IMOVEL('IM-1'), proprietario_nome: 'Hermengarda Proprietária', proprietario_id: 5, comissao_pct: 6, recuo_c: 120_000_000, notas: 'nota interna secreta', vigente_ate: '2099-01-01' };
  const f = montarFontes({ nome: 'Ana Lima', blocos: [{ tipo: 'apresentacao', ativo: true, texto: 'Atendo no Lago Sul.' }, { tipo: 'sobre', ativo: true, texto: 'Dez anos de mercado.' }, { tipo: 'bairros', ativo: true, lista: ['Lago Sul', 'Sudoeste'] }] }, [segredo], [{ pergunta: 'Aceita pet?', resposta: 'Depende do condomínio.' }]);
  for (const esperado of ['Ana Lima', 'Atendo no Lago Sul.', 'Dez anos de mercado.', 'Lago Sul, Sudoeste', 'P: Aceita pet?', 'R: Depende do condomínio.', 'Código IM-1', 'R$ 1.450.000', 'condomínio R$ 800/mês', 'IPTU R$ 4.000/ano', '4 quartos', '2 suítes', '3 vagas', 'Piscina', 'Casa ampla com quintal.', 'Jardim Botânico, Brasília']) {
    assert.ok(f.includes(esperado), `falta ${esperado}`);
  }
  for (const proibido of ['SMDB', 'Conjunto 12', 'Hermengarda', 'Proprietária', 'comiss', 'nota interna', '1.200.000', '2099', 'arquivo']) assert.ok(!f.toLowerCase().includes(proibido.toLowerCase()), `vazou ${proibido}`);
  // Até 15 características e 400 caracteres da descrição.
  const cheio = montarFontes({ nome: 'X', blocos: [] }, [IMOVEL('IM-2', { caracteristicas: Array.from({ length: 30 }, (_, n) => `Item${n}`), descricao: 'd'.repeat(2000) })], []);
  assert.ok(cheio.includes('Item14') && !cheio.includes('Item15'));
  assert.ok(cheio.includes('d'.repeat(400)) && !cheio.includes('d'.repeat(401)));
  // 200 imóveis grandes: no máximo 60, e o texto não passa de 40 KB.
  const muitos = Array.from({ length: 200 }, (_, n) => IMOVEL(`IM-${n}`, { descricao: 'Descrição longa '.repeat(40) }));
  const grande = montarFontes({ nome: 'X', blocos: [] }, muitos, []);
  assert.ok(new TextEncoder().encode(grande).length <= LIMITE_FONTES_BYTES, 'cabe em 40 KB');
  assert.ok(grande.includes('Código IM-0') && !grande.includes('Código IM-60;'), 'os mais recentes primeiro, até 60');
  const leves = montarFontes({ nome: 'X', blocos: [] }, Array.from({ length: 80 }, (_, n) => ({ codigo: `L-${n}` })), []);
  assert.equal((leves.match(/Código L-/g) ?? []).length, 60);
  assert.match(montarFontes(null, [], []), /Nenhum imóvel publicado/);
});

test('conferirResposta: só códigos da conta, até 3, resposta cortada e a frase pronta sem resposta', () => {
  const c = conferirResposta({ resposta: 'r'.repeat(900), imoveis_citados: ['IM-1', 'IM-B', 'IM-1', 'IM-2', 'IM-3', 'IM-4'], sem_resposta: false, sugerir_contato: false }, ['IM-1', 'IM-2', 'IM-3', 'IM-4'], 'Ana');
  assert.equal(c.resposta.length, 600);
  assert.deepEqual(c.imoveis_citados, ['IM-1', 'IM-2', 'IM-3'], 'IM-B não é da conta; repetido sai');
  assert.equal(c.sugerir_contato, false);
  const sem = conferirResposta({ resposta: 'Acho que sim', imoveis_citados: ['IM-1'], sem_resposta: true, sugerir_contato: false }, ['IM-1'], 'Ana');
  assert.deepEqual(sem, { resposta: FRASES.semResposta('Ana'), imoveis_citados: [], sem_resposta: true, sugerir_contato: true });
  assert.equal(conferirResposta({ resposta: '  ' }, [], 'Ana').resposta, FRASES.semResposta('Ana'));
  assert.equal(conferirResposta(null, [], '').resposta, 'Essa eu não sei responder com certeza. Quer deixar seu contato para o corretor te responder?');
  assert.deepEqual(SCHEMA_ATENDENTE.required, ['resposta', 'imoveis_citados', 'sem_resposta', 'sugerir_contato']);
  assert.equal(SCHEMA_ATENDENTE.properties.resposta.maxLength, 600);
  assert.equal(historicoLimpo(Array.from({ length: 12 }, (_, n) => ({ de: n % 2 ? 'atendente' : 'visitante', texto: `f${n}` }))).length, 8);
  assert.deepEqual(historicoLimpo([{ de: 'sistema', texto: 'x' }, { de: 'visitante', texto: '' }, 'x']), []);
});

test('manifesto e schema: slot, webhook com mensagem e histórico descartados do log, evento, campo conversa e tabelas segregadas', () => {
  assert.deepEqual((manifesto.ia.slots as any).atendente, { titulo: 'Atendente do site', base: 'barato', descricao: 'Respostas automáticas aos visitantes da Minha Página' });
  const wh = (manifesto.webhooks as any).atendente_site;
  assert.equal(wh.modo, 'recorrente');
  assert.equal(wh.campos.mensagem.descartar, true);
  assert.equal(wh.campos.historico.descartar, true);
  assert.equal(wh.campos.site.descartar, true);
  assert.notEqual(wh.campos.conversa.descartar, true, 'o id da conversa fica no log (não é conteúdo)');
  assert.equal((manifesto.webhooks as any).formulario_lead.campos.conversa.tipo, 'string');
  const ev = (manifesto.eventos as any).atendente_respondeu;
  assert.deepEqual(ev.campos, ['conversa', 'pergunta', 'resposta', 'sem_resposta', 'imoveis_citados', 'tokens_entrada', 'tokens_saida']);
  assert.equal(ev.segregado_por_conta, true);
  for (const t of ['atendente_site', 'atendente_mensagens']) {
    const def = (schema.tabelas as any)[t];
    assert.equal(def.segregada_por_conta, true, t);
    assert.equal(def.acesso_externo, 'restrito', t);
  }
  assert.equal((schema.tabelas as any).atendente_mensagens.colunas.evento_id.unico, true);
});

// ------------------------------------------------------------------------------------------------
// O handler do `wh`

test('handler: responde na hora com os imóveis citados e publica o evento na conta do ingresso', async () => {
  zerar();
  const banco = new BancoFalso(UNICOS as any);
  vitrineCom(banco, 100, { imoveis: [IMOVEL('IM-A1'), IMOVEL('IM-A2')] });
  vitrineCom(banco, 200);
  const ia = iaFalsa();
  ia.fila.push({ resposta: 'Tem a IM-A1, com 4 quartos.', imoveis_citados: ['IM-A1', 'IM-B1', 'INVENTADO'], sem_resposta: false, sugerir_contato: true });
  const r = await perguntar(banco, 100, { conversa: 'c-aaaaaaaaaaaaaaaa', mensagem: 'Tem casa de 4 quartos?', historico: [{ de: 'visitante', texto: 'Oi' }, { de: 'atendente', texto: 'Oi!' }], imovel_codigo: 'IM-A2' }, ia);
  assert.equal(r.status, 200, JSON.stringify(r.corpo));
  assert.equal(r.corpo.resposta, 'Tem a IM-A1, com 4 quartos.');
  assert.deepEqual(r.corpo.imoveis, [{ codigo: 'IM-A1', titulo: 'Casa IM-A1', preco_c: 145_000_000, bairro: 'Jardim Botânico', capa: '/arq/9' }], 'só o código da conta');
  assert.equal(r.corpo.sugerir_contato, true);
  assert.equal(r.corpo.restantes_conversa, 7);
  assert.deepEqual(r.publicados, [{
    tipo: 'atendente_respondeu',
    payload: { conversa: 'c-aaaaaaaaaaaaaaaa', pergunta: 'Tem casa de 4 quartos?', resposta: 'Tem a IM-A1, com 4 quartos.', sem_resposta: false, imoveis_citados: ['IM-A1'], tokens_entrada: 1200, tokens_saida: 80 },
    opcoes: { conta_id: 100 },
  }]);
  // A consulta: slot `atendente`, JSON Schema, cache e as fontes da conta A (nada da B).
  const c = ia.chamadas[0];
  assert.equal(c.slot, 'atendente');
  assert.equal(c.cache, true);
  assert.deepEqual(c.schema, SCHEMA_ATENDENTE);
  assert.ok(c.instrucoes_sistema.includes('Código IM-A1') && c.instrucoes_sistema.includes('Aceita pet?'));
  assert.ok(!c.instrucoes_sistema.includes('IM-B1') && !c.instrucoes_sistema.includes('Bruno'), 'nada da conta B');
  assert.ok(!c.instrucoes_sistema.includes('SMDB'), 'endereço não entra');
  assert.match(c.contexto, /Visitante: Oi\nAssistente: Oi!/);
  assert.match(c.contexto, /ficha do imóvel IM-A2/);
  assert.match(c.contexto, /Pergunta do visitante: Tem casa de 4 quartos\?$/);
});

test('handler: honeypot, 422, 404 sem conta ou desligado, 429 no 11º pedido do minuto', async () => {
  zerar();
  const banco = new BancoFalso(UNICOS as any);
  vitrineCom(banco, 100);
  vitrineCom(banco, 200, { ligado: false });
  const ia = iaFalsa();
  const robo = await perguntar(banco, 100, { conversa: 'c-aaaaaaaaaaaaaaaa', mensagem: 'oi', site: 'http://spam' }, ia);
  assert.deepEqual([robo.status, robo.corpo, robo.publicados.length, ia.chamadas.length], [200, { ok: true, resposta: null }, 0, 0]);
  for (const corpo of [{ conversa: 'C-MAIUSCULA-123', mensagem: 'oi' }, { conversa: 'curta', mensagem: 'oi' }, { conversa: 'c-aaaaaaaaaaaaaaaa', mensagem: '   ' }, { conversa: 'c-aaaaaaaaaaaaaaaa', mensagem: 'x'.repeat(501) }, {}]) {
    const r = await perguntar(banco, 100, corpo, ia, '10.2.0.1');
    assert.equal(r.status, 422, JSON.stringify(corpo));
    assert.equal(r.corpo.codigo, 'DADOS_INVALIDOS');
  }
  assert.equal((await perguntar(banco, null, { conversa: 'c-aaaaaaaaaaaaaaaa', mensagem: 'oi' }, ia)).status, 404);
  const desligado = await perguntar(banco, 200, { conversa: 'c-aaaaaaaaaaaaaaaa', mensagem: 'oi' }, ia);
  assert.deepEqual([desligado.status, desligado.corpo.codigo, desligado.corpo.mensagem], [404, 'ATENDENTE_INDISPONIVEL', 'O assistente não está disponível.']);
  assert.equal((await perguntar(banco, 300, { conversa: 'c-aaaaaaaaaaaaaaaa', mensagem: 'oi' }, ia)).status, 404, 'conta sem página');
  assert.equal(ia.chamadas.length, 0);
  // 10 por minuto por origem e conta: o 11º é 429; outra origem segue.
  zerar();
  for (let n = 0; n < 10; n++) assert.equal((await perguntar(banco, 100, { conversa: `c-conversa-${n}xx`, mensagem: 'oi' }, ia, '10.3.0.1')).status, 200);
  const onze = await perguntar(banco, 100, { conversa: 'c-conversa-zzzz', mensagem: 'oi' }, ia, '10.3.0.1');
  assert.deepEqual([onze.status, onze.corpo.codigo, onze.corpo.mensagem, onze.publicados.length], [429, 'MUITAS_PERGUNTAS', 'Muitas perguntas seguidas. Espere um minuto.', 0]);
  assert.equal((await perguntar(banco, 100, { conversa: 'c-conversa-zzzz', mensagem: 'oi' }, ia, '10.3.0.2')).status, 200);
  assert.equal((await perguntar(banco, 100, { conversa: 'c-aaaaaaaaaaaaaaaa', mensagem: 'oi\u0000' }, ia, '10.3.0.3')).status, 422, 'byte nulo');
});

test('handler: teto do dia (memória e atendente_uso da vitrine) e 8 respostas por conversa', async () => {
  zerar();
  const banco = new BancoFalso(UNICOS as any);
  vitrineCom(banco, 100, { limite: 3 });
  const ia = iaFalsa();
  for (let n = 0; n < 3; n++) assert.equal((await perguntar(banco, 100, { conversa: `c-dia-${n}xxxxx`, mensagem: 'oi' }, ia, `10.4.0.${n}`)).publicados.length, 1);
  const quarta = await perguntar(banco, 100, { conversa: 'c-dia-9xxxxx', mensagem: 'oi' }, ia, '10.4.0.9');
  assert.deepEqual([quarta.status, quarta.corpo.pausado, quarta.corpo.sugerir_contato, quarta.corpo.resposta, quarta.publicados.length], [200, true, true, FRASES.tetoDoDia('Ana Lima'), 0]);
  assert.equal(ia.chamadas.length, 3, 'a quarta não chama a IA');
  // Outro processo (memória zerada): o uso publicado na vitrine barra do mesmo jeito; de ontem, não.
  zerar();
  const dia = new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' });
  const pagina = banco.linhas('vitrine_publica').find((l: any) => l.tipo === 'pagina' && l.conta === 100)!;
  pagina.dados.atendente_uso = { dia, respostas: 3 };
  assert.equal((await perguntar(banco, 100, { conversa: 'c-dia-xxxxxxxx', mensagem: 'oi' }, ia)).corpo.pausado, true);
  pagina.dados.atendente_uso = { dia: '2000-01-01', respostas: 3 };
  assert.equal((await perguntar(banco, 100, { conversa: 'c-dia-yyyyyyyy', mensagem: 'oi' }, ia)).publicados.length, 1);
  // Conversa: 8 respostas; a 9ª oferece o contato, sem IA.
  zerar();
  pagina.dados.atendente.limite_dia = 300;
  for (let n = 0; n < 8; n++) assert.equal((await perguntar(banco, 100, { conversa: 'c-longa-conversa', mensagem: `p${n}` }, ia, `10.5.0.${n}`)).publicados.length, 1);
  const nona = await perguntar(banco, 100, { conversa: 'c-longa-conversa', mensagem: 'p9' }, ia, '10.5.0.9');
  assert.deepEqual([nona.corpo.resposta, nona.corpo.sugerir_contato, nona.corpo.restantes_conversa, nona.publicados.length], [FRASES.fimDaConversa, true, 0, 0]);
  // Histórico que já traz as 16 falas (outro processo): também fecha.
  const historico = Array.from({ length: 16 }, (_, n) => ({ de: n % 2 ? 'atendente' : 'visitante', texto: `f${n}` }));
  assert.equal((await perguntar(banco, 100, { conversa: 'c-outra-conversa', mensagem: 'mais', historico }, ia, '10.5.1.1')).corpo.resposta, FRASES.fimDaConversa);
});

test('handler: perguntas simultâneas não passam do teto do dia nem das 8 por conversa, e a vaga volta quando a IA falha', async () => {
  zerar();
  const dia = new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' });
  const banco = new BancoFalso(UNICOS as any);
  vitrineCom(banco, 100, { limite: 2, uso: { dia, respostas: 1 } });
  const lenta = iaFalsa({ atraso: 30 });
  const lote = await Promise.all([0, 1, 2].map((n) => perguntar(banco, 100, { conversa: `c-par-dia-${n}xxxxx`, mensagem: 'oi' }, lenta, `10.8.0.${n}`)));
  assert.equal(lote.filter((r) => r.publicados.length === 1).length, 1, 'só 1 vaga sobrava no dia');
  assert.equal(lote.filter((r) => r.corpo.pausado === true && r.corpo.resposta === FRASES.tetoDoDia('Ana Lima')).length, 2);
  assert.equal(lenta.chamadas.length, 1, 'as que não têm vaga nem chamam a IA');
  // A vaga reservada por quem falhou volta: com a IA caindo na que reservou, a seguinte (sequencial) responde.
  zerar();
  const falha = iaFalsa({ atraso: 30 });
  falha.fila.push(erroIa('ERRO_PROVEDOR'));
  const par = await Promise.all([0, 1].map((n) => perguntar(banco, 100, { conversa: `c-par-ia-${n}xxxxxxx`, mensagem: 'oi' }, falha, `10.8.1.${n}`)));
  assert.equal(par.filter((r) => r.corpo.resposta === FRASES.falhou).length, 1, 'a que reservou primeiro falhou');
  assert.equal(par.filter((r) => r.publicados.length === 1).length, 0, 'a outra estava sem vaga (1 de 1 restante, reservada pela que falhou)');
  const depois = await perguntar(banco, 100, { conversa: 'c-par-ia-9xxxxxxx', mensagem: 'oi' }, falha, '10.8.1.9');
  assert.equal(depois.publicados.length, 1, 'a vaga voltou');
  const outra = await perguntar(banco, 100, { conversa: 'c-par-ia-8xxxxxxx', mensagem: 'oi' }, falha, '10.8.1.8');
  assert.equal(outra.corpo.pausado, true, 'e o teto continua valendo depois');
  // Conversa: 9 perguntas ao mesmo tempo, só 8 respondem.
  zerar();
  banco.linhas('vitrine_publica').find((l: any) => l.tipo === 'pagina' && l.conta === 100)!.dados.atendente.limite_dia = 300;
  const mesma = iaFalsa({ atraso: 30 });
  const nove = await Promise.all(Array.from({ length: 9 }, (_, n) => perguntar(banco, 100, { conversa: 'c-par-conversa1', mensagem: `p${n}` }, mesma, `10.8.2.${n}`)));
  assert.equal(nove.filter((r) => r.publicados.length === 1).length, RESPOSTAS_POR_CONVERSA);
  assert.equal(nove.filter((r) => r.corpo.resposta === FRASES.fimDaConversa).length, 1);
  // A IA falha na conversa cheia de reservas: a vaga volta e uma pergunta seguinte responde.
  zerar();
  const quebra = iaFalsa();
  quebra.fila.push(erroIa('RATE_LIMIT'));
  assert.equal((await perguntar(banco, 100, { conversa: 'c-par-conversa2', mensagem: 'a' }, quebra, '10.8.3.1')).corpo.resposta, FRASES.falhou);
  const ok = iaFalsa();
  for (let n = 0; n < RESPOSTAS_POR_CONVERSA; n++) assert.equal((await perguntar(banco, 100, { conversa: 'c-par-conversa2', mensagem: `b${n}` }, ok, `10.8.4.${n}`)).publicados.length, 1, `resposta ${n + 1} depois da falha`);
});

test('handler: relógio de 20 s estourado, SLOT_NAO_CONFIGURADO, RATE_LIMIT e slot sem efetivo viram frase pronta, sem evento', async () => {
  zerar();
  const banco = new BancoFalso(UNICOS as any);
  vitrineCom(banco, 100);
  const corpo = { conversa: 'c-relogio-xxxxxx', mensagem: 'oi' };
  // Relógio: a IA demora 80 ms e o relógio do teste é 20 ms (o do app é 20 s).
  const lenta = iaFalsa({ atraso: 80 });
  const req: any = { dados: banco.dados(null), ia: lenta };
  const r = await atenderVisitante(req, 100, corpo as any, 20);
  assert.deepEqual([r.status, r.corpo.resposta, r.corpo.sugerir_contato, r.evento], [200, FRASES.falhou, true, undefined]);
  for (const codigo of ['SLOT_NAO_CONFIGURADO', 'RATE_LIMIT', 'ERRO_PROVEDOR']) {
    const ia = iaFalsa();
    ia.fila.push(erroIa(codigo));
    const x = await perguntar(banco, 100, corpo, ia, `10.6.0.${codigo.length}`);
    assert.deepEqual([x.status, x.corpo.resposta, x.publicados.length], [200, FRASES.falhou, 0], codigo);
  }
  const semSlot = iaFalsa({ efetivo: false });
  const s = await perguntar(banco, 100, corpo, semSlot, '10.6.1.1');
  assert.deepEqual([s.corpo.resposta, s.publicados.length, semSlot.chamadas.length], [FRASES.iaIndisponivel('Ana Lima'), 0, 0]);
  const sem = await perguntar(banco, 100, corpo, undefined, '10.6.1.2');
  assert.equal(sem.corpo.resposta, FRASES.iaIndisponivel('Ana Lima'), 'sem req.ia');
  // Erro sem código é bug e sobe.
  const bug = iaFalsa();
  bug.fila.push(new Error('bug'));
  await assert.rejects(perguntar(banco, 100, corpo, bug, '10.6.1.3'));
  // `sem_resposta`: a frase com o nome e o pedido de contato, e o evento sai (a IA foi usada).
  const ia = iaFalsa();
  ia.fila.push({ resposta: 'Não sei', imoveis_citados: [], sem_resposta: true, sugerir_contato: false });
  const nao = await perguntar(banco, 100, corpo, ia, '10.6.1.4');
  assert.deepEqual([nao.corpo.resposta, nao.corpo.sugerir_contato, nao.publicados[0].payload.sem_resposta], [FRASES.semResposta('Ana Lima'), true, true]);
});

// ------------------------------------------------------------------------------------------------
// Listener e lead

test('listener: uma linha por evento, a reentrega não duplica e o uso do dia vai à vitrine', async () => {
  const banco = new BancoFalso(UNICOS as any);
  vitrineCom(banco, 100);
  const ctx = banco.ctxSistema([{ id: 100, nome: 'A' }, { id: 200, nome: 'B' }]);
  const payload = { conversa: 'c-lista-xxxxxxxx', pergunta: 'Aceita pet?', resposta: 'Depende do condomínio.', sem_resposta: false, imoveis_citados: ['IM-A1'], tokens_entrada: 1000, tokens_saida: 50 };
  await reagir.atendente_respondeu({ id: 701, payload, conta_id: 100, criado_em: new Date() }, ctx);
  await reagir.atendente_respondeu({ id: 701, payload, conta_id: 100, criado_em: new Date() }, ctx);
  await reagir.atendente_respondeu({ id: 702, payload: { ...payload, pergunta: 'E o IPTU?' }, conta_id: 100 }, ctx);
  const linhas = banco.linhas('atendente_mensagens');
  assert.equal(linhas.length, 2, 'reentrega não duplica');
  assert.deepEqual([linhas[0].conta_id, linhas[0].conversa, linhas[0].evento_id, linhas[0].tokens_entrada, linhas[0].contato_id ?? null], [100, 'c-lista-xxxxxxxx', 701, 1000, null]);
  const uso = banco.linhas('vitrine_publica').find((l: any) => l.tipo === 'pagina' && l.conta === 100)!.dados.atendente_uso;
  assert.deepEqual(uso, { dia: new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' }), respostas: 2 });
  // Sem conta, sem id ou com conversa estranha: nada.
  await reagir.atendente_respondeu({ id: 703, payload, conta_id: null }, ctx);
  await reagir.atendente_respondeu({ payload, conta_id: 100 }, ctx);
  await reagir.atendente_respondeu({ id: 704, payload: { ...payload, conversa: 'X' }, conta_id: 100 }, ctx);
  assert.equal(banco.linhas('atendente_mensagens').length, 2);
});

test('lead pela conversa: origem campanha "Atendente do site", linha do tempo e as mensagens ligadas ao cliente', async () => {
  zerar();
  const banco = new BancoFalso(UNICOS as any);
  const ctx = banco.ctxSistema([{ id: 100, nome: 'A' }]);
  await banco.dados(100).criar('perfis_corretor', { usuario_id: 1, nome_profissional: 'Ana', ativo: true });
  const conversa = 'c-virou-cliente1';
  for (const id of [801, 802]) {
    await reagir.atendente_respondeu({ id, payload: { conversa, pergunta: 'Tem casa?', resposta: 'Tem.', sem_resposta: false, imoveis_citados: [], tokens_entrada: 1, tokens_saida: 1 }, conta_id: 100 }, ctx);
  }
  await reagir.atendente_respondeu({ id: 803, payload: { conversa: 'c-outra-conversa', pergunta: 'Oi', resposta: 'Oi', sem_resposta: false, imoveis_citados: [], tokens_entrada: 1, tokens_saida: 1 }, conta_id: 100 }, ctx);
  // O handler do formulário aceita a `conversa` e a leva no evento.
  const publicados: any[] = [];
  const res: any = { status: () => res, json: () => res };
  await webhooks.formulario_lead({ body: { nome: 'Carla Mendes', telefone: '61988887777', consentimento: true, mensagem: 'Pelo Atendente do site: Tem casa?', conversa }, headers: {}, ip: '10.7.0.1', wh: { contexto: { conta_id: 100 }, criado_por: 1 }, eventos: { publicar: async (tipo: string, payload: any, o: any) => publicados.push({ tipo, payload, o }) } } as any, res);
  assert.equal(publicados[0].payload.conversa, conversa);
  await webhooks.formulario_lead({ body: { nome: 'Sem Conversa', telefone: '61988880000', consentimento: true, conversa: 'INVALIDA!' }, headers: {}, ip: '10.7.0.2', wh: { contexto: { conta_id: 100 }, criado_por: 1 }, eventos: { publicar: async (tipo: string, payload: any, o: any) => publicados.push({ tipo, payload, o }) } } as any, res);
  assert.equal(publicados[1].payload.conversa, null, 'conversa fora do formato vira null');
  await reagir.lead_recebido({ id: 900, payload: publicados[0].payload, conta_id: 100 }, ctx);
  const contato = banco.linhas('contatos').find((c: any) => c.nome === 'Carla Mendes')!;
  const origem = banco.linhas('origens').find((o: any) => o.id === contato.origem_id)!;
  assert.deepEqual([origem.canal, origem.campanha], ['pagina', CAMPANHA_ATENDENTE]);
  const lt = banco.linhas('linha_do_tempo').find((l: any) => l.contato_id === contato.id && l.tipo === 'lead.recebido')!;
  assert.equal(lt.resumo, 'Veio pelo Atendente do site: Tem casa?');
  assert.equal(lt.dados.conversa, conversa);
  const msgs = banco.linhas('atendente_mensagens');
  assert.deepEqual(msgs.filter((m: any) => m.conversa === conversa).map((m: any) => m.contato_id), [contato.id, contato.id]);
  assert.equal(msgs.find((m: any) => m.conversa === 'c-outra-conversa')!.contato_id ?? null, null, 'outra conversa fica como estava');
  // Lead sem conversa: a origem de sempre (canal página, sem campanha).
  await reagir.lead_recebido({ id: 901, payload: publicados[1].payload, conta_id: 100 }, ctx);
  const outro = banco.linhas('contatos').find((c: any) => c.nome === 'Sem Conversa')!;
  assert.equal(banco.linhas('origens').find((o: any) => o.id === outro.origem_id)!.campanha ?? null, null);
});

test('resposta depois do lead, na mesma conversa, nasce ligada ao contato; contato que já existia não recebe a conversa', async () => {
  zerar();
  const banco = new BancoFalso(UNICOS as any);
  const ctx = banco.ctxSistema([{ id: 100, nome: 'A' }]);
  await banco.dados(100).criar('perfis_corretor', { usuario_id: 1, nome_profissional: 'Ana', ativo: true });
  const conversa = 'c-depois-do-lead';
  const resp = (id: number, c = conversa) => reagir.atendente_respondeu({ id, payload: { conversa: c, pergunta: 'Tem casa?', resposta: 'Tem.', sem_resposta: false, imoveis_citados: [], tokens_entrada: 1, tokens_saida: 1 }, conta_id: 100 }, ctx);
  await resp(1001);
  await reagir.lead_recebido({ id: 1100, payload: { nome: 'Davi Souza', telefone: '61977776666', mensagem: 'Pelo Atendente do site: Tem casa?', conversa, origem: 'atendente' }, conta_id: 100 }, ctx);
  const davi = banco.linhas('contatos').find((c: any) => c.nome === 'Davi Souza')!;
  await resp(1002);
  await resp(1003, 'c-outra-do-lead');
  const msgs = banco.linhas('atendente_mensagens');
  assert.deepEqual(msgs.filter((m: any) => m.conversa === conversa).map((m: any) => m.contato_id), [davi.id, davi.id]);
  assert.equal(msgs.find((m: any) => m.evento_id === 1003)!.contato_id ?? null, null, 'outra conversa continua sem contato');
  // Telefone que já é de um cliente: o contato não recebe a conversa, nem antes nem depois.
  const existente = await banco.dados(100).criar('contatos', { nome: 'Eva Dias', telefone: '61966665555' });
  const c2 = 'c-contato-antigo';
  await resp(1004, c2);
  await reagir.lead_recebido({ id: 1101, payload: { nome: 'Eva', telefone: '61966665555', mensagem: 'x', conversa: c2, origem: 'atendente' }, conta_id: 100 }, ctx);
  await resp(1005, c2);
  assert.deepEqual(banco.linhas('atendente_mensagens').filter((m: any) => m.conversa === c2).map((m: any) => m.contato_id ?? null), [null, null]);
  assert.ok(existente.id);
});

// ------------------------------------------------------------------------------------------------
// Rotas do corretor

async function publicar(ator: Ator, banco: BancoFalso, endereco: string) {
  await comServidor(rotas, ator, banco, shell, async (chamar) => {
    const inicial = (await chamar('GET', '/pagina')).corpo;
    assert.equal((await chamar('PUT', '/pagina', { ...inicial.pagina, endereco, nome_exibicao: endereco })).status, 200);
    assert.equal((await chamar('POST', '/pagina/publicar')).status, 200);
  });
}

const atendenteDe = async (chamar: any) => (await chamar('GET', '/agentes')).corpo.agentes.find((a: any) => a.modelo === 'atendente_site');

test('rotas: GET /agentes mostra o Atendente; PATCH liga só com a Página no ar, gera o ingresso uma vez e confere o limite', async () => {
  const banco = new BancoFalso(UNICOS as any);
  gerados.length = 0;
  revogados.length = 0;
  const ia = iaFalsa();
  const comIa: Ator = { ...A, extras: { ia } };
  await comServidor(rotas, comIa, banco, shell, async (chamar) => {
    const a = await atendenteDe(chamar);
    assert.equal(a.estado, 'desligado');
    assert.equal(a.bloqueio, 'pagina_fora_do_ar');
    assert.deepEqual(a.limite, { dia: 50, usados_hoje: 0, min: 1, max: 300 });
    assert.deepEqual(a.uso_mes, { tokens: 0, tokens_completo: true, custo_reais: null });
    assert.deepEqual(a.contexto_liberado, ['Imóveis publicados na Página', 'Textos da Página (Apresentação e Sobre mim)', 'Bairros que você atende', 'Suas perguntas e respostas']);
    assert.ok(a.nunca_entra.includes('Propostas, negociações e o seu mandato') && a.nunca_entra.includes('Endereço exato dos imóveis'));
    assert.deepEqual(a.permissoes.map((p: any) => [p.rotulo, p.valor, p.editavel]), [
      ['Responder visitantes', 'Faz sozinho', false],
      ['Criar cliente', 'Só quando o visitante deixa o contato', false],
      ['Combinar preço, visita ou reserva', 'Nunca (passa para você)', false],
    ]);
    const fora = await chamar('PATCH', '/agentes/atendente_site', { ligado: true, versao: 0 });
    assert.deepEqual([fora.status, fora.corpo.codigo, fora.corpo.mensagem], [422, 'PAGINA_FORA_DO_AR', 'Publique a Página antes de ligar o Atendente.']);
    for (const limite_dia of [0, 301, 1.5]) assert.equal((await chamar('PATCH', '/agentes/atendente_site', { limite_dia, versao: 0 })).corpo.codigo, 'CAMPO_INVALIDO', String(limite_dia));
    assert.equal((await chamar('PATCH', '/agentes/atendente_site', { permissoes: { responder_visitantes: 'pergunta_antes' }, versao: 0 })).status, 422, 'permissões fixas');
  });
  await publicar(A, banco, 'ana-atendente');
  await comServidor(rotas, comIa, banco, shell, async (chamar) => {
    assert.equal((await atendenteDe(chamar)).bloqueio, null);
    const ligado = await chamar('PATCH', '/agentes/atendente_site', { ligado: true, limite_dia: 120, versao: 0 });
    assert.equal(ligado.status, 200, JSON.stringify(ligado.corpo));
    assert.deepEqual([ligado.corpo.estado, ligado.corpo.limite.dia, ligado.corpo.versao], ['ligado', 120, 1]);
    assert.equal((await chamar('PATCH', '/agentes/atendente_site', { ligado: false, versao: 1 })).corpo.estado, 'desligado');
    assert.equal((await chamar('PATCH', '/agentes/atendente_site', { ligado: true, versao: 2 })).corpo.estado, 'ligado');
    assert.equal((await chamar('PATCH', '/agentes/atendente_site', { ligado: true, versao: 0 })).status, 409, 'versão velha');
  });
  assert.equal(gerados.filter((g) => g.webhook === 'atendente_site').length, 1, 'ligar de novo reaproveita o ingresso');
  assert.deepEqual(gerados.find((g) => g.webhook === 'atendente_site'), { webhook: 'atendente_site', conta: 100 });
  // A vitrine leva o Atendente ligado (com saudação padrão, url e limite); desligado, `null`.
  const pagina = () => banco.linhas('vitrine_publica').find((l: any) => l.tipo === 'pagina' && l.conta === 100)!.dados;
  assert.equal(pagina().atendente.ligado, true);
  assert.match(pagina().atendente.url, /wh_atendente_site_100_/);
  assert.equal(pagina().atendente.limite_dia, 120);
  assert.equal(pagina().atendente.saudacao, 'Oi! Posso tirar dúvidas sobre os imóveis desta página.');
  assert.deepEqual(pagina().atendente_uso.respostas, 0);
  // A prévia não leva o endereço.
  await comServidor(rotas, comIa, banco, shell, async (chamar) => {
    const previa = (await chamar('GET', '/pagina/previa')).corpo.pagina;
    assert.deepEqual([previa.atendente.ligado, previa.atendente.url], [true, null]);
    assert.equal((await chamar('PATCH', '/agentes/atendente_site', { ligado: false, versao: 3 })).status, 200);
  });
  assert.equal(pagina().atendente, null, 'desligado: a vitrine não leva o Atendente');
  // Tirar do ar revoga o endereço; publicar de novo, com ele ligado, gera outro.
  await comServidor(rotas, comIa, banco, shell, async (chamar) => {
    assert.equal((await chamar('PATCH', '/agentes/atendente_site', { ligado: true, versao: 4 })).status, 200);
    assert.equal((await chamar('POST', '/pagina/despublicar')).status, 200);
  });
  assert.ok(revogados.some((r) => r.webhook === 'atendente_site'));
  assert.equal(banco.linhas('atendente_site')[0].url, null);
  await comServidor(rotas, comIa, banco, shell, async (chamar) => {
    assert.equal((await chamar('POST', '/pagina/publicar')).status, 200);
  });
  assert.equal(gerados.filter((g) => g.webhook === 'atendente_site').length, 2);
  assert.match(pagina().atendente.url, /wh_atendente_site_100_/);
  // IA não liberada na instância: o bloqueio diz isso.
  await comServidor(rotas, { ...A, extras: { ia: iaFalsa({ efetivo: false }) } }, banco, shell, async (chamar) => {
    const a = await atendenteDe(chamar);
    assert.deepEqual([a.bloqueio, a.ia_disponivel], ['ia_indisponivel', false]);
  });
});

test('rotas: ajustes, testar (sem gravar e sem contar), histórico das conversas e uma conversa; negociador recebe 403', async () => {
  zerar();
  const banco = new BancoFalso(UNICOS as any);
  await publicar(A, banco, 'ana-ajustes');
  const ia = iaFalsa();
  await comServidor(rotas, { ...A, extras: { ia } }, banco, shell, async (chamar) => {
    assert.deepEqual((await chamar('GET', '/agentes/atendente_site/ajustes')).corpo, { saudacao: null, saudacao_padrao: 'Oi! Posso tirar dúvidas sobre os imóveis desta página.', perguntas: [] });
    const ruim = await chamar('PUT', '/agentes/atendente_site/ajustes', { perguntas: [{ pergunta: 'x', resposta: 'y' }] });
    assert.deepEqual([ruim.status, ruim.corpo.codigo], [422, 'DADOS_INVALIDOS']);
    assert.ok(ruim.corpo.detalhes.length);
    const salvo = await chamar('PUT', '/agentes/atendente_site/ajustes', { saudacao: 'Olá!', perguntas: [{ pergunta: 'Aceita pet?', resposta: 'Depende do condomínio.' }] });
    assert.equal(salvo.status, 200);
    assert.equal((await chamar('PUT', '/agentes/atendente_site/ajustes', { saudacao: 'Olá de novo!', perguntas: [{ pergunta: 'Aceita pet?', resposta: 'Depende do condomínio.' }] })).status, 200);
    assert.equal(banco.linhas('atendente_site').length, 1, 'uma linha por conta');
    assert.equal((await chamar('GET', '/agentes/atendente_site/ajustes')).corpo.saudacao, 'Olá de novo!');
    // Ligado e com a Página no ar, as perguntas vão à vitrine.
    const a = await atendenteDe(chamar);
    assert.equal((await chamar('PATCH', '/agentes/atendente_site', { ligado: true, versao: a.versao })).status, 200);
    const vit = banco.linhas('vitrine_publica').find((l: any) => l.tipo === 'pagina' && l.conta === 100)!.dados;
    assert.deepEqual([vit.atendente.saudacao, vit.atendente.perguntas], ['Olá de novo!', [{ pergunta: 'Aceita pet?', resposta: 'Depende do condomínio.' }]]);
    // Testar: com as perguntas ainda não salvas; não grava nem conta.
    ia.fila.push({ resposta: 'Aceita gatos.', imoveis_citados: [], sem_resposta: false, sugerir_contato: false });
    const t = await chamar('POST', '/agentes/atendente_site/testar', { mensagem: 'Aceita gato?', perguntas: [{ pergunta: 'Aceita gato?', resposta: 'Aceita gatos.' }] });
    assert.deepEqual(t.corpo, { disponivel: true, resposta: 'Aceita gatos.', imoveis: [], sem_resposta: false });
    assert.ok(ia.chamadas.at(-1).instrucoes_sistema.includes('P: Aceita gato?'), 'as perguntas do corpo');
    assert.equal(banco.linhas('atendente_mensagens').length, 0, 'testar não grava');
    assert.equal((await atendenteDe(chamar)).limite.usados_hoje, 0, 'testar não conta');
    assert.equal((await chamar('POST', '/agentes/atendente_site/testar', { mensagem: '' })).status, 422);
    assert.equal((await chamar('GET', '/agentes/atendente_site/historico')).corpo.itens.length, 0);
  });
  // Duas conversas pelo listener; uma vira cliente.
  const ctx = banco.ctxSistema([{ id: 100, nome: 'A' }]);
  const contato = await banco.dados(100).criar('contatos', { nome: 'Carla Mendes', telefone: '+5561988887777' });
  let ev = 1000;
  const fala = (conversa: string, pergunta: string, quando: string, sem = false) =>
    reagir.atendente_respondeu({ id: ++ev, payload: { conversa, pergunta, resposta: 'r', sem_resposta: sem, imoveis_citados: [], tokens_entrada: 100, tokens_saida: 10 }, conta_id: 100, criado_em: quando }, ctx);
  // Segundos atrás, não horas: com "uma hora atrás" o teste quebrava logo depois da meia-noite de Brasília
  // (a fala caía no dia anterior e saía de `usados_hoje`). A ordem das três falas é a mesma.
  await fala('c-primeira-conv', 'Tem casa?', new Date(Date.now() - 3000).toISOString());
  await fala('c-primeira-conv', 'E o preço?', new Date(Date.now() - 2000).toISOString(), true);
  await fala('c-segunda-conv', 'Aceita pet?', new Date(Date.now() - 1000).toISOString());
  for (const m of banco.linhas('atendente_mensagens').filter((x: any) => x.conversa === 'c-primeira-conv')) m.contato_id = contato.id;
  await comServidor(rotas, { ...A, extras: { ia } }, banco, shell, async (chamar) => {
    const h = (await chamar('GET', '/agentes/atendente_site/historico')).corpo;
    assert.deepEqual(h.itens.map((i: any) => [i.conversa, i.primeira_pergunta, i.respostas, i.sem_resposta, i.contato]), [
      ['c-segunda-conv', 'Aceita pet?', 1, 0, null],
      ['c-primeira-conv', 'Tem casa?', 2, 1, { id: contato.id, nome: 'Carla Mendes' }],
    ]);
    assert.equal(h.itens[1].rotulo, '“Tem casa?” · 2 respostas · virou cliente');
    assert.equal(h.total, 2);
    const a = await atendenteDe(chamar);
    assert.equal(a.limite.usados_hoje, 3);
    assert.deepEqual(a.uso_mes.tokens, 330);
    const c = (await chamar('GET', '/agentes/atendente_site/conversas/c-primeira-conv')).corpo;
    assert.deepEqual(c.falas.map((f: any) => [f.pergunta, f.sem_resposta]), [['Tem casa?', false], ['E o preço?', true]]);
    assert.equal((await chamar('GET', '/agentes/atendente_site/conversas/c-nao-existe-1')).status, 404);
    assert.equal((await chamar('GET', '/agentes/atendente_site/conversas/INVALIDA')).status, 404);
  });
  // Papéis: negociador, operação e sem papel não alcançam nada do Atendente.
  for (const papeis of [['negociador'], ['operacao'], []]) {
    await comServidor(rotas, { usuario: 7, conta: 100, papeis, extras: { ia } }, banco, shell, async (chamar) => {
      for (const [m, c, corpo] of [['GET', '/agentes/atendente_site/ajustes'], ['PUT', '/agentes/atendente_site/ajustes', {}], ['POST', '/agentes/atendente_site/testar', { mensagem: 'oi' }], ['GET', '/agentes/atendente_site/historico'], ['GET', '/agentes/atendente_site/conversas/c-primeira-conv'], ['PATCH', '/agentes/atendente_site', { ligado: false, versao: 1 }]] as const) {
        assert.equal((await chamar(m, c, corpo)).status, 403, `${papeis.join(',') || 'sem papel'} ${m} ${c}`);
      }
    });
  }
});

test('isolamento: a conta B não lê ajustes, uso nem conversas da A; o ingresso da A só fala pela A', async () => {
  zerar();
  const banco = new BancoFalso(UNICOS as any);
  await publicar(A, banco, 'ana-isola');
  await publicar(B, banco, 'bruno-isola');
  const ia = iaFalsa();
  await comServidor(rotas, { ...A, extras: { ia } }, banco, shell, async (chamar) => {
    await chamar('PUT', '/agentes/atendente_site/ajustes', { saudacao: 'Segredo da Ana', perguntas: [{ pergunta: 'Pergunta da Ana', resposta: 'Resposta da Ana' }] });
    const a = await atendenteDe(chamar);
    await chamar('PATCH', '/agentes/atendente_site', { ligado: true, versao: a.versao });
  });
  const ctx = banco.ctxSistema([{ id: 100, nome: 'A' }, { id: 200, nome: 'B' }]);
  await reagir.atendente_respondeu({ id: 1, payload: { conversa: 'c-conversa-da-ana', pergunta: 'p', resposta: 'r', sem_resposta: false, imoveis_citados: [], tokens_entrada: 5, tokens_saida: 5 }, conta_id: 100 }, ctx);
  // A vitrine da B ganha um imóvel; a pergunta pelo ingresso da A não o vê.
  banco.linhas('vitrine_publica').push({ id: 99_999, conta_id: 0, conta: 200, tipo: 'imovel', chave: '200:1', codigo: 'IM-DO-BRUNO', publicado_em: new Date().toISOString(), dados: IMOVEL('IM-DO-BRUNO') } as any);
  ia.fila.push({ resposta: 'Tem o IM-DO-BRUNO', imoveis_citados: ['IM-DO-BRUNO'], sem_resposta: false, sugerir_contato: false });
  const r = await perguntar(banco, 100, { conversa: 'c-visitante-xxxx', mensagem: 'O que tem?' }, ia);
  assert.deepEqual(r.corpo.imoveis, [], 'código de outra conta não sai');
  assert.ok(!ia.chamadas.at(-1).instrucoes_sistema.includes('IM-DO-BRUNO'), 'as fontes da A não têm o imóvel da B');
  assert.deepEqual(r.publicados.map((p) => p.opcoes), [{ conta_id: 100 }]);
  await comServidor(rotas, { ...B, extras: { ia } }, banco, shell, async (chamar) => {
    const aj = (await chamar('GET', '/agentes/atendente_site/ajustes')).corpo;
    assert.deepEqual([aj.saudacao, aj.perguntas], [null, []], 'B não vê os ajustes da A');
    assert.equal((await chamar('GET', '/agentes/atendente_site/conversas/c-conversa-da-ana')).status, 404, 'conversa da A é "não encontrada" para B');
    assert.deepEqual((await chamar('GET', '/agentes/atendente_site/historico')).corpo.itens, []);
    const b = await atendenteDe(chamar);
    assert.deepEqual([b.estado, b.limite.usados_hoje, b.uso_mes.tokens], ['desligado', 0, 0]);
  });
  // A tabela é segregada: lida pelo `req.dados` de B, nenhuma linha da A.
  assert.deepEqual((await banco.dados(200).listar('atendente_mensagens', { por_pagina: 50 })).dados, []);
  assert.deepEqual((await banco.dados(200).listar('atendente_site', { por_pagina: 50 })).dados, []);
  // A página da B (Atendente desligado) recusa perguntas.
  assert.equal((await perguntar(banco, 200, { conversa: 'c-visitante-yyyy', mensagem: 'oi' }, ia, '10.9.9.9')).status, 404);
});
