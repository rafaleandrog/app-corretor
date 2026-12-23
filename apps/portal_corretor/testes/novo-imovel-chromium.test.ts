import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { build } from 'esbuild';

// Novo imóvel numa página só (I6, issue #385: três cartões numerados e a lateral; antes, B5 parte 2, issue #94, em 4 passos) no DOM de verdade (Chromium), com uma api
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
window.chamadas = chamadas;
window.banco = banco;
window.avisos = [];
window.urbiVerso = {
  subRota: () => location.pathname.replace(/^\\/portal_corretor/, '') || '/',
  href: (s) => '/portal_corretor' + s,
  navegarSub: (s) => history.pushState(null, '', '/portal_corretor' + s),
  usuario: () => ({ id: 1, nome: 'Marina' }),
  contexto: () => ({ conta: { resolucao: 'escopado', contas: [{ id: 100, nome: 'A' }], contaEscrita: 100 } }),
  notificar: (m) => window.avisos.push(m),
  alertar: async (a) => window.avisos.push(a.titulo + ': ' + a.mensagem),
  confirmar: async () => true,
  api: async (rota, op = {}) => {
    const metodo = op.method ?? 'GET';
    const corpo = typeof op.body === 'string' ? JSON.parse(op.body) : null;
    chamadas.push(metodo + ' ' + rota);
    const [caminho] = rota.split('?');
    if (caminho === '/imoveis/ia') return { fotos: true, conteudo: false };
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
      return { imovel: banco.imovel, qualidade: { nota: 0, faltas: [] }, autorizacao_vigente: false, fotos_publicas: fotos.length,
        midias: banco.midias.map((x) => ({ ...x, url: 'https://img/' + x.id })), autorizacoes: banco.autorizacoes };
    }
    if (m && !resto && metodo === 'PATCH') {
      if (window.gancho) await window.gancho(corpo);
      if (corpo.publicado_pagina === true) throw Object.assign(new Error('Para anunciar, anexe a autorização.'), { status: 409 });
      Object.assign(banco.imovel, corpo);
      return banco.imovel;
    }
    if (resto === '/contexto') return { combinam: [{ id: 1 }, { id: 2 }] };
    if (resto === '/midias' && metodo === 'POST') {
      const nova = { id: 20 + banco.midias.length, tipo: corpo.tipo, ordem: banco.midias.length, legenda: null, ia_ambiente: null, publica: corpo.tipo !== 'documento' };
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
    return {};
  },
};
const raiz = document.getElementById('raiz');
const desenhar = () => { render(renderNovoImovel(desenhar), raiz); desenharCabecalho(cabecalhoNovoImovel()); };
aoMudarFrase(() => desenharCabecalho(cabecalhoNovoImovel()));
desenhar();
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
// Rodapé do passo: os botões do último filho do urbi-stack do centro, com o estado de cada um.
window.rodape = () => {
  const stack = document.querySelector('pc-novo-imovel-passo')?.shadowRoot?.querySelector('urbi-stack');
  return [...(stack?.lastElementChild?.querySelectorAll('urbi-botao') ?? [])].map((b) => b.textContent.trim() + (b.hasAttribute('desabilitado') ? ' [desabilitado]' : ''));
};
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
    assert.match(inicio.principal, /Salvar rascunho/);
    assert.doesNotMatch(inicio.principal, /Passo \d de|Obrigatório/, 'sem passos, e a tela não abre em vermelho (#182, item 4)');
    assert.match(inicio.lateral, /Como fica na sua Página/);
    assert.match(inicio.lateral, /Para publicar: 0 de 4/);
    assert.equal(inicio.travado, false, 'as fotos vêm primeiro, sem pedir tipo e cidade');
    assert.equal(inicio.estilos, 0, 'sem CSS próprio');

    // Estrutura (moldura.ts, D-155): urbi-3-colunas > 2 urbi-hospedeiro[expandir], o principal à esquerda e a lateral à direita.
    const estrutura = await pagina.evaluate(() => {
      const q = (s: string) => document.querySelector(s);
      const duas = q('#raiz > urbi-3-colunas') as HTMLElement;
      const hosp = (slot: string) => q(`urbi-3-colunas > urbi-hospedeiro[slot="${slot}"][expandir]`) as HTMLElement | null;
      const lefts = ['esquerda', 'direita'].map((s) => hosp(s)?.getBoundingClientRect().left ?? NaN);
      return {
        filhos: [...(duas?.children ?? [])].map((f) => `${f.localName}[${f.getAttribute('slot')}]`),
        esquerda: [...(hosp('esquerda')?.children ?? [])].map((e) => e.localName),
        direita: [...(hosp('direita')?.children ?? [])].map((e) => e.localName),
        largura: duas?.getAttribute('largura-esquerda'),
        dentro: lefts.every((l) => l >= 0 && l < window.innerWidth),
      };
    });
    assert.deepEqual(estrutura.filhos, ['urbi-hospedeiro[esquerda]', 'urbi-hospedeiro[direita]']);
    assert.deepEqual(estrutura.esquerda, ['pc-novo-imovel-passo']);
    assert.deepEqual(estrutura.direita, ['pc-novo-imovel-lateral']);
    assert.equal(estrutura.largura, 'calc((100% - 16px) * 0.67)', 'a forma principal-lateral');
    assert.equal(estrutura.dentro, true);
    assert.deepEqual(await ev(`rodape()`), ['Salvar rascunho', 'Publicar [desabilitado]'], 'Publicar só com os quatro itens');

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
    assert.match(fotos.principal, /Capa sugerida Fachada/, 'a fachada vira a capa sugerida');
    assert.match(fotos.principal, /A IA já entendeu/);
    assert.match(fotos.lateral, /Li 2 foto\(s\)/);
    assert.match(fotos.lateral, /avisar 2 cliente\(s\) que combinam/);
    assert.match(fotos.lateral, /Para publicar: 1 de 4/);
    assert.equal(fotos.url, '?item=7');
    assert.equal(await ev(`window.banco.imovel.rascunho`), true, 'rascunho vazio: tipo e cidade vêm no cartão 2');
    assert.equal(fotos.rotulo, 'Características (separe por vírgula) · preenchido pela IA');
    assert.equal(fotos.valor, 'varanda');
    assert.ok(await ev(`!!botao('Refazer')`), 'Refazer no cartão 2');

    // Quem vê: Todos · Só por link · Só você; o preço é campo de texto com "(R$)", sem sugestão.
    const preco = await ev(`todos('urbi-input').find((i) => i.getAttribute('label') === 'Preço (R$)').getAttribute('valor')`);
    assert.equal(preco, '');
    assert.deepEqual(await ev(`todos('urbi-botao-alternar').map((b) => b.getAttribute('aria-label'))`), ['Todos', 'Só por link', 'Só você']);

    // Os quatro itens: título e descrição, bairro e preço (as fotos já estão). Preço em texto, no formato brasileiro (#185).
    await ev(`disparar(todos('urbi-select')[0], 'urbi:select-change', { valor: 'casa' })`);
    await digitar('Cidade', 'Brasília');
    await digitar('Bairro', 'Jardim Botânico');
    await digitar('Título', 'Casa com piscina');
    await digitar('Descrição', 'Casa ampla e arejada', 'urbi-textarea');
    await digitar('Área útil (m²)', '120,5');
    await ev(`disparar(todos('urbi-input-numero').find((i) => i.getAttribute('label') === 'Quartos'), 'urbi:input-numero-change', { valor: 4 })`);
    await espera();
    assert.match(await ev(`coluna('pc-novo-imovel-lateral')`), /Para publicar: 3 de 4/, 'falta o preço');
    assert.deepEqual(await ev(`rodape()`), ['Salvar rascunho', 'Publicar [desabilitado]']);
    await digitar('Preço (R$)', '1.450.000');
    await espera();
    assert.match(await ev(`coluna('pc-novo-imovel-lateral')`), /Para publicar: 4 de 4/);
    assert.deepEqual(await ev(`rodape()`), ['Salvar rascunho', 'Publicar'], 'com os quatro itens, Publicar habilita');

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
    assert.deepEqual(await ev(`rodape()`), ['Salvar rascunho', 'Publicar [desabilitado]'], 'só "Todos" publica');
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
    assert.equal(await pagina.evaluate(() => document.querySelector('#cabecalho > p')!.textContent), 'IM-0007 · rascunho', 'a frase do cabeçalho');
    assert.match(retomado.lateral, /Para publicar: 1 de 4/);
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
