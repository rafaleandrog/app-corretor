import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { build } from 'esbuild';

// Rodada 5 (#461): a carteira e a ficha do imóvel no DOM de verdade (Chromium), com uma api falsa. Estrutura: uma
// fileira de filtros, cinco colunas (lista no celular), a ficha em quatro abas com a lateral de três cartões, e
// qualidade, números e proprietário uma vez cada. Dados: a taxa com a contagem, e sem número, traço ou frase, nunca
// zero. Reservado leva o selo "só você vê". Sem Playwright, pula.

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
import { instalarAtalhos } from './frontend/atalhos';
import { escolherConta } from './frontend/apoio';
import { fichaAberta } from './frontend/telas/ficha-imovel';
import { aoMudarFrase } from './frontend/cabecalho';
import { desenharCabecalho } from './testes/apoio-cabecalho';
import { cabecalhoImoveis, renderImoveis } from './frontend/telas/imoveis';
const rascunho = { id: 3, codigo: 'IM-0003', titulo: null, tipo: 'casa', situacao: 'rascunho', bairro: null, cidade: 'Brasília', preco_c: null, publicado_pagina: false, capa_url: null, qualidade: { nota: 20, faltas: ['Preço informado'] }, numeros_90d: null };
const grande = { id: 1, codigo: 'IM-0001', titulo: 'Casa com piscina', tipo: 'casa', situacao: 'ativo', bairro: 'Jardim Botânico', cidade: 'Brasília', preco_c: 145000000, publicado_pagina: true, capa_url: null, qualidade: { nota: 90, faltas: [] },
  numeros_90d: { visitas_ficha: 612, contatos: 14, visitas: 5, propostas: 1, taxa_contato: { num: 14, den: 612, pct: 2.3, forma: 'porcentagem', texto: '2,3% · 14 de 612' } } };
const pouco = { id: 2, codigo: 'IM-0002', titulo: 'Apto 2 quartos', tipo: 'apartamento', situacao: 'ativo', bairro: 'Asa Sul', cidade: 'Brasília', preco_c: 45000000, publicado_pagina: true, capa_url: null, qualidade: { nota: 70, faltas: [] },
  numeros_90d: { visitas_ficha: 6, contatos: 2, visitas: 0, propostas: 0, taxa_contato: { num: 2, den: 6, pct: null, forma: 'fracao', texto: '2 de 6 · poucos casos' } } };
