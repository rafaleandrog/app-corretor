import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { build } from 'esbuild';

// Início, aba Conversão (I3, #382; rodada 5, #455) no DOM de verdade (Chromium): as quatro taxas, cada uma com a
// fração; "poucos casos" e a frase sem casos; o período e os filtros na URL; "Da visita à Página até a venda", "Por
// origem", "Dinheiro" e "O que melhorar"; cada bloco falhando sozinho; a resposta velha descartada; o celular a
// 390 px sem rolagem lateral; e o gráfico por semana, que passou para o relatório "Funil e conversão" de Números.
// Os primitivos `urbi-*` são elementos sem registro: o teste lê o que a tela entregou a eles. Sem Playwright
// instalado (o CI do kit não traz navegador), pula.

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
import { renderHoje, aoAbrirHoje, cabecalhoHoje } from './frontend/telas/inicio';
import { renderNumeros, aoAbrirNumeros, cabecalhoNumeros } from './frontend/telas/desempenho';
import { voltarDoCabecalho } from './frontend/cabecalho';
const taxa = (num, den, pct, texto, extra = {}) => ({ num, den, pct, forma: pct === null ? (den === 0 ? 'frase' : 'fracao') : 'porcentagem', texto, ...extra });
const CENARIOS = {
  cheio: {
    contato_venda: taxa(2, 38, 5.3, '5,3% · 2 de 38', { coorte_dias: 90, anterior: { num: 2, den: 44, pct: 4.5 } }),
    anuncio_contato: taxa(38, 1810, 2.1, '2,1% · 38 de 1.810'),
    contato_visita: taxa(12, 38, 31.6, '31,6% · 12 de 38'),
    visita_venda: taxa(2, 12, 16.7, '16,7% · 2 de 12', { coorte_dias: 90 }),
  },
  poucos: {
    contato_venda: taxa(1, 6, null, '1 de 6 · poucos casos', { coorte_dias: 90 }),
    anuncio_contato: taxa(3, 8, null, '3 de 8 · poucos casos'),
    contato_visita: taxa(2, 6, null, '2 de 6 · poucos casos'),
    visita_venda: taxa(0, 0, null, 'Ainda sem visitas neste período', { coorte_dias: 90 }),
  },
};
const passo = (p, contagem, passagem) => ({ passo: p, contagem, passagem });
const FUNIL = [
  passo('viram_anuncios', 1810, null),
  passo('contato', 38, taxa(38, 1810, 2.1, '1810 → 38 · 2,1%')),
  passo('marcaram_visita', 14, taxa(14, 38, 36.8, '38 → 14 · 36,8%')),
  passo('visitaram', 12, taxa(12, 14, 85.7, '14 → 12 · 85,7%')),
  passo('proposta', 5, taxa(5, 12, null, '12 → 5 · poucos casos')),
  passo('compraram', 2, taxa(2, 5, null, '5 → 2 · poucos casos')),
];
const ponto = (inicio, num, den) => ({ inicio, contato_visita: { num, den, pct: den >= 10 ? Math.round((num / den) * 1000) / 10 : null } });
const conversao = (cenario, dias, filtros) => ({
  periodo: { de: '', ate: '' }, dias,
  filtros: { imovel_id: Number(new URLSearchParams(filtros).get('imovel_id')) || null, tipo: new URLSearchParams(filtros).get('tipo') }, taxas: CENARIOS[cenario], funil: FUNIL,
  evolucao: [ponto('2026-11-16', 5, 12), ponto('2026-11-23', 6, 12), ponto('2026-11-30', 4, 9)],
  evolucao_anterior: [ponto('2026-08-18', 3, 12), ponto('2026-08-25', 1, 3), ponto('2026-09-01', 4, 13)],
  por_origem: [
    { canal: 'pagina', contatos: 21, visitas: 6, propostas: 2, vendas: 1, contato_venda: taxa(1, 21, 4.8, '4,8% · 1 de 21') },
    { canal: 'instagram', contatos: 11, visitas: 3, propostas: 1, vendas: 0, contato_venda: taxa(0, 11, 0, '0% · 0 de 11') },
    { canal: 'indicacao', contatos: 6, visitas: 3, propostas: 2, vendas: 1, contato_venda: taxa(1, 6, null, '1 de 6 · poucos casos') },
  ],
  sem_imovel: filtros.includes('imovel_id=') ? 9 : null,
});
const kpisDe = (leads) => ({ leads, clientes_unicos: leads, etapas: { leads, atendimento: 5, visitou: 3, proposta: 2, ganhos: 1 }, lead_atendimento: 0.8, lead_visita: 0.5, visita_proposta: 0.6, proposta_ganho: 0.5, conversao_total: 0.1, ganhos: 1, vgv_c: 100, motivos_perda: [], por_origem: [] });
window.acoes = () => (cabecalhoHoje().acoes ?? []).map((a) => a.rotulo);
window.cenario = 'cheio';
window.chamadas = [];
window.navegou = [];
window.falhar = {};
window.segurar = false;
window.presos = [];
window.formularios = [];
window.resposta = null;
window.contasTeste = [{ id: 100, nome: 'A' }, { id: 200, nome: 'B' }];
window.urbiVerso = {
  subRota: () => location.pathname.replace(/^\\/portal_corretor/, '') || '/',
  href: (s) => '/portal_corretor' + s,
  navegarSub: (s) => window.navegou.push(s),
  usuario: () => ({ id: 1, nome: 'Marina' }),
  contexto: () => ({ conta: { resolucao: 'escopado', contas: window.contasTeste, contaEscrita: 100 } }),
  notificar: () => {},
  alertar: async () => {},
  confirmar: async () => true,
  formulario: async (o) => { window.formularios.push(o); return window.resposta; },
  api: async (rota, op) => {
    const [caminho, busca = ''] = rota.split('?');
    window.chamadas.push({ rota, conta: op?.headers?.['X-Conta'] ?? null });
    const dias = Number(new URLSearchParams(busca).get('dias') ?? 30);
    if (window.falhar[caminho]) throw Object.assign(new Error('fora'), { status: window.falhar[caminho] });
    if (window.segurar && caminho === '/numeros') await new Promise((r) => window.presos.push(r));
    if (caminho === '/inicio') {
      return { fila: [], passagens: [], agenda_hoje: [], primeiros_passos: [], sem_creci: false, semana: null, demo_disponivel: false,
                resultados: { dias: 7, periodo: { de: '', ate: '' }, tem_negocios: true, leads_novos: 1, tempo_primeiro_contato_min: null, leads_com_contato: 0, leads_total: 1, visitas_marcadas: 0, negocios_abertos: 7,
          comissao_em_jogo_c: 3800000, origens: [], indisponivel: {}, parcial: false,
          ...(window.semDinheiro
            ? { vendido_mes: { valor_c: null, negocios: 0 }, comissao_fechada_mes: { valor_c: null, negocios: 0 }, comissao_prevista: { valor_c: null, negocios: 0, sem_ponderar_c: null } }
            : { vendido_mes: { valor_c: 123000000, negocios: 2 }, comissao_fechada_mes: { valor_c: 6150000, negocios: 2 }, comissao_prevista: { valor_c: 3800000, negocios: 7, sem_ponderar_c: 9000000 } }) } };
    }
    if (caminho === '/numeros') {
      return { dias, origem: null, origens_disponiveis: ['pagina', 'instagram'], conversao: conversao(window.cenario, dias, busca),
        o_que_melhorar: { texto: 'Você perdeu 3 negócios por preço.', motivo: 'preco', clientes: 3, perdido_desde: '2026-09-25' }, primeiro_contato: { texto: '18 min' }, indisponiveis: window.indisponiveis ?? [], melhores_origens: [], previsao: { valor_c: null, sem_dados: 0 }, atual: kpisDe(6), anterior: kpisDe(4), por_hora: { horas: Array(24).fill(0), fora: 0, inicio: 8, fim: 19 }, serie_leads: { categorias: [], atual: [], anterior: [] } };
    }
    if (caminho === '/imoveis/7') return { id: 7, codigo: 'IM-0007', titulo: 'Casa no Lago' };
    if (caminho === '/imoveis') return { dados: [{ id: 7, codigo: 'IM-0007', titulo: 'Casa no Lago' }] };
    if (caminho === '/assistente/ia') return { assistente: true };
    return {};
  },
};
const raiz = document.getElementById('raiz');
window.tela = 'inicio';
const desenhar = () => render(window.tela === 'inicio' ? renderHoje(desenhar) : renderNumeros(desenhar), raiz);
window.desenhar = desenhar;
window.desenharVoltar = () => { const d = document.body.appendChild(document.createElement('div')); render(voltarDoCabecalho(cabecalhoNumeros()), d); return d.querySelector('urbi-botao-voltar'); };
// O texto de um pedaço que a tela entregou a um primitivo sem registro (célula ou item de lista).
window.textoDe = (modelo) => { const d = document.createElement('div'); render(modelo, d); return window.profundo(d); };
window.abrir = () => { (window.tela === 'inicio' ? aoAbrirHoje : aoAbrirNumeros)(); desenhar(); };
window.profundo = (no) => {
  if (!no) return '';
  const partes = [];
  const andar = (n) => {
    if (n.nodeType === 3) partes.push(n.textContent);
    if (n.nodeType === 1) for (const a of ['titulo', 'mensagem', 'rotulo', 'label']) if (n.getAttribute(a)) partes.push(n.getAttribute(a));
    if (n.shadowRoot) andar(n.shadowRoot);
    for (const f of n.childNodes) andar(f);
  };
  andar(no);
  return partes.join(' ').replace(/\\s+/g, ' ').trim();
};
window.todos = (raiz, seletor) => {
  const achados = [];
  const fila = [raiz];
  while (fila.length) {
    const n = fila.shift();
    for (const e of n.querySelectorAll?.('*') ?? []) {
      if (e.matches(seletor)) achados.push(e);
      if (e.shadowRoot) fila.push(e.shadowRoot);
    }
  }
  return achados;
};
window.kpis = () => window.todos(document, 'urbi-kpi').map((k) => [k.getAttribute('rotulo'), String(k.valor).replace(/\\u00a0/g, ' ')]);
`;

async function montar(pw: any, tela: 'inicio' | 'conversao', opcoes: { cenario?: string; largura?: number; url?: string; antes?: Record<string, unknown>; cartoes?: number } = {}) {
  const pacote = await build({ stdin: { contents: ENTRADA, resolveDir: process.cwd(), loader: 'ts' }, bundle: true, write: false, format: 'iife', target: 'es2022', tsconfig: 'tsconfig.json', logLevel: 'silent' });
  const html = `<!doctype html><html><head><meta charset="utf-8"></head><body><div id="raiz"></div><script>${pacote.outputFiles[0].text}</script></body></html>`;
  const navegador = await pw.chromium.launch();
  const pagina = await navegador.newPage({ viewport: { width: opcoes.largura ?? 1440, height: 900 } });
  await pagina.route(`${ORIGEM}/**`, (r: any) => r.fulfill({ contentType: 'text/html', body: html }));
  await pagina.goto(`${ORIGEM}/portal_corretor${opcoes.url ?? (tela === 'inicio' ? '/?aba=conversao' : '/numeros')}`);
  await pagina.evaluate(([t, c, antes]: [string, string, Record<string, unknown>]) => {
    const w = window as any;
    Object.assign(w, antes);
    w.tela = t;
    w.cenario = c;
    w.abrir();
  }, [tela, opcoes.cenario ?? 'cheio', opcoes.antes ?? {}]);
  try {
    await pagina.waitForFunction((n: number) => (window as any).todos(document, 'urbi-card').length >= n, opcoes.cartoes ?? 3, { timeout: 5000 });
  } catch (e) {
    await navegador.close(); // aberto, ele segura o processo do teste
    throw e;
  }
  await pagina.waitForTimeout(100);
  return { navegador, pagina };
}

/** Todo "%" do texto vem com a contagem real ao lado: "N de M" ou "N → M". */
function percentualSemContagem(texto: string): string[] {
  const sobras: string[] = [];
  for (const m of texto.matchAll(/\d+(?:[.,]\d+)?%/g)) {
    const janela = texto.slice(Math.max(0, m.index - 18), m.index + m[0].length + 18);
    if (!/\d[\d.]* de \d[\d.]*|\d[\d.]* → \d[\d.]*/.test(janela)) sobras.push(janela);
  }
  return sobras;
}

