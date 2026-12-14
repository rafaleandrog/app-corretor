import { LitElement, html, nothing } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import type { UrbiVersoAPI } from '@urbiverso/sdk';
import { LIMITE_RESPOSTA, MAXIMO_PERGUNTAS, type ParPergunta } from '../../comum/atendente';
import { chamarApi, enviar, gesto, mensagemDeErro } from '../apoio.js';
import { irParaComQuery } from '../criar.js';

declare const urbiVerso: UrbiVersoAPI;

const BASE = '/agentes/atendente_site';

/** Uma fala de uma conversa, como `GET /agentes/atendente_site/conversas/:conversa` a devolve. */
interface Fala {
  pergunta: string;
  resposta: string | null;
  ocorrido_em: string;
  sem_resposta: boolean;
}

/** O resultado do "Testar" (`POST /agentes/atendente_site/testar`). */
interface Teste {
  disponivel: boolean;
  resposta: string;
  sem_resposta: boolean;
  imoveis: { codigo?: string; titulo?: string }[];
}

export const FRASE_SAUDACAO = 'A primeira frase que o visitante vê ao abrir o Atendente na sua Página.';
export const FRASE_PERGUNTAS = 'Perguntas que você já sabe responder (financiamento, documentos, horários). O Atendente usa estas respostas antes de tudo.';
export const FRASE_TESTAR = 'Pergunte como um visitante. O teste usa as perguntas desta tela, mesmo antes de salvar; não grava nada e não conta no limite do dia.';

/**
 * Ajustes do Atendente do site (#330), no detalhe de Ajustes › Agentes: a saudação e as perguntas
 * respondidas (`GET/PUT /agentes/atendente_site/ajustes`) e o "Testar" (`POST .../testar`), que pergunta
 * como um visitante, com as perguntas ainda não salvas.
 */
@customElement('pc-atendente-ajustes')
export class PcAtendenteAjustes extends LitElement {
  @state() private carregado = false;
  @state() private falha: string | null = null;
  @state() private saudacao = '';
  @state() private saudacaoPadrao = '';
  @state() private perguntas: ParPergunta[] = [];
  /** O que está gravado, para saber se há o que salvar. */
  private gravado = '';
  @state() private salvando = false;
  @state() private pergunta = '';
  @state() private testando = false;
  @state() private teste: Teste | null = null;
  private readonly vida = gesto();

  connectedCallback() {
    super.connectedCallback();
    void this.carregar();
  }

  private retrato() {
    return JSON.stringify({ s: this.saudacao.trim(), p: this.perguntasPreenchidas() });
  }

  private perguntasPreenchidas() {
    return this.perguntas.map((p) => ({ pergunta: p.pergunta.trim(), resposta: p.resposta.trim() })).filter((p) => p.pergunta || p.resposta);
  }

  private aplicar(r: { saudacao: string | null; saudacao_padrao: string; perguntas: ParPergunta[] }) {
    this.saudacao = r.saudacao ?? '';
    this.saudacaoPadrao = r.saudacao_padrao ?? '';
    this.perguntas = (r.perguntas ?? []).map((p) => ({ ...p }));
    this.gravado = this.retrato();
  }

  private async carregar() {
    this.falha = null;
    try {
      this.aplicar(await this.vida.esperar(chamarApi(`${BASE}/ajustes`)));
      this.carregado = true;
    } catch (e) {
      if (this.vida.encerrado(e)) return;
      this.falha = mensagemDeErro(e);
    }
  }

  private mudarPergunta(i: number, campo: keyof ParPergunta, valor: string) {
    this.perguntas = this.perguntas.map((p, j) => (j === i ? { ...p, [campo]: valor } : p));
  }

  private async salvar() {
    if (this.salvando || !this.vida.vivo()) return;
    this.salvando = true;
    try {
      const r = await this.vida.esperar(enviar('PUT', `${BASE}/ajustes`, { saudacao: this.saudacao, perguntas: this.perguntasPreenchidas() }));
      this.aplicar(r);
      urbiVerso.notificar('Atendente atualizado. A Página no ar já usa as respostas novas.', 'sucesso');
    } catch (e) {
      if (this.vida.encerrado(e)) return;
      await urbiVerso.alertar({ titulo: 'Não foi possível salvar', mensagem: mensagemDeErro(e), tipo: 'erro' });
    } finally {
      this.salvando = false;
    }
  }

