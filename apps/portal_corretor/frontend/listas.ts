import { LitElement, html, nothing, type TemplateResult } from 'lit';
import { customElement, property } from 'lit/decorators.js';
import { ref } from 'lit/directives/ref.js';
import type { Prazo } from '../comum/prazo';
import { contaDeTrabalho } from './apoio.js';
import { registrarLista, soltarLista } from './atalhos.js';

// O que as listas de Clientes (Lista e Negociações) têm em comum desde que o item abre como página (rodada 5):
// a célula de quem é, a linha de duas alturas do celular, o prazo, e o J/K, que segue funcionando na página do item.

/** Avatar, nome e uma linha de apoio: a primeira coluna das tabelas. `marca`: o `deOndeVoltou` da linha. */
export const quemE = (nome: string, apoio: string, marca: unknown = nothing): TemplateResult => html`<urbi-linha alinhar="centro" ${marca}>
  <urbi-avatar nome=${nome} tamanho="32"></urbi-avatar>
  <urbi-stack><urbi-prosa>${nome}</urbi-prosa>${apoio ? html`<urbi-prosa papel="dica">${apoio}</urbi-prosa>` : nothing}</urbi-stack>
</urbi-linha>`;

/** O prazo; `alerta`: em que casos ele chama atenção (o vencido, sempre). */
export function prazo(p: Prazo | null, { hojeAlerta = false }: { hojeAlerta?: boolean } = {}) {
  if (!p) return nothing;
  const alerta = p.quando === 'vencido' || (hojeAlerta && p.quando === 'hoje');
  return html`<urbi-prosa papel=${alerta ? 'alerta' : 'dica'} inline>${p.texto}</urbi-prosa>`;
}

/**
 * Celular: quem é, com o prazo e o selo na linha do nome, e uma linha de apoio. Embaixo do apoio, o selo encostava no
 * separador e parecia da linha seguinte (#505). Sem caber junto do nome, prazo e selo descem, antes do apoio.
 */
export const linhaNoCelular = (nome: string, apoio: string, fim: unknown, marca: unknown = nothing): TemplateResult => html`<urbi-linha alinhar="centro" ${marca}>
  <urbi-avatar nome=${nome} tamanho="32"></urbi-avatar>
  <urbi-stack expandir>
    <urbi-linha alinhar="centro" justificar="entre" quebrar><urbi-prosa>${nome}</urbi-prosa><urbi-linha alinhar="centro">${fim}</urbi-linha></urbi-linha>
    <urbi-prosa papel="secundario">${apoio}</urbi-prosa>
  </urbi-stack>
</urbi-linha>`;

// ---------- J/K na página do item e a volta à lista ----------

export type ListaGuardada = 'clientes' | 'negociacoes' | 'funil' | 'estudio';

/** A última leitura de cada lista: a ordem dela, a consulta, as páginas carregadas e a conta em que foi lida. */
const guardadas = new Map<ListaGuardada, { conta: number | null; ids: number[]; consulta: string; paginas: number }>();

/** O item aberto a partir de cada lista, enquanto ela ainda não voltou a mostrá-lo. */
const voltas = new Map<ListaGuardada, { conta: number | null; id: number }>();

/** A lista guarda a ordem dela a cada leitura, para o J/K da página do item e para a volta. */
export const guardarOrdem = (lista: ListaGuardada, ids: number[], consulta = '', paginas = 1) =>
  void guardadas.set(lista, { conta: contaDeTrabalho(), ids, consulta, paginas });

export function ordemGuardada(lista: ListaGuardada): number[] {
  const g = guardadas.get(lista);
  return g && g.conta === contaDeTrabalho() ? g.ids : [];
}

/** A página do item avisa qual está na tela (também a cada J/K): é dele que se volta. No Funil, o id é o do contato. */
export const vendoItem = (lista: ListaGuardada, id: number) => void voltas.set(lista, { conta: contaDeTrabalho(), id });

const voltaDe = (lista: ListaGuardada) => {
  const v = voltas.get(lista);
  return v && v.conta === contaDeTrabalho() ? v : null;
};

/** Quantas páginas reler: as que estavam carregadas, se a volta é de um item e com a mesma consulta; senão, uma. */
export function paginasAoVoltar(lista: ListaGuardada, consulta: string): number {
  const g = guardadas.get(lista);
  return voltaDe(lista) && g && g.conta === contaDeTrabalho() && g.consulta === consulta ? g.paginas : 1;
}

/** Depois de lida a lista: item que não veio (ou outra consulta) não é trazido à vista mais tarde. */
export function conferirVolta(lista: ListaGuardada, ids: number[], consulta = '') {
  const v = voltaDe(lista);
  if (v && (!ids.includes(v.id) || (guardadas.get(lista)?.consulta ?? consulta) !== consulta)) voltas.delete(lista);
}

/**
 * Marca o elemento do item de onde se volta, para ele ficar à vista: `<elemento ${deOndeVoltou('clientes', id)}>`.
 * Age uma vez por volta, e atravessa shadow roots. Espera um quadro: no primeiro desenho o elemento ainda não está
 * na página.
 */
export function deOndeVoltou(lista: ListaGuardada, id: number) {
  if (voltaDe(lista)?.id !== id) return nothing;
  return ref((el) => {
    if (!el) return;
    requestAnimationFrame(() => {
      if (!el.isConnected || voltaDe(lista)?.id !== id) return;
      voltas.delete(lista);
      el.scrollIntoView({ block: 'center' });
    });
  });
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
