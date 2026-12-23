import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { build } from 'esbuild';

// I6 (#385): a lista de Imóveis e a ficha mostram os números dos últimos 90 dias (B4) no DOM de verdade
// (Chromium), com uma api falsa: toda taxa com a contagem ("2,3% · 14 de 612"), "poucos casos" abaixo de 10,
// sem visitas só a frase, e SEM a rota dos números (sem `numeros_90d`) nenhuma coluna nem cartão de números,
// e nada de zero inventado. A ficha traz Interessados e o bloco Reservado. Sem Playwright, pula.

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
import { aoMudarFrase } from './frontend/cabecalho';
import { desenharCabecalho } from './testes/apoio-cabecalho';
import { cabecalhoImoveis, renderImoveis } from './frontend/telas/imoveis';
const rascunho = { id: 3, codigo: 'IM-0003', titulo: null, tipo: 'casa', situacao: 'rascunho', bairro: null, cidade: 'Brasília', preco_c: null, publicado_pagina: false, capa_url: null, qualidade: { nota: 20, faltas: ['Preço informado'] }, numeros_90d: null };
const grande = { id: 1, codigo: 'IM-0001', titulo: 'Casa com piscina', tipo: 'casa', situacao: 'ativo', bairro: 'Jardim Botânico', cidade: 'Brasília', preco_c: 145000000, publicado_pagina: true, capa_url: null, qualidade: { nota: 90, faltas: [] },
  numeros_90d: { visitas_ficha: 612, contatos: 14, visitas: 5, propostas: 1, taxa_contato: { num: 14, den: 612, pct: 2.3, forma: 'porcentagem', texto: '2,3% · 14 de 612' } } };
const pouco = { id: 2, codigo: 'IM-0002', titulo: 'Apto 2 quartos', tipo: 'apartamento', situacao: 'ativo', bairro: 'Asa Sul', cidade: 'Brasília', preco_c: 45000000, publicado_pagina: true, capa_url: null, qualidade: { nota: 70, faltas: [] },
  numeros_90d: { visitas_ficha: 6, contatos: 2, visitas: 0, propostas: 0, taxa_contato: { num: 2, den: 6, pct: null, forma: 'fracao', texto: '2 de 6 · poucos casos' } } };
