import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { build } from 'esbuild';
import { grupoDe } from '../frontend/telas/agenda';

// Início, aba Tarefas e agenda (rodada 5, #455): os grupos por dia no fuso da conta, a resposta fora de ordem, os
// filtros por tipo e por dia e as ações da linha. Os primitivos `urbi-*` não têm registro, fora a lista, que precisa
// desenhar as linhas. Sem Playwright instalado, os testes de tela pulam.

test('os grupos viram no dia e na semana do fuso da conta, não no do servidor', () => {
  // Quarta, 23/12/2026, 09h30 em São Paulo (21h30 em Tóquio).
  const agora = new Date('2026-12-23T12:30:00Z');
  // 23h em São Paulo ainda é hoje; em Tóquio já é dia 24.
  assert.equal(grupoDe('2026-12-24T02:00:00Z', agora, 'America/Sao_Paulo'), 'hoje');
  assert.equal(grupoDe('2026-12-24T02:00:00Z', agora, 'Asia/Tokyo'), 'amanha');
  assert.equal(grupoDe('2026-12-22T12:00:00Z', agora, 'America/Sao_Paulo'), 'atrasadas');
  // A semana vai de segunda a domingo: domingo 27 ainda é desta; segunda 28, não.
  assert.equal(grupoDe('2026-12-27T15:00:00Z', agora, 'America/Sao_Paulo'), 'semana');
  assert.equal(grupoDe('2026-12-28T12:00:00Z', agora, 'America/Sao_Paulo'), 'depois');
  // Domingo 20h em São Paulo: a segunda é amanhã. No mesmo instante, em Tóquio já é segunda.
  const domingo = new Date('2026-12-27T23:00:00Z');
  assert.equal(grupoDe('2026-12-28T12:00:00Z', domingo, 'America/Sao_Paulo'), 'amanha');
  assert.equal(grupoDe('2026-12-30T12:00:00Z', domingo, 'America/Sao_Paulo'), 'depois');
  assert.equal(grupoDe('2026-12-28T12:00:00Z', domingo, 'Asia/Tokyo'), 'hoje');
  assert.equal(grupoDe('2026-12-30T12:00:00Z', domingo, 'Asia/Tokyo'), 'semana');
});

function playwright(): any {
  try {
    return createRequire(import.meta.url)('playwright');
  } catch {
    return null;
  }
}

const ORIGEM = 'https://app.exemplo';
const ATIVIDADES = [
  { id: 1, tipo: 'retorno', titulo: 'Retornar ao Bruno', quando: '2026-12-22T12:00:00Z', contato_id: 8, contato_nome: 'Bruno Lima' },
  { id: 2, tipo: 'visita', titulo: 'Visita na Rua das Flores', quando: '2026-12-23T18:00:00Z', contato_id: 7, contato_nome: 'Ana Ribeiro', imovel_codigo: 'AP-0042', local: 'Lago Sul' },
  { id: 3, tipo: 'ligacao', titulo: 'Ligar para o cartório', quando: '2026-12-24T12:00:00Z', contato_id: null, contato_nome: null },
  { id: 4, tipo: 'tarefa', titulo: 'Pedir a matrícula', quando: '2026-12-29T12:00:00Z', contato_id: null, contato_nome: null },
];

