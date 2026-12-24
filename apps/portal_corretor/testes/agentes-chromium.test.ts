import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { build } from 'esbuild';
import { CARTAO_PORTEIRO, CATALOGO_AGENTES, DELEGACOES_POR_MODELO } from '../comum/agentes';

// Ajustes › Agentes (rodada 5, R5-22, roteiro § 7.2) no DOM de verdade (Chromium): os números do dia, os cinco
// cartões (a chave só onde a rota deixa) e o aviso de custo; o agente aberto por `?agente=`, com o nome e o
// Voltar "Agentes" no cabeçalho e só as partes que `GET /agentes` devolve para ele. As gravações saem pelo
// PATCH com a versão lida; a que falha devolve a chave ao gravado; verbo travado não destrava por nada.
// Os primitivos `urbi-*` são elementos sem registro, menos dois dublês que agem como os de verdade no que o
// teste mede: `urbi-lista` desenha as linhas e `urbi-toggle` vira sozinho ao clique e ao teclado, salvo travado.

function playwright(): any {
  try {
    return createRequire(import.meta.url)('playwright');
  } catch {
    return null;
  }
}

const ORIGEM = 'https://app.exemplo';
// Por extenso, e não pela constante da tela: apagar uma frase derruba o teste.
const AVISOS = [
  'Cada agente roda na sua conta de IA: você conecta e o custo é seu. O que o agente lê vai para essa conta.',
  'O Negociador recebe o mandato da negociação que você delegou a ele (o mínimo que o proprietário aceita, o alvo e a alternativa) para negociar dentro do limite; o Porteiro e o Mensageiro nunca recebem esses valores.',
];
const delegacoes = (m: 'negociador' | 'mensageiro') => JSON.stringify(DELEGACOES_POR_MODELO[m].map((d) => ({ ...d, ...(d.delegavel ? { delegado: false } : {}) })));
const listas = (m: 'negociador' | 'meu_agente' | 'atendente_site') => {
  const { nome, funcao, habilidades, contexto_liberado, nunca_entra, texto_estado } = CATALOGO_AGENTES[m];
  return JSON.stringify({ modelo: m, nome, funcao, habilidades, contexto_liberado, nunca_entra, texto_estado });
};

