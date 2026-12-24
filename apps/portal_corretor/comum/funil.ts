// Inteligência do Funil por regras (bloco 4, spec 10.4): temperatura com motivo, próxima abordagem
// pelo playbook e a fila do dia. Puro: as rotas juntam os sinais e gravam.
import { chegou, type NegocioNum } from './numeros';

export const TEMPERATURAS = ['frio', 'morno', 'quente'] as const;
export type Temperatura = (typeof TEMPERATURAS)[number];
/** Abas do Início (D-82): a fila do dia e a lista de 14 dias (a Conversão é só da tela). */
export const ABAS_INICIO = [
  { id: 'hoje', label: 'Hoje', icone: 'fa-solid fa-list-check' },
  { id: 'tarefas', label: 'Tarefas e agenda', icone: 'fa-solid fa-calendar-day' },
] as const;
/** Caminho antigo → aba do Início: `/agenda` virou a aba Tarefas e agenda. */
export const APELIDOS_INICIO: Record<string, string> = { '/agenda': 'tarefas' };
/** Destino das notificações de visita (manifesto e `notificar`): o nome antigo da aba, que o app leva a `?aba=tarefas`. */
export const ROTA_AGENDA = '?aba=agenda';
export const CANAIS_ABORDAGEM = ['whatsapp', 'ligacao', 'email', 'visita'] as const;

/**
 * Marcos do funil: as etapas que os números (11.2) e o playbook reconhecem, qualquer que seja o
 * nome que o corretor der. Etapa nova criada pelo corretor não tem marco.
 */
export const MARCOS = ['novo', 'atendimento', 'qualificado', 'visita', 'visitou', 'proposta', 'documentacao', 'contato', 'avaliacao', 'autorizacao', 'anunciado'] as const;

/** Marco das etapas da semente, pelo nome (para contas semeadas antes do marco existir). */
export const MARCO_PADRAO: Record<string, string> = {
  Novo: 'novo',
  'Em atendimento': 'atendimento',
  Qualificado: 'qualificado',
  'Visita agendada': 'visita',
  Visitou: 'visitou',
  // Funil enxuto (#281): a etapa única de visita conta como "visitou" nas taxas e nos números.
  Visita: 'visitou',
  Proposta: 'proposta',
  Documentação: 'documentacao',
  Contato: 'contato',
  Avaliação: 'avaliacao',
  'Autorização assinada': 'autorizacao',
  Anunciado: 'anunciado',
  'Proposta recebida': 'proposta',
};

/**
 * Estado único do lead (#281, Estado da Arte § 2): derivado do marco da etapa do negócio, nunca
 * gravado, para não divergir do quadro. `sem_negocio` é o contato sem negócio nenhum.
 */
export const ESTADOS_LEAD = ['novo', 'em_atendimento', 'visita', 'proposta', 'fechado', 'perdido', 'sem_negocio'] as const;
export type EstadoLead = (typeof ESTADOS_LEAD)[number];
export const ROTULO_ESTADO: Record<EstadoLead, string> = {
  novo: 'Novo',
  em_atendimento: 'Em atendimento',
  visita: 'Visita',
  proposta: 'Proposta',
  fechado: 'Fechado',
  perdido: 'Perdido',
  sem_negocio: 'Sem negócio',
};
/** Os estados que viram chip de filtro na Lista de Clientes (P04-Cliente-estados). */
export const ESTADOS_FILTRO: EstadoLead[] = ['novo', 'em_atendimento', 'visita', 'proposta', 'fechado', 'perdido'];

const ESTADO_DO_MARCO: Record<string, EstadoLead> = {
  novo: 'novo',
  atendimento: 'em_atendimento',
  qualificado: 'em_atendimento',
  visita: 'visita',
  visitou: 'visita',
  proposta: 'proposta',
  documentacao: 'proposta',
};

/** Estado da etapa: ganha → fechado, perdida → perdido; em andamento pelo marco, e sem marco conhecido, em atendimento. */
export function estadoDaEtapa(etapa: { tipo?: string | null; marco?: string | null; nome?: string | null } | null | undefined): EstadoLead {
  if (etapa?.tipo === 'ganha') return 'fechado';
  if (etapa?.tipo === 'perdida') return 'perdido';
  const marco = etapa?.marco ?? (etapa?.nome ? MARCO_PADRAO[etapa.nome] : null) ?? null;
  return (marco && ESTADO_DO_MARCO[marco]) || 'em_atendimento';
}

