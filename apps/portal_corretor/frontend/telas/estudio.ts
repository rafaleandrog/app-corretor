import { LitElement, html, nothing, type TemplateResult } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import { AsyncDirective, directive } from 'lit/async-directive.js';
import { keyed } from 'lit/directives/keyed.js';
import { live } from 'lit/directives/live.js';
import { ref } from 'lit/directives/ref.js';
import type { CampoFormulario, UrbiVersoAPI } from '@urbiverso/sdk';
import { contadorDaLegenda, FERRAMENTA, FERRAMENTAS_NA_TELA, MAX_SLIDES, ROTULO_FORMATO, ROTULO_OBJETIVO, type Ferramenta, type Formato, type Objetivo } from '../../comum/estudio';
import { AVISO_CRECI } from '../../comum/conta';
import { diaCivil, horaNoFuso, somarDias } from '../../comum/fuso';
import { instanteEscolhido } from '../../comum/tarefa';
import {
  acaoPrincipal,
  aprovavel,
  arquivosParaBaixar,
  corpoNovaPeca,
  FORMATOS_NOVA_PECA,
  naFerramenta,
  paraFerramenta,
  proximoPasso,
  semArte,
  TRAVADA,
  type PecaTela,
} from '../../comum/estudio-pedidos';
import {
  campanhaDoLink,
  chipsDaLista,
  diaCurto,
  filtroValido,
  formatoDaPeca,
  fraseDoEstudio,
  numerosDaPeca,
  pecaAberta,
  pecasDoFiltro,
  quandoCurto,
  recusaDoHorario,
  situacaoDaPeca,
  tituloDaPeca,
  type ResumoMes,
} from '../../comum/estudio-lista';
import {
  APP_ID,
  chamarApi,
  gesto,
  contaDeTrabalho,
  ehContaTrocada,
  enviar,
  falhaAmbigua,
  filtrosDaUrl,
  filtrosNaUrl,
  formularioQueSalva,
  mensagemDeErro,
  pedidoDeCriar,
  subirArquivo,
  type Acao,
  type Gesto,
} from '../apoio.js';
import { DICA_IA_INDISPONIVEL, estadoDaFalha, estadoTela } from '../estados.js';
import type { Cabecalho } from '../cabecalho.js';
import { celular, moldura, telaInteira } from '../moldura.js';
import { filtros } from '../visual.js';
import { fusoDaConta } from '../recursos.js';
import { conferirVolta, deOndeVoltou, guardarOrdem, vendoItem } from '../listas.js';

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
const FRASE_PECAS_EM_DUVIDA = 'A resposta não chegou, e a peça pode ter sido criada. Use "Tentar de novo", no alto da tela, e confira a lista de peças antes de criar de novo.';
/** A troca de horário que terminou longe da tela: vale em outra conta e em outro app, por isso não diz a peça nem a conta. */
const FRASE_TROCA_EM_DUVIDA = 'Não deu para confirmar a mudança de horário de uma peça: ela pode estar sem agendamento. Abra o Estúdio na conta em que você estava e confira.';
/** Peça de tema livre criada sem a IA. */
const FRASE_TEMA_DE_FORA = 'A IA não está liberada agora: os textos vieram do modelo do app e não falam do seu tema. Edite a legenda e os "Textos da arte" antes de fazer a arte.';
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
const FRASE_CRIANDO = 'Escrevendo os textos e a descrição…';

// Estúdio (R5-19; antes, I7, issue #386; spec 11.1 P08, D-105, D-155). O comportamento da arte é o de D-89 a D-91: o
// app escreve os textos e a DESCRIÇÃO da arte (instruções em inglês, texto da arte em português); a arte é feita
// fora do app, no Canva IA (ou em outra ferramenta), e enviada na própria peça. Sem aprovação por janela (D-86),
// sem preenchimento automático do Canva e sem créditos (D-87). Nada é publicado nem agendado sem o clique do corretor.
//
// Moldura de duas colunas (specs/layout/README.md § 7): à esquerda a lista de peças (uma fileira de filtros com
// contagem e uma linha por peça); à direita o foco, que é a Peça aberta, em três cartões (Arte, Legenda e
// Publicação), ou a Nova peça. Os números do mês vão na frase do cabeçalho. No celular a lista é a tela, e a peça
// (ou a Nova peça) é uma página. A peça aberta fica em `?item=<id>` e o filtro em `?filtro=` (o `?pedido=` e o `?etapa=` de
// antes seguem abrindo: o pedido abre a primeira peça dele). A Nova peça vem do ⋯ do cabeçalho ou do Criar (`?criar=post`).
//
// Números por peça, o link com campanha e os números do mês vêm da rota (B5): sem eles a tela não mostra
// nada no lugar (nunca um zero inventado), e a legenda é sempre "pelo link da peça", nunca "do Instagram".
//
// ---------- O estado é da INSTÂNCIA da tela (decisão de desenho do B6) ----------
//
// Cada `Estudio` é uma instância da tela, nascida quando ela entra no DOM e encerrada quando sai. Todo
// o estado (peças, marca, ação em andamento, descrições abertas, Nova peça) é dela; nada fica no módulo, nem passa
// de uma instância para outra, a não ser o `?item=`/`?filtro=` que ela mesma escreve na URL e lê ao nascer.
//
// - Navegar do Estúdio para o Estúdio (o "Novo post" do Criar, o item do menu) NÃO encerra: a mesma instância
//   segue na visita seguinte (`continuar`), com o que está em voo e o que foi digitado, e relê os dados. Senão uma
//   criação em andamento sumiria da tela e poderia ser pedida de novo. O Voltar da peça nem navega: fecha aqui.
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

/** O que a Nova peça guarda enquanto o corretor preenche (nada vai à URL: vale até criar a peça ou sair do Estúdio). */
interface FormNova {
  /** Sobre o quê: um imóvel da carteira ou um tema livre. */
  sobre: 'imovel' | 'tema';
  tema: string;
  imovel: number | null;
  rotuloImovel: string;
  formato: string;
  destaque: string;
}

const formVazio = (): FormNova => ({ sobre: 'imovel', tema: '', imovel: null, rotuloImovel: '', formato: FORMATOS_NOVA_PECA[0].valor, destaque: '' });

/** Quando a peça sai: agora ou no dia e hora escolhidos (`YYYY-MM-DDTHH:mm`, no fuso da conta). */
interface Quando {
  como: 'agora' | 'agendar';
  quando: string;
}
const amanhaAsNove = () => `${somarDias(diaCivil(new Date(), fusoDaConta()), 1)}T09:00`;
/** O texto do campo de dia e hora para um instante, e o instante de um texto; os dois no fuso da conta. */
const noCampo = (iso: string) => `${diaCivil(iso, fusoDaConta())}T${horaNoFuso(iso, fusoDaConta())}`;
const instanteDoCampo = (valor: string): Date | null => {
  const [dia, hora] = valor.split('T');
  return instanteEscolhido(dia, (hora ?? '').slice(0, 5), fusoDaConta());
};

interface Checagem {
  pendencias: string[];
  avisos: string[];
}

/** A instância que está na página: o cabeçalho (desenhado pelo app) é dela. */
let naTela: Estudio | null = null;

/** As duas chaves (`sub|conta|visita`) são da mesma visita ao Estúdio, ou de duas SEGUIDAS, na mesma conta. */
function mesmaEstada(antes: string | undefined, agora: string | undefined): boolean {
  if (antes === agora) return true;
  const [sub, conta, visita] = (antes ?? '').split('|');
  const [subAgora, contaAgora, visitaAgora] = (agora ?? '').split('|');
  return sub === subAgora && conta === contaAgora && Number(visita) + 1 === Number(visitaAgora);
}

/** Uma instância da tela do Estúdio. */
export class Estudio {
  /** Gancho de teste (o teste do Chromium guarda a instância viva); nulo no app. Não guarda estado. */
  static aoNascer: ((e: Estudio) => void) | null = null;

  /** A conta em que a instância nasceu (`contaDeTrabalho`); `null`: sem contexto de conta (o estado vazio da moldura). */
  private conta: number | null = null;
  /** Ligada entre `nascer` e `morrer` (a diretiva saiu do DOM). */
  private ligada = false;
  /** A diretiva que desenha a instância: só ela a encerra (a da visita anterior, não). */
  dona: unknown = null;
  /** A chave do app quando a instância nasceu, ou na última visita seguida (`sub|conta|visita`). */
  private minhaChave: string | undefined;

  private pecas: Peca[] = [];
  private marca: Marca | null = null;
  /** A última conexão lida; `null` até a primeira leitura dar certo (não é "não conectado"). */
  private conexao: Conexao | null = null;
  /** A última leitura da conexão falhou. */
  private falhaConexao = false;
  /** Slot `conteudo` liberado (vem com a lista de peças); `null` antes da primeira carga. */
  private ia: boolean | null = null;
  private falha: unknown = null;
  /** Carga vigente: a resposta de uma carga que não é mais a última desta instância é descartada. */
  private geracao = 0;
  /** A carga mais nova, para quem decide pelo que ela trouxe (`relerAteValer`). */
  private carga: Promise<void> | null = null;
  /** A primeira carga já conferiu se o `?pedido=`/`?item=` da URL é desta conta. */
  private escolhaConferida = false;
  /** "Nova peça" do menu Criar (`?criar=post` ao nascer): abre o formulário depois da primeira carga. */
  private criarPost = false;
  /** "Criar conteúdo" da ficha do imóvel (`?criar=post&imovel=<id>`): o imóvel já vem escolhido no pedido. */
  private imovelDoPedido: number | null = null;
  /** O que está em andamento, uma entrada por operação: o fim de uma não destrava o que a outra trava. */
  private emAndamento: { frase: string }[] = [];
  /** Peça com arte que abriu o "Trocar a arte" (a peça sem arte já mostra o envio). */
  private trocando: number | null = null;
  /** Peças com a descrição sendo lida ou já lida, e a descrição de cada uma. */
  private abertas = new Set<number>();
  private instrucoes: Record<number, Instrucao> = {};
  /** Quantas vezes os textos de cada peça mudaram aqui: a descrição lida antes da mudança não vale. */
  private versaoTextos: Record<number, number> = {};
  /** A ordem das leituras da descrição, e a da que está guardada em cada peça. */
  private leituras = 0;
  private leituraGuardada: Record<number, number> = {};
  /** Peças já baixadas nesta instância: o cartão mostra os links um a um (se o navegador bloqueou algum). */
  private baixadas = new Set<number>();
  /** Os números do mês, para a frase do cabeçalho (`resumo_mes` da rota; ausente, a frase não os cita). */
  private resumoMes: ResumoMes | null = null;
  /** A Nova peça está no foco. */
  private nova = false;
  private formNova: FormNova = formVazio();
  private erroNova: string | null = null;
  /** Os imóveis anunciáveis, lidos ao abrir a Nova peça; `null` até chegarem. */
  private imoveis: Record<string, any>[] | null = null;
  private falhaImoveis: unknown = null;
  /** A legenda que o corretor está editando, por peça, enquanto não salva. */
  private legendas: Record<number, string> = {};
  /** O que o corretor mudou no "Quando" de cada peça; no resto vale o padrão (`quandoDe`). */
  private quandos: Record<number, Partial<Quando>> = {};
  /** A sugestão (amanhã às 9 h) que está no campo de cada peça: é ela que se grava, mesmo virando o dia. */
  private sugestoes: Record<number, string> = {};
  /** Peça agendada com o campo do novo horário aberto ("Mudar o horário"). */
  private mudando: number | null = null;
  /** Peça com a troca de horário já confirmada e em voo: não dá mais para desfazer. */
  private emTroca: number | null = null;
  /** As conferências lidas por peça (`pc-peca-conferencias`): a pendência desabilita o Aprovar. */
  private checagens: Record<number, Checagem | null> = {};
  /** O gesto da Publicação em andamento e a peça dele: o segundo clique não aprova nem publica de novo. */
  private agindo: { peca: number; gesto: string } | null = null;
  /** Quem está gravando os textos de cada peça (Salvar, Textos da arte ou Reescrever): um de cada vez. */
  private gravando = new Map<number, string>();
  /** Peça com as fotos para anexar à vista ("Trocar as fotos"). */
  private fotosDe: number | null = null;
  /** A leitura das fotos que falhou, por peça, e como tentar de novo. */
  private falhasFotos: Record<number, { erro: unknown; tentar: () => unknown }> = {};
  /** A criação de peça em voo: a Nova peça mostra o andamento e não pede outra. */
  private criando = false;
  /** A lista na página e, no celular, a rolagem dela quando a peça (ou a Nova peça) tomou o lugar. */
  private elLista: Element | undefined;
  private rolagem: [Element, number][] | null = null;

