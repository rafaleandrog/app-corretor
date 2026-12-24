// Conferência visual (specs/layout/README.md § 6), passo 1: captura as telas da app NA INSTÂNCIA,
// nos viewports do contrato (1440 de largura no computador; 390 × 844 no celular), e extrai as
// caixas e estilos dos elementos pelo DOM (atravessando shadow roots), no mesmo formato dos
// `specs/layout/<tela>.layout.json`.
//
// Como entra sem senha: a tela do shell só reconhece sessão por cookie, mas a API aceita o token
// Bearer. O script injeta o token em todas as chamadas e responde ele mesmo à única rota que exige
// cookie (`/api/shell/auth/eu-sistema`) com o corpo da rota equivalente que aceita token
// (`/api/shell/auth/identidade`). O script não grava por conta própria, mas abrir telas pode gravar (ver abaixo):
// use uma conta de demonstração já preparada.
//
// Uso (na raiz do repositório, com URBIVERSO_INSTANCIAS no ambiente):
//   node apps/portal_corretor/scripts/conferencia-visual/capturar.mjs <nome da instância> <pasta de saída> [P01,M4,...]
//        [--tema urbiverso|sepia|cyberpunk|filhos] [--esquema escuro|claro] [--frontend [arquivo]]
// --tema e --esquema só trocam `data-theme` e `data-esquema` do <html> antes da captura (como o
// specs/telas/rodada5/montar.mjs); sem eles, vale o que a plataforma aplicar. Tema de um esquema só leva o dele.
// --frontend serve o `frontend/index.js` COMPILADO DESTA BRANCH (rode `pnpm build` antes; ou o arquivo dado) no lugar
// do instalado, só dentro deste navegador, por interceptação do Playwright. Nada é instalado. Com a opção, toda chamada
// do navegador à `/api/` que não seja GET ou HEAD é barrada, e service workers ficam bloqueados (o pedido deles não
// passa pela interceptação). GET não é barrado, e há leitura que grava: `/funil/etapas` cria as etapas e abordagens
// padrão da conta que não as tem, `/negocios/:id/documentos` cria a lista de documentos do negócio ainda sem ela, e
// uma tela pode consultar a IA por GET (a mensagem sugerida). As rotas continuam sendo as da versão instalada.
// Rodada 5: as telas `R5-*` (contrato v4, § 8) só entram quando o filtro as pede (`R5`, `R5-Clientes`, `R5-Inicio=`
// com `=` no fim para o nome exato). Saem com o nome da referência, `R5-Clientes-computador.png` (1440 de largura) e
// `R5-Clientes.png` (390), e a área é a da app inteira, com o cabeçalho. A maioria sai nos dois tamanhos; as marcadas
// com `so:` saem num só, e as de endereço `null` (os `Estado-*`) ou sem dado de apoio na conta são puladas.
//   CONTA=<id da conta demo> node …/capturar.mjs pinguim /tmp/saida R5-Inicio=,R5-Clientes=,R5-Ajustes= --frontend
// Contrato v2 (specs/layout/README.md): no computador, a imagem e as medidas são só da ÁREA DA APP (a moldura
// de três colunas dentro da página do shell, 1289 px em viewport de 1440), com x e y a partir do canto dela.
// Playwright: usa o pré-instalado do ambiente (require.resolve), sem instalar nada.
import { createRequire } from 'node:module';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { chromium } = await import(require.resolve('playwright').replace(/index\.js$/, 'index.mjs'));

