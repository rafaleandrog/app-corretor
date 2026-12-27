import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { build } from 'esbuild';
import { rotas } from '../backend/rotas';
import { BancoFalso, comServidor, type Ator } from './apoio';

// Aba Conversa da ficha do cliente (#286, M2/P04): rota `GET /conversas?contato_id=` e a aba no DOM.

const UNICOS = {
  contatos: ['telefone'],
  imoveis: ['codigo'],
  origens: ['canal+campanha'],
  etapas_funil: ['pipeline+nome'],
  conversas: [{ colunas: ['contato_id'], onde: [{ coluna: 'removido_em', operador: 'nulo' as const }] }],
};
const evento = { publicar: async () => 1 };
const A: Ator = { usuario: 1, conta: 100, papeis: ['corretor'], extras: { eventos: evento } };
const B: Ator = { usuario: 2, conta: 200, papeis: ['corretor'], extras: { eventos: evento } };

test('GET /conversas?contato_id=: a conversa do contato ou null; outra conta 404; id inválido 422; sem filtro a lista', async () => {
  const banco = new BancoFalso(UNICOS);
  let idDaAna = 0;
  await comServidor(rotas, A, banco, {}, async (chamar) => {
    const ana = (await chamar('POST', '/contatos', { nome: 'Ana Ribeiro', telefone: '+5561999990001' })).corpo;
    const bia = (await chamar('POST', '/contatos', { nome: 'Bia Souza', telefone: '+5561999990002' })).corpo;
    idDaAna = ana.id;
    // Sem conversa ainda: `null`, e ler não cria nada.
    const vazio = await chamar('GET', `/conversas?contato_id=${bia.id}`);
    assert.equal(vazio.status, 200);
    assert.equal(vazio.corpo.conversa, null);
    assert.equal((await chamar('GET', '/conversas')).corpo.dados.length, 0, 'abrir a aba não grava');
    const criada = (await chamar('POST', '/conversas', { contato_id: ana.id })).corpo.conversa;
    const r = await chamar('GET', `/conversas?contato_id=${ana.id}`);
    assert.equal(r.status, 200);
    assert.equal(r.corpo.conversa.id, criada.id);
    assert.equal(r.corpo.conversa.contato_id, ana.id);
    // Um montador só: a conversa do contato é o mesmo resumo que o item dela na lista.
    const item = (await chamar('GET', '/conversas')).corpo.dados.find((c: { id: number }) => c.id === criada.id);
    assert.deepEqual(r.corpo.conversa, item);
    // Sigilo: o resumo não carrega nada do mandato do Negociador.
    assert.doesNotMatch(JSON.stringify(r.corpo), /recuo|alvo|batna|piso/i);
    assert.equal((await chamar('GET', '/conversas?contato_id=abc')).status, 422);
    assert.equal((await chamar('GET', '/conversas?contato_id=0')).status, 422);
    assert.equal((await chamar('GET', '/conversas?contato_id=99999')).status, 404);
    const lista = (await chamar('GET', '/conversas')).corpo;
    assert.equal(lista.dados.length, 1, 'sem o filtro, a lista segue igual');
    assert.ok(lista.contadores);
  });
  await comServidor(rotas, B, banco, {}, async (chamar) => {
    assert.equal((await chamar('GET', `/conversas?contato_id=${idDaAna}`)).status, 404, 'contato de outra conta: não encontrado');
  });
});

