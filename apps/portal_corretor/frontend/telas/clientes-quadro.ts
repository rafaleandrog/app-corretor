import { LitElement, html, nothing } from 'lit';
import { estadoCarregando, estadoErro, estadoVazio } from '../estados.js';
import { customElement, state } from 'lit/decorators.js';
import type { UrbiVersoAPI } from '@urbiverso/sdk';
import type { Gesto } from '../apoio.js';
import { CONFIGURACOES_PADRAO } from '../../comum/conta';
import { avisoDeEntrada } from '../../comum/negociador-gatilhos';
import { FILTROS_PRONTOS, parametrosDoPronto, reaisCompactos, ROTULO_PRONTO, rotuloComissaoPrevista, somaComissaoPrevista, type FiltroPronto } from '../../comum/crm';
import { prazoCurto } from '../../comum/prazo';
import { chamarApi, chip, contaDeTrabalho, ehContaTrocada, enviar, filtros, filtrosDaUrl, formularioQueSalva, gesto, noGesto, filtrosNaUrl, lerPreparandoFunil, mensagemDeErro, noCelular, opcoes, ROTULO_MOTIVO_PERDA, TEMPERATURA } from '../apoio.js';
import { conferirVolta, deOndeVoltou, prazo } from '../listas.js';
import { fusoDaConta } from '../recursos.js';
import { TAREFA_CRIADA } from './agenda.js';

declare const urbiVerso: UrbiVersoAPI;

type Linha = Record<string, any>;

/** Largura que uma coluna do quadro ocupa na tela (medida na captura); no celular cabem duas. */
const LARGURA_DA_COLUNA = 182;
const ehPronto = (v: string | null): v is FiltroPronto => (FILTROS_PRONTOS as readonly string[]).includes(v ?? '');
/** A regra da temperatura em uma linha (spec 10.4; `classificar` em comum/funil.ts). */
const DEFINICAO_TEMPERATURA = 'Quente: proposta, visita marcada ou gostou da visita · Morno: conversou nos últimos 7 dias · Frio: mais de 7 dias sem contato.';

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

// A aba Funil de Clientes (P03; rodada 5, roteiro 3.2): uma fileira (qual funil e o botão Filtros, com os filtros prontos
// e a temperatura) e o quadro por etapa na largura toda, que enche a altura (arrastar muda a etapa; Perdido pede o
// motivo). Clicar num cartão abre a ficha do cliente como página (`?item=`), e o Voltar devolve o quadro com os mesmos
// filtros, que ficam no endereço. O elemento desenha no light DOM e se declara `papel-fill` (ui.md § Papéis de UI): vai
// direto no slot da aba, e o respiro é o `urbi-hospedeiro` de dentro.
@customElement('pc-clientes-quadro')
export class PcClientesQuadro extends LitElement {
  @state() private quadro: { etapas: Linha[]; negocios: Linha[]; tem_negocio?: boolean } | null = null;
  /** Os números dos atalhos e das opções; ficam na tela enquanto o quadro do filtro novo carrega. */
  @state() private contagens: { funis: Record<string, number>; temperaturas: Record<string, number> } | null = null;
  @state() private falha = false;
  private geracao = 0;
  /** A largura decide se o aviso de rolagem aparece: mudou, a linha é redesenhada. */
  private largura = typeof ResizeObserver === 'function' ? new ResizeObserver(() => this.requestUpdate()) : null;

  createRenderRoot() {
    return this;
  }

  connectedCallback() {
    super.connectedCallback();
    // Papel de widget que preenche (declarado pelo próprio componente, como a `urbi-tabela`).
    this.toggleAttribute('papel-fill', true);
    this.largura?.observe(this);
    window.addEventListener(TAREFA_CRIADA, this.reler);
    void this.carregar();
  }

  // Fora da página, a resposta tardia não vale mais.
  disconnectedCallback() {
    super.disconnectedCallback();
    this.largura?.disconnect();
    window.removeEventListener(TAREFA_CRIADA, this.reler);
    this.geracao++;
  }

  /** Atividade criada (o último sinal do cartão muda) ou cadastro novo, que também a anuncia: o quadro relê, sem navegar. */
  private readonly reler = () => void this.carregar();