const texto = (pagina: any) => pagina.evaluate(() => (window as any).profundo(document.getElementById('raiz')));
const leituras = (pagina: any) => pagina.evaluate(() => (window as any).chamadas.filter((c: any) => c.rota.startsWith('/numeros')).map((c: any) => c.rota));
const atalho = (pagina: any, id: string) =>
  pagina.evaluate((i: string) => (window as any).todos(document, 'urbi-chips-atalho')[0].dispatchEvent(new CustomEvent('urbi:chip-atalho:click', { detail: { id: i } })), id);
const botao = (pagina: any, rotulo: RegExp) =>
  pagina.evaluate((r: string) => (window as any).todos(document, 'urbi-botao').find((b: Element) => new RegExp(r).test(b.textContent!.trim())).click(), rotulo.source);

function tela(nome: string, opcoes: Parameters<typeof montar>[2] & { qual?: 'inicio' | 'conversao' }, corpo: (pagina: any) => Promise<void>) {
  test(nome, async (t) => {
    const pw = playwright();
    if (!pw) return t.skip('Playwright não instalado neste ambiente');
    const { navegador, pagina } = await montar(pw, opcoes.qual ?? 'inicio', opcoes);
    try {
      await corpo(pagina);
    } finally {
      await navegador.close();
    }
  });
}

