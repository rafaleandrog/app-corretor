import { LitElement, html, nothing } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import type { UrbiVersoAPI } from '@urbiverso/sdk';
import { reaisCompactos } from '../../comum/crm';
import { prazoCurto } from '../../comum/prazo';
import { chamarApi, ehContaTrocada, enviar, formularioQueSalva, gesto, mensagemDeErro, type Gesto } from '../apoio.js';
import { estadoCarregando, estadoErro } from '../estados.js';
import { fusoDaConta } from '../recursos.js';
import { diaPorExtenso, icone, linha, lista, menu, miniatura, pares, rodape } from './ficha-contato-pecas.js';
import { abrirNegociacao, diferencaDoPedido, ROTULO_ESTADO, vezDe } from './negociacoes.js';

declare const urbiVerso: UrbiVersoAPI;

type Linha = Record<string, any>;

// Cartões da ficha do cliente com a própria falha (rodada 5, #458): um que não abre não derruba os outros nem a ficha.
// Os imóveis que combinam e os documentos leem a própria rota ao entrar na tela; a negociação recebe da ficha a leitura
// que o Próximo passo também usa. A ficha é `keyed` pelo cliente, e os documentos, pelo negócio: cada elemento nasce e
// morre com um cliente e um negócio só.

abstract class CartaoQueCarrega extends LitElement {
  @state() protected falha = false;
  @state() protected ocupado = false;
  /** Só a leitura mais recente grava. */
  private pedido = 0;
  /** O gesto da visita, que a ficha entrega: trocada a conta ou o cliente em qualquer await, tudo termina em silêncio. */
  @property({ attribute: false }) vida: Gesto = gesto();

  connectedCallback() {
    super.connectedCallback();
    void this.carregar();
  }

  /** Lê a rota do cartão; o que chega depois de outra leitura, ou de o cartão sair da tela, é descartado. */
  protected abstract ler(): Promise<unknown>;
  protected abstract guardar(resposta: any): void;

  carregar = async () => {
    const meu = ++this.pedido;
    this.falha = false;
    try {
      const r = await this.vida.esperar(this.ler());
      if (meu === this.pedido && this.isConnected) this.guardar(r);
    } catch (e) {
      if (this.vida.encerrado(e) || ehContaTrocada(e) || meu !== this.pedido) return;
      console.error('[portal_corretor]', e);
      this.falha = true;
    }
  };

  /** O que a escrita devolveu: a leitura que ainda estava em voo é mais velha e não a cobre. */
  protected guardarResposta(r: unknown) {
    this.pedido++;
    this.falha = false;
    this.guardar(r);
  }

  /** Uma escrita do cartão: um envio por vez, com a recusa num alerta. */
  protected async gravar(titulo: string, fn: () => Promise<any>) {
    if (this.ocupado || !this.vida.vivo()) return;
    this.ocupado = true;
    try {
      const r = await this.vida.esperar(fn());
      this.guardarResposta(r);
    } catch (e) {
      if (this.vida.encerrado(e)) return;
      await urbiVerso.alertar({ titulo, mensagem: mensagemDeErro(e), tipo: 'erro' });
    } finally {
      if (this.vida.vivo()) this.ocupado = false;
    }
  }
}

interface QueCombina {
  id: number;
  codigo: string;
  titulo: string | null;
  bairro: string | null;
  preco_c: number | null;
  area_m2: number | null;
  motivos: string[];
  enviado_em: string | null;
}

/**
 * Imóveis que combinam com o que o cliente procura (N1). `resumido`: até três, na Visão geral; sem ele, a lista inteira.
 * Sobe `enviar` (o imóvel), `editar-perfil` e `ver-todos`: quem grava é a ficha.
 */
@customElement('pc-ficha-combinam')
export class PcFichaCombinam extends CartaoQueCarrega {
  @property({ type: Number }) contatoId = 0;
  @property({ type: Boolean }) resumido = false;
  /** Muda quando a ficha gravou um envio ou o que o cliente procura: relê. */
  @property({ type: Number }) versao = 0;
  /** O imóvel cujo envio está em voo. */
  @property({ type: Number }) enviando: number | null = null;
  @state() private dados: { itens: QueCombina[]; perfil_vazio: boolean; truncado: boolean } | null = null;