const sem = { ...pouco, id: 4, codigo: 'IM-0004', titulo: 'Sem visitas', numeros_90d: { visitas_ficha: 0, contatos: 0, visitas: 0, propostas: 0, taxa_contato: { num: 0, den: 0, pct: null, forma: 'frase', texto: 'Ainda sem visitas à ficha nos últimos 90 dias' } } };
const foto = (id, x) => ({ id, tipo: 'foto', publica: true, legenda: 'Foto ' + id, url: 'https://app.exemplo/f' + id + '.png', criado_em: '2026-12-02T12:00:00Z', ia_ambiente: null, ...x });
window.midias = [foto(21), foto(22), foto(23, { publica: false }), { id: 31, tipo: 'documento', publica: false, legenda: 'Autorização assinada', url: 'https://app.exemplo/d31.pdf', criado_em: '2026-12-18T12:00:00Z' }, foto(24)];
window.negociacoes = [{ id: 77, contato_nome: 'Ana', conduzida_por: 'ia', negociador_usuario_id: null }];
window.mandato = { preco_pedido_c: 145000000, alvo_c: 140000000, recuo_c: 131300000, rodadas_max: 4, passo_max_pct: 0.4 };
window.itens = [grande, pouco, sem, rascunho];
window.enviados = [];
window.chamadas = [];
window.publicada = '2026-12-01T12:00:00Z';
// Segura as respostas de uma rota: cada pedido espera \`soltar\` com a posição dele.
window.presas = [];
window.urbiVerso = {
  subRota: () => location.pathname.replace(/^\\/portal_corretor/, '') || '/',
  href: (s) => '/portal_corretor' + s,
  navegarSub: (s) => history.pushState(null, '', '/portal_corretor' + s),
  usuario: () => ({ id: 1, nome: 'Marina' }),
  contexto: () => ({ conta: { resolucao: 'escopado', contas: [{ id: 100, nome: 'A' }], contaEscrita: 100 } }),
  notificar: () => {}, alertar: async (o) => void (window.alerta = o), confirmar: async (o) => (window.confirmou = o, true),
  formulario: async (o) => (window.pedido = o, window.resposta ?? null),
  api: async (rota, op) => {
    if (op?.method && op.method !== 'GET') { window.enviados.push([op.method, rota, JSON.parse(op.body)]); if (window.recusar) throw Object.assign(new Error('Sem autorização'), { status: 422, codigo: 'SEM_AUTORIZACAO' }); if (window.prenderPatch) await new Promise((ok) => window.presas.push(ok)); return { id: 1 }; }
    window.chamadas.push(rota);
    const [caminho, q] = rota.split('?');
    if (window.prender === caminho || window.prender === rota) { const r = await new Promise((ok) => window.presas.push(ok)); if (r instanceof Error) throw r; return r; }
    if (caminho === '/pagina') { if (window.semPagina) throw Object.assign(new Error('x'), { status: 500 }); return { pagina: { publicada_em: window.publicada } }; }
    if (caminho === '/imoveis') {
      const sit = new URLSearchParams(q).get('situacao');
      const lista = window.itens.filter((i) => !sit || i.situacao === sit);
      return { dados: new URLSearchParams(q).get('por_pagina') === '1' ? lista.slice(0, 1) : lista, total: window.totalFalso ?? lista.length, pagina: 1, paginas: 1 };
    }
    if (caminho === '/imoveis/1') {
      return { ...{ imovel: { ...grande, endereco_publico: 'bairro', proprietario_id: 40, proprietario_nome: 'Dono Silva', endereco: { logradouro: 'Rua Secreta', numero: '12' }, quartos: 4, area_util_m2: '320.00', descricao: 'Casa térrea.' }, qualidade: { nota: 70, faltas: ['Pelo menos 8 fotos públicas (tem 3)'] }, autorizacao_vigente: true, publicavel: true, fotos_publicas: 3, sem_creci: true, midias: window.midias,
        autorizacoes: [{ id: 9, situacao: 'assinada', situacao_efetiva: 'assinada', vigente: true, inicio: '2026-01-01T12:00:00Z', fim: '2026-03-30T12:00:00Z', comissao_pct: 6, preco_autorizado_c: 145000000, exclusiva: true, documento_midia_id: 31 }, { id: 8, situacao: 'revogada', situacao_efetiva: 'revogada', vigente: false, inicio: '2025-01-01T12:00:00Z', fim: '2025-03-30T12:00:00Z', comissao_pct: 5, preco_autorizado_c: 150000000, exclusiva: false }],
        visitas: [{ id: 1, quando: '2026-12-19T13:00:00Z', status: 'feita', contato_id: 5, contato_nome: 'Ana', feedback_em: '2026-12-19T15:00:00Z', feedback_nota: 4, feedback_texto: 'Gostou.', compartilhar_com_proprietario: false }],
        negocios: [{ id: 3, titulo: 'Compra da casa', etapa_nome: 'Proposta', contato_id: 5 }],
        interessados: [{ contato_id: 5, nome: 'Ana', situacao: 'Proposta', origem: 'negocio' }, { contato_id: 6, nome: 'Beto', situacao: 'Gostei', origem: 'selecao' }] }, ...window.fichaMais };
    }
    if (caminho === '/imoveis/3') return { imovel: { ...rascunho }, qualidade: rascunho.qualidade, autorizacao_vigente: false, publicavel: false, fotos_publicas: 0, midias: [], autorizacoes: [], visitas: [], negocios: [], interessados: [] };
    if (caminho === '/imoveis/2' || caminho === '/imoveis/4') return { imovel: { ...(caminho.endsWith('4') ? sem : pouco), numeros_90d: null }, qualidade: pouco.qualidade, autorizacao_vigente: false, publicavel: false, fotos_publicas: 0, midias: [], autorizacoes: [], visitas: [], negocios: [], interessados: [] };
    if (caminho === '/imoveis/ia') return { fotos: false, conteudo: false };
    if (caminho === '/envios' && window.semEnvios) throw Object.assign(new Error('x'), { status: 500 });
    if (caminho === '/envios' && window.enviosFalsos) return { dados: window.enviosFalsos };
    if (caminho === '/envios') return { dados: rota.endsWith('=1') ? [{ id: 1, contato_id: 7, contato_nome: 'Caio', enviado_em: '2026-12-02T12:00:00Z', cliques: 3 }] : [] };
    if (caminho.endsWith('/contexto')) { if (window.semContexto) throw Object.assign(new Error('x'), { status: 500 }); return { qualidade: { nota: 1, faltas: [] }, numeros: { visitas: 2, visitas_ficha: window.semMedir ? null : 0, enviados: 3, cliques: 4, contatos: 5, negocios: 9 }, combinam: [{ id: 8, nome: 'Beto', temperatura: 'morno', motivos: ['região', 'preço', 'vagas'] }], anunciavel: true }; }
    if (caminho === '/negociacoes') return { dados: rota.includes('imovel_id=1&') ? window.negociacoes : [] };
    if (caminho === '/negociacoes/77/mandato') return { vigente: window.mandato };
    return { dados: [], total: 0 };
  },
};
const raiz = document.getElementById('raiz');
const desenhar = () => { render(renderImoveis(desenhar), raiz); window.cab = cabecalhoImoveis(); desenharCabecalho(window.cab); };
window.addEventListener('popstate', () => { if (location.pathname.includes('/imoveis')) desenhar(); });
aoMudarFrase(() => desenharCabecalho(cabecalhoImoveis()));
instalarAtalhos(() => true);
Object.assign(window, { escolherConta, fichaAberta });
desenhar();
`;

const AJUDA = `
window.todos = (seletor) => {
  const achados = [];
  const fila = [document];
  while (fila.length) {
    const n = fila.shift();
    achados.push(...(n.querySelectorAll?.(seletor) ?? []));
    for (const e of n.querySelectorAll?.('*') ?? []) if (e.shadowRoot) fila.push(e.shadowRoot);
  }
  return achados;
};
window.profundo = (no) => {
  const partes = [];
  const andar = (n) => {
    if (n.nodeType === 3) partes.push(n.textContent);
    if (n.nodeType === 1) for (const a of ['titulo', 'label', 'rotulo', 'valor']) if (n.getAttribute?.(a)) partes.push(n.getAttribute(a));
    if (n.shadowRoot) andar(n.shadowRoot);
    for (const f of n.childNodes) andar(f);
  };
  andar(no);
  return partes.join(' ').replace(/\\s+/g, ' ').trim();
};
// O texto de uma célula da tabela: o \`render\` da coluna entrega um template que o teste desenha à parte.
window.celulas = (linha) => {
  const tab = window.todos('urbi-tabela')[0];
  return tab.colunas.map((c) => {
    if (c.valor) return c.valor(linha);
    const d = document.createElement('div');
    window.render(c.render(linha), d);
    return window.profundo(d);
  });
};
`;

async function montar(pw: any, entrada: string, viewport = { width: 1440, height: 900 }) {
  const pacote = await build({ stdin: { contents: entrada, resolveDir: process.cwd(), loader: 'ts' }, bundle: true, write: false, format: 'iife', target: 'es2022', tsconfig: 'tsconfig.json', logLevel: 'silent' });
  const pagina_ = `<!doctype html><html><head><meta charset="utf-8"></head><body><div id="raiz"></div><script>${pacote.outputFiles[0].text}</script><script>${AJUDA}</script></body></html>`;
  const navegador = await pw.chromium.launch();
  const pagina = await navegador.newPage({ viewport });
  const erros: string[] = [];
  pagina.on('pageerror', (e: Error) => erros.push(e.message));
  await pagina.route(`${ORIGEM}/**`, (r: any) => r.fulfill({ contentType: 'text/html', body: pagina_ }));
  return { navegador, pagina, erros };
}

const COM_RENDER = (e: string) => e.replace("import { render } from 'lit';", "import { render } from 'lit'; window.render = render;");

/** Abre `endereco` e entrega a página; sem Playwright, pula. */
async function abrir(t: any, endereco: string, usar: (pagina: any) => Promise<void>, { entrada = COM_RENDER(ENTRADA), viewport, antes }: { entrada?: string; viewport?: { width: number; height: number }; antes?: (w: any) => void } = {}) {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const { navegador, pagina, erros } = await montar(pw, entrada, viewport);
  try {
    if (antes) await pagina.addInitScript(antes);
    await pagina.goto(`${ORIGEM}/portal_corretor${endereco}`);
    await pagina.waitForTimeout(200);
    await usar(pagina);
    assert.deepEqual(erros, []);
  } finally {
    await navegador.close();
  }
}

/** Os cartões da coluna principal e da lateral, os números e o texto (as listas desenhadas à parte). */
const lerFicha = (pagina: any) =>
  pagina.evaluate(() => {
    const w = window as any;
    const ficha = document.querySelector('pc-tela-ficha-imovel')!;
    const todosCartoes = w.todos('urbi-card');
    const daFicha = todosCartoes.filter((c: any) => c.getRootNode() === ficha.shadowRoot);
    const titulo = (c: any) => c.getAttribute('titulo');
    const comListas = (no: any) => {
      let texto = w.profundo(no);
      for (const l of no.querySelectorAll('urbi-lista')) for (const i of l.itens) {
        const d = document.createElement('div');
        w.render(l.render_item(i), d);
        texto += ' | ' + w.profundo(d);
      }
      return texto;
    };
    return {
      abas: w.todos('urbi-abas')[0].abas.map((a: any) => a.label),
      ativa: w.todos('urbi-abas')[0].getAttribute('ativa'),
      principal: daFicha.map(titulo),
      lateral: todosCartoes.filter((c: any) => !daFicha.includes(c)).map(titulo),
      kpis: w.todos('urbi-kpi').map((k: any) => `${k.getAttribute('rotulo')}=${k.valor}`),
      texto: Object.fromEntries(todosCartoes.map((c: any) => [titulo(c), comListas(c)])),
      tudo: comListas(ficha.shadowRoot) + ' ' + todosCartoes.filter((c: any) => !daFicha.includes(c)).map(comListas).join(' '),
      cab: { titulo: w.cab.titulo, subtitulo: w.cab.subtitulo.replace(/\s/g, ' '), voltar: w.cab.voltar, botoes: (w.cab.acoes ?? []).filter((a: any) => !a.noMenu).map((a: any) => a.rotulo), menu: (w.cab.acoes ?? []).filter((a: any) => a.noMenu).map((a: any) => a.rotulo) },
      estilos: w.todos('[style]').filter((e: any) => !e.localName.startsWith('urbi-')).length,
      url: location.pathname + location.search,
    };
  });

