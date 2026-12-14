import { html, nothing } from 'lit';
import type { UrbiColunaTabela, UrbiVersoAPI } from '@urbiverso/sdk';
import { CANAIS } from '../../comum/crm';
import { gerarCsv } from '../../comum/csv';
import { linhasCsvNumeros, reaisKpi, type RespostaNumeros } from '../../comum/numeros';
import { rotuloObjecao } from '../../comum/numeros-negociacao';
import { chamarApi, contaDeTrabalho, filtrosDaUrl, gesto, filtrosNaUrl, ROTULO_MOTIVO_PERDA, ROTULO_ORIGEM } from '../apoio.js';
import { estadoDaFalha, estadoTela } from '../estados.js';
import { cabecalhoColuna, moldura } from '../moldura.js';
import { abrirAssistente } from './assistente.js';

declare const urbiVerso: UrbiVersoAPI;

type Linha = Record<string, any>;

// Números (P10, spec 11.1 e 11.2; `/desempenho` é apelido, D-103) na moldura do Padrão B:
// - esquerda: os relatórios (Resumo · Funil e conversão · Origem dos contatos · Conteúdo · Negociação
//   (D6, `GET /numeros/negociacao`)). Tempo de resposta, Mensageiro e Créditos só entram com os blocos 6
//   e 7 (spec 11.1 P10; nada sem uso na versão corrente, spec 2.6 e 15.9, #182 item 9; D-87);
// - centro: o relatório aberto (Funil e conversão por padrão, `?relatorio=funil`), com o título e os
//   chips de período, Comparar e origem, e quatro números numa linha (`mi-grid min="140px"`);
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
  { id: 'resumo', titulo: 'Resumo', descricao: 'leads, conversão, vendas e comissão' },
  { id: 'funil', titulo: 'Funil e conversão', descricao: 'onde os clientes param' },
  { id: 'origem', titulo: 'Origem dos contatos', descricao: 'de onde vêm e até onde chegam' },
  { id: 'conteudo', titulo: 'Conteúdo', descricao: 'peças publicadas pelo Estúdio' },
  { id: 'negociacao', titulo: 'Negociação', descricao: 'propostas, acordos e o Negociador' },
] as const;
type Relatorio = (typeof RELATORIOS)[number];
/** Números abre em Funil e conversão (spec 11.1 P10, `/numeros?relatorio=funil`). */
export const RELATORIO_PADRAO: Relatorio = RELATORIOS[1];

const canal = (c: string) => ROTULO_ORIGEM[c] ?? (c === 'nao_informada' ? 'Não informada' : c);
const motivo = (m: string) => ROTULO_MOTIVO_PERDA[m] ?? (m === 'sem_motivo' ? 'Sem motivo' : m);
const pct = (v: number | null) => (v === null ? '—' : `${Math.round(v * 100)}%`);

const estado = {
  dados: null as Linha | null,
  falha: null as unknown,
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
  const dias = PERIODOS.some((p) => p.valor === f.get('dias')) ? Number(f.get('dias')) : 30;
  const origem = (CANAIS as readonly string[]).includes(f.get('origem') ?? '') ? f.get('origem')! : '';
  const id = f.get('relatorio') ?? f.get('item');
  const relatorio = RELATORIOS.find((r) => r.id === id) ?? RELATORIO_PADRAO;
  return { dias, origem, comparar: f.get('comparar') !== '0', relatorio };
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
  const { dias, origem } = lerFiltros();
  estado.falha = null;
  redesenhar();
  const g = gesto();
  try {
    const r = await g.esperar(chamarApi(`/numeros?dias=${dias}${origem ? `&origem=${encodeURIComponent(origem)}` : ''}`));
    if (geracao === estado.geracao) estado.dados = r;
  } catch (e) {
    if (g.encerrado(e)) return;
    if (geracao === estado.geracao) {
      estado.falha = e;
      // Os números na tela são de outro período ou origem: não ficam sob o rótulo do filtro novo.
      const d = estado.dados;
      if (d && (d.dias !== dias || (d.origem ?? '') !== origem)) estado.dados = null;
    }
  }
  redesenhar();
}

function mudar(mudancas: Record<string, string | number | null>, recarregar = true) {
  filtrosNaUrl(filtrosDaUrl(), mudancas, 'relatorio' in mudancas ? ['item'] : []);
  if (recarregar) void carregar();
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
  return html`<mi-stack>
    <mi-kpi rotulo=${rotulo} .valor=${valor} formato=${typeof valor === 'number' ? 'numero' : 'texto'}></mi-kpi>
    ${detalhe ? html`<mi-prosa papel="dica">${detalhe}</mi-prosa>` : nothing}
  </mi-stack>`;
}

