import { LitElement, html, nothing } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import { keyed } from 'lit/directives/keyed.js';
import type { CampoFormulario, UrbiVersoAPI } from '@urbiverso/sdk';
import { CONFIGURACOES_PADRAO } from '../../comum/conta';
import { AVISO_RESTO_CADASTRO, AVISO_ENVIO_IA, MENSAGEIRO_FORA, observacoesDoCadastro } from '../../comum/conversa-colada';
import { haQuanto } from '../../comum/conversas';
import { DIAS_NOVOS, FILTROS_PRONTOS, oQueProcura, parametrosDoPronto, ROTULO_PRONTO, temperaturaVisivel, type FiltroPronto } from '../../comum/crm';
import { ESTADOS_FILTRO, ROTULO_ESTADO, type EstadoLead } from '../../comum/funil';
import { prazoCurto } from '../../comum/prazo';
import {
  abaDaUrl,
  abaNaUrl,
  chamarApi,
  chamarFetch,
  chip,
  dataHora,
  duplicataDeContato,
  enviar,
  escutarCelular,
  filtros,
  filtrosDaUrl,
  filtrosNaUrl,
  formularioQueSalva,
  gesto,
  itemNaUrl,
  mensagemDeErro,
  noCelular,
  opcoesChip,
  opcoesPapelNaTela,
  pedidoDeCriar,
  ROTULO_MOTIVO_PERDA,
  ROTULO_ORIGEM,
  type OpcoesAba,
} from '../apoio.js';
import { irParaComQuery } from '../criar.js';
import { contatoDoItem, semItem } from '../enderecos.js';
import { estadoCarregando, estadoErro, estadoVazio } from '../estados.js';
import { informarFrase, type Cabecalho } from '../cabecalho.js';
import { conferirVolta, deOndeVoltou, guardarOrdem, linhaNoCelular, paginasAoVoltar, prazo, quemE, vendoItem, type ListaGuardada } from '../listas.js';
import { moldura, telaInteira } from '../moldura.js';
import { fusoDaConta } from '../recursos.js';
import './clientes-quadro.js';
import { cabecalhoDaNegociacao } from './negociacoes.js';
import { cabecalhoDaFicha } from './ficha-contato.js';
import { registrarLista, soltarLista } from '../atalhos.js';

/** Parâmetros do filtro "Ver os N clientes" de Números (P10), repassados a `GET /contatos`. */
const FILTRO_PERDIDOS = ['perdido_motivo', 'perdido_desde', 'perdido_origem'];

declare const urbiVerso: UrbiVersoAPI;

interface Contato {
  id: number;
  nome: string;
  telefone: string | null;
  email: string | null;
  papeis: string;
  temperatura: string | null;
  origem_canal: string | null;
  proximo_passo: string | null;
  proximo_passo_em: string | null;
  etapa_nome?: string | null;
  /** Estado único do lead (#281), derivado da etapa do negócio pela API. */
  estado?: string | null;
  perfil_busca?: unknown;
  observacoes?: string | null;
  ultimo_contato_em?: string | null;
}

// Clientes em três abas (D-83, spec 11.1 P03/P04/P15; rodada 5, roteiro 3.1 a 3.3): Lista, Funil (o quadro por etapa)
// e Negociações, cada uma na largura toda, com uma fileira de filtros. A aba fica em `?visao=` (a Lista é a ausência
// dela); `/funil` abre o Funil, assim como o `?visao=quadro` de antes. Escolher um item (`?item=`) abre a ficha ou a
// negociação como página, sem a lista ao lado, e o Voltar devolve a aba com a busca e os filtros.
const VISOES = [
  { id: 'lista', label: 'Lista' },
  { id: 'funil', label: 'Funil' },
  { id: 'negociacoes', label: 'Negociações' },
];
const OPCOES_VISAO: OpcoesAba = { chave: 'visao', apelidos: { '/funil': 'funil' }, rota: '/clientes' };

/** A visão do endereço que está na barra agora: sem ela, a Lista (`quadro`, o nome antigo do Funil, abre o Funil). */
export const visaoAtual = () => (filtrosDaUrl().get('visao') === 'quadro' ? 'funil' : abaDaUrl(VISOES.map((v) => v.id), OPCOES_VISAO));

/** O cliente aberto como página, pela Lista ou pelo Funil (`contatoDoItem`): `?visao=negociacoes&item=` abre a negociação. */
export const clienteDaUrl = (): number | null => contatoDoItem(window.location.search);

const negociacaoDaUrl = (): number | null => Number(filtrosDaUrl().get('item')) || null;

