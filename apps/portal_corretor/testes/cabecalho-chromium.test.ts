import { test } from 'node:test';
import assert from 'node:assert/strict';
import { montar, ORIGEM, playwright } from './apoio-app-chromium';

// O cabeçalho igual em toda tela do corretor (rodada 5, R5-03), com o app inteiro no Chromium: título, frase de
// estado e, no slot `actions`, as ações da tela, Buscar, Assistente e Criar. O corpo não repete o título.

/** Uma entrada por tela, com o título, as ações próprias no computador e os itens do ⋯ no celular (`mais`). */
const TELAS: { endereco: string; titulo: string; acoes: string[]; mais?: string[]; voltar?: string; noCelular?: string; frase?: RegExp }[] = [
  { endereco: '/', titulo: 'Início', acoes: [], frase: /Bom dia|Boa tarde|Boa noite|Boas-vindas/ },
  { endereco: '/agenda', titulo: 'Início', acoes: [] },
  { endereco: '/para-voce', titulo: 'Para você', acoes: [], voltar: 'Início' },
  { endereco: '/clientes', titulo: 'Clientes', acoes: ['Mais ações'], mais: ['Importar clientes', 'Exportar a lista', 'Colar uma conversa'] },
  { endereco: '/clientes?visao=funil', titulo: 'Clientes', acoes: ['Mais ações'], mais: ['Importar clientes', 'Exportar a lista', 'Colar uma conversa'] },
  { endereco: '/clientes?visao=negociacoes', titulo: 'Clientes', acoes: ['Mais ações'], mais: ['Importar clientes', 'Exportar a lista', 'Colar uma conversa'] },
  { endereco: '/clientes/importar', titulo: 'Importar clientes', acoes: [], voltar: 'Clientes' },
  { endereco: '/imoveis', titulo: 'Imóveis', acoes: [] },
  { endereco: '/imoveis/novo', titulo: 'Novo imóvel', acoes: [], voltar: 'Imóveis' },
  { endereco: '/estudio', titulo: 'Estúdio', acoes: ['Mais ações'], mais: ['Nova peça'] },
  { endereco: '/pagina', titulo: 'Página', acoes: [] },
  { endereco: '/numeros', titulo: 'Início', acoes: ['Mais ações'], mais: ['Exportar CSV'] },
  { endereco: '/numeros?relatorio=funil', titulo: 'Números', acoes: [], voltar: 'Conversão' },
  // R5-21: no celular, a seção é uma página, com o nome dela e o Voltar "Ajustes". Aberto no computador, `/ajustes` já
  // mostra Seu perfil, e estreitar mantém a seção (o menu aberto direto no celular: girar-tablet-chromium.test.ts).
  { endereco: '/ajustes', titulo: 'Ajustes', noCelular: 'Seu perfil', acoes: [] },
  { endereco: '/ajustes?aba=agentes', titulo: 'Ajustes', noCelular: 'Agentes', acoes: [] },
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
      // Os itens do ⋯ (o dropdown cujo gatilho é "Mais ações").
      mais: [...(linha?.querySelector('[slot="trigger"][ariaLabel="Mais ações"]')?.parentElement.querySelectorAll('urbi-dropdown-item') ?? [])].map((i: any) => i.textContent.trim()),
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
      assert.equal(m.titulo, tela.noCelular ?? tela.titulo);
      assert.equal(m.voltar, tela.noCelular ? 'Ajustes' : tela.voltar, `${tela.endereco} no celular: voltar`);
      assert.deepEqual(m.acoes!.slice(-3), ['Buscar', 'Abrir o Assistente', 'Criar'], `${tela.endereco} no celular`);
      assert.deepEqual(m.soIcone.filter((n: string) => n !== 'Mais ações'), ['Buscar', 'Abrir o Assistente']);
      assert.deepEqual(m.mais, tela.mais ?? [], `${tela.endereco} no celular: os itens do ⋯`);
      const noCelular = tela.acoes.length ? ['Mais ações'] : [];
      assert.deepEqual(m.acoes!.slice(0, -3).sort(), noCelular, `${tela.endereco} no celular: as ações da tela no ⋯`);
    }
    assert.deepEqual(erros, []);
  } finally {
    await navegador.close();
  }
});

