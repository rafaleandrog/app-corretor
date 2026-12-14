import { html, nothing, type ChildPart } from 'lit';
import { AsyncDirective, directive } from 'lit/async-directive.js';
import type { UrbiVersoAPI } from '@urbiverso/sdk';
import { abaDaUrl, abaNaUrl, avisoCreci, chamarApi, chip, contaDeTrabalho, dataHora, enviar, escutarCelular, gesto, lerPreparandoFunil, mensagemDeErro, noCelular, noGesto, reais, ROTULO_ORIGEM, type OpcoesAba } from '../apoio.js';
import { ABAS_INICIO, APELIDOS_INICIO, type TipoFila } from '../../comum/funil';
import { duracaoTexto, origensDoHoje, MOTIVO_LEITURA_PARCIAL_HOJE, TETO_HOJE, type ResultadosHoje } from '../../comum/numeros';
import { ACOES_FILA, cargaVazia, entrarEmHoje, FILA_VISIVEL, iniciarCarga, marcarEntrada, mostrarTudo, motivoDoItem, precisaCarregar, receberCarga, telaDeHoje, type AcaoFila, type PassoInicial } from '../../comum/hoje';
import { DICA_IA_INDISPONIVEL, estadoDaFalha, estadoTela } from '../estados.js';
import { cabecalhoColuna, comAssistente, moldura } from '../moldura.js';
import { abrirCriar } from '../atalhos.js';
import { irParaComQuery, novaVisita } from '../criar.js';
import { abrirAssistente, abrirAssistenteCom, assistenteAberto } from './assistente.js';
import { abrirNegociacao, novaProposta } from './negociacoes.js';
import { abrirConversaDoContato } from './conversas.js';
import { fusoDaConta, recursosOuDesligado } from '../recursos.js';
import { horaNoFuso } from '../../comum/fuso.js';
import { enderecoDaConversaNaFicha } from '../enderecos.js';
import './agenda.js';

declare const urbiVerso: UrbiVersoAPI;

interface ItemFila {
  tipo: TipoFila;
  contato_id: number | null;
  contato_nome: string;
  temperatura: string | null;
  quando: string | null;
  texto: string;
  atividade_id?: number;
  negociacao_id?: number;
  peca_id?: number;
  imovel_id?: number;
  /** Item `automacao` (#284): o título da tarefa e o selo da regra. */
  titulo?: string;
  regra_selo?: string;
}

interface Passagem {
  negociacao_id: number;
  codigo: string | null;
  contato_id: number | null;
  contato_nome: string;
  conversa_id?: number | null;
  /** O agente que passou a negociação (`negociador`), ou `null` quando quem conduz é gente (#296). */
  agente?: string | null;
  motivo: string;
}

interface Compromisso {
  id: number;
  tipo: string;
  titulo: string;
  quando: string;
  contato_nome: string | null;
}

interface AcaoDica {
  tipo: string;
  resumo: string;
  rota: string;
  corpo: Record<string, unknown>;
}

interface DadosHoje {
  fila: ItemFila[];
  passagens: Passagem[];
  agenda_hoje: Compromisso[];
  primeiros_passos: PassoInicial[];
  sem_creci: boolean;
  /** Obsoleto desde #285: a tela desenha `resultados`. */
  semana?: Record<string, number | null> | null;
  /** Cartão "Resultados" (#285); `null` quando o cálculo falhou (a fila continua de pé). */
  resultados?: ResultadosHoje | null;
  demo_disponivel: boolean;
  /** A conta tem algum cliente / alguma atividade (a rota conta; o exemplo do vazio só vale sem nenhum, #283). */
  tem_cliente: boolean;
  tem_atividade: boolean;
  /** A Página nos últimos 30 dias (#292, #327): `null` com a página fora do ar; visitas e cliques `null` sem a medição ligada. */
  pagina_30d?: { visitas: number | null; cliques_whatsapp: number | null; contatos: number } | null;
  dica?: { texto: string; acao: AcaoDica | null } | null;
}

const ABAS = ABAS_INICIO.map((a) => a.id);
// `/agenda` é apelido da Agenda (D-82); escolher a visão leva a barra para `/`.
const OPCOES_ABA: OpcoesAba = { apelidos: APELIDOS_INICIO, rota: '/' };

/**
 * Frase-resumo do hero de Hoje (Miami): as contagens do dia que a tela já carregou, ou `null` antes da
 * carga. Só os números de `GET /inicio`; nada é calculado a mais.
 */
export function resumoDeHoje(): string | null {
  const d = telaDeHoje(estado.carga) === 'dados' ? estado.carga.dados : null;
  if (!d) return null;
  const n = (q: number, um: string, varios: string) => `${q} ${q === 1 ? um : varios}`;
  return `Você tem ${n(d.fila.length, 'item', 'itens')} na fila do dia, ${n(d.passagens.length, 'negociação esperando', 'negociações esperando')} você e ${n(d.agenda_hoje.length, 'compromisso', 'compromissos')} hoje.`;
}

/** A visão do endereço que está na barra agora: a fila do dia (`hoje`) ou a agenda de 14 dias. */
export const abaInicio = () => abaDaUrl(ABAS, OPCOES_ABA);

// Hoje (spec 11.1 P01, 11.5 M1) na moldura do Padrão B. Esquerda: o cabeçalho do dia com as abas Hoje ·
// Agenda (D-82), "Precisa de você" (só as passagens, com Assumir) e os Primeiros passos. Centro: a fila
// do dia em cartões de ação, na ordem de `filaDoDia`, ou a agenda de 14 dias. Direita: a agenda de
// hoje, os Resultados do período (#285) e a Dica do Assistente, com a ação proposta. No celular (M1), sem as abas
// das colunas: a linha de atalhos do dia, "Precisa de você", a fila em linhas compactas e, embaixo, o
// contexto, numa só rolagem (`renderHoje`). Os dados vêm de uma chamada só (`GET /inicio`) e ficam fora do
// componente, como os da moldura: as três colunas leem o mesmo estado, e o app pede o redesenho.
const estado = {
  /** Dados, falha e carga de UMA conta (comum/hoje.ts); só se desenha o que é da conta ativa. */
  carga: cargaVazia<DadosHoje>(),
  /** Slot de IA liberado (`GET /assistente/ia`); `null` enquanto a sonda não voltou. */
  ia: null as boolean | null,
  gerandoDemo: false,
  /** Assumir em voo (o id da negociação), para o botão não ser clicado duas vezes. */
  assumindo: null as number | null,
  /** A ação da Dica em voo. */
  fazendoDica: false,
  /** "Fiz", "Visita feita" ou "Agora não" em voo (a chave do botão), para o registro não sair duas vezes. */
  registrando: null as string | null,
  /** Período do cartão "Resultados" (#285): 7 (padrão) ou 30 dias. */
  dias: 7 as 7 | 30,
  /** O pedido vigente de resultados (o último: carga completa ou leitura só deles) está em voo. */
  lendoResultados: false,
  /** O pedido vigente de resultados falhou. */
  erroResultados: false,
};

/**
 * Numera os pedidos de resultados, os da carga completa e os da leitura só deles, num contador só: só o
 * último pedido (o vigente) grava resultados, erro ou apaga o "carregando". A carga completa que perde a
 * vez grava o resto de Hoje (fila, agenda...), mas não os resultados dela (B5).
 */
let ultimoPedidoResultados = 0;

/** O app avisa que o corretor entrou em Hoje (ou trocou de conta): os dados são relidos. */
export function aoAbrirHoje() {
  trocarDeConta();
  estado.carga = marcarEntrada(estado.carga);
}

/** Conta diferente da dona dos dados: zera tudo (e a sonda de IA) e deixa a recarga pendente, antes de qualquer desenho. */
function trocarDeConta() {
  const antes = estado.carga;
  estado.carga = entrarEmHoje(antes, contaDeTrabalho());
  if (estado.carga !== antes) estado.ia = null;
}

