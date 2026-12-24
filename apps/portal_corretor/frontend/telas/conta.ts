import { LitElement, html, nothing } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import type { UrbiVersoAPI } from '@urbiverso/sdk';
import { formatarTelefone } from '../../comum/crm';
import { validarMeuPerfil, validarPerfilConta } from '../../comum/conta';
import type { Bloco } from '../../comum/pagina';
import { chamarApi, enviar, gesto, mensagemDeErro } from '../apoio.js';
import { celular } from '../moldura.js';
import { fundir, type PcTelaMarca } from './marca.js';

declare const urbiVerso: UrbiVersoAPI;

interface DadosConta {
  perfil: { nome: string; tipo: string; documento: string | null; creci_juridico: string | null } | null;
  configuracoes: {
    prazo_primeiro_atendimento_min: number;
    dias_cliente_parado: number;
    validade_selecao_dias: number;
    lembrete_visita_horas: number;
  };
  meu_perfil: { creci: string | null; telefone: string | null; nome_profissional?: string | null; regioes?: string | null };
  /** #33: o admin do app numa conta que não é de demonstração não grava perfil de corretor. */
  admin_em_conta_real?: boolean;
}

/** O formulário de Ajustes › Seu perfil: os campos do cartão Você e os do cartão Conta. */
interface Rascunho {
  nome_profissional: string;
  creci: string;
  telefone: string;
  regioes: string;
  conta_nome: string;
  conta_tipo: string;
  documento: string;
  creci_juridico: string;
}

/** O que da Página se edita aqui: o nome que aparece nela e a frase de apresentação (`PUT /pagina`). */
interface NaPagina {
  nome: string;
  frase: string;
}

/** Os dois prazos de Horário de atendimento, em dias. */
interface Prazos {
  parado: number | null;
  selecao: number | null;
}

interface PaginaLida {
  endereco: string;
  nome_exibicao: string;
  blocos: Bloco[];
  tema_visual?: string;
}

const naPaginaDe = (p: PaginaLida): NaPagina => ({ nome: p.nome_exibicao, frase: p.blocos.find((b) => b.tipo === 'apresentacao')?.texto ?? '' });
/** A Página tem o bloco da frase, mas desligado: o visitante não a vê. */
const fraseDesligadaEm = (p: PaginaLida) => p.blocos.some((b) => b.tipo === 'apresentacao' && !b.ativo);
const LIMITE_NOME_PAGINA = 120;
const LIMITE_FRASE = 1500;
const MAX_LINHAS_FRASE = 60;

/** As linhas que o texto ocupa, por estimativa: o `auto-resize` só age ao digitar, não no valor já gravado. */
function linhasDaFrase(texto: string): number {
  const porLinha = celular() ? 36 : 110;
  const linhas = texto.split('\n').reduce((n, l) => n + Math.max(1, Math.ceil(l.length / porLinha)), 0);
  return Math.min(Math.max(2, linhas), MAX_LINHAS_FRASE);
}

const TIPOS = [
  { valor: 'corretor_autonomo', rotulo: 'Corretor autônomo' },
  { valor: 'imobiliaria', rotulo: 'Imobiliária' },
  { valor: 'incorporadora', rotulo: 'Incorporadora' },
];
/** Os campos que vão em cada rota. */
const CAMPOS_EU = ['nome_profissional', 'creci', 'telefone', 'regioes'] as const;
const CAMPOS_CONTA = ['conta_nome', 'conta_tipo', 'documento', 'creci_juridico'] as const;

/** O que está gravado, nos campos do formulário. */
function gravadoDe(d: DadosConta): Rascunho {
  const eu = d.meu_perfil;
  return {
    nome_profissional: eu.nome_profissional ?? '',
    creci: eu.creci ?? '',
    telefone: eu.telefone ?? '',
    regioes: eu.regioes ?? '',
    conta_nome: d.perfil?.nome ?? '',
    conta_tipo: d.perfil?.tipo ?? 'corretor_autonomo',
    documento: d.perfil?.documento ?? '',
    creci_juridico: d.perfil?.creci_juridico ?? '',
  };
}

