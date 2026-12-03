// Captura de referência visual de um produto de mercado, NA SUA CONTA, no seu computador.
// Para cada tela listada em telas.json: screenshot no computador (1440 x 900) e no celular (390 x 844),
// texto visível, e inventário de títulos, botões, abas, campos, colunas de tabela e links.
// Não toca em nada do app do corretor. Só lê o produto de referência, com a sessão que VOCÊ abriu.
//
// Preparo (uma vez, numa pasta qualquer fora do repositório, ou na raiz dele):
//   npm i playwright && npx playwright install chromium     (ou use CANAL=chrome para o Chrome instalado)
//
// 1) Primeiro uso: abre o navegador para você entrar na conta (a sessão fica no perfil, na sua máquina):
//      node specs/referencias/scripts/capturar-referencia.mjs verta specs/referencias/verta/telas.json specs/referencias/verta --login
// 2) Capturas (sem --login), quantas vezes quiser:
//      node specs/referencias/scripts/capturar-referencia.mjs verta specs/referencias/verta/telas.json specs/referencias/verta
//
// Variáveis opcionais: PERFIL (pasta do perfil; padrão ~/perfis-mapeamento/<produto>), CANAL=chrome,
// HEADLESS=1, SO_LEITURA=1 (bloqueia POST/PUT/PATCH/DELETE; pode quebrar apps que leem por POST),
// PERMITIR_PERIGO=1 (libera clicar em rótulos como Salvar ou Excluir; não use).
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { homedir } from 'node:os';
import readline from 'node:readline/promises';

const args = process.argv.slice(2);
const login = args.includes('--login');
const [produto, arquivo, saida] = args.filter((a) => !a.startsWith('--'));
if (!produto || !arquivo || !saida) { console.error('uso: capturar-referencia.mjs <produto> <telas.json> <pasta de saída> [--login]'); process.exit(2); }

const cfg = JSON.parse(readFileSync(arquivo, 'utf8'));
const PERFIL = process.env.PERFIL ?? join(homedir(), 'perfis-mapeamento', produto);
const PERIGO = /excluir|apagar|remover|deletar|cancelar (plano|assinatura)|assinar|pagar|comprar|enviar|publicar|salvar|confirmar|desconectar|sair|convidar/i;
const VIEWPORTS = { desktop: { width: 1440, height: 900 }, celular: { width: 390, height: 844 } };
const slug = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);

mkdirSync(join(saida, 'png'), { recursive: true });
mkdirSync(join(saida, 'dados'), { recursive: true });

const ctx = await chromium.launchPersistentContext(PERFIL, {
  headless: process.env.HEADLESS === '1',
  channel: process.env.CANAL || undefined,
  viewport: VIEWPORTS.desktop,
  deviceScaleFactor: 2,
});
const page = ctx.pages()[0] ?? (await ctx.newPage());

if (login) {
  await page.goto(cfg.base);
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  await rl.question('Entre na conta na janela aberta (inclusive 2FA). Quando ver o app logado, aperte Enter aqui... ');
  rl.close();
  await ctx.close();
  console.log('Sessão guardada em', PERFIL);
  process.exit(0);
}

if (process.env.SO_LEITURA === '1') {
  await ctx.route('**/*', (r) => (['GET', 'HEAD', 'OPTIONS'].includes(r.request().method()) ? r.continue() : r.abort()));
}

// Troca e-mail, telefone e CPF por máscara ANTES de fotografar, para o print poder ir ao repositório.
const MASCARAR = () => {
  const re = [[/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, '***@***'], [/\(?\d{2}\)?\s?9?\d{4}[-\s]?\d{4}/g, '(**) *****-****'], [/\d{3}\.?\d{3}\.?\d{3}-?\d{2}/g, '***.***.***-**']];
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n = w.nextNode(); n; n = w.nextNode()) for (const [r, t] of re) n.textContent = n.textContent.replace(r, t);
};

const INVENTARIO = () => {
  const vis = (e) => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width > 4 && r.height > 4 && s.visibility !== 'hidden' && s.display !== 'none'; };
  const txt = (e) => (e.getAttribute('aria-label') || e.innerText || e.value || e.getAttribute('title') || '').trim().replace(/\s+/g, ' ').slice(0, 120);
  const uniq = (a) => [...new Set(a.filter(Boolean))];
  const q = (s) => [...document.querySelectorAll(s)].filter(vis);
  return {
    titulo: document.title,
    url: location.href,
    cabecalhos: uniq(q('h1,h2,h3,h4').map(txt)),
    botoes: uniq(q('button,[role=button],a.btn,[class*=button]').map(txt)),
    abas: uniq(q('[role=tab],[class*=tab]').map(txt)),
    menu: uniq(q('nav a,nav button,aside a,[role=menuitem]').map(txt)),
    campos: q('input,textarea,select').map((e) => ({ tipo: e.type || e.tagName.toLowerCase(), rotulo: e.getAttribute('aria-label') || (e.labels?.[0]?.innerText ?? '').trim(), placeholder: e.placeholder || '' })),
    colunas: uniq(q('th,[role=columnheader]').map(txt)),
    links: uniq(q('a[href]').map((e) => `${txt(e)} -> ${e.getAttribute('href')}`)).slice(0, 80),
    texto: document.body.innerText.slice(0, 20000),
  };
};

const indice = [];
for (const t of cfg.telas) {
  for (const [vp, tam] of Object.entries(VIEWPORTS)) {
    await page.setViewportSize(tam);
    try {
      await page.goto(new URL(t.caminho, cfg.base).href, { waitUntil: 'domcontentloaded' });
      await page.waitForLoadState('networkidle', { timeout: 8000 }).catch(() => {});
      await page.waitForTimeout(t.esperar ?? 1500);
      await page.evaluate(MASCARAR);
      await page.screenshot({ path: join(saida, 'png', `${t.id}-${slug(t.nome)}-${vp}.png`), fullPage: true });
      if (vp === 'desktop') {
        const inv = await page.evaluate(INVENTARIO);
        writeFileSync(join(saida, 'dados', `${t.id}-${slug(t.nome)}.json`), JSON.stringify({ ...t, ...inv }, null, 2));
        indice.push(`| ${t.id} | ${t.nome} | ${t.caminho} | ${inv.botoes.length} | ${inv.abas.length} | ${inv.campos.length} |`);
      }
      for (const rotulo of t.clicar ?? []) {
        if (PERIGO.test(rotulo) && process.env.PERMITIR_PERIGO !== '1') { console.warn(`  pulei "${rotulo}" (rótulo de ação que altera dados)`); continue; }
        await page.getByText(rotulo, { exact: false }).first().click({ timeout: 4000 }).catch(() => console.warn(`  não achei "${rotulo}" em ${t.id}`));
        await page.waitForTimeout(800);
        await page.evaluate(MASCARAR);
        await page.screenshot({ path: join(saida, 'png', `${t.id}-${slug(t.nome)}--${slug(rotulo)}-${vp}.png`) });
        await page.keyboard.press('Escape').catch(() => {});
      }
      console.log(`ok  ${t.id} ${vp}`);
    } catch (e) { console.warn(`ERRO ${t.id} ${vp}: ${e.message.split('\n')[0]}`); }
  }
}
writeFileSync(join(saida, 'dados', 'indice.md'), `| id | tela | caminho | botões | abas | campos |\n|---|---|---|---|---|---|\n${indice.join('\n')}\n`);
await ctx.close();
