import { LitElement, html, nothing, type TemplateResult } from 'lit';
import { customElement, state } from 'lit/decorators.js';
import type { UrbiVersoAPI } from '@urbiverso/sdk';
import { linkWhatsapp } from '../../comum/pagina';
import { enderecoEmTexto } from '../../comum/imoveis';
import {
  abasDoPortal,
  atalhosDoPortal,
  avisoPrivacidadePortal,
  centavosDoValor,
  diaMesCurto,
  ofertaPlausivel,
  ofertaProvavel,
  precisaDeVoce,
  propostaAceitavel,
  quandoCurto,
  REACOES_PORTAL,
  telaDoEndereco,
  type NegociacaoPublica,
  type PropostaPublica,
  type SituacaoNegociacao,
  type TelaPortal,
  chipDeVisita,
  estadoDoErro,
  PROPOSTA_NAO_REGISTRADA,
  imoveisDoPortal,
  recadosDasSelecoes,
} from '../../comum/portal-cliente';
import { linkComoChegar, linkRoteiro, lugarNoMapa, quantoFalta, roteiroPorDia, type VisitaDoPortal } from '../../comum/roteiro';
import { ROTULO_TIPO_IMOVEL } from '../apoio';
import { estiloPortalMiami, estiloPublico, estiloTemas } from './estilo';

declare const urbiVerso: UrbiVersoAPI;

// Seleção (`/portal_corretor/s?t=<token>`) e Portal do Cliente (`/portal_corretor/c?t=<token>`) no padrão
// Miami (I9, #388; referências R4-Portal, R4-Portal-selecao e R4-Portal-proposta): uma coluna só, com a
// entrada pelo link ("Precisa de você" e os atalhos) e as telas que ela abre — Imóveis para você, Sua
// proposta, Conversa, Suas visitas e Arquivos. Página pública: lê a vitrine pela rota anônima e manda
// reações e pedidos ao webhook. O comportamento é o de antes (blocos 5b, 9 e B9); muda a cara e a entrada.

type Linha = Record<string, any>;
const reais = (c: number | null | undefined) => (c ? (c / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 }) : 'Preço sob consulta');
const nomeImovel = (i: Linha) => i.titulo ?? ROTULO_TIPO_IMOVEL[i.tipo] ?? i.tipo ?? i.codigo;
// Fuso da conta do corretor (vem no portal publicado): a hora da visita é a mesma em qualquer navegador.
let fusoDaConta: string | undefined;
const tz = () => (fusoDaConta ? { timeZone: fusoDaConta } : {});
const fuso = () => fusoDaConta ?? 'America/Sao_Paulo';
const diaHora = (q: string) => new Date(q).toLocaleString('pt-BR', { weekday: 'long', day: '2-digit', month: 'long', hour: '2-digit', minute: '2-digit', ...tz() });
const hora = (q: string) => new Date(q).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', ...tz() });
const diaCurto = (q: string) => new Date(q).toLocaleDateString('pt-BR', { day: '2-digit', month: 'long', ...tz() });
const token = () => new URLSearchParams(window.location.search).get('t') ?? '';
const SITUACAO_TEXTO: Record<SituacaoNegociacao, string> = {
  sua_vez: 'Sua vez de responder',
  com_o_corretor: 'Com o corretor',
  com_o_proprietario: 'Aguardando a decisão do proprietário',
  fechada: 'Negócio fechado',
  encerrada: 'Encerrada',
  pausada: 'Pausada',
};
const ESTADO_PROPOSTA: Partial<Record<PropostaPublica['estado'], string>> = {
  aceita: 'aceita',
  recusada: 'recusada',
  substituida: 'substituída',
  expirada: 'expirada',
};
const primeiroNome = (nome: string | null | undefined) => String(nome ?? '').trim().split(/\s+/)[0] || 'o corretor';
const SETA = html`<svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6l6 6-6 6"/></svg>`;

async function postar(url: string, corpo: unknown): Promise<{ ok: boolean; mensagem?: string; codigo?: string }> {
  try {
    const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) });
    if (r.ok) return { ok: true };
    const d = await r.json().catch(() => ({}));
    return { ok: false, codigo: d.codigo, mensagem: d.mensagem || (r.status === 404 ? 'Este link expirou. Peça um novo ao corretor.' : 'Não foi possível enviar agora.') };
  } catch {
    return { ok: false, mensagem: 'Sem conexão. Tente de novo.' };
  }
}

/** Estado de envio por imóvel: um envio por vez, o comentário aberto e o aviso ao lado do próprio imóvel. */
export interface EstadoReacoes {
  enviando: Set<string>;
  avisos: Map<string, { ok: boolean; texto: string }>;
  comentando: string | null;
}

interface OpcoesItem {
  reagir: ((codigo: string, reacao: string) => void) | null;
  comentar: ((codigo: string, texto: string) => void) | null;
  abrirComentario: (codigo: string | null) => void;
  chip?: string | null;
}

/** "110 m² · 3 qts · 2 vagas · Sudoeste" (R4): o bairro só se o título ainda não o cita. */
function dadosDoImovel(i: Linha): string {
  const titulo = String(i.titulo ?? '');
  const area = i.area_util_m2 ?? i.area_total_m2;
  return [
    area ? `${area} m²` : null,
    i.quartos ? `${i.quartos} qt${i.quartos > 1 ? 's' : ''}` : null,
    i.vagas ? `${i.vagas} vaga${i.vagas > 1 ? 's' : ''}` : null,
    i.bairro && !titulo.includes(i.bairro) ? i.bairro : !i.bairro && i.cidade ? i.cidade : null,
  ].filter(Boolean).join(' · ');
}

/**
 * Um imóvel da seleção (R4-Portal-selecao): foto, nome, a linha mono, o preço e as reações em pílulas
 * de contorno — a escolhida fica preenchida. "Conversar sobre o preço" fica (F23) e "Comentar" também.
 */