/** Os gestos da tela. `atualizar` redesenha o app. */
function gestosDeClientes(atualizar: () => void) {
  const trocarVisao = (v: string) => {
    if (v === visaoAtual() || !VISOES.some((x) => x.id === v)) return;
    filtrosNaUrl(filtrosDaUrl(), {}, ['item', 'secao', 'sugerir']);
    abaNaUrl(v === 'lista' ? '' : v, OPCOES_VISAO);
    atualizar();
  };
  /** Abre a página do item, numa entrada nova do histórico: o voltar do navegador devolve a lista. */
  const abrir = (id: number) => {
    const q = filtrosDaUrl();
    for (const k of ['secao', 'sugerir']) q.delete(k);
    // Lista mostrada por uma visão desconhecida: sem tirá-la, a ficha não abriria (`contatoDoItem`).
    if (visaoAtual() === 'lista') q.delete('visao');
    q.set('item', String(id));
    // Navegação de verdade: o `popstate` acorda o `escutarRota` (overview.md). `atualizar` cobre quem monta a tela sem o index.
    irParaComQuery(`${urbiVerso.subRota()}?${q}`);
    atualizar();
  };
  /** Próximo e anterior (J/K) na página do item: troca o item sem empilhar histórico. */
  const trocarItem = (id: number) => {
    filtrosNaUrl(filtrosDaUrl(), { item: id }, ['sugerir']);
    atualizar();
  };
  return { trocarVisao, abrir, trocarItem };
}

/** O cliente criado abre a ficha dele, na Lista: a visão de onde se partiu (Funil, Negociações) sai. */
function abrirCriado(id: number, atualizar: () => void) {
  // A criação demora (Colar uma conversa): já em outra tela, vai a `/clientes` sem a query nem a sub-rota dela.
  if (!/^\/(clientes|funil)\/?$/.test(urbiVerso.subRota())) return irParaComQuery(`/clientes?item=${id}`);
  if (visaoAtual() !== 'lista' || filtrosDaUrl().has('visao')) abaNaUrl('', OPCOES_VISAO);
  gestosDeClientes(atualizar).abrir(id);
}

/** A planilha de todos os clientes da conta (`GET /contatos/exportar`, a mesma de Ajustes › Privacidade), sem os filtros. */
async function exportarClientes() {
  const vida = gesto();
  try {
    const r = await vida.esperar(chamarFetch('/contatos/exportar'));
    if (!r.ok) throw new Error('A exportação falhou.');
    const url = URL.createObjectURL(await vida.esperar(r.blob()));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'contatos.csv';
    a.click();
    URL.revokeObjectURL(url);
  } catch (e) {
    if (vida.encerrado(e)) return;
    await urbiVerso.alertar({ titulo: 'Não foi possível exportar', mensagem: mensagemDeErro(e), tipo: 'erro' });
  }
}

/**
 * O cabeçalho (cabecalho.ts), igual nas três abas: a frase vem de `pc-clientes-frase`, e o ⋯ guarda Importar, Exportar
 * e Colar uma conversa. Novo cliente e Nova proposta estão no Criar. Com um item aberto, é o da página dele.
 */
export function cabecalhoClientes(atualizar: () => void): Cabecalho {
  const visao = visaoAtual();
  const voltar = (texto: string) => ({ texto, sub: semItem('/clientes', window.location.search) });
  if (visao === 'negociacoes' && negociacaoDaUrl()) return { ...cabecalhoDaNegociacao(negociacaoDaUrl()!), voltar: voltar('Negociações') };
  const cliente = clienteDaUrl();
  if (cliente) return { ...cabecalhoDaFicha(cliente), voltar: voltar(visao === 'funil' ? 'Funil' : 'Clientes') };
  return {
    titulo: 'Clientes',
    acoes: [
      { rotulo: 'Importar clientes', icone: 'fa-solid fa-file-import', sub: '/clientes/importar', noMenu: true },
      { rotulo: 'Exportar a lista', icone: 'fa-solid fa-file-export', aoEscolher: () => void exportarClientes(), noMenu: true },
      { rotulo: 'Colar uma conversa', icone: 'fa-solid fa-paste', aoEscolher: () => void colarConversa().then((id) => id && abrirCriado(id, atualizar)), noMenu: true },
    ],
  };
}

/** O cabeçalho de `/negociacoes`, a tela do negociador humano (D7): sem ação, porque abrir negociação é do corretor. */
export const cabecalhoNegociacoes = (): Cabecalho =>
  negociacaoDaUrl()
    ? { ...cabecalhoDaNegociacao(negociacaoDaUrl()!), voltar: { texto: 'Negociações', sub: semItem('/negociacoes', window.location.search) } }
    : { titulo: 'Negociações', subtitulo: 'Atribuídas a você' };

/**
 * Clientes: a aba escolhida na largura toda ou, com `?item=`, a página do item. `atualizar` redesenha o app:
 * trocar de aba, abrir e andar por J/K mudam o endereço e redesenham, sem navegar.
 */
