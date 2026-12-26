import { AVISO_CRECI } from './conta';
import { listaDeCaracteristicas } from './imoveis';

// Estúdio de Conteúdo (bloco 8a, spec 9.4, 10.5, D-74). Puro: formatos, objetivos, a validação da
// marca, os textos padrão (quando a IA não está disponível), o pedido à IA, a instrução para outra ferramenta
// e as checagens antes de aprovar. A plataforma não gera imagem (10.6): a arte é montada por modelo.

export const FORMATOS = ['post_1x1', 'post_4x5', 'carrossel', 'story'] as const;
export type Formato = (typeof FORMATOS)[number];
export const ROTULO_FORMATO: Record<Formato, string> = { post_1x1: 'Post quadrado', post_4x5: 'Post retrato', carrossel: 'Carrossel', story: 'Story' };
/** Tamanho em pixels de cada formato (padrão do Instagram). */
export const TAMANHO: Record<Formato, { largura: number; altura: number }> = {
  post_1x1: { largura: 1080, altura: 1080 },
  post_4x5: { largura: 1080, altura: 1350 },
  carrossel: { largura: 1080, altura: 1350 },
  story: { largura: 1080, altura: 1920 },
};
export const MAX_SLIDES = 5;

export const OBJETIVOS = ['novo_imovel', 'baixou_preco', 'vendido', 'visita_aberta', 'destaque'] as const;
export type Objetivo = (typeof OBJETIVOS)[number];
export const ROTULO_OBJETIVO: Record<Objetivo, string> = {
  novo_imovel: 'Novo imóvel',
  baixou_preco: 'Baixou o preço',
  vendido: 'Vendido',
  visita_aberta: 'Visita aberta',
  destaque: 'Destaque',
};
/**
 * Pedido do pacote (`/estudio/pacote`) quando o corretor não escreve nenhum: acompanha o objetivo, para a peça
 * de "Baixou o preço" não nascer com pedido de "lançamento" (#182, item 15).
 */
export function pedidoPadraoDoPacote(objetivo: Objetivo): string {
  return objetivo === 'novo_imovel' ? 'Pacote de lançamento do imóvel' : `Pacote · ${ROTULO_OBJETIVO[objetivo]}`;
}
/** Selo que a arte mostra no canto, por objetivo. */
export const SELO: Record<Objetivo, string | null> = { novo_imovel: 'NOVIDADE', baixou_preco: 'BAIXOU O PREÇO', vendido: 'VENDIDO', visita_aberta: 'VISITA ABERTA', destaque: null };

export const ESTILOS = ['moderno', 'classico', 'minimalista'] as const;
export const ESTADOS_PECA = ['rascunho', 'aprovada', 'agendada', 'publicando', 'publicada', 'rejeitada', 'erro'] as const;

type Resultado<T> = { ok: true; dados: T } | { ok: false; erros: string[] };
const HEX = /^#[0-9a-fA-F]{6}$/;

export interface DadosMarca {
  cor_primaria: string;
  cor_secundaria: string;
  estilo: string;
  assinatura: string | null;
  /** Tom de voz das artes (P13). Ausente no corpo: fica o gravado. */
  tom_voz?: TomVoz;
}

/** Tom de voz da marca (P13): usado nos textos das artes do Estúdio. */
export const TONS_VOZ = ['proximo', 'sofisticado', 'formal'] as const;
export type TomVoz = (typeof TONS_VOZ)[number];
export const ROTULO_TOM_VOZ: Record<TomVoz, { rotulo: string; explicacao: string }> = {
  proximo: { rotulo: 'Próximo e direto', explicacao: 'Fala como você fala com o cliente: frases curtas, você, sem jargão.' },
  sofisticado: { rotulo: 'Sofisticado', explicacao: 'Valoriza detalhes e acabamento, com vocabulário mais elaborado.' },
  formal: { rotulo: 'Formal', explicacao: 'Tratamento respeitoso e objetivo, sem gírias nem exclamações.' },
};

