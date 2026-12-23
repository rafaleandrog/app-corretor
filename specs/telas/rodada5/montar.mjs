// Rodada 5 — monta cada tela do mockup com os primitivos `urbi-*` DE VERDADE, dentro do shell de uma instância,
// aplica o tema de app proposto e captura a imagem e as medidas.
//
// Por que assim: a app não traz a biblioteca de UI (ela é do shell, `--external:@urbiverso/ui`), então o único
// lugar onde um `urbi-card` tem a forma real é uma instância. O script abre a tela da app na instância, troca o
// conteúdo do contêiner da app (`.app-container`) pelo template da tela e fotografa. É SÓ LEITURA: nenhuma rota
// de escrita é chamada e nada é gravado na instância.
//
// Como entra sem senha: o mesmo recurso de `apps/portal_corretor/scripts/conferencia-visual/capturar.mjs`
// (token de URBIVERSO_INSTANCIAS em todas as chamadas, e a rota de identidade respondida pelo próprio script).
//
// O tema: a plataforma reemite no contêiner da app a base `urbiverso` do esquema e, por cima, as declarações do
// `tema.css` da app (ui.md § Tema de app). O script faz o mesmo com `temas/<nome>.css`.
//
// Uso (na raiz do repositório, com URBIVERSO_INSTANCIAS no ambiente):
//   node specs/telas/rodada5/montar.mjs [--telas Inicio,Cliente] [--tema tinta|cobalto|salvia|nenhum]
//        [--esquema escuro|claro] [--modo computador|celular|ambos] [--instancia pinguim] [--saida <pasta>] [--referencias]
//        [--arquivos inicio.js,clientes.js]
// `--referencias` grava em specs/layout/ (png/R5-<tela>[-computador].png e R5-<tela>[-computador].layout.json).
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const AQUI = dirname(fileURLToPath(import.meta.url));
const RAIZ = resolve(AQUI, '../../..');
const APP = join(RAIZ, 'apps/portal_corretor');
const daApp = createRequire(join(APP, 'package.json'));
const esbuild = daApp('esbuild');
const { chromium } = createRequire(join(APP, 'scripts/conferencia-visual/capturar.mjs'))('playwright');

const arg = (nome, padrao) => { const i = process.argv.indexOf('--' + nome); return i < 0 ? padrao : (process.argv[i + 1]?.startsWith('--') || process.argv[i + 1] === undefined ? true : process.argv[i + 1]); };
const TEMA = arg('tema', 'tinta');
const ESQUEMA = arg('esquema', 'escuro');
const MODO = arg('modo', 'ambos');
const FILTRO = arg('telas', '');
const REFERENCIAS = arg('referencias', false) === true;
const SAIDA = resolve(arg('saida', join(AQUI, 'saida')));
const inst = JSON.parse(process.env.URBIVERSO_INSTANCIAS ?? '[]').find((x) => x.nome === arg('instancia', 'pinguim'));
if (!inst) { console.error('instância não encontrada em URBIVERSO_INSTANCIAS'); process.exit(2); }
mkdirSync(SAIDA, { recursive: true });

