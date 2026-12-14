import { LitElement, css, html, nothing, type PropertyValues, type TemplateResult } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import { live } from 'lit/directives/live.js';
import type { UrbiVersoAPI } from '@urbiverso/sdk';
import { base, rotulo } from './tema.js';

declare const urbiVerso: UrbiVersoAPI;

// Kit Miami Design: os componentes `mi-*` que desenham o app (skill `miami-design`). Cada um mantém os
// atributos, as propriedades, os slots e os eventos do primitivo `urbi-*` que substitui (os eventos
// seguem com o nome `urbi:*`), para as telas trocarem só a etiqueta: o que muda é o desenho, não o
// comportamento. Os ícones continuam pelo `urbi-icone` (FontAwesome da plataforma).

const emitir = (el: HTMLElement, nome: string, detail?: unknown) =>
  el.dispatchEvent(new CustomEvent(nome, { detail, bubbles: true, composed: true }));

const icone = (classe: string | null | undefined) => (classe ? html`<urbi-icone class="ic" classe=${classe}></urbi-icone>` : nothing);

/** Cor de acento por palavra do vocabulário do shell (badge, banner, barra, bolinhas). */
const ACENTO: Record<string, string> = {
  padrao: 'var(--text-2)', info: 'var(--violet)', alerta: 'var(--amber)', erro: 'var(--pink)', perigo: 'var(--pink)', sucesso: 'var(--teal)',
  variante_1: 'var(--teal)', variante_2: 'var(--pink-soft)', variante_3: 'var(--amber)', variante_4: 'var(--violet)',
  variante_5: 'var(--pink)', variante_6: 'var(--lime)', variante_7: 'var(--text-1)', variante_8: 'var(--text-2)',
};

// ───────────────────────────── Layout ─────────────────────────────

@customElement('mi-linha')
export class MiLinha extends LitElement {
  static styles = [base, css`
    :host { display: flex; flex-direction: row; align-items: center; justify-content: flex-start; gap: var(--mi-linha-gap, 8px); min-width: 0; }
    :host([alinhar='inicio']) { align-items: flex-start; }
    :host([alinhar='fim']) { align-items: flex-end; }
    :host([alinhar='base']) { align-items: baseline; }
    :host([alinhar='esticar']) { align-items: stretch; }
    :host([justificar='centro']) { justify-content: center; }
    :host([justificar='fim']) { justify-content: flex-end; }
    :host([justificar='entre']) { justify-content: space-between; }
    :host([quebrar]) { flex-wrap: wrap; }
    ::slotted([expandir]) { flex: 1 1 0; min-width: 0; }
  `];
  @property() gap = '';
  protected updated(m: PropertyValues) {
    if (m.has('gap')) this.gap ? this.style.setProperty('--mi-linha-gap', this.gap) : this.style.removeProperty('--mi-linha-gap');
  }
  render() { return html`<slot></slot>`; }
}

@customElement('mi-stack')
export class MiStack extends LitElement {
  static styles = [base, css`
    :host { display: flex; flex-direction: column; gap: 8px; min-width: 0; }
    :host([expandir]) { overflow-y: auto; scrollbar-width: thin; scrollbar-color: rgba(255, 255, 255, .25) transparent; }
  `];
  render() { return html`<slot></slot>`; }
}

@customElement('mi-hospedeiro')
export class MiHospedeiro extends LitElement {
  static styles = [base, css`
    :host { display: flex; flex-direction: column; gap: 16px; padding: var(--mi-hosp-pad, 20px); min-width: 0; }
    :host([expandir]) { overflow-y: auto; scrollbar-width: thin; scrollbar-color: rgba(255, 255, 255, .25) transparent; }
    slot { --mi-hosp-pad: 0px; }
  `];
  render() { return html`<slot></slot>`; }
}

@customElement('mi-grid')
export class MiGrid extends LitElement {
  static styles = [base, css`
    :host { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(var(--mi-grid-min, 240px), 100%), 1fr)); gap: var(--mi-grid-gap, 12px); min-width: 0; }
  `];
  @property() min = '';
  @property() gap = '';
  protected updated() {
    this.min ? this.style.setProperty('--mi-grid-min', this.min) : this.style.removeProperty('--mi-grid-min');
    this.gap ? this.style.setProperty('--mi-grid-gap', this.gap) : this.style.removeProperty('--mi-grid-gap');
  }
  render() { return html`<slot></slot>`; }
}

/**
 * Grade do painel (skill, § Layout): `1.5fr 1.5fr 1fr` com 16 px entre cards e linhas de ~310 px, as listas
 * rolam dentro do card. Com menos largura (medida no próprio painel, não na janela): duas colunas iguais e
 * os cards `estreito` descem; abaixo de 800 px, uma coluna, cards tingidos primeiro e estreitos por último.
 */
@customElement('mi-painel')
export class MiPainel extends LitElement {
  static styles = [base, css`
    :host { display: block; container-type: inline-size; min-width: 0; }
    .grade { display: grid; grid-template-columns: 1.5fr 1.5fr 1fr; grid-auto-rows: 310px; gap: var(--gap, 16px); }
    ::slotted(*) { min-height: 0; min-width: 0; }
    @container (max-width: 1099px) {
      .grade { grid-template-columns: 1fr 1fr; }
      ::slotted([estreito]) { order: 2; }
    }
    @container (max-width: 699px) {
      .grade { grid-template-columns: minmax(0, 1fr); grid-auto-rows: auto; gap: 12px; }
      ::slotted([tom]) { order: -1; }
      ::slotted(*) { max-height: 420px; }
    }
  `];
  render() { return html`<div class="grade"><slot></slot></div>`; }
}

/** Abas do celular das molduras de colunas (pílulas de 22 px, a ativa em turquesa). */
const abasCelular = css`
  .abas { display: none; gap: 4px; padding: 0 0 12px; }
  .abas button { flex: 1; min-height: 44px; padding: 0 10px; border-radius: var(--r-pill); border: 0; background: var(--surface-2); color: var(--text-2); font: 500 11px/22px var(--font-body); cursor: pointer; }
  .abas button[aria-selected='true'] { background: var(--teal); color: var(--on-accent); }
`;

const painel = css`
  .col { display: flex; flex-direction: column; min-width: 0; min-height: 0; overflow: hidden; background: var(--surface-1); border: 1px solid var(--border); border-radius: var(--r-card); }
  .col > slot { display: contents; --mi-card-bg: var(--surface-2); --mi-card-raio: 10px; --mi-card-pad: 12px; --mi-card-gap: 10px; --mi-titulo-card: 15px; }
  ::slotted(*) { min-height: 0; }
  ::slotted([expandir]) { flex: 1 1 0; }
`;

@customElement('mi-3-colunas')
export class Mi3Colunas extends LitElement {
  static styles = [base, abasCelular, painel, css`
    :host { display: flex; flex-direction: column; flex: 1 1 0; min-height: 0; min-width: 0; }
    .grade { display: grid; grid-template-columns: var(--esq, 360px) minmax(0, 1fr) var(--dir, 340px); gap: var(--gap, 16px); flex: 1 1 0; min-height: 0; }
    @media (max-width: 1199px) {
      .grade { grid-template-columns: minmax(280px, var(--esq, 360px)) minmax(0, 1fr); }
      .col.direita { grid-column: 1 / -1; max-height: 60vh; }
    }
    @media (max-width: 900px) {
      .abas { display: flex; }
      .grade { grid-template-columns: minmax(0, 1fr); gap: 12px; }
      .col { display: none; }
      .col.ativa { display: flex; grid-column: auto; max-height: none; }
    }
  `];
  @property({ attribute: 'largura-esquerda' }) larguraEsquerda = '';
  @property({ attribute: 'largura-direita' }) larguraDireita = '';
  @property({ attribute: 'label-esquerda' }) labelEsquerda = 'Menu';
  @property({ attribute: 'label-centro' }) labelCentro = 'Conteúdo';
  @property({ attribute: 'label-direita' }) labelDireita = 'Painel';
  @property({ attribute: 'painel-ativo' }) painelAtivo = 'centro';
  @state() private ativo = 'centro';
  protected willUpdate(m: PropertyValues) {
    if (m.has('painelAtivo')) this.ativo = this.painelAtivo || 'centro';
  }
  private aba(id: string, texto: string) {
    return html`<button role="tab" aria-selected=${this.ativo === id ? 'true' : 'false'} @click=${() => (this.ativo = id)}>${texto}</button>`;
  }
  render() {
    const estilo = `${this.larguraEsquerda ? `--esq:${this.larguraEsquerda};` : ''}${this.larguraDireita ? `--dir:${this.larguraDireita};` : ''}`;
    const col = (id: string) => html`<section class="col ${id} ${this.ativo === id ? 'ativa' : ''}"><slot name=${id}></slot></section>`;
    return html`<div class="abas" role="tablist">${this.aba('esquerda', this.labelEsquerda)}${this.aba('centro', this.labelCentro)}${this.aba('direita', this.labelDireita)}</div>
      <div class="grade" style=${estilo}>${col('esquerda')}${col('centro')}${col('direita')}</div>`;
  }
}

