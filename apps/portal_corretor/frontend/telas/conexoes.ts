import { LitElement, html, nothing } from 'lit';
import { customElement, state } from 'lit/decorators.js';
import { live } from 'lit/directives/live.js';
import type { UrbiVersoAPI } from '@urbiverso/sdk';
import { chamarApi, data, dataHora, enviar, filtrosNaUrl, gesto, mensagemDeErro } from '../apoio';
import { fecharMenu } from '../visual.js';

declare const urbiVerso: UrbiVersoAPI;

interface Conexoes {
  /** Já houve conexão nesta conta: o botão diz "Reconectar" (#182, item 5). */
  ja_conectou?: boolean;
  instagram: { usuario: string | null; tipo_conta: string | null; conectado_em: string; token_expira_em: string | null; ultimo_erro: string | null } | null;
  disponivel: boolean;
  retorno: string;
}

const CHAVE_ESTADO = 'pc-instagram-state';

// Ajustes › Instagram e Canva (era Conexões; P12; bloco 8b, spec 9.2): o Instagram com o estado real, conectado pelo login do
// próprio Instagram (Conectar · Conectado com o tipo de conta e o que pode publicar · Testar publicação ·
// Desconectar); sem as credenciais da Meta na instância (#30), o cartão fica à vista, desligado e com o
// porquê. O WhatsApp mostra os 3 passos da conexão, desligados até o bloco 6 (D-119, D-78), e a Agenda
// a fase 6. A volta da Meta chega nesta tela com `?code=&state=`; o `state` gerado aqui confere a origem.

/** O que cada tipo de conta publica pelo app (stories pela API pedem conta Comercial). */
export const PODE_PUBLICAR = (tipo: string | null) =>
  tipo === 'BUSINESS' ? 'conta Comercial · pode publicar posts, carrosséis e stories' : 'conta de Criador · pode publicar posts e carrosséis (stories pedem conta Comercial)';
@customElement('pc-tela-conexoes')
export class PcTelaConexoes extends LitElement {
  @state() private dados: Conexoes | null = null;
  @state() private falha: string | null = null;
  @state() private ocupado = false;
  @state() private testando = false;
  /** Resultado do último "Testar publicação" nesta visita. */
  @state() private teste: { ok: boolean; texto: string } | null = null;
  /**
   * A conta em que a tela nasceu (a troca de conta a recria). Toda continuação passa por `vida.esperar`:
   * trocada a conta em qualquer await (confirmação aberta, envio em voo), o gesto termina em silêncio,
   * sem envio na conta nova (desconectar não leva id: sairia com o `X-Conta` dela), estado, aviso nem navegação.
   */
  private readonly vida = gesto();

  connectedCallback() {
    super.connectedCallback();
    void this.iniciar().catch((e) => {
      if (!this.vida.encerrado(e)) throw e;
    });
  }

