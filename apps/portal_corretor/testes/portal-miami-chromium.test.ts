import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { build } from 'esbuild';

// Portal do Cliente e Seleção no padrão Miami (I9, #388) no Chromium: as regras medíveis do padrão das páginas
// públicas (irmão de pagina-miami-chromium.test.ts) nas telas do Portal — a entrada, Imóveis para você e Sua
// proposta (as três da rodada 4), a Conversa e Suas visitas — e na Seleção avulsa: fundo escuro, um só brilho
// (o título), contraste de leitura ≥ 4,5:1 de todo texto contra o fundo real, nenhum texto acima de 36 px, 44 px
// de toque em todo controle e nada passando da borda a 320, 390 e 1280 px. E o que a tela não pode mostrar: o
// máximo de rodadas, o mandato, HTML vindo do corretor. Sem Playwright, pula.

function playwright(): any {
  try {
    return createRequire(import.meta.url)('playwright');
  } catch {
    return null;
  }
}

const ORIGEM = 'https://app.exemplo';
// Meio-dia em São Paulo: os dados nascem de "agora" e a tela agrupa por dia; perto da meia-noite, "há 1 hora" é ontem.
const MEIO_DIA = new Date('2026-12-15T15:00:00Z');

const ENTRADA = `
import './frontend/publico/selecao';
const agora = Date.now();
const dia = 86400e3;
const iso = (ms) => new Date(ms).toISOString();
const corretor = { nome: 'Corretor Exemplo', creci: '12345-DF', telefone: '+5561999990000', cor: '#cc0000', foto_url: null };
const ap = { codigo: 'IM-0001', titulo: 'Apartamento 3 quartos', tipo: 'apartamento', preco_c: 98000000, bairro: 'Sudoeste', cidade: 'Brasília', quartos: 3, area_util_m2: 110, vagas: 2, fotos: [], reacao: 'gostei', descricao: 'Nascente <b>andar alto</b>' };
const ap2 = { ...ap, codigo: 'IM-0002', preco_c: 94000000, bairro: 'Noroeste', area_util_m2: 104, vagas: 1, reacao: null, titulo: 'Apartamento <img src=x onerror="window.invadiu=1"> 3 quartos' };
const selecao = { titulo: 'Para a Juliana', mensagem: 'Separei estes dois <script>window.invadiu=1</script>', url_reacao: 'https://x/r', expira_em: iso(agora + 5 * dia), corretor, itens: [ap, ap2] };
const portal = {
  corretor, url_acoes: 'https://x/a', fuso: 'America/Sao_Paulo',
  selecoes: [selecao],
  agenda: [{ ref: 7, quando: iso(agora + 2 * dia), imovel: { codigo: 'IM-0001', titulo: 'Apartamento 3 quartos', bairro: 'Sudoeste', cidade: 'Brasília', endereco: null } }],
  tarefas: [{ ref: 3, texto: 'Enviar o comprovante de renda' }],
  jornada: { desde: '2026-11-01', imoveis_recebidos: 2, visitas_feitas: 0, eventos: [{ tipo: 'inicio', quando: '2026-11-01T12:00:00.000Z', texto: 'Começamos a busca' }] },
  conversa: [
    { de: 'corretor', tipo: 'texto', texto: 'Bom dia! Mandei a resposta do proprietário.', em: iso(agora - 3600e3) },
    { de: 'voce', tipo: 'texto', texto: 'Obrigada!', em: iso(agora - 1800e3) },
    { de: 'corretor', tipo: 'imovel', imovel: { codigo: 'IM-0001' }, em: iso(agora - 1700e3) },
  ],
  negociacoes: [{
    ref: 11, situacao: 'sua_vez', pode_agir: true, preco_pedido_c: 98000000,
    imovel: { codigo: 'IM-0001', titulo: 'Apartamento 3 quartos', bairro: 'Sudoeste', cidade: 'Brasília' },
    propostas: [
      { ref: 1, rodada: 1, quem: 'voce', valor_c: 90000000, condicoes: null, concessao: null, contrapartida: null, validade_ate: null, estado: 'substituida', quando: iso(agora - dia) },
      { ref: 2, rodada: 1, quem: 'vendedor', valor_c: 97000000, condicoes: null, concessao: null, contrapartida: null, validade_ate: null, estado: 'substituida', quando: iso(agora - dia + 1200e3) },
      { ref: 3, rodada: 2, quem: 'voce', valor_c: 92000000, condicoes: null, concessao: null, contrapartida: null, validade_ate: null, estado: 'substituida', quando: iso(agora - 7200e3) },
      { ref: 4, rodada: 2, quem: 'vendedor', valor_c: 95500000, condicoes: 'Entrega das chaves em 60 dias CondicaoSemEspacoCondicaoSemEspacoCondicaoSemEspacoCondicaoSemEspacoCondicaoSemEspacoCondicaoSemEspaco', concessao: null, contrapartida: null, validade_ate: iso(agora + 2 * dia), estado: 'enviada', quando: iso(agora - 3000e3) },
    ],
  }],
};
window.urbiVerso = { api: async (url) => (url.includes('/selecao') ? { selecao: JSON.parse(JSON.stringify(selecao)) } : { portal: JSON.parse(JSON.stringify(portal)) }) };
window.montar = async (tag) => {
  document.body.innerHTML = '';
  const el = document.createElement(tag);
  document.body.appendChild(el);
  for (let i = 0; i < 20 && !el.shadowRoot?.querySelector('h1'); i++) { await new Promise((ok) => setTimeout(ok, 10)); await el.updateComplete; }
  return el;
};
`;

