import { LitElement, html, nothing } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import { keyed } from 'lit/directives/keyed.js';
import type { UrbiVersoAPI } from '@urbiverso/sdk';
import { ABAS_IMOVEIS, APELIDOS_IMOVEIS } from '../../comum/imoveis';
import { reaisCurto } from '../../comum/estudio';
import {
  abaDaUrl,
  abaNaUrl,
  chamarApi,
  contaDeTrabalho,
  filtros,
  filtrosDaUrl,
  filtrosNaUrl,
  gesto,
  itemDaUrl,
  itemNaUrl,
  opcoes,
  pedidoDeCriar,
  ROTULO_TIPO_IMOVEL,
  type ImovelCartao,
  type OpcoesAba,
} from '../apoio.js';
import { estadoDaFalha, estadoTela } from '../estados.js';
import { informarFrase, soltarFrase, type Cabecalho } from '../cabecalho.js';
import { celular, moldura, telaInteira } from '../moldura.js';
import { irParaComQuery } from '../criar.js';
import { contextoEmpreendimento } from './empreendimentos.js';
import './empreendimentos.js';
import { EVENTO_EMPREENDIMENTO_MUDOU } from './ficha-empreendimento.js';
import { areaEmTexto, fichaAberta, lerEstadoPagina, secaoDaUrl, seloSituacao, type EstadoPagina } from './ficha-imovel.js';
import './ficha-empreendimento.js';
import { registrarLista, soltarLista } from '../atalhos.js';
import { avisoCongelado, recursosOuDesligado } from '../recursos.js';

declare const urbiVerso: UrbiVersoAPI;


// Imóveis (rodada 5, roteiro §§ 4.1 e 4.2). Sem item, a Carteira: uma fileira de filtros e a tabela na largura toda
// (no celular, lista de duas linhas). O item escolhido fica em `?item=` (spec 11.0.2) e abre a ficha como página:
// as abas à esquerda e a lateral à direita, ambas de `pc-tela-ficha-imovel`. `/imoveis/:id` abre a mesma ficha.
// Empreendimentos (congelados, #287) seguem na aba deles, em `?aba=`: a lista à esquerda e a ficha à direita.
const ABAS = [...ABAS_IMOVEIS];
/** As abas que a tela mostra: com Empreendimentos congelada (#287), só a Carteira (e a barra de abas some). */
const abasVisiveis = () => (recursosOuDesligado().empreendimentos ? ABAS : ABAS.filter((a) => a.id !== 'empreendimentos'));
const OPCOES_ABA: OpcoesAba = { apelidos: APELIDOS_IMOVEIS, rota: '/imoveis' };

/** A aba do endereço que está na barra agora. */
export const abaImoveis = () => abaDaUrl(abasVisiveis().map((a) => a.id), OPCOES_ABA);

/** Os atalhos da carteira: uma situação de cada vez; "Todos" tira o filtro. */
export const SITUACOES_CARTEIRA = [
  { id: 'todos', rotulo: 'Todos', valor: '' },
  { id: 'ativo', rotulo: 'Publicados' },
  { id: 'rascunho', rotulo: 'Rascunhos' },
  { id: 'vendido', rotulo: 'Vendidos' },
];

/** Faixas de preço do botão Filtros, em centavos: do mínimo (inclusive) ao máximo (exclusive). */
export const FAIXAS_PRECO: Record<string, { rotulo: string; de: number; ate: number }> = {
  ate_500: { rotulo: 'Até R$ 500 mil', de: 1, ate: 500_000_00 },
  de_500_a_1000: { rotulo: 'De R$ 500 mil a R$ 1 milhão', de: 500_000_00, ate: 1_000_000_00 },
  de_1000_a_2000: { rotulo: 'De R$ 1 milhão a R$ 2 milhões', de: 1_000_000_00, ate: 2_000_000_00 },
  acima_2000: { rotulo: 'R$ 2 milhões ou mais', de: 2_000_000_00, ate: Infinity },
};

