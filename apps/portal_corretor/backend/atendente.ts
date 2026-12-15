import '@urbiverso/sdk/express';
import { Router, type Request } from 'express';
import type { ContextoListener, HelperDados } from '@urbiverso/sdk';
import { HISTORICO_POR_PAGINA } from '../comum/agentes';
import {
  conferirResposta,
  conversaValida,
  diaDoAtendente,
  FALAS_POR_CONVERSA,
  FRASES,
  historicoLimpo,
  INSTRUCAO_ATENDENTE,
  LIMITE_MENSAGEM,
  montarContexto,
  montarFontes,
  perguntasGravadas,
  RELOGIO_MS,
  RESPOSTAS_POR_CONVERSA,
  SAUDACAO_PADRAO,
  SCHEMA_ATENDENTE,
  usoDeHoje,
  validarAtendente,
  type ParPergunta,
  type RespostaConferida,
} from '../comum/atendente';
import { assincrono, erro, guardarCorretor, salvarUnico } from './acesso';
import { linhaAtendente, respostasHojeAtendente } from './atendente-dados';
import { contaDoRequest, paginaDaConta, paginaPublicada, sincronizarTudo } from './vitrine';
import { linkGuardado } from './fotos-publicas';

// Atendente do site (#294; S1 do Estado da Arte, resultado em #293): responde na hora o visitante da
// Página e da ficha do imóvel, pelo `wh` `atendente_site` (o handler é dono da resposta, wh.md), com a IA
// do slot `atendente` (`req.ia.consultar` com JSON Schema; `estadoSlot` antes de gastar).
//
// - As fontes vêm só da vitrine pública da conta (D-55): o handler de `wh` não lê tabela segregada, e por
//   isso nada do Negociador (recuo, alvo, BATNA), de clientes, propostas ou notas chega aqui.
// - A conversa se grava pelo evento `atendente_respondeu` e o listener (`aoAtendenteResponder`), na conta.
// - O teto do dia e o limite da conversa reservam a vaga ANTES de chamar a IA (a conferência e a reserva
//   não têm `await` no meio) e devolvem a vaga se a pergunta não virar resposta da IA. Dentro de um
//   processo, perguntas simultâneas não passam do limite (salvo se `podar` apagar contadores: passando de
//   20 mil chaves, ele descarta as 10 mil mais antigas). O contador é em memória por conta e dia, mais o
//   uso publicado pelo listener na linha da página (`atendente_uso`): vários processos (cada um com o seu
//   contador, que só se alinha pelo uso publicado, depois do listener) e reinício (zera a memória) ainda
//   podem passar um pouco do limite.

type Linha = Record<string, any>;
type IA = NonNullable<Request['ia']>;

// ---------- Contadores em memória (por processo) ----------

const usoDoDia = new Map<string, number>();
const respostasDaConversa = new Map<string, number>();
const podar = (m: Map<string, number>) => {
  if (m.size > 20_000) for (const k of [...m.keys()].slice(0, 10_000)) m.delete(k);
};
export function limparContadoresAtendente() {
  usoDoDia.clear();
  respostasDaConversa.clear();
}

// ---------- Fontes ----------

const hojeSp = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' });
const noPrazo = (l: Linha) => !l.dados?.vigente_ate || String(l.dados.vigente_ate) >= hojeSp();

/** Os imóveis da conta na vitrine, mais recentes primeiro (só os ainda no prazo da autorização). */
async function imoveisDaVitrine(dados: HelperDados, conta: number): Promise<Linha[]> {
  const linhas = await dados.varrerTudo('vitrine_publica', { filtros: { tipo: 'imovel', conta }, ordenar: 'publicado_em', ordem: 'desc', maximo: 5000 });
  return linhas.filter(noPrazo).map((l) => l.dados as Linha);
}

/** A linha da página da conta na vitrine, ou `null`. */
async function paginaDaVitrine(dados: HelperDados, conta: number): Promise<Linha | null> {
  const r = await dados.listar('vitrine_publica', { filtros: { tipo: 'pagina', conta }, por_pagina: 1 });
  return r.dados[0] ?? null;
}

// ---------- A resposta (passos 6 a 8 da spec, comuns ao visitante e ao "Testar") ----------

