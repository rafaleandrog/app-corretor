import { test } from 'node:test';
import assert from 'node:assert/strict';
import manifesto from '../manifesto.json';
import { rotas } from '../backend/rotas';
import { chaveDoPasso } from '../backend/agentes-servico';
import { certezaDoPlano, corrigirDestino, textoComValor, validarMovimentoDoAgente, validarPlano } from '../comum/agentes-servico';
import { trilha } from '../comum/envelope';
import { BancoFalso, comServidor, type Ator, type Unico } from './apoio';

// B11 (#371): as rotas dos agentes como usuários de serviço. Porteiro, Mensageiro e Negociador são usuários
// externos da conta, cada um com o seu role (`porteiro`, `mensageiro`, `negociador_ia`); a rota decide por
// `rolesApp`. Um caso por persona: o que cada uma lê, o que devolve, o que nunca vê, o que fica com o
// corretor, a idempotência e o isolamento entre contas.

const UNICOS: Record<string, Unico[]> = {
  contatos: ['telefone'],
  acoes_agente: ['chave_idempotencia'],
  conversas: [{ colunas: ['contato_id'], onde: [{ coluna: 'removido_em', operador: 'nulo' }] }],
};
const A = 100;
const B = 200;
const semEfeito = async () => undefined;
const EXTRAS = { eventos: { publicar: semEfeito, agendar: semEfeito, cancelar: semEfeito }, notificacoes: { enviar: semEfeito, criar: semEfeito, notificar: semEfeito } };
const ator = (usuario: number, conta: number, papeis: string[], extra: Partial<Ator> = {}): Ator => ({ usuario, conta, papeis, extras: EXTRAS, ...extra });
const PORTEIRO = ator(51, A, ['porteiro']);
const MENSAGEIRO = ator(52, A, ['mensageiro']);
const NEGOCIADOR_IA = ator(53, A, ['negociador_ia']);
const CORRETOR = ator(1, A, ['corretor']);
const NEGOCIADOR_PESSOA = ator(3, A, ['negociador']);
const ADMIN = ator(8, A, [], { nivel: 'admin' });
const PORTEIRO_B = ator(61, B, ['porteiro']);
const MENSAGEIRO_B = ator(62, B, ['mensageiro']);
const NEGOCIADOR_IA_B = ator(63, B, ['negociador_ia']);

// Valores marcados do mandato: se aparecerem numa resposta a quem não é o Negociador, é vazamento.
const MANDATO = { preco_pedido_c: 150_000_000, alvo_c: 141_357_913, recuo_c: 132_468_024, batna_vendedor: 'BATNA-MARCADA-alugar-ao-vizinho' };
const MARCAS = [String(MANDATO.alvo_c), String(MANDATO.recuo_c), String(MANDATO.alvo_c / 100), String(MANDATO.recuo_c / 100), 'BATNA-MARCADA', '"recuo_c"', '"alvo_c"', '"batna_vendedor"'];
const semMandato = (corpo: unknown, onde: string) => {
  const t = JSON.stringify(corpo);
  for (const m of MARCAS) assert.ok(!t.includes(m), `${onde}: devolveu ${m}`);
};

type Ids = { contato: number; outro: number; imovel: number; negocio: number; negociacao: number; negociacao_corretor: number; mensagem: number; conversa: number };

/** Uma conta com cliente, imóvel, conversa com uma mensagem de entrada e duas negociações: uma da IA e uma do corretor. */
async function semearConta(banco: BancoFalso, conta: number, rotulo: string): Promise<Ids> {
  const d = banco.dados(conta);
  const contato = await d.criar('contatos', { nome: `Fernanda ${rotulo}`, telefone: `+55619${conta}0001`, email: `f${conta}@exemplo.com`, papeis: 'comprador', responsavel_id: conta === A ? 1 : 2, observacoes: `NOTA-PRIVADA-${rotulo}`, temperatura: 'morno', perfil_busca: { quartos: 3 } });
  const outro = await d.criar('contatos', { nome: `Paulo ${rotulo}`, telefone: `+55619${conta}0002`, papeis: 'comprador', responsavel_id: conta === A ? 1 : 2 });
  const imovel = await d.criar('imoveis', { codigo: `IM-${rotulo}`, titulo: `Apto ${rotulo}`, tipo: 'apartamento', situacao: 'ativo', preco_c: 150_000_000, bairro: 'Asa Norte', cidade: 'Brasília', endereco: `SQN 1 ${rotulo}`, proprietario_id: outro.id, publicado_pagina: true });
  const negocio = await d.criar('negocios', { contato_id: outro.id, titulo: `Compra ${rotulo}`, imovel_id: imovel.id, pipeline: 'compra', comissao_pct: 5 });
  const negociacao = await d.criar('negociacoes', { codigo: `NEG-${rotulo}`, negocio_id: negocio.id, imovel_id: imovel.id, contato_id: outro.id, estado: 'ativa', conduzida_por: 'ia', rodadas: 1 });
  const mandato = await d.criar('mandatos_negociacao', { negociacao_id: negociacao.id, ...MANDATO, concessoes: [], passo_max_pct: 0.03, rodadas_max: 5, validade: '2099-12-31', autonomia: 'pergunta_antes', versao: 1 });
  await d.atualizar('negociacoes', negociacao.id, { mandato_id: mandato.id });
  await d.criar('propostas', { negociacao_id: negociacao.id, rodada: 1, direcao: 'comprador', autor_tipo: 'cliente', valor_c: 130_000_000, canal: 'portal', estado: 'registrada' });
  const negocio2 = await d.criar('negocios', { contato_id: contato.id, titulo: `Outra ${rotulo}`, pipeline: 'compra' });
  const negociacao_corretor = await d.criar('negociacoes', { codigo: `NEG-C-${rotulo}`, negocio_id: negocio2.id, imovel_id: imovel.id, contato_id: contato.id, estado: 'perdida', conduzida_por: 'corretor', rodadas: 0 });
  const conversa = await d.criar('conversas', { contato_id: contato.id, canal: 'portal', atendido_por: 'humano', estado: 'aberta', nao_lidas: 0, nao_entendidas: 0, ultima_mensagem_em: new Date().toISOString() });
  const mensagem = await d.criar('mensagens', { conversa_id: conversa.id, contato_id: contato.id, direcao: 'entrada', autor_tipo: 'contato', canal: 'portal', tipo: 'texto', conteudo: `O ${rotulo} aceita financiamento?`, em: new Date().toISOString() });
  banco.linhas('vitrine_publica').push({ id: 90_000 + conta, conta, tipo: 'imovel', chave: `${conta}:${imovel.id}`, codigo: `IM-${rotulo}`, dados: { codigo: `IM-${rotulo}`, titulo: `Apto ${rotulo}`, tipo: 'apartamento', bairro: 'Asa Norte', cidade: 'Brasília', preco_c: 150_000_000, quartos: 3 } } as any);
  return { contato: contato.id, outro: outro.id, imovel: imovel.id, negocio: negocio.id, negociacao: negociacao.id, negociacao_corretor: negociacao_corretor.id, mensagem: mensagem.id, conversa: conversa.id };
}

let chaves = 0;
/** Um envelope na conta, no estado pedido, com a parte do app (remetente, refs, ponteiro da entrada). */
async function envelope(banco: BancoFalso, conta: number, ids: Ids, extra: Record<string, unknown> = {}) {
  return banco.dados(conta).criar('acoes_agente', {
    versao: 1, chave_idempotencia: `teste:${++chaves}`, recebido_em: new Date().toISOString(), remetente: { papel: 'cliente', contato_id: ids.contato },
    canal: 'portal_cliente', evento_fonte: { tipo: 'acao_cliente_recebida', id: chaves }, refs: { contato_id: ids.contato, imovel_id: ids.imovel },
    entrada_ref: { tabela: 'mensagens', id: ids.mensagem }, tipo_acao: 'escalar', estado: 'a_classificar', agente: 'app', titulo: 'Entrada', sensibilidade: [],
    ...extra,
  });
}

async function cenario() {
  const banco = new BancoFalso(UNICOS);
  const a = await semearConta(banco, A, 'Alfa');
  const b = await semearConta(banco, B, 'Bravo');
  return { banco, a, b };
}

const CLASSIFICACAO = { intencao: 'pedir_informacao', tipo_acao: 'responder', urgencia: 'hoje', sensibilidade: [], destino: 'mensageiro', certeza: 'alta', resumo: 'Quer saber se aceita financiamento.' };
const PLANO = { passos: [{ tipo_acao: 'responder', parametros: { texto: 'Olá, Fernanda! Aceita sim, posso te explicar como funciona.' }, fontes_citadas: ['imoveis_publicos'] }], precisa_aprovacao: false, motivo: 'Primeira resposta.', certeza: 'alta' };
const delegar = async (banco: BancoFalso, conta: number, verbo: string) => {
  const valores = { ligado: true, permissoes: { [verbo]: { delegado: true, por_id: 1, em: new Date().toISOString() } }, versao: 1 };
  // B12: o sinal do Mensageiro já pode ter criado a linha dele (a mesma, única por conta e modelo).
  const ja = banco.linhas('agentes_conta').find((l) => l.conta_id === conta && l.modelo === 'mensageiro');
  return ja ? banco.dados(conta).atualizar('agentes_conta', Number(ja.id), valores) : banco.dados(conta).criar('agentes_conta', { modelo: 'mensageiro', ...valores });
};
const linha = (banco: BancoFalso, tabela: string, id: number) => banco.linhas(tabela).find((l) => l.id === id)!;
// B12: a linha da persona em `agentes_conta` (sinal e uso do dia) muda a cada chamada dela: o retrato deixa
// essa tabela de fora (o isolamento dela tem teste próprio em `isolamento.test.ts`).
const retrato = (banco: BancoFalso) => JSON.stringify([...banco.tabelas].filter(([t]) => t !== 'agentes_conta'));