// ---------- A aba no DOM ----------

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
import { cabecalhoClientes, renderClientes } from './frontend/telas/clientes';
window.cabecalho = () => cabecalhoClientes(() => {});
import { renderConversas, abrirConversaDoContato } from './frontend/telas/conversas';
import { carregarRecursos } from './frontend/recursos';
window.carregarRecursos = carregarRecursos;
window.abrirConversaDoContato = abrirConversaDoContato;
window.desenhar = render;
const CONTATOS = [
  { id: 7, nome: 'Ana Ribeiro', telefone: '+5561999990001', email: null, papeis: 'comprador', temperatura: 'quente', origem_canal: 'pagina' },
  { id: 8, nome: 'Bruno Lima', telefone: null, email: null, papeis: 'comprador', temperatura: null, origem_canal: null },
];
const conversa = { id: 50, contato_id: 7, canal: 'portal', estado: 'aguardando_corretor', atendido_por: 'humano', nao_lidas: 2, ultima_mensagem: 'Oi, tenho interesse', arquivada: false };
const detalhe = () => ({
  conversa: { ...conversa, arquivada_em: null },
  contato: CONTATOS[0],
  mensagens: [{ id: 1, conversa_id: 50, direcao: 'entrada', autor_tipo: 'contato', canal: 'portal', tipo: 'texto', conteudo: 'Oi, tenho interesse no apartamento', dados: null, em: '2026-12-01T12:00:00Z', status: 'enviada' }],
  tem_mais: false, negociacao: null, whatsapp: { conectado: false },
});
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
window.chamadas = [];
window.navegou = [];
window.criada = false;
window.falharLida = false;
window.urbiVerso = {
  subRota: () => location.pathname.replace(/^\\/portal_corretor/, '') || '/',
  href: (s) => '/portal_corretor' + s,
  navegarSub: (s) => window.navegou.push(s),
  usuario: () => ({ id: 1, nome: 'Marina' }),
  contexto: () => ({ conta: { resolucao: 'escopado', contas: [{ id: 100, nome: 'A' }], contaEscrita: 100 } }),
  notificar: () => {},
  alertar: async () => {},
  api: async (rota, opcoes) => {
    window.chamadas.push((opcoes?.method ?? 'GET') + ' ' + rota);
    const [caminho, busca] = rota.split('?');
    if (caminho === '/conta') return { configuracoes: {}, fuso: 'America/Sao_Paulo' };
    if (caminho === '/atividades' && opcoes?.method === 'POST') { window.visita = JSON.parse(opcoes.body); return { id: 90, ...window.visita, confirmacao: { link: null, conversa_id: 50 } }; }
    if (caminho === '/contatos') return { dados: CONTATOS, total: 2 };
    if (caminho === '/funil/etapas') return { etapas: [] };
    if (caminho === '/envios') return { dados: window.ENVIOS ?? [] };
    if (caminho === '/conversas' && opcoes?.method === 'POST') { window.criada = true; return { conversa: { ...conversa, id: 51, contato_id: 8, nao_lidas: 0 } }; }
    if (caminho === '/conversas' && busca === 'contato_id=7') return { conversa };
    if (caminho === '/conversas' && busca === 'contato_id=8') return { conversa: null };
    if (caminho === '/conversas/50') return detalhe();
    if (caminho === '/conversas/50/lida') { if (window.falharLida) throw new Error('falhou'); }
    if (caminho === '/conversas/50/lida') return { conversa: { ...conversa, nao_lidas: 0, arquivada_em: null } };
    if (caminho === '/conversas/51') return { ...detalhe(), conversa: { ...conversa, id: 51, contato_id: 8, nao_lidas: 0, arquivada_em: null }, contato: CONTATOS[1], mensagens: [] };
    if (caminho === '/conversas/51/lida') return { conversa: { ...conversa, id: 51, nao_lidas: 0, arquivada_em: null } };
    const m = caminho.match(/^\\/contatos\\/(\\d+)(\\/.*)?$/);
    const c = m && CONTATOS.find((x) => x.id === Number(m[1]));
    if (m && !m[2]) return { contato: { ...c, criado_em: '2026-10-01T12:00:00Z', perfil_busca: {} }, negocios: [], atividades: [], visitas: [], linha_do_tempo: [], consentimento: null, classificacoes: [], abordagem: null };
    if (m && m[2] === '/ia') return { resumo: false, mensagem: false };
    if (caminho.startsWith('/conversas/')) return { sugestao: null, mensagem: null, ia: false, dados: [] };
    return { dados: [] };
  },
};
const raiz = document.getElementById('raiz');
const desenhar = () => render(location.pathname.endsWith('/conversas') ? renderConversas(desenhar) : renderClientes(desenhar), raiz);
desenhar();
`;

const PROFUNDO = `
window.profundo = (no) => {
  if (!no) return '';
  const partes = [];
  const andar = (n) => {
    if (n.nodeType === 3) partes.push(n.textContent);
    if (n.nodeType === 1 && n.getAttribute('titulo')) partes.push(n.getAttribute('titulo'));
    if (n.nodeType === 1 && n.getAttribute('mensagem')) partes.push(n.getAttribute('mensagem'));
    if (n.nodeType === 1 && n.getAttribute('submensagem')) partes.push(n.getAttribute('submensagem'));
    if (n.shadowRoot) andar(n.shadowRoot);
    for (const f of n.childNodes) andar(f);
  };
  andar(no);
  return partes.join(' ').replace(/\\s+/g, ' ').trim();
};
`;

async function abrir(pw: any, caminho: string, fusoDoAparelho?: string) {
  const pacote = await build({ stdin: { contents: ENTRADA, resolveDir: process.cwd(), loader: 'ts' }, bundle: true, write: false, format: 'iife', target: 'es2022', tsconfig: 'tsconfig.json', logLevel: 'silent' });
  const html = `<!doctype html><html><head><meta charset="utf-8"></head><body><div id="raiz"></div><script>${PROFUNDO}</script><script>${pacote.outputFiles[0].text}</script></body></html>`;
  const navegador = await pw.chromium.launch();
  const pagina = await navegador.newPage({ viewport: { width: 1440, height: 900 }, timezoneId: fusoDoAparelho });
  await pagina.route(`${ORIGEM}/**`, (r: any) => r.fulfill({ contentType: 'text/html', body: html }));
  await pagina.goto(`${ORIGEM}/portal_corretor${caminho}`);
  await pagina.waitForTimeout(200);
  return { navegador, pagina };
}
const centro = (pagina: any) => pagina.evaluate(() => (window as any).profundo(document.querySelector('pc-ficha-contato-foco')));
const rotulos = (pagina: any) => pagina.evaluate(() => ((window as any).achar(document.querySelector('pc-ficha-contato-foco'), 'urbi-abas') as any)?.abas?.map((a: any) => a.label));
const escritas = (pagina: any) => pagina.evaluate(() => (window as any).chamadas.filter((c: string) => !c.startsWith('GET ')));
async function escolherAba(pagina: any, id: string) {
  await pagina.evaluate((id: string) => {
    const abas = (window as any).achar(document.querySelector('pc-ficha-contato-foco'), 'urbi-abas') as HTMLElement;
    abas.dispatchEvent(new CustomEvent('urbi:aba-selecionar', { detail: { id } }));
  }, id);
  await pagina.waitForTimeout(200);
}

/**
 * A cadeia de altura do centro da ficha, do conteúdo da aba até a coluna: cada nível com a tag, o slot e
 * se tem `[expandir]` / `papel-fill` (subindo pelo pai, e do shadow root ao host).
 */
