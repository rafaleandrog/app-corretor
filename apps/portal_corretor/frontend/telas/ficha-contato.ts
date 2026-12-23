import { LitElement, html, nothing } from 'lit';
import { customElement, property } from 'lit/decorators.js';
import type { UrbiVersoAPI } from '@urbiverso/sdk';
import './selecoes-cliente.js';
import { abrirNegociacao, novaProposta } from './negociacoes.js';
import { abrirAssistenteSobre, lembrarContato } from './assistente.js';
import { OBJETIVOS_MENSAGEM } from '../../comum/mensagens';
import { tarefaDaAbordagem } from '../../comum/funil';
import { avisoDeEntrada } from '../../comum/negociador-gatilhos';
import {
  AVISO_PERCENTUAL_AJUSTADO, bpEmTexto, chipsDoPerfilBusca, corpoDoRascunho, fracaoEmBp, PAPEIS_NA_TELA, rascunhoDoNegocio, recalcularRascunho, reaisCompactos,
  temperaturaVisivel, type RascunhoValores,
} from '../../comum/crm';
import { linkWhatsapp } from '../../comum/pagina';
import { abaDaUrl, abaNaUrl, chamarApi, chamarFetch, chip, contaDeTrabalho, seNaoContaTrocada, data, dataHora, enviar, filtrosDaUrl, filtrosNaUrl, formularioEnviar, formularioQueSalva, duplicataDeContato, gesto, juntarDataHora, mensagemDeErro, opcoes, opcoesChip, reais, rotuloChip, ROTULO_MOTIVO_PERDA, ROTULO_PAPEL, ROTULO_TIPO_ATIVIDADE, lerPreparandoFunil } from '../apoio.js';
import { formatarTelefone } from '../../comum/crm';
import { DICA_IA_INDISPONIVEL, estadoDaFalha, estadoTela } from '../estados.js';
import { registrarEdicao, soltarEdicao } from '../atalhos.js';
import './conversa-painel.js';
import { contatoDoEndereco, enderecoDaConversaNaFicha } from '../enderecos.js';
import { irParaComQuery } from '../criar.js';
import { abrirNovaTarefa } from './nova-atividade.js';
import { TAREFA_CRIADA } from './agenda.js';

declare const urbiVerso: UrbiVersoAPI;

type Linha = Record<string, any>;
interface Ficha {
  contato: Linha;
  negocios: Linha[];
  atividades: Linha[];
  visitas: Linha[];
  linha_do_tempo: Linha[];
  consentimento: Linha | null;
  /** Consentimento só declarado no formulário da página, à espera da confirmação do corretor (D-129). */
  consentimento_declarado?: Linha | null;
  abordagem: Linha | null;
  /** Estado único do lead (#281), derivado pela API. */
  estado?: string | null;
  classificacoes: Linha[];
}

interface Sugestao {
  mensagem: string;
  ia: boolean;
  /** `playbook` ou um dos objetivos de um toque. */
  objetivo: string;
}

const CANAL: Record<string, string> = { whatsapp: 'WhatsApp', ligacao: 'ligação', email: 'e-mail', visita: 'visita' };
const STATUS_ATIVIDADE: Record<string, string> = { pendente: 'Pendente', feita: 'Feita', cancelada: 'Cancelada', nao_compareceu: 'Não compareceu' };

/**
 * Abas da ficha no centro (P04, D-117): Resumo · Linha do tempo · Enviados · Negócios · Conversa; a ficha abre na
 * Linha do tempo (com `?sugerir=1` e sem `?secao=`, no Resumo, para a mensagem sugerida aparecer). As
 * negociações do cliente (D3, P15) ficam na aba Negócios; `?secao=negociacao` é apelido.
 */
export const ABAS_FICHA = [
  { id: 'resumo', label: 'Resumo' },
  { id: 'linha', label: 'Linha do tempo' },
  { id: 'enviados', label: 'Enviados' },
  { id: 'negocios', label: 'Negócios' },
  { id: 'conversa', label: 'Conversa' },
] as const;
type AbaFicha = (typeof ABAS_FICHA)[number]['id'];
/** A aba padrão (D-117): a Linha do tempo. */
export const ABA_PADRAO: AbaFicha = 'linha';
/** A aba fica em `?secao=` (a `?aba=` é de outras telas), e sobrevive a recarregar. */
const OPCOES_SECAO = { chave: 'secao' };
export const secaoDaFicha = (): AbaFicha => {
  const aba = abaDaUrl([ABA_PADRAO, ...ABAS_FICHA.map((a) => a.id).filter((a) => a !== ABA_PADRAO), 'negociacao'], OPCOES_SECAO);
  return (aba === 'negociacao' ? 'negocios' : aba) as AbaFicha;
};

interface EstadoFicha {
  ficha: Ficha | null;
  envios: Linha[];
  etapas: Linha[];
  falha: unknown;
  /** Sonda dos slots (sem custo): Resumir só funciona com a IA do Assistente liberada. */
  ia: { resumo: boolean; mensagem: boolean };
  /** A sonda respondeu: só então a tela pode afirmar que a IA está indisponível. */
  iaSondada: boolean;
  resumo: string | null;
  resumindo: boolean;
  sugestao: Sugestao | null;
  sugerindo: boolean;
  criandoTarefa: boolean;
  /** Mensagens não lidas da conversa do cliente (contagem da aba Conversa). */
  naoLidas: number;
  aba: AbaFicha;
  /** Editor de valores do negócio (#282, P04): o negócio aberto no editor e os três campos. */
  editando: number | null;
  rascunho: RascunhoValores | null;
  salvandoValores: boolean;
  erroValores: string | null;
}

// Ficha do contato (spec 11.1 P04, D-92, D-106) na moldura do Padrão B: o cliente no centro
// (cabeçalho e as abas Resumo · Linha do tempo · Enviados · Negócios) e, à direita, o perfil de busca,
// o portal do cliente e a privacidade. As duas colunas são dois elementos (`pc-ficha-contato-foco` e
// `pc-ficha-contato-contexto`) que leem o MESMO estado: esta classe carrega uma vez, faz as ações e
// avisa os dois para redesenhar. Uma ficha por vez: a da conta e do contato abertos (`fichaDe`).
export class FichaContato {
  private ouvintes = new Set<() => void>();
  /** Estado da ficha: toda escrita avisa as duas colunas. */
  readonly s: EstadoFicha;
  /** `?sugerir=1` (Hoje e Funil): carrega a mensagem sugerida uma vez, e só com abordagem. */
  private sugerirDaUrl = filtrosDaUrl().get('sugerir') === '1';
  /** Só a leitura mais recente grava (a carga e a releitura do aviso de atividade podem se sobrepor). */
  private pedidoCarga = 0;
  private sondada = false;
  /**
   * A conta em que a ficha nasceu (`fichaDe` cria outra a cada conta). Toda continuação passa por
   * `vida.esperar`: trocada a conta em qualquer await (diálogo aberto, carga, envio em voo), o gesto
   * termina em silêncio, sem escrita, estado, aviso nem navegação (issue #144).
   */
  readonly vida = gesto();

  constructor(readonly contatoId: number) {
    const avisar = () => this.ouvintes.forEach((f) => f());
    const inicial: EstadoFicha = {
      ficha: null, envios: [], etapas: [], falha: null, ia: { resumo: false, mensagem: false }, iaSondada: false,
      resumo: null, resumindo: false, sugestao: null, sugerindo: false, criandoTarefa: false, naoLidas: 0,
      editando: null, rascunho: null, salvandoValores: false, erroValores: null,
      // Chegada por `?sugerir=1` (Fazer agora de Hoje) sem `?secao=`: abre no Resumo, onde fica o cartão
      // Próximo passo com a mensagem sugerida. Fora disso vale a aba do endereço ou a padrão (D-117).
      aba: this.sugerirDaUrl && !filtrosDaUrl().has('secao') ? 'resumo' : secaoDaFicha(),
    };
    this.s = new Proxy(inicial, {
      set(alvo, chave, valor) {
        (alvo as unknown as Record<string | symbol, unknown>)[chave] = valor;
        avisar();
        return true;
      },
    });
  }

  /** Alguma coluna está mostrando esta ficha (a visita ainda está na tela). */
  get emUso(): boolean {
    return this.ouvintes.size > 0;
  }

  /** Esta ainda é a ficha na tela: a aberta e com alguma coluna ouvindo (a visita não acabou). */
  private get ativa(): boolean {
    return aberta?.ficha === this && this.emUso;
  }

  /** Uma coluna entra. Enquanto houver alguma, a ficha relê (uma vez, pelas duas) a cada atividade criada para este cliente. */
  ouvir(fn: () => void): () => void {
    if (!this.emUso) window.addEventListener(TAREFA_CRIADA, this.aoCriarAtividade);
    this.ouvintes.add(fn);
    return () => {
      this.ouvintes.delete(fn);
      if (!this.emUso) window.removeEventListener(TAREFA_CRIADA, this.aoCriarAtividade);
    };
  }

  /** Só os dados: a tela, a aba e o rascunho ficam. De outro cliente, ou com a conta trocada, nada é lido. */
  private aoCriarAtividade = (e: Event) => {
    if (this.vida.vivo() && (e as CustomEvent<{ contato_id: number | null }>).detail?.contato_id === this.contatoId) void this.carregar();
  };

  /** O centro abriu: (re)lê a ficha e, na primeira vez, sonda os slots de IA. */
  entrar() {
    void this.carregar();
    if (this.sondada) return;
    this.sondada = true;
    // Conta trocada com a sonda em voo: o guarda do envio rejeita com `ContaTrocada`, e nada é marcado.
    void chamarApi(`/contatos/${this.contatoId}/ia`).then(
      (r) => {
        this.s.ia = { resumo: !!r.resumo, mensagem: !!r.mensagem };
        this.s.iaSondada = true;
      },
      // Sonda que falha (rede, 5xx) vale como "indisponível": a tela explica o Resumir desligado em vez de calar.
      seNaoContaTrocada(() => {
        this.s.iaSondada = true;
      }),
    );
  }

