import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { playwright } from './apoio-app-chromium';

// #503: o script de conferência visual manda a credencial de teste só para a instância. Aqui ele roda de verdade
// contra dois servidores locais: o que faz o papel da instância e um "site de terceiro".

const TOKEN = 'token-de-teste';
const CONTA = '7';
const SCRIPT = resolve('scripts/conferencia-visual/capturar.mjs');

type Pedido = { caminho: string; autorizacao?: string; conta?: string };

async function servidor(responder: (caminho: string, res: ServerResponse) => void) {
  const pedidos: Pedido[] = [];
  const s = createServer((req: IncomingMessage, res) => {
    pedidos.push({ caminho: req.url!, autorizacao: req.headers.authorization, conta: req.headers['x-conta'] as string | undefined });
    responder(req.url!.split('?')[0], res);
  });
  await new Promise<void>((ok) => s.listen(0, '127.0.0.1', ok));
  const { port } = s.address() as { port: number };
  return { url: `http://127.0.0.1:${port}`, pedidos, fechar: () => { s.closeAllConnections(); s.close(); } };
}

const enviar = (res: ServerResponse, tipo: string, corpo: string) => {
  res.writeHead(200, { 'content-type': tipo, 'access-control-allow-origin': '*' });
  res.end(corpo);
};
const mandar = (res: ServerResponse, destino: string) => { res.writeHead(302, { location: destino }); res.end(); };

async function cenario(argumentos: string[], env: Record<string, string>, pagina: (fora: string) => string) {
  const fora = await servidor((c, res) => {
    if (c === '/quadro-simulado.html') return enviar(res, 'text/html', QUADRO.replace("/segredo'", "/segredo?simulado'").replace("fetch('/leu')", '0'));
    if (c === '/quadro.html') return enviar(res, 'text/html', QUADRO);
    enviar(res, c.endsWith('.js') ? 'text/javascript' : 'text/plain', '');
  });
  const instancia = await servidor((c, res) => {
    if (c === '/portal_corretor/') return enviar(res, 'text/html', pagina(fora.url));
    if (c === '/sai-imagem') return mandar(res, `${fora.url}/redirecionada.png`);
    if (c === '/api/portal_corretor/sai') return mandar(res, `${fora.url}/redirecionada-api`);
    if (c === '/api/portal_corretor/conversas') return mandar(res, `${fora.url}/redirecionada-apoio`);
    // Sem `access-control-allow-origin`, como a instância: outra origem não lê.
    if (c.startsWith('/api/portal_corretor/segredo')) { res.writeHead(200, { 'content-type': 'application/json' }); return res.end('{"segredo":1}'); }
    if (c === '/fica') return mandar(res, '/dentro');
    if (c === '/apps/portal_corretor/frontend/index.js') return enviar(res, 'text/javascript', "fetch('/api/portal_corretor/instalado')");
    return enviar(res, 'application/json', '{}');
  });
  const saida = mkdtempSync(join(tmpdir(), 'captura-'));
  try {
    const filho = spawn(process.execPath, [SCRIPT, 'local', saida, 'P01-Hoje', ...argumentos], {
      env: { ...process.env, ...env, CONTA, URBIVERSO_INSTANCIAS: JSON.stringify([{ nome: 'local', url: instancia.url, token: TOKEN }]) },
    });
    let texto = '';
    filho.stdout.on('data', (d) => (texto += d));
    filho.stderr.on('data', (d) => (texto += d));
    const codigo = await new Promise((ok) => filho.on('close', ok));
    assert.equal(codigo, 0, texto);
    assert.match(texto, /P01-Hoje: ok/);
    return { instancia: instancia.pedidos, fora: fora.pedidos, texto, saida };
  } finally {
    fora.fechar();
    instancia.fechar();
    rmSync(saida, { recursive: true, force: true });
  }
}

/** Página de fora, embutida na tela: pede o segredo à instância (o `referrer`) e avisa o próprio servidor se ler. */
const QUADRO = `<!doctype html><script>fetch(new URL(document.referrer).origin + '/api/portal_corretor/segredo')
.then((r) => r.text()).then(() => fetch('/leu')).catch(() => {});</script>`;

/** Terceiro nunca recebe; a instância recebe em todo pedido (o ícone que o navegador pede sozinho inclusive), menos
 * no que outra origem fez (`semCredencial`). */
function conferir(r: { instancia: Pedido[]; fora: Pedido[] }, naInstancia: string[], deFora: string[], semCredencial: string[] = []) {
  const vazou = r.fora.filter((p) => p.autorizacao !== undefined || p.conta !== undefined);
  assert.deepEqual(vazou, [], 'o site de terceiro recebeu a credencial');
  for (const c of deFora) assert.ok(r.fora.some((p) => p.caminho === c), `o terceiro não foi chamado em ${c}`);
  for (const c of naInstancia) assert.ok(r.instancia.some((p) => p.caminho === c), `a instância não foi chamada em ${c}`);
  for (const c of semCredencial) {
    const dele = r.instancia.filter((p) => p.caminho === c);
    assert.ok(dele.length, `a instância não foi chamada em ${c}`);
    assert.ok(dele.every((p) => p.autorizacao === undefined && p.conta === undefined), `outra origem levou a credencial em ${c}`);
  }
  const sem = r.instancia.filter((p) => !semCredencial.includes(p.caminho) && (p.autorizacao !== `Bearer ${TOKEN}` || p.conta !== CONTA));
  assert.deepEqual(sem, [], 'pedido à instância sem a credencial');
}