/** Aciona um item de menu do cabeçalho (do ⋯ ou do Criar) pelo nome. */
const acionar = (pagina: any, rotulo: string) =>
  pagina.evaluate((r: string) => {
    const linha = (window as any).app.shadowRoot.querySelector('urbi-shell-page [slot="actions"]');
    const item: any = [...linha.querySelectorAll('urbi-dropdown-item')].find((i: any) => i.textContent.trim() === r);
    item.dispatchEvent(new CustomEvent('urbi:dropdown-select', { bubbles: true, composed: true }));
  }, rotulo);

const irPara = async (pagina: any, sub: string) => {
  await pagina.evaluate((s: string) => (window as any).urbiVerso.navegarSub(s), sub);
  await pagina.waitForTimeout(150);
};

/** Solta as respostas em voo; uma resposta dispara o pedido seguinte, então solta algumas vezes. */
const soltarRespostas = async (pagina: any) => {
  for (let i = 0; i < 5; i++) {
    await pagina.evaluate(() => (window as any).liberar());
    await pagina.waitForTimeout(100);
  }
};

test('cabeçalho no celular: o item do ⋯ funciona (Importar clientes)', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const { navegador, pagina, erros } = await montar(pw);
  try {
    await pagina.setViewportSize({ width: 390, height: 844 });
    await pagina.goto(`${ORIGEM}/portal_corretor/clientes`);
    await pagina.waitForTimeout(150);
    await acionar(pagina, 'Importar clientes');
    await pagina.waitForTimeout(150);
    assert.equal((await ler(pagina)).caminho, '/clientes/importar');
    assert.deepEqual(erros, []);
  } finally {
    await navegador.close();
  }
});

for (const sub of ['/clientes', '/imoveis']) {
  test(`cabeçalho: a resposta que chega depois de sair de ${sub} não põe a frase na tela seguinte`, async (t) => {
    const pw = playwright();
    if (!pw) return t.skip('Playwright não instalado neste ambiente');
    const { navegador, pagina, erros } = await montar(pw);
    try {
      await pagina.addInitScript(() => ((window as any).SEGURAR = true));
      await pagina.goto(`${ORIGEM}/portal_corretor${sub}`);
      await pagina.waitForTimeout(150);
      await irPara(pagina, '/ajustes');
      await soltarRespostas(pagina);
      // Ajustes tem a frase dela; a contagem da tela anterior não chega aqui.
      assert.equal((await ler(pagina)).frase, 'Tudo certo.');
      // De volta à tela, a frase aparece quando o dado chega.
      await irPara(pagina, sub);
      await soltarRespostas(pagina);
      assert.match((await ler(pagina)).frase, /\d/);
      assert.deepEqual(erros, []);
    } finally {
      await navegador.close();
    }
  });
}

test('cabeçalho: a resposta atrasada da conta anterior não vira frase depois da troca de conta', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const { navegador, pagina, erros } = await montar(pw);
  try {
    await pagina.addInitScript(() => Object.assign(window, { VARIAS: true, SEGURAR: true }));
    await pagina.goto(`${ORIGEM}/portal_corretor/imoveis`);
    await pagina.waitForTimeout(150);
    await pagina.evaluate(() => (window as any).trocarConta(200));
    await pagina.waitForTimeout(150);
    await irPara(pagina, '/ajustes');
    await soltarRespostas(pagina);
    assert.equal((await ler(pagina)).frase, 'Tudo certo.');
    assert.deepEqual(erros, []);
  } finally {
    await navegador.close();
  }
});

