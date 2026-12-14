import { LitElement, html, css, nothing } from 'lit';
import { customElement, state } from 'lit/decorators.js';
import { keyed } from 'lit/directives/keyed.js';
import type { UrbiVersoAPI } from '@urbiverso/sdk';
import { aoAbrirHoje, renderHoje } from './telas/inicio.js';
import './telas/corretores.js';
import { renderClientes, renderNegociacoes } from './telas/clientes.js';
import { renderConversas } from './telas/conversas.js';
import { aoAbrirImportar, renderImportar } from './telas/importar.js';
import { renderImoveis } from './telas/imoveis.js';
import { renderNovoImovel } from './telas/novo-imovel.js';
import { aoAbrirNumeros, renderNumeros } from './telas/desempenho.js';
import { aoAbrirPagina, renderPagina } from './telas/pagina.js';
import './telas/previa-pagina.js';
import { renderEstudio } from './telas/estudio.js';
import { aoAbrirAjustes, renderAjustes } from './telas/ajustes.js';
import { abrirAssistente, aoMudarAssistente, contaDoAssistente, lembrarTela } from './telas/assistente.js';
import { destinoCongelado, destinoDoNegociador, enderecoDaConversaNaFicha, fichaCanonica, ITEM_DO_MENU, MENU, negociacoesCanonica, normalizar, resolverEndereco, type ChaveTela } from './enderecos.js';
import { botaoAssistenteColuna, botaoBuscarColuna, comAssistente } from './moldura.js';
import { botaoAssistente, criar, menuCriar, OPCOES_CRIAR } from './criar.js';
import './miami/kit.js';
import { desligarMiami, ligarMiami, tokensDoApp } from './miami/tema.js';
import { fusoDaConta } from './recursos.js';
import { resumoDeHoje } from './telas/inicio.js';
import { instalarAtalhos } from './atalhos.js';
import { chamarApi, contaDeTrabalho, contasDoUsuario, ehContextoDoApp, escolherConta, semConta, seNaoContaTrocada, soNegociador } from './apoio.js';
import { avisarCongelado, carregarRecursos, recursos } from './recursos.js';
import { RECURSOS_DESLIGADOS, type Recursos } from '../comum/recursos';
import './publico/pagina-publica.js';
import './publico/link.js';
import './publico/selecao.js';

declare const urbiVerso: UrbiVersoAPI;

type Papel = 'corretor' | 'operacao' | 'negociador';

interface Tela {
  titulo: string;
  papel: Papel;
  /** Outros papéis que também abrem a tela (o negociador humano só em Negociações, D-125). */
  tambem?: Papel[];
  /**
   * `app` é o componente raiz: telas montadas direto no body da página pedem redesenho a ele. `chave` lê a
   * chave VIGENTE do `keyed` de `conteudo` (endereço, conta e visita): a tela com estado de instância (o
   * Estúdio) guarda a de quando nasceu e, quando ela muda, sabe que já não é a tela da página.
   */
  render: (param?: string, app?: LitElement, chave?: () => string) => unknown;
  /** A tela já vem na moldura do Padrão B (lista, foco, contexto): o Assistente abre dentro dela. */
  moldura?: boolean;
  /** Tela que guarda os dados fora do componente: a cada entrada (e troca de conta) eles são relidos. */
  aoAbrir?: () => void;
}

