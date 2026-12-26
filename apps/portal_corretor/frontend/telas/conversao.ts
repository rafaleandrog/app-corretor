import { html, nothing, type TemplateResult } from 'lit';
import type { CampoFormulario, UrbiColunaTabela, UrbiVersoAPI } from '@urbiverso/sdk';
import { CANAIS } from '../../comum/crm';
import { gerarCsv } from '../../comum/csv';
import { TIPOS_IMOVEL } from '../../comum/imoveis';
import { linhasCsvNumeros, reaisKpi, type ResultadosHoje, type RespostaNumeros } from '../../comum/numeros';
import { chamarApi, contaDeTrabalho, filtrosDaUrl, gesto, noCelular, ROTULO_MOTIVO_PERDA, ROTULO_ORIGEM, ROTULO_TIPO_IMOVEL } from '../apoio.js';
import { estadoCarregando, estadoDaFalha, estadoErro } from '../estados.js';
import { moldura } from '../moldura.js';
import { filtros } from '../visual.js';

declare const urbiVerso: UrbiVersoAPI;

// Início, aba Conversão (rodada 5, roteiro § 1.4): o único lugar da conversão. Em cima, o período com o botão
// "Filtros", as quatro taxas, a comparação com o período anterior e o tempo até o primeiro contato; embaixo, "Da
// visita à Página até a venda" e "Por origem" à esquerda, "Dinheiro" e "O que melhorar" à direita. A tela não
// calcula taxa: mostra o numerador, o denominador e o texto que `GET /numeros` (chave `conversao`) devolve. Cada
// fonte falha sozinha: a de `GET /numeros` não apaga o dinheiro (`GET /inicio`), e vice-versa. Na URL: `?dias=`,
// `?origem=`, `?imovel=`, `?tipo=` e `?comparar=0`. Os relatórios de `/numeros` usam as peças exportadas daqui.

type Linha = Record<string, any>;

/** Uma taxa como a rota a devolve (`conversao.taxas.*`). */
export interface TaxaTela {
  num: number;
  den: number;
  pct: number | null;
  forma: 'porcentagem' | 'fracao' | 'frase';
  texto: string;
  coorte_dias?: number;
  anterior?: { num: number; den: number; pct: number } | null;
}

/** Um passo do funil como a rota o devolve (`conversao.funil`). */
export interface PassoTela {
  passo: string;
  contagem: number | null;
  passagem: TaxaTela | null;
}

/** O dinheiro do mês (`GET /inicio`, `resultados`). */
export interface Dinheiro {
  vendido_mes: { valor_c: number | null; negocios: number };
  comissao_fechada_mes: { valor_c: number | null; negocios: number };
  comissao_prevista: { valor_c: number | null; negocios: number };
}

/** O que o Início entrega sobre `GET /inicio`, para o cartão Dinheiro. */
export interface FonteDinheiro {
  resultados: (ResultadosHoje & Partial<Dinheiro>) | Partial<Dinheiro> | null | undefined;
  carregando: boolean;
  aoTentar: () => void;
}

/** As quatro taxas, na ordem do mockup. */
export const TAXAS_DA_TELA = [
  { chave: 'contato_venda', rotulo: 'Contato vira venda' },
  { chave: 'anuncio_contato', rotulo: 'Visita à Página vira contato' },
  { chave: 'contato_visita', rotulo: 'Contato vira visita' },
  { chave: 'visita_venda', rotulo: 'Visita vira venda' },
] as const;

export const ROTULO_PASSO: Record<string, string> = {
  viram_anuncios: 'Visitaram sua Página',
  contato: 'Entraram em contato',
  marcaram_visita: 'Marcaram visita',
  visitaram: 'Visitaram',
  proposta: 'Fizeram proposta',
  compraram: 'Compraram',
};

export const canal = (c: string) => ROTULO_ORIGEM[c] ?? (c === 'nao_informada' ? 'Não informada' : c);
export const motivo = (m: string) => ROTULO_MOTIVO_PERDA[m] ?? (m === 'sem_motivo' ? 'Sem motivo' : m);
const pct1 = (v: number) => v.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const plural = (n: number, um: string, varios: string) => `${n.toLocaleString('pt-BR')} ${n === 1 ? um : varios}`;

