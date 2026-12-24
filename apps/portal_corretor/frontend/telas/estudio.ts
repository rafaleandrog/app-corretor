import { LitElement, html, nothing, type TemplateResult } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import { AsyncDirective, directive } from 'lit/async-directive.js';
import type { CampoFormulario, UrbiVersoAPI } from '@urbiverso/sdk';
import { FERRAMENTA, FERRAMENTAS_NA_TELA, MAX_SLIDES, ROTULO_FORMATO, ROTULO_OBJETIVO, type Ferramenta, type Formato, type Objetivo } from '../../comum/estudio';
import {
  acaoPrincipal,
  arquivosParaBaixar,
  corpoNovaPeca,
  FORMATOS_NOVA_PECA,
  proximoPasso,
  semArte,
  TRAVADA,
  type AcaoPrincipal,
  type PecaTela,
} from '../../comum/estudio-pedidos';
import {
  campanhaDoLink,
  chipsDaLista,
  diaCurto,
  filtroValido,
  formatoDaPeca,
  numerosDaPeca,
  numerosDoAlto,
  pecaAberta,
  pecasDoFiltro,
  quandoCurto,
  situacaoDaPeca,
  tituloDaPeca,
  type ResumoMes,
} from '../../comum/estudio-lista';
import {
  chamarApi,
  gesto,
  contaDeTrabalho,
  ehContaTrocada,
  enviar,
  falhaAmbigua,
  filtrosDaUrl,
  filtrosNaUrl,
  formularioQueSalva,
  juntarDataHora,
  mensagemDeErro,
  pedidoDeCriar,
  subirArquivo,
  type Acao,
  type Gesto,
} from '../apoio.js';
import { DICA_IA_INDISPONIVEL, estadoDaFalha, estadoTela } from '../estados.js';
import type { Cabecalho } from '../cabecalho.js';
import { celular, moldura } from '../moldura.js';

declare const urbiVerso: UrbiVersoAPI;

type Peca = PecaTela & Record<string, any>;
/** A resposta de `POST /estudio/pedido` e `/estudio/pacote`; `conferida`: achada na releitura depois de uma falha ambígua. */
interface RespostaCriar {
  pecas: Peca[];
  ia?: boolean;
  conferida?: boolean;
}
const FRASE_PECAS_PARCIAIS = 'Algumas peças já foram criadas; confira em Peças antes de pedir de novo.';
const FORMATOS_DO_PACOTE = ['post_1x1', 'carrossel', 'story'];
const FRASE_PECAS_EM_DUVIDA = 'A resposta não chegou, e as peças podem ter sido criadas. Cancele e confira a lista antes de criar de novo.';
interface Marca {
  creci: string | null;
  logo_url: string | null;
  foto_url: string | null;
  referencias: { id: number; url: string }[];
}
interface Conexao {
  instagram: { usuario: string; ultimo_erro: string | null } | null;
  disponivel: boolean;
  ja_conectou?: boolean;
}
/** A descrição da peça (GET /estudio/pecas/:id/instrucao): o texto, as fotos e o logo para anexar. */
interface Instrucao {
  ferramenta: Ferramenta;
  prompt: string;
  onde: string;
  fotos: { url: string }[];
  logo_url: string | null;
  referencias: { id: number }[];
  abrir: string | null;
}

// `motor` guarda os valores de sempre (D-86, D-89): `canva_ia` é a arte feita no Canva, `upload` a de
// outra ferramenta; `interno` só existe nas peças antigas, do gerador do app que saiu.
const MOTOR_FRASE: Record<string, string> = { interno: 'gerada pelo app', canva_ia: 'feita no Canva', upload: 'feita em outra ferramenta' };
const QUINZE_MIN = 15 * 60e3;

// Estúdio da rodada 4 (I7, issue #386; spec 11.1 P08, D-105, D-155). O comportamento da arte é o de D-89 a D-91: o
// app escreve os textos e a DESCRIÇÃO da arte (instruções em inglês, texto da arte em português); a arte é feita
// fora do app, no Canva IA (ou em outra ferramenta), e enviada na própria peça. Sem aprovação por janela (D-86),
// sem preenchimento automático do Canva e sem créditos (D-87). Nada é publicado nem agendado sem o clique do corretor.
//
// Moldura de duas colunas (specs/layout/README.md § 7): à esquerda a lista de peças (os dois números do alto, os
// filtros com contagem e uma linha por peça); à direita o foco, que é a Peça aberta ou a Nova peça. No celular, uma
// coluna de cada vez. A peça aberta fica em `?item=<id>` e o filtro em `?filtro=` (o `?pedido=` e o `?etapa=` de
// antes seguem abrindo: o pedido abre a primeira peça dele). A Nova peça vem do botão Novo ou do Criar (`?criar=post`).
//
// Números por peça, o link com campanha e os dois números do alto vêm da rota (B5): sem eles a tela não mostra
// nada no lugar (nunca um zero inventado), e a legenda é sempre "pelo link da peça", nunca "do Instagram".
//
// ---------- O estado é da INSTÂNCIA da tela (decisão de desenho do B6) ----------
//
// Cada `Estudio` é uma instância da tela, nascida quando ela entra no DOM e encerrada quando sai. Todo
// o estado (peças, marca, ação em andamento, descrições abertas, Nova peça) é dela; nada fica no módulo, nem passa
// de uma instância para outra, a não ser o `?item=`/`?filtro=` que ela mesma escreve na URL e lê ao nascer.
//
// - Troca de conta é instância nova: o app recria o conteúdo pela chave `sub|conta|visita`
//   (frontend/index.ts, `keyed`); a instância guarda a chave com que nasceu e, quando a do app muda, já
//   não está viva. Sair do Estúdio, ir a outra app ou perder o contexto tira a diretiva do DOM
//   (`disconnected`), e a instância morre também.
//   A chave é conferida pela instância porque o `keyed` do lit 3 não avisa as diretivas assíncronas na
//   troca de chave: ele zera o valor da parte antes de limpá-la, e o `disconnected()` delas não roda
//   (lit-html/async-directive.js, `notifyChildPartConnectedChanged` lê o valor já zerado). Sem isso a
//   instância velha seguiria "viva", fora da tela.
// - Ao nascer, a instância começa do zero, consome o `?criar=post` e carrega. Na primeira carga, se o
//   `?item=`/`?pedido=` da URL não é desta conta, a URL é limpa.
// - Toda continuação assíncrona passa por `esperar`, que confere `vivo`. Instância morta termina em
//   SILÊNCIO: não desenha, não avisa, não mexe na URL; o que ficou nela some com ela.
//
// A instância mora numa diretiva assíncrona do lit (`AsyncDirective`), e não num elemento próprio:
// `disconnected()` da diretiva faz o papel do `disconnectedCallback`.

/** A instância saiu do DOM: a continuação para aqui, em silêncio. */
export class InstanciaEncerrada extends Error {
  constructor() {
    super('instancia_encerrada');
    this.name = 'InstanciaEncerrada';
  }
}

/** "Não enviado": o formulário fechou sem resposta, ou o erro já foi mostrado. O redator devolve o texto. */
const CANCELADO = 'cancelado';
const cancelado = () => new Error(CANCELADO);
/** A regra do silêncio, num lugar só: instância encerrada ou operação cancelada não viram erro na tela. */
const silencioso = (e: unknown) => e instanceof InstanciaEncerrada || ehContaTrocada(e) || (e instanceof Error && e.message === CANCELADO);

// A conta em que o Estúdio trabalha é `contaDeTrabalho` (apoio.ts): a do seletor ou a conta única de escrita.

const opcaoImovel = (i: Record<string, any>) => ({ valor: String(i.id), rotulo: `${i.codigo} · ${i.titulo ?? i.tipo}`, textoBusca: `${i.bairro ?? ''} ${i.cidade ?? ''}` });

function escolha() {
  const q = filtrosDaUrl();
  return { pedido: q.get('pedido'), item: q.get('item'), etapa: q.get('etapa'), filtro: q.get('filtro') };
}

/** O que a Nova peça guarda enquanto o corretor preenche (nada vai à URL: some com a instância, como um formulário). */
interface FormNova {
  imovel: number | null;
  rotuloImovel: string;
  formato: string;
  destaque: string;
}

/** A instância que está na página: o Novo do cabeçalho (desenhado pelo app) é dela. */
let naTela: Estudio | null = null;

/** Uma instância da tela do Estúdio. */
export class Estudio {
  /** Gancho de teste (o teste do Chromium guarda a instância viva); nulo no app. Não guarda estado. */
  static aoNascer: ((e: Estudio) => void) | null = null;

  /** A conta em que a instância nasceu (`contaDeTrabalho`); `null`: sem contexto de conta (o estado vazio da moldura). */
  private conta: number | null = null;
  /** Ligada entre `nascer` e `morrer` (a diretiva saiu do DOM). */
  private ligada = false;
  /** A chave do app quando a instância nasceu (`sub|conta|visita`). */
  private minhaChave: string | undefined;

  private pecas: Peca[] = [];
  private marca: Marca | null = null;
  private conexao: Conexao | null = null;
  /** Slot `conteudo` liberado (vem com a lista de peças); `null` antes da primeira carga. */
  private ia: boolean | null = null;
  private falha: unknown = null;
  /** Carga vigente: a resposta de uma carga que não é mais a última desta instância é descartada. */
  private geracao = 0;
  /** A primeira carga já conferiu se o `?pedido=`/`?item=` da URL é desta conta. */
  private escolhaConferida = false;
  /** "Nova peça" do menu Criar (`?criar=post` ao nascer): abre o formulário depois da primeira carga. */
  private criarPost = false;
  /** "Criar conteúdo" da ficha do imóvel (`?criar=post&imovel=<id>`): o imóvel já vem escolhido no pedido. */
  private imovelDoPedido: number | null = null;
  private trabalhando: string | null = null;
  /** Peça com arte que abriu o "Trocar a arte" (a peça sem arte já mostra o envio). */
  private trocando: number | null = null;
  /** Peças com a descrição à vista, e a descrição já buscada de cada uma. */
  private abertas = new Set<number>();
  /** Peças sem arte cuja descrição (aberta por padrão) o corretor fechou. */
  private fechadas = new Set<number>();
  private instrucoes: Record<number, Instrucao> = {};
  /** Peças já baixadas nesta instância: o cartão mostra os links um a um (se o navegador bloqueou algum). */
  private baixadas = new Set<number>();
  /** Os dois números do alto da lista e a legenda deles (`resumo_mes` da rota; ausente, a tela não mostra). */
  private resumoMes: ResumoMes | null = null;
  /** A Nova peça está no foco. */
  private nova = false;
  private formNova: FormNova = { imovel: null, rotuloImovel: '', formato: FORMATOS_NOVA_PECA[0].valor, destaque: '' };
  private erroNova: string | null = null;
  /** Os imóveis anunciáveis, lidos ao abrir a Nova peça; `null` até chegarem. */
  private imoveis: Record<string, any>[] | null = null;
  private falhaImoveis: unknown = null;
  /** A legenda que o corretor está editando, por peça, enquanto não salva. */
  private legendas: Record<number, string> = {};

