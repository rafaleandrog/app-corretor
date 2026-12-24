import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { build } from 'esbuild';

// Troca de conta no MEIO de um gesto da ficha do cliente (issue #144), no DOM de verdade (Chromium), com
// o app inteiro montado: Remover o contato, Revogar o portal, Pedir ao cliente e Nova seleção. O gesto
// começa na conta A e, num await (confirmação aberta, diálogo aberto, carga dos imóveis em voo), a conta
// de trabalho passa a B: nenhuma escrita sai (iria com o `X-Conta` de B), nenhum aviso ou alerta aparece,
// nenhum diálogo abre com dado de A e não há navegação. Sem troca, o mesmo gesto segue como antes.
//
// O harness é o de troca-de-conta-gestos-chromium.test.ts: cada resposta leva a marca da conta que a
// pediu, `SEGURAR(metodo, caminho, conta)` deixa requisições em voo e `SEGURAR_FORM` deixa o diálogo
// aberto até o teste responder. Sem Playwright, pula.
//
// No fim, a troca de CLIENTE na mesma conta (101 → 102) no meio dos gestos do cartão Seleções e do portal: vale o
// mesmo, e o que já foi gravado fica.

function playwright(): any {
  try {
    return createRequire(import.meta.url)('playwright');
  } catch {
    return null;
  }
}

const ORIGEM = 'https://app.exemplo';

