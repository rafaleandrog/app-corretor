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
    return html`<urbi-card titulo="Saudação e perguntas" icone="fa-solid fa-comment-dots">
      <urbi-stack>
        <urbi-textarea label="Saudação" rows="2" valor=${this.saudacao} placeholder=${this.saudacaoPadrao}
          erro=${this.saudacao.trim().length > 200 ? 'Até 200 caracteres.' : ''}
          @urbi:input-change=${(e: CustomEvent) => (this.saudacao = String(e.detail.valor ?? ''))}></urbi-textarea>
        <urbi-prosa papel="dica">${FRASE_SAUDACAO} Em branco, vale a padrão.</urbi-prosa>
        <urbi-prosa papel="secao">Perguntas respondidas (${this.perguntas.length} de ${MAXIMO_PERGUNTAS})</urbi-prosa>
        <urbi-prosa papel="dica">${FRASE_PERGUNTAS}</urbi-prosa>
        ${this.perguntas.map(
          (p, i) => html`<urbi-stack>
            <urbi-linha alinhar="fim">
              <urbi-input expandir label=${`Pergunta ${i + 1}`} valor=${p.pergunta} placeholder="Ex.: Aceita financiamento?"
                @urbi:input-change=${(e: CustomEvent) => this.mudarPergunta(i, 'pergunta', String(e.detail.valor ?? ''))}></urbi-input>
              <urbi-botao variante="texto" icone="fa-solid fa-trash" .ariaLabel=${`Tirar a pergunta ${i + 1}`}
                @click=${() => (this.perguntas = this.perguntas.filter((_, j) => j !== i))}></urbi-botao>
            </urbi-linha>
            <urbi-textarea label="Resposta" rows="2" valor=${p.resposta}
              erro=${p.resposta.trim().length > LIMITE_RESPOSTA ? `Até ${LIMITE_RESPOSTA} caracteres.` : ''}
              @urbi:input-change=${(e: CustomEvent) => this.mudarPergunta(i, 'resposta', String(e.detail.valor ?? ''))}></urbi-textarea>
          </urbi-stack>`,
        )}
        <urbi-linha justificar="entre" quebrar>
          <urbi-botao variante="secundario" icone="fa-solid fa-plus" ?desabilitado=${this.perguntas.length >= MAXIMO_PERGUNTAS}
            @click=${() => (this.perguntas = [...this.perguntas, { pergunta: '', resposta: '' }])}>Adicionar pergunta</urbi-botao>
          <urbi-botao icone="fa-solid fa-check" ?desabilitado=${!mudou} ?carregando=${this.salvando} @click=${() => void this.salvar()}>Salvar</urbi-botao>
        </urbi-linha>
      </urbi-stack>
    </urbi-card>`;
  }

  private cartaoTestar() {
    const t = this.teste;
    return html`<urbi-card titulo="Testar" icone="fa-solid fa-flask">
      <urbi-stack>
        <urbi-prosa papel="dica">${FRASE_TESTAR}</urbi-prosa>
        <urbi-linha alinhar="fim">
          <urbi-input expandir label="Pergunta de teste" valor=${this.pergunta} placeholder="Ex.: Tem apartamento de 3 quartos no Sudoeste?"
            @urbi:input-change=${(e: CustomEvent) => (this.pergunta = String(e.detail.valor ?? ''))}></urbi-input>
          <urbi-botao variante="secundario" icone="fa-solid fa-paper-plane" ?desabilitado=${!this.pergunta.trim()} ?carregando=${this.testando}
            @click=${() => void this.testar()}>Testar</urbi-botao>
        </urbi-linha>
        ${t
          ? html`<urbi-stack>
              <urbi-prosa papel="secao">Resposta do Atendente</urbi-prosa>
              <urbi-prosa>${t.resposta}</urbi-prosa>
              <urbi-linha quebrar>
                ${!t.disponivel ? html`<urbi-badge cor="alerta">IA indisponível</urbi-badge>` : nothing}
                ${t.sem_resposta ? html`<urbi-badge cor="alerta">Sem resposta nas fontes: vale cadastrar a pergunta acima</urbi-badge>` : nothing}
                ${t.imoveis.map((i) => html`<urbi-badge cor="info">${[i.codigo, i.titulo].filter(Boolean).join(' · ')}</urbi-badge>`)}
              </urbi-linha>
            </urbi-stack>`
          : nothing}
      </urbi-stack>
    </urbi-card>`;
  }

  render() {
    if (this.falha) {
      return html`<urbi-banner variante="erro">Não deu para carregar os ajustes do Atendente. ${this.falha}
        <urbi-botao slot="acao" variante="secundario" @click=${() => void this.carregar()}>Tentar de novo</urbi-botao></urbi-banner>`;
    }
    if (!this.carregado) return html`<urbi-card titulo="Saudação e perguntas"><urbi-loading></urbi-loading></urbi-card>`;
    return html`<urbi-stack>${this.cartaoPerguntas()}${this.cartaoTestar()}</urbi-stack>`;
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
    return html`<urbi-card titulo=${c ? `Conversa com ${c.nome}` : 'Conversa com um visitante'} icone="fa-solid fa-comments">
      <span slot="acoes"><urbi-botao variante="texto" icone="fa-solid fa-xmark" @click=${() => this.aoFechar()}>Fechar</urbi-botao></span>
      <urbi-stack>
        ${this.falha
          ? html`<urbi-prosa papel="alerta">Não deu para abrir a conversa. ${this.falha}</urbi-prosa>`
          : this.falas === null
            ? html`<urbi-loading></urbi-loading>`
            : html`<urbi-lista separador .itens=${this.falas} .render_item=${(f: Fala) => html`<urbi-stack>
                  <urbi-linha justificar="entre"><urbi-prosa><strong>Visitante:</strong> ${f.pergunta}</urbi-prosa>
                    <urbi-prosa papel="secundario">${new Date(f.ocorrido_em).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}</urbi-prosa></urbi-linha>
                  <urbi-prosa papel="secundario"><strong>Atendente:</strong> ${f.resposta ?? '—'}</urbi-prosa>
                  ${f.sem_resposta ? html`<urbi-linha><urbi-badge cor="alerta">Sem resposta nas fontes</urbi-badge></urbi-linha>` : nothing}
                </urbi-stack>`}></urbi-lista>`}
        ${c
          ? html`<urbi-linha><urbi-botao variante="secundario" icone="fa-solid fa-address-card" @click=${() => irParaComQuery(`/clientes?item=${c.id}`)}>Abrir a ficha de ${c.nome}</urbi-botao></urbi-linha>`
          : nothing}
      </urbi-stack>
    </urbi-card>`;
  }
}
