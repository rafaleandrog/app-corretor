import { LitElement, html, nothing } from 'lit';
import { customElement } from 'lit/decorators.js';
import { live } from 'lit/directives/live.js';
import type { UrbiVersoAPI } from '@urbiverso/sdk';
import {
  caracteristicasDasFotos,
  juntarCaracteristicas,
  listaDeCaracteristicas,
  obrigatoriosVazios,
  numeroEmTexto,
  rascunhoSemTipo,
  reaisEmTexto,
} from '../../comum/imoveis';
import { haQuanto } from '../../comum/conversas';
import { reaisParaCentavos } from '../../comum/crm';
import {
  chamarApi,
  ContaTrocada,
  data,
  enviar,
  filtrosDaUrl,
  filtrosNaUrl,
  gesto,
  mensagemDeErro,
  opcoes,
  reais,
  ROTULO_AMBIENTE,
  ROTULO_TIPO_IMOVEL,
  subirArquivo,
  type Gesto,
} from '../apoio.js';
import { cartaoImovel, fecharMenu, type PreviaImovel } from '../visual.js';
import { irParaComQuery } from '../criar.js';
import { estadoDaFalha, estadoTela } from '../estados.js';
import { informarFrase, soltarFrase, type Cabecalho } from '../cabecalho.js';
import { moldura } from '../moldura.js';
import { autorizacaoAberta, marcarAssinada, registrarAutorizacao, SITUACAO_AUTORIZACAO } from './autorizacao-venda.js';
import { buscaDoSeletor, seletorProprietario } from './proprietario.js';
import { lerEstadoPagina, type EstadoPagina } from './ficha-imovel.js';

declare const urbiVerso: UrbiVersoAPI;

type Linha = Record<string, any>;

// Novo imóvel (R5-18; roteiro da rodada 5 § 4.3, plano § 5.4), em `/imoveis/novo`, na forma `principal-lateral`:
//
//   principal   Tem o anúncio pronto? (só com a IA) · 1 · Fotos · 2 · O imóvel · 3 · Preço e quem vê · Reservado
//   lateral     Para publicar · N de 4 (com Publicar e Salvar rascunho) · Como fica na sua Página
//
// No celular é uma coluna só, na mesma ordem. Sem CSS próprio.
//
// O imóvel nasce como rascunho na primeira coisa que precisa de id (a primeira foto, a autorização ou Salvar).
// A rota de criação pede tipo e cidade: sem eles ainda, nasce como rascunho vazio. `?item=<id>` retoma o
// rascunho; um `?item=` que não é número responde "não encontrado". As rotas são as de sempre (`/imoveis`, `/imoveis/:id/midias…`, `/autorizacoes`), que validam e
// escopam pela conta: o imóvel de outra conta responde "não encontrado". Nada aqui pede CRECI (D-93) e a
// autorização é opcional para o rascunho. O link de um anúncio (N4) vai só a `POST /imoveis/ia`: o navegador
// nunca busca o site, e a resposta só preenche campos, sem gravar.

/** Campos dos cartões 2, 3 e Reservado; dinheiro em reais, como as rotas recebem. */
interface Formulario {
  tipo: string;
  finalidade: string;
  /** Rua, quadra e número (`endereco.logradouro`); número, complemento e CEP gravados ficam como estão. */
  endereco: string;
  /** Contato com papel proprietário; vai só no PATCH (a criação não o recebe). */
  proprietario_id: string;
  /** Código do corretor: só na criação (vazio, o app numera `IM-0001`…). */
  codigo: string;
  titulo: string;
  descricao: string;
  bairro: string;
  cidade: string;
  uf: string;
  quartos: number | null;
  suites: number | null;
  banheiros: number | null;
  vagas: number | null;
  /** Área e dinheiro em texto, no formato brasileiro ("120,5", "1.450.000"): o backend lê (#185). */
  area_util_m2: string;
  preco: string;
  condominio: string;
  caracteristicas: string;
}

interface Ficha {
  imovel: Linha;
  qualidade: { nota: number; faltas: string[] };
  autorizacao_vigente: boolean;
  fotos_publicas: number;
  midias: Linha[];
  autorizacoes: Linha[];
}

const VAZIO: Formulario = {
  tipo: '',
  finalidade: 'venda',
  endereco: '',
  proprietario_id: '',
  codigo: '',
  titulo: '',
  descricao: '',
  bairro: '',
  cidade: '',
  uf: '',
  quartos: null,
  suites: null,
  banheiros: null,
  vagas: null,
  area_util_m2: '',
  preco: '',
  condominio: '',
  caracteristicas: '',
};

const doImovel = (im: Linha): Formulario => {
  const n = (v: unknown) => (v === null || v === undefined || v === '' ? null : Number(v));
  return {
    // O rascunho que nasceu pelas fotos guarda o "outro" de reserva: o cartão 2 pede o tipo de verdade.
    tipo: rascunhoSemTipo(im) ? '' : (im.tipo ?? ''),
    finalidade: im.finalidade ?? 'venda',
    endereco: typeof im.endereco === 'string' ? im.endereco : (im.endereco?.logradouro ?? ''),
    proprietario_id: im.proprietario_id ? String(im.proprietario_id) : '',
    codigo: im.codigo ?? '',
    titulo: im.titulo ?? '',
    descricao: im.descricao ?? '',
    bairro: im.bairro ?? '',
    cidade: im.cidade ?? '',
    uf: im.uf ?? '',
    quartos: n(im.quartos),
    suites: n(im.suites),
    banheiros: n(im.banheiros),
    vagas: n(im.vagas),
    area_util_m2: numeroEmTexto(im.area_util_m2),
    preco: reaisEmTexto(im.preco_c),
    condominio: reaisEmTexto(im.condominio_c),
    caracteristicas: im.caracteristicas ?? '',
  };
};

/** Tipo de um arquivo pelo MIME, ou pela extensão quando o navegador manda o `type` vazio. */
function tipoDoArquivo(f: File): 'foto' | 'video' | 'documento' {
  const mime = f.type || (/\.(jpe?g|png|webp)$/i.test(f.name) ? 'image/' : /\.mp4$/i.test(f.name) ? 'video/' : '');
  return mime.startsWith('image/') ? 'foto' : mime.startsWith('video/') ? 'video' : 'documento';
}

/** Falha do Salvar ou do Publicar com título próprio: diz o que já valeu ou o que falta conferir. */
class AvisoDoSalvar extends Error {
  constructor(readonly titulo: string, readonly texto: string) {
    super(texto);
  }
}

/**
 * O estado do Novo imóvel, compartilhado pelas duas colunas (cada uma é um elemento da moldura). Quem
 * muda chama `mudou()`, e as duas se redesenham.
 *
 * O estado é da conta em que a tela nasceu (`vida`, um gesto de apoio.ts): a troca de conta recria a tela
 * e um estado novo; toda continuação deste passa por `esperar`. Trocada a conta em qualquer await, ou
 * confirmado o "Sair sem salvar", o que vinha depois (novo envio, aviso, alerta, URL, ida à ficha) não
 * acontece: termina em silêncio.
 */
