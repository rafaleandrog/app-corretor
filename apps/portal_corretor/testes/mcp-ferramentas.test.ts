import { test } from 'node:test';
import assert from 'node:assert/strict';
import manifesto from '../manifesto.json';
import { rotas } from '../backend/rotas';
import { FERRAMENTAS_DA_PLATAFORMA } from '../comum/agentes';
import { BancoFalso, comServidor, type Ator } from './apoio';

// Issue #297 (M8, Agentes › Meu agente): as ferramentas MCP do app exercitadas por papel, por conta e por
// risco. O MCP da plataforma chama a mesma rota com o token do usuário e o handler decide por
// `nivelApp`/`rolesApp` (mcp.md, "Permissão não se declara"); o argumento `conta` vira `X-Conta`
// (mcp.md, "App separada por conta"), que aqui é o `contaEscrita` do contexto. O app não sabe se a chamada
// veio do MCP (a credencial não chega a ele), então o teste confere o que o app decide: papel, conta e
// isolamento pelas rotas. O que é do shell (X-Conta malformado, corte do token só de leitura) fica para o
// teste de ponta a ponta na instância (#302).
//
// Papel `suporte`: NÃO existe no manifesto (conferido nesta issue: `roles` tem só `operacao`;
// `roles_externos`, `corretor` e `negociador`). Não há o que testar para ele; se o papel entrar no
// manifesto, este teste precisa de um caso novo.

type Declaracao = { rota: string; classe?: string; descricao?: string; destrutiva?: boolean; categoria?: string; subcategoria?: string; campos?: Record<string, { tipo: string; obrigatorio?: boolean }> };
/** Teto de ferramentas por endereço MCP (mcp.md § Teto por endereço). */
const TETO_MCP = 35;
const bloco = (manifesto as unknown as { rotas: Record<string, Declaracao> }).rotas;
// As ferramentas do corretor (o Meu agente). As da categoria `agentes` (B11) são do Porteiro, do Mensageiro e do
// Negociador, cada uma só com o role da persona: o teste delas, por persona, papel e conta, é
// `agentes-servico.test.ts` (o corretor e o admin recebem 403 lá).
const ferramentas = Object.entries(bloco)
  .filter(([, d]) => (!d.classe || d.classe === 'ferramenta') && d.categoria !== 'agentes')
  .map(([nome, d]) => ({ nome, metodo: d.rota.split(' ')[0], caminho: d.rota.split(' ')[1], d }));

// ---------- Semente: duas contas, cada uma com um de tudo ----------

const UNICOS = {
  contatos: ['telefone'],
  imoveis: ['codigo'],
  empreendimentos: ['nome'],
  visitas: ['atividade_id'],
  etapas_funil: ['pipeline+nome'],
  playbook_funil: ['etapa_id+temperatura'],
  origens: ['canal+campanha'],
  perfis_corretor: ['usuario_id'],
  perfil_conta: ['chave'],
  configuracoes_conta: ['chave'],
  conversas: [{ colunas: ['contato_id'], onde: [{ coluna: 'removido_em', operador: 'nulo' as const }] }],
};

const CONTA_A = 100;
const CONTA_B = 200;

// Valores marcados do mandato: se algum aparecer numa resposta, é vazamento.
const MANDATO = {
  preco_pedido_c: 150_000_000,
  alvo_c: 141_357_913,
  recuo_c: 132_468_024,
  batna_vendedor: 'BATNA-MARCADA-alugar-por-dois-anos-ao-vizinho',
  teto_estimado_comprador_c: 146_802_468,
};
const CHAVES_SIGILOSAS = ['recuo_c', 'alvo_c', 'batna_vendedor', 'teto_estimado_comprador_c'];
const VALORES_SIGILOSOS = [
  String(MANDATO.alvo_c), String(MANDATO.recuo_c), String(MANDATO.teto_estimado_comprador_c),
  String(MANDATO.alvo_c / 100), String(MANDATO.recuo_c / 100), String(MANDATO.teto_estimado_comprador_c / 100),
  'BATNA-MARCADA',
];

