import { LitElement, html, nothing } from 'lit';
import { customElement, state } from 'lit/decorators.js';
import type { UrbiVersoAPI } from '@urbiverso/sdk';
import { chamarApi, formularioEnviar, gesto, mensagemDeErro, opcoesChip, rotuloChip, lerPreparandoFunil } from '../apoio.js';
import { estadoTela } from '../estados.js';

declare const urbiVerso: UrbiVersoAPI;

type Linha = Record<string, any>;

const temperatura = (t: string) => rotuloChip('temperatura', t).rotulo;
const CANAL: Record<string, string> = { whatsapp: 'WhatsApp', ligacao: 'Ligação', email: 'E-mail', visita: 'Visita' };
const NOME_FUNIL: Record<string, string> = { compra: 'compra', venda_captacao: 'venda e captação' };
const opcoesDe = (m: Record<string, string>) => Object.entries(m).map(([valor, rotulo]) => ({ valor, rotulo }));

// Abordagens do funil (playbook, spec 6.15): para cada etapa em andamento e temperatura, o que
// fazer e em quanto tempo. É o que aparece como "próxima abordagem" e alimenta a fila do dia.
@customElement('pc-playbook')
export class PcPlaybook extends LitElement {
  @state() private dados: { abordagens: Linha[]; etapas_sem_abordagem: Linha[] } | null = null;
  @state() private falha: string | null = null;
  /** O `etapa_id` escolhido nos atalhos; vazio = a primeira etapa que tem abordagem. */
  @state() private etapa = '';
  /**
   * A conta em que a tela nasceu (a troca de conta a recria). O formulário e a releitura vão no mesmo
   * gesto: trocada a conta com o formulário aberto ou o envio em voo, nada é gravado, avisado nem relido.
   */
  private readonly vida = gesto();

  connectedCallback() {
    super.connectedCallback();
    void this.carregar();
  }

  private async carregar() {
    this.falha = null;
    try {
      this.dados = await this.vida.esperar(lerPreparandoFunil('/funil/playbook'));
    } catch (e) {
      if (this.vida.encerrado(e)) return;
      this.falha = mensagemDeErro(e);
    }
  }

  private campos(a?: Linha) {
    return [
      { nome: 'abordagem', tipo: 'texto_longo' as const, rotulo: 'O que fazer', obrigatorio: true, valor: a?.abordagem ?? '' },
      { nome: 'canal_sugerido', tipo: 'selecao' as const, rotulo: 'Por onde', valor: a?.canal_sugerido ?? 'whatsapp', opcoes: opcoesDe(CANAL) },
      { nome: 'prazo_horas', tipo: 'numero' as const, rotulo: 'Prazo (horas) para virar atrasada', valor: a?.prazo_horas ?? 24, min: 1, max: 720 },
    ];
  }

  private editar(a: Linha) {
    void formularioEnviar(`${a.etapa_nome} · ${temperatura(a.temperatura)}`, this.campos(a), 'PUT', `/funil/playbook/${a.id}`, undefined, { gesto: this.vida }).then((r) => (r ? this.carregar() : undefined));
  }

  /** O nome da etapa; o mesmo nome existe nos dois funis, e aí o rótulo diz qual é. */
  private rotuloEtapa(nome: string, pipeline: string) {
    const todas = [...this.dados!.abordagens, ...this.dados!.etapas_sem_abordagem];
    const funis = new Set(todas.filter((e) => (e.etapa_nome ?? e.nome) === nome).map((e) => e.pipeline));
    return funis.size > 1 ? `${nome} (${NOME_FUNIL[pipeline] ?? pipeline})` : String(nome);
  }

