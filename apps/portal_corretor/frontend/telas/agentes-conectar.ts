import { LitElement, html, nothing } from 'lit';
import { customElement, state } from 'lit/decorators.js';
import type { UrbiVersoAPI } from '@urbiverso/sdk';
import {
  CAMINHO_MCP,
  FRASE_PEDIDO_INCOMPLETO,
  NUNCA_PODE,
  PERGUNTA_DE_TESTE,
  PODE_ESCRITA,
  PODE_LEITURA,
  ROTULO_ACESSO,
  pedidoIncompleto,
  textoDoPedido,
  type AcessoPedido,
  type ItemDoAgente,
} from '../../comum/agentes';
import { chamarApi, contasDoUsuario, contaAtiva, gesto } from '../apoio.js';

declare const urbiVerso: UrbiVersoAPI;

export const FRASE_O_QUE_E =
  'Conecte o seu Claude ou ChatGPT ao Portal do Corretor. Ele passa a consultar e atualizar seus clientes, imóveis e agenda conversando com você, como se fosse você. Ele enxerga o que você enxerga no app e nada de outro corretor.';
export const FRASE_ENDERECO = 'Este endereço é o mesmo para todos os corretores. Quem diz que é você é o acesso (token) que a equipe da plataforma te entrega.';
export const FRASE_TOKEN = 'O token é como uma senha.';
export const FRASE_TOKEN_AVISO = 'Não cole em conversas, e-mails abertos nem neste app. O app nunca pede o seu token.';
export const FRASE_POR_QUE_EQUIPE = 'Hoje só a equipe da plataforma pode criar o acesso do seu agente. Quando você puder fazer isso sozinho, este passo some.';

/** O endereço completo do servidor MCP, montado no navegador. */
export const enderecoDoAgente = () => `${window.location.origin}${CAMINHO_MCP}`;

/** Os dados do pedido: do perfil (`GET /conta`) e do usuário que o shell entrega à tela. */
interface DadosPedido {
  nome: string | null;
  email: string | null;
  conta: string | null;
}

/** Nome da conta ativa do seletor, ou o `perfil` da conta. */
function nomeDaConta(perfil: { nome?: string | null } | null | undefined): string | null {
  const ativa = contaAtiva();
  const doSeletor = contasDoUsuario().find((c) => c.id === ativa)?.nome;
  return doSeletor || perfil?.nome || null;
}

const lista = (itens: ItemDoAgente[] | string[], icone: string) =>
  html`<urbi-stack>${itens.map((i) => html`<urbi-linha alinhar="centro"><urbi-icone classe=${icone}></urbi-icone><urbi-prosa>${typeof i === 'string' ? i : i.texto}</urbi-prosa></urbi-linha>`)}</urbi-stack>`;

// Meu agente › Conectar seu agente (#298, P19-Conectar-agente): cinco cartões quase estáticos. O app não
// guarda, não mostra e não pede token: quem emite é a equipe da plataforma (ativação assistida). A única
// leitura é `GET /conta`, para o texto do pedido de ativação.
@customElement('pc-agente-conectar')
export class PcAgenteConectar extends LitElement {
  @state() private dados: DadosPedido | null = null;
  @state() private acesso: AcessoPedido = 'leitura';
  @state() private enderecoCopiado = false;
  /** O texto exato que foi copiado como pedido; o botão e o aviso só valem enquanto o texto mostrado é este. */
  @state() private pedidoCopiado: string | null = null;
  private readonly vida = gesto();

  connectedCallback() {
    super.connectedCallback();
    void this.carregar();
  }

  private async carregar() {
    const usuario = urbiVerso.usuario?.();
    try {
      const r = await this.vida.esperar(chamarApi('/conta'));
      this.dados = {
        nome: r?.meu_perfil?.nome_profissional || usuario?.nome || null,
        email: usuario?.email ?? null,
        conta: nomeDaConta(r?.perfil),
      };
    } catch (e) {
      if (this.vida.encerrado(e)) return;
      // Sem o perfil, o pedido sai com o que o shell já sabe e as chaves em branco.
      this.dados = { nome: usuario?.nome ?? null, email: usuario?.email ?? null, conta: nomeDaConta(null) };
    }
  }

