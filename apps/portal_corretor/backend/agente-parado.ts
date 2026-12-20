import '@urbiverso/sdk/express';
import type { Request } from 'express';
import type { ContextoListener, HelperDados } from '@urbiverso/sdk';
import { porQueParou, prazoDaUrgencia } from '../comum/envelope';
import { inicioDoDiaNoFuso, FUSO_AGENTES } from '../comum/agentes';
import { diaCivil, fusoUtilizavel } from '../comum/fuso';
import { iso } from '../comum/funil';
import { primeiro } from './acesso';
import { publicarDoSistema } from './eventos';

// Agente parado e limites diários (B12, #372; `specs/fluxo_de_negocio.md` §§ 5.2 regra 5, 7 e 9.6).
//
// Os agentes (Porteiro, Mensageiro e Negociador) rodam fora da instância e podem cair. Nada fica parado por
// isso: cada envelope que espera um agente (`a_classificar` ou `a_planejar`) agenda o evento `agente_parado`
// para daqui a 10 minutos (F7). Na hora, se o envelope ainda espera, o app aplica a regra por código (§ 9.6) e
// a entrada vem ao corretor em "Para você"; nada que fale com o cliente sai por aqui. O agente que responder
// depois encontra o envelope tratado e recebe 409 (nenhuma ação em dobro).
//
// O estado da persona mora na linha dela em `agentes_conta` (`modelo` = porteiro, mensageiro, negociador):
// `ultimo_sinal_em` (a última chamada a uma rota da persona), `fora_do_ar` (os intervalos em que a regra
// precisou agir, `[{ de, ate }]`, `ate` nulo enquanto a queda dura), `uso_dia` e `uso_dia_em` (o contador do
// dia, no fuso da conta). Uma queda abre um intervalo e publica `agente_fora_do_ar` (só o id da linha) uma vez;
// o próximo sinal da persona fecha o intervalo. Tudo filtrado pela conta.

type Linha = Record<string, any>;
type Persona = 'porteiro' | 'mensageiro' | 'negociador';

/** Prazo para o agente responder antes de a regra agir (F7). */
export const PRAZO_AGENTE_MS = 10 * 60_000;
/** Sem sinal há mais que isto, a persona não está conectada: a entrada vai direto à regra, sem esperar. */
export const SINAL_VALIDO_MS = 24 * 3600_000;
/** Sinal mais novo que isto não é regravado (uma escrita por minuto, no máximo). */
const SINAL_REGRAVAR_MS = 60_000;
/** Intervalos de queda guardados por persona (os mais recentes). */
const QUEDAS_GUARDADAS = 30;

/** Limite diário padrão por persona (F8): Porteiro 1.000, Mensageiro 300, Negociador 300. */
export const LIMITE_PADRAO: Record<Persona, number> = { porteiro: 1000, mensageiro: 300, negociador: 300 };
export const NOME_PERSONA: Record<Persona, string> = { porteiro: 'Porteiro', mensageiro: 'Mensageiro', negociador: 'Negociador' };
export const PERSONAS: Persona[] = ['porteiro', 'mensageiro', 'negociador'];

/** O limite do dia: o `limite_dia` gravado (1 a 1.000), ou o padrão da persona. */
export const limiteDaPersona = (p: Persona, gravado: unknown): number =>
  Number.isInteger(gravado) && (gravado as number) >= 1 && (gravado as number) <= 1000 ? (gravado as number) : LIMITE_PADRAO[p];

/** Frase de "Por que parou" quando o agente não respondeu a tempo (§ 9.6). */
export const motivoForaDoAr = (p: Persona, resto: string | null) =>
  `O ${NOME_PERSONA[p]} não respondeu em 10 minutos (fora do ar): ${resto ?? 'a entrada veio a você.'}`.slice(0, 300);
/** Frase de "Por que parou" quando o limite do dia foi atingido (§ 5.2 regra 5). */
export const motivoLimite = (p: Persona, limite: number) =>
  `O ${NOME_PERSONA[p]} atingiu o limite do dia (${limite.toLocaleString('pt-BR')}): esta entrada veio a você.`;

const quedas = (l: Linha | null): { de: string; ate: string | null }[] =>
  Array.isArray(l?.fora_do_ar) ? (l!.fora_do_ar as Linha[]).filter((q) => q && typeof q.de === 'string').map((q) => ({ de: q.de, ate: typeof q.ate === 'string' ? q.ate : null })) : [];