// Uma entrada por tela; os endereços (com os apelidos antigos) estão em `enderecos.ts`. A tela só
// abre para quem tem o papel; o backend barra de novo.
const TELAS: Record<ChaveTela, Tela> = {
  // Hoje é só do corretor: o negociador humano entra direto nas Negociações (D-125).
  hoje: { titulo: 'Hoje', papel: 'corretor', moldura: true, aoAbrir: aoAbrirHoje, render: (_p, app) => renderHoje(() => app?.requestUpdate()) },
  negociacoes: { titulo: 'Negociações', papel: 'corretor', tambem: ['negociador'], moldura: true, render: (_p, app) => renderNegociacoes(() => app?.requestUpdate()) },
  // Conversas (P02, D-116): a caixa de conversas do corretor; o item fica em `?item=`.
  conversas: { titulo: 'Conversas', papel: 'corretor', moldura: true, render: (_p, app) => renderConversas(() => app?.requestUpdate()) },
  clientes: { titulo: 'Clientes', papel: 'corretor', moldura: true, render: (_p, app) => renderClientes(() => app?.requestUpdate()) },
  importar: { titulo: 'Importar contatos', papel: 'corretor', moldura: true, aoAbrir: aoAbrirImportar, render: (_p, app) => renderImportar(() => app?.requestUpdate()) },
  // `/clientes/:id` é apelido: `chegar` troca o endereço por `/clientes?item=:id` antes de desenhar.
  cliente: { titulo: 'Clientes', papel: 'corretor', moldura: true, render: (_p, app) => renderClientes(() => app?.requestUpdate()) },
  imoveis: { titulo: 'Imóveis', papel: 'corretor', moldura: true, render: (_p, app) => renderImoveis(() => app?.requestUpdate()) },
  // Novo imóvel em 4 passos (P07, M3), na moldura: passos à esquerda, o passo no centro, a qualidade à direita.
  novo_imovel: { titulo: 'Novo imóvel', papel: 'corretor', moldura: true, render: (_p, app) => renderNovoImovel(() => app?.requestUpdate()) },
  // A ficha abre na moldura de Imóveis, com o item já escolhido (P06).
  imovel: { titulo: 'Imóveis', papel: 'corretor', moldura: true, render: (id, app) => renderImoveis(() => app?.requestUpdate(), { imovel: Number(id) || undefined }) },
  empreendimento: {
    titulo: 'Imóveis',
    papel: 'corretor',
    moldura: true,
    render: (id, app) => renderImoveis(() => app?.requestUpdate(), { empreendimento: Number(id) || undefined }),
  },
  // O Estúdio guarda o estado na instância da tela (estudio.ts): a chave de `conteudo` (endereço, conta e
  // visita) recria a instância na troca de conta, na navegação e na volta ao Estúdio. Sem `aoAbrir`.
  estudio: { titulo: 'Estúdio', papel: 'corretor', moldura: true, render: (_p, app, chave) => renderEstudio(() => app?.requestUpdate(), chave) },
  pagina: { titulo: 'Página', papel: 'corretor', moldura: true, aoAbrir: aoAbrirPagina, render: (_p, app) => renderPagina(() => app?.requestUpdate()) },
  numeros: { titulo: 'Números', papel: 'corretor', moldura: true, aoAbrir: aoAbrirNumeros, render: (_p, app) => renderNumeros(() => app?.requestUpdate()) },
  ajustes: { titulo: 'Ajustes', papel: 'corretor', moldura: true, aoAbrir: aoAbrirAjustes, render: (_p, app) => renderAjustes(() => app?.requestUpdate()) },
  corretores: { titulo: 'Corretores', papel: 'operacao', render: () => html`<pc-tela-corretores></pc-tela-corretores>` },
};

/**
 * Sem conta (#33): as telas do corretor trabalham dentro de uma conta. Para avaliar o app, a conta certa é
 * uma de demonstração, para não deixar perfil nem dados de teste na conta de um corretor real.
 */
export const MENSAGEM_SEM_CONTA_TELA =
  'As telas do corretor trabalham sempre dentro de uma conta, e nada é gravado sem ela. Para avaliar o app, associe seu usuário a uma conta de demonstração (nome terminado em “(demo)”) em Admin › Acesso › Contas, ou peça a quem cuida das contas da plataforma, e recarregue a página. Evite usar a conta de um corretor real: o que você salvar fica nela.';

// Tag fixa pela plataforma: `app-` + appId com hífens.
@customElement('app-portal-corretor')
export class AppPortalCorretor extends LitElement {
  @state() private sub = normalizar(urbiVerso.subRota());
  /** Cada navegação conta: voltar ao mesmo endereço (um pedido do Criar) recria a tela. */
  @state() private visita = 0;
  @state() private carregado = false;
  @state() private papeis: string[] = [];
  @state() private contas: { id: number; nome: string }[] = [];
  @state() private conta: number | null = null;
  @state() private semConta = false;
  /** Recursos congelados (#287): `null` até `GET /conta` responder; as telas congeláveis esperam. */
  @state() private recursos: Recursos | null = recursos();
  /** `/conversas?item=` com Conversas congelada: procurando o cliente da conversa para levar à ficha. */
  @state() private redirecionando = false;
  /** Sobe a cada decisão de endereço: só a busca da conversa da decisão mais recente leva à ficha. */
  private navegacao = 0;
  private lendoRecursos = false;
  private cancelarRota?: () => void;
  private desligarAtalhos?: () => void;
  // Contexto chega assíncrono: até `carregado`, roles vazias são falta de resposta, não de acesso.
  private aoMudarContexto = () => {
    const ctx = urbiVerso.contexto();
    const eraCarregado = this.carregado;
    this.carregado = ctx.carregado ?? false;
    // Admin do app vale por todos os papéis (o SDK não os entrega a ele): precisa ver e configurar tudo.
    this.papeis = ctx.nivel === 'admin' ? ['corretor', 'operacao'] : (ctx.roles ?? []);
    this.contas = contasDoUsuario();
    this.semConta = semConta();
    this.mudarConta();
    // O endereço foi decidido sem os papéis (negociador × corretor): decide de novo com os reais.
    if (this.carregado && !eraCarregado) this.chegar(normalizar(urbiVerso.subRota()));
    this.lerRecursos();
  };

