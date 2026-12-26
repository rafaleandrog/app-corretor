import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { build } from 'esbuild';

// #292 no DOM de verdade (Chromium): a página pública manda **um** sinal de visita por aba e por dia
// (recarregar não conta de novo; outra aba conta), um sinal `whatsapp` por toque num botão de WhatsApp,
// nada na prévia, nada sem `url_sinal` e nada com `navigator.webdriver`. E a aba Números da
// tela Página (R5-20) nos seus estados. Rotas e envio simulados, sem rede. Sem Playwright, pula.

function playwright(): any {
  try {
    return createRequire(import.meta.url)('playwright');
  } catch {
    return null;
  }
}

const ORIGEM = 'https://app.exemplo';
const SINAL = 'https://app.exemplo/api/wh/portal_corretor/wh_sinal';

const ENTRADA = `
import { render } from 'lit';
import './frontend/publico/pagina-publica';
import { numerosDaPagina } from './frontend/telas/pagina';
window.sinais = [];
const fetchOriginal = window.fetch;
window.fetch = async (url, op) => {
  window.sinais.push({ url: String(url), corpo: op && op.body ? JSON.parse(op.body) : null, keepalive: !!(op && op.keepalive) });
  return new Response('{"ok":true}', { headers: { 'Content-Type': 'application/json' } });
};
const pagina = (o = {}) => ({
  endereco: 'corretor', nome: 'Corretor Exemplo', creci: null, telefone: '+5561999990000', cor: '#0B5394', foto_url: null,
  url_formulario: null, url_sinal: o.semSinal ? undefined : '${SINAL}', tema_visual: 'classico',
  blocos: [
    { tipo: 'apresentacao', ativo: true, titulo: 'Oi', texto: 'Atendo no Sudoeste.' },
    { tipo: 'contato', ativo: true, whatsapp: true, whatsapp_fixo: true, instagram: null },
    ...(o.comImovel ? [{ tipo: 'imoveis', ativo: true, titulo: 'Imóveis' }] : []),
  ],
});
let dados = null;
// O servidor resolve o endereço apando, cortando em 40 e pondo em minúsculas (backend/publico.ts): a vitrine
// devolve o endereço canônico do \`c\` pedido, como a de verdade.
window.urbiVerso = { api: async (url) => {
  const c = new URL(String(url), location.origin).searchParams.get('c') || '';
  const pg = { ...dados.pagina, endereco: c.trim().slice(0, 40).toLowerCase() };
  if (String(url).includes('/vitrine/imovel')) return { pagina: pg, imovel: { codigo: 'IM-0001', tipo: 'casa', titulo: 'Casa', fotos: [], caracteristicas: [] } };
  return { ...dados, pagina: pg };
} };
window.montar = async (o = {}) => {
  document.body.innerHTML = '';
  const el = document.createElement('pc-pagina-publica');
  dados = { pagina: pagina(o), imoveis: o.comImovel ? [{ codigo: 'IM-0001', tipo: 'casa', titulo: 'Casa', capa: null, preco_c: 100000000 }] : [] };
  if (o.previa) el.previa = dados;
  document.body.appendChild(el);
  for (let i = 0; i < 50 && !el.shadowRoot?.querySelector('a.zap-fixo'); i++) await new Promise((r) => setTimeout(r, 10));
  await el.updateComplete;
};
window.cartao = (n, noAr) => {
  document.body.innerHTML = '<div id="c"></div>';
  const c = document.getElementById('c');
  render(numerosDaPagina(n, noAr, { dias: n?.dias ?? 30, aoEscolher: () => {}, aoTentar: () => {} }), c);
  return {
    texto: c.textContent.replace(/\\s+/g, ' ').trim(),
    kpis: [...c.querySelectorAll('urbi-kpi')].map((k) => [k.getAttribute('rotulo'), k.getAttribute('valor')]),
    titulos: [...c.querySelectorAll('urbi-card')].map((k) => k.getAttribute('titulo')),
  };
};
`;

