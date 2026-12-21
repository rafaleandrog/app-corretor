// Ajustes › Agentes (#296, M8 do Estado da Arte; P18-Agentes): o catálogo fixo dos agentes da conta, os
// textos de cada um, as permissões por ação e o limite diário. Puro, sem DOM nem banco: o backend monta a
// resposta de `GET /agentes` com isto e o frontend desenha. Na primeira versão os agentes são modelos
// prontos (EdA § 6.5): o corretor liga, desliga e ajusta; criar agente livre é da Onda 2.
//
// Sigilo (regra do dono): nada aqui é valor de mandato. Recuo, alvo e BATNA aparecem só como NOMES na
// lista "Nunca entra", nunca como valores.

import { PAPEIS_REMETENTE, type Certeza, type Sensibilidade, type TipoAcao } from './envelope';
import type { Garantia } from './negociador';

/** Os modelos do catálogo, na ordem da tela (grade 2 × 2 da P18). */
export const MODELOS_AGENTE = ['negociador', 'meu_agente', 'atendente_site', 'mensageiro'] as const;
export type ModeloAgente = (typeof MODELOS_AGENTE)[number];
export const ehModeloAgente = (v: unknown): v is ModeloAgente => typeof v === 'string' && (MODELOS_AGENTE as readonly string[]).includes(v);

/** Estado do cartão: o Negociador e o Atendente do site ligam e desligam; os outros têm estado fixo nesta versão. */
export type EstadoAgente = 'ligado' | 'desligado' | 'ativacao_assistida' | 'em_breve';

export const ROTULO_ESTADO: Record<EstadoAgente, { rotulo: string; cor: string }> = {
  ligado: { rotulo: 'Ligado', cor: 'sucesso' },
  desligado: { rotulo: 'Desligado', cor: 'padrao' },
  ativacao_assistida: { rotulo: 'Ativação assistida', cor: 'info' },
  em_breve: { rotulo: 'Em breve', cor: 'padrao' },
};

/** Os valores de uma ação editável. */
export const VALORES_PERMISSAO = ['pergunta_antes', 'faz_sozinho'] as const;
export type ValorPermissao = (typeof VALORES_PERMISSAO)[number];
export const ROTULO_VALOR: Record<ValorPermissao, string> = { pergunta_antes: 'Pergunta antes', faz_sozinho: 'Faz sozinho' };

export interface AcaoAgente {
  acao: string;
  rotulo: string;
  /** Editável: escolhe entre `VALORES_PERMISSAO`. Com cadeado: só `fixo` (texto). */
  editavel: boolean;
  padrao?: ValorPermissao;
  fixo?: string;
}

/** Limite diário do agente: padrão e faixa aceita no `PATCH`. */
export interface LimiteAgente {
  padrao: number;
  min: number;
  max: number;
}

export interface ModeloCatalogo {
  modelo: ModeloAgente;
  nome: string;
  funcao: string;
  habilidades: string[];
  contexto_liberado: string[];
  nunca_entra: string[];
  /** Frase de estado dos agentes que ainda não agem (em breve, ativação assistida). */
  texto_estado: string | null;
  /** Onde se configura (endereço de Ajustes), ou `null`. */
  configurar: string | null;
  acoes: AcaoAgente[];
  limite: LimiteAgente | null;
  /** O estado fixo; `null` = vem da conta (o Negociador, de `config_negociador.ligado`; o Atendente, de `agentes_conta.ligado`). */
  estado_fixo: EstadoAgente | null;
}

/** Limite diário do Negociador: respostas que chamaram a IA, por conta, por dia em America/Sao_Paulo. */
export const LIMITE_NEGOCIADOR: LimiteAgente = { padrao: 300, min: 1, max: 1000 };

/**
 * Limite diário do Atendente do site (#294): respostas por conta por dia em America/Sao_Paulo. O padrão de
 * 50 e o teto de 300 são suposição da spec (#295 pede ao dono que confirme).
 */
export const LIMITE_ATENDENTE: LimiteAgente = { padrao: 50, min: 1, max: 300 };

