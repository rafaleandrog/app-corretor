import { LitElement, html, nothing, type TemplateResult } from 'lit';
import { customElement, property } from 'lit/decorators.js';
import type { Prazo } from '../comum/prazo';
import { contaDeTrabalho } from './apoio.js';
import { registrarLista, soltarLista } from './atalhos.js';

// O que as listas de Clientes (Lista e Negociações) têm em comum desde que o item abre como página (rodada 5):
// a célula de quem é, a linha de duas alturas do celular, o prazo, e o J/K, que segue funcionando na página do item.

/** Avatar, nome e uma linha de apoio: a primeira coluna das tabelas. */
export const quemE = (nome: string, apoio: string): TemplateResult => html`<urbi-linha alinhar="centro">
  <urbi-avatar nome=${nome} tamanho="32"></urbi-avatar>
  <urbi-stack><urbi-prosa>${nome}</urbi-prosa>${apoio ? html`<urbi-prosa papel="dica">${apoio}</urbi-prosa>` : nothing}</urbi-stack>
</urbi-linha>`;

/** O prazo; `alerta`: em que casos ele chama atenção (o vencido, sempre). */
export function prazo(p: Prazo | null, { hojeAlerta = false }: { hojeAlerta?: boolean } = {}) {
  if (!p) return nothing;
  const alerta = p.quando === 'vencido' || (hojeAlerta && p.quando === 'hoje');
  return html`<urbi-prosa papel=${alerta ? 'alerta' : 'dica'} inline>${p.texto}</urbi-prosa>`;
}

/** Celular: quem é e uma linha de apoio; embaixo, à direita, o prazo e o selo. */
export const linhaNoCelular = (nome: string, apoio: string, fim: unknown): TemplateResult => html`<urbi-stack>
  <urbi-linha alinhar="centro">
    <urbi-avatar nome=${nome} tamanho="32"></urbi-avatar>
    <urbi-stack expandir>
      <urbi-prosa>${nome}</urbi-prosa>
      <urbi-prosa papel="secundario">${apoio}</urbi-prosa>
    </urbi-stack>
  </urbi-linha>
  <urbi-linha alinhar="centro" justificar="fim">${fim}</urbi-linha>
</urbi-stack>`;

// ---------- J/K na página do item ----------

export type ListaGuardada = 'clientes' | 'negociacoes';

/** Os ids da última lista vista, na ordem dela, da conta em que foi lida. */
const guardadas = new Map<ListaGuardada, { conta: number | null; ids: number[] }>();

/** A lista guarda a ordem dela a cada leitura, para o J/K da página do item. */
export const guardarOrdem = (lista: ListaGuardada, ids: number[]) => void guardadas.set(lista, { conta: contaDeTrabalho(), ids });

export function ordemGuardada(lista: ListaGuardada): number[] {
  const g = guardadas.get(lista);
  return g && g.conta === contaDeTrabalho() ? g.ids : [];
}

/**
 * J/K (11.0.6) com o item aberto: a lista não está na página, e o próximo e o anterior saem da ordem em que ela foi
 * vista. Não desenha nada (use com `hidden`). Item aberto por um link, sem a lista ter sido vista: não há vizinhos.
 */
@customElement('pc-vizinhos')
export class PcVizinhos extends LitElement {
  @property() lista: ListaGuardada = 'clientes';
  @property({ attribute: false }) atual: number | null = null;
  @property({ attribute: false }) aoEscolher: (id: number) => void = () => {};

  connectedCallback() {
    super.connectedCallback();
    registrarLista(this, {
      ids: () => {
        const ids = ordemGuardada(this.lista);
        return this.atual !== null && ids.includes(this.atual) ? ids : [];
      },
      atual: () => this.atual,
      escolher: (id) => this.aoEscolher(id),
    });
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    soltarLista(this);
  }

  render() {
    return nothing;
  }
}