export function renderClientes(atualizar: () => void) {
  const visao = visaoAtual();
  const { trocarVisao, abrir } = gestosDeClientes(atualizar);
  const negociacao = visao === 'negociacoes' ? negociacaoDaUrl() : null;
  if (negociacao) return paginaDaNegociacao(negociacao, '/clientes', atualizar);
  const cliente = clienteDaUrl();
  if (cliente) return paginaDoCliente(cliente, visao, atualizar);
  const aba = visao === 'funil'
    ? html`<pc-clientes-quadro slot="funil" expandir></pc-clientes-quadro>`
    : visao === 'negociacoes'
      ? html`<urbi-hospedeiro slot="negociacoes" expandir><pc-negociacoes-lista .aoEscolher=${abrir}></pc-negociacoes-lista></urbi-hospedeiro>`
      : html`<urbi-hospedeiro slot="lista" expandir>
          <pc-tela-clientes .aoEscolher=${abrir} .aoCriar=${(id: number) => abrirCriado(id, atualizar)}></pc-tela-clientes>
        </urbi-hospedeiro>`;
  // As abas trazem o próprio respiro: direto na página, sem o hospedeiro da `telaInteira`, que o somaria.
  return html`<pc-clientes-frase hidden></pc-clientes-frase>
    <urbi-abas .abas=${VISOES} ativa=${visao} @urbi:aba-selecionar=${(e: CustomEvent) => trocarVisao(e.detail.id)}>${aba}</urbi-abas>`;
}

/** O J/K na página do item, pela ordem em que a lista foi vista. */
const vizinhos = (lista: ListaGuardada, atual: number, atualizar: () => void) =>
  html`<pc-vizinhos hidden .lista=${lista} .atual=${atual} .aoEscolher=${gestosDeClientes(atualizar).trocarItem}></pc-vizinhos>`;

/**
 * A ficha como página (roteiro 3.4): a faixa e as abas à esquerda; Próximo passo (o destaque), Tarefas e Contato à
 * direita. Trocar de cliente recria os três elementos (`keyed`): nada do anterior fica na tela.
 */
function paginaDoCliente(id: number, visao: string, atualizar: () => void) {
  vendoItem(visao === 'funil' ? 'funil' : 'clientes', id);
  return html`${moldura(
    {
      menu: '/clientes',
      forma: 'principal-lateral',
      destaque: keyed(id, html`<pc-ficha-contato-passo .contatoId=${id}></pc-ficha-contato-passo>`),
      lista: keyed(id, html`<pc-ficha-contato-foco .contatoId=${id} .aoMudarCabecalho=${atualizar}></pc-ficha-contato-foco>`),
      centro: keyed(id, html`<pc-ficha-contato-contexto .contatoId=${id}></pc-ficha-contato-contexto>`),
      rotulos: { lista: 'Ficha', centro: 'Próximo passo, tarefas e contato' },
      painel: 'esquerda',
    },
    atualizar,
  )}${visao === 'lista' ? vizinhos('clientes', id, atualizar) : nothing}`;
}

/** A negociação como página (roteiro 3.7): Sua decisão e Rodadas à esquerda; O que o proprietário aceita e Resumo à direita. */
function paginaDaNegociacao(id: number, menu: string, atualizar: () => void) {
  vendoItem('negociacoes', id);
  return html`${moldura(
    {
      menu,
      forma: 'principal-lateral',
      lista: keyed(id, html`<pc-negociacao-foco .negociacaoId=${id} .aoMudarCabecalho=${atualizar}></pc-negociacao-foco>`),
      centro: keyed(id, html`<pc-negociacao-contexto .negociacaoId=${id}></pc-negociacao-contexto>`),
      rotulos: { lista: 'Decisão e rodadas', centro: 'Mandato e resumo' },
      painel: 'esquerda',
    },
    atualizar,
  )}${vizinhos('negociacoes', id, atualizar)}`;
}

/** O endereço `/negociacoes` (menu do negociador humano, D7, D-125): a mesma tabela, só com as atribuídas. O corretor usa Clientes › Negociações. */
export function renderNegociacoes(atualizar: () => void) {
  const id = negociacaoDaUrl();
  if (id) return paginaDaNegociacao(id, '/negociacoes', atualizar);
  return telaInteira(html`<pc-negociacoes-lista .aoEscolher=${gestosDeClientes(atualizar).abrir}></pc-negociacoes-lista>`);
}

/** "6 clientes. 1 com retorno vencido.": a frase do cabeçalho, da conta inteira. */
export function fraseDeClientes(total: number, vencidos: number): string {
  if (!total) return 'Nenhum cliente ainda.';
  return `${total.toLocaleString('pt-BR')} ${total === 1 ? 'cliente' : 'clientes'}.${vencidos ? ` ${vencidos.toLocaleString('pt-BR')} com retorno vencido.` : ''}`;
}