/** O evento de um primitivo (aqui os `urbi-*` são elementos sem código). */
const emitir = (pagina: any, seletor: string, evento: string, detail?: unknown) =>
  pagina.evaluate(async ([s, e, d]: any) => {
    const alvo = (window as any).todos(s)[0];
    if (!alvo) throw new Error(`não achei ${s}`);
    alvo.dispatchEvent(new CustomEvent(e, { detail: d, bubbles: true, composed: true }));
    await new Promise((r) => setTimeout(r, 80));
  }, [seletor, evento, detail]);
const irParaAba = (pagina: any, id: string) => emitir(pagina, 'urbi-abas', 'urbi:aba-selecionar', { id });

test('Carteira: uma fileira de filtros, cinco colunas, a taxa com a contagem e o rascunho com o que falta', (t) =>
  abrir(t, '/imoveis', async (pagina) => {
    const r = await pagina.evaluate(() => {
      const w = window as any;
      const tab = w.todos('urbi-tabela')[0];
      return {
        colunas: tab.colunas.map((c: any) => c.label), linhas: tab.linhas.map((l: any) => w.celulas(l)), cab: w.cab,
        fileiras: w.todos('urbi-chips-atalho').map((c: any) => c.opcoes.map((o: any) => o.rotulo)), buscas: w.todos('urbi-input').map((i: any) => i.getAttribute('placeholder')),
        filtros: w.todos('urbi-botao').filter((b: any) => b.textContent.trim().startsWith('Filtros')).length,
      };
    });
    assert.deepEqual(r.colunas, ['Imóvel', 'Situação', 'Preço', 'Visitas à ficha · 90 dias', 'Interessados']);
    assert.deepEqual(r.fileiras, [['Todos', 'Ativos', 'Rascunhos', 'Vendidos']], 'uma fileira só');
    assert.deepEqual(r.buscas, ['Buscar por nome, bairro ou código']);
    assert.equal(r.filtros, 1);
    const por = (codigo: string) => r.linhas.find((l: string[]) => l[0].includes(codigo))!;
    assert.match(por('IM-0001')[1], /90 de 100/);
    assert.deepEqual(por('IM-0001').slice(3), ['612', '14 contatos · 5 visitas · 1 proposta 2,3% · 14 de 612'], 'a taxa sai com a contagem');
    assert.match(por('IM-0002')[4], /^2 contatos .*2 de 6 · poucos casos$/, 'abaixo de 10 casos, só a fração');
    assert.match(por('IM-0004')[4], /Ainda sem visitas à ficha nos últimos 90 dias/, 'sem visitas, a frase');
    assert.deepEqual(por('IM-0003').slice(2), ['Sob consulta', '—', 'Ainda não aparece na sua Página Falta: preço informado.'], 'sem número, nada de zero inventado');
    assert.equal(await pagina.evaluate(() => document.querySelector('#cabecalho > p')!.textContent), '3 ativos. 1 rascunho.', 'a frase do cabeçalho');
    assert.equal(r.cab.titulo, 'Imóveis');
    assert.equal(r.cab.acoes, undefined, 'o Novo solto é o Criar do cabeçalho');
  }));

test('Carteira: sem a rota dos números, as colunas ficam com traço e nada quebra', (t) =>
  abrir(t, '/imoveis', async (pagina) => {
    const linhas = await pagina.evaluate(() => (window as any).todos('urbi-tabela')[0].linhas.map((l: any) => (window as any).celulas(l).slice(3)));
    assert.deepEqual(linhas.slice(0, 3), [['—', '—'], ['—', '—'], ['—', '—']]);
  }, { entrada: COM_RENDER(ENTRADA).replace('window.itens = [grande, pouco, sem, rascunho];', 'window.itens = [grande, pouco, sem, rascunho].map(({ numeros_90d, ...i }) => i);') }));

test('Carteira: tipo e faixa de preço filtram na tela, sem nova leitura; com a lista cortada, a tela diz sobre o que o filtro vale', (t) =>
  abrir(t, '/imoveis?tipo=apartamento&faixa=ate_500', async (pagina) => {
    const ler = () => pagina.evaluate(() => {
      const w = window as any;
      return { ids: w.todos('urbi-tabela')[0]?.linhas.map((l: any) => l.id) ?? null, tela: w.profundo(document.getElementById('raiz')) + ' ' + w.todos('urbi-estado-vazio').map((e: any) => e.getAttribute('mensagem')).join(), consultas: w.chamadas.filter((c: string) => c.startsWith('/imoveis?') && !c.includes('por_pagina')) };
    });
    let r = await ler();
    assert.deepEqual(r.ids, [2, 4], 'apartamentos até R$ 500 mil');
    assert.deepEqual(r.consultas, ['/imoveis?'], 'tipo e faixa não vão à rota');
    assert.match(r.tela, /Tipo e faixa de preço valem para os 4 imóveis carregados, de 120\./);
    assert.match(r.tela, /Filtros \(2\)/);
    // O formulário dos Filtros: quem vê, tipo e faixa.
    await pagina.evaluate(async () => {
      const w = window as any;
      w.resposta = { visibilidade: null, tipo: 'casa', faixa: 'acima_2000' };
      w.todos('urbi-botao').find((b: any) => b.textContent.trim().startsWith('Filtros')).click();
      await new Promise((x) => setTimeout(x, 80));
    });
    assert.deepEqual(await pagina.evaluate(() => (window as any).pedido.campos.map((c: any) => c.rotulo)), ['Quem vê', 'Tipo', 'Faixa de preço']);
    r = await ler();
    assert.equal(r.ids, null);
    assert.match(r.tela, /Nenhum imóvel com este tipo e preço/);
    assert.match(r.tela, /de 120\./, 'sem resultado, o aviso continua');
    assert.deepEqual(r.consultas, ['/imoveis?'], 'só redesenhou');
    // Quem vê vai à rota.
    await pagina.evaluate(async () => {
      const w = window as any;
      w.resposta = { visibilidade: 'false', tipo: null, faixa: null };
      w.todos('urbi-botao').find((b: any) => b.textContent.trim().startsWith('Filtros')).click();
      await new Promise((x) => setTimeout(x, 80));
    });
    r = await ler();
    assert.deepEqual(r.consultas, ['/imoveis?', '/imoveis?publicado_pagina=false']);
    assert.match(r.tela, /Mostrando 4 de 120\./);
  }, { antes: (() => ((window as any).totalFalso = 120)) as any }));

