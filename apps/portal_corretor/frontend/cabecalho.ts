import { html, nothing, type TemplateResult } from 'lit';
import type { UrbiVersoAPI } from '@urbiverso/sdk';
import { menuCriar } from './criar.js';
import { celular } from './moldura.js';
import { alternarAssistente, assistenteAberto } from './telas/assistente.js';
import { abrirBusca } from './telas/buscar.js';
import { fecharMenu, type Acao } from './visual.js';

declare const urbiVerso: UrbiVersoAPI;

// O cabeçalho igual de toda tela do corretor (rodada 5, R5-03; `specs/telas/rodada5/REGRAS.md` § 2):
//
//   Título                         [ações da tela] · conta · Buscar · Assistente · Criar
//   frase de estado
//
// Quem desenha é o `index.ts`, no `urbi-shell-page`. A tela só INFORMA, e nunca desenha o próprio título:
//
//   export const cabecalhoImoveis = (): Cabecalho => ({
//     titulo: 'Imóveis',
//     subtitulo: '3 publicados · 1 rascunho',                          // a frase de estado; pode faltar
//     voltar: { texto: 'Clientes', sub: '/clientes' },                 // só em tela dentro de outra
//     acoes: [
//       { rotulo: 'Novo', icone: 'fa-solid fa-plus', aoEscolher: novo },   // botão; no celular, dentro do ⋯
//       { rotulo: 'Importar', sub: '/x', noMenu: true },                   // sempre dentro do ⋯
//     ],
//   });
//
// No máximo UMA ação com texto (REGRAS.md § 2); o resto vai com `noMenu`. A entrada da tela em `TELAS` (index.ts) aponta a função em `cabecalho`. A função roda a cada redesenho do
// app: leia o estado do módulo nela e chame o `atualizar` que a tela já recebe quando ele mudar.
//
// Frase que só um componente conhece (a contagem que ele leu da API): `informarFrase(this, '6 clientes')`
// quando o dado chega. Ela vale mais que o `subtitulo`. Saindo o componente da página, a frase sai sozinha, e
// a que ele informar depois de sair (resposta atrasada) é ignorada: a tela não precisa cuidar disso.
// `soltarFrase(this)` serve para quando o componente continua na página e o dado deixou de existir (falha, outra aba).

export interface AcaoCabecalho extends Acao {
  /** Sempre no menu ⋯. Sem ele: botão no computador e item do ⋯ no celular. */
  noMenu?: true;
  /** Exceção: segue botão também no celular (o Salvar da Página, que precisa mostrar se há o que gravar). */
  botaoNoCelular?: true;
  /** Padrão `secundario`: a ação primária do cabeçalho é o Criar. */
  variante?: 'primario' | 'secundario';
  /** Só no botão: o item de menu não tem os dois estados, e a ação desabilitada não aparece no ⋯. */
  desabilitado?: boolean;
  carregando?: boolean;
}

export interface Cabecalho {
  titulo: string;
  /** A frase de estado, embaixo do título. */
  subtitulo?: string;
  /** Voltar para a tela de cima (`sub`: a sub-rota), à esquerda do título. */
  /** `aoVoltar`: o que o clique normal faz no lugar de navegar (a tela que fecha o item em si mesma); o link segue o `sub`. */
  voltar?: { texto: string; sub: string; aoVoltar?: () => void };
  acoes?: AcaoCabecalho[];
}

// ---------- Frase informada por um componente ----------

const frases = new Map<object, string>();
let aoMudar: () => void = () => {};

/** O `index.ts` se registra para redesenhar o cabeçalho quando a frase muda. */
export function aoMudarFrase(fn: () => void) {
  aoMudar = fn;
}

/** Componentes que já soltam a frase sozinhos ao sair da página. */
const vigiados = new WeakSet<object>();

/** A frase de estado de quem conhece o dado. `dono` é o componente; a última informada vale. */
export function informarFrase(dono: object, frase: string) {
  const componente = dono as { isConnected?: boolean; addController?: (c: { hostDisconnected(): void }) => void };
  // O Lit ainda roda `updated()` num componente que já saiu da página.
  if (componente.isConnected === false) return;
  if (!vigiados.has(dono)) {
    vigiados.add(dono);
    componente.addController?.({ hostDisconnected: () => soltarFrase(dono) });
  }
  if (frases.get(dono) === frase) return;
  frases.delete(dono);
  frases.set(dono, frase);
  aoMudar();
}

/** A frase deste componente sai do cabeçalho. */
export function soltarFrase(dono: object) {
  if (frases.delete(dono)) aoMudar();
}

const fraseInformada = () => [...frases.values()].at(-1);