class NovoImovel extends EventTarget {
  private readonly conta = gesto();
  /** O corretor confirmou "Sair sem salvar": nada mais é gravado nem avisado. */
  private largado = false;
  /** O gesto da conta que também acaba em `largado`. */
  private readonly vida: Gesto = {
    vivo: () => this.conta.vivo() && !this.largado,
    esperar: async (passo) => {
      const r = await this.conta.esperar(passo);
      if (this.largado) throw new ContaTrocada();
      return r;
    },
    encerrado: (e) => this.conta.encerrado(e) || this.largado,
  };
  /** Há fotos escolhidas que ainda não foram: "Sair sem salvar" as deixa para trás. */
  private enviandoFotos = false;
  /** A pergunta "Sair sem salvar?" está aberta. */
  private perguntandoSaida = false;
  id: number | null = null;
  ficha: Ficha | null = null;
  form: Formulario = { ...VAZIO };
  /** Há campos do formulário ainda não salvos. */
  sujo = false;
  /** Campos que o corretor mexeu nesta visita: a IA não os preenche mais. */
  editados = new Set<string>();
  /**
   * O corretor tentou avançar com obrigatórios vazios: só a partir daí, ou depois de mexer no campo, o
   * "Obrigatório" aparece (#182, item 4). A tela não abre em vermelho.
   */
  tentouAvancar = false;
  /** Campos que vieram de "Ditar o resto" nesta visita ("preenchido pela IA"): o link não os troca. */
  ditados = new Set<string>();
  /** Campos que vieram do link nesta visita: outra leitura de link pode trocá-los. */
  doLink = new Set<string>();
  ditando = false;
  /**
   * Alguma foto foi lida pela IA nesta visita à tela. Só aí as características das fotos entram no
   * formulário: ao retomar um rascunho, o que o corretor apagou antes não volta sozinho.
   */
  leuFotosAgora = false;
  /** Características lidas das fotos que entraram no formulário no meio do gesto em curso: ainda não apareceram na tela. */
  private sugestaoPorVer = false;
  ia = { fotos: false, conteudo: false };
  ocupado: string | null = null;
  falha: unknown = null;
  carregando = false;
  /** A ordem das fotos veio da IA (`ordem-sugerida`) nesta visita: a primeira é a "capa sugerida". */
  capaSugerida = false;
  /** Quem vê (cartão 3): Todos (na Página) ou Só você (fora dela). */
  onde: 'publico' | 'so_voce' = 'publico';
  /** A sondagem da IA já respondeu: antes dela não há cartão do link nem aviso de IA fora. */
  iaLida = false;
  /** O endereço colado; vai só para `POST /imoveis/ia`. */
  link = '';
  lendoLink = false;
  erroLink = '';
  avisosLink: string[] = [];
  /** A busca do campo de proprietário (bloco Reservado) e o nome de quem foi escolhido nela. */
  readonly buscarProprietario = buscaDoSeletor(this.vida);
  nomeEscolhido = '';
  /** Contatos com papel proprietário (a primeira página): só diz se há algum e se a leitura falhou. */
  contatos: Linha[] = [];
  leituraContatos: 'lendo' | 'lida' | 'falhou' = 'lendo';
  /** Situação da Página, lida só para um imóvel já marcado para ela. */
  pagina: EstadoPagina = 'lendo';
  /** Quando o rascunho foi gravado pela última vez (nesta visita, ou o que a ficha diz). */
  salvoEm: string | null = null;
  /** Rascunho aberto pelo `?item=` e ainda não lido: a primeira leitura que der certo acerta "Quem vê". */
  private retomando = false;
  /** Fotos já gravadas nesta visita: o seletor reemite a lista inteira quando se tira uma dela. */
  private readonly enviadas = new WeakSet<File>();
  /**
   * A tela saiu da página. O salvamento que já corria termina (e avisa), mas não navega nem mexe no
   * endereço; a resposta da IA (link ou ditado) que chega depois é descartada, sem aviso.
   */
  fechado = false;

  /** "Só você" num imóvel que está na Página: Salvar rascunho ainda precisa tirá-lo de lá. */
  private get sairDaPagina(): boolean {
    return this.onde !== 'publico' && !!this.ficha?.imovel.publicado_pagina;
  }

  /** Ainda é rascunho (o imóvel sem ficha acabou de nascer, ou ainda vai nascer, como um). */
  get rascunho(): boolean {
    return (this.ficha?.imovel.situacao ?? 'rascunho') === 'rascunho';
  }

  /** Há algo que Salvar rascunho gravaria. */
  get porSalvar(): boolean {
    return this.sujo || this.sairDaPagina;
  }

  /** "Sair sem salvar" foi confirmado: o Voltar não pergunta de novo. */
  get saiu(): boolean {
    return this.largado;
  }

  mudou() {
    if (this === atual && this.vida.vivo()) canal.dispatchEvent(new Event('mudou'));
  }

  /** Espera `passo` só enquanto a conta é a deste estado e o corretor não saiu sem salvar; senão lança `ContaTrocada`. */
  private esperar<T>(passo: T | PromiseLike<T>): Promise<T> {
    return this.vida.esperar(passo);
  }

  /** Roda um gesto que não passa por `tentar`: conta trocada (ou saída sem salvar) no meio termina em silêncio. */
  private async semAvisoDeOutraConta(fn: () => Promise<unknown>) {
    // A conta já mudou (o estado é de antes): o gesto nem começa, nenhum diálogo abre.
    if (!this.vida.vivo()) return;
    try {
      await fn();
    } catch (e) {
      if (!this.vida.encerrado(e)) throw e;
    }
  }

  /** Entrada na tela: lê `?item=`; um rascunho é lido do servidor. */
  abrir() {
    return this.semAvisoDeOutraConta(() => this.abrirNaConta());
  }

  private async abrirNaConta() {
    const q = filtrosDaUrl();
    const bruto = q.get('item');
    const item = bruto === null ? null : Number(bruto);
    if (item !== null && !(/^\d+$/.test(bruto!) && Number.isSafeInteger(item) && item > 0)) {
      this.falha = { status: 404 }; // o mesmo "não encontrado" de um número que não existe
      this.mudou();
      return;
    }
    void chamarApi('/imoveis/ia').then(
      (r) => void ((this.ia = r), (this.iaLida = true), this.mudou()), // conta trocada em voo: `ContaTrocada` (guarda do envio)
      (e) => void (this.vida.vivo() && !this.vida.encerrado(e) && ((this.iaLida = true), this.mudou())),
    );
    void chamarApi('/contatos?papel=proprietario').then(
      (r) => void ((this.contatos = r?.dados ?? []), (this.leituraContatos = 'lida'), this.mudou()),
      (e) => void (this.vida.vivo() && !this.vida.encerrado(e) && ((this.leituraContatos = 'falhou'), this.mudou())), // o campo segue buscando no servidor
    );
    if (!item) {
      this.mudou();
      return;
    }
    this.id = item;
    this.retomando = true;
    this.carregando = true;
    this.mudou();
    await this.reler();
  }

  /** O que a primeira leitura do rascunho retomado acerta, uma vez só (inclusive pelo [Tentar de novo]). */
  private retomar() {
    if (!this.retomando) return;
    this.retomando = false;
    const im = this.ficha!.imovel;
    this.onde = im.publicado_pagina ? 'publico' : 'so_voce';
    this.salvoEm ??= im.atualizado_em ?? im.criado_em ?? null;
    if (im.publicado_pagina) void lerEstadoPagina(this.vida).then((p) => void ((this.pagina = p), this.mudou()));
  }

  /** Relê a ficha (o [Tentar de novo] e o fim dos gestos); conta trocada no meio: em silêncio. */
  recarregar() {
    return this.semAvisoDeOutraConta(() => this.reler());
  }

  /**
   * Relê a ficha; os dados do formulário só são trocados quando não há edição por salvar (com ela, só o
   * proprietário não mexido acompanha a ficha: Registrar autorização o grava no imóvel). Dentro de uma
   * cadeia: com a conta trocada, lança `ContaTrocada` e o resto da cadeia não roda.
   */
  private async reler() {
    if (!this.id) return;
    // Nova tentativa ainda sem ficha: carregando, e não o formulário vazio no lugar do erro.
    if (this.falha && !this.ficha) this.carregando = true;
    this.falha = null;
    if (this.carregando) this.mudou();
    try {
      this.ficha = await this.esperar(chamarApi(`/imoveis/${this.id}`));
      this.retomar();
      const lido = doImovel(this.ficha!.imovel);
      if (!this.sujo) this.form = lido;
      else if (!this.editados.has('proprietario_id')) this.form = { ...this.form, proprietario_id: lido.proprietario_id };
      if (this.leuFotosAgora) this.sugerirDasFotos();
    } catch (e) {
      if (this.vida.encerrado(e)) throw e;
      this.falha = e;
    }
    this.carregando = false;
    this.mudou();
  }

  fotos(): Linha[] {
    return (this.ficha?.midias ?? []).filter((m) => m.tipo === 'foto');
  }

  /** O que a leitura das fotos sugere para as características (só ambientes que viram característica). */
  sugeridasPelasFotos(): string[] {
    return caracteristicasDasFotos(this.fotos().map((m) => m.ia_ambiente));
  }

  /** A IA preenche as características com o que as fotos mostram, enquanto o corretor não mexer no campo. */
  private sugerirDasFotos() {
    if (this.editados.has('caracteristicas')) return;
    const sugeridas = this.sugeridasPelasFotos();
    // Sugestão que o servidor cortaria (lista cheia) não entra: voltaria a cada releitura, e o "Confira" não acabaria.
    const cabem = listaDeCaracteristicas(juntarCaracteristicas(this.form.caracteristicas, sugeridas));
    const juntas = juntarCaracteristicas(this.form.caracteristicas, sugeridas.filter((s) => cabem.includes(s)));
    if (juntas !== this.form.caracteristicas) {
      this.form = { ...this.form, caracteristicas: juntas };
      this.sujo = true;
      this.sugestaoPorVer = !!this.ocupado;
    }
  }

  /** O campo mostra "preenchido pela IA": veio do ditado, do link ou das fotos, e o corretor não mexeu. */
  preenchidoPelaIa(campo: keyof Formulario): boolean {
    if ((this.ditados.has(campo) || this.doLink.has(campo)) && !this.editados.has(campo)) return true;
    if (campo !== 'caracteristicas' || this.editados.has(campo)) return false;
    const atuais = this.form.caracteristicas.toLowerCase();
    const sugeridas = this.sugeridasPelasFotos();
    return sugeridas.length > 0 && sugeridas.every((s) => atuais.includes(s.toLowerCase()));
  }