const cadeia = (pagina: any, de: string) =>
  pagina.evaluate((de: string) => {
    const w = window as any;
    let n: any = w.achar(document, de);
    const niveis: { tag: string; slot: string | null; expandir: boolean; papelFill: boolean }[] = [];
    while (n && n.tagName !== 'PC-MOLDURA' && n.tagName !== 'URBI-2X1') {
      niveis.push({ tag: n.tagName.toLowerCase(), slot: n.getAttribute('slot'), expandir: n.hasAttribute('expandir'), papelFill: n.hasAttribute('papel-fill') });
      n = n.parentNode instanceof ShadowRoot ? n.parentNode.host : n.parentElement;
    }
    return niveis;
  }, de);

test('Aba Conversa: a ficha tem a aba (com não lidas); ?secao=conversa mostra mensagens e composer', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const { navegador, pagina } = await abrir(pw, '/clientes?item=7&secao=conversa');
  try {
    const r = await pagina.evaluate(() => {
      const w = window as any;
      const abas = w.achar(document.querySelector('pc-ficha-contato-foco'), 'urbi-abas') as any;
      return { abas: abas?.abas?.map((a: any) => a.label), ativa: abas?.getAttribute('ativa'), chamadas: w.chamadas.slice() };
    });
    // Abrir a conversa a marca como lida: a contagem (2 na carga da ficha) sai do rótulo sem recarregar.
    assert.deepEqual(r.abas, ['Visão geral', 'Atividade', 'Imóveis', 'Negócio', 'Conversa', 'Dados']);
    assert.equal(r.ativa, 'conversa');
    // As escritas de abrir uma conversa que existe: só o `PATCH .../lida` (como a tela Conversas), nenhum POST.
    assert.deepEqual([...new Set(await escritas(pagina))], ['PATCH /conversas/50/lida']);
    const texto = await centro(pagina);
    assert.match(texto, /Oi, tenho interesse no apartamento/);
    assert.match(texto, /Assumir|Devolver|Reativar|Você/, 'cabeçalho da conversa');
    assert.ok(await pagina.evaluate(() => !!(window as any).achar(document, 'pc-conversa-compositor')), 'composer presente');
    assert.doesNotMatch(texto, /recuo|batna/i, 'nada do mandato do Negociador');
    assert.ok(r.chamadas.includes('GET /conversas?contato_id=7'));
  } finally {
    await navegador.close();
  }
});

