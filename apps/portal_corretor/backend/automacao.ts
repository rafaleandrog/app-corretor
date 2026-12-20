import '@urbiverso/sdk/express';
import { Router, type Request } from 'express';
import type { ContextoListener, HelperDados } from '@urbiverso/sdk';
import {
  chaveNegocio,
  chaveProposta,
  chaveSemResposta,
  LIMITE_POR_CONTA,
  regraAtiva,
  regraDoCatalogo,
  REGRAS,
  tituloPosVenda,
  tituloPropostaVencendo,
  tituloSemResposta,
  validarAlteracaoRegra,
  type ChaveRegra,
  type Regra,
} from '../comum/automacao';
import { CONFIGURACOES_PADRAO } from '../comum/conta';
import { iso } from '../comum/funil';
import { assincrono, erro, guardarCorretor, salvarUnico } from './acesso';
import { publicarDoSistema } from './eventos';
import { encerrada } from './negociacao';
import { chaveDaRotina, classificarPorRegra, limiteDaRetencao, tituloDaAcao, type EntradaRegra } from '../comum/envelope';
import { diaCivil } from '../comum/fuso';
import { gravarEnvelope, marca, publicarEntradas } from './envelope';

// Regras prontas de automação (#284, M3; Estado da Arte § 8). Cinco regras fixas, ligadas ou não por
// conta (`regras_automacao`; linha ausente = padrão do catálogo em `comum/automacao.ts`). Cada regra
// cria uma tarefa (`atividades` com `regra_chave` e `regra_alvo`) e, quando cabe, um aviso; nunca manda
// nada ao cliente. A tarefa nasce uma vez por chave (`regra_alvo`): a que o corretor apagou ou fez não
// volta, porque a linha removida continua no índice único.

type Linha = Record<string, any>;
const DIA = 86400e3;

/** Notificação do lead novo abre o Hoje. */
export const ROTA_HOJE = '?aba=hoje';

/**
 * Linhas de regra e configuração da conta. Num `comConta` do sistema a leitura enxerga todas as contas,
 * então `conta` filtra; numa rota (`req.dados`), a conta ativa já recorta e `conta` fica `null`.
 */
export async function lerRegras(dados: HelperDados, conta: number | null) {
  const daConta = conta ? { conta_id: conta } : {};
  const [linhas, configs] = await Promise.all([
    dados.varrerTudo('regras_automacao', { filtros: daConta, maximo: 50 }),
    dados.varrerTudo('configuracoes_conta', { filtros: { ...daConta, chave: 'conta' }, maximo: 1 }),
  ]);
  const config = configs[0] ?? null;
  return { linhas, config, estado: (chave: ChaveRegra) => regraAtiva(linhas, config, chave) };
}

/** Quem recebe a tarefa: o responsável do contato; sem ele, o primeiro corretor ativo da conta. */
async function responsavel(dados: HelperDados, conta: number, contato: Linha | null, sugerido?: unknown): Promise<number | null> {
  const direto = Number(contato?.responsavel_id ?? sugerido);
  if (Number.isInteger(direto) && direto > 0) return direto;
  const perfis = await dados.varrerTudo('perfis_corretor', { filtros: { conta_id: conta }, maximo: 200 });
  return perfis.find((p) => p.ativo !== false)?.usuario_id ?? null;
}

export interface TarefaDeRegra {
  regra: ChaveRegra;
  alvo: string;
  contato_id: number | null;
  negocio_id?: number | null;
  titulo: string;
  quando: string;
  responsavel_id: number;
  resultado?: string | null;
}

/**
 * Cria a tarefa da regra, uma vez por (`regra_chave`, `regra_alvo`): se já existe uma — pendente, feita
 * ou removida —, não cria e devolve `null`. A leitura inclui as removidas (`removidos: 'incluir'`), e o
 * único do schema segura a corrida de duas execuções: a segunda toma 23505, a transação volta e a
 * reentrega (listener) ou a manhã seguinte (rotina) acha a tarefa e não cria outra.
 */
