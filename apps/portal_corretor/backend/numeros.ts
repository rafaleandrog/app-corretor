import '@urbiverso/sdk/express';
import { Router } from 'express';
import type { HelperDados } from '@urbiverso/sdk';
import { iso, MARCO_PADRAO } from '../comum/funil';
import {
  calcularKpis,
  chegou,
  contarCoorte,
  dinheiroDoInicio,
  evolucaoConversao,
  porOrigemConversao,
  funilDeSeis,
  janelaAnterior,
  janelaDeVenda,
  leadsPorHora,
  melhoresOrigens,
  montarTaxa,
  oQueMelhorar,
  partesDasTaxas,
  periodos,
  previsaoPonderada,
  primeiroContatoDoPeriodo,
  resumoDoHoje,
  serieDeLeads,
  TAXAS_CONVERSAO,
  TETO_HOJE,
  type Janela,
  type NegocioNum,
} from '../comum/numeros';
import { diaCivil, instanteNoDia, somarDias } from '../comum/fuso';
import { CANAIS, ROTULO_MOTIVO_PERDA, TEMPERATURAS } from '../comum/crm';
import { assincrono, erro, guardarCorretor, id } from './acesso';
import { etapasPorId } from './inteligencia';

// Números do corretor (bloco 4b, spec 11.2): KPIs do período com comparação ao período anterior
// e a faixa da semana do Início. Só agregados da própria conta, lidos pelo `req.dados`.
export const numerosRotas: Router = Router();
guardarCorretor(numerosRotas, ['/numeros']);

const DIA = 86400e3;

/** Negócios da conta no formato do cálculo, com a origem e a etapa atual resolvidas. */
export async function negociosParaNumeros(dados: HelperDados): Promise<NegocioNum[]> {
  const [negocios, etapas, origens, ganhas] = await Promise.all([
    dados.varrerTudo('negocios', { maximo: 20000 }),
    etapasPorId(dados),
    dados.varrerTudo('origens', { maximo: 5000 }),
    // Valor final das negociações ganhas: o "vendido no mês" usa ele quando existe (#361).
    dados.varrerTudo('negociacoes', { filtros: { estado: 'ganha' }, maximo: 20000 }),
  ]);
  const canal = new Map(origens.map((o) => [o.id, o.canal]));
  const valorFinal = new Map(ganhas.filter((g) => g.valor_final_c !== null && g.valor_final_c !== undefined).map((g) => [g.negocio_id, Number(g.valor_final_c)]));
  return negocios.map((n) => {
    const e = etapas.get(n.etapa_id);
    return {
      id: n.id,
      origem_id: n.origem_id ?? null,
      imovel_id: n.imovel_id ?? null,
      valor_final_c: valorFinal.get(n.id) ?? null,
      pipeline: n.pipeline,
      criado_em: n.criado_em,
      ganho_em: n.ganho_em ?? null,
      perdido_em: n.perdido_em ?? null,
      // Negócio anterior ao marco_max: o marco da etapa atual é o mínimo que ele alcançou.
      marco_max: n.marco_max ?? (e ? (e.marco ?? MARCO_PADRAO[e.nome] ?? null) : null),
      motivo_perda: n.motivo_perda ?? null,
      valor_estimado_c: n.valor_estimado_c ?? null,
      comissao_pct: n.comissao_pct ?? null,
      comissao_valor_c: n.comissao_valor_c ?? null,
      contato_id: n.contato_id ?? null,
      origem_canal: n.origem_id ? (canal.get(n.origem_id) ?? null) : null,
      probabilidade: e?.probabilidade ?? 0,
      aberto: e?.tipo === 'aberta',
    };
  });
}

