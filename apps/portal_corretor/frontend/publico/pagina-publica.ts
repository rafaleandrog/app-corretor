import { LitElement, css, html, nothing } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import type { UrbiVersoAPI } from '@urbiverso/sdk';
import type { Bloco, FaixaPreco, FiltrosBusca, TemaVisual } from '../../comum/pagina';
import { avisoPrivacidade, CAMPOS_CAMPANHA, campanhaLimpa, FAIXAS_PRECO, filtrarCartoes, linkWhatsapp, opcoesDeFiltro, temaValido, temFiltro } from '../../comum/pagina';
import { iniciais } from '../../comum/portal-cliente';
import { enderecoEmTexto } from '../../comum/imoveis';
import { ROTULO_TIPO_IMOVEL } from '../apoio';
import { estiloPublico, estiloTemas } from './estilo';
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
  /** Um dos quatro temas prontos (#290); página publicada antes dele não tem: Clássico. */
  tema_visual?: TemaVisual | string | null;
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

const estiloPagina = css`
  /* Capa compacta (M6, #181): avatar de 64 px, nome, a linha do CRECI e o WhatsApp, centrados (~213 px). */
  header.topo { padding: 24px 18px; text-align: center; }
  header.topo .conteudo { padding: 0; }
  header.topo h1 { font-size: 20px; line-height: 27px; margin: 8px 0 0; }
  header.topo p.linha { margin: 0; font-size: 13px; line-height: 18px; opacity: 0.9; }
  header.topo .foto-corretor { width: 64px; height: 64px; border-radius: 50%; object-fit: cover; display: block; margin: 0 auto; background: var(--foto-vazia); border: 2px solid var(--papel); }
  header.topo .iniciais { width: 64px; height: 64px; border-radius: 50%; margin: 0 auto; display: flex; align-items: center; justify-content: center; background: var(--papel); color: var(--acento); font-weight: 700; font-size: 23px; }
  header.topo .acoes { justify-content: center; margin-top: 14px; }
  header.topo .acoes .botao { min-height: 34px; padding: 0 20px; border-radius: 12px; font-weight: 700; }
  .conteudo > section:first-child { margin-top: 16px; }
  section { margin-top: 20px; }
  h2 { font-size: 16px; line-height: 22px; margin: 0 0 12px; }
  /* min(260px, 100%): numa janela de 320 px a grade tem 288 px e a trilha encolhe até ela, sem passar da borda. */
  .grade { grid-template-columns: repeat(auto-fill, minmax(min(260px, 100%), 1fr)); gap: 12px; align-items: stretch; }
  /* Cartão do imóvel (M6): foto de 130 px, título, a linha de dados e, embaixo, preço à esquerda e
     "Quero saber mais" à direita. Coluna flexível: o botão fica alinhado entre cartões no computador. */
  .cartao { display: flex; flex-direction: column; }
  .cartao .ver { display: block; color: inherit; text-decoration: none; }
  .cartao img, .cartao .sem-foto { aspect-ratio: 16 / 10; height: auto; }
  .cartao .corpo { padding: 10px 12px 0; }
  .cartao .titulo { font-size: 16px; line-height: 22px; font-weight: 700; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .cartao .dados { font-size: 13px; line-height: 18px; color: var(--suave); }
  .cartao .rodape { margin-top: auto; display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 6px 12px 10px; }
  .cartao .rodape .preco { font-size: 16px; }
  .cartao .rodape .botao { min-height: 34px; padding: 0 12px; border-radius: 10px; font-size: 13px; font-weight: 700; white-space: nowrap; }
  :host([previa]) { min-height: 0; }
  .destacado { outline: 3px solid var(--acento); outline-offset: 6px; border-radius: 8px; }
  /* Selo de preço sobre a foto: só no tema Moderno (M6c). */
  .cartao .foto { position: relative; }
  .cartao .selo-preco { display: none; }
  /* Cartão do corretor (bloco "contato", M6b–M6e): foto, nome, a linha do CRECI só se houver e os botões. */
  .cartao-corretor { display: grid; gap: 12px; }
  .cartao-corretor .quem { display: flex; gap: 12px; align-items: center; }
  .cartao-corretor .quem img, .cartao-corretor .quem .iniciais { width: 64px; height: 64px; border-radius: 50%; flex: none; object-fit: cover; }
  .cartao-corretor .quem .iniciais { display: flex; align-items: center; justify-content: center; background: color-mix(in srgb, var(--acento) 20%, white); color: var(--acento); font-weight: 700; font-size: 23px; }
  .cartao-corretor .nome { font-size: 18px; line-height: 24px; font-weight: 700; }
  .cartao-corretor .acoes { margin-top: 0; gap: 8px; }
  .cartao-corretor .acoes .botao { min-height: 34px; padding: 0 16px; font-size: 14px; font-weight: 700; }
  .botao.contorno { background: var(--papel); color: var(--acento); border: 1px solid var(--acento); }
  /* Rodapé (sempre, também na ficha): ano, nome, CRECI só se houver e o aviso de privacidade. */
  footer.rodape-pagina { background: var(--rodape); border-top: 1px solid var(--linha); padding: 20px 16px 28px; display: grid; gap: 8px; font-size: 12px; line-height: 18px; color: var(--suave); text-align: center; }
  footer.rodape-pagina button { background: none; border: 0; padding: 0; font: inherit; font-weight: 700; color: var(--suave); text-decoration: underline; cursor: pointer; }
  footer.rodape-pagina .aviso-privacidade { max-width: 640px; margin: 0 auto; background: var(--papel); border: 1px solid var(--linha); border-radius: 10px; padding: 12px; text-align: left; }
  /* Busca da lista de imóveis (#291, M6b, M6f e D1): campo e seletores de 36 px, raio 10, 14 px; o botão
     "Filtros" abre os seletores em 2 × 2 no celular; contador e "Limpar filtros" à direita. A barra é um
     contêiner (container query): no computador, com a lista a partir de 868 px, tudo numa linha só. */
  .area-busca { container: busca / inline-size; margin-bottom: 12px; }
  .busca { display: flex; flex-direction: column; gap: 8px; }
  .busca .linha-busca { display: flex; gap: 8px; }
  .busca .campo-busca { flex: 1; min-width: 0; display: flex; align-items: center; gap: 8px; height: 36px; padding: 0 12px; background: var(--papel);
    border: 1px solid var(--borda-campo); border-radius: 10px; color: var(--suave); font-weight: 400; }
  .busca .campo-busca:focus-within { border-color: var(--acento); }
  .busca .campo-busca input { flex: 1; min-width: 0; border: 0; padding: 0; height: 100%; font-size: 14px; background: transparent; outline: none; }
  .busca .botao-filtros { flex: none; display: inline-flex; align-items: center; justify-content: center; gap: 6px; height: 36px; padding: 0 12px;
    background: var(--papel); color: var(--acento); border: 1px solid var(--acento); border-radius: 10px; font: inherit; font-size: 13px; font-weight: 700; cursor: pointer; }
  .busca .botao-filtros.ativo { background: color-mix(in srgb, var(--acento) 8%, white); }
  .busca .seletores { display: none; grid-template-columns: 1fr 1fr; gap: 8px; }
  .busca.aberta .seletores { display: grid; }
  .busca select { min-width: 0; width: 100%; height: 36px; padding: 0 10px; background: var(--papel); color: var(--texto); border: 1px solid var(--borda-campo);
    border-radius: 10px; font: inherit; font-size: 14px; }
  .busca select.escolhido { font-weight: 700; }
  .busca .situacao { display: flex; align-items: center; justify-content: flex-end; gap: 12px; font-size: 13px; line-height: 16px; }
  .busca .contador { color: var(--suave); }
  .busca button.link { background: none; border: 0; padding: 0; font: inherit; font-weight: 700; color: var(--acento); text-decoration: underline; cursor: pointer; }
  @container busca (min-width: 868px) {
    .busca { flex-direction: row; align-items: center; gap: 10px; }
    .busca .linha-busca { flex: 0 0 308px; min-width: 0; }
    .busca .botao-filtros { display: none; }
    .busca .seletores, .busca.aberta .seletores { display: flex; flex: 1 1 auto; max-width: 682px; min-width: 0; gap: 10px; }
    .busca select { flex: 1 1 0; }
    .busca .situacao { margin-left: auto; flex: none; }
  }
  /* Busca sem resultado (M6f): caixa tracejada com o aviso e "Limpar filtros". */
  .busca-vazia { display: flex; flex-direction: column; align-items: center; gap: 12px; padding: 28px 16px; background: var(--papel);
    border: 1px dashed var(--borda-campo); border-radius: 12px; text-align: center; }
  .busca-vazia p { margin: 0; font-size: 15px; color: var(--suave); }
  .busca-vazia .botao { min-height: 34px; padding: 0 16px; font-size: 14px; font-weight: 700; }
  /* Botão fixo de WhatsApp (#291): círculo verde de 56 px, a 16 px do canto inferior direito da janela; na
     prévia do editor, preso ao quadro da prévia (não à janela do corretor). */
  .zap-fixo { position: fixed; right: 16px; bottom: 16px; z-index: 5; width: 56px; height: 56px; border-radius: 50%; display: flex;
    align-items: center; justify-content: center; background: var(--zap); color: var(--papel); box-shadow: 0 4px 12px color-mix(in srgb, black 20%, transparent); }
  :host([previa]) { position: relative; }
  :host([previa]) .zap-fixo { position: absolute; }
  @media (max-width: 899px) {
    footer.rodape-pagina.com-zap-fixo, footer.rodape-pagina.com-atendente { padding-bottom: calc(28px + 88px); }
  }
  @media (min-width: 720px) {
    header.topo h1 { font-size: 24px; line-height: 32px; }
  }
`;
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

