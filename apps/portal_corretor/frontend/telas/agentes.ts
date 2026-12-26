import { LitElement, html, nothing } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import { keyed } from 'lit/directives/keyed.js';
import { live } from 'lit/directives/live.js';
import { repeat } from 'lit/directives/repeat.js';
import type { UrbiVersoAPI } from '@urbiverso/sdk';
import { CATALOGO_AGENTES, DICA_CUSTO, ROTULO_ESTADO, type EstadoAgente, type ModeloAgente } from '../../comum/agentes';
import './agentes-conectar.js';
import './atendente-ajustes.js';
import { abaDaUrl, abaNaUrl, chamarApi, enviar, gesto, mensagemDeErro } from '../apoio.js';
import { filtrosDaUrl, urlComFiltros } from '../visual.js';
import { irParaComQuery } from '../criar.js';
import { celular } from '../moldura.js';

declare const urbiVerso: UrbiVersoAPI;

/** Um agente como `GET /agentes` o devolve. */
export interface AgenteTela {
  modelo: ModeloAgente | 'porteiro';
  nome: string;
  estado: EstadoAgente;
  funcao: string;
  habilidades: string[];
  contexto_liberado: string[];
  nunca_entra: string[];
  texto_estado: string | null;
  permissoes: { acao: string; rotulo: string; valor: string | null; editavel: boolean }[];
  limite: { dia: number; usados_hoje: number; min: number; max: number } | null;
  uso_mes: { tokens: number | null; tokens_completo: boolean; custo_reais: number | null } | null;
  configurar: string | null;
  ia_disponivel?: boolean;
  /** Atendente do site (#294): o que impede ligar agora. */
  bloqueio?: 'pagina_fora_do_ar' | 'ia_indisponivel' | null;
  versao: number;
  /** A chave só aparece com `pode_ligar` e estado ligado ou desligado (`temChave`). */
  pode_ligar?: boolean;
  /** B10: o que o corretor pode delegar neste agente; `delegavel: false` é cadeado. */
  delegacoes?: ItemDelegacaoTela[];
  /** B12: o agente como usuário de serviço (Porteiro, Mensageiro e Negociador). */
  conexao?: { ativa: boolean; ultimo_sinal_em: string | null };
  resumo_dia?: { lidas: number | null; resolvidas_sem_voce: number | null; escaladas: number | null; fora_do_ar: { de: string; ate: string | null }[]; texto_fora_do_ar: string | null };
}

export interface ItemDelegacaoTela {
  verbo: string;
  rotulo: string;
  delegavel: boolean;
  delegado?: boolean;
  observacao?: string;
  condicao?: string;
  cadeado?: string;
}

interface ItemHistorico {
  em: string;
  negociacao_id: number;
  cliente_nome: string;
  rotulo: string;
  /** Atendente do site: a conversa e, quando o visitante virou cliente, o contato (#330). */
  conversa?: string;
  contato?: { id: number; nome: string } | null;
}

/** Frase do conflito de versão (409 `VERSAO_CONFLITO`): a tela recarrega. */
export const FRASE_CONFLITO = 'Alguém mudou estes ajustes agora. Recarregamos para você.';
export const FRASE_ERRO_CARGA = 'Não deu para carregar os agentes.';
export const FRASE_IA_INDISPONIVEL = 'IA indisponível nesta instância: o Negociador fica parado e as negociações seguem com você.';
export const FRASE_HISTORICO_VAZIO = 'Nada por aqui ainda. Quando o Negociador agir, aparece aqui.';
/** Tokens do mês acima do teto que o app soma (`tokens_completo: false`): nem zero nem número parcial. */
export const FRASE_TOKENS_INCOMPLETO = 'tokens no mês: não somados (mais execuções do que o app soma aqui)';
/** Atendente do site (#294). */
export const FRASE_ATENDENTE_SEM_PAGINA = 'Publique a Página para ligar.';
export const FRASE_ATENDENTE_SEM_IA = 'A IA do Atendente ainda não foi liberada nesta instância.';
export const FRASE_CONVERSAS_VAZIO = 'Nenhuma conversa ainda. Quando alguém perguntar na sua Página, aparece aqui.';

type Agente = ModeloAgente | 'porteiro';

/** Os cartões, na ordem do desenho (R5-Ajustes-agentes). */
const ORDEM: readonly Agente[] = ['porteiro', 'mensageiro', 'negociador', 'meu_agente', 'atendente_site'];
const NOMES: Record<Agente, string> = {
  porteiro: 'Porteiro',
  mensageiro: CATALOGO_AGENTES.mensageiro.nome,
  negociador: CATALOGO_AGENTES.negociador.nome,
  meu_agente: CATALOGO_AGENTES.meu_agente.nome,
  atendente_site: CATALOGO_AGENTES.atendente_site.nome,
};
/** O que cada um faz, em uma frase: no cartão e embaixo do nome, com o agente aberto. */
const FRASES: Record<Agente, string> = {
  porteiro: 'Lê tudo que chega e diz o que fazer com cada coisa. Não responde ninguém.',
  mensageiro: 'Recebe do Porteiro, decide a ação e faz o que você liberou.',
  negociador: 'Entra na negociação de preço, dentro do seu mandato. Preço e acordo final são sempre seus.',
  meu_agente: CATALOGO_AGENTES.meu_agente.funcao,
  atendente_site: CATALOGO_AGENTES.atendente_site.funcao,
};
export const ICONES: Record<Agente, string> = {
  porteiro: 'fa-solid fa-door-open',
  mensageiro: 'fa-solid fa-paper-plane',
  negociador: 'fa-solid fa-handshake',
  meu_agente: 'fa-solid fa-robot',
  atendente_site: 'fa-solid fa-headset',
};
/** O nome e a frase do agente aberto, para o cabeçalho de Ajustes. */
export const apresentacao = (m: Agente) => ({ titulo: NOMES[m], subtitulo: FRASES[m] });

