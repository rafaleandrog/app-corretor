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
//
// O prazo é de cada persona: `classificado_por.espera_desde` guarda quando a entrada passou a esperar o agente
// de agora (gravado em toda transição para `a_classificar` ou `a_planejar`: `gravarEnvelope`, a classificação
// do Porteiro e o passo do plano que passa ao Negociador). O lembrete da etapa anterior chega e encontra uma
// espera mais nova que o prazo: não faz nada, e o lembrete desta espera é que a trata.
//
// Abrir e fechar a queda leem a lista, decidem e gravam com a linha da persona travada, na mesma transação.
// A linha da persona é criada antes, fora da transação que a trava (o 23505 de duas criações aborta a
// transação no PostgreSQL e não se recupera dentro dela).

type Linha = Record<string, any>;
type Persona = 'porteiro' | 'mensageiro' | 'negociador';

/** Prazo para o agente responder antes de a regra agir (F7). */
export const PRAZO_AGENTE_MS = 10 * 60_000;
/** Folga para o relógio de quem entrega o lembrete (o worker entrega até 1 min depois, nunca antes). */
export const FOLGA_LEMBRETE_MS = 30_000;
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

const ehUnico = (e: unknown) => (e as { code?: string })?.code === '23505';

/**
 * Cria a linha da persona, se não existe. Só FORA de transação (`req.dados` solto, em que cada comando é a
 * própria transação): a corrida de duas criações cai no único e relê. Dentro de transação, o 23505 a abortaria.
 */
async function garantirLinha(dados: HelperDados, conta: number, p: Persona): Promise<Linha> {
  const l = await linhaDaPersona(dados, conta, p);
  if (l) return l;
  try {
    return await dados.criar('agentes_conta', { modelo: p, ligado: false });
  } catch (e) {
    if (!ehUnico(e)) throw e;
    const vencedora = await linhaDaPersona(dados, conta, p);
    if (!vencedora) throw e;
    return vencedora;
  }
}

/** A mesma garantia num listener: cada tentativa no seu `comConta` (o 23505 desfaz só a dela). */
async function garantirLinhaDoSistema(ctx: Pick<ContextoListener, 'dados'>, conta: number, p: Persona): Promise<Linha> {
  try {
    return (await ctx.dados!.comConta!(conta, async (trx: HelperDados) => (await linhaDaPersona(trx, conta, p)) ?? trx.criar('agentes_conta', { modelo: p, ligado: false }))) as Linha;
  } catch (e) {
    if (!ehUnico(e)) throw e;
    const vencedora = (await ctx.dados!.comConta!(conta, (trx: HelperDados) => linhaDaPersona(trx, conta, p))) as Linha | null;
    if (!vencedora) throw e;
    return vencedora;
  }
}

/** A linha da persona travada (dentro de transação), ou nula se ela ainda não existe. */
async function linhaTravada(trx: HelperDados, conta: number, p: Persona): Promise<Linha | null> {
  const l = await linhaDaPersona(trx, conta, p);
  return l ? trx.buscar('agentes_conta', Number(l.id), { travar: true }) : null;
}

/**
 * O sinal da persona (cada chamada a uma rota dela, pelo `req.dados` já restrito à conta): garante a linha
 * (falha aqui lança: a rota conta o uso nela) e, com a linha travada, grava `ultimo_sinal_em` e fecha a queda
 * aberta. Falha ao gravar o sinal não barra a rota (vai ao log).
 */
export async function registrarSinal(dados: HelperDados, conta: number, p: Persona): Promise<void> {
  await garantirLinha(dados, conta, p);
  try {
    await dados.transaction(async (trx: HelperDados) => {
      const l = await linhaTravada(trx, conta, p);
      if (!l) return;
      const agora = new Date();
      const sinal = iso(l.ultimo_sinal_em);
      const aberta = emQueda(l);
      if (!aberta && sinal && agora.getTime() - Date.parse(sinal) < SINAL_REGRAVAR_MS) return;
      const valores: Linha = { ultimo_sinal_em: agora.toISOString() };
      if (aberta) valores.fora_do_ar = quedas(l).map((q) => (q.ate === null ? { de: q.de, ate: agora.toISOString() } : q));
      await trx.atualizar('agentes_conta', Number(l.id), valores);
    });
  } catch (e) {
    console.warn(`[portal_corretor] sinal do ${NOME_PERSONA[p]} não gravado: ${(e as Error).message}`);
  }
}

/**
 * Conta uma resposta da persona no dia (no fuso da conta), dentro da transação da rota que a recebe, com a
 * linha travada. Abaixo do limite, soma 1 e devolve `ok`; no limite, não soma e devolve `ok: false`.
 */
