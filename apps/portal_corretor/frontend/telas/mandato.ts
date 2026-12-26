import { LitElement, html } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import type { CampoFormulario, UrbiVersoAPI } from '@urbiverso/sdk';
import { corpoDoFormularioMandato, errosDoFormularioMandato as errosDoFormulario, type FormularioMandato } from '../../comum/negociacao';
import { chamarApi, ContaTrocada, data, enviar, falhaAmbigua, gesto, mensagemDeErro, seNaoContaTrocada, type Gesto } from '../apoio.js';

declare const urbiVerso: UrbiVersoAPI;

type Linha = Record<string, any>;

/** Um gesto que também exige a tela em que nasceu: fora dela (`naTela` falso), a continuação termina como na troca de conta. */
export function gestoNaTela(g: Gesto, naTela: () => boolean): Gesto {
  return {
    vivo: () => g.vivo() && naTela(),
    async esperar<T>(passo: T | PromiseLike<T>): Promise<T> {
      const r = await g.esperar(passo).catch((e) => {
        throw naTela() ? e : new ContaTrocada();
      });
      if (!naTela()) throw new ContaTrocada();
      return r;
    },
    encerrado: (e) => g.encerrado(e) || !naTela(),
  };
}

/** O que se diz de uma gravação: a frase do que foi feito e o que não foi possível. */
export interface Dizer<T> {
  feito: (r: T) => string;
  falhou: string;
}

/** A resposta se perdeu e a conferência depois dela não provou nada: a gravação pode ter entrado. A frase é a do formulário reaberto. */
export class GravacaoEmDuvida extends Error {}

/** Recusas cujo detalhe fala do mandato: fora da tela dele, só a frase geral. */
const DO_MANDATO = ['MOVIMENTO_BLOQUEADO', 'MANDATO_INVALIDO', 'RECUO_ACIMA_DO_ALVO'];

/**
 * Uma gravação que já saiu para o servidor sempre tem o resultado dito, enquanto a conta for a mesma. Na tela, devolve
 * o resultado (ou a falha) a quem chamou; fora dela (outra negociação, a lista), avisa dizendo de qual cliente é, sem
 * diálogo e sem nada do mandato, e quem chamou termina como na troca de conta. `ContaTrocada` em `fn`: nada saiu.
 */
export async function comResultadoDito<T>(naConta: Gesto, naTela: () => boolean, cliente: string, dizer: Dizer<T>, fn: () => Promise<T>): Promise<T> {
  let r: T;
  try {
    r = await fn();
  } catch (e) {
    if (naConta.encerrado(e)) throw new ContaTrocada();
    if (naTela()) throw e;
    const doMandato = DO_MANDATO.includes(String((e as { codigo?: string })?.codigo));
    const recusa = e instanceof GravacaoEmDuvida || falhaAmbigua(e)
      ? 'A resposta não chegou, e o que você enviou pode ter entrado. Abra a negociação e confira antes de repetir.'
      : `${dizer.falhou}. ${doMandato ? 'As regras do mandato barraram: abra a negociação para ajustar.' : mensagemDeErro(e)}`;
    urbiVerso.notificar(`${cliente}: ${recusa}`, 'erro');
    throw new ContaTrocada();
  }
  if (!naConta.vivo()) throw new ContaTrocada();
  if (naTela()) return r;
  urbiVerso.notificar(`${cliente}: ${dizer.feito(r)}`, 'sucesso');
  throw new ContaTrocada();
}

const reaisDe = (c: number | null | undefined) => (c ? (c / 100).toLocaleString('pt-BR') : '');
const hojeMais = (dias: number) => new Date(Date.now() + dias * 86400e3).toLocaleDateString('sv-SE');

