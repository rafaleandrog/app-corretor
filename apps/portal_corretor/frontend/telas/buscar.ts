import { html, nothing, type TemplateResult } from 'lit';
import type { UrbiVersoAPI } from '@urbiverso/sdk';
import { BUSCA_MIN, cortarTermo, normalizarTermo } from '../../comum/busca';
import { formatarTelefone } from '../../comum/crm';
import { chamarApi, gesto, noCelular, SITUACAO_IMOVEL, type Gesto } from '../apoio.js';
import { irParaComQuery } from '../criar.js';
import { estadoTela } from '../estados.js';
import { fecharAssistente } from './assistente.js';
import { abrirNegociacao, ROTULO_ESTADO } from './negociacoes.js';

declare const urbiVerso: UrbiVersoAPI;

// Buscar (spec 11.7; rodada 5, R5-04): uma `urbi-janela` no centro, com o campo e os resultados de `GET /busca?q=` em
// três grupos. Abre pela tecla `/` ou pelo botão do cabeçalho (D-126); Enter abre o primeiro resultado. O `index.ts` a
// monta uma vez, fora das telas, como o Assistente.
//
// É um gesto da conta em que abriu: trocada a conta com a janela aberta, ela fecha, não busca na conta nova, e a
// resposta atrasada da anterior não aparece nem abre nada.

export interface RespostaBusca {
  clientes: { id: number; nome: string; telefone: string | null; email: string | null }[];
  imoveis: { id: number; codigo: string; titulo: string | null; bairro: string | null; situacao?: string | null }[];
  negociacoes: { id: number; codigo: string; estado?: string | null; contato_nome: string | null; imovel_codigo: string | null; imovel_titulo: string | null }[];
}

export type DestinoBusca = { tipo: 'cliente' | 'imovel' | 'negociacao'; id: number };

export interface ItemBusca {
  destino: DestinoBusca;
  titulo: string;
  /** A linha de baixo, só com o que a rota devolve. */
  apoio: string;
}

const juntar = (...partes: (string | null | undefined)[]) => partes.filter((p) => p && String(p).trim()).join(' · ');

/** Os resultados em grupos, na ordem Clientes, Imóveis, Negociações; grupo sem resultado não aparece. */
export function gruposDaBusca(r: Partial<RespostaBusca> | null | undefined): { titulo: string; itens: ItemBusca[] }[] {
  const grupos = [
    {
      titulo: 'Clientes',
      itens: (r?.clientes ?? []).map((c) => ({ destino: { tipo: 'cliente' as const, id: c.id }, titulo: c.nome, apoio: juntar(formatarTelefone(c.telefone), c.email) })),
    },
    {
      titulo: 'Imóveis',
      itens: (r?.imoveis ?? []).map((i) => ({
        destino: { tipo: 'imovel' as const, id: i.id },
        titulo: i.titulo || i.bairro || i.codigo,
        apoio: juntar(i.codigo, i.titulo ? i.bairro : null, i.situacao ? (SITUACAO_IMOVEL[i.situacao]?.rotulo ?? i.situacao) : null),
      })),
    },
    {
      titulo: 'Negociações',
      itens: (r?.negociacoes ?? []).map((n) => ({
        destino: { tipo: 'negociacao' as const, id: n.id },
        titulo: juntar(n.contato_nome, n.imovel_titulo ?? n.imovel_codigo) || n.codigo,
        apoio: juntar(n.codigo, n.estado ? (ROTULO_ESTADO[n.estado] ?? n.estado) : null),
      })),
    },
  ];
  return grupos.filter((g) => g.itens.length);
}

/** Abre o que foi escolhido: o cliente na Lista, a ficha do imóvel, a negociação em Clientes › Negociações. */
export function irPara(d: DestinoBusca) {
  if (d.tipo === 'cliente') irParaComQuery(`/clientes?item=${d.id}`);
  else if (d.tipo === 'imovel') urbiVerso.navegarSub(`/imoveis/${d.id}`);
  else abrirNegociacao(d.id);
}

interface Busca {
  vida: Gesto;
  termo: string;
  /** Os grupos do termo `de`; enquanto o corretor digita, os do termo anterior ficam na tela. */
  grupos: ReturnType<typeof gruposDaBusca>;
  de: string | null;
  buscando: boolean;
  falhou: boolean;
  /** Enter antes de a resposta chegar: o primeiro resultado abre quando ela vier. */
  abrirPrimeiro: boolean;
}

/** Espera depois da última tecla, a mesma do `urbi-seletor-objeto`. */
const ESPERA_MS = 250;

let busca: Busca | null = null;
let relogio: ReturnType<typeof setTimeout> | undefined;
let pedido: AbortController | null = null;
let atualizar: () => void = () => {};

/** O `index.ts` se registra para redesenhar a janela. */
export function aoMudarBusca(fn: () => void) {
  atualizar = fn;
}

function parar() {
  clearTimeout(relogio);
  pedido?.abort();
  pedido = null;
}

export function abrirBusca() {
  if (busca?.vida.vivo()) return;
  parar();
  busca = { vida: gesto(), termo: '', grupos: [], de: null, buscando: false, falhou: false, abrirPrimeiro: false };
  atualizar();
}