  escolherAba(id: string) {
    if (!ABAS_FICHA.some((a) => a.id === id) || id === this.s.aba) return;
    abaNaUrl(id === ABA_PADRAO ? '' : id, OPCOES_SECAO);
    this.s.aba = id as AbaFicha;
  }

  /** As abas com a contagem (Enviados N · Negócios N), como a referência P04. */
  private abasComContagem() {
    const n = { enviados: this.s.envios.length, negocios: this.s.ficha?.negocios.length ?? 0, conversa: this.s.naoLidas } as Record<string, number>;
    return ABAS_FICHA.map((a) => ({ id: a.id, label: n[a.id] ? `${a.label} ${n[a.id]}` : a.label }));
  }

  /** Editar perfil (P04, direita): o que o cliente procura, gravado em `perfil_busca` (`PATCH /contatos/:id`). */
  private editarPerfil() {
    const p = (this.s.ficha!.contato.perfil_busca ?? {}) as Record<string, unknown>;
    const lista = (v: unknown) => (Array.isArray(v) ? v.map(String).join(', ') : typeof v === 'string' ? v : '');
    const reaisDe = (c: unknown) => (typeof c === 'number' && c > 0 ? Math.round(c / 100) : null);
    const numero = (v: unknown) => (typeof v === 'number' && v > 0 ? v : null);
    void formularioEnviar(
      'Perfil de busca',
      [
        { nome: 'finalidade', tipo: 'selecao', rotulo: 'Finalidade', valor: typeof p.finalidade === 'string' ? p.finalidade : null, placeholder: 'Não informada', opcoes: [{ valor: 'moradia', rotulo: 'Moradia' }, { valor: 'investimento', rotulo: 'Investimento' }, { valor: 'veraneio', rotulo: 'Veraneio' }] },
        { nome: 'tipos', tipo: 'texto', rotulo: 'Tipos (separe por vírgula)', valor: lista(p.tipos), placeholder: 'apartamento, casa' },
        { nome: 'regioes', tipo: 'texto', rotulo: 'Bairros ou regiões (separe por vírgula)', valor: lista(p.regioes), placeholder: 'Sudoeste, Noroeste' },
        { nome: 'preco_min', tipo: 'numero', rotulo: 'Preço mínimo (R$)', valor: reaisDe(p.preco_min_c), min: 0 },
        { nome: 'preco_max', tipo: 'numero', rotulo: 'Preço máximo (R$)', valor: reaisDe(p.preco_max_c), min: 0 },
        { nome: 'quartos', tipo: 'numero', rotulo: 'Quartos (mínimo)', valor: numero(p.quartos), min: 0, max: 20 },
        { nome: 'vagas', tipo: 'numero', rotulo: 'Vagas (mínimo)', valor: numero(p.vagas), min: 0, max: 20 },
        { nome: 'area_min_m2', tipo: 'numero', rotulo: 'Área mínima (m²)', valor: numero(p.area_min_m2), min: 0 },
      ],
      'PATCH',
      `/contatos/${this.contatoId}`,
      (v) => ({
        perfil_busca: {
          finalidade: v.finalidade || null,
          tipos: String(v.tipos ?? '').split(',').map((t) => t.trim()).filter(Boolean),
          regioes: String(v.regioes ?? '').split(',').map((t) => t.trim()).filter(Boolean),
          preco_min_c: typeof v.preco_min === 'number' ? Math.round(v.preco_min * 100) : null,
          preco_max_c: typeof v.preco_max === 'number' ? Math.round(v.preco_max * 100) : null,
          quartos: v.quartos ?? null,
          vagas: v.vagas ?? null,
          area_min_m2: v.area_min_m2 ?? null,
        },
      }),
      { gesto: this.vida, rotuloConfirmar: 'Salvar perfil' },
    ).then((r) => this.depois(r));
  }

  /** Conversa do cliente: abre a aba Conversa da ficha (abrir não cria a conversa; ela nasce em "Iniciar conversa"). */
  private abrirConversa() {
    // Já na página deste cliente (pela Lista ou pelo Funil): só a aba troca, e o endereço conserva a visão e os filtros.
    if (contatoDoEndereco(urbiVerso.subRota(), window.location.search) === this.contatoId) this.escolherAba('conversa');
    else irParaComQuery(enderecoDaConversaNaFicha(this.contatoId));
  }

  /** Criar tarefa (P03): a abordagem do playbook vira tarefa no prazo dele; sem abordagem, a janela Agendar. */
  private criarTarefa() {
    if (this.s.ficha?.abordagem) void this.virarTarefa();
    else this.novaAtividade();
  }

  async carregar() {
    const pedido = ++this.pedidoCarga;
    this.s.falha = null;
    if (this.sugerirDaUrl) filtrosNaUrl(filtrosDaUrl(), {}, ['sugerir']);
    try {
      const [ficha, etapas, envios, conversa] = await this.vida.esperar(Promise.all([
        chamarApi(`/contatos/${this.contatoId}`),
        lerPreparandoFunil('/funil/etapas'),
        // O histórico de envios é complementar: se falhar, a ficha abre sem ele.
        chamarApi(`/envios?contato_id=${this.contatoId}`).catch(() => ({ dados: [] })),
        // Idem a contagem da aba Conversa (este GET não grava nada): sem ela a aba abre sem número.
        chamarApi(`/conversas?contato_id=${this.contatoId}`).catch(() => null),
      ]));
      if (pedido !== this.pedidoCarga) return;
      // Quem gasta o `?sugerir=1` é a leitura que vale: a que perdeu a vez não o leva embora.
      const sugerirAgora = this.sugerirDaUrl;
      this.sugerirDaUrl = false;
      this.s.ficha = ficha;
      // Contato em foco: o Assistente aberto nesta ficha e a Nova visita do Criar já vêm com ele.
      // Só a ficha que ainda é a aberta: resposta tardia de outro contato não toma o foco.
      if (this.ativa) lembrarContato({ id: ficha.contato.id, nome: ficha.contato.nome });
      this.s.etapas = etapas.etapas;
      this.s.envios = envios.dados;
      this.s.naoLidas = Number(conversa?.conversa?.nao_lidas ?? 0);
      // Idem para a sugestão do `?sugerir=1`: ficha que o corretor já deixou não gasta IA nem alerta sobre outra.
      if (sugerirAgora && ficha.abordagem && this.ativa) void this.sugerir();
    } catch (e) {
      if (this.vida.encerrado(e) || pedido !== this.pedidoCarga) return;
      this.sugerirDaUrl = false;
      this.s.falha = e;
    }
  }

  /** Recarrega e lança `ContaTrocada` se a conta mudou (o `carregar` sozinho termina calado e a cadeia seguiria). */
  private async reler() {
    await this.vida.esperar(this.carregar());
  }

  /** Um gesto com diálogo ou cadeia de awaits: conta trocada no meio termina em silêncio. */
  private async calado(fn: () => Promise<unknown>) {
    try {
      await fn();
    } catch (e) {
      if (!this.vida.encerrado(e)) throw e;
    }
  }

  private async depois(r: unknown) {
    if (r && this.vida.vivo()) await this.carregar();
  }

  /** E (11.0.6): Editar contato, se a ficha já carregou. */
  editarPeloAtalho() {
    if (this.s.ficha) this.editar();
  }

  private editar() {
    const c = this.s.ficha!.contato;
    // Na tela, só comprador e proprietário (spec 15.9, S11); outro papel que veio da planilha fica.
    const papeis: string[] = c.papeis.split(',').filter(Boolean);
    const outros = papeis.filter((p) => !(PAPEIS_NA_TELA as readonly string[]).includes(p));
    void formularioEnviar(
      'Editar contato',
      [
        { nome: 'nome', tipo: 'texto', rotulo: 'Nome', obrigatorio: true, valor: c.nome },
        { nome: 'telefone', tipo: 'texto', rotulo: 'Telefone (WhatsApp)', valor: c.telefone ?? '' },
        { nome: 'email', tipo: 'texto', rotulo: 'E-mail', valor: c.email ?? '' },
        ...PAPEIS_NA_TELA.map((p) => ({ nome: `papel_${p}`, tipo: 'booleano' as const, rotulo: ROTULO_PAPEL[p], valor: papeis.includes(p) })),
        {
          nome: 'temperatura',
          tipo: 'selecao',
          rotulo: 'Temperatura',
          valor: c.temperatura ?? '',
          opcoes: [{ valor: '', rotulo: 'Sem classificação' }, ...opcoesChip('temperatura')],
        },
        { nome: 'temperatura_motivo', tipo: 'texto', rotulo: 'Por que essa temperatura (se mudou)', placeholder: 'Ex.: disse que compra só no ano que vem' },
        { nome: 'observacoes', tipo: 'texto_longo', rotulo: 'Observações', valor: c.observacoes ?? '' },
      ],
      'PATCH',
      `/contatos/${c.id}`,
      ({ papel_comprador, papel_proprietario, ...v }) => ({
        ...v,
        papeis: [...PAPEIS_NA_TELA.filter((p) => ({ comprador: papel_comprador, proprietario: papel_proprietario })[p]), ...outros].join(','),
      }),
      // Telefone de outro contato (#187): reabre com o digitado, ou abre a ficha dele.
      { gesto: this.vida, duplicata: duplicataDeContato((id) => urbiVerso.navegarSub(`/clientes/${id}`)) },
    ).then((r) => this.depois(r));
  }