/** O formulário a partir do mandato vigente, ou com os padrões (preço pedido do anúncio, 40%, 4 rodadas, 30 dias). */
export function formularioDe(atual: Linha | null, precoAnuncio_c: number | null): FormularioMandato {
  return {
    pedido: reaisDe(atual?.preco_pedido_c ?? precoAnuncio_c),
    alvo: reaisDe(atual?.alvo_c),
    recuo: reaisDe(atual?.recuo_c),
    batna: atual?.batna_vendedor ?? '',
    concessoes: ((atual?.concessoes ?? []) as Linha[]).map((c) => ({ item: c.item ?? '', limite: c.limite ?? '', contrapartida: c.contrapartida ?? '' })),
    passo_pct: String(Math.round(Number(atual?.passo_max_pct ?? 0.4) * 100)),
    rodadas: String(atual?.rodadas_max ?? 4),
    validade: atual?.validade ?? hojeMais(30),
    // Sem mandato ainda, 48 horas por contraproposta; mandato antigo sem o campo fica sem prazo.
    validade_cp: atual ? (atual.validade_contraproposta_horas ? String(atual.validade_contraproposta_horas) : '') : '48',
    autonomia: atual?.autonomia ?? 'pergunta_antes',
    autorizacao: atual?.autorizacao_proprietario ?? null,
  };
}

/**
 * Autonomia de um mandato NOVO diante do padrão da conta (Ajustes › Agentes › Permissões, #296). Só sobe de
 * "Pergunta antes" para "Faz sozinho", e só quando a conta está em `faz_sozinho`, o mandato é novo, a
 * autorização do proprietário já está registrada (como na rota, `comAutonomiaPadrao`) e o corretor ainda
 * não escolheu a autonomia à mão. Em qualquer outro caso devolve a autonomia como está.
 */
export function autonomiaComPadraoDaConta(
  f: Pick<FormularioMandato, 'autonomia' | 'autorizacao'>,
  ctx: { novo: boolean; padrao: string | null; escolhida: boolean },
): string {
  if (!ctx.novo || ctx.escolhida || ctx.padrao !== 'faz_sozinho') return f.autonomia;
  if (f.autonomia === 'pergunta_antes' && f.autorizacao) return 'faz_sozinho';
  return f.autonomia;
}

// Mandato de negociação (P16), num `urbi-modal` (a gaveta do mockup é lacuna, pedido ao shell 10). Quatro
// blocos: valores, concessões, prazo e autonomia. O formulário confere enquanto se digita, pela mesma
// `validarMandato` da rota (recuo ≤ alvo ≤ pedido, faz sozinho só com a autorização), e a rota confere de
// novo ao salvar. Cada gravação é uma versão nova do mandato. "Quem negocia" troca na hora, pelas rotas
// /assumir e /devolver (um atendente por vez), à parte do salvar.
@customElement('pc-mandato-modal')
export class PcMandatoModal extends LitElement {
  @property({ type: Number }) negociacaoId = 0;
  @property({ type: Number }) imovelId = 0;
  @property({ attribute: false }) atual: Linha | null = null;
  /** Quem conduz agora (`ia`, `corretor` ou `humano`), lido do detalhe da negociação. */
  @property() conduzidaPor = 'ia';
  @property({ attribute: false }) aoFechar: (salvou: boolean) => void = () => {};
  /** Uma gravação terminou com este modal já fora da página: quem abriu relê, sem mexer na janela que a pessoa tenha reaberto. */
  @property({ attribute: false }) aoGravarFora: () => void = () => {};
  /** De quem é a negociação: o nome no aviso do que termina fora da tela. */
  @property() cliente = 'Cliente';
  /** Quem abriu ainda está na tela? Fora dela (outra negociação, a página deixada), o que já saiu só avisa (`comResultadoDito`). */
  @property({ attribute: false }) naTela: () => boolean = () => true;
  @state() private f: FormularioMandato | null = null;
  @state() private salvando = false;
  @state() private conduz = 'ia';
  @state() private trocando = false;
  /** O recuo fica mascarado ("••••") até o corretor tocar em "mostrar"; mandato sem recuo já abre o campo. */
  @state() private recuoAberto = false;
  /** Padrão da conta para `enviar_contraproposta` (só lido em mandato novo) e se o corretor já escolheu a autonomia. */
  private padraoDaConta: string | null = null;
  private autonomiaEscolhida = false;
  /** Documentos do imóvel (mídias tipo documento): a autorização por anexo escolhe um deles. */
  @state() private documentos: Linha[] | null = null;
  /**
   * Negociadores humanos da conta com o papel (D-108): só existem com a política multi-usuário ligada
   * na instância. Lista vazia (ou a rota fora do ar) = a escolha "humano" não aparece.
   */
  @state() private negociadores: { usuario_id: number; nome?: string | null; email?: string | null }[] = [];
  /** Quem conduz, quando é humano: o id da pessoa atribuída. */
  @property({ type: Number }) negociadorId = 0;
  // Trocou quem negocia: fechar sem salvar ainda relê a negociação.
  private conduziu = false;
  /**
   * A conta em que o modal abriu (issue #144). Toda continuação passa por `vida.esperar`: trocada a conta
   * com um diálogo aberto ou um envio em voo, o gesto termina em silêncio (sem envio, estado nem aviso).
   */
  private naConta = gesto();
  private vida = this.naConta;