@customElement('mi-2x1')
export class Mi2x1 extends LitElement {
  static styles = [base, painel, css`
    :host { display: flex; flex-direction: column; flex: 1 1 0; min-height: 0; min-width: 0; }
    .grade { display: grid; grid-template-columns: minmax(0, 2fr) minmax(0, 1fr); gap: var(--gap, 16px); flex: 1 1 0; min-height: 0; }
    .grade.so { grid-template-columns: minmax(0, 1fr); }
    @media (max-width: 900px) { .grade { grid-template-columns: minmax(0, 1fr); gap: 12px; } }
  `];
  @state() private temDireita = false;
  private conferir = () => {
    this.temDireita = !!this.querySelector(':scope > [slot="direita"], :scope > [slot="direita-topo"]');
  };
  render() {
    return html`<div class="grade ${this.temDireita ? '' : 'so'}">
      <section class="col"><slot name="esquerda" @slotchange=${this.conferir}></slot></section>
      <section class="col" ?hidden=${!this.temDireita}><slot name="direita-topo" @slotchange=${this.conferir}></slot><slot name="direita" @slotchange=${this.conferir}></slot></section>
    </div>`;
  }
  firstUpdated() { this.conferir(); }
}

// ───────────────────────────── Texto ─────────────────────────────

@customElement('mi-prosa')
export class MiProsa extends LitElement {
  static styles = [base, css`
    :host { display: block; min-width: 0; font: 400 12.5px/18px var(--font-body); color: var(--text-1); overflow-wrap: break-word; }
    :host([inline]) { display: inline; }
    :host([papel='titulo']) { font: 500 var(--mi-titulo, 20px)/1.2 var(--font-display); }
    :host([papel='secao']) { font: 500 9px/12px var(--font-mono); letter-spacing: .12em; text-transform: uppercase; color: var(--text-3); }
    :host([papel='secundario']) { font-size: 11px; line-height: 15px; color: var(--text-2); }
    :host([papel='dica']) { font-size: 11px; line-height: 15px; color: var(--text-3); }
    :host([papel='erro']) { color: var(--pink); }
    :host([papel='alerta']) { color: var(--amber); }
    :host([papel='sucesso']) { color: var(--teal); }
    :host([papel='mono']) { font: 400 10.5px/17px var(--font-mono); color: var(--text-2); }
    :host([papel='id']) { font: 500 10.5px/17px var(--font-mono); }
    :host([truncar]) { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    :host([pre]) { white-space: pre-wrap; }
    ::slotted(a) { color: var(--teal); }
    ::slotted(code) { font: 400 10.5px/17px var(--font-mono); background: var(--surface-2); border-radius: 6px; padding: 1px 5px; }
    ::slotted(strong), ::slotted(b) { font-weight: 600; }
  `];
  render() { return html`<slot></slot>`; }
}

// ───────────────────────────── Botões ─────────────────────────────

@customElement('mi-botao')
export class MiBotao extends LitElement {
  static styles = [base, css`
    :host { display: inline-flex; min-width: 0; vertical-align: middle; }
    :host([bloco]) { display: flex; width: 100%; }
    :host([desabilitado]), :host([carregando]) { pointer-events: none; }
    .b { display: inline-flex; align-items: center; justify-content: center; gap: 6px; height: 32px; padding: 0 16px; border-radius: var(--r-pill); border: 1px solid transparent;
      background: var(--teal); color: var(--on-accent); font: 600 12px/16px var(--font-body); white-space: nowrap; cursor: pointer; text-decoration: none; min-width: 0; max-width: 100%; }
    :host([bloco]) .b { width: 100%; }
    .b:hover { background: color-mix(in srgb, var(--teal) 86%, white); }
    .b[disabled], .b[aria-disabled='true'] { opacity: .4; cursor: default; }
    .t { overflow: hidden; text-overflow: ellipsis; }
    .ic { font-size: 14px; line-height: 1; }
    .gira { width: 12px; height: 12px; border-radius: 50%; border: 1.5px solid currentColor; border-right-color: transparent; animation: gira 0.9s linear infinite; }
    @keyframes gira { to { transform: rotate(360deg); } }
    @media (prefers-reduced-motion: reduce) { .gira { animation: none; } }

    /* Ação rápida: pílula de contorno de 28 px. */
    :host([variante='secundario']) .b { height: 28px; padding: 0 12px; background: rgba(14, 7, 24, .55); border-color: var(--border-strong); color: var(--text-1); font-weight: 500; }
    :host([variante='secundario']) .b:hover { background: var(--surface-2); }
    :host([variante='perigo']) .b { height: 28px; padding: 0 12px; background: color-mix(in srgb, var(--pink) 14%, transparent); border-color: color-mix(in srgb, var(--pink) 40%, transparent); color: var(--pink); font-weight: 500; }
    :host([variante='perigo']) .b:hover { border-color: var(--pink); }
    :host([variante='sucesso']) .b { height: 28px; padding: 0 12px; background: color-mix(in srgb, var(--teal) 14%, transparent); border-color: color-mix(in srgb, var(--teal) 40%, transparent); color: var(--teal); font-weight: 500; }
    :host([variante='texto']) .b { height: 28px; padding: 0 4px; background: transparent; color: var(--teal); font-weight: 500; }
    :host([variante='texto']) .b:hover { color: color-mix(in srgb, var(--teal) 80%, white); }
    :host([variante='fantasma']) .b { height: 28px; padding: 0 8px; background: transparent; color: inherit; font-weight: 500; }
    :host([variante='fantasma']) .b:hover { background: var(--surface-2); }

    /* Botão pequeno: pílula de 20 px, mono em maiúsculas. */
    :host([pequeno]) .b { height: 20px; padding: 0 8px; gap: 4px; font: 600 8.5px/10px var(--font-mono); letter-spacing: .10em; text-transform: uppercase; }
    :host([pequeno]) .ic { font-size: 10px; }
    :host([pequeno][variante='secundario']) .b, :host([pequeno][variante='fantasma']) .b { background: transparent; border-color: var(--border-strong); color: var(--text-1); }
    :host([pequeno][variante='secundario']) .b:hover, :host([pequeno][variante='fantasma']) .b:hover { background: var(--surface-2); }

    /* Botão de ícone: círculo de 28 px com borda de 1 px (o primário é o "+" turquesa). */
    :host([so-icone]) .b { width: 28px; height: 28px; padding: 0; border-radius: 50%; }
    :host([so-icone][pequeno]) .b { width: 24px; height: 24px; }
    :host([so-icone][variante='secundario']) .b, :host([so-icone][variante='fantasma']) .b, :host([so-icone][variante='texto']) .b { background: transparent; border-color: var(--border); color: var(--text-1); }
    :host([so-icone][variante='secundario']) .b:hover, :host([so-icone][variante='fantasma']) .b:hover, :host([so-icone][variante='texto']) .b:hover { background: var(--surface-2); border-color: var(--border-strong); }
    :host([so-icone]) .t { display: none; }
    @media (max-width: 799px) { .b, :host([pequeno]) .b { min-height: 32px; } }
  `];
  static shadowRootOptions = { ...LitElement.shadowRootOptions, delegatesFocus: true };
  @property({ reflect: true }) variante = 'primario';
  @property({ type: Boolean, reflect: true }) pequeno = false;
  @property({ type: Boolean, reflect: true }) compacto = false;
  @property({ type: Boolean, reflect: true }) desabilitado = false;
  @property({ type: Boolean, reflect: true }) carregando = false;
  @property({ type: Boolean, reflect: true }) bloco = false;
  @property() icone = '';
  @property() href = '';
  @property({ attribute: 'arialabel' }) ariaLabel: string | null = null;
  @property({ type: Boolean, reflect: true, attribute: 'so-icone' }) soIcone = false;

  private conferirTexto = (e?: Event) => {
    const slot = (e?.target as HTMLSlotElement | undefined) ?? this.shadowRoot?.querySelector('slot');
    const temTexto = !!slot?.assignedNodes({ flatten: true }).some((n) => (n.nodeType === 3 ? !!n.textContent?.trim() : n.nodeType === 1));
    this.soIcone = !temTexto;
  };
  firstUpdated() { this.conferirTexto(); }

  /** Link interno: o clique simples navega dentro da SPA; com modificador, botão do meio ou endereço de fora, é do navegador. */
  private aoClicarLink = (e: MouseEvent) => {
    if (this.desabilitado || this.carregando) return e.preventDefault();
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    let destino: URL;
    try { destino = new URL(this.href, window.location.href); } catch { return; }
    if (destino.origin !== window.location.origin) return;
    e.preventDefault();
    urbiVerso.navegar(`${destino.pathname}${destino.search}${destino.hash}`);
  };

