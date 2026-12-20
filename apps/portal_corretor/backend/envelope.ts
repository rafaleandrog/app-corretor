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
import { ENCERRADOS } from '../comum/negociacao';
import { exigePassagem, sanearResposta, validarMovimento, type Garantia, type RespostaNegociador } from '../comum/negociador';
import { publicarDoSistema } from './eventos';
import { negociadorDeForaAtivo } from './negociador-persona';
import { agendarLembreteDoSistema, marcarEsperando, porteiroConectado, tirarEsperando, tratarSemLembreteDoSistema } from './agente-parado';
import { paraMotor, paraResumo } from './negociacao';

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
  /**
   * `negociar`: o movimento que o Negociador quer fazer, no formato da resposta do motor (10.9.8,
   * `RespostaNegociador`: `movimento`, `contraproposta`, `mensagem`, `passar_ao_corretor`). É saneado por
   * `sanearResposta` e passa pelas 7 garantias (`validarMovimento`) contra o mandato e as propostas que o
   * backend lê de `refs.negociacao_id`; nada do mandato vem do agente. `teto_estimado_comprador_c`, se vier,
   * entra nos gatilhos de passagem como no motor (senão vale o da negociação).
   */
  movimento?: Partial<Pick<RespostaNegociador, 'movimento' | 'contraproposta' | 'mensagem' | 'passar_ao_corretor' | 'teto_estimado_comprador_c'>> | null;
  /**
   * `negociar`: o texto que o cliente mandou NESTA entrada, lido pelo backend que chama (a rota que recebe a
   * entrada), nunca o que o agente diz que o cliente escreveu. Os gatilhos de passagem de 10.9.5
   * (`exigePassagem`) são avaliados com ele; `''` = a entrada não trouxe texto. Sem ele (`null` ou ausente)
   * os gatilhos não podem ser conferidos e nada sai sozinho. Não é gravado no envelope (§ 4.2).
   */
  mensagem_cliente?: string | null;
}

export type Plano = { estado: string; por_que_parou: string | null; aprovado_por_id: number | null };

/** Lê a negociação da conta (nunca de outra) e a trava na transação, como o motor faz antes de decidir. */
export async function negociacaoDaConta(trx: HelperDados, conta: number, negociacao_id: number | null | undefined, travar: boolean): Promise<Linha | null> {
  const id = Number(negociacao_id);
  if (!negociacao_id || !Number.isInteger(id) || id <= 0) return null;
  const n = (await trx.varrerTudo('negociacoes', { filtros: { conta_id: conta, id }, maximo: 1 }))[0];
  if (!n || !travar) return n ?? null;
  const viva = await trx.buscar('negociacoes', id, { travar: true });
  return viva && Number(viva.conta_id ?? conta) === conta ? viva : null;
}

/**
 * O que a conta diz de `negociar` naquela negociação, lido do banco dentro da transação (nunca do agente):
 * aberta e com a IA, mandato vigente da própria negociação, autonomia "faz sozinho" com autorização do
 * proprietário, e o movimento passado pelas MESMAS validações do motor do Negociador: as 7 garantias de
 * 10.9.7 (`validarMovimento`, envio automático pelo portal) e os gatilhos de passagem de 10.9.5
 * (`exigePassagem`). Devolve só booleanos e nomes de garantia: recuo, alvo e BATNA não saem desta função.
 */
