import { LitElement, html, nothing } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import { keyed } from 'lit/directives/keyed.js';
import type { UrbiVersoAPI } from '@urbiverso/sdk';
import { DICA_CUSTO, MODELOS_AGENTE, ROTULO_ESTADO, ROTULO_VALOR, VALORES_PERMISSAO, type EstadoAgente, type ModeloAgente } from '../../comum/agentes';
import './agentes-conectar.js';
import './atendente-ajustes.js';
import { abaDaUrl, abaNaUrl, chamarApi, enviar, gesto, mensagemDeErro } from '../apoio.js';
import { irParaComQuery } from '../criar.js';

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

/** Os três agentes de serviço da conta, na ordem do desenho (R4Agentes). */
const TRES_AGENTES = ['porteiro', 'mensageiro', 'negociador'] as const;
const ETIQUETA_AGENTE: Record<string, string> = { porteiro: 'classifica', mensageiro: 'age', negociador: 'momentos decisivos' };
const FRASE_CARTAO: Record<string, string> = {
  porteiro: 'Lê tudo que chega e diz o que fazer com cada coisa. Não responde ninguém.',
  mensageiro: 'Recebe do Porteiro, decide a ação e faz o que você liberou.',
  negociador: 'Entra na negociação de preço, dentro do seu mandato. Preço e acordo final são sempre seus.',
};
/** O aviso de custo e do mínimo do proprietário: sempre visível (decisão do dono). */
export const AVISO_CUSTO =
  'Cada agente roda na sua conta de IA: você conecta e o custo é seu. O que o agente lê vai para essa conta. O Negociador recebe o mandato da negociação que você delegou a ele (o mínimo que o proprietário aceita, o alvo e a alternativa) para negociar dentro do limite; o Porteiro e o Mensageiro nunca recebem esses valores.';
export const FRASE_DELEGACAO = 'Desligado = o agente prepara e você aprova em “Para você”. Ligado = ele faz sozinho; o que já foi enviado ao cliente não se desfaz.';
/** Os verbos que o app e o Porteiro fazem sempre (não têm chave): a linha mostra o cadeado. */
const SEMPRE: { verbo: string; quem: string; o_que: string }[] = [
  { verbo: 'registrar', quem: 'App', o_que: 'Anota na linha do tempo o que aconteceu' },
  { verbo: 'escalar', quem: 'Porteiro', o_que: 'Passa a decisão para você' },
];
const QUEM_DO_VERBO: Record<string, string> = { mensageiro: 'Mensageiro', negociador: 'Negociador' };

/** "18 de 23 lidas" (contagem real ao lado de qualquer relação), ou "—" quando o app não somou. */
export const fracao = (parte: number | null | undefined, total: number | null | undefined, sufixo: string): string =>
  parte == null || total == null ? '—' : `${parte} de ${total} ${sufixo}`;
/** "Hoje: 23 lidas · 18 resolvidas sem você · 2 passadas a você". */
export const frasePersonaHoje = (r: AgenteTela['resumo_dia']): string =>
  !r || r.lidas == null ? 'Hoje: sem contagem ainda.' : `Hoje: ${r.lidas} lidas · ${r.resolvidas_sem_voce ?? 0} resolvidas sem você · ${r.escaladas ?? 0} passadas a você`;

/** Agentes com interruptor no cartão. */
const COM_INTERRUPTOR: ReadonlySet<string> = new Set(['negociador', 'atendente_site']);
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

/** O agente do endereço (`?agente=`, inclusive `porteiro`), ou o Negociador. */
export const agenteDaUrl = (): ModeloAgente | 'porteiro' => abaDaUrl([...MODELOS_AGENTE, 'porteiro'], { chave: 'agente' }) as ModeloAgente | 'porteiro';

