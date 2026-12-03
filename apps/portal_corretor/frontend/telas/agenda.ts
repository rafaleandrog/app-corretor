import { LitElement, html } from 'lit';
import { customElement, state } from 'lit/decorators.js';
import { estadoTela } from '../estados.js';
import type { UrbiVersoAPI } from '@urbiverso/sdk';
import { acoesComMais, chamarApi, enviar, gesto, mensagemDeErro, ROTULO_TIPO_ATIVIDADE, type Acao } from '../apoio.js';

declare const urbiVerso: UrbiVersoAPI;

type Atividade = Record<string, any>;

// Agenda de 14 dias (visão do centro de Hoje, aberta por "Ver agenda"; D-82): o que está pendente nos próximos 14 dias, agrupado por dia, mais o
// que ficou atrasado. Lista por dia em vez de calendário: o catálogo de UI ainda não tem calendário (spec 11.5).
@customElement('pc-tela-agenda')
export class PcTelaAgenda extends LitElement {
  @state() private atividades: Atividade[] | null = null;
  @state() private falha: string | null = null;
  @state() private total = 0;
  /** A conta em que a tela nasceu (a troca a recria): continuação depois da troca termina em silêncio (issue #144). */
  private readonly vida = gesto();

  connectedCallback() {
    super.connectedCallback();
    void this.carregar();
  }

  private async carregar() {
    this.falha = null;
    const ate = new Date(Date.now() + 14 * 86400e3);
    try {
      const r = await this.vida.esperar(chamarApi(`/atividades?status=pendente&ate=${encodeURIComponent(ate.toISOString())}`));
      this.atividades = r.dados;
      this.total = r.total ?? r.dados.length;
    } catch (e) {
      if (this.vida.encerrado(e)) return;
      this.falha = mensagemDeErro(e);
    }
  }

  private async mudar(a: Atividade, status: 'feita' | 'cancelada' | 'nao_compareceu') {
    if (!this.vida.vivo()) return;
    try {
      await this.vida.esperar(enviar('PATCH', `/atividades/${a.id}`, { status }));
      await this.carregar();
    } catch (e) {
      if (this.vida.encerrado(e)) return;
      await urbiVerso.alertar({ titulo: 'Não foi possível atualizar', mensagem: mensagemDeErro(e), tipo: 'erro' });
    }
  }

  private dia(iso: string) {
    const d = new Date(iso);
    const hoje = new Date();
    const amanha = new Date(Date.now() + 86400e3);
    const mesmo = (x: Date, y: Date) => x.toDateString() === y.toDateString();
    if (d < new Date(hoje.toDateString())) return 'Atrasadas';
    if (mesmo(d, hoje)) return 'Hoje';
    if (mesmo(d, amanha)) return 'Amanhã';
    return d.toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: '2-digit' });
  }

  /** Um botão por item (princípio 14): Feito; cliente, não compareceu e cancelar no "Mais". */
  private acoes(a: Atividade) {
    const mais: Acao[] = [];
    if (a.contato_id) mais.push({ rotulo: 'Abrir cliente', icone: 'fa-solid fa-user', sub: `/clientes/${a.contato_id}` });
    if (a.tipo === 'visita') mais.push({ rotulo: 'Não veio', icone: 'fa-solid fa-user-xmark', aoEscolher: () => this.mudar(a, 'nao_compareceu') });
    mais.push({ rotulo: 'Cancelar', icone: 'fa-solid fa-xmark', perigo: true, aoEscolher: () => this.mudar(a, 'cancelada') });
    return acoesComMais({ rotulo: 'Feito', icone: 'fa-solid fa-check', aoEscolher: () => this.mudar(a, 'feita') }, mais);
  }

  private item(a: Atividade) {
    const quando = `${new Date(a.quando).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })} · ${ROTULO_TIPO_ATIVIDADE[a.tipo]}: ${a.titulo}`;
    const quem = `${a.contato_nome ?? 'sem cliente'}${a.imovel_codigo ? ` · ${a.imovel_codigo}` : ''}${a.local ? ` · ${a.local}` : ''}`;
    // Mesmo padrão de Imóveis (#180): `truncar` nas duas linhas e `expandir` no stack, que deixa a prosa encolher
    // ao lado do botão; sem isso o título longo era cortado no celular sem "…". O texto inteiro fica no `title`.
    return html`<urbi-linha justificar="entre" quebrar>
      <urbi-stack expandir>
        <urbi-prosa truncar title=${quando}>${quando}</urbi-prosa>
        <urbi-prosa papel="secundario" truncar title=${quem}>${quem}</urbi-prosa>
      </urbi-stack>
      ${this.acoes(a)}
    </urbi-linha>`;
  }

  render() {
    const banner = this.falha
      ? html`<urbi-banner variante="erro">
          ${this.falha}
          <urbi-botao slot="acao" variante="secundario" @click=${() => this.carregar()}>Tentar de novo</urbi-botao>
        </urbi-banner>`
      : '';
    // Falha ao recarregar mantém a lista que já estava na tela.
    if (this.falha && !this.atividades) return banner;
    if (!this.atividades) return html`<urbi-loading></urbi-loading>`;
    if (!this.atividades.length) {
      const vazio = estadoTela('vazio', {
        icone: 'fa-solid fa-calendar-check',
        mensagem: 'Nada marcado para hoje',
        submensagem: 'Ligações, visitas e reuniões marcadas pela ficha de cada cliente aparecem aqui, com a hora.',
        exemplo: ['15h visita com João, Rua das Flores'],
        acoes: [{ rotulo: 'Agendar visita', icone: 'fa-solid fa-calendar-plus', aoEscolher: () => urbiVerso.navegarSub('/clientes') }],
      });
      return this.falha ? html`<urbi-stack>${banner}${vazio}</urbi-stack>` : vazio;
    }
    const grupos = new Map<string, Atividade[]>();
    for (const a of this.atividades) grupos.set(this.dia(a.quando), [...(grupos.get(this.dia(a.quando)) ?? []), a]);
    return html`<urbi-stack>
      ${banner}
      ${this.total > this.atividades.length
        ? html`<urbi-banner variante="alerta">Mostrando ${this.atividades.length} de ${this.total} pendências. Conclua ou cancele as atrasadas para ver as demais.</urbi-banner>`
        : ''}
      ${[...grupos].map(
        ([dia, itens]) => html`<urbi-card titulo=${dia} icone=${dia === 'Atrasadas' ? 'fa-solid fa-triangle-exclamation' : 'fa-solid fa-calendar-day'}>
          <urbi-lista separador .itens=${itens} .render_item=${(a: Atividade) => this.item(a)}></urbi-lista>
        </urbi-card>`,
      )}
    </urbi-stack>`;
  }
}