/** A marca até o corretor salvar a dele (os mesmos padrões de `marca_conta` no schema). */
export const MARCA_PADRAO = { cor_primaria: '#0b5394', cor_secundaria: '#f2b705', estilo: 'moderno', tom_voz: 'proximo' } as const;

export function validarMarca(corpo: Record<string, unknown>): Resultado<DadosMarca> {
  const erros: string[] = [];
  const cor = (v: unknown, nome: string) => {
    const t = typeof v === 'string' ? v.trim() : '';
    if (!HEX.test(t)) erros.push(`${nome}: use uma cor no formato #RRGGBB.`);
    return t.toLowerCase();
  };
  const primaria = cor(corpo.cor_primaria, 'Cor principal');
  const secundaria = cor(corpo.cor_secundaria, 'Cor de apoio');
  const estilo = (ESTILOS as readonly string[]).includes(corpo.estilo as string) ? (corpo.estilo as string) : null;
  if (!estilo) erros.push('Escolha um estilo.');
  const assinatura = typeof corpo.assinatura === 'string' ? corpo.assinatura.trim().slice(0, 60) || null : null;
  let tom: TomVoz | undefined;
  if (corpo.tom_voz !== undefined) {
    if ((TONS_VOZ as readonly unknown[]).includes(corpo.tom_voz)) tom = corpo.tom_voz as TomVoz;
    else erros.push('Escolha um tom de voz.');
  }
  if (erros.length) return { ok: false, erros };
  return { ok: true, dados: { cor_primaria: primaria, cor_secundaria: secundaria, estilo: estilo!, assinatura, ...(tom ? { tom_voz: tom } : {}) } };
}

/** Só o que pode aparecer num anúncio: nunca proprietário, comissão nem endereço além da preferência. */
export interface ImovelArte {
  codigo: string;
  titulo: string | null;
  tipo: string;
  preco_c: number | null;
  /** Só quando o preço caiu; sem ele a arte "Baixou o preço" não cita o valor de antes. */
  preco_anterior_c: number | null;
  bairro: string | null;
  cidade: string | null;
  quartos: number | null;
  suites: number | null;
  vagas: number | null;
  area_m2: number | null;
  caracteristicas: string[];
}

export function imovelParaArte(im: Record<string, any>): ImovelArte {
  const nivel = im.endereco_publico ?? 'bairro';
  return {
    codigo: im.codigo,
    titulo: im.titulo ?? null,
    tipo: im.tipo,
    preco_c: im.preco_c ?? null,
    preco_anterior_c: typeof im.preco_anterior_c === 'number' && typeof im.preco_c === 'number' && im.preco_anterior_c > im.preco_c ? im.preco_anterior_c : null,
    bairro: nivel === 'regiao' ? null : (im.bairro ?? null),
    cidade: im.cidade ?? null,
    quartos: im.quartos ?? null,
    suites: im.suites ?? null,
    vagas: im.vagas ?? null,
    area_m2: im.area_util_m2 ?? im.area_total_m2 ?? null,
    caracteristicas: listaDeCaracteristicas(im.caracteristicas, 12),
  };
}

/** "de R$ X por R$ Y" quando é "Baixou o preço" e há o preço anterior; senão só o preço atual (nunca inventa o "de"). */
export function textoPreco(im: ImovelArte | null, objetivo: Objetivo): string | null {
  if (!im?.preco_c || objetivo === 'vendido') return null;
  const atual = reaisCurto(im.preco_c);
  return objetivo === 'baixou_preco' && im.preco_anterior_c ? `de ${reaisCurto(im.preco_anterior_c)} por ${atual}` : atual;
}

