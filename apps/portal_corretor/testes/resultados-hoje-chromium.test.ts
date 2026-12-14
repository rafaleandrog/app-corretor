import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { build } from 'esbuild';

// Cartão "Resultados" do Hoje (#285) no DOM de verdade (Chromium): 7/30 alternam e refazem a chamada pelo
// `chamarApi` (X-Conta da conta ativa), o link do relatório leva a Números no mesmo período, "De onde vêm"
// junta o que passa de 5 em "Outras" e a ausência é frase, nunca zero. Os primitivos `urbi-*` são elementos
// sem registro. Sem Playwright instalado (o CI do kit não traz navegador), pula.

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
const resultados = (dias) => window.contaVazia
  ? { dias, periodo: { de: '', ate: '' }, tem_negocios: false, leads_novos: 0, tempo_primeiro_contato_min: null, leads_com_contato: 0, leads_total: 0,
      visitas_marcadas: 0, negocios_abertos: 0, comissao_em_jogo_c: null, origens: [], parcial: false }
  : { dias, periodo: { de: '', ate: '' }, tem_negocios: true, leads_novos: dias === 7 ? 12 : 41, tempo_primeiro_contato_min: 38, leads_com_contato: 9, leads_total: 12,
      visitas_marcadas: 6, negocios_abertos: 23, comissao_em_jogo_c: 6150000, parcial: false,
      origens: [{ canal: 'pagina', leads: 5 }, { canal: 'instagram', leads: 3 }, { canal: 'indicacao', leads: 2 }, { canal: 'whatsapp', leads: 1 },
        { canal: 'portal', leads: 1 }, { canal: 'placa', leads: 1 }, { canal: 'nao_informada', leads: 1 }] };