const ENTRADA = `
import { render } from 'lit';
import { anunciarAtividade, renderAgenda } from './frontend/telas/agenda';
import { carregarRecursos } from './frontend/recursos';
class Lista extends HTMLElement {
  set itens(v) { this._i = v; this.desenhar(); }
  get itens() { return this._i; }
  set render_item(f) { this._f = f; this.desenhar(); }
  desenhar() { if (this._f) render((this._i ?? []).map((i) => this._f(i)), this); }
}
customElements.define('urbi-lista', Lista);
window.atividades = ${JSON.stringify(ATIVIDADES)};
window.fuso = 'America/Sao_Paulo';
window.segurar = false;
window.presos = [];
window.envios = [];
window.navegou = [];
window.conta = 1;
window.total = null;
window.falharCarga = false;
window.falharEnvio = false;
window.segurarEnvio = false;
window.urbiVerso = {
  href: (s) => '/portal_corretor' + s,
  subRota: () => '/',
  navegarSub: (s) => window.navegou.push(s),
  alertar: async (o) => window.envios.push(['alerta', o.titulo]),
  contexto: () => ({ conta: { resolucao: 'escopado', contas: [{ id: window.conta, nome: 'A' }], contaEscrita: window.conta } }),
  api: async (rota, op) => {
    if (rota === '/conta') return { fuso: window.fuso };
    if ((op?.method ?? 'GET') !== 'GET') {
      window.envios.push([op.method + ' ' + rota, JSON.parse(op.body)]);
      if (window.segurarEnvio) await new Promise((r) => window.presos.push(r));
      if (window.falharEnvio) throw Object.assign(new Error('fora'), { status: 500 });
      return {};
    }
    if (window.falharCarga) throw Object.assign(new Error('fora'), { status: 500 });
    const dados = [...window.atividades];
    if (window.segurar) await new Promise((r) => window.presos.push(r));
    return { dados, total: window.total ?? dados.length };
  },
};
const raiz = document.getElementById('raiz');
const desenhar = () => render(renderAgenda(desenhar, { slot: 'tarefas' }), raiz);
window.desenhar = desenhar;
window.anunciar = () => anunciarAtividade({ id: 9 });
window.entrar = async () => { await carregarRecursos(); desenhar(); };
window.texto = (no) => (no ? no.textContent.replace(/\\s+/g, ' ').trim() : '');
window.todos = (s, r = document) => [...r.querySelectorAll(s)];
window.cartao = (t) => window.todos('urbi-card').find((c) => c.getAttribute('titulo')?.startsWith(t));
window.cartoes = () => window.todos('urbi-card').map((c) => c.getAttribute('titulo'));
window.linha = (t) => window.todos('urbi-lista > urbi-linha').find((l) => window.texto(l).includes(t));
window.acionar = (titulo, rotulo) => {
  const l = window.linha(titulo);
  const item = window.todos('urbi-dropdown-item', l).find((i) => window.texto(i) === rotulo);
  if (item) item.dispatchEvent(new CustomEvent('urbi:dropdown-select'));
  else window.todos('urbi-botao', l).find((b) => window.texto(b) === rotulo).click();
};
`;

let pacote: string | null = null;

function tela(nome: string, busca: string, corpo: (pagina: any) => Promise<void>, fuso = 'America/Sao_Paulo') {
  test(nome, async (t) => {
    const pw = playwright();
    if (!pw) return t.skip('Playwright não instalado neste ambiente');
    pacote ??= (await build({ stdin: { contents: ENTRADA, resolveDir: process.cwd(), loader: 'ts' }, bundle: true, write: false, format: 'iife', target: 'es2022', tsconfig: 'tsconfig.json', logLevel: 'silent' })).outputFiles[0].text;
    const html = `<!doctype html><html><head><meta charset="utf-8"></head><body><div id="raiz"></div><script>${pacote}</script></body></html>`;
    const navegador = await pw.chromium.launch();
    try {
      const pagina = await navegador.newPage({ viewport: { width: 1440, height: 900 }, timezoneId: 'America/Sao_Paulo' });
      await pagina.clock.setFixedTime(new Date('2026-12-23T12:30:00Z'));
      await pagina.route(`${ORIGEM}/**`, (r: any) => r.fulfill({ contentType: 'text/html', body: html }));
      await pagina.goto(`${ORIGEM}/portal_corretor/${busca}`);
      await pagina.evaluate((f: string) => ((window as any).fuso = f, (window as any).entrar()), fuso);
      await pagina.waitForTimeout(150);
      await corpo(pagina);
    } finally {
      await navegador.close();
    }
  });
}

