import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { build } from 'esbuild';

// Para você (I4, #383) no DOM de verdade (Chromium): todo cartão com o agente, a sugestão e "Parou porque"; a
// trilha "Como chegou até você"; "Os agentes fizeram hoje" sem Desfazer em respondeu e negociou, com "Revogar
// link" em enviou ainda indisponível (sem botão: a rota recusa) e confirmação antes de desfazer; `?item=` fora da
// lista lido à parte, nunca trocado por outra decisão; no computador, a lista à esquerda e a decisão à direita;
// no celular a 390 px, uma rolagem sem nada passando da borda. Sigilo: o cartão do Negociador nunca mostra
// recuo, alvo nem BATNA, nem quando a resposta traz um campo a mais com eles. E o Início: o aviso com as duas
// contagens e o botão Ver. Os primitivos `urbi-*` são elementos sem registro: o teste lê o que a tela entregou
// a eles. Sem Playwright instalado (o CI do kit não traz navegador), pula.

function playwright(): any {
  try {
    return createRequire(import.meta.url)('playwright');
  } catch {
    return null;
  }
}

const ORIGEM = 'https://app.exemplo';
/** Valores do mandato que um campo a mais traria: nenhum deles pode aparecer na tela. */
const RECUO_C = 91_234_500;
const ALVO_C = 97_654_300;