const semEfeito = async () => undefined;
const EXTRAS = {
  eventos: { publicar: semEfeito, agendar: semEfeito, cancelar: semEfeito },
  ia: { estadoSlot: async () => ({ efetivo: false }), consultar: async () => { throw new Error('IA desligada no teste'); } },
  notificacoes: { enviar: semEfeito, criar: semEfeito },
};
const corretor = (usuario: number, conta: number): Ator => ({ usuario, conta, papeis: ['corretor'], extras: EXTRAS });

type Ids = { contato: number; outro_contato: number; negocio: number; atividade: number; visita: number; imovel: number; outro_imovel: number; empreendimento: number; peca: number; envio: number; conversa: number; negociacao: number };

const ok = (r: { status: number; corpo: any }, o_que: string) => {
  assert.ok(r.status >= 200 && r.status < 300, `semente: ${o_que} → ${r.status} ${JSON.stringify(r.corpo)}`);
  return r.corpo;
};

/** Cria, pela API e na conta do corretor, um registro de cada tipo que as ferramentas alcançam. */
async function semearConta(banco: BancoFalso, usuario: number, conta: number, rotulo: string, tel: number): Promise<Ids> {
  const ids = await comServidor(rotas, corretor(usuario, conta), banco, {}, async (chamar) => {
    const contato = ok(await chamar('POST', '/contatos', { nome: `Cliente ${rotulo}`, telefone: `+55619${tel}0001`, papeis: 'comprador', temperatura: 'morno' }), 'contato');
    const outro = ok(await chamar('POST', '/contatos', { nome: `Proprietário ${rotulo}`, telefone: `+55619${tel}0002`, papeis: 'proprietario' }), 'outro contato');
    const empreendimento = ok(await chamar('POST', '/empreendimentos', { nome: `Residencial ${rotulo}` }), 'empreendimento');
    const imovel = ok(await chamar('POST', '/imoveis', { tipo: 'apartamento', titulo: `Apto ${rotulo}`, bairro: 'Asa Sul', cidade: 'Brasília', uf: 'DF', preco: 1_500_000 }), 'imóvel');
    const semNegociacao = ok(await chamar('POST', '/imoveis', { tipo: 'casa', titulo: `Casa ${rotulo}`, bairro: 'Lago Sul', cidade: 'Brasília', uf: 'DF' }), 'outro imóvel');
    const negocio = ok(await chamar('POST', '/negocios', { contato_id: contato.id, titulo: `Compra ${rotulo}`, imovel_id: imovel.id }), 'negócio');
    const quando = new Date(Date.now() + 86_400_000).toISOString();
    const atividade = ok(await chamar('POST', '/atividades', { titulo: `Ligar ${rotulo}`, quando, tipo: 'ligacao', contato_id: contato.id }), 'atividade');
    const visita = ok(await chamar('POST', '/atividades', { titulo: `Visita ${rotulo}`, quando, tipo: 'visita', contato_id: contato.id, imovel_id: imovel.id }), 'visita');
    const conversa = ok(await chamar('POST', '/conversas', { contato_id: contato.id }), 'conversa').conversa;
    return { contato: contato.id, outro_contato: outro.id, negocio: negocio.id ?? negocio.negocio?.id, atividade: atividade.id ?? atividade.atividade?.id, visita: visita.id ?? visita.atividade?.id, imovel: imovel.id, outro_imovel: semNegociacao.id, empreendimento: empreendimento.id, conversa: conversa.id };
  });
  // Peça do Estúdio, envio e negociação com mandato: direto no banco da conta (o caminho pela API pede
  // IA, autorização de venda vigente e proposta; o que se testa aqui é a leitura e o isolamento). O BancoFalso
  // não valida `opcoes` nem `intervalo` como o helper real: os valores abaixo seguem o schema.json à mão.
  const d = banco.dados(conta);
  const peca = await d.criar('pecas', { imovel_id: ids.imovel, formato: 'post_1x1', objetivo: 'destaque', titulo: `Peça ${rotulo}`, motor: 'interno', estado: 'rascunho', gerada_por_ia: false });
  const envio = await d.criar('envios', { contato_id: ids.contato, imovel_id: ids.imovel, tipo: 'imovel', canal: 'whatsapp', autor_tipo: 'humano', descricao: `Envio ${rotulo}`, enviado_em: new Date(), cliques: 0 });
  const negociacao = await d.criar('negociacoes', {
    codigo: `NEG-${rotulo}`, negocio_id: ids.negocio, imovel_id: ids.imovel, contato_id: ids.contato, estado: 'ativa', conduzida_por: 'ia', rodadas: 0,
    teto_estimado_comprador_c: MANDATO.teto_estimado_comprador_c, batna_estimada_comprador: MANDATO.batna_vendedor,
  });
  const mandato = await d.criar('mandatos_negociacao', {
    negociacao_id: negociacao.id, preco_pedido_c: MANDATO.preco_pedido_c, alvo_c: MANDATO.alvo_c, recuo_c: MANDATO.recuo_c, batna_vendedor: MANDATO.batna_vendedor,
    concessoes: [], passo_max_pct: 0.03, rodadas_max: 5, validade: '2027-12-31', autonomia: 'pergunta_antes', versao: 1,
  });
  await d.atualizar('negociacoes', negociacao.id, { mandato_id: mandato.id });
  return { ...ids, peca: peca.id, envio: envio.id, negociacao: negociacao.id };
}