tela('aba Conversão: 90 dias por padrão, quatro taxas com a fração, funil, origem, dinheiro e O que melhorar', {}, async (pagina) => {
  const k = await pagina.evaluate(() => (window as any).kpis());
  assert.deepEqual(k.map(([, v]: string[]) => v), ['5,3%', '2,1%', '31,6%', '16,7%']);
  assert.deepEqual(k.map(([r]: string[]) => /2 de 38|38 de 1\.810|12 de 38|2 de 12/.test(r)), [true, true, true, true], 'cada taxa com a fração no rótulo');
  assert.ok((await leituras(pagina)).includes('/numeros?dias=90'), 'abre em 90 dias');
  const d = await pagina.evaluate(() => {
    const w = window as any;
    const [funil, origem] = w.todos(document, 'urbi-tabela');
    return {
      cartoes: w.todos(document, 'urbi-card').map((c: Element) => c.getAttribute('titulo')),
      chips: w.todos(document, 'urbi-chips-atalho').map((c: any) => c.opcoes.map((o: any) => o.rotulo)),
      funil: funil.linhas.map((l: any) => [l.passo, l.pessoas, l.adiante]),
      origem: origem.colunas.map((c: any) => c.label),
      estilos: w.todos(document, '#raiz [style]').length,
    };
  });
  assert.deepEqual(d.cartoes, ['Da visita à Página até a venda', 'Por origem', 'Dinheiro', 'O que melhorar']);
  assert.deepEqual(d.chips, [['30 dias', '90 dias', '12 meses']]);
  assert.equal(d.funil.length, 6);
  assert.deepEqual(d.funil[0].slice(1), ['1.810', '1810 → 38 · 2,1%']);
  assert.equal(d.funil[5][2], '—', 'o último passo não tem passo seguinte');
  assert.deepEqual(d.origem, ['Origem', 'Contatos', 'Visitas', 'Vendas']);
  const linhas = await pagina.evaluate(() => {
    const w = window as any;
    const [funil, origem] = w.todos(document, 'urbi-tabela');
    const adiante = funil.colunas[2];
    return {
      origem: origem.linhas.map((l: any) => [w.textoDe(origem.colunas[0].render(l)), l.contatos, l.visitas, l.vendas]),
      pessoas: funil.colunas[1].alinhamento,
      adiante: [adiante.alinhamento ?? null, w.textoDe(adiante.render(funil.linhas[1]))],
    };
  });
  assert.deepEqual(linhas.origem, [
    ['Minha página 2 propostas · contato vira venda: 4,8% · 1 de 21', 21, 6, 1],
    ['Instagram 1 proposta · contato vira venda: 0% · 0 de 11', 11, 3, 0],
    ['Indicação 2 propostas · contato vira venda: 1 de 6 · poucos casos', 6, 3, 1],
  ]);
  assert.equal(linhas.pessoas, 'direita');
  assert.deepEqual(linhas.adiante, [null, '38 → 14 · 36,8%'], '"Passaram adiante" à esquerda');
  assert.equal(d.estilos, 0);
  assert.deepEqual(await pagina.evaluate(() => (window as any).acoes()), ['Exportar CSV'], 'o CSV mora no menu da tela');
  const t = await texto(pagina);
  assert.match(t, /De cada 100 pessoas que entraram em contato, 5 compraram \(2 de 38\)\. Nos 90 dias anteriores foram 4,5% \(2 de 44\)\./);
  assert.match(t, /Tempo até o primeiro contato: 18 min/);
  assert.deepEqual(percentualSemContagem(t), [], 'todo "%" aparece com "N de M"');
  assert.match(t, /Vendido no mês R\$ 1\.230\.000 · 2 vendas/);
  assert.match(t, /Comissão fechada no mês R\$ 61\.500 · 2 negócios/);
  assert.match(t, /Comissão prevista R\$ 38\.000 · 7 negócios abertos, pela chance de cada etapa/);
  assert.match(t, /Você perdeu 3 negócios por preço\./);
  await botao(pagina, /^Ver os 3 clientes$/);
  assert.equal(await pagina.evaluate(() => (window as any).navegou.at(-1)), '/clientes?perdido_motivo=preco&perdido_desde=2026-09-25');
});