export async function criarTarefaDeRegra(dados: HelperDados, conta: number, t: TarefaDeRegra): Promise<Linha | null> {
  const ja = await dados.varrerTudo('atividades', { filtros: { conta_id: conta, regra_chave: t.regra, regra_alvo: t.alvo }, removidos: 'incluir', maximo: 1 });
  if (ja.length) return null;
  return dados.criar('atividades', {
    tipo: 'tarefa', titulo: t.titulo.slice(0, 200), contato_id: t.contato_id, negocio_id: t.negocio_id ?? null, responsavel_id: t.responsavel_id,
    quando: t.quando, status: 'pendente', criada_por_agente: false, regra_chave: t.regra, regra_alvo: t.alvo.slice(0, 80),
    ...(t.resultado ? { resultado: t.resultado } : {}),
  });
}

/**
 * O envelope da tarefa que uma regra pronta acabou de criar (B8, § 7): `lembrar`, feito pela rotina, com a
 * tarefa no efeito (o Desfazer a cancela). Chave `rotina + regra + alvo + dia`: a mesma tarefa não gera dois.
 */
export async function envelopeDaTarefa(trx: HelperDados, conta: number, t: Linha, regra: ChaveRegra, alvo: string, entrada: EntradaRegra, titulo: string, agora = new Date()) {
  const atividade = await marca(trx, 'atividades', Number(t.id));
  return gravarEnvelope(trx, conta, {
    chave: chaveDaRotina(regra, alvo, diaCivil(agora, 'America/Sao_Paulo')), agente: 'rotina', canal: 'rotina', classificacao: classificarPorRegra(entrada), nivel: 'rotina', regra,
    titulo: tituloDaAcao('lembrar', titulo), remetente: { papel: 'rotina' }, evento_fonte: { tipo: regra === 'pos_venda' ? 'negocio_ganho' : 'regras_diarias', id: null },
    refs: { atividade_id: Number(t.id), contato_id: Number(t.contato_id) || null, negocio_id: Number(t.negocio_id) || null }, entrada_ref: { tabela: 'atividades', id: Number(t.id) },
    efeito: atividade ? { atividade: { ...atividade, quando: iso(t.quando) } } : null, recebido_em: agora,
  });
}

/**
 * Retenção (F10): o envelope com mais de 12 meses perde o texto (resumo, título, sugestão, por que parou e
 * efeito) e mantém o resto da linha: verbo, estado, datas, remetente, origem, refs e entrada_ref
 * (marcada com `texto_apagado_em`). Até 500 por conta por dia; o resto, amanhã.
 */
export async function aposentarTextos(trx: HelperDados, conta: number, agora = new Date()): Promise<number> {
  const velhos = await trx.listar('acoes_agente', {
    filtros: { conta_id: conta, 'recebido_em[lt]': limiteDaRetencao(agora), 'texto_apagado_em[nulo]': 'true' }, ordenar: 'recebido_em', ordem: 'asc', por_pagina: 500,
  });
  for (const a of velhos.dados) {
    await trx.atualizar('acoes_agente', Number(a.id), { resumo: null, titulo: null, sugestao: null, por_que_parou: null, efeito: null, texto_apagado_em: agora.toISOString() });
  }
  return velhos.dados.length;
}

/** Quantos dias o texto de uma conversa colada que ninguém confirmou fica guardado (B15). */
export const DIAS_DO_TEXTO_COLADO = 30;

/**
 * A conversa colada que o corretor não confirmou perde o texto depois de `DIAS_DO_TEXTO_COLADO` dias (é texto
 * de terceiro): a linha fica, marcada com `texto_apagado_em`. Até 500 por conta por dia.
 */
export async function apagarTextosColados(trx: HelperDados, conta: number, agora = new Date()): Promise<number> {
  const limite = new Date(agora.getTime() - DIAS_DO_TEXTO_COLADO * 86_400_000).toISOString();
  const velhas = await trx.listar('entradas_coladas', { filtros: { conta_id: conta, 'criado_em[lt]': limite, 'texto_apagado_em[nulo]': 'true' }, ordenar: 'id', ordem: 'asc', por_pagina: 500 });
  for (const e of velhas.dados) await trx.atualizar('entradas_coladas', Number(e.id), { texto: null, texto_apagado_em: agora.toISOString() });
  return velhas.dados.length;
}

// ---------- Regras 2 e 4: a rotina diária ----------

