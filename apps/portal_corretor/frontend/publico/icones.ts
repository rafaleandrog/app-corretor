import { html, nothing, svg, type SVGTemplateResult, type TemplateResult } from 'lit';

// Ícones das páginas públicas (bloco 9): SVG em linha, porque o visitante anônimo não tem a fonte
// de ícones do shell. Traço na cor do texto (`currentColor`).

type Linha = Record<string, any>;

const desenho = (corpo: SVGTemplateResult) =>
  html`<svg class="icone" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${corpo}</svg>`;

const CAMA = svg`<path d="M3 18v-7a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v7M3 14h18M3 18v2M21 18v2M7 9V6h4v3"/>`;
const AREA = svg`<path d="M4 4h16v16H4zM4 9h5M15 20v-5M9 4v3M20 15h-3"/>`;
const CARRO = svg`<path d="M5 16l1.5-5a2 2 0 0 1 1.9-1.4h7.2a2 2 0 0 1 1.9 1.4L19 16M4 16h16v3H4zM7 19v1M17 19v1"/>`;

const plural = (n: number, um: string, varios: string) => `${n} ${n > 1 ? varios : um}`;

/** Quartos, área e vagas com ícone; o que o imóvel não tem não aparece. */
export function iconesImovel(i: Linha): TemplateResult | typeof nothing {
  const area = i.area_util_m2 ?? i.area_total_m2;
  const itens = [
    i.quartos ? { icone: CAMA, texto: plural(i.quartos, 'quarto', 'quartos') } : null,
    area ? { icone: AREA, texto: `${area} m²` } : null,
    i.vagas ? { icone: CARRO, texto: plural(i.vagas, 'vaga', 'vagas') } : null,
  ].filter((x): x is { icone: SVGTemplateResult; texto: string } => !!x);
  return itens.length ? html`<div class="icones">${itens.map((x) => html`<span>${desenho(x.icone)}${x.texto}</span>`)}</div>` : nothing;
}

const traco = (corpo: SVGTemplateResult, tamanho = 18) =>
  html`<svg class="icone" viewBox="0 0 24 24" width=${tamanho} height=${tamanho} aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${corpo}</svg>`;

/** Lupa do campo de busca (#291). */
export const iconeBusca = () => traco(svg`<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>`, 16);

/** Três linhas do botão "Filtros" (#291). */
export const iconeFiltros = () => traco(svg`<path d="M4 7h16M7 12h10M10 17h4"/>`, 16);

/** Balão com telefone do botão fixo de WhatsApp (#291): branco, preenchido, sobre o círculo verde. */
export const iconeWhatsapp = () =>
  html`<svg class="icone" viewBox="0 0 24 24" width="28" height="28" aria-hidden="true" fill="currentColor">${svg`
    <path d="M12 2.5a9.5 9.5 0 0 0-8.2 14.3L2.5 21.5l4.8-1.3A9.5 9.5 0 1 0 12 2.5zm0 1.8a7.7 7.7 0 1 1-4 14.3l-.3-.2-2.8.8.8-2.7-.2-.3A7.7 7.7 0 0 1 12 4.3z"/>
    <path d="M9.1 7.6c-.2-.4-.4-.4-.6-.4h-.5c-.2 0-.5.1-.7.3-.3.3-.9.9-.9 2.2s.9 2.5 1 2.7c.1.2 1.8 2.9 4.5 3.9 2.2.9 2.7.7 3.2.7.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2-.1-.1-.2-.2-.5-.3l-1.7-.8c-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1-.3-.1-1.1-.4-2-1.3-.8-.7-1.3-1.5-1.4-1.8-.2-.3 0-.4.1-.5l.4-.4.3-.4v-.5l-.8-1.9z"/>`}</svg>`;

/** Balão de conversa da pílula "Perguntar" do Atendente do site (#294). */
export const iconeBalao = () => traco(svg`<path d="M4 5h16v11H9l-5 4z"/><path d="M8 9.5h8M8 12.5h5"/>`, 20);

/** "X" do botão fechar do painel do Atendente (#294). */
export const iconeFechar = () => traco(svg`<path d="M6 6l12 12M18 6L6 18"/>`, 18);
