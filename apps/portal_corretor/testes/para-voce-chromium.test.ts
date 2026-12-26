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
/** O relógio dos testes: meio-dia no fuso da conta, para "hoje" não depender da hora em que se roda. */
const FUSO = 'America/Sao_Paulo';
const MEIO_DIA = '2026-03-10T15:00:00Z';
const SEM_ORDEM = /O Início não respondeu: lá a ordem pode ser outra\./;
/** Valores do mandato que um campo a mais traria: nenhum deles pode aparecer na tela. */
const RECUO_C = 91_234_500;
const ALVO_C = 97_654_300;

const ENTRADA = `
import { html, nothing, render } from 'lit';
import { acoesDoCabecalho, aoMudarFrase, fraseDoCabecalho, voltarDoCabecalho } from './frontend/cabecalho';
import { cabecalhoParaVoce, renderParaVoce, aoAbrirParaVoce } from './frontend/telas/para-voce';
import { cabecalhoHoje, renderHoje, aoAbrirHoje } from './frontend/telas/inicio';
const desenharCabecalho = (c) => {
  let area = document.getElementById('cabecalho');
  if (!area) {
    area = document.createElement('div');
    area.id = 'cabecalho';
    document.getElementById('raiz').before(area);
  }
  render(html\`<h1>\${c.titulo}</h1><p>\${fraseDoCabecalho(c)}</p>\${voltarDoCabecalho(c)}\${acoesDoCabecalho(c, { comum: true, conta: nothing })}\`, area);
};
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
  navegarSub: (s) => { history.pushState(null, '', '/portal_corretor' + s); dispatchEvent(new PopStateEvent('popstate')); },
  usuario: () => ({ id: 1, nome: 'Marina' }),
  escutarRota: () => () => {},
  contexto: () => ({ conta: { resolucao: 'escopado', contas: [{ id: 100, nome: 'A' }, { id: 200, nome: 'B' }] } }),
  notificar: () => {},
  alertar: async () => {},
  confirmar: async (o) => { window.confirmacoes.push(o); return window.confirmarResposta ?? false; },
  formulario: async (o) => { window.formularios.push(o); return window.respostaFormulario; },
  api: async (rota, op) => {
    const caminho = rota.split('?')[0];
    window.chamadas.push({ rota, metodo: op?.method ?? 'GET', corpo: op?.body ?? null, conta: op?.headers?.['X-Conta'] ?? null });
    if (window.falhar === caminho) { const e = new Error('fora'); e.status = 500; throw e; }
    if (window.segurar === caminho) await new Promise((r) => { window.soltar = r; });
    if (caminho === '/para-voce') return window.vazio ? null : window.dados ?? DADOS;
    if (window.avulsas?.[caminho]) return window.avulsas[caminho];
    // A notificação de uma ação que já não espera: a rota da ação avulsa (GET /para-voce/:id).
    if (caminho === '/para-voce/99') return { id: 99, agente: 'app', verbo: 'cadastrar', estado: 'executada', titulo: 'Cliente novo: Bruno Lima', resumo: null, feito_em: hojeIso(5), refs: {}, desfazer: { tipo: 'desfazer', ate: new Date(agora + 3600000).toISOString() } };
    if (caminho === '/para-voce/98') { const e = new Error('Não encontrado'); e.status = 404; throw e; }
    if (caminho === '/inicio') {
      return { fila: window.fila ?? [], passagens: [], agenda_hoje: [], primeiros_passos: [], sem_creci: false, semana: null, demo_disponivel: false,
        resultados: null };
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
window.DADOS = DADOS;
// Como o app: navegar recria a tela (a chave do keyed muda) e avisa a entrada.
addEventListener('popstate', () => { render(nothing, raiz); window.abrir(); });
window.texto = (no) => {
  const partes = [];
  const andar = (n) => {
    if (n.nodeType === 3) partes.push(n.textContent);
    if (n.nodeType === 1) for (const a of ['titulo', 'subtitulo', 'mensagem', 'submensagem', 'rotulo', 'label']) if (n.getAttribute(a)) partes.push(n.getAttribute(a));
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

async function montar(pw: any, opcoes: { largura?: number; url?: string; tela?: 'para-voce' | 'inicio'; agora?: string; antes?: (p: any) => Promise<unknown> } = {}) {
  const pacote = await build({ stdin: { contents: ENTRADA, resolveDir: process.cwd(), loader: 'ts' }, bundle: true, write: false, format: 'iife', target: 'es2022', tsconfig: 'tsconfig.json', logLevel: 'silent' });
  const html = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><style>body{margin:0}</style></head><body><div id="raiz"></div><script>${pacote.outputFiles[0].text}</script></body></html>`;
  const navegador = await pw.chromium.launch();
  const pagina = await navegador.newPage({ viewport: { width: opcoes.largura ?? 1440, height: 900 }, timezoneId: FUSO });
  // Só o `Date` fica parado; os temporizadores seguem correndo.
  await pagina.clock.setFixedTime(new Date(opcoes.agora ?? MEIO_DIA));
  await pagina.route(`${ORIGEM}/**`, (r: any) => r.fulfill({ contentType: 'text/html', body: html }));
  await pagina.goto(`${ORIGEM}/portal_corretor${opcoes.url ?? '/para-voce'}`);
  await opcoes.antes?.(pagina);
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