/** O tipo e a faixa de preço do endereço; valor desconhecido não filtra. */
function filtroDaTela(url: URLSearchParams) {
  const tipo = url.get('tipo') ?? '';
  const faixa = url.get('faixa') ?? '';
  return { tipo: Object.hasOwn(ROTULO_TIPO_IMOVEL, tipo) ? tipo : null, faixa: Object.hasOwn(FAIXAS_PRECO, faixa) ? FAIXAS_PRECO[faixa] : null };
}

/**
 * Tipo e faixa de preço filtram na tela, sobre o que a rota devolveu (`GET /imoveis` não filtra por eles). Imóvel sem
 * preço não entra em faixa nenhuma.
 */
export function filtrarNaTela<T extends { tipo: string; preco_c: number | null }>(lista: T[], url: URLSearchParams): T[] {
  const { tipo, faixa } = filtroDaTela(url);
  return lista.filter((i) => (!tipo || i.tipo === tipo) && (!faixa || (!!i.preco_c && i.preco_c >= faixa.de && i.preco_c < faixa.ate)));
}

/** O que vai à rota: a busca, a situação e quem vê. A aba, o tipo e a faixa de preço são da tela. */
function consultaDaUrl() {
  const url = filtrosDaUrl();
  const q = new URLSearchParams();
  for (const k of ['busca', 'situacao']) if (url.get(k)) q.set(k, url.get(k)!);
  const vis = url.get('visibilidade');
  if (vis === 'true' || vis === 'false') q.set('publicado_pagina', vis);
  return q;
}

// A última carteira lida (pela lista ou pela ficha aberta direto), com a conta e a consulta dela: J e K na ficha andam
// por ela (11.0.6) só enquanto a conta e os filtros do endereço são os mesmos.
type LinhaCarteira = { id: number; tipo: string; preco_c: number | null };
let lida: { conta: number | null; consulta: string; imoveis: LinhaCarteira[] } | null = null;
let leituraCarteira = 0;
function guardarCarteira(consulta: string, imoveis: LinhaCarteira[]) {
  // Resposta atrasada de outra busca: não troca a guardada nem derruba a leitura em voo da busca do endereço.
  if (consulta !== String(consultaDaUrl())) return;
  leituraCarteira++;
  lida = { conta: contaDeTrabalho(), consulta, imoveis };
}
const carteiraDoEndereco = () => (lida && lida.conta === contaDeTrabalho() && lida.consulta === String(consultaDaUrl()) ? lida.imoveis : []);
const CARTEIRA = {
  ids: () => filtrarNaTela(carteiraDoEndereco(), filtrosDaUrl()).map((i) => i.id),
  /** Lê a carteira do endereço se o imóvel aberto não está na que já veio; na falha, J e K só não andam. */
  async ler(id: number) {
    if (carteiraDoEndereco().some((i) => i.id === id)) return;
    const leitura = ++leituraCarteira;
    const consulta = String(consultaDaUrl());
    try {
      const r = await gesto().esperar(chamarApi(`/imoveis?${consulta}`));
      if (leitura === leituraCarteira) guardarCarteira(consulta, r.dados);
    } catch {
      /* conta trocada ou leitura falha: fica sem carteira */
    }
  },
};

/** Item escolhido: o do caminho (`/imoveis/7`) vale mais que o `?item=`. */
const escolhido = (param?: number) => param ?? (Number(itemDaUrl()) || null);

/**
 * Escolher na lista: na moldura de `/imoveis` só troca o `?item=` (sem recarregar a lista); vindo do
 * caminho com id (`/imoveis/7`), vai para `/imoveis?item=` — mesma tela, endereço da spec, com os filtros de antes.
 */
function escolher(id: number, aba: string, param: number | undefined, atualizar: () => void) {
  if (param) {
    const url = filtrosDaUrl();
    if (aba === 'empreendimentos') url.set('aba', aba);
    url.set('item', String(id));
    return irParaComQuery(`/imoveis?${url}`);
  }
  itemNaUrl(id);
  atualizar();
}

