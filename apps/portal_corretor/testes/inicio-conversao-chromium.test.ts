import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { build } from 'esbuild';

// Início e Conversão (I3, #382) no DOM de verdade (Chromium): as quatro taxas, cada uma com a fração; "poucos
// casos" e a frase sem casos; o período e os filtros na URL; a tabela "Da visita à Página até a venda"; a
// Conversão com gráfico, frase, "Etapa por etapa" e "Por origem"; e o celular a 390 px sem rolagem lateral.
// Os primitivos `urbi-*` são elementos sem registro: o teste lê o que a tela entregou a eles. Sem Playwright
// instalado (o CI do kit não traz navegador), pula.

function playwright(): any {
  try {
    return createRequire(import.meta.url)('playwright');
  } catch {
    return null;
  }
}

const ORIGEM = 'https://app.exemplo';

const ENTRADA = `
import { render } from 'lit';
import { renderHoje, aoAbrirHoje } from './frontend/telas/inicio';
import { renderNumeros, aoAbrirNumeros } from './frontend/telas/desempenho';
const taxa = (num, den, pct, texto, extra = {}) => ({ num, den, pct, forma: pct === null ? (den === 0 ? 'frase' : 'fracao') : 'porcentagem', texto, ...extra });
const CENARIOS = {
  cheio: {
    contato_venda: taxa(2, 38, 5.3, '5,3% · 2 de 38', { coorte_dias: 90, anterior: { num: 2, den: 44, pct: 4.5 } }),
    anuncio_contato: taxa(38, 1810, 2.1, '2,1% · 38 de 1.810'),
    contato_visita: taxa(12, 38, 31.6, '31,6% · 12 de 38'),
    visita_venda: taxa(2, 12, 16.7, '16,7% · 2 de 12', { coorte_dias: 90 }),
  },
  poucos: {
    contato_venda: taxa(1, 6, null, '1 de 6 · poucos casos', { coorte_dias: 90 }),
    anuncio_contato: taxa(3, 8, null, '3 de 8 · poucos casos'),
    contato_visita: taxa(2, 6, null, '2 de 6 · poucos casos'),
    visita_venda: taxa(0, 0, null, 'Ainda sem visitas neste período', { coorte_dias: 90 }),
  },
};
const passo = (p, contagem, passagem) => ({ passo: p, contagem, passagem });
const FUNIL = [
  passo('viram_anuncios', 1810, null),
  passo('contato', 38, taxa(38, 1810, 2.1, '1810 → 38 · 2,1%')),
  passo('marcaram_visita', 14, taxa(14, 38, 36.8, '38 → 14 · 36,8%')),
  passo('visitaram', 12, taxa(12, 14, 85.7, '14 → 12 · 85,7%')),
  passo('proposta', 5, taxa(5, 12, null, '12 → 5 · poucos casos')),
  passo('compraram', 2, taxa(2, 5, null, '5 → 2 · poucos casos')),
];
const ponto = (inicio, num, den) => ({ inicio, contato_visita: { num, den, pct: den >= 10 ? Math.round((num / den) * 1000) / 10 : null } });
const conversao = (cenario, dias, filtros) => ({
  periodo: { de: '', ate: '' }, dias, filtros: {}, taxas: CENARIOS[cenario], funil: FUNIL,
  evolucao: [ponto('2026-11-16', 5, 12), ponto('2026-11-23', 6, 12), ponto('2026-11-30', 4, 9)],
  evolucao_anterior: [ponto('2026-08-18', 3, 12), ponto('2026-08-25', 1, 3), ponto('2026-09-01', 4, 13)],
  por_origem: [
    { canal: 'pagina', contatos: 21, visitas: 6, propostas: 2, vendas: 1, contato_venda: taxa(1, 21, 4.8, '4,8% · 1 de 21') },
    { canal: 'instagram', contatos: 11, visitas: 3, propostas: 1, vendas: 0, contato_venda: taxa(0, 11, 0, '0% · 0 de 11') },
    { canal: 'indicacao', contatos: 6, visitas: 3, propostas: 2, vendas: 1, contato_venda: taxa(1, 6, null, '1 de 6 · poucos casos') },
  ],
  sem_imovel: filtros.includes('imovel_id=') ? 9 : null,
});
window.cenario = 'cheio';
window.chamadas = [];
window.navegou = [];
window.contasTeste = [{ id: 100, nome: 'A' }, { id: 200, nome: 'B' }];
window.urbiVerso = {
  subRota: () => location.pathname.replace(/^\\/portal_corretor/, '') || '/',
  href: (s) => '/portal_corretor' + s,
  navegarSub: (s) => window.navegou.push(s),
  usuario: () => ({ id: 1, nome: 'Marina' }),
  contexto: () => ({ conta: { resolucao: 'escopado', contas: window.contasTeste, contaEscrita: 100 } }),
  notificar: () => {},
  alertar: async () => {},
  confirmar: async () => true,
  api: async (rota, op) => {
    const [caminho, busca = ''] = rota.split('?');
    window.chamadas.push({ rota, conta: op?.headers?.['X-Conta'] ?? null });
    const dias = Number(new URLSearchParams(busca).get('dias') ?? 30);
    if (caminho === '/inicio') {
      return { fila: [], passagens: [], agenda_hoje: [], primeiros_passos: [], sem_creci: false, semana: null, demo_disponivel: false,
        decisoes_pendentes: window.decisoes ?? 2, dica: { texto: 'Dica.', acao: null },
        resultados: { dias: 7, periodo: { de: '', ate: '' }, tem_negocios: true, leads_novos: 1, tempo_primeiro_contato_min: null, leads_com_contato: 0, leads_total: 1, visitas_marcadas: 0, negocios_abertos: 7,
          comissao_em_jogo_c: 3800000, origens: [], indisponivel: {}, parcial: false,
          vendido_mes: { valor_c: 123000000, negocios: 2 }, comissao_fechada_mes: { valor_c: 6150000, negocios: 2 }, comissao_prevista: { valor_c: 3800000, negocios: 7, sem_ponderar_c: 9000000 } } };
    }
    if (caminho === '/numeros') {
      return { dias, origem: null, origens_disponiveis: ['pagina', 'instagram'], conversao: conversao(window.cenario, dias, busca),
        o_que_melhorar: { texto: 'Leitura.', motivo: null, clientes: 0 }, melhores_origens: [], atual: { leads: 0 }, anterior: { leads: 0 } };
    }
    if (caminho === '/imoveis/7') return { id: 7, codigo: 'IM-0007', titulo: 'Casa no Lago' };
    if (caminho === '/imoveis') return { dados: [{ id: 7, codigo: 'IM-0007', titulo: 'Casa no Lago' }] };
    if (caminho === '/assistente/ia') return { assistente: true };
    return {};
  },
};
const raiz = document.getElementById('raiz');
window.tela = 'inicio';
const desenhar = () => render(window.tela === 'inicio' ? renderHoje(desenhar) : renderNumeros(desenhar), raiz);
window.desenhar = desenhar;
window.abrir = () => { (window.tela === 'inicio' ? aoAbrirHoje : aoAbrirNumeros)(); desenhar(); };
window.profundo = (no) => {
  if (!no) return '';
  const partes = [];
  const andar = (n) => {
    if (n.nodeType === 3) partes.push(n.textContent);
    if (n.nodeType === 1) for (const a of ['titulo', 'mensagem', 'rotulo', 'label']) if (n.getAttribute(a)) partes.push(n.getAttribute(a));
    if (n.shadowRoot) andar(n.shadowRoot);
    for (const f of n.childNodes) andar(f);
  };
  andar(no);
  return partes.join(' ').replace(/\\s+/g, ' ').trim();
};
window.todos = (raiz, seletor) => {
  const achados = [];
  const fila = [raiz];
  while (fila.length) {
    const n = fila.shift();
    for (const e of n.querySelectorAll?.('*') ?? []) {
      if (e.matches(seletor)) achados.push(e);
      if (e.shadowRoot) fila.push(e.shadowRoot);
    }
  }
  return achados;
};
window.kpis = () => window.todos(document, 'urbi-kpi').map((k) => [k.getAttribute('rotulo'), String(k.valor).replace(/\\u00a0/g, ' ')]);
`;

