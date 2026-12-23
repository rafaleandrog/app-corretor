import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { build } from 'esbuild';

// Início · Hoje (#454, D-162) no DOM de verdade (Chromium): as três abas, os três números, a lista única
// "Para você", a tarefa rápida, os agentes, o primeiro uso e o celular. Os primitivos `urbi-*` são elementos
// sem registro, fora a lista, que precisa desenhar as linhas. Sem Playwright instalado (o CI do kit não traz
// navegador), pula.

function playwright(): any {
  try {
    return createRequire(import.meta.url)('playwright');
  } catch {
    return null;
  }
}

const ORIGEM = 'https://app.exemplo';
/** 23/12/2026, 09h30 em São Paulo. */
const MANHA = '2026-12-23T12:30:00Z';

const ENTRADA = `
import { render, nothing } from 'lit';
import { renderHoje } from './frontend/telas/inicio';

class Lista extends HTMLElement {
  set itens(v) { this._i = v; this.desenhar(); }
  get itens() { return this._i; }
  set render_item(f) { this._f = f; this.desenhar(); }
  desenhar() { if (this._f) render((this._i ?? []).map((i) => this._f(i)), this); }
}
customElements.define('urbi-lista', Lista);

const passos = (feitos) => [
  ['conta', 'Dar um nome à conta'], ['telefone', 'Informar o seu telefone'], ['instagram', 'Conectar o Instagram'],
  ['imovel', 'Cadastrar um imóvel'], ['pagina', 'Publicar a Página'],
].map(([id, rotulo], k) => ({ id, rotulo, rota: '/ajustes', feito: k < feitos }));
const fila = [
  { tipo: 'quente_sem_resposta', contato_id: 7, contato_nome: 'Ana Ribeiro', temperatura: 'quente', quando: '2026-12-22T12:00:00Z', texto: 'Ligar para combinar visita' },
  { tipo: 'abordagem_vencida', contato_id: 8, contato_nome: 'Bruno Lima', temperatura: 'morno', quando: '2026-12-22T12:00:00Z', texto: 'Mandar as fotos' },
  { tipo: 'proximo_passo', contato_id: 9, contato_nome: 'Carla Dias', temperatura: null, quando: '2026-12-23T18:00:00Z', texto: 'Retornar a ligação' },
  { tipo: 'proximo_passo', contato_id: 10, contato_nome: 'Davi Souza', temperatura: null, quando: '2026-12-23T19:00:00Z', texto: 'Enviar proposta' },
  { tipo: 'proximo_passo', contato_id: 11, contato_nome: 'Eva Nunes', temperatura: null, quando: '2026-12-23T20:00:00Z', texto: 'Confirmar visita' },
];
const decisoes = [
  { id: 41, agente: 'mensageiro', verbo: 'responder', titulo: 'Responder Ana Ribeiro', resumo: 'Perguntou sobre a vaga', sugestao: { texto: 'Oi', valor_c: null }, por_que_parou: null, trilha: [], urgencia: 'agora', prazo_ate: '2026-12-23T15:00:00Z', acoes: ['ver_e_enviar'], refs: { contato_id: 7 } },
  { id: 42, agente: 'negociador', verbo: 'negociar', titulo: 'Decidir o preço com Fábio', resumo: null, sugestao: { texto: null, valor_c: 1 }, por_que_parou: 'Abaixo do limite', trilha: [], urgencia: 'hoje', prazo_ate: null, acoes: [], refs: { negociacao_id: 30, contato_id: 12 } },
];
const feitas = ['responder', 'responder', 'lembrar'].map((verbo, k) => ({ id: k, agente: 'mensageiro', verbo, estado: 'executada', titulo: 't', resumo: null, feito_em: null, refs: {}, desfazer: { tipo: null, ate: null } }));

window.cenario = { primeiro: false, falhaInicio: false, falhaParaVoce: false, falhaTarefa: false, feitos: 2, agenda: true };
window.envios = [];
window.avisos = [];
window.navegou = [];
window.urbiVerso = {
  subRota: () => '/',
  href: (s) => '/portal_corretor' + s,
  navegarSub: (s) => window.navegou.push(s),
  usuario: () => ({ id: 1, nome: 'Rafael Gomes' }),
  contexto: () => ({ conta: { resolucao: 'escopado', contas: [{ id: 100, nome: 'A' }], contaEscrita: 100 } }),
  notificar: (m) => window.avisos.push(m),
  alertar: async () => {},
  confirmar: async () => true,
  api: async (rota, op) => {
    const [caminho] = rota.split('?');
    const c = window.cenario;
    if (op && op.method && op.method !== 'GET') {
      window.envios.push({ rota: op.method + ' ' + caminho, corpo: op.body ? JSON.parse(op.body) : null });
      if (caminho.endsWith('/feita')) await new Promise((r) => (window.soltarEnvio = r));
      if (caminho === '/atividades') {
        await new Promise((r) => setTimeout(r, 80));
        if (c.falhaTarefa) throw new Error('Sem conexão agora.');
        return { id: 1 };
      }
      return {};
    }
    if (caminho === '/inicio') {
      if (c.falhaInicio) throw new Error('fora');
      if (c.primeiro) return { fila: [], passagens: [], agenda_hoje: [], primeiros_passos: passos(c.feitos), sem_creci: true, demo_disponivel: true, tem_cliente: false, tem_atividade: false, resultados: null, pagina_30d: null };
      return { fila, passagens: [], agenda_hoje: c.agenda ? [{ id: 1, tipo: 'visita', titulo: 'Visita na Rua das Flores', quando: '2026-12-23T18:00:00Z', contato_nome: 'João' }] : [], primeiros_passos: passos(c.feitos), sem_creci: false, demo_disponivel: false, tem_cliente: true, tem_atividade: true,
        resultados: { comissao_prevista: { valor_c: 3800000, negocios: 2 }, vendido_mes: { valor_c: null, negocios: 0 }, comissao_fechada_mes: { valor_c: null, negocios: 0 } }, pagina_30d: { visitas: 10, cliques_whatsapp: 1, contatos: 1 } };
    }
    if (caminho === '/para-voce') {
      if (c.falhaParaVoce) throw new Error('fora');
      return c.primeiro ? { decisoes: { total: 0, itens: [] }, fizeram_hoje: [], fizeram_hoje_total: 0 } : { decisoes: { total: 2, itens: decisoes }, fizeram_hoje: feitas, fizeram_hoje_total: 3 };
    }
    if (caminho === '/numeros') return { conversao: { funil: [{ passo: 'viram_anuncios', contagem: 214 }, { passo: 'contato', contagem: 6 }] } };
    if (caminho === '/assistente/ia') return { assistente: true };
    return {};
  },
};
const raiz = document.getElementById('raiz');
const desenhar = () => render(renderHoje(desenhar), raiz);
window.desenhar = desenhar;
window.desmontar = () => render(nothing, raiz);
`;

