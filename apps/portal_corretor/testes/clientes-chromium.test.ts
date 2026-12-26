import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { build } from 'esbuild';

// Clientes (rodada 5, #457) no DOM de verdade (Chromium): as abas Lista, Funil e Negociações na largura toda, cada uma
// com uma fileira de filtros; a ficha como página com `?item=` e `?secao=`, que sobrevivem a recarregar; o J/K na
// página; e um id que a conta não enxerga (de outro corretor) mostra "Não encontrado". Os primitivos `urbi-*` são elementos sem registro: o teste mede a estrutura
// e os dados que a tela entrega a eles. Sem Playwright instalado (o CI do kit não traz navegador), pula.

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
window.render = render;
import { cabecalhoClientes, cabecalhoNegociacoes, renderClientes, renderNegociacoes } from './frontend/telas/clientes';
import { contatoDoEndereco } from './frontend/enderecos';
import { instalarAtalhos } from './frontend/atalhos';
instalarAtalhos(() => true);
window.cabecalho = () => (location.pathname.endsWith('/negociacoes') ? cabecalhoNegociacoes() : cabecalhoClientes(() => {}));
window.emFoco = () => contatoDoEndereco(location.pathname.replace('/portal_corretor', ''), location.search);
const CONTATOS = [
  { id: 7, nome: 'Ana Ribeiro', telefone: '+5561999990001', email: 'ana@exemplo.com', papeis: 'comprador', temperatura: 'quente', origem_canal: 'pagina', proximo_passo: 'Responder a contraproposta', proximo_passo_em: '2020-01-01T12:00:00Z',
    etapa_nome: 'Proposta', estado: 'proposta', perfil_busca: { tipos: ['casa'], quartos: 4 }, ultimo_contato_em: null },
  { id: 8, nome: 'Bruno Lima', telefone: null, email: null, papeis: 'proprietario', temperatura: null, origem_canal: null, proximo_passo: 'Ligar', proximo_passo_em: null },
];
const ficha = (c) => ({
  contato: { ...c, criado_em: '2026-10-01T12:00:00Z', ultimo_contato_em: null, observacoes: null,
    perfil_busca: { finalidade: 'moradia', tipos: ['apartamento'], regioes: ['Sudoeste'], preco_max_c: 90000000, quartos: 3 } },
  negocios: [{ id: 1, titulo: 'Compra', etapa_nome: 'Visita', etapa_tipo: 'andamento', pipeline: 'compra', valor_estimado_c: 0 }],
  atividades: [], visitas: [], linha_do_tempo: [{ id: 1, resumo: 'Contato registrado', ocorrido_em: '2026-10-02T12:00:00Z', autor_nome: 'Marina' }],
  consentimento: null, classificacoes: [],
  abordagem: c.id === 7 ? { abordagem: 'Ligar para combinar visita', canal_sugerido: 'ligacao', vencida: false, vence_em: null, etapa_nome: 'Visita' } : null,
});
const chamadas = [];
window.chamadas = chamadas;
window.navegou = [];
window.alertas = [];
window.urbiVerso = {
  subRota: () => location.pathname.replace(/^\\/portal_corretor/, '') || '/',
  href: (s) => '/portal_corretor' + s,
  navegarSub: (s) => window.navegou.push(s),
  usuario: () => ({ id: 1, nome: 'Marina' }),
  contexto: () => ({ carregado: true, nivel: 'usuario', roles: window.ROLES ?? ['corretor'], conta: { resolucao: 'escopado', contas: [{ id: 100, nome: 'A' }], contaEscrita: 100 } }),
  notificar: () => {},
  alertar: async (a) => { window.alertas.push(a.titulo); },
  api: async (rota) => {
    chamadas.push(rota);
    const [caminho] = rota.split('?');
    // Resposta presa da lista, para chegar depois de a tela sair da página.
    if (window.seguraLista && (caminho === '/contatos' || caminho === '/negociacoes')) await window.seguraLista;
    // Várias páginas: \`window.muitos\` clientes, dois por página.
    if (caminho === '/contatos' && window.muitos) {
      const p = Number(new URLSearchParams(rota.split('?')[1]).get('pagina') ?? 1);
      return { dados: window.muitos.slice((p - 1) * 2, p * 2).map((id) => ({ ...CONTATOS[0], id, nome: 'Cliente ' + id })), total: window.muitos.length };
    }
    // Mais de uma página de negociações: a que espera a pessoa está na segunda.
    if (caminho === '/negociacoes' && window.duasPaginas) {
      const p = Number(new URLSearchParams(rota.split('?')[1]).get('pagina') ?? 1);
      const base = { contato_nome: 'Ana Ribeiro', rodadas: 1 };
      const dados = p === 1 ? [{ ...base, id: 1, estado: 'ativa', conduzida_por: 'ia' }] : [{ ...base, id: 2, estado: 'aguardando_corretor', conduzida_por: 'ia' }, { ...base, id: 1, estado: 'ativa', conduzida_por: 'ia' }];
      return { dados, total: 101, pagina: p, paginas: 2 };
    }
    if (caminho === '/conta') return { configuracoes: { dias_cliente_parado: 7 } };
    if (caminho === '/contatos') {
      const q = new URLSearchParams(rota.split('?')[1]);
      if (window.semClientes) return { dados: [], total: 0 };
      const dados = CONTATOS.filter((c) => (!q.get('proximo_passo_em[lt]') || c.proximo_passo_em) && (!q.get('busca') || c.nome.toLowerCase().includes(q.get('busca'))) && (!q.get('temperatura') || c.temperatura === q.get('temperatura')));
      return { dados, total: dados.length, estados: { novo: 1, proposta: 1 } };
    }
    if (caminho === '/negociacoes') {
      // A rota filtra o estado; para o negociador humano, já devolve só as atribuídas a ele.
      const base = { contato_nome: 'Ana Ribeiro', imovel_titulo: 'Casa 4 quartos', ultima_oferta_c: 132000000, preco_pedido_c: 145000000, rodadas: 2, proposta_vale_ate: '2020-01-01T12:00:00Z' };
      const estados = new URLSearchParams(rota.split('?')[1]).get('estado').split(',');
      const todas = [
        { ...base, id: 1, estado: 'aguardando_corretor', conduzida_por: 'ia' },
        { ...base, id: 2, estado: 'ativa', conduzida_por: 'ia', ultima_oferta_c: null, rodadas: 0, proposta_vale_ate: null },
        { ...base, id: 3, estado: 'ativa', conduzida_por: 'corretor' },
        { ...base, id: 4, estado: 'aguardando_cliente', conduzida_por: 'humano', negociador_nome: 'Nina' },
        { ...base, id: 5, estado: 'ganha', conduzida_por: 'ia' },
      ].filter((n) => estados.includes(n.estado) && (!window.ROLES || n.conduzida_por === 'humano'));
      return { dados: todas, total: todas.length };
    }
    if (caminho === '/funil/etapas') return { etapas: [] };
    if (caminho === '/envios') return { dados: [] };
    if (caminho === '/selecoes') return { dados: [] };
    // Quadro fictício: um cartão com abordagem atrasada (Ana) e um em dia (Bruno).
    if (caminho === '/funil/quadro') return {
      etapas: [{ id: 1, nome: 'Novo', tipo: 'aberta' }],
      negocios: [
        { id: 1, etapa_id: 1, contato_id: 7, contato_nome: 'Ana Ribeiro', titulo: 'Compra', imovel_id: 3, imovel_nome: 'Casa no Lago Sul', temperatura: 'quente', abordagem_vencida: true, valor_estimado_c: 80000000, comissao_prevista_c: 4000000, proximo_passo_em: '2020-01-01T12:00:00Z' },
        { id: 2, etapa_id: 1, contato_id: 8, contato_nome: 'Bruno Lima', titulo: 'Compra', imovel_id: null, imovel_nome: null, temperatura: null, abordagem_vencida: false, comissao_prevista_c: 1000000 },
      ],
      passagem: [], funis: { compra: 2, venda_captacao: 0 }, temperaturas: { quente: 1, morno: 0, frio: 0 },
    };
    const m = caminho.match(/^\\/contatos\\/(\\d+)(\\/.*)?$/);
    const c = m && CONTATOS.find((x) => x.id === Number(m[1]));
    // Contato de outra conta: a rota responde 404 (o RLS não devolve a linha).
    if (m && !c) throw Object.assign(new Error('Contato não encontrado.'), { status: 404 });
    if (m && !m[2]) {
      if (c.id === 7 && window.seguraFicha) await window.seguraFicha;
      return ficha(c);
    }
    if (m && m[2] === '/mensagem-sugerida' && window.sugerirFalha) throw new Error('IA fora do ar');
    if (m && m[2] === '/mensagem-sugerida') return { mensagem: 'Oi, Ana!', ia: false };
    if (m && m[2] === '/ia' && window.seguraSonda) await window.seguraSonda;
    if (m && m[2] === '/ia' && window.sondaFalha) throw Object.assign(new Error('Erro de rede'), { status: 503 });
    if (m && m[2] === '/ia') return { resumo: false, mensagem: false };
    if (m && m[2] === '/portal') return { ativo: true, link: '/portal_corretor/c?t=x', criado_em: '2026-10-03T12:00:00Z' };
    if (m && m[2] === '/tarefas-cliente') return { dados: [] };
    return {};
  },
};
window.baixados = [];
window.urbiVerso.fetch = async (rota) => { window.baixados.push(rota); return new Response('nome', { status: window.exportarFalha ? 500 : 200 }); };
const raiz = document.getElementById('raiz');
const desenhar = () => render(location.pathname.endsWith('/negociacoes') ? renderNegociacoes(desenhar) : renderClientes(desenhar), raiz);
window.desenhar = desenhar;
window.addEventListener('popstate', desenhar);
/** O que o elemento sem registro receberia: desenha o conteúdo de uma linha para ler o texto. */
window.celulas = (tabela, linha) => tabela.colunas.map((c) => { const d = document.createElement('div'); render(c.render ? c.render(linha) : c.valor(linha), d); return window.profundo(d); });
window.itemDesenhado = (f, item) => { const d = document.createElement('div'); render(f(item), d); return window.profundo(d); };
window.disparar = (alvo, nome, detail) => alvo.dispatchEvent(new CustomEvent(nome, { detail, bubbles: true, composed: true }));
desenhar();
`;

/** Texto de um nó e de todas as sombras abaixo dele (os elementos da app usam shadow DOM). */
const PROFUNDO = `
window.profundo = (no) => {
  if (!no) return '';
  const partes = [];
  const andar = (n) => {
    if (n.nodeType === 3) partes.push(n.textContent);
    // Título de cartão e rótulo de botão moram em atributo.
    if (n.nodeType === 1 && n.getAttribute('titulo')) partes.push(n.getAttribute('titulo'));
    if (n.shadowRoot) andar(n.shadowRoot);
    for (const f of n.childNodes) andar(f);
  };
  andar(no);
  return partes.join(' ').replace(/\\s+/g, ' ').trim();
};
window.achar = (raiz, seletor) => {
  const fila = [raiz];
  if (raiz?.shadowRoot) fila.push(raiz.shadowRoot);
  while (fila.length) {
    const n = fila.shift();
    const r = n.querySelector?.(seletor);
    if (r) return r;
    for (const e of n.querySelectorAll?.('*') ?? []) if (e.shadowRoot) fila.push(e.shadowRoot);
  }
  return null;
};
`;

/** Monta a página de teste (o pacote da tela e a api falsa) e devolve o navegador para fechar no fim. */
async function montar(pw: any) {
  const pacote = await build({
    stdin: { contents: ENTRADA, resolveDir: process.cwd(), loader: 'ts' },
    bundle: true,
    write: false,
    format: 'iife',
    target: 'es2022',
    tsconfig: 'tsconfig.json',
    logLevel: 'silent',
  });
  const html = `<!doctype html><html><head><meta charset="utf-8"></head><body><div id="raiz"></div><script>${PROFUNDO}</script><script>${pacote.outputFiles[0].text}</script></body></html>`;
  const navegador = await pw.chromium.launch();
  const pagina = await navegador.newPage({ viewport: { width: 1440, height: 900 } });
  await pagina.route(`${ORIGEM}/**`, (r: any) => r.fulfill({ contentType: 'text/html', body: html }));
  return { navegador, pagina };
}

test('Ficha: sonda de IA que falha explica o Resumir desligado; antes de a sonda terminar, não afirma nada', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const { navegador, pagina } = await montar(pw);
  try {
    // A sonda fica presa: o Resumir está desligado, mas a tela ainda não diz "indisponível".
    await pagina.addInitScript(() => {
      const w = window as any;
      w.sondaFalha = true;
      w.seguraSonda = new Promise((resolver) => (w.soltarSonda = resolver));
    });
    const texto = () => pagina.evaluate(() => (window as any).profundo(document.querySelector('pc-ficha-contato-foco')));
    await pagina.goto(`${ORIGEM}/portal_corretor/clientes?item=7`);
    await pagina.waitForTimeout(50);
    assert.match(await texto(), /Resumir/);
    assert.doesNotMatch(await texto(), /indisponível/i, 'antes de a sonda terminar a tela não afirma "indisponível"');
    // A sonda termina com erro 503: o Resumir segue desligado e a dica de IA indisponível aparece.
    await pagina.evaluate(() => (window as any).soltarSonda());
    await pagina.waitForTimeout(100);
    assert.match(await texto(), /IA indisponível agora/, 'sonda que falhou vira "indisponível" com a explicação');
  } finally {
    await navegador.close();
  }
});

test('Ficha: resposta atrasada de A depois de trocar para B não sugere nem alerta sobre B', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const { navegador, pagina } = await montar(pw);
  try {
    await pagina.addInitScript(() => {
      const w = window as any;
      w.sugerirFalha = true;
      w.seguraFicha = new Promise((resolver) => (w.soltarFicha = resolver));
    });
    await pagina.goto(`${ORIGEM}/portal_corretor/clientes?item=7&sugerir=1`);
    await pagina.waitForTimeout(50);
    // O corretor troca para o Bruno antes de a ficha da Ana voltar.
    await pagina.evaluate(() => (document.querySelector('pc-vizinhos') as any).aoEscolher(8));
    await pagina.waitForTimeout(50);
    await pagina.evaluate(() => (window as any).soltarFicha());
    await pagina.waitForTimeout(100);
    const r = await pagina.evaluate(() => {
      const w = window as any;
      return {
        sugestoes: w.chamadas.filter((c: string) => c.startsWith('/contatos/7/mensagem-sugerida')).length,
        alertas: w.alertas.slice(),
        titulo: w.cabecalho().titulo,
      };
    });
    assert.equal(r.titulo, 'Bruno Lima');
    assert.equal(r.sugestoes, 0, 'a ficha que deixou de ser a aberta não chama a IA');
    assert.deepEqual(r.alertas, [], 'nem alerta sobre a ficha de outro cliente');
  } finally {
    await navegador.close();
  }
});

/** Lê a página do cliente aberto. */
const lerFicha = (pagina: any) =>
  pagina.evaluate(() => {
    const w = window as any;
    // A ficha à esquerda e o contexto à direita, sem a lista ao lado.
    const foco = document.querySelector('urbi-hospedeiro pc-ficha-contato-foco') as any;
    const lado = document.querySelector('urbi-hospedeiro pc-ficha-contato-contexto') as any;
    const abas = foco && w.achar(foco, 'urbi-abas');
    return {
      url: location.search,
      navegou: w.navegou.slice(),
      id: foco?.contatoId,
      foco: w.profundo(foco),
      abas: abas?.abas?.map((x: any) => x.label),
      ativa: abas?.getAttribute('ativa'),
      lado: w.profundo(lado),
      passo: w.profundo(document.querySelector('urbi-hospedeiro pc-ficha-contato-passo')),
      lista: !!document.querySelector('pc-tela-clientes, pc-clientes-quadro'),
      tres: !!document.querySelector('urbi-hospedeiro[slot="centro"]'),
      cabecalho: w.cabecalho(),
      emFoco: w.emFoco(),
    };
  });

