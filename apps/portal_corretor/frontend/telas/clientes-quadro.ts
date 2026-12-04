import { LitElement, html, nothing } from 'lit';
import { estadoTela } from '../estados.js';
import { customElement, property, state } from 'lit/decorators.js';
import type { UrbiVersoAPI } from '@urbiverso/sdk';
import type { Gesto } from '../apoio.js';
import { CONFIGURACOES_PADRAO } from '../../comum/conta';
import { avisoDeEntrada } from '../../comum/negociador-gatilhos';
import { FILTROS_PRONTOS, parametrosDoPronto, reaisCompactos, rotuloComissaoPrevista, somaComissaoPrevista, type FiltroPronto } from '../../comum/crm';
import { chamarApi, chip, contaDeTrabalho, ehContaTrocada, enviar, filtrosDaUrl, formularioQueSalva, gesto, noGesto, filtrosNaUrl, mensagemDeErro, opcoes, reais, ROTULO_MOTIVO_PERDA, lerPreparandoFunil } from '../apoio.js';

declare const urbiVerso: UrbiVersoAPI;

type Linha = Record<string, any>;

const ROTULO_PRONTO: Record<FiltroPronto, string> = { novos: 'Novos', sem_contato: 'Sem contato', quentes: 'Quentes', retorno_vencido: 'Retorno vencido' };
const ehPronto = (v: string | null): v is FiltroPronto => (FILTROS_PRONTOS as readonly string[]).includes(v ?? '');
const NOME_FUNIL: Record<string, string> = { compra: 'Compra', venda_captacao: 'Venda e captação' };
/** A regra da temperatura em uma linha (spec 10.4; `classificar` em comum/funil.ts). */
const DEFINICAO_TEMPERATURA = 'Quente: proposta, visita marcada ou gostou da visita · Morno: conversou nos últimos 7 dias · Frio: mais de 7 dias sem contato.';

// O que o quadro devolveu por último: a coluna da esquerda mostra as contagens dele (funis e
// temperaturas) sem pedir o quadro de novo.
// O resumo é da conta de trabalho em que o quadro o leu: com a conta trocada, a esquerda não mostra as
// contagens da anterior enquanto o quadro novo carrega.
type Resumo = { funis: Record<string, number>; temperaturas: Record<string, number> };
let publicado: { conta: number | null; resumo: Resumo } | null = null;
const resumoDaConta = (): Resumo | null => (publicado && publicado.conta === contaDeTrabalho() ? publicado.resumo : null);
const ouvintes = new Set<() => void>();
function publicarResumo(conta: number | null, r: Resumo) {
  publicado = { conta, resumo: r };
  ouvintes.forEach((f) => f());
}

// O N de "Sem contato" é o de Ajustes › Horário de atendimento, da conta ativa (sem resposta, o padrão).
const lerDiasParado = (): Promise<number> =>
  chamarApi('/conta').then(
    (c) => c?.configuracoes?.dias_cliente_parado ?? CONFIGURACOES_PADRAO.dias_cliente_parado,
    // Sem resposta, o padrão; conta trocada com a leitura em voo segue como `ContaTrocada` (o gesto termina).
    (e) => {
      if (ehContaTrocada(e)) throw e;
      return CONFIGURACOES_PADRAO.dias_cliente_parado;
    },
  );

/** Os filtros do Funil no endereço, numa chave estável: a tela recria o quadro quando ela muda. */
export const chaveDoQuadro = () => {
  const f = filtrosDaUrl();
  return ['pipeline', 'temperatura', 'pronto'].map((k) => f.get(k) ?? '').join('|');
};

/** Contato do cartão escolhido no Funil (`?item=<contato_id>`). */
export const contatoDoFunil = (): number | null => {
  const item = filtrosDaUrl().get('item') ?? '';
  return /^\d+$/.test(item) ? Number(item) : null;
};