const AJUDA = `
// Conta os ouvintes 'change' ligados nas consultas de mídia (a vigia do corte do celular).
window.ouvintes = 0;
const somar = MediaQueryList.prototype.addEventListener;
const tirar = MediaQueryList.prototype.removeEventListener;
MediaQueryList.prototype.addEventListener = function (tipo, f, o) { if (tipo === 'change') window.ouvintes++; return somar.call(this, tipo, f, o); };
MediaQueryList.prototype.removeEventListener = function (tipo, f, o) { if (tipo === 'change') window.ouvintes--; return tirar.call(this, tipo, f, o); };
window.texto = (no) => (no ? no.textContent.replace(/\\s+/g, ' ').trim() : '');
window.todos = (seletor, raiz = document) => [...raiz.querySelectorAll(seletor)];
window.cartao = (titulo) => window.todos('urbi-card').find((c) => c.getAttribute('titulo')?.startsWith(titulo));
window.linhas = () => window.todos('urbi-lista > urbi-linha', window.cartao('Para você')).map((l) => window.texto(l.querySelector('urbi-prosa')));
`;

let pacote: string | null = null;

async function montar(pw: any, opcoes: { cenario?: Record<string, unknown>; largura?: number; busca?: string; agora?: string } = {}) {
  pacote ??= (await build({ stdin: { contents: ENTRADA, resolveDir: process.cwd(), loader: 'ts' }, bundle: true, write: false, format: 'iife', target: 'es2022', tsconfig: 'tsconfig.json', logLevel: 'silent' })).outputFiles[0].text;
  const html = `<!doctype html><html><head><meta charset="utf-8"></head><body><div id="raiz"></div><script>${AJUDA}</script><script>${pacote}</script></body></html>`;
  const navegador = await pw.chromium.launch();
  const pagina = await navegador.newPage({ viewport: { width: opcoes.largura ?? 1440, height: 900 }, timezoneId: 'America/Sao_Paulo' });
  await pagina.clock.setFixedTime(new Date(opcoes.agora ?? MANHA));
  await pagina.route(`${ORIGEM}/**`, (r: any) => r.fulfill({ contentType: 'text/html', body: html }));
  await pagina.goto(`${ORIGEM}/portal_corretor/${opcoes.busca ?? ''}`);
  await pagina.evaluate((c: Record<string, unknown>) => {
    const w = window as any;
    Object.assign(w.cenario, c);
    w.desenhar();
  }, opcoes.cenario ?? {});
  await pagina.waitForTimeout(150);
  return { navegador, pagina };
}

