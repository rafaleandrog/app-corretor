import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { build } from 'esbuild';

// Largura da moldura no desktop (#164). Hoje de verdade (renderHoje, com dados) dentro de um
// `urbi-shell-page`, no Chromium, em 1280, 1440, 1920 e 390 px.
//
// Os primitivos `urbi-*` são da instância e não vêm no SDK, então aqui eles são SUBSTITUTOS com a
// geometria que os docs do bundle descrevem: `urbi-shell-page` centraliza o corpo em 1200 px e
// `dashboard` tira o teto (ui-componentes-layout.md § urbi-shell-page); `mi-3-colunas` com as
// laterais nas larguras dadas e o centro com o resto, abas abaixo de 900 px; `mi-grid` com a fórmula
// documentada; filho `[expandir]` da `mi-linha` com `flex: 1; min-width: 0`. O que não está
// documentado (respiro de 24/16 px, trilho de 64 px, corpo do KPI) é modelo. O teste mede o que a app
// decide (prop da página, larguras das colunas, onde cada coisa vai), não o pixel da instância.
// Sem Playwright instalado, pula.

function playwright(): any {
  try {
    return createRequire(import.meta.url)('playwright');
  } catch {
    return null;
  }
}

const HORA = 3600e3;
const agora = Date.now();
const DADOS = {
  fila: [
    { tipo: 'quente_sem_resposta', contato_id: 1, contato_nome: 'Ana Beatriz Figueiredo', temperatura: 'quente', quando: null, texto: 'Perguntou pelo apartamento de 3 quartos no Sudoeste' },
    { tipo: 'abordagem_vencida', contato_id: 2, contato_nome: 'Carlos Eduardo Monteiro', temperatura: 'morno', quando: new Date(agora - 2 * HORA).toISOString(), texto: 'Segunda abordagem do funil' },
    { tipo: 'visita', contato_id: 3, contato_nome: 'Daniela Prado', temperatura: 'quente', quando: new Date(agora + 3 * HORA).toISOString(), texto: 'Visita ao IM-0042', atividade_id: 9 },
  ],
  passagens: [
    { negociacao_id: 7, codigo: 'NG-0007', contato_id: 4, contato_nome: 'Eduardo Albuquerque Siqueira', motivo: 'O comprador pediu para falar com o corretor sobre a contraproposta do proprietário' },
  ],
  agenda_hoje: [{ id: 1, tipo: 'visita', titulo: 'Visita com Daniela Prado ao apartamento do Sudoeste', quando: new Date(agora + 3 * HORA).toISOString(), contato_nome: 'Daniela Prado' }],
  primeiros_passos: [
    { id: 'conta', rotulo: 'Complete os dados da sua conta', rota: '/ajustes', feito: true },
    { id: 'telefone', rotulo: 'Cadastre o telefone de atendimento', rota: '/ajustes', feito: false },
    { id: 'instagram', rotulo: 'Conecte o Instagram', rota: '/ajustes', feito: false },
    { id: 'imovel', rotulo: 'Cadastre o primeiro imóvel', rota: '/imoveis', feito: true },
    { id: 'pagina', rotulo: 'Publique a sua página', rota: '/pagina', feito: false },
  ],
  sem_creci: false,
  // #285: o cartão "Resultados" substituiu "Sua semana"; quatro números na grade de KPI e a comissão em jogo.
  resultados: {
    dias: 7, periodo: { de: '', ate: '' }, tem_negocios: true, leads_novos: 9, tempo_primeiro_contato_min: 200, leads_com_contato: 7, leads_total: 9,
    visitas_marcadas: 6, negocios_abertos: 23, comissao_em_jogo_c: 99811500, parcial: false, origens: [{ canal: 'pagina', leads: 5 }, { canal: 'portal', leads: 4 }],
  },
  demo_disponivel: false,
};

// Desenho Miami (14/12/2026, decisão do dono): a página do shell e as três colunas de Hoje deram lugar à
// moldura própria e ao painel de cards. Este teste mede o painel de verdade (o kit `mi-*` real, sem substitutos).
const ENTRADA = `
import { html, render } from 'lit';
import './frontend/miami/kit';
import { renderHoje } from './frontend/telas/inicio';

const css = document.createElement('style');
css.textContent = 'html, body { margin: 0; height: 100%; } #raiz { height: 100%; display: flex; flex-direction: column; overflow: auto; }';
document.head.append(css);
window.urbiVerso = {
  subRota: () => '/',
  href: (s) => '/portal_corretor' + s,
  navegarSub: () => {},
  usuario: () => ({ id: 1, nome: 'Marina' }),
  contexto: () => ({ conta: { resolucao: 'escopado', contas: [{ id: 100, nome: 'A' }], contaEscrita: 100 } }),
  notificar: () => {},
  alertar: async () => {},
  api: async (rota) => {
    const [caminho] = rota.split('?');
    if (caminho === '/inicio') return ${JSON.stringify(DADOS)};
    if (caminho === '/assistente/ia') return { assistente: true };
    return {};
  },
};

const raiz = document.getElementById('raiz');
window.desenhar = () => { const pintar = () => render(renderHoje(pintar), raiz); pintar(); };
window.medir = () => {
  const area = raiz.getBoundingClientRect().width;
  const painel = document.querySelector('mi-painel');
  const dois = document.querySelector('mi-2x1');
  const cards = painel ? [...painel.querySelectorAll(':scope > mi-card')].map((c) => { const r = c.getBoundingClientRect(); return { titulo: c.getAttribute('titulo'), x: Math.round(r.x), y: Math.round(r.y), l: Math.round(r.width), tom: c.getAttribute('tom') }; }) : [];
  const transbordam = [...(painel ?? dois).querySelectorAll('*')].filter((e) => e.clientWidth > 0 && e.scrollWidth > e.clientWidth + 1).map((e) => e.localName + '«' + (e.getAttribute('titulo') ?? '') + '»');
  return { area, estrutura: painel ? 'painel' : dois ? '2x1' : '', largura: (painel ?? dois).getBoundingClientRect().width, cards, transbordam, rolaNaHorizontal: raiz.scrollWidth > raiz.clientWidth + 1 };
};
`;

