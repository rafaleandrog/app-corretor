import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { build } from 'esbuild';

// Estúdio (R5-19; antes, I7, issue #386) no DOM de verdade (Chromium): a moldura de duas colunas com a lista de
// peças (os filtros com contagem e uma linha por peça), os números do mês na frase do cabeçalho e o foco (a Peça, em
// três cartões, ou a Nova peça);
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
window.preencherNova = ({ imovel = 5, formato = 'post_4x5', destaque = '' } = {}) => {
  const soltar = (seletor, evento, detail) => window.$q(seletor).dispatchEvent(new CustomEvent(evento, { detail }));
  soltar('urbi-chips-atalho[data-campo="sobre"]', 'urbi:chip-atalho:click', { id: 'imovel' });
  soltar('urbi-seletor-objeto', 'urbi:seletor-objeto-selecionou', { id: imovel });
  soltar('urbi-chips-atalho[data-campo="formato"]', 'urbi:chip-atalho:click', { id: formato });
  soltar('urbi-textarea[label="O que destacar (opcional)"]', 'urbi:input-change', { valor: destaque });
};
window.criarNova = async (v = {}) => {
  const e = window.estudio;
  e.novaPeca();
  await new Promise((ok) => setTimeout(ok, 60));
  window.preencherNova(v);
  return e.prepararPeca();
};
const agora = Date.now();
const iso = (d) => new Date(agora + d * 86400e3).toISOString();
const arte = [{ id: 1, ordem: 1, url: '/arte/1.jpg' }];
const arte2 = [{ id: 1, ordem: 1, url: '/arte/1.jpg' }, { id: 2, ordem: 2, url: '/arte/2.jpg' }];
const LINK = 'https://pagina.exemplo/corretor?utm_source=instagram&utm_medium=estudio&utm_campaign=';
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
  // OUTRO_APP: em outro app o shell publica um contexto sem \`conta\` (autenticacao.md § Quando o contexto existe).
  contexto: () =>
    window.OUTRO_APP ? { nivel: null, roles: [], carregado: false } : window.FRIO && !window.CONTEXTO_CHEGOU
      ? { nivel: null, roles: [], carregado: false }
      : { carregado: true, nivel: 'usuario', roles: ['corretor'], conta: window.CONTA_CTX ?? { resolucao: 'escopado', contas: window.SEM_CONTA ? [] : [{ id: 100, nome: 'A' }, { id: 200, nome: 'B' }] } },
  notificar: (m) => (window.avisos ??= []).push(m),
  alertar: async (a) => { (window.alertas ??= []).push(a.titulo); (window.alertasInteiros ??= []).push(a.titulo + ': ' + a.mensagem); },
  confirmar: async (c) => { (window.confirmacoes ??= []).push([c.titulo, window.chamadas.length]); (window.perguntas ??= []).push(c.titulo + ': ' + c.mensagem); if (window.AO_CONFIRMAR) await window.AO_CONFIRMAR(c); return window.CONFIRMA ?? true; },
  // FORMULARIO: o que o corretor preenche no próximo formulário (uma vez); sem ele, fecha sem responder.
  formulario: async (f) => { (window.formularios ??= []).push(f); const v = window.FORMULARIO ?? null; window.FORMULARIO = null; return v; },
  api: async (rota, opcoes) => {
    window.chamadas.push((opcoes?.method ?? 'GET') + ' ' + rota);
    if (opcoes?.body) window.corpos.push([opcoes.method, rota.split('?')[0], JSON.parse(opcoes.body)]);
    const [caminho] = rota.split('?');
    const conta = Number(new Headers(opcoes?.headers).get('X-Conta'));
    // SEGURAR: a resposta de /estudio/pecas só sai quando o teste a libera (window.pendentes), com as peças da conta.
    if (caminho === '/estudio/pecas' && window.SEGURAR) {
      return new Promise((resolve) => (window.pendentes ??= []).push({ conta, liberar: (dados) => resolve({ dados, total: dados.length, ia: true, resumo_mes: RESUMO }) }));
    }
    // CONTA_FUSO: o fuso da conta; SEGURAR_CONTA: ele só chega quando o teste liberar.
    if (caminho === '/conta') {
      if (window.SEGURAR_CONTA) await new Promise((ok) => (window.liberarConta = ok));
      return { fuso: window.CONTA_FUSO };
    }
    // SEGURAR_CHECAGEM: cada conferência espera o teste (window.leituras: { id, dar, falhar }).
    if (/^\\/estudio\\/pecas\\/\\d+$/.test(caminho) && window.SEGURAR_CHECAGEM) {
      return new Promise((ok, erro) => (window.leituras ??= []).push({ id: Number(caminho.split('/').at(-1)), dar: (pendencias) => ok({ checagem: { ok: !pendencias.length, pendencias, avisos: [] } }), falhar: () => erro(new Error('x')) }));
    }
    if (/\\/arquivos$/.test(caminho) && window.SEGURAR_ARTE) return new Promise((ok, erro) => (window.arte = { dar: () => ok({}), falhar: () => erro(new Error('O servidor recusou')) }));
    if (/\\/instrucao/.test(caminho) && window.FALHA_INSTRUCAO) throw new Error('Sem a descrição agora.');
    if (/^\\/estudio\\/pecas\\/\\d+$/.test(caminho)) return { checagem: window.CHECAGEM ?? { ok: true, pendencias: [], avisos: [] } };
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
      const peca = { ...base, id: 900 + (window.CRIADAS ??= []).length + 1, pedido: c.pedido ?? null, imovel_id: c.imovel_id, objetivo: c.objetivo, formato: c.formatos[0], estado: 'rascunho', arquivos: [], titulo: 'Peça criada', gerada_por_ia: window.IA_CRIAR ?? true, criado_em: new Date().toISOString() };
      window.CRIADAS.push(peca);
      return { pecas: [peca], ia: window.IA_CRIAR ?? true };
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
      // Como a rota: a peça mais nova primeiro (\`criado_em\` decrescente).
      let dados = [...(window.CRIADAS ?? []).slice().reverse(), ...(window.PECAS_POR_CONTA?.[conta] ?? window.PECAS)].filter((p) => !(window.REMOVIDAS ?? []).includes(p.id));
      if (window.SEM_B5) dados = dados.map(({ numeros, link_campanha, ...p }) => p);
      return { dados, total: dados.length, ia: window.IA ?? true, ...(window.SEM_B5 ? {} : { resumo_mes: RESUMO }) };
    }
    if (/\\/instrucao/.test(caminho) && window.SEGURAR_INSTRUCAO) {
      return new Promise((ok, erro) => (window.lendo ??= []).push({ rota, dar: (prompt) => ok({ ferramenta: /=outra/.test(rota) ? 'outra' : 'canva', prompt, onde: '', fotos: [], logo_url: null, referencias: [], abrir: null }), falhar: () => erro(new Error('Sem a descrição agora.')) }));
    }
    if (/\\/reescrever$/.test(caminho) && window.SEGURAR_IA) return new Promise((ok) => (window.responderIA = () => ok({})));
    if (/\\/(cancelar-agendamento|agendar)$/.test(caminho) && window.AO_AGENDAR) return window.AO_AGENDAR(caminho);
    if (/\\/instrucao/.test(caminho)) return { ferramenta: 'canva', prompt: 'Descrição da arte', onde: 'No Canva', fotos: [], logo_url: null, referencias: [], abrir: 'https://www.canva.com/' };
    if (caminho === '/estudio/marca') return { creci: window.CRECI ?? null, logo_url: '/logo.png', foto_url: null, referencias: [{ id: 7, url: '/ref/7.jpg' }] };
    if (caminho === '/conexoes' && window.FALHA_CONEXOES) throw Object.assign(new Error('x'), { status: 500 });
    if (caminho === '/conexoes') return { instagram: window.IG === undefined ? { usuario: 'corretor.imoveis', ultimo_erro: null } : window.IG, disponivel: window.DISPONIVEL ?? true };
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
const contextoDe = (outra) => {
  window.OUTRO_APP = outra;
  window.dispatchEvent(new CustomEvent('urbi:contexto-app', { detail: { ...window.urbiVerso.contexto(), appId: outra ? 'outro_app' : 'portal_corretor' } }));
};
window.irParaOutraApp = () => { app.remove(); contextoDe(true); };
window.voltarDaOutraApp = () => { contextoDe(false); document.getElementById('raiz').append(app); };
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
// O urbi-3-colunas mora na sombra do pc-moldura; as colunas são filhas deste (#505).
window.colunas = () => window.$q('pc-moldura')?.shadowRoot.querySelector('urbi-3-colunas') ?? null;
window.cabecalho = () => app.shadowRoot.querySelector('urbi-shell-page');
window.esquerda = () => window.$q('pc-moldura > [slot="esquerda"]');
// O item de um menu "mais" (dentro de \`no\`), e a "Nova peça" do ⋯ do cabeçalho.
window.escolher = (no, texto) => {
  const item = [...no.querySelectorAll('urbi-dropdown-item')].find((x) => x.textContent.trim() === texto);
  if (!item) throw new Error('sem item ' + texto);
  item.dispatchEvent(new CustomEvent('urbi:dropdown-select'));
};
window.itens = (no) => [...no.querySelectorAll('urbi-dropdown-item')].map((x) => x.textContent.trim());
window.novaDoCabecalho = () => window.escolher(window.cabecalho().querySelector('[slot="trigger"][ariaLabel="Mais ações"]').parentElement, 'Nova peça');
window.cartao = (titulo) => window.direita().querySelector('urbi-card[titulo="' + titulo + '"]');
window.frase = () => window.cabecalho().getAttribute('subtitulo') ?? '';
window.direita = () => window.$q('pc-moldura > [slot="direita"]');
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
    painel: w.colunas()?.getAttribute('painel-ativo'),
    avisos: w.avisos ?? [],
    alertas: w.alertas ?? [],
    formularios: (w.formularios ?? []).map((f) => f.titulo),
  };
};
`;

async function montar(pw: any, opcoes: Record<string, unknown> = {}) {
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
  const pagina = await navegador.newPage({ viewport: { width: 1440, height: 900 }, ...opcoes });
  await pagina.route(`${ORIGEM}/**`, (r: any) => r.fulfill({ contentType: 'text/html', body: html }));
  return { navegador, pagina };
}

/** Qualquer frase com o que veio pelo link: a da lista ("214 visitas · 3 contatos") e a do cartão Publicação. */
const NUMERO_DO_LINK = /pelo link da peça|vieram desta peça|\d+ (visita|contato)|(visitas|contatos)[^.]*: ?\d/i;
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

test('Estúdio no Chromium: duas colunas, a frase do cabeçalho, uma fileira de atalhos e uma linha por peça', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const { navegador, pagina } = await montar(pw);
  try {
    await pagina.goto(`${ORIGEM}/portal_corretor/estudio`);
    await pagina.waitForTimeout(150);
    const r: any = await pagina.evaluate(() => {
      const w = window as any;
      const lista = w.$q('urbi-lista');
      const fileiras = w.$qa('pc-moldura > [slot="esquerda"] urbi-chips-atalho');
      return {
        slots: [...w.$qa('pc-moldura > [slot]')].map((e) => e.getAttribute('slot')),
        forma: w.colunas().getAttribute('largura-esquerda'),
        frase: w.frase(),
        fileiras: fileiras.length,
        chips: fileiras[0].opcoes.map((o: any) => o.rotulo),
        chipAtivo: fileiras[0].getAttribute('ativo'),
        linhas: lista.itens.map((p: any) => {
          const div = document.createElement('div');
          w.render(lista.render_item(p), div);
          return w.profundo(div);
        }),
        botoesEsquerda: w.botoes(w.esquerda()),
        estilos: w.$qa('style').length + w.$qa('[style]').length,
        feedERedator: w.$qa('urbi-feed, urbi-redator').filter((e: any) => !e.closest('urbi-janela')).length,
        ...w.ler(),
      };
    });
    assert.deepEqual(r.slots, ['esquerda', 'direita'], 'duas colunas: a lista e o foco (o centro não existe)');
    assert.match(r.forma, /\* 0\.43\)/, 'forma lista-foco');
    assert.doesNotMatch(`${r.esq} ${r.dir}`, /est[ea] mês|no mês|28,9%/, 'os números do mês moram na frase do cabeçalho');
    assert.equal(r.frase, '3 peças esperam você. 6 publicadas este mês. Contatos pelo link das peças: 28,9% · 11 de 38.', 'a taxa vai com a fração');
    assert.equal(r.fileiras, 1, 'uma fileira de atalhos');
    assert.deepEqual(r.chips, ['Todas', 'Esperam você 3', 'Agendadas 1', 'Publicadas 1']);
    assert.equal(r.chipAtivo, 'todos');
    assert.deepEqual(r.ids, [11, 12, 13, 14, 20]);
    assert.match(r.linhas[0], /Casa no Lago Sul.*Post quadrado · legenda pronta.*Falta a arte · espera você/);
    assert.match(r.linhas[1], /Story · 1 imagem · legenda pronta · escrita pela IA.*Espera você/);
    assert.match(r.linhas[2], /Apartamento no Sudoeste.*Carrossel · 2 imagens · legenda pronta.*Agendada · \S+ \d+ \S+, \d+(:\d\d)? h/);
    assert.match(r.linhas[4], /3 dicas para financiar.*Pelo link da peça: 214 visitas · 3 contatos.*Publicada · \d+ \S+/);
    assert.doesNotMatch(r.linhas.slice(0, 4).join(' '), /Pelo link da peça/, 'só a peça publicada tem número');
    assert.doesNotMatch(r.linhas.join(' '), /do Instagram/, 'a legenda é "pelo link da peça", nunca "do Instagram"');
    assert.deepEqual(r.botoesEsquerda.filter((b: string) => b.startsWith('primario:')), [], 'a ação principal mora na peça');
    assert.deepEqual(await pagina.evaluate(() => {
      const w = window as any;
      const p = w.cabecalho();
      return [p.getAttribute('titulo'), [...p.querySelectorAll(':scope > [slot="actions"] > urbi-botao')].map((b: any) => b.textContent.trim())];
    }), ['Estúdio', ['', 'Assistente']]);
    assert.doesNotMatch(`${r.esq} ${r.dir}`, /Esta semana|Biblioteca|Créditos|Seus pedidos|Pacote de lançamento|Criar rápido/);
    assert.match(r.dir, /Escolha uma peça na lista/);
    assert.equal(r.painel, 'esquerda', 'sem peça escolhida, a lista é o painel');
    assert.equal(r.estilos, 0, 'a tela não escreve CSS');
    assert.equal(r.feedERedator, 0, 'o pedido por conversa saiu');
  } finally {
    await navegador.close();
  }
});