export type Desfecho =
  | { tipo: 'respondeu'; conferida: RespostaConferida; tokens_entrada: number; tokens_saida: number }
  | { tipo: 'indisponivel' }
  | { tipo: 'falhou' };

/** O slot `atendente` resolve agora? Slot inválido é bug do app e sobe. */
export async function atendenteDisponivel(ia: Request['ia'] | null | undefined): Promise<boolean> {
  if (!ia) return false;
  try {
    return !!(await ia.estadoSlot('atendente')).efetivo;
  } catch (e) {
    if ((e as { codigo?: string })?.codigo === 'SLOT_INVALIDO') throw e;
    return false;
  }
}

/**
 * Sonda o slot, consulta a IA contra o relógio e confere a saída. Perdeu o relógio ou a IA lançou um
 * erro com código (limite da instância, slot sem configuração, provedor fora): `falhou`, e a consulta que
 * terminar depois é descartada. Erro sem código, ou `SLOT_INVALIDO`, é bug e sobe.
 */
export async function responder(
  ia: Request['ia'] | null | undefined,
  entrada: { fontes: string; pergunta: string; historico: ReturnType<typeof historicoLimpo>; imovel: string | null; nome: string; codigos: Iterable<string> },
  relogioMs = RELOGIO_MS,
): Promise<Desfecho> {
  if (!(await atendenteDisponivel(ia))) return { tipo: 'indisponivel' };
  let relogio: ReturnType<typeof setTimeout> | undefined;
  const estourou = new Promise<'relogio'>((ok) => {
    relogio = setTimeout(() => ok('relogio'), relogioMs);
  });
  const consulta = (ia as IA).consultar({
    slot: 'atendente',
    schema: SCHEMA_ATENDENTE,
    instrucoes_sistema: `${INSTRUCAO_ATENDENTE}\n\n${entrada.fontes}`,
    cache: true,
    contexto: montarContexto(entrada.pergunta, entrada.historico, entrada.imovel),
  });
  // A consulta que perder o relógio termina sozinha; o erro dela não pode virar rejeição sem dono.
  consulta.catch(() => undefined);
  try {
    const r = await Promise.race([consulta, estourou]);
    if (r === 'relogio') return { tipo: 'falhou' };
    return {
      tipo: 'respondeu',
      conferida: conferirResposta(r.dados, entrada.codigos, entrada.nome),
      tokens_entrada: Number(r.tokens_entrada) || 0,
      tokens_saida: Number(r.tokens_saida) || 0,
    };
  } catch (e) {
    const codigo = (e as { codigo?: string })?.codigo;
    if (!codigo || codigo === 'SLOT_INVALIDO') throw e;
    return { tipo: 'falhou' };
  } finally {
    clearTimeout(relogio);
  }
}

/** Os cartões dos imóveis citados (até 3), com a capa assinada quando dá. */
async function cartoesCitados(req: Request, imoveis: Linha[], codigos: string[]) {
  return Promise.all(
    codigos.map(async (codigo) => {
      const im = imoveis.find((i) => i.codigo === codigo) ?? {};
      const arquivo = im.fotos?.[0]?.arquivo;
      // O link guardado na vitrine (fotos-publicas.ts): a rota pública não tem conta para cunhar um.
      let capa: string | null = arquivo ? linkGuardado(im, arquivo) : null;
      if (!capa && arquivo && req.arquivos) {
        try {
          capa = await req.arquivos.url(Number(arquivo), 6 * 3600);
        } catch {
          capa = null;
        }
      }
      return { codigo, titulo: im.titulo ?? null, preco_c: im.preco_c ?? null, bairro: im.bairro ?? null, capa };
    }),
  );
}

// ---------- O visitante (chamado pelo handler do `wh`, em publico.ts) ----------

export interface PerguntaVisitante {
  conversa: unknown;
  mensagem: unknown;
  historico: unknown;
  imovel_codigo: unknown;
}

export interface Atendimento {
  status: number;
  corpo: Record<string, unknown>;
  /** O payload do `atendente_respondeu`, quando houve resposta da IA. */
  evento?: Record<string, unknown>;
}

const respostaPronta = (resposta: string, extra: Record<string, unknown> = {}): Atendimento => ({
  status: 200,
  corpo: { ok: true, resposta, imoveis: [], sugerir_contato: true, ...extra },
});

