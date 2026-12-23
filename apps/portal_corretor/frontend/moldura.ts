import { html, nothing, type TemplateResult } from 'lit';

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
//                                                resto embaixo, sem abas
//
// Por que o `urbi-3-colunas` e não o `urbi-2x1`: o `urbi-2x1` só tem presets de largura (`igual`, 15, 22 e
// 30%; ui-componentes-layout.md § urbi-2x1), e o `urbi-3-colunas` aceita largura livre nas laterais
// (`largura-esquerda`/`largura-direita`, § urbi-3-colunas).
//
// Segue em `urbi-3-colunas` com 360 · flexível · 340 (a moldura v2) até a fase da tela o centro solto
// (`centroSolto`: o quadro do Funil, que só enche a altura como filho direto do slot do centro). O Estúdio saiu
// dessa exceção na I7: lista de peças e foco, nas duas colunas.
//
// O Assistente não é coluna: é uma janela por cima da tela (`telas/assistente.ts`, R5-04), montada pelo `index.ts`.
// Abrir e fechar não passa por aqui. Só primitivos, sem CSS estrutural: as larguras são atributos do `urbi-3-colunas`, e os tamanhos (campo 36 px,
// raio 12) são os dos primitivos (D-115).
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
  /**
   * O `centro` já vem com `slot="centro"` em cada filho e a moldura não o embrulha num `urbi-hospedeiro`.
   * Para o par lista de mensagens + compositor: o fill só se mantém no filho DIRETO do container com
   * altura (ui-componentes-conteudo.md § Onde pôr o par feed + redator). Também o quadro do Funil
   * (`pc-clientes-quadro`, `papel-fill` de light DOM): medido assim na 0.1.51, solto na coluna do
   * `urbi-3-colunas` ele enche a altura (#180); dentro do hospedeiro ficou `display: block`. Ele traz o próprio hospedeiro. Só vale com `lista`
   * (nas três colunas da v2); sem lista, no `urbi-2x1`, o centro segue embrulhado.
   */
  centroSolto?: boolean;
  /**
   * "O que eu preciso saber para decidir": nas duas colunas, embaixo do centro, no foco. Nas três colunas da v2,
   * a coluna da direita.
   */
  contexto?: unknown;
  /**
   * O cartão que pede ação agora ("Próximo passo", "Sua decisão"). No computador abre a coluna da direita, antes
   * do `centro`; no celular sobe para o topo da tela, antes das duas colunas.
   */
  destaque?: unknown;
  /** Uma das quatro formas de coluna no computador (`FORMAS`). Padrão: `lista-foco`. Só vale com `lista` e sem `centroSolto`. */
  forma?: FormaColunas;
  /** Slot do container onde a moldura entra, quando ela mora dentro da aba de um `urbi-abas`. */
  slot?: string;
  /** Rótulos das abas do celular. */
  rotulos?: { lista?: string; centro?: string; contexto?: string };
  /** Coluna aberta no celular (padrão: o centro). Clientes sem cliente escolhido abre na lista. */
  painel?: 'esquerda' | 'centro' | 'direita';
}

/** Larguras da moldura v2 (`specs/layout/README.md` § 3): as três colunas do centro solto. */
export const LARGURAS = { lista: '360px', contexto: '340px' } as const;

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

/** Coluna com respiro, que enche e rola por dentro (o `urbi-hospedeiro` é o dono do respiro). */
const coluna = (slot: string, conteudo: unknown) => html`<urbi-hospedeiro slot=${slot} expandir>${conteudo}</urbi-hospedeiro>`;

/** A direita sem nada escolhido nas três colunas: a coluna existe e diz o que a preenche. */
const contextoVazio = () => html`<urbi-estado-vazio expandir icone="fa-regular fa-hand-pointer" mensagem="Escolha um item" submensagem="O contexto dele aparece aqui."></urbi-estado-vazio>`;

const temContexto = (op: OpcoesMoldura) => op.contexto !== undefined && op.contexto !== nothing;
/** O slot do container, quando a moldura mora numa aba. */
const noSlot = (op: OpcoesMoldura) => op.slot ?? nothing;
const destaque = (op: OpcoesMoldura) => op.destaque ?? nothing;