test('Estúdio no Chromium: a Peça tem três cartões, com no máximo UMA ação principal e o resto nos menus, por situação', async (t) => {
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
        cartoes: [...dir.querySelectorAll('urbi-card')].map((c: Element) => c.getAttribute('titulo')),
        arte: w.itens(w.cartao('Arte')),
        publicacao: w.itens(w.cartao('Publicação')),
        botoes: w.botoes(dir),
        principais: w.principais(dir).filter((b: Element) => !b.hasAttribute('desabilitado')).map((b: Element) => b.textContent!.trim() || b.getAttribute('texto')),
        legenda: ta?.valor,
        legendaDesabilitada: ta?.hasAttribute('desabilitado'),
        avatares: w.cartao('Arte').querySelectorAll('urbi-avatar').length,
      };
    });
  };
  try {
    await pagina.goto(`${ORIGEM}/portal_corretor/estudio`);
    await pagina.waitForTimeout(150);
    const TEXTOS = ['Textos da arte', 'Trocar as fotos', 'Enviar outra arte', 'Baixar', 'Ver a arte', 'Usar outra ferramenta'];

    // Rascunho com arte: aprovar e agendar é a principal; o "Quando" com o dia e a hora.
    let r: any = await peca(12);
    assert.equal(r.aberta, '12');
    assert.deepEqual(r.ativo, [12], 'a peça aberta fica marcada na lista');
    assert.equal(r.painel, 'direita');
    assert.deepEqual(r.cartoes, ['Arte', 'Legenda', 'Publicação']);
    assert.match(r.dir, /Casa no Lago Sul.*Espera você.*Escrita pela IA.*Story · 1 imagem/);
    assert.match(r.dir, /Imagem única · feita no Canva/);
    assert.match(r.dir, /Legenda.*#LagoSul/);
    assert.match(r.dir, /Publicação.*Quando.*Sai no Instagram @corretor\.imoveis\..*Link da peça já leva a campanha “ ?peca-12 ?” ?\./);
    assert.match(r.dir, /O story sai sem legenda: confira se o CRECI está na arte\./);
    assert.equal(r.legenda, 'Legenda do story');
    assert.equal(r.avatares, 1);
    assert.deepEqual(r.arte, TEXTOS);
    assert.deepEqual(r.publicacao, ['Copiar o link', 'Remover']);
    assert.deepEqual(r.principais, ['Aprovar e agendar']);
    for (const b of ['secundario:Abrir no Canva', 'fantasma:Copiar a descrição', 'secundario:Salvar', 'fantasma:Reescrever', 'fantasma:Copiar a legenda']) assert.ok(r.botoes.includes(b), b);
    assert.ok(!r.botoes.some((b: string) => /Mudar/.test(b)), 'rascunho não tem "Mudar o horário"');
    assert.equal(r.avisos.length, 0);

    // Sem arte: "Falta a arte", a principal é o envio; o Aprovar fica desabilitado.
    r = await peca(11);
    assert.match(r.dir, /Falta a arte\. Próximo passo: copie a descrição, gere a arte no Canva e envie aqui\./);
    assert.deepEqual(r.principais, ['Enviar a arte']);
    assert.ok(r.botoes.includes('secundario:Copiar a descrição') && r.botoes.includes('secundario:Abrir no Canva'));
    assert.ok(!r.botoes.some((b: string) => /Baixar as imagens/.test(b)));
    assert.equal(await pagina.evaluate(() => [...(window as any).direita().querySelectorAll('urbi-botao[desabilitado]')].map((b: any) => b.textContent.trim()).includes('Aprovar e agendar')), true);
    assert.equal(await pagina.evaluate(() => (window as any).direita().querySelector('urbi-seletor-arquivo')?.getAttribute('variante')), 'primario');
    assert.deepEqual(r.arte, ['Textos da arte', 'Trocar as fotos', 'Usar outra ferramenta']);

    // Agendada: sem principal; "Mudar o horário" no cartão, cancelar no menu, texto travado, sem editar.
    r = await peca(13);
    assert.deepEqual(r.principais, []);
    assert.ok(r.botoes.includes('secundario:Mudar o horário'));
    assert.match(r.dir, /Quando: \S+ \d+ \S+, \d+(:\d\d)? h/);
    assert.equal(r.legendaDesabilitada, true, 'agendada e publicada não mudam o texto');
    assert.match(r.dir, /Agendada · /);
    assert.deepEqual(r.arte, ['Baixar', 'Ver as artes']);
    assert.deepEqual(r.publicacao, ['Publiquei por fora', 'Cancelar o agendamento']);
    assert.ok(!r.botoes.some((b: string) => /Salvar|Reescrever|Abrir no/.test(b)));

    // Aprovada: agendar (ou publicar agora) é a principal; voltar a rascunho e publiquei por fora no menu.
    r = await peca(14);
    assert.deepEqual(r.principais, ['Agendar']);
    assert.deepEqual(r.publicacao, ['Publiquei por fora', 'Voltar a rascunho', 'Remover']);

    // Publicada: os contatos da peça no cartão de publicação, "Ver no Instagram" no menu, sem ação principal.
    r = await peca(20);
    assert.match(r.dir, /Publicação.*Contatos que vieram desta peça: 3 ?\. Visitas pelo link da peça: 214 ?\./);
    assert.deepEqual(r.principais, []);
    assert.deepEqual(r.publicacao, ['Ver no Instagram', 'Copiar o link']);
    assert.equal(r.legendaDesabilitada, true);

    // Com erro (aprovada) e publicando há mais de 15 minutos: o motivo e a saída à vista.
    await pagina.evaluate(() => {
      const w = window as any;
      w.PECAS[3] = { ...w.PECAS[3], estado: 'erro', erro: 'Reconecte o Instagram.' };
      w.PECAS[2] = { ...w.PECAS[2], estado: 'publicando', atualizado_em: new Date(Date.now() - 20 * 60e3).toISOString() };
      w.recarregar();
    });
    await pagina.waitForTimeout(150);
    r = await peca(14);
    assert.match(r.dir, /Reconecte o Instagram\./);
    assert.deepEqual(r.principais, ['Tentar de novo']);
    assert.ok(r.publicacao.includes('Publiquei por fora'));
    r = await peca(13);
    assert.ok(r.botoes.includes('secundario:Destravar'));
    assert.ok(r.publicacao.includes('Destravar'));
  } finally {
    await navegador.close();
  }
});

test('Estúdio no Chromium: filtro e peça ficam na URL; o ?pedido= e o ?etapa= antigos abrem; id de outra conta é "não encontrado"', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const { navegador, pagina } = await montar(pw);
  const chip = (id: string) =>
    pagina.evaluate((id: string) => (window as any).$q('pc-moldura > [slot="esquerda"] urbi-chips-atalho').dispatchEvent(new CustomEvent('urbi:chip-atalho:click', { detail: { id } })), id);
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
        frase: w.frase(),
        linhas: lista.itens.map((p: any) => { const d = document.createElement('div'); w.render(lista.render_item(p), d); return w.profundo(d); }),
        ...w.ler(),
      };
    });
    assert.equal(r.frase, '3 peças esperam você.', 'sem o resumo da rota, nenhum dos dois números (nada de zero inventado)');
    assert.deepEqual(r.ids, [11, 12, 13, 14, 20], 'a lista funciona sem a rota');
    assert.match(r.linhas[4], /3 dicas para financiar.*Publicada/, 'a peça publicada está na lista');
    assert.doesNotMatch(r.linhas.join(' '), NUMERO_DO_LINK);
    for (const id of [12, 20]) {
      await pagina.evaluate((id: number) => (window as any).abrirPeca(id), id);
      await pagina.waitForTimeout(60);
      const p = await ler(pagina);
      assert.equal(p.aberta, String(id));
      assert.doesNotMatch(p.dir, /Link da peça já leva/, `peça ${id}: sem a rota, sem o link`);
      assert.doesNotMatch(p.dir, NUMERO_DO_LINK, `peça ${id}: sem a rota, sem os números`);
      assert.match(p.dir, /Arte.*Legenda.*Publicação/);
    }
    // A rota respondeu, mas sem o número (nulo ou pela metade): também não vira zero.
    for (const numeros of [null, {}, { visitas_pagina: 214 }, { contatos: 3 }]) {
      await pagina.evaluate((numeros: unknown) => { const w = window as any; w.SEM_B5 = false; w.PECAS[4] = { ...w.PECAS[4], numeros }; w.recarregar(); }, numeros);
      await pagina.waitForTimeout(100);
      const linha = await pagina.evaluate(() => { const w = window as any; const l = w.$q('urbi-lista'); const d = document.createElement('div'); w.render(l.render_item(l.itens[4]), d); return w.profundo(d); });
      assert.match(linha, /3 dicas para financiar/);
      assert.doesNotMatch(linha, NUMERO_DO_LINK, JSON.stringify(numeros));
      const p = await ler(pagina);
      assert.equal(p.aberta, '20');
      assert.doesNotMatch(p.dir, NUMERO_DO_LINK, JSON.stringify(numeros));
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
    assert.equal(await pagina.evaluate(() => (window as any).esquerda().querySelector('urbi-botao[href="/portal_corretor/ajustes/conexoes"]') !== null), true, 'o atalho na lista');

    // Rascunho com arte, nunca conectado: aprova (sem agendar), Baixar à vista, aviso com atalho para Ajustes.
    r = await peca(12);
    assert.match(r.aviso, /O Instagram não está conectado\. Aprove a peça\. Para publicar, baixe as imagens e a legenda e publique pelo Instagram\./);
    assert.doesNotMatch(r.dir, /Publiquei por fora/, 'o item só existe depois de aprovada');
    assert.equal(r.atalho, '/portal_corretor/ajustes/conexoes');
    assert.deepEqual(r.principais, ['Aprovar']);
    assert.ok(r.botoes.includes('secundario:Baixar as imagens'));
    assert.ok(!r.botoes.some((b: string) => /Publicar|Agendar|Mudar|Aprovar e agendar/.test(b)), r.botoes.join());
    assert.match(r.dir, /Instagram não conectado\./);

    // Aprovada, sem Instagram: Baixar é a principal.
    r = await peca(14);
    assert.deepEqual(r.principais, ['Baixar as imagens']);
    assert.match(r.aviso, /O Instagram não está conectado\. Para publicar, baixe as imagens e a legenda e publique pelo Instagram; depois marque "Publiquei por fora" no menu de Publicação\./);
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
    r = await com({ usuario: 'corretor.imoveis', ultimo_erro: 'token vencido' }, true);
    assert.match(r.aviso, /Seu Instagram desconectou\./);
    assert.equal(r.atalho, '/portal_corretor/ajustes/conexoes');
    r = await com(null, false);
    assert.match(r.aviso, /Conectar depende da aprovação do app na Meta/);
    assert.equal(r.atalho, null, 'sem o app aprovado, não há para onde ir');
    r = await com({ usuario: 'corretor.imoveis', ultimo_erro: null }, true);
    assert.equal(r.aviso, null, 'conectado: nenhum aviso');
    assert.deepEqual(r.principais, ['Aprovar e agendar']);
    assert.deepEqual(r.alertas, []);
  } finally {
    await navegador.close();
  }
});

test('Estúdio no Chromium: Aprovar e agendar aprova e pede a confirmação do dia e hora; nada é agendado nem publicado sem ela', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const { navegador, pagina } = await montar(pw);
  const zerar = () => pagina.evaluate(() => { const w = window as any; w.chamadas.length = 0; w.corpos.length = 0; w.confirmacoes = []; w.avisos = []; });
  const clicar = async (texto: string) => {
    await pagina.evaluate((t: string) => (window as any).clicar((window as any).direita(), t), texto);
    await pagina.waitForTimeout(200);
  };
  const feitos = () => pagina.evaluate(() => (window as any).chamadas.filter((c: string) => c.startsWith('POST')));
  const confirmacoes = () => pagina.evaluate(() => ((window as any).confirmacoes ?? []).map((c: any[]) => c[0]));
  try {
    await pagina.goto(`${ORIGEM}/portal_corretor/estudio?item=12`);
    await pagina.waitForTimeout(150);
    const amanha = await pagina.evaluate(() => (window as any).direita().querySelector('urbi-input-data-hora').valor);
    assert.match(amanha as string, /T09:00$/, 'o padrão é amanhã às 9 h, como o formulário de antes');

    // Recusou a confirmação: aprovada, nada agendado nem publicado.
    await pagina.evaluate(() => ((window as any).CONFIRMA = false));
    await zerar();
    await clicar('Aprovar e agendar');
    assert.deepEqual(await feitos(), ['POST /estudio/pecas/12/aprovar']);
    assert.deepEqual(await confirmacoes(), ['Agendar no Instagram']);

    // Confirmou: agenda o dia e a hora escolhidos; clique duplo não agenda duas vezes.
    await pagina.evaluate(() => {
      const w = window as any;
      w.CONFIRMA = true;
      w.ESCOLHIDO = `${new Date(Date.now() + 12 * 86400e3).toLocaleDateString('sv-SE')}T18:30`;
      w.direita().querySelector('urbi-input-data-hora').dispatchEvent(new CustomEvent('urbi:input-data-hora-change', { detail: { valor: w.ESCOLHIDO } }));
    });
    await zerar();
    await pagina.evaluate(() => { const w = window as any; w.clicar(w.direita(), 'Aprovar e agendar'); w.clicar(w.direita(), 'Aprovar e agendar'); });
    await pagina.waitForTimeout(250);
    assert.deepEqual(await feitos(), ['POST /estudio/pecas/12/aprovar', 'POST /estudio/pecas/12/agendar']);
    const quando = await pagina.evaluate(() => (window as any).corpos.find((c: any[]) => /agendar$/.test(c[1]))[2].quando);
    assert.equal(quando, await pagina.evaluate(() => new Date((window as any).ESCOLHIDO).toISOString()));

    // "Agora": aprova e publica só com a confirmação de publicar.
    await pagina.evaluate(() => (window as any).direita().querySelector('urbi-chips-atalho').dispatchEvent(new CustomEvent('urbi:chip-atalho:click', { detail: { id: 'agora' } })));
    await pagina.waitForTimeout(60);
    await zerar();
    await pagina.evaluate(() => ((window as any).CONFIRMA = false));
    await clicar('Aprovar e publicar');
    assert.deepEqual(await feitos(), ['POST /estudio/pecas/12/aprovar']);
    assert.deepEqual(await confirmacoes(), ['Publicar agora']);

    // Aprovada, "Agora": "Publicar agora" confirma e publica; o segundo clique não publica de novo.
    await pagina.evaluate(() => { const w = window as any; w.CONFIRMA = true; w.abrirPeca(14); });
    await pagina.waitForTimeout(80);
    await pagina.evaluate(() => (window as any).direita().querySelector('urbi-chips-atalho').dispatchEvent(new CustomEvent('urbi:chip-atalho:click', { detail: { id: 'agora' } })));
    await pagina.waitForTimeout(60);
    await zerar();
    await pagina.evaluate(() => { const w = window as any; w.clicar(w.direita(), 'Publicar agora'); w.clicar(w.direita(), 'Publicar agora'); });
    await pagina.waitForTimeout(250);
    assert.deepEqual(await feitos(), ['POST /estudio/pecas/14/publicar']);

    // Sem Instagram conectado: aprova e só. Nenhuma escolha de quando.
    await pagina.evaluate(() => { const w = window as any; w.IG = null; w.abrirPeca(12); w.recarregar(); });
    await pagina.waitForTimeout(150);
    await zerar();
    assert.equal(await pagina.evaluate(() => (window as any).direita().querySelector('urbi-input-data-hora')), null);
    await clicar('Aprovar');
    assert.deepEqual(await feitos(), ['POST /estudio/pecas/12/aprovar']);
    assert.deepEqual(await confirmacoes(), []);
    assert.deepEqual(await pagina.evaluate(() => (window as any).avisos), ['Peça aprovada.']);
  } finally {
    await navegador.close();
  }
});

test('Estúdio no Chromium: a pendência de checarPeca desabilita o Aprovar e aparece com o atalho; o CRECI é só aviso', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const { navegador, pagina } = await montar(pw);
  const ler12 = async (checagem: unknown) => {
    await pagina.evaluate((c: unknown) => { const w = window as any; w.CHECAGEM = c; w.recarregar(); }, checagem);
    await pagina.waitForTimeout(200);
    return pagina.evaluate(() => {
      const w = window as any;
      const b = [...w.direita().querySelectorAll('urbi-botao')].find((x: any) => x.textContent.trim() === 'Aprovar e agendar') as Element;
      const conf = w.direita().querySelector('pc-peca-conferencias');
      return { desabilitado: b.hasAttribute('desabilitado'), texto: w.profundo(conf), atalhos: [...conf.shadowRoot.querySelectorAll('urbi-botao')].map((x: any) => x.getAttribute('href')) };
    });
  };
  try {
    await pagina.goto(`${ORIGEM}/portal_corretor/estudio?item=12`);
    await pagina.waitForTimeout(150);
    const AUTORIZACAO = 'O imóvel precisa de autorização de venda vigente para ser anunciado.';
    const CRECI = 'Adicione seu CRECI ao perfil para que ele apareça nos anúncios';
    let r: any = await ler12({ ok: false, pendencias: [AUTORIZACAO], avisos: [] });
    assert.equal(r.desabilitado, true);
    assert.match(r.texto, /autorização de venda vigente/);
    assert.deepEqual(r.atalhos, ['/portal_corretor/imoveis/5']);
    r = await ler12({ ok: true, pendencias: [], avisos: [CRECI] });
    assert.equal(r.desabilitado, false, 'CRECI nunca bloqueia (D-93)');
    assert.match(r.texto, /Adicione seu CRECI/);
    assert.deepEqual(r.atalhos, ['/portal_corretor/ajustes/conta']);
    r = await ler12({ ok: true, pendencias: [], avisos: [] });
    assert.equal(r.desabilitado, false);
    assert.match(r.texto, /CRECI e autorização de venda conferidos/);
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
    const salvar = () => pagina.evaluate(() => { const b = [...(window as any).direita().querySelectorAll('urbi-botao')].find((x: any) => x.textContent.trim() === 'Salvar') as Element; return !b.hasAttribute('desabilitado'); });
    assert.equal(await salvar(), false, 'sem edição, "Salvar" desabilitado');
    await digitar('Nova legenda do story');
    await pagina.waitForTimeout(60);
    assert.equal(await salvar(), true);
    // Descartar: volta ao texto da peça e o botão some.
    await pagina.evaluate(() => (window as any).clicar((window as any).direita(), 'Descartar'));
    await pagina.waitForTimeout(60);
    assert.equal(await salvar(), false);
    assert.equal(await pagina.evaluate(() => (window as any).direita().querySelector('urbi-textarea[label="Legenda"]').valor), 'Legenda do story');
    // Salvar: PATCH só com a legenda.
    await digitar('Nova legenda do story');
    await pagina.waitForTimeout(60);
    await pagina.evaluate(() => (window as any).clicar((window as any).direita(), 'Salvar'));
    await pagina.waitForTimeout(150);
    const r: any = await pagina.evaluate(() => ({ corpos: (window as any).corpos.filter((c: any[]) => c[0] === 'PATCH'), avisos: (window as any).avisos }));
    assert.deepEqual(r.corpos, [['PATCH', '/estudio/pecas/12', { legenda: 'Nova legenda do story' }]]);
    assert.deepEqual(r.avisos, ['Legenda salva.']);

    // Voltar ao texto da peça apaga o rascunho (nada de "Salvar" para um texto igual ao salvo).
    await pagina.evaluate(() => { (window as any).PECAS[1].legenda = 'Nova legenda do story'; (window as any).recarregar(); });
    await pagina.waitForTimeout(100);
    await digitar('outra');
    await pagina.waitForTimeout(40);
    assert.equal(await salvar(), true);
    await digitar('Nova legenda do story');
    await pagina.waitForTimeout(40);
    assert.equal(await salvar(), false, 'texto igual ao da peça: sem rascunho');
    assert.ok(!(await botoes()).some((b: string) => /Descartar/.test(b)));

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
    await pagina.evaluate(() => { (window as any).CRIAR = true; (window as any).novaDoCabecalho(); });
    await pagina.waitForTimeout(150);
    let r: any = await foco();
    assert.match(r.dir, /Nova peça.*Sobre o quê.*Um imóvel|Nova peça.*Sobre o quê/);
    assert.match(r.dir, /Formato.*O que destacar \(opcional\).*Você monta a arte no Canva, ou em outra ferramenta, e envia aqui\. Nada é publicado sem a sua aprovação\./);
    assert.ok(r.botoes.includes('primario:Preparar a peça'));
    assert.equal(r.painel, 'direita', 'com a peça aberta o celular abre no foco');
    const campos: any = await pagina.evaluate(async () => {
      const w = window as any;
      const seletor = w.direita().querySelector('urbi-seletor-objeto');
      const fileiras = [...w.direita().querySelectorAll('urbi-chips-atalho')] as any[];
      return {
        achados: await seletor.buscar('lago'),
        nenhum: await seletor.buscar('zzz'),
        todos: (await seletor.buscar('')).length,
        sobre: fileiras[0].opcoes.map((o: any) => o.rotulo),
        formatos: fileiras[1].opcoes.map((o: any) => o.rotulo),
        padrao: fileiras[1].getAttribute('ativo'),
        obrigatorio: seletor.hasAttribute('obrigatorio'),
      };
    });
    assert.deepEqual(campos.achados, [{ id: 5, id_legivel: 'IM-0005 · Casa' }]);
    assert.deepEqual(campos.nenhum, []);
    assert.equal(campos.todos, 2);
    assert.deepEqual(campos.sobre, ['Um imóvel', 'Um tema livre']);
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
      d.querySelector('urbi-chips-atalho[data-campo="formato"]').dispatchEvent(new CustomEvent('urbi:chip-atalho:click', { detail: { id: 'carrossel' } }));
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
      w.novaDoCabecalho();
    });
    await pagina.waitForTimeout(150);
    await pagina.evaluate(() => {
      const w = window as any;
      w.preencherNova({ imovel: 6, destaque: 'vista livre' });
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
    await pagina.evaluate(() => (window as any).novaDoCabecalho());
    await pagina.waitForTimeout(150);
    let r = await ler(pagina);
    assert.match(r.dir, /Nenhum imóvel ativo ou reservado.*Cadastre um imóvel, ou escolha "Um tema livre" acima\./);
    const principais = () => pagina.evaluate(() => (window as any).principais((window as any).direita()).map((b: Element) => b.textContent!.trim()));
    assert.deepEqual(await principais(), ['Novo imóvel'], 'um botão principal só (O33)');
    assert.equal(await pagina.evaluate(() => [...(window as any).direita().querySelectorAll('urbi-botao')].find((x: any) => x.textContent.trim() === 'Preparar a peça')!.hasAttribute('desabilitado')), true);
    assert.equal(await pagina.evaluate(() => (window as any).chamadas.filter((c: string) => c.startsWith('POST')).length), 0);
    const sobre = async (id: string) => { await pagina.evaluate((id: string) => (window as any).$q('urbi-chips-atalho[data-campo="sobre"]').dispatchEvent(new CustomEvent('urbi:chip-atalho:click', { detail: { id } })), id); await pagina.waitForTimeout(60); };
    await sobre('tema');
    assert.deepEqual(await principais(), ['Preparar a peça'], 'o tema livre não depende de imóvel');
    await sobre('imovel');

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
      w.novaDoCabecalho();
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
    await pagina.evaluate(() => (window as any).novaDoCabecalho());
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
  assert.equal(await m.pagina.evaluate(() => (window as any).$q('pc-moldura')), null, 'sem contexto a tela não é desenhada');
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
    assert.equal(await pagina.evaluate(() => (window as any).$q('pc-moldura')), null, 'nada da moldura de A fica');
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
        assert.equal(await pagina.evaluate(() => (window as any).$q('pc-moldura')), null, `${linha}: sem a moldura do Estúdio`);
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
      w.escolher(w.div, 'Baixar');
      await new Promise((ok) => setTimeout(ok, 150));
      w.render(w.pecaView(w.peca), w.div);
      return { avisos: w.avisos.slice(), links: [...w.div.querySelectorAll('urbi-botao[variante="texto"]')].map((b: Element) => b.textContent!.trim()) };
    });
    await pagina.waitForTimeout(500);
    assert.deepEqual(baixados.map((b) => b.nome).sort(), ['IM-0005-carrossel-1.jpg', 'IM-0005-carrossel-2.png', 'IM-0005-carrossel-3.jpg', 'legenda.txt']);
    const fs = await import('node:fs/promises');
    const legenda = baixados.find((b) => b.nome === 'legenda.txt')!;
    assert.equal(await fs.readFile((await legenda.caminho)!, 'utf8'), 'Apartamento de 3 quartos no Sudoeste.\n\n#Sudoeste #ApartamentoBrasilia');
    assert.match(r.avisos.at(-1), /^Baixamos 3 imagens e a legenda\. Publicou pelo Instagram\? Marque "Publiquei por fora" no menu de Publicação\.$/);
    assert.deepEqual(r.links, ['Baixar imagem 1', 'Baixar imagem 2', 'Baixar imagem 3', 'Baixar legenda'], 'os links um a um, se o navegador bloqueou algum');
  } finally {
    await navegador.close();
  }
});

