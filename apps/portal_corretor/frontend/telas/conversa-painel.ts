import { html, LitElement } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import type { UrbiVersoAPI } from '@urbiverso/sdk';
import { chamarApi, enviar, gesto, mensagemDeErro } from '../apoio.js';
import { estadoDaFalha, estadoTela } from '../estados.js';
import './conversas.js';

declare const urbiVerso: UrbiVersoAPI;

// Painel da conversa de um cliente (aba Conversa da ficha, M2/P04): o mesmo topo, mensagens e compositor
// da tela Conversas (`pc-conversa-topo`, `pc-conversa-mensagens`, `pc-conversa-compositor`), sem lógica
// duplicada. Abrir não cria a conversa (`GET /conversas?contato_id=`; ela só nasce em "Iniciar conversa");
// abrir uma conversa que já existe a marca como lida (`PATCH /conversas/:id/lida`, feito por
// `carregarDetalhe` a pedido do `pc-conversa-topo`), como na tela Conversas. A contagem da aba só some depois
// que o servidor confirmou: o topo sobe `conversa-lida` nesse momento e a ficha escuta; este painel não avisa nada.
//
// Altura (ui.md § política única de slot): o painel é slotado direto no `urbi-abas` e se declara
// `papel-fill` com `[expandir]`, então a aba lhe dá a estrutura de coluna e a altura que sobra; dentro,
// um `urbi-stack expandir` empilha o topo (altura natural), as mensagens num `urbi-hospedeiro expandir`
// (enche o que sobra e rola por dentro) e o compositor (altura natural, no rodapé), como em /conversas.
// Isso vale no computador; no mobile (≤900px) o `[expandir]` volta à altura natural, o compositor não fica
// fixo e quem rola é um ancestral (ui.md, "Política mobile do fill": "No mobile o conteúdo sempre rola").

@customElement('pc-conversa-painel')
export class PcConversaPainel extends LitElement {
  @property({ type: Number }) contatoId = 0;
  @property({ type: String }) nome = '';
  @state() private conversaId: number | null = null;
  @state() private carregando = true;
  @state() private falha: unknown = null;
  @state() private iniciando = false;
  private readonly vida = gesto();

  createRenderRoot() {
    return this;
  }

  connectedCallback() {
    super.connectedCallback();
    // Widget que preenche (ui.md § Papéis de UI): declarado pelo próprio componente, como o `pc-clientes-quadro`.
    this.toggleAttribute('papel-fill', true);
    this.toggleAttribute('expandir', true);
    void this.carregar();
  }

  private async carregar() {
    this.carregando = true;
    this.falha = null;
    try {
      const r = (await this.vida.esperar(chamarApi(`/conversas?contato_id=${this.contatoId}`))) as { conversa: { id: number } | null };
      this.conversaId = r.conversa ? Number(r.conversa.id) : null;
    } catch (e) {
      if (this.vida.encerrado(e)) return;
      this.falha = e;
    } finally {
      if (this.vida.vivo()) this.carregando = false;
    }
  }

  private async iniciar() {
    if (this.iniciando) return;
    this.iniciando = true;
    try {
      const r = (await this.vida.esperar(enviar('POST', '/conversas', { contato_id: this.contatoId }))) as { conversa: { id: number } };
      this.conversaId = Number(r.conversa.id);
    } catch (e) {
      if (this.vida.encerrado(e)) return;
      await urbiVerso.alertar({ titulo: 'Não foi possível iniciar a conversa', mensagem: mensagemDeErro(e), tipo: 'erro' });
    } finally {
      if (this.vida.vivo()) this.iniciando = false;
    }
  }

  render() {
    if (this.carregando) return estadoTela('carregando');
    if (this.falha) return estadoDaFalha(this.falha, () => void this.carregar());
    if (this.conversaId === null) {
      return html`<urbi-stack>
        ${estadoTela('vazio', {
          icone: 'fa-regular fa-comments',
          mensagem: `Ainda não há conversa com ${this.nome || 'este cliente'}`,
          submensagem: 'As mensagens do Portal do Cliente aparecem aqui. WhatsApp entra quando a plataforma liberar.',
        })}
        <urbi-card titulo="Exemplo" icone="fa-regular fa-lightbulb">
          <urbi-prosa papel="dica">Exemplo: o cliente escreve pelo portal e a mensagem chega aqui; você responde ou deixa o Mensageiro atender.</urbi-prosa>
        </urbi-card>
        <urbi-linha justificar="centro">
          <urbi-botao icone="fa-regular fa-comments" ?carregando=${this.iniciando} @click=${() => void this.iniciar()}>Iniciar conversa</urbi-botao>
        </urbi-linha>
      </urbi-stack>`;
    }
    const id = this.conversaId;
    // `keyed` não é preciso: o painel é recriado a cada cliente (a ficha é `keyed` pelo contato).
    return html`<urbi-stack expandir>
      <pc-conversa-topo .conversaId=${id}></pc-conversa-topo>
      <urbi-hospedeiro expandir><pc-conversa-mensagens .conversaId=${id}></pc-conversa-mensagens></urbi-hospedeiro>
      <pc-conversa-compositor .conversaId=${id}></pc-conversa-compositor>
    </urbi-stack>`;
  }
}