async function carregar(atualizar: () => void) {
  trocarDeConta();
  estado.carga = iniciarCarga(estado.carga);
  // A carga inteira traz os resultados do período atual e passa a ser o pedido vigente deles: a leitura só
  // deles, em voo ou falha, deixa de valer, e o cartão sem os números do período diz "carregando", não erro.
  const dias = estado.dias;
  const pedido = ++ultimoPedidoResultados;
  estado.lendoResultados = true;
  estado.erroResultados = false;
  atualizar();
  const geracao = estado.carga.geracao;
  // A carga é da conta de agora: trocada no meio, a resposta (ou a falha) não é gravada como desta.
  const g = gesto();
  try {
    const [lidos, ia] = await g.esperar(Promise.all([lerPreparandoFunil(`/inicio?dias=${dias}`), chamarApi('/assistente/ia').then((r) => !!r?.assistente, () => false)]));
    const antes = estado.carga;
    // Os resultados da carga valem só se ela ainda é o pedido vigente deles (nenhuma leitura mais nova, mesmo
    // período); senão ficam os que já estão no cartão, e o resto de Hoje entra normalmente.
    const vigente = pedido === ultimoPedidoResultados && estado.dias === dias;
    const dados = lidos && !vigente ? { ...lidos, resultados: antes.dados?.resultados ?? null } : lidos;
    estado.carga = receberCarga(antes, geracao, { dados });
    if (estado.carga !== antes) estado.ia = ia;
  } catch (e) {
    if (!g.encerrado(e)) estado.carga = receberCarga(estado.carga, geracao, { falha: e });
  } finally {
    // Só o pedido vigente apaga o "carregando" (a falha inteira já mostra a falha geral de Hoje).
    if (pedido === ultimoPedidoResultados) estado.lendoResultados = false;
    atualizar();
  }
}

/**
 * "Fiz", "Visita feita" e "Agora não": envio → aviso → recarga, num gesto da conta em que o cartão foi
 * clicado. Trocada a conta com o envio em voo, termina em silêncio (nem aviso, nem alerta, nem recarga de lá).
 * Com um registro em voo, outro clique não envia de novo (como o Assumir e a Dica).
 */
function registrar(chave: string, caminho: () => Promise<unknown>, atualizar: () => void, aviso = 'Registrado.') {
  return noGesto(async (g) => {
    if (estado.registrando !== null || !g.vivo()) return;
    estado.registrando = chave;
    atualizar();
    try {
      try {
        await g.esperar(caminho());
      } catch (e) {
        if (g.encerrado(e)) throw e;
        await g.esperar(urbiVerso.alertar({ titulo: 'Não foi possível registrar', mensagem: mensagemDeErro(e), tipo: 'erro' }));
        return;
      }
      urbiVerso.notificar(aviso, 'sucesso');
      await carregar(atualizar);
    } finally {
      estado.registrando = null;
      atualizar();
    }
  });
}

/** Gerar a demonstração: o mesmo gesto calado se a conta muda com o POST em voo. */
async function gerarDemo(atualizar: () => void) {
  const g = gesto();
  if (!g.vivo()) return;
  estado.gerandoDemo = true;
  atualizar();
  try {
    await g.esperar(enviar('POST', '/demo/semear', {}));
    urbiVerso.notificar('Dados de demonstração criados.', 'sucesso');
    await carregar(atualizar);
  } catch (e) {
    if (!g.encerrado(e)) await urbiVerso.alertar({ titulo: 'Não foi possível gerar', mensagem: mensagemDeErro(e), tipo: 'alerta' });
  } finally {
    // O "gerando" é da tela, não da conta: volta ao normal mesmo com a conta trocada (senão o botão fica preso).
    estado.gerandoDemo = false;
    atualizar();
  }
}

function mudarVisao(id: string, atualizar: () => void) {
  if (!ABAS.includes(id as (typeof ABAS)[number])) return;
  abaNaUrl(id === 'hoje' ? '' : id, OPCOES_ABA);
  atualizar();
}

/**
 * Assumir uma passagem (spec 11.1 P01): `POST /negociacoes/:id/assumir` e a negociação abre já assumida
 * (P15); quando o Negociador atende a conversa do cliente, `POST /conversas/:id/assumir` e abre a P02.
 * Conta trocada no meio: nada é aberto na outra.
 */
function assumir(p: Passagem, atualizar: () => void) {
  return noGesto(async (g) => {
    if (estado.assumindo !== null || !g.vivo()) return;
    estado.assumindo = p.negociacao_id;
    atualizar();
    try {
      await g.esperar(enviar('POST', `/negociacoes/${p.negociacao_id}/assumir`));
      if (p.conversa_id) {
        await g.esperar(enviar('POST', `/conversas/${p.conversa_id}/assumir`));
        urbiVerso.notificar('Você assumiu a conversa e a negociação.', 'sucesso');
        irParaComQuery(p.contato_id ? enderecoDaConversaNaFicha(p.contato_id) : `/conversas?item=${p.conversa_id}`);
      } else {
        urbiVerso.notificar('Você assumiu a negociação.', 'sucesso');
        abrirNegociacao(p.negociacao_id);
      }
    } catch (e) {
      if (g.encerrado(e)) throw e;
      await g.esperar(urbiVerso.alertar({ titulo: 'Não foi possível assumir', mensagem: mensagemDeErro(e), tipo: 'erro' }));
    } finally {
      estado.assumindo = null;
      atualizar();
    }
  });
}

/** Registrar proposta (cartão "Proposta recebida"): o fluxo de Nova proposta com o cliente já escolhido, e abre a negociação (P15). */
function registrarProposta(i: ItemFila) {
  return noGesto(async (g) => {
    const n = await g.esperar(novaProposta(i.contato_id ? { id: i.contato_id, nome: i.contato_nome } : null));
    if (n) abrirNegociacao(n);
  });
}

/** A Dica com ação: confirma (`urbiVerso.confirmar`) e executa pela rota de sempre (a mesma do Assistente). */
function fazerDica(acao: AcaoDica, atualizar: () => void) {
  return noGesto(async (g) => {
    if (estado.fazendoDica) return;
    const ok = await g.esperar(urbiVerso.confirmar({ titulo: 'Posso fazer isto?', mensagem: acao.resumo, rotuloConfirmar: 'Confirmar', rotuloCancelar: 'Agora não' }));
    if (!ok) return;
    estado.fazendoDica = true;
    atualizar();
    try {
      await g.esperar(enviar('POST', acao.rota, acao.corpo));
      urbiVerso.notificar('Feito.', 'sucesso');
      await carregar(atualizar);
    } catch (e) {
      if (g.encerrado(e)) throw e;
      await g.esperar(urbiVerso.alertar({ titulo: 'Não deu para fazer', mensagem: mensagemDeErro(e), tipo: 'erro' }));
    } finally {
      estado.fazendoDica = false;
      atualizar();
    }
  });
}

interface Botao {
  rotulo: string;
  icone?: string;
  perigo?: boolean;
  /** Link para sub-rota da app. */
  sub?: string;
  aoEscolher?: () => void;
  /** O registro deste botão está em voo. */
  carregando?: boolean;
}

const primeiroNome = (nome: string) => nome.split(' ')[0] || nome;