test('Para você no computador: os cartões do roteiro, o cabeçalho e a decisão aberta à direita com a trilha', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const { navegador, pagina } = await montar(pw);
  try {
    const texto = await textoDaTela(pagina);
    const cab: string = await pagina.evaluate(() => (window as any).texto(document.getElementById('cabecalho')));
    assert.equal(await pagina.evaluate(() => document.querySelector('#cabecalho > h1')!.textContent), 'Para você');
    assert.match(cab, /2 esperam sua decisão\. Os agentes resolveram 18 sozinhos hoje\./);
    assert.match(cab, /Início/);
    assert.doesNotMatch(texto, /Para você/, 'o título fica só no cabeçalho');
    for (const botao of ['Buscar', 'Abrir o Assistente', 'Criar']) assert.ok(await pagina.evaluate((r: string) => [...document.querySelectorAll('#cabecalho urbi-botao')].some((x) => x.getAttribute('ariaLabel') === r || x.textContent?.includes(r)), botao), botao);
    const cartoes = await pagina.evaluate(() => (window as any).todos('urbi-card').map((c: Element) => [c.closest('[slot=esquerda], [slot=direita]')?.getAttribute('slot'), c.getAttribute('titulo')]));
    assert.deepEqual(cartoes, [['esquerda', 'Esperam sua decisão · 2'], ['esquerda', 'Os agentes fizeram hoje · 18'], ['direita', null], ['direita', 'Como chegou até você']]);
    assert.equal(await pagina.evaluate(() => (window as any).todos('#raiz [style]').length), 0, 'nenhum style=');
    // A decisão aberta é a primeira (a mais urgente): o Negociador sugere, com o valor da contraproposta.
    assert.match(texto, /Negociador sugere/);
    assert.match(texto, /decidir preço/);
    assert.match(texto, /Sugere R\$\s?955\.000,00/);
    assert.match(texto, /Parou porque: preço só sai com o seu clique/);
    assert.match(texto, /Abrir a negociação/);
    assert.match(texto, /Eu assumo a conversa/);
    assert.match(texto, /Ligar \(abre o cliente\)/);
    assert.match(texto, /Descartar/);
    assert.match(texto, /Como chegou até você/);
    assert.match(texto, /Cliente novo: Fernanda Souza/);
    // Passo sem hora aparece sem hora (nenhum dos passos deste cartão traz `em`).
    assert.doesNotMatch(texto, /Porteiro · \d\d:\d\d/);
    const colunas = await pagina.evaluate(() => [...(window as any).todos('pc-moldura')[0].children].map((f: Element) => f.getAttribute('slot')));
    assert.deepEqual(colunas.filter(Boolean), ['esquerda', 'direita']);
    semMandato(texto, 'computador');
  } finally {
    await navegador.close();
  }
});

test('Para você e o Início mostram as decisões na mesma ordem, mesmo quando um item da fila sobe a urgência', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  // Duas decisões "hoje"; a segunda absorve o "quente sem resposta" do mesmo cliente e passa a "agora".
  const preparar = (p: any) => p.evaluate(() => {
    const w = window as any;
    const [a, b] = w.DADOS.decisoes.itens;
    w.dados = { ...w.DADOS, decisoes: { total: 2, itens: [{ ...a, urgencia: 'hoje' }, b] } };
    w.fila = [{ tipo: 'quente_sem_resposta', contato_id: 6, contato_nome: 'Fernanda Souza', texto: 'sem resposta', quando: null }];
  });
  const ordens: string[][] = [];
  for (const [tela, url] of [['para-voce', '/para-voce'], ['inicio', '/']] as const) {
    const { navegador, pagina } = await montar(pw, { tela, url, antes: preparar });
    try {
      ordens.push(await pagina.evaluate((t: string) => {
        const w = window as any;
        const card = w.todos('urbi-card').find((c: Element) => c.getAttribute('titulo') === (t === 'inicio' ? 'Para você' : 'Esperam sua decisão · 2'));
        return t === 'inicio'
          ? card.querySelector('urbi-lista').itens.map((l: any) => l.decisao.titulo)
          : [...card.querySelectorAll('urbi-inbox-item')].map((i: Element) => i.getAttribute('titulo'));
      }, tela));
    } finally {
      await navegador.close();
    }
  }
  assert.deepEqual(ordens[0], ['Responder a Fernanda Souza', 'Falar de preço com Juliana Prado']);
  assert.deepEqual(ordens[0], ordens[1]);
});

