import { html, nothing, type ChildPart } from 'lit';
import { AsyncDirective, directive } from 'lit/async-directive.js';
import { live } from 'lit/directives/live.js';
import type { UrbiVersoAPI } from '@urbiverso/sdk';
import { abaDaUrl, abaNaUrl, avisoCreci, chamarApi, chip, contaDeTrabalho, dataHora, enviar, escutarCelular, filtrosDaUrl, filtrosNaUrl, gesto, lerPreparandoFunil, mensagemDeErro, noCelular, noGesto, type OpcoesAba } from '../apoio.js';
import { ABAS_INICIO, APELIDOS_INICIO, type TipoFila } from '../../comum/funil';
import { reaisKpi, type ResultadosHoje } from '../../comum/numeros';
import { gradeDeTaxas, linkDaConversao, tabelaFunil, type PassoTela, type TaxaTela } from '../conversao.js';
import { ACOES_FILA, cargaVazia, entrarEmHoje, frasesDosAgentes, iniciarCarga, juntarPendencias, marcarEntrada, motivoDoItem, PARA_VOCE_VISIVEL, precisaCarregar, receberCarga, telaDeHoje, type AcaoFila, type PassoInicial, type Pendencia } from '../../comum/hoje';
import { acaoPrincipal, contagem, ehAgente, ROTULO_AGENTE, type DadosParaVoce, type DecisaoTela } from '../../comum/para-voce';
import { passouDasDezoito, quandoCurto, quandoDaTarefa } from '../../comum/tarefa';
import { estadoDaFalha, estadoTela } from '../estados.js';
import type { Cabecalho } from '../cabecalho.js';
import { moldura } from '../moldura.js';
import { irParaComQuery, novaVisita } from '../criar.js';
import { abrirNegociacao, novaProposta } from './negociacoes.js';
import { abrirConversaDoContato } from './conversas.js';
import { fusoDaConta } from '../recursos.js';
import { diaCivil, horaNoFuso } from '../../comum/fuso.js';
import { enderecoDaConversaNaFicha } from '../enderecos.js';
import { anunciarAtividade } from './agenda.js';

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

interface Dinheiro {
  vendido_mes: { valor_c: number | null; negocios: number };
  comissao_fechada_mes: { valor_c: number | null; negocios: number };
  comissao_prevista: { valor_c: number | null; negocios: number };
}

/** A conversão do período (`GET /numeros`, chave `conversao`): as taxas com contagem e o funil de seis passos. */
interface ConversaoInicio {
  dias: number | null;
  taxas: Record<string, TaxaTela>;
  funil: PassoTela[];
}

interface DadosHoje {
  fila: ItemFila[];
  passagens: Passagem[];
  agenda_hoje: Compromisso[];
  primeiros_passos: PassoInicial[];
  sem_creci: boolean;
  /** Os últimos 7 dias (`numerosDaSemana`): a tela lê os clientes criados; `null` quando o cálculo falhou. */
  semana?: { novos_contatos?: number | null } | null;
  /** O dinheiro do mês (I3: vendido, comissão fechada e prevista); `null` quando o cálculo falhou (a fila continua de pé). */
  resultados?: (ResultadosHoje & Partial<Dinheiro>) | null;
  demo_disponivel: boolean;
  /** A conta tem algum cliente / alguma atividade (a rota conta; o exemplo do vazio só vale sem nenhum, #283). */
  tem_cliente: boolean;
  tem_atividade: boolean;
  /** A Página nos últimos 30 dias (#292, #327): `null` com a página fora do ar; visitas e cliques `null` sem a medição ligada. */
  pagina_30d?: { visitas: number | null; cliques_whatsapp: number | null; contatos: number } | null;
}

/** As três abas do Início (D-162): Tarefas e agenda e Conversão mostram, por ora, o conteúdo de antes (#455). */
const ABAS_TELA = [
  { id: 'hoje', label: 'Hoje' },
  { id: 'agenda', label: 'Tarefas e agenda' },
  { id: 'conversao', label: 'Conversão' },
];
const ABAS = [...ABAS_INICIO.map((a) => a.id as string), 'conversao'];
// `/agenda` é apelido da Agenda (D-82); escolher a visão leva a barra para `/`.
const OPCOES_ABA: OpcoesAba = { apelidos: APELIDOS_INICIO, rota: '/' };

/** A visão do endereço que está na barra agora: `hoje`, `agenda` ou `conversao`. */
export const abaInicio = () => abaDaUrl(ABAS, OPCOES_ABA);

// Início (rodada 5, D-162; roteiro §§ 1.1 e 1.2), em três abas. Hoje: três números, a lista única "Para você"
// (decisões de `GET /para-voce`, passagens e fila de `GET /inicio`), a agenda de hoje com a tarefa rápida e
// "Seus agentes hoje"; na conta nova, os Primeiros passos. No celular, a mesma coisa numa rolagem. Os dados
// ficam fora do componente, como os da moldura: cada fonte falha sozinha sem esconder as outras.
const estado = {
  /** `GET /inicio`: dados, falha e carga de UMA conta (comum/hoje.ts); só se desenha o que é da conta ativa. */
  carga: cargaVazia<DadosHoje>(),
  /** `GET /para-voce` (decisões e feitos) e `GET /numeros?dias=7`, da mesma carga. */
  paraVoce: null as DadosParaVoce | null,
  paraVoceFalha: false,
  numeros: null as PassoTela[] | null,
  /** `GET /agentes` respondeu e nenhum agente está ligado nem deu sinal. Sem resposta, falso: a tela não afirma nada. */
  agentesDesligados: false,
  /** Slot de IA liberado (`GET /assistente/ia`); `null` enquanto a sonda não voltou. */
  ia: null as boolean | null,
  gerandoDemo: false,
  /** Assumir em voo (o id da negociação), para o botão não ser clicado duas vezes. */
  assumindo: null as number | null,
  /** "Fiz", "Visita feita" ou "Agora não" em voo (a chave do botão), para o registro não sair duas vezes. */
  registrando: null as string | null,
  /** A tarefa rápida: o texto do campo, o erro e o envio em voo. */
  tarefa: { texto: '', erro: '', enviando: false },
  /** As quatro taxas e o funil do período da URL (`dias`: 30, 90 ou 365), da aba Conversão. */
  conversao: { conta: null as number | null, dias: 0, dados: null as ConversaoInicio | null, lendo: false, falha: false },
};

