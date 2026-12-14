import { LitElement, css, html, nothing } from 'lit';
import { customElement, property } from 'lit/decorators.js';

export interface OpcaoTema {
  id: string;
  rotulo: string;
  descricao: string;
}

// Escolha do tema da página (P09b, cartão "Aparência", #290): grade de miniaturas em duas colunas, a escolhida
// marcada. Exceção de UI nomeada (spec 11.9): o SDK 108 não tem primitivo de rádio, e nenhum primitivo
// `urbi-*` desenha a miniatura (a capa e o cartão de cada tema, 140 × 96 px, com o nome embaixo e a
// escolhida marcada por borda e selo sobre o próprio desenho). O `urbi-card` é clicável (`clicavel`,
// `urbi:card-click`), mas tem cabeça com título e ícone e corpo por slot, não essa peça. Grupo de rádio acessível
// (`role="radiogroup"`, cada opção `role="radio"` com `aria-checked`, foco itinerante e setas), com as
// cores e os raios dos tokens do tema; só a cor da marca do corretor (`cor`, hexadecimal conferido) pinta a
// miniatura, como na página. `--cor-primaria` é gradiente (ui.md, tabela de tokens): só em `background`;
// borda e anel de foco usam `--cor-primaria-solida`. A miniatura do Miami é a exceção dentro da exceção (spec 11.9,
// registro da P09): desenha com a paleta fixa da página pública que ela mostra, não com os tokens.
// Emite `pc:tema-escolhido` com `{ id }`; quem usa decide o que fazer (a tela grava).
@customElement('pc-escolha-tema')
export class PcEscolhaTema extends LitElement {
  @property({ attribute: false }) temas: OpcaoTema[] = [];
  @property() valor = 'miami';
  /** Cor da marca (`#rrggbb`); outra coisa fica com a cor primária do tema. */
  @property() cor = '';
  @property({ type: Boolean }) desabilitado = false;

  static styles = css`
    :host { display: block; }
    .grade { display: grid; grid-template-columns: repeat(2, minmax(0, 140px)); justify-content: start; gap: 12px 16px; }
    .opcao { display: grid; gap: 6px; padding: 0; border: 0; background: none; font: inherit; color: var(--cor-texto); cursor: pointer; text-align: center; border-radius: var(--raio-md); }
    .opcao:focus-visible { outline: 2px solid var(--cor-primaria-solida); outline-offset: 2px; }
    .opcao[aria-disabled='true'] { cursor: default; opacity: 0.6; }
    .mini { position: relative; display: flex; flex-direction: column; box-sizing: border-box; height: 96px; border: 1px solid var(--cor-borda); border-radius: var(--raio-md); overflow: hidden; background: var(--cor-fundo); }
    .opcao[aria-checked='true'] .mini { border: 2px solid var(--cor-primaria-solida); }
    .nome { font-size: 13px; font-weight: 700; }
    .marca { position: absolute; top: 6px; right: 6px; width: 18px; height: 18px; border-radius: 50%; background: var(--cor-primaria); color: var(--cor-texto-sobre-primaria); font-size: 11px; line-height: 18px; }
    .capa { display: flex; align-items: center; justify-content: center; gap: 4px; flex: none; }
    .bola { width: 14px; height: 14px; border-radius: 50%; background: var(--cor-superficie); flex: none; }
    .traco { display: block; height: 4px; border-radius: 2px; background: var(--cor-superficie); }
    .cartao { display: flex; flex-direction: column; gap: 3px; margin: 6px 10px; padding: 4px; background: var(--cor-superficie); border: 1px solid var(--cor-borda); border-radius: var(--raio-xs); }
    .cartao .foto { height: 18px; background: var(--cor-borda); border-radius: 2px; }
    .cartao .t1 { width: 50%; height: 4px; border-radius: 2px; background: var(--cor-borda); }
    .cartao .t2 { width: 30%; height: 4px; border-radius: 2px; background: var(--acento); }
    /* Clássico: capa na cor, foto redonda ao centro. */
    .classico .capa { height: 40px; flex-direction: column; background: var(--acento); }
    .classico .traco { width: 46px; }
    /* Moderno: foto grande na capa, cartão sem borda e com sombra. */
    .moderno .capa { height: 46px; align-items: flex-end; justify-content: flex-start; padding: 5px 8px; box-sizing: border-box; background: linear-gradient(180deg, var(--cor-borda) 20%, var(--cor-texto-sec) 100%); }
    .moderno .traco { width: 56px; height: 5px; }
    .moderno .cartao { border: 0; border-radius: 6px; box-shadow: 0 1px 4px var(--cor-borda); }
    /* Minimalista: capa branca com filete da cor, nome escuro; cartão de cantos retos. */
    .minimalista .capa { height: 36px; justify-content: flex-start; padding: 0 8px; background: var(--cor-superficie); border-top: 3px solid var(--acento-solido); }
    .minimalista .bola { width: 12px; height: 12px; background: var(--cor-fundo); border: 1px solid var(--cor-borda); }
    .minimalista .traco { width: 60px; height: 6px; background: var(--cor-texto); }
    .minimalista .cartao { border-radius: 0; }
    /* Miami: tudo escuro, capa em gradiente roxo → magenta, o nome em rosa e a ação em turquesa. Miniatura
       desenhada com a paleta fixa da página pública (misturas de cores nomeadas), não com os tokens do tema,
       porque é a página que ela mostra. */
    .miami { background: color-mix(in srgb, black 85%, rebeccapurple); border-color: color-mix(in srgb, black 47%, darkslateblue); }
    .miami .capa { height: 40px; flex-direction: column; align-items: flex-start; padding: 0 8px; gap: 3px;
      background: linear-gradient(90deg, color-mix(in srgb, black 72%, rebeccapurple), color-mix(in srgb, crimson 31%, midnightblue)); }
    .miami .traco { width: 54px; background: color-mix(in srgb, gold 37%, magenta); }
    .miami .pilula { display: block; width: 28px; height: 6px; border-radius: 3px; background: color-mix(in srgb, mediumspringgreen 25%, turquoise); }
    .miami .cartao { background: color-mix(in srgb, black 75%, rebeccapurple); border-color: color-mix(in srgb, black 47%, darkslateblue); border-radius: 5px; }
    .miami .cartao .foto { background: color-mix(in srgb, black 56%, rebeccapurple); }
    .miami .cartao .t1 { background: color-mix(in srgb, darkslateblue 38%, lavenderblush); }
    .miami .cartao .t2 { background: color-mix(in srgb, mediumspringgreen 25%, turquoise); }
    /* Vitrine: faixa compacta, busca logo abaixo e cartões em linha. */
    .vitrine .capa { height: 20px; justify-content: flex-start; padding: 0 6px; background: var(--acento); }
    .vitrine .bola { width: 10px; height: 10px; }
    .vitrine .traco { width: 40px; }
    .vitrine .busca { height: 10px; margin: 4px 8px 0; border: 1px solid var(--cor-borda); border-radius: 3px; background: var(--cor-superficie); }
    .vitrine .cartao { flex-direction: row; align-items: center; margin: 4px 8px 0; }
    .vitrine .cartao .foto { width: 24px; height: 16px; flex: none; }
    .vitrine .cartao .linhas { display: flex; flex-direction: column; gap: 3px; flex: 1; }
  `;

