import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { build } from 'esbuild';

// Ajustes (rodada 5, R5-21, #465) no DOM de verdade (Chromium): o Salvar de Seu perfil, que grava por mais de
// uma rota (uma recusa não vira "Salvo" nem apaga o digitado; o resto da Página não é tocado; a troca de conta
// não grava na conta errada), o Horário sem o lembrete de visita, o menu e a seção como páginas no celular e a
// forma de cada seção (até quatro cartões, sem `style=`). Os `urbi-*` são elementos sem registro. Sem
// Playwright, pula.

function playwright(): any {
  try {
    return createRequire(import.meta.url)('playwright');
  } catch {
    return null;
  }
}

const ORIGEM = 'https://app.exemplo';

const BLOCOS = [
  { tipo: 'apresentacao', ativo: true, titulo: 'Encontre o imóvel', texto: 'Atendo no Sudoeste.' },
  { tipo: 'contato', ativo: true, whatsapp: true, instagram: null },
];

const ENTRADA = `
import { render } from 'lit';
import { cabecalhoAjustes, renderAjustes } from './frontend/telas/ajustes';
window.chamadas = [];
window.avisos = [];
window.falhas = {};
window.portoes = {};
window.conta = 100;
window.marca = { cor_primaria: '#123456', cor_secundaria: '#abcdef', estilo: 'moderno', assinatura: null, tom_de_voz: null, logo_url: null, foto_url: null, referencias: [] };
window.pagina = { endereco: 'marina', nome_exibicao: 'Marina Souza', blocos: ${JSON.stringify(BLOCOS)}, tema_visual: 'miami', publicada_em: '2026-11-03T12:00:00.000Z' };
window.urbiVerso = {
  subRota: () => location.pathname.replace(/^\\/portal_corretor/, '') || '/',
  href: (s) => '/portal_corretor' + s,
  navegarSub: () => {},
  usuario: () => ({ id: 1, nome: 'Marina', email: 'marina@exemplo.com' }),
  contexto: () => ({ conta: { resolucao: 'escopado', contas: [{ id: 100, nome: 'A' }, { id: 200, nome: 'B' }], contaEscrita: window.conta } }),
  notificar: (m) => window.avisos.push(m),
  alertar: async () => {},
  api: async (rota, op) => {
    const metodo = op?.method ?? 'GET';
    const [caminho] = rota.split('?');
    const chave = metodo + ' ' + caminho;
    window.chamadas.push({ chave, corpo: op?.body ? JSON.parse(op.body) : undefined });
    if (window.portoes[chave]) await window.portoes[chave];
    if (window.falhas[chave]) throw Object.assign(new Error(window.falhas[chave]), { status: 422 });
    if (chave === 'GET /conta') return {
      perfil: { nome: 'Imobiliária Marina', tipo: 'corretor_autonomo', documento: null, creci_juridico: null },
      configuracoes: { prazo_primeiro_atendimento_min: 30, dias_cliente_parado: 7, validade_selecao_dias: 15, lembrete_visita_horas: 2 },
      meu_perfil: { creci: null, telefone: '61999990000', nome_profissional: 'Marina', regioes: 'Lago Sul' },
    };
    if (chave === 'GET /estudio/marca') return structuredClone(window.marca);
    if (chave === 'PUT /estudio/marca') return Object.assign(window.marca, JSON.parse(op.body));
    if (chave === 'GET /pagina') return { pagina: structuredClone(window.pagina), numeros: {} };
    if (chave === 'PUT /pagina') return { pagina: Object.assign(window.pagina, JSON.parse(op.body)) };
    if (chave === 'GET /conexoes') return { instagram: null, disponivel: true, retorno: 'https://app.exemplo/r' };
    if (chave === 'GET /negociador/config') return { ligado: true, conduz_padrao: 'ia', gatilhos: {}, estilo: 'firme', instrucoes_corretor: null, versao: 0 };
    if (chave === 'GET /automacoes') return { regras: [{ chave: 'lead_novo', titulo: 'Cliente novo', descricao: 'd', ativa: true, dias: null, unidade: null, ultimo_disparo_em: null, disparos_30d: 0 }] };
    if (chave === 'GET /agentes') return { agentes: [{ modelo: 'negociador', estado: 'ligado' }], precisa_de_voce: 0 };
    return {};
  },
};
const raiz = document.getElementById('raiz');
const desenhar = () => render(renderAjustes(desenhar), raiz);
window.cabecalho = cabecalhoAjustes;
window.desenhar = desenhar;
window.addEventListener('popstate', desenhar);
desenhar();
window.todos = (seletor, no = document) => {
  const fila = [no];
  const achados = new Set();
  const vistos = new Set();
  while (fila.length) {
    const n = fila.shift();
    if (vistos.has(n)) continue;
    vistos.add(n);
    if (n.shadowRoot) fila.push(n.shadowRoot);
    for (const e of n.querySelectorAll?.(seletor) ?? []) achados.add(e);
    for (const e of n.querySelectorAll?.('*') ?? []) if (e.shadowRoot) fila.push(e.shadowRoot);
  }
  return [...achados];
};
window.digitar = (rotulo, valor) => {
  const e = window.todos('[label]').find((x) => x.getAttribute('label') === rotulo);
  const tipo = e.localName === 'urbi-textarea' || e.localName === 'urbi-input' ? 'urbi:input-change' : 'urbi:input-numero-change';
  e.setAttribute('valor', valor);
  e.dispatchEvent(new CustomEvent(tipo, { detail: { valor }, bubbles: true, composed: true }));
};
window.salvar = () => window.todos('urbi-botao').find((b) => b.textContent.trim() === 'Salvar').click();
window.banners = () => window.todos('urbi-banner').map((b) => b.textContent.replace(/\\s+/g, ' ').trim());
window.valor = (rotulo) => window.todos('[label]').find((x) => x.getAttribute('label') === rotulo)?.getAttribute('valor');
`;