export const CATALOGO_AGENTES: Record<ModeloAgente, ModeloCatalogo> = {
  negociador: {
    modelo: 'negociador',
    nome: 'Negociador',
    funcao: 'Conduz a negociação de preço pelo portal do cliente, dentro do mandato que você define.',
    habilidades: ['Sugere contraproposta', 'Responde objeções', 'Passa a negociação a você quando chega num limite'],
    contexto_liberado: ['O mandato da negociação', 'As propostas daquela negociação', 'A ficha do imóvel', 'Suas respostas para objeções'],
    nunca_entra: ['Seu mínimo, seu alvo e a BATNA aparecendo para o cliente, na Página, no Portal, em evento ou exportação', 'Dados de outros clientes', 'Qualquer coisa de outra conta'],
    texto_estado: null,
    configurar: 'ajustes?aba=negociador',
    acoes: [
      { acao: 'enviar_contraproposta', rotulo: 'Enviar contraproposta dentro do mandato', editavel: true, padrao: 'pergunta_antes' },
      { acao: 'aceitar_acordo', rotulo: 'Aceitar o acordo final', editavel: false, fixo: 'Sempre você' },
      { acao: 'abaixo_do_recuo', rotulo: 'Enviar abaixo do seu recuo', editavel: false, fixo: 'Nunca' },
    ],
    limite: LIMITE_NEGOCIADOR,
    estado_fixo: null,
  },
  meu_agente: {
    modelo: 'meu_agente',
    nome: 'Meu agente',
    funcao: 'O seu Claude ou ChatGPT consulta e atualiza o app por você.',
    habilidades: [],
    contexto_liberado: ['Clientes, negócios e atividades', 'Imóveis e empreendimentos', 'Funil, busca e números do Início', 'Peças do Estúdio, sua Página, envios e conversas'],
    nunca_entra: ['Mandato, recuo, alvo e BATNA das negociações', 'Conta a que você não tem acesso'],
    texto_estado: 'Quem controla o seu agente é o acesso que a equipe da plataforma emite: só leitura, a menos que você peça outro.',
    configurar: 'ajustes?aba=agentes&agente=meu_agente',
    acoes: [],
    limite: null,
    estado_fixo: 'ativacao_assistida',
  },
  atendente_site: {
    modelo: 'atendente_site',
    nome: 'Atendente do site',
    funcao: 'Responde visitantes da sua Página com o que você publicou e passa o contato para você.',
    habilidades: ['Responde dúvidas sobre os imóveis publicados', 'Sugere imóveis da sua Página', 'Oferece o seu contato quando o visitante se interessa'],
    contexto_liberado: ['Imóveis publicados na Página', 'Textos da Página (Apresentação e Sobre mim)', 'Bairros que você atende', 'Suas perguntas e respostas'],
    nunca_entra: [
      'Endereço exato dos imóveis',
      'Dados de proprietários',
      'Comissão',
      'Propostas, negociações e o seu mandato',
      'Outros clientes e conversas',
      'Notas internas',
      'Imóveis não publicados',
    ],
    texto_estado: null,
    configurar: null,
    acoes: [
      { acao: 'responder_visitantes', rotulo: 'Responder visitantes', editavel: false, fixo: 'Faz sozinho' },
      { acao: 'criar_cliente', rotulo: 'Criar cliente', editavel: false, fixo: 'Só quando o visitante deixa o contato' },
      { acao: 'combinar', rotulo: 'Combinar preço, visita ou reserva', editavel: false, fixo: 'Nunca (passa para você)' },
    ],
    limite: LIMITE_ATENDENTE,
    estado_fixo: null,
  },
  mensageiro: {
    modelo: 'mensageiro',
    nome: 'Mensageiro',
    funcao: 'Atende pelo seu WhatsApp.',
    habilidades: [],
    contexto_liberado: [],
    nunca_entra: [],
    texto_estado: 'Chega com a conexão do WhatsApp.',
    configurar: 'ajustes?aba=mensageiro',
    acoes: [],
    limite: null,
    estado_fixo: 'em_breve',
  },
};

/** Ações que o `PATCH /agentes/:modelo` aceita mudar: as editáveis do modelo. */
export const acoesEditaveis = (modelo: ModeloAgente) => CATALOGO_AGENTES[modelo].acoes.filter((a) => a.editavel).map((a) => a.acao);

/** O valor gravado de uma ação editável, ou o padrão do catálogo. */
export function valorDaAcao(modelo: ModeloAgente, acao: string, gravadas: Record<string, unknown> | null | undefined): ValorPermissao | null {
  const def = CATALOGO_AGENTES[modelo].acoes.find((a) => a.acao === acao);
  if (!def?.editavel) return null;
  const v = gravadas?.[acao];
  return (VALORES_PERMISSAO as readonly unknown[]).includes(v) ? (v as ValorPermissao) : (def.padrao ?? 'pergunta_antes');
}

/** O limite gravado (`null` = padrão do catálogo). */
export const limiteDoDia = (modelo: ModeloAgente, gravado: unknown): number | null => {
  const def = CATALOGO_AGENTES[modelo].limite;
  if (!def) return null;
  return Number.isInteger(gravado) && (gravado as number) >= def.min && (gravado as number) <= def.max ? (gravado as number) : def.padrao;
};

/** Mensagem da recusa por limite diário (409 `LIMITE_DIARIO_AGENTE`). */
export const mensagemLimiteDiario = (n: number) =>
  `O Negociador chegou ao limite de ${n.toLocaleString('pt-BR')} respostas hoje. Aumente o limite em Ajustes › Agentes ou siga você.`;

/** O que fica gravado em `negociador_execucoes.bloqueado_por` quando o limite do dia barra a IA. */
export const BLOQUEIO_LIMITE_DIARIO = 'limite_diario';

/** O motivo de "Precisa de você" quando a passagem foi pelo limite diário. */
export const MOTIVO_LIMITE_DIARIO = 'O Negociador passou a você: chegou ao limite diário de respostas';

/** A ausência de custo em reais é frase, nunca zero inventado (pedido ao shell 27). */
export const DICA_CUSTO = 'A plataforma ainda não informa ao app o custo em reais (pedido ao shell 27; ver #300).';

/** Nomes das regras de validação (10.9.7) para o histórico: "Bloqueado pela validação: {regra}". */
const REGRA_VALIDACAO: Record<string, string> = {
  ABAIXO_DO_RECUO: 'piso do mandato',
  PASSO_ACIMA_DO_LIMITE: 'passo máximo',
  RODADAS_ESGOTADAS: 'rodadas',
  CONCESSAO_FORA_DO_MANDATO: 'concessões',
  SIGILO_VIOLADO: 'sigilo',
  MANDATO_AUSENTE: 'sem mandato',
  MANDATO_VENCIDO: 'mandato vencido',
  AUTORIZACAO_PROPRIETARIO_AUSENTE: 'autorização do proprietário',
  CANAL_INDISPONIVEL: 'canal',
};

/**
 * A frase pronta de uma linha do histórico do Negociador. Só a decisão e o motivo do bloqueio: nenhum
 * valor em reais, nenhum texto da IA e nenhum campo do mandato.
 */
