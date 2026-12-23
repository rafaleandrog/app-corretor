import { html, nothing } from 'lit';
import type { UrbiColunaTabela, UrbiVersoAPI } from '@urbiverso/sdk';
import { CANAIS } from '../../comum/crm';
import { gerarCsv } from '../../comum/csv';
import { linhasCsvNumeros, reaisKpi, type RespostaNumeros } from '../../comum/numeros';
import { rotuloObjecao } from '../../comum/numeros-negociacao';
import { chamarApi, contaDeTrabalho, filtrosDaUrl, gesto, filtrosNaUrl, noCelular, ROTULO_MOTIVO_PERDA, ROTULO_ORIGEM, ROTULO_TIPO_IMOVEL } from '../apoio.js';
import { TIPOS_IMOVEL } from '../../comum/imoveis';
import { gradeDeTaxas, tabelaFunil, type PassoTela, type TaxaTela } from '../conversao.js';
import { estadoDaFalha, estadoTela } from '../estados.js';
import type { Cabecalho } from '../cabecalho.js';
import { moldura } from '../moldura.js';
import { abrirAssistente } from './assistente.js';

declare const urbiVerso: UrbiVersoAPI;

type Linha = Record<string, any>;

// Números (P10, spec 11.1 e 11.2; `/desempenho` é apelido, D-103) na moldura do Padrão B:
// - esquerda: os relatórios (Resumo · Funil e conversão · Origem dos contatos · Conteúdo · Negociação
//   (D6, `GET /numeros/negociacao`)). Tempo de resposta, Mensageiro e Créditos só entram com os blocos 6
//   e 7 (spec 11.1 P10; nada sem uso na versão corrente, spec 2.6 e 15.9, #182 item 9; D-87);
// - centro: o relatório aberto (Funil e conversão por padrão, `?relatorio=funil`), com o título e os
//   chips de período, Comparar e origem, e quatro números numa linha (`urbi-grid min="140px"`);
// - direita: "O que melhorar" com [Ver os N clientes] (abre Clientes filtrado), as melhores origens
//   e [Exportar CSV].
// Os dados vivem no módulo (centro e direita leem a mesma resposta de `GET /numeros`); `aoAbrirNumeros`
// relê a cada entrada e na troca de conta. Na URL: `?relatorio=` (o antigo `?item=` ainda vale),
// `?dias=`, `?origem=` e `?comparar=0`.

const PERIODOS = [
  { valor: '7', rotulo: '7 dias', anterior: 'nos 7 dias anteriores' },
  { valor: '30', rotulo: '30 dias', anterior: 'nos 30 dias anteriores' },
  { valor: '90', rotulo: '90 dias', anterior: 'nos 90 dias anteriores' },
  { valor: '365', rotulo: '12 meses', anterior: 'nos 12 meses anteriores' },
];

export const RELATORIOS = [
  { id: 'conversao', titulo: 'Conversão', descricao: 'da visita à Página até a compra' },
  { id: 'resumo', titulo: 'Resumo', descricao: 'leads, conversão, vendas e comissão' },
  { id: 'funil', titulo: 'Funil e conversão', descricao: 'onde os clientes param' },
  { id: 'origem', titulo: 'Origem dos contatos', descricao: 'de onde vêm e até onde chegam' },
  { id: 'conteudo', titulo: 'Conteúdo', descricao: 'peças publicadas pelo Estúdio' },
  { id: 'negociacao', titulo: 'Negociação', descricao: 'propostas, acordos e o Negociador' },
] as const;
type Relatorio = (typeof RELATORIOS)[number];
/** Números abre na Conversão (I3, R4Conversao); o antigo `?relatorio=funil` continua abrindo o Funil e conversão. */
export const RELATORIO_PADRAO: Relatorio = RELATORIOS[0];

const canal = (c: string) => ROTULO_ORIGEM[c] ?? (c === 'nao_informada' ? 'Não informada' : c);
const motivo = (m: string) => ROTULO_MOTIVO_PERDA[m] ?? (m === 'sem_motivo' ? 'Sem motivo' : m);
const pct = (v: number | null) => (v === null ? '—' : `${Math.round(v * 100)}%`);

const estado = {
  dados: null as Linha | null,
  falha: null as unknown,
  /** O pedido (período, origem, imóvel e tipo) a que `dados` responde. */
  chaveDados: '',
  /** Rótulo do imóvel filtrado, por id (do seletor, ou lido da ficha quando o endereço já o traz). */
  imoveis: {} as Record<string, string>,
  geracao: 0,
  conta: null as number | null,
  // Relatório Negociação (D6): lido à parte, só quando ele está aberto, pelo período da URL.
  negociacao: null as Linha | null,
  falhaNegociacao: null as unknown,
  chaveNegociacao: '',
  geracaoNegociacao: 0,
};
let redesenhar: () => void = () => {};

function lerFiltros() {
  const f = filtrosDaUrl();
  const id = f.get('relatorio') ?? f.get('item');
  const relatorio = RELATORIOS.find((r) => r.id === id) ?? RELATORIO_PADRAO;
  // A Conversão abre em 90 dias (a coorte de venda é de 90); os outros relatórios, em 30.
  const padrao = relatorio.id === 'conversao' ? 90 : 30;
  const dias = PERIODOS.some((p) => p.valor === f.get('dias')) ? Number(f.get('dias')) : padrao;
  const origem = (CANAIS as readonly string[]).includes(f.get('origem') ?? '') ? f.get('origem')! : '';
  const imovel = /^[1-9]\d{0,9}$/.test(f.get('imovel') ?? '') ? f.get('imovel')! : '';
  const tipo = (TIPOS_IMOVEL as readonly string[]).includes(f.get('tipo') ?? '') ? f.get('tipo')! : '';
  return { dias, origem, imovel, tipo, comparar: f.get('comparar') !== '0', relatorio };
}

