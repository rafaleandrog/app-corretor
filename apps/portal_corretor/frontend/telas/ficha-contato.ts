import { LitElement, html, nothing } from 'lit';
import { customElement, property } from 'lit/decorators.js';
import { repeat } from 'lit/directives/repeat.js';
import type { UrbiVersoAPI } from '@urbiverso/sdk';
import { novaSelecao } from './selecoes-cliente.js';
import './ficha-contato-cartoes.js';
import { abrirNegociacao, novaProposta } from './negociacoes.js';
import { lembrarContato } from './assistente.js';
import { haQuanto } from '../../comum/conversas';
import { OBJETIVOS_MENSAGEM } from '../../comum/mensagens';
import { ROTULO_ESTADO, tarefaDaAbordagem, type EstadoLead } from '../../comum/funil';
import { avisoDeEntrada } from '../../comum/negociador-gatilhos';
import {
  AVISO_PERCENTUAL_AJUSTADO, bpEmTexto, chipsDoPerfilBusca, corpoDoRascunho, formatarTelefone, fracaoEmBp, oQueProcura, PAPEIS_NA_TELA, rascunhoDoNegocio,
  recalcularRascunho, reaisCompactos, temperaturaVisivel, type RascunhoValores,
} from '../../comum/crm';
import { linkWhatsapp } from '../../comum/pagina';
import { prazoCurto, type Prazo } from '../../comum/prazo';
import { instanteEscolhido, quandoCurto, quandoDaTarefa } from '../../comum/tarefa';
import { diaCivil, horaNoFuso } from '../../comum/fuso';
import { abaDaUrl, abaNaUrl, chamarApi, chamarFetch, chip, contaDeTrabalho, ContaTrocada, seNaoContaTrocada, enviar, filtrosDaUrl, filtrosNaUrl, formularioEnviar, formularioQueSalva, duplicataDeContato, gesto, mensagemDeErro, noCelular, opcoes, opcoesChip, recusaAoRemover, rotuloChip, ROTULO_MOTIVO_PERDA, ROTULO_PAPEL, ROTULO_TIPO_ATIVIDADE, lerPreparandoFunil, type Acao, type Gesto } from '../apoio.js';
import type { AcaoCabecalho, Cabecalho } from '../cabecalho.js';
import { DICA_IA_INDISPONIVEL, estadoDaFalha, estadoErro, estadoTela } from '../estados.js';
import { registrarEdicao, soltarEdicao } from '../atalhos.js';
import './conversa-painel.js';
import { contatoDoEndereco, enderecoDaConversaNaFicha } from '../enderecos.js';
import { irParaComQuery } from '../criar.js';
import { fusoDaConta } from '../recursos.js';
import { abrirNovaTarefa, abrirNovaVisita } from './nova-atividade.js';
import { anunciarAtividade, TAREFA_CRIADA } from './agenda.js';
import {
  CHEGOU, diaPorExtenso, FILTROS_ATIVIDADE, grupoDoRegistro, hora, icone, linha, linhaDaAtividade, lista, menu, miniatura, noEnter, par, pares, porDia,
  procuraCurta, quemFez, rodape, tituloDoDia, type FiltroAtividade,
} from './ficha-contato-pecas.js';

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

/** As seis abas da ficha (rodada 5, D-164). Só a aba aberta é montada. */
export const ABAS_FICHA = [
  { id: 'geral', label: 'Visão geral' },
  { id: 'atividade', label: 'Atividade' },
  { id: 'imoveis', label: 'Imóveis' },
  { id: 'negocio', label: 'Negócio' },
  { id: 'conversa', label: 'Conversa' },
  { id: 'dados', label: 'Dados' },
] as const;
type AbaFicha = (typeof ABAS_FICHA)[number]['id'];
export const ABA_PADRAO: AbaFicha = 'geral';
/** Os nomes de antes da rodada 5: link guardado e notificação antiga abrem a aba que ficou com o assunto. */
const APELIDOS: Record<string, AbaFicha> = { resumo: 'geral', linha: 'atividade', enviados: 'imoveis', negocios: 'negocio', negociacao: 'negocio' };
/** A aba fica em `?secao=` (a `?aba=` é de outras telas), e sobrevive a recarregar. */
const OPCOES_SECAO = { chave: 'secao' };
export const secaoDaFicha = (): AbaFicha => {
  const aba = abaDaUrl([ABA_PADRAO, ...ABAS_FICHA.map((a) => a.id).filter((a) => a !== ABA_PADRAO), ...Object.keys(APELIDOS)], OPCOES_SECAO);
  return APELIDOS[aba] ?? (aba as AbaFicha);
};

/** Quantos registros a aba Atividade mostra de início, e quantos entram a cada "Mostrar atividades mais antigas". */
const POR_VEZ = 15;
/** O que `GET /contatos/:id` devolve da linha do tempo. */
const TETO_LINHA_DO_TEMPO = 50;
const REACAO: Record<string, { rotulo: string; cor: string }> = {
  gostei: { rotulo: 'Gostou', cor: 'sucesso' }, nao_gostei: { rotulo: 'Não gostou', cor: 'erro' },
  quero_visitar: { rotulo: 'Quer visitar', cor: 'info' }, conversar_preco: { rotulo: 'Quer falar do preço', cor: 'alerta' },
};
const CANAL_ENVIO: Record<string, string> = { whatsapp: 'pelo WhatsApp', email: 'por e-mail', presencial: 'pessoalmente' };

/**
 * A negociação que espera a decisão do corretor (`aguardando_corretor`, o recorte de "Precisa de você"; a `ativa` que
 * ele conduz não espera decisão). Mais de uma: a que vence antes; sem prazo, a mais recente (a ordem da rota).
 */
export function negociacaoEsperando(linhas: Linha[] | null): Linha | null {
  const prazoDe = (n: Linha) => (n.proposta_vale_ate ? new Date(n.proposta_vale_ate).getTime() : Number.MAX_SAFE_INTEGER);
  return (linhas ?? []).filter((n) => n.estado === 'aguardando_corretor').sort((a, b) => prazoDe(a) - prazoDe(b))[0] ?? null;
}

/** O prazo curto; o que já passou diz também quando era: "atrasado, era 03/12, 9h". */
function prazoComData(iso: string | null | undefined, fuso?: string): Prazo | null {
  return iso ? prazoCurto(iso, { fuso, vencido: `atrasado, era ${quandoCurto(new Date(iso), new Date(), fuso)}` }) : null;
}

/** "5 de dezembro, 9h30", no fuso da conta. */
const diaEHora = (iso: string) => `${diaPorExtenso(iso, fusoDaConta())}, ${hora(iso, fusoDaConta())}`;

/** O dia e a hora do formulário, no fuso da conta, em ISO. Sem dia: vazio. Sem hora: 9h. Aceita "9:30", "9h" e "9h30"; fora disso, recusa e o formulário reabre. */
function instanteDoFormulario(dia: unknown, hora: unknown, fuso?: string): string {
  if (typeof dia !== 'string' || !dia) return '';
  const texto = String(hora ?? '').trim().replace(/^(\d{1,2})h(\d{2})?$/, (_t, h, m) => `${h}:${m ?? '00'}`);
  const quando = instanteEscolhido(dia, texto || '09:00', fuso);
  if (!quando) throw new Error('Escreva a hora como 09:00.');
  return quando.toISOString();
}

interface EstadoFicha {
  ficha: Ficha | null;
  envios: Linha[];
  /** Os envios não abriram: a aba Imóveis diz, em vez de parecer vazia. */
  falhaEnvios: boolean;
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
  /** Aba Atividade: o que está sendo escrito, o filtro e quantos registros aparecem. */
  nota: string;
  erroNota: string | null;
  filtro: FiltroAtividade;
  mostrar: number;
  /** Tarefa rápida (N3). */
  tarefa: string;
  erroTarefa: string | null;
  /** Atividades marcadas como feitas com o envio em voo. */
  concluindo: ReadonlySet<number>;
  /** O imóvel cujo envio está em voo. */
  enviando: number | null;
  /** Avançam quando a ficha grava o que os cartões que leem a própria rota mostram. */
  versaoCombinam: number;
  versaoSelecoes: number;
  /** As negociações do cliente: uma leitura só, para o Próximo passo e o cartão Negociação. `null`: ainda não lidas, ou a leitura falhou. */
  negociacoes: Linha[] | null;
  falhaNegociacoes: boolean;
  /** A reação mais recente do cliente a cada imóvel, das seleções. */
  reacoes: ReadonlyMap<number, string>;
}

// Ficha do cliente (rodada 5, #458; `specs/telas/rodada5/ROTEIRO.md` § 3.4): a faixa de resumo e as seis abas na
// principal; na lateral, o Próximo passo (o destaque, que no celular abre a tela), as Tarefas e o Contato. São três
// elementos (`pc-ficha-contato-foco`, `-passo` e `-contexto`) que leem o MESMO estado: esta classe carrega uma vez,
// faz as ações e avisa os três para redesenhar. Uma ficha por vez: a da conta e do contato abertos (`fichaDe`).
export class FichaContato {
  private ouvintes = new Set<() => void>();
  /** Estado da ficha: toda escrita avisa os elementos dela. */
  readonly s: EstadoFicha;
  /** `?sugerir=1` (Hoje e Funil): carrega a mensagem sugerida uma vez, e só com abordagem. */
  private sugerirDaUrl = filtrosDaUrl().get('sugerir') === '1';
  /** Só a leitura mais recente grava (a carga e a releitura do aviso de atividade podem se sobrepor). */
  private pedidoCarga = 0;
  private sondada = false;
  /** A conta em que a ficha nasceu (`fichaDe` cria outra a cada conta, issue #144). */
  private readonly naConta = gesto();
  /**
   * O gesto da visita: vale enquanto a conta é a mesma e este cliente está na tela. Toda continuação passa por
   * `vida.esperar`: trocada a conta ou o cliente em qualquer await (diálogo aberto, carga, envio em voo), termina em
   * silêncio, sem nova escrita, cópia, aviso, janela nem navegação sobre a ficha de outro. O que já foi gravado fica.
   */
  readonly vida: Gesto = {
    vivo: () => this.naConta.vivo() && this.naTela,
    esperar: async <T>(passo: T | PromiseLike<T>): Promise<T> => {
      const r = await this.naConta.esperar(passo).catch((e) => {
        throw this.naTela ? e : new ContaTrocada();
      });
      if (!this.naTela) throw new ContaTrocada();
      return r;
    },
    encerrado: (e) => this.naConta.encerrado(e) || !this.naTela,
  };