numerosRotas.get(
  '/numeros',
  assincrono(async (req, res) => {
    const dias = [7, 30, 90, 365].includes(Number(req.query.dias)) ? Number(req.query.dias) : 30;
    const dados = req.dados!;
    const todos = await negociosParaNumeros(dados);
    // Conversão com contagem (#361): período próprio (dias, de/ate ou mês) e filtros próprios.
    const pedido = lerPedidoConversao(req.query as Record<string, unknown>, new Date(), req.contexto?.fuso || 'America/Sao_Paulo');
    if ('erros' in pedido) return erro(res, 422, 'DADOS_INVALIDOS', 'Confira o período e os filtros da conversão.', pedido.erros);
    // Um filtro só para tudo (#507): os números do relatório e o gráfico semanal da conversão contam os mesmos negócios.
    const recorte = await recortarNegocios(dados, todos, pedido.filtros);
    const negocios = recorte.filtrados;
    // Filtro "Todas as origens" (P10): um canal do catálogo; fora dele, ignorado.
    const canal = pedido.filtros.canal;
    const semVisitas = temFiltro(pedido.filtros);
    const p = periodos(dias);
    const [visitas, pecas] = await Promise.all([
      dados.varrerTudo('atividades', { filtros: { tipo: 'visita', status: 'feita', 'quando[gte]': p.anterior.de, 'quando[lt]': p.atual.ate }, maximo: 50000 }),
      dados.varrerTudo('pecas', { filtros: { estado: 'publicada', 'publicada_em[gte]': p.anterior.de, 'publicada_em[lt]': p.atual.ate }, maximo: 20000 }),
    ]);
    const conta = (linhas: Record<string, any>[], coluna: string, de: string, ate: string) => linhas.filter((a) => {
      const q = iso(a[coluna]);
      return !!q && q >= de && q < ate;
    }).length;
    const atual = calcularKpis(negocios, p.atual.de, p.atual.ate);
    const anterior = calcularKpis(negocios, p.anterior.de, p.anterior.ate);
    // "O que melhorar" abre a lista de Clientes, que filtra por origem e não por imóvel: só a origem vale aqui.
    const daOrigem = canal ? todos.filter((n) => n.origem_canal === canal) : todos;
    const melhoria = oQueMelhorar(daOrigem, calcularKpis(daOrigem, p.atual.de, p.atual.ate), p.atual.de, p.atual.ate, (m) => ROTULO_MOTIVO_PERDA[m] ?? m);
    const conversao = await conversaoDaConta(dados, recorte, pedido);
    res.json({
      // Tempo até o primeiro contato (#362): clientes que entraram no período, de todas as origens.
      primeiro_contato: await primeiroContatoDaConta(dados, p.atual.de, p.atual.ate),
      conversao,
      dias,
      origem: canal,
      // Canais que tiveram leads nos dois períodos, para o filtro de origem (sempre de todos os negócios).
      origens_disponiveis: [...new Set(todos.filter((n) => n.pipeline === 'compra' && (iso(n.criado_em) ?? '') >= p.anterior.de).map((n) => n.origem_canal ?? 'nao_informada'))],
      periodo: p.atual,
      // As visitas feitas são contadas só pelas atividades, sem cruzar com o filtro (o vínculo com negócio é opcional e o
      // imóvel fica em `visitas`, que não é lida aqui): com qualquer filtro, ficam de fora (null) em vez de contar todas.
      atual: { ...atual, visitas: semVisitas ? null : conta(visitas, 'quando', p.atual.de, p.atual.ate) },
      anterior: { ...anterior, visitas: semVisitas ? null : conta(visitas, 'quando', p.anterior.de, p.anterior.ate) },
      previsao: previsaoPonderada(negocios),
      serie_leads: serieDeLeads(negocios, dias),
      por_hora: leadsPorHora(negocios, p.atual.de, p.atual.ate, req.contexto?.fuso),
      melhores_origens: melhoresOrigens(atual.por_origem),
      // "Ver os N clientes" abre Clientes com os perdidos por este motivo desde o início do período.
      o_que_melhorar: { ...melhoria, perdido_desde: p.atual.de },
      // Peças do Estúdio publicadas (relatório Conteúdo); alcance e leads por peça ainda não têm fonte.
      conteudo: { publicadas: conta(pecas, 'publicada_em', p.atual.de, p.atual.ate), publicadas_anterior: conta(pecas, 'publicada_em', p.anterior.de, p.anterior.ate) },
      // Ainda sem fonte nesta versão (chegam com o WhatsApp, o Estúdio e as metas): a tela explica.
      indisponiveis: ['tempo_primeiro_atendimento', 'custo_por_lead', 'comissao_recebida', 'conteudo_alcance', 'agentes', 'metas'],
    });
  }),
);

/**
 * Faixa da semana do Início (11.1, D-68): novos contatos, leads, quantos deles chegaram ao atendimento,
 * visitas feitas e comissão prevista.
 */
