// Números do corretor (bloco 4b, spec 11.2). Puro: recebe as linhas já lidas e devolve os KPIs.
// Coorte = negócios criados no período. "Chegou a uma etapa" usa o marco mais avançado que o
// negócio alcançou (`negocios.marco_max`), nunca o nome da etapa.
import { comissaoValorC } from './crm';
import { iso } from './funil';

/** Sequência dos marcos em cada funil: "chegou a X" = alcançou X ou algum marco depois dele. */
export const SEQUENCIA_MARCOS: Record<string, string[]> = {
  compra: ['novo', 'atendimento', 'qualificado', 'visita', 'visitou', 'proposta', 'documentacao'],
  venda_captacao: ['contato', 'avaliacao', 'autorizacao', 'anunciado', 'proposta'],
};

/** O marco mais avançado entre o atual e o novo, na sequência do funil. */
export function marcoMaisAvancado(pipeline: string, atual: string | null | undefined, novo: string | null | undefined): string | null {
  const seq = SEQUENCIA_MARCOS[pipeline] ?? [];
  const ia = atual ? seq.indexOf(atual) : -1;
  const ib = novo ? seq.indexOf(novo) : -1;
  if (ia < 0 && ib < 0) return atual ?? novo ?? null;
  return ib > ia ? novo! : atual!;
}

export interface NegocioNum {
  pipeline: string;
  criado_em: unknown;
  ganho_em: unknown;
  perdido_em: unknown;
  marco_max: string | null;
  motivo_perda: string | null;
  valor_estimado_c: number | null;
  comissao_pct: number | string | null;
  /** Comissão prevista informada em centavos (#282); sem ela, vale valor × percentual. */
  comissao_valor_c?: number | null;
  origem_canal?: string | null;
  /** Cliente do negócio: conta os clientes únicos da coorte. */
  contato_id?: number | null;
  /** Probabilidade da etapa atual (0–1) e se ela está em andamento. */
  probabilidade?: number | string | null;
  aberto?: boolean;
  /** Valor final da negociação ganha (`negociacoes.valor_final_c`), quando há. */
  valor_final_c?: number | null;
  /** Ids para os filtros da Conversão (#361). */
  id?: number;
  origem_id?: number | null;
  imovel_id?: number | null;
}

const dentro = (v: unknown, de: string, ate: string) => {
  const t = iso(v);
  return !!t && t >= de && t < ate;
};
const taxa = (a: number, b: number) => (b === 0 ? null : Math.round((a / b) * 1000) / 1000);

export function chegou(n: NegocioNum, marco: string): boolean {
  if (n.ganho_em) return true; // ganho passou por todas
  const seq = SEQUENCIA_MARCOS[n.pipeline] ?? [];
  const alvo = seq.indexOf(marco);
  const max = n.marco_max ? seq.indexOf(n.marco_max) : -1;
  return alvo >= 0 && max >= alvo;
}

/** Quantos negócios da coorte chegaram a cada etapa do funil de compra (contagens, não taxas). */
export interface EtapasFunil {
  leads: number;
  atendimento: number;
  visitou: number;
  proposta: number;
  ganhos: number;
}

/** Leads de um canal e a situação deles hoje: ganhos, em andamento ou perdidos. */
export interface Origem {
  canal: string;
  leads: number;
  /** Dos leads do canal, quantos chegaram a "Visitou" ou além (as "Melhores origens" de P10). */
  visitaram: number;
  ganhos: number;
  abertos: number;
  perdidos: number;
}

export interface Kpis {
  leads: number;
  clientes_unicos: number;
  etapas: EtapasFunil;
  lead_atendimento: number | null;
  lead_visita: number | null;
  visita_proposta: number | null;
  proposta_ganho: number | null;
  conversao_total: number | null;
  ganhos: number;
  ciclo_medio_dias: number | null;
  vgv_c: number | null;
  captacoes: number;
  motivos_perda: { motivo: string; quantidade: number }[];
  por_origem: Origem[];
}

/** KPIs de um período [de, ate) (spec 11.2). */
export function calcularKpis(negocios: NegocioNum[], de: string, ate: string): Kpis {
  const compra = negocios.filter((n) => n.pipeline === 'compra');
  const coorte = compra.filter((n) => dentro(n.criado_em, de, ate));
  const leads = coorte.length;
  const nAtend = coorte.filter((n) => chegou(n, 'atendimento')).length;
  const nVisitou = coorte.filter((n) => chegou(n, 'visitou')).length;
  const nProposta = coorte.filter((n) => chegou(n, 'proposta')).length;
  const ganhosCoorte = coorte.filter((n) => n.ganho_em).length;
  // Ganhos e perdas pelo momento em que aconteceram (não pela coorte).
  const ganhosPeriodo = compra.filter((n) => dentro(n.ganho_em, de, ate));
  const ciclos = ganhosPeriodo
    .map((n) => (new Date(iso(n.ganho_em)!).getTime() - new Date(iso(n.criado_em)!).getTime()) / 86400e3)
    .filter((d) => Number.isFinite(d) && d >= 0);
  const perdidos = compra.filter((n) => dentro(n.perdido_em, de, ate));
  const motivos = new Map<string, number>();
  for (const n of perdidos) motivos.set(n.motivo_perda ?? 'sem_motivo', (motivos.get(n.motivo_perda ?? 'sem_motivo') ?? 0) + 1);
  const origens = new Map<string, Origem>();
  for (const n of coorte) {
    const c = n.origem_canal ?? 'nao_informada';
    const o = origens.get(c) ?? { canal: c, leads: 0, visitaram: 0, ganhos: 0, abertos: 0, perdidos: 0 };
    o.leads++;
    if (chegou(n, 'visitou')) o.visitaram++;
    if (n.ganho_em) o.ganhos++;
    else if (n.perdido_em) o.perdidos++;
    else o.abertos++;
    origens.set(c, o);
  }
  const clientes = new Set(coorte.map((n, i) => n.contato_id ?? `sem-${i}`));
  const vendas = negocios.filter((n) => n.pipeline === 'venda_captacao' && dentro(n.criado_em, de, ate));
  return {
    leads,
    clientes_unicos: clientes.size,
    etapas: { leads, atendimento: nAtend, visitou: nVisitou, proposta: nProposta, ganhos: ganhosCoorte },
    lead_atendimento: taxa(nAtend, leads),
    lead_visita: taxa(nVisitou, leads),
    visita_proposta: taxa(nProposta, nVisitou),
    proposta_ganho: taxa(ganhosCoorte, nProposta),
    conversao_total: taxa(ganhosCoorte, leads),
    ganhos: ganhosPeriodo.length,
    ciclo_medio_dias: ciclos.length ? Math.round((ciclos.reduce((a, b) => a + b, 0) / ciclos.length) * 10) / 10 : null,
    // VGV: só faz sentido havendo negócios; sem nenhum, `null` (spec 11.2).
    vgv_c: negocios.length ? ganhosPeriodo.reduce((s, n) => s + (n.valor_estimado_c ?? 0), 0) : null,
    captacoes: vendas.filter((n) => chegou(n, 'autorizacao')).length,
    motivos_perda: [...motivos].map(([motivo, quantidade]) => ({ motivo, quantidade })).sort((a, b) => b.quantidade - a.quantidade),
    por_origem: [...origens.values()].sort((a, b) => b.leads - a.leads),
  };
}

