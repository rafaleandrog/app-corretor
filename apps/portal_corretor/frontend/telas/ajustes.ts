import { LitElement, html, nothing } from 'lit';
import { customElement, state } from 'lit/decorators.js';
import { keyed } from 'lit/directives/keyed.js';
import type { UrbiVersoAPI } from '@urbiverso/sdk';
import { ABAS_AJUSTES_IDS, ALIAS_CONECTAR_AGENTE, MENU_AJUSTES, OPCOES_ABA_AJUSTES, ehAbaAjustes, itemDoMenu, linhaDeEstado, linhasDaSituacao, type AbaAjustes, type EstadoAjustes } from '../../comum/ajustes';
import { abaDaUrl, abaNaUrl, avisoCreci, chamarApi, chamarFetch, contaDeTrabalho, gesto, mensagemDeErro } from '../apoio.js';
import { filtrosDaUrl } from '../visual.js';
import { estadoTela } from '../estados.js';
import type { Cabecalho } from '../cabecalho.js';
import { moldura } from '../moldura.js';
import { abrirAssistente } from './assistente.js';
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

/** Ajuda curta da coluna da direita, por seção (spec 11.1 P11–P13: "por que conectar aqui"). */
const AJUDA: Record<AbaAjustes, { titulo: string; texto: string }> = {
  agentes: {
    titulo: 'Como funcionam os agentes',
    texto: 'Cada agente só vê o que está em "O que pode ver". O que está em "Nunca entra" é o limite de cada agente; o Negociador lê o mandato da negociação delegada, e esses valores nunca vão ao cliente. Preço, desconto e acordo final são sempre seus.',
  },
  mensageiro: {
    titulo: 'O que é o Mensageiro',
    texto: 'O assistente que vai atender os seus clientes no WhatsApp, com as regras que você definir. Ele chega quando a conexão com o WhatsApp existir.',
  },
  negociador: {
    titulo: 'O que é o Negociador',
    texto: 'O assistente que conduz propostas e contrapropostas dentro do mandato de cada negociação. Aqui ficam o jeito dele (quando entra, estilo, suas instruções e respostas a objeções); os valores de cada negociação ficam no mandato, em Clientes › Negociações. Nada sai para o cliente sem passar pelas regras fixas.',
  },
  whatsapp: {
    titulo: 'Sobre o WhatsApp',
    texto: 'O botão da sua Página abre o WhatsApp normal do visitante com o seu número. As conversas dentro do app chegam quando a plataforma liberar a conexão.',
  },
  instagram: {
    titulo: 'Instagram e Canva',
    texto: 'Com o Instagram conectado, o Estúdio publica e agenda os posts por você. A conexão é da sua conta e você pode desconectar quando quiser. O Canva é só um atalho: a arte é feita lá e trazida de volta.',
  },
  equipe: {
    titulo: 'Quem negocia por você',
    texto: 'O Negociador conduz as propostas dentro do mandato de cada negociação. O aceite final é sempre seu.',
  },
  avisos: {
    titulo: 'Sobre os avisos',
    texto: 'São as regras prontas do app: cada uma cria tarefas e avisos no Início. "Sem resposta" e "Proposta que vence" rodam uma vez por dia; "Lead novo", "Visita marcada" e "Pós-venda" reagem na hora. Cada tarefa nasce uma vez só, mesmo que a regra rode de novo; tarefa que você apagou não volta. Nada é enviado ao cliente sozinho. Por onde o aviso chega (celular, e-mail) é uma preferência da plataforma, não do app.',
  },
  conexoes: {
    titulo: 'Por que conectar aqui',
    texto: 'Com o Instagram conectado, o Estúdio publica e agenda os posts por você. A conexão é da sua conta: ninguém de outra conta usa nem vê, e você pode desconectar quando quiser.',
  },
  conta: {
    titulo: 'Para que servem estes dados',
    texto: 'O seu nome, o telefone e a marca aparecem na sua página, nas seleções, no portal do cliente e nas artes do Estúdio. O CRECI é opcional: com ele, os anúncios o mostram.',
  },
  funil: {
    // P20 (#281) intitula o card "Como funciona" e explica as etapas; as regras prontas moram em Avisos.
    titulo: 'Como funciona',
    texto:
      'Use de 3 a 5 etapas abertas. Mais que isso esconde o que importa. "Conta como" liga a etapa a um ponto do caminho (Novo, Atendimento, Visita ou Proposta): é o que calcula as taxas do funil e escolhe a próxima abordagem. Etapa com negócio aberto não pode sair. Ganho e Perdido são fixos e ficam no fim. As regras prontas que criam tarefas e avisos ficam em Avisos.',
  },
  atendimento: {
    titulo: 'Horário de atendimento',
    texto: 'Os prazos que o app usa para dizer quando um cliente está parado, quanto tempo vale uma seleção enviada e quando lembrar de uma visita.',
  },
  privacidade: {
    titulo: 'Seus dados e os dos clientes',
    texto: 'Os dados dos seus clientes são só da sua conta. O portal do cliente não mostra nome, telefone nem e-mail, e nenhum outro corretor vê nada do que é seu.',
  },
};