  /** Há um gesto com diálogo em andamento. */
  private emGesto = false;

  /** Um gesto com diálogo: um por vez; conta trocada antes ou no meio termina em silêncio, e a falha inesperada avisa. */
  private async semAvisoDeOutraConta(fn: () => Promise<unknown>) {
    if (this.emGesto || !this.vida.vivo()) return;
    this.emGesto = true;
    try {
      await fn();
    } catch (e) {
      if (!this.vida.encerrado(e)) urbiVerso.notificar(mensagemDeErro(e), 'erro');
    } finally {
      this.emGesto = false;
    }
  }

  connectedCallback() {
    super.connectedCallback();
    this.naConta = gesto();
    this.vida = gestoNaTela(this.naConta, () => this.naTela());
    this.conduz = this.condutor();
    this.f = formularioDe(this.atual, null);
    this.recuoAberto = !this.f.recuo;
    // Conta trocada com a leitura em voo: o guarda do envio rejeita com `ContaTrocada`, e nada é gravado.
    void chamarApi(`/imoveis/${this.imovelId}`).then(
      (r) => {
        this.documentos = ((r?.midias ?? []) as Linha[]).filter((m) => m.tipo === 'documento');
        // Sem mandato: o preço pedido vem do anúncio.
        if (!this.atual && this.f && !this.f.pedido) this.f = { ...this.f, pedido: reaisDe(r?.imovel?.preco_c) };
      },
      seNaoContaTrocada(() => void (this.documentos = [])),
    );
    // Mandato novo: a autonomia passa ao padrão da conta (Ajustes › Agentes › Permissões, #296) quando a
    // autorização do proprietário estiver registrada (a rota faz o mesmo); sem ela, fica "pergunta antes". Sem
    // a leitura (negociador humano, rota fora do ar), nada muda.
    if (!this.atual) {
      void chamarApi('/agentes').then(
        (r) => {
          const neg = ((r?.agentes ?? []) as Linha[]).find((a) => a.modelo === 'negociador');
          const padrao = ((neg?.permissoes ?? []) as Linha[]).find((p) => p.acao === 'enviar_contraproposta')?.valor;
          this.padraoDaConta = typeof padrao === 'string' ? padrao : null;
          if (this.f) this.mudar({});
        },
        () => undefined,
      );
    }
    void chamarApi('/negociador/negociadores').then(
      (r) => void (this.negociadores = ((r?.dados ?? []) as Linha[]).filter((n) => n.tem_papel) as typeof this.negociadores),
      () => undefined, // sem a política (ou sem o shell), só IA e você
    );
  }

  /** Gravação de um modal anterior que termina: o seletor acompanha quem negocia e o mandato de versão nova refaz os campos. */
  willUpdate(mudou: Map<string, unknown>) {
    if (this.hasUpdated && (mudou.has('conduzidaPor') || (mudou.has('negociadorId') && this.conduzidaPor === 'humano')) && !this.trocando) this.conduz = this.condutor();
    if (this.hasUpdated && mudou.has('atual') && (mudou.get('atual') as Linha | null)?.versao !== this.atual?.versao && !this.salvando) {
      this.f = formularioDe(this.atual, null);
      this.recuoAberto = !this.f.recuo;
      urbiVerso.notificar('O mandato mudou: os campos mostram os valores novos. Confira antes de salvar.', 'info');
    }
  }

  private condutor() {
    return this.conduzidaPor === 'humano' && this.negociadorId ? `humano:${this.negociadorId}` : this.conduzidaPor;
  }

  /**
   * Grava com o resultado sempre dito. Fora da tela, ou com este modal desmontado (a pessoa saiu e voltou, ou cancelou
   * com o envio em voo), quem abriu relê o que mudou.
   */
  private gravar(feito: string, falhou: string, pedido: () => Promise<unknown>) {
    return comResultadoDito(this.naConta, () => this.naTela(), this.cliente, { feito: () => feito, falhou }, async () => {
      try {
        return await this.naConta.esperar(pedido());
      } finally {
        if (!this.naTela() || !this.isConnected) this.aoGravarFora();
      }
    });
  }

