// Referências de layout da rodada 4 (I1, #380): gera um PNG e um `.layout.json` (formato da seção 5 de
// `specs/layout/README.md`) para cada tela do mockup `specs/telas/rodada4/`, sem tocar no mockup.
//
// O que faz, tela a tela:
//   1. copia o HTML do mockup para uma pasta temporária e aplica nele as CORREÇÕES abaixo (contradições
//      mockup × fluxo, `specs/fluxo_de_negocio.md` § 13.1, listadas na #380 para o dono aprovar);
//   2. abre a cópia no Chromium pré-instalado (Playwright) no tamanho do contrato;
//   3. na tela autenticada, tira a barra do topo do mockup (é a barra do shell, fora da área da app) e,
//      no computador, a margem do shell: a área da app tem 1289 px de largura, como na versão 2;
//   4. captura o PNG da página inteira e mede os nós (box, parent, label, text, style), com o primitivo
//      `urbi-*` previsto anotado em cada nó que tem um.
//
// Uso (na raiz do repositório):
//   node apps/portal_corretor/scripts/conferencia-visual/gerar-referencias-rodada4.mjs <pasta do mockup> <pasta specs/layout>
// Sobrescreve só os arquivos `R4-*` da pasta de saída; nunca apaga nem troca referência de outra versão.
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync, writeFileSync, mkdtempSync, existsSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';

const require = createRequire(import.meta.url);
const { chromium } = await import(require.resolve('playwright').replace(/index\.js$/, 'index.mjs'));

const [fontes, saida] = process.argv.slice(2).map((p) => p && resolve(p));
if (!fontes || !saida) { console.error('uso: gerar-referencias-rodada4.mjs <pasta do mockup> <pasta specs/layout>'); process.exit(2); }

// tipo: 'app' = tela autenticada (sem a barra do shell); 'moldura' = mostra a barra do shell de propósito
// (menu no nome do app, Criar); 'publica' = página pública ou Portal do Cliente (padrão Miami, sem shell).
const TELAS = [
  ['R4Menu', 'R4-Menu', 'Celular · menu no nome do app (barra do shell)', 'moldura', 'I2'],
  ['R4Criar', 'R4-Criar', 'Celular · Criar no cabeçalho da página', 'moldura', 'I2'],
  ['R4Inicio', 'R4-Inicio', 'Celular · Início', 'app', 'I3'],
  ['R4DInicio', 'R4-Inicio-computador', 'Computador · Início', 'app', 'I2, I3'],
  ['R4Conversao', 'R4-Conversao', 'Celular · Conversão', 'app', 'I3'],
  ['R4DConversao', 'R4-Conversao-computador', 'Computador · Conversão', 'app', 'I3'],
  ['R4ParaVoce', 'R4-Para-voce', 'Celular · Para você', 'app', 'I4'],
  ['R4DParaVoce', 'R4-Para-voce-computador', 'Computador · Para você (lista e decisão)', 'app', 'I4'],
  ['R4Agentes', 'R4-Agentes', 'Celular · Agentes', 'app', 'I4'],
  ['R4DAgentes', 'R4-Agentes-computador', 'Computador · Agentes', 'app', 'I4'],
  ['R4Cliente', 'R4-Cliente', 'Celular · Cliente (classificação e pendências)', 'app', 'I5'],
  ['R4DClientes', 'R4-Clientes-computador', 'Computador · Clientes (lista e ficha)', 'app', 'I5'],
  ['R4NovoCliente', 'R4-Novo-cliente', 'Celular · Novo cliente (rápido)', 'app', 'I5'],
  ['R4NovoContato', 'R4-Cliente-da-pagina', 'Celular · o contato da Página já está no app', 'app', 'I5'],
  ['R4Negocio', 'R4-Negocio', 'Celular · Negócio (proposta e decisão)', 'app', 'I5'],
  ['R4DNegocio', 'R4-Negocio-computador', 'Computador · Negócio (proposta, mandato e rodadas)', 'app', 'I5'],
  ['R4Imoveis', 'R4-Imoveis', 'Celular · Imóveis', 'app', 'I6'],
  ['R4DImoveis', 'R4-Imoveis-computador', 'Computador · Imóveis (lista com números)', 'app', 'I6'],
  ['R4DImovelFicha', 'R4-Imovel-computador', 'Computador · Imóvel (ficha, números e interessados)', 'app', 'I6'],
  ['R4DImovel', 'R4-Novo-imovel-computador', 'Computador · Novo imóvel', 'app', 'I6'],
  ['R4Estudio', 'R4-Estudio', 'Celular · Estúdio', 'app', 'I7'],
  ['R4Peca', 'R4-Peca', 'Celular · Estúdio · Peça', 'app', 'I7'],
  ['R4NovaPeca', 'R4-Nova-peca', 'Celular · Estúdio · Nova peça', 'app', 'I7'],
  ['R4DPagina', 'R4-Pagina-computador', 'Computador · Configurar a Página', 'app', 'I8'],
  ['R4PubPagina', 'R4-Pagina-publica', 'Página pública · o visitante vê os imóveis (Miami)', 'publica', 'I8'],
  ['R4PubForm', 'R4-Pagina-publica-formulario', 'Página pública · o interessado deixa o contato (Miami)', 'publica', 'I8'],
  ['R4PubOk', 'R4-Pagina-publica-confirmacao', 'Página pública · confirmação na hora (Miami)', 'publica', 'I8'],
  ['R4DPublica', 'R4-Pagina-publica-computador', 'Página pública no computador (Miami)', 'publica', 'I8'],
  ['R4Portal', 'R4-Portal', 'Portal do Cliente · entrada pelo link (Miami)', 'publica', 'I9'],
  ['R4PortalSelecao', 'R4-Portal-selecao', 'Portal do Cliente · seleção de imóveis (Miami)', 'publica', 'I9'],
  ['R4PortalProposta', 'R4-Portal-proposta', 'Portal do Cliente · proposta e resposta (Miami)', 'publica', 'I9'],
  ['R4DAjustes', 'R4-Ajustes-computador', 'Computador · Ajustes', 'app', 'I10'],
  ['R4Perfil', 'R4-Ajustes-perfil', 'Celular · Ajustes · Seu perfil', 'app', 'I10'],
  ['R4WhatsApp', 'R4-Ajustes-whatsapp', 'Celular · Ajustes · WhatsApp', 'app', 'I10'],
  ['R4Instagram', 'R4-Ajustes-instagram', 'Celular · Ajustes · Instagram e Canva', 'app', 'I10'],
  ['R4Equipe', 'R4-Ajustes-equipe', 'Celular · Ajustes · Equipe', 'app', 'I10'],
  ['R4Avisos', 'R4-Ajustes-avisos', 'Celular · Ajustes · Avisos', 'app', 'I10'],
];

