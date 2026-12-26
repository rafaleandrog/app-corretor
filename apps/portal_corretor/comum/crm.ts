// Regras puras do CRM (bloco 2): contato, negócio, atividade e etapas do funil. Sem I/O.
import { emailValido, normalizarTelefone, telefoneValido, type Resultado } from './conta';
import { instanteExistente, recusaDeData } from './data';
import { MARCOS } from './funil';

export const PAPEIS = ['comprador', 'proprietario', 'investidor', 'parceiro', 'fornecedor'] as const;
export const CANAIS = [
  'pagina', 'whatsapp', 'instagram', 'facebook', 'tiktok', 'youtube', 'portal', 'indicacao',
  'rede', 'incorporadora', 'placa', 'evento', 'importacao', 'outro',
] as const;
export const PIPELINES = ['compra', 'venda_captacao'] as const;
export const TEMPERATURAS = ['frio', 'morno', 'quente'] as const;
export const TIPOS_ATIVIDADE = ['tarefa', 'ligacao', 'mensagem', 'visita', 'reuniao', 'retorno'] as const;
export const STATUS_ATIVIDADE = ['pendente', 'feita', 'cancelada', 'nao_compareceu'] as const;
export const MOTIVOS_PERDA = ['preco', 'localizacao', 'financiamento', 'desistiu', 'comprou_com_outro', 'sem_resposta', 'outro'] as const;
/** Rótulo de cada motivo de perda, igual na tela e na leitura de Números. */
export const ROTULO_MOTIVO_PERDA: Record<string, string> = {
  preco: 'Preço',
  localizacao: 'Localização',
  financiamento: 'Financiamento',
  desistiu: 'Desistiu',
  comprou_com_outro: 'Comprou com outro corretor',
  sem_resposta: 'Sem resposta',
  outro: 'Outro',
};

/** Papéis que a tela oferece no filtro e no cadastro (spec 15.9, S11); os outros ficam no dado. */
export const PAPEIS_NA_TELA = ['comprador', 'proprietario'] as const;

/** Filtros prontos da Lista de Clientes (spec 15.8, D-83): um ativo por vez. */
export const FILTROS_PRONTOS = ['novos', 'sem_contato', 'quentes', 'retorno_vencido'] as const;
export type FiltroPronto = (typeof FILTROS_PRONTOS)[number];

/** "Novos" são os cadastrados nestes últimos dias. */
export const DIAS_NOVOS = 7;

/** `parado_dias` da URL vira o instante de corte de `ultimo_contato_em`; fora de 1..3650, sem filtro. */
export function limiteParado(v: unknown, agora = Date.now()): string | null {
  const dias = Number(v);
  return Number.isInteger(dias) && dias > 0 && dias <= 3650 ? new Date(agora - dias * 86400e3).toISOString() : null;
}

/** Instante de um filtro de data da URL (`criado_em[gte]`, `proximo_passo_em[lt]`); inválido, sem filtro. */
export function instanteDaUrl(v: unknown): string | null {
  if (typeof v !== 'string' || !v.trim()) return null;
  const t = new Date(v.trim());
  return Number.isNaN(t.getTime()) ? null : t.toISOString();
}

/** O nome de cada filtro pronto, igual na Lista e no Funil de Clientes. */
export const ROTULO_PRONTO: Record<FiltroPronto, string> = { novos: 'Novos', sem_contato: 'Sem contato', quentes: 'Quentes', retorno_vencido: 'Retorno vencido' };

/**
 * Parâmetros de `GET /contatos` para um filtro pronto. `quentes` vira a temperatura; `sem_contato`
 * usa o N de Ajustes › Horário de atendimento (`dias_cliente_parado`).
 */
export function parametrosDoPronto(pronto: string | null, diasParado: number, agora = Date.now()): Record<string, string> {
  switch (pronto) {
    case 'novos':
      return { 'criado_em[gte]': new Date(agora - DIAS_NOVOS * 86400e3).toISOString() };
    case 'sem_contato':
      return { parado_dias: String(diasParado) };
    case 'quentes':
      return { temperatura: 'quente' };
    case 'retorno_vencido':
      return { 'proximo_passo_em[lt]': new Date(agora).toISOString() };
    default:
      return {};
  }
}

export type Pipeline = (typeof PIPELINES)[number];

export interface Etapa {
  pipeline: Pipeline;
  nome: string;
  ordem: number;
  tipo: 'aberta' | 'ganha' | 'perdida';
  probabilidade: number;
  /**
   * "Conta como" (#281): o marco que liga a etapa às taxas, ao playbook e ao estado do lead. No PUT,
   * ausente mantém o da etapa (a nova de compra ganha `MARCO_ETAPA_NOVA`); `null` ou vazio grava `null`
   * (backend/crm.ts). Gravar `null` só deixa a etapa sem marco próprio: as leituras (`etapasPorId`, `estadoDaEtapa`,
   * `marcoDe`) completam com `MARCO_PADRAO[nome]`, então etapa com nome da semente ("Novo", "Visita", "Proposta"...)
   * continua contando pelo nome; só a de nome livre fica de fora das taxas. O playbook escolhe a linha pela etapa e pela temperatura, não pelo marco.
   */
  marco?: string | null;
}

