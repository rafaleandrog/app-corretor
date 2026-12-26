import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { nothing } from 'lit';
import { acoesDoCabecalho, fraseDoCabecalho, informarFrase, soltarFrase, voltarDoCabecalho } from '../frontend/cabecalho';
import { ENDERECOS, resolverEndereco, contatoDoEndereco } from '../frontend/enderecos';
import { ESTADOS, estadoDaFalha, estadoTela, type EstadoTela } from '../frontend/estados';
import { DUAS_COLUNAS, FORMAS, largurasDuasColunas, moldura, PcMoldura, telaInteira, type FormaColunas, type OpcoesMoldura } from '../frontend/moldura';
import { destinoDeCriar, OPCOES_CRIAR } from '../frontend/criar';
import { abrirAssistente, assistenteAberto, fecharAssistente, janelaAssistente, lembrarContato, lembrarTela } from '../frontend/telas/assistente';
import { itemDaUrl, itemNaUrl, pedidoDeCriar } from '../frontend/visual';

// Moldura do Padrão B (item B1): os 7 estados, os apelidos, a janela do Assistente, o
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

/**
 * A moldura como o navegador a mostra: o arranjo do `pc-moldura` (a sombra dele) com cada `<slot>` trocado pela coluna
 * de mesmo nome, que é filha dele. `slot` é o que o `pc-moldura` recebeu do container.
 */
function montada(op: OpcoesMoldura): { html: string; slot?: string } {
  const t = moldura(op, () => {}) as unknown as { strings: readonly string[]; values: unknown[] };
  const fora = texto(t).replace(/ \?([\w-]+)="(\w*)"/g, (_, nome, v) => (v ? ` ${nome}` : ''));
  if (!fora.startsWith('<pc-moldura')) return { html: fora };
  const el = new PcMoldura();
  t.strings.forEach((s, i) => {
    const nome = s.match(/\.(\w+)=$/)?.[1];
    if (nome) (el as any)[nome] = t.values[i];
  });
  const colunas = Object.fromEntries([...fora.matchAll(/<urbi-hospedeiro slot="(\w+)".*?<\/urbi-hospedeiro>/gs)].map((m) => [m[1], m[0]]));
  const html = texto(el.render()).replace(/<slot name="(\w+)"[^>]*><\/slot>/g, (_, nome) => colunas[nome] ?? `FALTA ${nome}`);
  return { html, slot: fora.match(/^<pc-moldura slot="([^"]*)"/)?.[1] };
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
  const h = montada({ menu: '/numeros', lista: 'LISTA', centro: 'CENTRO', contexto: 'CONTEXTO' }).html;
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
    const h = montada({ menu: '/', forma: forma as FormaColunas, lista: 'L', centro: 'C' }).html;
    assert.ok(h.includes(`largura-esquerda="calc((100% - 16px) * ${f.toFixed(2)})" largura-direita="calc((100% - 16px) * ${(1 - f).toFixed(2)})"`), forma);
  }
  // O destaque abre a coluna da direita, antes do centro.
  assert.match(montada({ menu: '/', destaque: 'AGORA', lista: 'L', centro: 'C', contexto: 'X' }).html, /slot="direita" expandir>AGORACX</);
  assert.match(montada({ menu: '/', destaque: 'AGORA', centro: 'C', contexto: 'X' }).html, /slot="direita" expandir>AGORAX</, 'sem lista');
  // No celular ele sobe para o topo da tela, com o painel ativo e o resto embaixo.
  Object.assign((globalThis as any).window, { matchMedia: () => ({ matches: true }) });
  const op = { menu: '/', destaque: 'AGORA', lista: 'L', centro: 'C', contexto: 'X' };
  // Empilhadas num hospedeiro só, que é quem enche e rola; as partes têm a altura do conteúdo.
  const celular = (...partes: string[]) => `<urbi-hospedeiro expandir>${partes.join('')}</urbi-hospedeiro>`;
  const [ESQ, DIR] = ['<urbi-hospedeiro slot="esquerda">L</urbi-hospedeiro>', '<urbi-hospedeiro slot="direita">CX</urbi-hospedeiro>'];
  assert.equal(montada(op).html, celular('<urbi-hospedeiro slot="destaque">AGORA</urbi-hospedeiro>', DIR, ESQ));
  assert.equal(montada({ ...op, painel: 'esquerda' }).html, celular('<urbi-hospedeiro slot="destaque">AGORA</urbi-hospedeiro>', ESQ, DIR));
  assert.equal(montada({ ...op, destaque: undefined }).html, celular(DIR, ESQ), 'sem destaque');
  assert.equal(montada({ ...op, destaque: undefined, soNoCelular: 'lista' }).html, celular(ESQ), 'só a lista');
  assert.equal(montada({ ...op, destaque: undefined, soNoCelular: 'centro' }).html, celular(DIR), 'só o foco');
  delete (globalThis as any).window.matchMedia;
  // Dentro da aba de um `urbi-abas`: a moldura entra no slot da aba.
  assert.match(montada({ menu: '/', slot: 'aba-ficha', lista: 'L', centro: 'C' }).slot ?? '', /^aba-ficha$/);
  // Sem contexto, o foco é só o centro (não há mais a coluna de contexto vazia).
  const semContexto = montada({ menu: '/numeros', lista: 'LISTA', centro: 'CENTRO' }).html;
  assert.match(semContexto, /slot="direita" expandir>CENTRO<\/urbi-hospedeiro>/);
  assert.doesNotMatch(semContexto, /urbi-estado-vazio/);
  // Sem lista: só foco e contexto, no `urbi-2x1`.
  const dois = montada({ menu: '/', centro: 'CENTRO', contexto: 'CONTEXTO' }).html;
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