export async function numerosDaSemana(dados: HelperDados, lidos?: Promise<NegocioNum[]>) {
  const de = new Date(Date.now() - 7 * DIA).toISOString();
  const [contatos, visitas, negocios] = await Promise.all([
    dados.listar('contatos', { filtros: { 'criado_em[gte]': de }, por_pagina: 1 }),
    dados.listar('atividades', { filtros: { tipo: 'visita', status: 'feita', 'quando[gte]': de }, por_pagina: 1 }),
    lidos ?? negociosParaNumeros(dados),
  ]);
  const leads = negocios.filter((n) => n.pipeline === 'compra' && (iso(n.criado_em) ?? '') >= de);
  return {
    novos_contatos: contatos.total,
    visitas: visitas.total,
    leads: leads.length,
    atendidos: leads.filter((n) => chegou(n, 'atendimento')).length,
    previsao_c: previsaoPonderada(negocios).valor_c,
  };
}

/**
 * Cartão "Resultados" do Hoje (#285): os quatro números, a comissão em jogo e a origem dos leads do
 * período `[agora − dias, agora)`. Leituras em paralelo, por tabela e nunca por lead (sem N+1): as quatro de
 * `negociosParaNumeros` (negócios, etapas, origens e negociações ganhas; os mesmos negócios de Números, para os leads baterem
 * com o relatório), que não se repetem quando vêm prontos em `lidos`, e mais cinco: envios, conversas,
 * `atividades` duas vezes (as feitas e as visitas do período) e as visitas à Página (`sinais_pagina`, em `taxasDoInicio`). As fontes do primeiro contato
 * e as visitas têm teto de `TETO_HOJE` linhas cada, das mais antigas do período (o primeiro contato é o
 * que interessa); acima dele, `parcial: true`. Tudo pelo `req.dados` da conta ativa.
 */
export async function resultadosDoHoje(dados: HelperDados, dias: number, agora = new Date(), lidos?: Promise<NegocioNum[]>, fuso = 'America/Sao_Paulo') {
  const p = periodos(dias, agora).atual;
  const ate = agora.toISOString();
  const ler = (tabela: string, filtros: Record<string, string>, coluna: string) =>
    dados.listar(tabela, { filtros, ordenar: coluna, ordem: 'asc', por_pagina: TETO_HOJE });
  const [negocios, feitas, envios, conversas, visitas] = await Promise.all([
    lidos ?? negociosParaNumeros(dados),
    // Contato posterior à criação de um lead do período é, no mínimo, do início do período.
    ler('atividades', { status: 'feita', 'quando[gte]': p.de, 'quando[lte]': ate }, 'quando'),
    ler('envios', { 'enviado_em[gte]': p.de, 'enviado_em[lte]': ate }, 'enviado_em'),
    ler('conversas', { 'primeira_resposta_humana_em[gte]': p.de, 'primeira_resposta_humana_em[lte]': ate }, 'primeira_resposta_humana_em'),
    ler('atividades', { tipo: 'visita', 'criado_em[gte]': p.de, 'criado_em[lt]': ate }, 'criado_em'),
  ]);
  const parcial = [feitas, envios, conversas, visitas].some((r) => (r.total ?? r.dados.length) > r.dados.length);
  const conversao = await taxasDoInicio(dados, negocios, dias, agora, fuso);
  const primeiro_contato = await primeiroContatoDaConta(dados, p.de, ate);
  const resumo = resumoDoHoje({
    dias,
    agora,
    negocios,
    atividadesFeitas: feitas.dados,
    envios: envios.dados,
    conversas: conversas.dados,
    visitas: visitas.dados,
    parcial,
  });
  // As chaves antigas continuam (a tela atual lê); as novas (#361, #362) entram junto.
  return { ...resumo, ...conversao, primeiro_contato };
}

/** Clientes criados em [de, ate) com a data do primeiro contato, até `TETO_HOJE` (acima disso, `parcial`). */
export async function primeiroContatoDaConta(dados: HelperDados, de: string, ate: string) {
  const r = await dados.listar('contatos', { filtros: { 'criado_em[gte]': de, 'criado_em[lt]': ate }, ordenar: 'criado_em', ordem: 'asc', por_pagina: TETO_HOJE });
  return primeiroContatoDoPeriodo(r.dados, de, ate, (r.total ?? r.dados.length) > r.dados.length);
}