  /**
   * Recursos congelados (#287): o parâmetro é da instância, então basta ler uma vez (com a conta, que
   * `GET /conta` exige). Lido, o endereço é decidido de novo: a tela congelada redireciona. Conta trocada no
   * meio da leitura: lê de novo com a conta nova.
   */
  private lerRecursos() {
    if (this.recursos || this.lendoRecursos || !this.carregado || this.semConta || !this.papeis.includes('corretor') || soNegociador()) return;
    this.lendoRecursos = true;
    void carregarRecursos().then((r) => {
      this.lendoRecursos = false;
      if (!r) return this.lerRecursos();
      this.recursos = r;
      this.chegar(normalizar(urbiVerso.subRota()));
    });
  }

  /** Troca o endereço sem empilhar histórico (`destino` com a query) e decide a tela de novo. */
  private trocarEndereco(destino: string) {
    const i = destino.indexOf('?');
    const caminho = i < 0 ? destino : destino.slice(0, i);
    history.replaceState(history.state, '', `${urbiVerso.href(caminho)}${i < 0 ? '' : destino.slice(i)}`);
    this.visita++;
    this.chegar(caminho);
  }

  /**
   * `/conversas?item=<conversa>` com Conversas congelada (notificação, favorito): procura o cliente da
   * conversa (`GET /conversas/:id` só lê) e leva à ficha dele, na aba Conversa. Não achou: a lista de Clientes.
   */
  private levarConversaParaFicha(conversa: number) {
    const minha = this.navegacao;
    this.redirecionando = true;
    chamarApi(`/conversas/${conversa}`)
      .then((r: { contato?: { id?: number } }) => (Number(r?.contato?.id) > 0 ? enderecoDaConversaNaFicha(Number(r.contato!.id)) : '/clientes'))
      // Conversa não achada ou falha: a lista de Clientes. Conta trocada no meio: `undefined`, e o endereço é
      // decidido de novo, já na conta nova.
      .catch(seNaoContaTrocada(() => '/clientes'))
      .then((destino) => {
        // Outra navegação (outra conversa, outra tela) chegou durante a busca: ela é quem decide.
        if (minha !== this.navegacao) return;
        this.redirecionando = false;
        if (normalizar(urbiVerso.subRota()) !== '/conversas') return;
        if (destino) this.trocarEndereco(destino);
        else this.chegar('/conversas');
      });
  }

  // Só o contexto DESTE app (`detail.appId`): o de outra app, ou o de fora de app, não troca a conta daqui.
  private aoEventoContexto = (e: Event) => {
    if (ehContextoDoApp(e)) this.aoMudarContexto();
  };

  // Quem atende várias contas escolhe em qual está; a tela é recriada para recarregar daquela conta.
  private aoEscolherConta = (e: CustomEvent) => {
    escolherConta(Number(e.detail.valor));
    this.mudarConta();
  };

  /**
   * A conta de trabalho (`contaDeTrabalho`: a do seletor ou a conta única de escrita) é parte da chave da
   * tela. Mudou (o seletor, ou o contexto: o operador de conta única que tem a conta trocada, a conta que
   * sumiu): a tela é recriada pela chave nova, a que guarda dados fora do componente os relê (`aoAbrir`)
   * e a conversa do Assistente recomeça. Nada da conta anterior fica na página.
   */
  private mudarConta() {
    const conta = contaDeTrabalho();
    contaDoAssistente(conta);
    if (conta === this.conta) return;
    this.conta = conta;
    this.avisarTela(this.sub);
  }

  /** A tela do endereço que guarda dados fora do componente os relê (`aoAbrir`). */
  private avisarTela(sub: string) {
    const chave = resolverEndereco(sub).chave;
    if (chave) TELAS[chave].aoAbrir?.();
  }