/** O aviso de custo e do mínimo do proprietário: sempre visível (decisão do dono). */
export const AVISO_CUSTO =
  'Cada agente roda na sua conta de IA: você conecta e o custo é seu. O que o agente lê vai para essa conta. O Negociador recebe o mandato da negociação que você delegou a ele (o mínimo que o proprietário aceita, o alvo e a alternativa) para negociar dentro do limite; o Porteiro e o Mensageiro nunca recebem esses valores.';
export const FRASE_DELEGACAO = 'Desligado, ele prepara e você aprova em “Para você”. Ligado, ele faz sozinho; o que já foi enviado ao cliente não se desfaz.';
/** As três frases de "Como funcionam os agentes" (P18). */
export const COMO_FUNCIONAM = [
  'Cada agente só vê o que está em "O que pode ver".',
  'O que está em "Onde nunca entra" é o limite de cada agente; o Negociador lê o mandato da negociação delegada, e esses valores nunca vão ao cliente.',
  'Preço, desconto e acordo final são sempre seus.',
];
/** "2 negociações esperando você". */
export const frasePrecisa = (n: number) => (n === 0 ? 'Nenhuma negociação esperando você.' : n === 1 ? '1 negociação esperando você' : `${n} negociações esperando você`);

/** O que o app e o Porteiro fazem sempre: não há chave. */
const SEMPRE: { o_que: string; quem: string; sem_porteiro?: string }[] = [
  { o_que: 'Anota na linha do tempo o que aconteceu', quem: 'O app registra sempre' },
  // Sem a conexão do Porteiro (`semPorteiro`), a linha não diz que é ele quem faz.
  { o_que: 'Passa a decisão para você', quem: 'O Porteiro faz sempre que não cabe a um agente', sem_porteiro: 'Sempre que não cabe a um agente' },
];

/**
 * O Porteiro sem conexão ativa: `por_chegar` (nunca deu sinal e a rota manda a frase de estado, que ela envia
 * sempre) ou `sem_sinal` (já deu sinal; agora faz mais de 24 h ou há uma queda aberta). `null` = como sempre.
 */
const semPorteiro = (a: AgenteTela): 'por_chegar' | 'sem_sinal' | null =>
  a.conexao?.ativa ? null : a.conexao?.ultimo_sinal_em ? 'sem_sinal' : a.texto_estado ? 'por_chegar' : null;

/** A chave só existe onde a rota deixa ligar e o estado não é fixo (o Mensageiro, "em breve", não tem). */
export const temChave = (a: AgenteTela) => a.pode_ligar === true && a.modelo !== 'porteiro' && (a.estado === 'ligado' || a.estado === 'desligado');

/** "Hoje: 23 lidas · 18 resolvidas sem você · 2 passadas a você". */
export const frasePersonaHoje = (r: AgenteTela['resumo_dia']): string =>
  !r || r.lidas == null ? 'Hoje: sem contagem ainda.' : `Hoje: ${r.lidas} lidas · ${r.resolvidas_sem_voce ?? 0} resolvidas sem você · ${r.escaladas ?? 0} passadas a você`;

/** Agentes com histórico (o do Atendente são as conversas). */
const COM_HISTORICO: ReadonlySet<string> = new Set(['negociador', 'atendente_site']);

/** Itens do histórico mostrados antes de "Ver mais". */
const HISTORICO_INICIAL = 10;

/** "Hoje 09:12", "Ontem 17:30" ou "03/12 09:12", no relógio do navegador. */
export function quando(iso: string, agora = new Date()): string {
  const d = new Date(iso);
  const hora = d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  const dia = (x: Date) => x.toLocaleDateString('sv-SE');
  if (dia(d) === dia(agora)) return `Hoje ${hora}`;
  if (dia(d) === dia(new Date(agora.getTime() - 86400e3))) return `Ontem ${hora}`;
  return `${d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })} ${hora}`;
}

/** O agente aberto (`?agente=`), ou `null`: sem ele, ou com um que não existe, a tela é a dos cinco cartões. */
export const agenteDaUrl = (): Agente | null => (abaDaUrl(['', ...ORDEM], { chave: 'agente' }) || null) as Agente | null;

/** O par "texto à esquerda, controle à direita" de toda linha destas telas; `embaixo` é a linha que segue o texto. */
export const linhaComFim = (inicio: unknown, titulo: unknown, apoio: unknown, fim: unknown, embaixo: unknown = nothing) => html`<urbi-linha justificar="entre" alinhar="centro">
  <urbi-linha alinhar="centro" expandir>
    ${inicio}
    <urbi-stack expandir>
      <urbi-prosa>${titulo}</urbi-prosa>
      ${apoio ? html`<urbi-prosa papel="secundario">${apoio}</urbi-prosa>` : nothing}
      ${embaixo}
    </urbi-stack>
  </urbi-linha>
  ${fim === nothing ? nothing : html`<urbi-linha alinhar="centro">${fim}</urbi-linha>`}
</urbi-linha>`;

