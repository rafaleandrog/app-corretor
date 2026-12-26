import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { build } from 'esbuild';

// Página (R5-20) no DOM de verdade (Chromium): as invariantes das duas colunas, da prévia (a própria página
// pública, com o CSS dela) e da ordem dos blocos. Os `urbi-*` são elementos sem registro, menos o
// `urbi-lista` (um dublê que desenha as linhas). Sem Playwright, pula.

function playwright(): any {
  try {
    return createRequire(import.meta.url)('playwright');
  } catch {
    return null;
  }
}

const ORIGEM = 'https://app.exemplo';

const BLOCOS = [
  { tipo: 'apresentacao', ativo: true, titulo: 'Encontre o imóvel certo comigo', texto: 'Atendo no Sudoeste.' },
  { tipo: 'destaques', ativo: true, titulo: 'Imóveis em destaque', codigos: ['IM-0001'] },
  { tipo: 'imoveis', ativo: true, titulo: 'Imóveis à venda' },
  { tipo: 'sobre', ativo: false, titulo: 'Sobre mim', texto: null },
  { tipo: 'bairros', ativo: false, titulo: 'Onde eu atendo', lista: [] },
  { tipo: 'formulario', ativo: true, titulo: 'Fale comigo' },
  { tipo: 'contato', ativo: true, whatsapp: true, instagram: null },
];
const TIPOS = BLOCOS.map((b) => b.tipo);
const NOME: Record<string, string> = {
  apresentacao: 'Apresentação', destaques: 'Imóveis em destaque', imoveis: 'Todos os imóveis', sobre: 'Sobre mim',
  bairros: 'Bairros que atendo', formulario: 'Formulário de contato', contato: 'Cartão do corretor',
};
const TEMAS = ['miami', 'classico'].map((id) => ({ id, rotulo: 'Modelo ' + id, descricao: 'Descrição ' + id }));

