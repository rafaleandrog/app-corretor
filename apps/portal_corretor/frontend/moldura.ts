import { html, LitElement, nothing, type TemplateResult } from 'lit';
import { customElement, property } from 'lit/decorators.js';

// Moldura do Padrão B revista pela rodada 4 (D-155; `specs/layout/README.md` § 7, versão 3):
//
//   urbi-shell-page (index.ts, modo dashboard)   título, frase de estado e, à direita, as ações da tela,
//                                                Buscar, Assistente e Criar (`cabecalho.ts`, rodada 5); o
//                                                menu é o `nav` do manifesto, no nome do app — a app NÃO
//                                                desenha trilho nem coluna de menu própria
//     urbi-3-colunas (gap 8 px)                  DUAS colunas visíveis: a lista na `esquerda` e o foco na
//                                                `direita`, com a largura de uma das quatro formas
//                                                (`FORMAS`, rodada 5); o `centro` fica vazio e com largura 0,
//                                                e os dois gaps de 8 px somam os 16 px entre as colunas. O que
//                                                era a terceira coluna (contexto) desce para dentro do foco,
//                                                embaixo do centro. Sem lista: foco e contexto no `urbi-2x1`
//     celular (≤ 900 px)                         UMA coluna: o `destaque`, o painel ativo (`painel`) e o
//                                                resto embaixo, sem abas (ou só um deles, com `soNoCelular`)
//
// Cruzar os 900 px (girar um tablet) NÃO recria as telas (#505): as colunas são filhas do `pc-moldura` e ficam onde
// estão, com o que foi digitado; só o arranjo em volta delas, na sombra dele, troca de forma. Por isso as duas
// larguras têm de passar o mesmo `lista` e o mesmo `centro`: template que muda com a largura é recriado.
//
// Por que o `urbi-3-colunas` e não o `urbi-2x1`: o `urbi-2x1` só tem presets de largura (`igual`, 15, 22 e
// 30%; ui-componentes-layout.md § urbi-2x1), e o `urbi-3-colunas` aceita largura livre nas laterais
// (`largura-esquerda`/`largura-direita`, § urbi-3-colunas).
//
// O Assistente não é coluna: é uma janela por cima da tela (`telas/assistente.ts`, R5-04), montada pelo `index.ts`.
// Abrir e fechar não passa por aqui. Só primitivos, sem CSS estrutural: as larguras são atributos do
// `urbi-3-colunas`, e os tamanhos (campo 36 px, raio 12) são os dos primitivos (D-115).
//
// Uso, numa tela da rodada 5:
//
//   return moldura({ menu: '/clientes', forma: 'principal-lateral', lista: abas, centro: apoio,
//     destaque: cartaoProximoPasso, painel: 'esquerda', rotulos: { lista: 'Cliente', centro: 'Apoio' } }, atualizar);
//

export interface OpcoesMoldura {
  /** Item do menu ativo (a rota do `MENU`); hoje só identifica a tela para o estado do celular. */
  menu: string;
  /** Coluna esquerda, "o que existe". Sem ela, só foco e contexto. */
  lista?: unknown;
  /** Centro, "o que estou fazendo". */
  centro: unknown;
  /** "O que eu preciso saber para decidir": embaixo do centro, no foco. */
  contexto?: unknown;
  /**
   * O cartão que pede ação agora ("Próximo passo", "Sua decisão"). No computador abre a coluna da direita, antes
   * do `centro`; no celular sobe para o topo da tela, antes das duas colunas.
   */
  destaque?: unknown;
  /** Uma das quatro formas de coluna no computador (`FORMAS`). Padrão: `lista-foco`. Só vale com `lista`. */
  forma?: FormaColunas;
  /** Slot do container onde a moldura entra, quando ela mora dentro da aba de um `urbi-abas`. */
  slot?: string;
  /** Rótulos das colunas. O `contexto` não é lido (ele mora dentro do foco); telas de outras fases ainda o passam. */
  rotulos?: { lista?: string; centro?: string; contexto?: string };
  /** Coluna aberta no celular (padrão: o centro). Clientes sem cliente escolhido abre na lista. */
  painel?: 'esquerda' | 'centro' | 'direita';
  /** No celular, só este lado aparece (Ajustes: o menu é uma página e cada seção é outra). Padrão: os dois. */
  soNoCelular?: 'lista' | 'centro';
}

