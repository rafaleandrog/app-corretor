import { diaCivil, horaNoFuso, somarDias } from './fuso';

// Para você (I4, `specs/telas/rodada4/R4ParaVoce.html` e `R4DParaVoce.html`): as regras puras da tela,
// sem lit nem `urbiVerso`, para o teste conferir sem montar a app. Os dados vêm de `GET /para-voce` (B8,
// `docs/agentes.md` § Para você e fizeram hoje); a tela só mostra e chama as rotas de decidir e desfazer.

/** Um passo da trilha "Como chegou até você" (o `PassoTrilha` de `comum/envelope.ts`, como a rota o manda). */
export interface PassoTela {
  quem: string;
  texto: string;
  /** Quando aconteceu (ISO), só quando o app guardou a hora (R5-F1). */
  em?: string;
}

/** Um cartão de `decisoes.itens`. */
export interface DecisaoTela {
  id: number;
  agente: string;
  verbo: string;
  titulo: string;
  resumo: string | null;
  sugestao: { texto: string | null; valor_c: number | null; opcoes?: { quem: string; tipo_acao: string }[] };
  por_que_parou: string | null;
  trilha: PassoTela[];
  urgencia: string | null;
  prazo_ate: string | null;
  acoes: string[];
  refs: Record<string, unknown>;
}

/** Uma linha de `fizeram_hoje` (e o cartão de `GET /para-voce/:id` de uma ação que já não espera o corretor). */
export interface FeitaTela {
  id: number;
  agente: string;
  verbo: string;
  estado: string;
  titulo: string;
  resumo: string | null;
  feito_em: string | null;
  refs: Record<string, unknown>;
  desfazer: { tipo: 'desfazer' | 'revogar_link' | null; ate: string | null; texto?: string };
}

export interface DadosParaVoce {
  decisoes: { total: number; itens: DecisaoTela[] };
  fizeram_hoje: FeitaTela[];
  fizeram_hoje_total: number;
  /** Das feitas hoje, as que valem (o desfeito não conta), sem o teto de `fizeram_hoje`. */
  resolvidas_hoje?: number;
}

/** O nome de quem fez, nas etiquetas e nas "Leituras"; o app e a rotina são a "Rotina" (fluxo § 10). A trilha usa `ROTULO_PASSO`. */
export const ROTULO_AGENTE: Record<string, string> = {
  porteiro: 'Porteiro',
  mensageiro: 'Mensageiro',
  negociador: 'Negociador',
  app: 'Rotina',
  rotina: 'Rotina',
};

/** É um dos três agentes (etiqueta com o ícone de brilho, a cor de "feito por IA" que o tema não tem). */
export const ehAgente = (agente: string) => agente === 'porteiro' || agente === 'mensageiro' || agente === 'negociador';

/** O assunto do cartão ("decidir preço", "responder"): o verbo dito como o corretor fala. */
export const ASSUNTO_DO_VERBO: Record<string, string> = {
  responder: 'responder',
  qualificar: 'perguntar',
  cadastrar: 'cliente novo',
  atualizar: 'atualizar cadastro',
  agendar: 'combinar visita',
  lembrar: 'lembrete',
  avisar: 'aviso',
  enviar: 'enviar',
  pesquisar: 'pesquisar',
  avaliar: 'temperatura',
  resumir: 'resumo',
  registrar: 'registro',
  negociar: 'decidir preço',
  reativar: 'retomar',
  publicar: 'publicar',
  escalar: 'passou a você',
  ignorar: 'ignorar',
};

/** O verbo no passado, para "Os agentes fizeram hoje". */
export const VERBO_FEITO: Record<string, string> = {
  responder: 'respondeu',
  qualificar: 'perguntou',
  cadastrar: 'cadastrou',
  atualizar: 'atualizou',
  agendar: 'agendou',
  lembrar: 'lembrou',
  avisar: 'avisou',
  enviar: 'enviou',
  pesquisar: 'pesquisou',
  avaliar: 'avaliou',
  resumir: 'resumiu',
  registrar: 'registrou',
  negociar: 'negociou',
  reativar: 'retomou',
  publicar: 'publicou',
  escalar: 'passou a você',
  ignorar: 'ignorou',
};