  constructor(
    public atualizar: () => void,
    /** A chave vigente do app (`frontend/index.ts`); sem app (teste de desenho), nenhuma. */
    private chaveVigente: () => string | undefined = () => undefined,
  ) {}

  /**
   * Viva: no DOM (entre `nascer` e `morrer`) e ainda a instância da página (a chave do app é a de quando
   * nasceu). Troca de conta, navegação ou volta ao Estúdio mudam a chave: a instância morre na hora, sem
   * esperar o redesenho. Nada aqui lê a conta: a identidade é a da instância.
   */
  get vivo(): boolean {
    return this.ligada && this.chaveVigente() === this.minhaChave;
  }

  nascer() {
    this.ligada = true;
    naTela = this;
    this.minhaChave = this.chaveVigente();
    this.conta = contaDeTrabalho();
    Estudio.aoNascer?.(this);
    if (this.conta === null) return;
    const imovel = Number(filtrosDaUrl().get('imovel')) || null;
    this.criarPost = pedidoDeCriar('post');
    if (this.criarPost && imovel) {
      this.imovelDoPedido = imovel;
      filtrosNaUrl(filtrosDaUrl(), {}, ['imovel']);
    }
    // Fora do desenho em curso: a carga pede redesenho, e a diretiva está no meio de um.
    queueMicrotask(() => this.solto(this.carregar()));
  }

  morrer() {
    this.ligada = false;
    if (naTela === this) naTela = null;
  }

  /** Pede o redesenho ao app, só se viva. */
  private redesenhar() {
    if (this.vivo) this.atualizar();
  }

  /**
   * O ponto único: espera `passo` e só devolve o resultado (ou o erro) se a instância ainda está viva.
   * Se morreu no meio, lança `InstanciaEncerrada` e o resto da operação não roda.
   */
  async esperar<T>(passo: Promise<T>): Promise<T> {
    let r: T;
    try {
      r = await passo;
    } catch (e) {
      // `ContaTrocada` (guarda do envio, apoio.ts) também encerra: o pedido era da conta anterior, mesmo
      // que o redesenho com a chave nova ainda não tenha chegado a esta instância.
      if (!this.vivo || ehContaTrocada(e)) throw new InstanciaEncerrada();
      throw e;
    }
    if (!this.vivo) throw new InstanciaEncerrada();
    return r;
  }

  /** A instância como gesto (`formularioQueSalva`): morta no meio, o formulário termina em silêncio. */
  private comoGesto(): Gesto {
    return {
      vivo: () => this.vivo,
      esperar: (passo) => this.esperar(Promise.resolve(passo)),
      encerrado: (e) => e instanceof InstanciaEncerrada || ehContaTrocada(e) || !this.vivo,
    };
  }

  /** Quem dispara e não espera (clique, menu): a operação encerrada ou cancelada termina em silêncio. */
  private solto(p: unknown): void {
    void Promise.resolve(p).catch((e) => {
      if (silencioso(e) || !this.vivo) return;
      console.error('[portal_corretor]', e);
    });
  }

  private solta = (a: Acao): Acao => (a.aoEscolher ? { ...a, aoEscolher: () => this.solto(a.aoEscolher!()) } : a);
  private soltas = (acoes: Acao[]) => acoes.map(this.solta);

  // ---------- Carga ----------

  private async carregar() {
    const minha = ++this.geracao;
    this.falha = null;
    this.redesenhar();
    try {
      const [p, m, c] = await this.esperar(
        Promise.all([
          chamarApi('/estudio/pecas'),
          chamarApi('/estudio/marca'),
          // Sem a conexão a tela segue (mostra "não conectado"): é contexto, não o conteúdo.
          chamarApi('/conexoes').catch(() => null),
        ]),
      );
      if (minha !== this.geracao) return;
      this.pecas = p.dados;
      this.resumoMes = p.resumo_mes ?? null;
      this.ia = p.ia !== false;
      this.marca = m;
      this.conexao = c;
    } catch (e) {
      if (e instanceof InstanciaEncerrada) throw e;
      // Uma carga mais nova desta instância está em voo: ela é quem decide o que a tela mostra.
      if (minha !== this.geracao) return;
      this.falha = e;
      // Com dados na tela a falha vira faixa (o `estadoDaFalha` só roda sem dados): o detalhe vai ao console.
      if (this.marca) console.error('[portal_corretor]', e);
    }
    if (this.marca && !this.escolhaConferida) {
      this.escolhaConferida = true;
      this.limparEscolhaDeOutraConta();
    }
    this.redesenhar();
    if (this.criarPost && this.marca) {
      this.criarPost = false;
      // A opção do Criar abre a Nova peça no foco (#326), o mesmo fluxo do botão Novo.
      this.novaPeca();
    }
  }

  private recarregar = () => this.solto(this.carregar());

  /**
   * Ao nascer: o `?item=`/`?pedido=` que não acha nada nesta conta é de outra (ficou da conta anterior,
   * ou é um link de outra conta). A URL é limpa e a tela abre como numa entrada no Estúdio. `?filtro=` é
   * só o filtro da lista e fica.
   */
  private limparEscolhaDeOutraConta() {
    if (pecaAberta(this.pecas, escolha()).naoEncontrado) filtrosNaUrl(filtrosDaUrl(), {}, ['pedido', 'item']);
  }

  // ---------- Endereço ----------

  /** Abrir uma peça: `?item=`, e a Nova peça, se estava aberta, fecha (o digitado se perde). */
  private abrirPeca(id: number) {
    filtrosNaUrl(filtrosDaUrl(), { item: id }, ['pedido']);
    if (this.nova) this.fecharNova();
    this.redesenhar();
  }

  /** Escolhe o filtro (`?filtro=`); "Todos" é o padrão e tira a chave. */
  private mudarFiltro(id: string) {
    filtrosNaUrl(filtrosDaUrl(), { filtro: id === 'todos' ? '' : id }, ['etapa']);
    this.redesenhar();
  }

  // ---------- Criar ----------

  private async imoveisAnunciaveis(): Promise<Record<string, any>[]> {
    const lista: Record<string, any>[] = [];
    for (const situacao of ['ativo', 'reservado']) {
      for (let pagina = 1; pagina <= 20; pagina++) {
        const r = await this.esperar(chamarApi(`/imoveis?situacao=${situacao}&pagina=${pagina}`));
        lista.push(...(r.dados ?? []));
        if (pagina >= (r.paginas ?? 1)) break;
      }
    }
    // Sem repetir o mesmo imóvel (a paginação pode devolver a fronteira duas vezes).
    return lista.filter((i, k) => lista.findIndex((j) => j.id === i.id) === k);
  }

  /**
   * "Nova peça" (R4NovaPeca, I7): o foco da direita vira o formulário. Sobre o quê (imóvel ativo ou reservado,
   * obrigatório), o formato e "O que destacar" (opcional, vai no `pedido`). "Preparar a peça" chama
   * `POST /estudio/pedido` com `{ imovel_id, formatos: [formato], objetivo, pedido }`. Nada é publicado nem
   * agendado aqui: a peça nasce rascunho. A recusa da rota aparece no próprio formulário, com o digitado.
   */
  /** O Novo do cabeçalho só vale com a tela carregada e sem trabalho em voo. */
  get podeNova() {
    return this.vivo && !!this.marca && !this.trabalhando;
  }

  novaPeca() {
    if (this.trabalhando) return;
    this.nova = true;
    this.erroNova = null;
    this.redesenhar();
    this.solto(this.prepararNova());
  }

  /** Fecha a Nova peça (Voltar): o digitado se perde, como ao sair de um formulário. */
  private fecharNova() {
    if (this.trabalhando) return;
    this.nova = false;
    this.formNova = { imovel: null, rotuloImovel: '', formato: FORMATOS_NOVA_PECA[0].valor, destaque: '' };
    this.erroNova = null;
    this.redesenhar();
  }

  /** Lê os imóveis anunciáveis uma vez por abertura do formulário; falha vira faixa com "Tentar de novo". */
  private async prepararNova() {
    this.imoveis = null;
    this.falhaImoveis = null;
    try {
      this.imoveis = await this.imoveisAnunciaveis();
    } catch (e) {
      if (e instanceof InstanciaEncerrada) throw e;
      this.falhaImoveis = e;
    }
    if (this.imoveis && !this.formNova.imovel) {
      // Vindo da ficha (Criar conteúdo): o imóvel já escolhido, se for desta conta e anunciável.
      const vindo = this.imovelDoPedido && this.imoveis.find((i) => Number(i.id) === this.imovelDoPedido);
      if (vindo) this.formNova = { ...this.formNova, imovel: Number(vindo.id), rotuloImovel: opcaoImovel(vindo).rotulo };
    }
    this.imovelDoPedido = null;
    this.redesenhar();
  }

  /** A busca do seletor de imóvel: sobre a lista já lida (código, título, bairro e cidade). */
  private buscarImovel = async (termo: string): Promise<{ id: number; id_legivel: string }[]> => {
    const t = String(termo ?? '').trim().toLowerCase();
    return (this.imoveis ?? [])
      .filter((i) => !t || `${opcaoImovel(i).rotulo} ${opcaoImovel(i).textoBusca}`.toLowerCase().includes(t))
      .slice(0, 20)
      .map((i) => ({ id: Number(i.id), id_legivel: opcaoImovel(i).rotulo }));
  };

  /** "Preparar a peça": cria pela rota; a recusa fica no formulário. */
  private async prepararPeca() {
    if (this.trabalhando) return;
    const f = this.formNova;
    if (!f.imovel) {
      this.erroNova = 'Escolha o imóvel da peça.';
      this.redesenhar();
      return;
    }
    this.erroNova = null;
    let r: RespostaCriar;
    try {
      r = await this.enviarCriacao('/estudio/pedido', corpoNovaPeca({ imovel_id: f.imovel, formato: f.formato, destaque: f.destaque }));
    } catch (e) {
      if (silencioso(e) || !this.vivo) return;
      this.erroNova = mensagemDeErro(e);
      this.redesenhar();
      return;
    }
    if (this.vivo) await this.aposCriar(r);
  }