  private nova() {
    const etapas = this.dados!.etapas_sem_abordagem;
    void formularioEnviar(
      'Nova abordagem',
      [
        {
          nome: 'etapa_id', tipo: 'selecao', rotulo: 'Etapa', obrigatorio: true,
          // A etapa aparece enquanto faltar abordagem para alguma temperatura; o rótulo diz quais.
          opcoes: etapas.map((e) => {
            const nome = this.rotuloEtapa(e.nome, e.pipeline);
            const falta = Array.isArray(e.temperaturas_faltando) && e.temperaturas_faltando.length < 3 ? e.temperaturas_faltando : null;
            return { valor: String(e.id), rotulo: falta ? `${nome} (falta: ${falta.map((t: string) => temperatura(t)).join(', ')})` : nome };
          }),
        },
        { nome: 'temperatura', tipo: 'selecao', rotulo: 'Temperatura', valor: 'morno', opcoes: opcoesChip('temperatura').reverse() },
        ...this.campos(),
      ],
      'POST',
      '/funil/playbook',
      (v) => ({ ...v, etapa_id: Number(v.etapa_id) }),
      { gesto: this.vida },
    ).then((r) => (r ? this.carregar() : undefined));
  }

  private linha(a: Linha) {
    return html`<urbi-linha justificar="entre" alinhar="centro">
      <urbi-stack expandir>
        ${a.temperatura ? html`<urbi-linha><urbi-badge cor=${rotuloChip('temperatura', a.temperatura).cor ?? 'padrao'}>${temperatura(a.temperatura)}</urbi-badge></urbi-linha>` : nothing}
        <urbi-prosa>${a.abordagem}</urbi-prosa>
        <urbi-prosa papel="dica">${CANAL[a.canal_sugerido] ?? ''} · ${a.prazo_horas} h de prazo</urbi-prosa>
      </urbi-stack>
      <urbi-botao variante="fantasma" icone="fa-solid fa-pen" title="Editar" ariaLabel=${`Editar a abordagem ${temperatura(a.temperatura)} de ${a.etapa_nome}`} @click=${() => this.editar(a)}></urbi-botao>
    </urbi-linha>`;
  }

  render() {
    if (this.falha) {
      return html`<urbi-banner variante="erro">
        ${this.falha}
        <urbi-botao slot="acao" pequeno variante="secundario" @click=${() => this.carregar()}>Tentar de novo</urbi-botao>
      </urbi-banner>`;
    }
    if (!this.dados) return html`<urbi-loading></urbi-loading>`;
    // As etapas do funil de compra primeiro; dentro de cada funil, a ordem que o servidor manda.
    const ordenadas = [...this.dados.abordagens].sort((a, b) => Number(a.pipeline !== 'compra') - Number(b.pipeline !== 'compra'));
    // Um atalho por etapa (`etapa_id`).
    const etapas = [...new Map(ordenadas.map((a) => [String(a.etapa_id), {
      id: String(a.etapa_id),
      rotulo: this.rotuloEtapa(a.etapa_nome, a.pipeline),
    }])).values()];
    const escolhida = etapas.find((e) => e.id === this.etapa) ?? etapas[0];
    return html`<urbi-card titulo=${escolhida ? `Abordagens da etapa ${escolhida.rotulo}` : 'Abordagens por etapa e temperatura'} icone="fa-solid fa-route">
      ${this.dados.etapas_sem_abordagem.length
        ? html`<span slot="acoes"><urbi-botao variante="texto" pequeno icone="fa-solid fa-plus" @click=${() => this.nova()}>Nova abordagem</urbi-botao></span>`
        : ''}
      <urbi-stack>
        <urbi-prosa papel="secundario">A abordagem vira atrasada depois do prazo, contado da entrada na etapa ou do último contato.</urbi-prosa>
        ${etapas.length
          ? html`<urbi-chips-atalho aria-label="Etapa" .opcoes=${etapas} ativo=${escolhida!.id}
              @urbi:chip-atalho:click=${(e: CustomEvent<{ id: string }>) => (this.etapa = e.detail.id)}></urbi-chips-atalho>`
          : estadoTela('vazio', { icone: 'fa-solid fa-route', mensagem: 'Nenhuma abordagem ainda' })}
        ${this.dados.abordagens.filter((a) => String(a.etapa_id) === escolhida?.id).map((a) => this.linha(a))}
      </urbi-stack>
    </urbi-card>`;
  }
}
