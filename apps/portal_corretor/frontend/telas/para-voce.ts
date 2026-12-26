import { html, nothing } from 'lit';
import { ref } from 'lit/directives/ref.js';
import type { UrbiVersoAPI } from '@urbiverso/sdk';
import { chamarApi, contaDeTrabalho, ehContaTrocada, enviar, gesto, mensagemDeErro, noGesto, reais } from '../apoio.js';
import { itemDaUrl, itemNaUrl, noCelular } from '../visual.js';
import { cargaVazia, decisoesNaOrdemDoInicio, entrarEmHoje, iniciarCarga, marcarEntrada, precisaCarregar, receberCarga, telaDeHoje, type FilaPendente, type PassagemPendente } from '../../comum/hoje';
import {
  acaoPrincipal,
  ASSUNTO_DO_VERBO,
  botaoDesfazer,
  confirmacaoDesfazer,
  ehAgente,
  ehDecisao,
  fraseDeEstado,
  fraseDoLidoAParte,
  horaDoRegistro,
  itemPedido,
  quandoComDia,
  quemFez,
  resolvidasHoje,
  ROTULO_AGENTE,
  ROTULO_PASSO,
  VERBO_FEITO,
  type DadosParaVoce,
  type DecisaoTela,
  type FeitaTela,
  type PassoTela,
} from '../../comum/para-voce';
import { prazoCurto } from '../../comum/prazo';
import { estadoDaFalha, estadoTela } from '../estados.js';
import type { Cabecalho } from '../cabecalho.js';
import { moldura, telaInteira } from '../moldura.js';
import { irParaComQuery } from '../criar.js';
import { fusoDaConta } from '../recursos.js';
import { enderecoDaConversaNaFicha } from '../enderecos.js';
import { abrirNegociacao } from './negociacoes.js';

declare const urbiVerso: UrbiVersoAPI;

// Para você (I4; rodada 5, R5-12, `R5-Para-voce*` e roteiro § 2): o que espera a decisão do corretor e o que os
// agentes (e a rotina do app) fizeram sozinhos hoje. Não entra no menu: abre pelo Início (uma decisão da lista
// "Para você" ou o "Ver e desfazer" de "Seus agentes hoje") e pela notificação de entrada nova (`?item=<id>`
// abre o item). Computador (`lista-foco`): à esquerda as duas listas, à direita o item escolhido, a decisão com a
// trilha "Como chegou até você" ou o feito com o Desfazer. Celular: as listas; tocar abre o item como página
// (`?item=`), com Voltar "Para você" que devolve a lista na mesma rolagem.
//
// Sigilo (regra que não se quebra): a tela só mostra o que a rota manda (título, resumo, sugestão, porquê de ter
// parado e trilha), e a rota nunca manda recuo, alvo nem BATNA (`backend/para-voce.ts`, `cartao`). Nada aqui lê
// o mandato. De `GET /inicio` só se usa a ordem (a mesma do Início), nada é mostrado.
// Ela não segura a tela: passado `LIMITE_ORDEM_MS`, a lista é desenhada sem esperar.

/** Linhas de "fizeram hoje" antes de "Ver os N" (roteiro § 2: as três mais recentes). */
export const FEITAS_VISIVEIS = 3;
/** Quanto a ordem do Início pode atrasar a tela, contado junto com a leitura de `/para-voce`. */
export const LIMITE_ORDEM_MS = 1500;
/** Quanto se espera o `popstate` de um `history.back()`. */
const LIMITE_VOLTA_MS = 600;

interface Dados extends DadosParaVoce {
  passagens: PassagemPendente[];
  fila: FilaPendente[];
  /** `passagens` e `fila` vieram de um `GET /inicio` desta conta; sem isso, a ordem é só a da própria rota. */
  ordemLida: boolean;
}

const estado = {
  carga: cargaVazia<Dados>(),
  /** Decisão ou Desfazer em voo (`d<id>` ou `f<id>`), para o botão não ser clicado duas vezes. */
  emVoo: null as string | null,
  /** Há uma pergunta aberta (enviar, descartar, desfazer): não se abre outra. */
  pedindo: false,
  verTodas: false,
  /**
   * Celular: a linha tocada e a altura em que estava, para o Voltar devolver a lista na mesma rolagem; `daLista`: o
   * item na tela foi aberto por ela e nada mais foi navegado, então a entrada de trás é a lista.
   */
  volta: null as { id: number; conta: number | null; topo: number; daLista: boolean } | null,
  /**
   * O item do `?item=` que não está nas listas carregadas (já decidido, ou além das 200): lido à parte por
   * `GET /para-voce/:id`, da conta em que foi pedido. `ausente` = 404 (de outra conta ou apagado).
   */
  avulsa: { id: null as number | null, conta: null as number | null, lendo: false, cartao: null as DecisaoTela | FeitaTela | null, ausente: false, falha: false },
};

