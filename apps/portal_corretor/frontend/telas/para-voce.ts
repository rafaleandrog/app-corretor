import { html, nothing } from 'lit';
import type { UrbiVersoAPI } from '@urbiverso/sdk';
import { chamarApi, contaDeTrabalho, enviar, gesto, itemDaUrl, itemNaUrl, mensagemDeErro, noCelular, noGesto, reais } from '../apoio.js';
import { cargaVazia, entrarEmHoje, iniciarCarga, marcarEntrada, precisaCarregar, receberCarga, telaDeHoje } from '../../comum/hoje';
import {
  acaoPrincipal,
  ASSUNTO_DO_VERBO,
  botaoDesfazer,
  confirmacaoDesfazer,
  ehAgente,
  ehDecisao,
  itemPedido,
  ROTULO_AGENTE,
  ROTULO_PASSO,
  VERBO_FEITO,
  type DadosParaVoce,
  type DecisaoTela,
  type FeitaTela,
} from '../../comum/para-voce';
import { horaNoFuso } from '../../comum/fuso.js';
import { estadoDaFalha, estadoTela } from '../estados.js';
import { cabecalhoColuna, moldura } from '../moldura.js';
import { irParaComQuery } from '../criar.js';
import { fusoDaConta } from '../recursos.js';
import { enderecoDaConversaNaFicha } from '../enderecos.js';
import { abrirNegociacao } from './negociacoes.js';

declare const urbiVerso: UrbiVersoAPI;

// Para você (I4, R4ParaVoce e R4DParaVoce): o que espera a decisão do corretor e o que os agentes (e o app)
// fizeram sozinhos hoje, com Desfazer. Não entra no menu: abre pelo aviso do Início (botão Ver) e pela
// notificação de entrada nova (`?item=<id>` escolhe a decisão). Computador: a lista à esquerda (decisões e
// "fizeram hoje") e a decisão aberta à direita, com a trilha "Como chegou até você". Celular: uma rolagem,
// cada decisão num cartão completo, e "fizeram hoje" embaixo.
//
// Sigilo (regra que não se quebra): a tela só mostra o que a rota manda (título, resumo, sugestão, porquê de ter
// parado e trilha), e a rota nunca manda recuo, alvo nem BATNA (`backend/para-voce.ts`, `cartao`). Nada aqui lê
// o mandato.

/** Linhas de "fizeram hoje" visíveis antes de "Ver os N" (R4ParaVoce mostra 4). */
export const FEITAS_VISIVEIS = 4;

const estado = {
  carga: cargaVazia<DadosParaVoce>(),
  /** Decisão ou Desfazer em voo (`d<id>` ou `f<id>`), para o botão não ser clicado duas vezes. */
  emVoo: null as string | null,
  verTodas: false,
  /**
   * A ação do `?item=` que não está entre as decisões carregadas (já decidida, feita sozinha, ou além das 200):
   * lida à parte por `GET /para-voce/:id`, da conta em que foi pedida. `ausente` = 404 (de outra conta ou apagada).
   */
  avulsa: { id: null as number | null, conta: null as number | null, lendo: false, cartao: null as DecisaoTela | FeitaTela | null, ausente: false, falha: false },
};

const avulsaVazia = () => ({ id: null, conta: null, lendo: false, cartao: null, ausente: false, falha: false });

/** O app avisa que o corretor entrou em Para você (ou trocou de conta): os dados são relidos. */
export function aoAbrirParaVoce() {
  trocarDeConta();
  estado.carga = marcarEntrada(estado.carga);
  estado.verTodas = false;
}