  /**
   * O POST que cria as peças, dentro do formulário (#187): a recusa volta a ele, que reabre com o digitado.
   * A rota cria uma peça por formato, sem chave de idempotência, e a IA pode passar do tempo do caminho:
   * na falha AMBÍGUA (rede, 5xx) a lista é relida antes de deixar reenviar. Apareceram peças novas deste
   * imóvel e objetivo: elas são o resultado (`conferida`), e nada é reenviado. Nenhuma: a falha volta
   * e o formulário reabre, mas a releitura vazia NÃO prova que nada foi criado (a rota pode ainda estar
   * criando, ou a lista não refletir ainda): reenviar pode repetir peças, e isso é uma limitação aceita. Só parte do conjunto pedido: a frase de criação parcial, e o formulário reabre. A releitura
   * falhou: a frase da dúvida, e o corretor decide.
   */
  private async enviarCriacao(rota: string, corpo: Record<string, unknown>): Promise<RespostaCriar> {
    const antes = new Set(this.pecas.map((p) => p.id));
    this.trabalhando = 'Escrevendo os textos e a descrição…';
    this.redesenhar();
    try {
      return (await this.esperar(enviar('POST', rota, corpo))) as RespostaCriar;
    } catch (e) {
      if (e instanceof InstanciaEncerrada || !falhaAmbigua(e)) throw e;
      await this.carregar();
      if (!this.vivo) throw new InstanciaEncerrada();
      if (this.falha) throw new Error(FRASE_PECAS_EM_DUVIDA);
      const novas = this.pecas.filter((p) => !antes.has(p.id) && (p.imovel_id ?? null) === (corpo.imovel_id ?? null) && p.objetivo === corpo.objetivo);
      if (!novas.length) throw e;
      // Só é "criado" com o conjunto pedido completo (um formato por peça; o pacote tem os três). Parcial: a
      // rota pode ainda estar criando as outras, ou parou no meio; não fecha como sucesso, e o formulário
      // reabre com o aviso (reenviar pode repetir as que já existem: o corretor confere antes).
      const pedidos = rota === '/estudio/pacote' ? FORMATOS_DO_PACOTE : ((corpo.formatos as string[] | undefined) ?? []);
      const feitos = new Set(novas.map((p) => p.formato));
      if (pedidos.some((f) => !feitos.has(f))) throw new Error(FRASE_PECAS_PARCIAIS);
      return { pecas: novas, conferida: true };
    } finally {
      if (this.vivo) {
        this.trabalhando = null;
        this.redesenhar();
      }
    }
  }

  /** Depois de criar: o aviso, a Nova peça fecha e a peça nova abre no foco (`?item=`), com a descrição da arte à vista. */
  private async aposCriar(r: RespostaCriar) {
    const pecas = r.pecas;
    const criadas = new Set(pecas.map((p) => p.id));
    urbiVerso.notificar(
      r.conferida
        ? `A resposta demorou, mas ${pecas.length} peça(s) foram criadas: confira antes de pedir de novo.`
        : `${pecas.length} peça(s) criada(s)${r.ia ? '' : ' (textos pelo modelo: a IA não está liberada agora)'}. Copie a descrição, gere a arte no Canva e envie na peça.`,
      r.conferida ? 'info' : 'sucesso',
    );
    // As peças criadas entram na lista já (a mais nova primeiro) e a primeira abre no foco, fora de qualquer filtro.
    this.pecas = [...pecas, ...this.pecas.filter((p) => !criadas.has(p.id))];
    this.nova = false;
    this.formNova = { imovel: null, rotuloImovel: '', formato: FORMATOS_NOVA_PECA[0].valor, destaque: '' };
    this.erroNova = null;
    filtrosNaUrl(filtrosDaUrl(), { item: Math.min(...criadas) }, ['pedido', 'filtro', 'etapa']);
    for (const p of pecas) this.solto(this.abrirInstrucao(p.id));
    await this.carregar();
    // `carregar` pode voltar normalmente com a instância já encerrada: morta, termina aqui, em silêncio.
    if (!this.vivo) throw new InstanciaEncerrada();
  }

  // ---------- A descrição (D-89 a D-91) ----------

  /**
   * Busca a descrição da peça e a deixa à vista (D-74, D-86). Por padrão é a do Canva, com todas as
   * referências da marca; "Usar outra ferramenta" troca a ferramenta e as referências.
   */
  private async abrirInstrucao(id: number, ferramenta: Ferramenta = 'canva', referencias?: number[]): Promise<Instrucao | null> {
    try {
      return await this.prepararInstrucao(id, ferramenta, referencias);
    } catch (e) {
      if (e instanceof InstanciaEncerrada) throw e;
      await this.esperar(urbiVerso.alertar({ titulo: 'Não foi possível preparar a descrição', mensagem: mensagemDeErro(e), tipo: 'erro' }));
      return null;
    }
  }

  /** O mesmo, com a falha devolvida a quem chamou (a descrição volta fechada): o formulário reabre com ela. */
  private async prepararInstrucao(id: number, ferramenta: Ferramenta = 'canva', referencias?: number[]): Promise<Instrucao> {
    this.abertas = new Set(this.abertas).add(id);
    this.redesenhar();
    const guardada = this.instrucoes[id];
    if (guardada && guardada.ferramenta === ferramenta && !referencias) return guardada;
    const refs = referencias ?? (this.marca?.referencias ?? []).map((r) => r.id);
    let r: Instrucao;
    try {
      r = (await this.esperar(chamarApi(`/estudio/pecas/${id}/instrucao?ferramenta=${encodeURIComponent(ferramenta)}${refs.length ? `&referencias=${refs.join(',')}` : ''}`))) as Instrucao;
    } catch (e) {
      if (!(e instanceof InstanciaEncerrada)) this.fecharInstrucao(id);
      throw e;
    }
    this.instrucoes = { ...this.instrucoes, [id]: r };
    this.redesenhar();
    return r;
  }

  private fecharInstrucao(id: number) {
    const abertas = new Set(this.abertas);
    abertas.delete(id);
    this.abertas = abertas;
    this.fechadas = new Set(this.fechadas).add(id);
    this.redesenhar();
  }

  /** Descrições já pedidas em segundo plano (uma vez por peça e instância). */
  private pedidas = new Set<number>();

  /**
   * Peça sem arte: a descrição vem à vista sem clique (D-119). Lida em segundo plano, uma vez; se falhar,
   * fica o botão "Ver descrição e fotos" (que avisa o erro), sem alerta sozinho na tela.
   */
  private buscarDescricao(id: number) {
    if (this.pedidas.has(id) || this.instrucoes[id]) return;
    this.pedidas.add(id);
    const refs = (this.marca?.referencias ?? []).map((r) => r.id);
    queueMicrotask(() =>
      this.solto(
        this.esperar(chamarApi(`/estudio/pecas/${id}/instrucao?ferramenta=canva${refs.length ? `&referencias=${refs.join(',')}` : ''}`))
          .then((r) => {
            if (this.instrucoes[id]) return;
            this.instrucoes = { ...this.instrucoes, [id]: r as Instrucao };
            this.redesenhar();
          })
          .catch((e) => {
            if (e instanceof InstanciaEncerrada) throw e;
          }),
      ),
    );
  }

  private alternarInstrucao(p: Peca) {
    if (this.abertas.has(p.id)) this.fecharInstrucao(p.id);
    else this.solto(this.abrirInstrucao(p.id, this.instrucoes[p.id]?.ferramenta));
  }

  private async copiarInstrucao(p: Peca) {
    const r = await this.abrirInstrucao(p.id, this.instrucoes[p.id]?.ferramenta);
    if (!r) return;
    let copiou = true;
    try {
      await this.esperar(navigator.clipboard.writeText(r.prompt));
    } catch (e) {
      if (e instanceof InstanciaEncerrada) throw e;
      copiou = false; // sem área de transferência
    }
    urbiVerso.notificar(copiou ? `Descrição copiada. ${r.onde}` : 'Copie a descrição que aparece na peça.', copiou ? 'sucesso' : 'info');
  }

  /** Usar outra ferramenta (D-86): Claude Design ou outra, e as referências que entram na descrição. */
  private async outraFerramenta(p: Peca) {
    const refs = this.marca?.referencias ?? [];
    // A descrição é uma leitura (GET, sem gravar): falhou, o formulário reabre com a escolha e a frase (#187).
    await formularioQueSalva({
      titulo: 'Usar outra ferramenta',
      mensagem: refs.length
        ? 'A descrição muda para a ferramenta escolhida. Marque as referências que entram (elas ficam em Ajustes › Seu perfil).'
        : 'A descrição muda para a ferramenta escolhida. Quer mandar referências (posts que você admira)? Envie em Ajustes › Seu perfil.',
      campos: [
        { nome: 'ferramenta', tipo: 'selecao', rotulo: 'Ferramenta', valor: this.instrucoes[p.id]?.ferramenta ?? 'canva', opcoes: FERRAMENTAS_NA_TELA },
        ...refs.map((r, i): CampoFormulario => ({ nome: `r_${r.id}`, tipo: 'booleano', rotulo: `Referência ${i + 1}`, valor: true })),
      ],
      rotuloConfirmar: 'Preparar',
      gesto: this.comoGesto(),
      aviso: null,
      salvar: (v) => this.prepararInstrucao(p.id, v.ferramenta as Ferramenta, refs.filter((r) => v[`r_${r.id}`] === true).map((r) => r.id)),
    });
  }

  // ---------- Ações da peça ----------

  private async editar(p: Peca) {
    // Recusado (#187): o formulário reabre com os textos digitados e a frase do erro.
    const r = await formularioQueSalva<{ avisos?: string[] }>({
      titulo: 'Textos da peça',
      campos: [
        { nome: 'titulo', tipo: 'texto', rotulo: 'Título', obrigatorio: true, valor: p.titulo },
        { nome: 'chamada', tipo: 'texto', rotulo: 'Chamada', valor: p.chamada ?? '' },
        { nome: 'destaques', tipo: 'texto', rotulo: 'Destaques (separados por vírgula, até 4)', valor: (p.destaques ?? []).join(', ') },
        { nome: 'legenda', tipo: 'texto_longo', rotulo: 'Legenda', valor: p.legenda ?? '' },
        { nome: 'hashtags', tipo: 'texto', rotulo: 'Hashtags', valor: p.hashtags ?? '' },
      ],
      mensagem: 'Mudou o título, a chamada ou os destaques? A descrição muda junto: copie de novo e refaça a arte no Canva.',
      gesto: this.comoGesto(),
      aviso: null,
      salvar: (v) => enviar('PATCH', `/estudio/pecas/${p.id}`, { ...v, destaques: String(v.destaques ?? '').split(',').map((d) => d.trim()).filter(Boolean) }),
    });
    if (!r || !this.vivo) return;
    await this.concluido(r, 'Textos salvos.');
    // A descrição leva os textos: a guardada fica velha.
    const anterior = this.instrucoes[p.id];
    const { [p.id]: _velha, ...resto } = this.instrucoes;
    this.instrucoes = resto;
    if (this.abertas.has(p.id)) this.solto(this.abrirInstrucao(p.id, anterior?.ferramenta, anterior?.referencias.map((x) => x.id)));
  }