/** Limite de etapas em andamento do funil de compra (#281): mais que isso esconde o que importa. */
export const ABERTAS_MIN = 3;
export const ABERTAS_MAX = 5;
export const MENSAGEM_LIMITE_ABERTAS = 'Use de 3 a 5 etapas abertas. Mais que isso esconde o que importa.';
/** Funil em que o limite vale; venda e captação fica como está (fora da #281). */
export const PIPELINE_COM_LIMITE: Pipeline = 'compra';
/** Marco da etapa em andamento criada sem "Conta como" no funil de compra: entra em taxa e playbook. */
export const MARCO_ETAPA_NOVA = 'atendimento';

/**
 * Limite de 3 a 5 etapas em andamento no funil de compra (#281). Conta que já passa de 5 (semeada
 * antes do funil enxuto) salva enquanto não aumentar: nada muda sozinho, reduz quando quiser.
 * Devolve a mensagem de erro, ou `null` quando está dentro.
 */
export function conferirLimiteAbertas(pipeline: Pipeline, abertasNovas: number, abertasAtuais: number): string | null {
  if (pipeline !== PIPELINE_COM_LIMITE) return null;
  if (abertasNovas < ABERTAS_MIN) return MENSAGEM_LIMITE_ABERTAS;
  if (abertasNovas <= ABERTAS_MAX) return null;
  if (abertasAtuais > ABERTAS_MAX && abertasNovas <= abertasAtuais) return null;
  return abertasAtuais > ABERTAS_MAX ? `${MENSAGEM_LIMITE_ABERTAS} Você tem ${abertasAtuais}: dá para reduzir, não para aumentar.` : MENSAGEM_LIMITE_ABERTAS;
}

// Semente das etapas por pipeline (spec 6.2; compra enxuto pela #281).
export const ETAPAS_PADRAO: Etapa[] = [
  ...(
    [
      // Funil enxuto (#281, Estado da Arte M2): 4 etapas em andamento, só nas contas novas. Conta que já
      // tem etapas não é tocada (`garantirEtapas` só semeia conta sem nenhuma).
      ['Novo', 'aberta', 0.05], ['Em atendimento', 'aberta', 0.15], ['Visita', 'aberta', 0.45],
      ['Proposta', 'aberta', 0.7], ['Ganho', 'ganha', 1], ['Perdido', 'perdida', 0],
    ] as const
  ).map(([nome, tipo, probabilidade], ordem) => ({ pipeline: 'compra' as const, nome, tipo, probabilidade, ordem })),
  ...(
    [
      ['Contato', 'aberta', 0.05], ['Avaliação', 'aberta', 0.15], ['Autorização assinada', 'aberta', 0.4],
      ['Anunciado', 'aberta', 0.5], ['Proposta recebida', 'aberta', 0.75], ['Vendido', 'ganha', 1], ['Encerrado', 'perdida', 0],
    ] as const
  ).map(([nome, tipo, probabilidade], ordem) => ({ pipeline: 'venda_captacao' as const, nome, tipo, probabilidade, ordem })),
];

const texto = (v: unknown): string => (typeof v === 'string' ? v.trim() : '');
const opcional = (v: unknown, limite: number): string | null => texto(v).slice(0, limite) || null;

/** Papéis aceitam lista ou texto separado por vírgula; saem únicos, na ordem do catálogo. */
export function normalizarPapeis(v: unknown): string[] {
  const brutos = Array.isArray(v) ? v : typeof v === 'string' ? v.split(/[,;]/) : [];
  const sem = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toLowerCase();
  const pedidos = new Set(brutos.map((p) => sem(String(p))));
  return PAPEIS.filter((p) => pedidos.has(p));
}

/**
 * Temperatura que aparece na tela. Ela mede a intenção de compra: quem é SÓ proprietário não mostra
 * chip (quem também é comprador, ou tem outro papel, mantém). O valor gravado e os filtros não mudam;
 * toda tela e rota que desenha o chip passa por aqui.
 */
export function temperaturaVisivel(papeis: unknown, temperatura: string | null | undefined): string | null {
  if (!temperatura) return null;
  const p = normalizarPapeis(papeis);
  return p.length === 1 && p[0] === 'proprietario' ? null : temperatura;
}

export interface DadosContato {
  nome: string;
  telefone: string | null;
  email: string | null;
  papeis: string;
  observacoes: string | null;
  temperatura: string | null;
  proximo_passo: string | null;
  proximo_passo_em: string | null;
  /** O que o cliente vê no topo do portal (bloco 9); o `proximo_passo` é nota interna e nunca sai. */
  proximo_passo_cliente: string | null;
  /** Perfil de busca (spec 6.4), editado na ficha (P04 › Editar perfil). */
  perfil_busca: Record<string, unknown> | null;
}

