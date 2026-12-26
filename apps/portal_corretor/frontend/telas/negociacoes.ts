import { LitElement, html, nothing } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import type { CampoFormulario, UrbiVersoAPI } from '@urbiverso/sdk';
import { PLAYBOOK_OBJECOES_PADRAO } from '../../comum/negociacao';
import type { Garantia } from '../../comum/negociador';
import { reaisCompactos, reaisParaCentavos } from '../../comum/crm';
import { buscaDoGesto, chamarApi, ContaTrocada, contaDeTrabalho, ehContaTrocada, enviar, falhaAmbigua, formularioQueSalva, seNaoContaTrocada, escutarCelular, filtros, filtrosDaUrl, gesto, mensagemDeErro, noCelular, reais, soNegociador, valeAteDoDia, type Gesto } from '../apoio.js';
import type { Cabecalho } from '../cabecalho.js';
import { type Acao } from '../visual.js';
import { haQuanto } from '../../comum/conversas';
import { MOTIVOS_PERDA, ROTULO_MOTIVO_PERDA } from '../../comum/crm';
import { estadoCarregando, estadoDaFalha, estadoErro, estadoTela, estadoVazio } from '../estados.js';
import { prazoCurto } from '../../comum/prazo';
import { conferirVolta, deOndeVoltou, guardarOrdem, linhaNoCelular, prazo, quemE } from '../listas.js';
import { contatoDoEndereco } from '../enderecos.js';
import { fusoDaConta } from '../recursos.js';
import { diaPorExtenso, hora, icone, lista, menu, par, rodape, tituloDoDia } from './ficha-contato-pecas.js';
import { comResultadoDito, gestoNaTela, GravacaoEmDuvida, type Dizer } from './mandato.js';
import { registrarLista, soltarLista } from '../atalhos.js';

declare const urbiVerso: UrbiVersoAPI;

type Linha = Record<string, any>;

// Clientes › Negociações: a tabela das negociações e, como página, a negociação escolhida (rodada 5, roteiro 3.7). O
// sigilo do mandato (recuo, alvo e BATNA do vendedor) só vem de `GET /negociacoes/:id/mandato` e de `mandato_resumo` no
// detalhe. Aparece no cartão "O que o proprietário aceita", escondido até "mostrar", e no formulário do mandato (Editar,
// só do corretor), com o alvo e a BATNA preenchidos e o ponto de recuo mascarado; a lista nunca o traz.
//
// Negociador humano (D7, spec 11.6): a mesma tela, só com as negociações atribuídas a ele, o mandato em
// leitura, completo e escondido como para o corretor (spec 11.6), e sem as ações do corretor:
// aceitar o acordo, editar o mandato, abrir negociação e atribuir. Ele pede sugestão, aprova, edita,
// descarta, registra a oferta do cliente, assume e devolve ao Negociador IA; o backend barra o resto.

export const ROTULO_ESTADO: Record<string, string> = {
  ativa: 'Em andamento',
  aguardando_corretor: 'Aguardando você',
  aguardando_cliente: 'Aguardando cliente',
  aguardando_proprietario: 'Aguardando proprietário',
  pausada: 'Pausada',
  ganha: 'Ganha',
  perdida: 'Perdida',
};
const COR_ESTADO: Record<string, string> = { aguardando_corretor: 'alerta', ganha: 'sucesso', perdida: 'erro' };
const QUEM_CONDUZ: Record<string, string> = { ia: 'Negociador IA', humano: 'Negociador', corretor: 'Você' };
/** Quem conduz, como quem está na tela lê: para o negociador humano, "Você" é ele e o corretor é "Corretor". */
const quemConduz = (d: Linha) =>
  soNegociador()
    ? ({ ia: 'Negociador IA', humano: 'Você', corretor: 'Corretor' } as Record<string, string>)[d.conduzida_por] ?? d.conduzida_por
    : d.conduzida_por === 'humano' && d.negociador_nome
      ? `Negociador (${d.negociador_nome})`
      : (QUEM_CONDUZ[d.conduzida_por] ?? d.conduzida_por);
const AUTONOMIA: Record<string, string> = { sugere: 'só sugere', pergunta_antes: 'pergunta antes', faz_sozinho: 'faz sozinho' };
const OBJECAO = Object.fromEntries(PLAYBOOK_OBJECOES_PADRAO.map((o) => [o.categoria, o.titulo]));

/** De quem é a vez (roteiro 3.3): `null` na pausada e nas encerradas, que mostram o estado. */
type Vez = 'voce' | 'negociador' | 'corretor' | 'cliente' | 'proprietario';
const VEZ: Record<Vez, { rotulo: string; cor: string }> = {
  voce: { rotulo: 'Você', cor: 'alerta' },
  negociador: { rotulo: 'Negociador', cor: 'variante_2' },
  corretor: { rotulo: 'Corretor', cor: 'padrao' },
  cliente: { rotulo: 'Cliente', cor: 'info' },
  proprietario: { rotulo: 'Proprietário', cor: 'padrao' },
};

/**
 * De quem é a vez, como quem está na tela lê: `ativa` é a vez de quem conduz; para o negociador humano, a que ele
 * conduz é a dele e a do corretor é "Corretor". O filtro "Com quem está" e a coluna usam a mesma regra.
 */
export function vezDe(n: { estado: string; conduzida_por: string }, negociadorHumano: boolean): Vez | null {
  switch (n.estado) {
    case 'aguardando_corretor':
      return 'voce';
    case 'aguardando_cliente':
      return 'cliente';
    case 'aguardando_proprietario':
      return 'proprietario';
    case 'ativa':
      if (n.conduzida_por === 'corretor') return negociadorHumano ? 'corretor' : 'voce';
      return n.conduzida_por === 'humano' && negociadorHumano ? 'voce' : 'negociador';
    default:
      return null;
  }
}

/** O imóvel como a lista e o cabeçalho dizem; o que já saiu da carteira tem frase no lugar do nome vazio (#493). */
const imovelDe = (n: Linha): string | null => n.imovel_titulo ?? n.imovel_codigo ?? (n.imovel_removido ? 'Imóvel removido' : null);

/** Filtros da lista (P15): `?neg=` no endereço; sem ele, as em andamento. `vez`: a rota filtra só o estado, e a tela, a vez. */
const FILTROS: { id: string; rotulo: string; estados: string; vez?: Vez }[] = [
  { id: 'andamento', rotulo: 'Em andamento', estados: 'ativa,aguardando_corretor,aguardando_cliente,aguardando_proprietario,pausada' },
  { id: 'voce', rotulo: 'Aguardando você', estados: 'aguardando_corretor,ativa', vez: 'voce' },
  { id: 'encerradas', rotulo: 'Encerradas', estados: 'ganha,perdida' },
  { id: 'negociador', rotulo: 'Negociador', estados: 'ativa', vez: 'negociador' },
  { id: 'cliente', rotulo: 'Cliente', estados: 'aguardando_cliente' },
  { id: 'proprietario', rotulo: 'Proprietário', estados: 'aguardando_proprietario' },
];
/** Os que ficam na fileira; os outros são "Com quem está", no botão Filtros. */
const NA_FILEIRA = ['andamento', 'voce', 'encerradas'];

/**
 * A negociação mudou (oferta, decisão, passagem, assumir/devolver, mandato, encerramento): a lista relê
 * para mostrar a última oferta, o estado e quem conduz de agora (#188).
 */
export const EVENTO_NEGOCIACAO_MUDOU = 'pc-negociacao-mudou';
const avisarQueMudou = (id: number) => window.dispatchEvent(new CustomEvent(EVENTO_NEGOCIACAO_MUDOU, { detail: { id } }));

/** "−9%": a última oferta do comprador contra o preço pedido do mandato. */
export function diferencaDoPedido(oferta_c: number | null | undefined, pedido_c: number | null | undefined): string | null {
  if (!oferta_c || !pedido_c) return null;
  const pct = Math.round((oferta_c / pedido_c - 1) * 100);
  return `${pct > 0 ? '+' : pct < 0 ? '−' : ''}${Math.abs(pct)}%`;
}

/** Quem respondeu pelo lado do vendedor, como quem está na tela lê (o corretor ou o negociador humano). */
function quem(p: Linha): string {
  if (p.autor_tipo === 'negociador_ia') return 'Negociador IA';
  if (soNegociador()) return p.autor_tipo === 'negociador_humano' ? `Negociador${p.autor_nome ? ` (${p.autor_nome})` : ''}` : 'Corretor';
  return p.autor_tipo === 'negociador_humano' ? `Negociador${p.autor_nome ? ` (${p.autor_nome})` : ''}` : 'Você';
}

/**
 * A recusa do envio é só por ficar abaixo do recuo (D-120)? Então o corretor pode confirmar. O 422
 * `MOVIMENTO_BLOQUEADO` lista em `detalhes` cada garantia que barrou ("ABAIXO_DO_RECUO: …"); abaixo do
 * recuo o passo também falha (ele é medido até o recuo). O negociador humano nunca confirma.
 */
export function abaixoDoRecuoConfirmavel(e: unknown): boolean {
  const f = e as { codigo?: string; detalhes?: string[] };
  if (soNegociador() || f?.codigo !== 'MOVIMENTO_BLOQUEADO' || !Array.isArray(f.detalhes)) return false;
  const codigos = f.detalhes.map((d) => String(d).split(':')[0].trim());
  return codigos.includes('ABAIXO_DO_RECUO') && codigos.every((c) => c === 'ABAIXO_DO_RECUO' || c === 'PASSO_ACIMA_DO_LIMITE');
}

const centavosDigitados = (v: unknown): number | null => {
  const c = reaisParaCentavos(v);
  return typeof c === 'number' && Number.isFinite(c) && c > 0 ? c : null;
};

// ---------------------------------------------------------------------------------------------------
// Formulários que gravam (#187, dívida do #207): recusado, o formulário reabre com o digitado e a frase do
// erro (`formularioQueSalva`), em vez do alerta solto. O que sai para fora nunca se repete por reabrir: o
// POST de proposta não tem chave de idempotência, então a falha AMBÍGUA (rede, 5xx: o servidor pode ter
// gravado) confere a escada antes de deixar reenviar; as outras gravações são condicionadas no servidor
// (repetidas, dão 409 e nada muda).

const valorInvalido = (exemplo: string) => new Error(`Digite o valor em reais, por exemplo ${exemplo}.`);

/** A falha ambígua cuja conferência também falhou: o corretor decide, sabendo que pode ter entrado. */
export const FRASE_PROPOSTA_EM_DUVIDA = 'A resposta não chegou, e a proposta pode ter sido registrada. Cancele e confira as Rodadas antes de enviar de novo.';
export const FRASE_SUGESTAO_EM_DUVIDA = 'A resposta não chegou, e o pedido pode ter chegado ao Negociador. Cancele e confira a negociação antes de pedir de novo.';

/** A janela do Fazer agora: abre no clique (senão o navegador a bloqueia) e só recebe o link com a proposta gravada. */
class JanelaDoWhatsapp {
  private readonly janela = window.open('', '_blank');
  entregue = false;

  receber(r: Linha | null) {
    if (!this.janela || !r?.link) return;
    this.janela.location.href = r.link;
    this.entregue = true;
  }

  /** Sem o link, fecha; com ele, fica aberta para o corretor enviar. */
  fechar() {
    if (!this.entregue) this.janela?.close();
  }
}

/** O que dizer da contraproposta que saiu, pelo portal (sem janela) ou pelo Fazer agora. */
const contrapropostaEnviada = (janela: JanelaDoWhatsapp | null) =>
  !janela
    ? 'Contraproposta enviada pelo portal do cliente.'
    : janela.entregue
      ? 'Contraproposta registrada: envie a mensagem na janela do WhatsApp.'
      : 'Contraproposta registrada, mas a janela do WhatsApp não abriu: escreva ao cliente pelo seu celular.';

/** Os ids das propostas da negociação, para a conferência depois de uma falha ambígua. */
async function idsDasPropostas(g: Gesto, nid: number): Promise<Set<number>> {
  const r = await g.esperar(chamarApi(`/negociacoes/${nid}/propostas`));
  return new Set(((r?.dados ?? []) as Linha[]).map((p) => Number(p.id)));
}

/**
 * O POST da proposta falhou. Recusa do app (nada gravado): relança, e o formulário reabre para corrigir.
 * Falha ambígua: relê a escada. A proposta entrou (uma que não estava em `antes`, com a mesma direção e o
 * mesmo valor): devolve-a marcada `conferida`, e nada é reenviado. Não entrou, ou a releitura falhou: a frase da
 * dúvida (a proposta pode ainda estar sendo gravada), e o corretor confere a escada antes de reenviar.
 */
export async function conferirProposta(g: Gesto, e: unknown, nid: number, antes: Set<number>, direcao: string, valor_c: number): Promise<Linha> {
  if (g.encerrado(e) || !falhaAmbigua(e)) throw e;
  let escada: Linha[];
  try {
    escada = (await g.esperar(chamarApi(`/negociacoes/${nid}/propostas`)))?.dados ?? [];
  } catch (e2) {
    if (g.encerrado(e2)) throw e2;
    throw new GravacaoEmDuvida(FRASE_PROPOSTA_EM_DUVIDA);
  }
  const entrou = escada.find((p) => !antes.has(Number(p.id)) && p.direcao === direcao && Number(p.valor_c) === valor_c);
  // A releitura vazia não prova que não gravou: a requisição original pode ainda estar rodando (sem chave de
  // idempotência), então o formulário reabre dizendo que a proposta PODE ter sido registrada.
  if (!entrou) throw new GravacaoEmDuvida(FRASE_PROPOSTA_EM_DUVIDA);
  return { ...entrou, conferida: true };
}