  private proximoPasso() {
    const c = this.s.ficha!.contato;
    const quando = c.proximo_passo_em ? new Date(c.proximo_passo_em) : null;
    void formularioEnviar(
      'Próximo passo',
      [
        { nome: 'proximo_passo', tipo: 'texto', rotulo: 'O que fazer', valor: c.proximo_passo ?? '', placeholder: 'Ex.: ligar para combinar visita' },
        { nome: 'dia', tipo: 'data', rotulo: 'Dia', valor: quando ? quando.toLocaleDateString('sv-SE') : null },
        { nome: 'hora', tipo: 'texto', rotulo: 'Hora (opcional)', valor: quando ? quando.toTimeString().slice(0, 5) : '', placeholder: '09:00' },
        {
          nome: 'proximo_passo_cliente', tipo: 'texto', rotulo: 'Para o cliente (opcional, aparece no topo do portal)', valor: c.proximo_passo_cliente ?? '',
          placeholder: 'Ex.: visita sábado às 10h (até 120 letras)',
        },
      ],
      'PATCH',
      `/contatos/${c.id}`,
      (v) => ({ proximo_passo: v.proximo_passo, proximo_passo_em: juntarDataHora(v.dia, v.hora) ?? '', proximo_passo_cliente: v.proximo_passo_cliente ?? '' }),
      { gesto: this.vida },
    ).then((r) => this.depois(r));
  }

  private nota() {
    void formularioEnviar('Registrar contato ou nota', [{ nome: 'texto', tipo: 'texto_longo', rotulo: 'O que aconteceu', obrigatorio: true }], 'POST', `/contatos/${this.contatoId}/notas`, undefined, {
      gesto: this.vida,
    }).then((r) => this.depois(r));
  }

  /** Imóveis da carteira para escolher no negócio e na visita (os 50 mais recentes, com busca). */
  private async opcoesImoveis() {
    try {
      const r = await this.vida.esperar(chamarApi('/imoveis'));
      return [{ valor: '', rotulo: 'Nenhum' }, ...r.dados.map((i: Linha) => ({ valor: String(i.id), rotulo: `${i.codigo} · ${i.titulo ?? i.bairro ?? ''}`, textoBusca: i.bairro ?? '' }))];
    } catch {
      return [{ valor: '', rotulo: 'Nenhum' }];
    }
  }

  private async novoNegocio() {
    const imoveis = await this.opcoesImoveis();
    // A carga dos imóveis é da conta do clique: trocada no meio, o diálogo não abre (nem com os imóveis de A).
    if (!this.vida.vivo()) return;
    void formularioEnviar(
      'Novo negócio',
      [
        { nome: 'pipeline', tipo: 'selecao', rotulo: 'Tipo', valor: 'compra', opcoes: [{ valor: 'compra', rotulo: 'Compra (o cliente quer comprar)' }, { valor: 'venda_captacao', rotulo: 'Venda (o cliente quer vender)' }] },
        { nome: 'titulo', tipo: 'texto', rotulo: 'Título (opcional)', placeholder: 'Ex.: Apartamento 3 quartos na Asa Norte' },
        { nome: 'valor_estimado', tipo: 'texto', rotulo: 'Valor do negócio (R$, opcional)', placeholder: 'Ex.: 1.450.000,00' },
        { nome: 'comissao', tipo: 'texto', rotulo: 'Comissão deste negócio (%, opcional)', placeholder: 'Ex.: 5' },
        // Os dois campos de comissão (#282): informado o valor em reais, ele manda e o percentual é recalculado.
        { nome: 'comissao_valor', tipo: 'texto', rotulo: 'Comissão deste negócio (R$, opcional; se informada, vale esta)', placeholder: 'Ex.: 72.500,00' },
        { nome: 'imovel_id', tipo: 'selecao', rotulo: 'Imóvel (opcional)', valor: '', pesquisavel: true, opcoes: imoveis },
      ],
      'POST',
      '/negocios',
      (v) => ({ ...v, imovel_id: v.imovel_id ? Number(v.imovel_id) : null, contato_id: this.contatoId }),
      { gesto: this.vida },
    ).then((r) => {
      // O negócio que já nasce na Proposta pode abrir a negociação (gatilho `etapa_proposta`).
      const aviso = avisoDeEntrada((r as Linha | null)?.negociador_entrou);
      if (aviso) urbiVerso.notificar(aviso, 'info');
      if ((r as Linha | null)?.aviso === AVISO_PERCENTUAL_AJUSTADO) urbiVerso.notificar('O percentual da comissão foi ajustado ao valor em reais informado.', 'info');
      return this.depois(r);
    });
  }

  /** Abre o editor de valores (P04): os três campos com o que o negócio tem hoje. */
  private editarValores(n: Linha) {
    this.s.erroValores = null;
    this.s.rascunho = rascunhoDoNegocio(n);
    this.s.editando = Number(n.id);
  }

  private cancelarValores() {
    this.s.editando = null;
    this.s.rascunho = null;
    this.s.erroValores = null;
  }

  private digitarValor(campo: 'valor' | 'pct' | 'rs', texto: unknown) {
    if (!this.s.rascunho) return;
    this.s.rascunho = recalcularRascunho(this.s.rascunho, campo, typeof texto === 'string' ? texto : String(texto ?? ''));
  }

  /** Salvar do editor: só o que mudou (o valor do negócio e o campo de comissão editado). Recusa vira banner. */
  private async salvarValores() {
    const id = this.s.editando;
    const r = this.s.rascunho;
    if (!id || !r || this.s.salvandoValores) return;
    const corpo = corpoDoRascunho(r);
    if (!Object.keys(corpo).length) return this.cancelarValores();
    this.s.salvandoValores = true;
    this.s.erroValores = null;
    try {
      const salvo = await this.vida.esperar(enviar('PATCH', `/negocios/${id}`, corpo));
      if (salvo?.aviso === AVISO_PERCENTUAL_AJUSTADO) urbiVerso.notificar('O percentual da comissão foi ajustado ao valor em reais informado.', 'info');
      this.cancelarValores();
      await this.carregar();
    } catch (e) {
      if (this.vida.encerrado(e)) return;
      this.s.erroValores = mensagemDeErro(e);
    } finally {
      if (this.vida.vivo()) this.s.salvandoValores = false;
    }
  }

  /** O editor de valores dentro do cartão do negócio (P04-Cliente-negocio-edicao). */
  private editorDeValores() {
    const r = this.s.rascunho!;
    return html`<urbi-stack>
      <urbi-prosa papel="secao">Editar valores</urbi-prosa>
      ${this.s.erroValores ? html`<urbi-banner variante="erro">${this.s.erroValores}</urbi-banner>` : nothing}
      <urbi-grid min="140px">
        <urbi-input label="Valor do negócio (R$)" valor=${r.valor} placeholder="1.450.000,00" @urbi:input-change=${(e: CustomEvent) => this.digitarValor('valor', e.detail?.valor)}></urbi-input>
        <urbi-input label="Comissão deste negócio (%)" valor=${r.pct} placeholder="5" @urbi:input-change=${(e: CustomEvent) => this.digitarValor('pct', e.detail?.valor)}></urbi-input>
        <urbi-input label="Comissão deste negócio (R$)" valor=${r.rs} placeholder="72.500,00" @urbi:input-change=${(e: CustomEvent) => this.digitarValor('rs', e.detail?.valor)}></urbi-input>
      </urbi-grid>
      <urbi-prosa papel="secundario">A comissão deste negócio é uma estimativa sua. O app não decide valor nem desconto.</urbi-prosa>
      <urbi-linha>
        <urbi-botao ?carregando=${this.s.salvandoValores} @click=${() => void this.salvarValores()}>Salvar</urbi-botao>
        <urbi-botao variante="secundario" ?desabilitado=${this.s.salvandoValores} @click=${() => this.cancelarValores()}>Cancelar</urbi-botao>
      </urbi-linha>
    </urbi-stack>`;
  }

  private moverEtapa(negocio: Linha) {
    return this.calado(() => this.moverEtapaNaConta(negocio));
  }

  private async moverEtapaNaConta(negocio: Linha) {
    const etapas = this.s.etapas.filter((e) => e.pipeline === negocio.pipeline && e.ativa);
    // Recusado (#187): o formulário reabre com a etapa e o motivo escolhidos e a frase do erro.
    const r = await formularioQueSalva({
      titulo: 'Mudar etapa',
      campos: [
        { nome: 'etapa_id', tipo: 'selecao', rotulo: 'Etapa', valor: String(negocio.etapa_id), opcoes: etapas.map((e) => ({ valor: String(e.id), rotulo: e.nome })) },
        { nome: 'motivo_perda', tipo: 'selecao', rotulo: 'Motivo, se perdido', opcoes: opcoes(ROTULO_MOTIVO_PERDA) },
      ],
      gesto: this.vida,
      aviso: null,
      salvar: (v) => enviar('PATCH', `/negocios/${negocio.id}`, { etapa_id: Number(v.etapa_id), motivo_perda: v.motivo_perda || undefined }),
    });
    if (!r || !this.vida.vivo()) return;
    const aviso = avisoDeEntrada(r?.negociador_entrou);
    if (aviso) urbiVerso.notificar(aviso, 'info');
    await this.carregar();
  }

  /** "Agendar": a janela da Nova tarefa com este cliente já escolhido e também com o tipo Visita. Criada, a ficha relê pelo aviso (`ouvir`). */
  private novaAtividade() {
    if (!this.vida.vivo()) return;
    void abrirNovaTarefa({ contato: { id: this.contatoId, nome: String(this.s.ficha?.contato.nome ?? '') }, naFicha: true });
  }

