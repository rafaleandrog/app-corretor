import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { build } from 'esbuild';

// A linha da agenda com título e cliente longos. No computador, `urbi-prosa` com `truncar` dentro de um
// `urbi-stack expandir` (#180), com o texto inteiro no `title`; no celular (390 px), o texto quebra inteiro e os
// botões vão para baixo (#455). Os primitivos `urbi-*` não têm registro no Chromium dos testes, então o teste
// prova o que a tela entrega a eles; a aparência é da conferência visual. Sem Playwright, pula.

function playwright(): any {
  try {
    return createRequire(import.meta.url)('playwright');
  } catch {
    return null;
  }
}

const ORIGEM = 'https://app.exemplo';
const LONGO = 'Visita ao apartamento de cobertura duplex com vista para o lago e três vagas de garagem cobertas no Lago Sul';

const ENTRADA = `
import { render } from 'lit';
import { linhaDaAgenda } from './frontend/telas/agenda';
window.urbiVerso = { href: (s) => s, api: async () => ({ dados: [], total: 0 }), alertar: async () => {}, contexto: () => ({ conta: { resolucao: 'escopado', contas: [{ id: 1, nome: 'A' }], contaEscrita: 1 } }) };
const a = { id: 1, tipo: 'visita', titulo: ${JSON.stringify(LONGO)}, quando: '2026-11-10T14:00:00Z', contato_nome: 'Maria Aparecida de Albuquerque e Souza Pereira', imovel_codigo: 'AP-0042', local: 'Quadra 12 conjunto 4 casa 7, Lago Sul, Brasília' };
window.desenhar = () => render(linhaDaAgenda(a, 'hoje'), document.getElementById('lista'));
window.desenhar();
`;

test('Agenda no celular: título longo usa truncar e expandir, com o texto inteiro no title', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const pacote = await build({
    stdin: { contents: ENTRADA, resolveDir: process.cwd(), loader: 'ts' },
    bundle: true, write: false, format: 'iife', target: 'es2022', tsconfig: 'tsconfig.json', logLevel: 'silent',
  });
  const html = `<!doctype html><html><head><meta charset="utf-8"></head><body style="margin:0"><div id="raiz"></div><div id="lista" style="width:358px"></div><script>${pacote.outputFiles[0].text}</script></body></html>`;
  const navegador = await pw.chromium.launch();
  try {
    const pagina = await navegador.newPage({ viewport: { width: 390, height: 844 } });
    await pagina.route(`${ORIGEM}/**`, (r: any) => r.fulfill({ contentType: 'text/html', body: html }));
    await pagina.goto(`${ORIGEM}/`);
    const ler = () =>
      pagina.evaluate(() => {
        const prosas = [...document.querySelectorAll('#lista urbi-stack[expandir] urbi-prosa')];
        const botao = document.querySelector('#lista urbi-botao')!;
        return {
          truncar: prosas.map((p) => p.hasAttribute('truncar')),
          titulos: prosas.map((p) => p.getAttribute('title')),
          textos: prosas.map((p) => p.textContent?.trim()),
          botaoAoLado: botao.parentElement!.contains(prosas[0]) && botao.parentElement!.localName === 'urbi-linha',
        };
      });
    const cel = await ler();
    assert.deepEqual(cel.truncar, [false, false], 'no celular o texto quebra, inteiro');
    assert.match(cel.textos[0] ?? '', /Lago Sul$/);
    assert.equal(cel.botaoAoLado, false, 'os botões vão para baixo do texto');
    await pagina.setViewportSize({ width: 1440, height: 900 });
    await pagina.evaluate(() => (window as any).desenhar());
    const desk = await ler();
    assert.deepEqual(desk.truncar, [true, true], 'as duas linhas truncam com reticências');
    assert.match(desk.titulos[0] ?? '', /Lago Sul$/, 'o título inteiro fica no title');
    assert.deepEqual(desk.titulos, desk.textos);
    assert.equal(desk.botaoAoLado, true);
  } finally {
    await navegador.close();
  }
});