const CHAVES_PERFIL = ['finalidade', 'tipos', 'regioes', 'preco_min_c', 'preco_max_c', 'quartos', 'vagas', 'area_min_m2'] as const;

/**
 * Perfil de busca normalizado (as chaves de `chipsDoPerfilBusca` e `combina`): listas de texto limpas,
 * números positivos, o resto fora. Vazio vira `null`. Texto inválido (não objeto) também vira `null`.
 */
export function normalizarPerfilBusca(v: unknown): Record<string, unknown> | null {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return null;
  const p = v as Record<string, unknown>;
  const lista = (x: unknown) => (Array.isArray(x) ? x : typeof x === 'string' ? x.split(',') : []).map((i) => String(i).trim().slice(0, 60)).filter(Boolean).slice(0, 12);
  const numero = (x: unknown) => {
    const n = typeof x === 'number' ? x : typeof x === 'string' && x.trim() ? Number(x.replace(',', '.')) : NaN;
    return Number.isFinite(n) && n > 0 ? Math.round(n) : null;
  };
  const r: Record<string, unknown> = {};
  const finalidade = typeof p.finalidade === 'string' ? p.finalidade.trim().slice(0, 40) : '';
  if (finalidade) r.finalidade = finalidade;
  for (const k of ['tipos', 'regioes'] as const) {
    const l = lista(p[k]);
    if (l.length) r[k] = l;
  }
  for (const k of ['preco_min_c', 'preco_max_c', 'quartos', 'vagas', 'area_min_m2'] as const) {
    const n = numero(p[k]);
    if (n !== null) r[k] = n;
  }
  for (const k of Object.keys(p)) if (!(CHAVES_PERFIL as readonly string[]).includes(k)) delete r[k];
  return Object.keys(r).length ? r : null;
}

/** Telefone para a tela: `+5561990000101` vira "(61) 99000-0101" (issue #182); o que não é brasileiro sai como está. */
export function formatarTelefone(v: string | null | undefined): string {
  if (!v) return '';
  const bruto = String(v).trim();
  const d = bruto.replace(/\D/g, '');
  // Com '+', só o +55 é brasileiro; sem '+', 55 + 12 ou 13 dígitos é o E.164 brasileiro e o resto é DDD + número.
  const comCodigo = d.startsWith('55') && (d.length === 12 || d.length === 13);
  if (bruto.startsWith('+') && !d.startsWith('55')) return bruto;
  const nacional = comCodigo ? d.slice(2) : d;
  if (bruto.startsWith('+') && !comCodigo) return bruto;
  if (nacional.length === 11) return `(${nacional.slice(0, 2)}) ${nacional.slice(2, 7)}-${nacional.slice(7)}`;
  if (nacional.length === 10) return `(${nacional.slice(0, 2)}) ${nacional.slice(2, 6)}-${nacional.slice(6)}`;
  return String(v);
}

function dataHora(v: unknown, rotulo: string, campo: string, erros: string[], gravado?: unknown): string | null {
  const t = texto(v);
  if (!t) return null;
  // Só data e hora ISO (com dia e hora): o parser solto do Date aceitaria "7pm" em UTC.
  const d = t.includes('T') ? instanteExistente(t) : null;
  if (d) return d.toISOString();
  // Data antiga fora da regra, reenviada como estava (a ficha devolve o dia e a hora, sem os segundos): fica
  // a gravada. Só a data nova é validada (#499). Gravada dentro da regra não tolera data inválida: 31/02
  // normaliza para 3 de março e passaria por ela.
  const antes = gravado ? new Date(gravado as string | Date) : null;
  const ano = antes?.getUTCFullYear() ?? 0;
  if (antes && (ano < 1900 || ano > 2100) && Math.abs(new Date(t).getTime() - antes.getTime()) < 120_000) return antes.toISOString();
  erros.push(recusaDeData(rotulo, t, `${rotulo} (${campo}): data e hora inválidas. Use AAAA-MM-DDTHH:mm (fuso opcional), num dia que exista, de 1900 a 2100.`));
  return null;
}

/**
 * Contato novo ou editado. Em edição (`parcial`), só os campos presentes no corpo entram — o resto
 * não é tocado. Telefone sai em E.164 e é a chave de duplicidade na conta.
 */