const comPagina = (nome: string, corpo: (pagina: any, esperar: () => Promise<void>) => Promise<void>) =>
  test(nome, async (t) => {
    const pw = playwright();
    if (!pw) return t.skip('Playwright não instalado neste ambiente');
    const { navegador, pagina } = await montar(pw);
    try {
      await corpo(pagina, () => pagina.waitForTimeout(60));
    } finally {
      await navegador.close();
    }
  });

comPagina('Clientes › Lista: abas, uma fileira de filtros, tabela de cinco colunas na largura toda e as ações no menu da tela', async (pagina, esperar) => {
  await pagina.goto(`${ORIGEM}/portal_corretor/clientes`);
  await esperar();
  const r = await pagina.evaluate(() => {
    const w = window as any;
    const tabela = w.achar(document, 'urbi-tabela');
    const abas = document.querySelector('urbi-abas') as any;
    const tela = document.querySelector('pc-tela-clientes')!.shadowRoot!;
    return {
      abas: abas.abas.map((x: any) => x.label),
      ativa: abas.getAttribute('ativa'),
      colunas: tabela.colunas.map((c: any) => c.label),
      alinhamento: tabela.colunas.at(-1).alinhamento,
      ana: w.celulas(tabela, tabela.linhas[0]),
      bruno: w.celulas(tabela, tabela.linhas[1]),
      fileiras: tela.querySelectorAll('urbi-chips-atalho').length,
      atalhos: (tela.querySelector('urbi-chips-atalho') as any).opcoes.map((o: any) => o.rotulo),
      selects: tela.querySelectorAll('urbi-select').length,
      moldura: !!document.querySelector('pc-moldura, urbi-2x1'),
      estilos: document.querySelectorAll('#raiz style, #raiz [style]').length + tela.querySelectorAll('style, [style]').length,
      acoes: w.cabecalho().acoes.map((x: any) => [x.rotulo, x.noMenu]),
    };
  });
  assert.deepEqual([r.abas, r.ativa], [['Lista', 'Funil', 'Negociações'], 'lista']);
  assert.deepEqual(r.colunas, ['Cliente', 'Etapa', 'O que procura', 'Próximo passo', 'Último contato']);
  assert.equal(r.alinhamento, 'direita');
  assert.match(r.ana[0], /Ana Ribeiro Minha página/i);
  assert.match(r.ana[1], /Proposta Quente/);
  assert.match(r.ana[2], /Casa · 4\+ quartos/);
  assert.match(r.ana[3], /Responder a contraproposta atrasado/);
  assert.match(r.bruno[3], /Ligar/);
  assert.equal(r.fileiras, 1, 'uma fileira de filtros');
  assert.deepEqual(r.atalhos, ['Todos', 'Novos', 'Sem contato', 'Quentes', 'Retorno vencido']);
  assert.equal(r.selects, 0, 'papel, etapa, temperatura e origem ficam no botão Filtros');
  assert.equal(r.moldura, false, 'sem colunas: a tabela usa a largura toda');
  assert.equal(r.estilos, 0, 'nenhum <style> nem style= na tela');
  assert.deepEqual(r.acoes, [['Importar clientes', true], ['Exportar a lista', true], ['Colar uma conversa', true]]);
  // No celular a tabela vira uma lista de duas linhas por cliente, sem recarregar.
  await pagina.setViewportSize({ width: 390, height: 844 });
  await esperar();
  const m = await pagina.evaluate(() => {
    const w = window as any;
    const lista = w.achar(document, 'urbi-lista');
    return { tabela: !!w.achar(document, 'urbi-tabela'), ana: w.itemDesenhado(lista.render_item, lista.itens[0]) };
  });
  assert.equal(m.tabela, false);
  assert.match(m.ana, /Ana Ribeiro Proposta · Responder a contraproposta atrasado Quente/);
});

