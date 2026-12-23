// Minha Página, ficha pública e formulário de contato (bloco 5, spec 6.15, 7.2, 7.3, 11.3).
// Puro: validação da página, o que de um imóvel pode ir a público e a validação do formulário.
import { diaCivil, diaDaSemana, horaNoFuso } from './fuso';
import { emailValido, normalizarTelefone, telefoneValido } from './conta';
import { enderecoEmTexto, listaDeCaracteristicas, TIPOS_IMOVEL } from './imoveis';

export const TIPOS_BLOCO = ['apresentacao', 'destaques', 'imoveis', 'sobre', 'bairros', 'formulario', 'contato'] as const;
export type TipoBloco = (typeof TIPOS_BLOCO)[number];

/**
 * As cinco cores que a Minha Página oferecia antes da marca única (D-85). Ficam só para o `aoIniciar`
 * (backend/semente.ts) levar a cor antiga para `marca_conta`; a cor pública agora é a da marca.
 */
export const TEMAS: Record<string, { rotulo: string; cor: string }> = {
  oceano: { rotulo: 'Oceano', cor: '#0b5394' },
  mata: { rotulo: 'Mata', cor: '#1e6b52' },
  grafite: { rotulo: 'Grafite', cor: '#33373d' },
  terracota: { rotulo: 'Terracota', cor: '#9c4a26' },
  vinho: { rotulo: 'Vinho', cor: '#7b2333' },
};

/**
 * Os quatro temas da página pública (M7, #290): só mudam a capa e o cartão do imóvel. A página continua
 * sendo dado renderizado pelo app (P-30): o tema é um valor desta lista, nunca CSS ou HTML do corretor.
 * A cor vem sempre da marca (D-85).
 */
export const TEMAS_VISUAIS = [
  { id: 'miami', rotulo: 'Miami', descricao: 'Fundo escuro, letras de revista e detalhes em neon rosa e turquesa' },
  { id: 'classico', rotulo: 'Clássico', descricao: 'Capa na cor da marca e foto redonda ao centro' },
  { id: 'moderno', rotulo: 'Moderno', descricao: 'Sua foto grande na capa e cartões arredondados' },
  { id: 'minimalista', rotulo: 'Minimalista', descricao: 'Fundo branco, letras grandes e cor só nos detalhes' },
  { id: 'vitrine', rotulo: 'Vitrine', descricao: 'Capa compacta e busca de imóveis logo no topo' },
] as const;
export type TemaVisual = (typeof TEMAS_VISUAIS)[number]['id'];
export const TEMA_PADRAO: TemaVisual = 'classico';
/**
 * Tema com que nasce a página nova (a primeira gravação sem tema escolhido): o Miami, o modelo das páginas
 * públicas (`.claude/rules/paginas-publicas.md`). O `TEMA_PADRAO` continua o Clássico: é o que vale para a
 * página gravada antes dos temas e para valor fora da lista, para nenhuma página no ar mudar sozinha.
 */
export const TEMA_INICIAL: TemaVisual = 'miami';

/** Tema conhecido ou o padrão: valor ausente ou desconhecido vira Clássico (página antiga, vitrine antiga). */
export function temaValido(v: unknown): TemaVisual {
  return TEMAS_VISUAIS.some((t) => t.id === v) ? (v as TemaVisual) : TEMA_PADRAO;
}

/** Versão do texto do aviso de privacidade do rodapé: muda quando o texto muda. */
export const VERSAO_AVISO_PRIVACIDADE = 'privacidade-v2';
/** Aviso de privacidade do rodapé da página pública, com `{nome}` no lugar do nome do corretor. */
export const AVISO_PRIVACIDADE =
  'Os dados que você envia pelo formulário desta página (nome, telefone, e-mail e mensagem) vão só para {nome}, corretor(a) de imóveis, para responder ao seu pedido. ' +
  'Eles não são vendidos nem repassados a terceiros. Para corrigir ou apagar seus dados, fale com {nome} pelo WhatsApp ou pelo formulário. ' +
  'Esta página não usa cookies de publicidade. ' +
  'Contamos visitas e cliques de forma anônima, sem guardar seu endereço IP.';