test('Carteira no celular: lista de duas linhas (nome; "preço · situação"), sem tabela', (t) =>
  abrir(t, '/imoveis', async (pagina) => {
    const r = await pagina.evaluate(() => {
      const w = window as any;
      const lista = w.todos('urbi-lista')[0];
      return { tabelas: w.todos('urbi-tabela').length, linhas: lista.itens.map((i: any) => { const d = document.createElement('div'); w.render(lista.render_item(i), d); return [...d.querySelectorAll('urbi-prosa')].map((p: any) => p.textContent.replace(/\s+/g, ' ').trim()); }) };
    });
    assert.equal(r.tabelas, 0);
    assert.deepEqual(r.linhas[0], ['Casa com piscina', 'R$ 1.450.000 · ativo']);
    assert.deepEqual(r.linhas[3], ['Casa', 'Sob consulta · rascunho']);
  }, { viewport: { width: 390, height: 844 } }));

test('Carteira sem nenhum imóvel: o vazio que ensina, com o exemplo', (t) =>
  abrir(t, '/imoveis', async (pagina) => {
    const tela = await pagina.evaluate(() => (window as any).todos('urbi-estado-vazio').map((e: any) => e.getAttribute('mensagem')).join() + (window as any).profundo(document.getElementById('raiz')));
    assert.match(tela, /Cadastre o primeiro imóvel/);
    assert.match(tela, /Exemplo Apto 2 quartos · R\$ 450\.000 Novo imóvel \(com fotos\)/);
  }, { entrada: COM_RENDER(ENTRADA).replace('window.itens = [grande, pouco, sem, rascunho];', 'window.itens = [];') }));

test('Ficha: cabeçalho, quatro abas com até quatro cartões, a lateral de três, e qualidade, números e proprietário uma vez cada', (t) =>
  abrir(t, '/imoveis?busca=casa&item=1', async (pagina) => {
    const geral = await lerFicha(pagina);
    assert.deepEqual(geral.cab, {
      titulo: 'Casa com piscina · Jardim Botânico', subtitulo: 'R$ 1.450.000 · 320 m² · publicado · todos veem · IM-0001', voltar: { texto: 'Imóveis', sub: '/imoveis?busca=casa' },
      botoes: ['Criar peça'], menu: ['Ver na Página', 'Editar', 'Mudar a situação', 'Copiar o link', 'Remover'],
    });
    assert.deepEqual(geral.abas, ['Visão geral', 'Interessados', 'Reservado', 'Arquivos']);
    const LATERAL = ['Situação', 'Qualidade do anúncio · 70 de 100', 'Números · 30 dias'];
    const PRINCIPAL: Record<string, string[]> = {
      geral: ['Fotos', 'O imóvel', 'Descrição'],
      interessados: ['Clientes que combinam', 'Enviado a · 2', 'Visitas · 1', 'Negócios · 9'],
      reservado: ['Proprietário', 'Autorização de venda', 'O que o proprietário aceita'],
      arquivos: ['Fotos · 4', 'Documentos · 1'],
    };
    for (const [aba, cartoes] of Object.entries(PRINCIPAL)) {
      await irParaAba(pagina, aba);
      const f = await lerFicha(pagina);
      assert.equal(f.ativa, aba);
      assert.equal(f.url, `/portal_corretor/imoveis?busca=casa&item=1${aba === 'geral' ? '' : `&secao=${aba}`}`, 'a aba fica no endereço');
      assert.deepEqual(f.principal, cartoes, aba);
      assert.deepEqual(f.lateral, LATERAL, `${aba}: a mesma lateral`);
      assert.equal(f.estilos, 0);
      assert.deepEqual(f.kpis, ['Visitas à ficha=0', 'Enviado a=3', 'Cliques nos envios=4', 'Contatos=5', 'Visitas marcadas=2'], 'um período só, o que a rota devolve');
      assert.equal(f.tudo.match(/70 de 100/g)!.length, 1, `${aba}: a nota uma vez`);
      assert.equal((f.tudo.match(/Dono Silva/g) ?? []).length, aba === 'reservado' ? 1 : 0, `${aba}: o proprietário só na Reservado`);
      // Alvo e mínimo começam escondidos; fora da Reservado nem o cartão existe.
      assert.doesNotMatch(f.tudo, /1\.400\.000|1\.313\.000/, `${aba}: alvo e recuo`);
      assert.equal(/Só você e o Negociador veem/.test(f.tudo), aba === 'reservado');
    }
    assert.match(geral.texto['O imóvel'], /Rua Secreta, 12 .*Na Página aparece só o bairro\./);
    assert.match(geral.texto['Situação'], /Publicado Mudar Aparece na sua Página Todos veem/);
    assert.match(geral.texto['Qualidade do anúncio · 70 de 100'], /Pelo menos 8 fotos públicas \(tem 3\) Resolver .*CRECI/);
  }));

test('Ficha · Reservado: o selo "só você vê", a autorização com Anexar, Ver as anteriores e Revogar, e os valores mascarados', (t) =>
  // `secao=autorizacao` é o endereço do Início e do aviso de autorização vencendo.
  abrir(t, '/imoveis?item=1&secao=autorizacao', async (pagina) => {
    const f = await lerFicha(pagina);
    assert.equal(f.ativa, 'reservado');
    assert.match(f.tudo, /só você vê\s+Nada desta aba vai para a Página, para as seleções nem para o cliente\./);
    assert.match(f.texto['Autorização de venda'], /Assinada Vigente até 30\/03\/2026\..*Exclusividade Sim.*6% · R\$ 87\.000,00 prevista/);
    for (const m of ['Anexar o documento assinado', 'Ver as anteriores', 'Registrar outra', 'Revogar']) assert.ok(f.texto['Autorização de venda'].includes(m), m);
    assert.match(f.texto['O que o proprietário aceita'], /Preço pedido R\$ 1\.450\.000 Alvo •••••• Mínimo aceito •••••• .*4 rodadas · passo de até 40%.*Da negociação com Ana/);
    const clicar = (rotulo: string) => pagina.evaluate(async (r: string) => { (window as any).todos('urbi-botao').find((b: any) => b.textContent.trim() === r).click(); await new Promise((x) => setTimeout(x, 60)); }, rotulo);
    await clicar('Mostrar os valores');
    assert.match((await lerFicha(pagina)).texto['O que o proprietário aceita'], /Alvo R\$ 1\.400\.000 Mínimo aceito R\$ 1\.313\.000/);
    await clicar('Abrir o negócio');
    assert.equal(await pagina.evaluate(() => location.pathname + location.search), '/portal_corretor/clientes?visao=negociacoes&item=77');
  }));

test('Ficha · Reservado: sem negociação em andamento, "O que o proprietário aceita" não aparece; sem autorização, Registrar', (t) =>
  abrir(t, '/imoveis?item=2&secao=reservado', async (pagina) => {
    const f = await lerFicha(pagina);
    assert.deepEqual(f.principal, ['Proprietário', 'Autorização de venda']);
    assert.match(f.texto['Autorização de venda'], /Sem autorização\..*Registrar/);
    assert.match(f.texto['Proprietário'], /Não informado/);
  }));