interface DaConta {
  criadas: number;
  ignoradas: number;
  adiadas: number;
  avisos: { proposta_id: number; negociacao_id: number; quando: string }[];
  /** Envelopes que nasceram (B8): `entrada_recebida` sai depois do commit. */
  novas: number[];
}

const nomeDe = (c: Linha | undefined) => (c && !c.anonimizado_em && c.nome ? String(c.nome) : 'cliente');

/** As regras diárias de uma conta, numa transação dela (`comConta`). Toda leitura filtra a conta. */
export async function regrasDaConta(trx: HelperDados, conta: number, agora = new Date()): Promise<DaConta> {
  const r: DaConta = { criadas: 0, ignoradas: 0, adiadas: 0, avisos: [], novas: [] };
  const { estado } = await lerRegras(trx, conta);
  const agoraIso = agora.toISOString();
  const cabe = () => r.criadas < LIMITE_POR_CONTA;

  const sem = estado('sem_resposta');
  if (sem.ativa && sem.dias) {
    const etapas = await trx.varrerTudo('etapas_funil', { filtros: { conta_id: conta, tipo: 'aberta' }, maximo: 500 });
    const negocios = etapas.length
      ? await trx.varrerTudo('negocios', { filtros: { conta_id: conta, etapa_id: etapas.map((e) => e.id).join(','), 'ganho_em[nulo]': 'true', 'perdido_em[nulo]': 'true' }, maximo: 50000 })
      : [];
    const ids = [...new Set(negocios.map((n) => Number(n.contato_id)).filter(Boolean))];
    const contatos = ids.length ? await trx.varrerTudo('contatos', { filtros: { conta_id: conta, id: ids.join(',') }, maximo: 50000 }) : [];
    const limite = new Date(agora.getTime() - sem.dias * DIA).toISOString();
    const referencia = (c: Linha) => iso(c.ultimo_contato_em) ?? iso(c.criado_em) ?? '';
    // Os mais antigos primeiro: com o teto do dia, quem está calado há mais tempo entra antes.
    const calados = contatos.filter((c) => !c.anonimizado_em && referencia(c) && referencia(c) < limite).sort((a, b) => referencia(a).localeCompare(referencia(b)));
    const negocioDe = new Map<number, Linha>();
    for (const n of negocios) if (!negocioDe.has(Number(n.contato_id))) negocioDe.set(Number(n.contato_id), n);
    for (const c of calados) {
      if (!cabe()) {
        r.adiadas++;
        continue;
      }
      const dono = await responsavel(trx, conta, c);
      if (!dono) continue;
      const alvo = chaveSemResposta(Number(c.id), c.ultimo_contato_em, c.criado_em);
      const t = await criarTarefaDeRegra(trx, conta, {
        regra: 'sem_resposta', alvo, contato_id: Number(c.id),
        negocio_id: Number(negocioDe.get(Number(c.id))?.id) || null, titulo: tituloSemResposta(nomeDe(c)), quando: agoraIso, responsavel_id: dono,
      });
      if (t) {
        r.criadas++;
        const e = await envelopeDaTarefa(trx, conta, t, 'sem_resposta', alvo, { evento: 'rotina', regra: 'sem_resposta' }, 'retomar o cliente sem resposta', agora);
        if (e.nova) r.novas.push(Number(e.linha.id));
      } else r.ignoradas++;
    }
  }

  const pv = estado('proposta_vencendo');
  if (pv.ativa && pv.dias) {
    const ate = new Date(agora.getTime() + pv.dias * DIA).toISOString();
    const propostas = await trx.varrerTudo('propostas', {
      filtros: { conta_id: conta, estado: 'registrada,enviada', 'validade_ate[gte]': agoraIso, 'validade_ate[lt]': ate }, ordenar: 'validade_ate', ordem: 'asc', maximo: 5000,
    });
    const nids = [...new Set(propostas.map((p) => Number(p.negociacao_id)))];
    const negociacoes = nids.length ? await trx.varrerTudo('negociacoes', { filtros: { conta_id: conta, id: nids.join(',') }, maximo: 5000 }) : [];
    const negociacao = new Map(negociacoes.map((n) => [Number(n.id), n]));
    const cids = [...new Set(negociacoes.map((n) => Number(n.contato_id)).filter(Boolean))];
    const contatos = cids.length ? await trx.varrerTudo('contatos', { filtros: { conta_id: conta, id: cids.join(',') }, maximo: 5000 }) : [];
    const contato = new Map(contatos.map((c) => [Number(c.id), c]));
    for (const p of propostas) {
      const n = negociacao.get(Number(p.negociacao_id));
      if (!n || encerrada(n)) continue;
      if (!cabe()) {
        r.adiadas++;
        continue;
      }
      const c = contato.get(Number(n.contato_id));
      const dono = await responsavel(trx, conta, c ?? null, n.responsavel_id);
      if (!dono) continue;
      const t = await criarTarefaDeRegra(trx, conta, {
        regra: 'proposta_vencendo', alvo: chaveProposta(Number(p.id)), contato_id: c ? Number(c.id) : null, negocio_id: Number(n.negocio_id) || null,
        titulo: tituloPropostaVencendo(nomeDe(c), p.validade_ate), quando: agoraIso, responsavel_id: dono,
      });
      if (t) {
        r.criadas++;
        const e = await envelopeDaTarefa(trx, conta, t, 'proposta_vencendo', chaveProposta(Number(p.id)), { evento: 'rotina', regra: 'proposta_vencendo' }, 'proposta perto de vencer', agora);
        if (e.nova) r.novas.push(Number(e.linha.id));
      } else r.ignoradas++;
      // O aviso sai enquanto a proposta não tem o marcador de publicação (#319): o da tarefa que nasceu agora
      // e o de uma execução anterior cuja publicação falhou (a tarefa já existe, o marcador ficou vazio).
      if (!p.aviso_vencimento_em) r.avisos.push({ proposta_id: Number(p.id), negociacao_id: Number(n.id), quando: diaCivilSp(iso(p.validade_ate)) });
    }
  }
  return r;
}