const avulsaVazia = () => ({ id: null, conta: null, lendo: false, cartao: null, ausente: false, falha: false });

/** O app avisa que o corretor entrou em Para você (ou trocou de conta): os dados são relidos. */
export function aoAbrirParaVoce() {
  trocarDeConta();
  estado.carga = marcarEntrada(estado.carga);
  // Voltando de um item (celular), a lista fica como estava.
  if (!estado.volta) estado.verTodas = false;
  // Qualquer entrada na tela: já não se sabe o que há atrás no histórico (o tamanho dele para no teto do navegador).
  else estado.volta.daLista = false;
}

function trocarDeConta() {
  estado.carga = entrarEmHoje(estado.carga, contaDeTrabalho());
  if (estado.avulsa.conta !== null && estado.avulsa.conta !== contaDeTrabalho()) estado.avulsa = avulsaVazia();
  if (estado.volta && estado.volta.conta !== contaDeTrabalho()) estado.volta = null;
}

/**
 * `/para-voce` e, para a ordem, `/inicio`: falhando ou passando do limite, a ordem é `null` e a resposta tardia é
 * ignorada (a lista não muda de ordem sob o dedo).
 */
async function lerComOrdem(): Promise<[DadosParaVoce, Partial<Dados> | null]> {
  let relogio: ReturnType<typeof setTimeout> | undefined;
  const limite = new Promise<null>((ok) => { relogio = setTimeout(ok, LIMITE_ORDEM_MS, null); });
  const inicio = chamarApi('/inicio').catch((e: unknown) => {
    if (ehContaTrocada(e)) throw e;
    return null;
  });
  const ordem = Promise.race([inicio, limite]) as Promise<Partial<Dados> | null>;
  // Com `/para-voce` falhando, ninguém espera a ordem: sem rejeição solta.
  ordem.catch(() => {});
  try {
    const lidos = (await chamarApi('/para-voce')) as DadosParaVoce;
    return [lidos, await ordem];
  } finally {
    clearTimeout(relogio);
  }
}

async function carregar(atualizar: () => void) {
  trocarDeConta();
  estado.carga = iniciarCarga(estado.carga);
  atualizar();
  const geracao = estado.carga.geracao;
  // A ação avulsa pode ter mudado de estado (decidida, desfeita): relida junto.
  estado.avulsa = avulsaVazia();
  const g = gesto();
  try {
    const [lidos, ordem] = await g.esperar(lerComOrdem());
    // Sem a ordem desta vez, segue a lida antes (os dados guardados são sempre desta conta).
    const antes = estado.carga.dados;
    const daOrdem = ordem
      ? { passagens: ordem.passagens ?? [], fila: ordem.fila ?? [], ordemLida: true }
      : { passagens: antes?.passagens ?? [], fila: antes?.fila ?? [], ordemLida: antes?.ordemLida ?? false };
    estado.carga = receberCarga(estado.carga, geracao, { dados: lidos && { ...lidos, ...daOrdem } }); // sem dados, é falha
    // Celular: o item de onde se voltou e que já não está nas listas não é procurado depois.
    const volta = estado.volta;
    if (lidos && volta && geracao === estado.carga.geracao && ![...lidos.decisoes.itens, ...lidos.fizeram_hoje].some((x) => x.id === volta.id)) estado.volta = null;
  } catch (e) {
    if (!g.encerrado(e)) estado.carga = receberCarga(estado.carga, geracao, { falha: e });
  } finally {
    atualizar();
  }
}

/** Lê a ação do `?item=` que não veio na lista (`GET /para-voce/:id`); trocada a conta no meio, nada é gravado. */
async function lerAvulsa(id: number, atualizar: () => void) {
  const a = { ...avulsaVazia(), id, conta: contaDeTrabalho(), lendo: true };
  estado.avulsa = a;
  atualizar();
  const g = gesto();
  try {
    const cartao = (await g.esperar(chamarApi(`/para-voce/${id}`))) as DecisaoTela | FeitaTela;
    if (estado.avulsa === a) estado.avulsa = { ...a, lendo: false, cartao };
  } catch (e) {
    if (g.encerrado(e) || estado.avulsa !== a) return;
    const status = (e as { status?: number } | null)?.status;
    estado.avulsa = { ...a, lendo: false, ausente: status === 404, falha: status !== 404 };
  } finally {
    atualizar();
  }
}

// ---------- Ações ----------

/** Uma pergunta por vez: o clique duplo não abre duas confirmações nem manda a decisão duas vezes. */
function umPedido(fn: (g: Parameters<Parameters<typeof noGesto>[0]>[0]) => Promise<void>) {
  return noGesto(async (g) => {
    if (estado.emVoo !== null || estado.pedindo || !g.vivo()) return;
    estado.pedindo = true;
    try {
      await fn(g);
    } finally {
      estado.pedindo = false;
    }
  });
}