export function rotuloDaExecucao(e: { decisao?: unknown; bloqueado_por?: unknown }): string {
  const bloqueios = typeof e.bloqueado_por === 'string' && e.bloqueado_por ? e.bloqueado_por.split(',') : [];
  if (bloqueios.includes(BLOQUEIO_LIMITE_DIARIO)) return 'Passou a você: limite diário';
  if (bloqueios.length) return `Bloqueado pela validação: ${bloqueios.map((b) => REGRA_VALIDACAO[b] ?? b.toLowerCase().replace(/_/g, ' ')).join(', ')}`;
  switch (e.decisao) {
    case 'passagem':
      return 'Passou a você: limite do mandato';
    case 'automatica':
      return 'Enviou contraproposta sozinho';
    case 'aprovada':
      return 'Sugestão aprovada por você';
    case 'editada':
      return 'Sugestão editada e enviada por você';
    case 'descartada':
      return 'Sugestão descartada por você';
    default:
      return 'Sugeriu contraproposta';
  }
}

/** Resumo de um agente que o menu de Ajustes precisa (o estado). */
export interface ResumoAgente {
  modelo: string;
  estado: EstadoAgente;
}

/** A linha de estado de "Agentes" no menu de Ajustes ("1 ligado · 2 em breve"). Sem a leitura, o que a seção tem. */
export function linhaDosAgentes(agentes: ResumoAgente[] | null | undefined): string {
  if (!agentes?.length) return 'quem trabalha com você';
  const ligados = agentes.filter((a) => a.estado === 'ligado').length;
  const breve = agentes.filter((a) => a.estado === 'em_breve').length;
  const partes = [`${ligados} ${ligados === 1 ? 'ligado' : 'ligados'}`];
  if (breve) partes.push(`${breve} em breve`);
  return partes.join(' · ');
}

/** Itens por página do histórico (`GET /agentes/:modelo/historico`). */
export const HISTORICO_POR_PAGINA = 20;

/**
 * O instante em que começa o dia (`AAAA-MM-DD`, ou o de `agora`) no fuso dado, em ISO. O limite diário e o
 * uso do mês contam em America/Sao_Paulo (#296), como as rotinas do app.
 */
export function inicioDoDiaNoFuso(fuso: string, dia?: string, agora = new Date()): string {
  const d = dia ?? agora.toLocaleDateString('sv-SE', { timeZone: fuso });
  const meioDia = new Date(`${d}T12:00:00Z`);
  const local = new Date(meioDia.toLocaleString('en-US', { timeZone: fuso }));
  const utc = new Date(meioDia.toLocaleString('en-US', { timeZone: 'UTC' }));
  return new Date(new Date(`${d}T00:00:00Z`).getTime() - (local.getTime() - utc.getTime())).toISOString();
}

export const FUSO_AGENTES = 'America/Sao_Paulo';

// Meu agente › Conectar seu agente (#298, M8; P19-Conectar-agente). Textos fixos da tela: o que o agente
// conectado por MCP pode e não pode, coerentes com as ferramentas do endereço (o teste confere). Cada item de
// "Pode" nomeia as ferramentas que o sustentam. Nenhum token passa por aqui: o app não guarda, não mostra e
// não pede token.

/** Caminho do servidor MCP do app: o endereço completo é `origin + isto`, montado no navegador. */
export const CAMINHO_MCP = '/mcp/apps/portal_corretor';

/**
 * Ferramentas que a plataforma põe na raiz de `CAMINHO_MCP` sem o app declarar nada
 * (node_modules/@urbiverso/sdk/docs/mcp.md § Documentação da app): ler a ajuda do próprio app. As de dados
 * (`dados_*`, banco-de-dados.md § acesso_externo) não existem aqui: toda tabela do `schema.json` é
 * `acesso_externo: "restrito"`. As `config_*` moram em `/config`, fora deste endereço. O resto são as rotas
 * do manifesto com `descricao`.
 */
export const FERRAMENTAS_DA_PLATAFORMA = ['docs_listar', 'docs_ler'] as const;

/**
 * A pergunta de teste do passo 4. Ela se apoia em `contatos_listar`, que filtra por `temperatura` e por
 * `parado_dias` (backend/crm.ts:131-134); não existe filtro "esfriou desde", o agente cruza os dois.
 */
export const PERGUNTA_DE_TESTE = 'Quem esfriou esta semana?';

/**
 * O que é (primeiro cartão da tela e abertura do doc). A tela promete só o que o código garante (#298):
 * - o mandato (recuo, alvo, BATNA) mora em `mandatos_negociacao`, que nenhuma ferramenta devolve; nenhuma é
 *   rota de negociação, e a busca e o Hoje passam por `semSigilo` (comum/negociacao.ts);
 * - o token herda a conta do usuário (tokens-api.md § herança) e o app escopa pela conta ativa
 *   (backend/escopo.ts); com várias contas, pedido sem `conta` (`X-Conta`) é recusado;
 * - token somente leitura recebe `403 AUTH_TOKEN_SOMENTE_LEITURA` em todo POST, PUT, PATCH e DELETE (tokens-api.md);
 * - a ferramenta é uma requisição a uma rota do próprio app, com o token de quem chamou (mcp.md); a frase garante o meio,
 *   não compara o efeito com o de uma ação de tela (há ações da lista que nenhuma tela chama).
 */
export const FRASE_O_QUE_E =
  'Conecte o seu Claude ou ChatGPT ao Portal do Corretor. Ele consulta seus clientes, imóveis e agenda conversando com você, como se fosse você. Com acesso de escrita, ele também grava, mas só o que está nas listas do que ele pode; cada uma dessas ações é uma requisição a uma rota do próprio app, com o seu acesso. Com o acesso só de leitura, não grava nada. Ele nunca vê o mandato das negociações e alcança só as contas a que você mesmo tem acesso.';