  constructor(
    public atualizar: () => void,
    /** A chave vigente do app (`frontend/index.ts`); sem app (teste de desenho), nenhuma. */
    private chaveVigente: () => string | undefined = () => undefined,
  ) {}

  /**
   * Viva: no DOM (entre `nascer` e `morrer`) e ainda a instância da página (a chave do app é a de quando
   * nasceu, ou a da visita seguinte ao próprio Estúdio, que ela mesma vai atender). Troca de conta ou outra
   * tela mudam a chave: a instância morre na hora, sem esperar o redesenho. Nada aqui lê a conta: a
   * identidade é a da instância.
   */
  get vivo(): boolean {
    return this.ligada && mesmaEstada(this.minhaChave, this.chaveVigente());
  }

  /** A instância que segue na visita de agora (Estúdio → Estúdio, na mesma conta), ou `null`: nasce outra. */
  static daVisitaAnterior(chave: string | undefined): Estudio | null {
    return naTela && chave !== undefined && naTela.vivo && naTela.minhaChave !== chave ? naTela : null;
  }

  nascer() {
    this.ligada = true;
    naTela?.morrer();
    naTela = this;
    this.minhaChave = this.chaveVigente();
    this.conta = contaDeTrabalho();
    Estudio.aoNascer?.(this);
    if (this.conta !== null) this.chegar();
  }

  /** Visita seguinte ao Estúdio: abre o que o endereço pede e relê; o que está em voo e o digitado ficam. */
  continuar() {
    this.minhaChave = this.chaveVigente();
    this.nova = false;
    this.escolhaConferida = false;
    if (this.conta !== null) this.chegar();
  }

