import { LitElement, html, nothing } from 'lit';
import { customElement, state } from 'lit/decorators.js';
import { keyed } from 'lit/directives/keyed.js';
import type { UrbiVersoAPI } from '@urbiverso/sdk';
import { ABAS_AJUSTES, ABAS_AJUSTES_IDS, ALIAS_CONECTAR_AGENTE, GRUPOS_AJUSTES, MENU_AJUSTES, OPCOES_ABA_AJUSTES, ehAbaAjustes, fraseDosAjustes, indicadorDe, itemDoMenu, linhaDeEstado, type AbaAjustes, type EstadoAjustes } from '../../comum/ajustes';
import { abaDaUrl, abaNaUrl, avisoCreci, chamarApi, chamarFetch, contaDeTrabalho, gesto, mensagemDeErro } from '../apoio.js';
import { filtrosDaUrl } from '../visual.js';
import { estadoTela } from '../estados.js';
import type { Cabecalho } from '../cabecalho.js';
import { celular, moldura, telaInteira } from '../moldura.js';
import { irParaComQuery } from '../criar.js';
import { normalizar } from '../enderecos.js';
import './conta.js';
import './marca.js';
import './conexoes.js';
import './regras-prontas.js';
import './funil-ajustes.js';
import './negociador-ajustes.js';
import { agenteDaUrl } from './agentes.js';
import { contextoConectar } from './agentes-conectar.js';

declare const urbiVerso: UrbiVersoAPI;

/** `?aba=conectar-agente` (link da ajuda e do Assistente) abre Agentes › Meu agente (#298). */
export function normalizarAliasConectar() {
  if (filtrosDaUrl().get('aba') !== ALIAS_CONECTAR_AGENTE) return;
  abaNaUrl('agentes', OPCOES_ABA_AJUSTES);
  abaNaUrl('meu_agente', { chave: 'agente' });
}

/** A seção do endereço que está na barra agora: `?aba=` ou o apelido do caminho (`abaDaUrl`, frontend/visual.ts). */
export const abaAtual = (): AbaAjustes => abaDaUrl(ABAS_AJUSTES_IDS, OPCOES_ABA_AJUSTES) as AbaAjustes;

/** O texto de apoio que fica embaixo da seção, onde ele diz o que os cartões não dizem. */
const NOTA: Partial<Record<AbaAjustes, string>> = {
  privacidade: 'Os dados dos seus clientes são só da sua conta: nenhum outro corretor os vê. O portal do cliente não exibe o cadastro dele (nome, telefone e e-mail).',
  instagram: 'A conexão é da sua conta: ninguém de outra conta usa nem vê, e você pode desconectar quando quiser.',
  avisos: 'São as regras prontas do app: cada uma cria tarefas e avisos no Início. "Sem resposta" e "Proposta que vence" rodam uma vez por dia; "Cliente novo", "Visita marcada" e "Pós-venda" reagem na hora. Cada tarefa nasce uma vez só, mesmo que a regra rode de novo; tarefa que você apagou não volta. Nada é enviado ao cliente sozinho. Por onde o aviso chega (celular, e-mail) é uma preferência da plataforma, não do app.',
  funil: 'Use de 3 a 5 etapas abertas no funil de compra. Mais que isso esconde o que importa. "Conta como" liga a etapa a um ponto do caminho (Novo, Atendimento, Visita ou Proposta): é o que calcula as taxas do funil e escolhe a próxima abordagem. Etapa com negócio aberto não pode sair. Ganho e Perdido são fixos e ficam no fim. As regras prontas que criam tarefas e avisos ficam em Avisos.',
};

/** Ajuda das seções dos agentes e do Negociador (o conteúdo delas é da R5-22). */
const AJUDA_AGENTES = {
  agentes: 'Como funcionam os agentes',
  mensageiro: { titulo: 'O que é o Mensageiro', texto: 'O assistente que vai atender os seus clientes no WhatsApp, com as regras que você definir. Ele chega quando a conexão com o WhatsApp existir.' },
  negociador: { titulo: 'O que é o Negociador', texto: 'O assistente que conduz propostas e contrapropostas dentro do mandato de cada negociação. Aqui ficam o jeito dele (quando entra, estilo, suas instruções e respostas a objeções); os valores de cada negociação ficam no mandato, em Clientes › Negociações. Nada sai para o cliente sem passar pelas regras fixas.' },
};