  private async testar() {
    const mensagem = this.pergunta.trim();
    if (!mensagem || this.testando || !this.vida.vivo()) return;
    this.testando = true;
    this.teste = null;
    try {
      this.teste = await this.vida.esperar(enviar('POST', `${BASE}/testar`, { mensagem, perguntas: this.perguntasPreenchidas() }));
    } catch (e) {
      if (this.vida.encerrado(e)) return;
      await urbiVerso.alertar({ titulo: 'Não foi possível testar', mensagem: mensagemDeErro(e), tipo: 'erro' });
    } finally {
      this.testando = false;
    }
  }

  private cartaoPerguntas() {
    const mudou = this.retrato() !== this.gravado;
    return html`<mi-card titulo="Saudação e perguntas" icone="fa-solid fa-comment-dots">
      <mi-stack>
        <mi-textarea label="Saudação" rows="2" valor=${this.saudacao} placeholder=${this.saudacaoPadrao}
          erro=${this.saudacao.trim().length > 200 ? 'Até 200 caracteres.' : ''}
          @urbi:input-change=${(e: CustomEvent) => (this.saudacao = String(e.detail.valor ?? ''))}></mi-textarea>
        <mi-prosa papel="dica">${FRASE_SAUDACAO} Em branco, vale a padrão.</mi-prosa>
        <mi-prosa papel="secao">Perguntas respondidas (${this.perguntas.length} de ${MAXIMO_PERGUNTAS})</mi-prosa>
        <mi-prosa papel="dica">${FRASE_PERGUNTAS}</mi-prosa>
        ${this.perguntas.map(
          (p, i) => html`<mi-stack>
            <mi-linha alinhar="fim">
              <mi-input expandir label=${`Pergunta ${i + 1}`} valor=${p.pergunta} placeholder="Ex.: Aceita financiamento?"
                @urbi:input-change=${(e: CustomEvent) => this.mudarPergunta(i, 'pergunta', String(e.detail.valor ?? ''))}></mi-input>
              <mi-botao variante="texto" icone="fa-solid fa-trash" .ariaLabel=${`Tirar a pergunta ${i + 1}`}
                @click=${() => (this.perguntas = this.perguntas.filter((_, j) => j !== i))}></mi-botao>
            </mi-linha>
            <mi-textarea label="Resposta" rows="2" valor=${p.resposta}
              erro=${p.resposta.trim().length > LIMITE_RESPOSTA ? `Até ${LIMITE_RESPOSTA} caracteres.` : ''}
              @urbi:input-change=${(e: CustomEvent) => this.mudarPergunta(i, 'resposta', String(e.detail.valor ?? ''))}></mi-textarea>
          </mi-stack>`,
        )}
        <mi-linha justificar="entre" quebrar>
          <mi-botao variante="secundario" icone="fa-solid fa-plus" ?desabilitado=${this.perguntas.length >= MAXIMO_PERGUNTAS}
            @click=${() => (this.perguntas = [...this.perguntas, { pergunta: '', resposta: '' }])}>Adicionar pergunta</mi-botao>
          <mi-botao icone="fa-solid fa-check" ?desabilitado=${!mudou} ?carregando=${this.salvando} @click=${() => void this.salvar()}>Salvar</mi-botao>
        </mi-linha>
      </mi-stack>
    </mi-card>`;
  }