const ENTRADA = `
let aoMudarRota = null;
window.chamadas = [];
window.pendentes = [];
window.avisos = [];
window.alertas = [];
window.formularios = [];
window.formsAbertos = [];
window.confirmacoes = [];
window.SEGURAR = () => false;
window.SEGURAR_FORM = false;
window.FALHAR = () => false;
window.copias = [];
Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async (t) => { window.copias.push(t); } } });
window.CONTA = 100;
const ctxConta = () => window.VARIAS
  ? { resolucao: 'escopado', contas: [{ id: 100, nome: 'A' }, { id: 200, nome: 'B' }] }
  : { resolucao: 'escopado', contas: [{ id: window.CONTA, nome: 'Conta ' + window.CONTA }], contaEscrita: window.CONTA };
// Id de uma conta não existe na outra (o RLS não devolve a linha): o contato 101 é de A, o 201 é de B. Cada conta tem um segundo cliente (102, 202).
const CONTATO = (c, id = c + 1) => ({
  id, nome: (id === c + 1 ? 'Ana CONTA ' : 'Bia CONTA ') + c, telefone: '+5561999990001', email: null, papeis: 'comprador', temperatura: null,
  origem_canal: null, proximo_passo: null, proximo_passo_em: null, criado_em: '2026-10-01T12:00:00Z', ultimo_contato_em: null,
  observacoes: null, perfil_busca: null,
});
const FICHA = (c, id) => ({
  contato: CONTATO(c, id), negocios: [{ id: c * 10, titulo: 'Compra CONTA ' + c, pipeline: 'compra', etapa_id: 1, etapa_nome: 'Proposta', etapa_tipo: 'aberta' }], atividades: [], visitas: [], linha_do_tempo: [], consentimento: null, abordagem: null, classificacoes: [],
});
function responder(metodo, caminho, c) {
  if (window.FALHAR(metodo, caminho)) throw Object.assign(new Error('Fora do ar.'), { status: 502 });
  if (window.RECUSAR && metodo !== 'GET') throw Object.assign(new Error('Recusado.'), { status: 502 });
  if (caminho === '/conta') return { configuracoes: {} };
  if (caminho === '/contatos') return { dados: [CONTATO(c)], total: 1 };
  if (caminho === '/funil/etapas') return { etapas: [] };
  if (caminho === '/envios') return { dados: [] };
  if (caminho === '/selecoes') return { dados: [] };
  if (caminho === '/imoveis') return { dados: [{ id: c + 1, codigo: 'IM-' + c, titulo: 'Casa CONTA ' + c, tipo: 'casa', autorizacao_vigente: true }], total: 1, paginas: 1 };
  const d = /^\\/negocios\\/(\\d+)\\/documentos/.exec(caminho);
  if (d) {
    if (Number(d[1]) !== c * 10) throw Object.assign(new Error('Não encontrado.'), { status: 404, codigo: 'NAO_ENCONTRADO' });
    return { feitos: 0, total: 1, itens: [{ id: 1, nome: 'RG CONTA ' + c, feito: false, feito_em: null }] };
  }
  const m = /^\\/contatos\\/(\\d+)(\\/.*)?$/.exec(caminho);
  if (m) {
    const id = Number(m[1]);
    if (id !== c + 1 && id !== c + 2) throw Object.assign(new Error('Não encontrado.'), { status: 404, codigo: 'NAO_ENCONTRADO' });
    const resto = m[2] ?? '';
    if (resto === '' && metodo === 'GET') return FICHA(c, id);
    if (resto === '/ia') return { resumo: false, mensagem: false };
    if (resto === '/portal' && metodo === 'GET') return { ativo: true, link: '/portal_corretor/c?t=CONTA' + c + 'CLIENTE' + id, criado_em: '2026-10-03T12:00:00Z' };
    if (resto === '/portal') return { link: '/portal_corretor/c?t=CONTA' + c + 'CLIENTE' + id, novo: false };
    if (resto === '/tarefas-cliente' && metodo === 'GET') return { dados: [] };
    return { ok: true };
  }
  return {};
}
window.urbiVerso = {
  subRota: () => location.pathname.replace(/^\\/portal_corretor/, '') || '/',
  href: (s) => '/portal_corretor' + s,
  escutarRota: (cb) => ((aoMudarRota = cb), () => (aoMudarRota = null)),
  navegarSub: (s) => { history.pushState(null, '', '/portal_corretor' + s); aoMudarRota?.(s.split('?')[0]); },
  usuario: () => ({ id: 1, nome: 'Marina' }),
  contexto: () => ({ carregado: true, nivel: 'usuario', roles: ['corretor', 'operacao'], conta: ctxConta() }),
  notificar: (m) => window.avisos.push(m),
  alertar: async (a) => { window.alertas.push(a.titulo); },
  // O diálogo guarda o que mostrou; com SEGURAR_FORM fica aberto até o teste responder (window.responderForm()).
  formulario: (a) => {
    window.formularios.push(JSON.stringify(a));
    if (window.SEGURAR_FORM) return new Promise((r) => window.formsAbertos.push(r));
    return Promise.resolve(window.RESPOSTA_FORMULARIO ?? null);
  },
  // A confirmação fica aberta até o teste responder (window.confirmar(true)).
  confirmar: () => new Promise((r) => window.confirmacoes.push(r)),
  api: async (rota, opcoes) => {
    const [caminho] = rota.split('?');
    const metodo = opcoes?.method ?? 'GET';
    const conta = Number(new Headers(opcoes?.headers).get('X-Conta')) || window.CONTA;
    window.chamadas.push(metodo + ' ' + rota + ' @' + conta + (opcoes?.body ? ' ' + opcoes.body : ''));
    const responde = () => responder(metodo, caminho, conta);
    if (window.SEGURAR(metodo, caminho, conta)) return new Promise((r, f) => window.pendentes.push(() => { try { r(responde()); } catch (e) { f(e); } }));
    return responde();
  },
  fetch: async () => new Response('{}'),
};
import './frontend/index';
const app = document.createElement('app-portal-corretor');
document.getElementById('raiz').append(app);
window.app = app;
window.trocarConta = (c) => {
  window.CONTA = c;
  if (window.VARIAS) {
    const sel = app.shadowRoot.querySelector('urbi-select[label="Conta"]');
    sel.dispatchEvent(new CustomEvent('urbi:select-change', { detail: { valor: String(c) } }));
  } else {
    window.dispatchEvent(new CustomEvent('urbi:contexto-app', { detail: { ...window.urbiVerso.contexto(), appId: 'portal_corretor' } }));
  }
};
window.liberar = () => window.pendentes.splice(0).forEach((f) => f());
window.confirmar = (sim) => window.confirmacoes.splice(0).forEach((r) => r(sim));
window.responderForm = (v) => window.formsAbertos.splice(0).forEach((r) => r(v));
window.todos = (n = app.shadowRoot, saida = []) => {
  for (const e of n.querySelectorAll('*')) { saida.push(e); if (e.shadowRoot) window.todos(e.shadowRoot, saida); }
  return saida;
};
window.achar = (sel) => window.todos().find((e) => e.matches(sel)) ?? null;
window.porTexto = (tag, texto) => window.todos().find((e) => e.localName === tag && e.textContent.trim().startsWith(texto)) ?? null;
window.clicarEm = (e, rotulo) => {
  if (!e) throw new Error('não achei ' + rotulo);
  e.dispatchEvent(new MouseEvent('click', { bubbles: true, composed: true }));
};
window.escolher = (texto) => window.porTexto('urbi-dropdown-item', texto).dispatchEvent(new CustomEvent('urbi:dropdown-select', { bubbles: true, composed: true }));
window.clicar = (tag, texto) => window.clicarEm(window.porTexto(tag, texto), tag + ' "' + texto + '"');
`;