  editar(campo: keyof Formulario, valor: unknown) {
    this.form = { ...this.form, [campo]: valor } as Formulario;
    this.editados.add(campo);
    this.ditados.delete(campo);
    this.doLink.delete(campo);
    this.sujo = true;
    this.mudou();
  }

  /** O "Obrigatório" do campo aparece só depois de mexer nele ou de tentar avançar (#182, item 4). */
  mostrarErro(campo: keyof Formulario): boolean {
    return (this.tentouAvancar || this.editados.has(campo)) && !String(this.form[campo] ?? '').trim();
  }

  /**
   * Pede campos à IA e só devolve a resposta quando ela pode entrar no formulário: com um salvamento ou envio em
   * curso, espera ele acabar (o que veio da IA só vai ao servidor num gesto feito depois de o corretor ver o
   * valor). `null`: a tela saiu, e a resposta é descartada.
   */
  private async camposDaIa(corpo: { texto: string } | { url: string }): Promise<Linha | null> {
    const r = await this.esperar(enviar('POST', '/imoveis/ia', corpo));
    while (this.ocupado && !this.fechado) await this.esperar(new Promise((ok) => setTimeout(ok, 100)));
    return this.fechado ? null : (r ?? {});
  }

  /**
   * "Ditar o resto" (cartão 2): o texto do microfone (ou digitado) vai à IA, que devolve os campos que
   * ouviu; entram só os que o corretor ainda não mexeu, marcados como "preenchido pela IA".
   */
  ditar(texto: string) {
    return this.semAvisoDeOutraConta(async () => {
      if (!texto.trim() || this.ditando) return;
      this.ditando = true;
      this.mudou();
      try {
        const r = await this.camposDaIa({ texto });
        if (!r) return;
        const campos = (r.campos ?? {}) as Record<string, string | number>;
        let n = 0;
        const novo = { ...this.form } as unknown as Record<string, unknown>;
        for (const [c, v] of Object.entries(campos)) {
          if (!(c in novo) || this.editados.has(c)) continue;
          novo[c] = c === 'caracteristicas' ? juntarCaracteristicas(String(novo[c] ?? ''), String(v).split(', ')) : v;
          this.ditados.add(c);
          this.doLink.delete(c);
          n++;
        }
        this.form = novo as unknown as Formulario;
        if (n) this.sujo = true;
        urbiVerso.notificar(n ? `A IA preencheu ${n} campo(s). Confira.` : 'A IA não achou dados do imóvel nessa fala.', n ? 'sucesso' : 'info');
      } catch (e) {
        if (this.vida.encerrado(e)) throw e;
        if (this.fechado) return;
        await urbiVerso.alertar({ titulo: 'Não foi possível ditar agora', mensagem: mensagemDeErro(e), tipo: 'erro' });
      } finally {
        this.ditando = false;
        this.mudou();
      }
    });
  }

  /**
   * "Preencher" pelo link do anúncio (N4): a rota lê a página e devolve campos; nada é gravado. Entram só os
   * campos que o corretor não mexeu e que ainda estão vazios (as características se somam), valendo o que está
   * na tela quando a resposta entra (`camposDaIa`).
   */
  preencherPeloLink() {
    return this.semAvisoDeOutraConta(async () => {
      const url = this.link.trim();
      if (!url || this.lendoLink) return;
      this.lendoLink = true;
      this.erroLink = '';
      this.avisosLink = [];
      this.mudou();
      try {
        const r = await this.camposDaIa({ url });
        if (!r) return;
        const novo = { ...this.form } as unknown as Record<string, unknown>;
        let n = 0;
        for (const [c, v] of Object.entries((r.campos ?? {}) as Record<string, string | number>)) {
          if (!(c in novo) || this.editados.has(c)) continue;
          const atual = novo[c];
          if (c === 'caracteristicas') {
            const juntas = juntarCaracteristicas(String(atual ?? ''), String(v).split(', '));
            if (juntas === atual) continue;
            novo[c] = juntas;
          } else {
            // Valor que já estava (rascunho retomado) ou que foi ditado é do corretor; o de outro link pode mudar.
            if (atual !== '' && atual !== null && !this.doLink.has(c)) continue;
            novo[c] = v;
          }
          this.doLink.add(c);
          n++;
        }
        this.form = novo as unknown as Formulario;
        if (n) this.sujo = true;
        this.avisosLink = (r.avisos ?? []) as string[];
        urbiVerso.notificar(
          n ? `A IA leu ${r.origem?.host ?? 'o anúncio'} e preencheu ${n} campo(s). Confira.` : 'A IA não achou nada novo para preencher com este link.',
          n ? 'sucesso' : 'info',
        );
      } catch (e) {
        if (this.vida.encerrado(e)) throw e;
        if (this.fechado) return;
        // A rota usa o mesmo código para a IA fora e para uma consulta que falhou: a sonda diz qual foi. Fora, o
        // cartão some e a faixa do topo aparece; senão, a frase fica no cartão, para tentar de novo.
        if ((e as { codigo?: string }).codigo === 'IA_INDISPONIVEL') {
          const sonda = await this.esperar(chamarApi('/imoveis/ia').catch(() => null));
          if (sonda) this.ia = sonda;
        }
        if (this.ia.conteudo) this.erroLink = mensagemDeErro(e);
      } finally {
        this.lendoLink = false;
        this.mudou();
      }
    });
  }

  /** O Voltar do cabeçalho com algo por salvar: pergunta (uma vez só) antes de largar. */
  sairSemSalvar() {
    return this.semAvisoDeOutraConta(async () => {
      if (this.perguntandoSaida) return;
      this.perguntandoSaida = true;
      try {
        const sim = await this.esperar(urbiVerso.confirmar({
          titulo: 'Sair sem salvar?',
          mensagem: `O que você mudou e ainda não salvou se perde. Para guardar, fique e use Salvar rascunho.${
            this.enviandoFotos ? ' As fotos que faltam enviar não vão: para mandar todas, fique até o envio terminar.' : ''}`,
          rotuloConfirmar: 'Sair sem salvar',
          perigo: true,
        }));
        if (!sim || this.fechado) return;
        this.largado = true;
        urbiVerso.navegarSub('/imoveis');
      } finally {
        this.perguntandoSaida = false;
      }
    });
  }

  /** Vai para a ficha, se o corretor segue nesta tela e não está respondendo se quer sair dela. */
  private irParaFicha() {
    if (!this.fechado && !this.perguntandoSaida) irParaComQuery(`/imoveis?item=${this.id}`);
  }

  /** `?item=` no endereço, sem empilhar histórico: recarregar a página volta ao mesmo rascunho. */
  private naUrl() {
    if (this.fechado) return; // o endereço já é de outra tela
    filtrosNaUrl(filtrosDaUrl(), { item: this.id });
  }

  /** O corpo do PATCH/POST: os campos do formulário, como as rotas recebem. */
  private corpo(): Record<string, unknown> {
    const { codigo, tipo, endereco, proprietario_id, ...f } = this.form;
    // O código só vai na criação; depois, é o do imóvel e não muda por aqui. Tipo vazio (rascunho que
    // nasceu pelas fotos) não vai: a rota recusaria, e o cartão 2 o pede antes de seguir. Endereço e
    // proprietário só vão quando o corretor os mexeu: o gravado (número, CEP) não se apaga sozinho.
    const gravado = this.ficha?.imovel.endereco;
    return {
      ...f,
      ...(tipo ? { tipo } : {}),
      uf: f.uf.trim().toUpperCase(),
      ...(this.editados.has('endereco') ? { endereco: { ...(typeof gravado === 'object' ? gravado : {}), logradouro: endereco } } : {}),
      ...(this.id && this.editados.has('proprietario_id') ? { proprietario_id: proprietario_id ? Number(proprietario_id) : null } : {}),
      ...(this.id || !codigo.trim() ? {} : { codigo }),
    };
  }

  /** Faltam os obrigatórios (tipo e cidade), sem os quais o imóvel não publica nem recebe autorização. */
  faltamObrigatorios(): string[] {
    return obrigatoriosVazios(this.form as unknown as Record<string, unknown>);
  }

  /**
   * O imóvel existe como rascunho (cria na primeira vez que precisa). Sem tipo e cidade ainda (o cadastro
   * começa pelas fotos), nasce com `rascunho: true` e os dois vêm depois, no cartão 2. O que já está no
   * formulário vai junto (menos o proprietário, que só vai no PATCH).
   */
  async garantirRascunho(): Promise<number> {
    if (this.id) return this.id;
    // O que se digitar com o POST em voo continua pendente: só o que foi enviado conta como salvo.
    const enviado = this.form;
    const corpo = this.faltamObrigatorios().length ? { ...this.corpo(), rascunho: true } : this.corpo();
    const criado = await this.esperar(enviar('POST', '/imoveis', corpo));
    this.id = criado.id;
    this.salvoEm = new Date().toISOString();
    // O proprietário escolhido antes de existir o rascunho ainda precisa do PATCH: continua pendente.
    if (this.form === enviado && !this.form.proprietario_id) this.sujo = false;
    this.naUrl();
    await this.reler();
    return this.id!;
  }