// Botão e escolha no estilo Miami do próprio mockup (o que entra na seleção e no formulário).
const BOTAO_MIAMI = 'display: inline-flex; align-items: center; justify-content: center; min-height: 44px; padding: 0 20px; border-radius: 999px; border: 1px solid #3D2C61; background: #22153A; color: #F4F0FA; font: 700 14px Inter, system-ui, sans-serif; cursor: pointer; ';
const BOTAO_MIAMI_ATIVO = 'display: inline-flex; align-items: center; justify-content: center; min-height: 44px; padding: 0 20px; border-radius: 999px; border: 1px solid #4FE3D3; background: #4FE3D3; color: #10231F; font: 700 14px Inter, system-ui, sans-serif; cursor: pointer; ';
const ROTULO_MIAMI = "font: 500 11px 'JetBrains Mono', ui-monospace, monospace; letter-spacing: 0.1em; text-transform: uppercase; color: #C9BEDF; margin-bottom: 6px";

// Correções da #380 (item 6), cada uma [texto do mockup, texto da referência]. Todo texto tem de existir.
const CORRECOES = {
  R4Cliente: [['>Sua comissão<', '>Comissão deste negócio<'], ['>R$ 46.000 previstos<', '>R$ 46.000<']],
  R4DClientes: [['>Sua comissão<', '>Comissão deste negócio<'], ['>R$ 46.000 previstos<', '>R$ 46.000<']],
  R4Estudio: [['· 29% dos 38', '· 29% · 11 de 38']],
  R4DImoveis: [
    ['>14 · 2,3%<', '>2,3% · 14 de 612<'], ['>9 · 2,3%<', '>2,3% · 9 de 388<'],
    ['>8 · 2,7%<', '>2,7% · 8 de 301<'], ['>4 · 1,5%<', '>1,5% · 4 de 274<'],
  ],
  R4WhatsApp: [['Ligado · 86 cliques em 90 dias', 'Ligado · 86 cliques no botão de WhatsApp da sua Página em 90 dias']],
  R4DAjustes: [
    ['>Conectado · (61) 9 9999-0000<', '>Botão da Página ligado · conversas no app indisponíveis<'],
    ['>Instagram conectado · Canva não conectado<', '>Instagram conectado · Canva por atalho<'],
    ['>O que chega por notificação e por e-mail<', '>As regras prontas que avisam você<'],
    ['>WhatsApp<', '>WhatsApp<'],
    ['>Conectado<', '>Indisponível no app<'],
  ],
  R4Instagram: [
    ['>Não conectado<', '>Abre fora do app, sem conexão<'],
    ['>Conectar<', '>Abrir o Canva<'],
    ['Sem o Canva, o Estúdio prepara a legenda e você baixa as fotos; com ele, as imagens saem prontas.', 'Você faz a arte no Canva e a traz de volta ao Estúdio; o app não se conecta a ele.'],
  ],
  R4Avisos: [
    ['>Contato novo<', '>Lead novo<'], ['>Na hora, no celular<', '>Na hora, quando chega pela sua Página<'],
    ['>Decisão esperando você<', '>Sem resposta<'], ['>Na hora, no celular<', '>Depois de 3 dias sem conversa<'],
    // a 4ª linha do mockup está desligada e a 5ª ligada: Pós-venda (desligada por padrão) e Visita marcada (ligada)
    ['>Resumo do dia<', '>Pós-venda<'], ['>Por e-mail, às 19 h<', '>3 dias depois da venda<'],
    ['>Agente fora do ar<', '>Visita marcada<'], ['>No resumo do dia<', '>24 h antes da visita<'],
  ],
  R4PortalSelecao: [
    [`>Quero visitar</button></div>`, `>Quero visitar</button><button type="button" style="${BOTAO_MIAMI}">Conversar sobre o preço</button></div>`, 'todas'],
  ],
  R4PubForm: [
    ['<label style="display: block; margin-top: 14px"><div style="' + ROTULO_MIAMI + '">Nome</div>',
      `<div style="margin-top: 14px"><div style="${ROTULO_MIAMI}">Você quer</div><div style="display: flex; flex-wrap: wrap; gap: 10px"><button type="button" aria-pressed="true" style="${BOTAO_MIAMI_ATIVO}">Comprar</button><button type="button" aria-pressed="false" style="${BOTAO_MIAMI}">Vender</button></div></div>` +
      '<label style="display: block; margin-top: 14px"><div style="' + ROTULO_MIAMI + '">Nome</div>'],
  ],
};