  private async iniciar() {
    const q = new URLSearchParams(window.location.search);
    const code = q.get('code');
    if (code || q.get('error')) {
      let esperado: string | null = null;
      try {
        esperado = sessionStorage.getItem(CHAVE_ESTADO);
        sessionStorage.removeItem(CHAVE_ESTADO);
      } catch {
        esperado = null;
      }
      // Tira o código da barra de endereço (não fica no histórico nem é reaproveitado).
      // A seção (`?aba=instagram`) fica: sem ela, o próximo redesenho abriria a seção padrão.
      filtrosNaUrl(new URLSearchParams(q), {}, ['code', 'state', 'error', 'error_reason', 'error_description']);
      if (q.get('error')) {
        await this.vida.esperar(urbiVerso.alertar({ titulo: 'Conexão cancelada', mensagem: 'O Instagram não autorizou a conexão. Tente de novo quando quiser.', tipo: 'alerta' }));
      } else if (!esperado || esperado !== q.get('state')) {
        await this.vida.esperar(urbiVerso.alertar({ titulo: 'Conexão não confirmada', mensagem: 'O retorno do Instagram não corresponde ao pedido feito nesta aba. Clique em "Conectar Instagram" de novo.', tipo: 'erro' }));
      } else if (this.vida.vivo()) {
        this.ocupado = true;
        try {
          const r = await this.vida.esperar(enviar('POST', '/conexoes/instagram/retorno', { code }));
          urbiVerso.notificar(`Instagram conectado${r.usuario ? `: @${r.usuario}` : ''}.`, 'sucesso');
          // O menu de Ajustes já leu o estado de antes da conexão: relê, como em `desconectar`.
          window.dispatchEvent(new CustomEvent('pc-ajustes-mudou'));
          if (r.aviso) await this.vida.esperar(urbiVerso.alertar({ titulo: 'Atenção', mensagem: r.aviso, tipo: 'alerta' }));
        } catch (e) {
          if (this.vida.encerrado(e)) return;
          await this.vida.esperar(urbiVerso.alertar({ titulo: 'Não foi possível conectar', mensagem: mensagemDeErro(e), tipo: 'erro' }));
        } finally {
          this.ocupado = false;
        }
      }
    }
    if (this.vida.vivo()) await this.carregar();
  }

  private async carregar() {
    this.falha = null;
    try {
      this.dados = await this.vida.esperar(chamarApi('/conexoes'));
    } catch (e) {
      if (this.vida.encerrado(e)) return;
      this.falha = mensagemDeErro(e);
    }
  }

  private async conectar() {
    const bytes = new Uint8Array(24);
    crypto.getRandomValues(bytes);
    const estado = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
    if (!this.vida.vivo()) return;
    try {
      sessionStorage.setItem(CHAVE_ESTADO, estado);
    } catch {
      await urbiVerso.alertar({ titulo: 'Navegador sem armazenamento', mensagem: 'Saia da navegação privada para conectar o Instagram.', tipo: 'alerta' });
      return;
    }
    try {
      const r = await this.vida.esperar(enviar('POST', '/conexoes/instagram/iniciar', { state: estado }));
      window.location.href = r.url;
    } catch (e) {
      if (this.vida.encerrado(e)) return;
      await urbiVerso.alertar({ titulo: 'Não foi possível conectar', mensagem: mensagemDeErro(e), tipo: 'erro' });
    }
  }

  private async desconectar() {
    try {
      const ok = await this.vida.esperar(urbiVerso.confirmar({ titulo: 'Desconectar o Instagram', mensagem: 'Publicações agendadas deixam de sair até você conectar de novo.', rotuloConfirmar: 'Desconectar', perigo: true }));
      if (!ok) return;
      await this.vida.esperar(enviar('POST', '/conexoes/instagram/desconectar'));
      urbiVerso.notificar('Instagram desconectado.', 'sucesso');
      this.teste = null;
      window.dispatchEvent(new CustomEvent('pc-ajustes-mudou'));
      await this.carregar();
    } catch (e) {
      if (this.vida.encerrado(e)) return;
      await urbiVerso.alertar({ titulo: 'Não foi possível desconectar', mensagem: mensagemDeErro(e), tipo: 'erro' });
    }
  }

  /** Testar publicação: confere a conexão sem publicar nada (`POST /conexoes/instagram/testar`). */
  private async testar() {
    if (this.testando || !this.vida.vivo()) return;
    this.testando = true;
    this.teste = null;
    try {
      const r = await this.vida.esperar(enviar('POST', '/conexoes/instagram/testar'));
      const cota = r.usadas_24h !== null && r.limite_24h ? ` Nas últimas 24 horas, ${r.usadas_24h} de ${r.limite_24h} publicações permitidas.` : '';
      this.teste = { ok: true, texto: `Tudo certo: o app consegue publicar em @${r.usuario ?? 'sua conta'}. Nada foi publicado no teste.${cota}` };
      // O teste que dá certo limpa o `ultimo_erro` no backend: o cartão e o menu de Ajustes releem.
      window.dispatchEvent(new CustomEvent('pc-ajustes-mudou'));
      await this.carregar();
    } catch (e) {
      if (this.vida.encerrado(e)) return;
      this.teste = { ok: false, texto: mensagemDeErro(e) };
      // O teste que falha pode gravar `ultimo_erro` (ex.: TOKEN_INVALIDO): o menu de Ajustes relê, como em `desconectar`.
      window.dispatchEvent(new CustomEvent('pc-ajustes-mudou'));
      await this.carregar();
    } finally {
      this.testando = false;
    }
  }

