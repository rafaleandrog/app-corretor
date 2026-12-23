// Envelope de entrada e registro das ações (B8, arco #360; `specs/fluxo_de_negocio.md` §§ 4, 5, 8 e 9.6).
// Toda entrada (formulário, portal, reação, clique, rotina) vira uma linha em `acoes_agente`, com um verbo
// (`tipo_acao`) que diz o que deve ser feito. Neste bloco não há agente: quem classifica é a regra por
// código (`classificarPorRegra`) e quem age é o app. Puro (sem banco nem `urbiVerso`): o backend, os testes e
// as telas (I3, I4) leem daqui as listas fechadas, o JSON Schema da classificação, a trilha e as janelas do
// Desfazer. O texto original da entrada nunca entra no envelope: só o ponteiro (`entrada_ref`).

import { iso } from './funil';

export const VERSAO_ENVELOPE = 1;

/** § 4.3: o que a pessoa quer. */
export const INTENCOES = [
  'interesse_imovel', 'pedir_informacao', 'pedir_visita', 'remarcar_visita', 'falar_preco', 'fazer_oferta', 'aceitar_condicao',
  'objecao', 'financiamento', 'documentacao', 'quer_vender_imovel', 'reclamacao', 'desistir', 'pedir_pessoa', 'social', 'spam', 'outra',
] as const;
/** § 5.1: os verbos. */
export const TIPOS_ACAO = [
  'responder', 'qualificar', 'cadastrar', 'atualizar', 'agendar', 'lembrar', 'avisar', 'enviar', 'pesquisar', 'avaliar', 'resumir',
  'registrar', 'negociar', 'reativar', 'publicar', 'escalar', 'ignorar',
] as const;
export const URGENCIAS = ['agora', 'hoje', 'esta_semana', 'sem_pressa'] as const;
export const SENSIBILIDADES = ['preco', 'desconto', 'comissao', 'dado_pessoal', 'juridico', 'documental', 'financiamento', 'agressividade'] as const;
export const DESTINOS = ['mensageiro', 'negociador', 'humano', 'nenhum'] as const;
export const CERTEZAS = ['alta', 'media', 'baixa'] as const;
/** § 4.3: onde a entrada chegou. `whatsapp` e `instagram_dm` esperam a plataforma. */
export const CANAIS = [
  'pagina', 'ficha_imovel', 'formulario', 'atendente_site', 'portal_cliente', 'selecao', 'link_rastreado', 'app', 'mcp', 'rotina',
  'importacao', 'whatsapp', 'instagram_dm',
] as const;
/** § 8.3: o ciclo de vida da ação. */
export const ESTADOS = ['a_classificar', 'a_planejar', 'proposta', 'executada', 'escalada', 'recusada', 'desfeita', 'falhou'] as const;
/** Quem propôs ou fez. Neste bloco só `rotina` e `app`; os agentes entram em B11. */
export const AGENTES = ['porteiro', 'mensageiro', 'negociador', 'rotina', 'app'] as const;
/** `classificado_por.nivel`: o Porteiro (B11), a regra por código (§ 9.6) ou a rotina (§ 7). */
export const NIVEIS_CLASSIFICACAO = ['porteiro', 'regra', 'rotina'] as const;
export const PAPEIS_REMETENTE = ['visitante', 'cliente', 'proprietario', 'corretor', 'negociador', 'rotina', 'meu_agente'] as const;
/** O que o corretor decide num cartão de "Para você". */
export const DECISOES = ['enviar', 'assumir', 'descartar'] as const;

export type Intencao = (typeof INTENCOES)[number];
export type TipoAcao = (typeof TIPOS_ACAO)[number];
export type Urgencia = (typeof URGENCIAS)[number];
export type Sensibilidade = (typeof SENSIBILIDADES)[number];
export type Destino = (typeof DESTINOS)[number];
export type Certeza = (typeof CERTEZAS)[number];
export type Canal = (typeof CANAIS)[number];
export type Estado = (typeof ESTADOS)[number];
export type Agente = (typeof AGENTES)[number];
export type Decisao = (typeof DECISOES)[number];

