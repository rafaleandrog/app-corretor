import type { ContextoListener, HelperDados } from '@urbiverso/sdk';
import { AGENTE_DO_VERBO, decidirExecucao, delegacaoGravada, VERBOS_DELEGAVEIS, type CondicaoNegociar, type VerboDelegavel } from '../comum/agentes';
import {
  chaveDoEvento,
  estadoInicial,
  porQueParou,
  prazoDaUrgencia,
  temChaveSigilosa,
  VERSAO_ENVELOPE,
  type Canal,
  type Classificacao,
  type ClassificacaoPorRegra,
  type Efeito,
} from '../comum/envelope';
import { iso } from '../comum/funil';
import { diaCivil } from '../comum/fuso';
import { publicarDoSistema } from './eventos';

// Gravação do envelope (B8; `specs/fluxo_de_negocio.md` § 4). É o registro a mais de cada entrada: o que o
// listener ou a rotina já fazia (contato, tarefa, aviso) continua igual, e o envelope grava, na mesma
// transação, o que entrou, o verbo que a regra deu, o estado e o efeito (para o Desfazer). Uma entrada,
// um envelope: a `chave_idempotencia` é única, e a reentrega acha a linha e não grava outra.

type Linha = Record<string, any>;

export interface NovoEnvelope {
  chave: string;
  /** `app` e `rotina`: a regra fixa de `estadoInicial`. `mensageiro` e `negociador`: a delegação (B10). */
  agente: 'app' | 'rotina' | 'mensageiro' | 'negociador';
  canal: Canal;
  classificacao: ClassificacaoPorRegra | (Classificacao & { sugerida?: boolean });
  /** `regra` (§ 9.6), `rotina` (§ 7) ou `porteiro` (B11), com o nome da regra quando há. */
  nivel: 'regra' | 'rotina' | 'porteiro';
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
  /** O usuário de serviço que agiu (B11). */
  executado_por_id?: number | null;
  /** `negociar`: o movimento que o Negociador quer fazer. O mandato o backend lê de `refs.negociacao_id`. */
  movimento?: { aceite?: boolean; valor_c?: number | null } | null;
}

type Plano = { estado: string; por_que_parou: string | null; aprovado_por_id: number | null };

/**
 * O que a conta diz de `negociar` naquela negociação, lido do banco (nunca do agente): aberta e com a IA,
 * mandato vigente, autonomia "faz sozinho" com autorização do proprietário, e o movimento contra o recuo.
 * O recuo só é comparado aqui; não sai desta função.
 */
async function condicaoNegociar(trx: HelperDados, conta: number, negociacao_id: number | null | undefined, movimento: NovoEnvelope['movimento']): Promise<CondicaoNegociar | null> {
  if (!negociacao_id) return null;
  const n = (await trx.varrerTudo('negociacoes', { filtros: { conta_id: conta, id: Number(negociacao_id) }, maximo: 1 }))[0];
  if (!n) return null;
  const m = n.mandato_id ? (await trx.varrerTudo('mandatos_negociacao', { filtros: { conta_id: conta, id: Number(n.mandato_id) }, maximo: 1 }))[0] : null;
  const hoje = diaCivil(new Date(), 'America/Sao_Paulo');
  const valor = movimento?.valor_c;
  return {
    conduzida_pela_ia: n.conduzida_por === 'ia' && !['ganha', 'perdida', 'pausada'].includes(String(n.estado)),
    mandato_vigente: !!m && String(m.validade ?? '') >= hoje,
    autonomia_faz_sozinho: m?.autonomia === 'faz_sozinho',
    autorizacao_proprietario: !!m?.autorizacao_proprietario,
    aceite: !!movimento?.aceite,
    abaixo_do_recuo: !!m && typeof valor === 'number' && valor < Number(m.recuo_c),
  };
}

/**
 * O estado de uma ação proposta por um agente (B10, §§ 5.1 a 5.3): a delegação é lida da conta dentro da
 * transação (desligar vale na ação seguinte) e `decidirExecucao` decide. Executada por delegação, a linha
 * leva em `aprovado_por_id` quem delegou (sem `decisao`, que é a do cartão); senão vai a "Para você" com o motivo.
 */
async function planoDoAgente(trx: HelperDados, conta: number, e: NovoEnvelope & { agente: 'mensageiro' | 'negociador' }): Promise<Plano> {
  const c = e.classificacao;
  const verbo = c.tipo_acao;
  const delegavel = (VERBOS_DELEGAVEIS as readonly string[]).includes(verbo) && AGENTE_DO_VERBO[verbo as VerboDelegavel] === e.agente;
  const linha = delegavel ? (await trx.varrerTudo('agentes_conta', { filtros: { conta_id: conta, modelo: e.agente }, maximo: 1 }))[0] : null;
  const gravada = delegavel ? delegacaoGravada(e.agente, verbo, linha?.permissoes) : { delegado: false, por_id: null };
  const negociacao = verbo === 'negociar' ? await condicaoNegociar(trx, conta, e.refs.negociacao_id, e.movimento) : null;
  const d = decidirExecucao({ verbo, agente: e.agente, delegado: gravada.delegado, sensibilidade: c.sensibilidade, certeza: c.certeza, negociacao });
  if (d.executar) return { estado: 'executada', por_que_parou: null, aprovado_por_id: delegavel ? (gravada.por_id ?? (Number(linha?.atualizado_por_id) || null)) : null };
  return { estado: 'escalada', por_que_parou: d.motivo, aprovado_por_id: null };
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
  const plano: Plano =
    e.agente === 'mensageiro' || e.agente === 'negociador'
      ? await planoDoAgente(trx, conta, e as NovoEnvelope & { agente: 'mensageiro' | 'negociador' })
      : (() => {
          const estado = estadoInicial(c, !!c.sugerida);
          return { estado, por_que_parou: estado === 'executada' ? null : porQueParou(c), aprovado_por_id: null };
        })();
  const estado = plano.estado;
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
    por_que_parou: estado === 'executada' ? null : (plano.por_que_parou ?? porQueParou(c)),
    classificado_por: semNulos({ nivel: e.nivel, regra: e.regra ?? null }),
    agente: e.agente,
    estado,
    feito_em: estado === 'executada' ? new Date().toISOString() : null,
    efeito: estado === 'executada' ? (e.efeito ?? null) : null,
    ...(plano.aprovado_por_id ? { aprovado_por_id: plano.aprovado_por_id } : {}),
    ...(e.executado_por_id ? { executado_por_id: e.executado_por_id } : {}),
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