/** Cada nome de `ACOES_FILA` ligado ao que ele faz (spec 11.1 P01). */
function acaoDe(nome: AcaoFila, i: ItemFila, atualizar: () => void): Botao {
  const ficha = `/clientes/${i.contato_id}`;
  switch (nome) {
    // Fazer agora leva à ficha já com a mensagem sugerida (`?sugerir=1`); o WhatsApp abre de lá, no clique do corretor.
    case 'fazer_agora':
      return { rotulo: 'Fazer agora', icone: 'fa-solid fa-paper-plane', sub: `${ficha}?sugerir=1` };
    case 'fiz': {
      const chave = `fiz:${i.contato_id}`;
      return { rotulo: 'Fiz', icone: 'fa-solid fa-check', carregando: estado.registrando === chave, aoEscolher: () => registrar(chave, () => enviar('POST', `/abordagens/${i.contato_id}/feita`, { texto: i.texto }), atualizar) };
    }
    case 'visita_feita': {
      const chave = `visita:${i.atividade_id}`;
      return { rotulo: 'Visita feita', icone: 'fa-solid fa-check', carregando: estado.registrando === chave, aoEscolher: () => registrar(chave, () => enviar('PATCH', `/atividades/${i.atividade_id}`, { status: 'feita' }), atualizar) };
    }
    // "Falar com Ana": a conversa do contato (P02).
    case 'falar':
      return { rotulo: `Falar com ${primeiroNome(i.contato_nome)}`, icone: 'fa-regular fa-comments', aoEscolher: () => void abrirConversaDoContato(i.contato_id!) };
    case 'responder':
      return { rotulo: 'Responder', icone: 'fa-solid fa-reply', aoEscolher: () => abrirNegociacao(i.negociacao_id!) };
    case 'registrar_proposta':
      return { rotulo: 'Registrar proposta', icone: 'fa-solid fa-hand-holding-dollar', aoEscolher: () => void registrarProposta(i) };
    // Revisar abre o Estúdio na peça (P08, `?item=`).
    case 'revisar':
      return { rotulo: 'Revisar', icone: 'fa-solid fa-wand-magic-sparkles', sub: `/estudio?item=${i.peca_id}` };
    // Abrir o imóvel na autorização (P06, `?secao=autorizacao`, o mesmo destino do evento `autorizacao_vencendo`).
    case 'abrir_imovel':
      return { rotulo: 'Abrir', icone: 'fa-solid fa-file-signature', sub: `/imoveis?item=${i.imovel_id}&secao=autorizacao` };
    // Tarefa de regra pronta (#284): abre a ficha do cliente, onde a tarefa está; sem cliente, a Agenda.
    case 'abrir_tarefa':
      return { rotulo: 'Abrir tarefa', icone: 'fa-solid fa-list-check', sub: i.contato_id ? ficha : '/?aba=agenda' };
    case 'feito': {
      const chave = `feito:${i.atividade_id}`;
      return { rotulo: 'Feito', icone: 'fa-solid fa-check', carregando: estado.registrando === chave, aoEscolher: () => registrar(chave, () => enviar('PATCH', `/atividades/${i.atividade_id}`, { status: 'feita' }), atualizar) };
    }
    default:
      return { rotulo: 'Abrir', icone: 'fa-solid fa-user', sub: ficha };
  }
}

/** "Agora não" (no "Mais" de todo cartão de contato): adia a abordagem, `POST /abordagens/:contato/adiar`. */
const agoraNao = (i: ItemFila, atualizar: () => void): Botao => ({
  rotulo: 'Agora não',
  icone: 'fa-solid fa-clock-rotate-left',
  aoEscolher: () => registrar(`adiar:${i.contato_id}`, () => enviar('POST', `/abordagens/${i.contato_id}/adiar`, {}), atualizar, 'Deixado para depois.'),
});

const botao = (b: Botao, variante?: string) =>
  b.sub
    ? html`<mi-botao variante=${variante ?? nothing} icone=${b.icone ?? nothing} href=${urbiVerso.href(b.sub)}>${b.rotulo}</mi-botao>`
    : html`<mi-botao variante=${variante ?? nothing} icone=${b.icone ?? nothing} ?carregando=${!!b.carregando} @click=${() => b.aoEscolher?.()}>${b.rotulo}</mi-botao>`;

/** As ações do cartão (princípio 14): um principal, um secundário visível e o resto no "Mais" (com "Agora não"). */
function acoesDoItem(i: ItemFila, atualizar: () => void) {
  const regra = ACOES_FILA[i.tipo];
  // "Visita feita" precisa da atividade; "Falar com" precisa do contato.
  const cabe = (a: AcaoFila) => (a === 'visita_feita' || a === 'feito' ? !!i.atividade_id : a === 'falar' || a === 'fiz' ? !!i.contato_id : true);
  const secundaria = regra.secundaria && cabe(regra.secundaria) ? acaoDe(regra.secundaria, i, atualizar) : null;
  const mais = [...regra.mais.filter(cabe).map((a) => acaoDe(a, i, atualizar)), ...(i.contato_id ? [agoraNao(i, atualizar)] : [])];
  return html`<mi-linha quebrar>
    ${botao(acaoDe(regra.principal, i, atualizar))}
    ${secundaria ? botao(secundaria, 'secundario') : nothing}
    ${mais.length
      ? html`<mi-dropdown flutuante>
          <mi-botao slot="trigger" variante="secundario" icone="fa-solid fa-ellipsis" ariaLabel="Mais" title="Mais"></mi-botao>
          <div slot="menu">
            ${mais.map((a) => html`<mi-dropdown-item icone=${a.icone ?? nothing} ?perigo=${!!a.perigo} @urbi:dropdown-select=${() => (a.sub ? urbiVerso.navegarSub(a.sub) : a.aoEscolher?.())}>${a.rotulo}</mi-dropdown-item>`)}
          </div>
        </mi-dropdown>`
      : nothing}
  </mi-linha>`;
}

const COR_MOTIVO: Partial<Record<TipoFila, string>> = { quente_sem_resposta: 'erro', abordagem_vencida: 'alerta', automacao: 'alerta', proposta_recebida: 'sucesso', prazo_autorizacao: 'alerta' };

/** Cartão de ação (telas_padrao_b.md §3): chip de motivo, temperatura, nome, uma frase e as ações. */
function cartao(i: ItemFila, atualizar: () => void) {
  const automatico = i.tipo === 'automacao';
  const quando = i.quando && !automatico && i.tipo !== 'quente_sem_resposta' && i.tipo !== 'visita' && i.tipo !== 'prazo_autorizacao' ? ` · ${dataHora(i.quando)}` : '';
  // A tarefa de regra pronta (P01-Hoje-automatico): ícone de raio, selo "Automático" e o título da tarefa.
  const icone = automatico ? 'fa-solid fa-bolt' : i.contato_id ? '' : i.tipo === 'peca_aguardando' ? 'fa-solid fa-wand-magic-sparkles' : 'fa-solid fa-file-signature';
  return html`<mi-card>
    <mi-linha alinhar="inicio">
      <mi-avatar nome=${i.contato_nome} tamanho="40" icone=${icone}></mi-avatar>
      <mi-stack expandir>
        <mi-linha quebrar>
          ${automatico ? html`<mi-badge cor="padrao">Automático</mi-badge>` : nothing}
          <mi-badge cor=${COR_MOTIVO[i.tipo] ?? 'info'}>${motivoDoItem(i, new Date(), fusoDaConta())}</mi-badge>
          ${chip('temperatura', i.temperatura)}
        </mi-linha>
        <mi-prosa>${automatico && i.titulo ? i.titulo : i.contato_nome}</mi-prosa>
        <mi-prosa papel="secundario">${i.texto}${quando}</mi-prosa>
        ${acoesDoItem(i, atualizar)}
      </mi-stack>
    </mi-linha>
  </mi-card>`;
}

/** Cartão compacto do celular (M1): uma linha de ~48 px com avatar, nome, motivo e o botão principal. */
function cartaoCompacto(i: ItemFila, atualizar: () => void) {
  const regra = ACOES_FILA[i.tipo];
  return html`<mi-linha justificar="entre">
    <mi-avatar nome=${i.contato_nome} tamanho="36"></mi-avatar>
    <mi-stack expandir>
      <mi-prosa truncar>${i.contato_nome}</mi-prosa>
      <mi-prosa papel="secundario" truncar>${motivoDoItem(i, new Date(), fusoDaConta())} · ${i.texto}</mi-prosa>
    </mi-stack>
    ${botao(acaoDe(regra.principal, i, atualizar))}
  </mi-linha>`;
}

function hojeExtenso(): string {
  const d = new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: fusoDaConta() });
  return d.charAt(0).toUpperCase() + d.slice(1);
}

/**
 * A linha de atalhos do dia do celular (M1, spec 11.5): Criar · Imóveis · Assistente. Conversas só com os
 * recursos congelados ligados (#287, referência M1-Hoje-sem-conversas): desligado, a conversa abre na ficha.
 */
function atalhosDoDia() {
  return html`<mi-linha quebrar>
    ${recursosOuDesligado().conversas
      ? html`<mi-botao variante="secundario" icone="fa-regular fa-comments" href=${urbiVerso.href('/conversas')}>Conversas</mi-botao>`
      : nothing}
    <mi-botao variante="secundario" icone="fa-solid fa-plus" @click=${() => void abrirCriar()}>Criar</mi-botao>
    <mi-botao variante="secundario" icone="fa-solid fa-building" href=${urbiVerso.href('/imoveis')}>Imóveis</mi-botao>
    <mi-botao variante="secundario" icone="fa-solid fa-wand-magic-sparkles" @click=${() => abrirAssistente()}>Assistente</mi-botao>
  </mi-linha>`;
}