  private seletorDeConta() {
    if (this.contas.length < 2) return nothing;
    return html`<mi-select em-linha label="Conta" valor=${String(this.conta ?? '')}
      .opcoes=${this.contas.map((c) => ({ valor: String(c.id), rotulo: c.nome }))}
      @urbi:select-change=${this.aoEscolherConta}></mi-select>`;
  }

  // Miami Design (`miami/`): a moldura do app é dele — barra lateral de 240 px, barra superior de 40 px,
  // hero com trilha e título serifado e o conteúdo em cards. O app declara `"ui": false` no manifesto.
  static styles = [
    tokensDoApp,
    css`
      :host { display: flex; flex-direction: column; height: 100%; min-height: 0; overflow: hidden; background: var(--bg-app); color: var(--text-1); font: 400 12.5px/1.3 var(--font-body); }
      *, *::before, *::after { box-sizing: border-box; }
      a, button { transition: color .15s ease-out, background-color .15s ease-out, border-color .15s ease-out; }
      :focus-visible { outline: 2px solid var(--teal); outline-offset: 2px; }
      .app { display: grid; grid-template-columns: 240px minmax(0, 1fr); flex: 1 1 0; min-height: 0; }
      .app.sem-lateral { grid-template-columns: minmax(0, 1fr); }
      .sidebar { background: var(--bg-sidebar); padding: 20px 16px; display: flex; flex-direction: column; gap: 16px; min-height: 0; overflow-y: auto; scrollbar-width: thin; scrollbar-color: rgba(255, 255, 255, .25) transparent; }
      .logo { display: flex; align-items: center; gap: 8px; font: 500 20px/24px var(--font-display); color: var(--text-1); text-decoration: none; }
      .logo svg { width: 24px; height: 24px; flex: none; }
      .logo em { font-style: italic; font-weight: 400; color: var(--lime); }
      .eu { display: flex; align-items: center; gap: 10px; }
      .rotulo { font: 500 9px/12px var(--font-mono); letter-spacing: .12em; text-transform: uppercase; color: var(--text-3); }
      nav.menu { display: flex; flex-direction: column; gap: 4px; }
      .nav-item { display: flex; align-items: center; gap: 10px; height: 34px; padding: 0 10px; border: 1px solid transparent; border-radius: var(--r-inner); font: 400 15px/20px var(--font-display); color: var(--text-1); text-decoration: none; cursor: pointer; }
      .nav-item:hover { background: var(--surface-2); border-color: var(--border-strong); }
      .nav-item[aria-current='page'] { background: var(--surface-3); border-color: var(--border-strong); font-style: italic; }
      .nav-item urbi-icone { font-size: 16px; width: 16px; text-align: center; color: var(--c); }
      .fim { margin-top: auto; display: flex; flex-direction: column; gap: 4px; }
      .main { display: flex; flex-direction: column; gap: var(--gap); padding: 16px 24px 24px; min-width: 0; min-height: 0; overflow-y: auto; scrollbar-width: thin; scrollbar-color: rgba(255, 255, 255, .25) transparent; }
      .topo { display: flex; align-items: center; justify-content: flex-end; gap: 8px; min-height: 40px; flex: none; }
      .hero { position: relative; overflow: hidden; flex: none; background: var(--grad-hero); border: 1px solid var(--border); border-radius: var(--r-card); padding: 24px 28px; min-height: 190px; display: flex; flex-direction: column; justify-content: center; }
      .hero.interno { min-height: 120px; flex-direction: row; align-items: center; justify-content: space-between; gap: 16px; }
      .hero h1 { margin: 0; font: 400 28px/32px var(--font-display); color: var(--text-1); }
      .hero .acoes { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
      .greeting { font: 400 36px/40px var(--font-display); margin: 10px 0 12px; }
      .greeting em { font-style: italic; color: var(--pink); text-shadow: 0 0 18px rgba(255, 79, 160, .55); }
      .summary { font: 400 10.5px/17px var(--font-mono); letter-spacing: .08em; text-transform: uppercase; color: var(--text-2); max-width: 520px; margin: 0 0 16px; }
      .interno .trilha { margin-bottom: 10px; }
      .corpo { display: flex; flex-direction: column; gap: var(--gap); min-width: 0; }
      .corpo.cheio { flex: 1 1 auto; min-height: 520px; }
      .corpo.painel { flex: none; min-height: 0; }
      .corpo > mi-hospedeiro, .corpo > mi-stack { background: var(--surface-1); border: 1px solid var(--border); border-radius: var(--r-card);
        --mi-card-bg: var(--surface-2); --mi-card-raio: 10px; --mi-card-pad: 12px; --mi-card-gap: 10px; --mi-titulo-card: 15px; }
      .corpo > mi-stack { padding: var(--pad-card); }
      .inferior { display: none; }
      @media (max-width: 900px) {
        .app { grid-template-columns: minmax(0, 1fr); }
        .sidebar { display: none; }
        .main { padding: 16px 16px 80px; gap: 12px; }
        .hero, .hero.interno { min-height: 0; padding: 16px; }
        .hero h1 { font-size: 24px; line-height: 28px; }
        .greeting { font-size: 28px; line-height: 32px; }
        .hero.inicio .acoes { flex-wrap: nowrap; overflow-x: auto; scrollbar-width: none; }
        .hero.inicio .acoes mi-botao { flex: none; }
        .corpo.cheio { min-height: 70vh; }
        .inferior { position: fixed; left: 0; right: 0; bottom: 0; z-index: 40; height: 64px; display: grid; grid-auto-flow: column; grid-auto-columns: 1fr; background: var(--bg-sidebar); border-top: 1px solid var(--border); }
        .inferior a, .inferior button { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 6px; min-height: 44px; width: 100%; border: 0; background: transparent; color: var(--text-2); text-decoration: none; cursor: pointer;
          font: 500 8px/10px var(--font-mono); letter-spacing: .10em; text-transform: uppercase; }
        .inferior urbi-icone { font-size: 16px; }
        .inferior [aria-current='page'] { color: var(--teal); }
        .inferior mi-dropdown { display: flex; }
      }
    `,
  ];