async function semear() {
  const banco = new BancoFalso(UNICOS);
  const a = await semearConta(banco, 1, CONTA_A, 'Alfa', 1000);
  const b = await semearConta(banco, 2, CONTA_B, 'Bravo', 2000);
  return { banco, a, b };
}

// ---------- Como chamar cada ferramenta ----------

/** Nome do parâmetro do caminho → qual id da semente ele recebe. */
const PARAMETRO: Record<string, keyof Ids> = { contato: 'contato', atividade: 'visita' };
const RECURSO_DO_CAMINHO: Record<string, keyof Ids> = {
  contatos: 'contato', negocios: 'negocio', atividades: 'atividade', imoveis: 'imovel', empreendimentos: 'empreendimento', pecas: 'peca', conversas: 'conversa',
};

/** Ferramenta que pede outro registro: remover contato com negócio aberto, ou imóvel em negociação (#493), é recusado (409), então remove o que está livre. */
const ID_DA_FERRAMENTA: Record<string, keyof Ids> = { contato_remover: 'outro_contato', imovel_remover: 'outro_imovel' };

function caminhoCom(caminho: string, ids: Ids, ferramenta = '') {
  const partes = caminho.split('/');
  return partes
    .map((p, i) => {
      if (!p.startsWith(':')) return p;
      const nome = p.slice(1);
      const chave = ID_DA_FERRAMENTA[ferramenta] ?? PARAMETRO[nome] ?? RECURSO_DO_CAMINHO[partes[i - 1]];
      assert.ok(chave, `${caminho}: não sei que id pôr em :${nome}`);
      return String(ids[chave]);
    })
    .join('/');
}