comPagina('Clientes › Lista: o filtro vai à consulta; Quentes e a temperatura não se somam; sem clientes, o vazio que ensina', async (pagina, esperar) => {
  await pagina.goto(`${ORIGEM}/portal_corretor/clientes?temperatura=frio&papel=comprador`);
  await esperar();
  const estado = () =>
    pagina.evaluate(() => {
      const w = window as any;
      return { url: location.search, ultima: w.chamadas.filter((c: string) => c.startsWith('/contatos?')).at(-1), texto: w.profundo(document.querySelector('pc-tela-clientes')) };
    });
  await pagina.evaluate(() => {
    const w = window as any;
    w.disparar(w.achar(document, 'urbi-chips-atalho'), 'urbi:chip-atalho:click', { id: 'quentes' });
  });
  await esperar();
  const e = await estado();
  assert.match(e.url, /pronto=quentes/);
  assert.doesNotMatch(e.url, /temperatura/, 'Quentes tira a temperatura escolhida antes');
  assert.match(e.ultima, /papel=comprador/);
  assert.match(e.ultima, /temperatura=quente/);
  assert.match(e.texto, /Clientes quentes\. 1 cliente neste filtro\./);
  await pagina.addInitScript(() => ((window as any).semClientes = true));
  await pagina.goto(`${ORIGEM}/portal_corretor/clientes`);
  await esperar();
  const v = await estado();
  assert.match(v.texto, /Marina Souza · Novo · veio pela Página/);
  assert.match(v.texto, /Novo cliente/);
  assert.match(v.texto, /Importar clientes/);
});

