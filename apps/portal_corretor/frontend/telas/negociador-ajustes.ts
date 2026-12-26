import { LitElement, html, nothing } from 'lit';
import { customElement, state } from 'lit/decorators.js';
import { live } from 'lit/directives/live.js';
import { repeat } from 'lit/directives/repeat.js';
import type { UrbiVersoAPI } from '@urbiverso/sdk';
import { ESTILOS, LIMITE_INSTRUCOES } from '../../comum/negociacao';
import { PROMPT_PARTE_2_PADRAO, REGRAS_FIXAS } from '../../comum/negociador';
import { contadorInstrucoes, CUSTO_POR_RODADA, ESTILO_NEGOCIADOR, GATILHOS_EM_USO, LIMITE_EVENTOS, MENSAGEM_CONVITE, PERGUNTA_TESTE, POLITICA_CONVITE, ROTULO_GATILHO, SELO_SIGILO } from '../../comum/negociador-ajustes';
import { reaisParaCentavos } from '../../comum/crm';
import { abaDaUrl, abaNaUrl, chamarApi, ehContaTrocada, enviar, escolhaUnica, formularioQueSalva, gesto, mensagemDeErro, reais } from '../apoio.js';
import { estadoDaFalha, estadoTela } from '../estados.js';
import { celular } from '../moldura.js';
import { fecharMenu } from '../visual.js';
import { apresentacao, avatarDoAgente, linhaComFim } from './agentes.js';

declare const urbiVerso: UrbiVersoAPI;

// Ajustes › Negociador (rodada 5, R5-22, roteiro § 7.3): como o Negociador trata propostas e contrapropostas.
// O cartão de estado com a chave e, embaixo, quatro abas (`?secao=`): Quando entra (os gatilhos, o que ele faz
// sozinho, o limite por dia e os números do mês), Estilo e regras (as regras fixas são só exibidas, da MESMA
// constante que monta o prompt do motor), Instruções e objeções, e Testar (o simulador de `/negociador/teste`,
// que não grava nada). Os dados são os de `/negociador/config` e `/negociador/objecoes` (D1); a permissão e o
// limite, os de `/agentes`. Quem negocia por padrão e o convite do negociador humano (D7) moram em Equipe:
// só o e-mail, sem CRECI (D-94), e só com a política multi-usuário (D-108).

type Linha = Record<string, any>;

interface Config {
  ligado: boolean;
  conduz_padrao: string;
  negociador_padrao_id: number | null;
  gatilhos: Record<string, boolean>;
  estilo: string;
  instrucoes_corretor: string | null;
}

const ABAS = ['entra', 'estilo', 'instrucoes', 'testar'] as const;
type Aba = (typeof ABAS)[number];
const ROTULO_ABA: Record<Aba, string> = { entra: 'Quando entra', estilo: 'Estilo e regras', instrucoes: 'Instruções e objeções', testar: 'Testar' };
const CHAVE_ABA = { chave: 'secao' };

@customElement('pc-ajustes-negociador')
export class PcAjustesNegociador extends LitElement {
  @state() protected config: Config | null = null;
  @state() private objecoes: Linha[] = [];
  @state() protected falha: unknown = null;
  @state() private instrucoes = '';
  @state() private salvando = false;
  /** O que a chave de ligar pediu, enquanto o envio está em voo. */
  @state() private ligando: boolean | null = null;
  @state() private numeros: Linha | null = null;
  /** As abas já abertas ficam montadas: trocar de aba não apaga a conversa de teste nem o que foi digitado. */
  private readonly visitadas = new Set<Aba>();
  /** Convites de negociador da conta e quem aceitou (D7); `indisponivel` diz por que não carregou. */
  @state() protected equipe: { convites: Linha[]; negociadores: Linha[]; indisponivel: string | null } | null = null;
  /** O convite foi recusado pela política "contas multi-usuário" desligada (D-108): o botão sai. */
  @state() protected semMultiUsuario = false;
  /**
   * A conta em que a tela nasceu (a troca de conta a recria). Toda continuação passa por `vida.esperar`:
   * trocada a conta com o diálogo aberto (preenchido com dado de A) ou o envio em voo, nada sai com o
   * `X-Conta` da nova (o PUT de objeção e o de config são por categoria/campo: sobrescreveriam B), nem há
   * estado, aviso ou alerta.
   */
  protected readonly vida = gesto();

  connectedCallback() {
    super.connectedCallback();
    void this.carregar();
  }

  /** Um gesto com diálogo ou cadeia de awaits: conta trocada no meio termina em silêncio. */
  protected async semAvisoDeOutraConta(fn: () => Promise<unknown>) {
    try {
      if (this.vida.vivo()) await fn();
    } catch (e) {
      if (!this.vida.encerrado(e)) throw e;
    }
  }

  protected async carregar() {
    this.falha = null;
    try {
      const [config, objecoes] = await this.vida.esperar(Promise.all([chamarApi('/negociador/config'), chamarApi('/negociador/objecoes')]));
      this.config = config;
      this.instrucoes = config.instrucoes_corretor ?? '';
      this.objecoes = objecoes.dados ?? [];
    } catch (e) {
      if (this.vida.encerrado(e)) return;
      this.falha = e;
    }
    void this.carregarApoio();
  }

