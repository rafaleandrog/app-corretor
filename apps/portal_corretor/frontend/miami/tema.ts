import { css, unsafeCSS } from 'lit';

// Miami Design: a identidade visual do app (decisão do dono, 14/12/2026). O app declara `"ui": false`
// no manifesto e desenha a própria interface: os tokens abaixo são os da skill `miami-design`, e os
// componentes `mi-*` (kit.ts) os consomem. Os tokens `--cor-*` do shell são remapeados para a mesma
// paleta, para os primitivos `urbi-*` que continuam em uso (chat, feed, quadro, gráficos, upload) e os
// diálogos da plataforma acompanharem enquanto o app está aberto.

const MIAMI = `
  --bg-app: #0E0718;
  --bg-sidebar: #120A1F;
  --surface-1: #170D28;
  --surface-2: #1F1235;
  --surface-3: #2A1846;
  --border: #2B1D45;
  --border-strong: #3D2A5E;
  --text-1: #F4EEFB;
  --text-2: #B9A9D1;
  --text-3: #7C6B99;
  --on-accent: #0E0718;
  --pink: #FF4FA0;
  --pink-soft: #FF8CC4;
  --teal: #2EE6C5;
  --amber: #F5B942;
  --violet: #A78BFA;
  --lime: #C9E265;
  --grad-hero: linear-gradient(90deg, #1A0D2E 0%, #2A1046 50%, #5A1260 100%);
  --grad-pink: linear-gradient(135deg, #5A0E45 0%, #8E1560 45%, #3A0A3A 100%);
  --grad-teal: linear-gradient(160deg, #0C2E33 0%, #0A2228 60%, #0B1A24 100%);
  --grad-amber: linear-gradient(135deg, #4A2E0A 0%, #6B4410 45%, #2A1808 100%);
  --grad-violet: linear-gradient(135deg, #2A1A5E 0%, #3D2785 45%, #1D1240 100%);
  --font-display: 'Fraunces', 'Playfair Display', Georgia, serif;
  --font-mono: 'JetBrains Mono', 'DM Mono', ui-monospace, monospace;
  --font-body: 'Inter', system-ui, sans-serif;
  --r-card: 16px;
  --r-inner: 10px;
  --r-pill: 999px;
  --gap: 16px;
  --pad-card: 20px;
  --glow-pink: 0 0 12px rgba(255, 79, 160, .60);
`;

const SHELL = `
  color-scheme: dark;
  --cor-fundo: #0E0718;
  --cor-topbar: #120A1F;
  --cor-sidebar: #120A1F;
  --cor-fundo-rebaixado: #120A1F;
  --cor-overlay: rgba(14, 7, 24, .72);
  --imagem-fundo: none;
  --cor-veu: #0E0718;
  --cor-superficie-sutil: #170D28;
  --cor-superficie: #170D28;
  --cor-superficie-hover: #1F1235;
  --cor-superficie-elevada: #1F1235;
  --gradiente-superficie: none;
  --cor-texto-forte: #F4EEFB;
  --cor-texto: #F4EEFB;
  --cor-texto-sec: #B9A9D1;
  --cor-texto-fraco: #7C6B99;
  --cor-titulo: #F4EEFB;
  --cor-borda-sutil: #2B1D45;
  --cor-borda: #2B1D45;
  --cor-borda-forte: #3D2A5E;
  --cor-primaria: #2EE6C5;
  --cor-primaria-solida: #2EE6C5;
  --cor-texto-sobre-primaria: #0E0718;
  --cor-primaria-fundo: rgba(46, 230, 197, .14);
  --cor-primaria-borda: rgba(46, 230, 197, .45);
  --cor-link: #2EE6C5;
  --cor-cta: #2EE6C5;
  --cor-foco: #2EE6C5;
  --cor-selecao-fundo: #2A1846;
  --cor-selecao-borda: #2EE6C5;
  --cor-sucesso: #2EE6C5;
  --cor-sucesso-fundo: rgba(46, 230, 197, .14);
  --cor-sucesso-borda: rgba(46, 230, 197, .40);
  --cor-erro: #FF4FA0;
  --cor-erro-fundo: rgba(255, 79, 160, .14);
  --cor-erro-borda: rgba(255, 79, 160, .40);
  --cor-perigo: #FF4FA0;
  --cor-perigo-fundo: rgba(255, 79, 160, .14);
  --cor-perigo-borda: rgba(255, 79, 160, .40);
  --cor-perigo-hover: #FF8CC4;
  --cor-alerta: #F5B942;
  --cor-alerta-fundo: rgba(245, 185, 66, .14);
  --cor-alerta-borda: rgba(245, 185, 66, .40);
  --cor-info: #A78BFA;
  --cor-info-fundo: rgba(167, 139, 250, .14);
  --cor-info-borda: rgba(167, 139, 250, .40);
  --cor-controle-ativo: #2EE6C5;
  --cor-score: #F5B942;
  --cor-categoria-1: #2EE6C5;
  --cor-categoria-2: #FF8CC4;
  --cor-categoria-3: #F5B942;
  --cor-categoria-4: #A78BFA;
  --cor-categoria-5: #FF4FA0;
  --cor-categoria-6: #C9E265;
  --cor-categoria-7: #F4EEFB;
  --cor-categoria-8: #B9A9D1;
  --cor-scrollbar: rgba(255, 255, 255, .25);
  --cor-scrollbar-hover: rgba(255, 255, 255, .40);
  --fonte: 'Inter', system-ui, sans-serif;
  --fonte-mono: 'JetBrains Mono', 'DM Mono', ui-monospace, monospace;
  --raio-xs: 10px;
  --raio-sm: 10px;
  --raio-md: 10px;
  --raio-lg: 16px;
  --raio-pill: 999px;
  --sombra-1: none;
  --sombra-2: none;
  --sombra-3: none;
  --sombra-glow-primaria: 0 0 12px rgba(46, 230, 197, .45);
  --sombra-glow-erro: 0 0 12px rgba(255, 79, 160, .60);
`;

