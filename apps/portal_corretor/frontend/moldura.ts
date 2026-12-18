import { html, nothing, type TemplateResult } from 'lit';
import { soNegociador } from './apoio.js';
import { abrirBusca } from './atalhos.js';
import { alternarAssistente, assistenteAberto, painelAssistente } from './telas/assistente.js';

// Moldura do Padrão B revista pela rodada 4 (D-155; `specs/layout/README.md` § 7, versão 3):
//
//   urbi-shell-page (index.ts, modo dashboard)   barra e cabeçalho do shell, com o Criar no cabeçalho da
//                                                página; o menu é o `nav` do manifesto, no nome do app —
//                                                a app NÃO desenha trilho nem coluna de menu própria
//     urbi-2x1 (gap 16 px)                       DUAS colunas: a lista e o foco; o que era a terceira
//                                                coluna (contexto) desce para dentro do foco, embaixo do
//                                                centro. Sem lista: foco e contexto lado a lado
//     celular (≤ 900 px)                         UMA coluna: o painel ativo primeiro (`painel`), o resto
//                                                embaixo, sem abas
//
// Seguem em `urbi-3-colunas` (360 · flexível · 340, a moldura v2) até a fase de cada tela: o Assistente
// aberto (ele ocupa a coluna de contexto, D-109), o centro solto (`centroSolto`: o quadro do Funil, que só
// enche a altura como filho direto do slot do centro) e o Estúdio inteiro (`tresColunas`: o par feed +
// redator do pedido aberto tem a mesma regra, e a tela não alterna de moldura; I7).
//
// O botão Assistente fica no fim do cabeçalho da coluna esquerda de toda tela (`botaoAssistenteColuna`,
// D-114); aberto, o Assistente ocupa a coluna de contexto (D-109). Só primitivos, sem CSS estrutural:
// as larguras são atributos do `urbi-3-colunas`, e os tamanhos (botão só ícone 48 × 29 por D-123, campo 36 px, raio 12) são
// os dos primitivos (D-115).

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
   * (`urbi-3-colunas`); no `urbi-2x1` o centro segue embrulhado.
   */
  centroSolto?: boolean;
  /**
   * A tela segue inteira nas três colunas da v2 até a fase dela (D-155: o Estúdio, I7). Sem isso ela
   * alternaria entre duas e três colunas conforme o centro fica solto (pedido aberto, feed + redator).
   */
  tresColunas?: boolean;
  /** Direita, "o que eu preciso saber para decidir". O Assistente aberto ocupa o lugar dela. */
  contexto?: unknown;
  /** Rótulos das abas do celular. */
  rotulos?: { lista?: string; centro?: string; contexto?: string };
  /** Coluna aberta no celular (padrão: o centro). Clientes sem cliente escolhido abre na lista. */
  painel?: 'esquerda' | 'centro' | 'direita';
}

/** Larguras da moldura v2 (`specs/layout/README.md` § 3), que seguem nas duas exceções de três colunas. */
export const LARGURAS = { lista: '360px', contexto: '340px', assistente: '380px' } as const;

/**
 * Duas colunas da versão 3: o `urbi-2x1` só aceita presets de largura (`igual`, `estreito`, `mediano`,
 * `largo`; ui-componentes-layout.md § urbi-2x1). O mais perto da referência (lista 551 px · foco 722 px
 * na área de 1289) é `igual` (636 · 636 com o gap); a diferença é do primitivo e está registrada no PR.
 */
export const DUAS_COLUNAS = { largura: 'igual', gap: '16px' } as const;

/** Celular (até 900 px, o corte dos primitivos): uma coluna só. O `index.ts` redesenha ao cruzar o corte. */
export const celular = () => typeof window !== 'undefined' && !!window.matchMedia?.('(max-width: 900px)').matches;

