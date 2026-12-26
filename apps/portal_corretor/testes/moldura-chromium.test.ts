import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { build } from 'esbuild';

// A moldura no DOM de verdade (Chromium): propriedades e eventos ligados, a árvore de primitivos
// travada e nenhum estilo próprio. O Assistente é uma janela à parte (janelas-chromium.test.ts). Os primitivos `urbi-*` são da instância e não vêm no SDK; aqui são
// elementos sem registro, então o teste mede a ESTRUTURA que a moldura entrega a eles (tags, slots,
// atributos, propriedades), não larguras. As larguras são as dos primitivos e se conferem na instância.
// Sem Playwright instalado (o CI do kit não traz navegador), o teste pula.

function playwright(): any {
  try {
    return createRequire(import.meta.url)('playwright');
  } catch {
    return null;
  }
}

const ENTRADA = `
import { html, render } from 'lit';
import { moldura } from './frontend/moldura';
import { ESTADOS, estadoTela } from './frontend/estados';
const navegou = [];
window.navegou = navegou;
window.urbiVerso = {
  subRota: () => '/numeros',
  href: (s) => '/portal_corretor' + s,
  navegarSub: (s) => navegou.push(s),
  usuario: () => ({ id: 1, nome: 'Marina' }),
  contexto: () => ({ contaEscrita: 100 }),
  api: async () => ({ assistente: true }),
  notificar: () => {},
};
const raiz = document.getElementById('raiz');
render(moldura({ menu: '/numeros', lista: 'LISTA', centro: 'CENTRO', contexto: 'CONTEXTO' }, () => {}), raiz);
window.estados = () => ESTADOS.map((t) => {
  const div = document.createElement('div');
  render(estadoTela(t, { aoTentar: () => {}, acao: { rotulo: 'Resolver', aoEscolher: () => {} } }), div);
  return [t, [...div.querySelectorAll('*')].map((e) => e.localName)];
});
`;

test('moldura no Chromium (D-155, rodada 4): árvore de primitivos, duas colunas e sem CSS próprio', async (t) => {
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
  const navegador = await pw.chromium.launch();
  try {
    const pagina = await navegador.newPage({ viewport: { width: 1440, height: 900 } });
    await pagina.setContent('<!doctype html><html><body><div id="raiz"></div></body></html>');
    await pagina.addScriptTag({ content: pacote.outputFiles[0].text });

    const arvore = await pagina.evaluate(() => {
      const q = (s: string) => document.querySelector(s);
      // O arranjo mora na sombra do `pc-moldura`; as colunas são filhas dele e não saem do lugar ao girar (#505).
      const pc = q('#raiz > pc-moldura');
      const colunas = pc?.shadowRoot?.querySelector('urbi-3-colunas');
      const hosp = (slot: string) => q(`pc-moldura > urbi-hospedeiro[slot="${slot}"][expandir]`)?.textContent?.trim();
      return {
        semTrilho: [document, pc!.shadowRoot!].every((r) => !r.querySelector('urbi-inbox, urbi-trilho-atalhos, urbi-2x1')),
        colunas: ['gap', 'largura-esquerda', 'largura-direita', 'painel-esquerda', 'painel-direita'].map((a) => colunas?.getAttribute(a)),
        slots: [...(pc?.children ?? [])].map((c) => c.getAttribute('slot')),
        repasse: [...(colunas?.children ?? [])].map((c) => [c.localName, c.getAttribute('name'), c.getAttribute('slot')].join(' ')),
        conteudo: [hosp('esquerda'), hosp('direita')],
        estilos: document.querySelectorAll('style, [style]').length + pc!.shadowRoot!.querySelectorAll('style, [style]').length + pc!.shadowRoot!.adoptedStyleSheets.length,
      };
    });
    assert.equal(arvore.semTrilho, true, 'sem inbox nem trilho: o menu é o nav do shell');
    // `lista-foco` (o padrão): 0,43 e 0,57 da área útil (menos os 16 px), os dois lados no papel principal.
    assert.deepEqual(arvore.colunas, ['8px', 'calc((100% - 16px) * 0.43)', 'calc((100% - 16px) * 0.57)', 'principal', 'principal']);
    assert.deepEqual(arvore.slots, ['esquerda', 'direita'], 'nada no centro: duas colunas visíveis');
    assert.deepEqual(arvore.repasse, ['slot esquerda esquerda', 'slot direita direita'], 'cada coluna no slot de mesmo nome do primitivo');
    assert.deepEqual(arvore.conteudo, ['LISTA', 'CENTROCONTEXTO'], 'o contexto desce para o foco, embaixo do centro');
    assert.equal(arvore.estilos, 0, 'nenhum <style> nem style= na moldura');

    // Os 7 estados no DOM: cada um com o primitivo certo.
    const estados = Object.fromEntries(await pagina.evaluate(() => (window as any).estados()));
    assert.ok(estados.carregando.includes('urbi-loading'));
    assert.ok(estados.vazio.includes('urbi-estado-vazio') && estados.vazio.includes('urbi-botao'));
    assert.ok(estados.erro.includes('urbi-banner') && estados.erro.includes('urbi-botao'));
    assert.ok(estados.sem_permissao.includes('urbi-estado-vazio'));
    for (const faixa of ['desconectada', 'sem_credito', 'ia_indisponivel']) assert.ok(estados[faixa].includes('urbi-banner'), faixa);
  } finally {
    await navegador.close();
  }
});