/** O que o formulário mostra: o gravado, com o telefone em (61) 99999-9999, como o corretor digita. */
function rascunhoDe(d: DadosConta): Rascunho {
  const g = gravadoDe(d);
  return { ...g, telefone: formatarTelefone(g.telefone) };
}

const corpoEu = (c: Rascunho) => ({ creci: c.creci, telefone: c.telefone, nome_profissional: c.nome_profissional, regioes: c.regioes });
const corpoConta = (c: Rascunho) => ({ nome: c.conta_nome, tipo: c.conta_tipo, documento: c.documento, creci_juridico: c.creci_juridico });

// Ajustes › Seu perfil (rodada 5, R5-21: os cartões Você, Conta, Sua marca e Referências, com um Salvar
// só) e Ajustes › Horário de atendimento: o mesmo `GET /conta`, cada seção mostra a sua parte. O Salvar
// grava cada parte que mudou pela rota que ela já tem: `PUT /conta/meu-perfil`, `PUT /conta/perfil`,
// `PUT /estudio/marca` (`pc-tela-marca`) e, para o nome e a frase da Página, `PUT /pagina`. O CRECI é
// opcional e sem estado de verificação (D-93): vazio, só a frase. O aviso do CRECI (C1) fica embaixo.
/** Texto de apoio do campo CRECI (D-93): opcional, nunca bloqueia. */
export const TEXTO_CRECI = 'Sem CRECI você usa tudo normalmente. Ele só aparece na sua Página se você preencher.';

/** Para que serve cada um dos dois nomes (`nome_exibicao` da Página e `nome_profissional` do perfil). */
const TEXTO_NOMES =
  'O cliente lê o Nome na sua Página. O Nome profissional só aparece para ele enquanto a Página não foi salva; depois, só vai no pedido para ativar o Meu agente.';
const TEXTO_FRASE_DESLIGADA = 'O bloco Apresentação está desligado: a frase só aparece quando você o ligar em Página.';

@customElement('pc-tela-conta')
export class PcTelaConta extends LitElement {
  @property() parte: 'conta' | 'atendimento' = 'conta';
  @state() private dados: DadosConta | null = null;
  @state() private falha: string | null = null;
  @state() private rascunho: Rascunho | null = null;
  /** O que o formulário mostrou ao ler (ou depois de gravar): o que difere disto é o que o corretor mudou. */
  private lido: Rascunho | null = null;
  @state() private salvando = false;
  /** Erros da última tentativa de salvar, um por linha (a validação do backend em `detalhes`). */
  @state() private errosSalvar: string[] = [];
  /** O nome e a frase da Página como digitados; `null` enquanto a Página não foi lida. */
  @state() private naPagina: NaPagina | null = null;
  @state() private falhaPagina = false;
  @state() private fraseDesligada = false;
  /** O que foi lido (ou gravado) por último: só o que difere disto vai no `PUT /pagina`. */
  private naPaginaLida: NaPagina | null = null;
  @state() private dias: Prazos | null = null;
  /** Os prazos lidos (ou enviados) por último: o que difere disto é o que o corretor mudou. */
  private diasLidos: Prazos | null = null;
  /**
   * A conta em que a tela nasceu (a troca de conta a recria). Toda continuação passa por `vida.esperar`:
   * trocada a conta com o formulário aberto ou o PUT em voo, nada é gravado, avisado nem relido.
   */
  private readonly vida = gesto();

  connectedCallback() {
    super.connectedCallback();
    void this.carregar();
  }

  private async carregar() {
    this.falha = null;
    try {
      const pagina = this.parte === 'conta' ? this.carregarPagina() : Promise.resolve();
      this.receber(await this.vida.esperar(chamarApi('/conta')));
      const c = this.dados!.configuracoes;
      const dias: Prazos = { parado: c.dias_cliente_parado, selecao: c.validade_selecao_dias };
      this.dias = this.dias && this.diasLidos ? fundir(this.dias, this.diasLidos, dias) : dias;
      this.diasLidos = dias;
      await this.vida.esperar(pagina);
    } catch (e) {
      if (this.vida.encerrado(e)) return;
      // Na releitura depois de salvar o formulário já está certo: trocá-lo pelo erro perderia o digitado.
      if (!this.dados) this.falha = mensagemDeErro(e);
    }
  }