function itemSelecao(i: Linha, estado: EstadoReacoes, o: OpcoesItem): TemplateResult {
  const aviso = estado.avisos.get(i.codigo);
  const ocupado = estado.enviando.has(i.codigo);
  return html`<article class="imovel">
    ${i.fotos?.length
      ? html`<div class="galeria">${i.fotos.map((f: Linha, n: number) => html`<img src=${f.url} alt=${f.legenda ?? `Foto ${n + 1} de ${i.fotos.length}: ${nomeImovel(i)}`} loading="lazy" />`)}</div>`
      : html`<div class="sem-foto" role="img" aria-label=${`Sem foto: ${nomeImovel(i)}`}></div>`}
    <div class="corpo">
      <div class="cabeca">
        <div class="titulo">${nomeImovel(i)}</div>
        ${o.chip ? html`<span class="chip">${o.chip}</span>` : nothing}
      </div>
      <div class="dados">${dadosDoImovel(i)}${i.fotos?.length > 1 ? ` · ${i.fotos.length} fotos` : ''}</div>
      <div class="preco">${reais(i.preco_c)}</div>
      ${i.descricao ? html`<details><summary>Ver descrição</summary><p class="texto">${i.descricao}</p></details>` : nothing}
      ${o.reagir
        ? html`<div class="pilulas" role="group" aria-label=${`O que você achou de ${nomeImovel(i)}?`}>
            ${REACOES_PORTAL.map(
              (r) => html`<button class="botao contorno" type="button" aria-pressed=${i.reacao === r.valor ? 'true' : 'false'} ?disabled=${ocupado} @click=${() => o.reagir!(i.codigo, r.valor)}>${r.rotulo}</button>`,
            )}
            ${o.comentar
              ? html`<button class="botao contorno" type="button" aria-expanded=${estado.comentando === i.codigo ? 'true' : 'false'} ?disabled=${ocupado} @click=${() => o.abrirComentario(estado.comentando === i.codigo ? null : i.codigo)}>Comentar</button>`
              : nothing}
          </div>
          ${o.comentar && estado.comentando === i.codigo
            ? html`<form
                @submit=${(e: Event) => {
                  e.preventDefault();
                  const t = String(new FormData(e.target as HTMLFormElement).get('comentario') ?? '').trim();
                  if (t) o.comentar!(i.codigo, t);
                }}
              >
                <label>Seu comentário sobre este imóvel<textarea name="comentario" required maxlength="300"></textarea></label>
                <div><button class="botao" type="submit" ?disabled=${ocupado}>${ocupado ? 'Enviando…' : 'Enviar comentário'}</button></div>
              </form>`
            : nothing}
          ${aviso ? html`<div class="aviso ${aviso.ok ? '' : 'erro'}" role=${aviso.ok ? 'status' : 'alert'}>${aviso.texto}</div>` : nothing}`
        : nothing}
    </div>
  </article>`;
}

/** Rótulo mono do alto: "Corretor Exemplo · corretor de imóveis", com o CRECI só se existir (D-93). */
function rotuloDoCorretor(corretor: Linha | null): TemplateResult {
  const nome = corretor?.nome ?? 'Seu corretor';
  return html`<div class="rotulo-mi">${nome} · corretor de imóveis${corretor?.creci ? ` · CRECI ${corretor.creci}` : ''}</div>`;
}

/** Rodapé de todas as telas: o nome, o WhatsApp do corretor (se houver) e o aviso de privacidade. */
function rodape(corretor: Linha | null, zap: string | null, aberto: boolean, alternar: () => void): TemplateResult {
  const nome = corretor?.nome ?? 'Seu corretor';
  return html`<footer class="rodape-portal">
    <div class="assinatura">© ${new Date().getFullYear()} ${nome}${corretor?.creci ? ` · CRECI ${corretor.creci}` : ''}</div>
    ${zap ? html`<div class="zap"><a class="botao contorno" href=${zap} target="_blank" rel="noopener">Falar no WhatsApp</a></div>` : nothing}
    <div><button class="link" type="button" aria-controls="aviso-privacidade" aria-expanded=${aberto ? 'true' : 'false'} @click=${alternar}>Aviso de privacidade</button></div>
    ${aberto ? html`<div id="aviso-privacidade" class="aviso-privacidade"><strong>Aviso de privacidade.</strong> ${avisoPrivacidadePortal(nome)}</div>` : nothing}
  </footer>`;
}

/**
 * Reação com resposta imediata na tela; um envio por imóvel de cada vez (os botões dele ficam
 * desligados até a resposta). Se o envio falha, volta ao que era e avisa ao lado do imóvel.
 */
async function enviarReacao(selecao: Linha, codigo: string, reacao: string, estado: EstadoReacoes, atualizar: () => void) {
  const item = selecao.itens.find((i: Linha) => i.codigo === codigo);
  if (!item || !selecao.url_reacao || estado.enviando.has(codigo)) return;
  const antes = item.reacao;
  item.reacao = reacao;
  estado.enviando.add(codigo);
  estado.avisos.delete(codigo);
  atualizar();
  const r = await postar(selecao.url_reacao, { imovel_codigo: codigo, reacao });
  estado.enviando.delete(codigo);
  if (!r.ok) {
    item.reacao = antes;
    estado.avisos.set(codigo, { ok: false, texto: r.mensagem ?? 'Não foi possível enviar.' });
  } else if (reacao === 'quero_visitar') {
    estado.avisos.set(codigo, { ok: true, texto: 'Pedido de visita enviado. O corretor vai combinar o horário com você.' });
  } else if (reacao === 'conversar_preco') {
    estado.avisos.set(codigo, { ok: true, texto: 'Recebido. O corretor vai falar com você sobre o preço deste imóvel.' });
  }
  atualizar();
}

/**
 * "Comentar" (M5): vai pelo mesmo `reacao_selecao`, junto com a reação já dada. Sem reação ainda,
 * no portal vira mensagem ao corretor (`acao_cliente`) citando o imóvel; na seleção avulsa, pede
 * antes o Gostei ou o Não é para mim.
 */
async function enviarComentario(selecao: Linha, codigo: string, texto: string, urlAcoes: string | null, estado: EstadoReacoes, atualizar: () => void) {
  const item = selecao.itens.find((i: Linha) => i.codigo === codigo);
  if (!item || estado.enviando.has(codigo)) return;
  let r: { ok: boolean; mensagem?: string };
  estado.avisos.delete(codigo);
  if (item.reacao && selecao.url_reacao) {
    estado.enviando.add(codigo);
    atualizar();
    r = await postar(selecao.url_reacao, { imovel_codigo: codigo, reacao: item.reacao, comentario: texto });
  } else if (urlAcoes) {
    estado.enviando.add(codigo);
    atualizar();
    r = await postar(urlAcoes, { tipo: 'mensagem', texto: `Sobre o imóvel ${codigo} (${nomeImovel(item)}): ${texto}` });
  } else {
    estado.avisos.set(codigo, { ok: false, texto: 'Diga antes se gostou ou não deste imóvel.' });
    atualizar();
    return;
  }
  estado.enviando.delete(codigo);
  if (r.ok) {
    estado.comentando = null;
    estado.avisos.set(codigo, { ok: true, texto: 'Comentário enviado ao corretor.' });
  } else estado.avisos.set(codigo, { ok: false, texto: r.mensagem ?? 'Não foi possível enviar.' });
  atualizar();
}

/** "Link expirado" (token revogado, vencido ou trocado) e "tente de novo" (rede). */
function telaDeErro(estado: 'expirado' | 'falha', oQue: string, tentar: () => void): TemplateResult {
  if (estado === 'expirado') {
    return html`<main class="portal centro" role="alert"><h2>Link expirado</h2><p class="suave">${oQue} não está mais disponível por este link. Peça um novo ao corretor que enviou.</p></main>`;
  }
  return html`<main class="portal centro"><h2>Não foi possível abrir agora</h2><p><button class="botao" @click=${tentar}>Tentar de novo</button></p></main>`;
}