export const reaisCurto = (c: number | null | undefined) => (c ? (c / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 }) : null);
const ROTULO_TIPO: Record<string, string> = { apartamento: 'Apartamento', casa: 'Casa', lote: 'Lote', sala: 'Sala', loja: 'Loja', galpao: 'Galpão', rural: 'Imóvel rural', outro: 'Imóvel' };

export interface TextosPeca {
  titulo: string;
  chamada: string;
  destaques: string[];
  legenda: string;
  hashtags: string[];
}

const hashtag = (s: string) => `#${s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9]/g, '').toLowerCase()}`;

/** Textos montados sem IA (a IA indisponível não para o Estúdio). */
export function textosPadrao(im: ImovelArte | null, objetivo: Objetivo, creci: string | null): TextosPeca {
  const tipo = im ? (ROTULO_TIPO[im.tipo] ?? 'Imóvel') : 'Imóveis';
  const onde = im ? [im.bairro, im.cidade].filter(Boolean).join(', ') : '';
  const destaques = im
    ? [im.area_m2 ? `${im.area_m2} m²` : null, im.quartos ? `${im.quartos} quarto${im.quartos > 1 ? 's' : ''}` : null, im.suites ? `${im.suites} suíte${im.suites > 1 ? 's' : ''}` : null, im.vagas ? `${im.vagas} vaga${im.vagas > 1 ? 's' : ''}` : null]
        .filter((x): x is string => !!x)
        .slice(0, 4)
    : [];
  const chamadas: Record<Objetivo, string> = {
    novo_imovel: 'Acabou de chegar. Agende sua visita.',
    baixou_preco: 'Preço novo. Vale conhecer agora.',
    vendido: 'Mais uma família realizada.',
    visita_aberta: 'Venha conhecer: visita aberta.',
    destaque: 'Fale comigo e agende sua visita.',
  };
  const titulo = (im?.titulo || `${tipo}${onde ? ` em ${onde}` : ''}`).slice(0, 70);
  const preco = im ? textoPreco(im, objetivo) : null;
  const legenda = [
    `${SELO[objetivo] ? `${SELO[objetivo]}: ` : ''}${titulo}.`,
    destaques.length ? destaques.join(' · ') + '.' : null,
    preco && objetivo !== 'vendido' ? `Valor: ${preco}.` : null,
    chamadas[objetivo],
    creci ? `CRECI ${creci}` : null,
  ]
    .filter(Boolean)
    .join('\n');
  const tags = ['imoveis', 'corretordeimoveis', im?.bairro, im?.cidade, im ? (ROTULO_TIPO[im.tipo] ?? '') : ''].filter((x): x is string => !!x).map(hashtag);
  return { titulo, chamada: chamadas[objetivo], destaques, legenda, hashtags: [...new Set(tags)].slice(0, 8) };
}

export const SCHEMA_PECA = {
  type: 'object',
  properties: {
    titulo: { type: 'string', default: '' },
    chamada: { type: 'string', default: '' },
    destaques: { type: 'array', items: { type: 'string' }, default: [] },
    legenda: { type: 'string', default: '' },
    hashtags: { type: 'array', items: { type: 'string' }, default: [] },
  },
};

export const INSTRUCAO_PECA =
  'Você escreve textos para uma peça de Instagram de um corretor de imóveis no Brasil, em português do Brasil. ' +
  'Use só os dados informados: não invente metragem, cômodos, itens, vizinhança, preço nem condições. ' +
  'Nunca cite endereço além do bairro e da cidade, proprietário, comissão ou dado de cliente. Sem linguagem discriminatória e sem promessas ' +
  '(como "valorização garantida"). Siga o pedido do corretor no tom. titulo: até 60 caracteres. chamada: até 80 caracteres. ' +
  'destaques: de 2 a 4 itens curtos (até 24 caracteres cada). legenda: de 300 a 900 caracteres, em parágrafos curtos, terminando com um convite para conversar. ' +
  'hashtags: de 4 a 8, sem o símbolo #, locais quando houver bairro ou cidade.';