const ganhaCom = (r: Linha | null) => `Negociação ganha.${r?.comissao_prevista_c ? ` Comissão deste negócio: ${reais(r.comissao_prevista_c)}.` : ''}`;

/** O pedido de sugestão terminou com a pessoa em outra tela: o que ele fez, sem os motivos (que falam do mandato). */
const respostaDaSugestao = (r: Linha | null) =>
  r?.conferida
    ? 'A resposta demorou, mas o pedido chegou ao Negociador: confira a negociação.'
    : r?.passagem
      ? 'O Negociador passou a negociação a você.'
      : r?.enviada
        ? 'O Negociador enviou a contraproposta pelo portal.'
        : 'O Negociador respondeu ao pedido de sugestão.';

/** Dizem onde a oferta ou o teto estão em relação ao mínimo, que fica escondido no cartão: no aviso, uma frase só, neutra. */
const PASSAGEM_COM_SIGILO = ['oferta_abaixo_do_recuo', 'sem_zopa'];
const motivosDaPassagem = (motivos: Linha[]) =>
  [...new Set(motivos.map((m) => (PASSAGEM_COM_SIGILO.includes(m.motivo) ? 'a oferta pede a sua decisão' : String(m.descricao))))].join('; ');

/** O que muda na negociação quando um pedido de sugestão chega ao servidor (sugestão, proposta, estado, fala). */
const marcaDaNegociacao = (d: Linha | null) =>
  JSON.stringify([d?.estado ?? null, d?.sugestao?.execucao_id ?? null, ((d?.propostas ?? []) as Linha[]).map((p) => p.id), d?.ultima_fala?.em ?? null]);

// ---------------------------------------------------------------------------------------------------
// Estado da negociação aberta: o centro e a direita leem o MESMO estado (como a ficha do cliente).

/** As negociações (`conta:id`) com um envio em voo. Vale por negociação e conta, não por objeto: ir a outra e voltar não solta os botões. */
const emVoo = new Set<string>();

class NegociacaoAberta {
  private ouvintes = new Set<() => void>();
  readonly s: { detalhe: Linha | null; mandato: Linha | null; falha: unknown; ia: boolean | null; editandoMandato: boolean };
  private geracao = 0;
  /**
   * A conta em que a negociação foi aberta (`negociacaoDe` abre outra na troca de conta). Toda continuação
   * passa por `vida.esperar`: trocada a conta em qualquer await (diálogo aberto, envio em voo, o laço de
   * Retirar), o gesto termina em silêncio, sem novo envio, estado, aviso nem navegação. Vale o mesmo ao trocar de
   * negociação ou sair da página. Só o que já saiu para o servidor segue por `naConta`, com o resultado dito (`gravar`).
   */
  readonly naConta = gesto();
  readonly vida = gestoNaTela(this.naConta, () => !!this.atual);
  /** Um gesto por vez: o segundo clique, antes de o primeiro abrir o diálogo ou terminar o envio, não faz nada. */
  private emGesto = false;

  constructor(
    readonly id: number,
    readonly conta: number | null,
  ) {
    const redesenhar = () => this.redesenhar();
    this.s = new Proxy({ detalhe: null, mandato: null, falha: null, ia: null, editandoMandato: false } as NegociacaoAberta['s'], {
      set(alvo, chave, valor) {
        (alvo as unknown as Record<string | symbol, unknown>)[chave] = valor;
        redesenhar();
        return true;
      },
    });
  }

  get emUso() {
    return this.ouvintes.size > 0;
  }

  /** A que está na tela agora para esta negociação e conta: esta, ou a que a substituiu (os elementos recriados, a ida e volta). */
  private get atual(): NegociacaoAberta | null {
    return aberta && aberta.n.chave === this.chave && aberta.n.emUso && contaDeTrabalho() === this.conta ? aberta.n : null;
  }

  private get chave() {
    return `${this.conta}:${this.id}`;
  }

  /** Há um envio desta negociação em voo? */
  get ocupado() {
    return emVoo.has(this.chave);
  }

  get cliente(): string {
    return this.s.detalhe?.contato_nome ?? 'Cliente';
  }

  private redesenhar() {
    this.ouvintes.forEach((f) => f());
  }

  ouvir(fn: () => void) {
    this.ouvintes.add(fn);
    return () => this.ouvintes.delete(fn);
  }

  /**
   * Lê a negociação e o mandato (rota própria, com o sigilo) e, na primeira vez, sonda a IA. A releitura que falha
   * guarda o que havia, e a tela avisa; se ela recusa o acesso (403, 404), o detalhe e o mandato saem da memória.
   */
  async carregar() {
    const g = ++this.geracao;
    if (!this.s.detalhe) this.s.falha = null;
    if (this.s.ia === null) void chamarApi('/negociador/ia').then((r) => (this.s.ia = !!r?.disponivel), seNaoContaTrocada(() => (this.s.ia = false)));
    try {
      const [detalhe, mandato] = await this.vida.esperar(Promise.all([chamarApi(`/negociacoes/${this.id}`), chamarApi(`/negociacoes/${this.id}/mandato`)]));
      if (g !== this.geracao || !this.emUso) return;
      this.s.detalhe = detalhe;
      this.s.mandato = mandato?.vigente ?? null;
      this.s.falha = null;
    } catch (e) {
      if (this.vida.encerrado(e) || g !== this.geracao) return;
      if ([403, 404].includes(Number((e as { status?: number })?.status))) Object.assign(this.s, { detalhe: null, mandato: null, editandoMandato: false });
      this.s.falha = e;
    }
  }

  /** A negociação mudou: relê a que está na tela e avisa a lista. */
  async reler() {
    await this.atual?.carregar();
    if (this.naConta.vivo()) avisarQueMudou(this.id);
  }

  /**
   * Um gesto com diálogo ou cadeia de awaits: um por vez. Conta ou negociação trocada no meio termina em silêncio; a
   * falha inesperada avisa.
   */
  async semAvisoDeOutraConta(fn: () => Promise<unknown>) {
    if (this.emGesto) return;
    this.emGesto = true;
    try {
      await fn();
    } catch (e) {
      if (!this.vida.encerrado(e)) urbiVerso.notificar(mensagemDeErro(e), 'erro');
    } finally {
      this.emGesto = false;
    }
  }

  /**
   * Um diálogo desta página continua aberto depois de o Voltar do navegador a deixar. Confirmado então, nada é
   * enviado; o aviso diz, só com o nome do cliente, e fala só desta confirmação: uma tentativa anterior do mesmo formulário
   * pode ter ficado em dúvida (`GravacaoEmDuvida`). Na troca de conta, silêncio: o nome é da conta anterior.
   */
  readonly naoEnviado = () => {
    if (!this.atual && this.naConta.vivo()) urbiVerso.notificar(`${this.cliente}: você saiu da negociação antes de confirmar. O que você confirmou agora não foi enviado.`, 'erro');
  };

  confirmar(o: Parameters<typeof urbiVerso.confirmar>[0]): Promise<boolean> {
    const pedido = urbiVerso.confirmar(o);
    void Promise.resolve(pedido).then((sim) => (sim ? this.naoEnviado() : undefined), () => {});
    return this.vida.esperar(pedido);
  }

  /** Uma ação que grava: devolve o que o servidor respondeu, ou avisa o erro (o 422 das garantias diz o que barrou) e devolve `null`. */
  async agir(dizer: Dizer<Linha>, fn: () => Promise<Linha>): Promise<Linha | null> {
    if (this.ocupado || !this.vida.vivo()) return null;
    try {
      return (await this.gravar(dizer, fn)) ?? {};
    } catch (e) {
      // Conta trocada no meio, ou o resultado já dito fora da tela: sem alerta, e quem chamou não segue.
      if (this.vida.encerrado(e)) return null;
      // ESCREVA_A_MENSAGEM (D-111): o texto da rota diz o que fazer; vai como está.
      const mensagem = (e as { codigo?: string })?.codigo === 'ESCREVA_A_MENSAGEM' ? (e as Error).message : mensagemDeErro(e);
      await urbiVerso.alertar({ titulo: dizer.falhou, mensagem, tipo: 'erro' });
      return null;
    }
  }

  /**
   * Grava como o `agir` (a trava, a releitura e o aviso à lista), mas a falha volta a quem chamou: dentro
   * de `formularioQueSalva`, o formulário reabre com o digitado e a frase dela (#187). Terminou com a pessoa em
   * outra tela da mesma conta: `comResultadoDito` avisa, e quem chamou não segue.
   */
  async gravar<T>(dizer: Dizer<T>, fn: () => Promise<T>): Promise<T> {
    if (!this.vida.vivo()) throw new ContaTrocada();
    if (this.ocupado) throw new Error('Outra ação desta negociação ainda está em andamento. Espere terminar e envie de novo.');
    emVoo.add(this.chave);
    // A que está na tela: quem grava pode ser a de antes, com o diálogo aberto enquanto a pessoa saiu e voltou.
    this.atual?.redesenhar();
    const enviado = async () => {
      try {
        return await this.naConta.esperar(fn());
      } finally {
        // A trava cai só depois da releitura: os botões voltam já com o estado novo (nada se decide duas vezes).
        try {
          await this.reler();
        } finally {
          emVoo.delete(this.chave);
          this.atual?.redesenhar();
        }
      }
    };
    return comResultadoDito(this.naConta, () => !!this.atual, this.cliente, dizer, enviado);
  }

  /**
   * O POST de uma proposta desta negociação. Falha ambígua: confere a escada (`conferirProposta`); a
   * proposta que entrou não é reenviada. `antes` é a escada da tela, lida antes do envio.
   */
  private async postarProposta(corpo: Record<string, unknown>): Promise<Linha> {
    const antes = new Set(((this.s.detalhe?.propostas ?? []) as Linha[]).map((p) => Number(p.id)));
    try {
      return await this.naConta.esperar(enviar('POST', `/negociacoes/${this.id}/propostas`, corpo));
    } catch (e) {
      if (this.naConta.encerrado(e)) throw e;
      return conferirProposta(this.naConta, e, this.id, antes, String(corpo.direcao), Number(corpo.valor_c));
    }
  }

  /**
   * Nova contraproposta (D-120): a do corretor (ou do negociador humano), sem depender de sugestão. Sai
   * pelo portal ou pelo Fazer agora, com as validações de 10.9.7 no backend. Abaixo do ponto de recuo, o
   * corretor recebe o aviso e confirma (fica na trilha de auditoria); o negociador humano é bloqueado.
   */
  novaContraproposta() {
    return this.semAvisoDeOutraConta(() => this.novaContrapropostaNaConta());
  }

  private async novaContrapropostaNaConta() {
    const m = this.s.mandato;
    const concessoes = ((m?.concessoes ?? []) as Linha[]).filter((c) => c.item);
    // Uma janela do Fazer agora por envio, que fecha a cada falha, antes de o formulário reabrir: nunca duas
    // abertas nem um link aberto sem a proposta gravada.
    const envio: { janela: JanelaDoWhatsapp | null } = { janela: null };
    const r = await formularioQueSalva<Linha>({
      titulo: 'Nova contraproposta',
      mensagem: 'A sua contraproposta, sem depender de sugestão. O app confere o mandato antes de enviar: passo, rodadas, concessões, validade e sigilo.',
      campos: [
        { nome: 'valor', tipo: 'texto', rotulo: 'Valor (R$)', placeholder: '1.400.000', obrigatorio: true },
        { nome: 'condicoes', tipo: 'texto', rotulo: 'Condições (opcional)', placeholder: 'à vista, entrada de 30%' },
        ...(concessoes.length
          ? [{ nome: 'concessao', tipo: 'selecao' as const, rotulo: 'Concessão (do mandato)', valor: '', opcoes: [{ valor: '', rotulo: 'Nenhuma' }, ...concessoes.map((c) => ({ valor: String(c.item), rotulo: `${c.item} ↔ ${c.contrapartida}` }))] }]
          : []),
        { nome: 'validade_horas', tipo: 'texto', rotulo: 'Vale por (horas; vazio = a do mandato)', placeholder: m?.validade_contraproposta_horas ? String(m.validade_contraproposta_horas) : '48' },
        { nome: 'mensagem', tipo: 'texto_longo', rotulo: 'Mensagem ao cliente (opcional)', placeholder: 'Em branco, sai a mensagem montada pelo app.' },
        { nome: 'canal', tipo: 'selecao', rotulo: 'Enviar por', valor: 'portal', opcoes: [{ valor: 'portal', rotulo: 'Portal do cliente' }, { valor: 'wa_me', rotulo: 'Fazer agora (WhatsApp do seu celular)' }] },
      ],
      rotuloConfirmar: 'Enviar contraproposta',
      gesto: this.vida,
      naoEnviado: this.naoEnviado,
      aviso: null,
      salvar: async (v) => {
        const valor_c = centavosDigitados(v.valor);
        if (!valor_c) throw valorInvalido('1.400.000');
        const item = concessoes.find((c) => String(c.item) === String(v.concessao ?? ''));
        const horas = Number(String(v.validade_horas ?? '').trim());
        const canal = v.canal === 'wa_me' ? 'wa_me' : 'portal';
        const corpo: Record<string, unknown> = {
          direcao: 'vendedor',
          valor_c,
          canal,
          condicoes: v.condicoes ? String(v.condicoes) : null,
          concessao: item ? String(item.item) : null,
          contrapartida: item ? String(item.contrapartida) : null,
          ...(Number.isInteger(horas) && horas > 0 ? { validade_horas: horas } : {}),
          ...(String(v.mensagem ?? '').trim() ? { mensagem: String(v.mensagem).trim() } : {}),
        };
        const janela = (envio.janela = canal === 'wa_me' ? new JanelaDoWhatsapp() : null);
        try {
          return await this.enviarContraproposta(corpo, valor_c, janela);
        } catch (e) {
          // Fecha a desta tentativa; a próxima abre outra no próprio clique.
          janela?.fechar();
          throw e;
        }
      },
    });
    const janela = envio.janela;
    janela?.fechar();
    if (!r || janela?.entregue) return;
    if (!janela) return void urbiVerso.notificar(contrapropostaEnviada(null), 'sucesso');
    // Gravou, mas a resposta (com o texto e o link) se perdeu: nada é reenviado; o corretor escreve à mão.
    if (r.conferida) await this.vida.esperar(urbiVerso.alertar({ titulo: 'Contraproposta registrada', mensagem: `A resposta demorou, mas a contraproposta de ${reais(r.valor_c)} já está nas Rodadas. A mensagem pronta não chegou: escreva ao cliente pelo WhatsApp do seu celular.`, tipo: 'info' }));
    else await this.mensagemPronta(r);
  }

