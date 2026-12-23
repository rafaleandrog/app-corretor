import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { TemplateResult } from 'lit';
import { estadoCarregando, estadoErro, estadoTela, estadoVazio } from '../frontend/estados';
import { filtros, MAX_ATALHOS, type OpcoesFiltros } from '../frontend/visual';

// Rodada 5, R5-05 (#449): a peça `filtros` (lê e grava os filtros na URL) e as três funções de estado.

/** Navegador mínimo, com o `urbiVerso.formulario` respondendo o que o teste mandar. */
function navegador(endereco: string, resposta: Record<string, unknown> | null = null) {
  const url = new URL(endereco, 'https://instancia.exemplo');
  const formularios: any[] = [];
  const g = globalThis as Record<string, unknown>;
  g.window = { location: url };
  g.history = {
    state: null,
    replaceState(_e: unknown, _t: string, nova: string) {
      const n = new URL(nova, url);
      url.pathname = n.pathname;
      url.search = n.search;
    },
  };
  g.urbiVerso = {
    subRota: () => url.pathname.replace(/^\/portal_corretor/, '') || '/',
    href: (sub: string) => `/portal_corretor${sub}`,
    contexto: () => ({ conta: { resolucao: 'escopado', contas: [{ id: 100, nome: 'A' }], contaEscrita: 100 } }),
    formulario: async (op: unknown) => (formularios.push(op), resposta),
  };
  return { url, formularios };
}

/** Texto de um template do lit, com os aninhados. */
function texto(v: unknown): string {
  if (Array.isArray(v)) return v.map(texto).join('');
  if (v && typeof v === 'object' && 'strings' in v) {
    const t = v as TemplateResult;
    return t.strings.map((s, i) => s + (i < t.values.length ? texto(t.values[i]) : '')).join('');
  }
  return typeof v === 'string' || typeof v === 'number' ? String(v) : '';
}

/** Os manipuladores de um evento, na ordem em que o template os liga. */
function ouvintes(v: unknown, evento: string, achados: Function[] = []): Function[] {
  if (Array.isArray(v)) v.forEach((x) => ouvintes(x, evento, achados));
  else if (v && typeof v === 'object' && 'strings' in v) {
    const t = v as TemplateResult;
    t.values.forEach((valor, i) => {
      if (typeof valor === 'function' && t.strings[i].endsWith(`@${evento}=`)) achados.push(valor);
      else ouvintes(valor, evento, achados);
    });
  }
  return achados;
}

const CAMPOS = [
  { nome: 'temperatura', tipo: 'selecao' as const, rotulo: 'Temperatura', opcoes: [{ valor: 'quente', rotulo: 'Quente' }] },
  { nome: 'origem', tipo: 'selecao' as const, rotulo: 'Origem', opcoes: [{ valor: 'pagina', rotulo: 'Minha página' }] },
  { nome: 'so_meus', tipo: 'booleano' as const, rotulo: 'Só meus' },
];
const PRONTOS = [{ id: 'todos', rotulo: 'Todos', valor: '' }, ...['novos', 'sem_contato', 'quentes', 'retorno_vencido', 'sexto'].map((id) => ({ id, rotulo: id }))];

function peca(extra: Partial<OpcoesFiltros> = {}) {
  const mudou: Record<string, string>[] = [];
  const t = filtros({ busca: { dica: 'Buscar' }, chave: 'pronto', opcoes: PRONTOS, mais: { campos: CAMPOS }, aoMudar: (m) => mudou.push(m), ...extra } as OpcoesFiltros);
  return { t, mudou };
}

test('filtros: desenha o que está na URL, com no máximo cinco atalhos e a contagem dos critérios ativos', () => {
  navegador('/portal_corretor/clientes?busca=ana&pronto=novos&origem=pagina&so_meus=false&item=7');
  const { t } = peca();
  const h = texto(t);
  assert.match(h, /<urbi-input label=Buscar [^>]*placeholder=Buscar valor=ana/);
  assert.match(h, /ativo=novos/);
  assert.match(h, />Filtros \(1\)</, 'booleano desmarcado, atalho, busca e item não contam');
  assert.doesNotMatch(h, /style=|variante=primario/);
  const chips = t.values.find((v): v is TemplateResult => !!v && typeof v === 'object' && texto(v).includes('urbi-chips-atalho'))!;
  const opcoes = chips.values[0] as { id: string }[];
  assert.equal(opcoes.length, MAX_ATALHOS);
  assert.deepEqual(Object.keys(opcoes[0]), ['id', 'rotulo']);
  navegador('/portal_corretor/clientes');
  const limpo = texto(peca().t);
  assert.match(limpo, /ativo=todos/);
  assert.match(limpo, />Filtros</);
});