  /** Lê o pedido do menu Criar e carrega. */
  private chegar() {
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

  // ---------- Um gesto de cada vez ----------

  private get trabalhando(): string | null {
    return this.emAndamento.at(-1)?.frase ?? null;
  }

  /** Começa uma operação que trava os botões; devolve o fim dela. */
  private comecar(frase: string): () => void {
    const op = { frase };
    this.emAndamento = [...this.emAndamento, op];
    this.redesenhar();
    return () => {
      this.emAndamento = this.emAndamento.filter((x) => x !== op);
      this.redesenhar();
    };
  }

  /** O toque não valeu porque há algo em andamento: diz isso, menos no clique duplo do mesmo botão. */
  private barrado(mesmoBotao: boolean) {
    if (!mesmoBotao) urbiVerso.notificar('Aguarde: a ação anterior ainda está em andamento.', 'info');
  }

  /** Reserva os textos da peça para um gesto que os grava; devolve quem os libera, ou `null` (e avisa) se já há outro. */
  private reservarTextos(p: Peca, gesto: string): (() => void) | null {
    const outro = this.gravando.get(p.id) ?? (this.agindo?.peca === p.id ? this.agindo.gesto : null);
    if (outro) {
      this.barrado(outro === gesto);
      return null;
    }
    this.gravando.set(p.id, gesto);
    return () => void this.gravando.delete(p.id);
  }

  // ---------- Carga ----------

  private carregar(): Promise<void> {
    return (this.carga = this.lerTudo());
  }

  /**
   * Relê e diz se deu para ler. A carga ultrapassada por outra volta cedo, com a lista velha: não confirma nada, e quem
   * decide pelo que leu espera a que a ultrapassou (que também começou depois do pedido de quem chama).
   */
  private async relerAteValer(): Promise<boolean> {
    let carga: Promise<void> | null = this.carregar();
    for (;;) {
      await carga;
      if (!this.vivo) throw new InstanciaEncerrada();
      if (carga === this.carga) return !this.falha;
      carga = this.carga;
    }
  }

  private async lerTudo() {
    const minha = ++this.geracao;
    this.falha = null;
    this.redesenhar();
    try {
      const [p, m, c] = await this.esperar(
        Promise.all([
          chamarApi('/estudio/pecas'),
          chamarApi('/estudio/marca'),
          // Sem a conexão a tela segue, e diz que não conseguiu ler: é contexto, não o conteúdo.
          chamarApi('/conexoes').catch((e) => {
            if (ehContaTrocada(e)) throw e;
            console.error('[portal_corretor]', e);
            return null;
          }),
        ]),
      );
      if (minha !== this.geracao) return;
      this.revisarEscolhas(p.dados);
      this.pecas = p.dados;
      this.resumoMes = p.resumo_mes ?? null;
      guardarOrdem('estudio', this.pecas.map((x) => x.id));
      conferirVolta('estudio', this.pecas.map((x) => x.id));
      this.ia = p.ia !== false;
      this.marca = m;
      this.falhaConexao = !c;
      if (c) this.conexao = c;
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
      // A opção do Criar abre a Nova peça no foco (#326), o mesmo fluxo do ⋯ do cabeçalho.
      this.novaPeca();
    }
  }

  private recarregar = () => this.solto(this.carregar());

  /** A peça que falhou ao publicar (ou saiu do erro para rascunho) volta ao "Quando" padrão; fora da agenda, não há horário a mudar. */
  private revisarEscolhas(novas: Peca[]) {
    const antes = new Map(this.pecas.map((p) => [p.id, p.estado]));
    const recomecou = (p: Peca) => (p.estado === 'erro') !== (antes.get(p.id) === 'erro') && ['erro', 'rascunho', 'rejeitada'].includes(p.estado);
    const saem = new Set(novas.filter((p) => antes.has(p.id) && recomecou(p)).map((p) => String(p.id)));
    if (saem.size) this.quandos = Object.fromEntries(Object.entries(this.quandos).filter(([id]) => !saem.has(id)));
    if (this.mudando !== null && novas.find((p) => p.id === this.mudando)?.estado !== 'agendada') this.mudando = null;
  }

  /**
   * Ao nascer: o `?item=`/`?pedido=` que não acha nada nesta conta é de outra (ficou da conta anterior,
   * ou é um link de outra conta). A URL é limpa e a tela abre como numa entrada no Estúdio. `?filtro=` é
   * só o filtro da lista e fica.
   */
  private limparEscolhaDeOutraConta() {
    if (pecaAberta(this.pecas, escolha()).naoEncontrado) filtrosNaUrl(filtrosDaUrl(), {}, ['pedido', 'item']);
  }

  // ---------- Endereço ----------

  /** Abrir uma peça: `?item=`, e a Nova peça, se estava aberta, sai do foco (o digitado fica para a volta). */
  private abrirPeca(id: number) {
    this.guardarRolagem();
    filtrosNaUrl(filtrosDaUrl(), { item: id }, ['pedido']);
    // No computador a lista continua na tela: não há de onde voltar, e ela não se move.
    if (celular()) vendoItem('estudio', id);
    // Com a criação em voo a peça escolhida vale: a resposta não toma o lugar dela.
    this.nova = false;
    this.redesenhar();
  }

  /** O Voltar do cabeçalho (celular): fecha a peça ou a Nova peça aqui mesmo, sem navegar; nada em voo se perde. */
  private voltarALista() {
    this.nova = false;
    filtrosNaUrl(filtrosDaUrl(), {}, ['item', 'pedido']);
    const rolagem = this.rolagem;
    this.rolagem = null;
    // Com a rolagem guardada a lista volta exatamente para onde estava, sem centralizar a peça.
    if (rolagem) conferirVolta('estudio', []);
    this.redesenhar();
    if (rolagem) {
      requestAnimationFrame(() => {
        if (this.vivo && !this.paginaAberta()) for (const [el, topo] of rolagem) el.scrollTop = topo;
      });
    }
  }

  private marcarLista = (el: Element | undefined) => void (this.elLista = el);

  /** No celular, antes de a peça tomar o lugar da lista: a posição de tudo o que rola em volta dela. */
  private guardarRolagem() {
    if (!celular() || !this.elLista?.isConnected) return;
    const partes: [Element, number][] = [];
    for (let n: Node | null = this.elLista; n; n = (n as Element).assignedSlot ?? n.parentNode ?? (n as ShadowRoot).host ?? null) {
      if (n instanceof Element && n.scrollHeight > n.clientHeight) partes.push([n, n.scrollTop]);
    }
    this.rolagem = partes;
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

  /** "Nova peça" no ⋯ do cabeçalho só vale com a tela carregada. */
  get podeNova() {
    return this.vivo && !!this.marca;
  }

  /**
   * "Nova peça" (R5-19): o foco vira o formulário, com o que já estava digitado; com uma criação em voo, mostra o
   * andamento dela. Sobre o quê (um imóvel ativo ou reservado, ou um tema livre), o formato e "O que destacar"
   * (opcional). "Preparar a peça" chama `POST /estudio/pedido` (`corpoNovaPeca`). Nada é publicado nem agendado aqui:
   * a peça nasce rascunho. A recusa da rota aparece no próprio formulário, com o digitado.
   */
  novaPeca() {
    this.guardarRolagem();
    this.nova = true;
    this.redesenhar();
    if (this.criando) return;
    this.erroNova = null;
    this.solto(this.prepararNova());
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
    if (this.trabalhando) return this.barrado(this.criando);
    const f = this.formNova;
    const falta = f.sobre === 'tema' ? (f.tema.trim() ? null : 'Escreva o tema da peça.') : f.imovel ? null : 'Escolha o imóvel da peça.';
    if (falta) {
      this.erroNova = falta;
      this.redesenhar();
      return;
    }
    this.erroNova = null;
    let r: RespostaCriar;
    try {
      const corpo = f.sobre === 'tema' ? { tema: f.tema, formato: f.formato, destaque: f.destaque } : { imovel_id: f.imovel, formato: f.formato, destaque: f.destaque };
      r = await this.enviarCriacao('/estudio/pedido', corpoNovaPeca(corpo));
    } catch (e) {
      if (silencioso(e) || !this.vivo) return;
      this.erroNova = mensagemDeErro(e);
      // O corretor já está em outra peça: a frase não pode ficar só num formulário que ele não vê.
      if (!this.nova) urbiVerso.notificar(this.erroNova, 'erro');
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
    this.criando = true;
    const terminar = this.comecar(FRASE_CRIANDO);
    try {
      return (await this.esperar(enviar('POST', rota, corpo))) as RespostaCriar;
    } catch (e) {
      if (e instanceof InstanciaEncerrada || !falhaAmbigua(e)) throw e;
      if (!(await this.relerAteValer())) throw new Error(FRASE_PECAS_EM_DUVIDA);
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
      this.criando = false;
      terminar();
    }
  }

  /** Depois de criar: o aviso, a Nova peça fecha e a peça nova abre no foco (`?item=`), com a descrição da arte à vista. */
  private async aposCriar(r: RespostaCriar) {
    const pecas = r.pecas;
    const criadas = new Set(pecas.map((p) => p.id));
    // Sem a IA os textos são os do modelo do app, que não conhece o tema livre.
    const temaDeFora = (r.conferida ? pecas.some((p) => !p.gerada_por_ia) : !r.ia) && pecas.some((p) => !p.imovel_id);
    urbiVerso.notificar(
      r.conferida
        ? `A resposta demorou, mas ${pecas.length} peça(s) foram criadas: confira antes de pedir de novo.${temaDeFora ? ` ${FRASE_TEMA_DE_FORA}` : ''}`
        : temaDeFora
          ? `${pecas.length} peça(s) criada(s). ${FRASE_TEMA_DE_FORA}`
          : `${pecas.length} peça(s) criada(s)${r.ia ? '' : ' (textos pelo modelo: a IA não está liberada agora)'}. Copie a descrição, gere a arte no Canva e envie na peça.`,
      r.conferida || temaDeFora ? 'info' : 'sucesso',
    );
    // As peças criadas entram na lista já (a mais nova primeiro) e a primeira abre no foco, fora de qualquer filtro.
    this.pecas = [...pecas, ...this.pecas.filter((p) => !criadas.has(p.id))];
    // Quem trocou de peça enquanto a IA escrevia fica onde está; a peça nova entra na lista.
    const aindaNaNova = this.nova;
    this.nova = false;
    this.formNova = formVazio();
    this.erroNova = null;
    if (aindaNaNova) filtrosNaUrl(filtrosDaUrl(), { item: Math.min(...criadas) }, ['pedido', 'filtro', 'etapa']);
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
    try {
      return await this.lerInstrucao(id, ferramenta, referencias);
    } catch (e) {
      if (!(e instanceof InstanciaEncerrada)) this.fecharInstrucao(id);
      throw e;
    }
  }

  /**
   * Lê e guarda a descrição. A guardada é sempre a dos textos salvos mais recentes: se eles mudaram durante a leitura,
   * lê de novo; e a resposta (ou o erro) mais velha não toma o lugar da mais nova. `fundo`: vale menos que qualquer
   * leitura pedida pelo corretor.
   */
  private async lerInstrucao(id: number, ferramenta: Ferramenta, referencias?: number[], fundo = false): Promise<Instrucao> {
    const refs = referencias ?? (this.marca?.referencias ?? []).map((r) => r.id);
    for (;;) {
      const versao = this.versaoTextos[id];
      const vez = fundo ? 0 : ++this.leituras;
      let r: Instrucao | null = null;
      let erro: unknown;
      try {
        r = (await this.esperar(chamarApi(`/estudio/pecas/${id}/instrucao?ferramenta=${encodeURIComponent(ferramenta)}${refs.length ? `&referencias=${refs.join(',')}` : ''}`))) as Instrucao;
      } catch (e) {
        if (e instanceof InstanciaEncerrada) throw e;
        erro = e;
      }
      if (this.versaoTextos[id] !== versao) continue;
      const guardada = this.instrucoes[id];
      if (guardada && this.leituraGuardada[id] > vez) return guardada;
      if (!r) throw erro;
      this.instrucoes = { ...this.instrucoes, [id]: r };
      this.leituraGuardada = { ...this.leituraGuardada, [id]: vez };
      this.redesenhar();
      return r;
    }
  }

  /** Os textos da peça mudaram: a descrição guardada fica velha, e a que está sendo lida também. */
  private textosMudaram(id: number) {
    this.versaoTextos = { ...this.versaoTextos, [id]: (this.versaoTextos[id] ?? 0) + 1 };
    const { [id]: _velha, ...resto } = this.instrucoes;
    this.instrucoes = resto;
  }

  private fecharInstrucao(id: number) {
    const abertas = new Set(this.abertas);
    abertas.delete(id);
    this.abertas = abertas;
    this.redesenhar();
  }

  /** Descrições já pedidas em segundo plano (uma vez por peça e instância). */
  private pedidas = new Set<number>();

  /**
   * Peça sem arte: a descrição é lida em segundo plano, uma vez, para o "Abrir no Canva" e o "Copiar" saírem na hora;
   * se falhar, o clique em "Copiar a descrição" avisa o erro, sem alerta sozinho na tela.
   */
  private buscarDescricao(id: number) {
    if (this.pedidas.has(id) || this.instrucoes[id]) return;
    this.pedidas.add(id);
    queueMicrotask(() =>
      this.solto(
        this.lerInstrucao(id, 'canva', undefined, true).catch((e) => {
          if (e instanceof InstanciaEncerrada) throw e;
        }),
      ),
    );
  }

  /** "Copiar a descrição": o texto que o Estúdio prepara para montar a arte. Sem área de transferência, ele aparece. */
  private async copiarInstrucao(p: Peca) {
    const r = await this.abrirInstrucao(p.id, this.instrucoes[p.id]?.ferramenta);
    if (!r) return;
    try {
      await this.esperar(navigator.clipboard.writeText(r.prompt));
    } catch (e) {
      if (e instanceof InstanciaEncerrada) throw e;
      await this.esperar(urbiVerso.alertar({ titulo: `Descrição ${paraFerramenta(FERRAMENTA[r.ferramenta].rotulo)}`, mensagem: r.prompt }));
      return;
    }
    urbiVerso.notificar(`Descrição copiada. ${r.onde}`, 'sucesso');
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
    const liberar = this.reservarTextos(p, 'textos');
    if (!liberar) return;
    let anterior: Instrucao | undefined;
    const mudaram = () => {
      anterior = this.instrucoes[p.id] ?? anterior;
      this.textosMudaram(p.id);
    };
    /** A descrição que estava à vista ou em uso é lida de novo, com a mesma ferramenta e referências. */
    const reler = () => {
      const referencias = anterior?.referencias.map((x) => x.id);
      if (this.fotosDe === p.id) this.solto(this.lerFotos(p.id, anterior?.ferramenta, referencias));
      else if (this.abertas.has(p.id)) this.solto(this.abrirInstrucao(p.id, anterior?.ferramenta, referencias));
    };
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
      salvar: async (v) => {
        // Destaques que não mudaram vão como estão: um deles com vírgula se partiria em dois e a rota recusaria (#501).
        const { destaques, ...resto } = v;
        const corpo = destaques === (p.destaques ?? []).join(', ') ? resto : { ...resto, destaques: String(destaques ?? '').split(',').map((d) => d.trim()).filter(Boolean) };
        try {
          const salva = await this.esperar(enviar('PATCH', `/estudio/pecas/${p.id}`, corpo));
          mudaram();
          return salva;
        } catch (e) {
          // Sem a resposta, os textos podem ter sido salvos: a descrição guardada também não vale mais.
          if (this.vivo && falhaAmbigua(e)) {
            mudaram();
            reler();
          }
          throw e;
        }
      },
    }).finally(liberar);
    if (!r || !this.vivo) return;
    await this.concluido(r, 'Textos salvos.');
    reler();
  }

  private async enviarArte(p: Peca, e: CustomEvent) {
    const arquivos = ((e.detail.arquivos as File[]) ?? []).slice(0, p.formato === 'carrossel' ? MAX_SLIDES : 1);
    if (!arquivos.length) return;
    if (this.trabalhando) return this.barrado(false);
    // Trocar uma arte que já existe pede confirmação (o seletor também avisa quando um arquivo sai da lista).
    if (p.arquivos?.length) {
      const ok = await this.esperar(urbiVerso.confirmar({ titulo: 'Trocar a arte', mensagem: `A arte da peça passa a ser ${arquivos.length === 1 ? 'esta imagem' : `estas ${arquivos.length} imagens, nesta ordem`}.`, rotuloConfirmar: 'Trocar' }));
      if (!ok) return;
    }
    const ferramenta = this.instrucoes[p.id]?.ferramenta ?? 'canva';
    const terminar = this.comecar('Enviando a arte…');
    const uploads: number[] = [];
    try {
      for (const f of arquivos) uploads.push(await this.esperar(subirArquivo('peca_arquivos', 'arquivo', f)));
      await this.esperar(enviar('PUT', `/estudio/pecas/${p.id}/arquivos`, { upload_ids: uploads, motor: ferramenta === 'canva' ? 'canva_ia' : 'upload' }));
    } catch (err) {
      terminar();
      if (err instanceof InstanciaEncerrada) throw err;
      await this.esperar(urbiVerso.alertar({ titulo: 'Não foi possível enviar', mensagem: mensagemDeErro(err), tipo: 'erro' }));
      await this.carregar();
      return;
    }
    terminar();
    this.trocando = null;
    this.fecharInstrucao(p.id);
    urbiVerso.notificar(p.formato === 'carrossel' && uploads.length === 1 ? 'Arte enviada. O carrossel precisa de pelo menos 2 imagens: envie todas juntas.' : 'Arte enviada. Revise e aprove.', 'sucesso');
    await this.carregar();
  }

  private async acao(fn: () => Promise<unknown>, sucesso: string, aoReler?: () => void) {
    let r: { avisos?: string[] } | undefined;
    try {
      r = (await this.esperar(fn())) as { avisos?: string[] } | undefined;
    } catch (e) {
      if (e instanceof InstanciaEncerrada) throw e;
      await this.avisarFalha('Não foi possível concluir', e, aoReler);
      // Outra aba ou outro toque chegou antes: a tela mostra como a peça ficou.
      if ((e as { codigo?: string })?.codigo === 'PECA_MUDOU') await this.carregar();
      throw cancelado();
    }
    await this.concluido(r, sucesso);
  }

  /**
   * A ação falhou. Recusa: o motivo do servidor. Sem a resposta (`falhaAmbigua`) ela pode ter valido: a peça é lida de
   * novo (`aoReler` acerta a tela com o que veio), e a frase não diz que nada aconteceu.
   */
  private async avisarFalha(titulo: string, e: unknown, aoReler?: () => void) {
    if (!falhaAmbigua(e)) {
      await this.esperar(urbiVerso.alertar({ titulo, mensagem: mensagemDeErro(e), tipo: 'erro' }));
      return;
    }
    console.error('[portal_corretor]', e);
    const relida = await this.relerAteValer();
    if (relida) aoReler?.();
    const conferir = relida ? 'Confira a situação da peça antes de repetir.' : 'Atualize a tela e confira a peça antes de repetir.';
    await this.esperar(urbiVerso.alertar({ titulo: 'Não deu para confirmar', mensagem: `A resposta não chegou, e a ação pode ter valido. ${conferir}`, tipo: 'erro' }));
  }

  /** Depois de gravar: o aviso (com os avisos da rota) e a releitura. */
  private async concluido(r: { avisos?: string[] } | undefined, sucesso: string) {
    urbiVerso.notificar([sucesso, ...(r?.avisos ?? [])].join(' '), r?.avisos?.length ? 'info' : 'sucesso');
    await this.carregar();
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
    // "Publiquei por fora" só vale para a peça aprovada e ainda não publicada.
    const depois = p.estado === 'publicada' ? '' : aprovavel(p) ? ' Falta aprovar a peça antes de publicar.' : ' Publicou pelo Instagram? Marque "Publiquei por fora" no menu de Publicação.';
    urbiVerso.notificar(`Baixamos ${n} ${n === 1 ? 'imagem' : 'imagens'}${legenda ? ' e a legenda' : ''}.${depois}`, 'sucesso');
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
    const ok = await this.esperar(urbiVerso.confirmar({ titulo: 'Publicar agora', mensagem: `“${tituloDaPeca(p)}” vai para o Instagram conectado. A API do Instagram não apaga publicações depois.`, rotuloConfirmar: 'Publicar' }));
    if (!ok) return;
    const terminar = this.comecar('Publicando no Instagram…');
    try {
      await this.esperar(enviar('POST', `/estudio/pecas/${p.id}/publicar`));
      terminar();
      urbiVerso.notificar('Publicada no Instagram.', 'sucesso');
    } catch (e) {
      terminar();
      if (e instanceof InstanciaEncerrada) throw e;
      await this.avisarFalha('Não foi publicada', e);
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
    }, 'Peça removida.', () => {
      if (this.pecas.some((x) => x.id === p.id)) return;
      this.seguirSemPeca(p.id);
      this.redesenhar();
    });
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

  // ---------- Publicação ----------

  /** O que o "Quando" mostra: agendar, ou publicar agora na peça que falhou ao publicar ("Tentar de novo"). */
  private quandoDe(id: number): Quando {
    const p = this.pecas.find((x) => x.id === id);
    return { como: p && acaoPrincipal(p) === 'tentar_de_novo' ? 'agora' : 'agendar', quando: this.sugestoes[id] ?? amanhaAsNove(), ...this.quandos[id] };
  }

  /** Por que o horário do campo não serve (`null`: serve, ou é "Agora"). */
  private motivoDoQuando(id: number): string | null {
    const q = this.quandoDe(id);
    return q.como === 'agora' ? null : recusaDoHorario(instanteDoCampo(q.quando), new Date());
  }

  /** Horário que o servidor recusaria: nada é gravado nem confirmado, e o motivo aparece no campo. */
  private quandoServe(p: Peca): boolean {
    // O clique vale para o que estava no campo: a sugestão não muda mais, nem se o dia virar durante a aprovação.
    this.mudarEscolha(p.id, this.quandoDe(p.id));
    return !this.motivoDoQuando(p.id);
  }

  /**
   * O texto da legenda em edição e ainda não salvo; `null`: nada por salvar. Na peça travada (agendada, publicando ou
   * publicada) vale a gravada: o texto não salvo fica guardado e só volta a contar quando ela puder ser editada.
   */
  private legendaPorSalvar(p: Peca): string | null {
    const atual = this.pecas.find((x) => x.id === p.id) ?? p;
    const texto = this.legendas[p.id];
    return texto === undefined || TRAVADA.includes(atual.estado) || texto === String(atual.legenda ?? '') ? null : texto;
  }

  /**
   * Legenda por salvar: o corretor decide antes de seguir com o texto antigo. Devolve o texto de que ele já sabe
   * (`ciente`, para não perguntar duas vezes no mesmo gesto), ou `false`: ele quis voltar.
   */
  private async seguirComASalva(p: Peca, ciente: string | null = null): Promise<string | null | false> {
    const texto = this.legendaPorSalvar(p);
    if (texto === null || texto === ciente) return texto;
    const ok = await this.esperar(
      urbiVerso.confirmar({ titulo: 'Legenda não salva', mensagem: `Você mudou a legenda de “${tituloDaPeca(p)}” e não salvou. Se continuar, vale a legenda salva antes. O seu texto volta ao campo se a peça puder ser editada de novo, até você sair do Estúdio.`, rotuloConfirmar: 'Continuar sem salvar', rotuloCancelar: 'Voltar' }),
    );
    return ok ? texto : false;
  }

  /** Um gesto de cada vez: o segundo clique, com o primeiro em andamento, não faz nada. `gesto`: o botão de onde veio. */
  private async umaVez(p: Peca, gesto: string, fn: () => Promise<unknown>) {
    const atual = this.agindo;
    if (atual || this.trabalhando || this.gravando.has(p.id)) return this.barrado(atual?.peca === p.id && atual.gesto === gesto);
    this.agindo = { peca: p.id, gesto };
    try {
      await fn();
    } finally {
      this.agindo = null;
    }
  }

  /**
   * O que o "Quando" pede, depois de aprovada: "Agora" publica (com a confirmação de sempre); "Agendar" confirma o dia e
   * a hora e agenda. Nada sai sem as duas coisas: o clique e a confirmação.
   */
  private async agendarOuPublicar(p: Peca, ciente: string | null) {
    // De novo aqui: durante a aprovação o corretor pode ter mudado a legenda ou o horário.
    if ((await this.seguirComASalva(p, ciente)) === false || !this.quandoServe(p)) return;
    const q = this.quandoDe(p.id);
    if (q.como === 'agora') return this.publicar(p);
    const quando = instanteDoCampo(q.quando)!.toISOString();
    const ok = await this.esperar(urbiVerso.confirmar({ titulo: 'Agendar no Instagram', mensagem: `“${tituloDaPeca(p)}” para ${quandoCurto(quando, fusoDaConta())}. Na hora marcada o app confere a peça de novo e publica na sua conta conectada.`, rotuloConfirmar: 'Agendar' }));
    if (ok) await this.acao(() => enviar('POST', `/estudio/pecas/${p.id}/agendar`, { quando }), 'Peça agendada.');
  }

  /** Aprova e, com o Instagram conectado, segue o "Quando". */
  private aprovarEAgendar(p: Peca) {
    return this.umaVez(p, 'principal', async () => {
      const conectado = this.instagram().conectado;
      if (conectado && !this.quandoServe(p)) return;
      const ciente = await this.seguirComASalva(p);
      if (ciente === false) return;
      await this.aprovar(p);
      if (this.vivo && conectado) await this.agendarOuPublicar(p, ciente);
    });
  }

  /** A peça já aprovada (ou a que falhou ao publicar): publica ou agenda. */
  private publicarOuAgendar(p: Peca) {
    return this.umaVez(p, 'principal', async () => {
      if (this.quandoServe(p)) await this.agendarOuPublicar(p, null);
    });
  }

  private cancelarAgendamento = (p: Peca) =>
    this.umaVez(p, 'cancelar', async () => {
      await this.acao(() => enviar('POST', `/estudio/pecas/${p.id}/cancelar-agendamento`), 'Agendamento cancelado.');
      if (this.mudando === p.id) this.mudando = null;
    });
  private destravar = (p: Peca) => this.umaVez(p, 'destravar', () => this.acao(() => enviar('POST', `/estudio/pecas/${p.id}/destravar`), 'Peça destravada: confira no Instagram.'));
  private voltarARascunho = (p: Peca) => this.umaVez(p, 'rascunho', () => this.acao(() => enviar('POST', `/estudio/pecas/${p.id}/rejeitar`), 'Peça de volta a rascunho.'));

  /** O menu "mais" na cabeça de um cartão; sem item, não aparece. */
  private menu(rotulo: string, acoes: Acao[]) {
    if (!acoes.length) return nothing;
    return html`<urbi-dropdown slot="acoes" flutuante>
      <urbi-botao slot="trigger" variante="fantasma" pequeno icone="fa-solid fa-ellipsis" ariaLabel=${rotulo} title=${rotulo}></urbi-botao>
      <urbi-stack slot="menu">${this.soltas(acoes).map((a) => html`<urbi-dropdown-item icone=${a.icone ?? nothing} ?perigo=${!!a.perigo} @urbi:dropdown-select=${() => a.aoEscolher?.()}>${a.rotulo}</urbi-dropdown-item>`)}</urbi-stack>
    </urbi-dropdown>`;
  }

  /**
   * Envio da arte: o principal (grande, com área de arrastar) na peça sem arte; secundário para trocar. O elemento é de
   * cada peça (`keyed`): ele guarda os arquivos escolhidos, que não podem aparecer nem ser gravados em outra.
   */
  private seletorArte(p: Peca, primeira: boolean) {
    const carrossel = p.formato === 'carrossel';
    return keyed(p.id, html`<urbi-seletor-arquivo
      label="Arte da peça"
      accept="image/jpeg,image/png"
      ?multiplo=${carrossel}
      ?drop=${primeira}
      ?desabilitado=${!!this.trabalhando}
      variante=${primeira ? 'primario' : 'secundario'}
      icone="fa-solid fa-upload"
      texto=${primeira ? 'Enviar a arte' : 'Escolher a nova arte'}
      dica=${carrossel ? `Arraste aqui as imagens baixadas, todas juntas e na ordem dos slides (de 2 a ${MAX_SLIDES}, JPG ou PNG)` : 'Arraste aqui a imagem baixada (JPG ou PNG)'}
      @urbi:seletor-arquivo-change=${(e: CustomEvent) => this.solto(this.enviarArte(p, e))}
    ></urbi-seletor-arquivo>`);
  }

  /** As fotos públicas do imóvel e o logo, para anexar na ferramenta ("Trocar as fotos"). */
  private fotos(p: Peca) {
    const r = this.instrucoes[p.id];
    const fechar = html`<urbi-linha><urbi-botao variante="fantasma" pequeno @click=${() => ((this.fotosDe = null), this.redesenhar())}>Fechar as fotos</urbi-botao></urbi-linha>`;
    if (!r) {
      const falha = this.falhasFotos[p.id];
      return html`<urbi-stack>
        ${falha
          ? html`<urbi-banner variante="erro">Não foi possível carregar as fotos. ${mensagemDeErro(falha.erro)}
              <urbi-botao slot="acao" pequeno variante="secundario" @click=${() => this.solto(falha.tentar())}>Tentar de novo</urbi-botao></urbi-banner>`
          : html`<urbi-loading></urbi-loading>`}
        ${fechar}
      </urbi-stack>`;
    }
    const anexos = r.fotos.length || r.logo_url;
    return html`<urbi-stack>
      <urbi-prosa papel="secao">Fotos para anexar ${naFerramenta(FERRAMENTA[r.ferramenta].rotulo)}</urbi-prosa>
      <urbi-prosa papel="secundario">${anexos ? 'Abra e baixe cada uma.' : 'Sem fotos públicas do imóvel: anexe as suas na ferramenta, se quiser.'}</urbi-prosa>
      ${anexos
        ? html`<urbi-linha quebrar>
            ${r.fotos.map((f, i) => html`<urbi-visualizador-arquivo pequeno variante="secundario" rotulo=${`Foto ${i + 1}`} url=${f.url} nome=${`${p.imovel_codigo ?? 'foto'}-${i + 1}.jpg`} mime="image/jpeg"></urbi-visualizador-arquivo>`)}
            ${r.logo_url ? html`<urbi-visualizador-arquivo pequeno variante="secundario" rotulo="Logo" url=${r.logo_url} nome="logo.png" mime="image/png"></urbi-visualizador-arquivo>` : nothing}
          </urbi-linha>`
        : nothing}
      ${fechar}
    </urbi-stack>`;
  }

  private verFotos(p: Peca) {
    this.fotosDe = p.id;
    this.solto(this.lerFotos(p.id, this.instrucoes[p.id]?.ferramenta));
  }

  /** Lê o que o quadro das fotos mostra; a falha aparece nele, com "Tentar de novo". */
  private async lerFotos(id: number, ferramenta?: Ferramenta, referencias?: number[]) {
    const { [id]: _anterior, ...resto } = this.falhasFotos;
    this.falhasFotos = resto;
    try {
      await this.prepararInstrucao(id, ferramenta, referencias);
    } catch (erro) {
      if (silencioso(erro)) throw erro;
      this.falhasFotos = { ...this.falhasFotos, [id]: { erro, tentar: () => this.lerFotos(id, ferramenta, referencias) } };
      this.redesenhar();
    }
  }

  private trocarArte(p: Peca) {
    this.trocando = p.id;
    this.redesenhar();
  }

  // ---------- A peça, em três cartões (R5-19) ----------

  /** "Arte": as imagens, Abrir no Canva e Copiar a descrição; o resto no menu. Sem arte, o envio é a ação principal. */
  private cartaoArte(p: Peca): TemplateResult {
    const travada = TRAVADA.includes(p.estado);
    const falta = semArte(p) && !travada;
    if (falta) this.buscarDescricao(p.id);
    const r = this.instrucoes[p.id];
    const ferramenta = FERRAMENTA[r?.ferramenta ?? 'canva'];
    const abrir = r ? r.abrir : FERRAMENTA.canva.abrir;
    const artes = ((p.arquivos ?? []) as Record<string, any>[]).filter((a) => a.url);
    const menu: Acao[] = [];
    if (!travada) {
      menu.push(
        { rotulo: 'Textos da arte', icone: 'fa-solid fa-pen', aoEscolher: () => this.editar(p) },
        { rotulo: 'Trocar as fotos', icone: 'fa-solid fa-arrows-rotate', aoEscolher: () => this.verFotos(p) },
      );
      if (!falta) menu.push({ rotulo: 'Enviar outra arte', icone: 'fa-solid fa-upload', aoEscolher: () => this.trocarArte(p) });
    }
    if (!semArte(p)) {
      menu.push(
        { rotulo: 'Baixar', icone: 'fa-solid fa-download', aoEscolher: () => this.baixar(p) },
        { rotulo: artes.length > 1 ? 'Ver as artes' : 'Ver a arte', icone: 'fa-solid fa-image', aoEscolher: () => this.verArte(p) },
      );
    }
    if (!travada) menu.push({ rotulo: 'Usar outra ferramenta', icone: 'fa-solid fa-shuffle', aoEscolher: () => this.outraFerramenta(p) });
    const botoes = travada
      ? nothing
      : html`<urbi-linha quebrar>
          ${falta ? html`<urbi-botao variante="secundario" icone="fa-regular fa-copy" @click=${() => this.solto(this.copiarInstrucao(p))}>Copiar a descrição</urbi-botao>` : nothing}
          ${abrir ? html`<urbi-botao variante="secundario" icone="fa-solid fa-arrow-up-right-from-square" @click=${() => window.open(abrir, '_blank', 'noopener')}>Abrir ${naFerramenta(ferramenta.rotulo)}</urbi-botao>` : nothing}
          ${falta ? nothing : html`<urbi-botao variante="fantasma" icone="fa-regular fa-copy" @click=${() => this.solto(this.copiarInstrucao(p))}>Copiar a descrição</urbi-botao>`}
        </urbi-linha>`;
    return html`<urbi-card titulo="Arte" icone="fa-regular fa-images">
      ${this.menu('Mais ações da arte', menu)}
      <urbi-stack>
        ${falta
          ? html`<urbi-prosa papel="secundario">Falta a arte. ${proximoPasso(p, ferramenta.rotulo, this.instagram().conectado)}</urbi-prosa>
              ${botoes}
              ${this.seletorArte(p, true)}`
          : html`${artes.length
                ? html`<urbi-linha quebrar>
                    ${artes.map((a, i) => html`<urbi-avatar nome=${`Imagem ${i + 1}`} foto=${a.url} tamanho="72" title=${`Imagem ${i + 1} de ${artes.length}`}></urbi-avatar>`)}
                  </urbi-linha>`
                : nothing}
              <urbi-prosa papel="secundario">${artes.length ? `${artes.length === 1 ? 'Imagem única' : `${artes.length} imagens`} · ${MOTOR_FRASE[p.motor] ?? p.motor}` : 'Sem arte guardada no app.'}</urbi-prosa>
              ${botoes}
              ${this.trocando === p.id && !travada
                ? html`<urbi-linha quebrar>
                    ${this.seletorArte(p, false)}
                    <urbi-botao variante="fantasma" @click=${() => ((this.trocando = null), this.redesenhar())}>Fechar</urbi-botao>
                  </urbi-linha>`
                : nothing}`}
        ${this.fotosDe === p.id && !travada ? this.fotos(p) : nothing}
        ${this.linksBaixar(p)}
      </urbi-stack>
    </urbi-card>`;
  }

  /**
   * "Legenda": o texto como sairá no post, editável enquanto a peça não está agendada nem publicada. Travada, ela mostra
   * sempre a legenda gravada, a que vai (ou foi) para o Instagram, mesmo com um texto não salvo guardado.
   */
  private cartaoLegenda(p: Peca): TemplateResult {
    const travada = TRAVADA.includes(p.estado);
    const salva = String(p.legenda ?? '');
    const valor = travada ? salva : (this.legendas[p.id] ?? salva);
    const sujo = valor !== salva;
    const contador = travada ? null : contadorDaLegenda(valor, p.hashtags ?? null);
    // O tema livre que a IA não leu fica à vista, para o corretor escrever a partir dele.
    const tema = !travada && !p.imovel_id && !p.gerada_por_ia ? String(p.pedido ?? '').trim() : '';
    return html`<urbi-card titulo="Legenda" icone="fa-solid fa-align-left">
      <urbi-stack>
        ${tema ? html`<urbi-prosa papel="secundario">Seu tema: “${tema}”. Esta peça foi criada sem a IA: confira se os textos falam dele.</urbi-prosa>` : nothing}
        <urbi-textarea label="Legenda" rows="4" auto-resize max-rows="14" .valor=${valor} .erro=${contador?.erro ? contador.texto : ''} ?desabilitado=${travada || !!this.trabalhando}
          @urbi:input-change=${(e: CustomEvent) => this.editarLegenda(p, String(e.detail?.valor ?? ''))}></urbi-textarea>
        ${contador && !contador.erro ? html`<urbi-prosa papel="dica">${contador.texto}</urbi-prosa>` : nothing}
        ${p.hashtags ? html`<urbi-prosa papel="dica">${p.hashtags}</urbi-prosa>` : nothing}
        <urbi-linha quebrar alinhar="centro">
          ${travada
            ? nothing
            : html`<urbi-botao variante="secundario" ?desabilitado=${!sujo || !!this.trabalhando} @click=${() => this.solto(this.salvarLegenda(p, this.legendas[p.id] ?? salva))}>Salvar</urbi-botao>
                ${sujo ? html`<urbi-botao variante="fantasma" @click=${() => this.descartarLegenda(p)}>Descartar</urbi-botao>` : nothing}
                <urbi-botao variante="fantasma" icone="fa-solid fa-wand-magic-sparkles" ?desabilitado=${this.ia !== true || !!this.trabalhando} @click=${() => this.solto(this.reescrever(p, sujo))}>Reescrever</urbi-botao>`}
          <urbi-botao variante="fantasma" icone="fa-regular fa-copy" @click=${() => this.solto(this.copiarLegenda(p))}>Copiar a legenda</urbi-botao>
        </urbi-linha>
        ${!travada && this.ia === false ? html`<urbi-prosa papel="dica">A IA não está disponível agora.</urbi-prosa>` : nothing}
        ${sujo && (p.estado === 'aprovada' || p.estado === 'erro') ? html`<urbi-prosa papel="dica">Mudar a legenda pede nova aprovação.</urbi-prosa>` : nothing}
      </urbi-stack>
    </urbi-card>`;
  }

  private editarLegenda(p: Peca, valor: string) {
    const salva = String(p.legenda ?? '');
    const anterior = this.legendas[p.id] ?? salva;
    const antes = anterior !== salva;
    const contadorAntes = contadorDaLegenda(anterior, p.hashtags ?? null)?.texto;
    // Voltou ao texto da peça: o rascunho some (um rascunho igual ao original esconderia o que o servidor mudar depois).
    if (valor === salva) {
      const { [p.id]: _igual, ...resto } = this.legendas;
      this.legendas = resto;
    } else this.legendas = { ...this.legendas, [p.id]: valor };
    // Só redesenha quando o "Salvar" muda de estado ou o contador muda: o campo não perde o cursor a cada tecla.
    if (antes !== (valor !== salva) || contadorAntes !== contadorDaLegenda(valor, p.hashtags ?? null)?.texto) this.redesenhar();
  }

  private descartarLegenda(p: Peca) {
    const { [p.id]: _descartada, ...resto } = this.legendas;
    this.legendas = resto;
    this.redesenhar();
  }

  private async salvarLegenda(p: Peca, valor: string) {
    const liberar = this.reservarTextos(p, 'salvar');
    if (!liberar) return;
    await this.acao(async () => {
      const r = await this.esperar(enviar('PATCH', `/estudio/pecas/${p.id}`, { legenda: valor })).finally(liberar);
      this.gravada(p.id, { legenda: valor, ...r });
      // O que foi digitado durante a gravação fica: só some o rascunho que é exatamente o que foi enviado.
      if (this.legendas[p.id] === valor) this.descartarLegenda(p);
      return r;
    }, 'Legenda salva.');
  }

  /** O que a rota gravou entra na peça já, sem esperar (nem depender de) a releitura. */
  private gravada(id: number, r: Record<string, any> | undefined) {
    const novo = Object.fromEntries(['legenda', 'hashtags', 'estado', 'aprovada_em', 'erro'].filter((k) => r && k in r).map((k) => [k, r![k]]));
    const pecas = this.pecas.map((x) => (x.id === id ? { ...x, ...novo } : x));
    this.revisarEscolhas(pecas);
    this.pecas = pecas;
    this.redesenhar();
  }

  /** Reescrever: a IA escreve de novo a legenda e as hashtags; a peça aprovada volta a rascunho. Nada é publicado. */
  private async reescrever(p: Peca, comEdicao: boolean) {
    const liberar = this.reservarTextos(p, 'reescrever');
    if (!liberar) return;
    let terminar: (() => void) | null = null;
    try {
      if (comEdicao) {
        const ok = await this.esperar(urbiVerso.confirmar({ titulo: 'Reescrever a legenda', mensagem: 'A legenda que você está editando é trocada pela nova.', rotuloConfirmar: 'Reescrever' }));
        if (!ok) return;
      }
      const rascunho = this.legendas[p.id];
      // Com a IA escrevendo o campo e os botões ficam travados (`trabalhando`): nada é digitado no meio.
      terminar = this.comecar('Reescrevendo a legenda…');
      await this.acao(async () => {
        const r = await this.esperar(enviar('POST', `/estudio/pecas/${p.id}/reescrever`));
        this.gravada(p.id, r);
        if (this.legendas[p.id] === rascunho) this.descartarLegenda(p);
        return r;
      }, 'Legenda reescrita.');
    } finally {
      liberar();
      terminar?.();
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

  /** O menu da Publicação, conforme a situação da peça. */
  private menuDaPublicacao(p: Peca): Acao[] {
    const link = typeof p.link_campanha === 'string' && p.link_campanha ? p.link_campanha : null;
    const menu: Acao[] = [];
    if (['aprovada', 'agendada', 'publicando', 'erro'].includes(p.estado)) menu.push({ rotulo: 'Publiquei por fora', icone: 'fa-solid fa-check-double', aoEscolher: () => this.publiqueiFora(p) });
    if (p.estado === 'aprovada' || (p.estado === 'erro' && p.aprovada_em)) menu.push({ rotulo: 'Voltar a rascunho', icone: 'fa-solid fa-arrow-rotate-left', aoEscolher: () => this.voltarARascunho(p) });
    if (p.estado === 'agendada' && this.emTroca !== p.id) menu.push({ rotulo: 'Cancelar o agendamento', icone: 'fa-solid fa-calendar-xmark', aoEscolher: () => this.cancelarAgendamento(p) });
    if (p.estado === 'publicando') menu.push({ rotulo: 'Destravar', icone: 'fa-solid fa-unlock', aoEscolher: () => this.destravar(p) });
    if (p.permalink) menu.push({ rotulo: 'Ver no Instagram', icone: 'fa-solid fa-arrow-up-right-from-square', aoEscolher: () => void window.open(p.permalink!, '_blank', 'noopener') });
    if (link) menu.push({ rotulo: 'Copiar o link', icone: 'fa-solid fa-link', aoEscolher: () => this.copiarLink(link) });
    if (!TRAVADA.includes(p.estado)) menu.push({ rotulo: 'Remover', icone: 'fa-solid fa-trash', perigo: true, aoEscolher: () => this.remover(p) });
    return menu;
  }

  /** O botão da Publicação: no máximo um principal, e o "Baixar" quando é o caminho (sem o Instagram). */
  private botoesDaPublicacao(p: Peca): TemplateResult | typeof nothing {
    const conectado = this.instagram().conectado;
    const q = this.quandoDe(p.id);
    const principal = acaoPrincipal(p, conectado);
    const ocupado = !!this.trabalhando;
    const baixar = (variante: 'primario' | 'secundario') => html`<urbi-botao variante=${variante} icone="fa-solid fa-download" @click=${() => this.solto(this.baixar(p))}>Baixar as imagens</urbi-botao>`;
    const botao = (icone: string, rotulo: string, ao: () => unknown, desabilitado = false) =>
      html`<urbi-botao variante="primario" icone=${icone} ?desabilitado=${desabilitado || ocupado} @click=${() => this.solto(ao())}>${rotulo}</urbi-botao>`;
    const aprovar = !conectado ? 'Aprovar' : q.como === 'agora' ? 'Aprovar e publicar' : 'Aprovar e agendar';
    const pendente = !!this.checagens[p.id]?.pendencias.length;
    let conteudo: unknown = nothing;
    if (principal === 'enviar_arte') {
      // Sem arte nada se aprova: o botão fica à vista, desabilitado, e a frase da pendência diz o motivo.
      conteudo = html`<urbi-botao variante="secundario" icone="fa-solid fa-check" desabilitado>${aprovar}</urbi-botao>`;
    } else if (principal === 'aprovar') {
      conteudo = html`${botao('fa-solid fa-check', aprovar, () => this.aprovarEAgendar(p), pendente)}
        ${!conectado && !semArte(p) ? baixar('secundario') : nothing}`;
    } else if (principal === 'publicar' || principal === 'tentar_de_novo') {
      const rotulo = principal === 'tentar_de_novo' ? 'Tentar de novo' : q.como === 'agora' ? 'Publicar agora' : 'Agendar';
      // Com pendência o servidor recusa publicar agora, e o motivo já está nas conferências; agendar ele confere na hora marcada.
      conteudo = botao('fa-brands fa-instagram', rotulo, () => this.publicarOuAgendar(p), pendente && q.como === 'agora');
    } else if (principal === 'baixar') {
      conteudo = baixar('primario');
    } else if (this.emTroca === p.id) {
      // Troca confirmada: nada a escolher nem a desfazer; o "Quando" diz o que está acontecendo.
    } else if (principal === 'cancelar_agendamento' && conectado && this.mudando === p.id) {
      conteudo = html`${botao('fa-regular fa-calendar', 'Agendar no novo horário', () => this.mudarQuando(p))}
        <urbi-botao variante="fantasma" ?desabilitado=${ocupado} @click=${() => this.fecharMudanca(p)}>Manter o horário atual</urbi-botao>`;
    } else if (principal === 'cancelar_agendamento' && conectado) {
      conteudo = html`<urbi-botao variante="secundario" icone="fa-regular fa-calendar" ?desabilitado=${ocupado} @click=${() => this.abrirMudanca(p)}>Mudar o horário</urbi-botao>`;
    }
    return conteudo === nothing ? nothing : html`<urbi-linha quebrar>${conteudo}</urbi-linha>`;
  }

  /** "Agora · Agendar" com o dia e a hora, enquanto a peça pode sair por aqui. */
  private escolhaDoQuando(p: Peca): TemplateResult {
    const q = this.quandoDe(p.id);
    return html`<urbi-stack>
      <urbi-prosa papel="secao">Quando</urbi-prosa>
      <urbi-linha quebrar alinhar="fim">
        <urbi-chips-atalho .opcoes=${[{ id: 'agora', rotulo: 'Agora' }, { id: 'agendar', rotulo: 'Agendar' }]} ativo=${q.como} .ativo=${live(q.como)}
          @urbi:chip-atalho:click=${(e: CustomEvent) => this.mudarEscolha(p.id, { como: e.detail.id === 'agora' ? 'agora' : 'agendar' })}></urbi-chips-atalho>
        ${q.como === 'agendar' ? this.campoDoQuando(p) : nothing}
      </urbi-linha>
    </urbi-stack>`;
  }

  private mudarEscolha(id: number, novo: Partial<Quando>) {
    this.quandos = { ...this.quandos, [id]: { ...this.quandos[id], ...novo } };
    this.redesenhar();
  }

  /**
   * O campo do dia e hora, com o motivo quando o horário não serve. O elemento é de cada peça (`keyed`) e o valor é
   * conferido com o que está nele (`live`): o que se vê é sempre o que se grava.
   */
  private campoDoQuando(p: Peca): unknown {
    this.sugestoes = { ...this.sugestoes, [p.id]: amanhaAsNove() };
    return keyed(
      p.id,
      html`<urbi-input-data-hora label="Dia e hora" .valor=${live(this.quandoDe(p.id).quando)} erro=${this.motivoDoQuando(p.id) ?? ''} ?desabilitado=${!!this.trabalhando}
        @urbi:input-data-hora-change=${(e: CustomEvent) => this.mudarEscolha(p.id, { quando: String(e.detail?.valor ?? '') })}></urbi-input-data-hora>`,
    );
  }

  /** "Publicação": quando e onde, os contatos da peça, as conferências e a ação principal. */
  private cartaoPublicacao(p: Peca): TemplateResult {
    const ig = this.instagram();
    const usuario = this.conexao?.instagram?.usuario;
    const travada = TRAVADA.includes(p.estado);
    const link = typeof p.link_campanha === 'string' && p.link_campanha ? p.link_campanha : null;
    const campanha = campanhaDoLink(link);
    const numeros = numerosDaPeca(p) ? (p.numeros as { contatos: number; visitas_pagina: number }) : null;
    const publicandoHa = p.estado === 'publicando' ? Date.now() - new Date(p.atualizado_em ?? p.criado_em).getTime() : 0;
    const escolhe = ig.conectado && !travada && !semArte(p);
    const trocando = this.emTroca === p.id;
    const quando = trocando
      ? 'mudando o horário…'
      : p.estado === 'agendada' || p.estado === 'publicando'
        ? quandoCurto(p.agendada_para, fusoDaConta())
        : p.estado === 'publicada'
          ? `${diaCurto(p.publicada_em, fusoDaConta())}${p.publicada_por === 'fora' ? ' (por fora)' : ''}`
          : 'ainda sem data';
    const onde = p.estado === 'publicada' ? this.ondeSaiu(p) : !this.conexao ? '' : ig.conectado && usuario ? `Sai no Instagram @${usuario}.` : 'Instagram não conectado.';
    return html`<urbi-card titulo="Publicação" icone="fa-regular fa-calendar">
      ${this.menu('Mais ações da peça', this.menuDaPublicacao(p))}
      <urbi-stack>
        ${escolhe && !trocando ? this.escolhaDoQuando(p) : html`<urbi-prosa>Quando: ${quando}</urbi-prosa>`}
        ${p.estado === 'agendada' && ig.conectado && this.mudando === p.id && !trocando ? this.campoDoQuando(p) : nothing}
        ${onde ? html`<urbi-prosa papel="secundario">${onde}</urbi-prosa>` : nothing}
        ${numeros
          ? html`<urbi-prosa>Contatos que vieram desta peça: ${numeros.contatos}. Visitas pelo link da peça: ${numeros.visitas_pagina}.</urbi-prosa>`
          : nothing}
        ${link
          ? html`<urbi-prosa papel="dica">Link da peça já leva a campanha${campanha ? html` “${campanha}”` : nothing}.</urbi-prosa>`
          : typeof p.motivo_link === 'string' && p.motivo_link
            ? html`<urbi-prosa papel="dica">${p.motivo_link}</urbi-prosa>`
            : nothing}
        ${p.formato === 'story' && !travada ? html`<urbi-prosa papel="dica">O story sai sem legenda: confira se o CRECI está na arte.</urbi-prosa>` : nothing}
        ${p.estado === 'publicando' ? html`<urbi-prosa papel="dica">Publicando. Se passar de 15 minutos assim, use "Destravar" no menu.</urbi-prosa>` : nothing}
        ${p.estado === 'publicando' && publicandoHa >= QUINZE_MIN ? html`<urbi-linha><urbi-botao variante="secundario" icone="fa-solid fa-unlock" @click=${() => this.solto(this.destravar(p))}>Destravar</urbi-botao></urbi-linha>` : nothing}
        ${p.estado === 'erro' && p.erro ? html`<urbi-banner variante="erro">${p.erro}</urbi-banner>` : nothing}
        ${this.avisoInstagram(p)}
        ${travada
          ? nothing
          : html`<pc-peca-conferencias .pecaId=${p.id} .imovelId=${p.imovel_id ?? null} .semAutorizacao=${!p.imovel_id || p.objetivo === 'vendido'} .versao=${p.atualizado_em ?? p.criado_em} .releitura=${this.geracao}
              @pc-conferencias=${(e: CustomEvent) => this.conferida(e.detail.pecaId, e.detail.checagem)}></pc-peca-conferencias>`}
        ${this.botoesDaPublicacao(p)}
      </urbi-stack>
    </urbi-card>`;
  }

  /** Onde a peça publicada saiu, só com o que ela guarda: quem publicou e o link. A conta usada ela não guarda. */
  private ondeSaiu(p: Peca): string {
    if (p.publicada_por === 'api') return 'Saiu no Instagram, publicada pelo app.';
    if (p.publicada_por === 'fora') return p.permalink ? 'Saiu no Instagram, publicada por fora do app.' : 'Você registrou que publicou por fora do app.';
    return p.permalink ? 'Saiu no Instagram.' : '';
  }

  private conferida(id: number, checagem: Checagem | null) {
    const antes = this.checagens[id]?.pendencias.length ?? 0;
    this.checagens = { ...this.checagens, [id]: checagem };
    if (antes !== (checagem?.pendencias.length ?? 0)) this.redesenhar();
  }

  /** "Mudar o horário": abre o campo no cartão, com o horário de agora. O agendamento só muda com o novo confirmado. */
  private abrirMudanca(p: Peca) {
    this.mudando = p.id;
    this.mudarEscolha(p.id, { como: 'agendar', ...(p.agendada_para ? { quando: noCampo(p.agendada_para) } : {}) });
  }

  private fecharMudanca(p: Peca) {
    this.mudando = null;
    const { [p.id]: _descartado, ...resto } = this.quandos;
    this.quandos = resto;
    this.redesenhar();
  }

  /** O novo horário escolhido: confirma, cancela o agendamento atual e agenda de novo (a rota não troca de uma vez). */
  private async mudarQuando(p: Peca) {
    await this.umaVez(p, 'mudar', async () => {
      if (!this.quandoServe(p)) return;
      const quando = instanteDoCampo(this.quandoDe(p.id).quando)!;
      const ok = await this.esperar(
        urbiVerso.confirmar({ titulo: 'Mudar o horário', mensagem: `“${tituloDaPeca(p)}” passa de ${quandoCurto(p.agendada_para, fusoDaConta())} para ${quandoCurto(quando.toISOString(), fusoDaConta())}.`, rotuloConfirmar: 'Mudar' }),
      );
      if (!ok) return;
      // A confirmação pode ter ficado aberta: o horário antigo só sai se o novo ainda serve (o motivo aparece no campo).
      if (recusaDoHorario(quando, new Date())) return this.redesenhar();
      await this.trocarHorario(p, quando.toISOString());
    });
  }

  /**
   * Os dois pedidos da troca. Cancelado o horário antigo, o novo é pedido mesmo que o corretor já tenha saído da tela,
   * sempre na mesma conta e neste app: com a conta trocada no meio nada mais é enviado (o pedido iria com a conta nova).
   * Se a peça pode ter ficado sem horário e a tela não está mais aqui para dizer, o corretor recebe um aviso.
   */
  private async trocarHorario(p: Peca, quando: string) {
    const g = gesto();
    /** O horário antigo saiu, ou pode ter saído, e o corretor ainda não sabe como a peça ficou. */
    let emDuvida = true;
    this.emTroca = p.id;
    this.redesenhar();
    try {
      try {
        await enviar('POST', `/estudio/pecas/${p.id}/cancelar-agendamento`);
      } catch (e) {
        if (ehContaTrocada(e)) throw new InstanciaEncerrada();
        // Recusado: o horário antigo continua valendo.
        const ambigua = falhaAmbigua(e);
        emDuvida = ambigua;
        if (!this.vivo) throw new InstanciaEncerrada();
        if (!ambigua) this.fimDaTroca(p);
        let relida = false;
        await this.avisarFalha('Não foi possível concluir', e, () => {
          relida = true;
          emDuvida = false;
          this.fimDaTroca(p);
        });
        // Recusado: a tela mostra como a peça ficou (sem a resposta, ela já foi lida de novo).
        if (!ambigua) await this.carregar();
        // Nem lendo de novo se soube: a tela não oferece "manter" um horário que pode não existir mais.
        else if (!relida && this.mudando === p.id) this.mudando = null;
        throw cancelado();
      }
      // O shell monta o caminho da API com o app que está no endereço: em outro app o pedido iria para o lugar errado.
      if (!g.vivo() || window.location.pathname.split('/')[1] !== APP_ID) throw new InstanciaEncerrada();
      let r: { avisos?: string[] } | undefined;
      try {
        r = await enviar('POST', `/estudio/pecas/${p.id}/agendar`, { quando });
      } catch (e) {
        if (ehContaTrocada(e)) throw new InstanciaEncerrada();
        if (this.vivo) {
          if (this.mudando === p.id) this.mudando = null;
          return await this.semNovoHorario(p, e);
        }
        // Sem a tela, só o que o corretor precisa saber: a peça pode ter ficado sem horário.
        urbiVerso.notificar(
          falhaAmbigua(e) ? `Não deu para confirmar o novo horário de “${tituloDaPeca(p)}”. Confira a peça no Estúdio.` : `“${tituloDaPeca(p)}” ficou sem agendamento: o novo horário não foi gravado. ${mensagemDeErro(e)}`,
          'erro',
        );
      }
      emDuvida = false;
      if (!this.vivo) {
        // O Estúdio aberto de novo, na mesma conta, pode ter lido a peça entre os dois pedidos.
        if (naTela?.vivo) naTela.recarregar();
        throw new InstanciaEncerrada();
      }
      if (this.mudando === p.id) this.mudando = null;
      await this.concluido(r, 'Peça agendada.');
    } catch (e) {
      if (emDuvida && e instanceof InstanciaEncerrada) {
        urbiVerso.notificar(FRASE_TROCA_EM_DUVIDA, 'erro');
        if (naTela?.vivo) naTela.recarregar();
      }
      throw e;
    } finally {
      this.fimDaTroca(p);
    }
  }

  /** A troca de horário não está mais em voo: o cartão volta a mostrar o que a peça tem. */
  private fimDaTroca(p: Peca) {
    if (this.emTroca !== p.id) return;
    this.emTroca = null;
    this.redesenhar();
  }

  /** O horário antigo já foi cancelado e o novo não entrou: relê a peça e diz como ela ficou. A escolha segue no campo. */
  private async semNovoHorario(p: Peca, motivo: unknown) {
    const relida = await this.relerAteValer();
    this.fimDaTroca(p);
    if (relida && this.pecas.find((x) => x.id === p.id)?.estado === 'agendada') {
      urbiVerso.notificar('Peça agendada.', 'sucesso');
      return;
    }
    const mensagem =
      !relida && falhaAmbigua(motivo)
        ? 'O horário antigo foi cancelado, e não deu para confirmar o novo. Atualize a tela e confira a peça.'
        : `O horário antigo foi cancelado e o novo não foi gravado. “${tituloDaPeca(p)}” está sem agendamento. ${mensagemDeErro(motivo)}`;
    // Sem `esperar`: é o último passo, e quem sai da tela com ele aberto já foi avisado.
    await urbiVerso.alertar({ titulo: 'A peça ficou sem horário', mensagem, tipo: 'erro' });
  }

  /** O aviso de quando o Instagram não pode publicar daqui: Baixar continua, sem erro, com o atalho para Ajustes. */
  private avisoInstagram(p: Peca): TemplateResult | typeof nothing {
    if (this.instagram().conectado) return nothing;
    if (!['rascunho', 'rejeitada', 'aprovada', 'erro'].includes(p.estado)) return nothing;
    if (!this.conexao) {
      if (!this.falhaConexao) return nothing;
      return html`<urbi-banner variante="info">Não foi possível ler a conexão com o Instagram agora.
        <urbi-botao slot="acao" pequeno variante="secundario" @click=${this.recarregar}>Tentar de novo</urbi-botao></urbi-banner>`;
    }
    const desconectou = !!this.conexao.instagram;
    const porque = !this.conexao.disponivel
      ? 'Conectar depende da aprovação do app na Meta, que esta instância ainda não tem.'
      : desconectou
        ? 'Seu Instagram desconectou.'
        : 'O Instagram não está conectado.';
    // O que falta antes de publicar; "Publiquei por fora" só vale depois de aprovada.
    const antes = semArte(p) ? 'Envie a arte e aprove a peça. ' : aprovavel(p) ? 'Aprove a peça. ' : '';
    const comoPublicar = `${antes}Para publicar, baixe as imagens e a legenda e publique pelo Instagram${antes ? '' : '; depois marque "Publiquei por fora" no menu de Publicação'}.`;
    return html`<urbi-banner variante="info">
      ${porque} ${comoPublicar}
      ${this.conexao.disponivel ? html`<urbi-botao slot="acao" pequeno variante="secundario" href=${urbiVerso.href('/ajustes/conexoes')}>Ajustes › Instagram e Canva</urbi-botao>` : nothing}
    </urbi-banner>`;
  }

  /** "Carrossel · 5 imagens · Casa 4 quartos": o que encabeça a peça (e o motivo, como antes). */
  private apoioDaPeca(p: Peca): string {
    const n = (p.arquivos ?? []).length;
    return [
      ROTULO_FORMATO[p.formato as Formato] ?? p.formato,
      n ? `${n} ${n === 1 ? 'imagem' : 'imagens'}` : null,
      ROTULO_OBJETIVO[p.objetivo as Objetivo] ?? p.objetivo,
      p.imovel_titulo || p.imovel_codigo || null,
    ]
      .filter(Boolean)
      .join(' · ');
  }

  /** A Peça: o nome e a situação (no celular eles vão no cabeçalho da página) e os três cartões. */
  private pecaView(p: Peca): TemplateResult {
    const s = situacaoDaPeca(p, fusoDaConta());
    return html`<urbi-stack data-peca-id=${p.id}>
      ${celular()
        ? html`<urbi-linha alinhar="centro" quebrar><urbi-badge cor=${s.cor}>${s.rotulo}</urbi-badge>
            ${p.gerada_por_ia ? html`<urbi-badge cor="padrao">Escrita pela IA</urbi-badge>` : nothing}</urbi-linha>`
        : html`<urbi-stack>
            <urbi-prosa papel="titulo">${tituloDaPeca(p)}</urbi-prosa>
            <urbi-linha alinhar="centro" quebrar>
              <urbi-badge cor=${s.cor}>${s.rotulo}</urbi-badge>
              ${p.gerada_por_ia ? html`<urbi-badge cor="padrao">Escrita pela IA</urbi-badge>` : nothing}
              <urbi-prosa papel="secundario">${this.apoioDaPeca(p)}</urbi-prosa>
            </urbi-linha>
          </urbi-stack>`}
      ${this.cartaoArte(p)}
      ${this.cartaoLegenda(p)}
      ${this.cartaoPublicacao(p)}
    </urbi-stack>`;
  }

  // ---------- Nova peça ----------

  private mudarForm(v: Partial<FormNova>, redesenhar = false) {
    this.formNova = { ...this.formNova, ...v };
    if (redesenhar) {
      this.erroNova = null;
      this.redesenhar();
    }
  }

  /**
   * Um atalho da Nova peça. O primitivo se marca sozinho ao toque: com algo em andamento o toque não vale, e o redesenho
   * (com `live`) devolve a marca ao que vale.
   */
  private escolherNaNova(v: Partial<FormNova>) {
    if (!this.trabalhando) return this.mudarForm(v, true);
    this.barrado(false);
    this.redesenhar();
  }

  /** O campo do imóvel: carregando, falha, carteira vazia ou a busca. */
  private campoImovel(): unknown {
    const f = this.formNova;
    if (this.falhaImoveis) {
      return html`<urbi-banner variante="erro">Não foi possível carregar os imóveis. ${mensagemDeErro(this.falhaImoveis)}
        <urbi-botao slot="acao" pequeno variante="secundario" @click=${() => this.solto(this.prepararNova())}>Tentar de novo</urbi-botao></urbi-banner>`;
    }
    if (!this.imoveis) return estadoTela('carregando');
    if (!this.imoveis.length) {
      return estadoTela('vazio', {
        icone: 'fa-solid fa-house',
        mensagem: 'Nenhum imóvel ativo ou reservado',
        submensagem: 'Cadastre um imóvel, ou escolha "Um tema livre" acima.',
        acoes: [{ rotulo: 'Novo imóvel', icone: 'fa-solid fa-plus', aoEscolher: () => urbiVerso.navegarSub('/imoveis/novo') }],
      });
    }
    return html`<urbi-seletor-objeto rotulo="Imóvel" placeholder="Buscar o imóvel…" obrigatorio ?desabilitado=${!!this.trabalhando}
      .buscar=${this.buscarImovel} .valor=${f.imovel} .rotuloValor=${f.rotuloImovel}
      @urbi:seletor-objeto-selecionou=${(e: CustomEvent) => this.escolherImovel(Number(e.detail?.id))}
      @urbi:seletor-objeto-limpou=${() => this.escolherImovel(null)}></urbi-seletor-objeto>`;
  }

  /** A Nova peça, no lugar da peça (no celular, página própria). */
  private novaView(): TemplateResult {
    const f = this.formNova;
    const semImovel = f.sobre === 'imovel' && !this.imoveis?.length;
    // Sem imóvel nenhum, o botão principal é o "Novo imóvel".
    const cadastrar = semImovel && !!this.imoveis;
    return html`<urbi-card titulo="Nova peça" icone="fa-solid fa-wand-magic-sparkles">
      <urbi-stack>
        <urbi-prosa papel="secao">Sobre o quê</urbi-prosa>
        <urbi-chips-atalho data-campo="sobre" .opcoes=${[{ id: 'imovel', rotulo: 'Um imóvel' }, { id: 'tema', rotulo: 'Um tema livre' }]} ativo=${f.sobre} .ativo=${live(f.sobre)}
          @urbi:chip-atalho:click=${(e: CustomEvent) => this.escolherNaNova({ sobre: e.detail.id === 'tema' ? 'tema' : 'imovel' })}></urbi-chips-atalho>
        ${f.sobre === 'imovel'
          ? this.campoImovel()
          : html`<urbi-input label="Tema" placeholder="Ex.: 3 dicas para financiar." obrigatorio ?desabilitado=${!!this.trabalhando} valor=${f.tema}
              @urbi:input-change=${(e: CustomEvent) => this.mudarForm({ tema: String(e.detail?.valor ?? '') })}></urbi-input>`}
        ${f.sobre === 'tema' && this.ia === false
          ? html`<urbi-banner variante="alerta">A IA não está disponível agora: os textos virão do modelo do app e não vão falar do seu tema. Ele fica guardado na peça, para você editar os textos.</urbi-banner>`
          : nothing}
        <urbi-prosa papel="secao">Formato</urbi-prosa>
        <urbi-chips-atalho data-campo="formato" .opcoes=${FORMATOS_NOVA_PECA.map((x) => ({ id: x.valor, rotulo: x.rotulo }))} ativo=${f.formato} .ativo=${live(f.formato)}
          @urbi:chip-atalho:click=${(e: CustomEvent) => this.escolherNaNova({ formato: String(e.detail.id) })}></urbi-chips-atalho>
        <urbi-textarea label="O que destacar (opcional)" rows="2" placeholder="Ex.: a varanda gourmet e a vista." ?desabilitado=${!!this.trabalhando} .valor=${f.destaque}
          @urbi:input-change=${(e: CustomEvent) => this.mudarForm({ destaque: String(e.detail?.valor ?? '') })}></urbi-textarea>
        <urbi-prosa papel="secundario">O Estúdio escreve a legenda e a descrição da arte. Você monta a arte no Canva, ou em outra ferramenta, e envia aqui. Nada é publicado sem a sua aprovação.</urbi-prosa>
        ${this.erroNova ? html`<urbi-banner variante="erro">${this.erroNova}</urbi-banner>` : nothing}
        <urbi-linha quebrar>
          <urbi-botao variante=${cadastrar ? 'secundario' : 'primario'} icone="fa-solid fa-wand-magic-sparkles" ?desabilitado=${!!this.trabalhando || semImovel} @click=${() => this.solto(this.prepararPeca())}>Preparar a peça</urbi-botao>
          ${this.trabalhando ? html`<urbi-prosa papel="secundario">${this.criando ? FRASE_CRIANDO : this.trabalhando}</urbi-prosa>` : nothing}
        </urbi-linha>
      </urbi-stack>
    </urbi-card>`;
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

  private instagram(): { conectado: boolean } {
    const ig = this.conexao?.instagram;
    return { conectado: !!ig && !ig.ultimo_erro };
  }

  /** A lista de peças: uma fileira de atalhos, as peças e, no pé, a conta do Instagram. */
  private lista(aberta: number | null): TemplateResult {
    const q = escolha();
    const filtro = filtroValido(q.filtro, q.etapa);
    const visiveis = pecasDoFiltro(this.pecas, filtro);
    return html`<urbi-stack ${ref(this.marcarLista)}>
      ${filtros({
        chave: 'filtro',
        opcoes: chipsDaLista(this.pecas).map((o) => ({ ...o, valor: o.id === 'todos' ? '' : o.id })),
        ativo: filtro.id,
        tirar: ['etapa'],
        aoMudar: () => this.redesenhar(),
      })}
      ${visiveis.length
        ? html`<urbi-card><urbi-lista separador clicavel .itens=${visiveis} .itemAtivo=${(p: Peca) => p.id === aberta}
            .render_item=${(p: Peca) => this.linhaDaPeca(p)}
            @urbi:lista-click=${(e: CustomEvent) => this.abrirPeca((e.detail.item as Peca).id)}></urbi-lista></urbi-card>`
        : this.pecas.length
          ? html`<urbi-prosa papel="dica">Nenhuma peça neste filtro. Escolha outro acima.</urbi-prosa>`
          : html`<urbi-prosa papel="dica">Nenhuma peça ainda. Use Criar: o Estúdio escreve a legenda e a descrição da arte.</urbi-prosa>`}
      ${this.linhaDoInstagram()}
    </urbi-stack>`;
  }

  /** No pé da lista: a conta conectada, o aviso de que não há uma, ou de que não deu para ler. */
  private linhaDoInstagram(): TemplateResult | typeof nothing {
    const c = this.conexao;
    const estado = !c ? null : this.instagram().conectado ? `Instagram: @${c.instagram!.usuario} conectado.` : c.instagram ? `@${c.instagram.usuario}: reconecte o Instagram.` : 'Instagram não conectado.';
    return html`${estado
        ? html`<urbi-linha quebrar alinhar="centro">
            <urbi-prosa papel="dica">${estado}</urbi-prosa>
            ${c!.disponivel && !this.instagram().conectado ? html`<urbi-botao variante="texto" pequeno href=${urbiVerso.href('/ajustes/conexoes')}>Instagram e Canva</urbi-botao>` : nothing}
          </urbi-linha>`
        : nothing}
      ${this.falhaConexao
        ? html`<urbi-linha quebrar alinhar="centro">
            <urbi-prosa papel="dica">${c ? 'Não foi possível atualizar a conexão com o Instagram agora.' : 'Não foi possível ler a conexão com o Instagram agora.'}</urbi-prosa>
            <urbi-botao variante="texto" pequeno @click=${this.recarregar}>Tentar de novo</urbi-botao>
          </urbi-linha>`
        : nothing}`;
  }

  /** Uma peça na lista: miniatura, título, formato e, no fim, a situação com o quando. */
  private linhaDaPeca(p: Peca): TemplateResult {
    const s = situacaoDaPeca(p, fusoDaConta());
    const n = numerosDaPeca(p);
    const foto = ((p.arquivos ?? []) as Record<string, any>[]).find((a) => a.url)?.url;
    const apoio = [formatoDaPeca(p), p.gerada_por_ia ? 'escrita pela IA' : null].filter(Boolean).join(' · ');
    const quem = html`<urbi-linha alinhar="centro">
      <urbi-avatar nome=${tituloDaPeca(p)} foto=${foto ?? nothing} icone=${foto ? nothing : 'fa-solid fa-image'} tamanho="40"></urbi-avatar>
      <urbi-stack expandir>
        <urbi-prosa>${tituloDaPeca(p)}</urbi-prosa>
        <urbi-prosa papel="dica">${apoio}</urbi-prosa>
        ${n ? html`<urbi-prosa papel="secundario">${n}</urbi-prosa>` : nothing}
      </urbi-stack>
    </urbi-linha>`;
    const selo = html`<urbi-badge cor=${s.cor}>${s.rotulo}</urbi-badge>`;
    return celular()
      ? html`<urbi-stack ${deOndeVoltou('estudio', p.id)}>${quem}<urbi-linha justificar="fim">${selo}</urbi-linha></urbi-stack>`
      : html`<urbi-linha justificar="entre" alinhar="centro" ${deOndeVoltou('estudio', p.id)}>${quem}${selo}</urbi-linha>`;
  }

  /** As faixas que valem para a tela toda. */
  private faixas(): TemplateResult | typeof nothing {
    if (!this.falha && this.ia !== false) return nothing;
    return html`${this.falha
        ? estadoTela('erro', { mensagem: 'Não foi possível atualizar o Estúdio agora. O que está na tela pode estar desatualizado.', aoTentar: this.recarregar })
        : nothing}
      ${this.ia === false
        ? estadoTela('ia_indisponivel', { mensagem: `${DICA_IA_INDISPONIVEL}: os textos saem do modelo do app. A descrição da arte e o resto do Estúdio funcionam.` })
        : nothing}`;
  }

  /** O que está aberto: a Nova peça, a Peça, o "Não encontrado" ou o convite a escolher. */
  private foco(): unknown {
    const { peca, naoEncontrado } = pecaAberta(this.pecas, escolha());
    if (this.nova) return this.novaView();
    if (peca) return this.pecaView(peca);
    if (naoEncontrado) return estadoTela('sem_permissao');
    if (this.pecas.length) return estadoTela('vazio', { icone: 'fa-solid fa-wand-magic-sparkles', mensagem: 'Escolha uma peça na lista', submensagem: 'Ou use Criar: o Estúdio escreve a legenda e a descrição da arte.' });
    return estadoTela('vazio', { icone: 'fa-solid fa-images', mensagem: 'Nenhuma peça ainda', submensagem: 'Escolha um imóvel ou um tema: o Estúdio escreve a legenda e a descrição da arte para você levar ao Canva.', exemplo: ['Carrossel · 5 imagens · legenda pronta'], acoes: [{ rotulo: 'Nova peça', icone: 'fa-solid fa-wand-magic-sparkles', aoEscolher: () => this.novaPeca() }] });
  }

  /** No celular, a peça aberta (ou a Nova peça, ou o "Não encontrado") é a página. */
  private paginaAberta(): boolean {
    const { peca, naoEncontrado } = pecaAberta(this.pecas, escolha());
    return this.nova || !!peca || naoEncontrado;
  }

  /** O que o cabeçalho diz (`cabecalhoEstudio`). */
  cabecalho(): Cabecalho {
    const nova: NonNullable<Cabecalho['acoes']> = [{ rotulo: 'Nova peça', icone: 'fa-solid fa-plus', noMenu: true, desabilitado: !this.podeNova, aoEscolher: () => this.novaPeca() }];
    if (!this.marca) return { titulo: 'Estúdio', acoes: nova };
    if (celular() && this.paginaAberta()) {
      const resto = new URLSearchParams(window.location.search);
      for (const k of ['item', 'pedido']) resto.delete(k);
      const voltar = { texto: 'Estúdio', sub: resto.size ? `/estudio?${resto}` : '/estudio', aoVoltar: () => this.voltarALista() };
      const { peca } = pecaAberta(this.pecas, escolha());
      if (this.nova) return { titulo: 'Nova peça', voltar };
      if (!peca) return { titulo: 'Peça', voltar, acoes: nova };
      return { titulo: tituloDaPeca(peca), subtitulo: `${this.apoioDaPeca(peca)}`, voltar, acoes: nova };
    }
    return { titulo: 'Estúdio', subtitulo: fraseDoEstudio(this.pecas, this.resumoMes), acoes: nova };
  }

  /** O Estúdio: a lista e, ao lado, o que está aberto; no celular, uma página de cada vez. */
  desenhar(): TemplateResult {
    // Sem conta ativa não há o que mostrar: o estado vazio padrão, sem nada herdado.
    if (this.conta === null) {
      return telaInteira(estadoTela('vazio', { icone: 'fa-solid fa-building-user', mensagem: 'Nenhuma conta ativa', submensagem: 'O Estúdio trabalha dentro de uma conta. Recarregue a página; se continuar assim, fale com quem cuida das contas.' }));
    }
    if (!this.marca) return telaInteira(this.falha ? estadoDaFalha(this.falha, this.recarregar) : estadoTela('carregando'));
    const { peca } = pecaAberta(this.pecas, escolha());
    // Entrada direta numa peça (link): a volta à lista também a deixa à vista.
    if (peca && celular()) vendoItem('estudio', peca.id);
    const estreita = celular();
    const pagina = this.paginaAberta();
    // A mesma moldura e o mesmo `centro` nas duas larguras: girar não recria o que está aberto, nem o termo da busca do
    // imóvel, que só existe dentro do campo (#505). No celular, o lado que não aparece fica vazio.
    return moldura(
      {
        menu: '/estudio',
        forma: 'lista-foco',
        destaque: this.faixas(),
        lista: estreita && pagina ? nothing : this.lista(estreita || this.nova ? null : (peca?.id ?? null)),
        centro: estreita && !pagina ? nothing : html`<urbi-stack>${this.foco()}</urbi-stack>`,
        soNoCelular: pagina ? 'centro' : 'lista',
        rotulos: { lista: 'Peças', centro: 'Peça' },
        painel: pagina ? 'centro' : 'esquerda',
      },
      this.atualizar,
    );
  }
}

/** Dona de UMA instância: nasce com a parte (ou segue da visita anterior), morre quando a parte sai do DOM. */
class DiretivaEstudio extends AsyncDirective {
  private instancia: Estudio | null = null;
  private atualizar: () => void = () => {};
  private chave: () => string | undefined = () => undefined;

  render(atualizar: () => void, chave?: () => string) {
    this.atualizar = atualizar;
    if (chave) this.chave = chave;
    if (!this.instancia) {
      const anterior = Estudio.daVisitaAnterior(chave?.());
      this.instancia = anterior ?? new Estudio(atualizar, this.chave);
      this.instancia.dona = this;
      if (anterior) anterior.continuar();
      else this.instancia.nascer();
    }
    this.instancia.atualizar = atualizar;
    return this.instancia.desenhar();
  }

  protected disconnected() {
    if (this.instancia?.dona === this) this.instancia.morrer();
    this.instancia = null;
  }

  /** De volta ao DOM (o app saiu e voltou sem redesenhar): é uma instância nova, do zero. */
  protected reconnected() {
    this.instancia = new Estudio(this.atualizar, this.chave);
    this.instancia.dona = this;
    this.instancia.nascer();
    this.setValue(this.instancia.desenhar());
  }
}

const estudio = directive(DiretivaEstudio);

/** O cabeçalho (cabecalho.ts): o da lista, ou, no celular, o da peça e o da Nova peça, que são páginas. */
export const cabecalhoEstudio = (): Cabecalho => {
  const viva = naTela?.vivo ? naTela : null;
  return viva?.cabecalho() ?? { titulo: 'Estúdio' };
};

/**
 * A tela do Estúdio. `chave` lê a chave vigente do app (`sub|conta|visita`). O `html` em volta dá à
 * diretiva uma parte própria, que o `keyed` do app troca inteira na chave nova (e a instância nova nasce).
 */
export function renderEstudio(atualizar: () => void, chave?: () => string) {
  return html`${estudio(atualizar, chave)}`;
}

/**
 * A linha de conferências da peça (#326, P08b), no cartão Publicação, acima da ação principal: o CRECI (só lembrete,
 * D-93: nunca trava), a autorização de venda vigente do imóvel, a arte e os limites da legenda, como
 * `GET /estudio/pecas/:id` os confere (`checagem`). Tudo certo: uma frase só com o que foi conferido; senão, o que
 * falta, uma frase por linha. Falha: nada.
 */
@customElement('pc-peca-conferencias')
export class PcPecaConferencias extends LitElement {
  @property({ attribute: false }) pecaId = 0;
  /** O imóvel da peça, para o atalho da autorização. */
  @property({ attribute: false }) imovelId: number | null = null;
  /** A autorização de venda não se aplica (`checarPeca`): peça sem imóvel, ou de imóvel vendido. */
  @property({ attribute: false }) semAutorizacao = false;
  /** Muda quando a peça muda: a conferência relê, e a da versão anterior sai da tela. */
  @property({ attribute: false }) versao: string | null = null;
  /** Muda a cada carga da tela: a conferência relê (a autorização do imóvel muda sem a peça mudar). */
  @property({ attribute: false }) releitura = 0;
  @state() private checagem: Checagem | null = null;
  private readonly vida = gesto();
  private lida: string | null = null;
  /** Conta as leituras: só a última vale. */
  private leituras = 0;

  private chave = () => `${this.pecaId}:${this.versao ?? ''}:${this.releitura}`;

  protected willUpdate(mudou: Map<PropertyKey, unknown>) {
    if (mudou.has('pecaId') || mudou.has('versao')) this.checagem = null;
  }

  protected updated() {
    const chave = this.chave();
    if (!this.pecaId || chave === this.lida) return;
    this.lida = chave;
    void this.ler(chave);
  }

  /** Lê a conferência da peça de agora; a resposta que chega depois de trocar de peça ou de uma leitura mais nova não vale. */
  private async ler(chave: string) {
    const minha = ++this.leituras;
    const vale = () => minha === this.leituras && chave === this.chave();
    try {
      const r = await this.vida.esperar(chamarApi(`/estudio/pecas/${this.pecaId}`));
      if (!vale()) return;
      const c = r?.checagem;
      this.informar(c && Array.isArray(c.pendencias) && Array.isArray(c.avisos) ? { pendencias: c.pendencias, avisos: c.avisos } : null);
    } catch {
      // Sem a conferência, a linha não aparece: aprovar e publicar continuam conferindo no servidor.
      if (this.vida.vivo() && vale()) this.informar(null);
    }
  }

  /** Guarda o resultado e o conta à tela, que desabilita o Aprovar com pendência. */
  private informar(checagem: Checagem | null) {
    this.checagem = checagem;
    this.dispatchEvent(new CustomEvent('pc-conferencias', { detail: { pecaId: this.pecaId, checagem } }));
  }

  render() {
    const c = this.checagem;
    if (!c) return nothing;
    if (!c.pendencias.length && !c.avisos.length) {
      return html`<urbi-linha alinhar="centro"><urbi-icone classe="fa-solid fa-circle-check"></urbi-icone><urbi-prosa papel="secundario">${this.semAutorizacao ? 'CRECI conferido' : 'CRECI e autorização de venda conferidos'}</urbi-prosa></urbi-linha>`;
    }
    return html`<urbi-stack>
      ${c.pendencias.map(
        (t) => html`<urbi-linha alinhar="centro" quebrar><urbi-icone classe="fa-solid fa-triangle-exclamation"></urbi-icone><urbi-prosa papel="alerta">${t}</urbi-prosa>
          ${this.imovelId && t.includes('autorização de venda') ? html`<urbi-botao variante="texto" pequeno href=${urbiVerso.href(`/imoveis/${this.imovelId}`)}>Abrir o imóvel</urbi-botao>` : nothing}</urbi-linha>`,
      )}
      ${c.avisos.map(
        (t) => html`<urbi-banner variante="info">${t}
          ${t === AVISO_CRECI ? html`<urbi-botao slot="acao" pequeno variante="secundario" href=${urbiVerso.href('/ajustes/conta')}>Seu perfil</urbi-botao>` : nothing}</urbi-banner>`,
      )}
    </urbi-stack>`;
  }
}
