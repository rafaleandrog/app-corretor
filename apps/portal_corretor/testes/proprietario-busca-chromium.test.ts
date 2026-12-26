import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { build } from 'esbuild';

// #500, item 1 (T1-08): o proprietário além do 50º é achado e gravado nos três lugares (Novo imóvel, autorização de
// venda e dados do imóvel na ficha), por busca no servidor; o já escolhido aparece mesmo fora da primeira página, e a
// recusa do servidor reabre o diálogo com a escolha. No DOM de verdade (Chromium), com uma api falsa que pagina em 50.
// Sem Playwright, pula.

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
import { registrarAutorizacao } from './frontend/telas/autorizacao-venda';
import './frontend/telas/ficha-imovel';
import { renderNovoImovel } from './frontend/telas/novo-imovel';
const DONOS = Array.from({ length: 54 }, (_, i) => ({ id: i + 1, nome: 'Dono ' + String(i + 1).padStart(2, '0'), telefone: '+55619000000' + String(i + 1).padStart(2, '0'), papeis: 'proprietario' }));
const imovel = () => ({ id: 7, codigo: 'IM-0007', situacao: 'ativo', publicado_pagina: false, tipo: 'casa', cidade: 'Brasília', preco_c: 1000, endereco: {}, endereco_publico: 'bairro', finalidade: 'venda', ...window.DONO_GRAVADO });
window.chamadas = [];
window.enviados = [];
window.pedidos = [];
window.CONTA = 100;
window.urbiVerso = {
  subRota: () => location.pathname.replace(/^\\/portal_corretor/, '') || '/',
  href: (s) => '/portal_corretor' + s,
  navegarSub: (s) => history.pushState(null, '', '/portal_corretor' + s),
  usuario: () => ({ id: 1, nome: 'Marina' }),
  contexto: () => ({ conta: { resolucao: 'escopado', contas: [{ id: 100, nome: 'A' }], contaEscrita: window.CONTA } }),
  notificar: () => {}, alertar: async (o) => void (window.alerta = o), confirmar: async () => true,
  formulario: async (o) => { window.pedidos.push(o); return window.responder ? window.responder(o) : null; },
  api: async (rota, op) => {
    const metodo = op?.method ?? 'GET';
    const [caminho, q] = rota.split('?');
    window.chamadas.push(metodo + ' ' + rota);
    if (metodo !== 'GET') {
      window.enviados.push([metodo, caminho, JSON.parse(op.body)]);
      if (window.recusar) { window.recusar = false; throw Object.assign(new Error('Confira.'), { status: 422, codigo: 'DADOS_INVALIDOS' }); }
      return { id: 1 };
    }
    if (caminho === '/contatos') {
      const busca = new URLSearchParams(q).get('busca') ?? '';
      const lista = DONOS.filter((d) => d.nome.includes(busca) || d.telefone.includes(busca));
      return { dados: lista.slice(0, 50), total: lista.length };
    }
    if (caminho === '/imoveis/ia') return { fotos: false, conteudo: false };
    if (caminho === '/imoveis/7') return { imovel: imovel(), qualidade: { nota: 1, faltas: [] }, autorizacao_vigente: false, publicavel: false, fotos_publicas: 0, midias: [], autorizacoes: [], visitas: [], negocios: [], interessados: [] };
    if (caminho === '/pagina') return { pagina: { publicada_em: null } };
    return { dados: [], total: 0 };
  },
};
const raiz = document.getElementById('raiz');
window.novo = () => { const d = () => render(renderNovoImovel(d), raiz); d(); };
window.ficha = () => { const el = document.createElement('pc-tela-ficha-imovel'); el.imovelId = 7; el.aoMudar = () => {}; raiz.append(el); window.el = el; };
window.autorizar = (im) => registrarAutorizacao(im);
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
// O campo do proprietário do último formulário pedido, e a busca dele como o primitivo a chama.
window.campo = (i = window.pedidos.length - 1) => window.pedidos[i].campos.find((c) => c.nome === 'proprietario_id');
window.buscar = async (termo) => (await window.campo().buscar(termo, new AbortController().signal)).map((o) => [o.valor, o.rotulo]);
window.seletor = () => window.todos('urbi-seletor-objeto').find((s) => s.getAttribute('rotulo') === 'Proprietário');
`;

async function abrir(t: any, caminho: string, fn: (ev: (f: string) => Promise<any>, espera: () => Promise<void>) => Promise<void>, preparo = '') {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const pacote = await build({ stdin: { contents: ENTRADA, resolveDir: process.cwd(), loader: 'ts' }, bundle: true, write: false, format: 'iife', target: 'es2022', tsconfig: 'tsconfig.json', logLevel: 'silent' });
  const html = `<!doctype html><html><head><meta charset="utf-8"></head><body><div id="raiz"></div><script>${preparo}</script><script>${pacote.outputFiles[0].text}</script></body></html>`;
  const navegador = await pw.chromium.launch();
  try {
    const pagina = await navegador.newPage();
    const erros: string[] = [];
    pagina.on('pageerror', (e: Error) => erros.push(e.message));
    await pagina.route(`${ORIGEM}/**`, (r: any) => r.fulfill({ contentType: 'text/html', body: html }));
    await pagina.goto(`${ORIGEM}/portal_corretor${caminho}`);
    await fn((f) => pagina.evaluate(f), () => pagina.waitForTimeout(150));
    assert.deepEqual(erros, []);
  } finally {
    await navegador.close();
  }
}

const AUTORIZACAO = `{ proprietario_id: 54, inicio: '2026-01-01', fim: '2026-12-31', preco_autorizado: 1000, comissao_pct: 6 }`;

test('Autorização de venda: o 54º proprietário é achado, o já gravado aparece e a escolha é gravada e sobrevive à recusa', (t) =>
  abrir(t, '/imoveis', async (ev) => {
    await ev(`window.responder = (o) => ({ ...${AUTORIZACAO}, proprietario_id: 54 }); window.recusar = true;
      window.autorizar({ id: 7, preco_c: 1000, proprietario_id: 52, proprietario_nome: 'Dono 52' })`);
    const primeiro = await ev(`(() => { const c = window.campo(0); return [c.tipo, c.valor, c.rotuloValor, c.obrigatorio]; })()`);
    assert.deepEqual(primeiro, ['busca', 52, 'Dono 52', true]);
    assert.deepEqual(await ev(`window.buscar('Dono 54')`), [[54, 'Dono 54']]);
    assert.ok((await ev(`window.chamadas`)).includes('GET /contatos?papel=proprietario&busca=Dono%2054'));
    assert.deepEqual(await ev(`window.enviados.map((e) => e[2].proprietario_id)`), [54, 54], 'recusado e reenviado');
  }));

test('Autorização de venda: recusada, reabre com o nome do proprietário escolhido na busca', (t) =>
  abrir(t, '/imoveis', async (ev) => {
    await ev(`window.recusar = true; window.responder = async (o) => {
        if (window.pedidos.length === 1) { await window.buscar('Dono 54'); return ${AUTORIZACAO}; }
        return null; };
      window.autorizar({ id: 7, preco_c: 1000 })`);
    assert.deepEqual(await ev(`(() => { const c = window.campo(1); return [c.valor, c.rotuloValor]; })()`), [54, 'Dono 54']);
  }));

test('Dados do imóvel (ficha): o 54º é achado e gravado; o atual aparece mesmo fora da primeira página', (t) =>
  abrir(t, '/imoveis', async (ev, espera) => {
    await ev(`window.DONO_GRAVADO = { proprietario_id: 53, proprietario_nome: 'Dono 53' }; window.ficha()`);
    await espera();
    await ev(`window.responder = (o) => { const v = Object.fromEntries(o.campos.map((c) => [c.nome, c.valor ?? ''])); return { ...v, proprietario_id: 54 }; }; void window.el.editar()`);
    await espera();
    assert.deepEqual(await ev(`(() => { const c = window.campo(0); return [c.tipo, c.valor, c.rotuloValor]; })()`), ['busca', 53, 'Dono 53']);
    assert.deepEqual(await ev(`window.buscar('Dono 54')`), [[54, 'Dono 54']]);
    assert.equal(await ev(`window.enviados[0][2].proprietario_id`), 54);
  }));

test('Dados do imóvel (ficha): tirar o proprietário manda null e, recusado, o diálogo reabre vazio', (t) =>
  abrir(t, '/imoveis', async (ev, espera) => {
    await ev(`window.DONO_GRAVADO = { proprietario_id: 53, proprietario_nome: 'Dono 53' }; window.ficha()`);
    await espera();
    await ev(`window.recusar = true; window.responder = (o) => window.pedidos.length === 1
        ? { ...Object.fromEntries(o.campos.map((c) => [c.nome, c.valor ?? ''])), proprietario_id: null } : null;
      void window.el.editar()`);
    await espera();
    assert.deepEqual(await ev(`window.enviados.map((e) => [e[0], e[2].proprietario_id])`), [['PATCH', null]]);
    assert.deepEqual(await ev(`[window.pedidos.length, !window.campo(1).valor, !window.campo(1).rotuloValor]`), [2, true, true]);
  }));

test('Novo imóvel: o 54º é achado e gravado; a escolha não se perde ao buscar de novo', (t) =>
  abrir(t, '/imoveis/novo?item=7', async (ev, espera) => {
    await ev(`window.novo()`);
    await espera();
    const achar = `window.seletor().buscar('Dono 54', new AbortController().signal)`;
    assert.deepEqual(await ev(achar), [{ id: 54, id_legivel: 'Dono 54' }]);
    await ev(`window.seletor().dispatchEvent(new CustomEvent('urbi:seletor-objeto-selecionou', { detail: { id: 54, id_legivel: 'Dono 54' }, bubbles: true, composed: true }))`);
    await ev(`window.seletor().buscar('Dono 1', new AbortController().signal)`);
    assert.deepEqual(await ev(`[window.seletor().valor, window.seletor().rotuloValor]`), [54, 'Dono 54']);
    await ev(`window.todos('urbi-botao').find((b) => b.textContent.trim() === 'Salvar rascunho').click()`);
    await espera();
    assert.equal(await ev(`window.enviados.find((e) => e[0] === 'PATCH')[2].proprietario_id`), 54);
  }));

test('Novo imóvel retomado: tirar o proprietário grava null e o campo fica vazio', (t) =>
  abrir(t, '/imoveis/novo?item=7', async (ev, espera) => {
    await ev(`window.DONO_GRAVADO = { proprietario_id: 53, proprietario_nome: 'Dono 53' }; window.novo()`);
    await espera();
    await ev(`window.seletor().dispatchEvent(new CustomEvent('urbi:seletor-objeto-limpou', { bubbles: true, composed: true }))`);
    const campo = `[window.seletor().valor, window.seletor().rotuloValor]`;
    assert.deepEqual(await ev(campo), [null, '']);
    await ev(`window.DONO_GRAVADO = {}`); // a releitura depois do PATCH já vem sem ele
    await ev(`window.todos('urbi-botao').find((b) => b.textContent.trim() === 'Salvar rascunho').click()`);
    await espera();
    assert.strictEqual(await ev(`window.enviados.find((e) => e[0] === 'PATCH')[2].proprietario_id`), null);
    assert.deepEqual(await ev(campo), [null, '']);
  }));

test('Novo imóvel retomado: o proprietário fora da primeira página aparece no campo; a busca não vaza para outra conta', (t) =>
  abrir(t, '/imoveis/novo?item=7', async (ev, espera) => {
    await ev(`window.DONO_GRAVADO = { proprietario_id: 53, proprietario_nome: 'Dono 53' }; window.novo()`);
    await espera();
    assert.deepEqual(await ev(`[window.seletor().valor, window.seletor().rotuloValor]`), [53, 'Dono 53']);
    await ev(`window.CONTA = 200`);
    assert.deepEqual(await ev(`window.seletor().buscar('Dono 54', new AbortController().signal)`), []);
  }));
