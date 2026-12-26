import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { build } from 'esbuild';
import { validarImovel } from '../comum/imoveis';

// Novo imóvel numa página só (R5-18: três cartões numerados e a lateral; antes, I6, #385, e B5 parte 2, issue #94, em 4 passos) no DOM de verdade (Chromium), com uma api
// falsa: o rascunho criado na primeira foto, a leitura da IA que
// preenche as características e sugere a capa, o "Publicar" que só habilita com os quatro itens, o salvar do rascunho, a
// retomada pelo `?item=` e o imóvel de outra conta como "não encontrado". Os primitivos `urbi-*` são
// elementos sem registro: o teste mede a estrutura e os dados que a tela entrega a eles. Sem Playwright
// instalado (o CI do kit não traz navegador), pula.

function playwright(): any {
  try {
    return createRequire(import.meta.url)('playwright');
  } catch {
    return null;
  }
}

const ORIGEM = 'https://app.exemplo';

const ENTRADA = `
import { render } from 'lit';
window.render = render;
import { aoMudarFrase } from './frontend/cabecalho';
import { desenharCabecalho } from './testes/apoio-cabecalho';
import { cabecalhoNovoImovel, renderNovoImovel } from './frontend/telas/novo-imovel';
const AMBIENTES = ['varanda', 'fachada'];
// Um rascunho já salvo pode vir semeado (window.SEMENTE) antes da tela abrir.
const banco = window.SEMENTE ?? { imovel: null, midias: [], autorizacoes: [] };
const chamadas = [];
window.corpos = [];
// Como o primitivo de verdade: alterna \`ligado\` sozinho no clique e avisa.
customElements.define('urbi-botao-alternar', class extends HTMLElement {
  connectedCallback() {
    this.onclick = () => { this.ligado = !this.ligado; this.dispatchEvent(new CustomEvent('urbi:botao-alternar-change', { detail: this.ligado, bubbles: true, composed: true })); };
  }
});
window.chamadas = chamadas;
window.banco = banco;
window.avisos = [];
window.urbiVerso = {
  subRota: () => location.pathname.replace(/^\\/portal_corretor/, '') || '/',
  href: (s) => '/portal_corretor' + s,
  navegarSub: (s) => history.pushState(null, '', '/portal_corretor' + s),
  usuario: () => ({ id: 1, nome: 'Marina' }),
  contexto: () => ({ conta: { resolucao: 'escopado', contas: [{ id: 100, nome: 'A' }], contaEscrita: window.CONTA ?? 100 } }),
  notificar: (m) => window.avisos.push(m),
  alertar: async (a) => window.avisos.push(a.titulo + ': ' + a.mensagem),
  confirmar: async (o) => { window.confirmados = [...(window.confirmados ?? []), o.titulo]; window.pergunta = o.mensagem; return window.CONFIRMA ?? true; },
  api: async (rota, op = {}) => {
    const metodo = op.method ?? 'GET';
    const corpo = typeof op.body === 'string' ? JSON.parse(op.body) : null;
    chamadas.push(metodo + ' ' + rota);
    const [caminho] = rota.split('?');
    window.corpos.push([metodo + ' ' + caminho, corpo]);
    // O teste segura ou derruba um pedido.
    if (window.antes) await window.antes(metodo + ' ' + caminho, corpo);
    if (caminho === '/imoveis/ia' && metodo === 'GET') return window.IA ?? { fotos: true, conteudo: false };
    if (caminho === '/imoveis/ia') return window.ler(corpo);
    if (caminho === '/contatos') return { dados: window.CONTATOS ?? [] };
    if (caminho === '/pagina') return { pagina: { publicada_em: window.PUBLICADA ? '2026-01-01' : null } };
    if (caminho.startsWith('/dados/portal_corretor/imovel_midias/__upload')) return { upload_id: 500 + chamadas.length };
    if (caminho === '/imoveis' && metodo === 'POST') {
      // Como a rota: sem tipo e cidade, só o rascunho vazio (P07: fotos primeiro), que nasce "outro".
      if (!corpo.rascunho && (!corpo.tipo || !corpo.cidade)) throw Object.assign(new Error('Confira o imóvel.'), { status: 422 });
      banco.imovel = { id: 7, codigo: 'IM-0007', situacao: 'rascunho', publicado_pagina: false, ...corpo, tipo: corpo.tipo || 'outro' };
      return banco.imovel;
    }
    const m = caminho.match(/^\\/imoveis\\/(\\d+)(\\/.*)?$/);
    // Imóvel de outra conta: a rota responde 404 (o RLS não devolve a linha).
    if (m && (!banco.imovel || Number(m[1]) !== banco.imovel.id)) throw Object.assign(new Error('Imóvel não encontrado.'), { status: 404 });
    const resto = m && m[2];
    if (m && !resto && metodo === 'GET') {
      const fotos = banco.midias.filter((x) => x.tipo === 'foto');
      return { imovel: { ...banco.imovel }, publicavel: !!window.PUBLICAVEL, qualidade: { nota: 0, faltas: [] }, autorizacao_vigente: false, fotos_publicas: fotos.length,
        midias: banco.midias.map((x) => ({ ...x, url: 'https://img/' + x.id })), autorizacoes: banco.autorizacoes };
    }
    if (m && !resto && metodo === 'PATCH') {
      if (window.gancho) await window.gancho(corpo);
      if (corpo.publicado_pagina === true && !window.PUBLICA) throw Object.assign(new Error('Para anunciar, anexe a autorização.'), { status: 409 });
      Object.assign(banco.imovel, corpo);
      return banco.imovel;
    }
    if (resto === '/contexto') return { combinam: [{ id: 1 }, { id: 2 }] };
    if (resto === '/midias' && metodo === 'POST') {
      const nova = { id: Math.max(19, ...banco.midias.map((x) => x.id)) + 1, tipo: corpo.tipo, ordem: banco.midias.length, legenda: null, ia_ambiente: null, publica: corpo.tipo !== 'documento' };
      banco.midias.push(nova);
      return nova;
    }
    const a = resto && resto.match(/^\\/midias\\/(\\d+)\\/analisar$/);
    if (a) {
      const x = banco.midias.find((y) => y.id === Number(a[1]));
      x.ia_ambiente = AMBIENTES[banco.midias.indexOf(x) % AMBIENTES.length];
      return x;
    }
    if (resto === '/midias/ordem-sugerida') {
      banco.midias.sort((p, q) => (q.ia_ambiente === 'fachada') - (p.ia_ambiente === 'fachada'));
      return { ids: banco.midias.map((x) => x.id) };
    }
    const rem = resto && resto.match(/^\\/midias\\/(\\d+)\\/remover$/);
    if (rem) banco.midias = banco.midias.filter((x) => x.id !== Number(rem[1]));
    if (resto === '/midias/ordem') banco.midias = corpo.ids.map((i) => banco.midias.find((x) => x.id === i));
    return {};
  },
};
const raiz = document.getElementById('raiz');
const desenhar = () => { render(renderNovoImovel(desenhar), raiz); desenharCabecalho(cabecalhoNovoImovel()); };
aoMudarFrase(() => desenharCabecalho(cabecalhoNovoImovel()));
desenhar();
// Como o app: sair troca a tela; abrir outro endereço recria a do Novo imóvel.
window.sair = (sub) => { render(null, raiz); history.pushState(null, '', '/portal_corretor' + sub); };
window.abrir = (sub) => { window.sair(sub); desenhar(); };
`;

/** Texto de um nó e das sombras abaixo dele, com os atributos que carregam texto (título, rótulo, erro). */
const PROFUNDO = `
window.profundo = (no) => {
  if (!no) return '';
  const partes = [];
  const andar = (n) => {
    if (n.nodeType === 3) partes.push(n.textContent);
    if (n.nodeType === 1) for (const a of ['titulo', 'label', 'texto', 'erro']) if (n.getAttribute(a)) partes.push(n.getAttribute(a));
    if (n.shadowRoot) andar(n.shadowRoot);
    for (const f of n.childNodes) andar(f);
  };
  andar(no);
  return partes.join(' ').replace(/\\s+/g, ' ').trim();
};
window.todos = (seletor) => {
  const achados = [];
  const fila = [document];
  while (fila.length) {
    const n = fila.shift();
    achados.push(...(n.querySelectorAll?.(seletor) ?? []));
    for (const e of n.querySelectorAll?.('*') ?? []) if (e.shadowRoot) fila.push(e.shadowRoot);
  }
  return achados;
};
// O urbi-lista não está registrado aqui: o texto dos itens sai do render_item que a tela entrega a ele.
window.itensDaLista = (lista) => (lista.itens ?? []).map((i) => {
  const d = document.createElement('div');
  window.render(lista.render_item(i), d);
  return window.profundo(d);
});
window.coluna = (tag) => {
  const el = document.querySelector(tag);
  const listas = [];
  const fila = el?.shadowRoot ? [el.shadowRoot] : [];
  while (fila.length) {
    const n = fila.shift();
    for (const e of n.querySelectorAll('*')) {
      if (e.localName === 'urbi-lista') listas.push(...window.itensDaLista(e));
      if (e.shadowRoot) fila.push(e.shadowRoot);
    }
  }
  return [window.profundo(el), ...listas].join(' | ');
};
window.disparar = (no, tipo, detail) => no.dispatchEvent(new CustomEvent(tipo, { detail, bubbles: true, composed: true }));
// Os botões da tela ficam no cartão "Para publicar", na lateral.
window.rodape = () => [...(document.querySelector('pc-novo-imovel-lateral')?.shadowRoot?.querySelectorAll('urbi-botao:not([slot])') ?? [])]
  .map((b) => b.textContent.trim() + (b.hasAttribute('desabilitado') ? ' [desabilitado]' : ''));
window.botao = (texto) => window.todos('urbi-botao').find((b) => b.textContent.trim().startsWith(texto));
`;

async function montar(pw: any) {
  const pacote = await build({
    stdin: { contents: ENTRADA, resolveDir: process.cwd(), loader: 'ts' },
    bundle: true,
    write: false,
    format: 'iife',
    target: 'es2022',
    tsconfig: 'tsconfig.json',
    logLevel: 'silent',
  });
  const html = `<!doctype html><html><head><meta charset="utf-8"></head><body><div id="raiz"></div><script>${PROFUNDO}</script><script>${pacote.outputFiles[0].text}</script></body></html>`;
  const navegador = await pw.chromium.launch();
  const pagina = await navegador.newPage({ viewport: { width: 1440, height: 900 } });
  await pagina.route(`${ORIGEM}/**`, (r: any) => r.fulfill({ contentType: 'text/html', body: html }));
  return { navegador, pagina };
}