/** Corpo mínimo válido de cada ferramenta de escrita (campos obrigatórios e o que a regra pede). */
function corpoDe(nome: string, ids: Ids, n: number): Record<string, unknown> | undefined {
  const quando = new Date(Date.now() + 2 * 86_400_000).toISOString();
  const corpos: Record<string, Record<string, unknown>> = {
    abordagem_feita_registrar: { texto: 'Liguei e combinamos visita', canal: 'telefone' },
    abordagem_adiar: {},
    visita_retorno_registrar: { nota: 4, texto: 'Gostou da varanda' },
    contato_criar: { nome: `Novo cliente ${n}`, telefone: `+5561977${String(n).padStart(6, '0')}` },
    contato_editar: { observacoes: 'Prefere à tarde' },
    contato_remover: {},
    contato_nota_criar: { texto: 'Quer três quartos' },
    negocio_criar: { contato_id: ids.outro_contato, pipeline: 'venda_captacao', titulo: 'Captação do apto' },
    negocio_editar: { titulo: 'Compra renegociada' },
    negocio_remover: {},
    atividade_criar: { titulo: 'Retornar ligação', quando, tipo: 'ligacao', contato_id: ids.contato },
    atividade_editar: { titulo: 'Ligar à tarde' },
    atividade_remover: {},
    imovel_criar: { tipo: 'casa', titulo: 'Casa nova', cidade: 'Brasília', bairro: 'Lago Sul', uf: 'DF' },
    imovel_editar: { titulo: 'Apto reformado' },
    imovel_remover: {},
    empreendimento_criar: { nome: `Torre ${n}` },
    empreendimento_editar: { construtora: 'Construtora Teste' },
    empreendimento_remover: {},
  };
  return corpos[nome];
}

/** Query mínima das leituras com campo obrigatório. */
const QUERY: Record<string, string> = { busca_ler: '?q=Cliente' };

type Chamar = (metodo: string, caminho: string, corpo?: unknown) => Promise<{ status: number; corpo: any }>;
let sequencia = 0;
function chamarFerramenta(chamar: Chamar, f: (typeof ferramentas)[number], ids: Ids) {
  const url = caminhoCom(f.caminho, ids, f.nome) +(f.metodo === 'GET' ? (QUERY[f.nome] ?? '') : '');
  const corpo = f.metodo === 'GET' ? undefined : (corpoDe(f.nome, ids, ++sequencia) ?? {});
  return chamar(f.metodo, url, corpo);
}

/** Retrato das linhas de uma conta (e das tabelas sem conta), para conferir quem gravou onde. */
const retrato = (banco: BancoFalso, conta = CONTA_A) =>
  JSON.stringify([...banco.tabelas].map(([t, ls]) => [t, ls.filter((l) => l.conta_id === conta || l.conta_id === undefined)]).filter(([, ls]) => ls.length));
/** As tabelas que mudaram entre dois retratos (para a mensagem de erro dizer onde). */
const mudou = (antes: string, depois: string) => {
  const a = new Map<string, string>((JSON.parse(antes) as [string, unknown][]).map(([t, l]) => [t, JSON.stringify(l)]));
  return (JSON.parse(depois) as [string, unknown][]).filter(([t, l]) => a.get(t) !== JSON.stringify(l)).map(([t]) => t).join(', ');
};

// ---------- O inventário ----------

test('o manifesto declara 37 ferramentas, e toda ferramenta de escrita tem corpo de exemplo aqui', () => {
  assert.equal(ferramentas.length, 37, 'atualize este número e os casos se uma ferramenta entrar ou sair');
  for (const f of ferramentas) if (f.metodo !== 'GET') assert.ok(corpoDe(f.nome, {} as Ids, 0), `${f.nome}: falta o corpo de exemplo no teste`);
  for (const f of ferramentas) {
    for (const [campo, def] of Object.entries(f.d.campos ?? {})) {
      if (!def.obrigatorio || f.caminho.includes(`:${campo}`)) continue;
      const tem = f.metodo === 'GET' ? (QUERY[f.nome] ?? '').includes(`${campo}=`) : campo in (corpoDe(f.nome, {} as Ids, 0) ?? {});
      assert.ok(tem, `${f.nome}: o exemplo não leva o campo obrigatório ${campo}`);
    }
  }
});