/** Tokens no `:host` do app: valem para tudo o que ele desenha, com ou sem o estilo do documento. */
export const tokensDoApp = css`
  :host {
    ${unsafeCSS(MIAMI)}
    ${unsafeCSS(SHELL)}
  }
`;

const FONTES = 'https://fonts.googleapis.com/css2?family=Fraunces:ital,opsz,wght@0,9..144,400;0,9..144,500;1,9..144,400&family=Inter:wght@400;500;600&family=JetBrains+Mono:wght@400;500;600;700&display=swap';
const ID_ESTILO = 'portal-corretor-miami';
const ID_FONTES = 'portal-corretor-miami-fontes';

/**
 * Liga o Miami no documento enquanto o app está na tela: carrega as três fontes (a regra `@font-face`
 * só vale no documento, não dentro de shadow root) e remapeia os tokens do shell na raiz, para a barra
 * e os diálogos da plataforma (confirmar, formulário) não aparecerem claros no meio do app.
 */
export function ligarMiami(): void {
  if (typeof document === 'undefined') return;
  if (!document.getElementById(ID_FONTES)) {
    const link = document.createElement('link');
    link.id = ID_FONTES;
    link.rel = 'stylesheet';
    link.href = FONTES;
    document.head.appendChild(link);
  }
  if (!document.getElementById(ID_ESTILO)) {
    const estilo = document.createElement('style');
    estilo.id = ID_ESTILO;
    estilo.textContent = `:root, :root[data-theme] {${MIAMI}${SHELL}}`;
    document.head.appendChild(estilo);
  }
}

/** Desliga ao sair do app: o resto da instância volta ao tema dela. As fontes ficam em cache, sem efeito. */
export function desligarMiami(): void {
  if (typeof document === 'undefined') return;
  document.getElementById(ID_ESTILO)?.remove();
}

/** Base comum dos componentes `mi-*`. */
export const base = css`
  :host { box-sizing: border-box; }
  *, *::before, *::after { box-sizing: border-box; }
  :host([hidden]) { display: none !important; }
  :host([expandir]) { flex: 1 1 0; min-width: 0; min-height: 0; }
  button, a, input, select, textarea, .t { transition: color .15s ease-out, background-color .15s ease-out, border-color .15s ease-out; }
  :focus-visible { outline: 2px solid var(--teal); outline-offset: 2px; }
  .rola, :host([rola]) { scrollbar-width: thin; scrollbar-color: rgba(255, 255, 255, .25) transparent; }
`;

/** Rótulo mono em maiúsculas (9 px), o metadado da skill. */
export const rotulo = css`
  .rotulo { font: 500 9px/12px var(--font-mono); letter-spacing: .12em; text-transform: uppercase; color: var(--text-3); }
`;