const MEDIR = `
window.rgba = (c) => {
  const m = c.match(/color\\(srgb ([\\d.e-]+) ([\\d.e-]+) ([\\d.e-]+)(?: \\/ ([\\d.]+))?/);
  if (m) return [+m[1] * 255, +m[2] * 255, +m[3] * 255, m[4] === undefined ? 1 : +m[4]];
  const n = c.match(/rgba?\\(([\\d.]+), ([\\d.]+), ([\\d.]+)(?:, ([\\d.]+))?/);
  return n ? [+n[1], +n[2], +n[3], n[4] === undefined ? 1 : +n[4]] : null;
};
window.contraste = (a, b) => {
  const l = (c) => { const [r, g, bl] = c.slice(0, 3).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * bl; };
  const [x, y] = [l(window.rgba(a)), l(window.rgba(b))].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};
// Fundo real de um elemento: o primeiro ancestral (atravessando a sombra até o hospedeiro) com fundo opaco.
window.fundoDe = (x) => {
  for (let e = x; e; e = e.parentElement || (e.getRootNode && e.getRootNode().host) || null) {
    const c = window.rgba(getComputedStyle(e).backgroundColor);
    if (c && c[3] >= 0.99) return getComputedStyle(e).backgroundColor;
  }
  return 'rgb(0, 0, 0)';
};
window.medir = (el) => {
  const raiz = el.shadowRoot;
  const cs = (x) => getComputedStyle(x);
  const todos = [...raiz.querySelectorAll('*')];
  const comTexto = todos.filter((x) => x.getClientRects().length && [...x.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()));
  return {
    tema: el.getAttribute('tema'),
    largura: document.documentElement.scrollWidth,
    fundoEscuro: window.contraste(cs(el).backgroundColor, 'rgb(0, 0, 0)') < 1.3,
    brilhos: todos.filter((x) => cs(x).textShadow !== 'none').map((x) => x.tagName.toLowerCase()),
    maiorFonte: Math.max(...comTexto.map((x) => parseFloat(cs(x).fontSize))),
    contrasteBaixo: comTexto
      .map((x) => ({ x, c: window.contraste(cs(x).color, window.fundoDe(x)) }))
      .filter((r) => r.c < 4.5)
      .map((r) => r.x.tagName.toLowerCase() + '.' + r.x.className + ' ' + r.c.toFixed(2) + ' "' + r.x.textContent.trim().slice(0, 30) + '"'),
    toquesBaixos: [...raiz.querySelectorAll('.botao, button, a, select, textarea, input, summary')]
      .filter((x) => x.getClientRects().length > 0 && x.getBoundingClientRect().width > 2)
      .filter((x) => x.getBoundingClientRect().height < 44)
      .map((x) => x.tagName.toLowerCase() + '.' + x.className + ' ' + Math.round(x.getBoundingClientRect().height) + 'px'),
    sombras: todos.filter((x) => cs(x).boxShadow !== 'none').length,
    texto: raiz.textContent.replace(/\\s+/g, ' '),
    html: raiz.innerHTML,
    invadiu: !!window.invadiu,
    estranhos: raiz.querySelectorAll('script, style:not(:first-child), [onerror]').length,
    principais: [...raiz.querySelectorAll('.botao:not(.contorno), .botao[aria-pressed="true"]')].filter((x) => x.getClientRects().length).map((x) => x.textContent.trim()),
  };
};
`;

