import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { nothing } from 'lit';
import { acoesDoCabecalho, fraseDoCabecalho, informarFrase, soltarFrase, voltarDoCabecalho } from '../frontend/cabecalho';
import { ENDERECOS, resolverEndereco, contatoDoEndereco } from '../frontend/enderecos';
import { ESTADOS, estadoDaFalha, estadoTela, type EstadoTela } from '../frontend/estados';
import { comAssistente, DUAS_COLUNAS, FORMAS, LARGURAS, largurasDuasColunas, moldura, telaInteira, type FormaColunas } from '../frontend/moldura';
import { destinoDeCriar, OPCOES_CRIAR } from '../frontend/criar';
import { abrirAssistente, abrirAssistenteSobre, assistenteAberto, fecharAssistente, lembrarContato, lembrarTela } from '../frontend/telas/assistente';
import { itemDaUrl, itemNaUrl, pedidoDeCriar } from '../frontend/visual';

// Moldura do Padrão B (item B1): os 7 estados, os apelidos, o Assistente na coluna de contexto, o
// `?item=` e a estrutura de primitivos. Sem navegador: o template do lit é achatado em texto, com os
// valores no lugar (o teste no Chromium, `moldura-chromium.test.ts`, confere o DOM de verdade).

/** Achata um TemplateResult (e o que vier dentro) em HTML, com cada valor no lugar do marcador. */
function texto(v: unknown): string {
  if (v === nothing || v === null || v === undefined || v === false) return '';
  if (Array.isArray(v)) return v.map(texto).join('');
  const t = v as { strings?: readonly string[]; values?: unknown[] };
  if (t && t.strings && t.values) {
    // Valor de atributo (`nome=${v}`) sai entre aspas, como no HTML escrito à mão.
    return t.strings.reduce((acc, s, i) => {
      if (i >= t.values!.length) return acc + s;
      const v = texto(t.values![i]);
      // `nome=${nothing}`: o atributo não existe no elemento.
      if (t.values![i] === nothing && /[\w-]=$/.test(s)) return acc + s.replace(/\s+[\w-]+=$/, '');
      return acc + s + (/[\w-]=$/.test(s) ? `"${v}"` : v);
    }, '');
  }
  if (typeof v === 'function') return '';
  if (typeof v === 'object') return '[objeto]';
  return String(v);
}

// Navegador mínimo: a URL da app é `/portal_corretor/<sub>`; `navegarSub` empilha, `replaceState` troca.
function navegador(endereco: string) {
  const url = new URL(endereco, 'https://instancia.exemplo');
  const navegou: string[] = [];
  const chamadas: string[] = [];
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
  g.localStorage = undefined;
  g.urbiVerso = {
    subRota: () => url.pathname.replace(/^\/portal_corretor/, '') || '/',
    href: (sub: string) => `/portal_corretor${sub.startsWith('/') ? sub : `/${sub}`}`,
    navegarSub: (sub: string) => navegou.push(sub),
    usuario: () => ({ id: 1, nome: 'Marina' }),
    contexto: () => ({ contaEscrita: 100 }),
    api: async (rota: string) => (chamadas.push(rota), rota === '/assistente/ia' ? { assistente: false } : {}),
  };
  return { url, navegou, chamadas };
}

/** O `urbi-chat` é filho direto do painel: nenhum `urbi-hospedeiro` aberto à sua volta. */
function chatSolto(h: string) {
  const i = h.indexOf('<urbi-chat');
  assert.ok(i >= 0, 'o chat está na página');
  assert.ok(h.lastIndexOf('<urbi-hospedeiro', i) < h.lastIndexOf('</urbi-hospedeiro>', i), 'sem hospedeiro em volta do chat');
  assert.match(h.slice(i), /^<urbi-chat\s+slot="direita"\s+expandir/);
}