  private retornoVisita(a: Linha) {
    const v = this.s.ficha!.visitas.find((x: Linha) => x.atividade_id === a.id);
    void formularioEnviar(
      'Retorno da visita',
      [
        { nome: 'nota', tipo: 'selecao', rotulo: 'O cliente gostou?', valor: v?.feedback_nota ? String(v.feedback_nota) : null,
          opcoes: [{ valor: '5', rotulo: '5 — adorou' }, { valor: '4', rotulo: '4 — gostou' }, { valor: '3', rotulo: '3 — mais ou menos' }, { valor: '2', rotulo: '2 — não gostou' }, { valor: '1', rotulo: '1 — descartou' }] },
        { nome: 'texto', tipo: 'texto_longo', rotulo: 'O que ele disse', valor: v?.feedback_texto ?? '' },
        { nome: 'compartilhar', tipo: 'booleano', rotulo: 'Pode compartilhar com o proprietário (sem o nome do cliente)', valor: v?.compartilhar_com_proprietario ?? true },
      ],
      'POST',
      `/visitas/${a.id}/feedback`,
      (x) => ({ ...x, nota: x.nota ? Number(x.nota) : null }),
      { gesto: this.vida },
    ).then((r) => this.depois(r));
  }

  private async concluir(a: Linha) {
    try {
      await this.vida.esperar(enviar('PATCH', `/atividades/${a.id}`, { status: 'feita' }));
      await this.carregar();
    } catch (e) {
      if (this.vida.encerrado(e)) return;
      await urbiVerso.alertar({ titulo: 'Não foi possível concluir', mensagem: mensagemDeErro(e), tipo: 'erro' });
    }
  }

  private consentimento(registrar: boolean) {
    return this.calado(() => this.consentimentoNaConta(registrar));
  }

  private async consentimentoNaConta(registrar: boolean) {
    const ok = await this.vida.esperar(urbiVerso.confirmar(
      registrar
        ? { titulo: 'Registrar consentimento', mensagem: 'O cliente autorizou receber mensagens suas e do seu atendimento automático?', rotuloConfirmar: 'Sim, autorizou' }
        : { titulo: 'Revogar consentimento', mensagem: 'A partir de agora ele só recebe mensagens que você enviar manualmente.', rotuloConfirmar: 'Revogar' },
    ));
    if (!ok) return;
    try {
      await this.vida.esperar(enviar('POST', `/contatos/${this.contatoId}/consentimento${registrar ? '' : '/revogar'}`, {}));
      await this.carregar();
    } catch (e) {
      if (this.vida.encerrado(e)) return;
      await urbiVerso.alertar({ titulo: 'Não foi possível salvar', mensagem: mensagemDeErro(e), tipo: 'erro' });
    }
  }

  private remover() {
    return this.calado(() => this.removerNaConta());
  }

  private async removerNaConta() {
    // Confirmado depois da troca de conta: nenhum PATCH sai (com o `X-Conta` da nova), nem alerta, nem navegação.
    const ok = await this.vida.esperar(urbiVerso.confirmar({ titulo: 'Remover contato', mensagem: 'O contato sai da sua lista. O histórico fica guardado.', rotuloConfirmar: 'Remover', perigo: true }));
    if (!ok) return;
    try {
      await this.vida.esperar(enviar('PATCH', `/contatos/${this.contatoId}/remover`, {}));
      // A lista recarrega sem ele, e a ficha fecha (sai o `?item=`).
      urbiVerso.navegarSub('/clientes');
    } catch (e) {
      if (this.vida.encerrado(e)) return;
      await urbiVerso.alertar({ titulo: 'Não foi possível remover', mensagem: mensagemDeErro(e), tipo: 'erro' });
    }
  }

  private abordagemFeita() {
    return this.calado(async () => {
      const a = this.s.ficha!.abordagem!;
      // Recusado (#187): o formulário reabre com o texto e a frase do erro.
      const r = await formularioQueSalva({
        titulo: 'Registrar abordagem',
        campos: [{ nome: 'texto', tipo: 'texto_longo', rotulo: 'O que você fez', valor: a.abordagem }],
        rotuloConfirmar: 'Registrar',
        gesto: this.vida,
        aviso: null,
        salvar: (v) => enviar('POST', `/abordagens/${this.contatoId}/feita`, { texto: v.texto }),
      });
      await this.depois(r);
    });
  }

  private async adiarAbordagem() {
    this.s.sugestao = null;
    await this.tentar('Não foi possível pular', () => enviar('POST', `/abordagens/${this.contatoId}/adiar`, {}));
  }

  /** Resumir (slot `assistente`): só mostrado, nunca gravado. */
  private async resumir() {
    this.s.resumindo = true;
    try {
      this.s.resumo = (await this.vida.esperar(enviar('POST', `/contatos/${this.contatoId}/resumo`, {}))).resumo;
    } catch (e) {
      if (this.vida.encerrado(e)) return;
      await urbiVerso.alertar({ titulo: 'Não foi possível resumir', mensagem: mensagemDeErro(e), tipo: 'erro' });
    } finally {
      if (this.vida.vivo()) this.s.resumindo = false;
    }
  }

  /**
   * Mensagem sugerida (slot `funil`): pela abordagem do playbook ou por um objetivo de um toque
   * (Apresentação, Retorno…). Sem IA, a rota devolve o texto do playbook ou o modelo do objetivo.
   * Sem abordagem (nenhum negócio aberto), começa pelo Retorno.
   */
  private async sugerir(objetivo = this.s.ficha?.abordagem ? 'playbook' : 'retorno') {
    if (this.s.sugerindo) return;
    this.s.sugerindo = true;
    try {
      const r = await this.vida.esperar(chamarApi(`/contatos/${this.contatoId}/mensagem-sugerida${objetivo === 'playbook' ? '' : `?objetivo=${objetivo}`}`));
      this.s.sugestao = { mensagem: r.mensagem, ia: !!r.ia, objetivo };
    } catch (e) {
      if (this.vida.encerrado(e)) return;
      await urbiVerso.alertar({ titulo: 'Não foi possível sugerir', mensagem: mensagemDeErro(e), tipo: 'erro' });
    } finally {
      if (this.vida.vivo()) this.s.sugerindo = false;
    }
  }

  private async copiar(texto: string) {
    const ok = await navigator.clipboard?.writeText(texto).then(() => true, () => false);
    if (!this.vida.vivo()) return;
    if (ok) urbiVerso.notificar('Mensagem copiada.', 'sucesso');
    else await urbiVerso.alertar({ titulo: 'Mensagem para copiar', mensagem: texto, tipo: 'info' });
  }

  /**
   * Fazer agora: abre o WhatsApp no próprio clique, antes de qualquer `await` (senão o navegador
   * bloqueia a janela), e registra a abordagem (uma linha na linha do tempo). Sem telefone, só copia.
   */
  private fazerAgora() {
    const texto = this.s.sugestao?.mensagem ?? this.s.ficha!.abordagem!.abordagem;
    const link = linkWhatsapp(this.s.ficha!.contato.telefone, texto);
    if (!link) {
      void this.copiar(texto);
      return;
    }
    window.open(link, '_blank', 'noopener');
    this.s.sugestao = null;
    void this.tentar('Não foi possível registrar a abordagem', async () => {
      await this.vida.esperar(enviar('POST', `/abordagens/${this.contatoId}/feita`, { canal: 'whatsapp', texto }));
      urbiVerso.notificar('Abordagem registrada.', 'sucesso');
    });
  }

  /** Virar tarefa: a próxima abordagem vira atividade na agenda, no prazo do playbook. */
  private async virarTarefa() {
    if (this.s.criandoTarefa) return;
    this.s.criandoTarefa = true;
    try {
      const corpo = tarefaDaAbordagem(this.s.ficha!.abordagem as Parameters<typeof tarefaDaAbordagem>[0], this.contatoId);
      await this.tentar('Não foi possível criar a tarefa', async () => {
        await this.vida.esperar(enviar('POST', '/atividades', corpo));
        urbiVerso.notificar(`Tarefa criada para ${dataHora(corpo.quando)}.`, 'sucesso');
      });
    } finally {
      if (this.vida.vivo()) this.s.criandoTarefa = false;
    }
  }

  /** Uma linha sob os chips: o motivo da temperatura e o último contato. */
  private linhaDoTopo(): string {
    const c = this.s.ficha!.contato;
    const partes = [temperaturaVisivel(c.papeis, c.temperatura) ? c.temperatura_motivo : null, `último contato ${c.ultimo_contato_em ? `em ${data(c.ultimo_contato_em)}` : 'nunca'}`].filter(Boolean);
    const texto = partes.join(' · ');
    return `${texto.charAt(0).toUpperCase()}${texto.slice(1)}.`;
  }

  /** Abre o WhatsApp do contato numa aba nova, sem mensagem pronta. */
  private abrirWhatsapp() {
    const link = linkWhatsapp(this.s.ficha!.contato.telefone, '');
    if (link) window.open(link, '_blank', 'noopener');
  }

  private async tentar(titulo: string, fn: () => Promise<unknown>) {
    // A conta já mudou: nenhum envio sai (iria com o `X-Conta` da nova).
    if (!this.vida.vivo()) return;
    try {
      await this.vida.esperar(fn());
      await this.carregar();
    } catch (e) {
      if (this.vida.encerrado(e)) return;
      await urbiVerso.alertar({ titulo, mensagem: mensagemDeErro(e), tipo: 'erro' });
    }
  }

  private registrarEnvio() {
    return this.calado(() => this.registrarEnvioNaConta());
  }