/** Séries do gráfico: o período e, com Comparar ligado, o anterior ao lado. */
function series(atual: number[], anterior: number[]) {
  return lerFiltros().comparar
    ? [{ rotulo: 'Este período', valores: atual }, { rotulo: 'Período anterior', valores: anterior }]
    : [{ rotulo: 'Este período', valores: atual }];
}

// ── Centro: cabeçalho e relatórios ───────────────────────────────────────────

function cabecalho(rel: Relatorio) {
  const { dias, origem, comparar } = lerFiltros();
  const d = estado.dados;
  const canais = ((d?.origens_disponiveis ?? []) as string[]).filter((c) => (CANAIS as readonly string[]).includes(c));
  if (origem && !canais.includes(origem)) canais.push(origem);
  return html`<mi-stack>
    <mi-prosa papel="titulo">${rel.titulo}</mi-prosa>
    <mi-linha quebrar>
      <mi-chips-atalho .opcoes=${PERIODOS.map((p) => ({ id: p.valor, rotulo: p.rotulo }))} ativo=${String(dias)}
        @urbi:chip-atalho:click=${(e: CustomEvent) => mudar({ dias: e.detail.id })}></mi-chips-atalho>
      <mi-botao-alternar icone="fa-solid fa-code-compare" .ligado=${comparar}
        @urbi:botao-alternar-change=${(e: CustomEvent<boolean>) => mudar({ comparar: e.detail ? null : '0' }, false)}>Comparar</mi-botao-alternar>
      ${rel.id === 'negociacao'
        ? nothing
        : html`<mi-select label="Origem" valor=${origem}
            .opcoes=${[{ valor: '', rotulo: 'Todas as origens' }, ...canais.map((c) => ({ valor: c, rotulo: canal(c) }))]}
            @urbi:select-change=${(e: CustomEvent) => mudar({ origem: e.detail.valor || null })}></mi-select>`}
    </mi-linha>
  </mi-stack>`;
}

function relatorioResumo(d: Linha) {
  const a = d.atual;
  const b = d.anterior;
  const v = (x: number | null, y: number | null, t = false) => variacao(d.dias, x, y, t);
  const serie = d.serie_leads as { categorias: string[]; atual: number[]; anterior: number[] };
  return html`<mi-grid min="140px">
      ${kpi('Leads', a.leads, v(a.leads, b.leads))}
      ${kpi('Conversão total', pct(a.conversao_total), v(a.conversao_total, b.conversao_total, true))}
      ${kpi('Vendas', a.ganhos, v(a.ganhos, b.ganhos))}
      ${kpi('Comissão prevista', reaisKpi(d.previsao.valor_c),
        d.previsao.sem_dados ? `${d.previsao.sem_dados} negócio(s) sem valor ou comissão ficaram de fora` : 'Ponderada pela chance de cada etapa')}
    </mi-grid>
    <mi-card titulo="Resultados" icone="fa-solid fa-trophy">
      <mi-grid min="140px">
        ${kpi('VGV', reaisKpi(a.vgv_c))}
        ${kpi('Ciclo médio', a.ciclo_medio_dias === null ? '—' : `${a.ciclo_medio_dias} dias`)}
        ${kpi('Visitas feitas', a.visitas ?? '—', a.visitas === null ? 'sem origem: só com Todas as origens' : v(a.visitas, b.visitas))}
        ${kpi('Captações', a.captacoes, v(a.captacoes, b.captacoes))}
      </mi-grid>
    </mi-card>
    <mi-card titulo="Leads ao longo do período" icone="fa-solid fa-chart-line">
      <urbi-grafico-linha altura="220px" marcadores legenda="sempre" .categorias=${serie.categorias} .series=${series(serie.atual, serie.anterior)}></urbi-grafico-linha>
    </mi-card>`;
}

const ETAPAS = ['Contatos', 'Em atendimento', 'Visitaram', 'Proposta', 'Ganhos'];
const contagens = (e: Linha) => [e.leads, e.atendimento, e.visitou, e.proposta, e.ganhos];