export interface NegocioDoEstado {
  etapa_id: number;
  etapa_desde?: unknown;
  ganho_em?: unknown;
  perdido_em?: unknown;
  criado_em?: unknown;
}

/**
 * Estado do lead a partir dos negócios dele (#281): vale o negócio em andamento mais recente (pela
 * entrada na etapa); sem nenhum em andamento, o encerrado mais recente; sem negócio, `sem_negocio`.
 * "Em andamento" é a etapa aberta; etapa que não está no mapa conta pelo ganho/perda gravado no negócio.
 */
export function estadoDoLead(negocios: NegocioDoEstado[], etapas: Map<number, { tipo?: string | null; marco?: string | null; nome?: string | null }>): EstadoLead {
  if (!negocios.length) return 'sem_negocio';
  const tipoDe = (n: NegocioDoEstado) => etapas.get(Number(n.etapa_id))?.tipo ?? (n.ganho_em ? 'ganha' : n.perdido_em ? 'perdida' : 'aberta');
  const quando = (...cols: unknown[]) => cols.map(iso).filter((d): d is string => !!d).sort().pop() ?? '';
  const maisRecente = (lista: NegocioDoEstado[], data: (n: NegocioDoEstado) => string) =>
    lista.reduce((a, b) => (data(b) > data(a) ? b : a));
  const abertos = negocios.filter((n) => tipoDe(n) === 'aberta');
  if (abertos.length) {
    const n = maisRecente(abertos, (x) => quando(x.etapa_desde, x.criado_em));
    return estadoDaEtapa(etapas.get(Number(n.etapa_id)) ?? { tipo: 'aberta' });
  }
  const n = maisRecente(negocios, (x) => quando(x.ganho_em, x.perdido_em, x.etapa_desde, x.criado_em));
  return estadoDaEtapa(etapas.get(Number(n.etapa_id)) ?? { tipo: tipoDe(n) });
}

export interface Abordagem {
  marco: string;
  temperatura: Temperatura;
  abordagem: string;
  canal_sugerido: (typeof CANAIS_ABORDAGEM)[number];
  prazo_horas: number;
}

const p = (marco: string, temperatura: Temperatura, abordagem: string, canal_sugerido: Abordagem['canal_sugerido'], prazo_horas: number): Abordagem => ({
  marco, temperatura, abordagem, canal_sugerido, prazo_horas,
});