type Chamada = { chave: string; corpo?: any };

async function montar(pw: any, endereco: string, largura = 1440) {
  const pacote = await build({ stdin: { contents: ENTRADA, resolveDir: process.cwd(), loader: 'ts' }, bundle: true, write: false, format: 'iife', target: 'es2022', tsconfig: 'tsconfig.json', logLevel: 'silent' });
  const html = `<!doctype html><html><head><meta charset="utf-8"></head><body><div id="raiz"></div><script>${pacote.outputFiles[0].text}</script></body></html>`;
  const navegador = await pw.chromium.launch();
  const pagina = await navegador.newPage({ viewport: { width: largura, height: 900 } });
  const erros: string[] = [];
  pagina.on('pageerror', (e: Error) => erros.push(e.message));
  await pagina.route(`${ORIGEM}/**`, (r: any) => r.fulfill({ contentType: 'text/html', body: html }));
  await pagina.goto(`${ORIGEM}/portal_corretor${endereco}`);
  await pagina.waitForTimeout(150);
  return { navegador, pagina, erros };
}

const esperar = (p: any) => p.waitForTimeout(120);
const gravacoes = async (p: any): Promise<Chamada[]> => (await p.evaluate(() => (window as any).chamadas as Chamada[])).filter((c: Chamada) => !c.chave.startsWith('GET '));

function caso(nome: string, endereco: string, fn: (p: any) => Promise<void>, largura?: number) {
  test(`Ajustes R5-21: ${nome}`, async (t) => {
    const pw = playwright();
    if (!pw) return t.skip('Playwright não instalado neste ambiente');
    const { navegador, pagina, erros } = await montar(pw, endereco, largura);
    try {
      await fn(pagina);
      assert.deepEqual(erros, []);
    } finally {
      await navegador.close();
    }
  });
}

caso('salvar sem mexer no nome nem na frase não toca na Página nem na marca', '/ajustes', async (p) => {
  await p.evaluate(() => (window as any).salvar());
  await esperar(p);
  assert.deepEqual((await gravacoes(p)).map((c) => c.chave), ['PUT /conta/meu-perfil']);
});

caso('nome e frase vão pelo PUT /pagina relido, sem tocar nos outros blocos, no tema nem na publicação', '/ajustes', async (p) => {
  await p.evaluate(() => {
    const w = window as any;
    w.digitar('Frase de apresentação (na sua Página)', 'Nova frase.');
    // Mudança feita em outra aba depois que a tela leu: não pode ser desfeita.
    w.pagina.nome_exibicao = 'Nome de outra aba';
    w.pagina.blocos = w.pagina.blocos.map((b: any) => (b.tipo === 'contato' ? { ...b, instagram: 'marina' } : b));
    w.salvar();
  });
  await esperar(p);
  const put = (await gravacoes(p)).find((c) => c.chave === 'PUT /pagina')!;
  assert.deepEqual(put.corpo, {
    endereco: 'marina',
    nome_exibicao: 'Nome de outra aba',
    blocos: [{ ...BLOCOS[0], texto: 'Nova frase.' }, { ...BLOCOS[1], instagram: 'marina' }],
    tema_visual: 'miami',
  });
});