/** A tela ainda mostra esta decisão? Sem `?item=`, só no computador (a primeira); no celular é a lista. */
function continuaEm(id: number) {
  const item = itemDaUrl();
  return urbiVerso.subRota() === '/para-voce' && (item === String(id) || (item === null && !noCelular()));
}

/**
 * Sai do item já decidido para as listas. Celular, vindo da lista: volta à entrada dela, senão ficariam duas iguais no
 * histórico e o Voltar seguinte não sairia do lugar (#505). Nos outros casos (link, aviso, computador), só tira o
 * `?item=`; também se o `popstate` da volta não vier a tempo. Diz se voltou.
 */
async function sairDoItem(id: number): Promise<boolean> {
  if (urbiVerso.subRota() !== '/para-voce' || itemDaUrl() !== String(id)) return false;
  const v = estado.volta;
  if (!noCelular() || v?.id !== id || !v.daLista) return itemNaUrl(null), false;
  let relogio: ReturnType<typeof setTimeout> | undefined;
  let chegou = () => {};
  const voltou = new Promise<boolean>((ok) => {
    chegou = () => ok(true);
    window.addEventListener('popstate', chegou);
    relogio = setTimeout(ok, LIMITE_VOLTA_MS, false);
  });
  history.back();
  const ok = await voltou;
  clearTimeout(relogio);
  window.removeEventListener('popstate', chegou);
  if (!ok && urbiVerso.subRota() === '/para-voce' && itemDaUrl() === String(id)) itemNaUrl(null);
  return ok;
}

/** Decidir em voo: um gesto da conta em que o cartão foi clicado; trocada a conta, termina calado. */
function decidir(d: DecisaoTela, corpo: { decisao: 'assumir' | 'descartar' | 'enviar'; texto?: string }, aviso: string, atualizar: () => void, depois?: () => void) {
  return noGesto(async (g) => {
    if (estado.emVoo !== null || !g.vivo()) return;
    estado.emVoo = `d${d.id}`;
    atualizar();
    try {
      await g.esperar(enviar('POST', `/para-voce/${d.id}/decidir`, corpo));
      urbiVerso.notificar(aviso, 'sucesso');
      // Quem já abriu outro item (ou saiu da tela) enquanto a resposta vinha não é levado a lugar nenhum.
      if (depois && continuaEm(d.id)) depois();
      else {
        // De volta pela lista, é uma entrada na tela, que já relê.
        if (!(await sairDoItem(d.id)) || precisaCarregar(estado.carga)) await carregar(atualizar);
      }
    } catch (e) {
      if (g.encerrado(e)) throw e;
      await g.esperar(urbiVerso.alertar({ titulo: 'Não foi possível concluir', mensagem: mensagemDeErro(e), tipo: 'erro' }));
      await carregar(atualizar);
    } finally {
      estado.emVoo = null;
      atualizar();
    }
  });
}

/** "Responder": o texto pronto do Mensageiro, para ver, mudar e enviar pelo Portal do Cliente, em seu nome. */
function verEEnviar(d: DecisaoTela, rotulo: string, atualizar: () => void) {
  return umPedido(async (g) => {
    const v = await g.esperar(urbiVerso.formulario({
      titulo: rotulo,
      mensagem: 'O texto vai ao cliente pelo Portal do Cliente, como mensagem sua. Mude o que quiser antes de enviar.',
      campos: [{ nome: 'texto', tipo: 'texto_longo', rotulo: 'Mensagem', obrigatorio: true, valor: d.sugestao.texto ?? '' }],
      rotuloConfirmar: 'Enviar',
    }));
    const texto = typeof v?.texto === 'string' ? v.texto.trim() : '';
    if (!texto) return;
    await decidir(d, { decisao: 'enviar', ...(texto === (d.sugestao.texto ?? '').trim() ? {} : { texto }) }, 'Mensagem enviada.', atualizar);
  });
}

/** "Eu assumo a conversa": a decisão fica com você e a conversa do cliente abre na ficha. */
function assumir(d: DecisaoTela, atualizar: () => void) {
  const contato = Number(d.refs?.contato_id);
  const abrir = Number.isInteger(contato) && contato > 0 ? () => irParaComQuery(enderecoDaConversaNaFicha(contato)) : undefined;
  return decidir(d, { decisao: 'assumir' }, 'A decisão é sua: continue pela conversa do cliente.', atualizar, abrir);
}

function descartar(d: DecisaoTela, atualizar: () => void) {
  return umPedido(async (g) => {
    const ok = await g.esperar(urbiVerso.confirmar({ titulo: 'Descartar', mensagem: `"${d.titulo}" sai de Para você e nada é enviado ao cliente.`, rotuloConfirmar: 'Descartar', perigo: true }));
    if (ok) await decidir(d, { decisao: 'descartar' }, 'Descartada.', atualizar);
  });
}