/** § 4.4: o JSON Schema que o Porteiro devolve (B11 confere a resposta na rota que a recebe). */
export const SCHEMA_CLASSIFICACAO = {
  type: 'object',
  additionalProperties: false,
  required: ['intencao', 'tipo_acao', 'urgencia', 'sensibilidade', 'destino', 'certeza', 'resumo'],
  properties: {
    intencao: { enum: [...INTENCOES] },
    tipo_acao: { enum: [...TIPOS_ACAO] },
    urgencia: { enum: [...URGENCIAS] },
    sensibilidade: { type: 'array', uniqueItems: true, items: { enum: [...SENSIBILIDADES] } },
    destino: { enum: [...DESTINOS] },
    certeza: { enum: [...CERTEZAS] },
    resumo: { type: 'string', maxLength: 280 },
  },
} as const;

export interface Classificacao {
  intencao: Intencao;
  tipo_acao: TipoAcao;
  urgencia: Urgencia;
  sensibilidade: Sensibilidade[];
  destino: Destino;
  certeza: Certeza;
  resumo: string;
}

const em = <T extends readonly string[]>(lista: T, v: unknown): v is T[number] => typeof v === 'string' && (lista as readonly string[]).includes(v);

/** Confere uma classificação contra `SCHEMA_CLASSIFICACAO` (sem dependência): fora dele, a rota recusa (§ 5.3). */
export function validarClassificacao(v: unknown): { ok: true; dados: Classificacao } | { ok: false; erros: string[] } {
  const erros: string[] = [];
  if (!v || typeof v !== 'object' || Array.isArray(v)) return { ok: false, erros: ['A classificação é um objeto.'] };
  const o = v as Record<string, unknown>;
  const props = SCHEMA_CLASSIFICACAO.properties;
  for (const k of Object.keys(o)) if (!(k in props)) erros.push(`Campo a mais: ${k}.`);
  for (const k of SCHEMA_CLASSIFICACAO.required) if (!(k in o)) erros.push(`Falta o campo ${k}.`);
  if ('intencao' in o && !em(INTENCOES, o.intencao)) erros.push('intencao fora da lista.');
  if ('tipo_acao' in o && !em(TIPOS_ACAO, o.tipo_acao)) erros.push('tipo_acao fora da lista.');
  if ('urgencia' in o && !em(URGENCIAS, o.urgencia)) erros.push('urgencia fora da lista.');
  if ('destino' in o && !em(DESTINOS, o.destino)) erros.push('destino fora da lista.');
  if ('certeza' in o && !em(CERTEZAS, o.certeza)) erros.push('certeza fora da lista.');
  if ('sensibilidade' in o) {
    const s = o.sensibilidade;
    if (!Array.isArray(s) || s.some((x) => !em(SENSIBILIDADES, x)) || new Set(s).size !== s.length) erros.push('sensibilidade é uma lista sem repetição, dos valores da lista.');
  }
  if ('resumo' in o && (typeof o.resumo !== 'string' || o.resumo.length > 280)) erros.push('resumo é texto de até 280 caracteres.');
  return erros.length ? { ok: false, erros } : { ok: true, dados: o as unknown as Classificacao };
}

// ---------- § 5.2: o que nunca sai sozinho ----------

/** Com estas sensibilidades nada é executado sozinho: vira decisão em "Para você" (§ 5.2, regra 1). */
export const SENSIBILIDADES_QUE_PARAM: readonly Sensibilidade[] = ['preco', 'desconto', 'comissao', 'juridico', 'documental', 'agressividade'];
/** Verbos que falam com o cliente: neste bloco nenhum sai sozinho (§ 5.3, certeza média; B8, critério). */
export const VERBOS_COM_O_CLIENTE: readonly TipoAcao[] = ['responder', 'enviar', 'reativar', 'agendar', 'negociar', 'qualificar'];
/** Verbos que o app faz sozinho, sem escolha a fazer (§ 5.1, "Automático, sem agente"). */
export const VERBOS_AUTOMATICOS: readonly TipoAcao[] = ['lembrar', 'avisar', 'registrar', 'cadastrar', 'avaliar', 'ignorar'];