const USO = 'uso: capturar.mjs <instância> <pasta de saída> [telas separadas por vírgula] [--tema urbiverso|sepia|cyberpunk|filhos] [--esquema escuro|claro] [--frontend [arquivo]]';
// Os temas nativos e os esquemas que cada um tem (ui.md § Temas).
const TEMAS_NATIVOS = { urbiverso: ['escuro', 'claro'], sepia: ['claro'], cyberpunk: ['escuro'], filhos: ['claro'] };
const argumentos = process.argv.slice(2);
const opcao = (chave, validos) => {
  const i = argumentos.indexOf(`--${chave}`);
  if (i < 0) return null;
  const [, valor] = argumentos.splice(i, 2);
  if (!validos.includes(valor)) { console.error(`--${chave} inválido: ${valor ?? '(vazio)'}\n${USO}`); process.exit(2); }
  return valor;
};
const TEMA = opcao('tema', Object.keys(TEMAS_NATIVOS));
const pedido = opcao('esquema', ['escuro', 'claro']);
// Esquema efetivo: o pedido, se o tema o tem; senão, o único que o tema tem.
const ESQUEMA = TEMA && !(pedido && TEMAS_NATIVOS[TEMA].includes(pedido)) ? (TEMAS_NATIVOS[TEMA].length === 1 ? TEMAS_NATIVOS[TEMA][0] : pedido) : pedido;
// `--frontend` sozinho (ou seguido de outra opção) usa o compilado da app; com um arquivo `.js`, esse arquivo.
let FRONTEND = null;
const iFrontend = argumentos.indexOf('--frontend');
if (iFrontend >= 0) {
  const arquivo = argumentos[iFrontend + 1]?.endsWith('.js') ? argumentos[iFrontend + 1] : null;
  argumentos.splice(iFrontend, arquivo ? 2 : 1);
  const caminho = arquivo ? resolve(arquivo) : fileURLToPath(new URL('../../frontend/index.js', import.meta.url));
  if (!existsSync(caminho)) { console.error(`--frontend: ${caminho} não existe; rode \`pnpm build\` na pasta da app antes`); process.exit(2); }
  FRONTEND = readFileSync(caminho, 'utf8');
}
const [nome, saida, filtro] = argumentos;
if (!nome || !saida) { console.error(USO); process.exit(2); }
const inst = JSON.parse(process.env.URBIVERSO_INSTANCIAS ?? '[]').find((x) => x.nome === nome);
if (!inst) { console.error(`instância "${nome}" não está em URBIVERSO_INSTANCIAS`); process.exit(2); }
// CONTA=<id> escolhe a conta de trabalho para quem atende várias (X-Conta nas chamadas e a escolha da tela).
const CONTA = process.env.CONTA ? Number(process.env.CONTA) : null;
const H = { Authorization: `Bearer ${inst.token}`, ...(CONTA ? { 'X-Conta': String(CONTA) } : {}) };
mkdirSync(saida, { recursive: true });

// Dados de apoio, só leitura: um cliente com link do portal ativo e um imóvel da carteira.
async function apoio(ctx) {
  const api = async (p) => (await ctx.request.get(inst.url + '/api/portal_corretor' + p)).json();
  const contatos = (await api('/contatos?por_pagina=50')).dados ?? [];
  let cliente = contatos[0]?.id ?? null, portal = null;
  for (const c of contatos) {
    const r = await api(`/contatos/${c.id}/portal`);
    if (r?.ativo && r.link) { cliente = c.id; portal = r.link; break; }
  }
  const imovel = (await api('/imoveis?por_pagina=1')).dados?.[0]?.id ?? null;
  const pagina = (await api('/pagina')).pagina?.endereco ?? null;
  // CONVERSA=<id> escolhe a conversa da P02; sem ela, a mais recente.
  const conversa = process.env.CONVERSA ? Number(process.env.CONVERSA) : ((await api('/conversas').catch(() => ({ dados: [] }))).dados?.[0]?.id ?? null);
  const primeiro = async (p) => (await api(p).catch(() => ({ dados: [] }))).dados?.[0]?.id ?? null;
  const r5 = filtro?.includes('R5') ? { negociacao: await primeiro('/negociacoes'), peca: await primeiro('/estudio/pecas') } : {};
  return { cliente, portal, imovel, pagina, conversa, ...r5 };
}