/** Aviso a quem atende várias contas (tela, cartão "Se algo der errado", e doc): o token age em todas elas. */
export const FRASE_VARIAS_CONTAS =
  'Atende mais de uma conta: o token age como você em todas as contas a que você tem acesso, e o agente alcança todas elas. Em cada pedido ele tem de dizer qual conta usar (sem isso o app recusa); confira se é a conta certa.';

export interface ItemDoAgente {
  texto: string;
  /** Ferramentas que sustentam o item: do manifesto ou `FERRAMENTAS_DA_PLATAFORMA`. */
  ferramentas: string[];
}

// Toda ferramenta do endereço está em algum item abaixo: GET e as da plataforma em PODE_LEITURA, o resto em
// PODE_ESCRITA (o teste confere a cobertura total contra o manifesto). Os itens só nomeiam a área: o que
// vale para todas é o meio (mcp.md: a ferramenta é uma requisição à rota com o token de quem chamou); o que não está aqui o agente não faz. Não compare efeito com ação de tela nem descreva efeito por ferramenta aqui.
export const PODE_LEITURA: ItemDoAgente[] = [
  {
    texto: 'Procurar e abrir clientes, imóveis e empreendimentos',
    ferramentas: ['contatos_listar', 'contato_ler', 'imoveis_listar', 'imovel_ler', 'empreendimentos_listar', 'empreendimento_ler'],
  },
  { texto: 'Buscar no app', ferramentas: ['busca_ler'] },
  { texto: 'Ver o funil, o Início e os números', ferramentas: ['funil_quadro_ler', 'inicio_ler', 'numeros_ler'] },
  { texto: 'Ver as atividades e a agenda', ferramentas: ['atividade_listar'] },
  { texto: 'Ver as peças do Estúdio, a sua Página e os envios', ferramentas: ['estudio_pecas_listar', 'estudio_peca_ler', 'pagina_ler', 'envios_listar'] },
  { texto: 'Ver as conversas', ferramentas: ['conversas_listar', 'conversa_ler'] },
  { texto: 'Ver as regras de automação da conta', ferramentas: ['automacoes_ler'] },
  { texto: 'Ler a ajuda do app', ferramentas: [...FERRAMENTAS_DA_PLATAFORMA] },
];

export const PODE_ESCRITA: ItemDoAgente[] = [
  { texto: 'Cadastrar e editar clientes', ferramentas: ['contato_criar', 'contato_editar'] },
  { texto: 'Cadastrar e editar negócios', ferramentas: ['negocio_criar', 'negocio_editar'] },
  { texto: 'Agendar e editar atividades e registrar o retorno de visita', ferramentas: ['atividade_criar', 'atividade_editar', 'visita_retorno_registrar'] },
  { texto: 'Cadastrar e editar imóveis e empreendimentos', ferramentas: ['imovel_criar', 'imovel_editar', 'empreendimento_criar', 'empreendimento_editar'] },
  {
    texto: 'Registrar abordagem feita e nota na linha do tempo do cliente, ou pular a abordagem de hoje',
    ferramentas: ['abordagem_feita_registrar', 'contato_nota_criar', 'abordagem_adiar'],
  },
  {
    texto: 'Remover clientes, negócios, atividades, imóveis e empreendimentos',
    ferramentas: ['contato_remover', 'negocio_remover', 'atividade_remover', 'imovel_remover', 'empreendimento_remover'],
  },
];

export const NUNCA_PODE: string[] = [
  'Ver o mandato das negociações: o ponto de recuo, o alvo e a BATNA do vendedor',
  'Entrar numa conta a que você não tem acesso',
  'Gravar qualquer coisa com o acesso só de leitura',
];

export type AcessoPedido = 'leitura' | 'escrita';
export const ROTULO_ACESSO: Record<AcessoPedido, string> = { leitura: 'Só leitura (recomendado)', escrita: 'Leitura e escrita' };

/** O pedido de ativação que o corretor copia e manda à equipe da plataforma. Campo vazio fica entre chaves. */
export function textoDoPedido(d: { nome?: string | null; email?: string | null; conta?: string | null }, acesso: AcessoPedido): string {
  const v = (x: string | null | undefined, vazio: string) => (x && x.trim() ? x.trim() : `{${vazio}}`);
  const modo = acesso === 'escrita' ? 'leitura e escrita' : 'só leitura';
  return `Olá! Quero conectar meu agente de IA ao Portal do Corretor. Nome: ${v(d.nome, 'seu nome')}. E-mail: ${v(d.email, 'seu e-mail')}. Conta: ${v(d.conta, 'sua conta')}. Acesso: ${modo}.`;
}

/** Há campo do pedido ainda por preencher? */
export const pedidoIncompleto = (texto: string) => /\{[^}]+\}/.test(texto);

export const FRASE_PEDIDO_INCOMPLETO = 'Preencha seus dados antes de enviar';

// ---------- Delegação por verbo (B10, #370; `specs/fluxo_de_negocio.md` §§ 5.1, 5.2, 5.3, 8.3 e 10) ----------
//
// Quem aprova é o corretor (decisão 7 do dono). Em Ajustes › Agentes ele delega ao agente, verbo por verbo,
// o que o agente pode fazer sem perguntar. Três grupos (§ 5.1):
// - delegáveis: liga e desliga, gravados em `agentes_conta.permissoes` com chave = `tipo_acao`;
// - automáticos: o app faz sem escolha (não vêm na lista, não há o que ligar);
// - nunca delegáveis: cadeado com o motivo; a rota recusa delegá-los (422).
// Ao instalar nada está delegado (F12, por recomendação): o corretor liga.