const emQueda = (l: Linha | null) => quedas(l).some((q) => q.ate === null);

/** A linha da persona na conta (filtrada pela conta: no listener a leitura enxerga todas). */
export const linhaDaPersona = (dados: HelperDados, conta: number, p: Persona): Promise<Linha | null> => primeiro(dados, 'agentes_conta', { conta_id: conta, modelo: p });

/** A persona está conectada? Deu sinal nas últimas 24 h e não está numa queda aberta. */
export function conectada(l: Linha | null, agora = Date.now()): boolean {
  const sinal = iso(l?.ultimo_sinal_em);
  return !!sinal && agora - Date.parse(sinal) <= SINAL_VALIDO_MS && !emQueda(l);
}

/** `conexao` de `GET /agentes`: `{ ativa, ultimo_sinal_em }`. */
export const conexaoDe = (l: Linha | null) => ({ ativa: conectada(l), ultimo_sinal_em: iso(l?.ultimo_sinal_em) });

/** Cria a linha da persona, se não existe (a corrida de duas criações cai no único e relê). */
async function garantirLinha(dados: HelperDados, conta: number, p: Persona): Promise<Linha> {
  const l = await linhaDaPersona(dados, conta, p);
  if (l) return l;
  try {
    return await dados.criar('agentes_conta', { modelo: p, ligado: false });
  } catch (e) {
    if ((e as { code?: string })?.code !== '23505') throw e;
    const vencedora = await linhaDaPersona(dados, conta, p);
    if (!vencedora) throw e;
    return vencedora;
  }
}

/**
 * O sinal da persona (cada chamada a uma rota dela, pelo `req.dados` já restrito à conta): grava
 * `ultimo_sinal_em` e fecha a queda aberta. Falha aqui não barra a rota (vai ao log).
 */
export async function registrarSinal(dados: HelperDados, conta: number, p: Persona): Promise<void> {
  try {
    const l = await garantirLinha(dados, conta, p);
    const agora = new Date();
    const sinal = iso(l.ultimo_sinal_em);
    const aberta = emQueda(l);
    if (!aberta && sinal && agora.getTime() - Date.parse(sinal) < SINAL_REGRAVAR_MS) return;
    const valores: Linha = { ultimo_sinal_em: agora.toISOString() };
    if (aberta) valores.fora_do_ar = quedas(l).map((q) => (q.ate === null ? { de: q.de, ate: agora.toISOString() } : q));
    await dados.atualizar('agentes_conta', Number(l.id), valores);
  } catch (e) {
    console.warn(`[portal_corretor] sinal do ${NOME_PERSONA[p]} não gravado: ${(e as Error).message}`);
  }
}

/**
 * Conta uma resposta da persona no dia (no fuso da conta), dentro da transação da rota que a recebe, com a
 * linha travada. Abaixo do limite, soma 1 e devolve `ok`; no limite, não soma e devolve `ok: false`.
 */
export async function contarUso(trx: HelperDados, conta: number, p: Persona, fuso: string | undefined): Promise<{ ok: boolean; hoje: number; limite: number }> {
  const base = await garantirLinha(trx, conta, p);
  const l = (await trx.buscar('agentes_conta', Number(base.id), { travar: true })) ?? base;
  const dia = diaCivil(new Date(), fusoUtilizavel(fuso) ?? FUSO_AGENTES);
  const usados = l.uso_dia_em === dia ? Number(l.uso_dia ?? 0) : 0;
  const limite = limiteDaPersona(p, l.limite_dia);
  if (usados >= limite) return { ok: false, hoje: usados, limite };
  await trx.atualizar('agentes_conta', Number(l.id), { uso_dia: usados + 1, uso_dia_em: dia });
  return { ok: true, hoje: usados + 1, limite };
}

/** O Porteiro da conta está conectado? (lido na transação de quem grava o envelope). */
export async function porteiroConectado(trx: HelperDados, conta: number): Promise<boolean> {
  return conectada(await linhaDaPersona(trx, conta, 'porteiro'));
}

// ---------------------------------------------------------------------------------------------------
// O lembrete: agendar e tratar
// ---------------------------------------------------------------------------------------------------

/** Envelopes gravados agora em `a_classificar` (por `gravarEnvelope`): `publicarEntradas` agenda o lembrete deles. */
const ESPERANDO = new Set<string>();
export const marcarEsperando = (conta: number, id: number) => ESPERANDO.add(`${conta}:${id}`);
export const tirarEsperando = (conta: number, id: number) => ESPERANDO.delete(`${conta}:${id}`);