function fazerPrincipal(d: DecisaoTela, atualizar: () => void) {
  const a = acaoPrincipal(d);
  if (!a) return;
  if (a.tipo === 'enviar') return void verEEnviar(d, a.rotulo, atualizar);
  if (a.tipo === 'negociacao') return abrirNegociacao(a.negociacao_id);
  irParaComQuery(`/clientes?item=${a.contato_id}`);
}

/** Desfazer, com confirmação; a rota confere a janela e se alguém mexeu depois. */
function desfazer(f: FeitaTela, atualizar: () => void) {
  return umPedido(async (g) => {
    const ok = await g.esperar(urbiVerso.confirmar({ ...confirmacaoDesfazer(f), perigo: true }));
    if (!ok) return;
    estado.emVoo = `f${f.id}`;
    atualizar();
    try {
      await g.esperar(enviar('POST', `/para-voce/${f.id}/desfazer`, {}));
      urbiVerso.notificar('Desfeito.', 'sucesso');
      await carregar(atualizar);
    } catch (e) {
      if (g.encerrado(e)) throw e;
      await g.esperar(urbiVerso.alertar({ titulo: 'Não foi possível desfazer', mensagem: mensagemDeErro(e), tipo: 'erro' }));
      await carregar(atualizar);
    } finally {
      estado.emVoo = null;
      atualizar();
    }
  });
}

type Item = { tipo: 'decisao'; d: DecisaoTela } | { tipo: 'feita'; f: FeitaTela } | { tipo: 'avulsa'; id: number };

/** O item do `?item=` nas listas, ou o que foi lido à parte; `null` enquanto não se sabe o que é. */
function achar(d: Dados, id: number): DecisaoTela | FeitaTela | null {
  return d.decisoes.itens.find((x) => x.id === id)
    ?? d.fizeram_hoje.find((x) => x.id === id)
    ?? (estado.avulsa.id === id && estado.avulsa.conta === contaDeTrabalho() ? estado.avulsa.cartao : null);
}

/**
 * O que abre: o item do `?item=` (decisão ou feito); fora das listas, é lido à parte e mostrado como está, nunca
 * trocado por outra decisão. Sem `?item=`, no computador, a primeira decisão (no celular, só as listas).
 */
function foco(d: Dados, decisoes: DecisaoTela[], atualizar: () => void): Item | null {
  const item = itemPedido(itemDaUrl());
  if (item === null) return noCelular() || !decisoes[0] ? null : { tipo: 'decisao', d: decisoes[0] };
  const naLista = decisoes.find((x) => x.id === item);
  if (naLista) return { tipo: 'decisao', d: naLista };
  const feita = d.fizeram_hoje.find((x) => x.id === item);
  if (feita) return { tipo: 'feita', f: feita };
  if (estado.avulsa.id !== item && !estado.emVoo) {
    // Marca já (o próximo desenho não pede de novo) e lê depois deste desenho, fora dele.
    estado.avulsa = { ...avulsaVazia(), id: item, conta: contaDeTrabalho(), lendo: true };
    queueMicrotask(() => void lerAvulsa(item, atualizar));
  }
  return { tipo: 'avulsa', id: item };
}

// ---------- Desenho ----------

const ICONE_QUEM: Record<string, string> = {
  porteiro: 'fa-solid fa-door-open',
  mensageiro: 'fa-solid fa-paper-plane',
  negociador: 'fa-solid fa-handshake',
  voce: 'fa-solid fa-user',
  cliente: 'fa-solid fa-user',
  regra: 'fa-solid fa-clock-rotate-left',
};
const COR_QUEM: Record<string, string> = { porteiro: 'variante_3', mensageiro: 'variante_1', negociador: 'variante_2' };

const avatar = (quem: string, nome: string) => html`<urbi-avatar nome=${nome} tamanho="32" icone=${ICONE_QUEM[quem] ?? 'fa-solid fa-clock-rotate-left'} title=${nome}></urbi-avatar>`;
const selo = (agente: string) => html`<urbi-badge cor=${COR_QUEM[agente] ?? 'variante_8'}>${quemFez(agente)}</urbi-badge>`;

/** O prazo da decisão: "vence hoje, 18h" e "atrasado" em alerta; sem prazo, nada. */
function prazoDaDecisao(d: DecisaoTela) {
  const p = prazoCurto(d.prazo_ate, { fuso: fusoDaConta() });
  if (!p) return nothing;
  return html`<urbi-prosa papel=${p.quando === 'depois' ? 'dica' : 'alerta'} inline>${p.quando === 'vencido' ? p.texto : `vence ${p.texto}`}</urbi-prosa>`;
}

const apoioDaDecisao = (d: DecisaoTela) => [quemFez(d.agente), d.resumo ?? d.por_que_parou].filter(Boolean).join(' · ');

