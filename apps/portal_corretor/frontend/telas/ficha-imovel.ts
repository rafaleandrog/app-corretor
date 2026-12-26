import { LitElement, html, nothing, type TemplateResult } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import { keyed } from 'lit/directives/keyed.js';
import { live } from 'lit/directives/live.js';
import type { UrbiVersoAPI } from '@urbiverso/sdk';
import { AVISO_CRECI } from '../../comum/conta';
import { reaisCurto } from '../../comum/estudio';
import { numeroEmTexto, reaisEmTexto, secaoDaFalta, SITUACOES_ANUNCIADAS } from '../../comum/imoveis';
import { abaDaUrl, abaNaUrl, chamarApi, contaDeTrabalho, corQualidade, data, enviar, fecharMenu, formularioEnviar, formularioQueSalva, gesto, mensagemDeErro, opcoes, reais, recusaAoRemover, ROTULO_AMBIENTE, ROTULO_TIPO_IMOVEL, ROTULO_TIPO_MIDIA, SITUACAO_IMOVEL, subirArquivo, TEMPERATURA, type Acao, type Gesto } from '../apoio.js';
import { filtrosDaUrl, filtrosNaUrl, noCelular, type OpcoesAba } from '../visual.js';
import type { Cabecalho } from '../cabecalho.js';
import { irParaComQuery } from '../criar.js';
import { estadoCarregando, estadoDaFalha, estadoErro } from '../estados.js';
import { campoProprietario } from './proprietario.js';
import { autorizacaoAberta, comAtual, marcarAssinada, registrarAutorizacao, SITUACAO_AUTORIZACAO } from './autorizacao-venda.js';
import { registrarEdicao, registrarLista, soltarEdicao, soltarLista } from '../atalhos.js';
import { fusoDaConta, recursosOuDesligado } from '../recursos.js';
import { abrirNegociacao } from './negociacoes.js';
import './mandato.js';

declare const urbiVerso: UrbiVersoAPI;

type Linha = Record<string, any>;

interface Ficha {
  imovel: Linha;
  qualidade: { nota: number; faltas: string[] };
  autorizacao_vigente: boolean;
  publicavel: boolean;
  fotos_publicas: number;
  /** Conta sem CRECI: só o aviso discreto em "o que falta" (D-93), fora da nota. */
  sem_creci?: boolean;
  midias: Linha[];
  autorizacoes: Linha[];
  visitas: Linha[];
  negocios: Linha[];
  /** Quem tem negócio ligado ao imóvel ou reagiu a ele numa seleção, com a situação de cada um. */
  /** A lista passou dos tetos de leitura: são os primeiros, não todos. */
  interessados_truncado?: boolean;
  interessados?: { contato_id: number; nome: string; situacao: string; origem: 'negocio' | 'selecao' }[];
}

/** `GET /imoveis/:id/contexto`: os números dos últimos 30 dias (`negocios` é o total, sem período) e quem combina. */
interface Contexto {
  /** `visitas_ficha` nulo: a Página não está medindo, e o número não aparece. */
  numeros: { visitas: number; enviados: number; cliques: number; negocios: number; visitas_ficha?: number | null; contatos?: number };
  anunciavel: boolean;
  combinam: { id: number; nome: string; temperatura: string | null; motivos: string[] }[];
}

/** Par rótulo/valor da grade de dados: só primitivos `urbi-*`. */
const par = (rotulo: string, valor: string) => html`<urbi-stack>
  <urbi-prosa papel="dica">${rotulo}</urbi-prosa>
  <urbi-prosa>${valor}</urbi-prosa>
</urbi-stack>`;

/** O que o endereço mostra na Página, pela escolha do corretor. */
const ENDERECO_NA_PAGINA: Record<string, string> = {
  bairro: 'Na Página aparece só o bairro.',
  regiao: 'Na Página aparece só a cidade.',
  completo: 'Na Página aparece o endereço completo.',
};

const STATUS_VISITA: Record<string, { rotulo: string; cor: string }> = {
  pendente: { rotulo: 'Marcada', cor: 'info' },
  feita: { rotulo: 'Feita', cor: 'sucesso' },
  cancelada: { rotulo: 'Cancelada', cor: 'padrao' },
  nao_compareceu: { rotulo: 'Não compareceu', cor: 'alerta' },
};

const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;
/** O teto de linhas que as rotas da ficha devolvem de visitas, negócios e envios. */
const TETO_LINHAS = 100;
/** Um número que pode não ter medida: sem ela, nada aparece (nem traço, nem zero). */
const kpiMedido = (rotulo: string, valor: number | null | undefined) => (typeof valor === 'number' ? html`<urbi-kpi rotulo=${rotulo} .valor=${valor}></urbi-kpi>` : nothing);
/** "Visitas · 3"; lista cortada, "Visitas · 100 ou mais". */
const comContagem = (titulo: string, n: number, cortada: boolean) => `${titulo} · ${n}${cortada ? ' ou mais' : ''}`;
/** "região, preço e vagas". */
const emFrase = (itens: string[]) => (itens.length > 1 ? `${itens.slice(0, -1).join(', ')} e ${itens.at(-1)}` : (itens[0] ?? ''));
const maiuscula = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
/** "2 de dezembro" (o ano só quando não é o de agora). */
const diaMes = (iso: string) => {
  const d = new Date(iso);
  return d.toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', ...(d.getFullYear() !== new Date().getFullYear() ? { year: 'numeric' as const } : {}), timeZone: fusoDaConta() });
};
/** "Sábado, 26 de dezembro, 10:00". */
const diaEHora = (iso: string | null) =>
  iso
    ? `${maiuscula(new Date(iso).toLocaleDateString('pt-BR', { weekday: 'long', timeZone: fusoDaConta() }))}, ${diaMes(iso)}, ${new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', timeZone: fusoDaConta() })}`
    : 'Sem data';

/** Uma linha de lista (REGRAS § 5): avatar ou miniatura, título, apoio e, no fim, selo e no máximo um botão. */
const linha = (inicio: unknown, titulo: string, apoio: string, fim: unknown = nothing) => html`<urbi-linha justificar="entre" alinhar="centro">
  <urbi-linha alinhar="centro" expandir>
    ${inicio}
    <urbi-stack expandir>
      <urbi-prosa>${titulo}</urbi-prosa>
      ${apoio ? html`<urbi-prosa papel="secundario">${apoio}</urbi-prosa>` : nothing}
    </urbi-stack>
  </urbi-linha>
  ${fim === nothing ? nothing : html`<urbi-linha alinhar="centro">${fim}</urbi-linha>`}
</urbi-linha>`;
const pessoa = (nome: string | null | undefined) => html`<urbi-avatar nome=${nome || 'Cliente'} tamanho="36"></urbi-avatar>`;

/** O menu ⋯ de um cartão ou de uma linha. */
const mais = (acoes: Acao[], rotulo: string) =>
  acoes.length
    ? html`<urbi-dropdown flutuante>
        <urbi-botao slot="trigger" pequeno variante="fantasma" icone="fa-solid fa-ellipsis" ariaLabel=${rotulo} title=${rotulo}></urbi-botao>
        <urbi-stack slot="menu">${acoes.map(
          (a) => html`<urbi-dropdown-item icone=${a.icone ?? nothing} ?perigo=${!!a.perigo} @urbi:dropdown-select=${(ev: Event) => (fecharMenu(ev), a.aoEscolher?.())}>${a.rotulo}</urbi-dropdown-item>`,
        )}</urbi-stack>
      </urbi-dropdown>`
    : nothing;

/** O selo do que só o corretor vê, com a frase que diz para onde aquilo nunca vai. */
const soVoceVe = (frase: string) => html`<urbi-linha alinhar="centro" quebrar>
  <urbi-badge cor="alerta">só você vê</urbi-badge>
  <urbi-prosa papel="secundario" inline>${frase}</urbi-prosa>
</urbi-linha>`;

/** A Página do corretor: no ar, fora do ar, ainda não lida ou com a leitura falha (as duas últimas não afirmam nada). */
export type EstadoPagina = 'no_ar' | 'fora' | 'lendo' | 'falhou';

/** Lê se a Página está no ar. Conta trocada em voo: continua `lendo` (a tela é recriada). */
export async function lerEstadoPagina(g: Gesto): Promise<EstadoPagina> {
  try {
    const { pagina } = await g.esperar(chamarApi('/pagina'));
    return !pagina ? 'falhou' : pagina.publicada_em ? 'no_ar' : 'fora';
  } catch (e) {
    return g.encerrado(e) ? 'lendo' : 'falhou';
  }
}

/**
 * O selo da situação. "Publicado" é só o ativo e publicável com a Página no ar; o reservado diz "Reservado" mesmo
 * aparecendo nela, e o resto leva o nome da situação. Enquanto a Página não foi lida, o ativo publicável fica sem selo
 * (`rotulo` vazio), para um selo não trocar pelo outro; se a leitura falhou, vale a situação.
 */
