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
if (location.hash === '#primitivos') {
  // Primitivos de mentira com o contrato do SDK: \`checked\` e \`valor\` são propriedades que o corretor muda;
  // o atributo \`checked\` só vale como valor inicial (como num elemento Lit comum).
  class Toggle extends HTMLElement { static observedAttributes = ['checked']; checked = false; attributeChangedCallback(n, a, v) { this.checked = v !== null; } }
  class Numero extends HTMLElement { valor = null; }
  customElements.define('urbi-toggle', Toggle);
  customElements.define('urbi-input-numero', Numero);
}
const regra = (chave, unidade) => ({ chave, titulo: chave, descricao: 'd', ativa: true, dias: unidade ? 3 : null, dias_min: 1, dias_max: 30, unidade, ultimo_disparo_em: null, disparos_30d: 0 });
window.urbiVerso = {
  contexto: () => ({ conta: { resolucao: 'escopado', contas: [{ id: 100, nome: 'A' }], contaEscrita: 100 } }),
  alertar: async () => {},
  api: async (rota, op) => {
    if (op?.method === 'PUT') {
      window.puts.push(rota);
      if (window.falhar) throw new Error('falhou');
      await new Promise((r) => (window.liberar = r));
      const chave = rota.split('/').pop();
      return { ...regra(chave, chave === 'visita_lembrete' ? 'horas' : 'dias'), ativa: JSON.parse(op.body).ativa };
    }
    // #visita (#319): a "Visita marcada" e a "Sem resposta" desligadas.
    if (location.hash === '#visita') return { regras: [{ ...regra('visita_lembrete', 'horas'), ativa: false, dias: 24 }, { ...regra('sem_resposta', 'dias'), ativa: false }] };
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

test('Regras prontas no Chromium: PUT que falha devolve ao interruptor e ao número o valor gravado', async (t) => {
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
    await pagina.goto(`${ORIGEM}/#primitivos`);
    await pagina.waitForTimeout(100);
    // O que os primitivos EXIBEM (propriedades), regra a (toggle 0, número 0).
    const exibido = () =>
      pagina.evaluate(() => {
        const raiz = document.querySelector('pc-regras-prontas')!.shadowRoot ?? document.querySelector('pc-regras-prontas')!;
        return {
          toggle: (raiz.querySelectorAll('urbi-toggle')[0] as any).checked,
          numero: (raiz.querySelectorAll('urbi-input-numero')[0] as any).valor,
          puts: (window as any).puts.length,
        };
      });
    assert.deepEqual(await exibido(), { toggle: true, numero: 3, puts: 0 });
    await pagina.evaluate(() => {
      (window as any).falhar = true;
      const raiz = document.querySelector('pc-regras-prontas')!.shadowRoot ?? document.querySelector('pc-regras-prontas')!;
      // O corretor desliga o interruptor: o primitivo muda o próprio estado e emite o evento.
      const t: any = raiz.querySelectorAll('urbi-toggle')[0];
      t.checked = false;
      t.dispatchEvent(new CustomEvent('urbi-toggle:change', { detail: false, bubbles: true }));
    });
    await pagina.waitForTimeout(100);
    assert.deepEqual(await exibido(), { toggle: true, numero: 3, puts: 1 });
    await pagina.evaluate(() => {
      const raiz = document.querySelector('pc-regras-prontas')!.shadowRoot ?? document.querySelector('pc-regras-prontas')!;
      const n: any = raiz.querySelectorAll('urbi-input-numero')[0];
      n.valor = 7;
      n.dispatchEvent(new CustomEvent('urbi:input-numero-change', { detail: { valor: 7 }, bubbles: true }));
    });
    await pagina.waitForTimeout(100);
    assert.deepEqual(await exibido(), { toggle: true, numero: 3, puts: 2 });
    // Campo esvaziado: nada é gravado e o campo volta ao número gravado.
    await pagina.evaluate(() => {
      const raiz = document.querySelector('pc-regras-prontas')!.shadowRoot ?? document.querySelector('pc-regras-prontas')!;
      const n: any = raiz.querySelectorAll('urbi-input-numero')[0];
      n.valor = null;
      n.dispatchEvent(new CustomEvent('urbi:input-numero-change', { detail: { valor: null }, bubbles: true }));
    });
    await pagina.waitForTimeout(50);
    assert.deepEqual(await exibido(), { toggle: true, numero: 3, puts: 2 });
    assert.deepEqual(erros, []);
  } finally {
    await navegador.close();
  }
});

test('Regras prontas no Chromium (#319): com a Visita marcada desligada, o campo de horas fica desabilitado; ligada, volta', async (t) => {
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
    await pagina.goto(`${ORIGEM}/#visita`);
    await pagina.waitForTimeout(100);
    const numeros = () =>
      pagina.evaluate(() => {
        const raiz = document.querySelector('pc-regras-prontas')!.shadowRoot ?? document.querySelector('pc-regras-prontas')!;
        return [...raiz.querySelectorAll('urbi-input-numero')].map((x) => [x.getAttribute('label'), x.hasAttribute('desabilitado')]);
      });
    // Só a visita tem o campo travado: a "Sem resposta" desligada guarda os dias e continua editável.
    assert.deepEqual(await numeros(), [['Horas antes', true], ['Dias', false]]);
    // Liga a visita: com a resposta gravada, o campo de horas volta a editar.
    await pagina.evaluate(() => {
      const el = document.querySelector('pc-regras-prontas')!;
      const tg = (el.shadowRoot ?? el).querySelectorAll('urbi-toggle')[0];
      tg.dispatchEvent(new CustomEvent('urbi-toggle:change', { detail: true, bubbles: true }));
    });
    await pagina.waitForTimeout(50);
    await pagina.evaluate(() => (window as any).liberar());
    await pagina.waitForTimeout(80);
    assert.deepEqual(await numeros(), [['Horas antes', false], ['Dias', false]], 'religada, as horas voltam a editar');
    assert.deepEqual(erros, []);
  } finally {
    await navegador.close();
  }
});