test('Hoje no desktop: o painel de cards usa a área do app em 1,5 · 1,5 · 1 e nada rola na horizontal (#164)', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const pacote = await build({
    stdin: { contents: ENTRADA, resolveDir: process.cwd(), loader: 'ts' },
    bundle: true, write: false, format: 'iife', target: 'es2022', tsconfig: 'tsconfig.json', logLevel: 'silent',
  });
  const navegador = await pw.chromium.launch();
  try {
    const abrir = async (largura: number) => {
      const pagina = await navegador.newPage({ viewport: { width: largura, height: 900 } });
      await pagina.setContent('<!doctype html><html><body><div id="raiz"></div></body></html>');
      await pagina.addScriptTag({ content: pacote.outputFiles[0].text });
      await pagina.evaluate(() => (window as any).desenhar());
      await pagina.waitForFunction(() => document.querySelector('mi-painel > mi-card, mi-2x1'));
      await pagina.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
      await pagina.waitForTimeout(100);
      const m = await pagina.evaluate(() => (window as any).medir());
      await pagina.close();
      return m;
    };
    for (const largura of [1280, 1440, 1920]) {
      const m = await abrir(largura);
      assert.equal(m.estrutura, 'painel', `${largura}px`);
      assert.ok(m.largura / m.area >= 0.9, `${largura}px: painel com ${Math.round((m.largura / m.area) * 100)}% da área do app`);
      assert.equal(m.rolaNaHorizontal, false, `${largura}px: a página rola na horizontal`);
      assert.deepEqual(m.transbordam, [], `${largura}px: contêiner com rolagem horizontal`);
      assert.equal(m.cards.length, 6, `${largura}px: seis cards (${m.cards.map((c: any) => c.titulo).join(', ')})`);
      // Primeira linha: dois cards largos iguais e um estreito (1,5fr · 1,5fr · 1fr), com 16 px entre eles.
      const [a, b, c] = m.cards;
      assert.ok(a.y === b.y && b.y === c.y, `${largura}px: três cards na primeira linha`);
      assert.ok(Math.abs(a.l - b.l) <= 1 && Math.abs(a.l / c.l - 1.5) < 0.05, `${largura}px: 1,5 · 1,5 · 1 (${a.l}, ${b.l}, ${c.l})`);
      assert.equal(b.x - (a.x + a.l), 16, `${largura}px: 16 px entre os cards`);
      // No máximo dois cards tingidos.
      assert.ok(m.cards.filter((k: any) => k.tom).length <= 2, `${largura}px: no máximo dois cards tingidos`);
    }
    // Celular: Hoje segue no mi-2x1 (M1, #190), sem rolagem horizontal.
    const cel = await abrir(390);
    assert.equal(cel.estrutura, '2x1');
    assert.deepEqual(cel.transbordam, [], '390px: contêiner com rolagem horizontal');
    assert.equal(cel.rolaNaHorizontal, false, '390px: a página rola na horizontal');
  } finally {
    await navegador.close();
  }
});

test('o app raiz tira o teto da página só quando a moldura está na tela (#164)', () => {
  const index = readFileSync(resolve(process.cwd(), 'frontend/index.ts'), 'utf8');
  // Desenho Miami (14/12/2026): a moldura do app é própria; a tela de moldura enche a área (`.corpo cheio`).
  assert.match(index, /<div class="corpo \$\{this\.naMoldura\(tela\) \? 'cheio' : ''\}">/);
  // Moldura, e não o carregando, a falta de papel ou de conta (que vêm no lugar dela).
  assert.match(index, /naMoldura = \(tela: Tela \| undefined\) => !!tela\?\.moldura && this\.carregado && this\.liberada\(tela\) && !this\.faltaConta\(tela\);/);
  // Toda tela do corretor está na moldura (Hoje, Clientes, Imóveis, Estúdio, Página, Números, Ajustes,
  // Negociações e as de dentro delas). Lê cada entrada de TELAS, inclusive as de várias linhas.
  const bloco = index.slice(index.indexOf('const TELAS'), index.indexOf('\n};', index.indexOf('const TELAS')));
  const entradas = bloco.split(/\n  (?=\w+: \{)/).slice(1).map((e) => [e.slice(0, e.indexOf(':')), e] as const);
  assert.ok(entradas.length >= 14, `${entradas.length} telas lidas`);
  for (const [chave, corpo] of entradas) {
    if (!/papel: 'corretor'/.test(corpo)) continue;
    assert.match(corpo, /moldura: true/, `${chave} na moldura`);
  }
});