  /** Aba barrada pelo navegador: o texto e o link vão para o corretor copiar e abrir à mão. */
  private mensagemPronta(r: Linha) {
    return urbiVerso.alertar({ titulo: 'Mensagem pronta', mensagem: [r.texto ?? '', r.link ? `Abra no WhatsApp: ${r.link}` : ''].filter(Boolean).join('\n\n'), tipo: 'info' });
  }

  /**
   * Um envio da Nova contraproposta. D-120: a recusa só por ficar abaixo do recuo pede a confirmação do
   * corretor, NESTE envio; só confirmado vai o segundo POST, com a marca (fica na trilha de auditoria). O
   * negociador humano nunca confirma (`abaixoDoRecuoConfirmavel`, e o backend ignora a marca dele). Não
   * confirmou: nada sai, e o formulário reabre com o digitado. O primeiro POST foi recusado (422, nada
   * gravado), então o segundo nunca duplica; o reenvio pelo formulário reaberto começa de novo sem a marca.
   * São duas gravações: com a pergunta aberta nada está em voo, e a trava fica livre.
   */
  private async enviarContraproposta(corpo: Record<string, unknown>, valor_c: number, janela: JanelaDoWhatsapp | null): Promise<Linha> {
    const postar = (c: Record<string, unknown>) =>
      this.gravar({ feito: () => contrapropostaEnviada(janela), falhou: 'Não foi possível enviar a contraproposta' }, async () => {
        const r = await this.postarProposta(c);
        janela?.receber(r);
        return r;
      });
    try {
      return await postar(corpo);
    } catch (e) {
      if (this.vida.encerrado(e) || !abaixoDoRecuoConfirmavel(e)) throw e;
      const sim = await this.confirmar({
        titulo: 'Abaixo do ponto de recuo',
        mensagem: `${reais(valor_c)} fica abaixo do ponto de recuo do mandato. Enviar mesmo assim? O envio fica registrado na trilha de auditoria, com o seu nome.`,
        rotuloConfirmar: 'Enviar abaixo do recuo',
        perigo: true,
      });
      if (!sim) throw new Error('A contraproposta fica abaixo do ponto de recuo e não foi enviada. Ajuste o valor ou cancele.');
      return postar({ ...corpo, confirmar_abaixo_do_recuo: true });
    }
  }

  /**
   * Registrar a decisão do proprietário (P15) sobre o acordo levado a ele: aceita (encerra ganha),
   * recusa, ou contraproposta do proprietário (`PATCH /propostas/:id`). Só o corretor.
   */
  registrarDecisao(decisao: 'aceita' | 'recusa' | 'contraproposta') {
    return this.semAvisoDeOutraConta(() => this.registrarDecisaoNaConta(decisao));
  }

  private async registrarDecisaoNaConta(decisao: 'aceita' | 'recusa' | 'contraproposta') {
    const acordo = ((this.s.detalhe?.propostas ?? []) as Linha[]).filter((p) => p.direcao === 'comprador' && p.estado === 'aceita').pop();
    if (!acordo) return;
    const corpo: Record<string, unknown> = { decisao };
    const dizer: Dizer<Linha> = {
      feito: (r) => (decisao === 'aceita' ? ganhaCom(r) : 'Decisão do proprietário registrada.'),
      falhou: 'Não foi possível registrar a decisão',
    };
    if (decisao === 'contraproposta') {
      // A decisão é condicionada no servidor (sob a trava: a proposta `aceita` e a negociação aguardando o
      // proprietário): repetida depois de gravar, dá 409 e nenhuma segunda rodada entra.
      await formularioQueSalva({
        titulo: 'Contraproposta do proprietário',
        gesto: this.vida,
        naoEnviado: this.naoEnviado,
        campos: [
          { nome: 'valor', tipo: 'texto', rotulo: 'Valor que o proprietário aceita (R$)', placeholder: '1.420.000', obrigatorio: true },
          { nome: 'condicoes', tipo: 'texto', rotulo: 'Condições (opcional)' },
        ],
        rotuloConfirmar: 'Registrar',
        aviso: 'Decisão do proprietário registrada.',
        salvar: async (v) => {
          const valor_c = centavosDigitados(v.valor);
          if (!valor_c) throw valorInvalido('1.420.000');
          return this.gravar(dizer, () => enviar('PATCH', `/propostas/${acordo.id}`, { ...corpo, valor_c, condicoes: v.condicoes ? String(v.condicoes) : null }));
        },
      });
      return;
    }
    const sim = await this.confirmar({
      titulo: decisao === 'aceita' ? 'O proprietário aceitou' : 'O proprietário recusou',
      mensagem: decisao === 'aceita'
        ? `A negociação se encerra como ganha por ${reais(acordo.valor_c)}, e o negócio fica com esse valor.`
        : 'A oferta do comprador fica recusada e a negociação volta para você.',
      rotuloConfirmar: 'Registrar decisão',
    });
    if (!sim) return;
    const r = await this.agir(dizer, () => enviar('PATCH', `/propostas/${acordo.id}`, corpo));
    if (r) urbiVerso.notificar(dizer.feito(r), 'sucesso');
  }

  /** Encerrar (menu "mais" do cabeçalho): ganha com o valor final, ou perdida com o motivo. */
  encerrar(como: 'ganha' | 'perdida') {
    return this.semAvisoDeOutraConta(async () => {
      const oferta = this.ultimaOferta();
      const formulario: { titulo: string; mensagem?: string; campos: CampoFormulario[]; rotuloConfirmar: string } =
        como === 'ganha'
          ? {
              titulo: 'Encerrar como ganha',
              mensagem: 'O valor final passa a ser o valor do negócio, e o app calcula a comissão deste negócio.',
              campos: [{ nome: 'valor', tipo: 'texto', rotulo: 'Valor final (R$)', obrigatorio: true, valor: oferta ? (oferta.valor_c / 100).toLocaleString('pt-BR') : '' }],
              rotuloConfirmar: 'Encerrar como ganha',
            }
          : {
              titulo: 'Encerrar como perdida',
              campos: [{ nome: 'motivo', tipo: 'selecao', rotulo: 'Motivo', obrigatorio: true, opcoes: MOTIVOS_PERDA.map((mo) => ({ valor: mo, rotulo: ROTULO_MOTIVO_PERDA[mo] ?? mo })) }],
              rotuloConfirmar: 'Encerrar como perdida',
            };
      // O encerramento é condicionado no servidor (`atualizarSe` no estado lido): repetido depois de gravar,
      // dá 409 NEGOCIACAO_ENCERRADA, e o evento não se publica duas vezes.
      const dizer: Dizer<Linha> = { feito: (r) => (como === 'ganha' ? ganhaCom(r) : 'Negociação encerrada como perdida.'), falhou: 'Não foi possível encerrar a negociação' };
      const r = await formularioQueSalva<Linha>({
        ...formulario,
        gesto: this.vida,
        naoEnviado: this.naoEnviado,
        aviso: null,
        salvar: async (v) => {
          const corpo: Record<string, unknown> = { estado: como };
          if (como === 'ganha') {
            const valor_c = centavosDigitados(v.valor);
            if (!valor_c) throw valorInvalido('1.400.000');
            corpo.valor_final_c = valor_c;
          } else corpo.motivo_perda = String(v.motivo);
          return this.gravar(dizer, () => enviar('PATCH', `/negociacoes/${this.id}`, corpo));
        },
      });
      if (r) urbiVerso.notificar(dizer.feito(r), 'sucesso');
    });
  }

  ultimaOferta(): Linha | null {
    const ofertas = (this.s.detalhe?.propostas ?? []).filter((p: Linha) => p.direcao === 'comprador');
    return ofertas[ofertas.length - 1] ?? null;
  }

  pedirSugestao() {
    return this.semAvisoDeOutraConta(() => this.pedirSugestaoNaConta());
  }

  private async pedirSugestaoNaConta() {
    // A IA falhou (503 IA_INDISPONIVEL, antes de gravar): o formulário reabre com o que foi colado. A falha
    // ambígua (o servidor pode ter rodado o Negociador, que em "faz sozinho" envia) não reenvia às cegas:
    // relê a negociação e, se ela mudou, o pedido chegou.
    const r = await formularioQueSalva<Linha>({
      titulo: 'Pedir sugestão ao Negociador',
      gesto: this.vida,
      naoEnviado: this.naoEnviado,
      mensagem: 'Cole o que o cliente disse por último, se houver. O Negociador sugere o próximo movimento dentro do mandato; nada é enviado sem a sua aprovação, salvo em "faz sozinho".',
      campos: [{ nome: 'mensagem_cliente', tipo: 'texto_longo', rotulo: 'O que o cliente disse (opcional)' }],
      rotuloConfirmar: 'Pedir sugestão',
      aviso: null,
      salvar: (v) =>
        this.gravar({ feito: respostaDaSugestao, falhou: 'Não foi possível pedir a sugestão' }, async () => {
          const antes = marcaDaNegociacao(this.s.detalhe);
          try {
            return await this.naConta.esperar(enviar('POST', `/negociacoes/${this.id}/sugestao`, { mensagem_cliente: v.mensagem_cliente ? String(v.mensagem_cliente) : null, canal: 'portal' }));
          } catch (e) {
            if (this.naConta.encerrado(e) || !falhaAmbigua(e)) throw e;
            let depois: Linha | null;
            try {
              depois = await this.naConta.esperar(chamarApi(`/negociacoes/${this.id}`));
            } catch (e2) {
              if (this.naConta.encerrado(e2)) throw e2;
              throw new GravacaoEmDuvida(FRASE_SUGESTAO_EM_DUVIDA);
            }
            // Sem mudança na releitura não prova que nada foi feito (o Negociador pode ainda estar rodando ou a
            // marca não mudar): frase de dúvida, nunca o convite a reenviar.
            if (marcaDaNegociacao(depois) === antes) throw new GravacaoEmDuvida(FRASE_SUGESTAO_EM_DUVIDA);
            return { conferida: true } as Linha;
          }
        }),
    });
    if (!r) return;
    if (r.conferida) urbiVerso.notificar(respostaDaSugestao(r), 'info');
    else if (r.passagem) urbiVerso.notificar(`A negociação passou a você: ${motivosDaPassagem(r.motivos_passagem ?? []) || 'o Negociador pediu.'}`, 'info');
    else if (r.enviada) urbiVerso.notificar(respostaDaSugestao(r), 'sucesso');
  }

  /** A sugestão traz contraproposta? Só ela se aprova; a só em texto o corretor revisa e envia (D-111). */
  temContraproposta(): boolean {
    return !!this.s.detalhe?.sugestao?.resposta?.contraproposta?.valor_c;
  }

  /** Enviar (portal) ou Fazer agora (WhatsApp do celular) a contraproposta sugerida, com a mensagem montada. */
  async aprovar(canal: 'portal' | 'wa_me') {
    const sugestao = this.s.detalhe?.sugestao;
    if (!sugestao) return;
    // Só texto não se aprova (a rota responde ESCREVA_A_MENSAGEM): vai para a revisão do texto.
    if (!this.temContraproposta()) return this.editar();
    const janela = canal === 'wa_me' ? new JanelaDoWhatsapp() : null;
    const r = await this.agir({ feito: () => contrapropostaEnviada(janela), falhou: 'Não foi possível enviar' }, async () => {
      try {
        const resposta = await this.naConta.esperar(enviar('POST', `/negociacoes/${this.id}/decisao`, { acao: 'aprovar', execucao_id: sugestao.execucao_id, canal }));
        janela?.receber(resposta);
        return resposta;
      } finally {
        janela?.fechar(); // sem o link, fecha antes de qualquer alerta aparecer
      }
    });
    if (!r) return janela?.fechar();
    if (!janela) urbiVerso.notificar(contrapropostaEnviada(null), 'sucesso');
    else if (!janela.entregue) await this.mensagemPronta(r);
  }

  /**
   * Editar (D-111). Só texto: o rascunho vem no campo, a mensagem é obrigatória e sai como do corretor.
   * Contraproposta: o valor vem preenchido e só vai se mudar (sem as condições, a concessão e a
   * contrapartida do modelo); a mensagem começa vazia e, em branco, sai a montada pelo app.
   */
  editar() {
    return this.semAvisoDeOutraConta(() => this.editarNaConta());
  }

