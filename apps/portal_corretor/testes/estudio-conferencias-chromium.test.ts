import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { build } from 'esbuild';

// A linha de conferências da peça do Estúdio (#326, P08b) no Chromium: tudo certo, "CRECI e autorização de
// venda conferidos"; senão, a pendência e o lembrete do CRECI; a falha da leitura não mostra nada.

function playwright(): any {
  try {
    return createRequire(import.meta.url)('playwright');
  } catch {
    return null;
  }
}

const ORIGEM = 'https://app.exemplo';

const ENTRADA = `
import { render, html } from 'lit';
import './frontend/telas/estudio';
window.urbiVerso = {
  subRota: () => '/estudio',
  href: (s) => '/portal_corretor' + s,
  navegarSub: () => {},
  usuario: () => ({ id: 1, nome: 'Marina' }),
  contexto: () => ({ conta: { resolucao: 'escopado', contas: [{ id: 100, nome: 'A' }], contaEscrita: 100 } }),
  notificar: () => {},
  alertar: async () => {},
  api: async (rota) => {
    if (rota === '/estudio/pecas/1') return { checagem: { ok: true, pendencias: [], avisos: [] } };
    if (rota === '/estudio/pecas/2') return { checagem: { ok: false, pendencias: ['O imóvel precisa de autorização de venda vigente para ser anunciado.'], avisos: ['Adicione seu CRECI.'] } };
    throw new Error('rede');
  },
};
render(html\`<pc-peca-conferencias id="a" .pecaId=\${1}></pc-peca-conferencias><pc-peca-conferencias id="b" .pecaId=\${2}></pc-peca-conferencias><pc-peca-conferencias id="c" .pecaId=\${3}></pc-peca-conferencias>\`, document.getElementById('raiz'));
`;

test('#326 no Chromium: a linha de conferências da peça', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const pacote = await build({ stdin: { contents: ENTRADA, resolveDir: process.cwd(), loader: 'ts' }, bundle: true, write: false, format: 'iife', target: 'es2022', tsconfig: 'tsconfig.json', logLevel: 'silent' });
  const html = `<!doctype html><html><head><meta charset="utf-8"></head><body><div id="raiz"></div><script>${pacote.outputFiles[0].text}</script></body></html>`;
  const navegador = await pw.chromium.launch();
  try {
    const p = await navegador.newPage();
    const erros: string[] = [];
    p.on('pageerror', (e: Error) => erros.push(e.message));
    await p.route(`${ORIGEM}/**`, (r: any) => r.fulfill({ contentType: 'text/html', body: html }));
    await p.goto(`${ORIGEM}/portal_corretor/estudio`);
    await p.waitForTimeout(200);
    const texto = (id: string) => p.evaluate((i: string) => document.getElementById(i)!.shadowRoot!.textContent!.replace(/\s+/g, ' ').trim(), id);
    assert.equal(await texto('a'), 'CRECI e autorização de venda conferidos');
    assert.equal(await texto('b'), 'O imóvel precisa de autorização de venda vigente para ser anunciado. Adicione seu CRECI.');
    assert.equal(await texto('c'), '');
    assert.deepEqual(erros, []);
  } finally {
    await navegador.close();
  }
});