// ---------- Conversão com contagem (#361) ----------

/** Visitas à Página em [de, ate), pelo total da leitura (sem trazer as linhas). */
async function visitasDaPagina(dados: HelperDados, j: Janela): Promise<number> {
  const r = await dados.listar('sinais_pagina', { filtros: { tipo: 'visita', 'ocorrido_em[gte]': j.de, 'ocorrido_em[lt]': j.ate }, por_pagina: 1 });
  return Number(r.total ?? 0);
}

/** Primeiro dia do mês seguinte a `AAAA-MM`. */
function proximoMes(mes: string): string {
  const [a, m] = mes.split('-').map(Number);
  return m === 12 ? `${a + 1}-01-01` : `${a}-${String(m + 1).padStart(2, '0')}-01`;
}

/** O mês civil de `agora` no fuso da conta, como janela [primeiro dia, primeiro dia do mês seguinte). */
export function mesCorrente(agora: Date, fuso: string): Janela {
  const mes = diaCivil(agora, fuso).slice(0, 7);
  return { de: instanteNoDia(`${mes}-01`, 0, fuso).toISOString(), ate: instanteNoDia(proximoMes(mes), 0, fuso).toISOString() };
}

const DIA_CIVIL = /^\d{4}-\d{2}-\d{2}$/;
const MES = /^\d{4}-(0[1-9]|1[0-2])$/;
const diaValido = (d: string) => {
  if (!DIA_CIVIL.test(d)) return false;
  const data = new Date(`${d}T00:00:00.000Z`);
  // Dia que não existe no calendário (mês 13, dia 32, 30 de fevereiro) dá Date inválida: `toISOString` lançaria.
  return !Number.isNaN(data.getTime()) && data.toISOString().slice(0, 10) === d;
};
/** Período mais longo aceito em `de`/`ate`: dois anos. */
const MAXIMO_DIAS_PERIODO = 731;

export interface FiltrosConversao {
  canal: string | null;
  origem_id: number | null;
  imovel_id: number | null;
  tipo: string | null;
  finalidade: string | null;
  preco_min_c: number | null;
  preco_max_c: number | null;
  temperatura: string | null;
}

export interface PedidoConversao {
  janela: Janela;
  /** Dias do período relativo (7, 30, 90 ou 365); `null` em `de`/`ate` e em `mes`. */
  dias: number | null;
  filtros: FiltrosConversao;
}

/**
 * Lê o período e os filtros da Conversão. Período: `mes=AAAA-MM`, ou `de` e `ate` (`AAAA-MM-DD`, dias do
 * fuso da conta, `ate` incluído), ou `dias` (7, 30, 90 ou 365; outro valor usa 30, como o resto de
 * `GET /numeros`). Filtros opcionais: `origem` (canal), `origem_id`, `imovel_id`, `tipo`, `finalidade`,
 * `preco_min_c`, `preco_max_c`, `temperatura` e `pipeline` (só `compra`: o funil de conversão é o de compra).
 */