/** As três frases de "Como funcionam os agentes" (P18). */
export const COMO_FUNCIONAM = [
  'Cada agente só vê o que está em "O que pode ver".',
  'O que está em "Nunca entra" é o limite de cada agente; o Negociador lê o mandato da negociação delegada, e esses valores nunca vão ao cliente.',
  'Preço, desconto e acordo final são sempre seus.',
];

/** "2 negociações esperando você". */
export const frasePrecisa = (n: number) => (n === 0 ? 'Nenhuma negociação esperando você.' : n === 1 ? '1 negociação esperando você' : `${n} negociações esperando você`);

/** A frase de cada seção, embaixo do título (no celular, o subtítulo da página). */
function fraseDaSecao(aba: AbaAjustes, e: EstadoAjustes): string {
  switch (itemDoMenu(aba)) {
    case 'conta':
      return 'O que o cliente vê de você, num lugar só.';
    case 'atendimento':
      return 'Os prazos que o app usa para avisar você.';
    case 'privacidade':
      return 'Os contatos são seus: você decide o que guardar e pode levar tudo.';
    case 'equipe':
      return 'O Negociador conduz as propostas dentro do mandato de cada negociação.';
    case 'whatsapp':
      return 'Ainda não conectado. Chega em breve.';
    case 'instagram': {
      const situacao = e.instagram === 'atencao' ? 'O Instagram pede reconexão.' : e.instagram === 'conectado' ? 'Instagram conectado.' : e.instagram === 'desconectado' ? 'Instagram desconectado.' : '';
      return situacao ? `${situacao} O Canva não precisa de conexão.` : 'O Canva não precisa de conexão.';
    }
    case 'avisos':
      return e.avisos ? `${e.avisos.ligadas} de ${e.avisos.total} regras ligadas.` : 'As regras prontas do app.';
    case 'funil':
      return 'As etapas dos seus negócios e o que fazer em cada uma.';
    default:
      return '';
  }
}

// Linha de estado do menu (P12, diagnóstico 3.10): lida uma vez por entrada em Ajustes e por conta, e de
// novo quando uma seção salva (`pc-ajustes-mudou`). Cada leitura é independente: a que falhar deixa a
// linha descritiva da seção. Só a leitura mais recente da conta de agora vale.
const estadoMenu = { conta: undefined as number | null | undefined, dados: {} as EstadoAjustes, seq: 0, precisa: null as number | null };
let redesenharMenu: () => void = () => {};

/** Relê o estado das seções do menu (conexões, Negociador, prazos do atendimento). */
export function lerEstadoDoMenu() {
  const minha = ++estadoMenu.seq;
  const conta = contaDeTrabalho();
  if (estadoMenu.conta !== conta) {
    estadoMenu.dados = {};
    estadoMenu.precisa = null;
  }
  estadoMenu.conta = conta;
  const g = gesto();
  const ler = <T,>(rota: string, tomar: (r: any) => T) =>
    g.esperar(chamarApi(rota)).then(tomar, (e) => (g.encerrado(e) ? undefined : null));
  void Promise.all([
    ler('/conexoes', (r) => (!r?.disponivel ? 'indisponivel' : r.instagram ? (r.instagram.ultimo_erro ? 'atencao' : 'conectado') : 'desconectado') as EstadoAjustes['instagram']),
    ler('/negociador/config', (r) => (r ? { ligado: !!r.ligado, estilo: String(r.estilo ?? ''), conduz_padrao: String(r.conduz_padrao ?? 'ia') } : null)),
    ler('/conta', (r) => (r ? { configuracoes: r.configuracoes ?? null, telefone: (r.meu_perfil?.telefone ?? null) as string | null } : null)),
    ler('/automacoes', (r) => ({ ligadas: ((r?.regras ?? []) as { ativa: boolean }[]).filter((x) => x.ativa).length, total: (r?.regras ?? []).length })),
    ler('/agentes', (r) => (r ? { agentes: ((r.agentes ?? []) as { modelo: string; estado: string }[]).filter((a) => a.modelo !== 'porteiro').map((a) => ({ modelo: a.modelo, estado: a.estado })), precisa: Number(r.precisa_de_voce ?? 0) } : null)),
  ]).then(([instagram, negociador, configuracoes, avisos, agentes]) => {
    if (minha !== estadoMenu.seq || !g.vivo()) return;
    estadoMenu.dados = {
      instagram: instagram ?? null,
      negociador: negociador ?? null,
      configuracoes: configuracoes?.configuracoes ?? null,
      agentes: (agentes?.agentes as EstadoAjustes['agentes']) ?? null,
      whatsapp: configuracoes ? { telefone: configuracoes.telefone, cliques_30d: null } : null,
      avisos: avisos ?? null,
      precisa: agentes ? agentes.precisa : null,
    };
    estadoMenu.precisa = agentes ? agentes.precisa : null;
    redesenharMenu();
  });
}

