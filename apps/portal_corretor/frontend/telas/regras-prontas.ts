import { LitElement, html, nothing } from 'lit';
import { customElement, state } from 'lit/decorators.js';
import { live } from 'lit/directives/live.js';
import type { UrbiVersoAPI } from '@urbiverso/sdk';
import { chamarApi, enviar, gesto, mensagemDeErro } from '../apoio.js';
import { linhaDoDisparo } from '../../comum/automacao';
import { celular } from '../moldura.js';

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
export const AVISO_DESLIGADA = 'Desligada. Nada novo será criado; o que já foi criado continua no Início.';

// Ajustes › Avisos, "Regras prontas" (#284, P21-Ajustes-Regras-prontas): as cinco
// regras fixas, cada uma com o interruptor, o número (dias ou horas) quando a regra tem um e a linha do
// último disparo. O interruptor e as setas do número gravam na hora; o número digitado, ao sair do campo ou no Enter
// (`PUT /automacoes/:chave`); a resposta é a regra relida.
@customElement('pc-regras-prontas')
export class PcRegrasProntas extends LitElement {
  @state() private regras: RegraTela[] | null = null;
  @state() private falha: string | null = null;
  /** A regra que grava pelo interruptor: enquanto isso, todos os controles ficam desabilitados. */
  @state() private gravando: string | null = null;
  /** O que está sendo digitado, por regra, até sair do campo (`null`: campo esvaziado). */
  private readonly digitado = new Map<string, number | null>();
  /** O último número mandado gravar, por regra, até a resposta: o campo o exibe e não é desabilitado. */
  private readonly enviado = new Map<string, number>();
  /** Uma gravação por vez, na ordem dos gestos. */
  private fila: Promise<unknown> = Promise.resolve();
  /** A conta em que a seção nasceu: trocada no meio, a resposta de A não vai para a tela de B. */
  private readonly vida = gesto();

  /** A linha muda de arranjo no celular: cruzar os 900 px redesenha. */
  private largura: MediaQueryList | undefined;
  private readonly aoMudarLargura = () => {
    // O campo é recriado no outro arranjo e perde o foco: grava antes o que foi digitado.
    this.gravarDigitados();
    this.requestUpdate();
  };

  connectedCallback() {
    super.connectedCallback();
    this.largura = window.matchMedia?.('(max-width: 900px)');
    this.largura?.addEventListener('change', this.aoMudarLargura);
    void this.carregar();
  }

