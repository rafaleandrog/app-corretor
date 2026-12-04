import { LitElement, css, html, nothing } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import { FRASES, LIMITE_MENSAGEM, mensagemDoLead, SAUDACAO_PADRAO } from '../../comum/atendente';
import { iconeBalao, iconeFechar } from './icones';

// Atendente do site na página pública (#294, referência M6g): a pílula "Perguntar" no canto inferior
// esquerdo (o direito é do botão fixo de WhatsApp, #291) e o painel da conversa (tela cheia no celular,
// 380 × 560 no canto no computador). Pergunta ao endereço de entrada da conta (`wh` `atendente_site`) e,
// para deixar o contato, ao do formulário da página (`formulario_lead`, com a `conversa`).
//
// A conversa vive só na memória da página: o id é `c-` + 16 caracteres aleatórios, e recarregar começa
// outra. Nada é gravado no navegador. CSS próprio e cores da página pública (sem token de tema).

export interface AtendentePagina {
  ligado: boolean;
  saudacao?: string | null;
  url: string | null;
}

interface ImovelCitado {
  codigo: string;
  titulo: string | null;
  preco_c: number | null;
  bairro: string | null;
  capa: string | null;
}

interface Fala {
  de: 'visitante' | 'atendente';
  texto: string;
  imoveis?: ImovelCitado[];
}

/** `c-` + 16 caracteres de `crypto.getRandomValues` (o formato que o webhook aceita). */
export function novaConversa(): string {
  const letras = 'abcdefghijklmnopqrstuvwxyz0123456789';
  const v = new Uint8Array(16);
  crypto.getRandomValues(v);
  return `c-${[...v].map((n) => letras[n % letras.length]).join('')}`;
}

const reais = (c: number | null | undefined) => (c ? (c / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 }) : 'Preço sob consulta');

@customElement('pc-atendente-site')
export class PcAtendenteSite extends LitElement {
  static styles = css`
    :host { font-family: inherit; color: var(--texto); }
    * { box-sizing: border-box; }
    .pilula { position: fixed; left: 16px; bottom: 16px; z-index: 6; height: 48px; padding: 0 18px; display: inline-flex; align-items: center; gap: 8px;
      border: 0; border-radius: 999px; background: var(--acento); color: var(--papel); font: inherit; font-size: 15px; font-weight: 700; cursor: pointer;
      box-shadow: 0 4px 12px var(--sombra); }
    .painel { position: fixed; inset: 0; z-index: 20; display: flex; flex-direction: column; background: var(--papel); }
    .cabeca { flex: none; display: flex; gap: 10px; align-items: flex-start; padding: 14px 16px; background: var(--acento); color: var(--papel); }
    .cabeca .quem { flex: 1; min-width: 0; }
    .cabeca .titulo { font-size: 16px; line-height: 20px; font-weight: 700; }
    .cabeca .linha { font-size: 12px; line-height: 17px; opacity: 0.9; }
    .cabeca .fechar { flex: none; width: 34px; height: 34px; border: 0; border-radius: 10px; background: color-mix(in srgb, white 16%, transparent); color: var(--papel);
      display: inline-flex; align-items: center; justify-content: center; cursor: pointer; }
    .falas { flex: 1; overflow-y: auto; display: flex; flex-direction: column; gap: 10px; padding: 16px; background: var(--fundo); }
    .bolha { max-width: 80%; padding: 10px 12px; border-radius: 12px; font-size: 14px; line-height: 20px; white-space: pre-line; overflow-wrap: anywhere; }
    .bolha.atendente { align-self: flex-start; background: var(--papel); border: 1px solid var(--linha); }
    .bolha.visitante { align-self: flex-end; background: var(--acento); color: var(--papel); }
    .bolha.escrevendo { color: var(--suave); }
    .bolha.erro { background: var(--erro-fundo); color: var(--erro-texto); border-color: transparent; }
    .mini { align-self: flex-start; width: min(304px, 80%); display: flex; gap: 10px; align-items: center; padding: 8px; background: var(--papel);
      border: 1px solid var(--linha); border-radius: 10px; color: inherit; text-decoration: none; }
    .mini img, .mini .sem-foto { flex: none; width: 64px; height: 48px; border-radius: 6px; object-fit: cover; background: var(--foto-vazia); }
    .mini .t { font-size: 13px; line-height: 16px; font-weight: 700; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .mini .b { font-size: 12px; line-height: 15px; color: var(--suave); }
    .mini .p { font-size: 13px; line-height: 16px; font-weight: 700; color: var(--acento); }
    .mini > div { min-width: 0; }
    .contato { align-self: stretch; display: grid; gap: 8px; padding: 12px; background: var(--papel); border: 1px solid var(--linha); border-radius: 12px; font-size: 14px; }
    .contato label { display: grid; gap: 4px; font-weight: 600; font-size: 13px; }
    .contato label.marcar { display: flex; gap: 8px; align-items: flex-start; font-weight: 400; }
    .contato input[type='text'], .contato input[type='tel'] { font: inherit; height: 36px; padding: 0 12px; border: 1px solid var(--borda-campo); border-radius: 10px; width: 100%; }
    .contato .escondido { position: absolute; left: -10000px; width: 1px; height: 1px; overflow: hidden; }
    .rodape { flex: none; display: grid; gap: 10px; padding: 12px 16px 16px; background: var(--papel); border-top: 1px solid var(--linha); }
    .rodape form { display: flex; gap: 8px; }
    .rodape input { flex: 1; min-width: 0; height: 36px; padding: 0 12px; font: inherit; font-size: 14px; border: 1px solid var(--borda-campo); border-radius: 10px; background: var(--papel); color: var(--texto); }
    .rodape input:focus { outline: none; border-color: var(--acento); }
    .botao { display: inline-flex; align-items: center; justify-content: center; gap: 6px; height: 36px; padding: 0 16px; border-radius: 10px; border: 1px solid var(--acento);
      background: var(--acento); color: var(--papel); font: inherit; font-size: 14px; font-weight: 700; cursor: pointer; }
    .botao.contorno { background: var(--papel); color: var(--acento); height: 34px; }
    .botao[disabled] { opacity: 0.6; cursor: default; }
    @media (min-width: 720px) {
      .painel { inset: auto auto 16px 16px; width: 380px; height: 560px; max-height: calc(100vh - 32px); border-radius: 14px; overflow: hidden;
        border: 1px solid var(--linha); box-shadow: 0 12px 32px var(--sombra); }
    }
  `;