/**
 * Comissão prevista ponderada (6.12, #282): Σ comissão prevista × probabilidade da etapa dos negócios
 * em andamento. A comissão prevista é o valor informado (`comissao_valor_c`) quando existe; sem ele,
 * valor × percentual, exatamente como antes (negócio antigo dá o mesmo número). Negócio sem comissão
 * prevista, ou sem valor para calcular a partir do percentual, fica de fora e é contado à parte.
 */
export function previsaoPonderada(negocios: NegocioNum[]): { valor_c: number | null; sem_dados: number } {
  const abertos = negocios.filter((n) => n.aberto);
  if (!abertos.length) return { valor_c: null, sem_dados: 0 };
  let total = 0;
  let semDados = 0;
  for (const n of abertos) {
    if (n.comissao_valor_c !== null && n.comissao_valor_c !== undefined) {
      total += Number(n.comissao_valor_c) * Number(n.probabilidade ?? 0);
      continue;
    }
    const pct = n.comissao_pct === null || n.comissao_pct === undefined ? null : Number(n.comissao_pct);
    if (!n.valor_estimado_c || pct === null || Number.isNaN(pct)) {
      semDados++;
      continue;
    }
    total += n.valor_estimado_c * pct * Number(n.probabilidade ?? 0);
  }
  return { valor_c: Math.round(total), sem_dados: semDados };
}

/** Período [de, ate) terminando agora, e o anterior de mesmo tamanho, para comparar. */
export function periodos(dias: number, agora = new Date()) {
  const ate = agora.toISOString();
  const de = new Date(agora.getTime() - dias * 86400e3).toISOString();
  const deAnterior = new Date(agora.getTime() - 2 * dias * 86400e3).toISOString();
  return { atual: { de, ate }, anterior: { de: deAnterior, ate: de } };
}

/** Quantos intervalos cada período mostra no gráfico de leads: dia a dia até 30 dias, semana e mês acima. */
const INTERVALOS: Record<number, number> = { 7: 7, 30: 30, 90: 13, 365: 12 };

/**
 * Leads (negócios de compra criados) por intervalo do período e do anterior, alinhados pela posição:
 * o 1º intervalo do atual se compara ao 1º do anterior. O rótulo é o início de cada intervalo do atual.
 */
export function serieDeLeads(negocios: NegocioNum[], dias: number, agora = new Date()) {
  const n = INTERVALOS[dias] ?? Math.min(dias, 30);
  const passo = (dias * 86400e3) / n;
  const fim = agora.getTime();
  const inicio = fim - dias * 86400e3;
  const atual = new Array<number>(n).fill(0);
  const anterior = new Array<number>(n).fill(0);
  for (const neg of negocios) {
    if (neg.pipeline !== 'compra') continue;
    const t = iso(neg.criado_em);
    if (!t) continue;
    const ms = new Date(t).getTime();
    if (ms >= inicio && ms < fim) atual[Math.min(n - 1, Math.floor((ms - inicio) / passo))]++;
    else if (ms >= inicio - dias * 86400e3 && ms < inicio) anterior[Math.min(n - 1, Math.floor((ms - inicio + dias * 86400e3) / passo))]++;
  }
  const rotulo = (d: Date) =>
    dias >= 365
      ? d.toLocaleDateString('pt-BR', { month: 'short', year: '2-digit', timeZone: 'America/Sao_Paulo' }).replace(' de ', '/').replace('.', '')
      : d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', timeZone: 'America/Sao_Paulo' });
  const categorias = atual.map((_, i) => rotulo(new Date(inicio + i * passo)));
  return { categorias, atual, anterior };
}

/**
 * Horário comercial usado em "Contatos por horário" (P10): das 8h às 19h, no fuso da conta. O app ainda
 * não tem horário de atendimento configurável (Ajustes › Horário de atendimento guarda só prazos):
 * quando tiver, este padrão dá lugar ao do corretor.
 */
/**
 * Valor em reais para um KPI (P10, #180): sem centavos a partir de R$ 1.000 (o cartão quebrava em
 * "R$ 104.825, / 00"); abaixo disso, com centavos. Sem valor, "—".
 */