test('Novo imóvel no Chromium: uma página, três cartões, rascunho na primeira foto, IA nas características, Publicar só com os quatro itens, valores no formato brasileiro', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const { navegador, pagina } = await montar(pw);
  const espera = () => pagina.waitForTimeout(60);
  const ev = (fn: string) => pagina.evaluate(fn);
  const digitar = (rotulo: string, valor: string, tag = 'urbi-input') =>
    ev(`disparar(todos('${tag}').find((i) => i.getAttribute('label') === '${rotulo}'), 'urbi:input-change', { valor: '${valor}' })`);
  try {
    await pagina.goto(`${ORIGEM}/portal_corretor/imoveis/novo`);
    await espera();
    const inicio = await pagina.evaluate(() => {
      const w = window as any;
      return {
        principal: w.coluna('pc-novo-imovel-passo'),
        lateral: w.coluna('pc-novo-imovel-lateral'),
        travado: w.todos('urbi-seletor-arquivo')[0].hasAttribute('desabilitado'),
        estilos: document.querySelectorAll('style, [style]').length + w.todos('style').length,
      };
    });
    assert.match(inicio.principal, /1 · Fotos .*2 · O imóvel .*3 · Preço e quem vê .*Reservado · opcional/);
    assert.match(inicio.principal, /Tirar fotos ou escolher da galeria/);
    assert.match(inicio.lateral, /Salvar rascunho/, 'os botões ficam ao lado');
    assert.match(inicio.principal, /pedem a IA de conteúdo, que não está disponível/, 'a IA fora, numa faixa');
    assert.doesNotMatch(inicio.principal, /Tem o anúncio pronto/, 'sem a IA, o cartão do link não aparece');
    assert.doesNotMatch(inicio.principal, /Passo \d de|Obrigatório/, 'sem passos, e a tela não abre em vermelho (#182, item 4)');
    assert.match(inicio.lateral, /Como fica na sua Página/);
    assert.match(inicio.lateral, /Para publicar · 0 de 4/);
    assert.equal(inicio.travado, false, 'as fotos vêm primeiro, sem pedir tipo e cidade');
    assert.equal(inicio.estilos, 0, 'sem CSS próprio');

    // Estrutura (moldura.ts, D-155): pc-moldura > 2 urbi-hospedeiro[expandir], arranjados pelo urbi-3-colunas da sombra dele (#505), o principal à esquerda e a lateral à direita.
    const estrutura = await pagina.evaluate(() => {
      const q = (s: string) => document.querySelector(s);
      const duas = q('#raiz > pc-moldura') as HTMLElement;
      const hosp = (slot: string) => q(`pc-moldura > urbi-hospedeiro[slot="${slot}"][expandir]`) as HTMLElement | null;
      const lefts = ['esquerda', 'direita'].map((s) => hosp(s)?.getBoundingClientRect().left ?? NaN);
      return {
        filhos: [...(duas?.children ?? [])].map((f) => `${f.localName}[${f.getAttribute('slot')}]`),
        esquerda: [...(hosp('esquerda')?.children ?? [])].map((e) => e.localName),
        direita: [...(hosp('direita')?.children ?? [])].map((e) => e.localName),
        largura: duas?.shadowRoot?.querySelector('urbi-3-colunas')?.getAttribute('largura-esquerda'),
        dentro: lefts.every((l) => l >= 0 && l < window.innerWidth),
      };
    });
    assert.deepEqual(estrutura.filhos, ['urbi-hospedeiro[esquerda]', 'urbi-hospedeiro[direita]']);
    assert.deepEqual(estrutura.esquerda, ['pc-novo-imovel-passo']);
    assert.deepEqual(estrutura.direita, ['pc-novo-imovel-lateral']);
    assert.equal(estrutura.largura, 'calc((100% - 16px) * 0.67)', 'a forma principal-lateral');
    assert.equal(estrutura.dentro, true);
    assert.deepEqual(await ev(`rodape()`), ['Publicar [desabilitado]', 'Salvar rascunho'], 'Publicar só com os quatro itens');

    // A primeira foto cria o rascunho vazio (sem tipo nem cidade), a IA lê e sugere a capa.
    await ev(`disparar(todos('urbi-seletor-arquivo')[0], 'urbi:seletor-arquivo-change', {
      arquivos: [new File(['a'], 'varanda.jpg', { type: 'image/jpeg' }), new File(['b'], 'fachada.jpg', { type: 'image/jpeg' })] })`);
    await pagina.waitForTimeout(200);
    const fotos = await pagina.evaluate(() => {
      const w = window as any;
      const area = w.todos('urbi-textarea').find((x: any) => (x.getAttribute('label') ?? '').startsWith('Características'));
      return {
        principal: w.coluna('pc-novo-imovel-passo'),
        lateral: w.coluna('pc-novo-imovel-lateral'),
        url: location.search,
        chamadas: w.chamadas.filter((c: string) => !c.startsWith('GET')),
        rotulo: area.getAttribute('label'),
        valor: area.getAttribute('valor'),
      };
    });
    assert.deepEqual(fotos.chamadas.filter((c: string) => /^POST \/imoveis(\/7\/midias)?$/.test(c)), ['POST /imoveis', 'POST /imoveis/7/midias', 'POST /imoveis/7/midias']);
    assert.ok(fotos.chamadas.includes('POST /imoveis/7/midias/ordem-sugerida'), 'ordem sugerida depois da leitura');
    assert.match(fotos.principal, /Fachada Capa sugerida/, 'a fachada vira a capa sugerida');
    assert.match(fotos.principal, /A IA já entendeu/);
    assert.doesNotMatch(fotos.lateral, /Li 2 foto/, 'o cartão "A IA" saiu (roteiro § 4.3)');
    assert.match(fotos.lateral, /Pacote de lançamento/, 'continua no menu do cartão');
    assert.match(fotos.lateral, /Para publicar · 1 de 4/);
    assert.equal(fotos.url, '?item=7');
    assert.equal(await ev(`window.banco.imovel.rascunho`), true, 'rascunho vazio: tipo e cidade vêm no cartão 2');
    assert.equal(fotos.rotulo, 'Características (separe por vírgula) · preenchido pela IA');
    assert.equal(fotos.valor, 'varanda');
    assert.ok(await ev(`todos('urbi-dropdown-item').some((i) => i.textContent.trim().startsWith('Refazer'))`), 'Refazer no menu do cartão das fotos');

    // Quem vê: Todos · Só você; o preço é campo de texto com "(R$)", sem sugestão.
    const preco = await ev(`todos('urbi-input').find((i) => i.getAttribute('label') === 'Preço (R$)').getAttribute('valor')`);
    assert.equal(preco, '');
    assert.deepEqual(await ev(`todos('urbi-botao-alternar').map((b) => b.getAttribute('aria-label'))`), ['Todos', 'Só você']);

    // Os quatro itens: título e descrição, bairro e preço (as fotos já estão). Preço em texto, no formato brasileiro (#185).
    await ev(`disparar(todos('urbi-select')[0], 'urbi:select-change', { valor: 'casa' })`);
    await digitar('Cidade', 'Brasília');
    await digitar('Bairro', 'Jardim Botânico');
    await digitar('Título', 'Casa com piscina');
    await digitar('Descrição', 'Casa ampla e arejada', 'urbi-textarea');
    await digitar('Área útil (m²)', '120,5');
    await ev(`disparar(todos('urbi-input-numero').find((i) => i.getAttribute('label') === 'Quartos'), 'urbi:input-numero-change', { valor: 4 })`);
    await espera();
    assert.match(await ev(`coluna('pc-novo-imovel-lateral')`), /Para publicar · 3 de 4/, 'falta o preço');
    assert.deepEqual(await ev(`rodape()`), ['Publicar [desabilitado]', 'Salvar rascunho']);
    await digitar('Preço (R$)', '1.450.000');
    await espera();
    assert.match(await ev(`coluna('pc-novo-imovel-lateral')`), /Para publicar · 4 de 4/);
    assert.deepEqual(await ev(`rodape()`), ['Publicar', 'Salvar rascunho'], 'com os quatro itens, Publicar habilita');

    // Publicar sem autorização vigente: a rota recusa (409) e a tela avisa, sem sair dela.
    await ev(`botao('Publicar').click()`);
    await pagina.waitForTimeout(200);
    assert.match(String(await ev(`window.avisos.join(' | ')`)), /Não foi possível concluir/);
    assert.equal(await ev(`location.pathname`), '/portal_corretor/imoveis/novo');
    const salvo = await ev(`window.banco.imovel`) as any;
    assert.equal(salvo.preco, '1.450.000', 'o texto vai como digitado; o backend lê (validarImovel)');
    assert.equal(salvo.area_util_m2, '120,5');
    assert.equal(salvo.tipo, 'casa');
    assert.equal(salvo.descricao, 'Casa ampla e arejada');

    // Só você + Salvar rascunho: vai à ficha do rascunho.
    await ev(`disparar(todos('urbi-botao-alternar').at(-1), 'urbi:botao-alternar-change', {})`);
    await espera();
    assert.deepEqual(await ev(`rodape()`), ['Publicar [desabilitado]', 'Salvar rascunho'], 'só "Todos" publica');
    await ev(`botao('Salvar rascunho').click()`);
    await pagina.waitForTimeout(150);
    assert.equal(await ev(`location.pathname + location.search`), '/portal_corretor/imoveis?item=7');
  } finally {
    await navegador.close();
  }
});

