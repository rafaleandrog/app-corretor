import type { HelperDados } from '@urbiverso/sdk';
import { FUSO_AGENTES, inicioDoDiaNoFuso, limiteDoDia, valorDaAcao, type ModeloAgente } from '../comum/agentes';
import { inicioDoMes } from '../comum/negociador-ajustes';
import { primeiro } from './acesso';

// Leituras de `agentes_conta` e do uso do Negociador (#296), sem rota: usadas pelo router de Ajustes ›
// Agentes, pelo motor do Negociador (limite diário), pelo mandato novo (autonomia padrão) e pelo Hoje.
// Tudo por `req.dados` (ou o helper do listener) e sempre filtrado pela conta: dentro do `comConta` do
// listener a leitura enxerga todas as contas (banco-de-dados.md, comConta), então o filtro é obrigatório.
// Nenhum verbo sem escopo (`travessia`, `*Varios`, `criarOuAtualizar`, `sqlDeclarado`).

type Linha = Record<string, any>;

/** Teto de linhas lidas para somar os tokens do mês (o uso é por conta; acima disso a soma é parcial). */
const MAXIMO_EXECUCOES_MES = 20_000;

/** A linha do agente na conta, ou `null` (a linha nasce na primeira gravação, nunca num GET). */
export async function linhaDoAgente(dados: HelperDados, conta: number, modelo: ModeloAgente): Promise<Linha | null> {
  return primeiro(dados, 'agentes_conta', { conta_id: conta, modelo });
}

/** O limite diário do Negociador na conta (`limite_dia` gravado, ou o padrão do catálogo). */
export async function limiteDiarioNegociador(dados: HelperDados, conta: number): Promise<number> {
  return limiteDoDia('negociador', (await linhaDoAgente(dados, conta, 'negociador'))?.limite_dia)!;
}

/**
 * Respostas do Negociador hoje na conta: execuções que chamaram a IA (`tokens_entrada > 0`) desde 00:00 de
 * hoje em America/Sao_Paulo. A execução barrada pelo limite não chamou a IA e não conta.
 */
export async function respostasDeHoje(dados: HelperDados, conta: number, agora = new Date()): Promise<number> {
  const r = await dados.listar('negociador_execucoes', {
    filtros: { conta_id: conta, 'tokens_entrada[gte]': 1, 'criado_em[gte]': inicioDoDiaNoFuso(FUSO_AGENTES, undefined, agora) },
    por_pagina: 1,
  });
  return Number(r.total ?? 0);
}

/** Tokens do Negociador no mês (entrada + saída), desde o dia 1 em America/Sao_Paulo. */
export async function tokensDoMes(dados: HelperDados, conta: number, agora = new Date()): Promise<number> {
  const desde = inicioDoDiaNoFuso(FUSO_AGENTES, inicioDoMes(FUSO_AGENTES, agora));
  const linhas = await dados.varrerTudo('negociador_execucoes', {
    filtros: { conta_id: conta, 'tokens_entrada[gte]': 1, 'criado_em[gte]': desde },
    maximo: MAXIMO_EXECUCOES_MES,
  });
  return linhas.reduce((s, e) => s + (Number(e.tokens_entrada) || 0) + (Number(e.tokens_saida) || 0), 0);
}

/**
 * O corpo do mandato com a autonomia padrão da conta (#296): só no PRIMEIRO mandato da negociação e só
 * quando o corpo não diz a autonomia. A conta que escolheu "Faz sozinho" em Ajustes › Agentes herda isso
 * se o corpo traz a autorização do proprietário (sem ela, "faz sozinho" seria recusado: fica o padrão do
 * schema, "pergunta antes"). Mandato que já existe não muda.
 */
export async function comAutonomiaPadrao(dados: HelperDados, negociacao: Linha, corpo: Record<string, unknown>): Promise<Record<string, unknown>> {
  if (corpo.autonomia !== undefined || negociacao.mandato_id) return corpo;
  const linha = await linhaDoAgente(dados, Number(negociacao.conta_id), 'negociador');
  const padrao = valorDaAcao('negociador', 'enviar_contraproposta', linha?.permissoes);
  if (padrao === 'faz_sozinho' && corpo.autorizacao_proprietario) return { ...corpo, autonomia: 'faz_sozinho' };
  return corpo;
}

/**
 * Por negociação, se a última execução do Negociador foi barrada pelo limite diário (para o motivo de
 * "Precisa de você"). Só lê a coluna `bloqueado_por` e a decisão.
 */
export async function passadasPeloLimite(dados: HelperDados, negociacoes: number[]): Promise<Set<number>> {
  if (!negociacoes.length) return new Set();
  // A mais nova de cada negociação (`distinto`); o teto não corta nada: são no máximo as negociações dadas.
  const ultimas = await dados.varrerTudo('negociador_execucoes', {
    filtros: { negociacao_id: negociacoes.join(',') },
    distinto: 'negociacao_id',
    ordenar: 'id',
    ordem: 'desc',
    maximo: Number.MAX_SAFE_INTEGER,
  });
  const vistas = new Set<number>();
  const pelaCota = new Set<number>();
  for (const e of ultimas) {
    const nid = Number(e.negociacao_id);
    if (vistas.has(nid)) continue;
    vistas.add(nid);
    if (String(e.bloqueado_por ?? '').split(',').includes('limite_diario')) pelaCota.add(nid);
  }
  return pelaCota;
}