test('Trilha e feito usam a hora guardada, no fuso da conta; Desfazer diz até quando', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const { navegador, pagina } = await montar(pw, {
    url: '/para-voce?item=11',
    antes: (p: any) => p.evaluate(() => {
      const w = window as any;
      const [a, b] = w.DADOS.decisoes.itens;
      const em = new Date(Date.now() - 1000).toISOString();
      w.dados = { ...w.DADOS, decisoes: { total: 2, itens: [{ ...a, trilha: [{ ...a.trilha[0], em }, a.trilha[1]] }, b] } };
    }),
  });
  try {
    const texto = await textoDaTela(pagina);
    assert.match(texto, /Cliente · \d\d:\d\d/);
    assert.doesNotMatch(texto, /Porteiro · \d\d:\d\d/);
    await pagina.evaluate(() => { history.replaceState(null, '', '/portal_corretor/para-voce?item=25'); dispatchEvent(new PopStateEvent('popstate')); });
    await pagina.waitForTimeout(100);
    const feito = await textoDaTela(pagina);
    assert.match(feito, /Rotina fez sozinha/);
    assert.match(feito, /dá para desfazer até (hoje|amanhã), \d\d:\d\d/);
    assert.match(feito, /Desfazer cancela o lembrete\./);
  } finally {
    await navegador.close();
  }
});

test('Falha ao ler não vira "nada espera você"; falhando só o /inicio, as decisões aparecem', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  for (const [rota, esperado] of [['/para-voce', false], ['/inicio', true]] as const) {
    const { navegador, pagina } = await montar(pw, { antes: (p: any) => p.evaluate((r: string) => { (window as any).falhar = r; }, rota) });
    try {
      const texto = await textoDaTela(pagina);
      assert.doesNotMatch(texto, /Nada espera você/, rota);
      assert.equal(/Falar de preço com Juliana Prado/.test(texto), esperado, rota);
      if (esperado) assert.match(texto, SEM_ORDEM);
      if (!esperado) assert.ok(await pagina.evaluate(() => (window as any).todos('urbi-banner[variante=erro]').length === 1));
    } finally {
      await navegador.close();
    }
  }
});