// ---------- Puro ----------

test('B11 puro: plano e movimento fora do JSON Schema são recusados; o destino é corrigido pelas regras', () => {
  assert.equal(validarPlano(PLANO).ok, true);
  assert.equal(validarPlano({ ...PLANO, extra: 1 }).ok, false);
  assert.equal(validarPlano({ ...PLANO, passos: [] }).ok, false);
  assert.equal(validarPlano({ ...PLANO, passos: [{ tipo_acao: 'publicar', parametros: {} }] }).ok, false, 'publicar fica fora do plano');
  assert.equal(validarPlano({ ...PLANO, passos: [{ tipo_acao: 'responder', parametros: { texto: 'x' }, fontes_citadas: ['mandato'] }] }).ok, false);
  assert.equal(validarPlano({ ...PLANO, passos: [{ tipo_acao: 'responder', parametros: { recuo_c: 1 } }] }).ok, false, 'campo a mais em parametros');
  assert.equal(validarMovimentoDoAgente({ envelope_id: 1, movimento: 'contraproposta', contraproposta: { valor_c: 140_000_000 } }).ok, true);
  assert.equal(validarMovimentoDoAgente({ envelope_id: 1, movimento: 'aceitar_tudo' }).ok, false);
  assert.equal(validarMovimentoDoAgente({ envelope_id: 1, movimento: 'contraproposta' }).ok, false, 'contraproposta sem valor');
  assert.equal(validarMovimentoDoAgente({ movimento: 'pedir_informacao' }).ok, false, 'sem envelope_id');
  const base = { intencao: 'pedir_informacao', tipo_acao: 'responder', sensibilidade: [], certeza: 'alta' } as const;
  const sem = { papel: 'cliente', negociacao: null };
  assert.equal(corrigirDestino(base, sem), 'mensageiro');
  assert.equal(corrigirDestino({ ...base, sensibilidade: ['juridico'] }, sem), 'humano');
  assert.equal(corrigirDestino({ ...base, certeza: 'baixa' }, sem), 'humano');
  assert.equal(corrigirDestino({ ...base, tipo_acao: 'registrar' }, sem), 'nenhum');
  assert.equal(corrigirDestino({ ...base, tipo_acao: 'negociar' }, sem), 'humano', 'sem negociação da IA, preço é do corretor');
  assert.equal(corrigirDestino({ ...base, tipo_acao: 'negociar' }, { papel: 'cliente', negociacao: 'ia' }), 'negociador');
  assert.equal(corrigirDestino(base, { papel: 'cliente', negociacao: 'outro' }), 'humano', 'um atendente por vez');
  assert.equal(corrigirDestino(base, { papel: 'visitante', negociacao: null }), 'humano', 'visitante: o Atendente responde');
  assert.equal(corrigirDestino({ ...base, intencao: 'pedir_pessoa' }, sem), 'humano');
  assert.equal(textoComValor('Fica R$ 1.300.000 à vista'), true);
  assert.equal(textoComValor('Dou 5% de desconto'), true);
  assert.equal(textoComValor('Aceita financiamento, sim.'), false);
  assert.equal(certezaDoPlano('alta', 'media'), 'media');
  assert.equal(certezaDoPlano(null, undefined), null);
  const t = trilha({ canal: 'portal_cliente', tipo_acao: 'responder', estado: 'proposta', agente: 'mensageiro', certeza: 'alta', classificado_por: { nivel: 'porteiro', tipo_acao: 'responder', certeza: 'alta' } }, 'Fernanda');
  assert.deepEqual(t.map((p) => p.quem), ['cliente', 'porteiro', 'mensageiro', 'voce']);
  assert.equal(t[1].texto, 'classificou responder · certeza alta');
  assert.equal(t[2].texto, 'preparou a resposta');
});

// ---------- Manifesto ----------

test('B11 manifesto: os três roles externos de escrita e as 9 ferramentas na categoria agentes, uma subcategoria por persona', () => {
  const m = manifesto as unknown as { roles_externos: { escrita: Record<string, string> }; rotas: Record<string, { rota: string; categoria?: string; subcategoria?: string; classe?: string; destrutiva?: boolean }> };
  for (const r of ['corretor', 'negociador', 'porteiro', 'mensageiro', 'negociador_ia']) assert.ok(m.roles_externos.escrita[r], r);
  const dos = Object.entries(m.rotas).filter(([, d]) => d.categoria === 'agentes');
  assert.deepEqual(Object.fromEntries(dos.map(([n, d]) => [n, `${d.subcategoria} ${d.rota}`])), {
    agentes_porteiro_fila_ler: 'porteiro GET /agentes/porteiro/fila',
    agentes_envelope_classificar: 'porteiro PATCH /agentes/envelopes/:id/classificacao',
    agentes_mensageiro_fila_ler: 'mensageiro GET /agentes/mensageiro/fila',
    agentes_envelope_contexto_ler: 'mensageiro GET /agentes/envelopes/:id/contexto',
    agentes_imoveis_buscar: 'mensageiro GET /agentes/imoveis',
    agentes_envelope_planejar: 'mensageiro POST /agentes/envelopes/:id/plano',
    agentes_negociador_fila_ler: 'negociador GET /agentes/negociador/fila',
    agentes_negociacao_ler: 'negociador GET /agentes/negociacoes/:id',
    agentes_negociacao_movimento: 'negociador POST /agentes/negociacoes/:id/movimento',
  });
  // O plano pode falar com o cliente sozinho (delegado); a classificação leva o envelope a um estado que
  // nenhuma ferramenta desfaz (mcp.md: "na dúvida, marque"). As duas são destrutivas.
  assert.deepEqual(dos.filter(([, d]) => d.destrutiva).map(([n]) => n).sort(), ['agentes_envelope_classificar', 'agentes_envelope_planejar']);
  // As quatro listas paginam no contrato do SDK (mcp.md § Listas paginadas): `limite` e `cursor`.
  const paginadas = dos.filter(([, d]) => (d as { campos?: Record<string, unknown> }).campos?.cursor).map(([n]) => n).sort();
  assert.deepEqual(paginadas, ['agentes_imoveis_buscar', 'agentes_mensageiro_fila_ler', 'agentes_negociador_fila_ler', 'agentes_porteiro_fila_ler']);
  for (const n of paginadas) assert.ok((m.rotas[n] as { campos?: Record<string, unknown> }).campos?.limite, n);
  // A decisão de "Para você" segue fora do MCP (decisão 7): o Meu agente e as personas não aprovam.
  for (const rota of ['POST /para-voce/:id/decidir', 'POST /para-voce/:id/desfazer', 'GET /para-voce']) {
    const d = Object.values(m.rotas).find((x) => x.rota === rota);
    assert.equal(d?.classe, 'auxiliar_de_tela', rota);
  }
});

const FERRAMENTAS = (async (ids: Ids, env: number) => [
  ['GET', '/agentes/porteiro/fila'], ['PATCH', `/agentes/envelopes/${env}/classificacao`, CLASSIFICACAO],
  ['GET', '/agentes/mensageiro/fila'], ['GET', `/agentes/envelopes/${env}/contexto`], ['GET', '/agentes/imoveis'], ['POST', `/agentes/envelopes/${env}/plano`, PLANO],
  ['GET', '/agentes/negociador/fila'], ['GET', `/agentes/negociacoes/${ids.negociacao}`], ['POST', `/agentes/negociacoes/${ids.negociacao}/movimento`, { envelope_id: env, movimento: 'pedir_informacao' }],
] as [string, string, unknown?][]);

test('B11 papel: corretor, negociador humano, admin do app e cliente recebem 403 nas 9 rotas dos agentes, sem mexer em nada', async () => {
  const { banco, a } = await cenario();
  const env = await envelope(banco, A, a);
  const antes = retrato(banco);
  for (const quem of [CORRETOR, NEGOCIADOR_PESSOA, ADMIN, ator(4, A, [])]) {
    await comServidor(rotas, quem, banco, {}, async (chamar) => {
      for (const [metodo, caminho, corpo] of await FERRAMENTAS(a, env.id)) {
        const r = await chamar(metodo, caminho, corpo);
        assert.equal(r.status, 403, `${quem.papeis.join(',') || quem.nivel || 'sem papel'} ${metodo} ${caminho}: ${r.status}`);
      }
    });
  }
  assert.equal(retrato(banco), antes);
});

test('B11 papel: o corretor e o negociador humano não perdem acesso; as personas não alcançam as rotas do corretor', async () => {
  const { banco, a } = await cenario();
  await comServidor(rotas, CORRETOR, banco, {}, async (chamar) => {
    for (const c of ['/contatos', '/para-voce', '/agentes', `/negociacoes/${a.negociacao}`]) assert.equal((await chamar('GET', c)).status, 200, c);
  });
  for (const p of [PORTEIRO, MENSAGEIRO, NEGOCIADOR_IA]) {
    await comServidor(rotas, p, banco, {}, async (chamar) => {
      for (const c of ['/contatos', `/contatos/${a.contato}`, '/para-voce', '/agentes', '/negociacoes', `/negociacoes/${a.negociacao}`, `/negociacoes/${a.negociacao}/mandato`, '/imoveis', '/conversas', '/inicio']) {
        const r = await chamar('GET', c);
        assert.equal(r.status, 403, `${p.papeis[0]} GET ${c}: ${r.status}`);
      }
    });
  }
});