export function lerPedidoConversao(q: Record<string, unknown>, agora: Date, fuso: string): PedidoConversao | { erros: string[] } {
  const erros: string[] = [];
  const txt = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim() : null);
  let janela: Janela;
  let dias: number | null = null;
  const mes = txt(q.mes);
  const de = txt(q.de);
  const ate = txt(q.ate);
  if (mes) {
    if (!MES.test(mes)) erros.push('mes: use AAAA-MM.');
    janela = MES.test(mes) ? { de: instanteNoDia(`${mes}-01`, 0, fuso).toISOString(), ate: instanteNoDia(proximoMes(mes), 0, fuso).toISOString() } : { de: '', ate: '' };
  } else if (de || ate) {
    if (!de || !ate || !diaValido(de) || !diaValido(ate)) erros.push('de e ate: envie os dois, no formato AAAA-MM-DD.');
    else if (de > ate) erros.push('de: tem de ser antes de ate.');
    else if ((new Date(`${ate}T00:00:00Z`).getTime() - new Date(`${de}T00:00:00Z`).getTime()) / 86400e3 + 1 > MAXIMO_DIAS_PERIODO) erros.push(`de e ate: no máximo ${MAXIMO_DIAS_PERIODO} dias.`);
    janela = erros.length ? { de: '', ate: '' } : { de: instanteNoDia(de!, 0, fuso).toISOString(), ate: instanteNoDia(somarDias(ate!, 1), 0, fuso).toISOString() };
  } else {
    dias = [7, 30, 90, 365].includes(Number(q.dias)) ? Number(q.dias) : 30;
    janela = periodos(dias, agora).atual;
  }
  const inteiro = (nome: string) => {
    const v = q[nome];
    if (v === undefined || (typeof v === 'string' && v.trim() === '')) return null;
    const n = Number(v);
    if (!Number.isInteger(n) || n < 0) {
      erros.push(`${nome}: use um número inteiro, sem sinal.`);
      return null;
    }
    return n;
  };
  const ref = (nome: string) => {
    const v = q[nome];
    if (v === undefined || v === '') return null;
    const n = id(v);
    if (n === null) erros.push(`${nome}: id inválido.`);
    return n;
  };
  const curto = (nome: string) => {
    const v = txt(q[nome]);
    if (v && v.length > 30) {
      erros.push(`${nome}: no máximo 30 caracteres.`);
      return null;
    }
    return v;
  };
  const temperatura = txt(q.temperatura);
  if (temperatura && !(TEMPERATURAS as readonly string[]).includes(temperatura)) erros.push('temperatura: frio, morno ou quente.');
  const pipeline = txt(q.pipeline);
  if (pipeline && pipeline !== 'compra') erros.push('pipeline: a conversão só existe para o funil de compra.');
  const canal = txt(q.origem);
  const filtros: FiltrosConversao = {
    canal: canal && (CANAIS as readonly string[]).includes(canal) ? canal : null,
    origem_id: ref('origem_id'),
    imovel_id: ref('imovel_id'),
    tipo: curto('tipo'),
    finalidade: curto('finalidade'),
    preco_min_c: inteiro('preco_min_c'),
    preco_max_c: inteiro('preco_max_c'),
    temperatura: temperatura && (TEMPERATURAS as readonly string[]).includes(temperatura) ? temperatura : null,
  };
  if (filtros.preco_min_c !== null && filtros.preco_max_c !== null && filtros.preco_min_c > filtros.preco_max_c) erros.push('preco_min_c: tem de ser menor que preco_max_c.');
  return erros.length ? { erros } : { janela, dias, filtros };
}

const temFiltro = (f: FiltrosConversao) => Object.values(f).some((v) => v !== null);
/** Algum filtro que se lê no imóvel do negócio (tipo, finalidade ou preço). */
const porDadosDoImovel = (f: FiltrosConversao) => f.tipo !== null || f.finalidade !== null || f.preco_min_c !== null || f.preco_max_c !== null;

/** Os negócios depois dos filtros e, em `base`, só dos que não dependem do imóvel (de onde sai a contagem "sem imóvel"). */
export interface Recorte {
  base: NegocioNum[];
  filtrados: NegocioNum[];
}

/** A única regra de filtro de `GET /numeros`: os números, as taxas e a evolução semanal leem daqui. */
export async function recortarNegocios(dados: HelperDados, negocios: NegocioNum[], f: FiltrosConversao): Promise<Recorte> {
  const porImovel = porDadosDoImovel(f);
  const [imoveis, contatos] = await Promise.all([
    porImovel ? dados.varrerTudo('imoveis', { maximo: 20000 }) : Promise.resolve([]),
    f.temperatura ? dados.varrerTudo('contatos', { maximo: 20000 }) : Promise.resolve([]),
  ]);
  const imovel = new Map(imoveis.map((i) => [i.id, i]));
  const temperatura = new Map(contatos.map((c) => [c.id, c.temperatura]));
  // Filtros que não dependem do imóvel (a base do "sem imóvel").
  const base = negocios.filter(
    (n) =>
      (f.canal === null || n.origem_canal === f.canal) &&
      (f.origem_id === null || Number(n.origem_id) === f.origem_id) &&
      (f.temperatura === null || (n.contato_id !== null && n.contato_id !== undefined && temperatura.get(n.contato_id) === f.temperatura)),
  );
  const filtrados = base.filter((n) => {
    if (f.imovel_id !== null && Number(n.imovel_id) !== f.imovel_id) return false;
    if (!porImovel) return true;
    const i = n.imovel_id ? imovel.get(n.imovel_id) : undefined;
    if (!i) return false;
    if (f.tipo !== null && i.tipo !== f.tipo) return false;
    if (f.finalidade !== null && i.finalidade !== f.finalidade) return false;
    // Imóvel sem preço conhecido (sob consulta: nulo) não entra quando há filtro de preço; `Number(null)` seria 0.
    const preco = i.preco_c === null || i.preco_c === undefined || i.preco_c === '' ? NaN : Number(i.preco_c);
    if (f.preco_min_c !== null && !(preco >= f.preco_min_c)) return false;
    if (f.preco_max_c !== null && !(preco <= f.preco_max_c)) return false;
    return true;
  });
  return { base, filtrados };
}