test('Aba Conversa: a contagem sai do rótulo ao abrir a aba (marcada como lida), sem recarregar a ficha', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const { navegador, pagina } = await abrir(pw, '/clientes?item=7');
  try {
    assert.deepEqual(await rotulos(pagina), ['Visão geral', 'Atividade', 'Imóveis', 'Negócio', 'Conversa 2', 'Dados']);
    assert.deepEqual(await escritas(pagina), [], 'na Visão geral nada grava');
    const lidas = await pagina.evaluate(() => (window as any).chamadas.filter((c: string) => c === 'GET /contatos/7').length);
    await escolherAba(pagina, 'conversa');
    assert.deepEqual(await rotulos(pagina), ['Visão geral', 'Atividade', 'Imóveis', 'Negócio', 'Conversa', 'Dados']);
    // Só o `PATCH .../lida` (topo e compositor carregam a conversa; é o mesmo da tela Conversas), nenhum POST.
    assert.deepEqual([...new Set(await escritas(pagina))], ['PATCH /conversas/50/lida']);
    const depois = await pagina.evaluate(() => (window as any).chamadas.filter((c: string) => c === 'GET /contatos/7').length);
    assert.equal(depois, lidas, 'a ficha não foi recarregada');
  } finally {
    await navegador.close();
  }
});

test('Aba Conversa: a cadeia de altura preenche até o compositor; nas outras abas, altura natural', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const { navegador, pagina } = await abrir(pw, '/clientes?item=7&secao=conversa');
  try {
    // Do compositor até a coluna centro: todo nível com `[expandir]` (o `urbi-abas` se auto-declara, e aqui
    // a biblioteca não está carregada); o painel e o host do centro também com `papel-fill`.
    const doCompositor = await cadeia(pagina, 'pc-conversa-compositor');
    assert.deepEqual(
      doCompositor.map((n: any) => n.tag),
      ['pc-conversa-compositor', 'urbi-stack', 'pc-conversa-painel', 'urbi-abas', 'urbi-stack', 'pc-ficha-contato-foco', 'urbi-hospedeiro'],
    );
    assert.equal(doCompositor[0].expandir, false, 'o compositor tem altura natural (fica no rodapé)');
    for (const n of doCompositor.slice(1)) if (n.tag !== 'urbi-abas') assert.equal(n.expandir, true, `${n.tag} com [expandir]`);
    assert.equal(doCompositor[2].slot, 'conversa', 'o painel é slotado direto na aba');
    assert.equal(doCompositor[2].papelFill, true);
    assert.equal(doCompositor[5].papelFill, true);
    assert.equal(doCompositor[6].slot, 'esquerda', 'o hospedeiro da coluna principal da página da ficha (rodada 5)');
    // As mensagens: o hospedeiro `[expandir]` irmão do topo e do compositor, que enche o que sobra e rola.
    const dasMensagens = await cadeia(pagina, 'pc-conversa-mensagens');
    assert.deepEqual(dasMensagens.slice(0, 3).map((n: any) => [n.tag, n.expandir]), [['pc-conversa-mensagens', false], ['urbi-hospedeiro', true], ['urbi-stack', true]]);
    assert.deepEqual(
      await pagina.evaluate(() => [...(window as any).achar(document, 'pc-conversa-painel').querySelector('urbi-stack').children].map((e: any) => e.tagName.toLowerCase())),
      ['pc-conversa-topo', 'urbi-hospedeiro', 'pc-conversa-compositor'],
    );
    // As outras abas: nenhum nível preenche.
    for (const aba of ['geral', 'atividade', 'imoveis', 'negocio', 'dados']) {
      await escolherAba(pagina, aba);
      const r = await pagina.evaluate(() => {
        const foco = document.querySelector('pc-ficha-contato-foco') as any;
        const pilha = foco.shadowRoot.querySelector('urbi-stack');
        const abas = (window as any).achar(foco, 'urbi-abas');
        return {
          foco: [foco.hasAttribute('expandir'), foco.hasAttribute('papel-fill')],
          pilha: pilha.hasAttribute('expandir'),
          conteudo: [...abas.children].map((e: any) => [e.tagName.toLowerCase(), e.hasAttribute('expandir')]),
        };
      });
      assert.deepEqual(r, { foco: [false, false], pilha: false, conteudo: [['urbi-hospedeiro', false]] }, aba);
    }
  } finally {
    await navegador.close();
  }
});

