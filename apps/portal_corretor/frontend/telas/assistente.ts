import { html, nothing, type TemplateResult } from 'lit';
import { keyed } from 'lit/directives/keyed.js';
import { ref } from 'lit/directives/ref.js';
import type { UrbiVersoAPI } from '@urbiverso/sdk';
import { chamarApi, ehContaTrocada, enviar, mensagemDeErro, noCelular, seNaoContaTrocada } from '../apoio';
import { contatoDoEndereco } from '../enderecos';
import { estadoTela } from '../estados';
import { anunciarAtividade } from './agenda';
import { perguntasSugeridas } from '../../comum/assistente';

declare const urbiVerso: UrbiVersoAPI;

// Assistente do Corretor (bloco 9, spec 10.2). Uma `urbi-janela` à direita, por cima de qualquer tela, que não a
// bloqueia (rodada 5, R5-04); no celular o primitivo a mostra como folha de baixo. O `index.ts` a monta uma vez, fora
// das telas: abrir e fechar não mexe em coluna nenhuma nem recria a tela, e o que se digita na janela sobrevive à
// navegação. O botão fica no cabeçalho da página (D-126); `/assistente` abre o Início com ela aberta. A conversa e o
// "aberto" ficam em memória, fora do componente.

interface Proposta {
  tipo: string;
  resumo: string;
  rota: string;
  corpo: Record<string, unknown>;
}
interface Resposta {
  resposta: string;
  artigos: { id: string; titulo: string; secao: string }[];
  tela: { sub: string; nome: string } | null;
  acao: Proposta | null;
  sem_ia: boolean;
}
interface Mensagem {
  id: number;
  autorId: number;
  autorNome: string;
  autorIcone?: string;
  texto: string;
  criadoEm: string;
  /** O que vai no histórico para a IA (sem o rodapé de artigos). */
  bruto: string;
}

const ASSISTENTE = -1;
// Documentação da app, servida pela plataforma (ver URL_DOCS em comum/assistente.ts; o comum traz
// a base de ajuda inteira, que não precisa ir para o navegador).
const URL_DOCS = '/portal_corretor/docs';
/** Link absoluto: o markdown abre numa aba; link interno sem protocolo viraria evento sem ouvinte. */
const linkDocs = () => `${window.location.origin}${URL_DOCS}`;

/** Estado da conversa, fora do componente: sobrevive à troca de tela. */
const conversa = {
  mensagens: [] as Mensagem[],
  proposta: null as Proposta | null,
  irPara: null as { sub: string; nome: string } | null,
  contato: null as { id: number; nome: string } | null,
  /** Tela em que o corretor está: vai como "tela atual" para puxar o artigo dela. */
  telaAnterior: '/',
  /** Janela aberta. */
  aberto: false,
  /** Onde o corretor deixou a janela ao arrastá-la (`urbi:janela-movida`); `null`: junto à direita. */
  posicao: null as { x: number; y: number } | null,
  /** Contato da ficha aberta (a ficha avisa ao carregar): o Assistente abre já sobre ele. */
  foco: null as { id: number; nome: string } | null,
  /** Slot `assistente` liberado (`GET /assistente/ia`); `null` enquanto a sonda não voltou. */
  ia: null as boolean | null,
  pensando: false,
  /** Texto que um chip de pergunta sugerida pôs no campo (`valorInicial` do redator; volta a '' ao enviar ou apagar). */
  rascunho: '',
  seq: 0,
  /**
   * A conta de trabalho dona da conversa (`contaDeTrabalho`). `undefined`: ainda nenhuma. A conversa é
   * de uma conta só: mensagens, contato, ação proposta e sonda são da conta em que nasceram.
   */
  conta: undefined as number | null | undefined,
  /** Redesenho do app (o `requestUpdate` do componente raiz), registrado por `aoMudarAssistente`. */
  atualizar: () => {},
};

/**
 * O app avisa a conta de trabalho a cada mudança de contexto e a cada escolha no seletor. Conta diferente
 * da dona da conversa: a conversa recomeça vazia (sem contato, sem ação proposta, sem a sonda da conta
 * anterior). O que estava em voo é descartado pelo guarda do envio (`ContaTrocada`, apoio.ts). A janela continua aberta, e a sonda de IA roda de novo.
 */