tela('período e filtros ficam na URL e refazem a leitura; "Comparar: Não" tira a comparação', {}, async (pagina) => {
  await atalho(pagina, '30');
  await pagina.waitForFunction(() => (window as any).chamadas.some((c: any) => c.rota === '/numeros?dias=30'));
  assert.match(await pagina.evaluate(() => location.search), /dias=30/);
  await atalho(pagina, '365');
  await pagina.waitForFunction(() => (window as any).chamadas.some((c: any) => c.rota === '/numeros?dias=365'));
  await pagina.evaluate(() => ((window as any).resposta = { imovel: 7, origem: 'instagram', tipo: 'casa', comparar: '0' }));
  await botao(pagina, /^Filtros$/);
  await pagina.waitForFunction(() => (window as any).chamadas.some((c: any) => c.rota === '/numeros?dias=365&origem=instagram&imovel_id=7&tipo=casa'));
  const campos = await pagina.evaluate(() => (window as any).formularios[0].campos.map((c: any) => [c.nome, c.tipo]));
  assert.deepEqual(campos, [['imovel', 'busca'], ['origem', 'selecao'], ['tipo', 'selecao'], ['comparar', 'selecao']]);
  await pagina.waitForFunction(() => /9 negócios ainda sem imóvel ficam de fora/.test((window as any).profundo(document.getElementById('raiz'))));
  const t = await texto(pagina);
  assert.match(t, /Filtros \(4\)/);
  assert.match(t, /5 compraram \(2 de 38\)\./);
  assert.doesNotMatch(t, /dias anteriores foram/);
});