/** Trocar de aba tira o item da anterior; vindo de `/imoveis/7`, volta para `/imoveis` na aba escolhida. */
function trocarAba(id: string, param: number | undefined, atualizar: () => void) {
  if (!abasVisiveis().some((a) => a.id === id)) return;
  if (param) return irParaComQuery(id === 'carteira' ? '/imoveis' : '/imoveis?aba=empreendimentos');
  filtrosNaUrl(filtrosDaUrl(), {}, ['item']);
  abaNaUrl(id === 'carteira' ? '' : id, OPCOES_ABA);
  atualizar();
}

/**
 * O cabeçalho (cabecalho.ts): na carteira, a frase (publicados e rascunhos) vem da lista, que lê a contagem; com um
 * imóvel aberto, o título, a frase e as ações são os da ficha dele. `daRota`: a aba que o caminho com id manda.
 */
export function cabecalhoImoveis(daRota?: 'carteira' | 'empreendimentos'): Cabecalho {
  const aba = daRota === 'empreendimentos' && recursosOuDesligado().empreendimentos ? 'empreendimentos' : daRota === 'carteira' ? 'carteira' : abaImoveis();
  const item = aba === 'carteira' ? escolhido(Number(urbiVerso.subRota().match(/^\/imoveis\/(\d+)/)?.[1]) || undefined) : null;
  if (!item) return { titulo: 'Imóveis' };
  // Voltar devolve a carteira com os filtros em que ela estava.
  const url = filtrosDaUrl();
  for (const k of ['item', 'secao']) url.delete(k);
  const voltar = { texto: 'Imóveis', sub: `/imoveis${url.size ? `?${url}` : ''}` };
  return fichaAberta(item)?.cabecalho(voltar) ?? { titulo: 'Imóvel', voltar };
}

/**
 * A tela de Imóveis na moldura. `rota` vem do caminho: `/imoveis/:id` (imovel) ou
 * `/empreendimentos/:id` (empreendimento) abrem com o item já escolhido.
 */
export function renderImoveis(atualizar: () => void, rota: { imovel?: number; empreendimento?: number } = {}) {
  // `/empreendimentos/:id` com Empreendimentos congelada já foi redirecionado (`destinoCongelado`); aqui é só a defesa.
  const aba = rota.empreendimento && recursosOuDesligado().empreendimentos ? 'empreendimentos' : rota.imovel ? 'carteira' : abaImoveis();
  const param = aba === 'empreendimentos' ? rota.empreendimento : rota.imovel;
  const item = escolhido(param);
  const aoEscolher = (id: number) => escolher(id, aba, param, atualizar);
  if (aba === 'carteira' && item) {
    return moldura(
      {
        menu: '/imoveis',
        forma: 'principal-lateral',
        lista: keyed(item, html`<pc-tela-ficha-imovel .imovelId=${item} .secao=${secaoDaUrl()} .aoMudar=${atualizar} .aoEscolher=${aoEscolher} .carteira=${CARTEIRA}></pc-tela-ficha-imovel>`),
        centro: fichaAberta(item)?.lateral() ?? nothing,
        rotulos: { lista: 'Imóvel', centro: 'Situação e números' },
        painel: 'esquerda',
      },
      atualizar,
    );
  }
  const lista = html`<pc-lista-imoveis .aba=${aba} .selecionado=${item} .aoEscolher=${aoEscolher} .comEmpreendimentos=${recursosOuDesligado().empreendimentos} .estreita=${celular()}
    .aoTrocarAba=${(id: string) => trocarAba(id, param, atualizar)}></pc-lista-imoveis>`;
  if (aba === 'carteira') return telaInteira(lista);
  return moldura(
    {
      menu: '/imoveis',
      forma: 'principal-lateral',
      lista,
      centro: item
        ? keyed(`e${item}`, html`<pc-tela-ficha-empreendimento .empreendimentoId=${item}></pc-tela-ficha-empreendimento>`)
        : estadoTela('vazio', { icone: 'fa-solid fa-city', mensagem: 'Escolha um empreendimento na lista', submensagem: 'A ficha abre aqui, com os materiais e as unidades da carteira.' }),
      contexto: item ? contextoEmpreendimento() : nothing,
      rotulos: { lista: 'Empreendimentos', centro: 'Ficha', contexto: 'Contexto' },
      painel: item ? 'centro' : 'esquerda',
    },
    atualizar,
  );
}

