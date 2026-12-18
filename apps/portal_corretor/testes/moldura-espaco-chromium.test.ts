import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { build } from 'esbuild';

// Espaço da moldura v3 (D-155, rodada 4; specs/layout/README.md § 7): duas colunas, a lista e o foco, no
// `urbi-3-colunas` com a largura livre da referência R4 de cada tela (o centro vazio fica com 0 e os dois gaps
// de 8 px somam os 16 px entre elas), e o contexto dentro do foco. O centro solto (quadro do Funil, feed do Estúdio) segue nas três colunas da v2: laterais
// de 360 e 340 px e o centro com o resto. Mede em 1280, 1440 e 1920 px, com a moldura de verdade
// (`moldura()`) e substitutos dos primitivos só com a geometria dos docs do bundle. O respiro (24 px) é
// modelo, como em moldura-largura. Sem Playwright instalado, pula.

function playwright(): any {
  try {
    return createRequire(import.meta.url)('playwright');
  } catch {
    return null;
  }
}

const ENTRADA = `
import { html, nothing, render } from 'lit';
import { moldura } from './frontend/moldura';
import { REFERENCIAS_R4 } from './frontend/moldura';
window.REFERENCIAS_R4 = REFERENCIAS_R4;

const css = document.createElement('style');
css.textContent = \`
  html, body { margin: 0; height: 100%; font: 14px/1.4 sans-serif; }
  #raiz { height: 100%; display: flex; flex-direction: column; padding: 24px; box-sizing: border-box; }
  urbi-3-colunas { display: grid; grid-template-columns: var(--e) minmax(0, 1fr) var(--d); gap: var(--g, 0px); min-height: 0; min-width: 0; }
  urbi-3-colunas > * { min-width: 0; min-height: 0; overflow: hidden; grid-row: 1; }
  urbi-3-colunas > [slot="esquerda"] { grid-column: 1; }
  urbi-3-colunas > [slot="centro"] { grid-column: 2; }
  urbi-3-colunas > [slot="direita"] { grid-column: 3; }
  urbi-2x1 { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 16px; min-height: 0; min-width: 0; }
  urbi-2x1 > * { min-width: 0; min-height: 0; overflow: hidden; }
  urbi-hospedeiro { display: block; padding: 16px; box-sizing: border-box; }
\`;
document.head.append(css);

const TRILHO = '34px';
class TresColunas extends HTMLElement {
  static observedAttributes = ['largura-esquerda', 'largura-direita', 'colapsada-direita', 'colapsada-esquerda', 'gap'];
  attributeChangedCallback() { this.aplicar(); }
  connectedCallback() { this.aplicar(); }
  aplicar() {
    const lado = (l, padrao) => (this.hasAttribute('colapsavel-' + l) && this.hasAttribute('colapsada-' + l) ? TRILHO : (this.getAttribute('largura-' + l) ?? padrao));
    this.style.setProperty('--e', lado('esquerda', '220px'));
    this.style.setProperty('--d', lado('direita', '280px'));
    this.style.setProperty('--g', this.getAttribute('gap') || '0px');
  }
}
customElements.define('urbi-3-colunas', TresColunas);

window.urbiVerso = {
  subRota: () => '/',
  href: (s) => '/portal_corretor' + s,
  navegarSub: () => {},
  usuario: () => ({ id: 1, nome: 'Marina' }),
  contexto: () => ({ conta: { resolucao: 'escopado', contas: [{ id: 100, nome: 'A' }], contaEscrita: 100 } }),
};

const CASOS = {
  ficha: { menu: '/clientes', lista: html\`lista\`, centro: html\`ficha\`, contexto: html\`contexto\` },
  inicio: { menu: '/', referencia: 'inicio', lista: html\`lista\`, centro: html\`fila\`, contexto: html\`agenda\` },
  novoImovel: { menu: '/imoveis', referencia: 'novo-imovel', lista: html\`passos\`, centro: html\`passo\`, contexto: html\`qualidade\` },
  semContexto: { menu: '/imoveis', lista: html\`lista\`, centro: html\`vazio\`, contexto: nothing },
  // O Funil: o quadro solto no slot do centro (como clientes.ts), nas três colunas da v2.
  funilSolto: { menu: '/clientes', lista: html\`filtros\`, centro: html\`<div slot="centro">quadro</div>\`, centroSolto: true, contexto: html\`dica\` },
};
window.desenhar = (caso) => {
  const pintar = () => render(moldura(CASOS[caso], pintar), document.getElementById('raiz'));
  pintar();
  const c = document.querySelector('urbi-2x1, urbi-3-colunas');
  const largura = (slot) => Math.round(c.querySelector(':scope > [slot="' + slot + '"]')?.getBoundingClientRect().width ?? -1);
  return { tag: c.localName, esquerda: largura('esquerda'), centro: largura('centro'), direita: largura('direita'), foco: c.querySelector(':scope > [slot="direita"]')?.textContent.trim() };
};
`;

