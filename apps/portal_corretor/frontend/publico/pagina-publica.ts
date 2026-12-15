import { LitElement, html, nothing } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import type { UrbiVersoAPI } from '@urbiverso/sdk';
import type { Bloco, FaixaPreco, FiltrosBusca } from '../../comum/pagina';
import { avisoPrivacidade, FAIXAS_PRECO, filtrarCartoes, linkWhatsapp, opcoesDeFiltro, temFiltro } from '../../comum/pagina';
import { iniciais } from '../../comum/portal-cliente';
import { enderecoEmTexto } from '../../comum/imoveis';
import { ROTULO_TIPO_IMOVEL } from '../apoio';
import { estiloMiami } from './estilo-miami';
import { iconeBusca, iconeFiltros, iconeWhatsapp, iconesImovel } from './icones';
import { avisoAtendente } from '../../comum/atendente';
import './atendente';
import type { AtendentePagina } from './atendente';

declare const urbiVerso: UrbiVersoAPI;

interface PaginaPublica {
  endereco: string;
  nome: string;
  creci: string | null;
  telefone: string | null;
  cor: string;
  /** Guardado com a página, mas sem efeito: toda página pública usa o modelo Miami (decisão do dono, 15/12/2026). */
  tema_visual?: string | null;
  /** Foto do corretor (Ajustes › Conta e marca), já como URL assinada; página publicada antes do B9 não tem. */
  foto_url?: string | null;
  blocos: Bloco[];
  url_formulario: string | null;
  /** Medição (#292): para onde vão a visita e o toque no WhatsApp; ausente na prévia e em página antiga. */
  url_sinal?: string | null;
  /** Atendente do site (#294): só com ele ligado; na prévia, sem `url` (e sem a pílula). */
  atendente?: AtendentePagina | null;
}
interface Cartao {
  codigo: string;
  titulo: string | null;
  tipo: string;
  situacao: string;
  preco_c: number | null;
  bairro: string | null;
  cidade: string | null;
  quartos: number | null;
  area_util_m2: number | null;
  vagas: number | null;
  capa: string | null;
}

const reais = (c: number | null | undefined) => (c ? (c / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 }) : 'Preço sob consulta');
const local = (i: { bairro?: string | null; cidade?: string | null }) => [i.bairro, i.cidade].filter(Boolean).join(', ');

/**
 * Prévia no editor da Página (P09): os dados já montados pela rota autenticada `GET /pagina/previa` e o
 * bloco selecionado, que ganha contorno. Na prévia nada sai da tela: links não navegam e o formulário
 * não envia. Sem `previa`, o componente é a página pública de sempre.
 */
export interface PreviaPagina {
  pagina: PaginaPublica;
  imoveis: Cartao[];
  destacar?: Bloco['tipo'] | null;
}

// Minha Página (`/portal_corretor/p?c=<endereço>`) e ficha pública do imóvel (`…&i=<código>`), no modelo
// Miami (o único das páginas públicas, `specs/paginas_publicas.md`): barra, capa com a foto como arte, a
// fileira de números com dado real, os blocos em cartões e o rodapé. CRECI só se houver (D-93).
// Página pública: lê só a vitrine (rota GET anônima) e envia o formulário ao webhook da conta.
@customElement('pc-pagina-publica')
export class PcPaginaPublica extends LitElement {
  static styles = estiloMiami;

  @state() private pagina: PaginaPublica | null = null;
  @state() private imoveis: Cartao[] = [];
  @state() private imovel: Record<string, any> | null = null;
  @state() private estado: 'carregando' | 'pronto' | 'nao_encontrada' | 'falha' = 'carregando';
  @state() private enviando = false;
  @state() private resposta: { ok: boolean; texto: string } | null = null;
  /** Foto da ficha aberta em tela cheia (índice em `imovel.fotos`). */
  @state() private fotoAberta: number | null = null;
  /** Aviso de privacidade do rodapé aberto. */
  @state() private avisoAberto = false;
  /** Busca da lista de imóveis (#291): só na memória da página, sem gravar, sem cookie, sem mudar a URL. */
  @state() private filtros: FiltrosBusca = {};
  /** O que está no campo de busca agora; entra em `filtros.texto` 200 ms depois da última tecla. */
  @state() private textoBusca = '';
  /** Linha de seletores aberta pelo botão "Filtros" (celular). */
  @state() private filtrosAbertos = false;
  private esperaBusca: ReturnType<typeof setTimeout> | null = null;

  /** Modo prévia (editor da Página); sem ele, a página pública lida pela query. */
  @property({ attribute: false }) previa: PreviaPagina | null = null;

  private readonly params = new URLSearchParams(window.location.search);

  connectedCallback() {
    super.connectedCallback();
    if (this.previa) this.aplicarPrevia();
    else void this.carregar();
  }

  willUpdate(mudou: Map<string, unknown>) {
    if (mudou.has('previa') && this.previa) this.aplicarPrevia();
  }

  private aplicarPrevia() {
    const p = this.previa!;
    this.pagina = p.pagina;
    this.imoveis = p.imoveis;
    this.imovel = null;
    this.toggleAttribute('previa', true);
    this.estado = 'pronto';
  }

  /** Classe do bloco selecionado na prévia. */
  private destaque(...tipos: Bloco['tipo'][]) {
    return this.previa?.destacar && tipos.includes(this.previa.destacar) ? 'destacado' : '';
  }

  /** Na prévia, nenhum link sai da tela do editor. */
  private segurarLinks(e: Event) {
    if (e.composedPath().some((n) => n instanceof HTMLAnchorElement)) e.preventDefault();
  }