const cartoes = (pagina: any) => pagina.evaluate(() => (window as any).cartoes());

tela('a aba: um cartão por dia, "Próximos 7 dias" ao lado, uma fileira de filtros e nenhum estilo solto', '?aba=tarefas', async (pagina) => {
  assert.deepEqual((await cartoes(pagina)).sort(), ['Amanhã · 1', 'Atrasadas · 1', 'Depois · 1', 'Hoje · 1', 'Próximos 7 dias']);
  const r = await pagina.evaluate(() => {
    const w = window as any;
    return { estilos: w.todos('#raiz [style]').length, chips: w.todos('urbi-chips-atalho').length, visita: w.texto(w.linha('Rua das Flores')), dias: w.todos('urbi-lista > urbi-linha', w.cartao('Próximos 7 dias')).map(w.texto) };
  });
  assert.equal(r.estilos, 0);
  assert.equal(r.chips, 1);
  assert.match(r.visita, /15:00 ?Visita na Rua das Flores ?Visita · Ana Ribeiro · AP-0042 · Lago Sul/);
  assert.equal(r.dias.length, 7);
  assert.match(r.dias[0], /^Hoje, quarta 23 ?1 compromisso$/);
  assert.match(r.dias[2], /^Sexta, 25 ?livre$/);
});

tela('o fuso da conta muda a hora e o grupo da linha', '?aba=tarefas', async (pagina) => {
  const linha = await pagina.evaluate(() => (window as any).texto((window as any).linha('Rua das Flores')));
  // 18h UTC de 23/12 é 03h de 24/12 em Tóquio; agora, lá, ainda é dia 23.
  assert.match(linha, /03:00/);
  assert.ok((await cartoes(pagina)).includes('Amanhã · 2'));
  assert.ok(!(await cartoes(pagina)).some((c: string) => c.startsWith('Hoje')), 'às 21h30 de Tóquio, nada sobra hoje');
}, 'Asia/Tokyo');

tela('filtrar por tipo e por dia fica na URL; o dia se desfaz', '?aba=tarefas&atividade=visita', async (pagina) => {
  assert.deepEqual((await cartoes(pagina)).filter((c: string) => c !== 'Próximos 7 dias'), ['Hoje · 1']);
  await pagina.evaluate(() => {
    const w = window as any;
    history.replaceState(null, '', location.pathname + '?aba=tarefas');
    w.desenhar();
    const lista = w.cartao('Próximos 7 dias').querySelector('urbi-lista');
    lista.dispatchEvent(new CustomEvent('urbi:lista-click', { detail: { item: lista.itens[1] } }));
  });
  assert.deepEqual((await cartoes(pagina)).filter((c: string) => c !== 'Próximos 7 dias'), ['Amanhã · 1']);
  assert.match(await pagina.evaluate(() => location.search), /aba=tarefas&dia=2026-12-24/);
  await pagina.evaluate(() => [...document.querySelectorAll('urbi-botao')].find((b: any) => b.textContent.trim() === 'Ver todos os dias')!.dispatchEvent(new Event('click')));
  assert.equal((await cartoes(pagina)).length, 5);
});

tela('a resposta antiga não cobre a tarefa recém-criada', '?aba=tarefas', async (pagina) => {
  await pagina.evaluate(async () => {
    const w = window as any;
    w.segurar = true;
    w.anunciar(); // releitura velha, ainda sem a tarefa
    await new Promise((r) => setTimeout(r, 20));
    w.atividades.push({ id: 5, tipo: 'tarefa', titulo: 'Tarefa nova', quando: '2026-12-23T21:00:00Z' });
    w.anunciar(); // releitura nova, com ela
    await new Promise((r) => setTimeout(r, 20));
    w.presos[1]();
    await new Promise((r) => setTimeout(r, 20));
    w.presos[0]();
  });
  await pagina.waitForTimeout(50);
  assert.equal(await pagina.evaluate(() => (window as any).presos.length), 2);
  assert.ok(await pagina.evaluate(() => !!(window as any).linha('Tarefa nova')));
});

