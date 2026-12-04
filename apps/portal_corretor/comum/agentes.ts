// Ajustes › Agentes (#296, M8 do Estado da Arte; P18-Agentes): o catálogo fixo dos agentes da conta, os
// textos de cada um, as permissões por ação e o limite diário. Puro, sem DOM nem banco: o backend monta a
// resposta de `GET /agentes` com isto e o frontend desenha. Na primeira versão os agentes são modelos
// prontos (EdA § 6.5): o corretor liga, desliga e ajusta; criar agente livre é da Onda 2.
//
// Sigilo (regra do dono): nada aqui é valor de mandato. Recuo, alvo e BATNA aparecem só como NOMES na
// lista "Nunca entra", nunca como valores.

/** Os modelos do catálogo, na ordem da tela (grade 2 × 2 da P18). */
export const MODELOS_AGENTE = ['negociador', 'meu_agente', 'atendente_site', 'mensageiro'] as const;
export type ModeloAgente = (typeof MODELOS_AGENTE)[number];
export const ehModeloAgente = (v: unknown): v is ModeloAgente => typeof v === 'string' && (MODELOS_AGENTE as readonly string[]).includes(v);

/** Estado do cartão: o Negociador liga e desliga; os outros têm estado fixo nesta versão. */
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
  /** O estado fixo; `null` = vem da conta (o Negociador, de `config_negociador.ligado`). */
  estado_fixo: EstadoAgente | null;
}

/** Limite diário do Negociador: respostas que chamaram a IA, por conta, por dia em America/Sao_Paulo. */
export const LIMITE_NEGOCIADOR: LimiteAgente = { padrao: 300, min: 1, max: 1000 };

export const CATALOGO_AGENTES: Record<ModeloAgente, ModeloCatalogo> = {
  negociador: {
    modelo: 'negociador',
    nome: 'Negociador',
    funcao: 'Conduz a negociação de preço pelo portal do cliente, dentro do mandato que você define.',
    habilidades: ['Sugere contraproposta', 'Responde objeções', 'Passa a negociação a você quando chega num limite'],
    contexto_liberado: ['O mandato da negociação', 'As propostas daquela negociação', 'A ficha do imóvel', 'Suas respostas para objeções'],
    nunca_entra: ['Seu ponto de recuo', 'Seu alvo', 'A alternativa do vendedor (BATNA)', 'Dados de outros clientes', 'Qualquer coisa de outra conta'],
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
    contexto_liberado: ['Clientes, negócios e atividades', 'Imóveis e empreendimentos', 'Funil, busca e números do Hoje', 'Peças do Estúdio, sua Página, envios e conversas'],
    nunca_entra: ['Negociações, mandatos e propostas', 'Ajustes do Negociador', 'Conexões e senhas', 'Qualquer coisa de outra conta'],
    texto_estado: 'Quem controla o seu agente é o acesso que a equipe da plataforma emite: só leitura, a menos que você peça outro.',
    configurar: 'ajustes?aba=agentes&agente=meu_agente',
    acoes: [],
    limite: null,
    estado_fixo: 'ativacao_assistida',
  },
  atendente_site: {
    modelo: 'atendente_site',
    nome: 'Atendente do site',
    funcao: 'Responde visitantes na sua Página com o que você liberou e transforma conversa em contato.',
    habilidades: [],
    contexto_liberado: [],
    nunca_entra: ['Endereço exato', 'Dados do proprietário', 'Suas notas', 'Propostas e valores de negociação'],
    texto_estado: 'Em teste. Entra se o teste técnico passar.',
    configurar: null,
    acoes: [],
    limite: null,
    estado_fixo: 'em_breve',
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
// conectado por MCP pode e não pode, coerentes com o `rotas` do manifesto (o teste confere). Cada item de
// "Pode" nomeia as ferramentas que o sustentam. Nenhum token passa por aqui: o app não guarda, não mostra e
// não pede token.

/** Caminho do servidor MCP do app: o endereço completo é `origin + isto`, montado no navegador. */
export const CAMINHO_MCP = '/mcp/apps/portal_corretor';

/**
 * A pergunta de teste do passo 4. Ela se apoia em `contatos_listar`, que filtra por `temperatura` e por
 * `parado_dias` (backend/crm.ts:131-134); não existe filtro "esfriou desde", o agente cruza os dois.
 */
export const PERGUNTA_DE_TESTE = 'Quem esfriou esta semana?';

export interface ItemDoAgente {
  texto: string;
  /** Ferramentas do manifesto que sustentam o item (vazio nas listas de "Nunca"). */
  ferramentas: string[];
}

// Toda ferramenta do manifesto (rota com `descricao`) está em algum item abaixo: GET em PODE_LEITURA, o resto
// em PODE_ESCRITA (o teste confere a cobertura total). Sobre negociações o agente vê só o que `busca_ler`
// (backend/busca.ts: código, estado, cliente e imóvel) e `inicio_ler` (backend/funil.ts: propostas do comprador
// na fila e em "Precisa de você") devolvem, ambos por `semSigilo`.
export const PODE_LEITURA: ItemDoAgente[] = [
  { texto: 'Procurar clientes, imóveis, empreendimentos e negociações (da negociação, só o código, o estado, o cliente e o imóvel)', ferramentas: ['busca_ler', 'contatos_listar', 'contato_ler', 'imoveis_listar', 'imovel_ler', 'empreendimentos_listar', 'empreendimento_ler'] },
  { texto: 'Ver o funil, o Hoje (inclusive as propostas do comprador que esperam resposta, com o valor oferecido) e os números', ferramentas: ['funil_quadro_ler', 'inicio_ler', 'numeros_ler'] },
  { texto: 'Ver as atividades e a agenda', ferramentas: ['atividade_listar'] },
  { texto: 'Ver as peças do Estúdio, a sua Página, os envios e as conversas', ferramentas: ['estudio_pecas_listar', 'estudio_peca_ler', 'pagina_ler', 'envios_listar', 'conversas_listar', 'conversa_ler'] },
  { texto: 'Ver as regras de automação da conta', ferramentas: ['automacoes_ler'] },
];

export const PODE_ESCRITA: ItemDoAgente[] = [
  {
    texto: 'Cadastrar e editar clientes, negócios (chegar à etapa Proposta pode acionar o Negociador, como na tela), atividades, imóveis e empreendimentos',
    ferramentas: ['contato_criar', 'contato_editar', 'negocio_criar', 'negocio_editar', 'atividade_criar', 'atividade_editar', 'imovel_criar', 'imovel_editar', 'empreendimento_criar', 'empreendimento_editar'],
  },
  { texto: 'Registrar retorno de visita, abordagem feita e nota na linha do tempo do cliente, ou pular a abordagem de hoje', ferramentas: ['visita_retorno_registrar', 'abordagem_feita_registrar', 'contato_nota_criar', 'abordagem_adiar'] },
  {
    texto: 'Remover (vai para a lixeira; a ferramenta vai marcada como arriscada para o agente)',
    ferramentas: ['contato_remover', 'negocio_remover', 'atividade_remover', 'imovel_remover', 'empreendimento_remover'],
  },
];

export const NUNCA_PODE: string[] = [
  'Ver o mandato das negociações nem o ponto de recuo, o alvo e a BATNA do vendedor',
  'Criar ou mudar negociações, propostas e mandatos, nem mudar os ajustes do Negociador',
  'Publicar no Instagram ou mandar mensagem a clientes',
  'Ver qualquer coisa de outro corretor',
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