/** O aviso com o nome do corretor (o título "Aviso de privacidade." vai à parte, em negrito). */
export function avisoPrivacidade(nome: string): string {
  return AVISO_PRIVACIDADE.replaceAll('{nome}', nome);
}

export interface Bloco {
  tipo: TipoBloco;
  ativo: boolean;
  titulo?: string | null;
  texto?: string | null;
  codigos?: string[];
  lista?: string[];
  whatsapp?: boolean;
  /** Botão fixo de WhatsApp na página (bloco `contato`); gravado aqui, usado pela #291. */
  whatsapp_fixo?: boolean;
  instagram?: string | null;
}

export const ROTULO_BLOCO: Record<TipoBloco, string> = {
  apresentacao: 'Apresentação',
  destaques: 'Imóveis em destaque',
  imoveis: 'Todos os imóveis',
  sobre: 'Sobre mim',
  bairros: 'Bairros que atendo',
  formulario: 'Formulário de contato',
  contato: 'Cartão do corretor',
};

export function blocosPadrao(): Bloco[] {
  return [
    { tipo: 'apresentacao', ativo: true, titulo: 'Encontre o imóvel certo comigo', texto: null },
    { tipo: 'destaques', ativo: true, titulo: 'Imóveis em destaque', codigos: [] },
    { tipo: 'imoveis', ativo: true, titulo: 'Imóveis à venda' },
    { tipo: 'sobre', ativo: false, titulo: 'Sobre mim', texto: null },
    { tipo: 'bairros', ativo: false, titulo: 'Onde eu atendo', lista: [] },
    { tipo: 'formulario', ativo: true, titulo: 'Fale comigo' },
    { tipo: 'contato', ativo: true, whatsapp: true, whatsapp_fixo: true, instagram: null },
  ];
}

/** Endereço da página (`?c=<endereco>`): minúsculas, números e hífen. */
export const FORMATO_ENDERECO = /^[a-z0-9](?:[a-z0-9-]{1,38}[a-z0-9])$/;

/** Sugestão de endereço a partir do nome: "João da Silva" → "joao-da-silva". */
export function sugerirEndereco(nome: string): string {
  const base = nome
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40)
    .replace(/-+$/g, '');
  return base.length >= 3 ? base : `corretor-${base || 'novo'}`.slice(0, 40);
}

type Resultado<T> = { ok: true; dados: T } | { ok: false; erros: string[] };

const textoCurto = (v: unknown, limite: number) => (typeof v === 'string' ? v.trim().slice(0, limite) || null : null);

export interface DadosPagina {
  endereco: string;
  nome_exibicao: string;
  blocos: Bloco[];
  tema_visual: TemaVisual;
}

/**
 * Página editada pelo corretor. Os blocos chegam na ordem em que aparecem; tipo repetido ou desconhecido é recusado.
 * `tema_visual` é opcional: ausente, fica o `temaAtual` (o gravado, que a rota passa); fora da lista, é recusado.
 */
