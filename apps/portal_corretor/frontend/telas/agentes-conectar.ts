import { LitElement, html, nothing } from 'lit';
import { customElement, state } from 'lit/decorators.js';
import type { UrbiVersoAPI } from '@urbiverso/sdk';
import {
  CAMINHO_MCP,
  FRASE_O_QUE_E,
  FRASE_PEDIDO_INCOMPLETO,
  FRASE_VARIAS_CONTAS,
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

// O que é: o texto mora em comum/agentes.ts, junto das listas, para o doc e o teste conferirem o mesmo.
export { FRASE_O_QUE_E };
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
  html`<mi-stack>${itens.map((i) => html`<mi-linha alinhar="centro"><urbi-icone classe=${icone}></urbi-icone><mi-prosa>${typeof i === 'string' ? i : i.texto}</mi-prosa></mi-linha>`)}</mi-stack>`;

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
    return html`<mi-card titulo="O que é" icone="fa-solid fa-plug"><mi-prosa>${FRASE_O_QUE_E}</mi-prosa></mi-card>`;
  }

  private oQuePode() {
    return html`<mi-card titulo="O que ele pode e o que não pode">
      <mi-stack>
        <mi-grid min="260px" sem-expandir>
          <mi-stack>
            <mi-prosa><strong>Pode, com acesso só de leitura (o padrão)</strong></mi-prosa>
            ${lista(PODE_LEITURA, 'fa-solid fa-circle-check')}
          </mi-stack>
          <mi-stack>
            <mi-prosa><strong>Pode também, se você pedir acesso de escrita</strong></mi-prosa>
            ${lista(PODE_ESCRITA, 'fa-solid fa-pen')}
          </mi-stack>
        </mi-grid>
        <mi-prosa><strong>Nunca pode</strong></mi-prosa>
        ${lista(NUNCA_PODE, 'fa-solid fa-lock')}
      </mi-stack>
    </mi-card>`;
  }

  private endereco() {
    const url = enderecoDoAgente();
    return html`<mi-card titulo="Endereço do seu agente" icone="fa-solid fa-link">
      <mi-stack>
        <mi-linha justificar="entre" alinhar="centro" quebrar>
          <mi-prosa><strong>${url}</strong></mi-prosa>
          <mi-botao variante="secundario" pequeno icone="fa-regular fa-copy" @click=${() => void this.copiar(url, 'endereco')}>${this.enderecoCopiado ? 'Copiado' : 'Copiar'}</mi-botao>
        </mi-linha>
        <mi-prosa papel="secundario">${FRASE_ENDERECO}</mi-prosa>
      </mi-stack>
    </mi-card>`;
  }

  private comoAtivar() {
    const pedido = this.pedido();
    const copiouEste = this.pedidoCopiado === pedido;
    return html`<mi-card titulo="Como ativar" icone="fa-solid fa-list-check">
      <mi-stack>
        <mi-prosa><strong>1. Peça a ativação à equipe da plataforma.</strong></mi-prosa>
        ${this.dados === null
          ? html`<mi-loading></mi-loading>`
          : html`<mi-stack>
              <mi-linha alinhar="centro" quebrar>
                <mi-prosa papel="secundario">Acesso:</mi-prosa>
                <mi-botao-alternar .ligado=${this.acesso === 'leitura'} @urbi:botao-alternar-change=${() => (this.acesso = 'leitura')}>${ROTULO_ACESSO.leitura}</mi-botao-alternar>
                <mi-botao-alternar .ligado=${this.acesso === 'escrita'} @urbi:botao-alternar-change=${() => (this.acesso = 'escrita')}>${ROTULO_ACESSO.escrita}</mi-botao-alternar>
              </mi-linha>
              <mi-prosa papel="secundario">${pedido}</mi-prosa>
              <mi-linha><mi-botao icone="fa-regular fa-copy" @click=${() => void this.copiar(pedido, 'pedido')}>${copiouEste ? 'Pedido copiado' : 'Copiar pedido'}</mi-botao></mi-linha>
              ${copiouEste && pedidoIncompleto(pedido) ? html`<mi-prosa papel="alerta">${FRASE_PEDIDO_INCOMPLETO}</mi-prosa>` : nothing}
            </mi-stack>`}
        <mi-prosa><strong>2. A equipe te manda, por um canal seguro, a configuração pronta com o seu acesso (token).</strong></mi-prosa>
        <mi-banner variante="alerta"><strong>${FRASE_TOKEN}</strong> ${FRASE_TOKEN_AVISO}</mi-banner>
        <mi-prosa><strong>3. Cole a configuração no seu agente:</strong></mi-prosa>
        <mi-stack>
          <mi-prosa><strong>Claude (aplicativo no computador ou Claude Code):</strong> adicione um servidor MCP do tipo HTTP com o endereço acima e o cabeçalho <strong>Authorization: Bearer &lt;seu token&gt;</strong>. A equipe já te manda isso pronto para colar.</mi-prosa>
          <mi-prosa><strong>ChatGPT:</strong> em Configurações › Conectores, adicione um conector personalizado com o endereço acima. Se o ChatGPT da sua conta não aceitar o cabeçalho de acesso, use o Claude por enquanto; a equipe te avisa.</mi-prosa>
        </mi-stack>
        <mi-prosa><strong>4. Teste: pergunte ao agente “${PERGUNTA_DE_TESTE}”</strong></mi-prosa>
        <mi-prosa papel="secundario">Ele deve responder só com clientes seus.</mi-prosa>
      </mi-stack>
    </mi-card>`;
  }

  private seDerErrado() {
    return html`<mi-card titulo="Se algo der errado" icone="fa-solid fa-life-ring">
      <mi-stack>
        <mi-prosa>O agente diz que não tem acesso: confira se colou a configuração inteira; o acesso pode ter vencido. Peça um novo à equipe.</mi-prosa>
        <mi-prosa>Ele não consegue cadastrar nada: seu acesso é só de leitura. Peça acesso de escrita, se quiser.</mi-prosa>
        <mi-prosa>Perdeu o celular ou o computador com o agente: peça à equipe para <strong>revogar</strong> o acesso na hora.</mi-prosa>
        <mi-prosa>${FRASE_VARIAS_CONTAS}</mi-prosa>
      </mi-stack>
    </mi-card>`;
  }

  render() {
    return html`<mi-stack>${this.oQueE()}${this.oQuePode()}${this.endereco()}${this.comoAtivar()}${this.seDerErrado()}</mi-stack>`;
  }
}

/** Coluna da direita da seção Agentes quando o Meu agente está aberto (P19): por que a equipe ativa e a ajuda. */
export function contextoConectar() {
  return html`<mi-card titulo="Por que a equipe ativa?" icone="fa-solid fa-circle-info"><mi-prosa papel="secundario">${FRASE_POR_QUE_EQUIPE}</mi-prosa></mi-card>
    <mi-card titulo="Ajuda" icone="fa-solid fa-book">
      <mi-stack>
        <mi-prosa><strong>Conectar seu agente</strong></mi-prosa>
        <mi-prosa papel="secundario">Passo a passo e roteiro de ativação: abra a ajuda do app (documento “Conectar seu agente”) ou pergunte ao Assistente.</mi-prosa>
      </mi-stack>
    </mi-card>`;
}