test('Ficha · Interessados: quem combina com Enviar, o que cada um fez, visitas e negócios', (t) =>
  abrir(t, '/imoveis?item=1&secao=interessados', async (pagina) => {
    const f = await lerFicha(pagina);
    assert.match(f.texto['Clientes que combinam'], /Beto Morno · combina em região, preço e vagas Enviar/);
    assert.match(f.texto['Enviado a · 2'], /Caio Enviado em 2 de dezembro\. Abriu o link 3 vezes\./);
    assert.match(f.texto['Enviado a · 2'], /Beto Recebeu numa seleção: Gostei\./, 'quem reagiu numa seleção continua na tela');
    assert.match(f.texto['Visitas · 1'], /Sábado, 19 de dezembro.* · Ana Nota 4\/5\. Gostou\. \(não compartilhar com o proprietário\) Feita/);
    assert.match(f.texto['Negócios · 9'], /Mostrando 1 de 9\..*Compra da casa Ana · Proposta Abrir/);
    await pagina.evaluate(async () => {
      const w = window as any;
      const lista = w.todos('urbi-lista').find((l: any) => l.itens.some((i: any) => i.motivos));
      const d = document.createElement('div');
      w.render(lista.render_item(lista.itens[0]), d);
      d.querySelector<HTMLElement>('urbi-botao')!.click();
      await new Promise((x) => setTimeout(x, 100));
    });
    assert.deepEqual(await pagina.evaluate(() => (window as any).enviados), [['POST', '/envios', { contato_id: 8, imovel_id: 1, tipo: 'imovel', canal: 'whatsapp' }]]);
  }));

test('Ficha · Arquivos: capa, subir e usar como capa andam só entre as fotos; documento leva o selo', (t) =>
  abrir(t, '/imoveis?item=1&secao=arquivos', async (pagina) => {
    const f = await lerFicha(pagina);
    assert.match(f.texto['Fotos · 4'], /3 aparecem no anúncio\. A primeira é a capa\..*Foto 21 No anúncio · enviado em 2 de dezembro Capa.*Foto 23 Fora do anúncio/);
    assert.match(f.texto['Documentos · 1'], /só você vê Documento nunca aparece no anúncio\..*Autorização assinada enviado em 18 de dezembro/);
    const escolher = (foto: number, rotulo: string) => pagina.evaluate(async ([id, r]: any) => {
      const w = window as any;
      const lista = w.todos('urbi-lista')[0];
      const d = document.createElement('div');
      w.render(lista.render_item(lista.itens.find((i: any) => i.id === id)), d);
      const item = [...d.querySelectorAll('urbi-dropdown-item')].find((x) => x.textContent!.trim() === r);
      if (!item) return false;
      item.dispatchEvent(new CustomEvent('urbi:dropdown-select'));
      await new Promise((x) => setTimeout(x, 80));
      return true;
    }, [foto, rotulo]);
    assert.equal(await escolher(21, 'Subir'), false, 'a primeira não sobe');
    assert.equal(await escolher(21, 'Usar como capa'), false, 'já é a capa');
    assert.equal(await escolher(24, 'Subir'), true);
    assert.equal(await escolher(23, 'Usar como capa'), true);
    // O documento (31) fica no lugar dele: a foto 24 troca com a 23, a vizinha dela entre as fotos.
    assert.deepEqual(await pagina.evaluate(() => (window as any).enviados.map((e: any) => e[2].ids)), [[21, 22, 24, 31, 23], [23, 21, 22, 31, 24]]);
  }));

test('Ficha: a chave "Aparece na sua Página" grava; recusada, volta ao que está gravado; Resolver leva à aba das fotos', (t) =>
  abrir(t, '/imoveis?item=1', async (pagina) => {
    await pagina.evaluate(() => { const w = window as any; w.recusar = true; w.todos('urbi-toggle')[0].checked = false; });
    await emitir(pagina, 'urbi-toggle', 'urbi-toggle:change', false);
    assert.deepEqual(await pagina.evaluate(() => (window as any).enviados), [['PATCH', '/imoveis/1', { publicado_pagina: false }]]);
    assert.equal(await pagina.evaluate(() => (window as any).todos('urbi-toggle')[0].checked), true, 'a chave volta');
    await pagina.evaluate(async () => { (window as any).todos('urbi-botao').find((b: any) => b.textContent.trim() === 'Resolver').click(); await new Promise((x) => setTimeout(x, 60)); });
    assert.equal((await lerFicha(pagina)).ativa, 'arquivos');
  }));

test('Ficha: rascunho mantém Continuar cadastro; sem os números, a frase e nunca zero', (t) =>
  abrir(t, '/imoveis?item=3', async (pagina) => {
    const f = await lerFicha(pagina);
    assert.deepEqual(f.cab.botoes, ['Continuar cadastro']);
    assert.deepEqual(f.cab.menu, ['Criar peça', 'Editar', 'Mudar a situação', 'Remover'], 'fora da Página não há Ver na Página nem link');
    assert.match(f.cab.subtitulo, /^Sob consulta · rascunho · só você vê/);
    assert.deepEqual(f.kpis, []);
    assert.match(f.texto['Números · 30 dias'], /Não foi possível carregar os números agora\. Tentar de novo/);
  }, { antes: (() => ((window as any).semContexto = true)) as any }));

test('Ficha no celular: uma coluna, com as abas antes da Situação, e o ⋯ com tudo', (t) =>
  abrir(t, '/imoveis?item=1', async (pagina) => {
    const r = await pagina.evaluate(() => {
      const f = document.querySelector('pc-tela-ficha-imovel')!;
      const s = (window as any).todos('urbi-card').find((c: any) => c.getAttribute('titulo') === 'Situação');
      return { antes: !!(f.compareDocumentPosition(s) & Node.DOCUMENT_POSITION_FOLLOWING), colunas: (window as any).todos('urbi-3-colunas').length };
    });
    assert.deepEqual(r, { antes: true, colunas: 0 });
  }, { viewport: { width: 390, height: 844 } }));

// ---------- Na Página só com a Página no ar ----------

const pausa = (pagina: any, ms = 80) => pagina.waitForTimeout(ms);
/** Muda as variáveis da api falsa antes do primeiro desenho. */
const preparar = (codigo: string, extra = {}) => ({ entrada: COM_RENDER(ENTRADA).replace(/\ndesenhar\(\);\n$/, `\n${codigo}\ndesenhar();\n`), ...extra });
const ANUNCIADOS = 'for (const i of window.itens) i.publicavel = i.publicado_pagina;';
const botao = (pagina: any, rotulo: string, n = 0) =>
  pagina.evaluate(async ([r, i]: any) => {
    (window as any).todos('urbi-botao').filter((b: any) => b.textContent.trim() === r)[i].click();
    await new Promise((x) => setTimeout(x, 80));
  }, [rotulo, n]);