const ENTRADA = `
import { render } from 'lit';
import { aoMudarFrase } from './frontend/cabecalho';
import { desenharCabecalho } from './testes/apoio-cabecalho';
import { cabecalhoParaVoce, renderParaVoce, aoAbrirParaVoce } from './frontend/telas/para-voce';
import { cabecalhoHoje, renderHoje, aoAbrirHoje } from './frontend/telas/inicio';
const agora = Date.now();
const hojeIso = (min) => new Date(agora - min * 60000).toISOString();
const DADOS = {
  decisoes: {
    total: 2,
    itens: [
      {
        id: 11, agente: 'negociador', verbo: 'negociar', estado: 'escalada', titulo: 'Falar de preço com Juliana Prado',
        resumo: 'Apartamento no Sudoeste · pedido R$ 980 mil · oferta dela R$ 920 mil · rodada 3 de 4',
        sugestao: { texto: null, valor_c: 95500000, movimento: { recuo_c: ${RECUO_C}, alvo_c: ${ALVO_C}, batna: 'Vender para o vizinho' } },
        por_que_parou: 'preço só sai com o seu clique',
        trilha: [{ quem: 'cliente', texto: 'Juliana Prado (portal)' }, { quem: 'porteiro', texto: 'classificou negociar · certeza alta' }, { quem: 'negociador', texto: 'preparou um movimento' }, { quem: 'voce', texto: 'você' }],
        urgencia: 'agora', prazo_ate: null, acoes: ['escrever_eu', 'ligar', 'descartar'], refs: { contato_id: 5, negociacao_id: 9, recuo_c: ${RECUO_C} },
        mandato: { recuo_c: ${RECUO_C}, alvo_c: ${ALVO_C}, batna: 'Vender para o vizinho' },
      },
      {
        id: 12, agente: 'mensageiro', verbo: 'responder', estado: 'escalada', titulo: 'Responder a Fernanda Souza',
        resumo: 'Chegou pela Página há 12 min', sugestao: { texto: 'Oi, Fernanda! Posso te ligar às 15h?', valor_c: null },
        por_que_parou: 'pedido de desconto é sempre seu',
        trilha: [{ quem: 'cliente', texto: 'Fernanda Souza (formulário)' }, { quem: 'mensageiro', texto: 'preparou a resposta' }, { quem: 'voce', texto: 'você' }],
        urgencia: 'hoje', prazo_ate: null, acoes: ['ver_e_enviar', 'escrever_eu', 'descartar'], refs: { contato_id: 6 },
      },
    ],
  },
  fizeram_hoje: [
    { id: 21, agente: 'app', verbo: 'cadastrar', estado: 'executada', titulo: 'Cliente novo: Fernanda Souza', resumo: null, feito_em: hojeIso(30), refs: {}, desfazer: { tipo: 'desfazer', ate: new Date(agora + 3600000).toISOString() } },
    { id: 22, agente: 'mensageiro', verbo: 'responder', estado: 'executada', titulo: 'Paula: horário de visita', resumo: null, feito_em: hojeIso(50), refs: {}, desfazer: { tipo: 'desfazer', ate: new Date(agora + 3600000).toISOString() } },
    { id: 23, agente: 'mensageiro', verbo: 'enviar', estado: 'executada', titulo: 'Seleção para Ana', resumo: null, feito_em: hojeIso(70), refs: {}, desfazer: { tipo: 'revogar_link', ate: null } },
    { id: 24, agente: 'negociador', verbo: 'negociar', estado: 'executada', titulo: 'Contraproposta a Carlos', resumo: null, feito_em: hojeIso(90), refs: {}, desfazer: { tipo: 'desfazer', ate: null } },
    { id: 25, agente: 'app', verbo: 'lembrar', estado: 'executada', titulo: 'Lembrete: Carlos', resumo: null, feito_em: hojeIso(110), refs: {}, desfazer: { tipo: 'desfazer', ate: new Date(agora + 3600000).toISOString() } },
    { id: 26, agente: 'app', verbo: 'registrar', estado: 'executada', titulo: 'Registro: Ana', resumo: null, feito_em: hojeIso(130), refs: {}, desfazer: { tipo: null, ate: null, texto: 'feita às 08:00' } },
  ],
  fizeram_hoje_total: 18,
};
window.chamadas = [];
window.confirmacoes = [];
window.formularios = [];
window.respostaFormulario = null;
window.urbiVerso = {
  subRota: () => location.pathname.replace(/^\\/portal_corretor/, '') || '/',
  href: (s) => '/portal_corretor' + s,
  navegarSub: () => {},
  usuario: () => ({ id: 1, nome: 'Marina' }),
  contexto: () => ({ conta: { resolucao: 'escopado', contas: [{ id: 100, nome: 'A' }, { id: 200, nome: 'B' }] } }),
  notificar: () => {},
  alertar: async () => {},
  confirmar: async (o) => { window.confirmacoes.push(o); return window.confirmarResposta ?? false; },
  formulario: async (o) => { window.formularios.push(o); return window.respostaFormulario; },
  api: async (rota, op) => {
    const caminho = rota.split('?')[0];
    window.chamadas.push({ rota, metodo: op?.method ?? 'GET', corpo: op?.body ?? null, conta: op?.headers?.['X-Conta'] ?? null });
    if (caminho === '/para-voce') return DADOS;
    // A notificação de uma ação que já não espera: a rota da ação avulsa (GET /para-voce/:id).
    if (caminho === '/para-voce/99') return { id: 99, agente: 'app', verbo: 'cadastrar', estado: 'executada', titulo: 'Cliente novo: Bruno Lima', resumo: null, feito_em: hojeIso(5), refs: {}, desfazer: { tipo: 'desfazer', ate: new Date(agora + 3600000).toISOString() } };
    if (caminho === '/para-voce/98') { const e = new Error('Não encontrado'); e.status = 404; throw e; }
    if (caminho === '/inicio') {
      return { fila: [], passagens: [], agenda_hoje: [], primeiros_passos: [], sem_creci: false, semana: null, demo_disponivel: false,
        decisoes_pendentes: 2, agentes_fizeram_hoje: 5, dica: { texto: 'Dica.', acao: null }, resultados: null };
    }
    if (caminho === '/numeros') return { conversao: null };
    if (caminho === '/assistente/ia') return { assistente: true };
    return { estado: 'executada' };
  },
};
const raiz = document.getElementById('raiz');
window.tela = 'para-voce';
const desenhar = () => { render(window.tela === 'para-voce' ? renderParaVoce(desenhar) : renderHoje(desenhar), raiz); desenharCabecalho(window.tela === 'para-voce' ? cabecalhoParaVoce() : cabecalhoHoje()); };
aoMudarFrase(() => desenharCabecalho(window.tela === 'para-voce' ? cabecalhoParaVoce() : cabecalhoHoje()));
window.abrir = () => { (window.tela === 'para-voce' ? aoAbrirParaVoce : aoAbrirHoje)(); desenhar(); };
window.texto = (no) => {
  const partes = [];
  const andar = (n) => {
    if (n.nodeType === 3) partes.push(n.textContent);
    if (n.nodeType === 1) for (const a of ['titulo', 'mensagem', 'submensagem', 'rotulo', 'label']) if (n.getAttribute(a)) partes.push(n.getAttribute(a));
    if (n.shadowRoot) andar(n.shadowRoot);
    for (const f of n.childNodes) andar(f);
  };
  andar(no);
  return partes.join(' ').replace(/\\s+/g, ' ').trim();
};
window.todos = (seletor) => {
  const achados = [];
  const fila = [document];
  while (fila.length) {
    const n = fila.shift();
    for (const e of n.querySelectorAll?.('*') ?? []) {
      if (e.matches(seletor)) achados.push(e);
      if (e.shadowRoot) fila.push(e.shadowRoot);
    }
  }
  return achados;
};
/** As listas: cada \`urbi-lista\` desenha os itens pelo \`render_item\`, aqui num contêiner solto. */
window.itensDasListas = () => window.todos('urbi-lista').map((l) => (l.itens ?? []).map((i) => {
  const c = document.createElement('div');
  render(l.render_item(i), c);
  return { item: i, c };
}));
window.desenharListas = () => {
  for (const l of window.todos('urbi-lista')) {
    if (l.dataset.desenhada) continue;
    l.dataset.desenhada = '1';
    for (const i of l.itens ?? []) {
      const c = document.createElement('div');
      c.className = 'item-desenhado';
      render(l.render_item(i), c);
      l.appendChild(c);
    }
  }
};
`;