  private async editarNaConta() {
    const sugestao = this.s.detalhe?.sugestao;
    if (!sugestao) return;
    const rascunho = String(sugestao.resposta?.mensagem ?? '');
    // A decisão reserva a sugestão no servidor (`atualizarSe` na execução pendente, sob a trava, com as
    // garantias de 10.9.7 refeitas): repetida depois de gravar, dá 409 SUGESTAO_JA_DECIDIDA, nunca dois envios.
    if (!this.temContraproposta()) {
      await formularioQueSalva({
        titulo: 'Revisar e enviar',
        gesto: this.vida,
        naoEnviado: this.naoEnviado,
        mensagem: 'O texto do Negociador é só um rascunho: revise e envie com as suas palavras. O app confere de novo que nada revele o sigilo.',
        campos: [{ nome: 'mensagem', tipo: 'texto_longo', rotulo: 'Mensagem ao cliente', valor: rascunho, obrigatorio: true }],
        rotuloConfirmar: 'Enviar pelo portal',
        aviso: 'Mensagem enviada pelo portal do cliente.',
        salvar: async (v) => {
          const mensagem = String(v.mensagem ?? '').trim();
          if (!mensagem) throw new Error('Escreva a mensagem ao cliente.');
          return this.gravar({ feito: () => 'Mensagem enviada pelo portal do cliente.', falhou: 'Não foi possível enviar a mensagem' }, () => enviar('POST', `/negociacoes/${this.id}/decisao`, { acao: 'editar', execucao_id: sugestao.execucao_id, canal: 'portal', mensagem }));
        },
      });
      return;
    }
    const cp = sugestao.resposta.contraproposta;
    await formularioQueSalva({
      titulo: 'Editar a sugestão',
      gesto: this.vida,
      naoEnviado: this.naoEnviado,
      mensagem: `O app confere de novo as regras do mandato: abaixo do recuo, passo maior que o permitido ou texto que revele o sigilo não são enviados.${rascunho ? `\n\nRascunho do Negociador (só referência): ${rascunho}` : ''}`,
      campos: [
        { nome: 'valor', tipo: 'texto', rotulo: 'Valor da contraproposta (R$)', valor: (cp.valor_c / 100).toLocaleString('pt-BR') },
        { nome: 'mensagem', tipo: 'texto_longo', rotulo: 'Mensagem ao cliente (opcional)', valor: '', placeholder: 'Em branco, sai a mensagem montada pelo app.' },
      ],
      rotuloConfirmar: 'Enviar pelo portal',
      aviso: 'Contraproposta enviada pelo portal do cliente.',
      salvar: async (v) => {
        const digitado = String(v.valor ?? '').trim();
        const valor_c = digitado ? centavosDigitados(digitado) : cp.valor_c;
        if (!valor_c) throw valorInvalido('1.380.000');
        const mensagem = String(v.mensagem ?? '').trim();
        return this.gravar({ feito: () => contrapropostaEnviada(null), falhou: 'Não foi possível enviar a contraproposta' }, () =>
          enviar('POST', `/negociacoes/${this.id}/decisao`, {
            acao: 'editar', execucao_id: sugestao.execucao_id, canal: 'portal',
            ...(valor_c !== cp.valor_c ? { contraproposta: { valor_c, validade_horas: cp.validade_horas ?? null } } : {}),
            ...(mensagem ? { mensagem } : {}),
          }),
        );
      },
    });
  }

  async descartar() {
    const sugestao = this.s.detalhe?.sugestao;
    if (!sugestao) return;
    await this.agir({ feito: () => 'Sugestão descartada.', falhou: 'Não foi possível descartar' }, () => enviar('POST', `/negociacoes/${this.id}/decisao`, { acao: 'descartar', execucao_id: sugestao.execucao_id }));
  }

  registrarOferta() {
    return this.semAvisoDeOutraConta(() => this.registrarOfertaNaConta());
  }

  private async registrarOfertaNaConta() {
    // O registro é um POST de proposta: a falha ambígua confere a escada (`postarProposta`).
    await formularioQueSalva({
      titulo: 'Registrar oferta do cliente',
      gesto: this.vida,
      naoEnviado: this.naoEnviado,
      campos: [
        { nome: 'valor', tipo: 'texto', rotulo: 'Valor oferecido (R$)', placeholder: '1.320.000', obrigatorio: true },
        { nome: 'condicoes', tipo: 'texto', rotulo: 'Condições (opcional)' },
        campoValeAte(),
      ],
      rotuloConfirmar: 'Registrar',
      aviso: null,
      salvar: async (v) => {
        const valor_c = centavosDigitados(v.valor);
        if (!valor_c) throw valorInvalido('1.320.000');
        return this.gravar({ feito: () => 'Oferta do cliente registrada.', falhou: 'Não foi possível registrar a oferta' }, () => this.postarProposta(corpoDaOferta(v, valor_c)));
      },
    });
  }

  async conduzir(acao: 'assumir' | 'devolver') {
    const dizer = acao === 'assumir'
      ? { feito: () => 'Você assumiu a negociação.', falhou: 'Não foi possível assumir' }
      : { feito: () => 'Negociação devolvida ao Negociador.', falhou: 'Não foi possível devolver' };
    await this.agir(dizer, () => enviar('POST', `/negociacoes/${this.id}/${acao}`, {}));
  }

  /** Aceite final (só o corretor): a última oferta do comprador vai ao proprietário. */
  passarAoProprietario() {
    return this.semAvisoDeOutraConta(() => this.passarAoProprietarioNaConta());
  }

  private async passarAoProprietarioNaConta() {
    const oferta = this.ultimaOferta();
    if (!oferta) return;
    const ok = await this.confirmar({
      titulo: 'Levar ao proprietário',
      mensagem: `A oferta de ${reais(oferta.valor_c)} vai ao proprietário para decisão. Daqui em diante nada é enviado ao cliente até a decisão dele.`,
      rotuloConfirmar: 'Levar ao proprietário',
    });
    if (!ok) return;
    await this.agir({ feito: () => 'A oferta foi levada ao proprietário.', falhou: 'Não foi possível levar ao proprietário' }, () => enviar('POST', `/negociacoes/${this.id}/decisao`, { acao: 'aceitar_acordo', proposta_id: oferta.id }));
  }
}

let aberta: { conta: number | null; n: NegociacaoAberta } | null = null;

/** A negociação aberta: uma por vez, da conta ativa; uma visita nova relê do zero. */
export function negociacaoDe(id: number): NegociacaoAberta {
  const conta = contaDeTrabalho();
  if (!aberta || aberta.conta !== conta || aberta.n.id !== id || !aberta.n.emUso) {
    aberta = { conta, n: new NegociacaoAberta(id, conta) };
  }
  return aberta.n;
}

abstract class ColunaDaNegociacao extends LitElement {
  @property({ type: Number }) negociacaoId = 0;
  protected n: NegociacaoAberta | null = null;
  private soltar?: () => void;

  connectedCallback() {
    super.connectedCallback();
    this.n = negociacaoDe(this.negociacaoId);
    this.soltar = this.n.ouvir(() => this.requestUpdate());
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this.soltar?.();
  }
}

// ---------------------------------------------------------------------------------------------------
// A lista (rodada 5, roteiro 3.3): uma fileira de filtros e uma tabela de cinco colunas na largura toda; no celular, uma
// lista de duas linhas. A mesma em Clientes › Negociações e em `/negociacoes`, a tela do negociador humano, onde a rota
// só devolve as atribuídas a ele. Escolher chama `aoEscolher`, que abre a negociação como página. Nada do mandato.

const ICONE_CONDUZ: Record<string, string> = { ia: 'fa-solid fa-handshake', humano: 'fa-solid fa-user-tie', corretor: 'fa-solid fa-user' };

@customElement('pc-negociacoes-lista')
export class PcNegociacoesLista extends LitElement {
  @property({ attribute: false }) aoEscolher: (id: number) => void = () => {};
  @state() private linhas: Linha[] = [];
  @state() private carregando = true;
  @state() private falha = false;
  private geracao = 0;
  private soltarCelular = () => {};

  private aoMudar = () => void this.carregar();

  connectedCallback() {
    super.connectedCallback();
    void this.carregar();
    window.addEventListener(EVENTO_NEGOCIACAO_MUDOU, this.aoMudar);
    // J/K (11.0.6): a primeira tecla abre a primeira ou a última; daí em diante, é o `pc-vizinhos`.
    registrarLista(this, { ids: () => this.linhas.map((n) => Number(n.id)), atual: () => null, escolher: (id) => this.aoEscolher(id) });
    this.soltarCelular = escutarCelular(() => this.requestUpdate());
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    soltarLista(this);
    this.soltarCelular();
    window.removeEventListener(EVENTO_NEGOCIACAO_MUDOU, this.aoMudar);
    // Fora da página, a resposta tardia não vale mais (nem grava a ordem do J/K, nem pede a página seguinte).
    this.geracao++;
  }

  private filtro() {
    const id = filtrosDaUrl().get('neg');
    return FILTROS.find((f) => f.id === id) ?? FILTROS[0];
  }

  private async carregar() {
    const g = ++this.geracao;
    this.carregando = true;
    this.falha = false;
    try {
      const f = this.filtro();
      const rota = `/negociacoes?estado=${f.estados}&por_pagina=100`;
      const vida = gesto();
      const r = await vida.esperar(chamarApi(rota));
      let dados: Linha[] = r.dados;
      // A vez é filtrada na tela: sem todas as páginas, a que espera a pessoa poderia ficar de fora.
      for (let p = 2; f.vez && p <= Number(r.paginas ?? 1) && g === this.geracao; p++) {
        dados = dados.concat((await vida.esperar(chamarApi(`${rota}&pagina=${p}`))).dados);
      }
      if (g !== this.geracao) return;
      if (f.vez) {
        // Negociação que mudou de página entre as leituras não se repete.
        dados = [...new Map(dados.map((n) => [n.id, n])).values()].filter((n) => vezDe(n as { estado: string; conduzida_por: string }, soNegociador()) === f.vez);
      }
      this.linhas = dados;
      const ids = dados.map((n) => Number(n.id));
      conferirVolta('negociacoes', ids, f.id);
      guardarOrdem('negociacoes', ids, f.id);
    } catch (e) {
      if (g !== this.geracao || ehContaTrocada(e)) return;
      console.error('[portal_corretor]', e);
      this.falha = true;
    } finally {
      if (g === this.geracao) this.carregando = false;
    }
  }

  private fileira() {
    const opcao = (f: (typeof FILTROS)[number]) => ({ id: f.id, rotulo: f.rotulo, valor: f.id === 'andamento' ? '' : f.id });
    const atual = this.filtro().id;
    return filtros({
      chave: 'neg',
      opcoes: FILTROS.filter((f) => NA_FILEIRA.includes(f.id)).map(opcao),
      ativo: NA_FILEIRA.includes(atual) ? atual : '',
      mais: {
        campos: [{ nome: 'neg', tipo: 'selecao', rotulo: 'Com quem está', placeholder: 'Todos', opcoes: FILTROS.filter((f) => !NA_FILEIRA.includes(f.id)).map((f) => ({ valor: f.id, rotulo: f.rotulo })) }],
      },
      aoMudar: () => void this.carregar(),
    });
  }

  /** O selo de quem tem a vez; na pausada e nas encerradas, o estado. */
  private selo(n: Linha) {
    const vez = vezDe(n as { estado: string; conduzida_por: string }, soNegociador());
    const s = vez ? VEZ[vez] : { rotulo: ROTULO_ESTADO[n.estado] ?? n.estado, cor: COR_ESTADO[n.estado] ?? 'padrao' };
    return html`<urbi-badge cor=${s.cor}>${s.rotulo}</urbi-badge>`;
  }

  /** Até quando a proposta vale (`proposta_vale_ate`); encerrada não tem prazo. */
  private prazoDe(n: Linha) {
    if (n.estado === 'ganha' || n.estado === 'perdida') return nothing;
    return prazo(prazoCurto(n.proposta_vale_ate, { fuso: fusoDaConta(), vencido: 'venceu' }), { hojeAlerta: true });
  }

  private colunas() {
    const rodada = (n: Linha) => [n.rodadas ? `rodada ${n.rodadas}` : '', n.ultima_rodada_em ? haQuanto(n.ultima_rodada_em) : ''].filter(Boolean).join(' · ');
    return [
      { id: 'negociacao', label: 'Negociação', render: (n: Linha) => quemE(n.contato_nome ?? 'Cliente', imovelDe(n) ?? n.codigo ?? '', deOndeVoltou('negociacoes', Number(n.id))) },
      { id: 'oferta', label: 'Última oferta', render: (n: Linha) => html`<urbi-stack><urbi-prosa>${n.ultima_oferta_c ? reaisCompactos(n.ultima_oferta_c) : 'Sem oferta'}</urbi-prosa>${rodada(n) ? html`<urbi-prosa papel="dica">${rodada(n)}</urbi-prosa>` : nothing}</urbi-stack>` },
      { id: 'vez', label: 'A vez é de', render: (n: Linha) => this.selo(n) },
      { id: 'prazo', label: 'Prazo', render: (n: Linha) => { const p = this.prazoDe(n); return p === nothing ? html`<urbi-prosa papel="dica">—</urbi-prosa>` : p; } },
      { id: 'conduz', label: 'Quem negocia', render: (n: Linha) => html`<urbi-linha alinhar="centro"><urbi-avatar nome=${quemConduz(n)} icone=${ICONE_CONDUZ[n.conduzida_por] ?? 'fa-solid fa-user'} tamanho="24"></urbi-avatar><urbi-prosa inline>${quemConduz(n)}</urbi-prosa></urbi-linha>` },
    ];
  }

  private linha = (n: Linha) =>
    linhaNoCelular(
      n.contato_nome ?? 'Cliente',
      [imovelDe(n) ?? n.codigo, n.ultima_oferta_c ? reaisCompactos(n.ultima_oferta_c) : 'sem oferta'].filter(Boolean).join(' · '),
      html`${this.prazoDe(n)}${this.selo(n)}`,
      deOndeVoltou('negociacoes', Number(n.id)),
    );