  private async carregar() {
    const geracao = ++this.geracao;
    // A carga é da conta de agora: trocada no meio, a resposta (ou a falha) dela não vai para a tela.
    const g = gesto();
    const conta = contaDeTrabalho();
    this.falha = false;
    try {
      // Só os filtros do quadro: a URL é dividida com a Lista. O filtro pronto vira os mesmos parâmetros da Lista.
      const f = filtrosDaUrl();
      const q = new URLSearchParams();
      for (const k of ['pipeline', 'temperatura']) if (f.get(k)) q.set(k, f.get(k)!);
      const pronto = f.get('pronto');
      if (ehPronto(pronto)) for (const [k, v] of Object.entries(parametrosDoPronto(pronto, await g.esperar(lerDiasParado())))) q.set(k, v);
      const r = await g.esperar(lerPreparandoFunil(`/funil/quadro?${q}`));
      if (geracao !== this.geracao || !this.isConnected || conta !== contaDeTrabalho()) return;
      // Cartão que não voltou na leitura não é trazido à vista mais tarde.
      conferirVolta('funil', (r.negocios as Linha[]).map((x) => Number(x.contato_id)));
      this.quadro = r;
      this.contagens = { funis: r.funis, temperaturas: r.temperaturas };
    } catch (e) {
      if (g.encerrado(e)) return;
      console.error('[portal_corretor]', e);
      if (geracao === this.geracao && this.isConnected) this.falha = true;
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

  /** Cartão do quadro: nome, o imóvel (sem ele, o título do negócio), o valor, o último sinal ("Abriu a seleção 2x"), a temperatura e o prazo do próximo passo. */
  private cartao(n: Linha, marca: unknown = nothing) {
    const sinal = n.ultimo_sinal as { texto: string } | null | undefined;
    return html`<urbi-stack ${marca}>
      <urbi-prosa>${n.contato_nome}</urbi-prosa>
      ${n.imovel_nome || n.titulo ? html`<urbi-prosa papel="secundario">${n.imovel_nome || n.titulo}</urbi-prosa>` : nothing}
      ${n.valor_estimado_c ? html`<urbi-prosa>${reaisCompactos(n.valor_estimado_c)}</urbi-prosa>` : nothing}
      ${sinal?.texto ? html`<urbi-prosa papel="dica" truncar>${sinal.texto}</urbi-prosa>` : nothing}
      <urbi-linha alinhar="centro" justificar="entre" quebrar>
        ${chip('temperatura', n.temperatura, n.temperatura_motivo)}
        ${prazo(prazoCurto(n.proximo_passo_em, { fuso: fusoDaConta() }), { hojeAlerta: true })}
      </urbi-linha>
      ${n.abordagem_vencida ? html`<urbi-linha><urbi-badge cor="alerta">Abordagem atrasada</urbi-badge></urbi-linha>` : nothing}
    </urbi-stack>`;
  }

  /** Celular, ao tocar no cartão ("mover para"): o cartão e a comissão prevista, que no computador fica na soma da etapa e na ficha. */
  private detalhe(n: Linha) {
    return html`${this.cartao(n)}<urbi-prosa papel="secundario">${rotuloComissaoPrevista(n.comissao_prevista_c)}</urbi-prosa>`;
  }

  /**
   * Endereço do cartão: o Funil com os mesmos filtros e o cliente escolhido, que abre como página. Com abordagem
   * atrasada, `?sugerir=1`: a ficha abre já com a mensagem sugerida (a `FichaContato` lê e tira).
   */
  private hrefDo(n: Linha) {
    const q = filtrosDaUrl();
    q.set('visao', 'funil');
    q.set('item', String(n.contato_id));
    q.delete('secao');
    q.delete('sugerir');
    if (n.abordagem_vencida) q.set('sugerir', '1');
    return urbiVerso.href(`/clientes?${q}`);
  }

  /** Depois de gravada a URL. "Quentes" e a temperatura dizem a mesma coisa: escolher um tira o outro, como na Lista. */
  private aoFiltrar(mudancas: Record<string, string>) {
    const atual = filtrosDaUrl();
    if (mudancas.pronto === 'quentes') filtrosNaUrl(atual, {}, ['temperatura']);
    else if ('temperatura' in mudancas && atual.get('pronto') === 'quentes') filtrosNaUrl(atual, {}, ['pronto']);
    // O quadro de antes sai: um cartão dele não pode ser arrastado para uma etapa do outro funil.
    this.quadro = null;
    void this.carregar();
  }

  private fileira() {
    const n = (o: Record<string, number> | undefined, k: string) => (o && k in o ? ` (${o[k]})` : '');
    return filtros({
      chave: 'pipeline',
      opcoes: [
        { id: 'compra', rotulo: `Compra${n(this.contagens?.funis, 'compra')}`, valor: '' },
        { id: 'venda_captacao', rotulo: `Venda e captação${n(this.contagens?.funis, 'venda_captacao')}` },
      ],
      mais: {
        mensagem: DEFINICAO_TEMPERATURA,
        campos: [
          { nome: 'pronto', tipo: 'selecao', rotulo: 'Filtro pronto', placeholder: 'Todos', opcoes: FILTROS_PRONTOS.map((valor) => ({ valor, rotulo: ROTULO_PRONTO[valor] })) },
          {
            nome: 'temperatura',
            tipo: 'selecao',
            rotulo: 'Temperatura',
            placeholder: 'Todas',
            opcoes: (['quente', 'morno', 'frio'] as const).map((valor) => ({ valor, rotulo: `${TEMPERATURA[valor].rotulo}${n(this.contagens?.temperaturas, valor)}` })),
          },
        ],
      },
      aoMudar: (m) => this.aoFiltrar(m),
    });
  }

  render() {
    return html`<urbi-hospedeiro expandir>${this.fileira()}${this.resumo()}${this.conteudo()}</urbi-hospedeiro>`;
  }

  /** Uma linha entre os filtros e o quadro: quantos negócios em andamento vieram e, se as colunas não cabem, a rolagem. */
  private resumo() {
    if (!this.quadro?.negocios.length) return nothing;
    const { etapas, negocios } = this.quadro;
    const n = negocios.filter((x) => etapas.find((e) => e.id === x.etapa_id)?.tipo === 'aberta').length;
    const contagem = n === 0 ? 'Nenhum negócio em andamento' : n === 1 ? '1 negócio em andamento' : `${n} negócios em andamento`;
    const cabem = noCelular() ? 2 : Math.floor((this.clientWidth || window.innerWidth) / LARGURA_DA_COLUNA);
    return html`<urbi-prosa papel="dica">${contagem}${etapas.length > cabem ? ' · Role o quadro para o lado: Ganho e Perdido ficam no fim' : ''}</urbi-prosa>`;
  }

  private conteudo() {
    // Releitura que falhou (depois de mover): o aviso fica em cima do quadro que já estava.
    const erro = this.falha ? estadoErro({ mensagem: 'Não foi possível carregar o funil agora.', aoTentar: () => void this.carregar() }) : nothing;
    if (!this.quadro) return this.falha ? erro : estadoCarregando('Carregando o funil…');
    const { etapas, negocios } = this.quadro;
    // Comissão prevista na etapa (#282, P03-Funil-comissao): a soma dos cartões abertos da coluna, ao lado
    // da contagem. O urbi-kanban só tem `contagem` no cabeçalho da coluna (exceção nomeada no PR da #282).
    const listas = etapas.map((e) => {
      if (e.tipo !== 'aberta') return { id: String(e.id), label: e.nome };
      const daEtapa = negocios.filter((n) => n.etapa_id === e.id);
      const soma = somaComissaoPrevista(daEtapa);
      return { id: String(e.id), label: e.nome, contagem: daEtapa.length ? `${daEtapa.length} · comissão ${soma === null ? '—' : reaisCompactos(soma)}` : '0' };
    });
    if (negocios.length) {
      const itens = negocios.map((n) => ({ ...n, id: String(n.id), lista: String(n.etapa_id), label: n.contato_nome, variante: n.abordagem_vencida ? 'alerta' : '' }));
      return html`${erro}<urbi-kanban expandir .listas=${listas} .itens=${itens} .render_item=${(n: Linha) => this.cartao(n, deOndeVoltou('funil', Number(n.contato_id)))} .render_detalhe=${(n: Linha) => this.detalhe(n)}
        .href_item=${(n: Linha) => this.hrefDo(n)}
        @urbi:kanban-mover=${(e: CustomEvent) => this.mover(e)}></urbi-kanban>`;
    }
    const f = filtrosDaUrl();
    if (['temperatura', 'pronto'].some((k) => f.get(k))) {
      return estadoVazio({ icone: 'fa-solid fa-filter', mensagem: 'Nenhum negócio com estes filtros', dica: 'Abra negócios pela ficha de cada cliente.' });
    }
    // O exemplo é só de conta sem negócio nenhum (#283), em qualquer funil e estado (ganho e perdido contam): `tem_negocio` vem do quadro.
    const semNegocios = this.quadro.tem_negocio === false;
    return estadoVazio({
      icone: 'fa-solid fa-filter',
      mensagem: 'Nenhum negócio neste funil',
      dica: 'Cada negócio vira um cartão e anda pelas colunas até o fechamento.',
      ...(semNegocios ? { exemplo: ['Coluna Visita · Marina Souza · Apto 2 quartos'] } : {}),
      acoes: [{ rotulo: 'Abrir negócio pela ficha de um cliente', icone: 'fa-solid fa-address-book', aoEscolher: () => urbiVerso.navegarSub('/clientes') }],
    });
  }
}