/** O endereço como o servidor o resolve (`texto(c, 40).toLowerCase()` em backend/publico.ts). */
function enderecoCanonico(c: string | null): string {
  return (c ?? '').trim().slice(0, 40).toLowerCase();
}

// Minha Página (`/portal_corretor/p?c=<endereço>`) e ficha pública do imóvel (`…&i=<código>`), no
// formato do mockup M6 desde o B9: capa com foto, nome, CRECI só se houver (D-93) e WhatsApp;
// imóveis em destaque com "Quero saber mais"; a cor da marca do corretor (D-85).
// Página pública: lê só a vitrine (rota GET anônima) e envia o formulário ao webhook da conta.
@customElement('pc-pagina-publica')
export class PcPaginaPublica extends LitElement {
  static styles = [estiloPublico, estiloPagina, estiloTemas];

  @state() private pagina: PaginaPublica | null = null;
  @state() private imoveis: Cartao[] = [];
  @state() private imovel: Record<string, any> | null = null;
  @state() private estado: 'carregando' | 'pronto' | 'nao_encontrada' | 'falha' = 'carregando';
  @state() private enviando = false;
  @state() private resposta: { ok: boolean; texto: string } | null = null;
  /** Confirmação na hora (R4PubOk): vem da resposta do webhook, sem esperar agente nenhum. */
  @state() private confirmacao: { nome: string } | null = null;
  /** "Comprar ou vender" do formulário (B9, F14): sem escolha, comprar, como sempre. */
  @state() private assunto: 'comprar' | 'vender' = 'comprar';
  @state() private foto: string | null = null;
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