interface Imovel extends ImovelCartao {
  qualidade: { nota: number; faltas: string[] };
}

// A carteira: a fileira de filtros e a tabela (no celular, a lista), com a barra de abas quando Empreendimentos está
// ligado. A busca, a situação e quem vê vão ao backend; tipo e faixa de preço filtram o que já veio.
@customElement('pc-lista-imoveis')
export class PcListaImoveis extends LitElement {
  @property({ attribute: false }) aba = 'carteira';
  /** Celular: a lista de duas linhas no lugar da tabela. */
  @property({ attribute: false }) estreita = false;
  @property({ attribute: false }) selecionado: number | null = null;
  @property({ attribute: false }) aoEscolher: (id: number) => void = () => {};
  @property({ attribute: false }) aoTrocarAba: (id: string) => void = () => {};
  /** Recursos congelados (#287): o interruptor chega depois da tela; a propriedade nova a redesenha com as abas certas. */
  @property({ attribute: false }) comEmpreendimentos = false;
  @state() private imoveis: Imovel[] = [];
  @state() private total = 0;
  /** Quantos publicados, rascunhos e vendidos, sem filtro nenhum; `null` enquanto não lida. */
  @state() private contagens: Record<string, number> | null = null;
  @state() private totalEmpreendimentos: number | null = null;
  @state() private carregando = true;
  @state() private falha: unknown = null;
  /** Chegou redirecionado de `/empreendimentos` (#287): o aviso de congelado aparece uma vez. */
  @state() private avisoEmpreendimentos = avisoCongelado() === 'empreendimentos';
  /** Se a Página está no ar: uma leitura por tela (a busca não a repete). */
  @state() private pagina: EstadoPagina = 'lendo';
  private geracao = 0;
  private geracaoTotal = 0;
  /** Sobe quando a ficha muda um empreendimento: a lista da aba é recriada e relê (ver `keyed`). */
  @state() private versaoEmpreendimentos = 0;
  // A ficha do empreendimento está na mesma tela: ela avisa por evento que salvou ou removeu, e a lista relê.
  private aoEmpreendimentoMudar = () => {
    this.versaoEmpreendimentos++;
    void this.carregar();
  };

  connectedCallback() {
    super.connectedCallback();
    void this.carregar();
    void lerEstadoPagina(gesto()).then((p) => void (this.pagina = p));
    window.addEventListener(EVENTO_EMPREENDIMENTO_MUDOU, this.aoEmpreendimentoMudar);
    // Endereço antigo do Criar (`?criar=imovel`): leva ao Novo imóvel.
    if (pedidoDeCriar('imovel')) this.novo();
    // J/K (11.0.6): próximo e anterior na carteira.
    registrarLista(this, {
      ids: () => (this.aba === 'carteira' ? this.visiveis().map((i) => i.id) : []),
      atual: () => this.selecionado,
      escolher: (id) => this.aoEscolher(id),
    });
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    soltarFrase(this);
    soltarLista(this);
    window.removeEventListener(EVENTO_EMPREENDIMENTO_MUDOU, this.aoEmpreendimentoMudar);
  }

  private visiveis() {
    return filtrarNaTela(this.imoveis, filtrosDaUrl());
  }

  private async carregar() {
    const geracao = ++this.geracao;
    this.carregando = true;
    this.falha = null;
    // A carga é da conta de agora: trocada no meio, a resposta (ou a falha) dela não vai para a tela.
    const g = gesto();
    // Empreendimentos congelados (#287): sem a aba, o total nem é pedido.
    if (recursosOuDesligado().empreendimentos) void this.lerTotalEmpreendimentos();
    void this.lerContagens(g, geracao);
    const consulta = String(consultaDaUrl());
    try {
      const r = await g.esperar(chamarApi(`/imoveis?${consulta}`));
      if (geracao !== this.geracao) return;
      guardarCarteira(consulta, r.dados);
      this.imoveis = r.dados;
      this.total = r.total;
    } catch (e) {
      if (g.encerrado(e)) return;
      if (geracao === this.geracao) this.falha = e;
    } finally {
      if (geracao === this.geracao) this.carregando = false;
    }
  }