const ENTRADA = `
import { render } from 'lit';
import { renderAjustes, cabecalhoAjustes } from './frontend/telas/ajustes';
customElements.define('urbi-lista', class extends HTMLElement {
  set itens(v) { this._i = v; this.pintar(); }
  get itens() { return this._i; }
  set render_item(f) { this._f = f; this.pintar(); }
  get render_item() { return this._f; }
  pintar() { if (this._i && this._f) render(this._i.map((x) => this._f(x)), this); }
});
customElements.define('urbi-toggle', class extends HTMLElement {
  connectedCallback() {
    this.tabIndex = 0;
    const virar = () => {
      if (this.hasAttribute('disabled')) return;
      this.checked = !this.checked;
      this.dispatchEvent(new CustomEvent('urbi-toggle:change', { detail: this.checked, bubbles: true, composed: true }));
    };
    this.addEventListener('click', virar);
    this.addEventListener('keydown', (e) => (e.key === ' ' || e.key === 'Enter') && virar());
  }
});
window.cabecalho = cabecalhoAjustes;
window.chamadas = [];
window.CONTA = 100;
window.banco = window.banco ?? {
  negociador: { ...${listas('negociador')}, estado: 'ligado', pode_ligar: true, permissoes: [], delegacoes: ${delegacoes('negociador')},
    limite: { dia: 300, usados_hoje: 4, min: 1, max: 1000 }, uso_mes: { tokens: 18230, tokens_completo: true, custo_reais: null },
    ia_disponivel: !window.semIa, versao: 3, conexao: { ativa: true, ultimo_sinal_em: new Date().toISOString() },
    resumo_dia: { lidas: 3, resolvidas_sem_voce: 2, escaladas: 1, texto_fora_do_ar: null } },
  meu_agente: { ...${listas('meu_agente')}, estado: 'ativacao_assistida', pode_ligar: false, permissoes: [], delegacoes: [], limite: null, uso_mes: null, versao: 0 },
  atendente_site: { ...${listas('atendente_site')}, estado: 'desligado', pode_ligar: true, delegacoes: [],
    permissoes: [{ acao: 'combinar', rotulo: 'Combinar preço ou visita', valor: 'Nunca', editavel: false }],
    limite: { dia: 100, usados_hoje: 0, min: 1, max: 300 }, uso_mes: { tokens: null, tokens_completo: false, custo_reais: null }, ia_disponivel: true, bloqueio: window.bloqueio ?? null, versao: 1 },
  mensageiro: { modelo: 'mensageiro', nome: 'Mensageiro', estado: 'em_breve', pode_ligar: true, funcao: 'Atende pelo seu WhatsApp.', habilidades: [], contexto_liberado: [], nunca_entra: [], texto_estado: 'Chega com a conexão do WhatsApp.', permissoes: [],
    delegacoes: ${delegacoes('mensageiro')}, limite: null, uso_mes: null, versao: 0,
    conexao: { ativa: false, ultimo_sinal_em: null }, resumo_dia: { lidas: 17, resolvidas_sem_voce: 15, escaladas: 1, texto_fora_do_ar: window.fora ?? null } },
  porteiro: { modelo: 'porteiro', nome: 'Porteiro', estado: 'em_breve', pode_ligar: false, funcao: 'Lê tudo.', habilidades: [], contexto_liberado: [], nunca_entra: [], texto_estado: ${JSON.stringify(CARTAO_PORTEIRO.texto_estado)}, permissoes: [], delegacoes: [], limite: null, uso_mes: null, versao: 0,
    conexao: window.semConexao ? { ativa: false, ultimo_sinal_em: window.sinalAntigo ?? null } : { ativa: true, ultimo_sinal_em: new Date().toISOString() }, resumo_dia: { lidas: window.semResumo ? null : 23, resolvidas_sem_voce: 18, escaladas: 2, texto_fora_do_ar: null } },
};
const historico = Array.from({ length: 23 }, (_, i) => ({ em: new Date().toISOString(), negociacao_id: i, cliente_nome: 'Cliente ' + i, rotulo: 'Sugeriu contraproposta' }));
window.urbiVerso = {
  subRota: () => location.pathname.replace(/^\\/portal_corretor/, '') || '/',
  href: (s) => '/portal_corretor' + s,
  navegarSub: (s) => { history.pushState(null, '', '/portal_corretor' + s); desenhar(); },
  usuario: () => ({ id: 1, nome: 'Marina' }),
  contexto: () => ({ conta: { resolucao: 'escopado', contas: [{ id: window.CONTA, nome: 'A' }], contaEscrita: window.CONTA } }),
  notificar: (m) => window.chamadas.push('NOTIFICAR ' + m),
  alertar: async (o) => window.chamadas.push('ALERTAR ' + o.mensagem),
  api: async (rota, op) => {
    window.chamadas.push(op?.method ? op.method + ' ' + rota + ' ' + (op.body ?? '') : rota);
    const [caminho] = rota.split('?');
    if (caminho === '/agentes') {
      if (window.leituraFalha) throw new Error('sem rede');
      return { agentes: structuredClone(Object.values(window.banco)), precisa_de_voce: window.semPrecisa ? null : window.semEspera ? 0 : 2 };
    }
    if (op?.method === 'PATCH') {
      const a = window.banco[caminho.split('/').pop()];
      const corpo = JSON.parse(op.body);
      await window.segurar;
      if (window.recusa) { const e = window.recusa; window.recusa = null; throw Object.assign(new Error('Recusado.'), { codigo: e }); }
      if ('ligado' in corpo) a.estado = corpo.ligado ? 'ligado' : 'desligado';
      if (corpo.limite_dia) a.limite.dia = corpo.limite_dia;
      for (const [v, d] of Object.entries(corpo.delegacoes ?? {})) a.delegacoes.find((x) => x.verbo === v).delegado = d;
      a.versao++;
      return structuredClone(a);
    }
    if (caminho === '/agentes/negociador/historico') {
      // A espera curta de verdade faz uma releitura em laço aparecer como contagem, sem travar a página.
      await new Promise((r) => setTimeout(r, 5));
      await window.segurarHistorico;
      if (window.historicoFalha) throw new Error('sem rede');
      const p = Number(new URLSearchParams(rota.split('?')[1]).get('pagina'));
      return { itens: historico.slice((p - 1) * 20, p * 20), total: 23, pagina: p };
    }
    if (caminho === '/negociador/config') return { ligado: true, conduz_padrao: 'ia', gatilhos: {}, estilo: 'cooperativo', instrucoes_corretor: null };
    if (caminho === '/negociador/objecoes') return { dados: [] };
    if (caminho === '/conexoes') return { instagram: null, disponivel: true, retorno: '' };
    return {};
  },
};
const raiz = document.getElementById('raiz');
const desenhar = () => render(renderAjustes(desenhar), raiz);
window.desenhar = desenhar;
desenhar();
`;