async function montar(pw: any, opcoes: { largura?: number; url?: string; tela?: 'para-voce' | 'inicio' } = {}) {
  const pacote = await build({ stdin: { contents: ENTRADA, resolveDir: process.cwd(), loader: 'ts' }, bundle: true, write: false, format: 'iife', target: 'es2022', tsconfig: 'tsconfig.json', logLevel: 'silent' });
  const html = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><style>body{margin:0}</style></head><body><div id="raiz"></div><script>${pacote.outputFiles[0].text}</script></body></html>`;
  const navegador = await pw.chromium.launch();
  const pagina = await navegador.newPage({ viewport: { width: opcoes.largura ?? 1440, height: 900 } });
  await pagina.route(`${ORIGEM}/**`, (r: any) => r.fulfill({ contentType: 'text/html', body: html }));
  await pagina.goto(`${ORIGEM}/portal_corretor${opcoes.url ?? '/para-voce'}`);
  await pagina.evaluate((t: string) => {
    (window as any).tela = t;
    (window as any).abrir();
  }, opcoes.tela ?? 'para-voce');
  await pagina.waitForFunction(() => (window as any).chamadas.some((c: any) => c.rota === '/para-voce' || c.rota === '/inicio'), null, { timeout: 5000 });
  await pagina.waitForTimeout(150);
  await pagina.evaluate(() => (window as any).desenharListas());
  await pagina.waitForTimeout(50);
  return { navegador, pagina };
}

const textoDaTela = (pagina: any): Promise<string> => pagina.evaluate(() => (window as any).texto(document.getElementById('raiz')));

/** Nenhum valor do mandato, em nenhum formato (centavos, reais, mil), nem as palavras. */
function semMandato(texto: string, onde: string) {
  for (const c of [RECUO_C, ALVO_C]) {
    const reais = c / 100;
    for (const forma of [String(c), String(reais), reais.toLocaleString('pt-BR'), reais.toLocaleString('pt-BR', { minimumFractionDigits: 2 }), `${Math.round(reais / 1000)} mil`]) {
      assert.ok(!texto.includes(forma), `${onde}: mostrou ${forma}`);
    }
  }
  assert.doesNotMatch(texto, /recuo|BATNA|vizinho|\balvo\b/i, `${onde}: citou o mandato`);
}

test('Para você no computador: lista à esquerda, decisão aberta à direita com "Parou porque", sugestão e trilha', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const { navegador, pagina } = await montar(pw);
  try {
    const texto = await textoDaTela(pagina);
    assert.equal(await pagina.evaluate(() => document.querySelector('#cabecalho > h1')!.textContent), 'Para você');
    assert.doesNotMatch(texto, /Para você/, 'o título fica só no cabeçalho');
    assert.match(texto, /Esperam sua decisão · 2/);
    assert.match(texto, /Os agentes fizeram hoje · 18/);
    // A decisão aberta é a primeira (a mais urgente): o Negociador sugere, com o valor da contraproposta.
    assert.match(texto, /Negociador sugere/);
    assert.match(texto, /decidir preço/);
    assert.match(texto, /Sugere R\$\s?955\.000,00/);
    assert.match(texto, /Parou porque: preço só sai com o seu clique/);
    assert.match(texto, /Abrir a negociação/);
    assert.match(texto, /Eu assumo a conversa/);
    assert.match(texto, /Como chegou até você/);
    // Duas colunas: a lista e a decisão.
    const colunas = await pagina.evaluate(() => {
      const c = (window as any).todos('urbi-3-colunas')[0];
      return c ? [...c.children].map((f: Element) => f.getAttribute('slot')) : [];
    });
    assert.deepEqual(colunas.filter(Boolean), ['esquerda', 'direita']);
    // O texto lido já inclui as linhas das listas (desenhadas dentro de cada `urbi-lista`).
    assert.match(texto, /Cliente novo: Fernanda Souza/);
    semMandato(texto, 'computador');
  } finally {
    await navegador.close();
  }
});