  @property({ attribute: false }) atendente: AtendentePagina | null = null;
  /** Nome do corretor ("Assistente de {nome}", "Quero falar com {nome}"). */
  @property() nome = '';
  /** Endereço do formulário da página (`formulario_lead`), para o contato deixado no painel. */
  @property({ attribute: false }) urlFormulario: string | null = null;
  /** Na ficha do imóvel, o código (vai como `imovel_codigo`). */
  @property({ attribute: false }) imovelCodigo: string | null = null;
  /** Endereço da ficha pública de um imóvel (para os mini cartões). */
  @property({ attribute: false }) urlImovel: (codigo: string) => string = () => '#';

  @state() private aberto = false;
  @state() private falas: Fala[] = [];
  @state() private enviando = false;
  @state() private texto = '';
  @state() private pedirContato = false;
  @state() private contatoEnviado: { ok: boolean; texto: string } | null = null;
  @state() private enviandoContato = false;
  private conversa = novaConversa();

  private get saudacao() {
    return this.atendente?.saudacao?.trim() || SAUDACAO_PADRAO;
  }

  private async abrir() {
    this.aberto = true;
    await this.updateComplete;
    this.renderRoot.querySelector<HTMLInputElement>('.rodape input')?.focus();
  }

  private async fechar() {
    this.aberto = false;
    await this.updateComplete;
    this.renderRoot.querySelector<HTMLButtonElement>('.pilula')?.focus();
  }

  private async rolar() {
    await this.updateComplete;
    const caixa = this.renderRoot.querySelector('.falas');
    if (caixa) caixa.scrollTop = caixa.scrollHeight;
  }

  private ultimaPergunta() {
    return [...this.falas].reverse().find((f) => f.de === 'visitante')?.texto ?? '';
  }