const EXTRAIR = `(() => {
  const LAND = new Set(['NAV','MAIN','SECTION','ASIDE','HEADER','H1','H2','H3','BUTTON','INPUT','TEXTAREA','SELECT']);
  const nos = []; let id = 0;
  const visitar = (el, parent) => {
    if (!(el instanceof Element)) return;
    const tag = el.tagName, r = el.getBoundingClientRect(), cs = getComputedStyle(el);
    const vis = r.width >= 8 && r.height >= 8 && cs.visibility !== 'hidden' && cs.display !== 'none';
    let meu = parent;
    if (vis) {
      const texto = [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent.trim()).join(' ').trim();
      const label = el.getAttribute('aria-label') || el.getAttribute('titulo') || el.getAttribute('label') || '';
      if (tag.includes('-') || LAND.has(tag) || texto || label) {
        meu = ++id;
        nos.push({ id: meu, parent, tag: tag.toLowerCase(), label, text: texto.slice(0, 60),
          box: { x: Math.round(r.x + scrollX), y: Math.round(r.y + scrollY), w: Math.round(r.width), h: Math.round(r.height) },
          style: { display: cs.display, direction: cs.flexDirection, gap: cs.gap, padding: cs.padding, radius: cs.borderRadius, font: cs.fontSize + '/' + cs.fontWeight, bg: cs.backgroundColor } });
      }
    }
    if (el.shadowRoot) for (const c of el.shadowRoot.children) visitar(c, meu);
    for (const c of el.children) visitar(c, meu);
  };
  visitar(document.body, 0);
  return nos;
})()`;

// Conferências que a imagem não mostra: o que passa da borda (fora de rolagem própria) e quantos títulos a tela tem.
const MEDIR = `(() => { ${'ACHAR'}
  const app = achar(document) ?? document.body; const fora = []; let titulos = 0;
  const andar = (n, rola) => { for (const x of n.children ?? []) {
    const cs = getComputedStyle(x); if (cs.display === 'none') continue;
    const r = x.getBoundingClientRect();
    if (x.localName === 'urbi-titulo' || x.localName === 'h1') titulos++;
    if (!rola && r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && (r.right > innerWidth + 1 || r.left < -1)) fora.push(x.localName + ' ' + Math.round(r.left) + '..' + Math.round(r.right));
    const dentro = rola || ['auto', 'scroll', 'hidden', 'clip'].includes(cs.overflowX);
    if (x.shadowRoot) andar(x.shadowRoot, dentro); andar(x, dentro); } };
  andar(app, false);
  return { fora: fora.slice(0, 4), passa: document.documentElement.scrollWidth > innerWidth + 1, titulos };
})()`;

// TROCAR='{"Nome Real":"Nome de Exemplo"}' troca o texto na tela antes da captura, só no navegador: imagem que vai
// para o repositório não leva nome de pessoa real que a conta de demonstração mostre.
const TROCAR = Object.entries(JSON.parse(process.env.TROCAR ?? '{}'));
const APLICAR_TROCAS = `(pares) => {
  const t = (s) => pares.reduce((v, [de, para]) => v.split(de).join(para), s);
  const andar = (n) => { for (const x of n.childNodes) {
    if (x.nodeType === 3) { const v = t(x.textContent); if (v !== x.textContent) x.textContent = v; continue; }
    if (x.nodeType !== 1 || x.localName === 'style' || x.localName === 'script') continue;
    if (['input', 'textarea'].includes(x.localName) && x.value) x.value = t(x.value);
    for (const a of ['titulo', 'label', 'nome', 'subtitulo', 'aria-label', 'placeholder']) if (x.hasAttribute(a)) x.setAttribute(a, t(x.getAttribute(a)));
    if (x.shadowRoot) andar(x.shadowRoot); andar(x); } };
  andar(document.body);
}`;

const LEITURA = (metodo) => ['GET', 'HEAD'].includes(String(metodo).toUpperCase());
/** O `ctx` que o SIMULAR recebe com --frontend. As rotas dele rodam antes da trava de escrita (no Playwright, a última
 * registrada roda primeiro), então `continue` vira `fallback`, que passa pela trava, e `fetch`, que sai direto para a
 * instância, só lê. `fulfill` fica como está: o simulador responde o que quiser, leitura ou escrita. */
function simuladorSemEscrita(ctx) {
  const protegida = (route) => new Proxy(route, { get(alvo, chave) {
    if (chave === 'continue') return (mudancas) => alvo.fallback(mudancas);
    if (chave === 'fetch') return async (mudancas) => {
      const metodo = mudancas?.method ?? alvo.request().method();
      if (!LEITURA(metodo)) throw new Error(`SIMULAR: fetch de ${metodo} barrado pelo --frontend`);
      return alvo.fetch(mudancas);
    };
    const v = Reflect.get(alvo, chave);
    return typeof v === 'function' ? v.bind(alvo) : v;
  } });
  return new Proxy(ctx, { get(alvo, chave) {
    if (chave === 'route') return (url, tratar, opcoes) => alvo.route(url, (route, pedido) => tratar(protegida(route), pedido), opcoes);
    const v = Reflect.get(alvo, chave);
    return typeof v === 'function' ? v.bind(alvo) : v;
  } });
}
/** Tira a chave de link (`wh_…`) do que vai para o resumo e para o .app.json. Aplicar ANTES de cortar o texto. */
const mascarar = (texto) => String(texto).replace(/wh_[A-Za-z0-9_-]+/g, '<chave>');