async function condicaoNegociar(
  trx: HelperDados,
  conta: number,
  negociacao_id: number | null | undefined,
  bruto: NovoEnvelope['movimento'],
  mensagem_cliente: string | null | undefined,
): Promise<CondicaoNegociar | null> {
  const n = await negociacaoDaConta(trx, conta, negociacao_id, true);
  if (!n) return null;
  const linhaMandato = n.mandato_id ? (await trx.varrerTudo('mandatos_negociacao', { filtros: { conta_id: conta, id: Number(n.mandato_id) }, maximo: 1 }))[0] : null;
  // Mandato de outra negociação não vale (o mesmo cuidado de `mandatoVigente`).
  const mandato = linhaMandato && Number(linhaMandato.negociacao_id) === Number(n.id) ? paraMotor(linhaMandato) : null;
  const propostas = (await trx.varrerTudo('propostas', { filtros: { conta_id: conta, negociacao_id: Number(n.id) }, ordenar: 'id', ordem: 'asc', maximo: 500 })).map(paraResumo);
  const hoje = diaCivil(new Date(), 'America/Sao_Paulo');
  const conduzida_pela_ia = n.conduzida_por === 'ia' && !(ENCERRADOS as readonly string[]).includes(String(n.estado)) && !['pausada', 'aguardando_proprietario'].includes(String(n.estado));
  const base = {
    conduzida_pela_ia,
    mandato_vigente: !!mandato && mandato.validade >= hoje,
    autonomia_faz_sozinho: mandato?.autonomia === 'faz_sozinho',
    autorizacao_proprietario: !!mandato?.autorizacao_proprietario,
  };
  // A mensagem só vale se o chamador a deu (string); sem ela os gatilhos de 10.9.5 não são conferidos.
  const mensagem_cliente_conferida = typeof mensagem_cliente === 'string';
  if (!bruto || typeof bruto !== 'object') return { ...base, movimento: false, garantias_ok: false, mensagem_cliente_conferida, contraproposta_com_valor: false };
  const resposta = sanearResposta(bruto);
  const validacao = validarMovimento(resposta, mandato, propostas, { hoje, canal: 'portal', automatico: true });
  // Como o motor (executarMotor): a mensagem real do cliente e a estimativa nova do teto, se veio.
  const teto_c = resposta.teto_estimado_comprador_c ?? n.teto_estimado_comprador_c;
  const passagem = exigePassagem({ resposta, mensagem_cliente: mensagem_cliente_conferida ? mensagem_cliente : null, mandato, propostas, teto_estimado_c: teto_c, hoje });
  const valor = resposta.contraproposta?.valor_c;
  return {
    ...base,
    movimento: true,
    mensagem_cliente_conferida,
    // Sozinho, só contraproposta com valor (o `enviaSozinho` do motor); texto livre da IA passa pelo corretor.
    contraproposta_com_valor: resposta.movimento === 'contraproposta' && typeof valor === 'number' && valor > 0,
    aceite: resposta.movimento === 'resumir_acordo',
    passa_ao_corretor: validacao.passa_ao_corretor || resposta.passar_ao_corretor || passagem.length > 0,
    abaixo_do_recuo: !!mandato && typeof valor === 'number' && valor < mandato.recuo_c,
    garantias_ok: validacao.ok,
    garantias_barradas: validacao.verificacoes.filter((v) => !v.ok).map((v) => v.garantia as Garantia),
  };
}

const idValido = (v: unknown): number | null => {
  const id = Number(v);
  return v !== null && v !== undefined && Number.isInteger(id) && id > 0 ? id : null;
};
export const aberta = (n: Linha | null | undefined) => !!n && !(ENCERRADOS as readonly string[]).includes(String(n.estado));

/** Os contatos e o negócio que identificam o cliente do envelope (ids válidos, sem repetir). */
export function idsDoCliente(e: Pick<NovoEnvelope, 'refs' | 'remetente'>, extra: Linha | null = null): [string, number][] {
  const brutos: [string, number | null][] = [
    ['negocio_id', idValido(e.refs?.negocio_id)],
    ['contato_id', idValido(e.refs?.contato_id)],
    ['contato_id', idValido(e.remetente?.contato_id)],
    ['negocio_id', idValido(extra?.negocio_id)],
    ['contato_id', idValido(extra?.contato_id)],
  ];
  const vistos = new Set<string>();
  return brutos.filter((par): par is [string, number] => {
    if (!par[1] || vistos.has(`${par[0]}:${par[1]}`)) return false;
    vistos.add(`${par[0]}:${par[1]}`);
    return true;
  });
}