/** Períodos do Início (I3): 90 dias é o padrão, comparado com os 90 anteriores. */
const PERIODOS_INICIO = [
  { id: '30', rotulo: '30 dias', texto: 'Últimos 30 dias · comparado com os 30 anteriores' },
  { id: '90', rotulo: '90 dias', texto: 'Últimos 90 dias · comparado com os 90 anteriores' },
  { id: '365', rotulo: '12 meses', texto: 'Últimos 12 meses · comparado com os 12 anteriores' },
];
/** O período do endereço (`?dias=`); fora dos três, 90. */
export const diasDoInicio = (): 30 | 90 | 365 => {
  const d = Number(filtrosDaUrl().get('dias'));
  return d === 30 || d === 365 ? d : 90;
};

/** O app avisa que o corretor entrou em Hoje (ou trocou de conta): os dados são relidos. */
export function aoAbrirHoje() {
  trocarDeConta();
  estado.carga = marcarEntrada(estado.carga);
}

/** Conta diferente da dona dos dados: zera tudo (e a sonda de IA) e deixa a recarga pendente, antes de qualquer desenho. */
function trocarDeConta() {
  const antes = estado.carga;
  estado.carga = entrarEmHoje(antes, contaDeTrabalho());
  if (estado.carga !== antes) {
    estado.ia = null;
    estado.paraVoce = null;
    estado.paraVoceFalha = false;
    estado.numeros = null;
    estado.agentesDesligados = false;
    estado.tarefa = { texto: '', erro: '', enviando: false };
    estado.conversao = { conta: null, dias: 0, dados: null, lendo: false, falha: false };
  }
}

/**
 * A conta mudou desde o último desenho (em outra aba do navegador, por exemplo): o que está na página é da conta
 * anterior. Nada é enviado, e a tela passa para a conta nova. Todo envio daqui confere isto antes de começar.
 */
function contaMudou(atualizar: () => void): boolean {
  if (estado.carga.conta === contaDeTrabalho()) return false;
  trocarDeConta();
  atualizar();
  return true;
}

/** O que a tela lê de cada agente do `GET /agentes`. */
interface AgenteLido {
  estado: string;
  conexao?: { ativa?: boolean; ultimo_sinal_em?: string | null } | null;
}

/** Todos os agentes desligados e sem nenhum sinal. Resposta fora do formato: falso. */
function todosDesligados(r: unknown): boolean {
  const lista = (r as { agentes?: AgenteLido[] } | null)?.agentes;
  if (!Array.isArray(lista) || !lista.length || !lista.every((a) => typeof a?.estado === 'string')) return false;
  return !lista.some((a) => a.estado === 'ligado' || a.conexao?.ativa || a.conexao?.ultimo_sinal_em);
}

/** Os agentes entram à parte: a tela não espera por eles, e a falha deixa a frase neutra. */
async function lerAgentes(geracao: number, atualizar: () => void) {
  const g = gesto();
  let desligados = false;
  try {
    desligados = todosDesligados(await g.esperar(chamarApi('/agentes')));
  } catch (e) {
    if (g.encerrado(e)) return;
    console.error('[portal_corretor]', e);
  }
  if (geracao !== estado.carga.geracao || desligados === estado.agentesDesligados) return;
  estado.agentesDesligados = desligados;
  atualizar();
}

async function carregar(atualizar: () => void) {
  trocarDeConta();
  estado.carga = iniciarCarga(estado.carga);
  atualizar();
  const geracao = estado.carga.geracao;
  if (abaInicio() === 'conversao') void lerConversao(atualizar);
  else estado.conversao.dias = 0; // A próxima abertura da aba lê de novo.
  void lerAgentes(geracao, atualizar);
  // A carga é da conta de agora: trocada no meio, a resposta (ou a falha) não é gravada como desta.
  const g = gesto();
  const recuperar = <T>(p: Promise<T>) => p.catch((e) => { if (g.encerrado(e)) throw e; console.error('[portal_corretor]', e); return null; });
  try {
    const [lidos, paraVoce, numeros, ia] = await g.esperar(Promise.all([
      lerPreparandoFunil('/inicio').then((dados) => ({ dados }), (falha) => {
        if (g.encerrado(falha)) throw falha;
        return { falha };
      }),
      recuperar(chamarApi('/para-voce')),
      recuperar(chamarApi('/numeros?dias=7')),
      chamarApi('/assistente/ia').then((r) => !!r?.assistente, () => false),
    ]));
    // Outra carga passou na frente: ela é quem grava.
    if (geracao !== estado.carga.geracao) return;
    estado.carga = receberCarga(estado.carga, geracao, lidos);
    estado.paraVoce = (paraVoce as DadosParaVoce | null)?.decisoes ? (paraVoce as DadosParaVoce) : null;
    estado.paraVoceFalha = !estado.paraVoce;
    estado.numeros = (numeros as { conversao?: { funil?: PassoTela[] } } | null)?.conversao?.funil ?? null;
    estado.ia = ia;
  } catch (e) {
    if (!g.encerrado(e)) estado.carga = receberCarga(estado.carga, geracao, { falha: e });
  } finally {
    atualizar();
  }
}

let pedidoReleitura = 0;

/**
 * Relê o `GET /inicio` sem trocar o que está na página (uma tarefa criada pelo Criar): os dados velhos ficam
 * até a resposta, e a falha os mantém. Um carregando ou um erro aqui mudaria a moldura e recriaria o Assistente.
 */
export async function relerHoje(atualizar: () => void) {
  trocarDeConta();
  // Sem dados na tela, ou com uma carga em voo (que pode ter saído antes da tarefa): a próxima carga resolve.
  if (estado.carga.carregando || telaDeHoje(estado.carga) !== 'dados') {
    estado.carga = { ...estado.carga, pendente: true };
    return atualizar();
  }
  const pedido = ++pedidoReleitura;
  const geracao = estado.carga.geracao;
  const g = gesto();
  try {
    const dados = (await g.esperar(chamarApi('/inicio'))) as DadosHoje | null;
    // Outra carga (ou a troca de conta) passou na frente: ela é a mais nova.
    if (!dados || pedido !== pedidoReleitura || geracao !== estado.carga.geracao) return;
    estado.carga = { ...estado.carga, dados };
    atualizar();
  } catch (e) {
    if (!g.encerrado(e)) console.error('[portal_corretor]', e);
  }
}

let pedidoConversao = 0;

