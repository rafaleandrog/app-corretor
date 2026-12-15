import '@urbiverso/sdk/express';
import type { ContextoListener, EventoListener, EventosHelper, HelperArquivos, HelperDados } from '@urbiverso/sdk';

// Links das fotos nas páginas públicas (Minha Página, ficha do imóvel, Seleção, Portal, Atendente).
//
// Em app segregada por conta, `req.arquivos.url` só cunha o link de anexo que a conta do pedido
// enxerga; a rota pública não tem conta, então lá ele lança `ARQUIVOS_NAO_ENCONTRADO` e a foto some
// (banco-de-dados.md § Tipo de coluna arquivo). O link assinado vale sem sessão até vencer (no máximo
// 24 h). Por isso ele é cunhado onde a conta é conhecida (a rota do corretor que grava a vitrine) ou
// no contexto de sistema (o evento recorrente abaixo), e guardado na própria linha da vitrine, em
// `dados.links`: { [arquivo_id]: { url, ate } }. A rota pública só lê o link guardado.

type Linha = Record<string, any>;
export interface LinkFoto {
  url: string;
  ate: string;
}
export type Links = Record<string, LinkFoto>;

/** Prazo do link cunhado: o teto da plataforma. */
export const TTL_LINK_S = 24 * 3600;
/** Link com menos que isso pela frente é cunhado de novo (o evento roda a cada 6 h). */
export const RENOVAR_ANTES_MS = 12 * 3600 * 1000;
/** Margem para o visitante: link que vence em menos de 2 min não é entregue. */
const MARGEM_ENTREGA_MS = 2 * 60 * 1000;
/** Evento recorrente que renova os links (manifesto `eventos`, segregado: um agendamento por conta). */
export const EVENTO_RENOVAR = 'fotos_publicas_renovar';
/** A cada 6 h, no minuto 23 (fora da hora cheia). */
export const RECORRENCIA_RENOVAR = '23 */6 * * *';

/** Ids de arquivo de um conteúdo da vitrine: os campos `arquivo` (fotos) e `foto` (foto do corretor). */
export function arquivosDe(conteudo: unknown): number[] {
  const ids = new Set<number>();
  const visitar = (v: unknown, chave?: string) => {
    if (Array.isArray(v)) return v.forEach((x) => visitar(x));
    if (v && typeof v === 'object') {
      for (const [k, x] of Object.entries(v as Linha)) if (k !== 'links') visitar(x, k);
      return;
    }
    if ((chave === 'arquivo' || chave === 'foto') && (typeof v === 'number' || (typeof v === 'string' && /^\d+$/.test(v)))) {
      const n = Number(v);
      if (Number.isSafeInteger(n) && n > 0) ids.add(n);
    }
  };
  visitar(conteudo);
  return [...ids];
}

/** O link guardado de um arquivo, se ainda vale para o visitante. */
export function linkGuardado(conteudo: Linha | null | undefined, arquivo: unknown, agora = Date.now()): string | null {
  const l = (conteudo?.links as Links | undefined)?.[String(arquivo)];
  if (!l?.url || !l.ate) return null;
  return Date.parse(l.ate) - agora > MARGEM_ENTREGA_MS ? l.url : null;
}

/**
 * Os links de um conteúdo: reaproveita os guardados que ainda têm mais de 12 h e cunha os demais.
 * Arquivo que já não existe (ou que a conta não enxerga) fica sem link; nunca derruba a gravação.
 */
export async function linksPara(arquivos: HelperArquivos | undefined, conteudo: unknown, anteriores: Links = {}, agora = Date.now()): Promise<Links> {
  const links: Links = {};
  for (const id of arquivosDe(conteudo)) {
    const antes = anteriores[String(id)];
    if (antes?.url && antes.ate && Date.parse(antes.ate) - agora > RENOVAR_ANTES_MS) {
      links[id] = antes;
      continue;
    }
    if (!arquivos) continue;
    try {
      links[id] = { url: await arquivos.url(id, TTL_LINK_S), ate: new Date(agora + TTL_LINK_S * 1000).toISOString() };
    } catch {
      // Sem link: a foto não aparece até a próxima renovação (ou nunca, se o arquivo saiu).
      if (antes?.url && antes.ate && Date.parse(antes.ate) > agora) links[id] = antes;
    }
  }
  return links;
}

