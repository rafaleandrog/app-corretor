// Conferência visual da moldura v3 (I2, #381; specs/layout/README.md §§ 6 e 7), medida no Chromium sem
// instância: monta a moldura de verdade (`frontend/moldura.ts`) em cada uma das quatro formas da rodada 5,
// na área da app de 1392 px (viewport de 1440 menos o respiro da página) e no celular de 390 px, com substitutos dos primitivos que só têm a geometria dos docs do bundle (`urbi-3-colunas` com as
// larguras e o `gap` dados entre as três colunas, cada filho na coluna do seu slot; `urbi-2x1`;
// ui-componentes-layout.md), e compara as duas colunas visíveis com as referências R5 aprovadas.
//
// Uso (na pasta da app): node scripts/conferencia-visual/medir-moldura-v3.mjs
// Saída: a tabela "forma · referência · moldura · diferença" em texto, pronta para o PR.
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

// As duas colunas de cada forma da rodada 5, medidas nas referências R5 (a coluna da esquerda e a da direita, na área
// de 1392 px: 1440 menos o respiro da página), e as telas que usam cada uma hoje (frontend/telas/*.ts).
const formas = {
  'principal-lateral': ['R5-Inicio-computador', 922, 454, 'Início, Importar, Imóveis (ficha), Novo imóvel, Página, Negociações, Ajustes'],
  'lista-foco': ['R5-Estudio-computador', 592, 784, 'Para você, Clientes (ficha), Conversas, Estúdio, Ajustes › Agentes'],
  'menu-foco': ['R5-Ajustes-computador', 358, 1018, 'nenhuma ainda (Ajustes, na rodada 5)'],
  meio: ['R5-Pagina-conteudo-computador', 688, 688, 'Conversão e Números'],
};
const cel = await medir(390);
const solto = await medir(1289, { centroSolto: true });
console.log('celular 390:', JSON.stringify(cel));
console.log('centro solto 1289:', JSON.stringify(solto));
console.log('\n| Forma | Referência R5 (esquerda · direita) | Moldura (esquerda · direita) | Diferença | Telas |');
console.log('|---|---|---|---|---|');
const sinal = (n) => `${n > 0 ? '+' : ''}${n}`;
for (const [forma, [nome, e, d, telas]] of Object.entries(formas)) {
  const m = await medir(1392, { forma });
  const col = Object.fromEntries(m.slots.map(([s, , w]) => [s, w]));
  if (m.tag !== 'urbi-3-colunas' || Object.keys(col).join() !== 'esquerda,direita' || m.rolagemLateral) throw new Error(`${forma}: moldura inesperada ${JSON.stringify(m)}`);
  console.log(`| \`${forma}\` | ${nome}: ${e} · ${d} | ${col.esquerda} · ${col.direita} | ${sinal(col.esquerda - e)} · ${sinal(col.direita - d)} | ${telas} |`);
}
await navegador.close();