/** "Precisa de você" (P01): só as passagens do Negociador (e do Mensageiro, quando existir), com Assumir. */
function precisaDeVoce(d: DadosHoje, atualizar: () => void) {
  return html`<mi-prosa papel="secao">Precisa de você · ${d.passagens.length}</mi-prosa>
    ${d.passagens.length
      ? html`<mi-lista separador .itens=${d.passagens} .render_item=${(p: Passagem) => html`<mi-linha justificar="entre">
            <mi-avatar nome=${p.contato_nome} tamanho="36"></mi-avatar>
            <mi-stack expandir>
              <mi-prosa truncar>${p.contato_nome}${p.codigo ? ` · ${p.codigo}` : ''}</mi-prosa>
              <mi-linha alinhar="centro">${p.agente === 'negociador' ? html`<mi-badge cor="info">Negociador</mi-badge>` : nothing}<mi-prosa papel="secundario" truncar expandir>${p.motivo}</mi-prosa></mi-linha>
            </mi-stack>
            <mi-botao icone="fa-solid fa-hand" ?carregando=${estado.assumindo === p.negociacao_id} ?desabilitado=${estado.assumindo !== null && estado.assumindo !== p.negociacao_id}
              @click=${() => void assumir(p, atualizar)}>Assumir</mi-botao>
          </mi-linha>`}></mi-lista>`
      : html`<mi-prosa papel="dica">Nenhuma negociação passada a você agora. Os clientes quentes sem resposta estão na fila.</mi-prosa>`}`;
}

/**
 * A coluna da esquerda (desktop) ou a rolagem do celular. `atalhos`: a linha de atalhos do dia (celular).
 * `meio`: o que vem logo abaixo de "Precisa de você" — no celular, a fila compacta ou a Agenda; o cabeçalho,
 * "Precisa de você" e os demais blocos ficam nos dois modos.
 */
function esquerda(d: DadosHoje, atualizar: () => void, atalhos: boolean, meio: unknown = nothing) {
  const feitos = d.primeiros_passos.filter((p) => p.feito).length;
  const total = d.primeiros_passos.length;
  const aba = abaInicio();
  // A vigia do corte do celular mora aqui: a esquerda é desenhada nas duas formas e com o Assistente aberto.
  return html`<mi-stack>
    ${vigiaCelular(atualizar)}
    ${atalhos ? atalhosDoDia() : nothing}
    <mi-stack>
      ${cabecalhoColuna('Hoje')}
      <mi-chips-atalho .opcoes=${ABAS_INICIO.map((a) => ({ id: a.id, rotulo: a.label }))} ativo=${aba}
        @urbi:chip-atalho:click=${(e: CustomEvent) => mudarVisao(e.detail.id, atualizar)}></mi-chips-atalho>
      <mi-prosa papel="dica">${hojeExtenso()} · Mensageiro: ainda não disponível</mi-prosa>
    </mi-stack>
    ${precisaDeVoce(d, atualizar)}
    ${meio}
    ${feitos < total
      ? html`<mi-prosa papel="secao">Primeiros passos · ${feitos} de ${total}</mi-prosa>
          <mi-bolinhas .estados=${d.primeiros_passos.map((p) => (p.feito ? 'sucesso' : 'vazio'))}></mi-bolinhas>
          <mi-lista separador .itens=${d.primeiros_passos} .render_item=${(p: PassoInicial) =>
            p.feito
              ? html`<mi-linha>
                  <mi-badge cor="sucesso">Feito</mi-badge>
                  <mi-prosa papel="dica">${p.rotulo}</mi-prosa>
                </mi-linha>`
              : html`<mi-linha justificar="entre">
                  <mi-prosa>${p.rotulo}</mi-prosa>
                  <mi-botao variante="secundario" href=${urbiVerso.href(p.rota)}>Fazer</mi-botao>
                </mi-linha>`}></mi-lista>`
      : nothing}
    ${d.sem_creci ? avisoCreci() : nothing}
    ${d.demo_disponivel
      ? html`<mi-banner variante="info">
          Esta é uma conta de teste. Quer ver o app com dados? Gera 10 clientes, negócios em várias etapas, 2 imóveis e visitas.
          <mi-botao slot="acao" ?carregando=${estado.gerandoDemo} @click=${() => gerarDemo(atualizar)}>Gerar dados de demonstração</mi-botao>
        </mi-banner>`
      : nothing}
  </mi-stack>`;
}

/** A fila no celular (M1): logo abaixo de "Precisa de você", compacta, numa só rolagem. */
function filaCompacta(d: DadosHoje, atualizar: () => void) {
  const visiveis = estado.carga.verTudo ? d.fila : d.fila.slice(0, FILA_VISIVEL);
  const resto = d.fila.length - visiveis.length;
  return html`<mi-prosa papel="secao">Fila do dia · ${d.fila.length}</mi-prosa>
    ${d.fila.length
      ? html`<mi-lista separador .itens=${visiveis} .render_item=${(i: ItemFila) => cartaoCompacto(i, atualizar)}></mi-lista>`
      : html`<mi-prosa papel="dica">Nada urgente agora.</mi-prosa>`}
    ${resto > 0 ? html`<mi-botao variante="secundario" bloco @click=${() => ((estado.carga = mostrarTudo(estado.carga)), atualizar())}>Mais ${resto} para depois</mi-botao>` : nothing}`;
}

/** A Agenda de 14 dias (D-82): no centro (desktop) ou no lugar da fila, no celular. */
function blocoAgenda(atualizar: () => void) {
  return html`<mi-stack>
    ${estado.ia === false ? estadoTela('ia_indisponivel') : nothing}
    <mi-linha justificar="entre">
      <mi-prosa papel="secao">Agenda dos próximos 14 dias</mi-prosa>
      <mi-botao variante="secundario" icone="fa-solid fa-list-check" @click=${() => mudarVisao('hoje', atualizar)}>Voltar para a fila</mi-botao>
    </mi-linha>
    <pc-tela-agenda></pc-tela-agenda>
  </mi-stack>`;
}

function centro(d: DadosHoje, atualizar: () => void) {
  if (abaInicio() === 'agenda') return blocoAgenda(atualizar);
  const faixaIa = estado.ia === false ? estadoTela('ia_indisponivel') : nothing;
  if (!d.fila.length) {
    // Conta nova (ou dia tranquilo): diz o que aparece aqui e oferece o primeiro passo útil.
    return html`<mi-stack>
      ${faixaIa}
      ${estadoTela('vazio', {
        icone: 'fa-solid fa-mug-hot',
        mensagem: 'Nada urgente agora',
        submensagem: 'Quentes sem resposta, abordagens atrasadas, visitas, propostas, retornos vencidos e peças a agendar aparecem aqui, na ordem do que mais importa.',
        ...(d.tem_cliente === false ? { exemplo: ['Responder Marina (quente, sem resposta há 1 dia)'] } : {}),
        acoes: [
          { rotulo: 'Cadastrar um cliente', icone: 'fa-solid fa-user-plus', aoEscolher: () => urbiVerso.navegarSub('/clientes?criar=cliente') },
          { rotulo: 'Importar planilha', icone: 'fa-solid fa-file-import', aoEscolher: () => urbiVerso.navegarSub('/clientes/importar') },
        ],
      })}
    </mi-stack>`;
  }
  const visiveis = estado.carga.verTudo ? d.fila : d.fila.slice(0, FILA_VISIVEL);
  const resto = d.fila.length - visiveis.length;
  return html`<mi-stack>
    ${faixaIa}
    <mi-linha justificar="entre">
      <mi-prosa papel="secao">Fila do dia · ${d.fila.length}</mi-prosa>
      <mi-prosa papel="dica">Na ordem do mais urgente</mi-prosa>
    </mi-linha>
    ${visiveis.map((i) => cartao(i, atualizar))}
    ${resto > 0
      ? html`<mi-linha justificar="centro">
          <mi-botao variante="secundario" @click=${() => ((estado.carga = mostrarTudo(estado.carga)), atualizar())}>Mais ${resto} para depois</mi-botao>
        </mi-linha>`
      : nothing}
  </mi-stack>`;
}