const apoioDaFeita = (f: FeitaTela) => [quemFez(f.agente), VERBO_FEITO[f.verbo] ?? f.verbo, horaDoRegistro(f.feito_em, fusoDaConta()), f.estado === 'desfeita' ? 'desfeita' : ''].filter(Boolean).join(' · ');

const podeDesfazer = (f: FeitaTela) => (botaoDesfazer(f).rotulo ? html`<urbi-prosa papel="dica" inline>dá para desfazer</urbi-prosa>` : nothing);

/** Uma linha de qualquer das duas listas. */
interface Linha {
  id: number;
  quem: string;
  titulo: string;
  apoio: string;
  fim: unknown;
}

const linhaDecisao = (d: DecisaoTela): Linha => ({ id: d.id, quem: d.agente, titulo: d.titulo, apoio: apoioDaDecisao(d), fim: prazoDaDecisao(d) });
const linhaFeita = (f: FeitaTela): Linha => ({ id: f.id, quem: f.agente, titulo: f.titulo, apoio: apoioDaFeita(f), fim: podeDesfazer(f) });

/** O ancestral que rola, atravessando slots e shadow roots. */
function quemRola(el: Element): Element | null {
  let no: Element | null = el;
  while (no) {
    if (no.scrollHeight > no.clientHeight && /auto|scroll/.test(getComputedStyle(no).overflowY)) return no;
    no = no.assignedSlot ?? no.parentElement ?? ((no.getRootNode() as ShadowRoot).host ?? null);
  }
  return null;
}

/** Celular: de volta à lista, a linha tocada volta à altura em que estava (uma vez por volta). */
function deVolta(id: number) {
  if (estado.volta?.id !== id) return nothing;
  return ref((el) => {
    if (!el) return;
    requestAnimationFrame(() => {
      const v = estado.volta;
      if (!el.isConnected || v?.id !== id) return;
      estado.volta = null;
      const sobra = el.getBoundingClientRect().top - v.topo;
      const rola = quemRola(el);
      if (rola) rola.scrollTop += sobra;
      else window.scrollBy(0, sobra);
    });
  });
}

/** Celular: tocar abre o item como página, numa entrada nova do histórico. */
function abrirPagina(id: number, topo: number, atualizar: () => void) {
  estado.volta = { id, conta: contaDeTrabalho(), topo, daLista: false };
  irParaComQuery(`/para-voce?item=${id}`);
  // Depois da navegação, que é ela mesma uma entrada na tela e apagaria a marca.
  if (estado.volta) estado.volta.daLista = true;
  atualizar();
}

const linhaNoCelular = (l: Linha) => html`<urbi-stack data-item=${l.id} ${deVolta(l.id)}>
  <urbi-linha alinhar="centro">
    ${avatar(l.quem, quemFez(l.quem))}
    <urbi-stack expandir>
      <urbi-prosa>${l.titulo}</urbi-prosa>
      <urbi-prosa papel="secundario">${l.apoio}</urbi-prosa>
    </urbi-stack>
  </urbi-linha>
  <urbi-linha alinhar="centro" justificar="fim">${l.fim}</urbi-linha>
</urbi-stack>`;

/** As linhas de um cartão: no computador, a escolhida fica marcada; no celular, tocar abre a página. */
function linhas(itens: Linha[], escolhido: number | null, atualizar: () => void) {
  if (noCelular()) {
    return html`<urbi-lista clicavel separador .itens=${itens} .render_item=${linhaNoCelular}
      @urbi:lista-click=${(e: CustomEvent) => {
        const id = (e.detail.item as Linha).id;
        // O evento sai da própria lista: a linha tocada é achada dentro dela, para guardar a altura em que estava.
        const lista = e.currentTarget as Element;
        const tocada = lista.shadowRoot?.querySelector(`[data-item="${id}"]`) ?? lista.querySelector(`[data-item="${id}"]`);
        abrirPagina(id, tocada?.getBoundingClientRect().top ?? 0, atualizar);
      }}></urbi-lista>`;
  }
  return html`<urbi-stack>${itens.map((l) => html`<urbi-inbox-item data-item=${l.id} titulo=${l.titulo} subtitulo=${l.apoio} ?ativo=${l.id === escolhido}
    @click=${() => { itemNaUrl(l.id); atualizar(); }}>
    <urbi-linha slot="inicio">${avatar(l.quem, quemFez(l.quem))}</urbi-linha>
    <urbi-linha slot="fim">${l.fim}</urbi-linha>
  </urbi-inbox-item>`)}</urbi-stack>`;
}

