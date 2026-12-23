import { test } from 'node:test';
import assert from 'node:assert/strict';
import { montar, ORIGEM, playwright } from './apoio-app-chromium';

// O cabeçalho igual em toda tela do corretor (rodada 5, R5-03), com o app inteiro no Chromium: título, frase de
// estado e, no slot `actions`, as ações da tela, Buscar, Assistente e Criar. O corpo não repete o título.

/** Uma entrada por tela, com o título e as ações próprias no computador. */
const TELAS: { endereco: string; titulo: string; acoes: string[]; voltar?: string; frase?: RegExp }[] = [
  { endereco: '/', titulo: 'Início', acoes: [], frase: / · Mensageiro: / },
  { endereco: '/agenda', titulo: 'Início', acoes: [] },
  { endereco: '/para-voce', titulo: 'Para você', acoes: [], voltar: 'Início' },
  { endereco: '/clientes', titulo: 'Clientes', acoes: ['Novo', 'Mais ações'] },
  { endereco: '/clientes?visao=funil', titulo: 'Clientes', acoes: ['Novo', 'Mais ações'] },
  { endereco: '/clientes?visao=negociacoes', titulo: 'Clientes', acoes: ['Nova proposta'] },
  { endereco: '/clientes/importar', titulo: 'Importar contatos', acoes: [], voltar: 'Clientes' },
  { endereco: '/imoveis', titulo: 'Imóveis', acoes: ['Novo'] },
  { endereco: '/imoveis/novo', titulo: 'Novo imóvel', acoes: [] },
  { endereco: '/estudio', titulo: 'Estúdio', acoes: ['Novo'] },
  { endereco: '/pagina', titulo: 'Página', acoes: ['Salvar'] },
  { endereco: '/numeros', titulo: 'Conversão', acoes: [] },
  { endereco: '/ajustes', titulo: 'Ajustes', acoes: [] },
  { endereco: '/ajustes?aba=agentes', titulo: 'Ajustes', acoes: [] },
];

/** O que o cabeçalho mostra e o que o corpo da tela escreve como título. */
const ler = (pagina: any) =>
  pagina.evaluate(() => {
    const p = (window as any).app.shadowRoot.querySelector('urbi-shell-page');
    const linha = p.querySelector(':scope > [slot="actions"]');
    const nome = (e: any) => {
      const b = e.localName === 'urbi-dropdown' ? e.querySelector('[slot="trigger"]') : e;
      return b.textContent.trim() || b.getAttribute('ariaLabel') || b.getAttribute('label');
    };
    const titulos: string[] = [];
    const andar = (n: any) => {
      if (n.localName === 'urbi-prosa' && n.getAttribute('papel') === 'titulo') titulos.push(n.textContent.trim());
      if (n.shadowRoot) [...n.shadowRoot.children].forEach(andar);
      [...n.children].forEach(andar);
    };
    [...p.children].filter((e: any) => !e.hasAttribute('slot')).forEach(andar);
    return {
      titulo: p.getAttribute('titulo'),
      frase: p.getAttribute('subtitulo') ?? '',
      voltar: p.querySelector(':scope > [slot="voltar"]')?.getAttribute('texto') ?? undefined,
      acoes: linha ? [...linha.children].map(nome) : null,
      soIcone: linha ? [...linha.children].filter((e: any) => !(e.querySelector('[slot="trigger"]') ?? e).textContent.trim()).map(nome) : [],
      criar: linha ? [...linha.querySelectorAll(':scope > urbi-dropdown:last-child urbi-dropdown-item')].map((i: any) => i.textContent.trim()) : [],
      titulos,
      estilos: p.querySelectorAll('[style]').length,
      caminho: location.pathname.replace('/portal_corretor', '') + location.search,
    };
  });

test('cabeçalho igual: toda tela do corretor tem título, Buscar, Assistente e Criar, e o corpo não repete o título', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const { navegador, pagina, erros } = await montar(pw);
  try {
    for (const tela of TELAS) {
      await pagina.setViewportSize({ width: 1440, height: 900 });
      await pagina.goto(`${ORIGEM}/portal_corretor${tela.endereco}`);
      await pagina.waitForTimeout(150);
      const c = await ler(pagina);
      assert.equal(c.titulo, tela.titulo, tela.endereco);
      assert.equal(c.voltar, tela.voltar, `${tela.endereco}: voltar`);
      if (tela.frase) assert.match(c.frase, tela.frase);
      assert.deepEqual(c.acoes, [...tela.acoes, 'Buscar', 'Assistente', 'Criar'], tela.endereco);
      assert.deepEqual(c.soIcone.filter((n: string) => n !== 'Mais ações'), ['Buscar'], `${tela.endereco}: no computador só o Buscar é ícone`);
      assert.deepEqual(c.criar, ['Novo cliente', 'Novo imóvel', 'Nova tarefa', 'Nova visita', 'Nova proposta', 'Nova peça']);
      assert.ok(!c.titulos.includes(tela.titulo), `${tela.endereco}: o título não se repete no corpo (${c.titulos})`);
      assert.equal(c.estilos, 0, `${tela.endereco}: nenhum style=`);

      // No celular: Buscar e Assistente só com ícone, os mesmos três no fim, e as ações da tela no ⋯.
      await pagina.setViewportSize({ width: 390, height: 844 });
      await pagina.waitForTimeout(200);
      const m = await ler(pagina);
      assert.equal(m.titulo, tela.titulo);
      assert.deepEqual(m.acoes!.slice(-3), ['Buscar', 'Abrir o Assistente', 'Criar'], `${tela.endereco} no celular`);
      assert.deepEqual(m.soIcone.filter((n: string) => n !== 'Mais ações'), ['Buscar', 'Abrir o Assistente']);
      const noCelular = tela.acoes.length ? ['Mais ações'] : [];
      assert.deepEqual(m.acoes!.slice(0, -3).sort(), tela.endereco === '/pagina' ? ['Salvar'] : noCelular, `${tela.endereco} no celular: as ações da tela no ⋯`);
    }
    assert.deepEqual(erros, []);
  } finally {
    await navegador.close();
  }
});