const TELAS = [
  { nome: 'entrada', tag: 'pc-portal-cliente', caminho: '/portal_corretor/c?t=abc' },
  { nome: 'imóveis', tag: 'pc-portal-cliente', caminho: '/portal_corretor/c?t=abc#imoveis' },
  { nome: 'proposta', tag: 'pc-portal-cliente', caminho: '/portal_corretor/c?t=abc#propostas' },
  { nome: 'conversa', tag: 'pc-portal-cliente', caminho: '/portal_corretor/c?t=abc#conversa' },
  { nome: 'visitas', tag: 'pc-portal-cliente', caminho: '/portal_corretor/c?t=abc#agenda' },
  { nome: 'seleção', tag: 'pc-selecao-publica', caminho: '/portal_corretor/s?t=abc' },
];

test('Portal e Seleção no Miami, no Chromium: as regras medíveis e o que não pode aparecer', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const pacote = await build({ stdin: { contents: ENTRADA + MEDIR, resolveDir: process.cwd(), loader: 'ts' }, bundle: true, write: false, format: 'iife', target: 'es2022', tsconfig: 'tsconfig.json', logLevel: 'silent' });
  const html = `<!doctype html><html><head><meta charset="utf-8"></head><body style="margin:0"></body><script>${pacote.outputFiles[0].text}</script></html>`;
  const navegador = await pw.chromium.launch();
  try {
    for (const largura of [320, 390, 1280]) {
      for (const tela of TELAS) {
        const pagina = await navegador.newPage({ viewport: { width: largura, height: 844 } });
        await pagina.clock.setFixedTime(MEIO_DIA);
        const erros: string[] = [];
        pagina.on('pageerror', (e: Error) => erros.push(e.message));
        await pagina.route(`${ORIGEM}/**`, (r: any) => r.fulfill({ contentType: 'text/html', body: html }));
        await pagina.goto(`${ORIGEM}${tela.caminho}`);
        const m = await pagina.evaluate(async (tag: string) => {
          const w = window as any;
          const el = await w.montar(tag);
          return w.medir(el);
        }, tela.tag);
        const onde = `${tela.nome} a ${largura} px`;
        assert.deepEqual(erros, [], onde);
        assert.equal(m.tema, 'miami', onde);
        assert.equal(m.largura, largura, `${onde}: nada passa da borda`);
        assert.ok(m.fundoEscuro, `${onde}: fundo roxo quase preto`);
        assert.deepEqual(m.brilhos, ['h1'], `${onde}: um só brilho, o título`);
        assert.ok(m.maiorFonte <= 36, `${onde}: nenhum texto acima de 36 px (${m.maiorFonte})`);
        assert.deepEqual(m.contrasteBaixo, [], `${onde}: todo texto ≥ 4,5:1 contra o fundo real`);
        assert.deepEqual(m.toquesBaixos, [], `${onde}: todo controle com 44 px de toque`);
        assert.equal(m.sombras, 0, `${onde}: nenhuma sombra de elevação`);
        assert.ok(m.principais.length <= 1 || tela.nome === 'imóveis' || tela.nome === 'seleção', `${onde}: um botão principal por tela (${m.principais.join(', ')})`);
        // Nada do mandato nem o máximo de rodadas; HTML do corretor vira texto.
        assert.doesNotMatch(m.texto, /recuo|alvo|batna|piso|rodada \d+ de \d+/i, `${onde}: nada do mandato`);
        assert.doesNotMatch(m.html, /recuo|batna|piso_c|alvo_c/i, `${onde}: nem em atributo`);
        assert.equal(m.invadiu, false, `${onde}: texto do corretor escapado`);
        assert.equal(m.estranhos, 0, `${onde}: nenhum HTML de fora`);
        if (tela.nome === 'entrada') {
          assert.match(m.texto, /Precisa de você.*Resposta à sua proposta.*Ver a resposta/);
          assert.match(m.texto, /Imóveis para você\s*2 imóveis · 1 sem sua opinião/);
          assert.match(m.texto, /Sua proposta\s*Rodada 2 · vale até/);
          assert.match(m.texto, /Conversa\s*Última mensagem hoje, /);
          assert.match(m.texto, /O que falta de você.*Enviar o comprovante de renda/);
          assert.match(m.texto, /Aviso de privacidade/);
          assert.deepEqual(m.principais, ['Ver a resposta']);
        }
        if (tela.nome === 'imóveis' || tela.nome === 'seleção') {
          assert.match(m.texto, /Gostei\s*Não é para mim\s*Quero visitar\s*Conversar sobre o preço/, `${onde}: as reações, com o preço (F23)`);
          assert.match(m.texto, /Diga o que achou de cada um; Corretor ajusta a busca\./);
          assert.deepEqual(m.principais, ['Gostei'], `${onde}: só a reação dada fica preenchida`);
        }
        if (tela.nome === 'proposta') {
          assert.match(m.texto, /anunciado por R\$\s?980\.000/);
          assert.match(m.texto, /Você · ontem, .*R\$\s?900\.000/);
          assert.match(m.texto, /Corretor · hoje, \d\d:\d\d · vale até \d+ \w+\s*R\$\s?955\.000/);
          assert.match(m.texto, /O que você quer fazer\?\s*Aceitar R\$\s?955\.000\s*Fazer outra oferta\s*Falar com o Corretor/);
          assert.match(m.texto, /Ao aceitar, Corretor confirma com o proprietário antes de fechar\./);
          assert.deepEqual(m.principais, ['Aceitar R$ 955.000'.replace(' 955', '\u00a0955')]);
        }
        await pagina.close();
      }
    }
  } finally {
    await navegador.close();
  }
});