/**
 * As quatro formas de coluna da rodada 5 (REGRAS.md § 3), em fração da coluna da ESQUERDA; a direita é o resto
 * menos os 16 px entre as colunas. Não há quinta: a tela nova escolhe uma destas.
 */
export const FORMAS = {
  /** O conteúdo à esquerda e o apoio à direita: Início, fichas e formulários. */
  'principal-lateral': 0.67,
  /** A lista à esquerda e o item escolhido à direita: Para você, Estúdio. */
  'lista-foco': 0.43,
  /** O menu de seções à esquerda e a seção à direita: Ajustes (R5-14 em diante). */
  'menu-foco': 0.26,
  /** Metade e metade: Página (formulário e prévia), Conversão. */
  meio: 0.5,
} as const;
export type FormaColunas = keyof typeof FORMAS;

/**
 * Duas colunas no `urbi-3-colunas`, com 16 px entre elas, como nas referências. O `gap` do primitivo vale entre as três colunas (ui-componentes-layout.md § urbi-3-colunas);
 * com o centro vazio de largura 0, os dois gaps de 8 px somam os 16 px. As larguras são proporcionais à
 * área (`calc` sobre os 100% menos os 16 px): em qualquer largura o centro segue com 0 e nada rola de lado. O primitivo passa o valor ao CSS (o `calc()` "o CSS renderiza", § urbi-inbox,
 * Resize da sidebar); sem `redimensionavel`, não há arrasto que o leia.
 */
export const DUAS_COLUNAS = { entre: 16, gap: '8px' } as const;

/** As larguras (esquerda, direita) da forma, em fração da área útil (a área menos os 16 px). */
export function largurasDuasColunas(forma: FormaColunas = 'lista-foco'): { esquerda: string; direita: string } {
  const f = FORMAS[forma];
  const parte = (x: number) => `calc((100% - ${DUAS_COLUNAS.entre}px) * ${x.toFixed(2)})`;
  return { esquerda: parte(f), direita: parte(1 - f) };
}

/** Celular (até 900 px, o corte dos primitivos): uma coluna só. O `index.ts` redesenha ao cruzar o corte. */
export const celular = () => typeof window !== 'undefined' && !!window.matchMedia?.('(max-width: 900px)').matches;

/**
 * Coluna com respiro (o `urbi-hospedeiro` é o dono dele). No computador enche e rola por dentro; empilhada no celular
 * tem a altura do conteúdo, sem caixa de rolagem que corte a sombra dos cartões.
 */
const coluna = (slot: string, conteudo: unknown, enche = true) => html`<urbi-hospedeiro slot=${slot} ?expandir=${enche}>${conteudo}</urbi-hospedeiro>`;

const vazio = (x: unknown) => x === undefined || x === nothing;
/** O slot do container, quando a moldura mora numa aba. */
const noSlot = (op: OpcoesMoldura) => op.slot ?? nothing;

/**
 * O arranjo das colunas: no computador, o `urbi-3-colunas` com a lista na `esquerda` e o foco na `direita`; no
 * celular, um `urbi-hospedeiro` com as partes empilhadas. As colunas são filhas dele (light DOM) e chegam aos
 * primitivos por `<slot>`: trocar de arranjo não as tira do documento. Quem hospeda a moldura lhe dá a estrutura e a
 * altura pelo papel (`papel-fill` e `[expandir]`, ui.md § Papéis de UI), como nos outros componentes do app.
 */
@customElement('pc-moldura')
export class PcMoldura extends LitElement {
  @property({ attribute: false }) estreita = false;
  @property({ attribute: false }) forma: FormaColunas = 'lista-foco';
  @property({ attribute: false }) painel: 'esquerda' | 'direita' = 'direita';
  @property({ attribute: false }) rotulos: { lista: string; foco: string } = { lista: 'Lista', foco: 'Foco' };
  /** As partes que o celular mostra, de cima para baixo. */
  @property({ attribute: false }) partes: readonly string[] = [];

  connectedCallback() {
    super.connectedCallback();
    this.toggleAttribute('papel-fill', true);
    this.toggleAttribute('expandir', true);
  }