/** Lê as duas contagens e informa a frase, em qualquer das três abas. Não desenha nada (use com `hidden`); se a leitura falhar, fica sem frase. */
@customElement('pc-clientes-frase')
export class PcClientesFrase extends LitElement {
  private readonly vida = gesto();

  connectedCallback() {
    super.connectedCallback();
    void this.ler();
  }

  private async ler() {
    const total = async (q: Record<string, string>) => Number((await this.vida.esperar(chamarApi(`/contatos?${new URLSearchParams(q)}`))).total ?? 0);
    try {
      const [todos, vencidos] = await Promise.all([total({}), total(parametrosDoPronto('retorno_vencido', 0))]);
      informarFrase(this, fraseDeClientes(todos, vencidos));
    } catch {
      // A contagem é um apoio: a lista tem o próprio aviso de erro.
    }
  }

  render() {
    return nothing;
  }
}

const OPCOES_ORIGEM_NOVO = [
  { valor: 'indicacao', rotulo: 'Indicação' }, { valor: 'whatsapp', rotulo: 'WhatsApp' },
  { valor: 'instagram', rotulo: 'Instagram' }, { valor: 'portal', rotulo: 'Portal imobiliário' },
  { valor: 'placa', rotulo: 'Placa' }, { valor: 'evento', rotulo: 'Evento' }, { valor: 'outro', rotulo: 'Outro' },
];

/** Aviso do cadastro manual (LGPD): vai no topo do diálogo, porque o formulário da plataforma só tem texto acima dos campos. */
export const AVISO_LGPD = 'Cadastre só quem autorizou o contato.';

/**
 * Os campos do Novo cliente rápido (`R4NovoCliente`): nome e telefone obrigatórios, interesse, de onde veio e
 * anotação, com os valores já digitados (o formulário reabre com eles quando o servidor recusa). O interesse e a
 * anotação viram as observações do contato; o resto (e-mail, papel, campanha) se edita na ficha.
 */
function camposDoContato(v: Record<string, unknown>): CampoFormulario[] {
  const texto = (k: string) => (typeof v[k] === 'string' ? (v[k] as string) : '');
  return [
    { nome: 'nome', tipo: 'texto', rotulo: 'Nome', obrigatorio: true, valor: texto('nome') },
    { nome: 'telefone', tipo: 'texto', rotulo: 'WhatsApp ou telefone', obrigatorio: true, placeholder: '(61) 99999-9999', valor: texto('telefone') },
    { nome: 'interesse', tipo: 'texto', rotulo: 'Interesse', placeholder: 'Ex.: casa 4 quartos com piscina · Jardim Botânico', valor: texto('interesse') },
    { nome: 'origem_canal', tipo: 'selecao', rotulo: 'De onde veio', valor: texto('origem_canal') || 'indicacao', opcoes: OPCOES_ORIGEM_NOVO },
    { nome: 'anotacao', tipo: 'texto_longo', rotulo: 'Anotação', valor: texto('anotacao') },
    // Aviso, nunca bloqueio (mesma regra do CRECI, D-93): salvar vale marcado ou não. Desmarcado por padrão (#283).
    { nome: 'consentimento', tipo: 'booleano', rotulo: 'O cliente autorizou ser contatado', valor: v.consentimento === true },
  ];
}

/** O corpo de `POST /contatos` a partir do formulário rápido: interesse e anotação entram em `observacoes`. */
export function corpoDoNovoCliente(v: Record<string, unknown>): Record<string, unknown> {
  const t = (k: string) => (typeof v[k] === 'string' && (v[k] as string).trim() ? (v[k] as string).trim() : null);
  const { interesse: _i, anotacao: _a, ...resto } = v;
  return { ...resto, papeis: 'comprador', observacoes: observacoesDoCadastro(t('interesse'), t('anotacao')), consentimento: v.consentimento === true };
}

/**
 * Novo cliente (#182 item 8: o mesmo nome do menu Criar; o mesmo formulário na Lista e no Funil); devolve o criado ou nada. O digitado não se
 * perde (issue #187): quando o servidor recusa, o formulário reabre com os valores e a mensagem; na
 * duplicata de telefone, **Abrir <nome>** abre o contato que já tem o número. (O `urbiVerso.formulario`
 * fecha ao confirmar e não mostra erro por campo: a mensagem vai no topo do diálogo.)
 */
function novoContato(abrir: (id: number) => void): Promise<Record<string, any> | null> {
  return formularioQueSalva({
    titulo: 'Novo cliente',
    campos: camposDoContato,
    rotuloConfirmar: 'Salvar cliente',
    mensagem: `${AVISO_LGPD} ${AVISO_RESTO_CADASTRO}`,
    salvar: (v) => enviar('POST', '/contatos', corpoDoNovoCliente(v)),
    duplicata: duplicataDeContato(abrir),
  });
}