/** Roda o corpo com a tela montada; sem navegador, pula. */
function tela(nome: string, opcoes: Parameters<typeof montar>[1], corpo: (pagina: any) => Promise<void>) {
  test(nome, async (t) => {
    const pw = playwright();
    if (!pw) return t.skip('Playwright não instalado neste ambiente');
    const { navegador, pagina } = await montar(pw, opcoes);
    try {
      await corpo(pagina);
    } finally {
      await navegador.close();
    }
  });
}

const olhar = (pagina: any) =>
  pagina.evaluate(() => {
    const w = window as any;
    return {
      abas: w.todos('urbi-abas')[0]?.abas.map((a: any) => a.label),
      cartoes: w.todos('urbi-card').map((c: Element) => c.getAttribute('titulo')),
      kpis: w.todos('urbi-kpi').map((k: any) => [k.getAttribute('rotulo'), k.valor.replace(/\u00a0/g, ' ')]),
      texto: w.texto(document.getElementById('raiz')),
      estilos: w.todos('#raiz [style]').length,
    };
  });

tela('Início · Hoje: três abas, três números e no máximo quatro cartões, sem Dica, conversão nem atalhos', {}, async (pagina) => {
  const r = await olhar(pagina);
  assert.deepEqual(r.abas, ['Hoje', 'Tarefas e agenda', 'Conversão']);
  assert.deepEqual(r.cartoes, ['Para você', 'Primeiros passos · 2 de 5', 'Hoje na agenda', 'Seus agentes hoje']);
  assert.deepEqual(r.kpis, [['Clientes novos · 7 dias', '6'], ['Visitas à Página · 7 dias', '214'], ['Comissão prevista', 'R$ 38.000']]);
  assert.equal(r.estilos, 0);
  assert.doesNotMatch(r.texto, /Dica do Assistente|Precisa de você|vira venda|Vendido no mês|ainda não disponível/);
  assert.match(r.texto, /Mensageiro: respondeu 2, lembrou 1\./);
});

tela('Início · Hoje: a lista junta decisões e fila por urgência, mostra cinco e abre o resto no próprio cartão', {}, async (pagina) => {
  const cinco = await pagina.evaluate(() => (window as any).linhas());
  // Ana tem decisão e item de fila: uma linha só. A decisão do preço (hoje) sem prazo vem depois das de hoje com prazo.
  assert.deepEqual(cinco, ['Responder Ana Ribeiro', 'Bruno Lima', 'Carla Dias', 'Davi Souza', 'Eva Nunes']);
  const clicar = (rotulo: string) => pagina.evaluate((r: string) => {
    const w = window as any;
    w.todos('urbi-botao').find((b: Element) => w.texto(b) === r).click();
  }, rotulo);
  await clicar('Ver as 6 pendências');
  await pagina.waitForTimeout(50);
  assert.equal((await pagina.evaluate(() => (window as any).linhas())).length, 6);
  await clicar('Mostrar só as 5 primeiras');
  await pagina.waitForTimeout(50);
  assert.equal((await pagina.evaluate(() => (window as any).linhas())).length, 5);
  // Tocar na decisão abre Para você nela e não grava nada.
  await pagina.evaluate(() => {
    const w = window as any;
    const lista = w.cartao('Para você').querySelector('urbi-lista');
    lista.dispatchEvent(new CustomEvent('urbi:lista-click', { detail: { item: lista.itens[0] } }));
  });
  assert.deepEqual(await pagina.evaluate(() => [(window as any).navegou, (window as any).envios.length]), [['/para-voce?item=41'], 0]);
});