const PROFUNDO = `
window.profundo = (no) => {
  if (!no) return '';
  const partes = [];
  const andar = (n) => {
    if (n.nodeType === 3) partes.push(n.textContent);
    if (n.nodeType === 1) for (const a of ['titulo', 'mensagem', 'submensagem', 'label', 'rotulo']) if (n.getAttribute(a)) partes.push(n.getAttribute(a));
    if (n.shadowRoot) andar(n.shadowRoot);
    for (const f of n.childNodes) andar(f);
  };
  andar(no);
  return partes.join(' ').replace(/\\s+/g, ' ').trim();
};
window.todos = (seletor, raiz = document) => {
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
window.tela = () => window.todos('pc-ajustes-agentes')[0];
window.cartao = (titulo) => window.todos('urbi-card', window.tela()).find((c) => c.getAttribute('titulo') === titulo);
window.chave = (nome, raiz) => window.todos('urbi-toggle', raiz ?? window.tela()).find((t) => t.ariaLabel === nome);
window.botao = (texto, raiz) => window.todos('urbi-botao', raiz ?? window.tela()).find((b) => b.textContent.trim() === texto);
`;

let pagina64: Promise<string> | null = null;
/** O pacote é o mesmo em todos os casos: monta uma vez. */
const html = () =>
  (pagina64 ??= build({ stdin: { contents: ENTRADA, resolveDir: process.cwd(), loader: 'ts' }, bundle: true, write: false, format: 'iife', target: 'es2022', tsconfig: 'tsconfig.json', logLevel: 'silent' }).then(
    (p) => `<!doctype html><html><head><meta charset="utf-8"></head><body><div id="raiz"></div><script>${PROFUNDO}</script><script>${p.outputFiles[0].text}</script></body></html>`,
  ));

interface Contexto {
  p: any;
  abrir(busca: string): Promise<void>;
  ler(): Promise<{ url: string; texto: string; abas: string[]; cabecalho: any; estilos: number; ativa: string | null }>;
  /** Roda na página e espera a tela assentar. */
  agir(fn: (a: any) => unknown, arg?: unknown): Promise<any>;
  chamadas(): Promise<string[]>;
  aba(id: string): Promise<void>;
}

function caso(nome: string, fn: (c: Contexto) => Promise<void>, { largura = 1440, antes = {} as Record<string, unknown> } = {}) {
  test(`Agentes no Chromium: ${nome}`, async (t) => {
    const pw = playwright();
    if (!pw) return t.skip('Playwright não instalado neste ambiente');
    const corpo = await html();
    const navegador = await pw.chromium.launch();
    try {
      const p = await navegador.newPage({ viewport: { width: largura, height: 900 } });
      const erros: string[] = [];
      p.on('pageerror', (e: Error) => erros.push(e.message));
      await p.addInitScript((o: object) => Object.assign(window, o), antes);
      await p.route(`${ORIGEM}/**`, (r: any) => r.fulfill({ contentType: 'text/html', body: corpo }));
      const assentar = () => p.waitForTimeout(80);
      const agir = async (f: any, arg?: unknown) => {
        const r = await p.evaluate(f, arg);
        await assentar();
        return r;
      };
      await fn({
        p,
        agir,
        abrir: async (busca) => (await p.goto(`${ORIGEM}/portal_corretor/ajustes${busca}`), assentar()),
        ler: () =>
          p.evaluate(() => {
            const w = window as any;
            return {
              url: location.pathname + location.search,
              texto: w.profundo(w.tela()),
              abas: (w.todos('urbi-abas', w.tela())[0]?.abas ?? []).map((a: any) => a.label),
              cabecalho: w.cabecalho(),
              estilos: w.todos('#raiz style, #raiz [style]').length + w.todos('style, [style]', w.tela()).length,
              ativa: w.todos('urbi-nav')[0]?.getAttribute('ativo') ?? null,
            };
          }),
        chamadas: () => p.evaluate(() => (window as any).chamadas),
        aba: (id) => agir((i: string) => (window as any).todos('urbi-abas')[0].dispatchEvent(new CustomEvent('urbi:aba-selecionar', { detail: { id: i } })), id),
      });
      assert.deepEqual(erros, [], 'sem erro de página');
    } finally {
      await navegador.close();
    }
  });
}