/**
 * A pergunta de um visitante (passos 3 a 9 da spec): entrada, Atendente ligado na vitrine, teto do dia
 * e da conversa, IA e conferência. Não publica: devolve o evento para o handler publicar.
 */
export async function atenderVisitante(req: Request, conta: number, p: PerguntaVisitante, relogioMs = RELOGIO_MS): Promise<Atendimento> {
  const mensagem = typeof p.mensagem === 'string' ? p.mensagem.replace(/\s+/g, ' ').trim() : '';
  if (!conversaValida(p.conversa) || !mensagem || mensagem.length > LIMITE_MENSAGEM) {
    return { status: 422, corpo: { erro: true, codigo: 'DADOS_INVALIDOS', mensagem: 'Escreva sua pergunta (até 500 caracteres).' } };
  }
  const conversa = p.conversa;
  const dados = req.dados!;
  const pagina = await paginaDaVitrine(dados, conta);
  const at = pagina?.dados?.atendente as Linha | null | undefined;
  if (!pagina || !at?.ligado) return { status: 404, corpo: { erro: true, codigo: 'ATENDENTE_INDISPONIVEL', mensagem: FRASES.indisponivelHandler } };
  const nome = String(pagina.dados?.nome ?? '').trim() || 'o corretor';

  // Teto do dia: o maior entre a memória deste processo e o uso que o listener publicou na vitrine.
  // A conferência do teto e da conversa e a reserva das vagas são síncronas (sem `await` entre elas), para
  // que perguntas simultâneas não leiam o mesmo uso; a vaga volta se não houver resposta da IA.
  const dia = diaDoAtendente();
  const chaveDia = `${conta}:${dia}`;
  const limite = Number.isInteger(at.limite_dia) && at.limite_dia > 0 ? (at.limite_dia as number) : 50;
  const usados = Math.max(usoDoDia.get(chaveDia) ?? 0, usoDeHoje(pagina.dados?.atendente_uso, dia));
  if (usados >= limite) return respostaPronta(FRASES.tetoDoDia(nome), { pausado: true, restantes_conversa: 0 });

  // Limite da conversa: 8 respostas (memória), ou um histórico que já tem as 16 falas.
  const chaveConversa = `${conta}:${conversa}`;
  const naConversa = respostasDaConversa.get(chaveConversa) ?? 0;
  const falas = Array.isArray(p.historico) ? p.historico.length : 0;
  if (naConversa >= RESPOSTAS_POR_CONVERSA || falas >= FALAS_POR_CONVERSA) return respostaPronta(FRASES.fimDaConversa, { restantes_conversa: 0 });

  usoDoDia.set(chaveDia, usados + 1);
  respostasDaConversa.set(chaveConversa, naConversa + 1);
  podar(usoDoDia);
  podar(respostasDaConversa);
  let respondida = false;
  try {
    const imoveis = await imoveisDaVitrine(dados, conta);
    const codigo = typeof p.imovel_codigo === 'string' ? p.imovel_codigo.trim().slice(0, 30) : '';
    const daFicha = codigo && imoveis.some((i) => i.codigo === codigo) ? codigo : null;
    const desfecho = await responder(
      req.ia,
      {
        fontes: montarFontes(pagina.dados, imoveis, perguntasGravadas(at.perguntas)),
        pergunta: mensagem,
        historico: historicoLimpo(p.historico),
        imovel: daFicha,
        nome,
        codigos: imoveis.map((i) => String(i.codigo)),
      },
      relogioMs,
    );
    if (desfecho.tipo === 'indisponivel') return respostaPronta(FRASES.iaIndisponivel(nome));
    if (desfecho.tipo === 'falhou') return respostaPronta(FRASES.falhou);
    respondida = true;
    return await montarAtendimento(req, conversa, mensagem, imoveis, desfecho, naConversa + 1);
  } finally {
    if (!respondida) {
      devolverVaga(usoDoDia, chaveDia);
      devolverVaga(respostasDaConversa, chaveConversa);
    }
  }
}

/** Devolve uma vaga reservada (a pergunta não resultou em resposta da IA). */
function devolverVaga(m: Map<string, number>, chave: string) {
  const n = m.get(chave);
  if (n !== undefined) m.set(chave, Math.max(0, n - 1));
}