export const avatarDoAgente = (m: Agente, tamanho = '40') => html`<urbi-avatar nome=${NOMES[m]} icone=${ICONES[m]} tamanho=${tamanho}></urbi-avatar>`;

const lista = (itens: unknown[]) => html`<urbi-lista separador .itens=${itens} .render_item=${(x: unknown) => x}></urbi-lista>`;

const erroComTentar = (frase: string, detalhe: string, aoTentar: () => void) => html`<urbi-banner variante="erro">
  ${frase} ${detalhe}
  <urbi-botao slot="acao" pequeno variante="secundario" @click=${aoTentar}>Tentar de novo</urbi-botao>
</urbi-banner>`;

interface MudancaAgente {
  ligado?: boolean;
  limite_dia?: number;
  delegacoes?: Record<string, boolean>;
}

/**
 * O que as duas telas que mexem num agente têm em comum: a leitura de `GET /agentes`, a gravação pelo
 * `PATCH /agentes/:modelo` com a versão lida, as permissões verbo a verbo e o limite por dia. A chave tocada
 * mostra o valor novo enquanto o envio está em voo; recusado, volta ao gravado.
 */
export abstract class ControlesDeAgente extends LitElement {
  @state() protected agentes: AgenteTela[] | null = null;
  /** Negociações que esperam o corretor (`precisa_de_voce`); `null` = não veio. */
  @state() protected precisa: number | null = null;
  @state() protected falha: string | null = null;
  @state() protected gravando = false;
  /** A chave em voo e o valor pedido. */
  @state() private emVoo: { id: string; valor: boolean } | null = null;
  /** O limite digitado e ainda não salvo; `undefined` = não mexeu. */
  @state() protected limite: number | null | undefined = undefined;
  /** A conta em que a seção nasceu: trocada no meio, a resposta de A não vai para a tela de B. */
  protected readonly vida = gesto();

  connectedCallback() {
    super.connectedCallback();
    void this.carregar();
  }

  protected async carregar() {
    // Conta trocada: esta seção não lê mais nada (o pedido sairia já com a conta nova).
    if (!this.vida.vivo()) return;
    this.falha = null;
    try {
      const r = await this.vida.esperar(chamarApi('/agentes'));
      this.agentes = ((r?.agentes ?? []) as AgenteTela[]).filter((a) => ORDEM.includes(a.modelo));
      this.precisa = Number.isInteger(r?.precisa_de_voce) ? r.precisa_de_voce : null;
    } catch (e) {
      if (this.vida.encerrado(e)) return;
      this.falha = mensagemDeErro(e);
    }
  }

  protected um(modelo: Agente | null): AgenteTela | undefined {
    return this.agentes?.find((a) => a.modelo === modelo);
  }

  protected async alterar(a: AgenteTela, corpo: MudancaAgente, chave?: { id: string; valor: boolean }) {
    if (!this.vida.vivo()) return;
    if (this.gravando) return this.requestUpdate(); // a chave volta ao que está gravado (`live`)
    this.gravando = true;
    this.emVoo = chave ?? null;
    try {
      const novo = (await this.vida.esperar(enviar('PATCH', `/agentes/${a.modelo}`, { ...corpo, versao: a.versao }))) as AgenteTela;
      this.agentes = (this.agentes ?? []).map((x) => (x.modelo === novo.modelo ? novo : x));
      if (corpo.limite_dia !== undefined) this.limite = undefined;
      // O menu de Ajustes relê a linha de estado ("1 ligado · 2 em breve").
      window.dispatchEvent(new CustomEvent('pc-ajustes-mudou'));
    } catch (e) {
      if (this.vida.encerrado(e)) return;
      this.emVoo = null;
      // Recusado: o limite volta ao gravado, que é relido abaixo.
      this.limite = undefined;
      if ((e as { codigo?: string })?.codigo === 'VERSAO_CONFLITO') urbiVerso.notificar(FRASE_CONFLITO, 'info');
      else await urbiVerso.alertar({ titulo: 'Não foi possível salvar', mensagem: mensagemDeErro(e), tipo: 'erro' });
      await this.carregar();
    } finally {
      this.gravando = false;
      this.emVoo = null;
    }
  }

  private marcada(id: string, gravado: boolean) {
    return this.emVoo?.id === id ? this.emVoo.valor : gravado;
  }

  /** A chave de ligar o agente. Com `bloqueio` (Página fora do ar, IA não liberada) ela só desliga. */
  protected chave(a: AgenteTela, slot?: string) {
    const ligado = a.estado === 'ligado';
    const id = `${a.modelo}:ligado`;
    return html`<urbi-toggle slot=${slot ?? nothing} .checked=${live(this.marcada(id, ligado))} ?disabled=${this.gravando || (!ligado && !!a.bloqueio)} .ariaLabel=${`Ligar o ${a.nome}`}
      @urbi-toggle:change=${(e: CustomEvent<boolean>) => void this.alterar(a, { ligado: e.detail }, { id, valor: e.detail })}></urbi-toggle>`;
  }