// ---------- Peças ----------

/** O rótulo leva a contagem ("Contato vira venda · 2 de 25"); sem casos, só o nome. */
export const rotuloDaTaxa = (rotulo: string, t: TaxaTela | undefined) => (t && t.forma !== 'frase' ? `${rotulo} · ${t.num.toLocaleString('pt-BR')} de ${t.den.toLocaleString('pt-BR')}` : rotulo);

/** O valor: a porcentagem como a rota a escreveu; com poucos casos, "poucos casos"; sem casos, traço. */
export function valorDaTaxa(t: TaxaTela | undefined): string {
  if (!t || t.forma === 'frase') return '—';
  return t.forma === 'porcentagem' ? t.texto.split(' · ')[0] : 'poucos casos';
}

/** As quatro taxas. A frase de quem não tem casos vai embaixo da fileira: nunca "0%". */
export function quatroTaxas(taxas: Record<string, TaxaTela> | undefined): TemplateResult {
  return html`<urbi-grid min="280px" sem-expandir>
      ${TAXAS_DA_TELA.map((x) => html`<urbi-kpi rotulo=${rotuloDaTaxa(x.rotulo, taxas?.[x.chave])} formato="texto" .valor=${valorDaTaxa(taxas?.[x.chave])}></urbi-kpi>`)}
    </urbi-grid>
    ${TAXAS_DA_TELA.map((x) => {
      const t = taxas?.[x.chave];
      return t?.forma === 'frase' ? html`<urbi-prosa papel="dica">${x.rotulo}: ${t.texto}</urbi-prosa>` : nothing;
    })}`;
}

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

/** "Ver os N clientes": Clientes com quem foi perdido pelo motivo, desde o início do período (e da origem filtrada). */
export function verClientes(m: Linha, origem: string) {
  const q = new URLSearchParams({ perdido_motivo: m.motivo, perdido_desde: m.perdido_desde });
  if (origem) q.set('perdido_origem', origem);
  urbiVerso.navegarSub(`/clientes?${q}`);
}

