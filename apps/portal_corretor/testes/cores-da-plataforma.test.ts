import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, sep } from 'node:path';
import ts from 'typescript';

// Cores só da plataforma (D-173, R5-02): a área autenticada não tem cor própria nem tema próprio; a única
// identidade autoral em cor é a das páginas públicas (`frontend/publico/`, modelo Miami). Este teste lê o
// código-fonte de `frontend/` fora de `frontend/publico/` e falha com cor literal, `style=` com cor ou
// `@font-face`, e confere que o manifesto não declara `"tema"`. Comentários não contam.

type Tipo = 'cor literal' | 'nome de cor' | 'style= com cor' | '@font-face';
interface Achado { tipo: Tipo; linha: number; trecho: string }

/** Exceções nomeadas: arquivo, tipo, a linha que cobre e o motivo. Exceção sem uso também falha. */
const EXCECOES: { arquivo: string; tipo: Tipo; linha: RegExp; motivo: string }[] = [
  {
    arquivo: 'frontend/telas/escolha-tema.ts',
    tipo: 'nome de cor',
    linha: /^\.miami\b|^background: linear-gradient\(90deg, color-mix\(/,
    motivo: 'miniatura do modelo Miami: mostra a paleta fixa da página pública, não o tema (spec 11.9, registro da P09)',
  },
  {
    arquivo: 'frontend/telas/escolha-tema.ts',
    tipo: 'style= com cor',
    linha: /style="--acento: \$\{acento\}; --acento-solido: \$\{acentoSolido\}"/,
    motivo: 'entrega às miniaturas a cor da marca do corretor (hexadecimal conferido) ou o token primário (spec 11.9)',
  },
];

const NOMES = ('aliceblue antiquewhite aqua aquamarine azure beige bisque black blanchedalmond blue blueviolet brown burlywood ' +
  'cadetblue chartreuse chocolate coral cornflowerblue cornsilk crimson cyan darkblue darkcyan darkgoldenrod darkgray ' +
  'darkgreen darkgrey darkkhaki darkmagenta darkolivegreen darkorange darkorchid darkred darksalmon darkseagreen ' +
  'darkslateblue darkslategray darkslategrey darkturquoise darkviolet deeppink deepskyblue dimgray dimgrey dodgerblue ' +
  'firebrick floralwhite forestgreen fuchsia gainsboro ghostwhite gold goldenrod gray green greenyellow grey honeydew ' +
  'hotpink indianred indigo ivory khaki lavender lavenderblush lawngreen lemonchiffon lightblue lightcoral lightcyan ' +
  'lightgoldenrodyellow lightgray lightgreen lightgrey lightpink lightsalmon lightseagreen lightskyblue lightslategray ' +
  'lightslategrey lightsteelblue lightyellow lime limegreen linen magenta maroon mediumaquamarine mediumblue ' +
  'mediumorchid mediumpurple mediumseagreen mediumslateblue mediumspringgreen mediumturquoise mediumvioletred ' +
  'midnightblue mintcream mistyrose moccasin navajowhite navy oldlace olive olivedrab orange orangered orchid ' +
  'palegoldenrod palegreen paleturquoise palevioletred papayawhip peachpuff peru pink plum powderblue purple ' +
  'rebeccapurple red rosybrown royalblue saddlebrown salmon sandybrown seagreen seashell sienna silver skyblue ' +
  'slateblue slategray slategrey snow springgreen steelblue tan teal thistle tomato turquoise violet wheat white ' +
  'whitesmoke yellow yellowgreen').split(' ');

const HEX = /(?<![&\w])#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})(?![\w-])/g;
// Em `color()` exige o espaço de cor, para não acusar uma função TypeScript chamada `color`.
const FUNCAO = /(?<![-\w.])(?:(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch)\s*\(|color\(\s*(?=(?:from|srgb(?:-linear)?|display-p3|a98-rgb|prophoto-rgb|rec2020|xyz(?:-d50|-d65)?|--[\w-]+)\s))/gi;
// Propriedades de cor, ou que contêm cor, em kebab-case ou camelCase (o `-?` e o `i` cobrem as duas).
const NOMES_DE_PROPRIEDADE = [
  '--[\\w-]+',
  '[\\w-]*color',
  'background(?:-?(?:image|color))?',
  'border(?:-?(?:top|right|bottom|left|block|inline))?(?:-?(?:start|end))?(?:-?image)?',
  '(?:-?webkit-?)?(?:text-?stroke|mask(?:-?image)?|(?:backdrop-?)?filter)',
  'outline', 'fill', 'stroke', '(?:box|text)-?shadow', 'text-?decoration', 'column-?rule',
].join('|');
// Em CSS, atributo (`fill="red"`), objeto (`color: 'red'`, `'background-color': 'red'`) ou acesso
// (`.style.color = 'red'`, `.style['color'] = 'red'`).
const PROPRIEDADE = new RegExp(
  `(?<![-\\w])(?:${NOMES_DE_PROPRIEDADE})(?:["']\\]?)?\\s*[:=](?!=)\\s*["']?((?:\\$\\{[^}]*\\}|[^;{}"'\`<>])*)`, 'gi');
const NOME = new RegExp(`(?<![-\\w.])(?:${NOMES.join('|')})(?![-\\w])`, 'i');
// `style=` em qualquer forma; só passa o valor fixo que não toca em cor.
const STYLE = /(?<![-\w])style(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|(\$\{))|=([^\s"'`<>=$][^\s<>`]*))/g;
const COR_NO_STYLE = /color|background|border|outline|shadow|fill|stroke|--|\$\{/i;
const STYLE_POR_CODIGO = /\.style(?:\.|\[\s*['"])(?:[\w-]*color|background\w*|border\w*|outline\w*|boxShadow|fill|stroke|cssText|setProperty)\b|setAttribute\(\s*['"]style['"]/gi;
const FONTE = /@font-face|\bnew\s+FontFace\s*\(/gi;
/** `#123` só de dígitos no texto da tela é número (pedido, proposta), não cor. */
const SO_DIGITOS = /^#\d+$/;
/** O que não é texto num `html`…``: o bloco `<style>` e as marcas, com seus atributos. */
const MARCA = /<style\b[\s\S]*?<\/style>|<\/?[a-z](?:"[^"]*"|'[^']*'|[^"'<>])*>/gi;

/**
 * Troca por espaços os comentários de TypeScript e os de dentro de `css`…`` e `html`…``, sem mudar as linhas,
 * e diz quais faixas são texto de tela em `html`…`` e `svg`…``.
 */
function preparar(nome: string, texto: string): { codigo: string; textos: [number, number][] } {
  const fonte = ts.createSourceFile(nome, texto, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
  const faixas: [number, number][] = [];
  const modelos: ts.TemplateLiteral[] = [];
  const visitar = (no: ts.Node) => {
    for (const c of [...(ts.getLeadingCommentRanges(texto, no.pos) ?? []), ...(ts.getTrailingCommentRanges(texto, no.end) ?? [])]) faixas.push([c.pos, c.end]);
    if (ts.isTaggedTemplateExpression(no) && ts.isIdentifier(no.tag) && ['css', 'html', 'svg'].includes(no.tag.text)) {
      const inicio = no.template.getStart(fonte);
      const comentario = no.tag.text === 'css' ? /\/\*[\s\S]*?\*\//g : /<!--[\s\S]*?-->/g;
      for (const m of texto.slice(inicio, no.template.end).matchAll(comentario)) faixas.push([inicio + m.index, inicio + m.index + m[0].length]);
      if (no.tag.text !== 'css') modelos.push(no.template);
    }
    for (const filho of no.getChildren(fonte)) visitar(filho);
  };
  visitar(fonte);
  const letras = texto.split('');
  for (const [de, ate] of faixas) for (let i = de; i < ate; i++) if (letras[i] !== '\n') letras[i] = ' ';
  const codigo = letras.join('');
  const textos: [number, number][] = [];
  for (const modelo of modelos) {
    const inicio = modelo.getStart(fonte);
    const parte = codigo.slice(inicio, modelo.end).split('');
    // As expressões `${…}` saem da conta: o que há nelas é código, não texto.
    const expressoes = ts.isTemplateExpression(modelo) ? modelo.templateSpans.map((s) => s.expression) : [];
    for (const e of expressoes) parte.fill('_', e.pos - inicio, e.end - inicio);
    const fixo = parte.join('');
    let de = 0;
    const juntar = (ate: number) => {
      let desde = inicio + de;
      for (const e of expressoes) {
        if (e.end <= desde || e.pos >= inicio + ate) continue;
        textos.push([desde, e.pos]);
        desde = e.end;
      }
      textos.push([desde, inicio + ate]);
    };
    for (const m of fixo.matchAll(MARCA)) {
      juntar(m.index);
      de = m.index + m[0].length;
    }
    juntar(fixo.length);
  }
  return { codigo, textos };
}

function achar(nome: string, texto: string): Achado[] {
  const { codigo, textos } = preparar(nome, texto);
  const linhas = texto.split('\n');
  const achados: Achado[] = [];
  const marcar = (tipo: Tipo, posicao: number) => {
    const linha = codigo.slice(0, posicao).split('\n').length;
    achados.push({ tipo, linha, trecho: linhas[linha - 1].trim() });
  };
  for (const m of codigo.matchAll(HEX)) {
    if (SO_DIGITOS.test(m[0]) && textos.some(([de, ate]) => m.index >= de && m.index < ate)) continue;
    marcar('cor literal', m.index);
  }
  for (const m of codigo.matchAll(FUNCAO)) marcar('cor literal', m.index);
  for (const m of codigo.matchAll(PROPRIEDADE)) if (NOME.test(m[1])) marcar('nome de cor', m.index);
  for (const m of codigo.matchAll(STYLE)) if (m[3] || COR_NO_STYLE.test(m[1] ?? m[2] ?? m[4])) marcar('style= com cor', m.index);
  for (const m of codigo.matchAll(STYLE_POR_CODIGO)) marcar('style= com cor', m.index);
  for (const m of codigo.matchAll(FONTE)) marcar('@font-face', m.index);
  return achados;
}

function arquivos(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    if (statSync(p).isDirectory()) return p === join('frontend', 'publico') ? [] : arquivos(p);
    return /\.(ts|css|html|svg)$/.test(n) ? [p] : []; // só fonte: o build deixa o `index.js` gerado aqui
  });
}

test('a área autenticada não tem cor literal, style= com cor nem fonte própria (D-173)', () => {
  const erros: string[] = [];
  const usadas = new Set<number>();
  for (const p of arquivos('frontend')) {
    const nome = p.split(sep).join('/');
    for (const a of achar(nome, readFileSync(p, 'utf8'))) {
      const i = EXCECOES.findIndex((e) => e.arquivo === nome && e.tipo === a.tipo && e.linha.test(a.trecho));
      if (i >= 0) usadas.add(i);
      else erros.push(`${nome}:${a.linha}: ${a.tipo}: ${a.trecho}`);
    }
  }
  assert.deepEqual(erros, [], `use os tokens da plataforma (var(--cor-…)); cor própria só em frontend/publico/:\n${erros.join('\n')}`);
  const sobrando = EXCECOES.filter((_, i) => !usadas.has(i)).map((e) => `${e.arquivo}: ${e.tipo}`);
  assert.deepEqual(sobrando, [], 'exceção sem uso: tire da lista EXCECOES');
});

test('o manifesto não declara tema de app (D-173)', () => {
  const manifesto = JSON.parse(readFileSync('manifesto.json', 'utf8')) as Record<string, unknown>;
  assert.ok(!('tema' in manifesto), 'manifesto.json não pode ter o campo "tema"');
});

test('a trava pega as formas de cor própria, diz a linha e deixa token e comentário passarem', () => {
  const css = (regra: string) => `const s = css\`\n  ${regra}\n\`;`;
  const proibidos: [string, Tipo][] = [
    [css('.a { color: #fff; }'), 'cor literal'],
    [css('.a { color: #1f3a5f; }'), 'cor literal'],
    [css('.a { color: rgb(0 0 0); }'), 'cor literal'],
    [css('.a { color: rgba(0, 0, 0, .5); }'), 'cor literal'],
    [css('.a { color: hsl(0 0% 0%); }'), 'cor literal'],
    [css('.a { color: hsla(0, 0%, 0%, 1); }'), 'cor literal'],
    [css('.a { color: red; }'), 'nome de cor'],
    [css('.a { border: 1px solid black; }'), 'nome de cor'],
    [css('.a { background:\n linear-gradient(var(--cor-borda), white); }'), 'nome de cor'],
    ["const h = html`<path fill=\"gold\"></path>`;", 'nome de cor'],
    ["el.style.color = 'red';", 'style= com cor'],
    ["const h = html`<p style=\"color: var(--cor-texto)\">x</p>`;", 'style= com cor'],
    ['const h = html`<p style=${estilo}>x</p>`;', 'style= com cor'],
    [css('@font-face { font-family: x; }'), '@font-face'],
    ["new FontFace('x', 'url(x)');", '@font-face'],
    [css('.a { color: color(display-p3 1 0 0); }'), 'cor literal'],
    [css('.a { color: #123; }'), 'cor literal'],
    [css('.a { color: var(--cor-x, #fff); }'), 'cor literal'],
    ["const h = html`<path fill=\"#fff\"></path>`;", 'cor literal'],
    ["const h = html`<path fill=\"#000\"></path>`;", 'cor literal'],
    ["const h = html`<style>.a { color: #000; }</style>`;", 'cor literal'],
    ["const h = html`<p>${x ? '#000' : ''}</p>`;", 'cor literal'],
    ["const COR = '#1f3a5f';", 'cor literal'],
    ["const COR = '#fff';", 'cor literal'],
    ...[
      'border-inline-start: 1px solid red', 'border-block-end: 1px solid red', 'border-inline-end-color: red',
      'border-image: linear-gradient(red, blue) 1', 'text-decoration: underline red', 'column-rule: 1px solid red',
      'filter: drop-shadow(0 0 2px black)', 'backdrop-filter: drop-shadow(0 0 2px black)',
      '-webkit-text-stroke: 1px white', 'mask: linear-gradient(black, transparent)',
      'mask-image: linear-gradient(black, transparent)', '-webkit-mask: linear-gradient(black, transparent)',
    ].map((d): [string, Tipo] => [css(`.a { ${d}; }`), 'nome de cor']),
    ["const e = { borderColor: 'red' };", 'nome de cor'],
    ["const e = { boxShadow: '0 0 2px black' };", 'nome de cor'],
    ["const e = { backgroundImage: 'linear-gradient(red, blue)' };", 'nome de cor'],
    ["const e = { 'background-color': 'red' };", 'nome de cor'],
    ["el.style['backgroundColor'] = 'red';", 'nome de cor'],
    ["el.style['backgroundColor'] = 'red';", 'style= com cor'],
    ['const h = html`<p style=color:var(--cor-texto)>x</p>`;', 'style= com cor'],
  ];
  for (const [codigo, tipo] of proibidos) {
    const achados = achar('x.ts', codigo);
    assert.ok(achados.some((a) => a.tipo === tipo), `${tipo} não pego em: ${codigo}`);
  }
  assert.equal(achar('x.ts', `const a = 1;\n\n${css('.a { color: #fff; }')}`)[0].linha, 4);
  const aceitos = [
    '// issue #446, rgb(0,0,0) e color: red\nconst a = 1;',
    '/** #144 */\nfunction f() {} // #fff',
    css('/* color: red; #fff */ .a { color: var(--cor-texto); white-space: nowrap; background: transparent; }'),
    'const h = html`<!-- #fff --><urbi-selo cor="primaria" style="max-width: 10px">Pedido &#123;</urbi-selo>`;',
    'const r = /^#[0-9a-fA-F]{6}$/;',
    'const h = html`<p>Pedido #123 e proposta #4567</p>`;',
    'const h = html`<p title="a > b">O pedido ${n} virou a proposta #4567 hoje cedo, ver #123</p>`;',
    css('.a { color: color-mix(in srgb, var(--cor-primaria) 12%, transparent); filter: blur(2px); text-decoration: none; mask: none; }'),
    'interface A { color: string; borderColor?: string }',
    'const h = html`<urbi-badge cor="sucesso" variante="outline">x</urbi-badge>`;',
  ];
  for (const codigo of aceitos) assert.deepEqual(achar('x.ts', codigo), [], codigo);
});