/** O pedido de `GET /numeros` do que está na URL: a chave dos dados e a query. */
function pedidoNumeros() {
  const { dias, origem, imovel, tipo } = lerFiltros();
  const q = `dias=${dias}${origem ? `&origem=${encodeURIComponent(origem)}` : ''}${imovel ? `&imovel_id=${imovel}` : ''}${tipo ? `&tipo=${tipo}` : ''}`;
  return { q, chave: `${contaDeTrabalho()}:${q}` };
}

/** Cada entrada em Números (e cada troca de conta) relê os números do período da URL. */
export function aoAbrirNumeros() {
  if (estado.conta !== contaDeTrabalho()) {
    estado.dados = null;
    estado.negociacao = null;
    estado.falhaNegociacao = null;
    // Uma leitura de Negociação em voo é da conta anterior: a resposta dela não pode mais ser gravada.
    estado.geracaoNegociacao++;
  }
  estado.chaveNegociacao = '';
  estado.conta = contaDeTrabalho();
  void carregar();
}

/** Lê o relatório Negociação quando ele está aberto e o período (ou a conta) mudou desde a última leitura. */
async function carregarNegociacao() {
  const { dias, relatorio } = lerFiltros();
  const chave = `${contaDeTrabalho()}:${dias}`;
  if (relatorio.id !== 'negociacao' || chave === estado.chaveNegociacao) return;
  estado.chaveNegociacao = chave;
  const geracao = ++estado.geracaoNegociacao;
  estado.falhaNegociacao = null;
  redesenhar();
  // A leitura é da conta de agora: trocada no meio, nem a resposta nem a falha dela vão para o estado.
  const g = gesto();
  try {
    const r = await g.esperar(chamarApi(`/numeros/negociacao?dias=${dias}`));
    if (geracao === estado.geracaoNegociacao) estado.negociacao = r;
  } catch (e) {
    if (g.encerrado(e)) return;
    if (geracao === estado.geracaoNegociacao) {
      estado.falhaNegociacao = e;
      estado.chaveNegociacao = '';
    }
  }
  redesenhar();
}

async function carregar() {
  void carregarNegociacao();
  const geracao = ++estado.geracao;
  const { q, chave } = pedidoNumeros();
  estado.falha = null;
  void nomearImovel();
  redesenhar();
  const g = gesto();
  try {
    const r = await g.esperar(chamarApi(`/numeros?${q}`));
    if (geracao === estado.geracao) {
      estado.dados = r;
      estado.chaveDados = chave;
    }
  } catch (e) {
    if (g.encerrado(e)) return;
    if (geracao === estado.geracao) {
      estado.falha = e;
      // Os números na tela são de outro período, origem, imóvel ou tipo: não ficam sob o rótulo do filtro novo.
      if (estado.chaveDados !== chave) estado.dados = null;
    }
  }
  redesenhar();
}

/** O imóvel do endereço, sem rótulo ainda (link, recarga): lê a ficha para o seletor mostrar o nome. */
async function nomearImovel() {
  const { imovel } = lerFiltros();
  if (!imovel || estado.imoveis[imovel]) return;
  const g = gesto();
  try {
    const r = await g.esperar(chamarApi(`/imoveis/${imovel}`));
    const i = r?.imovel ?? r;
    if (i?.id !== undefined) estado.imoveis[imovel] = [i.codigo, i.titulo].filter(Boolean).join(' · ') || `#${imovel}`;
  } catch {
    // Imóvel que não existe mais: o seletor cai em "#id" e o filtro devolve a conta sem casos.
  }
  redesenhar();
}

function mudar(mudancas: Record<string, string | number | null>, recarregar = true) {
  filtrosNaUrl(filtrosDaUrl(), mudancas, 'relatorio' in mudancas ? ['item'] : []);
  if (recarregar || 'relatorio' in mudancas) void carregar();
  else {
    void carregarNegociacao();
    redesenhar();
  }
}

/** Comparação com o período anterior, em texto curto ("+3 que nos 30 dias anteriores"). */
function variacao(dias: number, atual: number | null, anterior: number | null, ehTaxa = false): string {
  if (atual === null || anterior === null || !lerFiltros().comparar) return '';
  const quando = PERIODOS.find((p) => p.valor === String(dias))?.anterior ?? 'nos dias anteriores';
  const d = atual - anterior;
  if (d === 0) return `igual ${quando.replace(/^nos?/, 'aos')}`;
  const s = d > 0 ? '+' : '−';
  return ehTaxa ? `${s}${Math.round(Math.abs(d) * 100)} pontos que ${quando}` : `${s}${Math.abs(d).toLocaleString('pt-BR')} que ${quando}`;
}

function kpi(rotulo: string, valor: string | number, detalhe = '') {
  return html`<urbi-stack>
    <urbi-kpi rotulo=${rotulo} .valor=${valor} formato=${typeof valor === 'number' ? 'numero' : 'texto'}></urbi-kpi>
    ${detalhe ? html`<urbi-prosa papel="dica">${detalhe}</urbi-prosa>` : nothing}
  </urbi-stack>`;
}