test('Decidir grava uma vez só no clique duplo, e a resposta que chega depois não tira quem já abriu outro item', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const { navegador, pagina } = await montar(pw, { url: '/para-voce?item=11' });
  try {
    await pagina.evaluate(() => {
      const w = window as any;
      w.segurar = '/para-voce/11/decidir';
      const b = w.todos('urbi-botao').find((x: Element) => x.textContent?.trim() === 'Eu assumo a conversa') as HTMLElement;
      b.click();
      b.click();
    });
    await pagina.waitForFunction(() => (window as any).soltar, null, { timeout: 3000 });
    // O corretor escolhe a outra decisão enquanto a resposta não chega.
    await pagina.evaluate(() => (window as any).todos('urbi-inbox-item')[1].click());
    await pagina.evaluate(() => (window as any).soltar());
    await pagina.waitForTimeout(150);
    assert.equal(await pagina.evaluate(() => (window as any).chamadas.filter((c: any) => c.metodo === 'POST').length), 1);
    assert.equal(await pagina.evaluate(() => location.pathname + location.search), '/portal_corretor/para-voce?item=12', 'não foi levado à conversa');
    assert.match(await textoDaTela(pagina), /Mensageiro sugere/);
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

test('Fizeram hoje: três linhas e "Ver os N"; Desfazer só em cadastrar e lembrar, no item aberto e com confirmação', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const { navegador, pagina } = await montar(pw);
  try {
    const cartao = () => pagina.evaluate(() => [...(window as any).todos('urbi-card').find((c: Element) => c.getAttribute('titulo')?.startsWith('Os agentes')).querySelectorAll('urbi-inbox-item')].map((i: Element) => [i.getAttribute('titulo'), i.getAttribute('subtitulo'), i.querySelector('[slot=fim]')!.textContent!.trim()]));
    const tres = await cartao();
    assert.equal(tres.length, 3);
    assert.match(tres[0][1], /^Rotina · cadastrou · \d\d:\d\d$/);
    assert.match(await textoDaTela(pagina), /Ver os 18/);
    await pagina.evaluate(() => (window as any).todos('urbi-botao').find((x: Element) => x.textContent?.trim() === 'Ver os 18').click());
    const todas = await cartao();
    assert.equal(todas.length, 6);
    assert.deepEqual(todas.map((l: string[]) => l[2]), ['dá para desfazer', '', '', '', 'dá para desfazer', '']);
    const abrir = async (titulo: string) => {
      await pagina.evaluate((x: string) => (window as any).todos('urbi-inbox-item').find((i: Element) => i.getAttribute('titulo') === x).click(), titulo);
      return pagina.evaluate(() => {
        const direita = (window as any).todos('[slot=direita]')[0];
        return { texto: (window as any).texto(direita), botoes: [...direita.querySelectorAll('urbi-botao')].map((b: Element) => b.textContent!.trim()) };
      });
    };
    for (const semBotao of ['Paula: horário de visita', 'Seleção para Ana', 'Contraproposta a Carlos', 'Registro: Ana']) assert.deepEqual((await abrir(semBotao)).botoes, [], semBotao);
    assert.match((await abrir('Seleção para Ana')).texto, /Revogar link: ainda não disponível/);
    assert.match((await abrir('Paula: horário de visita')).texto, /Mensageiro fez sozinho/);
    assert.match((await abrir('Registro: Ana')).texto, /feita às 08:00/);
    assert.deepEqual((await abrir('Cliente novo: Fernanda Souza')).botoes, ['Desfazer']);
    // Desfazer: confirmação antes; recusada, nada vai à rota; confirmada, um POST só, mesmo com clique duplo.
    const desfazer = () => pagina.evaluate(() => {
      const b = (window as any).todos('urbi-botao').find((x: Element) => x.textContent?.trim() === 'Desfazer') as HTMLElement;
      b.click();
      b.click();
    });
    await desfazer();
    await pagina.waitForTimeout(100);
    assert.equal(await pagina.evaluate(() => (window as any).confirmacoes.length), 1);
    assert.equal(await pagina.evaluate(() => (window as any).chamadas.filter((c: any) => c.metodo === 'POST').length), 0);
    await pagina.evaluate(() => { (window as any).confirmarResposta = true; });
    await desfazer();
    await pagina.waitForTimeout(150);
    const posts = await pagina.evaluate(() => (window as any).chamadas.filter((c: any) => c.metodo === 'POST'));
    assert.deepEqual(posts.map((p: any) => p.rota), ['/para-voce/21/desfazer']);
    assert.equal(await pagina.evaluate(() => (window as any).confirmacoes[1].rotuloConfirmar), 'Desfazer');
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
      assert.doesNotMatch(texto, /Negociador sugere/, 'não abre a primeira decisão no lugar');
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

test('Para você no celular: as listas; tocar abre a decisão como página e o Voltar devolve a lista na mesma rolagem', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  for (const largura of [390, 320]) {
    const { navegador, pagina } = await montar(pw, { largura });
    try {
      const lista = await textoDaTela(pagina);
      assert.doesNotMatch(lista, /Parou porque/, `${largura}: a lista, sem os cartões abertos`);
      semMandato(lista, `lista no celular ${largura}`);
      assert.equal(await pagina.evaluate(() => (window as any).todos('urbi-3-colunas').length), 0, `${largura}: uma coluna`);
      assert.ok((await pagina.evaluate(() => document.documentElement.scrollWidth)) <= largura, `${largura}: rolagem lateral`);
      // A lista rola: a altura em que a linha estava tem de voltar.
      await pagina.evaluate(() => {
        const s = document.createElement('style');
        s.textContent = '#raiz{height:200px;overflow:auto}urbi-hospedeiro,urbi-card,urbi-stack,urbi-lista{display:block}.item-desenhado{min-height:90px;display:block}';
        document.head.append(s);
        document.getElementById('raiz')!.scrollTop = 150;
      });
      const topo = () => pagina.evaluate(() => (window as any).todos('[data-item="12"]')[0].getBoundingClientRect().top);
      const antes = await topo();
      await pagina.evaluate(() => {
        const w = window as any;
        const no = w.todos('[data-item="12"]')[0];
        no.dispatchEvent(new CustomEvent('urbi:lista-click', { bubbles: true, composed: true, detail: { item: { id: 12 } } }));
      });
      await pagina.waitForTimeout(150);
      assert.equal(await pagina.evaluate(() => location.search), '?item=12');
      assert.equal(await pagina.evaluate(() => document.querySelector('#cabecalho > h1')!.textContent), 'Responder a Fernanda Souza');
      const item = await textoDaTela(pagina);
      assert.match(item, /Parou porque: pedido de desconto é sempre seu/);
      assert.doesNotMatch(item, /Esperam sua decisão/);
      semMandato(item, `celular ${largura}`);
      // Voltar "Para você": as listas, com a linha onde estava.
      await pagina.evaluate(() => (window as any).urbiVerso.navegarSub('/para-voce'));
      await pagina.waitForTimeout(100);
      await pagina.evaluate(() => (window as any).desenharListas());
      await pagina.waitForTimeout(100);
      assert.ok(Math.abs((await topo()) - antes) <= 2, `${largura}: ${await topo()} != ${antes}`);
    } finally {
      await navegador.close();
    }
  }
});

test('Início: as decisões entram na lista "Para você" e o cartão dos agentes leva a Para você', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const { navegador, pagina } = await montar(pw, { tela: 'inicio', url: '/' });
  try {
    await pagina.waitForTimeout(150);
    const r = await pagina.evaluate(() => {
      const w = window as any;
      const card = (t: string) => w.todos('urbi-card').find((c: Element) => c.getAttribute('titulo') === t);
      const ver = card('Seus agentes hoje')?.querySelector('urbi-botao');
      return { lista: card('Para você')?.querySelector('urbi-lista')?.itens?.length ?? 0, href: ver?.getAttribute('href'), rotulo: ver?.textContent?.trim() };
    });
    assert.equal(r.lista, 2, 'as duas decisões, na mesma lista');
    assert.equal(r.rotulo, 'Ver e desfazer');
    assert.equal(r.href, '/portal_corretor/para-voce');
  } finally {
    await navegador.close();
  }
});

const botao = (pagina: any, rotulo: string) => pagina.evaluate((r: string) => (window as any).todos('urbi-botao').find((x: Element) => x.textContent?.trim() === r).click(), rotulo);
const titulosEsperando = (pagina: any): Promise<string[]> => pagina.evaluate(() => [...(window as any).todos('urbi-card').find((c: Element) => c.getAttribute('titulo')?.startsWith('Esperam')).querySelectorAll('urbi-inbox-item')].map((i: Element) => i.getAttribute('titulo')));
const tocar = (pagina: any, id: number) => pagina.evaluate((i: number) => (window as any).todos(`[data-item="${i}"]`)[0].dispatchEvent(new CustomEvent('urbi:lista-click', { bubbles: true, composed: true, detail: { item: { id: i } } })), id);
/** Duas decisões "hoje"; a fila do Início, se lida, sobe a segunda para a frente. */
const comFila = (p: any) => p.evaluate(() => {
  const w = window as any;
  const [a, b] = w.DADOS.decisoes.itens;
  w.dados = { ...w.DADOS, decisoes: { total: 2, itens: [{ ...a, urgencia: 'hoje' }, b] } };
  w.fila = [{ tipo: 'quente_sem_resposta', contato_id: 6, contato_nome: 'Fernanda Souza', texto: 'sem resposta', quando: null }];
});
const ORDEM_DA_ROTA = ['Falar de preço com Juliana Prado', 'Responder a Fernanda Souza'];

test('Início que não responde: a lista aparece na ordem da rota, com a frase, e a resposta tardia não reordena', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const { navegador, pagina } = await montar(pw, { antes: async (p: any) => { await comFila(p); await p.evaluate(() => { (window as any).segurar = '/inicio'; }); } });
  try {
    await pagina.waitForFunction(() => (window as any).todos('urbi-inbox-item').length > 0, null, { timeout: 4000 });
    assert.deepEqual(await titulosEsperando(pagina), ORDEM_DA_ROTA);
    assert.match(await textoDaTela(pagina), SEM_ORDEM);
    assert.equal(await pagina.evaluate(() => (window as any).todos('urbi-botao[desabilitado], urbi-botao[carregando]').length), 0);
    await pagina.evaluate(() => (window as any).soltar());
    await pagina.waitForTimeout(150);
    assert.deepEqual(await titulosEsperando(pagina), ORDEM_DA_ROTA);
    assert.match(await textoDaTela(pagina), SEM_ORDEM);
  } finally {
    await navegador.close();
  }
});

test('Releitura sem o Início segue na ordem lida antes, sem a frase, e destrava os botões', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const { navegador, pagina } = await montar(pw, { antes: comFila });
  try {
    const ordem = await titulosEsperando(pagina);
    assert.deepEqual(ordem, [...ORDEM_DA_ROTA].reverse());
    await pagina.evaluate(() => { (window as any).segurar = '/inicio'; (window as any).confirmarResposta = true; });
    await pagina.evaluate(() => (window as any).todos('urbi-dropdown-item').find((i: Element) => i.textContent?.trim() === 'Descartar').dispatchEvent(new CustomEvent('urbi:dropdown-select')));
    await pagina.waitForFunction(() => (window as any).soltar, null, { timeout: 3000 });
    // Enquanto relê, os botões seguem travados; passado o limite do Início, destravam.
    const travados = () => pagina.evaluate(() => (window as any).todos('urbi-botao[desabilitado], urbi-botao[carregando]').length);
    assert.ok((await travados()) > 0);
    await pagina.waitForTimeout(1900);
    assert.deepEqual(await titulosEsperando(pagina), ordem);
    assert.doesNotMatch(await textoDaTela(pagina), SEM_ORDEM);
    assert.equal(await travados(), 0);
  } finally {
    await navegador.close();
  }
});

