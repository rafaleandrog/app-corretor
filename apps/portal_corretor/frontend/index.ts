import { LitElement, html, css, nothing } from 'lit';
import { customElement, state } from 'lit/decorators.js';
import { keyed } from 'lit/directives/keyed.js';
import type { UrbiVersoAPI } from '@urbiverso/sdk';
import { aoAbrirHoje, cabecalhoHoje, relerHoje, renderHoje } from './telas/inicio.js';
import { TAREFA_CRIADA } from './telas/agenda.js';
import { aoAbrirParaVoce, cabecalhoParaVoce, renderParaVoce } from './telas/para-voce.js';
import './telas/corretores.js';
import { cabecalhoClientes, cabecalhoNegociacoes, renderClientes, renderNegociacoes } from './telas/clientes.js';
import { cabecalhoConversas, renderConversas } from './telas/conversas.js';
import { aoAbrirImportar, cabecalhoImportar, renderImportar } from './telas/importar.js';
import { cabecalhoImoveis, renderImoveis } from './telas/imoveis.js';
import { cabecalhoNovoImovel, renderNovoImovel } from './telas/novo-imovel.js';
import { aoAbrirNumeros, cabecalhoNumeros, renderNumeros } from './telas/desempenho.js';
import { aoAbrirPagina, cabecalhoPagina, renderPagina } from './telas/pagina.js';
import './telas/previa-pagina.js';
import { cabecalhoEstudio, renderEstudio } from './telas/estudio.js';
import { aoAbrirAjustes, cabecalhoAjustes, renderAjustes } from './telas/ajustes.js';
import { abrirAssistente, aoMudarAssistente, contaDoAssistente, janelaAssistente, lembrarTela } from './telas/assistente.js';
import { aoMudarBusca, janelaBuscar } from './telas/buscar.js';
import { aoMudarAtividade, modalAtividade } from './telas/nova-atividade.js';
import { aoMudarNovoCliente, modalNovoCliente } from './telas/novo-cliente.js';
import { destinoCongelado, destinoDoNegociador, enderecoDaConversaNaFicha, enderecoDoAssistente, fichaCanonica, negociacoesCanonica, normalizar, redirecionar, resolverEndereco, type ChaveTela } from './enderecos.js';
import { acoesDoCabecalho, aoMudarFrase, fraseDoCabecalho, voltarDoCabecalho, type Cabecalho } from './cabecalho.js';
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
  /** O título enquanto a tela não está aberta (carregando, sem papel, sem conta) e o de quem não tem `cabecalho`. */
  titulo: string;
  /**
   * Título, frase de estado, Voltar e ações da tela aberta (`Cabecalho`, cabecalho.ts). Roda a cada redesenho,
   * com o mesmo `atualizar` e o mesmo `param` do `render`; a tela não desenha o próprio título.
   */
  cabecalho?: (atualizar: () => void, param?: string) => Cabecalho;
  papel: Papel;
  /** Outros papéis que também abrem a tela (o negociador humano só em Negociações, D-125). */
  tambem?: Papel[];
  /**
   * `app` é o componente raiz: telas montadas direto no body da página pedem redesenho a ele. `chave` lê a
   * chave VIGENTE do `keyed` de `conteudo` (endereço, conta e visita): a tela com estado de instância (o
   * Estúdio) guarda a de quando nasceu e, quando ela muda, sabe que já não é a tela da página.
   */
  render: (param?: string, app?: LitElement, chave?: () => string) => unknown;
  /** A tela já vem na moldura do Padrão B (lista, foco, contexto). */
  moldura?: boolean;
  /** Tela que guarda os dados fora do componente: a cada entrada (e troca de conta) eles são relidos. */
  aoAbrir?: () => void;
}