// Ajustes › Agentes (#296, P18-Agentes): a grade 2 × 2 dos agentes da conta e, embaixo, o detalhe do
// escolhido (o que faz, o que pode ver, o que nunca entra, permissões, limite e uso, histórico). Mudam o
// Negociador e o Atendente do site (#294: interruptor, limite e as conversas no cartão do histórico); os ajustes dele (estilo, gatilhos, instruções) continuam em
// `?aba=negociador`, e o mandato de cada negociação continua no negócio. Nenhum valor de mandato chega
// aqui: a rota não os devolve.
@customElement('pc-ajustes-agentes')
export class PcAjustesAgentes extends LitElement {
  /** Abre outra seção de Ajustes (`negociador`, `mensageiro`): quem monta a tela redesenha. */
  @property({ attribute: false }) ir: (aba: string) => void = () => {};
  @state() private agentes: AgenteTela[] | null = null;
  @state() private falha: string | null = null;
  @state() private escolhido: ModeloAgente | 'porteiro' = agenteDaUrl();
  @state() private gravando = false;
  /** O limite digitado e ainda não salvo. */
  @state() private limite: number | null = null;
  @state() private historico: ItemHistorico[] | null = null;
  @state() private historicoTotal = 0;
  @state() private historicoPagina = 1;
  @state() private historicoAberto = false;
  @state() private historicoFalha = false;
  /** A conversa do Atendente aberta no detalhe (#330). */
  @state() private conversaAberta: ItemHistorico | null = null;
  /** A conta em que a seção nasceu: trocada no meio, a resposta de A não vai para a tela de B. */
  private readonly vida = gesto();

  connectedCallback() {
    super.connectedCallback();
    void this.carregar();
  }

  private async carregar() {
    this.falha = null;
    try {
      const r = await this.vida.esperar(chamarApi('/agentes'));
      this.agentes = ((r?.agentes ?? []) as AgenteTela[]).filter((a) => [...MODELOS_AGENTE, 'porteiro'].includes(a.modelo as string));
      this.limite = this.agente()?.limite?.dia ?? null;
      void this.carregarHistorico(1);
    } catch (e) {
      if (this.vida.encerrado(e)) return;
      this.falha = mensagemDeErro(e);
    }
  }

  private agente(): AgenteTela | undefined {
    return this.agentes?.find((a) => a.modelo === this.escolhido);
  }

  private async carregarHistorico(pagina: number) {
    if (!COM_HISTORICO.has(this.escolhido)) {
      this.historico = [];
      this.historicoTotal = 0;
      return;
    }
    this.historicoFalha = false;
    const modelo = this.escolhido;
    try {
      const r = await this.vida.esperar(chamarApi(`/agentes/${modelo}/historico?pagina=${pagina}`));
      if (modelo !== this.escolhido) return; // trocou de agente no meio: a resposta é de outro
      const itens = (r?.itens ?? []) as ItemHistorico[];
      this.historico = pagina === 1 ? itens : [...(this.historico ?? []), ...itens];
      this.historicoTotal = Number(r?.total ?? itens.length);
      this.historicoPagina = pagina;
    } catch (e) {
      if (this.vida.encerrado(e) || modelo !== this.escolhido) return;
      this.historicoFalha = true;
      if (!this.historico) this.historico = [];
    }
  }

  private escolher(modelo: ModeloAgente | 'porteiro') {
    if (modelo === this.escolhido) return;
    this.escolhido = modelo;
    // A seção primeiro (o apelido `/ajustes/agentes` vira `/ajustes?aba=agentes`), depois o agente.
    abaNaUrl('agentes', { rota: '/ajustes' });
    abaNaUrl(modelo, { chave: 'agente' });
    // A coluna da direita muda com o agente (P19: "Por que a equipe ativa?" e "Ajuda").
    window.dispatchEvent(new CustomEvent('pc-agente-escolhido'));
    this.limite = this.agente()?.limite?.dia ?? null;
    this.historico = null;
    this.historicoAberto = false;
    this.conversaAberta = null;
    void this.carregarHistorico(1);
  }