test('o Assistente é uma janela por cima da tela: leva o contato em foco e não mexe na moldura (R5-04)', async () => {
  const { chamadas } = navegador('/portal_corretor/clientes/7');
  fecharAssistente();
  lembrarTela('/clientes/7');
  lembrarContato({ id: 7, nome: 'Ana Souza' });
  const op = { menu: '/clientes', lista: 'LISTA', centro: 'CENTRO', contexto: 'CONTEXTO' };
  const telas = () => [moldura(op, () => {}), moldura({ menu: '/', centro: 'CENTRO', contexto: 'CONTEXTO' }, () => {}), telaInteira('TABELA')].map(texto);
  const fechado = telas();
  assert.equal(fechado[2], '<urbi-hospedeiro expandir>TABELA</urbi-hospedeiro>', 'a lista na largura toda');
  assert.match(texto(janelaAssistente()), /^<urbi-janela titulo="Assistente" arrastavel \?aberta=""/, 'montada e fechada');

  abrirAssistente();
  assert.equal(assistenteAberto(), true);
  await new Promise((r) => setTimeout(r, 0));
  assert.ok(chamadas.includes('/assistente/ia'), 'sonda o slot ao abrir');
  assert.deepEqual(telas(), fechado, 'nenhuma coluna muda de largura, de slot nem de conteúdo');
  const h = texto(janelaAssistente());
  // De cima para baixo: o aviso, o assunto com Tirar, a conversa (vazia: a frase e as perguntas) e o campo no rodapé.
  assert.match(h, /IA indisponível agora[\s\S]*Sobre: Ana Souza[\s\S]*>Tirar<[\s\S]*Nada é feito sem a sua confirmação[\s\S]*<urbi-chips-atalho/);
  assert.match(comuns(), /variante="primario"[^>]*ariaLabel="Fechar o Assistente"/, 'o botão do cabeçalho mostra o Assistente aberto');
  fecharAssistente();
  assert.deepEqual(telas(), fechado);
});

test('cada abertura do Assistente sonda de novo e a resposta antiga não vence a nova', async () => {
  const { chamadas } = navegador('/portal_corretor/numeros');
  const g = globalThis as unknown as { urbiVerso: { api: (r: string) => Promise<unknown> } };
  const pendentes: ((v: unknown) => void)[] = [];
  g.urbiVerso.api = (rota) => (chamadas.push(rota), new Promise((ok) => pendentes.push(ok)));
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
  assert.doesNotMatch(texto(janelaAssistente()), /IA indisponível/);
  // Falha passageira da última sonda avisa; a abertura seguinte sonda de novo e limpa o aviso.
  fecharAssistente();
  abrirAssistente();
  fecharAssistente();
  abrirAssistente();
  assert.equal(chamadas.filter((c) => c === '/assistente/ia').length, 4);
  pendentes[3]({ assistente: true });
  await new Promise((r) => setTimeout(r, 0));
  assert.doesNotMatch(texto(janelaAssistente()), /IA indisponível/);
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
  assert.equal(destinoDeCriar('cliente', '/numeros'), null, 'a janela abre ali mesmo (R5-15)');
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