  /** Um verbo: o que se delega tem chave; o que nunca se delega aparece travado, sem gesto nenhum ligado a ele. */
  private verbo(a: AgenteTela, d: ItemDelegacaoTela) {
    const apoio = d.observacao ?? d.condicao ?? d.cadeado ?? '';
    // Quem decide, em palavras: ao lado da chave no computador, embaixo do texto no celular.
    const linha = (quem: string, controle: unknown) => (celular()
      ? linhaComFim(nothing, d.rotulo, apoio, controle, html`<urbi-prosa papel="dica">${quem}</urbi-prosa>`)
      : linhaComFim(nothing, d.rotulo, apoio, html`<urbi-prosa papel="secundario">${quem}</urbi-prosa>${controle}`));
    if (!d.delegavel) {
      return linha('sempre passa por você', html`<urbi-toggle disabled .checked=${live(false)} .ariaLabel=${`${d.rotulo}: sempre passa por você`}></urbi-toggle>`);
    }
    const id = `${a.modelo}:${d.verbo}`;
    const ligado = this.marcada(id, d.delegado === true);
    return linha(ligado ? 'faz sozinho' : 'pergunta antes', html`<urbi-toggle .checked=${live(ligado)} ?disabled=${this.gravando} .ariaLabel=${`Deixar o ${a.nome} fazer: ${d.rotulo}`}
        @urbi-toggle:change=${(e: CustomEvent<boolean>) => void this.alterar(a, { delegacoes: { [d.verbo]: e.detail } }, { id, valor: e.detail })}></urbi-toggle>`);
  }

  /** Um cartão só, com o que ele pode fazer sozinho e, embaixo, o que sempre passa por você (Ajustes › Negociador). */
  protected permissoesJuntas(a: AgenteTela) {
    const verbos = a.delegacoes ?? [];
    return verbos.length
      ? html`<urbi-card titulo="O que ele faz sozinho" icone="fa-solid fa-sliders">
          <urbi-stack>
            <urbi-prosa papel="dica">${FRASE_DELEGACAO}</urbi-prosa>
            ${lista([...verbos].sort((x, y) => Number(y.delegavel) - Number(x.delegavel)).map((d) => this.verbo(a, d)))}
          </urbi-stack>
        </urbi-card>`
      : nothing;
  }

  protected permissoes(a: AgenteTela) {
    const verbos = a.delegacoes ?? [];
    const pode = verbos.filter((d) => d.delegavel);
    const nunca = verbos.filter((d) => !d.delegavel);
    return html`${pode.length
      ? html`<urbi-card titulo=${`O que ele faz sozinho · ${pode.filter((d) => d.delegado === true).length} de ${pode.length}`} icone="fa-solid fa-sliders">
          <urbi-stack>
            <urbi-prosa papel="dica">${FRASE_DELEGACAO}</urbi-prosa>
            ${lista(pode.map((d) => this.verbo(a, d)))}
          </urbi-stack>
        </urbi-card>`
      : nothing}
    ${nunca.length ? html`<urbi-card titulo="Sempre passa por você" icone="fa-solid fa-lock">${lista(nunca.map((d) => this.verbo(a, d)))}</urbi-card>` : nothing}`;
  }

  protected limitePorDia(a: AgenteTela) {
    if (!a.limite) return nothing;
    const { dia, usados_hoje, min, max } = a.limite;
    const fmt = (n: number) => n.toLocaleString('pt-BR');
    const valor = this.limite === undefined ? dia : this.limite;
    const fora = valor === null || !Number.isInteger(valor) || valor < min || valor > max;
    const aoChegar = a.modelo === 'atendente_site' ? 'Ao chegar no limite, o visitante vê o seu contato.' : 'Ao chegar no limite, a negociação passa para você.';
    const uso = a.uso_mes;
    return html`<urbi-card titulo="Limite por dia" icone="fa-solid fa-gauge">
      <urbi-stack>
        <urbi-linha alinhar="fim" quebrar>
          <urbi-input-numero label="Respostas por dia" .valor=${valor} .min=${min} .max=${max} .step=${1} ?desabilitado=${this.gravando}
            @urbi:input-numero-change=${(e: CustomEvent<{ valor: number | null }>) => (this.limite = e.detail.valor)}></urbi-input-numero>
          <urbi-botao variante="secundario" ?desabilitado=${fora || valor === dia} ?carregando=${this.gravando}
            @click=${() => (fora ? undefined : void this.alterar(a, { limite_dia: valor }))}>Salvar o limite</urbi-botao>
          <urbi-prosa papel="secundario">Hoje ele usou ${fmt(usados_hoje)} de ${fmt(dia)}. ${aoChegar}</urbi-prosa>
        </urbi-linha>
        ${fora ? html`<urbi-prosa papel="alerta">Use um número de ${fmt(min)} a ${fmt(max)}.</urbi-prosa>` : nothing}
        <urbi-barra-progresso valor=${String(Math.min(1, usados_hoje / dia))} cor=${usados_hoje >= dia ? 'erro' : 'info'} rotulo=${`${fmt(usados_hoje)} de ${fmt(dia)} respostas hoje`}></urbi-barra-progresso>
        ${uso
          ? html`<urbi-prosa papel="dica">${uso.tokens_completo && uso.tokens !== null ? `${fmt(uso.tokens)} tokens no mês` : FRASE_TOKENS_INCOMPLETO} · custo em reais: ${uso.custo_reais === null ? `—. ${DICA_CUSTO}` : uso.custo_reais}</urbi-prosa>`
          : nothing}
      </urbi-stack>
    </urbi-card>`;
  }
}