/** Dia civil (AAAA-MM-DD) em America/Sao_Paulo, o mesmo fuso que `tituloPropostaVencendo` usa (`dataBr`, comum/automacao.ts). Ausente ou inválida: como antes, o corte do ISO. */
function diaCivilSp(valor: string | null): string {
  if (!valor) return '';
  const d = new Date(valor);
  return Number.isNaN(d.getTime()) ? valor.slice(0, 10) : d.toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' });
}

/**
 * Publica os avisos `proposta_vencendo` de uma conta, depois do commit das tarefas, e grava o marcador
 * `propostas.aviso_vencimento_em` de cada um que saiu (#319). O evento sai primeiro e o marcador só depois
 * (como em `autorizacao_vencendo`): evento recusado fica sem marcador e a próxima execução tenta de novo;
 * marcador que falhar depois do evento repete o aviso no dia seguinte, o erro mais barato dos dois.
 */
async function publicarAvisos(ctx: ContextoListener, conta: number, avisos: DaConta['avisos'], falhas: string[]): Promise<number> {
  let publicados = 0;
  for (const aviso of avisos) {
    try {
      if (!(await publicarDoSistema(ctx, conta, 'proposta_vencendo', aviso))) {
        falhas.push(`conta ${conta}: evento proposta_vencendo recusado (proposta ${aviso.proposta_id})`);
        continue;
      }
      const marcada = await ctx.dados!.comConta!(conta, (trx) => trx.atualizar('propostas', aviso.proposta_id, { aviso_vencimento_em: new Date().toISOString() }));
      if (!marcada) throw new Error(`proposta ${aviso.proposta_id} não encontrada ao marcar o aviso`);
      publicados++;
    } catch (e) {
      falhas.push(`conta ${conta}: ${(e as Error).message}`);
    }
  }
  return publicados;
}

/**
 * Rotina `regras_diarias` (manifesto `rotinas`, diária; o horário é do admin da instância). Uma conta
 * por vez, numa transação dela: a falha de uma não impede as outras e aparece no resultado. O aviso
 * `proposta_vencendo` sai depois do commit, uma vez por proposta (o marcador `aviso_vencimento_em`), e
 * a publicação que falhou é tentada de novo na execução seguinte.
 */