  private async enviarArte(p: Peca, e: CustomEvent) {
    const arquivos = ((e.detail.arquivos as File[]) ?? []).slice(0, p.formato === 'carrossel' ? MAX_SLIDES : 1);
    if (!arquivos.length || this.trabalhando) return;
    // Trocar uma arte que já existe pede confirmação (o seletor também avisa quando um arquivo sai da lista).
    if (p.arquivos?.length) {
      const ok = await this.esperar(urbiVerso.confirmar({ titulo: 'Trocar a arte', mensagem: `A arte da peça passa a ser ${arquivos.length === 1 ? 'esta imagem' : `estas ${arquivos.length} imagens, nesta ordem`}.`, rotuloConfirmar: 'Trocar' }));
      if (!ok) return;
    }
    const ferramenta = this.instrucoes[p.id]?.ferramenta ?? 'canva';
    this.trabalhando = 'Enviando a arte…';
    this.redesenhar();
    const uploads: number[] = [];
    try {
      for (const f of arquivos) uploads.push(await this.esperar(subirArquivo('peca_arquivos', 'arquivo', f)));
      await this.esperar(enviar('PUT', `/estudio/pecas/${p.id}/arquivos`, { upload_ids: uploads, motor: ferramenta === 'canva' ? 'canva_ia' : 'upload' }));
    } catch (err) {
      if (err instanceof InstanciaEncerrada) throw err;
      this.trabalhando = null;
      this.redesenhar();
      await this.esperar(urbiVerso.alertar({ titulo: 'Não foi possível enviar', mensagem: mensagemDeErro(err), tipo: 'erro' }));
      await this.carregar();
      return;
    }
    this.trabalhando = null;
    this.trocando = null;
    this.fecharInstrucao(p.id);
    urbiVerso.notificar(p.formato === 'carrossel' && uploads.length === 1 ? 'Arte enviada. O carrossel precisa de pelo menos 2 imagens: envie todas juntas.' : 'Arte enviada. Revise e aprove.', 'sucesso');
    await this.carregar();
  }

  private async acao(fn: () => Promise<unknown>, sucesso: string) {
    let r: { avisos?: string[] } | undefined;
    try {
      r = (await this.esperar(fn())) as { avisos?: string[] } | undefined;
    } catch (e) {
      if (e instanceof InstanciaEncerrada) throw e;
      await this.esperar(urbiVerso.alertar({ titulo: 'Não foi possível concluir', mensagem: mensagemDeErro(e), tipo: 'erro' }));
      throw cancelado();
    }
    await this.concluido(r, sucesso);
  }

  /** Depois de gravar: o aviso (com os avisos da rota) e a releitura. */
  private async concluido(r: { avisos?: string[] } | undefined, sucesso: string) {
    urbiVerso.notificar([sucesso, ...(r?.avisos ?? [])].join(' '), r?.avisos?.length ? 'info' : 'sucesso');
    await this.carregar();
  }

  private async agendar(p: Peca) {
    const amanha = new Date(Date.now() + 86400e3).toLocaleDateString('sv-SE');
    // Recusado (#187: horário no passado, peça sem arte): reabre com o dia e a hora e a frase do erro.
    const r = await formularioQueSalva<{ avisos?: string[] }>({
      titulo: 'Agendar no Instagram',
      mensagem: 'Na hora marcada o app confere a peça de novo e publica na sua conta conectada.',
      campos: [
        { nome: 'dia', tipo: 'data', rotulo: 'Dia', obrigatorio: true, valor: amanha },
        { nome: 'hora', tipo: 'texto', rotulo: 'Hora (HH:MM)', obrigatorio: true, valor: '09:00' },
      ],
      rotuloConfirmar: 'Agendar',
      gesto: this.comoGesto(),
      aviso: null,
      salvar: (v) => enviar('POST', `/estudio/pecas/${p.id}/agendar`, { quando: juntarDataHora(v.dia, v.hora) }),
    });
    if (r && this.vivo) await this.concluido(r, 'Peça agendada.');
  }

  /**
   * Publicar (só com o Instagram conectado, #299): agora ou agendar. Baixar não entra aqui: é o botão ao
   * lado, sempre à vista.
   */
  private async publicarOpcoes(p: Peca) {
    const opcoes = [
      { valor: 'agora', rotulo: 'Publicar agora no Instagram' },
      { valor: 'agendar', rotulo: 'Agendar' },
    ];
    const v = await this.esperar(
      urbiVerso.formulario({
        titulo: 'Publicar',
        mensagem: p.formato === 'story' ? 'O story sai sem legenda: confira se o CRECI está na arte.' : undefined,
        campos: [{ nome: 'como', tipo: 'selecao', rotulo: 'Como', obrigatorio: true, valor: opcoes[0].valor, opcoes }],
        rotuloConfirmar: 'Continuar',
      }),
    );
    if (!v) return;
    if (v.como === 'agora') await this.publicar(p);
    else if (v.como === 'agendar') await this.agendar(p);
  }

  /** Abre cada imagem numa aba, para ver e salvar. */
  private verArte(p: Peca) {
    for (const a of (p.arquivos ?? []) as Record<string, any>[]) if (a.url) window.open(a.url, '_blank', 'noopener');
  }

  /**
   * Baixa um arquivo por `<a download>`. Com URL de outra origem o navegador ignora o `download` e abre
   * a imagem numa aba (o `target`), de onde ela se salva: o comportamento de antes do #299.
   */
  private baixarArquivo(url: string, nome: string) {
    const a = document.createElement('a');
    a.href = url;
    a.download = nome;
    a.target = '_blank';
    a.rel = 'noopener';
    a.click();
  }

  /** O `legenda.txt`, gerado no navegador. */
  private baixarLegenda(texto: string) {
    const url = URL.createObjectURL(new Blob([texto], { type: 'text/plain;charset=utf-8' }));
    this.baixarArquivo(url, 'legenda.txt');
    setTimeout(() => URL.revokeObjectURL(url), 60e3);
  }

  /**
   * Baixar (#299), sempre disponível: uma imagem por arquivo, com o nome `{codigo}-{formato}-{n}.{ext}`,
   * e o `legenda.txt` (legenda, linha em branco, hashtags); a legenda vai também para a área de
   * transferência. Sem ZIP. Se o navegador bloquear vários downloads, o cartão passa a mostrar os
   * links um a um.
   */
  private async baixar(p: Peca) {
    const { imagens, legenda } = arquivosParaBaixar(p);
    for (const img of imagens) this.baixarArquivo(img.url, img.nome);
    if (legenda) this.baixarLegenda(legenda);
    this.baixadas = new Set(this.baixadas).add(p.id);
    this.redesenhar();
    if (legenda) {
      try {
        await this.esperar(navigator.clipboard.writeText(legenda));
      } catch (e) {
        if (e instanceof InstanciaEncerrada) throw e; // sem área de transferência: o arquivo basta
      }
    }
    const n = imagens.length;
    urbiVerso.notificar(`Baixamos ${n} ${n === 1 ? 'imagem' : 'imagens'}${legenda ? ' e a legenda' : ''}. Publicou pelo Instagram? Marque "Publiquei por fora" no Mais.`, 'sucesso');
  }

  /** Os links um a um, depois de "Baixar" (o navegador pode ter bloqueado vários downloads de uma vez). */
  private linksBaixar(p: Peca) {
    if (!this.baixadas.has(p.id)) return nothing;
    const { imagens, legenda } = arquivosParaBaixar(p);
    return html`<urbi-linha quebrar>
      <urbi-prosa papel="dica">Faltou algum arquivo?</urbi-prosa>
      ${imagens.map((img, i) => html`<urbi-botao variante="texto" icone="fa-solid fa-download" @click=${() => this.baixarArquivo(img.url, img.nome)}>Baixar imagem ${i + 1}</urbi-botao>`)}
      ${legenda ? html`<urbi-botao variante="texto" icone="fa-solid fa-file-lines" @click=${() => this.baixarLegenda(legenda)}>Baixar legenda</urbi-botao>` : nothing}
    </urbi-linha>`;
  }

  private async publicar(p: Peca) {
    const ok = await this.esperar(urbiVerso.confirmar({ titulo: 'Publicar agora', mensagem: 'A peça vai para o Instagram conectado. A API do Instagram não apaga publicações depois.', rotuloConfirmar: 'Publicar' }));
    if (!ok) return;
    this.trabalhando = 'Publicando no Instagram…';
    this.redesenhar();
    try {
      await this.esperar(enviar('POST', `/estudio/pecas/${p.id}/publicar`));
      this.trabalhando = null;
      urbiVerso.notificar('Publicada no Instagram.', 'sucesso');
    } catch (e) {
      if (e instanceof InstanciaEncerrada) throw e;
      this.trabalhando = null;
      this.redesenhar();
      await this.esperar(urbiVerso.alertar({ titulo: 'Não foi publicada', mensagem: mensagemDeErro(e), tipo: 'erro' }));
    }
    await this.carregar();
  }

  private async publiqueiFora(p: Peca) {
    // Recusado (#187: link fora do formato): reabre com o link e a frase do erro.
    const r = await formularioQueSalva<{ avisos?: string[] }>({
      titulo: 'Publiquei por fora',
      mensagem: 'Publicou pelo Instagram ou pelo Meta Business Suite? Registre aqui para o Estúdio saber.',
      campos: [{ nome: 'link', tipo: 'texto', rotulo: 'Link do post (opcional)', placeholder: 'https://www.instagram.com/p/…' }],
      rotuloConfirmar: 'Registrar',
      gesto: this.comoGesto(),
      aviso: null,
      salvar: (v) => enviar('POST', `/estudio/pecas/${p.id}/publicada-fora`, { link: v.link }),
    });
    if (r && this.vivo) await this.concluido(r, 'Registrado como publicado.');
  }