  /** `PATCH /agentes/:modelo` com a versão lida; conflito recarrega, outra recusa avisa e volta ao gravado. */
  private async alterar(corpo: { ligado?: boolean; limite_dia?: number | null; permissoes?: Record<string, string>; delegacoes?: Record<string, boolean> }, modelo?: string) {
    const a = modelo ? this.agentes?.find((x) => x.modelo === modelo) : this.agente();
    if (!a || !this.vida.vivo() || this.gravando) return;
    this.gravando = true;
    try {
      const novo = (await this.vida.esperar(enviar('PATCH', `/agentes/${a.modelo}`, { ...corpo, versao: a.versao }))) as AgenteTela;
      this.agentes = (this.agentes ?? []).map((x) => (x.modelo === novo.modelo ? novo : x));
      if (!modelo || modelo === this.escolhido) this.limite = novo.limite?.dia ?? null;
      // O menu de Ajustes relê a linha de estado ("1 ligado · 2 em breve").
      window.dispatchEvent(new CustomEvent('pc-ajustes-mudou'));
    } catch (e) {
      if (this.vida.encerrado(e)) return;
      if ((e as { codigo?: string })?.codigo === 'VERSAO_CONFLITO') urbiVerso.notificar(FRASE_CONFLITO, 'info');
      else await urbiVerso.alertar({ titulo: 'Não foi possível salvar', mensagem: mensagemDeErro(e), tipo: 'erro' });
      await this.carregar();
    } finally {
      this.gravando = false;
    }
  }

  private cartao(a: AgenteTela) {
    if ((TRES_AGENTES as readonly string[]).includes(a.modelo)) return this.cartaoServico(a);
    const estado = ROTULO_ESTADO[a.estado];
    const aberto = a.modelo === this.escolhido;
    return html`<urbi-card clicavel expandir titulo=${a.nome} icone=${aberto ? 'fa-solid fa-circle-dot' : 'fa-regular fa-circle'}
      @urbi:card-click=${() => this.escolher(a.modelo)}>
      ${COM_INTERRUPTOR.has(a.modelo)
        ? html`<span slot="acoes"><urbi-toggle ?checked=${a.estado === 'ligado'} ?disabled=${this.gravando || (a.estado !== 'ligado' && !!a.bloqueio)} .ariaLabel=${`Ligar o ${a.nome}`}
            @urbi-toggle:change=${(e: CustomEvent<boolean>) => void this.alterar({ ligado: e.detail })}></urbi-toggle></span>`
        : html`<span slot="acoes"></span>`}
      <urbi-stack>
        <urbi-prosa papel="secundario">${a.funcao}</urbi-prosa>
        <urbi-linha quebrar><urbi-badge cor=${estado.cor}>${estado.rotulo}</urbi-badge></urbi-linha>
        ${a.modelo === 'negociador' && a.ia_disponivel === false ? html`<urbi-prosa papel="alerta">${FRASE_IA_INDISPONIVEL}</urbi-prosa>` : nothing}
        ${a.bloqueio === 'pagina_fora_do_ar' ? html`<urbi-prosa papel="dica">${FRASE_ATENDENTE_SEM_PAGINA}</urbi-prosa>` : nothing}
        ${a.bloqueio === 'ia_indisponivel' ? html`<urbi-prosa papel="alerta">${FRASE_ATENDENTE_SEM_IA}</urbi-prosa>` : nothing}
      </urbi-stack>
    </urbi-card>`;
  }

  /** Porteiro, Mensageiro e Negociador (R4Agentes): etiqueta, frase e o resumo do dia. O Porteiro não tem chave. */
  private cartaoServico(a: AgenteTela) {
    const aberto = a.modelo === this.escolhido;
    const porteiro = a.modelo === 'porteiro';
    return html`<urbi-card clicavel expandir titulo=${a.nome} icone=${aberto ? 'fa-solid fa-circle-dot' : 'fa-regular fa-circle'}
      @urbi:card-click=${() => this.escolher(a.modelo as ModeloAgente)}>
      ${!porteiro && COM_INTERRUPTOR.has(a.modelo as ModeloAgente)
        ? html`<span slot="acoes"><urbi-toggle ?checked=${a.estado === 'ligado'} ?disabled=${this.gravando} .ariaLabel=${`Ligar o ${a.nome}`}
            @urbi-toggle:change=${(e: CustomEvent<boolean>) => void this.alterar({ ligado: e.detail }, a.modelo)}></urbi-toggle></span>`
        : html`<span slot="acoes"></span>`}
      <urbi-stack>
        <urbi-linha quebrar><urbi-badge cor="info">${ETIQUETA_AGENTE[a.modelo]}</urbi-badge>${porteiro ? html`<urbi-badge cor="sucesso">Sempre ligado</urbi-badge>` : html`<urbi-badge cor=${ROTULO_ESTADO[a.estado].cor}>${ROTULO_ESTADO[a.estado].rotulo}</urbi-badge>`}</urbi-linha>
        <urbi-prosa papel="secundario">${FRASE_CARTAO[a.modelo]}</urbi-prosa>
        <urbi-prosa>${frasePersonaHoje(a.resumo_dia)}</urbi-prosa>
        ${a.resumo_dia?.texto_fora_do_ar ? html`<urbi-prosa papel="alerta">${a.resumo_dia.texto_fora_do_ar}</urbi-prosa>` : nothing}
        ${a.modelo === 'negociador' && a.ia_disponivel === false ? html`<urbi-prosa papel="alerta">${FRASE_IA_INDISPONIVEL}</urbi-prosa>` : nothing}
      </urbi-stack>
    </urbi-card>`;
  }