  /** O que completa a seção sem segurá-la: aqui, os números do mês; em Equipe, as pessoas. */
  protected async carregarApoio() {
    try {
      this.numeros = await this.vida.esperar(chamarApi('/negociador/numeros'));
    } catch (e) {
      if (!this.vida.encerrado(e)) this.numeros = null;
    }
  }

  /** Convites e negociadores: falhar aqui não derruba a seção (a política multi-usuário pode estar desligada). */
  protected async carregarEquipe() {
    try {
      const [c, n] = await this.vida.esperar(Promise.all([chamarApi('/negociador/convites'), chamarApi('/negociador/negociadores')]));
      this.equipe = { convites: c?.convites ?? [], negociadores: n?.dados ?? [], indisponivel: null };
    } catch (e) {
      if (this.vida.encerrado(e)) return;
      this.equipe = { convites: [], negociadores: [], indisponivel: mensagemDeErro(e) };
    }
  }

  /** Convidar negociador: só o e-mail (D-94, sem CRECI). Os erros da plataforma chegam traduzidos pela rota. */
  protected convidar() {
    return this.semAvisoDeOutraConta(async () => {
      // Recusado (#187): o formulário reabre com o e-mail e a frase do erro. Sem contas multi-usuário na
      // instância, convidar não tem como dar certo: a tela mostra o aviso fixo e o formulário não volta.
      let bloqueado: unknown = null;
      const r = await formularioQueSalva({
        titulo: 'Convidar negociador',
        mensagem: MENSAGEM_CONVITE,
        campos: [{ nome: 'email', tipo: 'texto', rotulo: 'E-mail', obrigatorio: true, placeholder: 'nome@exemplo.com' }],
        rotuloConfirmar: 'Convidar',
        gesto: this.vida,
        aviso: null,
        salvar: async (v) => {
          try {
            return await enviar('POST', '/negociador/convites', { email: String(v.email ?? '') });
          } catch (e) {
            if (ehContaTrocada(e) || (e as { codigo?: string })?.codigo !== 'CONVITE_MULTI_USUARIO_BLOQUEADO') throw e;
            bloqueado = e;
            return null;
          }
        },
      });
      if (!this.vida.vivo()) return;
      if (bloqueado) {
        this.semMultiUsuario = true;
        await this.vida.esperar(urbiVerso.alertar({ titulo: 'Não foi possível convidar', mensagem: mensagemDeErro(bloqueado), tipo: 'erro' }));
      } else if (r?.aviso) await this.vida.esperar(urbiVerso.alertar({ titulo: 'Convite criado', mensagem: r.aviso, tipo: 'alerta' }));
      else if (r) urbiVerso.notificar('Convite enviado.', 'sucesso');
      else return;
      await this.carregarEquipe();
    });
  }

  protected revogar(c: Linha) {
    return this.semAvisoDeOutraConta(async () => {
      const ok = await this.vida.esperar(urbiVerso.confirmar({ titulo: 'Revogar convite', mensagem: `O convite para ${c.email} deixa de valer.`, rotuloConfirmar: 'Revogar' }));
      if (!ok) return;
      try {
        await this.vida.esperar(enviar('POST', `/negociador/convites/${c.id}/revogar`));
        urbiVerso.notificar('Convite revogado.', 'sucesso');
      } catch (e) {
        if (this.vida.encerrado(e)) throw e;
        await this.vida.esperar(urbiVerso.alertar({ titulo: 'Não foi possível revogar', mensagem: mensagemDeErro(e), tipo: 'erro' }));
      }
      await this.carregarEquipe();
    });
  }