  private async remover(p: Peca) {
    const ok = await this.esperar(urbiVerso.confirmar({ titulo: 'Remover peça', mensagem: 'A peça sai do Estúdio.', rotuloConfirmar: 'Remover', perigo: true }));
    if (!ok) return;
    await this.acao(async () => {
      const r = await this.esperar(enviar('PATCH', `/estudio/pecas/${p.id}/remover`));
      // Instância viva (o `esperar` acima lança se não): o pedido aberto segue sem a peça.
      this.seguirSemPeca(p.id);
      return r;
    }, 'Peça removida.');
  }

  /** Depois de remover uma peça: a lista a perde e o endereço deixa de apontar para ela. Nunca "Não encontrado". */
  private seguirSemPeca(id: number) {
    this.pecas = this.pecas.filter((x) => x.id !== id);
    if (pecaAberta([{ id } as Peca], escolha()).peca) filtrosNaUrl(filtrosDaUrl(), {}, ['pedido', 'item']);
  }

  private async copiarLegenda(p: Peca) {
    const texto = [p.legenda, p.hashtags].filter(Boolean).join('\n\n');
    try {
      await this.esperar(navigator.clipboard.writeText(texto));
    } catch (e) {
      if (e instanceof InstanciaEncerrada) throw e;
      await this.esperar(urbiVerso.alertar({ titulo: 'Legenda', mensagem: texto }));
      return;
    }
    urbiVerso.notificar('Legenda copiada.', 'sucesso');
  }

  private aprovar = (p: Peca) => this.acao(() => enviar('POST', `/estudio/pecas/${p.id}/aprovar`), 'Peça aprovada.');

  /** A ação principal de cada estado (a de "falta a arte" é a área de envio, desenhada à parte). */
  private acaoDe(nome: Exclude<AcaoPrincipal, 'enviar_arte'>, p: Peca): Acao {
    switch (nome) {
      case 'aprovar':
        return { rotulo: 'Aprovar', icone: 'fa-solid fa-check', aoEscolher: () => this.aprovar(p) };
      case 'publicar':
        return { rotulo: 'Publicar', icone: 'fa-brands fa-instagram', aoEscolher: () => this.publicarOpcoes(p) };
      case 'baixar':
        return { rotulo: 'Baixar', icone: 'fa-solid fa-download', aoEscolher: () => this.baixar(p) };
      case 'tentar_de_novo':
        return { rotulo: 'Tentar de novo', icone: 'fa-solid fa-rotate-right', aoEscolher: () => this.publicarOpcoes(p) };
      case 'cancelar_agendamento':
        return { rotulo: 'Cancelar agendamento', icone: 'fa-solid fa-calendar-xmark', aoEscolher: () => this.acao(() => enviar('POST', `/estudio/pecas/${p.id}/cancelar-agendamento`), 'Agendamento cancelado.') };
      case 'destravar':
        return { rotulo: 'Destravar', icone: 'fa-solid fa-unlock', aoEscolher: () => this.acao(() => enviar('POST', `/estudio/pecas/${p.id}/destravar`), 'Peça destravada: confira no Instagram.') };
      case 'ver_no_instagram':
        return { rotulo: 'Ver no Instagram', icone: 'fa-solid fa-arrow-up-right-from-square', aoEscolher: () => window.open(p.permalink!, '_blank', 'noopener') };
      case 'copiar_legenda':
        return { rotulo: 'Copiar legenda', icone: 'fa-solid fa-copy', aoEscolher: () => this.copiarLegenda(p) };
    }
  }

  /** O "Mais" da peça, pelo estado (D-86). */
  private maisDe(p: Peca, principal: AcaoPrincipal): Acao[] {
    const travada = TRAVADA.includes(p.estado);
    const mais: Acao[] = [];
    if ((p.arquivos ?? []).length) {
      // Baixar em todo estado com arte (#299): botão quando é a ação principal ou está ao lado de Publicar;
      // senão, no Mais.
      if (!this.baixarAVista(principal)) mais.push({ rotulo: 'Baixar (arte e legenda)', icone: 'fa-solid fa-download', aoEscolher: () => this.baixar(p) });
      mais.push({ rotulo: p.arquivos!.length > 1 ? 'Ver as artes' : 'Ver a arte', icone: 'fa-solid fa-image', aoEscolher: () => this.verArte(p) });
    }
    if (!travada) {
      mais.push({ rotulo: 'Textos', icone: 'fa-solid fa-pen', aoEscolher: () => this.editar(p) });
      if (!semArte(p)) {
        mais.push(
          { rotulo: this.abertas.has(p.id) ? 'Esconder a descrição' : 'Ver a descrição', icone: 'fa-solid fa-wand-magic-sparkles', aoEscolher: () => this.alternarInstrucao(p) },
          { rotulo: 'Trocar a arte', icone: 'fa-solid fa-upload', aoEscolher: () => ((this.trocando = p.id), this.redesenhar()) },
        );
      }
      mais.push({ rotulo: 'Usar outra ferramenta', icone: 'fa-solid fa-shuffle', aoEscolher: () => this.outraFerramenta(p) });
    }
    if (p.estado === 'aprovada' || (p.estado === 'erro' && p.aprovada_em)) mais.push({ rotulo: 'Voltar a rascunho', icone: 'fa-solid fa-arrow-rotate-left', aoEscolher: () => this.acao(() => enviar('POST', `/estudio/pecas/${p.id}/rejeitar`), 'Peça de volta a rascunho.') });
    if (['aprovada', 'agendada', 'publicando', 'erro'].includes(p.estado)) mais.push({ rotulo: 'Publiquei por fora', icone: 'fa-solid fa-check-double', aoEscolher: () => this.publiqueiFora(p) });
    if (principal !== 'copiar_legenda') mais.push({ rotulo: 'Copiar legenda', icone: 'fa-solid fa-copy', aoEscolher: () => this.copiarLegenda(p) });
    if (!travada) mais.push({ rotulo: 'Remover', icone: 'fa-solid fa-trash', perigo: true, aoEscolher: () => this.remover(p) });
    return mais;
  }

  /** "Baixar as imagens" é sempre o botão da Peça (R4Peca), nunca item do Mais. */
  private baixarAVista(_principal: AcaoPrincipal) {
    return true;
  }

  /** A ferramenta da arte (#299): Canva IA ou outra; a descrição muda para a escolhida. */
  private escolhaFerramenta(p: Peca) {
    const atual = this.instrucoes[p.id]?.ferramenta ?? 'canva';
    return html`<urbi-linha quebrar>
      <urbi-prosa papel="secundario">Ferramenta da arte:</urbi-prosa>
      ${FERRAMENTAS_NA_TELA.map(
        (f) => html`<urbi-botao-alternar .ligado=${atual === f.valor} ?desabilitado=${atual === f.valor}
          @urbi:botao-alternar-change=${() => this.solto(this.abrirInstrucao(p.id, f.valor))}>${f.rotulo}</urbi-botao-alternar>`,
      )}
    </urbi-linha>`;
  }

  /** Só o "Mais" (o mesmo de `acoesComMais`), para a peça sem arte, cujo principal é a área de envio. */
  private soMais(acoes: Acao[]): TemplateResult {
    return html`<urbi-dropdown flutuante>
      <urbi-botao slot="trigger" variante="secundario" icone="fa-solid fa-ellipsis">Mais</urbi-botao>
      <div slot="menu">
        ${acoes.map((a) => html`<urbi-dropdown-item icone=${a.icone ?? nothing} ?perigo=${!!a.perigo} @urbi:dropdown-select=${() => a.aoEscolher?.()}>${a.rotulo}</urbi-dropdown-item>`)}
      </div>
    </urbi-dropdown>`;
  }

  /** Envio da arte: o principal (grande, com área de arrastar) na peça sem arte; secundário para trocar. */
  private seletorArte(p: Peca, primeira: boolean) {
    const carrossel = p.formato === 'carrossel';
    const nome = FERRAMENTA[this.instrucoes[p.id]?.ferramenta ?? 'canva'].rotulo;
    return html`<urbi-seletor-arquivo
      label="Arte da peça"
      accept="image/jpeg,image/png"
      ?multiplo=${carrossel}
      ?drop=${primeira}
      ?desabilitado=${!!this.trabalhando}
      variante=${primeira ? 'primario' : 'secundario'}
      icone="fa-solid fa-upload"
      texto=${primeira ? `Enviar a arte ${carrossel ? '(as imagens) ' : ''}do ${nome}` : 'Escolher a nova arte'}
      dica=${carrossel ? `Arraste aqui as imagens baixadas, todas juntas e na ordem dos slides (de 2 a ${MAX_SLIDES}, JPG ou PNG)` : 'Arraste aqui a imagem baixada (JPG ou PNG)'}
      @urbi:seletor-arquivo-change=${(e: CustomEvent) => this.solto(this.enviarArte(p, e))}
    ></urbi-seletor-arquivo>`;
  }

  /** A descrição e os anexos (fotos e logo), à vista na peça. */
  private instrucao(p: Peca) {
    const r = this.instrucoes[p.id];
    if (!r) return html`<urbi-loading></urbi-loading>`;
    const anexos = r.fotos.length || r.logo_url;
    return html`<urbi-stack>
      <urbi-prosa papel="secao">Descrição para o ${FERRAMENTA[r.ferramenta].rotulo}</urbi-prosa>
      <urbi-prosa pre>${r.prompt}</urbi-prosa>
      <urbi-prosa papel="secundario">${anexos ? 'Para anexar (abra e baixe):' : 'Sem fotos públicas do imóvel: anexe as suas na ferramenta, se quiser.'}</urbi-prosa>
      ${anexos
        ? html`<urbi-linha quebrar>
            ${r.fotos.map((f, i) => html`<urbi-visualizador-arquivo pequeno variante="secundario" rotulo=${`Foto ${i + 1}`} url=${f.url} nome=${`${p.imovel_codigo ?? 'foto'}-${i + 1}.jpg`} mime="image/jpeg"></urbi-visualizador-arquivo>`)}
            ${r.logo_url ? html`<urbi-visualizador-arquivo pequeno variante="secundario" rotulo="Logo" url=${r.logo_url} nome="logo.png" mime="image/png"></urbi-visualizador-arquivo>` : nothing}
          </urbi-linha>`
        : nothing}
    </urbi-stack>`;
  }

  // ---------- A Peça (R4Peca, I7) ----------