/** As permissões e o limite do Negociador, dentro de Ajustes › Negociador (aba Quando entra). */
@customElement('pc-agente-controles')
export class PcAgenteControles extends ControlesDeAgente {
  @property({ attribute: false }) modelo: Agente = 'negociador';

  render() {
    if (this.falha) return erroComTentar(FRASE_ERRO_CARGA, this.falha, () => void this.carregar());
    if (!this.agentes) return html`<urbi-loading mensagem="Carregando as permissões…"></urbi-loading>`;
    const a = this.um(this.modelo);
    return a ? html`<urbi-stack>${this.permissoesJuntas(a)}${this.limitePorDia(a)}</urbi-stack>` : nothing;
  }
}

type Parte = 'o-que-faz' | 'permissoes' | 'ajustes' | 'conectar' | 'historico';
const ROTULO_PARTE: Record<Parte, string> = { 'o-que-faz': 'O que faz', permissoes: 'Permissões', ajustes: 'Ajustes', conectar: 'Conectar', historico: 'Histórico' };

/** Só as partes que a rota devolve para o agente (roteiro § 7.2). Com uma só, não há abas. */
export function partesDoAgente(a: AgenteTela): Parte[] {
  const partes: Parte[] = [];
  if (a.habilidades.length || a.contexto_liberado.length || a.nunca_entra.length) partes.push('o-que-faz');
  if (a.delegacoes?.length) partes.push('permissoes');
  if (a.modelo === 'atendente_site' && a.estado !== 'em_breve') partes.push('ajustes');
  if (a.modelo === 'meu_agente') partes.push('conectar');
  if (COM_HISTORICO.has(a.modelo) && a.estado !== 'em_breve') partes.push('historico');
  return partes;
}

/**
 * O conteúdo de uma aba: com o respiro do hospedeiro no computador, sem ele no celular. O conteúdo é filho deste elemento
 * e chega por `<slot>`: cruzar os 900 px troca só o invólucro, e o que foi digitado na aba continua. Declara o papel de
 * hospedeiro de fluxo, como o `urbi-hospedeiro` que ele desenha: o `urbi-abas` dá a estrutura (ui.md § Papéis de UI).
 */
@customElement('pc-aba-ajustes')
export class PcAbaAjustes extends LitElement {
  connectedCallback() {
    super.connectedCallback();
    this.toggleAttribute('papel-host', true);
  }

  render() {
    return celular() ? html`<urbi-stack><slot></slot></urbi-stack>` : html`<urbi-hospedeiro><slot></slot></urbi-hospedeiro>`;
  }
}

// Ajustes › Agentes (#296; rodada 5, R5-22, roteiro § 7.2): os números do dia, os cinco cartões (a frase, o estado,
// a chave onde a rota deixa e "Abrir") e o aviso de custo, sempre visível. "Abrir" troca a tela pela do agente
// (`?agente=`), com Voltar "Agentes" no cabeçalho e só as partes que `GET /agentes` devolve para ele, em abas
// (`?secao=`). Nenhum valor de mandato chega aqui: a rota não os devolve.
@customElement('pc-ajustes-agentes')
export class PcAjustesAgentes extends ControlesDeAgente {
  /** Abre outra seção de Ajustes (`negociador`): quem monta a tela redesenha. */
  @property({ attribute: false }) ir: (aba: string) => void = () => {};
  /** O agente aberto; `null` = os cartões. Quem diz é o endereço. */
  @property({ attribute: false }) aberto: Agente | null = null;
  @state() private parte = '';
  /** As abas já abertas deste agente ficam montadas: trocar de aba não apaga o que foi digitado. */
  @state() private visitadas: ReadonlySet<string> = new Set();
  @state() private historico: ItemHistorico[] | null = null;
  @state() private historicoTotal = 0;
  @state() private historicoPagina = 1;
  @state() private historicoAberto = false;
  @state() private historicoFalha: string | null = null;
  @state() private historicoLendo = false;
  /** A conversa do Atendente aberta no histórico (#330). */
  @state() private conversaAberta: ItemHistorico | null = null;

  willUpdate(mudou: Map<PropertyKey, unknown>) {
    if (mudou.has('aberto')) {
      this.limite = undefined;
      this.visitadas = new Set();
      this.historico = null;
      this.historicoFalha = null;
      this.historicoLendo = false;
      this.historicoAberto = false;
      this.conversaAberta = null;
    }
    const a = this.um(this.aberto);
    if (!a) return;
    this.parte = abaDaUrl(partesDoAgente(a), { chave: 'secao' }) ?? '';
    if (!this.visitadas.has(this.parte)) this.visitadas = new Set([...this.visitadas, this.parte]);
  }

  updated() {
    if (this.um(this.aberto) && this.parte === 'historico' && this.historico === null && !this.historicoLendo && !this.historicoFalha) void this.carregarHistorico(1);
  }