/** O padrão Miami é o único do Portal e da Seleção: o atributo é posto pelo componente, nunca vem do corretor. */
function emMiami(el: HTMLElement) {
  el.setAttribute('tema', 'miami');
}

@customElement('pc-selecao-publica')
export class PcSelecaoPublica extends LitElement {
  static styles = [estiloPublico, estiloTemas, estiloPortalMiami];

  @state() private selecao: Linha | null = null;
  @state() private estado: 'carregando' | 'pronto' | 'expirado' | 'falha' = 'carregando';
  @state() private avisoAberto = false;
  private reacoes: EstadoReacoes = { enviando: new Set(), avisos: new Map(), comentando: null };

  connectedCallback() {
    super.connectedCallback();
    emMiami(this);
    void this.carregar();
  }

  private async carregar() {
    try {
      const r = await urbiVerso.api(`/pub/portal_corretor/vitrine/selecao?t=${encodeURIComponent(token())}`, { anonimo: true });
      this.selecao = r.selecao;
      document.title = `${r.selecao.titulo} · ${r.selecao.corretor?.nome ?? 'Seu corretor'}`;
      this.estado = 'pronto';
    } catch (e) {
      this.estado = estadoDoErro(e);
    }
  }

  render() {
    if (this.estado === 'carregando') return html`<main class="portal centro suave">Carregando…</main>`;
    if (this.estado !== 'pronto') return telaDeErro(this.estado, 'Esta seleção', () => { this.estado = 'carregando'; void this.carregar(); });
    const s = this.selecao!;
    const atualizar = () => this.requestUpdate();
    const zap = s.corretor ? linkWhatsapp(s.corretor.telefone, `Olá! Vi a seleção "${s.titulo}".`) : null;
    return html`<main class="portal">
      ${rotuloDoCorretor(s.corretor)}
      <h1>${s.titulo || 'Imóveis para você'}</h1>
      <p class="sub">Diga o que achou de cada um; ${primeiroNome(s.corretor?.nome)} ajusta a busca.</p>
      ${s.expira_em ? html`<p class="sub mono">Seleção vale até ${diaCurto(s.expira_em)}</p>` : nothing}
      ${s.mensagem ? html`<section class="bloco"><p class="texto sem-margem">${s.mensagem}</p></section>` : nothing}
      ${s.itens.length
        ? s.itens.map((i: Linha) =>
            itemSelecao(i, this.reacoes, {
              reagir: (codigo, reacao) => enviarReacao(s, codigo, reacao, this.reacoes, atualizar),
              comentar: (codigo, texto) => enviarComentario(s, codigo, texto, null, this.reacoes, atualizar),
              abrirComentario: (codigo) => { this.reacoes.comentando = codigo; atualizar(); },
            }),
          )
        : html`<section class="bloco"><p class="suave sem-margem">Os imóveis desta seleção não estão mais anunciados. Fale com o corretor.</p></section>`}
      ${rodape(s.corretor, zap, this.avisoAberto, () => { this.avisoAberto = !this.avisoAberto; })}
    </main>`;
  }
}

@customElement('pc-portal-cliente')
export class PcPortalCliente extends LitElement {
  static styles = [estiloPublico, estiloTemas, estiloPortalMiami];

  @state() private portal: Linha | null = null;
  @state() private estado: 'carregando' | 'pronto' | 'expirado' | 'falha' = 'carregando';
  /** A tela aberta: a entrada ou uma das áreas (`#imoveis`, `#propostas`, `#conversa`, `#agenda`, `#arquivos`). */
  @state() private tela: TelaPortal = telaDoEndereco(window.location.hash);
  @state() private aviso: { ok: boolean; texto: string } | null = null;
  @state() private remarcando: number | null = null;
  @state() private enviando = false;
  @state() private marcando: number | null = null;
  @state() private avisoAberto = false;
  /** Proposta do vendedor cujo aceite espera a confirmação (o toque duplo evita aceite por engano). */
  @state() private confirmandoAceite: number | null = null;
  /** Negociação com o formulário de nova oferta aberto. */
  @state() private ofertando: number | null = null;
  /** Onde mostrar o aviso: perto do formulário que enviou. */
  @state() private avisoEm: string | null = null;
  /** Negociação com o campo "Falar com o corretor" aberto. */
  @state() private mensagemEm: number | null = null;
  /** Negociação cujo valor da oferta está inválido (liga o erro ao campo). */
  @state() private erroOferta: number | null = null;
  private reacoes: EstadoReacoes = { enviando: new Set(), avisos: new Map(), comentando: null };
  /** Releituras agendadas depois de oferta/aceite; saem com o componente. */
  private releituras: number[] = [];
  /** Negociação da oferta ou do aceite que acabou de sair, até a pessoa sair da tela. */
  private propostaEnviada: number | null = null;
  private aoVoltar = () => { this.tela = telaDoEndereco(window.location.hash); };

  connectedCallback() {
    super.connectedCallback();
    emMiami(this);
    window.addEventListener('hashchange', this.aoVoltar);
    void this.carregar();
  }

  disconnectedCallback() {
    this.cancelarReleituras();
    window.removeEventListener('hashchange', this.aoVoltar);
    super.disconnectedCallback();
  }

  private cancelarReleituras() {
    for (const t of this.releituras) clearTimeout(t);
    this.releituras = [];
  }

  /** A resposta chega quando o corretor (ou o Negociador) a registra: relê algumas vezes, sem piscar a tela. */
  private agendarReleituras() {
    this.cancelarReleituras();
    this.releituras = [2500, 8000, 20000, 45000].map((ms) => window.setTimeout(() => void this.carregar(true), ms));
  }

  /** Foco no elemento do portal assim que a tela se atualiza (confirmação, formulário). */
  private focar(seletor: string) {
    void this.updateComplete.then(() => this.renderRoot.querySelector<HTMLElement>(seletor)?.focus());
  }

  private async carregar(silencioso = false) {
    try {
      const r = await urbiVerso.api(`/pub/portal_corretor/vitrine/portal?t=${encodeURIComponent(token())}`, { anonimo: true });
      this.portal = r.portal;
      // A página ainda oferecia a proposta, e ela não valeu (#504): a releitura troca o "enviada" pela frase verdadeira.
      const recusada = (r.portal.negociacoes ?? []).find((n: NegociacaoPublica) => n.indisponivel && n.ref === this.propostaEnviada);
      if (recusada) {
        this.propostaEnviada = null;
        this.avisoEm = `negociacao-${recusada.ref}`;
        this.aviso = { ok: false, texto: PROPOSTA_NAO_REGISTRADA };
      }
      // Endereço com área que o cliente não tem (`#propostas` sem negociação): cai na entrada.
      if (this.tela !== 'inicio' && this.tela !== 'conversa' && !abasDoPortal(r.portal).some((a) => a.id === this.tela)) this.tela = 'inicio';
      document.title = `Meu atendimento · ${r.portal.corretor?.nome ?? 'Seu corretor'}`;
      this.estado = 'pronto';
    } catch (e) {
      // Releitura em segundo plano que falha não derruba a tela que já está pronta.
      if (!silencioso) this.estado = estadoDoErro(e);
    }
  }