  private async copiarRetorno() {
    try {
      await this.vida.esperar(navigator.clipboard.writeText(this.dados!.retorno));
      urbiVerso.notificar('Endereço copiado.', 'sucesso');
    } catch (e) {
      if (this.vida.encerrado(e)) return;
      urbiVerso.notificar('Não deu para copiar: selecione o endereço e copie à mão.', 'erro');
    }
  }

  private cartaoInstagram() {
    const d = this.dados!;
    const ig = d.instagram;
    if (!d.disponivel) {
      // #30: a instância ainda não tem as credenciais da Meta. O cartão fica à vista, com o botão desligado e o porquê.
      return html`<urbi-card titulo="Instagram" icone="fa-brands fa-instagram">
        <urbi-stack>
          <urbi-linha quebrar><urbi-badge>indisponível nesta instalação</urbi-badge></urbi-linha>
          <urbi-prosa papel="secundario">A conexão com o Instagram ainda não foi configurada pela equipe da plataforma. Enquanto isso, baixe as artes no Estúdio e publique pelo Instagram.</urbi-prosa>
          <urbi-linha><urbi-botao icone="fa-brands fa-instagram" desabilitado title="Indisponível até a equipe configurar a conexão com a Meta">Conectar Instagram</urbi-botao></urbi-linha>
          <urbi-prosa papel="dica">Para a equipe, endereço de retorno a cadastrar no app da Meta: ${d.retorno}</urbi-prosa>
          <urbi-linha><urbi-botao variante="fantasma" icone="fa-solid fa-copy" @click=${() => this.copiarRetorno()}>Copiar endereço</urbi-botao></urbi-linha>
        </urbi-stack>
      </urbi-card>`;
    }
    if (!ig) {
      return html`<urbi-card titulo="Instagram" icone="fa-brands fa-instagram">
        <urbi-stack>
          <urbi-prosa>Conecte a sua conta profissional do Instagram para publicar e agendar pelo Estúdio. O login é feito no próprio Instagram.</urbi-prosa>
          <urbi-linha><urbi-botao icone="fa-brands fa-instagram" ?carregando=${this.ocupado} @click=${() => this.conectar()}>${d.ja_conectou ? 'Reconectar Instagram' : 'Conectar Instagram'}</urbi-botao></urbi-linha>
        </urbi-stack>
      </urbi-card>`;
    }
    return html`<urbi-card titulo="Instagram" icone="fa-brands fa-instagram">
      <urbi-stack>
        <urbi-linha quebrar alinhar="centro">
          <urbi-badge cor=${ig.ultimo_erro ? 'alerta' : 'sucesso'}>${ig.ultimo_erro ? 'Precisa de atenção' : 'Conectado'}</urbi-badge>
          <urbi-prosa>${ig.usuario ? `@${ig.usuario}` : 'Conta conectada'} · ${PODE_PUBLICAR(ig.tipo_conta)}.</urbi-prosa>
        </urbi-linha>
        <urbi-prosa papel="dica">Desde ${dataHora(ig.conectado_em)}${ig.token_expira_em ? ` · acesso renovado até ${data(ig.token_expira_em)}` : ''}</urbi-prosa>
        ${ig.ultimo_erro ? html`<urbi-banner variante="alerta">${ig.ultimo_erro}</urbi-banner>` : nothing}
        ${this.teste ? html`<urbi-banner variante=${this.teste.ok ? 'sucesso' : 'erro'}>${this.teste.texto}</urbi-banner>` : nothing}
        <urbi-linha justificar="fim" alinhar="centro" quebrar>
          ${ig.ultimo_erro
            ? html`<urbi-botao icone="fa-solid fa-rotate" ?carregando=${this.ocupado} @click=${() => this.conectar()}>Reconectar</urbi-botao>`
            : html`<urbi-botao variante="secundario" icone="fa-solid fa-vial" ?carregando=${this.testando} @click=${() => void this.testar()}>Testar publicação</urbi-botao>`}
          <urbi-dropdown flutuante>
            <urbi-botao slot="trigger" variante="fantasma" icone="fa-solid fa-ellipsis-vertical" title="Mais ações" ariaLabel="Mais ações"></urbi-botao>
            <urbi-stack slot="menu">
              <urbi-dropdown-item icone="fa-solid fa-link-slash" @urbi:dropdown-select=${(e: Event) => (fecharMenu(e), void this.desconectar())}>Desconectar</urbi-dropdown-item>
            </urbi-stack>
          </urbi-dropdown>
        </urbi-linha>
      </urbi-stack>
    </urbi-card>`;
  }