tela('a resposta de um período antigo não cobre a do novo', {}, async (pagina) => {
  await pagina.evaluate(() => ((window as any).segurar = true));
  await atalho(pagina, '30');
  await pagina.waitForTimeout(30);
  await pagina.evaluate(() => (window as any).desenhar());
  await atalho(pagina, '365');
  await pagina.waitForFunction(() => (window as any).presos.length === 2);
  await pagina.evaluate(async () => {
    const w = window as any;
    w.cenario = 'poucos';
    w.presos[1]();
    await new Promise((r) => setTimeout(r, 30));
    w.cenario = 'cheio';
    w.presos[0]();
    await new Promise((r) => setTimeout(r, 30));
  });
  assert.match(await texto(pagina), /De 6 pessoas que entraram em contato, 1 comprou \(poucos casos\)\./);
});

tela('cada bloco falha sozinho: sem o /inicio, o dinheiro tem o "tentar de novo" e o resto fica', { antes: { falhar: { '/inicio': 500 } } }, async (pagina) => {
  assert.equal(await pagina.evaluate(() => (window as any).kpis().length), 4);
  let t = await texto(pagina);
  assert.match(t, /Da visita à Página até a venda/);
  assert.match(t, /Não foi possível calcular o dinheiro agora\./);
  assert.doesNotMatch(t, /Vendido no mês/);
  await pagina.evaluate(() => ((window as any).falhar = {}));
  await botao(pagina, /^Tentar de novo$/);
  await pagina.waitForFunction(() => /Vendido no mês/.test((window as any).profundo(document.getElementById('raiz'))));
  t = await texto(pagina);
  assert.match(t, /R\$ 1\.230\.000 · 2 vendas/);
  assert.doesNotMatch(t, /Não foi possível calcular o dinheiro/);
});