/** Como o shell: o `popstate` acorda o `escutarRota` (overview.md), o que o simulado não faz sozinho. */
const comoOShell = (pagina: any) =>
  pagina.addInitScript(() => {
    let atual: any;
    Object.defineProperty(window, 'urbiVerso', {
      get: () => atual,
      set: (v) => {
        const escutar = v.escutarRota;
        v.escutarRota = (cb: (s: string) => void) => (window.addEventListener('popstate', () => cb(v.subRota())), escutar(cb));
        atual = v;
      },
    });
  });

const abrirPeloBotao = async (pagina: any) => {
  await pagina.evaluate(() => (window as any).app.shadowRoot.querySelector('urbi-shell-page [slot="actions"] urbi-botao[ariaLabel="Abrir o Assistente"]').click());
  await pagina.waitForTimeout(100);
};

test('Novo cliente com o Assistente aberto: a janela abre no celular e no computador, e a janela continua aberta com o que se digitava', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const { navegador, pagina, erros } = await montar(pw);
  try {
    await comoOShell(pagina);
    const gestos = {
      'menu Criar': () => acionar(pagina, 'Novo cliente'),
      'link (cartão do Início)': () => pagina.evaluate(() => (window as any).urbiVerso.navegarSub('/clientes?criar=cliente')),
    };
    for (const [largura, altura] of [[390, 844], [1440, 900]]) {
      for (const inicio of ['/clientes', '/']) {
        for (const [nome, gesto] of Object.entries(gestos)) {
          const caso = `${nome} a partir de ${inicio} a ${largura} px`;
          await pagina.setViewportSize({ width: largura, height: altura });
          await pagina.goto(`${ORIGEM}/portal_corretor${inicio}`);
          await pagina.waitForTimeout(150);
          await abrirPeloBotao(pagina);
          await pagina.evaluate(() => {
            const w = window as any;
            w.pedidos = [];
            w.redator = w.achar('urbi-redator');
            w.urbiVerso.formulario = async (o: any) => (w.pedidos.push(o.titulo), null);
          });
          await gesto();
          await pagina.waitForTimeout(250);
          const r = await pagina.evaluate(() => ({ janela: !!(window as any).achar('urbi-modal[title="Novo cliente"]'), pedidos: (window as any).pedidos, aberta: !!(window as any).achar('urbi-janela[titulo="Assistente"][aberta]'), mesmo: (window as any).redator === (window as any).achar('urbi-redator') }));
          assert.deepEqual([r.janela, r.pedidos], [true, []], `${caso}: a janela do Novo cliente abre, sem diálogo imperativo`);
          assert.deepEqual([r.aberta, r.mesmo], [true, true], `${caso}: o Assistente aberto, com o mesmo campo de texto`);
          // Pelo Criar a tela de origem fica; pelo link do Início vai à Lista, com o pedido consumido.
          assert.equal((await ler(pagina)).caminho, nome === 'menu Criar' ? inicio : '/clientes', `${caso}: o endereço`);
        }
      }
    }
    assert.deepEqual(erros, []);
  } finally {
    await navegador.close();
  }
});