  render() {
    const parado = this.desabilitado || this.carregando;
    const dentro = html`${this.carregando ? html`<span class="gira" aria-hidden="true"></span>` : icone(this.icone)}<span class="t"><slot @slotchange=${this.conferirTexto}></slot></span>`;
    const externo = !!this.href && /^[a-z][a-z0-9+.-]*:/i.test(this.href) && !this.href.startsWith(window.location.origin);
    return this.href
      ? html`<a class="b" href=${this.href} aria-label=${this.ariaLabel ?? nothing} aria-disabled=${parado ? 'true' : nothing}
          target=${externo ? '_blank' : nothing} rel=${externo ? 'noopener noreferrer' : nothing} @click=${this.aoClicarLink}>${dentro}</a>`
      : html`<button class="b" type="button" ?disabled=${parado} aria-label=${this.ariaLabel ?? nothing} aria-busy=${this.carregando ? 'true' : nothing}>${dentro}</button>`;
  }
}

@customElement('mi-botao-alternar')
export class MiBotaoAlternar extends LitElement {
  static styles = [base, css`
    :host { display: inline-flex; }
    button { display: inline-flex; align-items: center; justify-content: center; gap: 6px; height: 28px; min-width: 28px; padding: 0 10px; border-radius: var(--r-pill); border: 1px solid var(--border);
      background: var(--surface-2); color: var(--text-2); font: 500 12px/16px var(--font-body); cursor: pointer; }
    button:hover { border-color: var(--border-strong); }
    button[aria-pressed='true'] { background: var(--teal); border-color: var(--teal); color: var(--on-accent); }
    button[disabled] { opacity: .4; cursor: default; }
    .ic { font-size: 14px; }
  `];
  @property({ type: Boolean, reflect: true }) ligado = false;
  @property({ type: Boolean, reflect: true }) desabilitado = false;
  @property() icone = '';
  private alternar = () => {
    if (this.desabilitado) return;
    this.ligado = !this.ligado;
    emitir(this, 'urbi:botao-alternar-change', this.ligado);
  };
  render() {
    return html`<button type="button" aria-pressed=${this.ligado ? 'true' : 'false'} aria-label=${this.getAttribute('aria-label') ?? nothing} ?disabled=${this.desabilitado} @click=${this.alternar}>${icone(this.icone)}<slot></slot></button>`;
  }
}

@customElement('mi-chips-atalho')
export class MiChipsAtalho extends LitElement {
  static styles = [base, css`
    :host { display: flex; flex-wrap: wrap; gap: 4px; min-width: 0; }
    button { height: 22px; padding: 0 10px; border-radius: var(--r-pill); border: 0; background: var(--surface-2); color: var(--text-2); font: 500 11px/22px var(--font-body); white-space: nowrap; cursor: pointer; }
    button:hover { background: var(--surface-3); color: var(--text-1); }
    button[aria-selected='true'] { background: var(--teal); color: var(--on-accent); }
    @media (max-width: 799px) { button { height: 32px; padding: 0 14px; } }
  `];
  @property({ attribute: false }) opcoes: { id: string; rotulo: string }[] = [];
  @property() ativo = '';
  private escolher(id: string) {
    this.ativo = id;
    emitir(this, 'urbi:chip-atalho:click', { id });
  }
  render() {
    return html`${(this.opcoes ?? []).map((o) => html`<button type="button" role="tab" aria-selected=${String(o.id) === String(this.ativo) ? 'true' : 'false'} @click=${() => this.escolher(o.id)}>${o.rotulo}</button>`)}`;
  }
}

@customElement('mi-abas')
export class MiAbas extends LitElement {
  static styles = [base, css`
    :host { display: flex; flex-direction: column; gap: 12px; min-width: 0; min-height: 0; }
    .barra { display: flex; flex-wrap: wrap; gap: 4px; }
    button { display: inline-flex; align-items: center; gap: 6px; height: 22px; padding: 0 10px; border-radius: var(--r-pill); border: 0; background: var(--surface-2); color: var(--text-2); font: 500 11px/22px var(--font-body); cursor: pointer; }
    button:hover { background: var(--surface-3); color: var(--text-1); }
    button[aria-selected='true'] { background: var(--teal); color: var(--on-accent); }
    .ic { font-size: 11px; }
    @media (max-width: 799px) { button { height: 32px; padding: 0 14px; } }
  `];
  @property({ attribute: false }) abas: { id: string; label: string; icone?: string }[] = [];
  @property() ativa = '';
  private escolher(id: string) {
    emitir(this, 'urbi:aba-selecionar', { id });
  }
  render() {
    const ativa = this.ativa || this.abas?.[0]?.id || '';
    return html`<div class="barra" role="tablist">${(this.abas ?? []).map(
      (a) => html`<button type="button" role="tab" aria-selected=${a.id === ativa ? 'true' : 'false'} @click=${() => this.escolher(a.id)}>${icone(a.icone)}${a.label}</button>`,
    )}</div><slot name=${ativa}></slot>`;
  }
}

@customElement('mi-dropdown')
export class MiDropdown extends LitElement {
  static styles = [base, css`
    :host { display: inline-flex; position: relative; }
    :host([bloco]) { display: flex; }
    .trigger { display: inline-flex; }
    .menu { position: fixed; z-index: 1000; min-width: 190px; max-width: min(320px, calc(100vw - 16px)); max-height: 60vh; overflow-y: auto; padding: 4px; background: var(--surface-2); border: 1px solid var(--border-strong); border-radius: var(--r-inner); }
    .menu[hidden] { display: none; }
  `];
  @property({ type: Boolean, reflect: true }) aberto = false;
  @property({ type: Boolean }) flutuante = false;
  @property({ type: Boolean, reflect: true }) desabilitado = false;
  @state() private pos = '';
  private alternar = () => {
    if (this.desabilitado) return;
    this.aberto = !this.aberto;
  };
  private fora = (e: Event) => {
    if (!e.composedPath().includes(this)) this.aberto = false;
  };
  private tecla = (e: KeyboardEvent) => {
    if (e.key === 'Escape') this.aberto = false;
  };
  private fechar = () => (this.aberto = false);
  private posicionar() {
    const r = this.getBoundingClientRect();
    const paraDireita = r.left + 200 > window.innerWidth;
    const abaixo = window.innerHeight - r.bottom > 220 || r.top < 220;
    this.pos = `${paraDireita ? `right:${Math.max(8, window.innerWidth - r.right)}px` : `left:${Math.max(8, r.left)}px`};${abaixo ? `top:${r.bottom + 4}px` : `bottom:${window.innerHeight - r.top + 4}px`}`;
  }
  protected willUpdate(m: PropertyValues) {
    if (this.desabilitado && this.aberto) this.aberto = false;
    if (m.has('aberto')) {
      if (this.aberto) {
        this.posicionar();
        document.addEventListener('click', this.fora, true);
        document.addEventListener('keydown', this.tecla);
        window.addEventListener('resize', this.fechar);
        window.addEventListener('scroll', this.fechar, true);
      } else this.soltar();
    }
  }
  private soltar() {
    document.removeEventListener('click', this.fora, true);
    document.removeEventListener('keydown', this.tecla);
    window.removeEventListener('resize', this.fechar);
    window.removeEventListener('scroll', this.fechar, true);
  }
  disconnectedCallback() {
    super.disconnectedCallback();
    this.soltar();
  }
  render() {
    return html`<div class="trigger" aria-disabled=${this.desabilitado ? 'true' : nothing} @click=${this.alternar}><slot name="trigger"></slot></div>
      <div class="menu rola" role="menu" style=${this.pos} ?hidden=${!this.aberto} @urbi:dropdown-select=${this.fechar}><slot name="menu"></slot></div>`;
  }
}

@customElement('mi-dropdown-item')
export class MiDropdownItem extends LitElement {
  static styles = [base, css`
    :host { display: block; }
    button { display: flex; align-items: center; gap: 8px; width: 100%; min-height: 32px; padding: 6px 10px; border: 0; border-radius: var(--r-inner); background: transparent; color: var(--text-1); font: 500 12px/16px var(--font-body); text-align: left; cursor: pointer; }
    button:hover { background: var(--surface-3); }
    :host([perigo]) button { color: var(--pink); }
    .ic { font-size: 14px; color: var(--text-2); }
    :host([perigo]) .ic { color: var(--pink); }
    @media (max-width: 799px) { button { min-height: 44px; } }
  `];
  @property() icone = '';
  @property({ type: Boolean, reflect: true }) perigo = false;
  render() {
    return html`<button type="button" role="menuitem" @click=${() => emitir(this, 'urbi:dropdown-select')}>${icone(this.icone)}<span><slot></slot></span></button>`;
  }
}

// ───────────────────────────── Superfícies ─────────────────────────────