/** Séries do gráfico: o período e, com Comparar ligado, o anterior ao lado. */
function series(atual: number[], anterior: number[]) {
  return lerFiltros().comparar
    ? [{ rotulo: 'Este período', valores: atual }, { rotulo: 'Período anterior', valores: anterior }]
    : [{ rotulo: 'Este período', valores: atual }];
}

// ── Conversão (I3, R4Conversao) ──────────────────────────────────────────────
// Esquerda: período e filtros, as quatro taxas (cada uma com a fração), o gráfico por semana com a frase que
// o explica. Direita: "Etapa por etapa", "Por origem" e os outros relatórios. A tela não calcula taxa:
// mostra o numerador, o denominador e o texto que `GET /numeros` (chave `conversao`) devolve.

const PERIODOS_CONVERSAO = PERIODOS.filter((p) => p.valor !== '7');
const pct1 = (v: number) => v.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

/** O período em palavras para as legendas do gráfico ("90 dias", "12 meses"). */
const duracao = (dias: number) => (dias === 365 ? '12 meses' : `${dias} dias`);

/**
 * A frase que explica "Contato vira venda", só com o que a rota devolveu: "De cada 100 pessoas que entraram em
 * contato, 5 compraram (2 de 38). Nos 90 dias anteriores foram 4,5% (2 de 44)." Poucos casos: só a fração.
 */
export function fraseDaConversao(t: TaxaTela | undefined): string {
  if (!t) return '';
  if (t.forma === 'frase') return t.texto;
  const base = t.forma === 'porcentagem' && t.pct !== null
    ? `De cada 100 pessoas que entraram em contato, ${Math.round(t.pct)} compraram (${t.num} de ${t.den}).`
    : `De ${t.den} ${t.den === 1 ? 'pessoa que entrou' : 'pessoas que entraram'} em contato, ${t.num} ${t.num === 1 ? 'comprou' : 'compraram'} (poucos casos).`;
  const a = t.anterior;
  return a ? `${base} Nos ${t.coorte_dias ?? 90} dias anteriores foram ${pct1(a.pct)}% (${a.num} de ${a.den}).` : base;
}