test('Novo imóvel no Chromium: retoma o rascunho pelo ?item= e o de outra conta é "não encontrado"', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const { navegador, pagina } = await montar(pw);
  try {
    await pagina.addInitScript(() => {
      (window as any).SEMENTE = {
        imovel: { id: 7, codigo: 'IM-0007', situacao: 'rascunho', publicado_pagina: false, tipo: 'casa', cidade: 'Brasília', quartos: 3 },
        // A varanda foi lida antes, e o corretor apagou "varanda" das características.
        midias: [{ id: 20, tipo: 'foto', ordem: 0, ia_ambiente: 'fachada' }, { id: 21, tipo: 'foto', ordem: 1, ia_ambiente: 'varanda' }],
        autorizacoes: [],
      };
    });
    await pagina.goto(`${ORIGEM}/portal_corretor/imoveis/novo?item=7`);
    await pagina.waitForTimeout(80);
    const retomado = await pagina.evaluate(() => {
      const w = window as any;
      const area = w.todos('urbi-textarea').find((x: any) => (x.getAttribute('label') ?? '').startsWith('Características'));
      return { principal: w.coluna('pc-novo-imovel-passo'), lateral: w.coluna('pc-novo-imovel-lateral'), url: location.search, valor: area.getAttribute('valor') ?? '', rotulo: area.getAttribute('label') };
    });
    assert.equal(await pagina.evaluate(() => document.querySelector('#cabecalho > p')!.textContent), 'IM-0007 · rascunho', 'a frase do cabeçalho (sem data na ficha)');
    assert.match(retomado.lateral, /Para publicar · 1 de 4/);
    assert.equal(retomado.url, '?item=7');
    assert.equal(retomado.valor, '', 'o que o corretor apagou não volta ao retomar');
    assert.doesNotMatch(retomado.rotulo, /preenchido pela IA/);
    await pagina.goto(`${ORIGEM}/portal_corretor/imoveis/novo?item=99`);
    await pagina.waitForTimeout(80);
    assert.ok((await pagina.evaluate(() => (window as any).todos('urbi-estado-vazio').length)) > 0, 'imóvel de outra conta: estado "não encontrado"');
    assert.equal(await pagina.evaluate(() => (window as any).coluna('pc-novo-imovel-lateral')), '', 'a lateral fica vazia');
  } finally {
    await navegador.close();
  }
});

test('Novo imóvel no Chromium: o que se digita com o PATCH em voo chega ao servidor antes de Salvar rascunho sair da tela', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const { navegador, pagina } = await montar(pw);
  try {
    await pagina.addInitScript(() => {
      const w = window as any;
      w.SEMENTE = { imovel: { id: 7, codigo: 'IM-0007', situacao: 'rascunho', publicado_pagina: false, tipo: 'casa', cidade: 'Brasília' }, midias: [], autorizacoes: [] };
      // Segura o primeiro PATCH até o teste liberar; os seguintes passam direto.
      w.liberarPatch = null;
      let primeiro = true;
      w.gancho = async () => {
        if (!primeiro) return;
        primeiro = false;
        await new Promise((r) => (w.liberarPatch = r));
      };
    });
    await pagina.goto(`${ORIGEM}/portal_corretor/imoveis/novo?item=7`);
    await pagina.waitForTimeout(80);
    const cidade = (v: string) => `disparar(todos('urbi-input').find((i) => i.getAttribute('label') === 'Cidade'), 'urbi:input-change', { valor: '${v}' })`;
    await pagina.evaluate(cidade('Gama'));
    await pagina.evaluate(`botao('Salvar rascunho').click()`);
    await pagina.waitForFunction(() => (window as any).liberarPatch);
    // Digita com o PATCH a caminho, depois libera.
    await pagina.evaluate(cidade('Taguatinga'));
    await pagina.evaluate(`window.liberarPatch(); 0`);
    await pagina.waitForTimeout(150);
    const fim = await pagina.evaluate(() => ({ cidade: (window as any).banco.imovel.cidade, url: location.pathname + location.search }));
    assert.equal(fim.cidade, 'Taguatinga', 'o texto digitado durante o PATCH tem que chegar ao servidor');
    assert.equal(fim.url, '/portal_corretor/imoveis?item=7', 'sem edição pendente, segue para a ficha');
  } finally {
    await navegador.close();
  }
});

test('Novo imóvel no Chromium: a autorização cria o rascunho (pedindo tipo e cidade antes) e "Só você" tira da Página um imóvel publicado', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const { navegador, pagina } = await montar(pw);
  const ev = (fn: string) => pagina.evaluate(fn);
  try {
    await pagina.goto(`${ORIGEM}/portal_corretor/imoveis/novo`);
    await pagina.waitForTimeout(80);
    // Sem rascunho e sem tipo e cidade: avisa e não cria nada.
    await ev(`botao('Registrar autorização').click()`);
    await pagina.waitForTimeout(100);
    assert.match(String(await ev(`window.avisos.join(' | ')`)), /preencha tipo e cidade/);
    assert.deepEqual(await ev(`window.chamadas.filter((c) => c.startsWith('POST /imoveis'))`), []);
    // Com os dois, o rascunho nasce antes de a autorização abrir.
    await ev(`disparar(todos('urbi-select')[0], 'urbi:select-change', { valor: 'casa' })`);
    await ev(`disparar(todos('urbi-input').find((i) => i.getAttribute('label') === 'Cidade'), 'urbi:input-change', { valor: 'Brasília' })`);
    await ev(`botao('Registrar autorização').click()`);
    await pagina.waitForTimeout(150);
    assert.ok((await ev(`window.chamadas`) as string[]).includes('POST /imoveis'), 'o rascunho nasce');
  } finally {
    await navegador.close();
  }
  const outra = await montar(pw);
  try {
    await outra.pagina.addInitScript(() => {
      (window as any).SEMENTE = { imovel: { id: 7, codigo: 'IM-0007', situacao: 'ativo', publicado_pagina: true, tipo: 'casa', cidade: 'Brasília' }, midias: [], autorizacoes: [] };
    });
    await outra.pagina.goto(`${ORIGEM}/portal_corretor/imoveis/novo?item=7`);
    await outra.pagina.waitForTimeout(80);
    await outra.pagina.evaluate(`disparar(todos('urbi-botao-alternar').at(-1), 'urbi:botao-alternar-change', {})`);
    await outra.pagina.evaluate(`botao('Salvar rascunho').click()`);
    await outra.pagina.waitForTimeout(150);
    assert.equal(await outra.pagina.evaluate(`window.banco.imovel.publicado_pagina`), false, 'Só você tira da Página');
  } finally {
    await outra.navegador.close();
  }
});

const RESPOSTA_DO_LINK = {
  campos: { tipo: 'casa', bairro: 'Jardim Botânico', cidade: 'Brasília', uf: 'DF', quartos: 4, preco: '1.450.000', caracteristicas: 'piscina' },
  origem: { host: 'anuncio.exemplo' },
  avisos: ['Confira o preço: ele veio do anúncio.'],
};

/** A tela com a IA de conteúdo ligada e a leitura do link presa até `liberarLink()`. */
async function comLink(pw: any, opcoes: { semente?: unknown } = {}) {
  const m = await montar(pw);
  await m.pagina.addInitScript(
    ({ resposta, semente }: any) => {
      const w = window as any;
      w.IA = { fotos: true, conteudo: true };
      w.SEMENTE = semente;
      w.ler = () => new Promise((ok, falha) => ((w.liberarLink = () => ok(resposta)), (w.falharLink = (e: any) => falha(Object.assign(new Error(e.mensagem), e)))));
    },
    { resposta: RESPOSTA_DO_LINK, semente: opcoes.semente },
  );
  await m.pagina.goto(`${ORIGEM}/portal_corretor/imoveis/novo${opcoes.semente ? '?item=7' : ''}`);
  await m.pagina.waitForTimeout(80);
  return m;
}

const campo = (rotulo: string, tag = 'urbi-input') => `todos('${tag}').find((i) => (i.getAttribute('label') ?? '').startsWith('${rotulo}'))`;
const digite = (rotulo: string, valor: string) => `disparar(${campo(rotulo)}, 'urbi:input-change', { valor: '${valor}' })`;

test('Novo imóvel no Chromium: o link preenche só o que o corretor não mexeu, uma vez, sem gravar, e o preço pede para conferir', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const { navegador, pagina } = await comLink(pw);
  const ev = (fn: string) => pagina.evaluate(fn) as Promise<any>;
  try {
    assert.match(await ev(`coluna('pc-novo-imovel-passo')`), /^Tem o anúncio pronto\?.*1 · Fotos/);
    await ev(digite('Link do anúncio', 'https://anuncio.exemplo/1'));
    await ev(`botao('Preencher').click(); botao('Preencher').click()`);
    assert.deepEqual(await ev(`window.chamadas.filter((c) => c === 'POST /imoveis/ia')`), ['POST /imoveis/ia'], 'clicar duas vezes não faz dois pedidos');
    // A resposta chega depois de o corretor digitar: o que ele digitou fica.
    await ev(digite('Bairro', 'Lago Sul'));
    await ev(`window.liberarLink(); 0`);
    await pagina.waitForTimeout(80);
    assert.equal(await ev(`${campo('Bairro')}.getAttribute('valor')`), 'Lago Sul');
    assert.equal(await ev(`${campo('Cidade')}.getAttribute('valor')`), 'Brasília');
    assert.equal(await ev(`${campo('Cidade')}.getAttribute('label')`), 'Cidade · preenchido pela IA');
    assert.equal(await ev(`${campo('Preço')}.getAttribute('label')`), 'Preço (R$) · confira');
    assert.equal(await ev(`${campo('Preço')}.getAttribute('valor')`), '1.450.000');
    assert.match(await ev(`coluna('pc-novo-imovel-passo')`), /Confira o preço/);
    assert.match(await ev(`window.avisos.join(' ')`), /anuncio\.exemplo/);
    assert.deepEqual(await ev(`window.chamadas.filter((c) => /^(PATCH|PUT) |^POST \\/imoveis$/.test(c))`), [], 'nada é gravado nem publicado sozinho');
    // Voltar com o preenchido por salvar: pergunta; "não" fica na tela.
    const voltar = `window.dispatchEvent(new CustomEvent('urbi:voltar', { cancelable: true }))`;
    await ev(`window.CONFIRMA = false`);
    assert.equal(await ev(voltar), false, 'o Voltar é segurado');
    await pagina.waitForTimeout(40);
    assert.deepEqual(await ev(`window.confirmados`), ['Sair sem salvar?']);
    assert.equal(await ev(`location.pathname`), '/portal_corretor/imoveis/novo');
    await ev(`window.CONFIRMA = true`);
    await ev(voltar);
    await pagina.waitForTimeout(40);
    assert.equal(await ev(`location.pathname`), '/portal_corretor/imoveis');
  } finally {
    await navegador.close();
  }
});