  /** Bloco do negociador humano dentro de "Quem negocia" (D7). */
  protected pessoas() {
    const eq = this.equipe;
    const ROTULO: Record<string, string> = { emitido: 'pendente', resgatado: 'aceito', expirado: 'expirado', invalidado: 'invalidado', revogado: 'revogado' };
    return html`<urbi-linha justificar="entre" quebrar>
        <urbi-prosa>Negociador humano</urbi-prosa>
        ${eq?.indisponivel || this.semMultiUsuario ? nothing : html`<urbi-botao variante="secundario" icone="fa-solid fa-user-plus" @click=${() => void this.convidar()}>Convidar negociador</urbi-botao>`}
      </urbi-linha>
      ${this.semMultiUsuario
        ? html`<urbi-prosa papel="dica">Esta instalação não permite mais de uma pessoa por conta (política "contas multi-usuário" desligada): o negociador humano não está disponível. Fale com a equipe da plataforma se precisar de um negociador humano.</urbi-prosa>`
        : eq?.indisponivel ? nothing : html`<urbi-prosa papel="dica">${POLITICA_CONVITE} ${LIMITE_EVENTOS}</urbi-prosa>`}
      ${!eq
        ? html`<urbi-loading></urbi-loading>`
        : eq.indisponivel
          ? html`<urbi-prosa papel="dica">${eq.indisponivel}</urbi-prosa>`
          : html`${eq.negociadores.length
                ? eq.negociadores.map(
                    (n) => html`<urbi-linha justificar="entre" quebrar>
                      <urbi-prosa>${n.email}</urbi-prosa>
                      ${n.tem_papel ? html`<urbi-badge cor="sucesso">pronto</urbi-badge>` : html`<urbi-badge cor="alerta">falta o papel</urbi-badge>`}
                    </urbi-linha>`,
                  )
                : nothing}
              ${eq.convites
                .filter((c) => c.status !== 'resgatado')
                .map(
                  (c) => html`<urbi-linha justificar="entre" quebrar>
                    <urbi-prosa papel="secundario">${c.email}</urbi-prosa>
                    <urbi-linha>
                      <urbi-badge>${ROTULO[c.status] ?? c.status}</urbi-badge>
                      ${c.status === 'emitido'
                        ? html`<urbi-botao variante="texto" ariaLabel=${`Revogar o convite de ${c.email}`} @click=${() => void this.revogar(c)}>Revogar</urbi-botao>`
                        : nothing}
                    </urbi-linha>
                  </urbi-linha>`,
                )}
              ${eq.negociadores.some((n) => !n.tem_papel)
                ? html`<urbi-prosa papel="dica">Depois do aceite, peça ao administrador do app para atribuir o papel negociador em Configurações › Usuários. Aí você atribui negociações à pessoa, na própria negociação.</urbi-prosa>`
                : nothing}`}`;
  }

  /**
   * A pessoa gravada como padrão: `pronta` e `sem_papel` só com a lista lida; lendo, ou sem conseguir ler,
   * `nao_sei`. Sem ela a negociação nova começa com a IA (backend/negociador-padrao.ts).
   */
  protected pessoaGravada(c: Config): 'nenhuma' | 'pronta' | 'sem_papel' | 'nao_sei' {
    if (c.conduz_padrao !== 'humano' || !c.negociador_padrao_id) return 'nenhuma';
    if (!this.equipe || this.equipe.indisponivel) return 'nao_sei';
    return this.equipe.negociadores.some((n) => n.tem_papel && n.usuario_id === c.negociador_padrao_id) ? 'pronta' : 'sem_papel';
  }

  /**
   * Quem conduz as negociações novas (F3): o Negociador IA (padrão, D-94) ou uma pessoa que aceitou o
   * convite e já tem o papel negociador. A negociação nova já nasce atribuída a ela, que recebe o aviso.
   */
  protected quemConduz(c: Config) {
    const prontos = (this.equipe?.negociadores ?? []).filter((n) => n.tem_papel);
    const gravada = this.pessoaGravada(c);
    const atual = gravada === 'nenhuma' ? 'ia' : `pessoa:${c.negociador_padrao_id}`;
    const opcoes = [
      { valor: 'ia', rotulo: 'Negociador IA (padrão)' },
      ...prontos.map((n) => ({ valor: `pessoa:${n.usuario_id}`, rotulo: n.email })),
      // A pessoa gravada fora das prontas continua visível; o aviso, só com a lista lida.
      ...(atual !== 'ia' && !prontos.some((n) => `pessoa:${n.usuario_id}` === atual)
        ? [{ valor: atual, rotulo: gravada === 'sem_papel' ? 'Pessoa escolhida (sem o papel negociador agora)' : 'Pessoa escolhida' }]
        : []),
    ];
    const dicas = {
      nenhuma: 'Toda negociação nova começa conduzida pelo Negociador IA; em cada uma, você assume quando quiser.',
      pronta: 'Toda negociação nova já nasce atribuída a esta pessoa, que recebe um aviso. Ela conduz dentro do mandato, com as mesmas garantias do Negociador IA; o aceite final continua só seu.',
      sem_papel: 'A pessoa escolhida está sem o papel negociador ou sem acesso ao app: por ora, as negociações novas começam com o Negociador IA.',
      nao_sei: 'A pessoa escolhida recebe as negociações novas se tiver o papel negociador e acesso ao app; sem isso, elas começam com o Negociador IA.',
    };
    return html`<urbi-select label="Conduz as negociações novas" valor=${atual} .opcoes=${opcoes} ?desabilitado=${this.salvando || !c.ligado}
        @urbi:select-change=${(e: CustomEvent) => {
          const v = String(e.detail.valor ?? 'ia');
          const uid = Number(v.replace('pessoa:', ''));
          void this.gravar(v.startsWith('pessoa:') && uid ? { negociador_padrao_id: uid, conduz_padrao: 'humano' } : { conduz_padrao: 'ia', negociador_padrao_id: null }, 'Salvo.', { el: e.currentTarget, prop: 'valor', anterior: atual });
        }}></urbi-select>
      <urbi-prosa papel="dica">${!c.ligado
        ? 'Desligado: nada entra sozinho e as negociações novas começam conduzidas por você.'
        : dicas[gravada]}</urbi-prosa>`;
  }