async function montar(pw: any, tela: 'inicio' | 'conversao', opcoes: { cenario?: string; largura?: number; url?: string; decisoes?: number } = {}) {
  const pacote = await build({ stdin: { contents: ENTRADA, resolveDir: process.cwd(), loader: 'ts' }, bundle: true, write: false, format: 'iife', target: 'es2022', tsconfig: 'tsconfig.json', logLevel: 'silent' });
  const html = `<!doctype html><html><head><meta charset="utf-8"></head><body><div id="raiz"></div><script>${pacote.outputFiles[0].text}</script></body></html>`;
  const navegador = await pw.chromium.launch();
  const pagina = await navegador.newPage({ viewport: { width: opcoes.largura ?? 1440, height: 900 } });
  await pagina.route(`${ORIGEM}/**`, (r: any) => r.fulfill({ contentType: 'text/html', body: html }));
  await pagina.goto(`${ORIGEM}/portal_corretor${opcoes.url ?? (tela === 'inicio' ? '/' : '/numeros')}`);
  await pagina.evaluate(([t, c, d]: [string, string, number | undefined]) => {
    const w = window as any;
    w.tela = t;
    w.cenario = c;
    if (d !== undefined) w.decisoes = d;
    w.abrir();
  }, [tela, opcoes.cenario ?? 'cheio', opcoes.decisoes]);
  await pagina.waitForFunction(() => (window as any).kpis().length >= 3, null, { timeout: 5000 });
  await pagina.waitForTimeout(100);
  return { navegador, pagina };
}