function corrigir(arquivo, html) {
  const aplicadas = [];
  for (const [velho, novo, modo] of CORRECOES[arquivo] ?? []) {
    if (!html.includes(velho)) throw new Error(`${arquivo}: correção não encontrada: ${velho.slice(0, 80)}`);
    if (velho === novo) continue; // marca de posição: só confere que o texto existe
    html = modo === 'todas' ? html.split(velho).join(novo) : html.replace(velho, novo);
    // o nome acessível (aria-label) do controle carrega o mesmo texto do rótulo visível: acompanha a troca
    const texto = /^>([^<>]+)<$/;
    const [, nomeVelho] = velho.match(texto) ?? [];
    const [, nomeNovo] = novo.match(texto) ?? [];
    if (nomeVelho && nomeNovo) html = html.split(`aria-label="${nomeVelho}"`).join(`aria-label="${nomeNovo}"`);
    aplicadas.push(`${velho.replace(/<[^>]+>|[<>]/g, '').slice(0, 70)} → ${novo.replace(/<[^>]+>|[<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 90)}`);
  }
  return { html, aplicadas };
}

// Extrai os nós no formato da versão 2 e anota o primitivo previsto (fluxo § 13). Tela pública não leva
// primitivo: tem CSS próprio (padrão Miami).
const EXTRAIR = `((publica) => {
  const LAND = new Set(['NAV','MAIN','SECTION','ARTICLE','ASIDE','HEADER','FOOTER','H1','H2','H3','BUTTON','INPUT','TEXTAREA','SELECT','LABEL','TABLE']);
  const transparente = (c) => !c || c === 'rgba(0, 0, 0, 0)' || c === 'transparent';
  const primitivo = (el, cs, r, texto) => {
    if (publica) return undefined;
    const t = el.tagName;
    if (t === 'BUTTON') return r.width <= 40 && !texto ? 'urbi-botao (só ícone)' : 'urbi-botao';
    if (t === 'INPUT') return el.type === 'checkbox' ? 'urbi-checkbox' : (/R\\$/.test(el.closest('label')?.textContent || '') ? 'urbi-input-numero' : 'urbi-input');
    if (t === 'TEXTAREA') return 'urbi-textarea';
    if (t === 'SELECT') return 'urbi-select';
    if (t === 'TABLE') return 'urbi-tabela';
    if (t === 'H1') return 'urbi-prosa papel="titulo"';
    if (cs.borderRadius === '999px' && r.height <= 30 && texto) return 'urbi-badge';
    if (cs.borderRadius === '12px' && !transparente(cs.backgroundColor) && r.width >= 200) return 'urbi-card';
    return undefined;
  };
  const nos = []; let id = 0;
  const visitar = (el, parent) => {
    if (!(el instanceof Element)) return;
    const tag = el.tagName, r = el.getBoundingClientRect(), cs = getComputedStyle(el);
    const vis = r.width >= 6 && r.height >= 6 && cs.visibility !== 'hidden' && cs.display !== 'none';
    let meu = parent;
    if (vis && tag !== 'svg' && tag !== 'path') {
      const texto = [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent.trim()).join(' ').trim();
      const label = el.getAttribute('aria-label') || '';
      const temFundo = !transparente(cs.backgroundColor) || cs.borderTopWidth !== '0px';
      if (LAND.has(tag) || texto || label || temFundo) {
        meu = ++id;
        const style = {};
        if (cs.display !== 'block' && cs.display !== 'inline') style.display = cs.display;
        if (cs.display.includes('flex')) { style.direction = cs.flexDirection; style.gap = cs.gap; style.align = cs.alignItems; style.justify = cs.justifyContent; }
        if (cs.display.includes('grid')) { style.columns = cs.gridTemplateColumns; style.gap = cs.gap; }
        if (cs.padding !== '0px') style.padding = cs.padding;
        if (!transparente(cs.backgroundColor)) style.bg = cs.backgroundColor;
        if (cs.backgroundImage !== 'none') style.bgImage = cs.backgroundImage.slice(0, 80);
        if (cs.borderTopWidth !== '0px') style.border = cs.borderTopWidth + ' ' + cs.borderTopStyle + ' ' + cs.borderTopColor;
        if (cs.borderRadius !== '0px') style.radius = cs.borderRadius;
        if (texto || tag === 'BUTTON' || tag === 'INPUT') { style.font = cs.fontSize + '/' + cs.fontWeight; style.color = cs.color; }
        const no = { id: meu, parent, tag: tag.toLowerCase(),
          box: { x: Math.round(r.x + scrollX), y: Math.round(r.y + scrollY), w: Math.round(r.width), h: Math.round(r.height) }, style };
        if (label) no.label = label;
        if (texto) no.text = texto.slice(0, 80);
        if (tag === 'INPUT' && el.value) no.text = el.value.slice(0, 80);
        const p = primitivo(el, cs, r, texto); if (p) no.primitivo = p;
        nos.push(no);
      }
    }
    for (const c of el.children) visitar(c, meu);
  };
  visitar(document.body, 0);
  return nos;
})`;

