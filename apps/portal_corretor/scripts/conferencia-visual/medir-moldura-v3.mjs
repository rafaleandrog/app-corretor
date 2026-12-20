// Conferência visual da moldura v3 (I2, #381; specs/layout/README.md §§ 6 e 7), medida no Chromium sem
// instância: monta a moldura de verdade (`frontend/moldura.ts`), tela por tela com a `referencia` que cada
// uma passa, na área da app de 1289 px (viewport de 1440 menos a barra lateral do shell) e no celular de
// 390 px, com substitutos dos primitivos que só têm a geometria dos docs do bundle (`urbi-3-colunas` com as
// larguras e o `gap` dados entre as três colunas, cada filho na coluna do seu slot; `urbi-2x1`;
// ui-componentes-layout.md), e compara as duas colunas visíveis com as referências R4 aprovadas.
//
// Uso (na pasta da app): node scripts/conferencia-visual/medir-moldura-v3.mjs
// Saída: a tabela "tela · referência · moldura · diferença" em texto, pronta para o PR.
import { createRequire } from 'node:module';
import { build } from 'esbuild';

const require = createRequire(import.meta.url);
const { chromium } = await import(require.resolve('playwright').replace(/index\.js$/, 'index.mjs'));

const ENTRADA = `
import { html, render } from 'lit';
import { moldura } from './frontend/moldura';
const css = document.createElement('style');
css.textContent = \`
  html, body { margin: 0; font: 14px/1.4 sans-serif; }
  #raiz { display: flex; flex-direction: column; }
  urbi-2x1 { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); min-width: 0; }
  urbi-2x1[gap] { gap: var(--g); }
  urbi-3-colunas { display: grid; grid-template-columns: var(--e) minmax(0, 1fr) var(--d); gap: var(--g, 0px); min-width: 0; }
  urbi-3-colunas > * { grid-row: 1; min-width: 0; }
  urbi-3-colunas > [slot="esquerda"] { grid-column: 1; }
  urbi-3-colunas > [slot="centro"] { grid-column: 2; }
  urbi-3-colunas > [slot="direita"] { grid-column: 3; }
  urbi-hospedeiro { display: block; min-width: 0; }
  @media (max-width: 900px) { urbi-2x1 { grid-template-columns: minmax(0, 1fr); } }
\`;
document.head.append(css);
class DoisPorUm extends HTMLElement { connectedCallback() { this.style.setProperty('--g', this.getAttribute('gap') ?? '0px'); } }
class TresColunas extends HTMLElement { connectedCallback() { this.style.setProperty('--e', this.getAttribute('largura-esquerda')); this.style.setProperty('--d', this.getAttribute('largura-direita')); this.style.setProperty('--g', this.getAttribute('gap') || '0px'); } }
customElements.define('urbi-2x1', DoisPorUm);
customElements.define('urbi-3-colunas', TresColunas);
window.urbiVerso = { subRota: () => '/', href: (s) => s, navegarSub: () => {}, usuario: () => ({ id: 1 }), contexto: () => ({ conta: { resolucao: 'escopado', contas: [{ id: 1 }], contaEscrita: 1 } }) };
window.medir = (op) => {
  const pintar = () => render(moldura({ menu: '/clientes', lista: html\`lista\`, centro: html\`centro\`, contexto: html\`contexto\`, ...op }, pintar), document.getElementById('raiz'));
  pintar();
  const c = document.querySelector('#raiz > *');
  return { tag: c.localName, slots: [...c.children].filter((e) => e.getAttribute('slot')).map((e) => [e.getAttribute('slot'), Math.round(e.getBoundingClientRect().x), Math.round(e.getBoundingClientRect().width)]),
    rolagemLateral: document.documentElement.scrollWidth > window.innerWidth };
};
`;

const pacote = await build({ stdin: { contents: ENTRADA, resolveDir: process.cwd(), loader: 'ts' }, bundle: true, write: false, format: 'iife', target: 'es2022', tsconfig: 'tsconfig.json', logLevel: 'silent' });
const navegador = await chromium.launch();
const medir = async (largura, op = {}) => {
  const p = await navegador.newPage({ viewport: { width: largura, height: 900 } });
  await p.setContent('<!doctype html><html><body><div id="raiz"></div></body></html>');
  await p.addScriptTag({ content: pacote.outputFiles[0].text });
  const m = await p.evaluate((o) => window.medir(o), op);
  await p.close();
  return m;
};

// As duas colunas de cada referência R4 do computador (lista ou principal · lateral), medidas no mockup na área de 1289 px.
const referencias = {
  clientes: ['R4-Clientes-computador', 551, 722], 'para-voce': ['R4-Para-voce-computador', 551, 722], agentes: ['R4-Agentes-computador', 525, 748],
  inicio: ['R4-Inicio-computador', 861, 412], conversao: ['R4-Conversao-computador', 654, 619], negocio: ['R4-Negocio-computador', 783, 490],
  ajustes: ['R4-Ajustes-computador', 835, 438], imovel: ['R4-Imovel-computador', 835, 438], pagina: ['R4-Pagina-computador', 835, 438], 'novo-imovel': ['R4-Novo-imovel-computador', 886, 387],
};
// Cada tela da moldura com lista e a referência que ela passa (frontend/telas/*.ts); a análoga, quando não tem a sua.
const telas = [
  ['Início', 'inicio'], ['Para você', 'para-voce'], ['Clientes (ficha)', 'clientes'], ['Conversas (análoga: Clientes)', 'clientes'], ['Negociações (análoga: Negócio)', 'negocio'],
  ['Importar (análoga: Novo imóvel)', 'novo-imovel'], ['Imóveis (ficha)', 'imovel'], ['Empreendimento (análoga: Imóvel)', 'imovel'], ['Novo imóvel', 'novo-imovel'],
  ['Página', 'pagina'], ['Números (análoga: Conversão)', 'conversao'], ['Ajustes', 'ajustes'], ['Ajustes › Agentes', 'agentes'],
];
const cel = await medir(390);
const solto = await medir(1289, { centroSolto: true });
console.log('celular 390:', JSON.stringify(cel));
console.log('centro solto 1289:', JSON.stringify(solto));
console.log('\n| Tela | Referência R4 (esquerda · direita) | Moldura (esquerda · direita) | Diferença |');
console.log('|---|---|---|---|');
const sinal = (n) => `${n > 0 ? '+' : ''}${n}`;
for (const [tela, ref] of telas) {
  const m = await medir(1289, { referencia: ref });
  const col = Object.fromEntries(m.slots.map(([s, , w]) => [s, w]));
  const [nome, e, d] = referencias[ref];
  if (m.tag !== 'urbi-3-colunas' || Object.keys(col).join() !== 'esquerda,direita' || m.rolagemLateral) throw new Error(`${tela}: moldura inesperada ${JSON.stringify(m)}`);
  console.log(`| ${tela} | ${nome}: ${e} · ${d} | ${col.esquerda} · ${col.direita} | ${sinal(col.esquerda - e)} · ${sinal(col.direita - d)} |`);
}
await navegador.close();