  private async copiar(texto: string, o: 'pedido' | 'endereco') {
    try {
      await this.vida.esperar(navigator.clipboard.writeText(texto));
      if (o === 'pedido') this.pedidoCopiado = texto;
      else this.enderecoCopiado = true;
      urbiVerso.notificar(o === 'pedido' ? 'Pedido copiado.' : 'Endereço copiado.', 'sucesso');
    } catch (e) {
      if (this.vida.encerrado(e)) return;
      urbiVerso.notificar('Não deu para copiar. Selecione o texto e copie.', 'erro');
    }
  }

  private pedido() {
    return textoDoPedido(this.dados ?? {}, this.acesso);
  }

  private oQueE() {
    return html`<urbi-card titulo="O que é" icone="fa-solid fa-plug"><urbi-prosa>${FRASE_O_QUE_E}</urbi-prosa></urbi-card>`;
  }

  private oQuePode() {
    return html`<urbi-card titulo="O que ele pode e o que não pode">
      <urbi-stack>
        <urbi-grid min="260px" sem-expandir>
          <urbi-stack>
            <urbi-prosa><strong>Pode, com acesso só de leitura (o padrão)</strong></urbi-prosa>
            ${lista(PODE_LEITURA, 'fa-solid fa-circle-check')}
          </urbi-stack>
          <urbi-stack>
            <urbi-prosa><strong>Pode também, se você pedir acesso de escrita</strong></urbi-prosa>
            ${lista(PODE_ESCRITA, 'fa-solid fa-pen')}
          </urbi-stack>
        </urbi-grid>
        <urbi-prosa><strong>Nunca pode</strong></urbi-prosa>
        ${lista(NUNCA_PODE, 'fa-solid fa-lock')}
      </urbi-stack>
    </urbi-card>`;
  }

  private endereco() {
    const url = enderecoDoAgente();
    return html`<urbi-card titulo="Endereço do seu agente" icone="fa-solid fa-link">
      <urbi-stack>
        <urbi-linha justificar="entre" alinhar="centro" quebrar>
          <urbi-prosa><strong>${url}</strong></urbi-prosa>
          <urbi-botao variante="secundario" pequeno icone="fa-regular fa-copy" @click=${() => void this.copiar(url, 'endereco')}>${this.enderecoCopiado ? 'Copiado' : 'Copiar'}</urbi-botao>
        </urbi-linha>
        <urbi-prosa papel="secundario">${FRASE_ENDERECO}</urbi-prosa>
      </urbi-stack>
    </urbi-card>`;
  }