/**
 * O estado em que o envelope nasce, pela regra fixa do app: verbo automático sem sensibilidade que para é
 * `executada`; o resto espera o corretor (`escalada`), salvo o que já vem como sugestão (`proposta`).
 * Nada que fale com o cliente sai sozinho neste bloco, e sensibilidade que para nunca é executada.
 */
export function estadoInicial(c: Pick<Classificacao, 'tipo_acao' | 'sensibilidade'>, sugerida = false): Estado {
  const para = c.sensibilidade.some((s) => SENSIBILIDADES_QUE_PARAM.includes(s));
  if (!para && VERBOS_AUTOMATICOS.includes(c.tipo_acao)) return 'executada';
  return sugerida && !para ? 'proposta' : 'escalada';
}

/** Por que o cartão parou em "Para você", em frase (§ 8.1). */
export function porQueParou(c: Pick<Classificacao, 'tipo_acao' | 'sensibilidade'>): string | null {
  const s = c.sensibilidade.find((x) => SENSIBILIDADES_QUE_PARAM.includes(x));
  if (s === 'preco' || s === 'desconto' || s === 'comissao') return 'Fala de preço: quem decide é você.';
  if (s === 'juridico' || s === 'documental') return 'Assunto jurídico ou de documento: sempre com você.';
  if (s === 'agressividade') return 'Mensagem em tom agressivo: sempre com você.';
  if (c.tipo_acao === 'agendar') return 'Visita pedida pelo cliente: só você confirma o horário.';
  if (VERBOS_COM_O_CLIENTE.includes(c.tipo_acao)) return 'Resposta ao cliente: nada sai sem você.';
  return null;
}

// ---------- § 9.6: a regra por código ----------

/** A entrada como o app a vê, sem o texto: o texto só entra para a lista `falaDePreco`, avaliada antes. */
export type EntradaRegra =
  | { evento: 'lead_recebido'; contato_novo: boolean; tarefa: boolean; assunto?: 'comprar' | 'vender'; captacao_aberta?: boolean }
  | { evento: 'acao_cliente_recebida'; tipo: 'mensagem'; fala_de_preco: boolean; negociador_ligado?: boolean }
  | { evento: 'acao_cliente_recebida'; tipo: 'remarcar' | 'tarefa_feita' | 'proposta_nova' | 'proposta_aceite' }
  | { evento: 'reacao_recebida'; reacao: string }
  | { evento: 'link_clicado' }
  | { evento: 'lembrete_visita' }
  | { evento: 'negocio_ganho' }
  | { evento: 'rotina'; regra: 'sem_resposta' | 'proposta_vencendo' | 'autorizacao_vencendo' | 'temperatura' };

export interface ClassificacaoPorRegra extends Omit<Classificacao, 'certeza'> {
  /** A regra não declara certeza: quem declara é o Porteiro (§ 5.3). */
  certeza: null;
  /** O app já tem a ação pronta para o corretor só aprovar (ex.: "agendar" sugerido). */
  sugerida: boolean;
}

const c = (
  intencao: Intencao, tipo_acao: TipoAcao, urgencia: Urgencia, destino: Destino, resumo: string, sensibilidade: Sensibilidade[] = [], sugerida = false,
): ClassificacaoPorRegra => ({ intencao, tipo_acao, urgencia, sensibilidade, destino, certeza: null, resumo, sugerida });

/**
 * Tipo do evento → verbo (§ 9.6, § 7). `lead_recebido` → `cadastrar` (contato novo) ou `lembrar` (pedido de
 * quem já existe), com `quer_vender_imovel` quando o formulário diz "vender" (#369); reação `quero_visitar` → `agendar` sugerido; fala de preço pela lista `falaDePreco` →
 * `negociar` (pelo motor de hoje, se ligado). O resumo é do app, sem o texto do cliente e sem valor do mandato.
 * O que a regra não sabe classificar fica com o corretor (`escalar`).
 */