window.chamadas = [];
// Gancho do teste: a primeira leitura de 30 dias pode ficar retida e falhar depois.
window.reterPrimeira30 = false;
window.falharRetida = null;
// Gancho geral: \`reter(rota)\` verdadeiro segura a resposta em \`retidas\` até o teste soltar (ou falhar) cada uma.
window.reter = null;
window.retidas = [];
window.navegou = [];
window.urbiVerso = {
  subRota: () => '/',
  href: (s) => '/portal_corretor' + s,
  navegarSub: (s) => window.navegou.push(s),
  usuario: () => ({ id: 1, nome: 'Marina' }),
  contexto: () => ({ conta: { resolucao: 'escopado', contas: [{ id: 100, nome: 'A' }, { id: 200, nome: 'B' }] } }),
  notificar: () => {},
  alertar: async () => {},
  confirmar: async () => true,
  api: async (rota, op) => {
    const [caminho, busca] = rota.split('?');
    if (caminho === '/inicio') {
      window.chamadas.push({ rota, conta: op?.headers?.['X-Conta'] ?? null });
      const dias = Number(new URLSearchParams(busca ?? '').get('dias') ?? 7);
      if (window.reter?.(rota)) await new Promise((soltar, falhar) => window.retidas.push({ rota, soltar, falhar }));
      if (window.reterPrimeira30 && dias === 30 && !window.falharRetida) await new Promise((_, rej) => { window.falharRetida = () => rej(new Error('rede')); });
      return { fila: [], passagens: [], agenda_hoje: [], primeiros_passos: [], sem_creci: false, semana: null, demo_disponivel: false,
        dica: { texto: 'Dica.', acao: null }, resultados: resultados(dias),
        pagina_30d: window.contaVazia ? null : { visitas: 120, cliques_whatsapp: 1, contatos: 2 } };
    }
    if (caminho === '/assistente/ia') return { assistente: true };
    return {};
  },
};
const raiz = document.getElementById('raiz');
const desenhar = () => render(renderHoje(desenhar), raiz);
desenhar();
// Nova entrada em Hoje (mesma conta): pede uma carga completa.
window.reabrir = () => { aoAbrirHoje(); desenhar(); };
window.profundo = (no) => {
  if (!no) return '';
  const partes = [];
  const andar = (n) => {
    if (n.nodeType === 3) partes.push(n.textContent);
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
window.cartao = () => window.todos(document, 'urbi-card').find((c) => c.getAttribute('titulo') === 'Resultados');
`;

async function montar(pw: any, contaVazia = false) {
  const pacote = await build({
    stdin: { contents: ENTRADA, resolveDir: process.cwd(), loader: 'ts' },
    bundle: true,
    write: false,
    format: 'iife',
    target: 'es2022',
    tsconfig: 'tsconfig.json',
    logLevel: 'silent',
  });
  const html = `<!doctype html><html><head><meta charset="utf-8"></head><body><div id="raiz"></div><script>window.contaVazia = ${contaVazia};</script><script>${pacote.outputFiles[0].text}</script></body></html>`;
  const navegador = await pw.chromium.launch();
  const pagina = await navegador.newPage({ viewport: { width: 1440, height: 900 } });
  await pagina.route(`${ORIGEM}/**`, (r: any) => r.fulfill({ contentType: 'text/html', body: html }));
  await pagina.goto(`${ORIGEM}/portal_corretor/`);
  await pagina.waitForFunction(() => (window as any).cartao());
  await pagina.waitForTimeout(100);
  return { navegador, pagina };
}

const lerCartao = (pagina: any) =>
  pagina.evaluate(() => {
    const w = window as any;
    const c = w.cartao();
    return {
      texto: w.profundo(c),
      kpis: w.todos(c, 'urbi-kpi').map((k: Element) => [k.getAttribute('rotulo'), String((k as any).valor).replace(/\u00a0/g, ' ')]),
      chips: w.todos(c, 'urbi-chips-atalho').map((k: Element) => k.getAttribute('ativo')),
      // O "carregando" é um `urbi-loading` sem registro: a frase está no atributo.
      carregando: w.todos(c, 'urbi-loading').map((k: Element) => k.getAttribute('mensagem')),
      // A lista de "De onde vêm" (o `urbi-lista` daqui não tem registro: lê-se o que a tela entregou a ele).
      origens: (w.todos(c, 'urbi-lista')[0]?.itens ?? []).map((o: any) => [o.rotulo, o.leads]),
    };
  });

test('Resultados: 7/30 alternam e refazem a chamada; relatório no mesmo período; origens com "Outras"', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const { navegador, pagina } = await montar(pw);
  try {
    let c = await lerCartao(pagina);
    assert.deepEqual(c.chips, ['7']);
    assert.deepEqual(c.kpis, [
      ['Leads novos', '12'],
      ['Tempo de primeiro contato', '38 min'],
      ['Visitas marcadas', '6'],
      ['Negócios em aberto', '23'],
      ['Comissão prevista em jogo', 'R$ 61.500,00'],
    ]);
    assert.match(c.texto, /Negócios de compra · 7 dias · criados no período/);
    assert.match(c.texto, /mediana; 9 de 12 leads com contato/);
    assert.match(c.texto, /se todos fecharem/);
    // Sua página (30 dias) (#327): os números da Página, sempre de 30 dias, e o atalho para ela.
    assert.match(c.texto, /Sua página \(30 dias\) 120 visitas · 1 clique no WhatsApp · 2 contatos Ver a Página/);
    await pagina.evaluate(() => {
      const w = window as any;
      w.todos(w.cartao(), 'urbi-botao').find((b: Element) => w.profundo(b) === 'Ver a Página').click();
    });
    assert.deepEqual(await pagina.evaluate(() => (window as any).navegou), ['/pagina']);
    // Cinco origens e o resto (Placa e Não informada) em "Outras (2)".
    // Empate (1 lead): pelo rótulo, "Não informada", "Placa", "Portal imobiliário", "WhatsApp" — os dois últimos ficam em "Outras".
    assert.deepEqual(c.origens, [['Minha página', 5], ['Instagram', 3], ['Indicação', 2], ['Não informada', 1], ['Placa', 1], ['Outras (2)', 2]]);
    const antes = await pagina.evaluate(() => (window as any).chamadas.length);
    assert.deepEqual(await pagina.evaluate(() => (window as any).chamadas.map((x: any) => x.rota)), ['/inicio?dias=7']);

    // 30 dias: refaz a chamada pelo chamarApi (com a conta ativa em X-Conta) e redesenha.
    await pagina.evaluate(() => {
      const w = window as any;
      w.todos(w.cartao(), 'urbi-chips-atalho')[0].dispatchEvent(new CustomEvent('urbi:chip-atalho:click', { detail: { id: '30' }, bubbles: true, composed: true }));
    });
    await pagina.waitForTimeout(150);
    const chamadas = await pagina.evaluate(() => (window as any).chamadas);
    assert.equal(chamadas.length, antes + 1);
    assert.deepEqual(chamadas.at(-1), { rota: '/inicio?dias=30', conta: '100' });
    c = await lerCartao(pagina);
    assert.deepEqual(c.chips, ['30']);
    assert.equal(c.kpis[0][1], '41');
    assert.match(c.texto, /Negócios de compra · 30 dias/);

    // Ver relatório completo: Números, relatório Resumo, no período do cartão.
    await pagina.evaluate(() => {
      const w = window as any;
      w.todos(w.cartao(), 'urbi-botao').find((b: Element) => w.profundo(b) === 'Ver relatório completo').click();
    });
    await pagina.waitForTimeout(50);
    assert.equal(await pagina.evaluate(() => location.pathname + location.search), '/portal_corretor/numeros?relatorio=resumo&dias=30');

    // De volta a 7 dias.
    await pagina.evaluate(() => {
      const w = window as any;
      w.todos(w.cartao(), 'urbi-chips-atalho')[0].dispatchEvent(new CustomEvent('urbi:chip-atalho:click', { detail: { id: '7' }, bubbles: true, composed: true }));
    });
    await pagina.waitForTimeout(150);
    assert.equal((await lerCartao(pagina)).kpis[0][1], '12');
  } finally {
    await navegador.close();
  }
});

test('Resultados de conta vazia: frases no lugar dos zeros', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const { navegador, pagina } = await montar(pw, true);
  try {
    const c = await lerCartao(pagina);
    for (const frase of ['Ainda sem leads. Cadastre um cliente ou publique sua Página.', 'Sem contato registrado ainda', 'Nenhuma visita marcada neste período', 'Nenhum negócio em aberto', 'Quando chegarem leads, mostramos por onde vieram.']) {
      assert.ok(c.texto.includes(frase), `falta a frase: ${frase}`);
    }
    // Nenhum KPI numérico com zero: só a comissão, que diz "—".
    assert.deepEqual(c.kpis, [['Comissão prevista em jogo', '—']]);
    assert.match(c.texto, /Sua página não está no ar\. Abrir a Página/);
  } finally {
    await navegador.close();
  }
});

test('Resultados: falha atrasada de uma leitura velha não vira erro sobre os dados de uma carga mais nova', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const { navegador, pagina } = await montar(pw);
  try {
    // O corretor troca para 30 dias; a leitura fica retida no meio do caminho.
    await pagina.evaluate(() => {
      const w = window as any;
      w.reterPrimeira30 = true;
      w.todos(w.cartao(), 'urbi-chips-atalho')[0].dispatchEvent(new CustomEvent('urbi:chip-atalho:click', { detail: { id: '30' }, bubbles: true, composed: true }));
    });
    await pagina.waitForFunction(() => (window as any).falharRetida);
    // No meio, uma carga completa de Hoje começa e termina trazendo os resultados de 30 dias.
    await pagina.evaluate(() => (window as any).reabrir());
    await pagina.waitForFunction(() => {
      const w = window as any;
      const c = w.cartao();
      return c && w.todos(c, 'urbi-kpi')[0]?.getAttribute('rotulo') === 'Leads novos';
    });
    // Agora a leitura velha falha.
    await pagina.evaluate(() => (window as any).falharRetida());
    await pagina.waitForTimeout(150);
    const c = await lerCartao(pagina);
    assert.equal(c.kpis[0][1], '41');
    assert.ok(!c.texto.includes('Não foi possível carregar os resultados'), 'o banner de erro não pode cobrir dados válidos');
    assert.ok(!c.texto.includes('Carregando os resultados'));
  } finally {
    await navegador.close();
  }
});

/** Troca o período do cartão pelo chip, como o corretor. */
const trocarPeriodo = (pagina: any, dias: '7' | '30') =>
  pagina.evaluate((id: string) => {
    const w = window as any;
    w.todos(w.cartao(), 'urbi-chips-atalho')[0].dispatchEvent(new CustomEvent('urbi:chip-atalho:click', { detail: { id }, bubbles: true, composed: true }));
  }, dias);

/** Solta a resposta retida da rota (a primeira que bate) e espera o redesenho. */
async function soltar(pagina: any, rota: string) {
  await pagina.waitForFunction((r: string) => (window as any).retidas.some((x: any) => x.rota === r), rota);
  await pagina.evaluate((r: string) => {
    const w = window as any;
    const i = w.retidas.findIndex((x: any) => x.rota === r);
    w.retidas.splice(i, 1)[0].soltar();
  }, rota);
  await pagina.waitForTimeout(150);
}

test('Resultados (B5): a carga completa de 7 dias que chega depois da leitura de 30 não troca os números de 30', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const { navegador, pagina } = await montar(pw);
  try {
    // Nova entrada em Hoje: a carga completa (7 dias) fica retida.
    await pagina.evaluate(() => {
      const w = window as any;
      w.reter = (rota: string) => rota === '/inicio?dias=7';
      w.reabrir();
    });
    await pagina.waitForFunction(() => (window as any).retidas.length === 1);
    // Com a carga em voo, o corretor troca para 30; a leitura de 30 chega primeiro.
    await trocarPeriodo(pagina, '30');
    await pagina.waitForTimeout(150);
    let c = await lerCartao(pagina);
    assert.equal(c.kpis[0]?.[1], '41');
    // Agora chega a carga completa de 7: a fila e o resto entram; os resultados de 7 não.
    await soltar(pagina, '/inicio?dias=7');
    c = await lerCartao(pagina);
    assert.deepEqual(c.chips, ['30']);
    assert.equal(c.kpis[0]?.[1], '41', 'os números de 30 seguem no cartão');
    assert.match(c.texto, /Negócios de compra · 30 dias/);
    assert.ok(!c.texto.includes('Não foi possível carregar os resultados'), 'sem banner: a leitura vigente deu certo');
    assert.deepEqual(c.carregando, []);
  } finally {
    await navegador.close();
  }
});

test('Resultados (B5): com a carga completa em voo depois da troca, o cartão diz "carregando", não erro', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const { navegador, pagina } = await montar(pw);
  try {
    // O corretor troca para 30 e a leitura fica retida; no meio, uma nova entrada pede a carga completa (30), também retida.
    await pagina.evaluate(() => {
      (window as any).reter = (rota: string) => rota === '/inicio?dias=30';
    });
    await trocarPeriodo(pagina, '30');
    await pagina.waitForFunction(() => (window as any).retidas.length === 1);
    await pagina.evaluate(() => (window as any).reabrir());
    await pagina.waitForFunction(() => (window as any).retidas.length === 2);
    await pagina.waitForTimeout(100);
    let c = await lerCartao(pagina);
    assert.deepEqual(c.chips, ['30']);
    assert.deepEqual(c.carregando, ['Carregando os resultados...'], 'em voo e sem os números de 30: carregando');
    assert.ok(!c.texto.includes('Não foi possível carregar os resultados'), 'nada falhou: sem banner');
    // A carga completa (a vigente) chega e traz 30; a leitura velha, que chega depois, não muda nada.
    await pagina.evaluate(() => {
      const w = window as any;
      w.retidas.pop().soltar();
    });
    await pagina.waitForTimeout(150);
    c = await lerCartao(pagina);
    assert.equal(c.kpis[0]?.[1], '41');
    await pagina.evaluate(() => {
      const w = window as any;
      w.retidas.pop().falhar(new Error('rede'));
    });
    await pagina.waitForTimeout(150);
    c = await lerCartao(pagina);
    assert.equal(c.kpis[0]?.[1], '41');
    assert.ok(!c.texto.includes('Não foi possível carregar os resultados'));
    assert.deepEqual(c.carregando, []);
  } finally {
    await navegador.close();
  }
});