export function seloSituacao(im: { situacao: string; publicavel?: boolean }, pagina: EstadoPagina) {
  const publicavel = im.situacao === 'ativo' && !!im.publicavel;
  if (publicavel && pagina === 'lendo') return { rotulo: '', cor: 'padrao', selo: html`<urbi-prosa papel="dica" inline>Conferindo…</urbi-prosa>` };
  const s = publicavel && pagina === 'no_ar' ? { rotulo: 'Publicado', cor: 'sucesso' } : (SITUACAO_IMOVEL[im.situacao] ?? { rotulo: im.situacao, cor: 'padrao' });
  return { ...s, selo: html`<urbi-badge cor=${s.cor}>${s.rotulo}</urbi-badge>` };
}

/** "320 m²": a área útil ou, sem ela, a total. */
export function areaEmTexto(im: { area_util_m2?: number | string | null; area_total_m2?: number | string | null }): string | null {
  const m2 = Number(im.area_util_m2 || im.area_total_m2 || 0);
  return m2 ? `${m2.toLocaleString('pt-BR')} m²` : null;
}

// ---------- As abas (`?secao=`) ----------

export const ABAS_FICHA = [
  { id: 'geral', label: 'Visão geral' },
  { id: 'interessados', label: 'Interessados' },
  { id: 'reservado', label: 'Reservado', icone: 'fa-solid fa-lock' },
  { id: 'arquivos', label: 'Arquivos' },
] as const;
const CHAVE_SECAO: OpcoesAba = { chave: 'secao' };

/** A aba do endereço. `?secao=autorizacao` (Início e o aviso de autorização vencendo) abre a Reservado. */
export const secaoDaUrl = () => (filtrosDaUrl().get('secao') === 'autorizacao' ? 'reservado' : abaDaUrl(ABAS_FICHA.map((a) => a.id), CHAVE_SECAO));

// ---------- A ficha aberta ----------

/** A ficha que está na tela: o cabeçalho e a lateral (desenhados pela moldura) leem dela. */
let aberta: PcTelaFichaImovel | null = null;
/** Só a da conta ativa: trocada a conta, a ficha da anterior não empresta mais o cabeçalho nem a lateral. */
export const fichaAberta = (id: number | null) => (id !== null && aberta?.imovelId === id && aberta.conta === contaDeTrabalho() ? aberta : null);

// Ficha do imóvel (rodada 5, roteiro § 4.2): página própria, na forma `principal-lateral`. Este componente é a coluna
// principal, com as quatro abas; a lateral (`lateral()`) e o cabeçalho (`cabecalho()`) são desenhados pela moldura e
// pelo `index.ts` com os dados daqui, e `aoMudar` pede o redesenho deles. Assim cada dado é lido uma vez e aparece uma
// vez. Publicar pede autorização vigente (quem recusa é a rota).
@customElement('pc-tela-ficha-imovel')
export class PcTelaFichaImovel extends LitElement {
  @property({ type: Number }) imovelId = 0;
  /** A aba (`?secao=`): vem da tela, para o Voltar do navegador valer. */
  @property({ attribute: false }) secao: string = 'geral';
  // Campos comuns, não propriedades reativas: a tela passa uma função nova a cada desenho, e reagir a ela faria um laço.
  /** Pede à tela que redesenhe o cabeçalho e a lateral. */
  aoMudar: () => void = () => {};
  /** Abre outro imóvel (J e K). */
  aoEscolher: (id: number) => void = () => {};
  /** A carteira dos filtros do endereço (de `imoveis.ts`, que importa daqui): J e K andam por `ids`; `ler` a busca se faltar. */
  carteira: { ids: () => number[]; ler: (id: number) => unknown } = { ids: () => [], ler: () => undefined };
  @state() private ficha: Ficha | null = null;
  /** `null`: a leitura falhou (a tela diz isso, em vez de "nunca foi enviado"). */
  @state() private envios: Linha[] | null = [];
  @state() private contexto: Contexto | null = null;
  @state() private falhaContexto = false;
  @state() private pagina: EstadoPagina = 'lendo';
  /** O valor da chave "Aparece na sua Página" que está sendo gravado; `null` sem gravação em voo. */
  @state() private publicando: boolean | null = null;
  @state() private falha: unknown = null;
  @state() private ia = { fotos: false, conteudo: false };
  @state() private enviando: string | null = null;
  @state() private escrevendo = false;
  @state() private empreendimentos: Linha[] = [];
  /** O cliente a quem o imóvel está sendo enviado, e a quem já foi nesta visita à ficha. */
  @state() private enviandoA: number | null = null;
  @state() private enviadoA = new Set<number>();
  /** A negociação em andamento deste imóvel e o mandato vigente dela. */
  @state() private negociacao: { id: number; contato_nome: string | null; conduzida_por: string; negociador_usuario_id: number | null; mandato: Linha | null } | null = null;
  @state() private valoresAbertos = false;
  @state() private editandoMandato = false;
  @state() private outrasAbertas = false;
  /**
   * A conta em que a ficha nasceu (a troca de conta recria a tela). Toda continuação passa por
   * `vida.esperar`: trocada a conta em qualquer await, o gesto termina em silêncio (sem novo envio,
   * estado, aviso nem navegação).
   */
  private readonly vida = gesto();
  readonly conta = contaDeTrabalho();
  // Cada leitura leva um número: só a mais nova escreve na tela (a resposta e a falha das outras se perdem).
  private geracao = 0;
  private geracaoContexto = 0;
  private geracaoMandato = 0;

  connectedCallback() {
    super.connectedCallback();
    aberta = this;
    void this.carregar();
    void this.lerMandato();
    void lerEstadoPagina(this.vida).then((p) => void (this.pagina = p));
    void chamarApi('/imoveis/ia').then((r) => void (this.ia = r), () => undefined); // conta trocada em voo: `ContaTrocada`, nada muda
    // E (11.0.6): o mesmo Editar do cabeçalho, com a ficha carregada.
    registrarEdicao(this, () => void (this.ficha && this.editar()));
    registrarLista(this, { ids: () => this.carteira.ids(), atual: () => this.imovelId, escolher: (id) => this.aoEscolher(id) });
    // Ficha aberta pelo endereço: a carteira ainda não foi lida, e J e K precisam dela.
    void this.carteira.ler(this.imovelId);
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    if (aberta === this) aberta = null;
    soltarEdicao(this);
    soltarLista(this);
  }

  protected updated() {
    this.aoMudar();
  }

  private async carregar() {
    const geracao = ++this.geracao;
    this.falha = null;
    void this.lerContexto();
    try {
      const [ficha, envios] = await this.vida.esperar(
        Promise.all([chamarApi(`/imoveis/${this.imovelId}`), chamarApi(`/envios?imovel_id=${this.imovelId}`).catch(() => null)]),
      );
      if (geracao !== this.geracao) return;
      this.ficha = ficha;
      this.envios = envios?.dados ?? null;
    } catch (e) {
      if (this.vida.encerrado(e) || geracao !== this.geracao) return;
      this.falha = e;
    }
  }

  /** Os números de 30 dias e quem combina: uma leitura à parte, para a ficha não esperar por ela. */
  private async lerContexto() {
    const geracao = ++this.geracaoContexto;
    this.falhaContexto = false;
    try {
      const contexto = await this.vida.esperar(chamarApi(`/imoveis/${this.imovelId}/contexto`));
      if (geracao === this.geracaoContexto) this.contexto = contexto;
    } catch (e) {
      if (this.vida.encerrado(e) || geracao !== this.geracaoContexto) return;
      this.falhaContexto = true;
    }
  }

  /** Lê a negociação em andamento do imóvel e o mandato dela; sem negociação, o cartão não aparece. */
  private async lerMandato() {
    const geracao = ++this.geracaoMandato;
    try {
      const r = await this.vida.esperar(chamarApi(`/negociacoes?imovel_id=${this.imovelId}&estado=ativa,aguardando_corretor,aguardando_cliente,aguardando_proprietario,pausada&por_pagina=1`));
      if (geracao !== this.geracaoMandato) return;
      const n = r?.dados?.[0];
      if (!n) return void (this.negociacao = null);
      const m = await this.vida.esperar(chamarApi(`/negociacoes/${n.id}/mandato`));
      if (geracao !== this.geracaoMandato) return;
      this.negociacao = { id: Number(n.id), contato_nome: n.contato_nome ?? null, conduzida_por: n.conduzida_por, negociador_usuario_id: n.negociador_usuario_id ?? null, mandato: m?.vigente ?? null };
    } catch (e) {
      if (this.vida.encerrado(e) || geracao !== this.geracaoMandato) return;
      this.negociacao = null; // o resumo é bônus: sem ele, a ficha segue
    }
  }

  private async depois(r: unknown) {
    if (r) await this.carregar();
  }

  /** Um gesto com diálogo ou cadeia de awaits: conta trocada no meio termina em silêncio. */
  private async semAvisoDeOutraConta(fn: () => Promise<unknown>) {
    // A conta já mudou (a ficha é de antes): o gesto nem começa, nenhum diálogo abre.
    if (!this.vida.vivo()) return;
    try {
      await fn();
    } catch (e) {
      if (!this.vida.encerrado(e)) throw e;
    }
  }

  private async tentar(titulo: string, fn: () => Promise<unknown>) {
    // Confere antes de `fn()`: a escrita sairia já com o `X-Conta` da outra conta.
    if (!this.vida.vivo()) return;
    try {
      await this.vida.esperar(fn());
      await this.carregar();
    } catch (e) {
      if (this.vida.encerrado(e)) return;
      await urbiVerso.alertar({ titulo, mensagem: mensagemDeErro(e), tipo: 'erro' });
    }
  }