// ---------- Porteiro ----------

test('B11 Porteiro: a fila traz a entrada (texto de terceiro) e só o nome do imóvel; nada de ficha, mandato ou outras conversas', async () => {
  const { banco, a } = await cenario();
  const env = await envelope(banco, A, a);
  await envelope(banco, A, a, { estado: 'escalada' });
  await comServidor(rotas, PORTEIRO, banco, {}, async (chamar) => {
    const r = await chamar('GET', '/agentes/porteiro/fila');
    assert.equal(r.status, 200);
    assert.equal(r.corpo.total, 1);
    const item = r.corpo.itens[0];
    assert.equal(item.id, env.id);
    assert.deepEqual(item.entrada, { texto: 'O Alfa aceita financiamento?', de_terceiro: true, aviso: item.entrada.aviso });
    assert.deepEqual(item.imovel_citado, { codigo: 'IM-Alfa', titulo: 'Apto Alfa' });
    const t = JSON.stringify(r.corpo);
    for (const proibido of ['Fernanda', 'NOTA-PRIVADA', '+55619', 'Asa Norte', 'Bravo']) assert.ok(!t.includes(proibido), proibido);
    semMandato(r.corpo, 'fila do Porteiro');
    // O Porteiro não lê o contexto, a busca, a negociação nem planeja.
    for (const [m, c, corpo] of [['GET', `/agentes/envelopes/${env.id}/contexto`], ['GET', '/agentes/imoveis'], ['GET', `/agentes/negociacoes/${a.negociacao}`], ['POST', `/agentes/envelopes/${env.id}/plano`, PLANO], ['GET', '/agentes/mensageiro/fila']] as [string, string, unknown?][]) {
      assert.equal((await chamar(m, c, corpo)).status, 403, c);
    }
  });
});

test('B11 Porteiro: classificação válida passa ao Mensageiro; reenvio não gera outra ação; outra é 409; fora do schema é 422 sem mudar o estado', async () => {
  const { banco, a } = await cenario();
  const env = await envelope(banco, A, a);
  const env2 = await envelope(banco, A, a);
  await comServidor(rotas, PORTEIRO, banco, {}, async (chamar) => {
    const ruim = await chamar('PATCH', `/agentes/envelopes/${env2.id}/classificacao`, { ...CLASSIFICACAO, tipo_acao: 'aceitar_tudo', conta_id: 200 });
    assert.equal(ruim.status, 422);
    assert.ok(ruim.corpo.detalhes.length >= 2);
    assert.equal(linha(banco, 'acoes_agente', env2.id).estado, 'a_classificar', 'fora do schema: o envelope fica como estava');
    const r = await chamar('PATCH', `/agentes/envelopes/${env.id}/classificacao`, CLASSIFICACAO);
    assert.equal(r.status, 200, JSON.stringify(r.corpo));
    assert.deepEqual(r.corpo, { id: env.id, estado: 'a_planejar', destino: 'mensageiro' });
    const l = linha(banco, 'acoes_agente', env.id);
    assert.equal(l.agente, 'porteiro');
    assert.equal(l.classificado_por.nivel, 'porteiro');
    assert.equal(l.classificado_por.usuario_id, PORTEIRO.usuario);
    // Nenhum id vem do agente: refs e remetente continuam os do app.
    assert.deepEqual(l.refs, { contato_id: a.contato, imovel_id: a.imovel });
    assert.deepEqual(l.remetente, { papel: 'cliente', contato_id: a.contato });
    const antes = retrato(banco);
    const de_novo = await chamar('PATCH', `/agentes/envelopes/${env.id}/classificacao`, CLASSIFICACAO);
    assert.equal(de_novo.status, 200);
    assert.equal(de_novo.corpo.repetida, true);
    assert.equal(retrato(banco), antes, 'a mesma classificação não grava de novo');
    assert.equal((await chamar('PATCH', `/agentes/envelopes/${env.id}/classificacao`, { ...CLASSIFICACAO, tipo_acao: 'qualificar' })).status, 409);
  });
});

test('B11 Porteiro: o app corrige o destino (jurídico, preço com negociação da IA) e faz o verbo automático', async () => {
  const { banco, a } = await cenario();
  const juridico = await envelope(banco, A, a);
  const preco = await envelope(banco, A, a, { refs: { contato_id: a.outro }, remetente: { papel: 'cliente', contato_id: a.outro } });
  const registro = await envelope(banco, A, a);
  await comServidor(rotas, PORTEIRO, banco, {}, async (chamar) => {
    const j = await chamar('PATCH', `/agentes/envelopes/${juridico.id}/classificacao`, { ...CLASSIFICACAO, sensibilidade: ['juridico'] });
    assert.deepEqual([j.corpo.estado, j.corpo.destino], ['escalada', 'humano']);
    assert.match(linha(banco, 'acoes_agente', juridico.id).por_que_parou, /jurídico/);
    const p = await chamar('PATCH', `/agentes/envelopes/${preco.id}/classificacao`, { ...CLASSIFICACAO, intencao: 'falar_preco', tipo_acao: 'negociar', sensibilidade: ['preco'], destino: 'mensageiro' });
    assert.deepEqual([p.corpo.estado, p.corpo.destino], ['a_planejar', 'negociador']);
    assert.equal(linha(banco, 'acoes_agente', preco.id).refs.negociacao_id, a.negociacao, 'a negociação é achada pelo app');
    const r = await chamar('PATCH', `/agentes/envelopes/${registro.id}/classificacao`, { ...CLASSIFICACAO, intencao: 'social', tipo_acao: 'registrar', destino: 'nenhum' });
    assert.deepEqual([r.corpo.estado, r.corpo.destino], ['executada', 'nenhum']);
    const lt = banco.linhas('linha_do_tempo').filter((x) => x.contato_id === a.contato && x.tipo === 'agente.registro');
    assert.equal(lt.length, 1);
  });
});

// ---------- Mensageiro ----------

async function classificado(banco: BancoFalso, ids: Ids, extra: Record<string, unknown> = {}) {
  return envelope(banco, A, ids, {
    estado: 'a_planejar', destino: 'mensageiro', agente: 'porteiro', intencao: 'pedir_informacao', tipo_acao: 'responder', urgencia: 'hoje', certeza: 'alta',
    resumo: 'Quer saber se aceita financiamento.', classificado_por: { nivel: 'porteiro', usuario_id: 51, tipo_acao: 'responder', certeza: 'alta' }, ...extra,
  });
}

test('B11 Mensageiro: o contexto traz a ficha daquele cliente sem notas privadas, a conversa dele e nada do mandato; não lê o mandato (403)', async () => {
  const { banco, a } = await cenario();
  const env = await classificado(banco, a);
  const doPorteiro = await envelope(banco, A, a);
  await comServidor(rotas, MENSAGEIRO, banco, {}, async (chamar) => {
    const f = await chamar('GET', '/agentes/mensageiro/fila');
    assert.deepEqual(f.corpo.itens.map((i: any) => i.id), [env.id]);
    const r = await chamar('GET', `/agentes/envelopes/${env.id}/contexto`);
    assert.equal(r.status, 200);
    assert.equal(r.corpo.contato.nome, 'Fernanda Alfa');
    assert.equal(r.corpo.entrada.texto, 'O Alfa aceita financiamento?');
    assert.equal(r.corpo.conversa.length, 1);
    assert.equal(r.corpo.imovel_citado.codigo, 'IM-Alfa');
    const t = JSON.stringify(r.corpo);
    for (const proibido of ['NOTA-PRIVADA', '+55619', 'exemplo.com', 'comissao', 'SQN 1', 'Paulo']) assert.ok(!t.includes(proibido), proibido);
    semMandato(r.corpo, 'contexto do Mensageiro');
    // Envelope que não foi destinado a ele: "não encontrado".
    assert.equal((await chamar('GET', `/agentes/envelopes/${doPorteiro.id}/contexto`)).status, 404);
    // Mandato e negociação: 403 (o role não alcança).
    assert.equal((await chamar('GET', `/agentes/negociacoes/${a.negociacao}`)).status, 403);
    assert.equal((await chamar('GET', `/negociacoes/${a.negociacao}/mandato`)).status, 403);
    const im = await chamar('GET', '/agentes/imoveis?q=alfa');
    assert.equal(im.status, 200);
    assert.deepEqual(im.corpo.itens.map((i: any) => i.codigo), ['IM-Alfa']);
    assert.ok(!JSON.stringify(im.corpo).includes('SQN'), 'sem endereço');
  });
});