  /** O que veio do servidor, sem passar por cima do digitado (`base`: o que o formulário mostrava sem mudança). */
  private receber(d: DadosConta, base = this.lido) {
    const novo = rascunhoDe(d);
    this.rascunho = this.rascunho && base ? fundir(this.rascunho, base, novo) : novo;
    this.lido = novo;
    this.dados = d;
  }

  private receberPagina(p: PaginaLida, base = this.naPaginaLida) {
    const novo = naPaginaDe(p);
    this.naPagina = this.naPagina && base ? fundir(this.naPagina, base, novo) : novo;
    this.naPaginaLida = novo;
    this.fraseDesligada = fraseDesligadaEm(p);
  }

  /** A Página falhando não derruba o perfil: os dois campos dela ficam fora, com o aviso. */
  private async carregarPagina() {
    this.falhaPagina = false;
    try {
      const v = await this.vida.esperar(chamarApi('/pagina'));
      this.receberPagina(v.pagina);
    } catch (e) {
      if (this.vida.encerrado(e)) return;
      // Já lida, os campos seguem na tela: só a primeira leitura que falha vira aviso.
      this.falhaPagina = !this.naPagina;
    }
  }

  private mudar(campo: keyof Rascunho, valor: string) {
    if (this.rascunho) this.rascunho = { ...this.rascunho, [campo]: valor };
  }

  private mudarPagina(campo: keyof NaPagina, valor: string) {
    if (this.naPagina) this.naPagina = { ...this.naPagina, [campo]: valor };
  }

  private marca(): PcTelaMarca | null {
    return (this.renderRoot.querySelector('pc-tela-marca') as PcTelaMarca | null) ?? null;
  }

  /**
   * Grava o nome e a frase da Página: relê a Página e troca só o que mudou aqui, para não sobrescrever o
   * resto do bloco, os outros blocos nem o tema. A publicação fica como está.
   */
  private async gravarPagina(digitado: NaPagina, antes: NaPagina) {
    const v = await this.vida.esperar(chamarApi('/pagina'));
    const p: PaginaLida = v.pagina;
    const blocos = p.blocos.map((b) => (b.tipo === 'apresentacao' && digitado.frase !== antes.frase ? { ...b, texto: digitado.frase } : b));
    const nome_exibicao = digitado.nome !== antes.nome ? digitado.nome : p.nome_exibicao;
    const r = await this.vida.esperar(enviar('PUT', '/pagina', { endereco: p.endereco, nome_exibicao, blocos, ...(p.tema_visual ? { tema_visual: p.tema_visual } : {}) }));
    this.receberPagina(r?.pagina ?? { ...p, nome_exibicao, blocos }, digitado);
  }