async function montarAtendimento(
  req: Request,
  conversa: string,
  mensagem: string,
  imoveis: Linha[],
  desfecho: Extract<Desfecho, { tipo: 'respondeu' }>,
  nesta: number,
): Promise<Atendimento> {
  const c = desfecho.conferida;
  return {
    status: 200,
    corpo: {
      ok: true,
      resposta: c.resposta,
      imoveis: await cartoesCitados(req, imoveis, c.imoveis_citados),
      sugerir_contato: c.sugerir_contato,
      restantes_conversa: Math.max(0, RESPOSTAS_POR_CONVERSA - nesta),
    },
    evento: {
      conversa,
      pergunta: mensagem,
      resposta: c.resposta,
      sem_resposta: c.sem_resposta,
      imoveis_citados: c.imoveis_citados,
      tokens_entrada: desfecho.tokens_entrada,
      tokens_saida: desfecho.tokens_saida,
    },
  };
}

// ---------- Listener ----------

interface EventoConta {
  id?: number;
  criado_em?: Date | string;
  payload: Record<string, any>;
  conta_id?: number | null;
}

const violouUnico = (e: unknown) => (e as { code?: string })?.code === '23505';

/**
 * `atendente_respondeu`: uma linha em `atendente_mensagens` por evento (o `evento_id` único faz a
 * reentrega não duplicar) e o uso do dia publicado na linha da página da vitrine, que o handler lê.
 */
export async function aoAtendenteResponder(evento: EventoConta, ctx: ContextoListener) {
  const conta = evento.conta_id;
  const eventoId = Number(evento.id);
  if (!conta || !Number.isInteger(eventoId) || eventoId <= 0 || !ctx.dados?.comConta) return;
  const p = evento.payload ?? {};
  if (!conversaValida(p.conversa)) return;
  const quando = evento.criado_em ? new Date(evento.criado_em) : new Date();
  const ocorrido_em = Number.isNaN(quando.getTime()) ? new Date().toISOString() : quando.toISOString();
  const texto = (v: unknown, n: number) => String(v ?? '').slice(0, n);
  try {
    await ctx.dados.comConta(conta, async (trx) => {
      if ((await trx.varrerTudo('atendente_mensagens', { filtros: { conta_id: conta, evento_id: eventoId }, maximo: 1 })).length) return;
      // Conversa que já virou cliente (lead pelo painel): a resposta nova nasce ligada ao mesmo contato das
      // anteriores. Só lê as mensagens da conversa; nenhum cadastro muda (D-129: o contato que já existia
      // nunca ganha a conversa, e esse caminho do lead não liga mensagem alguma, então não há o que herdar).
      const anteriores = await trx.varrerTudo('atendente_mensagens', { filtros: { conta_id: conta, conversa: p.conversa }, ordenar: 'id', ordem: 'asc', maximo: 200 });
      const contato_id = anteriores.find((m) => m.contato_id)?.contato_id ?? null;
      await trx.criar('atendente_mensagens', {
        conversa: p.conversa,
        pergunta: texto(p.pergunta, 500) || '(sem texto)',
        resposta: texto(p.resposta, 600) || '(sem texto)',
        sem_resposta: p.sem_resposta === true,
        imoveis_citados: Array.isArray(p.imoveis_citados) ? p.imoveis_citados.filter((c: unknown) => typeof c === 'string').slice(0, 3) : [],
        tokens_entrada: Number.isInteger(p.tokens_entrada) ? p.tokens_entrada : 0,
        tokens_saida: Number.isInteger(p.tokens_saida) ? p.tokens_saida : 0,
        evento_id: eventoId,
        ocorrido_em,
        ...(contato_id ? { contato_id } : {}),
      });
    });
  } catch (e) {
    if (!violouUnico(e)) throw e;
  }
  // O uso do dia na vitrine (não segregada: o filtro da conta é explícito). Falha aqui não perde a conversa.
  try {
    await ctx.dados.comConta(conta, async (trx) => {
      const pagina = (await trx.varrerTudo('vitrine_publica', { filtros: { tipo: 'pagina', conta }, maximo: 5 }))[0];
      if (!pagina) return;
      // Um só instante para a contagem e para o rótulo: perto da meia-noite, o número de um dia não leva o outro.
      const agora = new Date();
      const respostas = await respostasHojeAtendente(trx, conta, agora);
      await trx.atualizar('vitrine_publica', pagina.id, { dados: { ...(pagina.dados as Linha), atendente_uso: { dia: diaDoAtendente(agora), respostas } } });
    });
  } catch (e) {
    console.warn(`[portal_corretor] atendente: uso do dia não publicado (conta ${conta}): ${(e as Error).message}`);
  }
}