  /** "Imagens": a arte que já há (miniaturas, com Abrir no Canva e Trocar fotos) ou o caminho para fazê-la e enviá-la. */
  private cartaoImagens(p: Peca, principal: AcaoPrincipal): TemplateResult {
    const travada = TRAVADA.includes(p.estado);
    const falta = semArte(p) && !travada;
    // Sem arte, a descrição em blocos fica à vista (D-119: a prévia da peça é a descrição até a arte chegar).
    const aberta = this.abertas.has(p.id) || (falta && !this.fechadas.has(p.id) && !!this.instrucoes[p.id]);
    if (falta && !this.fechadas.has(p.id)) this.buscarDescricao(p.id);
    const r = this.instrucoes[p.id];
    const ferramenta = FERRAMENTA[r?.ferramenta ?? 'canva'];
    const abrir = r ? r.abrir : FERRAMENTA.canva.abrir;
    const artes = ((p.arquivos ?? []) as Record<string, any>[]).filter((a) => a.url);
    const atalhoCanva = abrir ? html`<urbi-botao variante="secundario" icone="fa-solid fa-arrow-up-right-from-square" @click=${() => window.open(abrir, '_blank', 'noopener')}>Abrir no ${ferramenta.rotulo}</urbi-botao>` : nothing;
    return html`<urbi-card titulo="Imagens" icone="fa-solid fa-images">
      <urbi-stack>
        ${principal === 'enviar_arte'
          ? html`<urbi-prosa papel="secundario">Falta a arte. ${proximoPasso(p, ferramenta.rotulo, this.instagram().conectado)}</urbi-prosa>
              <urbi-linha quebrar>
                <urbi-botao variante="secundario" icone="fa-solid fa-copy" @click=${() => this.solto(this.copiarInstrucao(p))}>Copiar descrição</urbi-botao>
                ${atalhoCanva}
                <urbi-botao variante="fantasma" icone=${aberta ? 'fa-solid fa-chevron-up' : 'fa-solid fa-chevron-down'} @click=${() => this.alternarInstrucao(p)}>${aberta ? 'Esconder descrição e fotos' : 'Ver descrição e fotos'}</urbi-botao>
              </urbi-linha>
              ${this.escolhaFerramenta(p)}
              ${aberta ? this.instrucao(p) : nothing}
              ${this.seletorArte(p, true)}`
          : html`<urbi-prosa papel="secundario">${artes.length === 1 ? 'Imagem única' : `${artes.length} imagens`} · ${MOTOR_FRASE[p.motor] ?? p.motor}</urbi-prosa>
              <urbi-linha quebrar>
                ${artes.map((a, i) => html`<urbi-avatar nome=${`Imagem ${i + 1}`} foto=${a.url} tamanho="72" title=${`Imagem ${i + 1} de ${artes.length}`}></urbi-avatar>`)}
              </urbi-linha>
              ${travada
                ? nothing
                : html`<urbi-linha quebrar>
                    ${atalhoCanva}
                    <urbi-botao variante="secundario" icone="fa-solid fa-upload" @click=${() => ((this.trocando = this.trocando === p.id ? null : p.id), this.redesenhar())}>Trocar fotos</urbi-botao>
                  </urbi-linha>`}
              ${aberta && !travada ? html`${this.escolhaFerramenta(p)}${this.instrucao(p)}` : nothing}
              ${this.trocando === p.id && !travada
                ? html`<urbi-linha quebrar>
                    ${this.seletorArte(p, false)}
                    <urbi-botao variante="fantasma" @click=${() => ((this.trocando = null), this.redesenhar())}>Fechar</urbi-botao>
                  </urbi-linha>`
                : nothing}`}
      </urbi-stack>
    </urbi-card>`;
  }

  /** "Legenda": o texto como sairá no post, editável enquanto a peça não está agendada nem publicada. */
  private cartaoLegenda(p: Peca): TemplateResult {
    const travada = TRAVADA.includes(p.estado);
    const salva = String(p.legenda ?? '');
    const valor = this.legendas[p.id] ?? salva;
    const sujo = valor !== salva;
    const link = typeof p.link_campanha === 'string' && p.link_campanha ? p.link_campanha : null;
    const campanha = campanhaDoLink(link);
    return html`<urbi-card titulo="Legenda" icone="fa-solid fa-align-left">
      <urbi-stack>
        <urbi-textarea label="Legenda" rows="5" auto-resize max-rows="14" .valor=${valor} ?desabilitado=${travada || !!this.trabalhando}
          @urbi:input-change=${(e: CustomEvent) => this.editarLegenda(p, String(e.detail?.valor ?? ''))}></urbi-textarea>
        ${p.hashtags ? html`<urbi-prosa papel="dica">${p.hashtags}</urbi-prosa>` : nothing}
        ${travada
          ? nothing
          : html`<urbi-linha quebrar alinhar="centro">
              <urbi-botao variante="fantasma" icone="fa-solid fa-wand-magic-sparkles" ?desabilitado=${this.ia !== true || !!this.trabalhando} @click=${() => this.solto(this.reescrever(p, sujo))}>Reescrever</urbi-botao>
              ${this.ia === false ? html`<urbi-prosa papel="dica">A IA não está disponível agora.</urbi-prosa>` : nothing}
            </urbi-linha>`}
        ${sujo
          ? html`<urbi-linha quebrar>
              <urbi-botao icone="fa-solid fa-floppy-disk" ?desabilitado=${!!this.trabalhando} @click=${() => this.solto(this.salvarLegenda(p, valor))}>Salvar legenda</urbi-botao>
              <urbi-botao variante="fantasma" @click=${() => this.descartarLegenda(p)}>Descartar</urbi-botao>
              ${p.estado === 'aprovada' || p.estado === 'erro' ? html`<urbi-prosa papel="dica">Mudar a legenda pede nova aprovação.</urbi-prosa>` : nothing}
            </urbi-linha>`
          : nothing}
        ${link
          ? html`<urbi-linha quebrar>
              <urbi-prosa papel="dica">Link da peça já leva a campanha${campanha ? html` “${campanha}”` : nothing}.</urbi-prosa>
              <urbi-botao variante="secundario" icone="fa-solid fa-link" @click=${() => this.solto(this.copiarLink(link))}>Copiar o link</urbi-botao>
            </urbi-linha>`
          : typeof p.motivo_link === 'string' && p.motivo_link
            ? html`<urbi-prosa papel="dica">${p.motivo_link}</urbi-prosa>`
            : nothing}
      </urbi-stack>
    </urbi-card>`;
  }

  private editarLegenda(p: Peca, valor: string) {
    const salva = String(p.legenda ?? '');
    const antes = (this.legendas[p.id] ?? salva) !== salva;
    // Voltou ao texto da peça: o rascunho some (um rascunho igual ao original esconderia o que o servidor mudar depois).
    if (valor === salva) {
      const { [p.id]: _igual, ...resto } = this.legendas;
      this.legendas = resto;
    } else this.legendas = { ...this.legendas, [p.id]: valor };
    // Só redesenha quando o "Salvar" aparece ou some: o campo não perde o cursor a cada tecla.
    if (antes !== (valor !== salva)) this.redesenhar();
  }

  private descartarLegenda(p: Peca) {
    const { [p.id]: _descartada, ...resto } = this.legendas;
    this.legendas = resto;
    this.redesenhar();
  }

  private async salvarLegenda(p: Peca, valor: string) {
    await this.acao(async () => {
      const r = await this.esperar(enviar('PATCH', `/estudio/pecas/${p.id}`, { legenda: valor }));
      // O que foi digitado durante a gravação fica: só some o rascunho que é exatamente o que foi enviado.
      if (this.legendas[p.id] === valor) this.descartarLegenda(p);
      return r;
    }, 'Legenda salva.');
  }

  /** Reescrever (R4Peca): a IA escreve de novo a legenda e as hashtags; a peça aprovada volta a rascunho. Nada é publicado. */
  private async reescrever(p: Peca, comEdicao: boolean) {
    if (comEdicao) {
      const ok = await this.esperar(urbiVerso.confirmar({ titulo: 'Reescrever a legenda', mensagem: 'A legenda que você está editando é trocada pela nova.', rotuloConfirmar: 'Reescrever' }));
      if (!ok) return;
    }
    const rascunho = this.legendas[p.id];
    // Com a IA escrevendo o campo e os botões ficam travados (`trabalhando`): nada é digitado no meio.
    this.trabalhando = 'Reescrevendo a legenda…';
    this.redesenhar();
    try {
      await this.acao(async () => {
        const r = await this.esperar(enviar('POST', `/estudio/pecas/${p.id}/reescrever`));
        if (this.legendas[p.id] === rascunho) this.descartarLegenda(p);
        return r;
      }, 'Legenda reescrita.');
    } finally {
      if (this.vivo) {
        this.trabalhando = null;
        this.redesenhar();
      }
    }
  }

  private async copiarLink(link: string) {
    try {
      await this.esperar(navigator.clipboard.writeText(link));
    } catch (e) {
      if (e instanceof InstanciaEncerrada) throw e;
      await this.esperar(urbiVerso.alertar({ titulo: 'Link da peça', mensagem: link }));
      return;
    }
    urbiVerso.notificar('Link da peça copiado.', 'sucesso');
  }

  /** "Publicação": quando e onde, com Mudar; na peça publicada, os números pelo link (só com a rota do B5). */
  private cartaoPublicacao(p: Peca): TemplateResult {
    const ig = this.instagram();
    const usuario = this.conexao?.instagram?.usuario;
    const quando =
      p.estado === 'agendada' || p.estado === 'publicando'
        ? quandoCurto(p.agendada_para)
        : p.estado === 'publicada'
          ? `${diaCurto(p.publicada_em)}${p.publicada_por === 'fora' ? ' (por fora)' : ''}`
          : 'Ainda sem data';
    const podeMudar = ig.conectado && (p.estado === 'aprovada' || p.estado === 'agendada');
    const numeros = numerosDaPeca(p);
    const publicandoHa = p.estado === 'publicando' ? Date.now() - new Date(p.atualizado_em ?? p.criado_em).getTime() : 0;
    return html`<urbi-card titulo="Publicação" icone="fa-regular fa-calendar">
      ${podeMudar ? html`<span slot="acoes"><urbi-botao variante="fantasma" @click=${() => this.solto(this.mudarQuando(p))}>Mudar</urbi-botao></span>` : nothing}
      <urbi-stack>
        <urbi-linha justificar="entre"><urbi-prosa papel="secundario">Quando</urbi-prosa><urbi-prosa>${quando}</urbi-prosa></urbi-linha>
        <urbi-linha justificar="entre"><urbi-prosa papel="secundario">Onde</urbi-prosa><urbi-prosa>${ig.conectado && usuario ? `Instagram @${usuario}` : 'Instagram não conectado'}</urbi-prosa></urbi-linha>
        ${numeros ? html`<urbi-prosa>${numeros}</urbi-prosa>` : nothing}
        ${p.estado === 'publicando' && publicandoHa < QUINZE_MIN ? html`<urbi-prosa papel="dica">Publicando. Se passar de 15 minutos assim, use "Destravar".</urbi-prosa>` : nothing}
        ${p.estado === 'erro' && p.erro ? html`<urbi-prosa papel="secundario">${p.erro}</urbi-prosa>` : nothing}
      </urbi-stack>
    </urbi-card>`;
  }