  /**
   * O Salvar da seção: cada parte pela rota que ela já tem, e só a que mudou. As rotas recebem o corpo
   * inteiro, então o que não mudou aqui vai com o valor gravado agora, relido antes do envio. O que já é
   * sabidamente inválido barra tudo antes do primeiro envio. Uma parte recusada não impede as outras; a
   * tela diz qual não salvou, mantém o digitado e não diz "Salvo", e a próxima tentativa manda só ela.
   */
  private async salvar() {
    const r = this.rascunho;
    const d = this.dados;
    const lido = this.lido;
    if (!r || !d || !lido || this.salvando || !this.vida.vivo()) return;
    this.salvando = true;
    this.errosSalvar = [];
    try {
      const mudou = (k: keyof Rascunho) => r[k].trim() !== lido[k].trim();
      const gravaEu = !d.admin_em_conta_real && CAMPOS_EU.some(mudou);
      const gravaConta = CAMPOS_CONTA.some(mudou);
      /** O gravado em `base` com o que mudou aqui por cima. */
      const comMudancas = (base: DadosConta): Rascunho => {
        const c = gravadoDe(base);
        for (const k of [...CAMPOS_EU, ...CAMPOS_CONTA]) if (mudou(k)) c[k] = r[k];
        return c;
      };
      const marca = this.marca();
      const gravaMarca = !!marca?.pendente();
      const digitado = this.naPagina;
      const antes = this.naPaginaLida;
      const gravaPagina = !!digitado && !!antes && (digitado.nome !== antes.nome || digitado.frase !== antes.frase);
      if (!gravaEu && !gravaConta && !gravaMarca && !gravaPagina) {
        urbiVerso.notificar('Nada mudou: não há o que salvar.', 'info');
        return;
      }
      // Os mesmos validadores do backend, antes do primeiro envio.
      const erros: string[] = [];
      if (gravaEu) {
        const v = validarMeuPerfil(corpoEu(comMudancas(d)));
        if (!v.ok) erros.push(...v.erros);
      }
      if (gravaConta) {
        const v = validarPerfilConta(corpoConta(comMudancas(d)));
        if (!v.ok) erros.push(...v.erros);
      }
      if (gravaPagina) {
        if (!digitado!.nome.trim()) erros.push('Informe o nome que aparece na página.');
        if (digitado!.nome.trim().length > LIMITE_NOME_PAGINA) erros.push(`O nome na sua Página tem no máximo ${LIMITE_NOME_PAGINA} caracteres.`);
        if (digitado!.frase.trim().length > LIMITE_FRASE) erros.push(`A frase de apresentação tem no máximo ${LIMITE_FRASE} caracteres.`);
      }
      if (erros.length) {
        this.errosSalvar = erros;
        return;
      }

      const avisos: string[] = [];
      const salvas: string[] = [];
      const falhas: string[] = [];
      const gravar = async (parte: string, fn: () => Promise<unknown>) => {
        try {
          await fn();
          salvas.push(parte);
        } catch (e) {
          if (this.vida.encerrado(e)) throw e;
          const detalhes = (e as { detalhes?: string[] }).detalhes;
          falhas.push(`${parte} (${detalhes?.length ? detalhes.join(' ') : mensagemDeErro(e)})`);
        }
      };
      // Uma leitura serve às duas partes da conta; se ela falhar, as duas contam como não salvas.
      let leitura: Promise<DadosConta> | null = null;
      const agora = () => (leitura ??= this.vida.esperar(chamarApi('/conta')));
      /** A parte gravada passa a ser o que o formulário tem de lido; o digitado durante o envio fica. */
      const gravou = (campos: readonly (keyof Rascunho)[], novo: Partial<DadosConta>) => {
        const base = { ...this.lido! };
        for (const k of campos) base[k] = r[k];
        this.receber({ ...this.dados!, ...novo }, base);
      };
      if (gravaEu) {
        await gravar('Seu perfil', async () => {
          const { avisos: doPerfil, ...meu_perfil } = await this.vida.esperar(enviar('PUT', '/conta/meu-perfil', corpoEu(comMudancas(await agora()))));
          if (Array.isArray(doPerfil)) avisos.push(...doPerfil);
          gravou(CAMPOS_EU, { meu_perfil });
        });
      }
      if (gravaConta) {
        await gravar('Conta', async () => {
          gravou(CAMPOS_CONTA, { perfil: await this.vida.esperar(enviar('PUT', '/conta/perfil', corpoConta(comMudancas(await agora())))) });
        });
      }
      if (gravaMarca) await gravar('Sua marca', () => this.vida.esperar(marca!.gravar()));
      // Por último: a Página no ar é refeita já com o telefone, o CRECI e a marca novos.
      if (gravaPagina) await gravar('Nome e frase na Página', () => this.gravarPagina(digitado!, antes!));

      if (salvas.length) {
        window.dispatchEvent(new CustomEvent('pc-conta-salva'));
        window.dispatchEvent(new CustomEvent('pc-ajustes-mudou'));
      }
      if (falhas.length) {
        this.errosSalvar = [
          `Não salvou: ${falhas.join('; ')}.`,
          ...(salvas.length ? [`Salvou: ${salvas.join(', ')}.`] : []),
          'O que você digitou continua aqui.',
          ...avisos,
        ];
        return;
      }
      // Salvo com aviso (CRECI fora do formato usual, D-93): avisa sem desfazer nada.
      urbiVerso.notificar(avisos.length ? `Salvo. ${avisos.join(' ')}` : 'Salvo.', avisos.length ? 'info' : 'sucesso');
      await this.carregar();
    } catch (e) {
      if (this.vida.encerrado(e)) return;
      this.errosSalvar = [mensagemDeErro(e)];
    } finally {
      this.salvando = false;
    }
  }