const hora = (q: string) => horaNoFuso(q, fusoDaConta());

/**
 * Relê só os resultados (#285) no período `dias`: troca de 7/30 ou "Tentar de novo". A resposta vale só
 * se a carga de Hoje ainda é a mesma (nem outra conta, nem outra carga no meio) e o período não mudou.
 */
export async function lerResultados(dias: 7 | 30, atualizar: () => void) {
  estado.dias = dias;
  estado.lendoResultados = true;
  estado.erroResultados = false;
  atualizar();
  const geracao = estado.carga.geracao;
  const leitura = ++ultimoPedidoResultados;
  const g = gesto();
  // Vigente: o último pedido de resultados (nenhuma carga ou leitura depois), na mesma carga de Hoje (nem
  // outra conta) e no mesmo período. Uma carga completa já em voo não a derruba: perde a vez para ela.
  const vigente = () => leitura === ultimoPedidoResultados && estado.carga.geracao === geracao && estado.dias === dias;
  try {
    const r = await g.esperar(chamarApi(`/inicio?dias=${dias}`));
    const c = estado.carga;
    if (vigente() && c.dados) {
      estado.carga = { ...c, dados: { ...c.dados, resultados: r?.resultados ?? null } };
      estado.erroResultados = !r?.resultados;
    }
  } catch (e) {
    if (!g.encerrado(e) && vigente()) estado.erroResultados = true;
  } finally {
    // Só o pedido vigente apaga o "carregando": uma leitura velha não mexe no de um pedido mais novo.
    if (leitura === ultimoPedidoResultados) estado.lendoResultados = false;
    atualizar();
  }
}

const PERIODOS_HOJE = [
  { id: '7', rotulo: '7 dias' },
  { id: '30', rotulo: '30 dias' },
];

/** Rótulo de uma origem em "De onde vêm": o do catálogo; sem origem, "Não informada". */
const rotuloOrigem = (c: string) => (c === 'nao_informada' ? 'Não informada' : (ROTULO_ORIGEM[c] ?? c));

/** Um dos quatro números: valor e rótulo, ou o rótulo e a frase de ausência (nunca um zero no lugar dela). */
function numeroHoje(rotulo: string, valor: string | number | null, fonte: string, ausencia: string) {
  return html`<mi-stack>
    ${valor === null
      ? html`<mi-prosa papel="secundario">${rotulo}</mi-prosa><mi-prosa papel="dica">${ausencia}</mi-prosa>`
      : html`<mi-kpi rotulo=${rotulo} .valor=${valor} formato=${typeof valor === 'number' ? 'numero' : 'texto'}></mi-kpi>`}
    <!-- Fonte · período · fórmula (Estado da Arte § 3); o title repete no toque longo do celular. -->
    <mi-prosa papel="dica" title=${fonte}>${fonte}</mi-prosa>
  </mi-stack>`;
}

/**
 * "Sua página (30 dias)" (#327): visitas, cliques no WhatsApp e contatos pelo formulário, os mesmos números da
 * tela Página (sempre 30 dias, qualquer que seja o período do cartão). Fora do ar, a frase e o atalho para a Página.
 */
export function textoDaPagina(p: DadosHoje['pagina_30d']): string {
  if (!p) return 'Sua página não está no ar.';
  const n = (v: number | null, um: string, varios: string) => (v === null ? `— ${varios}` : `${v} ${v === 1 ? um : varios}`);
  return [n(p.visitas, 'visita', 'visitas'), n(p.cliques_whatsapp, 'clique no WhatsApp', 'cliques no WhatsApp'), n(p.contatos, 'contato', 'contatos')].join(' · ');
}

function linhaDaPagina(p: DadosHoje['pagina_30d']) {
  return html`<mi-prosa papel="secao">Sua página (30 dias)</mi-prosa>
    <mi-linha justificar="entre" quebrar>
      <mi-prosa>${textoDaPagina(p)}</mi-prosa>
      <mi-botao variante="texto" @click=${() => urbiVerso.navegarSub('/pagina')}>${p ? 'Ver a Página' : 'Abrir a Página'}</mi-botao>
    </mi-linha>
    ${p && (p.visitas === null || p.cliques_whatsapp === null)
      ? html`<mi-prosa papel="dica">Visitas e cliques começam a contar quando você toca em Atualizar agora, na Página.</mi-prosa>`
      : nothing}`;
}

/** O link "Ver relatório completo": Números, relatório Resumo, no mesmo período do cartão. */
export const linkDoRelatorio = (dias: number) => `/numeros?relatorio=resumo&dias=${dias}`;

/**
 * Cartão "Resultados" (#285, P01-Hoje-resultados): período 7/30, os quatro números com fonte, período e
 * fórmula, a comissão prevista em jogo, "De onde vêm" e o relatório completo a um toque. Ausência é frase.
 */
function cartaoResultados(d: DadosHoje, atualizar: () => void) {
  const r = d.resultados;
  const periodo = `${estado.dias} dias`;
  const seletor = html`<mi-chips-atalho .opcoes=${PERIODOS_HOJE} ativo=${String(estado.dias)}
    @urbi:chip-atalho:click=${(e: CustomEvent) => {
      const dias = Number(e.detail.id) === 30 ? 30 : 7;
      if (dias !== estado.dias || estado.erroResultados) void lerResultados(dias, atualizar);
    }}></mi-chips-atalho>`;
  const relatorio = html`<mi-linha>
    <mi-botao variante="secundario" icone="fa-solid fa-chart-line" @click=${() => irParaComQuery(linkDoRelatorio(estado.dias))}>Ver relatório completo</mi-botao>
  </mi-linha>`;
  // Erro só quando o pedido vigente falhou; números só os do período escolhido (os de outro período nunca);
  // sem eles e com o pedido vigente em voo, "carregando"; sem eles e sem nada em voo, o erro com "Tentar de novo".
  const certos = !!r && r.dias === estado.dias && !estado.erroResultados;
  let corpo;
  if (!certos && estado.lendoResultados && !estado.erroResultados) corpo = html`<mi-loading mensagem="Carregando os resultados..."></mi-loading>`;
  else if (!certos) {
    corpo = html`<mi-banner variante="erro">
      Não foi possível carregar os resultados.
      <mi-botao slot="acao" variante="secundario" @click=${() => void lerResultados(estado.dias, atualizar)}>Tentar de novo</mi-botao>
    </mi-banner>`;
  } else {
    const origens = origensDoHoje(r.origens, rotuloOrigem);
    const tempo = duracaoTexto(r.tempo_primeiro_contato_min);
    corpo = html`
      ${r.parcial ? html`<mi-banner variante="alerta">Período com muito movimento: os números usam os primeiros ${TETO_HOJE.toLocaleString('pt-BR')} registros de cada fonte.</mi-banner>` : nothing}
      <!-- 140px é o piso do mi-kpi no contrato: a grade põe dois por linha quando cabem (2×2) e um na lateral estreita. -->
      <mi-grid min="140px">
        ${numeroHoje('Leads novos', r.tem_negocios ? r.leads_novos : null, `Negócios de compra · ${periodo} · criados no período`,
          'Ainda sem leads. Cadastre um cliente ou publique sua Página.')}
        ${numeroHoje('Tempo de primeiro contato', tempo, `Atividades, envios e conversas · ${periodo} · mediana; ${r.leads_com_contato} de ${r.leads_total} leads com contato`,
          r.indisponivel?.tempo_primeiro_contato_min === MOTIVO_LEITURA_PARCIAL_HOJE ? 'Medida incompleta: leitura parcial dos registros' : 'Sem contato registrado ainda')}
        ${numeroHoje('Visitas marcadas', r.visitas_marcadas || null, `Visitas · ${periodo} · criadas no período, fora as canceladas`,
          'Nenhuma visita marcada neste período')}
        ${numeroHoje('Negócios em aberto', r.negocios_abertos || null, 'Negócios de compra · agora · numa etapa em andamento',
          'Nenhum negócio em aberto')}
      </mi-grid>
      ${numeroHoje('Comissão prevista em jogo', r.comissao_em_jogo_c === null ? '—' : reais(r.comissao_em_jogo_c),
        'Negócios abertos · agora · soma da comissão prevista, se todos fecharem', '—')}
      <mi-prosa papel="secao">De onde vêm</mi-prosa>
      ${origens.linhas.length
        ? html`<mi-lista .itens=${[...origens.linhas, ...(origens.outras ? [{ canal: 'outras', rotulo: `Outras (${origens.outras.origens})`, leads: origens.outras.leads, fracao: 0 }] : [])]}
            .render_item=${(o: { canal: string; rotulo: string; leads: number; fracao: number }) => html`<mi-stack>
              <mi-linha justificar="entre"><mi-prosa>${o.rotulo}</mi-prosa><mi-prosa>${o.leads}</mi-prosa></mi-linha>
              ${o.canal === 'outras' ? nothing : html`<mi-barra-progresso valor=${String(o.fracao)} rotulo=${`${o.rotulo}: ${o.leads}`}></mi-barra-progresso>`}
            </mi-stack>`}></mi-lista>`
        : html`<mi-prosa papel="dica">Quando chegarem leads, mostramos por onde vieram.</mi-prosa>`}`;
  }
  return html`<mi-card titulo="Resultados" icone="fa-solid fa-chart-simple">
    <mi-stack>
      ${seletor}
      ${corpo}
      ${linhaDaPagina(d.pagina_30d)}
      ${relatorio}
    </mi-stack>
  </mi-card>`;
}

