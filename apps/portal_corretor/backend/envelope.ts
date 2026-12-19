import type { ContextoListener, HelperDados } from '@urbiverso/sdk';
import {
  chaveDoEvento,
  estadoInicial,
  porQueParou,
  prazoDaUrgencia,
  temChaveSigilosa,
  VERSAO_ENVELOPE,
  type Canal,
  type ClassificacaoPorRegra,
  type Efeito,
} from '../comum/envelope';
import { iso } from '../comum/funil';
import { publicarDoSistema } from './eventos';

// Gravação do envelope (B8; `specs/fluxo_de_negocio.md` § 4). É o registro a mais de cada entrada: o que o
// listener ou a rotina já fazia (contato, tarefa, aviso) continua igual, e o envelope grava, na mesma
// transação, o que entrou, o verbo que a regra deu, o estado e o efeito (para o Desfazer). Uma entrada,
// um envelope: a `chave_idempotencia` é única, e a reentrega acha a linha e não grava outra.

type Linha = Record<string, any>;

export interface NovoEnvelope {
  chave: string;
  agente: 'app' | 'rotina';
  canal: Canal;
  classificacao: ClassificacaoPorRegra;
  /** `regra` (§ 9.6) ou `rotina` (§ 7), com o nome da regra quando há. */
  nivel: 'regra' | 'rotina';
  regra?: string;
  titulo: string;
  remetente: { papel: string; contato_id?: number | null };
  evento_fonte: { tipo: string; id: number | string | null };
  refs: Record<string, number | null | undefined>;
  /** Ponteiro para o texto original, que não é copiado (§ 4.2). */
  entrada_ref?: { tabela: string; id: number } | null;
  origem?: { origem_id?: number | null; canal?: string | null; campanha?: string | null } | null;
  efeito?: Efeito | null;
  recebido_em?: Date;
}

const semNulos = (o: Record<string, unknown>) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== null && v !== undefined));

/**
 * Grava o envelope, uma vez por chave. Devolve a linha e se ela nasceu agora (só a nova publica
 * `entrada_recebida`). A corrida de duas entregas cai no único da chave (23505): a transação volta e a
 * reentrega acha a linha. Recusa (lança) o envelope que trouxer chave do mandato (recuo, alvo, BATNA).
 */
export async function gravarEnvelope(trx: HelperDados, conta: number, e: NovoEnvelope): Promise<{ linha: Linha; nova: boolean }> {
  const ja = (await trx.varrerTudo('acoes_agente', { filtros: { conta_id: conta, chave_idempotencia: e.chave }, maximo: 1 }))[0];
  if (ja) return { linha: ja, nova: false };
  if (temChaveSigilosa(e.refs) || temChaveSigilosa(e.efeito) || temChaveSigilosa(e.origem)) throw new Error('envelope com dado do mandato recusado');
  const recebido = e.recebido_em ?? new Date();
  const c = e.classificacao;
  const estado = estadoInicial(c, c.sugerida);
  const linha = await trx.criar('acoes_agente', {
    versao: VERSAO_ENVELOPE,
    chave_idempotencia: e.chave.slice(0, 200),
    recebido_em: recebido.toISOString(),
    remetente: semNulos(e.remetente),
    canal: e.canal,
    origem: e.origem ? semNulos(e.origem) : null,
    evento_fonte: e.evento_fonte,
    refs: semNulos(e.refs),
    entrada_ref: e.entrada_ref ?? null,
    intencao: c.intencao,
    tipo_acao: c.tipo_acao,
    urgencia: c.urgencia,
    sensibilidade: c.sensibilidade,
    destino: c.destino,
    certeza: c.certeza,
    prazo_ate: estado === 'executada' ? null : prazoDaUrgencia(c.urgencia, recebido),
    resumo: c.resumo.slice(0, 280),
    titulo: e.titulo.slice(0, 200),
    sugestao: null,
    por_que_parou: estado === 'executada' ? null : porQueParou(c),
    classificado_por: semNulos({ nivel: e.nivel, regra: e.regra ?? null }),
    agente: e.agente,
    estado,
    feito_em: estado === 'executada' ? new Date().toISOString() : null,
    efeito: estado === 'executada' ? (e.efeito ?? null) : null,
  });
  return { linha, nova: true };
}

/** A marca de uma linha para o Desfazer: o id e o `atualizado_em` de agora (se mudar depois, alguém mexeu). */
export async function marca(trx: HelperDados, tabela: string, id: number | null | undefined): Promise<{ id: number; atualizado_em: string | null } | undefined> {
  if (!id) return undefined;
  const l = await trx.buscar(tabela, Number(id));
  return l ? { id: Number(l.id), atualizado_em: iso(l.atualizado_em) } : undefined;
}

/** Chave do envelope de um evento: o id do evento; sem ele (entrega de teste), o alvo que o listener já usa. */
export const chaveDe = (tipo: string, evento: { id?: number | string | null }, alternativa: string | number) =>
  chaveDoEvento(tipo, evento.id ?? `x${alternativa}`);

/**
 * Publica `entrada_recebida` (só o id) de cada envelope que nasceu, depois do commit. O evento é aviso:
 * falha ao publicar não desfaz nada (eventos.ts).
 */
export async function publicarEntradas(ctx: Pick<ContextoListener, 'eventos'>, conta: number, ids: number[]): Promise<void> {
  for (const acao_id of ids) await publicarDoSistema(ctx, conta, 'entrada_recebida', { acao_id });
}