test('Portal no Chromium: com o cliente podendo agir, "sua vez" e "com o corretor" mostram a mesma página (#497)', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  // `aceitavel`: a última é do vendedor, como na proposta enviada; senão, a oferta do cliente registrada à mão é a última.
  const PREPARAR = `window.preparar = (situacao, aceitavel) => { const n = portal.negociacoes[0]; n.situacao = situacao; if (!aceitavel && n.propostas.length === 4) n.propostas.push({ ...n.propostas[2], ref: 5, rodada: 3, valor_c: 93000000, estado: 'enviada' }); };`;
  const pacote = await build({ stdin: { contents: ENTRADA + MEDIR + PREPARAR, resolveDir: process.cwd(), loader: 'ts' }, bundle: true, write: false, format: 'iife', target: 'es2022', tsconfig: 'tsconfig.json', logLevel: 'silent' });
  const html = `<!doctype html><html><head><meta charset="utf-8"></head><body style="margin:0"></body><script>${pacote.outputFiles[0].text}</script></html>`;
  const navegador = await pw.chromium.launch();
  try {
    const pagina = await navegador.newPage({ viewport: { width: 390, height: 844 } });
    await pagina.clock.setFixedTime(MEIO_DIA);
    await pagina.route(`${ORIGEM}/**`, (r: any) => r.fulfill({ contentType: 'text/html', body: html }));
    for (const tela of ['', '#propostas']) {
      await pagina.goto(`${ORIGEM}/portal_corretor/c?t=abc&tela=${tela.slice(1)}${tela}`);
      for (const aceitavel of [true, false]) {
        const [suaVez, comCorretor]: string[] = await pagina.evaluate(async (a: boolean) => {
          const w = window as any;
          const textos: string[] = [];
          for (const situacao of ['sua_vez', 'com_o_corretor']) {
            w.preparar(situacao, a);
            textos.push(w.medir(await w.montar('pc-portal-cliente')).texto);
          }
          return textos;
        }, aceitavel);
        const onde = `${tela || 'entrada'}, ${aceitavel ? 'com' : 'sem'} proposta a aceitar`;
        assert.match(suaVez, tela ? /O que você quer fazer\?/ : /Sua proposta/, onde);
        if (tela && !aceitavel) assert.match(suaVez, /R\$\s?930\.000/, onde);
        assert.equal(comCorretor, suaVez, onde);
        assert.doesNotMatch(suaVez, /Sua vez de responder|Com o corretor/, onde);
      }
    }
  } finally {
    await navegador.close();
  }
});