export async function regrasDiarias(ctx: ContextoListener) {
  if (!ctx.dados?.comConta) return { ok: true, resultado: { resumo: 'sem dados', criadas: 0, ignoradas: 0, adiadas: 0, avisos: 0, falhas: [] as string[] } };
  const contas = ctx.contas ? await ctx.contas.listarAtivas() : [];
  let criadas = 0;
  let ignoradas = 0;
  let adiadas = 0;
  let avisos = 0;
  const falhas: string[] = [];
  for (const { id: conta } of contas) {
    try {
      const r = (await ctx.dados.comConta(conta, (trx) => regrasDaConta(trx, conta))) as DaConta;
      await publicarEntradas(ctx, conta, r.novas);
      criadas += r.criadas;
      ignoradas += r.ignoradas;
      adiadas += r.adiadas;
      avisos += await publicarAvisos(ctx, conta, r.avisos, falhas);
    } catch (e) {
      falhas.push(`conta ${conta}: ${(e as Error).message}`);
    }
    // A retenção tem transação própria: a falha dela não desfaz as tarefas do dia nem os avisos, e a das regras não a impede.
    try {
      await ctx.dados.comConta(conta, async (trx) => { await aposentarTextos(trx, conta); await apagarTextosColados(trx, conta); });
    } catch (e) {
      falhas.push(`conta ${conta}: retenção dos envelopes: ${(e as Error).message}`);
    }
  }
  const resumo = `${criadas} tarefa(s) criada(s) pelas regras prontas${adiadas ? `, ${adiadas} para amanhã (limite do dia)` : ''}${falhas.length ? `; ${falhas.length} falha(s)` : ''}`;
  return {
    ok: falhas.length === 0,
    resultado: { resumo, criadas, ignoradas, adiadas, avisos, falhas },
    ...(falhas.length ? { erro: falhas.join('; ').slice(0, 1000) } : {}),
  };
}

// ---------- Regra 5: pós-venda (listener de `negocio_ganho`) ----------

interface EventoConta {
  id?: number;
  payload: Record<string, any>;
  conta_id?: number | string | null;
}

/** Negócio ganho com a regra ligada: tarefa "Pedir indicação e depoimento" para N dias depois do ganho. */
export async function aoNegocioGanho(evento: EventoConta, ctx: ContextoListener) {
  const conta = evento.conta_id ? Number(evento.conta_id) : null;
  if (!conta || !ctx.dados?.comConta) return;
  let novas: number[] = [];
  await ctx.dados.comConta(conta, async (trx) => {
    novas = [];
    const regra = (await lerRegras(trx, conta)).estado('pos_venda');
    if (!regra.ativa) return;
    const negocio = (await trx.varrerTudo('negocios', { filtros: { conta_id: conta, id: Number(evento.payload.negocio_id) }, maximo: 1 }))[0];
    const ganho = iso(negocio?.ganho_em);
    if (!negocio || !ganho) return;
    const contato = negocio.contato_id ? (await trx.varrerTudo('contatos', { filtros: { conta_id: conta, id: Number(negocio.contato_id) }, maximo: 1 }))[0] : undefined;
    const dono = await responsavel(trx, conta, contato ?? null, negocio.responsavel_id);
    if (!dono) return;
    const t = await criarTarefaDeRegra(trx, conta, {
      regra: 'pos_venda', alvo: chaveNegocio(Number(negocio.id)), contato_id: contato ? Number(contato.id) : null, negocio_id: Number(negocio.id),
      titulo: tituloPosVenda(nomeDe(contato)), quando: new Date(Date.parse(ganho) + (regra.dias ?? 0) * DIA).toISOString(), responsavel_id: dono,
    });
    if (!t) return;
    const e = await envelopeDaTarefa(trx, conta, t, 'pos_venda', chaveNegocio(Number(negocio.id)), { evento: 'negocio_ganho' }, 'pedir indicação e depoimento');
    if (e.nova) novas.push(Number(e.linha.id));
  });
  await publicarEntradas(ctx, conta, novas);
}

// ---------- Rotas (Ajustes › Funil e abordagens, P21) ----------

export const automacaoRotas: Router = Router();
guardarCorretor(automacaoRotas, ['/automacoes']);

