import { ROTULO_FORMATO, type Formato } from './estudio';
import { TRAVADA, semArte, type PecaTela } from './estudio-pedidos';

// Estúdio da rodada 4 (I7, issue #386): a lista de peças com números, a Peça e a Nova peça. A lógica que não
// depende do navegador, para os testes a travarem sem DOM.
//
// Regras de texto dos números: a legenda é "pelo link da peça", nunca "do Instagram" (o app só conta quem chegou
// pelo link; o alcance no Instagram não é guardado); toda taxa vai com a fração (a rota entrega o `texto` pronto,
// com a regra de poucos casos); sem a rota dos números (`numeros` ausente na peça, `resumo_mes` ausente na
// lista) nada é inventado: o número simplesmente não aparece.

export interface FiltroPeca {
  id: string;
  rotulo: string;
  casa: (p: PecaTela) => boolean;
}

/**
 * Os filtros da lista (R5-19): Todas · Esperam você · Agendadas · Publicadas. Cada peça cai em exatamente um
 * dos três últimos: "Esperam você" é tudo o que ainda não foi agendado nem publicado (rascunho, sem arte, aprovada
 * ou com erro); "Agendadas" inclui a que está sendo publicada agora.
 */
export const FILTROS_PECA: FiltroPeca[] = [
  { id: 'todos', rotulo: 'Todas', casa: () => true },
  { id: 'esperam', rotulo: 'Esperam você', casa: (p) => !TRAVADA.includes(p.estado) },
  { id: 'agendados', rotulo: 'Agendadas', casa: (p) => p.estado === 'agendada' || p.estado === 'publicando' },
  { id: 'publicados', rotulo: 'Publicadas', casa: (p) => p.estado === 'publicada' },
];

/** Ids de antes da I7 (`?etapa=`), para os links guardados continuarem abrindo. */
const FILTRO_ANTIGO: Record<string, string> = { andamento: 'esperam', prontas: 'esperam', arte: 'esperam', aprovar: 'esperam', agendadas: 'agendados', publicadas: 'publicados' };

/** O filtro da URL (`?filtro=`, ou o `?etapa=` antigo); qualquer outro valor, "todos". */
export function filtroValido(id: string | null | undefined, antigo?: string | null): FiltroPeca {
  const pedido = id || (antigo ? FILTRO_ANTIGO[antigo] : null) || 'todos';
  return FILTROS_PECA.find((f) => f.id === pedido) ?? FILTROS_PECA[0];
}

/** Os chips: o rótulo com a contagem de cada filtro ("Esperam você · 1"); "Todas" não leva número. */
export function chipsDaLista(pecas: PecaTela[]): { id: string; rotulo: string }[] {
  return FILTROS_PECA.map((f) => ({ id: f.id, rotulo: f.id === 'todos' ? f.rotulo : `${f.rotulo} ${pecas.filter(f.casa).length}` }));
}

/** As peças do filtro, na ordem em que a rota entrega (a mais nova primeiro). */
export const pecasDoFiltro = <P extends PecaTela>(pecas: P[], filtro: FiltroPeca): P[] => pecas.filter(filtro.casa);

/**
 * A peça aberta: `?item=` (uma peça); o `?pedido=` antigo abre a primeira peça do pedido (o id do pedido é o da
 * primeira peça dele). Nada escolhido: `null`. `naoEncontrado`: o id não é desta conta (a tela diz isso, não erra).
 */
export function pecaAberta<P extends PecaTela>(pecas: P[], q: { item?: string | null; pedido?: string | null }): { peca: P | null; naoEncontrado: boolean } {
  const id = Number(q.item) || Number(q.pedido) || null;
  if (!id) return { peca: null, naoEncontrado: false };
  const peca = pecas.find((p) => p.id === id) ?? null;
  return { peca, naoEncontrado: !peca };
}

const DIAS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

/** "sex 19 dez, 18 h" (ou "sex 19 dez, 18:30 h"), no fuso do navegador. */
export function quandoCurto(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  const hora = d.getMinutes() ? `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}` : String(d.getHours());
  return `${DIAS[d.getDay()]} ${d.getDate()} ${MESES[d.getMonth()]}, ${hora} h`;
}

/** "12 dez". */
export function diaCurto(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '—' : `${d.getDate()} ${MESES[d.getMonth()]}`;
}