  /** Abre uma tela e guarda no endereço (`#imoveis`), sem perder o token da busca; a entrada não tem âncora. */
  private irPara(tela: TelaPortal) {
    this.tela = tela;
    this.aviso = null;
    this.avisoEm = null;
    this.propostaEnviada = null;
    try {
      history.pushState(null, '', `${window.location.pathname}${window.location.search}${tela === 'inicio' ? '' : `#${tela}`}`);
    } catch {
      // sem histórico (pré-visualização): só a tela muda
    }
    void this.updateComplete.then(() => {
      window.scrollTo?.(0, 0);
      this.renderRoot.querySelector<HTMLElement>('h1')?.focus();
    });
  }

  /** O cliente marca uma pendência como feita: sai da lista na hora; se falhar, volta com o aviso. */
  private async feito(t: Linha) {
    if (this.marcando) return;
    this.marcando = t.ref;
    const r = await postar(this.portal!.url_acoes, { tipo: 'tarefa_feita', tarefa: t.ref });
    this.marcando = null;
    this.avisoEm = 'tarefas';
    if (r.ok) {
      this.portal = { ...this.portal, tarefas: this.portal!.tarefas.filter((x: Linha) => x.ref !== t.ref) };
      this.aviso = { ok: true, texto: 'Pronto! O corretor foi avisado.' };
    } else this.aviso = { ok: false, texto: r.mensagem ?? 'Não foi possível enviar.' };
  }

  private async acao(ev: Event, corpo: Record<string, unknown>) {
    ev.preventDefault();
    const form = ev.target as HTMLFormElement;
    const texto = String(new FormData(form).get('texto') ?? '').trim();
    if (corpo.tipo === 'mensagem' && !texto) return;
    this.enviando = true;
    const r = await postar(this.portal!.url_acoes, { ...corpo, ...(texto ? { texto } : {}) });
    this.enviando = false;
    this.avisoEm = corpo.tipo === 'remarcar' ? `visita-${corpo.visita}` : 'mensagem';
    this.aviso = r.ok ? { ok: true, texto: corpo.tipo === 'remarcar' ? 'Pedido enviado. O corretor vai propor outro horário.' : 'Mensagem enviada ao corretor.' } : { ok: false, texto: r.mensagem ?? 'Não foi possível enviar.' };
    if (r.ok) {
      form.reset();
      this.remarcando = null;
    }
  }

  /** Arquivo de calendário da visita (abre no calendário do celular). */
  private calendario(v: Linha): string {
    const inicio = new Date(v.quando);
    const fim = new Date(inicio.getTime() + 3600e3);
    const f = (d: Date) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
    const titulo = `Visita: ${v.imovel?.titulo ?? v.imovel?.codigo ?? 'imóvel'}`.replace(/[,;\n]/g, ' ');
    const lugar = [enderecoEmTexto(v.imovel?.endereco), v.imovel?.bairro, v.imovel?.cidade].filter(Boolean).join(' - ').replace(/[,;\n]/g, ' ');
    // Horários em UTC (sufixo Z): o calendário do celular converte para o fuso dele.
    const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Portal do Corretor//PT', 'BEGIN:VEVENT', `UID:visita-${v.ref}@portal-corretor`, `DTSTAMP:${f(new Date())}`, `DTSTART:${f(inicio)}`, `DTEND:${f(fim)}`, `SUMMARY:${titulo}`, lugar ? `LOCATION:${lugar}` : '', 'END:VEVENT', 'END:VCALENDAR'].filter(Boolean).join('\r\n') + '\r\n';
    return `data:text/calendar;charset=utf-8,${encodeURIComponent(ics)}`;
  }

  /** Uma visita do roteiro; com mais de uma no dia, ganha o número da parada. */
  private visita(v: Linha, numero: number | null) {
    const chegar = linkComoChegar(v.imovel);
    const lugar = lugarNoMapa(v.imovel);
    const falta = quantoFalta(v.quando, new Date(), fusoDaConta);
    return html`<li class=${numero ? 'parada' : ''}>
      ${numero ? html`<span class="numero" aria-label=${`Parada ${numero}`}>${numero}</span>` : nothing}
      <h3>${numero ? hora(v.quando) : diaHora(v.quando)}${falta ? html` <span class="chip">${falta}</span>` : nothing}</h3>
      <div>${v.imovel?.titulo ?? v.imovel?.codigo ?? 'Visita'}</div>
      <div class="suave">${[enderecoEmTexto(v.imovel?.endereco), v.imovel?.bairro, v.imovel?.cidade].filter(Boolean).join(' · ')}</div>
      <div class="pilulas">
        ${chegar ? html`<a class="botao contorno" href=${chegar} target="_blank" rel="noopener">${lugar?.exato ? 'Como chegar' : 'Ver o bairro no mapa'}</a>` : nothing}
        <a class="botao contorno" href=${this.calendario(v)} download="visita.ics">Adicionar ao calendário</a>
        <button class="botao contorno" type="button" aria-expanded=${this.remarcando === v.ref ? 'true' : 'false'} @click=${() => (this.remarcando = this.remarcando === v.ref ? null : v.ref)}>Pedir para remarcar</button>
      </div>
      ${this.avisoEm === `visita-${v.ref}` && this.aviso ? html`<div class="aviso ${this.aviso.ok ? '' : 'erro'}" role=${this.aviso.ok ? 'status' : 'alert'}>${this.aviso.texto}</div>` : nothing}
      ${this.remarcando === v.ref
        ? html`<form @submit=${(e: Event) => this.acao(e, { tipo: 'remarcar', visita: v.ref })}>
            <label>Qual horário fica melhor? (opcional)<textarea name="texto" maxlength="1000"></textarea></label>
            <div><button class="botao" type="submit" ?disabled=${this.enviando}>Enviar pedido</button></div>
          </form>`
        : nothing}
    </li>`;
  }

  /** Visitas por dia: um dia com várias vira roteiro numerado, com o trajeto todo no mapa. */
  private agenda(agenda: VisitaDoPortal[]) {
    return roteiroPorDia(agenda, fusoDaConta).map(({ dia, visitas }) => {
      const varias = visitas.length > 1;
      const mapa = varias ? linkRoteiro(visitas) : null;
      return html`${varias
          ? html`<div class="dia-roteiro">
              <h2>Roteiro de ${new Date(`${dia}T12:00:00`).toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: 'long' })} · ${visitas.length} visitas</h2>
              ${mapa ? html`<a href=${mapa} target="_blank" rel="noopener">Ver o roteiro no mapa</a>` : nothing}
            </div>`
          : nothing}
        <ul class="lista-mi">${visitas.map((v, i) => this.visita(v, varias ? i + 1 : null))}</ul>`;
    });
  }

  /** Linha do tempo vertical; portal publicado antes do bloco 9 (sem `eventos`) mostra o começo e as contagens. */
  private jornada(j: Linha) {
    const eventos: Linha[] = j.eventos ?? [
      ...(j.visitas_feitas ? [{ tipo: 'visita', quando: null, texto: `${j.visitas_feitas} visita${j.visitas_feitas > 1 ? 's' : ''} feita${j.visitas_feitas > 1 ? 's' : ''}` }] : []),
      ...(j.imoveis_recebidos ? [{ tipo: 'selecao', quando: null, texto: `${j.imoveis_recebidos} imóve${j.imoveis_recebidos > 1 ? 'is' : 'l'} recebido${j.imoveis_recebidos > 1 ? 's' : ''}` }] : []),
      { tipo: 'inicio', quando: `${j.desde}T12:00:00.000Z`, texto: 'Começamos a busca' },
    ];
    return html`<ol class="jornada">
      ${eventos.map(
        (e) => html`<li class=${e.tipo}>
          <div>${e.texto}</div>
          ${e.quando ? html`<div class="suave">${new Date(e.quando).toLocaleDateString('pt-BR', { day: '2-digit', month: 'long', year: 'numeric', ...tz() })}</div>` : nothing}
        </li>`,
      )}
    </ol>`;
  }

  /** Mensagem escrita no compositor (fica na tela até a vitrine trazer a gravada). */
  @state() private enviadas: { texto: string; em: string }[] = [];

  /** Hora do balão: "10:39" hoje; "seg 10:31" em outro dia. */
  private horaDoBalao(q: string | null) {
    if (!q) return '';
    const d = new Date(q);
    const h = hora(q);
    return d.toLocaleDateString('sv-SE', tz()) === new Date().toLocaleDateString('sv-SE', tz()) ? h : `${d.toLocaleDateString('pt-BR', { weekday: 'short', ...tz() }).replace('.', '')} ${h}`;
  }

  /** Cartão de imóvel na conversa: com a foto e as reações quando o imóvel está numa seleção do cliente. */
  private cartaoNaConversa(m: Linha, p: Linha) {
    const naSelecao = imoveisDoPortal(p.selecoes ?? []).find((x) => x.imovel.codigo === m.imovel?.codigo);
    const i = naSelecao?.imovel ?? m.imovel ?? {};
    const atualizar = () => this.requestUpdate();
    const ocupado = this.reacoes.enviando.has(i.codigo);
    const aviso = this.reacoes.avisos.get(i.codigo);
    return html`<div class="balao cartao-chat">
      ${i.fotos?.[0]?.url ? html`<img src=${i.fotos[0].url} alt=${nomeImovel(i)} loading="lazy" />` : html`<div class="sem-foto"></div>`}
      <div class="corpo">
        <div class="titulo">${nomeImovel(i)}</div>
        ${dadosDoImovel(i) ? html`<div class="dados">${dadosDoImovel(i)}</div>` : nothing}
        <div class="preco">${reais(i.preco_c)}</div>
        ${aviso ? html`<div class="aviso ${aviso.ok ? '' : 'erro'}" role=${aviso.ok ? 'status' : 'alert'}>${aviso.texto}</div>` : nothing}
      </div>
      ${naSelecao
        ? html`<div class="botoes" role="group" aria-label=${`O que você achou de ${nomeImovel(i)}?`}>
            ${[{ valor: 'gostei', rotulo: 'Gostei' }, { valor: 'quero_visitar', rotulo: 'Quero visitar' }].map(
              (r) => html`<button type="button" aria-pressed=${i.reacao === r.valor ? 'true' : 'false'} ?disabled=${ocupado} @click=${() => enviarReacao(naSelecao.selecao, i.codigo, r.valor, this.reacoes, atualizar)}>${r.rotulo}</button>`,
            )}
          </div>`
        : nothing}
    </div>`;
  }

  /** Um balão da conversa: texto, seleção (com "Ver imóveis") ou cartão de imóvel. */
  private balao(m: Linha, p: Linha) {
    const corretor = primeiroNome(p.corretor?.nome);
    if (m.tipo === 'imovel' && m.imovel) return this.cartaoNaConversa(m, p);
    const voce = m.de === 'voce';
    const texto =
      m.tipo === 'selecao'
        ? `Separei ${m.selecao?.quantidade ? `${m.selecao.quantidade} imóve${m.selecao.quantidade > 1 ? 'is' : 'l'}` : 'imóveis'} para você${m.selecao?.titulo ? `: ${m.selecao.titulo}` : ''}.`
        : (m.texto ?? '');
    if (!texto) return nothing;
    // Sem espaço em branco entre os filhos: o `white-space: pre-line` do texto contaria cada quebra de linha do
    // modelo como linha em branco dentro do balão.
    return html`<div class="balao ${voce ? 'voce' : ''}">${voce ? nothing : html`<div class="autor">${corretor}</div>`}<div class="texto-balao">${texto}</div>${m.tipo === 'selecao' ? html`<div><button class="botao contorno" type="button" @click=${() => this.irPara('imoveis')}>Ver imóveis</button></div>` : nothing}<span class="hora">${this.horaDoBalao(m.em)}</span></div>`;
  }

  /** Envio pelo compositor: vai ao `acao_cliente` (tipo `mensagem`); aparece na hora e a tela relê. */
  private async escrever(ev: Event) {
    ev.preventDefault();
    const form = ev.target as HTMLFormElement;
    const texto = String(new FormData(form).get('texto') ?? '').trim();
    if (!texto || this.enviando) return;
    this.enviando = true;
    const r = await postar(this.portal!.url_acoes, { tipo: 'mensagem', texto });
    this.enviando = false;
    this.avisoEm = 'mensagem';
    if (r.ok) {
      form.reset();
      this.aviso = null;
      this.enviadas = [...this.enviadas, { texto, em: new Date().toISOString() }];
      this.agendarReleituras();
    } else this.aviso = { ok: false, texto: r.mensagem ?? 'Não foi possível enviar.' };
  }

  /**
   * Entrada pelo link (R4-Portal): "Precisa de você" com o que espera resposta, "O que falta de você"
   * (as pendências que o corretor pediu) e os atalhos das áreas, cada um com o estado real dela.
   */
  private telaInicio(p: Linha) {
    const precisa = precisaDeVoce(p, Date.now(), fuso());
    const atalhos = atalhosDoPortal(p, Date.now(), fuso());
    const tarefas: Linha[] = p.tarefas ?? [];
    return html`
      ${precisa
        ? html`<section class="bloco precisa" aria-labelledby="precisa">
            <div class="etiqueta">Precisa de você</div>
            <div class="titulo-bloco" id="precisa">${precisa.titulo}</div>
            ${precisa.detalhe ? html`<div class="detalhe">${precisa.detalhe}</div>` : html`<div class="detalhe"></div>`}
            <button class="botao" type="button" @click=${() => this.irPara(precisa.tela)}>${precisa.botao}</button>
          </section>`
        : nothing}
      ${tarefas.length || this.avisoEm === 'tarefas'
        ? html`<section class="bloco" aria-labelledby="falta">
            <div class="etiqueta" id="falta">O que falta de você</div>
            ${tarefas.length
              ? tarefas.map(
                  (t) => html`<div class="pendencia">
                    <span>${t.texto}</span>
                    <button class="botao contorno" type="button" ?disabled=${this.marcando !== null} aria-label=${`Feito: ${t.texto}`} @click=${() => this.feito(t)}>${this.marcando === t.ref ? 'Enviando…' : 'Feito'}</button>
                  </div>`,
                )
              : html`<p class="suave depois-etiqueta">Nada pendente agora.</p>`}
            ${this.avisoEm === 'tarefas' && this.aviso ? html`<div class="aviso ${this.aviso.ok ? '' : 'erro'}" role=${this.aviso.ok ? 'status' : 'alert'}>${this.aviso.texto}</div>` : nothing}
          </section>`
        : nothing}
      <nav class="bloco atalhos" aria-label="Seu atendimento">
        ${atalhos.map(
          (a) => html`<button type="button" @click=${() => this.irPara(a.tela)}>
            <span class="texto-atalho"><span class="nome">${a.titulo}</span><span class="estado">${a.linha}</span></span>
            <span class="seta">${SETA}</span>
          </button>`,
        )}
      </nav>
    `;
  }

  /**
   * Conversa (M4, #191; sem desenho na rodada 4, fica como estava, com a paleta Miami): as mensagens
   * trocadas com o corretor, os cartões de imóvel e o compositor de uma linha fixo no pé.
   */
  private telaConversa(p: Linha) {
    const nome = primeiroNome(p.corretor?.nome);
    const conversa: Linha[] = p.conversa ?? [];
    // O que o cliente escreveu e a vitrine ainda não trouxe.
    const gravadas = new Set(conversa.filter((m) => m.de === 'voce').map((m) => m.texto));
    const pendentes = this.enviadas.filter((e) => !gravadas.has(e.texto));
    return html`
      <div class="chat" role="log" aria-label=${`Conversa com ${nome}`}>
        ${conversa.length || pendentes.length
          ? html`${conversa.map((m) => this.balao(m, p))}${pendentes.map((e) => this.balao({ de: 'voce', tipo: 'texto', texto: e.texto, em: e.em }, p))}`
          : html`<p class="suave">Ainda não há mensagens por aqui. Escreva para ${nome}: a mensagem chega na hora.</p>`}
      </div>
      ${p.url_acoes
        ? html`<div class="compositor">
            ${this.avisoEm === 'mensagem' && this.aviso ? html`<div class="aviso ${this.aviso.ok ? '' : 'erro'}" role=${this.aviso.ok ? 'status' : 'alert'}>${this.aviso.texto}</div>` : nothing}
            <form @submit=${(e: Event) => this.escrever(e)}>
              <input name="texto" required maxlength="1000" autocomplete="off" placeholder=${`Escreva para o ${nome}`} aria-label=${`Escreva para o ${nome}`} />
              <button type="submit" ?disabled=${this.enviando} aria-label="Enviar">
                <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 2 11 13M22 2l-7 20-4-9-9-4z"/></svg>
              </button>
            </form>
          </div>`
        : nothing}
    `;
  }

  /** Imóveis para você (R4-Portal-selecao): o recado da seleção e cada imóvel com as reações. */
  private telaImoveis(p: Linha) {
    const lista = imoveisDoPortal(p.selecoes ?? []);
    const atualizar = () => this.requestUpdate();
    const recados = recadosDasSelecoes(p.selecoes ?? []);
    return html`
      ${recados.map(
        (r) => html`<section class="bloco">
          ${r.titulo ? html`<h2>${r.titulo}</h2>` : nothing}
          ${r.mensagem ? html`<p class="texto ${r.titulo ? 'depois-titulo' : 'sem-margem'}">${r.mensagem}</p>` : nothing}
        </section>`,
      )}
      ${lista.length
        ? lista.map(({ imovel, selecao }) =>
            itemSelecao(imovel, this.reacoes, {
              reagir: (codigo, reacao) => enviarReacao(selecao, codigo, reacao, this.reacoes, atualizar),
              comentar: (codigo, texto) => enviarComentario(selecao, codigo, texto, p.url_acoes ?? null, this.reacoes, atualizar),
              abrirComentario: (codigo) => { this.reacoes.comentando = codigo; atualizar(); },
              chip: chipDeVisita(imovel.codigo, p.agenda ?? [], Date.now(), p.fuso),
            }),
          )
        : html`<section class="bloco"><p class="suave sem-margem">Quando o corretor separar imóveis para você, eles aparecem aqui.</p></section>`}
    `;
  }

  /** Suas visitas: as visitas, com calendário e pedido de remarcar, e a jornada. */
  private telaAgenda(p: Linha) {
    return html`${p.agenda.length ? this.agenda(p.agenda) : html`<section class="bloco"><p class="suave sem-margem">Nenhuma visita marcada.</p></section>`}
      ${p.jornada ? html`<section class="secao"><h2>Sua jornada</h2>${this.jornada(p.jornada)}</section>` : nothing}`;
  }

  /** Oferta ou aceite: vai ao webhook do portal; o corretor (ou o Negociador) responde por aqui. */
  private async proposta(negociacao: number, corpo: Record<string, unknown>, ok: string) {
    this.enviando = true;
    const r = await postar(this.portal!.url_acoes, { ...corpo, negociacao });
    this.enviando = false;
    this.avisoEm = `negociacao-${negociacao}`;
    this.aviso = r.ok ? { ok: true, texto: ok } : { ok: false, texto: r.mensagem ?? 'Não foi possível enviar.' };
    if (r.ok) {
      this.confirmandoAceite = null;
      this.ofertando = null;
      this.propostaEnviada = negociacao;
      this.agendarReleituras();
    } else if (r.codigo === 'PROPOSTA_INDISPONIVEL') {
      // O imóvel saiu da carteira com a página aberta (#504): os botões saem já, e a releitura traz o resto.
      // Marcar aqui vale mesmo se a releitura falhar; a frase fica no aviso.
      this.confirmandoAceite = null;
      this.ofertando = null;
      this.mensagemEm = null;
      this.portal = { ...this.portal, negociacoes: this.portal!.negociacoes.map((n: NegociacaoPublica) => (n.ref === negociacao ? { ...n, pode_agir: false, indisponivel: true } : n)) };
      void this.carregar(true);
    }
  }

  private ofertar(ev: Event, n: NegociacaoPublica) {
    ev.preventDefault();
    const valor = centavosDoValor(String(new FormData(ev.target as HTMLFormElement).get('valor') ?? ''));
    if (!valor) {
      this.avisoEm = `negociacao-${n.ref}`;
      this.erroOferta = n.ref;
      this.aviso = { ok: false, texto: 'Escreva o valor em reais, por exemplo 1.380.000.' };
      this.focar(`#valor-${n.ref}`);
      return;
    }
    // #194: valor muito abaixo do pedido é quase sempre erro de digitação ("1.350" por R$ 1,35 mi).
    // A tela pergunta antes; o servidor recusa o que passar daqui sem consumir rodada.
    let final = valor;
    if (!ofertaPlausivel(valor, n.preco_pedido_c)) {
      const provavel = ofertaProvavel(valor, n.preco_pedido_c);
      if (provavel && window.confirm(`Você quis dizer ${reais(provavel)}? Toque em OK para enviar ${reais(provavel)}, ou em Cancelar para corrigir.`)) final = provavel;
      else {
        this.avisoEm = `negociacao-${n.ref}`;
        this.erroOferta = n.ref;
        this.aviso = { ok: false, texto: `A oferta de ${reais(valor)} está muito abaixo do preço pedido. Confira o valor.` };
        this.focar(`#valor-${n.ref}`);
        return;
      }
    }
    const valorFinal = final;
    this.erroOferta = null;
    void this.proposta(n.ref, { tipo: 'proposta_nova', valor_c: valorFinal }, `Oferta de ${reais(valorFinal)} enviada. ${primeiroNome(this.portal!.corretor?.nome)} responde por aqui.`);
  }

  /** Mensagem ao corretor sobre a negociação: o mesmo webhook da Conversa, citando o imóvel no texto. */
  private async mensagemDaNegociacao(ev: Event, n: NegociacaoPublica, nomeImovelNeg: string) {
    ev.preventDefault();
    const form = ev.target as HTMLFormElement;
    const texto = String(new FormData(form).get('texto') ?? '').trim();
    if (!texto) return;
    this.enviando = true;
    const r = await postar(this.portal!.url_acoes, { tipo: 'mensagem', negociacao: n.ref, texto: `Sobre a negociação do imóvel ${nomeImovelNeg.slice(0, 80)}: ${texto}` });
    this.enviando = false;
    this.avisoEm = `negociacao-${n.ref}`;
    this.erroOferta = null;
    this.aviso = r.ok ? { ok: true, texto: `Mensagem enviada. ${primeiroNome(this.portal!.corretor?.nome)} responde pelo WhatsApp.` } : { ok: false, texto: r.mensagem ?? 'Não foi possível enviar.' };
    if (r.ok) {
      form.reset();
      this.mensagemEm = null;
    }
  }

  /** Uma oferta da lista: quem, quando e quanto; a do vendedor que ainda vale traz "vale até". */
  private oferta(x: PropostaPublica, corretor: string, vale: boolean) {
    const quem = x.quem === 'voce' ? 'Você' : corretor;
    const extras = [x.condicoes, x.concessao ? `Inclui: ${x.concessao}` : null, x.contrapartida ? `Em troca de: ${x.contrapartida}` : null].filter(Boolean);
    const linha = [quem, x.quando ? quandoCurto(x.quando, Date.now(), fuso()) : null, ESTADO_PROPOSTA[x.estado] ?? null, vale && x.validade_ate ? `vale até ${diaMesCurto(x.validade_ate, fuso())}` : null].filter(Boolean).join(' · ');
    return html`<li class=${vale ? 'vale' : ''}>
      <div class="quem">${linha}</div>
      <div class="valor">${reais(x.valor_c)}</div>
      ${extras.length ? html`<div class="texto">${extras.join('\n')}</div>` : nothing}
    </li>`;
  }

  /**
   * Sua proposta (R4-Portal-proposta): o imóvel e o preço anunciado, as ofertas em ordem e "O que você quer
   * fazer?" — Aceitar (vira o aceite do cliente e vai ao corretor, que confirma com o proprietário),
   * Fazer outra oferta e Falar com o corretor. Nunca o mandato, nunca o máximo de rodadas.
   */
  private negociacao(n: NegociacaoPublica, p: Linha, varias: boolean) {
    const corretor = primeiroNome(p.corretor?.nome);
    const aceitavel = propostaAceitavel(n);
    const nome = n.imovel ? (n.imovel.titulo ?? n.imovel.codigo ?? 'Imóvel') : 'Imóvel';
    const linhaImovel = [varias ? null : nome, n.imovel?.bairro, n.preco_pedido_c ? `anunciado por ${reais(n.preco_pedido_c)}` : null].filter(Boolean).join(' · ');
    const confirmando = aceitavel && this.confirmandoAceite === aceitavel.ref;
    return html`<article class=${varias ? 'secao' : ''}>
      ${varias ? html`<h2>${nome}</h2>` : nothing}
      ${linhaImovel ? html`<p class="sub mono">${linhaImovel}</p>` : nothing}
      <section class="bloco" aria-label="Ofertas">
        ${n.propostas.length
          ? html`<ol class="ofertas">${n.propostas.map((x) => this.oferta(x, corretor, x === aceitavel))}</ol>`
          : html`<p class="suave sem-margem">Nenhuma proposta ainda.</p>`}
      </section>
      <section class="bloco">
        ${n.pode_agir
          ? html`<h2>O que você quer fazer?</h2>
              ${confirmando
                ? html`<div role="group" aria-label="Confirmar aceite">
                    <p class="nota">Aceitar ${reais(aceitavel.valor_c)}? ${corretor} recebe o seu aceite e confirma com o proprietário antes de fechar.</p>
                    <div class="pilulas coluna">
                      <button class="botao" type="button" id=${`confirmar-aceite-${n.ref}`} ?disabled=${this.enviando} @click=${() => this.proposta(n.ref, { tipo: 'proposta_aceite', proposta: aceitavel.ref }, 'Aceite enviado. O corretor vai confirmar com você e com o proprietário.')}>Confirmar aceite</button>
                      <button class="botao contorno" type="button" @click=${() => { this.confirmandoAceite = null; this.focar(`#aceitar-${n.ref}`); }}>Cancelar</button>
                    </div>
                  </div>`
                : html`<div class="pilulas coluna">
                    ${aceitavel ? html`<button class=${this.ofertando === n.ref || this.mensagemEm === n.ref ? 'botao contorno' : 'botao'} type="button" ?disabled=${this.enviando} id=${`aceitar-${n.ref}`} @click=${() => { this.confirmandoAceite = aceitavel.ref; this.ofertando = null; this.mensagemEm = null; this.focar(`#confirmar-aceite-${n.ref}`); }}>Aceitar ${reais(aceitavel.valor_c)}</button>` : nothing}
                    <button class="botao contorno" type="button" aria-expanded=${this.ofertando === n.ref ? 'true' : 'false'} ?disabled=${this.enviando} @click=${() => { const abrir = this.ofertando !== n.ref; this.ofertando = abrir ? n.ref : null; if (abrir) this.mensagemEm = null; this.erroOferta = null; if (abrir) this.focar(`#valor-${n.ref}`); }}>Fazer outra oferta</button>
                    <button class="botao contorno" type="button" aria-expanded=${this.mensagemEm === n.ref ? 'true' : 'false'} ?disabled=${this.enviando} @click=${() => { const abrir = this.mensagemEm !== n.ref; this.mensagemEm = abrir ? n.ref : null; if (abrir) this.ofertando = null; if (abrir) this.focar(`#mensagem-${n.ref}`); }}>Falar com ${corretor === 'o corretor' ? corretor : `o ${corretor}`}</button>
                  </div>`}
              ${this.ofertando === n.ref
                ? html`<form @submit=${(e: Event) => this.ofertar(e, n)}>
                    <label>Sua oferta (R$)<input id=${`valor-${n.ref}`} name="valor" inputmode="decimal" autocomplete="off" required placeholder="1.380.000" aria-invalid=${this.erroOferta === n.ref ? 'true' : 'false'} aria-describedby=${this.erroOferta === n.ref ? `erro-valor-${n.ref}` : nothing} /></label>
                    <div><button class="botao" type="submit" ?disabled=${this.enviando}>${this.enviando ? 'Enviando…' : 'Enviar oferta'}</button></div>
                  </form>`
                : nothing}
              ${this.mensagemEm === n.ref
                ? html`<form @submit=${(e: Event) => this.mensagemDaNegociacao(e, n, nome)}>
                    <label>Mensagem para ${corretor} sobre ${nome}<textarea id=${`mensagem-${n.ref}`} name="texto" required maxlength="900"></textarea></label>
                    <div><button class="botao" type="submit" ?disabled=${this.enviando}>${this.enviando ? 'Enviando…' : 'Enviar mensagem'}</button></div>
                  </form>`
                : nothing}
              ${this.avisoEm === `negociacao-${n.ref}` && this.aviso ? html`<div id=${`erro-valor-${n.ref}`} class="aviso ${this.aviso.ok ? '' : 'erro'}" role=${this.aviso.ok ? 'status' : 'alert'}>${this.aviso.texto}</div>` : nothing}
              <p class="nota">Ao aceitar, ${corretor} confirma com o proprietário antes de fechar.</p>`
          : html`<div class="etiqueta">Situação</div>
              ${!n.indisponivel
                ? html`<div class="titulo-bloco">${SITUACAO_TEXTO[n.situacao]}</div>`
                : this.avisoEm === `negociacao-${n.ref}` && this.aviso ? nothing : html`<p class="texto depois-etiqueta">Novas propostas não são registradas por aqui. Fale com o corretor.</p>`}
              ${this.avisoEm === `negociacao-${n.ref}` && this.aviso ? html`<div class="aviso ${this.aviso.ok ? '' : 'erro'}" role=${this.aviso.ok ? 'status' : 'alert'}>${this.aviso.texto}</div>` : nothing}`}
      </section>
    </article>`;
  }

  private telaPropostas(p: Linha) {
    const negociacoes: NegociacaoPublica[] = p.negociacoes ?? [];
    if (!negociacoes.length) return html`<section class="bloco"><p class="suave sem-margem">Quando houver uma negociação, as propostas aparecem aqui.</p></section>`;
    return html`${negociacoes.map((n) => this.negociacao(n, p, negociacoes.length > 1))}`;
  }

  /** Arquivos ainda não têm fonte no app (D-73): a tela diz onde os documentos chegam. */
  private telaArquivos(p: Linha) {
    return html`<section class="bloco"><p class="suave sem-margem">Nenhum arquivo por aqui ainda. Por enquanto, ${primeiroNome(p.corretor?.nome)} envia documentos e contratos pelo WhatsApp.</p></section>`;
  }

  /** Título e linha de baixo de cada tela (R4): a entrada saúda; as áreas dizem o que são. */
  private cabecalho(tela: TelaPortal, p: Linha): { titulo: string; sub: TemplateResult | typeof nothing } {
    const corretor = primeiroNome(p.corretor?.nome);
    const negociacoes: NegociacaoPublica[] = p.negociacoes ?? [];
    switch (tela) {
      case 'imoveis':
        return { titulo: 'Imóveis para você', sub: html`<p class="sub">Diga o que achou de cada um; ${corretor} ajusta a busca.</p>` };
      case 'propostas':
        return { titulo: negociacoes.length > 1 ? 'Suas propostas' : 'Sua proposta', sub: nothing };
      case 'conversa':
        return { titulo: 'Conversa', sub: html`<p class="sub">Com ${corretor}: a mensagem chega na hora.</p>` };
      case 'agenda':
        return { titulo: 'Suas visitas', sub: nothing };
      case 'arquivos':
        return { titulo: 'Arquivos', sub: nothing };
      default:
        return { titulo: 'Olá', sub: html`<p class="sub">Aqui fica tudo o que ${corretor} separou para você.</p>` };
    }
  }

  render() {
    if (this.estado === 'carregando') return html`<main class="portal centro suave">Carregando…</main>`;
    if (this.estado !== 'pronto') return telaDeErro(this.estado, 'Seu portal', () => { this.estado = 'carregando'; void this.carregar(); });
    const p = this.portal!;
    fusoDaConta = typeof p.fuso === 'string' && p.fuso ? p.fuso : undefined;
    // A tela atual é sempre uma que existe (o endereço pode pedir `#propostas` sem negociação).
    const tela: TelaPortal = this.tela === 'inicio' || this.tela === 'conversa' || abasDoPortal(p).some((a) => a.id === this.tela) ? this.tela : 'inicio';
    const { titulo, sub } = this.cabecalho(tela, p);
    const zap = p.corretor ? linkWhatsapp(p.corretor.telefone, 'Olá! Estou no meu portal e queria falar com você.') : null;
    const comCompositor = tela === 'conversa' && !!p.url_acoes;
    return html`<main class="portal ${comCompositor ? 'com-compositor' : ''}">
      ${tela !== 'inicio' ? html`<button class="voltar" type="button" @click=${() => this.irPara('inicio')}>‹ Início</button>` : nothing}
      ${rotuloDoCorretor(p.corretor)}
      <h1 tabindex="-1">${titulo}</h1>
      ${sub}
      ${tela === 'imoveis'
        ? this.telaImoveis(p)
        : tela === 'agenda'
          ? this.telaAgenda(p)
          : tela === 'propostas'
            ? this.telaPropostas(p)
            : tela === 'arquivos'
              ? this.telaArquivos(p)
              : tela === 'conversa'
                ? this.telaConversa(p)
                : this.telaInicio(p)}
      ${rodape(p.corretor, zap, this.avisoAberto, () => { this.avisoAberto = !this.avisoAberto; })}
    </main>`;
  }
}