  private async registrarEnvioNaConta() {
    const imoveis = await this.opcoesImoveis();
    if (!this.vida.vivo()) return;
    // Recusado (#187): o formulário reabre com o que foi escolhido e a frase do erro.
    const r = await formularioQueSalva<Linha>({
      titulo: 'Registrar envio',
      mensagem: 'Anote o que você mandou ao cliente. Com um imóvel, o app prepara a mensagem para você colar no WhatsApp.',
      campos: [
        { nome: 'tipo', tipo: 'selecao', rotulo: 'O que mandou', valor: 'imovel', opcoes: [{ valor: 'imovel', rotulo: 'Imóvel' }, { valor: 'arquivo', rotulo: 'Arquivo' }, { valor: 'mensagem', rotulo: 'Mensagem' }, { valor: 'localizacao', rotulo: 'Localização' }] },
        { nome: 'imovel_id', tipo: 'selecao', rotulo: 'Imóvel', valor: '', pesquisavel: true, opcoes: imoveis },
        { nome: 'canal', tipo: 'selecao', rotulo: 'Por onde', valor: 'whatsapp', opcoes: [{ valor: 'whatsapp', rotulo: 'WhatsApp' }, { valor: 'email', rotulo: 'E-mail' }, { valor: 'presencial', rotulo: 'Pessoalmente' }] },
        { nome: 'descricao', tipo: 'texto', rotulo: 'Detalhe (opcional)' },
      ],
      rotuloConfirmar: 'Registrar',
      gesto: this.vida,
      aviso: null,
      salvar: (v) => enviar('POST', '/envios', { ...v, contato_id: this.contatoId, imovel_id: v.imovel_id ? Number(v.imovel_id) : null }),
    });
    if (!r || !this.vida.vivo()) return;
    try {
      await this.reler();
      if (r.mensagem) {
        const copiada = await this.vida.esperar(navigator.clipboard?.writeText(r.mensagem).then(() => true, () => false));
        if (copiada) urbiVerso.notificar('Envio registrado. A mensagem foi copiada: é só colar no WhatsApp.', 'sucesso');
        else await urbiVerso.alertar({ titulo: 'Mensagem pronta para colar', mensagem: r.mensagem, tipo: 'sucesso' });
      } else urbiVerso.notificar('Envio registrado.', 'sucesso');
    } catch (e) {
      // O envio já foi registrado: a falha aqui é da releitura ou da cópia, e o formulário não volta.
      if (this.vida.encerrado(e)) return;
      await urbiVerso.alertar({ titulo: 'Não foi possível atualizar a ficha', mensagem: mensagemDeErro(e), tipo: 'erro' });
    }
  }

  /** Imóvel e nota da visita, para a linha da agenda. */
  private visitaDe(a: Linha) {
    const v = this.s.ficha!.visitas.find((x: Linha) => x.atividade_id === a.id);
    return v ? ` · ${v.imovel_codigo ?? 'imóvel'}${v.feedback_nota ? ` · nota ${v.feedback_nota}/5` : ''}` : '';
  }

  private acao(rotulo: string, icone: string, fn: () => void) {
    return html`<span slot="acoes"><urbi-botao variante="fantasma" icone=${icone} ariaLabel=${rotulo} title=${rotulo} @click=${fn}></urbi-botao></span>`;
  }

  /** Abre o Assistente sobre este contato (spec 11.1: "perguntar ao Assistente sobre este cliente"). */
  private perguntarAssistente() {
    const c = this.s.ficha!.contato;
    abrirAssistenteSobre({ id: c.id, nome: c.nome });
  }


  /** Menu Mais do topo: o que não tem lugar fixo na ficha. */
  private menuMais() {
    const a = this.s.ficha!.abordagem;
    const itens = [
      { rotulo: 'Editar contato', icone: 'fa-solid fa-pen', fn: () => this.editar() },
      { rotulo: 'Perguntar ao Assistente', icone: 'fa-solid fa-comments', fn: () => this.perguntarAssistente() },
      ...(a
        ? [
            { rotulo: 'Registrar abordagem feita', icone: 'fa-solid fa-check', fn: () => void this.abordagemFeita() },
            { rotulo: 'Pular a abordagem', icone: 'fa-solid fa-forward', fn: () => void this.adiarAbordagem() },
          ]
        : []),
    ];
    return html`<urbi-dropdown flutuante>
      <urbi-botao slot="trigger" variante="secundario" icone="fa-solid fa-ellipsis">Mais</urbi-botao>
      <div slot="menu">
        ${itens.map((i) => html`<urbi-dropdown-item icone=${i.icone} @urbi:dropdown-select=${i.fn}>${i.rotulo}</urbi-dropdown-item>`)}
        <urbi-dropdown-item icone="fa-solid fa-trash" perigo @urbi:dropdown-select=${() => void this.remover()}>Remover contato</urbi-dropdown-item>
      </div>
    </urbi-dropdown>`;
  }

  /** Etapa do negócio em andamento (o primeiro aberto), para o chip do cabeçalho. */
  private etapaAtual() {
    const n = this.s.ficha!.negocios.find((x) => x.etapa_tipo !== 'ganho' && x.etapa_tipo !== 'perdido') ?? null;
    return n?.etapa_nome ? { nome: n.etapa_nome, tipo: n.etapa_tipo } : null;
  }

  /**
   * Cabeçalho da ficha (P04): avatar, nome, telefone, e-mail e papel; chips de temperatura, estado do
   * lead (#281; a etapa vai no `title`) e origem; Conversa (o WhatsApp do contato) e Resumir. Ligar, E-mail e o menu Mais ficam ao lado.
   */
  renderCabecalho() {
    const c = this.s.ficha!.contato;
    const temTelefone = !!linkWhatsapp(c.telefone, '-');
    const papeis = c.papeis.split(',').filter(Boolean).map((p: string) => ROTULO_PAPEL[p] ?? p).join(', ');
    return html`<urbi-card>
      <urbi-stack>
        <urbi-linha quebrar>
          <urbi-avatar nome=${c.nome} tamanho="48"></urbi-avatar>
          <urbi-stack>
            <urbi-prosa papel="titulo">${c.nome}</urbi-prosa>
            <urbi-prosa papel="secundario">${[formatarTelefone(c.telefone), c.email, papeis].filter(Boolean).join(' · ') || 'Sem telefone nem e-mail.'}</urbi-prosa>
          </urbi-stack>
        </urbi-linha>
        <urbi-linha quebrar>
          ${chip('temperatura', temperaturaVisivel(c.papeis, c.temperatura), c.temperatura_motivo)}
          ${this.s.ficha!.estado ? chip('estado', this.s.ficha!.estado, this.etapaAtual() ? `Etapa: ${this.etapaAtual()!.nome}` : null) : chip('etapa', this.etapaAtual())}
          ${chip('origem', c.origem_canal)}
        </urbi-linha>
        <urbi-prosa papel="secundario">${this.linhaDoTopo()}</urbi-prosa>
        <urbi-linha quebrar>
          <urbi-botao icone="fa-regular fa-comments" @click=${() => this.abrirConversa()}>Conversa</urbi-botao>
          <urbi-botao variante="secundario" icone="fa-solid fa-wand-magic-sparkles" ?carregando=${this.s.resumindo} ?desabilitado=${!this.s.ia.resumo}
            title=${this.s.iaSondada && !this.s.ia.resumo ? DICA_IA_INDISPONIVEL : nothing} @click=${() => this.resumir()}>Resumir</urbi-botao>
          ${temTelefone ? html`<urbi-botao variante="fantasma" icone="fa-brands fa-whatsapp" ariaLabel="WhatsApp" title="Abrir o WhatsApp" @click=${() => this.abrirWhatsapp()}></urbi-botao>` : ''}
          ${temTelefone ? html`<urbi-botao variante="fantasma" icone="fa-solid fa-phone" ariaLabel="Ligar" title="Ligar" href=${`tel:${String(c.telefone).replace(/[^\d+]/g, '')}`}></urbi-botao>` : ''}
          ${c.email ? html`<urbi-botao variante="fantasma" icone="fa-solid fa-envelope" ariaLabel="E-mail" title="E-mail" href=${`mailto:${c.email}`}></urbi-botao>` : ''}
          ${this.menuMais()}
        </urbi-linha>
        ${this.s.iaSondada && !this.s.ia.resumo ? html`<urbi-prosa papel="dica">${DICA_IA_INDISPONIVEL}: Resumir volta quando a IA for liberada; a Mensagem sugerida usa o texto do playbook.</urbi-prosa>` : ''}
        ${this.s.resumo
          ? html`<urbi-prosa papel="dica">${this.s.resumo}</urbi-prosa>
              <urbi-prosa papel="dica">Resumo feito pela IA agora, a partir do histórico; não fica gravado.</urbi-prosa>`
          : ''}
      </urbi-stack>
    </urbi-card>`;
  }

  /** Cadastro (aba Resumo): de onde veio, quando entrou, as observações e o consentimento. */
  private cartaoCadastro() {
    const { contato: c, consentimento, consentimento_declarado: declarado } = this.s.ficha!;
    return html`<urbi-card titulo="Cadastro" icone="fa-solid fa-id-card">
      ${this.acao('Editar contato', 'fa-solid fa-pen', () => this.editar())}
      <urbi-prosa papel="secundario">
        Chegou por ${rotuloChip('origem', c.origem_canal ?? '').rotulo || 'origem não informada'}${c.origem_campanha ? ` (campanha ${c.origem_campanha})` : ''} · cadastrado em ${data(c.criado_em)}${c.temperatura_autor === 'corretor' ? ' · temperatura marcada por você' : ''}
      </urbi-prosa>
      ${c.observacoes ? html`<urbi-prosa papel="dica" pre>${c.observacoes}</urbi-prosa>` : ''}
      <urbi-linha quebrar>
        ${consentimento
          ? html`<urbi-prosa>Consentimento registrado em ${dataHora(consentimento.aceito_em)} (${consentimento.canal}).</urbi-prosa>
              <urbi-botao variante="texto" @click=${() => this.consentimento(false)}>Revogar</urbi-botao>`
          : html`<urbi-prosa papel="dica">${declarado
                ? `Declarou consentimento no formulário da página em ${dataHora(declarado.aceito_em)}. Confirme com o cliente antes de registrar: até lá, a ficha não conta o consentimento.`
                : 'Sem consentimento registrado. Confirme com o cliente antes de mandar mensagens.'}</urbi-prosa>
              <urbi-botao variante="texto" @click=${() => this.consentimento(true)}>${declarado ? 'Confirmar' : 'Registrar'}</urbi-botao>`}
      </urbi-linha>
    </urbi-card>`;
  }