export function reaisKpi(centavos: number | null | undefined): string {
  if (centavos === null || centavos === undefined || !Number.isFinite(centavos)) return '—';
  const inteiro = Math.abs(centavos) >= 100_000;
  return (centavos / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', minimumFractionDigits: inteiro ? 0 : 2, maximumFractionDigits: inteiro ? 0 : 2 });
}

export const HORARIO_COMERCIAL = { inicio: 8, fim: 19 } as const;
export const foraDoHorario = (hora: number) => hora < HORARIO_COMERCIAL.inicio || hora >= HORARIO_COMERCIAL.fim;

/** Hora (0–23) de um instante no fuso dado; fuso inválido cai no de Brasília. */
export function horaNoFuso(instante: string, fuso?: string | null): number {
  const d = new Date(instante);
  const ler = (tz: string) => Number(new Intl.DateTimeFormat('en-GB', { hour: '2-digit', hourCycle: 'h23', timeZone: tz }).format(d));
  try {
    return ler(fuso || 'America/Sao_Paulo');
  } catch {
    return ler('America/Sao_Paulo');
  }
}

/** Leads (negócios de compra criados em [de, ate)) por hora do dia, e quantos chegaram fora do horário comercial. */
export function leadsPorHora(negocios: NegocioNum[], de: string, ate: string, fuso?: string | null) {
  const horas = new Array<number>(24).fill(0);
  for (const n of negocios) {
    if (n.pipeline !== 'compra' || !dentro(n.criado_em, de, ate)) continue;
    horas[horaNoFuso(iso(n.criado_em)!, fuso)]++;
  }
  const fora = horas.reduce((s, v, h) => s + (foraDoHorario(h) ? v : 0), 0);
  return { horas, fora, inicio: HORARIO_COMERCIAL.inicio, fim: HORARIO_COMERCIAL.fim };
}

/** "Melhores origens" (P10): os canais cujos leads mais chegaram à visita; empate, mais leads. */
export function melhoresOrigens(origens: Origem[], quantas = 4): Origem[] {
  return [...origens].filter((o) => o.leads > 0).sort((a, b) => b.visitaram - a.visitaram || b.leads - a.leads).slice(0, quantas);
}

export interface Melhoria {
  /** A leitura, em uma ou duas frases, só com números do período. */
  texto: string;
  /** O maior motivo de perda do período, que vira o filtro de "Ver os N clientes". */
  motivo: string | null;
  /** Clientes distintos perdidos por esse motivo no período (o N do botão). */
  clientes: number;
}

const pctTexto = (v: number) => `${Math.round(v * 100)}%`;

/**
 * "O que melhorar" (P10): leitura feita pelo código a partir dos números do período, sem IA (o mapa
 * 11.8 não dá slot ao P10, e uma leitura calculada nunca inventa número). Aponta o passo do funil que
 * mais perde e o motivo de perda mais comum, com os clientes perdidos por ele.
 */
export function oQueMelhorar(negocios: NegocioNum[], k: Kpis, de: string, ate: string, rotuloMotivo: (m: string) => string = (m) => m): Melhoria {
  if (!k.leads) {
    return { texto: 'Nenhum lead no período. Quando os contatos chegarem, a leitura mostra onde eles param no funil.', motivo: null, clientes: 0 };
  }
  const passos: [string, number | null][] = [
    ['dos contatos chegam à visita', k.lead_visita],
    ['das visitas viram proposta', k.visita_proposta],
    ['das propostas viram venda', k.proposta_ganho],
  ];
  const medidos = passos.filter((p): p is [string, number] => p[1] !== null);
  const frases: string[] = [];
  if (medidos.length) {
    const pior = medidos.reduce((a, b) => (b[1] < a[1] ? b : a));
    const melhor = medidos.reduce((a, b) => (b[1] > a[1] ? b : a));
    frases.push(
      melhor === pior
        ? `Só ${pctTexto(pior[1])} ${pior[0]}.`
        : `${pctTexto(melhor[1])} ${melhor[0]}, mas só ${pctTexto(pior[1])} ${pior[0]}: é aí que mais se perde.`,
    );
  }
  const motivo = k.motivos_perda.find((m) => m.motivo !== 'sem_motivo')?.motivo ?? null;
  let clientes = 0;
  if (motivo) {
    // N conta só negócio com cliente: é a mesma regra da lista que [Ver os N clientes] abre.
    const ids = new Set(
      negocios.filter((n) => n.pipeline === 'compra' && n.motivo_perda === motivo && dentro(n.perdido_em, de, ate) && n.contato_id).map((n) => n.contato_id),
    );
    clientes = ids.size;
    const qtd = k.motivos_perda.find((m) => m.motivo === motivo)!.quantidade;
    // "Informado": as perdas sem motivo ficam fora da escolha e podem ser mais numerosas.
    frases.push(`O motivo de perda informado mais comum foi "${rotuloMotivo(motivo)}" (${qtd} ${qtd === 1 ? 'negócio' : 'negócios'}): vale retomar esses clientes.`);
  }
  if (!frases.length) frases.push('Ainda há poucos dados no período para apontar onde se perde mais.');
  return { texto: frases.join(' '), motivo, clientes };
}

/** Resposta de `GET /numeros` no que o CSV usa. */
export interface RespostaNumeros {
  dias: number;
  origem: string | null;
  periodo: { de: string; ate: string };
  atual: Kpis & { visitas: number | null };
  anterior: Kpis & { visitas: number | null };
  previsao: { valor_c: number | null; sem_dados: number };
  por_hora: { horas: number[]; fora: number };
  conteudo?: { publicadas: number; publicadas_anterior: number };
  /** Os filtros a que os números respondem. */
  conversao?: { filtros?: { imovel_id?: number | null; tipo?: string | null } };
}

/**
 * [Exportar CSV] de Números (P10): uma linha por indicador, com o período e o anterior, mais as
 * origens, os motivos de perda e os leads por hora. Só agregados da conta, nunca dado de cliente.
 * Com filtro por imóvel ou tipo, a planilha diz qual.
 */
export function linhasCsvNumeros(
  r: RespostaNumeros,
  rotuloCanal: (c: string) => string,
  rotuloMotivo: (m: string) => string,
  rotuloImovel: (id: number) => string = (id) => `#${id}`,
  rotuloTipo: (t: string) => string = (t) => t,
): { cabecalho: string[]; linhas: unknown[][] } {
  const { imovel_id, tipo } = r.conversao?.filtros ?? {};
  const a = r.atual;
  const b = r.anterior;
  const taxa = (v: number | null) => (v === null ? '' : `${(Math.round(v * 1000) / 10).toString().replace('.', ',')}%`);
  const reais = (c: number | null) => (c === null ? '' : (c / 100).toFixed(2).replace('.', ','));
  const linhas: unknown[][] = [
    ['Período', `Últimos ${r.dias} dias`, `${r.dias} dias anteriores`],
    ['Origem', r.origem ? rotuloCanal(r.origem) : 'Todas', ''],
    ...(imovel_id ? [['Imóvel', rotuloImovel(imovel_id), '']] : []),
    ...(tipo ? [['Tipo', rotuloTipo(tipo), '']] : []),
    ['Leads', a.leads, b.leads],
    ['Clientes únicos', a.clientes_unicos, b.clientes_unicos],
    ['Chegaram a Em atendimento', a.etapas.atendimento, b.etapas.atendimento],
    ['Chegaram a Visitou', a.etapas.visitou, b.etapas.visitou],
    ['Chegaram a Proposta', a.etapas.proposta, b.etapas.proposta],
    ['Ganhos da turma', a.etapas.ganhos, b.etapas.ganhos],
    ['Lead → atendimento', taxa(a.lead_atendimento), taxa(b.lead_atendimento)],
    ['Lead → visita', taxa(a.lead_visita), taxa(b.lead_visita)],
    ['Visita → proposta', taxa(a.visita_proposta), taxa(b.visita_proposta)],
    ['Proposta → ganho', taxa(a.proposta_ganho), taxa(b.proposta_ganho)],
    ['Conversão total', taxa(a.conversao_total), taxa(b.conversao_total)],
    ['Vendas no período', a.ganhos, b.ganhos],
    ['VGV (R$)', reais(a.vgv_c), reais(b.vgv_c)],
    ['Ciclo médio (dias)', a.ciclo_medio_dias ?? '', b.ciclo_medio_dias ?? ''],
    ['Visitas feitas', a.visitas ?? '', b.visitas ?? ''],
    ['Captações', a.captacoes, b.captacoes],
    ['Comissão prevista hoje (R$)', reais(r.previsao.valor_c), ''],
    ['Leads fora do horário comercial', r.por_hora.fora, ''],
  ];
  if (r.conteudo) linhas.push(['Peças publicadas', r.conteudo.publicadas, r.conteudo.publicadas_anterior]);
  for (const o of a.por_origem) linhas.push([`Leads de ${rotuloCanal(o.canal)}`, o.leads, b.por_origem.find((x) => x.canal === o.canal)?.leads ?? 0]);
  for (const m of a.motivos_perda) linhas.push([`Perdidos por ${rotuloMotivo(m.motivo)}`, m.quantidade, b.motivos_perda.find((x) => x.motivo === m.motivo)?.quantidade ?? 0]);
  r.por_hora.horas.forEach((n, h) => linhas.push([`Leads das ${h}h`, n, '']));
  return { cabecalho: ['Indicador', 'Este período', 'Período anterior'], linhas };
}

// ---------- Resultados no Hoje (#285, M9) ----------

/** Períodos do cartão "Resultados" do Hoje: 7 dias (padrão) ou 30 dias. */
export const DIAS_DO_HOJE = [7, 30] as const;

/** Teto de linhas por tabela na leitura do Hoje; acima dele a resposta traz `parcial: true`. */
export const TETO_HOJE = 5000;

/** Origens mostradas em "De onde vêm"; as demais somam em "Outras (N)". */
export const ORIGENS_NO_HOJE = 5;

/** Mediana, em minutos inteiros (arredondada), de uma lista de durações em minutos; vazia → null. */
export function medianaMinutos(valores: number[]): number | null {
  const v = valores.filter((x) => Number.isFinite(x)).sort((a, b) => a - b);
  if (!v.length) return null;
  const m = Math.floor(v.length / 2);
  return Math.round(v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2);
}

/** "12 min", "3 h 20 min", "3 h", "1 dia", "2 dias". Sem valor, null (a tela mostra a frase). */
export function duracaoTexto(minutos: number | null | undefined): string | null {
  if (minutos === null || minutos === undefined || !Number.isFinite(minutos) || minutos < 0) return null;
  const m = Math.round(minutos);
  if (m < 60) return `${m} min`;
  if (m < 1440) {
    const h = Math.floor(m / 60);
    const r = m % 60;
    return r ? `${h} h ${r} min` : `${h} h`;
  }
  const d = Math.floor(m / 1440);
  return d === 1 ? '1 dia' : `${d} dias`;
}

/** Negócio como o Hoje lê: o de Números mais o id do contato (já em `NegocioNum`). */
export interface EntradaHoje {
  dias: number;
  agora: Date;
  /** Negócios da conta (os mesmos de Números, por `negociosParaNumeros`). */
  negocios: NegocioNum[];
  /** Atividades `feita` (qualquer tipo): `contato_id` e `quando`. */
  atividadesFeitas: { contato_id?: number | null; quando?: unknown }[];
  /** Envios ao contato: `contato_id` e `enviado_em`. */
  envios: { contato_id?: number | null; enviado_em?: unknown }[];
  /** Conversas com resposta humana: `contato_id` e `primeira_resposta_humana_em`. */
  conversas: { contato_id?: number | null; primeira_resposta_humana_em?: unknown }[];
  /** Visitas (atividades `tipo 'visita'`): `criado_em` e `status`. */
  visitas: { criado_em?: unknown; status?: string }[];
  /** Alguma leitura bateu no teto (`TETO_HOJE`). */
  parcial?: boolean;
}

export interface ResultadosHoje {
  dias: number;
  periodo: { de: string; ate: string };
  /** Há negócio de compra na conta (sem nenhum, a tela troca o "0" de leads pela frase). */
  tem_negocios: boolean;
  leads_novos: number;
  /** Mediana em minutos do primeiro contato dos leads do período que tiveram contato; nenhum → null. */
  tempo_primeiro_contato_min: number | null;
  leads_com_contato: number;
  leads_total: number;
  visitas_marcadas: number;
  negocios_abertos: number;
  /** Σ comissão prevista dos negócios abertos, sem ponderar; nenhum aberto com comissão → null. */
  comissao_em_jogo_c: number | null;
  /** Leads do período por canal (`nao_informada` sem origem), do maior para o menor, empate pelo rótulo. */
  origens: { canal: string; leads: number }[];
  /**
   * Os números devolvidos sem medida, com o motivo (`MOTIVOS_INDISPONIVEL_HOJE`, ou
   * `MOTIVO_LEITURA_PARCIAL_HOJE` no tempo de primeiro contato de uma leitura parcial); sempre um objeto,
   * `{}` quando tudo foi medido.
   */
  indisponivel: Partial<Record<keyof typeof MOTIVOS_INDISPONIVEL_HOJE, string>>;
  parcial: boolean;
}

const ms = (v: unknown) => {
  const t = iso(v);
  return t ? new Date(t).getTime() : NaN;
};

/**
 * Comissão prevista de um negócio, em centavos inteiros, pela MESMA regra do app para um negócio
 * (`comissaoValorC`, D-131): o valor informado (#282) quando é inteiro e não negativo; senão,
 * round_half_up(valor × percentual em pontos-base), só com inteiros; sem dados, null.
 */
export function comissaoPrevista(n: NegocioNum): number | null {
  return comissaoValorC(n.valor_estimado_c, n.comissao_pct, n.comissao_valor_c);
}

/**
 * Motivos de um número do Hoje sem medida (`resultados.indisponivel`): a chave é o campo, o valor é o
 * código. Ausência é frase, não zero.
 */
export const MOTIVOS_INDISPONIVEL_HOJE = {
  /** `leads_novos` (e as origens): a conta não tem nenhum negócio de compra. */
  leads_novos: 'sem_negocios_de_compra',
  /** `tempo_primeiro_contato_min`: nenhum lead do período teve contato registrado. */
  tempo_primeiro_contato_min: 'sem_lead_com_contato',
  /** `comissao_em_jogo_c`: nenhum negócio aberto tem comissão (valor ou percentual com valor do negócio). */
  comissao_em_jogo_c: 'sem_comissao_prevista',
} as const;

/**
 * Motivo de `tempo_primeiro_contato_min` sem medida quando alguma leitura bateu no teto (`parcial`):
 * os contatos que faltam podem estar além do teto, então não se afirma que nenhum lead teve contato.
 */
export const MOTIVO_LEITURA_PARCIAL_HOJE = 'leitura_parcial';

/**
 * Os números do cartão "Resultados" do Hoje (#285), puros e determinísticos: mesmos dados, mesmo resultado.
 * - Leads novos: negócios de compra criados em [agora − dias, agora) — a mesma conta de `leads` em Números.
 * - Tempo de primeiro contato: mediana de (primeiro contato − criação do lead) dos leads do período; o primeiro
 *   contato é o menor entre atividade feita, envio e primeira resposta humana na conversa do contato, desde a
 *   criação do lead e até agora.
 * - Visitas marcadas: visitas criadas no período, fora as canceladas.
 * - Negócios em aberto: negócios de compra numa etapa aberta, agora (o período não se aplica).
 * - Comissão prevista em jogo: Σ comissão prevista dos negócios abertos (todos os funis), sem probabilidade;
 *   cada negócio já em centavos inteiros (`comissaoPrevista`), a soma em inteiros.
 * - `indisponivel`: cada número sem medida, com o motivo (`MOTIVOS_INDISPONIVEL_HOJE`); tudo medido = `{}`.
 *   Tempo sem medida numa leitura parcial leva `MOTIVO_LEITURA_PARCIAL_HOJE`, não `sem_lead_com_contato`.
 */
export function resumoDoHoje(e: EntradaHoje): ResultadosHoje {
  const p = periodos(e.dias, e.agora).atual;
  const agoraMs = e.agora.getTime();
  const compra = e.negocios.filter((n) => n.pipeline === 'compra');
  const leads = compra.filter((n) => dentro(n.criado_em, p.de, p.ate));
  // Contatos de cada fonte: os instantes, por contato, uma passada por tabela (sem N+1).
  const porContato = new Map<number, number[]>();
  const anotar = (contato: number | null | undefined, v: unknown) => {
    const t = ms(v);
    if (!contato || !Number.isFinite(t) || t > agoraMs) return;
    const lista = porContato.get(Number(contato)) ?? [];
    lista.push(t);
    porContato.set(Number(contato), lista);
  };
  for (const a of e.atividadesFeitas) anotar(a.contato_id, a.quando);
  for (const x of e.envios) anotar(x.contato_id, x.enviado_em);
  for (const c of e.conversas) anotar(c.contato_id, c.primeira_resposta_humana_em);
  const tempos: number[] = [];
  for (const n of leads) {
    const criado = ms(n.criado_em);
    const instantes = n.contato_id ? (porContato.get(Number(n.contato_id)) ?? []) : [];
    const depois = instantes.filter((t) => t >= criado);
    if (depois.length) tempos.push((Math.min(...depois) - criado) / 60000);
  }
  const abertos = e.negocios.filter((n) => n.aberto);
  const comissoes = abertos.map(comissaoPrevista).filter((c): c is number => c !== null);
  const contagem = new Map<string, number>();
  for (const n of leads) contagem.set(n.origem_canal ?? 'nao_informada', (contagem.get(n.origem_canal ?? 'nao_informada') ?? 0) + 1);
  const tempo = medianaMinutos(tempos);
  const comissao = comissoes.length ? comissoes.reduce((s, c) => s + c, 0) : null;
  // Ordem fixa das chaves (a da declaração dos motivos): mesma entrada, mesmo objeto.
  const indisponivel: ResultadosHoje['indisponivel'] = {};
  if (!compra.length) indisponivel.leads_novos = MOTIVOS_INDISPONIVEL_HOJE.leads_novos;
  if (tempo === null) indisponivel.tempo_primeiro_contato_min = e.parcial ? MOTIVO_LEITURA_PARCIAL_HOJE : MOTIVOS_INDISPONIVEL_HOJE.tempo_primeiro_contato_min;
  if (comissao === null) indisponivel.comissao_em_jogo_c = MOTIVOS_INDISPONIVEL_HOJE.comissao_em_jogo_c;
  return {
    dias: e.dias,
    periodo: p,
    tem_negocios: compra.length > 0,
    leads_novos: leads.length,
    tempo_primeiro_contato_min: tempo,
    leads_com_contato: tempos.length,
    leads_total: leads.length,
    visitas_marcadas: e.visitas.filter((v) => v.status !== 'cancelada' && dentro(v.criado_em, p.de, p.ate)).length,
    negocios_abertos: compra.filter((n) => n.aberto).length,
    comissao_em_jogo_c: comissao,
    origens: [...contagem].map(([canal, leads]) => ({ canal, leads })).sort((a, b) => b.leads - a.leads || a.canal.localeCompare(b.canal, 'pt-BR')),
    indisponivel,
    parcial: !!e.parcial,
  };
}

/**
 * "De onde vêm" no Hoje: as `quantas` maiores origens, com o rótulo em português, e o resto somado em
 * "Outras (N)". Ordem: quantidade decrescente, empate pelo rótulo (determinístico). A barra é a fração
 * da maior origem (0–1).
 */
export function origensDoHoje(origens: { canal: string; leads: number }[], rotulo: (canal: string) => string, quantas = ORIGENS_NO_HOJE) {
  const linhas = origens
    .filter((o) => o.leads > 0)
    .map((o) => ({ canal: o.canal, rotulo: rotulo(o.canal), leads: o.leads }))
    .sort((a, b) => b.leads - a.leads || a.rotulo.localeCompare(b.rotulo, 'pt-BR'));
  const mostradas = linhas.slice(0, quantas);
  const resto = linhas.slice(quantas);
  const maior = mostradas[0]?.leads ?? 0;
  return {
    linhas: mostradas.map((o) => ({ ...o, fracao: maior ? o.leads / maior : 0 })),
    outras: resto.length ? { origens: resto.length, leads: resto.reduce((s, o) => s + o.leads, 0) } : null,
  };
}

// ---------- Primeiro contato (#362, bloco B2) ----------

export interface PrimeiroContato {
  /** Mediana, em minutos, de `primeiro_contato_em − criado_em` dos clientes do período que já tiveram contato. */
  mediana_min: number | null;
  texto: string;
  /** Clientes que entraram na conta no período. */
  leads: number;
  /** Desses, quantos ainda não tiveram o primeiro contato. */
  esperando: number;
  forma: 'valor' | 'frase';
  /** A leitura dos clientes do período passou do teto: os números podem estar cortados. */
  parcial: boolean;
}

/**
 * Tempo até o primeiro contato (#362): entre os clientes criados em [de, ate), a mediana do tempo entre a
 * criação e `primeiro_contato_em` (gravado uma vez no primeiro contato humano), com quantos entraram e
 * quantos ainda esperam. Vale para quem veio do formulário, do Atendente, do portal ou foi cadastrado à mão.
 * Sem cliente com contato, frase (nunca zero).
 */
export function primeiroContatoDoPeriodo(contatos: { criado_em?: unknown; primeiro_contato_em?: unknown }[], de: string, ate: string, parcial = false): PrimeiroContato {
  const doPeriodo = contatos.filter((c) => dentro(c.criado_em, de, ate));
  const tempos: number[] = [];
  let esperando = 0;
  for (const c of doPeriodo) {
    const primeiro = ms(c.primeiro_contato_em);
    if (!Number.isFinite(primeiro)) {
      esperando++;
      continue;
    }
    tempos.push(Math.max(0, (primeiro - ms(c.criado_em)) / 60000));
  }
  const mediana = medianaMinutos(tempos);
  const base = { leads: doPeriodo.length, esperando, parcial };
  if (mediana === null) {
    return { mediana_min: null, texto: doPeriodo.length ? 'Ainda sem primeiro contato neste período' : 'Nenhum cliente novo neste período', forma: 'frase', ...base };
  }
  return { mediana_min: mediana, texto: duracaoTexto(mediana)!, forma: 'valor', ...base };
}

// ---------- Conversão com contagem (#361, bloco B1 de specs/fluxo_de_negocio.md § 3) ----------
//
// Regra A do dono: toda taxa sai com o numerador e o denominador. Regra de poucos casos (§ 3.3):
// denominador 0 → frase; 1 a 9 → só a fração; 10 ou mais → porcentagem com uma casa e a fração.
// A tela mostra o `texto` como veio: não recalcula nem reformata.

/** A partir deste denominador a taxa vira porcentagem; abaixo dele, só a fração. */
export const MINIMO_PORCENTAGEM = 10;
/** Coorte padrão das taxas que terminam em venda: a venda leva semanas, e com 30 dias a coorte ainda está aberta. */
export const COORTE_VENDA_DIAS = 90;

export type FormaFracao = 'porcentagem' | 'fracao' | 'frase';

export interface Fracao {
  num: number;
  den: number;
  /** Porcentagem com uma casa decimal; `null` abaixo de `MINIMO_PORCENTAGEM` casos. */
  pct: number | null;
  forma: FormaFracao;
  texto: string;
}

const umaCasa = (v: number) => v.toFixed(1).replace('.', ',');
const pct1 = (num: number, den: number) => Math.round((num / den) * 1000) / 10;

/**
 * A fração pela regra de poucos casos. `frase` é o texto de quando não há denominador ("Ainda sem visitas
 * neste período"). Contagem inválida (negativa ou não inteira) conta como zero.
 */
export function fracao(num: number, den: number, frase: string): Fracao {
  const n = Number.isInteger(num) && num > 0 ? num : 0;
  const d = Number.isInteger(den) && den > 0 ? den : 0;
  if (d === 0) return { num: n, den: 0, pct: null, forma: 'frase', texto: frase };
  if (d < MINIMO_PORCENTAGEM) return { num: n, den: d, pct: null, forma: 'fracao', texto: `${n} de ${d} · poucos casos` };
  const p = pct1(n, d);
  return { num: n, den: d, pct: p, forma: 'porcentagem', texto: `${umaCasa(p)}% · ${n} de ${d}` };
}

/** A passagem de um passo do funil para o seguinte: "412 → 38 · 9,2%", ou "6 → 2 · poucos casos". */
export function passagem(num: number, den: number, frase: string): Fracao {
  const f = fracao(num, den, frase);
  if (f.forma === 'porcentagem') return { ...f, texto: `${f.den} → ${f.num} · ${umaCasa(f.pct!)}%` };
  if (f.forma === 'fracao') return { ...f, texto: `${f.den} → ${f.num} · poucos casos` };
  return f;
}

/** As sete taxas de conversão (§ 3), na ordem do funil. */
export const TAXAS_CONVERSAO = ['anuncio_contato', 'contato_visita', 'marcou_visitou', 'visita_proposta', 'visita_venda', 'proposta_venda', 'contato_venda'] as const;
export type ChaveTaxa = (typeof TAXAS_CONVERSAO)[number];

/** Frase de cada taxa sem denominador, e se ela termina em venda (coorte de 90 dias). */
export const DEF_TAXAS: Record<ChaveTaxa, { frase: string; venda: boolean }> = {
  anuncio_contato: { frase: 'Ainda sem visitas à Página neste período', venda: false },
  contato_visita: { frase: 'Ainda sem contatos neste período', venda: false },
  marcou_visitou: { frase: 'Ainda sem visitas marcadas neste período', venda: false },
  visita_proposta: { frase: 'Ainda sem visitas neste período', venda: false },
  visita_venda: { frase: 'Ainda sem visitas neste período', venda: true },
  proposta_venda: { frase: 'Ainda sem propostas neste período', venda: true },
  contato_venda: { frase: 'Ainda sem contatos neste período', venda: true },
};

/** Frase de `anuncio_contato` com filtro: as visitas à Página não guardam imóvel, origem nem cliente. */
export const FRASE_ANUNCIO_COM_FILTRO = 'Com filtro, sem esta taxa: as visitas à Página não guardam imóvel nem origem';

/** Quantos negócios de compra de uma coorte chegaram a cada passo. */
export interface ContagemCoorte {
  /** Negócios de compra criados na janela ("entraram em contato"). */
  contatos: number;
  /** Desses, os que vieram pela Página (`origens.canal` = pagina): o numerador de anúncio → contato. */
  contatos_pagina: number;
  marcaram_visita: number;
  visitaram: number;
  proposta: number;
  compraram: number;
}

/** Contagem da coorte de compra criada em [de, ate). */
export function contarCoorte(negocios: NegocioNum[], de: string, ate: string): ContagemCoorte {
  const coorte = negocios.filter((n) => n.pipeline === 'compra' && dentro(n.criado_em, de, ate));
  return {
    contatos: coorte.length,
    contatos_pagina: coorte.filter((n) => n.origem_canal === 'pagina').length,
    marcaram_visita: coorte.filter((n) => chegou(n, 'visita')).length,
    visitaram: coorte.filter((n) => chegou(n, 'visitou')).length,
    proposta: coorte.filter((n) => chegou(n, 'proposta')).length,
    compraram: coorte.filter((n) => !!n.ganho_em).length,
  };
}

/** Janela [de, ate) e a coorte das taxas de venda, que termina no mesmo `ate` e tem pelo menos 90 dias. */
export interface Janela {
  de: string;
  ate: string;
}
export function janelaDeVenda(j: Janela): Janela & { dias: number } {
  const ate = new Date(j.ate).getTime();
  const dias = Math.max(COORTE_VENDA_DIAS, Math.round((ate - new Date(j.de).getTime()) / 86400e3));
  return { de: new Date(ate - dias * 86400e3).toISOString(), ate: j.ate, dias };
}
/** A janela anterior, de mesmo tamanho, terminando onde esta começa. */
export function janelaAnterior(j: Janela): Janela {
  const de = new Date(j.de).getTime();
  return { de: new Date(de - (new Date(j.ate).getTime() - de)).toISOString(), ate: j.de };
}

/** Numerador e denominador de cada taxa: `periodo` é a coorte da janela; `venda`, a coorte de 90 dias. */
export function partesDasTaxas(periodo: ContagemCoorte, venda: ContagemCoorte, visitasPagina: number | null): Record<ChaveTaxa, { num: number; den: number } | null> {
  return {
    anuncio_contato: visitasPagina === null ? null : { num: periodo.contatos_pagina, den: visitasPagina },
    contato_visita: { num: periodo.marcaram_visita, den: periodo.contatos },
    marcou_visitou: { num: periodo.visitaram, den: periodo.marcaram_visita },
    visita_proposta: { num: periodo.proposta, den: periodo.visitaram },
    visita_venda: { num: venda.compraram, den: venda.visitaram },
    proposta_venda: { num: venda.compraram, den: venda.proposta },
    contato_venda: { num: venda.compraram, den: venda.contatos },
  };
}

export interface TaxaConversao extends Fracao {
  /** Dias da coorte, só nas taxas que terminam em venda. */
  coorte_dias?: number;
  legenda?: string;
  /** O mesmo cálculo no período anterior; só com denominador ≥ 10 nos dois períodos, senão `null`. */
  anterior?: { num: number; den: number; pct: number } | null;
}

/** Uma taxa pronta para a resposta, com a comparação quando os dois períodos têm casos suficientes. */
export function montarTaxa(
  chave: ChaveTaxa,
  atual: { num: number; den: number } | null,
  coorteVendaDias: number,
  anterior?: { num: number; den: number } | null,
): TaxaConversao {
  const def = DEF_TAXAS[chave];
  const f = atual ? fracao(atual.num, atual.den, def.frase) : fracao(0, 0, FRASE_ANUNCIO_COM_FILTRO);
  const t: TaxaConversao = { ...f };
  if (def.venda) t.coorte_dias = coorteVendaDias;
  if (chave === 'anuncio_contato') t.legenda = 'visitas à Página';
  if (anterior !== undefined) {
    t.anterior = atual && anterior && atual.den >= MINIMO_PORCENTAGEM && anterior.den >= MINIMO_PORCENTAGEM ? { num: anterior.num, den: anterior.den, pct: pct1(anterior.num, anterior.den) } : null;
  }
  return t;
}

/** Os seis passos do funil (§ 3.1), sempre nesta ordem. */
export const PASSOS_FUNIL = ['viram_anuncios', 'contato', 'marcaram_visita', 'visitaram', 'proposta', 'compraram'] as const;

export interface PassoFunil {
  passo: (typeof PASSOS_FUNIL)[number];
  /** `null` só em "viram seus anúncios" com filtro (as visitas não guardam imóvel nem origem). */
  contagem: number | null;
  legenda?: string;
  passagem: Fracao | null;
}

/**
 * O funil de seis passos da coorte do período. "Viram seus anúncios" é contagem de visitas à Página no
 * período, não coorte; a passagem dele para "entraram em contato" usa só os contatos que vieram pela Página
 * (o mesmo numerador de anúncio → contato).
 */
export function funilDeSeis(c: ContagemCoorte, visitasPagina: number | null): PassoFunil[] {
  const frase = (o: string) => `Ainda sem ${o} neste período`;
  return [
    { passo: 'viram_anuncios', contagem: visitasPagina, legenda: 'visitas à Página', passagem: null },
    {
      passo: 'contato',
      contagem: c.contatos,
      legenda: 'pela Página, na passagem',
      passagem: visitasPagina === null ? fracao(0, 0, FRASE_ANUNCIO_COM_FILTRO) : passagem(c.contatos_pagina, visitasPagina, frase('visitas à Página')),
    },
    { passo: 'marcaram_visita', contagem: c.marcaram_visita, passagem: passagem(c.marcaram_visita, c.contatos, frase('contatos')) },
    { passo: 'visitaram', contagem: c.visitaram, passagem: passagem(c.visitaram, c.marcaram_visita, frase('visitas marcadas')) },
    { passo: 'proposta', contagem: c.proposta, passagem: passagem(c.proposta, c.visitaram, frase('visitas')) },
    { passo: 'compraram', contagem: c.compraram, passagem: passagem(c.compraram, c.proposta, frase('propostas')) },
  ];
}

/**
 * Evolução de contato → visita ao longo da janela: um dia por ponto até 7 dias, uma semana até 90 e trinta
 * dias acima disso. Cada ponto é a coorte criada naquele intervalo e traz só `inicio` e `contato_visita`;
 * taxa que termina em venda não entra aqui (usa a coorte de 90 dias, em `taxas`).
 */
export function evolucaoConversao(negocios: NegocioNum[], j: Janela) {
  const ini = new Date(j.de).getTime();
  const fim = new Date(j.ate).getTime();
  const dias = (fim - ini) / 86400e3;
  const passo = (dias <= 7 ? 1 : dias <= 90 ? 7 : 30) * 86400e3;
  const pontos: { inicio: string; contato_visita: { num: number; den: number; pct: number | null } }[] = [];
  for (let t = ini; t < fim; t += passo) {
    const c = contarCoorte(negocios, new Date(t).toISOString(), new Date(Math.min(fim, t + passo)).toISOString());
    const parte = (num: number, den: number) => ({ num, den, pct: den >= MINIMO_PORCENTAGEM ? pct1(num, den) : null });
    pontos.push({ inicio: new Date(t).toISOString().slice(0, 10), contato_visita: parte(c.marcaram_visita, c.contatos) });
  }
  return pontos;
}

/** Uma linha de "Por origem" (Conversão): a coorte de venda (90 dias ou mais) de um canal, com a fração contato → venda. */
export interface LinhaOrigemConversao {
  canal: string;
  contatos: number;
  visitas: number;
  propostas: number;
  vendas: number;
  contato_venda: Fracao;
}

/**
 * "Por origem" da Conversão: para cada canal com contatos na coorte de venda `j`, quantos contatos, visitas
 * feitas, propostas e vendas, e a fração contato → venda pela regra de poucos casos. Sem origem, `nao_informada`.
 * Do maior número de contatos para o menor; empate pelo nome do canal (determinístico).
 */
export function porOrigemConversao(negocios: NegocioNum[], j: Janela): LinhaOrigemConversao[] {
  const canal = (n: NegocioNum) => n.origem_canal ?? 'nao_informada';
  const coorte = negocios.filter((n) => n.pipeline === 'compra' && dentro(n.criado_em, j.de, j.ate));
  return [...new Set(coorte.map(canal))]
    .map((c) => {
      const k = contarCoorte(coorte.filter((n) => canal(n) === c), j.de, j.ate);
      return { canal: c, contatos: k.contatos, visitas: k.visitaram, propostas: k.proposta, vendas: k.compraram, contato_venda: fracao(k.compraram, k.contatos, DEF_TAXAS.contato_venda.frase) };
    })
    .sort((a, b) => b.contatos - a.contatos || a.canal.localeCompare(b.canal, 'pt-BR'));
}

/** Valor de um negócio ganho: o valor final da negociação quando há, senão o estimado. */
const valorDoGanho = (n: NegocioNum) => (Number.isInteger(n.valor_final_c) && Number(n.valor_final_c) > 0 ? Number(n.valor_final_c) : (n.valor_estimado_c ?? null));

/**
 * Dinheiro do Início (decisão 6 do dono: só fechada e prevista, sem "recebida"):
 * - vendido no mês: Σ valor dos negócios ganhos em [mes.de, mes.ate) e quantos;
 * - comissão fechada no mês: Σ comissão desses negócios (`comissaoValorC` sobre o valor do ganho) e quantos têm comissão;
 * - comissão prevista: Σ comissão × probabilidade da etapa dos negócios abertos, quantos têm comissão e a soma sem ponderar.
 * Tudo em centavos inteiros (D-131). Sem nenhum negócio na soma, `valor_c` é `null` (ausência é frase, não zero).
 */
export function dinheiroDoInicio(negocios: NegocioNum[], mes: Janela) {
  const ganhos = negocios.filter((n) => dentro(n.ganho_em, mes.de, mes.ate));
  const valores = ganhos.map(valorDoGanho).filter((v): v is number => v !== null && Number.isFinite(v));
  const comissoes = ganhos.map((n) => comissaoValorC(valorDoGanho(n), n.comissao_pct, n.comissao_valor_c)).filter((c): c is number => c !== null);
  const abertos = negocios.filter((n) => n.aberto).map((n) => ({ c: comissaoPrevista(n), p: Number(n.probabilidade ?? 0) })).filter((x): x is { c: number; p: number } => x.c !== null);
  const soma = (l: number[]) => l.reduce((s, v) => s + v, 0);
  return {
    vendido_mes: { valor_c: valores.length ? soma(valores) : null, negocios: ganhos.length },
    comissao_fechada_mes: { valor_c: comissoes.length ? soma(comissoes) : null, negocios: comissoes.length },
    comissao_prevista: {
      valor_c: abertos.length ? Math.round(soma(abertos.map((x) => x.c * (Number.isFinite(x.p) ? x.p : 0)))) : null,
      negocios: abertos.length,
      sem_ponderar_c: abertos.length ? soma(abertos.map((x) => x.c)) : null,
    },
  };
}
