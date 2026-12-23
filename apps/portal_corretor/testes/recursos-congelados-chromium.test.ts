import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { build } from 'esbuild';

// Recursos congelados (#287) no DOM de verdade: com `mostrar_recursos_congelados` desligado (o padrão), a
// tela Conversas e a aba Empreendimentos não abrem; o endereço antigo leva ao lugar novo (a conversa à ficha
// do cliente, aba Conversa; Empreendimentos à carteira de Imóveis, com aviso). Ligado, tudo abre como antes.
// O interruptor chega por `GET /conta` (`recursos`); falha da leitura vale como desligado.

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
window.urbiVerso = {
  subRota: () => location.pathname.replace(/^\\/portal_corretor/, '') || '/',
  href: (s) => '/portal_corretor' + s,
  escutarRota: (cb) => ((aoMudarRota = cb), () => (aoMudarRota = null)),
  navegarSub: (s) => { history.pushState(null, '', '/portal_corretor' + s); aoMudarRota?.(s.split('?')[0]); },
  usuario: () => ({ id: 1, nome: 'Marina' }),
  contexto: () => ({ carregado: true, nivel: 'usuario', roles: ['corretor'], conta: { resolucao: 'escopado', contas: [{ id: 100, nome: 'Conta 100' }], contaEscrita: 100 } }),
  notificar: () => {},
  alertar: async () => {},
  confirmar: async () => true,
  formulario: async (o) => {
    window.campos = o.campos.map((c) => c.nome);
    return Object.fromEntries(o.campos.map((c) => [c.nome, c.valor ?? '']));
  },
  api: async (rota, opcoes) => {
    const caminho = rota.split('?')[0];
    window.chamadas.push((opcoes?.method ?? 'GET') + ' ' + rota + (opcoes?.body ? ' ' + opcoes.body : ''));
    // \`SEGURAR\`: a resposta só sai quando o teste chama \`soltar(caminho)\` (controla a ordem das respostas).
    if ((window.SEGURAR ?? []).includes(caminho)) await new Promise((ok) => (window.pendentes[caminho] = ok));
    return responder(caminho);
  },
  fetch: async () => new Response('{}'),
};
window.pendentes = {};
window.soltar = (caminho) => window.pendentes[caminho]?.();
async function responder(caminho) {
    if (caminho === '/conta') {
      if (window.CONTA_FALHA) throw new Error('falhou');
      return { perfil: null, configuracoes: {}, meu_perfil: {}, recursos: { conversas: window.LIGADO, empreendimentos: window.LIGADO } };
    }
    // Mesmo formato de \`GET /conversas/:id\` (backend/conversas.ts): \`conversa.contato_id\` e \`contato.id\`.
    if (caminho === '/conversas/5') return { conversa: { id: 5, contato_id: 7 }, contato: { id: 7, nome: 'Ana' }, mensagens: [], tem_mais: false, negociacao: null, whatsapp: { conectado: false } };
    if (caminho === '/conversas/8') return { conversa: { id: 8, contato_id: 12 }, contato: { id: 12, nome: 'Bruno' }, mensagens: [], tem_mais: false, negociacao: null, whatsapp: { conectado: false } };
    // Conversa de outra conta ou apagada: o backend responde 404.
    if (caminho === '/conversas/6') throw Object.assign(new Error('Conversa não encontrada.'), { status: 404 });
    if (caminho === '/contatos/7') return { contato: { id: 7, nome: 'Ana', papeis: 'comprador', criado_em: '2026-10-01T12:00:00Z', perfil_busca: {} }, negocios: [], atividades: [], visitas: [], linha_do_tempo: [], consentimento: null, classificacoes: [], abordagem: null };
    if (caminho === '/contatos/7/ia') return { resumo: false, mensagem: false };
    if (caminho === '/contatos/12') return { contato: { id: 12, nome: 'Bruno', papeis: 'comprador', criado_em: '2026-10-01T12:00:00Z', perfil_busca: {} }, negocios: [], atividades: [], visitas: [], linha_do_tempo: [], consentimento: null, classificacoes: [], abordagem: null };
    if (caminho === '/contatos/12/ia') return { resumo: false, mensagem: false };
    if (caminho === '/imoveis/9') return { imovel: { id: 9, titulo: 'Casa', situacao: 'ativo', empreendimento_id: 3, empreendimento_nome: 'Residencial Sol', endereco: {} }, midias: [], autorizacoes: [], qualidade: { nota: 50, faltas: [] } };
    if (caminho === '/empreendimentos') return { dados: [{ id: 3, nome: 'Residencial Sol' }], total: 1 };
    return { dados: [], total: 0 };
}
import './frontend/index';
const app = document.createElement('app-portal-corretor');
document.getElementById('raiz').append(app);
window.app = app;
window.todos = (n) => [...n.querySelectorAll('*')].flatMap((e) => [e, ...(e.shadowRoot ? window.todos(e.shadowRoot) : [])]);
window.textos = () => {
  const partes = [];
  const andar = (n) => {
    if (n.nodeType === 3) partes.push(n.textContent.trim());
    if (n.shadowRoot) andar(n.shadowRoot);
    for (const f of n.childNodes) andar(f);
  };
  andar(app);
  return partes.filter(Boolean);
};
`;

let pacote: string | null = null;
async function montar(): Promise<string> {
  pacote ??= (
    await build({
      stdin: { contents: ENTRADA, resolveDir: process.cwd(), loader: 'ts' },
      bundle: true,
      write: false,
      format: 'iife',
      target: 'es2022',
      tsconfig: 'tsconfig.json',
      logLevel: 'silent',
    })
  ).outputFiles[0].text;
  return pacote;
}

interface Estado {
  caminho: string;
  textos: string[];
  chamadas: string[];
  campos: string[] | null;
  /** Algum `urbi-loading` na página (o carregando da raiz, enquanto decide o endereço). */
  carregando: boolean;
  /** A tela Conversas montou: a lista da coluna esquerda (`pc-conversas-lista`). */
  conversas: boolean;
  /** `conversaId` das mensagens montadas no centro de Conversas. */
  conversaAberta: number[];
  /** `contatoId` de cada `pc-conversa-painel` montado: o painel só existe na aba Conversa da ficha. */
  painelConversa: number[];
  abasImoveis: string[][];
  /** Os rótulos das abas de Imóveis, com o total de cada uma. */
  rotulosImoveis: string[];
  banner: string[];
}

async function abrir(
  pw: any,
  endereco: string,
  ligado: boolean | 'falha',
  depois?: (pagina: any) => Promise<void>,
  segurar: string[] = [],
): Promise<Estado> {
  const html = `<!doctype html><html><head><meta charset="utf-8"></head><body><div id="raiz"></div><script>${await montar()}</script></body></html>`;
  const navegador = await pw.chromium.launch();
  try {
    const pagina = await navegador.newPage({ viewport: { width: 1440, height: 900 } });
    await pagina.route(`${ORIGEM}/**`, (r: any) => r.fulfill({ contentType: 'text/html', body: html }));
    await pagina.addInitScript(([l, s]: [boolean | 'falha', string[]]) => {
      (window as any).LIGADO = l === true;
      (window as any).CONTA_FALHA = l === 'falha';
      (window as any).SEGURAR = s;
    }, [ligado, segurar]);
    await pagina.goto(`${ORIGEM}/portal_corretor${endereco}`);
    await pagina.waitForTimeout(400);
    if (depois) await depois(pagina);
    return await pagina.evaluate(() => {
      const w = window as any;
      const els = w.todos(w.app.shadowRoot);
      return {
        caminho: location.pathname + location.search,
        textos: w.textos() as string[],
        chamadas: w.chamadas as string[],
        campos: (w.campos ?? null) as string[] | null,
        carregando: els.some((e: any) => e.localName === 'urbi-loading'),
        conversas: els.some((e: any) => e.localName === 'pc-conversas-lista'),
        conversaAberta: els.filter((e: any) => e.localName === 'pc-conversa-mensagens').map((e: any) => Number(e.conversaId)),
        painelConversa: els.filter((e: any) => e.localName === 'pc-conversa-painel').map((e: any) => Number(e.contatoId)),
        abasImoveis: els.filter((e: any) => e.localName === 'urbi-abas' && (e.abas ?? []).some((a: any) => a.id === 'carteira')).map((e: any) => e.abas.map((a: any) => a.id)),
        rotulosImoveis: els.filter((e: any) => e.localName === 'urbi-abas' && (e.abas ?? []).some((a: any) => a.id === 'carteira')).flatMap((e: any) => e.abas.map((a: any) => a.label)),
        banner: els.filter((e: any) => e.localName === 'urbi-banner').map((e: any) => e.textContent.trim()),
      };
    });
  } finally {
    await navegador.close();
  }
}

test('desligado: /conversas?item=5 leva à ficha do cliente da conversa, aba Conversa (sem empilhar histórico)', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const e = await abrir(pw, '/conversas?item=5', false);
  assert.equal(e.caminho, '/portal_corretor/clientes?item=7&secao=conversa');
  assert.equal(e.conversas, false, 'a tela Conversas não montou');
  // A ficha do cliente 7 abriu de fato na aba Conversa (`?secao=conversa`), não na aba padrão.
  assert.deepEqual(e.painelConversa, [7], 'o painel da conversa do cliente 7 está montado');
  // Só leitura: procurar o cliente não grava nada (nem cria conversa, nem marca como lida).
  assert.ok(e.chamadas.includes('GET /conversas/5'));
  assert.ok(!e.chamadas.some((c) => /^(POST|PATCH|PUT|DELETE) \/conversas/.test(c)), e.chamadas.join('\n'));
});

test('desligado: /conversas?item= de conversa não achada (404) vai à lista de Clientes, sem gravar', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const e = await abrir(pw, '/conversas?item=6', false);
  assert.ok(e.chamadas.includes('GET /conversas/6'));
  assert.equal(e.caminho, '/portal_corretor/clientes');
  assert.equal(e.conversas, false);
  assert.ok(!e.chamadas.some((c) => /^(POST|PATCH|PUT|DELETE) /.test(c)), e.chamadas.join('\n'));
});

test('desligado: /conversas sem item vai à lista de Clientes; falha ao ler o interruptor vale como desligado', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  assert.equal((await abrir(pw, '/conversas', false)).caminho, '/portal_corretor/clientes');
  const falha = await abrir(pw, '/conversas', 'falha');
  assert.equal(falha.caminho, '/portal_corretor/clientes');
  assert.equal(falha.conversas, false);
});

// Só a busca da navegação mais recente decide (respostas fora de ordem controladas por `SEGURAR`).
for (const primeiro of ['/conversas/8', '/conversas/5']) {
  const ordem = primeiro === '/conversas/8' ? 'a 8 responde primeiro e a 5 depois' : 'a 5 responde primeiro e a 8 depois';
  test(`desligado: abre a conversa 5, depois a 8; ${ordem}: vale a ficha do cliente da 8`, async (t) => {
    const pw = playwright();
    if (!pw) return t.skip('Playwright não instalado neste ambiente');
    const segundo = primeiro === '/conversas/8' ? '/conversas/5' : '/conversas/8';
    const e = await abrir(
      pw,
      '/conversas?item=5',
      false,
      async (pagina) => {
        await pagina.evaluate(() => (window as any).urbiVerso.navegarSub('/conversas?item=8'));
        await pagina.waitForTimeout(100);
        await pagina.evaluate((c: string) => (window as any).soltar(c), primeiro);
        await pagina.waitForTimeout(300);
        await pagina.evaluate((c: string) => (window as any).soltar(c), segundo);
        await pagina.waitForTimeout(400);
      },
      ['/conversas/5', '/conversas/8'],
    );
    assert.ok(e.chamadas.includes('GET /conversas/5') && e.chamadas.includes('GET /conversas/8'), e.chamadas.join('\n'));
    assert.equal(e.caminho, '/portal_corretor/clientes?item=12&secao=conversa');
    assert.deepEqual(e.painelConversa, [12]);
  });
}

test('desligado: com a busca da conversa pendente, ir para Imóveis mostra a tela na hora e ela fica lá quando a busca responde', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  let durante: { carregando: boolean; carteira: boolean } | null = null;
  const e = await abrir(
    pw,
    '/conversas?item=5',
    false,
    async (pagina) => {
      await pagina.evaluate(() => (window as any).urbiVerso.navegarSub('/imoveis'));
      await pagina.waitForTimeout(200);
      durante = await pagina.evaluate(() => {
        const w = window as any;
        const els = w.todos(w.app.shadowRoot);
        return { carregando: els.some((x: any) => x.localName === 'urbi-loading'), carteira: els.some((x: any) => x.localName === 'pc-lista-imoveis') };
      });
      await pagina.evaluate(() => (window as any).soltar('/conversas/5'));
      await pagina.waitForTimeout(300);
    },
    ['/conversas/5'],
  );
  assert.deepEqual(durante, { carregando: false, carteira: true }, 'Imóveis aparece sem o carregando da busca');
  assert.equal(e.caminho, '/portal_corretor/imoveis', 'a resposta tardia não tira o corretor de Imóveis');
  assert.deepEqual(e.painelConversa, []);
});

for (const endereco of ['/empreendimentos', '/empreendimentos/3', '/imoveis?aba=empreendimentos']) {
  test(`desligado: ${endereco} vai à carteira de Imóveis, sem a aba Empreendimentos e com o aviso de congelado`, async (t) => {
    const pw = playwright();
    if (!pw) return t.skip('Playwright não instalado neste ambiente');
    const e = await abrir(pw, endereco, false);
    assert.equal(e.caminho, '/portal_corretor/imoveis');
    assert.deepEqual(e.abasImoveis, [], 'sem barra de abas: só a Carteira (referência P06-Imoveis-sem-empreendimentos)');
    assert.ok(e.banner.some((b) => b.startsWith('Empreendimentos estão congelados')), e.banner.join(' | '));
    assert.ok(!e.chamadas.some((c) => c.startsWith('GET /empreendimentos')), 'nem o total de empreendimentos é pedido');
  });
}

test('desligado: /imoveis direto não mostra aviso nem aba Empreendimentos', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const e = await abrir(pw, '/imoveis', false);
  assert.equal(e.caminho, '/portal_corretor/imoveis');
  assert.deepEqual(e.abasImoveis, []);
  assert.deepEqual(e.banner, []);
});

test('desligado: a ficha do imóvel edita sem o seletor de empreendimento e não mexe no vínculo gravado', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const e = await abrir(pw, '/imoveis?item=9', false, async (pagina) => {
    await pagina.evaluate(() => {
      const w = window as any;
      w.todos(w.app.shadowRoot).find((x: any) => x.localName === 'pc-tela-ficha-imovel').editar();
    });
    await pagina.waitForTimeout(300);
  });
  assert.ok(e.campos, 'o formulário abriu');
  assert.ok(e.campos!.includes('proprietario_id'));
  assert.ok(!e.campos!.includes('empreendimento_id'), e.campos!.join(','));
  const patch = e.chamadas.find((c) => c.startsWith('PATCH /imoveis/9'));
  assert.ok(patch, e.chamadas.join('\n'));
  assert.ok(!patch!.includes('empreendimento_id'), patch);
  assert.ok(!e.chamadas.some((c) => c.startsWith('GET /empreendimentos')));
});

test('ligado: /conversas?item=5, /empreendimentos e o seletor da ficha abrem como antes', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const c = await abrir(pw, '/conversas?item=5', true);
  assert.equal(c.caminho, '/portal_corretor/conversas?item=5');
  assert.equal(c.conversas, true, 'a tela Conversas montou');
  assert.deepEqual(c.conversaAberta, [5], 'com a conversa 5 aberta no centro');
  const emp = await abrir(pw, '/empreendimentos', true);
  assert.equal(emp.caminho, '/portal_corretor/empreendimentos');
  assert.deepEqual(emp.abasImoveis, [['carteira', 'empreendimentos']]);
  assert.deepEqual(emp.banner, []);
  const ficha = await abrir(pw, '/imoveis?item=9', true, async (pagina) => {
    await pagina.evaluate(() => {
      const w = window as any;
      w.todos(w.app.shadowRoot).find((x: any) => x.localName === 'pc-tela-ficha-imovel').editar();
    });
    await pagina.waitForTimeout(300);
  });
  assert.ok(ficha.campos!.includes('empreendimento_id'));
});

test('ligado: entrar direto em /imoveis mostra a aba Empreendimentos com o total, mesmo com o interruptor chegando depois', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  // `GET /conta` segurado: a lista carrega antes de o interruptor chegar (vale como desligado até lá).
  const e = await abrir(
    pw,
    '/imoveis',
    true,
    async (pagina) => {
      await pagina.evaluate(() => (window as any).soltar('/conta'));
      await pagina.waitForTimeout(400);
    },
    ['/conta'],
  );
  assert.deepEqual(e.abasImoveis, [['carteira', 'empreendimentos']]);
  assert.ok(e.rotulosImoveis.includes('Empreendimentos (1)'), e.rotulosImoveis.join(' | '));
  assert.equal(e.chamadas.filter((c) => c === 'GET /empreendimentos').length, 1, e.chamadas.join('\n'));
  // Só o total: a carteira não é relida por causa do interruptor.
  // As quatro leituras de `por_pagina=1` são só as contagens dos chips (Todos, Publicados, Rascunhos, Vendidos).
  assert.equal(e.chamadas.filter((c) => c.startsWith('GET /imoveis?') && !c.includes('por_pagina=1')).length, 1, e.chamadas.join('\n'));
});

test('ligado, com a primeira leitura do interruptor falhando: o próximo evento de contexto a refaz e a aba Empreendimentos aparece', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  let antes: boolean | undefined;
  const e = await abrir(pw, '/imoveis', 'falha', async (pagina) => {
    antes = await pagina.evaluate(() => (window as any).textos().includes('Empreendimentos'));
    await pagina.evaluate(() => {
      const w = window as any;
      w.CONTA_FALHA = false;
      w.LIGADO = true;
      window.dispatchEvent(new CustomEvent('urbi:contexto-app', { detail: { ...w.urbiVerso.contexto(), appId: 'portal_corretor' } }));
    });
    await pagina.waitForTimeout(400);
  });
  assert.equal(antes, false, 'a falha vale como desligado');
  assert.deepEqual(e.abasImoveis, [['carteira', 'empreendimentos']]);
  assert.equal(e.chamadas.filter((c) => c === 'GET /conta').length, 2);
});