test('Aba Conversa: sem conversa mostra o vazio com exemplo e "Iniciar conversa"; abrir não grava; o botão cria', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const { navegador, pagina } = await abrir(pw, '/clientes?item=8&secao=conversa');
  try {
    const texto = await centro(pagina);
    assert.match(texto, /Ainda não há conversa com Bruno Lima/);
    assert.match(texto, /Portal do Cliente aparecem aqui/);
    assert.match(texto, /Exemplo/);
    assert.match(texto, /Iniciar conversa/);
    const escritas = await pagina.evaluate(() => (window as any).chamadas.filter((c: string) => !c.startsWith('GET ')));
    assert.deepEqual(escritas, [], 'abrir a aba não faz nenhuma chamada de escrita');
    await pagina.evaluate(() => {
      const w = window as any;
      const painel = w.achar(document, 'pc-conversa-painel');
      const b = [...painel.querySelectorAll('urbi-botao')].find((x: any) => /Iniciar conversa/.test(x.textContent ?? '')) as HTMLElement;
      b.click();
    });
    await pagina.waitForTimeout(200);
    const depois = await pagina.evaluate(() => ({ criada: (window as any).criada, painel: !!(window as any).achar(document, 'pc-conversa-topo') }));
    assert.equal(depois.criada, true, 'só o clique grava (POST /conversas)');
    assert.equal(depois.painel, true, 'e mostra o painel');
  } finally {
    await navegador.close();
  }
});

test('Aba Conversa: a contagem só some depois que o PATCH .../lida deu certo; se falha, o número fica', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  // A marcação falha: a conversa aparece, mas o número fica no rótulo (o servidor ainda tem as mensagens não lidas).
  const falha = await abrir(pw, '/clientes?item=7');
  try {
    await falha.pagina.evaluate(() => { (window as any).falharLida = true; });
    await escolherAba(falha.pagina, 'conversa');
    assert.ok((await falha.pagina.evaluate(() => (window as any).chamadas)).includes('PATCH /conversas/50/lida'), 'tentou marcar');
    assert.ok(await falha.pagina.evaluate(() => !!(window as any).achar(document, 'pc-conversa-compositor')), 'o painel abriu');
    assert.deepEqual(await rotulos(falha.pagina), ['Visão geral', 'Atividade', 'Imóveis', 'Negócio', 'Conversa 2', 'Dados']);
  } finally {
    await falha.navegador.close();
  }
  // A marcação dá certo: o número some.
  const ok = await abrir(pw, '/clientes?item=7');
  try {
    await escolherAba(ok.pagina, 'conversa');
    assert.deepEqual(await rotulos(ok.pagina), ['Visão geral', 'Atividade', 'Imóveis', 'Negócio', 'Conversa', 'Dados']);
  } finally {
    await ok.navegador.close();
  }
});

test('Aba Conversa: sem conversa, a aba não avisa nem grava (o número da aba não muda)', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const { navegador, pagina } = await abrir(pw, '/clientes?item=8&secao=conversa');
  try {
    assert.deepEqual(await escritas(pagina), []);
    assert.deepEqual(await rotulos(pagina), ['Visão geral', 'Atividade', 'Imóveis', 'Negócio', 'Conversa', 'Dados']);
  } finally {
    await navegador.close();
  }
});

test('"Falar com …" (abrirConversaDoContato): muda a URL para a aba Conversa da ficha e o próprio atalho não grava, com ou sem conversa', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const { navegador, pagina } = await abrir(pw, '/clientes');
  try {
    for (const id of [8, 7]) {
      await pagina.evaluate((id: number) => (window as any).abrirConversaDoContato(id), id);
      await pagina.waitForTimeout(200);
      assert.equal(await pagina.evaluate(() => location.search), `?item=${id}&secao=conversa`);
      assert.deepEqual(await escritas(pagina), [], `contato ${id}: navegar não grava`);
      assert.equal(await pagina.evaluate(() => (window as any).criada), false, 'nenhum POST /conversas');
    }
  } finally {
    await navegador.close();
  }
});