const ENTRADA = `
import { html, render } from 'lit';
import { aoMudarFrase } from './frontend/cabecalho';
import { desenharCabecalho } from './testes/apoio-cabecalho';
import { aoAbrirPagina, cabecalhoPagina, renderPagina } from './frontend/telas/pagina';
import './frontend/telas/previa-pagina';
customElements.define('urbi-lista', class extends HTMLElement {
  set itens(v) { this._itens = v; this.desenhar(); }
  set render_item(f) { this._item = f; this.desenhar(); }
  desenhar() { if (this._itens && this._item) render(this._itens.map((i) => html\`<div>\${this._item(i)}</div>\`), this); }
});
window.puts = [];
window.previas = 0;
window.blocos = ${JSON.stringify(BLOCOS)};
window.urbiVerso = {
  subRota: () => location.pathname.replace(/^\\/portal_corretor/, '') || '/',
  href: (s) => '/portal_corretor' + s,
  navegarSub: () => {},
  usuario: () => ({ id: 1, nome: 'Corretor' }),
  contexto: () => ({ conta: { resolucao: 'escopado', contas: [{ id: 100, nome: 'A' }], contaEscrita: 100 } }),
  notificar: () => {},
  alertar: async () => {},
  confirmar: async () => true,
  formulario: async () => null,
  api: async (rota, opcoes) => {
    const [caminho] = rota.split('?');
    const visao = () => ({
      pagina: { endereco: 'corretor', nome_exibicao: 'Corretor Exemplo', blocos: window.blocos, tema_visual: 'miami', publicada_em: '2026-11-03T12:00:00.000Z', gerada_por_ia: false },
      salva: true, temas: ${JSON.stringify(TEMAS)}, url: 'https://corretor.exemplo/portal_corretor/p?c=corretor', marcados_para_pagina: 2, sem_creci: true,
      contato: { whatsapp: '+5561999990000', creci: null }, numeros: { contatos_30d: 14, visitas_30d: null },
    });
    if (caminho === '/pagina' && opcoes?.method === 'PUT') {
      const corpo = JSON.parse(opcoes.body);
      window.puts.push(corpo);
      window.blocos = corpo.blocos;
      return visao();
    }
    if (caminho === '/pagina') return visao();
    if (caminho === '/pagina/previa') {
      // A prévia acompanha a ordem gravada, como a rota real: só os blocos ativos.
      window.previas += 1;
      const imovel = (codigo) => ({ codigo, titulo: 'Casa ' + codigo, tipo: 'casa', situacao: 'ativo', preco_c: 145000000, bairro: 'Jardim Botânico', cidade: 'Brasília', quartos: 4, area_util_m2: 320, vagas: 2, capa: null });
      return {
        publicada: true,
        pagina: { endereco: 'corretor', nome: 'Corretor Exemplo', creci: null, telefone: '+5561999990000', cor: '#12302F', foto_url: null, url_formulario: null, tema_visual: 'miami', blocos: window.blocos.filter((b) => b.ativo) },
        imoveis: [imovel('IM-0001'), imovel('IM-0002')],
      };
    }
    if (caminho === '/imoveis') return { dados: [{ codigo: 'IM-0001', titulo: 'Casa 4 quartos', tipo: 'casa', publicado_pagina: true }] };
    if (caminho === '/agentes') return { agentes: [{ modelo: 'atendente_site', nome: 'Atendente do site', estado: 'ligado', pode_ligar: true, bloqueio: null, versao: 3 }] };
    if (caminho === '/pagina/numeros') return {
      dias: 30, fuso: 'America/Sao_Paulo', visitas: 30, cliques_whatsapp: 2, contatos: 1, medindo_desde: '2026-01-01T12:00:00.000Z',
      horarios: { linhas: ['seg'], colunas: ['6h'], matriz: [[1]], total: 1, truncado: false, frase: 'Frase.' }, fontes: [{ fonte: 'instagram', visitas: 3 }],
    };
    return {};
  },
};
const raiz = document.getElementById('raiz');
const desenhar = () => { render(renderPagina(desenhar), raiz); desenharCabecalho(cabecalhoPagina()); };
aoMudarFrase(() => desenharCabecalho(cabecalhoPagina()));
window.abrir = () => { desenhar(); aoAbrirPagina(); };
/** Busca que atravessa os shadow roots. */
window.todos = (no, seletor) => {
  const fila = [no];
  const achados = [];
  while (fila.length) {
    const n = fila.shift();
    if (n.shadowRoot) fila.push(n.shadowRoot);
    for (const e of n.querySelectorAll?.(seletor) ?? []) achados.push(e);
    for (const e of n.querySelectorAll?.('*') ?? []) if (e.shadowRoot) fila.push(e.shadowRoot);
  }
  return achados;
};
window.texto = (no) => {
  if (!no) return '';
  const partes = [];
  const andar = (n) => {
    if (n.nodeType === 3) partes.push(n.textContent);
    if (n.nodeType === 1) for (const a of ['titulo', 'mensagem', 'submensagem', 'rotulo', 'label']) if (n.getAttribute(a)) partes.push(n.getAttribute(a));
    if (n.shadowRoot) andar(n.shadowRoot);
    for (const f of n.childNodes) andar(f);
  };
  andar(no);
  return partes.join(' ').replace(/\\s+/g, ' ').trim();
};
window.publica = () => window.todos(document, 'pc-pagina-publica')[0];
`;

// Só do teste: as duas colunas do `urbi-3-colunas` lado a lado.
const MOLDURA = 'pc-moldura{display:block}pc-moldura>urbi-hospedeiro{display:block;min-width:0;grid-row:1}pc-moldura>[slot=esquerda]{grid-column:1}pc-moldura>[slot=centro]{grid-column:2}pc-moldura>[slot=direita]{grid-column:3}';
// O primitivo do teste, na sombra do `pc-moldura`, onde a folha do documento não entra.
const TRES_COLUNAS = `<script>customElements.define('urbi-3-colunas', class extends HTMLElement { connectedCallback() { this.style.cssText = 'display:grid;grid-template-columns:minmax(0,1fr) 0 minmax(0,1fr);gap:8px;width:100%'; } });</script>`;