async function montar(pw: any) {
  const pacote = await build({
    stdin: { contents: ENTRADA, resolveDir: process.cwd(), loader: 'ts' },
    bundle: true,
    write: false,
    format: 'iife',
    target: 'es2022',
    tsconfig: 'tsconfig.json',
    logLevel: 'silent',
  });
  const html = `<!doctype html><html><head><meta charset="utf-8"></head><body><div id="raiz"></div><script>${pacote.outputFiles[0].text}</script></body></html>`;
  const navegador = await pw.chromium.launch();
  const pagina = await navegador.newPage({ viewport: { width: 1440, height: 900 } });
  const erros: string[] = [];
  pagina.on('pageerror', (e: Error) => erros.push(e.message));
  await pagina.route(`${ORIGEM}/**`, (r: any) => r.fulfill({ contentType: 'text/html', body: html }));
  return { navegador, pagina, erros };
}

const esperar = (p: any, ms = 150) => p.waitForTimeout(ms);
const MODOS = ['conta única trocada pelo shell', 'várias contas, troca pelo seletor'] as const;

async function cenario(t: any, modo: (typeof MODOS)[number], endereco: string, caso: (p: any) => Promise<void>) {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const { navegador, pagina, erros } = await montar(pw);
  try {
    if (modo.startsWith('várias')) await pagina.addInitScript(() => ((window as any).VARIAS = true));
    await pagina.goto(`${ORIGEM}/portal_corretor${endereco}`);
    await esperar(pagina);
    await caso(pagina);
    assert.deepEqual(erros, [], 'nenhum erro na página (nem rejeição sem tratamento)');
  } finally {
    await navegador.close();
  }
}

interface Depois {
  chamadas: string[];
  avisos: string[];
  alertas: string[];
  url: string;
  formularios: string[];
}
const depoisDaTroca = (p: any): Promise<Depois> =>
  p.evaluate(() => {
    const w = window as any;
    return { chamadas: w.chamadas.slice(w.marco) as string[], avisos: w.avisos as string[], alertas: w.alertas as string[], url: location.pathname + location.search, formularios: w.formularios as string[] };
  });
const trocar = (p: any) => p.evaluate(() => ((window as any).marco = (window as any).chamadas.length, (window as any).trocarConta(200)));
const escritas = (r: Depois) => r.chamadas.filter((c) => /^(POST|PUT|PATCH|DELETE) /.test(c));

// Remover e o portal moram na aba Dados (rodada 5).
const FICHA_A = '/clientes?item=101&secao=dados';