  // ---------- Fotos e arquivos ----------

  /** Envia em sequência: staging, grava a mídia e, se a IA estiver ligada, pede a leitura da foto. */
  private enviarArquivos(e: CustomEvent) {
    return this.semAvisoDeOutraConta(() => this.enviarArquivosNaConta(e));
  }

  private async enviarArquivosNaConta(e: CustomEvent) {
    const arquivos = (e.detail.arquivos as File[]) ?? [];
    if (!arquivos.length || this.enviando) return;
    const recusados: string[] = [];
    const novas: Linha[] = [];
    for (const [i, f] of arquivos.entries()) {
      this.enviando = `Enviando ${i + 1} de ${arquivos.length}…`;
      // Alguns navegadores mandam `type` vazio: cai na extensão do nome.
      const mime = f.type || (/\.(jpe?g|png|webp)$/i.test(f.name) ? 'image/' : /\.mp4$/i.test(f.name) ? 'video/' : '');
      const tipo = mime.startsWith('image/') ? 'foto' : mime.startsWith('video/') ? 'video' : 'documento';
      try {
        const upload_id = await this.vida.esperar(subirArquivo('imovel_midias', 'arquivo', f));
        novas.push(await this.vida.esperar(enviar('POST', `/imoveis/${this.imovelId}/midias`, { upload_id, tipo })));
      } catch (err) {
        if (this.vida.encerrado(err)) throw err;
        recusados.push(`${f.name}: ${mensagemDeErro(err)}`);
      }
    }
    if (this.ia.fotos) {
      for (const [i, m] of novas.filter((n) => n.tipo === 'foto').entries()) {
        this.enviando = `Lendo as fotos com IA (${i + 1})…`;
        await this.vida.esperar(enviar('POST', `/imoveis/${this.imovelId}/midias/${m.id}/analisar`, {}).catch(() => undefined)); // leitura é bônus
      }
    }
    this.enviando = null;
    await this.carregar();
    if (!this.vida.vivo()) return;
    if (recusados.length) await urbiVerso.alertar({ titulo: 'Alguns arquivos não foram enviados', mensagem: recusados.join('\n'), tipo: 'alerta' });
    else urbiVerso.notificar(`${novas.length} arquivo(s) enviado(s).`, 'sucesso');
  }

  private gravarOrdem(lista: Linha[]) {
    void this.tentar('Não foi possível mudar a ordem', () => enviar('PUT', `/imoveis/${this.imovelId}/midias/ordem`, { ids: lista.map((m) => m.id) }));
  }

  /** Troca de lugar com o vizinho do mesmo cartão (as fotos entre si, os documentos entre si). */
  private mover(m: Linha, vizinha: Linha) {
    this.gravarOrdem(this.ficha!.midias.map((x) => (x.id === m.id ? vizinha : x.id === vizinha.id ? m : x)));
  }

  /** A capa é a primeira foto: a escolhida passa à frente das outras. */
  private usarComoCapa(m: Linha) {
    const resto = this.ficha!.midias.filter((x) => x.id !== m.id);
    resto.splice(resto.findIndex((x) => x.tipo === 'foto'), 0, m);
    this.gravarOrdem(resto);
  }

  private editarMidia(m: Linha) {
    void formularioEnviar(
      'Arquivo',
      [
        { nome: 'tipo', tipo: 'selecao', rotulo: 'Tipo', valor: m.tipo, opcoes: opcoes(ROTULO_TIPO_MIDIA) },
        { nome: 'legenda', tipo: 'texto', rotulo: 'Legenda', valor: m.legenda ?? '' },
        { nome: 'publica', tipo: 'booleano', rotulo: 'Pode aparecer no anúncio (documentos nunca aparecem)', valor: !!m.publica },
      ],
      'PATCH',
      `/imoveis/${this.imovelId}/midias/${m.id}`,
      undefined,
      { gesto: this.vida },
    ).then((r) => this.depois(r));
  }

  private removerMidia(m: Linha) {
    return this.semAvisoDeOutraConta(async () => {
      const ok = await this.vida.esperar(urbiVerso.confirmar({ titulo: 'Apagar arquivo', mensagem: 'O arquivo é apagado de vez.', rotuloConfirmar: 'Apagar', perigo: true }));
      if (ok) await this.tentar('Não foi possível apagar', () => enviar('PATCH', `/imoveis/${this.imovelId}/midias/${m.id}/remover`, {}));
    });
  }

  /** O que se sabe do arquivo: a rota não devolve formato nem tamanho. */
  private apoioDoArquivo(m: Linha) {
    return [
      m.tipo === 'foto' || m.tipo === 'documento' ? null : ROTULO_TIPO_MIDIA[m.tipo],
      m.tipo === 'documento' ? null : m.publica ? 'No anúncio' : 'Fora do anúncio',
      m.ia_ambiente ? `IA: ${ROTULO_AMBIENTE[m.ia_ambiente] ?? m.ia_ambiente}${m.ia_nota != null ? `, nota ${m.ia_nota}` : ''}` : null,
      // No celular a linha da foto fica só com o que decide o anúncio: a data apertaria o nome entre os botões.
      m.criado_em && !(noCelular() && m.tipo !== 'documento') ? `enviado em ${diaMes(m.criado_em)}` : null,
    ].filter(Boolean).join(' · ');
  }

  private listaDeArquivos(grupo: Linha[]) {
    const capa = this.ficha!.midias.find((m) => m.tipo === 'foto');
    return html`<urbi-lista separador .itens=${grupo} .render_item=${(m: Linha) => {
      const i = grupo.findIndex((x) => x.id === m.id);
      const nome = m.legenda || ROTULO_TIPO_MIDIA[m.tipo];
      const foto = m.tipo === 'foto';
      // Miniatura pelo urbi-avatar (exceção nomeada até haver primitivo de galeria — spec 11.5).
      const miniatura = html`<urbi-avatar nome=${nome} foto=${foto ? (m.url ?? '') : ''} icone=${foto && m.url ? '' : foto ? 'fa-solid fa-image' : m.tipo === 'documento' ? 'fa-solid fa-file-signature' : 'fa-solid fa-file'} tamanho="44"></urbi-avatar>`;
      return linha(miniatura, nome, this.apoioDoArquivo(m), html`
        ${m.id === capa?.id ? html`<urbi-badge cor="info">Capa</urbi-badge>` : nothing}
        <urbi-visualizador-arquivo pequeno variante="fantasma" rotulo="Ver" url=${m.url ?? ''} nome=${nome} mime=${foto ? 'image/jpeg' : ''}></urbi-visualizador-arquivo>
        ${mais(
          [
            { rotulo: 'Editar', icone: 'fa-solid fa-pen', aoEscolher: () => this.editarMidia(m) },
            ...(foto && m.id !== capa?.id ? [{ rotulo: 'Usar como capa', icone: 'fa-regular fa-star', aoEscolher: () => this.usarComoCapa(m) }] : []),
            ...(i > 0 ? [{ rotulo: 'Subir', icone: 'fa-solid fa-arrow-up', aoEscolher: () => this.mover(m, grupo[i - 1]) }] : []),
            ...(i < grupo.length - 1 ? [{ rotulo: 'Descer', icone: 'fa-solid fa-arrow-down', aoEscolher: () => this.mover(m, grupo[i + 1]) }] : []),
            { rotulo: 'Apagar', icone: 'fa-solid fa-trash', perigo: true, aoEscolher: () => void this.removerMidia(m) },
          ],
          `Ações de ${nome}`,
        )}`);
    }}></urbi-lista>`;
  }

  // ---------- Dados e situação ----------

  private async opcoesVinculos() {
    // Empreendimentos congelados (#287): sem o seletor, a lista nem é pedida.
    if (recursosOuDesligado().empreendimentos && !this.empreendimentos.length) this.empreendimentos = (await this.vida.esperar(chamarApi('/empreendimentos'))).dados;
  }

