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
import { aoAbrirHoje, cabecalhoHoje, relerHoje, renderHoje } from './frontend/telas/inicio';
import { TAREFA_CRIADA } from './frontend/telas/agenda';
import { atividadeAberta } from './frontend/telas/nova-atividade';
import { perguntar } from './frontend/telas/assistente';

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

// Cada chave muda uma resposta; fila, passagens, decisoes, semana e agentes entram no lugar das daqui.
window.cenario = { primeiro: false, falhaInicio: false, falhaParaVoce: false, falhaNumeros: false, falhaTarefa: false, feitos: 2, agenda: true, feitas: true, ia: true, contas: 1, segurar: null };
window.envios = [];
window.avisos = [];
window.alertas = [];
window.navegou = [];
window.formularios = [];
window.lidas = [];
window.criadas = [];
// segurar = 'POST /atividades' (ou uma lista): a resposta, já decidida, espera presos[k]().
window.presos = [];
const falhar = (mensagem, status) => { throw Object.assign(new Error(mensagem), { status }); };
const CONTAS = [{ id: 100, nome: 'A' }, { id: 200, nome: 'B' }];
const responder = (metodo, caminho, corpo, conta) => {
  const c = window.cenario;
  if (metodo !== 'GET') {
    if (caminho !== '/atividades') return {};
    if (c.falhaTarefa) falhar('Sem conexão agora.');
    window.criadas.push({ id: 90 + window.criadas.length, tipo: 'tarefa', titulo: corpo.titulo, quando: corpo.quando, contato_nome: null });
    return { id: 1 };
  }
  if (caminho === '/inicio') {
    if (c.statusInicio) falhar('fora', c.statusInicio);
    if (c.falhaInicio) falhar('fora');
    if (c.primeiro) return { fila: [], passagens: [], agenda_hoje: [], primeiros_passos: passos(c.feitos), sem_creci: true, demo_disponivel: true, tem_cliente: false, tem_atividade: false, semana: null, resultados: null, pagina_30d: c.pagina30 ?? null };
    if (conta === '200') return { fila: [{ tipo: 'proximo_passo', contato_id: 900, contato_nome: 'Cliente da B', temperatura: null, quando: '2026-12-23T18:00:00Z', texto: 'Ligar' }], passagens: [], agenda_hoje: [], primeiros_passos: passos(5), sem_creci: false, demo_disponivel: false, tem_cliente: true, tem_atividade: true, semana: { novos_contatos: 1 }, resultados: null, pagina_30d: c.pagina30 ?? null };
    return { fila: c.fila ?? fila, passagens: c.passagens ?? [], agenda_hoje: [...(c.agenda ? [{ id: 1, tipo: 'visita', titulo: 'Visita na Rua das Flores', quando: '2026-12-23T18:00:00Z', contato_nome: 'João' }] : []), ...window.criadas], primeiros_passos: passos(c.feitos), sem_creci: !!c.semCreci, demo_disponivel: false, tem_cliente: true, tem_atividade: true,
      semana: c.semana === undefined ? { novos_contatos: 6 } : c.semana,
      resultados: { comissao_prevista: { valor_c: 3800000, negocios: 2 }, vendido_mes: { valor_c: null, negocios: 0 }, comissao_fechada_mes: { valor_c: null, negocios: 0 } }, pagina_30d: c.pagina30 === undefined ? { visitas: 10, cliques_whatsapp: 1, contatos: 1 } : c.pagina30 };
  }
  if (caminho === '/para-voce') {
    if (c.falhaParaVoce) falhar('fora');
    if (c.primeiro || conta === '200') return { decisoes: { total: 0, itens: [] }, fizeram_hoje: [], fizeram_hoje_total: 0 };
    return { decisoes: c.decisoes ?? { total: 2, itens: decisoes }, fizeram_hoje: c.feitas ? feitas : [], fizeram_hoje_total: c.feitas ? 3 : 0 };
  }
  if (caminho === '/numeros') {
    if (c.falhaNumeros) falhar('fora');
    // O passo "contato" conta negócios de compra: não é o número de clientes novos.
    return { conversao: { funil: [{ passo: 'viram_anuncios', contagem: c.visitas ?? 214 }, { passo: 'contato', contagem: 99 }] } };
  }
  if (caminho === '/agentes') {
    if (c.agentes === 'falha') falhar('fora');
    return c.agentes ?? { agentes: [{ modelo: 'negociador', estado: 'ligado' }] };
  }
  if (caminho === '/assistente/ia') return { assistente: c.ia };
  if (caminho === '/negociacoes') return { dados: [{ id: 77, imovel_id: 3, negocio_id: 5 }] };
  return {};
};
window.urbiVerso = {
  subRota: () => '/',
  href: (s) => '/portal_corretor' + s,
  navegarSub: (s) => window.navegou.push(s),
  usuario: () => ({ id: 1, nome: 'Corretor Gomes' }),
  contexto: () => ({ conta: window.cenario.contas > 1 ? { resolucao: 'escopado', contas: CONTAS } : { resolucao: 'escopado', contas: [CONTAS[0]], contaEscrita: 100 } }),
  notificar: (m) => window.avisos.push(m),
  alertar: async (o) => { window.alertas.push(o); },
  confirmar: async () => true,
  formulario: async (o) => { window.formularios.push(o); return { contato_id: o.campos[0].valor, imovel_id: 3, valor: '1.000.000' }; },
  api: async (rota, op) => {
    const [caminho] = rota.split('?');
    const metodo = op?.method ?? 'GET';
    const conta = new Headers(op?.headers).get('X-Conta');
    const corpo = op?.body ? JSON.parse(op.body) : null;
    if (metodo === 'GET') window.lidas.push(caminho);
    else window.envios.push({ rota: metodo + ' ' + caminho, corpo, conta });
    if (caminho.endsWith('/feita')) await new Promise((r) => (window.soltarEnvio = r));
    if (metodo === 'POST' && caminho === '/atividades') await new Promise((r) => setTimeout(r, 80));
    let r, erro;
    try { r = responder(metodo, caminho, corpo, conta); } catch (e) { erro = e; }
    if ([window.cenario.segurar].flat().includes(metodo + ' ' + caminho)) await new Promise((s) => window.presos.push(s));
    if (erro) throw erro;
    return r;
  },
};
const raiz = document.getElementById('raiz');
const desenhar = () => render(renderHoje(desenhar), raiz);
window.desenhar = desenhar;
window.frase = () => cabecalhoHoje().subtitulo;
window.visitaAberta = atividadeAberta;
window.perguntar = perguntar;
window.entrar = () => { aoAbrirHoje(); desenhar(); };
// O que o app faz ao saber de uma atividade nova (frontend/index.ts, 'aoCriarTarefa').
window.reler = () => relerHoje(desenhar);
window.addEventListener(TAREFA_CRIADA, window.reler);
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