  private vazio() {
    if (this.filtro().id !== 'andamento') return estadoVazio({ icone: 'fa-solid fa-filter', mensagem: 'Nenhuma negociação com este filtro', dica: 'Mude o filtro.' });
    return soNegociador()
      ? estadoVazio({ icone: 'fa-solid fa-handshake', mensagem: 'Nenhuma negociação atribuída a você aqui', dica: 'O corretor atribui as negociações que você conduz.' })
      : estadoVazio({ icone: 'fa-solid fa-handshake', mensagem: 'Nenhuma negociação aqui', dica: 'Comece por Criar › Nova proposta.' });
  }

  private lista() {
    if (this.falha) return estadoErro({ mensagem: 'Não foi possível carregar as negociações agora.', aoTentar: () => void this.carregar() });
    if (this.carregando) return estadoCarregando('Carregando negociações…');
    if (!this.linhas.length) return this.vazio();
    return noCelular()
      ? html`<urbi-lista clicavel separador .itens=${this.linhas} .render_item=${this.linha} @urbi:lista-click=${(e: CustomEvent) => this.aoEscolher(Number((e.detail.item as Linha).id))}></urbi-lista>`
      : html`<urbi-tabela clicavel .colunas=${this.colunas()} .linhas=${this.linhas} @urbi:tabela-click=${(e: CustomEvent) => this.aoEscolher(Number((e.detail.linha as Linha).id))}></urbi-tabela>`;
  }

  render() {
    return html`<urbi-stack>${this.fileira()}${this.lista()}</urbi-stack>`;
  }
}

// ---------------------------------------------------------------------------------------------------
// A página do Negócio (rodada 5, #460; `specs/telas/rodada5/ROTEIRO.md` § 3.7): quatro cartões. Na principal, Sua decisão
// (muda com o estado e usa só as ações que já existiam) e Rodadas; na lateral, O que o proprietário aceita (o mandato,
// uma vez, "só você vê") e Resumo. No cabeçalho, quem é, a rodada, de quem é a vez e o prazo.

const encerrada = (d: Linha) => d.estado === 'ganha' || d.estado === 'perdida';
const primeiroNome = (d: Linha) => String(d.contato_nome ?? '').trim().split(/\s+/)[0] || 'o cliente';
const textoDaRodada = (d: Linha): string => d.resumo?.rodada?.texto ?? `Rodada ${d.rodadas ?? 0}${d.mandato?.rodadas_max ? ` de ${d.mandato.rodadas_max}` : ''}`;
const ultimaProposta = (d: Linha): Linha | undefined => ((d.propostas ?? []) as Linha[]).at(-1);
/** A proposta ainda espera resposta? As outras o servidor já não aceita. */
const emAberto = (p: Linha) => !['aceita', 'recusada', 'substituida', 'expirada'].includes(p.estado);
/** Até quando a última proposta vale; decidida (ou fora de jogo), ela não tem mais prazo. */
const prazoDaProposta = (d: Linha) => (encerrada(d) || (ultimaProposta(d) && !emAberto(ultimaProposta(d)!)) ? null : prazoCurto(d.resumo?.proposta_vale_ate, { fuso: fusoDaConta(), vencido: 'venceu' }));
/** Quem está na tela conduz? O corretor, como `corretor`; o negociador humano, como `humano` (D7). */
const conduzo = (d: Linha) => d.conduzida_por === (soNegociador() ? 'humano' : 'corretor');

/**
 * De quem é a vez na página, que lê as propostas: a oferta registrada à mão pede a decisão do corretor, tenha ela passado a
 * negociação a ele (#497) ou, gravada antes disso, ficado em `aguardando_cliente`. Na tela do negociador humano, a vez é
 * dele só quando é ele quem conduz.
 */
function vezNaPagina(d: Linha, negociadorHumano: boolean): Vez | null {
  const vez = vezDe(d as { estado: string; conduzida_por: string }, negociadorHumano);
  const ultima = ultimaProposta(d);
  if (ultima?.direcao !== 'comprador' || !emAberto(ultima)) return vez;
  if (vez !== 'cliente' && !(d.estado === 'aguardando_corretor' && ultima.canal === 'registro')) return vez;
  return !negociadorHumano || d.conduzida_por === 'humano' ? 'voce' : 'corretor';
}

const A_VEZ: Record<Vez, string> = {
  voce: 'a vez é sua',
  negociador: 'a vez é do Negociador',
  corretor: 'a vez é do corretor',
  cliente: 'a vez é do cliente',
  proprietario: 'a vez é do proprietário',
};

/**
 * O cabeçalho da página: só da negociação que está na tela e já carregou; até lá, o título neutro, nunca o nome de quem
 * estava aberto antes. Nada do mandato entra aqui.
 */
export function cabecalhoDaNegociacao(id: number): Pick<Cabecalho, 'titulo' | 'subtitulo' | 'acoes'> {
  const n = aberta?.n;
  const d = n?.s.detalhe;
  if (!n || !d || n.id !== id || !n.emUso || aberta!.conta !== contaDeTrabalho()) return { titulo: 'Negociação' };
  const imovel: string | null = imovelDe(d);
  // Sem o cliente também, "Imóvel removido" não diria qual é: fica o código.
  const quemE = (!d.contato_nome && d.imovel_removido ? [] : [d.contato_nome, imovel]).filter(Boolean) as string[];
  // No celular o título fica só com o nome, e o imóvel abre a frase.
  const curto = noCelular() && quemE.length === 2;
  const vez = vezNaPagina(d, soNegociador());
  const p = prazoDaProposta(d);
  const frase = [curto ? imovel : null, textoDaRodada(d), vez ? A_VEZ[vez] : (ROTULO_ESTADO[d.estado] ?? d.estado).toLowerCase(), p ? (p.quando === 'vencido' ? 'a proposta venceu' : `vence ${p.texto}`) : null];
  return {
    // Contato e imóvel removidos: o código diz qual é, e as ações continuam.
    titulo: curto ? quemE[0] : quemE.join(' · ') || d.codigo || 'Negociação',
    subtitulo: frase.filter(Boolean).join(' · '),
    acoes: encerrada(d)
      ? []
      : [
          conduzo(d)
            ? { rotulo: 'Devolver ao Negociador', icone: 'fa-solid fa-robot', aoEscolher: () => void n.conduzir('devolver'), noMenu: true }
            : { rotulo: 'Assumir', icone: 'fa-solid fa-hand', aoEscolher: () => void n.conduzir('assumir'), noMenu: true },
          // Encerrar é só do corretor (spec 14).
          ...(soNegociador()
            ? []
            : ([
                { rotulo: 'Encerrar como ganha', icone: 'fa-solid fa-trophy', aoEscolher: () => void n.encerrar('ganha'), noMenu: true },
                { rotulo: 'Encerrar como perdida', icone: 'fa-solid fa-xmark', perigo: true, aoEscolher: () => void n.encerrar('perdida'), noMenu: true },
              ] as const)),
        ],
  };
}

/** Em que ponto está o cartão Sua decisão. Os seis primeiros cobrem as cinco linhas da tabela do roteiro (a sugestão pode vir bloqueada); os outros guardam as ações de sempre. */
export type Momento = 'encerrada' | 'com_proprietario' | 'bloqueada' | 'sugestao' | 'sem_mandato' | 'oferta' | 'sua_vez' | 'negociador' | 'humano' | 'corretor' | 'cliente' | 'pausada';

export function momentoDaDecisao(d: Linha, temMandato: boolean, negociadorHumano: boolean): Momento {
  if (encerrada(d)) return 'encerrada';
  if (d.estado === 'aguardando_proprietario') return 'com_proprietario';
  if (d.sugestao) return d.sugestao.bloqueado_por ? 'bloqueada' : 'sugestao';
  if (!temMandato) return 'sem_mandato';
  const vez = vezNaPagina(d, negociadorHumano);
  if (!vez) return 'pausada';
  if (vez === 'negociador') return d.conduzida_por === 'humano' ? 'humano' : 'negociador';
  if (vez !== 'voce') return vez as 'corretor' | 'cliente';
  const ultima = ultimaProposta(d);
  return ultima?.direcao === 'comprador' && emAberto(ultima) ? 'oferta' : 'sua_vez';
}

/** "hoje, 8h12", "ontem, 16h", "17 de dezembro, 10h": quando a proposta foi feita, no fuso da conta. */
function quando(iso: string): string {
  const dia = tituloDoDia(iso, fusoDaConta());
  return `${dia === 'Hoje' || dia === 'Ontem' ? dia.toLowerCase() : diaPorExtenso(iso, fusoDaConta())}, ${hora(iso, fusoDaConta())}`;
}

const ESPERA: Record<Vez, string> = { voce: 'Espera você', negociador: 'Espera o Negociador', corretor: 'Espera o corretor', cliente: 'Espera o cliente', proprietario: 'Espera o proprietário' };

/** A situação de uma rodada, pelo estado gravado na proposta; a última diz quem ela espera. `null`: nada a dizer. */
export function situacaoDaProposta(d: Linha, p: Linha, negociadorHumano: boolean, agora = Date.now()): { rotulo: string; cor: string } | null {
  if (p.estado === 'aceita') return d.estado === 'aguardando_proprietario' ? { rotulo: 'Com o proprietário', cor: 'info' } : { rotulo: 'Aceita', cor: 'sucesso' };
  if (p.estado === 'recusada') return { rotulo: 'Recusada', cor: 'padrao' };
  if (p.estado === 'substituida') return { rotulo: 'Substituída', cor: 'padrao' };
  if (p.estado === 'expirada') return { rotulo: 'Venceu', cor: 'padrao' };
  if (ultimaProposta(d)?.id !== p.id) return { rotulo: 'Respondida', cor: 'padrao' };
  if (encerrada(d)) return null;
  if (p.validade_ate && new Date(p.validade_ate).getTime() < agora) return { rotulo: 'Venceu', cor: 'alerta' };
  const vez = vezNaPagina(d, negociadorHumano);
  // A última proposta espera o outro lado: a do comprador, quem conduz; a do vendedor, o cliente.
  if (p.direcao === 'comprador' ? vez === 'cliente' || !vez : vez !== 'cliente') return null;
  return { rotulo: ESPERA[vez!], cor: VEZ[vez!].cor };
}

/** A garantia que não passou, dita como falta: a `descricao` que vem da rota é a frase de quando ela passa. */
const NAO_PASSOU: Record<Garantia, string> = {
  piso: 'contraproposta sem valor ou abaixo do ponto de recuo',
  passo: 'concedeu mais que o passo máximo ou que na rodada anterior',
  rodadas: 'passou do número de rodadas do mandato',
  concessoes: 'concedeu item fora do mandato ou sem a contrapartida',
  sigilo: 'o texto revela o recuo, o alvo ou a BATNA do vendedor',
  validade: 'o mandato não está vigente (ou falta a autorização do proprietário para fazer sozinho)',
  canal: 'canal indisponível',
};

const COMO: Record<string, string> = { registro: 'registrada à mão', portal: 'pelo portal', wa_me: 'pelo Fazer agora', whatsapp: 'pelo WhatsApp' };

@customElement('pc-negociacao-foco')
export class PcNegociacaoFoco extends ColunaDaNegociacao {
  /** Redesenha o app: o título, a frase e as ações do cabeçalho vêm da negociação (`cabecalhoDaNegociacao`). */
  @property({ attribute: false }) aoMudarCabecalho: () => void = () => {};
  private cabecalhoVisto = '';

  connectedCallback() {
    super.connectedCallback();
    void this.n!.carregar();
  }

  updated() {
    const c = cabecalhoDaNegociacao(this.negociacaoId);
    const agora = JSON.stringify([c.titulo, c.subtitulo, c.acoes?.map((a) => a.rotulo)]);
    if (agora === this.cabecalhoVisto) return;
    this.cabecalhoVisto = agora;
    this.aoMudarCabecalho();
  }

  /** Com um envio em voo, todos se apagam, e o principal mostra que há algo em andamento. */
  private botao(a: { rotulo: string; icone?: string; principal?: boolean; desabilitado?: boolean }, aoClicar: () => unknown) {
    const n = this.n!;
    return html`<urbi-botao variante=${a.principal ? 'primario' : 'secundario'} icone=${a.icone ?? nothing}
      ?desabilitado=${!!a.desabilitado || n.ocupado} ?carregando=${!!a.principal && n.ocupado} @click=${() => void aoClicar()}>${a.rotulo}</urbi-botao>`;
  }

