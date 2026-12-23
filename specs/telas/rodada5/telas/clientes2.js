// Rodada 5 — Clientes (abas Funil e Negociações).
// Destino: frontend/telas/clientes-quadro.ts (Funil) e frontend/telas/negociacoes.ts (a lista de Negociações).
import { html, nothing } from 'lit';
import { pagina, abas, linha, lista, celular, avatarAgente, seloAgente, CLIENTES } from './_comum.js';
import { ABAS_CLIENTES, ACOES_CLIENTES } from './clientes.js';

/** O cabeçalho é o da página Clientes: trocar de aba não muda título, frase de estado nem ações. */
const SUBTITULO = '6 clientes. 1 com retorno vencido.';
const COR_TEMPERATURA = { Quente: 'alerta', Morno: 'padrao', Frio: 'info' };
const cliente = (nome) => CLIENTES.find((c) => c.nome === nome);
const prazo = (q, urgente = false) => html`<urbi-prosa papel=${urgente || q === 'atrasado' ? 'alerta' : 'fraco'} inline>${q}</urbi-prosa>`;

/**
 * A fileira única de uma aba sem busca: os atalhos (um só ativo) e o botão Filtros para o resto.
 * É a `filtros()` do _comum.js sem o campo de busca (a busca destas abas é o Buscar do cabeçalho).
 */
export const fileira = ({ opcoes, ativo, comFiltros = true }) => html`<urbi-linha alinhar="centro" quebrar>
  <urbi-chips-atalho .opcoes=${opcoes.map((o) => ({ id: o, rotulo: o }))} ativo=${ativo}></urbi-chips-atalho>
  ${comFiltros ? html`<urbi-botao variante="fantasma" icone="fa-solid fa-sliders">Filtros</urbi-botao>` : nothing}
</urbi-linha>`;

// ---------------------------------------------------------------- Funil (clientes-quadro.ts)
/** As etapas do funil de compra como a app as semeia (`ETAPAS_PADRAO`, comum/crm.ts): quatro em andamento, Ganho e Perdido. */
export const ETAPAS_COMPRA = ['Novo', 'Em atendimento', 'Visita', 'Proposta', 'Ganho', 'Perdido'];

/** Os negócios abertos do quadro: em que etapa está, o valor (quando há imóvel em foco) e o prazo do próximo passo. */
const NEGOCIOS = [
  { nome: 'Fernanda Souza', etapa: 'Novo', quando: 'amanhã' },
  { nome: 'Roberto Lima', etapa: 'Em atendimento', quando: 'atrasado' },
  { nome: 'Carlos Menezes', etapa: 'Visita', valor: 'R$ 980.000', quando: 'sáb, 10h' },
  { nome: 'Marcos Teixeira', etapa: 'Visita', valor: 'R$ 395.000', quando: 'sex' },
  { nome: 'Ana Ribeiro', etapa: 'Proposta', valor: 'R$ 1.390.000', quando: 'hoje, 18h', urgente: true },
  { nome: 'Juliana Prado', etapa: 'Proposta', valor: 'R$ 920.000', quando: 'hoje' },
].map((n, i) => ({ ...cliente(n.nome), ...n, id: String(i + 1), lista: n.etapa, label: n.nome }));

/** O cartão do quadro: nome, o imóvel (ou o que procura), o valor, a temperatura e o prazo do próximo passo. */
const cartaoFunil = (n) => html`<urbi-stack>
  <urbi-prosa>${n.nome}</urbi-prosa>
  <urbi-prosa papel="secundario">${n.imovel || `Procura: ${n.procura}`}</urbi-prosa>
  ${n.valor ? html`<urbi-prosa>${n.valor}</urbi-prosa>` : nothing}
  <urbi-linha alinhar="centro" justificar="entre">
    <urbi-badge cor=${COR_TEMPERATURA[n.temperatura]}>${n.temperatura}</urbi-badge>
    ${prazo(n.quando, n.urgente)}
  </urbi-linha>
</urbi-stack>`;

/** A aba Funil: uma fileira (qual funil e Filtros) e o quadro na largura inteira; sem coluna de filtros nem de ficha. */
function funil() {
  return html`<urbi-hospedeiro slot="Funil" expandir>
    ${fileira({ opcoes: ['Compra', 'Venda e captação'], ativo: 'Compra' })}
    <urbi-kanban expandir .listas=${ETAPAS_COMPRA.map((e) => ({ id: e, label: e }))} .itens=${NEGOCIOS}
      .render_item=${cartaoFunil} .render_detalhe=${cartaoFunil} .href_item=${() => '#'}></urbi-kanban>
  </urbi-hospedeiro>`;
}