  /**
   * "Como chegou até você": só enquanto o cliente é novo (veio da Página e ainda não teve o primeiro contato).
   * Depois do primeiro contato a trilha sai da ficha e fica na linha do tempo. Só o que a ficha já sabe: o
   * formulário e o cadastro na hora pelo app; os passos do Porteiro e do Mensageiro entram com o registro das
   * ações dos agentes (B8, `acoes_agente`), que a ficha ainda não recebe.
   */
  private cartaoComoChegou() {
    const { contato: c, linha_do_tempo } = this.s.ficha!;
    if (c.origem_canal !== 'pagina' || c.primeiro_contato_em) return nothing;
    const recebido = linha_do_tempo.find((l: Linha) => l.tipo === 'lead.recebido');
    const passos = [
      { quem: 'Formulário da Página', texto: recebido ? `${recebido.resumo ?? 'Contato recebido'} · ${dataHora(recebido.ocorrido_em)}` : `Cadastrado em ${data(c.criado_em)}` },
      { quem: 'App · na hora, sem agente', texto: 'Cadastrou o cliente e criou a tarefa de responder.' },
    ];
    return html`<urbi-card titulo="Como chegou até você" icone="fa-solid fa-route">
      <urbi-lista separador .itens=${passos} .render_item=${(p: { quem: string; texto: string }) => html`<urbi-stack>
          <urbi-prosa>${p.quem}</urbi-prosa><urbi-prosa papel="secundario">${p.texto}</urbi-prosa>
        </urbi-stack>`}></urbi-lista>
    </urbi-card>`;
  }

  /** O que fazer agora: a abordagem do playbook, o passo combinado e a mensagem sugerida. */
  private cartaoProximoPasso(rotuloMensagem = 'Mensagem sugerida') {
    const { contato: c, abordagem: a } = this.s.ficha!;
    const temTelefone = !!linkWhatsapp(c.telefone, '-');
    return html`<urbi-card titulo="Próximo passo" icone="fa-solid fa-forward">
      ${this.acao('Combinar próximo passo', 'fa-solid fa-pen', () => this.proximoPasso())}
      ${a
        ? html`<urbi-linha quebrar alinhar="base">
              ${a.vencida ? html`<urbi-badge cor="alerta">Atrasada</urbi-badge>` : ''}
              <urbi-prosa>${a.abordagem}</urbi-prosa>
            </urbi-linha>
            <urbi-prosa papel="secundario">Por ${CANAL[a.canal_sugerido] ?? a.canal_sugerido}${a.vence_em ? ` até ${dataHora(a.vence_em)}` : ''} · ${a.etapa_nome}</urbi-prosa>`
        : c.proximo_passo
          ? ''
          : html`<urbi-prosa papel="dica">Nada combinado e nenhum negócio em andamento. Use o lápis para combinar o próximo passo.</urbi-prosa>`}
      ${c.proximo_passo ? html`<urbi-prosa papel="secundario">Combinado: ${c.proximo_passo}${c.proximo_passo_em ? ` · ${dataHora(c.proximo_passo_em)}` : ''}</urbi-prosa>` : ''}
      ${c.proximo_passo_cliente ? html`<urbi-prosa papel="dica">No portal do cliente: ${c.proximo_passo_cliente}</urbi-prosa>` : ''}
      ${this.s.sugestao
        ? html`<urbi-chips-atalho ativo=${this.s.sugestao.objetivo}
              .opcoes=${[...(a ? [{ id: 'playbook', rotulo: 'Pelo playbook' }] : []), ...Object.entries(OBJETIVOS_MENSAGEM).map(([id, rotulo]) => ({ id, rotulo }))]}
              @urbi:chip-atalho:click=${(e: CustomEvent) => void this.sugerir(e.detail.id)}></urbi-chips-atalho>
            <urbi-prosa pre>${this.s.sugestao.mensagem}</urbi-prosa>
            <urbi-prosa papel="dica">${this.s.sugestao.ia
              ? `Escrita pela IA a partir ${this.s.sugestao.objetivo === 'playbook' ? 'do playbook' : 'do objetivo'} e do histórico: revise antes de enviar.`
              : this.s.sugestao.objetivo === 'playbook' ? 'Texto do playbook (a IA da mensagem sugerida não está liberada).' : 'Modelo pronto (a IA da mensagem sugerida não está liberada): ajuste ao seu jeito.'}</urbi-prosa>
            <urbi-linha quebrar>
              <urbi-botao icone=${temTelefone ? 'fa-brands fa-whatsapp' : 'fa-solid fa-copy'} @click=${() => this.fazerAgora()}>${temTelefone ? 'Fazer agora' : 'Copiar texto'}</urbi-botao>
              ${temTelefone ? html`<urbi-botao variante="texto" @click=${() => this.copiar(this.s.sugestao!.mensagem)}>Copiar</urbi-botao>` : ''}
              <urbi-botao variante="texto" @click=${() => (this.s.sugestao = null)}>Fechar</urbi-botao>
            </urbi-linha>`
        : html`<urbi-linha quebrar>
            <urbi-botao icone="fa-solid fa-message" ?carregando=${this.s.sugerindo} @click=${() => this.sugerir()}>${rotuloMensagem}</urbi-botao>
            ${a ? html`<urbi-botao variante="secundario" icone="fa-solid fa-list-check" ?carregando=${this.s.criandoTarefa} @click=${() => this.virarTarefa()}>Virar tarefa</urbi-botao>` : ''}
          </urbi-linha>`}
    </urbi-card>`;
  }

  private cartaoNegocios() {
    const negocios = this.s.ficha!.negocios;
    return html`<urbi-card titulo="Negócios" icone="fa-solid fa-handshake">
      ${this.acao('Novo negócio', 'fa-solid fa-plus', () => void this.novoNegocio())}
      ${negocios.length
        ? html`<urbi-lista separador .itens=${negocios} .render_item=${(n: Linha) => html`<urbi-stack>
              <urbi-prosa>${n.titulo}</urbi-prosa>
              <urbi-linha justificar="entre" quebrar>
                <urbi-linha quebrar>
                  ${chip('etapa', n.etapa_nome ? { nome: n.etapa_nome, tipo: n.etapa_tipo } : null)}
                  <urbi-prosa papel="secundario" inline>${reais(n.valor_estimado_c)}${n.imovel_codigo ? ` · ${n.imovel_codigo}` : ''}</urbi-prosa>
                </urbi-linha>
                <urbi-linha>
                  ${this.s.editando === Number(n.id) ? nothing : html`<urbi-botao variante="texto" @click=${() => this.editarValores(n)}>Editar valores</urbi-botao>`}
                  <urbi-botao variante="texto" @click=${() => this.moverEtapa(n)}>Mudar etapa</urbi-botao>
                </urbi-linha>
              </urbi-linha>
              <urbi-prosa papel="secundario">${this.textoComissao(n)}</urbi-prosa>
              ${this.s.editando === Number(n.id) && this.s.rascunho ? this.editorDeValores() : nothing}
            </urbi-stack>`}></urbi-lista>`
        : html`<urbi-prosa papel="dica">Nenhum negócio. Abra um (+) quando o cliente quiser comprar ou vender.</urbi-prosa>`}
    </urbi-card>`;
  }

  /** "R$ 72.500 · 5%" ou null quando o negócio não tem comissão (nunca R$ 0, #282). */
  private valorDaComissao(n: Linha): string | null {
    if (!n.comissao_prevista_c) return null;
    const bp = fracaoEmBp(n.comissao_pct);
    return `${reaisCompactos(Number(n.comissao_prevista_c))}${bp !== null ? ` · ${bpEmTexto(bp)}%` : ''}`;
  }

  /** "Comissão deste negócio R$ 72.500 · 5%" ou a frase sem comissão (#384). */
  private textoComissao(n: Linha) {
    const v = this.valorDaComissao(n);
    return v ? `Comissão deste negócio ${v}` : 'Sem comissão neste negócio';
  }

  /**
   * Direita da aba Negócios (P04-Cliente-negocio-edicao): o negócio em edição (ou o primeiro em
   * andamento) com etapa, probabilidade, valor, comissão do negócio e imóvel, e o aviso de sigilo.
   */
  private cartaoNegocioContexto() {
    const negocios = this.s.ficha!.negocios;
    const n = negocios.find((x) => Number(x.id) === this.s.editando) ?? negocios.find((x) => x.etapa_tipo === 'aberta') ?? negocios[0];
    if (!n) return nothing;
    const etapa = this.s.etapas.find((e) => e.id === n.etapa_id);
    const prob = etapa?.probabilidade === null || etapa?.probabilidade === undefined ? null : Math.round(Number(etapa.probabilidade) * 100);
    const linhas: [string, string][] = [
      ['Etapa', n.etapa_nome ?? '—'],
      ['Probabilidade da etapa', prob === null ? '—' : `${prob}%`],
      ['Valor do negócio', n.valor_estimado_c ? reaisCompactos(Number(n.valor_estimado_c)) : '—'],
      ['Comissão deste negócio', this.valorDaComissao(n) ?? 'Sem comissão neste negócio'],
      ['Imóvel', n.imovel_codigo ? `${n.imovel_titulo ? `${n.imovel_titulo} · ` : ''}${n.imovel_codigo}` : '—'],
    ];
    return html`<urbi-card titulo="Negócio" icone="fa-solid fa-handshake">
      <urbi-lista separador .itens=${linhas} .render_item=${([r, v]: [string, string]) => html`<urbi-linha justificar="entre">
          <urbi-prosa papel="secundario" inline>${r}</urbi-prosa><urbi-prosa inline>${v}</urbi-prosa>
        </urbi-linha>`}></urbi-lista>
      <urbi-banner variante="info">A comissão fica só com você: não aparece para o cliente, na Página nem no portal.</urbi-banner>
    </urbi-card>`;
  }