/** Quem aparece na trilha. */
export const ROTULO_PASSO: Record<string, string> = {
  cliente: 'Cliente',
  app: 'App',
  regra: 'Regra do app',
  rotina: 'Rotina do app',
  porteiro: 'Porteiro',
  mensageiro: 'Mensageiro',
  negociador: 'Negociador',
  voce: 'Você',
};

/** Verbos que nunca se desfazem, mesmo que a rota mandasse um botão (a mensagem já saiu; § 8.2 do fluxo). */
const NUNCA_DESFAZ = new Set(['responder', 'negociar']);

/** Enquanto `POST /para-voce/:id/desfazer` recusa o `revogar_link` (409; etapa 2 do B8), a linha diz isto, sem botão. */
export const REVOGAR_LINK_EM_BREVE = 'Revogar link: ainda não disponível';

/**
 * O botão da linha de "fizeram hoje": "Desfazer" ou nenhum, com o texto no lugar ("feita às 14:02"). A rota
 * decide a janela; a tela ainda tira o botão de responder e negociar. "Revogar link" (em enviar) ainda não tem
 * botão: a rota de desfazer o recusa, e um botão que sempre falha não entra na tela.
 */
export function botaoDesfazer(f: Pick<FeitaTela, 'verbo' | 'desfazer'>, agora = Date.now()): { rotulo: 'Desfazer' | null; texto: string | null } {
  const d = f.desfazer;
  if (d?.tipo === 'revogar_link') return { rotulo: null, texto: REVOGAR_LINK_EM_BREVE };
  const vale = !!d?.tipo && !NUNCA_DESFAZ.has(f.verbo) && (d.ate === null || Date.parse(d.ate) > agora);
  if (!vale) return { rotulo: null, texto: d?.texto ?? null };
  return { rotulo: 'Desfazer', texto: null };
}

/** A pergunta do `urbi-modal` de confirmação do Desfazer (critério de aceite: Desfazer pede confirmação). */
export function confirmacaoDesfazer(f: Pick<FeitaTela, 'verbo' | 'titulo'>) {
  const oque = f.verbo === 'cadastrar' ? 'O cliente, o negócio e a tarefa vão para a lixeira.' : f.verbo === 'lembrar' ? 'O lembrete é cancelado.' : 'O que o agente fez é desfeito.';
  return { titulo: 'Desfazer', mensagem: `${f.titulo}. ${oque}`, rotuloConfirmar: 'Desfazer' };
}

export type AcaoPrincipal =
  | { tipo: 'enviar'; rotulo: string }
  | { tipo: 'negociacao'; rotulo: string; negociacao_id: number }
  | { tipo: 'ficha'; rotulo: string; contato_id: number }
  | null;

const idPositivo = (v: unknown): number | null => {
  const n = Number(v);
  return Number.isInteger(n) && n > 0 ? n : null;
};

/**
 * A ação pronta do cartão, o botão principal (R4: "Responder", "Enviar R$ 955 mil"):
 * - texto pronto do Mensageiro (`ver_e_enviar` em `acoes`) → "Responder", que abre o texto para ver, mudar e enviar;
 * - movimento do Negociador → "Abrir a negociação": a contraproposta ainda não sai por Para você (a rota de
 *   decidir responde 409 `SEM_SUGESTAO`; `docs/agentes.md`), o corretor responde pela negociação;
 * - pedido de visita → "Combinar a visita", na ficha do cliente;
 * - o resto, com cliente → "Abrir o cliente".
 */
export function acaoPrincipal(d: Pick<DecisaoTela, 'agente' | 'verbo' | 'acoes' | 'refs'>): AcaoPrincipal {
  if (d.acoes.includes('ver_e_enviar')) return { tipo: 'enviar', rotulo: d.verbo === 'qualificar' ? 'Perguntar' : d.verbo === 'reativar' ? 'Retomar' : 'Responder' };
  const negociacao = idPositivo(d.refs?.negociacao_id);
  if (negociacao && (d.agente === 'negociador' || d.verbo === 'negociar')) return { tipo: 'negociacao', rotulo: 'Abrir a negociação', negociacao_id: negociacao };
  const contato = idPositivo(d.refs?.contato_id);
  if (contato) return { tipo: 'ficha', rotulo: d.verbo === 'agendar' ? 'Combinar a visita' : 'Abrir o cliente', contato_id: contato };
  if (negociacao) return { tipo: 'negociacao', rotulo: 'Abrir a negociação', negociacao_id: negociacao };
  return null;
}