// ---------------------------------------------------------------- Negociações (negociacoes.ts)
/** De quem é a vez: a cor do selo é fixa (Você pede ação; o Negociador usa a cor de agente dele). */
const COR_VEZ = { Você: 'alerta', Cliente: 'info', Proprietário: 'padrao' };
const seloVez = (quem) => (quem === 'Negociador' ? seloAgente(quem) : html`<urbi-badge cor=${COR_VEZ[quem] ?? 'padrao'}>${quem}</urbi-badge>`);

const NEGOCIACOES = [
  { nome: 'Ana Ribeiro', imovel: 'Casa 4 quartos · Jardim Botânico', oferta: 'R$ 1.390.000', rodada: 'rodada 3', vez: 'Você', quando: 'hoje, 18h', urgente: true, conduz: 'Negociador' },
  { nome: 'Juliana Prado', imovel: 'Apartamento 3 quartos · Sudoeste', oferta: 'R$ 920.000', rodada: 'rodada 1', vez: 'Proprietário', quando: 'hoje', conduz: 'Você' },
  { nome: 'Marcos Teixeira', imovel: 'Lote 450 m² · Reserva do Colorado', oferta: 'R$ 380.000', rodada: 'rodada 2', vez: 'Cliente', quando: 'sex', conduz: 'Negociador' },
];

/** As cinco colunas da lista de negociações (eram oito): com quem, quanto, de quem é a vez, até quando e quem conduz. */
export const COLUNAS_NEGOCIACOES = [
  { id: 'negociacao', label: 'Negociação', render: (n) => html`<urbi-linha alinhar="centro"><urbi-avatar nome=${n.nome} tamanho="32"></urbi-avatar><urbi-stack><urbi-prosa>${n.nome}</urbi-prosa><urbi-prosa papel="fraco">${n.imovel}</urbi-prosa></urbi-stack></urbi-linha>` },
  { id: 'oferta', label: 'Última oferta', render: (n) => html`<urbi-stack><urbi-prosa>${n.oferta}</urbi-prosa><urbi-prosa papel="fraco">${n.rodada}</urbi-prosa></urbi-stack>` },
  { id: 'vez', label: 'A vez é de', render: (n) => seloVez(n.vez) },
  { id: 'prazo', label: 'Prazo', render: (n) => prazo(n.quando, n.urgente) },
  { id: 'conduz', label: 'Quem negocia', render: (n) => html`<urbi-linha alinhar="centro">${avatarAgente(n.conduz, '24')}<urbi-prosa inline>${n.conduz}</urbi-prosa></urbi-linha>` },
];

/** No celular: duas linhas por negociação (cliente; imóvel e oferta) e, embaixo, o prazo e de quem é a vez. A rodada fica para o Negócio. */
const linhaNegociacao = (n) => linha({
  inicio: html`<urbi-avatar nome=${n.nome} tamanho="32"></urbi-avatar>`,
  titulo: n.nome, apoio: `${n.imovel} · ${n.oferta}`,
  fim: html`${prazo(n.quando, n.urgente)}${seloVez(n.vez)}`,
});

/** A aba Negociações: uma fileira e a tabela; clicar abre o Negócio como página. */
function negociacoes() {
  return html`<urbi-hospedeiro slot="Negociações" expandir>
    ${fileira({ opcoes: ['Em andamento', 'Aguardando você', 'Encerradas'], ativo: 'Em andamento' })}
    ${celular()
      ? lista(NEGOCIACOES.map(linhaNegociacao), { clicavel: true })
      : html`<urbi-tabela .colunas=${COLUNAS_NEGOCIACOES} .linhas=${NEGOCIACOES} clicavel></urbi-tabela>`}
  </urbi-hospedeiro>`;
}

export const telas = [
  { id: 'Clientes-funil', titulo: 'Clientes · Funil', grupo: 'Clientes', arquivo: 'clientes2.js',
    render: (ctx) => pagina({ titulo: 'Clientes', subtitulo: SUBTITULO, acoes: ACOES_CLIENTES(), corpo: abas(ABAS_CLIENTES, 'Funil', funil()) }) },
  { id: 'Clientes-negociacoes', titulo: 'Clientes · Negociações', grupo: 'Clientes', arquivo: 'clientes2.js',
    render: (ctx) => pagina({ titulo: 'Clientes', subtitulo: SUBTITULO, acoes: ACOES_CLIENTES(), corpo: abas(ABAS_CLIENTES, 'Negociações', negociacoes()) }) },
];
