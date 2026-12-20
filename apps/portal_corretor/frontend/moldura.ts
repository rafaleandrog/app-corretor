import { html, nothing, type TemplateResult } from 'lit';
import { soNegociador } from './apoio.js';
import { abrirBusca } from './atalhos.js';
import { alternarAssistente, assistenteAberto, painelAssistente } from './telas/assistente.js';

// Moldura do Padrão B revista pela rodada 4 (D-155; `specs/layout/README.md` § 7, versão 3):
//
//   urbi-shell-page (index.ts, modo dashboard)   barra e cabeçalho do shell, com o Criar no cabeçalho da
//                                                página; o menu é o `nav` do manifesto, no nome do app —
//                                                a app NÃO desenha trilho nem coluna de menu própria
//     urbi-3-colunas (gap 8 px)                  DUAS colunas visíveis: a lista na `esquerda` e o foco na
//                                                `direita`, cada uma com a largura da referência R4 da tela
//                                                (`REFERENCIAS_R4`); o `centro` fica vazio e com largura 0,
//                                                e os dois gaps de 8 px somam os 16 px entre as colunas. O que
//                                                era a terceira coluna (contexto) desce para dentro do foco,
//                                                embaixo do centro. Sem lista: foco e contexto no `urbi-2x1`
//     celular (≤ 900 px)                         UMA coluna: o painel ativo primeiro (`painel`), o resto
//                                                embaixo, sem abas
//
// Por que o `urbi-3-colunas` e não o `urbi-2x1`: o `urbi-2x1` só tem presets de largura (`igual`, 15, 22 e
// 30%; ui-componentes-layout.md § urbi-2x1), e o `urbi-3-colunas` aceita largura livre nas laterais
// (`largura-esquerda`/`largura-direita`, § urbi-3-colunas). E o Assistente aberto usa o MESMO template:
// o foco muda do slot `direita` para o `centro` (só o atributo `slot` do mesmo hospedeiro) e o painel
// entra na `direita` (D-109). Lista e foco não são recriados ao abrir e fechar, e o rascunho de um
// formulário no foco sobrevive (`PcTelaConta`).
//
// Seguem em `urbi-3-colunas` com 360 · flexível · 340 (a moldura v2) até a fase de cada tela: o centro solto
// (`centroSolto`: o quadro do Funil, que só enche a altura como filho direto do slot do centro) e o Estúdio
// inteiro (`tresColunas`: o par feed + redator do pedido aberto tem a mesma regra, e a tela não alterna de
// moldura; I7).
//
// O botão Assistente fica no fim do cabeçalho da coluna esquerda de toda tela (`botaoAssistenteColuna`,
// D-114); aberto, o Assistente ocupa a coluna da direita (D-109). Só primitivos, sem CSS estrutural:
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
   * (nas três colunas da v2); sem lista, no `urbi-2x1`, o centro segue embrulhado.
   */
  centroSolto?: boolean;
  /**
   * A tela segue inteira nas três colunas da v2 até a fase dela (D-155: o Estúdio, I7). Sem isso ela
   * alternaria entre duas e três colunas conforme o centro fica solto (pedido aberto, feed + redator).
   */
  tresColunas?: boolean;
  /**
   * "O que eu preciso saber para decidir": nas duas colunas, embaixo do centro, no foco (com o Assistente
   * aberto também). Nas três colunas da v2, a coluna da direita, onde o Assistente aberto toma o lugar dela.
   */
  contexto?: unknown;
  /**
   * Referência R4 do computador cujas larguras a tela usa (lista · foco). Tela sem referência própria usa a
   * da análoga mais próxima. Padrão: `clientes` (lista e ficha). Só vale com `lista` e fora das exceções v2.
   */
  referencia?: ReferenciaR4;
  /** Rótulos das abas do celular. */
  rotulos?: { lista?: string; centro?: string; contexto?: string };
  /** Coluna aberta no celular (padrão: o centro). Clientes sem cliente escolhido abre na lista. */
  painel?: 'esquerda' | 'centro' | 'direita';
}

/** Larguras da moldura v2 (`specs/layout/README.md` § 3): as duas exceções de três colunas e o Assistente aberto. */
export const LARGURAS = { lista: '360px', contexto: '340px', assistente: '380px' } as const;

/**
 * Largura da coluna esquerda de cada referência R4 do computador, em px na área da app de 1289 px
 * (`specs/layout/R4-*-computador.layout.json`); a direita é o resto menos os 16 px entre as colunas.
 */