const dormir = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * "Colar uma conversa e deixar o Mensageiro cadastrar" (B15, F20): o aviso de que o texto vai ao Mensageiro
 * vem antes de enviar; o cadastro só grava depois de o corretor conferir e confirmar. Devolve o id do contato.
 */
async function colarConversa(): Promise<number | null> {
  const vida = gesto();
  const dados = await vida.esperar(urbiVerso.formulario({
    titulo: 'Colar uma conversa',
    mensagem: AVISO_ENVIO_IA,
    rotuloConfirmar: 'Enviar ao Mensageiro',
    campos: [
      { nome: 'texto', tipo: 'texto_longo', rotulo: 'Conversa', obrigatorio: true },
      { nome: 'ciente', tipo: 'booleano', rotulo: 'Estou ciente: o texto vai ao Mensageiro', valor: false },
    ],
  }));
  if (!dados || !vida.vivo()) return null;
  if (dados.ciente !== true) {
    await urbiVerso.alertar({ titulo: 'Confirme o envio', mensagem: AVISO_ENVIO_IA, tipo: 'alerta' });
    return null;
  }
  let entrada: Record<string, any>;
  try {
    entrada = await vida.esperar(enviar('POST', '/entradas/conversa-colada', { texto: String(dados.texto ?? ''), ciente_envio_ia: true }));
  } catch (e) {
    if (vida.encerrado(e)) return null;
    await urbiVerso.alertar({ titulo: 'Não foi possível enviar', mensagem: mensagemDeErro(e) || MENSAGEIRO_FORA, tipo: 'alerta' });
    return null;
  }
  // O Mensageiro leva um tempo: espera até 30 s pelo cadastro sugerido.
  let r: Record<string, any> = { estado: 'a_planejar' };
  for (let i = 0; i < 15 && r.estado === 'a_planejar'; i++) {
    await vida.esperar(dormir(2000));
    if (!vida.vivo()) return null;
    try {
      r = await vida.esperar(chamarApi(`/entradas/${entrada.id}`));
    } catch (e) {
      if (vida.encerrado(e)) return null;
      await urbiVerso.alertar({ titulo: 'Não foi possível consultar o cadastro', mensagem: `${mensagemDeErro(e)} Use Novo cliente para cadastrar à mão.`, tipo: 'alerta' });
      return null;
    }
  }
  if (r.estado === 'executada' && r.contato_id) return Number(r.contato_id);
  if (r.estado !== 'proposta') {
    await urbiVerso.alertar({
      titulo: 'O cadastro ainda não ficou pronto',
      mensagem: r.estado === 'a_planejar' ? 'O Mensageiro ainda está lendo a conversa. Use Novo cliente para cadastrar à mão.' : `${r.motivo ?? 'O Mensageiro não montou o cadastro.'} Use Novo cliente para cadastrar à mão.`,
      tipo: 'alerta',
    });
    return null;
  }
  const c = r.cadastro_sugerido ?? {};
  // Recusado (422 etc.), o formulário reabre com o digitado e o erro e confirma a MESMA entrada (idempotente),
  // até salvar ou cancelar; a conversa nunca é reenviada.
  const ok = await formularioQueSalva<Record<string, any>>({
    titulo: 'Confira o cadastro',
    mensagem: `${r.aviso_lgpd ?? AVISO_LGPD}${r.duplicado_de ? ' Já existe um cliente com este telefone: os dados serão juntados a ele.' : ''} Nada é salvo antes de você confirmar.`,
    rotuloConfirmar: 'Salvar cliente',
    gesto: vida,
    aviso: null,
    campos: [
      { nome: 'nome', tipo: 'texto', rotulo: 'Nome', obrigatorio: true, valor: c.nome ?? '' },
      { nome: 'telefone', tipo: 'texto', rotulo: 'WhatsApp ou telefone', obrigatorio: true, valor: c.telefone ?? '' },
      { nome: 'interesse', tipo: 'texto', rotulo: 'Interesse', valor: c.interesse ?? '' },
      { nome: 'anotacao', tipo: 'texto_longo', rotulo: 'Anotação', valor: c.anotacao ?? '' },
      { nome: 'consentimento', tipo: 'booleano', rotulo: 'O cliente autorizou ser contatado', valor: false },
    ],
    salvar: (v) => enviar('POST', `/entradas/${entrada.id}/confirmar`, { ...v, consentimento: v.consentimento === true }),
  });
  return Number(ok?.contato_id) || null;
}