  private async editar() {
    if (!this.vida.vivo()) return;
    const im = this.ficha!.imovel;
    try {
      await this.opcoesVinculos();
    } catch (e) {
      // Conta trocada com as listas em voo: o formulário (do imóvel da conta anterior) não abre.
      if (this.vida.encerrado(e)) return;
      /* sem a lista, o formulário abre sem empreendimento */
    }
    const e = im.endereco ?? {};
    const comEmpreendimento = recursosOuDesligado().empreendimentos;
    const n = (v: number | null) => (v === null || v === undefined ? null : Number(v));
    void formularioEnviar(
      'Dados do imóvel',
      [
        { nome: 'titulo', tipo: 'texto', rotulo: 'Título', valor: im.titulo ?? '' },
        { nome: 'tipo', tipo: 'selecao', rotulo: 'Tipo', valor: im.tipo, opcoes: opcoes(ROTULO_TIPO_IMOVEL) },
        { nome: 'finalidade', tipo: 'selecao', rotulo: 'Finalidade', valor: im.finalidade, opcoes: [{ valor: 'venda', rotulo: 'Venda' }, { valor: 'venda_e_locacao', rotulo: 'Venda e locação' }] },
        // Dinheiro e área em texto, no formato brasileiro (#185): o campo numérico perdia o ponto de
        // milhar ("1.500.000" virava R$ 1,50). A string vai ao backend, que lê "1.450.000" e "120,5".
        { nome: 'preco', tipo: 'texto', rotulo: 'Preço (R$; vazio = sob consulta)', valor: reaisEmTexto(im.preco_c), placeholder: '1.450.000' },
        { nome: 'condominio', tipo: 'texto', rotulo: 'Condomínio (R$/mês)', valor: reaisEmTexto(im.condominio_c), placeholder: '1.200' },
        { nome: 'iptu_anual', tipo: 'texto', rotulo: 'IPTU (R$/ano)', valor: reaisEmTexto(im.iptu_anual_c), placeholder: '4.800' },
        { nome: 'area_util_m2', tipo: 'texto', rotulo: 'Área útil (m²)', valor: numeroEmTexto(n(im.area_util_m2)), placeholder: '120,5' },
        { nome: 'area_total_m2', tipo: 'texto', rotulo: 'Área total (m²)', valor: numeroEmTexto(n(im.area_total_m2)), placeholder: '250' },
        { nome: 'quartos', tipo: 'numero', rotulo: 'Quartos', valor: im.quartos, min: 0, max: 99 },
        { nome: 'suites', tipo: 'numero', rotulo: 'Suítes', valor: im.suites, min: 0, max: 99 },
        { nome: 'banheiros', tipo: 'numero', rotulo: 'Banheiros', valor: im.banheiros, min: 0, max: 99 },
        { nome: 'vagas', tipo: 'numero', rotulo: 'Vagas', valor: im.vagas, min: 0, max: 99 },
        { nome: 'logradouro', tipo: 'texto', rotulo: 'Endereço (rua, quadra)', valor: e.logradouro ?? '' },
        { nome: 'numero', tipo: 'texto', rotulo: 'Número', valor: e.numero ?? '' },
        { nome: 'complemento', tipo: 'texto', rotulo: 'Complemento', valor: e.complemento ?? '' },
        { nome: 'bairro', tipo: 'texto', rotulo: 'Bairro', valor: im.bairro ?? '' },
        { nome: 'cidade', tipo: 'texto', rotulo: 'Cidade', valor: im.cidade ?? '', obrigatorio: true },
        { nome: 'uf', tipo: 'texto', rotulo: 'UF', valor: im.uf ?? '' },
        { nome: 'cep', tipo: 'texto', rotulo: 'CEP', valor: e.cep ?? '' },
        {
          nome: 'endereco_publico',
          tipo: 'selecao',
          rotulo: 'O que mostrar do endereço no anúncio',
          valor: im.endereco_publico,
          opcoes: [{ valor: 'bairro', rotulo: 'Só o bairro' }, { valor: 'regiao', rotulo: 'Só a cidade' }, { valor: 'completo', rotulo: 'Endereço completo' }],
        },
        { nome: 'caracteristicas', tipo: 'texto_longo', rotulo: 'Características (separe por vírgula)', valor: im.caracteristicas ?? '', placeholder: 'piscina, churrasqueira, armários planejados' },
        campoProprietario(this.vida, { rotulo: 'Proprietário (contatos com papel proprietário)', id: im.proprietario_id ?? null, nome: im.proprietario_nome }),
        // Empreendimentos congelados (#287): o seletor some, e o vínculo gravado fica como está (não vai no PATCH).
        ...(comEmpreendimento
          ? [{
              nome: 'empreendimento_id',
              tipo: 'selecao' as const,
              rotulo: 'Empreendimento',
              valor: im.empreendimento_id ? String(im.empreendimento_id) : '',
              opcoes: comAtual([{ valor: '', rotulo: 'Nenhum' }, ...this.empreendimentos.map((x) => ({ valor: String(x.id), rotulo: x.nome }))], im.empreendimento_id, im.empreendimento_nome),
            }]
          : []),
      ],
      'PATCH',
      `/imoveis/${this.imovelId}`,
      (v) => {
        const { proprietario_id, empreendimento_id, ...resto } = v;
        const novoProp = proprietario_id ? Number(proprietario_id) : null;
        const novoEmp = empreendimento_id ? Number(empreendimento_id) : null;
        // Vínculos só vão quando mudaram: o que não foi tocado não é reescrito.
        return {
          ...resto,
          endereco: { logradouro: v.logradouro, numero: v.numero, complemento: v.complemento, cep: v.cep },
          ...(novoProp !== (im.proprietario_id ?? null) ? { proprietario_id: novoProp } : {}),
          ...(comEmpreendimento && novoEmp !== (im.empreendimento_id ?? null) ? { empreendimento_id: novoEmp } : {}),
        };
      },
      { gesto: this.vida },
    ).then((r) => {
      if (!this.vida.vivo()) return;
      return this.depois(r);
    });
  }

  private situacao() {
    return this.semAvisoDeOutraConta(async () => {
      const im = this.ficha!.imovel;
      // Recusado (#187: sem autorização vigente, por exemplo): reabre com a escolha e a frase do erro.
      const r = await formularioQueSalva({
        titulo: 'Situação do imóvel',
        mensagem: 'Ativo e reservado pedem autorização de venda assinada e vigente.',
        campos: [{ nome: 'situacao', tipo: 'selecao', rotulo: 'Situação', valor: im.situacao, opcoes: Object.entries(SITUACAO_IMOVEL).map(([valor, s]) => ({ valor, rotulo: s.rotulo })) }],
        gesto: this.vida,
        aviso: null,
        salvar: (v) => enviar('PATCH', `/imoveis/${this.imovelId}`, { situacao: v.situacao }),
      });
      if (r && this.vida.vivo()) await this.carregar();
    });
  }

  private async publicar(sim: boolean) {
    // Uma gravação por vez: o toque que escapou da chave desabilitada só a redesenha.
    if (this.publicando !== null) return this.requestUpdate();
    this.publicando = sim;
    try {
      await this.tentar(sim ? 'Ainda não dá para publicar' : 'Não foi possível tirar da página', async () => {
        await enviar('PATCH', `/imoveis/${this.imovelId}`, { publicado_pagina: sim });
        // Já está gravado: a chave o mostra mesmo que a releitura da ficha falhe.
        const f = this.ficha!;
        this.ficha = { ...f, imovel: { ...f.imovel, publicado_pagina: sim }, publicavel: sim && f.autorizacao_vigente && SITUACOES_ANUNCIADAS.includes(f.imovel.situacao) };
      });
    } finally {
      // Recusado, nada mudou nos dados: o redesenho devolve a chave ao que está gravado.
      this.publicando = null;
    }
  }

  /** Conta trocada com a confirmação aberta ou o PATCH em voo: nada é removido, avisado nem navegado. */
  private async remover() {
    if (!this.vida.vivo()) return;
    try {
      const ok = await this.vida.esperar(urbiVerso.confirmar({ titulo: 'Remover imóvel', mensagem: 'O imóvel sai da carteira e da sua página. Fotos e autorizações ficam guardadas.', rotuloConfirmar: 'Remover', perigo: true }));
      if (!ok) return;
      await this.vida.esperar(enviar('PATCH', `/imoveis/${this.imovelId}/remover`, {}));
      // Tira o `?item=` do endereço: o Voltar do navegador não abre a ficha do que saiu.
      filtrosNaUrl(filtrosDaUrl(), {}, ['item', 'secao']);
      urbiVerso.navegarSub('/imoveis');
    } catch (e) {
      if (this.vida.encerrado(e)) return;
      const negociacao = await recusaAoRemover(e);
      // Conta trocada com o aviso aberto: a negociação é da anterior, e nada se abre.
      if (negociacao && this.vida.vivo()) abrirNegociacao(negociacao);
    }
  }

  // ---------- Descrição ----------

  private editarDescricao(sugestao?: { titulo: string; descricao: string; destaques: string[] }) {
    const im = this.ficha!.imovel;
    void formularioEnviar(
      sugestao ? 'Descrição sugerida pela IA' : 'Descrição',
      [
        { nome: 'titulo', tipo: 'texto', rotulo: 'Título', valor: sugestao?.titulo || im.titulo || '' },
        { nome: 'descricao', tipo: 'texto_longo', rotulo: 'Descrição', valor: sugestao ? [sugestao.descricao, sugestao.destaques.length ? `Destaques: ${sugestao.destaques.join(' · ')}` : ''].filter(Boolean).join('\n\n') : im.descricao ?? '' },
      ],
      'PATCH',
      `/imoveis/${this.imovelId}`,
      undefined,
      { ...(sugestao ? { mensagem: 'Revise antes de salvar: a IA usa só os dados cadastrados, mas confira cada informação.', rotuloConfirmar: 'Usar esta descrição' } : {}), gesto: this.vida },
    ).then((r) => this.depois(r));
  }

  private async escreverComIa() {
    if (!this.vida.vivo()) return;
    this.escrevendo = true;
    try {
      const s = await this.vida.esperar(enviar('POST', `/imoveis/${this.imovelId}/descricao`, {}));
      this.editarDescricao(s);
    } catch (e) {
      if (this.vida.encerrado(e)) return;
      await urbiVerso.alertar({ titulo: 'Não foi possível escrever agora', mensagem: mensagemDeErro(e), tipo: 'alerta' });
    } finally {
      this.escrevendo = false;
    }
  }

  // ---------- Autorização ----------