comPagina('Clientes › a ficha é uma página: abre sem navegar, volta com a busca e os filtros, anda por J/K e isola outra conta', async (pagina, esperar) => {
  await pagina.goto(`${ORIGEM}/portal_corretor/clientes?papel=comprador`);
  await esperar();
  await pagina.evaluate(() => {
    const w = window as any;
    const t = w.achar(document, 'urbi-tabela');
    w.disparar(t, 'urbi:tabela-click', { linha: t.linhas[0], indice: 0 });
  });
  await esperar();
  let f = await lerFicha(pagina);
  assert.equal(f.url, '?papel=comprador&item=7');
  assert.deepEqual(f.navegou, []);
  assert.equal(f.id, 7);
  assert.equal(f.lista, false, 'a lista não fica ao lado');
  assert.equal(f.tres, false, 'nem três colunas');
  assert.equal(f.ativa, 'geral', 'a ficha abre na Visão geral (D-164)');
  assert.deepEqual(f.abas, ['Visão geral', 'Atividade', 'Imóveis', 'Negócio', 'Conversa', 'Dados']);
  for (const p of [/Resumir com IA/, /Moradia/, /Sudoeste/, /Últimas atividades/]) assert.match(f.foco, p);
  for (const p of [/Tarefas/, /Contato/, /99999-0001/]) assert.match(f.lado, p);
  assert.match(f.passo, /Próximo passo .*Ligar para combinar visita/);
  assert.deepEqual([f.cabecalho.titulo, f.cabecalho.voltar], ['Ana Ribeiro', { texto: 'Clientes', sub: '/clientes?papel=comprador' }]);
  // J/K na página: o próximo da lista, sem empilhar histórico; no fim dela, fica onde está.
  const historico = await pagina.evaluate(() => history.length);
  await pagina.evaluate(() => (document.querySelector('pc-vizinhos') as any).aoEscolher(8));
  await esperar();
  f = await lerFicha(pagina);
  assert.equal(f.id, 8);
  assert.equal(f.cabecalho.titulo, 'Bruno Lima');
  assert.doesNotMatch(f.foco + f.lado + f.passo, /Ana|99999-0001|combinar visita/, 'nada da ficha anterior');
  assert.equal(await pagina.evaluate(() => history.length), historico);
  // O voltar do navegador devolve a lista com o filtro.
  await pagina.goBack();
  await esperar();
  f = await lerFicha(pagina);
  assert.deepEqual([f.url, f.lista], ['?papel=comprador', true]);

  // Aba Negócio: vai para `?secao=`, e recarregar volta ao mesmo cliente e à mesma aba.
  await pagina.goto(`${ORIGEM}/portal_corretor/clientes?item=7`);
  await esperar();
  await pagina.evaluate(() => {
    const w = window as any;
    w.disparar(w.achar(document.querySelector('pc-ficha-contato-foco'), 'urbi-abas'), 'urbi:aba-selecionar', { id: 'negocio' });
  });
  await esperar();
  f = await lerFicha(pagina);
  assert.equal(f.url, '?item=7&secao=negocio');
  for (const p of [/Novo negócio/, /Visitas/, /Marcar visita/]) assert.match(f.foco, p);
  await pagina.reload();
  await esperar();
  f = await lerFicha(pagina);
  assert.deepEqual([f.id, f.ativa], [7, 'negocio']);

  // Id de outro corretor pela URL: a rota dá 404 e a tela mostra "Não encontrado", sem dado nenhum.
  await pagina.goto(`${ORIGEM}/portal_corretor/clientes?item=99`);
  await esperar();
  const r = await pagina.evaluate(() => {
    const w = window as any;
    const foco = document.querySelector('pc-ficha-contato-foco');
    return { vazio: w.achar(foco, 'urbi-estado-vazio')?.getAttribute('mensagem'), texto: w.profundo(document.getElementById('raiz')), titulo: w.cabecalho().titulo };
  });
  assert.deepEqual([r.vazio, r.titulo], ['Não encontrado', 'Cliente']);
  assert.doesNotMatch(r.texto, /Ana|Bruno/);
});