function trocarDeConta() {
  estado.carga = entrarEmHoje(estado.carga, contaDeTrabalho());
  if (estado.avulsa.conta !== null && estado.avulsa.conta !== contaDeTrabalho()) estado.avulsa = avulsaVazia();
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
    const lidos = (await g.esperar(chamarApi('/para-voce'))) as DadosParaVoce;
    estado.carga = receberCarga(estado.carga, geracao, { dados: lidos });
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

type Foco = { tipo: 'decisao'; d: DecisaoTela } | { tipo: 'avulsa'; id: number } | null;

/**
 * O que abre: a decisão do `?item=` quando ela está na lista; o `?item=` fora da lista (a notificação de uma
 * ação que já não espera, ou além das 200) é lido à parte e mostrado como está, nunca trocado por outra
 * decisão; sem `?item=`, no computador, a primeira decisão (no celular, nenhuma: os cartões já estão abertos).
 */
function foco(d: DadosParaVoce, atualizar: () => void): Foco {
  const item = itemPedido(itemDaUrl());
  if (item === null) {
    const primeira = noCelular() ? null : d.decisoes.itens[0] ?? null;
    return primeira ? { tipo: 'decisao', d: primeira } : null;
  }
  const naLista = d.decisoes.itens.find((x) => x.id === item);
  if (naLista) return { tipo: 'decisao', d: naLista };
  if (estado.avulsa.id !== item && !estado.emVoo) {
    // Marca já (o próximo desenho não pede de novo) e lê depois deste desenho, fora dele.
    estado.avulsa = { ...avulsaVazia(), id: item, conta: contaDeTrabalho(), lendo: true };
    queueMicrotask(() => void lerAvulsa(item, atualizar));
  }
  return { tipo: 'avulsa', id: item };
}

/** Etiqueta de quem fez: os agentes com o ícone de brilho (a cor lilás de "feito por IA" é pendência visual). */
function etiquetaAgente(agente: string, sufixo = '') {
  const rotulo = `${ROTULO_AGENTE[agente] ?? agente}${sufixo}`;
  return ehAgente(agente)
    ? html`<urbi-badge cor="variante_5"><urbi-icone classe="fa-solid fa-wand-magic-sparkles"></urbi-icone> ${rotulo}</urbi-badge>`
    : html`<urbi-badge cor="padrao">${rotulo}</urbi-badge>`;
}

const etiquetaAssunto = (verbo: string) => html`<urbi-badge cor="alerta">${ASSUNTO_DO_VERBO[verbo] ?? verbo}</urbi-badge>`;

// ---------- Ações ----------

/** Decidir em voo: um gesto da conta em que o cartão foi clicado; trocada a conta, termina calado. */
function decidir(d: DecisaoTela, corpo: { decisao: 'assumir' | 'descartar' | 'enviar'; texto?: string }, aviso: string, atualizar: () => void, depois?: () => void) {
  return noGesto(async (g) => {
    if (estado.emVoo !== null || !g.vivo()) return;
    estado.emVoo = `d${d.id}`;
    atualizar();
    try {
      await g.esperar(enviar('POST', `/para-voce/${d.id}/decidir`, corpo));
      urbiVerso.notificar(aviso, 'sucesso');
      if (depois) depois();
      else {
        itemNaUrl(null);
        await carregar(atualizar);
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
  return noGesto(async (g) => {
    if (estado.emVoo !== null) return;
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
  return noGesto(async (g) => {
    if (estado.emVoo !== null) return;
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
  return noGesto(async (g) => {
    if (estado.emVoo !== null || !g.vivo()) return;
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

// ---------- Desenho ----------

/** O que o agente sugere: o valor da contraproposta e o texto pronto (nunca o mandato). */
function linhaDaSugestao(d: DecisaoTela) {
  const partes: string[] = [];
  if (typeof d.sugestao.valor_c === 'number' && d.sugestao.valor_c > 0) partes.push(`Sugere ${reais(d.sugestao.valor_c)}`);
  if (d.sugestao.opcoes?.length) partes.push(`Leituras: ${d.sugestao.opcoes.map((o) => `${ROTULO_AGENTE[o.quem] ?? o.quem} ${o.tipo_acao}`).join(' · ')}`);
  return partes.length ? html`<urbi-prosa>${partes.join(' · ')}</urbi-prosa>` : nothing;
}

function botoesDaDecisao(d: DecisaoTela, atualizar: () => void, compacto = false) {
  const a = acaoPrincipal(d);
  const voo = estado.emVoo === `d${d.id}`;
  const travado = estado.emVoo !== null && !voo;
  const contato = Number(d.refs?.contato_id);
  return html`<urbi-linha quebrar>
    ${a ? html`<urbi-botao ?carregando=${voo} ?desabilitado=${travado} @click=${() => fazerPrincipal(d, atualizar)}>${a.rotulo}</urbi-botao>` : nothing}
    <urbi-botao variante="secundario" ?desabilitado=${estado.emVoo !== null} @click=${() => void assumir(d, atualizar)}>${compacto ? 'Eu assumo' : 'Eu assumo a conversa'}</urbi-botao>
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

/** O cartão da decisão: agente, assunto, título, resumo, sugestão, "Parou porque" e os botões. */
function cartaoDecisao(d: DecisaoTela, atualizar: () => void, compacto = false) {
  return html`<urbi-card>
    <urbi-stack>
      <urbi-linha quebrar>${etiquetaAgente(d.agente, compacto ? '' : ehAgente(d.agente) ? ' sugere' : '')}${etiquetaAssunto(d.verbo)}</urbi-linha>
      <urbi-prosa papel="titulo">${d.titulo}</urbi-prosa>
      ${d.resumo ? html`<urbi-prosa papel="secundario">${d.resumo}</urbi-prosa>` : nothing}
      ${linhaDaSugestao(d)}
      ${d.sugestao.texto && !compacto ? html`<urbi-prosa papel="dica">“${d.sugestao.texto}”</urbi-prosa>` : nothing}
      <urbi-prosa papel="alerta">Parou porque: ${d.por_que_parou ?? 'a decisão é sua.'}</urbi-prosa>
      ${botoesDaDecisao(d, atualizar, compacto)}
    </urbi-stack>
  </urbi-card>`;
}

/** "Como chegou até você": cliente → Porteiro → agente → você. A rota não manda a hora de cada passo. */
function trilha(d: DecisaoTela) {
  return html`<urbi-card titulo="Como chegou até você">
    <urbi-lista separador .itens=${d.trilha} .render_item=${(p: { quem: string; texto: string }) => html`<urbi-linha alinhar="centro">
      ${ehAgente(p.quem)
        ? html`<urbi-avatar nome=${ROTULO_PASSO[p.quem] ?? p.quem} tamanho="32"></urbi-avatar>`
        : html`<urbi-avatar nome=${p.quem === 'cliente' ? p.texto : (ROTULO_PASSO[p.quem] ?? p.quem)} tamanho="32"></urbi-avatar>`}
      <urbi-stack expandir>
        <urbi-prosa>${ROTULO_PASSO[p.quem] ?? p.quem}</urbi-prosa>
        <urbi-prosa papel="secundario">${p.texto}</urbi-prosa>
      </urbi-stack>
    </urbi-linha>`}></urbi-lista>
  </urbi-card>`;
}

/** Uma linha da lista de decisões (computador): agente, assunto e o título; clicar abre à direita. */
function linhaDecisao(d: DecisaoTela) {
  return html`<urbi-stack>
    <urbi-linha quebrar>${etiquetaAgente(d.agente)}${etiquetaAssunto(d.verbo)}</urbi-linha>
    <urbi-prosa truncar>${d.titulo}</urbi-prosa>
  </urbi-stack>`;
}

function linhaFeita(f: FeitaTela, atualizar: () => void) {
  const b = botaoDesfazer(f);
  const fuso = fusoDaConta();
  const hora = f.feito_em ? horaNoFuso(f.feito_em, fuso) : '';
  const voo = estado.emVoo === `f${f.id}`;
  const verbo = VERBO_FEITO[f.verbo] ?? f.verbo;
  return html`<urbi-linha quebrar alinhar="centro">
    ${ehAgente(f.agente)
      ? html`<urbi-badge cor="variante_5"><urbi-icone classe="fa-solid fa-wand-magic-sparkles"></urbi-icone> ${verbo}</urbi-badge>`
      : html`<urbi-badge cor="padrao">${verbo}</urbi-badge>`}
    <urbi-prosa expandir>${f.titulo}${ehAgente(f.agente) ? '' : ' · App'}</urbi-prosa>
    <urbi-prosa papel="dica">${hora}</urbi-prosa>
    ${b.rotulo
      ? html`<urbi-botao variante="texto" ?carregando=${voo} ?desabilitado=${estado.emVoo !== null && !voo} @click=${() => void desfazer(f, atualizar)}>${b.rotulo}</urbi-botao>`
      : b.texto && b.texto !== `feita às ${hora}`
        ? html`<urbi-prosa papel="dica">${b.texto}</urbi-prosa>`
        : nothing}
  </urbi-linha>`;
}

function blocoFeitas(d: DadosParaVoce, atualizar: () => void) {
  const todas = d.fizeram_hoje;
  const visiveis = estado.verTodas ? todas : todas.slice(0, FEITAS_VISIVEIS);
  const total = d.fizeram_hoje_total ?? todas.length;
  return html`<urbi-prosa papel="secao">Os agentes fizeram hoje · ${total.toLocaleString('pt-BR')}</urbi-prosa>
    ${todas.length
      ? html`<urbi-lista separador .itens=${visiveis} .render_item=${(f: FeitaTela) => linhaFeita(f, atualizar)}></urbi-lista>
        ${!estado.verTodas && todas.length > FEITAS_VISIVEIS
          ? html`<urbi-botao variante="texto" @click=${() => { estado.verTodas = true; atualizar(); }}>Ver os ${total.toLocaleString('pt-BR')}</urbi-botao>`
          : nothing}
        ${estado.verTodas && total > todas.length ? html`<urbi-prosa papel="dica">Mostrando as ${todas.length} mais recentes de ${total.toLocaleString('pt-BR')}.</urbi-prosa>` : nothing}`
      : html`<urbi-prosa papel="dica">Nada feito sozinho hoje. O que o app e os agentes fizerem sem você aparece aqui, com Desfazer quando é seguro.</urbi-prosa>`}`;
}

const SUBTITULO = 'O que os agentes passaram para a sua decisão e o que resolveram sozinhos';

/** O título com o Voltar para o Início (R4DParaVoce): a tela não está no menu. */
function titulo() {
  return html`<urbi-linha alinhar="centro">
    <urbi-botao variante="secundario" icone="fa-solid fa-chevron-left" ariaLabel="Voltar para Início" title="Voltar para Início" href=${urbiVerso.href('/')}></urbi-botao>
    <urbi-stack expandir>${cabecalhoColuna('Para você')}</urbi-stack>
  </urbi-linha>`;
}

function semDecisoes() {
  return html`<urbi-prosa papel="dica">Nada espera você agora. Quando um agente ou o app parar para a sua decisão, ela aparece aqui, com o motivo.</urbi-prosa>`;
}

/** A coluna da esquerda (computador): as decisões em lista e "fizeram hoje". */
function esquerda(d: DadosParaVoce, sel: DecisaoTela | null, atualizar: () => void) {
  return html`<urbi-stack>
    ${titulo()}
    <urbi-prosa papel="dica">${SUBTITULO}</urbi-prosa>
    <urbi-prosa papel="secao">Esperam sua decisão · ${d.decisoes.total.toLocaleString('pt-BR')}</urbi-prosa>
    ${d.decisoes.itens.length
      ? html`<urbi-lista clicavel separador .itens=${d.decisoes.itens}
          .itemAtivo=${(x: DecisaoTela) => x.id === sel?.id}
          .indicador=${(x: DecisaoTela) => (x.id === sel?.id ? 'var(--cor-primaria)' : '')}
          .render_item=${(x: DecisaoTela) => linhaDecisao(x)}
          @urbi:lista-click=${(e: CustomEvent) => { itemNaUrl((e.detail.item as DecisaoTela).id); atualizar(); }}></urbi-lista>
        ${d.decisoes.total > d.decisoes.itens.length ? html`<urbi-prosa papel="dica">Mostrando as ${d.decisoes.itens.length} mais urgentes de ${d.decisoes.total.toLocaleString('pt-BR')}.</urbi-prosa>` : nothing}`
      : semDecisoes()}
    ${blocoFeitas(d, atualizar)}
  </urbi-stack>`;
}

/**
 * O `?item=` fora da lista: a decisão como a rota a manda (com os botões), ou a ação já feita ou decidida, com
 * a hora no texto e o Desfazer quando ainda vale. Lendo, o carregando; 404, o aviso de que não está mais aqui.
 */
function blocoAvulsa(atualizar: () => void, compacto = false) {
  const a = estado.avulsa;
  if (a.lendo || (!a.cartao && !a.ausente && !a.falha)) return estadoTela('carregando', { mensagem: 'Abrindo a entrada…' });
  if (a.falha) return estadoTela('erro', { aoTentar: () => { if (a.id) void lerAvulsa(a.id, atualizar); } });
  if (!a.cartao) return estadoTela('vazio', { icone: 'fa-regular fa-circle-check', mensagem: 'Esta entrada não está mais aqui', submensagem: 'Ela já foi tratada ou não é desta conta.' });
  const c = a.cartao;
  if (ehDecisao(c)) return html`<urbi-stack>${cartaoDecisao(c, atualizar, compacto)}${compacto ? nothing : trilha(c)}</urbi-stack>`;
  return html`<urbi-card titulo="Já não espera você">
    <urbi-stack>
      <urbi-prosa papel="dica">Esta entrada já foi feita ou decidida. Como está agora:</urbi-prosa>
      <urbi-lista .itens=${[c]} .render_item=${(f: FeitaTela) => linhaFeita(f, atualizar)}></urbi-lista>
    </urbi-stack>
  </urbi-card>`;
}

/** Celular: uma rolagem, a entrada da notificação primeiro, cada decisão num cartão completo, e "fizeram hoje" embaixo. */
function celular(d: DadosParaVoce, f: Foco, atualizar: () => void) {
  const aberta = f?.tipo === 'decisao' ? f.d : null;
  const resto = aberta ? d.decisoes.itens.filter((x) => x.id !== aberta.id) : d.decisoes.itens;
  return html`<urbi-stack>
    ${titulo()}
    ${f ? html`<urbi-prosa papel="secao">Aberta pela notificação</urbi-prosa>${aberta ? cartaoDecisao(aberta, atualizar, true) : blocoAvulsa(atualizar, true)}` : nothing}
    <urbi-prosa papel="secao">Esperam sua decisão · ${d.decisoes.total.toLocaleString('pt-BR')}</urbi-prosa>
    ${resto.length ? resto.map((x) => cartaoDecisao(x, atualizar, true)) : aberta ? nothing : semDecisoes()}
    ${blocoFeitas(d, atualizar)}
  </urbi-stack>`;
}

export function renderParaVoce(atualizar: () => void) {
  trocarDeConta();
  if (precisaCarregar(estado.carga)) void carregar(atualizar);
  const d = telaDeHoje(estado.carga) === 'dados' ? estado.carga.dados : null;
  if (!d) {
    const conteudo = telaDeHoje(estado.carga) === 'falha' ? estadoDaFalha(estado.carga.falha, () => carregar(atualizar)) : estadoTela('carregando');
    return moldura({ menu: '/', centro: conteudo }, atualizar);
  }
  const f = foco(d, atualizar);
  if (noCelular()) return moldura({ menu: '/', centro: celular(d, f, atualizar) }, atualizar);
  const sel = f?.tipo === 'decisao' ? f.d : null;
  return moldura(
    {
      menu: '/',
      referencia: 'para-voce',
      lista: esquerda(d, sel, atualizar),
      centro: sel
        ? html`<urbi-stack>${cartaoDecisao(sel, atualizar)}${trilha(sel)}</urbi-stack>`
        : f?.tipo === 'avulsa'
          ? blocoAvulsa(atualizar)
          : estadoTela('vazio', { icone: 'fa-regular fa-circle-check', mensagem: 'Nada espera você agora', submensagem: 'Quando um agente ou o app parar para a sua decisão, ela abre aqui.' }),
      rotulos: { lista: 'Para você', centro: 'Decisão' },
      painel: f ? 'centro' : 'esquerda',
    },
    atualizar,
  );
}