tela('sem o /numeros, a falha aparece com "tentar de novo" e o dinheiro continua', {}, async (pagina) => {
  await pagina.evaluate(() => {
    const w = window as any;
    w.falhar = { '/numeros': 500 };
  });
  await atalho(pagina, '30');
  await pagina.waitForTimeout(150);
  const d = await pagina.evaluate(() => {
    const w = window as any;
    return { erros: w.todos(document, 'urbi-estado-vazio, urbi-banner, urbi-estado-erro').map((e: Element) => e.outerHTML), texto: w.profundo(document.getElementById('raiz')), kpis: w.kpis().length };
  });
  assert.match(d.texto + d.erros.join(' '), /Não foi possível carregar a conversão\./);
  assert.match(d.texto, /Comissão prevista/, 'o dinheiro não depende da conversão');
  assert.equal(d.kpis, 0, 'os números de 90 dias não aparecem como se fossem de 30');
});

tela('poucos casos mostram só a fração; sem casos, traço e frase, nunca "0%"', { cenario: 'poucos' }, async (pagina) => {
  const k = await pagina.evaluate(() => (window as any).kpis().map(([, v]: string[]) => v));
  assert.deepEqual(k, ['poucos casos', 'poucos casos', 'poucos casos', '—']);
  const t = await texto(pagina);
  assert.match(t, /1 de 6/);
  assert.match(t, /Ainda sem visitas neste período/);
});

tela('no celular (390 px): sem rolagem lateral, com listas no lugar das tabelas', { largura: 390 }, async (pagina) => {
  const m = await pagina.evaluate(() => ({ largura: document.documentElement.scrollWidth, janela: window.innerWidth, kpis: (window as any).kpis().length, tabelas: (window as any).todos(document, 'urbi-tabela').length }));
  assert.ok(m.largura <= m.janela, `nada passa da borda: ${m.largura} > ${m.janela}`);
  assert.deepEqual([m.kpis, m.tabelas], [4, 0]);
  const origem = await pagina.evaluate(() => {
    const w = window as any;
    const lista = w.todos(document, 'urbi-lista').find((l: any) => l.itens?.[0]?.canal);
    return lista.itens.map((i: any) => w.textoDe(lista.render_item(i)));
  });
  assert.deepEqual(origem, [
    'Minha página 21 contatos · 6 visitas · 1 venda 2 propostas · contato vira venda: 4,8% · 1 de 21',
    'Instagram 11 contatos · 3 visitas · 0 vendas 1 proposta · contato vira venda: 0% · 0 de 11',
    'Indicação 6 contatos · 3 visitas · 1 venda 2 propostas · contato vira venda: 1 de 6 · poucos casos',
  ]);
});