  /** Enviados cuja data ainda não chegou na lista: o botão segue ocupado até uma leitura dar certo, senão um segundo toque grava outro envio. */
  private aReler = new Set<number>();

  willUpdate(mudou: Map<string, unknown>) {
    const enviado = this.enviando ?? (mudou.get('enviando') as number | null | undefined);
    if (mudou.has('versao') && mudou.get('versao') !== undefined && enviado) this.aReler.add(enviado);
  }

  updated(mudou: Map<string, unknown>) {
    if (mudou.has('versao') && mudou.get('versao') !== undefined) void this.carregar();
  }

  protected ler() {
    return chamarApi(`/contatos/${this.contatoId}/imoveis-que-combinam`);
  }

  protected guardar(r: any) {
    this.aReler.clear();
    this.dados = { itens: r?.itens ?? [], perfil_vazio: !!r?.perfil_vazio, truncado: !!r?.truncado };
  }

  private avisar(nome: string, detail?: unknown) {
    this.dispatchEvent(new CustomEvent(nome, { detail }));
  }

  private imovel = (i: QueCombina) => linha({
    inicio: miniatura(),
    titulo: [i.titulo ?? i.codigo, i.bairro].filter(Boolean).join(' · '),
    apoio: [i.preco_c ? reaisCompactos(i.preco_c) : 'Preço sob consulta', i.area_m2 ? `${Number(i.area_m2).toLocaleString('pt-BR')} m²` : '', `combina em ${new Intl.ListFormat('pt-BR').format(i.motivos)}`].filter(Boolean).join(' · '),
    fim: i.enviado_em
      ? html`<urbi-prosa papel="secundario" inline>enviado em ${diaPorExtenso(i.enviado_em, fusoDaConta())}</urbi-prosa>`
      : html`<urbi-botao variante="secundario" ariaLabel=${`Enviar ${i.titulo ?? i.codigo}`} ?carregando=${this.enviando === i.id || this.aReler.has(i.id)} ?desabilitado=${this.enviando !== null && this.enviando !== i.id} @click=${() => this.aReler.has(i.id) || this.avisar('enviar', i)}>Enviar</urbi-botao>`,
  });

  private corpo() {
    if (this.falha) return estadoErro({ mensagem: 'Não foi possível ler os imóveis que combinam.', aoTentar: this.carregar });
    const d = this.dados;
    if (!d) return estadoCarregando('Procurando imóveis…');
    if (d.perfil_vazio) {
      return html`<urbi-prosa papel="secundario">Diga o que a pessoa procura para ver os imóveis que combinam.</urbi-prosa>
        ${rodape('Editar o que procura', () => this.avisar('editar-perfil'))}`;
    }
    if (!d.itens.length) {
      return html`<urbi-prosa papel="secundario">Nenhum imóvel seu, anunciado e com autorização vigente, bate com o que a pessoa procura hoje.</urbi-prosa>
        ${rodape('Editar o que procura', () => this.avisar('editar-perfil'))}`;
    }
    if (this.resumido) return html`${lista(d.itens.slice(0, 3), this.imovel)}${rodape('Ver na aba Imóveis', () => this.avisar('ver-todos'))}`;
    const n = d.itens.length;
    return html`<urbi-prosa papel="secundario">${n === 1 ? '1 imóvel seu bate' : `${n} imóveis seus batem`} com o que a pessoa procura.${d.truncado ? ' Há mais: afine o que ela procura para ver os melhores.' : ''}</urbi-prosa>
      ${lista(d.itens, this.imovel)}`;
  }

  render() {
    return html`<urbi-card titulo=${this.resumido ? 'Imóveis que combinam' : 'Combinam com o que procura'} icone="fa-solid fa-wand-magic-sparkles">${this.corpo()}</urbi-card>`;
  }
}

const QUEM_NEGOCIA: Record<string, string> = { ia: 'Negociador', humano: 'Negociador humano', corretor: 'Você' };
const VEZ: Record<string, string> = { voce: 'Você', negociador: 'Negociador', corretor: 'Você', cliente: 'Cliente', proprietario: 'Proprietário' };
const encerrada = (n: Linha) => n.estado === 'ganha' || n.estado === 'perdida';