test('"Mensagem", no cabeçalho da ficha aberta pelo Funil: só troca a aba, e o endereço conserva o Funil e os filtros', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const { navegador, pagina } = await abrir(pw, '/clientes?visao=funil&item=7&pipeline=venda_captacao');
  try {
    await pagina.evaluate(() => {
      (window as any).cabecalho().acoes.find((x: any) => x.rotulo === 'Mensagem').aoEscolher();
    });
    await pagina.waitForTimeout(200);
    const r = await pagina.evaluate(() => ({ busca: location.search, navegou: (window as any).navegou }));
    const q = new URLSearchParams(r.busca);
    assert.deepEqual(Object.fromEntries(q), { visao: 'funil', item: '7', pipeline: 'venda_captacao', secao: 'conversa' });
    assert.deepEqual(r.navegou, [], 'não navega: a página já é a deste cliente');
    assert.ok(await pagina.evaluate(() => !!(window as any).achar(document, 'pc-conversa-compositor')), 'a aba Conversa abriu');
  } finally {
    await navegador.close();
  }
});

test('Aba Imóveis, Enviados: diz a primeira abertura do link, ou que ainda não abriu, só onde há link a abrir', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const { navegador, pagina } = await abrir(pw, '/clientes?item=7');
  try {
    const base = { enviado_em: '2026-12-01T12:00:00Z', canal: 'whatsapp', cliques: 0, link_rastreado: 'abc', imovel_id: 3 };
    await pagina.evaluate((base: any) => {
      (window as any).ENVIOS = [
        { ...base, id: 1, descricao: 'Aberto', cliques: 2, primeiro_clique_em: '2026-12-02T15:00:00Z' },
        { ...base, id: 2, descricao: 'Fechado' },
        { ...base, id: 3, descricao: 'Selecao', link_rastreado: null, imovel_id: null },
      ];
      // Relê a ficha, já com os envios do teste.
      return (document.querySelector('pc-ficha-contato-foco') as any).ficha.carregar();
    }, base);
    await escolherAba(pagina, 'imoveis');
    const linhas = await pagina.evaluate(() => {
      const lista = (window as any).achar(document.querySelector('pc-ficha-contato-foco'), 'urbi-card[titulo="Enviados"] urbi-lista') as any;
      return lista.itens.map((e: any) => {
        const caixa = document.createElement('div');
        (window as any).desenhar(lista.render_item(e), caixa);
        return caixa.textContent!.replace(/\s+/g, ' ').trim();
      });
    });
    assert.match(linhas[0], /pelo WhatsApp · aberto em .+ · 2 clique\(s\) Clicou$/);
    assert.match(linhas[1], /pelo WhatsApp · ainda não aberto$/);
    assert.match(linhas[2], /· pelo WhatsApp$/);
  } finally {
    await navegador.close();
  }
});

for (const aparelho of ['America/Sao_Paulo', 'Asia/Tokyo', 'America/Los_Angeles']) {
  test(`Agendar visita: a mensagem ao cliente traz o dia e a hora da agenda, com o aparelho em ${aparelho} (#524)`, async (t) => {
    const pw = playwright();
    if (!pw) return t.skip('Playwright não instalado neste ambiente');
    const { navegador, pagina } = await abrir(pw, '/clientes?item=7&secao=conversa', aparelho);
    try {
      // Segunda, 9/11/2026, 16:30 em Brasília: o primeiro horário livre é 18:00, já terça-feira em Tóquio.
      await pagina.clock.setFixedTime(new Date('2026-11-09T19:30:00Z'));
      await pagina.evaluate(() => (window as any).carregarRecursos());
      const oferecido = await pagina.evaluate(async () => {
        const compositor = (window as any).achar(document, 'pc-conversa-compositor') as any;
        await compositor.abrirVisita();
        await compositor.updateComplete;
        const rotulo = compositor.horarios[0].rotulo;
        const marcar = [...compositor.querySelectorAll('urbi-botao')].find((b: any) => b.textContent.trim() === 'Marcar e confirmar') as HTMLElement;
        marcar.click();
        return rotulo;
      });
      await pagina.waitForTimeout(200);
      assert.equal(oferecido, 'Hoje · 18:00');
      const visita = await pagina.evaluate(() => (window as any).visita);
      assert.equal(visita.quando, '2026-11-09T21:00:00.000Z');
      assert.match(visita.confirmacao, /segunda-feira, 9 de novembro, às 18:00\./);
    } finally {
      await navegador.close();
    }
  });
}

// A notificação de conversa com os recursos congelados desligados (`/conversas?item=` → ficha do cliente na aba
// Conversa; conversa não achada → lista de Clientes) é o redirecionamento da #287 em `frontend/index.ts`
// (`levarConversaParaFicha`), coberto no app inteiro em testes/recursos-congelados-chromium.test.ts.