/** Filtros da Lista que contam como filtro ligado (o resto da query é da visão, do item ou das outras abas). */
const FILTROS_DA_LISTA = ['busca', 'papel', 'temperatura', 'origem', 'estado', 'pronto', ...FILTRO_PERDIDOS];

const ehPronto = (v: string | null): v is FiltroPronto => (FILTROS_PRONTOS as readonly string[]).includes(v ?? '');

const etapaDo = (c: Contato) => c.etapa_nome || (c.estado ? (ROTULO_ESTADO[c.estado as EstadoLead] ?? c.estado) : '—');

// A aba Lista (roteiro 3.1): uma fileira (busca, filtros prontos e o botão Filtros, com papel, etapa, temperatura e
// origem) e uma tabela de cinco colunas; no celular, uma lista de duas linhas por cliente. 50 de cada vez, com "Mostrar
// mais". Os filtros ficam na URL. Escolher um cliente chama `aoEscolher`, que abre a ficha como página.
@customElement('pc-tela-clientes')
export class PcTelaClientes extends LitElement {
  @property({ attribute: false }) aoEscolher: (id: number) => void = () => {};
  @property({ attribute: false }) aoCriar: (id: number) => void = () => {};
  @state() private contatos: Contato[] = [];
  @state() private total = 0;
  /** Quantos contatos em cada estado, na conta (os números das opções de etapa); vem na primeira página. */
  @state() private estados: Record<string, number> | null = null;
  @state() private carregando = true;
  @state() private falha = false;
  /** A leitura em voo é a do "Mostrar mais": as linhas ficam na tela. */
  @state() private acrescentando = false;
  /** O N de "Sem contato" é o de Ajustes › Horário de atendimento; sem resposta, o padrão. */
  @state() private diasParado = CONFIGURACOES_PADRAO.dias_cliente_parado;
  private filtros = filtrosDaUrl();
  private geracao = 0;
  /** A conta em que a lista nasceu (a troca a recria): continuação depois da troca termina em silêncio (issue #144). */
  private readonly vida = gesto();
  private soltarCelular = () => {};

  connectedCallback() {
    super.connectedCallback();
    void this.iniciar();
    // "Novo cliente" do menu Criar.
    if (pedidoDeCriar('cliente')) void this.novo();
    // J/K (11.0.6): a primeira tecla abre a ficha do primeiro ou do último; daí em diante, é o `pc-vizinhos`.
    registrarLista(this, { ids: () => this.contatos.map((c) => c.id), atual: () => null, escolher: (id) => this.aoEscolher(id) });
    this.soltarCelular = escutarCelular(() => this.requestUpdate());
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    soltarLista(this);
    this.soltarCelular();
    // Fora da página, a resposta tardia não vale mais (nem grava a ordem do J/K).
    this.geracao++;
  }

  private async iniciar() {
    try {
      const conta = await this.vida.esperar(chamarApi('/conta'));
      this.diasParado = conta?.configuracoes?.dias_cliente_parado ?? this.diasParado;
    } catch {
      // A lista não depende da configuração: segue com o padrão.
    }
    if (this.isConnected && this.vida.vivo()) await this.carregar();
  }

  /** Os filtros da Lista viram a consulta; o filtro pronto entra por cima (spec 15.8). */
  private consulta(pagina: number) {
    const q = new URLSearchParams();
    for (const k of FILTROS_DA_LISTA) if (k !== 'pronto' && this.filtros.get(k)) q.set(k, this.filtros.get(k)!);
    if (pagina > 1) q.set('pagina', String(pagina));
    const pronto = this.filtros.get('pronto');
    for (const [k, v] of Object.entries(parametrosDoPronto(ehPronto(pronto) ? pronto : null, this.diasParado))) q.set(k, v);
    return q;
  }

  /** A página carregada por último (a lista acumula as páginas de "Mostrar mais"). */
  private pagina = 1;

  /** Os filtros ligados, para saber se a volta é à mesma lista (a consulta do filtro pronto leva a hora de agora). */
  private assinatura() {
    return FILTROS_DA_LISTA.map((k) => this.filtros.get(k) ?? '').join('|');
  }

  private async carregar(pagina = 1) {
    const geracao = ++this.geracao;
    this.carregando = true;
    this.falha = false;
    this.acrescentando = pagina > 1;
    const assinatura = this.assinatura();
    // Voltando de um item, relê de uma vez as páginas que estavam na tela.
    const ate = pagina > 1 ? pagina : paginasAoVoltar('clientes', assinatura);
    try {
      const paginas = pagina > 1 ? [pagina] : Array.from({ length: ate }, (_, i) => i + 1);
      const lidas = await this.vida.esperar(Promise.all(paginas.map((p) => chamarApi(`/contatos?${this.consulta(p)}`))));
      if (geracao !== this.geracao) return;
      const r = lidas[0];
      const novos: Contato[] = lidas.flatMap((l) => l.dados);
      this.contatos = pagina > 1 ? [...this.contatos, ...novos] : novos;
      const ids = this.contatos.map((c) => c.id);
      conferirVolta('clientes', ids, assinatura);
      guardarOrdem('clientes', ids, assinatura, ate);
      this.total = r.total;
      if (r.estados) this.estados = r.estados;
      this.pagina = ate;
    } catch (e) {
      if (this.vida.encerrado(e)) return;
      console.error('[portal_corretor]', e);
      if (geracao === this.geracao) this.falha = true;
    } finally {
      if (geracao === this.geracao && this.vida.vivo()) this.carregando = false;
    }
  }