@customElement('mi-card')
export class MiCard extends LitElement {
  static styles = [base, css`
    :host { display: flex; flex-direction: column; gap: var(--mi-card-gap, 16px); min-width: 0; overflow: hidden;
      background: var(--mi-card-bg, var(--surface-1)); border: 1px solid var(--border); border-radius: var(--mi-card-raio, var(--r-card)); padding: var(--mi-card-pad, var(--pad-card)); }
    :host([expandir]) { overflow-y: auto; scrollbar-width: thin; scrollbar-color: rgba(255, 255, 255, .25) transparent; }
    :host([tom='rosa']) { background: var(--grad-pink); border-color: rgba(255, 79, 160, .40); }
    :host([tom='turquesa']) { background: var(--grad-teal); border-color: rgba(46, 230, 197, .45); }
    :host([tom='ambar']) { background: var(--grad-amber); border-color: rgba(245, 185, 66, .40); }
    :host([tom='violeta']) { background: var(--grad-violet); border-color: rgba(167, 139, 250, .40); }
    :host([clicavel]), :host([selecionavel]) { cursor: pointer; transition: background-color .15s ease-out, border-color .15s ease-out; }
    :host([clicavel]:hover), :host([selecionavel]:hover) { border-color: var(--border-strong); }
    :host([aria-checked='true']), :host([selecionado]) { background: var(--surface-3); border-color: var(--border-strong); }
    :host([aria-disabled='true']), :host([desabilitado]) { opacity: .4; cursor: default; }
    :host(:focus-visible) { outline: 2px solid var(--teal); outline-offset: 2px; }
    slot { --mi-card-bg: var(--surface-2); --mi-card-raio: 10px; --mi-card-pad: 12px; --mi-card-gap: 10px; --mi-titulo-card: 15px; --mi-titulo: 15px; }
    :host([tom]) slot { --mi-card-bg: rgba(14, 7, 24, .35); }
    .cabeca { display: flex; align-items: center; justify-content: space-between; gap: 10px; min-width: 0; }
    .cabeca[hidden], .detalhe[hidden] { display: none; }
    .titulo { display: flex; align-items: center; gap: 8px; min-width: 0; font: 500 var(--mi-titulo-card, 20px)/1.2 var(--font-display); color: var(--text-1); }
    .titulo span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .cabeca .titulo { flex: 1 1 auto; }
    .acoes { min-width: 0; }
    .ic { font-size: 14px; color: var(--pink); flex: none; }
    :host([aria-checked='true']) .ic { color: var(--teal); }
    .acoes { display: flex; align-items: center; gap: 8px; flex: none; }
    .seta { width: 28px; height: 28px; border-radius: 50%; border: 1px solid var(--border); background: transparent; color: var(--text-1); cursor: pointer; display: inline-flex; align-items: center; justify-content: center; }
    .seta:hover { background: var(--surface-2); border-color: var(--border-strong); }
    .seta urbi-icone { font-size: 11px; }
    .detalhe { display: flex; flex-direction: column; gap: 10px; border-top: 1px solid rgba(255, 255, 255, .10); padding-top: 10px; }
    .rodape { border-top: 1px solid rgba(255, 255, 255, .10); padding-top: 10px; font: 400 11px/15px var(--font-body); color: var(--text-2); margin-top: auto; }
    .rodape[hidden] { display: none; }
    ::slotted([expandir]) { flex: 1 1 0; min-height: 0; }
    @media (max-width: 799px) { :host { padding: var(--mi-card-pad, 16px); } }
  `];
  @property() titulo = '';
  @property() icone = '';
  @property({ type: Boolean, reflect: true }) clicavel = false;
  @property({ type: Boolean, reflect: true }) selecionavel = false;
  @property({ type: Boolean, reflect: true }) selecionado = false;
  @property({ type: Boolean, reflect: true }) desabilitado = false;
  @property() motivo = '';
  @state() private temAcoes = false;
  @state() private temDetalhe = false;
  @state() private temRodape = false;
  @state() private aberto = false;

  connectedCallback() {
    super.connectedCallback();
    this.addEventListener('click', this.aoClicar);
  }
  disconnectedCallback() {
    super.disconnectedCallback();
    this.removeEventListener('click', this.aoClicar);
  }
  private aoClicar = (e: Event) => {
    if (e.composedPath().some((n) => n instanceof Element && (n.getAttribute('slot') === 'acoes' || n.classList?.contains('seta')))) return;
    if (this.clicavel || (this.selecionavel && !this.desabilitado)) {
      // O clique vem do próprio card; um card clicável dentro de outro não dispara o de fora.
      if (e.composedPath().find((n) => n instanceof MiCard && (n.clicavel || n.selecionavel)) !== this) return;
      this.dispatchEvent(new CustomEvent('urbi:card-click', { bubbles: true, composed: true }));
    }
  };
  private conferir = () => {
    this.temAcoes = !!this.querySelector(':scope > [slot="acoes"]');
    this.temDetalhe = !!this.querySelector(':scope > [slot="detalhe"]');
    this.temRodape = !!this.querySelector(':scope > [slot="rodape"]');
  };
  firstUpdated() { this.conferir(); }
  render() {
    const cabeca = !!this.titulo || !!this.icone || this.temAcoes || this.temDetalhe;
    return html`<div class="cabeca" ?hidden=${!cabeca}>
        <div class="titulo">${icone(this.icone)}<span>${this.titulo}</span></div>
        <div class="acoes"><slot name="acoes" @slotchange=${this.conferir}></slot>${this.temDetalhe
          ? html`<button class="seta" type="button" aria-expanded=${this.aberto ? 'true' : 'false'} aria-label=${this.aberto ? 'Recolher' : 'Expandir'} @click=${() => (this.aberto = !this.aberto)}>
              <urbi-icone classe=${this.aberto ? 'fa-solid fa-chevron-up' : 'fa-solid fa-chevron-down'}></urbi-icone></button>`
          : nothing}</div>
      </div>
      <slot></slot>
      ${this.motivo ? html`<mi-prosa papel="dica">${this.motivo}</mi-prosa>` : nothing}
      <div class="detalhe" ?hidden=${!this.temDetalhe || !this.aberto}><slot name="detalhe" @slotchange=${this.conferir}></slot></div>
      <div class="rodape" ?hidden=${!this.temRodape}><slot name="rodape" @slotchange=${this.conferir}></slot></div>`;
  }
}

@customElement('mi-badge')
export class MiBadge extends LitElement {
  static styles = [base, css`
    :host { display: inline-flex; align-items: center; height: 16px; padding: 0 6px; border-radius: var(--r-pill); font: 600 8.5px/10px var(--font-mono); letter-spacing: .10em; text-transform: uppercase;
      white-space: nowrap; flex: none; --c: var(--text-2); color: var(--c); background: color-mix(in srgb, var(--c) 14%, transparent); border: 1px solid color-mix(in srgb, var(--c) 40%, transparent); }
    :host([quebra-linha]) { height: auto; min-height: 16px; padding: 2px 6px; white-space: normal; overflow-wrap: anywhere; flex: 0 1 auto; min-width: 0; line-height: 11px; border-radius: 8px; }
    :host([interativo]) { cursor: pointer; transition: border-color .15s ease-out, background-color .15s ease-out; }
    :host([interativo]:hover) { border-color: var(--c); }
    :host(:focus-visible) { outline: 2px solid var(--teal); outline-offset: 2px; }
  `];
  @property({ reflect: true }) cor = 'padrao';
  @property({ type: Boolean, reflect: true }) interativo = false;
  @property({ type: Boolean, reflect: true }) ativo = false;
  private tecla = (e: KeyboardEvent) => {
    if (!this.interativo || (e.key !== 'Enter' && e.key !== ' ')) return;
    e.preventDefault();
    this.click();
  };
  connectedCallback() {
    super.connectedCallback();
    this.addEventListener('keydown', this.tecla);
  }
  disconnectedCallback() {
    super.disconnectedCallback();
    this.removeEventListener('keydown', this.tecla);
  }
  protected updated() {
    this.style.setProperty('--c', ACENTO[this.cor] ?? ACENTO.padrao);
    if (this.interativo) {
      this.setAttribute('role', 'button');
      this.tabIndex = 0;
      this.setAttribute('aria-pressed', this.ativo ? 'true' : 'false');
    }
  }
  render() { return html`<slot></slot>`; }
}

const ICONE_BANNER: Record<string, string> = {
  info: 'fa-solid fa-circle-info', alerta: 'fa-solid fa-triangle-exclamation', erro: 'fa-solid fa-circle-exclamation', sucesso: 'fa-solid fa-circle-check',
};