export function validarPagina(corpo: Record<string, unknown>, temaAtual: unknown = TEMA_PADRAO): Resultado<DadosPagina> {
  const erros: string[] = [];
  let tema_visual = temaValido(temaAtual);
  if (corpo.tema_visual !== undefined) {
    if (TEMAS_VISUAIS.some((t) => t.id === corpo.tema_visual)) tema_visual = corpo.tema_visual as TemaVisual;
    else erros.push('Escolha um dos temas da lista.');
  }
  const endereco = typeof corpo.endereco === 'string' ? corpo.endereco.trim().toLowerCase() : '';
  if (!FORMATO_ENDERECO.test(endereco)) erros.push('Endereço: de 3 a 40 letras minúsculas, números ou hífen, sem começar nem terminar com hífen.');
  // A cor deixou de ser da página (D-85): `tema` que ainda chegue é ignorado; a coluna fica no schema.
  const nome = textoCurto(corpo.nome_exibicao, 120);
  if (!nome) erros.push('Informe o nome que aparece na página.');
  const lista = Array.isArray(corpo.blocos) ? corpo.blocos : null;
  if (!lista) erros.push('Blocos da página inválidos.');
  const blocos: Bloco[] = [];
  const vistos = new Set<string>();
  for (const b of lista ?? []) {
    const bruto = (b ?? {}) as Record<string, unknown>;
    const tipo = bruto.tipo as TipoBloco;
    if (!(TIPOS_BLOCO as readonly string[]).includes(tipo) || vistos.has(tipo)) {
      erros.push('Bloco repetido ou desconhecido.');
      continue;
    }
    vistos.add(tipo);
    const bloco: Bloco = { tipo, ativo: bruto.ativo !== false };
    if (tipo !== 'contato') bloco.titulo = textoCurto(bruto.titulo, 80);
    if (tipo === 'apresentacao' || tipo === 'sobre') bloco.texto = textoCurto(bruto.texto, 1500);
    if (tipo === 'destaques') {
      bloco.codigos = (Array.isArray(bruto.codigos) ? bruto.codigos : []).filter((c): c is string => typeof c === 'string').map((c) => c.trim()).filter(Boolean).slice(0, 6);
    }
    if (tipo === 'bairros') {
      bloco.lista = (Array.isArray(bruto.lista) ? bruto.lista : []).filter((c): c is string => typeof c === 'string').map((c) => c.trim().slice(0, 60)).filter(Boolean).slice(0, 20);
    }
    if (tipo === 'contato') {
      bloco.whatsapp = bruto.whatsapp !== false;
      bloco.whatsapp_fixo = bruto.whatsapp_fixo !== false;
      const ig = typeof bruto.instagram === 'string' ? bruto.instagram.trim().replace(/^@/, '') : '';
      if (ig && !/^[A-Za-z0-9._]{1,30}$/.test(ig)) erros.push('Instagram: use só o nome de usuário, sem o endereço.');
      bloco.instagram = ig || null;
    }
    blocos.push(bloco);
  }
  // Bloco que faltou entra desligado, no fim: a página sempre tem os sete.
  for (const p of blocosPadrao()) if (!vistos.has(p.tipo)) blocos.push({ ...p, ativo: false });
  if (erros.length) return { ok: false, erros };
  return { ok: true, dados: { endereco, nome_exibicao: nome!, blocos, tema_visual } };
}

export interface FotoPublica {
  arquivo: number;
  legenda: string | null;
}

/**
 * O que de um imóvel vai para a vitrine pública: só dado de anúncio. Nunca proprietário, comissão,
 * autorização nem endereço além do que o corretor liberou em `endereco_publico`.
 */
export function imovelPublico(im: Record<string, any>, midias: Record<string, any>[]) {
  const fotos: FotoPublica[] = midias
    .filter((m) => m.tipo === 'foto' && m.publica && m.arquivo)
    .sort((a, b) => (a.ordem ?? 0) - (b.ordem ?? 0))
    .slice(0, 30)
    .map((m) => ({ arquivo: Number(m.arquivo), legenda: m.legenda ?? null }));
  const nivel = im.endereco_publico ?? 'bairro';
  return {
    codigo: im.codigo,
    titulo: im.titulo ?? null,
    tipo: im.tipo,
    finalidade: im.finalidade,
    situacao: im.situacao,
    preco_c: im.preco_c ?? null,
    condominio_c: im.condominio_c ?? null,
    iptu_anual_c: im.iptu_anual_c ?? null,
    area_util_m2: im.area_util_m2 ?? null,
    area_total_m2: im.area_total_m2 ?? null,
    quartos: im.quartos ?? null,
    suites: im.suites ?? null,
    banheiros: im.banheiros ?? null,
    vagas: im.vagas ?? null,
    // "região" mostra só a cidade; "bairro", bairro e cidade; "completo", também o endereço.
    bairro: nivel === 'regiao' ? null : (im.bairro ?? null),
    cidade: im.cidade ?? null,
    uf: im.uf ?? null,
    endereco: nivel === 'completo' ? enderecoEmTexto(im.endereco) : null,
    caracteristicas: listaDeCaracteristicas(im.caracteristicas, 40),
    descricao: typeof im.descricao === 'string' ? im.descricao.slice(0, 8000) : null,
    fotos,
  };
}