function filtrosConversao(c: Linha | null) {
  const { dias, origem, imovel, tipo } = lerFiltros();
  const d = estado.dados;
  const canais = ((d?.origens_disponiveis ?? []) as string[]).filter((x) => (CANAIS as readonly string[]).includes(x));
  if (origem && !canais.includes(origem)) canais.push(origem);
  const celular = noCelular();
  const semImovel = c?.sem_imovel as number | null | undefined;
  const aviso = typeof semImovel === 'number'
    ? `Ao filtrar por imóvel, ${semImovel.toLocaleString('pt-BR')} ${semImovel === 1 ? 'negócio ainda sem imóvel fica' : 'negócios ainda sem imóvel ficam'} de fora. Você só é comparado com você mesmo.`
    : 'Ao filtrar por imóvel, os negócios ainda sem imóvel ficam de fora. Você só é comparado com você mesmo.';
  return html`<urbi-stack>
    <urbi-linha quebrar>
      <urbi-chips-atalho .opcoes=${PERIODOS_CONVERSAO.map((p) => ({ id: p.valor, rotulo: p.rotulo }))} ativo=${String(dias)}
        @urbi:chip-atalho:click=${(e: CustomEvent) => mudar({ dias: e.detail.id })}></urbi-chips-atalho>
    </urbi-linha>
    <urbi-linha quebrar>
      <urbi-seletor-objeto rotulo="Imóvel" placeholder="Todos os imóveis" .valor=${imovel ? Number(imovel) : null} rotulo-valor=${imovel ? (estado.imoveis[imovel] ?? `#${imovel}`) : ''}
        .buscar=${(termo: string) => chamarApi(`/imoveis?busca=${encodeURIComponent(termo)}`).then((r: Linha) => ((r?.dados ?? []) as Linha[]).map((i) => ({ id: i.id, id_legivel: [i.codigo, i.titulo].filter(Boolean).join(' · ') || `#${i.id}` })))}
        @urbi:seletor-objeto-selecionou=${(e: CustomEvent) => { estado.imoveis[String(e.detail.id)] = e.detail.id_legivel; mudar({ imovel: e.detail.id }); }}
        @urbi:seletor-objeto-limpou=${() => mudar({ imovel: null })}></urbi-seletor-objeto>
      <urbi-select label="Origem" valor=${origem}
        .opcoes=${[{ valor: '', rotulo: 'Todas as origens' }, ...canais.map((x) => ({ valor: x, rotulo: canal(x) }))]}
        @urbi:select-change=${(e: CustomEvent) => mudar({ origem: e.detail.valor || null })}></urbi-select>
      ${celular && !tipo
        ? nothing
        : html`<urbi-select label="Tipo" valor=${tipo}
            .opcoes=${[{ valor: '', rotulo: 'Todos os tipos' }, ...TIPOS_IMOVEL.map((x) => ({ valor: x, rotulo: ROTULO_TIPO_IMOVEL[x] ?? x }))]}
            @urbi:select-change=${(e: CustomEvent) => mudar({ tipo: e.detail.valor || null })}></urbi-select>`}
    </urbi-linha>
    <urbi-prosa papel="dica">${aviso}</urbi-prosa>
  </urbi-stack>`;
}

function graficoConversao(c: Linha) {
  const { dias } = lerFiltros();
  const atual = (c.evolucao ?? []) as { inicio: string; contato_visita: { pct: number | null } }[];
  const anterior = (c.evolucao_anterior ?? []) as typeof atual;
  const dia = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString('pt-BR', { day: 'numeric', month: 'short', timeZone: 'UTC' }).replace('.', '');
  const algum = atual.some((p) => p.contato_visita.pct !== null) || anterior.some((p) => p.contato_visita.pct !== null);
  return html`<urbi-card titulo="Contato vira visita, por semana">
    <urbi-stack>
      ${algum
        ? html`<urbi-grafico-linha altura="220px" marcadores legenda="sempre" formato="porcentagem" .categorias=${atual.map((p) => dia(p.inicio))}
            .series=${[
              { rotulo: `Estes ${duracao(dias)}`, valores: atual.map((p) => p.contato_visita.pct) },
              { rotulo: `${duracao(dias)} anteriores`, valores: atual.map((_, i) => anterior[i]?.contato_visita.pct ?? null) },
            ]}></urbi-grafico-linha>`
        : html`<urbi-prosa papel="dica">Poucos contatos por semana para desenhar a linha: veja a fração de cada taxa.</urbi-prosa>`}
      <urbi-prosa papel="secundario">${fraseDaConversao(c.taxas?.contato_venda)}</urbi-prosa>
    </urbi-stack>
  </urbi-card>`;
}

function tabelaPorOrigem(c: Linha) {
  const linhas = (c.por_origem ?? []) as Linha[];
  const col: UrbiColunaTabela[] = [
    { id: 'canal', label: 'Origem', valor: (l) => canal((l as Linha).canal) },
    { id: 'contatos', label: 'Contatos', alinhamento: 'direita' },
    { id: 'visitas', label: 'Visitas', alinhamento: 'direita' },
    { id: 'propostas', label: 'Propostas', alinhamento: 'direita' },
    { id: 'vendas', label: 'Vendas', alinhamento: 'direita' },
    { id: 'taxa', label: 'Contato vira venda', alinhamento: 'direita', valor: (l) => (l as Linha).contato_venda.texto },
  ];
  return html`<urbi-card titulo="Por origem">
    ${linhas.length
      ? html`<urbi-tabela responsivo="multiline" .colunas=${col} .linhas=${linhas}></urbi-tabela>`
      : html`<urbi-prosa papel="dica">Nenhum contato neste período.</urbi-prosa>`}
  </urbi-card>`;
}

/** A coluna principal da Conversão (esquerda): filtros, as quatro taxas, o gráfico e a frase. */
function conversaoPrincipal() {
  const d = estado.dados;
  const certo = !!d && estado.chaveDados === pedidoNumeros().chave;
  const c = certo ? ((d!.conversao ?? null) as Linha | null) : null;
  let corpo: unknown;
  if (!c) {
    corpo = estado.falha ? estadoDaFalha(estado.falha, () => void carregar()) : estadoTela('carregando', { mensagem: 'Carregando a conversão…' });
  } else {
    corpo = html`${gradeDeTaxas(c.taxas as Record<string, TaxaTela>)}${graficoConversao(c)}`;
  }
  return html`<urbi-stack>
    ${filtrosConversao(c)}
    ${estado.falha && c ? estadoTela('erro', { mensagem: 'Não foi possível atualizar a conversão.', aoTentar: () => void carregar() }) : nothing}
    ${corpo}
  </urbi-stack>`;
}

/** A coluna da direita da Conversão: etapa por etapa, por origem e os outros relatórios. */
function conversaoLateral() {
  const d = estado.dados;
  const c = d && estado.chaveDados === pedidoNumeros().chave ? ((d.conversao ?? null) as Linha | null) : null;
  const outros = RELATORIOS.filter((r) => r.id !== 'conversao');
  return html`<urbi-stack>
    ${c
      ? html`<urbi-card titulo="Etapa por etapa">${tabelaFunil(c.funil as PassoTela[])}</urbi-card>${tabelaPorOrigem(c)}`
      : nothing}
    <urbi-card titulo="Outros relatórios">
      <urbi-lista clicavel separador .itens=${outros} .render_item=${(r: Relatorio) => html`<urbi-stack>
          <urbi-prosa>${r.titulo}</urbi-prosa>
          <urbi-prosa papel="dica">${r.descricao}</urbi-prosa>
        </urbi-stack>`}
        @urbi:lista-click=${(e: CustomEvent) => mudar({ relatorio: (e.detail.item as Relatorio).id, dias: null })}></urbi-lista>
    </urbi-card>
    ${c ? contexto() : nothing}
  </urbi-stack>`;
}

// ── Centro: cabeçalho e relatórios ───────────────────────────────────────────

function cabecalho(rel: Relatorio) {
  const { dias, origem, comparar } = lerFiltros();
  const d = estado.dados;
  const canais = ((d?.origens_disponiveis ?? []) as string[]).filter((c) => (CANAIS as readonly string[]).includes(c));
  if (origem && !canais.includes(origem)) canais.push(origem);
  return html`<urbi-stack>
    <urbi-prosa papel="titulo">${rel.titulo}</urbi-prosa>
    <urbi-linha quebrar>
      <urbi-chips-atalho .opcoes=${PERIODOS.map((p) => ({ id: p.valor, rotulo: p.rotulo }))} ativo=${String(dias)}
        @urbi:chip-atalho:click=${(e: CustomEvent) => mudar({ dias: e.detail.id })}></urbi-chips-atalho>
      <urbi-botao-alternar icone="fa-solid fa-code-compare" .ligado=${comparar}
        @urbi:botao-alternar-change=${(e: CustomEvent<boolean>) => mudar({ comparar: e.detail ? null : '0' }, false)}>Comparar</urbi-botao-alternar>
      ${rel.id === 'negociacao'
        ? nothing
        : html`<urbi-select label="Origem" valor=${origem}
            .opcoes=${[{ valor: '', rotulo: 'Todas as origens' }, ...canais.map((c) => ({ valor: c, rotulo: canal(c) }))]}
            @urbi:select-change=${(e: CustomEvent) => mudar({ origem: e.detail.valor || null })}></urbi-select>`}
    </urbi-linha>
  </urbi-stack>`;
}

function relatorioResumo(d: Linha) {
  const a = d.atual;
  const b = d.anterior;
  const v = (x: number | null, y: number | null, t = false) => variacao(d.dias, x, y, t);
  const serie = d.serie_leads as { categorias: string[]; atual: number[]; anterior: number[] };
  return html`<urbi-grid min="140px">
      ${kpi('Leads', a.leads, v(a.leads, b.leads))}
      ${kpi('Conversão total', pct(a.conversao_total), v(a.conversao_total, b.conversao_total, true))}
      ${kpi('Vendas', a.ganhos, v(a.ganhos, b.ganhos))}
      ${kpi('Comissão prevista', reaisKpi(d.previsao.valor_c),
        d.previsao.sem_dados ? `${d.previsao.sem_dados} negócio(s) sem valor ou comissão ficaram de fora` : 'Ponderada pela chance de cada etapa')}
    </urbi-grid>
    <urbi-card titulo="Resultados" icone="fa-solid fa-trophy">
      <urbi-grid min="140px">
        ${kpi('VGV', reaisKpi(a.vgv_c))}
        ${kpi('Ciclo médio', a.ciclo_medio_dias === null ? '—' : `${a.ciclo_medio_dias} dias`)}
        ${kpi('Visitas feitas', a.visitas ?? '—', a.visitas === null ? 'sem origem: só com Todas as origens' : v(a.visitas, b.visitas))}
        ${kpi('Captações', a.captacoes, v(a.captacoes, b.captacoes))}
      </urbi-grid>
    </urbi-card>
    <urbi-card titulo="Leads ao longo do período" icone="fa-solid fa-chart-line">
      <urbi-grafico-linha altura="220px" marcadores legenda="sempre" .categorias=${serie.categorias} .series=${series(serie.atual, serie.anterior)}></urbi-grafico-linha>
    </urbi-card>`;
}

const ETAPAS = ['Contatos', 'Em atendimento', 'Visitaram', 'Proposta', 'Ganhos'];
const contagens = (e: Linha) => [e.leads, e.atendimento, e.visitou, e.proposta, e.ganhos];

function relatorioFunil(d: Linha) {
  const a = d.atual;
  const b = d.anterior;
  const v = (x: number | null, y: number | null, t = false) => variacao(d.dias, x, y, t);
  const h = d.por_hora as { horas: number[]; fora: number; inicio: number; fim: number };
  const horas = h.horas.map((_, i) => `${i}h`);
  const passo = (rotulo: string, atual: number | null, anterior: number | null) => html`<urbi-linha justificar="entre" quebrar>
    <urbi-stack>
      <urbi-prosa>${rotulo}</urbi-prosa>
      ${v(atual, anterior, true) ? html`<urbi-prosa papel="dica">${v(atual, anterior, true)}</urbi-prosa>` : nothing}
    </urbi-stack>
    <urbi-badge>${pct(atual)}</urbi-badge>
  </urbi-linha>`;
  return html`<urbi-grid min="140px">
      ${kpi('Contatos', a.leads, v(a.leads, b.leads))}
      ${kpi('Contato → visita', pct(a.lead_visita), v(a.lead_visita, b.lead_visita, true) || 'da turma do período')}
      ${kpi('Visita → proposta', pct(a.visita_proposta), v(a.visita_proposta, b.visita_proposta, true))}
      ${kpi('Ganhos', a.ganhos, a.vgv_c ? `${reaisKpi(a.vgv_c)} em vendas` : v(a.ganhos, b.ganhos))}
    </urbi-grid>
    <urbi-card titulo="Até onde os contatos chegaram" icone="fa-solid fa-chart-simple">
      <urbi-stack>
        <urbi-prosa papel="secundario">Negócios de compra abertos no período e a etapa mais avançada a que chegaram. ${a.clientes_unicos} cliente(s) único(s).</urbi-prosa>
        ${a.leads
          ? html`<urbi-grafico-colunas altura="220px" legenda="auto" .categorias=${ETAPAS} .series=${series(contagens(a.etapas), contagens(b.etapas))}></urbi-grafico-colunas>`
          : html`<urbi-estado-vazio icone="fa-solid fa-filter" mensagem="Nenhum lead no período" submensagem="Os negócios de compra que você abrir aparecem aqui, etapa por etapa."></urbi-estado-vazio>`}
      </urbi-stack>
      <div slot="detalhe">
        <urbi-lista separador .itens=${[
          ['Lead → atendimento', a.lead_atendimento, b.lead_atendimento],
          ['Lead → visita', a.lead_visita, b.lead_visita],
          ['Visita → proposta', a.visita_proposta, b.visita_proposta],
          ['Proposta → ganho', a.proposta_ganho, b.proposta_ganho],
          ['Conversão total', a.conversao_total, b.conversao_total],
        ]} .render_item=${([r, x, y]: [string, number | null, number | null]) => passo(r, x, y)}></urbi-lista>
      </div>
    </urbi-card>
    <urbi-card titulo="Contatos por horário" icone="fa-solid fa-clock">
      <urbi-stack>
        <urbi-prosa papel="secundario">
          Hora em que cada lead chegou. Em destaque, fora do horário comercial (antes das ${h.inicio}h ou a partir das ${h.fim}h):
          ${h.fora} de ${a.leads} no período.
        </urbi-prosa>
        <urbi-grafico-colunas altura="200px" empilhado legenda="sempre" .categorias=${horas}
          .series=${[
            { rotulo: `No horário (${h.inicio}h–${h.fim}h)`, valores: h.horas.map((n, i) => (i >= h.inicio && i < h.fim ? n : 0)) },
            { rotulo: 'Fora do horário', valores: h.horas.map((n, i) => (i < h.inicio || i >= h.fim ? n : 0)) },
          ]}></urbi-grafico-colunas>
      </urbi-stack>
    </urbi-card>
    <urbi-card titulo="Por que perdemos" icone="fa-solid fa-circle-xmark">
      ${a.motivos_perda.length
        ? html`<urbi-grafico-colunas altura="200px" .categorias=${a.motivos_perda.map((m: Linha) => motivo(m.motivo))}
            .series=${[{ rotulo: 'Perdas', valores: a.motivos_perda.map((m: Linha) => m.quantidade) }]}></urbi-grafico-colunas>`
        : html`<urbi-prosa papel="dica">Nenhuma perda no período.</urbi-prosa>`}
    </urbi-card>`;
}

function relatorioOrigem(d: Linha) {
  const origens = d.atual.por_origem as Linha[];
  if (!origens.length) return estadoTela('vazio', { icone: 'fa-solid fa-share-nodes', mensagem: 'Nenhum lead no período', submensagem: 'Os contatos aparecem aqui pelo canal por onde chegaram.' });
  const col: UrbiColunaTabela[] = [
    { id: 'canal', label: 'Origem', valor: (l) => canal((l as Linha).canal) },
    { id: 'leads', label: 'Leads', alinhamento: 'direita' },
    { id: 'visitaram', label: 'Visitaram', alinhamento: 'direita' },
    { id: 'abertos', label: 'Em andamento', alinhamento: 'direita' },
    { id: 'ganhos', label: 'Ganhos', alinhamento: 'direita' },
    { id: 'perdidos', label: 'Perdidos', alinhamento: 'direita' },
    { id: 'taxa', label: 'Conversão', alinhamento: 'direita', valor: (l) => pct((l as Linha).leads ? (l as Linha).ganhos / (l as Linha).leads : null) },
  ];
  return html`<urbi-grid min="320px">
      <urbi-card expandir titulo="Leads por canal" icone="fa-solid fa-chart-pie">
        <urbi-grafico-pizza altura="260px" .categorias=${origens.map((o) => canal(o.canal))} .series=${[{ rotulo: 'Leads', valores: origens.map((o) => o.leads) }]}></urbi-grafico-pizza>
      </urbi-card>
      <urbi-card expandir titulo="Situação por canal" icone="fa-solid fa-share-nodes">
        <urbi-grafico-colunas altura="260px" empilhado legenda="sempre" .categorias=${origens.map((o) => canal(o.canal))}
          .series=${[
            { rotulo: 'Ganhos', valores: origens.map((o) => o.ganhos) },
            { rotulo: 'Em andamento', valores: origens.map((o) => o.abertos) },
            { rotulo: 'Perdidos', valores: origens.map((o) => o.perdidos) },
          ]}></urbi-grafico-colunas>
      </urbi-card>
    </urbi-grid>
    <urbi-card titulo="Por canal" icone="fa-solid fa-table">
      <urbi-tabela responsivo="multiline" .colunas=${col} .linhas=${origens}></urbi-tabela>
    </urbi-card>`;
}

function relatorioConteudo(d: Linha) {
  const c = d.conteudo ?? { publicadas: 0, publicadas_anterior: 0 };
  const insta = (d.atual.por_origem as Linha[]).find((o) => o.canal === 'instagram');
  const instaAntes = (d.anterior.por_origem as Linha[]).find((o) => o.canal === 'instagram');
  return html`<urbi-grid min="140px">
      ${kpi('Peças publicadas', c.publicadas, variacao(d.dias, c.publicadas, c.publicadas_anterior))}
      ${kpi('Leads do Instagram', insta?.leads ?? 0, variacao(d.dias, insta?.leads ?? 0, instaAntes?.leads ?? 0))}
    </urbi-grid>
    <urbi-card titulo="O que ainda não aparece" icone="fa-solid fa-circle-info">
      <urbi-prosa papel="secundario">
        Alcance, cliques e leads de cada peça precisam das métricas do Instagram por publicação, que o app ainda não lê.
        Por enquanto, os leads que chegam pelo Instagram contam pela origem do contato.
      </urbi-prosa>
      <urbi-linha><urbi-botao variante="secundario" href=${urbiVerso.href('/estudio')}>Abrir o Estúdio</urbi-botao></urbi-linha>
    </urbi-card>`;
}

// ── Relatório Negociação (D6, spec 11.2) ─────────────────────────────────────
// Só agregados da conta. Sem dado, uma frase no lugar do número (convenção §1), nunca zero.

const media = (v: number | null, casas = 1) => (v === null ? null : v.toLocaleString('pt-BR', { maximumFractionDigits: casas }));

function kpiOuFrase(rotulo: string, valor: string | null, frase: string, detalhe = '') {
  return valor === null
    ? html`<urbi-stack>
        <urbi-prosa papel="secundario">${rotulo}</urbi-prosa>
        <urbi-prosa papel="dica">${frase}</urbi-prosa>
      </urbi-stack>`
    : kpi(rotulo, valor, detalhe);
}

function relatorioNegociacao(n: Linha) {
  const a = n.atual as Linha;
  const b = n.anterior as Linha;
  const v = (x: number | null, y: number | null, t = false) => variacao(n.dias, x, y, t);
  const objecoes = a.objecoes as { categoria: string; quantidade: number }[];
  const com = (base: string, x: number | null, y: number | null, t = false) => {
    const c = v(x, y, t);
    return c ? (base ? `${base} · ${c}` : c) : base;
  };
  // Período anterior alinhado às categorias exibidas (as do atual); categoria ausente no anterior conta 0 objeções.
  const objecoesAntes = (b.objecoes as { categoria: string; quantidade: number }[]) ?? [];
  const desconto = a.desconto_medio === null ? null : `${(Math.round(a.desconto_medio * 1000) / 10).toLocaleString('pt-BR')}%`;
  return html`<urbi-grid min="140px">
      ${kpiOuFrase('Propostas recebidas', a.propostas_recebidas ? a.propostas_recebidas.toLocaleString('pt-BR') : null, 'Nenhuma proposta no período',
        v(a.propostas_recebidas, b.propostas_recebidas))}
      ${kpiOuFrase('Taxa de acordo', a.taxa_acordo === null ? null : pct(a.taxa_acordo), 'Nenhuma negociação encerrada no período',
        `${a.ganhas} de ${a.encerradas} encerradas${v(a.taxa_acordo, b.taxa_acordo, true) ? ` · ${v(a.taxa_acordo, b.taxa_acordo, true)}` : ''}`)}
      ${kpiOuFrase('Desconto médio', desconto, 'Nenhum acordo com preço pedido no período',
        com('Sobre o preço pedido, nos acordos', a.desconto_medio, b.desconto_medio, true))}
      ${kpiOuFrase('Rodadas até o acordo', media(a.rodadas_medias), 'Nenhum acordo no período',
        com('Média nos acordos do período', a.rodadas_medias, b.rodadas_medias))}
    </urbi-grid>
    <urbi-card titulo="Acordos e o Negociador" icone="fa-solid fa-handshake">
      <urbi-grid min="140px">
        ${kpiOuFrase('Acordos dentro da ZOPA', a.dentro_zopa === null ? null : pct(a.dentro_zopa),
          a.ganhas ? 'Nenhum acordo com o teto do comprador estimado' : 'Nenhum acordo no período',
          com(a.zopa_sem_estimativa ? `${a.zopa_sem_estimativa} acordo(s) sem recuo, teto estimado do comprador ou valor final ficaram de fora` : 'Entre o seu recuo e o teto estimado do comprador',
            a.dentro_zopa, b.dentro_zopa, true))}
        ${kpiOuFrase('Sugestões aprovadas sem edição', a.taxa_sem_edicao === null ? null : pct(a.taxa_sem_edicao), 'Nenhuma sugestão do Negociador enviada no período',
          com(`${a.sugestoes_sem_edicao} de ${a.sugestoes_enviadas} enviadas`, a.taxa_sem_edicao, b.taxa_sem_edicao, true))}
      </urbi-grid>
    </urbi-card>
    <urbi-card titulo="Objeções mais frequentes" icone="fa-solid fa-comment-dots">
      ${objecoes.length
        ? html`<urbi-grafico-colunas altura="220px" legenda="auto" .categorias=${objecoes.map((o) => rotuloObjecao(o.categoria))}
            .series=${series(objecoes.map((o) => o.quantidade), objecoes.map((o) => objecoesAntes.find((x) => x.categoria === o.categoria)?.quantidade ?? 0))}></urbi-grafico-colunas>`
        : html`<urbi-prosa papel="dica">Nenhuma objeção registrada no período.</urbi-prosa>`}
    </urbi-card>
    <urbi-prosa papel="dica">Só números somados da conta: nenhum valor do mandato aparece aqui. O filtro de origem não vale neste relatório.</urbi-prosa>`;
}

function centroNegociacao() {
  const n = estado.negociacao;
  if (!n || n.dias !== lerFiltros().dias) {
    return estado.falhaNegociacao
      ? estadoDaFalha(estado.falhaNegociacao, () => void carregarNegociacao())
      : estadoTela('carregando', { mensagem: 'Carregando a negociação…' });
  }
  return relatorioNegociacao(n);
}

function centro(rel: Relatorio) {
  const d = estado.dados;
  let corpo: unknown;
  if (rel.id === 'negociacao') corpo = centroNegociacao();
  else if (!d) corpo = estado.falha ? estadoDaFalha(estado.falha, () => void carregar()) : estadoTela('carregando', { mensagem: 'Carregando os números…' });
  else if (rel.id === 'funil') corpo = relatorioFunil(d);
  else if (rel.id === 'origem') corpo = relatorioOrigem(d);
  else if (rel.id === 'conteudo') corpo = relatorioConteudo(d);
  else corpo = relatorioResumo(d);
  return html`<urbi-stack>
    ${cabecalho(rel)}
    ${estado.falha && d ? estadoTela('erro', { mensagem: 'Não foi possível atualizar os números.', aoTentar: () => void carregar() }) : nothing}
    ${corpo}
  </urbi-stack>`;
}

// ── Esquerda e direita ───────────────────────────────────────────────────────

function lista(rel: Relatorio) {
  return html`<urbi-stack>
    <urbi-lista clicavel separador .itens=${RELATORIOS} .itemAtivo=${(r: Relatorio) => r.id === rel.id}
      .render_item=${(r: Relatorio) => html`<urbi-linha justificar="entre">
        <urbi-stack>
          <urbi-prosa>${r.titulo}</urbi-prosa>
          <urbi-prosa papel="dica">${r.descricao}</urbi-prosa>
        </urbi-stack>
      </urbi-linha>`}
      @urbi:lista-click=${(e: CustomEvent) => mudar({ relatorio: (e.detail.item as Relatorio).id }, false)}></urbi-lista>
  </urbi-stack>`;
}

/** [Ver os N clientes]: Clientes com quem foi perdido pelo motivo, desde o início do período (e da origem filtrada). */
function verClientes(m: Linha) {
  const q = new URLSearchParams({ perdido_motivo: m.motivo, perdido_desde: m.perdido_desde });
  const { origem } = lerFiltros();
  if (origem) q.set('perdido_origem', origem);
  urbiVerso.navegarSub(`/clientes?${q}`);
}

function exportarCsv() {
  const d = estado.dados;
  if (!d) return;
  const { cabecalho: cab, linhas } = linhasCsvNumeros(d as RespostaNumeros, canal, motivo);
  const url = URL.createObjectURL(new Blob([gerarCsv(cab, linhas)], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `numeros-${d.dias}-dias.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

function contexto() {
  const d = estado.dados;
  if (!d) return nothing;
  const m = d.o_que_melhorar as Linha;
  const melhores = d.melhores_origens as Linha[];
  return html`<urbi-stack>
    <urbi-card titulo="O que melhorar" icone="fa-solid fa-lightbulb">
      <urbi-stack>
        <urbi-prosa>${m.texto}</urbi-prosa>
        ${m.motivo && m.clientes
          ? html`<urbi-linha><urbi-botao icone="fa-solid fa-users" @click=${() => verClientes(m)}>Ver os ${m.clientes} ${m.clientes === 1 ? 'cliente' : 'clientes'}</urbi-botao></urbi-linha>`
          : nothing}
        <urbi-prosa papel="dica">Leitura feita com os números do período, sem IA.</urbi-prosa>
      </urbi-stack>
    </urbi-card>
    <urbi-card titulo="Melhores origens" icone="fa-solid fa-ranking-star">
      ${melhores.length
        ? html`<urbi-lista separador .itens=${melhores} .render_item=${(o: Linha) => html`<urbi-linha justificar="entre">
            <urbi-prosa>${canal(o.canal)}</urbi-prosa>
            <urbi-prosa papel="secundario">${o.visitaram} ${o.visitaram === 1 ? 'visita' : 'visitas'} · ${o.leads} ${o.leads === 1 ? 'lead' : 'leads'}</urbi-prosa>
          </urbi-linha>`}></urbi-lista>`
        : html`<urbi-prosa papel="dica">Nenhum lead no período.</urbi-prosa>`}
    </urbi-card>
    <urbi-linha quebrar>
      <urbi-botao variante="secundario" icone="fa-solid fa-file-csv" @click=${() => exportarCsv()}>Exportar CSV</urbi-botao>
      <urbi-botao variante="fantasma" icone="fa-solid fa-comments" @click=${() => abrirAssistente()}>Perguntar ao Assistente</urbi-botao>
    </urbi-linha>
  </urbi-stack>`;
}

/** O cabeçalho (cabecalho.ts): a Conversão tem o nome dela; os outros relatórios são de Números, com o período. */
export function cabecalhoNumeros(): Cabecalho {
  const { relatorio, dias } = lerFiltros();
  if (relatorio.id === 'conversao') return { titulo: 'Conversão', subtitulo: 'Da visita à sua Página até a compra' };
  const periodo = PERIODOS.find((p) => p.valor === String(dias))?.rotulo === '12 meses' ? '12 meses' : `${dias} dias`;
  return { titulo: 'Números', subtitulo: `Últimos ${periodo}` };
}

export function renderNumeros(atualizar: () => void) {
  redesenhar = atualizar;
  const { relatorio } = lerFiltros();
  if (relatorio.id === 'conversao') {
    return moldura({ menu: '/numeros', forma: 'meio', lista: conversaoPrincipal(), centro: conversaoLateral(), rotulos: { lista: 'Conversão', centro: 'Etapas e origens' } }, atualizar);
  }
  return moldura(
    { menu: '/numeros', forma: 'meio', lista: lista(relatorio), centro: centro(relatorio), contexto: contexto(), rotulos: { lista: 'Relatórios', centro: relatorio.titulo, contexto: 'O que melhorar' } },
    atualizar,
  );
}