  connectedCallback() {
    super.connectedCallback();
    ligarMiami();
    this.mediaLargura?.addEventListener('change', this.aoMudarLargura);
    aoMudarAssistente(() => this.requestUpdate());
    this.chegar(normalizar(urbiVerso.subRota()));
    this.cancelarRota = urbiVerso.escutarRota((sub) => {
      this.visita++;
      this.chegar(normalizar(sub));
    });
    this.aoMudarContexto();
    window.addEventListener('urbi:contexto-app', this.aoEventoContexto);
    // Atalhos de teclado (11.0.6, B10): busca, Criar e Assistente só na área do corretor, com conta.
    this.desligarAtalhos = instalarAtalhos(() => this.papeis.includes('corretor') && !this.semConta && !soNegociador());
  }

  /** O Assistente responde pela tela em que o corretor está; `/assistente` abre Hoje com ele aberto. */
  private chegar(sub: string) {
    // Nova decisão: a busca de conversa pendente perde a vez e o carregando dela não cobre esta tela.
    this.navegacao++;
    this.redirecionando = false;
    // Ficha pelo caminho antigo (`/clientes/7`): vira o cliente selecionado na Lista (P04), sem empilhar histórico.
    const ficha = fichaCanonica(sub, window.location.search);
    if (ficha) {
      history.replaceState(history.state, '', `${urbiVerso.href('/clientes')}${ficha}`);
      sub = '/clientes';
    }
    // Negociador humano (D7, D-125): a app abre direto nas Negociações atribuídas a ele, e qualquer outra
    // rota (Hoje, a área do corretor, `/assistente`) redireciona para lá, levando o `item` da notificação.
    if (soNegociador()) {
      const destino = destinoDoNegociador(sub, window.location.search);
      if (destino) {
        history.replaceState(history.state, '', `${urbiVerso.href('/negociacoes')}${destino.slice('/negociacoes'.length)}`);
        sub = '/negociacoes';
      }
    } else if (urbiVerso.contexto?.().carregado) {
      // P15 (D-96): para o corretor, `/negociacoes` é a visão Negociações de Clientes. Só com o contexto
      // carregado: antes, os papéis vêm vazios e o negociador humano seria confundido com corretor.
      const neg = negociacoesCanonica(sub, window.location.search);
      if (neg) {
        history.replaceState(history.state, '', `${urbiVerso.href('/clientes')}${neg}`);
        sub = '/clientes';
      }
    }
    // Recursos congelados (#287) com o interruptor desligado: a tela não abre e o endereço antigo leva ao lugar
    // novo (Conversas → ficha do cliente; Empreendimentos → carteira de Imóveis, com aviso). Gate só de tela.
    const congelado = this.recursos && !soNegociador() ? destinoCongelado(sub, window.location.search, this.recursos) : null;
    if (congelado) {
      if (congelado.conversa) {
        this.sub = sub;
        return this.levarConversaParaFicha(congelado.conversa);
      }
      if (congelado.aviso) avisarCongelado(congelado.aviso);
      history.replaceState(history.state, '', urbiVerso.href(congelado.para));
      sub = congelado.para;
    }
    this.sub = sub;
    this.avisarTela(sub);
    lembrarTela(sub);
    if (sub === '/assistente' && !soNegociador()) abrirAssistente();
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    desligarMiami();
    this.mediaLargura?.removeEventListener('change', this.aoMudarLargura);
    this.cancelarRota?.();
    this.desligarAtalhos?.();
    window.removeEventListener('urbi:contexto-app', this.aoEventoContexto);
  }

