import { FERRAMENTA, ROTULO_OBJETIVO, type Formato, type Objetivo } from './estudio';

// Estúdio no Padrão B (spec 11.1 P08, D-105; item B6 do arco #87): a lógica da tela que não depende
// do navegador, para os testes a travarem sem DOM. O comportamento das peças é o de D-89 a D-91: a arte
// é feita fora do app (Canva IA ou outra ferramenta) e enviada na peça; sem aprovação por janela (D-86),
// sem preenchimento automático do Canva e sem créditos (D-87).

/** O que a tela usa de uma peça (o resto passa direto). */
export interface PecaTela {
  id: number;
  pedido?: string | null;
  imovel_id?: number | null;
  objetivo: string;
  formato: string;
  estado: string;
  criado_em: string;
  aprovada_em?: string | null;
  agendada_para?: string | null;
  publicada_em?: string | null;
  permalink?: string | null;
  arquivos?: unknown[];
  [k: string]: unknown;
}

/**
 * Um pedido ao Estúdio: as peças que saíram de um mesmo envio (um `POST /estudio/pedido` ou
 * `/estudio/pacote` cria uma peça por formato, em sequência). O banco não guarda o envio; a tela o
 * reconstrói pelas peças (D-B6-1, no PR): mesmo texto de pedido, mesmo imóvel, mesmo objetivo, cada
 * peça criada em até `JANELA_PEDIDO_MS` da ANTERIOR do pedido (o pacote cria as peças em série, uma
 * chamada de IA cada: com IA lenta o pacote inteiro passa de 2 min e continua um pedido só) e em ids
 * seguidos: uma peça de outro envio no meio fecha o pedido (`agruparPedidos` só estende o último). O id
 * do pedido é o da primeira peça.
 */
export interface Pedido<P extends PecaTela = PecaTela> {
  id: number;
  texto: string | null;
  imovel_id: number | null;
  objetivo: string;
  criado_em: string;
  /** Em ordem de criação (a primeira é a de menor id). */
  pecas: P[];
}

export const JANELA_PEDIDO_MS = 2 * 60e3;

const mesmoEnvio = (a: PecaTela, b: PecaTela) =>
  (a.pedido ?? null) === (b.pedido ?? null) &&
  (a.imovel_id ?? null) === (b.imovel_id ?? null) &&
  a.objetivo === b.objetivo &&
  Math.abs(new Date(b.criado_em).getTime() - new Date(a.criado_em).getTime()) <= JANELA_PEDIDO_MS;

/** As peças agrupadas por pedido, o mais recente primeiro. */
export function agruparPedidos<P extends PecaTela>(pecas: P[]): Pedido<P>[] {
  const ordem = [...pecas].sort((a, b) => a.id - b.id);
  const pedidos: Pedido<P>[] = [];
  let atual: Pedido<P> | null = null;
  for (const p of ordem) {
    // Só o último pedido aberto recebe a peça (ids seguidos), e a janela conta da peça anterior dele.
    if (atual && mesmoEnvio(atual.pecas[atual.pecas.length - 1], p)) atual.pecas.push(p);
    else {
      atual = { id: p.id, texto: p.pedido ?? null, imovel_id: p.imovel_id ?? null, objetivo: p.objetivo, criado_em: p.criado_em, pecas: [p] };
      pedidos.push(atual);
    }
  }
  return pedidos.reverse();
}

/** Escolha da URL: `?item=` (uma peça) vale mais que `?pedido=`; nada escolhido, `null`. */
export function pedidoEscolhido<P extends PecaTela>(pedidos: Pedido<P>[], q: { pedido?: string | null; item?: string | null }): { pedido: Pedido<P> | null; peca: number | null; naoEncontrado: boolean } {
  const item = Number(q.item) || null;
  if (item) {
    const pedido = pedidos.find((x) => x.pecas.some((p) => p.id === item)) ?? null;
    return { pedido, peca: pedido ? item : null, naoEncontrado: !pedido };
  }
  const id = Number(q.pedido) || null;
  if (!id) return { pedido: null, peca: null, naoEncontrado: false };
  const pedido = pedidos.find((x) => x.id === id) ?? null;
  return { pedido, peca: null, naoEncontrado: !pedido };
}