/** O cartão de `GET /para-voce/:id` é de decisão (espera o corretor: traz `acoes`) ou de feita (traz `desfazer`). */
export const ehDecisao = (x: DecisaoTela | FeitaTela): x is DecisaoTela => Array.isArray((x as DecisaoTela).acoes);

/** O `?item=` do endereço (a notificação de entrada abre `para-voce?item=<id>`): um id positivo, ou nulo. */
export function itemPedido(valor: string | null): number | null {
  const n = Number(valor);
  return valor && Number.isInteger(n) && n > 0 ? n : null;
}

/** A contagem com o substantivo certo ("1 decisão", "2 decisões"). */
export const contagem = (n: number, um: string, varios: string) => `${n.toLocaleString('pt-BR')} ${n === 1 ? um : varios}`;

// ---------- Rodada 5 (R5-12): o cabeçalho e as horas ----------

/** A frase de estado do cabeçalho: o que espera a decisão e o que os agentes resolveram (o desfeito não conta). */
export function fraseDeEstado(esperam: number, resolvidas: number): string {
  const n = (x: number) => x.toLocaleString('pt-BR');
  const decisoes = esperam > 0 ? `${n(esperam)} ${esperam === 1 ? 'espera' : 'esperam'} sua decisão.` : 'Nada espera sua decisão agora.';
  return resolvidas > 0 ? `${decisoes} Os agentes resolveram ${n(resolvidas)} ${resolvidas === 1 ? 'sozinho' : 'sozinhos'} hoje.` : decisoes;
}

/** As que os agentes resolveram hoje, pela contagem do servidor; sem ela, a conta possível com as que vieram. */
export const resolvidasHoje = (d: Pick<DadosParaVoce, 'fizeram_hoje' | 'fizeram_hoje_total' | 'resolvidas_hoje'>): number =>
  d.resolvidas_hoje ?? (d.fizeram_hoje_total ?? d.fizeram_hoje.length) - d.fizeram_hoje.filter((f) => f.estado === 'desfeita').length;

/** O estado do item lido à parte (`?item=`): só diz que já não espera você o que já teve desfecho. */
export function fraseDoLidoAParte(estado: string): string {
  if (estado === 'a_classificar') return 'Ainda está sendo lida';
  if (estado === 'a_planejar') return 'Ainda está sendo preparada';
  if (estado === 'falhou') return 'Não foi concluída';
  return 'Já não espera você';
}

/** Na linha, no cartão e no feito de Para você; valor que o app não conhece também é a "Rotina". */
export const quemFez = (agente: string): string => ROTULO_AGENTE[agente] ?? 'Rotina';

/** "hoje, 08:41", "amanhã, 09:00", "ontem, 18:00" ou "23/12, 08:41", no fuso da conta. */
export function quandoComDia(iso: string, fuso?: string, agora = Date.now()): string {
  const dia = diaCivil(iso, fuso);
  const hoje = diaCivil(agora, fuso);
  const nome = dia === hoje ? 'hoje' : dia === somarDias(hoje, 1) ? 'amanhã' : dia === somarDias(hoje, -1) ? 'ontem' : `${dia.slice(8, 10)}/${dia.slice(5, 7)}`;
  return `${nome}, ${horaNoFuso(iso, fuso)}`;
}

/** A hora de um passo ou de um feito: só a hora quando é de hoje; sem data guardada, nada (nunca inventada). */
export function horaDoRegistro(iso: string | null | undefined, fuso?: string, agora = Date.now()): string {
  if (!iso || Number.isNaN(Date.parse(iso))) return '';
  return diaCivil(iso, fuso) === diaCivil(agora, fuso) ? horaNoFuso(iso, fuso) : quandoComDia(iso, fuso, agora);
}