export function classificarPorRegra(e: EntradaRegra): ClassificacaoPorRegra {
  switch (e.evento) {
    case 'lead_recebido':
      // "Quero vender" no formulário (#369, B9): a captação, com a intenção `quer_vender_imovel`.
      if (e.assunto === 'vender') {
        if (e.contato_novo) {
          const resumo = e.captacao_aberta === false ? 'o app cadastrou o proprietário; a captação não foi aberta (funil sem etapa ligada).' : 'o app cadastrou o proprietário e abriu a captação.';
          return c('quer_vender_imovel', 'cadastrar', 'agora', 'humano', `Quer vender um imóvel pela página: ${resumo}`);
        }
        return e.tarefa
          ? c('quer_vender_imovel', 'lembrar', 'agora', 'humano', 'Quem já é seu cliente quer vender um imóvel: lembrete para responder.')
          : c('quer_vender_imovel', 'registrar', 'agora', 'humano', 'Quem já é seu cliente quer vender um imóvel, na linha do tempo.');
      }
      if (e.contato_novo) return c('interesse_imovel', 'cadastrar', 'agora', 'humano', 'Pediu contato pela página: o app cadastrou o cliente.');
      return e.tarefa
        ? c('interesse_imovel', 'lembrar', 'agora', 'humano', 'Novo pedido de quem já é seu cliente: lembrete para responder.')
        : c('interesse_imovel', 'registrar', 'agora', 'humano', 'Novo pedido de quem já é seu cliente, na linha do tempo.');
    case 'acao_cliente_recebida':
      if (e.tipo === 'mensagem') {
        return e.fala_de_preco
          ? c('falar_preco', 'negociar', 'hoje', e.negociador_ligado ? 'negociador' : 'humano', 'Mensagem pelo portal falando de preço.', ['preco'])
          : c('pedir_informacao', 'responder', 'hoje', 'humano', 'Mensagem pelo portal esperando resposta.');
      }
      if (e.tipo === 'remarcar') return c('remarcar_visita', 'agendar', 'hoje', 'humano', 'Pediu para remarcar a visita.');
      if (e.tipo === 'tarefa_feita') return c('outra', 'registrar', 'sem_pressa', 'nenhum', 'Marcou uma pendência como feita no portal.');
      if (e.tipo === 'proposta_nova') return c('fazer_oferta', 'negociar', 'hoje', 'negociador', 'Fez uma oferta pelo portal.', ['preco']);
      return c('aceitar_condicao', 'negociar', 'agora', 'negociador', 'Aceitou uma condição pelo portal.', ['preco']);
    case 'reacao_recebida':
      if (e.reacao === 'quero_visitar') return c('pedir_visita', 'agendar', 'hoje', 'humano', 'Quer visitar um imóvel da seleção.', [], true);
      if (e.reacao === 'conversar_preco') return c('falar_preco', 'negociar', 'hoje', 'negociador', 'Quer conversar sobre o preço de um imóvel da seleção.', ['preco']);
      return c('interesse_imovel', 'registrar', 'sem_pressa', 'nenhum', 'Reagiu a um imóvel da seleção.');
    case 'link_clicado':
      return c('interesse_imovel', 'registrar', 'sem_pressa', 'nenhum', 'Abriu o link que você mandou.');
    case 'lembrete_visita':
      return c('outra', 'lembrar', 'hoje', 'nenhum', 'Lembrete de visita enviado a você.');
    case 'negocio_ganho':
      return c('outra', 'lembrar', 'sem_pressa', 'nenhum', 'Negócio ganho: lembrete para pedir indicação e depoimento.');
    case 'rotina':
      if (e.regra === 'sem_resposta') return c('outra', 'lembrar', 'hoje', 'nenhum', 'Cliente sem resposta: lembrete para retomar.');
      // Lembrete ao corretor: não fala de preço com ninguém, então não leva a sensibilidade que para (§ 5.2).
      if (e.regra === 'proposta_vencendo') return c('outra', 'lembrar', 'hoje', 'nenhum', 'Proposta perto de vencer: lembrete para você.');
      if (e.regra === 'autorizacao_vencendo') return c('outra', 'avisar', 'esta_semana', 'nenhum', 'Autorização de venda vencendo: aviso para você.');
      return c('outra', 'avaliar', 'sem_pressa', 'nenhum', 'Cliente esfriou depois de 7 dias sem contato.');
  }
}