/** Playbook semeado (10.4): o par (marco da etapa, temperatura) aponta a abordagem e o prazo. */
export const PLAYBOOK_PADRAO: Abordagem[] = [
  p('novo', 'quente', 'Responder agora e perguntar o que ele procura (bairro, quartos, faixa de preço)', 'whatsapp', 1),
  p('novo', 'morno', 'Apresentar-se e perguntar o que ele procura', 'whatsapp', 4),
  p('novo', 'frio', 'Mandar uma mensagem curta oferecendo ajuda e um imóvel em destaque', 'whatsapp', 24),
  p('atendimento', 'quente', 'Mandar 3 imóveis compatíveis e oferecer 2 horários de visita', 'whatsapp', 4),
  p('atendimento', 'morno', 'Mandar 3 imóveis compatíveis e perguntar qual chamou mais atenção', 'whatsapp', 24),
  p('atendimento', 'frio', 'Ligar para entender se a busca continua e o que mudou', 'ligacao', 72),
  p('qualificado', 'quente', 'Propor visita aos 2 imóveis que ele mais gostou', 'whatsapp', 4),
  p('qualificado', 'morno', 'Mandar uma seleção nova com o que ele pediu e perguntar a opinião', 'whatsapp', 48),
  p('qualificado', 'frio', 'Perguntar se o perfil de busca mudou e mandar uma novidade', 'whatsapp', 96),
  p('visita', 'quente', 'Confirmar a visita na véspera e mandar a localização', 'whatsapp', 24),
  p('visita', 'morno', 'Confirmar a visita e lembrar o horário', 'whatsapp', 24),
  p('visita', 'frio', 'Ligar para confirmar ou remarcar a visita', 'ligacao', 24),
  p('visitou', 'quente', 'Perguntar o que achou e conversar sobre proposta', 'ligacao', 12),
  p('visitou', 'morno', 'Pedir o retorno da visita e oferecer opções parecidas', 'whatsapp', 24),
  p('visitou', 'frio', 'Mandar 2 alternativas que resolvam o que ele não gostou', 'whatsapp', 72),
  p('proposta', 'quente', 'Acompanhar a resposta do proprietário e dar notícia ao cliente', 'ligacao', 12),
  p('proposta', 'morno', 'Dar notícia da proposta e alinhar a próxima rodada', 'whatsapp', 24),
  p('proposta', 'frio', 'Ligar para entender se a proposta continua de pé', 'ligacao', 48),
  p('documentacao', 'quente', 'Conferir a lista de documentos que falta e o prazo do banco', 'whatsapp', 24),
  p('documentacao', 'morno', 'Lembrar os documentos pendentes', 'whatsapp', 48),
  p('documentacao', 'frio', 'Ligar para destravar a documentação', 'ligacao', 48),
  p('contato', 'quente', 'Marcar a avaliação do imóvel', 'ligacao', 12),
  p('contato', 'morno', 'Explicar como você trabalha e propor a avaliação', 'whatsapp', 48),
  p('contato', 'frio', 'Mandar um caso de venda parecido e oferecer a avaliação', 'whatsapp', 96),
  p('avaliacao', 'quente', 'Apresentar o preço sugerido e a autorização para assinar', 'visita', 24),
  p('avaliacao', 'morno', 'Mandar a análise de preço com os comparáveis', 'whatsapp', 48),
  p('avaliacao', 'frio', 'Ligar para retomar a conversa sobre o preço', 'ligacao', 96),
  p('autorizacao', 'quente', 'Agendar as fotos e publicar o anúncio', 'whatsapp', 24),
  p('autorizacao', 'morno', 'Mandar o plano de divulgação', 'whatsapp', 48),
  p('autorizacao', 'frio', 'Ligar para alinhar a divulgação', 'ligacao', 72),
  p('anunciado', 'quente', 'Mandar ao proprietário o resumo da semana (visitas e retornos)', 'whatsapp', 72),
  p('anunciado', 'morno', 'Mandar ao proprietário o resumo da semana', 'whatsapp', 168),
  p('anunciado', 'frio', 'Conversar sobre ajuste de preço com os retornos das visitas', 'ligacao', 168),
];

export interface Sinais {
  agora: string;
  ultimo_contato_em: string | null;
  /** Visita pendente nos próximos 14 dias. */
  visita_marcada: boolean;
  /** Maior nota de retorno de visita nos últimos 14 dias (1–5). */
  nota_visita: number | null;
  /** Algum negócio aberto em etapa de proposta ou documentação. */
  em_proposta: boolean;
  /** Quando cada sinal forte surgiu: decide se ele é posterior à escolha do corretor. */
  proposta_desde?: string | null;
  visita_marcada_em?: string | null;
  nota_visita_em?: string | null;
  /** O último contato é o da criação do cadastro: nenhuma mensagem, tarefa feita ou retorno registrado depois. */
  sem_atividade?: boolean;
}

export const MOTIVO_SEM_CONVERSA = 'Novo, sem conversa registrada';

/** Tolerância entre `criado_em` e a data de último contato gravada na criação (segundos de diferença entre relógios). */
const TOLERANCIA_CRIACAO_MS = 5000;

/** Sem atividade: a data de último contato é a da criação do cadastro (qualquer registro posterior a move para frente). */
export function semAtividadeRegistrada(criadoEm: unknown, ultimoContatoEm: unknown): boolean {
  const c = iso(criadoEm);
  const u = iso(ultimoContatoEm);
  if (!c || !u) return false;
  return Math.abs(new Date(u).getTime() - new Date(c).getTime()) <= TOLERANCIA_CRIACAO_MS;
}

export interface Classificacao {
  temperatura: Temperatura;
  motivo: string;
  /** Sinal forte: vence a escolha manual do corretor feita antes dele (10.4). */
  forte: boolean;
  /** Quando o sinal forte surgiu (null se não é forte ou se a data não é conhecida). */
  forte_desde?: string | null;
}

/**
 * Instante em ISO, venha como `Date` (colunas `datahora` lidas pelo `req.dados`, banco-de-dados.md)
 * ou como texto. Comparar `Date` com texto dá sempre falso: toda comparação de instante passa aqui.
 */