export function validarContato(corpo: Record<string, unknown>, parcial = false, gravado?: unknown): Resultado<Partial<DadosContato>> {
  // Linha de importação que não é objeto ("abc", 5, lista) é recusada aqui, não derruba o lote (#229).
  if (typeof corpo !== 'object' || corpo === null || Array.isArray(corpo)) return { ok: false, erros: ['A linha não tem os campos do contato.'] };
  const erros: string[] = [];
  for (const c of ['nome', 'telefone', 'email', 'observacoes', 'temperatura', 'proximo_passo', 'proximo_passo_em', 'proximo_passo_cliente']) {
    const v = corpo[c];
    if (v !== undefined && v !== null && typeof v !== 'string') erros.push(`O campo ${c} deve ser texto.`);
  }
  const tem = (c: string) => !parcial || c in corpo;
  const dados: Partial<DadosContato> = {};
  if (tem('nome')) {
    dados.nome = texto(corpo.nome).slice(0, 200);
    if (!dados.nome) erros.push('Informe o nome.');
  }
  if (tem('telefone')) {
    dados.telefone = normalizarTelefone(corpo.telefone);
    if (dados.telefone && !telefoneValido(dados.telefone)) erros.push('Telefone inválido. Use DDD e número.');
  }
  if (tem('email')) {
    dados.email = texto(corpo.email).toLowerCase() || null;
    if (dados.email && (!emailValido(dados.email) || dados.email.length > 200)) erros.push('E-mail inválido.');
  }
  if (tem('papeis')) {
    // Contato novo sem papel informado é comprador, como o padrão do schema.
    const papeis = !parcial && (corpo.papeis === undefined || corpo.papeis === null || corpo.papeis === '') ? ['comprador'] : normalizarPapeis(corpo.papeis);
    if (!papeis.length) erros.push('Escolha ao menos um papel (comprador, proprietário, investidor, parceiro ou fornecedor).');
    dados.papeis = papeis.join(',');
  }
  if ('temperatura' in corpo) {
    // Classificação manual do corretor; o motivo e a sugestão automática chegam com o funil (bloco 4).
    dados.temperatura = texto(corpo.temperatura) || null;
    if (dados.temperatura && !(TEMPERATURAS as readonly string[]).includes(dados.temperatura)) erros.push('Temperatura inválida (frio, morno ou quente).');
  }
  if (tem('observacoes')) dados.observacoes = typeof corpo.observacoes === 'string' ? corpo.observacoes.trim() || null : null;
  if (tem('proximo_passo')) dados.proximo_passo = opcional(corpo.proximo_passo, 300);
  if (tem('proximo_passo_em')) dados.proximo_passo_em = dataHora(corpo.proximo_passo_em, 'Próximo passo', 'proximo_passo_em', erros, gravado);
  if (tem('proximo_passo_cliente')) dados.proximo_passo_cliente = opcional(corpo.proximo_passo_cliente, 120);
  if ('perfil_busca' in corpo) {
    if (corpo.perfil_busca !== null && (typeof corpo.perfil_busca !== 'object' || Array.isArray(corpo.perfil_busca))) erros.push('Perfil de busca inválido.');
    else dados.perfil_busca = normalizarPerfilBusca(corpo.perfil_busca);
  }
  if (!parcial && !dados.telefone && !dados.email) erros.push('Informe telefone ou e-mail para poder falar com o contato.');
  if (erros.length) return { ok: false, erros };
  return { ok: true, dados };
}

export function validarAtividade(corpo: Record<string, unknown>, parcial = false, gravado?: unknown): Resultado<Record<string, unknown>> {
  const erros: string[] = [];
  const tem = (c: string) => !parcial || c in corpo;
  const d: Record<string, unknown> = {};
  if (tem('tipo')) {
    d.tipo = texto(corpo.tipo) || 'tarefa';
    if (!(TIPOS_ATIVIDADE as readonly string[]).includes(d.tipo as string)) erros.push('Tipo de atividade inválido.');
  }
  if (tem('titulo')) {
    d.titulo = texto(corpo.titulo).slice(0, 200);
    if (!d.titulo) erros.push('Informe o que é a atividade.');
  }
  if (tem('quando')) {
    d.quando = dataHora(corpo.quando, 'Quando', 'quando', erros, gravado);
    if (!d.quando && !erros.length) erros.push('Informe quando.');
  }
  if (tem('local')) d.local = opcional(corpo.local, 300);
  if ('status' in corpo) {
    d.status = texto(corpo.status);
    if (!(STATUS_ATIVIDADE as readonly string[]).includes(d.status as string)) erros.push('Situação inválida.');
  }
  if ('resultado' in corpo) d.resultado = typeof corpo.resultado === 'string' ? corpo.resultado.trim() || null : null;
  if (erros.length) return { ok: false, erros };
  return { ok: true, dados: d };
}

/**
 * Maior valor em centavos que as colunas de dinheiro guardam (`inteiro` vira `INTEGER` no banco):
 * R$ 21.474.836,47. Acima disso a validação recusa (422), em vez de o banco estourar em 500 (#39).
 */
export const CENTAVOS_MAXIMO = 2_147_483_647;

/** Centavos inteiros positivos que cabem na coluna. */
export const centavosValidos = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v > 0 && v <= CENTAVOS_MAXIMO;