test('Novo imóvel no Chromium: no rascunho retomado o link não troca o que já estava; recusa vira aviso; sem IA o cartão some', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const semente = { imovel: { id: 7, codigo: 'IM-0007', situacao: 'rascunho', publicado_pagina: false, tipo: 'apartamento', cidade: 'Gama' }, midias: [], autorizacoes: [] };
  const { navegador, pagina } = await comLink(pw, { semente });
  const ev = (fn: string) => pagina.evaluate(fn) as Promise<any>;
  const preencher = async () => {
    await ev(digite('Link do anúncio', 'https://anuncio.exemplo/1'));
    await ev(`botao('Preencher').click()`);
  };
  try {
    assert.equal(await ev(`window.dispatchEvent(new CustomEvent('urbi:voltar', { cancelable: true }))`), true, 'sem nada por salvar, o Voltar segue');
    await preencher();
    await ev(`window.liberarLink(); 0`);
    await pagina.waitForTimeout(80);
    assert.equal(await ev(`${campo('Cidade')}.getAttribute('valor')`), 'Gama');
    assert.equal(await ev(`${campo('Tipo', 'urbi-select')}.getAttribute('valor')`), 'apartamento');
    assert.equal(await ev(`${campo('Bairro')}.getAttribute('valor')`), 'Jardim Botânico', 'o vazio é preenchido');
    await preencher();
    await ev(`window.falharLink({ codigo: 'LINK_ILEGIVEL', mensagem: 'Não consegui ler este link. Cole o texto do anúncio em Ditar o resto.' }); 0`);
    await pagina.waitForTimeout(80);
    assert.match(await ev(`coluna('pc-novo-imovel-passo')`), /Não consegui ler este link/);
    await preencher();
    await ev(`window.IA = { fotos: true, conteudo: false }; window.falharLink({ codigo: 'IA_INDISPONIVEL', mensagem: 'A IA não está disponível agora. Preencha os campos à mão.' }); 0`);
    await pagina.waitForTimeout(80);
    const principal = await ev(`coluna('pc-novo-imovel-passo')`);
    assert.doesNotMatch(principal, /Tem o anúncio pronto/);
    assert.match(principal, /pedem a IA de conteúdo, que não está disponível/);
  } finally {
    await navegador.close();
  }
});

test('Novo imóvel no Chromium: o proprietário é escolhido na tela e gravado; a prévia só diz "Na página" com o imóvel no ar', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  for (const [publicada, publicavel, esperado] of [[true, true, true], [false, true, false], [true, false, false]] as const) {
    const { navegador, pagina } = await montar(pw);
    const ev = (fn: string) => pagina.evaluate(fn) as Promise<any>;
    try {
      await pagina.addInitScript((o: any) => {
        const w = window as any;
        w.PUBLICADA = o.publicada;
        w.PUBLICAVEL = o.publicavel;
        w.CONTATOS = [{ id: 5, nome: 'Sérgio Almeida' }];
        w.SEMENTE = { imovel: { id: 7, codigo: 'IM-0007', situacao: 'ativo', publicado_pagina: true, tipo: 'casa', cidade: 'Brasília', endereco: { numero: '12', cep: '70000000' } }, midias: [], autorizacoes: [] };
      }, { publicada, publicavel });
      await pagina.goto(`${ORIGEM}/portal_corretor/imoveis/novo?item=7`);
      await pagina.waitForTimeout(100);
      assert.equal(/Na página/.test(await ev(`todos('urbi-badge').map((b) => b.textContent).join(' ')`)), esperado);
      if (!esperado) continue;
      await ev(`disparar(todos('urbi-seletor-objeto')[0], 'urbi:seletor-objeto-selecionou', { id: 5, id_legivel: 'Sérgio Almeida' })`);
      await ev(digite('Endereço', 'Quadra 3'));
      await ev(`botao('Salvar rascunho').click()`);
      await pagina.waitForTimeout(150);
      const salvo = await ev(`window.banco.imovel`);
      assert.equal(salvo.proprietario_id, 5);
      assert.deepEqual(salvo.endereco, { numero: '12', cep: '70000000', logradouro: 'Quadra 3' }, 'número e CEP gravados ficam');
    } finally {
      await navegador.close();
    }
  }
  const { navegador, pagina } = await montar(pw);
  try {
    await pagina.goto(`${ORIGEM}/portal_corretor/imoveis/novo`);
    await pagina.waitForTimeout(80);
    assert.equal(await pagina.evaluate(`todos('urbi-badge').some((b) => b.textContent.includes('Na página'))`), false, 'imóvel novo não se diz publicado');
  } finally {
    await navegador.close();
  }
});

// ---------- Achados da revisão (rodada 1): salvamento, link, saída, retomada e fotos ----------

const VOLTAR = `document.querySelector('#cabecalho urbi-botao-voltar').dispatchEvent(new CustomEvent('urbi:voltar', { bubbles: true, composed: true, cancelable: true }))`;
/** O id escolhido no campo de proprietário (busca no servidor, #500). */
const DONO = `todos('urbi-seletor-objeto')[0].valor`;
const RASCUNHO = { id: 7, codigo: 'IM-0007', situacao: 'rascunho', publicado_pagina: false, tipo: 'casa', cidade: 'Brasília' };
/** Com a foto, tem os quatro itens de Publicar. */
const COMPLETO = { ...RASCUNHO, titulo: 'Casa', descricao: 'Boa', bairro: 'Lago Sul', preco_c: 100_000_00 };
const semear = (imovel: object, midias: object[] = []) => `window.SEMENTE = ${JSON.stringify({ imovel, midias, autorizacoes: [] })};`;
/** Segura o primeiro pedido que casa com `padrao` até `soltar()` (ou `soltar(erro)`). */
const segurar = (padrao: string) => `(() => {
  let preso = false;
  window.antes = (pedido) => {
    if (preso || !new RegExp('${padrao}').test(pedido)) return;
    preso = true;
    window.presa = pedido;
    return new Promise((ok, falha) => (window.soltar = (e) => (e ? falha(Object.assign(new Error(e.mensagem), e)) : ok())));
  };
})();`;
const LINK = `window.IA = { fotos: true, conteudo: true };
  window.ler = (corpo) => corpo.texto !== undefined ? Promise.resolve({ campos: window.DITADO }) : new Promise((ok, falha) => {
    window.liberarLink = (r) => ok(r ?? ${JSON.stringify(RESPOSTA_DO_LINK)});
    window.falharLink = (e) => falha(Object.assign(new Error(e.mensagem), e));
  });`;
const PREENCHER = `${digite('Link do anúncio', 'https://anuncio.exemplo/1')}; botao('Preencher').click()`;
const DITAR = `disparar(todos('urbi-redator')[0], 'urbi:redator-enviar', { texto: 'na Asa Norte' })`;
/** O ditado preso até `liberarDitado()` ou `falharDitado()`. */
const DITADO_PRESO = `window.IA = { fotos: true, conteudo: true };
  window.ler = () => new Promise((ok, falha) => {
    window.liberarDitado = () => ok({ campos: { bairro: 'Asa Norte', uf: 'DF', quartos: 2 } });
    window.falharDitado = () => falha(Object.assign(new Error('A IA não entendeu.'), { status: 503, codigo: 'IA_INDISPONIVEL' }));
  });`;
const FOTO = [{ id: 20, tipo: 'foto', ordem: 0 }];
const GRAVACOES = `window.corpos.filter(([p]) => /^(PATCH|PUT) |^POST \\/imoveis($|\\/\\d)/.test(p)).map(([p, c]) => ({ p, c }))`;
const PRINCIPAL = `coluna('pc-novo-imovel-passo')`;
const FRASE = `document.querySelector('#cabecalho > p').textContent`;
const valor = (rotulo: string, tag?: string) => `${campo(rotulo, tag)}.getAttribute('valor')`;

interface Mesa {
  pagina: any;
  ev: (fn: string) => Promise<any>;
  espera: (ms?: number) => Promise<void>;
}

/** Uma tela nova, com o `preparo` rodado antes dela. */
async function naTela(pw: any, preparo: string, busca: string, fn: (m: Mesa) => Promise<void>) {
  const { navegador, pagina } = await montar(pw);
  try {
    await pagina.addInitScript(preparo);
    await pagina.goto(`${ORIGEM}/portal_corretor/imoveis/novo${busca}`);
    await pagina.waitForTimeout(80);
    await fn({ pagina, ev: (f) => pagina.evaluate(f), espera: (ms = 80) => pagina.waitForTimeout(ms) });
  } finally {
    await navegador.close();
  }
}

test('Novo imóvel no Chromium: o que o link traz durante um salvamento não vai nele; se ele falha, preenche depois', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  // Salvar e Publicar em curso, com o PATCH preso: a resposta chega no meio.
  for (const botao of ['Salvar rascunho', 'Publicar']) {
    await naTela(pw, `${semear(COMPLETO, [{ id: 20, tipo: 'foto', ordem: 0 }])} ${LINK} window.PUBLICA = true;`, '?item=7', async ({ ev, espera }) => {
      await ev(`disparar(todos('urbi-botao-alternar')[0], 'urbi:botao-alternar-change', true)`);
      await ev(digite('Título', 'Casa nova'));
      await espera();
      await ev(`${segurar('^PATCH')} ${PREENCHER}`);
      await ev(`botao('${botao}').click()`);
      await espera();
      assert.equal(await ev(`window.presa`), 'PATCH /imoveis/7', botao);
      await ev(`window.liberarLink(); 0`);
      await espera();
      await ev(`window.soltar(); 0`);
      await espera(300);
      const gravado = (await ev(GRAVACOES)) as { c: any }[];
      assert.ok(gravado.length >= 1);
      assert.ok(gravado.every(({ c }) => !c.quartos && !c.uf), `${botao}: nada do link foi gravado`);
      assert.equal(await ev(`location.pathname`), '/portal_corretor/imoveis', `${botao}: terminou`);
    });
  }
  // A primeira foto cria o rascunho com o formulário: o link que chega no meio só entra na tela depois.
  await naTela(pw, `${LINK} ${segurar('^POST /imoveis$')}`, '', async ({ ev, espera }) => {
    await ev(PREENCHER);
    await ev(`disparar(todos('urbi-seletor-arquivo')[0], 'urbi:seletor-arquivo-change', { arquivos: [new File(['a'], 'a.jpg', { type: 'image/jpeg' })] })`);
    await espera();
    await ev(`window.liberarLink(); 0`);
    await espera(150);
    assert.deepEqual([await ev(valor('Cidade')), await ev(valor('Bairro')), await ev(valor('Preço'))], ['', '', ''], 'com o envio em curso, os campos não mudam');
    await ev(`window.soltar(); 0`);
    await espera(400);
    assert.ok(((await ev(GRAVACOES)) as { c: any }[]).every(({ c }) => !c?.quartos), 'a foto não leva o que veio do link');
    assert.equal(await ev(valor('Cidade')), 'Brasília', 'e depois dela o link preenche');
    assert.doesNotMatch(await ev(PRINCIPAL), /A IA está lendo o anúncio/);
  });
  // O salvamento falha e a tela fica: aí sim preenche, e o próximo Salvar leva.
  await naTela(pw, `${semear(RASCUNHO)} ${LINK} ${segurar('^PATCH')}`, '?item=7', async ({ ev, espera }) => {
    await ev(digite('Título', 'Casa'));
    await ev(`${PREENCHER}; botao('Salvar rascunho').click()`);
    await espera();
    await ev(`window.liberarLink(); 0`);
    await espera();
    assert.equal(await ev(valor('Bairro')), '', 'com o salvamento em curso, nada muda na tela');
    await ev(`window.soltar({ status: 422, codigo: 'DADOS_INVALIDOS', mensagem: 'Confira o imóvel.' }); 0`);
    await espera(300);
    assert.equal(await ev(valor('Bairro')), 'Jardim Botânico');
    assert.doesNotMatch(await ev(PRINCIPAL), /A IA está lendo o anúncio/);
    await ev(`botao('Salvar rascunho').click()`);
    await espera(150);
    assert.equal(await ev(`window.banco.imovel.bairro`), 'Jardim Botânico', 'salvo num gesto feito depois de ver');
  });
});