const ROTULO_ACAO_DICA: Record<string, string> = { criar_atividade: 'Criar o lembrete', agendar_peca: 'Agendar a peça' };

function direita(d: DadosHoje, atualizar: () => void) {
  const dica = d.dica ?? { texto: 'Pergunte ao Assistente quais clientes vale a pena retomar esta semana.', acao: null };
  const semIa = estado.ia === false;
  return html`<mi-stack>
    <mi-card titulo="Agenda de hoje" icone="fa-solid fa-calendar-day">
      <mi-stack>
        ${d.agenda_hoje.length
          ? html`<mi-lista separador .itens=${d.agenda_hoje} .render_item=${(a: Compromisso) => html`<mi-stack>
              <mi-prosa>${hora(a.quando)} · ${a.titulo}</mi-prosa>
              ${a.contato_nome ? html`<mi-prosa papel="dica">${a.contato_nome}</mi-prosa>` : nothing}
            </mi-stack>`}></mi-lista>`
          : d.tem_atividade === false
            ? estadoTela('vazio', {
                icone: 'fa-solid fa-calendar-check',
                mensagem: 'Nada marcado para hoje',
                submensagem: 'Ligações, visitas e reuniões marcadas pela ficha de cada cliente aparecem aqui, com a hora.',
                exemplo: ['15h visita com João, Rua das Flores'],
                acoes: [{ rotulo: 'Agendar visita', icone: 'fa-solid fa-calendar-plus', aoEscolher: () => void novaVisita() }],
              })
            : html`<mi-prosa papel="dica">Nada marcado para hoje.</mi-prosa>`}
        <mi-linha>
          <mi-botao variante="secundario" icone="fa-solid fa-calendar-week" @click=${() => mudarVisao('agenda', atualizar)}>Ver agenda</mi-botao>
        </mi-linha>
      </mi-stack>
    </mi-card>
    ${cartaoResultados(d, atualizar)}
    <mi-card titulo="Dica do Assistente" icone="fa-solid fa-wand-magic-sparkles">
      <mi-stack>
        <mi-prosa>${dica.texto}</mi-prosa>
        <!-- Com ação, o botão dela (confirma e executa, P01); sem ação, a dica vira pergunta ao Assistente. -->
        <mi-linha quebrar>
          ${dica.acao
            ? html`<mi-botao icone="fa-solid fa-check" ?carregando=${estado.fazendoDica} @click=${() => void fazerDica(dica.acao!, atualizar)}>${ROTULO_ACAO_DICA[dica.acao.tipo] ?? 'Fazer isto'}</mi-botao>`
            : html`<mi-botao icone="fa-solid fa-comments" ?desabilitado=${semIa} title=${semIa ? DICA_IA_INDISPONIVEL : nothing}
                @click=${() => abrirAssistenteCom(dica.texto)}>Perguntar ao Assistente</mi-botao>`}
        </mi-linha>
        ${semIa && !dica.acao ? html`<mi-prosa papel="dica">${DICA_IA_INDISPONIVEL}.</mi-prosa>` : nothing}
      </mi-stack>
    </mi-card>
  </mi-stack>`;
}

// ───────────── Painel de Hoje (Miami Design, 14/12/2026) ─────────────
// No computador, Hoje é o painel da skill: dois cards tingidos de métrica e um estreito na primeira linha
// (Comissão · Resultados · Agenda de hoje), listas e consulta rápida na segunda (Fila do dia · Precisa de
// você · Dica e Página). Os dados, os estados (carregando, falha, ausência em frase) e as ações são os
// mesmos das colunas de antes; muda só a disposição.

/** Uma estatística da fileira: número mono com rótulo; ausente, o traço e a frase (nunca um zero no lugar). */
function estatistica(rotulo: string, valor: string | number | null, fonte: string, ausencia: string) {
  return html`<mi-stack title=${fonte}>
    <mi-kpi solto rotulo=${rotulo} .valor=${valor ?? '—'} formato=${typeof valor === 'number' ? 'numero' : 'texto'}></mi-kpi>
    ${valor === null ? html`<mi-prosa papel="dica">${ausencia}</mi-prosa>` : nothing}
  </mi-stack>`;
}

/** Corpo de um card de resultados: carregando, a falha com "Tentar de novo", ou o conteúdo com os números certos. */
function comResultados(d: DadosHoje, atualizar: () => void, conteudo: (r: ResultadosHoje) => unknown) {
  const r = d.resultados;
  const certos = !!r && r.dias === estado.dias && !estado.erroResultados;
  if (!certos && estado.lendoResultados && !estado.erroResultados) return html`<mi-loading mensagem="Carregando os resultados..."></mi-loading>`;
  if (!certos) {
    return html`<mi-banner variante="erro">
      Não foi possível carregar os resultados.
      <mi-botao slot="acao" variante="secundario" @click=${() => void lerResultados(estado.dias, atualizar)}>Tentar de novo</mi-botao>
    </mi-banner>`;
  }
  return conteudo(r);
}

function cardComissao(d: DadosHoje, atualizar: () => void) {
  return html`<mi-card tom="rosa" titulo="Comissão">
    <mi-prosa slot="acoes" papel="secao">Em jogo agora</mi-prosa>
    ${comResultados(d, atualizar, (r) => html`
      <mi-kpi solto destaque rotulo="Comissão prevista em jogo" valor=${r.comissao_em_jogo_c === null ? '—' : reais(r.comissao_em_jogo_c)} formato="texto"
        title="Negócios abertos · agora · soma da comissão prevista, se todos fecharem"></mi-kpi>
      <mi-grid min="110px" gap="12px">
        ${estatistica('Negócios em aberto', r.negocios_abertos || null, 'Negócios de compra · agora · numa etapa em andamento', 'Nenhum negócio em aberto')}
        ${estatistica('Visitas marcadas', r.visitas_marcadas || null, `Visitas · ${estado.dias} dias · criadas no período, fora as canceladas`, 'Nenhuma visita marcada neste período')}
      </mi-grid>
      <span slot="rodape">Negócios abertos · agora · soma da comissão prevista, se todos fecharem</span>`)}
  </mi-card>`;
}