test('No celular, Voltar durante "Eu assumo a conversa" deixa a pessoa na lista, relida', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const { navegador, pagina } = await montar(pw, { largura: 390, url: '/para-voce?item=11' });
  try {
    await pagina.evaluate(() => { (window as any).segurar = '/para-voce/11/decidir'; });
    await botao(pagina, 'Eu assumo a conversa');
    await pagina.waitForFunction(() => (window as any).soltar, null, { timeout: 3000 });
    await pagina.evaluate(() => (window as any).urbiVerso.navegarSub('/para-voce'));
    await pagina.waitForTimeout(100);
    const leituras = () => pagina.evaluate(() => (window as any).chamadas.filter((c: any) => c.rota === '/para-voce').length);
    const antes = await leituras();
    await pagina.evaluate(() => (window as any).soltar());
    await pagina.waitForTimeout(150);
    assert.equal(await pagina.evaluate(() => location.pathname + location.search), '/portal_corretor/para-voce');
    assert.equal(await leituras(), antes + 1);
  } finally {
    await navegador.close();
  }
});

test('Item decidido no celular não segura "Ver os N" aberto na entrada seguinte', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const { navegador, pagina } = await montar(pw, { largura: 390 });
  try {
    const feitas = () => pagina.evaluate(() => (window as any).todos('urbi-lista')[1].itens.length);
    await botao(pagina, 'Ver os 18');
    assert.equal(await feitas(), 6);
    await tocar(pagina, 12);
    await pagina.waitForTimeout(100);
    await pagina.evaluate(() => {
      const w = window as any;
      w.confirmarResposta = true;
      w.dados = { ...w.DADOS, decisoes: { total: 1, itens: [w.DADOS.decisoes.itens[0]] } };
      w.todos('urbi-dropdown-item').find((i: Element) => i.textContent?.trim() === 'Descartar').dispatchEvent(new CustomEvent('urbi:dropdown-select'));
    });
    await pagina.waitForTimeout(150);
    assert.equal(await pagina.evaluate(() => location.search), '', 'cai na lista');
    await pagina.evaluate(() => (window as any).urbiVerso.navegarSub('/para-voce'));
    await pagina.waitForTimeout(150);
    assert.equal(await feitas(), 3);
  } finally {
    await navegador.close();
  }
});