test('Novo imóvel no Chromium: resposta ou erro do link depois de sair, trocar de conta ou abrir outro rascunho não muda nem avisa nada', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const casos = {
    sair: `window.sair('/clientes')`,
    conta: `window.CONTA = 200; window.abrir('/imoveis/novo')`,
    outro: `window.banco.imovel = { id: 8, codigo: 'IM-0008', situacao: 'rascunho', publicado_pagina: false, tipo: 'casa', cidade: 'Gama' }; window.abrir('/imoveis/novo?item=8')`,
  };
  for (const [nome, passo] of Object.entries(casos)) {
    for (const fim of [`window.liberarLink()`, `window.falharLink({ status: 503, codigo: 'IA_INDISPONIVEL', mensagem: 'A IA não entendeu agora.' })`]) {
      await naTela(pw, `${semear(RASCUNHO)} ${LINK}`, '?item=7', async ({ ev, espera }) => {
        await ev(PREENCHER);
        await ev(`${passo}; 0`);
        await espera();
        await ev(`window.avisos.length = 0; window.anterior = window.todos('urbi-input').map((i) => i.getAttribute('valor')).join('|') + location.href; ${fim}; 0`);
        await espera(150);
        assert.deepEqual(await ev(`window.avisos`), [], `${nome}: sem aviso`);
        assert.equal(await ev(`window.todos('urbi-input').map((i) => i.getAttribute('valor')).join('|') + location.href === window.anterior`), true, `${nome}: nada muda`);
        if (nome !== 'sair') assert.doesNotMatch(await ev(PRINCIPAL), /A IA está lendo o anúncio|A IA não entendeu/, nome);
        assert.deepEqual(await ev(GRAVACOES), [], `${nome}: nada gravado`);
      });
    }
  }
});

test('Novo imóvel no Chromium: "Sair sem salvar" para o Salvar e o Publicar em curso; dois toques no Voltar abrem uma pergunta', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const publico = { ...RASCUNHO, situacao: 'ativo', publicado_pagina: true };
  for (const [botao, imovel, onde, erro] of [
    ['Salvar rascunho', publico, 1, ''],
    ['Publicar', COMPLETO, 0, ''],
    ['Salvar rascunho', publico, 1, `{ status: 422, codigo: 'DADOS_INVALIDOS', mensagem: 'Confira.' }`],
  ] as const) {
    await naTela(pw, `${semear(imovel, [{ id: 20, tipo: 'foto', ordem: 0 }])} window.PUBLICA = true; window.CONFIRMA = new Promise((ok) => (window.responder = ok));`, '?item=7', async ({ ev, espera }) => {
      await ev(`disparar(todos('urbi-botao-alternar')[${onde}], 'urbi:botao-alternar-change', true)`);
      await ev(digite('Título', 'Outro'));
      await espera();
      await ev(`${segurar('^PATCH')} botao('${botao}').click()`);
      await espera();
      await ev(`${VOLTAR}; ${VOLTAR}`);
      await espera();
      assert.deepEqual(await ev(`window.confirmados`), ['Sair sem salvar?'], 'uma pergunta só');
      await ev(`window.responder(true); 0`);
      await espera();
      assert.equal(await ev(`location.pathname + location.search`), '/portal_corretor/imoveis');
      await ev(`window.soltar(${erro}); 0`);
      await espera(200);
      assert.equal(((await ev(GRAVACOES)) as unknown[]).length, 1, `${botao}: só o que já tinha saído`);
      assert.equal(await ev(`location.pathname + location.search`), '/portal_corretor/imoveis', `${botao}: não volta para a ficha`);
      assert.deepEqual(await ev(`window.avisos`), [], `${botao}: sem alerta`);
    });
  }
  // O salvamento acaba com a pergunta aberta: a tela espera a resposta, sem ir à ficha por baixo dela.
  await naTela(pw, `${semear(RASCUNHO)} window.CONFIRMA = new Promise((ok) => (window.responder = ok)); ${segurar('^PATCH')}`, '?item=7', async ({ ev, espera }) => {
    await ev(digite('Título', 'Outro'));
    await ev(`botao('Salvar rascunho').click(); ${VOLTAR}`);
    await espera();
    await ev(`window.soltar(); 0`);
    await espera(150);
    assert.equal(await ev(`location.pathname`), '/portal_corretor/imoveis/novo');
    await ev(`window.responder(false); 0`);
    await espera();
    assert.equal(await ev(`location.pathname`), '/portal_corretor/imoveis/novo');
    assert.match(await ev(FRASE), /rascunho salvo/);
  });
});

test('Novo imóvel no Chromium: sair pelo menu com o Salvar em curso deixa ele terminar, sem navegar nem mexer no endereço', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  await naTela(pw, `${semear({ ...RASCUNHO, situacao: 'ativo', publicado_pagina: true })} ${segurar('^PATCH')}`, '?item=7', async ({ ev, espera }) => {
    await ev(`disparar(todos('urbi-botao-alternar')[1], 'urbi:botao-alternar-change', true)`);
    await ev(`${digite('Título', 'Outro')}; botao('Salvar rascunho').click()`);
    await espera();
    await ev(`window.sair('/clientes'); window.soltar(); 0`);
    await espera(200);
    assert.equal(await ev(`window.banco.imovel.titulo`), 'Outro');
    assert.equal(await ev(`window.banco.imovel.publicado_pagina`), false, 'o segundo pedido também foi');
    assert.equal(await ev(`location.pathname + location.search`), '/portal_corretor/clientes');
  });
  // Cadastro novo: o rascunho nasce depois da saída, e o `?item=` não aparece na outra tela.
  await naTela(pw, segurar('^POST /imoveis$'), '', async ({ ev, espera }) => {
    await ev(`${digite('Título', 'Outro')}; botao('Salvar rascunho').click()`);
    await espera();
    await ev(`window.sair('/clientes'); window.soltar(); 0`);
    await espera(200);
    assert.equal(await ev(`window.banco.imovel.titulo`), 'Outro');
    assert.equal(await ev(`location.pathname + location.search`), '/portal_corretor/clientes');
  });
});

test('Novo imóvel no Chromium: falha passageira da IA e recusa do link ficam no cartão; IA parcial tem a sua faixa', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  await naTela(pw, LINK, '', async ({ ev, espera }) => {
    for (const [status, codigo, mensagem] of [
      [503, 'IA_INDISPONIVEL', 'A IA não entendeu agora. Tente de novo ou preencha à mão.'],
      [422, 'LINK_INVALIDO', 'Cole o endereço completo do anúncio, começando com https://.'],
      [422, 'LINK_ILEGIVEL', 'Não consegui ler este link. Cole o texto do anúncio em Ditar o resto.'],
      [429, 'MUITAS_LEITURAS', 'Você já leu muitos links nesta hora.'],
    ] as const) {
      await ev(PREENCHER);
      await ev(`window.falharLink(${JSON.stringify({ status, codigo, mensagem })}); 0`);
      await espera();
      const cartao = await ev(`profundo(todos('urbi-card').find((c) => c.getAttribute('titulo') === 'Tem o anúncio pronto?'))`);
      assert.ok(cartao.includes(mensagem), codigo);
      assert.doesNotMatch(cartao, /está lendo/, codigo);
    }
    assert.match(await ev(PRINCIPAL), /Ditar o resto/);
    await ev(PREENCHER);
    await ev(`window.liberarLink(); 0`);
    await espera();
    assert.equal(await ev(valor('Cidade')), 'Brasília', 'tentar de novo funciona');
    assert.equal(await ev(`todos('urbi-banner').some((b) => b.getAttribute('variante') === 'erro')`), false);
  });
  await naTela(pw, `window.IA = { fotos: true, conteudo: false };`, '', async ({ ev }) => {
    const p = await ev(PRINCIPAL);
    assert.doesNotMatch(p, /Tem o anúncio pronto|Ditar o resto /);
    assert.match(p, /pedem a IA de conteúdo, que não está disponível/);
    assert.match(p, /a IA lê cada uma/);
  });
  await naTela(pw, `window.IA = { fotos: false, conteudo: true };`, '', async ({ ev, espera }) => {
    const p = await ev(PRINCIPAL);
    assert.match(p, /Tem o anúncio pronto/);
    assert.match(p, /A leitura das fotos pela IA não está disponível agora/);
    assert.doesNotMatch(p, /a IA lê cada uma/);
    await ev(`disparar(todos('urbi-seletor-arquivo')[0], 'urbi:seletor-arquivo-change', { arquivos: [new File(['a'], 'a.jpg', { type: 'image/jpeg' })] })`);
    await espera(150);
    assert.equal(await ev(`window.chamadas.some((c) => /analisar|ordem-sugerida/.test(c))`), false, 'sem a leitura de fotos, nada é pedido a ela');
    assert.match(await ev(PRINCIPAL), /1 foto enviada/);
  });
});