/** Quantas vezes a regra disparou nos últimos 30 dias e a última vez (tarefas, inclusive as apagadas). */
async function disparos(dados: HelperDados, regra: Regra, horasVisita: number) {
  const desde = new Date(Date.now() - 30 * DIA).toISOString();
  if (regra.chave === 'visita_lembrete') {
    // O lembrete não cria tarefa: conta as visitas já lembradas. A hora do disparo é estimada pela hora da
    // visita menos o prazo de hoje (o prazo pode ter mudado depois; é só a linha informativa da tela).
    const prazo = (horasVisita || 24) * 3600e3;
    const lembradas = await dados.varrerTudo('atividades', { filtros: { tipo: 'visita', 'lembrete_enviado_para[nulo]': 'false' }, removidos: 'incluir', maximo: 50000 });
    const momentos = lembradas.map((a) => Date.parse(iso(a.lembrete_enviado_para) ?? '') - prazo).filter((t) => Number.isFinite(t) && t <= Date.now());
    const ultimo = momentos.length ? Math.max(...momentos) : null;
    return { ultimo_disparo_em: ultimo ? new Date(ultimo).toISOString() : null, disparos_30d: momentos.filter((t) => t >= Date.parse(desde)).length };
  }
  const [ultima, recentes] = await Promise.all([
    dados.listar('atividades', { filtros: { regra_chave: regra.chave }, ordenar: 'criado_em', ordem: 'desc', por_pagina: 1, removidos: 'incluir' }),
    dados.listar('atividades', { filtros: { regra_chave: regra.chave, 'criado_em[gte]': desde }, por_pagina: 1, removidos: 'incluir' }),
  ]);
  return { ultimo_disparo_em: iso(ultima.dados[0]?.criado_em), disparos_30d: recentes.total };
}

async function regraParaTela(dados: HelperDados, regras: Awaited<ReturnType<typeof lerRegras>>, regra: Regra) {
  const e = regras.estado(regra.chave);
  const horas = Number(regras.config?.lembrete_visita_horas ?? CONFIGURACOES_PADRAO.lembrete_visita_horas);
  return {
    chave: regra.chave, titulo: regra.titulo, descricao: regra.descricao, ativa: e.ativa, dias: e.dias, dias_min: regra.dias_min, dias_max: regra.dias_max,
    unidade: regra.unidade, padrao_ativa: regra.padrao_ativa, quando: regra.quando, ...(await disparos(dados, regra, horas)),
  };
}

automacaoRotas.get(
  '/automacoes',
  assincrono(async (req: Request, res) => {
    const dados = req.dados!;
    const regras = await lerRegras(dados, null);
    res.json({ regras: await Promise.all(REGRAS.map((r) => regraParaTela(dados, regras, r))) });
  }),
);

automacaoRotas.put(
  '/automacoes/:chave',
  assincrono(async (req: Request, res) => {
    const regra = regraDoCatalogo(req.params.chave);
    if (!regra) return erro(res, 404, 'NAO_ENCONTRADO', 'Regra não encontrada.');
    const v = validarAlteracaoRegra(regra, (req.body ?? {}) as Record<string, unknown>);
    if (!v.ok) return erro(res, 422, 'DADOS_INVALIDOS', 'Confira a regra.', v.erros);
    const dados = req.dados!;
    const atual = (await lerRegras(dados, null)).estado(regra.chave);
    const ativa = v.dados.ativa ?? atual.ativa;
    const dias = v.dados.dias ?? atual.dias;
    if (regra.chave === 'visita_lembrete') {
      // Desligada, as horas não se guardam (#319): o campo fica desabilitado na tela, e a rota recusa o número.
      if (!ativa && v.dados.dias !== undefined) return erro(res, 422, 'DADOS_INVALIDOS', 'Confira a regra.', ['Ligue a regra Visita marcada para ajustar as horas.']);
      // A visita marcada é o lembrete que já existia: liga, desliga e as horas ficam na configuração da conta
      // (0 = desligado). Só esse campo muda; os outros prazos da conta ficam como estão.
      await salvarUnico(dados, 'configuracoes_conta', { chave: 'conta' }, { lembrete_visita_horas: ativa ? (dias || regra.padrao_dias!) : 0 });
    } else {
      await salvarUnico(dados, 'regras_automacao', { chave: regra.chave }, { ativa, dias: regra.padrao_dias === null ? null : dias });
    }
    res.json(await regraParaTela(dados, await lerRegras(dados, null), regra));
  }),
);