export interface Lead {
  nome: string;
  telefone: string | null;
  email: string | null;
  mensagem: string | null;
  imovel_codigo: string | null;
  /** "Comprar ou vender" (#369, B9): sem o campo, `comprar` (o formulário de antes). */
  assunto: AssuntoLead;
  /** Só com `vender`: o tipo do imóvel a vender, nos valores de `imoveis.tipo`. */
  imovel_tipo: string | null;
  /** Só com `vender`: o bairro do imóvel a vender, limpo como a campanha ({@link LIMITE_BAIRRO_LEAD}). */
  imovel_bairro: string | null;
}

/** O que a pessoa quer no formulário da Página (#369, B9): comprar (como sempre foi) ou vender um imóvel. */
export const ASSUNTOS_LEAD = ['comprar', 'vender'] as const;
export type AssuntoLead = (typeof ASSUNTOS_LEAD)[number];
/** Tamanho máximo do bairro do imóvel a vender, depois da limpeza. */
export const LIMITE_BAIRRO_LEAD = 60;

/**
 * Formulário de contato da página (7.3): consentimento obrigatório, telefone ou e-mail. `assunto` fora de
 * "comprar" ou "vender" e `imovel_tipo` fora de `imoveis.tipo` são recusados; o bairro é limpo (só letras,
 * números, espaço, `-`, `_` e `.`) e cortado. Com "comprar" (ou sem `assunto`), tipo e bairro não valem; com
 * "vender", o código de imóvel não vale (a captação é do imóvel da pessoa, não de um anunciado).
 */
export function validarLead(corpo: Record<string, unknown>): Resultado<Lead> {
  const erros: string[] = [];
  const nome = textoCurto(corpo.nome, 120);
  if (!nome || nome.length < 2) erros.push('Informe seu nome.');
  const telefone = typeof corpo.telefone === 'string' && corpo.telefone.trim() ? normalizarTelefone(corpo.telefone) : null;
  if (telefone && !telefoneValido(telefone)) erros.push('Telefone inválido. Use DDD e número.');
  const email = typeof corpo.email === 'string' ? corpo.email.trim().toLowerCase().slice(0, 200) || null : null;
  if (email && !emailValido(email)) erros.push('E-mail inválido.');
  if (!telefone && !email) erros.push('Informe telefone ou e-mail para o corretor responder.');
  if (corpo.consentimento !== true) erros.push('É preciso autorizar o contato.');
  const codigo = textoCurto(corpo.imovel_codigo, 30);
  const semValor = (v: unknown) => v === undefined || v === null || v === '';
  let assunto: AssuntoLead = 'comprar';
  if (!semValor(corpo.assunto)) {
    if ((ASSUNTOS_LEAD as readonly unknown[]).includes(corpo.assunto)) assunto = corpo.assunto as AssuntoLead;
    else erros.push('Escolha se quer comprar ou vender.');
  }
  let imovel_tipo: string | null = null;
  let imovel_bairro: string | null = null;
  if (assunto === 'vender') {
    if (!semValor(corpo.imovel_tipo)) {
      if ((TIPOS_IMOVEL as readonly unknown[]).includes(corpo.imovel_tipo)) imovel_tipo = corpo.imovel_tipo as string;
      else erros.push('Escolha o tipo do imóvel na lista.');
    }
    imovel_bairro = campanhaLimpa(corpo.imovel_bairro)?.slice(0, LIMITE_BAIRRO_LEAD).trim() || null;
  }
  if (erros.length) return { ok: false, erros };
  return {
    ok: true,
    dados: { nome: nome!, telefone, email, mensagem: textoCurto(corpo.mensagem, 1000), imovel_codigo: assunto === 'vender' ? null : codigo, assunto, imovel_tipo, imovel_bairro },
  };
}

// ---------- Campanha do link (#363, B3) ----------

/** Tamanho máximo da campanha (`utm_campaign` ou `?o=`), da fonte e do meio, depois da limpeza. */
export const LIMITE_CAMPANHA = 80;

/**
 * `utm_source` → fonte, no vocabulário de `origens.canal`. Valor conhecido cai no canal dele; valor
 * desconhecido cai em `outro` (nunca cria valor novo); sem `utm_source`, `pagina`. A fonte não vira o
 * canal da origem: o contato da Página segue com o canal `pagina` (decisão do B3).
 */