function relatorioFunil(d: Linha) {
  const a = d.atual;
  const b = d.anterior;
  const v = (x: number | null, y: number | null, t = false) => variacao(d.dias, x, y, t);
  const h = d.por_hora as { horas: number[]; fora: number; inicio: number; fim: number };
  const horas = h.horas.map((_, i) => `${i}h`);
  const passo = (rotulo: string, atual: number | null, anterior: number | null) => html`<mi-linha justificar="entre" quebrar>
    <mi-stack>
      <mi-prosa>${rotulo}</mi-prosa>
      ${v(atual, anterior, true) ? html`<mi-prosa papel="dica">${v(atual, anterior, true)}</mi-prosa>` : nothing}
    </mi-stack>
    <mi-badge>${pct(atual)}</mi-badge>
  </mi-linha>`;
  return html`<mi-grid min="140px">
      ${kpi('Contatos', a.leads, v(a.leads, b.leads))}
      ${kpi('Contato → visita', pct(a.lead_visita), v(a.lead_visita, b.lead_visita, true) || 'da turma do período')}
      ${kpi('Visita → proposta', pct(a.visita_proposta), v(a.visita_proposta, b.visita_proposta, true))}
      ${kpi('Ganhos', a.ganhos, a.vgv_c ? `${reaisKpi(a.vgv_c)} em vendas` : v(a.ganhos, b.ganhos))}
    </mi-grid>
    <mi-card titulo="Até onde os contatos chegaram" icone="fa-solid fa-chart-simple">
      <mi-stack>
        <mi-prosa papel="secundario">Negócios de compra abertos no período e a etapa mais avançada a que chegaram. ${a.clientes_unicos} cliente(s) único(s).</mi-prosa>
        ${a.leads
          ? html`<urbi-grafico-colunas altura="220px" legenda="auto" .categorias=${ETAPAS} .series=${series(contagens(a.etapas), contagens(b.etapas))}></urbi-grafico-colunas>`
          : html`<mi-estado-vazio icone="fa-solid fa-filter" mensagem="Nenhum lead no período" submensagem="Os negócios de compra que você abrir aparecem aqui, etapa por etapa."></mi-estado-vazio>`}
      </mi-stack>
      <div slot="detalhe">
        <mi-lista separador .itens=${[
          ['Lead → atendimento', a.lead_atendimento, b.lead_atendimento],
          ['Lead → visita', a.lead_visita, b.lead_visita],
          ['Visita → proposta', a.visita_proposta, b.visita_proposta],
          ['Proposta → ganho', a.proposta_ganho, b.proposta_ganho],
          ['Conversão total', a.conversao_total, b.conversao_total],
        ]} .render_item=${([r, x, y]: [string, number | null, number | null]) => passo(r, x, y)}></mi-lista>
      </div>
    </mi-card>
    <mi-card titulo="Contatos por horário" icone="fa-solid fa-clock">
      <mi-stack>
        <mi-prosa papel="secundario">
          Hora em que cada lead chegou. Em destaque, fora do horário comercial (antes das ${h.inicio}h ou a partir das ${h.fim}h):
          ${h.fora} de ${a.leads} no período.
        </mi-prosa>
        <urbi-grafico-colunas altura="200px" empilhado legenda="sempre" .categorias=${horas}
          .series=${[
            { rotulo: `No horário (${h.inicio}h–${h.fim}h)`, valores: h.horas.map((n, i) => (i >= h.inicio && i < h.fim ? n : 0)) },
            { rotulo: 'Fora do horário', valores: h.horas.map((n, i) => (i < h.inicio || i >= h.fim ? n : 0)) },
          ]}></urbi-grafico-colunas>
      </mi-stack>
    </mi-card>
    <mi-card titulo="Por que perdemos" icone="fa-solid fa-circle-xmark">
      ${a.motivos_perda.length
        ? html`<urbi-grafico-colunas altura="200px" .categorias=${a.motivos_perda.map((m: Linha) => motivo(m.motivo))}
            .series=${[{ rotulo: 'Perdas', valores: a.motivos_perda.map((m: Linha) => m.quantidade) }]}></urbi-grafico-colunas>`
        : html`<mi-prosa papel="dica">Nenhuma perda no período.</mi-prosa>`}
    </mi-card>`;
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
  return html`<mi-grid min="320px">
      <mi-card expandir titulo="Leads por canal" icone="fa-solid fa-chart-pie">
        <urbi-grafico-pizza altura="260px" .categorias=${origens.map((o) => canal(o.canal))} .series=${[{ rotulo: 'Leads', valores: origens.map((o) => o.leads) }]}></urbi-grafico-pizza>
      </mi-card>
      <mi-card expandir titulo="Situação por canal" icone="fa-solid fa-share-nodes">
        <urbi-grafico-colunas altura="260px" empilhado legenda="sempre" .categorias=${origens.map((o) => canal(o.canal))}
          .series=${[
            { rotulo: 'Ganhos', valores: origens.map((o) => o.ganhos) },
            { rotulo: 'Em andamento', valores: origens.map((o) => o.abertos) },
            { rotulo: 'Perdidos', valores: origens.map((o) => o.perdidos) },
          ]}></urbi-grafico-colunas>
      </mi-card>
    </mi-grid>
    <mi-card titulo="Por canal" icone="fa-solid fa-table">
      <mi-tabela responsivo="multiline" .colunas=${col} .linhas=${origens}></mi-tabela>
    </mi-card>`;
}