  /**
   * Horário de atendimento: os dois prazos. O lembrete de visita se muda em Avisos ("Visita marcada"),
   * então não vai no corpo e o servidor mantém o gravado. O prazo de primeiro atendimento volta à tela
   * com o WhatsApp; até lá segue o valor gravado.
   */
  private async salvarPrazos() {
    const d = this.dados;
    const dias = this.dias;
    if (!d || !dias || this.salvando || !this.vida.vivo()) return;
    this.salvando = true;
    this.errosSalvar = [];
    try {
      await this.vida.esperar(enviar('PUT', '/conta/configuracoes', {
        prazo_primeiro_atendimento_min: d.configuracoes.prazo_primeiro_atendimento_min,
        dias_cliente_parado: dias.parado,
        validade_selecao_dias: dias.selecao,
      }));
      this.diasLidos = dias;
      urbiVerso.notificar('Salvo.', 'sucesso');
      window.dispatchEvent(new CustomEvent('pc-ajustes-mudou'));
      await this.carregar();
    } catch (e) {
      if (this.vida.encerrado(e)) return;
      const detalhes = (e as { detalhes?: string[] }).detalhes;
      this.errosSalvar = detalhes?.length ? detalhes : [mensagemDeErro(e)];
    } finally {
      this.salvando = false;
    }
  }