comPagina('Clientes › a ficha como página relê quando nasce uma atividade deste cliente, e só dele', async (pagina, esperar) => {
  await pagina.goto(`${ORIGEM}/portal_corretor/clientes?item=7`);
  await esperar();
  const leituras = () => pagina.evaluate(() => (window as any).chamadas.filter((c: string) => c === '/contatos/7').length);
  const criar = async (contato_id: number) => {
    await pagina.evaluate((id: number) => window.dispatchEvent(new CustomEvent('pc:tarefa-criada', { detail: { contato_id: id } })), contato_id);
    await esperar();
  };
  const antes = await leituras();
  await criar(8);
  assert.equal(await leituras(), antes, 'de outro cliente, nada é lido');
  await criar(7);
  assert.equal(await leituras(), antes + 1, 'as duas colunas compartilham uma releitura');
});

comPagina('Clientes › Funil: o quadro na largura toda, uma fileira, comissão somada por etapa e o cartão com o prazo, que abre a ficha', async (pagina, esperar) => {
  // O nome antigo da visão (`?visao=quadro`) abre o Funil.
  await pagina.goto(`${ORIGEM}/portal_corretor/clientes?visao=quadro`);
  await esperar();
  const r = await pagina.evaluate(() => {
    const w = window as any;
    const quadro = document.querySelector('urbi-abas > pc-clientes-quadro[slot="funil"][expandir] > urbi-hospedeiro[expandir]')!;
    const kanban = quadro.querySelector('urbi-kanban') as any;
    return {
      fileiras: [...quadro.querySelectorAll('urbi-chips-atalho')].map((c: any) => c.opcoes.map((o: any) => o.rotulo)),
      etapa: kanban.listas[0].contagem,
      ana: w.itemDesenhado(kanban.render_item, kanban.itens[0]),
      bruno: w.itemDesenhado(kanban.render_item, kanban.itens[1]),
      detalhe: w.itemDesenhado(kanban.render_detalhe, kanban.itens[0]),
      hrefs: kanban.itens.map((n: any) => kanban.href_item(n)),
      sobras: document.querySelectorAll('pc-moldura, pc-ficha-contato-funil, urbi-kpi').length,
      estilos: document.querySelectorAll('#raiz [style], #raiz style').length,
    };
  });
  assert.deepEqual(r.fileiras, [['Compra (2)', 'Venda e captação (0)']]);
  assert.match(r.etapa, /^2 · comissão R\$ 50\.000$/, 'a comissão prevista segue somada na etapa');
  assert.match(r.ana, /Ana Ribeiro Casa no Lago Sul R\$ 800\.000 Quente atrasado Abordagem atrasada/, 'o nome do imóvel no lugar do título do negócio');
  assert.match(r.bruno, /Bruno Lima Compra/, 'sem imóvel, o título do negócio');
  assert.doesNotMatch(r.ana, /comissão/i, 'no cartão, o prazo entra no lugar da comissão');
  assert.match(r.detalhe, /comissão prevista/i, 'no celular, ela aparece ao abrir o cartão');
  // O href do cartão mantém o Funil; o atrasado leva `sugerir=1` (a mensagem sugerida abre pronta na ficha).
  assert.deepEqual(r.hrefs, ['/portal_corretor/clientes?visao=funil&item=7&sugerir=1', '/portal_corretor/clientes?visao=funil&item=8']);
  assert.deepEqual([r.sobras, r.estilos], [0, 0], 'sem três colunas, sem a coluna da ficha e sem os números de passagem');

  // Trocar de funil recarrega o quadro dele e mantém a fileira na tela.
  await pagina.evaluate(() => {
    const w = window as any;
    w.disparar(document.querySelector('pc-clientes-quadro urbi-chips-atalho'), 'urbi:chip-atalho:click', { id: 'venda_captacao' });
  });
  await esperar();
  assert.match(await pagina.evaluate(() => (window as any).chamadas.filter((c: string) => c.startsWith('/funil/quadro')).at(-1)), /pipeline=venda_captacao/);

  // O cartão aberto: a ficha como página, o cliente vira o assunto do Assistente e o Voltar devolve o mesmo funil.
  await pagina.goto(`${ORIGEM}/portal_corretor/clientes?visao=funil&pipeline=venda_captacao&item=8`);
  await esperar();
  const f = await lerFicha(pagina);
  assert.equal(f.cabecalho.titulo, 'Bruno Lima');
  assert.equal(f.lista, false);
  assert.equal(f.emFoco, 8);
  assert.deepEqual(f.cabecalho.voltar, { texto: 'Funil', sub: '/clientes?visao=funil&pipeline=venda_captacao' });
});