function relatorioConteudo(d: Linha) {
  const c = d.conteudo ?? { publicadas: 0, publicadas_anterior: 0 };
  const insta = (d.atual.por_origem as Linha[]).find((o) => o.canal === 'instagram');
  const instaAntes = (d.anterior.por_origem as Linha[]).find((o) => o.canal === 'instagram');
  return html`<mi-grid min="140px">
      ${kpi('Peças publicadas', c.publicadas, variacao(d.dias, c.publicadas, c.publicadas_anterior))}
      ${kpi('Leads do Instagram', insta?.leads ?? 0, variacao(d.dias, insta?.leads ?? 0, instaAntes?.leads ?? 0))}
    </mi-grid>
    <mi-card titulo="O que ainda não aparece" icone="fa-solid fa-circle-info">
      <mi-prosa papel="secundario">
        Alcance, cliques e leads de cada peça precisam das métricas do Instagram por publicação, que o app ainda não lê.
        Por enquanto, os leads que chegam pelo Instagram contam pela origem do contato.
      </mi-prosa>
      <mi-linha><mi-botao variante="secundario" href=${urbiVerso.href('/estudio')}>Abrir o Estúdio</mi-botao></mi-linha>
    </mi-card>`;
}

// ── Relatório Negociação (D6, spec 11.2) ─────────────────────────────────────
// Só agregados da conta. Sem dado, uma frase no lugar do número (convenção §1), nunca zero.

const media = (v: number | null, casas = 1) => (v === null ? null : v.toLocaleString('pt-BR', { maximumFractionDigits: casas }));

function kpiOuFrase(rotulo: string, valor: string | null, frase: string, detalhe = '') {
  return valor === null
    ? html`<mi-stack>
        <mi-prosa papel="secundario">${rotulo}</mi-prosa>
        <mi-prosa papel="dica">${frase}</mi-prosa>
      </mi-stack>`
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
  return html`<mi-grid min="140px">
      ${kpiOuFrase('Propostas recebidas', a.propostas_recebidas ? a.propostas_recebidas.toLocaleString('pt-BR') : null, 'Nenhuma proposta no período',
        v(a.propostas_recebidas, b.propostas_recebidas))}
      ${kpiOuFrase('Taxa de acordo', a.taxa_acordo === null ? null : pct(a.taxa_acordo), 'Nenhuma negociação encerrada no período',
        `${a.ganhas} de ${a.encerradas} encerradas${v(a.taxa_acordo, b.taxa_acordo, true) ? ` · ${v(a.taxa_acordo, b.taxa_acordo, true)}` : ''}`)}
      ${kpiOuFrase('Desconto médio', desconto, 'Nenhum acordo com preço pedido no período',
        com('Sobre o preço pedido, nos acordos', a.desconto_medio, b.desconto_medio, true))}
      ${kpiOuFrase('Rodadas até o acordo', media(a.rodadas_medias), 'Nenhum acordo no período',
        com('Média nos acordos do período', a.rodadas_medias, b.rodadas_medias))}
    </mi-grid>
    <mi-card titulo="Acordos e o Negociador" icone="fa-solid fa-handshake">
      <mi-grid min="140px">
        ${kpiOuFrase('Acordos dentro da ZOPA', a.dentro_zopa === null ? null : pct(a.dentro_zopa),
          a.ganhas ? 'Nenhum acordo com o teto do comprador estimado' : 'Nenhum acordo no período',
          com(a.zopa_sem_estimativa ? `${a.zopa_sem_estimativa} acordo(s) sem recuo, teto estimado do comprador ou valor final ficaram de fora` : 'Entre o seu recuo e o teto estimado do comprador',
            a.dentro_zopa, b.dentro_zopa, true))}
        ${kpiOuFrase('Sugestões aprovadas sem edição', a.taxa_sem_edicao === null ? null : pct(a.taxa_sem_edicao), 'Nenhuma sugestão do Negociador enviada no período',
          com(`${a.sugestoes_sem_edicao} de ${a.sugestoes_enviadas} enviadas`, a.taxa_sem_edicao, b.taxa_sem_edicao, true))}
      </mi-grid>
    </mi-card>
    <mi-card titulo="Objeções mais frequentes" icone="fa-solid fa-comment-dots">
      ${objecoes.length
        ? html`<urbi-grafico-colunas altura="220px" legenda="auto" .categorias=${objecoes.map((o) => rotuloObjecao(o.categoria))}
            .series=${series(objecoes.map((o) => o.quantidade), objecoes.map((o) => objecoesAntes.find((x) => x.categoria === o.categoria)?.quantidade ?? 0))}></urbi-grafico-colunas>`
        : html`<mi-prosa papel="dica">Nenhuma objeção registrada no período.</mi-prosa>`}
    </mi-card>
    <mi-prosa papel="dica">Só números somados da conta: nenhum valor do mandato aparece aqui. O filtro de origem não vale neste relatório.</mi-prosa>`;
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
  return html`<mi-stack>
    ${cabecalho(rel)}
    ${estado.falha && d ? estadoTela('erro', { mensagem: 'Não foi possível atualizar os números.', aoTentar: () => void carregar() }) : nothing}
    ${corpo}
  </mi-stack>`;
}

