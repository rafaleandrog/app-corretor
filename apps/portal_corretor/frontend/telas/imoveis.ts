import { LitElement, html, nothing } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import { keyed } from 'lit/directives/keyed.js';
import type { UrbiVersoAPI } from '@urbiverso/sdk';
import { ABAS_IMOVEIS, APELIDOS_IMOVEIS } from '../../comum/imoveis';
import { reaisCurto } from '../../comum/estudio';
import {
  abaDaUrl,
  abaNaUrl,
  avisoCreci,
  chamarApi,
  chip,
  corQualidade,
  enviar,
  filtrosDaUrl,
  filtrosNaUrl,
  gesto,
  itemDaUrl,
  itemNaUrl,
  mensagemDeErro,
  pedidoDeCriar,
  ROTULO_TIPO_IMOVEL,
  SITUACAO_IMOVEL,
  type ImovelCartao,
  type OpcoesAba,
} from '../apoio.js';
import { estadoDaFalha, estadoTela } from '../estados.js';
import { informarFrase, soltarFrase, type Cabecalho } from '../cabecalho.js';
import { moldura, telaInteira } from '../moldura.js';
import { irParaComQuery } from '../criar.js';
import { contextoEmpreendimento } from './empreendimentos.js';
import './empreendimentos.js';
import { EVENTO_EMPREENDIMENTO_MUDOU } from './ficha-empreendimento.js';
import { EVENTO_IMOVEL_MUDOU, EVENTO_RESOLVER_FALTA } from './ficha-imovel.js';
import './ficha-empreendimento.js';
import { registrarLista, soltarLista } from '../atalhos.js';
import './mandato.js';
import { avisoCongelado, recursosOuDesligado } from '../recursos.js';

declare const urbiVerso: UrbiVersoAPI;

type Linha = Record<string, any>;

// Imóveis no Padrão B (spec 11.1 P06, D-84): moldura com a lista à esquerda (abas Carteira e
// Empreendimentos, busca e chips), a ficha no centro e o contexto à direita. O item escolhido fica em
// `?item=` (spec 11.0.2); `/imoveis/:id` e `/empreendimentos/:id` abrem a mesma moldura com ele.
// A aba fica em `?aba=` (Carteira é a ausência dela) e `/empreendimentos` é apelido da aba.
const ABAS = [...ABAS_IMOVEIS];
/** As abas que a tela mostra: com Empreendimentos congelada (#287), só a Carteira (e a barra de abas some). */
const abasVisiveis = () => (recursosOuDesligado().empreendimentos ? ABAS : ABAS.filter((a) => a.id !== 'empreendimentos'));
const OPCOES_ABA: OpcoesAba = { apelidos: APELIDOS_IMOVEIS, rota: '/imoveis' };

/** A aba do endereço que está na barra agora. */
export const abaImoveis = () => abaDaUrl(abasVisiveis().map((a) => a.id), OPCOES_ABA);

/** Chips da carteira (P06): uma situação de cada vez; "Todos" tira o filtro. */
export const CHIPS_SITUACAO = [
  { valor: '', rotulo: 'Todos' },
  { valor: 'ativo', rotulo: 'Publicados' },
  { valor: 'rascunho', rotulo: 'Rascunhos' },
  { valor: 'vendido', rotulo: 'Vendidos' },
] as const;

/** Visibilidade (P06): "Todas" primeiro (D-122), depois quem está na página e quem não está. */
export const CHIPS_VISIBILIDADE = [
  { valor: '', rotulo: 'Todas' },
  { valor: 'true', rotulo: 'Públicos' },
  { valor: 'false', rotulo: 'Privados' },
] as const;

/** Item escolhido: o do caminho (`/imoveis/7`) vale mais que o `?item=`. */
const escolhido = (param?: number) => param ?? (Number(itemDaUrl()) || null);

/**
 * Escolher na lista: na moldura de `/imoveis` só troca o `?item=` (sem recarregar a lista); vindo do
 * caminho com id (`/imoveis/7`), vai para `/imoveis?item=` — mesma tela, endereço da spec.
 */
