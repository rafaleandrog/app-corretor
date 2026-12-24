// Regras prontas de automação (#284, M3; Estado da Arte § 8): cinco regras fixas que o corretor liga e
// desliga em Ajustes › Funil e abordagens. Não é um construtor de fluxos: cada regra cria tarefas e
// avisos no Hoje, nunca manda nada ao cliente. Puro (sem banco nem `urbiVerso`): a rota, o listener, a
// rotina e a tela leem daqui o catálogo, os padrões, as faixas e as chaves de idempotência.

export type ChaveRegra = 'lead_novo' | 'sem_resposta' | 'visita_lembrete' | 'proposta_vencendo' | 'pos_venda';

export interface Regra {
  chave: ChaveRegra;
  titulo: string;
  descricao: string;
  /** Ligada quando a conta ainda não tem linha em `regras_automacao` (linha ausente = padrão). */
  padrao_ativa: boolean;
  /** O N da regra (dias; horas na visita). `null` quando a regra não tem número. */
  padrao_dias: number | null;
  dias_min: number | null;
  dias_max: number | null;
  unidade: 'dias' | 'horas' | null;
  /** Como a regra dispara: na hora (evento) ou uma vez por dia (rotina). */
  quando: 'na_hora' | 'diaria';
}

/** As cinco regras, na ordem da tela (P21). Decisão do lote A (#288): 1 a 4 ligadas, 5 desligada. */
export const REGRAS: Regra[] = [
  {
    chave: 'lead_novo', titulo: 'Cliente novo', padrao_ativa: true, padrao_dias: null, dias_min: null, dias_max: null, unidade: null, quando: 'na_hora',
    descricao: 'Quando chega um lead, cria a tarefa “Responder” e avisa você.',
  },
  {
    chave: 'sem_resposta', titulo: 'Sem resposta', padrao_ativa: true, padrao_dias: 3, dias_min: 1, dias_max: 30, unidade: 'dias', quando: 'diaria',
    descricao: 'Negócio aberto sem conversa há alguns dias vira a tarefa “Retomar contato”.',
  },
  {
    chave: 'visita_lembrete', titulo: 'Visita marcada', padrao_ativa: true, padrao_dias: 24, dias_min: 1, dias_max: 168, unidade: 'horas', quando: 'na_hora',
    descricao: 'Lembra você antes de cada visita.',
  },
  {
    chave: 'proposta_vencendo', titulo: 'Proposta que vence', padrao_ativa: true, padrao_dias: 1, dias_min: 1, dias_max: 7, unidade: 'dias', quando: 'diaria',
    descricao: 'Avisa quando a validade de uma proposta está perto.',
  },
  {
    chave: 'pos_venda', titulo: 'Pós-venda', padrao_ativa: false, padrao_dias: 3, dias_min: 0, dias_max: 30, unidade: 'dias', quando: 'na_hora',
    descricao: 'Depois do fechamento, lembra de pedir indicação e depoimento.',
  },
];

export const CHAVES_REGRA = REGRAS.map((r) => r.chave);

export const regraDoCatalogo = (chave: unknown): Regra | null => REGRAS.find((r) => r.chave === chave) ?? null;

/** O que vale para a regra na conta: a linha gravada, senão o padrão do catálogo. */
export interface EstadoRegra {
  ativa: boolean;
  dias: number | null;
}

/**
 * Estado de uma regra a partir das linhas de `regras_automacao` da conta e da configuração da conta.
 * A visita marcada não tem linha própria que valha: liga, desliga e "horas antes" moram em
 * `configuracoes_conta.lembrete_visita_horas` (0 = desligada), o mecanismo que já existia.
 */
export function regraAtiva(
  linhas: { chave?: unknown; ativa?: unknown; dias?: unknown }[],
  config: { lembrete_visita_horas?: unknown } | null | undefined,
  chave: ChaveRegra,
): EstadoRegra {
  const regra = regraDoCatalogo(chave)!;
  if (chave === 'visita_lembrete') {
    const bruto = config?.lembrete_visita_horas;
    const horas = bruto === null || bruto === undefined ? regra.padrao_dias! : Number(bruto);
    return horas > 0 ? { ativa: true, dias: horas } : { ativa: false, dias: regra.padrao_dias };
  }
  const linha = linhas.find((l) => l.chave === chave);
  if (!linha) return { ativa: regra.padrao_ativa, dias: regra.padrao_dias };
  const dias = linha.dias === null || linha.dias === undefined ? regra.padrao_dias : Number(linha.dias);
  return { ativa: linha.ativa === true, dias: regra.padrao_dias === null ? null : dias };
}

export type Resultado<T> = { ok: true; dados: T } | { ok: false; erros: string[] };