  private async perguntar(ev: Event) {
    ev.preventDefault();
    const mensagem = this.texto.trim().slice(0, LIMITE_MENSAGEM);
    const url = this.atendente?.url;
    if (!mensagem || !url || this.enviando) return;
    // O histórico vai sem a pergunta nova (o servidor junta) e só com o que foi dito de verdade.
    const historico = this.falas.map((f) => ({ de: f.de, texto: f.texto.slice(0, LIMITE_MENSAGEM) }));
    this.falas = [...this.falas, { de: 'visitante', texto: mensagem }];
    this.texto = '';
    this.enviando = true;
    void this.rolar();
    const corpo: Record<string, unknown> = { conversa: this.conversa, mensagem };
    if (historico.length) corpo.historico = historico;
    if (this.imovelCodigo) corpo.imovel_codigo = this.imovelCodigo;
    try {
      const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) });
      const dados = await r.json().catch(() => ({}));
      if (r.status === 429) this.falas = [...this.falas, { de: 'atendente', texto: FRASES.muitasPerguntas }];
      else if (!r.ok || typeof dados.resposta !== 'string') this.falas = [...this.falas, { de: 'atendente', texto: dados.mensagem || 'Não consegui responder agora. Tente de novo.' }];
      else {
        this.falas = [...this.falas, { de: 'atendente', texto: dados.resposta, imoveis: Array.isArray(dados.imoveis) ? dados.imoveis : [] }];
        if (dados.sugerir_contato || dados.pausado) this.pedirContato = true;
      }
    } catch {
      this.falas = [...this.falas, { de: 'atendente', texto: 'Não consegui responder agora. Tente de novo.' }];
    } finally {
      this.enviando = false;
      void this.rolar();
    }
  }

  private async deixarContato(ev: Event) {
    ev.preventDefault();
    if (!this.urlFormulario || this.enviandoContato) return;
    const form = ev.target as HTMLFormElement;
    const campos = new FormData(form);
    const corpo: Record<string, unknown> = {
      consentimento: campos.get('consentimento') === 'sim',
      conversa: this.conversa,
      mensagem: mensagemDoLead(this.ultimaPergunta() || 'quer falar com você'),
    };
    for (const k of ['nome', 'telefone', 'site']) {
      const v = String(campos.get(k) ?? '').trim();
      if (v) corpo[k] = v;
    }
    if (this.imovelCodigo) corpo.imovel_codigo = this.imovelCodigo;
    this.enviandoContato = true;
    this.contatoEnviado = null;
    try {
      const r = await fetch(this.urlFormulario, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) });
      const dados = await r.json().catch(() => ({}));
      if (r.ok) this.contatoEnviado = { ok: true, texto: `Pronto! ${this.nome} vai falar com você em breve.` };
      else this.contatoEnviado = { ok: false, texto: (Array.isArray(dados.detalhes) ? dados.detalhes.join(' ') : '') || dados.mensagem || 'Não foi possível enviar agora. Tente de novo.' };
    } catch {
      this.contatoEnviado = { ok: false, texto: 'Sem conexão. Tente de novo em instantes.' };
    } finally {
      this.enviandoContato = false;
      void this.rolar();
    }
  }

  private mini(i: ImovelCitado) {
    return html`<a class="mini" href=${this.urlImovel(i.codigo)}>
      ${i.capa ? html`<img src=${i.capa} alt="" loading="lazy" />` : html`<span class="sem-foto"></span>`}
      <div><div class="t">${i.titulo ?? i.codigo}</div>${i.bairro ? html`<div class="b">${i.bairro}</div>` : nothing}<div class="p">${reais(i.preco_c)}</div></div>
    </a>`;
  }

  private formularioContato() {
    if (!this.pedirContato || !this.urlFormulario) return nothing;
    if (this.contatoEnviado?.ok) return html`<div class="bolha atendente" role="status">${this.contatoEnviado.texto}</div>`;
    return html`<form class="contato" @submit=${(e: Event) => this.deixarContato(e)}>
      <label>Nome <input type="text" name="nome" required maxlength="120" autocomplete="name" /></label>
      <label>WhatsApp ou telefone <input type="tel" name="telefone" required inputmode="tel" autocomplete="tel" maxlength="20" placeholder="(61) 99999-9999" /></label>
      <label class="escondido" aria-hidden="true">Site <input type="text" name="site" tabindex="-1" autocomplete="off" /></label>
      <label class="marcar"><input type="checkbox" name="consentimento" value="sim" required /> Autorizo ${this.nome} a entrar em contato comigo sobre imóveis.</label>
      ${this.contatoEnviado ? html`<div class="bolha erro" role="alert">${this.contatoEnviado.texto}</div>` : nothing}
      <div><button class="botao" type="submit" ?disabled=${this.enviandoContato}>${this.enviandoContato ? 'Enviando…' : 'Enviar contato'}</button></div>
    </form>`;
  }

  render() {
    if (!this.atendente?.ligado || !this.atendente.url) return nothing;
    if (!this.aberto) {
      return html`<button class="pilula" type="button" aria-label="Perguntar ao assistente" @click=${() => this.abrir()}>${iconeBalao()}Perguntar</button>`;
    }
    return html`<div class="painel" role="dialog" aria-modal="true" aria-label=${`Assistente de ${this.nome}`} @keydown=${(e: KeyboardEvent) => e.key === 'Escape' && this.fechar()}>
      <div class="cabeca">
        <div class="quem">
          <div class="titulo">Assistente de ${this.nome}</div>
          <div class="linha">Respostas automáticas sobre os imóveis desta página. Não escreva dados pessoais aqui.</div>
        </div>
        <button class="fechar" type="button" aria-label="Fechar" @click=${() => this.fechar()}>${iconeFechar()}</button>
      </div>
      <div class="falas" aria-live="polite">
        <div class="bolha atendente">${this.saudacao}</div>
        ${this.falas.map((f) => html`<div class="bolha ${f.de}">${f.texto}</div>${(f.imoveis ?? []).map((i) => this.mini(i))}`)}
        ${this.enviando ? html`<div class="bolha atendente escrevendo">Escrevendo…</div>` : nothing}
        ${this.formularioContato()}
      </div>
      <div class="rodape">
        <form @submit=${(e: Event) => this.perguntar(e)}>
          <input type="text" aria-label="Escreva sua pergunta" placeholder="Escreva sua pergunta" maxlength=${LIMITE_MENSAGEM} .value=${this.texto}
            @input=${(e: Event) => (this.texto = (e.target as HTMLInputElement).value)} />
          <button class="botao" type="submit" ?disabled=${this.enviando || !this.texto.trim()}>Enviar</button>
        </form>
        ${this.urlFormulario
          ? html`<button class="botao contorno" type="button" @click=${() => {
              this.pedirContato = true;
              void this.rolar();
            }}>Quero falar com ${this.nome}</button>`
          : nothing}
      </div>
    </div>`;
  }
}