export function fecharBusca() {
  parar();
  busca = null;
  atualizar();
}

function escolher(d: DestinoBusca) {
  const vivo = busca?.vida.vivo();
  fecharBusca();
  if (!vivo) return;
  // No celular, a folha do Assistente cobriria a tela aberta (como o "Ir para" dele). A conversa e o digitado ficam.
  if (noCelular()) fecharAssistente();
  irPara(d);
}

/** O que a rota aceitaria do campo, ou `null`: termo que ela recusaria por curto ("+5", "(1") nem é enviado. */
const termoValido = (texto: string): string | null => {
  const q = cortarTermo(texto);
  return normalizarTermo(q) ? q : null;
};

async function buscarAgora(b: Busca, q: string) {
  const meu = new AbortController();
  pedido = meu;
  try {
    const r = (await b.vida.esperar(chamarApi(`/busca?q=${encodeURIComponent(q)}`, { signal: meu.signal }))) as RespostaBusca;
    if (meu.signal.aborted) return;
    b.grupos = gruposDaBusca(r);
    b.de = q;
  } catch (e) {
    if (meu.signal.aborted || b.vida.encerrado(e)) return;
    b.grupos = [];
    b.de = null;
    b.falhou = true;
    b.abrirPrimeiro = false;
  }
  b.buscando = false;
  const primeiro = b.abrirPrimeiro ? b.grupos[0]?.itens[0] : undefined;
  b.abrirPrimeiro = false;
  if (primeiro) return escolher(primeiro.destino);
  atualizar();
}

function digitar(texto: string, espera = ESPERA_MS) {
  const b = busca;
  if (!b?.vida.vivo()) return;
  parar();
  b.termo = texto;
  b.abrirPrimeiro = false;
  b.falhou = false;
  const q = termoValido(texto);
  b.buscando = q !== null;
  if (q === null) {
    b.grupos = [];
    b.de = null;
  } else relogio = setTimeout(() => void buscarAgora(b, q), espera);
  atualizar();
}

function aoTeclar(e: KeyboardEvent) {
  if (e.key !== 'Enter' || e.isComposing || !busca) return;
  e.preventDefault();
  if (busca.buscando) {
    busca.abrirPrimeiro = true;
    return;
  }
  const primeiro = busca.grupos[0]?.itens[0];
  if (primeiro) escolher(primeiro.destino);
}

const ICONE = { imovel: 'fa-solid fa-house', negociacao: 'fa-solid fa-file-signature' } as const;

function linha(i: ItemBusca): TemplateResult {
  const d = i.destino;
  return html`<urbi-linha alinhar="centro">
    ${d.tipo === 'cliente'
      ? html`<urbi-avatar nome=${i.titulo} tamanho="40"></urbi-avatar>`
      : html`<urbi-avatar nome="" icone=${ICONE[d.tipo]} tamanho="40"></urbi-avatar>`}
    <urbi-stack expandir>
      <urbi-prosa truncar title=${i.titulo}>${i.titulo}</urbi-prosa>
      ${i.apoio ? html`<urbi-prosa papel="secundario" truncar title=${i.apoio}>${i.apoio}</urbi-prosa>` : nothing}
    </urbi-stack>
  </urbi-linha>`;
}

function resultados(b: Busca) {
  if (b.falhou) return estadoTela('erro', { mensagem: 'Não foi possível buscar agora.', aoTentar: () => digitar(b.termo, 0) });
  if (b.grupos.length) {
    return b.grupos.map(
      (g) => html`<urbi-stack>
        <urbi-prosa papel="secao">${g.titulo}</urbi-prosa>
        <urbi-lista clicavel separador .itens=${g.itens} .render_item=${linha}
          @urbi:lista-click=${(e: CustomEvent) => escolher((e.detail.item as ItemBusca).destino)}></urbi-lista>
      </urbi-stack>`,
    );
  }
  const frase = b.buscando ? 'Buscando…' : b.de !== null ? `Nada encontrado para “${b.de}”.` : `Digite pelo menos ${BUSCA_MIN} letras.`;
  return html`<urbi-prosa papel="secundario" aria-live="polite">${frase}</urbi-prosa>`;
}

/** A janela, sempre montada: fechada, o primitivo não ocupa espaço e devolve o foco a quem o tinha. */
export function janelaBuscar(): TemplateResult {
  if (busca && !busca.vida.vivo()) {
    parar();
    busca = null;
  }
  const b = busca;
  return html`<urbi-janela titulo="Buscar" ancora="centro" largura="560" focar-ao-abrir ?aberta=${!!b} @urbi:janela-fechar=${() => fecharBusca()}>
    ${b
      ? html`<urbi-input icone="fa-solid fa-magnifying-glass" label="Cliente, imóvel ou negociação" placeholder="Nome, telefone, e-mail, código ou bairro"
            @urbi:input-change=${(e: CustomEvent) => digitar(String(e.detail?.valor ?? ''))} @keydown=${aoTeclar}></urbi-input>
          ${resultados(b)}`
      : nothing}
    ${b && !noCelular() ? html`<urbi-prosa slot="rodape" papel="dica">Enter abre o primeiro resultado</urbi-prosa>` : nothing}
  </urbi-janela>`;
}