  /** Salva os campos do formulário, se houver edição pendente. */
  async salvarDados() {
    if (!this.id) {
      if (this.sujo) await this.garantirRascunho();
      return;
    }
    if (!this.sujo) return;
    // Lida das fotos nesta mesma cadeia: o corretor confere antes de ir para o anúncio.
    if (this.sugestaoPorVer) throw new AvisoDoSalvar('Confira as características', 'A IA leu as fotos e preencheu características que você ainda não tinha visto. Elas estão no campo Características, sem salvar: confira e toque de novo no botão.');
    const enviado = this.form;
    await this.esperar(enviar('PATCH', `/imoveis/${this.id}`, this.corpo()));
    this.salvoEm = new Date().toISOString();
    if (this.form === enviado) this.sujo = false;
    await this.reler();
  }

  /**
   * Salva tudo o que está pendente e garante o rascunho, e só volta com `sujo` falso: o que se digitou com
   * um salvamento em voo vai numa nova rodada; o que a releitura sugeriu para, para ser conferido. Poucas rodadas: quem não para
   * de digitar recebe o aviso em vez de um laço sem fim. Conta trocada no meio: `ContaTrocada` segue.
   */
  async salvarTudo() {
    for (let rodada = 0; rodada < 3; rodada++) {
      await this.salvarDados();
      await this.garantirRascunho();
      if (!this.sujo) return;
    }
    throw new Error('Você continuou editando enquanto salvava. Tente de novo.');
  }

  /**
   * Executa com o aviso de ocupado; falha vira alerta e devolve `false`. Conta trocada ou saída sem salvar no
   * meio (ou com a última requisição em voo) também devolve `false`, sem alerta: quem chamou não avisa nem navega.
   */
  async tentar(rotulo: string, titulo: string, fn: () => Promise<unknown>): Promise<boolean> {
    if (this.ocupado || !this.vida.vivo()) return false;
    this.ocupado = rotulo;
    this.sugestaoPorVer = false;
    this.mudou();
    try {
      await this.esperar(fn());
      return true;
    } catch (e) {
      if (this.vida.encerrado(e)) return false;
      if (e instanceof AvisoDoSalvar) await urbiVerso.alertar({ titulo: e.titulo, mensagem: e.texto, tipo: 'alerta' });
      else await urbiVerso.alertar({ titulo, mensagem: mensagemDeErro(e), tipo: 'erro' });
      return false;
    } finally {
      this.ocupado = null;
      this.mudou();
    }
  }

  /** Grava a situação ou a publicação e, na hora, põe na ficha em memória o que o servidor passou a ter. */
  private async gravarPublicacao(mudanca: { situacao?: string; publicado_pagina: boolean }) {
    await this.esperar(enviar('PATCH', `/imoveis/${this.id}`, mudanca));
    this.ficha = { ...this.ficha!, imovel: { ...this.ficha!.imovel, ...mudanca } };
    this.salvoEm = new Date().toISOString();
  }

  /** O que se digitou durante a publicação ainda vai, antes de sair. Se falhar, o aviso diz que a publicação já valeu. */
  private async salvarODigitadoNoMeio(feito: string) {
    if (!this.sujo) return;
    try {
      await this.salvarTudo();
    } catch (e) {
      if (this.vida.encerrado(e)) throw e;
      const recusa = Number((e as Linha)?.status);
      const motivo = recusa >= 400 && recusa < 500 ? ` ${mensagemDeErro(e)}` : '';
      throw new AvisoDoSalvar(`${feito}, mas falta salvar`, `O que você mudou nesse meio-tempo não foi salvo e continua na tela.${motivo} Toque em Salvar rascunho para gravar.`);
    }
  }

  /** Salva o que há e vai para a ficha do rascunho na carteira. */
  async salvarRascunho() {
    if (!this.vida.vivo()) return;
    // Sem nada ainda (nem foto nem dado), não há o que guardar.
    if (!this.id && !this.sujo) {
      urbiVerso.notificar('Envie uma foto ou preencha um dado para guardar o rascunho.', 'info');
      return;
    }
    const ok = await this.tentar('Salvando…', `Não foi possível salvar o ${this.rascunho ? 'rascunho' : 'imóvel'}`, async () => {
      await this.salvarTudo();
      // "Só você" tira da Página um imóvel que estava publicado.
      if (this.sairDaPagina) await this.gravarPublicacao({ publicado_pagina: false });
      await this.salvarODigitadoNoMeio('O imóvel saiu da sua Página');
    });
    if (!ok) return;
    urbiVerso.notificar(this.rascunho ? 'Rascunho salvo. Na ficha, "Continuar cadastro" volta a esta página.' : 'Imóvel salvo.', 'sucesso');
    this.irParaFicha();
  }

  /** Fotos: envia uma a uma, pede a leitura da IA (se ligada) e, com ela, a ordem sugerida (capa primeiro). */
  enviarFotos(arquivos: File[]) {
    return this.semAvisoDeOutraConta(() => this.enviarFotosNaConta(arquivos));
  }

  private async enviarFotosNaConta(escolhidos: File[]) {
    const arquivos = escolhidos.filter((f) => !this.enviadas.has(f));
    if (!arquivos.length || this.ocupado) return;
    const recusados: string[] = [];
    let enviadas = 0;
    this.enviandoFotos = true;
    const ok = await this.tentar('Preparando o rascunho…', 'Não foi possível criar o rascunho', () => this.garantirRascunho());
    if (!ok) {
      this.enviandoFotos = false;
      return;
    }
    this.ocupado = 'Enviando…';
    const novas: Linha[] = [];
    try {
      for (const [i, f] of arquivos.entries()) {
        this.ocupado = `Enviando ${i + 1} de ${arquivos.length}…`;
        this.mudou();
        try {
          const upload_id = await this.esperar(subirArquivo('imovel_midias', 'arquivo', f));
          novas.push(await this.esperar(enviar('POST', `/imoveis/${this.id}/midias`, { upload_id, tipo: tipoDoArquivo(f) })));
          enviadas++;
          this.enviadas.add(f);
          this.salvoEm = new Date().toISOString();
        } catch (e) {
          if (this.vida.encerrado(e)) throw e;
          recusados.push(`${f.name}: ${mensagemDeErro(e)}`);
        }
      }
      this.enviandoFotos = false;
      if (this.ia.fotos) {
        const fotos = novas.filter((n) => n.tipo === 'foto');
        let lidas = 0;
        for (const [i, m] of fotos.entries()) {
          this.ocupado = `A IA está lendo as fotos (${i + 1} de ${fotos.length})…`;
          this.mudou();
          await this.esperar(
            enviar('POST', `/imoveis/${this.id}/midias/${m.id}/analisar`, {}).then(
              () => lidas++,
              () => undefined, // a leitura é bônus
            ),
          );
        }
        if (lidas) this.leuFotosAgora = true;
        // Sem nenhuma leitura, não há base para sugerir a capa: a ordem fica como estava, sem o selo.
        if (lidas) {
          const ordenou = await this.esperar(enviar('POST', `/imoveis/${this.id}/midias/ordem-sugerida`, {}).then(() => true, () => false));
          if (ordenou) this.capaSugerida = true;
        }
      }
    } finally {
      this.ocupado = null;
      // Com a conta trocada, não relê: a exceção `ContaTrocada` segue e o gesto termina em silêncio.
      if (this.vida.vivo()) await this.reler();
    }
    if (recusados.length) await urbiVerso.alertar({ titulo: 'Alguns arquivos não foram enviados', mensagem: recusados.join('\n'), tipo: 'alerta' });
    else if (enviadas) urbiVerso.notificar(`${enviadas} foto(s) enviada(s).`, 'sucesso');
  }

  /** Põe a foto em primeiro (a capa); a ordem das demais fica como está. */
  async usarComoCapa(m: Linha) {
    const todas = this.ficha!.midias;
    const ids = [m.id, ...todas.filter((x) => x.id !== m.id).map((x) => x.id)];
    const ok = await this.tentar('Mudando a capa…', 'Não foi possível mudar a capa', () => this.esperar(enviar('PUT', `/imoveis/${this.id}/midias/ordem`, { ids })));
    if (ok) {
      this.capaSugerida = false;
      await this.recarregar();
    }
  }

