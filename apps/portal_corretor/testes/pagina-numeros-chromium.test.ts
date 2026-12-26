import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { build } from 'esbuild';

// Números (P10) no Padrão B (a Página está em pagina-r5-chromium) (B7, issue #96) no DOM de verdade (Chromium). Trava a
// estrutura: as três colunas da moldura, o que cada uma mostra e os dados entregues aos primitivos.
// Os `urbi-*` são elementos sem registro. Sem Playwright instalado, pula.

function playwright(): any {
  try {
    return createRequire(import.meta.url)('playwright');
  } catch {
    return null;
  }
}

const ORIGEM = 'https://app.exemplo';

const kpis = (leads: number) => ({
  leads, clientes_unicos: leads, etapas: { leads, atendimento: 5, visitou: 3, proposta: 2, ganhos: 1 },
  lead_atendimento: 0.833, lead_visita: 0.5, visita_proposta: 0.667, proposta_ganho: 0.5, conversao_total: 0.167,
  ganhos: 1, ciclo_medio_dias: 20, vgv_c: 145000000, captacoes: 0, visitas: 3,
  motivos_perda: [{ motivo: 'sem_resposta', quantidade: 2 }],
  por_origem: [{ canal: 'instagram', leads: 3, visitaram: 2, ganhos: 1, abertos: 2, perdidos: 0 }, { canal: 'pagina', leads: 3, visitaram: 1, ganhos: 0, abertos: 3, perdidos: 0 }],
});

const ENTRADA = `
import { render } from 'lit';
import { aoMudarFrase } from './frontend/cabecalho';
import { desenharCabecalho } from './testes/apoio-cabecalho';
import { aoAbrirNumeros, cabecalhoNumeros, renderNumeros } from './frontend/telas/desempenho';
window.navegou = [];
window.litRender = render;
window.urbiVerso = {
  subRota: () => location.pathname.replace(/^\\/portal_corretor/, '') || '/',
  href: (s) => '/portal_corretor' + s,
  navegarSub: (s) => window.navegou.push(s),
  usuario: () => ({ id: 1, nome: 'Corretor' }),
  contexto: () => window.contasTeste
    ? { conta: { resolucao: 'escopado', contas: window.contasTeste } }
    : { conta: { resolucao: 'escopado', contas: [{ id: 100, nome: 'A' }], contaEscrita: 100 } },
  notificar: () => {},
  alertar: async () => {},
  api: async (rota, opcoes) => {
    const [caminho] = rota.split('?');
    if (caminho === '/numeros/negociacao') {
      window.ultimaNegociacao = rota;
      // Cenário de duas contas: cada leitura espera o seu portão e devolve números próprios da conta.
      const conta = Number(opcoes?.headers?.['X-Conta'] ?? 0);
      if (conta) await window.portao[conta];
      const vazio = { propostas_recebidas: 0, encerradas: 0, ganhas: 0, taxa_acordo: null, desconto_medio: null, rodadas_medias: null, dentro_zopa: null, zopa_sem_estimativa: 0, objecoes: [], sugestoes_enviadas: 0, sugestoes_sem_edicao: 0, taxa_sem_edicao: null };
      return {
        dias: 30, periodo: { de: '2026-10-06T00:00:00.000Z', ate: '2026-11-05T00:00:00.000Z' },
        atual: { propostas_recebidas: conta === 200 ? 9 : 5, encerradas: 4, ganhas: 3, taxa_acordo: 0.75, desconto_medio: 0.075, rodadas_medias: 3, dentro_zopa: null, zopa_sem_estimativa: 3,
          objecoes: [{ categoria: 'preco', quantidade: 2 }, { categoria: 'decisao_compartilhada', quantidade: 1 }], sugestoes_enviadas: 3, sugestoes_sem_edicao: 2, taxa_sem_edicao: 0.667 },
        anterior: { ...vazio, propostas_recebidas: 2, desconto_medio: 0.045, rodadas_medias: 2.5, taxa_sem_edicao: 0.5, objecoes: [{ categoria: 'preco', quantidade: 1 }] },
      };
    }
    if (caminho === '/numeros') {
      window.ultimaNumeros = rota;
      if (window.falharNumeros) throw Object.assign(new Error('fora do ar'), { status: 503 });
      return {
        dias: Number(new URLSearchParams(rota.split('?')[1] ?? '').get('dias') ?? 30), origem: null, origens_disponiveis: ['instagram', 'pagina', 'nao_informada'], periodo: { de: '2026-10-06T00:00:00.000Z', ate: '2026-11-05T00:00:00.000Z' },
        atual: ${JSON.stringify(kpis(6))}, anterior: ${JSON.stringify(kpis(4))},
        previsao: { valor_c: 10482500, sem_dados: 0 },
        serie_leads: { categorias: ['01/10', '02/10'], atual: [3, 3], anterior: [2, 2] },
        por_hora: { horas: [1,0,0,0,0,0,0,0,0,1,1,1,0,0,0,0,0,0,0,0,1,0,0,1], fora: 3, inicio: 8, fim: 19 },
        melhores_origens: [{ canal: 'instagram', leads: 3, visitaram: 2, ganhos: 1, abertos: 2, perdidos: 0 }, { canal: 'pagina', leads: 3, visitaram: 1, ganhos: 0, abertos: 3, perdidos: 0 }],
        o_que_melhorar: { texto: '67% das visitas viram proposta, mas só 50% dos contatos chegam à visita: é aí que mais se perde.', motivo: 'sem_resposta', clientes: 2, perdido_desde: '2026-10-06T00:00:00.000Z' },
        conteudo: { publicadas: 4, publicadas_anterior: 2 },
      };
    }
    return {};
  },
};
const raiz = document.getElementById('raiz');
const desenhar = () => { render(renderNumeros(desenhar), raiz); desenharCabecalho(cabecalhoNumeros()); };
aoMudarFrase(() => desenharCabecalho(cabecalhoNumeros()));
window.desenhar = desenhar;
window.abrir = () => { desenhar(); aoAbrirNumeros(); };
`;