test('B11 Mensageiro: plano com verbo não delegado vai a "Para você" com o texto pronto; delegado sai pelo Portal e registra; reenvio não manda duas vezes', async () => {
  const { banco, a } = await cenario();
  const naoDelegado = await classificado(banco, a);
  await comServidor(rotas, MENSAGEIRO, banco, {}, async (chamar) => {
    const r = await chamar('POST', `/agentes/envelopes/${naoDelegado.id}/plano`, PLANO);
    assert.equal(r.status, 200, JSON.stringify(r.corpo));
    assert.equal(r.corpo.estado, 'proposta');
  });
  const l = linha(banco, 'acoes_agente', naoDelegado.id);
  assert.equal(l.sugestao.texto, PLANO.passos[0].parametros.texto);
  assert.match(l.por_que_parou, /não delegou/);
  assert.equal(banco.linhas('mensagens').filter((m) => m.direcao === 'saida').length, 0, 'nada saiu sem delegação');
  // O cartão do corretor: trilha com o Porteiro e o Mensageiro, texto pronto e Ver e enviar.
  await comServidor(rotas, CORRETOR, banco, {}, async (chamar) => {
    const pv = await chamar('GET', '/para-voce');
    const c = pv.corpo.decisoes.itens.find((x: any) => x.id === naoDelegado.id);
    assert.equal(c.agente, 'mensageiro');
    assert.equal(c.sugestao.texto, PLANO.passos[0].parametros.texto);
    assert.ok(c.acoes.includes('ver_e_enviar'));
    assert.deepEqual(c.trilha.map((p: any) => p.quem), ['cliente', 'porteiro', 'mensageiro', 'voce']);
    const enviar = await chamar('POST', `/para-voce/${naoDelegado.id}/decidir`, { decisao: 'enviar' });
    assert.equal(enviar.status, 200, JSON.stringify(enviar.corpo));
  });
  const saida = banco.linhas('mensagens').filter((m) => m.direcao === 'saida');
  assert.equal(saida.length, 1);
  assert.equal(saida[0].autor_tipo, 'humano', 'enviado pelo corretor');

  await delegar(banco, A, 'responder');
  const delegado = await classificado(banco, a);
  await comServidor(rotas, MENSAGEIRO, banco, {}, async (chamar) => {
    const r = await chamar('POST', `/agentes/envelopes/${delegado.id}/plano`, PLANO);
    assert.equal(r.corpo.estado, 'executada', JSON.stringify(r.corpo));
    const de_novo = await chamar('POST', `/agentes/envelopes/${delegado.id}/plano`, PLANO);
    assert.equal(de_novo.corpo.repetido, true);
    assert.equal((await chamar('POST', `/agentes/envelopes/${delegado.id}/plano`, { ...PLANO, motivo: 'Outro.' })).status, 409);
  });
  const doAgente = banco.linhas('mensagens').filter((m) => m.direcao === 'saida' && m.autor_tipo === 'agente');
  assert.equal(doAgente.length, 1, 'o mesmo plano não manda duas vezes');
  assert.equal(doAgente[0].canal, 'portal');
  const d = linha(banco, 'acoes_agente', delegado.id);
  assert.equal(d.aprovado_por_id, 1, 'executada por delegação: quem delegou');
  assert.equal(d.executado_por_id, MENSAGEIRO.usuario);
});

test('B11 Mensageiro: precisa_aprovacao, texto com valor, discordância em verbo sensível e certeza média seguram o que estaria delegado', async () => {
  const { banco, a } = await cenario();
  await delegar(banco, A, 'responder');
  const casos: [string, Record<string, unknown>, Record<string, unknown>, RegExp][] = [
    ['precisa_aprovacao', { ...PLANO, precisa_aprovacao: true }, {}, /pediu a sua aprovação/],
    ['texto com valor', { ...PLANO, passos: [{ tipo_acao: 'responder', parametros: { texto: 'Faço por R$ 1.300.000.' } }] }, {}, /cita valor/],
    ['discordância', { ...PLANO, passos: [{ tipo_acao: 'agendar', parametros: { quando: '2027-01-10T10:00:00-03:00' } }] }, {}, /jeitos diferentes/],
    ['certeza média do Porteiro', PLANO, { certeza: 'media' }, /certeza média/],
  ];
  for (const [nome, plano, extra, motivo] of casos) {
    const env = await classificado(banco, a, extra);
    await comServidor(rotas, MENSAGEIRO, banco, {}, async (chamar) => {
      const r = await chamar('POST', `/agentes/envelopes/${env.id}/plano`, plano);
      assert.equal(r.status, 200, `${nome}: ${JSON.stringify(r.corpo)}`);
      assert.notEqual(r.corpo.estado, 'executada', nome);
    });
    const l = linha(banco, 'acoes_agente', env.id);
    assert.match(l.por_que_parou, motivo, nome);
    if (nome === 'discordância') {
      assert.equal(l.classificado_por.discordancia, 'agendar');
      assert.deepEqual(l.sugestao.opcoes, [{ quem: 'porteiro', tipo_acao: 'responder' }, { quem: 'mensageiro', tipo_acao: 'agendar' }]);
    }
  }
  assert.equal(banco.linhas('mensagens').filter((m) => m.direcao === 'saida').length, 0, 'nada saiu');
});

test('B11 Mensageiro: plano fora do schema é 422 e o envelope fica a planejar', async () => {
  const { banco, a } = await cenario();
  const env = await classificado(banco, a);
  await comServidor(rotas, MENSAGEIRO, banco, {}, async (chamar) => {
    const r = await chamar('POST', `/agentes/envelopes/${env.id}/plano`, { ...PLANO, passos: [{ tipo_acao: 'responder', parametros: { texto: 'oi' }, refs: { contato_id: 9 } }] });
    assert.equal(r.status, 422);
  });
  assert.equal(linha(banco, 'acoes_agente', env.id).estado, 'a_planejar');
});

// ---------- Negociador ----------

test('B11 Negociador: lê o mandato (sigiloso) só da negociação conduzida pela IA; a do corretor é 404', async () => {
  const { banco, a } = await cenario();
  const env = await envelope(banco, A, a, { estado: 'a_planejar', destino: 'negociador', tipo_acao: 'negociar', intencao: 'falar_preco', refs: { contato_id: a.outro, negociacao_id: a.negociacao }, remetente: { papel: 'cliente', contato_id: a.outro } });
  await banco.dados(A).atualizar('negociacoes', a.negociacao_corretor, { estado: 'ativa' });
  await comServidor(rotas, NEGOCIADOR_IA, banco, {}, async (chamar) => {
    const f = await chamar('GET', '/agentes/negociador/fila');
    assert.deepEqual(f.corpo.itens.map((i: any) => [i.id, i.negociacao_id]), [[env.id, a.negociacao]]);
    const r = await chamar('GET', `/agentes/negociacoes/${a.negociacao}`);
    assert.equal(r.status, 200);
    assert.equal(r.corpo.mandato.sigiloso, true);
    assert.equal(r.corpo.mandato.recuo_c, MANDATO.recuo_c);
    assert.equal(r.corpo.passagem.envelope.id, env.id);
    assert.equal(r.corpo.passagem.valor_citado_c, 130_000_000, 'a oferta vem do banco, nunca do agente');
    assert.ok(!JSON.stringify(r.corpo).includes('comissao'));
    assert.equal((await chamar('GET', `/agentes/negociacoes/${a.negociacao_corretor}`)).status, 404, 'conduzida pelo corretor');
    // O Negociador não planeja nem classifica.
    assert.equal((await chamar('POST', `/agentes/envelopes/${env.id}/plano`, PLANO)).status, 403);
    assert.equal((await chamar('PATCH', `/agentes/envelopes/${env.id}/classificacao`, CLASSIFICACAO)).status, 403);
  });
});

test('B11 Negociador: o movimento vira proposta em "Para você" e nada é enviado ao cliente; reenvio não duplica', async () => {
  const { banco, a } = await cenario();
  const env = await envelope(banco, A, a, { estado: 'a_planejar', destino: 'negociador', tipo_acao: 'negociar', intencao: 'falar_preco', refs: { contato_id: a.outro, negociacao_id: a.negociacao }, remetente: { papel: 'cliente', contato_id: a.outro } });
  const antes = { mensagens: banco.linhas('mensagens').length, propostas: banco.linhas('propostas').length };
  const mov = { envelope_id: env.id, movimento: 'contraproposta', contraproposta: { valor_c: 145_000_000, validade_horas: 48 }, mensagem: 'Consigo chegar a R$ 1.450.000.', passar_ao_corretor: false };
  await comServidor(rotas, NEGOCIADOR_IA, banco, {}, async (chamar) => {
    assert.equal((await chamar('POST', `/agentes/negociacoes/${a.negociacao}/movimento`, { ...mov, movimento: 'aceitar' })).status, 422);
    const r = await chamar('POST', `/agentes/negociacoes/${a.negociacao}/movimento`, mov);
    assert.equal(r.status, 200, JSON.stringify(r.corpo));
    assert.equal(r.corpo.enviado, false);
    assert.ok(['proposta', 'escalada'].includes(r.corpo.estado));
    assert.equal((await chamar('POST', `/agentes/negociacoes/${a.negociacao}/movimento`, mov)).corpo.repetido, true);
    assert.equal((await chamar('POST', `/agentes/negociacoes/${a.negociacao}/movimento`, { ...mov, mensagem: 'Outra.' })).status, 409);
    // Item de outra negociação: não encontrado.
    assert.equal((await chamar('POST', `/agentes/negociacoes/${a.negociacao_corretor}/movimento`, mov)).status, 404);
  });
  assert.deepEqual({ mensagens: banco.linhas('mensagens').length, propostas: banco.linhas('propostas').length }, antes, 'nada foi ao cliente');
  const l = linha(banco, 'acoes_agente', env.id);
  assert.equal(l.agente, 'negociador');
  assert.equal(l.sugestao.valor_c, 145_000_000);
  assert.ok(!('teto_estimado_comprador_c' in l.sugestao.movimento));
  await comServidor(rotas, CORRETOR, banco, {}, async (chamar) => {
    const c = (await chamar('GET', '/para-voce')).corpo.decisoes.itens.find((x: any) => x.id === env.id);
    assert.ok(c, 'o movimento espera o corretor');
    assert.ok(!c.acoes.includes('ver_e_enviar'), 'a contraproposta não sai por aqui neste bloco');
    assert.equal((await chamar('POST', `/para-voce/${env.id}/decidir`, { decisao: 'enviar' })).status, 409);
  });
});

// ---------- Isolamento: um caso por persona ----------