function cardResultados(d: DadosHoje, atualizar: () => void) {
  const periodo = `${estado.dias} dias`;
  return html`<mi-card tom="turquesa" titulo="Resultados">
    <mi-chips-atalho slot="acoes" .opcoes=${PERIODOS_HOJE} ativo=${String(estado.dias)}
      @urbi:chip-atalho:click=${(e: CustomEvent) => {
        const dias = Number(e.detail.id) === 30 ? 30 : 7;
        if (dias !== estado.dias || estado.erroResultados) void lerResultados(dias, atualizar);
      }}></mi-chips-atalho>
    ${comResultados(d, atualizar, (r) => {
      const origens = origensDoHoje(r.origens, rotuloOrigem);
      const tempo = duracaoTexto(r.tempo_primeiro_contato_min);
      return html`
        ${r.parcial ? html`<mi-banner variante="alerta">Período com muito movimento: os números usam os primeiros ${TETO_HOJE.toLocaleString('pt-BR')} registros de cada fonte.</mi-banner>` : nothing}
        <mi-linha alinhar="fim" quebrar gap="24px">
          <mi-stack title=${`Negócios de compra · ${periodo} · criados no período`}>
            <mi-kpi solto destaque rotulo="Leads novos" .valor=${r.tem_negocios ? r.leads_novos : '—'}></mi-kpi>
            ${r.tem_negocios ? nothing : html`<mi-prosa papel="dica">Ainda sem leads. Cadastre um cliente ou publique sua Página.</mi-prosa>`}
          </mi-stack>
          ${estatistica('Primeiro contato', tempo, `Atividades, envios e conversas · ${periodo} · mediana; ${r.leads_com_contato} de ${r.leads_total} leads com contato`,
            r.indisponivel?.tempo_primeiro_contato_min === MOTIVO_LEITURA_PARCIAL_HOJE ? 'Medida incompleta: leitura parcial dos registros' : 'Sem contato registrado ainda')}
        </mi-linha>
        <mi-stack expandir>
          <mi-prosa papel="secao">De onde vêm</mi-prosa>
          ${origens.linhas.length
            ? html`<mi-lista .itens=${[...origens.linhas, ...(origens.outras ? [{ canal: 'outras', rotulo: `Outras (${origens.outras.origens})`, leads: origens.outras.leads, fracao: 0 }] : [])]}
                .render_item=${(o: { canal: string; rotulo: string; leads: number; fracao: number }) => html`<mi-stack>
                  <mi-linha justificar="entre"><mi-prosa>${o.rotulo}</mi-prosa><mi-prosa papel="mono">${o.leads}</mi-prosa></mi-linha>
                  ${o.canal === 'outras' ? nothing : html`<mi-barra-progresso valor=${String(o.fracao)} rotulo=${`${o.rotulo}: ${o.leads}`}></mi-barra-progresso>`}
                </mi-stack>`}></mi-lista>`
            : html`<mi-prosa papel="dica">Quando chegarem leads, mostramos por onde vieram.</mi-prosa>`}
        </mi-stack>`;
    })}
    <mi-linha slot="rodape" justificar="entre">
      <span>Negócios de compra · ${periodo}</span>
      <mi-botao pequeno variante="secundario" @click=${() => irParaComQuery(linkDoRelatorio(estado.dias))}>Ver relatório ↗</mi-botao>
    </mi-linha>
  </mi-card>`;
}

function cardAgenda(d: DadosHoje, atualizar: () => void) {
  return html`<mi-card estreito titulo="Agenda de hoje" icone="fa-regular fa-calendar">
    <mi-botao slot="acoes" pequeno variante="secundario" @click=${() => mudarVisao('agenda', atualizar)}>Ver agenda</mi-botao>
    <mi-stack expandir>
      ${d.agenda_hoje.length
        ? html`<mi-lista separador .itens=${d.agenda_hoje} .render_item=${(a: Compromisso) => html`<mi-linha alinhar="inicio" gap="10px">
            <mi-badge cor="erro">${hora(a.quando)}</mi-badge>
            <mi-stack expandir>
              <mi-prosa>${a.titulo}</mi-prosa>
              ${a.contato_nome ? html`<mi-prosa papel="secundario">${a.contato_nome}</mi-prosa>` : nothing}
            </mi-stack>
          </mi-linha>`}></mi-lista>`
        : d.tem_atividade === false
          ? estadoTela('vazio', {
              icone: 'fa-regular fa-calendar-check',
              mensagem: 'Nada marcado para hoje',
              submensagem: 'Ligações, visitas e reuniões marcadas pela ficha de cada cliente aparecem aqui, com a hora.',
              exemplo: ['15h visita com João, Rua das Flores'],
              acoes: [{ rotulo: 'Agendar visita', icone: 'fa-solid fa-calendar-plus', aoEscolher: () => void novaVisita() }],
            })
          : html`<mi-prosa papel="dica">Nada marcado para hoje.</mi-prosa>`}
    </mi-stack>
    <span slot="rodape">${hojeExtenso()} · ${d.agenda_hoje.length} ${d.agenda_hoje.length === 1 ? 'compromisso' : 'compromissos'}</span>
  </mi-card>`;
}

function cardFila(d: DadosHoje, atualizar: () => void) {
  const agenda = abaInicio() === 'agenda';
  const visiveis = estado.carga.verTudo ? d.fila : d.fila.slice(0, FILA_VISIVEL);
  const resto = d.fila.length - visiveis.length;
  return html`<mi-card titulo=${agenda ? 'Agenda' : 'Fila do dia'} icone=${agenda ? 'fa-regular fa-calendar-days' : 'fa-solid fa-list-check'}>
    <mi-chips-atalho slot="acoes" .opcoes=${ABAS_INICIO.map((a) => ({ id: a.id, rotulo: a.label }))} ativo=${abaInicio()}
      @urbi:chip-atalho:click=${(e: CustomEvent) => mudarVisao(e.detail.id, atualizar)}></mi-chips-atalho>
    ${estado.ia === false ? estadoTela('ia_indisponivel') : nothing}
    <mi-stack expandir>
      ${agenda
        ? html`<pc-tela-agenda></pc-tela-agenda>`
        : d.fila.length
          ? html`<mi-prosa papel="secao">Na ordem do mais urgente · ${d.fila.length}</mi-prosa>
              <mi-lista separador .itens=${visiveis} .render_item=${(i: ItemFila) => cartaoCompacto(i, atualizar)}></mi-lista>
              ${resto > 0 ? html`<mi-linha justificar="centro"><mi-botao pequeno variante="secundario" @click=${() => ((estado.carga = mostrarTudo(estado.carga)), atualizar())}>Mais ${resto} para depois</mi-botao></mi-linha>` : nothing}`
          : estadoTela('vazio', {
              icone: 'fa-solid fa-mug-hot',
              mensagem: 'Nada urgente agora',
              submensagem: 'Quentes sem resposta, abordagens atrasadas, visitas, propostas, retornos vencidos e peças a agendar aparecem aqui, na ordem do que mais importa.',
              ...(d.tem_cliente === false ? { exemplo: ['Responder Marina (quente, sem resposta há 1 dia)'] } : {}),
              acoes: [
                { rotulo: 'Cadastrar um cliente', icone: 'fa-solid fa-user-plus', aoEscolher: () => urbiVerso.navegarSub('/clientes?criar=cliente') },
                { rotulo: 'Importar planilha', icone: 'fa-solid fa-file-import', aoEscolher: () => urbiVerso.navegarSub('/clientes/importar') },
              ],
            })}
    </mi-stack>
  </mi-card>`;
}