// ---------- Prazo, chave e trilha ----------

const HORA = 3600e3;

/** `prazo_ate` a partir da urgência (§ 4.2): agora 1 h, hoje 8 h, esta semana 5 dias, sem pressa sem prazo. */
export function prazoDaUrgencia(urgencia: Urgencia, recebido: Date): string | null {
  const h = urgencia === 'agora' ? 1 : urgencia === 'hoje' ? 8 : urgencia === 'esta_semana' ? 120 : null;
  return h === null ? null : new Date(recebido.getTime() + h * HORA).toISOString();
}

/** Chave de idempotência (§ 4.2): `evento + id`, ou `rotina + regra + alvo + dia`. Cabe em 200 caracteres. */
export const chaveDoEvento = (evento: string, id: string | number) => `${evento}:${id}`.slice(0, 200);
export const chaveDaRotina = (regra: string, alvo: string, dia: string) => `rotina:${regra}:${alvo}:${dia}`.slice(0, 200);

const ORDEM_URGENCIA: Record<string, number> = { agora: 0, hoje: 1, esta_semana: 2, sem_pressa: 3 };

/** Ordem de "Para você" (§ 8.1): urgência, depois prazo (sem prazo por último), depois a mais antiga. */
export function ordenarDecisoes<T extends { urgencia?: string | null; prazo_ate?: string | null; recebido_em?: string | null; id: number }>(itens: T[]): T[] {
  return [...itens].sort(
    (a, b) =>
      (ORDEM_URGENCIA[a.urgencia ?? 'sem_pressa'] ?? 3) - (ORDEM_URGENCIA[b.urgencia ?? 'sem_pressa'] ?? 3) ||
      (a.prazo_ate ?? '9999').localeCompare(b.prazo_ate ?? '9999') ||
      (a.recebido_em ?? '').localeCompare(b.recebido_em ?? '') ||
      a.id - b.id,
  );
}

const ROTULO_CANAL: Record<string, string> = {
  pagina: 'página', ficha_imovel: 'ficha do imóvel', formulario: 'formulário', atendente_site: 'Atendente do site', portal_cliente: 'portal',
  selecao: 'seleção', link_rastreado: 'link', app: 'app', mcp: 'Meu agente', rotina: 'rotina', importacao: 'importação',
  whatsapp: 'WhatsApp', instagram_dm: 'Instagram',
};
const FEITO: Partial<Record<TipoAcao, string>> = {
  cadastrar: 'cadastrou na hora, sem agente', lembrar: 'criou o lembrete, sem agente', avisar: 'avisou você, sem agente',
  registrar: 'registrou na linha do tempo, sem agente', avaliar: 'atualizou a temperatura, sem agente',
};

export interface PassoTrilha {
  quem: 'cliente' | 'app' | 'regra' | 'rotina' | 'porteiro' | 'mensageiro' | 'negociador' | 'voce';
  texto: string;
  /** Quando aconteceu (ISO), só quando o envelope guarda a hora. */
  em?: string;
}

/**
 * A trilha do cartão (§ 8.1): "Fernanda (formulário) → app cadastrou na hora, sem agente → classificado por
 * regra → você". `nome` é o do cadastro (lido na hora da tela, nunca guardado no envelope).
 */