function cartaoDecisoes(d: Dados, decisoes: DecisaoTela[], escolhido: number | null, atualizar: () => void) {
  return html`<urbi-card titulo=${`Esperam sua decisão · ${d.decisoes.total.toLocaleString('pt-BR')}`} icone="fa-solid fa-inbox">
    ${decisoes.length
      ? html`<urbi-stack>${linhas(decisoes.map(linhaDecisao), escolhido, atualizar)}
          ${!d.ordemLida && decisoes.length > 1 ? html`<urbi-prosa papel="dica">O Início não respondeu: lá a ordem pode ser outra.</urbi-prosa>` : nothing}
          ${d.decisoes.total > decisoes.length ? html`<urbi-prosa papel="dica">Mostrando as ${decisoes.length} mais urgentes de ${d.decisoes.total.toLocaleString('pt-BR')}.</urbi-prosa>` : nothing}</urbi-stack>`
      : html`<urbi-prosa papel="dica">Nada espera você agora. Quando um agente ou o app parar para a sua decisão, ela aparece aqui, com o motivo.</urbi-prosa>`}
  </urbi-card>`;
}

function cartaoFeitas(d: Dados, escolhido: number | null, atualizar: () => void) {
  const todas = d.fizeram_hoje;
  const visiveis = estado.verTodas ? todas : todas.slice(0, FEITAS_VISIVEIS);
  const total = d.fizeram_hoje_total ?? todas.length;
  return html`<urbi-card titulo=${`Os agentes fizeram hoje · ${total.toLocaleString('pt-BR')}`} icone="fa-solid fa-robot">
    ${todas.length
      ? html`<urbi-stack>${linhas(visiveis.map(linhaFeita), escolhido, atualizar)}
          ${!estado.verTodas && todas.length > FEITAS_VISIVEIS
            ? html`<urbi-linha justificar="fim"><urbi-botao variante="texto" pequeno @click=${() => { estado.verTodas = true; atualizar(); }}>Ver os ${total.toLocaleString('pt-BR')}</urbi-botao></urbi-linha>`
            : nothing}
          ${estado.verTodas && total > todas.length ? html`<urbi-prosa papel="dica">Mostrando as ${todas.length} mais recentes de ${total.toLocaleString('pt-BR')}.</urbi-prosa>` : nothing}</urbi-stack>`
      : html`<urbi-prosa papel="dica">Nada feito sozinho hoje. O que o app e os agentes fizerem sem você aparece aqui, com Desfazer quando é seguro.</urbi-prosa>`}
  </urbi-card>`;
}

const listas = (d: Dados, decisoes: DecisaoTela[], escolhido: number | null, atualizar: () => void) =>
  html`${cartaoDecisoes(d, decisoes, escolhido, atualizar)}${cartaoFeitas(d, escolhido, atualizar)}`;

/** O que o agente sugere: o valor da contraproposta e as leituras (nunca o mandato). */
function linhaDaSugestao(d: DecisaoTela) {
  const partes: string[] = [];
  if (typeof d.sugestao.valor_c === 'number' && d.sugestao.valor_c > 0) partes.push(`Sugere ${reais(d.sugestao.valor_c)}`);
  if (d.sugestao.opcoes?.length) partes.push(`Leituras: ${d.sugestao.opcoes.map((o) => `${ROTULO_AGENTE[o.quem] ?? o.quem} ${o.tipo_acao}`).join(' · ')}`);
  return partes.length ? html`<urbi-prosa>${partes.join(' · ')}</urbi-prosa>` : nothing;
}

function botoesDaDecisao(d: DecisaoTela, atualizar: () => void) {
  const a = acaoPrincipal(d);
  const voo = estado.emVoo === `d${d.id}`;
  const travado = estado.emVoo !== null && !voo;
  const contato = Number(d.refs?.contato_id);
  return html`<urbi-linha quebrar>
    ${a ? html`<urbi-botao ?carregando=${voo} ?desabilitado=${travado} @click=${() => fazerPrincipal(d, atualizar)}>${a.rotulo}</urbi-botao>` : nothing}
    <urbi-botao variante="secundario" ?desabilitado=${estado.emVoo !== null} @click=${() => void assumir(d, atualizar)}>Eu assumo a conversa</urbi-botao>
    <urbi-dropdown flutuante>
      <urbi-botao slot="trigger" variante="secundario" icone="fa-solid fa-ellipsis" ariaLabel="Mais: ligar, descartar"></urbi-botao>
      <div slot="menu">
        ${d.acoes.includes('ligar') && Number.isInteger(contato) && contato > 0
          ? html`<urbi-dropdown-item icone="fa-solid fa-phone" @urbi:dropdown-select=${() => irParaComQuery(`/clientes?item=${contato}`)}>Ligar (abre o cliente)</urbi-dropdown-item>`
          : nothing}
        <urbi-dropdown-item icone="fa-solid fa-trash" perigo @urbi:dropdown-select=${() => void descartar(d, atualizar)}>Descartar</urbi-dropdown-item>
      </div>
    </urbi-dropdown>
  </urbi-linha>`;
}