test('Portal no Chromium: Aceitar pede confirmação e manda o aceite ao corretor (não fecha o negócio)', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const pacote = await build({ stdin: { contents: ENTRADA + MEDIR, resolveDir: process.cwd(), loader: 'ts' }, bundle: true, write: false, format: 'iife', target: 'es2022', tsconfig: 'tsconfig.json', logLevel: 'silent' });
  const html = `<!doctype html><html><head><meta charset="utf-8"></head><body style="margin:0"></body><script>${pacote.outputFiles[0].text}</script></html>`;
  const navegador = await pw.chromium.launch();
  try {
    const pagina = await navegador.newPage({ viewport: { width: 390, height: 844 } });
    await pagina.clock.setFixedTime(MEIO_DIA);
    const enviados: any[] = [];
    await pagina.route('https://x/**', (r: any) => { enviados.push(JSON.parse(r.request().postData() ?? '{}')); return r.fulfill({ status: 200, contentType: 'application/json', body: '{}' }); });
    await pagina.route(`${ORIGEM}/**`, (r: any) => r.fulfill({ contentType: 'text/html', body: html }));
    await pagina.goto(`${ORIGEM}/portal_corretor/c?t=abc`);
    const r = await pagina.evaluate(async () => {
      const w = window as any;
      const el = await w.montar('pc-portal-cliente');
      const raiz = el.shadowRoot as ShadowRoot;
      const clicar = async (texto: string) => {
        const b = ([...raiz.querySelectorAll('button')] as HTMLButtonElement[]).find((x) => x.textContent!.trim().startsWith(texto))!;
        b.click();
        await el.updateComplete;
      };
      await clicar('Ver a resposta');
      const endereco = location.hash;
      // Com o formulário de outra oferta aberto, o bloco continua com um só botão preenchido.
      const preenchidos = () => ([...raiz.querySelectorAll('.botao:not(.contorno)')] as HTMLElement[]).filter((x) => x.getClientRects().length).map((x) => x.textContent!.trim());
      await clicar('Fazer outra oferta');
      const comOferta = preenchidos();
      // Abrir a mensagem fecha a oferta; tocar em Aceitar fecha a mensagem: nunca dois preenchidos.
      await clicar('Falar com');
      const comMensagem = preenchidos();
      await clicar('Aceitar');
      const confirmando = preenchidos();
      const pedeConfirmacao = raiz.textContent!.includes('confirma com o proprietário antes de fechar');
      await clicar('Confirmar aceite');
      await new Promise((ok) => setTimeout(ok, 50));
      await el.updateComplete;
      const depois = raiz.textContent!.replace(/\s+/g, ' ');
      await clicar('‹ Início');
      return { endereco, comOferta, comMensagem, confirmando, pedeConfirmacao, depois, voltou: location.hash === '' && !!raiz.querySelector('nav.atalhos') };
    });
    assert.equal(r.endereco, '#propostas');
    assert.deepEqual(r.comOferta, ['Enviar oferta'], 'com a oferta aberta, Aceitar fica de contorno');
    assert.deepEqual(r.comMensagem, ['Enviar mensagem'], 'com a mensagem aberta, Aceitar fica de contorno');
    assert.deepEqual(r.confirmando, ['Confirmar aceite'], 'na confirmação, os formulários fecham');
    assert.ok(r.pedeConfirmacao);
    assert.deepEqual(enviados, [{ tipo: 'proposta_aceite', proposta: 4, negociacao: 11 }], 'o aceite vai ao webhook do corretor, com a proposta');
    assert.match(r.depois, /Aceite enviado\. O corretor vai confirmar com você e com o proprietário\./);
    assert.ok(r.voltou, '‹ Início volta à entrada, sem âncora');
  } finally {
    await navegador.close();
  }
});