test('Estúdio no Chromium: no celular a peça é página, o Voltar do cabeçalho guarda o filtro; nada de style= na tela', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const { navegador, pagina } = await montar(pw);
  try {
    await pagina.setViewportSize({ width: 390, height: 844 });
    await pagina.goto(`${ORIGEM}/portal_corretor/estudio?filtro=esperam`);
    await pagina.waitForTimeout(150);
    const ver = () =>
      pagina.evaluate(() => {
        const w = window as any;
        const c = w.estudio.cabecalho();
        return { listas: w.$qa('urbi-lista').length, cartoes: w.$qa('urbi-card').map((x: any) => x.getAttribute('titulo')).filter(Boolean), comStyle: w.$qa('[style]').filter((x: any) => x.localName.startsWith('urbi-')).length, titulo: c.titulo, voltar: c.voltar?.sub ?? null };
      });
    const lista: any = await ver();
    assert.equal(lista.listas, 1);
    assert.equal(lista.titulo, 'Estúdio');
    assert.equal(lista.voltar, null);
    await pagina.evaluate(() => (window as any).estudio.abrirPeca(12));
    await pagina.waitForTimeout(150);
    const peca: any = await ver();
    assert.equal(peca.listas, 0, 'a lista não divide a tela com a peça');
    assert.deepEqual(peca.cartoes, ['Arte', 'Legenda', 'Publicação']);
    assert.equal(peca.titulo, 'Casa no Lago Sul');
    assert.equal(peca.voltar, '/estudio?filtro=esperam');
    assert.equal(peca.comStyle, 0);
  } finally {
    await navegador.close();
  }
});

// ---------- Revisão do PR #486: a peça certa, o fuso da conta e o Voltar sem perder nada ----------

/** O campo de dia e hora como o de verdade: o valor entra por atributo ou propriedade, e digitar muda o que ele mostra. */
const CAMPO_DE_VERDADE = () => {
  customElements.define('urbi-input-data-hora', class extends HTMLElement {
    static observedAttributes = ['valor'];
    v = '';
    attributeChangedCallback(_n: string, _a: string, v: string) { this.v = v ?? ''; }
    get valor() { return this.v; }
    set valor(v: string) { this.v = v; }
  });
  const w = window as any;
  w.campo = () => w.$q('urbi-input-data-hora');
  w.digitar = (v: string) => {
    w.campo().v = v;
    w.campo().dispatchEvent(new CustomEvent('urbi:input-data-hora-change', { detail: { valor: v } }));
  };
};
const MAIS_UMA = () => {
  const w = window as any;
  w.PECAS.push({ ...w.PECAS[1], id: 15, titulo: 'Lote na Reserva' });
  w.recarregar();
};
const POSTS = (p: any) => p.evaluate(() => (window as any).chamadas.filter((c: string) => c.startsWith('POST')));
/** Clica num botão da tela inteira (no celular não há colunas). */
const tocar = async (p: any, texto: string) => {
  await p.evaluate((t: string) => (window as any).clicar((window as any).app.shadowRoot, t), texto);
  await p.waitForTimeout(150);
};
const voltar = async (p: any) => {
  await p.evaluate(() => (window as any).cabecalho().querySelector('[slot="voltar"]').dispatchEvent(new CustomEvent('urbi:voltar', { cancelable: true })));
  await p.waitForTimeout(120);
};

test('Estúdio no Chromium: a conferência só vale para a peça e a leitura pedidas (B1)', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const { navegador, pagina } = await montar(pw);
  const abrir = async (id: number) => { await pagina.evaluate((id: number) => (window as any).abrirPeca(id), id); await pagina.waitForTimeout(60); };
  /** Responde a última leitura pendente da peça. */
  const responder = async (id: number, como: string[] | 'falha', qual = -1) => {
    await pagina.evaluate(([id, como, qual]: [number, string[] | 'falha', number]) => {
      const l = (window as any).leituras.filter((x: any) => x.id === id).at(qual);
      como === 'falha' ? l.falhar() : l.dar(como);
    }, [id, como, qual]);
    await pagina.waitForTimeout(60);
  };
  const tela = () => pagina.evaluate(() => {
    const w = window as any;
    return { texto: w.profundo(w.$q('pc-peca-conferencias')), pai: Object.fromEntries(Object.entries(w.estudio.checagens).map(([k, v]: [string, any]) => [k, v && v.pendencias])), trava: [...w.direita().querySelectorAll('urbi-botao')].find((b: any) => b.textContent.trim() === 'Aprovar e agendar').hasAttribute('desabilitado') };
  });
  try {
    await pagina.goto(`${ORIGEM}/portal_corretor/estudio`);
    await pagina.waitForTimeout(150);
    await pagina.evaluate(MAIS_UMA);
    await pagina.evaluate(() => ((window as any).SEGURAR_CHECAGEM = true));
    await pagina.waitForTimeout(100);

    // Pede A, troca para B, chega B, chega A: fica B, na tela e no que o Aprovar sabe.
    await abrir(12);
    await abrir(15);
    await responder(15, []);
    await responder(12, ['PENDÊNCIA DE A']);
    let r: any = await tela();
    assert.match(r.texto, /conferidos/);
    assert.deepEqual([r.pai, r.trava], [{ 15: [] }, false]);

    // Pede A, troca para B, chega A, chega B: A nunca aparece em B (nem o que B já mostrava aparece em A).
    await abrir(12);
    assert.equal((await tela()).texto, '', 'a conferência da peça anterior sai na troca');
    await abrir(15);
    await responder(12, ['PENDÊNCIA DE A']);
    assert.equal((await tela()).texto, '');
    await responder(15, ['PENDÊNCIA DE B']);
    r = await tela();
    assert.match(r.texto, /PENDÊNCIA DE B/);
    assert.deepEqual([r.pai, r.trava], [{ 15: ['PENDÊNCIA DE B'] }, true]);

    // Falha de A que chega em B: B não muda.
    await abrir(12);
    await abrir(15);
    await responder(15, ['PENDÊNCIA DE B']);
    await responder(12, 'falha');
    r = await tela();
    assert.match(r.texto, /PENDÊNCIA DE B/);
    assert.deepEqual([r.pai, r.trava], [{ 15: ['PENDÊNCIA DE B'] }, true]);

    // Duas leituras da mesma peça: a mais velha, que chega por último, não vale.
    await pagina.evaluate(() => (window as any).recarregar());
    await pagina.waitForTimeout(80);
    await pagina.evaluate(() => (window as any).recarregar());
    await pagina.waitForTimeout(80);
    await responder(15, []);
    await responder(15, ['VELHA'], -2);
    r = await tela();
    assert.match(r.texto, /conferidos/);
    assert.deepEqual([r.pai, r.trava], [{ 15: [] }, false]);
  } finally {
    await navegador.close();
  }
});

test('Estúdio no Chromium: "Dia e hora" mostra sempre o que será gravado para a peça aberta (B2)', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const { navegador, pagina } = await montar(pw);
  const campo = () => pagina.evaluate(() => (window as any).campo()?.valor ?? null);
  const abrir = async (id: number) => { await pagina.evaluate((id: number) => (window as any).abrirPeca(id), id); await pagina.waitForTimeout(80); };
  const chip = async (id: string) => {
    await pagina.evaluate((id: string) => (window as any).cartao('Publicação').querySelector('urbi-chips-atalho').dispatchEvent(new CustomEvent('urbi:chip-atalho:click', { detail: { id } })), id);
    await pagina.waitForTimeout(60);
  };
  try {
    await pagina.addInitScript(CAMPO_DE_VERDADE);
    await pagina.clock.install({ time: new Date('2026-12-22T15:00:00') });
    await pagina.goto(`${ORIGEM}/portal_corretor/estudio?item=12`);
    await pagina.waitForTimeout(150);
    await pagina.evaluate(MAIS_UMA);
    await pagina.waitForTimeout(100);
    const sugestao = await campo();
    assert.equal(sugestao, '2026-12-23T09:00');
    await pagina.evaluate(() => (window as any).digitar('2026-12-30T18:30'));
    await abrir(15);
    assert.equal(await campo(), sugestao, 'B mostra a sugestão de B, não a data de A');
    await chip('agora');
    assert.equal(await campo(), null);
    await chip('agendar');
    assert.equal(await campo(), sugestao);
    await abrir(12);
    assert.equal(await campo(), '2026-12-30T18:30', 'de volta a A, a data de A');
    await chip('agora');
    await chip('agendar');
    assert.equal(await campo(), '2026-12-30T18:30');
    await abrir(15);
    // A noite vira com a peça aberta: grava-se o que está no campo.
    await pagina.clock.setSystemTime(new Date('2026-12-23T00:10:00'));
    await tocar(pagina, 'Aprovar e agendar');
    const gravados = await pagina.evaluate(() => (window as any).corpos.filter((c: any[]) => /agendar$/.test(c[1])));
    assert.deepEqual(gravados, [['POST', '/estudio/pecas/15/agendar', { quando: await pagina.evaluate((s: string) => new Date(s).toISOString(), sugestao) }]]);
  } finally {
    await navegador.close();
  }
});

test('Estúdio no Chromium: no celular, o Voltar fecha a peça sem interromper o que está em voo nem empilhar histórico (B3)', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const { navegador, pagina } = await montar(pw, { viewport: { width: 390, height: 500 } });
  const abrir = async (id: number) => { await pagina.evaluate((id: number) => (window as any).estudio.abrirPeca(id), id); await pagina.waitForTimeout(80); };
  try {
    // A lista desenha as linhas de verdade (o primitivo não está registrado no teste), altas o bastante para rolar.
    await pagina.addInitScript(() => {
      customElements.define('urbi-lista', class extends HTMLElement {
        connectedCallback() {
          queueMicrotask(() => {
            for (const p of (this as any).itens) {
              const d = document.createElement('div');
              d.style.height = '400px';
              this.append(d);
              (window as any).render((this as any).render_item(p), d);
            }
          });
        }
      });
    });
    await pagina.goto(`${ORIGEM}/portal_corretor/corretores`);
    await pagina.waitForTimeout(80);
    await pagina.evaluate(() => (window as any).abrirEstudio('/estudio?filtro=esperam'));
    await pagina.waitForTimeout(200);
    const historico = await pagina.evaluate(() => history.length);

    // Aprovar em voo: volta à lista, e a aprovação termina com a confirmação e o aviso.
    await pagina.evaluate(() => { const w = window as any; document.scrollingElement!.scrollTop = 333; w.SEGURAR_APROVAR_OK = true; w.instancia = w.estudio; });
    await abrir(12);
    assert.equal(await pagina.evaluate(() => (window as any).cabecalho().querySelector('[slot="voltar"]').getAttribute('href')), '/portal_corretor/estudio?filtro=esperam', 'o endereço segue no link, para outra aba');
    await tocar(pagina, 'Aprovar e agendar');
    await voltar(pagina);
    assert.deepEqual(await pagina.evaluate(() => [location.search, (window as any).$qa('urbi-lista').length, document.scrollingElement!.scrollTop]), ['?filtro=esperam', 1, 333], 'filtro e rolagem onde estavam');
    await pagina.evaluate(() => (window as any).aprovacoes[0]());
    await pagina.waitForTimeout(150);
    assert.deepEqual(await POSTS(pagina), ['POST /estudio/pecas/12/aprovar', 'POST /estudio/pecas/12/agendar']);
    assert.deepEqual(await pagina.evaluate(() => (window as any).avisos), ['Peça aprovada.', 'Peça agendada.']);

    // O erro também aparece: a arte que o servidor recusa depois do Voltar.
    await pagina.evaluate(() => { const w = window as any; w.SEGURAR_ARTE = true; const original = w.urbiVerso.api; w.urbiVerso.api = (rota: string, o: any) => (rota.includes('/__upload') ? Promise.resolve({ upload_id: 1 }) : original(rota, o)); w.avisos = []; });
    await abrir(11);
    await pagina.evaluate(() => (window as any).$q('urbi-seletor-arquivo').dispatchEvent(new CustomEvent('urbi:seletor-arquivo-change', { detail: { arquivos: [new File(['x'], 'a.png', { type: 'image/png' })] } })));
    await pagina.waitForTimeout(150);
    assert.equal(await pagina.evaluate(() => !!(window as any).arte), true, 'o envio está em voo');
    await voltar(pagina);
    await pagina.evaluate(() => (window as any).arte.falhar());
    await pagina.waitForTimeout(120);
    assert.deepEqual(await pagina.evaluate(() => (window as any).alertas), ['Não foi possível enviar']);

    // Criação em voo: sai pelo Voltar e volta pelo ⋯ e pelo Criar; ela segue, com o digitado, e não se pede outra.
    await pagina.evaluate(() => { const w = window as any; w.chamadas.length = 0; w.avisos = []; w.SEGURAR_CRIAR = true; void w.criarNova({ destaque: 'a varanda' }); });
    await pagina.waitForTimeout(150);
    await voltar(pagina);
    assert.equal(await pagina.evaluate(() => (window as any).$qa('urbi-lista').length), 1);
    await pagina.evaluate(() => (window as any).novaDoCabecalho());
    await pagina.waitForTimeout(80);
    const nova = () => pagina.evaluate(() => {
      const w = window as any;
      const b = w.$qa('urbi-botao').find((x: any) => x.textContent.trim() === 'Preparar a peça');
      return { trava: b?.hasAttribute('desabilitado'), andamento: /Escrevendo os textos/.test(w.profundo(w.app.shadowRoot)), destaque: w.$q('urbi-textarea')?.valor, imovel: [w.$q('urbi-seletor-objeto')?.valor, w.$q('urbi-seletor-objeto')?.rotuloValor] };
    });
    const CASA = [5, 'IM-0005 · Casa'];
    assert.deepEqual(await nova(), { trava: true, andamento: true, destaque: 'a varanda', imovel: CASA });
    await voltar(pagina);
    await pagina.evaluate(() => (window as any).abrirEstudio('/estudio?criar=post'));
    await pagina.waitForTimeout(200);
    assert.deepEqual(await nova(), { trava: true, andamento: true, destaque: 'a varanda', imovel: CASA }, 'pelo Criar é a mesma instância');
    await tocar(pagina, 'Preparar a peça');
    await voltar(pagina);
    assert.deepEqual(await POSTS(pagina), ['POST /estudio/pedido'], 'uma criação só');
    await pagina.evaluate(() => (window as any).criacoes[0]());
    await pagina.waitForTimeout(200);
    assert.match(await pagina.evaluate(() => (window as any).avisos.at(-1)), /^1 peça\(s\) criada\(s\)/);

    // A criação que falha depois do Voltar avisa, e o digitado espera na Nova peça.
    await pagina.evaluate(() => {
      const w = window as any;
      const original = w.urbiVerso.api;
      w.urbiVerso.api = (rota: string, o: any) => (rota === '/estudio/pedido' ? new Promise((_, erro) => (w.recusar = () => erro(Object.assign(new Error('Imóvel não encontrado.'), { status: 422, codigo: 'DADOS_INVALIDOS' })))) : original(rota, o));
      w.avisos = [];
      void w.criarNova({ destaque: 'vista livre' });
    });
    await pagina.waitForTimeout(150);
    await voltar(pagina);
    await pagina.evaluate(() => (window as any).recusar());
    await pagina.waitForTimeout(100);
    assert.deepEqual(await pagina.evaluate(() => (window as any).avisos), ['Imóvel não encontrado.']);
    await pagina.evaluate(() => (window as any).novaDoCabecalho());
    await pagina.waitForTimeout(80);
    assert.deepEqual(await nova(), { trava: false, andamento: false, destaque: 'vista livre', imovel: CASA });
    await voltar(pagina);

    assert.equal(await pagina.evaluate(() => (window as any).estudio === (window as any).instancia), true, 'uma instância do começo ao fim');
    assert.equal(await pagina.evaluate(() => history.length), historico + 1, 'só o "Novo post" navegou: nenhum Voltar empilhou uma peça para o voltar do aparelho reabrir');
  } finally {
    await navegador.close();
  }
});