/** O cartão da decisão: agente, assunto, prazo, título, resumo, sugestão, texto pronto, "Parou porque" e os botões. */
function cartaoDecisao(d: DecisaoTela, atualizar: () => void) {
  return html`<urbi-card>
    <urbi-stack>
      <urbi-linha justificar="entre" alinhar="centro" quebrar>
        <urbi-linha alinhar="centro">${selo(d.agente)}<urbi-prosa papel="secundario" inline>sugere</urbi-prosa><urbi-badge cor="alerta">${ASSUNTO_DO_VERBO[d.verbo] ?? d.verbo}</urbi-badge></urbi-linha>
        ${prazoDaDecisao(d)}
      </urbi-linha>
      <urbi-prosa papel="titulo">${d.titulo}</urbi-prosa>
      ${d.resumo ? html`<urbi-prosa papel="secundario">${d.resumo}</urbi-prosa>` : nothing}
      ${linhaDaSugestao(d)}
      ${d.sugestao.texto ? html`<urbi-prosa papel="dica">“${d.sugestao.texto}”</urbi-prosa>` : nothing}
      <urbi-prosa papel="alerta">Parou porque: ${d.por_que_parou ?? 'a decisão é sua.'}</urbi-prosa>
      ${botoesDaDecisao(d, atualizar)}
    </urbi-stack>
  </urbi-card>`;
}

/** "Como chegou até você": o que aconteceu, quem e a hora guardada (passo sem hora aparece sem hora). */
function trilha(d: DecisaoTela) {
  return html`<urbi-card titulo="Como chegou até você" icone="fa-solid fa-route">
    <urbi-lista separador .itens=${d.trilha} .render_item=${(p: PassoTela) => html`<urbi-linha alinhar="centro">
      ${avatar(p.quem, ROTULO_PASSO[p.quem] ?? p.quem)}
      <urbi-stack expandir>
        <urbi-prosa>${p.quem === 'voce' ? 'Espera a sua decisão' : p.texto.charAt(0).toLocaleUpperCase('pt-BR') + p.texto.slice(1)}</urbi-prosa>
        <urbi-prosa papel="secundario">${[ROTULO_PASSO[p.quem] ?? p.quem, horaDoRegistro(p.em, fusoDaConta())].filter(Boolean).join(' · ')}</urbi-prosa>
      </urbi-stack>
    </urbi-linha>`}></urbi-lista>
  </urbi-card>`;
}

/** O que o Desfazer faz, em uma frase (os dois verbos que se desfazem hoje). */
const EFEITO_DO_DESFAZER: Record<string, string> = {
  cadastrar: 'Desfazer manda o cliente, o negócio e a tarefa para a lixeira.',
  lembrar: 'Desfazer cancela o lembrete.',
};

/**
 * O feito (R5-Para-voce-feito): quem, quando, o que foi e, onde o app desfaz, o botão com o prazo. `sozinho`: veio
 * de "fizeram hoje"; o item lido à parte pode ter sido decidido por você, e não diz que o agente fez sozinho.
 */
function cartaoFeito(f: FeitaTela, atualizar: () => void, sozinho: boolean) {
  const b = botaoDesfazer(f);
  const fuso = fusoDaConta();
  const voo = estado.emVoo === `f${f.id}`;
  const texto = b.texto ?? f.desfazer?.texto ?? (f.estado === 'desfeita' ? 'desfeita' : '');
  // Lido à parte, pode nem ter sido feito (a rota manda "feita às " sem hora); a data, quando há, já está no alto.
  const registro = !sozinho && texto.startsWith('feita às') ? '' : texto;
  // O item lido à parte e sem Desfazer pode ter sido decisão sua ("assumir"): aí o verbo diria o que ninguém fez.
  const oAppFez = f.estado === 'desfeita' || (f.estado === 'executada' && (sozinho || !!f.desfazer?.tipo));
  const quando = [oAppFez ? (VERBO_FEITO[f.verbo] ?? f.verbo) : '', f.feito_em ? quandoComDia(f.feito_em, fuso) : ''].filter(Boolean).join(' · ');
  return html`<urbi-card>
    <urbi-stack>
      <urbi-linha justificar="entre" alinhar="centro" quebrar>
        <urbi-linha alinhar="centro">${selo(f.agente)}<urbi-prosa papel="secundario" inline>${sozinho ? `fez ${ehAgente(f.agente) ? 'sozinho' : 'sozinha'}` : fraseDoLidoAParte(f.estado)}</urbi-prosa></urbi-linha>
        ${quando ? html`<urbi-prosa papel="dica" inline>${quando}</urbi-prosa>` : nothing}
      </urbi-linha>
      <urbi-prosa papel="titulo">${f.titulo}</urbi-prosa>
      ${f.resumo ? html`<urbi-prosa papel="secundario">${f.resumo}</urbi-prosa>` : nothing}
      ${b.rotulo
        ? html`<urbi-linha alinhar="centro" quebrar>
              <urbi-botao variante="secundario" icone="fa-solid fa-rotate-left" ?carregando=${voo} ?desabilitado=${estado.emVoo !== null && !voo} @click=${() => void desfazer(f, atualizar)}>${b.rotulo}</urbi-botao>
              <urbi-prosa papel="dica" inline>${f.desfazer.ate ? `dá para desfazer até ${quandoComDia(f.desfazer.ate, fuso)}` : 'dá para desfazer'}</urbi-prosa>
            </urbi-linha>
            ${EFEITO_DO_DESFAZER[f.verbo] ? html`<urbi-prosa papel="dica">${EFEITO_DO_DESFAZER[f.verbo]}</urbi-prosa>` : nothing}`
        : registro ? html`<urbi-prosa papel="dica">${registro}</urbi-prosa>` : nothing}
    </urbi-stack>
  </urbi-card>`;
}