interface SituacaoDoCliente {
  /** O cliente tem negociação da conta em andamento (§ 5.2 regra 3, um atendente por vez). */
  em_andamento: boolean;
  /** `refs.negociacao_id` aponta para negociação da conta ENCERRADA e o cliente não tem outra ativa. */
  encerrada_sem_ativa: boolean;
}

/**
 * O cliente deste envelope tem negociação da conta em andamento? (§ 5.2 regra 3, um atendente por vez.) O
 * cliente é achado por todo campo que o identifica nos envelopes: a negociação (`refs.negociacao_id`), o
 * negócio (`refs.negocio_id`, `negociacoes.negocio_id`) e o contato (`refs.contato_id` e
 * `remetente.contato_id`, `negociacoes.contato_id`). Quando `refs.negociacao_id` aponta para negociação
 * encerrada, a ativa do mesmo cliente é procurada também pelo contato e pelo negócio DAQUELA negociação; sem
 * nenhuma ativa, `encerrada_sem_ativa` (a ação não executa sozinha). Toda leitura é filtrada pela conta:
 * negociação de outra conta com o mesmo número não conta.
 */
async function situacaoDoCliente(trx: HelperDados, conta: number, e: NovoEnvelope): Promise<SituacaoDoCliente> {
  const nid = idValido(e.refs?.negociacao_id);
  const citada = nid ? await negociacaoDaConta(trx, conta, nid, false) : null;
  if (aberta(citada)) return { em_andamento: true, encerrada_sem_ativa: false };
  for (const [coluna, id] of idsDoCliente(e, citada)) {
    const linhas = await trx.varrerTudo('negociacoes', { filtros: { conta_id: conta, [coluna]: id }, maximo: 500 });
    if (linhas.some((n) => Number(n.conta_id ?? conta) === conta && aberta(n))) return { em_andamento: true, encerrada_sem_ativa: false };
  }
  return { em_andamento: false, encerrada_sem_ativa: !!citada };
}

/**
 * O cliente deste envelope tem negócio aberto na conta? "Negócio aberto" é o mesmo critério do CRM ao
 * remover o contato (`backend/crm.ts`, `NEGOCIO_ABERTO`): linha viva de `negocios` sem `ganho_em` nem
 * `perdido_em` (o removido não conta). O cliente é achado pelos mesmos campos de `situacaoDoCliente`
 * (`refs.negocio_id`, `refs.contato_id`, `remetente.contato_id` e o contato e o negócio da negociação de
 * `refs.negociacao_id`). Toda leitura é filtrada pela conta.
 */
export async function clienteComNegocioAberto(trx: HelperDados, conta: number, e: Pick<NovoEnvelope, 'refs' | 'remetente'>): Promise<boolean> {
  const citada = await negociacaoDaConta(trx, conta, e.refs?.negociacao_id, false);
  for (const [coluna, id] of idsDoCliente(e, citada)) {
    const filtros = { conta_id: conta, [coluna === 'negocio_id' ? 'id' : coluna]: id, 'ganho_em[nulo]': 'true', 'perdido_em[nulo]': 'true' };
    const linhas = await trx.varrerTudo('negocios', { filtros, maximo: 500 });
    if (linhas.some((n) => Number(n.conta_id ?? conta) === conta && !n.ganho_em && !n.perdido_em)) return true;
  }
  return false;
}

/**
 * O estado de uma ação proposta por um agente (B10, §§ 5.1 a 5.3): a delegação é lida da conta dentro da
 * transação (desligar vale na ação seguinte) e `decidirExecucao` decide, com o papel do remetente e, para o
 * Mensageiro, se o cliente do envelope tem negociação em andamento (`situacaoDoCliente`, um atendente por vez); com
 * `refs.negociacao_id` encerrada e nenhuma ativa do cliente, nada executa sozinho. Executada
 * por delegação, a linha leva em `aprovado_por_id` quem comprovadamente delegou (o `por_id` gravado na
 * delegação); sem autoria conhecida, fica sem (nunca se credita a quem mudou outro ajuste). Senão vai a
 * "Para você" com o motivo.
 */