test('Novo imóvel no Chromium: "Quem vê" mudado conta como por salvar, só quando Salvar gravaria algo; tocar de novo na opção não a apaga', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const ligados = `todos('urbi-botao-alternar').map((b) => b.ligado)`;
  await naTela(pw, `${semear({ ...RASCUNHO, situacao: 'ativo', publicado_pagina: true })} window.CONFIRMA = false;`, '?item=7', async ({ ev, espera }) => {
    assert.deepEqual(await ev(ligados), [true, false]);
    assert.match(await ev(PRINCIPAL), /Depois de publicado, aparece na sua Página/);
    await ev(`todos('urbi-botao-alternar')[1].click()`);
    await espera();
    assert.deepEqual(await ev(ligados), [false, true]);
    assert.match(await ev(PRINCIPAL), /Só pode ir numa seleção se estiver ativo ou reservado, com a autorização assinada e vigente/);
    await ev(`todos('urbi-botao-alternar')[1].click()`);
    await espera();
    assert.deepEqual(await ev(ligados), [false, true], 'a escolhida segue destacada');
    assert.match(await ev(FRASE), /alterações ainda não salvas/);
    await ev(VOLTAR);
    await espera();
    assert.deepEqual(await ev(`window.confirmados`), ['Sair sem salvar?']);
    assert.equal(await ev(`location.pathname`), '/portal_corretor/imoveis/novo');
    await ev(`todos('urbi-botao-alternar')[0].click()`);
    await espera();
    assert.doesNotMatch(await ev(FRASE), /não salvas/, 'voltou ao que está gravado');
  });
  // Nada a perguntar: cadastro novo vazio (mesmo com "Só você") e rascunho fora da Página.
  for (const [preparo, busca, toque] of [['', '', 1], [semear(RASCUNHO), '?item=7', 1]] as const) {
    await naTela(pw, preparo, busca, async ({ ev, espera }) => {
      await ev(`todos('urbi-botao-alternar')[${toque}].click()`);
      await espera();
      await ev(VOLTAR);
      await espera();
      assert.equal(await ev(`window.confirmados`), undefined);
      assert.equal(await ev(`location.pathname`), '/portal_corretor/imoveis');
    });
  }
});

test('Novo imóvel no Chromium: "Tentar de novo" deixa a tela como se a primeira leitura tivesse dado certo; ?item= que não é número é "não encontrado"', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const falhaUma = `let vez = 0; window.antes = (p) => { if (p === 'GET /imoveis/7' && !vez++) throw Object.assign(new Error('x'), { status: 500 }); };`;
  const lido = { ...RASCUNHO, atualizado_em: new Date(Date.now() - 3 * 3600e3).toISOString() };
  await naTela(pw, `${semear(lido)} ${falhaUma}`, '?item=7', async ({ ev, espera }) => {
    await ev(`botao('Tentar de novo').click()`);
    await espera();
    assert.deepEqual(await ev(`todos('urbi-botao-alternar').map((b) => b.ligado)`), [false, true], 'fora da Página: Só você');
    assert.match(await ev(FRASE), /rascunho salvo há 3/);
    // Uma releitura depois (a foto apagada) não desfaz a escolha do corretor.
    await ev(`todos('urbi-botao-alternar')[0].click()`);
    await ev(`disparar(todos('urbi-seletor-arquivo')[0], 'urbi:seletor-arquivo-change', { arquivos: [new File(['a'], 'a.jpg', { type: 'image/jpeg' })] })`);
    await espera(200);
    assert.deepEqual(await ev(`todos('urbi-botao-alternar').map((b) => b.ligado)`), [true, false]);
  });
  await naTela(pw, `${semear({ ...lido, situacao: 'ativo', publicado_pagina: true })} window.PUBLICADA = true; window.PUBLICAVEL = true; ${falhaUma}`, '?item=7', async ({ ev, espera }) => {
    await ev(`botao('Tentar de novo').click()`);
    await espera();
    assert.equal(await ev(`todos('urbi-badge').some((b) => b.textContent === 'Na página')`), true, 'a situação da Página também');
  });
  for (const item of ['abc', '', '0', '-7', '7.5', '1e1']) {
    await naTela(pw, semear(RASCUNHO), `?item=${item}`, async ({ ev }) => {
      assert.equal(await ev(`todos('urbi-estado-vazio').length`), 1, `?item=${item}`);
      assert.equal(await ev(`coluna('pc-novo-imovel-lateral')`), '');
      assert.deepEqual(await ev(GRAVACOES), []);
    });
  }
});

test('Novo imóvel no Chromium: a foto enviada não vai de novo quando o seletor reemite a lista; a que falhou vai; o menu da foto muda capa, ordem e apaga', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const emitir = (...nomes: string[]) => `disparar(todos('urbi-seletor-arquivo')[0], 'urbi:seletor-arquivo-change', { arquivos: [${nomes.map((n) => `window.f.${n}`).join(',')}] })`;
  const arquivos = `window.IA = { fotos: false, conteudo: false }; window.f = Object.fromEntries(['a', 'b', 'c'].map((n) => [n, new File([n], n + '.jpg', { type: 'image/jpeg' })]));`;
  const envios = `window.chamadas.filter((c) => c === 'POST /imoveis/7/midias').length`;
  const falhaTerceira = `let n = 0; window.antes = (p) => { if (p === 'POST /imoveis/7/midias' && ++n === 3) throw Object.assign(new Error('Recusado.'), { status: 422, codigo: 'UPLOAD_RECUSADO' }); };`;
  await naTela(pw, `${arquivos} ${falhaTerceira}`, '', async ({ ev, espera }) => {
    const ids = () => ev(`window.banco.midias.map((m) => m.id)`);
    const menu = async (foto: number, opcao: string) => {
      await ev(`(() => { const m = todos('urbi-dropdown').filter((d) => [...d.children].some((c) => (c.ariaLabel ?? c.getAttribute('ariaLabel') ?? '').startsWith('Opções da foto')))[${foto}];
        const i = [...m.querySelectorAll('urbi-dropdown-item')].find((x) => x.textContent.trim() === '${opcao}'); disparar(i, 'urbi:dropdown-select', {}); })()`);
      await espera(120);
    };
    await ev(emitir('a', 'b', 'c'));
    await espera(200);
    assert.equal(await ev(envios), 3);
    assert.deepEqual(await ids(), [20, 21], 'a terceira foi recusada');
    await ev(emitir('b', 'c'));
    await espera(200);
    assert.equal(await ev(envios), 4, 'só a que falhou vai de novo');
    assert.deepEqual(await ids(), [20, 21, 22]);
    await ev(emitir('b'));
    await espera();
    assert.equal(await ev(envios), 4);
    await menu(2, 'Usar como capa');
    assert.deepEqual(await ids(), [22, 20, 21]);
    await menu(0, 'Mover para depois');
    assert.deepEqual(await ids(), [20, 22, 21]);
    await menu(2, 'Mover para antes');
    assert.deepEqual(await ids(), [20, 21, 22]);
    await menu(0, 'Apagar');
    assert.deepEqual(await ids(), [21, 22]);
    assert.deepEqual(await ev(`window.confirmados`), ['Apagar foto']);
    // O mesmo arquivo escolhido de novo na galeria é outro objeto: vai.
    await ev(`window.f.a = new File(['a'], 'a.jpg', { type: 'image/jpeg' }); ${emitir('a')}`);
    await espera(200);
    assert.deepEqual(await ids(), [21, 22, 23]);
  });
});

test('Novo imóvel no Chromium: o link não troca o ditado nem o campo digitado e apagado; outro link troca o que o anterior pôs', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  await naTela(pw, `${LINK} window.DITADO = { bairro: 'Asa Norte', preco: '900.000' };`, '', async ({ ev, espera }) => {
    await ev(`disparar(todos('urbi-redator')[0], 'urbi:redator-enviar', { texto: 'na Asa Norte' })`);
    await espera();
    await ev(PREENCHER);
    await ev(`${digite('UF', 'GO')}; ${digite('UF', '')}`);
    await ev(`window.liberarLink(); 0`);
    await espera();
    assert.equal(await ev(valor('Bairro')), 'Asa Norte');
    assert.equal(await ev(valor('Preço')), '900.000');
    assert.equal(await ev(`${campo('Preço')}.getAttribute('label')`), 'Preço (R$) · preenchido pela IA', 'não é o preço do anúncio');
    assert.doesNotMatch(await ev(PRINCIPAL), /Confira o preço/);
    assert.equal(await ev(valor('UF')), '', 'digitado e apagado: fica vazio');
    assert.equal(await ev(valor('Cidade')), 'Brasília');
    await ev(PREENCHER);
    await ev(`window.liberarLink({ campos: { cidade: 'Goiânia', bairro: 'Centro', tipo: 'loja' } }); 0`);
    await espera();
    assert.equal(await ev(valor('Cidade')), 'Goiânia');
    assert.equal(await ev(valor('Tipo', 'urbi-select')), 'loja');
    assert.equal(await ev(valor('Bairro')), 'Asa Norte');
    // Ditado por cima do que veio do link: outro link não o troca.
    await ev(`window.DITADO = { cidade: 'Anápolis' }; ${DITAR}`);
    await espera();
    assert.equal(await ev(valor('Cidade')), 'Anápolis');
    await ev(PREENCHER);
    await ev(`window.liberarLink({ campos: { cidade: 'Gama', tipo: 'casa' } }); 0`);
    await espera();
    assert.equal(await ev(valor('Cidade')), 'Anápolis');
    assert.equal(await ev(valor('Tipo', 'urbi-select')), 'casa');
  });
  // O preço do link pede para conferir até o corretor mexer nele.
  await naTela(pw, LINK, '', async ({ ev, espera }) => {
    await ev(PREENCHER);
    await ev(`window.liberarLink(); 0`);
    await espera();
    assert.equal(await ev(`${campo('Preço')}.getAttribute('label')`), 'Preço (R$) · confira');
    assert.match(await ev(PRINCIPAL), /Confira o preço/);
    await ev(digite('Preço', '1.400.000'));
    await espera();
    assert.equal(await ev(`${campo('Preço')}.getAttribute('label')`), 'Preço (R$)');
    assert.doesNotMatch(await ev(PRINCIPAL), /Confira o preço/);
  });
});

test('Novo imóvel no Chromium: a dica do proprietário só com a lista lida e vazia; a falha é dita', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const DICA = /cadastre em Clientes quem assina/;
  await naTela(pw, segurar('^GET /contatos'), '', async ({ ev, espera }) => {
    assert.doesNotMatch(await ev(PRINCIPAL), DICA, 'ainda lendo');
    await ev(`window.soltar(); 0`);
    await espera();
    assert.match(await ev(PRINCIPAL), DICA);
  });
  await naTela(pw, segurar('^GET /contatos'), '', async ({ ev, espera }) => {
    await ev(`window.soltar({ status: 500, mensagem: 'x' }); 0`);
    await espera();
    assert.doesNotMatch(await ev(PRINCIPAL), DICA);
    assert.match(await ev(PRINCIPAL), /Não deu para carregar os proprietários agora/);
  });
});