const selos = (pagina: any) =>
  pagina.evaluate(() => {
    const w = window as any;
    const tab = w.todos('urbi-tabela')[0];
    const lista = w.todos('urbi-lista')[0];
    if (tab) return tab.linhas.map((l: any) => w.celulas(l)[1].replace(/\s*\d+ de 100$/, ''));
    return lista.itens.map((i: any) => { const d = document.createElement('div'); w.render(lista.render_item(i), d); return d.querySelectorAll('urbi-prosa')[1].textContent!.replace(/\s+/g, ' ').trim(); });
  });

for (const [nome, codigo, selo, quem, frase] of [
  ['no ar', '', 'Publicado', 'publicado · todos veem', /Todos veem: está na sua Página/],
  ['fora do ar', 'window.publicada = null;', 'Ativo', 'ativo · só você vê', /Só você vê: ele está marcado, mas falta publicar a sua Página\./],
  ['com a leitura falha', 'window.semPagina = true;', 'Ativo', 'ativo', /Marcado para a sua Página\. Não foi possível conferir agora se ela está no ar\./],
] as [string, string, string, string, RegExp][]) {
  test(`Página ${nome}: o mesmo selo na tabela, no celular, no cabeçalho e na lateral`, async (t) => {
    const celular = { viewport: { width: 390, height: 844 } };
    await abrir(t, '/imoveis', async (pagina) => assert.deepEqual(await selos(pagina), [selo, selo, selo, 'Rascunho']), preparar(ANUNCIADOS + codigo));
    await abrir(t, '/imoveis', async (pagina) => assert.equal((await selos(pagina))[0], `R$ 1.450.000 · ${selo.toLowerCase()}`), preparar(ANUNCIADOS + codigo, celular));
    await abrir(t, '/imoveis?item=1', async (pagina) => {
      const f = await lerFicha(pagina);
      assert.equal(f.cab.subtitulo, `R$ 1.450.000 · 320 m² · ${quem} · IM-0001`);
      assert.match(f.texto['Situação'], new RegExp(`^Situação ${selo} Mudar`));
      assert.match(f.texto['Situação'], frase);
    }, preparar(codigo));
  });
}

test('Página ainda não lida: a lista aparece sem selo trocado depois, e a busca não lê a Página de novo', (t) =>
  abrir(t, '/imoveis', async (pagina) => {
    assert.deepEqual(await selos(pagina), ['Conferindo…', 'Conferindo…', 'Conferindo…', 'Rascunho']);
    await pagina.evaluate(() => (window as any).presas[0]({ pagina: { publicada_em: '2026-12-01' } }));
    await pausa(pagina);
    assert.equal((await selos(pagina))[0], 'Publicado');
    await pagina.evaluate(() => { (window as any).prender = null; });
    await pagina.evaluate(() => (window as any).todos('pc-lista-imoveis')[0].filtrar({ busca: 'c' }));
    await pausa(pagina);
    const lidas = await pagina.evaluate(() => ({ pagina: (window as any).chamadas.filter((c: string) => c === '/pagina').length, lista: (window as any).chamadas.filter((c: string) => c === '/imoveis?').length }));
    assert.deepEqual(lidas, { pagina: 1, lista: 2 });
  }, preparar(`${ANUNCIADOS} window.prender = '/pagina';`)));

// ---------- O que a tela de antes mostrava ----------

test('Carteira: a nota dos 90 dias embaixo da tabela, só com números e só no computador', async (t) => {
  const nota = (pagina: any) => pagina.evaluate(() => /Números dos últimos 90 dias\. O percentual é contatos sobre visitas à ficha\./.test((window as any).profundo(document.getElementById('raiz'))));
  await abrir(t, '/imoveis', async (pagina) => assert.equal(await nota(pagina), true));
  await abrir(t, '/imoveis', async (pagina) => assert.equal(await nota(pagina), false), { viewport: { width: 390, height: 844 } });
  await abrir(t, '/imoveis', async (pagina) => assert.equal(await nota(pagina), false), preparar('for (const i of window.itens) i.numeros_90d = null;'));
});

test('Ficha · Interessados: envios sem leitura ficam sem contagem; com a lista cortada, o cartão não dá total nem conta pessoas', async (t) => {
  await abrir(t, '/imoveis?item=1&secao=interessados', async (pagina) => {
    const f = await lerFicha(pagina);
    assert.deepEqual(f.principal, ['Clientes que combinam', 'Enviado a', 'Visitas · 1', 'Negócios · 1'], 'sem o contexto, os negócios que vieram');
    assert.match(f.texto['Enviado a'], /Não foi possível carregar os envios agora\./);
  }, preparar('window.semEnvios = true; window.semContexto = true;'));
  await abrir(t, '/imoveis?item=1&secao=interessados', async (pagina) => {
    const f = await lerFicha(pagina);
    assert.deepEqual(f.principal, ['Clientes que combinam', 'Enviado a', 'Visitas · 100 ou mais', 'Negócios · 9']);
    assert.match(f.texto['Enviado a'], /Podem faltar nesta lista reações feitas em seleções\./);
    assert.match(f.texto['Enviado a'], /Caio .*Beto Recebeu numa seleção/);
    assert.doesNotMatch(f.texto['Enviado a'], /pessoas?|ou mais/);
  }, preparar("window.fichaMais = { interessados_truncado: true, visitas: Array.from({ length: 100 }, (_, i) => ({ id: i, status: 'feita', contato_id: 5 })) };"));
});

test('Ficha · Enviado a: corte só nos negócios, sem envio nem reação, não diz "0 ou mais" nem que ninguém reagiu', (t) =>
  abrir(t, '/imoveis?item=1&secao=interessados', async (pagina) => {
    const f = await lerFicha(pagina);
    assert.ok(f.principal.includes('Enviado a'), f.principal.join());
    const cartao = f.texto['Enviado a'];
    assert.match(cartao, /Ainda não foi enviado a nenhum cliente\./);
    assert.match(cartao, /Podem faltar nesta lista reações feitas em seleções\./);
    assert.doesNotMatch(cartao, /\d|pessoas?|ou mais|ninguém reagiu/);
  }, preparar(`window.enviosFalsos = []; window.fichaMais = { interessados_truncado: true,
    negocios: Array.from({ length: 100 }, (_, i) => ({ id: i, titulo: 'Negócio ' + i, contato_id: 100 + i })),
    interessados: Array.from({ length: 50 }, (_, i) => ({ contato_id: 100 + i, nome: 'Cliente ' + i, situacao: 'Proposta', origem: 'negocio' })) };`)));

test('Ficha · Enviado a: envios no teto dizem "100 ou mais", com ou sem o corte da rota', async (t) => {
  for (const cortada of [false, true]) {
    await abrir(t, '/imoveis?item=1&secao=interessados', async (pagina) => {
      const f = await lerFicha(pagina);
      assert.ok(f.principal.includes('Enviado a · 100 ou mais'), f.principal.join());
    }, preparar(`window.enviosFalsos = Array.from({ length: 100 }, (_, i) => ({ id: i, contato_id: 200 + i, contato_nome: 'C' + i, enviado_em: '2026-12-02T12:00:00Z', cliques: 0 }));
      window.fichaMais = { interessados_truncado: ${cortada}, interessados: [] };`));
  }
});

// ---------- O aviso do filtro de tela ----------