test('Portal no Chromium: negociação que não recebe mais proposta diz a frase, e a oferta enviada antes de a página saber também (#504)', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const FECHAR = `window.fechar = () => Object.assign(portal.negociacoes[0], { pode_agir: false, indisponivel: true, imovel: null, preco_pedido_c: null });`;
  const pacote = await build({ stdin: { contents: ENTRADA + MEDIR + FECHAR, resolveDir: process.cwd(), loader: 'ts' }, bundle: true, write: false, format: 'iife', target: 'es2022', tsconfig: 'tsconfig.json', logLevel: 'silent' });
  const html = `<!doctype html><html><head><meta charset="utf-8"></head><body style="margin:0"></body><script>${pacote.outputFiles[0].text}</script></html>`;
  const navegador = await pw.chromium.launch();
  try {
    for (const largura of [320, 390]) {
      const pagina = await navegador.newPage({ viewport: { width: largura, height: 844 } });
      await pagina.clock.install({ time: MEIO_DIA });
      await pagina.route('https://x/**', (r: any) => r.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true}' }));
      await pagina.route(`${ORIGEM}/**`, (r: any) => r.fulfill({ contentType: 'text/html', body: html }));
      await pagina.goto(`${ORIGEM}/portal_corretor/c?t=abc#propostas`);
      const montada = pagina.evaluate(async () => void ((window as any).el = await (window as any).montar('pc-portal-cliente')));
      await pagina.clock.runFor(500);
      await montada;
      const clicar = (texto: string) => pagina.evaluate((x: string) => ([...(window as any).el.shadowRoot.querySelectorAll('button')] as HTMLButtonElement[]).find((b) => b.textContent!.trim().startsWith(x))!.click(), texto);
      const texto = () => pagina.evaluate(() => (window as any).el.shadowRoot.textContent.replace(/\s+/g, ' '));
      await clicar('Aceitar');
      await clicar('Confirmar aceite');
      await pagina.waitForFunction(() => (window as any).el.shadowRoot.textContent.includes('Aceite enviado'));
      await pagina.evaluate(() => (window as any).fechar());
      await pagina.clock.runFor(3000);
      await pagina.waitForFunction(() => !(window as any).el.shadowRoot.textContent.includes('Aceite enviado'));
      const depois = await texto();
      assert.match(depois, /A proposta não foi registrada\. Fale com o corretor\./);
      assert.doesNotMatch(depois, /O que você quer fazer|Novas propostas|removid/);
      const m: any = await pagina.evaluate(() => (window as any).medir((window as any).el));
      assert.ok(m.largura <= largura, 'nada passa da borda');
      assert.deepEqual([m.contrasteBaixo, m.toquesBaixos], [[], []]);
      // Aberta de novo, sem envio: só a frase da situação.
      const outra = pagina.evaluate(async () => void ((window as any).el = await (window as any).montar('pc-portal-cliente')));
      await pagina.clock.runFor(500);
      await outra;
      const limpa = await texto();
      assert.match(limpa, /Novas propostas não são registradas por aqui\. Fale com o corretor\./);
      assert.doesNotMatch(limpa, /A proposta não foi registrada/);
      await pagina.close();
    }
  } finally {
    await navegador.close();
  }
});