// ---------- Conversas (para Ajustes › Agentes) ----------

/** Teto de mensagens lidas para montar a lista de conversas (90 dias). */
export const MAXIMO_MENSAGENS_HISTORICO = 20_000;

/**
 * As conversas do Atendente na conta, mais recentes primeiro, 20 por página. Lê as mensagens dos últimos
 * 90 dias (até `MAXIMO_MENSAGENS_HISTORICO`) e agrupa por conversa.
 */
export async function conversasDoAtendente(dados: HelperDados, conta: number, pagina: number) {
  const desde = new Date(Date.now() - 90 * 86400e3).toISOString();
  const msgs = await dados.varrerTudo('atendente_mensagens', { filtros: { conta_id: conta, 'ocorrido_em[gte]': desde }, ordenar: 'id', ordem: 'asc', maximo: MAXIMO_MENSAGENS_HISTORICO });
  const grupos = new Map<string, { conversa: string; primeira_pergunta: string; ultima_em: string; respostas: number; sem_resposta: number; contato_id: number | null }>();
  for (const m of msgs) {
    const g = grupos.get(m.conversa) ?? { conversa: String(m.conversa), primeira_pergunta: String(m.pergunta ?? ''), ultima_em: '', respostas: 0, sem_resposta: 0, contato_id: null };
    g.respostas++;
    if (m.sem_resposta) g.sem_resposta++;
    const em = new Date(m.ocorrido_em).toISOString();
    if (em > g.ultima_em) g.ultima_em = em;
    if (m.contato_id) g.contato_id = Number(m.contato_id);
    grupos.set(g.conversa, g);
  }
  const todas = [...grupos.values()].sort((a, b) => b.ultima_em.localeCompare(a.ultima_em));
  const fatia = todas.slice((pagina - 1) * HISTORICO_POR_PAGINA, pagina * HISTORICO_POR_PAGINA);
  const cids = [...new Set(fatia.map((g) => g.contato_id).filter((x): x is number => !!x))];
  const contatos = cids.length ? await dados.varrerTudo('contatos', { filtros: { conta_id: conta, id: cids.join(',') }, maximo: cids.length }) : [];
  const nome = new Map(contatos.map((c) => [Number(c.id), c.anonimizado_em ? 'Cliente' : String(c.nome ?? 'Cliente')]));
  const itens = fatia.map(({ contato_id, ...g }) => {
    const contato = contato_id && nome.has(contato_id) ? { id: contato_id, nome: nome.get(contato_id)! } : null;
    return {
      ...g,
      contato,
      // Os campos da linha do Histórico da tela (o mesmo cartão do Negociador).
      em: g.ultima_em,
      cliente_nome: contato ? contato.nome : 'Visitante',
      rotulo: `“${g.primeira_pergunta.slice(0, 80)}” · ${g.respostas} ${g.respostas === 1 ? 'resposta' : 'respostas'}${contato ? ' · virou cliente' : ''}`,
    };
  });
  return { itens, pagina, total: todas.length, tem_mais: pagina * HISTORICO_POR_PAGINA < todas.length };
}

// ---------- Rotas do corretor ----------

export const atendenteRotas = Router();
guardarCorretor(atendenteRotas, ['/agentes']);

const BASE = '/agentes/atendente_site';

atendenteRotas.get(
  `${BASE}/ajustes`,
  assincrono(async (req, res) => {
    const linha = await linhaAtendente(req.dados!, contaDoRequest(req));
    res.json({ saudacao: linha?.saudacao ?? null, saudacao_padrao: SAUDACAO_PADRAO, perguntas: perguntasGravadas(linha?.perguntas) });
  }),
);