export async function contarUso(trx: HelperDados, conta: number, p: Persona, fuso: string | undefined): Promise<{ ok: boolean; hoje: number; limite: number }> {
  // A linha já existe: o sinal da rota (middleware `persona`) a garantiu antes, fora desta transação.
  const l = await linhaTravada(trx, conta, p);
  if (!l) throw new Error(`a linha do ${NOME_PERSONA[p]} não existe (o sinal da rota não a criou)`);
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

/** `classificado_por.espera_desde`: quando a entrada passou a esperar o agente de agora (o início do prazo). */
export const esperaDesde = (a: Linha | null | undefined): string | null => iso(a?.classificado_por?.espera_desde);

/**
 * Num listener (conta explícita). Devolve se o lembrete ficou agendado: sem ele (sem `eventos`, ou o `agendar`
 * falhou), quem chamou trata a entrada na hora (`tratarSemLembreteDoSistema`), para nada ficar esperando sem prazo.
 */
export async function agendarLembreteDoSistema(ctx: Pick<ContextoListener, 'eventos'>, conta: number, acao_id: number): Promise<boolean> {
  if (!ctx.eventos) return false;
  try {
    await ctx.eventos.agendar('agente_parado', { acao_id }, { em: new Date(Date.now() + PRAZO_AGENTE_MS), conta_id: conta });
    return true;
  } catch (e) {
    console.warn(`[portal_corretor] lembrete do envelope ${acao_id} não agendado (conta ${conta}):`, (e as Error).message);
    return false;
  }
}

/** Numa rota (a conta é a do request). Devolve se ficou agendado; sem ele, a rota trata na hora (`tratarSemLembrete`). */
export async function agendarLembrete(req: Request, acao_id: number): Promise<boolean> {
  if (!req.eventos) return false;
  try {
    await req.eventos.agendar('agente_parado', { acao_id }, { em: new Date(Date.now() + PRAZO_AGENTE_MS) });
    return true;
  } catch (e) {
    console.warn(`[portal_corretor] lembrete do envelope ${acao_id} não agendado:`, (e as Error).message);
    return false;
  }
}

interface EventoConta {
  payload: Record<string, any>;
  conta_id?: number | string | null;
}

/** `lembrete`: o prazo venceu (agente fora do ar). `sem_lembrete`: o lembrete não pôde ser agendado. */
type Motivo = 'lembrete' | 'sem_lembrete';

/** Frase de "Por que parou" quando o lembrete não pôde ser agendado (a entrada vem na hora, sem prazo ao agente). */
export const motivoSemLembrete = (p: Persona, resto: string | null) =>
  `O ${NOME_PERSONA[p]} não foi acionado com prazo (lembrete não agendado): ${resto ?? 'a entrada veio a você.'}`.slice(0, 300);

interface Tratada {
  persona: Persona;
  estado: string;
  /** Início da queda: quando a entrada começou a esperar a persona. */
  de: string;
  /** Linha da persona em que a queda foi aberta nesta transação (publica o aviso). */
  aviso: number | null;
  /** A linha da persona não existia: a queda é aberta depois, com a linha criada fora desta transação. */
  semLinha: boolean;
}

/**
 * Trata o envelope que ainda espera um agente, dentro da transação de quem chama (§ 9.6). Idempotente: trava o
 * envelope DESTA conta e só age se ele ainda espera; no `lembrete`, só se a espera de agora já durou o prazo
 * (o lembrete de uma etapa anterior não faz nada). `a_classificar` volta ao que a regra por código já tinha
 * decidido na gravação (`classificado_por.se_parar`), com `classificado_por.nivel` = regra; `a_planejar`
 * mantém a classificação do Porteiro e vem ao corretor. Nunca executa: o estado final é `escalada` ou
 * `proposta` (nada fala com o cliente). No `lembrete`, abre a queda da persona com a linha dela travada.
 */
async function tratarEspera(trx: HelperDados, conta: number, acao: number, motivo: Motivo): Promise<Tratada | null> {
  const achado = (await trx.varrerTudo('acoes_agente', { filtros: { conta_id: conta, id: acao }, maximo: 1 }))[0];
  if (!achado || Number(achado.conta_id ?? conta) !== conta) return null;
  const a = await trx.buscar('acoes_agente', acao, { travar: true });
  if (!a || Number(a.conta_id ?? conta) !== conta) return null;
  if (a.estado !== 'a_classificar' && a.estado !== 'a_planejar') return null;
  const p: Persona | null = a.estado === 'a_classificar' ? 'porteiro' : a.destino === 'mensageiro' || a.destino === 'negociador' ? a.destino : null;
  if (!p) return null;
  const desde = esperaDesde(a);
  // B1: o prazo é da espera de agora. Sem `espera_desde` (registro anterior a ela), o lembrete vale.
  if (motivo === 'lembrete' && desde && Date.now() - Date.parse(desde) < PRAZO_AGENTE_MS - FOLGA_LEMBRETE_MS) return null;
  const sensibilidade = Array.isArray(a.sensibilidade) ? a.sensibilidade : [];
  const frase = motivo === 'lembrete' ? motivoForaDoAr : motivoSemLembrete;
  const marca = motivo === 'lembrete' ? { fora_do_ar: p } : { sem_lembrete: p };
  const { espera_desde: _espera, ...classificacao } = (a.classificado_por ?? {}) as Linha;
  let valores: Linha;
  if (a.estado === 'a_classificar') {
    const se = classificacao.se_parar ?? {};
    const estado = se.estado === 'proposta' ? 'proposta' : 'escalada';
    valores = {
      estado,
      por_que_parou: frase(p, typeof se.por_que_parou === 'string' ? se.por_que_parou : porQueParou({ tipo_acao: a.tipo_acao, sensibilidade })),
      classificado_por: { nivel: 'regra', ...(classificacao.regra ? { regra: classificacao.regra } : {}), ...marca },
    };
  } else {
    valores = {
      estado: 'escalada',
      por_que_parou: frase(p, porQueParou({ tipo_acao: a.tipo_acao, sensibilidade })),
      classificado_por: { ...classificacao, ...marca },
    };
  }
  valores.prazo_ate = iso(a.prazo_ate) ?? prazoDaUrgencia(a.urgencia ?? 'hoje', new Date(iso(a.recebido_em) ?? Date.now()));
  // A guarda leva o destino: a passagem do Mensageiro ao Negociador mantém `a_planejar` na mesma linha.
  const feita = await trx.atualizarSe('acoes_agente', acao, valores, a.estado === 'a_planejar' ? { estado: a.estado, destino: a.destino } : { estado: a.estado });
  if (!feita) return null;
  const de = new Date(Math.min(Date.now(), Date.parse(desde ?? iso(a.recebido_em) ?? new Date().toISOString()))).toISOString();
  const tratada: Tratada = { persona: p, estado: valores.estado, de, aviso: null, semLinha: false };
  if (motivo !== 'lembrete') return tratada;
  const l = await linhaTravada(trx, conta, p);
  if (!l) tratada.semLinha = true;
  else tratada.aviso = await abrirQueda(trx, l, de);
  return tratada;
}

/** Com a linha da persona já travada: abre o intervalo se não há um aberto. Devolve o id da linha se abriu. */
async function abrirQueda(trx: HelperDados, l: Linha, de: string): Promise<number | null> {
  const lista = quedas(l);
  if (lista.some((q) => q.ate === null)) return null;
  await trx.atualizar('agentes_conta', Number(l.id), { fora_do_ar: [...lista, { de, ate: null }].slice(-QUEDAS_GUARDADAS) });
  return Number(l.id);
}

/**
 * Hora do lembrete (§ 9.6): trata o envelope que ainda espera o agente há o prazo inteiro (`tratarEspera`). A
 * queda da persona abre um intervalo e avisa uma vez (`agente_fora_do_ar`), só por quem a abriu.
 */
export async function aoAgenteParado(evento: EventoConta, ctx: ContextoListener): Promise<void> {
  const conta = evento.conta_id ? Number(evento.conta_id) : null;
  const acao = Number(evento.payload?.acao_id);
  if (!conta || !Number.isInteger(acao) || acao <= 0 || !ctx.dados?.comConta) return;
  const t = (await ctx.dados.comConta(conta, (trx: HelperDados) => tratarEspera(trx, conta, acao, 'lembrete'))) as Tratada | null;
  if (!t) return;
  let aviso = t.aviso;
  if (t.semLinha) {
    // A persona nunca deu sinal nesta conta: a linha nasce fora da transação, e a queda abre travando-a.
    try {
      await garantirLinhaDoSistema(ctx, conta, t.persona);
      aviso = (await ctx.dados.comConta(conta, async (trx: HelperDados) => {
        const l = await linhaTravada(trx, conta, t.persona);
        return l ? abrirQueda(trx, l, t.de) : null;
      })) as number | null;
    } catch (e) {
      console.warn(`[portal_corretor] queda do ${NOME_PERSONA[t.persona]} não registrada (conta ${conta}):`, (e as Error).message);
    }
  }
  if (aviso) await publicarDoSistema(ctx, conta, 'agente_fora_do_ar', { agente_id: aviso });
}

/** Sem lembrete agendado, num listener: a entrada vem ao corretor na hora (pela regra; nada fala com o cliente). */
export async function tratarSemLembreteDoSistema(ctx: Pick<ContextoListener, 'dados'>, conta: number, acao: number): Promise<string | null> {
  if (!ctx.dados?.comConta) {
    console.warn(`[portal_corretor] envelope ${acao} sem lembrete e sem dados para tratá-lo (conta ${conta})`);
    return null;
  }
  const t = (await ctx.dados.comConta(conta, (trx: HelperDados) => tratarEspera(trx, conta, acao, 'sem_lembrete'))) as Tratada | null;
  return t?.estado ?? null;
}

/** Sem lembrete agendado, numa rota (`req.dados`, já restrito à conta): o mesmo tratamento, na hora. */
export async function tratarSemLembrete(dados: HelperDados, conta: number, acao: number): Promise<string | null> {
  const t = (await dados.transaction((trx: HelperDados) => tratarEspera(trx, conta, acao, 'sem_lembrete'))) as Tratada | null;
  return t?.estado ?? null;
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