test('#441: nenhum endereço MCP passa do teto de 35, e empreendimentos têm endereço próprio', () => {
  const porEndereco = new Map<string, string[]>([['raiz', [...FERRAMENTAS_DA_PLATAFORMA]]]);
  const por = (endereco: string, nome: string) => porEndereco.set(endereco, [...(porEndereco.get(endereco) ?? []), nome]);
  for (const [nome, d] of Object.entries(bloco)) {
    if (d.classe && d.classe !== 'ferramenta') continue;
    por(d.categoria ?? 'raiz', nome);
    if (d.subcategoria) por(`${d.categoria}/${d.subcategoria}`, nome);
  }
  for (const [endereco, nomes] of porEndereco) assert.ok(nomes.length <= TETO_MCP, `${endereco}: ${nomes.length} ferramentas; ponha as que não são do uso diário numa categoria`);
  assert.deepEqual(porEndereco.get('empreendimentos')?.sort(), ['empreendimento_criar', 'empreendimento_editar', 'empreendimento_ler', 'empreendimento_remover', 'empreendimentos_listar']);
});

test('destrutivas: exatamente as cinco remoções, todas por PATCH …/remover (soft delete); nenhum GET é destrutivo', () => {
  const destrutivas = ferramentas.filter((f) => f.d.destrutiva === true).map((f) => f.nome).sort();
  assert.deepEqual(destrutivas, ['atividade_remover', 'contato_remover', 'empreendimento_remover', 'imovel_remover', 'negocio_remover']);
  for (const f of ferramentas) {
    if (f.metodo === 'GET') assert.ok(!f.d.destrutiva, `${f.nome}: GET não é destrutiva`);
    if (f.nome.endsWith('_remover')) {
      assert.equal(f.d.destrutiva, true, `${f.nome}: remover é destrutiva`);
      assert.equal(f.metodo, 'PATCH', `${f.nome}: remover é soft delete por PATCH`);
      assert.ok(f.caminho.endsWith('/remover'), `${f.nome}: caminho …/remover`);
    }
  }
});

// É o que um token SÓ DE LEITURA alcança: o shell corta da lista as que não são GET (mcp.md, "Quem vê").
// A tela "Conectar seu agente" (#298) lista as da raiz, sem as de empreendimentos (#441).
const SOMENTE_LEITURA = [
  'busca_ler', 'inicio_ler', 'numeros_ler', 'contatos_listar', 'contato_ler', 'atividade_listar', 'funil_quadro_ler',
  'imoveis_listar', 'imovel_ler', 'empreendimentos_listar', 'empreendimento_ler', 'estudio_pecas_listar',
  'estudio_peca_ler', 'pagina_ler', 'envios_listar', 'conversas_listar', 'conversa_ler',
  // Regras prontas de automação (#284), só leitura.
  'automacoes_ler',
];

test('somente leitura: as ferramentas GET são exatamente as 18 que um token só de leitura alcança', () => {
  assert.equal(SOMENTE_LEITURA.length, 18);
  assert.deepEqual(ferramentas.filter((f) => f.metodo === 'GET').map((f) => f.nome).sort(), [...SOMENTE_LEITURA].sort());
});

// ---------- Por papel e conta ----------

const A_UNICA = corretor(1, CONTA_A);
// Membro de A e B, trabalhando em A (`X-Conta: A`): lê pelo escopo de conta (backend/escopo.ts).
const A_VARIAS = { ...corretor(5, CONTA_A), contas: [CONTA_A, CONTA_B] } satisfies Ator;
const ADMIN: Ator = { usuario: 8, conta: CONTA_A, papeis: [], nivel: 'admin', extras: EXTRAS };