caso('uma parte recusada: diz qual não salvou, mantém o digitado e não afirma "Salvo"', '/ajustes', async (p) => {
  await p.evaluate(() => {
    const w = window as any;
    w.falhas['PUT /pagina'] = 'Este endereço já está em uso.';
    w.digitar('Nome na sua Página', 'Marina Imóveis');
    w.digitar('Cor principal', '#000000');
    w.salvar();
  });
  await esperar(p);
  const banner = (await p.evaluate(() => (window as any).banners() as string[])).join(' | ');
  assert.match(banner, /Não salvou: Nome e frase na Página \(/);
  assert.match(banner, /Salvou: Seu perfil, Sua marca\./);
  assert.equal(await p.evaluate(() => (window as any).valor('Nome na sua Página')), 'Marina Imóveis');
  assert.deepEqual(await p.evaluate(() => (window as any).avisos), []);
  // Tentar de novo grava o que faltou.
  await p.evaluate(() => {
    const w = window as any;
    delete w.falhas['PUT /pagina'];
    w.chamadas = [];
    w.salvar();
  });
  await esperar(p);
  assert.deepEqual((await gravacoes(p)).map((c) => c.chave), ['PUT /conta/meu-perfil', 'PUT /pagina']);
  assert.deepEqual(await p.evaluate(() => (window as any).avisos), ['Salvo.']);
});

caso('nome da Página vazio barra tudo antes do primeiro envio', '/ajustes', async (p) => {
  await p.evaluate(() => {
    const w = window as any;
    w.digitar('Nome na sua Página', '  ');
    w.salvar();
  });
  await esperar(p);
  assert.deepEqual(await gravacoes(p), []);
  assert.match((await p.evaluate(() => (window as any).banners() as string[])).join(' '), /Informe o nome que aparece na página\./);
});

caso('troca de conta no meio do Salvar: nada mais é enviado nem avisado', '/ajustes', async (p) => {
  await p.evaluate(() => {
    const w = window as any;
    let soltar: () => void;
    w.portoes['PUT /conta/meu-perfil'] = new Promise<void>((ok) => (soltar = ok));
    w.soltar = () => soltar();
    w.digitar('Nome na sua Página', 'Marina Imóveis');
    w.digitar('Cor principal', '#000000');
    w.salvar();
  });
  await esperar(p);
  await p.evaluate(() => {
    const w = window as any;
    w.conta = 200;
    w.soltar();
  });
  await esperar(p);
  assert.deepEqual((await gravacoes(p)).map((c) => c.chave), ['PUT /conta/meu-perfil']);
  assert.deepEqual(await p.evaluate(() => (window as any).avisos), []);
});

caso('Horário de atendimento grava os dois prazos sem o lembrete de visita', '/ajustes?aba=atendimento', async (p) => {
  await p.evaluate(() => {
    const w = window as any;
    w.digitar('Cliente parado depois de (dias)', 9);
    w.salvar();
  });
  await esperar(p);
  assert.deepEqual(await gravacoes(p), [{ chave: 'PUT /conta/configuracoes', corpo: { prazo_primeiro_atendimento_min: 30, dias_cliente_parado: 9, validade_selecao_dias: 15 } }]);
});

caso('cada seção: até quatro cartões na direita, sem style=, e o cabeçalho com a frase de estado', '/ajustes', async (p) => {
  for (const aba of ['conta', 'atendimento', 'privacidade', 'equipe', 'whatsapp', 'instagram', 'avisos']) {
    await p.evaluate((a: string) => {
      const w = window as any;
      w.todos('urbi-nav')[0].dispatchEvent(new CustomEvent('urbi:nav-selecionar', { detail: { id: a }, bubbles: true, composed: true }));
    }, aba);
    await esperar(p);
    const r = await p.evaluate(() => {
      const w = window as any;
      const direita = document.querySelector('urbi-hospedeiro[slot="direita"]')!;
      // O aviso do CRECI é um aviso, não um cartão da seção.
      return { cartoes: w.todos('urbi-card', direita).filter((c: any) => c.getRootNode().host?.localName !== 'pc-ajustes-aviso-creci' && !c.parentElement?.closest('urbi-card')).length, estilos: w.todos('[style]', document.getElementById('raiz')).length + w.todos('style', document.getElementById('raiz')).length };
    });
    assert.ok(r.cartoes >= 1 && r.cartoes <= 4, `${aba}: ${r.cartoes} cartões`);
    assert.equal(r.estilos, 0, aba);
  }
  assert.deepEqual(await p.evaluate(() => (window as any).cabecalho()), { titulo: 'Ajustes', subtitulo: 'Tudo certo.' });
});

caso('no celular, o menu é uma página e a seção outra, com Voltar', '/ajustes', async (p) => {
  const estado = () =>
    p.evaluate(() => {
      const w = window as any;
      return { menu: w.todos('urbi-nav').length, secao: w.todos('pc-tela-conta, pc-ajustes-privacidade').length, url: location.pathname + location.search, cabecalho: w.cabecalho() };
    });
  let r = await estado();
  assert.deepEqual([r.menu, r.secao, r.cabecalho.titulo, r.cabecalho.voltar], [1, 0, 'Ajustes', undefined]);
  await p.evaluate(() => (window as any).todos('urbi-nav')[0].dispatchEvent(new CustomEvent('urbi:nav-selecionar', { detail: { id: 'privacidade' }, bubbles: true, composed: true })));
  await esperar(p);
  r = await estado();
  assert.deepEqual([r.menu, r.secao, r.url], [0, 1, '/portal_corretor/ajustes?aba=privacidade']);
  assert.equal(r.cabecalho.titulo, 'Privacidade');
  assert.deepEqual(r.cabecalho.voltar, { texto: 'Ajustes', sub: '/ajustes' });
  await p.goBack();
  await esperar(p);
  r = await estado();
  assert.deepEqual([r.menu, r.secao, r.url], [1, 0, '/portal_corretor/ajustes']);
}, 390);