  render() {
    if (this.falha) return html`<urbi-banner variante="erro">${this.falha}<urbi-botao slot="acao" variante="secundario" @click=${() => this.carregar()}>Tentar de novo</urbi-botao></urbi-banner>`;
    if (!this.dados) return html`<urbi-loading></urbi-loading>`;
    return html`<urbi-stack>
      ${this.cartaoInstagram()}
      ${cartaoCanva()}
    </urbi-stack>`;
  }
}

/** Canva (#389): sem conexão no MVP (integração por API é a #47). Só o atalho; a arte é feita lá e trazida de volta ao Estúdio. */
export const URL_CANVA = 'https://www.canva.com/';
export const FRASE_CANVA = 'A arte é feita no Canva e trazida de volta para o Estúdio. Não há conexão: o app não acessa a sua conta do Canva.';
export function cartaoCanva() {
  return html`<urbi-card titulo="Canva" icone="fa-solid fa-palette">
    <urbi-stack>
      <urbi-prosa papel="secundario">${FRASE_CANVA}</urbi-prosa>
      <urbi-linha><urbi-botao variante="secundario" icone="fa-solid fa-arrow-up-right-from-square" href=${URL_CANVA}>Abrir o Canva</urbi-botao></urbi-linha>
    </urbi-stack>
  </urbi-card>`;
}

interface DadosWhatsapp {
  telefone: string | null;
  cliques: number | null;
  noAr: boolean;
  botao: boolean;
  pagina: Record<string, any>;
}

/** O que a tela de WhatsApp diz sobre as conversas no app (P-31 e P-32: bloqueado pela plataforma). */
export const AVISO_WHATSAPP = 'O WhatsApp pelo app ainda depende da plataforma. Por enquanto o botão da sua Página abre o seu WhatsApp normal.';

// Ajustes › WhatsApp (#389; rodada 5): sem botão de conectar. "Situação" (ainda não conectado) e "Botão na
// Página" (a chave que grava o `whatsapp` do bloco Contato por `PUT /pagina`, o número e os cliques dos
// últimos 30 dias). Mudar o número é em Seu perfil.
@customElement('pc-ajustes-whatsapp')
export class PcAjustesWhatsapp extends LitElement {
  @state() private d: DadosWhatsapp | null = null;
  @state() private falha: string | null = null;
  @state() private gravando = false;
  private readonly vida = gesto();

  connectedCallback() {
    super.connectedCallback();
    void this.carregar();
  }

  private async carregar() {
    this.falha = null;
    try {
      const [conta, v] = await this.vida.esperar(Promise.all([chamarApi('/conta'), chamarApi('/pagina')]));
      const contato = ((v?.pagina?.blocos ?? []) as Record<string, any>[]).find((b) => b.tipo === 'contato');
      this.d = {
        telefone: conta?.meu_perfil?.telefone ?? null,
        cliques: v?.numeros?.cliques_whatsapp_30d ?? null,
        noAr: !!v?.pagina?.publicada_em,
        botao: !!contato && contato.ativo !== false && contato.whatsapp !== false,
        pagina: v?.pagina ?? {},
      };
    } catch (e) {
      if (this.vida.encerrado(e)) return;
      this.falha = mensagemDeErro(e);
    }
  }