test('Estúdio no Chromium: dia e hora no fuso da conta, com o navegador em outro, também quando ele chega depois (B5)', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const { navegador, pagina } = await montar(pw, { timezoneId: 'Asia/Tokyo' });
  const campo = () => pagina.evaluate(() => (window as any).campo()?.valor ?? null);
  const linha = (id: number) => pagina.evaluate((id: number) => { const w = window as any; const l = w.$q('urbi-lista'); const d = document.createElement('div'); w.render(l.render_item(l.itens.find((p: any) => p.id === id)), d); return w.profundo(d); }, id);
  try {
    await pagina.addInitScript(CAMPO_DE_VERDADE);
    await pagina.addInitScript(() => { (window as any).CONTA_FUSO = 'America/Sao_Paulo'; (window as any).SEGURAR_CONTA = true; });
    // 22h30 de 22/12 em São Paulo; em Tóquio já são 10h30 do dia 23.
    await pagina.clock.install({ time: new Date('2026-12-23T01:30:00Z') });
    await pagina.goto(`${ORIGEM}/portal_corretor/estudio?item=12`);
    await pagina.waitForTimeout(150);
    await pagina.evaluate(() => {
      const w = window as any;
      w.PECAS[2] = { ...w.PECAS[2], agendada_para: '2026-12-25T01:30:00Z' };
      w.PECAS[4] = { ...w.PECAS[4], publicada_em: '2026-12-21T01:30:00Z' };
      w.recarregar();
    });
    await pagina.waitForTimeout(150);
    assert.equal(await campo(), '2026-12-24T09:00', 'sem o fuso lido, o do navegador');
    await pagina.evaluate(() => (window as any).liberarConta());
    await pagina.waitForTimeout(150);
    assert.equal(await campo(), '2026-12-23T09:00', 'o fuso chegou: amanhã é o da conta');
    assert.match(await linha(13), /Agendada · qui 24 dez, 22:30 h/);
    assert.match(await linha(20), /Publicada · 20 dez/);

    // Grava o que o campo mostra, lido no fuso da conta, e a confirmação diz o mesmo.
    await tocar(pagina, 'Aprovar e agendar');
    const gravado = () => pagina.evaluate(() => (window as any).corpos.filter((c: any[]) => /agendar$/.test(c[1])).at(-1));
    assert.deepEqual(await gravado(), ['POST', '/estudio/pecas/12/agendar', { quando: '2026-12-23T12:00:00.000Z' }]);
    assert.match(await pagina.evaluate(() => (window as any).perguntas.at(-1)), /para qua 23 dez, 9 h\./);

    // A agendada e a publicada, no cartão; e o novo horário parte do atual, no mesmo fuso.
    await pagina.evaluate(() => (window as any).abrirPeca(20));
    await pagina.waitForTimeout(80);
    assert.match((await ler(pagina)).dir, /Quando: 20 dez/);
    await pagina.evaluate(() => (window as any).abrirPeca(13));
    await pagina.waitForTimeout(80);
    assert.match((await ler(pagina)).dir, /Quando: qui 24 dez, 22:30 h/);
    await tocar(pagina, 'Mudar o horário');
    assert.equal(await campo(), '2026-12-24T22:30');
    await pagina.evaluate(() => (window as any).digitar('2026-12-26T23:15'));
    await tocar(pagina, 'Agendar no novo horário');
    assert.deepEqual(await gravado(), ['POST', '/estudio/pecas/13/agendar', { quando: '2026-12-27T02:15:00.000Z' }]);
    assert.match(await pagina.evaluate(() => (window as any).perguntas.at(-1)), /“Apartamento no Sudoeste” passa de qui 24 dez, 22:30 h para sáb 26 dez, 23:15 h\./);
  } finally {
    await navegador.close();
  }
});

test('Estúdio no Chromium: horário que o servidor recusaria não aprova, não cancela nem pergunta; o motivo fica no campo (O6)', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const { navegador, pagina } = await montar(pw);
  const daqui = (min: number) => pagina.evaluate((min: number) => new Date(Date.now() + min * 60e3).toLocaleString('sv-SE').slice(0, 16).replace(' ', 'T'), min);
  const erro = () => pagina.evaluate(() => (window as any).campo().getAttribute('erro'));
  try {
    await pagina.addInitScript(CAMPO_DE_VERDADE);
    await pagina.goto(`${ORIGEM}/portal_corretor/estudio?item=12`);
    await pagina.waitForTimeout(150);
    assert.equal(await erro(), '');
    const casos: [string, RegExp][] = [[await daqui(-60), /5 minutos/], [await daqui(91 * 24 * 60), /90 dias/], ['', /Escolha o dia e a hora/]];
    for (const [id, botao] of [[12, 'Aprovar e agendar'], [14, 'Agendar'], [13, 'Agendar no novo horário']] as const) {
      await pagina.evaluate((id: number) => (window as any).abrirPeca(id), id);
      await pagina.waitForTimeout(80);
      if (id === 13) await tocar(pagina, 'Mudar o horário');
      for (const [valor, motivo] of casos) {
        await pagina.evaluate((v: string) => (window as any).digitar(v), valor);
        await pagina.waitForTimeout(40);
        assert.match(await erro(), motivo, `${botao}: ${valor || 'vazio'}`);
        await tocar(pagina, botao);
        assert.match(await erro(), motivo);
      }
    }
    assert.deepEqual(await POSTS(pagina), []);
    assert.deepEqual(await pagina.evaluate(() => (window as any).confirmacoes ?? []), []);
    // Desistir da mudança: o agendamento segue como estava.
    await tocar(pagina, 'Manter o horário atual');
    assert.equal(await pagina.evaluate(() => (window as any).campo()), null);
    assert.deepEqual(await POSTS(pagina), []);
  } finally {
    await navegador.close();
  }
});

test('Estúdio no Chromium: a confirmação diz qual peça é, mesmo com outra aberta; legenda por salvar é avisada antes (O8, O9)', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const { navegador, pagina } = await montar(pw);
  const perguntas = () => pagina.evaluate(() => (window as any).perguntas.splice(0));
  try {
    await pagina.goto(`${ORIGEM}/portal_corretor/estudio?item=12`);
    await pagina.waitForTimeout(150);
    await pagina.evaluate(() => { const w = window as any; w.perguntas = []; w.SEGURAR_APROVAR_OK = true; });
    await tocar(pagina, 'Aprovar e agendar');
    await pagina.evaluate(() => (window as any).abrirPeca(14));
    await pagina.waitForTimeout(60);
    await pagina.evaluate(() => { const w = window as any; w.SEGURAR_APROVAR_OK = false; w.aprovacoes[0](); });
    await pagina.waitForTimeout(200);
    let p = await perguntas();
    assert.equal(p.length, 1);
    assert.match(p[0], /^Agendar no Instagram: “Casa no Lago Sul” para /);
    assert.deepEqual(await POSTS(pagina), ['POST /estudio/pecas/12/aprovar', 'POST /estudio/pecas/12/agendar']);

    // Publicar agora: a pergunta também nomeia.
    await pagina.evaluate(() => (window as any).cartao('Publicação').querySelector('urbi-chips-atalho').dispatchEvent(new CustomEvent('urbi:chip-atalho:click', { detail: { id: 'agora' } })));
    await pagina.waitForTimeout(60);
    await tocar(pagina, 'Publicar agora');
    p = await perguntas();
    assert.match(p[0], /^Publicar agora: “Cobertura no Noroeste” vai para o Instagram/);

    // Legenda por salvar: recusou, nada é enviado; aceitou, segue, e a pergunta vem uma vez só.
    const editar = (valor: string) => pagina.evaluate((valor: string) => (window as any).direita().querySelector('urbi-textarea[label="Legenda"]').dispatchEvent(new CustomEvent('urbi:input-change', { detail: { valor } })), valor);
    for (const [id, botao, enviados] of [[12, 'Aprovar e agendar', ['aprovar', 'agendar']], [14, 'Publicar agora', ['publicar']]] as const) {
      await pagina.evaluate((id: number) => (window as any).abrirPeca(id), id);
      await pagina.waitForTimeout(60);
      await editar('Texto novo');
      await pagina.evaluate(() => { const w = window as any; w.chamadas.length = 0; w.CONFIRMA = false; });
      await tocar(pagina, botao);
      assert.deepEqual(await POSTS(pagina), [], 'recusou: nada é enviado');
      p = await perguntas();
      assert.equal(p.length, 1);
      assert.match(p[0], /^Legenda não salva: Você mudou a legenda de “/);
      await pagina.evaluate(() => ((window as any).CONFIRMA = true));
      await tocar(pagina, botao);
      assert.deepEqual(await POSTS(pagina), enviados.map((e) => `POST /estudio/pecas/${id}/${e}`));
      assert.equal((await perguntas()).filter((x: string) => x.startsWith('Legenda não salva')).length, 1);
    }
  } finally {
    await navegador.close();
  }
});

test('Estúdio no Chromium: as fotos que não vieram mostram o erro e "Tentar de novo", nunca o carregando preso (O1)', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const { navegador, pagina } = await montar(pw);
  const arte = () => pagina.evaluate(() => { const w = window as any; return { texto: w.profundo(w.cartao('Arte')), carregando: w.cartao('Arte').querySelectorAll('urbi-loading').length }; });
  try {
    await pagina.goto(`${ORIGEM}/portal_corretor/estudio?item=14`);
    await pagina.waitForTimeout(150);
    await pagina.evaluate(() => { const w = window as any; w.FALHA_INSTRUCAO = true; w.escolher(w.cartao('Arte'), 'Trocar as fotos'); });
    await pagina.waitForTimeout(100);
    let r = await arte();
    assert.equal(r.carregando, 0);
    assert.match(r.texto, /Não foi possível carregar as fotos\. Sem a descrição agora\..*Tentar de novo.*Fechar as fotos/);
    await pagina.evaluate(() => ((window as any).FALHA_INSTRUCAO = false));
    await tocar(pagina, 'Tentar de novo');
    r = await arte();
    assert.match(r.texto, /Fotos para anexar no Canva/);

    // Arte enviada com as fotos à vista e, depois, os textos mudam: a descrição é relida; se falhar, o erro aparece.
    await pagina.evaluate(async () => {
      const w = window as any;
      w.estudio.fecharInstrucao(14); // o que o envio da arte faz
      w.FALHA_INSTRUCAO = true;
      w.urbiVerso.formulario = async () => ({ titulo: 'Outro', chamada: '', destaques: '', legenda: 'Legenda', hashtags: '' });
      w.escolher(w.cartao('Arte'), 'Textos da arte');
    });
    await pagina.waitForTimeout(200);
    r = await arte();
    assert.equal(r.carregando, 0);
    assert.match(r.texto, /Não foi possível carregar as fotos/);
    await tocar(pagina, 'Fechar as fotos');
    assert.doesNotMatch((await arte()).texto, /fotos\. Sem/);
  } finally {
    await navegador.close();
  }
});

test('Estúdio no Chromium: no computador, escolher uma peça não move a lista (O2)', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const { navegador, pagina } = await montar(pw);
  try {
    await pagina.goto(`${ORIGEM}/portal_corretor/estudio`);
    await pagina.waitForTimeout(150);
    const r = await pagina.evaluate(async () => {
      const w = window as any;
      let rolou = 0;
      Element.prototype.scrollIntoView = () => void rolou++;
      const l = w.$q('urbi-lista');
      l.dispatchEvent(new CustomEvent('urbi:lista-click', { detail: { item: w.PECAS[4] } }));
      await new Promise((ok) => setTimeout(ok, 60));
      const d = document.createElement('div');
      document.body.append(d);
      w.render(l.render_item(w.PECAS[4]), d);
      await new Promise((ok) => setTimeout(ok, 80));
      return { rolou, aberta: w.ler().aberta };
    });
    assert.deepEqual(r, { rolou: 0, aberta: '20' });
  } finally {
    await navegador.close();
  }
});

// ---------- Revisão do PR #486, lote A2 ----------

/** Abre a peça e espera o desenho. */
const abrirPeca = async (p: any, id: number) => {
  await p.evaluate((id: number) => (window as any).abrirPeca(id), id);
  await p.waitForTimeout(80);
};
/** Recarrega depois de mudar o que as rotas devolvem. */
const mudar = async (p: any, fn: (w?: any) => void, arg?: unknown) => {
  await p.evaluate(fn, arg);
  await p.evaluate(() => (window as any).recarregar());
  await p.waitForTimeout(120);
};
const texto = (p: any, cartao: string): Promise<string> => p.evaluate((c: string) => { const w = window as any; return w.profundo(w.cartao(c)); }, cartao);