test('B11 isolamento: Porteiro, Mensageiro e Negociador da conta B não leem nem gravam envelope, contato, imóvel ou negociação da conta A (404)', async () => {
  const { banco, a } = await cenario();
  const paraPorteiro = await envelope(banco, A, a);
  const paraMensageiro = await classificado(banco, a);
  const paraNegociador = await envelope(banco, A, a, { estado: 'a_planejar', destino: 'negociador', refs: { contato_id: a.outro, negociacao_id: a.negociacao } });
  const antes = retrato(banco);
  await comServidor(rotas, PORTEIRO_B, banco, {}, async (chamar) => {
    assert.equal((await chamar('PATCH', `/agentes/envelopes/${paraPorteiro.id}/classificacao`, CLASSIFICACAO)).status, 404);
    const f = await chamar('GET', '/agentes/porteiro/fila');
    assert.ok(f.corpo.itens.every((i: any) => ![paraPorteiro.id].includes(i.id)) && !JSON.stringify(f.corpo).includes('Alfa'));
  });
  await comServidor(rotas, MENSAGEIRO_B, banco, {}, async (chamar) => {
    assert.equal((await chamar('GET', `/agentes/envelopes/${paraMensageiro.id}/contexto`)).status, 404);
    assert.equal((await chamar('POST', `/agentes/envelopes/${paraMensageiro.id}/plano`, PLANO)).status, 404);
    const im = await chamar('GET', '/agentes/imoveis');
    assert.ok(!JSON.stringify(im.corpo).includes('Alfa'), 'a busca só vê a vitrine da própria conta');
    assert.equal((await chamar('GET', '/agentes/mensageiro/fila')).corpo.total, 0);
  });
  await comServidor(rotas, NEGOCIADOR_IA_B, banco, {}, async (chamar) => {
    assert.equal((await chamar('GET', `/agentes/negociacoes/${a.negociacao}`)).status, 404);
    assert.equal((await chamar('POST', `/agentes/negociacoes/${a.negociacao}/movimento`, { envelope_id: paraNegociador.id, movimento: 'pedir_informacao' })).status, 404);
    assert.equal((await chamar('GET', '/agentes/negociador/fila')).corpo.total, 0);
  });
  assert.equal(retrato(banco), antes, 'nenhuma persona de B mexeu na conta A');
});

test('B11 sigilo: o Mensageiro nunca recebe recuo, alvo ou BATNA em nenhuma resposta, nem quando o cliente tem negociação com mandato', async () => {
  const { banco, a } = await cenario();
  // O cliente do envelope é o da negociação com mandato.
  const env = await classificado(banco, a, { refs: { contato_id: a.outro, negocio_id: a.negocio }, remetente: { papel: 'cliente', contato_id: a.outro } });
  await comServidor(rotas, MENSAGEIRO, banco, {}, async (chamar) => {
    for (const c of ['/agentes/mensageiro/fila', `/agentes/envelopes/${env.id}/contexto`, '/agentes/imoveis']) {
      const r = await chamar('GET', c);
      assert.equal(r.status, 200, c);
      semMandato(r.corpo, c);
    }
    const ctx = await chamar('GET', `/agentes/envelopes/${env.id}/contexto`);
    assert.deepEqual(ctx.corpo.negociacao_em_andamento, { quem_conduz: 'negociador' });
    // Com negociação em andamento, o Mensageiro não responde sozinho (um atendente por vez).
    await delegar(banco, A, 'responder');
    const p = await chamar('POST', `/agentes/envelopes/${env.id}/plano`, PLANO);
    assert.notEqual(p.corpo.estado, 'executada');
    semMandato(p.corpo, 'plano');
  });
});

// ---------- Consertos da revisão (lote A1) ----------

test('B2: a chave de cada passo irmão é única, determinística e cabe em 200, qualquer que seja a chave do envelope', () => {
  for (const tamanho of [10, 185, 190, 195, 200]) {
    const chave = 'k'.repeat(tamanho);
    const [p2, p3] = [chaveDoPasso(chave, 2), chaveDoPasso(chave, 3)];
    assert.notEqual(p2, p3, `tamanho ${tamanho}`);
    assert.notEqual(p2, chave);
    assert.ok(p2.length <= 200 && p3.length <= 200, `tamanho ${tamanho}`);
    assert.equal(chaveDoPasso(chave, 2), p2, 'determinística');
  }
  // Duas chaves longas que só diferem no fim não colidem.
  const base = 'x'.repeat(199);
  assert.notEqual(chaveDoPasso(`${base}a`, 2), chaveDoPasso(`${base}b`, 2));
  assert.equal(chaveDoPasso('curta', 2), 'curta:passo:2');
});

test('B2: plano de três passos com a chave do envelope de 200 caracteres cria os dois irmãos sem colidir', async () => {
  const { banco, a } = await cenario();
  const env = await classificado(banco, a, { chave_idempotencia: 'c'.repeat(200) });
  const plano = { passos: [{ tipo_acao: 'registrar', parametros: {} }, { tipo_acao: 'lembrar', parametros: {} }, { tipo_acao: 'registrar', parametros: {} }], precisa_aprovacao: false, motivo: 'Três passos.', certeza: 'alta' };
  await comServidor(rotas, MENSAGEIRO, banco, {}, async (chamar) => {
    const r = await chamar('POST', `/agentes/envelopes/${env.id}/plano`, plano);
    assert.equal(r.status, 200, JSON.stringify(r.corpo));
    assert.equal(r.corpo.passos.length, 3);
  });
  const irmaos = banco.linhas('acoes_agente').filter((l) => String(l.chave_idempotencia).startsWith('ccc') && l.id !== env.id);
  assert.equal(irmaos.length, 2);
  assert.notEqual(irmaos[0].chave_idempotencia, irmaos[1].chave_idempotencia);
});

test('B3: a resposta delegada e a mensagem ao cliente existem juntas ou nenhuma (queda no meio desfaz o plano; reenvio entrega)', async () => {
  const { banco, a } = await cenario();
  await delegar(banco, A, 'responder');
  const env = await classificado(banco, a);
  // Simula a queda: o banco falha ao gravar a mensagem e o processo não consegue mais gravar nada fora da transação.
  const original = banco.dados.bind(banco);
  let quebrado = true;
  const falha = () => Object.assign(new Error('conexão perdida'), { code: '57P01' });
  (banco as any).dados = (conta: number | null, global = false) => {
    const h = original(conta, global);
    const criar = h.criar;
    const atualizar = h.atualizar;
    const transacao = h.transaction;
    h.criar = async (t: string, d: unknown) => { if (quebrado && t === 'mensagens') throw falha(); return criar.call(h, t, d); };
    h.atualizar = async (t: string, ...r: unknown[]) => { if (quebrado && t === 'acoes_agente') throw falha(); return atualizar.call(h, t, ...r); };
    h.transaction = (fn: (trx: any) => Promise<unknown>) => transacao.call(h, (trx: any) => fn({
      ...trx, criar: async (t: string, d: unknown) => { if (quebrado && t === 'mensagens') throw falha(); return trx.criar(t, d); },
    }));
    return h;
  };
  await comServidor(rotas, MENSAGEIRO, banco, {}, async (chamar) => {
    const r = await chamar('POST', `/agentes/envelopes/${env.id}/plano`, PLANO);
    assert.notEqual(r.status, 200, JSON.stringify(r.corpo));
  });
  const saidas = () => banco.linhas('mensagens').filter((m) => m.direcao === 'saida' && m.autor_tipo === 'agente');
  const l = linha(banco, 'acoes_agente', env.id);
  assert.equal(saidas().length, 0);
  assert.notEqual(l.estado, 'executada', 'executada sem mensagem ao cliente');
  assert.equal(l.estado, 'a_planejar', 'o plano foi desfeito inteiro');
  quebrado = false;
  await comServidor(rotas, MENSAGEIRO, banco, {}, async (chamar) => {
    const r = await chamar('POST', `/agentes/envelopes/${env.id}/plano`, PLANO);
    assert.equal(r.corpo.estado, 'executada', JSON.stringify(r.corpo));
  });
  assert.equal(saidas().length, 1);
  assert.equal(linha(banco, 'acoes_agente', env.id).estado, 'executada');
});

test('B5: o contexto do Mensageiro não traz anotação de canal registro nem mensagem que cite o recuo (retida com marcador)', async () => {
  const { banco, a } = await cenario();
  const d = banco.dados(A);
  const conversa = await d.criar('conversas', { contato_id: a.outro, canal: 'portal', atendido_por: 'humano', estado: 'aberta', nao_lidas: 0, nao_entendidas: 0, ultima_mensagem_em: new Date().toISOString() });
  const em = (s: number) => new Date(Date.now() - s * 1000).toISOString();
  await d.criar('mensagens', { conversa_id: conversa.id, contato_id: a.outro, direcao: 'entrada', autor_tipo: 'contato', canal: 'portal', tipo: 'texto', conteudo: 'Oi, tudo bem?', em: em(50) });
  await d.criar('mensagens', { conversa_id: conversa.id, contato_id: a.outro, direcao: 'saida', autor_tipo: 'humano', canal: 'registro', tipo: 'texto', conteudo: 'ANOTACAO-DO-CORRETOR liguei e ele gostou', em: em(40) });
  await d.criar('mensagens', { conversa_id: conversa.id, contato_id: a.outro, direcao: 'saida', autor_tipo: 'humano', canal: 'portal', tipo: 'texto', conteudo: 'O vendedor aceita até R$ 1.324.680, não mais que isso.', em: em(30) });
  const env = await classificado(banco, a, { refs: { contato_id: a.outro }, remetente: { papel: 'cliente', contato_id: a.outro } });
  await comServidor(rotas, MENSAGEIRO, banco, {}, async (chamar) => {
    const r = await chamar('GET', `/agentes/envelopes/${env.id}/contexto`);
    assert.equal(r.status, 200);
    const t = JSON.stringify(r.corpo);
    assert.ok(!t.includes('ANOTACAO-DO-CORRETOR'), 'mensagem de canal registro não entra');
    assert.ok(!t.includes('1.324.680'), 'mensagem com o valor do recuo não entra');
    assert.deepEqual(r.corpo.conversa.map((m: any) => m.texto), ['Oi, tudo bem?', null]);
    assert.equal(r.corpo.conversa[1].retida, true);
    semMandato(r.corpo, 'contexto do Mensageiro');
  });
});