const browser = await chromium.launch();
/** Quantas vezes o compilado da branch entrou no lugar do instalado: zero quer dizer que a captura é da versão instalada. */
let servidos = 0;
async function contexto(vp) {
  const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 1, extraHTTPHeaders: H, ...(vp.width < 500 ? { isMobile: true, hasTouch: true } : {}), ...(FRONTEND ? { serviceWorkers: 'block' } : {}) });
  const id = await (await ctx.request.get(inst.url + '/api/shell/auth/identidade')).json();
  const eu = { ...id, email: 'conferencia@exemplo.invalid', origem: 'local', tem_senha: true, email_verificado_em: new Date().toISOString() };
  delete eu.credencial;
  await ctx.route(/\/api\/shell\/auth\/(eu-sistema|eu)$/, (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(eu) }));
  await ctx.route(/fonts\.googleapis\.com|fonts\.gstatic\.com/, (r) => r.abort()); // a fonte do tema vem de fora; sem rede, cai na fonte do sistema
  if (FRONTEND) {
    await ctx.route(/\/api\//, (r) => (LEITURA(r.request().method()) ? r.fallback() : r.abort()));
    await ctx.route(/\/apps\/portal_corretor\/frontend\/index\.js(\?|$)/, (r) => {
      servidos++;
      return r.fulfill({ status: 200, contentType: 'text/javascript; charset=utf-8', body: FRONTEND });
    });
  }
  // SIMULAR=<arquivo.mjs> exporta `(ctx) => …` com rotas próprias (`ctx.route`), para o estado que a conta demo não
  // alcança. Só no navegador da captura; o que sair assim é dito no README da pasta. Com --frontend, use só o
  // `ctx.route`: `ctx.request` e `page.route` não passam pela trava de escrita.
  if (process.env.SIMULAR) await (await import(resolve(process.env.SIMULAR))).default(FRONTEND ? simuladorSemEscrita(ctx) : ctx);
  if (CONTA) await ctx.addInitScript((c) => { try { localStorage.setItem('portal_corretor:conta', String(c)); } catch {} }, CONTA);
  return ctx;
}
const ctx0 = await contexto({ width: 1440, height: 1000 });
const a = await apoio(ctx0);
await ctx0.close();

const TELAS = [
  ['P01-Hoje', 'desk', '/portal_corretor/'],
  ['P02-Conversas', 'desk', a.conversa && `/portal_corretor/conversas?item=${a.conversa}`],
  ['P03-Funil', 'desk', '/portal_corretor/clientes?visao=funil'],
  ['P04-Cliente', 'desk', a.cliente && `/portal_corretor/clientes?item=${a.cliente}`],
  ['P05-Assistente', 'desk', '/portal_corretor/assistente'],
  ['P06-Imoveis', 'desk', a.imovel && `/portal_corretor/imoveis?item=${a.imovel}`],
  ['P07-Novo-imovel', 'desk', '/portal_corretor/imoveis/novo'],
  ['P08-Estudio', 'desk', '/portal_corretor/estudio'],
  ['P09-Pagina', 'desk', '/portal_corretor/pagina'],
  ['P10-Numeros', 'desk', '/portal_corretor/numeros?relatorio=funil'],
  ['P12-Conexoes', 'desk', '/portal_corretor/ajustes/conexoes'],
  ['P13-Conta', 'desk', '/portal_corretor/ajustes/conta'],
  ['P14-Importar', 'desk', '/portal_corretor/clientes/importar'],
  ['P15-Negociacoes', 'desk', '/portal_corretor/clientes?visao=negociacoes'],
  ['P17-Negociador', 'desk', '/portal_corretor/ajustes/negociador'],
  ['P21b-Ajustes-Funil', 'desk', '/portal_corretor/ajustes/funil'],
  ['M1-Hoje', 'cel', '/portal_corretor/'],
  ['M3-Novo-imovel', 'cel', '/portal_corretor/imoveis/novo'],
  ['M4-Portal', 'cel', a.portal],
  ['M5-Portal-imoveis', 'cel', a.portal, 'aba-imoveis'],
  ['M6-Pagina-publica', 'cel', a.pagina && `/portal_corretor/p?c=${a.pagina}`],
  ['M8-Aprovar-negociacao', 'cel', '/portal_corretor/clientes?visao=negociacoes'],
];