/** Todo "%" do texto vem com a contagem real ao lado: "N de M" ou "N → M". */
function percentualSemContagem(texto: string): string[] {
  const sobras: string[] = [];
  for (const parte of texto.split(/(?<=%)/)) {
    if (!parte.includes('%')) continue;
    const m = /(\d+(?:[.,]\d+)?)%/.exec(parte);
    if (!m) continue;
    const em = texto.indexOf(parte) + parte.indexOf(m[0]);
    const janela = texto.slice(Math.max(0, em - 18), em + m[0].length + 18);
    if (!/\d[\d.]* de \d[\d.]*|\d[\d.]* → \d[\d.]*/.test(janela)) sobras.push(janela);
  }
  return sobras;
}

test('Início: período 90 dias na URL, quatro taxas com a fração, funil, dinheiro e decisões; troca de período refaz a leitura', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const { navegador, pagina } = await montar(pw, 'inicio');
  try {
    const k = await pagina.evaluate(() => (window as any).kpis());
    assert.deepEqual(
      k.filter(([r]: [string]) => /vira/.test(r)),
      [['Contato vira venda', '5,3% · 2 de 38'], ['Visita à Página vira contato', '2,1% · 38 de 1.810'], ['Contato vira visita', '31,6% · 12 de 38'], ['Visita vira venda', '16,7% · 2 de 12']],
    );
    assert.deepEqual(k.filter(([r]: [string]) => /Vendido|Comissão/.test(r)).map(([r]: [string]) => r), ['Vendido no mês', 'Comissão fechada no mês', 'Comissão prevista']);
    const texto = await pagina.evaluate(() => (window as any).profundo(document.getElementById('raiz')));
    assert.match(texto, /Últimos 90 dias · comparado com os 90 anteriores/);
    assert.match(texto, /2 decisões esperam você/);
    assert.match(texto, /2 vendas/);
    assert.match(texto, /7 negócios abertos/);
    assert.deepEqual(percentualSemContagem(texto), [], 'todo "%" aparece com "N de M"');
    // A tabela do funil entrega as seis etapas e o texto de cada passagem como a rota devolveu.
    const funil = await pagina.evaluate(() => {
      const w = window as any;
      const tab = w.todos(document, 'urbi-tabela')[0];
      return { etapas: tab.linhas.map((l: any) => l.passo), anterior: tab.colunas.find((c: any) => c.id === 'anterior').valor(tab.linhas[1]), quantos: tab.colunas.find((c: any) => c.id === 'quantos').valor(tab.linhas[0]) };
    });
    assert.deepEqual(funil.etapas, ['viram_anuncios', 'contato', 'marcaram_visita', 'visitaram', 'proposta', 'compraram']);
    assert.equal(funil.anterior, '1810 → 38 · 2,1%');
    assert.equal(funil.quantos, '1.810');
    // Nenhum botão "Ver" enquanto "Para você" (I4) não existe; o atalho para a Conversão leva ao período.
    assert.equal(await pagina.evaluate(() => (window as any).chamadas.filter((c: any) => c.rota.startsWith('/numeros')).map((c: any) => c.rota)[0]), '/numeros?dias=90');
    await pagina.evaluate(() => (window as any).todos(document, 'urbi-botao').find((b: Element) => /Ver a conversão/.test((b as any).textContent))?.click());
    assert.equal(await pagina.evaluate(() => location.pathname + location.search), '/portal_corretor/numeros?relatorio=conversao&dias=90');
    // 30 dias: a URL guarda o período e a leitura é refeita.
    await pagina.evaluate(() => (window as any).todos(document, 'urbi-chips-atalho').find((c: Element) => c.getAttribute('ativo') === '90').dispatchEvent(new CustomEvent('urbi:chip-atalho:click', { detail: { id: '30' } })));
    await pagina.waitForFunction(() => (window as any).chamadas.some((c: any) => c.rota === '/numeros?dias=30'));
    assert.match(await pagina.evaluate(() => location.search), /dias=30/);
    assert.match(await pagina.evaluate(() => (window as any).profundo(document.getElementById('raiz'))), /Últimos 30 dias · comparado com os 30 anteriores/);
  } finally {
    await navegador.close();
  }
});