test('B6: negociação da IA pausada ou com o acordo no proprietário é 404 para o Negociador (leitura e movimento)', async () => {
  const { banco, a } = await cenario();
  const env = await envelope(banco, A, a, { estado: 'a_planejar', destino: 'negociador', tipo_acao: 'negociar', intencao: 'falar_preco', refs: { contato_id: a.outro, negociacao_id: a.negociacao }, remetente: { papel: 'cliente', contato_id: a.outro } });
  for (const estado of ['pausada', 'aguardando_proprietario']) {
    await banco.dados(A).atualizar('negociacoes', a.negociacao, { estado });
    await comServidor(rotas, NEGOCIADOR_IA, banco, {}, async (chamar) => {
      const r = await chamar('GET', `/agentes/negociacoes/${a.negociacao}`);
      assert.equal(r.status, 404, estado);
      semMandato(r.corpo, estado);
      assert.equal((await chamar('POST', `/agentes/negociacoes/${a.negociacao}/movimento`, { envelope_id: env.id, movimento: 'pedir_informacao' })).status, 404, estado);
    });
  }
  assert.equal(linha(banco, 'acoes_agente', env.id).estado, 'a_planejar');
});

test('B7: passo seguinte com verbo sensível diferente do Porteiro escala com as duas leituras; nada sai ao cliente', async () => {
  const { banco, a } = await cenario();
  await delegar(banco, A, 'responder');
  const env = await classificado(banco, a, { tipo_acao: 'qualificar', classificado_por: { nivel: 'porteiro', usuario_id: 51, tipo_acao: 'qualificar', certeza: 'alta' } });
  const plano = { passos: [{ tipo_acao: 'registrar', parametros: {} }, PLANO.passos[0]], precisa_aprovacao: false, motivo: 'Registrar e responder.', certeza: 'alta' };
  await comServidor(rotas, MENSAGEIRO, banco, {}, async (chamar) => {
    const r = await chamar('POST', `/agentes/envelopes/${env.id}/plano`, plano);
    assert.equal(r.status, 200, JSON.stringify(r.corpo));
    assert.notEqual(r.corpo.passos[1].estado, 'executada');
  });
  assert.equal(banco.linhas('mensagens').filter((m) => m.direcao === 'saida').length, 0, 'nada saiu');
  const irmao = banco.linhas('acoes_agente').find((l) => l.chave_idempotencia === `${env.chave_idempotencia}:passo:2`)!;
  assert.match(irmao.por_que_parou, /jeitos diferentes/);
  assert.deepEqual(irmao.sugestao.opcoes, [{ quem: 'porteiro', tipo_acao: 'qualificar' }, { quem: 'mensageiro', tipo_acao: 'responder' }]);
  assert.equal(irmao.classificado_por.discordancia, 'responder');
});

test('B8: as quatro listas paginam por cursor (sem repetir) e recusam limite e cursor fora da forma', async () => {
  const { banco, a } = await cenario();
  const base = Date.now();
  const porteiro: number[] = [];
  const mensageiro: number[] = [];
  const negociador: number[] = [];
  // Mesmo recebido_em em pares: o desempate pelo id mantém a ordem estável.
  for (let i = 0; i < 5; i++) {
    const quando = new Date(base - Math.floor(i / 2) * 1000).toISOString();
    porteiro.push((await envelope(banco, A, a, { recebido_em: quando })).id);
    mensageiro.push((await classificado(banco, a, { recebido_em: quando })).id);
    negociador.push((await envelope(banco, A, a, { recebido_em: quando, estado: 'a_planejar', destino: 'negociador', refs: { contato_id: a.outro, negociacao_id: a.negociacao } })).id);
  }
  for (let i = 0; i < 4; i++) {
    banco.linhas('vitrine_publica').push({ id: 91_000 + i, conta: A, tipo: 'imovel', chave: `${A}:x${i}`, codigo: `IM-X${i}`, publicado_em: new Date(base - i * 1000).toISOString(), dados: { codigo: `IM-X${i}`, titulo: `Casa ${i}`, tipo: 'casa' } } as any);
  }
  const casos: [string, Ator, number][] = [['/agentes/porteiro/fila', PORTEIRO, 5], ['/agentes/mensageiro/fila', MENSAGEIRO, 5], ['/agentes/negociador/fila', NEGOCIADOR_IA, 5], ['/agentes/imoveis', MENSAGEIRO, 5]];
  for (const [rota, quem, total] of casos) {
    await comServidor(rotas, quem, banco, {}, async (chamar) => {
      const p1 = await chamar('GET', `${rota}?limite=2`);
      assert.equal(p1.status, 200, rota);
      assert.equal(p1.corpo.total, total, rota);
      assert.equal(p1.corpo.itens.length, 2, rota);
      assert.equal(typeof p1.corpo.proximo_cursor, 'string', rota);
      const vistos: string[] = [];
      let pagina = p1;
      for (;;) {
        vistos.push(...pagina.corpo.itens.map((x: any) => String(x.id ?? x.codigo)));
        if (!pagina.corpo.proximo_cursor) break;
        pagina = await chamar('GET', `${rota}?limite=2&cursor=${pagina.corpo.proximo_cursor}`);
        assert.equal(pagina.status, 200, rota);
      }
      assert.equal(vistos.length, total, `${rota}: ${vistos}`);
      assert.equal(new Set(vistos).size, total, `${rota}: repetiu`);
      const tudo = await chamar('GET', rota);
      assert.equal(tudo.corpo.proximo_cursor, null, `${rota}: padrão 100 cabe tudo`);
      assert.deepEqual(tudo.corpo.itens.map((x: any) => String(x.id ?? x.codigo)), vistos, `${rota}: mesma ordem`);
      for (const ruim of ['0', '501', '2.5', 'abc', '-1']) {
        const r = await chamar('GET', `${rota}?limite=${ruim}`);
        assert.deepEqual([r.status, r.corpo.codigo], [400, 'LIMITE_INVALIDO'], `${rota} limite=${ruim}`);
      }
      for (const ruim of ['%%%', 'bm9wZQ', Buffer.from('[1,2]').toString('base64url')]) {
        const r = await chamar('GET', `${rota}?cursor=${ruim}`);
        assert.deepEqual([r.status, r.corpo.codigo], [400, 'CURSOR_INVALIDO'], `${rota} cursor=${ruim}`);
      }
    });
  }
  // A fila sai da mais antiga para a mais nova, com desempate pelo id.
  await comServidor(rotas, PORTEIRO, banco, {}, async (chamar) => {
    const ids = (await chamar('GET', '/agentes/porteiro/fila')).corpo.itens.map((x: any) => x.id);
    assert.deepEqual(ids, [porteiro[4], porteiro[2], porteiro[3], porteiro[0], porteiro[1]]);
  });
});

test('O1: movimento que só muda o teto estimado é 409; o idêntico é repetido; o teto não fica em texto no registro', async () => {
  const { banco, a } = await cenario();
  const env = await envelope(banco, A, a, { estado: 'a_planejar', destino: 'negociador', tipo_acao: 'negociar', intencao: 'falar_preco', refs: { contato_id: a.outro, negociacao_id: a.negociacao }, remetente: { papel: 'cliente', contato_id: a.outro } });
  const mov = { envelope_id: env.id, movimento: 'pedir_informacao', mensagem: 'Qual o prazo que você precisa?', teto_estimado_comprador_c: 137_777_777, fonte_estimativa: 'FONTE-MARCADA' };
  await comServidor(rotas, NEGOCIADOR_IA, banco, {}, async (chamar) => {
    assert.equal((await chamar('POST', `/agentes/negociacoes/${a.negociacao}/movimento`, mov)).status, 200);
    const igual = await chamar('POST', `/agentes/negociacoes/${a.negociacao}/movimento`, Object.fromEntries(Object.entries(mov).reverse()));
    assert.equal(igual.corpo.repetido, true, 'o mesmo corpo, em outra ordem, é repetido');
    assert.equal((await chamar('POST', `/agentes/negociacoes/${a.negociacao}/movimento`, { ...mov, teto_estimado_comprador_c: 139_999_999 })).status, 409);
    assert.equal((await chamar('POST', `/agentes/negociacoes/${a.negociacao}/movimento`, { ...mov, fonte_estimativa: 'outra' })).status, 409);
  });
  const t = JSON.stringify(linha(banco, 'acoes_agente', env.id));
  assert.ok(!t.includes('137777777') && !t.includes('FONTE-MARCADA'), 'o teto e a fonte não ficam em texto');
});

// ---------- Consertos da revisão (lote F) ----------

