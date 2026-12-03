import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { build } from 'esbuild';

// Regras prontas (Ajustes › Funil): enquanto uma regra grava, os controles de TODAS as regras ficam
// desabilitados, para nenhuma mudança ficar na tela sem ser gravada. Sem Playwright instalado, pula.

function playwright(): any {
  try {
    return createRequire(import.meta.url)('playwright');
  } catch {
    return null;
  }
}

const ORIGEM = 'https://app.exemplo';

const ENTRADA = `
import './frontend/telas/regras-prontas';
window.puts = [];
window.liberar = null;
const regra = (chave, unidade) => ({ chave, titulo: chave, descricao: 'd', ativa: true, dias: unidade ? 3 : null, dias_min: 1, dias_max: 30, unidade, ultimo_disparo_em: null, disparos_30d: 0 });
window.urbiVerso = {
  contexto: () => ({ conta: { resolucao: 'escopado', contas: [{ id: 100, nome: 'A' }], contaEscrita: 100 } }),
  alertar: async () => {},
  api: async (rota, op) => {
    if (op?.method === 'PUT') {
      window.puts.push(rota);
      await new Promise((r) => (window.liberar = r));
      return { ...regra(rota.split('/').pop(), 'dias'), ativa: JSON.parse(op.body).ativa };
    }
    return { regras: [regra('a', 'dias'), regra('b', 'horas')] };
  },
};
document.getElementById('raiz').appendChild(document.createElement('pc-regras-prontas'));
`;

test('Regras prontas no Chromium: durante uma gravação todos os controles ficam desabilitados', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const pacote = await build({
    stdin: { contents: ENTRADA, resolveDir: process.cwd(), loader: 'ts' },
    bundle: true,
    write: false,
    format: 'iife',
    target: 'es2022',
    tsconfig: 'tsconfig.json',
    logLevel: 'silent',
  });
  const html = `<!doctype html><html><head><meta charset="utf-8"></head><body><div id="raiz"></div><script>${pacote.outputFiles[0].text}</script></body></html>`;
  const navegador = await pw.chromium.launch();
  try {
    const pagina = await navegador.newPage();
    const erros: string[] = [];
    pagina.on('pageerror', (e: Error) => erros.push(e.message));
    await pagina.route(`${ORIGEM}/**`, (r: any) => r.fulfill({ contentType: 'text/html', body: html }));
    await pagina.goto(`${ORIGEM}/`);
    await pagina.waitForTimeout(100);
    const estado = () =>
      pagina.evaluate(() => {
        const raiz = document.querySelector('pc-regras-prontas')!.shadowRoot ?? document.querySelector('pc-regras-prontas')!;
        const toggles = [...raiz.querySelectorAll('urbi-toggle')].map((x) => x.hasAttribute('disabled'));
        const numeros = [...raiz.querySelectorAll('urbi-input-numero')].map((x) => x.hasAttribute('desabilitado'));
        return { toggles, numeros, puts: (window as any).puts.length };
      });
    assert.deepEqual(await estado(), { toggles: [false, false], numeros: [false, false], puts: 0 });
    // Muda a regra a; antes da resposta, os controles da regra b já estão desabilitados.
    await pagina.evaluate(() => {
      const el = document.querySelector('pc-regras-prontas')!;
      const t = (el.shadowRoot ?? el).querySelectorAll('urbi-toggle')[0];
      t.dispatchEvent(new CustomEvent('urbi-toggle:change', { detail: false, bubbles: true }));
    });
    await pagina.waitForTimeout(50);
    assert.deepEqual(await estado(), { toggles: [true, true], numeros: [true, true], puts: 1 });
    await pagina.evaluate(() => (window as any).liberar());
    await pagina.waitForTimeout(80);
    assert.deepEqual(await estado(), { toggles: [false, false], numeros: [false, false], puts: 1 });
    assert.deepEqual(erros, []);
  } finally {
    await navegador.close();
  }
});