  /** Mudar o horário: na agendada, cancela o agendamento (com confirmação) e abre o formulário do novo horário. */
  private async mudarQuando(p: Peca) {
    if (p.estado === 'agendada') {
      const ok = await this.esperar(urbiVerso.confirmar({ titulo: 'Mudar o horário', mensagem: 'O agendamento atual é cancelado e você escolhe um novo horário.', rotuloConfirmar: 'Continuar' }));
      if (!ok) return;
      await this.acao(() => enviar('POST', `/estudio/pecas/${p.id}/cancelar-agendamento`), 'Agendamento cancelado.');
    }
    await this.agendar(p);
  }

  /** O aviso de quando o Instagram não pode publicar daqui: Baixar continua, sem erro, com o atalho para Ajustes. */
  private avisoInstagram(p: Peca): TemplateResult | typeof nothing {
    if (this.instagram().conectado || !this.conexao) return nothing;
    if (!['rascunho', 'rejeitada', 'aprovada', 'erro'].includes(p.estado) || semArte(p)) return nothing;
    const desconectou = !!this.conexao.instagram;
    const porque = !this.conexao.disponivel
      ? 'Conectar depende da aprovação do app na Meta, que esta instância ainda não tem.'
      : desconectou
        ? 'Seu Instagram desconectou.'
        : 'O Instagram não está conectado.';
    return html`<urbi-banner variante="info">
      ${porque} Para publicar, baixe as imagens e a legenda e publique pelo Instagram; depois marque "Publiquei por fora" no Mais.
      ${this.conexao.disponivel ? html`<urbi-botao slot="acao" pequeno variante="secundario" href=${urbiVerso.href('/ajustes/conexoes')}>Ajustes › Instagram e Canva</urbi-botao>` : nothing}
    </urbi-banner>`;
  }

  /** "Aprovar e agendar": aprova e, com o Instagram conectado, abre o horário; nada agenda nem publica sem o clique e o formulário. */
  private async aprovarEAgendar(p: Peca) {
    await this.aprovar(p);
    if (this.vivo && this.instagram().conectado) await this.agendar(p);
  }

  /** A ação principal da peça (uma só, D-86) e "Baixar as imagens" ao lado; o resto está no Mais do cabeçalho. */
  private acoesDaPeca(p: Peca, principal: AcaoPrincipal): TemplateResult {
    const arte = !semArte(p);
    const conectado = this.instagram().conectado;
    let a: Acao | null = null;
    if (principal === 'aprovar') {
      a = this.solta({ rotulo: conectado ? 'Aprovar e agendar' : 'Aprovar', icone: 'fa-solid fa-check', aoEscolher: () => this.aprovarEAgendar(p) });
    } else if (principal !== 'enviar_arte' && principal !== 'baixar') {
      a = this.solta(this.acaoDe(principal, p));
    }
    return html`<urbi-stack>
      ${a ? html`<urbi-botao icone=${a.icone ?? nothing} @click=${() => a!.aoEscolher?.()}>${a.rotulo}</urbi-botao>` : nothing}
      ${arte
        ? html`<urbi-botao variante=${a ? 'secundario' : 'primario'} icone="fa-solid fa-download" @click=${() => this.solto(this.baixar(p))}>Baixar as imagens</urbi-botao>`
        : nothing}
      ${this.linksBaixar(p)}
    </urbi-stack>`;
  }

  /** A Peça no foco da direita. */
  private pecaView(p: Peca): TemplateResult {
    const s = situacaoDaPeca(p);
    const travada = TRAVADA.includes(p.estado);
    const conectado = this.instagram().conectado;
    const principal = acaoPrincipal(p, conectado);
    return html`<urbi-stack data-peca-id=${p.id}>
      ${this.cabecalhoFoco('Peça', tituloDaPeca(p), () => this.fecharPeca(), this.soMais(this.soltas(this.maisDe(p, principal))))}
      <urbi-linha quebrar>
        ${p.gerada_por_ia ? html`<urbi-badge cor="padrao">Escrita pela IA</urbi-badge>` : nothing}
        <urbi-badge cor=${s.cor}>${s.rotulo}</urbi-badge>
        <urbi-prosa papel="dica">${ROTULO_FORMATO[p.formato as Formato] ?? p.formato} · ${ROTULO_OBJETIVO[p.objetivo as Objetivo] ?? p.objetivo}</urbi-prosa>
      </urbi-linha>
      ${this.avisoInstagram(p)}
      ${this.cartaoImagens(p, principal)}
      ${this.cartaoLegenda(p)}
      ${this.cartaoPublicacao(p)}
      ${travada ? nothing : html`<pc-peca-conferencias .pecaId=${p.id} .versao=${p.atualizado_em ?? p.criado_em}></pc-peca-conferencias>`}
      ${this.acoesDaPeca(p, principal)}
    </urbi-stack>`;
  }

  /** O cabeçalho do foco: Voltar (só no celular, onde a lista é outra tela), o título e, à direita, o Mais. */
  private cabecalhoFoco(titulo: string, sub: unknown, voltar: () => void, mais?: unknown): TemplateResult {
    return html`<urbi-linha justificar="entre" alinhar="centro" quebrar>
      <urbi-linha alinhar="centro">
        ${celular() ? html`<urbi-botao variante="secundario" icone="fa-solid fa-arrow-left" ariaLabel="Voltar para Estúdio" @click=${voltar}></urbi-botao>` : nothing}
        <urbi-stack>
          <urbi-prosa papel="titulo">${titulo}</urbi-prosa>
          ${sub ? html`<urbi-prosa papel="dica">${sub}</urbi-prosa>` : nothing}
        </urbi-stack>
      </urbi-linha>
      ${mais ?? nothing}
    </urbi-linha>`;
  }

  /** Voltar da Peça (celular): tira o `?item=` e a lista volta a ser a tela. */
  private fecharPeca() {
    filtrosNaUrl(filtrosDaUrl(), {}, ['item', 'pedido']);
    this.redesenhar();
  }

  /** A Nova peça no foco da direita. */
  private novaView(): TemplateResult {
    const f = this.formNova;
    const volta = () => this.fecharNova();
    let corpo: unknown;
    if (this.falhaImoveis) {
      corpo = html`<urbi-banner variante="erro">Não foi possível carregar os imóveis. ${mensagemDeErro(this.falhaImoveis)}
        <urbi-botao slot="acao" pequeno variante="secundario" @click=${() => this.solto(this.prepararNova())}>Tentar de novo</urbi-botao></urbi-banner>`;
    } else if (!this.imoveis) {
      corpo = estadoTela('carregando');
    } else if (!this.imoveis.length) {
      corpo = estadoTela('vazio', {
        icone: 'fa-solid fa-house',
        mensagem: 'Cadastre um imóvel primeiro',
        submensagem: 'A peça é sempre de um imóvel ativo ou reservado. Cadastre o imóvel e volte aqui.',
        acoes: [{ rotulo: 'Novo imóvel', icone: 'fa-solid fa-plus', aoEscolher: () => urbiVerso.navegarSub('/imoveis/novo') }],
      });
    } else {
      corpo = html`<urbi-card titulo="Nova peça" icone="fa-solid fa-wand-magic-sparkles">
          <urbi-stack>
            <urbi-seletor-objeto rotulo="Sobre o quê" placeholder="Buscar o imóvel…" obrigatorio ?desabilitado=${!!this.trabalhando}
              .buscar=${this.buscarImovel} .valor=${f.imovel} .rotuloValor=${f.rotuloImovel}
              @urbi:seletor-objeto-selecionou=${(e: CustomEvent) => this.escolherImovel(Number(e.detail?.id))}
              @urbi:seletor-objeto-limpou=${() => this.escolherImovel(null)}></urbi-seletor-objeto>
            <urbi-select label="Formato" ?desabilitado=${!!this.trabalhando} .opcoes=${FORMATOS_NOVA_PECA.map((x) => ({ valor: x.valor, rotulo: x.rotulo }))} .valor=${f.formato}
              @urbi:select-change=${(e: CustomEvent) => (this.formNova = { ...this.formNova, formato: String(e.detail?.valor ?? f.formato) })}></urbi-select>
            <urbi-textarea label="O que destacar (opcional)" rows="3" placeholder="Ex.: a varanda gourmet e a vista." ?desabilitado=${!!this.trabalhando} .valor=${f.destaque}
              @urbi:input-change=${(e: CustomEvent) => (this.formNova = { ...this.formNova, destaque: String(e.detail?.valor ?? '') })}></urbi-textarea>
          </urbi-stack>
        </urbi-card>
        <urbi-banner variante="info">O Estúdio escreve a legenda e a descrição da arte com as fotos públicas do imóvel. Nada é publicado sem a sua aprovação.</urbi-banner>
        ${this.erroNova ? html`<urbi-banner variante="erro">${this.erroNova}</urbi-banner>` : nothing}
        <urbi-linha quebrar>
          <urbi-botao icone="fa-solid fa-wand-magic-sparkles" ?desabilitado=${!!this.trabalhando} @click=${() => this.solto(this.prepararPeca())}>Preparar a peça</urbi-botao>
          ${this.trabalhando ? html`<urbi-prosa papel="secundario">${this.trabalhando}</urbi-prosa>` : nothing}
        </urbi-linha>`;
    }
    return html`<urbi-stack>${this.cabecalhoFoco('Nova peça', null, volta)}${corpo}</urbi-stack>`;
  }

  private escolherImovel(id: number | null) {
    const achado = id ? (this.imoveis ?? []).find((i) => Number(i.id) === id) : null;
    this.formNova = { ...this.formNova, imovel: achado ? id : null, rotuloImovel: achado ? opcaoImovel(achado).rotulo : '' };
    if (this.erroNova) {
      this.erroNova = null;
      this.redesenhar();
    }
  }
  // ---------- Colunas ----------

  private instagram(): { conectado: boolean; texto: string } {
    const ig = this.conexao?.instagram;
    if (ig && !ig.ultimo_erro) return { conectado: true, texto: `@${ig.usuario} conectado` };
    if (ig) return { conectado: false, texto: `@${ig.usuario}: reconecte o Instagram` };
    return { conectado: false, texto: 'Instagram não conectado' };
  }