/** A negociação do cliente: a última oferta, de quem é a vez e quem negocia. Nada do mandato (a rota nem o devolve). Sobe `tentar` e `nova-proposta`: quem lê e grava é a ficha. */
@customElement('pc-ficha-negociacao')
export class PcFichaNegociacao extends LitElement {
  @property() nome = '';
  /** A leitura da ficha (`/negociacoes?contato_id=`); `null` enquanto não chega. */
  @property({ attribute: false }) linhas: Linha[] | null = null;
  @property({ type: Boolean }) falha = false;

  private nova = () => void this.dispatchEvent(new CustomEvent('nova-proposta'));

  private vez(n: Linha): string {
    const vez = vezDe(n as { estado: string; conduzida_por: string }, false);
    if (!vez) return ROTULO_ESTADO[n.estado] ?? String(n.estado);
    const p = prazoCurto(n.proposta_vale_ate, { fuso: fusoDaConta(), vencido: 'proposta vencida' });
    return `${VEZ[vez]}${p ? ` · ${p.quando === 'vencido' ? p.texto : `vale até ${p.texto}`}` : ''}`;
  }

  /** A em andamento (a mais recente), aberta em pares; as outras, uma linha cada. */
  private corpo() {
    if (this.falha) return estadoErro({ mensagem: 'Não foi possível ler as negociações.', aoTentar: () => void this.dispatchEvent(new CustomEvent('tentar')) });
    if (!this.linhas) return estadoCarregando('Carregando a negociação…');
    const n = this.linhas.find((x) => !encerrada(x)) ?? this.linhas[0];
    if (!n) {
      return html`<urbi-prosa papel="secundario">Nenhuma negociação com ${this.nome || 'este cliente'}. Quando houver uma oferta, registre em Nova proposta.</urbi-prosa>
        ${rodape('Nova proposta', this.nova)}`;
    }
    const outras = this.linhas.filter((x) => x !== n);
    // A diferença é para o preço pedido, que é público: nada do mandato.
    const oferta = (x: Linha) =>
      x.ultima_oferta_c
        ? [reaisCompactos(Number(x.ultima_oferta_c)), x.rodadas ? `rodada ${x.rodadas}` : '', diferencaDoPedido(x.ultima_oferta_c, x.preco_pedido_c)].filter(Boolean).join(' · ')
        : 'Sem oferta';
    const imovel = (x: Linha) => String(x.imovel_titulo ?? x.imovel_codigo ?? x.codigo ?? 'Negociação');
    return html`${pares([
        ['Imóvel', imovel(n)],
        ['Última oferta', oferta(n)],
        ['A vez é de', this.vez(n)],
        ['Quem negocia', n.conduzida_por === 'humano' && n.negociador_nome ? n.negociador_nome : (QUEM_NEGOCIA[n.conduzida_por] ?? '—')],
      ])}
      ${outras.length
        ? lista(outras, (x: Linha) => linha({
            titulo: imovel(x), apoio: `${oferta(x)} · ${this.vez(x)}`,
            fim: html`<urbi-botao variante="texto" ariaLabel=${`Abrir a negociação ${imovel(x)}`} @click=${() => abrirNegociacao(Number(x.id))}>Abrir</urbi-botao>`,
          }))
        : nothing}
      <urbi-linha justificar="fim" quebrar>
        <urbi-botao variante="texto" @click=${this.nova}>Nova proposta</urbi-botao>
        <urbi-botao variante="texto" @click=${() => abrirNegociacao(Number(n.id))}>Abrir a negociação</urbi-botao>
      </urbi-linha>`;
  }

  render() {
    return html`<urbi-card titulo="Negociação" icone="fa-solid fa-scale-balanced">${this.corpo()}</urbi-card>`;
  }
}

interface Documento {
  id: number;
  nome: string;
  feito: boolean;
  feito_em: string | null;
}