  // A autorização tem os próprios diálogos (autorizacao-venda.ts); aqui, a releitura só se a conta é a mesma.
  private novaAutorizacao() {
    return this.semAvisoDeOutraConta(async () => this.depois(await this.vida.esperar(registrarAutorizacao(this.ficha!.imovel, { gesto: this.vida }))));
  }

  private assinar(a: Linha) {
    return this.semAvisoDeOutraConta(async () => {
      if (await this.vida.esperar(marcarAssinada(a, this.ficha!.midias, 'na aba Arquivos', { gesto: this.vida }))) await this.carregar();
    });
  }

  private revogar(a: Linha) {
    return this.semAvisoDeOutraConta(async () => {
      const ok = await this.vida.esperar(urbiVerso.confirmar({ titulo: 'Revogar autorização', mensagem: 'Sem autorização vigente, o imóvel deixa de aparecer na sua página.', rotuloConfirmar: 'Revogar', perigo: true }));
      if (ok) await this.tentar('Não foi possível revogar', () => enviar('PATCH', `/autorizacoes/${a.id}`, { situacao: 'revogada' }));
    });
  }

  // ---------- Interessados ----------

  /**
   * "Enviar" (P06): envia o imóvel de verdade (`POST /envios`), sem sair da tela. A rota registra o
   * envio, a mensagem na conversa do cliente (com o cartão do imóvel) e o link rastreado.
   */
  private async enviarA(c: Contexto['combinam'][number]) {
    if (this.enviandoA || !this.vida.vivo()) return;
    this.enviandoA = c.id;
    try {
      await this.vida.esperar(enviar('POST', '/envios', { contato_id: c.id, imovel_id: this.imovelId, tipo: 'imovel', canal: 'whatsapp' }));
      this.enviadoA = new Set([...this.enviadoA, c.id]);
      urbiVerso.notificar(`Imóvel enviado a ${c.nome}. A mensagem pronta está na conversa dele.`, 'sucesso');
      await this.carregar();
    } catch (e) {
      if (this.vida.encerrado(e)) return;
      await urbiVerso.alertar({ titulo: 'Não foi possível enviar', mensagem: mensagemDeErro(e), tipo: 'erro' });
    } finally {
      this.enviandoA = null;
    }
  }

  /** O link público da ficha: o da Página do corretor com o código do imóvel. */
  private copiarLink() {
    return this.semAvisoDeOutraConta(async () => {
      let link = '';
      try {
        const p = await this.vida.esperar(chamarApi('/pagina'));
        if (!p.pagina?.publicada_em) {
          return void (await urbiVerso.alertar({ titulo: 'Sua Página ainda não está no ar', mensagem: 'O link do imóvel abre dentro dela. Publique a Página e volte aqui.', tipo: 'alerta' }));
        }
        link = `${p.url.startsWith('/') ? window.location.origin : ''}${p.url}&i=${encodeURIComponent(this.ficha!.imovel.codigo)}`;
        await this.vida.esperar(navigator.clipboard.writeText(link));
        urbiVerso.notificar('Link copiado.', 'sucesso');
      } catch (e) {
        if (this.vida.encerrado(e)) throw e;
        await urbiVerso.alertar({ titulo: 'Link do imóvel', mensagem: link || mensagemDeErro(e) });
      }
    });
  }

  // ---------- O que falta ----------

  private irParaSecao(secao: string) {
    if (secao === this.secao) return;
    abaNaUrl(secao === 'geral' ? '' : secao, CHAVE_SECAO);
    this.secao = secao;
  }

  /** Cada pendência leva ao que a resolve: abre o formulário dela ou a aba Arquivos. */
  private resolver(falta: string) {
    switch (secaoDaFalta(falta)) {
      case 'dados':
        return void this.editar();
      case 'descricao':
        return this.editarDescricao();
      case 'autorizacao': {
        const pendente = autorizacaoAberta(this.ficha!.autorizacoes);
        return void (pendente ? this.assinar(pendente) : this.novaAutorizacao());
      }
      case 'fotos':
        return this.irParaSecao('arquivos');
    }
  }

  // ---------- Cabeçalho e lateral (desenhados pela tela) ----------

  /** Quem vê o imóvel, na frase do alto; vazio enquanto não se sabe se a Página está no ar. */
  private quemVe(f: Ficha) {
    if (!f.publicavel || this.pagina === 'fora') return 'só você vê';
    return this.pagina === 'no_ar' ? 'todos veem' : '';
  }

  /** A frase da lateral, embaixo da chave. */
  private fraseDaPagina(f: Ficha) {
    if (f.publicavel) {
      if (this.pagina === 'no_ar') return 'Todos veem: está na sua Página e nas seleções que você enviar.';
      if (this.pagina === 'fora') return 'Só você vê: ele está marcado, mas falta publicar a sua Página. Até lá, ele aparece para clientes só nas seleções que você enviar.';
      return `Marcado para a sua Página.${this.pagina === 'falhou' ? ' Não foi possível conferir agora se ela está no ar.' : ''}`;
    }
    return f.imovel.publicado_pagina
      ? 'Marcado para a Página, mas só aparece com autorização vigente e situação ativa ou reservada.'
      : 'Só você vê. Ele aparece para clientes nas seleções que você enviar e, publicado, na sua Página.';
  }

  /** Título, frase e ações. Sem a ficha carregada, só o Voltar. */
  cabecalho(voltar: Cabecalho['voltar']): Cabecalho {
    const f = this.ficha;
    if (!f) return { titulo: 'Imóvel', voltar };
    const im = f.imovel;
    const nome = im.titulo ?? ROTULO_TIPO_IMOVEL[im.tipo] ?? im.tipo;
    const local = im.bairro || im.cidade;
    const rascunho = im.situacao === 'rascunho';
    return {
      titulo: local && !nome.toLowerCase().includes(String(local).toLowerCase()) ? `${nome} · ${local}` : nome,
      subtitulo: [reaisCurto(im.preco_c) ?? 'Sob consulta', areaEmTexto(im), seloSituacao({ situacao: im.situacao, publicavel: f.publicavel }, this.pagina).rotulo.toLowerCase(), this.quemVe(f), im.codigo]
        .filter(Boolean)
        .join(' · '),
      voltar,
      acoes: [
        // Rascunho: a ação principal é terminar o cadastro, e "Criar peça" desce para o menu.
        ...(rascunho ? [{ rotulo: 'Continuar cadastro', icone: 'fa-solid fa-list-check', variante: 'primario' as const, aoEscolher: () => irParaComQuery(`/imoveis/novo?item=${im.id}`) }] : []),
        { rotulo: 'Criar peça', icone: 'fa-solid fa-palette', ...(rascunho ? { noMenu: true as const } : {}), aoEscolher: () => irParaComQuery(`/estudio?criar=post&imovel=${im.id}`) },
        ...(im.publicado_pagina ? [{ rotulo: 'Ver na Página', icone: 'fa-solid fa-arrow-up-right-from-square', noMenu: true as const, sub: '/pagina' }] : []),
        { rotulo: 'Editar', icone: 'fa-solid fa-pen', noMenu: true, aoEscolher: () => void this.editar() },
        { rotulo: 'Mudar a situação', icone: 'fa-solid fa-flag', noMenu: true, aoEscolher: () => void this.situacao() },
        ...(f.publicavel ? [{ rotulo: 'Copiar o link', icone: 'fa-solid fa-link', noMenu: true as const, aoEscolher: () => void this.copiarLink() }] : []),
        { rotulo: 'Remover', icone: 'fa-solid fa-trash', noMenu: true, perigo: true, aoEscolher: () => void this.remover() },
      ],
    };
  }