atendenteRotas.put(
  `${BASE}/ajustes`,
  assincrono(async (req, res) => {
    const v = validarAtendente((req.body ?? {}) as Record<string, unknown>);
    if (!v.ok) return erro(res, 422, 'DADOS_INVALIDOS', 'Confira as perguntas do Atendente.', v.erros);
    const dados = req.dados!;
    const conta = contaDoRequest(req);
    await salvarUnico(dados, 'atendente_site', { chave: 'conta' }, { saudacao: v.dados.saudacao, perguntas: v.dados.perguntas });
    // Página no ar: a vitrine leva as perguntas novas na hora.
    if (await paginaPublicada(dados, conta)) await sincronizarTudo(req);
    res.json({ saudacao: v.dados.saudacao, saudacao_padrao: SAUDACAO_PADRAO, perguntas: v.dados.perguntas });
  }),
);

atendenteRotas.get(
  `${BASE}/conversas/:conversa`,
  assincrono(async (req, res) => {
    const conversa = req.params.conversa;
    if (!conversaValida(conversa)) return erro(res, 404, 'NAO_ENCONTRADO', 'Conversa não encontrada.');
    const conta = contaDoRequest(req);
    const falas = await req.dados!.varrerTudo('atendente_mensagens', { filtros: { conta_id: conta, conversa }, ordenar: 'id', ordem: 'asc', maximo: 200 });
    if (!falas.length) return erro(res, 404, 'NAO_ENCONTRADO', 'Conversa não encontrada.');
    res.json({
      conversa,
      falas: falas.map((f) => ({ pergunta: f.pergunta, resposta: f.resposta, ocorrido_em: f.ocorrido_em, imoveis_citados: Array.isArray(f.imoveis_citados) ? f.imoveis_citados : [], sem_resposta: !!f.sem_resposta })),
    });
  }),
);

/**
 * "Testar": a mesma resposta que o visitante teria, com as fontes atuais da conta (e as perguntas ainda
 * não salvas, se vierem). Não grava nada e não conta no limite do dia.
 */
atendenteRotas.post(
  `${BASE}/testar`,
  assincrono(async (req, res) => {
    const b = (req.body ?? {}) as Record<string, unknown>;
    const mensagem = typeof b.mensagem === 'string' ? b.mensagem.replace(/\s+/g, ' ').trim() : '';
    if (!mensagem || mensagem.length > LIMITE_MENSAGEM) return erro(res, 422, 'DADOS_INVALIDOS', 'Escreva a pergunta de teste (até 500 caracteres).');
    let perguntas: ParPergunta[] | null = null;
    if (b.perguntas !== undefined) {
      const v = validarAtendente({ perguntas: b.perguntas });
      if (!v.ok) return erro(res, 422, 'DADOS_INVALIDOS', 'Confira as perguntas do Atendente.', v.erros);
      perguntas = v.dados.perguntas;
    }
    const dados = req.dados!;
    const conta = contaDoRequest(req);
    const [pagina, salva, imoveis, editor] = await Promise.all([paginaDaVitrine(dados, conta), linhaAtendente(dados, conta), imoveisDaVitrine(dados, conta), paginaDaConta(dados, conta)]);
    const dadosPagina = (pagina?.dados as Linha | undefined) ?? { nome: editor?.nome_exibicao ?? null, blocos: editor?.blocos ?? [] };
    const nome = String(dadosPagina.nome ?? '').trim() || 'o corretor';
    const desfecho = await responder(req.ia, {
      fontes: montarFontes(dadosPagina, imoveis, perguntas ?? perguntasGravadas(salva?.perguntas)),
      pergunta: mensagem,
      historico: [],
      imovel: null,
      nome,
      codigos: imoveis.map((i) => String(i.codigo)),
    });
    if (desfecho.tipo !== 'respondeu') {
      return res.json({ disponivel: desfecho.tipo !== 'indisponivel', resposta: desfecho.tipo === 'indisponivel' ? FRASES.iaIndisponivel(nome) : FRASES.falhou, imoveis: [], sem_resposta: false });
    }
    const c = desfecho.conferida;
    res.json({ disponivel: true, resposta: c.resposta, imoveis: await cartoesCitados(req, imoveis, c.imoveis_citados), sem_resposta: c.sem_resposta });
  }),
);