/** A frase que o cabeçalho mostra: a do componente, ou a da tela. */
export const fraseDoCabecalho = (c: Cabecalho): string => fraseInformada() ?? c.subtitulo ?? '';

// ---------- Desenho (index.ts) ----------

function botao(a: AcaoCabecalho): TemplateResult {
  const variante = a.variante ?? 'secundario';
  return a.sub
    ? html`<urbi-botao variante=${variante} icone=${a.icone ?? nothing} href=${urbiVerso.href(a.sub)}>${a.rotulo}</urbi-botao>`
    : html`<urbi-botao variante=${variante} icone=${a.icone ?? nothing} ?desabilitado=${!!a.desabilitado} ?carregando=${!!a.carregando}
        @click=${() => a.aoEscolher?.()}>${a.rotulo}</urbi-botao>`;
}

function menuMais(itens: AcaoCabecalho[]): TemplateResult {
  return html`<urbi-dropdown flutuante>
    <urbi-botao slot="trigger" variante="secundario" icone="fa-solid fa-ellipsis" ariaLabel="Mais ações" title="Mais ações"></urbi-botao>
    <urbi-stack slot="menu">${itens.map(
      (a) => html`<urbi-dropdown-item icone=${a.icone ?? nothing} ?perigo=${!!a.perigo}
        @urbi:dropdown-select=${(ev: Event) => (fecharMenu(ev), a.sub ? urbiVerso.navegarSub(a.sub) : a.aoEscolher?.())}>${a.rotulo}</urbi-dropdown-item>`,
    )}</urbi-stack>
  </urbi-dropdown>`;
}

function acoesDaTela(acoes: AcaoCabecalho[]) {
  const noMais = (a: AcaoCabecalho) => !!a.noMenu || (celular() && !a.botaoNoCelular);
  const itens = acoes.filter((a) => noMais(a) && !a.desabilitado);
  return html`${acoes.filter((a) => !noMais(a)).map(botao)}${itens.length ? menuMais(itens) : nothing}`;
}

/** Buscar (D-126): só ícone nos dois tamanhos; no celular não há a tecla `/`. */
const botaoBuscar = () =>
  html`<urbi-botao variante="secundario" icone="fa-solid fa-magnifying-glass" ariaLabel="Buscar" title="Buscar (/)" @click=${() => abrirBusca()}></urbi-botao>`;

/** Assistente (D-109): com o nome no computador, só ícone no celular; na cor primária enquanto está aberto. */
function botaoAssistente(): TemplateResult {
  const aberto = assistenteAberto();
  return html`<urbi-botao variante=${aberto ? 'primario' : 'secundario'} icone="fa-solid fa-wand-magic-sparkles"
    ariaLabel=${aberto ? 'Fechar o Assistente' : 'Abrir o Assistente'} title="Assistente (A)" @click=${() => alternarAssistente()}>${celular() ? nothing : 'Assistente'}</urbi-botao>`;
}

/** O Voltar, no slot `voltar`: clique normal navega dentro do app (ou chama o `aoVoltar`); Ctrl+clique abre em outra aba. */
export function voltarDoCabecalho(c: Cabecalho) {
  const v = c.voltar;
  if (!v) return nothing;
  return html`<urbi-botao-voltar slot="voltar" texto=${v.texto} rotulo=${`Voltar para ${v.texto}`} href=${urbiVerso.href(v.sub)}
    @urbi:voltar=${(e: Event) => (e.preventDefault(), v.aoVoltar ? v.aoVoltar() : urbiVerso.navegarSub(v.sub))}></urbi-botao-voltar>`;
}

/**
 * O lado direito do cabeçalho, no slot `actions`. `comum`: Buscar, Assistente e Criar, que o negociador humano
 * e a equipe da plataforma não têm. `conta`: o seletor de conta, à esquerda do Buscar; no
 * celular, na linha de cima: o slot `actions` do primitivo não encolhe, e o seletor empurraria o Criar para fora da tela.
 */
export function acoesDoCabecalho(c: Cabecalho, { comum, conta }: { comum: boolean; conta: unknown }) {
  if (!comum && conta === nothing && !c.acoes?.length) return nothing;
  const emCima = conta !== nothing && celular();
  const linha = html`<urbi-linha slot=${emCima ? nothing : 'actions'} quebrar>
    ${acoesDaTela(c.acoes ?? [])}${emCima ? nothing : conta}${comum ? html`${botaoBuscar()}${botaoAssistente()}${menuCriar()}` : nothing}
  </urbi-linha>`;
  return emCima ? html`<urbi-stack slot="actions">${conta}${linha}</urbi-stack>` : linha;
}