test('#292 no Chromium: visita uma vez por aba e dia, toque no WhatsApp, prévia e robô não contam; a aba Números', async (t) => {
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
  const html = `<!doctype html><html><head><meta charset="utf-8"></head><body style="margin:0"></body><script>${pacote.outputFiles[0].text}</script></html>`;
  const navegador = await pw.chromium.launch();
  try {
    // Navegador de pessoa: o Playwright liga `navigator.webdriver`; aqui ele volta a falso.
    const contexto = await navegador.newContext({ viewport: { width: 390, height: 844 } });
    await contexto.addInitScript(() => Object.defineProperty(Navigator.prototype, 'webdriver', { get: () => false }));
    const abrir = async (ctx: any, busca = '?c=corretor') => {
      const p = await ctx.newPage();
      const erros: string[] = [];
      p.on('pageerror', (e: Error) => erros.push(e.message));
      await p.route(`${ORIGEM}/**`, (r: any) => r.fulfill({ contentType: 'text/html', body: html }));
      await p.goto(`${ORIGEM}/portal_corretor/p${busca}`);
      return { p, erros };
    };
    const sinais = (p: any) => p.evaluate(() => (window as any).sinais.map((s: any) => s.corpo.tipo));

    const { p, erros } = await abrir(contexto);
    await p.evaluate(() => (window as any).montar());
    assert.deepEqual(await sinais(p), ['visita']);
    const primeiro = await p.evaluate(() => (window as any).sinais[0]);
    assert.deepEqual(primeiro, { url: SINAL, corpo: { tipo: 'visita' }, keepalive: true }, 'só o tipo, com keepalive');
    // Carregar de novo na mesma aba: não conta de novo.
    await p.evaluate(() => (window as any).montar());
    assert.deepEqual(await sinais(p), ['visita'], 'montar de novo na mesma aba: a mesma visita');
    await p.reload();
    await p.evaluate(() => (window as any).montar());
    assert.deepEqual(await sinais(p), [], 'recarregou: a mesma visita (o envio novo da aba recarregada fica vazio)');
    // Toque no botão fixo: um sinal `whatsapp`; dois toques no mesmo segundo contam um.
    await p.evaluate(() => {
      (window as any).sinais = [];
      const a = document.querySelector('pc-pagina-publica')!.shadowRoot!.querySelector('a.zap-fixo') as HTMLAnchorElement;
      a.addEventListener('click', (e) => e.preventDefault());
      a.click();
      a.click();
    });
    assert.deepEqual(await sinais(p), ['whatsapp']);
    assert.equal(erros.length, 0, erros.join('\n'));

    // Outra aba: outra visita. A ficha de um imóvel também conta.
    const outra = await abrir(contexto, '?c=corretor&i=IM-0001');
    await outra.p.evaluate(() => (window as any).montar());
    assert.deepEqual(await sinais(outra.p), ['visita'], 'ficha em outra aba: uma visita');

    // Prévia (editor) e página sem `url_sinal` (publicada antes da medição): nada sai.
    const previa = await abrir(contexto, '?c=outra');
    await previa.p.evaluate(() => (window as any).montar({ previa: true }));
    await previa.p.evaluate(() => {
      const a = document.querySelector('pc-pagina-publica')!.shadowRoot!.querySelector('a.zap-fixo') as HTMLAnchorElement;
      a.addEventListener('click', (e) => e.preventDefault());
      a.click();
    });
    assert.deepEqual(await sinais(previa.p), [], 'na prévia nada conta');
    const antiga = await abrir(contexto, '?c=antiga');
    await antiga.p.evaluate(() => (window as any).montar({ semSinal: true }));
    assert.deepEqual(await sinais(antiga.p), [], 'sem url_sinal, nada');
    await contexto.close();

    // Navegador automatizado (webdriver ligado, o padrão do Playwright): não conta.
    const robo = await navegador.newContext();
    const r = await abrir(robo, '?c=robo');
    await r.p.evaluate(() => (window as any).montar());
    assert.deepEqual(await sinais(r.p), [], 'navigator.webdriver: nada');
    // Toque no botão fixo de WhatsApp com webdriver ligado: também não sai sinal (o link segue abrindo).
    await r.p.evaluate(() => {
      const a = document.querySelector('pc-pagina-publica')!.shadowRoot!.querySelector('a.zap-fixo') as HTMLAnchorElement;
      a.addEventListener('click', (e) => e.preventDefault());
      a.click();
    });
    assert.deepEqual(await sinais(r.p), [], 'navigator.webdriver: toque no WhatsApp também não conta');

    // ---- A aba Números (R5-20) nos estados. Ausência é traço e frase, nunca zero.
    type Saida = { texto: string; kpis: [string, string][]; titulos: string[] };
    const cartao = (n: unknown, noAr: boolean) => r.p.evaluate(([n, noAr]: [unknown, boolean]) => (window as any).cartao(n, noAr), [n, noAr]) as Promise<Saida>;
    const antigo = new Date(Date.now() - 60 * 86400e3).toISOString();
    const horarios = { linhas: ['seg', 'ter', 'qua', 'qui', 'sex', 'sab', 'dom'], colunas: ['6h', '9h', '12h', '15h', '18h', '21h'], matriz: [[1, 0, 0, 0, 0, 0]], total: 1, truncado: false, frase: 'Frase pronta da rota.' };
    const base = { dias: 30, fuso: 'America/Sao_Paulo', visitas: 312, cliques_whatsapp: 41, contatos: 6, medindo_desde: antigo, horarios, fontes: [{ fonte: 'instagram', visitas: 3 }, { fonte: 'Sem origem no link', visitas: 1 }] };
    const cheio = await cartao(base, true);
    assert.deepEqual(cheio.kpis, [['Visitas', '312'], ['Contatos', '6'], ['Cliques no WhatsApp', '41']]);
    assert.deepEqual(cheio.titulos, ['Mapa de horários', 'De onde vêm']);
    const APROXIMADA = /Contagem aproximada: não conta robôs nem a mesma visita duas vezes no dia\./;
    assert.match(cheio.texto, APROXIMADA, 'com a medição ligada, o aviso de contagem aproximada');
    assert.match(cheio.texto, /Frase pronta da rota\./, 'a frase do mapa vem da rota, sem reescrever');
    assert.match(cheio.texto, /Instagram 3 visitas Sem origem no link 1 visita/);
    assert.doesNotMatch(cheio.texto, /Medindo desde/, 'primeiro sinal de antes do período');
    const fora = await cartao({ ...base, visitas: null, cliques_whatsapp: null, horarios: null, fontes: [] }, false);
    assert.equal(fora.texto, 'Publique a página para começar a medir.');
    assert.deepEqual(fora.kpis, []);
    const semMedir = await cartao({ ...base, visitas: null, cliques_whatsapp: null, contatos: 2, medindo_desde: null, horarios: null, fontes: [] }, true);
    assert.deepEqual(semMedir.kpis, [['Visitas', '—'], ['Contatos', '2'], ['Cliques no WhatsApp', '—']]);
    assert.match(semMedir.texto, /Toque em Atualizar agora para começar a medir visitas e cliques\./);
    assert.doesNotMatch(semMedir.texto, APROXIMADA, 'sem medição, não há contagem a explicar');
    const zero = await cartao({ ...base, visitas: 0, cliques_whatsapp: 0, contatos: 0, medindo_desde: new Date(Date.now() - 3 * 86400e3).toISOString(), fontes: [] }, true);
    assert.deepEqual(zero.kpis, [['Visitas', '0'], ['Contatos', '0'], ['Cliques no WhatsApp', '0']], 'com a medição ligada, zero é zero');
    assert.match(zero.texto, /Sem visitas no período\./);
    assert.match(zero.texto, /Medindo desde \d{2}\/\d{2}\./, 'primeiro sinal dentro do período: desde quando');
    await robo.close();
  } finally {
    await navegador.close();
  }
});

