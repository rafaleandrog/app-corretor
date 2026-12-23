// Imóvel por link (R5-N4, D-169; plano da rodada 5, § 5.4): a parte pura da leitura de um anúncio.
// Aqui moram a conferência do endereço que o corretor colou (contra rede interna; o limite está em `lerPagina`) e a
// extração do texto da página. Quem resolve o nome e busca a página é `backend/link-anuncio.ts`.
// Nada do que a página traz é executado: é só texto, lido numa passada (a página é de estranhos, e
// expressão regular com volta em 1,5 MB hostil travaria o processo).

export const MAX_ENDERECO = 2048;
export const MAX_TEXTO_PAGINA = 8000;
/** Dos 8.000 caracteres, até quanto os dados estruturados podem ocupar (o corpo fica com o resto). */
const MAX_ESTRUTURADOS = 3000;

/** Terminações que só existem em rede interna ou local. */
const SUFIXOS_INTERNOS = ['localhost', 'local', 'internal', 'intranet', 'lan', 'home', 'corp', 'private', 'home.arpa', 'test', 'invalid', 'example', 'onion'];

/**
 * O endereço pode ser lido? Só `https`, na porta 443, sem usuário e senha, com nome de site público
 * (nunca IP escrito à mão, em nenhuma grafia). Vale para o que o corretor colou e para cada
 * redirecionamento. Não resolve o nome: isso é `ipPublico` sobre cada resposta do DNS.
 */
export function enderecoPermitido(texto: unknown, base?: URL): URL | null {
  if (typeof texto !== 'string' || !texto.trim() || texto.length > MAX_ENDERECO) return null;
  let u: URL;
  try {
    u = new URL(texto.trim(), base);
  } catch {
    return null;
  }
  // `new URL` já escreve a porta padrão como vazia e o IPv4 em decimal, hexa, octal ou curto como `a.b.c.d`.
  if (u.protocol !== 'https:' || u.port !== '' || u.username || u.password) return null;
  const nome = u.hostname.replace(/\.$/, '');
  if (nome.startsWith('[') || /^[\d.]+$/.test(nome)) return null;
  if (!nome.includes('.')) return null;
  if (SUFIXOS_INTERNOS.some((s) => nome === s || nome.endsWith(`.${s}`))) return null;
  u.hash = '';
  return u;
}

/** Faixas IPv4 que não são internet pública: internas, locais, reservadas, de documentação e multicast. */
const IPV4_FORA: [string, number][] = [
  ['0.0.0.0', 8],
  ['10.0.0.0', 8],
  ['100.64.0.0', 10],
  ['127.0.0.0', 8],
  ['169.254.0.0', 16], // inclui o endereço de metadados das nuvens
  ['172.16.0.0', 12],
  ['192.0.0.0', 24],
  ['192.0.2.0', 24],
  ['192.88.99.0', 24],
  ['192.168.0.0', 16],
  ['198.18.0.0', 15],
  ['198.51.100.0', 24],
  ['203.0.113.0', 24],
  ['224.0.0.0', 3], // multicast, reservado e broadcast
];

function numeroIpv4(ip: string): number | null {
  const m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(ip);
  if (!m) return null;
  const partes = m.slice(1).map(Number);
  return partes.some((p) => p > 255) ? null : partes.reduce((n, p) => n * 256 + p, 0);
}

/**
 * O IP (como o DNS devolve) é da internet pública? Na dúvida, não. No IPv6 só passa o que hoje é
 * distribuído ao público (`2000::/3`), menos as faixas especiais e as que embutem um IPv4 (6to4,
 * Teredo): `::1`, `fc00::/7`, `fe80::/10`, `::ffff:10.0.0.1` e `64:ff9b::/96` já ficam de fora.
 */
export function ipPublico(ip: string): boolean {
  const v4 = numeroIpv4(ip);
  if (v4 !== null) return !IPV4_FORA.some(([rede, bits]) => Math.floor(v4 / 2 ** (32 - bits)) === Math.floor(numeroIpv4(rede)! / 2 ** (32 - bits)));
  const m = /^([0-9a-f]{4}):([0-9a-f]{0,4}):[0-9a-f:]*$/i.exec(ip);
  if (!m) return false;
  const [a, b] = [parseInt(m[1], 16), parseInt(m[2] || '0', 16)];
  if (a < 0x2000 || a > 0x3fff) return false;
  if (a === 0x2001 && (b < 0x200 || b === 0xdb8)) return false; // especiais (Teredo, ORCHID) e documentação
  if (a === 0x2002) return false; // 6to4
  if (a === 0x3fff && b < 0x1000) return false; // documentação
  return true;
}

// ---------- Texto da página ----------