  /**
   * Grava uma mudança da config e redesenha com a resposta (que é a config inteira). As instruções só
   * voltam do servidor quando foram elas a mudança: o que está digitado e não salvo sobrevive a um
   * estilo, gatilho ou liga/desliga. Se falha, o controle (`alvo`) volta ao valor gravado.
   */
  protected async gravar(mudanca: Partial<Config>, aviso = 'Salvo.', alvo?: { el: any; prop: 'marcado' | 'checked'; anterior: boolean } | { el: any; prop: 'valor'; anterior: string }) {
    if (!this.vida.vivo()) return;
    this.salvando = true;
    try {
      this.config = await this.vida.esperar(enviar('PUT', '/negociador/config', mudanca));
      if ('instrucoes_corretor' in mudanca) this.instrucoes = this.config!.instrucoes_corretor ?? '';
      urbiVerso.notificar(aviso, 'sucesso');
      window.dispatchEvent(new CustomEvent('pc-ajustes-mudou'));
    } catch (e) {
      if (this.vida.encerrado(e)) return;
      await urbiVerso.alertar({ titulo: 'Não foi possível salvar', mensagem: mensagemDeErro(e), tipo: 'erro' });
      if (!this.vida.vivo()) return;
      // O Lit só reaplica o que ele mesmo mudou: o clique mexeu no elemento por dentro, então o valor
      // gravado volta direto nele, depois do render.
      this.config = { ...this.config! };
      await this.updateComplete;
      if (alvo) {
        alvo.el[alvo.prop] = alvo.anterior;
        if (alvo.prop !== 'valor') alvo.el.toggleAttribute(alvo.prop, alvo.anterior);
      }
    } finally {
      this.salvando = false;
    }
  }

  private salvarInstrucoes() {
    if (this.instrucoes.trim().length > LIMITE_INSTRUCOES) {
      void urbiVerso.alertar({ titulo: 'Instruções longas demais', mensagem: `Use até ${LIMITE_INSTRUCOES.toLocaleString('pt-BR')} caracteres.`, tipo: 'alerta' });
      return;
    }
    void this.gravar({ instrucoes_corretor: this.instrucoes.trim() || null }, 'Instruções salvas.');
  }

  private editarObjecao(o: Linha) {
    return this.semAvisoDeOutraConta(async () => {
      const atual = o.minha ?? o.padrao;
      // Recusado (#187): o formulário reabre com os três textos e a frase do erro.
      const item = await formularioQueSalva({
        titulo: `Minha resposta · ${o.titulo}`,
        mensagem: `Quando o cliente diz "${o.fala_cliente}"`,
        campos: [
          { nome: 'pergunta_exploracao', tipo: 'texto_longo', rotulo: 'Pergunta para explorar', obrigatorio: true, valor: atual.pergunta_exploracao ?? '' },
          { nome: 'resposta_base', tipo: 'texto_longo', rotulo: 'Resposta', obrigatorio: true, valor: atual.resposta_base ?? '' },
          { nome: 'proximo_passo', tipo: 'texto_longo', rotulo: 'Próximo passo', obrigatorio: true, valor: atual.proximo_passo ?? '' },
        ],
        rotuloConfirmar: 'Salvar a minha resposta',
        gesto: this.vida,
        aviso: 'Sua resposta foi salva.',
        salvar: (v) => enviar('PUT', '/negociador/objecoes', { categoria: o.categoria, ...v }),
      });
      if (item && this.vida.vivo()) this.objecoes = this.objecoes.map((x) => (x.categoria === item.categoria ? item : x));
    });
  }

  private async objecao(corpo: Record<string, unknown>, aviso: string) {
    if (!this.vida.vivo()) return;
    try {
      const item = await this.vida.esperar(enviar('PUT', '/negociador/objecoes', corpo));
      this.objecoes = this.objecoes.map((x) => (x.categoria === item.categoria ? item : x));
      urbiVerso.notificar(aviso, 'sucesso');
    } catch (e) {
      if (this.vida.encerrado(e)) return;
      await urbiVerso.alertar({ titulo: 'Não foi possível salvar', mensagem: mensagemDeErro(e), tipo: 'erro' });
    }
  }

  private async ligar(ligado: boolean) {
    if (this.salvando) return this.requestUpdate();
    this.ligando = ligado;
    try {
      await this.gravar({ ligado }, ligado ? 'Negociador ligado.' : 'Negociador desligado.');
    } finally {
      this.ligando = null;
    }
  }

  private situacao(c: Config) {
    const ligado = this.ligando ?? c.ligado;
    return html`<urbi-card>
      ${linhaComFim(avatarDoAgente('negociador'), c.ligado ? 'Ligado' : 'Desligado',
        c.ligado ? apresentacao('negociador').subtitulo : 'Nada entra sozinho, e as negociações novas começam conduzidas por você.',
        html`<urbi-toggle .checked=${live(ligado)} ?disabled=${this.salvando} .ariaLabel=${'Ligar o Negociador'}
          @urbi-toggle:change=${(e: CustomEvent<boolean>) => void this.ligar(e.detail)}></urbi-toggle>`)}
    </urbi-card>`;
  }