  /** A lateral, igual nas quatro abas: Situação, Qualidade do anúncio e Números. */
  lateral(): TemplateResult | typeof nothing {
    const f = this.ficha;
    if (!f) return nothing;
    const { imovel: im, qualidade } = f;
    return html`
      <urbi-card titulo="Situação" icone="fa-solid fa-flag">
        <urbi-stack>
          <urbi-linha justificar="entre" alinhar="centro">
            ${seloSituacao({ situacao: im.situacao, publicavel: f.publicavel }, this.pagina).selo}
            <urbi-botao pequeno variante="secundario" ariaLabel="Mudar a situação" @click=${() => void this.situacao()}>Mudar</urbi-botao>
          </urbi-linha>
          <urbi-linha justificar="entre" alinhar="centro">
            <urbi-prosa>Aparece na sua Página</urbi-prosa>
            <urbi-toggle .ariaLabel=${'Aparece na sua Página'} .checked=${live(this.publicando ?? !!im.publicado_pagina)} ?disabled=${this.publicando !== null} @urbi-toggle:change=${(e: CustomEvent<boolean>) => void this.publicar(e.detail)}></urbi-toggle>
          </urbi-linha>
          <urbi-prosa papel="secundario">${this.fraseDaPagina(f)}</urbi-prosa>
        </urbi-stack>
      </urbi-card>
      <urbi-card titulo=${`Qualidade do anúncio · ${qualidade.nota} de 100`} icone="fa-solid fa-list-check">
        <urbi-stack>
          <urbi-barra-progresso valor=${qualidade.nota / 100} cor=${corQualidade(qualidade.nota)} rotulo="Qualidade do anúncio"></urbi-barra-progresso>
          ${qualidade.faltas.length
            ? qualidade.faltas.map((falta) => html`<urbi-linha justificar="entre" alinhar="centro">
                <urbi-prosa>${falta}</urbi-prosa>
                <urbi-botao pequeno variante="texto" ariaLabel=${`Resolver: ${falta}`} @click=${() => this.resolver(falta)}>Resolver</urbi-botao>
              </urbi-linha>`)
            : html`<urbi-prosa papel="sucesso">Nada falta no anúncio.</urbi-prosa>`}
          ${f.sem_creci
            ? html`<urbi-banner variante="info">${AVISO_CRECI}<urbi-botao slot="acao" pequeno variante="secundario" href=${urbiVerso.href('/ajustes/conta')}>Seu perfil</urbi-botao></urbi-banner>`
            : nothing}
        </urbi-stack>
      </urbi-card>
      <urbi-card titulo="Números · 30 dias" icone="fa-solid fa-chart-simple">
        ${this.contexto
          ? html`<urbi-grid min="150px" gap="12px">
              ${kpiMedido('Visitas à ficha', this.contexto.numeros.visitas_ficha)}
              <urbi-kpi rotulo="Enviado a" .valor=${this.contexto.numeros.enviados}></urbi-kpi>
              <urbi-kpi rotulo="Cliques nos envios" .valor=${this.contexto.numeros.cliques}></urbi-kpi>
              ${kpiMedido('Contatos', this.contexto.numeros.contatos)}
              <urbi-kpi rotulo="Visitas marcadas" .valor=${this.contexto.numeros.visitas}></urbi-kpi>
            </urbi-grid>`
          : this.semContexto('os números')}
      </urbi-card>`;
  }

  /** A leitura do contexto ainda não chegou, ou falhou: nada de zero inventado. */
  private semContexto(oQue: string) {
    return this.falhaContexto ? estadoErro({ mensagem: `Não foi possível carregar ${oQue} agora.`, aoTentar: () => void this.lerContexto() }) : estadoCarregando();
  }

  // ---------- Abas ----------

  private visaoGeral(f: Ficha) {
    const { imovel: im, midias } = f;
    const total = midias.filter((m) => m.tipo === 'foto').length;
    const fotos = midias.filter((m) => m.tipo === 'foto' && m.url);
    const capa = midias.find((m) => m.tipo === 'foto');
    const e = im.endereco ?? {};
    const endereco = [[e.logradouro, e.numero].filter(Boolean).join(', '), e.complemento, e.cep ? `CEP ${e.cep}` : null].filter(Boolean).join(' · ');
    const numero = (v: unknown) => (v == null ? null : String(v));
    const pares: [string, string | null][] = [
      ['Tipo', ROTULO_TIPO_IMOVEL[im.tipo] ?? im.tipo],
      ['Quartos', numero(im.quartos)],
      ['Suítes', numero(im.suites)],
      ['Banheiros', numero(im.banheiros)],
      ['Vagas', numero(im.vagas)],
      ['Área útil', im.area_util_m2 ? `${Number(im.area_util_m2).toLocaleString('pt-BR')} m²` : null],
      ['Área total', im.area_total_m2 ? `${Number(im.area_total_m2).toLocaleString('pt-BR')} m²` : null],
      ['Condomínio', im.condominio_c ? reais(im.condominio_c) : null],
      ['Bairro', im.bairro],
      ['Cidade', [im.cidade, im.uf].filter(Boolean).join(', ') || null],
      ['Endereço', endereco || 'Não informado'],
      ['Empreendimento', im.empreendimento_nome],
      ['Características', im.caracteristicas],
    ];
    return html`
      <urbi-card titulo="Fotos" icone="fa-regular fa-images">
        <urbi-stack>
          ${fotos.length
            ? html`<urbi-grid min="96px" gap="12px">${fotos.slice(0, 6).map((m) => html`<urbi-stack>
                <urbi-avatar nome=${m.legenda ?? im.codigo} foto=${m.url} tamanho="72"></urbi-avatar>
                <urbi-linha alinhar="centro" quebrar>
                  <urbi-prosa papel="secundario" inline>${m.legenda || (m.ia_ambiente ? (ROTULO_AMBIENTE[m.ia_ambiente] ?? m.ia_ambiente) : 'Foto')}</urbi-prosa>
                  ${m.id === capa?.id ? html`<urbi-badge cor="info">Capa</urbi-badge>` : nothing}
                </urbi-linha>
              </urbi-stack>`)}</urbi-grid>`
            : html`<urbi-prosa papel="dica">${total ? 'As fotos não abriram agora. Elas continuam na aba Arquivos.' : 'Nenhuma foto. Com 8 ou mais no anúncio, ele ganha pontos de qualidade.'}</urbi-prosa>`}
          <urbi-linha justificar="fim">
            <urbi-botao pequeno variante="texto" @click=${() => this.irParaSecao('arquivos')}>${total === 1 ? 'Ver a foto' : total ? `Ver as ${total} fotos` : 'Enviar fotos'}</urbi-botao>
          </urbi-linha>
        </urbi-stack>
      </urbi-card>
      <urbi-card titulo="O imóvel" icone="fa-solid fa-house">
        <urbi-stack>
          <urbi-grid min="170px" gap="12px">${pares.map(([r, v]) => (v ? par(r, v) : nothing))}</urbi-grid>
          <urbi-prosa papel="secundario">${ENDERECO_NA_PAGINA[im.endereco_publico as string] ?? ENDERECO_NA_PAGINA.bairro}</urbi-prosa>
        </urbi-stack>
      </urbi-card>
      <urbi-card titulo="Descrição" icone="fa-solid fa-align-left">
        <urbi-stack>
          ${im.descricao
            ? html`<urbi-prosa pre>${im.descricao}</urbi-prosa>
                <urbi-prosa papel="dica">${im.descricao.length} caracteres${im.descricao.length < 400 ? ' (com 400 ou mais o anúncio ganha pontos)' : ''}</urbi-prosa>`
            : html`<urbi-prosa papel="dica">Sem descrição.</urbi-prosa>`}
          <urbi-linha quebrar>
            ${this.ia.conteudo
              ? html`<urbi-botao variante="secundario" icone="fa-solid fa-wand-magic-sparkles" ?carregando=${this.escrevendo} @click=${() => this.escreverComIa()}>Melhorar com IA</urbi-botao>`
              : nothing}
            <urbi-botao variante="fantasma" icone="fa-solid fa-pen" @click=${() => this.editarDescricao()}>Editar descrição</urbi-botao>
          </urbi-linha>
        </urbi-stack>
      </urbi-card>`;
  }

  /** Uma linha por envio (quem recebeu duas vezes aparece duas) e, depois, uma por pessoa que só reagiu numa seleção. */
  private enviadoEReacoes(f: Ficha) {
    const reacao = new Map((f.interessados ?? []).filter((i) => i.origem === 'selecao').map((i) => [i.contato_id, i]));
    const envios = (this.envios ?? []).map((e) => {
      const cliques = Number(e.cliques) || 0;
      const r = reacao.get(Number(e.contato_id));
      reacao.delete(Number(e.contato_id));
      return {
        contato_id: Number(e.contato_id),
        nome: (e.contato_nome as string) ?? 'Cliente',
        apoio: `Enviado em ${diaMes(e.enviado_em)}. ${cliques ? `Abriu o link ${plural(cliques, 'vez', 'vezes')}.` : 'Ainda não abriu.'}${r ? ` Na seleção: ${r.situacao}.` : ''}`,
      };
    });
    return [...envios, ...[...reacao.values()].map((r) => ({ contato_id: r.contato_id, nome: r.nome, apoio: `Recebeu numa seleção: ${r.situacao}.` }))];
  }

  private readonly abrirCliente = (e: CustomEvent) => {
    const id = Number((e.detail.item as Linha).contato_id);
    if (id) irParaComQuery(`/clientes/${id}`);
  };