test('No celular, a página do Negociador e a do Mensageiro: sem mandato e sem rolagem lateral', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  for (const largura of [390, 320]) {
    for (const id of [11, 12]) {
      const { navegador, pagina } = await montar(pw, { largura, url: `/para-voce?item=${id}` });
      try {
        const texto = await textoDaTela(pagina);
        if (id === 11) {
          assert.match(texto, /Abrir a negociação/, `${largura}`);
          semMandato(texto, `item 11 no celular ${largura}`);
          semMandato(await pagina.evaluate(() => (window as any).texto(document.getElementById('cabecalho'))), `cabeçalho ${largura}`);
        } else assert.match(texto, /Mensageiro sugere/, `${largura}`);
        assert.ok((await pagina.evaluate(() => document.documentElement.scrollWidth)) <= largura, `${largura}, item ${id}: rolagem lateral`);
      } finally {
        await navegador.close();
      }
    }
  }
});

test('O feito aberto diz o verbo, também no lido à parte', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  for (const [url, esperado] of [['/para-voce?item=22', /respondeu · hoje, 11:10/], ['/para-voce?item=99', /cadastrou · hoje, 11:55/]] as const) {
    const { navegador, pagina } = await montar(pw, { url });
    try {
      await pagina.waitForTimeout(100);
      assert.match(await pagina.evaluate(() => (window as any).texto((window as any).todos('[slot=direita]')[0])), esperado, url);
    } finally {
      await navegador.close();
    }
  }
});

test('Na virada do dia, o feito de 30 minutos antes é de ontem', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const { navegador, pagina } = await montar(pw, { agora: '2026-03-11T03:10:00Z' });
  try {
    const linha = await pagina.evaluate(() => (window as any).todos('urbi-inbox-item[data-item="21"]')[0].getAttribute('subtitulo'));
    assert.equal(linha, 'Rotina · cadastrou · ontem, 23:40');
  } finally {
    await navegador.close();
  }
});

test('Lido à parte, o que não foi feito ou você assumiu não diz "feita às"', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  for (const [estado, feito_em, texto] of [['a_classificar', null, 'feita às '], ['falhou', null, 'feita às '], ['executada', '2026-03-10T11:00:00Z', 'feita às 08:00']] as const) {
    const { navegador, pagina } = await montar(pw, {
      url: '/para-voce?item=97',
      antes: (p: any) => p.evaluate((f: object) => {
        (window as any).avulsas = { '/para-voce/97': { id: 97, agente: 'app', verbo: 'responder', titulo: 'Entrada de Rui', resumo: null, refs: {}, ...f } };
      }, { estado, feito_em, desfazer: { tipo: null, ate: null, texto } }),
    });
    try {
      await pagina.waitForTimeout(100);
      const tela = await textoDaTela(pagina);
      assert.match(tela, /Entrada de Rui/, estado);
      assert.doesNotMatch(tela, /feita às/, estado);
      if (feito_em) assert.match(tela, /hoje, 08:00/);
    } finally {
      await navegador.close();
    }
  }
});