// ---------- Etapas (D-90) ----------

export const TRAVADA = ['agendada', 'publicando', 'publicada'];
export const semArte = (p: PecaTela) => !(p.arquivos ?? []).length;
/** Pode ir para "Aprovar": rascunho, de volta a rascunho, ou erro sem aprovação (sobra de versões antigas). */
export const aprovavel = (p: PecaTela) => p.estado === 'rascunho' || p.estado === 'rejeitada' || (p.estado === 'erro' && !p.aprovada_em);

/**
 * As etapas de "Seus pedidos" (#299, Estúdio simplificado): quatro, cada peça em exatamente uma.
 * "Em andamento" junta o que falta fazer antes de aprovar (falta a arte, para aprovar, de volta a
 * rascunho); "Prontas" é a aprovada (e a aprovada cuja publicação falhou); "Agendadas" inclui a que está
 * sendo publicada agora. Sem etapa escolhida, a lista mostra todos os pedidos (não há chip "Todas").
 */
export const ETAPAS: { id: string; rotulo: string; cor: string; casa: (p: PecaTela) => boolean }[] = [
  { id: 'andamento', rotulo: 'Em andamento', cor: 'alerta', casa: (p) => (semArte(p) && !TRAVADA.includes(p.estado)) || (!semArte(p) && aprovavel(p)) },
  { id: 'prontas', rotulo: 'Prontas', cor: 'sucesso', casa: (p) => !semArte(p) && (p.estado === 'aprovada' || (p.estado === 'erro' && !!p.aprovada_em)) },
  { id: 'agendadas', rotulo: 'Agendadas', cor: 'info', casa: (p) => p.estado === 'agendada' || p.estado === 'publicando' },
  { id: 'publicadas', rotulo: 'Publicadas', cor: 'sucesso', casa: (p) => p.estado === 'publicada' },
];

/**
 * Ids de etapa de antes do #299, para os links já guardados continuarem abrindo: "Falta a arte" e "Para
 * aprovar" viraram "Em andamento"; "Prontas para publicar" é "Prontas"; "Todas" é nenhuma etapa.
 */
const ETAPA_ANTIGA: Record<string, string | null> = { arte: 'andamento', aprovar: 'andamento', todas: null };

/** A etapa escolhida (`?etapa=`), ou `null`: nenhuma (a lista mostra todos os pedidos). */
export const etapaValida = (id: string | null | undefined) => {
  const atual = id && id in ETAPA_ANTIGA ? ETAPA_ANTIGA[id] : id;
  return ETAPAS.find((e) => e.id === atual) ?? null;
};

/**
 * A última atualização do pedido (o `atualizado_em` mais recente das peças), para ordenar a lista. Sem
 * `atualizado_em` (peça montada à mão), 0: fica na ordem de `agruparPedidos`, depois das datadas.
 */
const atualizacao = (x: Pedido) => Math.max(0, ...x.pecas.map((p) => (p.atualizado_em ? new Date(String(p.atualizado_em)).getTime() || 0 : 0)));

/** Pedidos com ao menos uma peça na etapa (sem etapa: todos), o atualizado por último primeiro. */
export const pedidosNaEtapa = <P extends PecaTela>(pedidos: Pedido<P>[], etapa: string | null | undefined) => {
  const e = etapaValida(etapa);
  const casa = e ? pedidos.filter((x) => x.pecas.some(e.casa)) : [...pedidos];
  // Ordenação estável: empate fica na ordem de `agruparPedidos` (o mais novo primeiro).
  return casa.map((x, i) => ({ x, i, t: atualizacao(x) })).sort((a, b) => b.t - a.t || a.i - b.i).map((y) => y.x);
};

/**
 * Os chips de etapa que aparecem: os quatro, menos "Agendadas" quando não há peça agendada (a não ser
 * que seja a etapa escolhida, para o corretor poder sair dela).
 */