// ── Esquerda e direita ───────────────────────────────────────────────────────

function lista(rel: Relatorio) {
  return html`<mi-stack>
    <mi-stack>
      ${cabecalhoColuna('Números')}
      <mi-prosa papel="secundario">${PERIODOS.find((p) => p.valor === String(lerFiltros().dias))?.rotulo === '12 meses' ? 'Últimos 12 meses' : `Últimos ${lerFiltros().dias} dias`}</mi-prosa>
    </mi-stack>
    <mi-lista clicavel separador .itens=${RELATORIOS} .itemAtivo=${(r: Relatorio) => r.id === rel.id}
      .render_item=${(r: Relatorio) => html`<mi-linha justificar="entre">
        <mi-stack>
          <mi-prosa>${r.titulo}</mi-prosa>
          <mi-prosa papel="dica">${r.descricao}</mi-prosa>
        </mi-stack>
      </mi-linha>`}
      @urbi:lista-click=${(e: CustomEvent) => mudar({ relatorio: (e.detail.item as Relatorio).id }, false)}></mi-lista>
  </mi-stack>`;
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
  return html`<mi-stack>
    <mi-card titulo="O que melhorar" icone="fa-solid fa-lightbulb">
      <mi-stack>
        <mi-prosa>${m.texto}</mi-prosa>
        ${m.motivo && m.clientes
          ? html`<mi-linha><mi-botao icone="fa-solid fa-users" @click=${() => verClientes(m)}>Ver os ${m.clientes} ${m.clientes === 1 ? 'cliente' : 'clientes'}</mi-botao></mi-linha>`
          : nothing}
        <mi-prosa papel="dica">Leitura feita com os números do período, sem IA.</mi-prosa>
      </mi-stack>
    </mi-card>
    <mi-card titulo="Melhores origens" icone="fa-solid fa-ranking-star">
      ${melhores.length
        ? html`<mi-lista separador .itens=${melhores} .render_item=${(o: Linha) => html`<mi-linha justificar="entre">
            <mi-prosa>${canal(o.canal)}</mi-prosa>
            <mi-prosa papel="secundario">${o.visitaram} ${o.visitaram === 1 ? 'visita' : 'visitas'} · ${o.leads} ${o.leads === 1 ? 'lead' : 'leads'}</mi-prosa>
          </mi-linha>`}></mi-lista>`
        : html`<mi-prosa papel="dica">Nenhum lead no período.</mi-prosa>`}
    </mi-card>
    <mi-linha quebrar>
      <mi-botao variante="secundario" icone="fa-solid fa-file-csv" @click=${() => exportarCsv()}>Exportar CSV</mi-botao>
      <mi-botao variante="fantasma" icone="fa-solid fa-comments" @click=${() => abrirAssistente()}>Perguntar ao Assistente</mi-botao>
    </mi-linha>
  </mi-stack>`;
}

export function renderNumeros(atualizar: () => void) {
  redesenhar = atualizar;
  const { relatorio } = lerFiltros();
  return moldura(
    { menu: '/numeros', lista: lista(relatorio), centro: centro(relatorio), contexto: contexto(), rotulos: { lista: 'Relatórios', centro: relatorio.titulo, contexto: 'O que melhorar' } },
    atualizar,
  );
}