// Rodada 5 (§ 8.1): nome da referência, endereço e, na janela, o gesto que a abre. Endereço que ainda não existe (a
// tela é de outra issue) abre o equivalente de hoje: a captura mostra o que falta. `so`: referência de um tamanho só.
const c = a.cliente, im = a.imovel;
const R5 = [
  ['Inicio', '/'], ['Inicio-tarefas', '/?aba=tarefas'], ['Inicio-conversao', '/?aba=conversao'], ['Inicio-primeiro-uso', '/'],
  ['Para-voce', '/para-voce'], ['Para-voce-decisao', '/para-voce', { so: 'cel' }], ['Para-voce-feito', '/para-voce'],
  ['Clientes', '/clientes'], ['Clientes-funil', '/clientes?visao=funil'], ['Clientes-negociacoes', '/clientes?visao=negociacoes'],
  ['Importar', '/clientes/importar'], ['Negocio', a.negociacao && `/clientes?visao=negociacoes&item=${a.negociacao}`],
  ['Cliente', c && `/clientes?item=${c}`],
  ...['atividade', 'conversa', 'dados', 'imoveis', 'negocio'].map((s) => [`Cliente-${s}`, c && `/clientes?item=${c}&secao=${s}`]),
  ['Imoveis', '/imoveis'], ['Imovel', im && `/imoveis?item=${im}`],
  ...['arquivos', 'interessados', 'reservado'].map((s) => [`Imovel-${s}`, im && `/imoveis?item=${im}&secao=${s}`]),
  ['Novo-imovel', '/imoveis/novo'],
  ['Estudio', '/estudio'], ['Estudio-peca', a.peca && `/estudio?item=${a.peca}`, { so: 'cel' }], ['Nova-peca', '/estudio?criar=post'],
  ...['conteudo', 'aparencia', 'endereco', 'numeros'].map((s) => [`Pagina-${s}`, `/pagina?aba=${s}`]),
  ['Ajustes', '/ajustes'], ['Ajustes-perfil', '/ajustes?aba=conta', { so: 'cel' }],
  ...['agentes', 'avisos', 'equipe', 'funil', 'instagram', 'negociador', 'privacidade', 'whatsapp'].map((s) => [`Ajustes-${s}`, `/ajustes?aba=${s}`]),
  ['Ajustes-horario', '/ajustes?aba=atendimento'],
  ['Ajustes-agente', '/ajustes?aba=agentes&agente=mensageiro'], ['Ajustes-agente-o-que-faz', '/ajustes?aba=agentes&agente=atendente_site'],
  ['Ajustes-agente-historico', '/ajustes?aba=agentes&agente=atendente_site&secao=historico'],
  ['Ajustes-funil-venda', '/ajustes?aba=funil&secao=venda'], ['Ajustes-funil-abordagens', '/ajustes?aba=funil&secao=abordagens'],
  ...['estilo', 'instrucoes', 'testar'].map((s) => [`Ajustes-negociador-${s}`, `/ajustes?aba=negociador&secao=${s}`]),
  ['Conversas', '/conversas'],
  // Janelas: a referência é a janela inteira do navegador, com a barra do shell.
  ['Assistente', '/', { janela: ['Abrir o Assistente'] }], ['Assistente-vazio', '/', { janela: ['Abrir o Assistente'] }], ['Buscar', '/', { janela: ['Buscar'] }],
  ['Criar', '/', { janela: ['Criar'] }], ['Novo-cliente', '/clientes?criar=cliente', { janela: [] }],
  ['Nova-tarefa', '/', { janela: ['Criar', 'Nova tarefa'] }], ['Nova-visita', '/', { janela: ['Criar', 'Nova visita'] }],
  // Estados: dependem da conta (vazia, com a API lenta ou fora); a issue da tela força o dela.
  ['Estado-carregando', null], ['Estado-erro', null], ['Estado-vazio', null],
];
for (const [ref, sub, op = {}] of R5) {
  for (const modo of ['desk', 'cel']) {
    if (op.so && op.so !== modo) continue;
    TELAS.push([`R5-${ref}${modo === 'desk' ? '-computador' : ''}`, modo, sub && `/portal_corretor${sub}`, { r5: ref, janela: op.janela }]);
  }
}
/** `R5-Clientes=` é o nome exato (nos dois tamanhos); sem o `=`, o começo do nome. As R5 só entram quando pedidas. */
const pedida = (tela, extra, q) => (q.endsWith('=') ? [tela, `R5-${extra?.r5}`].includes(q.slice(0, -1)) : tela.startsWith(q));
/** Clica no botão ou no item de menu com este nome, em qualquer shadow root da app. */
const CLICAR = `(nome) => {
  const alvos = [];
  const andar = (n) => { for (const e of n.children ?? []) { if (['urbi-botao', 'urbi-dropdown-item'].includes(e.localName)) alvos.push(e); if (e.shadowRoot) andar(e.shadowRoot); andar(e); } };
  andar(document.body);
  const alvo = alvos.find((e) => (e.getAttribute('ariaLabel') ?? '') === nome || e.textContent.trim() === nome);
  if (!alvo) return false;
  (alvo.shadowRoot?.querySelector('button, [role="menuitem"], a') ?? alvo).click();
  return true;
}`;
const querTela = filtro ? new Set(filtro.split(',').map((s) => s.trim())) : null;
// O contêiner da app no shell (`.app-container`), atravessando shadow roots.
const ACHAR_APP = `const achar = (n) => { const e = n.querySelector('.app-container'); if (e) return e; for (const x of n.querySelectorAll('*')) { const r = x.shadowRoot && achar(x.shadowRoot); if (r) return r; } return null; };`;
const AREA_APP = `(() => { ${ACHAR_APP} const e = achar(document); if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; })()`;
// Quanto a janela precisa ter para nada rolar por dentro: a maior rolagem de cada elemento da app, somada à altura de agora.
const ALTURA_APP = `(() => { ${ACHAR_APP} const e = achar(document); if (!e) return 0; let falta = 0;
  const andar = (n) => { for (const x of n.children ?? []) { const o = getComputedStyle(x).overflowY; if (o === 'auto' || o === 'scroll') falta = Math.max(falta, x.scrollHeight - x.clientHeight); if (x.shadowRoot) andar(x.shadowRoot); andar(x); } };
  andar(e); if (e.scrollHeight > e.clientHeight) falta = Math.max(falta, e.scrollHeight - e.clientHeight); return Math.min(4000, innerHeight + falta); })()`;