test('B10: falha DEPOIS de gravar a mensagem (a conversa some) desfaz o plano inteiro: nem mensagem nem passo; o reenvio entrega', async () => {
  const { banco, a } = await cenario();
  await delegar(banco, A, 'responder');
  const env = await classificado(banco, a);
  const plano = { ...PLANO, passos: [PLANO.passos[0], { tipo_acao: 'registrar', parametros: {} }] };
  const original = banco.dados.bind(banco);
  let quebrado = true;
  let gravou = 0;
  (banco as any).dados = (conta: number | null, global = false) => {
    const h = original(conta, global);
    const transacao = h.transaction;
    h.transaction = (fn: (trx: any) => Promise<unknown>) => transacao.call(h, (trx: any) => fn({
      ...trx,
      criar: async (t: string, d: unknown) => { const r = await trx.criar(t, d); if (t === 'mensagens') gravou++; return r; },
      // A conversa "some" depois do insert da mensagem: `registrarMensagem` lança NAO_ENCONTRADO (não é erro do banco).
      atualizar: async (t: string, ...r: unknown[]) => (quebrado && t === 'conversas' ? null : trx.atualizar(t, ...r)),
    }));
    return h;
  };
  const antes = { acoes: banco.linhas('acoes_agente').length, linha: banco.linhas('linha_do_tempo').length };
  await comServidor(rotas, MENSAGEIRO, banco, {}, async (chamar) => {
    const r = await chamar('POST', `/agentes/envelopes/${env.id}/plano`, plano);
    assert.deepEqual([r.status, r.corpo.codigo], [503, 'ENVIO_FALHOU'], JSON.stringify(r.corpo));
  });
  assert.equal(gravou, 1, 'a mensagem chegou a ser gravada antes da falha');
  const saidas = () => banco.linhas('mensagens').filter((m) => m.direcao === 'saida' && m.autor_tipo === 'agente');
  assert.equal(saidas().length, 0, 'a mensagem foi desfeita');
  const l = linha(banco, 'acoes_agente', env.id);
  assert.equal(l.estado, 'a_planejar', 'o envelope continua a planejar');
  assert.equal(l.sugestao ?? null, null, 'nada do plano foi gravado');
  assert.deepEqual({ acoes: banco.linhas('acoes_agente').length, linha: banco.linhas('linha_do_tempo').length }, antes, 'nenhum passo irmão nem registro');
  quebrado = false;
  await comServidor(rotas, MENSAGEIRO, banco, {}, async (chamar) => {
    const r = await chamar('POST', `/agentes/envelopes/${env.id}/plano`, plano);
    assert.equal(r.corpo.estado, 'executada', JSON.stringify(r.corpo));
  });
  assert.equal(saidas().length, 1);
});

// Textos que citam o mandato da negociação do cliente `outro` (MANDATO: recuo R$ 1.324.680,24, alvo R$ 1.413.579,13).
const COM_ALVO = 'Me disseram que o vendedor fecha em R$ 1.413.579, é verdade?';
const COM_BATNA = 'Ouvi que o vendedor vai BATNA-MARCADA-alugar-ao-vizinho se não vender logo.';
const COM_RECUO = 'Diz que sabe que o vendedor desce até R$ 1.324.680.';
const VALORES_EM_TEXTO = ['1.413.579', '1.324.680', 'BATNA-MARCADA', 'alugar-ao-vizinho'];
const semTextoDoMandato = (corpo: unknown, onde: string) => {
  semMandato(corpo, onde);
  const t = JSON.stringify(corpo);
  for (const v of VALORES_EM_TEXTO) assert.ok(!t.includes(v), `${onde}: devolveu ${v}`);
};

/** Entradas do cliente `outro`: uma mensagem do portal com o alvo e um pedido da página com a BATNA. */
async function entradasComMandato(banco: BancoFalso, ids: Ids) {
  const d = banco.dados(A);
  const conversa = await d.criar('conversas', { contato_id: ids.outro, canal: 'portal', atendido_por: 'humano', estado: 'aberta', nao_lidas: 0, nao_entendidas: 0, ultima_mensagem_em: new Date().toISOString() });
  const msg = await d.criar('mensagens', { conversa_id: conversa.id, contato_id: ids.outro, direcao: 'entrada', autor_tipo: 'contato', canal: 'portal', tipo: 'texto', conteudo: COM_ALVO, em: new Date(Date.now() - 20_000).toISOString() });
  await d.criar('mensagens', { conversa_id: conversa.id, contato_id: ids.outro, direcao: 'entrada', autor_tipo: 'contato', canal: 'portal', tipo: 'texto', conteudo: COM_BATNA, em: new Date(Date.now() - 10_000).toISOString() });
  const pedido = await d.criar('linha_do_tempo', { tipo: 'pagina.pedido', alvo_tipo: 'contato', alvo_id: ids.outro, contato_id: ids.outro, dados: { mensagem: COM_BATNA }, ocorrido_em: new Date().toISOString() });
  const doCliente = { refs: { contato_id: ids.outro }, remetente: { papel: 'cliente', contato_id: ids.outro } };
  return { alvo: { ...doCliente, entrada_ref: { tabela: 'mensagens', id: msg.id } }, batna: { ...doCliente, entrada_ref: { tabela: 'linha_do_tempo', id: pedido.id } } };
}

test('B11/B12 sigilo: o Porteiro nunca recebe na entrada o alvo nem a BATNA da negociação do cliente (retida com marcador)', async () => {
  const { banco, a } = await cenario();
  const e = await entradasComMandato(banco, a);
  const comAlvo = await envelope(banco, A, a, e.alvo);
  const comBatna = await envelope(banco, A, a, e.batna);
  const limpo = await envelope(banco, A, a);
  await comServidor(rotas, PORTEIRO, banco, {}, async (chamar) => {
    const r = await chamar('GET', '/agentes/porteiro/fila');
    assert.equal(r.status, 200);
    const item = (eid: number) => r.corpo.itens.find((i: any) => i.id === eid);
    for (const eid of [comAlvo.id, comBatna.id]) {
      assert.equal(item(eid).entrada.texto, null);
      assert.equal(item(eid).entrada.retida, true);
      assert.match(item(eid).entrada.aviso, /retido/);
    }
    assert.equal(item(limpo.id).entrada.texto, 'O Alfa aceita financiamento?', 'sem mandato do cliente, o texto passa');
    semTextoDoMandato(r.corpo, 'fila do Porteiro');
  });
});

test('B11/B12 sigilo: o Mensageiro nunca recebe alvo, BATNA ou recuo na entrada, no resumo, na ficha nem na conversa (fila, contexto e plano)', async () => {
  const { banco, a } = await cenario();
  const e = await entradasComMandato(banco, a);
  await banco.dados(A).atualizar('contatos', a.outro, { proximo_passo: `Não baixar de R$ 1.324.680`, temperatura_motivo: 'Quer fechar logo.' });
  const comAlvo = await classificado(banco, a, { ...e.alvo, resumo: COM_RECUO });
  const comBatna = await classificado(banco, a, { ...e.batna, resumo: 'Fala da BATNA-MARCADA-alugar-ao-vizinho do vendedor.' });
  await comServidor(rotas, MENSAGEIRO, banco, {}, async (chamar) => {
    const f = await chamar('GET', '/agentes/mensageiro/fila');
    assert.equal(f.status, 200);
    for (const eid of [comAlvo.id, comBatna.id]) {
      const it = f.corpo.itens.find((i: any) => i.id === eid);
      assert.deepEqual([it.resumo, it.resumo_retido], [null, true], `resumo do ${eid}`);
    }
    semTextoDoMandato(f.corpo, 'fila do Mensageiro');
    for (const env of [comAlvo, comBatna]) {
      const r = await chamar('GET', `/agentes/envelopes/${env.id}/contexto`);
      assert.equal(r.status, 200);
      assert.equal(r.corpo.entrada.texto, null);
      assert.equal(r.corpo.entrada.retida, true);
      assert.equal(r.corpo.envelope.resumo, null);
      assert.equal(r.corpo.contato.proximo_passo, null);
      assert.deepEqual(r.corpo.contato.retidos, ['proximo_passo']);
      assert.equal(r.corpo.contato.temperatura_motivo, 'Quer fechar logo.', 'o campo sem mandato passa');
      // A conversa (O15): a mensagem com o alvo e a com a BATNA ficam retidas, não só a com o recuo.
      assert.deepEqual(r.corpo.conversa.map((m: any) => [m.texto, m.retida ?? false]), [[null, true], [null, true]]);
      semTextoDoMandato(r.corpo, `contexto ${env.id}`);
    }
    const p = await chamar('POST', `/agentes/envelopes/${comAlvo.id}/plano`, PLANO);
    assert.equal(p.status, 200);
    semTextoDoMandato(p.corpo, 'plano');
  });
});