/** Os modelos que `GET /agentes` lista: os quatro de sempre e o Porteiro no fim (só classifica; sem linha em `agentes_conta`). */
export const MODELOS_LISTADOS = [...MODELOS_AGENTE, 'porteiro'] as const;
export type ModeloListado = (typeof MODELOS_LISTADOS)[number];

/** O cartão do Porteiro (§ 10): só classifica, não age; sem liga e desliga e sem delegação. */
export const CARTAO_PORTEIRO = {
  modelo: 'porteiro' as const,
  nome: 'Porteiro',
  funcao: 'Lê tudo que chega e diz o que fazer com cada coisa. Não responde ninguém.',
  texto_estado: 'Chega com a conexão dos agentes. Até lá, as entradas são classificadas pela regra do app.',
};

/** Verbos que o corretor pode delegar (§ 5.1). `negociar` só vale com mandato vigente e autorização do proprietário. */
export const VERBOS_DELEGAVEIS = ['responder', 'qualificar', 'cadastrar', 'atualizar', 'agendar', 'enviar', 'reativar', 'negociar'] as const;
export type VerboDelegavel = (typeof VERBOS_DELEGAVEIS)[number];

/** Verbos que o app faz sem escolha (§ 5.1, "Automático"): não entram na lista de delegação. */
export const VERBOS_SEM_ESCOLHA: readonly TipoAcao[] = ['lembrar', 'avisar', 'registrar', 'pesquisar', 'avaliar', 'resumir', 'ignorar'];

/** O que nunca é delegável (§ 0 e § 5.1): fica com o corretor, com cadeado. `publicar` = aprovar a peça do Estúdio. */
export const NUNCA_DELEGAVEIS = ['preco', 'desconto', 'proposta', 'reserva', 'comissao', 'aceite_final', 'abaixo_do_recuo', 'publicar'] as const;
export type NuncaDelegavel = (typeof NUNCA_DELEGAVEIS)[number];

export interface ItemDelegacao {
  verbo: VerboDelegavel | NuncaDelegavel;
  rotulo: string;
  delegavel: boolean;
  /** Nota de como o verbo continua se comportando mesmo delegado. */
  observacao?: string;
  /** Condição sem a qual a delegação não vale. */
  condicao?: string;
  /** Motivo do cadeado (só nos nunca delegáveis). */
  cadeado?: string;
}

/** O motivo, em frase, de cada cadeado (a tela mostra; a rota devolve no 422). */
export const MOTIVO_CADEADO: Record<NuncaDelegavel, string> = {
  preco: 'Preço é sempre seu. O Negociador só fala de preço dentro do mandato que você deu.',
  desconto: 'Desconto é sempre seu.',
  proposta: 'Fazer ou aceitar proposta é sempre seu.',
  reserva: 'Reservar o imóvel é sempre seu.',
  comissao: 'Comissão é sempre sua.',
  aceite_final: 'O aceite final é sempre seu.',
  abaixo_do_recuo: 'Nunca abaixo do seu recuo: nem o agente, nem por delegação.',
  publicar: 'Aprovar a peça é sempre seu.',
};

const cadeado = (verbo: NuncaDelegavel, rotulo: string): ItemDelegacao => ({ verbo, rotulo, delegavel: false, cadeado: MOTIVO_CADEADO[verbo] });

/** A lista de delegação de cada modelo, na ordem da tela. Porteiro, Meu agente e Atendente: vazia. */
export const DELEGACOES_POR_MODELO: Record<ModeloListado, ItemDelegacao[]> = {
  porteiro: [],
  meu_agente: [],
  atendente_site: [],
  mensageiro: [
    { verbo: 'responder', rotulo: 'Responder clientes', delegavel: true, observacao: 'Só com o que você liberou; nunca promete preço, desconto ou visita confirmada.' },
    { verbo: 'qualificar', rotulo: 'Fazer perguntas de perfil', delegavel: true, observacao: 'Uma pergunta por vez; nunca pergunta renda ou documento.' },
    { verbo: 'cadastrar', rotulo: 'Cadastrar imóvel em rascunho', delegavel: true, observacao: 'O imóvel nasce em rascunho. O cliente que chega pelo formulário o app cadastra sempre.' },
    { verbo: 'atualizar', rotulo: 'Atualizar o cadastro', delegavel: true, observacao: 'Só próximo passo, perfil de busca e etiquetas; nunca preço, comissão ou etapa.' },
    { verbo: 'agendar', rotulo: 'Marcar visita', delegavel: true, observacao: 'A visita continua nascendo "a confirmar".' },
    { verbo: 'enviar', rotulo: 'Mandar imóvel, seleção ou link do Portal', delegavel: true, observacao: 'Só imóvel publicado.' },
    { verbo: 'reativar', rotulo: 'Retomar cliente frio', delegavel: true, observacao: 'Nunca insiste depois de uma recusa.' },
    cadeado('preco', 'Combinar preço'),
    cadeado('desconto', 'Dar desconto'),
    cadeado('reserva', 'Reservar o imóvel'),
    cadeado('comissao', 'Combinar comissão'),
    cadeado('publicar', 'Aprovar peça do Estúdio'),
  ],
  negociador: [
    {
      verbo: 'negociar',
      rotulo: 'Responder contraproposta',
      delegavel: true,
      condicao: 'Só com mandato vigente e autorização do proprietário; toda contraproposta passa pelas travas do mandato.',
    },
    cadeado('proposta', 'Fazer ou aceitar proposta'),
    cadeado('aceite_final', 'Aceitar o acordo'),
    cadeado('abaixo_do_recuo', 'Enviar abaixo do seu recuo'),
  ],
};