  private conteudo(tela: Tela | undefined, param?: string) {
    if (!this.carregado) return html`<mi-loading></mi-loading>`;
    if (!tela) {
      // O endereço recebido fica visível de propósito: é o diagnóstico do retorno de redirecionamento
      // (P-36, roteiro R.6). A query não volta por subRota() (overview.md). O menu do app não tem as
      // telas do corretor (D-113) e o externo nem o abre: o caminho é o início do app, que tem o menu no `nav` do shell.
      return html`<mi-estado-vazio expandir icone="fa-solid fa-compass" mensagem="Página não encontrada"
        submensagem="Endereço recebido: ${this.sub}${window.location.search}. Abra o início do app (${urbiVerso.href('/')}) e escolha a tela no menu do app, no nome do app na barra do shell."></mi-estado-vazio>`;
    }
    if (!this.liberada(tela)) {
      const quem = tela.papel === 'corretor' ? 'corretor' : 'equipe da plataforma (operacao)';
      return html`<mi-estado-vazio expandir icone="fa-solid fa-lock" mensagem="Esta área não está liberada para você"
        submensagem="Ela é do papel ${quem}. Peça ao administrador do app para atribuir o papel em Configurações › Usuários."></mi-estado-vazio>`;
    }
    // Sem conta não há carteira para mostrar: explica o que fazer em vez de cada tela dar erro.
    if (this.faltaConta(tela)) {
      return html`<mi-estado-vazio expandir icone="fa-solid fa-building-user" mensagem="Você ainda não está em nenhuma conta"
        submensagem=${MENSAGEM_SEM_CONTA_TELA}></mi-estado-vazio>`;
    }
    // Endereço de recurso congelado (#287): espera o interruptor (ou o cliente da conversa) para decidir.
    if (this.esperandoRecursos()) return html`<mi-loading></mi-loading>`;
    // `keyed` pelo endereço e pela navegação: trocar de cliente recria a tela em vez de reaproveitar o estado.
    const conteudo = keyed(this.chaveDaTela(), tela.render(param, this, this.chaveDaTela));
    // Telas fora da moldura (migram nos itens B2 a B9) dividem a página com o Assistente quando ele abre.
    return tela.papel === 'corretor' && !tela.moldura ? comAssistente(conteudo) : conteudo;
  }

  /** O endereço é de recurso congelado e ainda não se sabe se abre (interruptor não lido ou redirecionando). */
  private esperandoRecursos = () =>
    this.redirecionando || (!this.recursos && !soNegociador() && !!destinoCongelado(this.sub, window.location.search, RECURSOS_DESLIGADOS));

  private liberada = (tela: Tela) => [tela.papel, ...(tela.tambem ?? [])].some((p) => this.papeis.includes(p));
  private faltaConta = (tela: Tela) => tela.papel !== 'operacao' && this.semConta;

  /**
   * A página mostra a moldura de fato (e não o carregando, a falta de papel ou de conta, que `conteudo`
   * desenha no lugar). Só aí ela vai sem o teto de 1200 px do `urbi-shell-page` (prop `dashboard`,
   * ui-componentes-layout.md), para as colunas usarem a área do app inteira (#164); o respiro continua
   * o do `.container` da página. Estados de página inteira e telas fora da moldura seguem com o teto.
   */
  private naMoldura = (tela: Tela | undefined) => !!tela?.moldura && this.carregado && this.liberada(tela) && !this.faltaConta(tela);

  /**
   * A chave da tela (`sub|conta|visita`): trocar de endereço, de conta (a de trabalho, inclusive a conta
   * única de escrita) ou navegar de novo recria a tela (`keyed`). O estado é da instância que nasceu com
   * a chave; a continuação assíncrona de uma instância antiga é descartada pelo guarda do envio
   * (`chamarApi` rejeita com `ContaTrocada`, apoio.ts) e, antes de enviar, pelo gesto da conta.
   */
  private chaveDaTela = () => `${this.sub}|${this.conta}|${this.visita}`;