comPagina('Negociações: tabela de cinco colunas com a vez e o prazo; Aguardando você inclui a que o corretor conduz; o negociador humano vê só as dele', async (pagina, esperar) => {
  await pagina.goto(`${ORIGEM}/portal_corretor/clientes?visao=negociacoes`);
  await esperar();
  const ler = () =>
    pagina.evaluate(() => {
      const w = window as any;
      const lista = document.querySelector('pc-negociacoes-lista')!;
      const t = w.achar(lista, 'urbi-tabela');
      return {
        fileiras: [...lista.shadowRoot!.querySelectorAll('urbi-chips-atalho')].map((c: any) => c.opcoes.map((o: any) => o.rotulo)),
        colunas: t?.colunas.map((c: any) => c.label),
        linhas: t?.linhas.map((n: any) => [n.id, ...w.celulas(t, n).slice(1, 4)]),
        abas: !!document.querySelector('urbi-abas'),
        texto: w.profundo(lista),
        ultima: w.chamadas.filter((c: string) => c.startsWith('/negociacoes?')).at(-1),
      };
    });
  let r = await ler();
  assert.deepEqual(r.fileiras, [['Em andamento', 'Aguardando você', 'Encerradas']]);
  assert.deepEqual(r.colunas, ['Negociação', 'Última oferta', 'A vez é de', 'Prazo', 'Quem negocia']);
  assert.deepEqual(r.linhas, [
    [1, 'R$ 1.320.000 rodada 2', 'Você', 'venceu'],
    [2, 'Sem oferta', 'Negociador', '—'],
    [3, 'R$ 1.320.000 rodada 2', 'Você', 'venceu'],
    [4, 'R$ 1.320.000 rodada 2', 'Cliente', 'venceu'],
  ]);
  await pagina.evaluate(() => {
    const w = window as any;
    w.disparar(w.achar(document.querySelector('pc-negociacoes-lista'), 'urbi-chips-atalho'), 'urbi:chip-atalho:click', { id: 'voce' });
  });
  await esperar();
  r = await ler();
  assert.deepEqual(r.linhas.map((l: any) => l[0]), [1, 3], 'o filtro e a coluna dizem a mesma coisa');
  // "Com quem está", do botão Filtros, usa o mesmo `?neg=`.
  await pagina.goto(`${ORIGEM}/portal_corretor/clientes?visao=negociacoes&neg=negociador`);
  await esperar();
  assert.deepEqual((await ler()).linhas.map((l: any) => l[0]), [2]);

  // O negociador humano (D-125): a mesma tabela, em `/negociacoes`, sem as abas do corretor.
  await pagina.addInitScript(() => ((window as any).ROLES = ['negociador']));
  await pagina.goto(`${ORIGEM}/portal_corretor/negociacoes`);
  await esperar();
  r = await ler();
  assert.deepEqual(r.colunas, ['Negociação', 'Última oferta', 'A vez é de', 'Prazo', 'Quem negocia']);
  assert.deepEqual(r.linhas.map((l: any) => l[0]), [4], 'só a atribuída a ele');
  assert.equal(r.abas, false);
  await pagina.goto(`${ORIGEM}/portal_corretor/negociacoes?neg=encerradas`);
  await esperar();
  assert.match((await pagina.evaluate(() => (window as any).achar(document.querySelector('pc-negociacoes-lista'), 'urbi-estado-vazio')?.getAttribute('mensagem'))) ?? '', /Nenhuma negociação com este filtro/);
});

comPagina('Fazer agora (`?sugerir=1`): cada chegada sugere uma vez; redesenhar, trocar de aba ou andar por J/K não pede a IA de novo', async (pagina, esperar) => {
  const sugestoes = (id = 7) => pagina.evaluate((c: number) => (window as any).chamadas.filter((r: string) => r.startsWith(`/contatos/${c}/mensagem-sugerida`)).length, id);
  const aba = () => pagina.evaluate(() => (window as any).achar(document.querySelector('pc-ficha-contato-foco'), 'urbi-abas')?.getAttribute('ativa'));
  const busca = () => pagina.evaluate(() => location.search);
  const chegar = async (b: string) => {
    await pagina.evaluate((x: string) => {
      const w = window as any;
      w.render(null, document.getElementById('raiz')); // sai de Clientes: a página desconecta
      history.replaceState(null, '', location.pathname + x);
      w.desenhar();
    }, b);
    await esperar();
  };
  await pagina.goto(`${ORIGEM}/portal_corretor/clientes?item=7&sugerir=1`);
  await esperar();
  assert.equal(await sugestoes(), 1, '(a) primeira abertura com sugerir sugere uma vez');
  assert.equal(await busca(), '?item=7', 'o ?sugerir=1 sai do endereço');
  assert.equal(await aba(), 'geral', '(a) sem secao, a aba padrão; a sugestão abre no Próximo passo, na lateral');
  const foco = await pagina.evaluate(() => (window as any).profundo(document.querySelector('pc-ficha-contato-passo')));
  assert.match(foco, /Próximo passo/);
  assert.match(foco, /Oi, Ana!/, '(a) a mensagem sugerida aparece sem clicar em nada');
  assert.match(foco, /Fazer agora/, '(a) com o botão que abre o WhatsApp');
  await pagina.evaluate(() => {
    const w = window as any;
    w.disparar(w.achar(document.querySelector('pc-ficha-contato-foco'), 'urbi-abas'), 'urbi:aba-selecionar', { id: 'imoveis' });
  });
  await esperar();
  await pagina.evaluate(() => (window as any).desenhar());
  await esperar();
  assert.equal(await sugestoes(), 1, '(b) mesma visita: trocar de aba e redesenhar não sugere de novo');
  assert.equal(await aba(), 'imoveis', '(b) o estado da visita se mantém');
  await chegar('?item=7&sugerir=1&secao=linha');
  assert.equal(await sugestoes(), 2, '(c) voltar ao mesmo contato com sugerir sugere de novo');
  assert.equal(await aba(), 'atividade', '(c) a aba vem do endereço, também pelo nome antigo');
  await chegar('?item=7');
  assert.equal(await sugestoes(), 2, '(d) voltar sem sugerir não sugere');
  assert.equal(await aba(), 'geral', '(d) aba padrão: a Visão geral (D-164)');
  // Pelo cartão atrasado do Funil: sugere uma vez, o parâmetro sai e o Funil fica no endereço.
  await chegar('?visao=funil&item=7&sugerir=1');
  assert.equal(await sugestoes(), 3);
  assert.equal(await busca(), '?visao=funil&item=7');
  // Um sugerir que sobrou não vale para o cliente aberto depois, nem pela troca de aba nem por J/K.
  await pagina.evaluate(() => history.replaceState(null, '', location.pathname + '?visao=funil&sugerir=1'));
  await pagina.evaluate(() => (window as any).desenhar());
  await pagina.evaluate(() => (window as any).disparar(document.querySelector('urbi-abas'), 'urbi:aba-selecionar', { id: 'lista' }));
  await esperar();
  assert.equal(await busca(), '');
  await chegar('?item=7');
  await pagina.evaluate(() => {
    history.replaceState(null, '', location.pathname + '?item=7&sugerir=1');
    (document.querySelector('pc-vizinhos') as any).aoEscolher(8);
  });
  await esperar();
  assert.equal(await busca(), '?item=8');
  assert.equal(await sugestoes(8), 0, 'o cliente escolhido depois não pede a IA');
});