caso('os números do dia, os cinco cartões na ordem, a chave só onde a rota deixa e o aviso de custo inteiro', async (c) => {
  await c.abrir('?aba=agentes');
  const r = await c.ler();
  assert.equal(r.ativa, 'agentes');
  assert.deepEqual(await c.p.evaluate(() => (window as any).todos('urbi-kpi').map((k: any) => [k.getAttribute('rotulo'), k.valor])), [['Lidas hoje', '23'], ['Resolvidas sem você', '18'], ['Passadas a você', '2']]);
  const cartoes = await c.p.evaluate(() => (window as any).todos('urbi-card', (window as any).tela()).map((x: any) => [x.getAttribute('titulo'), (window as any).todos('urbi-toggle', x).map((t: any) => t.ariaLabel)]));
  assert.deepEqual(cartoes, [['Porteiro', []], ['Mensageiro', []], ['Negociador', ['Ligar o Negociador']], ['Meu agente', []], ['Atendente do site', ['Ligar o Atendente do site']]]);
  assert.equal(await c.p.evaluate(() => (window as any).todos('urbi-card', (window as any).todos('urbi-grid', (window as any).tela())[1]).length), 5, 'a grade tem um cartão por agente');
  for (const t of ['Só classifica', 'Chega com o WhatsApp', 'Ativação assistida', 'Ligado', 'Desligado', 'Conectado', 'Sem sinal', '2 negociações esperando você', 'Ver nas Negociações', ...AVISOS]) assert.ok(r.texto.includes(t), t);
  assert.equal(await c.p.evaluate(() => (window as any).botao('Ver nas Negociações').getAttribute('href')), '/portal_corretor/clientes?visao=negociacoes&neg=voce');
  assert.equal(r.estilos, 0, 'nenhum <style> nem style= na tela');
  const menu = await c.p.evaluate(() => (window as any).todos('urbi-nav')[0].secoes.flatMap((g: any) => g.itens).find((i: any) => i.id === 'agentes').descricao);
  assert.equal(menu, '1 ligado · 1 em breve');
  assert.match(await c.p.evaluate(() => (window as any).profundo(document.body)), /Negociador ligado\. Hoje resolveram 18 de 23 sem você\./);
});

caso('fora do ar, sem IA e Página fora do ar avisam no cartão; o Atendente bloqueado não liga', async (c) => {
  await c.abrir('?aba=agentes');
  const r = await c.ler();
  for (const t of ['O Mensageiro ficou fora do ar das 9h às 10h.', 'IA indisponível nesta instância: o Negociador fica parado', 'Publique a Página para ligar.']) assert.ok(r.texto.includes(t), t);
  assert.deepEqual(await c.p.evaluate(() => (window as any).todos('urbi-kpi').map((k: any) => k.valor)), ['—', '—', '—'], 'sem contagem não vira zero');
  await c.agir(() => (window as any).chave('Ligar o Atendente do site').click());
  assert.ok(!(await c.chamadas()).some((x) => x.startsWith('PATCH')));
}, { antes: { fora: 'O Mensageiro ficou fora do ar das 9h às 10h.', semIa: true, bloqueio: 'pagina_fora_do_ar', semResumo: true } });

caso('sem a contagem das negociações, a frase e o caminho para as Negociações continuam', async (c) => {
  await c.abrir('?aba=agentes');
  assert.match((await c.ler()).texto, /Negociações esperando você aparecem aqui\./);
  assert.equal(await c.p.evaluate(() => (window as any).botao('Ver nas Negociações').getAttribute('href')), '/portal_corretor/clientes?visao=negociacoes');
}, { antes: { semPrecisa: true } });

caso('sem nenhuma negociação esperando, o atalho abre a lista sem o filtro', async (c) => {
  await c.abrir('?aba=agentes');
  assert.match((await c.ler()).texto, /Nenhuma negociação esperando você\./);
  assert.equal(await c.p.evaluate(() => (window as any).botao('Ver nas Negociações').getAttribute('href')), '/portal_corretor/clientes?visao=negociacoes');
}, { antes: { semEspera: true } });

caso('leitura que falha diz que falhou e não mostra cartão nenhum como ligado', async (c) => {
  await c.abrir('?aba=agentes');
  const r = await c.ler();
  assert.match(r.texto, /Não deu para carregar os agentes\. sem rede/);
  assert.doesNotMatch(r.texto, /Ligado|Conectado/);
  await c.agir(() => {
    (window as any).leituraFalha = false;
    (window as any).botao('Tentar de novo').click();
  });
  assert.match((await c.ler()).texto, /Lidas hoje/);
}, { antes: { leituraFalha: true } });

caso('a chave grava pelo PATCH com a versão lida; recusada ou em conflito, volta ao gravado', async (c) => {
  await c.abrir('?aba=agentes');
  const ligada = () => c.p.evaluate(() => (window as any).chave('Ligar o Negociador').checked);
  await c.agir(() => (window as any).chave('Ligar o Negociador').click());
  assert.ok((await c.chamadas()).includes('PATCH /agentes/negociador {"ligado":false,"versao":3}'));
  assert.equal(await ligada(), false);
  await c.agir(() => {
    (window as any).recusa = 'ERRO';
    (window as any).chave('Ligar o Negociador').click();
  });
  assert.ok((await c.chamadas()).includes('PATCH /agentes/negociador {"ligado":true,"versao":4}'));
  assert.ok((await c.chamadas()).some((x) => x.startsWith('ALERTAR ')));
  assert.equal(await ligada(), false, 'a chave recusada volta');
  await c.agir(() => {
    (window as any).recusa = 'VERSAO_CONFLITO';
    (window as any).chamadas = [];
    (window as any).chave('Ligar o Negociador').click();
  });
  const chamadas = await c.chamadas();
  assert.ok(chamadas.includes('NOTIFICAR Alguém mudou estes ajustes agora. Recarregamos para você.'), JSON.stringify(chamadas));
  assert.ok(chamadas.includes('/agentes'), 'recarregou');
  assert.equal(await ligada(), false);
});