  private interessados(f: Ficha) {
    const { visitas, negocios } = f;
    const enviados = this.enviadoEReacoes(f);
    const enviosNoTeto = (this.envios?.length ?? 0) >= TETO_LINHAS;
    // O corte da rota não diz o que ficou de fora (negócios, reações ou pessoas): sem o teto dos envios, o total
    // daqui pode estar incompleto, e o título fica sem contagem.
    const totalIncerto = this.envios === null || (!!f.interessados_truncado && !enviosNoTeto);
    const totalNegocios = Math.max(this.contexto?.numeros.negocios ?? 0, negocios.length);
    const situacaoDe = new Map((f.interessados ?? []).filter((i) => i.origem === 'negocio').map((i) => [i.contato_id, i]));
    return html`
      <urbi-card titulo="Clientes que combinam" icone="fa-solid fa-user-check">${this.combinam()}</urbi-card>
      <urbi-card titulo=${totalIncerto ? 'Enviado a' : comContagem('Enviado a', enviados.length, enviosNoTeto)} icone="fa-solid fa-paper-plane">
        <urbi-stack>
          ${this.envios === null ? estadoErro({ mensagem: 'Não foi possível carregar os envios agora.', aoTentar: () => void this.carregar() }) : nothing}
          ${f.interessados_truncado ? html`<urbi-prosa papel="dica">Podem faltar nesta lista reações feitas em seleções.</urbi-prosa>` : nothing}
          ${enviados.length
            ? html`<urbi-lista separador clicavel .itens=${enviados} .render_item=${(e: (typeof enviados)[number]) => linha(pessoa(e.nome), e.nome, e.apoio)} @urbi:lista-click=${this.abrirCliente}></urbi-lista>`
            : this.envios === null
              ? nothing
              : html`<urbi-prosa papel="dica">${`Ainda não foi enviado a nenhum cliente${f.interessados_truncado ? '' : ', e ninguém reagiu a ele numa seleção'}.`}</urbi-prosa>`}
        </urbi-stack>
      </urbi-card>
      <urbi-card titulo=${comContagem('Visitas', visitas.length, visitas.length >= TETO_LINHAS)} icone="fa-solid fa-door-open">
        ${visitas.length
          ? html`<urbi-lista separador clicavel .itens=${visitas} .render_item=${(v: Linha) => {
              const s = STATUS_VISITA[v.status as string];
              const retorno = v.feedback_em
                ? `${v.feedback_nota ? `Nota ${v.feedback_nota}/5. ` : ''}${v.feedback_texto ?? ''}${v.compartilhar_com_proprietario ? '' : ' (não compartilhar com o proprietário)'}`.trim()
                : 'Sem retorno registrado.';
              return linha(pessoa(v.contato_nome), `${diaEHora(v.quando)}${v.contato_nome ? ` · ${v.contato_nome}` : ''}`, retorno, s ? html`<urbi-badge cor=${s.cor}>${s.rotulo}</urbi-badge>` : nothing);
            }} @urbi:lista-click=${this.abrirCliente}></urbi-lista>`
          : html`<urbi-prosa papel="dica">Nenhuma visita. Agende pela ficha do cliente, escolhendo este imóvel.</urbi-prosa>`}
      </urbi-card>
      <urbi-card titulo=${comContagem('Negócios', totalNegocios, !this.contexto && negocios.length >= TETO_LINHAS)} icone="fa-solid fa-handshake">
        ${negocios.length && totalNegocios > negocios.length ? html`<urbi-prosa papel="dica">${`Mostrando ${negocios.length} de ${totalNegocios}.`}</urbi-prosa>` : nothing}
        ${negocios.length
          ? html`<urbi-lista separador .itens=${negocios} .render_item=${(n: Linha) => {
              const c = situacaoDe.get(Number(n.contato_id));
              return linha(pessoa(c?.nome ?? n.titulo), n.titulo ?? c?.nome ?? 'Negócio', [c && c.nome !== n.titulo ? c.nome : null, n.ganho_em ? 'Fechou' : n.perdido_em ? 'Perdeu' : (n.etapa_nome ?? c?.situacao)].filter(Boolean).join(' · '),
                html`<urbi-botao pequeno variante="secundario" ariaLabel=${`Abrir ${n.titulo ?? 'o negócio'}`} href=${urbiVerso.href(`/clientes/${n.contato_id}`)}>Abrir</urbi-botao>`);
            }}></urbi-lista>`
          : html`<urbi-prosa papel="dica">Nenhum negócio ligado a este imóvel.</urbi-prosa>`}
      </urbi-card>`;
  }

  private combinam() {
    const c = this.contexto;
    if (!c) return this.semContexto('os clientes que combinam');
    if (!c.combinam.length) return html`<urbi-prosa papel="dica">Nenhum comprador com perfil de busca que combine (tipo, região, preço, quartos, vagas ou área).</urbi-prosa>`;
    return html`<urbi-stack>
      ${c.anunciavel ? nothing : html`<urbi-prosa papel="dica">Para enviar este imóvel, ele precisa estar ativo ou reservado, com autorização de venda assinada e vigente.</urbi-prosa>`}
      <urbi-lista separador .itens=${c.combinam} .render_item=${(p: Contexto['combinam'][number]) => {
        const temperatura = TEMPERATURA[p.temperatura as keyof typeof TEMPERATURA]?.rotulo;
        return linha(pessoa(p.nome), p.nome, [temperatura, `${temperatura ? 'combina' : 'Combina'} em ${emFrase(p.motivos)}`].filter(Boolean).join(' · '),
          c.anunciavel
            ? html`<urbi-botao pequeno variante="secundario" ariaLabel=${`Enviar a ${p.nome}`} ?carregando=${this.enviandoA === p.id} ?desabilitado=${this.enviadoA.has(p.id)}
                @click=${() => void this.enviarA(p)}>${this.enviadoA.has(p.id) ? 'Enviado' : 'Enviar'}</urbi-botao>`
            : nothing);
      }}></urbi-lista>
    </urbi-stack>`;
  }

  /** Só o corretor vê: nada daqui vai à Página, às seleções nem ao cliente. */
  private reservado(f: Ficha) {
    const im = f.imovel;
    return html`
      ${soVoceVe('Nada desta aba vai para a Página, para as seleções nem para o cliente.')}
      <urbi-card titulo="Proprietário" icone="fa-solid fa-user-tie">
        <urbi-stack>
          ${im.proprietario_nome ? par('Nome', im.proprietario_nome) : html`<urbi-prosa papel="dica">Não informado. Escolha o proprietário nos dados do imóvel.</urbi-prosa>`}
          <urbi-linha justificar="fim">
            ${im.proprietario_id
              ? html`<urbi-botao pequeno variante="texto" href=${urbiVerso.href(`/clientes/${im.proprietario_id}`)}>Abrir o contato</urbi-botao>`
              : html`<urbi-botao pequeno variante="texto" @click=${() => void this.editar()}>Informar o proprietário</urbi-botao>`}
          </urbi-linha>
        </urbi-stack>
      </urbi-card>
      ${this.cartaoAutorizacao(f)}
      ${this.cartaoMandato()}`;
  }

  private cartaoAutorizacao(f: Ficha) {
    const todas = f.autorizacoes;
    const a = todas.find((x) => x.vigente) ?? autorizacaoAberta(todas) ?? todas.find((x) => x.situacao !== 'revogada') ?? todas[0] ?? null;
    if (!a) {
      return html`<urbi-card titulo="Autorização de venda" icone="fa-solid fa-file-signature">
        <urbi-stack>
          <urbi-prosa papel="dica">Sem autorização. Para anunciar, registre a autorização e anexe o documento assinado.</urbi-prosa>
          <urbi-linha><urbi-botao icone="fa-solid fa-plus" @click=${() => void this.novaAutorizacao()}>Registrar</urbi-botao></urbi-linha>
        </urbi-stack>
      </urbi-card>`;
    }
    const outras = todas.filter((x) => x !== a);
    // Uma renovação ainda por assinar não pode ficar escondida atrás da vigente.
    const mostrarOutras = this.outrasAbertas || !!autorizacaoAberta(outras);
    const s = SITUACAO_AUTORIZACAO[a.situacao_efetiva] ?? { rotulo: a.situacao_efetiva, cor: 'padrao' };
    const documento = f.midias.find((m) => Number(m.id) === Number(a.documento_midia_id));
    const pct = Number(a.comissao_pct);
    const permite = [a.permite_parceria ? 'parceria' : null, a.permite_portais ? 'portais' : null, a.permite_placa ? 'placa' : null].filter((x): x is string => !!x);
    // Só vencidas ou revogadas: o próximo passo é registrar outra, e ele fica à vista.
    const soPassadas = todas.every((x) => ['vencida', 'revogada'].includes(x.situacao_efetiva));
    const porAssinar = (x: Linha) => ['rascunho', 'enviada'].includes(x.situacao);
    return html`<urbi-card titulo="Autorização de venda" icone="fa-solid fa-file-signature">
      <urbi-stack>
        <urbi-linha alinhar="centro" quebrar>
          <urbi-badge cor=${s.cor}>${s.rotulo}</urbi-badge>
          <urbi-prosa papel="secundario" inline>${a.vigente ? `Vigente até ${data(a.fim)}.` : 'Nenhuma assinada e vigente: o imóvel não pode ser publicado.'}</urbi-prosa>
        </urbi-linha>
        <urbi-grid min="170px" gap="12px">
          ${par('Vigência', `${data(a.inicio)} a ${data(a.fim)}`)}
          ${par('Exclusividade', a.exclusiva ? 'Sim' : 'Não')}
          ${par('Preço autorizado', reais(a.preco_autorizado_c))}
          ${par('Comissão', `${pct.toLocaleString('pt-BR')}% · ${reais(Math.round((Number(a.preco_autorizado_c) * pct) / 100))} prevista`)}
          ${permite.length ? par('O proprietário permite', emFrase(permite)) : nothing}
          ${a.proprietario_nome && a.proprietario_nome !== f.imovel.proprietario_nome ? par('Quem assina', a.proprietario_nome) : nothing}
        </urbi-grid>
        <urbi-linha alinhar="centro" quebrar>
          ${soPassadas ? html`<urbi-botao icone="fa-solid fa-plus" @click=${() => void this.novaAutorizacao()}>Registrar</urbi-botao>` : nothing}
          ${porAssinar(a)
            ? html`<urbi-botao icone="fa-solid fa-signature" @click=${() => void this.assinar(a)}>Marcar assinada</urbi-botao>`
            : documento?.url
              ? html`<urbi-visualizador-arquivo rotulo="Ver a autorização" url=${documento.url} nome=${documento.legenda ?? 'Autorização de venda'} mime=${documento.tipo === 'foto' ? 'image/jpeg' : ''}></urbi-visualizador-arquivo>`
              : nothing}
          ${mais(
            [
              { rotulo: 'Anexar o documento assinado', icone: 'fa-solid fa-paperclip', aoEscolher: () => this.irParaSecao('arquivos') },
              ...(outras.length && !mostrarOutras ? [{ rotulo: 'Ver as anteriores', icone: 'fa-solid fa-clock-rotate-left', aoEscolher: () => void (this.outrasAbertas = true) }] : []),
              ...(soPassadas ? [] : [{ rotulo: 'Registrar outra', icone: 'fa-solid fa-plus', aoEscolher: () => void this.novaAutorizacao() }]),
              ...(a.situacao !== 'revogada' ? [{ rotulo: 'Revogar', icone: 'fa-solid fa-ban', perigo: true, aoEscolher: () => void this.revogar(a) }] : []),
            ],
            'Mais ações da autorização',
          )}
        </urbi-linha>
        ${mostrarOutras && outras.length
          ? html`<urbi-lista separador .itens=${outras} .render_item=${(x: Linha) => {
              const sx = SITUACAO_AUTORIZACAO[x.situacao_efetiva] ?? { rotulo: x.situacao_efetiva, cor: 'padrao' };
              return linha(nothing, `${data(x.inicio)} a ${data(x.fim)}`,
                [x.exclusiva ? 'exclusiva' : 'sem exclusividade', `${Number(x.comissao_pct).toLocaleString('pt-BR')}%`, reais(x.preco_autorizado_c), x.proprietario_nome, x.permite_parceria ? 'aceita parceria' : null, x.permite_portais ? 'portais' : null, x.permite_placa ? 'placa' : null].filter(Boolean).join(' · '),
                html`<urbi-badge cor=${sx.cor}>${sx.rotulo}</urbi-badge>
                  ${mais(
                    [
                      ...(porAssinar(x) ? [{ rotulo: 'Marcar assinada', icone: 'fa-solid fa-signature', aoEscolher: () => void this.assinar(x) }] : []),
                      ...(x.situacao !== 'revogada' ? [{ rotulo: 'Revogar', icone: 'fa-solid fa-ban', perigo: true, aoEscolher: () => void this.revogar(x) }] : []),
                    ],
                    `Ações da autorização de ${data(x.inicio)}`,
                  )}`);
            }}></urbi-lista>`
          : nothing}
      </urbi-stack>
    </urbi-card>`;
  }