  private cartaoTestar() {
    const t = this.teste;
    return html`<mi-card titulo="Testar" icone="fa-solid fa-flask">
      <mi-stack>
        <mi-prosa papel="dica">${FRASE_TESTAR}</mi-prosa>
        <mi-linha alinhar="fim">
          <mi-input expandir label="Pergunta de teste" valor=${this.pergunta} placeholder="Ex.: Tem apartamento de 3 quartos no Sudoeste?"
            @urbi:input-change=${(e: CustomEvent) => (this.pergunta = String(e.detail.valor ?? ''))}></mi-input>
          <mi-botao variante="secundario" icone="fa-solid fa-paper-plane" ?desabilitado=${!this.pergunta.trim()} ?carregando=${this.testando}
            @click=${() => void this.testar()}>Testar</mi-botao>
        </mi-linha>
        ${t
          ? html`<mi-stack>
              <mi-prosa papel="secao">Resposta do Atendente</mi-prosa>
              <mi-prosa>${t.resposta}</mi-prosa>
              <mi-linha quebrar>
                ${!t.disponivel ? html`<mi-badge cor="alerta">IA indisponível</mi-badge>` : nothing}
                ${t.sem_resposta ? html`<mi-badge cor="alerta">Sem resposta nas fontes: vale cadastrar a pergunta acima</mi-badge>` : nothing}
                ${t.imoveis.map((i) => html`<mi-badge cor="info">${[i.codigo, i.titulo].filter(Boolean).join(' · ')}</mi-badge>`)}
              </mi-linha>
            </mi-stack>`
          : nothing}
      </mi-stack>
    </mi-card>`;
  }

  render() {
    if (this.falha) {
      return html`<mi-banner variante="erro">Não deu para carregar os ajustes do Atendente. ${this.falha}
        <mi-botao slot="acao" variante="secundario" @click=${() => void this.carregar()}>Tentar de novo</mi-botao></mi-banner>`;
    }
    if (!this.carregado) return html`<mi-card titulo="Saudação e perguntas"><mi-loading></mi-loading></mi-card>`;
    return html`<mi-stack>${this.cartaoPerguntas()}${this.cartaoTestar()}</mi-stack>`;
  }
}

/**
 * Uma conversa do Atendente (#330): as falas, na ordem, e, quando o visitante virou cliente, o atalho para a
 * ficha dele. Abre no detalhe do Atendente ao tocar numa linha de "Conversas recentes".
 */
@customElement('pc-atendente-conversa')
export class PcAtendenteConversa extends LitElement {
  @property({ attribute: false }) conversa = '';
  @property({ attribute: false }) contato: { id: number; nome: string } | null = null;
  @property({ attribute: false }) aoFechar: () => void = () => {};
  @state() private falas: Fala[] | null = null;
  @state() private falha: string | null = null;
  private readonly vida = gesto();

  connectedCallback() {
    super.connectedCallback();
    void this.carregar();
  }

  private async carregar() {
    this.falha = null;
    try {
      const r = await this.vida.esperar(chamarApi(`${BASE}/conversas/${encodeURIComponent(this.conversa)}`));
      this.falas = (r?.falas ?? []) as Fala[];
    } catch (e) {
      if (this.vida.encerrado(e)) return;
      this.falha = mensagemDeErro(e);
    }
  }

  render() {
    const c = this.contato;
    return html`<mi-card titulo=${c ? `Conversa com ${c.nome}` : 'Conversa com um visitante'} icone="fa-solid fa-comments">
      <span slot="acoes"><mi-botao variante="texto" icone="fa-solid fa-xmark" @click=${() => this.aoFechar()}>Fechar</mi-botao></span>
      <mi-stack>
        ${this.falha
          ? html`<mi-prosa papel="alerta">Não deu para abrir a conversa. ${this.falha}</mi-prosa>`
          : this.falas === null
            ? html`<mi-loading></mi-loading>`
            : html`<mi-lista separador .itens=${this.falas} .render_item=${(f: Fala) => html`<mi-stack>
                  <mi-linha justificar="entre"><mi-prosa><strong>Visitante:</strong> ${f.pergunta}</mi-prosa>
                    <mi-prosa papel="secundario">${new Date(f.ocorrido_em).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}</mi-prosa></mi-linha>
                  <mi-prosa papel="secundario"><strong>Atendente:</strong> ${f.resposta ?? '—'}</mi-prosa>
                  ${f.sem_resposta ? html`<mi-linha><mi-badge cor="alerta">Sem resposta nas fontes</mi-badge></mi-linha>` : nothing}
                </mi-stack>`}></mi-lista>`}
        ${c
          ? html`<mi-linha><mi-botao variante="secundario" icone="fa-solid fa-address-card" @click=${() => irParaComQuery(`/clientes?item=${c.id}`)}>Abrir a ficha de ${c.nome}</mi-botao></mi-linha>`
          : nothing}
      </mi-stack>
    </mi-card>`;
  }
}