/** O que a IA recebe: o pedido e só os dados públicos do imóvel. */
export function contextoPeca(pedido: string, im: ImovelArte | null, objetivo: Objetivo, formato: Formato, tom?: string | null): string {
  const t = tom && (TONS_VOZ as readonly string[]).includes(tom) ? ROTULO_TOM_VOZ[tom as TomVoz] : null;
  return [
    `Pedido do corretor: ${pedido.slice(0, 1000) || '(sem pedido, use o objetivo)'}`,
    t ? `Tom de voz da marca: ${t.rotulo}. ${t.explicacao}` : null,
    `Objetivo da peça: ${ROTULO_OBJETIVO[objetivo]}`,
    `Formato: ${ROTULO_FORMATO[formato]}`,
    im ? `Imóvel: ${ROTULO_TIPO[im.tipo] ?? 'Imóvel'}${im.titulo ? ` — ${im.titulo}` : ''}` : 'Peça institucional, sem imóvel.',
    im ? `Localização: ${[im.bairro, im.cidade].filter(Boolean).join(', ') || 'não informada'}` : null,
    textoPreco(im, objetivo) ? `Preço: ${textoPreco(im, objetivo)}` : null,
    im?.area_m2 ? `Área: ${im.area_m2} m²` : null,
    im?.quartos ? `Quartos: ${im.quartos}${im.suites ? ` (${im.suites} suíte${im.suites > 1 ? 's' : ''})` : ''}` : null,
    im?.vagas ? `Vagas: ${im.vagas}` : null,
    im?.caracteristicas.length ? `Diferenciais: ${im.caracteristicas.join(', ')}` : null,
  ]
    .filter(Boolean)
    .join('\n');
}