/** Dinheiro chega em reais (número ou "1.234,56") e sai em centavos inteiros (spec: sempre centavos). */
export function reaisParaCentavos(v: unknown): number | null | undefined {
  if (v === undefined) return undefined;
  if (v === null || v === '') return null;
  if (typeof v === 'string' && !/\d/.test(v)) return NaN;
  const n =
    typeof v === 'number'
      ? v
      : Number(String(v).replace(/[R$\s]/g, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.'));
  const c = Number.isFinite(n) && n >= 0 ? Math.round(n * 100) : NaN;
  return c <= CENTAVOS_MAXIMO ? c : NaN;
}

// ---------- Comissão prevista (#282, M2/S5; D-131: dinheiro sem perda) ----------
//
// Percentual em "pontos-base de 1/10000" (5% = 500): a conta é feita só com inteiros, e o produto
// valor × percentual vai por BigInt, para nenhum centavo depender de ponto flutuante. A IA nunca
// decide comissão: o número é sempre o que o corretor informou ou a conta dele.

const DEZ_MIL = BigInt(10000);

/** Divisão inteira de não negativos com arredondamento meio-para-cima (0,5 centavo sobe). */
function divMeioParaCima(a: bigint, b: bigint): bigint {
  return (a * BigInt(2) + b) / (b * BigInt(2));
}

/** Fração guardada no banco (0,05, "0.0500") para pontos-base inteiros (500); vazio = null. */
export function fracaoEmBp(pct: unknown): number | null {
  if (pct === null || pct === undefined || pct === '') return null;
  const n = Number(pct);
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 10000) : null;
}

/**
 * Percentual como o corretor digita (5, "3,5", "3.5%") para pontos-base (500, 350). `undefined` = não
 * veio; `null` = veio vazio (limpa); `NaN` = inválido (fora de 0 a 100%).
 */
export function percentualEmBp(v: unknown): number | null | undefined {
  if (v === undefined) return undefined;
  if (v === null || v === '') return null;
  const n = typeof v === 'number' ? v : Number(String(v).replace(/[%\s]/g, '').replace(',', '.'));
  if (!Number.isFinite(n) || n < 0 || n > 100) return NaN;
  return Math.round(n * 100);
}

/** Comissão de um valor por um percentual: round_half_up(valor_c × bp / 10000), só inteiros. */
export function comissaoDoPercentual(valorC: number, bp: number): number {
  return Number(divMeioParaCima(BigInt(valorC) * BigInt(bp), DEZ_MIL));
}

/** Percentual (pontos-base) que um valor de comissão representa no valor do negócio; sem valor, null. */
export function bpDoValor(comissaoC: number, valorC: number | null | undefined): number | null {
  if (!valorC || valorC <= 0) return null;
  return Number(divMeioParaCima(BigInt(comissaoC) * DEZ_MIL, BigInt(valorC)));
}

/**
 * Comissão prevista do negócio, em centavos: o valor informado manda (`comissao_valor_c`); sem ele,
 * a conta do percentual sobre o valor do negócio; faltando um dos dois, `null` (nunca R$ 0 inventado).
 */
export function comissaoValorC(valorEstimadoC: unknown, comissaoPct: unknown, comissaoValor: unknown): number | null {
  if (comissaoValor !== null && comissaoValor !== undefined && comissaoValor !== '') {
    const c = Number(comissaoValor);
    if (Number.isInteger(c) && c >= 0) return c;
  }
  const bp = fracaoEmBp(comissaoPct);
  const v = valorEstimadoC === null || valorEstimadoC === undefined || valorEstimadoC === '' ? NaN : Number(valorEstimadoC);
  if (bp === null || !Number.isInteger(v) || v <= 0) return null;
  return comissaoDoPercentual(v, bp);
}

/** Centavos em reais para a linha do tempo ("R$ 72.500,00"); sem comissão, a frase, nunca "R$ 0". */
export function reaisDaComissao(c: number | null | undefined): string {
  if (c === null || c === undefined) return 'sem comissão prevista';
  const inteiro = Math.floor(c / 100).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `R$ ${inteiro},${String(c % 100).padStart(2, '0')}`;
}

/** O estado de dinheiro do negócio, como está no banco. */
export interface DinheiroDoNegocio {
  valor_estimado_c: number | null;
  comissao_pct: number | string | null;
  comissao_valor_c: number | null;
}

export type ResultadoComissao =
  | { ok: true; mudar: Partial<{ valor_estimado_c: number | null; comissao_pct: number | null; comissao_valor_c: number | null }>; aviso: string | null }
  | { ok: false; codigo: 'DADOS_INVALIDOS' | 'COMISSAO_MAIOR_QUE_NEGOCIO'; mensagem: string };

export const AVISO_PERCENTUAL_AJUSTADO = 'percentual ajustado ao valor';

/**
 * Valor do negócio e comissão prevista vindos do corpo (`valor_estimado` e `comissao_valor` em reais,
 * `comissao` em %), sobre o estado atual. Regras (#282):
 * - comissão em reais informada: ela fica exata, e o percentual é recalculado sobre o valor do negócio
 *   (sem valor do negócio, percentual `null`); veio o % junto e diverge mais de 0,01 ponto: aviso;
 * - só o percentual: ele fica, e o valor é calculado (sem valor do negócio, só o percentual);
 * - `null` ou vazio em qualquer dos dois campos de comissão limpa a comissão;
 * - só o valor do negócio mudou: com percentual, o valor da comissão é recalculado; com comissão só
 *   em reais (sem percentual), ela fica e o percentual é recalculado;
 * - comissão maior que o valor do negócio é recusada, mas só quando o corpo traz `valor_estimado`,
 *   `comissao` ou `comissao_valor`: corpo sem nenhum deles (título, etapa...) não mexe em dinheiro, devolve
 *   `mudar` vazio e nunca é recusado, mesmo que o banco já guarde comissão maior que o valor (o
 *   encerramento da negociação pode deixar assim).
 */
export function resolverComissao(atual: DinheiroDoNegocio, corpo: Record<string, unknown>): ResultadoComissao {
  const tem = (k: string) => Object.prototype.hasOwnProperty.call(corpo, k);
  if (!tem('valor_estimado') && !tem('comissao') && !tem('comissao_valor')) return { ok: true, mudar: {}, aviso: null };
  const mudar: Partial<{ valor_estimado_c: number | null; comissao_pct: number | null; comissao_valor_c: number | null }> = {};
  let valor = atual.valor_estimado_c === null || atual.valor_estimado_c === undefined ? null : Number(atual.valor_estimado_c);
  if (tem('valor_estimado')) {
    const v = reaisParaCentavos(corpo.valor_estimado);
    if (Number.isNaN(v)) return { ok: false, codigo: 'DADOS_INVALIDOS', mensagem: 'Valor estimado inválido.' };
    valor = v ?? null;
    mudar.valor_estimado_c = valor;
  }
  const bp = tem('comissao') ? percentualEmBp(corpo.comissao) : undefined;
  if (Number.isNaN(bp)) return { ok: false, codigo: 'DADOS_INVALIDOS', mensagem: 'Comissão: de 0 a 100%.' };
  const cv = tem('comissao_valor') ? reaisParaCentavos(corpo.comissao_valor) : undefined;
  if (Number.isNaN(cv)) return { ok: false, codigo: 'DADOS_INVALIDOS', mensagem: 'Comissão prevista em reais inválida.' };
  let aviso: string | null = null;
  if (cv !== undefined && cv !== null) {
    const calculado = bpDoValor(cv, valor);
    mudar.comissao_valor_c = cv;
    mudar.comissao_pct = calculado === null ? null : calculado / 10000;
    if (bp !== undefined && bp !== null && calculado !== null && Math.abs(bp - calculado) > 1) aviso = AVISO_PERCENTUAL_AJUSTADO;
  } else if (bp !== undefined && bp !== null) {
    mudar.comissao_pct = bp / 10000;
    mudar.comissao_valor_c = valor && valor > 0 ? comissaoDoPercentual(valor, bp) : null;
  } else if (cv === null || bp === null) {
    mudar.comissao_pct = null;
    mudar.comissao_valor_c = null;
  } else if (tem('valor_estimado')) {
    const bpAtual = fracaoEmBp(atual.comissao_pct);
    const cvAtual = atual.comissao_valor_c === null || atual.comissao_valor_c === undefined ? null : Number(atual.comissao_valor_c);
    if (bpAtual !== null) {
      mudar.comissao_valor_c = valor && valor > 0 ? comissaoDoPercentual(valor, bpAtual) : null;
    } else if (cvAtual !== null) {
      const calculado = bpDoValor(cvAtual, valor);
      mudar.comissao_pct = calculado === null ? null : calculado / 10000;
    }
  }
  const comissaoFinal = 'comissao_valor_c' in mudar ? mudar.comissao_valor_c : atual.comissao_valor_c;
  if (comissaoFinal !== null && comissaoFinal !== undefined && valor !== null && Number(comissaoFinal) > valor) {
    return { ok: false, codigo: 'COMISSAO_MAIOR_QUE_NEGOCIO', mensagem: 'A comissão prevista não pode passar do valor do negócio.' };
  }
  return { ok: true, mudar, aviso };
}

// ---------- Comissão prevista na tela (#282): rótulos e o editor de valores ----------

/** Centavos em reais sem os centavos zerados ("R$ 72.500", "R$ 1.234,56"), sem depender do Intl. */
export function reaisCompactos(c: number): string {
  const inteiro = Math.floor(c / 100).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return c % 100 ? `R$ ${inteiro},${String(c % 100).padStart(2, '0')}` : `R$ ${inteiro}`;
}

/** Pontos-base como o corretor lê o percentual: 500 → "5", 350 → "3,5", 333 → "3,33". */
export function bpEmTexto(bp: number): string {
  const inteiro = Math.floor(bp / 100);
  const resto = String(bp % 100).padStart(2, '0').replace(/0+$/, '');
  return resto ? `${inteiro},${resto}` : String(inteiro);
}

/** Centavos no campo de texto, sempre com os centavos: 7250000 → "72.500,00". */
export function centavosEmCampo(c: number): string {
  return reaisCompactos(c).replace(/^R\$ /, '').replace(/^([\d.]+)$/, '$1,00');
}

/** A linha do cartão e da ficha: "Comissão prevista R$ 72.500" ou a frase, nunca "R$ 0". */
export function rotuloComissaoPrevista(c: number | null | undefined): string {
  return c ? `Comissão prevista ${reaisCompactos(c)}` : 'Sem comissão prevista';
}

/** Soma da comissão prevista dos negócios de uma coluna; nenhum com comissão: null (a tela mostra "—"). */
export function somaComissaoPrevista(negocios: { comissao_prevista_c?: number | null }[]): number | null {
  const com = negocios.filter((n) => typeof n.comissao_prevista_c === 'number' && n.comissao_prevista_c > 0);
  return com.length ? com.reduce((s, n) => s + (n.comissao_prevista_c as number), 0) : null;
}

/** O editor de valores do negócio: os três campos como texto e qual campo de comissão foi mexido. */
export interface RascunhoValores {
  valor: string;
  pct: string;
  rs: string;
  /** O campo de comissão que o corretor editou por último: é só ele que vai no PATCH. */
  editado: 'pct' | 'rs' | null;
  /** O valor do negócio foi mexido. */
  valorEditado: boolean;
}

/** O rascunho inicial, a partir do negócio como veio da API. */
export function rascunhoDoNegocio(n: { valor_estimado_c?: number | null; comissao_pct?: number | string | null; comissao_prevista_c?: number | null }): RascunhoValores {
  const bp = fracaoEmBp(n.comissao_pct);
  return {
    valor: n.valor_estimado_c ? centavosEmCampo(Number(n.valor_estimado_c)) : '',
    pct: bp === null ? '' : bpEmTexto(bp),
    rs: n.comissao_prevista_c !== null && n.comissao_prevista_c !== undefined ? centavosEmCampo(Number(n.comissao_prevista_c)) : '',
    editado: null,
    valorEditado: false,
  };
}

/**
 * Digitou num campo: o outro de comissão é recalculado com a mesma regra do backend (`resolverComissao`).
 * Texto que ainda não é número (no meio da digitação) não apaga o outro campo.
 */
export function recalcularRascunho(r: RascunhoValores, campo: 'valor' | 'pct' | 'rs', texto: string): RascunhoValores {
  const novo: RascunhoValores = { ...r, [campo]: texto };
  if (campo === 'valor') novo.valorEditado = true;
  else novo.editado = campo;
  const valor = reaisParaCentavos(novo.valor);
  const valorOk = typeof valor === 'number' && !Number.isNaN(valor) && valor > 0 ? valor : null;
  const manda = campo === 'valor' ? (r.editado ?? (r.pct.trim() ? 'pct' : r.rs.trim() ? 'rs' : null)) : campo;
  if (manda === 'pct') {
    const bp = percentualEmBp(novo.pct);
    if (bp === null) novo.rs = '';
    else if (typeof bp === 'number' && !Number.isNaN(bp) && valorOk) novo.rs = centavosEmCampo(comissaoDoPercentual(valorOk, bp));
    else if (typeof bp === 'number' && !Number.isNaN(bp) && valor === null) novo.rs = '';
  } else if (manda === 'rs') {
    const cv = reaisParaCentavos(novo.rs);
    if (cv === null) novo.pct = '';
    else if (typeof cv === 'number' && !Number.isNaN(cv)) {
      const bp = bpDoValor(cv, valorOk);
      if (bp !== null) novo.pct = bpEmTexto(bp);
      else if (valor === null) novo.pct = '';
    }
  }
  return novo;
}

/** O corpo do PATCH do editor: o valor do negócio se mudou e só o campo de comissão editado. */
export function corpoDoRascunho(r: RascunhoValores): Record<string, string | null> {
  const corpo: Record<string, string | null> = {};
  const ou = (t: string) => (t.trim() ? t.trim() : null);
  if (r.valorEditado) corpo.valor_estimado = ou(r.valor);
  if (r.editado === 'pct') corpo.comissao = ou(r.pct);
  if (r.editado === 'rs') corpo.comissao_valor = ou(r.rs);
  return corpo;
}

/**
 * Configuração de etapas de um pipeline: ao menos uma aberta, exatamente uma ganha e uma perdida,
 * nomes únicos, probabilidade entre 0 e 1. A ordem segue a posição na lista.
 */
export function validarEtapas(pipeline: Pipeline, lista: unknown): Resultado<(Etapa & { id?: number })[]> {
  const erros: string[] = [];
  if (!Array.isArray(lista) || !lista.length) return { ok: false, erros: ['Envie a lista de etapas.'] };
  const nomes = new Set<string>();
  const etapas = lista.map((bruta, ordem) => {
    const e = (bruta ?? {}) as Record<string, unknown>;
    const nome = texto(e.nome).slice(0, 60);
    const tipo = texto(e.tipo) as Etapa['tipo'];
    const probabilidade = Number(e.probabilidade);
    if (!nome) erros.push(`Etapa ${ordem + 1}: informe o nome.`);
    if (nomes.has(nome.toLowerCase())) erros.push(`Etapa "${nome}" repetida.`);
    nomes.add(nome.toLowerCase());
    if (!['aberta', 'ganha', 'perdida'].includes(tipo)) erros.push(`Etapa "${nome}": tipo inválido.`);
    if (!(probabilidade >= 0 && probabilidade <= 1)) erros.push(`Etapa "${nome}": probabilidade entre 0 e 1 (0 a 100%).`);
    // Id chega como número ou texto numérico ("113"); id que veio e não é número inteiro é recusado,
    // em vez de virar etapa nova e desativar a antiga (#230).
    // Só número inteiro ou texto só de dígitos: `true`, "1e2" ou [5] não viram id por coerção.
    const veio = e.id !== undefined && e.id !== null && e.id !== '';
    const bruto = typeof e.id === 'number' ? e.id : typeof e.id === 'string' && /^\d+$/.test(e.id) ? Number(e.id) : NaN;
    const id = veio && Number.isInteger(bruto) && bruto > 0 ? bruto : undefined;
    if (veio && id === undefined) erros.push(`Etapa "${nome}": identificador inválido.`);
    // "Conta como" (#281): ausente mantém; `null` ou vazio grava `null` (etapa com nome da semente segue contando
    // pelo nome, via `MARCO_PADRAO` nas leituras); fora da lista de marcos é recusado. Etapa final grava `null`.
    let marco: string | null | undefined;
    if (e.marco === undefined) marco = undefined;
    else if (e.marco === null || e.marco === '') marco = null;
    else if (typeof e.marco === 'string' && (MARCOS as readonly string[]).includes(e.marco)) marco = e.marco;
    else erros.push(`Etapa "${nome}": "Conta como" inválido.`);
    if (tipo !== 'aberta' && marco) marco = null;
    return { id, pipeline, nome, tipo, ordem, probabilidade: Math.round(probabilidade * 100) / 100, ...(marco !== undefined ? { marco } : {}) };
  });
  const conta = (t: string) => etapas.filter((e) => e.tipo === t).length;
  if (conta('aberta') < 1) erros.push('Deixe ao menos uma etapa em andamento.');
  if (conta('ganha') !== 1) erros.push('Tenha exatamente uma etapa de negócio ganho.');
  if (conta('perdida') !== 1) erros.push('Tenha exatamente uma etapa de negócio perdido.');
  const primeiraFinal = etapas.findIndex((e) => e.tipo !== 'aberta');
  if (primeiraFinal >= 0 && etapas.slice(primeiraFinal).some((e) => e.tipo === 'aberta')) {
    erros.push('As etapas de ganho e de perda ficam no fim do funil, depois das etapas em andamento.');
  }
  if (erros.length) return { ok: false, erros };
  return { ok: true, dados: etapas };
}

/**
 * Perfil de busca do contato (`contatos.perfil_busca`, spec 6.4: tipos, regiões, faixa de preço `_c`,
 * área mínima, quartos, vagas, finalidade) em chips curtos para a ficha (P04). Tolerante: o JSON vem
 * de fora (importação, Mensageiro) e o que não reconhece fica de fora, sem erro.
 */
export function chipsDoPerfilBusca(perfil: unknown): string[] {
  if (!perfil || typeof perfil !== 'object' || Array.isArray(perfil)) return [];
  const p = perfil as Record<string, unknown>;
  const lista = (v: unknown) => (Array.isArray(v) ? v : typeof v === 'string' ? v.split(',') : []).map((x) => String(x).trim()).filter(Boolean);
  const numero = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : null);
  const mil = (c: number) => {
    const r = c / 100;
    return r >= 1_000_000 ? `R$ ${(r / 1_000_000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mi` : `R$ ${Math.round(r / 1000).toLocaleString('pt-BR')} mil`;
  };
  const chips: string[] = [];
  const finalidade = typeof p.finalidade === 'string' ? p.finalidade.trim() : '';
  if (finalidade) chips.push(finalidade.charAt(0).toUpperCase() + finalidade.slice(1));
  for (const t of lista(p.tipos)) chips.push(t.charAt(0).toUpperCase() + t.slice(1).replace(/_/g, ' '));
  for (const r of lista(p.regioes)) chips.push(r);
  const min = numero(p.preco_min_c);
  const max = numero(p.preco_max_c);
  if (min && max) chips.push(`${mil(min)} a ${mil(max)}`);
  else if (max) chips.push(`até ${mil(max)}`);
  else if (min) chips.push(`a partir de ${mil(min)}`);
  const quartos = numero(p.quartos);
  if (quartos) chips.push(`${quartos}+ quarto${quartos > 1 ? 's' : ''}`);
  const vagas = numero(p.vagas);
  if (vagas) chips.push(`${vagas}+ vaga${vagas > 1 ? 's' : ''}`);
  const area = numero(p.area_min_m2 ?? p.area_min);
  if (area) chips.push(`${area} m² ou mais`);
  return chips;
}

/** "O que procura" da lista de Clientes: o perfil de busca numa linha; sem ele, o interesse do cadastro (`observacoesDoCadastro`). */
export function oQueProcura(c: { perfil_busca?: unknown; observacoes?: string | null }): string {
  return chipsDoPerfilBusca(c.perfil_busca).join(' · ') || (/^Interesse: (.+)$/m.exec(c.observacoes ?? '')?.[1].trim() ?? '');
}