/** O agente tem algo que o corretor liga e desliga? O Porteiro e o Meu agente não. */
export const PODE_LIGAR: Record<ModeloListado, boolean> = {
  porteiro: false,
  meu_agente: false,
  atendente_site: true,
  mensageiro: true,
  negociador: true,
};

/**
 * `negociar` usa a chave que já existia (`enviar_contraproposta`, #296): delegado = "Faz sozinho". Uma só
 * fonte; ligar ou desligar por qualquer das duas grava as duas.
 */
export const CHAVE_LEGADA_NEGOCIAR = 'enviar_contraproposta';

/** O valor gravado de uma delegação: `{ delegado, por_id, em }` (quem ligou ou desligou e quando). */
export interface DelegacaoGravada {
  delegado: boolean;
  por_id: number | null;
  em: string | null;
}

/**
 * A delegação gravada de um verbo de um modelo. Sem linha, sem chave ou valor estranho: não delegado (F12).
 * `negociar` lê a chave legada: só "faz_sozinho" é delegado.
 */
export function delegacaoGravada(modelo: ModeloListado, verbo: string, permissoes: Record<string, unknown> | null | undefined): DelegacaoGravada {
  const item = DELEGACOES_POR_MODELO[modelo].find((d) => d.verbo === verbo);
  const nada: DelegacaoGravada = { delegado: false, por_id: null, em: null };
  if (!item?.delegavel || !permissoes || typeof permissoes !== 'object') return nada;
  const v = permissoes[verbo] as Partial<DelegacaoGravada> | null | undefined;
  const marca = v && typeof v === 'object' ? { por_id: Number.isInteger(v.por_id) ? (v.por_id as number) : null, em: typeof v.em === 'string' ? v.em : null } : { por_id: null, em: null };
  if (verbo === 'negociar') return { delegado: permissoes[CHAVE_LEGADA_NEGOCIAR] === 'faz_sozinho', ...marca };
  return { delegado: !!v && typeof v === 'object' && v.delegado === true, ...marca };
}

/** A lista de delegação de um modelo como `GET /agentes` a devolve. */
export function delegacoesDoModelo(modelo: ModeloListado, permissoes: Record<string, unknown> | null | undefined) {
  return DELEGACOES_POR_MODELO[modelo].map((d) => (d.delegavel ? { ...d, delegado: delegacaoGravada(modelo, d.verbo, permissoes).delegado } : { ...d }));
}

/**
 * Confere o corpo `delegacoes` do `PATCH`: objeto `{ verbo: true | false }` com verbos da lista do modelo.
 * Devolve os erros em frase, os pares aceitos e, se pediu verbo com cadeado, o motivo do primeiro (a rota
 * responde 422 `NAO_DELEGAVEL` com ele). Verbo com cadeado é recusado em qualquer agente, mesmo fora da lista dele.
 */
export function conferirDelegacoes(modelo: ModeloListado, corpo: unknown): { erros: string[]; pares: [VerboDelegavel, boolean][]; cadeado: string | null } {
  const erros: string[] = [];
  const pares: [VerboDelegavel, boolean][] = [];
  let cadeado: string | null = null;
  if (!corpo || typeof corpo !== 'object' || Array.isArray(corpo)) return { erros: ['delegacoes: envie um objeto { verbo: verdadeiro ou falso }.'], pares, cadeado };
  const lista = DELEGACOES_POR_MODELO[modelo];
  for (const [verbo, valor] of Object.entries(corpo as Record<string, unknown>)) {
    const item = lista.find((d) => d.verbo === verbo);
    if ((NUNCA_DELEGAVEIS as readonly string[]).includes(verbo)) {
      cadeado ??= MOTIVO_CADEADO[verbo as NuncaDelegavel];
      erros.push(`delegacoes.${verbo}: ${MOTIVO_CADEADO[verbo as NuncaDelegavel]}`);
    }
    else if ((VERBOS_SEM_ESCOLHA as readonly string[]).includes(verbo)) erros.push(`delegacoes.${verbo}: o app já faz isso sozinho; não há o que ligar.`);
    else if (!item) erros.push(`delegacoes.${verbo}: este agente não tem essa ação.`);
    else if (typeof valor !== 'boolean') erros.push(`delegacoes.${verbo}: use verdadeiro ou falso.`);
    else pares.push([verbo as VerboDelegavel, valor]);
  }
  if (!erros.length && !pares.length) erros.push('delegacoes: diga ao menos uma ação.');
  return { erros, pares, cadeado };
}

/** As permissões novas depois de aplicar os pares (com quem mudou e quando); `negociar` grava também a chave legada. */
export function aplicarDelegacoes(atuais: Record<string, unknown> | null | undefined, pares: [VerboDelegavel, boolean][], por_id: number | null, em: string): Record<string, unknown> {
  const novas: Record<string, unknown> = { ...(atuais ?? {}) };
  for (const [verbo, delegado] of pares) {
    novas[verbo] = { delegado, por_id, em };
    if (verbo === 'negociar') novas[CHAVE_LEGADA_NEGOCIAR] = delegado ? 'faz_sozinho' : 'pergunta_antes';
  }
  return novas;
}

/** Quem age por qual verbo delegável: a delegação mora na linha desse agente. */
export const AGENTE_DO_VERBO: Record<VerboDelegavel, 'mensageiro' | 'negociador'> = {
  responder: 'mensageiro', qualificar: 'mensageiro', cadastrar: 'mensageiro', atualizar: 'mensageiro', agendar: 'mensageiro',
  enviar: 'mensageiro', reativar: 'mensageiro', negociar: 'negociador',
};