  private async carregar() {
    const c = this.params.get('c') ?? '';
    const i = this.params.get('i');
    if (!c) {
      this.estado = 'nao_encontrada';
      return;
    }
    try {
      if (i) {
        const r = await urbiVerso.api(`/pub/portal_corretor/vitrine/imovel?c=${encodeURIComponent(c)}&i=${encodeURIComponent(i)}`, { anonimo: true });
        this.pagina = r.pagina;
        this.imovel = r.imovel;
        document.title = `${r.imovel.titulo ?? ROTULO_TIPO_IMOVEL[r.imovel.tipo] ?? 'Imóvel'} · ${r.pagina.nome}`;
      } else {
        const r = await urbiVerso.api(`/pub/portal_corretor/vitrine/pagina?c=${encodeURIComponent(c)}`, { anonimo: true });
        this.pagina = r.pagina;
        this.imoveis = r.imoveis;
        document.title = `${r.pagina.nome} · Corretor de imóveis`;
      }
      this.estado = 'pronto';
      this.contarVisita();
    } catch (e) {
      this.estado = (e as { status?: number; codigo?: string }).status === 404 || (e as { codigo?: string }).codigo === 'NAO_ENCONTRADO' ? 'nao_encontrada' : 'falha';
    }
  }

  private origemFoco: HTMLElement | null = null;

  private async abrirFoto(n: number, origem: HTMLElement) {
    this.origemFoco = origem;
    this.fotoAberta = n;
    await this.updateComplete;
    this.renderRoot.querySelector<HTMLButtonElement>('.tela-cheia .fechar')?.focus();
  }

  private fecharFoto() {
    this.fotoAberta = null;
    // O foco volta para a foto que abriu a tela cheia.
    this.origemFoco?.focus();
  }

  /** Anterior ou próxima foto na tela cheia, em roda. */
  private passarFoto(delta: number) {
    const total = this.imovel?.fotos?.length ?? 0;
    if (this.fotoAberta === null || !total) return;
    this.fotoAberta = (this.fotoAberta + delta + total) % total;
  }

  private teclaFoto(e: KeyboardEvent) {
    if (e.key === 'Escape') this.fecharFoto();
    else if (e.key === 'ArrowRight') this.passarFoto(1);
    else if (e.key === 'ArrowLeft') this.passarFoto(-1);
  }

  private bloco(tipo: Bloco['tipo']) {
    return this.pagina?.blocos.find((b) => b.tipo === tipo);
  }

  /**
   * Bloco "Cartão do corretor" (antes "WhatsApp e Instagram") ligado (#234). A página publicada só traz os blocos ativos: sem ele,
   * o botão do WhatsApp sai da capa e das fichas, e o Instagram some.
   */
  private contato() {
    const b = this.bloco('contato');
    return b && b.ativo !== false ? b : null;
  }

  private urlImovel(codigo: string) {
    return `/portal_corretor/p?c=${encodeURIComponent(this.pagina!.endereco)}&i=${encodeURIComponent(codigo)}`;
  }

