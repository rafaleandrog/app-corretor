// Rodada 5 — monta cada tela do mockup com os primitivos `urbi-*` DE VERDADE, dentro do shell de uma instância,
// no tema e no esquema que a PLATAFORMA entrega, e captura a imagem e as medidas.
//
// Por que assim: a app não traz a biblioteca de UI (ela é do shell, `--external:@urbiverso/ui`), então o único
// lugar onde um `urbi-card` tem a forma real é uma instância. O script abre a tela da app na instância, troca o
// conteúdo do contêiner da app (`.app-container`) pelo template da tela e fotografa. É SÓ LEITURA: nenhuma rota
// de escrita é chamada e nada é gravado na instância.
//
// Como entra sem senha: o mesmo recurso de `apps/portal_corretor/scripts/conferencia-visual/capturar.mjs`
// (token de URBIVERSO_INSTANCIAS em todas as chamadas, e a rota de identidade respondida pelo próprio script).
//
// Cor, fonte e cantos: o app NÃO tem tema próprio (decisão do dono, 23/12/2026, D-173). As telas usam só os
// tokens da plataforma, e o script só escolhe QUAL tema nativo e QUAL esquema o shell aplica, pelos atributos
// `data-theme` e `data-esquema` do `<html>` (ui.md § Temas). Nenhuma cor é escrita aqui.
//
// Uso (na raiz do repositório, com URBIVERSO_INSTANCIAS no ambiente):
//   node specs/telas/rodada5/montar.mjs [--telas Inicio,Cliente] [--tema urbiverso|sepia|cyberpunk|filhos]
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
const TEMA = arg('tema', 'urbiverso'); // um tema nativo da plataforma; o padrão dela é o `urbiverso`
const ESQUEMA = arg('esquema', 'escuro');
const MODO = arg('modo', 'ambos');
const FILTRO = arg('telas', '');
const REFERENCIAS = arg('referencias', false) === true;
const SAIDA = resolve(arg('saida', join(AQUI, 'saida')));
const inst = JSON.parse(process.env.URBIVERSO_INSTANCIAS ?? '[]').find((x) => x.nome === arg('instancia', 'pinguim'));
if (!inst) { console.error('instância não encontrada em URBIVERSO_INSTANCIAS'); process.exit(2); }
mkdirSync(SAIDA, { recursive: true });

// ---------- o tema: só os nativos da plataforma ----------
const TEMAS_NATIVOS = { urbiverso: ['escuro', 'claro'], sepia: ['claro'], cyberpunk: ['escuro'], filhos: ['claro'] };
if (!TEMAS_NATIVOS[TEMA]) { console.error('tema desconhecido: use urbiverso, sepia, cyberpunk ou filhos'); process.exit(2); }
/** O esquema efetivo: o pedido, se o tema o tem; senão, o único que o tema tem (ui.md § Temas). */
const esquemaEfetivo = (pedido) => (TEMAS_NATIVOS[TEMA].includes(pedido) ? pedido : TEMAS_NATIVOS[TEMA][0]);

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
  const tema = { nome: TEMA, esquema: esquemaEfetivo(esquemaDaPessoa) };
  await page.evaluate(async ({ pacote, tema }) => {
    document.documentElement.setAttribute('data-theme', tema.nome);
    document.documentElement.setAttribute('data-esquema', tema.esquema);
    (0, eval)(pacote);
    const achar = (raiz, sel) => { const d = raiz.querySelector(sel); if (d) return d; for (const e of raiz.querySelectorAll('*')) if (e.shadowRoot) { const r = achar(e.shadowRoot, sel); if (r) return r; } return null; };
    window.__r5.cont = achar(document, '.app-container');
  }, { pacote, tema });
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
    aprovacao: 'aprovada pelo dono na conversa de 23/12/2026 (estrutura e medidas); passa a valer como referência com o merge do PR #444',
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
    tema: `tema nativo da plataforma "${tema.nome}", esquema ${tema.esquema}; o app não tem tema próprio, e a cor não é normativa (segue o tema e o esquema de cada pessoa)`,
    shell: 'homologação (pinguim)',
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