/**
 * O estado da negociação que `negociar` precisa para valer, lido pelo backend do banco (negociação, mandato
 * vigente e propostas da conta, nunca do que o agente diz) e com o movimento passado pelas MESMAS validações
 * do motor do Negociador (`validarMovimento`, as 7 garantias de 10.9.7, e `exigePassagem`, 10.9.5). Só
 * booleanos e nomes de garantia: nenhum valor do mandato sai daqui.
 */
export interface CondicaoNegociar {
  /** A negociação está aberta e quem conduz é a IA (um atendente por vez, § 5.2). */
  conduzida_pela_ia: boolean;
  mandato_vigente: boolean;
  /** `mandatos_negociacao.autonomia` = "faz_sozinho": a autonomia que o corretor deu naquele mandato. */
  autonomia_faz_sozinho: boolean;
  autorizacao_proprietario: boolean;
  /** O agente mandou um movimento no formato do motor (`RespostaNegociador`). Sem ele, nada sai sozinho. */
  movimento: boolean;
  /** O movimento é o acordo (`resumir_acordo`): o aceite final nunca sai sozinho. */
  aceite?: boolean;
  /** O movimento passa ao corretor (`passar_ao_corretor`, fora da lista ou um gatilho de 10.9.5). */
  passa_ao_corretor?: boolean;
  /** O valor fica abaixo do recuo: nunca sai, nem com o corretor (as travas 10.9.7 recusam). */
  abaixo_do_recuo?: boolean;
  /** As 7 garantias de 10.9.7 passaram (`validarMovimento(...).ok`). Só `true` explícito libera. */
  garantias_ok: boolean;
  /** As garantias que barraram, pelo nome (piso, passo, rodadas...): só para o motivo, sem valor. */
  garantias_barradas?: readonly Garantia[];
  /**
   * Os gatilhos de passagem de 10.9.5 foram avaliados com a mensagem do cliente DAQUELA entrada, fornecida
   * pelo backend que chama (nunca pelo agente). Sem ela não há como conferir "quero falar com uma pessoa"
   * ou "fechado": nada sai sozinho. Só `true` explícito libera.
   */
  mensagem_cliente_conferida: boolean;
  /**
   * O movimento é contraproposta com valor (`movimento` = "contraproposta" e `valor_c`). É o único que sai
   * sozinho, como no motor (`enviaSozinho`): o resto (responder objeção, pedir informação) leva texto livre
   * da IA e passa pelo corretor. Só `true` explícito libera.
   */
  contraproposta_com_valor: boolean;
}

export interface EntradaDecisao {
  verbo: TipoAcao;
  /** O agente que quer agir. A delegação vale só para os verbos dele. */
  agente: 'mensageiro' | 'negociador';
  /** A delegação desse verbo para esse agente, lida da conta na hora (desligar vale na ação seguinte). */
  delegado: boolean;
  sensibilidade: readonly Sensibilidade[];
  /** A certeza que o Porteiro declarou; `null` (sem Porteiro) conta como média. */
  certeza: Certeza | null;
  negociacao?: CondicaoNegociar | null;
  /** `remetente.papel` do envelope (§ 5.2 regra 2). Papel fora da lista conta como visitante. */
  papel?: string | null;
  /** O remetente deixou o contato (`remetente.contato_id`): o visitante só pode ser cadastrado assim. */
  contato_deixado?: boolean;
  /**
   * O cliente do envelope tem negociação da conta em andamento (não encerrada), achada pela negociação
   * (`refs.negociacao_id`), pelo negócio (`refs.negocio_id`) ou pelo contato (`refs.contato_id`,
   * `remetente.contato_id`): o Negociador ou o corretor conduz a conversa, e o Mensageiro não fala nela
   * sozinho (§ 5.2 regra 3; vale para `VERBOS_BARRADOS_NA_NEGOCIACAO`).
   */
  negociacao_em_andamento?: boolean;
  /**
   * `refs.negociacao_id` aponta para negociação da conta já encerrada e o cliente não tem outra ativa
   * (procurada pelos refs e pelo contato e pelo negócio daquela negociação): a entrada cita um assunto que
   * acabou, e nenhuma ação executa sozinha (§ 5.2 regra 3).
   */
  negociacao_encerrada_sem_ativa?: boolean;
}

export type DecisaoExecucao = { executar: true } | { executar: false; motivo: string };

/** Verbos que falam com o cliente: certeza média nunca os executa sozinha (§ 5.3). */
export const VERBOS_QUE_FALAM_COM_O_CLIENTE: readonly TipoAcao[] = ['responder', 'enviar', 'reativar'];

/**
 * Verbos do Mensageiro que falam com o cliente ou o comprometem (§ 5.1): com negociação em andamento quem
 * fala com ele é o Negociador ou o corretor (§ 5.2 regra 3). `qualificar` pergunta ao cliente e `agendar`
 * propõe visita; `cadastrar` e `atualizar` ficam no CRM e os automáticos seguem.
 */
export const VERBOS_BARRADOS_NA_NEGOCIACAO: readonly TipoAcao[] = ['responder', 'qualificar', 'agendar', 'enviar', 'reativar'];

const SENSIBILIDADE_SEMPRE_ESCALA: readonly Sensibilidade[] = ['juridico', 'documental', 'agressividade'];
const SENSIBILIDADE_SO_NEGOCIAR: readonly Sensibilidade[] = ['preco', 'desconto', 'comissao'];

/** Verbos que o agente faz sozinho com remetente visitante (§ 5.2 regra 2), além dos automáticos. */
export const VERBOS_DO_VISITANTE: readonly TipoAcao[] = ['pesquisar', 'cadastrar'];