caso('conta trocada com a gravação em voo: a resposta não muda a tela, não avisa e nada mais é gravado', async (c) => {
  await c.abrir('?aba=agentes');
  await c.agir(() => {
    const w = window as any;
    w.segurar = new Promise((r) => (w.soltar = r));
    w.chave('Ligar o Negociador').click();
  });
  await c.agir(() => {
    const w = window as any;
    w.CONTA = 200;
    w.chamadas = [];
    w.soltar();
  });
  // A resposta (desligado) é da conta antiga: a chave e o selo seguem com o que estava na tela.
  assert.equal(await c.p.evaluate(() => (window as any).chave('Ligar o Negociador').checked), true);
  assert.ok(!(await c.p.evaluate(() => (window as any).profundo((window as any).cartao('Negociador')))).includes('Desligado'));
  await c.agir(() => (window as any).chave('Ligar o Atendente do site').click());
  assert.deepEqual((await c.chamadas()).filter((x) => /^(PATCH|ALERTAR|NOTIFICAR)/.test(x)), []);
});

caso('Mensageiro: abre pelo cartão e por /ajustes/mensageiro, sem chave nem abas, com as permissões', async (c) => {
  await c.abrir('?aba=agentes');
  await c.agir(() => (window as any).todos('urbi-botao', (window as any).cartao('Mensageiro')).find((b: any) => b.textContent.trim() === 'Abrir').click());
  let r = await c.ler();
  assert.equal(r.url, '/portal_corretor/ajustes?aba=agentes&agente=mensageiro');
  assert.deepEqual([r.cabecalho.titulo, r.cabecalho.voltar], ['Mensageiro', { texto: 'Agentes', sub: '/ajustes?aba=agentes' }]);
  assert.match(r.cabecalho.subtitulo, /Recebe do Porteiro/);
  assert.deepEqual(r.abas, []);
  assert.match(r.texto, /Chega com a conexão do WhatsApp .*Em breve/);
  assert.match(r.texto, /Hoje: 17 lidas · 15 resolvidas sem você · 1 passadas a você/);
  assert.match(r.texto, /O que ele faz sozinho · 0 de 7/);
  assert.equal(await c.p.evaluate(() => !!(window as any).chave('Ligar o Mensageiro')), false);
  await c.agir(() => (window as any).chave('Deixar o Mensageiro fazer: Responder clientes').click());
  assert.ok((await c.chamadas()).includes('PATCH /agentes/mensageiro {"delegacoes":{"responder":true},"versao":0}'), JSON.stringify(await c.chamadas()));
  assert.match((await c.ler()).texto, /O que ele faz sozinho · 1 de 7/);
  for (const e of ['?aba=mensageiro', '/mensageiro']) {
    await c.abrir(e);
    r = await c.ler();
    assert.equal(r.cabecalho.titulo, 'Mensageiro', e);
    assert.equal(r.ativa, 'agentes');
  }
  // Clicar em Agentes no menu, com um agente aberto, devolve os cartões.
  await c.agir(() => (window as any).todos('urbi-nav')[0].dispatchEvent(new CustomEvent('urbi:nav-selecionar', { detail: { id: 'agentes' } })));
  assert.match((await c.ler()).texto, /Lidas hoje/);
});

caso('nenhum verbo travado destrava: nem por clique, nem por teclado, nem pelo endereço', async (c) => {
  for (const [agente, travados] of [['negociador', 3], ['mensageiro', 5]] as const) {
    await c.abrir(`?aba=agentes&agente=${agente}&secao=permissoes&delegar=aceite_final&aceite_final=true`);
    const n = await c.agir(() => {
      const w = window as any;
      const lista = w.todos('urbi-toggle', w.cartao('Sempre passa por você'));
      for (const t of lista) {
        t.click();
        t.focus();
        for (const key of [' ', 'Enter']) t.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
        // Mesmo destravado à força no elemento, não há gesto ligado a ele.
        t.removeAttribute('disabled');
        t.click();
        t.dispatchEvent(new CustomEvent('urbi-toggle:change', { detail: true, bubbles: true, composed: true }));
      }
      return lista.length;
    });
    assert.equal(n, travados, agente);
    assert.ok(!(await c.chamadas()).some((x) => /^(PATCH|PUT|POST)/.test(x)), `${agente}: ${JSON.stringify(await c.chamadas())}`);
  }
});