  private cartaoAgenda() {
    const atividades = this.s.ficha!.atividades;
    const pendentes = atividades.filter((x) => x.status === 'pendente').sort((x, y) => String(x.quando).localeCompare(String(y.quando)));
    const passadas = atividades.filter((x) => x.status !== 'pendente');
    const linha = (x: Linha) => html`<urbi-linha justificar="entre" quebrar>
      <urbi-stack>
        <urbi-prosa>${ROTULO_TIPO_ATIVIDADE[x.tipo]}: ${x.titulo}</urbi-prosa>
        <urbi-prosa papel="dica">${dataHora(x.quando)}${x.local ? ` · ${x.local}` : ''}${this.visitaDe(x)}</urbi-prosa>
      </urbi-stack>
      <urbi-linha>
        ${this.s.ficha!.visitas.some((v: Linha) => v.atividade_id === x.id)
          ? html`<urbi-botao variante="texto" @click=${() => this.retornoVisita(x)}>Retorno</urbi-botao>`
          : ''}
        ${x.status === 'pendente'
          ? html`<urbi-botao variante="texto" @click=${() => this.concluir(x)}>Feito</urbi-botao>`
          : html`<urbi-badge>${STATUS_ATIVIDADE[x.status]}</urbi-badge>`}
      </urbi-linha>
    </urbi-linha>`;
    return html`<urbi-card titulo="Agenda" icone="fa-solid fa-calendar-day">
      ${this.acao('Agendar', 'fa-solid fa-plus', () => this.novaAtividade())}
      ${pendentes.length
        ? html`<urbi-lista separador .itens=${pendentes} .render_item=${linha}></urbi-lista>`
        : html`<urbi-prosa papel="dica">Nada marcado. Agende (+) uma ligação, visita ou reunião.</urbi-prosa>`}
      ${passadas.length ? html`<div slot="detalhe"><urbi-lista separador .itens=${passadas} .render_item=${linha}></urbi-lista></div>` : ''}
    </urbi-card>`;
  }

  /** Aba Linha do tempo (referência Follow Up Boss): tudo o que aconteceu, com Registrar contato no topo. */
  private cartaoHistorico() {
    const linha_do_tempo = this.s.ficha!.linha_do_tempo;
    return html`<urbi-card titulo="Linha do tempo" icone="fa-solid fa-clock-rotate-left">
      <urbi-linha quebrar>
        <urbi-botao variante="secundario" icone="fa-solid fa-comment" @click=${() => this.nota()}>Registrar contato</urbi-botao>
        <urbi-botao variante="secundario" icone="fa-solid fa-paper-plane" @click=${() => void this.registrarEnvio()}>Registrar envio</urbi-botao>
      </urbi-linha>
      ${linha_do_tempo.length
        ? html`<urbi-lista separador .itens=${linha_do_tempo} .render_item=${(l: Linha) => html`<urbi-prosa>${typeof l.dados?.texto === 'string' ? l.dados.texto : l.resumo}</urbi-prosa>
              <urbi-prosa papel="dica">${dataHora(l.ocorrido_em)} · ${l.autor_nome ?? 'sistema'}</urbi-prosa>`}></urbi-lista>`
        : html`<urbi-prosa papel="dica">Nada registrado ainda. Anote cada conversa em Registrar contato.</urbi-prosa>`}
    </urbi-card>`;
  }

  /**
   * A primeira abertura do link e os cliques. "Ainda não aberto" só onde há o que abrir: imóvel mandado a
   * distância com link rastreado (seleção, link do portal e envio sem imóvel nunca registram clique).
   */
  private aberturaDoEnvio(e: Linha) {
    const cliques = e.cliques ? ` · ${e.cliques} clique(s)` : '';
    if (e.primeiro_clique_em) return ` · aberto em ${dataHora(e.primeiro_clique_em)}${cliques}`;
    return cliques || (e.link_rastreado && e.imovel_id && e.canal !== 'presencial' ? ' · ainda não aberto' : '');
  }

  private cartaoEnvios() {
    return html`<urbi-card titulo="Enviados ao cliente" icone="fa-solid fa-paper-plane">
      ${this.acao('Registrar envio', 'fa-solid fa-plus', () => void this.registrarEnvio())}
      ${this.s.envios.length
        ? html`<urbi-lista separador .itens=${this.s.envios} .render_item=${(e: Linha) => html`<urbi-prosa>${e.imovel_codigo ? `${e.imovel_codigo}${e.imovel_titulo ? ` · ${e.imovel_titulo}` : ''}` : (e.descricao ?? e.tipo)}</urbi-prosa>
              <urbi-prosa papel="dica">${dataHora(e.enviado_em)} · ${e.canal}${this.aberturaDoEnvio(e)}</urbi-prosa>`}></urbi-lista>`
        : html`<urbi-prosa papel="dica">Nada registrado. Anote os imóveis e arquivos que mandar em Registrar envio: aqui aparecem os cliques.</urbi-prosa>`}
    </urbi-card>`;
  }


  /** Exportar (Privacidade): o CSV de contatos da conta, a rota que já existe (`GET /contatos/exportar`). */
  private async exportar() {
    try {
      const r = await this.vida.esperar(chamarFetch('/contatos/exportar'));
      if (!r.ok) throw new Error('A exportação falhou.');
      const url = URL.createObjectURL(await this.vida.esperar(r.blob()));
      const a = document.createElement('a');
      a.href = url;
      a.download = 'contatos.csv';
      a.click();
      URL.revokeObjectURL(url);
    } catch (e) {
      if (this.vida.encerrado(e)) return;
      await urbiVerso.alertar({ titulo: 'Não foi possível exportar', mensagem: mensagemDeErro(e), tipo: 'erro' });
    }
  }

  /** Centro: o cabeçalho e as abas. Falha sem ficha na tela vira o estado do B1 (404 = "Não encontrado"). */
  renderCentro() {
    const { ficha, falha } = this.s;
    if (!ficha) return falha ? estadoDaFalha(falha, () => void this.carregar()) : estadoTela('carregando');
    // Falha ao recarregar depois de uma ação mantém a ficha que já estava na tela.
    const aviso = falha ? estadoTela('erro', { mensagem: 'Não foi possível atualizar a ficha.', aoTentar: () => void this.carregar() }) : '';
    const aba = this.s.aba;
    // Aba Conversa: a cadeia de altura vai do hospedeiro da coluna ao compositor, todos com `[expandir]`
    // (o host `pc-ficha-contato-foco` pelo `preenche`, este stack, o `urbi-abas`, que se auto-declara, e
    // o `pc-conversa-painel`, slotado direto na aba), para o compositor ficar no rodapé da coluna e só as
    // mensagens rolarem (no computador; no mobile, ≤900px, o `[expandir]` volta à altura natural, o compositor
    // não fica fixo e quem rola é um ancestral: ui.md, "Política mobile do fill"). Nas outras abas, nenhum nível preenche: altura natural e a coluna rola.
    if (aba === 'conversa') {
      const c = this.s.ficha!.contato;
      return html`<urbi-stack expandir>
        ${aviso}
        ${this.renderCabecalho()}
        <urbi-abas formato-desktop="abas" .abas=${this.abasComContagem()} ativa=${aba} @urbi:aba-selecionar=${(e: CustomEvent) => this.escolherAba(e.detail?.id)}>
          <pc-conversa-painel slot="conversa" .contatoId=${c.id} .nome=${c.nome} @conversa-lida=${() => this.conversaLida()}></pc-conversa-painel>
        </urbi-abas>
      </urbi-stack>`;
    }
    return html`<urbi-stack>
      ${aviso}
      ${this.renderCabecalho()}
      <urbi-abas formato-desktop="abas" .abas=${this.abasComContagem()} ativa=${aba} @urbi:aba-selecionar=${(e: CustomEvent) => this.escolherAba(e.detail?.id)}>
        <urbi-stack slot=${aba}>${this.conteudoDaAba(aba)}</urbi-stack>
      </urbi-abas>
    </urbi-stack>`;
  }

  /** O centro preenche a coluna (aba Conversa com a ficha carregada): o host do centro declara `[expandir]`. */
  get preenche(): boolean {
    return !!this.s.ficha && this.s.aba === 'conversa';
  }

  /**
   * O servidor confirmou que a conversa foi marcada como lida (`PATCH .../lida` bem-sucedido, o painel
   * sobe `conversa-lida`): a aba perde a contagem sem recarregar a ficha. Se a marcação falhar, o evento
   * não sai e o número fica.
   */
  private conversaLida() {
    if (this.s.naoLidas) this.s.naoLidas = 0;
  }