export const etapasVisiveis = (pecas: PecaTela[], ativa: string | null | undefined) => {
  const e = etapaValida(ativa);
  return ETAPAS.filter((x) => x.id !== 'agendadas' || e?.id === 'agendadas' || pecas.some(x.casa));
};

// ---------- Uma ação principal por estado (D-86, spec 2.6 princípio 14) ----------

export type AcaoPrincipal = 'enviar_arte' | 'aprovar' | 'publicar' | 'baixar' | 'tentar_de_novo' | 'cancelar_agendamento' | 'destravar' | 'ver_no_instagram' | 'copiar_legenda';

/**
 * A ÚNICA ação principal da peça, pelo estado (spec 11.1 P08): falta a arte → Enviar a arte; rascunho →
 * Aprovar; aprovada → Publicar (agora ou agendar) com o Instagram conectado, Baixar sem ele (#299);
 * erro de publicação → Tentar de novo com o Instagram conectado, Baixar sem ele. O resto vai para o "Mais".
 * `conectado`: a conta `instagram` sem `ultimo_erro` (`GET /conexoes`); a tela sempre o informa.
 */
export function acaoPrincipal(p: PecaTela, conectado = true): AcaoPrincipal {
  const travada = TRAVADA.includes(p.estado);
  if (semArte(p) && !travada) return 'enviar_arte';
  if (aprovavel(p)) return 'aprovar';
  if (p.estado === 'aprovada') return conectado ? 'publicar' : 'baixar';
  if (p.estado === 'erro') return conectado ? 'tentar_de_novo' : 'baixar';
  if (p.estado === 'agendada') return 'cancelar_agendamento';
  if (p.estado === 'publicando') return 'destravar';
  if (p.permalink) return 'ver_no_instagram';
  return 'copiar_legenda'; // publicada por fora sem link
}

/** "no Canva", "em outra ferramenta": o rótulo da ferramenta dentro de uma frase. */
export const naFerramenta = (rotulo: string) => (rotulo === FERRAMENTA.outra.rotulo ? 'em outra ferramenta' : `no ${rotulo}`);
/** "para o Canva", "para outra ferramenta". */
export const paraFerramenta = (rotulo: string) => (rotulo === FERRAMENTA.outra.rotulo ? 'para outra ferramenta' : `para o ${rotulo}`);

/** O próximo passo escrito na peça (D-90). */
export function proximoPasso(p: PecaTela, ferramenta = 'Canva IA', conectado = true): string | null {
  switch (acaoPrincipal(p, conectado)) {
    case 'enviar_arte':
      return `Próximo passo: copie a descrição, gere a arte ${naFerramenta(ferramenta)} e envie aqui.`;
    case 'aprovar':
      return 'Próximo passo: confira a arte e aprove.';
    case 'publicar':
      return 'Próximo passo: publique agora ou agende. Para publicar você, use "Baixar".';
    case 'baixar':
      return p.estado === 'erro'
        ? 'A publicação falhou. Baixe e publique pelo Instagram, ou reconecte em Ajustes › Instagram e Canva.'
        : 'Próximo passo: baixe a arte e a legenda e publique pelo Instagram.';
    case 'tentar_de_novo':
      return 'Próximo passo: resolva o motivo e tente de novo.';
    default:
      return null;
  }
}

// ---------- Criar rápido (2×2): congelado (#299) ----------
//
// Saiu da tela no Estúdio simplificado (#299): no lugar, o botão "Nova peça" abre o fluxo único. Fica
// aqui, atrás do interruptor `Estudio.criarRapidoNaTela` (desligado), e `POST /estudio/pacote` continua na
// rota e no manifesto: "congelar não é apagar", e volta numa onda se o dono quiser.

/**
 * Os quatro atalhos do "Criar rápido" (mockup P08), todos de um imóvel. Lançamento é o Pacote de
 * lançamento (`/estudio/pacote`: post, carrossel e story); os outros são um pedido (`/estudio/pedido`)
 * com o objetivo e os formatos já escolhidos.
 */