/**
 * Lê as quatro taxas e o funil do período da URL (`GET /numeros?dias=`, chave `conversao`). Só o último pedido
 * grava; a resposta de outra conta ou de outro período nunca é desenhada sob o rótulo do período atual.
 */
export async function lerConversao(atualizar: () => void) {
  const dias = diasDoInicio();
  const c = estado.conversao;
  c.conta = contaDeTrabalho();
  c.dias = dias;
  c.lendo = true;
  c.falha = false;
  const pedido = ++pedidoConversao;
  atualizar();
  const g = gesto();
  try {
    const r = await g.esperar(chamarApi(`/numeros?dias=${dias}`));
    if (pedido === pedidoConversao && estado.conversao === c) c.dados = r?.conversao ?? null;
    if (pedido === pedidoConversao && !r?.conversao) c.falha = true;
  } catch (e) {
    if (!g.encerrado(e) && pedido === pedidoConversao) c.falha = true;
  } finally {
    if (pedido === pedidoConversao) c.lendo = false;
    atualizar();
  }
}

function mudarPeriodo(dias: string, atualizar: () => void) {
  filtrosNaUrl(filtrosDaUrl(), { dias: dias === '90' ? null : dias });
  void lerConversao(atualizar);
}

/**
 * "Fiz", "Visita feita" e "Agora não": envio → aviso → recarga, num gesto da conta em que o cartão foi
 * clicado. Trocada a conta com o envio em voo, termina em silêncio (nem aviso, nem alerta, nem recarga de lá).
 * Com um registro em voo, outro clique não envia de novo (como o Assumir e a Dica).
 */