  /**
   * A campanha do link (#363): `utm_source`, `utm_medium`, `utm_campaign` e o atalho `o` da URL,
   * guardados na aba (`sessionStorage`) para quem chega pelo link e navega até a ficha continuar na
   * mesma campanha. Link com campanha nova troca a guardada. Nada disso aparece na tela; vai só no
   * sinal e no formulário, já cortado (o webhook limpa de novo). A campanha vale só para a página em que
   * foi guardada: a chave leva o endereço (`c` da URL, que a ficha também carrega e já existe na
   * construção), como a chave da visita; cada página guarda a sua, sem vazar de uma para outra.
   */
  private readonly campanha: Record<string, string> = (() => {
    // Forma canônica do endereço (a mesma que o servidor resolve, backend/publico.ts:81: apara, corta em 40 e
    // põe em minúsculas), para `?c=Corretor` e o `c=corretor` do link da ficha serem a mesma chave.
    const chave = `pc-campanha:${enderecoCanonico(this.params.get('c'))}`;
    const daUrl: Record<string, string> = {};
    for (const k of CAMPOS_CAMPANHA) {
      const v = campanhaLimpa(this.params.get(k));
      if (v) daUrl[k] = v;
    }
    try {
      if (Object.keys(daUrl).length) {
        window.sessionStorage.setItem(chave, JSON.stringify(daUrl));
        return daUrl;
      }
      const guardada = JSON.parse(window.sessionStorage.getItem(chave) ?? 'null');
      const limpa: Record<string, string> = {};
      if (guardada && typeof guardada === 'object') {
        for (const k of CAMPOS_CAMPANHA) {
          const v = campanhaLimpa((guardada as Record<string, unknown>)[k]);
          if (v) limpa[k] = v;
        }
      }
      return limpa;
    } catch {
      return daUrl;
    }
  })();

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
    if (/^#[0-9a-fA-F]{6}$/.test(p.pagina.cor)) this.style.setProperty('--acento', p.pagina.cor);
    else this.style.removeProperty('--acento');
    this.aplicarTema();
    this.estado = 'pronto';
  }

  /**
   * O tema (#290) vira atributo do hospedeiro (`tema="moderno"`), e o CSS de cada um está em `estiloTemas`.
   * Só um valor da lista entra: ausente ou desconhecido é Clássico.
   */
  private aplicarTema() {
    this.setAttribute('tema', temaValido(this.pagina?.tema_visual));
  }

  private get tema(): TemaVisual {
    return temaValido(this.pagina?.tema_visual);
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
      // A cor é dado da página: só hexadecimal entra no estilo.
      if (/^#[0-9a-fA-F]{6}$/.test(this.pagina!.cor)) this.style.setProperty('--acento', this.pagina!.cor);
      this.aplicarTema();
      this.estado = 'pronto';
      this.contarVisita();
    } catch (e) {
      this.estado = (e as { status?: number; codigo?: string }).status === 404 || (e as { codigo?: string }).codigo === 'NAO_ENCONTRADO' ? 'nao_encontrada' : 'falha';
    }
  }

  private origemFoco: HTMLElement | null = null;

  private async abrirFoto(url: string, origem: HTMLElement) {
    this.origemFoco = origem;
    this.foto = url;
    await this.updateComplete;
    this.renderRoot.querySelector<HTMLButtonElement>('.tela-cheia button')?.focus();
  }