test('Estúdio no Chromium: Nova peça de um tema livre pela tela: o corpo do POST; sem a IA, a tela diz que o tema não entra (B4)', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const { navegador, pagina } = await montar(pw);
  const chip = async (campo: string, id: string) => {
    await pagina.evaluate(([campo, id]: string[]) => (window as any).direita().querySelector(`urbi-chips-atalho[data-campo="${campo}"]`).dispatchEvent(new CustomEvent('urbi:chip-atalho:click', { detail: { id } })), [campo, id]);
    await pagina.waitForTimeout(60);
  };
  const preparar = async () => {
    await pagina.evaluate(() => {
      const d = (window as any).direita();
      d.querySelector('urbi-input[label="Tema"]').dispatchEvent(new CustomEvent('urbi:input-change', { detail: { valor: '3 dicas para financiar' } }));
      d.querySelector('urbi-textarea').dispatchEvent(new CustomEvent('urbi:input-change', { detail: { valor: 'o FGTS' } }));
    });
    await tocar(pagina, 'Preparar a peça');
    await pagina.waitForTimeout(150);
  };
  const nova = async () => { await pagina.evaluate(() => (window as any).novaDoCabecalho()); await pagina.waitForTimeout(120); };
  const ultimo = () => pagina.evaluate(() => (window as any).avisos.at(-1));
  try {
    await pagina.addInitScript(() => ((window as any).CRIAR = true));
    await pagina.goto(`${ORIGEM}/portal_corretor/estudio`);
    await pagina.waitForTimeout(150);

    // Com a IA: nenhum aviso, antes nem depois.
    await nova();
    await chip('sobre', 'tema');
    await chip('formato', 'story');
    assert.doesNotMatch((await ler(pagina)).dir, /não vão falar do seu tema/);
    await tocar(pagina, 'Preparar a peça');
    assert.match((await ler(pagina)).dir, /Escreva o tema da peça\./);
    await preparar();
    assert.deepEqual(await pagina.evaluate(() => (window as any).corpos), [['POST', '/estudio/pedido', { formatos: ['story'], objetivo: 'destaque', pedido: '3 dicas para financiar. o FGTS' }]]);
    assert.equal((await ler(pagina)).aberta, '901');
    assert.match(await ultimo(), /^1 peça\(s\) criada\(s\)\. Copie a descrição/);
    assert.doesNotMatch(await texto(pagina, 'Legenda'), /Seu tema/);

    // A IA caiu depois da carga: só a resposta sabe, e o aviso vem depois de criar.
    await pagina.evaluate(() => ((window as any).IA_CRIAR = false));
    await nova();
    await chip('sobre', 'tema');
    await preparar();
    assert.match(await ultimo(), /não falam do seu tema/);
    assert.match(await texto(pagina, 'Legenda'), /Seu tema: “ ?3 dicas para financiar\. o FGTS ?”/, 'o tema digitado se reencontra na peça');

    // Sabidamente sem a IA: diz antes. Num imóvel, nada muda.
    await mudar(pagina, () => ((window as any).IA = false));
    await nova();
    assert.doesNotMatch((await ler(pagina)).dir, /não vão falar do seu tema/);
    await chip('sobre', 'tema');
    assert.match((await ler(pagina)).dir, /os textos virão do modelo do app e não vão falar do seu tema/);
    await chip('sobre', 'imovel');
    await pagina.evaluate(() => (window as any).direita().querySelector('urbi-seletor-objeto').dispatchEvent(new CustomEvent('urbi:seletor-objeto-selecionou', { detail: { id: 5 } })));
    await tocar(pagina, 'Preparar a peça');
    await pagina.waitForTimeout(150);
    assert.match(await ultimo(), /^1 peça\(s\) criada\(s\) \(textos pelo modelo: a IA não está liberada agora\)\./);
    assert.doesNotMatch(await texto(pagina, 'Legenda'), /Seu tema/);

    // A resposta se perdeu, e a peça foi achada na lista: o aviso do tema também sai.
    await nova();
    await chip('sobre', 'tema');
    await pagina.evaluate(() => {
      const w = window as any;
      w.FALHA_CRIAR = [() => {
        w.CRIADAS.push({ ...w.CRIADAS[1], id: 980 });
        throw Object.assign(new Error('x'), { codigo: 'PLATAFORMA_REINICIOU' });
      }];
    });
    await chip('formato', 'post_4x5');
    await preparar();
    assert.match(await ultimo(), /A resposta demorou.*não falam do seu tema/);
  } finally {
    await navegador.close();
  }
});

test('Estúdio no Chromium: a peça que falhou volta a "Agora": Tentar de novo publica, mesmo que ela tenha sido agendada aqui (O3)', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const { navegador, pagina } = await montar(pw);
  const como = () => pagina.evaluate(() => (window as any).cartao('Publicação').querySelector('urbi-chips-atalho')?.getAttribute('ativo'));
  try {
    await pagina.goto(`${ORIGEM}/portal_corretor/estudio?item=14`);
    await pagina.waitForTimeout(150);
    assert.equal(await como(), 'agendar');
    await tocar(pagina, 'Agendar');
    assert.deepEqual(await POSTS(pagina), ['POST /estudio/pecas/14/agendar']);
    // Na hora marcada o Instagram recusou.
    await mudar(pagina, () => { const w = window as any; w.PECAS[3] = { ...w.PECAS[3], estado: 'erro', erro: 'O Instagram recusou.' }; w.chamadas.length = 0; });
    assert.equal(await como(), 'agora');
    await tocar(pagina, 'Tentar de novo');
    assert.deepEqual(await POSTS(pagina), ['POST /estudio/pecas/14/publicar']);
    // O corretor ainda pode preferir agendar, e a escolha fica.
    await pagina.evaluate(() => (window as any).cartao('Publicação').querySelector('urbi-chips-atalho').dispatchEvent(new CustomEvent('urbi:chip-atalho:click', { detail: { id: 'agendar' } })));
    await mudar(pagina, () => ((window as any).chamadas.length = 0));
    assert.equal(await como(), 'agendar');
    await tocar(pagina, 'Tentar de novo');
    assert.deepEqual(await POSTS(pagina), ['POST /estudio/pecas/14/agendar']);
    // Com erro e sem aprovação, aprovar e agendar segue o padrão das outras.
    await mudar(pagina, () => { const w = window as any; w.PECAS[1] = { ...w.PECAS[1], estado: 'erro', aprovada_em: null }; });
    await abrirPeca(pagina, 12);
    assert.equal(await como(), 'agendar');
  } finally {
    await navegador.close();
  }
});

test('Estúdio no Chromium: a conta do Instagram na lista; a leitura que falha não é "não conectado"; sem arte, nada manda baixar (O4, O5, O10)', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const { navegador, pagina } = await montar(pw);
  try {
    await pagina.addInitScript(() => ((window as any).FALHA_CONEXOES = true));
    await pagina.goto(`${ORIGEM}/portal_corretor/estudio?item=12`);
    await pagina.waitForTimeout(150);
    let r = await ler(pagina);
    assert.deepEqual(r.ids, [11, 12, 13, 14, 20], 'a lista não depende da conexão');
    assert.match(r.esq, /Não foi possível ler a conexão com o Instagram agora\..*Tentar de novo/);
    assert.match(r.dir, /Não foi possível ler a conexão com o Instagram agora\..*Tentar de novo/);
    assert.doesNotMatch(r.texto, /não (está )?conectado|desconectou/i);

    // "Tentar de novo" lê outra vez: a conta conectada aparece no pé da lista.
    await pagina.evaluate(() => { const w = window as any; w.FALHA_CONEXOES = false; w.clicar(w.esquerda(), 'Tentar de novo'); });
    await pagina.waitForTimeout(150);
    r = await ler(pagina);
    assert.match(r.esq, /Instagram: @corretor\.imoveis conectado\./);
    assert.doesNotMatch(r.texto, /Não foi possível/);

    // Falhou depois de lida: vale a última, e a lista diz que não atualizou.
    await mudar(pagina, () => ((window as any).FALHA_CONEXOES = true));
    r = await ler(pagina);
    assert.match(r.esq, /@corretor\.imoveis conectado\..*Não foi possível atualizar a conexão com o Instagram agora\./);
    assert.match(r.dir, /Sai no Instagram @corretor\.imoveis\./);

    // Não conectado de verdade: sem arte, primeiro a arte; com arte, baixar.
    await mudar(pagina, () => { const w = window as any; w.FALHA_CONEXOES = false; w.IG = null; });
    await abrirPeca(pagina, 11);
    const pub = await texto(pagina, 'Publicação');
    assert.match(pub, /O Instagram não está conectado\. Envie a arte e aprove a peça\. Para publicar, baixe/);
    assert.match(pub, /Quando: ainda sem data/);
    await abrirPeca(pagina, 12);
    assert.match(await texto(pagina, 'Publicação'), /O Instagram não está conectado\. Aprove a peça\. Para publicar, baixe as imagens/);

    // A conta trocou com a leitura em voo: nada da anterior, nem a falha.
    await pagina.evaluate(POR_CONTA);
    await pagina.evaluate(() => {
      const w = window as any;
      const original = w.urbiVerso.api;
      w.urbiVerso.api = (rota: string, o: any) => (rota === '/conexoes' && !w.falharConexao ? new Promise((_, erro) => (w.falharConexao = () => erro(new Error('x')))) : original(rota, o));
      w.recarregar();
    });
    await pagina.waitForTimeout(60);
    await pagina.evaluate(() => { const w = window as any; w.trocar(200); w.falharConexao(); });
    await pagina.waitForTimeout(200);
    r = await ler(pagina);
    assert.deepEqual(r.ids, [601]);
    assert.doesNotMatch(r.texto, /Não foi possível/);
  } finally {
    await navegador.close();
  }
});

test('Estúdio no Chromium: a frase das conferências só cita a autorização de venda quando ela foi conferida (O7)', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const { navegador, pagina } = await montar(pw);
  const frase = () => pagina.evaluate(() => (window as any).profundo((window as any).$q('pc-peca-conferencias')));
  try {
    await pagina.goto(`${ORIGEM}/portal_corretor/estudio?item=12`);
    await pagina.waitForTimeout(150);
    assert.equal(await frase(), 'CRECI e autorização de venda conferidos');
    await mudar(pagina, () => { const w = window as any; w.PECAS[1] = { ...w.PECAS[1], imovel_id: null, objetivo: 'destaque' }; });
    assert.equal(await frase(), 'CRECI conferido', 'sem imóvel não há autorização');
    await mudar(pagina, () => { const w = window as any; w.PECAS[1] = { ...w.PECAS[1], imovel_id: 5, objetivo: 'vendido' }; });
    assert.equal(await frase(), 'CRECI conferido', 'em "Vendido" a autorização não é conferida');
  } finally {
    await navegador.close();
  }
});

test('Estúdio no Chromium: a descrição guardada é sempre a dos textos salvos mais recentes', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const { navegador, pagina } = await montar(pw);
  const lendo = () => pagina.evaluate(() => ((window as any).lendo ?? []).length);
  const responder = async (i: number, prompt: string | null) => { await pagina.evaluate(([i, x]: [number, string | null]) => { const l = (window as any).lendo[i]; x === null ? l.falhar() : l.dar(x); }, [i, prompt]); await pagina.waitForTimeout(60); };
  const guardada = (id: number) => pagina.evaluate((id: number) => (window as any).estudio.instrucoes[id]?.prompt ?? null, id);
  const editar = async (como?: 'sem resposta') => {
    await pagina.evaluate((como?: string) => {
      const w = window as any;
      w.FORMULARIO = { titulo: 'Título novo', chamada: '', destaques: '', legenda: 'Legenda', hashtags: '' };
      if (como) {
        const original = w.urbiVerso.api;
        w.urbiVerso.api = (rota: string, o: any) => { if (o?.method !== 'PATCH') return original(rota, o); w.urbiVerso.api = original; return Promise.reject(new TypeError('Failed to fetch')); };
      }
      w.escolher(w.cartao('Arte'), 'Textos da arte');
    }, como);
    await pagina.waitForTimeout(150);
  };
  try {
    await pagina.addInitScript(() => {
      (window as any).SEGURAR_INSTRUCAO = true;
      Object.defineProperty(navigator, 'clipboard', { value: { writeText: async (x: string) => void ((window as any).copiado = x) } });
    });
    // Peça sem arte: a leitura em segundo plano está em voo quando os textos mudam.
    await pagina.goto(`${ORIGEM}/portal_corretor/estudio?item=11`);
    await pagina.waitForTimeout(150);
    assert.equal(await lendo(), 1);
    await editar();
    await responder(0, 'VELHA');
    assert.equal(await guardada(11), null, 'a descrição dos textos velhos não fica');
    assert.equal(await lendo(), 2, 'e a dos novos é lida');
    await responder(1, 'NOVA');
    assert.equal(await guardada(11), 'NOVA');

    // "Copiar a descrição" em voo: o que se copia é a dos textos novos, e o erro da velha não aparece.
    await abrirPeca(pagina, 14);
    await tocar(pagina, 'Copiar a descrição');
    assert.equal(await lendo(), 3);
    await editar(); // relê também: a descrição estava em uso
    assert.equal(await lendo(), 4);
    await responder(3, 'DE AGORA');
    assert.equal(await guardada(14), 'DE AGORA');
    await responder(2, null);
    assert.deepEqual([await guardada(14), (await ler(pagina)).alertas], ['DE AGORA', []], 'o erro da velha não derruba a nova');
    await responder(4, 'DE AGORA MESMO');
    assert.equal(await pagina.evaluate(() => (window as any).copiado), 'DE AGORA MESMO');

    // Duas leituras com os mesmos textos: a mais velha, que chega ou falha por último, não toma o lugar.
    await abrirPeca(pagina, 12);
    for (const fim of ['MAIS VELHA', null]) {
      const n = await lendo();
      await pagina.evaluate(() => { const e = (window as any).estudio; void e.abrirInstrucao(12, 'outra', [1]); void e.abrirInstrucao(12, 'canva', [1]); });
      await pagina.waitForTimeout(40);
      await responder(n + 1, `MAIS NOVA ${n}`);
      await responder(n, fim);
      assert.equal(await guardada(12), `MAIS NOVA ${n}`);
      assert.deepEqual((await ler(pagina)).alertas, []);
    }

    // O PATCH sem resposta pode ter gravado: a guardada deixa de valer.
    await editar('sem resposta');
    assert.equal(await guardada(12), null);
  } finally {
    await navegador.close();
  }
});

test('Estúdio no Chromium: "Mudar o horário" que cancela e não agenda diz que a peça ficou sem horário; o escolhido fica no campo', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const { navegador, pagina } = await montar(pw);
  /** As rotas gravam na peça 13; `agendar` termina como o caso pede. */
  const caso = async (cancelar: string, agendar: string) => {
    await mudar(pagina, (([cancelar, agendar]: string[]) => {
      const w = window as any;
      const por = (x: object) => (w.PECAS[2] = { ...w.PECAS[2], ...x });
      por({ estado: 'agendada', agendada_para: new Date(Date.now() + 2 * 86400e3).toISOString() });
      w.alertasInteiros = [];
      w.avisos = [];
      w.chamadas.length = 0;
      w.AO_AGENDAR = (rota: string) => {
        const como = /cancelar/.test(rota) ? cancelar : agendar;
        if (como !== 'recusa') por(/cancelar/.test(rota) ? { estado: 'aprovada', agendada_para: null } : { estado: 'agendada', agendada_para: w.NOVO });
        if (como === 'recusa') throw Object.assign(new Error('Conecte o Instagram para agendar no app.'), { status: 409, codigo: 'INSTAGRAM_DESCONECTADO' });
        if (como === 'sem resposta') throw new TypeError('Failed to fetch');
        return {};
      };
    }) as any, [cancelar, agendar]);
    await tocar(pagina, 'Mudar o horário');
    const novo = await pagina.evaluate(() => { const w = window as any; const v = `${new Date(Date.now() + 5 * 86400e3).toLocaleDateString('sv-SE')}T18:30`; w.NOVO = new Date(v).toISOString(); w.digitar(v); return v; });
    await tocar(pagina, 'Agendar no novo horário');
    await pagina.waitForTimeout(100);
    return { novo, ...(await pagina.evaluate(() => { const w = window as any; return { alertas: w.alertasInteiros, avisos: w.avisos, campo: w.campo()?.valor ?? null, botoes: w.botoes(w.cartao('Publicação')), selo: w.profundo(w.direita().querySelector('urbi-badge')) }; })) };
  };
  try {
    await pagina.addInitScript(CAMPO_DE_VERDADE);
    await pagina.goto(`${ORIGEM}/portal_corretor/estudio?item=13`);
    await pagina.waitForTimeout(150);

    let r: any = await caso('ok', 'recusa');
    assert.deepEqual(r.alertas, ['A peça ficou sem horário: O horário antigo foi cancelado e o novo não foi gravado. “Apartamento no Sudoeste” está sem agendamento. Conecte o Instagram para agendar no app.']);
    assert.match(r.selo, /^Aprovada/);
    assert.equal(r.campo, r.novo, 'o horário escolhido continua no campo');
    assert.ok(r.botoes.includes('primario:Agendar'), 'e dá para agendar de novo');

    // O agendamento valeu e só a resposta se perdeu: não diz que ficou sem horário.
    r = await caso('ok', 'sem resposta');
    assert.deepEqual([r.alertas, r.avisos.at(-1)], [[], 'Peça agendada.']);
    assert.match(r.selo, /^Agendada/);

    // O cancelamento valeu e a resposta se perdeu: a tela mostra a peça sem agendamento, com o escolhido no campo.
    r = await caso('sem resposta', 'ok');
    assert.match(r.selo, /^Aprovada/);
    assert.equal(r.campo, r.novo);
    assert.ok(r.botoes.includes('primario:Agendar'));

    // O cancelamento recusado: segue agendada, com o campo aberto.
    r = await caso('recusa', 'ok');
    assert.match(r.selo, /^Agendada/);
    assert.equal(r.campo, r.novo);
    assert.deepEqual(await POSTS(pagina), ['POST /estudio/pecas/13/cancelar-agendamento']);
  } finally {
    await navegador.close();
  }
});

test('Estúdio no Chromium: "Agendar" recusado pelo servidor mostra o motivo e deixa o horário escolhido no campo (#187)', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const { navegador, pagina } = await montar(pw);
  try {
    await pagina.addInitScript(CAMPO_DE_VERDADE);
    await pagina.goto(`${ORIGEM}/portal_corretor/estudio?item=14`);
    await pagina.waitForTimeout(150);
    const novo = await pagina.evaluate(() => {
      const w = window as any;
      w.AO_AGENDAR = () => { throw Object.assign(new Error('Conecte o Instagram para agendar no app.'), { status: 409, codigo: 'INSTAGRAM_DESCONECTADO' }); };
      const v = `${new Date(Date.now() + 5 * 86400e3).toLocaleDateString('sv-SE')}T18:30`;
      w.digitar(v);
      return v;
    });
    await tocar(pagina, 'Agendar');
    await pagina.waitForTimeout(100);
    assert.deepEqual(await POSTS(pagina), ['POST /estudio/pecas/14/agendar']);
    // Ir a outra peça e voltar redesenha o campo: o escolhido tem de estar guardado, não só no elemento.
    for (const id of [12, 14]) {
      await pagina.evaluate((id: number) => (window as any).abrirPeca(id), id);
      await pagina.waitForTimeout(80);
    }
    const r = await pagina.evaluate(() => { const w = window as any; return { alertas: w.alertasInteiros, campo: w.campo()?.valor ?? null, botoes: w.botoes(w.cartao('Publicação')) }; });
    assert.deepEqual(r.alertas, ['Não foi possível concluir: Conecte o Instagram para agendar no app.']);
    assert.equal(r.campo, novo, 'o horário escolhido continua no campo');
    assert.ok(r.botoes.includes('primario:Agendar'), 'e dá para agendar de novo');
  } finally {
    await navegador.close();
  }
});