const ACENTOS: Record<string, string> = { acute: '\u0301', grave: '\u0300', circ: '\u0302', tilde: '\u0303', uml: '\u0308', cedil: '\u0327' };
const ENTIDADES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', sup2: '²', deg: '°', ordm: 'º', ordf: 'ª', ndash: '–', mdash: '—', middot: '·', bull: '•', hellip: '…' };

function semEntidades(s: string): string {
  return s.replace(/&(#x[0-9a-f]{1,6}|#\d{1,7}|[a-z]{2,8}\d?);/gi, (tudo, e: string) => {
    if (e[0] === '#') {
      const n = /^#x/i.test(e) ? parseInt(e.slice(2), 16) : Number(e.slice(1));
      return n >= 32 && n <= 0x10ffff && !(n >= 0xd800 && n <= 0xdfff) ? String.fromCodePoint(n) : ' ';
    }
    const letra = /^([a-z])(acute|grave|circ|tilde|uml|cedil)$/i.exec(e);
    return letra ? (letra[1] + ACENTOS[letra[2].toLowerCase()]).normalize('NFC') : ENTIDADES[e.toLowerCase()] ?? tudo;
  });
}

/** Uma linha limpa: entidades trocadas, sem caractere de controle, espaços juntos. */
const limpo = (s: string) =>
  semEntidades(s)
    .replace(/[\u0000-\u001f\u007f\s]+/g, ' ')
    .trim();

const ESPACO = /\s/;

/** Atributos da marca a partir de `i` (logo depois do nome) e onde ela termina. Uma passada só. */
function lerAtributos(html: string, i: number): { atributos: Record<string, string>; fim: number } {
  const atributos: Record<string, string> = {};
  const n = html.length;
  while (i < n) {
    while (i < n && (ESPACO.test(html[i]) || html[i] === '/')) i++;
    if (i >= n) break;
    if (html[i] === '>') return { atributos, fim: i + 1 };
    const inicio = i++;
    while (i < n && html[i] !== '=' && html[i] !== '>' && html[i] !== '/' && !ESPACO.test(html[i])) i++;
    const nome = html.slice(inicio, Math.min(i, inicio + 40)).toLowerCase();
    while (i < n && ESPACO.test(html[i])) i++;
    let valor = '';
    if (html[i] === '=') {
      i++;
      while (i < n && ESPACO.test(html[i])) i++;
      const aspa = html[i];
      if (aspa === '"' || aspa === "'") {
        const f = html.indexOf(aspa, i + 1);
        valor = html.slice(i + 1, f < 0 ? n : f);
        i = f < 0 ? n : f + 1;
      } else {
        const v = i;
        while (i < n && html[i] !== '>' && !ESPACO.test(html[i])) i++;
        valor = html.slice(v, i);
      }
    }
    if (!Object.hasOwn(atributos, nome)) atributos[nome] = valor;
  }
  return { atributos, fim: n };
}

/** Marcas cujo conteúdo não é texto do anúncio: pula até o fechamento. */
const SEM_TEXTO: Record<string, RegExp> = Object.fromEntries(['script', 'style', 'noscript', 'template', 'svg', 'iframe', 'title', 'textarea', 'select'].map((t) => [t, new RegExp(`</${t}`, 'gi')]));
const BLOCO = new Set('address article aside br dd div dl dt fieldset figcaption figure footer form h1 h2 h3 h4 h5 h6 header hr li main nav ol p section table td th tr ul'.split(' '));

/** Tipos do JSON-LD que falam do site ou da imobiliária, não do imóvel. */
const TIPOS_DO_SITE = /^(Organization|RealEstateAgent|LocalBusiness|Corporation|Person|WebSite|SearchAction|ImageObject|VideoObject)$/;
/** Campos do JSON-LD que são pessoa, contato, imagem ou endereço de internet: não vão para a IA. */
const CAMPOS_FORA = /^(@context|@id|url|sameAs|image|images|photo|photos|logo|thumbnail|thumbnailUrl|contentUrl|telephone|faxNumber|email|contactPoint|author|creator|publisher|seller|agent|broker|provider|offeredBy|potentialAction)$/i;

/** Metas de Open Graph de contato ou de quem anuncia (o código do anúncio, `retailer_item_id`, fica). */
const METAS_FORA = /phone|fax|e-?mail|contact|whatsapp|seller|vendor|brand|store(?!y)|retailer(?!_item_id|_group_id)/;