/**
 * O botão Assistente do cabeçalho da coluna esquerda (D-114): só ícone, sem `pequeno`, que sai 48 × 29
 * no `urbi-botao` (D-123, aceito até o pedido 24 ao shell), fundo da IA quando aberto. A tela o põe no fim da linha do título. O negociador humano (D7) não tem Assistente.
 */
export function botaoAssistenteColuna(): TemplateResult | typeof nothing {
  if (soNegociador()) return nothing;
  const aberto = assistenteAberto();
  return html`<urbi-botao variante=${aberto ? 'primario' : 'secundario'} icone="fa-solid fa-wand-magic-sparkles"
    ariaLabel=${aberto ? 'Fechar o Assistente' : 'Abrir o Assistente'} title="Assistente (A)" @click=${() => alternarAssistente()}></urbi-botao>`;
}

/**
 * O botão Buscar do cabeçalho da coluna esquerda (D-126): só ícone, antes do Assistente, em toda tela do
 * corretor (no celular não há a tecla `/`). Abre a busca global (`abrirBusca`, atalhos.ts). O negociador
 * humano não busca na carteira.
 */
export function botaoBuscarColuna(): TemplateResult | typeof nothing {
  if (soNegociador()) return nothing;
  return html`<urbi-botao variante="secundario" icone="fa-solid fa-magnifying-glass" ariaLabel="Buscar" title="Buscar (/)" @click=${() => void abrirBusca()}></urbi-botao>`;
}

/**
 * Cabeçalho da coluna esquerda: o título à esquerda e, à direita, as ações da tela, o Buscar (D-126) e o
 * Assistente (referência P02: "Conversas · [Nova] [⌕] [✦]"). Toda tela da moldura usa isto na primeira
 * linha da lista, no computador e no celular.
 *
 * As duas linhas têm `quebrar` (#171): com o Buscar (D-126) e os botões só ícone de 48 px (D-123), o
 * cabeçalho de Clientes (Importar · Novo · Buscar · Assistente) passa dos 328 px úteis da coluna de 360,
 * e sem quebra o Buscar e o Assistente ficavam cortados pela borda da coluna (medido em 1280, 1366, 1920
 * e 390; `specs/prints/issue-171/`). Quando não cabe, as ações descem para a linha de baixo; quando cabe,
 * nada muda.
 */
export function cabecalhoColuna(titulo: unknown, acoes?: unknown): TemplateResult {
  return html`<urbi-linha justificar="entre" alinhar="centro" quebrar>
    <urbi-prosa papel="titulo">${titulo}</urbi-prosa>
    <urbi-linha quebrar>${acoes ?? nothing}${botaoBuscarColuna()}${botaoAssistenteColuna()}</urbi-linha>
  </urbi-linha>`;
}

/** Coluna com respiro, que enche e rola por dentro (o `urbi-hospedeiro` é o dono do respiro). */
const coluna = (slot: string, conteudo: unknown) => html`<urbi-hospedeiro slot=${slot} expandir>${conteudo}</urbi-hospedeiro>`;

/**
 * Coluna da direita com o Assistente aberto: o chat é filho direto do painel, com `expandir`, para
 * manter o fill no celular (ui-componentes-conteudo.md § Layout do chat). No `urbi-2x1` o topo vai na
 * zona fixa `direita-topo` (ui-componentes-layout.md § urbi-2x1); o `urbi-3-colunas` não tem zona de
 * topo, então o topo é irmão de altura natural do chat no slot (a coluna é `.slot-wrapper`: o filho
 * `[expandir]` enche o que sobra, ui.md política de slot).
 */
function direitaAssistente(slotTopo: 'direita-topo' | 'direita') {
  const { topo, chat } = painelAssistente();
  return html`<urbi-hospedeiro slot=${slotTopo}>${topo}</urbi-hospedeiro>${chat}`;
}