  /** A lista de peças (coluna da esquerda): os dois números do alto, os filtros com contagem e as peças. */
  private esquerda(aberta: number | null): TemplateResult {
    const q = escolha();
    const filtro = filtroValido(q.filtro, q.etapa);
    const visiveis = pecasDoFiltro(this.pecas, filtro);
    const ig = this.instagram();
    const alto = numerosDoAlto(this.resumoMes);
    return html`<urbi-stack>
      <urbi-stack>
        <urbi-linha alinhar="centro">
          ${ig.conectado ? html`<urbi-icone icone="instagram" familia="brands"></urbi-icone>` : nothing}
          <urbi-prosa papel=${ig.conectado ? 'dica' : 'secundario'}>Conteúdo para o Instagram · ${ig.texto}</urbi-prosa>
        </urbi-linha>
      </urbi-stack>
      ${alto.publicados !== null
        ? html`<urbi-grid min="140px">
            <urbi-kpi rotulo="Publicados no mês" .valor=${alto.publicados}></urbi-kpi>
            ${alto.contatos !== null ? html`<urbi-kpi rotulo=${alto.legendaContatos} .valor=${alto.contatos} formato="texto"></urbi-kpi>` : nothing}
          </urbi-grid>`
        : nothing}
      <urbi-chips-atalho .opcoes=${chipsDaLista(this.pecas)} ativo=${filtro.id} @urbi:chip-atalho:click=${(e: CustomEvent) => this.mudarFiltro(e.detail.id)}></urbi-chips-atalho>
      ${visiveis.length
        ? html`<urbi-lista separador clicavel .itens=${visiveis} .itemAtivo=${(p: Peca) => p.id === aberta}
            .render_item=${(p: Peca) => this.linhaDaPeca(p)}
            @urbi:lista-click=${(e: CustomEvent) => this.abrirPeca((e.detail.item as Peca).id)}></urbi-lista>`
        : this.pecas.length
          ? html`<urbi-prosa papel="dica">Nenhuma peça neste filtro. Escolha outro acima.</urbi-prosa>`
          : html`<urbi-prosa papel="dica">Nenhuma peça ainda. Use "Novo": o Estúdio escreve a legenda e a descrição da arte.</urbi-prosa>`}
    </urbi-stack>`;
  }

  /** Uma peça na lista: título, formato, quem escreveu, a situação e, na publicada, os números pelo link da peça. */
  private linhaDaPeca(p: Peca): TemplateResult {
    const s = situacaoDaPeca(p);
    const n = numerosDaPeca(p);
    return html`<urbi-stack>
      <urbi-prosa>${tituloDaPeca(p)}</urbi-prosa>
      <urbi-prosa papel="dica">${formatoDaPeca(p)}</urbi-prosa>
      <urbi-linha quebrar>
        ${p.gerada_por_ia ? html`<urbi-badge cor="padrao">Escrita pela IA</urbi-badge>` : nothing}
        <urbi-badge cor=${s.cor}>${s.rotulo}</urbi-badge>
      </urbi-linha>
      ${n ? html`<urbi-prosa papel="secundario">${n}</urbi-prosa>` : nothing}
    </urbi-stack>`;
  }

  /** O foco da direita: a Nova peça, a Peça aberta, o "Não encontrado" ou o convite a escolher. As faixas vêm antes. */
  private foco(): TemplateResult {
    const { peca, naoEncontrado } = pecaAberta(this.pecas, escolha());
    const faixas = html`${this.falha
        ? estadoTela('erro', { mensagem: 'Não foi possível atualizar o Estúdio agora. O que está na tela pode estar desatualizado.', aoTentar: this.recarregar })
        : nothing}
      ${this.ia === false
        ? estadoTela('ia_indisponivel', { mensagem: `${DICA_IA_INDISPONIVEL}: os textos saem do modelo do app. A descrição da arte e o resto do Estúdio funcionam.` })
        : nothing}`;
    let corpo: unknown;
    if (this.nova) corpo = this.novaView();
    else if (peca) corpo = this.pecaView(peca);
    else if (naoEncontrado) corpo = estadoTela('sem_permissao');
    else if (this.pecas.length) corpo = estadoTela('vazio', { icone: 'fa-solid fa-wand-magic-sparkles', mensagem: 'Escolha uma peça na lista', submensagem: 'Ou use "Novo": o Estúdio escreve a legenda e a descrição da arte.' });
    else corpo = estadoTela('vazio', { icone: 'fa-solid fa-images', mensagem: 'Nenhuma peça ainda', submensagem: 'Escolha um imóvel: o Estúdio escreve a legenda e a descrição da arte para você levar ao Canva.', exemplo: ['Carrossel · 5 imagens · legenda pronta'], acoes: [{ rotulo: 'Nova peça', icone: 'fa-solid fa-wand-magic-sparkles', aoEscolher: () => this.novaPeca() }] });
    return html`<urbi-stack>${faixas}${corpo}</urbi-stack>`;
  }

  /** O Estúdio na moldura da rodada 4: a lista de peças e o foco (Peça ou Nova peça), no celular uma coluna de cada vez. */
  desenhar(): TemplateResult {
    // Sem conta ativa não há o que mostrar: o estado vazio padrão, sem nada herdado.
    if (this.conta === null) {
      return moldura(
        { menu: '/estudio', centro: estadoTela('vazio', { icone: 'fa-solid fa-building-user', mensagem: 'Nenhuma conta ativa', submensagem: 'O Estúdio trabalha dentro de uma conta. Recarregue a página; se continuar assim, fale com quem cuida das contas.' }) },
        this.atualizar,
      );
    }
    if (!this.marca) {
      const conteudo = this.falha ? estadoDaFalha(this.falha, this.recarregar) : estadoTela('carregando');
      return moldura({ menu: '/estudio', centro: conteudo }, this.atualizar);
    }
    const { peca, naoEncontrado } = pecaAberta(this.pecas, escolha());
    return moldura(
      {
        menu: '/estudio',
        lista: this.esquerda(this.nova ? null : (peca?.id ?? null)),
        centro: this.foco(),
        rotulos: { lista: 'Peças', centro: 'Peça' },
        // Peça ou Nova peça abertas (ou um id que não acha peça: o "Não encontrado" está no foco): o celular abre nele.
        painel: this.nova || peca || naoEncontrado ? 'centro' : 'esquerda',
      },
      this.atualizar,
    );
  }
}

/** Dona de UMA instância: nasce com a parte, morre quando a parte sai do DOM. */
class DiretivaEstudio extends AsyncDirective {
  private instancia: Estudio | null = null;
  private atualizar: () => void = () => {};
  private chave: () => string | undefined = () => undefined;

  render(atualizar: () => void, chave?: () => string) {
    this.atualizar = atualizar;
    if (chave) this.chave = chave;
    if (!this.instancia) {
      this.instancia = new Estudio(atualizar, this.chave);
      this.instancia.nascer();
    }
    this.instancia.atualizar = atualizar;
    return this.instancia.desenhar();
  }

  protected disconnected() {
    this.instancia?.morrer();
    this.instancia = null;
  }

  /** De volta ao DOM (o app saiu e voltou sem redesenhar): é uma instância nova, do zero. */
  protected reconnected() {
    this.instancia = new Estudio(this.atualizar, this.chave);
    this.instancia.nascer();
    this.setValue(this.instancia.desenhar());
  }
}

const estudio = directive(DiretivaEstudio);

/** O cabeçalho (cabecalho.ts). A linha do Instagram segue na lista, com o ícone. */
export const cabecalhoEstudio = (): Cabecalho => ({
  titulo: 'Estúdio',
  acoes: [{ rotulo: 'Novo', icone: 'fa-solid fa-plus', desabilitado: !naTela?.podeNova, aoEscolher: () => naTela?.novaPeca() }],
});

/**
 * A tela do Estúdio. `chave` lê a chave vigente do app (`sub|conta|visita`). O `html` em volta dá à
 * diretiva uma parte própria, que o `keyed` do app troca inteira na chave nova (e a instância nova nasce).
 */
export function renderEstudio(atualizar: () => void, chave?: () => string) {
  return html`${estudio(atualizar, chave)}`;
}

/**
 * A linha de conferências da peça (#326, P08b), logo acima de Baixar: o CRECI (só lembrete, D-93: nunca trava)
 * e a autorização de venda vigente do imóvel, como `GET /estudio/pecas/:id` os confere (`checagem`). Tudo
 * certo: "CRECI e autorização de venda conferidos"; senão, o que falta, uma frase por linha. Falha: nada.
 */
@customElement('pc-peca-conferencias')
export class PcPecaConferencias extends LitElement {
  @property({ attribute: false }) pecaId = 0;
  /** Muda quando a peça muda: a conferência relê. */
  @property({ attribute: false }) versao: string | null = null;
  @state() private checagem: { pendencias: string[]; avisos: string[] } | null = null;
  private readonly vida = gesto();
  private lida: string | null = null;

  protected updated() {
    const chave = `${this.pecaId}:${this.versao ?? ''}`;
    if (!this.pecaId || chave === this.lida) return;
    this.lida = chave;
    void this.ler();
  }

  private async ler() {
    try {
      const r = await this.vida.esperar(chamarApi(`/estudio/pecas/${this.pecaId}`));
      const c = r?.checagem;
      this.checagem = c && Array.isArray(c.pendencias) && Array.isArray(c.avisos) ? { pendencias: c.pendencias, avisos: c.avisos } : null;
    } catch {
      // Sem a conferência, a linha não aparece: aprovar e publicar continuam conferindo no servidor.
      if (this.vida.vivo()) this.checagem = null;
    }
  }

  render() {
    const c = this.checagem;
    if (!c) return nothing;
    if (!c.pendencias.length && !c.avisos.length) {
      return html`<urbi-linha alinhar="centro"><urbi-icone classe="fa-solid fa-circle-check"></urbi-icone><urbi-prosa papel="secundario">CRECI e autorização de venda conferidos</urbi-prosa></urbi-linha>`;
    }
    return html`<urbi-stack>
      ${c.pendencias.map((t) => html`<urbi-linha alinhar="centro"><urbi-icone classe="fa-solid fa-triangle-exclamation"></urbi-icone><urbi-prosa papel="alerta">${t}</urbi-prosa></urbi-linha>`)}
      ${c.avisos.map((t) => html`<urbi-linha alinhar="centro"><urbi-icone classe="fa-solid fa-circle-info"></urbi-icone><urbi-prosa papel="dica">${t}</urbi-prosa></urbi-linha>`)}
    </urbi-stack>`;
  }
}