export async function planoDoAgente(trx: HelperDados, conta: number, e: NovoEnvelope & { agente: 'mensageiro' | 'negociador' }): Promise<Plano> {
  const c = e.classificacao;
  const verbo = c.tipo_acao;
  const delegavel = (VERBOS_DELEGAVEIS as readonly string[]).includes(verbo) && AGENTE_DO_VERBO[verbo as VerboDelegavel] === e.agente;
  const linha = delegavel ? (await trx.varrerTudo('agentes_conta', { filtros: { conta_id: conta, modelo: e.agente }, maximo: 1 }))[0] : null;
  const gravada = delegavel ? delegacaoGravada(e.agente, verbo, linha?.permissoes) : { delegado: false, por_id: null };
  const negociacao = verbo === 'negociar' ? await condicaoNegociar(trx, conta, e.refs.negociacao_id, e.movimento, e.mensagem_cliente) : null;
  const situacao = await situacaoDoCliente(trx, conta, e);
  const d = decidirExecucao({
    verbo, agente: e.agente, delegado: gravada.delegado, sensibilidade: c.sensibilidade, certeza: c.certeza, negociacao,
    papel: e.remetente?.papel ?? null, contato_deixado: !!e.remetente?.contato_id,
    negociacao_em_andamento: e.agente === 'mensageiro' && situacao.em_andamento,
    negociacao_encerrada_sem_ativa: situacao.encerrada_sem_ativa,
  });
  if (d.executar) return { estado: 'executada', por_que_parou: null, aprovado_por_id: delegavel ? gravada.por_id : null };
  return { estado: 'escalada', por_que_parou: d.motivo, aprovado_por_id: null };
}

const semNulos = (o: Record<string, unknown>) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== null && v !== undefined));

/**
 * B14: a entrada do app que vai ao Negociador de fora. Fala de preço ou oferta (`negociar`, destino negociador,
 * nunca o aceite do cliente) de uma negociação desta conta, aberta e conduzida pela IA agora (não pausada nem
 * com o acordo no proprietário), com a persona Negociador ativa na conta.
 */
async function vaiAoNegociadorDeFora(trx: HelperDados, conta: number, e: NovoEnvelope, plano: Plano): Promise<boolean> {
  const c = e.classificacao;
  if (e.agente !== 'app' || plano.estado === 'executada' || c.tipo_acao !== 'negociar' || c.destino !== 'negociador' || c.intencao === 'aceitar_condicao') return false;
  const n = await negociacaoDaConta(trx, conta, e.refs?.negociacao_id, false);
  if (!n || !aberta(n) || n.conduzida_por !== 'ia' || ['pausada', 'aguardando_proprietario'].includes(String(n.estado))) return false;
  return negociadorDeForaAtivo(trx, conta);
}

/**
 * Grava o envelope, uma vez por chave. Devolve a linha e se ela nasceu agora (só a nova publica
 * `entrada_recebida`). A corrida de duas entregas cai no único da chave (23505): a transação volta e a
 * reentrega acha a linha. Recusa (lança) o envelope que trouxer chave do mandato (recuo, alvo, BATNA).
 */