export const CRIAR_RAPIDO: { id: string; rotulo: string; icone: string; objetivo: Objetivo; formatos: Formato[] | null; resumo: string }[] = [
  { id: 'lancamento', rotulo: 'Pacote de lançamento', icone: 'fa-solid fa-box-open', objetivo: 'novo_imovel', formatos: null, resumo: 'post + story + carrossel' },
  { id: 'baixou_preco', rotulo: 'Baixou o preço', icone: 'fa-solid fa-tag', objetivo: 'baixou_preco', formatos: ['post_1x1', 'story'], resumo: 'post + story' },
  { id: 'vendido', rotulo: 'Vendido', icone: 'fa-solid fa-handshake', objetivo: 'vendido', formatos: ['post_1x1'], resumo: 'post' },
  { id: 'visita_aberta', rotulo: 'Visita aberta', icone: 'fa-solid fa-door-open', objetivo: 'visita_aberta', formatos: ['story'], resumo: 'story' },
];

// ---------- Esta semana ----------

const DIA = 86400e3;

/** Coluna da direita: as agendadas dos próximos 7 dias e as publicadas dos últimos 7, por data. */
export function estaSemana<P extends PecaTela>(pecas: P[], agora = Date.now()): { agendadas: P[]; publicadas: P[] } {
  const t = (s: string | null | undefined) => (s ? new Date(s).getTime() : NaN);
  const agendadas = pecas
    .filter((p) => (p.estado === 'agendada' || p.estado === 'publicando') && t(p.agendada_para) >= agora - DIA && t(p.agendada_para) <= agora + 7 * DIA)
    .sort((a, b) => t(a.agendada_para) - t(b.agendada_para));
  const publicadas = pecas
    .filter((p) => p.estado === 'publicada' && t(p.publicada_em) >= agora - 7 * DIA && t(p.publicada_em) <= agora + DIA)
    .sort((a, b) => t(b.publicada_em) - t(a.publicada_em));
  return { agendadas, publicadas };
}

/** Título do pedido na lista: o objetivo e o imóvel, ou o começo do texto pedido. */
export function tituloPedido(x: Pedido, codigoImovel?: string | null): string {
  const objetivo = ROTULO_OBJETIVO[x.objetivo as Objetivo] ?? x.objetivo;
  if (codigoImovel) return `${objetivo} · ${codigoImovel}`;
  const t = (x.texto ?? '').trim();
  return t ? (t.length > 60 ? `${t.slice(0, 57)}…` : t) : objetivo;
}

const etapa = (id: string) => ETAPAS.find((e) => e.id === id)!;

/** "3 peças · 1 agendada": o resumo do pedido na lista. */
export function resumoPedido(x: Pedido): string {
  const n = x.pecas.length;
  const partes = [`${n} ${n === 1 ? 'peça' : 'peças'}`];
  const contar = (casa: (p: PecaTela) => boolean, s: string, pl: string) => {
    const k = x.pecas.filter(casa).length;
    if (k) partes.push(`${k} ${k === 1 ? s : pl}`);
  };
  contar((p) => semArte(p) && !TRAVADA.includes(p.estado), 'sem arte', 'sem arte');
  contar((p) => !semArte(p) && aprovavel(p), 'para aprovar', 'para aprovar');
  contar(etapa('prontas').casa, 'pronta', 'prontas');
  contar(etapa('agendadas').casa, 'agendada', 'agendadas');
  contar(etapa('publicadas').casa, 'publicada', 'publicadas');
  return partes.join(' · ');
}

// ---------- Nova peça: o fluxo único (#299) ----------

/** Os formatos do "Nova peça", nesta ordem; o primeiro é o padrão. */
export const FORMATOS_NOVA_PECA: { valor: Formato; rotulo: string }[] = [
  { valor: 'post_4x5', rotulo: 'Post (4:5)' },
  { valor: 'post_1x1', rotulo: 'Post quadrado' },
  { valor: 'story', rotulo: 'Story' },
  { valor: 'carrossel', rotulo: 'Carrossel' },
];