  /** Lidas, resolvidas sem você e passadas a você: o resumo do dia do Porteiro, só contagens. */
  private resumoDoDia() {
    const r = this.agentes?.find((x) => x.modelo === 'porteiro')?.resumo_dia;
    return html`<urbi-grid min="140px" sem-expandir>
      <urbi-kpi rotulo="Lidas hoje" formato="texto" .valor=${r?.lidas == null ? '—' : String(r.lidas)}></urbi-kpi>
      <urbi-kpi rotulo="Resolvidas sem você" formato="texto" .valor=${fracao(r?.resolvidas_sem_voce, r?.lidas, 'lidas')}></urbi-kpi>
      <urbi-kpi rotulo="Passadas a você" formato="texto" .valor=${fracao(r?.escaladas, r?.lidas, 'lidas')}></urbi-kpi>
    </urbi-grid>`;
  }

  /** Conexão dos agentes: o estado de cada um. Sem botão enquanto a ativação (B13) não vem; nível e conta de IA não vêm do servidor. */
  private conexaoDosAgentes() {
    const linhas = TRES_AGENTES.map((m) => this.agentes?.find((x) => x.modelo === m)).filter((a): a is AgenteTela => !!a);
    const colunas = [
      { id: 'agente', label: 'Agente', valor: (a: AgenteTela) => a.nome },
      {
        id: 'conexao',
        label: 'Conexão',
        render: (a: AgenteTela) =>
          a.conexao?.ativa ? html`<urbi-badge cor="sucesso">Conectado</urbi-badge>` : html`<urbi-badge cor="padrao">Ainda não disponível</urbi-badge>`,
      },
      { id: 'sinal', label: 'Último sinal', valor: (a: AgenteTela) => (a.conexao?.ultimo_sinal_em ? quando(a.conexao.ultimo_sinal_em) : '—') },
    ];
    return html`<urbi-card titulo="Conexão dos agentes">
      <urbi-stack>
        <urbi-tabela responsivo="multiline" .colunas=${colunas} .linhas=${linhas}></urbi-tabela>
        <urbi-banner variante="info">${AVISO_CUSTO}</urbi-banner>
      </urbi-stack>
    </urbi-card>`;
  }