const MARCAS: Record<EstadoTela, RegExp[]> = {
  carregando: [/<urbi-loading/],
  vazio: [/<urbi-estado-vazio/, /Nenhum imóvel ainda/, /<urbi-botao[^>]*>Cadastrar o primeiro imóvel/],
  erro: [/<urbi-banner variante="erro"/, /Tentar de novo/],
  sem_permissao: [/<urbi-estado-vazio/, /mensagem="Não encontrado"/],
  desconectada: [/<urbi-banner variante="alerta"/, /Seu Instagram desconectou\./, />Reconectar</],
  sem_credito: [/<urbi-banner variante="alerta"/, /Créditos do mês acabaram\. O Mensageiro e o Negociador passaram a pedir sua aprovação\./],
  ia_indisponivel: [/<urbi-banner variante="info"/, /IA indisponível agora/],
};

test('os 7 estados obrigatórios (11.0.4) saem dos primitivos, cada um com a frase da spec', () => {
  navegador('/portal_corretor/numeros');
  assert.deepEqual([...ESTADOS], Object.keys(MARCAS));
  for (const tipo of ESTADOS) {
    const op = tipo === 'vazio' ? { mensagem: 'Nenhum imóvel ainda', acao: { rotulo: 'Cadastrar o primeiro imóvel', aoEscolher: () => {} } } : { aoTentar: () => {} };
    const h = texto(estadoTela(tipo, op));
    for (const marca of MARCAS[tipo]) assert.match(h, marca, `${tipo}: ${marca}`);
    assert.doesNotMatch(h, /style=|<style/, `${tipo}: sem CSS na tela`);
  }
  // Falha de carga: 404 e 403 são "Não encontrado" (D-40); o resto é erro com tentar de novo, sem o texto técnico.
  const erroConsole = console.error;
  console.error = () => {};
  try {
    assert.match(texto(estadoDaFalha({ status: 404 }, () => {})), /Não encontrado/);
    assert.match(texto(estadoDaFalha({ status: 403 }, () => {})), /Não encontrado/);
    const h = texto(estadoDaFalha(Object.assign(new Error('relation contatos does not exist'), { status: 500 }), () => {}));
    assert.match(h, /Tentar de novo/);
    assert.doesNotMatch(h, /relation/);
  } finally {
    console.error = erroConsole;
  }
});

test('cada endereço antigo abre a tela nova certa (spec 11.0.5, D-103)', () => {
  const esperado: Record<string, string> = {
    '/': 'hoje',
    '/hoje': 'hoje',
    '/agenda': 'hoje',
    '/assistente': 'hoje',
    '/desempenho': 'numeros',
    '/numeros': 'numeros',
    '/funil': 'clientes',
    '/conta': 'ajustes',
    '/empreendimentos': 'imoveis',
    '/pagina': 'pagina',
    '/ajustes/conexoes': 'ajustes',
  };
  for (const [sub, chave] of Object.entries(esperado)) assert.equal(resolverEndereco(sub).chave, chave, sub);
  assert.equal(resolverEndereco('/desempenho/').chave, 'numeros', 'barra no fim');
  assert.deepEqual(resolverEndereco('/clientes/12'), { chave: 'cliente', param: '12' });
  assert.deepEqual(resolverEndereco('/qualquer'), {});
  // Todo endereço da tabela abre uma tela.
  for (const sub of Object.keys(ENDERECOS)) assert.ok(resolverEndereco(sub).chave, sub);
  assert.equal(contatoDoEndereco('/clientes/7'), 7);
  assert.equal(contatoDoEndereco('/clientes'), null);
});

/** O lado direito do cabeçalho de uma tela do corretor sem ação própria. */
const comuns = () => texto(acoesDoCabecalho({ titulo: 'Clientes' }, { comum: true, conta: nothing }));