export const REFERENCIAS_R4 = {
  clientes: 551,
  'para-voce': 551,
  agentes: 525,
  inicio: 861,
  conversao: 654,
  negocio: 783,
  ajustes: 835,
  imovel: 835,
  pagina: 835,
  'novo-imovel': 886,
} as const;
export type ReferenciaR4 = keyof typeof REFERENCIAS_R4;

/**
 * Duas colunas da versão 3 no `urbi-3-colunas`: área de 1289 px e 16 px entre as colunas, como nas
 * referências. O `gap` do primitivo vale entre as três colunas (ui-componentes-layout.md § urbi-3-colunas);
 * com o centro vazio de largura 0, os dois gaps de 8 px somam os 16 px. As larguras são proporcionais à
 * área (`calc` sobre os 100% menos os 16 px): em 1289 px saem as da referência, e em outra largura o centro
 * segue com 0 e nada rola de lado. O primitivo passa o valor ao CSS (o `calc()` "o CSS renderiza", § urbi-inbox,
 * Resize da sidebar); sem `redimensionavel`, não há arrasto que o leia.
 */
export const DUAS_COLUNAS = { area: 1289, entre: 16, gap: '8px' } as const;

/** As larguras (esquerda, direita) da referência, em fração da área útil (a área menos os 16 px). */
export function largurasDuasColunas(ref: ReferenciaR4 = 'clientes'): { esquerda: string; direita: string } {
  const util = DUAS_COLUNAS.area - DUAS_COLUNAS.entre;
  const f = REFERENCIAS_R4[ref] / util;
  const parte = (x: number) => `calc((100% - ${DUAS_COLUNAS.entre}px) * ${x.toFixed(5)})`;
  return { esquerda: parte(f), direita: parte(1 - f) };
}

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

/** As três colunas da v2: só com o centro solto ou na tela que segue inteira nelas (ver o topo do arquivo). */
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
  // Sem `painel`, o padrão é o centro (OpcoesMoldura.painel): o foco vem primeiro.
  const partes = op.painel === 'esquerda'
    ? html`${lista}${foco(op)}`
    : html`${foco(op)}${lista}`;
  return html`<urbi-hospedeiro expandir>${partes}</urbi-hospedeiro>`;
}

/**
 * As duas colunas da versão 3 e o Assistente aberto, no MESMO template (B2 da revisão do PR #400): a lista
 * fica sempre no hospedeiro da `esquerda`, e o foco num só hospedeiro, que muda de slot (`direita` fechado,
 * `centro` aberto). O Lit só troca atributos: as telas da lista e do foco não são recriadas e o que elas
 * guardam em `@state` (o rascunho de um formulário) fica. Aberto, as larguras voltam às da v2 (360 ·
 * flexível · 380) e o painel do Assistente entra na `direita` (D-109); no celular, a aba dele.
 */
function duasColunas(op: OpcoesMoldura, aberto: boolean): TemplateResult {
  const r = op.rotulos ?? {};
  const l = largurasDuasColunas(op.referencia);
  return html`<urbi-3-colunas gap=${DUAS_COLUNAS.gap}
    largura-esquerda=${aberto ? LARGURAS.lista : l.esquerda} largura-direita=${aberto ? LARGURAS.assistente : l.direita}
    painel-esquerda="principal" painel-direita=${aberto ? 'secundario' : 'principal'}
    label-esquerda=${r.lista ?? 'Lista'} label-centro=${r.centro ?? 'Foco'} label-direita=${aberto ? 'Assistente' : (r.centro ?? 'Foco')}
    painel-ativo=${aberto ? 'direita' : (op.painel === 'esquerda' ? 'esquerda' : 'direita')}>
    ${coluna('esquerda', op.lista)}
    <urbi-hospedeiro slot=${aberto ? 'centro' : 'direita'} expandir>${foco(op)}</urbi-hospedeiro>
    ${aberto ? direitaAssistente('direita') : nothing}
  </urbi-3-colunas>`;
}

function colunas(op: OpcoesMoldura): TemplateResult {
  const aberto = assistenteAberto() && !soNegociador();
  if (op.lista === undefined) {
    return html`<urbi-2x1>
      ${coluna('esquerda', op.centro)}
      ${aberto ? direitaAssistente('direita-topo') : op.contexto === undefined ? nothing : coluna('direita', op.contexto)}
    </urbi-2x1>`;
  }
  if (op.centroSolto || op.tresColunas) return tresColunas(op, aberto);
  // Celular sem o Assistente: uma coluna. Cruzar os 900 px troca de template e recria as telas (o
  // `index.ts` redesenha ao cruzar o corte); abrir e fechar o Assistente no computador não.
  if (celular() && !aberto) return umaColuna(op);
  return duasColunas(op, aberto);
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