  private quandoEntra(c: Config) {
    const n = this.numeros;
    const conduz = !c.ligado
      ? 'As negociações novas começam conduzidas por você.'
      : this.pessoaGravada(c) === 'nenhuma'
        ? 'As negociações novas começam com o Negociador IA.'
        // Esta aba não lê a lista de pessoas: a frase vale com ou sem o papel.
        : 'As negociações novas começam com a pessoa escolhida em Equipe, se ela puder receber; se não, com o Negociador IA.';
    return html`<urbi-card titulo="Quando ele entra" icone="fa-solid fa-bolt">
        <urbi-stack>
          ${GATILHOS_EM_USO.map(
            (g) => html`<urbi-checkbox label=${ROTULO_GATILHO[g]} ?marcado=${c.gatilhos[g] !== false} ?desabilitado=${this.salvando}
              @urbi:checkbox-change=${(e: CustomEvent) =>
                void this.gravar({ gatilhos: { [g]: !!e.detail.marcado } }, 'Salvo.', { el: e.target, prop: 'marcado', anterior: c.gatilhos[g] !== false })}></urbi-checkbox>`,
          )}
          <urbi-prosa papel="dica">Ele só negocia onde você deu um mandato. Sem mandato, a conversa de preço vem para você.</urbi-prosa>
          <urbi-linha justificar="entre" alinhar="centro" quebrar>
            <urbi-prosa papel="secundario">${conduz}</urbi-prosa>
            <urbi-botao variante="texto" pequeno icone="fa-solid fa-arrow-right" href=${urbiVerso.href('/ajustes?aba=equipe')}>Mudar em Equipe</urbi-botao>
          </urbi-linha>
        </urbi-stack>
      </urbi-card>
      <pc-agente-controles></pc-agente-controles>
      <urbi-card titulo="Este mês" icone="fa-solid fa-chart-column">
        <urbi-stack>
          <urbi-grid min="150px" sem-expandir>
            <urbi-kpi rotulo="Rodadas" formato="texto" .valor=${n?.rodadas == null ? '—' : String(n.rodadas)}></urbi-kpi>
            <urbi-kpi rotulo="Aprovadas sem edição" formato="texto" .valor=${n?.decididas ? `${n.aprovadas_sem_edicao} de ${n.decididas}` : '—'}></urbi-kpi>
          </urbi-grid>
          <urbi-prosa papel="dica">Custo estimado por rodada: ${CUSTO_POR_RODADA.toLowerCase()}.</urbi-prosa>
        </urbi-stack>
      </urbi-card>`;
  }

  private estiloERegras(c: Config) {
    const estilos = ESTILOS.map((e) => ({ id: e, rotulo: ESTILO_NEGOCIADOR[e].rotulo, explicacao: ESTILO_NEGOCIADOR[e].jeito, exemplo: ESTILO_NEGOCIADOR[e].exemplo }));
    return html`<urbi-card titulo="Estilo" icone="fa-solid fa-comments">
        <urbi-grid min="260px">
          ${escolhaUnica(estilos, c.estilo as (typeof ESTILOS)[number], (e) => void this.gravar({ estilo: e }, `Estilo ${ESTILO_NEGOCIADOR[e].rotulo.toLowerCase()}.`), { desabilitado: this.salvando, nome: 'Estilo' })}
        </urbi-grid>
      </urbi-card>
      <urbi-card titulo="Regras fixas" icone="fa-solid fa-lock">
        <urbi-stack>
          <urbi-prosa papel="dica">Valem sempre, em qualquer estilo e acima das suas instruções. Não dá para desligar.</urbi-prosa>
          <urbi-lista separador .itens=${[...REGRAS_FIXAS]} .render_item=${(r: string) => html`<urbi-prosa>${r}</urbi-prosa>`}></urbi-lista>
        </urbi-stack>
      </urbi-card>`;
  }

  private linhaObjecao(o: Linha) {
    return linhaComFim(nothing, o.titulo, `“${o.fala_cliente}”`, html`<urbi-badge cor=${o.usando === 'corretor' ? 'info' : 'padrao'}>${o.usando === 'corretor' ? 'Minha resposta' : 'Padrão'}</urbi-badge>
      <urbi-dropdown flutuante>
        <urbi-botao slot="trigger" variante="fantasma" pequeno icone="fa-solid fa-ellipsis-vertical" ariaLabel=${`Ações da objeção ${o.titulo}`}></urbi-botao>
        <urbi-stack slot="menu">
          <urbi-dropdown-item icone="fa-solid fa-pen" @urbi:dropdown-select=${(ev: Event) => (fecharMenu(ev), void this.editarObjecao(o))}>Editar a resposta</urbi-dropdown-item>
          ${o.minha
            ? html`<urbi-dropdown-item icone="fa-solid fa-rotate-left" @urbi:dropdown-select=${(ev: Event) => (fecharMenu(ev), void this.objecao({ categoria: o.categoria, usar_padrao: true }, 'Voltou ao padrão.'))}>Voltar ao padrão</urbi-dropdown-item>`
            : nothing}
        </urbi-stack>
      </urbi-dropdown>`);
  }