for (const [rotulo, ator] of [['corretor da conta A', A_UNICA], ['corretor de várias contas com X-Conta: A', A_VARIAS], ['admin do app sem papel', ADMIN]] as const) {
  test(`dono: ${rotulo} usa as 37 ferramentas (2xx), na conta A`, async () => {
    for (const f of ferramentas) {
      // Banco novo por ferramenta: uma remoção não tira o registro de que a próxima precisa.
      const { banco, a } = await semear();
      const antesA = retrato(banco, CONTA_A);
      const antesB = retrato(banco, CONTA_B);
      await comServidor(rotas, ator, banco, {}, async (chamar) => {
        const r = await chamarFerramenta(chamar, f, a);
        assert.ok(r.status >= 200 && r.status < 300, `${f.nome}: ${r.status} ${JSON.stringify(r.corpo)}`);
      });
      { const depoisB = retrato(banco, CONTA_B); assert.ok(depoisB === antesB, `${f.nome}: mexeu na conta B (${mudou(antesB, depoisB)})`); }
      // A escrita gravou de fato na conta A; a leitura não gravou nada (issue #32: nenhum GET grava).
      const depoisA = retrato(banco, CONTA_A);
      if (f.metodo === 'GET') assert.ok(depoisA === antesA, `${f.nome}: o GET gravou (${mudou(antesA, depoisA)})`);
      else assert.ok(depoisA !== antesA, `${f.nome}: a escrita não gravou nada na conta A`);
    }
  });
}

const NEGADOS: [string, Ator, number, string][] = [
  ['negociador humano da conta A', { usuario: 3, conta: CONTA_A, papeis: ['negociador'], extras: EXTRAS }, 403, 'SEM_PAPEL'],
  // O cliente do MVP entra por link com token e não tem papel no app.
  ['cliente (sem papel)', { usuario: 4, conta: CONTA_A, papeis: [], extras: EXTRAS }, 403, 'SEM_PAPEL'],
  // A equipe da plataforma não lê dado de corretor pelo app.
  ['equipe da plataforma (operacao)', { usuario: 9, conta: null, papeis: ['operacao'], extras: EXTRAS }, 403, 'SEM_PAPEL'],
  ['equipe da plataforma (operacao) dentro da conta A', { usuario: 9, conta: CONTA_A, papeis: ['operacao'], extras: EXTRAS }, 403, 'SEM_PAPEL'],
  // D-79: sem a conta ativa nem a leitura passa (misturaria contas); a issue pedia só as escritas, e o
  // app recusa também os GET.
  ['corretor de várias contas sem X-Conta', { usuario: 5, conta: null, contas: [CONTA_A, CONTA_B], papeis: ['corretor'], extras: EXTRAS }, 400, 'CONTA_NAO_INFORMADA'],
  ['corretor sem conta', { usuario: 6, conta: null, papeis: ['corretor'], extras: EXTRAS }, 409, 'SEM_CONTA'],
];

for (const [rotulo, ator, status, codigo] of NEGADOS) {
  test(`negado: ${rotulo} → ${status} ${codigo} nas 37 ferramentas, sem mexer em nada`, async () => {
    const { banco, a } = await semear();
    const antes = retrato(banco);
    await comServidor(rotas, ator, banco, {}, async (chamar) => {
      for (const f of ferramentas) {
        const r = await chamarFerramenta(chamar, f, a);
        assert.equal(r.status, status, `${f.nome}: ${r.status} ${JSON.stringify(r.corpo)}`);
        assert.equal(r.corpo?.codigo, codigo, `${f.nome}: ${JSON.stringify(r.corpo)}`);
      }
    });
    assert.equal(retrato(banco), antes, 'quem foi barrado gravou alguma coisa');
  });
}