// Regras medíveis do padrão Miami (specs/paginas_publicas.md) conferidas nas referências públicas.
function conferirMiami(nos, largura) {
  const falhas = [];
  for (const n of nos) {
    const px = parseFloat(n.style.font ?? '0');
    if (px > 36) falhas.push(`texto de ${px} px (> 36): "${n.text ?? ''}"`);
    if (n.tag === 'button' && n.box.h < 44) falhas.push(`toque de ${n.box.h} px (< 44): "${n.text ?? n.label ?? ''}"`);
    if (n.box.x + n.box.w > largura + 1) falhas.push(`passa da borda (${n.box.x + n.box.w} > ${largura}): ${n.tag} "${n.text ?? ''}"`);
  }
  return falhas;
}

// As fontes do mockup vêm do Google Fonts. Sem acesso a ele, FONTES_WEB=<pasta> aponta os pacotes
// `@fontsource/{montserrat,inter,fraunces,jetbrains-mono}` extraídos (npm pack), e o script responde ao
// pedido do CSS com @font-face locais, nos mesmos pesos. Sem nenhum dos dois, cai na fonte do sistema.
const FAMILIAS = [['Montserrat', 'montserrat', [500, 600, 700], ['normal']], ['Inter', 'inter', [400, 600, 700], ['normal']],
  ['Fraunces', 'fraunces', [600], ['normal', 'italic']], ['JetBrains Mono', 'jetbrains-mono', [500, 600], ['normal']]];
function cssLocal(pasta) {
  const regras = [];
  for (const [familia, pacote, pesos, estilos] of FAMILIAS) {
    const dir = (readdirSync(pasta).find((d) => d.startsWith(`fontsource-${pacote}-`) && !d.endsWith('.tgz')));
    if (!dir) throw new Error(`FONTES_WEB: falta @fontsource/${pacote} em ${pasta}`);
    for (const peso of pesos) for (const estilo of estilos) {
      const arq = join(pasta, dir, 'package', 'files', `${pacote}-latin-${peso}-${estilo}.woff2`);
      regras.push(`@font-face{font-family:'${familia}';font-style:${estilo};font-weight:${peso};font-display:block;src:url(data:font/woff2;base64,${readFileSync(arq).toString('base64')}) format('woff2')}`);
    }
  }
  return regras.join('\n');
}
const CSS_FONTES = process.env.FONTES_WEB ? cssLocal(resolve(process.env.FONTES_WEB)) : null;