function escolher(id: number, aba: string, param: number | undefined, atualizar: () => void) {
  if (param) return irParaComQuery(`/imoveis?${aba === 'empreendimentos' ? 'aba=empreendimentos&' : ''}item=${id}`);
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
 * O cabeçalho (cabecalho.ts): Novo só na carteira. A frase (publicados e rascunhos) vem da lista, que lê a contagem.
 * `daRota`: a aba que o caminho com id manda, como em `renderImoveis`.
 */
export function cabecalhoImoveis(daRota?: 'carteira' | 'empreendimentos'): Cabecalho {
  const aba = daRota === 'empreendimentos' && recursosOuDesligado().empreendimentos ? 'empreendimentos' : daRota === 'carteira' ? 'carteira' : abaImoveis();
  return {
    titulo: 'Imóveis',
    acoes: aba === 'carteira' ? [{ rotulo: 'Novo', icone: 'fa-solid fa-plus', aoEscolher: () => urbiVerso.navegarSub('/imoveis/novo') }] : [],
  };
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
  const lista = html`<pc-lista-imoveis .aba=${aba} .selecionado=${item} .aoEscolher=${aoEscolher} .comEmpreendimentos=${recursosOuDesligado().empreendimentos}
    .aoTrocarAba=${(id: string) => trocarAba(id, param, atualizar)}></pc-lista-imoveis>`;
  if (aba === 'empreendimentos') {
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
  // Sem imóvel aberto, a Carteira é uma tabela na largura toda (D-140, como Clientes): miniatura, imóvel,
  // código, onde fica, preço, situação, se está na página e a qualidade; clicar na linha abre a ficha nas colunas.
  if (!item) {
    return telaInteira(html`<urbi-stack>
      <pc-lista-imoveis tabela .aba=${aba} .selecionado=${null} .aoEscolher=${aoEscolher} .comEmpreendimentos=${recursosOuDesligado().empreendimentos}
        .aoTrocarAba=${(id: string) => trocarAba(id, param, atualizar)}></pc-lista-imoveis>
      <pc-imoveis-centro-vazio so-sem-imoveis .aoNovo=${() => urbiVerso.navegarSub('/imoveis/novo')}></pc-imoveis-centro-vazio>
    </urbi-stack>`);
  }
  return moldura(
    {
      menu: '/imoveis',
      forma: 'principal-lateral',
      lista,
      centro: item
        ? keyed(`i${item}`, html`<pc-tela-ficha-imovel .imovelId=${item}></pc-tela-ficha-imovel>`)
        : html`<pc-imoveis-centro-vazio .aoNovo=${() => urbiVerso.navegarSub('/imoveis/novo')}></pc-imoveis-centro-vazio>`,
      contexto: item ? keyed(`c${item}`, html`<pc-contexto-imovel .imovelId=${item}></pc-contexto-imovel>`) : nothing,
      rotulos: { lista: 'Carteira', centro: 'Ficha', contexto: 'Contexto' },
      painel: item ? 'centro' : 'esquerda',
    },
    atualizar,
  );
}

/**
 * Centro da Carteira sem imóvel aberto (#283). Conta sem nenhum imóvel: o vazio que ensina, com o exemplo
 * marcado e a ação que abre o Novo imóvel; conta com imóveis: o convite de sempre. Só lê (`/imoveis`, o
 * `total` vem sem filtro); o exemplo nunca é gravado. A lista da esquerda mostra só a frase curta.
 */
@customElement('pc-imoveis-centro-vazio')
export class PcImoveisCentroVazio extends LitElement {
  @property({ attribute: false }) aoNovo: () => void = () => {};
  /** Embaixo da tabela (D-140): só aparece em conta sem nenhum imóvel. */
  @property({ type: Boolean, attribute: 'so-sem-imoveis' }) soSemImoveis = false;
  @state() private total: number | null = null;
  private readonly vida = gesto();
  /** Sem shadow DOM: o vazio fica no DOM da moldura, como o de antes (o centro é a mesma área). */
  createRenderRoot() {
    return this;
  }
  connectedCallback() {
    super.connectedCallback();
    void this.ler();
  }
  private async ler() {
    try {
      const r = await this.vida.esperar(chamarApi('/imoveis'));
      if (this.vida.vivo()) this.total = Number(r.total ?? r.dados?.length ?? 0);
    } catch {
      // Sem a contagem, vale o convite de sempre.
      if (this.vida.vivo()) this.total = 1;
    }
  }
  render() {
    if (this.soSemImoveis && this.total !== 0) return nothing;
    if (this.total === null) return estadoTela('carregando');
    if (this.total > 0) {
      return estadoTela('vazio', { icone: 'fa-solid fa-house', mensagem: 'Escolha um imóvel na lista', submensagem: 'A ficha abre aqui: fotos, dados, descrição e autorização.' });
    }
    return estadoTela('vazio', {
      icone: 'fa-solid fa-house',
      mensagem: 'Cadastre o primeiro imóvel',
      submensagem: 'Leva poucos minutos: tipo, cidade e as fotos. Com ele você monta a página e as peças do Estúdio.',
      exemplo: ['Apto 2 quartos · R$ 450.000'],
      acoes: [{ rotulo: 'Novo imóvel (com fotos)', icone: 'fa-solid fa-plus', aoEscolher: () => this.aoNovo() }],
    });
  }
}

interface Imovel extends ImovelCartao {
  qualidade: { nota: number; faltas: string[] };
}

// Coluna da esquerda: título e [Novo], abas com o total de cada uma, busca, chips de situação e a
// lista com miniatura (capa pelo `urbi-avatar`: exceção nomeada D-65 até o pedido ao shell 7). A busca
// e a situação vão na URL; o item escolhido aparece marcado.
@customElement('pc-lista-imoveis')
export class PcListaImoveis extends LitElement {
  @property({ attribute: false }) aba = 'carteira';
  /** Tabela na largura toda (Carteira sem imóvel aberto, D-140); sem ela, a lista estreita da coluna esquerda. */
  @property({ type: Boolean }) tabela = false;
  @property({ attribute: false }) selecionado: number | null = null;
  @property({ attribute: false }) aoEscolher: (id: number) => void = () => {};
  @property({ attribute: false }) aoTrocarAba: (id: string) => void = () => {};
  /** Recursos congelados (#287): o interruptor chega depois da tela; a propriedade nova a redesenha com as abas certas. */
  @property({ attribute: false }) comEmpreendimentos = false;
  @state() private imoveis: Imovel[] = [];
  @state() private total = 0;
  /** Contagem de cada filtro (Todos, Publicados, Rascunhos, Vendidos), sem busca; `null` enquanto não lida. */
  @state() private contagens: Record<string, number> | null = null;
  @state() private totalEmpreendimentos: number | null = null;
  @state() private carregando = true;
  @state() private falha: unknown = null;
  /** Chegou redirecionado de `/empreendimentos` (#287): o aviso de congelado aparece uma vez. */
  @state() private avisoEmpreendimentos = avisoCongelado() === 'empreendimentos';
  private filtros = filtrosDaUrl();
  private geracao = 0;
  private geracaoTotal = 0;
  /** Sobe quando a ficha muda um empreendimento: a lista da aba é recriada e relê (ver `keyed`). */
  @state() private versaoEmpreendimentos = 0;
  // A ficha está na mesma tela e este elemento é reaproveitado: ela avisa por evento que salvou ou
  // removeu, e a lista relê para refletir nota, capa, situação ou o item que saiu.
  private aoImovelMudar = () => void this.carregar();
  private aoEmpreendimentoMudar = () => {
    this.versaoEmpreendimentos++;
    void this.carregar();
  };

  connectedCallback() {
    super.connectedCallback();
    void this.carregar();
    window.addEventListener(EVENTO_IMOVEL_MUDOU, this.aoImovelMudar);
    window.addEventListener(EVENTO_EMPREENDIMENTO_MUDOU, this.aoEmpreendimentoMudar);
    // Endereço antigo do Criar (`?criar=imovel`): leva ao Novo imóvel.
    if (pedidoDeCriar('imovel')) this.novo();
    // J/K (11.0.6): próximo e anterior na carteira.
    registrarLista(this, {
      ids: () => (this.aba === 'carteira' ? this.imoveis.map((i) => i.id) : []),
      atual: () => this.selecionado,
      escolher: (id) => this.aoEscolher(id),
    });
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    soltarFrase(this);
    soltarLista(this);
    window.removeEventListener(EVENTO_IMOVEL_MUDOU, this.aoImovelMudar);
    window.removeEventListener(EVENTO_EMPREENDIMENTO_MUDOU, this.aoEmpreendimentoMudar);
  }

  /** Só a busca e a situação vão ao backend: a aba é da tela. */
  private consulta() {
    const q = new URLSearchParams();
    for (const k of ['busca', 'situacao']) if (this.filtros.get(k)) q.set(k, this.filtros.get(k)!);
    const vis = this.filtros.get('visibilidade');
    if (vis === 'true' || vis === 'false') q.set('publicado_pagina', vis);
    return q;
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
    try {
      const r = await g.esperar(chamarApi(`/imoveis?${this.consulta()}`));
      if (geracao !== this.geracao) return;
      this.imoveis = r.dados;
      this.total = r.total;
    } catch (e) {
      if (g.encerrado(e)) return;
      if (geracao === this.geracao) this.falha = e;
    } finally {
      if (geracao === this.geracao) this.carregando = false;
    }
  }

  /** O número de cada filtro (chips e subtítulo): um total por situação, sem busca. Falha deixa os chips sem número. */
  private async lerContagens(g: ReturnType<typeof gesto>, geracao: number) {
    try {
      const total = async (situacao: string) => Number((await g.esperar(chamarApi(`/imoveis?por_pagina=1${situacao ? `&situacao=${situacao}` : ''}`))).total ?? 0);
      const [todos, ativo, rascunho, vendido] = await Promise.all([total(''), total('ativo'), total('rascunho'), total('vendido')]);
      if (geracao === this.geracao) this.contagens = { todos, ativo, rascunho, vendido };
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
    // "17 publicados · 3 rascunhos" no cabeçalho, só na carteira; sem a contagem, nada.
    const c = this.aba === 'carteira' ? this.contagens : null;
    if (c) informarFrase(this, `${c.ativo} ${c.ativo === 1 ? 'publicado' : 'publicados'} · ${c.rascunho} ${c.rascunho === 1 ? 'rascunho' : 'rascunhos'}`);
    else soltarFrase(this);
  }

  private filtrar(mudancas: Record<string, string>) {
    this.filtros = filtrosDaUrl();
    filtrosNaUrl(this.filtros, mudancas);
    this.filtros = filtrosDaUrl();
    void this.carregar();
  }

  /** Novo imóvel (I6): tela própria, `/imoveis/novo`. */
  private novo() {
    urbiVerso.navegarSub('/imoveis/novo');
  }

  private item(i: Imovel) {
    const s = SITUACAO_IMOVEL[i.situacao] ?? { rotulo: i.situacao, cor: 'padrao' };
    // Título curto na primeira linha; bairro (ou cidade) e preço embaixo, como a referência P06. O código
    // fica no `title`. Tudo `truncar`: nada rola para o lado na coluna de 360 (#180). O `expandir` do stack
    // é o que deixa a prosa truncar ao lado do avatar (`flex: 1; min-width: 0` da `urbi-linha`): sem ele,
    // o título longo passava 10 px da coluna, sem "…", e a lista rolava para o lado (medido em 0.1.51).
    const local = i.bairro || i.cidade || '';
    return html`<urbi-linha title=${i.codigo}>
      <urbi-avatar nome=${i.codigo} foto=${i.capa_url ?? ''} icone=${i.capa_url ? '' : 'fa-solid fa-image'} tamanho="48"></urbi-avatar>
      <urbi-stack expandir>
        <urbi-prosa truncar>${i.titulo ?? ROTULO_TIPO_IMOVEL[i.tipo] ?? i.tipo}</urbi-prosa>
        <urbi-prosa papel="dica" truncar>${[local, i.preco_c ? reaisCurto(i.preco_c) : 'Sob consulta'].filter(Boolean).join(' · ')}</urbi-prosa>
        <urbi-linha quebrar>
          <urbi-badge cor=${s.cor}>${s.rotulo}</urbi-badge>
          <urbi-badge cor=${corQualidade(i.qualidade.nota)} title="Qualidade do anúncio">${i.qualidade.nota}</urbi-badge>
        </urbi-linha>
      </urbi-stack>
    </urbi-linha>`;
  }

  /** O que ainda falta num rascunho, na ordem da nota ("Falta: preço"), e o aviso de que ele não aparece na Página. */
  private faltaDoRascunho(i: Imovel) {
    if (i.situacao !== 'rascunho') return null;
    const faltas = (i.qualidade?.faltas ?? []).map((f) => f.toLowerCase());
    return `${faltas.length ? `Falta: ${faltas.join(', ')}. ` : ''}Ainda não aparece na sua Página.`;
  }

  /** Só com a rota dos números (B4) a lista ganha as quatro colunas; sem ela, nada de zero inventado. */
  private temNumeros() {
    return this.imoveis.some((i) => (i as Linha).numeros_90d);
  }

  /** Colunas da tabela: o imóvel, a situação, o preço e, com a rota do B4, os números dos últimos 90 dias. */
  private colunas() {
    const n = (i: Imovel) => (i as Linha).numeros_90d as NonNullable<ImovelCartao['numeros_90d']> | null | undefined;
    const numeros = this.temNumeros()
      ? [
          { id: 'visitas_ficha', label: 'Visitas à ficha', valor: (i: Imovel) => (n(i) ? String(n(i)!.visitas_ficha) : '—') },
          {
            id: 'contatos',
            label: 'Contatos',
            render: (i: Imovel) =>
              n(i)
                ? html`<urbi-stack><urbi-prosa>${n(i)!.contatos}</urbi-prosa><urbi-prosa papel="dica">${n(i)!.taxa_contato.texto}</urbi-prosa></urbi-stack>`
                : '—',
          },
          { id: 'visitas', label: 'Visitas', valor: (i: Imovel) => (n(i) ? String(n(i)!.visitas) : '—') },
          { id: 'propostas', label: 'Propostas', valor: (i: Imovel) => (n(i) ? String(n(i)!.propostas) : '—') },
        ]
      : [];
    return [
      { id: 'capa', label: 'Foto', render: (i: Imovel) => html`<urbi-avatar nome=${i.codigo} foto=${i.capa_url ?? ''} icone=${i.capa_url ? '' : 'fa-solid fa-image'} tamanho="40"></urbi-avatar>` },
      {
        id: 'titulo',
        label: 'Imóvel',
        render: (i: Imovel) => {
          const falta = this.faltaDoRascunho(i);
          return html`<urbi-stack>
            <urbi-prosa>${i.titulo ?? ROTULO_TIPO_IMOVEL[i.tipo] ?? i.tipo}</urbi-prosa>
            <urbi-prosa papel="dica">${[i.codigo, i.bairro || i.cidade].filter(Boolean).join(' · ')}</urbi-prosa>
            ${falta ? html`<urbi-prosa papel="dica">${falta}</urbi-prosa>` : nothing}
          </urbi-stack>`;
        },
      },
      {
        id: 'situacao',
        label: 'Situação',
        render: (i: Imovel) => {
          const s = SITUACAO_IMOVEL[i.situacao] ?? { rotulo: i.situacao, cor: 'padrao' };
          return html`<urbi-badge cor=${s.cor}>${s.rotulo}</urbi-badge>`;
        },
      },
      { id: 'preco', label: 'Preço', valor: (i: Imovel) => (i.preco_c ? reaisCurto(i.preco_c) : 'Sob consulta') },
      ...numeros,
    ];
  }

  private carteira() {
    if (this.falha && !this.imoveis.length) return estadoDaFalha(this.falha, () => this.carregar());
    if (this.carregando && !this.imoveis.length) return estadoTela('carregando');
    if (!this.imoveis.length) {
      return this.consulta().toString()
        ? estadoTela('vazio', { icone: 'fa-solid fa-magnifying-glass', mensagem: 'Nenhum imóvel com estes filtros', submensagem: 'Mude a busca ou a situação.' })
        : html`<urbi-prosa papel="dica">Nenhum imóvel ainda.</urbi-prosa>`;
    }
    const lista = this.tabela
      ? html`<urbi-tabela clicavel responsivo="multiline" .colunas=${this.colunas()} .linhas=${this.imoveis}
          @urbi:tabela-click=${(e: CustomEvent) => this.aoEscolher((e.detail.linha as Imovel).id)}></urbi-tabela>`
      : html`<urbi-lista separador clicavel .itens=${this.imoveis} .itemAtivo=${(i: Imovel) => i.id === this.selecionado}
        .render_item=${(i: Imovel) => this.item(i)}
        @urbi:lista-click=${(e: CustomEvent) => this.aoEscolher((e.detail.item as Imovel).id)}></urbi-lista>`;
    return html`${lista}
      ${this.tabela && this.temNumeros() ? html`<urbi-prosa papel="dica">Números dos últimos 90 dias. O percentual é contatos sobre visitas à ficha.</urbi-prosa>` : nothing}
      ${this.total > this.imoveis.length
        ? html`<urbi-prosa papel="dica">Mostrando ${this.imoveis.length} de ${this.total}. Refine a busca para achar os demais.</urbi-prosa>`
        : nothing}`;
  }

  /** Busca, chips e a carteira (o conteúdo da aba Carteira, ou a coluna inteira sem abas). */
  private filtrosECarteira() {
    const situacao = this.filtros.get('situacao') ?? '';
    const visibilidade = this.filtros.get('visibilidade') ?? '';
    return html`<urbi-stack>
      <urbi-input label="Buscar imóvel" icone="fa-solid fa-magnifying-glass" placeholder="Código, título, bairro ou cidade"
        valor=${this.filtros.get('busca') ?? ''} @urbi:input-change=${(e: CustomEvent) => this.filtrar({ busca: e.detail.valor })}></urbi-input>
      <urbi-chips-atalho .opcoes=${CHIPS_SITUACAO.map((c) => ({ id: c.valor || 'todas', rotulo: this.contagens ? `${c.rotulo} · ${this.contagens[c.valor || 'todos']}` : c.rotulo }))} ativo=${situacao || 'todas'}
        @urbi:chip-atalho:click=${(e: CustomEvent) => this.filtrar({ situacao: e.detail.id === 'todas' ? '' : e.detail.id })}></urbi-chips-atalho>
      <urbi-chips-atalho .opcoes=${CHIPS_VISIBILIDADE.map((c) => ({ id: c.valor || 'todas', rotulo: c.rotulo }))} ativo=${visibilidade || 'todas'}
        @urbi:chip-atalho:click=${(e: CustomEvent) => this.filtrar({ visibilidade: e.detail.id === 'todas' ? '' : e.detail.id })}></urbi-chips-atalho>
      ${this.carteira()}
    </urbi-stack>`;
  }

  render() {
    const abas = abasVisiveis().map((a) => ({
      ...a,
      label: `${a.label}${a.id === 'carteira' ? (this.carregando && !this.imoveis.length ? '' : ` (${this.total})`) : this.totalEmpreendimentos === null ? '' : ` (${this.totalEmpreendimentos})`}`,
    }));
    // Cabeçalho comum da moldura (D-128): título, Novo e Assistente, botões de 34 px.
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

interface Contexto {
  qualidade: { nota: number; faltas: string[] };
  sem_creci: boolean;
  numeros: { visitas: number; enviados: number; cliques: number; negocios: number };
  anunciavel: boolean;
  combinam: { id: number; nome: string; temperatura: string | null; motivos: string[] }[];
}

// Coluna da direita do imóvel (P06): qualidade com nota e o que falta, os números dos últimos 30 dias
// e os clientes que combinam. A barra de qualidade é lacuna (spec 11.9): a nota vai em `urbi-badge`
// colorido (≥ 80 `sucesso`, 60–79 `alerta` âmbar, < 60 `erro` vermelho) com `urbi-bolinhas` de 0 a 10 — exceção nomeada.
@customElement('pc-contexto-imovel')
export class PcContextoImovel extends LitElement {
  @property({ type: Number }) imovelId = 0;
  @state() private dados: Contexto | null = null;
  @state() private falha: unknown = null;
  private geracao = 0;
  private aoMudar = (e: Event) => {
    const d = (e as CustomEvent).detail;
    // Imóvel removido não existe mais: não refaz a leitura de /contexto (daria "não encontrado").
    if (d?.id === this.imovelId && !d.removido) void this.carregar();
  };

  connectedCallback() {
    super.connectedCallback();
    void this.carregar();
    void this.lerMandato();
    window.addEventListener(EVENTO_IMOVEL_MUDOU, this.aoMudar);
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    window.removeEventListener(EVENTO_IMOVEL_MUDOU, this.aoMudar);
  }

  private async carregar() {
    const geracao = ++this.geracao;
    this.falha = null;
    const g = gesto();
    try {
      const r = await g.esperar(chamarApi(`/imoveis/${this.imovelId}/contexto`));
      if (geracao === this.geracao) this.dados = r;
    } catch (e) {
      if (g.encerrado(e)) return;
      if (geracao === this.geracao) this.falha = e;
    }
  }

  @state() private enviando: number | null = null;
  @state() private enviados = new Set<number>();
  /** A negociação em andamento deste imóvel e o mandato vigente dela (P06: o Mandato resumido). */
  @state() private negociacao: { id: number; conduzida_por: string; negociador_usuario_id: number | null; mandato: Record<string, any> | null } | null = null;
  @state() private recuoAberto = false;
  @state() private editandoMandato = false;

  /** Lê a negociação em andamento do imóvel e o mandato dela; sem negociação, o cartão não aparece. */
  private async lerMandato() {
    const g = gesto();
    try {
      const r = await g.esperar(chamarApi(`/negociacoes?imovel_id=${this.imovelId}&estado=ativa,aguardando_corretor,aguardando_cliente,aguardando_proprietario,pausada&por_pagina=1`));
      const n = r?.dados?.[0];
      if (!n) return void (this.negociacao = null);
      const m = await g.esperar(chamarApi(`/negociacoes/${n.id}/mandato`));
      this.negociacao = { id: Number(n.id), conduzida_por: n.conduzida_por, negociador_usuario_id: n.negociador_usuario_id ?? null, mandato: m?.vigente ?? null };
    } catch (e) {
      if (g.encerrado(e)) return;
      this.negociacao = null; // o resumo é bônus: sem ele, a coluna segue
    }
  }

  /**
   * Mandato resumido (P06): preço pedido, alvo e o recuo mascarado ("•••• mostrar"), com Definir (ou
   * Editar) mandato, que abre o P16. Só com uma negociação em andamento deste imóvel.
   */
  private cartaoMandato() {
    const n = this.negociacao;
    if (!n) return nothing;
    const m = n.mandato;
    return html`<urbi-card titulo="Mandato" icone="fa-solid fa-file-shield">
      ${m
        ? html`<urbi-stack>
            <urbi-prosa>Preço pedido ${reaisCurto(m.preco_pedido_c)}</urbi-prosa>
            <urbi-prosa>Alvo ${reaisCurto(m.alvo_c)}</urbi-prosa>
            <urbi-linha>
              <urbi-prosa>Recuo ${this.recuoAberto ? reaisCurto(m.recuo_c) : '••••'}</urbi-prosa>
              <urbi-botao variante="texto" @click=${() => (this.recuoAberto = !this.recuoAberto)}>${this.recuoAberto ? 'esconder' : 'mostrar'}</urbi-botao>
            </urbi-linha>
          </urbi-stack>`
        : html`<urbi-prosa papel="dica">Há uma negociação deste imóvel sem mandato: sem ele, o Negociador não age.</urbi-prosa>`}
      <urbi-botao variante=${m ? 'secundario' : 'primario'} icone=${m ? 'fa-solid fa-pen' : 'fa-solid fa-plus'} @click=${() => (this.editandoMandato = true)}>${m ? 'Editar mandato' : 'Definir mandato'}</urbi-botao>
      ${this.editandoMandato
        ? html`<pc-mandato-modal .negociacaoId=${n.id} .imovelId=${this.imovelId} .atual=${m} .conduzidaPor=${n.conduzida_por} .negociadorId=${Number(n.negociador_usuario_id) || 0}
            .aoFechar=${(salvou: boolean) => {
              this.editandoMandato = false;
              if (salvou) void this.lerMandato();
            }}></pc-mandato-modal>`
        : nothing}
    </urbi-card>`;
  }

  /**
   * "Enviar" (P06): envia o imóvel de verdade (`POST /envios`), sem sair da tela. A rota registra o
   * envio, a mensagem na conversa do cliente (com o cartão do imóvel) e o link rastreado.
   */
  private async enviar(c: Contexto['combinam'][number]) {
    if (this.enviando) return;
    const g = gesto();
    this.enviando = c.id;
    try {
      await g.esperar(enviar('POST', '/envios', { contato_id: c.id, imovel_id: this.imovelId, tipo: 'imovel', canal: 'whatsapp' }));
      this.enviados = new Set([...this.enviados, c.id]);
      urbiVerso.notificar(`Imóvel enviado a ${c.nome}. A mensagem pronta está na conversa dele.`, 'sucesso');
      window.dispatchEvent(new CustomEvent(EVENTO_IMOVEL_MUDOU, { detail: { id: this.imovelId } }));
    } catch (e) {
      if (g.encerrado(e)) return;
      await urbiVerso.alertar({ titulo: 'Não foi possível enviar', mensagem: mensagemDeErro(e), tipo: 'erro' });
    } finally {
      this.enviando = null;
    }
  }

  private resolver(falta: string) {
    window.dispatchEvent(new CustomEvent(EVENTO_RESOLVER_FALTA, { detail: { id: this.imovelId, falta } }));
  }

  render() {
    if (this.falha && !this.dados) return estadoDaFalha(this.falha, () => this.carregar());
    if (!this.dados) return estadoTela('carregando');
    const { qualidade, numeros, combinam, anunciavel } = this.dados;
    return html`<urbi-stack>
      <urbi-card titulo="Qualidade do anúncio" icone="fa-solid fa-list-check">
        <urbi-stack>
          <urbi-linha>
            <urbi-badge cor=${corQualidade(qualidade.nota)}>${qualidade.nota} de 100</urbi-badge>
            <urbi-bolinhas valor=${Math.round(qualidade.nota / 10)} maximo="10" .glow=${false}></urbi-bolinhas>
          </urbi-linha>
          ${qualidade.faltas.length
            ? html`<urbi-lista separador clicavel .itens=${qualidade.faltas}
                .render_item=${(f: string) => html`<urbi-linha justificar="entre">
                  <urbi-prosa>${f}</urbi-prosa>
                  <urbi-icone classe="fa-solid fa-chevron-right"></urbi-icone>
                </urbi-linha>`}
                @urbi:lista-click=${(e: CustomEvent) => this.resolver(e.detail.item as string)}></urbi-lista>`
            : html`<urbi-prosa papel="sucesso">Nada falta no anúncio.</urbi-prosa>`}
          ${this.dados.sem_creci ? avisoCreci() : nothing}
        </urbi-stack>
      </urbi-card>
      <urbi-card titulo="Últimos 30 dias" icone="fa-solid fa-chart-simple">
        <!-- Uma coluna de KPIs: a grade de 2 colunas cortava rótulo e cartão nos 340 px (issue 180). -->
        <urbi-stack>
          <urbi-kpi rotulo="Visitas" .valor=${numeros.visitas}></urbi-kpi>
          <urbi-kpi rotulo="Enviado a" .valor=${numeros.enviados}></urbi-kpi>
          <urbi-kpi rotulo="Cliques nos envios" .valor=${numeros.cliques}></urbi-kpi>
          <urbi-kpi rotulo="Negócios ligados" .valor=${numeros.negocios}></urbi-kpi>
        </urbi-stack>
      </urbi-card>
      <urbi-card titulo="Clientes que combinam" icone="fa-solid fa-user-check">
        ${combinam.length && !anunciavel
          ? html`<urbi-prosa papel="dica">Para enviar este imóvel, ele precisa estar ativo ou reservado, com autorização de venda assinada e vigente.</urbi-prosa>`
          : ''}
        ${combinam.length
          ? html`<urbi-lista separador .itens=${combinam} .render_item=${(c: Contexto['combinam'][number]) => html`<urbi-linha justificar="entre">
              <urbi-stack>
                <urbi-linha>
                  <urbi-prosa>${c.nome}</urbi-prosa>
                  ${chip('temperatura', c.temperatura)}
                </urbi-linha>
                <urbi-prosa papel="dica">Combina em ${c.motivos.join(', ')}</urbi-prosa>
              </urbi-stack>
              ${anunciavel
                ? html`<urbi-botao variante="secundario" icone="fa-solid fa-paper-plane" ?carregando=${this.enviando === c.id}
                    ?desabilitado=${this.enviados.has(c.id)} @click=${() => this.enviar(c)}>${this.enviados.has(c.id) ? 'Enviado' : 'Enviar'}</urbi-botao>`
                : ''}
            </urbi-linha>`}></urbi-lista>`
          : html`<urbi-prosa papel="dica">Nenhum comprador com perfil de busca que combine (tipo, região, preço, quartos, vagas ou área).</urbi-prosa>`}
      </urbi-card>
      ${this.cartaoMandato()}
    </urbi-stack>`;
  }
}