test('Para você: ?item= abre a decisão do Mensageiro; Responder mostra o texto pronto e envia pela rota de decidir', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const { navegador, pagina } = await montar(pw, { url: '/para-voce?item=12' });
  try {
    const texto = await textoDaTela(pagina);
    assert.match(texto, /Mensageiro sugere/);
    assert.match(texto, /Parou porque: pedido de desconto é sempre seu/);
    assert.match(texto, /Oi, Fernanda! Posso te ligar às 15h\?/);
    await pagina.evaluate(() => { (window as any).respostaFormulario = { texto: 'Oi, Fernanda! Te ligo às 16h.' }; });
    const ok = await pagina.evaluate(() => {
      const b = (window as any).todos('urbi-botao').find((x: Element) => x.textContent?.trim() === 'Responder');
      b?.click();
      return !!b;
    });
    assert.ok(ok, 'botão Responder');
    await pagina.waitForFunction(() => (window as any).chamadas.some((c: any) => c.metodo === 'POST'), null, { timeout: 3000 });
    const post = await pagina.evaluate(() => (window as any).chamadas.find((c: any) => c.metodo === 'POST'));
    assert.equal(post.rota, '/para-voce/12/decidir');
    assert.deepEqual(JSON.parse(post.corpo), { decisao: 'enviar', texto: 'Oi, Fernanda! Te ligo às 16h.' });
    assert.equal(post.conta, '100', 'manda a conta ativa em X-Conta (chamarApi)');
    const form = await pagina.evaluate(() => (window as any).formularios[0]);
    assert.equal(form.campos[0].valor, 'Oi, Fernanda! Posso te ligar às 15h?');
  } finally {
    await navegador.close();
  }
});

test('Fizeram hoje: sem Desfazer em respondeu e negociou, enviou sem botão (Revogar link ainda indisponível), Desfazer pede confirmação', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const { navegador, pagina } = await montar(pw);
  try {
    const linhas: { titulo: string; botoes: string[] }[] = await pagina.evaluate(() => {
      const w = window as any;
      const listas = w.itensDasListas();
      const feitas = listas.find((l: any[]) => l.some((x: any) => x.item.desfazer));
      return feitas.map((x: any) => ({ titulo: x.item.titulo, botoes: [...x.c.querySelectorAll('urbi-botao')].map((b: Element) => b.textContent!.trim()) }));
    });
    const de = (t: string) => linhas.find((l) => l.titulo === t)?.botoes ?? null;
    assert.deepEqual(de('Cliente novo: Fernanda Souza'), ['Desfazer']);
    assert.deepEqual(de('Paula: horário de visita'), [], 'respondeu: sem Desfazer');
    assert.deepEqual(de('Seleção para Ana'), [], 'enviou: a rota recusa revogar_link, sem botão que sempre falha');
    // Só as 4 primeiras antes de "Ver os 18": o negociou vem na quarta.
    assert.deepEqual(de('Contraproposta a Carlos'), [], 'negociou: sem Desfazer');
    assert.equal(linhas.length, 4);
    const texto = await textoDaTela(pagina);
    assert.match(texto, /Ver os 18/);
    assert.match(texto, /Revogar link: ainda não disponível/);
    // Desfazer: confirmação antes; recusada, nada vai à rota.
    await pagina.evaluate(() => {
      const b = [...document.querySelectorAll('.item-desenhado urbi-botao')].find((x) => x.textContent?.trim() === 'Desfazer') as HTMLElement;
      b.click();
    });
    await pagina.waitForFunction(() => (window as any).confirmacoes.length > 0, null, { timeout: 3000 });
    await pagina.waitForTimeout(50);
    assert.equal(await pagina.evaluate(() => (window as any).chamadas.filter((c: any) => c.metodo === 'POST').length), 0);
    // Confirmada, vai à rota de desfazer.
    await pagina.evaluate(() => {
      (window as any).confirmarResposta = true;
      const b = [...document.querySelectorAll('.item-desenhado urbi-botao')].find((x) => x.textContent?.trim() === 'Desfazer') as HTMLElement;
      b.click();
    });
    await pagina.waitForFunction(() => (window as any).chamadas.some((c: any) => c.metodo === 'POST'), null, { timeout: 3000 });
    const post = await pagina.evaluate(() => (window as any).chamadas.find((c: any) => c.metodo === 'POST'));
    assert.equal(post.rota, '/para-voce/21/desfazer');
    const conf = await pagina.evaluate(() => (window as any).confirmacoes[1]);
    assert.equal(conf.rotuloConfirmar, 'Desfazer');
  } finally {
    await navegador.close();
  }
});

