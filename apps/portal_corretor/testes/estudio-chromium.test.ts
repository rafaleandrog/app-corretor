import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { build } from 'esbuild';

// Estúdio da rodada 4 (I7, issue #386) no DOM de verdade (Chromium): a moldura de duas colunas com a lista de
// peças (os dois números do alto, os filtros com contagem e uma linha por peça) e o foco (Peça ou Nova peça);
// "pelo link da peça" só com a rota do B5; Instagram desconectado e IA indisponível sem erro; Aprovar e agendar
// sem agendar nem publicar sozinho; e o ciclo de vida da instância na troca de conta. Os primitivos `urbi-*` são
// elementos sem registro: o teste mede o que a tela entrega a eles. Sem Playwright, pula.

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
import { Estudio } from './frontend/telas/estudio';
import './frontend/index';
// A instância viva do Estúdio (gancho de teste): recarregar, desenhar a Peça e criar pela Nova peça.
Estudio.aoNascer = (e) => (window.estudio = e);
window.recarregar = () => window.estudio.recarregar();
window.pecaView = (p) => window.estudio.pecaView(p);
// "Nova peça" preenchida e enviada como o corretor faz: abre o foco, escolhe, e clica em Preparar a peça.
window.criarNova = async (v = {}) => {
  const e = window.estudio;
  e.novaPeca();
  await new Promise((ok) => setTimeout(ok, 60));
  e.formNova = { imovel: 5, rotuloImovel: 'IM-0005 · Casa', formato: v.formato ?? 'post_4x5', destaque: v.destaque ?? '' };
  return e.prepararPeca();
};
const agora = Date.now();
const iso = (d) => new Date(agora + d * 86400e3).toISOString();
const arte = [{ id: 1, ordem: 1, url: '/arte/1.jpg' }];
const arte2 = [{ id: 1, ordem: 1, url: '/arte/1.jpg' }, { id: 2, ordem: 2, url: '/arte/2.jpg' }];
const LINK = 'https://pagina.exemplo/rafael?utm_source=instagram&utm_medium=estudio&utm_campaign=';
const base = { pedido: null, imovel_id: 5, imovel_codigo: 'IM-0005', objetivo: 'novo_imovel', titulo: 'Casa no Lago Sul', legenda: 'Legenda', hashtags: '#LagoSul', motor: 'canva_ia' };
window.PECAS = [
  { ...base, id: 11, formato: 'post_1x1', estado: 'rascunho', arquivos: [], criado_em: iso(-1) },
  { ...base, id: 12, formato: 'story', estado: 'rascunho', arquivos: arte, legenda: 'Legenda do story', gerada_por_ia: true, criado_em: iso(-1), link_campanha: LINK + 'peca-12' },
  { ...base, id: 13, titulo: 'Apartamento no Sudoeste', formato: 'carrossel', estado: 'agendada', arquivos: arte2, criado_em: iso(-1), agendada_para: iso(2), aprovada_em: iso(-1) },
  { ...base, id: 14, titulo: 'Cobertura no Noroeste', formato: 'post_4x5', estado: 'aprovada', arquivos: arte, criado_em: iso(-2), aprovada_em: iso(-1) },
  { ...base, id: 20, titulo: '3 dicas para financiar', formato: 'carrossel', estado: 'publicada', arquivos: arte2, criado_em: iso(-3), publicada_em: iso(-2), permalink: 'https://instagram.com/p/x', link_campanha: LINK + 'peca-20', numeros: { visitas_pagina: 214, contatos: 3, legenda: 'pelo link da peça' } },
];
const RESUMO = { publicadas: 6, contatos_das_pecas: { num: 11, den: 38, pct: 28.9, forma: 'porcentagem', texto: '28,9% · 11 de 38' }, legenda: 'pelo link da peça' };
window.chamadas = [];
window.corpos = [];
let aoMudarRota = null;
window.urbiVerso = {
  subRota: () => location.pathname.replace(/^\\/portal_corretor/, '') || '/',
  href: (s) => '/portal_corretor' + s,
  escutarRota: (cb) => ((aoMudarRota = cb), () => (aoMudarRota = null)),
  // Navegar dentro do app, como o shell: empilha o endereço e avisa a rota (o app recria a tela).
  navegarSub: (s) => {
    history.pushState(null, '', '/portal_corretor' + s);
    aoMudarRota?.(s.split('?')[0]);
  },
  usuario: () => ({ id: 1, nome: 'Marina' }),
  // FRIO: entrada a frio, como o shell publica: sem resposta ainda até o teste chamar \`chegarContexto()\`.
  // SEM_CONTA: o usuário deixou de estar em conta. CONTA_CTX: o \`conta\` do contexto dado pelo teste.
  contexto: () =>
    window.FRIO && !window.CONTEXTO_CHEGOU
      ? { nivel: null, roles: [], carregado: false }
      : { carregado: true, nivel: 'usuario', roles: ['corretor'], conta: window.CONTA_CTX ?? { resolucao: 'escopado', contas: window.SEM_CONTA ? [] : [{ id: 100, nome: 'A' }, { id: 200, nome: 'B' }] } },
  notificar: (m) => (window.avisos ??= []).push(m),
  alertar: async (a) => { (window.alertas ??= []).push(a.titulo); },
  confirmar: async () => true,
  formulario: async (f) => { (window.formularios ??= []).push(f); return null; },
  api: async (rota, opcoes) => {
    window.chamadas.push((opcoes?.method ?? 'GET') + ' ' + rota);
    if (opcoes?.body) window.corpos.push([opcoes.method, rota.split('?')[0], JSON.parse(opcoes.body)]);
    const [caminho] = rota.split('?');
    const conta = Number(new Headers(opcoes?.headers).get('X-Conta'));
    // SEGURAR: a resposta de /estudio/pecas só sai quando o teste a libera (window.pendentes), com as peças da conta.
    if (caminho === '/estudio/pecas' && window.SEGURAR) {
      return new Promise((resolve) => (window.pendentes ??= []).push({ conta, liberar: (dados) => resolve({ dados, total: dados.length, ia: true, resumo_mes: RESUMO }) }));
    }
    if (caminho === '/imoveis') return { dados: window.SEM_IMOVEIS ? [] : [{ id: 5, codigo: 'IM-0005', titulo: 'Casa', bairro: 'Lago Sul' }, { id: 6, codigo: 'IM-0006', titulo: 'Apto', bairro: 'Sudoeste' }], paginas: 1 };
    // FALHA_CRIAR: cada criação consome uma falha da fila (um erro, ou uma função que grava e lança).
    if (caminho === '/estudio/pedido' && window.FALHA_CRIAR?.length) {
      const f = window.FALHA_CRIAR.shift();
      if (typeof f === 'function') f();
      throw f;
    }
    // SEGURAR_CRIAR: a criação da conta A fica em voo até o teste liberar.
    if (caminho === '/estudio/pedido' && window.SEGURAR_CRIAR) {
      return new Promise((resolve) => (window.criacoes ??= []).push(() => resolve({ pecas: [{ ...window.PECAS[0], id: 900 }], ia: true })));
    }
    // CRIAR: a criação dá certo agora; a peça nova entra nas próximas cargas.
    if (caminho === '/estudio/pedido' && window.CRIAR) {
      const c = JSON.parse(opcoes.body);
      const peca = { ...base, id: 900 + (window.CRIADAS ??= []).length + 1, pedido: c.pedido ?? null, imovel_id: c.imovel_id, objetivo: c.objetivo, formato: c.formatos[0], estado: 'rascunho', arquivos: [], titulo: 'Peça criada', criado_em: new Date().toISOString() };
      window.CRIADAS.push(peca);
      return { pecas: [peca], ia: true };
    }
    // SEGURAR_APROVAR: o "Aprovar" da conta A fica em voo até o teste o fazer falhar; SEGURAR_APROVAR_OK, dar certo.
    if (/^\\/estudio\\/pecas\\/\\d+\\/aprovar$/.test(caminho) && window.SEGURAR_APROVAR) {
      return new Promise((_, rejeitar) => (window.aprovacoes ??= []).push(() => rejeitar(new Error('O servidor recusou'))));
    }
    if (/^\\/estudio\\/pecas\\/\\d+\\/aprovar$/.test(caminho) && window.SEGURAR_APROVAR_OK) {
      return new Promise((resolver) => (window.aprovacoes ??= []).push(() => resolver({ ok: true })));
    }
    // Remover: a peça sai das próximas cargas.
    const removida = /^\\/estudio\\/pecas\\/(\\d+)\\/remover$/.exec(caminho);
    if (removida) {
      (window.REMOVIDAS ??= []).push(Number(removida[1]));
      return { ok: true };
    }
    if (caminho === '/estudio/pecas') {
      // PECAS_POR_CONTA: cada conta com as suas peças; sem ele, as mesmas em todas. SEM_B5: a rota ainda não
      // entrega o link com campanha, os números por peça nem o resumo do mês.
      let dados = [...(window.PECAS_POR_CONTA?.[conta] ?? window.PECAS), ...(window.CRIADAS ?? [])].filter((p) => !(window.REMOVIDAS ?? []).includes(p.id));
      if (window.SEM_B5) dados = dados.map(({ numeros, link_campanha, ...p }) => p);
      return { dados, total: dados.length, ia: window.IA ?? true, ...(window.SEM_B5 ? {} : { resumo_mes: RESUMO }) };
    }
    if (caminho === '/estudio/marca') return { creci: window.CRECI ?? null, logo_url: '/logo.png', foto_url: null, referencias: [{ id: 7, url: '/ref/7.jpg' }] };
    if (caminho === '/conexoes') return { instagram: window.IG === undefined ? { usuario: 'rafael.imoveis', ultimo_erro: null } : window.IG, disponivel: window.DISPONIVEL ?? true };
    return {};
  },
};
const app = document.createElement('app-portal-corretor');
document.getElementById('raiz').append(app);
window.app = app;
window.desenhar = () => app.requestUpdate();
// O contexto mudou (chegou, ou a conta sumiu): o app ouve \`urbi:contexto-app\`.
const avisarContexto = () => window.dispatchEvent(new CustomEvent('urbi:contexto-app', { detail: { ...window.urbiVerso.contexto(), appId: 'portal_corretor' } }));
window.chegarContexto = () => {
  window.CONTEXTO_CHEGOU = true;
  avisarContexto();
};
window.ficarSemConta = () => {
  window.SEM_CONTA = true;
  avisarContexto();
};
// Trocar de conta pelo seletor do app (o caminho real: aoEscolherConta → chave nova → instância nova).
window.trocar = (conta) => {
  const sel = app.shadowRoot.querySelector('urbi-select');
  sel.dispatchEvent(new CustomEvent('urbi:select-change', { detail: { valor: String(conta) } }));
};
// Navegação dentro do app: outra tela (o Estúdio sai do DOM) e a volta por um endereço do Estúdio.
window.sairDoEstudio = () => window.urbiVerso.navegarSub('/corretores');
window.abrirEstudio = (endereco) => window.urbiVerso.navegarSub(endereco);
// Outra app: o elemento do app sai do DOM (e volta depois, sem redesenhar).
window.irParaOutraApp = () => app.remove();
window.voltarDaOutraApp = () => document.getElementById('raiz').append(app);
`;

const PROFUNDO = `
window.$q = (s) => document.querySelector('app-portal-corretor')?.shadowRoot?.querySelector(s) ?? null;
window.$qa = (s) => [...(document.querySelector('app-portal-corretor')?.shadowRoot?.querySelectorAll(s) ?? [])];
window.profundo = (no) => {
  if (!no) return '';
  const partes = [];
  const andar = (n) => {
    if (n.nodeType === 3) partes.push(n.textContent);
    for (const a of ['titulo', 'texto', 'rotulo', 'label', 'mensagem', 'submensagem']) if (n.nodeType === 1 && n.getAttribute(a)) partes.push(n.getAttribute(a));
    if (n.shadowRoot) andar(n.shadowRoot);
    for (const f of n.childNodes) andar(f);
  };
  andar(no);
  return partes.join(' ').replace(/\\s+/g, ' ').trim();
};
window.cabecalho = () => app.shadowRoot.querySelector('urbi-shell-page');
window.esquerda = () => window.$q('urbi-3-colunas > [slot="esquerda"]');
window.direita = () => window.$q('urbi-3-colunas > [slot="direita"]');
// Botão pelo texto (dentro de \`no\`): clica nele.
window.clicar = (no, texto) => {
  const b = [...no.querySelectorAll('urbi-botao')].find((x) => x.textContent.trim() === texto);
  if (!b) throw new Error('sem botão ' + texto);
  b.dispatchEvent(new MouseEvent('click', { bubbles: true, composed: true }));
};
window.botoes = (no) => [...no.querySelectorAll('urbi-botao')].map((b) => (b.getAttribute('variante') ?? 'primario') + ':' + b.textContent.trim());
// Botão principal: urbi-botao sem variante (o padrão é o primário) fora do gatilho do "Mais", ou o envio da
// arte em variante primária.
window.principais = (no) => [...no.querySelectorAll('urbi-botao, urbi-seletor-arquivo')].filter((b) =>
  b.localName === 'urbi-seletor-arquivo' ? b.getAttribute('variante') === 'primario' : !b.getAttribute('variante') || b.getAttribute('variante') === 'primario');