test('Estúdio no Chromium: clique duplo em Aprovar, em Agendar e em Publicar agora grava uma vez (O13)', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const { navegador, pagina } = await montar(pw);
  const duplo = async (botao: string) => {
    await pagina.evaluate((b: string) => { const w = window as any; w.chamadas.length = 0; w.clicar(w.direita(), b); w.clicar(w.direita(), b); }, botao);
    await pagina.waitForTimeout(200);
    return POSTS(pagina);
  };
  try {
    await pagina.goto(`${ORIGEM}/portal_corretor/estudio?item=14`);
    await pagina.waitForTimeout(150);
    assert.deepEqual(await duplo('Agendar'), ['POST /estudio/pecas/14/agendar']);
    await pagina.evaluate(() => (window as any).cartao('Publicação').querySelector('urbi-chips-atalho').dispatchEvent(new CustomEvent('urbi:chip-atalho:click', { detail: { id: 'agora' } })));
    await pagina.waitForTimeout(60);
    assert.deepEqual(await duplo('Publicar agora'), ['POST /estudio/pecas/14/publicar']);
    await mudar(pagina, () => ((window as any).IG = null));
    await abrirPeca(pagina, 12);
    assert.deepEqual(await duplo('Aprovar'), ['POST /estudio/pecas/12/aprovar']);
  } finally {
    await navegador.close();
  }
});

test('Estúdio no Chromium: cada item dos menus "⋯" da peça faz o que diz, na rota dele (O13)', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const { navegador, pagina } = await montar(pw);
  const usados = new Set<string>();
  const escolher = async (id: number, cartao: string, item: string, formulario: unknown = null) => {
    await abrirPeca(pagina, id);
    await pagina.evaluate(([cartao, item, f]: any[]) => { const w = window as any; w.chamadas.length = 0; w.corpos.length = 0; w.abertos = []; w.FORMULARIO = f; w.escolher(w.cartao(cartao), item); }, [cartao, item, formulario]);
    await pagina.waitForTimeout(150);
    usados.add(`${cartao}: ${item}`);
    // O que o gesto pediu, sem as releituras da tela.
    return pagina.evaluate(() => (window as any).chamadas.filter((c: string) => !c.startsWith('GET') || /instrucao/.test(c)));
  };
  const abertos = () => pagina.evaluate(() => (window as any).abertos);
  try {
    await pagina.addInitScript(() => {
      const w = window as any;
      w.open = (u: string) => void w.abertos.push(u);
      Object.defineProperty(navigator, 'clipboard', { value: { writeText: async (x: string) => void (w.copiado = x) } });
    });
    await pagina.goto(`${ORIGEM}/portal_corretor/estudio`);
    await pagina.waitForTimeout(150);
    await mudar(pagina, () => { const w = window as any; w.PECAS.push({ ...w.PECAS[2], id: 16, estado: 'publicando' }); const original = w.urbiVerso.api; w.urbiVerso.api = (rota: string, o: any) => (rota.includes('/__upload') ? Promise.resolve({ upload_id: 77 }) : original(rota, o)); });
    // Todos os itens que as situações das peças mostram: nenhum fica sem conferir.
    const todos = new Set<string>();
    for (const id of [12, 13, 14, 16, 20]) {
      await abrirPeca(pagina, id);
      for (const x of await pagina.evaluate(() => ['Arte', 'Publicação'].flatMap((c) => (window as any).itens((window as any).cartao(c)).map((i: string) => `${c}: ${i}`)))) todos.add(x);
    }

    const TEXTOS = { titulo: 'Novo', chamada: 'Ligue', destaques: 'Vista, Piscina', legenda: 'L', hashtags: '#x' };
    assert.deepEqual(await escolher(12, 'Arte', 'Textos da arte', TEXTOS), ['PATCH /estudio/pecas/12']);
    assert.deepEqual(await pagina.evaluate(() => (window as any).corpos), [['PATCH', '/estudio/pecas/12', { ...TEXTOS, destaques: ['Vista', 'Piscina'] }]]);
    assert.deepEqual(await escolher(12, 'Arte', 'Trocar as fotos'), ['GET /estudio/pecas/12/instrucao?ferramenta=canva&referencias=7']);
    assert.deepEqual(await escolher(12, 'Arte', 'Usar outra ferramenta', { ferramenta: 'outra', r_7: false }), ['GET /estudio/pecas/12/instrucao?ferramenta=outra']);
    assert.deepEqual(await escolher(12, 'Arte', 'Enviar outra arte'), []);
    await pagina.evaluate(() => (window as any).cartao('Arte').querySelector('urbi-seletor-arquivo').dispatchEvent(new CustomEvent('urbi:seletor-arquivo-change', { detail: { arquivos: [new File(['x'], 'a.png', { type: 'image/png' })] } })));
    await pagina.waitForTimeout(150);
    assert.deepEqual(await pagina.evaluate(() => (window as any).corpos.map((c: any[]) => [c[0], c[1], c[2].upload_ids])), [['PUT', '/estudio/pecas/12/arquivos', [77]]]);
    assert.deepEqual(await escolher(12, 'Arte', 'Ver a arte'), []);
    assert.deepEqual(await abertos(), ['/arte/1.jpg']);
    assert.deepEqual(await escolher(13, 'Arte', 'Ver as artes'), []);
    assert.deepEqual(await abertos(), ['/arte/1.jpg', '/arte/2.jpg']);
    assert.deepEqual(await escolher(14, 'Arte', 'Baixar'), []);
    assert.match(await pagina.evaluate(() => (window as any).avisos.at(-1)), /^Baixamos 1 imagem e a legenda/);

    assert.deepEqual(await escolher(14, 'Publicação', 'Publiquei por fora', { link: 'https://www.instagram.com/p/a' }), ['POST /estudio/pecas/14/publicada-fora']);
    assert.deepEqual(await pagina.evaluate(() => (window as any).corpos[0][2]), { link: 'https://www.instagram.com/p/a' });
    assert.deepEqual(await escolher(14, 'Publicação', 'Voltar a rascunho'), ['POST /estudio/pecas/14/rejeitar']);
    assert.deepEqual(await escolher(13, 'Publicação', 'Cancelar o agendamento'), ['POST /estudio/pecas/13/cancelar-agendamento']);
    assert.deepEqual(await escolher(16, 'Publicação', 'Destravar'), ['POST /estudio/pecas/16/destravar']);
    assert.deepEqual(await escolher(20, 'Publicação', 'Ver no Instagram'), []);
    assert.deepEqual(await abertos(), ['https://instagram.com/p/x']);
    assert.deepEqual(await escolher(20, 'Publicação', 'Copiar o link'), []);
    assert.match(await pagina.evaluate(() => (window as any).copiado), /utm_campaign=peca-20$/);
    assert.deepEqual(await escolher(14, 'Publicação', 'Remover'), ['PATCH /estudio/pecas/14/remover']);
    assert.deepEqual([...todos].filter((x) => !usados.has(x)), [], 'nenhum item sem conferir');
    assert.deepEqual((await ler(pagina)).alertas, []);
  } finally {
    await navegador.close();
  }
});

test('Estúdio no Chromium: a legenda que a IA reescreve não cai em outra peça nem apaga o que foi digitado (O13)', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const { navegador, pagina } = await montar(pw);
  const legenda = () => pagina.evaluate(() => (window as any).direita().querySelector('urbi-textarea[label="Legenda"]').valor);
  const digitar = async (valor: string) => {
    await pagina.evaluate((valor: string) => (window as any).direita().querySelector('urbi-textarea[label="Legenda"]').dispatchEvent(new CustomEvent('urbi:input-change', { detail: { valor } })), valor);
    await pagina.waitForTimeout(40);
  };
  const responder = async (nova: string) => {
    await pagina.evaluate((nova: string) => { const w = window as any; w.PECAS[1] = { ...w.PECAS[1], legenda: nova }; w.responderIA(); }, nova);
    await pagina.waitForTimeout(150);
  };
  try {
    await pagina.addInitScript(() => ((window as any).SEGURAR_IA = true));
    await pagina.goto(`${ORIGEM}/portal_corretor/estudio?item=14`);
    await pagina.waitForTimeout(150);
    await digitar('Rascunho da 14');
    await abrirPeca(pagina, 12);
    await tocar(pagina, 'Reescrever');
    assert.equal(await pagina.evaluate(() => (window as any).direita().querySelector('urbi-textarea[label="Legenda"]').hasAttribute('desabilitado')), true, 'o campo trava enquanto a IA escreve');
    await abrirPeca(pagina, 14);
    await responder('Da IA para a 12');
    assert.equal(await legenda(), 'Rascunho da 14');
    await abrirPeca(pagina, 12);
    assert.equal(await legenda(), 'Da IA para a 12');

    // O que entrou no campo com a IA em voo fica por salvar, com o "Descartar" para ver a da IA.
    await tocar(pagina, 'Reescrever');
    await digitar('Digitado no meio');
    await responder('Outra da IA');
    assert.equal(await legenda(), 'Digitado no meio');
    await tocar(pagina, 'Descartar');
    assert.equal(await legenda(), 'Outra da IA');
  } finally {
    await navegador.close();
  }
});

test('Estúdio no Chromium: a lista que não carrega é erro com "Tentar de novo", nunca "Nenhuma peça ainda" (O13)', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  for (const viewport of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
    const { navegador, pagina } = await montar(pw, { viewport });
    try {
      await pagina.goto(`${ORIGEM}/portal_corretor/corretores`);
      await pagina.waitForTimeout(80);
      await pagina.evaluate(() => {
        const w = window as any;
        const original = w.urbiVerso.api;
        w.CAIU = true;
        w.urbiVerso.api = async (rota: string, o: any) => { if (rota === '/estudio/pecas' && w.CAIU) throw Object.assign(new Error('x'), { status: 500 }); return original(rota, o); };
        w.abrirEstudio('/estudio');
      });
      await pagina.waitForTimeout(150);
      let r = await ler(pagina);
      assert.match(r.texto, /Não foi possível carregar agora.*Tentar de novo/);
      assert.doesNotMatch(r.texto, /Nenhuma peça/);
      await pagina.evaluate(() => ((window as any).CAIU = false));
      await tocar(pagina, 'Tentar de novo');
      r = await ler(pagina);
      assert.deepEqual(r.ids, [11, 12, 13, 14, 20]);
    } finally {
      await navegador.close();
    }
  }
});

test('Estúdio no Chromium: a 390 px nada passa da borda na lista, na peça e na Nova peça (O13)', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const { navegador, pagina } = await montar(pw, { viewport: { width: 390, height: 844 } });
  try {
    // Os primitivos não têm registro no teste: aqui eles ganham a caixa que a documentação do SDK descreve (a linha só
    // quebra com `quebrar`; selo e botão não quebram), para a composição da tela poder passar da borda.
    await pagina.addInitScript(() => {
      const w = window as any;
      const CAIXAS = `
        urbi-hospedeiro, urbi-card, urbi-banner { display: block; padding: 16px; }
        urbi-prosa, urbi-lista { display: block; }
        urbi-stack { display: flex; flex-direction: column; gap: 8px; }
        urbi-linha { display: flex; gap: 8px; }
        urbi-linha[quebrar] { flex-wrap: wrap; }
        [expandir] { flex: 1; min-width: 0; }
        urbi-badge, urbi-botao { display: inline-block; white-space: nowrap; padding: 6px 12px; }
        urbi-avatar { display: inline-block; flex: none; width: 40px; height: 40px; }
        urbi-avatar[tamanho="72"] { width: 72px; height: 72px; }
        urbi-chips-atalho { display: flex; flex-wrap: wrap; gap: 8px; }
        urbi-chips-atalho > span { white-space: nowrap; padding: 6px 12px; }
        urbi-input-data-hora { display: block; width: 240px; height: 40px; }
        [slot="menu"] { display: none; }`;
      customElements.define('urbi-lista', class extends HTMLElement {
        connectedCallback() {
          queueMicrotask(() => { for (const p of (this as any).itens) { const d = document.createElement('div'); this.append(d); w.render((this as any).render_item(p), d); } });
        }
      });
      customElements.define('urbi-chips-atalho', class extends HTMLElement {
        connectedCallback() { queueMicrotask(() => { for (const o of (this as any).opcoes) { const s = document.createElement('span'); s.textContent = o.rotulo; this.append(s); } }); }
      });
      w.passam = () => {
        const fora: string[] = [];
        let medidos = 0;
        const andar = (raiz: ShadowRoot) => {
          const f = new CSSStyleSheet();
          f.replaceSync(CAIXAS);
          raiz.adoptedStyleSheets = [f];
          for (const e of raiz.querySelectorAll('*')) if (e.shadowRoot) andar(e.shadowRoot);
        };
        andar(w.app.shadowRoot);
        const medir = (no: Element) => {
          const c = no.getBoundingClientRect();
          if (c.width) medidos++;
          if (c.right > 390.5 || c.left < -0.5) fora.push(`${no.localName} ${no.textContent!.trim().slice(0, 40)} ${Math.round(c.right)}`);
          for (const f of [...no.children, ...(no.shadowRoot?.children ?? [])]) medir(f);
        };
        medir(w.$q('urbi-hospedeiro'));
        return { fora, medidos };
      };
    });
    await pagina.goto(`${ORIGEM}/portal_corretor/estudio`);
    await pagina.waitForTimeout(150);
    const LONGO = 'Cobertura duplex com piscina e vista para o lago na Reserva do Colorado, em condomínio fechado';
    await mudar(pagina, ((titulo: string) => {
      const w = window as any;
      w.IG = null;
      w.CHECAGEM = { ok: false, pendencias: ['O imóvel precisa de autorização de venda vigente para ser anunciado.'], avisos: ['Adicione seu CRECI ao perfil para que ele apareça nos anúncios'] };
      w.PECAS = w.PECAS.map((p: any) => ({ ...p, titulo, imovel_titulo: titulo, arquivos: p.arquivos.length > 1 ? [1, 2, 3, 4, 5].map((id) => ({ id, ordem: id, url: `/arte/${id}.jpg` })) : p.arquivos }));
    }) as any, LONGO);
    const conferir = async (onde: string, minimo: number) => {
      const r: any = await pagina.evaluate(() => (window as any).passam());
      assert.ok(r.medidos >= minimo, `${onde}: mediu ${r.medidos} elementos`);
      assert.deepEqual(r.fora, [], onde);
    };
    await conferir('lista', 30);
    for (const ig of [null, { usuario: 'imobiliaria.corretor.exemplo', ultimo_erro: null }]) {
      await mudar(pagina, ((ig: unknown) => ((window as any).IG = ig)) as any, ig);
      for (const id of [11, 12, 13, 14, 20]) {
        await pagina.evaluate((id: number) => (window as any).estudio.abrirPeca(id), id);
        await pagina.waitForTimeout(100);
        if (id === 13 && ig) await tocar(pagina, 'Mudar o horário');
        // Texto por salvar: a linha de botões mais cheia da Legenda.
        if (id === 12) await pagina.evaluate(() => (window as any).$q('urbi-textarea[label="Legenda"]').dispatchEvent(new CustomEvent('urbi:input-change', { detail: { valor: 'x' } })));
        await pagina.waitForTimeout(60);
        await conferir(`peça ${id}${ig ? ' com o Instagram' : ''}`, 20);
      }
    }
    await voltar(pagina);
    await mudar(pagina, () => ((window as any).IA = false));
    await pagina.evaluate(() => (window as any).novaDoCabecalho());
    await pagina.waitForTimeout(120);
    await conferir('Nova peça', 8);
    await pagina.evaluate(() => (window as any).$q('urbi-chips-atalho[data-campo="sobre"]').dispatchEvent(new CustomEvent('urbi:chip-atalho:click', { detail: { id: 'tema' } })));
    await pagina.waitForTimeout(60);
    await conferir('Nova peça de um tema', 8);
  } finally {
    await navegador.close();
  }
});

// ---------- Revisão do PR #486, segunda rodada: a legenda que vale, o arquivo de cada peça e o que está em andamento ----------