/** A direita sem nada escolhido nas três colunas: a coluna existe e diz o que a preenche. */
const contextoVazio = () => html`<urbi-estado-vazio expandir icone="fa-regular fa-hand-pointer" mensagem="Escolha um item" submensagem="O contexto dele aparece aqui."></urbi-estado-vazio>`;

const temContexto = (op: OpcoesMoldura) => op.contexto !== undefined && op.contexto !== nothing;

/** As três colunas da v2: só com o Assistente aberto ou com o centro solto (ver o topo do arquivo). */
function tresColunas(op: OpcoesMoldura, aberto: boolean): TemplateResult {
  const r = op.rotulos ?? {};
  const contexto = temContexto(op) ? op.contexto : contextoVazio();
  return html`<urbi-3-colunas
    largura-esquerda=${LARGURAS.lista} largura-direita=${aberto ? LARGURAS.assistente : LARGURAS.contexto}
    label-esquerda=${r.lista ?? 'Lista'} label-centro=${r.centro ?? 'Foco'} label-direita=${aberto ? 'Assistente' : (r.contexto ?? 'Contexto')}
    painel-ativo=${aberto ? 'direita' : (op.painel ?? 'centro')}>
    ${coluna('esquerda', op.lista)}
    ${op.centroSolto ? op.centro : coluna('centro', op.centro)}
    ${aberto ? direitaAssistente('direita') : coluna('direita', contexto)}
  </urbi-3-colunas>`;
}

/**
 * O foco das duas colunas: o centro e, embaixo dele, o que era a coluna de contexto, como filhos DIRETOS
 * do `urbi-hospedeiro` da coluna. Assim o filho `expandir` (a ficha com a aba Conversa, o compositor fixo
 * embaixo) segue enchendo a altura, pela política de slot do hospedeiro (ui-componentes-layout.md); um
 * `urbi-stack` no meio quebraria a cadeia de altura.
 */
const foco = (op: OpcoesMoldura) => html`${op.centro}${temContexto(op) ? op.contexto : nothing}`;

/** Celular: uma coluna, o painel ativo primeiro e o resto embaixo (nada some; não há abas). */
function umaColuna(op: OpcoesMoldura): TemplateResult {
  const lista = op.lista === undefined || op.lista === nothing ? nothing : op.lista;
  const partes = op.painel === 'centro' || op.painel === 'direita'
    ? html`${foco(op)}${lista}`
    : html`${lista}${foco(op)}`;
  return html`<urbi-hospedeiro expandir>${partes}</urbi-hospedeiro>`;
}

function colunas(op: OpcoesMoldura): TemplateResult {
  const aberto = assistenteAberto() && !soNegociador();
  if (op.lista === undefined) {
    return html`<urbi-2x1>
      ${coluna('esquerda', op.centro)}
      ${aberto ? direitaAssistente('direita-topo') : op.contexto === undefined ? nothing : coluna('direita', op.contexto)}
    </urbi-2x1>`;
  }
  if (aberto || op.centroSolto || op.tresColunas) return tresColunas(op, aberto);
  if (celular()) return umaColuna(op);
  return html`<urbi-2x1 largura=${DUAS_COLUNAS.largura} gap=${DUAS_COLUNAS.gap}>
    ${coluna('esquerda', op.lista)}
    ${coluna('direita', foco(op))}
  </urbi-2x1>`;
}

/** A moldura de uma tela do corretor. `atualizar` redesenha o app (Assistente, celular). */
export function moldura(op: OpcoesMoldura, _atualizar: () => void): TemplateResult {
  return colunas(op);
}

/**
 * Tela que ainda não está na moldura: o Assistente aberto divide a página com ela, foco à esquerda e
 * Assistente à direita. Fechado, a tela segue como sempre foi.
 */
export function comAssistente(tela: unknown): unknown {
  if (!assistenteAberto() || soNegociador()) return tela;
  return html`<urbi-2x1>${coluna('esquerda', tela)}${direitaAssistente('direita-topo')}</urbi-2x1>`;
}