  /** Move a foto uma posição (setas, como na Página: o primitivo da grade não arrasta). */
  async moverFoto(m: Linha, delta: -1 | 1) {
    const ids = this.ficha!.midias.filter((x) => x.tipo === 'foto').map((x) => x.id);
    const outras = this.ficha!.midias.filter((x) => x.tipo !== 'foto').map((x) => x.id);
    const i = ids.indexOf(m.id);
    const j = i + delta;
    if (i < 0 || j < 0 || j >= ids.length) return;
    [ids[i], ids[j]] = [ids[j], ids[i]];
    const ok = await this.tentar('Mudando a ordem…', 'Não foi possível mudar a ordem', () => this.esperar(enviar('PUT', `/imoveis/${this.id}/midias/ordem`, { ids: [...ids, ...outras] })));
    if (ok) {
      if (i === 0 || j === 0) this.capaSugerida = false;
      await this.recarregar();
    }
  }

  apagarFoto(m: Linha) {
    return this.semAvisoDeOutraConta(async () => {
      const sim = await this.esperar(urbiVerso.confirmar({ titulo: 'Apagar foto', mensagem: 'A foto é apagada de vez.', rotuloConfirmar: 'Apagar', perigo: true }));
      if (!sim) return;
      const ok = await this.tentar('Apagando…', 'Não foi possível apagar', () => enviar('PATCH', `/imoveis/${this.id}/midias/${m.id}/remover`, {}));
      if (ok) await this.reler();
    });
  }

  /**
   * A autorização e o documento pedem o imóvel criado (e, como sempre, tipo e cidade): sem rascunho ainda, ele nasce
   * aqui; faltando tipo ou cidade, a tela avisa e destaca os campos em vez de calar.
   */
  private async prepararRascunho(): Promise<boolean> {
    if (!this.vida.vivo()) return false;
    if (this.faltamObrigatorios().length) {
      this.tentouAvancar = true;
      this.mudou();
      urbiVerso.notificar('Antes, preencha tipo e cidade no cartão 2.', 'info');
      return false;
    }
    // Proprietário escolhido e ainda não salvo: salva antes, para o diálogo partir dele.
    if (this.id && this.ficha && !(this.sujo && this.editados.has('proprietario_id'))) return true;
    return this.tentar('Preparando o rascunho…', 'Não foi possível criar o rascunho', () => this.salvarTudo());
  }

  /** Autorização: o documento assinado entra como arquivo interno do imóvel. */
  async anexarDocumento(arquivo: File | null) {
    if (!arquivo || !(await this.prepararRascunho())) return;
    const ok = await this.tentar('Enviando o documento…', 'Não foi possível enviar o documento', async () => {
      const upload_id = await this.esperar(subirArquivo('imovel_midias', 'arquivo', arquivo));
      await this.esperar(enviar('POST', `/imoveis/${this.id}/midias`, { upload_id, tipo: 'documento' }));
    });
    if (ok) {
      urbiVerso.notificar('Documento anexado. Ele fica interno, fora do anúncio.', 'sucesso');
      await this.recarregar();
    }
  }

  // A autorização tem os próprios diálogos (autorizacao-venda.ts); aqui, a releitura depois só se a conta é a mesma.
  registrarAutorizacao() {
    return this.semAvisoDeOutraConta(async () => {
      if (!(await this.prepararRascunho()) || !this.ficha || this.fechado) return;
      if (await this.esperar(registrarAutorizacao(this.ficha.imovel, { gesto: this.vida }))) await this.reler();
    });
  }

  marcarAssinada(a: Linha) {
    return this.semAvisoDeOutraConta(async () => {
      if (await this.esperar(marcarAssinada(a, this.ficha!.midias, 'aqui mesmo, em "Anexar o documento assinado",', { gesto: this.vida }))) await this.reler();
    });
  }

  escolherOnde(onde: 'publico' | 'so_voce') {
    if (!this.vida.vivo()) return;
    this.onde = onde;
    this.mudou();
  }

  /** O que falta para publicar: fotos, título e descrição, bairro e preço (rascunho salva sem eles). */
  itensParaPublicar(): { rotulo: string; ok: boolean }[] {
    const f = this.form;
    return [
      { rotulo: 'Fotos', ok: this.fotos().length > 0 },
      { rotulo: 'Título e descrição', ok: !!f.titulo.trim() && !!f.descricao.trim() },
      { rotulo: 'Bairro', ok: !!f.bairro.trim() },
      { rotulo: 'Preço', ok: (reaisParaCentavos(f.preco) ?? 0) > 0 },
    ];
  }

  /**
   * "Refazer": pede de novo à IA a leitura de cada foto (`/analisar`) e preenche as características com o que elas
   * mostram (o que o corretor digitou não se perde). Sem a leitura de fotos ligada, só recombina o que já foi lido.
   */
  refazerDasFotos() {
    return this.semAvisoDeOutraConta(async () => {
      const ok = await this.tentar('A IA está lendo as fotos…', 'Não foi possível refazer a leitura', async () => {
        let lidas = 0;
        if (this.ia.fotos && this.id) {
          for (const m of this.fotos()) {
            await this.esperar(enviar('POST', `/imoveis/${this.id}/midias/${m.id}/analisar`, {}).then(() => lidas++, () => undefined)); // a leitura é bônus
          }
        }
        if (lidas) this.leuFotosAgora = true;
        this.editados.delete('caracteristicas');
        await this.reler();
        if (this.falha) throw this.falha; // sem a releitura, as novas leituras não chegaram à tela
        this.sugerirDasFotos();
      });
      if (ok) urbiVerso.notificar('Leitura das fotos refeita. Confira as características.', 'sucesso');
    });
  }

  /**
   * Publicar: ativa o imóvel e o publica na página (a rota confere a autorização vigente); "só você"
   * tira da página se estava, sem mudar a situação. Depois, a ficha na carteira.
   */
  async concluir() {
    if (!this.vida.vivo()) return;
    if (this.faltamObrigatorios().length) {
      this.tentouAvancar = true;
      this.mudou();
      urbiVerso.notificar('Preencha tipo e cidade para publicar. Para parar agora, salve o rascunho.', 'info');
      return;
    }
    const ok = await this.tentar('Concluindo…', 'Não foi possível concluir', async () => {
      await this.salvarTudo();
      // A última leitura pode ter falhado: decidir sobre a ficha nula ou velha publicaria às cegas.
      // `reler`, e não `recarregar`: com a conta trocada, `ContaTrocada` segue e a cadeia para aqui.
      if (this.falha || !this.ficha) await this.reler();
      if (this.falha || !this.ficha) throw this.falha ?? new Error('Não foi possível ler o imóvel. Tente de novo.');
      // A releitura pode ter deixado edição pendente (a sugestão das fotos): nada sai da tela sujo nem sem ser visto.
      if (this.sujo) await this.salvarTudo();
      const im = this.ficha.imovel;
      if (this.onde === 'publico') {
        await this.gravarPublicacao({ ...(['ativo', 'reservado'].includes(im.situacao) ? {} : { situacao: 'ativo' }), publicado_pagina: true });
      } else if (im.publicado_pagina) {
        await this.gravarPublicacao({ publicado_pagina: false });
      }
      await this.salvarODigitadoNoMeio(this.onde === 'publico' ? 'O imóvel foi publicado' : 'O imóvel saiu da sua Página');
    });
    if (!ok) return;
    urbiVerso.notificar(this.onde === 'publico' ? 'Imóvel ativo e marcado para a sua Página.' : 'Imóvel salvo. Só você vê.', 'sucesso');
    this.irParaFicha();
  }
}

/** Avisa as duas colunas que o estado mudou; elas leem sempre o estado `atual`. */
const canal = new EventTarget();
let atual = new NovoImovel();

/** O cabeçalho (cabecalho.ts). Com o rascunho criado, a frase passa a ser o código e quando ele foi salvo. */
export const cabecalhoNovoImovel = (): Cabecalho => ({
  titulo: 'Novo imóvel',
  subtitulo: 'Leva cerca de 3 minutos. Nada pede CRECI. Rascunho salva sem completar.',
  voltar: { texto: 'Imóveis', sub: '/imoveis' },
});

/** A tela na moldura de Imóveis. Cada entrada (o `index.ts` recria a tela a cada navegação) começa um estado novo. */
export function renderNovoImovel(atualizar: () => void) {
  return moldura(
    {
      menu: '/imoveis',
      forma: 'principal-lateral',
      lista: html`<pc-novo-imovel-passo></pc-novo-imovel-passo>`,
      centro: html`<pc-novo-imovel-lateral></pc-novo-imovel-lateral>`,
      rotulos: { lista: 'Novo imóvel', centro: 'Para publicar' },
      painel: 'esquerda',
    },
    atualizar,
  );
}

/**
 * Base das duas colunas: redesenha quando o estado muda. A principal é quem começa um estado novo (ela
 * conecta antes da lateral, por isso as duas leem o `atual` na hora de desenhar).
 */
class ColunaNovoImovel extends LitElement {
  protected get estado() {
    return atual;
  }
  private aoMudar = () => this.requestUpdate();