for (const modo of MODOS) {
  test(`Ficha do contato (${modo}): "Remover" confirmado depois da troca não remove nada em B, sem alerta nem navegação`, async (t) => {
    await cenario(t, modo, FICHA_A, async (p) => {
      assert.ok(await p.evaluate(() => !!(window as any).porTexto('urbi-botao', 'Remover')), 'a ficha de A está na tela');
      await p.evaluate(() => (window as any).clicar('urbi-botao', 'Remover'));
      await esperar(p, 50);
      assert.equal(await p.evaluate(() => (window as any).confirmacoes.length), 1, 'a confirmação está aberta em A');
      await trocar(p);
      await esperar(p);
      await p.evaluate(() => (window as any).confirmar(true));
      await esperar(p);
      const r = await depoisDaTroca(p);
      assert.deepEqual(escritas(r), [], 'nenhum PATCH /contatos/101/remover depois da troca');
      assert.deepEqual(r.avisos, []);
      assert.deepEqual(r.alertas, [], 'sem "Não foi possível remover" na conta nova');
      assert.match(r.url, /item=101/, `não navegou para a lista (${r.url})`);
    });
  });

  test(`Ficha do contato (${modo}): "Remover" com o PATCH em voo; a conta muda; sem alerta nem navegação`, async (t) => {
    await cenario(t, modo, FICHA_A, async (p) => {
      await p.evaluate(() => {
        const w = window as any;
        w.SEGURAR = (m: string, c: string) => m === 'PATCH' && c === '/contatos/101/remover';
        w.clicar('urbi-botao', 'Remover');
      });
      await esperar(p, 50);
      await p.evaluate(() => (window as any).confirmar(true));
      await esperar(p, 50);
      assert.ok(await p.evaluate(() => (window as any).chamadas.some((c: string) => c.startsWith('PATCH /contatos/101/remover @100'))), 'o PATCH de A saiu');
      await trocar(p);
      await esperar(p);
      await p.evaluate(() => (window as any).liberar());
      await esperar(p);
      const r = await depoisDaTroca(p);
      assert.deepEqual(escritas(r), []);
      assert.deepEqual(r.alertas, []);
      assert.match(r.url, /item=101/, `não navegou para a lista (${r.url})`);
    });
  });

  test(`Seleções do cliente (${modo}): "Pedir ao cliente" com o diálogo aberto; a conta muda; nenhum POST em B`, async (t) => {
    await cenario(t, modo, FICHA_A, async (p) => {
      await p.evaluate(() => {
        const w = window as any;
        w.SEGURAR_FORM = true;
        w.clicar('urbi-botao', 'Pedir algo ao cliente');
      });
      await esperar(p, 50);
      assert.equal(await p.evaluate(() => (window as any).formsAbertos.length), 1, 'o diálogo está aberto em A');
      await trocar(p);
      await esperar(p);
      await p.evaluate(() => (window as any).responderForm({ texto: 'Enviar a documentação' }));
      await esperar(p);
      const r = await depoisDaTroca(p);
      assert.deepEqual(escritas(r), [], 'nenhum POST /contatos/101/tarefas-cliente depois da troca');
      assert.deepEqual(r.avisos, []);
      assert.deepEqual(r.alertas, [], 'sem "Não foi possível pedir" na conta nova');
    });
  });

  test(`Seleções do cliente (${modo}): "Revogar" o portal confirmado depois da troca não revoga nada em B`, async (t) => {
    await cenario(t, modo, FICHA_A, async (p) => {
      await p.evaluate(() => (window as any).escolher('Revogar o link'));
      await esperar(p, 50);
      assert.equal(await p.evaluate(() => (window as any).confirmacoes.length), 1, 'a confirmação está aberta em A');
      await trocar(p);
      await esperar(p);
      await p.evaluate(() => (window as any).confirmar(true));
      await esperar(p);
      const r = await depoisDaTroca(p);
      assert.deepEqual(escritas(r), [], 'nenhum PATCH /contatos/101/portal/revogar depois da troca');
      assert.deepEqual(r.avisos, [], 'sem "Portal revogado."');
      assert.deepEqual(r.alertas, []);
    });
  });

  test(`Seleções do cliente (${modo}): "Nova seleção" com a carga dos imóveis em voo; a conta muda; o diálogo não abre com imóvel de A`, async (t) => {
    await cenario(t, modo, '/clientes?item=101&secao=imoveis', async (p) => {
      await p.evaluate(() => {
        const w = window as any;
        w.RESPOSTA_FORMULARIO = { titulo: 'Imóveis para você', im_101: true };
        w.SEGURAR = (m: string, c: string, k: number) => m === 'GET' && c === '/imoveis' && k === 100;
        w.clicar('urbi-botao', 'Nova seleção');
      });
      await esperar(p, 50);
      assert.ok((await p.evaluate(() => (window as any).pendentes.length)) > 0, 'a carga dos imóveis de A está em voo');
      await trocar(p);
      await esperar(p);
      await p.evaluate(() => (window as any).liberar());
      await esperar(p);
      const r = await depoisDaTroca(p);
      assert.deepEqual(r.formularios.filter((f) => /IM-100|CONTA 100/.test(f)), [], 'o diálogo não abre com imóvel de A');
      assert.deepEqual(escritas(r), [], 'nenhum POST /selecoes depois da troca');
      assert.deepEqual(r.avisos, []);
      assert.deepEqual(r.alertas, []);
    });
  });

  test(`Ficha do contato (${modo}): tarefa rápida e documento com a escrita em voo; a conta muda; nada é avisado nem reenviado em B`, async (t) => {
    for (const falha of [false, true]) {
      await cenario(t, modo, '/clientes?item=101&secao=negocio', async (p) => {
        await p.evaluate(() => {
          const w = window as any;
          w.SEGURAR = (m: string) => m !== 'GET';
          const campo = w.todos().find((e: any) => e.matches('urbi-input[label="Nova tarefa"]'));
          campo.dispatchEvent(new CustomEvent('urbi:input-change', { detail: { valor: 'Ligar para o banco' } }));
          campo.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
          // A linha nasce na lista do primitivo, que aqui não está registrado: o gesto é o do próprio cartão.
          const docs = w.achar('pc-ficha-documentos');
          void docs.marcar(docs.dados.itens[0], true);
        });
        await esperar(p, 50);
        // O nome do documento só existe nos itens da `urbi-lista` (o primitivo não desenha as linhas aqui).
        const rgDeA = () => p.evaluate(() => (window as any).todos().some((e: any) => e.localName === 'urbi-lista' && /RG CONTA 100/.test(JSON.stringify(e.itens))));
        assert.ok(await rgDeA(), 'antes da troca, o documento de A está na lista');
        const emVoo = await p.evaluate(() => (window as any).chamadas.filter((c: string) => /^(POST|PATCH) /.test(c)));
        assert.equal(emVoo.length, 2);
        assert.match(emVoo[0], /^POST \/atividades @100/);
        assert.match(emVoo[1], /^PATCH \/negocios\/1000\/documentos\/1 @100/);
        await trocar(p);
        await esperar(p);
        await p.evaluate((f: boolean) => {
          const w = window as any;
          if (f) w.RECUSAR = true;
          w.liberar();
        }, falha);
        await esperar(p);
        const r = await depoisDaTroca(p);
        assert.deepEqual(escritas(r), []);
        assert.deepEqual([r.avisos, r.alertas], [[], []]);
        assert.ok(!(await rgDeA()), 'o documento de A não fica na tela de B');
      });
    }
  });

  test(`Ficha do contato (${modo}): sem troca, "Remover" segue como antes (PATCH em A e volta à lista)`, async (t) => {
    await cenario(t, modo, FICHA_A, async (p) => {
      await p.evaluate(() => {
        const w = window as any;
        w.marco = w.chamadas.length;
        w.clicar('urbi-botao', 'Remover');
      });
      await esperar(p, 50);
      await p.evaluate(() => (window as any).confirmar(true));
      await esperar(p);
      const r = await depoisDaTroca(p);
      assert.ok(r.chamadas.some((c) => c.startsWith('PATCH /contatos/101/remover @100')), 'remove na conta A');
      assert.deepEqual(r.alertas, []);
      assert.equal(r.url, '/portal_corretor/clientes', 'volta à lista sem o contato');
    });
  });

  test(`Seleções do cliente (${modo}): sem troca, "Pedir ao cliente" e "Revogar" o portal seguem como antes`, async (t) => {
    await cenario(t, modo, FICHA_A, async (p) => {
      await p.evaluate(() => {
        const w = window as any;
        w.marco = w.chamadas.length;
        w.RESPOSTA_FORMULARIO = { texto: 'Enviar a documentação' };
        w.clicar('urbi-botao', 'Pedir algo ao cliente');
      });
      await esperar(p);
      await p.evaluate(() => (window as any).escolher('Revogar o link'));
      await esperar(p, 50);
      await p.evaluate(() => (window as any).confirmar(true));
      await esperar(p);
      const r = await depoisDaTroca(p);
      assert.ok(r.chamadas.some((c) => c.startsWith('POST /contatos/101/tarefas-cliente @100')), 'pede na conta A');
      assert.ok(r.chamadas.some((c) => c.startsWith('PATCH /contatos/101/portal/revogar @100')), 'revoga na conta A');
      assert.deepEqual(r.avisos, ['Portal revogado.']);
      assert.deepEqual(r.alertas, []);
    });
  });
}