if (typeof window !== 'undefined') window.addEventListener?.('pc-ajustes-mudou', () => lerEstadoDoMenu());
// Escolher outro agente muda a coluna da direita (Meu agente tem a dele): só redesenha, sem reler o menu.
if (typeof window !== 'undefined') window.addEventListener?.('pc-agente-escolhido', () => redesenharMenu());

/** Cada entrada em Ajustes (e cada troca de conta) relê a linha de estado do menu. */
export function aoAbrirAjustes() {
  lerEstadoDoMenu();
}

/** "← Agentes": no Mensageiro, que abre pela tela Agentes (#296). */
const voltarAgentes = (ir: (aba: string) => void) =>
  html`<urbi-linha><urbi-botao variante="texto" icone="fa-solid fa-arrow-left" @click=${() => ir('agentes')}>Agentes</urbi-botao></urbi-linha>`;

function conteudo(aba: AbaAjustes, ir: (aba: string) => void) {
  const filho = conteudoDa(aba, ir);
  return aba === 'mensageiro' ? html`<urbi-stack>${voltarAgentes(ir)}${filho}</urbi-stack>` : filho;
}

function conteudoDa(aba: AbaAjustes, ir: (aba: string) => void) {
  switch (aba) {
    case 'agentes':
      return html`<pc-ajustes-agentes .ir=${ir}></pc-ajustes-agentes>`;
    case 'mensageiro':
      return estadoTela('vazio', {
        icone: 'fa-solid fa-lock',
        mensagem: 'O Mensageiro chega com a conexão do WhatsApp',
        submensagem: 'Ainda não há nada para configurar aqui. Quando o WhatsApp estiver disponível, esta seção traz o que ele faz sozinho e o que pergunta antes.',
      });
    case 'negociador':
      return html`<pc-ajustes-negociador></pc-ajustes-negociador>`;
    case 'whatsapp':
      return html`<pc-ajustes-whatsapp></pc-ajustes-whatsapp>`;
    case 'instagram':
    case 'conexoes':
      return html`<pc-tela-conexoes></pc-tela-conexoes>`;
    case 'equipe':
      return html`<pc-ajustes-equipe></pc-ajustes-equipe>`;
    case 'avisos':
      return html`<pc-regras-prontas></pc-regras-prontas>`;
    case 'conta':
      return html`<pc-tela-conta parte="conta"></pc-tela-conta>`;
    case 'funil':
      return html`<pc-tela-funil-ajustes></pc-tela-funil-ajustes>`;
    case 'atendimento':
      return html`<pc-tela-conta parte="atendimento"></pc-tela-conta>`;
    case 'privacidade':
      return html`<pc-ajustes-privacidade></pc-ajustes-privacidade>`;
  }
}

/** No celular, `/ajustes` sem seção é o menu; cada seção é uma página. */
const soOMenu = () => celular() && normalizar(urbiVerso.subRota()) === '/ajustes' && !filtrosDaUrl().get('aba');

/** O cabeçalho (cabecalho.ts). No celular, a seção aberta é uma página, com Voltar "Ajustes". */
export function cabecalhoAjustes(): Cabecalho {
  if (celular() && !soOMenu()) {
    const aba = abaAtual();
    const titulo = ABAS_AJUSTES.find((a) => a.id === itemDoMenu(aba))!.label;
    return { titulo: aba === 'mensageiro' ? 'Mensageiro' : titulo, subtitulo: fraseDaSecao(aba, estadoMenu.dados), voltar: { texto: 'Ajustes', sub: '/ajustes' } };
  }
  return { titulo: 'Ajustes', subtitulo: fraseDosAjustes(estadoMenu.dados) };
}