  connectedCallback() {
    super.connectedCallback();
    canal.addEventListener('mudou', this.aoMudar);
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    canal.removeEventListener('mudou', this.aoMudar);
  }
}

/** O imóvel como o cartão da Página o mostraria, com o que já está na tela (a capa é a primeira foto). */
function comoFica(e: NovoImovel): PreviaImovel {
  const f = e.form;
  return {
    titulo: f.titulo || null,
    tipo: f.tipo,
    bairro: f.bairro || null,
    cidade: f.cidade || null,
    preco_c: reaisParaCentavos(f.preco) || null,
    capa_url: e.fotos()[0]?.url ?? null,
    quartos: f.quartos,
    suites: f.suites,
    vagas: f.vagas,
    area_util_m2: Number(String(f.area_util_m2).replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.')) || null,
  };
}

// Principal: o link do anúncio, os três cartões numerados e o Reservado. Cada edição fica no estado e vai ao
// servidor em Salvar rascunho ou Publicar; as fotos e a autorização salvam na hora, e a primeira delas cria o
// rascunho com o que já está preenchido.
@customElement('pc-novo-imovel-passo')
export class PcNovoImovelPasso extends ColunaNovoImovel {
  private dono: NovoImovel | null = null;
  private relogio: ReturnType<typeof setInterval> | null = null;

  /**
   * O Voltar mora no cabeçalho do shell, fora desta tela: ouvido na captura, com algo por salvar ele
   * pergunta antes de sair.
   */
  private aoVoltar = (ev: Event) => {
    if (!this.estado.porSalvar || this.estado.saiu) return;
    ev.preventDefault();
    ev.stopImmediatePropagation();
    void this.estado.sairSemSalvar();
  };

  connectedCallback() {
    atual = new NovoImovel();
    this.dono = atual;
    super.connectedCallback();
    window.addEventListener('urbi:voltar', this.aoVoltar, true);
    this.relogio = setInterval(() => this.requestUpdate(), 60_000); // o "há 1 min" do cabeçalho
    void atual.abrir();
  }

  /** O código do imóvel e quando foi salvo, no cabeçalho, desde que ele existe. */
  updated() {
    const e = this.estado;
    if (!e.ficha) return soltarFrase(this);
    const salvo = [e.rascunho && 'rascunho', e.salvoEm && `salvo ${haQuanto(e.salvoEm)}`].filter(Boolean).join(' ');
    informarFrase(this, [e.ficha.imovel.codigo, e.porSalvar ? 'alterações ainda não salvas' : salvo].filter(Boolean).join(' · '));
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    window.removeEventListener('urbi:voltar', this.aoVoltar, true);
    if (this.relogio) clearInterval(this.relogio);
    if (this.dono) this.dono.fechado = true;
    soltarFrase(this);
  }

  /** O rótulo diz quando o valor veio da IA e o corretor ainda não mexeu. */
  private rotulo(campo: keyof Formulario, base: string) {
    return this.estado.preenchidoPelaIa(campo) ? `${base} · preenchido pela IA` : base;
  }

  private texto(campo: keyof Formulario, base: string, op: { placeholder?: string; obrigatorio?: boolean } = {}) {
    const e = this.estado;
    return html`<urbi-input label=${this.rotulo(campo, base)} valor=${String(e.form[campo] ?? '')} placeholder=${op.placeholder ?? ''}
      ?obrigatorio=${!!op.obrigatorio} erro=${op.obrigatorio && e.mostrarErro(campo) ? 'Obrigatório' : ''}
      @urbi:input-change=${(ev: CustomEvent) => e.editar(campo, ev.detail.valor)}></urbi-input>`;
  }

  private numero(campo: keyof Formulario, base: string) {
    const e = this.estado;
    return html`<urbi-input-numero label=${this.rotulo(campo, base)} .valor=${e.form[campo] as number | null} .min=${0} .max=${99} .step=${1}
      @urbi:input-numero-change=${(ev: CustomEvent) => e.editar(campo, ev.detail.valor)}></urbi-input-numero>`;
  }

  private selecao(campo: keyof Formulario, base: string, itens: { valor: string; rotulo: string }[], op: { obrigatorio?: boolean; placeholder?: string } = {}) {
    const e = this.estado;
    return html`<urbi-select label=${this.rotulo(campo, base)} valor=${String(e.form[campo] ?? '')} placeholder=${op.placeholder ?? ''}
      ?obrigatorio=${!!op.obrigatorio} erro=${op.obrigatorio && e.mostrarErro(campo) ? 'Obrigatório' : ''}
      .opcoes=${itens} @urbi:select-change=${(ev: CustomEvent) => e.editar(campo, ev.detail.valor)}></urbi-select>`;
  }

  /** A IA fora, numa faixa só, e apenas quando ela está fora. */
  private avisoIa() {
    const e = this.estado;
    if (!e.iaLida || (e.ia.fotos && e.ia.conteudo)) return nothing;
    const frase = !e.ia.fotos && !e.ia.conteudo
      ? 'A IA não está disponível agora: preencha os dados à mão.'
      : !e.ia.fotos
        ? 'A leitura das fotos pela IA não está disponível agora: complete os dados à mão.'
        : 'Ditar os dados e preencher pelo link pedem a IA de conteúdo, que não está disponível agora: preencha à mão.';
    return html`<urbi-banner variante="info">${frase}</urbi-banner>`;
  }

  private cartaoLink() {
    const e = this.estado;
    if (!e.ia.conteudo) return nothing;
    return html`<urbi-card titulo="Tem o anúncio pronto?" icone="fa-solid fa-link">
      <urbi-stack>
        <urbi-linha alinhar="fim">
          <urbi-input expandir label="Link do anúncio" icone="fa-solid fa-link" placeholder="Cole o link do anúncio" valor=${e.link}
            @urbi:input-change=${(ev: CustomEvent) => ((e.link = String(ev.detail.valor ?? '')), (e.erroLink = ''), e.mudou())}
            @keydown=${(ev: KeyboardEvent) => ev.key === 'Enter' && void e.preencherPeloLink()}></urbi-input>
          <urbi-botao variante="secundario" ?carregando=${e.lendoLink} ?desabilitado=${e.lendoLink || !e.link.trim()}
            @click=${() => void e.preencherPeloLink()}>Preencher</urbi-botao>
        </urbi-linha>
        ${e.lendoLink ? html`<urbi-prosa papel="secundario">A IA está lendo o anúncio…</urbi-prosa>` : nothing}
        ${e.erroLink ? html`<urbi-banner variante="erro">${e.erroLink}</urbi-banner>` : nothing}
        ${e.avisosLink.filter((a) => e.doLink.has('preco') || !a.startsWith('Confira o preço')).map((a) => html`<urbi-banner variante="info">${a}</urbi-banner>`)}
        <urbi-prosa papel="secundario">A IA lê o anúncio e preenche o que achar. Você confere tudo antes de publicar. As fotos você envia aqui.</urbi-prosa>
      </urbi-stack>
    </urbi-card>`;
  }

  /** "A IA já entendeu: …" (os ambientes lidos das fotos). */
  private entendeu() {
    const lidas = this.estado.fotos().filter((m) => m.ia_ambiente);
    return lidas.length
      ? html`<urbi-banner variante="info">A IA já entendeu: ${[...new Set(lidas.map((m) => (ROTULO_AMBIENTE[m.ia_ambiente] ?? m.ia_ambiente).toLowerCase()))].join(', ')}.</urbi-banner>`
      : nothing;
  }

  /** Uma foto: a imagem, o ambiente, o selo da capa e o menu dela. */
  private foto(m: Linha, i: number, total: number) {
    const e = this.estado;
    const item = (rotulo: string, icone: string, fazer: () => unknown, perigo = false) =>
      html`<urbi-dropdown-item icone=${icone} ?perigo=${perigo} @urbi:dropdown-select=${(ev: Event) => (fecharMenu(ev), void fazer())}>${rotulo}</urbi-dropdown-item>`;
    return html`<urbi-stack>
      <urbi-avatar nome=${m.legenda ?? `Foto ${i + 1}`} foto=${m.url ?? ''} tamanho="72"></urbi-avatar>
      <urbi-prosa papel="dica" truncar>${m.ia_ambiente ? (ROTULO_AMBIENTE[m.ia_ambiente] ?? m.ia_ambiente) : (m.legenda ?? `Foto ${i + 1}`)}</urbi-prosa>
      <urbi-linha quebrar>
        ${i === 0 ? html`<urbi-badge cor="info">${e.capaSugerida ? 'Capa sugerida' : 'Capa'}</urbi-badge>` : nothing}
        ${e.ocupado
          ? nothing
          : html`<urbi-dropdown flutuante>
              <urbi-botao slot="trigger" variante="fantasma" pequeno icone="fa-solid fa-ellipsis" ariaLabel=${`Opções da foto ${i + 1}`}></urbi-botao>
              <urbi-stack slot="menu">
                ${i > 0 ? item('Usar como capa', 'fa-solid fa-image', () => e.usarComoCapa(m)) : nothing}
                ${i > 0 ? item('Mover para antes', 'fa-solid fa-arrow-left', () => e.moverFoto(m, -1)) : nothing}
                ${i < total - 1 ? item('Mover para depois', 'fa-solid fa-arrow-right', () => e.moverFoto(m, 1)) : nothing}
                ${item('Apagar', 'fa-solid fa-trash', () => e.apagarFoto(m), true)}
              </urbi-stack>
            </urbi-dropdown>`}
      </urbi-linha>
    </urbi-stack>`;
  }

  private cartaoFotos() {
    const e = this.estado;
    const fotos = e.fotos();
    return html`<urbi-card titulo="1 · Fotos" icone="fa-solid fa-camera">
      ${fotos.length && !e.ocupado
        ? html`<urbi-dropdown slot="acoes" flutuante>
            <urbi-botao slot="trigger" variante="fantasma" pequeno icone="fa-solid fa-ellipsis" ariaLabel="Mais opções das fotos"></urbi-botao>
            <urbi-stack slot="menu">
              <urbi-dropdown-item icone="fa-solid fa-rotate" @urbi:dropdown-select=${(ev: Event) => (fecharMenu(ev), void e.refazerDasFotos())}>Refazer a leitura das fotos</urbi-dropdown-item>
            </urbi-stack>
          </urbi-dropdown>`
        : nothing}
      <urbi-stack>
        <urbi-seletor-arquivo label="Fotos do imóvel" drop multiplo variante="secundario" icone="fa-solid fa-camera"
          texto="Tirar fotos ou escolher da galeria"
          accept="image/jpeg,image/png,image/webp" dica="Fotos JPG, PNG ou WEBP, até 25 MB cada. Com 8 ou mais, o anúncio ganha pontos."
          ?desabilitado=${!!e.ocupado} @urbi:seletor-arquivo-change=${(ev: CustomEvent) => e.enviarFotos((ev.detail.arquivos as File[]) ?? [])}></urbi-seletor-arquivo>
        ${e.ocupado ? html`<urbi-prosa papel="secundario">${e.ocupado}</urbi-prosa>` : nothing}
        ${fotos.length
          ? html`<urbi-grid min="96px" sem-expandir>${fotos.map((m, i) => this.foto(m, i, fotos.length))}</urbi-grid>
              <urbi-prosa papel="secundario">${fotos.length === 1 ? '1 foto enviada.' : `${fotos.length} fotos enviadas.`} A primeira é a capa: use o menu da foto para trocar a capa, mudar a ordem ou apagar.</urbi-prosa>`
          : html`<urbi-prosa papel="dica">Sem fotos ainda. Pode seguir sem elas e voltar depois: o rascunho guarda o que já foi feito.</urbi-prosa>`}
        ${e.ia.fotos ? html`<urbi-prosa papel="dica">Envie as fotos de uma vez: a IA lê cada uma, diz o ambiente e põe a melhor de capa.</urbi-prosa>` : nothing}
        ${this.entendeu()}
      </urbi-stack>
    </urbi-card>`;
  }

  /** "Ditar o resto": o microfone (ou o texto) que a IA passa para os campos ainda não mexidos. */
  private ditar() {
    const e = this.estado;
    if (!e.ia.conteudo) return nothing;
    return html`<urbi-stack>
      <urbi-prosa papel="secao">Ditar o resto</urbi-prosa>
      <urbi-prosa papel="dica">Fale (ou escreva) o que falta: "apartamento de 3 quartos no Sudoeste, 120 metros, um milhão e quatrocentos, condomínio de 1.200". A IA preenche os campos que você ainda não mexeu.</urbi-prosa>
      <urbi-redator audio placeholder="Toque no microfone ou escreva…" chave-audio="novo-imovel-ditado" ?upload-em-andamento=${e.ditando}
        @urbi:redator-enviar=${(ev: CustomEvent) => void e.ditar(String(ev.detail.texto ?? ''))}></urbi-redator>
      ${e.ditando ? html`<urbi-prosa papel="secundario">A IA está preenchendo…</urbi-prosa>` : nothing}
    </urbi-stack>`;
  }

  private cartaoDados() {
    const e = this.estado;
    const f = e.form;
    return html`<urbi-card titulo="2 · O imóvel" icone="fa-solid fa-house">
      <urbi-stack>
        <urbi-prosa papel="secundario">${e.sugeridasPelasFotos().length
          ? 'A IA leu as fotos e preencheu o que elas mostram. Confira e complete o resto.'
          : 'Confira e complete. Só tipo e cidade são obrigatórios; o resto conta para a qualidade do anúncio.'}</urbi-prosa>
        <urbi-grid min="180px" gap="12px" sem-expandir>
          ${this.selecao('tipo', 'Tipo', opcoes(ROTULO_TIPO_IMOVEL), { obrigatorio: true, placeholder: 'Escolha' })}
          ${this.selecao('finalidade', 'Finalidade', [{ valor: 'venda', rotulo: 'Venda' }, { valor: 'venda_e_locacao', rotulo: 'Venda e locação' }])}
          ${this.texto('bairro', 'Bairro')}
          ${this.texto('cidade', 'Cidade', { obrigatorio: true })}
          ${this.texto('uf', 'UF', { placeholder: 'DF' })}
          ${this.texto('endereco', 'Endereço', { placeholder: 'Rua, quadra e número' })}
          ${this.numero('quartos', 'Quartos')}
          ${this.numero('suites', 'Suítes')}
          ${this.numero('banheiros', 'Banheiros')}
          ${this.numero('vagas', 'Vagas')}
          ${this.texto('area_util_m2', 'Área útil (m²)', { placeholder: '120,5' })}
          ${this.texto('condominio', 'Condomínio (R$)', { placeholder: '1.200' })}
          ${e.id ? nothing : this.texto('codigo', 'Seu código (opcional)', { placeholder: 'Em branco: IM-0001, IM-0002…' })}
        </urbi-grid>
        <urbi-textarea label=${this.rotulo('caracteristicas', 'Características (separe por vírgula)')} valor=${f.caracteristicas}
          placeholder="piscina, churrasqueira, armários planejados" @urbi:input-change=${(ev: CustomEvent) => e.editar('caracteristicas', ev.detail.valor)}></urbi-textarea>
        ${this.texto('titulo', 'Título', { placeholder: 'Ex.: Casa com piscina no Jardim Botânico' })}
        <urbi-textarea label=${this.rotulo('descricao', 'Descrição')} valor=${f.descricao} placeholder="Conte o que torna este imóvel especial"
          @urbi:input-change=${(ev: CustomEvent) => e.editar('descricao', ev.detail.valor)}></urbi-textarea>
        ${this.ditar()}
      </urbi-stack>
    </urbi-card>`;
  }

  /** Cartão 3: preço e quem vê. Dinheiro em texto, no formato brasileiro (#185). */
  private cartaoPreco() {
    const e = this.estado;
    const opcoesOnde = [
      { id: 'publico' as const, icone: 'fa-solid fa-globe', rotulo: 'Todos', dica: 'Depois de publicado, aparece na sua Página e pode ir nas seleções que você enviar. Pede a autorização assinada e vigente.' },
      { id: 'so_voce' as const, icone: 'fa-solid fa-lock', rotulo: 'Só você', dica: 'Fica fora da Página. Só pode ir numa seleção se estiver ativo ou reservado, com a autorização assinada e vigente.' },
    ];
    const confira = e.doLink.has('preco');
    // `live`: o botão se desliga sozinho ao ser tocado de novo, e o Lit só compara com o que ele mesmo pôs.
    return html`<urbi-card titulo="3 · Preço e quem vê" icone="fa-solid fa-tag">
      <urbi-stack>
        <urbi-grid min="220px" gap="12px" sem-expandir>
          <urbi-input label=${confira ? 'Preço (R$) · confira' : this.rotulo('preco', 'Preço (R$)')} valor=${e.form.preco} placeholder="1.450.000"
            @urbi:input-change=${(ev: CustomEvent) => e.editar('preco', ev.detail.valor)}></urbi-input>
          <urbi-stack>
            <urbi-prosa papel="secao">Quem vê</urbi-prosa>
            <urbi-linha quebrar>
              ${opcoesOnde.map(
                (o) => html`<urbi-botao-alternar icone=${o.icone} aria-label=${o.rotulo} .ligado=${live(e.onde === o.id)} ?desabilitado=${!!e.ocupado}
                  @urbi:botao-alternar-change=${() => e.escolherOnde(o.id)}>${o.rotulo}</urbi-botao-alternar>`,
              )}
            </urbi-linha>
          </urbi-stack>
        </urbi-grid>
        <urbi-prosa papel="dica">${opcoesOnde.find((o) => o.id === e.onde)!.dica} Dá para mudar depois, na ficha.</urbi-prosa>
      </urbi-stack>
    </urbi-card>`;
  }

  private cartaoReservado() {
    const e = this.estado;
    const im = e.ficha?.imovel;
    const auts = e.ficha?.autorizacoes ?? [];
    const aberta = autorizacaoAberta(auts);
    const vigente = !!e.ficha?.autorizacao_vigente;
    const documentos = (e.ficha?.midias ?? []).filter((m) => m.tipo === 'documento');
    const dono = e.form.proprietario_id ? Number(e.form.proprietario_id) : null;
    const acao = (classe: 'acao' | '') => (aberta
      ? html`<urbi-botao slot=${classe || nothing} pequeno variante="secundario" icone="fa-solid fa-signature" ?desabilitado=${!!e.ocupado} @click=${() => e.marcarAssinada(aberta)}>Marcar como assinada</urbi-botao>`
      : html`<urbi-botao slot=${classe || nothing} pequeno variante="secundario" icone="fa-solid fa-file-signature" ?desabilitado=${!!e.ocupado}
          @click=${() => e.registrarAutorizacao()}>Registrar autorização</urbi-botao>`);
    return html`<urbi-card titulo="Reservado · opcional" icone="fa-solid fa-lock">
      <urbi-stack>
        <urbi-linha alinhar="centro" quebrar>
          <urbi-badge cor="alerta">só você vê</urbi-badge>
          <urbi-prosa papel="secundario" inline>Proprietário e autorização de venda. Nunca vai para a Página.</urbi-prosa>
        </urbi-linha>
        ${seletorProprietario({
          buscar: e.buscarProprietario,
          id: dono,
          nome: dono === (im?.proprietario_id ?? null) ? im?.proprietario_nome : e.nomeEscolhido,
          mudar: (x) => {
            e.nomeEscolhido = x?.nome ?? '';
            e.editar('proprietario_id', x ? String(x.id) : '');
          },
        })}
        ${e.leituraContatos === 'falhou'
          ? html`<urbi-prosa papel="dica">Não deu para carregar os proprietários agora. Tente buscar no campo, ou escolha depois, na ficha.</urbi-prosa>`
          : e.leituraContatos === 'lida' && !e.contatos.length
            ? html`<urbi-prosa papel="dica">Para aparecer aqui, cadastre em Clientes quem assina, com o papel "proprietário".</urbi-prosa>`
            : nothing}
        ${auts.length
          ? html`<urbi-lista separador .itens=${auts} .render_item=${(a: Linha) => {
              const s = SITUACAO_AUTORIZACAO[a.situacao_efetiva] ?? { rotulo: a.situacao_efetiva, cor: 'padrao' };
              return html`<urbi-linha justificar="entre" quebrar>
                <urbi-stack>
                  <urbi-prosa>${data(a.inicio)} a ${data(a.fim)} · ${Number(a.comissao_pct)}% · ${reais(a.preco_autorizado_c)}</urbi-prosa>
                  <urbi-prosa papel="dica">${a.proprietario_nome ?? ''}${a.exclusiva ? ' · exclusiva' : ''}</urbi-prosa>
                </urbi-stack>
                <urbi-badge cor=${s.cor}>${s.rotulo}</urbi-badge>
              </urbi-linha>`;
            }}></urbi-lista>`
          : nothing}
        ${vigente
          ? html`<urbi-linha quebrar>${acao('')}</urbi-linha>`
          : html`<urbi-banner variante="info">Sem autorização de venda assinada e vigente. O rascunho salva; para publicar, registre a autorização, anexe o documento e marque como assinada.${acao('acao')}</urbi-banner>`}
        <urbi-seletor-arquivo label="Anexar o documento assinado" icone="fa-solid fa-paperclip" texto="Escolher PDF ou foto"
          accept="application/pdf,image/jpeg,image/png,image/webp" ?desabilitado=${!!e.ocupado}
          @urbi:seletor-arquivo-change=${(ev: CustomEvent) => e.anexarDocumento(ev.detail.arquivo as File | null)}></urbi-seletor-arquivo>
        ${documentos.length ? html`<urbi-prosa papel="dica">${documentos.length} documento(s) anexado(s), todos internos.</urbi-prosa>` : nothing}
      </urbi-stack>
    </urbi-card>`;
  }

  render() {
    const e = this.estado;
    if (e.falha && !e.ficha) return estadoDaFalha(e.falha, () => void e.recarregar());
    if (e.carregando) return estadoTela('carregando');
    return html`<urbi-stack>
      ${this.avisoIa()}
      ${this.cartaoLink()}
      ${this.cartaoFotos()}
      ${this.cartaoDados()}
      ${this.cartaoPreco()}
      ${this.cartaoReservado()}
    </urbi-stack>`;
  }
}

// Lateral: "Para publicar · N de 4", com os dois botões da tela, e "Como fica na sua Página".
@customElement('pc-novo-imovel-lateral')
export class PcNovoImovelLateral extends ColunaNovoImovel {
  /** O selo "Na página" só quando é verdade: imóvel anunciável, marcado para a Página e ela no ar. */
  private selo() {
    const e = this.estado;
    const f = e.ficha as (Ficha & { publicavel?: boolean }) | null;
    if (!f?.imovel.publicado_pagina || !f.publicavel) return nothing;
    if (e.pagina === 'no_ar') return html`<urbi-linha><urbi-badge cor="sucesso">Na página</urbi-badge></urbi-linha>`;
    return e.pagina === 'fora' ? html`<urbi-prosa papel="dica">A sua Página está fora do ar.</urbi-prosa>` : nothing;
  }

  private paraPublicar() {
    const e = this.estado;
    const itens = e.itensParaPublicar();
    const feitos = itens.filter((i) => i.ok).length;
    const pronto = feitos === itens.length && e.onde === 'publico';
    const titulo = `Para publicar · ${feitos} de ${itens.length}`;
    return html`<urbi-card titulo=${titulo} icone="fa-solid fa-list-check">
      ${e.id
        ? html`<urbi-dropdown slot="acoes" flutuante>
            <urbi-botao slot="trigger" variante="fantasma" pequeno icone="fa-solid fa-ellipsis" ariaLabel="Mais opções"></urbi-botao>
            <urbi-stack slot="menu">
              <urbi-dropdown-item icone="fa-solid fa-wand-magic-sparkles"
                @urbi:dropdown-select=${(ev: Event) => (fecharMenu(ev), irParaComQuery(`/estudio?criar=post&imovel=${e.id}`))}>Pacote de lançamento</urbi-dropdown-item>
            </urbi-stack>
          </urbi-dropdown>`
        : nothing}
      <urbi-stack>
        <urbi-barra-progresso valor=${feitos / itens.length} rotulo=${titulo}></urbi-barra-progresso>
        ${itens.map(
          (i) => html`<urbi-linha justificar="entre" alinhar="centro">
            <urbi-linha alinhar="centro"><urbi-icone classe=${i.ok ? 'fa-solid fa-circle-check' : 'fa-regular fa-circle'}></urbi-icone><urbi-prosa inline>${i.rotulo}</urbi-prosa></urbi-linha>
            <urbi-prosa papel=${i.ok ? 'sucesso' : 'alerta'} inline>${i.ok ? 'feito' : 'falta'}</urbi-prosa>
          </urbi-linha>`,
        )}
        <urbi-linha quebrar>
          <urbi-botao variante="primario" ?desabilitado=${!!e.ocupado || !pronto} title=${pronto ? '' : 'Para publicar: Todos, e os quatro itens'} @click=${() => e.concluir()}>Publicar</urbi-botao>
          <urbi-botao variante="secundario" ?desabilitado=${!!e.ocupado} @click=${() => e.salvarRascunho()}>Salvar rascunho</urbi-botao>
        </urbi-linha>
        ${e.ocupado ? html`<urbi-prosa papel="secundario">${e.ocupado}</urbi-prosa>` : nothing}
        ${e.onde !== 'publico' ? html`<urbi-prosa papel="dica">Para publicar, escolha Todos em "Quem vê".</urbi-prosa>` : nothing}
        ${e.ficha?.autorizacao_vigente ? nothing : html`<urbi-prosa papel="dica">Publicar pede a autorização de venda assinada e vigente.</urbi-prosa>`}
      </urbi-stack>
    </urbi-card>`;
  }

  render() {
    const e = this.estado;
    if ((e.falha && !e.ficha) || e.carregando) return nothing;
    return html`<urbi-stack>
      ${this.paraPublicar()}
      <urbi-card titulo="Como fica na sua Página" icone="fa-regular fa-eye">${cartaoImovel(comoFica(e), this.selo())}</urbi-card>
    </urbi-stack>`;
  }
}