/** O item escolhido: a decisão com a trilha, o feito, ou o que se sabe do `?item=` que não veio nas listas. */
function detalhe(item: Item, atualizar: () => void) {
  if (item.tipo === 'decisao') return html`${cartaoDecisao(item.d, atualizar)}${trilha(item.d)}`;
  if (item.tipo === 'feita') return cartaoFeito(item.f, atualizar, true);
  const a = estado.avulsa;
  if (a.lendo || (!a.cartao && !a.ausente && !a.falha)) return estadoTela('carregando', { mensagem: 'Abrindo a entrada…' });
  if (a.falha) return estadoTela('erro', { aoTentar: () => { if (a.id) void lerAvulsa(a.id, atualizar); } });
  if (!a.cartao) return estadoTela('vazio', { icone: 'fa-regular fa-circle-check', mensagem: 'Esta entrada não está mais aqui', submensagem: 'Ela já foi tratada ou não é desta conta.' });
  const c = a.cartao;
  if (ehDecisao(c)) return html`${cartaoDecisao(c, atualizar)}${trilha(c)}`;
  return cartaoFeito(c, atualizar, false);
}

/** O cabeçalho (cabecalho.ts): Voltar "Início" e a frase de estado; no celular, o item aberto tem o dele. */
export function cabecalhoParaVoce(): Cabecalho {
  const base: Cabecalho = { titulo: 'Para você', voltar: { texto: 'Início', sub: '/' } };
  const d = estado.carga.conta === contaDeTrabalho() && telaDeHoje(estado.carga) === 'dados' ? estado.carga.dados : null;
  const id = itemPedido(itemDaUrl());
  if (id !== null && noCelular()) {
    const voltar = { texto: 'Para você', sub: '/para-voce' };
    const x = d ? achar(d, id) : null;
    if (!x) return { titulo: 'Para você', voltar };
    if (ehDecisao(x)) {
      const p = prazoCurto(x.prazo_ate, { fuso: fusoDaConta() });
      const prazo = !p ? '' : p.quando === 'vencido' ? ' Atrasado.' : ` Vence ${p.texto}.`;
      return { titulo: x.titulo, subtitulo: `${quemFez(x.agente)} sugere.${prazo}`, voltar };
    }
    return { titulo: x.titulo, subtitulo: [quemFez(x.agente), x.feito_em ? quandoComDia(x.feito_em, fusoDaConta()) : ''].filter(Boolean).join(', '), voltar };
  }
  if (!d) return base;
  return { ...base, subtitulo: fraseDeEstado(d.decisoes.total, resolvidasHoje(d)) };
}

export function renderParaVoce(atualizar: () => void) {
  trocarDeConta();
  if (precisaCarregar(estado.carga)) void carregar(atualizar);
  const d = telaDeHoje(estado.carga) === 'dados' ? estado.carga.dados : null;
  if (!d) {
    const conteudo = telaDeHoje(estado.carga) === 'falha' ? estadoDaFalha(estado.carga.falha, () => carregar(atualizar)) : estadoTela('carregando');
    return telaInteira(conteudo);
  }
  const decisoes = decisoesNaOrdemDoInicio(d.decisoes.itens, d.passagens, d.fila, new Date(), fusoDaConta());
  const f = foco(d, decisoes, atualizar);
  if (noCelular()) return telaInteira(f ? detalhe(f, atualizar) : listas(d, decisoes, null, atualizar));
  const escolhido = !f ? null : f.tipo === 'decisao' ? f.d.id : f.tipo === 'feita' ? f.f.id : f.id;
  return moldura(
    {
      menu: '/',
      forma: 'lista-foco',
      lista: listas(d, decisoes, escolhido, atualizar),
      centro: f ? detalhe(f, atualizar) : estadoTela('vazio', { icone: 'fa-regular fa-circle-check', mensagem: 'Nada espera você agora', submensagem: 'Quando um agente ou o app parar para a sua decisão, ela abre aqui.' }),
      rotulos: { lista: 'Para você', centro: 'Decisão' },
      painel: f ? 'centro' : 'esquerda',
    },
    atualizar,
  );
}