/**
 * A chave `conversao` de `GET /numeros`: as sete taxas com numerador e denominador e a comparação com o
 * período anterior, o funil de seis passos, a evolução e, com filtro por imóvel, quantos negócios da coorte
 * ainda não têm imóvel. Visitas à Página não guardam imóvel, origem nem cliente: com qualquer filtro, o
 * primeiro passo e a taxa anúncio → contato ficam sem medida (frase), em vez de comparar coisas diferentes.
 */
export async function conversaoDaConta(dados: HelperDados, recorte: Recorte, pedido: PedidoConversao) {
  const f = pedido.filtros;
  const { base, filtrados } = recorte;
  const comFiltro = temFiltro(f);
  const j = pedido.janela;
  const ant = janelaAnterior(j);
  const venda = janelaDeVenda(j);
  const vendaAnt = janelaAnterior(venda);
  const [visitas, visitasAnt] = comFiltro ? [null, null] : await Promise.all([visitasDaPagina(dados, j), visitasDaPagina(dados, ant)]);
  const atual = contarCoorte(filtrados, j.de, j.ate);
  const partes = partesDasTaxas(atual, contarCoorte(filtrados, venda.de, venda.ate), visitas);
  const partesAnt = partesDasTaxas(contarCoorte(filtrados, ant.de, ant.ate), contarCoorte(filtrados, vendaAnt.de, vendaAnt.ate), visitasAnt);
  const taxas = Object.fromEntries(TAXAS_CONVERSAO.map((k) => [k, montarTaxa(k, partes[k], venda.dias, partesAnt[k])]));
  const semImovel = f.imovel_id !== null || porDadosDoImovel(f) ? base.filter((n) => n.pipeline === 'compra' && !n.imovel_id && dentroDe(n.criado_em, j)).length : null;
  return {
    periodo: j,
    dias: pedido.dias,
    filtros: f,
    taxas,
    funil: funilDeSeis(atual, visitas),
    evolucao: evolucaoConversao(filtrados, j),
    // A mesma evolução na janela anterior, de mesmo tamanho, para a segunda série do gráfico.
    evolucao_anterior: evolucaoConversao(filtrados, ant),
    // "Por origem": a coorte de venda de cada canal (mesma coorte de "contato vira venda").
    por_origem: porOrigemConversao(filtrados, venda),
    sem_imovel: semImovel,
  };
}

function dentroDe(v: unknown, j: Janela): boolean {
  const t = iso(v);
  return !!t && t >= j.de && t < j.ate;
}

/**
 * As quatro taxas do Início (#361) e o dinheiro do mês: contato → visita e anúncio → contato pela coorte do
 * período do cartão (7 ou 30 dias); contato → venda e visita → venda pela coorte de 90 dias.
 */
export async function taxasDoInicio(dados: HelperDados, negocios: NegocioNum[], dias: number, agora: Date, fuso: string) {
  const j = periodos(dias, agora).atual;
  const venda = janelaDeVenda(j);
  const visitas = await visitasDaPagina(dados, j);
  const partes = partesDasTaxas(contarCoorte(negocios, j.de, j.ate), contarCoorte(negocios, venda.de, venda.ate), visitas);
  return {
    taxas: {
      contato_venda: montarTaxa('contato_venda', partes.contato_venda, venda.dias),
      anuncio_contato: montarTaxa('anuncio_contato', partes.anuncio_contato, venda.dias),
      contato_visita: montarTaxa('contato_visita', partes.contato_visita, venda.dias),
      visita_venda: montarTaxa('visita_venda', partes.visita_venda, venda.dias),
    },
    ...dinheiroDoInicio(negocios, mesCorrente(agora, fuso)),
  };
}