  /**
   * O cartão que pede a decisão: o que está na mesa, por que parou, o prazo e os botões. Uma ação principal; a alternativa
   * ao lado; o resto no menu. O aceite final é sempre do corretor (D-98): o negociador humano lê isso no lugar do botão.
   */
  private suaDecisao(d: Linha) {
    const n = this.n!;
    const humano = soNegociador();
    const momento = momentoDaDecisao(d, !!n.s.mandato, humano);
    if (momento === 'encerrada') return nothing;
    const oferta = n.ultimaOferta();
    const s = d.sugestao as Linha | null;
    if (d.imovel_removido && momento !== 'com_proprietario') return this.semImovel(!!s, humano);
    const semIa = n.s.ia === false;

    const levar = this.acaoLevar(oferta);
    const registrar: Acao = { rotulo: 'Registrar oferta do cliente', icone: 'fa-solid fa-plus', aoEscolher: () => void n.registrarOferta() };
    const contra: Acao = { rotulo: 'Nova contraproposta', icone: 'fa-solid fa-reply', aoEscolher: () => void n.novaContraproposta() };
    const pedir: Acao = { rotulo: 'Pedir sugestão ao Negociador', icone: 'fa-solid fa-wand-magic-sparkles', aoEscolher: () => void n.pedirSugestao() };
    const descartar: Acao = { rotulo: 'Descartar', icone: 'fa-solid fa-trash', perigo: true, aoEscolher: () => void n.descartar() };
    const definir: Acao = { rotulo: 'Definir o mandato', icone: 'fa-solid fa-file-shield', aoEscolher: () => void (n.s.editandoMandato = true) };
    const pedirNoMenu = semIa ? [] : [pedir];
    const comoBotao = (a: Acao, principal = false) => this.botao({ rotulo: a.rotulo, icone: a.icone, principal }, () => a.aoEscolher?.());

    let titulo: string;
    let corpo: unknown = nothing;
    let botoes: unknown;
    let mais: Acao[];
    if (momento === 'com_proprietario') {
      titulo = 'O acordo está com o proprietário';
      const acordo = ((d.propostas ?? []) as Linha[]).filter((p) => p.direcao === 'comprador' && p.estado === 'aceita').at(-1);
      corpo = html`<urbi-prosa>${acordo ? `${d.contato_nome ?? 'O cliente'} ofereceu ${reaisCompactos(acordo.valor_c)}. ` : ''}${humano ? 'O corretor registra a decisão dele.' : 'Registre a decisão dele.'}</urbi-prosa>`;
      botoes = humano
        ? nothing
        : html`${this.botao({ rotulo: 'Aceita', icone: 'fa-solid fa-check', principal: true }, () => n.registrarDecisao('aceita'))}
            ${this.botao({ rotulo: 'Recusa', icone: 'fa-solid fa-xmark' }, () => n.registrarDecisao('recusa'))}
            ${d.imovel_removido ? nothing : this.botao({ rotulo: 'Contraproposta do proprietário', icone: 'fa-solid fa-reply' }, () => n.registrarDecisao('contraproposta'))}`;
      if (d.imovel_removido) corpo = html`${corpo}<urbi-prosa papel="secundario">O imóvel desta negociação foi removido: não dá para registrar proposta nova.</urbi-prosa>`;
      mais = [...(d.imovel_removido ? [] : [registrar]), ...(!n.s.mandato && !humano ? [definir] : []), ...(s ? [{ ...descartar, rotulo: 'Descartar a sugestão' }] : [])];
    } else if (momento === 'sugestao' || momento === 'bloqueada') {
      const r = (s!.resposta ?? {}) as Linha;
      const cp = r.contraproposta as Linha | null | undefined;
      const bloqueada = momento === 'bloqueada';
      titulo = cp?.valor_c ? `Negociador sugere responder ${reaisCompactos(cp.valor_c)}` : 'Negociador sugere uma mensagem ao cliente';
      const termos = cp ? [cp.condicoes, cp.concessao ? `${cp.concessao} ↔ ${cp.contrapartida ?? ''}` : null].filter(Boolean).join(' · ') : '';
      const conferidas = (ok: boolean) => ((s!.validacoes ?? []) as Linha[]).filter((v) => !!v.ok === ok).map((v) => (ok ? v.descricao : NAO_PASSOU[v.garantia as Garantia] ?? `regra não cumprida (${v.descricao})`)).join(' · ');
      corpo = html`${termos ? html`<urbi-prosa>${termos}</urbi-prosa>` : nothing}
        ${r.mensagem ? html`<urbi-prosa papel="dica">Rascunho do Negociador (não sai como está):</urbi-prosa><urbi-prosa pre>${r.mensagem}</urbi-prosa>` : nothing}
        ${conferidas(true) ? html`<urbi-prosa papel="secundario">Conferido: ${conferidas(true)}</urbi-prosa>` : nothing}
        ${conferidas(false) ? html`<urbi-prosa papel="alerta">Não passou: ${conferidas(false)}</urbi-prosa>` : nothing}
        ${bloqueada ? html`<urbi-banner variante="alerta">Bloqueada pelas regras do mandato: edite antes de enviar, ou descarte.</urbi-banner>` : nothing}`;
      const enviar = this.botao({ rotulo: 'Enviar', icone: 'fa-solid fa-paper-plane', principal: !bloqueada, desabilitado: bloqueada }, () => n.aprovar('portal'));
      const agora = this.botao({ rotulo: 'Fazer agora', icone: 'fa-brands fa-whatsapp', desabilitado: bloqueada }, () => n.aprovar('wa_me'));
      const editar: Acao = { rotulo: 'Editar', icone: 'fa-solid fa-pen', aoEscolher: () => void n.editar() };
      botoes = !cp?.valor_c
        ? this.botao({ rotulo: 'Revisar e enviar', icone: 'fa-solid fa-pen', principal: true }, () => n.editar())
        : bloqueada ? html`${comoBotao(editar, true)}${enviar}${agora}` : html`${enviar}${agora}`;
      // Sem mandato, nenhuma contraproposta sai: no lugar da nova, o atalho para defini-lo.
      mais = [...(cp?.valor_c && !bloqueada ? [editar] : []), ...(n.s.mandato ? [contra] : humano ? [] : [definir]), ...levar, registrar, descartar];
    } else if (momento === 'sem_mandato') {
      titulo = 'Sem mandato, nenhuma contraproposta sai';
      corpo = html`<urbi-prosa>${humano
        ? 'O corretor ainda não definiu o mandato desta negociação: fale com o corretor.'
        : 'Sem ele, o Negociador só passa a negociação a você. Defina até onde ele pode ir.'}</urbi-prosa>`;
      botoes = humano ? comoBotao(registrar) : comoBotao(definir, true);
      mais = [...levar, ...pedirNoMenu, ...(humano ? [] : [registrar])];
    } else if (momento === 'oferta') {
      titulo = `${d.contato_nome ?? 'O cliente'} ofereceu ${reaisCompactos(oferta!.valor_c)}`;
      corpo = html`<urbi-prosa>${this.porque(d, oferta!)}</urbi-prosa>
        ${humano ? nothing : html`<urbi-prosa papel="secundario">${d.conduzida_por === 'ia' && d.estado === 'aguardando_corretor' && oferta!.canal !== 'registro' ? 'O Negociador parou aqui: aceitar' : 'Aceitar'} a oferta é sempre decisão sua, e quem fecha é o proprietário.</urbi-prosa>`}`;
      botoes = humano ? comoBotao(contra, true) : html`${comoBotao(levar[0], true)}${comoBotao(contra)}`;
      mais = [...pedirNoMenu, registrar];
    } else {
      const outro = d.negociador_nome ?? 'O negociador';
      [titulo, corpo] = (
        {
          negociador: ['O Negociador está conduzindo', 'Ele responde dentro do mandato e para quando a decisão é sua.'],
          humano: [`${outro} está conduzindo`, 'Você acompanha por aqui e assume quando quiser.'],
          corretor: [d.conduzida_por === 'corretor' ? 'O corretor está conduzindo' : 'A oferta espera o corretor', 'Você acompanha por aqui.'],
          cliente: [`Esperando a resposta de ${primeiroNome(d)}`, 'Quando a resposta chegar, a decisão aparece aqui.'],
          pausada: ['Negociação pausada', 'As propostas ficam guardadas.'],
          sua_vez: d.propostas?.length ? ['A vez é sua', 'Envie uma contraproposta ou registre a oferta do cliente.'] : ['Nenhuma proposta ainda', 'Registre a oferta do cliente para começar.'],
        } as Record<string, [string, string]>
      )[momento];
      corpo = html`<urbi-prosa>${corpo}</urbi-prosa>`;
      botoes = semIa ? comoBotao(contra, true) : html`${comoBotao(pedir, true)}${comoBotao(contra)}`;
      mais = [...levar, registrar];
    }
    const p = prazoDaProposta(d);
    const doNegociador = d.conduzida_por === 'ia' || !!s;
    const topo = [doNegociador ? html`<urbi-badge cor="variante_2">Negociador</urbi-badge>` : nothing, p ? prazo({ ...p, texto: p.quando === 'vencido' ? 'a proposta venceu' : `vence ${p.texto}` }, { hojeAlerta: true }) : nothing];
    // Aceitar o acordo é do corretor: o negociador humano lê isso onde o corretor tem o botão.
    const doCorretor = humano && (oferta || momento === 'com_proprietario');
    return html`<urbi-card titulo="Sua decisão" icone="fa-solid fa-gavel">
      <urbi-stack>
        ${topo.some((t) => t !== nothing) ? html`<urbi-linha alinhar="centro" quebrar>${topo}</urbi-linha>` : nothing}
        <urbi-prosa papel="titulo">${titulo}</urbi-prosa>
        ${corpo}
        ${doCorretor ? html`<urbi-prosa papel="secundario">Aceitar o acordo é do corretor.</urbi-prosa>` : nothing}
        <urbi-linha alinhar="centro" quebrar>${botoes}${n.ocupado ? nothing : menu('Mais opções da decisão', mais)}</urbi-linha>
        ${semIa && momento !== 'com_proprietario' ? html`<urbi-prosa papel="dica">IA indisponível agora: registre as propostas à mão; o mandato continua valendo.</urbi-prosa>` : nothing}
      </urbi-stack>
    </urbi-card>`;
  }

  /**
   * O imóvel saiu da carteira (dado antigo): o servidor recusa toda proposta (409 `IMOVEL_REMOVIDO`), e a página diz o
   * motivo no lugar dos botões. Ficam encerrar (só o corretor) e descartar a sugestão que sobrou.
   */
  private semImovel(comSugestao: boolean, humano: boolean) {
    const n = this.n!;
    const descartar: Acao = { rotulo: 'Descartar a sugestão', icone: 'fa-solid fa-trash', perigo: true, aoEscolher: () => void n.descartar() };
    return html`<urbi-card titulo="Sua decisão" icone="fa-solid fa-gavel">
      <urbi-stack>
        <urbi-prosa papel="titulo">O imóvel desta negociação foi removido</urbi-prosa>
        <urbi-prosa>Não dá para registrar nem enviar proposta. ${humano ? 'Só o corretor encerra a negociação.' : 'Encerre a negociação.'}</urbi-prosa>
        <urbi-linha alinhar="centro" quebrar>
          ${humano ? nothing : this.botao({ rotulo: 'Encerrar como perdida', icone: 'fa-solid fa-xmark', principal: true }, () => n.encerrar('perdida'))}
          ${comSugestao && !n.ocupado ? menu('Mais opções da decisão', [descartar]) : nothing}
        </urbi-linha>
      </urbi-stack>
    </urbi-card>`;
  }

  /** "Levar ao proprietário" é o `aceitar_acordo` da última oferta, só do corretor (a rota recusa o negociador humano). */
  private acaoLevar(oferta: Linha | null): Acao[] {
    return soNegociador() || !oferta ? [] : [{ rotulo: 'Levar ao proprietário', icone: 'fa-solid fa-handshake', aoEscolher: () => void this.n!.passarAoProprietario() }];
  }

  /** O porquê da oferta, só com o que a rota devolve: a mudança desde a anterior, as condições e a diferença para o pedido. */
  private porque(d: Linha, oferta: Linha): string {
    const anterior = ((d.propostas ?? []) as Linha[]).filter((p) => p.direcao === 'comprador' && p.id !== oferta.id).at(-1);
    const mudou = !anterior
      ? 'É a primeira oferta'
      : anterior.valor_c === oferta.valor_c
        ? 'Manteve o valor da oferta anterior'
        : `${oferta.valor_c > anterior.valor_c ? 'Subiu' : 'Desceu'} de ${reaisCompactos(anterior.valor_c)} para ${reaisCompactos(oferta.valor_c)}`;
    const pedido = d.mandato?.preco_pedido_c ?? d.mandato_resumo?.preco_pedido_c;
    const dif = diferencaDoPedido(oferta.valor_c, pedido);
    const dito = oferta.valor_c === pedido ? 'É o preço pedido' : dif === '0%' ? `Menos de 1% ${oferta.valor_c < pedido ? 'abaixo' : 'acima'} do preço pedido` : `${dif} em relação ao preço pedido`;
    return `${[mudou, oferta.condicoes].filter(Boolean).join(', ')}.${dif ? ` ${dito}.` : ''}`;
  }

  /** Quem fez e o que propôs. */
  private oQue(d: Linha, p: Linha, i: number): string {
    const valor = reaisCompactos(p.valor_c);
    if (p.direcao === 'comprador') return `${d.contato_nome ?? 'O cliente'} ofereceu ${valor}`;
    if (p.direcao === 'proprietario') return `O proprietário pediu ${valor}`;
    const responde = ((d.propostas ?? []) as Linha[]).slice(0, i).some((x) => x.direcao === 'comprador');
    return `${quem(p)} ${responde ? 'respondeu' : 'propôs'} ${valor}`;
  }

  private avatar(d: Linha, p: Linha) {
    if (p.direcao === 'comprador') return html`<urbi-avatar nome=${d.contato_nome ?? 'Cliente'} tamanho="32"></urbi-avatar>`;
    return icone(p.direcao === 'proprietario' ? 'fa-solid fa-key' : ICONE_CONDUZ[p.autor_tipo === 'negociador_ia' ? 'ia' : p.autor_tipo === 'negociador_humano' ? 'humano' : 'corretor']);
  }