export function iso(v: unknown): string | null {
  if (v === null || v === undefined || v === '') return null;
  const d = v instanceof Date ? v : new Date(String(v));
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

const dias = (de: string, ate: string) => (new Date(ate).getTime() - new Date(de).getTime()) / 86400e3;

/** Regras explícitas da temperatura, com o motivo em uma frase (10.4). */
export function classificar(s: Sinais): Classificacao {
  if (s.em_proposta) return { temperatura: 'quente', motivo: 'Tem negócio em proposta ou documentação', forte: true, forte_desde: s.proposta_desde ?? null };
  if (s.visita_marcada) return { temperatura: 'quente', motivo: 'Tem visita marcada', forte: true, forte_desde: s.visita_marcada_em ?? null };
  if (s.nota_visita !== null && s.nota_visita >= 4) return { temperatura: 'quente', motivo: `Gostou da visita (nota ${s.nota_visita})`, forte: true, forte_desde: s.nota_visita_em ?? null };
  if (!s.ultimo_contato_em) return { temperatura: 'frio', motivo: 'Nenhum contato registrado', forte: false };
  const parado = dias(s.ultimo_contato_em, s.agora);
  if (parado > 7) return { temperatura: 'frio', motivo: `Sem contato há ${Math.floor(parado)} dias`, forte: false };
  if (s.nota_visita !== null && s.nota_visita <= 2) return { temperatura: 'morno', motivo: `Não gostou da visita (nota ${s.nota_visita})`, forte: true, forte_desde: s.nota_visita_em ?? null };
  // A data de último contato é gravada na criação (filtro "parados há N dias"): sem nada registrado depois dela, não é conversa.
  if (s.sem_atividade) return { temperatura: 'morno', motivo: MOTIVO_SEM_CONVERSA, forte: false };
  return { temperatura: 'morno', motivo: parado < 1 ? 'Conversou hoje, sem visita marcada' : `Conversou há ${Math.ceil(parado)} dia(s), sem visita marcada`, forte: false };
}

/**
 * Decide se a regra troca a temperatura atual. A escolha do corretor vale até surgir um sinal forte
 * **depois** dela (evento, não estado: a visita marcada antes da escolha não a desfaz); sem escolha
 * manual, vale a regra.
 */
export function deveTrocar(atual: { temperatura: string | null; autor: string | null; em?: unknown }, nova: Classificacao): boolean {
  if (atual.temperatura === nova.temperatura) return false;
  if (atual.autor === 'corretor') {
    const sinal = iso(nova.forte_desde);
    const escolha = iso(atual.em);
    return nova.forte && !!sinal && (!escolha || sinal > escolha);
  }
  return true;
}

/** Quando a abordagem vira atrasada: a partir do mais recente entre a entrada na etapa, o último contato e o adiamento. */
export function venceEm(prazoHoras: number, referencias: (string | null | undefined)[]): string | null {
  const base = referencias.filter(Boolean).map((r) => new Date(r!).getTime()).filter((t) => !Number.isNaN(t));
  if (!base.length) return null;
  return new Date(Math.max(...base) + prazoHoras * 3600e3).toISOString();
}

export type TipoFila = 'quente_sem_resposta' | 'abordagem_vencida' | 'visita' | 'automacao' | 'proposta_recebida' | 'proximo_passo' | 'peca_aguardando' | 'prazo_autorizacao';

/**
 * Ordem da fila do dia (10.4, spec 11.1 P01): quentes sem resposta, abordagens vencidas, visitas de hoje
 * e amanhã, tarefas das regras prontas que venceram (#284), propostas recebidas, próximos passos vencidos, peças aprovadas esperando o agendamento e
 * autorizações de venda a vencer. As passagens do Negociador ficam fora da fila (vêm à parte em
 * `GET /inicio`); o Início as mostra na lista "Para você".
 */
export const ORDEM_FILA: TipoFila[] = ['quente_sem_resposta', 'abordagem_vencida', 'visita', 'automacao', 'proposta_recebida', 'proximo_passo', 'peca_aguardando', 'prazo_autorizacao'];

export function ordenarFila<T extends { tipo: TipoFila; quando: unknown }>(itens: T[]): T[] {
  return [...itens].sort((a, b) => ORDEM_FILA.indexOf(a.tipo) - ORDEM_FILA.indexOf(b.tipo) || (iso(a.quando) ?? '').localeCompare(iso(b.quando) ?? ''));
}

/** Canal sugerido pelo playbook → tipo da atividade ("Virar tarefa" na ficha). */
export const TIPO_DO_CANAL: Record<string, 'mensagem' | 'ligacao' | 'visita' | 'tarefa'> = {
  whatsapp: 'mensagem',
  mensagem: 'mensagem',
  ligacao: 'ligacao',
  visita: 'visita',
  email: 'tarefa',
};

/**
 * Corpo de POST /atividades a partir da próxima abordagem: o tipo pelo canal, `quando` pelo prazo
 * do playbook (o vencimento; se já passou, o prazo contado de agora), ligada ao contato e ao negócio.
 */
export function tarefaDaAbordagem(
  a: { abordagem: string; canal_sugerido: string; prazo_horas: number; vence_em: string | null; negocio_id: number },
  contatoId: number,
  agora = new Date(),
) {
  const vence = iso(a.vence_em);
  const quando = vence && vence > agora.toISOString() ? vence : new Date(agora.getTime() + Math.max(1, a.prazo_horas) * 3600e3).toISOString();
  return { tipo: TIPO_DO_CANAL[a.canal_sugerido] ?? 'tarefa', titulo: a.abordagem.slice(0, 200), quando, contato_id: contatoId, negocio_id: a.negocio_id };
}

export interface PassagemEtapa {
  de_etapa_id: number;
  para_etapa_id: number;
  /** Negócios que chegaram à etapa de origem (ou além). */
  chegaram: number;
  /** Desses, quantos chegaram à etapa seguinte (ou além). */
  passaram: number;
  /** `passaram / chegaram`, com 3 casas; `null` sem negócio na origem ou com etapa sem marco. */
  taxa: number | null;
}

/**
 * Taxa de passagem entre etapas abertas vizinhas do quadro (P03): dos negócios que chegaram a uma
 * etapa, quantos chegaram à seguinte. "Chegou" é o de Números (`chegou`): o marco mais avançado
 * alcançado, então quem recuou ou foi perdido depois conta até onde foi, e o ganho passou por todas.
 * Etapa criada pelo corretor, sem marco, não tem taxa.
 */
export function taxasDePassagem(
  etapas: { id: number; nome: string; tipo: string; marco?: string | null }[],
  negocios: NegocioNum[],
): PassagemEtapa[] {
  const abertas = etapas.filter((e) => e.tipo === 'aberta');
  const marco = (e: { nome: string; marco?: string | null }) => e.marco ?? MARCO_PADRAO[e.nome] ?? null;
  return abertas.slice(1).map((para, i) => {
    const de = abertas[i];
    const [ma, mb] = [marco(de), marco(para)];
    const chegaram = ma ? negocios.filter((n) => chegou(n, ma)).length : 0;
    const passaram = ma && mb ? negocios.filter((n) => chegou(n, ma) && chegou(n, mb)).length : 0;
    return { de_etapa_id: de.id, para_etapa_id: para.id, chegaram, passaram, taxa: ma && mb && chegaram ? Math.round((passaram / chegaram) * 1000) / 1000 : null };
  });
}

/**
 * O "último sinal" do cartão do Funil (P03): o item mais recente entre a linha do tempo do contato e o
 * último clique num envio ("Abriu a seleção 2x"). Puro: a rota do quadro junta as duas leituras.
 */
export function ultimoSinal(
  linha: { resumo?: string | null; ocorrido_em?: unknown } | null | undefined,
  envio: { imovel_titulo?: string | null; imovel_codigo?: string | null; descricao?: string | null; tipo?: string | null; cliques?: number | null; primeiro_clique_em?: unknown } | null | undefined,
): { texto: string; em: string | null } | null {
  const l = linha && linha.resumo ? { texto: String(linha.resumo).slice(0, 120), em: iso(linha.ocorrido_em) } : null;
  const cliques = Number(envio?.cliques ?? 0);
  const e =
    envio && cliques > 0
      ? { texto: `Abriu ${envio.imovel_titulo ?? envio.imovel_codigo ?? envio.descricao ?? (envio.tipo === 'selecao' ? 'a seleção' : 'o envio')}${cliques > 1 ? ` ${cliques}x` : ''}`.slice(0, 120), em: iso(envio.primeiro_clique_em) }
      : null;
  if (l && e) return (e.em ?? '') > (l.em ?? '') ? e : l;
  return l ?? e;
}