caso('Porteiro ainda sem conexão: mostra o texto de estado e não atribui a ele o que o app faz', async (c) => {
  await c.abrir('?aba=agentes&agente=porteiro');
  const r = await c.ler();
  assert.equal(r.cabecalho.titulo, 'Porteiro');
  assert.deepEqual(r.abas, []);
  assert.equal(await c.p.evaluate(() => (window as any).todos('urbi-toggle').length), 0);
  for (const t of ['Só classifica', 'Chega com a conexão dos agentes. Até lá, as entradas são classificadas pela regra do app.', 'Anota na linha do tempo o que aconteceu', 'Passa a decisão para você', 'Sempre que não cabe a um agente', 'Hoje: 23 lidas']) assert.ok(r.texto.includes(t), t);
  assert.doesNotMatch(r.texto, /sempre ligado|O Porteiro faz sempre/);
}, { antes: { semConexao: true } });

caso('Porteiro que já deu sinal e está sem: não diz que ainda chega nem que está funcionando', async (c) => {
  await c.abrir('?aba=agentes&agente=porteiro');
  const r = await c.ler();
  for (const t of ['Não há o que ligar nem desligar.', 'Sempre que não cabe a um agente', 'Sem sinal', 'Último sinal:']) assert.ok(r.texto.includes(t), t);
  assert.doesNotMatch(r.texto, /Chega com a conexão dos agentes|sempre ligado|O Porteiro faz sempre|Conectado/);
}, { antes: { semConexao: true, sinalAntigo: '2026-01-01T12:00:00.000Z' } });

caso('Porteiro conectado: diz que está sempre ligado, sem dizer que ainda chega', async (c) => {
  await c.abrir('?aba=agentes&agente=porteiro');
  const r = await c.ler();
  for (const t of ['Está sempre ligado: não há o que ligar nem desligar.', 'O Porteiro faz sempre que não cabe a um agente']) assert.ok(r.texto.includes(t), t);
  assert.doesNotMatch(r.texto, /Chega com a conexão dos agentes/);
});

caso('Negociador aberto: as três partes, a permissão, o limite por dia e o histórico em páginas', async (c) => {
  await c.abrir('?aba=agentes&agente=negociador');
  let r = await c.ler();
  assert.deepEqual(r.abas, ['O que faz', 'Permissões', 'Histórico']);
  for (const t of ['Ligado', 'O que faz', 'O que pode ver', 'Onde nunca entra', 'Preço, desconto e acordo final são sempre seus.', ...CATALOGO_AGENTES.negociador.nunca_entra]) assert.ok(r.texto.includes(t), t);
  assert.ok(!(await c.chamadas()).some((x) => x.includes('/historico')), 'o histórico só é lido na aba dele');
  await c.aba('permissoes');
  r = await c.ler();
  assert.equal(r.url, '/portal_corretor/ajustes?aba=agentes&agente=negociador&secao=permissoes');
  for (const t of ['O que ele faz sozinho · 0 de 1', 'pergunta antes', 'o que já foi enviado ao cliente não se desfaz', 'Limite por dia', 'Hoje ele usou 4 de 300 . Ao chegar no limite, a negociação passa para você.', '18.230 tokens no mês · custo em reais: —', 'pedido ao shell 27']) assert.ok(r.texto.includes(t), t);
  assert.equal(await c.p.evaluate(() => (window as any).todos('urbi-barra-progresso')[0].getAttribute('valor')), String(4 / 300));
  await c.agir(() => (window as any).chave('Deixar o Negociador fazer: Responder contraproposta').click());
  assert.ok((await c.chamadas()).includes('PATCH /agentes/negociador {"delegacoes":{"negociar":true},"versao":3}'), JSON.stringify(await c.chamadas()));
  assert.match((await c.ler()).texto, /1 de 1 .*faz sozinho/);
  const limite = (valor: number | null) => c.agir((v: number | null) => (window as any).todos('urbi-input-numero')[0].dispatchEvent(new CustomEvent('urbi:input-numero-change', { detail: { valor: v } })), valor);
  for (const v of [0, 1001, null]) {
    await limite(v);
    await c.agir(() => (window as any).botao('Salvar o limite').click());
    assert.match((await c.ler()).texto, /Use um número de 1 a 1\.000/);
  }
  assert.ok(!(await c.chamadas()).some((x) => x.includes('limite_dia')));
  await limite(50);
  await c.agir(() => (window as any).botao('Salvar o limite').click());
  assert.ok((await c.chamadas()).includes('PATCH /agentes/negociador {"limite_dia":50,"versao":4}'));
  // Recarregar o endereço mantém o agente e a parte.
  await c.aba('historico');
  await c.p.reload();
  await c.p.waitForTimeout(100);
  const linhas = () => c.p.evaluate(() => (window as any).todos('urbi-lista', (window as any).cartao('O que ele fez'))[0].itens.length);
  assert.equal(await linhas(), 10);
  await c.agir(() => (window as any).botao('Ver mais antigos').click());
  assert.equal(await linhas(), 20);
  await c.agir(() => (window as any).botao('Ver mais antigos').click());
  assert.equal(await linhas(), 23);
  assert.equal(await c.p.evaluate(() => !!(window as any).botao('Ver mais antigos')), false);
  // "Configurar o Negociador" abre a seção dele, sem levar o agente no endereço.
  await c.agir(() => (window as any).botao('Configurar o Negociador').click());
  r = await c.ler();
  assert.equal(r.url, '/portal_corretor/ajustes?aba=negociador');
  assert.equal(r.ativa, 'negociador');
});