test('Carteira cortada: o aviso do filtro vale com todos, com nenhum e some ao limpar; valor desconhecido não é filtro', async (t) => {
  const tela = (pagina: any) => pagina.evaluate(() => (window as any).profundo(document.getElementById('raiz')));
  const DO_FILTRO = /Tipo e faixa de preço valem para os \d imóveis carregados, de 120\./;
  const cortada = "window.totalFalso = 120; window.itens = window.itens.filter((i) => i.tipo === 'apartamento');";
  for (const tipo of ['apartamento', 'casa']) {
    await abrir(t, `/imoveis?tipo=${tipo}`, async (pagina) => {
      assert.match(await tela(pagina), DO_FILTRO, tipo === 'casa' ? 'nenhum passa' : 'todos passam');
      await pagina.evaluate(async () => {
        const w = window as any;
        w.resposta = { visibilidade: null, tipo: null, faixa: null };
        w.todos('urbi-botao').find((b: any) => b.textContent.trim().startsWith('Filtros')).click();
        await new Promise((x) => setTimeout(x, 80));
      });
      assert.match(await tela(pagina), /Mostrando 2 de 120\./, 'limpo');
      assert.doesNotMatch(await tela(pagina), DO_FILTRO);
    }, preparar(cortada));
  }
  for (const q of ['tipo=castelo', 'tipo=constructor', 'faixa=qualquer']) await abrir(t, `/imoveis?${q}`, async (pagina) => assert.match(await tela(pagina), /Mostrando 2 de 120\./, q), preparar(cortada));
});

// ---------- J e K ----------

const itemAberto = (pagina: any) => pagina.evaluate(() => new URLSearchParams(location.search).get('item'));

test('Ficha aberta pelo endereço: J e K andam pela carteira dos filtros dele, e o caminho com id não perde os filtros', async (t) => {
  await abrir(t, '/imoveis?situacao=ativo&visibilidade=true&tipo=apartamento&item=2', async (pagina) => {
    assert.ok(await pagina.evaluate(() => (window as any).chamadas.includes('/imoveis?situacao=ativo&publicado_pagina=true')), 'a leitura leva os filtros da rota');
    await pagina.keyboard.press('j');
    await pausa(pagina);
    assert.equal(await itemAberto(pagina), '4');
    await pagina.keyboard.press('j');
    await pausa(pagina);
    assert.equal(await itemAberto(pagina), '4', 'o rascunho não está no filtro');
    await pagina.keyboard.press('k');
    await pausa(pagina);
    await pagina.keyboard.press('k');
    await pausa(pagina);
    assert.equal(await itemAberto(pagina), '2', 'a casa (1) é de outro tipo');
  });
  await abrir(t, '/imoveis/2?tipo=apartamento', async (pagina) => {
    await pagina.keyboard.press('j');
    await pausa(pagina);
    assert.equal(await pagina.evaluate(() => location.pathname + location.search), '/portal_corretor/imoveis?tipo=apartamento&item=4');
  }, { entrada: COM_RENDER(ENTRADA).replace('render(renderImoveis(desenhar), raiz)', "render(renderImoveis(desenhar, { imovel: Number(location.pathname.match(/imoveis\\/(\\d+)/)?.[1]) || undefined }), raiz)") });
});

test('Conta trocada: a ficha da anterior não se empresta, e J não anda pelos ids dela', (t) =>
  abrir(t, '/imoveis?item=1', async (pagina) => {
    assert.equal(await pagina.evaluate(() => !!(window as any).fichaAberta(1)), true);
    await pagina.evaluate(() => (window as any).escolherConta(200));
    assert.equal(await pagina.evaluate(() => (window as any).fichaAberta(1)), null);
    await pagina.keyboard.press('j');
    await pausa(pagina);
    assert.equal(await itemAberto(pagina), '1');
  }, { entrada: COM_RENDER(ENTRADA).replace("contas: [{ id: 100, nome: 'A' }], contaEscrita: 100", "contas: [{ id: 100, nome: 'A' }, { id: 200, nome: 'B' }]") }));

// ---------- Leituras fora de ordem ----------

test('Carteira: a resposta atrasada de outra busca não para J e K, antes ou depois da leitura do endereço', async (t) => {
  for (const atrasadaPrimeiro of [false, true]) {
    await abrir(t, '/imoveis', async (pagina) => {
      // A lista sem filtro está presa; a ficha abre com outra busca e lê a carteira dela (presa também).
      await pagina.evaluate(async () => {
        const w = window as any;
        w.prender = '/imoveis?situacao=ativo';
        history.pushState(null, '', '/portal_corretor/imoveis?situacao=ativo&item=2');
        dispatchEvent(new PopStateEvent('popstate'));
        await new Promise((x) => setTimeout(x, 80));
        w.prender = null;
      });
      assert.equal(await pagina.evaluate(() => (window as any).presas.length), 2);
      for (const i of atrasadaPrimeiro ? [0, 1] : [1, 0]) {
        await pagina.evaluate((n: number) => {
          const w = window as any;
          const dados = n ? w.itens.filter((x: any) => x.situacao === 'ativo') : w.itens;
          w.presas[n]({ dados, total: dados.length, pagina: 1, paginas: 1 });
        }, i);
        await pausa(pagina);
      }
      await pagina.keyboard.press('j');
      await pausa(pagina);
      assert.equal(await itemAberto(pagina), '4', atrasadaPrimeiro ? 'a atrasada chegou antes' : 'a atrasada chegou depois');
    }, preparar("window.prender = '/imoveis?';"));
  }
});

test('Ficha: sem a Página medindo, "Visitas à ficha" não aparece (nem zero, nem traço)', (t) =>
  abrir(t, '/imoveis?item=1', async (pagina) => {
    await pagina.evaluate(async () => {
      const w = window as any;
      w.semMedir = true;
      await w.todos('pc-tela-ficha-imovel')[0].lerContexto();
    });
    await pagina.waitForTimeout(60);
    assert.deepEqual((await lerFicha(pagina)).kpis, ['Enviado a=3', 'Cliques nos envios=4', 'Contatos=5', 'Visitas marcadas=2']);
  }));