/** As três frases de "Como funcionam os agentes" (P18, direita). */
export const COMO_FUNCIONAM = [
  'Cada agente só vê o que está em "O que pode ver".',
  'O que está em "Nunca entra" é o limite de cada agente; o Negociador lê o mandato da negociação delegada, e esses valores nunca vão ao cliente.',
  'Preço, desconto e acordo final são sempre seus.',
];

/** "2 negociações esperando você". */
export const frasePrecisa = (n: number) => (n === 0 ? 'Nenhuma negociação esperando você.' : n === 1 ? '1 negociação esperando você' : `${n} negociações esperando você`);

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
    ler('/pagina', (r) => ({ cliques_30d: r?.numeros?.cliques_whatsapp_30d ?? null, no_ar: r ? !!r.pagina?.publicada_em : null, imoveis: Number(r?.marcados_para_pagina ?? 0) })),
    ler('/automacoes', (r) => ({ ligadas: ((r?.regras ?? []) as { ativa: boolean }[]).filter((x) => x.ativa).length, total: (r?.regras ?? []).length })),
    ler('/agentes', (r) => (r ? { agentes: ((r.agentes ?? []) as { modelo: string; estado: string }[]).filter((a) => a.modelo !== 'porteiro').map((a) => ({ modelo: a.modelo, estado: a.estado })), precisa: Number(r.precisa_de_voce ?? 0) } : null)),
  ]).then(([instagram, negociador, configuracoes, pagina, avisos, agentes]) => {
    if (minha !== estadoMenu.seq || !g.vivo()) return;
    estadoMenu.dados = {
      instagram: instagram ?? null,
      negociador: negociador ?? null,
      configuracoes: configuracoes?.configuracoes ?? null,
      agentes: (agentes?.agentes as EstadoAjustes['agentes']) ?? null,
      whatsapp: { telefone: configuracoes?.telefone ?? null, cliques_30d: pagina?.cliques_30d ?? null },
      avisos: avisos ?? null,
      pagina: pagina && pagina.no_ar !== null ? { no_ar: pagina.no_ar, imoveis: pagina.imoveis } : null,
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

/** "← Agentes": no Negociador e no Mensageiro, que abrem pela tela Agentes (#296). */
const voltarAgentes = (ir: (aba: string) => void) =>
  html`<urbi-linha><urbi-botao variante="texto" icone="fa-solid fa-arrow-left" @click=${() => ir('agentes')}>Agentes</urbi-botao></urbi-linha>`;

function conteudo(aba: AbaAjustes, ir: (aba: string) => void) {
  const filho = conteudoDa(aba, ir);
  return itemDoMenu(aba) === 'agentes' && aba !== 'agentes' ? html`<urbi-stack>${voltarAgentes(ir)}${filho}</urbi-stack>` : filho;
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
      return html`<urbi-stack><pc-tela-conta parte="conta"></pc-tela-conta><pc-tela-marca></pc-tela-marca></urbi-stack>`;
    case 'funil':
      return html`<pc-tela-funil-ajustes></pc-tela-funil-ajustes>`;
    case 'atendimento':
      return html`<pc-tela-conta parte="atendimento"></pc-tela-conta>`;
    case 'privacidade':
      return html`<pc-ajustes-privacidade></pc-ajustes-privacidade>`;
  }
}

/** O cabeçalho (cabecalho.ts). A frase de estado chega com a tela nova (roteiro § 7). */
export const cabecalhoAjustes = (): Cabecalho => ({ titulo: 'Ajustes' });

/**
 * Ajustes na moldura do Padrão B (B8, spec 11.1 P11–P13): as seções viram o menu da esquerda, o
 * conteúdo da seção fica no centro e a ajuda curta, a caixa do Assistente e (em Conta e marca) o aviso
 * do CRECI à direita. A seção fica em `?aba=` por `replaceState` (refletir estado não é navegar: sem
 * popstate, overview.md) e `atualizar` redesenha o app; os apelidos antigos (`/conta`, `/ajustes/<seção>`,
 * `?aba=marca`) continuam abrindo a seção certa, e `/ajustes/conexoes` segue sendo o retorno do Instagram.
 * Só a seção aberta é montada: cada uma carrega o que é dela ao aparecer.
 */
export function renderAjustes(atualizar: () => void) {
  redesenharMenu = atualizar;
  normalizarAliasConectar();
  if (estadoMenu.conta === undefined) lerEstadoDoMenu();
  const aba = abaAtual();
  const escolher = (id: string) => {
    if (!ehAbaAjustes(id) || id === aba) return;
    abaNaUrl(id, OPCOES_ABA_AJUSTES);
    atualizar();
  };
  // Negociador e Mensageiro saíram do menu (#296): abertos, marcam Agentes.
  const marcado = itemDoMenu(aba);
  // "Situação" (#389): só leitura, no topo da coluna do menu (duas colunas; empilha em 390 px). Sem dado, a linha fica sem valor.
  const situacao = html`<urbi-card titulo="Situação" icone="fa-solid fa-gauge"><urbi-stack>
    ${linhasDaSituacao(estadoMenu.dados).map((l) => html`<urbi-linha justificar="entre" alinhar="centro" quebrar>
      <urbi-prosa papel="secundario">${l.rotulo}</urbi-prosa>
      <urbi-linha alinhar="centro" quebrar>${l.badge ? html`<urbi-badge cor=${l.badge.cor}>${l.badge.texto}</urbi-badge>` : nothing}${l.valor ? html`<urbi-prosa>${l.valor}</urbi-prosa>` : nothing}</urbi-linha>
    </urbi-linha>`)}
  </urbi-stack></urbi-card>`;
  const lista = html`<urbi-stack>
    ${situacao}
    <urbi-lista clicavel separador .itens=${MENU_AJUSTES}
      .itemAtivo=${(s: (typeof MENU_AJUSTES)[number]) => s.id === marcado}
      .indicador=${(s: (typeof MENU_AJUSTES)[number]) => (s.id === marcado ? 'var(--cor-primaria)' : '')}
      .render_item=${(s: (typeof MENU_AJUSTES)[number]) => html`<urbi-linha alinhar="centro"><urbi-icone classe=${s.icone}></urbi-icone><urbi-stack>
        <urbi-prosa>${s.label}</urbi-prosa>
        <urbi-prosa papel="dica">${linhaDeEstado(s.id, estadoMenu.dados)}</urbi-prosa>
      </urbi-stack></urbi-linha>`}
      @urbi:lista-click=${(e: CustomEvent) => escolher(String(e.detail.item?.id))}></urbi-lista>
  </urbi-stack>`;
  const ajuda = AJUDA[aba];
  const contexto = html`<urbi-stack>
    ${aba === 'agentes' && agenteDaUrl() === 'meu_agente'
      ? contextoConectar()
      : aba === 'agentes'
      ? html`<urbi-card titulo=${ajuda.titulo} icone="fa-solid fa-circle-info"><urbi-stack>
          ${COMO_FUNCIONAM.map((f) => html`<urbi-prosa papel="secundario">${f}</urbi-prosa>`)}
        </urbi-stack></urbi-card>
        <urbi-card titulo="Precisa de você" icone="fa-solid fa-hand">
          <urbi-stack>
            <urbi-prosa>${estadoMenu.precisa === null ? 'Negociações esperando você aparecem aqui.' : frasePrecisa(estadoMenu.precisa)}</urbi-prosa>
            <urbi-linha><urbi-botao variante="texto" href=${urbiVerso.href('/')}>Ver no Início</urbi-botao></urbi-linha>
          </urbi-stack>
        </urbi-card>`
      : html`<urbi-card titulo=${ajuda.titulo} icone="fa-solid fa-circle-info"><urbi-prosa papel="secundario">${ajuda.texto}</urbi-prosa></urbi-card>`}
    ${aba === 'conta' ? html`<pc-ajustes-aviso-creci></pc-ajustes-aviso-creci>` : nothing}
    ${aba === 'funil' ? html`<urbi-banner variante="info">Tem mais de 5 etapas de antes? Nada muda sozinho: reduza quando quiser.</urbi-banner>` : nothing}
    ${aba === 'negociador' ? html`<pc-negociador-teste></pc-negociador-teste>` : nothing}
    <urbi-card titulo="Assistente" icone="fa-solid fa-comments">
      <urbi-prosa papel="secundario">Ficou com dúvida sobre esta seção? Pergunte ao Assistente: ele conhece a ajuda do app.</urbi-prosa>
      <urbi-linha><urbi-botao variante="secundario" icone="fa-solid fa-comments" @click=${() => abrirAssistente()}>Perguntar ao Assistente</urbi-botao></urbi-linha>
    </urbi-card>
  </urbi-stack>`;
  // Trocar de seção recria o centro: nada da anterior fica na tela.
  return moldura(
    { menu: '/ajustes', forma: itemDoMenu(aba) === 'agentes' ? 'lista-foco' : 'principal-lateral', lista, centro: keyed(aba, conteudo(aba, escolher)), contexto, rotulos: { lista: 'Seções', centro: 'Ajustes', contexto: 'Ajuda' } },
    atualizar,
  );
}

/** Aviso do CRECI (D-93, C1) na direita de Conta e marca: só quando nem o seu nem o jurídico existem. */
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
        <urbi-prosa papel="secundario">Cada cliente diz se aceita receber mensagens suas e do atendimento automático. Você registra ou revoga isso na ficha dele, no cartão Cadastro (aba Resumo).</urbi-prosa>
        <urbi-linha><urbi-botao variante="secundario" icone="fa-solid fa-address-book" href=${urbiVerso.href('/clientes')}>Abrir Clientes</urbi-botao></urbi-linha>
      </urbi-card>
      <urbi-card titulo="Exportar os seus contatos" icone="fa-solid fa-file-export">
        <urbi-prosa papel="secundario">Baixa a planilha com os contatos da sua conta. Para tirar um contato da lista, use Remover na ficha dele: o histórico fica guardado.</urbi-prosa>
        <urbi-linha><urbi-botao variante="secundario" icone="fa-solid fa-file-export" ?carregando=${this.exportando} @click=${() => void this.exportar()}>Exportar contatos</urbi-botao></urbi-linha>
      </urbi-card>
    </urbi-stack>`;
  }
}