/** Espia o que é trazido à vista e desenha, já na página, as células das linhas (o primitivo sem registro não desenha). */
const linhasNaPagina = (pagina: any, lista: string) =>
  pagina.evaluate(async (seletor: string) => {
    const w = window as any;
    w.aVista = [];
    Element.prototype.scrollIntoView = function () { w.aVista.push(w.profundo(this)); };
    const t = w.achar(document.querySelector(seletor), 'urbi-tabela');
    for (const linha of t.linhas) {
      const d = document.body.appendChild(document.createElement('div'));
      w.render(t.colunas[0].render(linha), d);
    }
    await new Promise((r) => setTimeout(r, 80));
    return { linhas: t.linhas.map((l: any) => l.id), aVista: w.aVista.slice() };
  }, lista);

const clicarLinha = (pagina: any, id: number) =>
  pagina.evaluate((alvo: number) => {
    const w = window as any;
    const t = w.achar(document, 'urbi-tabela');
    w.disparar(t, 'urbi:tabela-click', { linha: t.linhas.find((l: any) => l.id === alvo) });
  }, id);

const mostrarMais = (pagina: any) => pagina.evaluate(() => (window as any).achar(document.querySelector('pc-tela-clientes'), 'urbi-botao[bloco]').click());

comPagina('Clientes › Lista: voltar da ficha relê as páginas abertas e traz à vista o último visto; filtro novo mostra o carregando', async (pagina, esperar) => {
  await pagina.addInitScript(() => ((window as any).muitos = [1, 2, 3, 4, 5]));
  await pagina.goto(`${ORIGEM}/portal_corretor/clientes`);
  await esperar();
  assert.deepEqual((await linhasNaPagina(pagina, 'pc-tela-clientes')).aVista, [], 'sem abrir ninguém, nada rola');
  await mostrarMais(pagina);
  await esperar();
  await clicarLinha(pagina, 3);
  await esperar();
  // Anda por J até o 4: é dele que se volta.
  await pagina.keyboard.press('j');
  await esperar();
  await pagina.goBack();
  await esperar();
  let r = await linhasNaPagina(pagina, 'pc-tela-clientes');
  assert.deepEqual(r.linhas, [1, 2, 3, 4]);
  assert.equal(r.aVista.length, 1);
  assert.match(r.aVista[0], /Cliente 4/);
  assert.match(await pagina.evaluate(() => (window as any).profundo(document.querySelector('pc-tela-clientes'))), /Mostrar mais \( ?1 ?\)/);
  assert.deepEqual((await linhasNaPagina(pagina, 'pc-tela-clientes')).aVista, [], 'uma vez por volta');

  // Trocar de filtro com a segunda página na tela: o carregando, não as linhas do filtro anterior.
  const logo = await pagina.evaluate(async () => {
    const w = window as any;
    w.disparar(w.achar(document, 'urbi-chips-atalho'), 'urbi:chip-atalho:click', { id: 'novos' });
    const tela = document.querySelector('pc-tela-clientes') as any;
    await tela.updateComplete;
    return { texto: w.profundo(tela) + tela.shadowRoot.innerHTML, tabela: !!w.achar(tela, 'urbi-tabela') };
  });
  assert.match(logo.texto, /Carregando clientes/);
  assert.equal(logo.tabela, false);
  await esperar();
  // Já no "Mostrar mais", as linhas ficam.
  const durante = await pagina.evaluate(async () => {
    const w = window as any;
    const tela = document.querySelector('pc-tela-clientes') as any;
    w.achar(tela, 'urbi-botao[bloco]').click();
    await tela.updateComplete;
    return !!w.achar(tela, 'urbi-tabela');
  });
  assert.equal(durante, true);
});

comPagina('Clientes › J e K na página do item: anda pela lista e, nas pontas, fica', async (pagina, esperar) => {
  await pagina.goto(`${ORIGEM}/portal_corretor/clientes`);
  await esperar();
  await clicarLinha(pagina, 7);
  await esperar();
  const tecla = async (t: string) => {
    await pagina.keyboard.press(t);
    await esperar();
    return pagina.evaluate(() => location.search);
  };
  assert.equal(await tecla('k'), '?item=7', 'na primeira, K não faz nada');
  assert.equal(await tecla('j'), '?item=8');
  assert.equal(await tecla('j'), '?item=8', 'na última, J não faz nada');
  assert.equal(await tecla('k'), '?item=7');
});

comPagina('Clientes › Exportar a lista baixa a planilha; falhando, avisa', async (pagina, esperar) => {
  await pagina.goto(`${ORIGEM}/portal_corretor/clientes`);
  await esperar();
  const exportar = () => pagina.evaluate(() => (window as any).cabecalho().acoes.find((a: any) => a.rotulo === 'Exportar a lista').aoEscolher());
  const baixou = pagina.waitForEvent('download');
  await exportar();
  assert.equal((await baixou).suggestedFilename(), 'contatos.csv');
  assert.deepEqual(await pagina.evaluate(() => (window as any).baixados), ['/contatos/exportar']);
  await pagina.evaluate(() => ((window as any).exportarFalha = true));
  await exportar();
  await esperar();
  assert.deepEqual(await pagina.evaluate(() => (window as any).alertas), ['Não foi possível exportar']);
});