const leiturasDoHistorico = async (c: Contexto) => (await c.chamadas()).filter((x) => x.includes('/historico')).length;

caso('conta trocada com o histórico em voo: nenhuma leitura nova', async (c) => {
  await c.abrir('?aba=agentes&agente=negociador');
  await c.agir(() => {
    const w = window as any;
    w.segurarHistorico = new Promise((r) => (w.soltarHistorico = r));
  });
  await c.aba('historico');
  assert.equal(await leiturasDoHistorico(c), 1);
  await c.agir(() => {
    const w = window as any;
    w.CONTA = 200;
    w.soltarHistorico();
  });
  await c.p.waitForTimeout(200);
  assert.equal(await leiturasDoHistorico(c), 1);
});

caso('histórico que falha: uma leitura só e "Tentar de novo"', async (c) => {
  await c.abrir('?aba=agentes&agente=negociador&secao=historico');
  await c.p.waitForTimeout(200);
  assert.match((await c.ler()).texto, /Não deu para carregar o histórico\./);
  assert.equal(await leiturasDoHistorico(c), 1);
  await c.agir(() => {
    (window as any).historicoFalha = false;
    (window as any).botao('Tentar de novo').click();
  });
  assert.equal(await leiturasDoHistorico(c), 2);
  assert.equal(await c.p.evaluate(() => (window as any).todos('urbi-lista', (window as any).cartao('O que ele fez'))[0].itens.length), 10);
}, { antes: { historicoFalha: true } });

caso('o limite digitado sobrevive à chave que grava; em conflito ou recusa, o campo volta ao gravado relido', async (c) => {
  await c.abrir('?aba=agentes&agente=negociador&secao=permissoes');
  const campo = () => c.p.evaluate(() => (window as any).todos('urbi-input-numero')[0].valor);
  const digitar = () => c.agir(() => (window as any).todos('urbi-input-numero')[0].dispatchEvent(new CustomEvent('urbi:input-numero-change', { detail: { valor: 50 } })));
  const tocar = () => c.agir(() => (window as any).chave('Deixar o Negociador fazer: Responder contraproposta').click());
  await digitar();
  await tocar();
  assert.equal(await campo(), 50);
  await c.agir(() => {
    const w = window as any;
    w.banco.negociador.limite.dia = 120; // mudado em outro lugar
    w.recusa = 'VERSAO_CONFLITO';
    w.botao('Salvar o limite').click();
  });
  assert.equal(await campo(), 120);
  await digitar();
  await c.agir(() => {
    (window as any).recusa = 'ERRO';
    (window as any).botao('Salvar o limite').click();
  });
  assert.equal(await campo(), 120);
});

caso('Atendente do site: as partes dele, as regras fixas escritas e o limite; o que se digita sobrevive à troca de aba', async (c) => {
  await c.abrir('?aba=agentes&agente=atendente_site');
  const r = await c.ler();
  assert.deepEqual(r.abas, ['O que faz', 'Ajustes', 'Histórico']);
  for (const t of ['Combinar preço ou visita: Nunca', 'Ao chegar no limite, o visitante vê o seu contato.', 'tokens no mês: não somados', 'Dados de proprietários']) assert.ok(r.texto.includes(t), t);
  await c.aba('ajustes');
  await c.agir(() => ((window as any).marca = (window as any).todos('pc-atendente-ajustes')[0]));
  await c.aba('o-que-faz');
  await c.aba('ajustes');
  assert.equal(await c.p.evaluate(() => (window as any).todos('pc-atendente-ajustes')[0] === (window as any).marca), true, 'a aba não é recriada');
});