const resumo = [];
for (const [tela, modo, caminho, extra] of TELAS) {
  if (querTela ? ![...querTela].some((q) => pedida(tela, extra, q)) : extra?.r5) continue;
  if (!caminho) { resumo.push(`${tela}: pulada (sem dado de apoio na conta)`); continue; }
  // Computador: viewport alto o bastante para a área da app mostrar o conteúdo das colunas sem rolar (a referência v2 é a
  // área inteira, até 1285 px em P02); o que importa é a largura de 1440.
  const vp = modo === 'desk' ? { width: 1440, height: extra?.janela ? 900 : 1420 } : { width: 390, height: 844 };
  const ctx = await contexto(vp);
  const page = await ctx.newPage();
  const erros = [];
  page.on('response', (r) => { if (r.url().includes('/api/') && r.status() >= 400) erros.push(`${r.status()} ${mascarar(r.url().replace(inst.url, '')).slice(0, 90)}`); });
  page.on('pageerror', (e) => erros.push('JS: ' + mascarar(e.message).slice(0, 120)));
  // Recurso barrado (fonte de fora, escrita barrada pelo --frontend) não é erro da tela.
  page.on('console', (m) => { if (m.type() === 'error' && !m.text().startsWith('Failed to load resource')) erros.push('console: ' + mascarar(m.text()).slice(0, 120)); });
  try {
    await page.goto(caminho.startsWith('http') ? caminho : inst.url + caminho, { waitUntil: 'networkidle', timeout: 60000 });
    await page.waitForTimeout(2500);
    if (TEMA || ESQUEMA) {
      await page.evaluate(({ tema, esquema }) => {
        if (tema) document.documentElement.setAttribute('data-theme', tema);
        if (esquema) document.documentElement.setAttribute('data-esquema', esquema);
      }, { tema: TEMA, esquema: ESQUEMA });
      await page.waitForTimeout(500);
    }
    if (extra === 'aba-imoveis') {
      const aba = page.getByRole('tab', { name: /Im[óo]veis/ }).or(page.getByText(/^Im[óo]veis/)).first();
      if (await aba.count()) { await aba.click(); await page.waitForTimeout(1500); } else erros.push('aba Imóveis não encontrada');
    }
    for (const nome of extra?.janela ?? []) {
      if (!(await page.evaluate(`(${CLICAR})(${JSON.stringify(nome)})`))) erros.push(`botão ${nome} não encontrado`);
      await page.waitForTimeout(700);
    }
    // Rodada 5: a área da app inteira (o contêiner do shell), com o cabeçalho, na altura do conteúdo dela; a janela é a tela toda.
    if (extra?.r5 && !extra.janela) {
      const alturaDaApp = await page.evaluate(ALTURA_APP);
      if (alturaDaApp > vp.height) { await page.setViewportSize({ width: vp.width, height: alturaDaApp }); await page.waitForTimeout(400); }
    }
    if (TROCAR.length) { await page.evaluate(`(${APLICAR_TROCAS})(${JSON.stringify(TROCAR)})`); await page.waitForTimeout(300); }
    // A área da app (v2): a moldura de colunas; sem ela (página pública, celular), a página inteira.
    const area = extra?.r5 ? (extra.janela ? null : await page.evaluate(AREA_APP)) : modo === 'desk' ? await page.evaluate(() => {
      const achar = (raiz) => {
        for (const el of raiz.querySelectorAll('*')) {
          if (el.localName === 'urbi-3-colunas' || el.localName === 'urbi-2x1') { const r = el.getBoundingClientRect(); return { x: r.x + scrollX, y: r.y + scrollY, w: r.width, h: Math.max(r.height, el.scrollHeight) }; }
          if (el.shadowRoot) { const r = achar(el.shadowRoot); if (r) return r; }
        }
        return null;
      };
      return achar(document);
    }) : null;
    if (area) await page.screenshot({ path: join(saida, `${tela}.png`), fullPage: true, clip: { x: Math.round(area.x), y: Math.round(area.y), width: Math.round(area.w), height: Math.round(area.h) } });
    else await page.screenshot({ path: join(saida, `${tela}.png`), fullPage: true });
    const medidas = await page.evaluate(MEDIR.replace('ACHAR', ACHAR_APP));
    if (medidas.fora.length || medidas.passa) erros.push(`passa da borda: ${medidas.fora.join(', ') || 'página'}`);
    if (!extra?.janela && medidas.titulos > 1) erros.push(`${medidas.titulos} títulos`);
    let nos = await page.evaluate(EXTRAIR);
    if (area) nos = nos.map((n) => ({ ...n, box: { ...n.box, x: n.box.x - Math.round(area.x), y: n.box.y - Math.round(area.y) } }));
    const altura = area ? Math.round(area.h) : await page.evaluate(() => document.documentElement.scrollHeight);
    writeFileSync(join(saida, `${tela}.app.json`), JSON.stringify({ tela, viewport: { largura: area ? Math.round(area.w) : vp.width, altura_conteudo: altura }, area, url: caminho.replace(inst.url, ''), nos }, (_, v) => (typeof v === 'string' ? mascarar(v) : v)));
    resumo.push(`${tela}: ok (${nos.length} nós, altura ${altura})${erros.length ? ' | ' + erros.join('; ') : ''}`);
  } catch (e) { resumo.push(`${tela}: FALHOU ${mascarar(e.message).slice(0, 160)}`); }
  await ctx.close();
}
await browser.close();
if (FRONTEND) resumo.push(servidos ? `frontend da branch servido ${servidos}×` : 'ATENÇÃO: o frontend da branch não foi servido; as capturas são da versão instalada');
console.log(resumo.join('\n'));