/** A situação da peça na lista e na Peça: o texto do selo e a cor do `urbi-badge`. */
export function situacaoDaPeca(p: PecaTela): { rotulo: string; cor: string } {
  switch (p.estado) {
    case 'agendada':
      return { rotulo: `Agendado · ${quandoCurto(p.agendada_para)}`, cor: 'info' };
    case 'publicando':
      return { rotulo: 'Publicando…', cor: 'info' };
    case 'publicada':
      return { rotulo: `Publicado · ${diaCurto(p.publicada_em)}`, cor: 'sucesso' };
    case 'erro':
      return { rotulo: 'Com erro · espera você', cor: 'erro' };
    case 'aprovada':
      return { rotulo: 'Aprovada · espera você', cor: 'sucesso' };
    default:
      return { rotulo: semArte(p) ? 'Falta a arte · espera você' : 'Espera você', cor: 'alerta' };
  }
}

/** "Carrossel · 5 imagens · legenda pronta": o formato, as imagens que já há e se a legenda está escrita. */
export function formatoDaPeca(p: PecaTela & { legenda?: unknown }): string {
  const n = (p.arquivos ?? []).length;
  const partes = [ROTULO_FORMATO[p.formato as Formato] ?? p.formato];
  if (n) partes.push(`${n} ${n === 1 ? 'imagem' : 'imagens'}`);
  if (String(p.legenda ?? '').trim()) partes.push('legenda pronta');
  return partes.join(' · ');
}

/** O título da peça na lista (a peça institucional sem título cai no formato). */
export const tituloDaPeca = (p: PecaTela & { titulo?: unknown; imovel_titulo?: unknown }): string =>
  String(p.titulo ?? '').trim() || String(p.imovel_titulo ?? '').trim() || `Peça ${p.id}`;

export interface NumerosDaPeca {
  visitas_pagina: number;
  contatos: number;
  legenda: string;
}

const plural = (n: number, s: string, pl: string) => `${n} ${n === 1 ? s : pl}`;

/**
 * "Pelo link da peça: 214 visitas · 3 contatos", só na peça publicada e só com a rota dos números (`numeros`);
 * sem ela, `null` (nada de zero inventado). A legenda vem da rota ("pelo link da peça").
 */
export function numerosDaPeca(p: PecaTela & { numeros?: NumerosDaPeca | null }): string | null {
  const n = p.numeros;
  if (p.estado !== 'publicada' || !n || typeof n.visitas_pagina !== 'number' || typeof n.contatos !== 'number') return null;
  const legenda = (n.legenda || 'pelo link da peça').replace(/^./, (c) => c.toUpperCase());
  return `${legenda}: ${plural(n.visitas_pagina, 'visita', 'visitas')} · ${plural(n.contatos, 'contato', 'contatos')}`;
}

export interface ResumoMes {
  publicadas: number;
  contatos_das_pecas?: { texto: string; num: number; den: number } | null;
  legenda?: string;
}

/**
 * Os dois números do mês. "Contatos pelo link das peças" só existe com a rota do B5 (`resumo_mes` com
 * `contatos_das_pecas`); o valor é o texto da rota ("11 · 29% · 11 de 38" ou, com poucos casos, só a fração).
 */
export function numerosDoAlto(resumo: ResumoMes | null | undefined): { publicados: number | null; contatos: string | null; legendaContatos: string } {
  if (!resumo || typeof resumo.publicadas !== 'number') return { publicados: null, contatos: null, legendaContatos: 'Contatos pelo link das peças' };
  const f = resumo.contatos_das_pecas;
  return { publicados: resumo.publicadas, contatos: f && typeof f.texto === 'string' ? f.texto : null, legendaContatos: 'Contatos pelo link das peças' };
}

/**
 * A frase de estado do cabeçalho (R5-19): quantas peças esperam o corretor, quantas saíram no mês e quantos contatos do
 * mês vieram pelo link delas. Sem o resumo da rota, só a primeira parte (nunca um zero inventado); a taxa vai no texto
 * que a rota entrega, com a fração.
 */
export function fraseDoEstudio(pecas: PecaTela[], resumo: ResumoMes | null | undefined): string {
  const n = pecas.filter(FILTROS_PECA[1].casa).length;
  const partes = [n ? `${n} ${n === 1 ? 'peça espera' : 'peças esperam'} você.` : 'Nenhuma peça espera você.'];
  const { publicados: p, contatos, legendaContatos } = numerosDoAlto(resumo);
  if (p !== null) partes.push(p ? `${p} ${p === 1 ? 'publicada' : 'publicadas'} este mês.` : 'Nenhuma publicada este mês.');
  if (contatos) partes.push(`${legendaContatos}: ${contatos.replace(/^Ainda/, 'ainda')}.`);
  return partes.join(' ');
}

/** O nome da campanha que o link da peça leva (`utm_campaign`), lido do link que a rota entrega; a tela não monta o link. */
export function campanhaDoLink(link: string | null | undefined): string | null {
  if (!link) return null;
  try {
    return new URL(link, 'https://exemplo.invalid').searchParams.get('utm_campaign') || null;
  } catch {
    return null;
  }
}