  /** A frase do cabeçalho: um total por situação, sem filtro. Falha deixa o cabeçalho sem frase. */
  private async lerContagens(g: ReturnType<typeof gesto>, geracao: number) {
    try {
      const total = async (situacao: string) => Number((await g.esperar(chamarApi(`/imoveis?por_pagina=1&situacao=${situacao}`))).total ?? 0);
      const [ativo, rascunho, vendido] = await Promise.all([total('ativo'), total('rascunho'), total('vendido')]);
      if (geracao === this.geracao) this.contagens = { ativo, rascunho, vendido };
    } catch (e) {
      if (g.encerrado(e)) return;
      if (geracao === this.geracao) this.contagens = null;
    }
  }

  /** O total da aba Empreendimentos (o rótulo da aba); falha deixa o rótulo sem número. */
  private async lerTotalEmpreendimentos() {
    const geracao = ++this.geracaoTotal;
    const g = gesto();
    try {
      const x = await g.esperar(chamarApi('/empreendimentos'));
      if (geracao === this.geracaoTotal) this.totalEmpreendimentos = x.total ?? x.dados?.length ?? 0;
    } catch (e) {
      if (g.encerrado(e)) return;
      if (geracao === this.geracaoTotal) this.totalEmpreendimentos = null;
    }
  }

  // Entrada direta com o interruptor ainda não lido: a lista carregou como desligado. Quando ele chega
  // ligado, só o total da aba falta; a carteira já está certa.
  protected updated(mudou: Map<string, unknown>) {
    if (mudou.has('comEmpreendimentos') && mudou.get('comEmpreendimentos') === false && this.comEmpreendimentos) void this.lerTotalEmpreendimentos();
    // "3 publicados. 1 rascunho." no cabeçalho, só na carteira; sem a contagem, nada.
    const c = this.aba === 'carteira' ? this.contagens : null;
    const n = (q: number, um: string, varios: string) => `${q} ${q === 1 ? um : varios}.`;
    if (c) informarFrase(this, [n(c.ativo, 'publicado', 'publicados'), n(c.rascunho, 'rascunho', 'rascunhos'), c.vendido ? n(c.vendido, 'vendido', 'vendidos') : ''].filter(Boolean).join(' '));
    else soltarFrase(this);
  }

  /** A URL já foi gravada. Tipo e faixa de preço só redesenham: a rota não filtra por eles. */
  private filtrar(mudancas: Record<string, string>) {
    if (Object.keys(mudancas).some((k) => k !== 'tipo' && k !== 'faixa')) return void this.carregar();
    this.requestUpdate();
  }

  /** Novo imóvel (I6): tela própria, `/imoveis/novo`. */
  private novo() {
    urbiVerso.navegarSub('/imoveis/novo');
  }

  private nome(i: Imovel) {
    return i.titulo ?? ROTULO_TIPO_IMOVEL[i.tipo] ?? i.tipo;
  }

  private capa(i: Imovel) {
    return html`<urbi-avatar nome=${i.codigo} foto=${i.capa_url ?? ''} icone=${i.capa_url ? '' : 'fa-solid fa-house'} tamanho="44"></urbi-avatar>`;
  }

  private preco = (i: Imovel) => (i.preco_c ? reaisCurto(i.preco_c)! : 'Sob consulta');

  /** Celular: duas linhas (nome; "preço · situação"). */
  private item(i: Imovel) {
    return html`<urbi-linha alinhar="centro" title=${i.codigo}>
      ${this.capa(i)}
      <urbi-stack expandir>
        <urbi-prosa truncar>${this.nome(i)}</urbi-prosa>
        <urbi-prosa papel="secundario" truncar>${[this.preco(i), seloSituacao(i, this.pagina).rotulo.toLowerCase()].filter(Boolean).join(' · ')}</urbi-prosa>
      </urbi-stack>
    </urbi-linha>`;
  }

