import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { build } from 'esbuild';

// Ajustes › Agentes (#296, P18-Agentes) no DOM de verdade (Chromium): o menu de seis itens com "Agentes"
// marcado e a linha "1 ligado · 2 em breve", a grade dos quatro cartões, o detalhe do Negociador (o que faz,
// o que pode ver, nunca entra, permissões, limite e uso, histórico), a troca de agente por `?agente=`, o
// interruptor e a permissão que gravam pelo PATCH com a versão lida, o conflito de versão que recarrega, e
// "← Agentes" no Negociador. Os primitivos `urbi-*` são elementos sem registro: o teste mede a estrutura e
// os dados que a tela entrega a eles. Sem Playwright instalado, pula.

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
import { renderAjustes } from './frontend/telas/ajustes';
window.chamadas = [];
window.versao = 3;
const agentes = () => ({
  agentes: [
    { modelo: 'negociador', nome: 'Negociador', estado: window.desligado ? 'desligado' : 'ligado', funcao: 'Conduz a negociação de preço.',
      habilidades: ['Sugere contraproposta'], contexto_liberado: ['O mandato da negociação'], nunca_entra: ['Seu mínimo, seu alvo e a BATNA aparecendo para o cliente, na Página ou no Portal'], texto_estado: null,
      permissoes: [
        { acao: 'enviar_contraproposta', rotulo: 'Enviar contraproposta dentro do mandato', valor: window.sozinho ? 'faz_sozinho' : 'pergunta_antes', editavel: true },
        { acao: 'aceitar_acordo', rotulo: 'Aceitar o acordo final', valor: 'Sempre você', editavel: false },
      ],
      limite: { dia: 300, usados_hoje: 4, min: 1, max: 1000 }, uso_mes: { tokens: 18230, tokens_completo: true, custo_reais: null },
      configurar: 'ajustes?aba=negociador', ia_disponivel: !window.semIa, versao: window.versao },
    { modelo: 'meu_agente', nome: 'Meu agente', estado: 'ativacao_assistida', funcao: 'O seu Claude ou ChatGPT consulta e atualiza o app por você.', habilidades: [], contexto_liberado: ['Clientes'], nunca_entra: ['Negociações'], texto_estado: 'Quem controla o seu agente é o acesso que a equipe da plataforma emite.', permissoes: [], limite: null, uso_mes: null, configurar: null, versao: 0 },
    { modelo: 'atendente_site', nome: 'Atendente do site', estado: 'em_breve', funcao: 'Responde visitantes.', habilidades: [], contexto_liberado: [], nunca_entra: ['Endereço exato'], texto_estado: 'Em teste. Entra se o teste técnico passar.', permissoes: [], limite: null, uso_mes: null, configurar: null, versao: 0 },
    { modelo: 'mensageiro', nome: 'Mensageiro', estado: 'em_breve', funcao: 'Atende pelo seu WhatsApp.', habilidades: [], contexto_liberado: [], nunca_entra: [], texto_estado: 'Chega com a conexão do WhatsApp.', permissoes: [], limite: null, uso_mes: null, configurar: 'ajustes?aba=mensageiro', versao: 0,
      conexao: { ativa: false, ultimo_sinal_em: null }, resumo_dia: { lidas: 17, resolvidas_sem_voce: 15, escaladas: 1, fora_do_ar: [], texto_fora_do_ar: null },
      delegacoes: [
        { verbo: 'responder', rotulo: 'Responder clientes', delegavel: true, delegado: !!window.respondeLigado, observacao: 'Só com o que você liberou.' },
        { verbo: 'preco', rotulo: 'Combinar preço', delegavel: false, cadeado: 'Preço é sempre seu.' },
      ] },
    { modelo: 'porteiro', nome: 'Porteiro', estado: 'em_breve', funcao: 'Lê tudo.', habilidades: [], contexto_liberado: [], nunca_entra: [], texto_estado: null, permissoes: [], limite: null, uso_mes: null, configurar: null, versao: 0, pode_ligar: false, delegacoes: [],
      conexao: { ativa: true, ultimo_sinal_em: new Date().toISOString() }, resumo_dia: { lidas: 23, resolvidas_sem_voce: 18, escaladas: 2, fora_do_ar: [], texto_fora_do_ar: null } },
  ],
  precisa_de_voce: 2,
});
window.urbiVerso = {
  subRota: () => location.pathname.replace(/^\\/portal_corretor/, '') || '/',
  href: (s) => '/portal_corretor' + s,
  navegarSub: () => {},
  usuario: () => ({ id: 1, nome: 'Marina' }),
  contexto: () => ({ conta: { resolucao: 'escopado', contas: [{ id: 100, nome: 'A' }], contaEscrita: 100 } }),
  notificar: (m) => window.chamadas.push('NOTIFICAR ' + m),
  alertar: async (o) => window.chamadas.push('ALERTAR ' + o.mensagem),
  api: async (rota, op) => {
    window.chamadas.push(op?.method ? op.method + ' ' + rota + ' ' + (op.body ?? '') : rota);
    const [caminho] = rota.split('?');
    if (caminho === '/agentes') return agentes();
    if (caminho === '/agentes/mensageiro' && op?.method === 'PATCH') {
      window.respondeLigado = JSON.parse(op.body).delegacoes.responder;
      return agentes().agentes.find((a) => a.modelo === 'mensageiro');
    }
    if (caminho === '/agentes/negociador' && op?.method === 'PATCH') {
      const corpo = JSON.parse(op.body);
      if (window.conflito) {
        window.conflito = false;
        throw Object.assign(new Error('Alguém mudou estes ajustes agora.'), { codigo: 'VERSAO_CONFLITO', status: 409 });
      }
      if (corpo.ligado === false) window.desligado = true;
      if (corpo.permissoes) window.sozinho = corpo.permissoes.enviar_contraproposta === 'faz_sozinho';
      window.versao += 1;
      return agentes().agentes[0];
    }
    if (caminho === '/agentes/negociador/historico') return { itens: [
      { em: new Date().toISOString(), negociacao_id: 1, cliente_nome: 'Carla Mendes', rotulo: 'Sugeriu contraproposta' },
      { em: new Date().toISOString(), negociacao_id: 2, cliente_nome: 'Paulo Ribeiro', rotulo: 'Passou a você: limite do mandato' },
    ], total: 2, pagina: 1 };
    if (caminho === '/negociador/config') return { ligado: true, conduz_padrao: 'ia', gatilhos: {}, estilo: 'cooperativo', instrucoes_corretor: null, versao: 0 };
    if (caminho === '/negociador/objecoes') return { dados: [] };
    if (caminho === '/negociador/ia') return { disponivel: true };
    if (caminho === '/negociador/numeros') return { desde: '2026-10-01', rodadas: 0, decididas: 0, aprovadas_sem_edicao: 0 };
    if (caminho === '/conexoes') return { instagram: null, disponivel: true, retorno: '' };
    return {};
  },
};
const raiz = document.getElementById('raiz');
const desenhar = () => render(renderAjustes(desenhar), raiz);
desenhar();
`;

const PROFUNDO = `
window.profundo = (no) => {
  if (!no) return '';
  const partes = [];
  const andar = (n) => {
    if (n.nodeType === 3) partes.push(n.textContent);
    if (n.nodeType === 1) for (const a of ['titulo', 'mensagem', 'submensagem', 'label']) if (n.getAttribute(a)) partes.push(n.getAttribute(a));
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

test('Agentes no Chromium: menu, grade, detalhe, ?agente=, PATCH com a versão, conflito e "← Agentes"', async (t) => {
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
  const html = `<!doctype html><html><head><meta charset="utf-8"></head><body><div id="raiz"></div><script>${PROFUNDO}</script><script>${pacote.outputFiles[0].text}</script></body></html>`;
  const navegador = await pw.chromium.launch();
  try {
    const pagina = await navegador.newPage({ viewport: { width: 1440, height: 900 } });
    const erros: string[] = [];
    pagina.on('pageerror', (e: Error) => erros.push(e.message));
    await pagina.route(`${ORIGEM}/**`, (r: any) => r.fulfill({ contentType: 'text/html', body: html }));
    const esperar = () => pagina.waitForTimeout(100);
    const ler = () =>
      pagina.evaluate(() => {
        const w = window as any;
        // Duas colunas (D-155): a lista à esquerda; o centro e, embaixo, o que era o contexto, no foco à direita.
        const colunas = document.querySelector('urbi-3-colunas')!;
        const nav = w.todos(colunas.querySelector('urbi-hospedeiro[slot="esquerda"]'), 'urbi-nav')[0];
        const itens = (nav?.secoes ?? []).flatMap((g: any) => g.itens);
        return {
          url: location.pathname + location.search,
          secoes: itens.map((i: any) => i.label),
          ativa: [nav?.getAttribute('ativo')],
          // O nome e a linha de estado de cada item, como vão para o `urbi-nav`.
          menu: itens.map((i: any) => `${i.label} ${i.descricao}`).join(' | '),
          centro: w.profundo(colunas.querySelector('urbi-hospedeiro[slot="direita"]')),
          direita: w.profundo(colunas.querySelector('urbi-hospedeiro[slot="direita"]')),
          estilos: document.querySelectorAll('#raiz style, #raiz [style]').length,
        };
      });
    const clicarBotao = (texto: string) =>
      pagina.evaluate((t: string) => {
        const w = window as any;
        const b = w.todos(document.querySelector('urbi-3-colunas > urbi-hospedeiro[slot="direita"]'), 'urbi-botao').find((x: any) => x.textContent.trim() === t);
        b.click();
      }, texto);

    await pagina.goto(`${ORIGEM}/portal_corretor/ajustes?aba=agentes`);
    await esperar();
    let r: any = await ler();
    assert.deepEqual(r.secoes, ['Seu perfil', 'Horário de atendimento', 'Privacidade', 'Agentes', 'Negociador', 'Equipe', 'WhatsApp', 'Instagram e Canva', 'Avisos', 'Funil e abordagens']);
    assert.deepEqual(r.ativa, ['agentes']);
    assert.match(r.menu, /Agentes 1 ligado · 2 em breve/);
    // Centro: cabeçalho, os quatro cartões e o detalhe do Negociador (o padrão).
    assert.match(r.centro, /^Agentes Você decide o que cada um faz sozinho\. Quem aprova é você\./);
    // I4 parte 2: Porteiro sem chave e "Sempre ligado"; resumo com contagem real; aviso de custo sempre visível; cadeado nos verbos fixos.
    for (const t of ['Porteiro', 'Sempre ligado', 'Hoje: 23 lidas · 18 resolvidas sem você · 2 passadas a você', 'Conexão dos agentes', 'Cada agente roda na sua conta de IA: você conecta e o custo é seu.', 'O Negociador recebe o mandato da negociação que você delegou a ele', 'o Porteiro e o Mensageiro nunca recebem esses valores', 'O que cada um faz sozinho', 'Desligado = o agente prepara']) assert.ok(r.centro.includes(t), t);
    const nr = await pagina.evaluate(() => {
      const w = window as any;
      const c = document.querySelector('urbi-3-colunas')!;
      const cartoes = w.todos(c, 'urbi-card');
      const porteiro = cartoes.find((x: any) => x.getAttribute('titulo') === 'Porteiro');
      const kpis = w.todos(c, 'urbi-kpi').map((k: any) => k.valor);
      // As linhas de "O que cada um faz sozinho" saem do `render_item` da lista (o primitivo não está registrado aqui).
      const lista = w.todos(c, 'urbi-lista').find((l: any) => (l.itens ?? []).length && typeof l.itens[0] !== 'object' || (l.itens ?? []).length === 4);
      const caixa = document.createElement('div');
      w.render(lista.itens.map((i: any) => lista.render_item(i)), caixa);
      w.caixa = caixa;
      const toggles = w.todos(caixa, 'urbi-toggle').map((x: any) => x.ariaLabel);
      const cadeados = w.todos(caixa, 'urbi-icone').filter((x: any) => x.getAttribute('classe') === 'fa-solid fa-lock').length;
      return { semChave: !w.todos(porteiro, 'urbi-toggle').length, kpis, toggles, cadeados };
    });
    assert.equal(nr.semChave, true, 'o cartão do Porteiro não tem chave');
    assert.deepEqual(nr.kpis, ['23', '18 de 23 lidas', '2 de 23 lidas']);
    assert.ok(nr.toggles.includes('Deixar o Mensageiro fazer: Responder clientes'));
    assert.ok(nr.cadeados >= 3, 'registrar, escalar e o verbo fixo do Mensageiro têm cadeado');
    // Ligar "Responder clientes" grava pelo PATCH do Mensageiro, com a versão lida.
    await pagina.evaluate(() => {
      const w = window as any;
      w.todos(w.caixa, 'urbi-toggle').find((x: any) => x.ariaLabel === 'Deixar o Mensageiro fazer: Responder clientes').dispatchEvent(new CustomEvent('urbi-toggle:change', { detail: true }));
    });
    await esperar();
    assert.ok((await pagina.evaluate(() => (window as any).chamadas)).includes('PATCH /agentes/mensageiro {"delegacoes":{"responder":true},"versao":0}'));
    for (const nome of ['Negociador', 'Meu agente', 'Atendente do site', 'Mensageiro']) assert.ok(r.centro.includes(nome), nome);
    for (const chip of ['Ligado', 'Ativação assistida', 'Em breve']) assert.ok(r.centro.includes(chip), chip);
    for (const bloco of ['O que faz', 'O que pode ver', 'Nunca entra', 'Seu mínimo, seu alvo e a BATNA aparecendo para o cliente', 'Permissões', 'Limite e uso', '4 de 300 respostas hoje', 'Limite por dia', '18.230 tokens no mês · custo em reais: —', 'pedido ao shell 27', 'Histórico', 'Configurar o Negociador']) {
      assert.ok(r.centro.includes(bloco), `falta: ${bloco}`);
    }
    // Direita: como funcionam e "Precisa de você" com o número do GET.
    assert.match(r.direita, /Como funcionam os agentes/);
    assert.match(r.direita, /Preço, desconto e acordo final são sempre seus\./);
    assert.match(r.direita, /2 negociações esperando você Ver em Para você/);
    assert.equal(r.estilos, 0, 'nenhum <style> nem style= na tela');
    const grades = await pagina.evaluate(() => (window as any).todos(document.querySelector('urbi-3-colunas > urbi-hospedeiro[slot="direita"]'), 'urbi-grid').map((g: any) => g.getAttribute('min')));
    assert.deepEqual(grades, ['140px', '240px'], 'o resumo do dia e a grade dos cartões');
    const barra = await pagina.evaluate(() => (window as any).todos(document.querySelector('urbi-3-colunas > urbi-hospedeiro[slot="direita"]'), 'urbi-barra-progresso').map((b: any) => b.getAttribute('valor')));
    assert.deepEqual(barra, [String(4 / 300)]);

    // A permissão: "Faz sozinho" grava pelo PATCH com a versão lida.
    await pagina.evaluate(() => {
      const w = window as any;
      // A linha da permissão sai do `render_item` da lista (o urbi-lista não está registrado aqui).
      const lista = w.todos(document.querySelector('urbi-3-colunas > urbi-hospedeiro[slot="direita"]'), 'urbi-lista').find((l: any) => l.itens?.[0]?.acao);
      const div = document.createElement('div');
      w.render(lista.render_item(lista.itens[0]), div);
      const sozinho = [...div.querySelectorAll('urbi-botao-alternar')].find((x: any) => x.textContent.trim() === 'Faz sozinho')!;
      sozinho.dispatchEvent(new CustomEvent('urbi:botao-alternar-change', { detail: true, bubbles: true, composed: true }));
    });
    await esperar();
    let chamadas: string[] = await pagina.evaluate(() => (window as any).chamadas);
    assert.ok(chamadas.includes('PATCH /agentes/negociador {"permissoes":{"enviar_contraproposta":"faz_sozinho"},"versao":3}'), JSON.stringify(chamadas));
    // O interruptor desliga com a versão nova; o menu relê a linha de estado.
    await pagina.evaluate(() => {
      const w = window as any;
      const t = w.todos(document.querySelector('urbi-3-colunas > urbi-hospedeiro[slot="direita"]'), 'urbi-toggle')[0];
      t.dispatchEvent(new CustomEvent('urbi-toggle:change', { detail: false, bubbles: true, composed: true }));
    });
    await esperar();
    chamadas = await pagina.evaluate(() => (window as any).chamadas);
    assert.ok(chamadas.includes('PATCH /agentes/negociador {"ligado":false,"versao":4}'), JSON.stringify(chamadas));
    r = await ler();
    assert.ok(r.centro.includes('Desligado'));
    // Conflito de versão: avisa e recarrega.
    await pagina.evaluate(() => {
      (window as any).conflito = true;
      (window as any).chamadas = [];
      const w = window as any;
      const t = w.todos(document.querySelector('urbi-3-colunas > urbi-hospedeiro[slot="direita"]'), 'urbi-toggle')[0];
      t.dispatchEvent(new CustomEvent('urbi-toggle:change', { detail: true, bubbles: true, composed: true }));
    });
    await esperar();
    chamadas = await pagina.evaluate(() => (window as any).chamadas);
    assert.ok(chamadas.includes('NOTIFICAR Alguém mudou estes ajustes agora. Recarregamos para você.'), JSON.stringify(chamadas));
    assert.ok(chamadas.filter((c) => c === '/agentes').length >= 1, 'recarregou');

    // Outro agente: `?agente=` na URL e o detalhe dele (Mensageiro: função, estado e "Saber mais").
    await pagina.evaluate(() => {
      const w = window as any;
      const card = w.todos(document.querySelector('urbi-3-colunas > urbi-hospedeiro[slot="direita"]'), 'urbi-card').find((c: any) => c.getAttribute('titulo') === 'Mensageiro');
      card.dispatchEvent(new CustomEvent('urbi:card-click', { bubbles: true, composed: true }));
    });
    await esperar();
    r = await ler();
    assert.equal(r.url, '/portal_corretor/ajustes?aba=agentes&agente=mensageiro');
    assert.match(r.centro, /Chega com a conexão do WhatsApp\./);
    assert.match(r.centro, /Saber mais/);
    assert.doesNotMatch(r.centro, /Limite e uso|Permissões/);
    // `?agente=porteiro` sobrevive ao recarregar (antes voltava ao Negociador).
    await pagina.goto(`${ORIGEM}/portal_corretor/ajustes?aba=agentes&agente=porteiro`);
    await esperar();
    r = await ler();
    assert.ok(r.centro.includes('Sempre ligado'), 'Porteiro selecionado pela URL');
    // Meu agente (#298, P19): os cinco cartões, o endereço do servidor MCP e o pedido de ativação.
    await pagina.goto(`${ORIGEM}/portal_corretor/ajustes?aba=agentes&agente=meu_agente`);
    await pagina.evaluate(() => {
      (window as any).copiados = [];
      Object.defineProperty(navigator, 'clipboard', { value: { writeText: async (t: string) => (window as any).copiados.push(t) }, configurable: true });
    });
    await esperar();
    r = await ler();
    assert.match(r.centro, /Quem controla o seu agente é o acesso que a equipe da plataforma emite/);
    for (const titulo of ['O que é', 'O que ele pode e o que não pode', 'Endereço do seu agente', 'Como ativar', 'Se algo der errado']) assert.ok(r.centro.includes(titulo), titulo);
    assert.ok(r.centro.includes(`${ORIGEM}/mcp/apps/portal_corretor`), 'endereço completo');
    assert.match(r.centro, /Quem esfriou esta semana\?/);
    assert.match(r.centro, /O token é como uma senha/);
    assert.doesNotMatch(r.centro, /Conectar seu agente: em breve/);
    const campos = await pagina.evaluate(() => (window as any).todos(document.querySelector('urbi-3-colunas > urbi-hospedeiro[slot="direita"]'), 'urbi-input, urbi-textarea, input, textarea').length);
    assert.equal(campos, 0, 'não existe campo para colar token');
    const lidas = await pagina.evaluate(() => (window as any).chamadas.filter((c: string) => !c.startsWith('NOTIFICAR')));
    // A tela só lê: o pedido é montado com `GET /conta`; nada é gravado e nenhuma rota fala de token.
    assert.ok(lidas.includes('/conta'), JSON.stringify(lidas));
    assert.ok(lidas.every((c: string) => !/^(POST|PUT|PATCH|DELETE) /.test(c) && !/token|mcp/i.test(c)), JSON.stringify(lidas));
    // Copiar pedido: o texto muda com o acesso escolhido.
    const copiar = async (rotulo: string) => {
      await pagina.evaluate((rot: string) => {
        const w = window as any;
        const b = w.todos(document.querySelector('urbi-3-colunas > urbi-hospedeiro[slot="direita"]'), 'urbi-botao, urbi-botao-alternar').find((x: any) => x.textContent.trim().startsWith(rot) || (rot === 'Copiar pedido' && x.textContent.trim() === 'Pedido copiado'));
        if (b.localName === 'urbi-botao-alternar') b.dispatchEvent(new CustomEvent('urbi:botao-alternar-change', { detail: true, bubbles: true, composed: true }));
        else b.click();
      }, rotulo);
      await esperar();
    };
    await copiar('Copiar pedido');
    await copiar('Leitura e escrita');
    await copiar('Copiar pedido');
    const copiados = await pagina.evaluate(() => (window as any).copiados);
    assert.match(copiados[0], /Acesso: só leitura\.$/);
    assert.match(copiados[1], /Acesso: leitura e escrita\.$/);
    assert.match(copiados[0], /^Olá! Quero conectar meu agente de IA ao Portal do Corretor\. Nome: Marina\./);
    // O apelido ?aba=conectar-agente abre o mesmo lugar.
    await pagina.goto(`${ORIGEM}/portal_corretor/ajustes?aba=conectar-agente`);
    await esperar();
    r = await ler();
    assert.equal(r.url, '/portal_corretor/ajustes?aba=agentes&agente=meu_agente');
    assert.ok(r.centro.includes('Endereço do seu agente'));
    assert.ok(r.direita.includes('Por que a equipe ativa?'), r.direita);

    // "Configurar o Negociador" abre a seção dele, marcada no menu (R5-21: o Negociador é item do menu).
    await pagina.goto(`${ORIGEM}/portal_corretor/ajustes?aba=agentes`);
    await esperar();
    await clicarBotao('Configurar o Negociador');
    await esperar();
    r = await ler();
    assert.equal(r.url, '/portal_corretor/ajustes?aba=negociador');
    assert.deepEqual(r.ativa, ['negociador']);
    assert.match(r.centro, /^Negociador/);
    await pagina.evaluate(() => (window as any).todos(document.querySelector('urbi-hospedeiro[slot="esquerda"]'), 'urbi-nav')[0].dispatchEvent(new CustomEvent('urbi:nav-selecionar', { detail: { id: 'agentes' }, bubbles: true, composed: true })));
    await esperar();
    r = await ler();
    assert.equal(r.url, '/portal_corretor/ajustes?aba=agentes');
    assert.match(r.centro, /^Agentes Você decide o que cada um faz sozinho/);

    // "← Agentes" no Mensageiro volta para a tela Agentes.
    await pagina.goto(`${ORIGEM}/portal_corretor/ajustes?aba=mensageiro`);
    await esperar();
    await clicarBotao('Agentes');
    await esperar();
    r = await ler();
    assert.equal(r.url, '/portal_corretor/ajustes?aba=agentes');
    assert.match(r.centro, /^Agentes Você decide o que cada um faz sozinho/);

    // IA indisponível na instância: a frase no cartão do Negociador.
    await pagina.addInitScript(() => ((window as any).semIa = true));
    await pagina.goto(`${ORIGEM}/portal_corretor/ajustes?aba=agentes`);
    await esperar();
    r = await ler();
    assert.match(r.centro, /IA indisponível nesta instância: o Negociador fica parado e as negociações seguem com você\./);
    assert.deepEqual(erros, []);
  } finally {
    await navegador.close();
  }
});