  private async carregarHistorico(pagina: number) {
    const modelo = this.aberto;
    // Sem a guarda da conta, `updated()` releria sem parar depois da troca.
    if (!modelo || this.historicoLendo || !this.vida.vivo()) return;
    this.historicoLendo = true;
    this.historicoFalha = null;
    try {
      const r = await this.vida.esperar(chamarApi(`/agentes/${modelo}/historico?pagina=${pagina}`));
      if (modelo !== this.aberto) return; // trocou de agente no meio: a resposta é de outro
      const itens = (r?.itens ?? []) as ItemHistorico[];
      this.historico = pagina === 1 ? itens : [...(this.historico ?? []), ...itens];
      this.historicoTotal = Number(r?.total ?? itens.length);
      this.historicoPagina = pagina;
    } catch (e) {
      if (this.vida.encerrado(e) || modelo !== this.aberto) return;
      this.historicoFalha = mensagemDeErro(e);
    } finally {
      if (modelo === this.aberto) this.historicoLendo = false;
    }
  }

  /** Abre o agente: entra no histórico do navegador, para o Voltar dele devolver os cartões. */
  private abrir(modelo: Agente) {
    const q = filtrosDaUrl();
    q.set('aba', 'agentes');
    q.set('agente', modelo);
    q.delete('secao');
    history.pushState(history.state, '', urlComFiltros(q, '/ajustes'));
    window.dispatchEvent(new CustomEvent('pc-agente-escolhido'));
  }

  private trocarParte(id: string) {
    abaNaUrl(id, { chave: 'secao' });
    this.requestUpdate();
  }

  // ---------- Os cartões ----------

  private selo(a: AgenteTela) {
    if (temChave(a)) return html`<urbi-prosa papel="dica">${ROTULO_ESTADO[a.estado].rotulo}</urbi-prosa>`;
    const texto = a.modelo === 'porteiro' ? 'Só classifica' : a.modelo === 'mensageiro' && a.estado === 'em_breve' ? 'Chega com o WhatsApp' : ROTULO_ESTADO[a.estado].rotulo;
    return html`<urbi-badge>${texto}</urbi-badge>`;
  }

  private conexao(a: AgenteTela) {
    if (!a.conexao) return nothing;
    const sinal = a.conexao.ultimo_sinal_em ? `Último sinal: ${quando(a.conexao.ultimo_sinal_em)}` : 'Nenhum sinal ainda';
    return a.conexao.ativa
      ? html`<urbi-badge cor="sucesso" title=${sinal}>Conectado</urbi-badge>`
      : html`<urbi-badge cor=${a.conexao.ultimo_sinal_em ? 'alerta' : 'padrao'} title=${sinal}>Sem sinal</urbi-badge>`;
  }

  /** O que impede ou atrapalha o agente agora. */
  private avisos(a: AgenteTela) {
    return html`${a.resumo_dia?.texto_fora_do_ar ? html`<urbi-prosa papel="alerta">${a.resumo_dia.texto_fora_do_ar}</urbi-prosa>` : nothing}
      ${a.modelo === 'negociador' && a.ia_disponivel === false ? html`<urbi-prosa papel="alerta">${FRASE_IA_INDISPONIVEL}</urbi-prosa>` : nothing}
      ${a.bloqueio === 'pagina_fora_do_ar' ? html`<urbi-prosa papel="dica">${FRASE_ATENDENTE_SEM_PAGINA}</urbi-prosa>` : nothing}
      ${a.bloqueio === 'ia_indisponivel' ? html`<urbi-prosa papel="alerta">${FRASE_ATENDENTE_SEM_IA}</urbi-prosa>` : nothing}`;
  }

  private cartao(a: AgenteTela) {
    return html`<urbi-card expandir titulo=${NOMES[a.modelo]} icone=${ICONES[a.modelo]}>
      ${temChave(a) ? this.chave(a, 'acoes') : nothing}
      <urbi-stack>
        <urbi-prosa papel="secundario">${FRASES[a.modelo]}</urbi-prosa>
        ${this.avisos(a)}
        <urbi-linha justificar="entre" alinhar="centro">
          <urbi-linha alinhar="centro" quebrar>${this.selo(a)}${this.conexao(a)}</urbi-linha>
          <urbi-botao variante="secundario" pequeno ariaLabel=${`Abrir ${NOMES[a.modelo]}`} @click=${() => this.abrir(a.modelo)}>Abrir</urbi-botao>
        </urbi-linha>
      </urbi-stack>
    </urbi-card>`;
  }

  /** Lidas, resolvidas sem você e passadas a você: o resumo do dia do Porteiro, só contagens. */
  private resumoDoDia() {
    const r = this.um('porteiro')?.resumo_dia;
    const n = (v: number | null | undefined) => (r?.lidas == null || v == null ? '—' : String(v));
    return html`<urbi-grid min="150px" sem-expandir>
      <urbi-kpi rotulo="Lidas hoje" formato="texto" .valor=${n(r?.lidas)}></urbi-kpi>
      <urbi-kpi rotulo="Resolvidas sem você" formato="texto" .valor=${n(r?.resolvidas_sem_voce)}></urbi-kpi>
      <urbi-kpi rotulo="Passadas a você" formato="texto" .valor=${n(r?.escaladas)}></urbi-kpi>
    </urbi-grid>`;
  }