  /** Depois de gravada a URL. "Quentes" e o filtro de temperatura dizem a mesma coisa: escolher um tira o outro. */
  private aoFiltrar(mudancas: Record<string, string>) {
    this.filtros = filtrosDaUrl();
    if (mudancas.pronto === 'quentes') filtrosNaUrl(this.filtros, {}, ['temperatura']);
    else if ('temperatura' in mudancas && this.filtros.get('pronto') === 'quentes') filtrosNaUrl(this.filtros, {}, ['pronto']);
    void this.carregar();
  }

  private async novo() {
    const r = await novoContato((id) => this.aoCriar(id));
    // Conta trocada com o formulário aberto: o contato criado é da outra, não vira o `?item=` desta.
    if (r?.id && this.vida.vivo()) this.aoCriar(r.id);
  }

  private temFiltro = () => FILTROS_DA_LISTA.some((k) => this.filtros.get(k));

  private prazoDo = (c: Contato) => prazo(prazoCurto(c.proximo_passo_em, { fuso: fusoDaConta() }));

  private colunas() {
    return [
      { id: 'cliente', label: 'Cliente', render: (c: Contato) => quemE(c.nome, c.origem_canal ? (ROTULO_ORIGEM[c.origem_canal] ?? c.origem_canal) : '', deOndeVoltou('clientes', c.id)) },
      { id: 'etapa', label: 'Etapa', render: (c: Contato) => html`<urbi-linha alinhar="centro"><urbi-prosa inline>${etapaDo(c)}</urbi-prosa>${chip('temperatura', temperaturaVisivel(c.papeis, c.temperatura))}</urbi-linha>` },
      { id: 'procura', label: 'O que procura', render: (c: Contato) => html`<urbi-prosa papel="secundario">${oQueProcura(c) || '—'}</urbi-prosa>` },
      {
        id: 'proximo',
        label: 'Próximo passo',
        render: (c: Contato) => (c.proximo_passo || c.proximo_passo_em ? html`<urbi-stack>${c.proximo_passo ? html`<urbi-prosa>${c.proximo_passo}</urbi-prosa>` : nothing}${this.prazoDo(c)}</urbi-stack>` : html`<urbi-prosa papel="dica">—</urbi-prosa>`),
      },
      { id: 'ultimo', label: 'Último contato', alinhamento: 'direita', render: (c: Contato) => html`<urbi-prosa papel="dica">${haQuanto(c.ultimo_contato_em) || '—'}</urbi-prosa>` },
    ];
  }

  private linha = (c: Contato) =>
    linhaNoCelular(c.nome, [etapaDo(c), c.proximo_passo].filter(Boolean).join(' · '), html`${this.prazoDo(c)}${chip('temperatura', temperaturaVisivel(c.papeis, c.temperatura))}`, deOndeVoltou('clientes', c.id));

  private fileira() {
    const opcoesEtapa = ESTADOS_FILTRO.map((valor) => ({ valor, rotulo: this.estados ? `${ROTULO_ESTADO[valor]} (${this.estados[valor] ?? 0})` : ROTULO_ESTADO[valor] }));
    return filtros({
      busca: { rotulo: 'Buscar cliente', dica: 'Buscar por nome ou telefone' },
      chave: 'pronto',
      opcoes: [{ id: 'todos', rotulo: 'Todos', valor: '' }, ...FILTROS_PRONTOS.map((id) => ({ id, rotulo: ROTULO_PRONTO[id] }))],
      mais: {
        campos: [
          { nome: 'papel', tipo: 'selecao', rotulo: 'Papel', placeholder: 'Todos', opcoes: opcoesPapelNaTela() },
          { nome: 'estado', tipo: 'selecao', rotulo: 'Etapa', placeholder: 'Todas', opcoes: opcoesEtapa },
          { nome: 'temperatura', tipo: 'selecao', rotulo: 'Temperatura', placeholder: 'Todas', opcoes: opcoesChip('temperatura'), ...(this.filtros.get('pronto') === 'quentes' ? { valor: 'quente' } : {}) },
          { nome: 'origem', tipo: 'selecao', rotulo: 'Origem', placeholder: 'Todas', opcoes: opcoesChip('origem') },
        ],
      },
      aoMudar: (m) => this.aoFiltrar(m),
    });
  }