  /** Negociador humano (D-108): atribui a negociação à pessoa (`POST /negociador/atribuicoes`). */
  private async atribuirHumano(usuarioId: number) {
    if (this.trocando || !this.vida.vivo()) return;
    const antes = this.conduz;
    this.conduz = `humano:${usuarioId}`;
    this.trocando = true;
    try {
      const feito = 'A pessoa passou a negociar. Ela recebeu o aviso.';
      await this.gravar(feito, 'Não foi possível passar a negociação', () => enviar('POST', '/negociador/atribuicoes', { negociacao_id: this.negociacaoId, usuario_id: usuarioId }));
      this.negociadorId = usuarioId;
      this.conduziu = true;
      urbiVerso.notificar(feito, 'sucesso');
    } catch (e) {
      if (this.vida.encerrado(e)) return;
      this.conduz = antes;
      await urbiVerso.alertar({ titulo: 'Não foi possível passar a negociação', mensagem: mensagemDeErro(e), tipo: 'erro' });
    } finally {
      this.trocando = false;
    }
  }

  private fechar(salvou: boolean) {
    this.aoFechar(salvou || this.conduziu);
  }

  /** Negociador IA ou você: /devolver ou /assumir. Devolver exige o Negociador ligado nos ajustes. */
  private async trocarQuemNegocia(para: string) {
    if (para.startsWith('humano:')) return this.atribuirHumano(Number(para.slice(7)));
    if (para === this.conduz || this.trocando || !this.vida.vivo()) return;
    const antes = this.conduz;
    this.conduz = para;
    this.trocando = true;
    try {
      const feito = para === 'corretor' ? 'Você passou a negociar.' : 'O Negociador IA passou a negociar.';
      await this.gravar(feito, 'Não foi possível trocar quem negocia', () => enviar('POST', `/negociacoes/${this.negociacaoId}/${para === 'corretor' ? 'assumir' : 'devolver'}`, {}));
      this.conduziu = true;
      urbiVerso.notificar(feito, 'sucesso');
    } catch (e) {
      if (this.vida.encerrado(e)) return;
      this.conduz = antes;
      const desligado = (e as { codigo?: string }).codigo === 'NEGOCIADOR_DESLIGADO';
      await urbiVerso.alertar({
        titulo: desligado ? 'O Negociador está desligado' : 'Não foi possível trocar quem negocia',
        mensagem: desligado ? 'Ligue o Negociador nos ajustes dele para devolver a negociação a ele. Até lá, você negocia.' : mensagemDeErro(e),
        tipo: desligado ? 'alerta' : 'erro',
      });
    } finally {
      this.trocando = false;
    }
  }

  /** `escolha`: a autonomia veio de um toque do corretor (e então nada mais a sobrescreve). */
  private mudar(m: Partial<FormularioMandato>, escolha = false) {
    if (escolha) this.autonomiaEscolhida = true;
    const f = { ...this.f!, ...m };
    f.autonomia = autonomiaComPadraoDaConta(f, { novo: !this.atual, padrao: this.padraoDaConta, escolhida: this.autonomiaEscolhida }) as FormularioMandato['autonomia'];
    this.f = f;
  }

  private concessao(i: number, campo: 'item' | 'limite' | 'contrapartida', valor: string) {
    this.mudar({ concessoes: this.f!.concessoes.map((c, j) => (j === i ? { ...c, [campo]: valor } : c)) });
  }

  /**
   * Um formulário que só preenche este mandato em edição. Confirmado com esta janela já fechada (a pessoa saiu, mesmo que
   * tenha voltado: a janela reaberta é outra), o valor não tem para onde ir: o aviso diz, só com o nome do cliente.
   * Cancelado, ou com a conta trocada, silêncio.
   */
  private async perguntar(o: { titulo: string; mensagem: string; campos: CampoFormulario[]; rotuloConfirmar: string }) {
    const v = await this.naConta.esperar(urbiVerso.formulario(o));
    if (this.naTela() && this.isConnected) return v;
    if (v) urbiVerso.notificar(`${this.cliente}: a janela do mandato fechou antes de você confirmar. O que você confirmou agora não foi guardado.`, 'erro');
    throw new ContaTrocada();
  }