test('outra conta: o corretor de B chamando com id da conta A recebe 404 em toda ferramenta com :parametro', async () => {
  const comParametro = ferramentas.filter((f) => f.caminho.includes('/:'));
  assert.ok(comParametro.length >= 19, `ferramentas com parâmetro: ${comParametro.length}`);
  for (const ator of [corretor(2, CONTA_B), { ...corretor(5, CONTA_B), contas: [CONTA_A, CONTA_B] } satisfies Ator]) {
    const { banco, a } = await semear();
    const antes = retrato(banco);
    await comServidor(rotas, ator, banco, {}, async (chamar) => {
      for (const f of comParametro) {
        const r = await chamarFerramenta(chamar, f, a);
        assert.equal(r.status, 404, `${f.nome} (${ator.contas ? 'várias contas' : 'conta B'}): ${r.status} ${JSON.stringify(r.corpo)}`);
      }
    });
    assert.equal(retrato(banco), antes, 'o corretor de B mexeu em linha da conta A');
  }
});

// ---------- Sigilo e isolamento das leituras ----------

test('sigilo: nenhuma ferramenta GET devolve valor nem chave de recuo, alvo, BATNA ou teto estimado', async () => {
  const { banco, a } = await semear();
  for (const ator of [A_UNICA, A_VARIAS]) {
    await comServidor(rotas, ator, banco, {}, async (chamar) => {
      for (const f of ferramentas.filter((x) => x.metodo === 'GET')) {
        const r = await chamarFerramenta(chamar, f, a);
        assert.equal(r.status, 200, f.nome);
        const texto = JSON.stringify(r.corpo);
        for (const chave of CHAVES_SIGILOSAS) assert.ok(!texto.includes(`"${chave}"`), `${f.nome}: devolveu a chave ${chave}`);
        for (const valor of VALORES_SIGILOSOS) assert.ok(!texto.includes(valor), `${f.nome}: devolveu o valor marcado ${valor}`);
      }
    });
  }
});

const LISTAS = ['contatos_listar', 'atividade_listar', 'imoveis_listar', 'empreendimentos_listar', 'estudio_pecas_listar', 'envios_listar', 'conversas_listar', 'busca_ler', 'funil_quadro_ler'];

/** Todo número que aparece em chave `id` ou `*_id` (exceto `conta_id`), em qualquer profundidade da resposta. */
function idsNaResposta(v: unknown, achados = new Set<number>()): Set<number> {
  if (Array.isArray(v)) for (const x of v) idsNaResposta(x, achados);
  else if (v && typeof v === 'object') {
    for (const [k, x] of Object.entries(v)) {
      if ((k === 'id' || (k.endsWith('_id') && k !== 'conta_id')) && typeof x === 'number') achados.add(x);
      else idsNaResposta(x, achados);
    }
  }
  return achados;
}

test('isolamento de lista: nenhuma ferramenta de lista do corretor de A devolve nome nem id da conta B', async () => {
  const { banco, a } = await semear();
  // O id vem de uma sequência única do banco (BancoFalso.seq), entre tabelas e contas: o id de uma linha de B
  // nunca é o de uma linha de A. Comparação exata de número em chave de id, não de substring (1 não está em 12).
  const idsDeB = new Set<number>();
  for (const ls of banco.tabelas.values()) for (const l of ls) if (l.conta_id === CONTA_B) idsDeB.add(l.id as number);
  assert.ok(idsDeB.size >= 10, `a semente de B deveria ter várias linhas (${idsDeB.size})`);
  for (const ator of [A_UNICA, A_VARIAS]) {
    await comServidor(rotas, ator, banco, {}, async (chamar) => {
      for (const nome of LISTAS) {
        const f = ferramentas.find((x) => x.nome === nome)!;
        assert.ok(f, nome);
        // A busca procura "Cliente", que existe nas duas contas: só pode achar o de A.
        const r = await chamarFerramenta(chamar, f, a);
        assert.equal(r.status, 200, nome);
        const texto = JSON.stringify(r.corpo);
        assert.ok(!texto.includes('Bravo'), `${nome}: devolveu registro da conta B`);
        const vazados = [...idsNaResposta(r.corpo)].filter((id) => idsDeB.has(id));
        assert.deepEqual(vazados, [], `${nome}: devolveu id de registro da conta B`);
        assert.ok(/Alfa/.test(texto), `${nome}: a lista da conta A veio vazia (o teste não provaria nada)`);
      }
    });
  }
});