export const CANAL_DA_UTM: Record<string, string> = {
  instagram: 'instagram', ig: 'instagram', insta: 'instagram',
  facebook: 'facebook', fb: 'facebook', meta: 'facebook',
  tiktok: 'tiktok', tt: 'tiktok',
  youtube: 'youtube', yt: 'youtube',
  whatsapp: 'whatsapp', wa: 'whatsapp',
  portal: 'portal', zap_imoveis: 'portal', zapimoveis: 'portal', vivareal: 'portal', olx: 'portal', imovelweb: 'portal', quintoandar: 'portal',
  indicacao: 'indicacao', placa: 'placa', evento: 'evento',
  pagina: 'pagina', site: 'pagina',
};

/**
 * Limpa um texto de campanha que veio da URL: só letras, números, espaço, `-`, `_` e `.`; o resto
 * (HTML, aspas, script, controle) sai; espaços repetidos viram um; corta em {@link LIMITE_CAMPANHA}.
 * Vazio vira `null`. Mesmo limpo, a tela escapa o texto ao mostrar.
 */
export function campanhaLimpa(v: unknown): string | null {
  if (typeof v !== 'string') return null;
  const t = v
    .slice(0, 500)
    .replace(/<[^>]*>?/g, ' ')
    .replace(/[^\p{L}\p{N} _.-]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, LIMITE_CAMPANHA)
    .trim();
  return t || null;
}

/** A fonte de um `utm_source`, no vocabulário de `origens.canal` (ver {@link CANAL_DA_UTM}). */
export function canalDaUtm(source: unknown): string {
  const s = campanhaLimpa(source)?.toLowerCase().replace(/[\s.-]+/g, '_') ?? null;
  if (!s) return 'pagina';
  return CANAL_DA_UTM[s] ?? 'outro';
}

/**
 * O que o link traz (#363, decisão do B3): a **fonte** do anúncio (`utm_source` já no vocabulário de
 * `origens.canal`, ver {@link canalDaUtm}) e a **campanha**. A fonte é atributo à parte: quem entra pela
 * Página continua com o canal `pagina` (a porta de entrada); a origem guardada é `pagina` + campanha.
 * `null` quando o link não traz nada (segue como hoje).
 */
export interface OrigemDoLink {
  fonte: string | null;
  campanha: string | null;
}

/**
 * Lê `utm_source`, `utm_campaign` e o atalho `o` de um corpo (webhook) ou da URL. `utm_campaign`
 * vale sobre `o` quando os dois vêm. Sem nenhum dos três, `null`. `utm_medium` é aceito e não é
 * gravado (fica para a etapa 2).
 */
export function origemDoLink(corpo: Record<string, unknown> | null | undefined): OrigemDoLink | null {
  if (!corpo) return null;
  const campanha = campanhaLimpa(corpo.utm_campaign) ?? campanhaLimpa(corpo.o);
  const fonte = campanhaLimpa(corpo.utm_source) ? canalDaUtm(corpo.utm_source) : null;
  if (!campanha && !fonte) return null;
  return { fonte, campanha };
}

/** Os campos da campanha que a página pública guarda na aba e manda no sinal e no formulário. */
export const CAMPOS_CAMPANHA = ['utm_source', 'utm_medium', 'utm_campaign', 'o'] as const;

/** Link de WhatsApp para o telefone do corretor, já com o texto. */
export function linkWhatsapp(telefone: string | null | undefined, texto: string): string | null {
  const digitos = String(telefone ?? '').replace(/\D/g, '');
  if (digitos.length < 10) return null;
  return `https://wa.me/${digitos}?text=${encodeURIComponent(texto)}`;
}

/** Faixas de preço da busca da página (#291), em centavos; limite superior entra na faixa. */
export const FAIXAS_PRECO = [
  { valor: 'ate_300', rotulo: 'Até R$ 300 mil', min: 0, max: 30_000_000 },
  { valor: '300_600', rotulo: 'R$ 300 a 600 mil', min: 30_000_000, max: 60_000_000 },
  { valor: '600_1000', rotulo: 'R$ 600 mil a 1 milhão', min: 60_000_000, max: 100_000_000 },
  { valor: 'acima_1000', rotulo: 'Acima de R$ 1 milhão', min: 100_000_000, max: Infinity },
] as const;
export type FaixaPreco = (typeof FAIXAS_PRECO)[number]['valor'];