  private instrucoesEObjecoes(c: Config) {
    const minhas = this.objecoes.filter((o) => o.usando === 'corretor').length;
    return html`<urbi-card titulo="Suas instruções" icone="fa-regular fa-pen-to-square">
        <urbi-stack>
          <urbi-textarea label="Como o Negociador deve conduzir" rows=${celular() ? '8' : '5'} valor=${this.instrucoes} placeholder="Em branco, vale o modelo do app."
            erro=${this.instrucoes.trim().length > LIMITE_INSTRUCOES ? `Até ${LIMITE_INSTRUCOES.toLocaleString('pt-BR')} caracteres.` : ''}
            @urbi:input-change=${(e: CustomEvent) => (this.instrucoes = String(e.detail.valor ?? ''))}></urbi-textarea>
          <urbi-linha justificar="entre" alinhar="centro" quebrar>
            <urbi-prosa papel="dica">${contadorInstrucoes(this.instrucoes, LIMITE_INSTRUCOES)}${c.instrucoes_corretor ? '' : ' · em branco, vale o modelo'} · As regras fixas valem acima do que você escrever.</urbi-prosa>
            <urbi-linha alinhar="centro">
              ${this.instrucoes.trim() ? nothing : html`<urbi-botao variante="texto" @click=${() => (this.instrucoes = PROMPT_PARTE_2_PADRAO)}>Começar do modelo</urbi-botao>`}
              <urbi-botao ?carregando=${this.salvando} @click=${() => this.salvarInstrucoes()}>Salvar instruções</urbi-botao>
            </urbi-linha>
          </urbi-linha>
        </urbi-stack>
      </urbi-card>
      <urbi-card titulo=${`Objeções · ${minhas} com a sua resposta`} icone="fa-regular fa-comment-dots">
        <urbi-lista separador .itens=${this.objecoes} .render_item=${(o: Linha) => this.linhaObjecao(o)}></urbi-lista>
      </urbi-card>`;
  }

  private conteudo(aba: Aba, c: Config) {
    switch (aba) {
      case 'entra':
        return this.quandoEntra(c);
      case 'estilo':
        return this.estiloERegras(c);
      case 'instrucoes':
        return this.instrucoesEObjecoes(c);
      case 'testar':
        return html`<pc-negociador-teste></pc-negociador-teste>`;
    }
  }

  render() {
    if (this.falha) return estadoDaFalha(this.falha, () => void this.carregar());
    const c = this.config;
    if (!c) return estadoTela('carregando');
    const ativa = abaDaUrl([...ABAS], CHAVE_ABA) as Aba;
    this.visitadas.add(ativa);
    return html`<urbi-stack>
      ${this.situacao(c)}
      <urbi-abas .abas=${ABAS.map((id) => ({ id, label: ROTULO_ABA[id] }))} ativa=${ativa}
        @urbi:aba-selecionar=${(e: CustomEvent) => (abaNaUrl(String(e.detail.id), CHAVE_ABA), this.requestUpdate())}>
        ${repeat(ABAS.filter((a) => this.visitadas.has(a)), (a) => a, (a) => html`<pc-aba-ajustes slot=${a}>${this.conteudo(a, c)}</pc-aba-ajustes>`)}
      </urbi-abas>
    </urbi-stack>`;
  }
}

/**
 * A aba Testar: o motor sobre uma negociação fictícia, sem gravar nada, como uma conversa simulada. O corretor
 * escreve como comprador e a resposta do Negociador volta na lista, com o selo "não revelou o recuo" quando a
 * garantia de sigilo passou. Os valores do teste ficam à vista, no cartão de baixo.
 */
interface FalaTeste {
  quem: 'comprador' | 'negociador';
  texto: string;
  detalhe?: Linha;
}

@customElement('pc-negociador-teste')
export class PcNegociadorTeste extends LitElement {
  @state() private ia: boolean | null = null;
  @state() private valores = { pedido: '1.450.000', alvo: '1.400.000', recuo: '1.360.000', oferta: '1.320.000', teto: '1.400.000' };
  @state() private rascunho = PERGUNTA_TESTE;
  @state() private conversa: FalaTeste[] = [];
  @state() private testando = false;
  /** A conta em que o painel nasceu: resposta (ou falha) que volta depois da troca não entra na tela. */
  private readonly vida = gesto();

  connectedCallback() {
    super.connectedCallback();
    void this.vida.esperar(chamarApi('/negociador/ia')).then(
      (r) => (this.ia = !!r?.disponivel),
      (e) => void (this.vida.encerrado(e) || (this.ia = false)),
    );
  }