const secoesDoMenu = () => GRUPOS_AJUSTES.map((g) => ({
  label: g.rotulo,
  itens: g.ids.map((id) => {
    const a = MENU_AJUSTES.find((x) => x.id === id)!;
    const indicador = indicadorDe(a.id, estadoMenu.dados);
    return { id: a.id, label: a.label, descricao: linhaDeEstado(a.id, estadoMenu.dados), ...(indicador ? { indicador } : {}) };
  }),
}));

/** O que as seções dos agentes têm embaixo (o conteúdo delas é da R5-22). */
function apoioDosAgentes(aba: AbaAjustes) {
  if (aba === 'agentes' && agenteDaUrl() === 'meu_agente') return contextoConectar();
  if (aba === 'agentes') {
    return html`<urbi-card titulo=${AJUDA_AGENTES.agentes} icone="fa-solid fa-circle-info"><urbi-stack>
        ${COMO_FUNCIONAM.map((f) => html`<urbi-prosa papel="secundario">${f}</urbi-prosa>`)}
      </urbi-stack></urbi-card>
      <urbi-card titulo="Precisa de você" icone="fa-solid fa-hand">
        <urbi-stack>
          <urbi-prosa>${estadoMenu.precisa === null ? 'Negociações esperando você aparecem aqui.' : frasePrecisa(estadoMenu.precisa)}</urbi-prosa>
          <urbi-linha><urbi-botao variante="texto" href=${urbiVerso.href('/para-voce')}>Ver em Para você</urbi-botao></urbi-linha>
        </urbi-stack>
      </urbi-card>`;
  }
  const a = aba === 'mensageiro' ? AJUDA_AGENTES.mensageiro : AJUDA_AGENTES.negociador;
  return html`<urbi-card titulo=${a.titulo} icone="fa-solid fa-circle-info"><urbi-prosa papel="secundario">${a.texto}</urbi-prosa></urbi-card>
    ${aba === 'negociador' ? html`<pc-negociador-teste></pc-negociador-teste>` : nothing}`;
}

const DOS_AGENTES: AbaAjustes[] = ['agentes', 'negociador', 'mensageiro'];

/**
 * A seção: o título com a frase (no computador; no celular eles estão no cabeçalho), os cartões e, no fim,
 * o que apoia a seção. Trocar de seção recria tudo: nada da anterior fica na tela.
 */
function secao(aba: AbaAjustes, ir: (aba: string) => void) {
  const agentes = DOS_AGENTES.includes(aba);
  const rotulo = ABAS_AJUSTES.find((a) => a.id === itemDoMenu(aba))!.label;
  return keyed(aba, html`<urbi-stack>
    ${agentes || celular() ? nothing : html`<urbi-stack>
      <urbi-prosa papel="titulo">${rotulo}</urbi-prosa>
      <urbi-prosa papel="secundario">${fraseDaSecao(aba, estadoMenu.dados)}</urbi-prosa>
    </urbi-stack>`}
    ${conteudo(aba, ir)}
    ${agentes ? apoioDosAgentes(aba) : nothing}
    ${NOTA[itemDoMenu(aba)] ? html`<urbi-prosa papel="dica">${NOTA[itemDoMenu(aba)]}</urbi-prosa>` : nothing}
    ${aba === 'conta' ? html`<pc-ajustes-aviso-creci></pc-ajustes-aviso-creci>` : nothing}
  </urbi-stack>`);
}

/**
 * Ajustes na forma `menu-foco` (rodada 5, R5-21; roteiro § 7): o menu em quatro grupos à esquerda, com o
 * estado ao lado de cada item, e a seção à direita. No celular, o menu é uma página e cada seção é outra.
 * A seção fica em `?aba=` (no computador por `replaceState`; no celular empilha, para o Voltar do navegador
 * devolver o menu); os endereços antigos continuam abrindo a seção certa, e `/ajustes/conexoes` segue sendo
 * o retorno do Instagram. Só a seção aberta é montada: cada uma carrega o que é dela ao aparecer.
 */