/** Num listener (conta explícita). Falha ao agendar vai ao log: o envelope segue na fila da persona. */
export async function agendarLembreteDoSistema(ctx: Pick<ContextoListener, 'eventos'>, conta: number, acao_id: number): Promise<void> {
  if (!ctx.eventos) return;
  try {
    await ctx.eventos.agendar('agente_parado', { acao_id }, { em: new Date(Date.now() + PRAZO_AGENTE_MS), conta_id: conta });
  } catch (e) {
    console.warn(`[portal_corretor] lembrete do envelope ${acao_id} não agendado (conta ${conta}):`, (e as Error).message);
  }
}

/** Numa rota (a conta é a do request). */
export async function agendarLembrete(req: Request, acao_id: number): Promise<void> {
  if (!req.eventos) return;
  try {
    await req.eventos.agendar('agente_parado', { acao_id }, { em: new Date(Date.now() + PRAZO_AGENTE_MS) });
  } catch (e) {
    console.warn(`[portal_corretor] lembrete do envelope ${acao_id} não agendado:`, (e as Error).message);
  }
}

interface EventoConta {
  payload: Record<string, any>;
  conta_id?: number | string | null;
}

/**
 * Hora do lembrete (§ 9.6). Idempotente: só age se o envelope DESTA conta ainda espera o agente, e grava com
 * a guarda do estado (dois disparos não tratam duas vezes). `a_classificar`: volta ao que a regra por código
 * já tinha decidido na gravação (`classificado_por.se_parar`), com `classificado_por.nivel` = regra.
 * `a_planejar`: a classificação do Porteiro fica, e a entrada vem ao corretor. Nunca executa nada: o estado
 * final é `escalada` ou `proposta` (nada fala com o cliente). A queda da persona abre um intervalo e avisa
 * uma vez (`agente_fora_do_ar`).
 */
export async function aoAgenteParado(evento: EventoConta, ctx: ContextoListener): Promise<void> {
  const conta = evento.conta_id ? Number(evento.conta_id) : null;
  const acao = Number(evento.payload?.acao_id);
  if (!conta || !Number.isInteger(acao) || acao <= 0 || !ctx.dados?.comConta) return;
  let aviso: number | null = null;
  await ctx.dados.comConta(conta, async (trx: HelperDados) => {
    aviso = null;
    const a = (await trx.varrerTudo('acoes_agente', { filtros: { conta_id: conta, id: acao }, maximo: 1 }))[0];
    if (!a || Number(a.conta_id ?? conta) !== conta) return;
    if (a.estado !== 'a_classificar' && a.estado !== 'a_planejar') return;
    const p: Persona | null = a.estado === 'a_classificar' ? 'porteiro' : a.destino === 'mensageiro' || a.destino === 'negociador' ? a.destino : null;
    if (!p) return;
    const sensibilidade = Array.isArray(a.sensibilidade) ? a.sensibilidade : [];
    let valores: Linha;
    if (a.estado === 'a_classificar') {
      const se = a.classificado_por?.se_parar ?? {};
      const estado = se.estado === 'proposta' ? 'proposta' : 'escalada';
      valores = {
        estado,
        por_que_parou: motivoForaDoAr(p, typeof se.por_que_parou === 'string' ? se.por_que_parou : porQueParou({ tipo_acao: a.tipo_acao, sensibilidade })),
        classificado_por: { nivel: 'regra', ...(a.classificado_por?.regra ? { regra: a.classificado_por.regra } : {}), fora_do_ar: p },
      };
    } else {
      valores = {
        estado: 'escalada',
        por_que_parou: motivoForaDoAr(p, porQueParou({ tipo_acao: a.tipo_acao, sensibilidade })),
        classificado_por: { ...(a.classificado_por ?? {}), fora_do_ar: p },
      };
    }
    valores.prazo_ate = iso(a.prazo_ate) ?? prazoDaUrgencia(a.urgencia ?? 'hoje', new Date(iso(a.recebido_em) ?? Date.now()));
    const feita = await trx.atualizarSe('acoes_agente', acao, valores, { estado: a.estado });
    if (!feita) return;
    // A queda: abre um intervalo (desde que a entrada começou a esperar) se não há um aberto.
    const l = await garantirLinha(trx, conta, p);
    const lista = quedas(l);
    if (lista.some((q) => q.ate === null)) return;
    const de = new Date(Math.min(Date.now(), Date.parse(iso(a.recebido_em) ?? new Date().toISOString()))).toISOString();
    await trx.atualizar('agentes_conta', Number(l.id), { fora_do_ar: [...lista, { de, ate: null }].slice(-QUEDAS_GUARDADAS) });
    aviso = Number(l.id);
  });
  if (aviso) await publicarDoSistema(ctx, conta, 'agente_fora_do_ar', { agente_id: aviso });
}