  /** A escada de propostas, da mais nova para a mais antiga; a última fala do cliente vai citada na rodada dela. */
  private rodadas(d: Linha) {
    const propostas = (d.propostas ?? []) as Linha[];
    const fala = d.ultima_fala as { texto: string; em: string } | null;
    const citada = fala && html`<urbi-prosa papel="secundario">Última fala do cliente · ${quando(fala.em)}</urbi-prosa><urbi-prosa papel="dica" pre>${`“${fala.texto}”`}</urbi-prosa>`;
    const daFala = fala && propostas.filter((p) => p.direcao === 'comprador' && new Date(p.criado_em).getTime() <= new Date(fala.em).getTime() + 60e3).at(-1);
    const degrau = (p: Linha) => {
      const s = situacaoDaProposta(d, p, soNegociador());
      const selo = s ? html`<urbi-badge cor=${s.cor}>${s.rotulo}</urbi-badge>` : nothing;
      const oQue = html`<urbi-prosa>${this.oQue(d, p, propostas.indexOf(p))}</urbi-prosa>`;
      const vale = p.validade_ate && emAberto(p) ? prazoCurto(p.validade_ate, { fuso: fusoDaConta(), vencido: '' }) : null;
      const apoio = [`Rodada ${p.rodada}`, quando(p.criado_em), p.condicoes, p.concessao ? `${p.concessao} ↔ ${p.contrapartida ?? ''}` : null, COMO[p.canal] ?? p.canal, vale?.texto ? `vale até ${vale.texto}` : null];
      return html`<urbi-linha alinhar="inicio">
        ${this.avatar(d, p)}
        <urbi-stack expandir>
          ${noCelular() ? oQue : html`<urbi-linha alinhar="centro" justificar="entre">${oQue}${selo}</urbi-linha>`}
          <urbi-prosa papel="secundario">${apoio.filter(Boolean).join(' · ')}</urbi-prosa>
          ${p === daFala ? citada : nothing}
          ${noCelular() && s ? html`<urbi-linha justificar="fim">${selo}</urbi-linha>` : nothing}
        </urbi-stack>
      </urbi-linha>`;
    };
    return html`<urbi-card titulo="Rodadas" icone="fa-solid fa-stairs">
      <urbi-stack>
        ${fala && !daFala ? citada : nothing}
        ${propostas.length
          ? lista([...propostas].reverse(), degrau)
          : html`<urbi-prosa papel="dica">Nenhuma proposta ainda.${d.imovel_removido ? '' : ' Registre a oferta do cliente para começar.'}</urbi-prosa>`}
      </urbi-stack>
    </urbi-card>`;
  }

  render() {
    const { detalhe: d, falha } = this.n!.s;
    if (!d) return falha ? estadoDaFalha(falha, () => void this.n!.carregar()) : estadoTela('carregando');
    return html`<urbi-stack>
      ${falha
        ? html`<urbi-banner variante="alerta">
            Não foi possível atualizar: o que está na tela pode ter mudado.
            <urbi-botao slot="acao" pequeno variante="secundario" icone="fa-solid fa-rotate" ?desabilitado=${this.n!.ocupado} @click=${() => void this.n!.carregar()}>Tentar de novo</urbi-botao>
          </urbi-banner>`
        : nothing}
      ${this.suaDecisao(d)}${this.rodadas(d)}
    </urbi-stack>`;
  }
}

// ---------------------------------------------------------------------------------------------------
// Lateral: o mandato (uma vez, com o selo "só você vê") e o Resumo.

/**
 * O que os números dizem (só dentro do cartão do mandato e só com eles à mostra, porque a frase já situa o mínimo): se a última oferta alcança o mínimo
 * aceito e se o teto estimado do comprador deixa espaço para acordo.
 */
export function leituraDosValores(v: { oferta_c?: number | null; recuo_c?: number | null; teto_c?: number | null }): string[] {
  if (!v.recuo_c) return [];
  return [
    v.oferta_c ? (v.oferta_c < v.recuo_c ? 'A última oferta está abaixo do mínimo aceito.' : 'A última oferta alcança o mínimo aceito.') : '',
    v.teto_c ? (v.teto_c < v.recuo_c ? 'O teto estimado do comprador fica abaixo do mínimo: sem espaço para acordo hoje.' : 'O teto estimado do comprador alcança o mínimo: há espaço para acordo.') : '',
  ].filter(Boolean);
}

const ESCONDIDO = '••••••';

@customElement('pc-negociacao-contexto')
export class PcNegociacaoContexto extends ColunaDaNegociacao {
  /** O sigilo começa escondido e volta a se esconder a cada visita: fora do "mostrar", o valor nem entra no DOM. */
  @state() private abertos = { valores: false, batna: false };

  disconnectedCallback() {
    super.disconnectedCallback();
    this.abertos = { valores: false, batna: false };
  }

  willUpdate(mudou: Map<string, unknown>) {
    // Outra negociação, ou o acesso a esta recusado: nada fica à mostra.
    if (mudou.has('negociacaoId') || !this.n?.s.detalhe) this.abertos = { valores: false, batna: false };
  }

  /** O nome acessível começa pelo texto visível e diz o que ele mostra: são dois botões iguais no cartão. */
  private alternar(chave: 'valores' | 'batna', mostrar: string) {
    const aberto = this.abertos[chave];
    const texto = aberto ? 'esconder' : mostrar;
    return html`<urbi-botao variante="texto" pequeno compacto ariaLabel=${`${texto}: ${chave === 'batna' ? 'BATNA do vendedor' : 'alvo e mínimo aceito'}`} @click=${() => (this.abertos = { ...this.abertos, [chave]: !aberto })}>${texto}</urbi-botao>`;
  }

  /** A alternativa do proprietário sem acordo: só vem na rota própria do mandato, e com o seu próprio "mostrar". */
  private alternativaDoVendedor(m: Linha | null) {
    return m?.batna_vendedor
      ? par('BATNA do vendedor', html`${this.abertos.batna ? m.batna_vendedor : ESCONDIDO} ${this.alternar('batna', 'mostrar')}`)
      : nothing;
  }

  /** Quem conduz, com Assumir ou Devolver; atribuir a um negociador humano e retirar são só do corretor (D7). */
  private quemNegocia(d: Linha) {
    const n = this.n!;
    const trocar: Acao[] = soNegociador()
      ? []
      : [
          { rotulo: d.negociador_usuario_id ? 'Trocar negociador' : 'Atribuir a um negociador', icone: 'fa-solid fa-user-plus', aoEscolher: () => void this.atribuir(d) },
          ...(d.negociador_usuario_id ? [{ rotulo: 'Retirar do negociador', icone: 'fa-solid fa-user-minus', aoEscolher: () => void this.retirar(d) }] : []),
        ];
    const acoes = html`<urbi-linha alinhar="centro">
      <urbi-botao variante="secundario" ?desabilitado=${n.ocupado} @click=${() => void n.conduzir(conduzo(d) ? 'devolver' : 'assumir')}>${conduzo(d) ? 'Devolver ao Negociador' : 'Assumir'}</urbi-botao>
      ${n.ocupado ? nothing : menu('Mais opções de quem negocia', trocar)}
    </urbi-linha>`;
    return html`<urbi-linha alinhar="centro" justificar="entre" quebrar>
      <urbi-linha alinhar="centro">${icone(ICONE_CONDUZ[d.conduzida_por] ?? 'fa-solid fa-user')}${par('Quem negocia', quemConduz(d))}</urbi-linha>
      ${encerrada(d) ? nothing : acoes}
    </urbi-linha>`;
  }

  /** O que se sabe do comprador: objeções, interesses, o teto estimado (com a fonte) e a alternativa dele. */
  private leituraDoComprador(d: Linha): string {
    const objecoes = [...new Set(((d.objecoes ?? []) as Linha[]).map((o) => String(OBJECAO[o.categoria] ?? o.categoria).toLowerCase()))];
    const interesses = (d.sugestao?.resposta?.interesses_identificados ?? []) as string[];
    return [
      interesses.length ? `Quer: ${interesses.join('; ')}.` : '',
      objecoes.length ? `Objeções: ${objecoes.join(', ')}.` : '',
      d.teto_estimado_comprador_c
        ? `Teto estimado de ${reaisCompactos(d.teto_estimado_comprador_c)}${d.fonte_estimativa ? ` (${d.fonte_estimativa})` : ''}.`
        : 'Sem teto estimado ainda: o Negociador estima a cada sugestão.',
      d.batna_estimada_comprador ? `Alternativa do comprador: ${d.batna_estimada_comprador}.` : '',
    ].filter(Boolean).join(' ');
  }

  private resumo(d: Linha) {
    const c = d.resumo?.comissao_negocio as { rotulo: string; texto: string } | null | undefined;
    const codigos = [d.codigo, d.imovel_codigo].filter(Boolean).join(' · ');
    return html`<urbi-card titulo="Resumo" icone="fa-solid fa-receipt">
      <urbi-stack>
        ${this.quemNegocia(d)}
        ${c ? par(c.rotulo, c.texto) : nothing}
        ${par('Leitura do comprador', this.leituraDoComprador(d))}
        ${codigos ? par('Código', codigos) : nothing}
      </urbi-stack>
    </urbi-card>`;
  }

  private atribuir(d: Linha) {
    const n = this.n!;
    return n.semAvisoDeOutraConta(() => this.atribuirNaConta(n, d));
  }

  private async atribuirNaConta(n: NegociacaoAberta, d: Linha) {
    let pessoas: Linha[];
    try {
      pessoas = (await n.vida.esperar(chamarApi('/negociador/negociadores')))?.dados ?? [];
    } catch (e) {
      if (n.vida.encerrado(e)) return;
      await urbiVerso.alertar({ titulo: 'Negociador humano indisponível', mensagem: mensagemDeErro(e), tipo: 'alerta' });
      return;
    }
    const prontas = pessoas.filter((p) => p.tem_papel);
    if (!prontas.length) {
      const semPapel = pessoas.length - prontas.length;
      await urbiVerso.alertar({
        titulo: 'Nenhum negociador pronto',
        mensagem: semPapel
          ? 'Quem aceitou o seu convite ainda não tem o papel negociador ou perdeu o acesso ao app. Peça ao administrador do app para conferir em Configurações › Usuários.'
          : 'Convide uma pessoa em Ajustes › Equipe, no cartão Negociador humano (opcional). Depois do aceite, o administrador do app atribui o papel negociador a ela.',
        tipo: 'info',
      });
      return;
    }
    // A atribuição à mesma pessoa é reaproveitada no servidor (e não avisa de novo): repetir não duplica.
    await formularioQueSalva({
      titulo: 'Atribuir a um negociador',
      gesto: n.vida,
      naoEnviado: n.naoEnviado,
      mensagem: 'A pessoa passa a conduzir esta negociação, dentro do mandato. Ela passa a ver o recuo, o alvo e a BATNA do vendedor, só para ler: não os muda, não aceita o acordo final e nunca envia abaixo do recuo.',
      campos: [{ nome: 'usuario_id', tipo: 'selecao', rotulo: 'Negociador', obrigatorio: true, opcoes: prontas.map((p) => ({ valor: String(p.usuario_id), rotulo: p.email })) }],
      rotuloConfirmar: 'Atribuir',
      aviso: 'Negociação atribuída.',
      salvar: (v) => n.gravar({ feito: () => 'Negociação atribuída.', falhou: 'Não foi possível atribuir' }, () => enviar('POST', '/negociador/atribuicoes', { negociacao_id: d.id, usuario_id: Number(v.usuario_id) })),
    });
  }

  private retirar(d: Linha) {
    const n = this.n!;
    return n.semAvisoDeOutraConta(async () => {
      const ok = await n.confirmar({ titulo: 'Retirar do negociador', mensagem: 'A negociação volta para você conduzir.', rotuloConfirmar: 'Retirar' });
      if (!ok) return;
      await this.retirarNaConta(n, d);
    });
  }

  private async retirarNaConta(n: NegociacaoAberta, d: Linha) {
    const feito = 'A negociação voltou para você.';
    const r = await n.agir({ feito: () => feito, falhou: 'Não foi possível retirar' }, async () => {
      const ativas: Linha[] = (await n.naConta.esperar(chamarApi(`/negociador/atribuicoes?negociacao_id=${d.id}&ativa=true`)))?.dados ?? [];
      // A leitura e cada PATCH do laço conferem a conta: trocada no meio, nenhum sai mais (com o `X-Conta` da nova). Só a
      // ida a outra tela não os interrompe: já confirmado, retirar pela metade não devolve a negociação.
      for (const a of ativas) await n.naConta.esperar(enviar('PATCH', `/negociador/atribuicoes/${a.id}`, { ativa: false }));
      return {};
    });
    if (r) urbiVerso.notificar(feito, 'sucesso');
  }

  /**
   * "O que o proprietário aceita": o mandato, uma vez só na tela. Só aparece quando a rota entrega `mandato_resumo`, isto
   * é, para o corretor e para o negociador humano atribuído (D-112), que só lê. Para qualquer outro papel a chave nem
   * vem: a tela não decide o sigilo.
   */
  private cartaoAceita(d: Linha) {
    const m = d.mandato_resumo as Linha | null | undefined;
    if (!m) return nothing;
    const { mandato } = this.n!.s;
    const concessoes = (mandato?.concessoes ?? d.mandato?.concessoes ?? []) as Linha[];
    const validade = mandato?.validade ?? d.mandato?.validade;
    const autonomia = mandato?.autonomia ?? d.mandato?.autonomia;
    const secreto = (v: number) => (this.abertos.valores ? reaisCompactos(v) : ESCONDIDO);
    return html`<urbi-card titulo="O que o proprietário aceita" icone="fa-solid fa-lock">
      <urbi-stack>
        <urbi-linha alinhar="centro"><urbi-badge cor="alerta">${soNegociador() ? 'só você e o corretor veem' : 'só você vê'}</urbi-badge></urbi-linha>
        <urbi-grid min="150px" sem-expandir>
          ${par('Pedido', reaisCompactos(m.preco_pedido_c))}
          ${par('Alvo', secreto(m.alvo_c))}
          ${par('Mínimo aceito', html`${secreto(m.recuo_c)} ${this.alternar('valores', 'mostrar os dois')}`)}
          ${validade ? par('Validade', `até ${diaPorExtenso(`${validade}T12:00:00Z`, 'UTC')}`) : nothing}
          ${par('Rodadas e passo', `até ${m.rodadas_max} rodadas · passo de até ${m.passo_max_pct}%`)}
          ${autonomia ? par('Negociador', AUTONOMIA[autonomia] ?? autonomia) : nothing}
          ${par('Concessões', concessoes.length ? concessoes.map((c) => `${c.item} ↔ ${c.contrapartida}`).join('; ') : 'nenhuma além do preço')}
          ${this.alternativaDoVendedor(mandato)}
        </urbi-grid>
        ${(this.abertos.valores ? leituraDosValores : () => [])({ oferta_c: this.n!.ultimaOferta()?.valor_c, recuo_c: m.recuo_c, teto_c: d.teto_estimado_comprador_c }).map((t) => html`<urbi-prosa papel="secundario">${t}</urbi-prosa>`)}
        <urbi-prosa papel="dica">${soNegociador() ? 'Só você, o corretor e o Negociador veem. O cliente nunca vê.' : 'Só você e o Negociador veem. O cliente nunca vê.'}</urbi-prosa>
        ${soNegociador() || encerrada(d) ? nothing : rodape('Editar', () => void (this.n!.s.editandoMandato = true))}
      </urbi-stack>
    </urbi-card>`;
  }