tela('Tarefa rápida na aba Tarefas e agenda: Enter duas vezes cria uma só', { busca: '?aba=tarefas' }, async (pagina) => {
  await teclar(pagina, 'Ligar para o cartório', 2);
  await pagina.waitForTimeout(200);
  assert.equal((await tarefas(pagina)).length, 1);
  assert.equal((await campo(pagina))[0], '');
});

tela('Tarefa rápida: com erro, o texto fica no campo', { cenario: { falhaTarefa: true } }, async (pagina) => {
  await teclar(pagina, 'Pedir a matrícula');
  await pagina.waitForTimeout(200);
  const [valor, erro] = await campo(pagina);
  assert.equal(valor, 'Pedir a matrícula');
  assert.ok(erro, 'o erro aparece no campo');
  assert.deepEqual(await pagina.evaluate(() => (window as any).avisos), []);
});

tela('Tarefa rápida na aba Tarefas e agenda: com erro, o texto fica no campo', { busca: '?aba=tarefas', cenario: { falhaTarefa: true } }, async (pagina) => {
  await teclar(pagina, 'Pedir a matrícula');
  await pagina.waitForTimeout(200);
  const [valor, erro] = await campo(pagina);
  assert.equal(valor, 'Pedir a matrícula');
  assert.ok(erro, 'o erro aparece no campo');
  assert.deepEqual(await pagina.evaluate(() => (window as any).avisos), []);
});