test('Portal no Chromium: recusada porque o imóvel saiu, a página aberta de antes se atualiza, tira os botões e não reenvia (#504)', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  // A releitura traz a negociação que não recebe mais proposta; `falha` faz a releitura cair.
  const FECHAR = `window.fechar = (falha) => { if (falha) window.urbiVerso.api = async () => { throw new Error('sem rede'); }; else Object.assign(portal.negociacoes[0], { pode_agir: false, indisponivel: true, imovel: null, preco_pedido_c: null }); };`;
  const pacote = await build({ stdin: { contents: ENTRADA + MEDIR + FECHAR, resolveDir: process.cwd(), loader: 'ts' }, bundle: true, write: false, format: 'iife', target: 'es2022', tsconfig: 'tsconfig.json', logLevel: 'silent' });
  const html = `<!doctype html><html><head><meta charset="utf-8"></head><body style="margin:0"></body><script>${pacote.outputFiles[0].text}</script></html>`;
  const navegador = await pw.chromium.launch();
  try {
    for (const falha of [false, true]) {
      const pagina = await navegador.newPage({ viewport: { width: 390, height: 844 } });
      await pagina.clock.setFixedTime(MEIO_DIA);
      const enviados: any[] = [];
      const recusa = { erro: true, codigo: 'PROPOSTA_INDISPONIVEL', mensagem: 'A proposta não foi registrada. Fale com o corretor.' };
      await pagina.route('https://x/**', (r: any) => { enviados.push(r.request().postData()); return r.fulfill({ status: 409, contentType: 'application/json', body: JSON.stringify(recusa) }); });
      await pagina.route(`${ORIGEM}/**`, (r: any) => r.fulfill({ contentType: 'text/html', body: html }));
      await pagina.goto(`${ORIGEM}/portal_corretor/c?t=abc#propostas`);
      await pagina.evaluate(async (cai: boolean) => {
        const w = window as any;
        w.el = await w.montar('pc-portal-cliente');
        w.fechar(cai);
      }, falha);
      const clicar = (texto: string) => pagina.evaluate((x: string) => ([...(window as any).el.shadowRoot.querySelectorAll('button')] as HTMLButtonElement[]).find((b) => b.textContent!.trim().startsWith(x))!.click(), texto);
      await clicar('Aceitar');
      await clicar('Confirmar aceite');
      await pagina.waitForFunction(() => (window as any).el.shadowRoot.textContent.includes('A proposta não foi registrada'));
      await new Promise((ok) => setTimeout(ok, 100));
      const depois: string = await pagina.evaluate(() => (window as any).el.shadowRoot.textContent.replace(/\s+/g, ' '));
      const onde = falha ? 'com a releitura falhando' : 'com a releitura';
      assert.match(depois, /A proposta não foi registrada\. Fale com o corretor\./, onde);
      assert.doesNotMatch(depois, /O que você quer fazer|Confirmar aceite|Fazer outra oferta|Novas propostas/, onde);
      if (!falha) assert.doesNotMatch(depois, /anunciado por/, 'a página foi relida');
      assert.equal(enviados.length, 1, `${onde}: nenhum envio novo`);
      await pagina.close();
    }
  } finally {
    await navegador.close();
  }
});