// ---------------------------------------------------------------------------------------------------
// O resumo do dia (GET /agentes)
// ---------------------------------------------------------------------------------------------------

const hora = (instante: string, fuso: string) => {
  const [h, m] = new Date(instante).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: fuso }).split(':').map(Number);
  return m ? `${h}h${String(m).padStart(2, '0')}` : `${h}h`;
};

/** "O Porteiro esteve fora das 9h às 11h." (as quedas de hoje, cortadas no início do dia). */
export function textoForaDoAr(p: Persona, lista: { de: string; ate: string | null }[], fuso: string): string | null {
  if (!lista.length) return null;
  const partes = lista.filter((q) => q.ate !== null).map((q) => `das ${hora(q.de, fuso)} às ${hora(q.ate!, fuso)}`);
  const aberta = lista.find((q) => q.ate === null);
  const frases: string[] = [];
  if (partes.length) frases.push(`O ${NOME_PERSONA[p]} esteve fora ${partes.length > 1 ? `${partes.slice(0, -1).join(', ')} e ${partes[partes.length - 1]}` : partes[0]}.`);
  if (aberta) frases.push(`O ${NOME_PERSONA[p]} está fora do ar desde as ${hora(aberta.de, fuso)}.`);
  return frases.join(' ');
}

/** O envelope foi lido por esta persona? */
function lidaPor(p: Persona, a: Linha): boolean {
  if (p === 'porteiro') return a.classificado_por?.nivel === 'porteiro';
  if (p === 'mensageiro') return a.agente === 'mensageiro' && !!a.executado_por_id;
  return a.agente === 'negociador' && !!a.sugestao?.movimento_impressao;
}

/** Teto de envelopes do dia lidos para o resumo; acima dele as contagens vêm nulas (nunca parciais). */
const MAXIMO_DO_DIA = 10_000;

export interface ResumoDia {
  lidas: number | null;
  resolvidas_sem_voce: number | null;
  escaladas: number | null;
  fora_do_ar: { de: string; ate: string | null }[];
  texto_fora_do_ar: string | null;
}

/** Os envelopes de hoje da conta (recebidos desde 00:00 no fuso), ou `null` acima do teto. */
export async function envelopesDeHoje(dados: HelperDados, conta: number, fuso: string): Promise<Linha[] | null> {
  try {
    return await dados.varrerTudo('acoes_agente', { filtros: { conta_id: conta, 'recebido_em[gte]': inicioDoDiaNoFuso(fuso) }, maximo: MAXIMO_DO_DIA });
  } catch (e) {
    console.warn('[portal_corretor] resumo do dia dos agentes sem contagem:', (e as Error).message);
    return null;
  }
}

/** `resumo_dia` e `uso` de uma persona (contrato de #372). */
export function resumoDaPersona(p: Persona, l: Linha | null, hoje: Linha[] | null, fuso: string): { resumo_dia: ResumoDia; uso: { hoje: number; limite_dia: number } } {
  const inicio = Date.parse(inicioDoDiaNoFuso(fuso));
  const doDia = quedas(l)
    .filter((q) => q.ate === null || Date.parse(q.ate) >= inicio)
    .map((q) => ({ de: new Date(Math.max(Date.parse(q.de), inicio)).toISOString(), ate: q.ate }));
  const lidas = hoje ? hoje.filter((a) => lidaPor(p, a)) : null;
  const dia = diaCivil(new Date(), fuso);
  return {
    resumo_dia: {
      lidas: lidas ? lidas.length : null,
      resolvidas_sem_voce: lidas ? lidas.filter((a) => a.estado === 'executada' && !a.decisao).length : null,
      escaladas: lidas ? lidas.filter((a) => a.estado === 'escalada' || a.estado === 'proposta' || !!a.decisao).length : null,
      fora_do_ar: doDia,
      texto_fora_do_ar: textoForaDoAr(p, doDia, fuso),
    },
    uso: { hoje: l?.uso_dia_em === dia ? Number(l?.uso_dia ?? 0) : 0, limite_dia: limiteDaPersona(p, l?.limite_dia) },
  };
}