tela('Números, "Funil e conversão": o gráfico por semana e a frase continuam, sem a aba Conversão por lá', { qual: 'conversao', url: '/numeros?relatorio=funil' }, async (pagina) => {
  await pagina.waitForFunction(() => (window as any).todos(document, 'urbi-grafico-linha').length > 0);
  const d = await pagina.evaluate(() => {
    const w = window as any;
    const g = w.todos(document, 'urbi-grafico-linha')[0];
    return { formato: g.getAttribute('formato'), series: g.series.map((s: any) => [s.rotulo, s.valores]) };
  });
  assert.equal(d.formato, 'porcentagem');
  assert.equal(d.series.length, 2);
  assert.deepEqual(d.series[0][1], [41.7, 50, null], 'só o que a rota devolveu: poucos casos é lacuna');
  assert.match(await texto(pagina), /Nos 90 dias anteriores foram 4,5% \(2 de 44\)\./);
});

tela('Números com "Comparar" desligado: o gráfico semanal não desenha o período anterior nem a frase o cita', { qual: 'conversao', url: '/numeros?relatorio=funil&comparar=0' }, async (pagina) => {
  await pagina.waitForFunction(() => (window as any).todos(document, 'urbi-grafico-linha').length > 0);
  const series = await pagina.evaluate(() => (window as any).todos(document, 'urbi-grafico-linha')[0].series.map((s: any) => s.rotulo));
  assert.deepEqual(series, ['Estes 30 dias']);
  const t = await texto(pagina);
  assert.match(t, /5 compraram \(2 de 38\)\./);
  assert.doesNotMatch(t, /dias anteriores foram/);
});

for (const largura of [1440, 390]) {
  tela(`Números, "Funil e conversão" a ${largura} px: imóvel e tipo filtram o gráfico semanal e somem ao trocar de relatório`, { qual: 'conversao', url: '/numeros?relatorio=funil', largura }, async (pagina) => {
    await pagina.evaluate(() => ((window as any).resposta = { imovel: 7, tipo: 'casa' }));
    await botao(pagina, /^Filtros$/);
    await pagina.waitForFunction(() => (window as any).chamadas.some((c: any) => c.rota === '/numeros?dias=30&imovel_id=7&tipo=casa'));
    await pagina.waitForFunction(() => /9 negócios ainda sem imóvel ficam de fora/.test((window as any).profundo(document.getElementById('raiz'))));
    assert.deepEqual(await pagina.evaluate(() => (window as any).formularios[0].campos.map((c: any) => [c.nome, c.tipo])), [['imovel', 'busca'], ['tipo', 'selecao']]);
    const t = await texto(pagina);
    assert.match(t, /Filtros \(2\)/);
    assert.match(t, /De todos os imóveis: o filtro por imóvel e tipo não vale aqui\./, '"O que melhorar" não segue o filtro, e diz isso');
    const m = await pagina.evaluate(() => ({ search: location.search, largura: document.documentElement.scrollWidth, janela: window.innerWidth, grafico: (window as any).todos(document, 'urbi-grafico-linha').length }));
    assert.match(m.search, /imovel=7/);
    assert.match(m.search, /tipo=casa/);
    assert.equal(m.grafico, 1);
    assert.ok(m.largura <= m.janela, 'nada passa da borda');
    // A planilha diz a que imóvel e tipo os números respondem.
    await pagina.evaluate(() => {
      URL.createObjectURL = (b: any) => ((window as any).baixado = b, 'blob:teste');
      HTMLAnchorElement.prototype.click = () => {};
    });
    await botao(pagina, /^Exportar CSV$/);
    const csv = await pagina.evaluate(() => (window as any).baixado.text());
    assert.match(csv, /Imóvel;IM-0007 · Casa no Lago;/);
    assert.match(csv, /Tipo;Casa;/);
    const escolher = (id: string) =>
      pagina.evaluate((i: string) => {
        const w = window as any;
        const lista = w.todos(document, 'urbi-lista').find((l: any) => l.itens?.some((x: any) => x.id === 'funil'));
        lista.dispatchEvent(new CustomEvent('urbi:lista-click', { detail: { item: { id: i } } }));
      }, id);
    // Tocar no relatório já aberto mantém o filtro.
    await escolher('funil');
    await pagina.waitForTimeout(50);
    const mesmo = await pagina.evaluate(() => ({ search: location.search, rota: (window as any).chamadas.at(-1).rota }));
    assert.match(mesmo.search, /imovel=7/);
    assert.match(mesmo.search, /tipo=casa/);
    assert.equal(mesmo.rota, '/numeros?dias=30&imovel_id=7&tipo=casa');
    // Outro relatório não tem esse filtro: ele sai do endereço e do pedido.
    await escolher('origem');
    await pagina.waitForFunction(() => (window as any).chamadas.at(-1).rota === '/numeros?dias=30');
    assert.equal(await pagina.evaluate(() => location.search), '?relatorio=origem');
    await pagina.evaluate(() => (window as any).desenhar());
    assert.doesNotMatch(await texto(pagina), /Filtros|ainda sem imóvel/);
  });
}

