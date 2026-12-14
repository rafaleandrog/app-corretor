import { LitElement, html, nothing } from 'lit';
import { customElement, state } from 'lit/decorators.js';
import { live } from 'lit/directives/live.js';
import type { UrbiVersoAPI } from '@urbiverso/sdk';
import { chamarApi, enviar, gesto, mensagemDeErro } from '../apoio.js';
import { linhaDoDisparo } from '../../comum/automacao';

declare const urbiVerso: UrbiVersoAPI;

interface RegraTela {
  chave: string;
  titulo: string;
  descricao: string;
  ativa: boolean;
  dias: number | null;
  dias_min: number | null;
  dias_max: number | null;
  unidade: 'dias' | 'horas' | null;
  ultimo_disparo_em: string | null;
  disparos_30d: number;
}

/** Aviso da regra desligada (P21): o que já foi criado fica; nada novo nasce. */
export const AVISO_DESLIGADA = 'Desligada. Nada novo será criado; o que já foi criado continua no Hoje.';

// Ajustes › Funil e abordagens, seção "Regras prontas" (#284, P21-Ajustes-Regras-prontas): as cinco
// regras fixas, cada uma com o interruptor, o número (dias ou horas) quando a regra tem um e a linha do
// último disparo. Cada mudança grava na hora (`PUT /automacoes/:chave`); a resposta é a regra relida.
@customElement('pc-regras-prontas')
export class PcRegrasProntas extends LitElement {
  @state() private regras: RegraTela[] | null = null;
  @state() private falha: string | null = null;
  @state() private gravando: string | null = null;
  /** A conta em que a seção nasceu: trocada no meio, a resposta de A não vai para a tela de B. */
  private readonly vida = gesto();

  connectedCallback() {
    super.connectedCallback();
    void this.carregar();
  }

  private async carregar() {
    this.falha = null;
    try {
      const r = await this.vida.esperar(chamarApi('/automacoes'));
      this.regras = (r?.regras ?? []) as RegraTela[];
    } catch (e) {
      if (this.vida.encerrado(e)) return;
      this.falha = mensagemDeErro(e);
    }
  }

  private async alterar(regra: RegraTela, corpo: { ativa?: boolean; dias?: number }) {
    if (!this.vida.vivo()) return;
    // Uma gravação por vez: todos os controles (de todas as regras) ficam desabilitados enquanto ela corre,
    // então nenhuma mudança chega aqui no meio dela e nenhuma fica na tela sem ser gravada.
    if (this.gravando) return;
    this.gravando = regra.chave;
    try {
      const nova = (await this.vida.esperar(enviar('PUT', `/automacoes/${regra.chave}`, corpo))) as RegraTela;
      this.regras = (this.regras ?? []).map((r) => (r.chave === nova.chave ? nova : r));
    } catch (e) {
      if (this.vida.encerrado(e)) return;
      await urbiVerso.alertar({ titulo: 'Não foi possível salvar a regra', mensagem: mensagemDeErro(e), tipo: 'erro' });
      // A tela volta ao que está gravado (o interruptor ou o número que não salvou). Os valores relidos são os
      // mesmos de antes do gesto, então só `live()` (que compara com o valor do primitivo, não com o último
      // render) faz o interruptor e o número voltarem a exibir o gravado: ver `numero` e `linha`.
      await this.carregar();
    } finally {
      this.gravando = null;
    }
  }

  private numero(regra: RegraTela) {
    if (!regra.unidade) return nothing;
    // "Visita marcada" desligada (#319, decisão (b) do dono): as horas não se guardam com a regra desligada
    // (desligar é pôr 0 no lembrete da conta), então o campo fica desabilitado até ligar de novo.
    const semNumero = !regra.ativa && regra.chave === 'visita_lembrete';
    return html`<mi-linha>
      <mi-input-numero label=${regra.unidade === 'horas' ? 'Horas antes' : 'Dias'} .valor=${live(regra.dias)} .min=${regra.dias_min} .max=${regra.dias_max} .step=${1} ?desabilitado=${this.gravando !== null || semNumero}
        @urbi:input-numero-change=${(e: CustomEvent<{ valor: number | null }>) => {
          const v = e.detail.valor;
          if (v !== null && v !== regra.dias) void this.alterar(regra, { dias: v });
          // Campo esvaziado: nada a gravar, e o campo volta a exibir o número gravado.
          else if (v === null) (e.target as HTMLElement & { valor: number | null }).valor = regra.dias;
        }}></mi-input-numero>
      <mi-prosa papel="secundario">${regra.unidade}</mi-prosa>
    </mi-linha>`;
  }

  private linha(regra: RegraTela) {
    return html`<mi-linha justificar="entre" alinhar="centro" quebrar>
      <mi-stack expandir>
        <mi-prosa><strong>${regra.titulo}</strong></mi-prosa>
        <mi-prosa papel="secundario">${regra.descricao}</mi-prosa>
        ${regra.ativa
          ? html`<mi-prosa papel="dica">${linhaDoDisparo(regra.ultimo_disparo_em, regra.disparos_30d)}</mi-prosa>`
          : html`<mi-prosa papel="alerta">${AVISO_DESLIGADA}</mi-prosa>`}
      </mi-stack>
      <mi-linha>
        ${this.numero(regra)}
        <mi-toggle .checked=${live(regra.ativa)} ?disabled=${this.gravando !== null} .ariaLabel=${`Ligar a regra ${regra.titulo}`}
          @mi-toggle:change=${(e: CustomEvent<boolean>) => void this.alterar(regra, { ativa: e.detail })}></mi-toggle>
      </mi-linha>
    </mi-linha>`;
  }

  render() {
    if (this.falha) {
      return html`<mi-banner variante="erro">
        ${this.falha}
        <mi-botao slot="acao" pequeno variante="secundario" @click=${() => this.carregar()}>Tentar de novo</mi-botao>
      </mi-banner>`;
    }
    if (!this.regras) return html`<mi-loading></mi-loading>`;
    const ligadas = this.regras.filter((r) => r.ativa).length;
    return html`<mi-card titulo="Regras prontas" icone="fa-solid fa-bolt">
      <mi-stack>
        <mi-linha quebrar>
          <mi-badge cor="sucesso">${ligadas} de ${this.regras.length} ligadas</mi-badge>
        </mi-linha>
        <mi-prosa papel="secundario">Ligue o que quer que o app faça por você. Cada regra cria tarefas e avisos no Hoje.</mi-prosa>
        ${this.regras.map((r) => this.linha(r))}
      </mi-stack>
    </mi-card>`;
  }
}
