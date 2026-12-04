import type { HelperDados } from '@urbiverso/sdk';
import { FUSO_AGENTES, inicioDoDiaNoFuso, limiteDoDia, valorDaAcao, type ModeloAgente } from '../comum/agentes';
import { inicioDoMes } from '../comum/negociador-ajustes';
import { primeiro } from './acesso';

// Leituras de `agentes_conta` e do uso do Negociador (#296), sem rota: usadas pelo router de Ajustes ›
// Agentes, pelo motor do Negociador (limite diário), pelo mandato novo (autonomia padrão) e pelo Hoje.
// Tudo por `req.dados` (ou o helper do listener) e filtrado pela conta: dentro do `comConta` do listener a
// leitura enxerga todas as contas (banco-de-dados.md, comConta), então o filtro é obrigatório. A exceção é
// `passadasPeloLimite`, que filtra pelas negociações recebidas: só a chama o Hoje (`funil.ts`, com o
// `req.dados` já restrito à conta ativa por `escopo.ts`) com ids que ele leu desse mesmo `req.dados`; não a
// chame do listener nem com ids de outra origem. Nenhum verbo sem escopo (`travessia`, `*Varios`,
// `criarOuAtualizar`, `sqlDeclarado`).

type Linha = Record<string, any>;

/**
 * Teto de execuções lidas para somar os tokens do mês. O vocabulário de `req.dados` não soma no banco (a
 * soma só existe no `sql_declarado`, proibido aqui): as linhas vêm para a memória, e o teto limita esse
 * custo. Acima dele a soma NÃO é feita: `tokensDoMes` devolve `{ tokens: null, completo: false }`.
 */
export const MAXIMO_EXECUCOES_MES = 20_000;

/** Tokens do mês: `tokens` exato com `completo: true`, ou `null` com `completo: false` acima do teto. */
export type TokensDoMes = { tokens: number; completo: true } | { tokens: null; completo: false };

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

/**
 * Tokens do Negociador no mês (entrada + saída), desde o dia 1 em America/Sao_Paulo. Conta antes as
 * execuções (`total` do `listar`, sem carregar linhas); acima de `MAXIMO_EXECUCOES_MES` não soma e diz
 * que ficou incompleto, em vez de lançar (o `maximo` do `varrerTudo` lança, não corta: banco-de-dados.md,
 * varrerTudo) ou de devolver uma soma parcial. Se o volume passar do teto entre a contagem e a varredura,
 * o `varrerTudo` lança; uma recontagem acima do teto vira o mesmo "incompleto", e qualquer outro erro sobe.
 */
export async function tokensDoMes(dados: HelperDados, conta: number, agora = new Date()): Promise<TokensDoMes> {
  const desde = inicioDoDiaNoFuso(FUSO_AGENTES, inicioDoMes(FUSO_AGENTES, agora));
  const filtros = { conta_id: conta, 'tokens_entrada[gte]': 1, 'criado_em[gte]': desde };
  const contar = async () => Number((await dados.listar('negociador_execucoes', { filtros, por_pagina: 1 })).total ?? 0);
  const incompleto: TokensDoMes = { tokens: null, completo: false };
  if ((await contar()) > MAXIMO_EXECUCOES_MES) return incompleto;
  let linhas: Linha[];
  try {
    linhas = await dados.varrerTudo('negociador_execucoes', { filtros, maximo: MAXIMO_EXECUCOES_MES });
  } catch (e) {
    if ((await contar()) > MAXIMO_EXECUCOES_MES) return incompleto;
    throw e;
  }
  return { tokens: linhas.reduce((s, e) => s + (Number(e.tokens_entrada) || 0) + (Number(e.tokens_saida) || 0), 0), completo: true };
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