test('GET /para-voce sem dados é erro com "Tentar de novo", também na volta de um item', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  for (const volta of [false, true]) {
    const { navegador, pagina } = await montar(pw, volta ? { largura: 390 } : { antes: (p: any) => p.evaluate(() => { (window as any).vazio = true; }) });
    try {
      if (volta) {
        await pagina.evaluate(() => {
          const w = window as any;
          w.todos('[data-item="12"]')[0].dispatchEvent(new CustomEvent('urbi:lista-click', { bubbles: true, composed: true, detail: { item: { id: 12 } } }));
        });
        await pagina.waitForTimeout(100);
        await pagina.evaluate(() => { (window as any).vazio = true; (window as any).urbiVerso.navegarSub('/para-voce'); });
        await pagina.waitForTimeout(150);
      }
      assert.equal(await pagina.evaluate(() => (window as any).todos('urbi-banner[variante=erro]').length), 1, `volta: ${volta}`);
      assert.match(await textoDaTela(pagina), /Tentar de novo/, `volta: ${volta}`);
    } finally {
      await navegador.close();
    }
  }
});

test('A frase do cabeçalho não conta a ação desfeita', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const { navegador, pagina } = await montar(pw, {
    antes: (p: any) => p.evaluate(() => {
      const w = window as any;
      const [a, ...resto] = w.DADOS.fizeram_hoje;
      w.dados = { ...w.DADOS, fizeram_hoje: [{ ...a, estado: 'desfeita' }, ...resto] };
    }),
  });
  try {
    assert.match(await pagina.evaluate(() => (window as any).texto(document.getElementById('cabecalho'))), /Os agentes resolveram 17 sozinhos hoje\./);
  } finally {
    await navegador.close();
  }
});

test('Lido à parte, o item em andamento ou que falhou tem a frase do estado dele, não "Já não espera você" (#505)', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const casos = [['a_classificar', 'Ainda está sendo lida'], ['a_planejar', 'Ainda está sendo preparada'], ['falhou', 'Não foi concluída'], ['recusada', 'Já não espera você'], ['executada', 'Já não espera você']];
  for (const largura of [1440, 390]) {
    for (const [estado, frase] of casos) {
      const { navegador, pagina } = await montar(pw, {
        largura,
        url: '/para-voce?item=97',
        antes: (p: any) => p.evaluate((e: string) => {
          (window as any).avulsas = { '/para-voce/97': { id: 97, agente: 'app', verbo: 'responder', estado: e, titulo: 'Entrada de Rui', resumo: null, feito_em: null, refs: {}, desfazer: { tipo: null, ate: null, texto: 'feita às ' } } };
        }, estado),
      });
      try {
        await pagina.waitForTimeout(100);
        const tela = await textoDaTela(pagina);
        assert.ok(tela.includes(frase), `${largura}, ${estado}: ${tela}`);
        if (frase !== 'Já não espera você') assert.doesNotMatch(tela, /Já não espera você/, estado);
      } finally {
        await navegador.close();
      }
    }
  }
});

test('Acima de 100 feitas no dia, a frase do cabeçalho usa a contagem do servidor, com a desfeita que não veio na lista (#505)', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const { navegador, pagina } = await montar(pw, {
    antes: (p: any) => p.evaluate(() => {
      const w = window as any;
      const [a, ...resto] = w.DADOS.fizeram_hoje;
      // 130 feitas, 7 desfeitas: uma entre as que vieram, seis além do teto.
      w.dados = { ...w.DADOS, fizeram_hoje: [{ ...a, estado: 'desfeita' }, ...resto], fizeram_hoje_total: 130, resolvidas_hoje: 123 };
    }),
  });
  try {
    assert.match(await pagina.evaluate(() => (window as any).texto(document.getElementById('cabecalho'))), /Os agentes resolveram 123 sozinhos hoje\./);
  } finally {
    await navegador.close();
  }
});