  /** Criar em toda tela do corretor; o Assistente no cabeçalho só nas telas ainda fora da moldura (a moldura o põe na coluna esquerda). */
  private acoes(tela: Tela | undefined) {
    if (!tela || tela.papel !== 'corretor' || !this.papeis.includes('corretor') || this.semConta) return nothing;
    return html`${menuCriar()}${tela.moldura ? nothing : botaoAssistente()}`;
  }

  /**
   * Menu do app (D-140, decisão do dono de 07/12/2026; desenho Miami de 14/12/2026): as seções numa barra
   * lateral de 240 px no computador e numa barra inferior no celular, em toda tela do corretor.
   */
  private itemDoMenu(chave: ChaveTela | null, tela: Tela | undefined): string | null {
    if (!chave || !tela || tela.papel !== 'corretor' || !this.carregado || !this.liberada(tela) || this.faltaConta(tela) || soNegociador()) return null;
    return ITEM_DO_MENU[chave];
  }

  private irPara = (e: MouseEvent, rota: string) => {
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    urbiVerso.navegarSub(rota);
  };

  private itemNav(m: (typeof MENU)[number], i: number, ativo: string) {
    return html`<a class="nav-item" href=${urbiVerso.href(m.rota)} aria-current=${m.rota === ativo ? 'page' : nothing} style=${`--c:var(${CORES_MENU[i % CORES_MENU.length]})`}
      @click=${(e: MouseEvent) => this.irPara(e, m.rota)}><urbi-icone classe=${m.icone}></urbi-icone><span>${m.titulo}</span></a>`;
  }

  private barraLateral(ativo: string) {
    const nome = urbiVerso.usuario()?.nome ?? '';
    const seccoes = MENU.filter((m) => m.rota !== '/ajustes');
    const ajustes = MENU.filter((m) => m.rota === '/ajustes');
    return html`<aside class="sidebar">
      <a class="logo" href=${urbiVerso.href('/')} @click=${(e: MouseEvent) => this.irPara(e, '/')}>${LOGO}<span>Portal<em>corretor</em></span></a>
      <div class="eu">
        <mi-avatar nome=${nome} tamanho="36" title=${nome}></mi-avatar>
        <mi-dropdown flutuante>
          <mi-botao slot="trigger" icone="fa-solid fa-plus" ariaLabel="Criar" title="Criar (C)"></mi-botao>
          <div slot="menu">${OPCOES_CRIAR.map((o) => html`<mi-dropdown-item icone=${o.icone} @urbi:dropdown-select=${() => criar(o.id)}>${o.rotulo}</mi-dropdown-item>`)}</div>
        </mi-dropdown>
      </div>
      <div class="rotulo">Seu escritório</div>
      <nav class="menu" aria-label="Seções">${seccoes.map((m, i) => this.itemNav(m, i, ativo))}</nav>
      <div class="fim">${ajustes.map((m, i) => this.itemNav(m, seccoes.length + i, ativo))}</div>
    </aside>`;
  }

  private barraInferior(ativo: string) {
    const item = (m: (typeof MENU)[number]) => html`<a href=${urbiVerso.href(m.rota)} aria-current=${m.rota === ativo ? 'page' : nothing}
      @click=${(e: MouseEvent) => this.irPara(e, m.rota)}><urbi-icone classe=${m.icone}></urbi-icone><span>${m.titulo}</span></a>`;
    const resto = MENU.slice(4);
    return html`<nav class="inferior" aria-label="Seções">
      ${MENU.slice(0, 4).map(item)}
      ${resto.length === 1
        ? item(resto[0])
        : html`<mi-dropdown flutuante>
            <button slot="trigger" type="button" aria-current=${resto.some((m) => m.rota === ativo) ? 'page' : nothing}><urbi-icone classe="fa-solid fa-ellipsis"></urbi-icone><span>Mais</span></button>
            <div slot="menu">${resto.map((m) => html`<mi-dropdown-item icone=${m.icone} @urbi:dropdown-select=${() => urbiVerso.navegarSub(m.rota)}>${m.titulo}</mi-dropdown-item>`)}</div>
          </mi-dropdown>`}
    </nav>`;
  }