export function contaDoAssistente(conta: number | null) {
  if (conversa.conta === conta) return;
  const tinhaConta = conversa.conta !== undefined;
  conversa.conta = conta;
  if (!tinhaConta) return;
  sondaSeq++;
  conversa.mensagens = [];
  conversa.proposta = null;
  conversa.irPara = null;
  conversa.contato = null;
  conversa.foco = null;
  conversa.ia = null;
  conversa.pensando = false;
  conversa.rascunho = '';
  if (conversa.aberto) sondarIa();
  conversa.atualizar();
}

/** O app avisa a tela em que o corretor está; `/assistente` é Hoje. */
export function lembrarTela(sub: string) {
  conversa.telaAnterior = sub === '/assistente' ? '/' : sub;
}

/** A ficha avisa o contato em foco, para o Assistente aberto nela já falar dele. */
export function lembrarContato(contato: { id: number; nome: string }) {
  conversa.foco = contato;
}

/** Contato da ficha aberta agora, se a ficha já avisou quem é. */
export function contatoEmFoco(): { id: number; nome: string } | null {
  // A ficha em Clientes é o item selecionado na URL (`?item=`), que muda sem trocar de tela.
  const id = contatoDoEndereco(conversa.telaAnterior, typeof window === 'undefined' ? '' : window.location.search);
  return id !== null && conversa.foco?.id === id ? conversa.foco : null;
}

export const assistenteAberto = () => conversa.aberto;

/**
 * Sonda sem custo do slot, a cada abertura de `abrirAssistente`: uma falha passageira não fica presa, a próxima
 * abertura sonda de novo. Trocar de conta com a janela aberta sonda de novo (`contaDoAssistente`), e a sonda da conta anterior é descartada. Só a resposta mais recente vale.
 */
let sondaSeq = 0;
function sondarIa() {
  const minha = ++sondaSeq;
  chamarApi('/assistente/ia').then(
    (r) => minha === sondaSeq && ((conversa.ia = !!r?.assistente), conversa.atualizar()),
    seNaoContaTrocada(() => minha === sondaSeq && ((conversa.ia = false), conversa.atualizar())),
  );
}

/** Abre a janela, levando o contato da ficha aberta quando não há outro escolhido. */
export function abrirAssistente() {
  conversa.contato ??= contatoEmFoco();
  conversa.aberto = true;
  sondarIa();
  conversa.atualizar();
  rolarAoFim();
}

export function fecharAssistente() {
  conversa.aberto = false;
  conversa.atualizar();
}

export const alternarAssistente = () => (conversa.aberto ? fecharAssistente() : abrirAssistente());

/**
 * Abre o Assistente já com uma pergunta (a Dica de Hoje sem ação executável, P01): a janela abre e a
 * pergunta sai como se o corretor a tivesse digitado. Com uma resposta em voo, só abre.
 */
export function abrirAssistenteCom(pergunta: string) {
  abrirAssistente();
  if (!conversa.pensando) void perguntar(pergunta).catch(() => {});
}

/** Abre o Assistente sobre um contato (ficha do contato: "perguntar ao Assistente sobre este cliente"). */
export function abrirAssistenteSobre(contato: { id: number; nome: string }) {
  conversa.contato = contato;
  abrirAssistente();
}

/** Redesenho do app quando a conversa muda (o `requestUpdate` do componente raiz). */
export function aoMudarAssistente(atualizar: () => void) {
  conversa.atualizar = atualizar;
}

let janela: Element | undefined;

/**
 * O fim da conversa à vista: na janela quem rola é o corpo dela, e o `urbi-chat` sem redator tem a altura natural
 * (ui-componentes-layout.md § urbi-janela, Slots). A espera é o desenho das mensagens em markdown.
 */
function rolarAoFim() {
  if (!conversa.aberto || !conversa.mensagens.length || typeof window === 'undefined') return;
  window.setTimeout(() => {
    const corpo = [...(janela?.children ?? [])].filter((e) => !e.slot);
    if (conversa.aberto) corpo.at(-1)?.scrollIntoView?.({ block: 'end' });
  }, 250);
}

const meuId = () => urbiVerso.usuario()?.id ?? 0;