// Esquerda do Funil (P03): os funis com a contagem de abertos, os filtros prontos (no lugar das
// listas salvas, que a D-83 tirou do MVP) e a contagem por temperatura com a definição em uma linha,
// tudo em chips com "Todas" primeiro (D-122). Cada escolha vai para o endereço e redesenha a tela, que
// recria o quadro com os filtros novos. "Sem contato" é um dos filtros prontos: não há select.
@customElement('pc-clientes-funil-filtros')
export class PcClientesFunilFiltros extends LitElement {
  @property({ attribute: false }) aoMudar: () => void = () => {};
  private soltar?: () => void;

  connectedCallback() {
    super.connectedCallback();
    const f = () => this.requestUpdate();
    ouvintes.add(f);
    this.soltar = () => ouvintes.delete(f);
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this.soltar?.();
  }

  private filtrar(mudancas: Record<string, string>) {
    const atual = filtrosDaUrl();
    // "Quentes" (pronto) e a temperatura quente dizem a mesma coisa: escolher um tira o outro, como na Lista.
    const extra: string[] = [];
    if ('temperatura' in mudancas && atual.get('pronto') === 'quentes') extra.push('pronto');
    if (mudancas.pronto === 'quentes') extra.push('temperatura');
    // Trocar filtro tira o cartão escolhido: ele pode nem estar no quadro novo.
    filtrosNaUrl(atual, mudancas, ['item', ...extra]);
    this.aoMudar();
  }

  render() {
    const f = filtrosDaUrl();
    const pipeline = f.get('pipeline') ?? 'compra';
    const pronto = f.get('pronto');
    const temperatura = f.get('temperatura') ?? '';
    const n = (o: Record<string, number> | undefined, k: string) => (o && k in o ? ` (${o[k]})` : '');
    const resumo = resumoDaConta();
    return html`<urbi-stack>
      <urbi-prosa papel="secundario">Funis</urbi-prosa>
      <urbi-chips-atalho .opcoes=${Object.entries(NOME_FUNIL).map(([id, rotulo]) => ({ id, rotulo: `${rotulo}${n(resumo?.funis, id)}` }))} ativo=${pipeline}
        @urbi:chip-atalho:click=${(e: CustomEvent) => this.filtrar({ pipeline: e.detail.id === 'compra' ? '' : e.detail.id })}></urbi-chips-atalho>
      <urbi-prosa papel="secundario">Filtros prontos</urbi-prosa>
      <urbi-chips-atalho
        .opcoes=${[{ id: 'todas', rotulo: 'Todas' }, ...FILTROS_PRONTOS.map((id) => ({ id, rotulo: ROTULO_PRONTO[id] }))]}
        ativo=${ehPronto(pronto) ? pronto : 'todas'}
        @urbi:chip-atalho:click=${(e: CustomEvent) => this.filtrar({ pronto: e.detail.id === 'todas' ? '' : e.detail.id })}></urbi-chips-atalho>
      <urbi-prosa papel="secundario">Por temperatura</urbi-prosa>
      <urbi-chips-atalho
        .opcoes=${[
          { id: 'todas', rotulo: 'Todas' },
          { id: 'quente', rotulo: `Quentes${n(resumo?.temperaturas, 'quente')}` },
          { id: 'morno', rotulo: `Mornos${n(resumo?.temperaturas, 'morno')}` },
          { id: 'frio', rotulo: `Frios${n(resumo?.temperaturas, 'frio')}` },
        ]}
        ativo=${pronto === 'quentes' ? 'quente' : temperatura || 'todas'}
        @urbi:chip-atalho:click=${(e: CustomEvent) => this.filtrar({ temperatura: e.detail.id === 'todas' ? '' : e.detail.id })}></urbi-chips-atalho>
      <urbi-prosa papel="dica">${DEFINICAO_TEMPERATURA}</urbi-prosa>
    </urbi-stack>`;
  }
}