const sem = { ...pouco, id: 4, codigo: 'IM-0004', titulo: 'Sem visitas', numeros_90d: { visitas_ficha: 0, contatos: 0, visitas: 0, propostas: 0, taxa_contato: { num: 0, den: 0, pct: null, forma: 'frase', texto: 'Ainda sem visitas à ficha nos últimos 90 dias' } } };
window.itens = [grande, pouco, sem, rascunho];
window.chamadas = [];
window.urbiVerso = {
  subRota: () => location.pathname.replace(/^\\/portal_corretor/, '') || '/',
  href: (s) => '/portal_corretor' + s,
  navegarSub: (s) => history.pushState(null, '', '/portal_corretor' + s),
  usuario: () => ({ id: 1, nome: 'Marina' }),
  contexto: () => ({ conta: { resolucao: 'escopado', contas: [{ id: 100, nome: 'A' }], contaEscrita: 100 } }),
  notificar: () => {}, alertar: async () => {}, confirmar: async () => true,
  api: async (rota) => {
    window.chamadas.push(rota);
    const [caminho, q] = rota.split('?');
    if (caminho === '/imoveis') {
      const sit = new URLSearchParams(q).get('situacao');
      const lista = window.itens.filter((i) => !sit || i.situacao === sit);
      return { dados: new URLSearchParams(q).get('por_pagina') === '1' ? lista.slice(0, 1) : lista, total: lista.length, pagina: 1, paginas: 1 };
    }
    if (caminho === '/imoveis/1') {
      return { imovel: { ...grande, endereco_publico: 'bairro', proprietario_nome: 'Dono Silva' }, qualidade: grande.qualidade, autorizacao_vigente: true, publicavel: true, fotos_publicas: 0, sem_creci: false, midias: [],
        autorizacoes: [{ id: 9, situacao: 'assinada', situacao_efetiva: 'assinada', vigente: true, inicio: '2026-01-01', fim: '2026-03-30', comissao_pct: 6, preco_autorizado_c: 145000000, exclusiva: true }],
        visitas: [], negocios: [],
        interessados: [{ contato_id: 5, nome: 'Ana', situacao: 'Proposta', origem: 'negocio' }, { contato_id: 6, nome: 'Beto', situacao: 'Gostei', origem: 'selecao' }] };
    }
    if (caminho === '/imoveis/2') return { imovel: { ...pouco, numeros_90d: null }, qualidade: pouco.qualidade, autorizacao_vigente: false, publicavel: false, fotos_publicas: 0, midias: [], autorizacoes: [], visitas: [], negocios: [], interessados: [] };
    if (caminho === '/imoveis/ia') return { fotos: false, conteudo: false };
    if (caminho === '/envios') return { dados: [] };
    if (caminho.endsWith('/contexto')) return { qualidade: { nota: 1, faltas: [] }, numeros: { visitas: 0, enviados: 0, cliques: 0, negocios: 0 }, combinam: [], anunciavel: false };
    if (caminho === '/negociacoes') return { dados: [] };
    return { dados: [], total: 0 };
  },
};
const raiz = document.getElementById('raiz');
const desenhar = () => { render(renderImoveis(desenhar), raiz); desenharCabecalho(cabecalhoImoveis()); };
aoMudarFrase(() => desenharCabecalho(cabecalhoImoveis()));
desenhar();
`;

const AJUDA = `
window.todos = (seletor) => {
  const achados = [];
  const fila = [document];
  while (fila.length) {
    const n = fila.shift();
    achados.push(...(n.querySelectorAll?.(seletor) ?? []));
    for (const e of n.querySelectorAll?.('*') ?? []) if (e.shadowRoot) fila.push(e.shadowRoot);
  }
  return achados;
};
window.profundo = (no) => {
  const partes = [];
  const andar = (n) => {
    if (n.nodeType === 3) partes.push(n.textContent);
    if (n.nodeType === 1) for (const a of ['titulo', 'label', 'rotulo', 'valor']) if (n.getAttribute?.(a)) partes.push(n.getAttribute(a));
    if (n.shadowRoot) andar(n.shadowRoot);
    for (const f of n.childNodes) andar(f);
  };
  andar(no);
  return partes.join(' ').replace(/\\s+/g, ' ').trim();
};
// O texto de uma célula da tabela: o \`render\` da coluna entrega um template que o teste desenha à parte.
window.celulas = (linha) => {
  const tab = window.todos('urbi-tabela')[0];
  return tab.colunas.map((c) => {
    if (c.valor) return c.valor(linha);
    const d = document.createElement('div');
    window.render(c.render(linha), d);
    return window.profundo(d);
  });
};
`;

async function montar(pw: any, entrada: string) {
  const pacote = await build({ stdin: { contents: entrada, resolveDir: process.cwd(), loader: 'ts' }, bundle: true, write: false, format: 'iife', target: 'es2022', tsconfig: 'tsconfig.json', logLevel: 'silent' });
  const pagina_ = `<!doctype html><html><head><meta charset="utf-8"></head><body><div id="raiz"></div><script>${pacote.outputFiles[0].text}</script><script>${AJUDA}</script></body></html>`;
  const navegador = await pw.chromium.launch();
  const pagina = await navegador.newPage({ viewport: { width: 1440, height: 900 } });
  await pagina.route(`${ORIGEM}/**`, (r: any) => r.fulfill({ contentType: 'text/html', body: pagina_ }));
  return { navegador, pagina };
}

const COM_RENDER = (e: string) => e.replace("import { render } from 'lit';", "import { render } from 'lit'; window.render = render;");

test('Imóveis (lista): os números dos 90 dias com a fração, "poucos casos", a frase sem visitas e o rascunho com o que falta', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const { navegador, pagina } = await montar(pw, COM_RENDER(ENTRADA));
  try {
    await pagina.goto(`${ORIGEM}/portal_corretor/imoveis`);
    await pagina.waitForTimeout(150);
    const r = await pagina.evaluate(() => {
      const w = window as any;
      const tab = w.todos('urbi-tabela')[0];
      return { colunas: tab.colunas.map((c: any) => c.label), linhas: tab.linhas.map((l: any) => w.celulas(l)), tela: w.profundo(document.getElementById('raiz')), chips: w.todos('urbi-chips-atalho')[0].opcoes.map((o: any) => o.rotulo) };
    });
    assert.deepEqual(r.colunas, ['Foto', 'Imóvel', 'Situação', 'Preço', 'Visitas à ficha', 'Contatos', 'Visitas', 'Propostas']);
    const por = (codigo: string) => r.linhas.find((l: string[]) => l[1].includes(codigo))!;
    assert.deepEqual(por('IM-0001').slice(4), ['612', '14 2,3% · 14 de 612', '5', '1'], 'a taxa sai com a contagem');
    assert.match(por('IM-0002')[5], /2 de 6 · poucos casos/, 'abaixo de 10 casos, só a fração');
    assert.doesNotMatch(por('IM-0002')[5], /%/);
    assert.match(por('IM-0004')[5], /^0 /, 'sem visitas, sem taxa');
    assert.deepEqual(por('IM-0003').slice(4), ['—', '—', '—', '—'], 'sem número, nada de zero inventado');
    assert.match(por('IM-0003')[1], /Falta: preço informado\. Ainda não aparece na sua Página\./);
    assert.match(r.tela, /Números dos últimos 90 dias\. O percentual é contatos sobre visitas à ficha\./);
    assert.equal(await pagina.evaluate(() => document.querySelector('#cabecalho > p')!.textContent), '3 publicados · 1 rascunho', 'a frase do cabeçalho');
    assert.deepEqual(r.chips, ['Todos · 4', 'Publicados · 3', 'Rascunhos · 1', 'Vendidos · 0']);
  } finally {
    await navegador.close();
  }
});

test('Imóveis (lista): sem a rota dos números, nenhuma coluna de números e nada quebra', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const { navegador, pagina } = await montar(pw, COM_RENDER(ENTRADA).replace('window.itens = [grande, pouco, sem, rascunho];', 'window.itens = [grande, pouco, sem, rascunho].map(({ numeros_90d, ...i }) => i);'));
  const erros: string[] = [];
  pagina.on('pageerror', (e: Error) => erros.push(e.message));
  try {
    await pagina.goto(`${ORIGEM}/portal_corretor/imoveis`);
    await pagina.waitForTimeout(150);
    const r = await pagina.evaluate(() => ({ colunas: (window as any).todos('urbi-tabela')[0].colunas.map((c: any) => c.label), tela: (window as any).profundo(document.getElementById('raiz')) }));
    assert.deepEqual(r.colunas, ['Foto', 'Imóvel', 'Situação', 'Preço']);
    assert.doesNotMatch(r.tela, /Números dos últimos 90 dias/);
    assert.deepEqual(erros, []);
  } finally {
    await navegador.close();
  }
});

test('Imóvel (ficha): Números com a fração, Interessados com a situação de cada um e Reservado só para o corretor', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const { navegador, pagina } = await montar(pw, COM_RENDER(ENTRADA));
  try {
    await pagina.goto(`${ORIGEM}/portal_corretor/imoveis?item=1`);
    await pagina.waitForTimeout(200);
    const r = await pagina.evaluate(() => {
      const w = window as any;
      const ficha = document.querySelector('pc-tela-ficha-imovel')!;
      const cartoes = w.todos('urbi-card').map((c: any) => c.getAttribute('titulo'));
      const kpis = w.todos('urbi-kpi').map((k: any) => `${k.getAttribute('rotulo')}=${k.valor}`);
      const lista = w.todos('urbi-lista').find((l: any) => (l.itens ?? []).some((i: any) => i.nome === 'Ana'));
      const interessados = lista.itens.map((i: any) => {
        const d = document.createElement('div');
        w.render(lista.render_item(i), d);
        return w.profundo(d);
      });
      return { cartoes, kpis, interessados, reservado: w.profundo(w.todos('urbi-card').find((c: any) => c.getAttribute('titulo') === 'Reservado')), ficha: !!ficha };
    });
    assert.ok(r.cartoes.includes('Números · últimos 90 dias'));
    assert.ok(r.cartoes.includes('Interessados · 2'));
    assert.ok(r.cartoes.includes('Reservado'));
    assert.deepEqual(r.kpis.slice(0, 4), ['Visitas à ficha=612', 'Contatos=2,3% · 14 de 612', 'Visitas=5', 'Propostas=1']);
    assert.deepEqual(r.interessados, ['Ana Proposta', 'Beto Gostei']);
    assert.match(r.reservado, /Dono Silva/);
    assert.match(r.reservado, /Até 30\/03\/2026|Até 30/);
    assert.match(r.reservado, /6%/);
    assert.match(r.reservado, /Só você vê\. Nunca vai para a Página\./);
  } finally {
    await navegador.close();
  }
});

test('Imóvel (ficha): sem `numeros_90d` o cartão de Números não aparece', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const { navegador, pagina } = await montar(pw, COM_RENDER(ENTRADA));
  try {
    await pagina.goto(`${ORIGEM}/portal_corretor/imoveis?item=2`);
    await pagina.waitForTimeout(200);
    const cartoes = await pagina.evaluate(() => (window as any).todos('urbi-card').map((c: any) => c.getAttribute('titulo')));
    assert.ok(!cartoes.includes('Números · últimos 90 dias'));
    assert.ok(cartoes.includes('Interessados · 0'));
  } finally {
    await navegador.close();
  }
});
