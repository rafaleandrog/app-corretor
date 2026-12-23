import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { build } from 'esbuild';

// Página (P09) e Números (P10) no Padrão B (B7, issue #96) no DOM de verdade (Chromium). Trava a
// estrutura: as três colunas da moldura, o que cada uma mostra e os dados entregues aos primitivos.
// Os `urbi-*` são elementos sem registro; a prévia (`pc-pagina-publica`) é real, com o CSS próprio das
// páginas públicas. Sem Playwright instalado, pula.

function playwright(): any {
  try {
    return createRequire(import.meta.url)('playwright');
  } catch {
    return null;
  }
}

const ORIGEM = 'https://app.exemplo';

const BLOCOS = [
  { tipo: 'apresentacao', ativo: true, titulo: 'Encontre o imóvel certo comigo', texto: 'Atendo no Sudoeste.' },
  { tipo: 'destaques', ativo: true, titulo: 'Imóveis em destaque', codigos: ['IM-0001'] },
  { tipo: 'imoveis', ativo: true, titulo: 'Imóveis à venda' },
  { tipo: 'sobre', ativo: false, titulo: 'Sobre mim', texto: null },
  { tipo: 'bairros', ativo: false, titulo: 'Onde eu atendo', lista: [] },
  { tipo: 'formulario', ativo: true, titulo: 'Fale comigo' },
  { tipo: 'contato', ativo: true, whatsapp: true, instagram: null },
];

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
import { aoAbrirPagina, cabecalhoPagina, renderPagina } from './frontend/telas/pagina';
import { aoAbrirNumeros, cabecalhoNumeros, renderNumeros } from './frontend/telas/desempenho';
import './frontend/telas/previa-pagina';
window.navegou = [];
window.litRender = render;
window.urbiVerso = {
  subRota: () => location.pathname.replace(/^\\/portal_corretor/, '') || '/',
  href: (s) => '/portal_corretor' + s,
  navegarSub: (s) => window.navegou.push(s),
  usuario: () => ({ id: 1, nome: 'Rafael' }),
  contexto: () => window.contasTeste
    ? { conta: { resolucao: 'escopado', contas: window.contasTeste } }
    : { conta: { resolucao: 'escopado', contas: [{ id: 100, nome: 'A' }], contaEscrita: 100 } },
  notificar: () => {},
  alertar: async () => {},
  api: async (rota, opcoes) => {
    const [caminho] = rota.split('?');
    window.blocosAtuais = window.blocosAtuais ?? ${JSON.stringify(BLOCOS)};
    if (caminho === '/pagina' && opcoes?.method === 'PUT') {
      const corpo = JSON.parse(opcoes.body);
      (window.puts = window.puts ?? []).push(corpo);
      window.blocosAtuais = corpo.blocos;
      // Só os casos que armam \`window.portaoPut\` seguram a resposta; nos demais não existe e nada muda.
      if (window.portaoPut) await window.portaoPut;
    }
    if (caminho === '/pagina') return {
      pagina: { endereco: 'rafael', nome_exibicao: 'Rafael Gualberto', blocos: window.blocosAtuais, publicada_em: '2026-10-20T12:00:00.000Z', gerada_por_ia: false },
      salva: true, url: 'https://corretor.exemplo/portal_corretor/p?c=rafael', marcados_para_pagina: 2, sem_creci: true,
      numeros: { contatos_30d: 14, visitas_30d: null },
    };
    if (caminho === '/imoveis') return { dados: [{ codigo: 'IM-0001', titulo: 'Casa 4 quartos', tipo: 'casa', publicado_pagina: true }, { codigo: 'IM-0002', titulo: 'Apto', tipo: 'apartamento', publicado_pagina: true }] };
    if (caminho === '/pagina/previa') {
      // A prévia acompanha a ordem gravada pelo último PUT (blocosAtuais), como a rota real.
      const ativos = window.blocosAtuais.filter((b) => b.ativo);
      window.previas = (window.previas ?? 0) + 1;
      window.previaServida = ativos.map((b) => b.tipo);
      return {
        publicada: true,
        pagina: { endereco: 'rafael', nome: 'Rafael Gualberto', creci: null, telefone: '+5561999990000', cor: '#12302F', foto_url: null, url_formulario: null,
          blocos: ativos },
        imoveis: [{ codigo: 'IM-0001', titulo: 'Casa 4 quartos', tipo: 'casa', situacao: 'ativo', preco_c: 145000000, bairro: 'Jardim Botânico', cidade: 'Brasília', quartos: 4, area_util_m2: 320, vagas: 2, capa: null }],
      };
    }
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
window.tela = 'pagina';
const desenhar = () => { render(window.tela === 'pagina' ? renderPagina(desenhar) : renderNumeros(desenhar), raiz); desenharCabecalho(window.tela === 'pagina' ? cabecalhoPagina() : cabecalhoNumeros()); };
aoMudarFrase(() => desenharCabecalho(window.tela === 'pagina' ? cabecalhoPagina() : cabecalhoNumeros()));
window.desenhar = desenhar;
window.abrir = (t) => { window.tela = t; desenhar(); (t === 'pagina' ? aoAbrirPagina : aoAbrirNumeros)(); };
`;

// O primitivo `urbi-3-colunas` não é registrado neste teste (só a prévia é real); este CSS, só do teste,
// reproduz o desktop documentado (as duas colunas visíveis, D-155: esquerda e direita com as larguras da
// referência, o centro vazio) para a medição provar que as duas colunas são filhas diretas da moldura, nos
// slots certos, com conteúdo e lado a lado. As larguras de cada referência: moldura-espaco-chromium.
const MOLDURA_DE_TESTE = 'urbi-3-colunas{display:grid;grid-template-columns:minmax(0,1fr) 0 minmax(0,1fr);gap:8px;width:100%}urbi-3-colunas>urbi-hospedeiro{display:block;min-width:0;grid-row:1}urbi-3-colunas>[slot=esquerda]{grid-column:1}urbi-3-colunas>[slot=centro]{grid-column:2}urbi-3-colunas>[slot=direita]{grid-column:3}';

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

test('Página e Números no Chromium: duas colunas (D-155), prévia com destaque, relatórios, O que melhorar e Ver os N clientes', async (t) => {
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
  const html = `<!doctype html><html><head><meta charset="utf-8"><style>${MOLDURA_DE_TESTE}</style></head><body><div id="raiz"></div><script>${PROFUNDO}</script><script>${pacote.outputFiles[0].text}</script></body></html>`;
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
        const c = document.querySelector('urbi-3-colunas')!;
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
      assert.equal(await pagina.evaluate(() => !!document.querySelector('urbi-3-colunas > [slot="centro"]')), false, `${tela}: nada no centro (duas colunas visíveis)`);
    };
    const colunas = () =>
      pagina.evaluate(() => {
        const w = window as any;
        // Duas colunas (D-155): o centro e, embaixo, o que era o contexto ficam juntos no foco (slot direita).
        const c = document.querySelector('urbi-3-colunas')!;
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

    // ── P09 · Página ──
    await pagina.goto(`${ORIGEM}/portal_corretor/pagina`);
    await pagina.evaluate(() => (window as any).abrir('pagina'));
    await esperar();
    let r: any = await colunas();
    assert.match(r.esquerda, /rafael/);
    assert.match(r.esquerda, /Sua Página está no ar em/);
    assert.match(r.esquerda, /Refazer a página com IA/);
    // "O que aparece" (R4): uma linha por bloco, com a chave `urbi-toggle` que mostra ou oculta.
    const blocos = await pagina.evaluate(() => {
      const w = window as any;
      const esq = document.querySelector('urbi-hospedeiro[slot="esquerda"]');
      return { tipos: w.todos(esq, 'urbi-linha[data-bloco]').map((l: Element) => l.getAttribute('data-bloco')), chaves: w.todos(esq, 'urbi-toggle').length };
    });
    assert.deepEqual(blocos.tipos, ['apresentacao', 'destaques', 'imoveis', 'sobre', 'bairros', 'formulario', 'contato', 'atendente']);
    assert.equal(blocos.chaves, 7, 'uma chave por bloco; o Atendente do site liga em Agentes');
    const hrefAgentes = await pagina.evaluate(() => {
      const w = window as any;
      const esq = document.querySelector('urbi-hospedeiro[slot="esquerda"]');
      return w.todos(esq, 'urbi-linha[data-bloco="atendente"] urbi-botao').map((b: Element) => b.getAttribute('href'));
    });
    assert.deepEqual(hrefAgentes, ['/portal_corretor/ajustes/agentes'], 'o atalho "Em Agentes" usa o endereço registrado');
    assert.match(r.esquerda, /Quem é você/);
    assert.match(r.esquerda, /O que aparece/);
    assert.match(r.centro, /Pré-visualização/);
    assert.match(r.centro, /Rafael Gualberto/, 'a prévia é a página pública');
    assert.doesNotMatch(r.centro, /CRECI/, 'sem CRECI, a capa não o mostra (D-93)');
    assert.match(r.centro, /Na prévia o formulário não envia/);
    assert.match(r.direita, /Bloco: Apresentação/);
    assert.match(r.direita, /Editar em Ajustes › Conta e marca/);
    assert.match(r.direita, /Adicione seu CRECI ao perfil/);
    assert.match(r.direita, /Contatos pelo formulário/);
    assert.match(r.direita, /Salvar bloco/, 'ajustes do bloco na própria coluna');
    assert.doesNotMatch(r.direita, /Editar bloco/);
    assert.match(r.direita, /Copiar link/);
    assert.equal(r.estilos, 0, `nenhum <style> nem style= na tela (a exceção da prévia fica no shadow dela): ${await pagina.evaluate(() => [...document.querySelectorAll('#raiz style, #raiz [style]')].map((e) => e.outerHTML.slice(0, 120)).join(' | '))}`);
    await medirMoldura('Página');

    // Nenhum botão `pequeno` na Página (D-128).
    const pequenos = await pagina.evaluate(() => (window as any).todos(document, 'urbi-botao').filter((b: Element) => b.hasAttribute('pequeno')).map((b: Element) => b.textContent!.trim()));
    assert.deepEqual(pequenos, []);

    // Celular: a prévia tem largura de celular; Computador: ocupa o centro.
    const largura = () =>
      pagina.evaluate(() => {
        const w = window as any;
        const p = w.todos(document, 'pc-previa-pagina')[0];
        return { dispositivo: p.getAttribute('dispositivo'), largura: p.shadowRoot.querySelector('.tela').getBoundingClientRect().width };
      });
    let l = await largura();
    assert.equal(l.dispositivo, 'celular');
    assert.ok(l.largura <= 302, `celular com ${l.largura}px`);
    await pagina.evaluate(() => {
      const w = window as any;
      const b = w.todos(document, 'urbi-botao-alternar').find((x: any) => x.textContent.includes('Computador'));
      b.dispatchEvent(new CustomEvent('urbi:botao-alternar-change', { detail: true }));
    });
    await esperar();
    l = await largura();
    assert.equal(l.dispositivo, 'computador');
    assert.ok(l.largura > 392, `computador com ${l.largura}px`);

    // Par exclusivo: clicar no botão já ligado não o apaga (o primitivo inverte o próprio `ligado`).
    const ligados = () =>
      pagina.evaluate(() => {
        const w = window as any;
        const o: Record<string, boolean> = {};
        for (const b of w.todos(document, 'urbi-botao-alternar')) {
          const n = b.textContent.trim();
          if (n === 'Celular' || n === 'Computador') o[n] = b.ligado;
        }
        return o;
      });
    const clicar = async (nome: string) => {
      await pagina.evaluate((n: string) => {
        const w = window as any;
        const b = w.todos(document, 'urbi-botao-alternar').find((x: any) => x.textContent.trim() === n);
        b.ligado = !b.ligado; // o que o primitivo faz ao clique
        b.dispatchEvent(new CustomEvent('urbi:botao-alternar-change', { detail: b.ligado }));
      }, nome);
      await esperar();
    };
    assert.deepEqual(await ligados(), { Celular: false, Computador: true });
    await clicar('Computador');
    assert.deepEqual(await ligados(), { Celular: false, Computador: true }, 'Computador segue aceso');
    assert.equal((await largura()).dispositivo, 'computador');
    await clicar('Celular');
    assert.deepEqual(await ligados(), { Celular: true, Computador: false });
    await clicar('Celular');
    assert.deepEqual(await ligados(), { Celular: true, Computador: false }, 'Celular segue aceso');
    assert.equal((await largura()).dispositivo, 'celular');

    // Escolher "Imóveis em destaque": vira o selecionado, vai para a URL e ganha contorno na prévia.
    await pagina.evaluate(() => {
      const w = window as any;
      w.todos(document, 'urbi-botao').find((b: Element) => b.textContent!.trim().startsWith('Imóveis em destaque'))!.dispatchEvent(new MouseEvent('click', { bubbles: true, composed: true }));
    });
    await esperar();
    await esperar();
    r = await colunas();
    assert.match(r.url, /item=destaques/);
    assert.match(r.direita, /Bloco: Imóveis em destaque/);
    const escolhas = await pagina.evaluate(() => (window as any).todos(document.querySelector('urbi-hospedeiro[slot="direita"]'), 'urbi-checkbox').map((c: any) => [c.getAttribute('label'), c.hasAttribute('marcado')]));
    assert.deepEqual(escolhas, [['IM-0001 · Casa 4 quartos', true], ['IM-0002 · Apto', false]], 'destaques escolhidos na própria coluna');
    const destaque = await pagina.evaluate(() => {
      const w = window as any;
      const pub = w.todos(document, 'pc-pagina-publica')[0];
      return [...pub.shadowRoot.querySelectorAll('.destacado')].map((e: Element) => e.querySelector('h2')?.textContent);
    });
    assert.deepEqual(destaque, ['Imóveis em destaque']);
    const contorno = await pagina.evaluate(() => {
      const w = window as any;
      const pub = w.todos(document, 'pc-pagina-publica')[0];
      const e = pub.shadowRoot.querySelector('.destacado');
      const c = getComputedStyle(e);
      return { estilo: c.outlineStyle, largura: c.outlineWidth, cor: c.outlineColor };
    });
    assert.equal(contorno.estilo, 'solid');
    assert.equal(contorno.largura, '3px');
    assert.notEqual(contorno.cor, 'rgba(0, 0, 0, 0)');

    // ── P10 · Números ──
    await pagina.goto(`${ORIGEM}/portal_corretor/numeros?relatorio=funil`);
    await pagina.evaluate(() => (window as any).abrir('numeros'));
    await esperar();
    r = await colunas();
    const relatorios = await pagina.evaluate(() => {
      const w = window as any;
      const lista = w.todos(document.querySelector('urbi-hospedeiro[slot="esquerda"]'), 'urbi-lista')[0];
      return lista.itens.map((x: any) => x.titulo);
    });
    // Grupo 5: sem Tempo de resposta nem "Mensageiro · em breve" (#182 item 9). I3: Números abre na Conversão; o Funil e conversão abre por `?relatorio=funil`.
    assert.deepEqual(relatorios, ['Conversão', 'Resumo', 'Funil e conversão', 'Origem dos contatos', 'Conteúdo', 'Negociação']);
    assert.doesNotMatch(r.esquerda, /Créditos|em breve/, 'créditos não entram (D-87)');
    assert.match(r.centro, /Funil e conversão/);
    await medirMoldura('Números');
    const origens = await pagina.evaluate(() => {
      const w = window as any;
      return w.todos(document.querySelector('urbi-3-colunas > urbi-hospedeiro[slot="direita"]'), 'urbi-select')[0].opcoes.map((o: any) => o.rotulo);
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
      return w.todos(document.querySelector('urbi-3-colunas > urbi-hospedeiro[slot="direita"]')!.lastElementChild, 'urbi-lista')[0].itens.map((o: any) => [o.canal, o.visitaram]);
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
      lista.dispatchEvent(new CustomEvent('urbi:lista-click', { detail: { item: lista.itens[5], indice: 5 } }));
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
      (window as any).todos(document.querySelector('urbi-3-colunas > urbi-hospedeiro[slot="direita"]'), 'urbi-kpi').map((k: any) => [k.getAttribute('rotulo'), k.valor]),
    );
    assert.deepEqual(kpisNeg, [['Propostas recebidas', '5'], ['Taxa de acordo', '75%'], ['Desconto médio', '7,5%'], ['Rodadas até o acordo', '3'], ['Sugestões aprovadas sem edição', '67%']],
      'a ZOPA sem estimativa vira frase, não número');
    const objecoes = await pagina.evaluate(() => (window as any).todos(document.querySelector('urbi-3-colunas > urbi-hospedeiro[slot="direita"]'), 'urbi-grafico-colunas')[0].categorias);
    assert.deepEqual(objecoes, ['Preço', 'Decisão compartilhada']);
    // Comparar ligado: o período anterior ao lado, alinhado às categorias exibidas (ausente no anterior = 0).
    const serieObjecoes = await pagina.evaluate(() => (window as any).todos(document.querySelector('urbi-3-colunas > urbi-hospedeiro[slot="direita"]'), 'urbi-grafico-colunas')[0].series);
    assert.deepEqual(serieObjecoes, [{ rotulo: 'Este período', valores: [2, 1] }, { rotulo: 'Período anterior', valores: [1, 0] }]);
    assert.equal(await pagina.evaluate(() => (window as any).todos(document.querySelector('urbi-3-colunas > urbi-hospedeiro[slot="direita"]'), 'urbi-select').length), 0, 'sem filtro de origem neste relatório');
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
    const kpis = () => pagina.evaluate(() => (window as any).todos(document.querySelector('urbi-3-colunas > urbi-hospedeiro[slot="direita"]'), 'urbi-kpi').length);
    assert.ok((await kpis()) > 0, 'os números de 30 dias na tela');
    await pagina.evaluate(() => {
      (window as any).falharNumeros = true;
      history.replaceState(null, '', '/portal_corretor/numeros?relatorio=funil&dias=90');
      (window as any).abrir('numeros');
    });
    await esperar();
    assert.equal(await kpis(), 0, 'sem os números de 30 dias sob o rótulo de 90');
    assert.equal(await pagina.evaluate(() => (window as any).todos(document.querySelector('urbi-3-colunas > urbi-hospedeiro[slot="direita"]'), 'urbi-banner').length), 1, 'o erro no lugar');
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
      lista.dispatchEvent(new CustomEvent('urbi:lista-click', { detail: { item: lista.itens[5], indice: 5 } }));
    });
    await esperar(); // a leitura de B (presa no portão) ainda não chegou
    r = await colunas();
    assert.match(r.centro, /Carregando a negociação/, 'o número de A não aparece na conta B');
    assert.equal(await pagina.evaluate(() => (window as any).todos(document.querySelector('urbi-3-colunas > urbi-hospedeiro[slot="direita"]'), 'urbi-kpi').length), 0);
    await pagina.evaluate(() => (window as any).liberar[200]());
    await esperar();
    const propostasB = await pagina.evaluate(() =>
      (window as any).todos(document.querySelector('urbi-3-colunas > urbi-hospedeiro[slot="direita"]'), 'urbi-kpi').map((k: any) => [k.getAttribute('rotulo'), k.valor])[0],
    );
    assert.deepEqual(propostasB, ['Propostas recebidas', '9'], 'a leitura da conta B é a exibida');
    assert.deepEqual(erros, []);
  } finally {
    await navegador.close();
  }
});

test('Página no Chromium: Subir e Descer nos ajustes do bloco gravam a nova ordem e mantêm o mesmo bloco', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const pacote = await build({ stdin: { contents: ENTRADA, resolveDir: process.cwd(), loader: 'ts' }, bundle: true, write: false, format: 'iife', target: 'es2022', tsconfig: 'tsconfig.json', logLevel: 'silent' });
  const html = `<!doctype html><html><head><meta charset="utf-8"><style>${MOLDURA_DE_TESTE}</style></head><body><div id="raiz"></div><script>${PROFUNDO}</script><script>${pacote.outputFiles[0].text}</script></body></html>`;
  const navegador = await pw.chromium.launch();
  try {
    const pagina = await navegador.newPage({ viewport: { width: 1440, height: 900 } });
    const erros: string[] = [];
    pagina.on('pageerror', (e: Error) => erros.push(e.message));
    await pagina.route(`${ORIGEM}/**`, (r: any) => r.fulfill({ contentType: 'text/html', body: html }));
    const esperar = () => pagina.waitForTimeout(120);
    await pagina.goto(`${ORIGEM}/portal_corretor/pagina?item=imoveis`);
    await pagina.evaluate(() => (window as any).abrir('pagina'));
    await esperar();
    // Os dois controles ficam no cartão "Bloco: …" da coluna da direita, com rótulo que nomeia o bloco.
    const estadoBotoes = () => pagina.evaluate(() => {
      const w = window as any;
      const dir = document.querySelector('urbi-3-colunas > urbi-hospedeiro[slot="direita"]');
      const card = w.todos(dir, 'urbi-card')[0];
      const bot = (pref: string) => w.todos(card, 'urbi-botao').find((b: Element) => (b.getAttribute('ariaLabel') ?? '').startsWith(pref));
      return { titulo: card.getAttribute('titulo'), subir: bot('Subir')?.hasAttribute('desabilitado'), descer: bot('Descer')?.hasAttribute('desabilitado'), rotuloDescer: bot('Descer')?.getAttribute('ariaLabel') };
    });
    const clicar = async (pref: string) => {
      await pagina.evaluate((p: string) => {
        const w = window as any;
        const card = w.todos(document.querySelector('urbi-3-colunas > urbi-hospedeiro[slot="direita"]'), 'urbi-card')[0];
        w.todos(card, 'urbi-botao').find((b: Element) => (b.getAttribute('ariaLabel') ?? '').startsWith(p)).click();
      }, pref);
      await esperar();
    };
    const tipos = (b: { tipo: string }[]) => b.map((x) => x.tipo);
    const antes = BLOCOS.map((b) => b.tipo);
    let e = await estadoBotoes();
    assert.match(e.titulo!, /^Bloco: /);
    assert.equal(e.subir, false);
    assert.equal(e.descer, false);
    assert.match(e.rotuloDescer!, /^Descer /);
    const tituloAntes = e.titulo;
    await clicar('Descer');
    let puts = await pagina.evaluate(() => (window as any).puts);
    assert.equal(puts.length, 1, 'um PUT');
    const esperado = [...antes];
    [esperado[2], esperado[3]] = [esperado[3], esperado[2]];
    assert.deepEqual(tipos(puts[0].blocos), esperado, 'o bloco desceu uma posição');
    e = await estadoBotoes();
    assert.equal(e.titulo, tituloAntes, 'os ajustes seguem mostrando o mesmo bloco');
    // Limites: Subir no primeiro e Descer no último ficam desabilitados.
    await pagina.evaluate(() => { history.replaceState(null, '', '/portal_corretor/pagina?item=apresentacao'); (window as any).desenhar(); });
    await esperar();
    e = await estadoBotoes();
    assert.deepEqual([e.subir, e.descer], [true, false], 'primeiro bloco: só Descer');
    await pagina.evaluate(() => { history.replaceState(null, '', '/portal_corretor/pagina?item=contato'); (window as any).desenhar(); });
    await esperar();
    e = await estadoBotoes();
    assert.deepEqual([e.subir, e.descer], [false, true], 'último bloco: só Subir');
    // Sem `?item` o primeiro bloco é o selecionado; ao descer, a seleção acompanha o bloco movido.
    await pagina.evaluate(() => { history.replaceState(null, '', '/portal_corretor/pagina'); (window as any).desenhar(); });
    await esperar();
    const primeiro = (await estadoBotoes()).titulo;
    await clicar('Descer');
    puts = await pagina.evaluate(() => (window as any).puts);
    assert.equal(puts.length, 2);
    assert.equal(puts[1].blocos[1].tipo, 'apresentacao', 'o primeiro bloco foi para a segunda posição');
    assert.equal((await estadoBotoes()).titulo, primeiro, 'sem ?item, os ajustes continuam no mesmo bloco');
    // Subir: a apresentação está agora na 2ª posição (no meio), então Subir está habilitado. Espera por
    // condição observável (PUT gravado, prévia relida e redesenhada), sem tempo fixo.
    assert.equal((await estadoBotoes()).subir, false, 'bloco no meio: Subir habilitado');
    const previasAntes: number = await pagina.evaluate(() => (window as any).previas ?? 0);
    await pagina.evaluate(() => {
      const w = window as any;
      const card = w.todos(document.querySelector('urbi-3-colunas > urbi-hospedeiro[slot="direita"]'), 'urbi-card')[0];
      w.todos(card, 'urbi-botao').find((b: Element) => (b.getAttribute('ariaLabel') ?? '').startsWith('Subir')).click();
    });
    await pagina.waitForFunction((n: number) => ((window as any).puts?.length ?? 0) >= 3 && ((window as any).previas ?? 0) > n, previasAntes, { timeout: 5000 });
    puts = await pagina.evaluate(() => (window as any).puts);
    assert.equal(puts.length, 3, 'Subir gravou um PUT');
    const aposSubir = tipos(puts[1].blocos);
    [aposSubir[0], aposSubir[1]] = [aposSubir[1], aposSubir[0]];
    assert.deepEqual(tipos(puts[2].blocos), aposSubir, 'o bloco subiu uma posição');
    assert.equal(puts[2].blocos[0].tipo, 'apresentacao', 'a apresentação voltou à primeira posição');
    // A prévia servida acompanha a nova ordem e o bloco movido segue contornado (`destacar` → classe `destacado`).
    await pagina.waitForFunction((titulo: string) => {
      const w = window as any;
      return w.todos(document.body, '.destacado').some((e: Element) => (e.textContent ?? '').includes(titulo));
    }, 'Encontre o imóvel certo comigo', { timeout: 5000 });
    const servida: string[] = await pagina.evaluate(() => (window as any).previaServida);
    assert.deepEqual(servida, tipos(puts[2].blocos).filter((tp: string) => BLOCOS.find((b) => b.tipo === tp)!.ativo), 'a prévia reflete a ordem gravada');
    const contornados: string[] = await pagina.evaluate(() => (window as any).todos(document.body, '.destacado').map((e: Element) => (e.textContent ?? '').replace(/\s+/g, ' ').trim()));
    assert.equal(contornados.length, 1, 'um só bloco contornado na prévia');
    assert.match(contornados[0], /Encontre o imóvel certo comigo/, 'o bloco movido segue contornado');
    assert.equal((await estadoBotoes()).titulo, primeiro, 'depois de Subir, os ajustes seguem no mesmo bloco');
    assert.deepEqual(erros, []);
  } finally {
    await navegador.close();
  }
});

test('Página no Chromium: o que o corretor digita em "Quem é você" com o salvar em voo não se perde e o Salvar segue habilitado', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const pacote = await build({ stdin: { contents: ENTRADA, resolveDir: process.cwd(), loader: 'ts' }, bundle: true, write: false, format: 'iife', target: 'es2022', tsconfig: 'tsconfig.json', logLevel: 'silent' });
  const html = `<!doctype html><html><head><meta charset="utf-8"><style>${MOLDURA_DE_TESTE}</style></head><body><div id="raiz"></div><script>${PROFUNDO}</script><script>${pacote.outputFiles[0].text}</script></body></html>`;
  const navegador = await pw.chromium.launch();
  try {
    const pagina = await navegador.newPage({ viewport: { width: 1440, height: 900 } });
    const erros: string[] = [];
    pagina.on('pageerror', (e: Error) => erros.push(e.message));
    await pagina.route(`${ORIGEM}/**`, (r: any) => r.fulfill({ contentType: 'text/html', body: html }));
    const esperar = () => pagina.waitForTimeout(120);
    await pagina.goto(`${ORIGEM}/portal_corretor/pagina`);
    await pagina.evaluate(() => (window as any).abrir('pagina'));
    await esperar();
    const digitar = (rotulo: string, valor: string) => pagina.evaluate(([r, v]: string[]) => {
      const w = window as any;
      const card = w.todos(document.body, 'urbi-card').find((c: Element) => c.getAttribute('titulo') === 'Quem é você');
      const campo = w.todos(card, 'urbi-input, urbi-textarea').find((c: Element) => c.getAttribute('label') === r);
      campo.dispatchEvent(new CustomEvent('urbi:input-change', { detail: { valor: v }, bubbles: true }));
    }, [rotulo, valor]);
    const lerEstado = () => pagina.evaluate(() => {
      const w = window as any;
      const card = w.todos(document.body, 'urbi-card').find((c: Element) => c.getAttribute('titulo') === 'Quem é você');
      const nome = w.todos(card, 'urbi-input').find((c: Element) => c.getAttribute('label') === 'Seu nome');
      const salvar = w.todos(document.body, 'urbi-botao').find((b: Element) => (b.textContent ?? '').trim() === 'Salvar');
      return { nome: nome.getAttribute('valor'), desabilitado: salvar.hasAttribute('desabilitado') };
    });
    const clicarSalvar = () => pagina.evaluate(() => {
      const w = window as any;
      w.todos(document.body, 'urbi-botao').find((b: Element) => (b.textContent ?? '').trim() === 'Salvar').click();
    });
    // Segura a resposta do PUT: o teste controla quando o salvar volta.
    await pagina.evaluate(() => { const w = window as any; w.portaoPut = new Promise((ok) => { w.liberarPut = ok; }); });
    await digitar('Seu nome', 'Rafael G.');
    await esperar();
    assert.equal((await lerEstado()).desabilitado, false, 'com rascunho, Salvar habilitado');
    await clicarSalvar();
    await pagina.waitForFunction(() => ((window as any).puts?.length ?? 0) >= 1, null, { timeout: 5000 });
    await digitar('Seu nome', 'Rafael Gualberto Silva');
    await pagina.evaluate(() => (window as any).liberarPut());
    await pagina.evaluate(() => { (window as any).portaoPut = null; });
    await esperar();
    let e = await lerEstado();
    assert.equal(e.nome, 'Rafael Gualberto Silva', 'o campo mantém o texto digitado durante o voo');
    assert.equal(e.desabilitado, false, 'Salvar habilitado para gravar a diferença');
    await clicarSalvar();
    await pagina.waitForFunction(() => ((window as any).puts?.length ?? 0) >= 2, null, { timeout: 5000 });
    await esperar();
    const puts = await pagina.evaluate(() => (window as any).puts);
    assert.equal(puts[0].nome_exibicao, 'Rafael G.', 'o primeiro PUT leva o que foi enviado no clique');
    assert.equal(puts[1].nome_exibicao, 'Rafael Gualberto Silva', 'o segundo PUT leva o texto novo');
    // Sem edição durante o voo (caso 1 da tabela): rascunho limpo e Salvar desabilitado.
    e = await lerEstado();
    assert.equal(e.desabilitado, true, 'sem edição no voo, depois do sucesso o Salvar fica desabilitado');
    assert.deepEqual(erros, []);
  } finally {
    await navegador.close();
  }
});