  render() {
    if (this.falha) {
      return html`<urbi-banner variante="erro">
        ${this.falha}
        <urbi-botao slot="acao" variante="secundario" @click=${() => this.carregar()}>Tentar de novo</urbi-botao>
      </urbi-banner>`;
    }
    if (!this.dados) return html`<urbi-loading></urbi-loading>`;
    const { perfil } = this.dados;
    const erro = this.errosSalvar.length ? html`<urbi-banner variante="erro">${this.errosSalvar.join(' ')}</urbi-banner>` : nothing;
    if (this.parte === 'atendimento') {
      const dias = this.dias!;
      const prazo = (rotulo: string, chave: 'parado' | 'selecao') => html`<urbi-input-numero label=${rotulo} .valor=${dias[chave]} .min=${1} .max=${365} .step=${1}
        @urbi:input-numero-change=${(e: CustomEvent<{ valor: number | null }>) => (this.dias = { ...this.dias!, [chave]: e.detail.valor })}></urbi-input-numero>`;
      return html`<urbi-card titulo="Prazos do atendimento" icone="fa-solid fa-clock">
        <urbi-stack>
          <urbi-grid min="220px">
            ${prazo('Cliente parado depois de (dias)', 'parado')}
            ${prazo('Validade da seleção enviada (dias)', 'selecao')}
          </urbi-grid>
          <urbi-prosa papel="dica">O lembrete de visita fica em Avisos, na regra "Visita marcada".</urbi-prosa>
          ${erro}
          <urbi-linha justificar="fim">
            <urbi-botao icone="fa-solid fa-check" ?carregando=${this.salvando} @click=${() => void this.salvarPrazos()}>Salvar</urbi-botao>
          </urbi-linha>
        </urbi-stack>
      </urbi-card>`;
    }
    const r = this.rascunho ?? rascunhoDe(this.dados);
    const bloqueado = !!this.dados.admin_em_conta_real;
    const naPagina = this.naPagina;
    const campo = (rotulo: string, chave: keyof Rascunho, extra: { placeholder?: string; tipo?: string; desabilitado?: boolean } = {}) =>
      html`<urbi-input label=${rotulo} tipo=${extra.tipo ?? 'text'} valor=${r[chave]} placeholder=${extra.placeholder ?? ''} ?desabilitado=${extra.desabilitado ?? false}
        @urbi:input-change=${(e: CustomEvent) => this.mudar(chave, String(e.detail.valor ?? ''))}></urbi-input>`;
    return html`<urbi-stack>
      <urbi-card titulo="Você" icone="fa-solid fa-id-badge">
        <urbi-stack>
          ${bloqueado
            ? html`<urbi-banner variante="info">Você está como administrador do app numa conta que não é de demonstração: o seu perfil de corretor não é gravado aqui. Para avaliar o app, use uma conta de demonstração (nome terminado em “(demo)”). Os dados da conta continuam editáveis.</urbi-banner>`
            : nothing}
          <pc-marca-foto></pc-marca-foto>
          <urbi-grid min="220px">
            ${campo('Nome profissional', 'nome_profissional', { placeholder: urbiVerso.usuario()?.nome ?? '', desabilitado: bloqueado })}
            ${naPagina
              ? html`<urbi-input label="Nome na sua Página" valor=${naPagina.nome} @urbi:input-change=${(e: CustomEvent) => this.mudarPagina('nome', String(e.detail.valor ?? ''))}></urbi-input>`
              : nothing}
            ${campo('WhatsApp', 'telefone', { placeholder: '(61) 99999-9999', tipo: 'tel', desabilitado: bloqueado })}
            <urbi-input label="E-mail" tipo="email" valor=${urbiVerso.usuario()?.email ?? ''} desabilitado></urbi-input>
            ${campo('CRECI (opcional)', 'creci', { placeholder: 'DF-12345-F', desabilitado: bloqueado })}
          </urbi-grid>
          <urbi-prosa papel="dica">${TEXTO_NOMES}</urbi-prosa>
          <urbi-prosa papel="dica">${TEXTO_CRECI}</urbi-prosa>
          ${naPagina
            ? html`<urbi-textarea label="Frase de apresentação (na sua Página)" rows=${linhasDaFrase(this.naPaginaLida?.frase ?? '')} auto-resize max-rows=${MAX_LINHAS_FRASE} valor=${naPagina.frase}
                @urbi:input-change=${(e: CustomEvent) => this.mudarPagina('frase', String(e.detail.valor ?? ''))}></urbi-textarea>
                ${this.fraseDesligada ? html`<urbi-prosa papel="dica">${TEXTO_FRASE_DESLIGADA}</urbi-prosa>` : nothing}`
            : nothing}
          ${this.falhaPagina
            ? html`<urbi-banner variante="alerta">Não deu para ler a sua Página: o nome e a frase que aparecem nela ficam para depois.<urbi-botao slot="acao" variante="secundario" @click=${() => void this.carregarPagina()}>Tentar de novo</urbi-botao></urbi-banner>`
            : nothing}
          ${campo('Regiões que atende', 'regioes', { placeholder: 'Ex.: Lago Sul, Sudoeste, Jardim Botânico', desabilitado: bloqueado })}
        </urbi-stack>
      </urbi-card>
      <urbi-card titulo="Conta" icone="fa-solid fa-building">
        <urbi-stack>
          <urbi-grid min="220px">
            ${campo('Nome da conta', 'conta_nome', { placeholder: 'Seu nome ou o da imobiliária' })}
            <urbi-select label="Tipo de conta" valor=${r.conta_tipo} .opcoes=${TIPOS} @urbi:select-change=${(e: CustomEvent) => this.mudar('conta_tipo', String(e.detail.valor))}></urbi-select>
            ${campo('CPF ou CNPJ (opcional)', 'documento')}
            ${campo('CRECI jurídico (imobiliária, opcional)', 'creci_juridico')}
          </urbi-grid>
          ${perfil ? nothing : html`<urbi-prosa papel="dica">Dê um nome à sua conta: é o que aparece na sua página e para os seus clientes.</urbi-prosa>`}
        </urbi-stack>
      </urbi-card>
      <pc-tela-marca></pc-tela-marca>
      ${erro}
      <urbi-linha justificar="fim">
        <urbi-botao icone="fa-solid fa-check" ?carregando=${this.salvando} @click=${() => void this.salvar()}>Salvar</urbi-botao>
      </urbi-linha>
    </urbi-stack>`;
  }
}