test('No celular, depois de decidir o item aberto pela lista, um Voltar já sai de Para você; pelo link, nada é pulado (#505)', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  for (const pelaLista of [true, false]) {
    const { navegador, pagina } = await montar(pw, { largura: 390, url: '/clientes' });
    try {
      const navegar = async (s: string) => (await pagina.evaluate((x: string) => (window as any).urbiVerso.navegarSub(x), s), await pagina.waitForTimeout(150));
      const onde = () => pagina.evaluate(() => location.pathname.replace('/portal_corretor', '') + location.search);
      await navegar(pelaLista ? '/para-voce' : '/para-voce?item=12');
      if (pelaLista) {
        await pagina.evaluate(() => (window as any).desenharListas());
        await tocar(pagina, 12);
        await pagina.waitForTimeout(150);
      }
      assert.equal(await onde(), '/para-voce?item=12');
      const leituras = () => pagina.evaluate(() => (window as any).chamadas.filter((c: any) => c.rota === '/para-voce').length);
      const antes = await leituras();
      await pagina.evaluate(() => {
        const w = window as any;
        w.confirmarResposta = true;
        w.dados = { ...w.DADOS, decisoes: { total: 1, itens: [w.DADOS.decisoes.itens[0]] } };
        w.todos('urbi-dropdown-item').find((i: Element) => i.textContent?.trim() === 'Descartar').dispatchEvent(new CustomEvent('urbi:dropdown-select'));
      });
      await pagina.waitForTimeout(250);
      assert.equal(await onde(), '/para-voce', 'cai na lista');
      assert.equal(await leituras(), antes + 1, 'relida uma vez');
      assert.deepEqual(await pagina.evaluate(() => (window as any).todos('urbi-lista')[0].itens.map((i: any) => i.id)), [11]);
      await pagina.evaluate(() => history.back());
      await pagina.waitForTimeout(100);
      assert.equal(await onde(), '/clientes', `pela lista: ${pelaLista}`);
    } finally {
      await navegador.close();
    }
  }
});

test('No celular, o item reaberto por outro caminho não volta para a tela errada depois de decidir (#505)', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const { navegador, pagina } = await montar(pw, { largura: 390 });
  try {
    const navegar = async (s: string) => (await pagina.evaluate((x: string) => (window as any).urbiVerso.navegarSub(x), s), await pagina.waitForTimeout(150));
    await tocar(pagina, 12);
    await pagina.waitForTimeout(100);
    await navegar('/clientes');
    await navegar('/para-voce?item=12');
    await pagina.evaluate(() => {
      (window as any).confirmarResposta = true;
      (window as any).todos('urbi-dropdown-item').find((i: Element) => i.textContent?.trim() === 'Descartar').dispatchEvent(new CustomEvent('urbi:dropdown-select'));
    });
    await pagina.waitForTimeout(250);
    assert.equal(await pagina.evaluate(() => location.pathname + location.search), '/portal_corretor/para-voce');
  } finally {
    await navegador.close();
  }
});

/** No celular: descarta a decisão aberta, confirmando. */
const descartarAberta = (pagina: any) => pagina.evaluate(() => {
  (window as any).confirmarResposta = true;
  (window as any).todos('urbi-dropdown-item').find((i: Element) => i.textContent?.trim() === 'Descartar').dispatchEvent(new CustomEvent('urbi:dropdown-select'));
});
const onde = (pagina: any): Promise<string> => pagina.evaluate(() => location.pathname.replace('/portal_corretor', '') + location.search);

test('No celular, com o histórico no teto do navegador, só volta uma entrada quem veio da lista (#505)', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  for (const reaberto of [false, true]) {
    const { navegador, pagina } = await montar(pw, { largura: 390 });
    try {
      const navegar = async (s: string) => (await pagina.evaluate((x: string) => (window as any).urbiVerso.navegarSub(x), s), await pagina.waitForTimeout(100));
      await pagina.evaluate(() => { for (let i = 0; i < 60; i++) history.pushState(null, '', '/portal_corretor/para-voce'); });
      const teto = await pagina.evaluate(() => history.length);
      await navegar('/ajustes');
      await navegar('/para-voce');
      await pagina.evaluate(() => (window as any).desenharListas());
      await tocar(pagina, 12);
      await pagina.waitForTimeout(100);
      if (reaberto) {
        await navegar('/clientes');
        await navegar('/para-voce?item=12');
      }
      assert.equal(await pagina.evaluate(() => history.length), teto, 'o tamanho já não muda');
      await descartarAberta(pagina);
      await pagina.waitForTimeout(300);
      assert.equal(await onde(pagina), '/para-voce', `reaberto: ${reaberto}`);
      await pagina.evaluate(() => history.back());
      await pagina.waitForTimeout(100);
      assert.equal(await onde(pagina), reaberto ? '/clientes' : '/ajustes', `reaberto: ${reaberto}`);
    } finally {
      await navegador.close();
    }
  }
});

test('No celular, sem o popstate da volta, a lista aparece e outra decisão pode ser tomada', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const { navegador, pagina } = await montar(pw, { largura: 390 });
  try {
    await pagina.evaluate(() => { history.back = () => {}; });
    for (const [n, id] of [[1, 12], [2, 11]] as const) {
      await pagina.evaluate(() => (window as any).desenharListas());
      await tocar(pagina, id);
      await pagina.waitForTimeout(100);
      await descartarAberta(pagina);
      await pagina.waitForTimeout(1000);
      assert.equal(await onde(pagina), '/para-voce', `decisão ${n}`);
      assert.match(await textoDaTela(pagina), /Esperam sua decisão/, `decisão ${n}`);
      assert.equal(await pagina.evaluate(() => (window as any).chamadas.filter((c: any) => c.metodo === 'POST').length), n);
    }
  } finally {
    await navegador.close();
  }
});