/** Resposta da IA validada pelo app: corta, limpa e completa com o padrão o que vier vazio. */
export function textosDaIa(bruto: Record<string, unknown>, padrao: TextosPeca): TextosPeca {
  const t = (v: unknown, limite: number) => (typeof v === 'string' ? v.trim().slice(0, limite) : '');
  const lista = (v: unknown, n: number, limite: number) => (Array.isArray(v) ? v.map((x) => t(x, limite)).filter(Boolean).slice(0, n) : []);
  const destaques = lista(bruto.destaques, 4, 24);
  const hashtags = lista(bruto.hashtags, 8, 40).map((h) => hashtag(h.replace(/^#/, ''))).filter((h) => h.length > 1);
  const tags = hashtags.length ? [...new Set(hashtags)] : padrao.hashtags;
  // A legenda cede o lugar das hashtags: juntas, como vão ao Instagram, cabem no limite.
  const cabe = LIMITE_LEGENDA - textoPublicado('x', tags.join(' ')).length + 1;
  return {
    titulo: t(bruto.titulo, 60) || padrao.titulo,
    chamada: t(bruto.chamada, 80) || padrao.chamada,
    destaques: destaques.length ? destaques : padrao.destaques,
    legenda: (t(bruto.legenda, 2000) || padrao.legenda).slice(0, cabe).trimEnd(),
    hashtags: tags,
  };
}

export interface MarcaPeca {
  nome: string;
  creci: string | null;
  cor_primaria: string;
  cor_secundaria: string;
  estilo: string;
  assinatura: string | null;
}

export const FERRAMENTAS = ['canva', 'claude_design', 'outra'] as const;
export type Ferramenta = (typeof FERRAMENTAS)[number];
/** Máximo de referências do corretor guardadas na marca (e listadas numa instrução). */
export const MAX_REFERENCIAS = 6;

/**
 * Onde a instrução vai e o link para abrir a ferramenta. O app não se conecta a nenhuma (D-74, D-86):
 * a escolha muda só o texto. Claude Design e "outra" não têm link: o corretor abre a ferramenta dele.
 */
export const FERRAMENTA: Record<Ferramenta, { rotulo: string; onde: string; abrir: string | null }> = {
  canva: { rotulo: 'Canva', onde: 'Cole no "O que vamos criar hoje?" do Canva IA.', abrir: 'https://www.canva.com/ai' },
  claude_design: { rotulo: 'Claude Design', onde: 'Cole como pedido no Claude Design e anexe as imagens na mesma mensagem.', abrir: null },
  outra: { rotulo: 'Outra ferramenta', onde: 'Cole na ferramenta de design que você usa (com IA ou não).', abrir: null },
};

/**
 * As ferramentas que a TELA oferece (#299, Estúdio simplificado): só o Canva IA (padrão) e "Outra
 * ferramenta". `claude_design` continua aceito pelo backend (`ferramentaValida`), sem opção na tela.
 */
export const FERRAMENTAS_NA_TELA: { valor: Ferramenta; rotulo: string }[] = [
  { valor: 'canva', rotulo: 'Canva IA' },
  { valor: 'outra', rotulo: 'Outra ferramenta' },
];

export const ferramentaValida =(v: unknown): Ferramenta => ((FERRAMENTAS as readonly string[]).includes(v as string) ? (v as Ferramenta) : 'canva');

/**
 * Descrição da arte (D-74, D-86, D-89, D-90, D-91): o texto que o corretor cola no Canva IA (ou em
 * outra ferramenta), em blocos fixos (o que é, texto da arte, fotos, slides, visual, referências, o
 * que não fazer). Mista: as instruções vão em inglês, que as ferramentas de IA seguem com mais
 * precisão, e o texto que aparece na arte vai em português do Brasil, entre aspas, para não ser
 * traduzido. As fotos e o logo vão anexados à parte; as referências entram por link.
 */
export function promptFerramenta(
  ferramenta: Ferramenta,
  p: { formato: Formato; objetivo: Objetivo; textos: TextosPeca; fotos: number; referencias?: string[]; logo?: boolean },
  marca: MarcaPeca,
  im: ImovelArte | null,
): string {
  const tam = TAMANHO[p.formato];
  const refs = p.referencias ?? [];
  const slides = Math.min(Math.max(p.fotos, 2), MAX_SLIDES);
  const peca = p.formato === 'carrossel' ? `Instagram carousel with ${slides} slides` : p.formato === 'story' ? 'Instagram story' : 'Instagram post';
  const preco = textoPreco(im, p.objetivo);
  const local = im ? [im.bairro, im.cidade].filter(Boolean).join(', ') : '';
  const rodape = [marca.nome, marca.creci ? `CRECI ${marca.creci}` : null, marca.assinatura].filter(Boolean).join(' · ');
  const item = (rotulo: string, valor: string | null | undefined) => (valor ? `- ${rotulo}: "${valor}"` : null);
  const linhas: (string | null)[] = [
    `${peca}, ${tam.largura} x ${tam.altura} px, for a real estate agent in Brazil.`,
    '',
    'TEXT ON THE ART (keep exactly as written, in Brazilian Portuguese; do not translate and do not add other text):',
    item('Badge', SELO[p.objetivo]),
    item('Title', p.textos.titulo),
    item('Highlights', p.textos.destaques.join(' · ')),
    item('Price', preco),
    item('Location', local),
    item('Call to action', p.textos.chamada),
    item('Footer', rodape),
    '',
    'PHOTOS:',
    !p.fotos
      ? '- There is no photo of the property: use a background with the brand colors and simple shapes, with no photo that looks like the property.'
      : p.formato === 'carrossel'
        ? `- Use the ${p.fotos} attached photos of the property, one per slide, in the order sent.`
        : p.fotos === 1
          ? '- Use the attached photo of the property as the main image.'
          : `- Use the first of the ${p.fotos} attached photos as the main image; the others only as support, if they fit.`,
    p.fotos ? '- Do not alter the photos: no furniture, rooms, views or finishes the property does not have.' : null,
  ];
  if (p.formato === 'carrossel') {
    linhas.push('', 'SLIDES:', '1. Cover: main photo, badge, title, price and location.');
    for (let i = 2; i < slides; i++) linhas.push(`${i}. One photo with one highlight in large type.`);
    linhas.push(`${slides}. Closing: call to action and footer in focus, with the logo.`);
  }
  linhas.push(
    '',
    'VISUAL:',
    `- ${ROTULO_ESTILO_EN[marca.estilo] ?? marca.estilo} style. Primary color ${marca.cor_primaria}, accent color ${marca.cor_secundaria}.`,
    '- Large title, easy to read on a phone; highlight the price; at most two fonts.',
    p.logo ? '- Place the attached logo in the bottom corner, without distortion.' : null,
    p.formato === 'story' ? "- Keep about 250 px free at the top and bottom (Instagram's button area)." : null,
    ferramenta === 'canva' ? null : `- Deliver the final art as JPG or PNG, exactly ${tam.largura} x ${tam.altura} px${p.formato === 'carrossel' ? ', one image per slide' : ''}.`,
  );
  if (refs.length) linhas.push('', 'STYLE REFERENCES (inspiration for composition and mood; do not copy their text, photos or brands):', ...refs.map((u, i) => `${i + 1}. ${u}`));
  linhas.push('', 'DO NOT:', '- Full address, third-party phone numbers, owner names or promises of appreciation.', '- Any text other than the one listed above.');
  return linhas.filter((l) => l !== null).join('\n');
}

const ROTULO_ESTILO_EN: Record<string, string> = { moderno: 'Modern', classico: 'Classic', minimalista: 'Minimalist' };

/** Limite da legenda no Instagram, contando as hashtags (mesmo separador da publicação). */
export const LIMITE_LEGENDA = 2200;

export const AVISO_CRECI_NAO_COUBE = 'O CRECI não coube na legenda (limite de 2.200 caracteres do Instagram): confira se ele está na arte.';

/**
 * Limites do que o corretor digita (#501). Acima deles a rota RECUSA, dizendo o tamanho: nada é cortado calado. O texto
 * gerado pela IA é o contrário: `textosDaIa` o ajusta antes de ele aparecer.
 */
export const LIMITE_TEXTO = { titulo: 80, chamada: 120, legenda: LIMITE_LEGENDA, hashtags: 600, destaque: 24, destaques: 4, pedido: 1000 } as const;
/** A partir de quantos caracteres (legenda mais hashtags) a tela mostra o contador. */
export const CONTADOR_A_PARTIR_DE = 2000;

const emNumero = (n: number) => n.toLocaleString('pt-BR');
const tamanho = (v: unknown) => (typeof v === 'string' ? v.trim().length : 0);
const passou = (oQue: string, n: number, limite: number, fim = 'e salve de novo') => `${oQue} ${emNumero(n)} caracteres e o limite é ${emNumero(limite)}. Tire ${emNumero(n - limite)} ${fim}.`;

/** Os textos digitados que passam do limite, uma frase por campo; vazio: cabem todos. Só olha o que veio no corpo. */
export function recusasDeTexto(c: { titulo?: unknown; chamada?: unknown; legenda?: unknown; hashtags?: unknown; destaques?: unknown; pedido?: unknown }): string[] {
  const r: string[] = [];
  const conferir = (oQue: string, v: unknown, limite: number) => {
    if (tamanho(v) > limite) r.push(passou(oQue, tamanho(v), limite));
  };
  conferir('O título tem', c.titulo, LIMITE_TEXTO.titulo);
  conferir('A chamada tem', c.chamada, LIMITE_TEXTO.chamada);
  conferir('A legenda tem', c.legenda, LIMITE_TEXTO.legenda);
  conferir('As hashtags têm', c.hashtags, LIMITE_TEXTO.hashtags);
  // Na Nova peça o botão é "Preparar a peça" e o campo de tema só existe no tema livre: a frase não cita campo.
  if (tamanho(c.pedido) > LIMITE_TEXTO.pedido) r.push(passou('O que você escreveu para a peça tem', tamanho(c.pedido), LIMITE_TEXTO.pedido, 'e prepare a peça de novo'));
  if (Array.isArray(c.destaques)) {
    const itens = c.destaques.map((d) => (typeof d === 'string' ? d.trim() : '')).filter(Boolean);
    if (itens.length > LIMITE_TEXTO.destaques) r.push(`São ${itens.length} destaques e o limite é ${LIMITE_TEXTO.destaques}. Junte ou tire e salve de novo.`);
    for (const d of itens) if (d.length > LIMITE_TEXTO.destaque) r.push(passou(`O destaque “${d}” tem`, d.length, LIMITE_TEXTO.destaque));
  }
  return r;
}

/**
 * O contador da legenda na Peça: `null` longe do limite. A conta é a do Instagram (legenda, linha em branco e hashtags).
 * `erro`: a legenda sozinha não salva, ou com as hashtags a peça não é aprovada.
 */
export function contadorDaLegenda(legenda: string, hashtags: string | null): { texto: string; erro: boolean } | null {
  const sozinha = legenda.trim().length;
  if (sozinha > LIMITE_LEGENDA) return { texto: passou('A legenda tem', sozinha, LIMITE_LEGENDA, 'para salvar'), erro: true };
  const total = textoPublicado(legenda.trim(), hashtags).length;
  if (total > LIMITE_LEGENDA) return { texto: passou('Com as hashtags são', total, LIMITE_LEGENDA, 'para aprovar'), erro: true };
  return total >= CONTADOR_A_PARTIR_DE ? { texto: `${emNumero(total)} de ${emNumero(LIMITE_LEGENDA)} caracteres${hashtags ? ', contando as hashtags' : ''}`, erro: false } : null;
}

/** Legenda e hashtags como vão ao Instagram: legenda, linha em branco, hashtags. */
export function textoPublicado(legenda: string | null, hashtags: string | null): string {
  return [legenda ?? '', hashtags ?? ''].filter(Boolean).join('\n\n');
}

/**
 * CRECI na legenda (10.5), só se couber (D-93): a arte pode vir sem ele, então a legenda o leva
 * quando há espaço. Se não couber no limite, a legenda fica como está e volta um aviso, nunca uma
 * pendência. Legenda que já cita o CRECI não ganha outro.
 */
export function legendaComCreci(legenda: string | null, hashtags: string | null, creci: string | null): { legenda: string; aviso: string | null } {
  const atual = legenda ?? '';
  if (!creci || atual.includes(creci)) return { legenda: atual, aviso: null };
  const com = [atual, `CRECI ${creci}`].filter(Boolean).join('\n\n');
  if (textoPublicado(com, hashtags).length > LIMITE_LEGENDA) return { legenda: atual, aviso: AVISO_CRECI_NAO_COUBE };
  return { legenda: com, aviso: null };
}

export interface Checagem {
  ok: boolean;
  pendencias: string[];
  /** Lembretes que não impedem aprovar nem publicar (D-89, D-93: o CRECI nunca trava nada). */
  avisos: string[];
}

/**
 * Checagens antes de aprovar (10.5): autorização vigente, arte pronta, legenda dentro do limite do
 * canal. O CRECI sem cadastro vira aviso, nunca pendência (D-89, D-93).
 */
export function checarPeca(p: { formato: string; legenda: string | null; hashtags: string | null; arquivos: number; objetivo: string }, ctx: { creci: string | null; imovel: boolean; autorizacaoVigente: boolean }): Checagem {
  const pendencias: string[] = [];
  const avisos: string[] = [];
  if (!ctx.creci) avisos.push(AVISO_CRECI);
  if (ctx.imovel && p.objetivo !== 'vendido' && !ctx.autorizacaoVigente) pendencias.push('O imóvel precisa de autorização de venda vigente para ser anunciado.');
  if (!p.arquivos) pendencias.push('Envie a arte feita no Canva (ou em outra ferramenta) antes de aprovar.');
  if (p.formato === 'carrossel' && p.arquivos === 1) pendencias.push('O carrossel precisa de pelo menos 2 imagens.');
  const total = textoPublicado(p.legenda, p.hashtags).length;
  if (total > LIMITE_LEGENDA) pendencias.push(`A legenda${p.hashtags ? ' com as hashtags' : ''} tem ${emNumero(total)} caracteres e o limite do Instagram é ${emNumero(LIMITE_LEGENDA)}. Tire ${emNumero(total - LIMITE_LEGENDA)} do texto e salve antes de aprovar.`);
  if ((p.hashtags ?? '').split(/\s+/).filter((h) => h.startsWith('#')).length > 30) pendencias.push('Mais de 30 hashtags (limite do Instagram).');
  return { ok: !pendencias.length, pendencias, avisos };
}

// ---------- Campanha automática da peça (#365, B5) ----------

/** Legenda de todo número que sai do link da peça: só conta quem chegou por ele (o alcance no Instagram não é guardado). */
export const LEGENDA_LINK_DA_PECA = 'pelo link da peça';
/** Frase quando a peça não tem Página publicada para receber o link. */
export const MOTIVO_SEM_PAGINA = 'Publique a sua Página para ter o link';
/** `utm_medium` dos links do Estúdio. */
export const MEIO_ESTUDIO = 'estudio';

/**
 * Campanha da peça: `peca-<id>`. Estável (só o id da peça, nunca o título nem o texto, que o corretor edita),
 * curta, única na conta e sem dado pessoal. `null` para id que não é inteiro positivo.
 */
export function campanhaDaPeca(pecaId: unknown): string | null {
  const n = typeof pecaId === 'number' ? pecaId : typeof pecaId === 'string' && /^\d{1,12}$/.test(pecaId) ? Number(pecaId) : NaN;
  return Number.isSafeInteger(n) && n > 0 ? `peca-${n}` : null;
}

/** O id da peça de uma campanha `peca-<id>`; `null` para qualquer outro texto. */
export function pecaDaCampanha(campanha: unknown): number | null {
  const m = typeof campanha === 'string' ? /^peca-([1-9]\d{0,11})$/.exec(campanha) : null;
  return m && Number(m[1]) > 0 ? Number(m[1]) : null;
}

/**
 * Link da peça: a Página do corretor (ou a ficha do imóvel da peça, com `i=<código>`) com `utm_source=instagram`,
 * `utm_medium=estudio` e `utm_campaign=peca-<id>`. Sem endereço de Página publicada ou sem peça válida, `link: null`
 * com o motivo em frase (nunca um link quebrado). O link leva só o endereço público da Página, o código público do
 * imóvel e o código da peça: nenhum dado pessoal nem outro id interno. `base` é a origem pública da instância
 * (vazia quando a instância não tem URL pública: o caminho sai relativo, como o da tela Página).
 */
export function linkDaPeca(o: { base: string; endereco: string | null; imovelCodigo?: string | null; pecaId: unknown }): { link: string | null; motivo: string | null } {
  const campanha = campanhaDaPeca(o.pecaId);
  if (!o.endereco || !campanha) return { link: null, motivo: MOTIVO_SEM_PAGINA };
  const q = [`c=${encodeURIComponent(o.endereco)}`];
  if (o.imovelCodigo) q.push(`i=${encodeURIComponent(o.imovelCodigo)}`);
  q.push('utm_source=instagram', `utm_medium=${MEIO_ESTUDIO}`, `utm_campaign=${campanha}`);
  return { link: `${o.base}/portal_corretor/p?${q.join('&')}`, motivo: null };
}