tela('Início · Hoje: dois cliques em "Fiz" com o registro em voo mandam um POST só', {}, async (pagina) => {
  const clicarFiz = () =>
    pagina.evaluate(() => {
      const w = window as any;
      w.todos('urbi-dropdown-item').find((i: Element) => w.texto(i) === 'Fiz').dispatchEvent(new CustomEvent('urbi:dropdown-select'));
    });
  const feitas = () => pagina.evaluate(() => (window as any).envios.filter((e: any) => e.rota.endsWith('/feita')).length);
  await clicarFiz();
  await pagina.waitForTimeout(50);
  await clicarFiz();
  await pagina.waitForTimeout(50);
  assert.equal(await feitas(), 1);
  await pagina.evaluate(() => (window as any).soltarEnvio());
  await pagina.waitForTimeout(150);
  await clicarFiz();
  await pagina.waitForTimeout(50);
  assert.equal(await feitas(), 2);
});

for (const [fonte, fica, aviso] of [
  [{ falhaParaVoce: true }, 'Bruno Lima', 'Não foi possível carregar as decisões dos agentes.'],
  [{ falhaInicio: true }, 'Responder Ana Ribeiro', 'Não foi possível carregar o seu dia agora.'],
] as const) {
  tela(`Início · Hoje: uma fonte que falha não esconde a outra (${Object.keys(fonte)[0]})`, { cenario: fonte }, async (pagina) => {
    const r = await olhar(pagina);
    assert.ok((await pagina.evaluate(() => (window as any).linhas())).includes(fica));
    assert.ok(r.texto.includes(aviso), r.texto);
  });
}

/** Escreve no campo da tarefa rápida e aperta Enter `vezes`. */
const teclar = (pagina: any, texto: string, vezes = 1) =>
  pagina.evaluate(([t, n]: [string, number]) => {
    const campo = (window as any).todos('urbi-input')[0];
    campo.valor = t;
    campo.dispatchEvent(new CustomEvent('urbi:input-change', { detail: { valor: t } }));
    for (let i = 0; i < n; i++) campo.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
  }, [texto, vezes]);
const campo = (pagina: any) =>
  pagina.evaluate(() => {
    const c = (window as any).todos('urbi-input')[0];
    return [c.valor, c.getAttribute('erro')];
  });
const tarefas = (pagina: any) => pagina.evaluate(() => (window as any).envios.filter((e: any) => e.rota === 'POST /atividades').map((e: any) => e.corpo));

for (const [quando, agora, instante, aviso] of [
  ['antes das 18h, cai hoje às 18h', '2026-12-23T20:59:00Z', '2026-12-23T21:00:00.000Z', 'Tarefa criada para hoje, 18h.'],
  ['depois das 18h, cai amanhã às 9h', '2026-12-23T21:00:00Z', '2026-12-24T12:00:00.000Z', 'Tarefa criada para amanhã, 9h (hoje já passou das 18h).'],
]) {
  tela(`Tarefa rápida ${quando}; Enter duas vezes cria uma só e o campo esvazia`, { agora }, async (pagina) => {
    await teclar(pagina, 'Ligar para o cartório', 2);
    await pagina.waitForTimeout(200);
    assert.deepEqual(await tarefas(pagina), [{ tipo: 'tarefa', titulo: 'Ligar para o cartório', quando: instante }]);
    assert.equal((await campo(pagina))[0], '');
    assert.deepEqual(await pagina.evaluate(() => (window as any).avisos), [aviso]);
  });
}