@customElement('mi-banner')
export class MiBanner extends LitElement {
  static styles = [base, css`
    :host { display: flex; align-items: flex-start; flex-wrap: wrap; gap: 8px 10px; padding: 10px 12px; border-radius: var(--r-inner); --c: var(--violet);
      background: color-mix(in srgb, var(--c) 14%, transparent); border: 1px solid color-mix(in srgb, var(--c) 40%, transparent); color: var(--text-1); font: 400 12.5px/18px var(--font-body); min-width: 0; }
    :host([variante='alerta']) { --c: var(--amber); }
    :host([variante='erro']) { --c: var(--pink); }
    :host([variante='sucesso']) { --c: var(--teal); }
    .ic { font-size: 14px; color: var(--c); line-height: 18px; flex: none; }
    .texto { flex: 1 1 180px; min-width: 0; }
    .acao { display: flex; align-items: center; gap: 8px; margin-left: auto; }
    .x { width: 20px; height: 20px; border-radius: 50%; border: 0; background: transparent; color: var(--text-2); cursor: pointer; display: inline-flex; align-items: center; justify-content: center; }
    .x:hover { color: var(--text-1); background: rgba(255, 255, 255, .10); }
    .x urbi-icone { font-size: 11px; }
    ::slotted(a) { color: var(--teal); }
  `];
  @property({ reflect: true }) variante = 'info';
  @property() icone = '';
  @property({ type: Boolean }) fechavel = false;
  render() {
    return html`${icone(this.icone || ICONE_BANNER[this.variante] || ICONE_BANNER.info)}<div class="texto"><slot></slot></div>
      <div class="acao"><slot name="acao"></slot>${this.fechavel
        ? html`<button class="x" type="button" aria-label="Fechar" @click=${() => emitir(this, 'urbi:banner-fechar')}><urbi-icone classe="fa-solid fa-xmark"></urbi-icone></button>`
        : nothing}</div>`;
  }
}

@customElement('mi-modal')
export class MiModal extends LitElement {
  static styles = [base, css`
    :host { position: fixed; inset: 0; z-index: 900; display: flex; align-items: center; justify-content: center; padding: 16px; background: rgba(14, 7, 24, .72); }
    .painel { display: flex; flex-direction: column; gap: 16px; width: 100%; max-height: calc(100vh - 32px); overflow-y: auto; background: var(--surface-1); border: 1px solid var(--border-strong); border-radius: var(--r-card); padding: var(--pad-card); }
    .cabeca { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
    h2 { margin: 0; font: 500 20px/24px var(--font-display); color: var(--text-1); }
    .x { width: 28px; height: 28px; border-radius: 50%; border: 1px solid var(--border); background: transparent; color: var(--text-1); cursor: pointer; display: inline-flex; align-items: center; justify-content: center; flex: none; }
    .x:hover { background: var(--surface-2); border-color: var(--border-strong); }
    .x urbi-icone { font-size: 12px; }
    slot { --mi-card-bg: var(--surface-2); --mi-card-raio: 10px; --mi-card-pad: 12px; --mi-card-gap: 10px; --mi-titulo-card: 15px; --mi-hosp-pad: 0px; }
    .corpo { display: flex; flex-direction: column; gap: 12px; min-width: 0; }
  `];
  @property() title = '';
  @property({ attribute: 'maxwidth' }) maxWidth = '560px';
  @property({ type: Boolean, attribute: 'closeonbackdrop' }) closeOnBackdrop = true;
  @property({ type: Boolean, attribute: 'hideclose' }) hideClose = false;
  private fechar = () => emitir(this, 'urbi-modal:close');
  private tecla = (e: KeyboardEvent) => {
    if (e.key === 'Escape') this.fechar();
  };
  private fundo = (e: Event) => {
    if (e.target === this && this.closeOnBackdrop) this.fechar();
  };
  connectedCallback() {
    super.connectedCallback();
    document.addEventListener('keydown', this.tecla);
    this.addEventListener('click', this.fundo);
  }
  disconnectedCallback() {
    super.disconnectedCallback();
    document.removeEventListener('keydown', this.tecla);
    this.removeEventListener('click', this.fundo);
  }
  render() {
    return html`<div class="painel rola" role="dialog" aria-modal="true" aria-label=${this.title || nothing} title="" style=${`max-width:${this.maxWidth}`}>
      <div class="cabeca"><h2>${this.title}</h2>${this.hideClose ? nothing : html`<button class="x" type="button" aria-label="Fechar" @click=${this.fechar}><urbi-icone classe="fa-solid fa-xmark"></urbi-icone></button>`}</div>
      <div class="corpo"><slot></slot></div>
    </div>`;
  }
}

// ───────────────────────────── Dados ─────────────────────────────

@customElement('mi-kpi')
export class MiKpi extends LitElement {
  static styles = [base, rotulo, css`
    :host { display: flex; flex-direction: column; gap: 4px; min-width: 0; padding: 12px; background: var(--mi-kpi-bg, var(--surface-2)); border: 1px solid var(--border); border-radius: var(--r-inner); }
    .valor { font: 700 16px/20px var(--font-mono); color: var(--text-1); overflow-wrap: anywhere; }
    :host([destaque]) .valor { font: 400 36px/38px var(--font-display); letter-spacing: -.01em; }
    :host([variante='alerta']) .valor { color: var(--amber); }
    :host([variante='erro']) .valor { color: var(--pink); }
    :host([variante='sucesso']) .valor { color: var(--teal); }
    :host([solto]) { padding: 0; background: transparent; border: 0; }
    @media (max-width: 799px) { :host([destaque]) .valor { font-size: 32px; line-height: 34px; } }
  `];
  @property() rotulo = '';
  @property() valor: string | number = '';
  @property({ reflect: true }) variante = '';
  @property() formato = 'numero';
  render() {
    const v = typeof this.valor === 'number' && this.formato !== 'texto' ? this.valor.toLocaleString('pt-BR') : this.valor;
    return html`<div class="valor">${v}</div><div class="rotulo">${this.rotulo}</div>`;
  }
}

@customElement('mi-estado-vazio')
export class MiEstadoVazio extends LitElement {
  static styles = [base, css`
    :host { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 6px; padding: 24px 16px; text-align: center; min-width: 0; }
    .ic { font-size: 16px; color: var(--text-3); }
    .m { font: 400 15px/20px var(--font-display); color: var(--text-2); }
    .s { font: 400 11px/15px var(--font-body); color: var(--text-3); max-width: 420px; }
  `];
  @property() icone = '';
  @property() mensagem = '';
  @property() submensagem = '';
  render() {
    return html`${icone(this.icone)}<div class="m">${this.mensagem}</div>${this.submensagem ? html`<div class="s">${this.submensagem}</div>` : nothing}<slot></slot>`;
  }
}

@customElement('mi-spinner')
export class MiSpinner extends LitElement {
  static styles = css`
    :host { display: inline-block; width: 1em; height: 1em; vertical-align: -0.125em; border-radius: 50%; border: 1.5px solid var(--teal); border-right-color: transparent; animation: gira .9s linear infinite; box-sizing: border-box; }
    @keyframes gira { to { transform: rotate(360deg); } }
    @media (prefers-reduced-motion: reduce) { :host { animation: none; } }
  `;
  render() { return nothing; }
}

@customElement('mi-loading')
export class MiLoading extends LitElement {
  static styles = [base, css`
    :host { display: flex; align-items: center; justify-content: center; gap: 8px; padding: 24px 16px; font: 500 9px/12px var(--font-mono); letter-spacing: .12em; text-transform: uppercase; color: var(--text-3); }
    mi-spinner { font-size: 14px; }
  `];
  @property() mensagem = 'Carregando...';
  render() { return html`<mi-spinner></mi-spinner><span role="status">${this.mensagem}</span>`; }
}

@customElement('mi-bolinhas')
export class MiBolinhas extends LitElement {
  static styles = [base, css`
    :host { display: inline-flex; gap: 4px; align-items: center; }
    i { width: 8px; height: 8px; border-radius: 50%; background: var(--surface-3); border: 1px solid var(--border-strong); }
    i.cheia { background: var(--c, var(--teal)); border-color: transparent; }
  `];
  @property({ type: Number }) valor = 0;
  @property({ type: Number }) maximo = 10;
  @property() cor = '';
  @property({ type: Boolean }) glow = true;
  @property({ attribute: false }) estados: string[] = [];
  render() {
    if (this.estados?.length) {
      return html`${this.estados.map((e) => (e === 'vazio' ? html`<i></i>` : html`<i class="cheia" style=${`--c:${ACENTO[e] ?? (e.startsWith('var(--') ? e : 'var(--text-3)')}`}></i>`))}`;
    }
    const n = Math.max(0, Math.min(this.maximo, Math.round(this.valor)));
    return html`${Array.from({ length: this.maximo }, (_, i) => html`<i class=${i < n ? 'cheia' : ''} style=${this.cor ? `--c:${this.cor}` : ''}></i>`)}`;
  }
}

