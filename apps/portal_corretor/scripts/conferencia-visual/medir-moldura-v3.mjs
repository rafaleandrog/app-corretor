// Conferência visual da moldura v3 (I2, #381; specs/layout/README.md §§ 6 e 7), medida no Chromium sem
// instância: monta a moldura de verdade (`frontend/moldura.ts`) na área da app de 1289 px (viewport de
// 1440 menos a barra lateral do shell) e no celular de 390 px, com substitutos dos primitivos que só têm
// a geometria dos docs do bundle (`urbi-2x1` com `largura="igual"` e `gap`, `urbi-3-colunas` com as
// larguras dadas; ui-componentes-layout.md), e compara as colunas com as referências R4 aprovadas.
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
  urbi-3-colunas { display: grid; grid-template-columns: var(--e) minmax(0, 1fr) var(--d); min-width: 0; }
  urbi-hospedeiro { display: block; min-width: 0; }
  @media (max-width: 900px) { urbi-2x1 { grid-template-columns: minmax(0, 1fr); } }
\`;
document.head.append(css);
class DoisPorUm extends HTMLElement { connectedCallback() { this.style.setProperty('--g', this.getAttribute('gap') ?? '0px'); } }
class TresColunas extends HTMLElement { connectedCallback() { this.style.setProperty('--e', this.getAttribute('largura-esquerda')); this.style.setProperty('--d', this.getAttribute('largura-direita')); } }
customElements.define('urbi-2x1', DoisPorUm);
customElements.define('urbi-3-colunas', TresColunas);
window.urbiVerso = { subRota: () => '/', href: (s) => s, navegarSub: () => {}, usuario: () => ({ id: 1 }), contexto: () => ({ conta: { resolucao: 'escopado', contas: [{ id: 1 }], contaEscrita: 1 } }) };
window.medir = (op) => {
  const pintar = () => render(moldura({ menu: '/clientes', lista: html\`lista\`, centro: html\`centro\`, contexto: html\`contexto\`, ...op }, pintar), document.getElementById('raiz'));
  pintar();
  const c = document.querySelector('#raiz > *');
  return { tag: c.localName, slots: [...c.children].map((e) => [e.getAttribute('slot'), Math.round(e.getBoundingClientRect().x), Math.round(e.getBoundingClientRect().width)]),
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
  'R4-Clientes-computador': [551, 722], 'R4-Para-voce-computador': [551, 722], 'R4-Agentes-computador': [525, 748],
  'R4-Inicio-computador': [861, 412], 'R4-Conversao-computador': [654, 619], 'R4-Negocio-computador': [783, 490],
  'R4-Ajustes-computador': [835, 438], 'R4-Imovel-computador': [835, 438], 'R4-Pagina-computador': [835, 438], 'R4-Novo-imovel-computador': [886, 387],
};
const pc = await medir(1289);
const cel = await medir(390);
const solto = await medir(1289, { centroSolto: true });
console.log('computador 1289:', JSON.stringify(pc));
console.log('celular 390:', JSON.stringify(cel));
console.log('centro solto 1289:', JSON.stringify(solto));
const [, esq, dir] = [null, pc.slots[0][2], pc.slots[1][2]];
console.log('\n| Tela (referência R4) | Referência (esquerda · direita) | Moldura (esquerda · direita) | Diferença |');
console.log('|---|---|---|---|');
for (const [tela, [e, d]] of Object.entries(referencias)) console.log(`| ${tela} | ${e} · ${d} | ${esq} · ${dir} | ${esq - e > 0 ? '+' : ''}${esq - e} · ${dir - d > 0 ? '+' : ''}${dir - d} |`);
await navegador.close();