tela('Feito, Adiar para amanhã, Não veio (só na visita), Cancelar e Abrir o cliente', '?aba=tarefas', async (pagina) => {
  const menus = await pagina.evaluate(() => {
    const w = window as any;
    return ['Rua das Flores', 'cartório'].map((t) => w.todos('urbi-dropdown-item', w.linha(t)).map(w.texto));
  });
  assert.deepEqual(menus, [['Abrir o cliente', 'Adiar para amanhã', 'Não veio', 'Cancelar'], ['Cancelar']]);
  for (const [titulo, rotulo] of [['Rua das Flores', 'Feito'], ['Retornar ao Bruno', 'Adiar para amanhã'], ['Rua das Flores', 'Não veio'], ['cartório', 'Cancelar'], ['Rua das Flores', 'Abrir o cliente']]) {
    await pagina.evaluate(([t, r]: string[]) => (window as any).acionar(t, r), [titulo, rotulo]);
    await pagina.waitForTimeout(80);
  }
  assert.deepEqual(await pagina.evaluate(() => (window as any).envios), [
    ['PATCH /atividades/2', { status: 'feita' }],
    // Atrasada de ontem às 9h: amanhã às 9h de São Paulo.
    ['PATCH /atividades/1', { quando: '2026-12-24T12:00:00.000Z' }],
    ['PATCH /atividades/2', { status: 'nao_compareceu' }],
    ['PATCH /atividades/3', { status: 'cancelada' }],
  ]);
  assert.deepEqual(await pagina.evaluate(() => (window as any).navegou), ['/clientes/7']);
});

// Os grupos do relógio fixo (quarta, 23/12): atrasada, hoje, amanhã, esta semana e depois.
const UM_POR_GRUPO = [
  ['atrasada', '2026-12-22T12:00:00Z'], ['de hoje', '2026-12-23T18:00:00Z'], ['de amanhã', '2026-12-24T12:00:00Z'],
  ['da semana', '2026-12-26T12:00:00Z'], ['de depois', '2026-12-29T12:00:00Z'],
].map(([nome, quando], i) => ({ id: 20 + i, tipo: 'visita', titulo: `Visita ${nome}`, quando, contato_id: 7, contato_nome: 'Ana Ribeiro' }));

/** Troca o que a rota devolve e relê. */
async function comAtividades(pagina: any, atividades: unknown[]) {
  await pagina.evaluate((l: unknown[]) => {
    const w = window as any;
    w.atividades = l;
    w.anunciar();
  }, atividades);
  await pagina.waitForTimeout(80);
}

const envios = (pagina: any) => pagina.evaluate(() => (window as any).envios);
const clicar = (pagina: any, rotulo: string) =>
  pagina.evaluate((r: string) => ([...document.querySelectorAll('urbi-botao')].find((b: any) => b.textContent.trim() === r) as HTMLElement).click(), rotulo);

tela('"Adiar para amanhã" só nas atrasadas e nas de hoje; as outras ações, em todos os grupos', '?aba=tarefas', async (pagina) => {
  await comAtividades(pagina, UM_POR_GRUPO);
  assert.deepEqual((await cartoes(pagina)).filter((c: string) => c !== 'Próximos 7 dias'), ['Atrasadas · 1', 'Hoje · 1', 'Amanhã · 1', 'Esta semana · 1', 'Depois · 1']);
  const menus = await pagina.evaluate((titulos: string[]) => {
    const w = window as any;
    return titulos.map((t) => w.todos('urbi-dropdown-item', w.linha(t)).map(w.texto));
  }, UM_POR_GRUPO.map((a) => a.titulo));
  const com = ['Abrir o cliente', 'Adiar para amanhã', 'Não veio', 'Cancelar'];
  const sem = ['Abrir o cliente', 'Não veio', 'Cancelar'];
  assert.deepEqual(menus, [com, com, sem, sem, sem]);
});