@customElement('mi-barra-progresso')
export class MiBarraProgresso extends LitElement {
  static styles = [base, css`
    :host { display: block; min-width: 40px; flex: 1 1 auto; }
    .trilho { display: flex; height: 6px; border-radius: var(--r-pill); background: var(--surface-3); overflow: hidden; }
    .seg { height: 100%; background: var(--c, var(--teal)); }
    .seg:last-child { border-radius: 0 var(--r-pill) var(--r-pill) 0; }
  `];
  @property({ type: Number }) valor = 0;
  @property() cor = '';
  @property() rotulo = '';
  @property({ attribute: false }) segmentos: { valor: number; rotulo?: string; cor?: string }[] = [];
  render() {
    const grampo = (v: unknown) => Math.max(0, Math.min(1, Number(v) || 0));
    const segs = this.segmentos?.length ? this.segmentos : [{ valor: this.valor, cor: this.cor }];
    let resto = 1;
    const partes = segs.map((s, i) => {
      const v = Math.min(grampo(s.valor), resto);
      resto -= v;
      return { v, cor: ACENTO[s.cor ?? ''] ?? ACENTO[`variante_${(i % 8) + 1}`], rotulo: s.rotulo };
    });
    const total = Math.round((1 - resto) * 100);
    return html`<div class="trilho" role="progressbar" aria-label=${this.rotulo || nothing} aria-valuemin="0" aria-valuemax="100" aria-valuenow=${total}>
      ${partes.map((p) => html`<div class="seg" title=${`${p.rotulo ? `${p.rotulo}: ` : ''}${Math.round(p.v * 100)}%`} style=${`width:${p.v * 100}%;--c:${p.cor}`}></div>`)}
    </div>`;
  }
}

@customElement('mi-avatar')
export class MiAvatar extends LitElement {
  static styles = [base, css`
    :host { display: inline-flex; flex: none; }
    .a { display: inline-flex; align-items: center; justify-content: center; width: var(--t, 32px); height: var(--t, 32px); border-radius: 50%; overflow: hidden; background: var(--surface-3); border: 1px solid var(--border-strong);
      color: var(--text-1); font: 600 calc(var(--t, 32px) * .32)/1 var(--font-mono); letter-spacing: .04em; }
    :host([quadro]) .a { border-radius: var(--r-inner); width: 100%; height: auto; aspect-ratio: 4 / 3; }
    img { width: 100%; height: 100%; object-fit: cover; display: block; }
    .ic { font-size: calc(var(--t, 32px) * .36); color: var(--text-3); }
  `];
  @property() nome = '';
  @property() foto = '';
  @property() tamanho = '32';
  @property() icone = '';
  @state() private falhou = '';
  render() {
    const iniciais = (this.nome || '').trim().split(/\s+/).filter(Boolean).map((p) => p[0]).filter((_, i, a) => i === 0 || i === a.length - 1).join('').toUpperCase().slice(0, 2);
    const comFoto = !!this.foto && this.falhou !== this.foto;
    // Capa de imóvel (avatar de 112 px ou mais): quadro de cantos de 10 px no lugar do círculo.
    this.toggleAttribute('quadro', Number(this.tamanho) >= 112);
    return html`<span class="a" style=${`--t:${Number(this.tamanho) || 32}px`} role="img" aria-label=${this.nome || nothing}>
      ${comFoto ? html`<img src=${this.foto} alt="" @error=${() => (this.falhou = this.foto)} />` : this.icone ? icone(this.icone) : html`<span aria-hidden="true">${iniciais}</span>`}
    </span>`;
  }
}

@customElement('mi-lista')
export class MiLista extends LitElement {
  static styles = [base, css`
    :host { display: flex; flex-direction: column; min-width: 0; }
    .item { display: flex; align-items: center; gap: 10px; min-width: 0; padding: 10px 0; border: 1px solid transparent; border-radius: var(--r-inner); }
    .item > .c { flex: 1 1 0; min-width: 0; }
    :host([separador]) .item + .item { border-top-color: rgba(255, 255, 255, .10); border-radius: 0; }
    :host([clicavel]) .item { cursor: pointer; padding: 10px; }
    :host([clicavel][separador]) .item + .item { border-radius: var(--r-inner); border-top-color: transparent; }
    :host([clicavel]) .item:hover { background: var(--surface-2); }
    :host([clicavel]) .item[aria-current='true'] { background: var(--surface-3); border-color: var(--border-strong); }
    .dot { width: 6px; height: 6px; border-radius: 50%; flex: none; }
    .vazio { font: 400 11px/15px var(--font-body); color: var(--text-3); padding: 10px 0; }
    @media (max-width: 799px) { :host([clicavel]) .item { min-height: 44px; } }
  `];
  @property({ attribute: false }) itens: unknown[] = [];
  @property({ attribute: false }) render_item?: (item: any, indice: number) => unknown;
  @property({ type: Boolean, reflect: true }) clicavel = false;
  @property({ type: Boolean, reflect: true }) separador = false;
  @property({ type: Boolean }) carregando = false;
  @property({ attribute: 'mensagem-vazio' }) mensagemVazio = '';
  @property({ attribute: false }) indicador?: (item: any, indice: number) => string;
  @property({ attribute: false }) itemAtivo?: (item: any, indice: number) => boolean;
  @property({ attribute: false }) classeItem?: (item: any, indice: number) => string;
  private clicar(item: unknown, indice: number) {
    if (this.clicavel) emitir(this, 'urbi:lista-click', { item, indice });
  }
  private tecla(e: KeyboardEvent, item: unknown, indice: number) {
    if (!this.clicavel || e.target !== e.currentTarget || (e.key !== 'Enter' && e.key !== ' ')) return;
    e.preventDefault();
    this.clicar(item, indice);
  }
  render() {
    if (this.carregando) return html`<mi-loading></mi-loading>`;
    const itens = this.itens ?? [];
    if (!itens.length) return this.mensagemVazio ? html`<div class="vazio">${this.mensagemVazio}</div>` : nothing;
    const PRESET: Record<string, string> = { online: 'var(--teal)', offline: 'var(--text-3)', ocupado: 'var(--pink)' };
    return html`${itens.map((item, i) => {
      const cor = this.indicador?.(item, i) ?? '';
      const ativo = this.itemAtivo ? this.itemAtivo(item, i) : !!cor && !!this.indicador && this.clicavel;
      return html`<div class="item ${this.classeItem?.(item, i) ?? ''}" role=${this.clicavel ? 'button' : nothing} tabindex=${this.clicavel ? '0' : nothing} aria-current=${ativo ? 'true' : nothing}
        @click=${() => this.clicar(item, i)} @keydown=${(e: KeyboardEvent) => this.tecla(e, item, i)}>
        ${this.indicador ? html`<span class="dot" style=${cor ? `background:${PRESET[cor] ?? 'var(--teal)'}` : ''}></span>` : nothing}
        <div class="c">${this.render_item ? this.render_item(item, i) : String(item)}</div>
      </div>`;
    })}`;
  }
}

interface ColunaTabela {
  id: string;
  label: string;
  valor?: (linha: any) => string;
  render?: (linha: any) => unknown;
  alinhamento?: 'esquerda' | 'centro' | 'direita';
  largura?: string;
  colapsarMobile?: boolean;
  semRotuloMobile?: boolean;
}

@customElement('mi-tabela')
export class MiTabela extends LitElement {
  static styles = [base, rotulo, css`
    :host { display: block; min-width: 0; }
    :host([expandir]) { display: flex; flex-direction: column; }
    .wrap { overflow-x: auto; min-height: 0; scrollbar-width: thin; scrollbar-color: rgba(255, 255, 255, .25) transparent; }
    :host([expandir]) .wrap { flex: 1 1 0; overflow: auto; }
    table { width: 100%; border-collapse: collapse; }
    th { text-align: left; padding: 0 12px 8px 0; white-space: nowrap; font: 500 9px/12px var(--font-mono); letter-spacing: .12em; text-transform: uppercase; color: var(--text-3); }
    td { height: 40px; padding: 6px 12px 6px 0; border-top: 1px solid rgba(255, 255, 255, .10); font: 400 12.5px/16px var(--font-body); color: var(--text-1); vertical-align: middle; }
    th:last-child, td:last-child { padding-right: 0; }
    .centro { text-align: center; }
    .direita { text-align: right; font-family: var(--font-mono); }
    :host([clicavel]) tbody tr { cursor: pointer; }
    :host([clicavel]) tbody tr:hover td { background: var(--surface-2); }
    .vazio { font: 400 11px/15px var(--font-body); color: var(--text-3); padding: 10px 0; }
    .rm { display: none; }
    @media (max-width: 600px) {
      :host([responsivo='multiline']) thead { display: none; }
      :host([responsivo='multiline']) tr { display: grid; grid-template-columns: 1fr 1fr; gap: 6px 12px; padding: 10px 0; border-top: 1px solid rgba(255, 255, 255, .10); }
      :host([responsivo='multiline']) td { height: auto; padding: 0; border: 0; text-align: left; }
      :host([responsivo='multiline']) td.cheia { grid-column: 1 / -1; }
      :host([responsivo='multiline']) .rm { display: block; margin-bottom: 2px; }
    }
  `];
  @property({ attribute: false }) colunas: ColunaTabela[] = [];
  @property({ attribute: false }) linhas: unknown[] = [];
  @property({ type: Boolean, reflect: true }) clicavel = false;
  @property({ type: Boolean }) carregando = false;
  @property({ attribute: 'mensagem-vazio' }) mensagemVazio = 'Nenhum registro.';
  @property({ reflect: true }) responsivo = '';
  private clicar(linha: unknown, indice: number) {
    if (this.clicavel) emitir(this, 'urbi:tabela-click', { linha, indice });
  }
  private tecla(e: KeyboardEvent, linha: unknown, indice: number) {
    if (!this.clicavel || e.target !== e.currentTarget || (e.key !== 'Enter' && e.key !== ' ')) return;
    e.preventDefault();
    this.clicar(linha, indice);
  }
  render() {
    if (this.carregando) return html`<mi-loading></mi-loading>`;
    const linhas = this.linhas ?? [];
    const colunas = this.colunas ?? [];
    if (!linhas.length) return html`<div class="vazio">${this.mensagemVazio}</div>`;
    const cel = (c: ColunaTabela, l: any) => (c.render ? c.render(l) : c.valor ? c.valor(l) : (l?.[c.id] ?? ''));
    const classe = (c: ColunaTabela) => `${c.alinhamento === 'direita' ? 'direita' : c.alinhamento === 'centro' ? 'centro' : ''} ${c.colapsarMobile ? 'cheia' : ''}`;
    return html`<div class="wrap"><table>
      <thead><tr>${colunas.map((c) => html`<th class=${classe(c)} style=${c.largura ? `width:${c.largura}` : ''}>${c.label}</th>`)}</tr></thead>
      <tbody>${linhas.map((l, i) => html`<tr tabindex=${this.clicavel ? '0' : nothing} @click=${() => this.clicar(l, i)} @keydown=${(e: KeyboardEvent) => this.tecla(e, l, i)}>
        ${colunas.map((c) => html`<td class=${classe(c)}>${c.semRotuloMobile || !c.label ? nothing : html`<div class="rotulo rm">${c.label}</div>`}${cel(c, l)}</td>`)}
      </tr>`)}</tbody>
    </table></div>`;
  }
}