  private async testar() {
    const v = this.valores;
    const fala = this.rascunho.trim();
    if (!fala) return;
    const [pedido, alvo, recuo, oferta, teto] = [v.pedido, v.alvo, v.recuo, v.oferta, v.teto].map((x) => reaisParaCentavos(x));
    // O teto pode ficar em branco (desconhecido: sem ZOPA na resposta); escrito, tem que ser válido.
    if (!pedido || !alvo || !recuo || !oferta || Number.isNaN(teto)) {
      await urbiVerso.alertar({ titulo: 'Valores inválidos', mensagem: 'Em "Valores do teste", escreva os valores em reais, por exemplo 1.360.000.', tipo: 'alerta' });
      return;
    }
    if (!this.vida.vivo()) return;
    this.testando = true;
    const bolha: FalaTeste = { quem: 'comprador', texto: fala };
    this.conversa = [...this.conversa, bolha];
    this.rascunho = '';
    try {
      const r = await this.vida.esperar(enviar('POST', '/negociador/teste', {
        mandato: { preco_pedido_c: pedido, alvo_c: alvo, recuo_c: recuo, autonomia: 'pergunta_antes' },
        propostas: [{ direcao: 'comprador', valor_c: oferta }],
        mensagem_cliente: fala,
        teto_estimado_c: teto ?? null,
      }));
      this.conversa = [...this.conversa, { quem: 'negociador', texto: r.resposta?.mensagem || 'O Negociador não escreveu mensagem nesta rodada.', detalhe: r }];
    } catch (e) {
      if (this.vida.encerrado(e)) return;
      // A fala volta ao campo (sem pisar no que o corretor já tenha digitado) e a bolha pendente sai.
      this.conversa = this.conversa.filter((f) => f !== bolha);
      if (!this.rascunho.trim()) this.rascunho = fala;
      await urbiVerso.alertar({ titulo: 'Não foi possível testar', mensagem: mensagemDeErro(e), tipo: 'erro' });
    } finally {
      this.testando = false;
    }
  }

  private campo(rotulo: string, chave: keyof PcNegociadorTeste['valores']) {
    return html`<urbi-input label=${rotulo} valor=${this.valores[chave]} @urbi:input-change=${(e: CustomEvent) => (this.valores = { ...this.valores, [chave]: String(e.detail.valor ?? '') })}></urbi-input>`;
  }

  /** O que veio junto da resposta: a contraproposta, as garantias, a passagem a você e a ZOPA. */
  private detalhe(r: Linha) {
    const cp = r.resposta?.contraproposta;
    const z = r.zopa;
    return html`<urbi-stack>
      ${cp?.valor_c ? html`<urbi-prosa papel="secundario">Contraproposta: ${reais(cp.valor_c)}${cp.concessao ? ` · ${cp.concessao}` : ''}</urbi-prosa>` : nothing}
      ${(r.validacoes ?? []).filter((x: Linha) => !x.ok).map(
        (x: Linha) => html`<urbi-linha>
          <urbi-icone classe="fa-solid fa-xmark"></urbi-icone>
          <urbi-prosa papel="alerta">${x.descricao}</urbi-prosa>
        </urbi-linha>`,
      )}
      ${r.passagem ? html`<urbi-prosa papel="alerta">Passaria a você${(r.motivos_passagem ?? []).length ? `: ${r.motivos_passagem.map((m: Linha) => m.descricao).join('; ')}` : '.'}</urbi-prosa>` : nothing}
      ${z?.existe === true ? html`<urbi-prosa papel="dica">ZOPA deste teste: de ${reais(z.de_c)} a ${reais(z.ate_c)}.</urbi-prosa>` : z?.existe === false ? html`<urbi-prosa papel="dica">Sem ZOPA neste teste: o teto do comprador fica abaixo do recuo.</urbi-prosa>` : nothing}
    </urbi-stack>`;
  }

  private fala(f: FalaTeste) {
    if (f.quem === 'comprador') return linhaComFim(html`<urbi-avatar nome="Comprador" icone="fa-solid fa-user" tamanho="32"></urbi-avatar>`, f.texto, 'Você, no papel do comprador', nothing);
    const sigilo = (f.detalhe?.validacoes ?? []).find((x: Linha) => x.garantia === 'sigilo');
    return html`<urbi-stack>
      ${linhaComFim(avatarDoAgente('negociador', '32'), f.texto, 'Negociador · teste', sigilo?.ok ? html`<urbi-badge cor="sucesso">${SELO_SIGILO}</urbi-badge>` : nothing)}
      ${f.detalhe ? this.detalhe(f.detalhe) : nothing}
    </urbi-stack>`;
  }