// ---------- Troca de cliente, na mesma conta ----------

/** Espera `fn` valer na página, sem tempo fixo. */
const ate = (p: any, fn: (a: any) => unknown, a?: unknown) => p.waitForFunction(fn, a, { timeout: 10_000 });
/** O cartão deste cliente está na tela e já leu a rota dele. */
const cartaoDe = (p: any, id: number) =>
  ate(p, (n) => {
    const el = (window as any).achar('pc-selecoes-cliente');
    return el?.contatoId === n && (el.parte === 'portal' ? el.portal : el.selecoes);
  }, id);
/** O fim do gesto `metodo` do cartão que está na tela: `window.fim`, para esperar a cadeia inteira terminar. */
const seguir = (p: any, metodo: string) =>
  p.evaluate((m: string) => {
    const w = window as any;
    const el = w.achar('pc-selecoes-cliente');
    const original = el[m].bind(el);
    el[m] = (...a: unknown[]) => (w.fim = original(...a));
  }, metodo);
async function irPara(p: any, id: number, secao: string) {
  await p.evaluate(([i, s]: [number, string]) => {
    const w = window as any;
    w.marco = w.chamadas.length;
    w.urbiVerso.navegarSub(`/clientes?item=${i}&secao=${s}`);
  }, [id, secao]);
  await cartaoDe(p, id);
}
const terminar = (p: any) =>
  p.evaluate(async () => {
    const w = window as any;
    w.SEGURAR = () => false;
    w.liberar();
    await w.fim;
  });