  private async enviar(ev: Event) {
    ev.preventDefault();
    if (this.previa) return;
    const form = ev.target as HTMLFormElement;
    const campos = new FormData(form);
    const corpo: Record<string, unknown> = { consentimento: campos.get('consentimento') === 'sim' };
    // Campo vazio não vai: o webhook valida o tipo e recusa `null`.
    for (const k of ['nome', 'telefone', 'email', 'mensagem', 'site']) {
      const v = String(campos.get(k) ?? '').trim();
      if (v) corpo[k] = v;
    }
    if (this.imovel) corpo.imovel_codigo = this.imovel.codigo;
    this.enviando = true;
    this.resposta = null;
    try {
      const r = await fetch(this.pagina!.url_formulario!, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) });
      const dados = await r.json().catch(() => ({}));
      if (r.ok) {
        this.resposta = { ok: true, texto: 'Recebido! O corretor vai falar com você em breve.' };
        form.reset();
      } else {
        const detalhes = Array.isArray(dados.detalhes) ? dados.detalhes.join(' ') : '';
        this.resposta = { ok: false, texto: detalhes || dados.mensagem || 'Não foi possível enviar agora. Tente de novo em instantes.' };
      }
    } catch {
      this.resposta = { ok: false, texto: 'Sem conexão. Tente de novo em instantes.' };
    } finally {
      this.enviando = false;
    }
  }

  /** Formulário (bloco "Fale comigo" e a ficha): envia ao webhook da conta, que cria o lead no funil. */
  private formulario(titulo: string) {
    if (!this.pagina || (!this.pagina.url_formulario && !this.previa)) return nothing;
    return html`<section id="fale-comigo" class="cartao-mi ${this.destaque('formulario')}" aria-labelledby="titulo-formulario">
      <div class="cabeca"><h2 id="titulo-formulario">${titulo}</h2></div>
      <form @submit=${(e: Event) => this.enviar(e)}>
        <div class="dupla">
          <label>Nome <input name="nome" required maxlength="120" autocomplete="name" /></label>
          <label>WhatsApp ou telefone <input name="telefone" inputmode="tel" autocomplete="tel" maxlength="20" placeholder="(61) 99999-9999" /></label>
        </div>
        <label>E-mail <input name="email" type="email" autocomplete="email" maxlength="200" /></label>
        <label>Mensagem <textarea name="mensagem" maxlength="1000">${this.imovel ? `Tenho interesse no imóvel ${this.imovel.codigo}.` : ''}</textarea></label>
        <label class="escondido" aria-hidden="true">Site <input name="site" tabindex="-1" autocomplete="off" /></label>
        <label class="marcar"><input type="checkbox" name="consentimento" value="sim" required /> Autorizo ${this.pagina.nome} a entrar em contato comigo sobre imóveis.</label>
        ${this.resposta ? html`<div class="aviso ${this.resposta.ok ? '' : 'erro'}" role=${this.resposta.ok ? 'status' : 'alert'}>${this.resposta.texto}</div>` : nothing}
        <div><button class="botao primario" type="submit" ?disabled=${this.enviando || !!this.previa}>${this.enviando ? 'Enviando…' : 'Enviar mensagem'}</button></div>
        ${this.previa ? html`<p class="vazio">Na prévia o formulário não envia.</p>` : nothing}
      </form>
    </section>`;
  }
  /** "Quero saber mais" (M6): abre o WhatsApp do corretor citando o imóvel; sem WhatsApp, a ficha. */
  private querSaberMais(i: Cartao) {
    const contato = this.contato();
    const zap = contato && contato.whatsapp !== false ? linkWhatsapp(this.pagina!.telefone, `Olá! Quero saber mais sobre o imóvel ${i.codigo}${i.titulo ? ` (${i.titulo})` : ''}.`) : null;
    return zap
      ? html`<a class="mini" href=${zap} target="_blank" rel="noopener" @click=${() => this.abrirWhatsapp('cartao')}>Quero saber mais</a>`
      : html`<a class="mini" href=${this.urlImovel(i.codigo)}>Quero saber mais</a>`;
  }

  /** "320 m² · 4 qts · 3 vagas" (M6); o bairro e a cidade ficam na linha de cima. */
  private dadosDoCartao(i: Cartao) {
    return [
      i.area_util_m2 ? `${Number(i.area_util_m2).toLocaleString('pt-BR')} m²` : null,
      i.quartos ? `${i.quartos} qt${i.quartos > 1 ? 's' : ''}` : null,
      i.vagas ? `${i.vagas} vaga${i.vagas > 1 ? 's' : ''}` : null,
    ].filter(Boolean).join(' · ');
  }

  /**
   * Cartão do imóvel, como nos sites de imobiliária: a foto grande com o preço, o título, onde fica e os
   * números; o cartão inteiro abre a ficha, e "Quero saber mais" chama no WhatsApp.
   */
  private cartao(i: Cartao) {
    const titulo = i.titulo ?? ROTULO_TIPO_IMOVEL[i.tipo] ?? i.tipo;
    const onde = local(i);
    return html`<article class="cartao">
      <a class="ver" href=${this.urlImovel(i.codigo)} aria-label=${`Ver detalhes: ${titulo}`}>
        <div class="foto">
          ${i.capa ? html`<img src=${i.capa} alt="" loading="lazy" />` : html`<div class="sem-foto"></div>`}
          <span class="chip tipo">${ROTULO_TIPO_IMOVEL[i.tipo] ?? i.tipo}</span>
          ${i.situacao === 'reservado' ? html`<span class="chip estado">Reservado</span>` : nothing}
        </div>
        <div class="corpo">
          <div class="titulo" title=${titulo}>${titulo}</div>
          ${onde ? html`<div class="local">${onde}</div>` : nothing}
          <div class="dados">${this.dadosDoCartao(i) || i.codigo}</div>
        </div>
      </a>
      <div class="rodape"><span class="preco">${reais(i.preco_c)}</span>${this.querSaberMais(i)}</div>
    </article>`;
  }

  /**
   * O único caminho de todo link de WhatsApp da página (capa, cartões, cartão do corretor e botão fixo).
   * Hoje só deixa o link abrir (o próprio `<a target="_blank" rel="noopener">`, que funciona também nos
   * navegadores de dentro dos apps, onde `window.open` costuma ser barrado) e conta o toque (#292).
   * Na prévia, nada sai da tela (`segurarLinks`).
   */
  private abrirWhatsapp(_origem: 'capa' | 'cartao' | 'cartao_corretor' | 'fixo') {
    // Dois toques no mesmo segundo (o duplo toque) contam um.
    const agora = Date.now();
    if (agora - this.ultimoZap < 1000) return;
    this.ultimoZap = agora;
    this.sinal('whatsapp');
  }

  private ultimoZap = 0;

  /**
   * Medição da página (#292): manda só o tipo ao endereço de entrada da conta, sem esperar a resposta e
   * sem nada do visitante. Sem `url_sinal` (prévia, página publicada antes da medição) e com navegador
   * automatizado (`navigator.webdriver`) não faz nada, para visita e para WhatsApp: é o único ponto
   * por onde um sinal sai.
   */
  private sinal(tipo: 'visita' | 'whatsapp') {
    const url = this.previa ? null : this.pagina?.url_sinal;
    if (!url) return;
    if ((navigator as Navigator & { webdriver?: boolean }).webdriver === true) return;
    try {
      void fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ tipo }), keepalive: true }).catch(() => {});
    } catch {
      /* a medição nunca atrapalha a página */
    }
  }

  /**
   * Uma visita por página por aba por dia: a chave fica no `sessionStorage` (sem ele, uma por
   * carregamento). Navegador automatizado não conta (a guarda está em `sinal`).
   */
  private contarVisita() {
    if (this.previa || !this.pagina?.url_sinal) return;
    const chave = `pc-visita:${this.pagina.endereco}:${new Date().toLocaleDateString('sv-SE')}`;
    try {
      if (window.sessionStorage.getItem(chave)) return;
      window.sessionStorage.setItem(chave, '1');
    } catch {
      /* sem armazenamento: conta este carregamento */
    }
    this.sinal('visita');
  }

  /**
   * Botão fixo de WhatsApp (#291): bloco "Cartão do corretor" ligado, com WhatsApp e "Botão fixo de WhatsApp"
   * marcados, e a página com telefone. Sem o campo (página salva antes da #290) vale marcado, como a caixa
   * do editor mostra e como o `whatsapp` do mesmo bloco.
   */
  private linkFixo() {
    const contato = this.contato();
    if (!contato || contato.whatsapp_fixo === false) return null;
    return this.whatsapp(this.imovel ? `Olá! Vi o imóvel ${this.imovel.codigo} na sua página.` : 'Olá! Vi sua página e quero falar sobre imóveis.');
  }

  private botaoFixo() {
    const zap = this.linkFixo();
    if (!zap) return nothing;
    return html`<a class="zap-fixo" href=${zap} target="_blank" rel="noopener" aria-label="Falar no WhatsApp" @click=${() => this.abrirWhatsapp('fixo')}>${iconeWhatsapp()}</a>`;
  }

  /** A lista do bloco Imóveis tem busca a partir de 5 cartões. */
  private temBusca(lista: Cartao[]) {
    const bloco = this.bloco('imoveis');
    if (!bloco || bloco.ativo === false) return false;
    return lista.length >= 5;
  }

  private digitarBusca(valor: string) {
    this.textoBusca = valor;
    if (this.esperaBusca) clearTimeout(this.esperaBusca);
    this.esperaBusca = setTimeout(() => {
      this.esperaBusca = null;
      this.filtros = { ...this.filtros, texto: valor };
    }, 200);
  }

  private escolher<K extends keyof FiltrosBusca>(chave: K, valor: FiltrosBusca[K] | undefined) {
    const f = { ...this.filtros };
    if (valor === undefined) delete f[chave];
    else f[chave] = valor;
    this.filtros = f;
  }

  private limparFiltros() {
    if (this.esperaBusca) clearTimeout(this.esperaBusca);
    this.esperaBusca = null;
    this.textoBusca = '';
    this.filtros = {};
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    if (this.esperaBusca) clearTimeout(this.esperaBusca);
  }

  /**
   * Barra de busca (#291, M6b–M6f e D1): o campo, o botão "Filtros" (celular) que abre os quatro seletores em
   * 2 × 2, o contador e "Limpar filtros" só com algum filtro. No computador (a lista com 868 px ou mais, que é
   * uma janela de 900 px), tudo numa linha só, sem o botão. A largura é a da barra, não a da janela: a prévia
   * do editor é uma caixa estreita numa janela larga.
   */
  private busca(lista: Cartao[], achados: number) {
    const f = this.filtros;
    const opcoes = opcoesDeFiltro(lista);
    const ativo = temFiltro(f) || !!this.textoBusca.trim();
    const sel = (rotulo: string, valor: string | undefined, vazio: string, itens: { valor: string; rotulo: string }[], mudar: (v: string) => void) =>
      html`<select aria-label=${rotulo} class=${valor ? 'escolhido' : ''} @change=${(e: Event) => mudar((e.target as HTMLSelectElement).value)}>
        <option value="" ?selected=${!valor}>${valor ? vazio : rotulo}</option>
        ${itens.map((o) => html`<option value=${o.valor} ?selected=${valor === o.valor}>${o.rotulo}</option>`)}
      </select>`;
    return html`<div class="area-busca"><div class="busca ${this.filtrosAbertos ? 'aberta' : ''}" role="search" aria-label="Buscar imóveis">
      <div class="linha-busca">
        <label class="campo-busca">${iconeBusca()}<input type="search" aria-label="Buscar imóveis" placeholder="Bairro, código ou palavra"
          .value=${this.textoBusca} @input=${(e: Event) => this.digitarBusca((e.target as HTMLInputElement).value)} /></label>
        <button type="button" class="botao-filtros ${this.filtrosAbertos ? 'ativo' : ''}" aria-expanded=${this.filtrosAbertos ? 'true' : 'false'} aria-controls="seletores-busca"
          @click=${() => { this.filtrosAbertos = !this.filtrosAbertos; }}>${iconeFiltros()}Filtros</button>
      </div>
      <div class="seletores" id="seletores-busca">
        ${sel('Tipo', f.tipo, 'Todos', opcoes.tipos, (v) => this.escolher('tipo', v || undefined))}
        ${sel('Bairro', f.bairro, 'Todos', opcoes.bairros.map((b) => ({ valor: b, rotulo: b })), (v) => this.escolher('bairro', v || undefined))}
        ${sel('Preço', f.preco, 'Qualquer preço', FAIXAS_PRECO.map((x) => ({ valor: x.valor, rotulo: x.rotulo })), (v) => this.escolher('preco', (v || undefined) as FaixaPreco | undefined))}
        ${sel('Quartos', f.quartos ? String(f.quartos) : undefined, 'Qualquer', [1, 2, 3, 4].map((n) => ({ valor: String(n), rotulo: `${n} ou mais` })),
          (v) => this.escolher('quartos', v ? (Number(v) as 1 | 2 | 3 | 4) : undefined))}
      </div>
      <div class="situacao">
        <span class="contador" role="status">${achados === 1 ? '1 imóvel' : `${achados} imóveis`}</span>
        ${ativo ? html`<button type="button" class="link" @click=${() => this.limparFiltros()}>Limpar filtros</button>` : nothing}
      </div>
    </div></div>`;
  }

  /** WhatsApp do corretor (bloco "Cartão do corretor" ligado, botão ligado e telefone), com o texto. */
  private whatsapp(texto: string) {
    const contato = this.contato();
    return contato && contato.whatsapp !== false ? linkWhatsapp(this.pagina!.telefone, texto) : null;
  }

  /** Foto do corretor ou as iniciais, num círculo (avatar). */
  private avatar() {
    const p = this.pagina!;
    return p.foto_url ? html`<img class="avatar" src=${p.foto_url} alt=${`Foto de ${p.nome}`} />` : html`<span class="avatar" aria-hidden="true">${iniciais(p.nome)}</span>`;
  }

  /** O nome como logotipo da barra: a primeira palavra reta, o resto em itálico lima. */
  private logotipo() {
    const [primeira, ...resto] = this.pagina!.nome.trim().split(/\s+/);
    return html`<p class="logotipo">${primeira}${resto.length ? html` <i>${resto.join(' ')}</i>` : nothing}</p>`;
  }

  private linhaCreci() {
    const p = this.pagina!;
    return `Corretor de imóveis${p.creci ? ` · CRECI ${p.creci}` : ''}`;
  }

  /** Rola até uma seção da página (os atalhos da barra e "Enviar mensagem"); no formulário, o foco vai ao nome. */
  private irPara(id: string) {
    const secao = this.renderRoot.querySelector<HTMLElement>(`#${id}`);
    secao?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    if (id === 'fale-comigo') secao?.querySelector<HTMLInputElement>('input[name="nome"]')?.focus({ preventScroll: true });
  }

  private temFormulario() {
    const p = this.pagina!;
    return !!this.bloco('formulario') && (!!p.url_formulario || !!this.previa);
  }

  /** Os destaques que existem e os demais imóveis (os destaques não se repetem na lista geral, #181). */
  private listas() {
    const destaques = this.bloco('destaques');
    const emDestaque = new Set(destaques && destaques.ativo !== false ? (destaques.codigos ?? []).filter((c) => this.imoveis.some((i) => i.codigo === c)) : []);
    return { emDestaque, demais: this.imoveis.filter((i) => !emDestaque.has(i.codigo)) };
  }

  /** Para onde levam "Ver imóveis" e o atalho Imóveis: a seção de imóveis que está na página, ou nenhuma. */
  private alvoImoveis(): string | null {
    const { emDestaque, demais } = this.listas();
    const imoveis = this.bloco('imoveis');
    if (imoveis && imoveis.ativo !== false && (demais.length || !emDestaque.size)) return 'imoveis';
    return emDestaque.size ? 'destaques' : null;
  }

  /**
   * Barra do alto: o nome como logotipo, os atalhos para as seções que a página tem (só no computador) e o
   * WhatsApp (pílula no computador, círculo no celular). Na ficha, o atalho volta à página.
   */
  private barra() {
    const zap = this.whatsapp(this.imovel ? `Olá! Vi o imóvel ${this.imovel.codigo} na sua página.` : 'Olá! Vi sua página e quero falar sobre imóveis.');
    const atalhos: [string, string][] = [];
    if (!this.imovel) {
      const alvo = this.imoveis.length ? this.alvoImoveis() : null;
      if (alvo) atalhos.push([alvo, 'Imóveis']);
      if (this.bloco('sobre')?.texto) atalhos.push(['sobre', 'Sobre']);
      if (this.temFormulario()) atalhos.push(['fale-comigo', 'Contato']);
    }
    return html`<nav class="barra" aria-label="Página de ${this.pagina!.nome}">
      ${this.logotipo()}
      ${atalhos.length ? html`<div class="atalhos">${atalhos.map(([id, rotulo]) => html`<button type="button" @click=${() => this.irPara(id)}>${rotulo}</button>`)}</div>` : nothing}
      ${zap
        ? html`<a class="botao primario" href=${zap} target="_blank" rel="noopener" @click=${() => this.abrirWhatsapp('capa')}>Falar no WhatsApp</a>
            <a class="icone-zap" href=${zap} target="_blank" rel="noopener" aria-label="Falar no WhatsApp" @click=${() => this.abrirWhatsapp('capa')}>${iconeWhatsapp()}</a>`
        : nothing}
    </nav>`;
  }

  /**
   * Capa (hero): trilha mono, o nome em itálico rosa com brilho (o único da página), a frase-resumo só com dado
   * real (quantos imóveis, onde atende), o texto do bloco Apresentação e as ações. A foto do corretor vira a
   * arte à direita no computador.
   */
  private topo() {
    const p = this.pagina!;
    const zap = this.whatsapp('Olá! Vi sua página e quero falar sobre imóveis.');
    const bairros = this.bairros();
    const n = this.imoveis.length;
    const resumo = [n ? `${n} ${n === 1 ? 'imóvel à venda' : 'imóveis à venda'}` : '', bairros.length ? `Atendo em ${bairros.slice(0, 3).join(', ')}${bairros.length > 3 ? ' e região' : ''}` : '']
      .filter(Boolean).join(' · ');
    const apresentacao = this.bloco('apresentacao');
    const intro = apresentacao && apresentacao.ativo !== false ? apresentacao.texto : null;
    const alvo = n ? this.alvoImoveis() : null;
    return html`<header class="topo ${this.destaque('apresentacao')}">
      ${p.foto_url ? html`<img class="capa-arte" src=${p.foto_url} alt="" />` : nothing}
      <div class="conteudo ${p.foto_url ? 'com-arte' : ''}">
        ${p.foto_url ? this.avatar() : nothing}
        <div class="rotulo">${this.linhaCreci()}</div>
        <h1><em>${p.nome}</em></h1>
        ${resumo ? html`<p class="resumo">${resumo}</p>` : nothing}
        ${intro ? html`<p class="intro texto">${intro}</p>` : nothing}
        ${zap || alvo || this.temFormulario()
          ? html`<div class="acoes">
              ${zap ? html`<a class="botao primario" href=${zap} target="_blank" rel="noopener" @click=${() => this.abrirWhatsapp('capa')}>Falar no WhatsApp</a>` : nothing}
              ${alvo ? html`<button class="botao" type="button" @click=${() => this.irPara(alvo)}>Ver imóveis</button>` : nothing}
              ${this.temFormulario() ? html`<button class="botao" type="button" @click=${() => this.irPara('fale-comigo')}>+ Mensagem</button>` : nothing}
            </div>`
          : nothing}
      </div>
    </header>`;
  }

  /** Os bairros do bloco "Onde eu atendo", só com ele ligado. */
  private bairros() {
    const b = this.bloco('bairros');
    return b && b.ativo !== false ? b.lista ?? [] : [];
  }

  /**
   * Fileira de números (a "métrica" do modelo), só com dado real da página:
   * - À venda (cartão rosa: dinheiro): quantos imóveis, a faixa de preço e quantos reservados;
   * - Onde atendo (cartão violeta), com os bairros do bloco; sem bairros, a carteira por tipo, sem tingir;
   * - o cartão do corretor, estreito.
   */
  private metricas() {
    const lista = this.imoveis;
    const precos = lista.map((i) => i.preco_c).filter((c): c is number => !!c);
    const reservados = lista.filter((i) => i.situacao === 'reservado').length;
    const cartoes = [];
    if (this.bloco('imoveis') || this.bloco('destaques')) {
      cartoes.push(html`<section class="cartao-mi rosa" aria-label="Imóveis à venda">
        <div class="cabeca"><h2>À venda</h2><span class="rotulo">Hoje</span></div>
        <div class="heroi"><span class="numero">${lista.length}</span><span class="rotulo">${lista.length === 1 ? 'imóvel anunciado' : 'imóveis anunciados'}</span></div>
        ${precos.length
          ? html`<div class="pares">
              <div><div class="valor">${reais(Math.min(...precos))}</div><div class="rotulo">A partir de</div></div>
              ${precos.length > 1 ? html`<div><div class="valor">${reais(Math.max(...precos))}</div><div class="rotulo">Até</div></div>` : nothing}
            </div>`
          : lista.length ? nothing : html`<p class="vazio">Novos imóveis em breve.</p>`}
        ${reservados ? html`<div class="pe">Reservado${reservados > 1 ? 's' : ''}: ${reservados} de ${lista.length}</div>` : nothing}
      </section>`);
    }
    const bairros = this.bairros();
    if (bairros.length) {
      cartoes.push(html`<section class="cartao-mi violeta ${this.destaque('bairros')}" aria-label=${this.bloco('bairros')?.titulo || 'Onde eu atendo'}>
        <div class="cabeca"><h2>${this.bloco('bairros')?.titulo || 'Onde eu atendo'}</h2><span class="rotulo">${bairros.length} ${bairros.length === 1 ? 'bairro' : 'bairros'}</span></div>
        <ul class="chips">${bairros.map((x) => html`<li class="chip">${x}</li>`)}</ul>
      </section>`);
    } else if (lista.length) {
      const porTipo = new Map<string, number>();
      for (const i of lista) porTipo.set(i.tipo, (porTipo.get(i.tipo) ?? 0) + 1);
      const pontos = ['var(--mi-lilas)', 'var(--mi-rosa)', 'var(--mi-ambar)', 'var(--mi-violeta)'];
      cartoes.push(html`<section class="cartao-mi" aria-label="Por tipo">
        <div class="cabeca"><h2>Por tipo</h2><span class="rotulo">Carteira</span></div>
        <div class="estatisticas">${[...porTipo].sort((a, b) => b[1] - a[1]).slice(0, 4).map(([tipo, qtd], n) =>
          html`<div style="--ponto: ${pontos[n]}"><span class="num">${qtd}</span><span class="rotulo">${ROTULO_TIPO_IMOVEL[tipo] ?? tipo}</span></div>`)}</div>
      </section>`);
    }
    const corretor = this.cartaoCorretor();
    if (corretor !== nothing) cartoes.push(corretor);
    if (!cartoes.length) return nothing;
    const forma = cartoes.length === 3 ? 'tres' : cartoes.length === 1 ? 'um' : corretor !== nothing ? 'dois-estreito' : 'dois';
    return html`<div class="metricas ${forma}">${cartoes}</div>`;
  }

  /**
   * Cartão do corretor (bloco "contato", #290): avatar, nome, "Corretor de imóveis" com o CRECI só se houver
   * (D-93: sem CRECI, a linha não cita CRECI nem diz que falta) e os botões WhatsApp, Instagram e Enviar
   * mensagem, cada um só quando faz sentido. Bloco desligado: nada.
   */
  private cartaoCorretor() {
    const contato = this.contato();
    if (!contato) return nothing;
    const p = this.pagina!;
    const zap = this.whatsapp('Olá! Vi sua página e quero falar sobre imóveis.');
    const ig = contato.instagram && /^[A-Za-z0-9._]{1,30}$/.test(contato.instagram) ? contato.instagram : null;
    const formulario = this.temFormulario();
    return html`<section class="cartao-mi estreito cartao-corretor ${this.destaque('contato')}" aria-label="Cartão do corretor">
      <div class="quem">${this.avatar()}<div><div class="nome">${p.nome}</div><div class="rotulo">${this.linhaCreci()}</div></div></div>
      ${zap || ig || formulario
        ? html`<div class="acoes">
            ${zap ? html`<a class="botao primario" href=${zap} target="_blank" rel="noopener" @click=${() => this.abrirWhatsapp('cartao_corretor')}>WhatsApp</a>` : nothing}
            ${ig ? html`<a class="botao" href="https://instagram.com/${encodeURIComponent(ig)}" target="_blank" rel="noopener" aria-label=${`Instagram @${ig}`}>Instagram</a>` : nothing}
            ${formulario ? html`<button class="botao" type="button" @click=${() => this.irPara('fale-comigo')}>Enviar mensagem</button>` : nothing}
          </div>`
        : nothing}
    </section>`;
  }

  /** Rodapé (sempre, fora dos blocos, também na ficha): ano, nome, CRECI só se houver e o aviso de privacidade. */
  private rodape() {
    const p = this.pagina!;
    // Com o botão fixo, o rodapé ganha 88 px embaixo (no celular) para o botão não cobrir o aviso.
    // A pílula do Atendente (canto esquerdo) também pede o espaço embaixo.
    return html`<footer class="rodape-pagina ${this.linkFixo() ? 'com-zap-fixo' : ''} ${this.temAtendente() ? 'com-atendente' : ''}">
      <div>© ${new Date().getFullYear()} ${p.nome}${p.creci ? ` · CRECI ${p.creci}` : ''}</div>
      <div><button type="button" aria-controls="aviso-privacidade" aria-expanded=${this.avisoAberto ? 'true' : 'false'}
        @click=${() => { this.avisoAberto = !this.avisoAberto; }}>Aviso de privacidade</button></div>
      ${this.avisoAberto
        ? html`<div id="aviso-privacidade" class="aviso-privacidade"><strong>Aviso de privacidade.</strong> ${avisoPrivacidade(p.nome)}${this.temAtendente() ? ` ${avisoAtendente(p.nome)}` : ''}</div>`
        : nothing}
    </footer>`;
  }

  /** Atendente do site ligado e com endereço (#294); na prévia, nunca. */
  private temAtendente() {
    return !this.previa && !!this.pagina?.atendente?.ligado && !!this.pagina.atendente.url;
  }

  /** A pílula "Perguntar" e o painel (M6g), na página e na ficha. */
  private atendente() {
    if (!this.temAtendente()) return nothing;
    const p = this.pagina!;
    return html`<pc-atendente-site .atendente=${p.atendente} nome=${p.nome} .urlFormulario=${p.url_formulario} .imovelCodigo=${this.imovel?.codigo ?? null}
      .urlImovel=${(c: string) => this.urlImovel(c)}></pc-atendente-site>`;
  }

  /** Um bloco de texto (apresentação, sobre) num cartão com o título serifado. */
  private cartaoTexto(id: string, tipo: Bloco['tipo'], titulo: string, texto: string) {
    return html`<section id=${id} class="cartao-mi ${this.destaque(tipo)}" aria-label=${titulo}>
      <div class="cabeca"><h2>${titulo}</h2></div>
      <p class="texto corpo-texto">${texto}</p>
    </section>`;
  }

  private renderPagina() {
    const blocos = this.pagina!.blocos;
    const { emDestaque, demais } = this.listas();
    // Busca (#291): filtra só a lista do bloco Imóveis; os destaques ficam como estão.
    const comBusca = this.temBusca(demais);
    const achados = comBusca ? filtrarCartoes(demais, this.filtros) : demais;
    return html`<div class="moldura">
        ${this.barra()}
        ${this.topo()}
        ${this.metricas()}
        ${blocos.map((b) => {
          // A apresentação está na capa.
          if (b.tipo === 'destaques') {
            const lista = [...emDestaque].map((c) => this.imoveis.find((i) => i.codigo === c)!);
            return lista.length
              ? html`<section id="destaques" class="cartao-mi ${this.destaque('destaques')}" aria-label=${b.titulo || 'Imóveis em destaque'}>
                  <div class="cabeca"><h2>${b.titulo || 'Imóveis em destaque'}</h2><span class="rotulo">${lista.length} ${lista.length === 1 ? 'imóvel' : 'imóveis'}</span></div>
                  <div class="grade ${lista.length === 1 ? 'um' : ''}">${lista.map((i) => this.cartao(i))}</div>
                </section>`
              : nothing;
          }
          if (b.tipo === 'imoveis') {
            if (!demais.length && emDestaque.size) return nothing;
            return html`<section id="imoveis" class="cartao-mi ${this.destaque('imoveis')}" aria-label=${b.titulo || 'Imóveis'}>
              <div class="cabeca"><h2>${b.titulo || 'Imóveis'}</h2>${comBusca ? nothing : html`<span class="rotulo">${demais.length} ${demais.length === 1 ? 'imóvel' : 'imóveis'}</span>`}</div>
              ${comBusca ? this.busca(demais, achados.length) : nothing}
              ${achados.length
                ? html`<div class="grade">${achados.map((i) => this.cartao(i))}</div>`
                : comBusca
                  ? html`<div class="busca-vazia"><p role="status">Nenhum imóvel com esses filtros.</p>
                      <button type="button" class="mini" @click=${() => this.limparFiltros()}>Limpar filtros</button></div>`
                  : html`<p class="vazio">Novos imóveis em breve.</p>`}
            </section>`;
          }
          if (b.tipo === 'sobre' && b.texto) return this.cartaoTexto('sobre', 'sobre', b.titulo || 'Sobre mim', b.texto);
          if (b.tipo === 'formulario') return this.formulario(b.titulo || 'Fale comigo');
          // "Onde eu atendo" e o cartão do corretor estão na fileira de números.
          return nothing;
        })}
      </div>
      ${this.rodape()}
      ${this.botaoFixo()}
      ${this.atendente()}
    `;
  }

  /**
   * Ficha do imóvel, como nos portais: a trilha e o título; o mosaico de fotos (a principal grande e mais
   * quatro, com "Ver as N fotos"), que abre a tela cheia com anterior e próxima; e duas colunas no computador:
   * à esquerda os números com todos os campos preenchidos, a descrição, as características e onde fica; à
   * direita o preço (cartão rosa) com condomínio e IPTU, os botões e o formulário.
   */
  private renderImovel() {
    const im = this.imovel!;
    const p = this.pagina!;
    const caracteristicas: string[] = im.caracteristicas ?? [];
    const fotos: { url: string; legenda: string | null }[] = im.fotos ?? [];
    const titulo = im.titulo ?? ROTULO_TIPO_IMOVEL[im.tipo] ?? 'Imóvel';
    const m2 = (v: unknown) => `${Number(v).toLocaleString('pt-BR')} m²`;
    const numeros = [
      im.area_util_m2 ? [m2(im.area_util_m2), 'Área útil'] : null,
      im.area_total_m2 && im.area_total_m2 !== im.area_util_m2 ? [m2(im.area_total_m2), 'Área total'] : null,
      im.quartos ? [im.quartos, im.quartos > 1 ? 'Quartos' : 'Quarto'] : null,
      im.suites ? [im.suites, im.suites > 1 ? 'Suítes' : 'Suíte'] : null,
      im.banheiros ? [im.banheiros, im.banheiros > 1 ? 'Banheiros' : 'Banheiro'] : null,
      im.vagas ? [im.vagas, im.vagas > 1 ? 'Vagas' : 'Vaga'] : null,
    ].filter((x): x is [number | string, string] => !!x);
    const onde = [enderecoEmTexto(im.endereco), local(im), im.uf].filter(Boolean).join(' · ');
    const zap = this.whatsapp(`Olá! Vi o imóvel ${im.codigo} na sua página.`);
    const voltar = `/portal_corretor/p?c=${encodeURIComponent(p.endereco)}`;
    const foto = (n: number, classe: string, extra: unknown = nothing) => html`<button type="button" class=${classe} aria-label=${`Abrir a foto ${n + 1} de ${fotos.length}`}
      @click=${(e: Event) => this.abrirFoto(n, e.currentTarget as HTMLElement)}><img src=${fotos[n].url} alt=${fotos[n].legenda ?? `Foto ${n + 1} do imóvel`} loading=${n ? 'lazy' : 'eager'} />${extra}</button>`;
    const aberta = this.fotoAberta !== null ? fotos[this.fotoAberta] : null;
    return html`<div class="moldura">
        ${this.barra()}
        <div class="trilha-ficha">
          <a class="botao" href=${voltar}>← Todos os imóveis</a>
          <span class="rotulo">${p.nome} / Imóveis / ${im.codigo}</span>
        </div>
        ${fotos.length
          ? html`<section class="mosaico n${Math.min(fotos.length, 5)}" aria-label="Fotos do imóvel">
              ${foto(0, 'principal')}
              ${fotos.slice(1, 5).map((_, k) => foto(k + 1, 'miniatura', k === 3 && fotos.length > 5 ? html`<span class="mais">+${fotos.length - 5}</span>` : nothing))}
              ${fotos.length > 1 ? html`<button type="button" class="botao ver-todas" @click=${(e: Event) => this.abrirFoto(0, e.currentTarget as HTMLElement)}>Ver as ${fotos.length} fotos</button>` : nothing}
            </section>`
          : html`<div class="mosaico vazio-foto" aria-hidden="true"></div>`}
        <div class="detalhe">
          <div class="coluna">
            <section class="cartao-mi cabeca-ficha" aria-label=${titulo}>
              <div class="chips-ficha"><span class="chip tipo">${ROTULO_TIPO_IMOVEL[im.tipo] ?? im.tipo}</span>${im.situacao === 'reservado' ? html`<span class="chip estado">Reservado</span>` : nothing}<span class="rotulo">Código ${im.codigo}</span></div>
              <h1>${titulo}</h1>
              ${onde ? html`<p class="local">${onde}</p>` : nothing}
              ${numeros.length ? html`<ul class="numeros-ficha">${numeros.map(([v, rt]) => html`<li><span class="num">${v}</span><span class="rotulo">${rt}</span></li>`)}</ul>` : nothing}
            </section>
            ${im.descricao ? html`<section class="cartao-mi" aria-label="Sobre o imóvel"><div class="cabeca"><h2>Sobre o imóvel</h2></div><p class="texto corpo-texto">${im.descricao}</p></section>` : nothing}
            ${caracteristicas.length
              ? html`<section class="cartao-mi" aria-label="Características"><div class="cabeca"><h2>Características</h2><span class="rotulo">${caracteristicas.length}</span></div>
                  <ul class="chips">${caracteristicas.map((c) => html`<li class="chip">${c}</li>`)}</ul></section>`
              : nothing}
          </div>
          <div class="coluna lateral">
            <section class="cartao-mi rosa" aria-label="Preço">
              <div class="cabeca"><h2>Valor de venda</h2></div>
              <div class="heroi"><span class="numero preco">${reais(im.preco_c)}</span></div>
              ${im.condominio_c || im.iptu_anual_c
                ? html`<div class="pares">
                    ${im.condominio_c ? html`<div><div class="valor">${reais(im.condominio_c)}</div><div class="rotulo">Condomínio por mês</div></div>` : nothing}
                    ${im.iptu_anual_c ? html`<div><div class="valor">${reais(im.iptu_anual_c)}</div><div class="rotulo">IPTU por ano</div></div>` : nothing}
                  </div>`
                : nothing}
              ${zap || this.pagina?.url_formulario || this.previa
                ? html`<div class="acoes-ficha">
                    ${zap ? html`<a class="botao primario" href=${zap} target="_blank" rel="noopener" @click=${() => this.abrirWhatsapp('capa')}>Falar no WhatsApp</a>` : nothing}
                    ${this.pagina?.url_formulario || this.previa ? html`<button class="botao" type="button" @click=${() => this.irPara('fale-comigo')}>Agendar uma visita</button>` : nothing}
                  </div>`
                : nothing}
            </section>
            ${this.formulario('Quero saber mais')}
          </div>
        </div>
      </div>
      ${this.rodape()}
      ${this.botaoFixo()}
      ${this.atendente()}
      ${aberta
        ? html`<div class="tela-cheia" role="dialog" aria-modal="true" aria-label="Fotos do imóvel em tela cheia" @keydown=${(e: KeyboardEvent) => this.teclaFoto(e)}
            @click=${(e: Event) => { if (e.target === e.currentTarget) this.fecharFoto(); }}>
            <img src=${aberta.url} alt=${aberta.legenda ?? `Foto ${this.fotoAberta! + 1} do imóvel`} />
            <span class="contador-foto rotulo" aria-live="polite">${this.fotoAberta! + 1} / ${fotos.length}</span>
            <button class="botao fechar" type="button" @click=${() => this.fecharFoto()}>Fechar</button>
            ${fotos.length > 1
              ? html`<button class="seta anterior" type="button" aria-label="Foto anterior" @click=${() => this.passarFoto(-1)}>‹</button>
                  <button class="seta proxima" type="button" aria-label="Próxima foto" @click=${() => this.passarFoto(1)}>›</button>`
              : nothing}
          </div>`
        : nothing}
    `;
  }

  render() {
    if (this.estado === 'carregando') return html`<div class="centro vazio">Carregando…</div>`;
    if (this.estado === 'nao_encontrada') {
      return html`<div class="centro"><h2>Página não encontrada</h2><p class="vazio">O endereço pode ter mudado ou o imóvel não está mais anunciado.</p></div>`;
    }
    if (this.estado === 'falha') {
      return html`<div class="centro"><h2>Não foi possível abrir agora</h2><p><button class="botao primario" @click=${() => { this.estado = 'carregando'; void this.carregar(); }}>Tentar de novo</button></p></div>`;
    }
    if (this.previa) return html`<div @click=${(e: Event) => this.segurarLinks(e)}>${this.renderPagina()}</div>`;
    return this.imovel ? this.renderImovel() : this.renderPagina();
  }
}