  private comoAtivar() {
    const pedido = this.pedido();
    const copiouEste = this.pedidoCopiado === pedido;
    return html`<urbi-card titulo="Como ativar" icone="fa-solid fa-list-check">
      <urbi-stack>
        <urbi-prosa><strong>1. Peça a ativação à equipe da plataforma.</strong></urbi-prosa>
        ${this.dados === null
          ? html`<urbi-loading></urbi-loading>`
          : html`<urbi-stack>
              <urbi-linha alinhar="centro" quebrar>
                <urbi-prosa papel="secundario">Acesso:</urbi-prosa>
                <urbi-botao-alternar .ligado=${this.acesso === 'leitura'} @urbi:botao-alternar-change=${() => (this.acesso = 'leitura')}>${ROTULO_ACESSO.leitura}</urbi-botao-alternar>
                <urbi-botao-alternar .ligado=${this.acesso === 'escrita'} @urbi:botao-alternar-change=${() => (this.acesso = 'escrita')}>${ROTULO_ACESSO.escrita}</urbi-botao-alternar>
              </urbi-linha>
              <urbi-prosa papel="secundario">${pedido}</urbi-prosa>
              <urbi-linha><urbi-botao icone="fa-regular fa-copy" @click=${() => void this.copiar(pedido, 'pedido')}>${copiouEste ? 'Pedido copiado' : 'Copiar pedido'}</urbi-botao></urbi-linha>
              ${copiouEste && pedidoIncompleto(pedido) ? html`<urbi-prosa papel="alerta">${FRASE_PEDIDO_INCOMPLETO}</urbi-prosa>` : nothing}
            </urbi-stack>`}
        <urbi-prosa><strong>2. A equipe te manda, por um canal seguro, a configuração pronta com o seu acesso (token).</strong></urbi-prosa>
        <urbi-banner variante="alerta"><strong>${FRASE_TOKEN}</strong> ${FRASE_TOKEN_AVISO}</urbi-banner>
        <urbi-prosa><strong>3. Cole a configuração no seu agente:</strong></urbi-prosa>
        <urbi-stack>
          <urbi-prosa><strong>Claude (aplicativo no computador ou Claude Code):</strong> adicione um servidor MCP do tipo HTTP com o endereço acima e o cabeçalho <strong>Authorization: Bearer &lt;seu token&gt;</strong>. A equipe já te manda isso pronto para colar.</urbi-prosa>
          <urbi-prosa><strong>ChatGPT:</strong> em Configurações › Conectores, adicione um conector personalizado com o endereço acima. Se o ChatGPT da sua conta não aceitar o cabeçalho de acesso, use o Claude por enquanto; a equipe te avisa.</urbi-prosa>
        </urbi-stack>
        <urbi-prosa><strong>4. Teste: pergunte ao agente “${PERGUNTA_DE_TESTE}”</strong></urbi-prosa>
        <urbi-prosa papel="secundario">Ele deve responder só com clientes seus.</urbi-prosa>
      </urbi-stack>
    </urbi-card>`;
  }

  private seDerErrado() {
    return html`<urbi-card titulo="Se algo der errado" icone="fa-solid fa-life-ring">
      <urbi-stack>
        <urbi-prosa>O agente diz que não tem acesso: confira se colou a configuração inteira; o acesso pode ter vencido. Peça um novo à equipe.</urbi-prosa>
        <urbi-prosa>Ele não consegue cadastrar nada: seu acesso é só de leitura. Peça acesso de escrita, se quiser.</urbi-prosa>
        <urbi-prosa>Perdeu o celular ou o computador com o agente: peça à equipe para <strong>revogar</strong> o acesso na hora.</urbi-prosa>
        <urbi-prosa>Atende mais de uma conta: o agente precisa dizer qual conta usar; peça isso a ele.</urbi-prosa>
      </urbi-stack>
    </urbi-card>`;
  }

  render() {
    return html`<urbi-stack>${this.oQueE()}${this.oQuePode()}${this.endereco()}${this.comoAtivar()}${this.seDerErrado()}</urbi-stack>`;
  }
}

/** Coluna da direita da seção Agentes quando o Meu agente está aberto (P19): por que a equipe ativa e a ajuda. */
export function contextoConectar() {
  return html`<urbi-card titulo="Por que a equipe ativa?" icone="fa-solid fa-circle-info"><urbi-prosa papel="secundario">${FRASE_POR_QUE_EQUIPE}</urbi-prosa></urbi-card>
    <urbi-card titulo="Ajuda" icone="fa-solid fa-book">
      <urbi-stack>
        <urbi-prosa><strong>Conectar seu agente</strong></urbi-prosa>
        <urbi-prosa papel="secundario">Passo a passo e roteiro de ativação: abra a ajuda do app (documento “Conectar seu agente”) ou pergunte ao Assistente.</urbi-prosa>
      </urbi-stack>
    </urbi-card>`;
}