/** Os motivos do "Nova peça" (o `objetivo` da peça), nesta ordem; o primeiro é o padrão. */
export const MOTIVOS_NOVA_PECA: { valor: Objetivo; rotulo: string }[] = [
  { valor: 'novo_imovel', rotulo: 'Imóvel novo' },
  { valor: 'baixou_preco', rotulo: 'Baixou o preço' },
  { valor: 'vendido', rotulo: 'Vendido' },
  { valor: 'visita_aberta', rotulo: 'Visita aberta' },
];

/**
 * O corpo de `POST /estudio/pedido` da "Nova peça". De um imóvel: um formato e o motivo (Imóvel novo, o padrão), com o
 * "O que destacar", quando escrito, em `pedido` (a rota o passa aos textos). De um tema livre (R5-19): sem `imovel_id`,
 * o motivo é `destaque` (não há imóvel novo para anunciar) e o `pedido` é o tema mais o destaque. Vazio, sem a chave.
 */
export function corpoNovaPeca(v: { imovel_id?: unknown; formato?: unknown; objetivo?: unknown; destaque?: unknown; tema?: unknown }): { imovel_id?: number; formatos: Formato[]; objetivo: Objetivo; pedido?: string } {
  const formato = FORMATOS_NOVA_PECA.find((f) => f.valor === v.formato)?.valor ?? FORMATOS_NOVA_PECA[0].valor;
  const tema = String(v.tema ?? '').trim();
  const pedido = [tema.replace(/[.\s]+$/, ''), String(v.destaque ?? '').trim()].filter(Boolean).join('. ').slice(0, 1000);
  if (tema) return { formatos: [formato], objetivo: 'destaque', pedido };
  const objetivo = MOTIVOS_NOVA_PECA.find((m) => m.valor === v.objetivo)?.valor ?? MOTIVOS_NOVA_PECA[0].valor;
  return { imovel_id: Number(v.imovel_id), formatos: [formato], objetivo, ...(pedido ? { pedido } : {}) };
}

// ---------- Baixar (#299) ----------

/** A extensão do arquivo pela URL (sem a consulta); sem extensão de imagem conhecida, `jpg`. */
export function extensaoDaUrl(url: string): string {
  const caminho = String(url).split(/[?#]/)[0];
  const m = /\.(jpe?g|png|webp)$/i.exec(caminho);
  return m ? m[1].toLowerCase().replace('jpeg', 'jpg') : 'jpg';
}

/** O nome de cada imagem baixada: `{codigo-do-imovel}-{formato}-{n}.{ext}`, `n` na ordem dos slides. */
export function nomeArquivoArte(codigo: string | null | undefined, formato: string, n: number, url: string): string {
  const base = String(codigo ?? '').trim().replace(/[^\w-]+/g, '-').replace(/^-+|-+$/g, '') || 'peca';
  return `${base}-${formato}-${n}.${extensaoDaUrl(url)}`;
}

/** O `legenda.txt`: a legenda, uma linha em branco e as hashtags (o que existir). */
export function textoLegenda(p: { legenda?: unknown; hashtags?: unknown }): string {
  return [p.legenda, p.hashtags].map((x) => String(x ?? '').trim()).filter(Boolean).join('\n\n');
}

/** O que "Baixar" entrega da peça: as imagens (na ordem dos slides) e o `legenda.txt`. */
export function arquivosParaBaixar(p: PecaTela & { imovel_codigo?: unknown; legenda?: unknown; hashtags?: unknown }): { imagens: { url: string; nome: string }[]; legenda: string } {
  const artes = ((p.arquivos ?? []) as { url?: string | null; ordem?: number | null }[])
    .filter((a) => a && a.url)
    .map((a, i) => ({ a, i }))
    .sort((x, y) => (x.a.ordem ?? x.i) - (y.a.ordem ?? y.i) || x.i - y.i);
  return {
    imagens: artes.map(({ a }, k) => ({ url: a.url!, nome: nomeArquivoArte(p.imovel_codigo as string | null, p.formato, k + 1, a.url!) })),
    legenda: textoLegenda(p),
  };
}