test('Novo imóvel no Chromium: rascunho retomado com todos os campos; mexer num só não perde nem apaga os outros', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const cheio = {
    ...RASCUNHO, finalidade: 'venda_e_locacao', titulo: 'Casa ampla', descricao: 'Linha um\nLinha dois', bairro: 'Lago Sul', uf: 'DF',
    endereco: { logradouro: 'QI 5', numero: '12', complemento: 'Casa B', cep: '71600000' }, proprietario_id: 5, proprietario_nome: 'Sérgio Almeida',
    quartos: 4, suites: 2, banheiros: 5, vagas: 3, area_util_m2: '280.50', preco_c: 145_000_050, condominio_c: 120_000, caracteristicas: 'piscina, varanda',
  };
  await naTela(pw, `${semear(cheio)} window.CONTATOS = [{ id: 5, nome: 'Sérgio Almeida' }];`, '?item=7', async ({ ev, espera }) => {
    assert.equal(await ev(valor('Endereço')), 'QI 5');
    assert.equal(await ev(DONO), 5);
    assert.equal(await ev(valor('Finalidade', 'urbi-select')), 'venda_e_locacao');
    await ev(digite('Título', 'Casa ampla e nova'));
    await ev(`botao('Salvar rascunho').click()`);
    await espera(150);
    const gravado = (await ev(GRAVACOES)) as { p: string; c: Record<string, unknown> }[];
    assert.deepEqual(gravado.map((g) => g.p), ['PATCH /imoveis/7']);
    const corpo = gravado[0].c;
    for (const c of ['endereco', 'proprietario_id', 'codigo', 'publicado_pagina', 'situacao']) assert.ok(!(c in corpo), `${c} não vai: o gravado fica`);
    // O que a rota gravaria: tudo igual ao que estava, menos o título.
    const lido = validarImovel(corpo, true);
    assert.ok(lido.ok);
    const { id: _i, codigo: _c, situacao: _s, publicado_pagina: _p, endereco: _e, proprietario_id: _d, proprietario_nome: _n, ...resto } = cheio;
    assert.deepEqual(lido.dados, { ...resto, area_util_m2: 280.5, titulo: 'Casa ampla e nova' });
    assert.deepEqual(await ev(`[window.banco.imovel.endereco, window.banco.imovel.proprietario_id]`), [cheio.endereco, 5]);
  });
});

// ---------- Achados da revisão (rodada 2) ----------

const ONDE = (i: number) => `todos('urbi-botao-alternar')[${i}].click()`;
const PERGUNTA = 'O que você mudou e ainda não salvou se perde. Para guardar, fique e use Salvar rascunho.';

test('Novo imóvel no Chromium: publicado sem sair da tela, "Só você" + Salvar rascunho tira da Página', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  // Com a pergunta do Voltar aberta, o Publicar termina e a tela fica.
  await naTela(pw, `${semear(COMPLETO, FOTO)} window.PUBLICA = true; window.CONFIRMA = new Promise((ok) => (window.responder = ok)); ${segurar('^PATCH')}`, '?item=7', async ({ ev, espera }) => {
    await ev(`${ONDE(0)}; ${digite('Título', 'Casa nova')}`);
    await espera();
    await ev(`botao('Publicar').click(); ${VOLTAR}`);
    await espera();
    await ev(`window.soltar(); 0`);
    await espera(150);
    assert.deepEqual(((await ev(GRAVACOES)) as { c: any }[]).at(-1)!.c, { situacao: 'ativo', publicado_pagina: true });
    await ev(`window.responder(false); 0`);
    await espera();
    assert.equal(await ev(`location.pathname`), '/portal_corretor/imoveis/novo', 'ficou na tela');
    assert.match(await ev(FRASE), /^IM-0007 · salvo /, 'já não é rascunho');
    await ev(ONDE(1));
    await espera();
    assert.match(await ev(FRASE), /alterações ainda não salvas/);
    await ev(`botao('Salvar rascunho').click()`);
    await espera(150);
    assert.deepEqual(((await ev(GRAVACOES)) as { c: any }[]).at(-1)!.c, { publicado_pagina: false });
    assert.equal(await ev(`window.banco.imovel.publicado_pagina`), false);
  });
  // Publicou, mas o que se digitou no meio não salvou; e nenhuma releitura dá certo depois.
  const falhas = `let n = 0; window.antes = (p) => {
    if (n >= 1 && p === 'GET /imoveis/7') throw Object.assign(new Error('x'), { status: 500 });
    if (!p.startsWith('PATCH')) return;
    n++;
    if (n === 1) return new Promise((ok) => (window.soltar = ok));
    if (n === 2) throw Object.assign(new Error('x'), { status: 500 });
  };`;
  await naTela(pw, `${semear(COMPLETO, FOTO)} window.PUBLICA = true; ${falhas}`, '?item=7', async ({ ev, espera }) => {
    await ev(ONDE(0));
    await espera();
    await ev(`botao('Publicar').click()`);
    await espera();
    await ev(`${digite('Título', 'Casa nova')}; window.soltar(); 0`);
    await espera(150);
    // #504: o aviso diz que publicou e o que faltou, sem dar a entender que nada saiu.
    assert.match(await ev(`window.avisos.join(' | ')`), /^O imóvel foi publicado, mas falta salvar: O que você mudou nesse meio-tempo não foi salvo e continua na tela\. Toque em Salvar rascunho para gravar\.$/);
    assert.match(await ev(FRASE), /alterações ainda não salvas/);
    assert.equal(await ev(`window.banco.imovel.publicado_pagina`), true);
    await ev(ONDE(1));
    await ev(`botao('Salvar rascunho').click()`);
    await espera(150);
    assert.deepEqual(((await ev(GRAVACOES)) as { c: any }[]).at(-1)!.c, { publicado_pagina: false });
  });
  // O mesmo ao tirar da Página (no app o Publicar fica desabilitado em "Só você"; o botão falso aceita o clique e cobre o ramo).
  for (const botao of ['Salvar rascunho', 'Publicar']) {
    await naTela(pw, `${semear({ ...COMPLETO, situacao: 'ativo', publicado_pagina: true }, FOTO)} ${falhas}`, '?item=7', async ({ ev, espera }) => {
      await ev(ONDE(1));
      await espera();
      await ev(`botao('${botao}').click()`);
      await espera();
      await ev(`${digite('Título', 'Casa nova')}; window.soltar(); 0`);
      await espera(150);
      assert.match(await ev(`window.avisos.join(' | ')`), /^O imóvel saiu da sua Página, mas falta salvar: O que você mudou nesse meio-tempo não foi salvo e continua na tela\. Toque em Salvar rascunho para gravar\.$/, botao);
      assert.match(await ev(FRASE), /alterações ainda não salvas/);
      assert.equal(await ev(`window.banco.imovel.publicado_pagina`), false);
      assert.equal(await ev(`location.pathname`), '/portal_corretor/imoveis/novo');
    });
  }
});

test('Novo imóvel no Chromium: o ditado que chega durante Salvar ou Publicar só entra depois; com a tela fechada, é descartado', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  for (const botao of ['Salvar rascunho', 'Publicar']) {
    for (const falha of [false, true]) {
      const caso = `${botao}${falha ? ', que falha' : ''}`;
      await naTela(pw, `${semear(COMPLETO, FOTO)} ${DITADO_PRESO} window.PUBLICA = true;`, '?item=7', async ({ ev, espera }) => {
        await ev(ONDE(0));
        // No Publicar, o pedido preso é o da própria publicação.
        if (botao !== 'Publicar') await ev(digite('Título', 'Casa nova'));
        await espera();
        await ev(`${segurar('^PATCH')} ${DITAR}; botao('${botao}').click()`);
        await espera();
        assert.equal(await ev(`window.presa`), 'PATCH /imoveis/7', caso);
        await ev(`window.liberarDitado(); 0`);
        await espera(150);
        assert.deepEqual([await ev(valor('Bairro')), await ev(valor('UF'))], ['Lago Sul', ''], `${caso}: nada muda durante`);
        if (falha) await ev(digite('UF', 'GO'));
        await ev(`window.soltar(${falha ? `{ status: 422, codigo: 'DADOS_INVALIDOS', mensagem: 'Confira.' }` : ''}); 0`);
        await espera(300);
        assert.ok(((await ev(GRAVACOES)) as { c: any }[]).every(({ c }) => !c.quartos && c.bairro !== 'Asa Norte'), `${caso}: nada do ditado foi gravado`);
        if (!falha) return assert.equal(await ev(`location.pathname`), '/portal_corretor/imoveis', caso);
        assert.equal(await ev(valor('Bairro')), 'Asa Norte', `${caso}: entra depois`);
        assert.equal(await ev(valor('UF')), 'GO', `${caso}: o que o corretor mexeu na espera fica`);
      });
    }
  }
  for (const fim of ['liberarDitado', 'falharDitado']) {
    await naTela(pw, `${semear(RASCUNHO)} ${DITADO_PRESO}`, '?item=7', async ({ ev, espera }) => {
      await ev(DITAR);
      await ev(`window.sair('/clientes'); window.${fim}(); 0`);
      await espera(150);
      assert.deepEqual(await ev(`window.avisos`), [], `${fim}: sem aviso nem alerta`);
      assert.deepEqual(await ev(GRAVACOES), []);
    });
  }
  // A resposta já esperava o salvamento quando a tela saiu.
  await naTela(pw, `${semear(RASCUNHO)} ${DITADO_PRESO} ${segurar('^PATCH')}`, '?item=7', async ({ ev, espera }) => {
    await ev(`${digite('Título', 'Casa')}; ${DITAR}; botao('Salvar rascunho').click()`);
    await espera();
    await ev(`window.liberarDitado(); 0`);
    await espera();
    await ev(`window.sair('/clientes'); window.soltar(); 0`);
    await espera(300);
    assert.doesNotMatch(await ev(`window.avisos.join(' | ')`), /A IA/);
    assert.equal(await ev(`window.banco.imovel.bairro`), '');
  });
});