/** O conteúdo com os links das fotos dentro (`dados.links`), pronto para gravar na vitrine. */
export async function comLinks(arquivos: HelperArquivos | undefined, conteudo: Linha, anteriores?: Links): Promise<Linha> {
  return { ...conteudo, links: await linksPara(arquivos, conteudo, anteriores ?? (conteudo.links as Links | undefined) ?? {}) };
}

/** Tira os links do que vai ao visitante: ele recebe a URL no lugar de cada foto, não o mapa. */
export function semLinks<T extends Linha>(conteudo: T): Omit<T, 'links'> {
  const { links: _links, ...resto } = conteudo;
  return resto;
}

/**
 * Renova os links da vitrine (de uma conta, ou de todas sem `conta`). Roda no contexto de sistema, onde
 * `arquivos.url` alcança qualquer conta. Só grava a linha cujo mapa mudou. Devolve quantas mudaram.
 */
export async function renovarLinksDaVitrine(dados: HelperDados, arquivos: HelperArquivos | undefined, conta?: number): Promise<number> {
  if (!arquivos) return 0;
  const linhas = await dados.varrerTudo('vitrine_publica', { ...(conta ? { filtros: { conta } } : {}), maximo: 50000 });
  let mudaram = 0;
  for (const l of linhas) {
    const conteudo = (l.dados ?? {}) as Linha;
    const antes = (conteudo.links ?? {}) as Links;
    const links = await linksPara(arquivos, conteudo, antes);
    if (JSON.stringify(links) === JSON.stringify(antes)) continue;
    // Enquanto os links eram gerados, o corretor pode ter republicado: relê a linha e grava só o mapa,
    // sobre o conteúdo de agora (sem ressuscitar foto tirada nem texto antigo). Os links acabados de
    // gerar são reaproveitados; só o arquivo que entrou nesse meio-tempo ganha link novo.
    const agora = await dados.buscar('vitrine_publica', Number(l.id));
    if (!agora) continue;
    const fresco = (agora.dados ?? {}) as Linha;
    const finais = await linksPara(arquivos, fresco, { ...((fresco.links ?? {}) as Links), ...links });
    await dados.atualizar('vitrine_publica', l.id, { dados: { ...fresco, links: finais } });
    mudaram++;
  }
  return mudaram;
}

/** Listener do evento recorrente: renova a vitrine da conta do agendamento. */
export async function aoRenovarFotos(evento: EventoListener, ctx: ContextoListener): Promise<void> {
  const conta = Number(evento.conta_id);
  if (!ctx.dados || !Number.isSafeInteger(conta) || conta <= 0) return;
  const n = await renovarLinksDaVitrine(ctx.dados, ctx.arquivos, conta);
  if (n) console.info(`[portal_corretor] fotos públicas: conta ${conta}, ${n} linha(s) com links renovados`);
}

/**
 * Garante um, e só um, agendamento recorrente pendente do evento para a conta. Na rota do corretor a conta
 * vem do request (`conta` só para conferir os pendentes); no início da app (sistema) ela vai explícita.
 * Nunca derruba quem chama: sem agendamento, os links ainda se renovam a cada publicação.
 */
export async function garantirRenovacao(eventos: EventosHelper | undefined, conta: number, explicita: boolean): Promise<void> {
  if (!eventos?.agendar) return;
  try {
    if (eventos.listarAgendamentos) {
      const pendentes = await eventos.listarAgendamentos({ tipo: EVENTO_RENOVAR, status: 'pendente' });
      if (pendentes.some((a) => Number(a.conta_id) === conta && a.status === 'pendente')) return;
    }
    await eventos.agendar('fotos_publicas_renovar', {}, explicita ? { recorrencia: RECORRENCIA_RENOVAR, conta_id: conta } : { recorrencia: RECORRENCIA_RENOVAR });
  } catch (e) {
    console.warn(`[portal_corretor] fotos públicas: renovação da conta ${conta} não agendada: ${(e as Error).message}`);
  }
}

/**
 * No início da app: renova já (a vitrine gravada antes desta versão não tem link nenhum) e garante o
 * agendamento de cada conta que tem algo na vitrine. Idempotente.
 */
export async function prepararFotosPublicas(ctx: ContextoListener): Promise<void> {
  if (!ctx.dados) return;
  await renovarLinksDaVitrine(ctx.dados, ctx.arquivos);
  const contas = new Set((await ctx.dados.varrerTudo('vitrine_publica', { maximo: 50000 })).map((l) => Number(l.conta)).filter((c) => Number.isSafeInteger(c) && c > 0));
  for (const conta of contas) await garantirRenovacao(ctx.eventos, conta, true);
}