  /** O que cada um faz sozinho: uma linha por verbo, a chave de ligar e o cadeado no que não se delega. */
  private fazSozinho() {
    const linha = (verbo: string, quem: string, oQue: string, controle: unknown) => html`<urbi-linha justificar="entre" alinhar="centro" quebrar>
      <urbi-stack>
        <urbi-prosa><strong>${verbo}</strong> · ${quem}</urbi-prosa>
        <urbi-prosa papel="secundario">${oQue}</urbi-prosa>
      </urbi-stack>
      ${controle}
    </urbi-linha>`;
    const cadeado = (texto: string) => html`<urbi-linha alinhar="centro"><urbi-icone classe="fa-solid fa-lock"></urbi-icone><urbi-prosa papel="secundario">${texto}</urbi-prosa></urbi-linha>`;
    const itens: unknown[] = SEMPRE.map((v) => linha(v.verbo, v.quem, v.o_que, cadeado('Sempre')));
    for (const m of ['mensageiro', 'negociador']) {
      const a = this.agentes?.find((x) => x.modelo === m);
      for (const d of a?.delegacoes ?? []) {
        const oQue = d.observacao ?? d.condicao ?? d.cadeado ?? '';
        itens.push(
          d.delegavel
            ? linha(d.rotulo, QUEM_DO_VERBO[m], oQue, html`<urbi-toggle ?checked=${d.delegado === true} ?disabled=${this.gravando} .ariaLabel=${`Deixar o ${QUEM_DO_VERBO[m]} fazer: ${d.rotulo}`}
                @urbi-toggle:change=${(e: CustomEvent<boolean>) => void this.alterar({ delegacoes: { [d.verbo]: e.detail } }, m)}></urbi-toggle>`)
            : linha(d.rotulo, QUEM_DO_VERBO[m], oQue, cadeado('Sempre com você')),
        );
      }
    }
    return html`<urbi-card titulo="O que cada um faz sozinho">
      <urbi-stack>
        <urbi-lista separador .itens=${itens} .render_item=${(x: unknown) => x}></urbi-lista>
        <urbi-prosa papel="dica">${FRASE_DELEGACAO}</urbi-prosa>
      </urbi-stack>
    </urbi-card>`;
  }

  private oQueFaz(a: AgenteTela) {
    return html`<urbi-card titulo="O que faz">
      <urbi-stack>
        <urbi-prosa>${a.funcao}</urbi-prosa>
        ${a.habilidades.length
          ? html`<urbi-stack>${a.habilidades.map((h) => html`<urbi-linha alinhar="centro"><urbi-icone classe="fa-solid fa-circle-check"></urbi-icone><urbi-prosa>${h}</urbi-prosa></urbi-linha>`)}</urbi-stack>`
          : nothing}
        ${a.texto_estado ? html`<urbi-prosa papel="dica">${a.texto_estado}</urbi-prosa>` : nothing}
      </urbi-stack>
    </urbi-card>`;
  }

  private podeVer(a: AgenteTela) {
    if (!a.contexto_liberado.length) return nothing;
    return html`<urbi-card titulo="O que pode ver">
      <urbi-linha quebrar>${a.contexto_liberado.map((c) => html`<urbi-badge cor="info">${c}</urbi-badge>`)}</urbi-linha>
    </urbi-card>`;
  }

  private nuncaEntra(a: AgenteTela) {
    if (!a.nunca_entra.length) return nothing;
    return html`<urbi-card titulo="Nunca entra">
      <urbi-stack>
        ${a.nunca_entra.map((n) => html`<urbi-linha alinhar="centro"><urbi-icone classe="fa-solid fa-lock"></urbi-icone><urbi-prosa>${n}</urbi-prosa></urbi-linha>`)}
      </urbi-stack>
    </urbi-card>`;
  }

  private permissoes(a: AgenteTela) {
    if (!a.permissoes.length) return nothing;
    return html`<urbi-card titulo="Permissões">
      <urbi-lista separador .itens=${a.permissoes} .render_item=${(p: AgenteTela['permissoes'][number]) => html`<urbi-linha justificar="entre" alinhar="centro" quebrar>
          <urbi-prosa><strong>${p.rotulo}</strong></urbi-prosa>
          ${p.editavel
            ? html`<urbi-linha>
                ${VALORES_PERMISSAO.map(
                  (v) => html`<urbi-botao-alternar .ligado=${p.valor === v} ?desabilitado=${this.gravando}
                    @urbi:botao-alternar-change=${() => (p.valor === v ? undefined : void this.alterar({ permissoes: { [p.acao]: v } }))}>${ROTULO_VALOR[v]}</urbi-botao-alternar>`,
                )}
              </urbi-linha>`
            : html`<urbi-linha alinhar="centro"><urbi-icone classe="fa-solid fa-lock"></urbi-icone><urbi-prosa papel="secundario">${p.valor}</urbi-prosa></urbi-linha>`}
        </urbi-linha>`}></urbi-lista>
    </urbi-card>`;
  }