  /** Negociações esperando o corretor, logo abaixo de "Passadas a você". */
  private paraVoce() {
    // Com alguma esperando, a lista já abre em "Aguardando você"; sem nenhuma (ou sem a contagem), inteira.
    const filtro = this.precisa ? '&neg=voce' : '';
    return html`<urbi-linha justificar="fim" alinhar="centro" quebrar>
      <urbi-prosa papel="secundario">${this.precisa === null ? 'Negociações esperando você aparecem aqui.' : frasePrecisa(this.precisa)}</urbi-prosa>
      <urbi-botao variante="texto" pequeno href=${urbiVerso.href(`/clientes?visao=negociacoes${filtro}`)}>Ver nas Negociações</urbi-botao>
    </urbi-linha>`;
  }

  private cartoes() {
    return html`<urbi-stack>
      ${this.resumoDoDia()}
      ${this.paraVoce()}
      <urbi-grid min="250px" sem-expandir>
        ${ORDEM.map((m) => this.um(m)).filter((a): a is AgenteTela => !!a).map((a) => this.cartao(a))}
      </urbi-grid>
      <urbi-banner variante="info">${AVISO_CUSTO}</urbi-banner>
    </urbi-stack>`;
  }

  // ---------- O agente aberto ----------

  private situacao(a: AgenteTela) {
    const semPonto = (t: string) => t.replace(/\.$/, '');
    let titulo = ROTULO_ESTADO[a.estado].rotulo;
    let apoio = '';
    let chave: unknown = nothing;
    let selos: unknown = this.conexao(a);
    if (temChave(a)) {
      const desligado = a.modelo === 'atendente_site' ? 'o visitante da sua Página vê só o seu contato.' : 'nada entra sozinho e as negociações novas começam conduzidas por você.';
      apoio = a.estado === 'ligado' ? `Desligado, ${desligado}` : `Agora ${desligado}`;
      chave = this.chave(a);
    } else if (a.modelo === 'porteiro') {
      titulo = 'Só classifica';
      const sem = semPorteiro(a);
      apoio = sem === 'por_chegar' ? (a.texto_estado ?? '') : sem === 'sem_sinal' ? 'Não há o que ligar nem desligar.' : 'Está sempre ligado: não há o que ligar nem desligar.';
    } else if (a.modelo === 'mensageiro') {
      titulo = a.texto_estado ? semPonto(a.texto_estado) : titulo;
      apoio = 'O que você liberar abaixo já fica gravado.';
      selos = html`${this.conexao(a)}<urbi-badge>${ROTULO_ESTADO[a.estado].rotulo}</urbi-badge>`;
    } else {
      apoio = a.texto_estado ?? '';
    }
    const semPagina = a.bloqueio === 'pagina_fora_do_ar';
    return html`<urbi-card>
      <urbi-stack>
        ${celular()
          ? linhaComFim(avatarDoAgente(a.modelo), titulo, apoio, chave, html`<urbi-linha quebrar>${selos}</urbi-linha>`)
          : linhaComFim(avatarDoAgente(a.modelo), titulo, apoio, html`${selos}${chave}`)}
        ${a.resumo_dia ? html`<urbi-prosa papel="secundario">${frasePersonaHoje(a.resumo_dia)}${a.conexao?.ultimo_sinal_em ? ` Último sinal: ${quando(a.conexao.ultimo_sinal_em)}.` : ''}</urbi-prosa>` : nothing}
        ${this.avisos(a)}
        ${a.modelo === 'negociador' || semPagina
          ? html`<urbi-linha justificar="fim">${semPagina
              ? html`<urbi-botao variante="secundario" pequeno @click=${() => irParaComQuery('/pagina')}>Abrir a Página</urbi-botao>`
              : html`<urbi-botao variante="texto" pequeno icone="fa-solid fa-arrow-right" @click=${() => this.ir('negociador')}>Configurar o Negociador</urbi-botao>`}</urbi-linha>`
          : nothing}
      </urbi-stack>
    </urbi-card>`;
  }

  /** O que faz, o que pode ver e onde nunca entra: as listas do catálogo, uma por cartão. */
  private oQueFaz(a: AgenteTela) {
    // Sem chave por verbo, as regras fixas do agente ficam escritas ("Criar cliente: só quando…").
    const fixas = a.delegacoes?.length ? [] : a.permissoes.map((p) => `${p.rotulo}: ${p.valor}`);
    const cartao = (titulo: string, icone: string, itens: string[]) =>
      itens.length ? html`<urbi-card expandir titulo=${titulo} icone=${icone}>${lista(itens.map((i) => html`<urbi-prosa>${i}</urbi-prosa>`))}</urbi-card>` : nothing;
    return html`${a.modelo === 'meu_agente' ? html`<pc-agente-conectar .parte=${'o-que-faz'}></pc-agente-conectar>` : nothing}
      <urbi-grid min="240px" sem-expandir>
        ${cartao('O que faz', 'fa-solid fa-list-check', [...(a.modelo === 'negociador' ? [a.funcao] : []), ...a.habilidades, ...fixas])}
        ${cartao('O que pode ver', 'fa-regular fa-eye', a.contexto_liberado)}
        ${cartao('Onde nunca entra', 'fa-solid fa-lock', a.nunca_entra)}
      </urbi-grid>
      ${a.delegacoes?.length ? nothing : this.limitePorDia(a)}
      <urbi-prosa papel="dica">${COMO_FUNCIONAM.join(' ')}</urbi-prosa>`;
  }