function registrar(chave: string, caminho: () => Promise<unknown>, atualizar: () => void, aviso = 'Registrado.') {
  if (contaMudou(atualizar)) return;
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
  if (contaMudou(atualizar)) return;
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
  if (contaMudou(atualizar)) return;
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
function registrarProposta(i: ItemFila, atualizar: () => void) {
  if (contaMudou(atualizar)) return;
  return noGesto(async (g) => {
    const n = await g.esperar(novaProposta(i.contato_id ? { id: i.contato_id, nome: i.contato_nome } : null));
    if (n) abrirNegociacao(n);
  });
}

interface Botao {
  rotulo: string;
  desabilitado?: boolean;
  icone?: string;
  perigo?: boolean;
  /** Link para sub-rota da app. */
  sub?: string;
  aoEscolher?: () => void;
  /** O registro deste botão está em voo. */
  carregando?: boolean;
  /** Sobre o que a ação é, quando não há `sub`: dois botões de mesmo nome só são o mesmo com o mesmo alvo. */
  alvo?: string;
  /** De quem é a ação, para diferenciar dois botões de mesmo nome. */
  de?: string;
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
      return { rotulo: 'Registrar proposta', icone: 'fa-solid fa-hand-holding-dollar', aoEscolher: () => void registrarProposta(i, atualizar) };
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

const botao = (b: Botao, variante = 'secundario') =>
  b.sub
    ? html`<urbi-botao pequeno variante=${variante} icone=${b.icone ?? nothing} href=${urbiVerso.href(b.sub)}>${b.rotulo}</urbi-botao>`
    : html`<urbi-botao pequeno variante=${variante} icone=${b.icone ?? nothing} ?carregando=${!!b.carregando} ?desabilitado=${!!b.desabilitado} @click=${() => b.aoEscolher?.()}>${b.rotulo}</urbi-botao>`;

/** As ações de um item da fila (princípio 14): a principal, a secundária e o resto, com "Agora não". */
function acoesDaFila(i: ItemFila, atualizar: () => void): Botao[] {
  const regra = ACOES_FILA[i.tipo];
  // "Visita feita" precisa da atividade; "Falar com" precisa do contato.
  const cabe = (a: AcaoFila) => (a === 'visita_feita' || a === 'feito' ? !!i.atividade_id : a === 'falar' || a === 'fiz' ? !!i.contato_id : true);
  const nomes = [regra.principal, ...(regra.secundaria && cabe(regra.secundaria) ? [regra.secundaria] : []), ...regra.mais.filter(cabe)];
  const alvo = `${i.contato_id}:${i.atividade_id}:${i.negociacao_id}`;
  return [...nomes.map((a) => acaoDe(a, i, atualizar)), ...(i.contato_id ? [agoraNao(i, atualizar)] : [])].map((b) => ({ ...b, alvo: b.sub ?? alvo, de: i.contato_nome }));
}

const acaoAssumir = (p: Passagem, atualizar: () => void): Botao => ({
  rotulo: 'Assumir',
  icone: 'fa-solid fa-hand',
  carregando: estado.assumindo === p.negociacao_id,
  desabilitado: estado.assumindo !== null && estado.assumindo !== p.negociacao_id,
  aoEscolher: () => void assumir(p, atualizar),
});

/** Para você aberta na decisão. */
const naParaVoce = (d: DecisaoTela) => `/para-voce?item=${d.id}`;

/** A ação pronta de uma decisão (`acaoPrincipal`): o texto pronto se vê e se envia em Para você. */
function botaoDaDecisao(d: DecisaoTela): Botao {
  const a = acaoPrincipal(d);
  if (a?.tipo === 'negociacao') return { rotulo: a.rotulo, aoEscolher: () => abrirNegociacao(a.negociacao_id) };
  if (a?.tipo === 'ficha') return { rotulo: a.rotulo, aoEscolher: () => irParaComQuery(`/clientes?item=${a.contato_id}`) };
  return { rotulo: a ? 'Ver e enviar' : 'Ver', sub: naParaVoce(d) };
}

type Linha = Pendencia<Passagem, ItemFila>;

/**
 * Um botão na linha e o resto no "Mais": o que a linha absorveu entra ali. A ação repetida (mesmo nome e mesmo
 * alvo) sai; com o mesmo nome e outro alvo, fica com o nome do cliente.
 */
function acoesDaLinha(l: Linha, atualizar: () => void): Botao[] {
  const d = l.decisao;
  const todas = [
    ...(d ? [botaoDaDecisao(d)] : []),
    ...(l.passagem ? [acaoAssumir(l.passagem, atualizar)] : []),
    ...l.filas.flatMap((f) => acoesDaFila(f, atualizar)),
    ...(d && botaoDaDecisao(d).sub !== naParaVoce(d) ? [{ rotulo: 'Abrir em Para você', icone: 'fa-solid fa-inbox', sub: naParaVoce(d) }] : []),
  ];
  const rotulos = new Set<string>();
  const vistas = new Set<string>();
  return todas.flatMap((b) => {
    const chave = `${b.rotulo}|${b.sub ?? b.alvo ?? ''}`;
    if (vistas.has(chave)) return [];
    vistas.add(chave);
    const repetido = rotulos.has(b.rotulo);
    rotulos.add(b.rotulo);
    return [repetido && b.de ? { ...b, rotulo: `${b.rotulo} · ${b.de}` } : b];
  });
}

/** O que tocar na linha abre: nunca grava nada, só leva ao lugar. */
function abrirLinha(l: Linha) {
  if (l.decisao) return urbiVerso.navegarSub(naParaVoce(l.decisao));
  if (l.passagem) return abrirNegociacao(l.passagem.negociacao_id);
  const f = l.filas[0];
  if (f.contato_id) return irParaComQuery(`/clientes?item=${f.contato_id}`);
  if (f.negociacao_id) return abrirNegociacao(f.negociacao_id);
  if (f.peca_id) return urbiVerso.navegarSub(`/estudio?item=${f.peca_id}`);
  if (f.imovel_id) return urbiVerso.navegarSub(`/imoveis?item=${f.imovel_id}&secao=autorizacao`);
  // Tarefa automática sem cliente: a agenda, como no botão "Abrir tarefa".
  irParaComQuery('/?aba=agenda');
}

const ICONE_QUEM: Record<string, string> = {
  porteiro: 'fa-solid fa-door-open',
  mensageiro: 'fa-solid fa-paper-plane',
  negociador: 'fa-solid fa-handshake',
  app: 'fa-solid fa-clock-rotate-left',
  rotina: 'fa-solid fa-clock-rotate-left',
  voce: 'fa-solid fa-user',
};

/** Há quanto tempo: "há 12 min", "há 3 h", "há 9 dias". */
function haQuanto(iso: string, agora: Date): string {
  const min = Math.max(1, Math.round((agora.getTime() - Date.parse(iso)) / 60_000));
  if (min < 60) return `há ${min} min`;
  if (min < 24 * 60) return `há ${Math.round(min / 60)} h`;
  return `há ${contagem(Math.round(min / 1440), 'dia', 'dias')}`;
}

/** O prazo curto, à direita da linha; o atrasado em alerta. */
function prazoDaLinha(l: Linha, agora: Date): { texto: string; alerta: boolean } | null {
  const fuso = fusoDaConta();
  const atrasado = { texto: 'atrasado', alerta: true };
  const quando = (iso: string) => ({ texto: quandoCurto(new Date(iso), agora, fuso), alerta: diaCivil(iso, fuso) <= diaCivil(agora, fuso) });
  if (l.decisao) return l.prazo ? (Date.parse(l.prazo) < agora.getTime() ? atrasado : quando(l.prazo)) : null;
  const f = l.filas[0];
  if (l.passagem || !f.quando) return null;
  switch (f.tipo) {
    case 'visita':
      return quando(f.quando);
    case 'quente_sem_resposta':
    case 'proposta_recebida':
      return { texto: haQuanto(f.quando, agora), alerta: false };
    case 'abordagem_vencida':
    case 'proximo_passo':
    case 'automacao':
      return Date.parse(f.quando) < agora.getTime() ? atrasado : quando(f.quando);
    case 'prazo_autorizacao':
      return { texto: `vence ${f.quando.slice(8, 10)}/${f.quando.slice(5, 7)}`, alerta: false };
    default:
      return null;
  }
}

/** O motivo e o texto de um item da fila, numa frase. */
const frasesDoItem = (i: ItemFila) => [motivoDoItem(i, new Date(), fusoDaConta()), i.texto].filter(Boolean).join(' · ');

/**
 * Quem, o título e a linha de apoio (começa com o nome do agente; o que é do corretor, sem nome). A decisão e a
 * passagem dizem também o que absorveram: o motivo da passagem e o motivo e o texto de cada item da fila.
 */
function textosDaLinha(l: Linha) {
  const dentro = l.filas.map(frasesDoItem);
  const temperatura = l.filas.find((f) => f.temperatura)?.temperatura ?? null;
  if (l.decisao) {
    const d = l.decisao;
    const quem = ROTULO_AGENTE[d.agente] ?? d.agente;
    return { quem: d.agente, titulo: d.titulo, apoio: [quem, d.resumo ?? d.por_que_parou, l.passagem?.motivo, ...dentro].filter(Boolean).join(' · '), temperatura, automatico: false, absorveu: !!l.passagem || !!dentro.length };
  }
  const p = l.passagem;
  if (p) {
    const agente = p.agente === 'negociador';
    return { quem: agente ? 'negociador' : 'voce', titulo: `${p.contato_nome}${p.codigo ? ` · ${p.codigo}` : ''}`, apoio: [agente ? 'Negociador' : '', p.motivo, ...dentro].filter(Boolean).join(' · '), temperatura, automatico: false, absorveu: !!dentro.length };
  }
  const i = l.filas[0];
  const automatico = i.tipo === 'automacao';
  const comData = !!i.quando && !automatico && i.tipo !== 'quente_sem_resposta' && i.tipo !== 'visita' && i.tipo !== 'prazo_autorizacao';
  return {
    quem: automatico ? 'rotina' : 'voce',
    titulo: automatico && i.titulo ? i.titulo : i.contato_nome,
    apoio: `${dentro[0]}${comData ? ` · ${dataHora(i.quando!)}` : ''}`,
    temperatura,
    automatico,
    absorveu: false,
  };
}

/** Os cliques nos botões da linha não abrem a linha. */
const parar = (e: Event) => e.stopPropagation();

function linhaPendencia(l: Linha, atualizar: () => void, primeira: boolean) {
  const t = textosDaLinha(l);
  const prazo = prazoDaLinha(l, new Date());
  const [principal, ...mais] = acoesDaLinha(l, atualizar);
  // A linha que absorveu outra quebra o apoio, para o que veio de dentro não sumir no corte.
  // No celular o texto quebra e usa a largura toda, com o prazo e os botões embaixo dele.
  const celular = noCelular();
  const acoes = html`<urbi-linha alinhar="centro" justificar="fim" @click=${parar} @keydown=${parar}>
    ${prazo ? html`<urbi-prosa papel=${prazo.alerta ? 'alerta' : 'dica'}>${prazo.texto}</urbi-prosa>` : nothing}
    ${botao(principal, primeira ? 'primario' : 'secundario')}
    ${mais.length
      ? html`<urbi-dropdown flutuante>
          <urbi-botao slot="trigger" pequeno variante="fantasma" icone="fa-solid fa-ellipsis" ariaLabel="Mais" title="Mais"></urbi-botao>
          <div slot="menu">
            ${mais.map((a) => html`<urbi-dropdown-item icone=${a.icone ?? nothing} ?perigo=${!!a.perigo} @urbi:dropdown-select=${() => (a.sub ? urbiVerso.navegarSub(a.sub) : a.aoEscolher?.())}>${a.rotulo}</urbi-dropdown-item>`)}
          </div>
        </urbi-dropdown>`
      : nothing}
  </urbi-linha>`;
  return html`<urbi-linha justificar="entre" alinhar="centro">
    <urbi-avatar nome=${t.titulo} tamanho="32" icone=${ICONE_QUEM[t.quem] ?? (ehAgente(t.quem) ? 'fa-solid fa-robot' : 'fa-solid fa-user')} title=${ROTULO_AGENTE[t.quem] ?? 'Você'}></urbi-avatar>
    <urbi-stack expandir>
      <urbi-linha alinhar="centro">
        <urbi-prosa ?truncar=${!celular} expandir title=${t.titulo}>${t.titulo}</urbi-prosa>
        ${t.automatico ? html`<urbi-badge cor="padrao">Automático</urbi-badge>` : nothing}
        ${chip('temperatura', t.temperatura)}
      </urbi-linha>
      <urbi-prosa papel="secundario" ?truncar=${!celular && !t.absorveu} title=${t.apoio}>${t.apoio}</urbi-prosa>
      ${celular ? acoes : nothing}
    </urbi-stack>
    ${celular ? nothing : acoes}
  </urbi-linha>`;
}

const faixaDeErro = (mensagem: string, atualizar: () => void) => html`<urbi-banner variante="erro">
  ${mensagem}
  <urbi-botao slot="acao" variante="secundario" @click=${() => void carregar(atualizar)}>Tentar de novo</urbi-botao>
</urbi-banner>`;

/** O cartão "Para você": a lista única, com cinco linhas e "Ver as N pendências", que abre o resto aqui mesmo. */
function cartaoParaVoce(d: DadosHoje | null, atualizar: () => void) {
  const pv = estado.paraVoce;
  const linhas = juntarPendencias<Passagem, ItemFila>(pv?.decisoes.itens ?? [], d?.passagens ?? [], d?.fila ?? [], new Date(), fusoDaConta());
  // Decisões além das que a rota manda (200): só a nota as conta, porque a lista aberta não as mostra.
  const alem = pv ? Math.max(0, pv.decisoes.total - pv.decisoes.itens.length) : 0;
  const aberta = estado.carga.verTudo;
  const visiveis = aberta ? linhas : linhas.slice(0, PARA_VOCE_VISIVEL);
  const falhas = [
    ...(d ? [] : [faixaDeErro('Não foi possível carregar o seu dia agora.', atualizar)]),
    ...(estado.paraVoceFalha ? [faixaDeErro('Não foi possível carregar as decisões dos agentes.', atualizar)] : []),
  ];
  // Sem nada de nenhuma fonte, e nada faltando: o vazio diz o que aparece ali e oferece o primeiro cliente.
  if (!linhas.length && !falhas.length && d) {
    return html`<urbi-card titulo="Para você" icone="fa-solid fa-inbox">
      ${estadoTela('vazio', {
        icone: 'fa-regular fa-circle-check',
        mensagem: 'Nada espera você agora',
        submensagem: 'Quando um cliente chegar ou um agente precisar de você, aparece aqui.',
        ...(d.tem_cliente === false ? { exemplo: ['Responder Marina (quente, sem resposta há 1 dia)'] } : {}),
        acoes: [
          { rotulo: 'Cadastrar um cliente', icone: 'fa-solid fa-user-plus', aoEscolher: () => urbiVerso.navegarSub('/clientes?criar=cliente') },
          { rotulo: 'Importar planilha', icone: 'fa-solid fa-file-import', aoEscolher: () => urbiVerso.navegarSub('/clientes/importar') },
        ],
      })}
    </urbi-card>`;
  }
  return html`<urbi-card titulo="Para você" icone="fa-solid fa-inbox">
    <urbi-stack>
      ${falhas}
      ${linhas.length
        ? html`<urbi-lista clicavel separador .itens=${visiveis} .render_item=${(l: Linha) => linhaPendencia(l, atualizar, l === linhas[0])}
            @urbi:lista-click=${(e: CustomEvent) => abrirLinha(e.detail.item as Linha)}></urbi-lista>`
        : nothing}
      ${alem ? html`<urbi-prosa papel="dica">São ${pv!.decisoes.total.toLocaleString('pt-BR')} decisões ao todo; aqui entram as ${pv!.decisoes.itens.length.toLocaleString('pt-BR')} mais urgentes.</urbi-prosa>` : nothing}
      ${linhas.length > PARA_VOCE_VISIVEL
        ? html`<urbi-linha justificar="fim">
            <urbi-botao variante="texto" @click=${() => ((estado.carga = { ...estado.carga, verTudo: !aberta }), atualizar())}>${aberta ? `Mostrar só as ${PARA_VOCE_VISIVEL} primeiras` : `Ver as ${linhas.length.toLocaleString('pt-BR')} pendências`}</urbi-botao>
          </urbi-linha>`
        : nothing}
    </urbi-stack>
  </urbi-card>`;
}

/** Os três números de Hoje; ausência é traço e frase, nunca zero. Sem `GET /numeros`, faltam só as visitas. */
function tresNumeros(d: DadosHoje | null, atualizar: () => void) {
  const funil = estado.numeros;
  const passo = (p: string) => funil?.find((x) => x.passo === p)?.contagem ?? null;
  const semClientes = !d || d.tem_cliente === false;
  const novos = semClientes ? null : (d?.semana?.novos_contatos ?? null);
  // Página fora do ar, sem a medição ou cálculo que falhou: as visitas não são zero, não existem.
  // Com a Página medida, valem mesmo na conta ainda sem cliente.
  const medida = !!d?.pagina_30d && d.pagina_30d.visitas !== null;
  const visitas = medida ? passo('viram_anuncios') : null;
  const comissao = d?.resultados?.comissao_prevista?.valor_c ?? null;
  const frases: string[] = [];
  if (d?.tem_cliente === false) {
    frases.push(visitas === null ? 'Ainda sem dados. Os números aparecem quando o primeiro cliente chegar.' : 'Clientes novos e comissão prevista aparecem quando o primeiro cliente chegar.');
  }
  else if (!d) frases.push('Os números não carregaram.');
  else {
    if (novos === null) frases.push('Clientes novos: não foi possível calcular agora.');
    if (funil && visitas === null) frases.push('Visitas à Página: ainda sem dados. Elas aparecem com a Página publicada e a medição ligada.');
    if (comissao === null) frases.push(d.resultados ? 'Comissão prevista: nenhum negócio aberto com comissão.' : 'Comissão prevista: não foi possível calcular agora.');
  }
  const numero = (rotulo: string, valor: string | null) => html`<urbi-kpi rotulo=${rotulo} formato="texto" .valor=${valor ?? '—'}></urbi-kpi>`;
  return html`<urbi-grid min="220px" sem-expandir>
      ${numero('Clientes novos · 7 dias', novos === null ? null : novos.toLocaleString('pt-BR'))}
      ${numero('Visitas à Página · 7 dias', visitas === null ? null : visitas.toLocaleString('pt-BR'))}
      ${numero('Comissão prevista', comissao === null ? null : reaisKpi(comissao))}
    </urbi-grid>
    ${frases.map((f) => html`<urbi-prosa papel="dica">${f}</urbi-prosa>`)}
    ${d && (d.tem_cliente !== false || medida) && !funil ? faixaDeErro('Não foi possível carregar as visitas à Página.', atualizar) : nothing}`;
}

/** Primeiros passos: some quando os cinco estão feitos. No computador abre a lateral; no celular, o topo. */
function cartaoPrimeirosPassos(d: DadosHoje) {
  const total = d.primeiros_passos.length;
  const feitos = d.primeiros_passos.filter((p) => p.feito).length;
  if (feitos >= total) return nothing;
  return html`<urbi-card titulo=${`Primeiros passos · ${feitos} de ${total}`} icone="fa-solid fa-list-check">
    <urbi-stack>
      <urbi-barra-progresso valor=${String(feitos / total)} cor="sucesso" rotulo=${`${feitos} de ${total} passos feitos`}></urbi-barra-progresso>
      <urbi-lista separador .itens=${d.primeiros_passos} .render_item=${(p: PassoInicial) => html`<urbi-linha justificar="entre" alinhar="centro">
        <urbi-prosa papel=${p.feito ? 'dica' : nothing} expandir>${p.rotulo}</urbi-prosa>
        ${p.feito ? html`<urbi-badge cor="sucesso">Feito</urbi-badge>` : html`<urbi-botao variante="secundario" href=${urbiVerso.href(p.rota)}>Fazer</urbi-botao>`}
      </urbi-linha>`}></urbi-lista>
    </urbi-stack>
  </urbi-card>`;
}

/**
 * Enter cria a tarefa para hoje às 18h (depois disso, amanhã às 9h), no fuso da conta. O campo só esvazia se
 * ainda tiver o que foi enviado; com erro, o texto fica. Um envio por vez.
 */
function criarTarefa(atualizar: () => void) {
  // O texto foi digitado na conta que está na tela: em outra, ele não é gravado.
  if (contaMudou(atualizar)) return;
  return noGesto(async (g) => {
    const t = estado.tarefa;
    const titulo = t.texto.trim();
    if (!titulo || t.enviando || !g.vivo()) return;
    const agora = new Date();
    const fuso = fusoDaConta();
    const quando = quandoDaTarefa('hoje', agora, fuso);
    const amanha = passouDasDezoito(agora, fuso);
    t.enviando = true;
    t.erro = '';
    atualizar();
    try {
      const criada = await g.esperar(enviar('POST', '/atividades', { tipo: 'tarefa', titulo, quando: quando.toISOString() }));
      if (t.texto.trim() === titulo) t.texto = '';
      urbiVerso.notificar(`Tarefa criada para ${quandoCurto(quando, agora, fuso)}${amanha ? ' (hoje já passou das 18h)' : ''}.`, 'sucesso');
      // Quem mostra atividade (o Início, a agenda, a ficha) relê só os dados.
      anunciarAtividade(criada);
    } catch (e) {
      if (g.encerrado(e)) throw e;
      t.erro = mensagemDeErro(e);
    } finally {
      t.enviando = false;
      atualizar();
    }
  });
}

function cartaoAgenda(d: DadosHoje, atualizar: () => void) {
  const t = estado.tarefa;
  return html`<urbi-card titulo="Hoje na agenda" icone="fa-regular fa-calendar">
    <urbi-dropdown slot="acoes" flutuante>
      <urbi-botao slot="trigger" variante="fantasma" icone="fa-solid fa-ellipsis" ariaLabel="Mais" title="Mais"></urbi-botao>
      <div slot="menu">
        <urbi-dropdown-item icone="fa-solid fa-calendar-week" @urbi:dropdown-select=${() => mudarVisao('agenda', atualizar)}>Ver a agenda completa</urbi-dropdown-item>
        <urbi-dropdown-item icone="fa-solid fa-calendar-plus" @urbi:dropdown-select=${() => void novaVisita()}>Agendar visita</urbi-dropdown-item>
      </div>
    </urbi-dropdown>
    <urbi-stack>
      ${d.agenda_hoje.length
        ? html`<urbi-lista separador .itens=${d.agenda_hoje} .render_item=${(a: Compromisso) => html`<urbi-linha alinhar="inicio">
            <urbi-prosa papel="secundario">${hora(a.quando)}</urbi-prosa>
            <urbi-stack expandir>
              <urbi-prosa truncar title=${a.titulo}>${a.titulo}</urbi-prosa>
              ${a.contato_nome ? html`<urbi-prosa papel="dica" truncar>${a.contato_nome}</urbi-prosa>` : nothing}
            </urbi-stack>
          </urbi-linha>`}></urbi-lista>`
        : d.tem_atividade === false
          ? estadoTela('vazio', {
              icone: 'fa-solid fa-calendar-check',
              mensagem: 'Nada marcado para hoje',
              submensagem: 'Ligações, visitas e reuniões marcadas pela ficha de cada cliente aparecem aqui, com a hora.',
              exemplo: ['15h visita com João, Rua das Flores'],
            })
          : html`<urbi-prosa papel="dica">Nada marcado para hoje.</urbi-prosa>`}
      <urbi-input icone="fa-solid fa-plus" label="Nova tarefa para hoje" placeholder="Nova tarefa para hoje, e Enter"
        .valor=${live(t.texto)} erro=${t.erro}
        @urbi:input-change=${(e: CustomEvent) => (estado.tarefa.texto = String(e.detail.valor ?? ''))}
        @keydown=${(e: KeyboardEvent) => e.key === 'Enter' && !e.isComposing && !e.repeat && void criarTarefa(atualizar)}></urbi-input>
    </urbi-stack>
  </urbi-card>`;
}

function cartaoAgentes(atualizar: () => void) {
  const pv = estado.paraVoce;
  const frases = pv ? frasesDosAgentes(pv.fizeram_hoje) : [];
  return html`<urbi-card titulo="Seus agentes hoje" icone="fa-solid fa-robot">
    <urbi-stack>
      ${!pv
        ? faixaDeErro('Não foi possível carregar o que os agentes fizeram.', atualizar)
        : frases.length
          ? html`${frases.map((f) => html`<urbi-prosa papel="secundario">${f}</urbi-prosa>`)}
            ${pv.fizeram_hoje_total > pv.fizeram_hoje.length ? html`<urbi-prosa papel="dica">Contadas as ${pv.fizeram_hoje.length} mais recentes de ${pv.fizeram_hoje_total.toLocaleString('pt-BR')}.</urbi-prosa>` : nothing}`
          : html`<urbi-prosa papel="secundario">${estado.agentesDesligados ? 'Os agentes ainda estão desligados. Depois de ligados, o que fizerem sozinhos aparece aqui.' : 'Nada feito sozinho hoje.'}</urbi-prosa>`}
      <urbi-linha justificar="fim"><urbi-botao variante="texto" href=${urbiVerso.href('/para-voce')}>Ver e desfazer</urbi-botao></urbi-linha>
    </urbi-stack>
  </urbi-card>`;
}

/** Avisos do topo da coluna principal: IA fora, conta de teste e CRECI (nunca bloqueia, D-93). */
function avisos(d: DadosHoje | null, atualizar: () => void) {
  return html`${estado.ia === false ? estadoTela('ia_indisponivel') : nothing}
    ${d?.demo_disponivel
      ? html`<urbi-banner variante="info">
          Esta é uma conta de teste.
          <urbi-botao slot="acao" variante="secundario" ?carregando=${estado.gerandoDemo} @click=${() => gerarDemo(atualizar)}>Gerar dados de demonstração</urbi-botao>
        </urbi-banner>`
      : nothing}
    ${d?.sem_creci ? avisoCreci() : nothing}`;
}

const primeiroNomeDoCorretor = () => String(urbiVerso.usuario()?.nome ?? '').trim().split(/\s+/)[0] ?? '';

/** "Bom dia, Rafael. Hoje é quarta, 23 de dezembro: 4 decisões e 4 compromissos esperam você." */
function fraseDoDia(): string {
  const agora = new Date();
  const fuso = fusoDaConta();
  const nome = primeiroNomeDoCorretor();
  const com = (s: string) => (nome ? `${s}, ${nome}.` : `${s}.`);
  const d = telaDeHoje(estado.carga) === 'dados' && estado.carga.conta === contaDeTrabalho() ? estado.carga.dados : null;
  if (d && d.tem_cliente === false && d.primeiros_passos.some((p) => !p.feito)) return `${com('Boas-vindas')} Em cinco passos o seu escritório fica pronto.`;
  const h = Number(horaNoFuso(agora, fuso).slice(0, 2));
  const saudacao = com(h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite');
  const dia = agora.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: fuso }).replace('-feira', '');
  const hoje = `${saudacao} Hoje é ${dia}`;
  if (!d) return `${hoje}.`;
  const decisoes = estado.paraVoce?.decisoes.total ?? 0;
  const compromissos = d.agenda_hoje.length;
  const partes = [
    ...(decisoes ? [contagem(decisoes, 'decisão', 'decisões')] : []),
    ...(compromissos ? [contagem(compromissos, 'compromisso', 'compromissos')] : []),
  ];
  return partes.length ? `${hoje}: ${partes.join(' e ')} ${decisoes + compromissos === 1 ? 'espera' : 'esperam'} você.` : `${hoje}.`;
}

/** A Agenda de 14 dias (D-82), a aba Tarefas e agenda até a #455. */
function blocoAgenda() {
  return html`<urbi-stack>
    ${estado.ia === false ? estadoTela('ia_indisponivel') : nothing}
    <urbi-prosa papel="secao">Agenda dos próximos 14 dias</urbi-prosa>
    <pc-tela-agenda></pc-tela-agenda>
  </urbi-stack>`;
}

const hora = (q: string) => horaNoFuso(q, fusoDaConta());

/** O que as taxas têm de mostrar quando a conversão ainda não chegou (ou falhou). */
function corpoDaConversao(atualizar: () => void) {
  const c = estado.conversao;
  const certos = !!c.dados && c.dias === diasDoInicio() && c.conta === contaDeTrabalho() && !c.falha;
  if (certos) return null;
  if (c.falha) {
    return html`<urbi-banner variante="erro">
      Não foi possível carregar a conversão.
      <urbi-botao slot="acao" variante="secundario" @click=${() => void lerConversao(atualizar)}>Tentar de novo</urbi-botao>
    </urbi-banner>`;
  }
  return html`<urbi-loading mensagem="Carregando a conversão..."></urbi-loading>`;
}

/**
 * Início (I3, R4Inicio): o período, as quatro taxas, cada uma com a fração, e "Da visita à Página até a
 * venda". Toda taxa vem da rota com numerador, denominador e texto; a tela só mostra.
 */
function blocoConversao(atualizar: () => void) {
  const dias = diasDoInicio();
  const periodo = PERIODOS_INICIO.find((p) => p.id === String(dias))!;
  const espera = corpoDaConversao(atualizar);
  const c = estado.conversao.dados;
  return html`<urbi-stack>
    <urbi-prosa papel="dica">${periodo.texto}</urbi-prosa>
    <urbi-chips-atalho .opcoes=${PERIODOS_INICIO.map((p) => ({ id: p.id, rotulo: p.rotulo }))} ativo=${String(dias)}
      @urbi:chip-atalho:click=${(e: CustomEvent) => mudarPeriodo(String(e.detail.id), atualizar)}></urbi-chips-atalho>
    ${espera ?? html`${gradeDeTaxas(c!.taxas)}
      <urbi-card titulo="Da visita à Página até a venda">
        <urbi-stack>
          ${tabelaFunil(c!.funil)}
          <urbi-linha>
            <urbi-botao variante="texto" @click=${() => irParaComQuery(linkDaConversao(dias))}>${noCelular() ? 'Ver a conversão completa' : 'Ver a conversão por imóvel, origem e período'}</urbi-botao>
          </urbi-linha>
        </urbi-stack>
      </urbi-card>`}
  </urbi-stack>`;
}

/** Uma linha de dinheiro: o valor e, embaixo, a contagem ("2 vendas"); sem nenhum, a frase no lugar do número. */
function kpiDinheiro(rotulo: string, centavos: number | null | undefined, contagem: string, ausencia: string) {
  if (centavos === null || centavos === undefined) {
    return html`<urbi-card titulo=${rotulo}><urbi-prosa papel="dica">${ausencia}</urbi-prosa></urbi-card>`;
  }
  return html`<urbi-stack>
    <urbi-kpi rotulo=${rotulo} formato="texto" .valor=${reaisKpi(centavos)}></urbi-kpi>
    <urbi-prosa papel="dica">${contagem}</urbi-prosa>
  </urbi-stack>`;
}

const plural = (n: number, um: string, varios: string) => `${n.toLocaleString('pt-BR')} ${n === 1 ? um : varios}`;

/** O dinheiro do mês (I3): vendido, comissão fechada e prevista. Fica na aba Conversão. */
function painelDoDinheiro(d: DadosHoje | null) {
  const r = d?.resultados;
  return r && r.vendido_mes
    ? html`<urbi-grid min="140px" sem-expandir>
        ${kpiDinheiro('Vendido no mês', r.vendido_mes.valor_c, plural(r.vendido_mes.negocios, 'venda', 'vendas'), 'Nenhuma venda neste mês')}
        ${kpiDinheiro('Comissão fechada no mês', r.comissao_fechada_mes?.valor_c, plural(r.comissao_fechada_mes?.negocios ?? 0, 'negócio', 'negócios'), 'Nenhuma comissão fechada neste mês')}
        ${kpiDinheiro('Comissão prevista', r.comissao_prevista?.valor_c, `${plural(r.comissao_prevista?.negocios ?? 0, 'negócio aberto', 'negócios abertos')}, pela chance de cada etapa`, 'Nenhum negócio aberto com comissão')}
      </urbi-grid>`
    : html`<urbi-prosa papel="dica">Não foi possível calcular o dinheiro agora.</urbi-prosa>`;
}

/** A aba Conversão até a #455: o conteúdo que o Início mostrava, com o dinheiro do mês. */
function abaConversao(d: DadosHoje | null, atualizar: () => void) {
  const c = estado.conversao;
  if (!c.lendo && (c.conta !== contaDeTrabalho() || c.dias !== diasDoInicio())) {
    c.lendo = true;
    queueMicrotask(() => void lerConversao(atualizar));
  }
  return html`<urbi-stack>${blocoConversao(atualizar)}${painelDoDinheiro(d)}</urbi-stack>`;
}

/** A vigia ligada agora (uma só): a nova desliga a anterior, mesmo a que saiu do DOM sem aviso. */
let vigiaAtiva: VigiaCelular | null = null;

/**
 * Religa o desenho de Hoje quando a tela cruza o corte do celular: a estrutura (`urbi-hospedeiro` × `urbi-3-colunas`)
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

/** O cabeçalho do Início (cabecalho.ts): a saudação, o dia e o que espera você. */
export const cabecalhoHoje = (): Cabecalho => ({ titulo: 'Início', subtitulo: fraseDoDia() });

/** O conteúdo da aba ativa, com o `slot` dela. */
function conteudoDaAba(aba: string, atualizar: () => void) {
  const inteira = (conteudo: unknown) => html`<urbi-hospedeiro slot=${aba} expandir>${vigiaCelular(atualizar)}${conteudo}</urbi-hospedeiro>`;
  const tela = telaDeHoje(estado.carga);
  const d = tela === 'dados' ? estado.carga.dados : null;
  if (aba === 'agenda') return inteira(blocoAgenda());
  if (tela === 'carregando') return inteira(estadoTela('carregando'));
  // As duas fontes falharam: não há o que mostrar. Uma só: o que veio fica, com o aviso no lugar do que falta.
  // Sem acesso (403 ou 404) vale para a tela inteira, mesmo com as decisões de pé.
  const status = (estado.carga.falha as { status?: number } | null)?.status;
  if (!d && (aba === 'conversao' || !estado.paraVoce || status === 403 || status === 404)) return inteira(estadoDaFalha(estado.carga.falha, () => carregar(atualizar)));
  if (aba === 'conversao') return inteira(abaConversao(d, atualizar));
  const passos = d ? cartaoPrimeirosPassos(d) : nothing;
  return moldura(
    {
      menu: '/',
      slot: aba,
      forma: 'principal-lateral',
      lista: html`${vigiaCelular(atualizar)}<urbi-stack>${avisos(d, atualizar)}${tresNumeros(d, atualizar)}${cartaoParaVoce(d, atualizar)}</urbi-stack>`,
      destaque: passos === nothing ? undefined : passos,
      centro: html`<urbi-stack>${d ? cartaoAgenda(d, atualizar) : nothing}${cartaoAgentes(atualizar)}</urbi-stack>`,
      rotulos: { lista: 'Início', centro: 'Agenda' },
      painel: 'esquerda',
    },
    atualizar,
  );
}

/** Início na moldura, nas três abas. No celular, uma rolagem: números, Para você, agenda e agentes. */
export function renderHoje(atualizar: () => void) {
  trocarDeConta();
  if (precisaCarregar(estado.carga)) void carregar(atualizar);
  // Entrada na mesma conta mantém os dados na tela enquanto relê (sem piscar).
  const aba = abaInicio();
  return html`<urbi-abas formato-desktop="abas" .abas=${ABAS_TELA} ativa=${aba}
    @urbi:aba-selecionar=${(e: CustomEvent) => mudarVisao(String(e.detail?.id), atualizar)}>${conteudoDaAba(aba, atualizar)}</urbi-abas>`;
}