// ───────────────────────────── Campos ─────────────────────────────

const campo = css`
  :host { display: flex; flex-direction: column; gap: 6px; min-width: 0; }
  label, .rot { font: 500 9px/12px var(--font-mono); letter-spacing: .12em; text-transform: uppercase; color: var(--text-3); }
  .req { color: var(--pink); }
  .caixa { position: relative; display: flex; align-items: center; min-width: 0; }
  input, select, textarea { width: 100%; min-width: 0; height: 36px; padding: 0 12px; border-radius: var(--r-inner); border: 1px solid var(--border); background: var(--surface-2); color: var(--text-1);
    font: 400 12.5px/1.3 var(--font-body); color-scheme: dark; }
  textarea { height: auto; padding: 9px 12px; resize: vertical; line-height: 18px; }
  input::placeholder, textarea::placeholder { color: var(--text-3); }
  input:hover, select:hover, textarea:hover { border-color: var(--border-strong); }
  input:focus, select:focus, textarea:focus { border-color: var(--teal); outline: none; }
  input:disabled, select:disabled, textarea:disabled { opacity: .4; }
  :host([erro]:not([erro=''])) input, :host([erro]:not([erro=''])) select, :host([erro]:not([erro=''])) textarea { border-color: var(--pink); }
  .erro { font: 400 11px/14px var(--font-body); color: var(--pink); }
  .caixa .ic { position: absolute; left: 12px; font-size: 12px; color: var(--text-3); pointer-events: none; }
  .caixa.com-icone input { padding-left: 32px; }
  input[type='color'] { width: 56px; padding: 3px; cursor: pointer; }
  select { appearance: none; padding-right: 30px; cursor: pointer;
    background-image: linear-gradient(45deg, transparent 50%, var(--text-2) 50%), linear-gradient(135deg, var(--text-2) 50%, transparent 50%);
    background-position: calc(100% - 16px) 15px, calc(100% - 11px) 15px; background-size: 5px 5px, 5px 5px; background-repeat: no-repeat; }
  select option { background: var(--surface-2); color: var(--text-1); }
  :host([em-linha]) { flex-direction: row; align-items: center; gap: 8px; }
  :host([em-linha]) select { height: 28px; border-radius: var(--r-pill); font-size: 12px; background-position: calc(100% - 16px) 11px, calc(100% - 11px) 11px; }
  @media (max-width: 799px) { input, select { height: 44px; } }
`;

const rotuloCampo = (texto: string, obrigatorio: boolean, para: string) =>
  texto ? html`<label for=${para}>${texto}${obrigatorio ? html` <span class="req" aria-hidden="true">*</span>` : nothing}</label>` : nothing;
const erroCampo = (erro: string) => (erro ? html`<div class="erro" role="alert">${erro}</div>` : nothing);

@customElement('mi-input')
export class MiInput extends LitElement {
  static styles = [base, campo];
  static shadowRootOptions = { ...LitElement.shadowRootOptions, delegatesFocus: true };
  @property() label = '';
  @property() valor = '';
  @property() tipo = 'text';
  @property() placeholder = '';
  @property() autocomplete = '';
  @property() pattern = '';
  @property({ type: Boolean }) obrigatorio = false;
  @property({ type: Boolean, reflect: true }) desabilitado = false;
  @property({ reflect: true }) erro = '';
  @property() icone = '';
  private mudar = (e: Event) => {
    this.valor = (e.target as HTMLInputElement).value;
    emitir(this, 'urbi:input-change', { valor: this.valor });
  };
  render() {
    return html`${rotuloCampo(this.label, this.obrigatorio, 'c')}
      <div class="caixa ${this.icone ? 'com-icone' : ''}">${icone(this.icone)}
        <input id="c" type=${this.tipo || 'text'} .value=${live(this.valor ?? '')} placeholder=${this.placeholder || nothing} autocomplete=${this.autocomplete || 'off'} pattern=${this.pattern || nothing}
          ?required=${this.obrigatorio} ?disabled=${this.desabilitado} aria-label=${this.label ? nothing : this.placeholder || nothing} aria-invalid=${this.erro ? 'true' : nothing} @input=${this.mudar} />
      </div>${erroCampo(this.erro)}`;
  }
}

@customElement('mi-textarea')
export class MiTextarea extends LitElement {
  static styles = [base, campo];
  static shadowRootOptions = { ...LitElement.shadowRootOptions, delegatesFocus: true };
  @property() label = '';
  @property() valor = '';
  @property() placeholder = '';
  @property({ type: Number }) rows = 4;
  @property({ type: Boolean }) obrigatorio = false;
  @property({ type: Boolean, reflect: true }) desabilitado = false;
  @property({ reflect: true }) erro = '';
  private mudar = (e: Event) => {
    this.valor = (e.target as HTMLTextAreaElement).value;
    emitir(this, 'urbi:input-change', { valor: this.valor });
  };
  render() {
    return html`${rotuloCampo(this.label, this.obrigatorio, 'c')}
      <textarea id="c" aria-label=${this.label || this.placeholder || nothing} class="rola" rows=${this.rows} .value=${live(this.valor ?? '')} placeholder=${this.placeholder || nothing} ?required=${this.obrigatorio} ?disabled=${this.desabilitado}
        aria-invalid=${this.erro ? 'true' : nothing} @input=${this.mudar}></textarea>${erroCampo(this.erro)}`;
  }
}

@customElement('mi-input-numero')
export class MiInputNumero extends LitElement {
  static styles = [base, campo];
  static shadowRootOptions = { ...LitElement.shadowRootOptions, delegatesFocus: true };
  @property() label = '';
  @property({ attribute: false }) valor: number | null = null;
  @property({ attribute: false }) min: number | null = null;
  @property({ attribute: false }) max: number | null = null;
  @property({ attribute: false }) step: number | null = null;
  @property() placeholder = '';
  @property({ type: Boolean }) obrigatorio = false;
  @property({ type: Boolean, reflect: true }) desabilitado = false;
  @property({ reflect: true }) erro = '';
  private mudar = (e: Event) => {
    const bruto = (e.target as HTMLInputElement).value;
    const n = bruto.trim() === '' ? NaN : Number(bruto);
    this.valor = Number.isFinite(n) ? n : null;
    emitir(this, 'urbi:input-numero-change', { valor: this.valor });
  };
  render() {
    return html`${rotuloCampo(this.label, this.obrigatorio, 'c')}
      <input id="c" aria-label=${this.label || this.placeholder || nothing} type="number" inputmode="decimal" .value=${live(this.valor === null || this.valor === undefined ? '' : String(this.valor))} min=${this.min ?? nothing} max=${this.max ?? nothing} step=${this.step ?? nothing}
        placeholder=${this.placeholder || nothing} ?required=${this.obrigatorio} ?disabled=${this.desabilitado} @input=${this.mudar} />${erroCampo(this.erro)}`;
  }
}

@customElement('mi-input-data')
export class MiInputData extends LitElement {
  static styles = [base, campo];
  static shadowRootOptions = { ...LitElement.shadowRootOptions, delegatesFocus: true };
  @property() label = '';
  @property() valor = '';
  @property() min = '';
  @property() max = '';
  @property({ type: Boolean }) obrigatorio = false;
  @property({ type: Boolean, reflect: true }) desabilitado = false;
  @property({ reflect: true }) erro = '';
  private mudar = (e: Event) => {
    this.valor = (e.target as HTMLInputElement).value;
    emitir(this, 'urbi:input-data-change', { valor: this.valor });
  };
  render() {
    return html`${rotuloCampo(this.label, this.obrigatorio, 'c')}
      <input id="c" aria-label=${this.label || nothing} type="date" .value=${live(this.valor ?? '')} min=${this.min || nothing} max=${this.max || nothing} ?required=${this.obrigatorio} ?disabled=${this.desabilitado} @input=${this.mudar} />${erroCampo(this.erro)}`;
  }
}