/** Os dados estruturados em linhas `campo: valor`, dentro do espaço que sobra. */
function linhasDoJson(v: unknown, campo: string, saida: string[], espaco: { resta: number }, fundo = 0): void {
  if (espaco.resta <= 0 || fundo > 8 || v === null || v === undefined) return;
  if (Array.isArray(v)) {
    for (const x of v) {
      if (espaco.resta <= 0) return;
      linhasDoJson(x, campo, saida, espaco, fundo + 1);
    }
    return;
  }
  if (typeof v === 'object') {
    const tipos = [(v as Record<string, unknown>)['@type']].flat();
    if (tipos.some((t) => typeof t === 'string' && TIPOS_DO_SITE.test(t))) return;
    for (const [k, x] of Object.entries(v)) if (!CAMPOS_FORA.test(k)) linhasDoJson(x, k === '@graph' ? campo : k, saida, espaco, fundo + 1);
    return;
  }
  const linha = `${limpo(campo).slice(0, 60)}: ${limpo(String(v).slice(0, 4000)).slice(0, 1500)}`.slice(0, espaco.resta);
  saida.push(linha);
  espaco.resta -= linha.length + 1;
}

/**
 * O texto do anúncio, até 8.000 caracteres: título, descrição, dados estruturados (JSON-LD e Open
 * Graph) e o corpo sem as marcas, nesta ordem. Vazio quando a página não tem texto (só programa).
 */
export function textoDaPagina(html: string): string {
  const n = html.length;
  let titulo = '';
  const metas: Record<string, string> = {};
  const jsons: string[] = [];
  const corpo: string[] = [];
  let tamanho = 0;
  const guardar = (s: string) => {
    if (tamanho >= MAX_TEXTO_PAGINA * 4) return;
    const p = s.slice(0, MAX_TEXTO_PAGINA * 4 - tamanho);
    corpo.push(p);
    // Só espaço (o recuo do HTML) não gasta o teto do corpo.
    tamanho += p.trim().length;
  };
  const nomeDaMarca = /\/?[a-z][a-z0-9:-]{0,30}/iy;
  let i = 0;
  while (i < n) {
    const abre = html.indexOf('<', i);
    guardar(html.slice(i, abre < 0 ? n : abre));
    if (abre < 0) break;
    if (html.startsWith('<!--', abre)) {
      const f = html.indexOf('-->', abre + 4);
      i = f < 0 ? n : f + 3;
      continue;
    }
    nomeDaMarca.lastIndex = abre + 1;
    const m = nomeDaMarca.exec(html);
    if (!m) {
      // `<!doctype`, `<?xml` vão até o `>`; um `<` solto no texto é só texto.
      const outra = html[abre + 1] === '!' || html[abre + 1] === '?';
      if (!outra) guardar('<');
      const f = outra ? html.indexOf('>', abre) : abre;
      i = f < 0 ? n : f + 1;
      continue;
    }
    const nome = m[0].toLowerCase();
    const { atributos, fim } = lerAtributos(html, nomeDaMarca.lastIndex);
    i = fim;
    guardar(BLOCO.has(nome.replace('/', '')) ? '\n' : ' ');
    if (nome === 'meta') {
      const chave = (atributos.property || atributos.name || '').toLowerCase();
      if (chave && atributos.content && !Object.hasOwn(metas, chave)) metas[chave] = limpo(atributos.content.slice(0, 4000));
      continue;
    }
    if (!Object.hasOwn(SEM_TEXTO, nome)) continue;
    const fecha = SEM_TEXTO[nome];
    fecha.lastIndex = i;
    const f = fecha.exec(html)?.index ?? n;
    if (nome === 'title' && !titulo) titulo = limpo(html.slice(i, Math.min(f, i + 1000)));
    if (nome === 'script' && f < n && /^application\/ld\+json/i.test((atributos.type ?? '').trim())) jsons.push(html.slice(i, f));
    i = f;
  }

  const estruturados: string[] = [];
  const espaco = { resta: MAX_ESTRUTURADOS };
  for (const j of jsons) {
    if (espaco.resta <= 0) break;
    try {
      linhasDoJson(JSON.parse(j), 'dado', estruturados, espaco);
    } catch {
      // Dado estruturado quebrado: a página ainda tem o título, a descrição e o corpo.
    }
  }
  const og = Object.entries(metas)
    .filter(([k]) => /^(og|product|place|geo):/.test(k) && !/(image|video|audio|url|:type$|locale$|site_name|:title$|:description$)/.test(k) && !METAS_FORA.test(k))
    .slice(0, 20)
    .map(([k, v]) => `${k.slice(0, 60)}: ${v.slice(0, 200)}`);
  const linhas = [...new Set(semEntidades(corpo.join('')).split('\n').map(limpo).filter(Boolean))].join('\n');
  const partes = [...new Set([titulo, metas['og:title'], metas.description, metas['og:description']])].filter(Boolean).map((s) => s!.slice(0, 1200));
  return [...partes, ...estruturados, ...og, linhas].filter(Boolean).join('\n').slice(0, MAX_TEXTO_PAGINA).trim();
}