export function exportarCsv(d: Linha) {
  const { cabecalho, linhas } = linhasCsvNumeros(
    d as RespostaNumeros, canal, motivo,
    (id) => estado.imoveis[chaveDoImovel(id)] ?? `#${id}`,
    (t) => ROTULO_TIPO_IMOVEL[t] ?? t,
  );
  const url = URL.createObjectURL(new Blob([gerarCsv(cabecalho, linhas)], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `numeros-${d.dias}-dias.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

// ---------- Dados ----------

const estado = {
  dados: null as Linha | null,
  /** O pedido (conta, período, origem, imóvel e tipo) a que `dados` responde. */
  chaveDados: '',
  /** O pedido já feito (ou em voo); vazio pede de novo no próximo desenho. */
  pedida: '',
  falha: null as unknown,
  geracao: 0,
  conta: null as number | null,
  /** Rótulo do imóvel filtrado, por conta e id (do formulário, ou lido da ficha quando o endereço já o traz). */
  imoveis: {} as Record<string, string>,
};

const DIAS_ACEITOS = ['7', '30', '90', '365'];

/** O rótulo do imóvel é da conta de agora: o mesmo id em outra conta é outro imóvel. */
const chaveDoImovel = (id: string | number) => `${contaDeTrabalho()}:${id}`;

export function lerFiltros() {
  const f = filtrosDaUrl();
  // 90 dias é o padrão: a coorte de venda é de 90.
  const dias = DIAS_ACEITOS.includes(f.get('dias') ?? '') ? Number(f.get('dias')) : 90;
  const origem = (CANAIS as readonly string[]).includes(f.get('origem') ?? '') ? f.get('origem')! : '';
  const imovel = /^[1-9]\d{0,9}$/.test(f.get('imovel') ?? '') ? f.get('imovel')! : '';
  const tipo = (TIPOS_IMOVEL as readonly string[]).includes(f.get('tipo') ?? '') ? f.get('tipo')! : '';
  return { dias, origem, imovel, tipo, comparar: f.get('comparar') !== '0' };
}

function pedido() {
  const { dias, origem, imovel, tipo } = lerFiltros();
  const q = `dias=${dias}${origem ? `&origem=${encodeURIComponent(origem)}` : ''}${imovel ? `&imovel_id=${imovel}` : ''}${tipo ? `&tipo=${tipo}` : ''}`;
  return { q, chave: `${contaDeTrabalho()}:${q}` };
}

/** Os dados de `GET /numeros` do que está na URL agora, ou `null`: resposta de outro pedido não é desenhada. */
export const dadosDaConversao = (): Linha | null => (estado.dados && estado.chaveDados === pedido().chave ? estado.dados : null);

/** Cada entrada na aba relê; o que já está na tela fica até a resposta. */
export function aoAbrirConversao() {
  estado.pedida = '';
}

async function carregar(atualizar: () => void) {
  const { q, chave } = pedido();
  const geracao = ++estado.geracao;
  estado.pedida = chave;
  estado.falha = null;
  void nomearImovel(atualizar);
  atualizar();
  const g = gesto();
  try {
    const r = await g.esperar(chamarApi(`/numeros?${q}`));
    // Só o último pedido grava: a resposta de um período antigo não cobre a do novo.
    if (geracao !== estado.geracao) return;
    if (!r?.conversao) throw new Error('GET /numeros sem a conversão');
    estado.dados = r;
    estado.chaveDados = chave;
  } catch (e) {
    if (g.encerrado(e) || geracao !== estado.geracao) return;
    estado.falha = e;
  }
  atualizar();
}

/** O imóvel do endereço, sem rótulo ainda (link, recarga): lê a ficha para o formulário mostrar o nome. */
export async function nomearImovel(atualizar: () => void) {
  const { imovel } = lerFiltros();
  const guardado = chaveDoImovel(imovel);
  if (!imovel || estado.imoveis[guardado]) return;
  const g = gesto();
  try {
    const r = await g.esperar(chamarApi(`/imoveis/${imovel}`));
    const i = r?.imovel ?? r;
    if (i?.id !== undefined) estado.imoveis[guardado] = [i.codigo, i.titulo].filter(Boolean).join(' · ') || `#${imovel}`;
  } catch {
    // Imóvel que não existe mais (ou conta trocada): o campo cai em "#id".
    return;
  }
  atualizar();
}

// ---------- Desenho ----------

const PERIODOS = [
  { id: '30', rotulo: '30 dias' },
  { id: '90', rotulo: '90 dias', valor: '' },
  { id: '365', rotulo: '12 meses' },
];

/** O campo "Imóvel" do botão Filtros: aqui e no relatório do gráfico semanal (Números). */
export function campoImovel(): CampoFormulario {
  const { imovel } = lerFiltros();
  const g = gesto();
  return {
    nome: 'imovel', tipo: 'busca', rotulo: 'Imóvel', placeholder: 'Todos os imóveis',
    rotuloValor: imovel ? (estado.imoveis[chaveDoImovel(imovel)] ?? `#${imovel}`) : undefined,
    buscar: async (termo: string) => {
      const r = await g.esperar(chamarApi(`/imoveis?busca=${encodeURIComponent(termo)}`));
      return ((r?.dados ?? []) as Linha[]).map((i) => {
        const rotulo = [i.codigo, i.titulo].filter(Boolean).join(' · ') || `#${i.id}`;
        estado.imoveis[chaveDoImovel(i.id)] = rotulo;
        return { valor: Number(i.id), rotulo };
      });
    },
  };
}

/** O campo "Tipo" do botão Filtros, nas mesmas duas telas. */
export const campoTipo = (): CampoFormulario => ({
  nome: 'tipo', tipo: 'selecao', rotulo: 'Tipo', placeholder: 'Todos os tipos',
  opcoes: [{ valor: '', rotulo: 'Todos os tipos' }, ...TIPOS_IMOVEL.map((x) => ({ valor: x, rotulo: ROTULO_TIPO_IMOVEL[x] ?? x }))],
});

export const MENSAGEM_FILTRO_IMOVEL = 'Ao filtrar por imóvel, os negócios ainda sem imóvel ficam de fora. Você só é comparado com você mesmo.';

/** Quantos negócios o filtro por imóvel ou tipo deixou de fora (`conversao.sem_imovel`); sem esse filtro, nada. */
export const avisoSemImovel = (semImovel: number | null | undefined) =>
  typeof semImovel === 'number'
    ? `Ao filtrar por imóvel, ${plural(semImovel, 'negócio ainda sem imóvel fica', 'negócios ainda sem imóvel ficam')} de fora. Você só é comparado com você mesmo.`
    : '';

/** "O que melhorar" leva à lista de Clientes, que não filtra por imóvel: com esse filtro, o cartão diz que não o segue. */
export const avisoMelhorar = () => {
  const { imovel, tipo } = lerFiltros();
  return imovel || tipo ? html`<urbi-prosa papel="dica">De todos os imóveis: o filtro por imóvel e tipo não vale aqui.</urbi-prosa>` : nothing;
};

function camposDoFiltro(): CampoFormulario[] {
  const { origem } = lerFiltros();
  const canais = ((estado.dados?.origens_disponiveis ?? []) as string[]).filter((x) => (CANAIS as readonly string[]).includes(x));
  if (origem && !canais.includes(origem)) canais.push(origem);
  return [
    campoImovel(),
    { nome: 'origem', tipo: 'selecao', rotulo: 'Origem', placeholder: 'Todas as origens', opcoes: [{ valor: '', rotulo: 'Todas as origens' }, ...canais.map((x) => ({ valor: x, rotulo: canal(x) }))] },
    campoTipo(),
    { nome: 'comparar', tipo: 'selecao', rotulo: 'Comparar com o período anterior', placeholder: 'Sim', opcoes: [{ valor: '', rotulo: 'Sim' }, { valor: '0', rotulo: 'Não' }] },
  ];
}

/** Período, filtros, as quatro taxas, a comparação e o primeiro contato: a faixa acima das duas colunas. */
function topo(d: Linha | null, atualizar: () => void) {
  const { dias, comparar, origem, imovel, tipo } = lerFiltros();
  // O primeiro contato é de todos os clientes do período (backend/numeros.ts): com filtro, a linha avisa.
  const semFiltro = origem || imovel || tipo ? ' (de todos os clientes do período; o filtro não vale aqui)' : '';
  const c = d ? (d.conversao as Linha) : null;
  const aviso = avisoSemImovel(c?.sem_imovel);
  const taxa = c?.taxas?.contato_venda as TaxaTela | undefined;
  const frase = fraseDaConversao(taxa && !comparar ? { ...taxa, anterior: null } : taxa);
  const contato = d && !((d.indisponiveis ?? []) as string[]).some((i) => i.startsWith('tempo_primeiro_contato')) ? (d.primeiro_contato as Linha | undefined) : undefined;
  return html`<urbi-stack>
    ${filtros({
      chave: 'dias',
      opcoes: PERIODOS,
      ativo: PERIODOS.some((p) => p.id === String(dias)) ? String(dias) : '',
      mais: { campos: camposDoFiltro(), mensagem: MENSAGEM_FILTRO_IMOVEL },
      aoMudar: () => void carregar(atualizar),
    })}
    ${estado.falha
      ? estadoErro({ mensagem: d ? 'Não foi possível atualizar a conversão.' : 'Não foi possível carregar a conversão.', aoTentar: () => void carregar(atualizar) })
      : nothing}
    ${c
      ? html`${quatroTaxas(c.taxas as Record<string, TaxaTela>)}
          ${frase ? html`<urbi-prosa papel="secundario">${frase}</urbi-prosa>` : nothing}
          ${contato ? html`<urbi-prosa papel="secundario">Tempo até o primeiro contato: ${contato.texto}${semFiltro}</urbi-prosa>` : nothing}
          ${aviso ? html`<urbi-prosa papel="dica">${aviso}</urbi-prosa>` : nothing}`
      : estado.falha
        ? nothing
        : estadoCarregando('Carregando a conversão…')}
  </urbi-stack>`;
}

/** "Da visita à Página até a venda": o passo, quantas pessoas e a passagem ao passo seguinte, como a rota escreveu. */
function cartaoFunil(funil: PassoTela[]) {
  const linhas = funil.map((p, i) => ({
    passo: ROTULO_PASSO[p.passo] ?? p.passo,
    // Visitas à Página sem medida (filtro por imóvel, origem…): traço, não zero.
    pessoas: p.contagem === null ? '—' : p.contagem.toLocaleString('pt-BR'),
    adiante: funil[i + 1]?.passagem?.texto ?? '—',
  }));
  const colunas: UrbiColunaTabela[] = [
    { id: 'passo', label: 'Passo' },
    { id: 'pessoas', label: 'Pessoas', alinhamento: 'direita' },
    { id: 'adiante', label: 'Passaram adiante', render: (l) => html`<urbi-prosa papel="secundario">${(l as Linha).adiante}</urbi-prosa>` },
  ];
  return html`<urbi-card titulo="Da visita à Página até a venda" icone="fa-solid fa-filter">
    ${noCelular()
      ? html`<urbi-lista separador .itens=${linhas} .render_item=${(l: (typeof linhas)[number]) => html`<urbi-stack>
          <urbi-prosa>${l.passo} · ${l.pessoas}</urbi-prosa>
          <urbi-prosa papel="secundario">${l.adiante === '—' ? '' : `Passaram adiante: ${l.adiante}`}</urbi-prosa>
        </urbi-stack>`}></urbi-lista>`
      : html`<urbi-tabela .colunas=${colunas} .linhas=${linhas}></urbi-tabela>`}
  </urbi-card>`;
}

function cartaoOrigem(origens: Linha[]) {
  const resto = (l: Linha) => `${plural(l.propostas, 'proposta', 'propostas')} · contato vira venda: ${l.contato_venda.texto}`;
  const colunas: UrbiColunaTabela[] = [
    { id: 'origem', label: 'Origem', render: (l) => html`<urbi-stack><urbi-prosa>${canal((l as Linha).canal)}</urbi-prosa><urbi-prosa papel="dica">${resto(l as Linha)}</urbi-prosa></urbi-stack>` },
    { id: 'contatos', label: 'Contatos', alinhamento: 'direita' },
    { id: 'visitas', label: 'Visitas', alinhamento: 'direita' },
    { id: 'vendas', label: 'Vendas', alinhamento: 'direita' },
  ];
  return html`<urbi-card titulo="Por origem" icone="fa-solid fa-signs-post">
    ${!origens.length
      ? html`<urbi-prosa papel="dica">Nenhum contato neste período.</urbi-prosa>`
      : noCelular()
        ? html`<urbi-lista separador .itens=${origens} .render_item=${(l: Linha) => html`<urbi-stack>
            <urbi-prosa>${canal(l.canal)}</urbi-prosa>
            <urbi-prosa papel="secundario">${plural(l.contatos, 'contato', 'contatos')} · ${plural(l.visitas, 'visita', 'visitas')} · ${plural(l.vendas, 'venda', 'vendas')}</urbi-prosa>
            <urbi-prosa papel="dica">${resto(l)}</urbi-prosa>
          </urbi-stack>`}></urbi-lista>`
        : html`<urbi-tabela .colunas=${colunas} .linhas=${origens}></urbi-tabela>`}
  </urbi-card>`;
}

/** Um valor do dinheiro: o rótulo em cima; embaixo, o valor e a contagem. Sem valor, traço e frase, nunca zero. */
function par(rotulo: string, centavos: number | null | undefined, contagem: string, ausencia: string) {
  const tem = centavos !== null && centavos !== undefined;
  return html`<urbi-stack>
    <urbi-prosa papel="dica">${rotulo}</urbi-prosa>
    <urbi-prosa>${tem ? `${reaisKpi(centavos)} · ${contagem}` : `— · ${ausencia}`}</urbi-prosa>
  </urbi-stack>`;
}

function cartaoDinheiro(fonte: FonteDinheiro) {
  const r = fonte.resultados as Partial<Dinheiro> | null | undefined;
  return html`<urbi-card titulo="Dinheiro" icone="fa-solid fa-sack-dollar">
    ${r?.vendido_mes
      ? html`<urbi-stack>
          ${par('Vendido no mês', r.vendido_mes.valor_c, plural(r.vendido_mes.negocios, 'venda', 'vendas'), 'Nenhuma venda neste mês')}
          ${par('Comissão fechada no mês', r.comissao_fechada_mes?.valor_c, plural(r.comissao_fechada_mes?.negocios ?? 0, 'negócio', 'negócios'), 'Nenhuma comissão fechada neste mês')}
          ${par('Comissão prevista', r.comissao_prevista?.valor_c, `${plural(r.comissao_prevista?.negocios ?? 0, 'negócio aberto', 'negócios abertos')}, pela chance de cada etapa`, 'Nenhum negócio aberto com comissão')}
        </urbi-stack>`
      : fonte.carregando
        ? estadoCarregando('Carregando o dinheiro…')
        : estadoErro({ mensagem: 'Não foi possível calcular o dinheiro agora.', aoTentar: fonte.aoTentar })}
  </urbi-card>`;
}

const outrosRelatorios = () =>
  html`<urbi-linha justificar="fim"><urbi-botao variante="texto" href=${urbiVerso.href('/numeros?relatorio=funil')}>Outros relatórios</urbi-botao></urbi-linha>`;

function cartaoMelhorar(m: Linha) {
  const { origem } = lerFiltros();
  return html`<urbi-card titulo="O que melhorar" icone="fa-solid fa-lightbulb">
    <urbi-stack>
      <urbi-prosa>${m.texto}</urbi-prosa>
      ${m.motivo && m.clientes
        ? html`<urbi-linha><urbi-botao variante="texto" @click=${() => verClientes(m, origem)}>Ver os ${m.clientes} ${m.clientes === 1 ? 'cliente' : 'clientes'}</urbi-botao></urbi-linha>`
        : nothing}
      <urbi-prosa papel="dica">Leitura feita com os números do período, sem IA.</urbi-prosa>
      ${avisoMelhorar()}
      ${outrosRelatorios()}
    </urbi-stack>
  </urbi-card>`;
}

/** O conteúdo da aba, com o `slot` dela. */
export function renderConversao(atualizar: () => void, fonte: FonteDinheiro, slot: string, vigia: unknown = nothing): TemplateResult {
  if (estado.conta !== contaDeTrabalho()) {
    estado.conta = contaDeTrabalho();
    estado.dados = null;
    estado.imoveis = {};
    estado.pedida = '';
  }
  const chave = pedido().chave;
  if (estado.pedida !== chave) {
    estado.pedida = chave;
    queueMicrotask(() => void carregar(atualizar));
  }
  const d = dadosDaConversao();
  const status = (estado.falha as { status?: number } | null)?.status;
  if (!d && (status === 403 || status === 404)) {
    return html`<urbi-hospedeiro slot=${slot} expandir>${vigia}${estadoDaFalha(estado.falha, () => void carregar(atualizar))}</urbi-hospedeiro>`;
  }
  const c = d ? (d.conversao as Linha) : null;
  return html`<urbi-stack slot=${slot} expandir>
    <urbi-hospedeiro>${vigia}${topo(d, atualizar)}</urbi-hospedeiro>
    ${moldura(
      {
        menu: '/',
        forma: 'principal-lateral',
        lista: html`<urbi-stack>
          ${c ? html`${cartaoFunil(c.funil as PassoTela[])}${cartaoOrigem((c.por_origem ?? []) as Linha[])}` : nothing}
        </urbi-stack>`,
        centro: html`<urbi-stack>
          ${cartaoDinheiro(fonte)}
          ${d?.o_que_melhorar ? cartaoMelhorar(d.o_que_melhorar as Linha) : outrosRelatorios()}
        </urbi-stack>`,
        rotulos: { lista: 'Conversão', centro: 'Dinheiro' },
        painel: 'esquerda',
      },
      atualizar,
    )}
  </urbi-stack>`;
}