/** Roda `fn` numa página do Estúdio já carregada; os primitivos com estado próprio imitam os de verdade. */
async function noEstudio(t: any, endereco: string, fn: (pagina: any) => Promise<void>, opcoes: Record<string, unknown> = {}) {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const { navegador, pagina } = await montar(pw, opcoes);
  try {
    await pagina.addInitScript(CAMPO_DE_VERDADE);
    await pagina.addInitScript(() => {
      // O atalho se marca sozinho ao toque, antes de a tela responder; o seletor guarda os arquivos escolhidos.
      customElements.define('urbi-chips-atalho', class extends HTMLElement {
        static observedAttributes = ['ativo'];
        marcado = '';
        attributeChangedCallback(_n: string, _a: string, v: string) { this.marcado = v ?? ''; }
        get ativo() { return this.marcado; }
        set ativo(v: string) { this.marcado = v; }
      });
      customElements.define('urbi-seletor-arquivo', class extends HTMLElement { arquivos: File[] = []; });
      const w = window as any;
      w.tocarChip = (campo: string, id: string) => {
        const c = campo === 'quando' ? w.cartao('Publicação').querySelector('urbi-chips-atalho') : w.$q(`urbi-chips-atalho[data-campo="${campo}"]`);
        c.marcado = id;
        c.dispatchEvent(new CustomEvent('urbi:chip-atalho:click', { detail: { id } }));
      };
      w.legenda = () => w.direita().querySelector('urbi-textarea[label="Legenda"]').valor;
      w.escrever = (valor: string) => w.direita().querySelector('urbi-textarea[label="Legenda"]').dispatchEvent(new CustomEvent('urbi:input-change', { detail: { valor } }));
      // Uma rota do teste: a primeira que casa responde no lugar da de sempre.
      w.rotas = [];
      w.rota = (padrao: RegExp, fn: (rota: string, o: any) => unknown) => {
        if (!w.rotas.length) {
          const original = w.urbiVerso.api;
          w.urbiVerso.api = async (rota: string, o: any) => {
            const achada = w.rotas.find((x: any) => x.padrao.test(`${o?.method ?? 'GET'} ${rota}`));
            if (!achada) return original(rota, o);
            w.chamadas.push(`${o?.method ?? 'GET'} ${rota}`);
            (w.contas ??= []).push([rota, new Headers(o?.headers).get('X-Conta')]);
            return achada.fn(rota, o);
          };
        }
        w.rotas.unshift({ padrao, fn });
      };
      /** Uma rota que fica em voo até `w.soltar[nome]()` (ou `w.soltar[nome](erro)`). */
      w.soltar = {};
      w.segurar = (nome: string, padrao: RegExp, antes?: () => void) =>
        w.rota(padrao, () => new Promise((ok, erro) => (w.soltar[nome] = (e?: unknown) => (e ? erro(e) : (antes?.(), ok({}))))));
      w.por = (i: number, x: object) => (w.PECAS[i] = { ...w.PECAS[i], ...x });
    });
    await pagina.goto(`${ORIGEM}/portal_corretor${endereco}`);
    await pagina.waitForTimeout(150);
    await pagina.evaluate(() => { const w = window as any; w.avisos = []; w.alertasInteiros = []; w.perguntas = []; w.chamadas.length = 0; });
    await fn(pagina);
  } finally {
    await navegador.close();
  }
}
const no = async (p: any, fn: (a?: any) => unknown, arg?: unknown): Promise<any> => {
  const r = await p.evaluate(fn, arg);
  await p.waitForTimeout(120);
  return r;
};
const GRAVACOES = (p: any) => p.evaluate(() => (window as any).chamadas.filter((c: string) => /^(POST|PATCH|PUT)/.test(c)));
const AGUARDE = 'Aguarde: a ação anterior ainda está em andamento.';
const avisosDe = (p: any) => p.evaluate(() => (window as any).avisos.splice(0));

test('Estúdio no Chromium: a peça travada mostra a legenda gravada; o texto não salvo volta quando ela é editável de novo (B8)', async (t) =>
  noEstudio(t, '/estudio?item=12', async (pagina) => {
    await no(pagina, () => { const w = window as any; w.rota(/POST .*\/12\/agendar$/, () => { w.por(1, { estado: 'agendada', agendada_para: new Date(Date.now() + 2 * 86400e3).toISOString() }); return {}; }); w.escrever('Não salvo'); });
    await tocar(pagina, 'Aprovar e agendar');
    await pagina.waitForTimeout(100);
    assert.equal(await pagina.evaluate(() => (window as any).legenda()), 'Legenda do story', 'agendada: o que vai para o Instagram');
    assert.match((await pagina.evaluate(() => (window as any).perguntas))[0], /vale a legenda salva antes\. O seu texto volta ao campo se a peça puder ser editada de novo/);

    // "Mudar o horário" não pergunta por um texto que não se vê.
    await no(pagina, () => ((window as any).perguntas = []));
    await tocar(pagina, 'Mudar o horário');
    await tocar(pagina, 'Agendar no novo horário');
    assert.deepEqual((await pagina.evaluate(() => (window as any).perguntas)).map((x: string) => x.split(':')[0]), ['Mudar o horário']);

    for (const estado of ['publicando', 'publicada']) {
      await mudar(pagina, (e: any) => (window as any).por(1, { estado: e }), estado);
      assert.equal(await pagina.evaluate(() => (window as any).legenda()), 'Legenda do story', estado);
    }
    await mudar(pagina, () => (window as any).por(1, { estado: 'aprovada' }));
    assert.equal(await pagina.evaluate(() => (window as any).legenda()), 'Não salvo', 'editável de novo: o texto se reencontra');
    assert.ok((await pagina.evaluate(() => (window as any).botoes((window as any).cartao('Legenda')))).includes('fantasma:Descartar'));
  }));

test('Estúdio no Chromium: o arquivo escolhido numa peça não aparece em outra (B9)', async (t) =>
  noEstudio(t, '/estudio?item=11', async (pagina) => {
    await mudar(pagina, () => { const w = window as any; w.PECAS.push({ ...w.PECAS[0], id: 17 }); });
    const arquivos = () => pagina.evaluate(() => (window as any).$q('urbi-seletor-arquivo').arquivos.length);
    await no(pagina, () => (window as any).$q('urbi-seletor-arquivo').arquivos.push(new File(['x'], 'a.png')));
    assert.equal(await arquivos(), 1);
    await no(pagina, () => (window as any).recarregar());
    assert.equal(await arquivos(), 1, 'redesenhar a mesma peça não perde a escolha');
    await abrirPeca(pagina, 17);
    assert.equal(await arquivos(), 0);
  }));

/** Abre a mudança de horário da peça 13 e confirma, com o cancelamento em voo. */
const mudarComCancelamentoEmVoo = async (pagina: any) => {
  await no(pagina, () => {
    const w = window as any;
    w.segurar('cancelar', /POST .*cancelar-agendamento$/, () => w.por(2, { estado: 'aprovada', agendada_para: null }));
    w.rota(/POST .*\/agendar$/, () => { if (w.RECUSA) throw w.RECUSA; w.por(2, { estado: 'agendada', agendada_para: new Date(Date.now() + 5 * 86400e3).toISOString() }); return {}; });
  });
  await tocar(pagina, 'Mudar o horário');
  await no(pagina, () => (window as any).digitar(`${new Date(Date.now() + 5 * 86400e3).toLocaleDateString('sv-SE')}T18:30`));
  await tocar(pagina, 'Agendar no novo horário');
  assert.deepEqual(await GRAVACOES(pagina), ['POST /estudio/pecas/13/cancelar-agendamento']);
};
const TROCA = ['POST /estudio/pecas/13/cancelar-agendamento', 'POST /estudio/pecas/13/agendar'];

test('Estúdio no Chromium: "Mudar o horário" confirmado grava o novo mesmo com a tela fechada ou outra peça aberta (O17)', async (t) => {
  await noEstudio(t, '/estudio?item=13', async (pagina) => {
    await mudarComCancelamentoEmVoo(pagina);
    await no(pagina, () => (window as any).sairDoEstudio());
    await no(pagina, () => (window as any).soltar.cancelar());
    assert.deepEqual(await GRAVACOES(pagina), TROCA);
    assert.deepEqual(await pagina.evaluate(() => (window as any).contas.map((c: any[]) => c[1])), ['100', '100']);
    assert.deepEqual(await avisosDe(pagina), [], 'deu certo sem a tela: em silêncio');
  });
  await noEstudio(t, '/estudio?item=13', async (pagina) => {
    await mudarComCancelamentoEmVoo(pagina);
    await abrirPeca(pagina, 12);
    await no(pagina, () => (window as any).soltar.cancelar());
    assert.deepEqual(await GRAVACOES(pagina), TROCA);
    assert.deepEqual(await avisosDe(pagina), ['Peça agendada.']);
  });
  // Recusado sem a tela: o corretor fica sabendo; e o Estúdio reaberto relê a peça.
  await noEstudio(t, '/estudio?item=13', async (pagina) => {
    await mudarComCancelamentoEmVoo(pagina);
    await no(pagina, () => { const w = window as any; w.RECUSA = Object.assign(new Error('Conecte o Instagram para agendar no app.'), { status: 409, codigo: 'INSTAGRAM_DESCONECTADO' }); w.sairDoEstudio(); });
    await no(pagina, () => (window as any).abrirEstudio('/estudio?item=13'));
    await no(pagina, () => (window as any).soltar.cancelar());
    assert.deepEqual(await avisosDe(pagina), ['“Apartamento no Sudoeste” ficou sem agendamento: o novo horário não foi gravado. Conecte o Instagram para agendar no app.']);
    assert.match(await pagina.evaluate(() => (window as any).profundo((window as any).direita().querySelector('urbi-badge'))), /^Aprovada/);
  });
});

/** O aviso de longe da tela: não diz a peça nem a conta. */
const TROCA_EM_DUVIDA = 'Não deu para confirmar a mudança de horário de uma peça: ela pode estar sem agendamento. Abra o Estúdio na conta em que você estava e confira.';

test('Estúdio no Chromium: conta trocada no meio de "Mudar o horário": nada é enviado com a outra conta, e o corretor é avisado (O17, O30)', async (t) => {
  await noEstudio(t, '/estudio?item=13', async (pagina) => {
    await mudarComCancelamentoEmVoo(pagina);
    await no(pagina, () => (window as any).trocar(200));
    await no(pagina, () => (window as any).soltar.cancelar());
    assert.deepEqual(await GRAVACOES(pagina), [TROCA[0]]);
    assert.deepEqual(await pagina.evaluate(() => [(window as any).avisos, (window as any).alertasInteiros]), [[TROCA_EM_DUVIDA], []]);
  });
  // Trocada com o novo horário em voo: ele foi pedido na conta certa, mas não dá para saber se entrou.
  await noEstudio(t, '/estudio?item=13', async (pagina) => {
    await mudarComCancelamentoEmVoo(pagina);
    await no(pagina, () => { const w = window as any; w.segurar('agendar', /POST .*\/agendar$/); w.soltar.cancelar(); });
    await no(pagina, () => (window as any).trocar(200));
    await no(pagina, () => (window as any).soltar.agendar());
    assert.deepEqual(await GRAVACOES(pagina), TROCA);
    assert.deepEqual(await pagina.evaluate(() => (window as any).contas.filter((c: any[]) => /agend/.test(c[0])).map((c: any[]) => c[1])), ['100', '100']);
    assert.deepEqual(await avisosDe(pagina), [TROCA_EM_DUVIDA]);
  });
  // Na mesma conta, sem a tela: o cancelamento sem resposta avisa; o recusado não mudou nada.
  for (const [erro, avisos] of [['perdida', [TROCA_EM_DUVIDA]], ['recusa', []]] as const) {
    await noEstudio(t, '/estudio?item=13', async (pagina) => {
      await mudarComCancelamentoEmVoo(pagina);
      await no(pagina, () => (window as any).sairDoEstudio());
      await no(pagina, (erro: any) => (window as any).soltar.cancelar(erro === 'perdida' ? new TypeError('Failed to fetch') : Object.assign(new Error('A peça mudou.'), { status: 409, codigo: 'PECA_MUDOU' })), erro);
      assert.deepEqual(await GRAVACOES(pagina), [TROCA[0]]);
      assert.deepEqual(await avisosDe(pagina), avisos, erro);
    });
  }
});

test('Estúdio no Chromium: em outro app o novo horário não vai para a rota errada, e o corretor é avisado (O17, O30)', async (t) =>
  noEstudio(t, '/estudio?item=13', async (pagina) => {
    await mudarComCancelamentoEmVoo(pagina);
    await no(pagina, () => { history.pushState(null, '', '/outro_app/'); (window as any).irParaOutraApp(); });
    await no(pagina, () => (window as any).soltar.cancelar());
    assert.deepEqual(await GRAVACOES(pagina), [TROCA[0]]);
    assert.deepEqual(await avisosDe(pagina), [TROCA_EM_DUVIDA]);
  }));

/** As leituras da lista ficam em voo até `w.listas[i]()`, que responde com as peças daquele momento. */
const segurarListas = (pagina: any) =>
  no(pagina, () => {
    const w = window as any;
    w.listas = [];
    w.rota(/GET \/estudio\/pecas$/, () => new Promise((ok) => w.listas.push(() => ok({ dados: [...w.PECAS], total: w.PECAS.length, ia: true }))));
  });

test('Estúdio no Chromium: a releitura ultrapassada por outra não confirma nada: nem "Peça agendada", nem que a peça não foi criada (B10)', async (t) => {
  await noEstudio(t, '/estudio?item=13', async (pagina) => {
    await mudarComCancelamentoEmVoo(pagina);
    await segurarListas(pagina);
    await no(pagina, () => { const w = window as any; w.RECUSA = Object.assign(new Error('Conecte o Instagram para agendar no app.'), { status: 409, codigo: 'INSTAGRAM_DESCONECTADO' }); w.soltar.cancelar(); });
    await no(pagina, () => (window as any).recarregar());
    await no(pagina, () => (window as any).listas[0]());
    assert.deepEqual(await pagina.evaluate(() => [(window as any).avisos, (window as any).alertasInteiros]), [[], []], 'a lista da tela ainda é a velha: espera a leitura que vale');
    await no(pagina, () => (window as any).listas[1]());
    assert.deepEqual(await pagina.evaluate(() => [(window as any).avisos, (window as any).alertasInteiros]), [[], ['A peça ficou sem horário: O horário antigo foi cancelado e o novo não foi gravado. “Apartamento no Sudoeste” está sem agendamento. Conecte o Instagram para agendar no app.']]);
    assert.match(await pagina.evaluate(() => (window as any).profundo((window as any).direita().querySelector('urbi-badge'))), /^Aprovada/);
  });
  // A criação cuja resposta se perdeu: a peça só aparece na leitura que vale, e nada manda criar de novo.
  await noEstudio(t, '/estudio', async (pagina) => {
    await segurarListas(pagina);
    await no(pagina, () => {
      const w = window as any;
      w.rota(/POST \/estudio\/pedido$/, () => { w.PECAS = [{ ...w.PECAS[0], id: 970, formato: 'post_4x5', criado_em: new Date().toISOString() }, ...w.PECAS]; throw new TypeError('Failed to fetch'); });
      void w.criarNova();
    });
    await no(pagina, () => (window as any).recarregar());
    await no(pagina, () => (window as any).listas[0]());
    assert.doesNotMatch((await ler(pagina)).dir, /Failed|Não foi possível|não chegou/);
    await no(pagina, () => (window as any).listas[1]());
    assert.match((await avisosDe(pagina)).at(-1), /^A resposta demorou, mas 1 peça\(s\) foram criadas/);
    assert.equal((await ler(pagina)).url, '?item=970');
  });
});

test('Estúdio no Chromium: com a troca de horário em voo, o cartão não oferece desfazer (O31)', async (t) =>
  noEstudio(t, '/estudio?item=13', async (pagina) => {
    await mudarComCancelamentoEmVoo(pagina);
    const cartao = () => pagina.evaluate(() => { const w = window as any; const c = w.cartao('Publicação'); return { quando: /Quando: mudando o horário…/.test(w.profundo(c)), campo: !!w.campo(), botoes: w.botoes(c).filter((b: string) => !b.endsWith(':')), menu: w.itens(c) }; });
    assert.deepEqual(await cartao(), { quando: true, campo: false, botoes: [], menu: ['Publiquei por fora'] });
    await no(pagina, () => (window as any).soltar.cancelar());
    assert.deepEqual(await cartao(), { quando: false, campo: false, botoes: ['secundario:Mudar o horário'], menu: ['Publiquei por fora', 'Cancelar o agendamento'] });
  }));

test('Estúdio no Chromium: "Publicar agora" e "Tentar de novo" com "Agora" esperam a pendência; "Agendar" não (O34)', async (t) =>
  noEstudio(t, '/estudio?item=14', async (pagina) => {
    const AUTORIZACAO = 'O imóvel precisa de autorização de venda vigente para ser anunciado.';
    const botao = (rotulo: string) => pagina.evaluate((r: string) => [...(window as any).cartao('Publicação').querySelectorAll('urbi-botao')].find((b: any) => b.textContent.trim() === r)!.hasAttribute('desabilitado'), rotulo);
    await mudar(pagina, (a: any) => ((window as any).CHECAGEM = { ok: false, pendencias: [a], avisos: [] }), AUTORIZACAO);
    assert.equal(await botao('Agendar'), false);
    await no(pagina, () => (window as any).tocarChip('quando', 'agora'));
    assert.equal(await botao('Publicar agora'), true);
    assert.ok((await texto(pagina, 'Publicação')).includes(AUTORIZACAO), 'com o motivo à vista');
    await mudar(pagina, () => (window as any).por(3, { estado: 'erro', erro: 'O Instagram recusou.' }));
    assert.equal(await botao('Tentar de novo'), true);
    assert.ok((await texto(pagina, 'Publicação')).includes(AUTORIZACAO));
    await no(pagina, () => (window as any).tocarChip('quando', 'agendar'));
    assert.equal(await botao('Tentar de novo'), false);
    await no(pagina, () => (window as any).tocarChip('quando', 'agora'));
    await mudar(pagina, () => ((window as any).CHECAGEM = undefined));
    assert.equal(await botao('Tentar de novo'), false);
  }));

test('Estúdio no Chromium: a criação que não se sabe se valeu manda fazer o que dá para fazer ali (O36)', async (t) =>
  noEstudio(t, '/estudio', async (pagina) => {
    await no(pagina, () => { const w = window as any; w.rota(/POST \/estudio\/pedido$/, () => { throw new TypeError('Failed to fetch'); }); w.rota(/GET \/estudio\/pecas$/, () => { throw new TypeError('Failed to fetch'); }); void w.criarNova(); });
    const r = await ler(pagina);
    assert.match(r.dir, /a peça pode ter sido criada\. Use "Tentar de novo", no alto da tela, e confira a lista de peças antes de criar de novo\./);
    assert.ok((await pagina.evaluate(() => (window as any).botoes((window as any).direita()))).includes('secundario:Tentar de novo'), 'o botão citado existe');
  }));