test('Novo imóvel no Chromium: "Tentar de novo" mostra carregando até a ficha chegar, nunca o formulário vazio', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const falhaESegura = `let vez = 0; window.antes = (p) => {
    if (p !== 'GET /imoveis/7') return;
    if (!vez++) throw Object.assign(new Error('x'), { status: 500 });
    return new Promise((ok) => (window.soltar = ok));
  };`;
  const conferir = async ({ ev, espera }: Mesa) => {
    await ev(`botao('Tentar de novo').click()`);
    await espera();
    assert.equal(await ev(`todos('urbi-loading').length`), 1);
    assert.equal(await ev(`todos('urbi-input').length`), 0);
    assert.equal(await ev(`coluna('pc-novo-imovel-lateral')`), '');
    await ev(`window.soltar(); 0`);
    await espera();
    assert.equal(await ev(`todos('urbi-loading').length`), 0);
    assert.equal(await ev(valor('Cidade')), 'Brasília');
  };
  await naTela(pw, `${semear(RASCUNHO)} ${falhaESegura}`, '?item=7', conferir);
  // O rascunho nasceu nesta visita (o endereço já tem o número) e a primeira leitura dele falhou.
  await naTela(pw, falhaESegura, '', async (m) => {
    await m.ev(`disparar(todos('urbi-select')[0], 'urbi:select-change', { valor: 'casa' }); ${digite('Cidade', 'Brasília')}; botao('Registrar autorização').click()`);
    await m.espera(150);
    assert.equal(await m.ev(`location.search`), '?item=7');
    await conferir(m);
  });
});

test('Novo imóvel no Chromium: a pergunta do Voltar avisa das fotos que faltam só enquanto elas são enviadas', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const enviar = `disparar(todos('urbi-seletor-arquivo')[0], 'urbi:seletor-arquivo-change', { arquivos: ['a', 'b'].map((n) => new File([n], n + '.jpg', { type: 'image/jpeg' })) })`;
  const perguntar = async ({ ev, espera }: Mesa) => {
    await ev(VOLTAR);
    await espera();
    return ev(`window.pergunta`);
  };
  await naTela(pw, `${semear(RASCUNHO)} window.CONFIRMA = false; ${segurar('^POST /imoveis/7/midias$')}`, '?item=7', async (m) => {
    const { ev, espera } = m;
    await ev(digite('Título', 'Casa'));
    assert.equal(await perguntar(m), PERGUNTA, 'sem envio, o texto de sempre');
    await ev(enviar);
    await espera();
    assert.equal(await perguntar(m), `${PERGUNTA} As fotos que faltam enviar não vão: para mandar todas, fique até o envio terminar.`);
    await ev(`window.soltar(); 0`);
    await espera(200);
    assert.equal(await ev(`window.banco.midias.length`), 2, 'ficou: foram todas');
    assert.equal(await perguntar(m), PERGUNTA, 'envio terminado');
  });
  // E é verdade: saindo, a segunda não vai.
  await naTela(pw, `${semear(RASCUNHO)} ${segurar('^POST /imoveis/7/midias$')}`, '?item=7', async ({ ev, espera }) => {
    await ev(`${digite('Título', 'Casa')}; ${enviar}`);
    await espera();
    await ev(VOLTAR);
    await espera();
    await ev(`window.soltar(); 0`);
    await espera(200);
    assert.equal(await ev(`window.banco.midias.length`), 1);
  });
});

test('Novo imóvel no Chromium: o proprietário que a autorização gravou aparece no campo, sem perder o título por salvar nem trocar o escolhido', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  // Como a rota: a autorização grava o proprietário no imóvel.
  const preparo = `window.CONTATOS = [{ id: 5, nome: 'Sérgio Almeida' }, { id: 6, nome: 'Ana Reis' }];
    window.antes = (p) => { if (p === 'POST /autorizacoes') window.banco.imovel.proprietario_id = 5; };`;
  const foto = `disparar(todos('urbi-seletor-arquivo')[0], 'urbi:seletor-arquivo-change', { arquivos: [new File(['a'], 'a.jpg', { type: 'image/jpeg' })] })`;
  await naTela(pw, preparo, '', async ({ ev, espera }) => {
    await ev(`disparar(todos('urbi-select')[0], 'urbi:select-change', { valor: 'casa' }); ${digite('Cidade', 'Brasília')}; ${foto}`);
    await espera(200);
    await ev(`${digite('Título', 'Casa no lago')};
      window.urbiVerso.formulario = async () => ({ proprietario_id: '5', inicio: '2026-01-01', fim: '2026-12-31', preco_autorizado: 1000, comissao_pct: 6 });
      botao('Registrar autorização').click()`);
    await espera(200);
    assert.ok((await ev(`window.chamadas`)).includes('POST /autorizacoes'));
    assert.equal(await ev(DONO), 5);
    assert.equal(await ev(valor('Título')), 'Casa no lago');
    assert.equal(await ev(`window.banco.imovel.titulo || ''`), '', 'o título continua por salvar');
    await ev(`${VOLTAR}; 0`);
    await espera();
    assert.equal((await ev(`window.confirmados ?? []`)).length, 1, 'e o Voltar ainda pergunta');
  });
  // Escolhido e não salvo: uma releitura (a da foto) não o troca pelo do servidor.
  await naTela(pw, `${semear({ ...RASCUNHO, proprietario_id: 5 })} ${preparo}`, '?item=7', async ({ ev, espera }) => {
    await ev(`disparar(todos('urbi-seletor-objeto')[0], 'urbi:seletor-objeto-selecionou', { id: 6, id_legivel: 'Ana Reis' }); ${foto}`);
    await espera(200);
    assert.equal(await ev(`window.banco.midias.length`), 1);
    assert.equal(await ev(DONO), 6);
  });
});

test('Novo imóvel no Chromium: imóvel que não é rascunho não é chamado de rascunho no cabeçalho nem no aviso de Salvar', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const atualizado_em = new Date(Date.now() - 3 * 3600e3).toISOString();
  for (const [situacao, frase, aviso, erro] of [
    ['rascunho', 'IM-0007 · rascunho salvo há 3 h', 'Rascunho salvo. Na ficha, "Continuar cadastro" volta a esta página.', 'Não foi possível salvar o rascunho: '],
    ['ativo', 'IM-0007 · salvo há 3 h', 'Imóvel salvo.', 'Não foi possível salvar o imóvel: '],
    ['suspenso', 'IM-0007 · salvo há 3 h', 'Imóvel salvo.', 'Não foi possível salvar o imóvel: '],
  ] as const) {
    await naTela(pw, `${semear({ ...RASCUNHO, situacao, atualizado_em })} ${segurar('^PATCH')}`, '?item=7', async ({ ev, espera }) => {
      assert.equal(await ev(FRASE), frase);
      await ev(`${digite('Título', 'Casa')}; botao('Salvar rascunho').click()`);
      await espera();
      await ev(`window.soltar({ status: 422, codigo: 'X', mensagem: 'Confira.' }); 0`);
      await espera();
      assert.ok((await ev(`window.avisos[0]`)).startsWith(erro), situacao);
      await ev(`window.avisos.length = 0; botao('Salvar rascunho').click()`);
      await espera(150);
      assert.deepEqual(await ev(`window.avisos`), [aviso]);
    });
  }
});

test('Novo imóvel no Chromium: característica lida da foto só é gravada depois de aparecer no campo, no Salvar e no Publicar (#504)', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  // As fotos sobem e a IA as lê, mas a releitura da ficha falha: o que ela sugere não chega à tela.
  const cai = `window.cair = false; window.antes = (p) => { if (window.cair && p === 'GET /imoveis/7') throw Object.assign(new Error('x'), { status: 500 }); };`;
  const lidas = `window.corpos.filter(([p, c]) => p === 'PATCH /imoveis/7' && c.caracteristicas).length`;
  for (const acao of ['Salvar rascunho', 'Publicar']) {
    await naTela(pw, `${semear(COMPLETO, FOTO)} window.PUBLICA = true; ${cai}`, '?item=7', async ({ ev, espera }) => {
      await ev(ONDE(0));
      await ev(`window.cair = true; const z = todos('urbi-seletor-arquivo')[0]; const f = [0, 1, 2].map((i) => new File(['x'], i + '.jpg', { type: 'image/jpeg' })); disparar(z, 'urbi:seletor-arquivo-change', { arquivos: f }); 0`);
      await espera(200);
      assert.equal(await ev(valor('Características', 'urbi-textarea')) || '', '', 'a tela ainda não mostra a leitura');
      await ev(`window.cair = false; window.avisos.length = 0; ${digite('Título', 'Casa nova')}; botao('${acao}').click()`);
      await espera(200);
      assert.equal(await ev(lidas), 0, `${acao}: nada foi gravado sem aparecer`);
      assert.equal(await ev(`!!window.banco.imovel.publicado_pagina`), false);
      assert.match(await ev(`window.avisos.join(' | ')`), /^Confira as características: /);
      assert.match(await ev(valor('Características', 'urbi-textarea')), /\S/, 'agora aparece no campo');
      await ev(`botao('${acao}').click()`);
      await espera(200);
      assert.ok((await ev(lidas)) >= 1, `${acao}: conferida, vai`);
      assert.equal(await ev(`!!window.banco.imovel.publicado_pagina`), acao === 'Publicar');
    });
  }
});

test('Novo imóvel no Chromium: com a lista de características cheia, a leitura da foto não repete o "Confira" e o botão grava', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const cheia = Array.from({ length: 40 }, (_, i) => `item ${i}`).join(', ');
  // Como a rota: o servidor guarda só as 40 primeiras.
  const corta = `window.gancho = async (c) => { if (c.caracteristicas) c.caracteristicas = c.caracteristicas.split(', ').slice(0, 40).join(', '); };`;
  for (const acao of ['Salvar rascunho', 'Publicar']) {
    await naTela(pw, `${semear({ ...COMPLETO, caracteristicas: cheia }, FOTO)} window.PUBLICA = true; ${corta}`, '?item=7', async ({ ev, espera }) => {
      await ev(ONDE(0));
      await ev(`const z = todos('urbi-seletor-arquivo')[0]; const f = [0, 1, 2].map((i) => new File(['x'], i + '.jpg', { type: 'image/jpeg' })); disparar(z, 'urbi:seletor-arquivo-change', { arquivos: f }); 0`);
      await espera(200);
      assert.equal(await ev(valor('Características', 'urbi-textarea')), cheia, 'o que não cabe não entra no campo');
      await ev(`window.avisos.length = 0; ${digite('Título', 'Casa nova')}; botao('${acao}').click()`);
      await espera(200);
      assert.doesNotMatch(await ev(`window.avisos.join(' | ')`), /Confira as características/);
      assert.equal(await ev(`window.banco.imovel.titulo`), 'Casa nova', acao);
      assert.equal(await ev(`location.pathname`), '/portal_corretor/imoveis', acao);
    });
  }
});