  disconnectedCallback() {
    this.largura?.removeEventListener('change', this.aoMudarLargura);
    // Sair da tela com número digitado também grava (o `focusout` da remoção pode não vir).
    this.gravarDigitados();
    super.disconnectedCallback();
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

  private alterar(regra: RegraTela, ativa: boolean) {
    if (!this.vida.vivo() || this.gravando) return;
    this.gravarDigitados();
    this.gravando = regra.chave;
    this.enfileirar(async () => {
      try {
        await this.gravar(regra.chave, { ativa });
      } finally {
        this.gravando = null;
      }
    });
  }

  /** O número digitado vira gravação, uma vez só: o Enter e a saída do campo que vem depois não gravam duas. */
  private gravarNumero(chave: string) {
    const valor = this.digitado.get(chave);
    if (valor === undefined) return;
    this.digitado.delete(chave);
    this.requestUpdate();
    // Esvaziado ou igual ao que já vale: nada a gravar, e o campo volta a exibir o que vale.
    if (valor === null || valor === this.vigente(chave)) return;
    this.enviado.set(chave, valor);
    this.enfileirar(async () => {
      // Um número mais novo da mesma regra já está na fila: só ele é gravado.
      if (this.enviado.get(chave) !== valor) return;
      await this.gravar(chave, { dias: valor }, () => {
        if (this.enviado.get(chave) === valor) this.enviado.delete(chave);
      });
    });
  }

  private gravarDigitados() {
    for (const chave of [...this.digitado.keys()]) this.gravarNumero(chave);
  }

  private vigente(chave: string): number | null {
    return this.enviado.get(chave) ?? this.regras?.find((r) => r.chave === chave)?.dias ?? null;
  }

  private enfileirar(passo: () => Promise<void>) {
    this.fila = this.fila.catch(() => undefined).then(passo);
  }

  /** `respondido` roda com a resposta ou a falha, antes de a tela redesenhar. */
  private async gravar(chave: string, corpo: { ativa?: boolean; dias?: number }, respondido?: () => void) {
    // A conta pode ter sido trocada enquanto esperava a vez.
    if (!this.vida.vivo()) return;
    try {
      const nova = (await this.vida.esperar(enviar('PUT', `/automacoes/${chave}`, corpo))) as RegraTela;
      respondido?.();
      this.regras = (this.regras ?? []).map((r) => (r.chave === nova.chave ? nova : r));
      window.dispatchEvent(new CustomEvent('pc-ajustes-mudou'));
    } catch (e) {
      if (this.vida.encerrado(e)) return;
      respondido?.();
      this.requestUpdate();
      await urbiVerso.alertar({ titulo: 'Não foi possível salvar a regra', mensagem: mensagemDeErro(e), tipo: 'erro' });
      // A tela volta ao que está gravado (o interruptor ou o número que não salvou). Os valores relidos são os
      // mesmos de antes do gesto, então só `live()` (que compara com o valor do primitivo, não com o último
      // render) faz o interruptor e o número voltarem a exibir o gravado: ver `numero` e `linha`.
      await this.carregar();
    }
  }

  private numero(regra: RegraTela) {
    if (!regra.unidade) return nothing;
    // "Visita marcada" desligada (#319, decisão (b) do dono): as horas não se guardam com a regra desligada
    // (desligar é pôr 0 no lembrete da conta), então o campo fica desabilitado até ligar de novo.
    const semNumero = !regra.ativa && regra.chave === 'visita_lembrete';
    const chave = regra.chave;
    const valor = this.digitado.has(chave) ? this.digitado.get(chave) : this.vigente(chave);
    // O primitivo emite a mudança a cada tecla, antes do `input` nativo. Digitação traz `inputType`; seta e
    // botõezinhos, não: esses gravam na hora. Onde o navegador não os distingue, grava ao sair do campo.
    return html`<urbi-linha>
      <urbi-input-numero label=${regra.unidade === 'horas' ? 'Horas antes' : regra.chave === 'proposta_vencendo' ? 'Dias antes' : 'Dias'} .valor=${live(valor)} .min=${regra.dias_min} .max=${regra.dias_max} .step=${1} ?desabilitado=${this.gravando !== null || semNumero}
        @urbi:input-numero-change=${(e: CustomEvent<{ valor: number | null }>) => this.digitado.set(chave, e.detail.valor)}
        @input=${(e: Event) => { if (!(e as InputEvent).inputType) this.gravarNumero(chave); }}
        @keydown=${(e: KeyboardEvent) => { if (e.key === 'Enter') this.gravarNumero(chave); }}
        @focusout=${() => this.gravarNumero(chave)}></urbi-input-numero>
    </urbi-linha>`;
  }

  private linha(regra: RegraTela) {
    const titulo = html`<urbi-prosa><strong>${regra.titulo}</strong></urbi-prosa>`;
    const texto = html`<urbi-prosa papel="secundario">${regra.descricao}</urbi-prosa>
      ${regra.ativa
        ? html`<urbi-prosa papel="dica">${linhaDoDisparo(regra.ultimo_disparo_em, regra.disparos_30d)}</urbi-prosa>`
        : html`<urbi-prosa papel="alerta">${AVISO_DESLIGADA}</urbi-prosa>`}`;
    const chave = html`<urbi-toggle .checked=${live(regra.ativa)} ?disabled=${this.gravando !== null} .ariaLabel=${`Ligar a regra ${regra.titulo}`}
      @urbi-toggle:change=${(e: CustomEvent<boolean>) => this.alterar(regra, e.detail)}></urbi-toggle>`;
    // No celular (R5-Ajustes-avisos) a descrição divide a linha só com a chave; o número vem embaixo.
    if (celular()) {
      return html`<urbi-stack>
        ${titulo}
        <urbi-linha justificar="entre" alinhar="inicio">
          <urbi-stack expandir>${texto}</urbi-stack>
          ${chave}
        </urbi-linha>
        ${this.numero(regra)}
      </urbi-stack>`;
    }
    return html`<urbi-linha justificar="entre" alinhar="centro" quebrar>
      <urbi-stack expandir>${titulo}${texto}</urbi-stack>
      <urbi-linha>${this.numero(regra)}${chave}</urbi-linha>
    </urbi-linha>`;
  }

  render() {
    if (this.falha) {
      return html`<urbi-banner variante="erro">
        ${this.falha}
        <urbi-botao slot="acao" pequeno variante="secundario" @click=${() => this.carregar()}>Tentar de novo</urbi-botao>
      </urbi-banner>`;
    }
    if (!this.regras) return html`<urbi-loading></urbi-loading>`;
    const ligadas = this.regras.filter((r) => r.ativa).length;
    return html`<urbi-card titulo=${`Regras prontas · ${ligadas} de ${this.regras.length} ligadas`} icone="fa-solid fa-bell">
      <urbi-stack>
        <urbi-prosa papel="secundario">Ligue o que quer que o app faça por você. Cada regra cria tarefas e avisos no Início.</urbi-prosa>
        ${this.regras.map((r) => this.linha(r))}
      </urbi-stack>
    </urbi-card>`;
  }
}