/** As três colunas da v2: só com o centro solto (ver o topo do arquivo). */
function tresColunas(op: OpcoesMoldura): TemplateResult {
  const r = op.rotulos ?? {};
  const contexto = html`${destaque(op)}${temContexto(op) ? op.contexto : contextoVazio()}`;
  return html`<urbi-3-colunas slot=${noSlot(op)}
    largura-esquerda=${LARGURAS.lista} largura-direita=${LARGURAS.contexto}
    label-esquerda=${r.lista ?? 'Lista'} label-centro=${r.centro ?? 'Foco'} label-direita=${r.contexto ?? 'Contexto'}
    painel-ativo=${op.painel ?? 'centro'}>
    ${coluna('esquerda', op.lista)}
    ${op.centroSolto ? op.centro : coluna('centro', op.centro)}
    ${coluna('direita', contexto)}
  </urbi-3-colunas>`;
}

/**
 * O foco das duas colunas: o destaque, o centro e, embaixo dele, o que era a coluna de contexto, como filhos DIRETOS
 * do `urbi-hospedeiro` da coluna. Assim o filho `expandir` (a ficha com a aba Conversa, o compositor fixo
 * embaixo) segue enchendo a altura, pela política de slot do hospedeiro (ui-componentes-layout.md); um
 * `urbi-stack` no meio quebraria a cadeia de altura.
 */
const foco = (op: OpcoesMoldura) => html`${destaque(op)}${centroEContexto(op)}`;
const centroEContexto = (op: OpcoesMoldura) => html`${op.centro}${temContexto(op) ? op.contexto : nothing}`;

/** Celular: uma coluna, o destaque no topo, depois o painel ativo e o resto embaixo (nada some; não há abas). */
function umaColuna(op: OpcoesMoldura): TemplateResult {
  const lista = op.lista === undefined || op.lista === nothing ? nothing : op.lista;
  // Sem `painel`, o padrão é o centro (OpcoesMoldura.painel): o foco vem primeiro.
  const partes = op.painel === 'esquerda'
    ? html`${lista}${centroEContexto(op)}`
    : html`${centroEContexto(op)}${lista}`;
  return html`<urbi-hospedeiro slot=${noSlot(op)} expandir>${destaque(op)}${partes}</urbi-hospedeiro>`;
}

/** As duas colunas da versão 3: a lista na `esquerda` e o foco na `direita`, com o `centro` vazio. */
function duasColunas(op: OpcoesMoldura): TemplateResult {
  const r = op.rotulos ?? {};
  const l = largurasDuasColunas(op.forma);
  return html`<urbi-3-colunas slot=${noSlot(op)} gap=${DUAS_COLUNAS.gap}
    largura-esquerda=${l.esquerda} largura-direita=${l.direita}
    painel-esquerda="principal" painel-direita="principal"
    label-esquerda=${r.lista ?? 'Lista'} label-centro=${r.centro ?? 'Foco'} label-direita=${r.centro ?? 'Foco'}
    painel-ativo=${op.painel === 'esquerda' ? 'esquerda' : 'direita'}>
    ${coluna('esquerda', op.lista)}
    ${coluna('direita', foco(op))}
  </urbi-3-colunas>`;
}

function colunas(op: OpcoesMoldura): TemplateResult {
  if (op.lista === undefined) {
    // Sem lista, o destaque abre a direita (o contexto); sem direita, ou no celular, abre a tela.
    const naDireita = op.contexto !== undefined && !celular();
    return html`<urbi-2x1 slot=${noSlot(op)}>
      ${coluna('esquerda', naDireita ? op.centro : html`${destaque(op)}${op.centro}`)}
      ${op.contexto === undefined ? nothing : coluna('direita', naDireita ? html`${destaque(op)}${op.contexto}` : op.contexto)}
    </urbi-2x1>`;
  }
  if (op.centroSolto) return tresColunas(op);
  // Cruzar os 900 px troca de template e recria as telas (o `index.ts` redesenha ao cruzar o corte).
  return celular() ? umaColuna(op) : duasColunas(op);
}

/** A moldura de uma tela do corretor. `atualizar` redesenha o app. */
export function moldura(op: OpcoesMoldura, _atualizar: () => void): TemplateResult {
  return colunas(op);
}

/** Tela de uma coluna na largura toda (as listas em tabela, sem item aberto; D-140). */
export const telaInteira = (conteudo: unknown): TemplateResult => html`<urbi-hospedeiro expandir>${conteudo}</urbi-hospedeiro>`;