tela('Tarefa rápida: com erro, o texto fica no campo', { cenario: { falhaTarefa: true } }, async (pagina) => {
  await teclar(pagina, 'Pedir a matrícula');
  await pagina.waitForTimeout(200);
  const [valor, erro] = await campo(pagina);
  assert.equal(valor, 'Pedir a matrícula');
  assert.ok(erro, 'o erro aparece no campo');
  assert.deepEqual(await pagina.evaluate(() => (window as any).avisos), []);
});

tela('Início · primeiro uso: traço e frase no lugar de zero, o vazio com dois caminhos, passos, demonstração e CRECI', { cenario: { primeiro: true, feitos: 2 } }, async (pagina) => {
  const r = await olhar(pagina);
  assert.deepEqual(r.kpis.map(([, v]: [string, string]) => v), ['—', '—', '—']);
  assert.match(r.texto, /Ainda sem dados/);
  assert.match(r.texto, /Esta é uma conta de teste\. ?Gerar dados de demonstração/);
  const v = await pagina.evaluate(() => {
    const w = window as any;
    const vazio = w.todos('urbi-estado-vazio', w.cartao('Para você'))[0];
    return { mensagem: vazio?.getAttribute('mensagem'), botoes: w.todos('urbi-botao', w.cartao('Para você')).map((b: Element) => w.texto(b)), passos: w.cartao('Primeiros passos').getAttribute('titulo') };
  });
  assert.equal(v.mensagem, 'Nada espera você agora');
  assert.deepEqual(v.botoes, ['Cadastrar um cliente', 'Importar planilha']);
  assert.equal(v.passos, 'Primeiros passos · 2 de 5');
  assert.doesNotMatch(r.texto, /Dispensar/);
});

tela('Início: com os cinco passos feitos, o cartão some', { cenario: { feitos: 5 } }, async (pagina) => {
  assert.ok(!(await olhar(pagina)).cartoes.some((c: string) => c.startsWith('Primeiros passos')));
});

const forma = (pagina: any) =>
  pagina.evaluate(() => {
    const w = window as any;
    // No computador, o `urbi-3-colunas`; no celular, uma coluna só (um `urbi-hospedeiro` na aba).
    const colunas = w.todos('urbi-3-colunas')[0] ?? w.todos('urbi-abas > urbi-hospedeiro')[0];
    return { estrutura: colunas?.localName, cartoes: w.todos('urbi-card').map((c: Element) => c.getAttribute('titulo')), ouvintes: w.ouvintes };
  });

tela('Início no celular e cruzando os 900 px: uma rolagem na ordem, estrutura certa e um ouvinte só', { largura: 390 }, async (pagina) => {
  let f = await forma(pagina);
  assert.equal(f.estrutura, 'urbi-hospedeiro');
  assert.deepEqual(f.cartoes, ['Primeiros passos · 2 de 5', 'Para você', 'Hoje na agenda', 'Seus agentes hoje']);
  assert.equal(f.ouvintes, 1);
  await pagina.setViewportSize({ width: 1280, height: 800 });
  await pagina.waitForTimeout(100);
  f = await forma(pagina);
  assert.deepEqual([f.estrutura, f.ouvintes], ['urbi-3-colunas', 1]);
  await pagina.evaluate(() => (window as any).desmontar());
  assert.equal(await pagina.evaluate(() => (window as any).ouvintes), 0, 'ao desconectar, o ouvinte sai');
  await pagina.evaluate(() => (window as any).desenhar());
  assert.equal((await forma(pagina)).ouvintes, 1, 'ao reconectar, um só');
});

tela('Início, aba Tarefas e agenda: a agenda de 14 dias de antes', { busca: '?aba=agenda' }, async (pagina) => {
  const r = await olhar(pagina);
  assert.match(r.texto, /Agenda dos próximos 14 dias/);
  assert.equal(await pagina.evaluate(() => (window as any).todos('pc-tela-agenda').length), 1);
});