  private fecharFoto() {
    this.foto = null;
    // O foco volta para a foto que abriu a tela cheia.
    this.origemFoco?.focus();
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
    if (this.assunto === 'vender') corpo.assunto = 'vender';
    Object.assign(corpo, this.campanha);
    this.enviando = true;
    this.resposta = null;
    try {
      const r = await fetch(this.pagina!.url_formulario!, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) });
      const dados = await r.json().catch(() => ({}));
      if (r.ok) {
        this.confirmacao = { nome: String(campos.get('nome') ?? '').trim().split(/\s+/)[0] ?? '' };
        form.reset();
        this.assunto = 'comprar';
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

  private formulario(titulo: string) {
    if (!this.pagina || (!this.pagina.url_formulario && !this.previa)) return nothing;
    if (this.confirmacao) return this.confirmacaoNaHora();
    return html`<section id="fale-comigo" class=${this.destaque('formulario')}>
      <h2>${titulo}</h2>
      ${this.imovel ? html`<p class="suave">Sobre: ${this.imovel.titulo ?? this.imovel.codigo}</p>` : nothing}
      <div class="caixa">
        <form @submit=${(e: Event) => this.enviar(e)}>
          <div class="acoes" role="group" aria-label="O que você procura">
            <button type="button" class=${this.assunto === 'comprar' ? 'botao' : 'botao contorno'} aria-pressed=${this.assunto === 'comprar'} @click=${() => (this.assunto = 'comprar')}>Quero comprar</button>
            <button type="button" class=${this.assunto === 'vender' ? 'botao' : 'botao contorno'} aria-pressed=${this.assunto === 'vender'} @click=${() => (this.assunto = 'vender')}>Quero vender</button>
          </div>
          <label>Nome <input name="nome" required maxlength="120" autocomplete="name" /></label>
          <label>WhatsApp ou telefone <input name="telefone" inputmode="tel" autocomplete="tel" maxlength="20" placeholder="(61) 99999-9999" /></label>
          <label>E-mail <input name="email" type="email" autocomplete="email" maxlength="200" /></label>
          <label>Mensagem <textarea name="mensagem" maxlength="1000">${this.imovel ? `Tenho interesse no imóvel ${this.imovel.codigo}.` : ''}</textarea></label>
          <label class="escondido" aria-hidden="true">Site <input name="site" tabindex="-1" autocomplete="off" /></label>
          <label class="marcar"><input type="checkbox" name="consentimento" value="sim" required /> Autorizo ${this.pagina.nome} a entrar em contato comigo sobre imóveis.</label>
          ${this.resposta ? html`<div class="aviso ${this.resposta.ok ? '' : 'erro'}" role=${this.resposta.ok ? 'status' : 'alert'}>${this.resposta.texto}</div>` : nothing}
          <div><button class="botao" type="submit" ?disabled=${this.enviando || !!this.previa}>${this.enviando ? 'Enviando…' : 'Enviar'}</button></div>
          ${this.previa ? html`<p class="suave">Na prévia o formulário não envia.</p>` : nothing}
        </form>
      </div>
    </section>`;
  }

  /** A confirmação que aparece no lugar do formulário assim que o webhook responde (R4PubOk). */
  private confirmacaoNaHora() {
    const p = this.pagina!;
    const zap = this.whatsapp(this.imovel ? `Olá! Acabei de enviar o contato sobre o imóvel ${this.imovel.codigo}.` : 'Olá! Acabei de enviar o meu contato pela sua página.');
    return html`<section id="fale-comigo" class=${this.destaque('formulario')}>
      <div class="caixa confirmacao" role="status">
        <p class="suave">Mensagem enviada</p>
        <h2>Recebemos o seu contato${this.confirmacao!.nome ? `, ${this.confirmacao!.nome}` : ''}</h2>
        <p>${p.nome} vai responder em breve${p.telefone ? ' pelo WhatsApp' : ''}.</p>
        <div class="acoes">
          ${zap ? html`<a class="botao" href=${zap} target="_blank" rel="noopener" @click=${() => this.abrirWhatsapp('capa')}>Falar agora no WhatsApp</a>` : nothing}
          <button class="botao contorno" type="button" @click=${() => this.verOutros()}>Ver outros imóveis</button>
        </div>
      </div>
    </section>`;
  }

  /** "Ver outros imóveis": fecha a confirmação e, na ficha, volta à lista da página. */
  private verOutros() {
    this.confirmacao = null;
    if (this.imovel) window.location.assign(`/portal_corretor/p?c=${encodeURIComponent(this.pagina!.endereco)}`);
  }

  /** "Quero saber mais" (M6): abre o WhatsApp do corretor citando o imóvel; sem WhatsApp, a ficha. */
  private querSaberMais(i: Cartao) {
    const contato = this.contato();
    const zap = contato && contato.whatsapp !== false ? linkWhatsapp(this.pagina!.telefone, `Olá! Quero saber mais sobre o imóvel ${i.codigo}${i.titulo ? ` (${i.titulo})` : ''}.`) : null;
    return zap
      ? html`<a class="botao" href=${zap} target="_blank" rel="noopener" @click=${() => this.abrirWhatsapp('cartao')}>Quero saber mais</a>`
      : html`<a class="botao" href=${this.urlImovel(i.codigo)}>Quero saber mais</a>`;
  }

  /** "320 m² · 4 qts · 3 vagas" (M6); o bairro entra só se o título ainda não o cita. */
  private dadosDoCartao(i: Cartao) {
    const titulo = i.titulo ?? '';
    return [
      i.area_util_m2 ? `${i.area_util_m2} m²` : null,
      i.quartos ? `${i.quartos} qt${i.quartos > 1 ? 's' : ''}` : null,
      i.vagas ? `${i.vagas} vaga${i.vagas > 1 ? 's' : ''}` : null,
      i.bairro && !titulo.includes(i.bairro) ? i.bairro : null,
      i.situacao === 'reservado' ? 'Reservado' : null,
    ].filter(Boolean).join(' · ');
  }

  private cartao(i: Cartao) {
    const titulo = i.titulo ?? ROTULO_TIPO_IMOVEL[i.tipo] ?? i.tipo;
    return html`<article class="cartao">
      <a class="ver" href=${this.urlImovel(i.codigo)}>
        <div class="foto">
          ${i.capa ? html`<img src=${i.capa} alt=${titulo} loading="lazy" />` : html`<div class="sem-foto"></div>`}
          ${this.tema === 'moderno' ? html`<span class="selo-preco">${reais(i.preco_c)}</span>` : nothing}
        </div>
        <div class="corpo">
          <div class="titulo" title=${titulo}>${titulo}</div>
          <div class="dados">${this.dadosDoCartao(i) || local(i)}</div>
        </div>
      </a>
      <div class="rodape">${this.tema === 'moderno' ? html`<span></span>` : html`<span class="preco">${reais(i.preco_c)}</span>`}${this.querSaberMais(i)}</div>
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
   * Medição da página (#292): manda o tipo (e, desde a #363, o código do imóvel da ficha e a campanha do
   * link; `ficha` é a ficha aberta depois da visita do dia, ver `contarVisita`) ao endereço de entrada da conta, sem esperar a resposta e sem nada do visitante. Sem `url_sinal` (prévia, página publicada antes da medição) e com navegador
   * automatizado (`navigator.webdriver`) não faz nada, para visita e para WhatsApp: é o único ponto
   * por onde um sinal sai.
   */
  private sinal(tipo: 'visita' | 'ficha' | 'whatsapp') {
    const url = this.previa ? null : this.pagina?.url_sinal;
    if (!url) return;
    if ((navigator as Navigator & { webdriver?: boolean }).webdriver === true) return;
    try {
      // A ficha leva o código do imóvel (#363); os dois levam a campanha do link, se houver.
      const corpo: Record<string, string> = { tipo, ...this.campanha };
      if (this.imovel?.codigo) corpo.imovel_codigo = String(this.imovel.codigo);
      void fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo), keepalive: true }).catch(() => {});
    } catch {
      /* a medição nunca atrapalha a página */
    }
  }

  /**
   * Uma visita por aba por dia (#292; #363, decisão do B3): entre pela página ou direto pela ficha de um
   * imóvel, a primeira abertura do dia na aba manda `visita` (com o código do imóvel, se é a ficha) — é o
   * denominador de anúncio → contato. Página → ficha (ou ficha → outra ficha) na mesma aba e dia não é
   * visita de novo: a ficha de um imóvel ainda não visto manda `ficha`, que conta só nos números por
   * imóvel. As chaves ficam no `sessionStorage` (sem ele, uma visita por carregamento). Navegador
   * automatizado não conta (a guarda está em `sinal`).
   */
  private contarVisita() {
    if (this.previa || !this.pagina?.url_sinal) return;
    const dia = new Date().toLocaleDateString('sv-SE');
    const daAba = `pc-visita:${this.pagina.endereco}:${dia}`;
    const codigo = this.imovel?.codigo ? String(this.imovel.codigo) : null;
    const doImovel = codigo ? `pc-visita:${this.pagina.endereco}:${dia}:${codigo}` : null;
    let tipo: 'visita' | 'ficha' | null = 'visita';
    try {
      if (window.sessionStorage.getItem(daAba)) tipo = doImovel && !window.sessionStorage.getItem(doImovel) ? 'ficha' : null;
      window.sessionStorage.setItem(daAba, '1');
      if (doImovel) window.sessionStorage.setItem(doImovel, '1');
    } catch {
      /* sem armazenamento: conta este carregamento como visita */
    }
    if (tipo) this.sinal(tipo);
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

  /** A lista do bloco Imóveis tem busca: 5 cartões ou mais (no tema Vitrine, a partir de 1). */
  private temBusca(lista: Cartao[]) {
    const bloco = this.bloco('imoveis');
    if (!bloco || bloco.ativo === false) return false;
    return lista.length >= (this.tema === 'vitrine' ? 1 : 5);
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

  private fotoOuIniciais(classe = 'foto-corretor') {
    const p = this.pagina!;
    return p.foto_url ? html`<img class=${classe} src=${p.foto_url} alt=${`Foto de ${p.nome}`} />` : html`<span class="iniciais" aria-hidden="true">${iniciais(p.nome)}</span>`;
  }

  /**
   * Capa (M6b–M6e), uma por tema; em todas, o nome, o CRECI só se houver (D-93) e Falar no WhatsApp:
   * - Clássico: na cor da marca, foto redonda ao centro;
   * - Moderno: a foto grande ocupa a capa (sem foto, a cor da marca), o nome sobre ela e o WhatsApp abaixo;
   * - Minimalista: fundo branco com um filete da cor, foto pequena ao lado do nome grande;
   * - Vitrine: uma faixa compacta (foto, nome e WhatsApp); a busca da #291 entra logo abaixo dela.
   */
  private topo() {
    const p = this.pagina!;
    const zap = this.whatsapp(this.imovel ? `Olá! Vi o imóvel ${this.imovel.codigo} na sua página.` : 'Olá! Vi sua página e quero falar sobre imóveis.');
    const linha = `Corretor de imóveis${p.creci ? ` · CRECI ${p.creci}` : ''}`;
    const botaoZap = (classe: string, rotulo = 'Falar no WhatsApp') => (zap ? html`<a class="botao ${classe}" href=${zap} target="_blank" rel="noopener" @click=${() => this.abrirWhatsapp('capa')}>${rotulo}</a>` : nothing);
    const tema = this.tema;
    if (tema === 'miami') {
      // Miami: trilha mono, o nome em itálico rosa, a frase-resumo com o que a página tem (só dado real) e as
      // ações em pílula; a foto vira a arte da capa no computador.
      const blocoBairros = this.bloco('bairros');
      const bairros = blocoBairros && blocoBairros.ativo !== false ? blocoBairros.lista ?? [] : [];
      const n = this.imoveis.length;
      const resumo = [n ? `${n} ${n === 1 ? 'imóvel à venda' : 'imóveis à venda'}` : '', bairros.length ? `Atendo em ${bairros.slice(0, 3).join(', ')}${bairros.length > 3 ? ' e região' : ''}` : '']
        .filter(Boolean).join(' · ');
      const formulario = !this.imovel && this.bloco('formulario') && (!!p.url_formulario || !!this.previa);
      return html`<header class="topo ${this.destaque('contato')}">
        ${p.foto_url ? html`<img class="capa-arte" src=${p.foto_url} alt="" />` : nothing}
        <div class="conteudo ${p.foto_url ? 'com-arte' : ''}">
          ${this.fotoOuIniciais()}
          <div class="rotulo-mi">${linha}</div>
          <h1><em>${p.nome}</em></h1>
          ${resumo ? html`<p class="resumo">${resumo}</p>` : nothing}
          ${zap || formulario
            ? html`<div class="acoes">${botaoZap('')}${formulario ? html`<button class="botao contorno" type="button" @click=${() => this.irAoFormulario()}>Enviar mensagem</button>` : nothing}</div>`
            : nothing}
        </div>
      </header>`;
    }
    if (tema === 'moderno') {
      return html`<header class="topo ${this.destaque('contato')}">
          <div class="capa-foto">
            ${p.foto_url ? html`<img src=${p.foto_url} alt=${`Foto de ${p.nome}`} />` : nothing}
            <div class="capa-texto"><h1>${p.nome}</h1><p class="linha">${linha}</p></div>
          </div>
        </header>
        ${zap ? html`<div class="capa-acao">${botaoZap('')}</div>` : nothing}`;
    }
    if (tema === 'minimalista') {
      return html`<header class="topo ${this.destaque('contato')}">
        <div class="conteudo">
          <div class="quem">${this.fotoOuIniciais()}<div><h1>${p.nome}</h1><p class="linha">${linha}</p></div></div>
          ${zap ? html`<div class="acoes">${botaoZap('contorno')}</div>` : nothing}
        </div>
      </header>`;
    }
    if (tema === 'vitrine') {
      return html`<header class="topo ${this.destaque('contato')}">
        <div class="conteudo">${this.fotoOuIniciais()}<h1>${p.nome}</h1>${botaoZap('claro', 'WhatsApp')}</div>
      </header>`;
    }
    return html`<header class="topo ${this.destaque('contato')}">
      <div class="conteudo">
        ${this.fotoOuIniciais()}
        <h1>${p.nome}</h1>
        <p class="linha">${linha}</p>
        ${zap ? html`<div class="acoes">${botaoZap('claro')}</div>` : nothing}
      </div>
    </header>`;
  }

  /** "Enviar mensagem" do cartão: rola até o formulário e põe o foco no primeiro campo. */
  private irAoFormulario() {
    const secao = this.renderRoot.querySelector<HTMLElement>('#fale-comigo');
    secao?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    secao?.querySelector<HTMLInputElement>('input[name="nome"]')?.focus({ preventScroll: true });
  }

  /**
   * Cartão do corretor (bloco "contato", #290): foto, nome, "Corretor(a) de imóveis" com o CRECI só se
   * houver (D-93: sem CRECI, a linha não cita CRECI nem diz que falta) e os botões WhatsApp, Instagram e
   * Enviar mensagem, cada um só quando faz sentido. Bloco desligado: nada.
   */
  private cartaoCorretor() {
    const contato = this.contato();
    if (!contato) return nothing;
    const p = this.pagina!;
    const zap = this.whatsapp('Olá! Vi sua página e quero falar sobre imóveis.');
    const ig = contato.instagram && /^[A-Za-z0-9._]{1,30}$/.test(contato.instagram) ? contato.instagram : null;
    const formulario = this.bloco('formulario') && (!!p.url_formulario || !!this.previa);
    return html`<section class="caixa cartao-corretor ${this.destaque('contato')}" aria-label="Cartão do corretor">
      <div class="quem">
        ${this.fotoOuIniciais()}
        <div><div class="nome">${p.nome}</div><div class="suave">Corretor(a) de imóveis${p.creci ? ` · CRECI ${p.creci}` : ''}</div></div>
      </div>
      ${zap || ig || formulario
        ? html`<div class="acoes">
            ${zap ? html`<a class="botao" href=${zap} target="_blank" rel="noopener" @click=${() => this.abrirWhatsapp('cartao_corretor')}>WhatsApp</a>` : nothing}
            ${ig ? html`<a class="botao contorno" href="https://instagram.com/${encodeURIComponent(ig)}" target="_blank" rel="noopener" aria-label=${`Instagram @${ig}`}>Instagram</a>` : nothing}
            ${formulario ? html`<button class="botao contorno" type="button" @click=${() => this.irAoFormulario()}>Enviar mensagem</button>` : nothing}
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

  private renderPagina() {
    const blocos = this.pagina!.blocos;
    // Destaques não se repetem em "Imóveis à venda" (#181): a lista geral mostra só os outros.
    const destaques = blocos.find((b) => b.tipo === 'destaques');
    const emDestaque = new Set(destaques ? (destaques.codigos ?? []).filter((c) => this.imoveis.some((i) => i.codigo === c)) : []);
    const demais = this.imoveis.filter((i) => !emDestaque.has(i.codigo));
    // Busca (#291): filtra só a lista do bloco Imóveis; os destaques ficam como estão.
    const comBusca = this.temBusca(demais);
    const achados = comBusca ? filtrarCartoes(demais, this.filtros) : demais;
    const barra = comBusca ? this.busca(demais, achados.length) : nothing;
    const vitrine = this.tema === 'vitrine';
    return html`
      ${this.topo()}
      ${comBusca && vitrine ? html`<div class="faixa-busca">${barra}</div>` : nothing}
      <div class="conteudo">
        ${blocos.map((b) => {
          // Apresentação: o primeiro bloco abaixo da capa (M6), e não mais dentro dela.
          if (b.tipo === 'apresentacao') {
            const texto = [b.titulo, b.texto].filter(Boolean);
            return texto.length
              ? html`<section class=${this.destaque('apresentacao')}>${b.titulo ? html`<h2>${b.titulo}</h2>` : nothing}${b.texto ? html`<p class="texto suave">${b.texto}</p>` : nothing}</section>`
              : nothing;
          }
          if (b.tipo === 'destaques') {
            const lista = [...emDestaque].map((c) => this.imoveis.find((i) => i.codigo === c)!);
            return lista.length ? html`<section class=${this.destaque('destaques')}><h2>${b.titulo || 'Imóveis em destaque'}</h2><div class="grade">${lista.map((i) => this.cartao(i))}</div></section>` : nothing;
          }
          if (b.tipo === 'imoveis') {
            if (!demais.length && emDestaque.size) return nothing;
            return html`<section class=${this.destaque('imoveis')}>
              <h2>${b.titulo || 'Imóveis'}</h2>
              ${comBusca && !vitrine ? barra : nothing}
              ${achados.length
                ? html`<div class="grade">${achados.map((i) => this.cartao(i))}</div>`
                : comBusca
                  ? html`<div class="busca-vazia"><p role="status">Nenhum imóvel com esses filtros.</p>
                      <button type="button" class="botao contorno" @click=${() => this.limparFiltros()}>Limpar filtros</button></div>`
                  : html`<p class="suave">Novos imóveis em breve.</p>`}
            </section>`;
          }
          if (b.tipo === 'sobre' && b.texto) return html`<section class=${this.destaque('sobre')}><h2>${b.titulo || 'Sobre mim'}</h2><div class="caixa texto">${b.texto}</div></section>`;
          if (b.tipo === 'bairros' && b.lista?.length) {
            return html`<section class=${this.destaque('bairros')}><h2>${b.titulo || 'Onde eu atendo'}</h2><ul class="etiquetas">${b.lista.map((x) => html`<li>${x}</li>`)}</ul></section>`;
          }
          if (b.tipo === 'formulario') return this.formulario(b.titulo || 'Fale comigo');
          if (b.tipo === 'contato') return this.cartaoCorretor();
          return nothing;
        })}
      </div>
      ${this.rodape()}
      ${this.botaoFixo()}
      ${this.atendente()}
    `;
  }

  private renderImovel() {
    const im = this.imovel!;
    const caracteristicas: string[] = im.caracteristicas ?? [];
    // Quartos, área e vagas vão com ícone; o resto, em texto logo abaixo.
    const detalhes = [
      im.area_util_m2 && im.area_total_m2 ? `${im.area_total_m2} m² de área total` : null,
      im.suites ? `${im.suites} suíte${im.suites > 1 ? 's' : ''}` : null,
      im.banheiros ? `${im.banheiros} banheiro${im.banheiros > 1 ? 's' : ''}` : null,
    ].filter(Boolean);
    const custos = [im.condominio_c ? `Condomínio ${reais(im.condominio_c)}` : null, im.iptu_anual_c ? `IPTU ${reais(im.iptu_anual_c)}/ano` : null].filter(Boolean);
    return html`
      ${this.topo()}
      <div class="conteudo">
        <p><a href="/portal_corretor/p?c=${encodeURIComponent(this.pagina!.endereco)}">← Todos os imóveis</a></p>
        ${im.fotos?.length
          ? html`<div class="galeria">${im.fotos.map(
              (f: { url: string; legenda: string | null }, n: number) =>
                html`<img src=${f.url} alt=${f.legenda ?? `Foto ${n + 1} do imóvel`} loading="lazy" role="button" tabindex="0"
                  @click=${(e: Event) => this.abrirFoto(f.url, e.currentTarget as HTMLElement)} @keydown=${(e: KeyboardEvent) => {
                    if (e.key !== 'Enter' && e.key !== ' ') return;
                    e.preventDefault();
                    this.abrirFoto(f.url, e.currentTarget as HTMLElement);
                  }} />`,
            )}</div>`
          : nothing}
        <section>
          <div class="suave">${im.codigo} · ${ROTULO_TIPO_IMOVEL[im.tipo] ?? im.tipo}${im.situacao === 'reservado' ? ' · Reservado' : ''}</div>
          <h2>${im.titulo ?? ROTULO_TIPO_IMOVEL[im.tipo] ?? 'Imóvel'}</h2>
          <div class="preco">${reais(im.preco_c)}</div>
          <div class="suave">${[enderecoEmTexto(im.endereco), local(im), im.uf].filter(Boolean).join(' · ')}</div>
          ${iconesImovel(im)}
          ${detalhes.length ? html`<div class="suave">${detalhes.join(' · ')}</div>` : nothing}
          ${custos.length ? html`<div class="suave">${custos.join(' · ')}</div>` : nothing}
        </section>
        ${im.descricao ? html`<section><div class="caixa texto">${im.descricao}</div></section>` : nothing}
        ${caracteristicas.length ? html`<section><h2>Características</h2><ul class="etiquetas">${caracteristicas.map((c) => html`<li>${c}</li>`)}</ul></section>` : nothing}
        ${this.formulario('Quero saber mais')}
      </div>
      ${this.rodape()}
      ${this.botaoFixo()}
      ${this.atendente()}
      ${this.foto
        ? html`<div class="tela-cheia" role="dialog" aria-modal="true" aria-label="Foto em tela cheia" @click=${() => this.fecharFoto()} @keydown=${(e: KeyboardEvent) => e.key === 'Escape' && this.fecharFoto()}>
            <img src=${this.foto} alt="Foto do imóvel em tela cheia" />
            <button class="botao claro" type="button" @click=${() => this.fecharFoto()}>Fechar</button>
          </div>`
        : nothing}
    `;
  }

  render() {
    if (this.estado === 'carregando') return html`<div class="centro suave">Carregando…</div>`;
    if (this.estado === 'nao_encontrada') {
      return html`<div class="centro"><h2>Página não encontrada</h2><p class="suave">O endereço pode ter mudado ou o imóvel não está mais anunciado.</p></div>`;
    }
    if (this.estado === 'falha') {
      return html`<div class="centro"><h2>Não foi possível abrir agora</h2><p><button class="botao" @click=${() => { this.estado = 'carregando'; void this.carregar(); }}>Tentar de novo</button></p></div>`;
    }
    if (this.previa) return html`<div @click=${(e: Event) => this.segurarLinks(e)}>${this.renderPagina()}</div>`;
    return this.imovel ? this.renderImovel() : this.renderPagina();
  }
}