async function montar(pw: any, rota = '/pagina') {
  const pacote = await build({ stdin: { contents: ENTRADA, resolveDir: process.cwd(), loader: 'ts' }, bundle: true, write: false, format: 'iife', target: 'es2022', tsconfig: 'tsconfig.json', logLevel: 'silent' });
  const html = `<!doctype html><html><head><meta charset="utf-8"><style>${MOLDURA}</style></head><body><div id="raiz"></div>${TRES_COLUNAS}<script>${pacote.outputFiles[0].text}</script></body></html>`;
  const navegador = await pw.chromium.launch();
  const pagina = await navegador.newPage({ viewport: { width: 1440, height: 900 } });
  const erros: string[] = [];
  pagina.on('pageerror', (e: Error) => erros.push(e.message));
  await pagina.route(`${ORIGEM}/**`, (r: any) => r.fulfill({ contentType: 'text/html', body: html }));
  await pagina.goto(`${ORIGEM}/portal_corretor${rota}`);
  await pagina.evaluate(() => (window as any).abrir());
  const esperar = () => pagina.waitForTimeout(150);
  await pagina.waitForFunction(() => !!(window as any).publica()?.shadowRoot?.querySelector('header'));
  await esperar();
  return { navegador, pagina, erros, esperar };
}

/** Os blocos desenhados na prévia, na ordem da tela, identificados pelo que o visitante lê. */
const naPrevia = (p: any) =>
  p.evaluate(() => [...(window as any).publica().shadowRoot.querySelectorAll('.conteudo > section')]
    .map((s: any) => s.getAttribute('aria-label') ?? s.querySelector('h2')?.textContent.trim())) as Promise<string[]>;
const TITULO_NA_PREVIA: Record<string, string> = {
  apresentacao: 'Encontre o imóvel certo comigo', destaques: 'Imóveis em destaque', imoveis: 'Imóveis à venda', formulario: 'Fale comigo', contato: 'Cartão do corretor',
};
const esperadosNaPrevia = (tipos: string[]) => tipos.filter((t) => t in TITULO_NA_PREVIA).map((t) => TITULO_NA_PREVIA[t]);
const contornados = (p: any) =>
  p.evaluate(() => [...(window as any).publica().shadowRoot.querySelectorAll('.destacado')].map((e: any) => (window as any).texto(e))) as Promise<string[]>;
const clicar = (p: any, nome: string) =>
  p.evaluate((nome: string) => (window as any).todos(document, 'urbi-botao').find((b: Element) => b.getAttribute('ariaLabel') === nome).click(), nome);
/** `[Subir desabilitado, Descer desabilitado]` de cada bloco, na ordem pedida. */
const setas = (p: any, ordem: string[]) =>
  p.evaluate((nomes: string[]) => {
    const botoes = (window as any).todos(document, 'urbi-botao');
    const b = (nome: string) => botoes.find((x: Element) => x.getAttribute('ariaLabel') === nome).hasAttribute('desabilitado');
    return nomes.map((n) => [b(`Subir ${n}`), b(`Descer ${n}`)]);
  }, ordem.map((t) => NOME[t])) as Promise<boolean[][]>;