// Centro do Funil (P03): o cabeçalho com o funil, o total aberto e as taxas de passagem entre as
// etapas em quatro números; abaixo, o quadro por etapa, que enche a altura do centro (arrastar muda a
// etapa; Perdido pede o motivo). Clicar num cartão escolhe o cliente (`?item=`), que abre à direita. Os
// filtros vêm do endereço. O elemento desenha no light DOM e se declara `papel-fill` (ui.md § Papéis de
// UI). Vai direto no slot `centro` do `urbi-3-colunas` (`centroSolto`): medido assim na 0.1.51, a coluna
// do `urbi-3-colunas` o deixa encher a altura; o respiro é o `urbi-hospedeiro` de dentro. Dentro do hospedeiro da moldura ele ficava
// `display: block` e o quadro parava na altura do conteúdo (#180: fim em y 817 de 984 em 1440 × 1000).
@customElement('pc-clientes-quadro')
export class PcClientesQuadro extends LitElement {
  @state() private quadro: { etapas: Linha[]; negocios: Linha[]; passagem: Linha[]; funis?: Record<string, number>; tem_negocio?: boolean } | null = null;
  @state() private falha: string | null = null;
  private geracao = 0;

  createRenderRoot() {
    return this;
  }

  connectedCallback() {
    super.connectedCallback();
    // Papel de widget que preenche (declarado pelo próprio componente, como a `urbi-tabela`).
    this.toggleAttribute('papel-fill', true);
    void this.carregar();
  }

  // Quadro substituído (outra chave de filtros) não publica: resposta tardia dele não vale mais.
  disconnectedCallback() {
    super.disconnectedCallback();
    this.geracao++;
  }

  private async carregar() {
    const geracao = ++this.geracao;
    // A carga é da conta de agora: trocada no meio, a resposta (ou a falha) dela não vai para a tela.
    const g = gesto();
    const conta = contaDeTrabalho();
    this.falha = null;
    try {
      // Só os filtros do quadro: a URL é dividida com a Lista. O filtro pronto vira os mesmos parâmetros da Lista.
      const f = filtrosDaUrl();
      const q = new URLSearchParams();
      for (const k of ['pipeline', 'temperatura']) if (f.get(k)) q.set(k, f.get(k)!);
      const pronto = f.get('pronto');
      if (ehPronto(pronto)) for (const [k, v] of Object.entries(parametrosDoPronto(pronto, await g.esperar(lerDiasParado())))) q.set(k, v);
      const r = await g.esperar(lerPreparandoFunil(`/funil/quadro?${q}`));
      if (geracao !== this.geracao || !this.isConnected || conta !== contaDeTrabalho()) return;
      this.quadro = r;
      publicarResumo(conta, { funis: r.funis, temperaturas: r.temperaturas });
    } catch (e) {
      if (g.encerrado(e)) return;
      if (geracao === this.geracao && this.isConnected) this.falha = mensagemDeErro(e);
    }
  }

  /**
   * Arrastar o cartão: diálogo do motivo (se Perdido) → PATCH → aviso → recarga, num gesto só. Trocada a
   * conta em qualquer await, o gesto termina em silêncio: nenhum PATCH, aviso ou alerta na outra conta.
   * O "desfazer em 8 s" da spec (11.0.6) espera o toast com ação do shell (pedido 24): arrastar de volta desfaz.
   */
  private mover(e: CustomEvent) {
    return noGesto((g) => this.moverNaConta(g, e));
  }

  private async moverNaConta(g: Gesto, e: CustomEvent) {
    const { item, listaDestino } = e.detail as { item: Linha; listaDestino: string };
    if (!g.vivo() || !this.quadro) return;
    const etapa = this.quadro.etapas.find((x) => String(x.id) === String(listaDestino));
    if (!etapa) return;
    if (etapa.tipo === 'perdida') {
      // Recusado (#187): o formulário reabre com o motivo escolhido e a frase do erro. Sem motivo (cancelou)
      // nada é gravado: o cartão volta para onde estava.
      await formularioQueSalva({
        titulo: 'Por que perdeu?',
        campos: [{ nome: 'motivo', tipo: 'selecao', rotulo: 'Motivo', obrigatorio: true, opcoes: opcoes(ROTULO_MOTIVO_PERDA) }],
        rotuloConfirmar: 'Marcar como perdido',
        gesto: g,
        aviso: null,
        salvar: (v) => enviar('PATCH', `/negocios/${item.id}`, { etapa_id: etapa.id, motivo_perda: String(v.motivo) }),
      });
      if (!g.vivo()) return;
      return void this.carregar();
    }
    try {
      const r = await g.esperar(enviar('PATCH', `/negocios/${item.id}`, { etapa_id: etapa.id }));
      // Mover para Proposta: com mandato, o Negociador entra conforme a configuração (`entrarPelaEtapaProposta`); a tela avisa.
      const aviso = avisoDeEntrada(r?.negociador_entrou);
      if (aviso) urbiVerso.notificar(aviso, 'info');
    } catch (err) {
      if (g.encerrado(err)) throw err;
      await g.esperar(urbiVerso.alertar({ titulo: 'Não foi possível mover', mensagem: mensagemDeErro(err), tipo: 'erro' }));
    }
    await this.carregar();
  }