const PAGINA = (fora: string) => `<!doctype html><meta charset="utf-8"><body><h1>Tela</h1>
<img src="${fora}/imagem.png"><script src="${fora}/terceiro.js"></script>
<img src="/sai-imagem"><img src="/fica">
<script>fetch('/api/portal_corretor/sai').catch(() => {}); fetch('/api/portal_corretor/dado');</script>
<script type="module" src="/apps/portal_corretor/frontend/index.js"></script>`;

const DE_FORA = ['/imagem.png', '/terceiro.js', '/redirecionada.png', '/redirecionada-api', '/redirecionada-apoio'];
const NA_INSTANCIA = ['/api/shell/auth/identidade', '/api/portal_corretor/contatos?por_pagina=50', '/portal_corretor/', '/sai-imagem', '/fica', '/dentro', '/api/portal_corretor/dado'];

const semNavegador = !playwright();

test('captura com o instalado: a credencial vai só à instância, nem por redirecionamento', { skip: semNavegador }, async () => {
  const r = await cenario([], {}, PAGINA);
  // O apoio (sem navegador) não segue o redirecionamento: nem chama o terceiro.
  conferir(r, [...NA_INSTANCIA, '/apps/portal_corretor/frontend/index.js', '/api/portal_corretor/instalado'], DE_FORA.filter((c) => c !== '/redirecionada-apoio'));
  assert.ok(!r.fora.some((p) => p.caminho === '/redirecionada-apoio'));
});

test('captura com --frontend: o compilado da branch entra, a credencial vai só à instância', { skip: semNavegador }, async () => {
  const pasta = mkdtempSync(join(tmpdir(), 'compilado-'));
  const compilado = join(pasta, 'index.js');
  writeFileSync(compilado, "fetch('/api/portal_corretor/da-branch'); fetch('/api/portal_corretor/grava', { method: 'POST' }).catch(() => {})");
  try {
    const r = await cenario(['--frontend', compilado], {}, PAGINA);
    conferir(r, [...NA_INSTANCIA, '/api/portal_corretor/da-branch'], ['/imagem.png', '/terceiro.js', '/redirecionada.png', '/redirecionada-api']);
    assert.match(r.texto, /frontend da branch servido 1×/);
    assert.ok(!r.instancia.some((p) => p.caminho === '/api/portal_corretor/grava'), 'a trava de escrita continua');
  } finally {
    rmSync(pasta, { recursive: true, force: true });
  }
});

test('captura com SIMULAR: `continue` e `fetch` do simulador também não levam a credencial para fora', { skip: semNavegador }, async () => {
  const pasta = mkdtempSync(join(tmpdir(), 'simular-'));
  const simular = join(pasta, 'simular.mjs');
  writeFileSync(simular, `export default async (ctx) => {
    await ctx.route(/\\/api\\/portal_corretor\\/dado$/, (r) => r.continue());
    await ctx.route(/terceiro\\.js$/, (r) => r.continue());
    await ctx.route(/\\/api\\/portal_corretor\\/buscado$/, async (r) => r.fulfill({ response: await r.fetch() }));
    await ctx.route(/imagem\\.png$/, async (r) => r.fulfill({ response: await r.fetch() }));
  };`);
  try {
    const pagina = (fora: string) => `${PAGINA(fora)}<script>fetch('/api/portal_corretor/buscado')</script>`;
    const r = await cenario([], { SIMULAR: simular }, pagina);
    conferir(r, [...NA_INSTANCIA, '/api/portal_corretor/buscado'], ['/imagem.png', '/terceiro.js']);
  } finally {
    rmSync(pasta, { recursive: true, force: true });
  }
});

test('captura: iframe de outra origem não leva a credencial nem lê a resposta', { skip: semNavegador }, async () => {
  const pasta = mkdtempSync(join(tmpdir(), 'simular-'));
  const simular = join(pasta, 'simular.mjs');
  writeFileSync(simular, `export default async (ctx) => {
    await ctx.route(/segredo\\?simulado$/, async (r) => r.fulfill({ status: 204, body: '', headers: { 'x-status': String((await r.fetch()).status()) } }));
  };`);
  try {
    const pagina = (fora: string) => `${PAGINA(fora)}<iframe src="${fora}/quadro.html"></iframe>
<iframe srcdoc="<script>fetch(new URL(document.baseURI).origin + '/api/portal_corretor/segredo?nulo').catch(() => {})</script>" sandbox="allow-scripts"></iframe>
<iframe src="${fora}/quadro-simulado.html"></iframe>`;
    const r = await cenario([], { SIMULAR: simular }, pagina);
    const fora = ['/api/portal_corretor/segredo', '/api/portal_corretor/segredo?nulo', '/api/portal_corretor/segredo?simulado'];
    assert.ok(!r.fora.some((p) => p.caminho === '/leu'), 'o iframe leu o corpo autenticado');
    conferir(r, NA_INSTANCIA, ['/quadro.html'], fora);
  } finally {
    rmSync(pasta, { recursive: true, force: true });
  }
});

test('nenhum script da conferência visual anexa cabeçalho ao contexto inteiro', () => {
  for (const arquivo of ['capturar.mjs', 'medir-moldura-v3.mjs', 'gerar-referencias-rodada4.mjs', 'credencial.mjs']) {
    const codigo = readFileSync(resolve('scripts/conferencia-visual', arquivo), 'utf8').replace(/\/\/.*$/gm, '');
    assert.doesNotMatch(codigo, /extraHTTPHeaders|setExtraHTTPHeaders|httpCredentials/, arquivo);
  }
});