export function trilha(
  a: {
    canal?: string | null; tipo_acao: string; estado: string; certeza?: string | null; agente?: string | null;
    recebido_em?: string | Date | null; criado_em?: string | Date | null; feito_em?: string | Date | null;
    classificado_por?: { nivel?: string; tipo_acao?: string | null; certeza?: string | null; discordancia?: string | null; fora_do_ar?: string | null; sem_lembrete?: string | null; limite_dia?: string | null } | null;
  },
  nome: string | null,
): PassoTrilha[] {
  const passos: PassoTrilha[] = [];
  const cp = a.classificado_por ?? null;
  const nivel = cp?.nivel;
  const canal = ROTULO_CANAL[a.canal ?? ''] ?? null;
  const doAgente = a.agente === 'porteiro' || a.agente === 'mensageiro' || a.agente === 'negociador';
  // `em` (R5-F1) só com um horário que o envelope guarda: a chegada (`recebido_em`), o registro (`criado_em`,
  // quando a regra classificou na hora e a entrada veio direto a você) e o fim do que foi executado (`feito_em`).
  // A leitura dos agentes não grava a própria hora: o passo sai sem `em`, nunca com um horário aproximado.
  const naChegada = (nivel === 'regra' || nivel === 'rotina') && !doAgente && !cp?.fora_do_ar && !cp?.sem_lembrete && !cp?.limite_dia;
  const registrado = naChegada ? a.criado_em : null;
  const passo = (quem: PassoTrilha['quem'], texto: string, em?: string | Date | null) => {
    const hora = iso(em);
    passos.push(hora ? { quem, texto, em: hora } : { quem, texto });
  };
  if (nivel === 'rotina') passo('rotina', 'rotina do app', a.recebido_em);
  else passo('cliente', `${nome || 'Cliente'}${canal ? ` (${canal})` : ''}`, a.recebido_em);
  const feito = FEITO[a.tipo_acao as TipoAcao];
  if (!doAgente && feito && a.estado !== 'escalada' && a.estado !== 'proposta') passo('app', feito, a.feito_em);
  if (nivel === 'regra') passo('regra', 'classificado por regra', registrado);
  // B11: os passos dos agentes, no mesmo formato (§ 8.1): "Porteiro classificou responder · certeza alta".
  if (nivel === 'porteiro') {
    const certeza = cp?.certeza ?? a.certeza;
    passos.push({ quem: 'porteiro', texto: `classificou ${cp?.tipo_acao ?? a.tipo_acao}${certeza ? ` · certeza ${ROTULO_CERTEZA[certeza] ?? certeza}` : ''}` });
  }
  if (cp?.discordancia) passos.push({ quem: 'mensageiro', texto: `discordou: era ${cp.discordancia}` });
  if (a.agente === 'mensageiro') passo('mensageiro', FEITO_MENSAGEIRO(a.tipo_acao, a.estado === 'executada'), a.feito_em);
  if (a.agente === 'negociador') passos.push({ quem: 'negociador', texto: 'preparou um movimento' });
  // B12 (§ 9.6): o agente da vez não respondeu a tempo, ou bateu o limite do dia: a regra trouxe a você.
  if (nivel !== 'regra' && (cp?.fora_do_ar || cp?.limite_dia)) passos.push({ quem: 'regra', texto: 'classificado por regra' });
  if (a.estado === 'escalada' || a.estado === 'proposta') passo('voce', 'você', registrado);
  return passos;
}

const ROTULO_CERTEZA: Record<string, string> = { alta: 'alta', media: 'média', baixa: 'baixa' };
/** O passo do Mensageiro na trilha: o que ele fez sozinho (delegado) ou o que preparou para o corretor. */
function FEITO_MENSAGEIRO(verbo: string, feito: boolean): string {
  if (verbo === 'responder') return feito ? 'respondeu ao cliente' : 'preparou a resposta';
  if (verbo === 'qualificar') return feito ? 'perguntou ao cliente' : 'preparou a pergunta';
  if (verbo === 'reativar') return feito ? 'retomou o cliente' : 'preparou a retomada';
  if (verbo === 'negociar') return 'passou ao Negociador';
  return feito ? `fez: ${verbo}` : `sugeriu: ${verbo}`;
}

const TITULO: Partial<Record<TipoAcao, (n: string) => string>> = {
  responder: (n) => `Responder a ${n}`, negociar: (n) => `Falar de preço com ${n}`, agendar: (n) => `Combinar a visita com ${n}`,
  cadastrar: (n) => `Cliente novo: ${n}`, lembrar: (n) => `Lembrete: ${n}`, registrar: (n) => `Registro: ${n}`,
  avisar: (n) => `Aviso: ${n}`, avaliar: (n) => `Temperatura: ${n}`,
};