  /** Contatos, visitas e propostas numa frase, com a taxa em fração; no rascunho, o que falta para ele aparecer. */
  private interessados(i: Imovel) {
    if (i.situacao === 'rascunho') {
      const faltas = (i.qualidade?.faltas ?? []).map((f) => f.toLowerCase());
      return html`<urbi-stack>
        <urbi-prosa>Ainda não aparece na sua Página</urbi-prosa>
        ${faltas.length ? html`<urbi-prosa papel="dica">${`Falta: ${faltas.join(', ')}.`}</urbi-prosa>` : nothing}
      </urbi-stack>`;
    }
    const n = i.numeros_90d;
    if (!n) return '—';
    const parte = (q: number, um: string, varios: string) => `${q} ${q === 1 ? um : varios}`;
    return html`<urbi-stack>
      <urbi-prosa>${[parte(n.contatos, 'contato', 'contatos'), parte(n.visitas, 'visita', 'visitas'), parte(n.propostas, 'proposta', 'propostas')].join(' · ')}</urbi-prosa>
      <urbi-prosa papel="dica">${n.taxa_contato.texto}</urbi-prosa>
    </urbi-stack>`;
  }

  /** As cinco colunas do computador. Os números são os que `GET /imoveis` devolve (90 dias); sem eles, traço. */
  private colunas() {
    return [
      {
        id: 'imovel',
        label: 'Imóvel',
        render: (i: Imovel) => html`<urbi-linha alinhar="centro">
          ${this.capa(i)}
          <urbi-stack expandir>
            <urbi-prosa>${this.nome(i)}</urbi-prosa>
            <urbi-prosa papel="secundario">${[areaEmTexto(i), i.bairro || i.cidade, i.codigo].filter(Boolean).join(' · ')}</urbi-prosa>
          </urbi-stack>
        </urbi-linha>`,
      },
      {
        id: 'situacao',
        label: 'Situação',
        render: (i: Imovel) => html`<urbi-linha alinhar="centro">
          ${seloSituacao(i, this.pagina).selo}
          <urbi-prosa papel="dica" title="Qualidade do anúncio">${i.qualidade.nota}&nbsp;de&nbsp;100</urbi-prosa>
        </urbi-linha>`,
      },
      { id: 'preco', label: 'Preço', alinhamento: 'direita', valor: this.preco },
      { id: 'visitas_ficha', label: 'Visitas à ficha · 90 dias', alinhamento: 'direita', valor: (i: Imovel) => (i.numeros_90d ? String(i.numeros_90d.visitas_ficha) : '—') },
      { id: 'interessados', label: 'Interessados', render: (i: Imovel) => this.interessados(i) },
    ];
  }

  private carteira() {
    if (this.falha && !this.imoveis.length) return estadoDaFalha(this.falha, () => this.carregar());
    if (this.carregando && !this.imoveis.length) return estadoTela('carregando', { mensagem: 'Carregando os imóveis…' });
    if (!this.imoveis.length) {
      if (String(consultaDaUrl())) return estadoTela('vazio', { icone: 'fa-solid fa-magnifying-glass', mensagem: 'Nenhum imóvel com estes filtros', submensagem: 'Mude a busca ou a situação.' });
      return estadoTela('vazio', {
        icone: 'fa-solid fa-house',
        mensagem: 'Cadastre o primeiro imóvel',
        submensagem: 'Leva poucos minutos: tipo, cidade e as fotos. Com ele você monta a página e as peças do Estúdio.',
        exemplo: ['Apto 2 quartos · R$ 450.000'],
        acoes: [{ rotulo: 'Novo imóvel (com fotos)', icone: 'fa-solid fa-plus', aoEscolher: () => this.novo() }],
      });
    }
    const visiveis = this.visiveis();
    const { tipo, faixa } = filtroDaTela(filtrosDaUrl());
    const faltam = this.total > this.imoveis.length;
    const lista = !visiveis.length
      ? estadoTela('vazio', { icone: 'fa-solid fa-magnifying-glass', mensagem: 'Nenhum imóvel com este tipo e preço', submensagem: 'Mude o tipo ou a faixa de preço em Filtros.' })
      : this.estreita
        ? html`<urbi-lista separador clicavel .itens=${visiveis} .render_item=${(i: Imovel) => this.item(i)}
            @urbi:lista-click=${(e: CustomEvent) => this.aoEscolher((e.detail.item as Imovel).id)}></urbi-lista>`
        : html`<urbi-tabela clicavel responsivo="multiline" .colunas=${this.colunas()} .linhas=${visiveis}
            @urbi:tabela-click=${(e: CustomEvent) => this.aoEscolher((e.detail.linha as Imovel).id)}></urbi-tabela>`;
    // A rota devolve uma página: com mais imóveis do que ela, o corretor precisa saber sobre o que o filtro valeu.
    return html`${this.falha ? estadoTela('erro', { mensagem: 'Não foi possível atualizar a lista.', aoTentar: () => void this.carregar() }) : nothing}
      ${lista}
      ${!this.estreita && visiveis.some((i) => i.numeros_90d)
        ? html`<urbi-prosa papel="dica">Números dos últimos 90 dias. O percentual é contatos sobre visitas à ficha.</urbi-prosa>`
        : nothing}
      ${faltam
        ? html`<urbi-prosa papel="dica">${tipo || faixa
            ? `Tipo e faixa de preço valem para os ${this.imoveis.length} imóveis carregados, de ${this.total}. Refine a busca ou a situação para alcançar os demais.`
            : `Mostrando ${this.imoveis.length} de ${this.total}. Refine a busca para achar os demais.`}</urbi-prosa>`
        : nothing}`;
  }