/** Nome curto de cada garantia de 10.9.7 no motivo do cartão (sem valor nenhum do mandato). */
const NOME_GARANTIA: Record<Garantia, string> = {
  piso: 'piso', passo: 'passo máximo', rodadas: 'rodadas', concessoes: 'concessões', sigilo: 'sigilo', validade: 'validade', canal: 'canal',
};

const papelDeVisitante = (papel: string | null | undefined) =>
  !papel || papel === 'visitante' || !(PAPEIS_REMETENTE as readonly string[]).includes(papel);

/**
 * Executa sozinho ou vai a "Para você" (§§ 5.1, 5.2 e 5.3). Pura: quem chama lê a delegação, a negociação
 * e o mandato da conta. A ordem das regras é a ordem dos motivos: o primeiro que barra é o que o cartão
 * mostra. `negociar` só executa com `negociacao.garantias_ok` (as 7 garantias de 10.9.7, conferidas pelo
 * backend com `validarMovimento`, as mesmas do motor do Negociador).
 */
export function decidirExecucao(e: EntradaDecisao): DecisaoExecucao {
  const para = (motivo: string): DecisaoExecucao => ({ executar: false, motivo });
  const sens = e.sensibilidade ?? [];
  if (e.verbo === 'publicar') return para(MOTIVO_CADEADO.publicar);
  if (e.verbo === 'escalar') return para('O agente passou a decisão para você.');
  if (sens.some((s) => SENSIBILIDADE_SEMPRE_ESCALA.includes(s))) {
    return para(sens.includes('agressividade') ? 'Mensagem em tom agressivo: sempre com você.' : 'Assunto jurídico ou de documento: sempre com você.');
  }
  if (e.verbo !== 'negociar' && sens.some((s) => SENSIBILIDADE_SO_NEGOCIAR.includes(s))) return para('Fala de preço: quem decide é você.');
  if (e.certeza === 'baixa') return para('O Porteiro não teve certeza do que era: quem decide é você.');
  // Um atendente por vez (§ 5.2 regra 3): na negociação em andamento quem conduz é o Negociador ou você.
  if (e.agente === 'mensageiro' && e.negociacao_em_andamento && VERBOS_BARRADOS_NA_NEGOCIACAO.includes(e.verbo)) {
    return para('Há uma negociação em andamento com este cliente: quem conduz é o Negociador ou você, não o Mensageiro.');
  }
  // A entrada cita negociação encerrada e o cliente não tem outra ativa: nada executa sozinho (§ 5.2 regra 3).
  if (e.negociacao_encerrada_sem_ativa) {
    return para('A negociação citada já foi encerrada e este cliente não tem outra em andamento: quem decide é você.');
  }
  // Papel manda (§ 5.2 regra 2): ao visitante quem responde é o Atendente do site; o agente só pesquisa e
  // cadastra quem deixou o contato. O automático (registrar, avisar o corretor) segue.
  if (papelDeVisitante(e.papel) && !VERBOS_SEM_ESCOLHA.includes(e.verbo)) {
    if (!VERBOS_DO_VISITANTE.includes(e.verbo) || (e.verbo === 'cadastrar' && !e.contato_deixado)) {
      return para('Quem escreveu é visitante: a ele quem responde é o Atendente do site, e o agente não age sozinho.');
    }
  }
  if (VERBOS_SEM_ESCOLHA.includes(e.verbo)) return { executar: true };
  const delegavel = (VERBOS_DELEGAVEIS as readonly string[]).includes(e.verbo);
  if (!delegavel || AGENTE_DO_VERBO[e.verbo as VerboDelegavel] !== e.agente) return para('Esta ação não é deste agente: quem decide é você.');
  if (!e.delegado) return para('Você não delegou esta ação ao agente: ela fica com você.');
  if ((e.certeza ?? 'media') === 'media' && VERBOS_QUE_FALAM_COM_O_CLIENTE.includes(e.verbo)) {
    return para('O Porteiro teve certeza média: nada sai para o cliente sem você.');
  }
  if (e.verbo === 'negociar') {
    const n = e.negociacao;
    if (n?.abaixo_do_recuo) return para(MOTIVO_CADEADO.abaixo_do_recuo);
    if (n?.aceite) return para(MOTIVO_CADEADO.aceite_final);
    if (!n) return para('Sem negociação desta conta o Negociador não age sozinho.');
    if (!n.movimento) return para('O Negociador não disse o que faria: quem decide é você.');
    if (n.mensagem_cliente_conferida !== true) {
      return para('Sem a mensagem do cliente desta entrada não dá para conferir se o caso pede você: quem decide é você.');
    }
    if (n.passa_ao_corretor) return para('O caso pede você: o Negociador passou a decisão.');
    if (n.contraproposta_com_valor !== true) {
      return para('Sozinho o Negociador só envia contraproposta com valor; resposta em texto passa por você.');
    }
    if (!n.conduzida_pela_ia) return para('Esta negociação está com você ou com quem você atribuiu: o Negociador não age nela.');
    if (!n.mandato_vigente) return para('Sem mandato vigente o Negociador não age sozinho.');
    if (!n.autonomia_faz_sozinho || !n.autorizacao_proprietario) return para('O mandato não dá ao Negociador autonomia com a autorização do proprietário.');
    if (n.garantias_ok !== true) {
      const quais = (n.garantias_barradas ?? []).map((g) => NOME_GARANTIA[g]).filter(Boolean);
      return para(`O movimento não passou nas garantias do mandato${quais.length ? ` (${quais.join(', ')})` : ''}: quem decide é você.`);
    }
  }
  return { executar: true };
}