function anotar(autorId: number, texto: string, bruto = texto) {
  conversa.mensagens = [
    ...conversa.mensagens,
    { id: ++conversa.seq, autorId, autorNome: autorId === ASSISTENTE ? 'Assistente' : (urbiVerso.usuario()?.nome ?? 'Você'), ...(autorId === ASSISTENTE ? { autorIcone: 'fa-solid fa-wand-magic-sparkles' } : {}), texto, bruto, criadoEm: new Date().toISOString() },
  ];
  conversa.atualizar();
  rolarAoFim();
}

/** `aoEnviar` do redator: o campo fica travado até a resposta; outra pergunta em curso é recusada. */
async function perguntar(pergunta: string) {
  const p = pergunta.trim();
  if (!p) return;
  if (conversa.pensando) throw new Error('Aguarde a resposta anterior.');
  const historico = conversa.mensagens.slice(-6).map((m) => ({ autor: m.autorId === ASSISTENTE ? 'assistente' : 'eu', texto: m.bruto }));
  anotar(meuId(), p);
  conversa.rascunho = '';
  conversa.pensando = true;
  conversa.proposta = null;
  conversa.irPara = null;
  let trocada = false;
  try {
    const r = (await enviar('POST', '/assistente/perguntar', {
      pergunta: p,
      tela: conversa.telaAnterior,
      historico,
      ...(conversa.contato ? { contato_id: conversa.contato.id } : {}),
    })) as Resposta;
    const fontes = r.artigos.length
      ? `\n\n**Na ajuda:** ${r.artigos.map((a) => (a.secao && a.secao !== a.titulo ? `${a.titulo} › ${a.secao}` : a.titulo)).join(' · ')} — [abrir a documentação](${linkDocs()})`
      : '';
    conversa.proposta = r.acao;
    conversa.irPara = r.tela && r.tela.sub !== '/assistente' ? r.tela : null;
    anotar(ASSISTENTE, `${r.resposta}${fontes}`, r.resposta);
  } catch (e) {
    // A conta mudou com a pergunta em voo (guarda do envio): a resposta, ou o erro, é da conversa
    // anterior, que já recomeçou vazia; nada é anotado nem destravado na nova.
    trocada = ehContaTrocada(e);
    if (!trocada) anotar(ASSISTENTE, `Não consegui responder: ${mensagemDeErro(e)}`);
  } finally {
    if (!trocada) conversa.pensando = false;
    conversa.atualizar();
    rolarAoFim();
  }
}

async function confirmar() {
  const p = conversa.proposta;
  if (!p) return;
  conversa.proposta = null;
  conversa.atualizar();
  try {
    // Conta trocada com o envio em voo: `enviar` rejeita, e nada é anunciado.
    const criada = await enviar('POST', p.rota, p.corpo);
    if (p.rota === '/atividades') anunciarAtividade(criada);
    anotar(ASSISTENTE, `Feito: ${p.resumo}`);
    urbiVerso.notificar('Feito.', 'sucesso');
  } catch (e) {
    // Conta trocada com a ação em voo: o "Feito" e o erro são da conversa anterior.
    if (!ehContaTrocada(e)) anotar(ASSISTENTE, `Não deu para fazer: ${mensagemDeErro(e)}`);
  }
}

function recusar() {
  conversa.proposta = null;
  anotar(ASSISTENTE, 'Combinado, não fiz nada.');
}

/** Chip de pergunta sugerida: preenche o campo com a pergunta, para o corretor enviar ou ajustar. */
export function preencherPergunta(pergunta: string) {
  conversa.rascunho = pergunta;
  conversa.atualizar();
}

/** O campo ficou vazio: o mesmo chip volta a preencher (o redator só reaplica `valorInicial` quando ele muda). */
function aoMudarRascunho(e: CustomEvent<{ texto: string }>) {
  if (e.detail.texto || !conversa.rascunho) return;
  conversa.rascunho = '';
  conversa.atualizar();
}

/** A conversa vazia (P05): o que dá para pedir. */
export const EXEMPLO_CONVERSA_VAZIA = 'Pergunte sobre o app ou peça algo. Nada é feito sem a sua confirmação.';