  private registrarAutorizacao() {
    return this.semAvisoDeOutraConta(async () => {
      const v = await this.perguntar({
        titulo: 'Autorização do proprietário',
        mensagem: 'Registre a data em que o proprietário autorizou, por mensagem, o Negociador a fazer sozinho dentro desta faixa.',
        campos: [{ nome: 'data', tipo: 'data', rotulo: 'Autorizado em', obrigatorio: true, valor: new Date().toLocaleDateString('sv-SE') }],
        rotuloConfirmar: 'Registrar',
      });
      if (v?.data) this.mudar({ autorizacao: { tipo: 'mensagem', arquivo_id: null, data: String(v.data) } });
    });
  }

  /** Anexo: um documento já anexado ao imóvel (`arquivo_id` = id da mídia); a rota confere que é dele. */
  private anexarDocumento() {
    return this.semAvisoDeOutraConta(async () => {
      const docs = this.documentos ?? [];
      if (!docs.length) {
        await urbiVerso.alertar({
          titulo: 'Nenhum documento no imóvel',
          mensagem: 'O documento entra pela ficha do imóvel: Imóveis › ficha › Arquivos, como documento. Depois volte aqui e anexe.',
          tipo: 'alerta',
        });
        return;
      }
      const v = await this.perguntar({
        titulo: 'Autorização do proprietário',
        mensagem: 'Escolha o documento em que o proprietário autoriza o Negociador a fazer sozinho dentro desta faixa.',
        campos: [
          { nome: 'arquivo_id', tipo: 'selecao', rotulo: 'Documento', obrigatorio: true, valor: String(docs[0].id), opcoes: docs.map((d) => ({ valor: String(d.id), rotulo: this.nomeDoDocumento(d) })) },
          { nome: 'data', tipo: 'data', rotulo: 'Autorizado em', obrigatorio: true, valor: new Date().toLocaleDateString('sv-SE') },
        ],
        rotuloConfirmar: 'Anexar',
      });
      if (v?.arquivo_id && v.data) this.mudar({ autorizacao: { tipo: 'anexo', arquivo_id: Number(v.arquivo_id), data: String(v.data) } });
    });
  }

  private nomeDoDocumento(d: Linha | undefined) {
    return d?.legenda || (d ? `documento ${d.id}` : 'documento do imóvel');
  }

  private textoDaAutorizacao(a: NonNullable<FormularioMandato['autorizacao']>) {
    const quando = data(`${a.data}T12:00:00`);
    if (a.tipo === 'mensagem') return `Autorização do proprietário registrada por mensagem em ${quando}.`;
    const doc = (this.documentos ?? []).find((d) => Number(d.id) === Number(a.arquivo_id));
    return `Autorizado por documento ${this.nomeDoDocumento(doc)} em ${quando}.`;
  }

  private async salvar() {
    if (this.salvando || errosDoFormulario(this.f!).length || !this.vida.vivo()) return;
    this.salvando = true;
    try {
      await this.gravar('Mandato salvo.', 'O mandato não foi salvo', () => enviar('PUT', `/negociacoes/${this.negociacaoId}/mandato`, corpoDoFormularioMandato(this.f!)));
      urbiVerso.notificar('Mandato salvo.', 'sucesso');
      // Desmontado, `gravar` já pediu a releitura, e a janela aberta agora (se houver) é outra.
      if (this.isConnected) this.aoFechar(true);
    } catch (e) {
      if (this.vida.encerrado(e)) return;
      await urbiVerso.alertar({ titulo: 'O mandato não foi salvo', mensagem: mensagemDeErro(e), tipo: 'erro' });
    } finally {
      this.salvando = false;
    }
  }