  /** Cartão do quadro: nome, temperatura, o último sinal ("Abriu a seleção 2x") e o aviso de abordagem atrasada. */
  private cartao(n: Linha) {
    const sinal = n.ultimo_sinal as { texto: string } | null | undefined;
    return html`<urbi-stack>
      <urbi-prosa>${n.contato_nome}</urbi-prosa>
      <urbi-prosa papel="secundario">${n.titulo}${n.valor_estimado_c ? ` · ${reais(n.valor_estimado_c)}` : ''}</urbi-prosa>
      ${sinal?.texto ? html`<urbi-prosa papel="dica" truncar>${sinal.texto}</urbi-prosa>` : nothing}
      <urbi-prosa papel="dica">${rotuloComissaoPrevista(n.comissao_prevista_c)}</urbi-prosa>
      <urbi-linha quebrar>
        ${chip('temperatura', n.temperatura, n.temperatura_motivo)}
        ${n.abordagem_vencida ? html`<urbi-badge cor="alerta">Abordagem atrasada</urbi-badge>` : nothing}
      </urbi-linha>
    </urbi-stack>`;
  }

  /**
   * Endereço do cartão: o Funil com os mesmos filtros e o cliente escolhido. Com abordagem atrasada,
   * `?sugerir=1`: o cliente abre à direita já com a mensagem sugerida (a `FichaContato` lê e tira). Com o
   * mesmo cliente já aberto, o `sugerir` muda a chave da coluna (`chaveDaDireita` em clientes.ts) e ela é refeita.
   */
  private hrefDo(n: Linha) {
    const q = filtrosDaUrl();
    q.set('visao', 'funil');
    q.set('item', String(n.contato_id));
    q.delete('sugerir');
    if (n.abordagem_vencida) q.set('sugerir', '1');
    return urbiVerso.href(`/clientes?${q}`);
  }

  /** As taxas entre etapas vizinhas em números (P03): "86%" sobre "Novo → Em atendimento". */
  private taxas() {
    const nome = new Map(this.quadro!.etapas.map((e) => [e.id, e.nome]));
    const com = (this.quadro!.passagem ?? []).filter((p) => p.taxa !== null);
    if (!com.length) return nothing;
    // 140px é o piso do urbi-kpi no contrato; no centro cabem quatro lado a lado. `sem-expandir`: a grade
    // fica na altura natural e o quadro leva o resto do centro.
    return html`<urbi-grid min="140px" sem-expandir>
      ${com.map((p) => html`<urbi-kpi rotulo=${`${nome.get(p.de_etapa_id)} → ${nome.get(p.para_etapa_id)}`} formato="texto" .valor=${`${Math.round(p.taxa * 100)}%`} title=${`${p.passaram} de ${p.chegaram} negócios`}></urbi-kpi>`)}
    </urbi-grid>`;
  }

  render() {
    // O hospedeiro dá o respiro da coluna (a moldura não embrulha o centro solto) e enche a altura.
    return html`<urbi-hospedeiro expandir>${this.conteudo()}</urbi-hospedeiro>`;
  }