tela('Números: um link com imóvel e tipo em outro relatório não os manda no pedido', { qual: 'conversao', url: '/numeros?relatorio=origem&imovel=7&tipo=casa', cartoes: 2 }, async (pagina) => {
  assert.deepEqual([...new Set(await leituras(pagina))], ['/numeros?dias=30']);
  assert.doesNotMatch(await texto(pagina), /Filtros/);
});

tela('Números: enquanto o imóvel novo não chega, os números do anterior não ficam à vista', { qual: 'conversao', url: '/numeros?relatorio=funil' }, async (pagina) => {
  await pagina.evaluate(() => Object.assign(window as any, { resposta: { imovel: 7 }, segurar: true }));
  await botao(pagina, /^Filtros$/);
  await pagina.waitForFunction(() => (window as any).presos.length === 1);
  await pagina.evaluate(() => (window as any).desenhar());
  assert.equal(await pagina.evaluate(() => (window as any).todos(document, 'urbi-grafico-linha').length), 0);
  await pagina.evaluate(() => (window as any).presos[0]());
  await pagina.waitForFunction(() => (window as any).todos(document, 'urbi-grafico-linha').length === 1);
});

tela('Números tem o Voltar para a aba Conversão do Início', { qual: 'conversao', url: '/numeros?relatorio=funil' }, async (pagina) => {
  const d = await pagina.evaluate(() => {
    const w = window as any;
    const v = w.desenharVoltar();
    v.dispatchEvent(new CustomEvent('urbi:voltar', { cancelable: true }));
    return { texto: v.getAttribute('texto'), href: v.getAttribute('href'), navegou: w.navegou };
  });
  assert.deepEqual(d, { texto: 'Conversão', href: '/portal_corretor/?aba=conversao', navegou: ['/?aba=conversao'] });
});

tela('?comparar=0 aberto direto pelo endereço: a frase sem o período anterior', { url: '/?aba=conversao&comparar=0' }, async (pagina) => {
  const t = await texto(pagina);
  assert.match(t, /5 compraram \(2 de 38\)\./);
  assert.doesNotMatch(t, /dias anteriores foram/);
  assert.match(t, /Tempo até o primeiro contato: 18 min(?! \()/, 'comparar não é filtro');
});

for (const filtro of ['imovel=7', 'origem=instagram', 'tipo=casa']) {
  tela(`com o filtro ${filtro}, o tempo até o primeiro contato avisa que não é filtrado`, { url: `/?aba=conversao&${filtro}` }, async (pagina) => {
    assert.match(await texto(pagina), /Tempo até o primeiro contato: 18 min \(de todos os clientes do período; o filtro não vale aqui\)/);
  });
}

tela('o tempo até o primeiro contato some quando a rota o dá como indisponível', { antes: { indisponiveis: ['tempo_primeiro_contato'] } }, async (pagina) => {
  const t = await texto(pagina);
  assert.match(t, /5 compraram/);
  assert.doesNotMatch(t, /Tempo até o primeiro contato/);
});

tela('sem nenhum valor no dinheiro: traço e frase, nunca zero', { antes: { semDinheiro: true } }, async (pagina) => {
  const t = await texto(pagina);
  assert.match(t, /Vendido no mês — · Nenhuma venda neste mês/);
  assert.match(t, /Comissão fechada no mês — · Nenhuma comissão fechada neste mês/);
  assert.match(t, /Comissão prevista — · Nenhum negócio aberto com comissão/);
  assert.doesNotMatch(t, /R\$/);
});