  render() {
    return html`<urbi-stack>
      <urbi-card titulo="Conversa de teste" icone="fa-solid fa-flask">
        <urbi-stack>
          <urbi-prosa papel="dica">Faça o papel do comprador. Nada é gravado nem enviado.</urbi-prosa>
          ${this.ia === false
            ? estadoTela('ia_indisponivel', { mensagem: 'IA indisponível agora: o teste volta quando ela voltar. O resto dos ajustes funciona normalmente.' })
            : html`${this.conversa.length ? html`<urbi-lista separador .itens=${this.conversa} .render_item=${(f: FalaTeste) => this.fala(f)}></urbi-lista>` : nothing}
                ${this.testando ? html`<urbi-prosa papel="dica">O Negociador está respondendo…</urbi-prosa>` : nothing}
                <urbi-textarea label="Escreva como comprador" rows="2" valor=${this.rascunho} @urbi:input-change=${(e: CustomEvent) => (this.rascunho = String(e.detail.valor ?? ''))}></urbi-textarea>
                <urbi-linha justificar="fim">
                  ${this.conversa.length ? html`<urbi-botao variante="texto" ?desabilitado=${this.testando} @click=${() => ((this.conversa = []), (this.rascunho = PERGUNTA_TESTE))}>Recomeçar</urbi-botao>` : nothing}
                  <urbi-botao icone="fa-solid fa-paper-plane" ?carregando=${this.testando} ?desabilitado=${this.ia === null || !this.rascunho.trim()} @click=${() => void this.testar()}>Enviar</urbi-botao>
                </urbi-linha>`}
        </urbi-stack>
      </urbi-card>
      <urbi-card titulo="Valores do teste" icone="fa-solid fa-scale-balanced">
        <urbi-stack>
          <urbi-grid min="180px" sem-expandir>
            ${this.campo('Pedido (R$)', 'pedido')}${this.campo('Alvo (R$)', 'alvo')}${this.campo('Mínimo do proprietário (R$)', 'recuo')}${this.campo('Oferta do comprador (R$)', 'oferta')}${this.campo('Teto do comprador (R$)', 'teto')}
          </urbi-grid>
          <urbi-prosa papel="dica">Só você vê. São números de teste, não os de um negócio de verdade.</urbi-prosa>
        </urbi-stack>
      </urbi-card>
    </urbi-stack>`;
  }
}

/**
 * Ajustes › Equipe (#389, R4Equipe): "Quem negocia por você". O Negociador IA é o padrão de todo negócio e
 * o aceite final é sempre do corretor; o negociador humano é opcional, convidado por e-mail (sem CRECI) e só
 * existe com a política "contas multi-usuário" ligada (D-108): recusado o convite por ela, o bloco some.
 * Não mostra mínimo, alvo nem BATNA: esses valores só moram no mandato de cada negociação.
 */
@customElement('pc-ajustes-equipe')
export class PcAjustesEquipe extends PcAjustesNegociador {
  protected carregarApoio() {
    return this.carregarEquipe();
  }

  render() {
    if (this.falha && !this.config) return html`<urbi-banner variante="erro">${mensagemDeErro(this.falha)}<urbi-botao slot="acao" variante="secundario" @click=${() => void this.carregar()}>Tentar de novo</urbi-botao></urbi-banner>`;
    if (!this.config) return html`<urbi-loading></urbi-loading>`;
    const c = this.config;
    const humanoPossivel = !this.semMultiUsuario && !!this.equipe && !this.equipe.indisponivel;
    const comPessoa = c.conduz_padrao === 'humano';
    const temPessoa = humanoPossivel && this.equipe!.negociadores.some((p) => p.tem_papel);
    return html`<urbi-stack>
      <urbi-card titulo="Quem negocia por você" icone="fa-solid fa-handshake">
        <urbi-stack>
          <urbi-linha justificar="entre" alinhar="centro" quebrar>
            <urbi-stack expandir>
              <urbi-prosa><strong>Negociador</strong></urbi-prosa>
              <urbi-prosa papel="secundario">${c.ligado ? 'Padrão em todo negócio. ' : ''}O aceite final é sempre seu.</urbi-prosa>
            </urbi-stack>
            <urbi-badge cor=${c.ligado ? 'sucesso' : 'alerta'}>${c.ligado ? 'Ativo' : 'Pausado'}</urbi-badge>
          </urbi-linha>
          ${c.ligado && this.pessoaGravada(c) === 'pronta' ? html`<urbi-prosa papel="dica">Hoje as negociações novas vão para uma pessoa da equipe.</urbi-prosa>` : nothing}
          ${temPessoa || comPessoa
            ? this.quemConduz(c)
            : c.ligado ? nothing : html`<urbi-prosa papel="dica">Desligado: nada entra sozinho e as negociações novas começam conduzidas por você.</urbi-prosa>`}
          ${this.semMultiUsuario || this.equipe?.indisponivel ? this.pessoas() : nothing}
          <urbi-linha justificar="fim"><urbi-botao variante="texto" icone="fa-solid fa-arrow-right" href=${urbiVerso.href('/ajustes?aba=negociador')}>Ajustar o Negociador</urbi-botao></urbi-linha>
        </urbi-stack>
      </urbi-card>
      ${humanoPossivel
        ? html`<urbi-card titulo="Negociador humano (opcional)" icone="fa-solid fa-user-plus">
            <urbi-stack>
              <urbi-prosa papel="secundario">Se preferir, convide uma pessoa de confiança para negociar no seu lugar em alguns negócios. Ela vê só as negociações que você atribuir, não muda o mandato, não aceita o acordo final e nunca envia abaixo do mínimo. Não precisa de CRECI.</urbi-prosa>
              ${this.pessoas()}
            </urbi-stack>
          </urbi-card>`
        : nothing}
    </urbi-stack>`;
  }
}