  /** O conteúdo de D-92 distribuído nas abas; só a aba aberta é montada (a Conversa, em `renderCentro`). */
  private conteudoDaAba(aba: Exclude<AbaFicha, 'conversa'>) {
    const c = this.s.ficha!.contato;
    switch (aba) {
      case 'resumo':
        return html`${this.cartaoComoChegou()}${this.cartaoProximoPasso()}${this.cartaoCadastro()}`;
      case 'linha':
        return this.cartaoHistorico();
      case 'enviados':
        return this.cartaoEnvios();
      case 'negocios':
        return html`${this.cartaoNegocios()}${this.cartaoAgenda()}
          <pc-selecoes-cliente parte="selecoes" .contatoId=${c.id} .nome=${c.nome} @mudou=${() => this.carregar()}></pc-selecoes-cliente>
          <pc-negociacoes-do-cliente .contatoId=${c.id} .nome=${c.nome}></pc-negociacoes-do-cliente>`;
    }
  }

  /** Registrar proposta (P03): o fluxo de Nova proposta com o cliente já escolhido, e abre a negociação (P15). */
  private async registrarProposta() {
    const c = this.s.ficha!.contato;
    const n = await novaProposta({ id: c.id, nome: c.nome });
    if (n) abrirNegociacao(n);
  }

  /**
   * Direita do Funil (P03): o cliente do cartão escolhido. Temperatura com o motivo, a próxima
   * abordagem (com Mensagem sugerida e Fazer agora), os atalhos e o que foi enviado, com o clique.
   */
  renderFunil() {
    const { ficha, falha } = this.s;
    if (!ficha) return falha ? estadoDaFalha(falha, () => void this.carregar()) : estadoTela('carregando');
    const c = ficha.contato;
    const temperatura = temperaturaVisivel(c.papeis, c.temperatura);
    const abertos = ficha.negocios.filter((n) => n.etapa_tipo === 'aberta');
    const temTelefone = !!linkWhatsapp(c.telefone, '-');
    return html`<urbi-stack>
      <urbi-prosa papel="titulo">${c.nome}</urbi-prosa>
      <urbi-linha quebrar>
        ${chip('temperatura', temperatura)}
        ${abertos.map((n) => chip('etapa', n.etapa_nome ? { nome: n.etapa_nome, tipo: n.etapa_tipo } : null))}
      </urbi-linha>
      ${temperatura && c.temperatura_motivo
        ? html`<urbi-prosa papel="secundario">Por que ${rotuloChip('temperatura', temperatura).rotulo.toLowerCase()}: ${c.temperatura_motivo}.</urbi-prosa>`
        : ''}
      ${this.cartaoProximoPasso('Mensagem pronta')}
      <urbi-linha quebrar>
        <urbi-botao icone="fa-solid fa-hand-holding-dollar" @click=${() => void this.registrarProposta()}>Registrar proposta</urbi-botao>
        <urbi-botao variante="secundario" icone="fa-solid fa-wand-magic-sparkles" ?carregando=${this.s.resumindo} ?desabilitado=${!this.s.ia.resumo}
          title=${this.s.iaSondada && !this.s.ia.resumo ? DICA_IA_INDISPONIVEL : nothing} @click=${() => this.resumir()}>Resumir</urbi-botao>
        <urbi-botao variante="secundario" icone="fa-solid fa-list-check" ?carregando=${this.s.criandoTarefa} @click=${() => this.criarTarefa()}>Criar tarefa</urbi-botao>
        <urbi-botao variante="secundario" icone="fa-regular fa-comments" @click=${() => this.abrirConversa()}>Abrir conversa</urbi-botao>
        <urbi-botao variante="texto" icone="fa-solid fa-address-card" href=${urbiVerso.href(`/clientes?item=${c.id}`)}>Abrir ficha</urbi-botao>
      </urbi-linha>
      ${this.s.resumo ? html`<urbi-prosa papel="dica">${this.s.resumo}</urbi-prosa>` : ''}
      <urbi-card titulo="Enviados" icone="fa-solid fa-paper-plane">
        ${this.s.envios.length
          ? html`<urbi-lista separador .itens=${this.s.envios} .render_item=${(e: Linha) => html`<urbi-prosa>${e.imovel_codigo ? `${e.imovel_codigo}${e.imovel_titulo ? ` · ${e.imovel_titulo}` : ''}` : (e.descricao ?? e.tipo)}</urbi-prosa>
                <urbi-prosa papel="dica">${dataHora(e.enviado_em)} · ${e.primeiro_clique_em ? `aberto em ${dataHora(e.primeiro_clique_em)} · ${e.cliques} clique(s)` : 'ainda não aberto'}</urbi-prosa>`}></urbi-lista>`
          : html`<urbi-prosa papel="dica">Nada enviado ainda. Os envios registrados na ficha aparecem aqui, com a abertura e os cliques.</urbi-prosa>`}
      </urbi-card>
    </urbi-stack>`;
  }

  /** Direita: perfil de busca, portal do cliente (por token) e privacidade. */
  renderContexto() {
    const ficha = this.s.ficha;
    if (!ficha) return this.s.falha ? '' : estadoTela('carregando');
    const c = ficha.contato;
    const perfil = chipsDoPerfilBusca(c.perfil_busca);
    return html`<urbi-stack>
      ${this.s.aba === 'negocios' ? this.cartaoNegocioContexto() : nothing}
      <urbi-card titulo="Perfil de busca" icone="fa-solid fa-magnifying-glass-location">
        ${perfil.length
          ? html`<urbi-linha quebrar>${perfil.map((p) => html`<urbi-badge>${p}</urbi-badge>`)}</urbi-linha>`
          : html`<urbi-prosa papel="dica">Ainda sem perfil de busca: o que ele procura decide os imóveis que combinam e a seleção.</urbi-prosa>`}
        <urbi-linha>
          <urbi-botao variante="secundario" icone="fa-solid fa-pen" @click=${() => this.editarPerfil()}>Editar perfil</urbi-botao>
        </urbi-linha>
      </urbi-card>
      <pc-selecoes-cliente parte="portal" .contatoId=${c.id} .nome=${c.nome} @mudou=${() => this.carregar()}></pc-selecoes-cliente>
      <urbi-card titulo="Privacidade" icone="fa-solid fa-user-shield">
        <urbi-prosa papel="secundario">${ficha.consentimento ? `Consentimento registrado em ${data(ficha.consentimento.aceito_em)} (${ficha.consentimento.canal}).` : 'Sem consentimento registrado (veja Resumo › Cadastro).'} Exportar dados baixa a planilha dos seus contatos; Remover cliente tira este contato da lista, e o histórico fica guardado.</urbi-prosa>
        <urbi-linha quebrar>
          <urbi-botao variante="secundario" icone="fa-solid fa-file-export" @click=${() => this.exportar()}>Exportar dados</urbi-botao>
          <urbi-botao variante="texto" icone="fa-solid fa-trash" @click=${() => void this.remover()}>Remover cliente</urbi-botao>
        </urbi-linha>
      </urbi-card>
    </urbi-stack>`;
  }
}

/**
 * A ficha aberta: uma por vez, da conta ativa. Abrir outro contato (ou trocar de conta) cria outra, e
 * toda nova chegada também: sem coluna ouvindo, a visita anterior acabou e a ficha é lida de novo do
 * endereço (`?sugerir=1`, `?secao=`), como cada visita montando um elemento novo. As duas colunas da
 * MESMA visita (uma reconectando, a outra ainda ouvindo) seguem no mesmo estado.
 */
let aberta: { conta: number | null; ficha: FichaContato } | null = null;

export function fichaDe(contatoId: number): FichaContato {
  const conta = contaDeTrabalho();
  if (!aberta || aberta.conta !== conta || aberta.ficha.contatoId !== contatoId || !aberta.ficha.emUso) aberta = { conta, ficha: new FichaContato(contatoId) };
  return aberta.ficha;
}

/** Base das duas colunas: assina a ficha do contato e redesenha quando ela muda. */
abstract class ColunaDaFicha extends LitElement {
  @property({ type: Number }) contatoId = 0;
  protected ficha: FichaContato | null = null;
  private soltar?: () => void;

  connectedCallback() {
    super.connectedCallback();
    this.ficha = fichaDe(this.contatoId);
    this.soltar = this.ficha.ouvir(() => this.requestUpdate());
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this.soltar?.();
  }
}

/** Centro da ficha: abre (e relê) a ficha ao entrar. */
@customElement('pc-ficha-contato-foco')
export class PcFichaContatoFoco extends ColunaDaFicha {
  connectedCallback() {
    super.connectedCallback();
    this.ficha!.entrar();
    registrarEdicao(this, () => this.ficha?.editarPeloAtalho());
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    soltarEdicao(this);
  }

  // Aba Conversa: o host, slotado direto no `urbi-hospedeiro expandir` da coluna, declara `papel-fill` e
  // `[expandir]` (ui.md § Papéis de UI e política única de slot): o hospedeiro lhe dá a estrutura de coluna
  // e a altura toda. Nas outras abas, nenhum dos dois: altura natural, como sempre.
  willUpdate() {
    const preenche = this.ficha?.preenche ?? false;
    this.toggleAttribute('papel-fill', preenche);
    this.toggleAttribute('expandir', preenche);
  }

  render() {
    return this.ficha?.renderCentro() ?? nothing;
  }
}

/** Direita do Funil (P03): sem o centro da ficha na tela, é ela quem abre (e relê) a ficha. */
@customElement('pc-ficha-contato-funil')
export class PcFichaContatoFunil extends ColunaDaFicha {
  connectedCallback() {
    super.connectedCallback();
    this.ficha!.entrar();
  }

  render() {
    return this.ficha?.renderFunil() ?? nothing;
  }
}

/** Direita da ficha: perfil de busca, portal e privacidade, do mesmo estado do centro. */
@customElement('pc-ficha-contato-contexto')
export class PcFichaContatoContexto extends ColunaDaFicha {
  render() {
    return this.ficha?.renderContexto() ?? nothing;
  }
}