  private cartaoHistorico(a: AgenteTela) {
    const atendente = a.modelo === 'atendente_site';
    const itens = this.historico ?? [];
    const visiveis = this.historicoAberto ? itens : itens.slice(0, HISTORICO_INICIAL);
    const temMais = (!this.historicoAberto && itens.length > HISTORICO_INICIAL) || this.historicoTotal > itens.length;
    const falha = this.historicoFalha
      ? erroComTentar('Não deu para carregar o histórico.', this.historicoFalha, () => void this.carregarHistorico(this.historico === null ? 1 : this.historicoPagina + 1))
      : nothing;
    if (this.historico === null) return html`<urbi-card titulo="O que ele fez" icone="fa-solid fa-clock-rotate-left">${falha === nothing ? html`<urbi-loading mensagem="Carregando o histórico…"></urbi-loading>` : falha}</urbi-card>`;
    return html`<urbi-card titulo="O que ele fez" icone="fa-solid fa-clock-rotate-left">
        ${!itens.length
          ? html`<urbi-prosa papel="dica">${atendente ? FRASE_CONVERSAS_VAZIO : FRASE_HISTORICO_VAZIO}</urbi-prosa>`
          : html`<urbi-stack>
              <urbi-lista separador ?clicavel=${atendente} .itens=${visiveis}
                .itemAtivo=${(h: ItemHistorico) => atendente && !!h.conversa && h.conversa === this.conversaAberta?.conversa}
                @urbi:lista-click=${(e: CustomEvent) => {
                  // Atendente (#330): tocar numa conversa abre as falas logo abaixo.
                  const h = e.detail.item as ItemHistorico;
                  if (atendente && h.conversa) this.conversaAberta = h;
                }}
                .render_item=${(h: ItemHistorico) => linhaComFim(nothing, h.rotulo, `${h.cliente_nome} · ${quando(h.em)}`, nothing)}></urbi-lista>
              ${falha}
              ${temMais && falha === nothing
                ? html`<urbi-linha justificar="fim"><urbi-botao variante="texto" pequeno ?carregando=${this.historicoLendo} @click=${() => {
                    // Primeiro mostra o que já veio (a página tem 20); depois busca a página seguinte.
                    const guardados = !this.historicoAberto && itens.length > HISTORICO_INICIAL;
                    this.historicoAberto = true;
                    if (!guardados) void this.carregarHistorico(this.historicoPagina + 1);
                  }}>Ver mais antigos</urbi-botao></urbi-linha>`
                : nothing}
            </urbi-stack>`}
      </urbi-card>
      ${atendente && this.conversaAberta?.conversa
        ? keyed(this.conversaAberta.conversa, html`<pc-atendente-conversa .conversa=${this.conversaAberta.conversa} .contato=${this.conversaAberta.contato ?? null}
            .aoFechar=${() => (this.conversaAberta = null)}></pc-atendente-conversa>`)
        : nothing}`;
  }

  private conteudo(a: AgenteTela, parte: Parte) {
    switch (parte) {
      case 'o-que-faz':
        return this.oQueFaz(a);
      case 'permissoes':
        return html`${this.permissoes(a)}${this.limitePorDia(a)}`;
      case 'ajustes':
        return html`<pc-atendente-ajustes></pc-atendente-ajustes>`;
      case 'conectar':
        return html`<pc-agente-conectar .parte=${'conectar'}></pc-agente-conectar>`;
      case 'historico':
        return this.cartaoHistorico(a);
    }
  }

  private agenteAberto(a: AgenteTela) {
    const partes = partesDoAgente(a);
    const corpo = !partes.length
      ? html`<urbi-card titulo="O que acontece sempre" icone="fa-solid fa-lock">${lista(SEMPRE.map((s) => linhaComFim(nothing, s.o_que, (semPorteiro(a) && s.sem_porteiro) || s.quem, nothing)))}</urbi-card>`
      : partes.length === 1
        ? this.conteudo(a, partes[0])
        : html`<urbi-abas .abas=${partes.map((id) => ({ id, label: ROTULO_PARTE[id] }))} ativa=${this.parte}
            @urbi:aba-selecionar=${(e: CustomEvent) => this.trocarParte(String(e.detail.id))}>
            ${repeat(partes.filter((p) => this.visitadas.has(p)), (p) => p, (p) => html`<pc-aba-ajustes slot=${p}>${this.conteudo(a, p)}</pc-aba-ajustes>`)}
          </urbi-abas>`;
    return keyed(a.modelo, html`<urbi-stack>${this.situacao(a)}${corpo}</urbi-stack>`);
  }

  render() {
    if (this.falha) return erroComTentar(FRASE_ERRO_CARGA, this.falha, () => void this.carregar());
    if (!this.agentes) return html`<urbi-loading mensagem="Carregando os agentes…"></urbi-loading>`;
    const a = this.um(this.aberto);
    return a ? this.agenteAberto(a) : this.cartoes();
  }
}