tela('Trocar de aba: o Assistente passa a conhecer a tela da aba aberta', {}, async (pagina) => {
  for (const [aba, conhecida] of [['tarefas', '/agenda'], ['conversao', '/numeros'], ['hoje', '/']]) {
    await pagina.evaluate((id: string) => {
      const w = window as any;
      w.todos('urbi-abas')[0].dispatchEvent(new CustomEvent('urbi:aba-selecionar', { detail: { id } }));
      w.envios.length = 0;
      w.perguntar('O que faço aqui?');
    }, aba);
    await pagina.waitForTimeout(100);
    const telas = await pagina.evaluate(() => (window as any).envios.filter((e: any) => e.rota === 'POST /assistente/perguntar').map((e: any) => e.corpo.tela));
    assert.deepEqual(telas, [conhecida], aba);
  }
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
    // Na aba, o `pc-moldura`; dentro dele, o `urbi-3-colunas` no computador e um `urbi-hospedeiro` só no celular.
    const arranjo = w.todos('urbi-abas > pc-moldura')[0]?.shadowRoot;
    // A ordem em que os cartões aparecem é a dos slots do arranjo, não a do documento.
    const partes = [...(arranjo?.querySelectorAll('slot') ?? [])].flatMap((s: any) => s.assignedElements());
    return { estrutura: arranjo?.firstElementChild?.localName, cartoes: partes.flatMap((p: any) => w.todos('urbi-card', p)).map((c: Element) => c.getAttribute('titulo')), ouvintes: w.ouvintes };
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

tela('Início, aba Tarefas e agenda: o endereço antigo ?aba=agenda abre a mesma aba', { busca: '?aba=agenda' }, async (pagina) => {
  assert.equal(await pagina.evaluate(() => (window as any).todos('urbi-abas')[0].getAttribute('ativa')), 'tarefas');
  assert.ok((await pagina.evaluate(() => (window as any).lidas)).includes('/atividades'), 'os 14 dias são lidos');
});

// ---------- As ações, os destinos e o que a linha diz ----------

const item = (tipo: string, extra: Record<string, unknown> = {}) => ({ tipo, contato_id: 7, contato_nome: 'Ana Ribeiro', temperatura: null, quando: '2026-12-22T12:00:00Z', texto: 'Texto do item', ...extra });
const semDecisoes = { total: 0, itens: [] };
/** Só estes itens de fila, sem decisão nenhuma. */
const soFila = (...fila: unknown[]) => ({ decisoes: semDecisoes, fila });

/** A primeira linha: título, apoio, chip, botão principal e itens do "Mais". */
const primeiraLinha = (pagina: any) =>
  pagina.evaluate(() => {
    const w = window as any;
    const l = w.todos('urbi-lista > urbi-linha', w.cartao('Para você'))[0];
    const apoio = l.querySelector('urbi-prosa[papel="secundario"]');
    const principal = w.todos('urbi-botao', l).find((b: Element) => b.getAttribute('slot') !== 'trigger');
    return { apoio: w.texto(apoio), cortado: apoio.hasAttribute('truncar'), chips: w.todos('urbi-badge', l).map(w.texto), principal: w.texto(principal), href: principal.getAttribute('href'), menu: w.todos('urbi-dropdown-item', l).map(w.texto) };
  });
/** Escolhe a ação pelo nome, no botão ou no "Mais" (de qualquer cartão). */
const acionar = async (pagina: any, rotulo: string) => {
  await pagina.evaluate((r: string) => {
    const w = window as any;
    const item = w.todos('urbi-dropdown-item').find((i: Element) => w.texto(i) === r);
    if (item) item.dispatchEvent(new CustomEvent('urbi:dropdown-select'));
    else w.todos('urbi-botao').find((b: Element) => w.texto(b) === r).click();
  }, rotulo);
  await pagina.waitForTimeout(150);
};
const rotas = (pagina: any) => pagina.evaluate(() => (window as any).envios.map((e: any) => e.rota));
/** Onde a tela foi parar: a sub-rota pedida ao shell ou o endereço da barra. */
const destino = (pagina: any) => pagina.evaluate(() => (window as any).navegou.at(-1) ?? location.pathname.replace('/portal_corretor', '') + location.search);

const passagem = (extra: Record<string, unknown> = {}) => ({ negociacao_id: 31, codigo: 'NG-31', contato_id: 20, contato_nome: 'Gil Prado', conversa_id: null, agente: 'negociador', motivo: 'O Negociador passou a você', ...extra });

for (const [nome, cenario, rotulo, esperadas, onde] of [
  ['Assumir sem conversa', { ...soFila(), passagens: [passagem()] }, 'Assumir', ['POST /negociacoes/31/assumir'], '/clientes?visao=negociacoes&item=31'],
  ['Assumir com conversa', { ...soFila(), passagens: [passagem({ conversa_id: 55 })] }, 'Assumir', ['POST /negociacoes/31/assumir', 'POST /conversas/55/assumir'], '/clientes?item=20&secao=conversa'],
  ['Assumir da IA', { ...soFila(), passagens: [passagem({ conduzida_por: 'ia' })] }, 'Assumir', ['POST /negociacoes/31/assumir'], '/clientes?visao=negociacoes&item=31'],
  ['Assumir do negociador humano', { ...soFila(), passagens: [passagem({ agente: null, conduzida_por: 'humano' })] }, 'Assumir', ['POST /negociacoes/31/assumir'], '/clientes?visao=negociacoes&item=31'],
  ['Abrir a negociação que já é do corretor', { ...soFila(), passagens: [passagem({ agente: null, conduzida_por: 'corretor' })] }, 'Abrir a negociação', [], '/clientes?visao=negociacoes&item=31'],
  ['Agora não', soFila(item('quente_sem_resposta')), 'Agora não', ['POST /abordagens/7/adiar'], '/'],
  ['Visita feita', soFila(item('visita', { atividade_id: 61 })), 'Visita feita', ['PATCH /atividades/61'], '/'],
  ['Feito', soFila(item('automacao', { atividade_id: 62, titulo: 'Retomar Ana' })), 'Feito', ['PATCH /atividades/62'], '/'],
  ['Falar com', soFila(item('proximo_passo')), 'Falar com Ana', [], '/clientes?item=7&secao=conversa'],
  ['Registrar proposta', soFila(item('proposta_recebida', { negociacao_id: 77 })), 'Registrar proposta', ['POST /negociacoes/77/propostas'], '/clientes?visao=negociacoes&item=77'],
] as const) {
  tela(`Para você: ${nome} chama a rota certa e abre o lugar certo`, { cenario }, async (pagina) => {
    await acionar(pagina, rotulo);
    assert.deepEqual(await rotas(pagina), esperadas);
    assert.equal(await destino(pagina), onde);
    assert.deepEqual(await pagina.evaluate(() => (window as any).alertas), []);
  });
}

tela('Para você: Visita feita e Feito gravam a situação, e Registrar proposta já traz o cliente', { cenario: soFila(item('visita', { atividade_id: 61 }), item('automacao', { contato_id: 9, atividade_id: 62, titulo: 'Retomar Carla' }), item('proposta_recebida', { contato_id: 8, contato_nome: 'Bruno Lima', negociacao_id: 77 })) }, async (pagina) => {
  await acionar(pagina, 'Visita feita');
  await acionar(pagina, 'Feito');
  await acionar(pagina, 'Registrar proposta');
  assert.deepEqual(await pagina.evaluate(() => (window as any).envios.slice(0, 2).map((e: any) => [e.rota, e.corpo])), [['PATCH /atividades/61', { status: 'feita' }], ['PATCH /atividades/62', { status: 'feita' }]]);
  assert.deepEqual(await pagina.evaluate(() => [(window as any).formularios[0].campos[0].valor, (window as any).formularios[0].campos[0].rotuloValor]), [8, 'Bruno Lima']);
});

const semCliente = { contato_id: null, contato_nome: 'Sem cliente' };
const decisao = (extra: Record<string, unknown> = {}) => ({ id: 41, agente: 'mensageiro', verbo: 'responder', titulo: 'Responder Ana', resumo: 'Perguntou sobre a vaga', sugestao: { texto: 'Oi', valor_c: null }, por_que_parou: null, trilha: [], urgencia: 'agora', prazo_ate: null, acoes: ['ver_e_enviar'], refs: { contato_id: 7 }, ...extra });
for (const [nome, cenario, onde] of [
  ['decisão', { decisoes: { total: 1, itens: [decisao()] }, fila: [] }, '/para-voce?item=41'],
  ['passagem', { ...soFila(), passagens: [passagem()] }, '/clientes?visao=negociacoes&item=31'],
  ...['quente_sem_resposta', 'abordagem_vencida', 'visita', 'proximo_passo', 'automacao', 'proposta_recebida'].map((tipo) => [`${tipo} com cliente`, soFila(item(tipo, { atividade_id: 61, negociacao_id: tipo === 'proposta_recebida' ? 77 : undefined })), '/clientes?item=7']),
  ['proposta_recebida sem cliente', soFila(item('proposta_recebida', { ...semCliente, negociacao_id: 77 })), '/clientes?visao=negociacoes&item=77'],
  ['automacao sem cliente', soFila(item('automacao', { ...semCliente, atividade_id: 61, titulo: 'Conferir anúncios' })), '/?aba=tarefas'],
  ['peca_aguardando', soFila(item('peca_aguardando', { ...semCliente, peca_id: 5, imovel_id: 6 })), '/estudio?item=5'],
  ['peca_aguardando sem imóvel', soFila(item('peca_aguardando', { ...semCliente, peca_id: 5 })), '/estudio?item=5'],
  ['prazo_autorizacao', soFila(item('prazo_autorizacao', { ...semCliente, imovel_id: 6 })), '/imoveis?item=6&secao=autorizacao'],
] as [string, Record<string, unknown>, string][]) {
  tela(`Tocar na linha: ${nome} abre ${onde} e não grava nada`, { cenario }, async (pagina) => {
    const { href } = await primeiraLinha(pagina);
    await pagina.evaluate(() => {
      const w = window as any;
      const lista = w.cartao('Para você').querySelector('urbi-lista');
      lista.dispatchEvent(new CustomEvent('urbi:lista-click', { detail: { item: lista.itens[0] } }));
    });
    assert.equal(await destino(pagina), onde);
    assert.doesNotMatch(`${await destino(pagina)} ${href ?? ''}`, /undefined|null|NaN/);
    if (nome === 'automacao sem cliente') assert.equal(href, `/portal_corretor${onde}`, 'o mesmo destino do botão');
    assert.deepEqual(await rotas(pagina), []);
  });
}

tela('Para você: a decisão mostra o motivo, o texto e a temperatura do que absorveu', {}, async (pagina) => {
  const l = await primeiraLinha(pagina);
  assert.equal(l.apoio, 'Mensageiro · Perguntou sobre a vaga · Sem resposta · Ligar para combinar visita');
  assert.equal(l.cortado, false);
  assert.deepEqual(l.chips, ['Quente']);
  assert.equal(l.principal, 'Ver e enviar');
  assert.deepEqual(l.menu, ['Fazer agora', 'Falar com Ana', 'Agora não']);
});

tela('Para você: a decisão que absorveu a passagem mostra o motivo dela e deixa Assumir no "Mais"', {
  cenario: { decisoes: { total: 1, itens: [decisao({ id: 42, agente: 'negociador', verbo: 'negociar', resumo: null, por_que_parou: 'Abaixo do limite', acoes: [], refs: { negociacao_id: 31 } })] }, fila: [], passagens: [passagem({ motivo: 'Oferta de R$ 900.000' })] },
}, async (pagina) => {
  const l = await primeiraLinha(pagina);
  assert.equal(l.apoio, 'Negociador · Abaixo do limite · Oferta de R$ 900.000');
  assert.equal(l.principal, 'Abrir a negociação');
  assert.ok(l.menu.includes('Assumir'));
});

for (const [conduz, principal, menu] of [['corretor', 'Abrir a negociação', []], ['ia', 'Assumir', []], ['humano', 'Assumir', []]] as const) {
  tela(`Para você: passagem conduzida por ${conduz} mostra só "${principal}" (#524)`, { cenario: { ...soFila(), passagens: [passagem({ agente: null, conduzida_por: conduz })] } }, async (pagina) => {
    const l = await primeiraLinha(pagina);
    assert.deepEqual([l.principal, l.menu], [principal, menu]);
  });
}

tela('Para você: a decisão e a passagem do corretor na mesma negociação dão um botão só para ela (#524)', {
  cenario: { decisoes: { total: 1, itens: [decisao({ id: 42, agente: 'negociador', verbo: 'negociar', acoes: [], refs: { negociacao_id: 31 } })] }, fila: [], passagens: [passagem({ agente: null, conduzida_por: 'corretor' })] },
}, async (pagina) => {
  const l = await primeiraLinha(pagina);
  assert.equal(l.principal, 'Abrir a negociação');
  assert.deepEqual(l.menu, ['Abrir em Para você']);
});

tela('Para você: a decisão com resposta pronta leva "Abrir a negociação" do corretor no "Mais" (#524)', {
  cenario: { decisoes: { total: 1, itens: [decisao({ refs: { contato_id: 7, negociacao_id: 31 } })] }, fila: [], passagens: [passagem({ agente: null, conduzida_por: 'corretor' })] },
}, async (pagina) => {
  const l = await primeiraLinha(pagina);
  assert.deepEqual([l.principal, l.menu], ['Ver e enviar', ['Abrir a negociação']]);
});

tela('Para você: duas ações de mesmo nome para clientes diferentes ficam as duas', {
  cenario: { decisoes: { total: 1, itens: [decisao({ refs: { contato_id: 7, negociacao_id: 77 } })] }, fila: [item('quente_sem_resposta'), item('proposta_recebida', { contato_id: 12, contato_nome: 'Fábio Reis', negociacao_id: 77 })] },
}, async (pagina) => {
  const { menu } = await primeiraLinha(pagina);
  assert.ok(menu.includes('Agora não') && menu.includes('Agora não · Fábio Reis'), menu.join(', '));
  await acionar(pagina, 'Agora não · Fábio Reis');
  assert.deepEqual(await rotas(pagina), ['POST /abordagens/12/adiar']);
});

tela('Para você: com 201 decisões, o número do botão é o de linhas que a lista abre, e a nota diz o total', {
  cenario: { decisoes: { total: 201, itens: Array.from({ length: 200 }, (_, k) => decisao({ id: 1000 + k, titulo: `Decisão ${k}`, refs: {} })) } },
}, async (pagina) => {
  const nota = /São 201 decisões ao todo; aqui entram as 200 mais urgentes\./;
  assert.match((await olhar(pagina)).texto, nota);
  const rotulo = await pagina.evaluate(() => (window as any).todos('urbi-botao').map((window as any).texto).find((t: string) => t.startsWith('Ver as ')));
  await acionar(pagina, rotulo);
  const abertas = (await pagina.evaluate(() => (window as any).linhas())).length;
  assert.ok(abertas >= 200);
  assert.equal(rotulo, `Ver as ${abertas} pendências`);
  assert.match((await olhar(pagina)).texto, nota);
});

tela('Para você: sem excesso de decisões, nenhuma nota de total', {}, async (pagina) => {
  assert.doesNotMatch((await olhar(pagina)).texto, /decisões ao todo/);
});

// ---------- Fontes que falham e números ----------

tela('Início: as duas fontes falhando juntas mostram o erro com Tentar de novo, nunca "Nada espera você"', { cenario: { falhaInicio: true, falhaParaVoce: true } }, async (pagina) => {
  const r = await olhar(pagina);
  assert.deepEqual(r.cartoes, []);
  assert.match(r.texto, /Não foi possível carregar agora\. ?Tentar de novo/);
  assert.equal(await pagina.evaluate(() => (window as any).todos('urbi-estado-vazio').length), 0);
  await pagina.evaluate(() => Object.assign((window as any).cenario, { falhaInicio: false, falhaParaVoce: false }));
  await acionar(pagina, 'Tentar de novo');
  assert.equal((await pagina.evaluate(() => (window as any).linhas())).length, 5);
});

for (const status of [403, 404]) {
  tela(`Início: ${status} em /inicio mostra "Não encontrado", mesmo com as decisões de pé`, { cenario: { statusInicio: status } }, async (pagina) => {
    const r = await olhar(pagina);
    assert.deepEqual(r.cartoes, []);
    assert.equal(await pagina.evaluate(() => (window as any).todos('urbi-estado-vazio')[0]?.getAttribute('mensagem')), 'Não encontrado');
    assert.doesNotMatch(r.texto, /Tentar de novo/);
  });
}

tela('Números: só /numeros falhando, faltam só as visitas, com Tentar de novo', { cenario: { falhaNumeros: true } }, async (pagina) => {
  const r = await olhar(pagina);
  assert.deepEqual(r.kpis.map(([, v]: [string, string]) => v), ['6', '—', 'R$ 38.000']);
  assert.match(r.texto, /Não foi possível carregar as visitas à Página\. ?Tentar de novo/);
  assert.equal((await pagina.evaluate(() => (window as any).linhas())).length, 5);
  await pagina.evaluate(() => ((window as any).cenario.falhaNumeros = false));
  await acionar(pagina, 'Tentar de novo');
  const depois = await olhar(pagina);
  assert.equal(depois.kpis[1][1], '214');
  assert.doesNotMatch(depois.texto, /Tentar de novo/);
});

tela('Números: Clientes novos vem da semana do /inicio; zero é zero', { cenario: { semana: { novos_contatos: 0 } } }, async (pagina) => {
  assert.deepEqual((await olhar(pagina)).kpis[0], ['Clientes novos · 7 dias', '0']);
});

tela('Números: sem a semana, traço e frase', { cenario: { semana: null } }, async (pagina) => {
  const r = await olhar(pagina);
  assert.deepEqual(r.kpis[0], ['Clientes novos · 7 dias', '—']);
  assert.match(r.texto, /Clientes novos: não foi possível calcular agora\./);
});

for (const largura of [390, 1440]) {
  tela(`Números a ${largura} px: a grade pede 220 px por número`, { largura }, async (pagina) => {
    assert.equal(await pagina.evaluate(() => (window as any).todos('urbi-kpi')[0].closest('urbi-grid').getAttribute('min')), '220px');
  });
}

// ---------- Avisos e agentes ----------

tela('Início: a IA indisponível e o CRECI são avisos, e o resto da tela segue', { cenario: { ia: false, semCreci: true } }, async (pagina) => {
  const r = await olhar(pagina);
  assert.match(r.texto, /IA indisponível agora/);
  assert.match(r.texto, /Adicione seu CRECI/);
  assert.equal((await pagina.evaluate(() => (window as any).linhas())).length, 5);
});

const DESLIGADOS = 'Os agentes ainda estão desligados. Depois de ligados, o que fizerem sozinhos aparece aqui.';
const NADA = 'Nada feito sozinho hoje.';
const parado = { modelo: 'negociador', estado: 'desligado', conexao: { ativa: false, ultimo_sinal_em: null } };
const breve = { modelo: 'mensageiro', estado: 'em_breve', conexao: { ativa: false, ultimo_sinal_em: null } };
for (const [nome, cenario, frase] of [
  ['todos desligados', { feitas: false, agentes: { agentes: [parado, breve] } }, DESLIGADOS],
  ['um ligado', { feitas: false, agentes: { agentes: [breve, { ...parado, estado: 'ligado' }] } }, NADA],
  ['um com conexão ativa', { feitas: false, agentes: { agentes: [parado, { ...breve, conexao: { ativa: true, ultimo_sinal_em: null } }] } }, NADA],
  ['um que já deu sinal', { feitas: false, agentes: { agentes: [parado, { ...breve, conexao: { ativa: false, ultimo_sinal_em: MANHA } }] } }, NADA],
  ['a leitura falhou', { feitas: false, agentes: 'falha' }, NADA],
  ['formato inesperado', { feitas: false, agentes: { agentes: [{}] } }, NADA],
  ['sem lista', { feitas: false, agentes: {} }, NADA],
  ['desligados, com feitos', { agentes: { agentes: [parado] } }, 'Mensageiro: respondeu 2, lembrou 1.'],
] as const) {
  tela(`Seus agentes hoje: ${nome}`, { cenario }, async (pagina) => {
    const t = await pagina.evaluate(() => (window as any).texto((window as any).cartao('Seus agentes hoje')));
    assert.deepEqual([DESLIGADOS, NADA, 'Mensageiro: respondeu 2, lembrou 1.'].filter((f) => t.includes(f)), [frase]);
    assert.equal((await olhar(pagina)).cartoes[0], 'Para você', 'a falha dos agentes não derruba a tela');
  });
}

tela('Seus agentes hoje: a tela não espera a leitura dos agentes', { cenario: { feitas: false, agentes: { agentes: [parado] }, segurar: 'GET /agentes' } }, async (pagina) => {
  assert.equal((await pagina.evaluate(() => (window as any).linhas())).length, 5);
  assert.ok((await olhar(pagina)).texto.includes(NADA));
  await pagina.evaluate(() => (window as any).presos.forEach((f: () => void) => f()));
  await pagina.waitForTimeout(50);
  assert.ok((await olhar(pagina)).texto.includes(DESLIGADOS));
});

// ---------- Tarefa rápida, releitura e troca de conta ----------

tela('Tarefa rápida: título em branco não envia', {}, async (pagina) => {
  await teclar(pagina, '   ');
  await pagina.waitForTimeout(150);
  assert.deepEqual(await tarefas(pagina), []);
});

const naAgenda = (pagina: any) => pagina.evaluate(() => (window as any).texto((window as any).cartao('Hoje na agenda')));

tela('Tarefa rápida: a tarefa criada aparece na agenda com uma releitura só do /inicio', {}, async (pagina) => {
  const lidas = () => pagina.evaluate(() => [...(window as any).lidas]);
  const antes = await lidas();
  await teclar(pagina, 'Ligar para o cartório');
  await pagina.waitForTimeout(250);
  assert.match(await naAgenda(pagina), /18:00 ?Ligar para o cartório/);
  assert.deepEqual((await lidas()).slice(antes.length), ['/inicio']);
});

tela('Releitura: a resposta velha do /inicio não cobre a mais nova', {}, async (pagina) => {
  await pagina.evaluate(async () => {
    const w = window as any;
    w.cenario.segurar = 'GET /inicio';
    w.reler();
    await new Promise((r) => setTimeout(r, 20));
    w.criadas.push({ id: 95, tipo: 'tarefa', titulo: 'Tarefa nova', quando: '2026-12-23T21:00:00Z', contato_nome: null });
    w.reler();
    await new Promise((r) => setTimeout(r, 20));
    w.presos[1]();
    await new Promise((r) => setTimeout(r, 20));
    w.presos[0]();
  });
  await pagina.waitForTimeout(50);
  assert.equal(await pagina.evaluate(() => (window as any).presos.length), 2);
  assert.match(await naAgenda(pagina), /Tarefa nova/);
});

/** Troca a conta como outra aba do navegador faria: só o armazenamento muda, sem redesenho aqui. */
const trocarEmOutraAba = (pagina: any) => pagina.evaluate(() => localStorage.setItem('portal_corretor:conta', '200'));

tela('Troca de conta em outra aba antes do Enter: nenhum envio, e a tela passa para a conta nova', { cenario: { contas: 2 } }, async (pagina) => {
  await teclar(pagina, 'Segredo da conta A', 0);
  await trocarEmOutraAba(pagina);
  await pagina.evaluate(() => (window as any).todos('urbi-input')[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' })));
  await pagina.waitForTimeout(200);
  assert.deepEqual(await rotas(pagina), []);
  assert.deepEqual(await pagina.evaluate(() => (window as any).linhas()), ['Cliente da B']);
  assert.deepEqual(await campo(pagina), ['', '']);
});

tela('Troca de conta em outra aba antes do clique: a ação da linha da conta anterior não é enviada', { cenario: { contas: 2 } }, async (pagina) => {
  await trocarEmOutraAba(pagina);
  await acionar(pagina, 'Agora não');
  assert.deepEqual(await rotas(pagina), []);
  assert.deepEqual(await pagina.evaluate(() => (window as any).linhas()), ['Cliente da B']);
});

for (const falhaTarefa of [false, true]) {
  tela(`Troca de conta com o POST em voo (${falhaTarefa ? 'falha' : 'sucesso'}): nem aviso, nem erro, e o campo da conta nova fica como está`, { cenario: { contas: 2, falhaTarefa, segurar: 'POST /atividades' } }, async (pagina) => {
    await teclar(pagina, 'Tarefa da conta A');
    await pagina.waitForTimeout(120);
    await trocarEmOutraAba(pagina);
    await pagina.evaluate(() => (window as any).desenhar());
    await pagina.waitForTimeout(100);
    await teclar(pagina, 'Rascunho da conta B', 0);
    await pagina.evaluate(() => (window as any).presos[0]());
    await pagina.waitForTimeout(150);
    const envios = await pagina.evaluate(() => (window as any).envios.map((e: any) => [e.rota, e.conta]));
    assert.deepEqual(envios, [['POST /atividades', '100']]);
    assert.deepEqual(await campo(pagina), ['Rascunho da conta B', '']);
    assert.deepEqual(await pagina.evaluate(() => [(window as any).avisos, (window as any).alertas]), [[], []]);
    assert.deepEqual(await pagina.evaluate(() => (window as any).linhas()), ['Cliente da B']);
  });
}

// ---------- Respostas velhas ----------

const soltar = (pagina: any, ordem?: number[]) =>
  pagina.evaluate(async (o: number[] | undefined) => {
    const w = window as any;
    for (const k of o ?? w.presos.map((_: unknown, i: number) => i)) {
      w.presos[k]();
      await new Promise((r) => setTimeout(r, 30));
    }
  }, ordem);
const mudarCenario = (pagina: any, mudanca: Record<string, unknown>) => pagina.evaluate((m: Record<string, unknown>) => Object.assign((window as any).cenario, m), mudanca);
const FONTES = ['GET /inicio', 'GET /para-voce', 'GET /numeros'];

tela('Carga: a resposta da conta anterior, presa, não cobre a da conta nova', { cenario: { contas: 2, segurar: FONTES } }, async (pagina) => {
  await mudarCenario(pagina, { segurar: null, visitas: 5, pagina30: { visitas: 5, cliques_whatsapp: 0, contatos: 0 } });
  await trocarEmOutraAba(pagina);
  await pagina.evaluate(() => (window as any).desenhar());
  await pagina.waitForTimeout(100);
  await soltar(pagina);
  assert.deepEqual(await pagina.evaluate(() => (window as any).linhas()), ['Cliente da B']);
  const r = await olhar(pagina);
  assert.deepEqual(r.kpis.map(([, v]: [string, string]) => v), ['1', '5', '—']);
  assert.match(r.texto, /Nada feito sozinho hoje/);
});

tela('Carga: na mesma conta, só a mais nova grava decisões e visitas', { cenario: { falhaNumeros: true } }, async (pagina) => {
  await mudarCenario(pagina, { falhaNumeros: false, segurar: FONTES, visitas: 1 });
  await acionar(pagina, 'Tentar de novo');
  await mudarCenario(pagina, { visitas: 2, decisoes: semDecisoes });
  await acionar(pagina, 'Tentar de novo');
  await soltar(pagina, [3, 4, 5, 0, 1, 2]);
  assert.equal((await olhar(pagina)).kpis[1][1], '2');
  assert.ok(!(await pagina.evaluate(() => (window as any).linhas())).includes('Responder Ana Ribeiro'));
});

tela('Releitura: presa enquanto uma carga nova passa na frente, vale a nova', {}, async (pagina) => {
  await mudarCenario(pagina, { segurar: 'GET /inicio' });
  await pagina.evaluate(() => void (window as any).reler());
  await mudarCenario(pagina, { segurar: null, semana: { novos_contatos: 9 } });
  await pagina.evaluate(() => (window as any).entrar());
  await pagina.waitForTimeout(100);
  await soltar(pagina);
  assert.equal((await olhar(pagina)).kpis[0][1], '9');
});

tela('Seus agentes hoje: a leitura velha não cobre a da carga nova', { cenario: { feitas: false, agentes: { agentes: [parado] }, segurar: 'GET /agentes' } }, async (pagina) => {
  await mudarCenario(pagina, { segurar: null, agentes: { agentes: [{ ...parado, estado: 'ligado' }] } });
  await pagina.evaluate(() => (window as any).entrar());
  await pagina.waitForTimeout(100);
  await soltar(pagina);
  assert.ok((await olhar(pagina)).texto.includes(NADA));
});

// ---------- Troca de conta antes do clique e cliques repetidos ----------

for (const [nome, cenario, rotulo] of [
  ['Assumir', { ...soFila(), passagens: [passagem()] }, 'Assumir'],
  ['Registrar proposta', soFila(item('proposta_recebida', { negociacao_id: 77 })), 'Registrar proposta'],
  ['Gerar dados de demonstração', { primeiro: true }, 'Gerar dados de demonstração'],
] as const) {
  tela(`Troca de conta em outra aba antes do clique: ${nome} não envia nada`, { cenario: { ...cenario, contas: 2 } }, async (pagina) => {
    await trocarEmOutraAba(pagina);
    await acionar(pagina, rotulo);
    assert.deepEqual(await rotas(pagina), []);
    assert.equal(await pagina.evaluate(() => (window as any).formularios.length), 0);
  });
}

tela('Gerar dados de demonstração na conta certa envia o POST', { cenario: { primeiro: true } }, async (pagina) => {
  await acionar(pagina, 'Gerar dados de demonstração');
  assert.deepEqual(await rotas(pagina), ['POST /demo/semear']);
});

tela('Para você: dois cliques em Assumir mandam um POST só', { cenario: { ...soFila(), passagens: [passagem()], segurar: 'POST /negociacoes/31/assumir' } }, async (pagina) => {
  await acionar(pagina, 'Assumir');
  await acionar(pagina, 'Assumir');
  assert.deepEqual(await rotas(pagina), ['POST /negociacoes/31/assumir']);
});

tela('Tarefa rápida: Enter repetido (tecla segurada) não cria tarefa', {}, async (pagina) => {
  await teclar(pagina, 'Ligar para o cartório', 0);
  await pagina.evaluate(() => (window as any).todos('urbi-input')[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', repeat: true })));
  await pagina.waitForTimeout(150);
  assert.deepEqual(await tarefas(pagina), []);
});

// ---------- Destinos, prazo e cliques da linha ----------

for (const [rotulo, cenario, onde] of [
  ['Fazer agora', soFila(item('quente_sem_resposta')), '/clientes/7?sugerir=1'],
  ['Responder', soFila(item('proposta_recebida', { negociacao_id: 77 })), '/clientes?visao=negociacoes&item=77'],
  ['Revisar', soFila(item('peca_aguardando', { ...semCliente, peca_id: 5 })), '/estudio?item=5'],
  ['Abrir', soFila(item('prazo_autorizacao', { ...semCliente, imovel_id: 6 })), '/imoveis?item=6&secao=autorizacao'],
] as const) {
  tela(`Para você: ${rotulo} abre ${onde}`, { cenario }, async (pagina) => {
    const href = await pagina.evaluate((r: string) => {
      const w = window as any;
      return w.todos('urbi-botao', w.cartao('Para você')).find((b: Element) => w.texto(b) === r)?.getAttribute('href') ?? null;
    }, rotulo);
    if (href) return assert.equal(href, `/portal_corretor${onde}`);
    await acionar(pagina, rotulo);
    assert.equal(await destino(pagina), onde);
  });
}

for (const [nome, itemDaFila, esperado] of [
  ['atrasado', item('abordagem_vencida'), ['atrasado', 'alerta']],
  ['hoje, com a hora', item('visita', { atividade_id: 61, quando: '2026-12-23T18:00:00Z' }), ['hoje, 15h', 'alerta']],
  ['há quanto tempo, no quente', item('quente_sem_resposta', { quando: '2026-12-14T12:30:00Z' }), ['há 9 dias', 'dica']],
  ['vencimento da autorização', item('prazo_autorizacao', { ...semCliente, imovel_id: 6, quando: '2027-01-05' }), ['vence 05/01', 'dica']],
  ['sem prazo', item('peca_aguardando', { ...semCliente, peca_id: 5 }), null],
] as const) {
  tela(`Para você, prazo da linha: ${nome}`, { cenario: soFila(itemDaFila) }, async (pagina) => {
    const prazo = await pagina.evaluate(() => {
      const w = window as any;
      const p = w.todos('urbi-lista urbi-prosa[papel="alerta"], urbi-lista urbi-prosa[papel="dica"]', w.cartao('Para você'))[0];
      return p ? [w.texto(p), p.getAttribute('papel')] : null;
    });
    assert.deepEqual(prazo, esperado);
  });
}

tela('Para você: clique e tecla nos botões da linha não chegam à lista', {}, async (pagina) => {
  const r = await pagina.evaluate(() => {
    const w = window as any;
    const lista = w.cartao('Para você').querySelector('urbi-lista');
    let chegaram = 0;
    lista.addEventListener('click', () => chegaram++);
    lista.addEventListener('keydown', () => chegaram++);
    const linha = lista.querySelector('urbi-linha');
    for (const botao of w.todos('urbi-botao', linha)) {
      botao.click();
      botao.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    }
    const dosBotoes = chegaram;
    linha.querySelector('urbi-prosa').click();
    return { dosBotoes, doTitulo: chegaram - dosBotoes };
  });
  assert.deepEqual(r, { dosBotoes: 0, doTitulo: 1 });
});

// ---------- Visitas à Página ----------

const medida = { visitas: 10, cliques_whatsapp: 0, contatos: 0 };
const GERAL = /Ainda sem dados\. Os números aparecem quando o primeiro cliente chegar\./;

tela('Números: conta sem cliente com a Página medida mostra as visitas, sem dizer que não há dado nenhum', { cenario: { primeiro: true, pagina30: medida } }, async (pagina) => {
  const r = await olhar(pagina);
  assert.deepEqual(r.kpis.map(([, v]: [string, string]) => v), ['—', '214', '—']);
  assert.doesNotMatch(r.texto, GERAL);
  assert.match(r.texto, /Clientes novos e comissão prevista aparecem quando o primeiro cliente chegar\./);
});

tela('Números: sem pagina_30d, a frase das visitas não manda publicar', { cenario: { pagina30: null } }, async (pagina) => {
  const r = await olhar(pagina);
  assert.equal(r.kpis[1][1], '—');
  assert.match(r.texto, /Visitas à Página: ainda sem dados\. Elas aparecem com a Página publicada e a medição ligada\./);
});

// ---------- Cabeçalho, agenda e celular ----------

for (const [nome, opcoes, frase] of [
  ['nome, data e contagens', {}, 'Bom dia, Corretor. Hoje é quarta, 23 de dezembro: 2 decisões e 1 compromisso esperam você.'],
  ['um só, no singular', { cenario: { decisoes: semDecisoes } }, 'Bom dia, Corretor. Hoje é quarta, 23 de dezembro: 1 compromisso espera você.'],
  ['sem contagem quando zero', { cenario: { decisoes: semDecisoes, agenda: false } }, 'Bom dia, Corretor. Hoje é quarta, 23 de dezembro.'],
  ['à tarde', { cenario: { agenda: false }, agora: '2026-12-23T17:00:00Z' }, 'Boa tarde, Corretor. Hoje é quarta, 23 de dezembro: 2 decisões esperam você.'],
  ['primeiro uso', { cenario: { primeiro: true, feitos: 0 } }, 'Boas-vindas, Corretor. Em cinco passos o seu escritório fica pronto.'],
] as [string, Parameters<typeof montar>[1], string][]) {
  tela(`Cabeçalho do Início: ${nome}`, opcoes, async (pagina) => {
    assert.equal(await pagina.evaluate(() => (window as any).frase()), frase);
  });
}

tela('Hoje na agenda, no "Mais": Agendar visita abre a janela e Ver a agenda completa troca de aba', {}, async (pagina) => {
  assert.equal(await pagina.evaluate(() => (window as any).visitaAberta()), false);
  await acionar(pagina, 'Agendar visita');
  assert.equal(await pagina.evaluate(() => (window as any).visitaAberta()), true);
  await acionar(pagina, 'Ver a agenda completa');
  assert.equal(await destino(pagina), '/?aba=tarefas');
  assert.equal(await pagina.evaluate(() => (window as any).todos('urbi-abas')[0].getAttribute('ativa')), 'tarefas');
});

for (const [busca, ativa] of [['', 'hoje'], ['?aba=tarefas', 'tarefas']]) {
  tela(`Celular, computador e celular de novo (${ativa}): a aba do endereço fica e os redesenhos não somam ouvinte`, { largura: 390, busca }, async (pagina) => {
    for (const width of [390, 1280, 390]) {
      await pagina.setViewportSize({ width, height: 800 });
      await pagina.waitForTimeout(80);
      const r = await pagina.evaluate(() => {
        const w = window as any;
        for (let i = 0; i < 3; i++) w.desenhar();
        return { ativa: w.todos('urbi-abas')[0].getAttribute('ativa'), busca: location.search, colunas: w.todos('pc-moldura').filter((m: any) => m.shadowRoot.querySelector('urbi-3-colunas')).length, ouvintes: w.ouvintes };
      });
      assert.deepEqual(r, { ativa, busca, colunas: width === 1280 ? 1 : 0, ouvintes: 1 }, `${width} px`);
    }
  });
}