const ROTULO_CRIAR: Record<string, string> = {
  tarefa: 'Criar a tarefa',
  ligacao: 'Criar a ligação',
  mensagem: 'Criar a mensagem',
  retorno: 'Criar o retorno',
  reuniao: 'Marcar a reunião',
  visita: 'Marcar a visita',
};

/** O botão principal do cartão "Vou fazer isto" diz a ação, nunca "Confirmar". */
export function rotuloDaAcao(p: { tipo: string; corpo: Record<string, unknown> }): string {
  if (p.tipo === 'agendar_peca') return 'Agendar a peça';
  return ROTULO_CRIAR[String(p.corpo.tipo)] ?? ROTULO_CRIAR.tarefa;
}

function sobre(nome: string) {
  return html`<urbi-linha justificar="entre" alinhar="centro">
    <urbi-badge>Sobre: ${nome}</urbi-badge>
    <urbi-botao variante="texto" @click=${() => ((conversa.contato = null), conversa.atualizar())}>Tirar</urbi-botao>
  </urbi-linha>`;
}

function conversaVazia() {
  const perguntas = perguntasSugeridas(conversa.telaAnterior);
  return html`<urbi-prosa papel="secundario">${EXEMPLO_CONVERSA_VAZIA}</urbi-prosa>
    <urbi-chips-atalho aria-label="Perguntas sugeridas" .opcoes=${perguntas.map((p) => ({ id: p, rotulo: p }))} ativo=""
      @urbi:chip-atalho:click=${(e: CustomEvent<{ id: string }>) => preencherPergunta(e.detail.id)}></urbi-chips-atalho>`;
}

function vouFazerIsto(p: Proposta) {
  return html`<urbi-card titulo="Vou fazer isto" icone="fa-solid fa-circle-question">
    <urbi-prosa>${p.resumo}</urbi-prosa>
    <urbi-prosa papel="secundario">Nada é feito sem a sua confirmação.</urbi-prosa>
    <urbi-linha>
      <urbi-botao variante="primario" icone="fa-solid fa-check" @click=${() => confirmar()}>${rotuloDaAcao(p)}</urbi-botao>
      <urbi-botao variante="fantasma" @click=${() => recusar()}>Cancelar</urbi-botao>
    </urbi-linha>
  </urbi-card>`;
}

/**
 * A janela do Assistente. Fica sempre montada, aberta ou não: o texto digitado é do redator e sobrevive a fechar e
 * abrir. O corpo rola por dentro e o campo fica no rodapé, fora da rolagem. O redator é recriado na troca de conta: o
 * texto era da conta anterior.
 */
export function janelaAssistente(): TemplateResult {
  const { proposta, irPara, contato } = conversa;
  return html`<urbi-janela titulo="Assistente" arrastavel ?aberta=${conversa.aberto} .posicao=${conversa.posicao}
    ${ref((e) => (janela = e))}
    @urbi:janela-fechar=${() => fecharAssistente()}
    @urbi:janela-movida=${(e: CustomEvent) => (conversa.posicao = e.detail.posicao)}>
    ${conversa.ia === false ? estadoTela('ia_indisponivel', { mensagem: 'IA indisponível agora: respondo com os artigos da ajuda do app.' }) : nothing}
    ${contato ? sobre(contato.nome) : nothing}
    ${conversa.mensagens.length
      ? html`<urbi-chat sem-redator markdown .itens=${conversa.mensagens} .usuarioAtualId=${meuId()}></urbi-chat>`
      : conversaVazia()}
    ${proposta ? vouFazerIsto(proposta) : nothing}
    ${irPara
      ? html`<urbi-linha><urbi-botao variante="secundario" icone="fa-solid fa-arrow-right" href=${urbiVerso.href(irPara.sub)}
          @click=${() => noCelular() && fecharAssistente()}>Ir para ${irPara.nome}</urbi-botao></urbi-linha>`
      : nothing}
    ${keyed(conversa.conta, html`<urbi-redator slot="rodape" expandir enter-envia audio chave-audio="portal_corretor:assistente"
      placeholder=${conversa.pensando ? 'Pensando…' : 'Pergunte ou peça algo'}
      .valorInicial=${conversa.rascunho}
      .aoEnviar=${(d: { texto: string }) => perguntar(d.texto)}
      @urbi:redator-rascunho=${aoMudarRascunho}></urbi-redator>`)}
  </urbi-janela>`;
}