// ---------- o tema, como a plataforma o aplicaria ----------
/** As declarações `--token: valor` (e `color-scheme`) de um bloco de CSS. */
function declaracoes(corpo) {
  const d = {};
  for (const parte of corpo.split(';')) {
    const i = parte.indexOf(':');
    if (i < 0) continue;
    const nome = parte.slice(0, i).trim(), valor = parte.slice(i + 1).trim();
    if (nome.startsWith('--') || nome === 'color-scheme') d[nome] = valor;
  }
  return d;
}
/** `:root { … }` (a variante padrão) e `:root[data-esquema="x"] { … }` (a do outro esquema) de um arquivo de tema. */
function blocos(css) {
  const limpo = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const padrao = /(^|\})\s*:root\s*\{([^}]*)\}/.exec(limpo);
  const outro = /:root\[data-esquema="(claro|escuro)"\]\s*\{([^}]*)\}/.exec(limpo);
  return { padrao: padrao ? declaracoes(padrao[2]) : {}, outro: outro ? { esquema: outro[1], d: declaracoes(outro[2]) } : null };
}
const nomeEsquema = (cs) => (cs === 'light' ? 'claro' : 'escuro');
function temaEfetivo(esquemaDaPessoa) {
  if (TEMA === 'nenhum') return { esquema: esquemaDaPessoa, estilo: null };
  const plataforma = blocos(readFileSync(join(APP, 'node_modules/@urbiverso/sdk/dist/tokens.css'), 'utf8'));
  const app = blocos(readFileSync(join(AQUI, 'temas', TEMA + '.css'), 'utf8'));
  const esquemaPadrao = nomeEsquema(app.padrao['color-scheme']);
  // Vale a variante do esquema da pessoa, se a app a tem; senão, a padrão (ui.md § Tema de app).
  const usaOutro = app.outro && app.outro.esquema === esquemaDaPessoa && esquemaDaPessoa !== esquemaPadrao;
  const esquema = usaOutro ? app.outro.esquema : esquemaPadrao;
  const base = { ...plataforma.padrao, ...(esquema === 'claro' ? plataforma.outro?.d ?? {} : {}) };
  const estilo = { ...base, ...app.padrao, ...(usaOutro ? app.outro.d : {}) };
  for (const k of Object.keys(estilo)) if (/url\(/.test(estilo[k])) estilo[k] = 'none'; // imagens de fundo: fora do mockup
  estilo['color-scheme'] = esquema === 'claro' ? 'light' : 'dark';
  return { esquema, estilo };
}

// ---------- o pacote das telas (lit + templates), montado como a app é montada ----------
// `--arquivos a.js,b.js` monta só esses módulos (o `_comum.js` entra por import); sem ela, todos os de `telas/`.
const SO = arg('arquivos', '');
const arquivos = readdirSync(join(AQUI, 'telas')).filter((f) => f.endsWith('.js') && !f.startsWith('_') && (!SO || SO.split(',').includes(f))).sort();
const entrada = `import { render } from 'lit';
${arquivos.map((f, i) => `import * as m${i} from './telas/${f}';`).join('\n')}
const telas = {};
for (const m of [${arquivos.map((_, i) => 'm' + i).join(', ')}]) for (const t of m.telas ?? []) telas[t.id] = t;
window.__r5 = {
  lista: () => Object.values(telas).map(({ render: _r, ...meta }) => meta),
  render: (id, el, ctx) => render(telas[id].render(ctx), el),
};`;
const pacote = (await esbuild.build({ stdin: { contents: entrada, resolveDir: AQUI, loader: 'js' }, bundle: true, format: 'iife', write: false, nodePaths: [join(APP, 'node_modules')], target: 'es2022', logLevel: 'warning', loader: { '.png': 'dataurl' } })).outputFiles[0].text;
const FONTE = readFileSync(join(AQUI, 'fontes/hanken-grotesk.woff2')).toString('base64');

// As caixas e os estilos dos elementos, atravessando shadow roots, no formato dos `.layout.json` (specs/layout/README.md § 4).
const EXTRAIR = `((raiz, ox, oy) => {
  const LAND = new Set(['NAV','MAIN','SECTION','ASIDE','HEADER','H1','H2','H3','BUTTON','INPUT','TEXTAREA','SELECT']);
  const nos = []; let id = 0;
  const visitar = (el, parent) => {
    if (!(el instanceof Element)) return;
    const tag = el.tagName, r = el.getBoundingClientRect(), cs = getComputedStyle(el);
    const vis = r.width >= 8 && r.height >= 8 && cs.visibility !== 'hidden' && cs.display !== 'none';
    let meu = parent;
    if (vis) {
      const texto = [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent.trim()).join(' ').trim();
      const label = el.getAttribute('aria-label') || el.getAttribute('titulo') || el.getAttribute('label') || el.getAttribute('rotulo') || '';
      if (tag.includes('-') || LAND.has(tag) || texto || label) {
        meu = ++id;
        const no = { id: meu, parent, tag: tag.toLowerCase(), label, text: texto.slice(0, 80),
          box: { x: Math.round(r.x - ox), y: Math.round(r.y - oy), w: Math.round(r.width), h: Math.round(r.height) },
          style: { display: cs.display, direction: cs.flexDirection, gap: cs.gap, padding: cs.padding, radius: cs.borderRadius, font: cs.fontSize + '/' + cs.fontWeight, bg: cs.backgroundColor } };
        if (tag.startsWith('URBI-')) no.primitivo = tag.toLowerCase();
        nos.push(no);
      }
    }
    if (el.shadowRoot) for (const c of el.shadowRoot.children) visitar(c, meu);
    for (const c of el.children) visitar(c, meu);
  };
  visitar(raiz, 0);
  return nos;
})`;

// --lang: os campos de data e hora nativos seguem a língua do navegador, não a do contexto
const browser = await chromium.launch({ args: ['--lang=pt-BR'], env: { ...process.env, LANG: 'pt_BR.UTF-8', LANGUAGE: 'pt-BR' } });
async function abrir(largura, altura, esquemaDaPessoa) {
  const ctx = await browser.newContext({ viewport: { width: largura, height: altura }, deviceScaleFactor: 1, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', extraHTTPHeaders: { Authorization: `Bearer ${inst.token}` }, ...(largura < 500 ? { isMobile: true, hasTouch: true } : {}) });
  const id = await (await ctx.request.get(inst.url + '/api/shell/auth/identidade')).json();
  const eu = { ...id, email: 'conferencia@exemplo.invalid', origem: 'local', tem_senha: true, email_verificado_em: new Date().toISOString() };
  delete eu.credencial;
  await ctx.route(/\/api\/shell\/auth\/(eu-sistema|eu)$/, (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(eu) }));
  await ctx.route(/fonts\.googleapis\.com|fonts\.gstatic\.com/, (r) => r.abort());
  // Só leitura: qualquer escrita na API da app ou do shell é recusada aqui mesmo.
  await ctx.route(/\/api\//, (r) => (r.request().method() === 'GET' ? r.fallback() : r.abort()));
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log('  erro na página:', e.message.slice(0, 200)));
  await page.goto(inst.url + '/portal_corretor/', { waitUntil: 'networkidle', timeout: 60000 });
  const tema = temaEfetivo(esquemaDaPessoa);
  await page.evaluate(async ({ pacote, fonte, tema, esquemaDaPessoa }) => {
    document.documentElement.setAttribute('data-esquema', esquemaDaPessoa);
    const bin = Uint8Array.from(atob(fonte), (c) => c.charCodeAt(0));
    const face = new FontFace('Hanken Grotesk', bin.buffer, { weight: '100 900', style: 'normal' });
    await face.load(); document.fonts.add(face);
    (0, eval)(pacote);
    const achar = (raiz, sel) => { const d = raiz.querySelector(sel); if (d) return d; for (const e of raiz.querySelectorAll('*')) if (e.shadowRoot) { const r = achar(e.shadowRoot, sel); if (r) return r; } return null; };
    const cont = achar(document, '.app-container');
    window.__r5.cont = cont;
    if (tema.estilo) {
      for (const [k, v] of Object.entries(tema.estilo)) cont.style.setProperty(k, v);
      cont.style.setProperty('background', 'var(--cor-fundo)');
      cont.style.setProperty('color', 'var(--cor-texto)');
      cont.style.setProperty('font-family', 'var(--fonte)');
    }
  }, { pacote, fonte: FONTE, tema, esquemaDaPessoa });
  return { ctx, page, tema };
}

async function capturar(page, tela, modo, tema) {
  const celular = modo === 'celular';
  const largura = celular ? 390 : 1440;
  const alturaBase = celular ? 844 : (tela.altura ?? 900);
  await page.setViewportSize({ width: largura, height: alturaBase });
  await page.evaluate(({ id, ctx }) => { const c = window.__r5.cont; c.replaceChildren(); delete c._$litPart$; window.__r5.render(id, c, ctx); }, { id: tela.id, ctx: { celular, esquema: tema.esquema } });
  await page.waitForTimeout(900);
  await page.waitForLoadState('networkidle').catch(() => {});
  // Tela comum: a janela cresce até o conteúdo caber sem rolagem. Com sobreposição (modal, janela), fica a janela inteira.
  if (!tela.sobreposta && !tela.altura) {
    let anterior = Infinity;
    for (let i = 0; i < 5; i++) {
      const sobra = await page.evaluate(() => {
        let pior = 0;
        const visitar = (el) => {
          const cs = getComputedStyle(el);
          if ((cs.overflowY === 'auto' || cs.overflowY === 'scroll') && el.clientHeight > 80) pior = Math.max(pior, el.scrollHeight - el.clientHeight);
          if (el.shadowRoot) for (const c of el.shadowRoot.children) visitar(c);
          for (const c of el.children) visitar(c);
        };
        visitar(window.__r5.cont);
        return pior;
      });
      if (sobra <= 1 || sobra >= anterior) break;
      anterior = sobra;
      const vp = page.viewportSize();
      await page.setViewportSize({ width: vp.width, height: Math.min(vp.height + sobra + 2, 6000) });
      await page.waitForTimeout(350);
    }
  }
  await page.waitForTimeout(500);
  const area = await page.evaluate((sobreposta) => {
    const c = window.__r5.cont, r = c.getBoundingClientRect();
    if (sobreposta) return { x: 0, y: 0, w: innerWidth, h: innerHeight };
    // O fim do conteúdo: a base do último primitivo de conteúdo (os de layout esticam até o fim da janela e não contam).
    const LAYOUT = new Set(['URBI-SHELL-PAGE', 'URBI-3-COLUNAS', 'URBI-2X1', 'URBI-HOSPEDEIRO', 'URBI-ABAS', 'URBI-MOLDURA', 'URBI-TELA-CHEIA', 'URBI-CENTRALIZADO', 'URBI-INBOX', 'URBI-STACK', 'URBI-GRID', 'URBI-KANBAN']);
    let fim = 0;
    const visitar = (el) => {
      const q = el.getBoundingClientRect();
      if (q.width > 0 && q.height > 0 && el.tagName.startsWith('URBI-') && !LAYOUT.has(el.tagName) && getComputedStyle(el).position !== 'fixed') fim = Math.max(fim, q.bottom);
      if (el.shadowRoot) for (const f of el.shadowRoot.children) visitar(f);
      for (const f of el.children) visitar(f);
    };
    visitar(c);
    return { x: r.x, y: r.y, w: r.width, h: Math.min(Math.max(fim - r.y + 24, 200), r.height) };
  }, !!tela.sobreposta);
  const sufixo = celular ? '' : '-computador';
  const nome = `R5-${tela.id}${sufixo}`;
  const pastaPng = REFERENCIAS ? join(RAIZ, 'specs/layout/png') : SAIDA;
  const pastaJson = REFERENCIAS ? join(RAIZ, 'specs/layout') : SAIDA;
  const clip = { x: Math.round(area.x), y: Math.round(area.y), width: Math.round(area.w), height: Math.round(area.h) };
  await page.screenshot({ path: join(pastaPng, `${nome}.png`), clip });
  const nos = await page.evaluate(`${EXTRAIR}(${tela.sobreposta ? 'document.body' : 'window.__r5.cont'}, ${clip.x}, ${clip.y})`);
  writeFileSync(join(pastaJson, `${nome}.layout.json`), JSON.stringify({
    tela: nome,
    titulo: `${celular ? 'Celular' : 'Computador'} · ${tela.titulo}`,
    versao_referencia: 4,
    aprovacao: 'proposta da rodada 5 (23/12/2026); passa a valer quando o dono aprovar (specs/plano_rodada5.md § 13)',
    grupo: tela.grupo,
    roteiro: 'specs/telas/rodada5/ROTEIRO.md',
    moldura: tela.sobreposta
      ? `janela inteira do navegador (${clip.width} × ${clip.height}), com a barra do shell, porque a tela tem sobreposição (modal ou janela)`
      : `área da app dentro do shell (o contêiner da app), ${clip.width} px de largura (viewport ${largura}), a partir do topo da área da app; sem a barra do shell`,
    viewport: { largura: clip.width, altura_conteudo: clip.height },
    unidade: 'px relativos ao canto superior esquerdo da área capturada',
    mockup: `specs/telas/rodada5/telas/${tela.arquivo ?? ''}`.replace(/\/$/, ''),
    imagem: `specs/layout/png/${nome}.png`,
    primitivos: 'a tela foi montada com os primitivos urbi-* reais do shell (campo primitivo em cada nó); as medidas são as do primitivo, não uma imitação',
    tema: TEMA === 'nenhum' ? `tema da plataforma (urbiverso ${tema.esquema})` : `tema de app proposto "${TEMA}" (specs/telas/rodada5/temas/${TEMA}.css), esquema ${tema.esquema}`,
    shell: 'homologação (pinguim)',
    fontes_carregadas: TEMA === 'nenhum' ? [] : ['Hanken Grotesk'],
    nos,
  }, null, 1));
  return `${nome}: ${clip.width} × ${clip.height}, ${nos.length} nós`;
}

const modos = MODO === 'ambos' ? ['computador', 'celular'] : [MODO];
const resumo = [];
for (const modo of modos) {
  const { ctx, page, tema } = await abrir(modo === 'celular' ? 390 : 1440, modo === 'celular' ? 844 : 900, ESQUEMA);
  const todas = await page.evaluate(() => window.__r5.lista());
  const pedidas = FILTRO ? FILTRO.split(',') : null;
  for (const tela of todas) {
    if (pedidas && !pedidas.includes(tela.id)) continue;
    if (tela.modos && !tela.modos.includes(modo)) continue;
    try { resumo.push(await capturar(page, tela, modo, tema)); } catch (e) { resumo.push(`R5-${tela.id} (${modo}): FALHOU ${String(e.message).slice(0, 200)}`); }
  }
  await ctx.close();
}
await browser.close();
console.log(resumo.join('\n'));