test('Início: poucos casos mostram só a fração; sem casos, a frase, nunca "0%"; sem decisões, sem aviso', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const { navegador, pagina } = await montar(pw, 'inicio', { cenario: 'poucos', decisoes: 0 });
  try {
    const k = await pagina.evaluate(() => (window as any).kpis());
    assert.deepEqual(k.filter(([r]: [string]) => /vira/.test(r)).map(([r, v]: [string, string]) => [r, v]), [
      ['Contato vira venda', '1 de 6 · poucos casos'], ['Visita à Página vira contato', '3 de 8 · poucos casos'], ['Contato vira visita', '2 de 6 · poucos casos'],
    ]);
    const texto = await pagina.evaluate(() => (window as any).profundo(document.getElementById('raiz')));
    assert.match(texto, /Ainda sem visitas neste período/, 'sem casos, a frase no lugar do número');
    assert.doesNotMatch(texto.split('Da visita à Página até a venda')[0], /\d%/, 'nenhuma porcentagem com poucos casos ou sem casos');
    assert.doesNotMatch(texto, /decisões? esperam? você/);
  } finally {
    await navegador.close();
  }
});

test('Início no celular (390 px): sem rolagem lateral e com as taxas, o dinheiro e a tabela', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const { navegador, pagina } = await montar(pw, 'inicio', { largura: 390 });
  try {
    const m = await pagina.evaluate(() => ({ largura: document.documentElement.scrollWidth, janela: window.innerWidth, kpis: (window as any).kpis().length }));
    assert.ok(m.largura <= m.janela, `nada passa da borda: ${m.largura} > ${m.janela}`);
    assert.equal(m.kpis, 7, 'quatro taxas e três valores em dinheiro, uma vez só');
  } finally {
    await navegador.close();
  }
});