export async function gravarEnvelope(trx: HelperDados, conta: number, entrada: NovoEnvelope): Promise<{ linha: Linha; nova: boolean }> {
  let e = entrada;
  const ja = (await trx.varrerTudo('acoes_agente', { filtros: { conta_id: conta, chave_idempotencia: e.chave }, maximo: 1 }))[0];
  if (ja) return { linha: ja, nova: false };
  if (temChaveSigilosa(e.refs) || temChaveSigilosa(e.efeito) || temChaveSigilosa(e.origem)) throw new Error('envelope com dado do mandato recusado');
  // § 5.1, `ignorar`: nunca para cliente com negócio aberto. A ação vira `registrar` (gravada assim e com a
  // regra do `registrar`): o que chegou fica no histórico do cliente em vez de sumir.
  if (e.classificacao.tipo_acao === 'ignorar' && (await clienteComNegocioAberto(trx, conta, e))) {
    e = { ...e, classificacao: { ...e.classificacao, tipo_acao: 'registrar' } as NovoEnvelope['classificacao'] };
  }
  const recebido = e.recebido_em ?? new Date();
  const c = e.classificacao;
  const plano: Plano =
    e.agente === 'mensageiro' || e.agente === 'negociador'
      ? await planoDoAgente(trx, conta, e as NovoEnvelope & { agente: 'mensageiro' | 'negociador' })
      : (() => {
          const estado = estadoInicial(c, !!c.sugerida);
          return { estado, por_que_parou: estado === 'executada' ? null : porQueParou(c), aprovado_por_id: null };
        })();
  // B12 (§ 9.2 passo 3): com o Porteiro conectado, a entrada de fora que a regra mandaria ao corretor espera
  // a classificação dele (`a_classificar`), e o que a regra decidiu fica guardado em `classificado_por.se_parar`
  // para o lembrete de agente parado (10 min). O que a regra já executou (a parte do app) não espera, e a fala
  // de preço segue com a regra e o motor do Negociador de hoje (o Negociador de fora é o B14).
  const esperaPorteiro =
    e.agente === 'app' && plano.estado !== 'executada' && c.tipo_acao !== 'negociar' && (await porteiroConectado(trx, conta));
  // B14 (§ 9.2 passo 7): com o Negociador de fora ativo, a fala de preço ou a oferta da negociação conduzida pela
  // IA espera o movimento dele (`a_planejar`, na fila do Negociador), com o lembrete de agente parado. O aceite
  // do cliente é sempre do corretor e não vai a ele.
  const esperaNegociador = !esperaPorteiro && (await vaiAoNegociadorDeFora(trx, conta, e, plano));
  const espera = esperaPorteiro || esperaNegociador;
  const estado = esperaPorteiro ? 'a_classificar' : esperaNegociador ? 'a_planejar' : plano.estado;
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
    prazo_ate: estado === 'executada' || espera ? null : prazoDaUrgencia(c.urgencia, recebido),
    resumo: c.resumo.slice(0, 280),
    titulo: e.titulo.slice(0, 200),
    sugestao: null,
    por_que_parou: estado === 'executada' || espera ? null : (plano.por_que_parou ?? porQueParou(c)),
    classificado_por: semNulos({
      nivel: e.nivel,
      regra: e.regra ?? null,
      se_parar: espera ? { estado: plano.estado, por_que_parou: plano.por_que_parou ?? porQueParou(c) } : null,
      // B12: o início da espera do agente (o prazo do lembrete conta daqui, não do `recebido_em`).
      espera_desde: espera ? new Date().toISOString() : null,
    }),
    agente: e.agente,
    estado,
    feito_em: estado === 'executada' ? new Date().toISOString() : null,
    efeito: estado === 'executada' ? (e.efeito ?? null) : null,
    ...(plano.aprovado_por_id ? { aprovado_por_id: plano.aprovado_por_id } : {}),
    ...(e.executado_por_id ? { executado_por_id: e.executado_por_id } : {}),
  });
  if (espera) marcarEsperando(conta, Number(linha.id));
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
 * falha ao publicar não desfaz nada (eventos.ts). A entrada que espera o Porteiro agenda o lembrete; sem ele,
 * ela vem ao corretor na hora (nada fica esperando o agente sem prazo).
 */
export async function publicarEntradas(ctx: Pick<ContextoListener, 'eventos' | 'dados'>, conta: number, ids: number[]): Promise<void> {
  for (const acao_id of ids) {
    await publicarDoSistema(ctx, conta, 'entrada_recebida', { acao_id });
    // B12: a entrada que espera o Porteiro agenda o lembrete de agente parado (10 min).
    if (!tirarEsperando(conta, acao_id) || (await agendarLembreteDoSistema(ctx, conta, acao_id))) continue;
    try {
      await tratarSemLembreteDoSistema(ctx, conta, acao_id);
    } catch (e) {
      console.warn(`[portal_corretor] envelope ${acao_id} sem lembrete não tratado (conta ${conta}):`, (e as Error).message);
    }
  }
}