test('Notificação de uma ação fora da lista: lida por GET /para-voce/:id e mostrada como está, nunca outra decisão; 404 diz que não está mais aqui', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  for (const [largura, url] of [[1440, '/para-voce?item=99'], [390, '/para-voce?item=99']] as const) {
    const { navegador, pagina } = await montar(pw, { largura, url });
    try {
      await pagina.waitForFunction(() => (window as any).chamadas.some((c: any) => c.rota === '/para-voce/99'), null, { timeout: 3000 });
      await pagina.waitForTimeout(100);
      const texto = await textoDaTela(pagina);
      assert.match(texto, /Já não espera você/, `${largura}`);
      assert.match(texto, /Cliente novo: Bruno Lima/, `${largura}`);
      if (largura === 1440) assert.doesNotMatch(texto, /Negociador sugere/, 'não abre a primeira decisão no lugar');
      else assert.match(texto, /Aberta pela notificação/);
    } finally {
      await navegador.close();
    }
  }
  const { navegador, pagina } = await montar(pw, { url: '/para-voce?item=98' });
  try {
    await pagina.waitForFunction(() => (window as any).chamadas.some((c: any) => c.rota === '/para-voce/98'), null, { timeout: 3000 });
    await pagina.waitForTimeout(100);
    const texto = await textoDaTela(pagina);
    assert.match(texto, /Esta entrada não está mais aqui/);
    assert.doesNotMatch(texto, /Negociador sugere/);
  } finally {
    await navegador.close();
  }
});

test('Para você no celular a 390 px: cartões completos com "Parou porque", nada passa da borda, sem o mandato', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  for (const largura of [390, 320]) {
    const { navegador, pagina } = await montar(pw, { largura });
    try {
      const texto = await textoDaTela(pagina);
      assert.equal((texto.match(/Parou porque:/g) ?? []).length, 2, `${largura}: as duas decisões em cartão`);
      assert.match(texto, /Negociador/);
      assert.match(texto, /Mensageiro/);
      assert.match(texto, /Responder/);
      assert.equal(await pagina.evaluate(() => (window as any).todos('urbi-3-colunas').length), 0, `${largura}: uma coluna`);
      const larguraDoc = await pagina.evaluate(() => document.documentElement.scrollWidth);
      assert.ok(larguraDoc <= largura, `${largura}: rolagem lateral (${larguraDoc})`);
      semMandato(texto, `celular ${largura}`);
    } finally {
      await navegador.close();
    }
  }
});

test('Início: o aviso diz as duas contagens e o botão Ver abre Para você', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const { navegador, pagina } = await montar(pw, { tela: 'inicio', url: '/' });
  try {
    await pagina.waitForTimeout(150);
    const banner = await pagina.evaluate(() => {
      const b = (window as any).todos('urbi-banner').find((x: Element) => /decis/.test(x.textContent ?? ''));
      const ver = b?.querySelector('urbi-botao');
      return b ? { texto: b.textContent!.replace(/\s+/g, ' ').trim(), href: ver?.getAttribute('href') ?? null, rotulo: ver?.textContent?.trim() } : null;
    });
    assert.ok(banner, 'aviso no Início');
    assert.match(banner!.texto, /2 decisões esperam você\. Os agentes resolveram outras 5 hoje\./);
    assert.equal(banner!.rotulo, 'Ver');
    assert.equal(banner!.href, '/portal_corretor/para-voce');
  } finally {
    await navegador.close();
  }
});