// ---------- "Quem esfriou esta semana?" (Pronto quando do M8) ----------

test('"quem esfriou esta semana?": temperatura=frio&temperatura_desde devolve só quem esfriou no período, só da conta ativa', async () => {
  const banco = new BancoFalso(UNICOS);
  const dia = 86_400_000;
  const em = (dias: number) => new Date(Date.now() - dias * dia).toISOString();
  const semear1 = async (conta: number, nome: string, temperatura: string, dias: number) =>
    banco.dados(conta).criar('contatos', { nome, papeis: 'comprador', responsavel_id: 1, temperatura, temperatura_autor: 'regra', temperatura_em: em(dias) });
  await semear1(CONTA_A, 'Xavier', 'frio', 3);
  await semear1(CONTA_A, 'Yara', 'frio', 10);
  await semear1(CONTA_A, 'Zeca', 'morno', 1);
  await semear1(CONTA_B, 'Wagner', 'frio', 2);
  // Como o agente pediria: "desde há 7 dias", ISO com fuso.
  const seteDias = new Date(Date.now() - 7 * dia);
  const comFuso = new Date(seteDias.getTime() - 3 * 3_600_000).toISOString().replace('Z', '-03:00');
  const nomes = (r: { corpo: any }) => (r.corpo.dados as any[]).map((c) => c.nome).sort();
  for (const ator of [A_UNICA, A_VARIAS]) {
    await comServidor(rotas, ator, banco, {}, async (chamar) => {
      assert.deepEqual(nomes(await chamar('GET', `/contatos?temperatura=frio&temperatura_desde=${encodeURIComponent(comFuso)}`)), ['Xavier']);
      // Sem o filtro novo, o antigo não mudou: todos os frios da conta.
      assert.deepEqual(nomes(await chamar('GET', '/contatos?temperatura=frio')), ['Xavier', 'Yara']);
      // Valor inválido é ignorado, como os outros filtros de data da rota.
      assert.deepEqual(nomes(await chamar('GET', '/contatos?temperatura=frio&temperatura_desde=ontem')), ['Xavier', 'Yara']);
      // Sem temperatura: todos cuja temperatura mudou no período.
      assert.deepEqual(nomes(await chamar('GET', `/contatos?temperatura_desde=${encodeURIComponent(comFuso)}`)), ['Xavier', 'Zeca']);
    });
  }
  await comServidor(rotas, corretor(2, CONTA_B), banco, {}, async (chamar) => {
    assert.deepEqual(nomes(await chamar('GET', `/contatos?temperatura=frio&temperatura_desde=${encodeURIComponent(comFuso)}`)), ['Wagner']);
  });
});

test('contatos_listar declara temperatura_desde como texto, e a descrição menciona o filtro', () => {
  const d = bloco.contatos_listar;
  assert.equal(d.campos?.temperatura_desde?.tipo, 'texto');
  assert.ok(!d.campos?.temperatura_desde?.obrigatorio);
  assert.match(d.descricao ?? '', /esfriou desde/);
});

test('B8 (#368): "Para você" (ler, decidir e desfazer) não é ferramenta MCP — quem aprova é o corretor, na tela', () => {
  const paraVoce = Object.entries(bloco).filter(([, d]) => d.rota.split(' ')[1].startsWith('/para-voce'));
  assert.deepEqual(paraVoce.map(([, d]) => d.rota).sort(), ['GET /para-voce', 'GET /para-voce/:id', 'POST /para-voce/:id/decidir', 'POST /para-voce/:id/desfazer']);
  for (const [nome, d] of paraVoce) assert.equal(d.classe, 'auxiliar_de_tela', `${nome}: fora do MCP`);
  assert.ok(!ferramentas.some((f) => f.caminho.startsWith('/para-voce')));
});