test('cabeçalho: a contagem de Clientes vira a frase e sai com a tela; o Assistente abre pelo botão, também numa lista em tabela', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const { navegador, pagina, erros } = await montar(pw);
  try {
    await pagina.goto(`${ORIGEM}/portal_corretor/clientes`);
    await pagina.waitForTimeout(150);
    assert.match((await ler(pagina)).frase, /1/, 'a contagem que a lista leu');
    await pagina.evaluate(() => (window as any).urbiVerso.navegarSub('/ajustes'));
    await pagina.waitForTimeout(150);
    assert.equal((await ler(pagina)).frase, '', 'a frase de Clientes não fica em Ajustes');
    await pagina.evaluate(() => (window as any).urbiVerso.navegarSub('/imoveis'));
    await pagina.waitForTimeout(150);
    const clicar = (rotulo: string) => pagina.evaluate((r: string) => (window as any).app.shadowRoot.querySelector(`urbi-shell-page > [slot="actions"] urbi-botao[ariaLabel="${r}"]`).click(), rotulo);
    await clicar('Abrir o Assistente');
    await pagina.waitForTimeout(100);
    const aberto = () => pagina.evaluate(() => [!!(window as any).achar('urbi-chat'), !!(window as any).achar('urbi-tabela')]);
    assert.deepEqual(await aberto(), [true, true], 'o Assistente ao lado da tabela');
    await clicar('Fechar o Assistente');
    await pagina.waitForTimeout(100);
    assert.deepEqual(await aberto(), [false, true]);
    assert.deepEqual(erros, []);
  } finally {
    await navegador.close();
  }
});

test('cabeçalho: o seletor de conta fica à esquerda do Buscar; o negociador humano não tem Buscar, Assistente nem Criar', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const { navegador, pagina, erros } = await montar(pw);
  try {
    await pagina.addInitScript(() => ((window as any).VARIAS = true));
    await pagina.goto(`${ORIGEM}/portal_corretor/clientes`);
    await pagina.waitForTimeout(150);
    assert.deepEqual((await ler(pagina)).acoes, ['Novo', 'Mais ações', 'Conta', 'Buscar', 'Assistente', 'Criar']);
    // No celular ele fica na linha de cima: ao lado, empurrava o Criar para fora da tela (visto na homologação).
    await pagina.setViewportSize({ width: 390, height: 844 });
    await pagina.waitForTimeout(200);
    assert.deepEqual(
      await pagina.evaluate(() => [...(window as any).app.shadowRoot.querySelector('urbi-shell-page > urbi-stack[slot="actions"]').children].map((e: any) => [e.localName, e.children.length])),
      [['urbi-select', 0], ['urbi-linha', 4]],
    );
  } finally {
    await navegador.close();
  }
  const outro = await montar(pw);
  try {
    await outro.pagina.addInitScript(() => ((window as any).ROLES = ['negociador']));
    for (const endereco of ['/negociacoes', '/clientes', '/ajustes/conexoes?code=a&state=b']) {
      await outro.pagina.goto(`${ORIGEM}/portal_corretor${endereco}`);
      await outro.pagina.waitForTimeout(150);
      const c = await ler(outro.pagina);
      assert.deepEqual([c.titulo, c.frase, c.acoes, c.caminho], ['Negociações', 'Atribuídas a você', null, '/negociacoes'], endereco);
    }
    assert.deepEqual([...erros, ...outro.erros], []);
  } finally {
    await outro.navegador.close();
  }
});

test('retorno do Instagram no app inteiro: chega à seção com `code` e `state`, e a barra fica em ?aba=instagram', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const { navegador, pagina, erros } = await montar(pw);
  try {
    await pagina.addInitScript(() => {
      (window as any).trocas = [];
      const original = history.replaceState.bind(history);
      history.replaceState = (e: any, x: string, u?: any) => ((window as any).trocas.push(String(u)), original(e, x, u));
    });
    await pagina.goto(`${ORIGEM}/portal_corretor/ajustes/conexoes?code=c0digo&state=est4do`);
    await pagina.waitForTimeout(300);
    const r = await pagina.evaluate(() => ({ trocas: (window as any).trocas, busca: location.pathname + location.search, conexoes: !!(window as any).achar('pc-tela-conexoes'), avisos: [(window as any).alertas ?? [], (window as any).avisos ?? []].flat() }));
    assert.ok(r.trocas[0].endsWith('/ajustes?code=c0digo&state=est4do&aba=instagram'), r.trocas[0]);
    assert.equal(r.busca, '/portal_corretor/ajustes?aba=instagram', 'o código saiu da barra e a seção ficou');
    assert.equal(r.conexoes, true, 'a seção Instagram está aberta');
    assert.equal(r.avisos.length, 1, `a tela leu o retorno e respondeu a ele: ${r.avisos}`);
    assert.deepEqual(erros, []);
  } finally {
    await navegador.close();
  }
});