  render() {
    const { detalhe: d, mandato: m, falha, editandoMandato } = this.n!.s;
    if (!d) return falha ? nothing : estadoTela('carregando');
    return html`<urbi-stack>
      ${this.cartaoAceita(d)}
      ${this.resumo(d)}
      ${editandoMandato
        ? html`<pc-mandato-modal .negociacaoId=${d.id} .imovelId=${d.imovel_id} .atual=${m} .cliente=${this.n!.cliente} .naTela=${() => this.n!.vida.vivo()} .conduzidaPor=${d.conduzida_por} .negociadorId=${Number(d.negociador_usuario_id) || 0}
            .aoFechar=${(salvou: boolean) => {
              this.n!.s.editandoMandato = false;
              if (salvou) void this.n!.reler();
            }} .aoGravarFora=${() => void this.n!.reler()}></pc-mandato-modal>`
        : nothing}
    </urbi-stack>`;
  }
}

// ---------------------------------------------------------------------------------------------------
// Criar › Nova proposta: cliente, imóvel e a oferta, que cai sempre numa negociação DO IMÓVEL escolhido.
// Depois abre a negociação (P15).

/**
 * Registra a proposta e devolve o id da negociação, ou `null` (cancelou, falhou, ou a conta mudou no meio:
 * aí em silêncio, sem mais envios, aviso nem a navegação de quem chamou).
 */
export async function novaProposta(foco?: { id: number; nome: string } | null): Promise<number | null> {
  const g = gestoDaProposta(foco?.id);
  try {
    return await novaPropostaNoGesto(g, foco);
  } catch (e) {
    if (g.encerrado(e)) return null;
    throw e;
  }
}

/**
 * O gesto da Nova proposta: termina em silêncio com a conta trocada e, aberta sobre a ficha de um cliente, também com a
 * troca para a de outro (#497): o formulário é do cliente anterior. Ir a uma tela sem cliente não interrompe.
 */
function gestoDaProposta(foco: number | undefined): Gesto {
  const emFoco = () => contatoDoEndereco(urbiVerso.subRota(), window.location.search);
  if (!foco || emFoco() !== foco) return gesto();
  return gesto(() => (emFoco() ?? foco) === foco);
}

/**
 * "Vale até" das ofertas do cliente (#319): opcional; com ele, a regra pronta "Proposta que vence" avisa antes
 * de a oferta vencer. Dia no passado: o servidor recusa (422) e o formulário reabre com a frase do erro.
 */
const campoValeAte = (): CampoFormulario => ({ nome: 'vale_ate', tipo: 'data', rotulo: 'Vale até (opcional)' });

/** Corpo do registro da oferta do cliente: valor, condições e, quando escolhido, o "vale até". */
function corpoDaOferta(v: Record<string, unknown>, valor_c: number): Record<string, unknown> {
  const validade_ate = valeAteDoDia(v.vale_ate);
  return { direcao: 'comprador', valor_c, condicoes: v.condicoes ? String(v.condicoes) : null, ...(validade_ate ? { validade_ate } : {}) };
}

/**
 * Uma tentativa da Nova proposta que gravou parte dos passos (o negócio, a negociação) e falhou depois. O
 * formulário reabre e o reenvio, com o mesmo cliente e o mesmo imóvel, segue do passo que faltou: nada já
 * gravado se grava de novo.
 */
interface PassosDaProposta {
  contato: number;
  imovel: number;
  negocio?: Linha;
  nid?: number;
}

async function novaPropostaNoGesto(g: Gesto, foco?: { id: number; nome: string } | null): Promise<number | null> {
  let feitos: PassosDaProposta | null = null;
  const campos: CampoFormulario[] = [
    { nome: 'contato_id', tipo: 'busca', rotulo: 'Cliente', obrigatorio: true, valor: foco?.id ?? null, rotuloValor: foco?.nome, placeholder: 'Nome ou telefone', buscar: buscaDoGesto(g, '/contatos', (c) => c.nome) },
    { nome: 'imovel_id', tipo: 'busca', rotulo: 'Imóvel', obrigatorio: true, placeholder: 'Código, bairro ou título', buscar: buscaDoGesto(g, '/imoveis', (i) => `${i.codigo} · ${i.titulo ?? i.bairro ?? ''}`) },
    { nome: 'valor', tipo: 'texto', rotulo: 'Valor oferecido (R$)', placeholder: '1.320.000', obrigatorio: true },
    { nome: 'condicoes', tipo: 'texto', rotulo: 'Condições (opcional)' },
    campoValeAte(),
  ] as CampoFormulario[];
  const r = await formularioQueSalva<{ nid: number }>({
    titulo: 'Nova proposta',
    gesto: g,
    mensagem: 'Registre a oferta do cliente. A negociação abre em Clientes › Negociações, onde você define o mandato.',
    campos,
    rotuloConfirmar: 'Registrar proposta',
    aviso: 'Proposta registrada.',
    salvar: async (v) => {
      const valor_c = centavosDigitados(v.valor);
      if (!valor_c) throw valorInvalido('1.320.000');
      const contato = Number(v.contato_id);
      const imovel = Number(v.imovel_id);
      if (!feitos || feitos.contato !== contato || feitos.imovel !== imovel) feitos = { contato, imovel };
      const passos = feitos;
      if (!passos.nid) {
        // Conduta (uma negociação em andamento por negócio, 6.16): 1) o cliente já negocia ESTE imóvel →
        // a oferta entra nela; 2) senão, um negócio aberto de compra do cliente sobre este imóvel (ou sem
        // imóvel) e sem negociação em andamento recebe a negociação nova; 3) senão, abre um negócio próprio
        // para o imóvel. Negócio que já negocia OUTRO imóvel nunca recebe a oferta (não grava no imóvel errado).
        // Relidos a cada tentativa: o negócio e a negociação que uma tentativa anterior criou (inclusive com
        // a resposta perdida) aparecem aqui e não se criam de novo.
        const emAndamento: Linha[] = (await g.esperar(chamarApi(`/negociacoes?contato_id=${contato}&estado=${FILTROS[0].estados}&por_pagina=100`)))?.dados ?? [];
        let negociacao: Linha | null = emAndamento.find((n) => Number(n.imovel_id) === imovel) ?? null;
        if (!negociacao) {
          const ocupados = new Set(emAndamento.map((n) => Number(n.negocio_id)));
          const negocios: Linha[] = (await g.esperar(chamarApi(`/contatos/${contato}`)))?.negocios ?? [];
          const livre = (n: Linha) => n.etapa_tipo === 'aberta' && n.pipeline === 'compra' && !ocupados.has(Number(n.id));
          let negocio = negocios.find((n) => livre(n) && Number(n.imovel_id) === imovel) ?? negocios.find((n) => livre(n) && !n.imovel_id) ?? passos.negocio ?? null;
          if (!negocio) {
            negocio = passos.negocio = await g.esperar(enviar('POST', '/negocios', { contato_id: contato, imovel_id: imovel }));
            urbiVerso.notificar('Aberto um negócio novo do cliente para este imóvel.', 'info');
          }
          // O negócio novo que já nasce na Proposta abre a negociação sozinho (gatilho `etapa_proposta`):
          // a oferta entra nela, sem pedir outra (que daria 409 NEGOCIACAO_EXISTENTE).
          const entrou = negocio === passos.negocio ? negocio?.negociador_entrou : null;
          negociacao = entrou?.negociacao_id ? { id: entrou.negociacao_id } : await g.esperar(enviar('POST', '/negociacoes', { negocio_id: negocio!.id, imovel_id: imovel }));
        }
        passos.nid = Number(negociacao!.id);
      }
      const nid = passos.nid;
      const antes = await idsDasPropostas(g, nid);
      try {
        await g.esperar(enviar('POST', `/negociacoes/${nid}/propostas`, corpoDaOferta(v, valor_c)));
      } catch (e) {
        if (g.encerrado(e)) throw e;
        await conferirProposta(g, e, nid, antes, 'comprador', valor_c);
      }
      return { nid };
    },
  });
  return r ? r.nid : null;
}

/**
 * Proposta pela conversa (P02, D-127): o registro de proposta ligado ao negócio do contato, que CRIA ou
 * ABRE a negociação. Com uma negociação em andamento do cliente, ela é a escolha; com negócios abertos de
 * compra (com imóvel) sem negociação, cada um vira uma escolha que cria a negociação (`POST /negociacoes`,
 * evento `negociacao_iniciada` e o aviso "Negociação aberta" na conversa). A oferta é opcional. Sem
 * nenhuma das duas, cai na Nova proposta (escolha do imóvel pela busca). Devolve o id da negociação.
 */
export async function propostaDoContato(g: Gesto, contato: { id: number; nome: string }): Promise<number | null> {
  const [neg, ficha] = await g.esperar(Promise.all([
    chamarApi(`/negociacoes?contato_id=${contato.id}&estado=${FILTROS[0].estados}&por_pagina=50`),
    chamarApi(`/contatos/${contato.id}`),
  ]));
  const abertas: Linha[] = neg?.dados ?? [];
  const ocupados = new Set(abertas.map((n) => Number(n.negocio_id)));
  const livres: Linha[] = ((ficha?.negocios ?? []) as Linha[]).filter((n) => n.etapa_tipo === 'aberta' && n.pipeline === 'compra' && n.imovel_id && !ocupados.has(Number(n.id)));
  const escolhas = [
    ...abertas.map((n) => ({ valor: `neg:${n.id}`, rotulo: `${n.codigo} · ${n.imovel_titulo ?? n.imovel_codigo ?? 'imóvel'} (em andamento)` })),
    ...livres.map((n) => ({ valor: `negocio:${n.id}:${n.imovel_id}`, rotulo: `${n.titulo ?? 'Negócio'}${n.imovel_codigo ? ` · ${n.imovel_codigo}` : ''} (abrir negociação)` })),
  ];
  if (!escolhas.length) return novaProposta(contato);
  // A negociação aberta numa tentativa que falhou depois (na oferta) é reaproveitada no reenvio com a mesma
  // escolha; com a resposta perdida, o servidor recusa a segunda (409 NEGOCIACAO_EXISTENTE, um índice único).
  const abertasAqui = new Map<string, number>();
  const r = await formularioQueSalva<{ nid: number }>({
    titulo: `Proposta · ${contato.nome}`,
    gesto: g,
    mensagem: 'Escolha o negócio. Sem negociação ainda, ela é aberta agora; a oferta é opcional (registre-a se o cliente já disse um valor).',
    campos: [
      { nome: 'escolha', tipo: 'selecao', rotulo: 'Negócio e imóvel', obrigatorio: true, valor: escolhas[0].valor, opcoes: escolhas },
      { nome: 'valor', tipo: 'texto', rotulo: 'Oferta do cliente (R$, opcional)', placeholder: '1.320.000' },
      { nome: 'condicoes', tipo: 'texto', rotulo: 'Condições (opcional)' },
      campoValeAte(),
    ],
    rotuloConfirmar: 'Abrir a negociação',
    aviso: null,
    salvar: async (v) => {
      const digitado = String(v.valor ?? '').trim();
      const valor_c = digitado ? centavosDigitados(digitado) : null;
      if (digitado && !valor_c) throw valorInvalido('1.320.000');
      const escolha = String(v.escolha);
      const [tipo, a, b] = escolha.split(':');
      let nid = Number(a);
      if (tipo === 'negocio') {
        const ja = abertasAqui.get(escolha);
        if (ja) nid = ja;
        else {
          const criada = await g.esperar(enviar('POST', '/negociacoes', { negocio_id: Number(a), imovel_id: Number(b) }));
          nid = Number(criada.id);
          abertasAqui.set(escolha, nid);
          urbiVerso.notificar(`Negociação ${criada.codigo} aberta.`, 'sucesso');
        }
      }
      if (valor_c) {
        const antes = await idsDasPropostas(g, nid);
        try {
          await g.esperar(enviar('POST', `/negociacoes/${nid}/propostas`, corpoDaOferta(v, valor_c)));
        } catch (e) {
          if (g.encerrado(e)) throw e;
          await conferirProposta(g, e, nid, antes, 'comprador', valor_c);
        }
      }
      return { nid };
    },
  });
  return r ? r.nid : null;
}

/**
 * Abre a negociação em Clientes › Negociações (P15), pela navegação da SPA, como o Criar faz. Com query,
 * o caminho é o de overview.md (pushState + PopStateEvent, o mesmo que o navegarSub faz por dentro):
 * o navegarSub só documenta o path.
 */
export function abrirNegociacao(id: number) {
  history.pushState(history.state, '', `${urbiVerso.href('/clientes')}?visao=negociacoes&item=${id}`);
  window.dispatchEvent(new PopStateEvent('popstate'));
}