// 09h de 22/12 em Tóquio é 21h de 21/12 em São Paulo: cada fuso levaria a um instante diferente.
tela('"Adiar para amanhã" guarda a hora no fuso da conta, não no do navegador', '?aba=tarefas', async (pagina) => {
  await comAtividades(pagina, [{ id: 30, tipo: 'retorno', titulo: 'Retornar ao Bruno', quando: '2026-12-22T00:00:00Z' }]);
  await pagina.evaluate(() => (window as any).acionar('Retornar ao Bruno', 'Adiar para amanhã'));
  await pagina.waitForTimeout(80);
  assert.deepEqual(await envios(pagina), [['PATCH /atividades/30', { quando: '2026-12-24T00:00:00.000Z' }]]);
}, 'Asia/Tokyo');

tela('dois cliques em Feito com o PATCH em voo mandam um só', '?aba=tarefas', async (pagina) => {
  await pagina.evaluate(() => {
    const w = window as any;
    w.segurarEnvio = true;
    w.acionar('Rua das Flores', 'Feito');
    w.acionar('Rua das Flores', 'Feito');
  });
  await pagina.waitForTimeout(50);
  assert.deepEqual(await envios(pagina), [['PATCH /atividades/2', { status: 'feita' }]]);
  await pagina.evaluate(() => (window as any).presos.forEach((r: () => void) => r()));
});

tela('PATCH que falha: alerta, e a linha continua', '?aba=tarefas', async (pagina) => {
  await pagina.evaluate(() => {
    const w = window as any;
    w.falharEnvio = true;
    w.acionar('Rua das Flores', 'Feito');
  });
  await pagina.waitForTimeout(80);
  assert.deepEqual((await envios(pagina)).at(-1), ['alerta', 'Não foi possível atualizar']);
  assert.ok(await pagina.evaluate(() => !!(window as any).linha('Rua das Flores')));
});

tela('conta trocada com a lista da anterior na tela: nenhum PATCH sai', '?aba=tarefas', async (pagina) => {
  await pagina.evaluate(() => {
    const w = window as any;
    w.conta = 2; // trocada sem redesenho: a linha na tela ainda é da conta 1
    w.acionar('Rua das Flores', 'Feito');
  });
  await pagina.waitForTimeout(80);
  assert.deepEqual(await envios(pagina), []);
});

tela('erro de carga: a faixa com "Tentar de novo", que relê', '?aba=tarefas', async (pagina) => {
  await pagina.evaluate(() => {
    const w = window as any;
    w.falharCarga = true;
    w.conta = 2; // sem lista na tela
    w.desenhar();
  });
  await pagina.waitForTimeout(80);
  assert.equal(await pagina.evaluate(() => document.querySelectorAll('urbi-banner[variante="erro"]').length), 1);
  assert.deepEqual(await cartoes(pagina), []);
  await pagina.evaluate(() => ((window as any).falharCarga = false));
  await clicar(pagina, 'Tentar de novo');
  await pagina.waitForTimeout(80);
  assert.equal(await pagina.evaluate(() => document.querySelectorAll('urbi-banner').length), 0);
  assert.ok((await cartoes(pagina)).includes('Hoje · 1'));
});

tela('sem pendências: "Nada pendente nos próximos 14 dias"', '?aba=tarefas', async (pagina) => {
  await comAtividades(pagina, []);
  assert.equal(await pagina.evaluate(() => document.querySelector('urbi-estado-vazio')?.getAttribute('mensagem')), 'Nada pendente nos próximos 14 dias');
});

tela('mais pendências do que vieram: "Mostrando N de M pendências"', '?aba=tarefas', async (pagina) => {
  await pagina.evaluate(() => ((window as any).total = 230));
  await comAtividades(pagina, UM_POR_GRUPO);
  assert.match(await pagina.evaluate(() => (window as any).texto(document.querySelector('urbi-banner'))), /^Mostrando 5 de 230 pendências\./);
});