// O primitivo `urbi-3-colunas` não é registrado neste teste (só a prévia é real); este CSS, só do teste,
// reproduz o desktop documentado (as duas colunas visíveis, D-155: esquerda e direita com as larguras da
// referência, o centro vazio) para a medição provar que as duas colunas são filhas diretas da moldura, nos
// slots certos, com conteúdo e lado a lado. As larguras de cada referência: moldura-espaco-chromium.
const MOLDURA_DE_TESTE = 'pc-moldura{display:block}pc-moldura>urbi-hospedeiro{display:block;min-width:0;grid-row:1}pc-moldura>[slot=esquerda]{grid-column:1}pc-moldura>[slot=centro]{grid-column:2}pc-moldura>[slot=direita]{grid-column:3}';
// O primitivo do teste, na sombra do `pc-moldura`, onde a folha do documento não entra.
const TRES_COLUNAS = `<script>customElements.define('urbi-3-colunas', class extends HTMLElement { connectedCallback() { this.style.cssText = 'display:grid;grid-template-columns:minmax(0,1fr) 0 minmax(0,1fr);gap:8px;width:100%'; } });</script>`;

const PROFUNDO = `
window.profundo = (no) => {
  if (!no) return '';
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
window.todos = (raiz, seletor) => {
  const fila = [raiz];
  const achados = [];
  while (fila.length) {
    const n = fila.shift();
    if (n.shadowRoot) fila.push(n.shadowRoot);
    for (const e of n.querySelectorAll?.(seletor) ?? []) achados.push(e);
    for (const e of n.querySelectorAll?.('*') ?? []) if (e.shadowRoot) fila.push(e.shadowRoot);
  }
  return achados;
};
`;