  constructor(readonly contatoId: number) {
    const avisar = () => this.ouvintes.forEach((f) => f());
    const inicial: EstadoFicha = {
      ficha: null, envios: [], falhaEnvios: false, etapas: [], falha: null, ia: { resumo: false, mensagem: false }, iaSondada: false,
      resumo: null, resumindo: false, sugestao: null, sugerindo: false, criandoTarefa: false, naoLidas: 0,
      editando: null, rascunho: null, salvandoValores: false, erroValores: null,
      nota: '', erroNota: null, filtro: 'tudo', mostrar: POR_VEZ, tarefa: '', erroTarefa: null, concluindo: new Set(),
      enviando: null, versaoCombinam: 0, versaoSelecoes: 0, negociacoes: null, falhaNegociacoes: false, reacoes: new Map(),
      aba: secaoDaFicha(),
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

  /** Este cliente está na tela, nesta ficha ou na que a substituiu (os três elementos recriados, como ao girar o celular). */
  private get naTela(): boolean {
    return aberta?.ficha.contatoId === this.contatoId && aberta.ficha.emUso;
  }

  /** A ficha deste cliente que vale agora: esta, ou a que a substituiu (como ao girar o celular). */
  private get atual(): FichaContato {
    return aberta?.ficha.contatoId === this.contatoId ? aberta.ficha : this;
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

  /** As abas; a Conversa leva a contagem das não lidas. */
  private abasComContagem() {
    return ABAS_FICHA.map((a) => ({ id: a.id, label: a.id === 'conversa' && this.s.naoLidas ? `${a.label} ${this.s.naoLidas}` : a.label }));
  }

  /** O que o cliente procura (aba Dados e Imóveis que combinam), gravado em `perfil_busca` (`PATCH /contatos/:id`). */
  private editarPerfil() {
    const p = (this.s.ficha!.contato.perfil_busca ?? {}) as Record<string, unknown>;
    const lista = (v: unknown) => (Array.isArray(v) ? v.map(String).join(', ') : typeof v === 'string' ? v : '');
    const reaisDe = (c: unknown) => (typeof c === 'number' && c > 0 ? Math.round(c / 100) : null);
    const numero = (v: unknown) => (typeof v === 'number' && v > 0 ? v : null);
    void formularioEnviar(
      'O que procura',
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
      { gesto: this.vida, rotuloConfirmar: 'Salvar' },
    ).then((r) => {
      if (r && this.vida.vivo()) this.atual.s.versaoCombinam++;
      return this.depois(r);
    });
  }

  /** Conversa do cliente: abre a aba Conversa da ficha (abrir não cria a conversa; ela nasce em "Iniciar conversa"). */
  private abrirConversa() {
    // Já na página deste cliente (pela Lista ou pelo Funil): só a aba troca, e o endereço conserva a visão e os filtros.
    if (contatoDoEndereco(urbiVerso.subRota(), window.location.search) === this.contatoId) this.escolherAba('conversa');
    else irParaComQuery(enderecoDaConversaNaFicha(this.contatoId));
  }

  private pedidoNegociacoes = 0;
  /** As negociações, com a falha só delas. A leitura mais recente vale; a que falhou não deixa dado velho na tela. */
  private async lerNegociacoes() {
    const pedido = ++this.pedidoNegociacoes;
    this.s.falhaNegociacoes = false;
    try {
      const r = await this.vida.esperar(chamarApi(`/negociacoes?contato_id=${this.contatoId}&por_pagina=50`));
      if (pedido === this.pedidoNegociacoes) this.s.negociacoes = r?.dados ?? [];
    } catch (e) {
      if (this.vida.encerrado(e) || pedido !== this.pedidoNegociacoes) return;
      this.s.negociacoes = null;
      this.s.falhaNegociacoes = true;
    }
  }

  async carregar(): Promise<void> {
    // Substituída com um gesto em voo: quem relê é a ficha que está na tela.
    if (aberta && aberta.ficha !== this && this.vida.vivo()) return aberta.ficha.carregar();
    const pedido = ++this.pedidoCarga;
    this.s.falha = null;
    if (this.sugerirDaUrl) filtrosNaUrl(filtrosDaUrl(), {}, ['sugerir']);
    try {
      const [ficha, etapas, envios, conversa] = await this.vida.esperar(Promise.all([
        chamarApi(`/contatos/${this.contatoId}`),
        // Só a ficha é indispensável. As etapas servem a "Mudar etapa", que as relê se faltarem; os envios, a um cartão.
        lerPreparandoFunil('/funil/etapas').catch(() => null),
        chamarApi(`/envios?contato_id=${this.contatoId}`).catch(() => null),
        // Idem a contagem da aba Conversa (este GET não grava nada): sem ela a aba abre sem número.
        chamarApi(`/conversas?contato_id=${this.contatoId}`).catch(() => null),
        // Junto da ficha, para a ação principal do Próximo passo não trocar debaixo do dedo.
        this.lerNegociacoes(),
      ]));
      if (pedido !== this.pedidoCarga) return;
      // Quem gasta o `?sugerir=1` é a leitura que vale: a que perdeu a vez não o leva embora.
      const sugerirAgora = this.sugerirDaUrl;
      this.sugerirDaUrl = false;
      this.s.ficha = ficha;
      // Contato em foco: o Assistente aberto nesta ficha e a Nova visita do Criar já vêm com ele.
      // Só a ficha que ainda é a aberta: resposta tardia de outro contato não toma o foco.
      if (this.ativa) lembrarContato({ id: ficha.contato.id, nome: ficha.contato.nome });
      if (etapas) this.s.etapas = etapas.etapas ?? [];
      this.s.falhaEnvios = !envios;
      if (envios) this.s.envios = envios.dados ?? [];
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

  /** E (11.0.6): Editar o cadastro, se a ficha já carregou. */
  editarPeloAtalho() {
    if (this.s.ficha) this.editar();
  }

  private editar() {
    const c = this.s.ficha!.contato;
    // Na tela, só comprador e proprietário (spec 15.9, S11); outro papel que veio da planilha fica.
    const papeis: string[] = c.papeis.split(',').filter(Boolean);
    const outros = papeis.filter((p) => !(PAPEIS_NA_TELA as readonly string[]).includes(p));
    void formularioEnviar(
      'Editar o cadastro',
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
    // O mesmo fuso ao abrir e ao gravar: o da conta, como no cartão.
    const fuso = fusoDaConta();
    void formularioEnviar(
      'Próximo passo',
      [
        { nome: 'proximo_passo', tipo: 'texto', rotulo: 'O que fazer', valor: c.proximo_passo ?? '', placeholder: 'Ex.: ligar para combinar visita' },
        { nome: 'dia', tipo: 'data', rotulo: 'Dia', valor: quando ? diaCivil(quando, fuso) : null },
        { nome: 'hora', tipo: 'texto', rotulo: 'Hora (opcional)', valor: quando ? horaNoFuso(quando, fuso) : '', placeholder: '09:00' },
        {
          nome: 'proximo_passo_cliente', tipo: 'texto', rotulo: 'Para o cliente (opcional, aparece no topo do portal)', valor: c.proximo_passo_cliente ?? '',
          placeholder: 'Ex.: visita sábado às 10h (até 120 letras)',
        },
      ],
      'PATCH',
      `/contatos/${c.id}`,
      (v) => ({ proximo_passo: v.proximo_passo, proximo_passo_em: instanteDoFormulario(v.dia, v.hora, fuso), proximo_passo_cliente: v.proximo_passo_cliente ?? '' }),
      { gesto: this.vida },
    ).then((r) => this.depois(r));
  }

  /** "Registrar um contato, e Enter" (aba Atividade): a nota entra na linha do tempo. Recusada, o texto fica no campo. */
  private async registrarNota() {
    const texto = this.s.nota.trim();
    if (!texto || this.gravandoNota || !this.vida.vivo()) return;
    this.gravandoNota = true;
    this.s.erroNota = null;
    try {
      await this.vida.esperar(enviar('POST', `/contatos/${this.contatoId}/notas`, { texto }));
      // O que foi digitado com o envio em voo fica.
      if (this.s.nota.trim() === texto) this.s.nota = '';
      await this.carregar();
    } catch (e) {
      if (!this.vida.encerrado(e)) this.s.erroNota = mensagemDeErro(e);
    } finally {
      this.gravandoNota = false;
    }
  }
  private gravandoNota = false;

  /** "Nova tarefa, e Enter" (N3, D-168): hoje às 18h ou, passada a hora, amanhã às 9h; o aviso diz para quando ficou. */
  private async tarefaRapida() {
    const titulo = this.s.tarefa.trim();
    if (!titulo || this.gravandoTarefa || !this.vida.vivo()) return;
    this.gravandoTarefa = true;
    this.s.erroTarefa = null;
    const fuso = fusoDaConta();
    const quando = quandoDaTarefa('hoje', new Date(), fuso);
    try {
      // Só a conta: criada, as outras telas ficam sabendo mesmo que o corretor já tenha saído deste cliente.
      const criada = await this.naConta.esperar(enviar('POST', '/atividades', { tipo: 'tarefa', titulo, quando: quando.toISOString(), contato_id: this.contatoId }));
      if (this.s.tarefa.trim() === titulo) this.s.tarefa = '';
      if (this.vida.vivo()) urbiVerso.notificar(`Tarefa criada para ${quandoCurto(quando, new Date(), fuso)}.`, 'sucesso');
      // A ficha relê por este aviso (`ouvir`), como as outras telas que mostram atividades.
      anunciarAtividade(criada);
    } catch (e) {
      if (!this.vida.encerrado(e)) this.s.erroTarefa = mensagemDeErro(e);
    } finally {
      this.gravandoTarefa = false;
    }
  }
  private gravandoTarefa = false;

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
      if (!this.vida.vivo()) return;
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
    const etapas = await this.etapasDo(negocio);
    if (!etapas.length) return;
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

  /** As etapas ativas do funil do negócio; se a leitura delas falhou na abertura, lê de novo agora. */
  private async etapasDo(negocio: Linha): Promise<Linha[]> {
    const ativas = () => this.s.etapas.filter((e) => e.pipeline === negocio.pipeline && e.ativa);
    if (ativas().length) return ativas();
    try {
      this.s.etapas = (await this.vida.esperar(lerPreparandoFunil('/funil/etapas'))).etapas ?? [];
    } catch (e) {
      if (this.vida.encerrado(e)) return [];
      await urbiVerso.alertar({ titulo: 'Não foi possível ler as etapas', mensagem: mensagemDeErro(e), tipo: 'erro' });
    }
    return ativas();
  }

  /** "Marcar como perdido": o motivo e a etapa de perda do funil, a mesma gravação do quadro e de "Mudar etapa". */
  private marcarPerdido(negocio: Linha) {
    return this.calado(async () => {
      const etapa = (await this.etapasDo(negocio)).find((e) => e.tipo === 'perdida');
      if (!this.vida.vivo()) return;
      if (!etapa) {
        // Sem etapa nenhuma, `etapasDo` já disse o que houve.
        if (this.s.etapas.length) await urbiVerso.alertar({ titulo: 'Este funil não tem etapa de perda', mensagem: 'Ative a etapa de perda do funil para marcar o negócio como perdido.', tipo: 'alerta' });
        return;
      }
      const r = await formularioQueSalva({
        titulo: 'Por que perdeu?',
        campos: [{ nome: 'motivo', tipo: 'selecao', rotulo: 'Motivo', obrigatorio: true, opcoes: opcoes(ROTULO_MOTIVO_PERDA) }],
        rotuloConfirmar: 'Marcar como perdido',
        gesto: this.vida,
        aviso: null,
        salvar: (v) => enviar('PATCH', `/negocios/${negocio.id}`, { etapa_id: etapa.id, motivo_perda: String(v.motivo) }),
      });
      await this.depois(r);
    });
  }

  /** Ação do cabeçalho sobre o negócio: com um só em andamento, já nele; com mais, a aba Negócio, dizendo onde (`onde`) escolher qual. */
  private noNegocio(fn: (n: Linha) => unknown, onde: string) {
    const abertos = this.abertos();
    if (abertos.length === 1) return void fn(abertos[0]);
    this.escolherAba('negocio');
    if (abertos.length) urbiVerso.notificar(`São ${abertos.length} negócios em andamento. Na aba Negócio, use ${onde} no cartão do negócio certo.`, 'info');
  }

  /** Quem é o cliente, para as janelas que nascem com ele escolhido. */
  private get quem() {
    return { id: this.contatoId, nome: String(this.s.ficha?.contato.nome ?? '') };
  }

  /** "Marcar visita": a janela Nova visita com este cliente. Criada, a ficha relê pelo aviso (`ouvir`). */
  private marcarVisita() {
    if (this.vida.vivo()) void abrirNovaVisita({ contato: this.quem });
  }

  /** "Enviar uma seleção de imóveis", do cabeçalho: o mesmo fluxo de "Nova seleção" da aba Imóveis. */
  private async enviarSelecao() {
    if (this.enviandoSelecao || !this.vida.vivo()) return;
    this.enviandoSelecao = true;
    try {
      await novaSelecao(this.vida, this.quem, {
        criada: async () => {
          await this.reler();
          this.atual.s.versaoSelecoes++;
          this.atual.s.versaoCombinam++;
        },
      });
    } finally {
      this.enviandoSelecao = false;
    }
  }
  private enviandoSelecao = false;

  /** "Nova proposta" (cartão Negociação): criada, abre a negociação. Cancelada ou recusada, pode já ter aberto o negócio: a ficha relê sempre. */
  private async proposta() {
    const id = await novaProposta(this.quem);
    if (!this.vida.vivo()) return;
    void this.carregar();
    if (id) abrirNegociacao(id);
  }

  /** "Agendar": a janela da Nova tarefa com este cliente já escolhido e também com o tipo Visita. Criada, a ficha relê pelo aviso (`ouvir`). */
  private novaAtividade() {
    if (!this.vida.vivo()) return;
    void abrirNovaTarefa({ contato: this.quem, naFicha: true });
  }

  private retornoVisita(a: Linha) {
    const v = this.s.ficha!.visitas.find((x: Linha) => x.atividade_id === a.id);
    void formularioEnviar(
      'Retorno da visita',
      [
        { nome: 'nota', tipo: 'selecao', rotulo: 'O cliente gostou?', valor: v?.feedback_nota ? String(v.feedback_nota) : null,
          opcoes: [{ valor: '5', rotulo: '5 — adorou' }, { valor: '4', rotulo: '4 — gostou' }, { valor: '3', rotulo: '3 — mais ou menos' }, { valor: '2', rotulo: '2 — não gostou' }, { valor: '1', rotulo: '1 — descartou' }] },
        { nome: 'texto', tipo: 'texto_longo', rotulo: 'O que ele disse', valor: v?.feedback_texto ?? '' },
        // Visita marcada sem imóvel não tem proprietário.
        ...(v ? [{ nome: 'compartilhar', tipo: 'booleano' as const, rotulo: 'Pode compartilhar com o proprietário (sem o nome do cliente)', valor: v.compartilhar_com_proprietario ?? true }] : []),
      ],
      'POST',
      `/visitas/${a.id}/feedback`,
      (x) => ({ ...x, nota: x.nota ? Number(x.nota) : null }),
      { gesto: this.vida },
    ).then((r) => this.depois(r));
  }

  private async concluir(a: Linha) {
    const id = Number(a.id);
    if (this.s.concluindo.has(id)) return;
    this.s.concluindo = new Set([...this.s.concluindo, id]);
    try {
      await this.vida.esperar(enviar('PATCH', `/atividades/${a.id}`, { status: 'feita' }));
      await this.carregar();
    } catch (e) {
      if (this.vida.encerrado(e)) return;
      await urbiVerso.alertar({ titulo: 'Não foi possível concluir', mensagem: mensagemDeErro(e), tipo: 'erro' });
    } finally {
      // Recusada, a caixa desmarca; aceita, a tarefa já saiu da lista.
      this.s.concluindo = new Set([...this.s.concluindo].filter((x) => x !== id));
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
    const ok = await this.vida.esperar(urbiVerso.confirmar({ titulo: 'Remover contato', mensagem: 'O contato sai da sua lista. As atividades por fazer são canceladas, a conversa é arquivada, as decisões pendentes sobre ele são encerradas, e o portal e as seleções dele param de abrir. O histórico fica guardado.', rotuloConfirmar: 'Remover', perigo: true }));
    if (!ok) return;
    try {
      await this.vida.esperar(enviar('PATCH', `/contatos/${this.contatoId}/remover`, {}));
      // A lista recarrega sem ele, e a ficha fecha (sai o `?item=`).
      urbiVerso.navegarSub('/clientes');
      // As atividades dele foram canceladas junto (#493): Início e agenda releem.
      anunciarAtividade(null);
    } catch (e) {
      if (this.vida.encerrado(e)) return;
      const negociacao = await recusaAoRemover(e);
      if (negociacao && this.vida.vivo()) abrirNegociacao(negociacao);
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
        urbiVerso.notificar(`Tarefa criada para ${quandoCurto(new Date(corpo.quando), new Date(), fusoDaConta())}.`, 'sucesso');
      });
    } finally {
      if (this.vida.vivo()) this.s.criandoTarefa = false;
    }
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
    if (r && this.vida.vivo()) await this.depoisDoEnvio(r);
  }

  /** "Enviar", num imóvel que combina: registra o envio pelo WhatsApp e copia a mensagem, como "Registrar envio". */
  private async enviarImovel(imovelId: number) {
    if (this.s.enviando !== null || !this.vida.vivo()) return;
    this.s.enviando = imovelId;
    try {
      const r = await this.vida.esperar(enviar('POST', '/envios', { contato_id: this.contatoId, tipo: 'imovel', imovel_id: imovelId, canal: 'whatsapp' }));
      await this.depoisDoEnvio(r);
    } catch (e) {
      if (this.vida.encerrado(e)) return;
      await urbiVerso.alertar({ titulo: 'Não foi possível enviar', mensagem: mensagemDeErro(e), tipo: 'erro' });
    } finally {
      // Também com o cliente fora da tela: a ficha que voltar para ele não herda um envio que já terminou.
      this.s.enviando = null;
      if (this.atual.s.enviando === imovelId) this.atual.s.enviando = null;
    }
  }

  private async depoisDoEnvio(r: Linha) {
    try {
      await this.reler();
      this.atual.s.versaoCombinam++;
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

  /** Os negócios em andamento, o que mudou de etapa por último na frente (o mesmo critério do estado do lead). */
  private abertos(): Linha[] {
    return (this.s.ficha?.negocios ?? []).filter((n) => n.etapa_tipo === 'aberta').sort((a, b) => String(b.etapa_desde ?? '').localeCompare(String(a.etapa_desde ?? '')));
  }

  private ehVisita = (a: Linha) => a.tipo === 'visita' || this.s.ficha!.visitas.some((v) => v.atividade_id === a.id);
  private visitaDe = (a: Linha) => this.s.ficha!.visitas.find((v) => v.atividade_id === a.id) ?? null;
  private pendentes(): Linha[] {
    return this.s.ficha!.atividades.filter((a) => a.status === 'pendente').sort((x, y) => String(x.quando).localeCompare(String(y.quando)));
  }

  private proximaVisita(): Linha | null {
    const agora = Date.now();
    return this.pendentes().find((a) => this.ehVisita(a) && new Date(a.quando).getTime() >= agora) ?? null;
  }

  private acao(rotulo: string, icone: string, fn: () => void) {
    return html`<span slot="acoes"><urbi-botao variante="fantasma" icone=${icone} ariaLabel=${rotulo} title=${rotulo} @click=${fn}></urbi-botao></span>`;
  }

  // ---------- Cabeçalho ----------

  /** "Quente · em atendimento · chegou pelo Instagram · último contato há 2 h". */
  private frase(): string {
    const { contato: c, estado } = this.s.ficha!;
    const temperatura = temperaturaVisivel(c.papeis, c.temperatura);
    const partes = [
      temperatura ? rotuloChip('temperatura', temperatura).rotulo.toLowerCase() : '',
      estado ? (ROTULO_ESTADO[estado as EstadoLead] ?? estado).toLowerCase() : '',
      CHEGOU[c.origem_canal] ? `chegou ${CHEGOU[c.origem_canal]}` : '',
      c.ultimo_contato_em ? `último contato ${haQuanto(c.ultimo_contato_em)}` : 'sem contato ainda',
    ].filter(Boolean).join(' · ');
    return partes.charAt(0).toUpperCase() + partes.slice(1);
  }

  /** Ligar e Mandar um e-mail, com o telefone e o e-mail do cadastro de agora. */
  private abrirContato(por: 'tel' | 'mailto') {
    const { telefone, email } = this.s.ficha!.contato;
    const destino = por === 'tel' ? String(telefone ?? '').replace(/[^\d+]/g, '') : email;
    if (destino) window.open(`${por}:${destino}`, '_self');
  }

  /**
   * O nome, a frase, "Mensagem" (a aba Conversa) e o menu com o que se faz com o cliente de qualquer aba. O app só
   * redesenha o cabeçalho quando o texto dele muda: toda ação lê a ficha no clique, nunca o `c` daqui.
   */
  cabecalho(): Pick<Cabecalho, 'titulo' | 'subtitulo' | 'acoes'> {
    const c = this.s.ficha!.contato;
    const temTelefone = !!linkWhatsapp(c.telefone, '-');
    const emAndamento = this.abertos().length > 0;
    const itens: (Acao | false)[] = [
      temTelefone && { rotulo: 'Ligar', icone: 'fa-solid fa-phone', aoEscolher: () => this.abrirContato('tel') },
      temTelefone && { rotulo: 'Abrir o WhatsApp', icone: 'fa-brands fa-whatsapp', aoEscolher: () => this.abrirWhatsapp() },
      !!c.email && { rotulo: 'Mandar um e-mail', icone: 'fa-solid fa-envelope', aoEscolher: () => this.abrirContato('mailto') },
      { rotulo: 'Marcar visita', icone: 'fa-solid fa-calendar-plus', aoEscolher: () => this.marcarVisita() },
      { rotulo: 'Enviar uma seleção de imóveis', icone: 'fa-solid fa-share-nodes', aoEscolher: () => void this.enviarSelecao() },
      emAndamento && { rotulo: 'Mudar de etapa', icone: 'fa-solid fa-arrow-right-arrow-left', aoEscolher: () => this.noNegocio((n) => this.moverEtapa(n), '"Mudar etapa"') },
      { rotulo: 'Editar o cadastro', icone: 'fa-solid fa-pen', aoEscolher: () => this.editar() },
      emAndamento && { rotulo: 'Marcar como perdido', icone: 'fa-solid fa-ban', perigo: true, aoEscolher: () => this.noNegocio((n) => this.marcarPerdido(n), '"Marcar como perdido", no menu ⋯,') },
    ];
    const noMenu = itens.filter((a): a is Acao => !!a).map((a): AcaoCabecalho => ({ ...a, noMenu: true }));
    return { titulo: c.nome, subtitulo: this.frase(), acoes: [{ rotulo: 'Mensagem', icone: 'fa-brands fa-whatsapp', aoEscolher: () => this.abrirConversa() }, ...noMenu] };
  }

  // ---------- Principal ----------

  /** Etapa, o que procura, imóvel em foco e próxima visita; traço quando não há. */
  private faixa() {
    const { contato: c, estado, visitas } = this.s.ficha!;
    const n = this.abertos()[0];
    const visita = this.proximaVisita();
    const daVisita = visita ? this.visitaDe(visita) : null;
    // O negócio só traz o código do imóvel; o título vem da visita ou do envio do mesmo imóvel, quando há.
    const titulo = n?.imovel_id ? [...visitas, ...this.s.envios].find((x) => Number(x.imovel_id) === Number(n.imovel_id) && x.imovel_titulo)?.imovel_titulo : null;
    const quando = prazoCurto(visita?.quando, { fuso: fusoDaConta() })?.texto;
    const celulas: [string, string][] = [
      ['Etapa', n?.etapa_nome ?? (estado ? (ROTULO_ESTADO[estado as EstadoLead] ?? estado) : '—')],
      ['O que procura', procuraCurta(c.perfil_busca, chipsDoPerfilBusca(c.perfil_busca))],
      ['Imóvel em foco', titulo ?? n?.imovel_codigo ?? daVisita?.imovel_titulo ?? daVisita?.imovel_codigo ?? '—'],
      ['Próxima visita', quando ? quando.charAt(0).toUpperCase() + quando.slice(1) : '—'],
    ];
    return html`<urbi-grid min="180px" sem-expandir>${celulas.map(([r, v]) => html`<urbi-kpi formato="texto" rotulo=${r} valor=${v}></urbi-kpi>`)}</urbi-grid>`;
  }

  /**
   * "Como chegou até você": só enquanto o cliente é novo (veio da Página e ainda não teve o primeiro contato).
   * Depois do primeiro contato a trilha sai da ficha e fica na Atividade. Só o que a ficha já sabe: o
   * formulário e o cadastro na hora pelo app; os passos do Porteiro e do Mensageiro entram com o registro das
   * ações dos agentes (B8, `acoes_agente`), que a ficha ainda não recebe.
   */
  private cartaoComoChegou() {
    const { contato: c, linha_do_tempo } = this.s.ficha!;
    if (c.origem_canal !== 'pagina' || c.primeiro_contato_em) return nothing;
    const recebido = linha_do_tempo.find((l: Linha) => l.tipo === 'lead.recebido');
    const passos = [
      { quem: 'Formulário da Página', icone: 'fa-solid fa-globe', texto: recebido ? `${recebido.resumo ?? 'Contato recebido'} · ${diaEHora(recebido.ocorrido_em)}` : `Cadastrado em ${diaPorExtenso(c.criado_em, fusoDaConta())}` },
      { quem: 'App · na hora, sem agente', icone: 'fa-solid fa-clock-rotate-left', texto: 'Cadastrou o cliente e criou a tarefa de responder.' },
    ];
    return html`<urbi-card titulo="Como chegou até você" icone="fa-solid fa-route">
      ${lista(passos, (p) => linha({ inicio: icone(p.icone), titulo: p.quem, apoio: p.texto }))}
    </urbi-card>`;
  }

  /** O que já se sabe do cliente, tudo gravado; o resumo da IA é feito na hora e não fica. */
  private cartaoResumo() {
    const c = this.s.ficha!.contato;
    const temperatura = temperaturaVisivel(c.papeis, c.temperatura);
    const selos = chipsDoPerfilBusca(c.perfil_busca);
    const porQue = [c.temperatura_motivo, c.temperatura_autor === 'corretor' ? 'marcada por você' : ''].filter(Boolean).join(' · ');
    return html`<urbi-card titulo="Resumo" icone="fa-regular fa-note-sticky">
      <urbi-prosa papel=${c.observacoes ? nothing : 'secundario'} pre>${c.observacoes || 'Nenhuma observação no cadastro.'}</urbi-prosa>
      ${temperatura ? html`<urbi-linha alinhar="centro" quebrar>${chip('temperatura', temperatura)}${porQue ? html`<urbi-prosa papel="secundario" inline>${porQue}</urbi-prosa>` : nothing}</urbi-linha>` : nothing}
      ${selos.length ? html`<urbi-linha quebrar>${selos.map((p) => html`<urbi-badge>${p}</urbi-badge>`)}</urbi-linha>` : nothing}
      ${this.s.resumo
        ? html`<urbi-prosa pre>${this.s.resumo}</urbi-prosa>
            <urbi-prosa papel="dica">Resumo feito pela IA agora, a partir do histórico; não fica gravado.</urbi-prosa>`
        : nothing}
      <urbi-linha alinhar="centro" quebrar>
        <urbi-botao variante="texto" icone="fa-solid fa-wand-magic-sparkles" ?carregando=${this.s.resumindo} ?desabilitado=${!this.s.ia.resumo}
          title=${this.s.iaSondada && !this.s.ia.resumo ? DICA_IA_INDISPONIVEL : nothing} @click=${() => this.resumir()}>Resumir com IA</urbi-botao>
        ${this.s.iaSondada && !this.s.ia.resumo ? html`<urbi-prosa papel="dica" inline>${DICA_IA_INDISPONIVEL}: volta quando a IA for liberada.</urbi-prosa>` : nothing}
      </urbi-linha>
    </urbi-card>`;
  }

  /** Imóveis que combinam: três na Visão geral, a lista inteira na aba Imóveis. */
  private combinam(resumido: boolean) {
    return html`<pc-ficha-combinam .vida=${this.vida} .contatoId=${this.contatoId} ?resumido=${resumido} .versao=${this.s.versaoCombinam} .enviando=${this.s.enviando}
      @enviar=${(e: CustomEvent<{ id: number }>) => void this.enviarImovel(Number(e.detail.id))}
      @editar-perfil=${() => this.editarPerfil()} @ver-todos=${() => this.escolherAba('imoveis')}></pc-ficha-combinam>`;
  }

  private registro = (comDia: boolean) => (l: Linha) => {
    const { contato, atividades } = this.s.ficha!;
    const autor = quemFez(l, { cliente: contato.nome, eu: Number(urbiVerso.usuario()?.id) || null, atividades });
    const fuso = fusoDaConta();
    const dia = tituloDoDia(l.ocorrido_em, fuso);
    return linhaDaAtividade(l, autor, comDia ? `${dia.charAt(0).toLowerCase()}${dia.slice(1)}, ${hora(l.ocorrido_em, fuso)}` : hora(l.ocorrido_em, fuso));
  };

  private cartaoUltimas() {
    const ultimas = this.s.ficha!.linha_do_tempo.slice(0, 3);
    return html`<urbi-card titulo="Últimas atividades" icone="fa-solid fa-clock-rotate-left">
      ${ultimas.length ? lista(ultimas, this.registro(true)) : html`<urbi-prosa papel="secundario">Nada registrado ainda.</urbi-prosa>`}
      ${rodape('Ver toda a atividade', () => this.escolherAba('atividade'))}
    </urbi-card>`;
  }

  /** Aba Atividade: registrar com Enter, uma fileira de tipos e os dias, do mais novo para o mais antigo. */
  private abaAtividade() {
    const { linha_do_tempo: todos, atividades } = this.s.ficha!;
    const { filtro, mostrar } = this.s;
    const fuso = fusoDaConta();
    const doTipo = filtro === 'tudo' ? todos : todos.filter((l) => grupoDoRegistro(l, atividades) === filtro);
    return html`
      <urbi-input label="Registrar um contato" icone="fa-solid fa-pen" placeholder="Escreva o que aconteceu, e Enter" valor=${this.s.nota} erro=${this.s.erroNota ?? ''}
        @urbi:input-change=${(e: CustomEvent) => (this.s.nota = String(e.detail?.valor ?? ''))} @keydown=${noEnter(() => void this.registrarNota())}></urbi-input>
      <urbi-chips-atalho .opcoes=${FILTROS_ATIVIDADE.map((f) => ({ ...f }))} ativo=${filtro}
        @urbi:chip-atalho:click=${(e: CustomEvent) => {
          this.s.mostrar = POR_VEZ;
          this.s.filtro = e.detail.id as FiltroAtividade;
        }}></urbi-chips-atalho>
      ${doTipo.length
        ? porDia(doTipo.slice(0, mostrar), fuso).map((d) => html`<urbi-card titulo=${tituloDoDia(d.itens[0].ocorrido_em, fuso)}>${lista(d.itens, this.registro(false))}</urbi-card>`)
        : filtro === 'propostas'
          ? html`<urbi-card><urbi-prosa papel="secundario">Nenhuma proposta feita pelo portal entre os registros mais recentes. As ofertas que você registra ficam na aba Negócio.</urbi-prosa>
              ${rodape('Ver na aba Negócio', () => this.escolherAba('negocio'))}</urbi-card>`
          : html`<urbi-card><urbi-prosa papel="secundario">${todos.length ? 'Nada deste tipo entre os registros mais recentes.' : 'Nada registrado ainda. Anote cada conversa no campo acima.'}</urbi-prosa></urbi-card>`}
      ${doTipo.length > mostrar
        ? rodape('Mostrar atividades mais antigas', () => (this.s.mostrar += POR_VEZ))
        : todos.length >= TETO_LINHA_DO_TEMPO
          ? html`<urbi-prosa papel="dica">A ficha mostra os ${TETO_LINHA_DO_TEMPO} registros mais recentes.</urbi-prosa>`
          : nothing}`;
  }

  // ---------- Próximo passo (o destaque) ----------

  /** A mensagem sugerida aberta: os objetivos de um toque, o texto e o envio. */
  private sugestaoAberta(sugestao: Sugestao, haDecisao: boolean) {
    const { contato: c, abordagem: a } = this.s.ficha!;
    const temTelefone = !!linkWhatsapp(c.telefone, '-');
    return html`<urbi-chips-atalho ativo=${sugestao.objetivo}
        .opcoes=${[...(a ? [{ id: 'playbook', rotulo: 'Pelo playbook' }] : []), ...Object.entries(OBJETIVOS_MENSAGEM).map(([id, rotulo]) => ({ id, rotulo }))]}
        @urbi:chip-atalho:click=${(e: CustomEvent) => void this.sugerir(e.detail.id)}></urbi-chips-atalho>
      <urbi-prosa pre>${sugestao.mensagem}</urbi-prosa>
      <urbi-prosa papel="dica">${sugestao.ia
        ? `Escrita pela IA a partir ${sugestao.objetivo === 'playbook' ? 'do playbook' : 'do objetivo'} e do histórico: revise antes de enviar.`
        : sugestao.objetivo === 'playbook' ? 'Texto do playbook (a IA da mensagem sugerida não está liberada).' : 'Modelo pronto (a IA da mensagem sugerida não está liberada): ajuste ao seu jeito.'}</urbi-prosa>
      <urbi-linha quebrar>
        <urbi-botao variante=${haDecisao ? 'secundario' : nothing} icone=${temTelefone ? 'fa-brands fa-whatsapp' : 'fa-solid fa-copy'} @click=${() => this.fazerAgora()}>${temTelefone ? 'Fazer agora' : 'Copiar texto'}</urbi-botao>
        ${temTelefone ? html`<urbi-botao variante="texto" @click=${() => this.copiar(sugestao.mensagem)}>Copiar</urbi-botao>` : nothing}
        <urbi-botao variante="texto" @click=${() => (this.s.sugestao = null)}>Fechar</urbi-botao>
      </urbi-linha>`;
  }

  /** A decisão que falta: uma frase com a oferta, se houver, e o prazo da última proposta. O motivo a ficha não sabe, e não diz. */
  private decisaoPendente(n: Linha) {
    const imovel = n.imovel_titulo ?? n.imovel_codigo ?? n.codigo;
    const prazo = prazoCurto(n.proposta_vale_ate, { fuso: fusoDaConta() });
    const oferta = n.ultima_oferta_c ? `, com a última oferta em ${reaisCompactos(Number(n.ultima_oferta_c))}` : '';
    return html`<urbi-prosa>A negociação${imovel ? ` de ${imovel}` : ''} espera a sua decisão${oferta}.</urbi-prosa>
      ${prazo ? html`<urbi-prosa papel=${prazo.quando === 'vencido' ? 'alerta' : 'secundario'}>${prazo.quando === 'vencido' ? 'A última proposta já venceu' : `A última proposta vale até ${prazo.texto}`}</urbi-prosa>` : nothing}`;
  }

  /**
   * O que fazer agora, com o prazo e a ação. Aparece só aqui. Vem primeiro a negociação que espera a decisão do
   * corretor; sem ela (ou sem conseguir ler as negociações), a abordagem do playbook ou o que foi combinado. O que
   * perde o botão para o "Decidir" continua no menu ⋯, e a abordagem e o combinado, em texto.
   */
  renderPasso() {
    if (!this.s.ficha) return nothing;
    const { contato: c, abordagem: a } = this.s.ficha;
    const { sugestao } = this.s;
    const fuso = fusoDaConta();
    const decisao = negociacaoEsperando(this.s.negociacoes);
    // Só a data também é um combinado: a fila do Início e o filtro "Retorno vencido" cobram o cliente por ela.
    const passo = c.proximo_passo || (c.proximo_passo_em ? 'Próximo passo combinado' : '');
    const passoRotulado = c.proximo_passo ? `Combinado: ${passo}` : passo;
    const nada = !a && !passo;
    const combinado = prazoComData(c.proximo_passo_em, fuso);
    const prazo = a ? prazoComData(a.vence_em, fuso) : combinado;
    const venceu = prazo?.quando === 'vencido';
    const atrasado = !!a?.vencida || venceu;
    const quando = venceu ? prazo.texto.replace(/^a/, 'A') : atrasado ? 'Atrasado' : prazo ? `Até ${prazo.texto}` : '';
    const detalhe = a ? [quando, `por ${CANAL[a.canal_sugerido] ?? a.canal_sugerido}`, `etapa ${a.etapa_nome}`].filter(Boolean).join(' · ') : quando;
    const doMenu: (Acao | false)[] = [
      (!nada || !!decisao || !!sugestao) && { rotulo: 'Combinar próximo passo', icone: 'fa-solid fa-pen', aoEscolher: () => this.proximoPasso() },
      (nada || !!decisao) && { rotulo: 'Mensagem sugerida', icone: 'fa-solid fa-message', aoEscolher: () => void this.sugerir() },
      !!a && { rotulo: 'Fiz', icone: 'fa-solid fa-check', aoEscolher: () => void this.abordagemFeita() },
      !!a && { rotulo: 'Virar tarefa', icone: 'fa-solid fa-list-check', aoEscolher: () => void this.virarTarefa() },
      !!a && (!!decisao || !!sugestao) && { rotulo: 'Adiar', icone: 'fa-solid fa-clock', aoEscolher: () => void this.adiarAbordagem() },
    ];
    const abordagemOuCombinado = decisao
      ? nada
        ? nothing
        : html`<urbi-prosa papel=${atrasado ? 'alerta' : 'secundario'}>${[a ? `Abordagem: ${a.abordagem}` : passoRotulado, detalhe].filter(Boolean).join(' · ')}</urbi-prosa>`
      : html`<urbi-prosa papel=${nada ? 'secundario' : nothing}>${a?.abordagem || passo || (this.abertos().length ? 'Nada combinado.' : 'Nada combinado e nenhum negócio em andamento.')}</urbi-prosa>
          ${detalhe ? html`<urbi-prosa papel=${atrasado ? 'alerta' : 'secundario'}>${detalhe}</urbi-prosa>` : nothing}`;
    return html`<urbi-card titulo="Próximo passo" icone="fa-solid fa-forward">
      <span slot="acoes">${menu('Mais ações do próximo passo', doMenu.filter((x): x is Acao => !!x))}</span>
      ${decisao ? this.decisaoPendente(decisao) : nothing}
      ${abordagemOuCombinado}
      ${a && passo ? html`<urbi-prosa papel="secundario">${passoRotulado}${combinado ? ` · ${combinado.texto}` : ''}</urbi-prosa>` : nothing}
      ${c.proximo_passo_cliente ? html`<urbi-prosa papel="dica">No portal do cliente: ${c.proximo_passo_cliente}</urbi-prosa>` : nothing}
      ${decisao ? html`<urbi-linha quebrar><urbi-botao icone="fa-solid fa-scale-balanced" @click=${() => abrirNegociacao(Number(decisao.id))}>Decidir</urbi-botao></urbi-linha>` : nothing}
      ${sugestao
        ? this.sugestaoAberta(sugestao, !!decisao)
        : decisao
          ? nothing
          : html`<urbi-linha quebrar>
              ${nada
                ? html`<urbi-botao icone="fa-solid fa-pen" @click=${() => this.proximoPasso()}>Combinar próximo passo</urbi-botao>`
                : html`<urbi-botao icone="fa-solid fa-message" ?carregando=${this.s.sugerindo} @click=${() => this.sugerir()}>Mensagem sugerida</urbi-botao>`}
              ${a ? html`<urbi-botao variante="fantasma" title="Pula esta abordagem e volta depois" @click=${() => void this.adiarAbordagem()}>Adiar</urbi-botao>` : nothing}
            </urbi-linha>`}
      ${this.s.falhaNegociacoes
        ? html`<urbi-linha alinhar="centro" quebrar>
            <urbi-prosa papel="secundario">Não deu para conferir se há negociação esperando a sua decisão.</urbi-prosa>
            <urbi-botao variante="texto" @click=${() => void this.lerNegociacoes()}>Tentar de novo</urbi-botao>
          </urbi-linha>`
        : nothing}
    </urbi-card>`;
  }

  // ---------- Aba Negócio ----------

  /** Um cartão por negócio: a etapa, os valores e o editor. "Novo negócio" fica no rodapé do último. */
  private cartoesDeNegocio() {
    const negocios = this.s.ficha!.negocios;
    const novo = rodape('Novo negócio', () => void this.novoNegocio());
    if (!negocios.length) {
      return html`<urbi-card titulo="Negócio" icone="fa-solid fa-handshake">
        <urbi-prosa papel="secundario">Nenhum negócio. Abra um quando o cliente quiser comprar ou vender.</urbi-prosa>${novo}
      </urbi-card>`;
    }
    return negocios.map((n, i) => {
      const prob = this.s.etapas.find((e) => e.id === n.etapa_id)?.probabilidade;
      const editando = this.s.editando === Number(n.id) && this.s.rascunho;
      return html`<urbi-card titulo=${negocios.length > 1 ? `Negócio · ${n.titulo}` : 'Negócio'} icone="fa-solid fa-handshake">
        ${n.etapa_tipo === 'aberta'
          ? html`<span slot="acoes">${menu(`Mais ações de ${n.titulo}`, [{ rotulo: 'Marcar como perdido', icone: 'fa-solid fa-ban', perigo: true, aoEscolher: () => void this.marcarPerdido(n) }])}</span>`
          : nothing}
        ${negocios.length === 1 ? html`<urbi-prosa>${n.titulo}</urbi-prosa>` : nothing}
        ${pares([
          // A probabilidade é a da etapa, a mesma da previsão de comissão.
          ['Etapa', `${n.etapa_nome ?? '—'}${n.etapa_tipo !== 'aberta' || prob === null || prob === undefined ? '' : ` · ${Math.round(Number(prob) * 100)}% de chance`}`],
          ['Valor do negócio', n.valor_estimado_c ? reaisCompactos(Number(n.valor_estimado_c)) : '—'],
          ['Comissão deste negócio', this.valorDaComissao(n) ?? 'Sem comissão neste negócio'],
          ['Imóvel', n.imovel_codigo ?? '—'],
        ])}
        ${editando
          ? this.editorDeValores()
          : html`<urbi-prosa papel="dica">A comissão fica só com você: não aparece para o cliente, na Página nem no portal.</urbi-prosa>
              <urbi-linha justificar="fim" quebrar>
                <urbi-botao variante="secundario" @click=${() => this.moverEtapa(n)}>Mudar etapa</urbi-botao>
                <urbi-botao variante="fantasma" @click=${() => this.editarValores(n)}>Editar valores</urbi-botao>
              </urbi-linha>`}
        ${i === negocios.length - 1 ? novo : nothing}
      </urbi-card>`;
    });
  }

  /** "R$ 72.500 · 5%" ou null quando o negócio não tem comissão (nunca R$ 0, #282). */
  private valorDaComissao(n: Linha): string | null {
    if (!n.comissao_prevista_c) return null;
    const bp = fracaoEmBp(n.comissao_pct);
    return `${reaisCompactos(Number(n.comissao_prevista_c))}${bp !== null ? ` · ${bpEmTexto(bp)}%` : ''}`;
  }

  /** As visitas, da próxima para as feitas; o retorno (nota, o que ele disse e se vai ao proprietário) na própria linha. */
  private cartaoVisitas() {
    const fuso = fusoDaConta();
    const agora = Date.now();
    const visitas = [...this.pendentes(), ...this.s.ficha!.atividades.filter((a) => a.status !== 'pendente')].filter(this.ehVisita);
    return html`<urbi-card titulo="Visitas" icone="fa-regular fa-calendar-check">
      ${visitas.length
        ? lista(visitas, (a) => {
            const v = this.visitaDe(a);
            const pendente = a.status === 'pendente';
            const passou = !pendente || new Date(a.quando).getTime() < agora;
            const temRetorno = !!(v?.feedback_nota || v?.feedback_texto);
            const retorno = { rotulo: temRetorno ? 'Mudar o retorno' : 'Registrar o retorno', icone: 'fa-solid fa-comment', aoEscolher: () => this.retornoVisita(a) };
            // Sem imóvel, a rota não guarda o retorno na visita: feita, a ficha não sabe se ele já foi dado e não o cobra.
            // A visita que não aconteceu (cancelada ou sem o cliente) também não: ali o retorno fica no ⋯.
            const botao = (pendente || (v && a.status === 'feita')) && passou && !temRetorno;
            const quando = `${tituloDoDia(a.quando, fuso)}, ${hora(a.quando, fuso)}`;
            const daVisita = `da visita de ${quando.charAt(0).toLowerCase()}${quando.slice(1)}`;
            const oImovel = v ? (v.imovel_titulo ?? v.imovel_codigo) : a.titulo;
            return linha({
              inicio: icone('fa-regular fa-calendar'),
              titulo: quando,
              apoio: [oImovel, a.local, v?.feedback_nota ? `nota ${v.feedback_nota}/5` : '', v?.feedback_texto].filter(Boolean).join(' · '),
              fim: html`<urbi-badge cor=${pendente ? (passou ? 'alerta' : 'info') : a.status === 'feita' ? 'sucesso' : 'padrao'}>${pendente ? (passou ? 'Sem retorno' : 'Marcada') : (STATUS_ATIVIDADE[a.status] ?? a.status)}</urbi-badge>
                ${botao ? html`<urbi-botao variante="secundario" ariaLabel=${`Registrar o retorno ${daVisita}`} @click=${retorno.aoEscolher}>Registrar o retorno</urbi-botao>` : nothing}
                ${menu(`Mais ações ${daVisita}`, [
                  ...((v || a.status === 'feita') && !botao ? [retorno] : []),
                  ...(pendente ? [{ rotulo: 'Marcar como feita', icone: 'fa-solid fa-check', aoEscolher: () => void this.concluir(a) }] : []),
                ])}`,
            });
          })
        : html`<urbi-prosa papel="secundario">Nenhuma visita marcada.</urbi-prosa>`}
      ${rodape('Marcar visita', () => this.marcarVisita())}
    </urbi-card>`;
  }

  private abaNegocio() {
    const c = this.s.ficha!.contato;
    const abertos = this.abertos();
    // Os documentos são do negócio em andamento; sem nenhum, do que houver por último.
    const comDocumentos = abertos.length ? abertos : this.s.ficha!.negocios.slice(0, 1);
    return html`${this.cartoesDeNegocio()}
      <pc-ficha-negociacao .nome=${c.nome} .linhas=${this.s.negociacoes} .falha=${this.s.falhaNegociacoes}
        @tentar=${() => void this.lerNegociacoes()} @nova-proposta=${() => void this.proposta()}></pc-ficha-negociacao>
      ${this.cartaoVisitas()}
      ${/* Um elemento por negócio: mudar a etapa troca a ordem, e o elemento reaproveitado ficaria com os documentos do outro. */
      repeat(comDocumentos, (n) => Number(n.id), (n) => html`<pc-ficha-documentos .vida=${this.vida} .negocioId=${Number(n.id)} .negocio=${comDocumentos.length > 1 ? n.titulo : ''}></pc-ficha-documentos>`)}`;
  }

  // ---------- Aba Imóveis ----------

  /**
   * A primeira abertura do link e os cliques. "Ainda não aberto" só onde há o que abrir: imóvel mandado a
   * distância com link rastreado (seleção, link do portal e envio sem imóvel nunca registram clique).
   */
  private aberturaDoEnvio(e: Linha): string {
    const cliques = e.cliques ? ` · ${e.cliques} clique(s)` : '';
    if (e.primeiro_clique_em) return ` · aberto em ${diaEHora(e.primeiro_clique_em)}${cliques}`;
    return cliques || (e.link_rastreado && e.imovel_id && e.canal !== 'presencial' ? ' · ainda não aberto' : '');
  }

  /** O que saiu para o cliente e o que ele fez: a reação das seleções vale mais que o clique. */
  private cartaoEnvios() {
    const envio = (e: Linha) => {
      const reacao = e.imovel_id ? REACAO[this.s.reacoes.get(Number(e.imovel_id)) ?? ''] : undefined;
      return linha({
        inicio: e.imovel_id ? miniatura() : icone('fa-solid fa-paper-plane', '40'),
        titulo: e.imovel_codigo ? (e.imovel_titulo ? `${e.imovel_titulo} · ${e.imovel_codigo}` : e.imovel_codigo) : (e.descricao ?? e.tipo),
        apoio: `${diaPorExtenso(e.enviado_em, fusoDaConta())} · ${CANAL_ENVIO[e.canal] ?? e.canal}${this.aberturaDoEnvio(e)}`,
        fim: reacao ? html`<urbi-badge cor=${reacao.cor}>${reacao.rotulo}</urbi-badge>` : e.primeiro_clique_em ? html`<urbi-badge cor="info">Clicou</urbi-badge>` : nothing,
      });
    };
    return html`<urbi-card titulo="Enviados" icone="fa-solid fa-paper-plane">
      ${this.s.falhaEnvios
        ? estadoErro({ mensagem: 'Não foi possível ler o que foi enviado.', aoTentar: () => void this.carregar() })
        : this.s.envios.length
          ? lista(this.s.envios, envio)
          : html`<urbi-prosa papel="secundario">Nada registrado. Anote os imóveis e arquivos que mandar: aqui aparecem os cliques.</urbi-prosa>`}
      ${rodape('Registrar envio', () => void this.registrarEnvio())}
    </urbi-card>`;
  }

  /** O mesmo imóvel pode estar em várias seleções: vale a reação mais recente, pela data dela (`reacao_em`), e não pela seleção. */
  private guardarReacoes(selecoes: Linha[]) {
    const reagidos = selecoes.flatMap((s) => s.itens ?? []).filter((i: Linha) => i.reacao);
    reagidos.sort((a: Linha, b: Linha) => String(a.reacao_em ?? '').localeCompare(String(b.reacao_em ?? '')));
    const reacoes = new Map<number, string>(reagidos.map((i: Linha) => [Number(i.imovel_id), String(i.reacao)]));
    this.s.reacoes = reacoes;
  }

  /** O cartão Seleções criou uma: os imóveis dela saem de "Combinam" como enviados. */
  private selecaoCriada() {
    this.atual.s.versaoCombinam++;
    // O cartão que criou saiu da tela (girar o celular): o de agora não releu sozinho.
    if (this.atual !== this) this.atual.s.versaoSelecoes++;
    void this.carregar();
  }

  private abaImoveis() {
    const c = this.s.ficha!.contato;
    return html`${this.combinam(false)}${this.cartaoEnvios()}
      <pc-selecoes-cliente parte="selecoes" .vida=${this.vida} .contatoId=${c.id} .nome=${c.nome} .versao=${this.s.versaoSelecoes}
        @selecoes-lidas=${(e: CustomEvent<Linha[]>) => this.guardarReacoes(e.detail ?? [])} @mudou=${() => this.selecaoCriada()}></pc-selecoes-cliente>`;
  }

  // ---------- Aba Dados ----------

  private cartaoCadastro() {
    const c = this.s.ficha!.contato;
    const papeis = String(c.papeis ?? '').split(',').filter(Boolean).map((p) => ROTULO_PAPEL[p] ?? p).join(', ');
    return html`<urbi-card titulo="Cadastro" icone="fa-regular fa-id-card">
      ${pares([
        ['Nome', c.nome], ['WhatsApp', formatarTelefone(c.telefone) || '—'], ['E-mail', c.email || '—'],
        ['Origem', this.origem()], ['Papel', papeis || '—'], ['Cadastrado em', diaPorExtenso(c.criado_em, fusoDaConta()) || '—'],
      ])}
      ${rodape('Editar o cadastro', () => this.editar())}
    </urbi-card>`;
  }

  /** "Instagram (campanha Casa JB)". */
  private origem(): string {
    const c = this.s.ficha!.contato;
    return `${rotuloChip('origem', c.origem_canal ?? '').rotulo || 'Não informada'}${c.origem_campanha ? ` (campanha ${c.origem_campanha})` : ''}`;
  }

  private cartaoProcura() {
    const c = this.s.ficha!.contato;
    const p = (c.perfil_busca && typeof c.perfil_busca === 'object' && !Array.isArray(c.perfil_busca) ? c.perfil_busca : {}) as Linha;
    const texto = (v: unknown) => (Array.isArray(v) ? v : typeof v === 'string' ? v.split(',') : []).map((x) => String(x).trim()).filter(Boolean).map((x) => x.charAt(0).toUpperCase() + x.slice(1).replace(/_/g, ' ')).join(', ');
    const n = (v: unknown) => (typeof v === 'number' && v > 0 ? v : null);
    const [min, max] = [n(p.preco_min_c), n(p.preco_max_c)];
    const preco = min && max ? `${reaisCompactos(min)} a ${reaisCompactos(max)}` : max ? `até ${reaisCompactos(max)}` : min ? `a partir de ${reaisCompactos(min)}` : '';
    const area = n(p.area_min_m2);
    const itens = ([
      ['Finalidade', texto(p.finalidade)], ['Tipo', texto(p.tipos)], ['Regiões', texto(p.regioes)], ['Preço', preco],
      ['Quartos', n(p.quartos) ? `${p.quartos} ou mais` : ''], ['Vagas', n(p.vagas) ? `${p.vagas} ou mais` : ''], ['Área', area ? `a partir de ${area.toLocaleString('pt-BR')} m²` : ''],
    ] as [string, string][]).filter(([, v]) => v);
    return html`<urbi-card titulo="O que procura" icone="fa-solid fa-magnifying-glass-location">
      ${itens.length ? pares(itens) : html`<urbi-prosa papel="secundario">${oQueProcura(c) || 'Ainda não informado: é o que decide os imóveis que combinam.'}</urbi-prosa>`}
      ${rodape('Editar o que procura', () => this.editarPerfil())}
    </urbi-card>`;
  }

  private cartaoPrivacidade() {
    const { consentimento, consentimento_declarado: declarado } = this.s.ficha!;
    const fuso = fusoDaConta();
    return html`<urbi-card titulo="Privacidade" icone="fa-solid fa-user-shield">
      ${consentimento
        ? linha({
            inicio: icone('fa-solid fa-check'), titulo: 'Aceitou receber mensagens', apoio: `Em ${diaPorExtenso(consentimento.aceito_em, fuso)} (${consentimento.canal})`,
            fim: html`<urbi-botao variante="fantasma" @click=${() => this.consentimento(false)}>Revogar o consentimento</urbi-botao>`,
          })
        : linha({
            inicio: icone('fa-solid fa-circle-question'), titulo: declarado ? 'Declarou o consentimento na sua página' : 'Sem consentimento registrado',
            apoio: declarado
              ? `Em ${diaPorExtenso(declarado.aceito_em, fuso)}, no formulário. Confirme com o cliente antes de registrar: até lá, a ficha não conta o consentimento.`
              : 'Confirme com o cliente antes de mandar mensagens.',
            fim: html`<urbi-botao variante="secundario" @click=${() => this.consentimento(true)}>Registrar o consentimento</urbi-botao>`,
          })}
      <urbi-prosa papel="dica">Exportar baixa a planilha com todos os seus contatos.</urbi-prosa>
      <urbi-linha quebrar>
        <urbi-botao variante="secundario" icone="fa-solid fa-file-export" @click=${() => this.exportar()}>Exportar os dados</urbi-botao>
        <urbi-botao variante="perigo" icone="fa-solid fa-trash" @click=${() => void this.remover()}>Remover o cliente</urbi-botao>
      </urbi-linha>
    </urbi-card>`;
  }

  private abaDados() {
    const c = this.s.ficha!.contato;
    return html`${this.cartaoCadastro()}${this.cartaoProcura()}
      <pc-selecoes-cliente parte="portal" .vida=${this.vida} .contatoId=${c.id} .nome=${c.nome} @mudou=${() => this.carregar()}></pc-selecoes-cliente>
      ${this.cartaoPrivacidade()}`;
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

  /** A principal: a faixa e as abas. Falha sem ficha na tela vira o estado do B1 (404 = "Não encontrado"). */
  renderCentro() {
    const { ficha, falha, aba } = this.s;
    if (!ficha) return falha ? estadoDaFalha(falha, () => void this.carregar()) : estadoTela('carregando');
    // Falha ao recarregar depois de uma ação mantém a ficha que já estava na tela.
    const aviso = falha ? estadoErro({ mensagem: 'Não foi possível atualizar a ficha.', aoTentar: () => void this.carregar() }) : nothing;
    const c = ficha.contato;
    // Aba Conversa: a cadeia de altura vai do hospedeiro da coluna ao compositor, todos com `[expandir]`
    // (o host `pc-ficha-contato-foco` pelo `preenche`, este stack, o `urbi-abas`, que se auto-declara, e
    // o `pc-conversa-painel`, slotado direto na aba), para o compositor ficar no rodapé da coluna e só as
    // mensagens rolarem (no computador; no mobile, ≤900px, o `[expandir]` volta à altura natural, o compositor
    // não fica fixo e quem rola é um ancestral: ui.md, "Política mobile do fill"). Nas outras abas, nenhum nível preenche: altura natural e a coluna rola.
    return html`<urbi-stack ?expandir=${aba === 'conversa'}>
      ${aviso}
      ${aba === 'geral' || !noCelular() ? this.faixa() : nothing}
      <urbi-abas formato-desktop="abas" .abas=${this.abasComContagem()} ativa=${aba} @urbi:aba-selecionar=${(e: CustomEvent) => this.escolherAba(e.detail?.id)}>
        ${aba === 'conversa'
          ? html`<pc-conversa-painel slot="conversa" .contatoId=${c.id} .nome=${c.nome} @conversa-lida=${() => this.conversaLida()}></pc-conversa-painel>`
          : html`<urbi-hospedeiro slot=${aba}>${this.conteudoDaAba(aba)}</urbi-hospedeiro>`}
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

  /** Só a aba aberta é montada (a Conversa, em `renderCentro`): os cartões que leem a própria rota carregam ao abrir a aba. */
  private conteudoDaAba(aba: Exclude<AbaFicha, 'conversa'>) {
    switch (aba) {
      case 'geral':
        return html`${this.cartaoComoChegou()}${this.cartaoResumo()}${this.combinam(true)}${this.cartaoUltimas()}`;
      case 'atividade':
        return this.abaAtividade();
      case 'imoveis':
        return this.abaImoveis();
      case 'negocio':
        return this.abaNegocio();
      case 'dados':
        return this.abaDados();
    }
  }

  // ---------- Lateral ----------

  /** As tarefas abertas (marcar conclui) e a tarefa rápida; "Agendar" abre a janela com tipo, dia e hora. As visitas ficam na aba Negócio. */
  private cartaoTarefas() {
    const fuso = fusoDaConta();
    const rotulo = (a: Linha) => `${a.tipo === 'tarefa' ? '' : `${ROTULO_TIPO_ATIVIDADE[a.tipo] ?? a.tipo}: `}${a.titulo}`;
    const abertas = this.pendentes().filter((a) => !this.ehVisita(a));
    const passadas = this.s.ficha!.atividades.filter((a) => a.status !== 'pendente' && !this.ehVisita(a));
    return html`<urbi-card titulo="Tarefas" icone="fa-solid fa-square-check">
      ${this.acao('Agendar', 'fa-solid fa-calendar-plus', () => this.novaAtividade())}
      ${abertas.length
        ? html`<urbi-stack>${abertas.map((a) => {
            const prazo = prazoComData(a.quando, fuso);
            const feita = this.s.concluindo.has(Number(a.id));
            return html`<urbi-checkbox label=${[rotulo(a), a.local, prazo?.texto].filter(Boolean).join(' · ')} ?marcado=${feita} ?desabilitado=${feita}
              @urbi:checkbox-change=${(e: CustomEvent) => e.detail?.marcado && void this.concluir(a)}></urbi-checkbox>`;
          })}</urbi-stack>`
        : html`<urbi-prosa papel="secundario">Nenhuma tarefa aberta.</urbi-prosa>`}
      <urbi-input label="Nova tarefa" icone="fa-solid fa-plus" placeholder="O que fazer, e Enter" valor=${this.s.tarefa} erro=${this.s.erroTarefa ?? ''}
        @urbi:input-change=${(e: CustomEvent) => (this.s.tarefa = String(e.detail?.valor ?? ''))} @keydown=${noEnter(() => void this.tarefaRapida())}></urbi-input>
      ${passadas.length
        ? html`<div slot="detalhe">${lista(passadas, (a) => linha({ titulo: rotulo(a), apoio: `${diaEHora(a.quando)} · ${(STATUS_ATIVIDADE[a.status] ?? a.status).toLowerCase()}` }))}</div>`
        : nothing}
    </urbi-card>`;
  }

  private cartaoContato() {
    const { contato: c, consentimento, consentimento_declarado: declarado } = this.s.ficha!;
    const fuso = fusoDaConta();
    return html`<urbi-card titulo="Contato" icone="fa-regular fa-address-card">
      <urbi-stack>
        ${par('Telefone', formatarTelefone(c.telefone) || '—')}
        ${par('E-mail', c.email || '—')}
        ${par('Chegou por', [this.origem(), diaPorExtenso(c.criado_em, fuso)].filter(Boolean).join(' · '))}
        ${par('Consentimento', consentimento ? `Aceitou receber mensagens em ${diaPorExtenso(consentimento.aceito_em, fuso)}` : declarado ? 'Declarado na sua página; falta você confirmar' : 'Sem consentimento registrado')}
      </urbi-stack>
    </urbi-card>`;
  }

  renderContexto() {
    if (!this.s.ficha) return this.s.falha ? nothing : estadoTela('carregando');
    return html`<urbi-stack>${this.cartaoTarefas()}${this.cartaoContato()}</urbi-stack>`;
  }
}

/**
 * A ficha aberta: uma por vez, da conta ativa. Abrir outro contato (ou trocar de conta) cria outra, e
 * toda nova chegada também: sem coluna ouvindo, a visita anterior acabou e a ficha é lida de novo do
 * endereço (`?sugerir=1`, `?secao=`), como cada visita montando um elemento novo. Os elementos da
 * MESMA visita (um reconectando, os outros ainda ouvindo) seguem no mesmo estado.
 */
let aberta: { conta: number | null; ficha: FichaContato } | null = null;

export function fichaDe(contatoId: number): FichaContato {
  const conta = contaDeTrabalho();
  if (!aberta || aberta.conta !== conta || aberta.ficha.contatoId !== contatoId || !aberta.ficha.emUso) {
    const ficha = new FichaContato(contatoId);
    // Elementos recriados com um envio em voo: o botão dele segue ocupado na ficha nova.
    if (aberta?.conta === conta && aberta.ficha.contatoId === contatoId) ficha.s.enviando = aberta.ficha.s.enviando;
    aberta = { conta, ficha };
  }
  return aberta.ficha;
}

/**
 * O cabeçalho da página do cliente (`cabecalhoClientes`): o nome, a frase e as ações. Só da ficha que está na tela e
 * já carregou; até lá, o título neutro, nunca o nome de quem estava aberto antes.
 */
export function cabecalhoDaFicha(contatoId: number): Pick<Cabecalho, 'titulo' | 'subtitulo' | 'acoes'> {
  const f = aberta;
  if (!f || f.conta !== contaDeTrabalho() || f.ficha.contatoId !== contatoId || !f.ficha.emUso || !f.ficha.s.ficha) return { titulo: 'Cliente' };
  return f.ficha.cabecalho();
}

/** Base dos elementos da ficha: assina a ficha do contato e redesenha quando ela muda. */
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

/** A principal: a faixa e as abas. Abre (e relê) a ficha ao entrar e pede o redesenho do cabeçalho quando ele muda. */
@customElement('pc-ficha-contato-foco')
export class PcFichaContatoFoco extends ColunaDaFicha {
  /** Redesenha o app: o título, a frase e as ações do cabeçalho vêm da ficha (`cabecalhoDaFicha`). */
  @property({ attribute: false }) aoMudarCabecalho: () => void = () => {};
  private cabecalhoVisto = '';

  updated() {
    const c = cabecalhoDaFicha(this.contatoId);
    const agora = JSON.stringify([c.titulo, c.subtitulo, c.acoes?.map((a) => a.rotulo)]);
    if (agora === this.cabecalhoVisto) return;
    this.cabecalhoVisto = agora;
    this.aoMudarCabecalho();
  }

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

/** O destaque: o Próximo passo, que abre a lateral no computador e a tela no celular. */
@customElement('pc-ficha-contato-passo')
export class PcFichaContatoPasso extends ColunaDaFicha {
  render() {
    return this.ficha?.renderPasso() ?? nothing;
  }
}

/** A lateral: as Tarefas e o Contato. */
@customElement('pc-ficha-contato-contexto')
export class PcFichaContatoContexto extends ColunaDaFicha {
  render() {
    return this.ficha?.renderContexto() ?? nothing;
  }
}