test('moldura v3: duas colunas com a proporção da referência R4, 16 px entre elas e o contexto no foco; o centro solto segue em 360 · resto · 340', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const pacote = await build({
    stdin: { contents: ENTRADA, resolveDir: process.cwd(), loader: 'ts' },
    bundle: true, write: false, format: 'iife', target: 'es2022', tsconfig: 'tsconfig.json', logLevel: 'silent',
  });
  const navegador = await pw.chromium.launch();
  try {
    const medir = async (largura: number, caso: string) => {
      const pagina = await navegador.newPage({ viewport: { width: largura, height: 900 } });
      await pagina.setContent('<!doctype html><html><body><div id="raiz"></div></body></html>');
      await pagina.addScriptTag({ content: pacote.outputFiles[0].text });
      const m = await pagina.evaluate((c: string) => (window as any).desenhar(c), caso);
      await pagina.close();
      return m;
    };
    for (const largura of [1280, 1440, 1920]) {
      // A área do app tem 24 px de respiro de cada lado; as duas colunas dividem o resto, menos os 16 px entre
      // elas, na proporção da referência (área útil de 1289 − 16 = 1273 px).
      const util = largura - 48 - 16;
      const ref = { ficha: 'clientes', semContexto: 'clientes', inicio: 'inicio', novoImovel: 'novo-imovel' } as const;
      for (const caso of ['ficha', 'semContexto', 'inicio', 'novoImovel'] as const) {
        const m = await medir(largura, caso);
        const px = { clientes: 551, inicio: 861, 'novo-imovel': 886 }[ref[caso]];
        const esq = (util * px) / 1273;
        assert.equal(m.tag, 'urbi-3-colunas', `${largura}px ${caso}: a moldura de largura livre`);
        assert.ok(Math.abs(m.esquerda - esq) <= 1, `${largura}px ${caso}: lista com ${px}/1273 (${m.esquerda} × ${esq})`);
        assert.ok(Math.abs(m.direita - (util - esq)) <= 1, `${largura}px ${caso}: foco com o resto (${m.direita} × ${util - esq})`);
        assert.ok(Math.abs(m.esquerda + m.direita + 16 - (largura - 48)) <= 1, `${largura}px ${caso}: 16 px entre as colunas, nada sobra`);
        assert.equal(m.centro, -1, `${largura}px ${caso}: nada no centro`);
      }
      assert.match((await medir(largura, 'ficha')).foco, /ficha\s*contexto/, `${largura}px: o contexto fica no foco, embaixo do centro`);
      const solto = await medir(largura, 'funilSolto');
      assert.equal(solto.tag, 'urbi-3-colunas', `${largura}px: o centro solto segue nas três colunas`);
      assert.equal(solto.esquerda, 360);
      assert.equal(solto.direita, 340);
      assert.equal(solto.centro, largura - 48 - 360 - 340, `${largura}px: o centro solto fica com o resto`);
    }
  } finally {
    await navegador.close();
  }
});