/** Os documentos do negócio (`/negocios/:id/documentos`): marcar, acrescentar e remover. Sem anexo e sem pedido ao cliente. */
@customElement('pc-ficha-documentos')
export class PcFichaDocumentos extends CartaoQueCarrega {
  @property({ type: Number }) negocioId = 0;
  /** O nome do negócio no título, quando o cliente tem mais de um. */
  @property() negocio = '';
  @state() private dados: { feitos: number; total: number; itens: Documento[] } | null = null;

  protected ler() {
    return chamarApi(`/negocios/${this.negocioId}/documentos`);
  }

  protected guardar(r: any) {
    this.dados = { feitos: Number(r?.feitos ?? 0), total: Number(r?.total ?? 0), itens: r?.itens ?? [] };
  }

  private marcar(d: Documento, feito: boolean) {
    return this.gravar('Não foi possível salvar o documento', () => enviar('PATCH', `/negocios/${this.negocioId}/documentos/${d.id}`, { feito }));
  }

  private acrescentar = async () => {
    try {
      const r = await formularioQueSalva({
        titulo: 'Acrescentar documento',
        campos: [{ nome: 'nome', tipo: 'texto', rotulo: 'Nome do documento', obrigatorio: true, placeholder: 'Ex.: comprovante de renda' }],
        rotuloConfirmar: 'Acrescentar',
        gesto: this.vida,
        aviso: null,
        salvar: (v) => enviar('POST', `/negocios/${this.negocioId}/documentos`, { nome: v.nome }),
      });
      if (r && this.vida.vivo()) this.guardarResposta(r);
    } catch (e) {
      if (!this.vida.encerrado(e)) throw e;
    }
  };

  private async remover(d: Documento) {
    try {
      const ok = await this.vida.esperar(urbiVerso.confirmar({ titulo: 'Remover documento', mensagem: `"${d.nome}" sai da lista deste negócio.`, rotuloConfirmar: 'Remover', perigo: true }));
      if (!ok) return;
    } catch (e) {
      if (this.vida.encerrado(e)) return;
      throw e;
    }
    await this.gravar('Não foi possível remover', () => enviar('PATCH', `/negocios/${this.negocioId}/documentos/${d.id}/remover`));
  }

  private documento = (d: Documento) => linha({
    inicio: icone(d.feito ? 'fa-solid fa-check' : 'fa-regular fa-file-lines'),
    titulo: d.nome,
    apoio: d.feito ? `Recebido em ${diaPorExtenso(d.feito_em, fusoDaConta())}` : 'Ainda não recebido',
    fim: html`<urbi-badge cor=${d.feito ? 'sucesso' : 'alerta'}>${d.feito ? 'Recebido' : 'Falta'}</urbi-badge>
      ${d.feito ? nothing : html`<urbi-botao variante="secundario" ariaLabel=${`Marcar ${d.nome} como recebido`} ?desabilitado=${this.ocupado} @click=${() => this.marcar(d, true)}>Marcar recebido</urbi-botao>`}
      ${menu(`Mais ações de ${d.nome}`, [
        ...(d.feito ? [{ rotulo: 'Voltar para "Falta"', icone: 'fa-solid fa-rotate-left', aoEscolher: () => void this.marcar(d, false) }] : []),
        { rotulo: 'Remover', icone: 'fa-solid fa-trash', perigo: true, aoEscolher: () => void this.remover(d) },
      ])}`,
  });

  private corpo() {
    if (this.falha) return estadoErro({ mensagem: 'Não foi possível ler os documentos.', aoTentar: this.carregar });
    const d = this.dados;
    if (!d) return estadoCarregando('Carregando os documentos…');
    return html`<urbi-prosa papel="secundario">${d.total ? `${d.feitos} de ${d.total} ${d.total === 1 ? 'recebido' : 'recebidos'}.` : 'Nenhum documento nesta lista. Acrescente o que falta receber.'}</urbi-prosa>
      ${d.itens.length ? lista(d.itens, this.documento) : nothing}
      ${rodape('Acrescentar documento', () => void this.acrescentar())}`;
  }

  render() {
    return html`<urbi-card titulo=${this.negocio ? `Documentos · ${this.negocio}` : 'Documentos'} icone="fa-regular fa-folder-open">${this.corpo()}</urbi-card>`;
  }
}