test('filtros: partes opcionais', () => {
  navegador('/portal_corretor/clientes?visao=funil');
  const h = texto(filtros({ aoMudar: () => {} }));
  assert.doesNotMatch(h, /urbi-input|urbi-chips-atalho|urbi-botao/);
});

test('filtros: busca e atalho gravam na URL, apagam a paginação e avisam a tela com o que mudou', () => {
  const { url } = navegador('/portal_corretor/clientes?pagina=3&item=7&pronto=novos');
  const { t, mudou } = peca();
  ouvintes(t, 'urbi:input-change')[0]({ detail: { valor: 'bia' } });
  assert.equal(url.search, '?item=7&pronto=novos&busca=bia');
  ouvintes(t, 'urbi:chip-atalho:click')[0]({ detail: { id: 'todos' } });
  assert.equal(url.search, '?item=7&busca=bia');
  assert.deepEqual(mudou, [{ busca: 'bia' }, { pronto: '' }]);
});

const esperar = () => new Promise((r) => setImmediate(r));

test('filtros: o botão abre o formulário com os valores da URL e grava a resposta', async () => {
  const { url, formularios } = navegador('/portal_corretor/clientes?origem=pagina&pagina=2', { temperatura: 'quente', origem: null, so_meus: true });
  const campos = [...CAMPOS];
  const { t, mudou } = peca({ mais: { campos, mensagem: 'Combinam com a busca.' } });
  ouvintes(t, 'click')[0]();
  await esperar();
  assert.equal(formularios[0].titulo, 'Filtros');
  assert.equal(formularios[0].rotuloConfirmar, 'Aplicar');
  assert.equal(formularios[0].mensagem, 'Combinam com a busca.');
  assert.deepEqual(formularios[0].campos.map((c: any) => c.valor), [null, 'pagina', false]);
  assert.equal(url.search, '?temperatura=quente&so_meus=true');
  assert.deepEqual(mudou, [{ temperatura: 'quente', origem: '', so_meus: 'true' }]);
});

test('filtros: `valor` no campo vale no lugar da URL; cancelar não grava nada', async () => {
  const { url, formularios } = navegador('/portal_corretor/clientes?pronto=quentes', null);
  const { t, mudou } = peca({ mais: { campos: [{ nome: 'temperatura', tipo: 'selecao', rotulo: 'Temperatura', valor: 'quente', opcoes: [{ valor: 'quente', rotulo: 'Quente' }] }] } });
  ouvintes(t, 'click')[0]();
  await esperar();
  assert.equal(formularios[0].campos[0].valor, 'quente');
  assert.equal(url.search, '?pronto=quentes');
  assert.deepEqual(mudou, []);
});

test('os três estados: carregando, vazio com até três ações e erro com "Tentar de novo"', () => {
  assert.match(texto(estadoCarregando('Carregando clientes…')), /<urbi-loading mensagem=Carregando clientes…>/);
  const vazio = texto(estadoVazio({ mensagem: 'Seus clientes aparecem aqui', dica: 'Cadastre o primeiro.', acoes: ['A', 'B', 'C', 'D'].map((rotulo) => ({ rotulo, aoEscolher: () => {} })) }));
  assert.match(vazio, /<urbi-estado-vazio/);
  assert.match(vazio, /submensagem=Cadastre o primeiro\./);
  assert.equal((vazio.match(/<urbi-botao/g) ?? []).length, 3);
  assert.doesNotMatch(vazio, /Exemplo/);
  const comExemplo = texto(estadoVazio({ exemplo: ['Marina Souza · Novo'] }));
  assert.match(comExemplo, />Exemplo<\/urbi-badge>/);
  assert.doesNotMatch(comExemplo, /class=/, 'o cartão de exemplo não depende de classe de CSS');
  let tentou = 0;
  const erro = estadoErro({ mensagem: 'Não foi possível carregar os clientes agora.', aoTentar: () => tentou++ });
  assert.match(texto(erro), /<urbi-banner variante="erro"[\s\S]*Não foi possível carregar os clientes agora\.[\s\S]*Tentar de novo/);
  ouvintes(erro, 'click')[0]();
  assert.equal(tentou, 1);
  // `estadoTela`, que as telas de hoje usam, desenha com as mesmas três.
  assert.equal(texto(estadoTela('carregando', { mensagem: 'x' })), texto(estadoCarregando('x')));
  assert.equal(texto(estadoTela('vazio', { mensagem: 'x', submensagem: 'y' })), texto(estadoVazio({ mensagem: 'x', dica: 'y' })));
  assert.equal(texto(estadoTela('erro', { mensagem: 'x' })), texto(estadoErro({ mensagem: 'x' })));
});