test('Ficha: a resposta e a falha de uma leitura mais velha não trocam a da mais nova', (t) =>
  abrir(t, '/imoveis?item=1&secao=reservado', async (pagina) => {
    /** Duas leituras de `rota`; a segunda responde primeiro, e a primeira chega depois. */
    const cruzar = (rota: string, metodo: string, nova: unknown, velha: unknown) =>
      pagina.evaluate(async ([r, m, n, v]: any) => {
        const w = window as any;
        const ficha = w.todos('pc-tela-ficha-imovel')[0];
        const passo = () => new Promise((x) => setTimeout(x, 60));
        w.presas = [];
        w.prender = r;
        void ficha[m]();
        await passo(); // a primeira já está na rota presa quando a segunda sai
        void ficha[m]();
        await passo();
        w.prender = null;
        w.presas[1](n);
        await passo();
        w.presas[0](v === 'falha' ? Object.assign(new Error('x'), { status: 500 }) : v);
        await passo();
      }, [rota, metodo, nova, velha]);
    const doImovel = (titulo: string) => ({ imovel: { id: 1, codigo: 'IM-0001', titulo, tipo: 'casa', situacao: 'ativo' }, qualidade: { nota: 70, faltas: [] }, publicavel: false, midias: [], autorizacoes: [], visitas: [], negocios: [] });
    const contexto = (visitas: number) => ({ numeros: { visitas, enviados: 0, cliques: 0, negocios: 0 }, combinam: [], anunciavel: true });
    for (const velha of [doImovel('Velha'), 'falha']) {
      await cruzar('/imoveis/1', 'carregar', doImovel('Nova'), velha);
      const f = await lerFicha(pagina);
      assert.equal(f.cab.titulo, 'Nova');
      assert.doesNotMatch(f.tudo, /Não foi possível atualizar a ficha/);
    }
    for (const velha of [contexto(1), 'falha']) {
      await cruzar('/imoveis/1/contexto', 'lerContexto', contexto(8), velha);
      assert.equal((await lerFicha(pagina)).kpis.at(-1), 'Visitas marcadas=8');
      assert.equal(await pagina.evaluate(() => (window as any).todos('pc-tela-ficha-imovel')[0].falhaContexto), false);
    }
    const mandato = (c: number) => ({ vigente: { preco_pedido_c: c, alvo_c: c, recuo_c: c } });
    for (const velha of [mandato(100000000), 'falha']) {
      await cruzar('/negociacoes/77/mandato', 'lerMandato', mandato(200000000), velha);
      assert.match((await lerFicha(pagina)).texto['O que o proprietário aceita'], /Preço pedido R\$ 2\.000\.000/);
    }
    for (const velha of [{ dados: [] }, 'falha']) {
      await cruzar('/negociacoes', 'lerMandato', { dados: [{ id: 77, contato_nome: 'Nova', conduzida_por: 'ia' }] }, velha);
      assert.match((await lerFicha(pagina)).texto['O que o proprietário aceita'], /Da negociação com Nova\./);
    }
  }));

// ---------- A chave, a autorização e os gestos ----------

test('Chave "Aparece na sua Página": dois toques, um PATCH; no fim, o que está gravado, mesmo se a releitura falhar', (t) =>
  abrir(t, '/imoveis?item=1', async (pagina) => {
    const chave = () => pagina.evaluate(() => { const c = (window as any).todos('urbi-toggle')[0]; return [c.checked, c.hasAttribute('disabled')]; });
    assert.deepEqual(await chave(), [true, false]);
    await emitir(pagina, 'urbi-toggle', 'urbi-toggle:change', false);
    assert.deepEqual(await chave(), [false, true], 'gravando');
    await emitir(pagina, 'urbi-toggle', 'urbi-toggle:change', true);
    assert.deepEqual(await pagina.evaluate(() => (window as any).enviados), [['PATCH', '/imoveis/1', { publicado_pagina: false }]]);
    await pagina.evaluate(() => { const w = window as any; w.prender = '/imoveis/1'; w.presas[0](); });
    await pausa(pagina);
    await pagina.evaluate(() => (window as any).presas[1](Object.assign(new Error('x'), { status: 500 })));
    await pausa(pagina);
    assert.deepEqual(await chave(), [false, false]);
    assert.match((await lerFicha(pagina)).texto['Situação'], /Só você vê\. Ele aparece/);
  }, preparar('window.prenderPatch = true;')));

const autorizacao = (id: number, efetiva: string, x = {}) => ({ id, situacao: efetiva === 'vencida' ? 'assinada' : efetiva, situacao_efetiva: efetiva, vigente: false, inicio: '2025-01-01T12:00:00Z', fim: '2025-03-30T12:00:00Z', comissao_pct: 5, preco_autorizado_c: 150000000, ...x });
const comAutorizacoes = (...lista: unknown[]) => preparar(`window.fichaMais = { autorizacao_vigente: false, publicavel: false, autorizacoes: ${JSON.stringify(lista)} };`);

test('Ficha · Reservado: só com vencidas ou revogadas, Registrar à vista uma vez; por assinar, fica no menu', async (t) => {
  const conta = (texto: string, r: RegExp) => (texto.match(r) ?? []).length;
  await abrir(t, '/imoveis?item=1&secao=reservado', async (pagina) => {
    const texto = (await lerFicha(pagina)).texto['Autorização de venda'];
    assert.equal(conta(texto, /Registrar/g), 1);
    assert.match(texto, /Vencida.* Registrar Ver a autorização/);
    assert.equal(await pagina.evaluate(() => (window as any).todos('urbi-botao').filter((b: any) => b.textContent.trim() === 'Registrar').length), 1, 'como botão');
  }, comAutorizacoes(autorizacao(9, 'vencida', { documento_midia_id: 31 }), autorizacao(8, 'revogada')));
  await abrir(t, '/imoveis?item=1&secao=reservado', async (pagina) => {
    const texto = (await lerFicha(pagina)).texto['Autorização de venda'];
    assert.equal(conta(texto, /Registrar/g), 1);
    assert.match(texto, /Marcar assinada .*Registrar outra/);
  }, comAutorizacoes(autorizacao(10, 'enviada'), autorizacao(9, 'vencida')));
});

test('Ficha: Revogar e Remover confirmam e mandam o PATCH certo', (t) =>
  abrir(t, '/imoveis?item=1&secao=reservado', async (pagina) => {
    await pagina.evaluate(async () => {
      (window as any).todos('urbi-dropdown-item').find((i: any) => i.textContent.trim() === 'Revogar').dispatchEvent(new CustomEvent('urbi:dropdown-select'));
      await new Promise((x) => setTimeout(x, 80));
    });
    assert.equal(await pagina.evaluate(() => (window as any).confirmou.titulo), 'Revogar autorização');
    await pagina.evaluate(async () => { (window as any).cab.acoes.find((a: any) => a.rotulo === 'Remover').aoEscolher(); await new Promise((x) => setTimeout(x, 80)); });
    assert.equal(await pagina.evaluate(() => (window as any).confirmou.titulo), 'Remover imóvel');
    assert.deepEqual(await pagina.evaluate(() => (window as any).enviados), [['PATCH', '/autorizacoes/9', { situacao: 'revogada' }], ['PATCH', '/imoveis/1/remover', {}]]);
    assert.equal(await pagina.evaluate(() => location.pathname + location.search), '/portal_corretor/imoveis');
  }));

test('Ficha · Resolver: pendência de dados abre os dados; a de autorização, a assinatura da que está por assinar', (t) =>
  abrir(t, '/imoveis?item=1', async (pagina) => {
    await botao(pagina, 'Resolver');
    assert.equal(await pagina.evaluate(() => (window as any).pedido.titulo), 'Dados do imóvel');
    await botao(pagina, 'Resolver', 1);
    assert.equal(await pagina.evaluate(() => (window as any).pedido.titulo), 'Marcar como assinada');
  }, preparar(`window.fichaMais = { qualidade: { nota: 70, faltas: ['Preço informado', 'Autorização de venda assinada e vigente'] }, autorizacoes: ${JSON.stringify([autorizacao(10, 'enviada')])} };`)));