  private async mostrarBotao(ligar: boolean) {
    if (!this.d || this.gravando || !this.vida.vivo()) return;
    this.gravando = true;
    try {
      const p = this.d.pagina;
      const blocos = ((p.blocos ?? []) as Record<string, any>[]).map((b) => (b.tipo === 'contato' ? { ...b, whatsapp: ligar, ...(ligar ? { ativo: true } : {}) } : b));
      await this.vida.esperar(enviar('PUT', '/pagina', { endereco: p.endereco, nome_exibicao: p.nome_exibicao, blocos, ...(p.tema_visual ? { tema_visual: p.tema_visual } : {}) }));
      urbiVerso.notificar('Salvo.', 'sucesso');
    } catch (e) {
      if (this.vida.encerrado(e)) return;
      await urbiVerso.alertar({ titulo: 'Não foi possível salvar', mensagem: mensagemDeErro(e), tipo: 'erro' });
    } finally {
      this.gravando = false;
    }
    await this.carregar();
  }

  render() {
    if (this.falha) return html`<urbi-banner variante="erro">${this.falha}<urbi-botao slot="acao" variante="secundario" @click=${() => this.carregar()}>Tentar de novo</urbi-botao></urbi-banner>`;
    if (!this.d) return html`<urbi-loading></urbi-loading>`;
    const d = this.d;
    return html`<urbi-stack>
      <urbi-card titulo="Situação" icone="fa-brands fa-whatsapp">
        <urbi-stack>
          <urbi-linha justificar="entre" alinhar="centro" quebrar>
            <urbi-prosa>Ainda não conectado. Chega em breve.</urbi-prosa>
            <urbi-badge cor="alerta">Em breve</urbi-badge>
          </urbi-linha>
          <urbi-prosa papel="secundario">${AVISO_WHATSAPP}</urbi-prosa>
        </urbi-stack>
      </urbi-card>
      <urbi-card titulo="Botão na Página" icone="fa-solid fa-hand-pointer">
        <urbi-stack>
          <urbi-linha justificar="entre" alinhar="centro" quebrar>
            <urbi-prosa>Mostrar o botão do WhatsApp na Página</urbi-prosa>
            <urbi-toggle .checked=${live(d.botao)} ?disabled=${this.gravando} .ariaLabel=${'Mostrar o botão do WhatsApp na Página'} @urbi-toggle:change=${(e: CustomEvent<boolean>) => void this.mostrarBotao(e.detail)}></urbi-toggle>
          </urbi-linha>
          <urbi-linha justificar="entre" quebrar><urbi-prosa papel="secundario">Seu número</urbi-prosa><urbi-prosa>${d.telefone ?? 'Não informado'}</urbi-prosa></urbi-linha>
          <urbi-linha justificar="entre" quebrar><urbi-prosa papel="secundario">Cliques no botão de WhatsApp da sua Página (30 dias)</urbi-prosa><urbi-prosa>${d.cliques === null ? (d.noAr ? 'Ainda sem medição' : 'Página fora do ar') : d.cliques}</urbi-prosa></urbi-linha>
          ${d.telefone ? nothing : html`<urbi-prosa papel="dica">Informe o seu WhatsApp em Seu perfil, porque sem número o botão da Página não aparece.</urbi-prosa>`}
          <urbi-linha justificar="fim"><urbi-botao variante="texto" icone="fa-solid fa-arrow-right" href=${urbiVerso.href('/ajustes?aba=conta')}>Mudar o número em Seu perfil</urbi-botao></urbi-linha>
        </urbi-stack>
      </urbi-card>
    </urbi-stack>`;
  }
}