  private escolher(id: string) {
    if (this.desabilitado || id === this.valor) return;
    this.dispatchEvent(new CustomEvent('pc:tema-escolhido', { detail: { id }, bubbles: true, composed: true }));
  }

  /** Setas mudam a escolha e o foco (como num grupo de rádio); Espaço e Enter escolhem a focada. */
  private tecla(e: KeyboardEvent, i: number) {
    const passo = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (passo) {
      e.preventDefault();
      const n = this.temas.length;
      const alvo = this.temas[(i + passo + n) % n];
      this.escolher(alvo.id);
      void this.updateComplete.then(() => this.renderRoot.querySelector<HTMLElement>(`[data-id="${alvo.id}"]`)?.focus());
    } else if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      this.escolher(this.temas[i].id);
    }
  }

  private miniatura(id: string) {
    const cartao = id === 'vitrine'
      ? html`<span class="cartao"><span class="foto"></span><span class="linhas"><span class="t1"></span><span class="t2"></span></span></span>`
      : html`<span class="cartao"><span class="foto"></span><span class="t1"></span><span class="t2"></span></span>`;
    const capa = id === 'moderno'
      ? html`<span class="capa"><span class="traco"></span></span>`
      : id === 'miami'
      ? html`<span class="capa"><span class="traco"></span><span class="pilula"></span></span>`
      : html`<span class="capa"><span class="bola"></span><span class="traco"></span></span>`;
    return html`<span class="mini ${id}" aria-hidden="true">${capa}${id === 'vitrine' ? html`<span class="busca"></span>` : nothing}${cartao}
      ${id === this.valor ? html`<span class="marca">✓</span>` : nothing}</span>`;
  }

  render() {
    const hex = /^#[0-9a-fA-F]{6}$/.test(this.cor);
    const acento = hex ? this.cor : 'var(--cor-primaria)'; // fundo: aceita o gradiente do tema
    const acentoSolido = hex ? this.cor : 'var(--cor-primaria-solida)'; // borda: só cor sólida
    return html`<div class="grade" role="radiogroup" aria-label="Tema da página" style="--acento: ${acento}; --acento-solido: ${acentoSolido}">
      ${this.temas.map((t, i) => {
        const escolhido = t.id === this.valor;
        return html`<div class="opcao" role="radio" data-id=${t.id} aria-checked=${escolhido ? 'true' : 'false'} aria-disabled=${this.desabilitado ? 'true' : 'false'}
          tabindex=${escolhido ? '0' : '-1'} title=${t.descricao} aria-description=${t.descricao}
          @click=${() => this.escolher(t.id)} @keydown=${(e: KeyboardEvent) => this.tecla(e, i)}>
          ${this.miniatura(t.id)}
          <span class="nome">${t.rotulo}</span>
        </div>`;
      })}
    </div>`;
  }
}