/** Corpo do `PUT /automacoes/:chave`: `{ ativa?: boolean, dias?: inteiro }`, dentro da faixa da regra. */
export function validarAlteracaoRegra(regra: Regra, corpo: Record<string, unknown>): Resultado<{ ativa?: boolean; dias?: number }> {
  const erros: string[] = [];
  const dados: { ativa?: boolean; dias?: number } = {};
  if ('ativa' in corpo) {
    if (typeof corpo.ativa !== 'boolean') erros.push('ativa: use verdadeiro ou falso.');
    else dados.ativa = corpo.ativa;
  }
  if ('dias' in corpo && corpo.dias !== null && corpo.dias !== undefined) {
    const n = corpo.dias;
    if (regra.padrao_dias === null) erros.push(`${regra.titulo} não tem número para ajustar.`);
    else if (typeof n !== 'number' || !Number.isInteger(n) || n < regra.dias_min! || n > regra.dias_max!) {
      erros.push(`${regra.unidade === 'horas' ? 'Horas' : 'Dias'}: use um número inteiro de ${regra.dias_min} a ${regra.dias_max}.`);
    } else dados.dias = n;
  }
  if (!('ativa' in dados) && !('dias' in dados) && !erros.length) erros.push('Informe ativa ou dias.');
  return erros.length ? { ok: false, erros } : { ok: true, dados };
}

// ---------- Chaves de idempotência (`atividades.regra_alvo`, único com `regra_chave`) ----------
//
// A tarefa de uma regra nasce uma vez por chave. A linha removida ou feita mantém a chave, então a
// tarefa que o corretor apagou não volta.

const diaIso = (v: unknown): string | null => {
  if (v === null || v === undefined || v === '') return null;
  const d = v instanceof Date ? v : new Date(String(v));
  return Number.isNaN(d.getTime()) ? null : d.toISOString().slice(0, 10);
};

/** Lead novo: um por pedido (o id do evento `lead_recebido`; sem ele, o pedido na linha do tempo). */
export const chaveLeadNovo = (contatoId: number, pedido: string | number) => `contato:${contatoId}:${pedido}`.slice(0, 80);

/**
 * Sem resposta: um aviso por período de silêncio. A chave leva o dia do último contato (ou do cadastro,
 * se nunca houve): o corretor fala com o cliente e ele some de novo, é outro período e outra tarefa.
 */
export const chaveSemResposta = (contatoId: number, ultimoContato: unknown, criadoEm: unknown) =>
  `contato:${contatoId}:${diaIso(ultimoContato) ?? diaIso(criadoEm) ?? 'sem-data'}`;

export const chaveProposta = (propostaId: number) => `proposta:${propostaId}`;

export const chaveNegocio = (negocioId: number) => `negocio:${negocioId}`;

// ---------- Títulos das tarefas ----------

const curto = (t: string) => t.slice(0, 200);
const dataBr = (v: unknown, fuso = 'America/Sao_Paulo') => {
  const d = v instanceof Date ? v : new Date(String(v));
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString('pt-BR', { timeZone: fuso, day: '2-digit', month: '2-digit' });
};

export const tituloLeadNovo = (nome: string) => curto(`Responder ${nome}`);
export const tituloSemResposta = (nome: string) => curto(`Retomar contato com ${nome}`);
export const tituloPropostaVencendo = (nome: string, validade: unknown, fuso?: string) => curto(`Proposta de ${nome} vence ${dataBr(validade, fuso)}`);
export const tituloPosVenda = (nome: string) => curto(`Pedir indicação e depoimento a ${nome}`);

/** Linha curta do cartão no Hoje (P01-Hoje-automatico): por que a tarefa nasceu. */
export function textoDaRegra(chave: string, dias: number | null): string {
  switch (chave) {
    case 'lead_novo':
      return `Regra pronta “${regraDoCatalogo(chave)!.titulo}”: chegou um pedido pela sua página.`;
    case 'sem_resposta':
      return `Regra pronta “Sem resposta”: negócio aberto e nenhuma conversa há mais de ${dias ?? 3} dia(s).`;
    case 'proposta_vencendo':
      return 'Regra pronta “Proposta que vence”: a validade da proposta está perto.';
    case 'pos_venda':
      return 'Regra pronta “Pós-venda”: o negócio foi ganho; peça indicação e depoimento.';
    default:
      return 'Tarefa criada por uma regra pronta.';
  }
}

/** Selo do cartão: o nome da regra e o N ("Sem resposta · 3 dias"). */
export function seloDaRegra(chave: string, dias: number | null): string {
  const r = regraDoCatalogo(chave);
  if (!r) return 'Regra pronta';
  if (r.chave === 'sem_resposta' && dias) return `${r.titulo} · ${dias} ${dias === 1 ? 'dia' : 'dias'}`;
  return r.titulo;
}

/** Quantas tarefas uma execução da rotina cria por conta, no máximo; o resto fica para a manhã seguinte. */
export const LIMITE_POR_CONTA = 200;

/** "Último disparo: hoje, 9:12 · 14 nos últimos 30 dias" / "Ainda não disparou". */
export function linhaDoDisparo(ultimo: string | null, disparos30d: number, agora = new Date(), fuso = 'America/Sao_Paulo'): string {
  if (!ultimo) return 'Ainda não disparou';
  const d = new Date(ultimo);
  const dia = (t: Date) => t.toLocaleDateString('sv-SE', { timeZone: fuso });
  const hora = d.toLocaleTimeString('pt-BR', { timeZone: fuso, hour: 'numeric', minute: '2-digit' });
  const quando = dia(d) === dia(agora) ? `hoje, ${hora}` : dia(d) === dia(new Date(agora.getTime() - 86400e3)) ? 'ontem' : d.toLocaleDateString('pt-BR', { timeZone: fuso, day: '2-digit', month: '2-digit' });
  return `Último disparo: ${quando} · ${disparos30d} nos últimos 30 dias`;
}