test('Conversão: filtros na URL, aviso dos sem imóvel, quatro taxas, gráfico com duas séries, frase, etapa por etapa e por origem', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const { navegador, pagina } = await montar(pw, 'conversao');
  try {
    const k = await pagina.evaluate(() => (window as any).kpis());
    assert.deepEqual(k.map(([r]: [string]) => r), ['Contato vira venda', 'Visita à Página vira contato', 'Contato vira visita', 'Visita vira venda']);
    assert.equal((await pagina.evaluate(() => (window as any).chamadas.find((c: any) => c.rota.startsWith('/numeros')).rota)), '/numeros?dias=90', 'abre em 90 dias');
    const d = await pagina.evaluate(() => {
      const w = window as any;
      const graf = w.todos(document, 'urbi-grafico-linha')[0];
      const tabelas = w.todos(document, 'urbi-tabela');
      return {
        texto: w.profundo(document.getElementById('raiz')),
        formato: graf.getAttribute('formato'),
        series: graf.series.map((s: any) => [s.rotulo, s.valores]),
        categorias: graf.categorias,
        origem: tabelas[1].linhas.map((l: any) => tabelas[1].colunas.find((c: any) => c.id === 'taxa').valor(l)),
        seletor: !!w.todos(document, 'urbi-seletor-objeto')[0],
        selects: w.todos(document, 'urbi-select').map((s: Element) => s.getAttribute('label')),
        chips: w.todos(document, 'urbi-chips-atalho')[0].opcoes.map((o: any) => o.rotulo),
      };
    });
    assert.equal(d.formato, 'porcentagem');
    assert.deepEqual(d.series.map(([r]: [string]) => r), ['Estes 90 dias', '90 dias anteriores']);
    assert.deepEqual(d.series[0][1], [41.7, 50, null], 'a série do período, só com o que a rota devolveu (poucos casos = lacuna)');
    assert.equal(d.categorias.length, 3);
    assert.deepEqual(d.chips, ['30 dias', '90 dias', '12 meses']);
    assert.deepEqual(d.selects, ['Origem', 'Tipo']);
    assert.ok(d.seletor, 'o filtro por imóvel é o urbi-seletor-objeto');
    assert.match(d.texto, /De cada 100 pessoas que entraram em contato, 5 compraram \(2 de 38\)\. Nos 90 dias anteriores foram 4,5% \(2 de 44\)\./);
    assert.match(d.texto, /Etapa por etapa/);
    assert.deepEqual(d.origem, ['4,8% · 1 de 21', '0% · 0 de 11', '1 de 6 · poucos casos']);
    assert.deepEqual(percentualSemContagem(d.texto), [], 'todo "%" aparece com a contagem');
    // Escolher um imóvel: a URL guarda o filtro, a leitura leva `imovel_id` e o aviso traz o número de fora.
    await pagina.evaluate(() => (window as any).todos(document, 'urbi-seletor-objeto')[0].dispatchEvent(new CustomEvent('urbi:seletor-objeto-selecionou', { detail: { id: 7, id_legivel: 'IM-0007 · Casa no Lago' } })));
    await pagina.waitForFunction(() => (window as any).chamadas.some((c: any) => c.rota === '/numeros?dias=90&imovel_id=7'));
    assert.match(await pagina.evaluate(() => location.search), /imovel=7/);
    await pagina.waitForFunction(() => /9 negócios ainda sem imóvel ficam de fora/.test((window as any).profundo(document.getElementById('raiz'))));
    // Tipo e origem entram na mesma leitura.
    await pagina.evaluate(() => (window as any).todos(document, 'urbi-select').find((s: Element) => s.getAttribute('label') === 'Tipo').dispatchEvent(new CustomEvent('urbi:select-change', { detail: { valor: 'casa' } })));
    await pagina.waitForFunction(() => (window as any).chamadas.some((c: any) => c.rota === '/numeros?dias=90&imovel_id=7&tipo=casa'));
    // 12 meses.
    await pagina.evaluate(() => (window as any).todos(document, 'urbi-chips-atalho')[0].dispatchEvent(new CustomEvent('urbi:chip-atalho:click', { detail: { id: '365' } })));
    await pagina.waitForFunction(() => (window as any).chamadas.some((c: any) => c.rota === '/numeros?dias=365&imovel_id=7&tipo=casa'));
    assert.deepEqual(await pagina.evaluate(() => (window as any).todos(document, 'urbi-grafico-linha')[0].series.map((x: any) => x.rotulo)), ['Estes 12 meses', '12 meses anteriores']);
  } finally {
    await navegador.close();
  }
});

test('Conversão com poucos casos: frase só com a fração; 390 px sem rolagem lateral e sem o filtro de tipo', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const { navegador, pagina } = await montar(pw, 'conversao', { cenario: 'poucos', largura: 390 });
  try {
    const d = await pagina.evaluate(() => {
      const w = window as any;
      return {
        texto: w.profundo(document.getElementById('raiz')),
        largura: document.documentElement.scrollWidth,
        janela: window.innerWidth,
        selects: w.todos(document, 'urbi-select').map((s: Element) => s.getAttribute('label')),
      };
    });
    assert.match(d.texto, /De 6 pessoas que entraram em contato, 1 comprou \(poucos casos\)\./);
    assert.doesNotMatch(d.texto, /5 compraram|100 pessoas/);
    assert.ok(d.largura <= d.janela, `nada passa da borda: ${d.largura} > ${d.janela}`);
    assert.deepEqual(d.selects, ['Origem'], 'no celular: período, imóvel e origem');
  } finally {
    await navegador.close();
  }
});