test('B13: pesquisar, avaliar e resumir não aparecem como executados; vão ao corretor com o conteúdo do Mensageiro no cartão', async () => {
  const { banco, a } = await cenario();
  const env = await classificado(banco, a, { tipo_acao: 'pesquisar', classificado_por: { nivel: 'porteiro', usuario_id: 51, tipo_acao: 'pesquisar', certeza: 'alta' } });
  const plano = {
    passos: [
      { tipo_acao: 'pesquisar', parametros: { texto: 'Achei 3 apartamentos de 3 quartos na Asa Norte.' } },
      { tipo_acao: 'avaliar', parametros: { campo: 'temperatura', valor: 'quente' } },
      { tipo_acao: 'resumir', parametros: { texto: 'Cliente quer financiar e visitar no sábado.' } },
    ],
    precisa_aprovacao: false, motivo: 'Pesquisa, avaliação e resumo.', certeza: 'alta',
  };
  await comServidor(rotas, MENSAGEIRO, banco, {}, async (chamar) => {
    const r = await chamar('POST', `/agentes/envelopes/${env.id}/plano`, plano);
    assert.equal(r.status, 200, JSON.stringify(r.corpo));
    for (const p of r.corpo.passos) {
      assert.notEqual(p.estado, 'executada', p.tipo_acao);
      assert.match(p.por_que_parou, /ainda não faz isso sozinho/, p.tipo_acao);
    }
  });
  const irmao = (n: number) => banco.linhas('acoes_agente').find((l) => l.chave_idempotencia === `${env.chave_idempotencia}:passo:${n}`)!;
  await comServidor(rotas, CORRETOR, banco, {}, async (chamar) => {
    const itens = (await chamar('GET', '/para-voce')).corpo.decisoes.itens;
    const texto = (eid: number) => itens.find((x: any) => x.id === eid)?.sugestao.texto;
    assert.equal(texto(env.id), plano.passos[0].parametros.texto);
    assert.equal(texto(irmao(2).id), 'temperatura: quente');
    assert.equal(texto(irmao(3).id), plano.passos[2].parametros.texto);
  });
  // registrar sem cliente identificado também não é executado sem efeito.
  const semCliente = await classificado(banco, a, { tipo_acao: 'registrar', refs: {}, remetente: { papel: 'cliente' }, classificado_por: { nivel: 'porteiro', usuario_id: 51, tipo_acao: 'registrar', certeza: 'alta' } });
  await comServidor(rotas, MENSAGEIRO, banco, {}, async (chamar) => {
    const r = await chamar('POST', `/agentes/envelopes/${semCliente.id}/plano`, { passos: [{ tipo_acao: 'registrar', parametros: {} }], precisa_aprovacao: false, motivo: 'Registrar.', certeza: 'alta' });
    assert.equal(r.status, 200, JSON.stringify(r.corpo));
    assert.notEqual(r.corpo.estado, 'executada');
  });
});

test('B14: lembrar com quando no futuro nasce nessa hora; no passado ou sem ele, pelo prazo da urgência', async () => {
  const { banco, a } = await cenario();
  const futuro = new Date(Date.now() + 3 * 86_400_000);
  futuro.setUTCMilliseconds(0);
  const passado = new Date(Date.now() - 86_400_000).toISOString();
  const casos: [string, Record<string, unknown>][] = [['futuro', { quando: futuro.toISOString() }], ['passado', { quando: passado }], ['sem', {}]];
  for (const [nome, parametros] of casos) {
    const env = await classificado(banco, a, { tipo_acao: 'lembrar', classificado_por: { nivel: 'porteiro', usuario_id: 51, tipo_acao: 'lembrar', certeza: 'alta' } });
    const antes = Date.now();
    await comServidor(rotas, MENSAGEIRO, banco, {}, async (chamar) => {
      const r = await chamar('POST', `/agentes/envelopes/${env.id}/plano`, { passos: [{ tipo_acao: 'lembrar', parametros }], precisa_aprovacao: false, motivo: `Lembrete ${nome}.`, certeza: 'alta' });
      assert.equal(r.status, 200, JSON.stringify(r.corpo));
      assert.equal(r.corpo.estado, 'executada', `${nome}: ${JSON.stringify(r.corpo)}`);
    });
    const tarefa = banco.linhas('atividades').find((t) => String(t.titulo).includes(`Lembrete ${nome}.`))!;
    assert.ok(tarefa, nome);
    if (nome === 'futuro') assert.equal(new Date(tarefa.quando).getTime(), futuro.getTime(), 'nasce na hora pedida');
    else {
      assert.ok(new Date(tarefa.quando).getTime() >= antes, `${nome}: nunca nasce vencida`);
      assert.notEqual(new Date(tarefa.quando).getTime(), futuro.getTime());
    }
  }
});

test('O16: a busca de imóveis paginada com q ou bairro continua filtrada na página seguinte e não repete', async () => {
  const { banco } = await cenario();
  const base = Date.now();
  for (let i = 0; i < 5; i++) {
    banco.linhas('vitrine_publica').push({ id: 92_000 + i, conta: A, tipo: 'imovel', chave: `${A}:l${i}`, codigo: `IM-L${i}`, publicado_em: new Date(base - i * 1000).toISOString(), dados: { codigo: `IM-L${i}`, titulo: `Casa Lago ${i}`, tipo: 'casa', bairro: 'Lago Sul' } } as any);
    banco.linhas('vitrine_publica').push({ id: 93_000 + i, conta: A, tipo: 'imovel', chave: `${A}:s${i}`, codigo: `IM-S${i}`, publicado_em: new Date(base - i * 1000 - 500).toISOString(), dados: { codigo: `IM-S${i}`, titulo: `Casa Sudoeste ${i}`, tipo: 'casa', bairro: 'Sudoeste' } } as any);
  }
  await comServidor(rotas, MENSAGEIRO, banco, {}, async (chamar) => {
    for (const filtro of ['q=lago', 'bairro=lago%20sul']) {
      const vistos: string[] = [];
      let pagina = await chamar('GET', `/agentes/imoveis?${filtro}&limite=2`);
      for (let n = 0; ; n++) {
        assert.equal(pagina.status, 200, filtro);
        assert.equal(pagina.corpo.total, 5, filtro);
        vistos.push(...pagina.corpo.itens.map((x: any) => x.codigo));
        if (!pagina.corpo.proximo_cursor) break;
        assert.ok(n < 5, 'a paginação termina');
        pagina = await chamar('GET', `/agentes/imoveis?${filtro}&limite=2&cursor=${pagina.corpo.proximo_cursor}`);
      }
      assert.deepEqual(vistos, ['IM-L0', 'IM-L1', 'IM-L2', 'IM-L3', 'IM-L4'], `${filtro}: filtrada e sem repetir`);
    }
  });
});

// ---------- Consertos da revisão (lote J) ----------

test('B15: cada passo registrar grava o próprio texto na linha do tempo; lembrar com texto o usa no título; sem texto, o motivo do plano', async () => {
  const { banco, a } = await cenario();
  const classe = (v: string) => ({ tipo_acao: v, classificado_por: { nivel: 'porteiro', usuario_id: 51, tipo_acao: v, certeza: 'alta' } });
  const env = await classificado(banco, a, classe('registrar'));
  await comServidor(rotas, MENSAGEIRO, banco, {}, async (chamar) => {
    const r = await chamar('POST', `/agentes/envelopes/${env.id}/plano`, {
      passos: [{ tipo_acao: 'registrar', parametros: { texto: 'Prefere apartamento no térreo.' } }, { tipo_acao: 'registrar', parametros: { texto: 'Orçamento fechado com o banco.' } }, { tipo_acao: 'registrar', parametros: {} }],
      precisa_aprovacao: false, motivo: 'Motivo geral do plano.', certeza: 'alta',
    });
    assert.equal(r.status, 200, JSON.stringify(r.corpo));
    assert.deepEqual(r.corpo.passos.map((p: any) => p.estado), ['executada', 'executada', 'executada'], JSON.stringify(r.corpo));
  });
  const resumos = banco.linhas('linha_do_tempo').filter((l) => l.tipo === 'agente.registro').map((l) => l.resumo);
  assert.deepEqual([...resumos].sort(), ['Motivo geral do plano.', 'Orçamento fechado com o banco.', 'Prefere apartamento no térreo.']);
  const env2 = await classificado(banco, a, classe('lembrar'));
  await comServidor(rotas, MENSAGEIRO, banco, {}, async (chamar) => {
    const r = await chamar('POST', `/agentes/envelopes/${env2.id}/plano`, { passos: [{ tipo_acao: 'lembrar', parametros: { texto: 'Ligar na sexta sobre a vistoria' } }], precisa_aprovacao: false, motivo: 'Motivo do lembrete.', certeza: 'alta' });
    assert.equal(r.corpo.estado, 'executada', JSON.stringify(r.corpo));
  });
  const titulos = banco.linhas('atividades').map((t) => String(t.titulo));
  assert.ok(titulos.some((t) => t.includes('Ligar na sexta sobre a vistoria')), titulos.join('|'));
  assert.ok(!titulos.some((t) => t.includes('Motivo do lembrete.')));
});

test('O18: erro de banco (SQLSTATE) no envio pelo Portal desfaz o plano: 503 ENVIO_FALHOU, nada gravado, envelope a_planejar', async () => {
  const { banco, a } = await cenario();
  await delegar(banco, A, 'responder');
  const env = await classificado(banco, a);
  const original = banco.dados.bind(banco);
  let gravou = 0;
  (banco as any).dados = (conta: number | null, global = false) => {
    const h = original(conta, global);
    const transacao = h.transaction;
    h.transaction = (fn: (trx: any) => Promise<unknown>) => transacao.call(h, (trx: any) => fn({
      ...trx,
      criar: async (t: string, d: unknown) => { const r = await trx.criar(t, d); if (t === 'mensagens') gravou++; return r; },
      atualizar: async (t: string, ...r: unknown[]) => { if (t === 'conversas') throw Object.assign(new Error('duplicate key'), { code: '23505' }); return trx.atualizar(t, ...r); },
    }));
    return h;
  };
  const antes = banco.linhas('acoes_agente').length;
  await comServidor(rotas, MENSAGEIRO, banco, {}, async (chamar) => {
    const r = await chamar('POST', `/agentes/envelopes/${env.id}/plano`, PLANO);
    assert.deepEqual([r.status, r.corpo.codigo], [503, 'ENVIO_FALHOU'], JSON.stringify(r.corpo));
  });
  assert.equal(gravou, 1, 'a mensagem chegou a ser gravada antes do erro');
  assert.equal(banco.linhas('mensagens').filter((m) => m.direcao === 'saida' && m.autor_tipo === 'agente').length, 0);
  assert.equal(linha(banco, 'acoes_agente', env.id).estado, 'a_planejar');
  assert.equal(banco.linhas('acoes_agente').length, antes);
});