  private limiteEUso(a: AgenteTela) {
    if (!a.limite) return nothing;
    const { dia, usados_hoje, min, max } = a.limite;
    const fmt = (n: number) => n.toLocaleString('pt-BR');
    const mudou = this.limite !== null && this.limite !== dia;
    return html`<urbi-card titulo="Limite e uso">
      <urbi-stack>
        <urbi-prosa><strong>${fmt(usados_hoje)} de ${fmt(dia)} respostas hoje</strong></urbi-prosa>
        <urbi-barra-progresso valor=${String(Math.min(1, usados_hoje / dia))} cor=${usados_hoje >= dia ? 'erro' : 'info'} rotulo="Respostas de hoje"></urbi-barra-progresso>
        <urbi-linha alinhar="fim" quebrar>
          <urbi-input-numero label="Limite por dia" .valor=${this.limite} .min=${min} .max=${max} .step=${1} ?desabilitado=${this.gravando}
            @urbi:input-numero-change=${(e: CustomEvent<{ valor: number | null }>) => (this.limite = e.detail.valor)}></urbi-input-numero>
          <urbi-botao variante="secundario" ?desabilitado=${!mudou || this.limite === null} ?carregando=${this.gravando}
            @click=${() => void this.alterar({ limite_dia: this.limite })}>Salvar</urbi-botao>
        </urbi-linha>
        ${a.uso_mes
          ? html`<urbi-prosa papel="secundario">${a.uso_mes.tokens_completo && a.uso_mes.tokens !== null ? `${fmt(a.uso_mes.tokens)} tokens no mês` : FRASE_TOKENS_INCOMPLETO} · custo em reais: ${a.uso_mes.custo_reais === null ? '—' : a.uso_mes.custo_reais}</urbi-prosa>
              ${a.uso_mes.custo_reais === null ? html`<urbi-prosa papel="dica">${DICA_CUSTO}</urbi-prosa>` : nothing}`
          : nothing}
      </urbi-stack>
    </urbi-card>`;
  }

  private historicoCard(a: AgenteTela) {
    if (!COM_HISTORICO.has(a.modelo)) return nothing;
    const atendente = a.modelo === 'atendente_site';
    const itens = this.historico ?? [];
    const visiveis = this.historicoAberto ? itens : itens.slice(0, HISTORICO_INICIAL);
    const temMais = (!this.historicoAberto && itens.length > HISTORICO_INICIAL) || this.historicoTotal > itens.length;
    return html`<urbi-card titulo=${atendente ? 'Conversas recentes' : 'Histórico'}>
      ${this.historico === null
        ? html`<urbi-loading></urbi-loading>`
        : this.historicoFalha && !itens.length
          ? html`<urbi-prosa papel="alerta">Não deu para carregar o histórico.</urbi-prosa>`
          : !itens.length
            ? html`<urbi-prosa papel="dica">${atendente ? FRASE_CONVERSAS_VAZIO : FRASE_HISTORICO_VAZIO}</urbi-prosa>`
            : html`<urbi-stack>
                <urbi-lista separador ?clicavel=${atendente} .itens=${visiveis}
                  .itemAtivo=${(h: ItemHistorico) => atendente && !!h.conversa && h.conversa === this.conversaAberta?.conversa}
                  @urbi:lista-click=${(e: CustomEvent) => {
                    // Atendente (#330): tocar numa conversa abre as falas logo abaixo.
                    const h = e.detail.item as ItemHistorico;
                    if (atendente && h.conversa) this.conversaAberta = h;
                  }}
                  .render_item=${(h: ItemHistorico) => html`<urbi-linha justificar="entre" alinhar="centro">
                    <urbi-prosa truncar><strong>${h.cliente_nome}</strong> · ${h.rotulo}</urbi-prosa>
                    <urbi-prosa papel="secundario">${quando(h.em)}</urbi-prosa>
                  </urbi-linha>`}></urbi-lista>
                ${atendente && this.conversaAberta?.conversa
                  ? keyed(this.conversaAberta.conversa, html`<pc-atendente-conversa .conversa=${this.conversaAberta.conversa} .contato=${this.conversaAberta.contato ?? null}
                      .aoFechar=${() => (this.conversaAberta = null)}></pc-atendente-conversa>`)
                  : nothing}
                ${temMais
                  ? html`<urbi-linha><urbi-botao variante="texto" @click=${() => {
                      // Primeiro mostra o que já veio (a página tem 20); depois busca a página seguinte.
                      if (!this.historicoAberto && itens.length > HISTORICO_INICIAL) this.historicoAberto = true;
                      else {
                        this.historicoAberto = true;
                        void this.carregarHistorico(this.historicoPagina + 1);
                      }
                    }}>Ver mais</urbi-botao></urbi-linha>`
                  : nothing}
              </urbi-stack>`}
    </urbi-card>`;
  }