  /** Filtro que vem de Números › O que melhorar ("Ver os N clientes"): visível e removível. */
  private filtroPerdidos() {
    const m = this.filtros.get('perdido_motivo');
    if (!m) return nothing;
    const desde = this.filtros.get('perdido_desde');
    const origem = this.filtros.get('perdido_origem');
    const quando = desde && !Number.isNaN(new Date(desde).getTime()) ? ` desde ${new Date(desde).toLocaleDateString('pt-BR')}` : '';
    const tirar = () => {
      filtrosNaUrl(filtrosDaUrl(), {}, [...FILTRO_PERDIDOS, 'pagina']);
      this.aoFiltrar({});
    };
    return html`<urbi-banner variante="info">
      Perdidos por "${ROTULO_MOTIVO_PERDA[m] ?? m}"${quando}${origem ? `, vindos de ${ROTULO_ORIGEM[origem] ?? origem}` : ''} (de Números).
      <urbi-botao slot="acao" variante="secundario" @click=${tirar}>Tirar o filtro</urbi-botao>
    </urbi-banner>`;
  }

  private explicacaoDoPronto(pronto: FiltroPronto) {
    switch (pronto) {
      case 'novos':
        return `Cadastrados nos últimos ${DIAS_NOVOS} dias.`;
      case 'sem_contato':
        return `Sem contato há mais de ${this.diasParado} dias (o prazo se ajusta em Ajustes › Horário de atendimento).`;
      case 'quentes':
        return 'Clientes quentes.';
      case 'retorno_vencido':
        return 'O próximo passo combinado já passou da data.';
    }
  }

  /** Com filtro ligado: o que o filtro pronto quer dizer e quantos clientes passaram (a frase do cabeçalho é da conta inteira). */
  private linhaDoFiltro() {
    if (!this.temFiltro() || this.falha || (this.carregando && !this.acrescentando)) return nothing;
    const pronto = this.filtros.get('pronto');
    const quantos = `${this.total.toLocaleString('pt-BR')} ${this.total === 1 ? 'cliente' : 'clientes'} neste filtro.`;
    return html`<urbi-prosa papel="dica">${ehPronto(pronto) ? `${this.explicacaoDoPronto(pronto)} ` : ''}${quantos}</urbi-prosa>`;
  }

  /** Conta sem nenhum cliente: o vazio que ensina, com o exemplo marcado (#283), que nunca é gravado. */
  private semClientes() {
    return estadoVazio({
      icone: 'fa-solid fa-address-book',
      mensagem: 'Seus clientes aparecem aqui',
      dica: 'Cadastre o primeiro ou traga a sua planilha.',
      exemplo: ['Marina Souza · Novo · veio pela Página'],
      acoes: [
        { rotulo: 'Novo cliente', icone: 'fa-solid fa-user-plus', aoEscolher: () => void this.novo() },
        { rotulo: 'Importar clientes', icone: 'fa-solid fa-file-import', aoEscolher: () => urbiVerso.navegarSub('/clientes/importar') },
      ],
    });
  }

  private lista() {
    if (this.falha) return estadoErro({ mensagem: 'Não foi possível carregar os clientes agora.', aoTentar: () => void this.carregar() });
    if (this.carregando && !this.acrescentando) return estadoCarregando('Carregando clientes…');
    if (!this.contatos.length) return estadoVazio({ icone: 'fa-solid fa-filter', mensagem: 'Nenhum cliente com estes filtros', dica: 'Mude a busca ou os filtros.' });
    const restam = this.total - this.contatos.length;
    return html`${noCelular()
      ? html`<urbi-lista clicavel separador .itens=${this.contatos} .render_item=${this.linha} @urbi:lista-click=${(e: CustomEvent) => this.aoEscolher((e.detail.item as Contato).id)}></urbi-lista>`
      : html`<urbi-tabela clicavel .colunas=${this.colunas()} .linhas=${this.contatos} @urbi:tabela-click=${(e: CustomEvent) => this.aoEscolher((e.detail.linha as Contato).id)}></urbi-tabela>`}
    ${restam > 0
      ? html`<urbi-botao variante="secundario" bloco ?carregando=${this.carregando} @click=${() => void this.carregar(this.pagina + 1)}>Mostrar mais (${restam})</urbi-botao>`
      : nothing}`;
  }

  render() {
    if (!this.carregando && !this.falha && !this.total && !this.temFiltro()) return this.semClientes();
    return html`<urbi-stack>${this.fileira()}${this.linhaDoFiltro()}${this.filtroPerdidos()}${this.lista()}</urbi-stack>`;
  }
}