comPagina('Negociações: Aguardando você lê todas as páginas, sem repetir; voltar da negociação a traz à vista', async (pagina, esperar) => {
  await pagina.addInitScript(() => ((window as any).duasPaginas = true));
  await pagina.goto(`${ORIGEM}/portal_corretor/clientes?visao=negociacoes&neg=voce`);
  await esperar();
  assert.deepEqual((await linhasNaPagina(pagina, 'pc-negociacoes-lista')).linhas, [2]);
  await clicarLinha(pagina, 2);
  await esperar();
  await pagina.goBack();
  await esperar();
  assert.equal((await linhasNaPagina(pagina, 'pc-negociacoes-lista')).aVista.length, 1);
  // Sem a vez, uma chamada só.
  await pagina.goto(`${ORIGEM}/portal_corretor/clientes?visao=negociacoes`);
  await esperar();
  assert.equal(await pagina.evaluate(() => (window as any).chamadas.filter((c: string) => c.startsWith('/negociacoes?')).length), 1);
});

comPagina('Abrir um item avisa a rota como qualquer navegação, com uma entrada nova no histórico; o voltar devolve a lista', async (pagina, esperar) => {
  const medir = () =>
    pagina.evaluate(() => {
      const w = window as any;
      return { entradas: history.length, avisos: w.avisos, url: location.pathname.replace('/portal_corretor', '') + location.search };
    });
  for (const [rota, item] of [['/clientes', 7], ['/clientes?visao=negociacoes', 1], ['/negociacoes', 1]] as const) {
    await pagina.goto(`${ORIGEM}/portal_corretor${rota}`);
    await esperar();
    await pagina.evaluate(() => {
      const w = window as any;
      w.avisos = 0;
      window.addEventListener('popstate', () => w.avisos++);
    });
    const antes = await medir();
    await clicarLinha(pagina, item);
    await esperar();
    const depois = await medir();
    assert.deepEqual(depois, { entradas: antes.entradas + 1, avisos: 1, url: `${rota}${rota.includes('?') ? '&' : '?'}item=${item}` });
    await pagina.goBack();
    await esperar();
    assert.equal((await medir()).url, rota);
  }
});

comPagina('Visão desconhecida mostra a Lista, e abrir um cliente dela abre a ficha', async (pagina, esperar) => {
  await pagina.goto(`${ORIGEM}/portal_corretor/clientes?visao=xyz`);
  await esperar();
  await clicarLinha(pagina, 7);
  await esperar();
  const f = await lerFicha(pagina);
  assert.equal(f.url, '?item=7');
  assert.equal(f.cabecalho.titulo, 'Ana Ribeiro');
});

comPagina('Lista que saiu da página: a resposta tardia não grava a ordem do J/K nem pede outra página; de volta, o mesmo elemento lê de novo', async (pagina, esperar) => {
  await pagina.addInitScript(() => {
    const w = window as any;
    w.duasPaginas = true;
    w.seguraLista = new Promise((resolver) => (w.soltarLista = resolver));
  });
  for (const [rota, seletor] of [['/clientes', 'pc-tela-clientes'], ['/clientes?visao=negociacoes&neg=voce', 'pc-negociacoes-lista']]) {
    await pagina.goto(`${ORIGEM}/portal_corretor${rota}`);
    await esperar();
    await pagina.evaluate((s: string) => {
      const w = window as any;
      w.tela = document.querySelector(s);
      w.pai = w.tela.parentNode;
      w.tela.remove();
      w.soltarLista();
    }, seletor);
    await esperar();
    const paginas = await pagina.evaluate(() => (window as any).chamadas.filter((c: string) => c.startsWith('/negociacoes?') && c.includes('pagina=2')).length);
    assert.equal(paginas, 0, 'não segue pedindo páginas');
    // O item aberto por fora não tem vizinhos: a lista que saiu não guardou ordem nenhuma.
    const item = seletor === 'pc-tela-clientes' ? '?item=7' : '?visao=negociacoes&item=2';
    await pagina.evaluate((q: string) => {
      history.replaceState(null, '', location.pathname + q);
      (window as any).desenhar();
    }, item);
    await esperar();
    await pagina.keyboard.press(seletor === 'pc-tela-clientes' ? 'j' : 'k');
    await esperar();
    assert.equal(await pagina.evaluate(() => location.search), item);
    // O mesmo elemento de volta à página.
    const lidas = await pagina.evaluate(() => {
      const w = window as any;
      const n = w.chamadas.length;
      document.body.appendChild(w.tela);
      return n;
    });
    await esperar();
    assert.ok(await pagina.evaluate((n: number) => (window as any).chamadas.slice(n).some((c: string) => /^\/(contatos|negociacoes)\?/.test(c)), lidas), 'lê de novo');
    assert.ok(await pagina.evaluate(() => !!(window as any).achar((window as any).tela, 'urbi-tabela')), 'e mostra a tabela');
  }
});

comPagina('Clientes › o cliente criado abre a ficha em /clientes, mesmo que a pessoa já esteja em outra tela', async (pagina, esperar) => {
  await pagina.goto(`${ORIGEM}/portal_corretor/clientes`);
  await esperar();
  await pagina.evaluate(() => {
    const w = window as any;
    const api = w.urbiVerso.api;
    w.urbiVerso.formulario = async () => ({ texto: 'Oi', ciente: true });
    w.urbiVerso.api = async (rota: string, ...resto: unknown[]) =>
      rota === '/entradas/conversa-colada' ? { id: 1 } : rota === '/entradas/1' ? { estado: 'executada', contato_id: 7 } : api(rota, ...resto);
    w.cabecalho().acoes[2].aoEscolher();
    // Durante a espera pelo Mensageiro, a pessoa vai a outra tela.
    history.pushState(null, '', '/portal_corretor/imoveis?visao=mapa&busca=casa');
  });
  await pagina.waitForFunction(() => location.search.includes('item=7'), null, { timeout: 10000 });
  assert.equal(await pagina.evaluate(() => location.pathname + location.search), '/portal_corretor/clientes?item=7');
  await pagina.goBack();
  await esperar();
  assert.equal(await pagina.evaluate(() => location.pathname + location.search), '/portal_corretor/imoveis?visao=mapa&busca=casa');
});
