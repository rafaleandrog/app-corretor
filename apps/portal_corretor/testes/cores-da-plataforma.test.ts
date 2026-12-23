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
const FUNCAO = /(?<![-\w.])(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch)\s*\(/gi;
// Propriedade de cor em CSS, atributo (`fill="red"`), objeto (`color: 'red'`) ou `.style.color = 'red'`.
const PROPRIEDADE = /(?<![-\w])(?:--[\w-]+|(?:[\w-]*-)?color|background(?:-image|Color)?|border(?:-(?:top|right|bottom|left|block|inline))?|outline|fill|stroke|(?:box|text)-shadow)\s*[:=]\s*["']?((?:\$\{[^}]*\}|[^;{}"'`<>])*)/gi;
const NOME = new RegExp(`(?<![-\\w.])(?:${NOMES.join('|')})(?![-\\w])`, 'i');
// `style=` em qualquer forma; só passa o valor fixo que não toca em cor.
const STYLE = /(?<![-\w])style\s*=\s*(?:"([^"]*)"|'([^']*)'|(\$\{))/g;
const COR_NO_STYLE = /color|background|border|outline|shadow|fill|stroke|--|\$\{/i;
const STYLE_POR_CODIGO = /\.style\.(?:[\w-]*color|background\w*|border\w*|outline\w*|boxShadow|fill|stroke|cssText|setProperty)\b|setAttribute\(\s*['"]style['"]/gi;
const FONTE = /@font-face/gi;

/** Troca por espaços os comentários de TypeScript e os de dentro de `css`…`` e `html`…``, sem mudar as linhas. */
function semComentarios(nome: string, texto: string): string {
  const fonte = ts.createSourceFile(nome, texto, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
  const faixas: [number, number][] = [];
  const visitar = (no: ts.Node) => {
    for (const c of [...(ts.getLeadingCommentRanges(texto, no.pos) ?? []), ...(ts.getTrailingCommentRanges(texto, no.end) ?? [])]) faixas.push([c.pos, c.end]);
    if (ts.isTaggedTemplateExpression(no) && ts.isIdentifier(no.tag) && ['css', 'html', 'svg'].includes(no.tag.text)) {
      const inicio = no.template.getStart(fonte);
      const comentario = no.tag.text === 'css' ? /\/\*[\s\S]*?\*\//g : /<!--[\s\S]*?-->/g;
      for (const m of texto.slice(inicio, no.template.end).matchAll(comentario)) faixas.push([inicio + m.index, inicio + m.index + m[0].length]);
    }
    for (const filho of no.getChildren(fonte)) visitar(filho);
  };
  visitar(fonte);
  const letras = texto.split('');
  for (const [de, ate] of faixas) for (let i = de; i < ate; i++) if (letras[i] !== '\n') letras[i] = ' ';
  return letras.join('');
}

function achar(nome: string, texto: string): Achado[] {
  const codigo = semComentarios(nome, texto);
  const linhas = texto.split('\n');
  const achados: Achado[] = [];
  const marcar = (tipo: Tipo, posicao: number) => {
    const linha = codigo.slice(0, posicao).split('\n').length;
    achados.push({ tipo, linha, trecho: linhas[linha - 1].trim() });
  };
  for (const m of codigo.matchAll(HEX)) marcar('cor literal', m.index);
  for (const m of codigo.matchAll(FUNCAO)) marcar('cor literal', m.index);
  for (const m of codigo.matchAll(PROPRIEDADE)) if (NOME.test(m[1])) marcar('nome de cor', m.index);
  for (const m of codigo.matchAll(STYLE)) if (m[3] || COR_NO_STYLE.test(m[1] ?? m[2])) marcar('style= com cor', m.index);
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
  ];
  for (const codigo of aceitos) assert.deepEqual(achar('x.ts', codigo), [], codigo);
});