export function renderAjustes(atualizar: () => void) {
  redesenharMenu = atualizar;
  normalizarAliasConectar();
  if (estadoMenu.conta === undefined) lerEstadoDoMenu();
  const aba = abaAtual();
  const escolher = (id: string) => {
    if (!ehAbaAjustes(id) || (id === aba && !soOMenu())) return;
    if (celular()) return irParaComQuery(`/ajustes?aba=${id}`);
    abaNaUrl(id, OPCOES_ABA_AJUSTES);
    atualizar();
  };
  const menu = (marcado: string) => html`<urbi-nav .secoes=${secoesDoMenu()} ativo=${marcado}
    @urbi:nav-selecionar=${(e: CustomEvent) => escolher(String(e.detail.id))}></urbi-nav>`;
  if (celular()) return telaInteira(soOMenu() ? menu('') : secao(aba, escolher));
  return moldura(
    { menu: '/ajustes', forma: 'menu-foco', lista: menu(itemDoMenu(aba)), centro: secao(aba, escolher), rotulos: { lista: 'Seções', centro: 'Ajustes' } },
    atualizar,
  );
}

/** Aviso do CRECI (D-93, C1) embaixo de Seu perfil: só quando nem o seu nem o jurídico existem. */
@customElement('pc-ajustes-aviso-creci')
export class PcAjustesAvisoCreci extends LitElement {
  @state() private semCreci = false;
  /** A conta em que o aviso nasceu: a releitura que volta depois da troca não diz nada sobre a conta nova. */
  private readonly vida = gesto();

  connectedCallback() {
    super.connectedCallback();
    window.addEventListener('pc-conta-salva', this.reler);
    this.reler();
  }

  disconnectedCallback() {
    window.removeEventListener('pc-conta-salva', this.reler);
    super.disconnectedCallback();
  }

  // Relê a conta ao aparecer e depois de salvar no centro (`pc-conta-salva`).
  private reler = () => {
    if (!this.vida.vivo()) return;
    void this.vida.esperar(chamarApi('/conta')).then(
      (c) => (this.semCreci = !c?.meu_perfil?.creci && !c?.perfil?.creci_juridico),
      // Sem a conta, nada a avisar: o centro mostra a falha. Conta trocada: nada muda.
      (e) => void (this.vida.encerrado(e) || (this.semCreci = false)),
    );
  };

  render() {
    return this.semCreci ? avisoCreci() : nothing;
  }
}

/**
 * Privacidade (P11): o que já existe, com os atalhos. O consentimento é de cada cliente (na ficha) e a
 * exportação é a planilha dos contatos da conta (`GET /contatos/exportar`).
 */
@customElement('pc-ajustes-privacidade')
export class PcAjustesPrivacidade extends LitElement {
  @state() private exportando = false;
  /** A conta em que a seção nasceu: trocada no meio da exportação, nada é baixado nem avisado. */
  private readonly vida = gesto();

  private async exportar() {
    if (!this.vida.vivo()) return;
    this.exportando = true;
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
    } finally {
      this.exportando = false;
    }
  }

  render() {
    return html`<urbi-stack>
      <urbi-card titulo="Consentimento dos clientes" icone="fa-solid fa-handshake-simple">
        <urbi-prosa papel="secundario">Cada cliente diz se aceita receber mensagens suas e do atendimento automático. Você registra ou revoga isso na ficha dele.</urbi-prosa>
        <urbi-linha justificar="fim"><urbi-botao variante="texto" icone="fa-solid fa-arrow-right" href=${urbiVerso.href('/clientes')}>Abrir Clientes</urbi-botao></urbi-linha>
      </urbi-card>
      <urbi-card titulo="Exportar os seus contatos" icone="fa-solid fa-file-export">
        <urbi-prosa papel="secundario">Baixa a planilha com os contatos da sua conta. Para tirar um contato da lista, use Remover na ficha dele: o histórico fica guardado.</urbi-prosa>
        <urbi-linha justificar="fim"><urbi-botao variante="secundario" icone="fa-solid fa-file-export" ?carregando=${this.exportando} @click=${() => void this.exportar()}>Exportar contatos</urbi-botao></urbi-linha>
      </urbi-card>
    </urbi-stack>`;
  }
}