  private conteudo() {
    if (this.falha && !this.quadro) {
      return html`<urbi-banner variante="erro">
        ${this.falha}
        <urbi-botao slot="acao" variante="secundario" @click=${() => this.carregar()}>Tentar de novo</urbi-botao>
      </urbi-banner>`;
    }
    if (!this.quadro) return html`<urbi-loading></urbi-loading>`;
    const f = filtrosDaUrl();
    const pipeline = f.get('pipeline') === 'venda_captacao' ? 'venda_captacao' : 'compra';
    const abertos = this.quadro.negocios.filter((n) => this.quadro!.etapas.find((e) => e.id === n.etapa_id)?.tipo === 'aberta').length;
    // Comissão prevista na etapa (#282, P03-Funil-comissao): a soma dos cartões abertos da coluna, ao lado
    // da contagem. O urbi-kanban só tem `contagem` no cabeçalho da coluna (exceção nomeada no PR).
    const listas = this.quadro.etapas.map((e) => {
      const daEtapa = this.quadro!.negocios.filter((n) => n.etapa_id === e.id);
      if (e.tipo !== 'aberta') return { id: String(e.id), label: e.nome };
      const soma = somaComissaoPrevista(daEtapa);
      return { id: String(e.id), label: e.nome, contagem: `${daEtapa.length} · comissão ${soma === null ? '—' : reaisCompactos(soma)}` };
    });
    const itens = this.quadro.negocios.map((n) => ({ ...n, id: String(n.id), lista: String(n.etapa_id), label: n.contato_nome, variante: n.abordagem_vencida ? 'alerta' : '' }));
    const filtrado = ['temperatura', 'pronto'].some((k) => f.get(k));
    // O exemplo é só de conta sem negócio nenhum (#283), em qualquer funil e estado (ganho e perdido contam): `tem_negocio` vem do quadro.
    const semNegocios = this.quadro.tem_negocio === false;
    return html`<urbi-stack expandir>
      ${this.falha ? html`<urbi-banner variante="erro">${this.falha}</urbi-banner>` : nothing}
      <urbi-linha justificar="entre" quebrar>
        <urbi-prosa papel="titulo">Funil de ${NOME_FUNIL[pipeline].toLowerCase()}</urbi-prosa>
        <urbi-badge cor="info">${abertos} ${abertos === 1 ? 'aberto' : 'abertos'}</urbi-badge>
      </urbi-linha>
      ${this.taxas()}
      ${itens.length && listas.length > 3
        ? // #309 (O1): no centro de 1289 px cabem só duas ou três colunas; o sinal de rolagem diz que há mais.
          // O `urbi-kanban` não recolhe coluna (Ganho e Perdido do P03-Funil-5etapas): exceção nomeada no PR da #281.
          html`<urbi-prosa papel="dica"><urbi-icone classe="fa-solid fa-arrows-left-right"></urbi-icone> Role o quadro para o lado: são ${listas.length} colunas, com Ganho e Perdido no fim.</urbi-prosa>`
        : nothing}
      ${itens.length
        ? html`<urbi-kanban expandir .listas=${listas} .itens=${itens} .render_item=${(n: Linha) => this.cartao(n)}
            .href_item=${(n: Linha) => this.hrefDo(n)}
            @urbi:kanban-mover=${(e: CustomEvent) => this.mover(e)}></urbi-kanban>`
        : filtrado
          ? html`<urbi-estado-vazio expandir icone="fa-solid fa-filter" mensagem="Nenhum negócio com estes filtros"
              submensagem="Abra negócios pela ficha de cada cliente."></urbi-estado-vazio>`
          : estadoTela('vazio', {
              icone: 'fa-solid fa-filter',
              mensagem: 'Nenhum negócio neste funil',
              submensagem: 'Cada negócio vira um cartão e anda pelas colunas até o fechamento.',
              ...(semNegocios ? { exemplo: ['Coluna Visita · Marina Souza · Apto 2 quartos'] } : {}),
              acoes: [{ rotulo: 'Abrir negócio pela ficha de um cliente', icone: 'fa-solid fa-address-book', aoEscolher: () => urbiVerso.navegarSub('/clientes') }],
            })}
    </urbi-stack>`;
  }
}