test('estrutura da moldura (D-155, rodada 4): duas colunas na página do shell, o contexto dentro do foco, sem trilho, sem CSS próprio', () => {
  navegador('/portal_corretor/numeros');
  fecharAssistente();
  const h = texto(moldura({ menu: '/numeros', lista: 'LISTA', centro: 'CENTRO', contexto: 'CONTEXTO' }, () => {}));
  // Duas colunas visíveis no `urbi-3-colunas` (largura livre): a lista na esquerda, o foco na direita e o
  // centro vazio, com as larguras da forma (padrão: `lista-foco`).
  const l = largurasDuasColunas('lista-foco');
  const ordem = [
    new RegExp(`<urbi-3-colunas gap="8px"\\s+largura-esquerda="${l.esquerda.replace(/[()*.]/g, '\\$&')}" largura-direita="${l.direita.replace(/[()*.]/g, '\\$&')}"\\s+painel-esquerda="principal" painel-direita="principal"`),
    /<urbi-hospedeiro slot="esquerda" expandir>LISTA<\/urbi-hospedeiro>/,
    /<urbi-hospedeiro slot="direita" expandir>CENTROCONTEXTO<\/urbi-hospedeiro>/,
    /<\/urbi-3-colunas>/,
  ];
  let desde = 0;
  for (const r of ordem) {
    const m = h.slice(desde).match(r);
    assert.ok(m, `fora de ordem ou ausente: ${r}`);
    desde += m!.index! + m![0].length;
  }
  // Sem trilho, sem inbox (o menu lateral da D-140 saiu na rodada 4), sem resize nem colapso, nada no centro.
  for (const proibido of ['urbi-inbox', 'urbi-trilho-atalhos', 'urbi-2x1', 'redimensionavel', 'colapsavel', 'colapsada', 'slot="centro"']) assert.ok(!h.includes(proibido), proibido);
  assert.deepEqual(DUAS_COLUNAS, { entre: 16, gap: '8px' });
  // As quatro formas da rodada 5 (REGRAS.md § 3), e só elas: a esquerda é a fração da área útil; a direita, o resto.
  assert.deepEqual(FORMAS, { 'principal-lateral': 0.67, 'lista-foco': 0.43, 'menu-foco': 0.26, meio: 0.5 });
  for (const [forma, f] of Object.entries(FORMAS)) {
    const h = texto(moldura({ menu: '/', forma: forma as FormaColunas, lista: 'L', centro: 'C' }, () => {}));
    assert.ok(h.includes(`largura-esquerda="calc((100% - 16px) * ${f.toFixed(2)})" largura-direita="calc((100% - 16px) * ${(1 - f).toFixed(2)})"`), forma);
  }
  // O destaque abre a coluna da direita, antes do centro.
  assert.match(texto(moldura({ menu: '/', destaque: 'AGORA', lista: 'L', centro: 'C', contexto: 'X' }, () => {})), /slot="direita" expandir>AGORACX</);
  assert.match(texto(moldura({ menu: '/', destaque: 'AGORA', centro: 'C', contexto: 'X' }, () => {})), /slot="direita" expandir>AGORAX</, 'sem lista');
  // No celular ele sobe para o topo da tela, com o painel ativo e o resto embaixo.
  Object.assign((globalThis as any).window, { matchMedia: () => ({ matches: true }) });
  const op = { menu: '/', destaque: 'AGORA', lista: 'L', centro: 'C', contexto: 'X' };
  assert.equal(texto(moldura(op, () => {})), '<urbi-hospedeiro expandir>AGORACXL</urbi-hospedeiro>');
  assert.equal(texto(moldura({ ...op, painel: 'esquerda' }, () => {})), '<urbi-hospedeiro expandir>AGORALCX</urbi-hospedeiro>');
  delete (globalThis as any).window.matchMedia;
  // Dentro da aba de um `urbi-abas`: a moldura entra no slot da aba.
  assert.match(texto(moldura({ menu: '/', slot: 'aba-ficha', lista: 'L', centro: 'C' }, () => {})), /<urbi-3-colunas slot="aba-ficha"/);
  // Sem contexto, o foco é só o centro (não há mais a coluna de contexto vazia).
  const semContexto = texto(moldura({ menu: '/numeros', lista: 'LISTA', centro: 'CENTRO' }, () => {}));
  assert.match(semContexto, /slot="direita" expandir>CENTRO<\/urbi-hospedeiro>/);
  assert.doesNotMatch(semContexto, /urbi-estado-vazio/);
  // Centro solto (quadro do Funil): segue nas três colunas da v2 até a fase da tela.
  const solto = texto(moldura({ menu: '/clientes', lista: 'LISTA', centro: 'SOLTO', centroSolto: true, contexto: 'CONTEXTO' }, () => {}));
  assert.match(solto, /<urbi-3-colunas\s+largura-esquerda="360px" largura-direita="340px"[\s\S]*LISTA[\s\S]*SOLTO[\s\S]*slot="direita" expandir>CONTEXTO/);
  assert.deepEqual(LARGURAS, { lista: '360px', contexto: '340px', assistente: '380px' });
  // Sem lista: só foco e contexto, no `urbi-2x1`.
  const dois = texto(moldura({ menu: '/', centro: 'CENTRO', contexto: 'CONTEXTO' }, () => {}));
  assert.match(dois, /<urbi-2x1>\s*<urbi-hospedeiro slot="esquerda" expandir>CENTRO<\/urbi-hospedeiro>\s*<urbi-hospedeiro slot="direita" expandir>CONTEXTO/);
  assert.doesNotMatch(dois, /urbi-3-colunas/);
  // Nenhum CSS estrutural nos arquivos da moldura (spec 11.0.1: as larguras são as do primitivo).
  for (const arq of ['frontend/moldura.ts', 'frontend/cabecalho.ts', 'frontend/estados.ts', 'frontend/criar.ts', 'frontend/enderecos.ts']) {
    const fonte = readFileSync(resolve(process.cwd(), arq), 'utf8');
    assert.doesNotMatch(fonte, /\bcss`|style=|<style|static styles/, arq);
  }
});

test('cabeçalho igual (rodada 5): ações da tela, conta, Buscar, Assistente e Criar, nessa ordem, no slot actions', () => {
  navegador('/portal_corretor/clientes');
  fecharAssistente();
  const cab = { titulo: 'Clientes', subtitulo: '6 clientes', voltar: { texto: 'Início', sub: '/' }, acoes: [
    { rotulo: 'Importar', sub: '/clientes/importar' },
    { rotulo: 'Salvar', variante: 'primario' as const, desabilitado: true, aoEscolher: () => {} },
    { rotulo: 'Tirar do ar', perigo: true, noMenu: true as const, aoEscolher: () => {} },
  ] };
  const h = texto(acoesDoCabecalho(cab, { comum: true, conta: 'CONTA' }));
  assert.match(h, /^<urbi-linha slot="actions" quebrar>/, 'a linha quebra (#171): nada sai cortado');
  const ordem = ['>Importar<', '>Salvar<', 'ariaLabel="Mais ações"', '>Tirar do ar<', 'CONTA', 'ariaLabel="Buscar"', 'ariaLabel="Abrir o Assistente"', '>Criar<', ...OPCOES_CRIAR.map((o) => `>${o.rotulo}<`)].map((t) => h.indexOf(t));
  assert.ok(ordem.every((n, i) => n >= 0 && (i === 0 || n > ordem[i - 1])), String(ordem));
  assert.match(h, /href="\/portal_corretor\/clientes\/importar"/, 'ação com sub-rota é link');
  // Negociador humano e equipe: sem os três; sem ação própria e sem seletor, nada no slot.
  assert.doesNotMatch(texto(acoesDoCabecalho(cab, { comum: false, conta: nothing })), /Buscar|Assistente|Criar/);
  assert.equal(acoesDoCabecalho({ titulo: 'X' }, { comum: false, conta: nothing }), nothing);
  assert.match(texto(voltarDoCabecalho(cab)), /<urbi-botao-voltar slot="voltar" texto="Início" rotulo="Voltar para Início" href="\/portal_corretor\/"/);
  assert.equal(voltarDoCabecalho({ titulo: 'X' }), nothing);
  // A frase: a do componente que leu o dado vence a da tela, e sai com ele.
  const dono = {};
  assert.equal(fraseDoCabecalho(cab), '6 clientes');
  informarFrase(dono, '2 atrasados');
  assert.equal(fraseDoCabecalho(cab), '2 atrasados');
  soltarFrase(dono);
  assert.equal(fraseDoCabecalho(cab), '6 clientes');
  assert.equal(fraseDoCabecalho({ titulo: 'X' }), '', 'pode ficar vazia');
});

test('o Assistente abre e fecha na coluna de contexto e leva o contato em foco (D-109)', async () => {
  const { chamadas } = navegador('/portal_corretor/clientes/7');
  fecharAssistente();
  lembrarTela('/clientes/7');
  lembrarContato({ id: 7, nome: 'Ana Souza' });
  const op = { menu: '/clientes', lista: 'LISTA', centro: 'CENTRO', contexto: 'CONTEXTO' };
  // Fechado: duas colunas, o contexto embaixo do centro, no foco.
  assert.match(texto(moldura(op, () => {})), /slot="direita" expandir>CENTROCONTEXTO/);

  // Aberto, o mesmo `urbi-3-colunas`: o foco (centro e contexto) passa ao slot do centro, as larguras voltam às
  // da v2 (360 · flexível · 380) e o painel entra na direita.
  abrirAssistente();
  assert.equal(assistenteAberto(), true);
  await new Promise((r) => setTimeout(r, 0));
  assert.ok(chamadas.includes('/assistente/ia'), 'sonda o slot ao abrir');
  let h = texto(moldura(op, () => {}));
  assert.match(h, /slot="esquerda" expandir>LISTA/);
  assert.match(h, /slot="centro" expandir>CENTROCONTEXTO/);
  assert.match(h, /largura-esquerda="360px" largura-direita="380px"/);
  // Topo (título, Fechar, aviso, contato) num hospedeiro de altura natural; o chat solto no slot `direita`.
  assert.match(h, /<urbi-hospedeiro slot="direita">[\s\S]*Assistente[\s\S]*Fechar[\s\S]*Sobre: Ana Souza[\s\S]*<\/urbi-hospedeiro>\s*<urbi-chat/);
  chatSolto(h);
  assert.match(h, /Sobre: Ana Souza/, 'leva o contato da ficha aberta');
  assert.match(h, /IA indisponível agora/, 'slot desligado: o Assistente avisa e segue pela ajuda');
  assert.match(h, /painel-ativo="direita"/, 'no celular, a aba do Assistente');
  assert.match(comuns(), /variante="primario"[^>]*ariaLabel="Fechar o Assistente"/, 'o botão do cabeçalho mostra o Assistente aberto');

  // Fechar devolve as duas colunas, com o contexto no foco.
  fecharAssistente();
  h = texto(moldura(op, () => {}));
  assert.match(h, /slot="direita" expandir>CENTROCONTEXTO/);
  assert.doesNotMatch(h, /slot="centro"/);
  assert.doesNotMatch(h, /<urbi-chat/);

  // Tela fora da moldura: aberto, divide a página com ela; fechado, a tela segue igual.
  assert.equal(comAssistente('TELA'), 'TELA');
  assert.match(texto(telaInteira('TABELA')), /^<urbi-hospedeiro expandir>TABELA<\/urbi-hospedeiro>$/, 'a lista na largura toda');
  abrirAssistenteSobre({ id: 9, nome: 'Bruno' });
  const solta = texto(comAssistente('TELA'));
  assert.match(texto(telaInteira('TABELA')), /<urbi-2x1>[\s\S]*TABELA[\s\S]*Sobre: Bruno/, 'a lista na largura toda também divide a página');
  // No celular o `urbi-2x1` empilha na ordem do DOM: só o Assistente, sem a tabela por cima (B2).
  Object.assign((globalThis as any).window, { matchMedia: () => ({ matches: true }) });
  const noCelular = texto(telaInteira('TABELA'));
  assert.doesNotMatch(noCelular, /TABELA|slot="esquerda"|urbi-3-colunas/);
  assert.match(noCelular, /^<urbi-2x1><urbi-hospedeiro slot="direita-topo">[\s\S]*ariaLabel="Fechar o Assistente"[\s\S]*<urbi-chat/);
  chatSolto(noCelular);
  fecharAssistente();
  assert.equal(texto(telaInteira('TABELA')), '<urbi-hospedeiro expandir>TABELA</urbi-hospedeiro>', 'Fechar volta à tabela');
  delete (globalThis as any).window.matchMedia;
  abrirAssistenteSobre({ id: 9, nome: 'Bruno' });
  assert.match(solta, /<urbi-2x1><urbi-hospedeiro slot="esquerda" expandir>TELA<\/urbi-hospedeiro><urbi-hospedeiro slot="direita-topo">[\s\S]*Sobre: Bruno[\s\S]*<\/urbi-hospedeiro>\s*<urbi-chat/);
  chatSolto(solta);
  // `urbi-2x1` da moldura (sem lista): o mesmo desenho, topo na zona fixa e chat solto em `direita`.
  const dois = texto(moldura({ menu: '/', centro: 'CENTRO', contexto: 'CONTEXTO' }, () => {}));
  assert.match(dois, /<urbi-2x1>[\s\S]*<urbi-hospedeiro slot="direita-topo">[\s\S]*Sobre: Bruno/);
  chatSolto(dois);
  fecharAssistente();
});

test('cada abertura do Assistente sonda de novo e a resposta antiga não vence a nova', async () => {
  const { chamadas } = navegador('/portal_corretor/numeros');
  const g = globalThis as unknown as { urbiVerso: { api: (r: string) => Promise<unknown> } };
  const pendentes: ((v: unknown) => void)[] = [];
  g.urbiVerso.api = (rota) => (chamadas.push(rota), new Promise((ok) => pendentes.push(ok)));
  const op = { menu: '/numeros', centro: 'CENTRO', contexto: 'CONTEXTO' };
  fecharAssistente();
  abrirAssistente();
  fecharAssistente();
  abrirAssistente();
  assert.equal(chamadas.filter((c) => c === '/assistente/ia').length, 2, 'uma sonda por abertura');
  // A segunda diz que o slot está livre; a primeira, atrasada, diz que não: não sobrescreve.
  pendentes[1]({ assistente: true });
  await new Promise((r) => setTimeout(r, 0));
  pendentes[0]({ assistente: false });
  await new Promise((r) => setTimeout(r, 0));
  assert.doesNotMatch(texto(moldura(op, () => {})), /IA indisponível/);
  // Falha passageira da última sonda avisa; a abertura seguinte sonda de novo e limpa o aviso.
  fecharAssistente();
  abrirAssistente();
  fecharAssistente();
  abrirAssistente();
  assert.equal(chamadas.filter((c) => c === '/assistente/ia').length, 4);
  pendentes[3]({ assistente: true });
  await new Promise((r) => setTimeout(r, 0));
  assert.doesNotMatch(texto(moldura(op, () => {})), /IA indisponível/);
  fecharAssistente();
});

test('`?item=` guarda o item selecionado e sobrevive a recarregar', () => {
  const { url } = navegador('/portal_corretor/numeros?dias=90');
  assert.equal(itemDaUrl(), null);
  itemNaUrl('resumo');
  assert.equal(`${url.pathname}${url.search}`, '/portal_corretor/numeros?dias=90&item=resumo', 'mantém os filtros');
  // Recarregar: um navegador novo no mesmo endereço lê o mesmo item.
  navegador(`${url.pathname}${url.search}`);
  assert.equal(itemDaUrl(), 'resumo');
  itemNaUrl(null);
  assert.equal(itemDaUrl(), null);
});

test('Criar: cada opção leva à criação certa, com o cliente em foco quando há', () => {
  assert.deepEqual(OPCOES_CRIAR.map((o) => o.rotulo), ['Novo cliente', 'Novo imóvel', 'Nova tarefa', 'Nova visita', 'Nova proposta', 'Nova peça']);
  assert.equal(destinoDeCriar('cliente', '/numeros'), '/clientes?criar=cliente');
  assert.equal(destinoDeCriar('imovel', '/'), '/imoveis/novo', 'Novo imóvel em 4 passos (P07)');
  assert.equal(destinoDeCriar('post', '/'), '/estudio?criar=post');
  assert.equal(destinoDeCriar('visita', '/'), null, 'abre o formulário ali mesmo');
  assert.equal(destinoDeCriar('tarefa', '/clientes'), null, 'a tarefa também');
  // Nova proposta abre o formulário aqui mesmo (cliente em foco já escolhido) e depois a negociação (P15).
  assert.equal(destinoDeCriar('proposta', '/clientes/7'), null);
  assert.equal(destinoDeCriar('proposta', '/imoveis'), null);
  // A tela de destino consome o pedido uma vez: recarregar não abre de novo.
  const { url } = navegador('/portal_corretor/clientes?criar=cliente&visao=quadro');
  assert.equal(pedidoDeCriar('imovel'), false);
  assert.equal(pedidoDeCriar('cliente'), true);
  assert.equal(url.search, '?visao=quadro');
  assert.equal(pedidoDeCriar('cliente'), false);
});