const tmp = mkdtempSync(join(tmpdir(), 'r4-'));
mkdirSync(join(saida, 'png'), { recursive: true });
const browser = await chromium.launch();
const resumo = [];
for (const [arquivo, nome, titulo, tipo, fase] of TELAS) {
  const origem = join(fontes, `${arquivo}.html`);
  if (!existsSync(origem)) throw new Error(`mockup não encontrado: ${origem}`);
  const { html, aplicadas } = corrigir(arquivo, readFileSync(origem, 'utf8'));
  const copia = join(tmp, `${arquivo}.html`);
  writeFileSync(copia, html);
  const computador = arquivo.startsWith('R4D');
  const largura = computador ? (tipo === 'publica' ? 1440 : 1289) : 390;
  // Altura inicial pequena: a altura da referência é a do conteúdo (o celular tem o piso de 844 do próprio mockup).
  const ctx = await browser.newContext({ viewport: { width: largura, height: 400 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  if (CSS_FONTES) await page.route(/fonts\.googleapis\.com/, (r) => r.fulfill({ status: 200, contentType: 'text/css', body: CSS_FONTES }));
  await page.goto('file://' + copia, { waitUntil: 'load' });
  await page.evaluate(({ tipo, computador }) => {
    document.body.style.maxWidth = 'none';
    const raiz = document.body.firstElementChild;
    if (tipo === 'app') raiz?.querySelector(':scope > header')?.remove();
    if (tipo === 'app' && computador) {
      const main = raiz?.querySelector(':scope > main');
      if (main) { main.style.maxWidth = 'none'; main.style.padding = '0'; }
      if (raiz) raiz.style.minHeight = '0';
    }
  }, { tipo, computador });
  await page.evaluate(() => document.fonts.ready);
  const altura = await page.evaluate(() => Math.ceil(document.documentElement.scrollHeight));
  await page.setViewportSize({ width: largura, height: altura });
  const nos = await page.evaluate(`${EXTRAIR}(${tipo === 'publica'})`);
  await page.screenshot({ path: join(saida, 'png', `${nome}.png`), fullPage: true });
  const fontesUsadas = await page.evaluate(() => [...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family));
  await ctx.close();
  const moldura = tipo === 'publica'
    ? `página pública, sem o shell (padrão Miami), ${largura} px de largura`
    : tipo === 'moldura'
      ? 'celular 390 px, COM a barra do shell no topo (a tela mostra o menu ou o Criar do shell)'
      : computador
        ? 'área da app dentro do shell, 1289 px de largura (viewport 1440), a partir do topo da área da app; sem a barra e a margem do shell'
        : 'celular 390 px, abaixo do cabeçalho do shell';
  const ref = {
    tela: nome, titulo, versao_referencia: 3, fase,
    moldura,
    viewport: { largura, altura_conteudo: altura },
    unidade: tipo === 'publica' ? 'px relativos ao canto superior esquerdo da página' : 'px relativos ao canto superior esquerdo da área da app',
    mockup: `specs/telas/rodada4/${arquivo}.html`,
    imagem: `specs/layout/png/${nome}.png`,
    primitivos: tipo === 'publica'
      ? 'CSS próprio do padrão Miami (specs/paginas_publicas.md); sem primitivo urbi-*'
      : 'o mockup imita os primitivos com estilo em linha; a medida que vale é a do primitivo urbi-* anotado em cada nó (campo primitivo); onde diferirem, vale o primitivo e a diferença vai ao PR da tela',
    fontes_carregadas: [...new Set(fontesUsadas)],
    correcoes_aplicadas: aplicadas,
    nos,
  };
  if (tipo === 'publica') ref.conferencia_miami = conferirMiami(nos, largura);
  writeFileSync(join(saida, `${nome}.layout.json`), JSON.stringify(ref, null, 1) + '\n');
  resumo.push(`${nome}: ${largura} × ${altura}, ${nos.length} nós${aplicadas.length ? `, ${aplicadas.length} correção(ões)` : ''}${ref.conferencia_miami?.length ? `, MIAMI: ${ref.conferencia_miami.length} falha(s)` : ''}`);
}
await browser.close();
console.log(resumo.join('\n'));