test('Página: duas colunas, a prévia é a página pública, sem CRECI, sem botão pequeno e o lápis do Atendente', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const { navegador, pagina, erros, esperar } = await montar(pw);
  try {
    const m = await pagina.evaluate(() => {
      const c = document.querySelector('pc-moldura')!;
      const caixa = (s: string) => {
        const { left, right, width, height } = c.querySelector(`:scope > urbi-hospedeiro[slot="${s}"]`)!.getBoundingClientRect();
        return { left, right, width, height };
      };
      return { esquerda: caixa('esquerda'), direita: caixa('direita'), centro: !!c.querySelector(':scope > [slot="centro"]') };
    });
    for (const k of ['esquerda', 'direita'] as const) assert.ok(m[k].width > 0 && m[k].height > 0, `coluna ${k} visível (${m[k].width}x${m[k].height})`);
    assert.ok(m.esquerda.right <= m.direita.left + 0.5, 'a esquerda à esquerda da direita');
    assert.equal(m.centro, false, 'nada no centro');

    const previa = await pagina.evaluate(() => (window as any).texto(document.querySelector('urbi-hospedeiro[slot="direita"] pc-previa-pagina')));
    assert.match(previa, /Corretor Exemplo/, 'a prévia é a página pública');
    assert.doesNotMatch(previa, /CRECI/, 'sem CRECI, a capa não o mostra (D-93)');
    assert.match(previa, /Na prévia o formulário não envia/);
    assert.match(await pagina.evaluate(() => (window as any).texto(document.querySelector('#raiz'))), /Adicione seu CRECI ao perfil/);

    assert.deepEqual(
      await pagina.evaluate(() => (window as any).todos(document.querySelector('[data-bloco="atendente"]'), 'urbi-botao').map((b: Element) => b.getAttribute('href'))),
      ['/portal_corretor/ajustes/agentes'],
    );

    // D-128: nenhum botão `pequeno`, em nenhuma das quatro abas.
    for (const id of ['conteudo', 'aparencia', 'numeros', 'endereco']) {
      await pagina.evaluate((id: string) => document.querySelector('urbi-abas')!.dispatchEvent(new CustomEvent('urbi:aba-selecionar', { detail: { id } })), id);
      await esperar();
      const botoes = await pagina.evaluate(() => (window as any).todos(document, 'urbi-botao').map((b: Element) => [b.textContent!.trim(), b.hasAttribute('pequeno')]));
      assert.ok(botoes.length > 0, `aba ${id} com botões`);
      assert.deepEqual(botoes.filter((b: [string, boolean]) => b[1]), [], `aba ${id}`);
    }
    assert.deepEqual(erros, []);
  } finally {
    await navegador.close();
  }
});

test('Página: Celular e Computador, a largura da prévia e o contorno do bloco em edição', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const { navegador, pagina, erros, esperar } = await montar(pw);
  try {
    const seletor = () =>
      pagina.evaluate(() => {
        const chips = (window as any).todos(document.querySelector('urbi-hospedeiro[slot="direita"]'), 'urbi-chips-atalho');
        const p = (window as any).todos(document, 'pc-previa-pagina')[0];
        return {
          seletores: chips.length,
          opcoes: chips[0].opcoes.map((o: any) => o.rotulo),
          ativo: chips[0].getAttribute('ativo'),
          dispositivo: p.getAttribute('dispositivo'),
          largura: p.shadowRoot.querySelector('.tela').getBoundingClientRect().width,
        };
      });
    const tocar = async (id: string) => {
      await pagina.evaluate((id: string) => (window as any).todos(document.querySelector('urbi-hospedeiro[slot="direita"]'), 'urbi-chips-atalho')[0]
        .dispatchEvent(new CustomEvent('urbi:chip-atalho:click', { detail: { id } })), id);
      await esperar();
    };
    const conferir = async (id: 'celular' | 'computador') => {
      const s = await seletor();
      assert.equal(s.seletores, 1);
      assert.deepEqual(s.opcoes, ['Celular', 'Computador']);
      assert.deepEqual([s.ativo, s.dispositivo], [id, id], 'um só ativo, e é o da prévia');
      if (id === 'celular') assert.ok(s.largura > 0 && s.largura <= 302, `celular com ${s.largura}px`);
      else assert.ok(s.largura > 392, `computador com ${s.largura}px`);
    };
    await conferir('celular');
    await tocar('computador');
    await conferir('computador');
    await tocar('computador');
    await conferir('computador');
    await tocar('celular');
    await conferir('celular');
    await tocar('celular');
    await conferir('celular');

    // Sem janela aberta, nada contornado; com ela, só o bloco aberto.
    assert.deepEqual(await contornados(pagina), []);
    await clicar(pagina, 'Editar Imóveis em destaque');
    await esperar();
    assert.equal(await pagina.evaluate(() => document.querySelector('urbi-modal')!.getAttribute('title')), 'Bloco: Imóveis em destaque');
    const c = await contornados(pagina);
    assert.equal(c.length, 1, 'um só bloco contornado');
    assert.match(c[0], /^Imóveis em destaque .*Casa IM-0001/);
    assert.doesNotMatch(c[0], /Casa IM-0002/);
    const contorno = await pagina.evaluate(() => {
      const e = getComputedStyle((window as any).publica().shadowRoot.querySelector('.destacado'));
      return { estilo: e.outlineStyle, largura: e.outlineWidth, cor: e.outlineColor };
    });
    assert.equal(contorno.estilo, 'solid');
    assert.equal(contorno.largura, '3px');
    assert.notEqual(contorno.cor, 'rgba(0, 0, 0, 0)');
    assert.notEqual(contorno.cor, 'transparent');
    assert.deepEqual(erros, []);
  } finally {
    await navegador.close();
  }
});