  /**
   * No celular o respiro é do hospedeiro de fora, e o de cada coluna zera, como em todo hospedeiro dentro de outro
   * (ui-componentes-layout.md § urbi-hospedeiro, Aninhamento direto). O primitivo só se marca sozinho quando o pai é
   * um `urbi-hospedeiro`; aqui há o `<slot>` no meio, e a moldura faz a marca.
   */
  protected updated() {
    for (const c of this.children) if (c.localName === 'urbi-hospedeiro') c.toggleAttribute('aninhado', this.estreita);
  }

  render() {
    if (this.estreita) return html`<urbi-hospedeiro expandir>${this.partes.map((p) => html`<slot name=${p}></slot>`)}</urbi-hospedeiro>`;
    const l = largurasDuasColunas(this.forma);
    return html`<urbi-3-colunas gap=${DUAS_COLUNAS.gap}
      largura-esquerda=${l.esquerda} largura-direita=${l.direita}
      painel-esquerda="principal" painel-direita="principal"
      label-esquerda=${this.rotulos.lista} label-centro=${this.rotulos.foco} label-direita=${this.rotulos.foco}
      painel-ativo=${this.painel}>
      <slot name="esquerda" slot="esquerda"></slot>
      <slot name="direita" slot="direita"></slot>
    </urbi-3-colunas>`;
  }
}

/** O que o celular mostra, na ordem: o destaque, o painel ativo (padrão: o centro) e o resto. */
function partesDoCelular(op: OpcoesMoldura): string[] {
  const ordem = op.painel === 'esquerda' ? ['esquerda', 'direita'] : ['direita', 'esquerda'];
  const so = op.soNoCelular === 'lista' ? 'esquerda' : op.soNoCelular === 'centro' ? 'direita' : null;
  const colunas = ordem.filter((p) => (so ? p === so : p !== 'esquerda' || !vazio(op.lista)));
  return vazio(op.destaque) ? colunas : ['destaque', ...colunas];
}

/**
 * A lista na `esquerda` e o foco na `direita`: o destaque, o centro e, embaixo dele, o que era a coluna de contexto, como
 * filhos DIRETOS do `urbi-hospedeiro` da coluna. Assim o filho `expandir` (a ficha com a aba Conversa, o compositor
 * fixo embaixo) segue enchendo a altura, pela política de slot do hospedeiro (ui-componentes-layout.md); um
 * `urbi-stack` no meio quebraria a cadeia de altura. No celular o destaque sai do foco e vai para o topo da tela: é a
 * única parte recriada ao cruzar o corte, por isso não leva campo de digitar.
 */
function colunas(op: OpcoesMoldura): TemplateResult {
  const estreita = celular();
  const d = op.destaque ?? nothing;
  if (op.lista === undefined) {
    // Sem lista, o destaque abre a direita (o contexto); sem direita, ou no celular, abre a tela.
    const naDireita = op.contexto !== undefined && !estreita;
    return html`<urbi-2x1 slot=${noSlot(op)}>
      ${coluna('esquerda', html`${naDireita ? nothing : d}${op.centro}`)}
      ${op.contexto === undefined ? nothing : coluna('direita', html`${naDireita ? d : nothing}${op.contexto}`)}
    </urbi-2x1>`;
  }
  const r = op.rotulos ?? {};
  return html`<pc-moldura slot=${noSlot(op)} .estreita=${estreita} .forma=${op.forma ?? 'lista-foco'}
    .painel=${op.painel === 'esquerda' ? 'esquerda' : 'direita'} .rotulos=${{ lista: r.lista ?? 'Lista', foco: r.centro ?? 'Foco' }}
    .partes=${partesDoCelular(op)}>
    ${estreita && !vazio(d) ? coluna('destaque', d, false) : nothing}
    ${coluna('esquerda', op.lista, !estreita)}
    ${coluna('direita', html`${estreita ? nothing : d}${op.centro}${op.contexto ?? nothing}`, !estreita)}
  </pc-moldura>`;
}

/** A moldura de uma tela do corretor. `atualizar` redesenha o app. */
export function moldura(op: OpcoesMoldura, _atualizar: () => void): TemplateResult {
  return colunas(op);
}

/** Tela de uma coluna na largura toda (as listas em tabela, sem item aberto; D-140). */
export const telaInteira = (conteudo: unknown): TemplateResult => html`<urbi-hospedeiro expandir>${conteudo}</urbi-hospedeiro>`;