// Uma entrada por tela; os endereços (com os apelidos antigos) estão em `enderecos.ts`. A tela só
// abre para quem tem o papel; o backend barra de novo.
const TELAS: Record<ChaveTela, Tela> = {
  // Início (antes "Hoje", F22/D-152) é só do corretor: o negociador humano entra direto nas Negociações (D-125).
  hoje: { titulo: 'Início', papel: 'corretor', moldura: true, aoAbrir: aoAbrirHoje, render: (_p, app) => renderHoje(() => app?.requestUpdate()), cabecalho: cabecalhoHoje },
  // Para você (I4): só do corretor, fora do menu; a rota `GET /para-voce` também só responde ao corretor.
  para_voce: { titulo: 'Para você', papel: 'corretor', moldura: true, aoAbrir: aoAbrirParaVoce, render: (_p, app) => renderParaVoce(() => app?.requestUpdate()), cabecalho: cabecalhoParaVoce },
  negociacoes: { titulo: 'Negociações', papel: 'corretor', tambem: ['negociador'], moldura: true, render: (_p, app) => renderNegociacoes(() => app?.requestUpdate()), cabecalho: cabecalhoNegociacoes },
  // Conversas (P02, D-116): a caixa de conversas do corretor; o item fica em `?item=`.
  conversas: { titulo: 'Conversas', papel: 'corretor', moldura: true, render: (_p, app) => renderConversas(() => app?.requestUpdate()), cabecalho: cabecalhoConversas },
  clientes: { titulo: 'Clientes', papel: 'corretor', moldura: true, render: (_p, app) => renderClientes(() => app?.requestUpdate()), cabecalho: cabecalhoClientes },
  importar: { titulo: 'Importar clientes', papel: 'corretor', moldura: true, aoAbrir: aoAbrirImportar, render: (_p, app) => renderImportar(() => app?.requestUpdate()), cabecalho: cabecalhoImportar },
  // `/clientes/:id` é apelido: `chegar` troca o endereço por `/clientes?item=:id` antes de desenhar.
  cliente: { titulo: 'Clientes', papel: 'corretor', moldura: true, render: (_p, app) => renderClientes(() => app?.requestUpdate()), cabecalho: cabecalhoClientes },
  imoveis: { titulo: 'Imóveis', papel: 'corretor', moldura: true, render: (_p, app) => renderImoveis(() => app?.requestUpdate()), cabecalho: () => cabecalhoImoveis() },
  // Novo imóvel em 4 passos (P07, M3), na moldura: passos à esquerda, o passo no centro, a qualidade à direita.
  novo_imovel: { titulo: 'Novo imóvel', papel: 'corretor', moldura: true, render: (_p, app) => renderNovoImovel(() => app?.requestUpdate()), cabecalho: cabecalhoNovoImovel },
  // A ficha abre na moldura de Imóveis, com o item já escolhido (P06).
  imovel: { titulo: 'Imóveis', papel: 'corretor', moldura: true, render: (id, app) => renderImoveis(() => app?.requestUpdate(), { imovel: Number(id) || undefined }), cabecalho: () => cabecalhoImoveis('carteira') },
  empreendimento: {
    titulo: 'Imóveis',
    papel: 'corretor',
    moldura: true,
    cabecalho: () => cabecalhoImoveis('empreendimentos'),
    render: (id, app) => renderImoveis(() => app?.requestUpdate(), { empreendimento: Number(id) || undefined }),
  },
  // O Estúdio guarda o estado na instância da tela (estudio.ts): a chave de `conteudo` (endereço, conta e
  // visita) recria a instância na troca de conta, na navegação e na volta ao Estúdio. Sem `aoAbrir`.
  estudio: { titulo: 'Estúdio', papel: 'corretor', moldura: true, render: (_p, app, chave) => renderEstudio(() => app?.requestUpdate(), chave), cabecalho: cabecalhoEstudio },
  pagina: { titulo: 'Página', papel: 'corretor', moldura: true, aoAbrir: aoAbrirPagina, render: (_p, app) => renderPagina(() => app?.requestUpdate()), cabecalho: cabecalhoPagina },
  numeros: { titulo: 'Números', papel: 'corretor', moldura: true, aoAbrir: aoAbrirNumeros, render: (_p, app) => renderNumeros(() => app?.requestUpdate()), cabecalho: cabecalhoNumeros },
  ajustes: { titulo: 'Ajustes', papel: 'corretor', moldura: true, aoAbrir: aoAbrirAjustes, render: (_p, app) => renderAjustes(() => app?.requestUpdate()), cabecalho: cabecalhoAjustes },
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
  /** A conta da última leitura de `GET /conta` (`undefined`: nenhuma) e o número dela: só a mais recente vale. */
  private contaLida: number | null | undefined;
  private leitura = 0;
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
   * `GET /conta`, uma vez por conta de trabalho. Os recursos congelados (#287) são parâmetro da instância: só a
   * primeira resposta decide o endereço de novo (a tela congelada redireciona). O fuso (#262) é de cada conta:
   * nas trocas seguintes a tela só se redesenha com ele. Conta trocada no meio: vale a leitura da conta nova.
   * Falhou: a conta não fica como lida, e o próximo evento de contexto do app tenta de novo (nunca sozinho).
   */
  private lerRecursos() {
    if (this.contaLida === this.conta || !this.carregado || this.semConta || !this.papeis.includes('corretor') || soNegociador()) return;
    this.contaLida = this.conta;
    const minha = ++this.leitura;
    void carregarRecursos().then((r) => {
      if (minha !== this.leitura) return;
      if (!r) {
        // A conta mudou sem gerar leitura nova (o app ainda não soube, ou ficou sem conta) e a resposta foi
        // descartada: lê de novo. Numa ida e volta comum, a resposta velha já saiu no `minha !== this.leitura`.
        this.contaLida = undefined;
        return this.lerRecursos();
      }
      if (r.falhou) this.contaLida = undefined;
      const primeira = !this.recursos;
      this.recursos = r.recursos;
      if (primeira) {
        this.chegar(normalizar(urbiVerso.subRota()));
      }
      this.redesenharComFuso();
    });
  }

  /** O fuso chegou: redesenha a página e os componentes que mostram hora no fuso da conta. */
  private redesenharComFuso() {
    this.redesenharDentro('pc-conversa-mensagens');
  }

  /**
   * Redesenha, sem recriar, a app e os componentes dela com este começo de nome, em qualquer profundidade: o Lit só
   * alcança pela raiz os que recebem propriedade nova.
   */
  private redesenharDentro(comeco: string) {
    this.requestUpdate();
    const andar = (raiz: ParentNode) => {
      for (const el of raiz.querySelectorAll('*')) {
        if (el.localName.startsWith(comeco)) (el as LitElement).requestUpdate?.();
        if (el.shadowRoot) andar(el.shadowRoot);
      }
    };
    if (this.shadowRoot) andar(this.shadowRoot);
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
    this.lerRecursos();
  };

  /**
   * A conta escolhida em outra aba do navegador (#505): a escolha mora no `localStorage`, e só as outras abas recebem
   * o `storage`. Os pedidos daqui já sairiam com a conta nova, então a tela troca junto, como na escolha pelo seletor.
   */
  private aoGuardarEmOutraAba = () => {
    if (contaDeTrabalho() === this.conta) return;
    this.mudarConta();
    this.lerRecursos();
    this.avisarTroca();
  };

  /**
   * A troca não foi feita aqui: um aviso curto diz a conta que ficou. Com esta aba escondida ele sumiria sem ser visto,
   * então espera a volta a ela, e várias trocas no meio viram um aviso só. A tela foi recriada: nada sobre o digitado.
   */
  private avisarTroca = () => {
    document.removeEventListener('visibilitychange', this.avisarTroca);
    if (document.hidden) return document.addEventListener('visibilitychange', this.avisarTroca);
    const nome = this.contas.length > 1 && this.contas.find((c) => c.id === this.conta)?.nome;
    if (nome) urbiVerso.notificar(`A conta foi trocada em outra aba do navegador. Agora você está em ${nome}.`, 'info');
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

  /** Tarefa criada com o corretor no Início: os dados dele são relidos, sem recriar a tela. */
  private aoCriarTarefa = () => {
    if (resolverEndereco(this.sub).chave === 'hoje' && this.naMoldura(TELAS.hoje)) void relerHoje(() => this.requestUpdate());
  };

  private seletorDeConta() {
    if (this.contas.length < 2) return nothing;
    return html`<urbi-select label="Conta" valor=${String(this.conta ?? '')}
      .opcoes=${this.contas.map((c) => ({ valor: String(c.id), rotulo: c.nome }))}
      @urbi:select-change=${this.aoEscolherConta}></urbi-select>`;
  }

  // Réplica local do contrato `:host` de tela raiz (ui.md § Cadeia de altura). App plugável não
  // importa `estiloPagina` de @urbiverso/ui; layout, respiro e tipografia ficam nos primitivos.
  static styles = css`
    :host { display: flex; flex-direction: column; height: 100%; min-height: 0; overflow: hidden; }
  `;

  connectedCallback() {
    super.connectedCallback();
    this.mediaLargura?.addEventListener('change', this.aoMudarLargura);
    for (const registrar of [aoMudarAssistente, aoMudarBusca, aoMudarAtividade, aoMudarNovoCliente]) registrar(() => this.requestUpdate());
    aoMudarFrase(() => this.requestUpdate());
    this.chegar(normalizar(urbiVerso.subRota()));
    this.cancelarRota = urbiVerso.escutarRota((sub) => {
      this.visita++;
      this.chegar(normalizar(sub));
    });
    this.aoMudarContexto();
    window.addEventListener('urbi:contexto-app', this.aoEventoContexto);
    window.addEventListener('storage', this.aoGuardarEmOutraAba);
    window.addEventListener(TAREFA_CRIADA, this.aoCriarTarefa);
    // Atalhos de teclado (11.0.6, B10): busca, Criar e Assistente só na área do corretor, com conta.
    this.desligarAtalhos = instalarAtalhos(this.temJanelas);
  }

  /** O Assistente responde pela tela em que o corretor está; `/assistente` abre o Início com ele aberto. */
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
    // rota (Início, a área do corretor, `/assistente`) redireciona para lá, levando o `item` da notificação.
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
      // Endereço antigo (rodada 5, roteiro § 12.4): a barra passa a mostrar o lugar de hoje, com a query que veio.
      const novo = redirecionar(sub, window.location.search);
      if (novo) {
        const [caminho, query] = novo.split('?');
        history.replaceState(history.state, '', `${urbiVerso.href(caminho)}${query ? `?${query}` : ''}`);
        sub = caminho;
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
    lembrarTela(enderecoDoAssistente(sub, window.location.search));
    if (sub === '/assistente' && !soNegociador()) abrirAssistente();
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this.mediaLargura?.removeEventListener('change', this.aoMudarLargura);
    this.cancelarRota?.();
    this.desligarAtalhos?.();
    window.removeEventListener('urbi:contexto-app', this.aoEventoContexto);
    window.removeEventListener('storage', this.aoGuardarEmOutraAba);
    document.removeEventListener('visibilitychange', this.avisarTroca);
    window.removeEventListener(TAREFA_CRIADA, this.aoCriarTarefa);
  }

  private conteudo(tela: Tela | undefined, param?: string) {
    if (!this.carregado) return html`<urbi-loading></urbi-loading>`;
    if (!tela) {
      // O endereço recebido fica visível de propósito: é o diagnóstico do retorno de redirecionamento
      // (P-36, roteiro R.6). A query não volta por subRota() (overview.md). O menu do app não tem as
      // telas do corretor (D-113) e o externo nem o abre: o caminho é o início do app, que tem o menu no `nav` do shell.
      return html`<urbi-estado-vazio expandir icone="fa-solid fa-compass" mensagem="Página não encontrada"
        submensagem="Endereço recebido: ${this.sub}${window.location.search}. Abra o início do app (${urbiVerso.href('/')}) e escolha a tela no menu do app, no nome do app na barra do shell."></urbi-estado-vazio>`;
    }
    if (!this.liberada(tela)) {
      const quem = tela.papel === 'corretor' ? 'corretor' : 'equipe da plataforma (operacao)';
      return html`<urbi-estado-vazio expandir icone="fa-solid fa-lock" mensagem="Esta área não está liberada para você"
        submensagem="Ela é do papel ${quem}. Peça ao administrador do app para atribuir o papel em Configurações › Usuários."></urbi-estado-vazio>`;
    }
    // Sem conta não há carteira para mostrar: explica o que fazer em vez de cada tela dar erro.
    if (this.faltaConta(tela)) {
      return html`<urbi-estado-vazio expandir icone="fa-solid fa-building-user" mensagem="Você ainda não está em nenhuma conta"
        submensagem=${MENSAGEM_SEM_CONTA_TELA}></urbi-estado-vazio>`;
    }
    // Endereço de recurso congelado (#287): espera o interruptor (ou o cliente da conversa) para decidir.
    if (this.esperandoRecursos()) return html`<urbi-loading></urbi-loading>`;
    // `keyed` pelo endereço e pela navegação: trocar de cliente recria a tela em vez de reaproveitar o estado.
    return keyed(this.chaveDaTela(), tela.render(param, this, this.chaveDaTela));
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

  /** Buscar, Assistente e Criar: em toda tela do corretor, para quem é corretor e tem conta (o negociador humano não tem os três). */
  private temAcoesComuns = (tela: Tela | undefined) => tela?.papel === 'corretor' && this.papeis.includes('corretor') && !this.semConta;

  /** O Assistente, o Buscar e as janelas de criação (e as teclas deles): da área do corretor, com conta. */
  private temJanelas = () => this.papeis.includes('corretor') && !this.semConta && !soNegociador();

  /** Uma vez por página, fora das telas: abrir e fechar não recria nem redimensiona a tela de baixo (R5-04). */
  private janelas = () => (this.temJanelas() ? html`${janelaAssistente()}${janelaBuscar()}${modalAtividade()}${modalNovoCliente()}` : nothing);

  /** O cabeçalho que a tela informa; carregando, sem papel ou sem conta, só o título. */
  private cabecalho(tela: Tela | undefined, param?: string): Cabecalho {
    if (tela?.cabecalho && this.naMoldura(tela)) return tela.cabecalho(() => this.requestUpdate(), param);
    return { titulo: tela?.titulo ?? 'Portal do Corretor' };
  }

  /**
   * Largura (corte de 900 px dos primitivos): ao cruzar, a app redesenha todo componente `pc-*` (alguns ainda têm `escutarCelular` próprio);
   * basta ler `celular()` no desenho. Quem usa `moldura` não é recriado (#505). Página e Para você trocam a
   * `moldura` por `telaInteira`: o conteúdo delas é refeito, e só continua o que guardam fora dos elementos. O menu lateral
   * fixo da D-140 saiu na rodada 4 (D-155, `specs/layout/README.md` § 7): o menu é o `nav` do manifesto, no nome do app.
   */
  private mediaLargura = typeof window === 'undefined' || !window.matchMedia ? null : window.matchMedia('(max-width: 900px)');
  private aoMudarLargura = () => this.redesenharDentro('pc-');

  render() {
    // A equipe da plataforma não tem carteira: no Início ela cai direto na lista de corretores.
    const soEquipe = !this.papeis.includes('corretor') && this.papeis.includes('operacao');
    const { chave, param } = this.sub === '/' && soEquipe ? { chave: 'corretores' as const, param: undefined } : resolverEndereco(this.sub);
    const tela = chave ? TELAS[chave] : undefined;
    const conteudo = this.conteudo(tela, param);
    const cab = this.cabecalho(tela, param);
    return html`<urbi-shell-page titulo=${cab.titulo} subtitulo=${this.naMoldura(tela) ? fraseDoCabecalho(cab) : ''} ?dashboard=${this.naMoldura(tela)}>
      ${voltarDoCabecalho(cab)}${acoesDoCabecalho(cab, { comum: this.temAcoesComuns(tela), conta: this.seletorDeConta() })}${conteudo}
    </urbi-shell-page>${this.janelas()}`;
  }
}