  render() {
    const f = this.f;
    if (!f) return '';
    const erros = errosDoFormulario(f);
    const versao = this.atual?.versao ? ` · versão ${Number(this.atual.versao) + 1}` : '';
    // Seletor de três posições (10.9.3): três `urbi-botao-alternar`, um ligado por vez. O seletor de
    // posições é lacuna nomeada em 11.9. "Faz sozinho" pede a autorização do proprietário (D-99).
    const autonomias = [
      { valor: 'sugere', rotulo: 'Só sugere', icone: 'fa-solid fa-lightbulb' },
      { valor: 'pergunta_antes', rotulo: 'Pergunta antes', icone: 'fa-solid fa-circle-question' },
      { valor: 'faz_sozinho', rotulo: 'Faz sozinho dentro da faixa', icone: 'fa-solid fa-bolt' },
    ];
    const quem = [
      { valor: 'ia', rotulo: 'Negociador IA' },
      ...this.negociadores.map((n) => ({ valor: `humano:${n.usuario_id}`, rotulo: `Negociador humano: ${n.nome || n.email || `pessoa ${n.usuario_id}`}` })),
      { valor: 'corretor', rotulo: 'Você (corretor)' },
    ];
    return html`<urbi-modal title=${`Mandato de negociação${versao}`} maxWidth="760px" @urbi-modal:close=${() => this.fechar(false)}>
      <urbi-stack>
        <urbi-card titulo="1 · Valores" icone="fa-solid fa-sack-dollar">
          <urbi-linha quebrar>
            <urbi-input label="Preço pedido (R$)" valor=${f.pedido} @urbi:input-change=${(e: CustomEvent) => this.mudar({ pedido: e.detail.valor })}></urbi-input>
            <urbi-input label="Alvo (R$)" valor=${f.alvo} @urbi:input-change=${(e: CustomEvent) => this.mudar({ alvo: e.detail.valor })}></urbi-input>
            ${this.recuoAberto
              ? html`<urbi-input label="Ponto de recuo (R$)" valor=${f.recuo} @urbi:input-change=${(e: CustomEvent) => this.mudar({ recuo: e.detail.valor })}></urbi-input>`
              : html`<urbi-prosa>Ponto de recuo (R$) <strong>••••</strong> <urbi-botao variante="texto" ariaLabel="mostrar: ponto de recuo" @click=${() => (this.recuoAberto = true)}>mostrar</urbi-botao></urbi-prosa>`}
          </urbi-linha>
          <urbi-banner variante="alerta">O ponto de recuo e a BATNA são sigilosos: o cliente nunca os vê, e o Negociador nunca os revela.</urbi-banner>
          <urbi-textarea label="BATNA do vendedor (o que ele faz se não houver acordo)" rows="2" valor=${f.batna}
            placeholder="Ex.: manter anunciado 60 dias; proposta de R$ 1,35 mi de outro comprador"
            @urbi:input-change=${(e: CustomEvent) => this.mudar({ batna: e.detail.valor })}></urbi-textarea>
          <urbi-prosa papel="dica">O ponto de recuo fica abaixo ou igual ao alvo, e o alvo abaixo ou igual ao preço pedido.</urbi-prosa>
        </urbi-card>
        <urbi-card titulo="2 · Concessões e contrapartidas" icone="fa-solid fa-right-left">
          ${f.concessoes.map(
            (c, i) => html`<urbi-linha quebrar alinhar="fim">
              <urbi-input label="Concessão" valor=${c.item} placeholder="prazo de entrega de 90 dias" @urbi:input-change=${(e: CustomEvent) => this.concessao(i, 'item', e.detail.valor)}></urbi-input>
              <urbi-input label="Até onde" valor=${c.limite} placeholder="até 90 dias" @urbi:input-change=${(e: CustomEvent) => this.concessao(i, 'limite', e.detail.valor)}></urbi-input>
              <urbi-input label="Em troca de" valor=${c.contrapartida} placeholder="entrada maior" @urbi:input-change=${(e: CustomEvent) => this.concessao(i, 'contrapartida', e.detail.valor)}></urbi-input>
              <urbi-botao variante="texto" icone="fa-solid fa-trash" ariaLabel="Tirar concessão"
                @click=${() => this.mudar({ concessoes: f.concessoes.filter((_, j) => j !== i) })}></urbi-botao>
            </urbi-linha>`,
          )}
          <urbi-botao variante="secundario" icone="fa-solid fa-plus"
            @click=${() => this.mudar({ concessoes: [...f.concessoes, { item: '', limite: '', contrapartida: '' }] })}>Adicionar concessão</urbi-botao>
          <urbi-linha quebrar>
            <urbi-input label="Passo máximo por rodada (%)" tipo="number" valor=${f.passo_pct} @urbi:input-change=${(e: CustomEvent) => this.mudar({ passo_pct: e.detail.valor })}></urbi-input>
            <urbi-input label="Rodadas no máximo" tipo="number" valor=${f.rodadas} @urbi:input-change=${(e: CustomEvent) => this.mudar({ rodadas: e.detail.valor })}></urbi-input>
          </urbi-linha>
          <urbi-prosa papel="dica">O passo é a parte do que ainda falta até o recuo que se pode ceder numa rodada (40% é o padrão); cada concessão pede algo em troca.</urbi-prosa>
        </urbi-card>
        <urbi-card titulo="3 · Prazo" icone="fa-solid fa-calendar">
          <urbi-linha quebrar>
            <urbi-input-data label="Mandato válido até" valor=${f.validade} @urbi:input-data-change=${(e: CustomEvent) => this.mudar({ validade: e.detail.valor })}></urbi-input-data>
            <urbi-input label="Cada contraproposta vale (horas)" valor=${f.validade_cp ?? ""} placeholder="48"
              @urbi:input-change=${(e: CustomEvent) => this.mudar({ validade_cp: e.detail.valor })}></urbi-input>
          </urbi-linha>
          <urbi-prosa papel="dica">Depois da data o Negociador não age e passa a negociação a você. A validade de cada contraproposta vale quando ela não traz a sua (vazio: sem prazo).</urbi-prosa>
        </urbi-card>
        <urbi-card titulo="4 · Quem negocia e autonomia" icone="fa-solid fa-robot">
          ${this.conduz === 'humano'
            ? html`<urbi-prosa>Quem negocia: o negociador da sua equipe.</urbi-prosa>`
            : html`<urbi-select label="Quem negocia" valor=${this.conduz} ?desabilitado=${this.trocando} .opcoes=${quem}
                @urbi:select-change=${(e: CustomEvent) => void this.trocarQuemNegocia(e.detail.valor)}></urbi-select>`}
          <urbi-prosa papel="dica">Trocar aqui vale na hora, sem salvar.${this.negociadores.length ? '' : ' Um negociador humano aparece aqui quando a instância permite contas com várias pessoas e você convida alguém em Ajustes › Equipe.'}</urbi-prosa>
          <urbi-prosa>O Negociador</urbi-prosa>
          <urbi-linha quebrar>
            ${autonomias.map(
              (a) => html`<urbi-botao-alternar icone=${a.icone} .ligado=${f.autonomia === a.valor}
                ?desabilitado=${a.valor === 'faz_sozinho' && !f.autorizacao}
                @urbi:botao-alternar-change=${() => this.mudar({ autonomia: a.valor as FormularioMandato['autonomia'] }, true)}>${a.rotulo}</urbi-botao-alternar>`,
            )}
          </urbi-linha>
          ${f.autorizacao
            ? html`<urbi-linha quebrar>
                <urbi-prosa>${this.textoDaAutorizacao(f.autorizacao)}</urbi-prosa>
                <urbi-botao variante="texto" @click=${() => this.mudar({ autorizacao: null, autonomia: f.autonomia === 'faz_sozinho' ? 'pergunta_antes' : f.autonomia })}>Tirar</urbi-botao>
              </urbi-linha>`
            : html`<urbi-prosa papel="dica">"Faz sozinho" aparece quando a autorização do proprietário estiver registrada.</urbi-prosa>
                <urbi-linha quebrar>
                  <urbi-botao variante="secundario" icone="fa-solid fa-paperclip" ?desabilitado=${this.documentos === null} @click=${() => void this.anexarDocumento()}>Anexar documento</urbi-botao>
                  <urbi-botao variante="secundario" icone="fa-solid fa-message" @click=${() => void this.registrarAutorizacao()}>Registrar por mensagem</urbi-botao>
                </urbi-linha>`}
        </urbi-card>
        ${erros.length ? html`<urbi-banner variante="erro">${erros.join(' ')}</urbi-banner>` : ''}
        <urbi-linha justificar="fim" quebrar>
          <urbi-botao variante="texto" @click=${() => this.fechar(false)}>Cancelar</urbi-botao>
          <urbi-botao icone="fa-solid fa-check" ?desabilitado=${erros.length > 0} ?carregando=${this.salvando} @click=${() => void this.salvar()}>Salvar mandato</urbi-botao>
        </urbi-linha>
      </urbi-stack>
    </urbi-modal>`;
  }
}