  private acaoPrincipal(a: AgenteTela) {
    if (a.modelo === 'negociador') {
      return html`<urbi-linha><urbi-botao icone="fa-solid fa-scale-balanced" @click=${() => this.ir('negociador')}>Configurar o Negociador</urbi-botao></urbi-linha>`;
    }
    if (a.modelo === 'atendente_site' && a.bloqueio === 'pagina_fora_do_ar') {
      return html`<urbi-linha><urbi-botao variante="secundario" @click=${() => irParaComQuery('/pagina')}>Abrir a Página</urbi-botao></urbi-linha>`;
    }
    if (a.modelo === 'mensageiro') {
      return html`<urbi-linha><urbi-botao variante="secundario" @click=${() => this.ir('mensageiro')}>Saber mais</urbi-botao></urbi-linha>`;
    }
    return nothing;
  }

  private detalhe(a: AgenteTela) {
    // Meu agente (#298, P19): o estado e os cinco cartões de "Conectar seu agente".
    if (a.modelo === 'meu_agente') {
      return html`<urbi-stack>
        ${a.texto_estado ? html`<urbi-prosa papel="dica">${a.texto_estado}</urbi-prosa>` : nothing}
        <pc-agente-conectar></pc-agente-conectar>
      </urbi-stack>`;
    }
    // Atendente e Mensageiro (em breve): só a função, o que nunca entra e o texto de estado.
    const emBreve = a.estado === 'em_breve';
    return html`<urbi-stack>
      ${this.oQueFaz(a)}
      ${emBreve ? nothing : this.podeVer(a)}
      ${this.nuncaEntra(a)}
      ${emBreve ? nothing : this.permissoes(a)}
      ${emBreve ? nothing : this.limiteEUso(a)}
      ${a.modelo === 'atendente_site' && !emBreve ? html`<pc-atendente-ajustes></pc-atendente-ajustes>` : nothing}
      ${this.historicoCard(a)}
      ${this.acaoPrincipal(a)}
    </urbi-stack>`;
  }

  render() {
    if (this.falha) {
      return html`<urbi-banner variante="erro">
        ${FRASE_ERRO_CARGA} ${this.falha}
        <urbi-botao slot="acao" pequeno variante="secundario" @click=${() => this.carregar()}>Tentar de novo</urbi-botao>
      </urbi-banner>`;
    }
    const cabecalho = html`<urbi-stack>
      <urbi-prosa papel="titulo">Agentes</urbi-prosa>
      <urbi-prosa papel="secundario">Você decide o que cada um faz sozinho. Quem aprova é você.</urbi-prosa>
    </urbi-stack>`;
    if (!this.agentes) {
      // Esqueleto: a grade dos quatro cartões carregando.
      return html`<urbi-stack>${cabecalho}<urbi-grid min="240px" sem-expandir>
        ${MODELOS_AGENTE.map(() => html`<urbi-card expandir><urbi-loading></urbi-loading></urbi-card>`)}
      </urbi-grid></urbi-stack>`;
    }
    const a = this.agente();
    return html`<urbi-stack>
      ${cabecalho}
      ${this.resumoDoDia()}
      <urbi-grid min="240px" sem-expandir>${[...TRES_AGENTES, ...this.agentes.map((x) => x.modelo).filter((m) => !(TRES_AGENTES as readonly string[]).includes(m))].map((m) => this.agentes?.find((x) => x.modelo === m)).filter((x): x is AgenteTela => !!x).map((x) => this.cartao(x))}</urbi-grid>
      ${this.conexaoDosAgentes()}
      ${this.fazSozinho()}
      ${a ? this.detalhe(a) : nothing}
    </urbi-stack>`;
  }
}