test('#363 no Chromium: a campanha guardada na aba vale só para a página em que foi guardada', async (t) => {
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
  const html = `<!doctype html><html><head><meta charset="utf-8"></head><body style="margin:0"></body><script>${pacote.outputFiles[0].text}</script></html>`;
  const navegador = await pw.chromium.launch();
  try {
    const contexto = await navegador.newContext({ viewport: { width: 390, height: 844 } });
    await contexto.addInitScript(() => Object.defineProperty(Navigator.prototype, 'webdriver', { get: () => false }));
    const p = await contexto.newPage();
    await p.route(`${ORIGEM}/**`, (r: any) => r.fulfill({ contentType: 'text/html', body: html }));
    // Abre a página na MESMA aba e devolve o que o sinal de visita levou (a visita é uma por aba e dia: a
    // chave dela sai do caminho para o sinal sair de novo e a campanha poder ser lida nele).
    const abrir = async (busca: string) => {
      await p.goto(`${ORIGEM}/portal_corretor/p${busca}`);
      await p.evaluate(() => {
        for (const k of Object.keys(sessionStorage)) if (k.startsWith('pc-visita:')) sessionStorage.removeItem(k);
      });
      await p.evaluate(() => (window as any).montar());
      return p.evaluate(() => (window as any).sinais.map((s: any) => s.corpo));
    };
    assert.deepEqual(await abrir('?c=a&o=x'), [{ tipo: 'visita', o: 'x' }], 'página A com campanha: o sinal leva a campanha');
    assert.deepEqual(await abrir('?c=a&i=IM-0001'), [{ tipo: 'visita', o: 'x', imovel_codigo: 'IM-0001' }], 'ficha da mesma página A: continua na campanha');
    assert.deepEqual(await abrir('?c=b'), [{ tipo: 'visita' }], 'página B sem parâmetros na mesma aba: sem a campanha de A');
    assert.deepEqual(await abrir('?c=b&o=y'), [{ tipo: 'visita', o: 'y' }], 'página B com campanha própria: a dela');
    assert.deepEqual(await abrir('?c=a'), [{ tipo: 'visita', o: 'x' }], 'volta a A sem parâmetros: a campanha de A segue guardada (uma por página)');

    // O cenário do B6: entra com o endereço em outra forma (maiúsculas e espaços) e campanha, e chega à ficha
    // pelo link que o próprio cartão da página monta (com o endereço canônico que a vitrine devolveu).
    await p.goto(`${ORIGEM}/portal_corretor/p?c=%20Corretor%20&o=x`);
    await p.evaluate(() => (window as any).montar({ comImovel: true }));
    const href = await p.evaluate(async () => {
      const el = document.querySelector('pc-pagina-publica') as any;
      await el.updateComplete;
      return el.shadowRoot.querySelector('article.cartao a.ver')?.getAttribute('href') ?? null;
    });
    assert.equal(href, '/portal_corretor/p?c=corretor&i=IM-0001', 'o cartão monta o link com o endereço canônico');
    await p.goto(`${ORIGEM}${href}`);
    await p.evaluate(() => {
      for (const k of Object.keys(sessionStorage)) if (k.startsWith('pc-visita:')) sessionStorage.removeItem(k);
    });
    await p.evaluate(() => (window as any).montar());
    assert.deepEqual(
      await p.evaluate(() => (window as any).sinais.map((s: any) => s.corpo)),
      [{ tipo: 'visita', o: 'x', imovel_codigo: 'IM-0001' }],
      'entrou por outra forma do endereço: a ficha aberta pelo link da página continua na campanha',
    );
    await contexto.close();

    // Sem sessionStorage (o acesso lança): nada quebra e a campanha vem só da URL.
    const sem = await navegador.newContext();
    await sem.addInitScript(() => {
      Object.defineProperty(Navigator.prototype, 'webdriver', { get: () => false });
      Object.defineProperty(window, 'sessionStorage', { get: () => { throw new Error('bloqueado'); } });
    });
    const q = await sem.newPage();
    const erros: string[] = [];
    q.on('pageerror', (e: Error) => erros.push(e.message));
    await q.route(`${ORIGEM}/**`, (r: any) => r.fulfill({ contentType: 'text/html', body: html }));
    await q.goto(`${ORIGEM}/portal_corretor/p?c=a&o=x`);
    await q.evaluate(() => (window as any).montar());
    // Sem sessionStorage a visita também não é contada por aba (a chave não grava); o sinal, se sai, leva a campanha da URL.
    const corpos = await q.evaluate(() => (window as any).sinais.map((s: any) => s.corpo));
    assert.ok(corpos.length >= 1, 'sem sessionStorage o sinal ainda sai');
    assert.ok(corpos.every((c: any) => c.o === 'x'), 'campanha só da URL, sem quebrar');
    assert.equal(erros.length, 0, erros.join('\n'));
    await sem.close();
  } finally {
    await navegador.close();
  }
});