test('Página: Subir e Descer gravam um PUT com a ordem completa, e a prévia relida segue a ordem', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const { navegador, pagina, erros, esperar } = await montar(pw);
  try {
    const limites = TIPOS.map((_, i) => [i === 0, i === TIPOS.length - 1]);
    assert.deepEqual(await setas(pagina, TIPOS), limites);
    assert.deepEqual(await naPrevia(pagina), esperadosNaPrevia(TIPOS));
    let ordem = [...TIPOS];
    let gravados = 0;
    const trocar = async (botao: string, i: number, j: number) => {
      const previas = await pagina.evaluate(() => (window as any).previas);
      await clicar(pagina, botao);
      await pagina.waitForFunction((n: number) => (window as any).previas > n, previas, { timeout: 5000 });
      await esperar();
      [ordem[i], ordem[j]] = [ordem[j], ordem[i]];
      gravados += 1;
      const puts = await pagina.evaluate(() => (window as any).puts);
      assert.equal(puts.length, gravados, `${botao}: um PUT por clique`);
      assert.deepEqual(puts.at(-1).blocos.map((b: any) => b.tipo), ordem, `${botao}: a ordem completa`);
      assert.deepEqual(await naPrevia(pagina), esperadosNaPrevia(ordem), `${botao}: a prévia na ordem gravada`);
      assert.deepEqual(await setas(pagina, ordem), limites, `${botao}: só o primeiro não sobe e só o último não desce`);
    };
    await trocar('Descer Apresentação', 0, 1);
    await trocar('Subir Apresentação', 1, 0);
    await trocar('Subir Cartão do corretor', 6, 5);
    await trocar('Descer Cartão do corretor', 5, 6);
    assert.deepEqual(erros, []);
  } finally {
    await navegador.close();
  }
});

test('Página: com a janela de um bloco aberta (?item=), o contorno segue no mesmo bloco depois de a ordem mudar', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const { navegador, pagina, erros, esperar } = await montar(pw, '/pagina?item=apresentacao');
  try {
    const conferir = async (ordem: string[]) => {
      assert.equal(await pagina.evaluate(() => document.querySelector('urbi-modal')!.getAttribute('title')), 'Bloco: Apresentação');
      assert.deepEqual(await naPrevia(pagina), esperadosNaPrevia(ordem));
      const c = await contornados(pagina);
      assert.equal(c.length, 1, 'um só bloco contornado');
      assert.match(c[0], /Encontre o imóvel certo comigo/);
    };
    await conferir(TIPOS);
    const previas = await pagina.evaluate(() => (window as any).previas);
    await clicar(pagina, 'Descer Apresentação');
    await pagina.waitForFunction((n: number) => (window as any).previas > n, previas, { timeout: 5000 });
    await esperar();
    await conferir(['destaques', 'apresentacao', ...TIPOS.slice(2)]);
    assert.deepEqual(erros, []);
  } finally {
    await navegador.close();
  }
});