const copias = (p: any): Promise<string[]> => p.evaluate(() => (window as any).copias);

test('Portal: "Copiar link" com o POST em voo; o corretor abre outro cliente; nada é copiado nem avisado', async (t) => {
  await cenario(t, MODOS[0], FICHA_A, async (p) => {
    await cartaoDe(p, 101);
    await seguir(p, 'gerarPortal');
    await p.evaluate(() => {
      const w = window as any;
      w.SEGURAR = (m: string) => m === 'POST';
      w.clicar('urbi-botao', 'Copiar link');
    });
    await ate(p, () => (window as any).pendentes.length === 1);
    await irPara(p, 102, 'dados');
    await terminar(p);
    const r = await depoisDaTroca(p);
    assert.deepEqual(await copias(p), [], 'o link do portal de Ana não vai para a área de transferência com Bia na tela');
    assert.deepEqual([r.avisos, r.alertas, escritas(r)], [[], [], []]);

    // Sem troca, o mesmo botão copia o link de quem está na tela.
    await seguir(p, 'gerarPortal');
    await p.evaluate(() => (window as any).clicar('urbi-botao', 'Copiar link'));
    await terminar(p);
    const [copia, ...resto] = await copias(p);
    assert.match(copia, /Olá, Bia!.*CLIENTE102$/);
    assert.deepEqual(resto, []);
    assert.equal((await depoisDaTroca(p)).avisos.length, 1);
  });
});

test('Seleções: "Nova seleção" com a carga dos imóveis em voo; o corretor abre outro cliente; nenhum diálogo abre sobre ele', async (t) => {
  await cenario(t, MODOS[0], '/clientes?item=101&secao=imoveis', async (p) => {
    await cartaoDe(p, 101);
    await seguir(p, 'nova');
    await p.evaluate(() => {
      const w = window as any;
      w.RESPOSTA_FORMULARIO = { titulo: 'Imóveis para você', im_101: true };
      w.SEGURAR = (m: string, c: string) => m === 'GET' && c === '/imoveis';
      w.clicar('urbi-botao', 'Nova seleção');
    });
    await ate(p, () => (window as any).pendentes.length === 1);
    await irPara(p, 102, 'imoveis');
    await terminar(p);
    const r = await depoisDaTroca(p);
    assert.deepEqual(r.formularios, []);
    assert.deepEqual([escritas(r), r.avisos, r.alertas, await copias(p)], [[], [], [], []]);
  });
});