test('Números no Chromium: duas colunas (D-155), relatórios, O que melhorar e Ver os N clientes', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const pacote = await build({
    stdin: { contents: ENTRADA, resolveDir: process.cwd(), loader: 'ts' },
    bundle: true,
    write: false,
    format: 'iife',
    target: 'es2022',
    tsconfig: 'tsconfig.json',
    logLevel: 'silent',
  });
  const html = `<!doctype html><html><head><meta charset="utf-8"><style>${MOLDURA_DE_TESTE}</style></head><body><div id="raiz"></div>${TRES_COLUNAS}<script>${PROFUNDO}</script><script>${pacote.outputFiles[0].text}</script></body></html>`;
  const navegador = await pw.chromium.launch();
  try {
    const pagina = await navegador.newPage({ viewport: { width: 1440, height: 900 } });
    const erros: string[] = [];
    pagina.on('pageerror', (e: Error) => erros.push(e.message));
    await pagina.route(`${ORIGEM}/**`, (r: any) => r.fulfill({ contentType: 'text/html', body: html }));
    const esperar = () => pagina.waitForTimeout(120);
    // Moldura de duas colunas medida (D-155): lado a lado, sem sobreposição, cada uma com largura.
    const medirMoldura = async (tela: string) => {
      const m = await pagina.evaluate(() => {
        const c = document.querySelector('pc-moldura')!;
        const caixa = (s: string) => {
          const e = c.querySelector(`:scope > urbi-hospedeiro[slot="${s}"]`)!;
          const { left, right, width, height } = e.getBoundingClientRect();
          return { left, right, width, height };
        };
        return { esquerda: caixa('esquerda'), direita: caixa('direita') };
      });
      for (const k of ['esquerda', 'direita'] as const) {
        assert.ok(m[k].width > 0 && m[k].height > 0, `${tela}: coluna ${k} visível (${m[k].width}x${m[k].height})`);
      }
      assert.ok(m.esquerda.right <= m.direita.left + 0.5, `${tela}: a lista à esquerda do foco`);
      assert.equal(await pagina.evaluate(() => !!document.querySelector('pc-moldura > [slot="centro"]')), false, `${tela}: nada no centro (duas colunas visíveis)`);
    };
    const colunas = () =>
      pagina.evaluate(() => {
        const w = window as any;
        // Duas colunas (D-155): o centro e, embaixo, o que era o contexto ficam juntos no foco (slot direita).
        const c = document.querySelector('pc-moldura')!;
        const col = (s: string) => c.querySelector(`:scope > urbi-hospedeiro[slot="${s}"]`);
        return {
          url: location.pathname + location.search,
          esquerda: w.profundo(col('esquerda')),
          // O primeiro filho do foco é o centro; o resto é o que era a coluna de contexto.
          centro: w.profundo(col('direita')?.firstElementChild),
          direita: [...(col('direita')?.children ?? [])].slice(1).map((e: any) => w.profundo(e)).join(' '),
          estilos: document.querySelectorAll('#raiz style, #raiz [style]').length,
        };
      });

    // ── P10 · Números ──
    let r: any;
    await pagina.goto(`${ORIGEM}/portal_corretor/numeros?relatorio=funil`);
    await pagina.evaluate(() => (window as any).abrir('numeros'));
    await esperar();
    r = await colunas();
    const relatorios = await pagina.evaluate(() => {
      const w = window as any;
      const lista = w.todos(document.querySelector('urbi-hospedeiro[slot="esquerda"]'), 'urbi-lista')[0];
      return lista.itens.map((x: any) => x.titulo);
    });
    // Grupo 5: sem Tempo de resposta nem "Mensageiro · em breve" (#182 item 9). Rodada 5 (#455): a Conversão mora no Início.
    assert.deepEqual(relatorios, ['Funil e conversão', 'Resumo', 'Origem dos contatos', 'Conteúdo', 'Negociação']);
    assert.doesNotMatch(r.esquerda, /Créditos|em breve/, 'créditos não entram (D-87)');
    assert.match(r.centro, /Funil e conversão/);
    await medirMoldura('Números');
    const origens = await pagina.evaluate(() => {
      const w = window as any;
      return w.todos(document.querySelector('pc-moldura > urbi-hospedeiro[slot="direita"]'), 'urbi-select')[0].opcoes.map((o: any) => o.rotulo);
    });
    assert.deepEqual(origens, ['Todas as origens', 'Instagram', 'Minha página'], 'só canais do catálogo com leads');
    assert.match(r.centro, /Comparar/);
    for (const k of ['Contatos', 'Contato → visita', 'Visita → proposta', 'Ganhos', 'Até onde os contatos chegaram', 'Contatos por horário', 'Por que perdemos']) assert.match(r.centro, new RegExp(k));
    assert.match(r.centro, /3 de 6 no período/);
    const horario = await pagina.evaluate(() => {
      const w = window as any;
      const g = w.todos(document, 'urbi-grafico-colunas').find((x: any) => x.categorias.length === 24);
      return g.series.map((s: any) => [s.rotulo, s.valores.reduce((a: number, b: number) => a + b, 0)]);
    });
    assert.deepEqual(horario, [['No horário (8h–19h)', 3], ['Fora do horário', 3]]);
    assert.match(r.direita, /O que melhorar/);
    assert.match(r.direita, /Ver os 2 clientes/);
    assert.match(r.direita, /Melhores origens/);
    const melhores = await pagina.evaluate(() => {
      const w = window as any;
      // O "O que melhorar" (antes a coluna de contexto) é o último filho do foco.
      return w.todos(document.querySelector('pc-moldura > urbi-hospedeiro[slot="direita"]')!.lastElementChild, 'urbi-lista')[0].itens.map((o: any) => [o.canal, o.visitaram]);
    });
    assert.deepEqual(melhores, [['instagram', 2], ['pagina', 1]]);
    assert.match(r.direita, /Exportar CSV/);
    assert.equal(r.estilos, 0);

    // Funil e conversão: 4 KPIs do mockup, barras, contatos por horário e por que perdemos.
    await pagina.evaluate(() => {
      const w = window as any;
      const lista = w.todos(document.querySelector('urbi-hospedeiro[slot="esquerda"]'), 'urbi-lista')[0];
      lista.dispatchEvent(new CustomEvent('urbi:lista-click', { detail: { item: lista.itens[1], indice: 1 } }));
    });
    await esperar();
    r = await colunas();
    assert.match(r.url, /relatorio=resumo/);
    for (const k of ['Leads', 'Conversão total', 'Vendas', 'Comissão prevista']) assert.match(r.centro, new RegExp(k));

    // Ver os N clientes abre Clientes filtrado pelo motivo e pelo início do período.
    await pagina.evaluate(() => {
      const w = window as any;
      w.todos(document, 'urbi-botao').find((b: any) => b.textContent.includes('Ver os 2 clientes')).click();
    });
    const navegou = await pagina.evaluate(() => (window as any).navegou);
    assert.deepEqual(navegou, ['/clientes?perdido_motivo=sem_resposta&perdido_desde=2026-10-06T00%3A00%3A00.000Z']);

    // Negociação (D6): os 7 KPIs da 11.2 pelo `GET /numeros/negociacao`; sem dado, frase no lugar do número.
    await pagina.evaluate(() => {
      const w = window as any;
      const lista = w.todos(document.querySelector('urbi-hospedeiro[slot="esquerda"]'), 'urbi-lista')[0];
      lista.dispatchEvent(new CustomEvent('urbi:lista-click', { detail: { item: lista.itens[4], indice: 4 } }));
    });
    await esperar();
    r = await colunas();
    assert.match(r.url, /relatorio=negociacao/);
    assert.equal(await pagina.evaluate(() => (window as any).ultimaNegociacao), '/numeros/negociacao?dias=30');
    assert.doesNotMatch(r.centro, /Em breve/);
    for (const k of ['Propostas recebidas', 'Taxa de acordo', '3 de 4 encerradas', 'Desconto médio', 'Rodadas até o acordo', 'Acordos dentro da ZOPA',
      'Nenhum acordo com o teto do comprador estimado', 'Sugestões aprovadas sem edição', '2 de 3 enviadas', 'Objeções mais frequentes', '\\+3 que nos 30 dias anteriores',
      '\\+3 pontos que nos 30 dias anteriores', '\\+0,5 que nos 30 dias anteriores', '\\+17 pontos que nos 30 dias anteriores']) {
      assert.match(r.centro, new RegExp(k), k);
    }
    const kpisNeg = await pagina.evaluate(() =>
      (window as any).todos(document.querySelector('pc-moldura > urbi-hospedeiro[slot="direita"]'), 'urbi-kpi').map((k: any) => [k.getAttribute('rotulo'), k.valor]),
    );
    assert.deepEqual(kpisNeg, [['Propostas recebidas', '5'], ['Taxa de acordo', '75%'], ['Desconto médio', '7,5%'], ['Rodadas até o acordo', '3'], ['Sugestões aprovadas sem edição', '67%']],
      'a ZOPA sem estimativa vira frase, não número');
    const objecoes = await pagina.evaluate(() => (window as any).todos(document.querySelector('pc-moldura > urbi-hospedeiro[slot="direita"]'), 'urbi-grafico-colunas')[0].categorias);
    assert.deepEqual(objecoes, ['Preço', 'Decisão compartilhada']);
    // Comparar ligado: o período anterior ao lado, alinhado às categorias exibidas (ausente no anterior = 0).
    const serieObjecoes = await pagina.evaluate(() => (window as any).todos(document.querySelector('pc-moldura > urbi-hospedeiro[slot="direita"]'), 'urbi-grafico-colunas')[0].series);
    assert.deepEqual(serieObjecoes, [{ rotulo: 'Este período', valores: [2, 1] }, { rotulo: 'Período anterior', valores: [1, 0] }]);
    assert.equal(await pagina.evaluate(() => (window as any).todos(document.querySelector('pc-moldura > urbi-hospedeiro[slot="direita"]'), 'urbi-select').length), 0, 'sem filtro de origem neste relatório');
    assert.equal(r.estilos, 0);

    // Apelido antigo `?item=` ainda abre o relatório; o período vai à consulta.
    await pagina.goto(`${ORIGEM}/portal_corretor/numeros?item=origem&dias=90`);
    await pagina.evaluate(() => (window as any).abrir('numeros'));
    await esperar();
    r = await colunas();
    assert.match(r.centro, /Origem dos contatos/);
    assert.match(r.centro, /Leads por canal/);
    assert.equal(await pagina.evaluate(() => (window as any).ultimaNumeros), '/numeros?dias=90');

    // A leitura do filtro novo falha: os números do período anterior não ficam sob o rótulo novo.
    await pagina.goto(`${ORIGEM}/portal_corretor/numeros?relatorio=funil&dias=30`);
    await pagina.evaluate(() => (window as any).abrir('numeros'));
    await esperar();
    const kpis = () => pagina.evaluate(() => (window as any).todos(document.querySelector('pc-moldura > urbi-hospedeiro[slot="direita"]'), 'urbi-kpi').length);
    assert.ok((await kpis()) > 0, 'os números de 30 dias na tela');
    await pagina.evaluate(() => {
      (window as any).falharNumeros = true;
      history.replaceState(null, '', '/portal_corretor/numeros?relatorio=funil&dias=90');
      (window as any).abrir('numeros');
    });
    await esperar();
    assert.equal(await kpis(), 0, 'sem os números de 30 dias sob o rótulo de 90');
    assert.equal(await pagina.evaluate(() => (window as any).todos(document.querySelector('pc-moldura > urbi-hospedeiro[slot="direita"]'), 'urbi-banner').length), 1, 'o erro no lugar');
    await pagina.evaluate(() => ((window as any).falharNumeros = false));

    // Troca de conta com a leitura da outra em voo: a resposta da conta A nunca aparece na conta B.
    await pagina.goto(`${ORIGEM}/portal_corretor/numeros?relatorio=negociacao&dias=30`);
    await pagina.evaluate(() => {
      const w = window as any;
      w.contasTeste = [{ id: 100, nome: 'A' }, { id: 200, nome: 'B' }];
      localStorage.setItem('portal_corretor:conta', '100');
      w.portao = {};
      w.liberar = {};
      for (const c of [100, 200]) w.portao[c] = new Promise((ok) => (w.liberar[c] = ok));
    });
    await pagina.evaluate(() => (window as any).abrir('numeros')); // leitura da conta A em voo, Negociação aberta
    await esperar();
    await pagina.evaluate(() => {
      history.replaceState(null, '', '/portal_corretor/numeros?relatorio=resumo&dias=30'); // muda de relatório
      localStorage.setItem('portal_corretor:conta', '200'); // troca para a conta B
      (window as any).abrir('numeros');
    });
    await esperar();
    await pagina.evaluate(() => (window as any).liberar[100]()); // a resposta de A chega
    await esperar();
    await pagina.evaluate(() => {
      const w = window as any;
      const lista = w.todos(document.querySelector('urbi-hospedeiro[slot="esquerda"]'), 'urbi-lista')[0];
      lista.dispatchEvent(new CustomEvent('urbi:lista-click', { detail: { item: lista.itens[4], indice: 4 } }));
    });
    await esperar(); // a leitura de B (presa no portão) ainda não chegou
    r = await colunas();
    assert.match(r.centro, /Carregando a negociação/, 'o número de A não aparece na conta B');
    assert.equal(await pagina.evaluate(() => (window as any).todos(document.querySelector('pc-moldura > urbi-hospedeiro[slot="direita"]'), 'urbi-kpi').length), 0);
    await pagina.evaluate(() => (window as any).liberar[200]());
    await esperar();
    const propostasB = await pagina.evaluate(() =>
      (window as any).todos(document.querySelector('pc-moldura > urbi-hospedeiro[slot="direita"]'), 'urbi-kpi').map((k: any) => [k.getAttribute('rotulo'), k.valor])[0],
    );
    assert.deepEqual(propostasB, ['Propostas recebidas', '9'], 'a leitura da conta B é a exibida');
    assert.deepEqual(erros, []);
  } finally {
    await navegador.close();
  }
});