test('Nova tarefa: a janela pede os campos, envia POST /atividades e, no Início e no Funil, relê sem recriar a tela nem mexer no endereço; nas outras telas, nada é relido', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const { navegador, pagina, erros } = await montar(pw);
  try {
    await comoOShell(pagina);
    const casos = [
      ['/', ['GET /inicio '], false],
      ['/', ['GET /inicio '], true],
      // Na aba Agenda, a lista dos 14 dias e o cartão "Agenda de hoje" (do /inicio) mostram pendências.
      ['/?aba=tarefas', ['GET /atividades?status=pendente', 'GET /inicio '], false],
      ['/?aba=tarefas', ['GET /atividades?status=pendente', 'GET /inicio '], true],
      // O último sinal do cartão muda com a tarefa (#505).
      ['/clientes?visao=funil', ['GET /funil/quadro'], false],
      ['/clientes?visao=funil', ['GET /funil/quadro'], true],
      ['/ajustes?aba=conta', null, false],
      ['/ajustes?aba=conta', null, true],
    ] as const;
    for (const [endereco, leituras, comAssistente] of casos) {
      const caso = `${endereco}${comAssistente ? ' com o Assistente' : ''}`;
      await pagina.goto(`${ORIGEM}/portal_corretor${endereco}`);
      await pagina.waitForTimeout(200);
      if (comAssistente) {
        await abrirPeloBotao(pagina);
        await pagina.evaluate(() => ((window as any).campo = (window as any).achar('urbi-redator')));
      }
      await pagina.evaluate(() => {
        const w = window as any;
        const api = w.urbiVerso.api;
        w.posts = [];
        w.urbiVerso.api = async (rota: string, o: any) => (o?.method === 'POST' && rota === '/atividades' ? (w.posts.push(JSON.parse(o.body)), { id: 9 }) : api(rota, o));
        w.tela = w.achar('urbi-shell-page').lastElementChild;
        w.avisos = [];
        w.agenda = w.achar('urbi-abas');
        w.historico = history.length;
      });
      const contar = () =>
        pagina.evaluate((ls: string[] | null) => (ls ? ls.map((l) => (window as any).chamadas.filter((c: string) => c.startsWith(l)).length) : [(window as any).chamadas.length]), leituras);
      const antes = await contar();
      await acionar(pagina, 'Nova tarefa');
      await pagina.waitForTimeout(50);
      const janela = await pagina.evaluate(async () => {
        const w = window as any;
        const m = () => w.achar('urbi-modal');
        const mudar = (sel: string, evento: string, detail: unknown) => (m().querySelector(sel).dispatchEvent(new CustomEvent(evento, { detail, bubbles: true, composed: true })), w.app.updateComplete);
        const antes = [m().getAttribute('title'), ...[...m().querySelectorAll('[label], [rotulo]')].map((e: any) => e.getAttribute('label') ?? e.getAttribute('rotulo'))];
        await mudar('[label="O que fazer"]', 'urbi:input-change', { valor: 'Ligar para Ana' });
        await mudar('[label="Tipo"]', 'urbi:select-change', { valor: 'ligacao' });
        await mudar('urbi-chips-atalho', 'urbi:chip-atalho:click', { id: 'escolher' });
        await mudar('[label="Dia"]', 'urbi:input-data-change', { valor: '2027-01-30' });
        await mudar('[label="Hora"]', 'urbi:input-change', { valor: '14:30' });
        await mudar('urbi-seletor-objeto', 'urbi:seletor-objeto-selecionou', { id: 101, id_legivel: 'Ana' });
        [...m().querySelectorAll('urbi-botao')].find((b: any) => b.textContent.trim() === 'Salvar tarefa').click();
        return antes;
      });
      await pagina.waitForTimeout(250);
      const r = await pagina.evaluate(() => {
        const w = window as any;
        return {
          aberta: !!w.achar('urbi-modal'), posts: w.posts, avisos: w.avisos, empilhou: history.length - w.historico,
          mesma: w.tela.isConnected && w.achar('urbi-abas') === w.agenda,
          campo: w.campo ? w.campo === w.achar('urbi-redator') && !!w.achar('urbi-janela[titulo="Assistente"][aberta]') : null,
        };
      });
      assert.deepEqual(janela, ['Nova tarefa', 'O que fazer', 'Tipo', 'Cliente (opcional)']);
      assert.equal(r.aberta, false, 'salva, a janela fecha');
      assert.deepEqual(r.posts, [{ tipo: 'ligacao', titulo: 'Ligar para Ana', quando: await pagina.evaluate(() => new Date('2027-01-30T14:30:00').toISOString()), contato_id: 101 }], endereco);
      assert.ok(r.avisos.includes('Tarefa criada para 30/01, 14h30.'), endereco);
      assert.equal((await ler(pagina)).caminho, endereco, 'a aba e a query ficam');
      assert.equal(r.empilhou, 0, 'sem entrada nova no histórico');
      if (leituras) assert.deepEqual(await contar(), antes.map((n: number) => n + 1), `${caso}: relê uma vez`);
      else assert.deepEqual(await contar(), antes, `${caso}: nada é relido`);
      assert.equal(r.mesma, true, `${caso}: a tela não é recriada`);
      assert.equal(r.campo, comAssistente ? true : null, `${caso}: o mesmo campo do Assistente, com o que se digitava`);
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
    assert.equal((await ler(pagina)).frase, 'Tudo certo.', 'a frase de Clientes não fica em Ajustes');
    await pagina.evaluate(() => (window as any).urbiVerso.navegarSub('/imoveis'));
    await pagina.waitForTimeout(150);
    const clicar = (rotulo: string) => pagina.evaluate((r: string) => (window as any).app.shadowRoot.querySelector(`urbi-shell-page > [slot="actions"] urbi-botao[ariaLabel="${r}"]`).click(), rotulo);
    await clicar('Abrir o Assistente');
    await pagina.waitForTimeout(100);
    const aberto = () => pagina.evaluate(() => [!!(window as any).achar('urbi-janela[titulo="Assistente"][aberta]'), !!(window as any).achar('urbi-tabela')]);
    assert.deepEqual(await aberto(), [true, true], 'o Assistente por cima da tabela');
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
    assert.deepEqual((await ler(pagina)).acoes, ['Mais ações', 'Conta', 'Buscar', 'Assistente', 'Criar']);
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

test('cabeçalho: o Voltar sem ação própria navega; com `aoVoltar`, chama a ação, não navega, e o link segue o mesmo', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const { navegador, pagina } = await montar(pw);
  const tocarVoltar = async () => {
    await pagina.evaluate(() => (window as any).app.shadowRoot.querySelector('urbi-shell-page > [slot="voltar"]').dispatchEvent(new CustomEvent('urbi:voltar', { cancelable: true })));
    await pagina.waitForTimeout(200);
    return pagina.evaluate(() => [location.pathname + location.search, history.length]);
  };
  try {
    await pagina.goto(`${ORIGEM}/portal_corretor/para-voce`);
    await pagina.waitForTimeout(300);
    const antes = await pagina.evaluate(() => history.length);
    assert.deepEqual(await tocarVoltar(), ['/portal_corretor/', antes + 1]);

    // O Estúdio no celular fecha a peça na própria tela.
    await pagina.setViewportSize({ width: 390, height: 844 });
    await pagina.goto(`${ORIGEM}/portal_corretor/estudio?item=111`);
    await pagina.waitForTimeout(300);
    const naPeca = await pagina.evaluate(() => history.length);
    assert.equal(await pagina.evaluate(() => (window as any).app.shadowRoot.querySelector('urbi-shell-page > [slot="voltar"]').getAttribute('href')), '/portal_corretor/estudio');
    // Com a peça aberta, "Nova peça" segue no ⋯, e abre a Nova peça.
    assert.deepEqual((await ler(pagina)).mais, ['Nova peça']);
    assert.deepEqual(await tocarVoltar(), ['/portal_corretor/estudio', naPeca]);
    await pagina.goto(`${ORIGEM}/portal_corretor/estudio?item=111`);
    await pagina.waitForTimeout(300);
    await pagina.evaluate(() => (window as any).app.shadowRoot.querySelector('urbi-shell-page [slot="trigger"][ariaLabel="Mais ações"]').parentElement.querySelector('urbi-dropdown-item').dispatchEvent(new CustomEvent('urbi:dropdown-select')));
    await pagina.waitForTimeout(200);
    const nova = await ler(pagina);
    assert.deepEqual([nova.titulo, nova.voltar, nova.mais], ['Nova peça', 'Estúdio', []]);
  } finally {
    await navegador.close();
  }
});