/** Filtros da busca da página pública (#291): só na memória do navegador do visitante. */
export interface FiltrosBusca {
  texto?: string;
  tipo?: string;
  bairro?: string;
  preco?: FaixaPreco;
  quartos?: 1 | 2 | 3 | 4;
}

/** O que a busca lê de um cartão da vitrine (o cartão da rota pública tem mais campos; nenhum novo). */
export interface CartaoBuscavel {
  codigo: string;
  titulo: string | null;
  tipo: string;
  preco_c: number | null;
  bairro: string | null;
  cidade: string | null;
  quartos: number | null;
}

/** Rótulo de cada tipo de imóvel no filtro "Tipo". */
export const ROTULO_TIPO_BUSCA: Record<string, string> = {
  casa: 'Casa',
  apartamento: 'Apartamento',
  lote: 'Lote',
  sala: 'Sala',
  loja: 'Loja',
  galpao: 'Galpão',
  rural: 'Rural',
  outro: 'Outro',
};

const semAcento = (s: string | null | undefined) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

/** Algum filtro escolhido (texto em branco não conta). */
export function temFiltro(f: FiltrosBusca): boolean {
  return !!(semAcento(f.texto) || f.tipo || f.bairro || f.preco || f.quartos);
}

/**
 * Filtra os cartões da página pelos filtros do visitante, combinados com "e". Sem filtro, a mesma lista,
 * na mesma ordem. Cartão sem preço sai quando há faixa; sem quartos, quando há filtro de quartos.
 */
export function filtrarCartoes<T extends CartaoBuscavel>(cartoes: T[], f: FiltrosBusca): T[] {
  if (!temFiltro(f)) return cartoes;
  const texto = semAcento(f.texto);
  const bairro = semAcento(f.bairro);
  const faixa = f.preco ? FAIXAS_PRECO.find((x) => x.valor === f.preco) : undefined;
  return cartoes.filter((c) => {
    if (texto && ![c.titulo, c.bairro, c.cidade, c.codigo].some((v) => semAcento(v).includes(texto))) return false;
    if (f.tipo && c.tipo !== f.tipo) return false;
    if (bairro && semAcento(c.bairro) !== bairro) return false;
    if (faixa) {
      if (typeof c.preco_c !== 'number' || !(c.preco_c > 0)) return false;
      if (!(c.preco_c > faixa.min && c.preco_c <= faixa.max)) return false;
    }
    if (f.quartos && !(typeof c.quartos === 'number' && c.quartos >= f.quartos)) return false;
    return true;
  });
}

/** Opções dos seletores, só com o que existe na lista: tipos (na ordem da lista de tipos) e bairros em ordem alfabética. */
export function opcoesDeFiltro(cartoes: CartaoBuscavel[]): { tipos: { valor: string; rotulo: string }[]; bairros: string[] } {
  const tipos = new Set(cartoes.map((c) => c.tipo));
  const bairros = new Map<string, string>();
  for (const c of cartoes) {
    const b = typeof c.bairro === 'string' ? c.bairro.trim() : '';
    if (b && !bairros.has(semAcento(b))) bairros.set(semAcento(b), b);
  }
  return {
    tipos: Object.keys(ROTULO_TIPO_BUSCA).filter((t) => tipos.has(t)).map((valor) => ({ valor, rotulo: ROTULO_TIPO_BUSCA[valor] })),
    bairros: [...bairros.values()].sort((a, b) => a.localeCompare(b, 'pt-BR')),
  };
}

// Números da Página por período (#451, plano da rodada 5 § 5.2): o mapa de horários e as fontes.

export const PERIODOS_NUMEROS = [7, 30, 90] as const;
/** Visitas lidas para o mapa e as fontes; acima disso valem as mais recentes (`truncado`). */
export const TETO_VISITAS_MAPA = 20000;
/** Abaixo disso no mapa, não há padrão a mostrar. */
export const MINIMO_VISITAS_PADRAO = 30;
export const DIAS_DO_MAPA = ['seg', 'ter', 'qua', 'qui', 'sex', 'sab', 'dom'] as const;
/** Faixas de três horas, das 6h às 24h; a madrugada (0h às 6h) fica fora da grade. */
export const FAIXAS_DO_MAPA = ['6h', '9h', '12h', '15h', '18h', '21h'] as const;
export const SEM_FONTE = 'Sem origem no link';
export const FRASE_POUCAS_VISITAS = 'Ainda há poucas visitas para ver um padrão.';