  /** Trilha do hero: `APP / PÁGINA · DIA DA SEMANA, DIA DE MÊS`, no fuso da conta. */
  private trilha(titulo: string) {
    let dia = '';
    try {
      dia = new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: fusoDaConta() });
    } catch {
      dia = new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });
    }
    return html`<div class="rotulo trilha">Portal do Corretor / ${titulo} · ${dia}</div>`;
  }

  /** Hero: na tela Hoje, a saudação com o resumo do dia e as ações rápidas; nas demais, o reduzido com o título e o Criar. */
  private hero(chave: ChaveTela | null, tela: Tela | undefined) {
    const titulo = tela?.titulo ?? 'Portal do Corretor';
    const comAcoes = !!tela && tela.papel === 'corretor' && this.papeis.includes('corretor') && !this.semConta;
    if (chave === 'hoje' && comAcoes && this.carregado) {
      const hora = horaDaConta();
      const cumprimento = hora < 5 ? 'Boa noite' : hora < 12 ? 'Bom dia' : hora < 18 ? 'Boa tarde' : 'Boa noite';
      const nome = urbiVerso.usuario()?.nome ?? '';
      const resumo = resumoDeHoje();
      return html`<header class="hero inicio">
        ${this.trilha(titulo)}
        <h1 class="greeting">${cumprimento}${nome ? html`, <em>${nome}</em>` : nothing}</h1>
        ${resumo ? html`<p class="summary">${resumo}</p>` : nothing}
        <div class="acoes">${OPCOES_CRIAR.map((o) => html`<mi-botao variante="secundario" @click=${() => criar(o.id)}>+ ${o.rotulo.replace(/^Nov[oa] /, '').replace(/^./, (l) => l.toUpperCase())}</mi-botao>`)}</div>
      </header>`;
    }
    return html`<header class="hero interno">
      <div>${this.trilha(titulo)}<h1>${titulo}</h1></div>
      <div class="acoes">${this.acoes(tela)}</div>
    </header>`;
  }

  /** Computador (acima de 900 px, o corte do celular): só aí a barra lateral aparece; abaixo, a barra inferior. */
  @state() private largo = typeof window === 'undefined' || !window.matchMedia ? true : !window.matchMedia('(max-width: 900px)').matches;
  private mediaLargura = typeof window === 'undefined' || !window.matchMedia ? null : window.matchMedia('(max-width: 900px)');
  private aoMudarLargura = () => {
    this.largo = !this.mediaLargura?.matches;
  };

  render() {
    // A equipe da plataforma não tem carteira: em Hoje ela cai direto na lista de corretores.
    const soEquipe = !this.papeis.includes('corretor') && this.papeis.includes('operacao');
    const { chave, param } = this.sub === '/' && soEquipe ? { chave: 'corretores' as const, param: undefined } : resolverEndereco(this.sub);
    const tela = chave ? TELAS[chave] : undefined;
    const ativo = this.itemDoMenu(chave ?? null, tela);
    const conteudo = this.conteudo(tela, param);
    const lateral = ativo !== null && this.largo;
    return html`<div class="app ${lateral ? '' : 'sem-lateral'}">
      ${lateral ? this.barraLateral(ativo) : nothing}
      <main class="main">
        <div class="topo">${this.seletorDeConta()}${ativo !== null ? html`${botaoBuscarColuna()}${botaoAssistenteColuna()}` : nothing}</div>
        ${this.hero(chave ?? null, tela)}
        <div class="corpo ${this.naMoldura(tela) ? 'cheio' : ''}">${conteudo}</div>
      </main>
      ${ativo !== null && !this.largo ? this.barraInferior(ativo) : nothing}
    </div>`;
  }
}

/** A hora do dia (0 a 23) no fuso da conta, para o cumprimento do hero. */
function horaDaConta(): number {
  try {
    return Number(new Intl.DateTimeFormat('pt-BR', { hour: 'numeric', hour12: false, timeZone: fusoDaConta() }).format(new Date())) % 24;
  } catch {
    return new Date().getHours();
  }
}

/** Uma cor de acento por ícone da navegação (skill, § Cores). */
const CORES_MENU = ['--pink', '--teal', '--amber', '--violet', '--pink-soft', '--lime'];

/** Símbolo do logotipo: sol sobre o horizonte, desenho próprio em traço. */
const LOGO = html`<svg viewBox="0 0 24 24" fill="none" stroke="#C9E265" stroke-width="1.5" stroke-linecap="round" aria-hidden="true">
  <path d="M5 14a7 7 0 0 1 14 0" /><path d="M3 14h18" /><path d="M6 17.5h12" /><path d="M9 21h6" />
</svg>`;