  /**
   * O que o proprietário aceita: o mandato da negociação em andamento deste imóvel. Alvo e mínimo começam escondidos.
   * Sem negociação, o cartão não aparece.
   */
  private cartaoMandato() {
    const n = this.negociacao;
    if (!n) return nothing;
    const m = n.mandato;
    const dinheiro = (c: number) => reaisCurto(c) ?? 'Não informado';
    const valor = (c: number) => (this.valoresAbertos ? dinheiro(c) : '••••••');
    return html`<urbi-card titulo="O que o proprietário aceita" icone="fa-solid fa-file-shield">
      <urbi-stack>
        ${m
          ? html`<urbi-grid min="170px" gap="12px">
              ${par('Preço pedido', dinheiro(m.preco_pedido_c))}
              ${par('Alvo', valor(m.alvo_c))}
              ${par('Mínimo aceito', valor(m.recuo_c))}
              ${m.rodadas_max ? par('Rodadas e passo', `${plural(Number(m.rodadas_max), 'rodada', 'rodadas')} · passo de até ${Math.round(Number(m.passo_max_pct) * 100)}%`) : nothing}
            </urbi-grid>`
          : html`<urbi-prosa papel="dica">Há uma negociação deste imóvel sem mandato: sem ele, o Negociador não age.</urbi-prosa>`}
        <urbi-prosa papel="secundario">${n.contato_nome ? `Da negociação com ${n.contato_nome}. ` : ''}Só você e o Negociador veem. O cliente nunca vê.</urbi-prosa>
        <urbi-linha alinhar="centro" quebrar>
          ${m ? nothing : html`<urbi-botao icone="fa-solid fa-plus" @click=${() => (this.editandoMandato = true)}>Definir mandato</urbi-botao>`}
          <urbi-botao variante="secundario" icone="fa-solid fa-arrow-right" @click=${() => abrirNegociacao(n.id)}>Abrir o negócio</urbi-botao>
          ${m
            ? html`<urbi-botao variante="fantasma" icone=${this.valoresAbertos ? 'fa-regular fa-eye-slash' : 'fa-regular fa-eye'} @click=${() => (this.valoresAbertos = !this.valoresAbertos)}>${this.valoresAbertos ? 'Esconder os valores' : 'Mostrar os valores'}</urbi-botao>
                ${mais([{ rotulo: 'Editar mandato', icone: 'fa-solid fa-pen', aoEscolher: () => void (this.editandoMandato = true) }], 'Mais ações do mandato')}`
            : nothing}
        </urbi-linha>
        ${this.editandoMandato
          ? html`<pc-mandato-modal .negociacaoId=${n.id} .imovelId=${this.imovelId} .atual=${m} .cliente=${n.contato_nome || 'Cliente'} .conduzidaPor=${n.conduzida_por} .negociadorId=${Number(n.negociador_usuario_id) || 0}
              .aoFechar=${(salvou: boolean) => {
                this.editandoMandato = false;
                if (salvou) void this.lerMandato();
              }}></pc-mandato-modal>`
          : nothing}
      </urbi-stack>
    </urbi-card>`;
  }

  private arquivos(f: Ficha) {
    const fotos = f.midias.filter((m) => m.tipo === 'foto');
    const documentos = f.midias.filter((m) => m.tipo === 'documento');
    const outros = f.midias.filter((m) => m.tipo !== 'foto' && m.tipo !== 'documento');
    return html`
      <urbi-seletor-arquivo label="Fotos, vídeos e documentos" drop multiplo accept="image/jpeg,image/png,image/webp,video/mp4,application/pdf" ?desabilitado=${!!this.enviando}
        dica="Fotos (JPG, PNG, WEBP), vídeo MP4 ou PDF, até 25 MB cada."
        @urbi:seletor-arquivo-change=${(e: CustomEvent) => this.enviarArquivos(e)}></urbi-seletor-arquivo>
      ${this.enviando ? html`<urbi-prosa papel="secundario">${this.enviando}</urbi-prosa>` : nothing}
      <urbi-card titulo=${`Fotos · ${fotos.length}`} icone="fa-regular fa-images">
        <urbi-stack>
          ${fotos.length
            ? html`<urbi-linha justificar="entre" alinhar="centro" quebrar>
                  <urbi-prosa papel="secundario">${plural(f.fotos_publicas, 'aparece', 'aparecem')} no anúncio. A primeira é a capa.</urbi-prosa>
                  ${this.ia.fotos
                    ? html`<urbi-botao pequeno variante="secundario" icone="fa-solid fa-wand-magic-sparkles"
                        @click=${() => this.tentar('Não foi possível ordenar', () => enviar('POST', `/imoveis/${this.imovelId}/midias/ordem-sugerida`, {}))}>Ordem sugerida</urbi-botao>`
                    : nothing}
                </urbi-linha>
                ${this.listaDeArquivos(fotos)}`
            : html`<urbi-prosa papel="dica">Nenhuma foto. Comece por elas: com 8 ou mais o anúncio ganha pontos de qualidade.</urbi-prosa>`}
        </urbi-stack>
      </urbi-card>
      ${outros.length ? html`<urbi-card titulo=${`Vídeos e plantas · ${outros.length}`} icone="fa-solid fa-film">${this.listaDeArquivos(outros)}</urbi-card>` : nothing}
      <urbi-card titulo=${`Documentos · ${documentos.length}`} icone="fa-regular fa-file-lines">
        <urbi-stack>
          ${soVoceVe('Documento nunca aparece no anúncio.')}
          ${documentos.length ? this.listaDeArquivos(documentos) : html`<urbi-prosa papel="dica">Nenhum documento. É aqui que entra a autorização de venda assinada.</urbi-prosa>`}
        </urbi-stack>
      </urbi-card>`;
  }

  private conteudo() {
    const f = this.ficha;
    if (!f) return this.falha ? estadoDaFalha(this.falha, () => void this.carregar()) : estadoCarregando('Carregando o imóvel…');
    const aba = { geral: this.visaoGeral, interessados: this.interessados, reservado: this.reservado, arquivos: this.arquivos }[this.secao] ?? this.visaoGeral;
    return html`${this.falha ? estadoErro({ mensagem: 'Não foi possível atualizar a ficha.', aoTentar: () => void this.carregar() }) : nothing}${aba.call(this, f)}`;
  }

  render() {
    return html`<urbi-abas formato-desktop="abas" .abas=${[...ABAS_FICHA]} ativa=${this.secao} @urbi:aba-selecionar=${(e: CustomEvent) => this.irParaSecao(e.detail?.id)}>
      ${keyed(this.secao, html`<urbi-hospedeiro slot=${this.secao}>${this.conteudo()}</urbi-hospedeiro>`)}
    </urbi-abas>`;
  }
}