/** Título do cartão: verbo + alvo (§ 8.1). O nome vem do cadastro, na leitura; o envelope guarda só o título genérico. */
export const tituloDaAcao = (tipo: string, alvo: string) => (TITULO[tipo as TipoAcao] ?? ((n: string) => n))(alvo).slice(0, 200);

// ---------- § 8.2: o Desfazer ----------

/** O que foi criado ou mudado, para desfazer: cada linha com o `atualizado_em` de quando o app terminou. */
export interface Efeito {
  contato?: { id: number; atualizado_em: string | null };
  negocio?: { id: number; atualizado_em: string | null };
  atividade?: { id: number; atualizado_em: string | null; quando?: string | null };
  linhas_do_tempo?: number[];
}

export interface Desfazer {
  tipo: 'desfazer' | 'revogar_link' | null;
  ate: string | null;
  texto?: string;
}

const DIA = 24 * HORA;

/**
 * A janela do Desfazer de uma ação feita sozinha (F11, § 8.2): `cadastrar`, `atualizar` e `registrar` em 24 h;
 * `lembrar` e `agendar` até o horário do lembrete (e, para o lembrete "para agora", 24 h); `enviar` vira
 * "Revogar link"; `responder` e `negociar` não desfazem. Sem efeito gravado que se possa reverter com
 * segurança, não há botão: `tipo` nulo e um `texto`.
 */
export function janelaDesfazer(a: { tipo_acao: string; estado: string; feito_em: string | null; efeito?: Efeito | null; aprovado_por_id?: number | null }, horaFeita: string): Desfazer {
  if (a.estado === 'desfeita') return { tipo: null, ate: null, texto: 'desfeita' };
  const feito = a.feito_em ? Date.parse(a.feito_em) : NaN;
  const efeito = a.efeito ?? null;
  if (a.estado !== 'executada' || !Number.isFinite(feito)) return { tipo: null, ate: null, texto: `feita às ${horaFeita}` };
  if (a.tipo_acao === 'cadastrar' && efeito?.contato) return { tipo: 'desfazer', ate: new Date(feito + DIA).toISOString() };
  if (a.tipo_acao === 'lembrar' && efeito?.atividade) {
    const quando = efeito.atividade.quando ? Date.parse(efeito.atividade.quando) : NaN;
    return { tipo: 'desfazer', ate: new Date(Math.max(Number.isFinite(quando) ? quando : 0, feito + DIA)).toISOString() };
  }
  if (a.tipo_acao === 'enviar') return { tipo: 'revogar_link', ate: null };
  return { tipo: null, ate: null, texto: `feita às ${horaFeita}` };
}

/** A janela ainda vale agora? (o `ate` nulo de "Revogar link" vale enquanto o link valer). */
export const dentroDaJanela = (d: Desfazer, agora = Date.now()) => d.tipo !== null && (d.ate === null || Date.parse(d.ate) > agora);

// ---------- F10: retenção ----------

/** Depois de 12 meses o texto (resumo, sugestão, efeito) se apaga e ficam as contagens (F10). */
export const RETENCAO_MESES = 12;
export function limiteDaRetencao(agora: Date): string {
  const d = new Date(agora);
  d.setUTCMonth(d.getUTCMonth() - RETENCAO_MESES);
  return d.toISOString();
}

// ---------- Sigilo ----------

/** Chaves que nunca entram num envelope, resumo, sugestão ou efeito (recuo, alvo e BATNA do vendedor). */
const CHAVES_SIGILOSAS = /recuo|alvo_c|batna|teto_estimado/i;

/** O objeto traz alguma chave do mandato? (o backend recusa gravar o envelope que trouxer) */
export function temChaveSigilosa(v: unknown): boolean {
  if (!v || typeof v !== 'object') return false;
  if (Array.isArray(v)) return v.some(temChaveSigilosa);
  return Object.entries(v as Record<string, unknown>).some(([k, x]) => CHAVES_SIGILOSAS.test(k) || temChaveSigilosa(x));
}