const GESTOS = [
  { nome: 'revogar o portal', secao: 'dados', metodo: 'revogarPortal', arg: null, envio: 'PATCH /contatos/101/portal/revogar' },
  { nome: 'pedir ao cliente', secao: 'dados', metodo: 'novaTarefa', arg: null, envio: 'POST /contatos/101/tarefas-cliente' },
  { nome: 'remover a pendência', secao: 'dados', metodo: 'removerTarefa', arg: { id: 7, texto: 'Enviar o RG' }, envio: 'PATCH /tarefas-cliente/7/remover' },
  { nome: 'revogar a seleção', secao: 'imoveis', metodo: 'revogar', arg: { id: 5 }, envio: 'PATCH /selecoes/5/revogar' },
];
for (const g of GESTOS) {
  test(`Troca de cliente ao ${g.nome}: com o diálogo aberto nada é enviado; com o envio em voo, fica gravado e nada é avisado`, async (t) => {
    for (const emVoo of [false, true]) {
      await cenario(t, MODOS[0], `/clientes?item=101&secao=${g.secao}`, async (p) => {
        await cartaoDe(p, 101);
        await seguir(p, g.metodo);
        // As linhas das listas não são desenhadas aqui (o primitivo não está registrado): o gesto é o do cartão.
        await p.evaluate(({ metodo, arg }: any) => {
          const w = window as any;
          w.SEGURAR_FORM = true;
          w.SEGURAR = (m: string) => m !== 'GET';
          void w.achar('pc-selecoes-cliente')[metodo](arg);
        }, g);
        await ate(p, () => (window as any).confirmacoes.length + (window as any).formsAbertos.length === 1);
        const responder = () =>
          p.evaluate(() => {
            const w = window as any;
            w.confirmar(true);
            w.responderForm({ texto: 'Enviar o RG' });
          });
        if (emVoo) {
          await responder();
          await ate(p, () => (window as any).pendentes.length === 1);
          assert.ok(await p.evaluate((e: string) => (window as any).chamadas.some((c: string) => c.startsWith(e)), g.envio), 'o envio saiu para o cliente certo');
        }
        await irPara(p, 102, g.secao);
        if (!emVoo) await responder();
        await terminar(p);
        const r = await depoisDaTroca(p);
        assert.deepEqual([escritas(r), r.avisos, r.alertas], [[], [], []]);
      });
    }
  });
}

test('Seleções: dois cliques em "Nova seleção" abrem um diálogo só, e o botão volta depois de cancelar e depois de falhar', async (t) => {
  await cenario(t, MODOS[0], '/clientes?item=101&secao=imoveis', async (p) => {
    await cartaoDe(p, 101);
    const ocupado = (v: boolean) => ate(p, (x) => (window as any).porTexto('urbi-botao', 'Nova seleção').hasAttribute('carregando') === x, v);
    const clicar = () => p.evaluate(() => (window as any).clicar('urbi-botao', 'Nova seleção'));
    const abertos = () => p.evaluate(() => (window as any).formularios.length);
    await p.evaluate(() => {
      const w = window as any;
      w.SEGURAR_FORM = true;
      w.SEGURAR = (m: string, c: string) => m === 'GET' && c === '/imoveis';
      w.clicar('urbi-botao', 'Nova seleção');
      w.clicar('urbi-botao', 'Nova seleção');
    });
    await ocupado(true);
    assert.equal(await p.evaluate(() => (window as any).pendentes.length), 1, 'uma carga só');
    await p.evaluate(() => {
      const w = window as any;
      w.SEGURAR = () => false;
      w.liberar();
    });
    await ate(p, () => (window as any).formsAbertos.length > 0);
    await clicar();
    assert.equal(await abertos(), 1, 'com o diálogo aberto, outro clique não abre o segundo');
    await p.evaluate(() => (window as any).responderForm(null));
    await ocupado(false);

    await p.evaluate(() => ((window as any).FALHAR = (_m: string, c: string) => c === '/imoveis'));
    await clicar();
    await ate(p, () => (window as any).alertas.length === 1);
    await ocupado(false);

    await p.evaluate(() => ((window as any).FALHAR = () => false));
    await clicar();
    await ate(p, () => (window as any).formularios.length === 2);
    await p.evaluate(() => (window as any).responderForm(null));
    await ocupado(false);
  });
});