// Abrir direto numa aba posterior e só depois visitar a anterior: a já montada não pode ser reaproveitada.
for (const largura of [1440, 390]) {
  caso(`Atendente aberto em Ajustes: visitar a aba anterior não recria a aba nem apaga o digitado (${largura}px)`, async (c) => {
    await c.abrir('?aba=agentes&agente=atendente_site&secao=ajustes');
    const saudacao = () => c.p.evaluate(() => (window as any).todos('urbi-textarea').find((x: any) => x.getAttribute('label') === 'Saudação').getAttribute('valor'));
    await c.agir(() => {
      const w = window as any;
      w.marcas = [w.todos('[slot="ajustes"]')[0], w.todos('pc-atendente-ajustes')[0]];
      w.todos('urbi-textarea').find((x: any) => x.getAttribute('label') === 'Saudação').dispatchEvent(new CustomEvent('urbi:input-change', { detail: { valor: 'Oi, sou a Marina' } }));
    });
    for (const id of ['o-que-faz', 'historico', 'ajustes']) await c.aba(id);
    assert.deepEqual(await c.p.evaluate(() => [(window as any).todos('[slot="ajustes"]')[0], (window as any).todos('pc-atendente-ajustes')[0]].map((e, i) => e === (window as any).marcas[i])), [true, true]);
    assert.equal(await saudacao(), 'Oi, sou a Marina');
  }, { largura });
}

caso('Meu agente: o que pode, o endereço e o pedido de ativação; nenhum campo para token; o apelido antigo abre', async (c) => {
  await c.abrir('?aba=agentes&agente=meu_agente');
  await c.p.evaluate(() => {
    (window as any).copiados = [];
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: async (t: string) => (window as any).copiados.push(t) }, configurable: true });
  });
  let r = await c.ler();
  assert.deepEqual(r.abas, ['O que faz', 'Conectar']);
  for (const t of ['Quem controla o seu agente é o acesso que a equipe da plataforma emite', 'O que é', 'O que ele pode e o que não pode', 'Onde nunca entra']) assert.ok(r.texto.includes(t), t);
  await c.aba('conectar');
  r = await c.ler();
  for (const t of ['Endereço do seu agente', 'Como ativar', 'Se algo der errado', 'Por que a equipe ativa?', `${ORIGEM}/mcp/apps/portal_corretor`, 'Quem esfriou esta semana?', 'O token é como uma senha']) assert.ok(r.texto.includes(t), t);
  assert.equal(await c.p.evaluate(() => (window as any).todos('urbi-input, urbi-textarea, input, textarea', (window as any).tela()).length), 0, 'não existe campo para colar token');
  // A tela só lê: o pedido é montado com `GET /conta`; nada é gravado e nenhuma rota fala de token.
  const lidas = (await c.chamadas()).filter((x) => !x.startsWith('NOTIFICAR'));
  assert.ok(lidas.includes('/conta'));
  assert.ok(lidas.every((x) => !/^(POST|PUT|PATCH|DELETE) /.test(x) && !/token|mcp/i.test(x)), JSON.stringify(lidas));
  await c.agir(() => (window as any).botao('Copiar pedido').click());
  await c.agir(() => (window as any).todos('urbi-botao-alternar').find((b: any) => b.textContent.trim() === 'Leitura e escrita').dispatchEvent(new CustomEvent('urbi:botao-alternar-change', { detail: true })));
  await c.agir(() => (window as any).botao('Copiar pedido').click());
  const copiados: string[] = await c.p.evaluate(() => (window as any).copiados);
  assert.match(copiados[0], /^Olá! Quero conectar meu agente de IA ao Portal do Corretor\. Nome: Marina\..*Acesso: só leitura\.$/s);
  assert.match(copiados[1], /Acesso: leitura e escrita\.$/);
  await c.abrir('?aba=conectar-agente');
  r = await c.ler();
  assert.equal(r.url, '/portal_corretor/ajustes?aba=agentes&agente=meu_agente&secao=conectar');
  assert.equal(r.cabecalho.titulo, 'Meu agente');
});

caso('no celular o título aparece uma vez, no cabeçalho; o agente aberto volta para Agentes', async (c) => {
  await c.abrir('?aba=agentes');
  let r = await c.ler();
  assert.deepEqual([r.cabecalho.titulo, r.cabecalho.voltar], ['Agentes', { texto: 'Ajustes', sub: '/ajustes' }]);
  assert.match(r.cabecalho.subtitulo, /Negociador ligado\. Hoje resolveram 18 de 23 sem você\./);
  const titulos = () => c.p.evaluate(() => (window as any).todos('urbi-prosa[papel="titulo"]').length);
  assert.equal(await titulos(), 0);
  await c.abrir('?aba=agentes&agente=negociador');
  r = await c.ler();
  assert.deepEqual([r.cabecalho.titulo, r.cabecalho.voltar], ['Negociador', { texto: 'Agentes', sub: '/ajustes?aba=agentes' }]);
  assert.equal(await titulos(), 0);
  assert.equal(r.estilos, 0);
}, { largura: 390 });