test('#363 no Chromium (decisão do B3): página → ficha na mesma aba e dia é uma visita; a ficha conta só pelo imóvel', async (t) => {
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
  const html = `<!doctype html><html><head><meta charset="utf-8"></head><body style="margin:0"></body><script>${pacote.outputFiles[0].text}</script></html>`;
  const navegador = await pw.chromium.launch();
  try {
    const contexto = await navegador.newContext({ viewport: { width: 390, height: 844 } });
    await contexto.addInitScript(() => Object.defineProperty(Navigator.prototype, 'webdriver', { get: () => false }));
    const aba = async () => {
      const p = await contexto.newPage();
      await p.route(`${ORIGEM}/**`, (r: any) => r.fulfill({ contentType: 'text/html', body: html }));
      // Navega na MESMA aba (o sessionStorage segue) e devolve o que saiu nesta abertura.
      const abrir = async (busca: string) => {
        await p.goto(`${ORIGEM}/portal_corretor/p${busca}`);
        await p.evaluate(() => (window as any).montar());
        return p.evaluate(() => (window as any).sinais.map((s: any) => s.corpo));
      };
      return abrir;
    };

    // Entra pela página do anúncio e vai à ficha: uma `visita` (a da página) e uma `ficha` (só o imóvel).
    const a = await aba();
    assert.deepEqual(await a('?c=corretor&utm_source=instagram'), [{ tipo: 'visita', utm_source: 'instagram' }]);
    assert.deepEqual(await a('?c=corretor&i=IM-0001'), [{ tipo: 'ficha', utm_source: 'instagram', imovel_codigo: 'IM-0001' }], 'a ficha depois da página não é visita de novo');
    assert.deepEqual(await a('?c=corretor&i=IM-0001'), [], 'a mesma ficha de novo: nada');
    assert.deepEqual(await a('?c=corretor'), [], 'de volta à página: a mesma visita');

    // Entra direto pela ficha (anúncio de um imóvel): é a visita da aba, com o imóvel; a página depois não conta.
    const b = await aba();
    assert.deepEqual(await b('?c=corretor&i=IM-0001&o=apto'), [{ tipo: 'visita', o: 'apto', imovel_codigo: 'IM-0001' }], 'direto na ficha: uma visita');
    assert.deepEqual(await b('?c=corretor'), [], 'ficha → página: nada a mais');
    await contexto.close();
  } finally {
    await navegador.close();
  }
});