function cardPrecisaDeVoce(d: DadosHoje, atualizar: () => void) {
  const feitos = d.primeiros_passos.filter((p) => p.feito).length;
  const total = d.primeiros_passos.length;
  return html`<mi-card titulo="Precisa de você" icone="fa-regular fa-hand">
    <mi-prosa slot="acoes" papel="secao">${d.passagens.length} ${d.passagens.length === 1 ? 'negociação' : 'negociações'}</mi-prosa>
    <mi-stack expandir>
      ${vigiaCelular(atualizar)}
      ${d.passagens.length
        ? html`<mi-lista separador .itens=${d.passagens} .render_item=${(p: Passagem) => html`<mi-linha justificar="entre">
              <mi-avatar nome=${p.contato_nome} tamanho="36"></mi-avatar>
              <mi-stack expandir>
                <mi-prosa truncar>${p.contato_nome}${p.codigo ? ` · ${p.codigo}` : ''}</mi-prosa>
                <mi-linha alinhar="centro">${p.agente === 'negociador' ? html`<mi-badge cor="info">Negociador</mi-badge>` : nothing}<mi-prosa papel="secundario" truncar expandir>${p.motivo}</mi-prosa></mi-linha>
              </mi-stack>
              <mi-botao icone="fa-solid fa-hand" ?carregando=${estado.assumindo === p.negociacao_id} ?desabilitado=${estado.assumindo !== null && estado.assumindo !== p.negociacao_id}
                @click=${() => void assumir(p, atualizar)}>Assumir</mi-botao>
            </mi-linha>`}></mi-lista>`
        : html`<mi-prosa papel="dica">Nenhuma negociação passada a você agora. Os clientes quentes sem resposta estão na fila.</mi-prosa>`}
      ${feitos < total
        ? html`<mi-linha justificar="entre">
              <mi-prosa papel="secao">Primeiros passos · ${feitos} de ${total}</mi-prosa>
              <mi-bolinhas .estados=${d.primeiros_passos.map((p) => (p.feito ? 'sucesso' : 'vazio'))}></mi-bolinhas>
            </mi-linha>
            <mi-lista separador .itens=${d.primeiros_passos} .render_item=${(p: PassoInicial) =>
              p.feito
                ? html`<mi-linha><mi-checkbox marcado desabilitado></mi-checkbox><mi-prosa papel="dica">${p.rotulo}</mi-prosa></mi-linha>`
                : html`<mi-linha justificar="entre">
                    <mi-prosa>${p.rotulo}</mi-prosa>
                    <mi-botao pequeno variante="secundario" href=${urbiVerso.href(p.rota)}>Fazer</mi-botao>
                  </mi-linha>`}></mi-lista>`
        : nothing}
      ${d.sem_creci ? avisoCreci() : nothing}
      ${d.demo_disponivel
        ? html`<mi-banner variante="info">
            Esta é uma conta de teste. Quer ver o app com dados? Gera 10 clientes, negócios em várias etapas, 2 imóveis e visitas.
            <mi-botao slot="acao" ?carregando=${estado.gerandoDemo} @click=${() => gerarDemo(atualizar)}>Gerar dados de demonstração</mi-botao>
          </mi-banner>`
        : nothing}
    </mi-stack>
  </mi-card>`;
}

function cardAssistente(d: DadosHoje, atualizar: () => void) {
  const dica = d.dica ?? { texto: 'Pergunte ao Assistente quais clientes vale a pena retomar esta semana.', acao: null };
  const semIa = estado.ia === false;
  return html`<mi-card estreito titulo="Assistente" icone="fa-solid fa-wand-magic-sparkles">
    <mi-stack expandir>
      <mi-prosa papel="secao">Dica</mi-prosa>
      <mi-prosa>${dica.texto}</mi-prosa>
      <mi-linha quebrar>
        ${dica.acao
          ? html`<mi-botao icone="fa-solid fa-check" ?carregando=${estado.fazendoDica} @click=${() => void fazerDica(dica.acao!, atualizar)}>${ROTULO_ACAO_DICA[dica.acao.tipo] ?? 'Fazer isto'}</mi-botao>`
          : html`<mi-botao icone="fa-regular fa-comments" ?desabilitado=${semIa} title=${semIa ? DICA_IA_INDISPONIVEL : nothing}
              @click=${() => abrirAssistenteCom(dica.texto)}>Perguntar</mi-botao>`}
      </mi-linha>
      ${semIa && !dica.acao ? html`<mi-prosa papel="dica">${DICA_IA_INDISPONIVEL}.</mi-prosa>` : nothing}
      ${linhaDaPagina(d.pagina_30d)}
    </mi-stack>
  </mi-card>`;
}

/** O painel de Hoje no computador: `1.5fr 1.5fr 1fr`, dois cards tingidos, listas rolando dentro do card. */
function painelDeHoje(d: DadosHoje, atualizar: () => void) {
  return html`<mi-painel>
    ${cardComissao(d, atualizar)}
    ${cardResultados(d, atualizar)}
    ${cardAgenda(d, atualizar)}
    ${cardFila(d, atualizar)}
    ${cardPrecisaDeVoce(d, atualizar)}
    ${cardAssistente(d, atualizar)}
  </mi-painel>`;
}

/** A vigia ligada agora (uma só): a nova desliga a anterior, mesmo a que saiu do DOM sem aviso. */
let vigiaAtiva: VigiaCelular | null = null;

/**
 * Religa o desenho de Hoje quando a tela cruza o corte do celular: a estrutura (`mi-2x1` × `mi-3-colunas`)
 * é escolhida no desenho (`noCelular`), e sem isto ficaria velha até o próximo redesenho. O estado (aba da
 * URL, Assistente, dados) mora fora do componente e sobrevive. Ouve ao conectar e deixa de ouvir ao sair do
 * DOM (`disconnected`, o `disconnectedCallback` da diretiva, como a do Estúdio). O `keyed` do app não avisa as
 * diretivas assíncronas na troca de chave (estudio.ts): por isso a vigia confere, ao ser avisada, se o seu
 * nó ainda está no documento, e só uma fica ligada (`vigiaAtiva`).
 */
class VigiaCelular extends AsyncDirective {
  private atualizar: () => void = () => {};
  private no: Node | null = null;
  private desligar: (() => void) | null = null;

  render(_atualizar: () => void) {
    return nothing;
  }

  update(parte: ChildPart, [atualizar]: [() => void]) {
    this.atualizar = atualizar;
    this.no = parte.startNode ?? parte.parentNode;
    if (this.isConnected && !this.desligar) this.ligar();
    return nothing;
  }

  private ligar() {
    if (this.desligar) return;
    if (vigiaAtiva && vigiaAtiva !== this) vigiaAtiva.parar();
    vigiaAtiva = this;
    this.desligar = escutarCelular(() => {
      if (!this.no?.isConnected) return this.parar();
      this.atualizar();
    });
  }

  parar() {
    this.desligar?.();
    this.desligar = null;
    if (vigiaAtiva === this) vigiaAtiva = null;
  }

  protected disconnected() {
    this.parar();
  }

  protected reconnected() {
    this.ligar();
  }
}

const vigiaCelular = directive(VigiaCelular);

/** Hoje na moldura: esquerda · centro · direita (no celular, M1: uma rolagem com "Precisa de você", a fila e o contexto embaixo). */
export function renderHoje(atualizar: () => void) {
  trocarDeConta();
  if (precisaCarregar(estado.carga)) void carregar(atualizar);
  // Entrada na mesma conta mantém os dados na tela enquanto relê (sem piscar); a falha da releitura vale mais que eles.
  const d = telaDeHoje(estado.carga) === 'dados' ? estado.carga.dados : null;
  const rotulos = { lista: 'Hoje', centro: 'Fila', contexto: 'Agenda' };
  if (!d) {
    const conteudo = telaDeHoje(estado.carga) === 'falha' ? estadoDaFalha(estado.carga.falha, () => carregar(atualizar)) : estadoTela('carregando');
    return moldura({ menu: '/', centro: conteudo }, atualizar);
  }
  const celular = noCelular();
  // M1 no celular (#190): uma rolagem só, sem a barra de abas do `mi-3-colunas` (Hoje · Fila · Agenda,
  // 37 px que a referência não tem, e a aba "Fila" mostrava a Agenda quando ela estava escolhida). Só foco e
  // contexto, no `mi-2x1`, que no celular empilha: atalhos, "Precisa de você" e a fila (ou a Agenda), e
  // embaixo a agenda de hoje, a semana e a Dica (11.0.3, "contexto abaixo"). Com o Assistente aberto, volta
  // às três colunas, que o mostram na aba dele (no `mi-2x1` ele ficaria lá embaixo, fora da vista).
  // Escolher a Agenda troca só a fila por ela: atalhos, "Precisa de você" e os demais blocos ficam.
  // Cruzar os 900 px (girar o telefone, redimensionar) redesenha pela `vigiaCelular`, na esquerda.
  if (celular && !assistenteAberto()) {
    const meio = abaInicio() === 'agenda' ? blocoAgenda(atualizar) : filaCompacta(d, atualizar);
    return moldura({ menu: '/', centro: esquerda(d, atualizar, true, meio), contexto: direita(d, atualizar) }, atualizar);
  }
  // Computador (Miami): o painel de cards; com o Assistente aberto, ele divide a página com o painel.
  if (!celular) return comAssistente(painelDeHoje(d, atualizar));
  return moldura(
    { menu: '/', lista: esquerda(d, atualizar, celular, celular ? filaCompacta(d, atualizar) : nothing), centro: centro(d, atualizar), contexto: direita(d, atualizar), rotulos, painel: celular ? 'esquerda' : 'centro' },
    atualizar,
  );
}