test('Estúdio no Chromium: o novo horário que venceu com a confirmação aberta não cancela o antigo (O18)', async (t) =>
  noEstudio(t, '/estudio?item=13', async (pagina) => {
    await tocar(pagina, 'Mudar o horário');
    await no(pagina, () => {
      const w = window as any;
      w.digitar(new Date(Date.now() + 10 * 60e3).toLocaleString('sv-SE').slice(0, 16).replace(' ', 'T'));
      const agora = Date.now.bind(Date);
      w.AO_CONFIRMAR = () => {
        const D = Date;
        w.Date = class extends D { constructor(...a: any[]) { super(...((a.length ? a : [agora() + 3600e3]) as [])); } static now() { return agora() + 3600e3; } };
      };
    });
    await tocar(pagina, 'Agendar no novo horário');
    assert.equal((await pagina.evaluate(() => (window as any).perguntas)).length, 1);
    assert.deepEqual(await GRAVACOES(pagina), []);
    assert.match(await pagina.evaluate(() => (window as any).campo().getAttribute('erro')), /5 minutos/);
  }));

test('Estúdio no Chromium: sem a resposta do servidor, a tela não diz que nada aconteceu e relê a peça; a recusa traz o motivo (O19)', async (t) =>
  noEstudio(t, '/estudio?item=12', async (pagina) => {
    const casos: [string, () => Promise<void>, number, string, object][] = [
      ['aprovar', () => tocar(pagina, 'Aprovar e agendar'), 12, 'rascunho', { estado: 'aprovada', aprovada_em: '2026-01-01T00:00:00Z' }],
      ['agendar', () => tocar(pagina, 'Agendar'), 14, 'aprovada', { estado: 'agendada', agendada_para: '2099-01-01T12:00:00Z' }],
      ['publicar', async () => { await no(pagina, () => (window as any).tocarChip('quando', 'agora')); await tocar(pagina, 'Publicar agora'); }, 14, 'aprovada', { estado: 'publicada', publicada_em: '2026-01-01T00:00:00Z' }],
      ['cancelar-agendamento', () => no(pagina, () => (window as any).escolher((window as any).cartao('Publicação'), 'Cancelar o agendamento')), 13, 'agendada', { estado: 'aprovada', agendada_para: null }],
    ];
    for (const [rota, agir, id, estado, depois] of casos) {
      for (const como of ['perdida', 'recusa']) {
        await mudar(pagina, ([rota, id, estado, depois, como]: any) => {
          const w = window as any;
          const i = w.PECAS.findIndex((p: any) => p.id === id);
          w.por(i, { estado });
          w.alertasInteiros = [];
          w.rota(new RegExp(`POST .*/${rota}$`), () => {
            if (como === 'recusa') throw Object.assign(new Error('A peça mudou.'), { status: 409, codigo: 'PECA_MUDOU' });
            w.por(i, depois);
            throw new TypeError('Failed to fetch');
          });
        }, [rota, id, estado, depois, como]);
        await abrirPeca(pagina, id);
        const antes = await pagina.evaluate(() => (window as any).profundo((window as any).direita().querySelector('urbi-badge')));
        await agir();
        await pagina.waitForTimeout(100);
        const [alertas, selo] = await pagina.evaluate(() => { const w = window as any; return [w.alertasInteiros, w.profundo(w.direita().querySelector('urbi-badge'))]; });
        assert.equal(alertas.length, 1, `${rota} ${como}`);
        if (como === 'perdida') {
          assert.equal(alertas[0], 'Não deu para confirmar: A resposta não chegou, e a ação pode ter valido. Confira a situação da peça antes de repetir.', rota);
          assert.notEqual(selo, antes, `${rota}: a tela mostra como a peça ficou`);
        } else assert.match(alertas[0], /^(Não foi possível concluir|Não foi publicada): A peça mudou\.$/, rota);
      }
    }
  }));

test('Estúdio no Chromium: o atalho marcado é sempre o que vale, também quando o toque é ignorado (O20, O24)', async (t) =>
  noEstudio(t, '/estudio?item=12', async (pagina) => {
    const marcados = () => pagina.evaluate(() => ['sobre', 'formato'].map((c) => (window as any).$q(`urbi-chips-atalho[data-campo="${c}"]`).ativo));
    assert.deepEqual(await pagina.evaluate(() => (window as any).cartao('Publicação').querySelector('urbi-chips-atalho').opcoes.map((o: any) => o.rotulo)), ['Agora', 'Agendar']);
    await no(pagina, () => (window as any).tocarChip('quando', 'agora'));
    assert.equal(await pagina.evaluate(() => (window as any).cartao('Publicação').querySelector('urbi-chips-atalho').ativo), 'agora');
    assert.ok((await pagina.evaluate(() => (window as any).botoes((window as any).cartao('Publicação')))).includes('primario:Aprovar e publicar'));

    await no(pagina, () => { const w = window as any; w.SEGURAR_CRIAR = true; void w.criarNova({ formato: 'story' }); });
    assert.deepEqual(await marcados(), ['imovel', 'story']);
    await avisosDe(pagina);
    await no(pagina, () => (window as any).tocarChip('formato', 'carrossel'));
    await no(pagina, () => (window as any).tocarChip('sobre', 'tema'));
    assert.deepEqual(await marcados(), ['imovel', 'story']);
    assert.deepEqual(await avisosDe(pagina), [AGUARDE, AGUARDE]);
  }));

test('Estúdio no Chromium: com a criação em voo, o fim de outra operação não reabre "Preparar a peça" (O21)', async (t) =>
  noEstudio(t, '/estudio?item=14', async (pagina) => {
    // "Publicar agora" espera a confirmação; no meio, a criação começa; a publicação termina antes dela.
    await no(pagina, () => { const w = window as any; w.AO_CONFIRMAR = () => new Promise<void>((ok) => (w.confirmou = ok)); w.SEGURAR_CRIAR = true; w.tocarChip('quando', 'agora'); });
    await tocar(pagina, 'Publicar agora');
    await no(pagina, () => void (window as any).criarNova());
    await no(pagina, () => (window as any).confirmou());
    assert.deepEqual(await GRAVACOES(pagina), ['POST /estudio/pedido', 'POST /estudio/pecas/14/publicar']);
    const nova = () => pagina.evaluate(() => { const w = window as any; const b = w.$qa('urbi-botao').find((x: any) => x.textContent.trim() === 'Preparar a peça'); return [b.hasAttribute('desabilitado'), /Escrevendo os textos/.test(w.profundo(w.direita()))]; });
    assert.deepEqual(await nova(), [true, true]);
    await tocar(pagina, 'Preparar a peça');
    assert.equal((await GRAVACOES(pagina)).length, 2, 'uma criação só');
    await no(pagina, () => (window as any).criacoes[0]());
    assert.equal((await ler(pagina)).url, '?item=900', 'a peça criada abre');
  }));

test('Estúdio no Chromium: a legenda salva fica no campo já, mesmo se a releitura demorar ou falhar (O22)', async (t) =>
  noEstudio(t, '/estudio?item=12', async (pagina) => {
    await no(pagina, () => { const w = window as any; w.escrever('Texto salvo'); w.segurar('lista', /GET \/estudio\/pecas$/); });
    await tocar(pagina, 'Salvar');
    assert.equal(await pagina.evaluate(() => (window as any).legenda()), 'Texto salvo', 'antes da releitura');
    await no(pagina, () => (window as any).soltar.lista(new TypeError('Failed to fetch')));
    assert.equal(await pagina.evaluate(() => (window as any).legenda()), 'Texto salvo', 'a releitura falhou');
    assert.ok(!(await pagina.evaluate(() => (window as any).botoes((window as any).cartao('Legenda')))).includes('fantasma:Descartar'));
  }));

test('Estúdio no Chromium: quem grava os textos da peça e a IA que os reescreve não andam juntos (O23, O24)', async (t) =>
  noEstudio(t, '/estudio?item=12', async (pagina) => {
    await no(pagina, () => { const w = window as any; w.segurar('ia', /reescrever$/); w.segurar('salvar', /^PATCH/); w.formularios = []; });
    // A IA escrevendo: "Textos da arte" não abre na mesma peça; em outra, abre.
    await no(pagina, () => { const w = window as any; w.clicar(w.cartao('Legenda'), 'Reescrever'); w.clicar(w.cartao('Legenda'), 'Reescrever'); });
    assert.deepEqual([await GRAVACOES(pagina), await avisosDe(pagina)], [['POST /estudio/pecas/12/reescrever'], []], 'clique duplo: uma vez, sem aviso');
    await no(pagina, () => (window as any).escolher((window as any).cartao('Arte'), 'Textos da arte'));
    assert.deepEqual([await pagina.evaluate(() => (window as any).formularios.length), await avisosDe(pagina)], [0, [AGUARDE]]);
    await abrirPeca(pagina, 14);
    await no(pagina, () => (window as any).escolher((window as any).cartao('Arte'), 'Textos da arte'));
    assert.equal(await pagina.evaluate(() => (window as any).formularios.length), 1);
    await abrirPeca(pagina, 12);
    await no(pagina, () => (window as any).soltar.ia());
    await avisosDe(pagina);

    // E o contrário: com a legenda sendo salva, nem Reescrever nem Aprovar.
    await no(pagina, () => { const w = window as any; w.chamadas.length = 0; w.escrever('Texto novo'); });
    await no(pagina, () => { const w = window as any; w.clicar(w.cartao('Legenda'), 'Salvar'); w.clicar(w.cartao('Legenda'), 'Salvar'); });
    await tocar(pagina, 'Reescrever');
    await tocar(pagina, 'Aprovar e agendar');
    assert.deepEqual([await GRAVACOES(pagina), await avisosDe(pagina)], [['PATCH /estudio/pecas/12'], [AGUARDE, AGUARDE]]);
    await no(pagina, () => (window as any).soltar.salvar());
    assert.deepEqual(await avisosDe(pagina), ['Legenda salva.']);

    // Aprovar também grava a legenda (o CRECI): a IA espera; e outra peça é avisada, mas não o clique duplo.
    await no(pagina, () => { const w = window as any; w.chamadas.length = 0; w.segurar('aprovar', /aprovar$/); w.CONFIRMA = false; w.clicar(w.direita(), 'Aprovar e agendar'); w.clicar(w.direita(), 'Aprovar e agendar'); });
    assert.deepEqual(await avisosDe(pagina), []);
    await tocar(pagina, 'Reescrever');
    await abrirPeca(pagina, 14);
    await tocar(pagina, 'Agendar');
    assert.deepEqual([await GRAVACOES(pagina), await avisosDe(pagina)], [['POST /estudio/pecas/12/aprovar'], [AGUARDE, AGUARDE]]);
  }));

test('Estúdio no Chromium: a peça publicada diz onde saiu, só com o que ela guarda (O25)', async (t) =>
  noEstudio(t, '/estudio?item=20', async (pagina) => {
    for (const [extra, frase] of [
      [{ publicada_por: 'api', permalink: null }, 'Saiu no Instagram, publicada pelo app.'],
      [{ publicada_por: 'fora', permalink: 'https://instagram.com/p/x' }, 'Saiu no Instagram, publicada por fora do app.'],
      [{ publicada_por: 'fora', permalink: null }, 'Você registrou que publicou por fora do app.'],
      [{ publicada_por: null, permalink: 'https://instagram.com/p/x' }, 'Saiu no Instagram.'],
      [{ publicada_por: null, permalink: null }, null],
    ] as const) {
      await mudar(pagina, (x: any) => (window as any).por(4, x), extra);
      const c = await texto(pagina, 'Publicação');
      if (frase) assert.ok(c.includes(frase), `${frase} em ${c}`);
      else assert.doesNotMatch(c, /Saiu|por fora do app/);
      assert.doesNotMatch(c, /@corretor/, 'a conta em que saiu a peça não guarda');
    }
  }));

test('Estúdio no Chromium: "Baixar as imagens", "Destravar" (só depois de 15 minutos) e "Copiar a descrição" sem área de transferência (O27)', async (t) =>
  noEstudio(t, '/estudio?item=14', async (pagina) => {
    // Sem o Instagram: o botão baixa a imagem e a legenda, e mostra os links um a um.
    await mudar(pagina, () => ((window as any).IG = null));
    const baixados: string[] = [];
    pagina.on('download', (d: any) => baixados.push(d.suggestedFilename()));
    await tocar(pagina, 'Baixar as imagens');
    await pagina.waitForTimeout(400);
    assert.deepEqual(baixados.sort(), ['IM-0005-post_4x5-1.jpg', 'legenda.txt']);
    assert.equal((await avisosDe(pagina)).at(-1), 'Baixamos 1 imagem e a legenda. Publicou pelo Instagram? Marque "Publiquei por fora" no menu de Publicação.');
    // Por aprovar e publicada não têm o "Publiquei por fora": o aviso não o cita (O32).
    for (const [id, aviso] of [[12, 'Baixamos 1 imagem e a legenda. Falta aprovar a peça antes de publicar.'], [20, 'Baixamos 2 imagens e a legenda.']] as const) {
      await abrirPeca(pagina, id);
      await no(pagina, () => (window as any).escolher((window as any).cartao('Arte'), 'Baixar'));
      assert.equal((await avisosDe(pagina)).at(-1), aviso);
    }
    assert.ok((await pagina.evaluate(() => (window as any).botoes((window as any).cartao('Arte')))).includes('texto:Baixar imagem 1'));

    const publicando = (min: number) => mudar(pagina, (min: any) => (window as any).por(2, { estado: 'publicando', atualizado_em: new Date(Date.now() - min * 60e3).toISOString() }), min);
    await publicando(10);
    await abrirPeca(pagina, 13);
    assert.ok(!(await pagina.evaluate(() => (window as any).botoes((window as any).cartao('Publicação')))).some((b: string) => /Destravar/.test(b)), 'antes de 15 minutos não há botão');
    await publicando(20);
    await no(pagina, () => ((window as any).chamadas.length = 0));
    await tocar(pagina, 'Destravar');
    assert.deepEqual(await GRAVACOES(pagina), ['POST /estudio/pecas/13/destravar']);

    // Sem área de transferência a descrição aparece, para copiar à mão.
    await no(pagina, () => { Object.defineProperty(navigator, 'clipboard', { value: { writeText: async () => { throw new Error('negado'); } } }); (window as any).alertasInteiros = []; (window as any).avisos = []; });
    await abrirPeca(pagina, 11);
    await tocar(pagina, 'Copiar a descrição');
    const r = await pagina.evaluate(() => [(window as any).alertasInteiros, (window as any).avisos]);
    assert.equal(r[0].length, 1);
    assert.match(r[0][0], /^Descrição para o .+: Descrição da arte$/);
    assert.deepEqual(r[1], [], 'não diz que copiou');
  }));

test('Estúdio no Chromium: a legenda perto do limite mostra o contador, com as hashtags; a recusada continua no campo (#501)', async (t) =>
  noEstudio(t, '/estudio?item=12', async (pagina) => {
    const campo = () => pagina.evaluate(() => { const c = (window as any).cartao('Legenda'); const t = c.querySelector('urbi-textarea'); return { texto: (window as any).profundo(c), erro: t.getAttribute('erro') ?? t.erro ?? '', valor: t.valor }; });
    assert.doesNotMatch((await campo()).texto, /de 2\.200/, 'longe do limite não há contador');
    await no(pagina, () => (window as any).escrever('a'.repeat(2190)));
    let c = await campo();
    assert.match(c.texto, /2\.200 de 2\.200 caracteres, contando as hashtags/);
    assert.equal(c.erro, '');
    await no(pagina, () => (window as any).escrever('a'.repeat(2195)));
    c = await campo();
    assert.equal(c.erro, 'Com as hashtags são 2.205 caracteres e o limite é 2.200. Tire 5 para aprovar.');
    await no(pagina, () => {
      const w = window as any;
      w.escrever('a'.repeat(2201));
      w.rota(/PATCH .*\/12$/, () => { throw Object.assign(new Error('Confira os textos.'), { status: 422, codigo: 'DADOS_INVALIDOS', detalhes: ['A legenda tem 2.201 caracteres e o limite é 2.200. Tire 1 e salve de novo.'] }); });
    });
    assert.equal((await campo()).erro, 'A legenda tem 2.201 caracteres e o limite é 2.200. Tire 1 para salvar.');
    await tocar(pagina, 'Salvar');
    assert.deepEqual(await pagina.evaluate(() => (window as any).alertasInteiros), ['Não foi possível concluir: A legenda tem 2.201 caracteres e o limite é 2.200. Tire 1 e salve de novo.']);
    assert.equal((await campo()).valor.length, 2201, 'o digitado não some na recusa');
  }));

test('Estúdio no Chromium: "Aprovar" que perde para outra aprovação avisa e relê a peça (#501)', async (t) =>
  noEstudio(t, '/estudio?item=12', async (pagina) => {
    await no(pagina, () => {
      const w = window as any;
      w.IG = null;
      w.recarregar();
      w.rota(/POST .*\/12\/aprovar$/, () => { w.por(1, { estado: 'aprovada', aprovada_em: new Date().toISOString() }); throw Object.assign(new Error('A peça mudou ou já foi aprovada.'), { status: 409, codigo: 'PECA_MUDOU' }); });
    });
    await tocar(pagina, 'Aprovar');
    assert.deepEqual(await pagina.evaluate(() => (window as any).alertasInteiros), ['Não foi possível concluir: A peça mudou ou já foi aprovada.']);
    assert.match(await pagina.evaluate(() => (window as any).profundo((window as any).direita().querySelector('urbi-badge'))), /^Aprovada/);
  }));