window.abrirPeca = (id) => { history.replaceState(null, '', '/portal_corretor/estudio?item=' + id); window.desenhar(); };
// A tela inteira, em números: o que o teste confere.
window.ler = () => {
  const w = window;
  const lista = w.$q('urbi-lista');
  const dir = w.direita();
  return {
    url: location.search,
    texto: w.profundo(w.app.shadowRoot),
    esq: w.profundo(w.esquerda()),
    dir: w.profundo(dir),
    carregando: w.$qa('urbi-loading').length,
    ids: (lista?.itens ?? []).map((x) => x.id),
    ativo: (lista?.itens ?? []).filter((x) => lista.itemAtivo(x)).map((x) => x.id),
    aberta: w.$q('[data-peca-id]')?.getAttribute('data-peca-id') ?? null,
    painel: w.$q('urbi-3-colunas')?.getAttribute('painel-ativo'),
    avisos: w.avisos ?? [],
    alertas: w.alertas ?? [],
    formularios: (w.formularios ?? []).map((f) => f.titulo),
  };
};
`;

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

const ler = (p: any): Promise<any> => p.evaluate(() => (window as any).ler());
const pendentes = (p: any) => p.evaluate(() => ((window as any).pendentes ?? []).map((x: any) => x.conta));
const POR_CONTA = () => {
  const w = window as any;
  w.PECAS_POR_CONTA = { 100: w.PECAS, 200: [{ ...w.PECAS[0], id: 601, titulo: 'Peça da conta B' }] };
};
const liberar = (p: any, i: number, quais: 'A' | 'B' | 'ANTIGA' | 'TODAS') =>
  p.evaluate(
    ([i, quais]: [number, string]) => {
      const w = window as any;
      const dados =
        quais === 'TODAS' ? w.PECAS
        : quais === 'B' ? [{ ...w.PECAS[0], id: 601, titulo: 'Peça da conta B' }]
        : [{ ...w.PECAS[0], id: 501, titulo: quais === 'A' ? 'DA CONTA A' : 'INSTANCIA ANTIGA' }];
      w.pendentes[i].liberar(dados);
    },
    [i, quais],
  );

test('Estúdio no Chromium: duas colunas, lista com os números do alto, filtros com contagem e uma linha por peça', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const { navegador, pagina } = await montar(pw);
  try {
    await pagina.goto(`${ORIGEM}/portal_corretor/estudio`);
    await pagina.waitForTimeout(150);
    const r: any = await pagina.evaluate(() => {
      const w = window as any;
      const lista = w.$q('urbi-lista');
      const chips = w.$q('urbi-3-colunas > [slot="esquerda"] urbi-chips-atalho');
      return {
        slots: [...w.$qa('urbi-3-colunas > [slot]')].map((e) => e.getAttribute('slot')),
        kpis: [...w.$qa('urbi-3-colunas > [slot="esquerda"] urbi-kpi')].map((k) => [k.getAttribute('rotulo'), k.valor, k.getAttribute('formato')]),
        chips: chips.opcoes.map((o: any) => o.rotulo),
        chipAtivo: chips.getAttribute('ativo'),
        linhas: lista.itens.map((p: any) => {
          const div = document.createElement('div');
          w.render(lista.render_item(p), div);
          return w.profundo(div);
        }),
        botoesEsquerda: w.botoes(w.esquerda()),
        estilos: w.$qa('style').length,
        feedERedator: w.$qa('urbi-feed, urbi-redator').filter((e: any) => !e.closest('urbi-janela')).length,
        ...w.ler(),
      };
    });
    assert.deepEqual(r.slots, ['esquerda', 'direita'], 'duas colunas: a lista e o foco (o centro não existe)');
    assert.deepEqual(r.kpis, [['Publicados no mês', 6, null], ['Contatos pelo link das peças', '28,9% · 11 de 38', 'texto']], 'a taxa vai com a fração');
    assert.deepEqual(r.chips, ['Todos', 'Esperam você 3', 'Agendados 1', 'Publicados 1']);
    assert.equal(r.chipAtivo, 'todos');
    assert.deepEqual(r.ids, [11, 12, 13, 14, 20]);
    assert.match(r.linhas[0], /Casa no Lago Sul.*Post quadrado · legenda pronta.*Falta a arte · espera você/);
    assert.match(r.linhas[1], /Story · 1 imagem · legenda pronta.*Escrita pela IA.*Espera você/);
    assert.match(r.linhas[2], /Apartamento no Sudoeste.*Carrossel · 2 imagens · legenda pronta.*Agendado · \S+ \d+ \S+, \d+(:\d\d)? h/);
    assert.match(r.linhas[4], /3 dicas para financiar.*Publicado · \d+ \S+.*Pelo link da peça: 214 visitas · 3 contatos/);
    assert.doesNotMatch(r.linhas.slice(0, 4).join(' '), /Pelo link da peça/, 'só a peça publicada tem número');
    assert.doesNotMatch(r.linhas.join(' '), /do Instagram/, 'a legenda é "pelo link da peça", nunca "do Instagram"');
    assert.match(r.esq, /^Conteúdo para o Instagram · @rafael\.imoveis conectado/);
    assert.deepEqual(r.botoesEsquerda.filter((b: string) => b.startsWith('primario:')), [], 'a ação da tela fica no cabeçalho');
    assert.deepEqual(await pagina.evaluate(() => {
      const p = (window as any).cabecalho();
      return [p.getAttribute('titulo'), [...p.querySelectorAll(':scope > [slot="actions"] > urbi-botao')].map((b: any) => b.textContent.trim())];
    }), ['Estúdio', ['Novo', '', 'Assistente']]);
    assert.doesNotMatch(`${r.esq} ${r.dir}`, /Esta semana|Biblioteca|Créditos|Seus pedidos|Pacote de lançamento|Criar rápido/);
    assert.match(r.dir, /Escolha uma peça na lista/);
    assert.equal(r.painel, 'esquerda', 'sem peça escolhida, o celular abre na lista');
    assert.equal(r.estilos, 0, 'a tela não escreve CSS');
    assert.equal(r.feedERedator, 0, 'o pedido por conversa saiu');
  } finally {
    await navegador.close();
  }
});

test('Estúdio no Chromium: a Peça mostra imagens, legenda e publicação, com UMA ação principal por estado', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const { navegador, pagina } = await montar(pw);
  const peca = async (id: number) => {
    await pagina.evaluate((id: number) => (window as any).abrirPeca(id), id);
    await pagina.waitForTimeout(80);
    return pagina.evaluate(() => {
      const w = window as any;
      const dir = w.direita();
      const ta = dir.querySelector('urbi-textarea[label="Legenda"]');
      return {
        ...w.ler(),
        botoes: w.botoes(dir),
        principais: w.principais(dir).map((b: Element) => b.textContent!.trim() || b.getAttribute('texto')),
        legenda: ta?.valor,
        legendaDesabilitada: ta?.hasAttribute('desabilitado'),
        avatares: dir.querySelectorAll('urbi-avatar').length,
      };
    });
  };
  try {
    await pagina.goto(`${ORIGEM}/portal_corretor/estudio`);
    await pagina.waitForTimeout(150);

    // Rascunho com arte: aprovar e agendar é a principal; Baixar ao lado; Abrir no Canva e Trocar fotos nas imagens.
    let r: any = await peca(12);
    assert.equal(r.aberta, '12');
    assert.deepEqual(r.ativo, [12], 'a peça aberta fica marcada na lista');
    assert.equal(r.painel, 'direita', 'com a peça aberta o celular abre no foco');
    assert.match(r.dir, /Peça Casa no Lago Sul.*Escrita pela IA.*Espera você.*Story/);
    assert.match(r.dir, /Imagens.*Imagem única · feita no Canva/);
    assert.match(r.dir, /Legenda.*#LagoSul.*Link da peça já leva a campanha “ ?peca-12 ?” ?\./);
    assert.match(r.dir, /Publicação.*Quando Ainda sem data.*Onde Instagram @rafael\.imoveis/);
    assert.equal(r.legenda, 'Legenda do story');
    assert.equal(r.avatares, 1);
    assert.deepEqual(r.principais, ['Aprovar e agendar']);
    for (const b of ['secundario:Abrir no Canva', 'secundario:Trocar fotos', 'secundario:Copiar o link', 'secundario:Baixar as imagens']) assert.ok(r.botoes.includes(b), b);
    assert.ok(!r.botoes.some((b: string) => /Mudar/.test(b)), 'rascunho não tem "Mudar" (ainda sem horário)');
    assert.equal(r.avisos.length, 0);

    // Sem arte: a principal é o envio da arte; nada de aprovar nem de baixar.
    r = await peca(11);
    assert.match(r.dir, /Falta a arte\. Próximo passo: copie a descrição, gere a arte no Canva e envie aqui\./);
    assert.deepEqual(r.principais, ['Enviar a arte do Canva']);
    assert.ok(r.botoes.includes('secundario:Copiar descrição') && r.botoes.includes('secundario:Abrir no Canva'));
    assert.ok(!r.botoes.some((b: string) => /Aprovar|Baixar as imagens/.test(b)));
    assert.equal(await pagina.evaluate(() => (window as any).direita().querySelector('urbi-seletor-arquivo')?.getAttribute('variante')), 'primario');

    // Agendada: cancelar o agendamento é a principal, Mudar o horário no cartão, texto travado, sem editar.
    r = await peca(13);
    assert.deepEqual(r.principais, ['Cancelar agendamento']);
    assert.ok(r.botoes.includes('fantasma:Mudar'));
    assert.match(r.dir, /Quando \S+ \d+ \S+, \d+(:\d\d)? h/);
    assert.equal(r.legendaDesabilitada, true, 'agendada e publicada não mudam o texto');
    assert.match(r.dir, /Agendado · /);

    // Aprovada: publicar (Instagram conectado), com Mudar.
    r = await peca(14);
    assert.deepEqual(r.principais, ['Publicar']);
    assert.ok(r.botoes.includes('fantasma:Mudar') && r.botoes.includes('secundario:Baixar as imagens'));

    // Publicada: os números pelo link da peça no cartão de publicação, ver no Instagram, sem Mudar.
    r = await peca(20);
    assert.match(r.dir, /Publicação.*Pelo link da peça: 214 visitas · 3 contatos/);
    assert.deepEqual(r.principais, ['Ver no Instagram']);
    assert.ok(!r.botoes.some((b: string) => /Mudar/.test(b)));
    assert.equal(r.legendaDesabilitada, true);
  } finally {
    await navegador.close();
  }
});

test('Estúdio no Chromium: filtro e peça ficam na URL; o ?pedido= e o ?etapa= antigos abrem; id de outra conta é "não encontrado"', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const { navegador, pagina } = await montar(pw);
  const chip = (id: string) =>
    pagina.evaluate((id: string) => (window as any).$q('urbi-3-colunas > [slot="esquerda"] urbi-chips-atalho').dispatchEvent(new CustomEvent('urbi:chip-atalho:click', { detail: { id } })), id);
  try {
    await pagina.goto(`${ORIGEM}/portal_corretor/estudio`);
    await pagina.waitForTimeout(150);
    await chip('publicados');
    await pagina.waitForTimeout(60);
    let r = await ler(pagina);
    assert.equal(r.url, '?filtro=publicados');
    assert.deepEqual(r.ids, [20]);
    await chip('agendados');
    await pagina.waitForTimeout(60);
    r = await ler(pagina);
    assert.deepEqual([r.url, r.ids], ['?filtro=agendados', [13]]);
    await chip('todos');
    await pagina.waitForTimeout(60);
    r = await ler(pagina);
    assert.deepEqual([r.url, r.ids], ['', [11, 12, 13, 14, 20]], '"Todos" é o padrão e sai da URL');

    // Clicar na linha abre a peça na URL, com o filtro mantido.
    await chip('esperam');
    await pagina.evaluate(() => {
      const w = window as any;
      w.$q('urbi-lista').dispatchEvent(new CustomEvent('urbi:lista-click', { detail: { item: w.PECAS[1] } }));
    });
    await pagina.waitForTimeout(60);
    r = await ler(pagina);
    assert.equal(r.url, '?filtro=esperam&item=12');
    assert.equal(r.aberta, '12');
    assert.deepEqual(r.ids, [11, 12, 14]);

    // Links de antes: ?etapa= vira filtro e ?pedido= abre a primeira peça do pedido.
    await pagina.evaluate(() => { history.replaceState(null, '', '/portal_corretor/estudio?etapa=agendadas&pedido=11'); (window as any).desenhar(); });
    await pagina.waitForTimeout(60);
    r = await ler(pagina);
    assert.deepEqual([r.ids, r.aberta], [[13], '11']);

    // Peça que não é desta conta (ou não existe): "Não encontrado", sem peça aberta; o celular abre no foco.
    await pagina.evaluate(() => { history.replaceState(null, '', '/portal_corretor/estudio?item=999'); (window as any).desenhar(); });
    await pagina.waitForTimeout(60);
    r = await ler(pagina);
    assert.match(r.dir, /Não encontrado|não está na sua conta/);
    assert.equal(r.aberta, null);
    assert.equal(r.painel, 'direita', 'com a peça aberta o celular abre no foco');
  } finally {
    await navegador.close();
  }
});

test('Estúdio no Chromium: sem a rota do B5 não aparece "pelo link da peça" nem o link com campanha, e nada quebra', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const { navegador, pagina } = await montar(pw);
  try {
    await pagina.addInitScript(() => ((window as any).SEM_B5 = true));
    await pagina.goto(`${ORIGEM}/portal_corretor/estudio`);
    await pagina.waitForTimeout(150);
    const r: any = await pagina.evaluate(() => {
      const w = window as any;
      const lista = w.$q('urbi-lista');
      return {
        kpis: w.$qa('urbi-kpi').length,
        linhas: lista.itens.map((p: any) => { const d = document.createElement('div'); w.render(lista.render_item(p), d); return w.profundo(d); }),
        ...w.ler(),
      };
    });
    assert.equal(r.kpis, 0, 'sem o resumo da rota, nenhum dos dois números (nada de zero inventado)');
    assert.deepEqual(r.ids, [11, 12, 13, 14, 20], 'a lista funciona sem a rota');
    assert.doesNotMatch(`${r.esq} ${r.linhas.join(' ')}`, /Pelo link da peça|Contatos pelo link/);
    for (const id of [12, 20]) {
      await pagina.evaluate((id: number) => (window as any).abrirPeca(id), id);
      await pagina.waitForTimeout(60);
      const p = await ler(pagina);
      assert.equal(p.aberta, String(id));
      assert.doesNotMatch(p.dir, /Link da peça já leva|Pelo link da peça/, `peça ${id}: sem a rota, nem o link nem os números`);
      assert.match(p.dir, /Imagens.*Legenda.*Publicação/);
    }
    assert.deepEqual((await ler(pagina)).alertas, []);
  } finally {
    await navegador.close();
  }
});

test('Estúdio no Chromium: IA indisponível é faixa; Instagram desconectado vira aviso na peça, com Baixar e o atalho, sem erro', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const { navegador, pagina } = await montar(pw);
  const peca = async (id: number) => {
    await pagina.evaluate((id: number) => (window as any).abrirPeca(id), id);
    await pagina.waitForTimeout(80);
    return pagina.evaluate(() => {
      const w = window as any;
      const dir = w.direita();
      const aviso = [...dir.querySelectorAll('urbi-banner')].find((b) => /Instagram/.test(w.profundo(b)));
      return { ...w.ler(), botoes: w.botoes(dir), principais: w.principais(dir).map((b: Element) => b.textContent!.trim()), aviso: aviso ? w.profundo(aviso) : null, atalho: aviso?.querySelector('urbi-botao')?.getAttribute('href') ?? null };
    });
  };
  try {
    await pagina.addInitScript(() => {
      const w = window as any;
      w.IG = null;
      w.IA = false;
    });
    await pagina.goto(`${ORIGEM}/portal_corretor/estudio`);
    await pagina.waitForTimeout(150);
    let r: any = await ler(pagina);
    assert.match(r.dir, /IA indisponível agora: os textos saem do modelo do app/);
    assert.match(r.esq, /Instagram não conectado/);

    // Rascunho com arte, nunca conectado: aprova (sem agendar), Baixar à vista, aviso com atalho para Ajustes.
    r = await peca(12);
    assert.match(r.aviso, /O Instagram não está conectado\. Para publicar, baixe as imagens e a legenda e publique pelo Instagram; depois marque "Publiquei por fora" no Mais\./);
    assert.equal(r.atalho, '/portal_corretor/ajustes/conexoes');
    assert.deepEqual(r.principais, ['Aprovar']);
    assert.ok(r.botoes.includes('secundario:Baixar as imagens'));
    assert.ok(!r.botoes.some((b: string) => /Publicar|Agendar|Mudar|Aprovar e agendar/.test(b)), r.botoes.join());
    assert.match(r.dir, /Onde Instagram não conectado/);

    // Aprovada, sem Instagram: Baixar é a principal.
    r = await peca(14);
    assert.deepEqual(r.principais, ['Baixar as imagens']);
    assert.ok(!r.botoes.some((b: string) => /Publicar|Agendar|Mudar/.test(b)));

    // Desconectou (erro de token) e instância sem o app da Meta: a frase certa, o atalho só quando dá para conectar.
    const com = async (ig: unknown, disponivel: boolean) => {
      await pagina.evaluate(({ ig, disponivel }: { ig: unknown; disponivel: boolean }) => {
        const w = window as any;
        w.IG = ig;
        w.DISPONIVEL = disponivel;
        w.recarregar();
      }, { ig, disponivel });
      await pagina.waitForTimeout(120);
      return peca(12);
    };
    r = await com({ usuario: 'rafael.imoveis', ultimo_erro: 'token vencido' }, true);
    assert.match(r.aviso, /Seu Instagram desconectou\./);
    assert.equal(r.atalho, '/portal_corretor/ajustes/conexoes');
    r = await com(null, false);
    assert.match(r.aviso, /Conectar depende da aprovação do app na Meta/);
    assert.equal(r.atalho, null, 'sem o app aprovado, não há para onde ir');
    r = await com({ usuario: 'rafael.imoveis', ultimo_erro: null }, true);
    assert.equal(r.aviso, null, 'conectado: nenhum aviso');
    assert.deepEqual(r.principais, ['Aprovar e agendar']);
    assert.deepEqual(r.alertas, []);
  } finally {
    await navegador.close();
  }
});

test('Estúdio no Chromium: Aprovar e agendar aprova e abre o horário; nada é agendado nem publicado sem o formulário', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const { navegador, pagina } = await montar(pw);
  try {
    await pagina.goto(`${ORIGEM}/portal_corretor/estudio?item=12`);
    await pagina.waitForTimeout(150);
    await pagina.evaluate(() => (window as any).clicar((window as any).direita(), 'Aprovar e agendar'));
    await pagina.waitForTimeout(200);
    let r: any = await pagina.evaluate(() => ({ ...(window as any).ler(), chamadas: (window as any).chamadas.slice() }));
    assert.ok(r.chamadas.includes('POST /estudio/pecas/12/aprovar'));
    assert.deepEqual(r.formularios, ['Agendar no Instagram'], 'o horário é escolhido pelo corretor');
    assert.ok(!r.chamadas.some((c: string) => /agendar$|publicar$/.test(c)), 'o formulário foi fechado sem escolher: nada agendado, nada publicado');
    assert.deepEqual(r.avisos, ['Peça aprovada.']);

    // Sem Instagram conectado: aprova e só. Nenhum formulário de horário.
    await pagina.evaluate(() => { const w = window as any; w.IG = null; w.formularios = []; w.avisos = []; w.recarregar(); });
    await pagina.waitForTimeout(120);
    await pagina.evaluate(() => (window as any).clicar((window as any).direita(), 'Aprovar'));
    await pagina.waitForTimeout(150);
    r = await ler(pagina);
    assert.deepEqual([r.formularios, r.avisos], [[], ['Peça aprovada.']]);

    // Publicar (conectado) escolhe só entre agora e agendar: "Baixar" não está na escolha.
    await pagina.evaluate(() => { const w = window as any; w.IG = undefined; w.formularios = []; w.recarregar(); });
    await pagina.waitForTimeout(120);
    await pagina.evaluate(() => (window as any).abrirPeca(14));
    await pagina.waitForTimeout(80);
    await pagina.evaluate(() => (window as any).clicar((window as any).direita(), 'Publicar'));
    await pagina.waitForTimeout(100);
    const f: any = await pagina.evaluate(() => (window as any).formularios.map((x: any) => [x.titulo, x.campos[0].opcoes.map((o: any) => o.rotulo)]));
    assert.deepEqual(f, [['Publicar', ['Publicar agora no Instagram', 'Agendar']]]);
  } finally {
    await navegador.close();
  }
});

test('Estúdio no Chromium: a legenda é editável e se salva pelo PATCH existente; descartar volta ao texto da peça', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const { navegador, pagina } = await montar(pw);
  const digitar = (valor: string) =>
    pagina.evaluate((valor: string) => (window as any).direita().querySelector('urbi-textarea[label="Legenda"]').dispatchEvent(new CustomEvent('urbi:input-change', { detail: { valor } })), valor);
  try {
    await pagina.goto(`${ORIGEM}/portal_corretor/estudio?item=12`);
    await pagina.waitForTimeout(150);
    const botoes = () => pagina.evaluate(() => (window as any).botoes((window as any).direita()));
    assert.ok(!(await botoes()).some((b: string) => /Salvar legenda/.test(b)), 'sem edição, sem "Salvar"');
    await digitar('Nova legenda do story');
    await pagina.waitForTimeout(60);
    assert.ok((await botoes()).includes('primario:Salvar legenda'));
    // Descartar: volta ao texto da peça e o botão some.
    await pagina.evaluate(() => (window as any).clicar((window as any).direita(), 'Descartar'));
    await pagina.waitForTimeout(60);
    assert.ok(!(await botoes()).some((b: string) => /Salvar legenda/.test(b)));
    assert.equal(await pagina.evaluate(() => (window as any).direita().querySelector('urbi-textarea[label="Legenda"]').valor), 'Legenda do story');
    // Salvar: PATCH só com a legenda.
    await digitar('Nova legenda do story');
    await pagina.waitForTimeout(60);
    await pagina.evaluate(() => (window as any).clicar((window as any).direita(), 'Salvar legenda'));
    await pagina.waitForTimeout(150);
    const r: any = await pagina.evaluate(() => ({ corpos: (window as any).corpos.filter((c: any[]) => c[0] === 'PATCH'), avisos: (window as any).avisos }));
    assert.deepEqual(r.corpos, [['PATCH', '/estudio/pecas/12', { legenda: 'Nova legenda do story' }]]);
    assert.deepEqual(r.avisos, ['Legenda salva.']);

    // Voltar ao texto da peça apaga o rascunho (nada de "Salvar" para um texto igual ao salvo).
    await pagina.evaluate(() => { (window as any).PECAS[1].legenda = 'Nova legenda do story'; (window as any).recarregar(); });
    await pagina.waitForTimeout(100);
    await digitar('outra');
    await pagina.waitForTimeout(40);
    assert.ok((await botoes()).includes('primario:Salvar legenda'));
    await digitar('Nova legenda do story');
    await pagina.waitForTimeout(40);
    assert.ok(!(await botoes()).some((b: string) => /Salvar legenda/.test(b)), 'texto igual ao da peça: sem rascunho');

    // Reescrever: com IA o botão chama a rota; sem IA fica desabilitado com a frase.
    const reescrever = () => pagina.evaluate(() => { const b = [...(window as any).direita().querySelectorAll('urbi-botao')].find((x: Element) => x.textContent!.trim() === 'Reescrever'); return { achou: !!b, desabilitado: b?.hasAttribute('desabilitado') }; });
    assert.deepEqual(await reescrever(), { achou: true, desabilitado: false });
    await pagina.evaluate(() => { (window as any).avisos = []; (window as any).clicar((window as any).direita(), 'Reescrever'); });
    await pagina.waitForTimeout(150);
    assert.ok(await pagina.evaluate(() => (window as any).chamadas.includes('POST /estudio/pecas/12/reescrever')));
    assert.deepEqual(await pagina.evaluate(() => (window as any).avisos), ['Legenda reescrita.']);
    await pagina.evaluate(() => { (window as any).IA = false; (window as any).recarregar(); });
    await pagina.waitForTimeout(120);
    assert.deepEqual(await reescrever(), { achou: true, desabilitado: true });
    assert.match((await ler(pagina)).dir, /A IA não está disponível agora\./);
  } finally {
    await navegador.close();
  }
});

test('Estúdio no Chromium: Nova peça no foco (imóvel, formato, o que destacar), cria pela rota e abre a peça criada', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const { navegador, pagina } = await montar(pw);
  const foco = () => pagina.evaluate(() => ({ ...(window as any).ler(), botoes: (window as any).botoes((window as any).direita()) }));
  try {
    await pagina.goto(`${ORIGEM}/portal_corretor/estudio`);
    await pagina.waitForTimeout(150);
    await pagina.evaluate(() => { (window as any).CRIAR = true; (window as any).clicar((window as any).cabecalho(), 'Novo'); });
    await pagina.waitForTimeout(150);
    let r: any = await foco();
    assert.match(r.dir, /Nova peça.*Sobre o quê.*Formato.*O que destacar \(opcional\).*Nada é publicado sem a sua aprovação\./);
    assert.ok(r.botoes.includes('primario:Preparar a peça'));
    assert.equal(r.painel, 'direita', 'com a peça aberta o celular abre no foco');
    const campos: any = await pagina.evaluate(async () => {
      const w = window as any;
      const seletor = w.direita().querySelector('urbi-seletor-objeto');
      const select = w.direita().querySelector('urbi-select');
      return {
        achados: await seletor.buscar('lago'),
        nenhum: await seletor.buscar('zzz'),
        todos: (await seletor.buscar('')).length,
        formatos: select.opcoes.map((o: any) => o.rotulo),
        padrao: select.valor,
        obrigatorio: seletor.hasAttribute('obrigatorio'),
      };
    });
    assert.deepEqual(campos.achados, [{ id: 5, id_legivel: 'IM-0005 · Casa' }]);
    assert.deepEqual(campos.nenhum, []);
    assert.equal(campos.todos, 2);
    assert.deepEqual(campos.formatos, ['Post (4:5)', 'Post quadrado', 'Story', 'Carrossel']);
    assert.equal(campos.padrao, 'post_4x5');
    assert.equal(campos.obrigatorio, true);

    // Sem imóvel escolhido: a frase, e nenhum POST.
    await pagina.evaluate(() => (window as any).clicar((window as any).direita(), 'Preparar a peça'));
    await pagina.waitForTimeout(60);
    r = await foco();
    assert.match(r.dir, /Escolha o imóvel da peça\./);
    assert.ok(!(await pagina.evaluate(() => (window as any).chamadas.some((c: string) => c === 'POST /estudio/pedido'))));

    // Preenche como o corretor: imóvel, formato, destaque; Preparar.
    await pagina.evaluate(() => {
      const d = (window as any).direita();
      d.querySelector('urbi-seletor-objeto').dispatchEvent(new CustomEvent('urbi:seletor-objeto-selecionou', { detail: { id: 5 } }));
      d.querySelector('urbi-select').dispatchEvent(new CustomEvent('urbi:select-change', { detail: { valor: 'carrossel' } }));
      d.querySelector('urbi-textarea').dispatchEvent(new CustomEvent('urbi:input-change', { detail: { valor: 'a varanda gourmet' } }));
    });
    await pagina.waitForTimeout(40);
    await pagina.evaluate(() => (window as any).clicar((window as any).direita(), 'Preparar a peça'));
    await pagina.waitForTimeout(300);
    r = await foco();
    const corpos: any = await pagina.evaluate(() => (window as any).corpos);
    assert.deepEqual(corpos, [['POST', '/estudio/pedido', { imovel_id: 5, formatos: ['carrossel'], objetivo: 'novo_imovel', pedido: 'a varanda gourmet' }]], 'uma rota só, sem texto livre além do destaque');
    assert.equal(r.url, '?item=901', 'a peça criada abre no foco');
    assert.equal(r.aberta, '901');
    assert.equal(r.ids[0], 901, 'e entra no alto da lista');
    assert.match(r.avisos.at(-1), /^1 peça\(s\) criada\(s\)\./);
    assert.ok(await pagina.evaluate(() => (window as any).chamadas.some((c: string) => /\/estudio\/pecas\/901\/instrucao/.test(c))), 'a descrição da arte vem à vista');
    assert.doesNotMatch(r.dir, /Preparar a peça/);

    // Recusa da rota: a frase fica no formulário, com o digitado, e nada abre.
    await pagina.evaluate(() => {
      const w = window as any;
      w.FALHA_CRIAR = [Object.assign(new Error('Imóvel não encontrado.'), { status: 422, codigo: 'DADOS_INVALIDOS' })];
      w.corpos.length = 0;
      w.clicar(w.cabecalho(), 'Novo');
    });
    await pagina.waitForTimeout(150);
    await pagina.evaluate(() => {
      const w = window as any;
      w.estudio.formNova = { ...w.estudio.formNova, imovel: 6, rotuloImovel: 'IM-0006 · Apto', destaque: 'vista livre' };
      w.clicar(w.direita(), 'Preparar a peça');
    });
    await pagina.waitForTimeout(200);
    r = await foco();
    assert.match(r.dir, /Imóvel não encontrado\./);
    assert.ok(r.botoes.includes('primario:Preparar a peça'), 'o formulário continua aberto');
    assert.deepEqual(await pagina.evaluate(() => { const f = (window as any).estudio.formNova; return [f.imovel, f.destaque]; }), [6, 'vista livre'], 'com o que foi digitado');
    assert.equal(r.aberta, null);
  } finally {
    await navegador.close();
  }
});

test('Estúdio no Chromium: Nova peça sem imóvel anunciado convida a cadastrar; a falha de leitura tem "Tentar de novo"', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const { navegador, pagina } = await montar(pw);
  try {
    await pagina.addInitScript(() => ((window as any).SEM_IMOVEIS = true));
    await pagina.goto(`${ORIGEM}/portal_corretor/estudio`);
    await pagina.waitForTimeout(150);
    await pagina.evaluate(() => (window as any).clicar((window as any).cabecalho(), 'Novo'));
    await pagina.waitForTimeout(150);
    let r = await ler(pagina);
    assert.match(r.dir, /Cadastre um imóvel primeiro.*ativo ou reservado/);
    assert.equal(await pagina.evaluate(() => (window as any).chamadas.filter((c: string) => c.startsWith('POST')).length), 0);

    // Leitura dos imóveis falha: faixa com "Tentar de novo", e a segunda tentativa dá certo.
    await pagina.evaluate(() => {
      const w = window as any;
      w.SEM_IMOVEIS = false;
      const original = w.urbiVerso.api;
      w.falhas = 1;
      w.urbiVerso.api = async (rota: string, o: any) => {
        if (rota.startsWith('/imoveis') && w.falhas-- > 0) throw Object.assign(new Error('x'), { status: 500 });
        return original(rota, o);
      };
      w.clicar(w.cabecalho(), 'Novo');
    });
    await pagina.waitForTimeout(150);
    r = await ler(pagina);
    assert.match(r.dir, /Não foi possível carregar os imóveis/);
    await pagina.evaluate(() => (window as any).clicar((window as any).direita(), 'Tentar de novo'));
    await pagina.waitForTimeout(150);
    r = await ler(pagina);
    assert.match(r.dir, /Sobre o quê/);
  } finally {
    await navegador.close();
  }
});

test('Estúdio no Chromium: falha ambígua que já criou a peça fecha como criada, sem reenviar; falha sem peça criada fica no formulário', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const { navegador, pagina } = await montar(pw);
  try {
    await pagina.goto(`${ORIGEM}/portal_corretor/estudio`);
    await pagina.waitForTimeout(150);
    const r: any = await pagina.evaluate(async () => {
      const w = window as any;
      w.CRIAR = true;
      w.CRIADAS ??= [];
      w.avisos = [];
      // A plataforma reiniciou depois de criar: a resposta se perdeu, mas a peça existe.
      w.FALHA_CRIAR = [() => {
        w.CRIADAS.push({ ...w.PECAS[0], id: 970, pedido: null, imovel_id: 5, objetivo: 'novo_imovel', formato: 'post_4x5', estado: 'rascunho', arquivos: [], criado_em: new Date().toISOString() });
        throw Object.assign(new Error('A plataforma reiniciou'), { codigo: 'PLATAFORMA_REINICIOU' });
      }];
      await w.criarNova({ formato: 'post_4x5' });
      const posts = w.chamadas.filter((c: string) => c === 'POST /estudio/pedido').length;
      return { posts, avisos: w.avisos.slice(), url: location.search };
    });
    assert.equal(r.posts, 1, 'nada é reenviado');
    assert.match(r.avisos.at(-1), /A resposta demorou, mas 1 peça\(s\) foram criadas/);
    assert.equal(r.url, '?item=970');

    // Falha de rede sem nenhuma peça nova: a frase da falha, formulário aberto, nada navega.
    const s: any = await pagina.evaluate(async () => {
      const w = window as any;
      w.FALHA_CRIAR = [Object.assign(new Error('A plataforma reiniciou'), { codigo: 'PLATAFORMA_REINICIOU' })];
      history.replaceState(null, '', '/portal_corretor/estudio');
      await w.criarNova({ formato: 'story' });
      return { ...w.ler(), nova: w.estudio.nova };
    });
    assert.equal(s.nova, true, 'o formulário continua aberto');
    assert.match(s.dir, /Preparar a peça/);
    assert.equal(s.url, '');
  } finally {
    await navegador.close();
  }
});

test('Estúdio no Chromium: criar em que a instância morre ao fim da carga termina em silêncio', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const { navegador, pagina } = await montar(pw);
  try {
    await pagina.goto(`${ORIGEM}/portal_corretor/estudio`);
    await pagina.waitForTimeout(150);
    const r: any = await pagina.evaluate(async () => {
      const w = window as any;
      w.CRIAR = true;
      const e = w.estudio;
      // A instância morre no instante em que `carregar` volta (normalmente) para `aposCriar`.
      const carregar = e.carregar.bind(e);
      e.carregar = async () => {
        await carregar();
        e.morrer();
      };
      w.avisos = [];
      let rejeicao = 'nenhuma';
      try {
        await w.criarNova();
      } catch (err: any) {
        rejeicao = err?.name ?? String(err);
      }
      return { rejeicao, avisosDepois: w.avisos.length, alertas: w.alertas ?? [] };
    });
    assert.equal(r.rejeicao, 'InstanciaEncerrada', 'a instância morta para com InstanciaEncerrada, que o clique engole: sem sucesso falso e sem erro na tela');
    assert.equal(r.avisosDepois, 1, 'só o "peça criada" de antes da carga; nenhum aviso depois da morte');
    assert.deepEqual(r.alertas, []);
  } finally {
    await navegador.close();
  }
});

test('Estúdio no Chromium: remover uma peça nunca leva a "Não encontrado"', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const { navegador, pagina } = await montar(pw);
  try {
    await pagina.goto(`${ORIGEM}/portal_corretor/estudio?item=12&filtro=esperam`);
    await pagina.waitForTimeout(150);
    await pagina.evaluate(() => {
      const w = window as any;
      const item = [...w.direita().querySelectorAll('urbi-dropdown-item')].find((e) => e.textContent!.trim() === 'Remover');
      item.dispatchEvent(new CustomEvent('urbi:dropdown-select'));
    });
    await pagina.waitForTimeout(250);
    const r = await ler(pagina);
    assert.equal(r.url, '?filtro=esperam', 'a peça sai do endereço; o filtro fica');
    assert.doesNotMatch(r.dir, /Não encontrado|não está na sua conta/);
    assert.match(r.dir, /Escolha uma peça na lista/);
    assert.deepEqual(r.ids, [11, 14]);
    assert.deepEqual(r.avisos, ['Peça removida.']);
  } finally {
    await navegador.close();
  }
});

// ---------- A instância é da tela: troca de conta, navegação e entrada a frio ----------

test('Estúdio no Chromium: troca de conta com carga em voo descarta a resposta da anterior; falha de recarga fica visível', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const { navegador, pagina } = await montar(pw);
  try {
    await pagina.addInitScript(() => ((window as any).SEGURAR = true));
    await pagina.goto(`${ORIGEM}/portal_corretor/estudio`);
    await pagina.waitForTimeout(120);
    let r: any = await ler(pagina);
    assert.deepEqual(await pendentes(pagina), [100]);
    assert.match(r.texto, /Carregando/);

    // (a) A conta muda para B com A em voo: carrega B; A responde e é descartada; nada de A na tela.
    await pagina.evaluate(() => (window as any).trocar(200));
    await pagina.waitForTimeout(60);
    assert.deepEqual(await pendentes(pagina), [100, 200], 'uma carga de B acontece');
    await liberar(pagina, 0, 'A');
    await pagina.waitForTimeout(120);
    r = await ler(pagina);
    assert.match(r.texto, /Carregando/, 'a resposta de A não vira tela: B ainda não respondeu');
    assert.deepEqual(r.ids, []);
    await liberar(pagina, 1, 'B');
    await pagina.waitForTimeout(120);
    r = await ler(pagina);
    assert.deepEqual(r.ids, [601], 'só o que veio de B');

    // (b) Duas cargas da mesma conta em sequência: só a última vale.
    await pagina.evaluate(() => { (window as any).recarregar(); (window as any).recarregar(); });
    await pagina.waitForTimeout(60);
    assert.deepEqual(await pendentes(pagina), [100, 200, 200, 200]);
    await pagina.evaluate(() => (window as any).pendentes[3].liberar([{ ...(window as any).PECAS[0], id: 701, titulo: 'ULTIMA' }]));
    await pagina.waitForTimeout(100);
    await pagina.evaluate(() => (window as any).pendentes[2].liberar([{ ...(window as any).PECAS[0], id: 702, titulo: 'PENULTIMA' }]));
    await pagina.waitForTimeout(100);
    assert.deepEqual((await ler(pagina)).ids, [701], 'só a resposta da última carga vale');

    // Falha de recarga com dados na tela: faixa com "Tentar de novo", dados preservados.
    await pagina.evaluate(() => {
      const w = window as any;
      w.SEGURAR = false;
      const original = w.urbiVerso.api;
      w.urbiVerso.api = async (rota: string, o: any) => {
        if (rota.startsWith('/estudio/pecas')) throw Object.assign(new Error('x'), { status: 500 });
        return original(rota, o);
      };
      w.recarregar();
    });
    await pagina.waitForTimeout(150);
    r = await ler(pagina);
    assert.match(r.dir, /Não foi possível atualizar o Estúdio.*Tentar de novo/);
    assert.deepEqual(r.ids, [701], 'os dados continuam na tela');
  } finally {
    await navegador.close();
  }
});

test('Estúdio no Chromium: criação e aprovação de A em voo, e a conta muda para B: nada de A aparece em B', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const { navegador, pagina } = await montar(pw);
  try {
    await pagina.goto(`${ORIGEM}/portal_corretor/estudio?item=12`);
    await pagina.waitForTimeout(150);
    await pagina.evaluate(POR_CONTA);
    await pagina.evaluate(() => {
      const w = window as any;
      w.SEGURAR_CRIAR = true;
      w.SEGURAR_APROVAR = true;
      w.resultado = 'pendente';
      // A criação sai pela Nova peça; o Aprovar, pelo botão da Peça (a de A está aberta atrás do formulário).
      w.criarNova().then(() => (w.resultado = 'resolvido'), (e: Error) => (w.resultado = `rejeitado:${e.name}`));
      const div = document.createElement('div');
      w.render(w.pecaView(w.PECAS[1]), div);
      w.principais(div)[0].click();
    });
    await pagina.waitForTimeout(200);
    assert.deepEqual(await pagina.evaluate(() => ({ criacoes: (window as any).criacoes?.length, aprovacoes: (window as any).aprovacoes?.length })), { criacoes: 1, aprovacoes: 1 }, 'a criação e a aprovação de A estão em voo');
    await pagina.evaluate(() => (window as any).trocar(200));
    await pagina.waitForTimeout(150);
    const antes: any = await pagina.evaluate(() => ({ url: location.search, cargas: (window as any).chamadas.filter((c: string) => c === 'GET /estudio/pecas').length }));
    // As duas operações de A terminam agora: a criação dá certo, a aprovação falha.
    await pagina.evaluate(() => { (window as any).criacoes[0](); (window as any).aprovacoes[0](); });
    await pagina.waitForTimeout(250);
    const r: any = await pagina.evaluate(() => ({ ...(window as any).ler(), resultado: (window as any).resultado, cargas: (window as any).chamadas.filter((c: string) => c === 'GET /estudio/pecas').length, instrucoes: (window as any).chamadas.filter((c: string) => c.includes('/instrucao')).length }));
    assert.equal(r.url, antes.url, 'a URL de B não ganhou o ?item= de A');
    assert.equal(r.cargas, antes.cargas, 'nenhuma recarga disparada por A em B');
    assert.deepEqual(r.avisos, [], 'nenhum aviso de A aparece em B');
    assert.deepEqual(r.alertas, [], 'nem o erro da aprovação de A');
    assert.equal(r.instrucoes, 0, 'nenhuma descrição das peças de A é buscada em B');
    assert.ok(!r.ids.includes(900) && r.aberta !== '900');
    assert.doesNotMatch(r.dir, /Preparar a peça|Escrevendo os textos/, 'a Nova peça de A não vai para B');
    assert.doesNotMatch(r.texto, /Escrevendo os textos/);
  } finally {
    await navegador.close();
  }
});

test('Estúdio no Chromium: depois da troca de conta, a peça e o formulário da conta anterior não aparecem; o filtro fica', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const { navegador, pagina } = await montar(pw);
  try {
    await pagina.goto(`${ORIGEM}/portal_corretor/estudio?item=11&filtro=esperam`);
    await pagina.waitForTimeout(150);
    await pagina.evaluate(POR_CONTA);
    let r = await ler(pagina);
    assert.equal(r.aberta, '11', 'em A a peça 11 está aberta');
    await pagina.evaluate(() => (window as any).trocar(200));
    await pagina.waitForTimeout(200);
    r = await ler(pagina);
    assert.deepEqual(r.ids, [601], 'B mostra só as suas peças');
    assert.doesNotMatch(r.dir, /Não encontrado|não está na sua conta/, 'B não mostra "Não encontrado" pela peça de A');
    assert.equal(r.url, '?filtro=esperam', 'a URL de B não guarda a peça de A; o filtro fica');
    assert.equal(r.aberta, null);
    assert.equal(r.painel, 'esquerda', 'no celular B abre na lista, não num aviso');

    // A Nova peça aberta em A não passa para B.
    await pagina.evaluate(() => (window as any).trocar(100));
    await pagina.waitForTimeout(150);
    await pagina.evaluate(() => (window as any).clicar((window as any).cabecalho(), 'Novo'));
    await pagina.waitForTimeout(120);
    assert.match((await ler(pagina)).dir, /Preparar a peça/);
    await pagina.evaluate(() => (window as any).trocar(200));
    await pagina.waitForTimeout(200);
    r = await ler(pagina);
    assert.doesNotMatch(r.dir, /Preparar a peça/);
    assert.match(r.dir, /Escolha uma peça na lista/);

    // Endereço aberto já na conta nova (um link de B) fica.
    await pagina.evaluate(() => { history.replaceState(null, '', '/portal_corretor/estudio?item=601'); (window as any).desenhar(); });
    await pagina.waitForTimeout(80);
    assert.equal((await ler(pagina)).aberta, '601');
  } finally {
    await navegador.close();
  }
});

// Entrada a frio (recarregar, link direto, nova aba): o Estúdio é aberto antes de o contexto da app chegar.
async function entrarAFrio(pw: any, endereco: string) {
  const m = await montar(pw);
  await m.pagina.addInitScript(() => ((window as any).FRIO = true));
  await m.pagina.goto(`${ORIGEM}/portal_corretor${endereco}`);
  await m.pagina.waitForTimeout(80);
  assert.equal(await m.pagina.evaluate(() => (window as any).$q('urbi-3-colunas')), null, 'sem contexto a tela não é desenhada');
  await m.pagina.evaluate(() => (window as any).chegarContexto());
  await m.pagina.waitForTimeout(250);
  return m;
}

test('Estúdio no Chromium: ?criar=post (a frio, ou de uma entrada normal) abre a Nova peça no foco; ?imovel= já escolhe o imóvel', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  let { navegador, pagina } = await entrarAFrio(pw, '/estudio?criar=post&imovel=6');
  try {
    const r = await ler(pagina);
    assert.match(r.dir, /Nova peça.*Preparar a peça/);
    assert.equal(r.url, '', 'o pedido do menu Criar e o imóvel saem da URL');
    assert.deepEqual(await pagina.evaluate(() => { const f = (window as any).estudio.formNova; return [f.imovel, f.rotuloImovel]; }), [6, 'IM-0006 · Apto'], 'o imóvel da ficha já vem escolhido');
  } finally {
    await navegador.close();
  }
  ({ navegador, pagina } = await montar(pw));
  try {
    await pagina.goto(`${ORIGEM}/portal_corretor/estudio?criar=post`);
    await pagina.waitForTimeout(250);
    assert.match((await ler(pagina)).dir, /Preparar a peça/, 'sem troca, o Novo post abre a Nova peça (#326)');
  } finally {
    await navegador.close();
  }
});

test('Estúdio no Chromium: "Novo post" pedido em A com a carga em voo não abre a Nova peça em B', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const { navegador, pagina } = await montar(pw);
  try {
    await pagina.addInitScript(() => ((window as any).SEGURAR = true));
    await pagina.goto(`${ORIGEM}/portal_corretor/estudio?criar=post`);
    await pagina.waitForTimeout(120);
    assert.doesNotMatch(await pagina.evaluate(() => location.search), /criar=/, 'o pedido do menu Criar sai da URL');
    await pagina.evaluate(() => (window as any).trocar(200));
    await pagina.waitForTimeout(60);
    await pagina.evaluate(() => {
      const w = window as any;
      w.pendentes[0].liberar(w.PECAS);
      w.pendentes[1].liberar([{ ...w.PECAS[0], id: 601 }]);
    });
    await pagina.waitForTimeout(200);
    assert.doesNotMatch((await ler(pagina)).dir, /Preparar a peça/, 'B não abre a "Nova peça" de A');
  } finally {
    await navegador.close();
  }
});

test('Estúdio no Chromium: entrada a frio com ?item= abre a peça; link de B aberto depois da troca fica, e a troca seguinte limpa', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const { navegador, pagina } = await entrarAFrio(pw, '/estudio?pedido=11');
  try {
    let r = await ler(pagina);
    assert.equal(r.url, '?pedido=11', 'o pedido do link é de A e fica');
    assert.equal(r.aberta, '11');
    assert.doesNotMatch(r.dir, /Não encontrado|não está na sua conta/);
    await pagina.evaluate(POR_CONTA);
    // A sai para outra tela, troca para B lá e abre um link do Estúdio de B: a peça de B abre.
    await pagina.evaluate(() => {
      (window as any).sairDoEstudio();
      (window as any).trocar(200);
      (window as any).abrirEstudio('/estudio?item=601');
    });
    await pagina.waitForTimeout(250);
    r = await ler(pagina);
    assert.equal(r.url, '?item=601', 'o link de B fica');
    assert.equal(r.aberta, '601');
    // A troca B→A ainda limpa o que era de B.
    await pagina.evaluate(() => (window as any).trocar(100));
    await pagina.waitForTimeout(250);
    r = await ler(pagina);
    assert.doesNotMatch(r.url, /item=|pedido=/);
    assert.equal(r.aberta, null);
  } finally {
    await navegador.close();
  }
});

test('Estúdio no Chromium: A → sem conta com uma carga em voo; sair do Estúdio e voltar com operação em voo', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  let { navegador, pagina } = await montar(pw);
  try {
    await pagina.goto(`${ORIGEM}/portal_corretor/estudio?item=11`);
    await pagina.waitForTimeout(120);
    await pagina.evaluate(() => { (window as any).SEGURAR = true; (window as any).recarregar(); });
    await pagina.waitForTimeout(60);
    await pagina.evaluate(() => (window as any).ficarSemConta());
    await pagina.waitForTimeout(100);
    await liberar(pagina, 0, 'A');
    await pagina.waitForTimeout(150);
    const r = await ler(pagina);
    assert.doesNotMatch(r.texto, /Carregando|DA CONTA A/);
    assert.match(r.texto, /Você ainda não está em nenhuma conta/);
    assert.equal(await pagina.evaluate(() => (window as any).$q('urbi-3-colunas')), null, 'nada da moldura de A fica');
    assert.deepEqual([r.avisos, r.alertas], [[], []]);
  } finally {
    await navegador.close();
  }
  ({ navegador, pagina } = await montar(pw));
  try {
    await pagina.goto(`${ORIGEM}/portal_corretor/estudio?item=12`);
    await pagina.waitForTimeout(150);
    // Em voo: um aprovar e uma recarga desta instância.
    await pagina.evaluate(() => {
      const w = window as any;
      w.SEGURAR_APROVAR_OK = true;
      const div = document.createElement('div');
      w.render(w.pecaView(w.PECAS[1]), div);
      w.principais(div)[0].click();
      w.SEGURAR = true;
      w.recarregar();
    });
    await pagina.waitForTimeout(80);
    assert.deepEqual(await pendentes(pagina), [100]);
    await pagina.evaluate(() => { const w = window as any; w.instanciaAntiga = w.estudio; w.sairDoEstudio(); });
    await pagina.waitForTimeout(80);
    assert.equal(await pagina.evaluate(() => (window as any).instanciaAntiga.vivo), false, 'sair do Estúdio encerra a instância');
    await pagina.evaluate(() => (window as any).abrirEstudio('/estudio?item=12'));
    await pagina.waitForTimeout(80);
    assert.deepEqual(await pendentes(pagina), [100, 100], 'a instância nova carrega');
    // A instância antiga recebe tudo agora: a carga e o aprovar. Nada disso aparece.
    await liberar(pagina, 0, 'ANTIGA');
    await pagina.evaluate(() => (window as any).aprovacoes[0]());
    await pagina.waitForTimeout(120);
    assert.equal((await ler(pagina)).carregando, 1, 'a instância nova ainda espera a SUA carga');
    await liberar(pagina, 1, 'TODAS');
    await pagina.waitForTimeout(150);
    let r = await ler(pagina);
    assert.doesNotMatch(r.texto, /Carregando|INSTANCIA ANTIGA/);
    assert.equal(r.aberta, '12');
    assert.deepEqual([r.avisos, r.alertas], [[], []], 'nenhum "Peça aprovada." da instância que saiu');

    // Outra app: o app sai do DOM com uma carga e um aprovar em voo e volta (sem redesenhar): instância nova.
    await pagina.evaluate(() => {
      const w = window as any;
      w.recarregar();
      w.SEGURAR_APROVAR_OK = false;
      w.SEGURAR_APROVAR = true;
      const div = document.createElement('div');
      w.render(w.pecaView(w.PECAS[1]), div);
      w.principais(div)[0].click();
    });
    await pagina.waitForTimeout(60);
    await pagina.evaluate(() => { const w = window as any; w.instanciaAntiga = w.estudio; w.irParaOutraApp(); });
    assert.equal(await pagina.evaluate(() => (window as any).instanciaAntiga.vivo), false, 'ir a outra app encerra a instância');
    await liberar(pagina, 2, 'ANTIGA');
    await pagina.evaluate(() => (window as any).aprovacoes[1]());
    await pagina.waitForTimeout(80);
    await pagina.evaluate(() => (window as any).voltarDaOutraApp());
    await pagina.waitForTimeout(120);
    assert.deepEqual(await pendentes(pagina), [100, 100, 100, 100], 'a volta é uma instância nova, que carrega');
    await liberar(pagina, 3, 'TODAS');
    await pagina.waitForTimeout(150);
    r = await ler(pagina);
    assert.doesNotMatch(r.texto, /Carregando|INSTANCIA ANTIGA/);
    assert.deepEqual([r.avisos, r.alertas], [[], []], 'o aprovar que falhou depois de ir a outra app não alerta');
  } finally {
    await navegador.close();
  }
});

test('Estúdio no Chromium: contexto da conta: uma conta (contaEscrita) carrega; várias carregam; sem conta mostra o vazio do app', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const linhas: [string, unknown, 'carrega' | 'sem conta'][] = [
    ['escopado, contaEscrita definido, uma conta', { resolucao: 'escopado', contas: [{ id: 100, nome: 'A' }], contaEscrita: 100 }, 'carrega'],
    ['escopado, sem contaEscrita, contas A e B', { resolucao: 'escopado', contas: [{ id: 100, nome: 'A' }, { id: 200, nome: 'B' }] }, 'carrega'],
    ['negar', { resolucao: 'negar', contas: [] }, 'sem conta'],
    ['escopado sem contas e sem contaEscrita', { resolucao: 'escopado', contas: [] }, 'sem conta'],
  ];
  for (const [linha, ctx, esperado] of linhas) {
    const { navegador, pagina } = await montar(pw);
    try {
      await pagina.addInitScript((c: unknown) => ((window as any).CONTA_CTX = c), ctx);
      // Um ?item= que não existe: com a conta carregada, a instância o limpa ao nascer (nada de "Não encontrado").
      await pagina.goto(`${ORIGEM}/portal_corretor/estudio?item=999`);
      await pagina.waitForTimeout(150);
      const r = await ler(pagina);
      const cargas = await pagina.evaluate(() => (window as any).chamadas.filter((c: string) => c === 'GET /estudio/pecas').length);
      assert.equal(r.carregando, 0, `${linha}: nada em "carregando"`);
      assert.doesNotMatch(r.texto, /Nenhuma conta ativa/, `${linha}: o Estúdio não diz "Nenhuma conta ativa" com contexto de conta`);
      if (esperado === 'carrega') {
        assert.equal(cargas, 1, `${linha}: o Estúdio carrega`);
        assert.deepEqual(r.ids, [11, 12, 13, 14, 20], `${linha}: as peças aparecem`);
        assert.equal(r.url, '', `${linha}: o ?item= que não é desta conta sai da URL`);
        assert.doesNotMatch(r.texto, /Não encontrado/, `${linha}: nada de "Não encontrado"`);
        assert.equal(await pagina.evaluate(() => (window as any).estudio.vivo), true, `${linha}: a instância está viva`);
        await pagina.evaluate(() => { const w = window as any; w.instanciaAntiga = w.estudio; w.sairDoEstudio(); });
        await pagina.waitForTimeout(80);
        assert.equal(await pagina.evaluate(() => (window as any).instanciaAntiga.vivo), false, `${linha}: sair encerra a instância`);
        await pagina.evaluate(() => (window as any).abrirEstudio('/estudio'));
        await pagina.waitForTimeout(150);
        assert.equal(await pagina.evaluate(() => (window as any).estudio !== (window as any).instanciaAntiga && (window as any).estudio.vivo), true, `${linha}: a volta é uma instância nova, viva`);
        assert.deepEqual((await ler(pagina)).ids, [11, 12, 13, 14, 20], `${linha}: e carrega de novo`);
      } else {
        assert.equal(cargas, 0, `${linha}: nada carrega`);
        assert.match(r.texto, /Você ainda não está em nenhuma conta/, `${linha}: o estado vazio de "sem conta" do app`);
        assert.equal(await pagina.evaluate(() => (window as any).$q('urbi-3-colunas')), null, `${linha}: sem a moldura do Estúdio`);
      }
      assert.deepEqual(r.alertas, [], `${linha}: nenhum alerta`);
    } finally {
      await navegador.close();
    }
  }
});

test('Estúdio no Chromium: Baixar as imagens baixa cada uma como {codigo}-{formato}-{n} e um legenda.txt', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const { navegador, pagina } = await montar(pw);
  try {
    await pagina.goto(`${ORIGEM}/portal_corretor/estudio`);
    await pagina.waitForTimeout(150);
    const baixados: { nome: string; caminho: Promise<string | null> }[] = [];
    pagina.on('download', (d: any) => baixados.push({ nome: d.suggestedFilename(), caminho: d.path().catch((e: Error) => `ERRO ${e.message}`) }));
    // Uma peça aprovada de carrossel com três slides (fora de ordem na resposta) e uma URL com consulta.
    const r: any = await pagina.evaluate(async () => {
      const w = window as any;
      w.peca = {
        id: 300, pedido: null, imovel_id: 5, imovel_codigo: 'IM-0005', objetivo: 'novo_imovel', formato: 'carrossel', estado: 'aprovada', aprovada_em: new Date().toISOString(), criado_em: new Date().toISOString(),
        titulo: 'Apartamento 3 quartos', legenda: 'Apartamento de 3 quartos no Sudoeste.', hashtags: '#Sudoeste #ApartamentoBrasilia', motor: 'canva_ia',
        arquivos: [{ id: 2, ordem: 2, url: '/arte/b.png?assinatura=1' }, { id: 1, ordem: 1, url: '/arte/a.jpg' }, { id: 3, ordem: 3, url: '/arte/c' }],
      };
      w.div = document.createElement('div');
      document.body.append(w.div);
      w.render(w.pecaView(w.peca), w.div);
      w.avisos = [];
      w.clicar(w.div, 'Baixar as imagens');
      await new Promise((ok) => setTimeout(ok, 150));
      w.render(w.pecaView(w.peca), w.div);
      return { avisos: w.avisos.slice(), links: [...w.div.querySelectorAll('urbi-botao[variante="texto"]')].map((b: Element) => b.textContent!.trim()) };
    });
    await pagina.waitForTimeout(500);
    assert.deepEqual(baixados.map((b) => b.nome).sort(), ['IM-0005-carrossel-1.jpg', 'IM-0005-carrossel-2.png', 'IM-0005-carrossel-3.jpg', 'legenda.txt']);
    const fs = await import('node:fs/promises');
    const legenda = baixados.find((b) => b.nome === 'legenda.txt')!;
    assert.equal(await fs.readFile((await legenda.caminho)!, 'utf8'), 'Apartamento de 3 quartos no Sudoeste.\n\n#Sudoeste #ApartamentoBrasilia');
    assert.match(r.avisos.at(-1), /^Baixamos 3 imagens e a legenda\. Publicou pelo Instagram\? Marque "Publiquei por fora" no Mais\.$/);
    assert.deepEqual(r.links, ['Baixar imagem 1', 'Baixar imagem 2', 'Baixar imagem 3', 'Baixar legenda'], 'os links um a um, se o navegador bloqueou algum');
  } finally {
    await navegador.close();
  }
});