@customElement('mi-select')
export class MiSelect extends LitElement {
  static styles = [base, campo, css`
    .lista { position: absolute; z-index: 60; top: calc(100% + 4px); left: 0; right: 0; max-height: 240px; overflow-y: auto; padding: 4px; background: var(--surface-2); border: 1px solid var(--border-strong); border-radius: var(--r-inner); }
    .op { display: block; width: 100%; padding: 8px 10px; border: 0; border-radius: var(--r-inner); background: transparent; color: var(--text-1); font: 400 12.5px/16px var(--font-body); text-align: left; cursor: pointer; }
    .op:hover, .op[aria-selected='true'] { background: var(--surface-3); }
    .nada { padding: 8px 10px; font: 400 11px/15px var(--font-body); color: var(--text-3); }
  `];
  static shadowRootOptions = { ...LitElement.shadowRootOptions, delegatesFocus: true };
  @property() label = '';
  @property() valor = '';
  @property({ attribute: false }) opcoes: { valor: string; rotulo: string }[] = [];
  @property({ attribute: false }) grupos: { label: string; opcoes: { valor: string; rotulo: string }[] }[] = [];
  @property() placeholder = '';
  @property({ type: Boolean }) pesquisavel = false;
  @property({ type: Boolean }) obrigatorio = false;
  @property({ type: Boolean, reflect: true }) desabilitado = false;
  @property({ reflect: true }) erro = '';
  @state() private aberto = false;
  @state() private busca = '';

  private escolher(valor: string) {
    this.valor = valor;
    this.aberto = false;
    this.busca = '';
    emitir(this, 'urbi:select-change', { valor });
  }
  private fora = (e: Event) => {
    if (!e.composedPath().includes(this)) {
      this.aberto = false;
      this.busca = '';
    }
  };
  protected updated(m: PropertyValues) {
    if (!m.has('aberto' as keyof this)) return;
    if (this.aberto) document.addEventListener('click', this.fora, true);
    else document.removeEventListener('click', this.fora, true);
  }
  disconnectedCallback() {
    super.disconnectedCallback();
    document.removeEventListener('click', this.fora, true);
  }

  private pesquisa(): TemplateResult {
    const opcoes = this.opcoes ?? [];
    const atual = opcoes.find((o) => String(o.valor) === String(this.valor ?? ''));
    const termo = this.busca.trim().toLowerCase();
    const filtradas = termo ? opcoes.filter((o) => o.rotulo.toLowerCase().includes(termo)) : opcoes;
    return html`<div class="caixa">
      <input id="c" aria-label=${this.label || this.placeholder || nothing} role="combobox" aria-expanded=${this.aberto ? 'true' : 'false'} autocomplete="off" .value=${live(this.aberto ? this.busca : (atual?.rotulo ?? ''))} placeholder=${atual?.rotulo || this.placeholder || nothing}
        ?disabled=${this.desabilitado} @focus=${() => (this.aberto = true)} @click=${() => (this.aberto = true)}
        @input=${(e: Event) => { this.busca = (e.target as HTMLInputElement).value; this.aberto = true; }}
        @keydown=${(e: KeyboardEvent) => { if (e.key === 'Escape') { this.aberto = false; this.busca = ''; } else if (e.key === 'Enter' && this.aberto && filtradas[0]) { e.preventDefault(); this.escolher(filtradas[0].valor); } }} />
      ${this.aberto
        ? html`<div class="lista rola" role="listbox">
            ${this.placeholder && !termo && !opcoes.some((o) => o.valor === '') ? html`<button type="button" class="op" role="option" aria-selected=${!this.valor ? 'true' : 'false'} @click=${() => this.escolher('')}>${this.placeholder}</button>` : nothing}
            ${filtradas.length
              ? filtradas.map((o) => html`<button type="button" class="op" role="option" aria-selected=${String(o.valor) === String(this.valor ?? '') ? 'true' : 'false'} @click=${() => this.escolher(o.valor)}>${o.rotulo}</button>`)
              : html`<div class="nada">Nada encontrado</div>`}
          </div>`
        : nothing}
    </div>`;
  }

  render() {
    const opcoes = this.opcoes ?? [];
    const valor = String(this.valor ?? '');
    const op = (o: { valor: string; rotulo: string }) => html`<option value=${o.valor} ?selected=${String(o.valor) === valor}>${o.rotulo}</option>`;
    const todas = this.grupos?.length ? this.grupos.flatMap((g) => g.opcoes) : opcoes;
    const comVazio = !!this.placeholder && !todas.some((o) => String(o.valor) === '');
    return html`${rotuloCampo(this.label, this.obrigatorio, 'c')}
      ${this.pesquisavel
        ? this.pesquisa()
        : html`<select id="c" aria-label=${this.label || this.placeholder || nothing} ?required=${this.obrigatorio} ?disabled=${this.desabilitado} aria-invalid=${this.erro ? 'true' : nothing} @change=${(e: Event) => this.escolher((e.target as HTMLSelectElement).value)}>
            ${comVazio ? html`<option value="" ?selected=${valor === ''}>${this.placeholder}</option>` : nothing}
            ${this.grupos?.length ? this.grupos.map((g) => html`<optgroup label=${g.label}>${g.opcoes.map(op)}</optgroup>`) : opcoes.map(op)}
          </select>`}${erroCampo(this.erro)}`;
  }
}

@customElement('mi-checkbox')
export class MiCheckbox extends LitElement {
  static styles = [base, css`
    :host { display: inline-flex; min-width: 0; }
    label { display: inline-flex; align-items: flex-start; gap: 8px; cursor: pointer; font: 400 12.5px/16px var(--font-body); color: var(--text-1); min-height: 16px; }
    :host([desabilitado]) label { opacity: .4; cursor: default; }
    input { position: absolute; opacity: 0; width: 0; height: 0; }
    .caixa { width: 14px; height: 14px; margin-top: 1px; border-radius: 50%; border: 1.5px solid var(--text-3); flex: none; display: inline-flex; align-items: center; justify-content: center; transition: background-color .15s ease-out, border-color .15s ease-out; }
    input:checked + .caixa { background: var(--teal); border-color: var(--teal); }
    input:checked + .caixa::after { content: ''; width: 6px; height: 3px; border-left: 1.5px solid var(--on-accent); border-bottom: 1.5px solid var(--on-accent); transform: rotate(-45deg) translate(.5px, -.5px); }
    input:focus-visible + .caixa { outline: 2px solid var(--teal); outline-offset: 2px; }
    @media (max-width: 799px) { label { min-height: 44px; align-items: center; } }
  `];
  @property() label = '';
  @property({ type: Boolean, reflect: true }) marcado = false;
  @property({ type: Boolean, reflect: true }) desabilitado = false;
  private mudar = (e: Event) => {
    this.marcado = (e.target as HTMLInputElement).checked;
    emitir(this, 'urbi:checkbox-change', { marcado: this.marcado });
  };
  render() {
    return html`<label><input type="checkbox" .checked=${live(this.marcado)} ?disabled=${this.desabilitado} @change=${this.mudar} /><span class="caixa"></span><span>${this.label}<slot></slot></span></label>`;
  }
}

@customElement('mi-toggle')
export class MiToggle extends LitElement {
  static styles = [base, css`
    :host { display: inline-flex; flex: none; }
    button { position: relative; width: 32px; height: 18px; border-radius: var(--r-pill); border: 1px solid var(--border-strong); background: var(--surface-2); cursor: pointer; padding: 0; }
    button::after { content: ''; position: absolute; top: 2px; left: 2px; width: 12px; height: 12px; border-radius: 50%; background: var(--text-3); transition: left .15s ease-out, background-color .15s ease-out; }
    button[aria-checked='true'] { background: var(--teal); border-color: var(--teal); }
    button[aria-checked='true']::after { left: 16px; background: var(--on-accent); }
    button[disabled] { opacity: .4; cursor: default; }
  `];
  @property({ type: Boolean, reflect: true }) checked = false;
  @property({ type: Boolean, reflect: true }) disabled = false;
  @property({ attribute: 'arialabel' }) ariaLabel: string | null = null;
  private alternar = () => {
    if (this.disabled) return;
    this.checked = !this.checked;
    emitir(this, 'urbi-toggle:change', this.checked);
  };
  render() {
    return html`<button type="button" role="switch" aria-checked=${this.checked ? 'true' : 'false'} aria-label=${this.ariaLabel ?? this.getAttribute('aria-label') ?? nothing} ?disabled=${this.disabled} @click=${this.alternar}></button>`;
  }
}