export interface MapaHorarios {
  linhas: string[];
  colunas: string[];
  /** `matriz[dia][faixa]`, na ordem de `linhas` e `colunas`. */
  matriz: number[][];
  /** Visitas lidas para o mapa, as da madrugada inclusive. */
  total: number;
  truncado: boolean;
  frase: string;
}

const NOMES_DOS_DIAS = ['segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado', 'domingo'];

/** A frase por regra: até dois dias com mais visitas no mapa e a faixa com mais visitas dentro deles. */
export function fraseDosHorarios(matriz: number[][]): string {
  const porDia = matriz.map((l) => l.reduce((s, n) => s + n, 0));
  if (porDia.reduce((s, n) => s + n, 0) < MINIMO_VISITAS_PADRAO) return FRASE_POUCAS_VISITAS;
  // Empate: o primeiro da semana (e a faixa mais cedo); os dias saem na ordem da semana.
  const citados = porDia
    .map((n, i) => [n, i])
    .filter(([n]) => n > 0)
    .sort((a, b) => b[0] - a[0] || a[1] - b[1])
    .slice(0, 2)
    .map(([, i]) => i)
    .sort((a, b) => a - b);
  const porFaixa = FAIXAS_DO_MAPA.map((_, c) => citados.reduce((s, i) => s + matriz[i][c], 0));
  const dias = citados.map((i) => NOMES_DOS_DIAS[i]);
  const inicio = 6 + 3 * porFaixa.indexOf(Math.max(...porFaixa));
  return `Suas visitas se concentram em ${dias.join(' e ')}, das ${inicio}h às ${inicio + 3}h.`;
}

/** Distribui as visitas nos dias e faixas do fuso da conta. */
export function mapaDeHorarios(instantes: (string | Date)[], fuso: string, truncado: boolean): MapaHorarios {
  const matriz = DIAS_DO_MAPA.map(() => FAIXAS_DO_MAPA.map(() => 0));
  // Uma conversão de fuso por quarto de hora (todo deslocamento é múltiplo de 15 min), não por visita.
  const celulas = new Map<number, [number, number] | null>();
  for (const instante of instantes) {
    const quarto = Math.floor(new Date(instante).getTime() / 900000);
    let celula = celulas.get(quarto);
    if (celula === undefined) {
      const hora = Number(horaNoFuso(new Date(instante), fuso).slice(0, 2)) % 24;
      celula = hora < 6 ? null : [(diaDaSemana(diaCivil(instante, fuso)) + 6) % 7, Math.floor((hora - 6) / 3)];
      celulas.set(quarto, celula);
    }
    if (celula) matriz[celula[0]][celula[1]]++;
  }
  return { linhas: [...DIAS_DO_MAPA], colunas: [...FAIXAS_DO_MAPA], matriz, total: instantes.length, truncado, frase: fraseDosHorarios(matriz) };
}

/** Visitas por fonte do link, da maior para a menor. */
export function visitasPorFonte(visitas: { fonte?: unknown }[]): { fonte: string; visitas: number }[] {
  const soma = new Map<string, number>();
  for (const v of visitas) {
    const fonte = typeof v.fonte === 'string' && v.fonte ? v.fonte : SEM_FONTE;
    soma.set(fonte, (soma.get(fonte) ?? 0) + 1);
  }
  return [...soma].map(([fonte, n]) => ({ fonte, visitas: n })).sort((a, b) => b.visitas - a.visitas || a.fonte.localeCompare(b.fonte));
}

export interface NumerosDoPeriodo {
  dias: (typeof PERIODOS_NUMEROS)[number];
  fuso: string;
  /** `null` enquanto a medição não foi ligada (nunca zero). */
  visitas: number | null;
  cliques_whatsapp: number | null;
  contatos: number;
  medindo_desde: string | null;
  /** `null` sem medição ligada. */
  horarios: MapaHorarios | null;
  fontes: { fonte: string; visitas: number }[];
}