  /** A fileira de filtros e a carteira (o conteúdo da aba Carteira, ou a tela inteira sem abas). */
  private filtrosECarteira() {
    return html`<urbi-stack>
      ${filtros({
        busca: { dica: 'Buscar por nome, bairro ou código' },
        chave: 'situacao',
        opcoes: SITUACOES_CARTEIRA,
        mais: {
          campos: [
            { nome: 'visibilidade', tipo: 'selecao', rotulo: 'Quem vê', placeholder: 'Todos os imóveis', opcoes: [{ valor: 'true', rotulo: 'Na sua Página' }, { valor: 'false', rotulo: 'Só você' }] },
            { nome: 'tipo', tipo: 'selecao', rotulo: 'Tipo', placeholder: 'Todos', opcoes: opcoes(ROTULO_TIPO_IMOVEL) },
            { nome: 'faixa', tipo: 'selecao', rotulo: 'Faixa de preço', placeholder: 'Todas', opcoes: Object.entries(FAIXAS_PRECO).map(([valor, f]) => ({ valor, rotulo: f.rotulo })) },
          ],
        },
        aoMudar: (mudancas) => this.filtrar(mudancas),
      })}
      ${this.carteira()}
    </urbi-stack>`;
  }

  render() {
    const abas = abasVisiveis().map((a) => ({
      ...a,
      label: `${a.label}${a.id === 'carteira' ? (this.carregando && !this.imoveis.length ? '' : ` (${this.total})`) : this.totalEmpreendimentos === null ? '' : ` (${this.totalEmpreendimentos})`}`,
    }));
    return html`<urbi-stack>
      ${this.avisoEmpreendimentos
        ? html`<urbi-banner variante="info" fechavel @urbi:banner-fechar=${() => (this.avisoEmpreendimentos = false)}>Empreendimentos estão congelados. A carteira continua com todos os imóveis, e os empreendimentos já cadastrados não foram apagados.</urbi-banner>`
        : nothing}
      ${abas.length > 1
        ? html`<urbi-abas .abas=${abas} ativa=${this.aba} @urbi:aba-selecionar=${(e: CustomEvent) => e.detail?.id !== this.aba && this.aoTrocarAba(e.detail?.id)}>
          <urbi-hospedeiro slot=${this.aba}>
            ${this.aba === 'empreendimentos'
              ? keyed(this.versaoEmpreendimentos, html`<pc-lista-empreendimentos .selecionado=${this.selecionado} .aoEscolher=${this.aoEscolher}></pc-lista-empreendimentos>`)
              : this.filtrosECarteira()}
          </urbi-hospedeiro>
        </urbi-abas>`
        : this.filtrosECarteira()}
    </urbi-stack>`;
  }
}
