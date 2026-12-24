import { test } from 'node:test';
import assert from 'node:assert/strict';
import { montar, ORIGEM, playwright } from './apoio-app-chromium';

// Troca de conta em CADA tela do menu (issue #144), no DOM de verdade (Chromium), com o app inteiro
// (`frontend/index.ts`) montado. O caso que o B6 resolveu só no Estúdio: o operador que atende UMA conta
// (contexto com `contaEscrita`, sem seletor e sem `X-Conta`) tem a conta trocada pelo shell. O app só sabe
// pelo `urbi:contexto-app`; a conta de trabalho entra na chave da tela (`sub|conta|visita`), a tela nasce
// de novo e o estado guardado fora do componente é relido. Também a troca pelo seletor (várias contas).
//
// Cada resposta do servidor simulado leva a marca da conta que a pediu (`CONTA 100`, `CONTA 200`), a
// conta resolvida no momento do pedido, como o shell faz. O critério: depois da troca, nenhum texto,
// atributo ou propriedade de elemento da página tem a marca da conta anterior, inclusive quando a resposta
// da conta anterior chega DEPOIS da troca (continuação assíncrona descartada). Sem Playwright, pula.

// As telas do menu (trilho do corretor e a da equipe), cada uma com o endereço e, quando a tela mostra
// dado da conta, a marca que tem de aparecer (para o teste não passar no vazio).
const TELAS: { nome: string; endereco: string; mostra: boolean }[] = [
  { nome: 'Hoje', endereco: '/', mostra: true },
  { nome: 'Hoje › Agenda', endereco: '/agenda', mostra: false },
  { nome: 'Clientes › Negociações', endereco: '/clientes?visao=negociacoes', mostra: true },
  { nome: 'Clientes (Lista)', endereco: '/clientes', mostra: true },
  { nome: 'Clientes (Funil)', endereco: '/clientes?visao=quadro', mostra: true },
  { nome: 'Importar contatos', endereco: '/clientes/importar', mostra: false },
  { nome: 'Imóveis', endereco: '/imoveis', mostra: true },
  { nome: 'Novo imóvel', endereco: '/imoveis/novo', mostra: false },
  { nome: 'Estúdio', endereco: '/estudio', mostra: true },
  { nome: 'Página', endereco: '/pagina', mostra: true },
  { nome: 'Números', endereco: '/numeros', mostra: true },
  { nome: 'Ajustes › Conta', endereco: '/ajustes', mostra: true },
  { nome: 'Ajustes › Marca', endereco: '/ajustes/marca', mostra: true },
  { nome: 'Ajustes › Conexões', endereco: '/ajustes/conexoes', mostra: true },
  { nome: 'Ajustes › Funil', endereco: '/ajustes/funil', mostra: true },
  { nome: 'Ajustes › Atendimento', endereco: '/ajustes/atendimento', mostra: false },
  { nome: 'Ajustes › Negociador', endereco: '/ajustes/negociador?secao=instrucoes', mostra: true },
  { nome: 'Ajustes › Privacidade', endereco: '/ajustes/privacidade', mostra: false },
  { nome: 'Corretores (equipe)', endereco: '/corretores', mostra: false },
];

const esperar = (p: any, ms = 150) => p.waitForTimeout(ms);
const tudo = (p: any): Promise<string> => p.evaluate(() => (window as any).tudo());
// A instância da tela: o primeiro filho do `urbi-shell-page` sem slot (as ações e o seletor de conta ficam em `actions`).
const instancia = (p: any) =>
  p.evaluate(() => {
    const w = window as any;
    const pagina = w.app.shadowRoot.querySelector('urbi-shell-page');
    let el = [...pagina.children].find((e: any) => !e.hasAttribute?.('slot'));
    // Com o menu lateral (D-140) a tela mora no detalhe do `urbi-inbox`, que fica de pé na troca.
    if (el?.localName === 'urbi-inbox') el = el.querySelector('[slot="detalhe"]')?.firstElementChild;
    w.marcadas ??= new WeakSet();
    const nova = el ? !w.marcadas.has(el) : null;
    if (el) w.marcadas.add(el);
    return nova;
  });

for (const modo of ['conta única trocada pelo shell', 'várias contas, troca pelo seletor'] as const) {
  test(`troca de conta (${modo}): nenhuma tela do menu mostra dado da conta anterior`, async (t) => {
    const pw = playwright();
    if (!pw) return t.skip('Playwright não instalado neste ambiente');
    for (const tela of TELAS) {
      const { navegador, pagina, erros } = await montar(pw);
      try {
        if (modo.startsWith('várias')) await pagina.addInitScript(() => ((window as any).VARIAS = true));
        await pagina.goto(`${ORIGEM}/portal_corretor${tela.endereco}`);
        await esperar(pagina);
        const antes = await tudo(pagina);
        if (tela.mostra) assert.match(antes, /CONTA 100/, `${tela.nome}: a tela mostra dado da conta A antes da troca`);
        assert.doesNotMatch(antes, /CONTA 200/, `${tela.nome}: nada da conta B antes da troca`);
        assert.equal(await instancia(pagina), true);
        await pagina.evaluate(() => (window as any).trocarConta(200));
        await esperar(pagina);
        const depois = await tudo(pagina);
        assert.doesNotMatch(depois, /CONTA 100/, `${tela.nome}: nada da conta A depois da troca`);
        if (tela.mostra) assert.match(depois, /CONTA 200/, `${tela.nome}: a tela mostra a conta B`);
        assert.equal(await instancia(pagina), true, `${tela.nome}: a troca de conta recria a tela (instância nova)`);
        assert.deepEqual(erros, [], `${tela.nome}: nenhum erro na página`);
      } finally {
        await navegador.close();
      }
    }
  });
}

for (const modo of ['conta única trocada pelo shell', 'várias contas, troca pelo seletor'] as const) {
test(`troca de conta (${modo}) com as respostas da conta anterior em voo: chegam depois e são descartadas, em cada tela`, async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  for (const tela of TELAS) {
    const { navegador, pagina, erros } = await montar(pw);
    try {
      if (modo.startsWith('várias')) await pagina.addInitScript(() => ((window as any).VARIAS = true));
      await pagina.addInitScript(() => ((window as any).SEGURAR = true));
      await pagina.goto(`${ORIGEM}/portal_corretor${tela.endereco}`);
      await esperar(pagina, 80);
      // A conta muda com as cargas de A em voo; B carrega; só então A responde.
      await pagina.evaluate(() => (window as any).trocarConta(200));
      await esperar(pagina);
      await pagina.evaluate(() => (window as any).liberar());
      await esperar(pagina);
      const depois = await tudo(pagina);
      assert.doesNotMatch(depois, /CONTA 100/, `${tela.nome}: a resposta tardia da conta A não aparece`);
      if (tela.mostra) assert.match(depois, /CONTA 200/, `${tela.nome}: a tela mostra a conta B`);
      assert.deepEqual(erros, [], `${tela.nome}: nenhum erro na página (nem rejeição sem tratamento)`);
    } finally {
      await navegador.close();
    }
  }
});
}

// Nos dois modos (issue #157: faltava o Assistente em voo com várias contas, troca pelo seletor).
for (const modo of ['conta única trocada pelo shell', 'várias contas, troca pelo seletor'] as const) {
test(`Assistente (${modo}): a conversa é da conta; trocar de conta (com a pergunta em voo) recomeça vazia`, async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const { navegador, pagina, erros } = await montar(pw);
  try {
    if (modo.startsWith('várias')) await pagina.addInitScript(() => ((window as any).VARIAS = true));
    await pagina.goto(`${ORIGEM}/portal_corretor/assistente`);
    await esperar(pagina);
    // Uma pergunta respondida na conta A.
    await pagina.evaluate(() => (window as any).achar('urbi-redator').aoEnviar({ texto: 'Pergunta da conta A' }));
    await esperar(pagina);
    assert.match(await tudo(pagina), /Resposta CONTA 100/, 'a resposta de A aparece em A');
    // Outra pergunta fica em voo; a conta muda; a resposta de A chega depois.
    await pagina.evaluate(() => {
      (window as any).SEGURAR = true;
      void (window as any).achar('urbi-redator').aoEnviar({ texto: 'Outra da conta A' });
    });
    await esperar(pagina, 50);
    await pagina.evaluate(() => (window as any).trocarConta(200));
    await esperar(pagina);
    await pagina.evaluate(() => (window as any).liberar());
    await esperar(pagina);
    const depois = await tudo(pagina);
    assert.doesNotMatch(depois, /CONTA 100|Pergunta da conta A|Outra da conta A/, 'nada da conversa de A em B');
    assert.equal(await pagina.evaluate(() => !!(window as any).achar('urbi-chat')), false, 'a conversa recomeça vazia');
    // A conta nova pergunta e recebe a própria resposta: a conversa de B segue viva.
    await pagina.evaluate(() => (((window as any).SEGURAR = false), (window as any).achar('urbi-redator').aoEnviar({ texto: 'Pergunta da conta B' })));
    await esperar(pagina);
    assert.match(await tudo(pagina), /Resposta CONTA 200/, 'a resposta de B aparece em B');
    assert.doesNotMatch(await tudo(pagina), /CONTA 100/);
    assert.deepEqual(erros, []);
  } finally {
    await navegador.close();
  }
});
}

test('Novo imóvel: o rascunho digitado na conta A não segue para a conta B', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const { navegador, pagina, erros } = await montar(pw);
  try {
    await pagina.goto(`${ORIGEM}/portal_corretor/imoveis/novo`);
    await esperar(pagina);
    await pagina.evaluate(() =>
      // O passo 1 começa pelas fotos (P07): o campo digitável dele é o código próprio do imóvel.
      (window as any).achar('pc-novo-imovel-passo urbi-input[label="Seu código (opcional)"], urbi-input[label="Seu código (opcional)"]')
        .dispatchEvent(new CustomEvent('urbi:input-change', { detail: { valor: 'CONTA 100' } })),
    );
    await esperar(pagina);
    assert.match(await tudo(pagina), /CONTA 100/, 'o rascunho está na tela de A');
    await pagina.evaluate(() => (window as any).trocarConta(200));
    await esperar(pagina);
    assert.doesNotMatch(await tudo(pagina), /CONTA 100/, 'B começa um Novo imóvel vazio');
    assert.deepEqual(erros, []);
  } finally {
    await navegador.close();
  }
});

test('sem menu lateral (D-155, rodada 4; revê a D-140): o menu é o `nav` do shell, no computador e no celular', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const { navegador, pagina, erros } = await montar(pw);
  try {
    const inbox = () => pagina.evaluate(() => !!(window as any).app.shadowRoot.querySelector('urbi-shell-page urbi-inbox'));
    for (const endereco of ['/clientes', '/imoveis', '/ajustes/funil']) {
      await pagina.goto(`${ORIGEM}/portal_corretor${endereco}`);
      await esperar(pagina);
      assert.equal(await inbox(), false, `${endereco}: sem a coluna de menu fixo`);
    }
    await pagina.setViewportSize({ width: 390, height: 844 });
    await esperar(pagina);
    assert.equal(await inbox(), false, 'celular: sem a coluna de menu fixo');
    assert.deepEqual(erros, []);
  } finally {
    await navegador.close();
  }
});

test('Imóveis sem imóvel aberto (D-140): a Carteira em tabela; clicar na linha abre a ficha nas duas colunas', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const { navegador, pagina, erros } = await montar(pw);
  try {
    await pagina.goto(`${ORIGEM}/portal_corretor/imoveis`);
    await esperar(pagina);
    const tabela = () => pagina.evaluate(() => {
      const tab = (window as any).achar('urbi-tabela');
      return tab && { colunas: tab.colunas.map((c: any) => c.label), linhas: tab.linhas.map((l: any) => l.titulo), moldura: !!(window as any).achar('urbi-3-colunas') || !!(window as any).achar('urbi-2x1') };
    });
    assert.deepEqual(await tabela(), {
      colunas: ['Imóvel', 'Situação', 'Preço', 'Visitas à ficha · 90 dias', 'Interessados'],
      linhas: ['Casa CONTA 100'],
      moldura: false,
    });
    assert.deepEqual(erros, []);
    await pagina.evaluate(() => {
      const tab = (window as any).achar('urbi-tabela');
      tab.dispatchEvent(new CustomEvent('urbi:tabela-click', { detail: { linha: tab.linhas[0], indice: 0 }, bubbles: true, composed: true }));
    });
    await esperar(pagina);
    assert.equal(new URL(pagina.url()).searchParams.get('item'), '101');
    // A ficha aberta lê rotas que este teste não simula por inteiro: aqui só importa que as colunas voltaram.
    assert.equal(await pagina.evaluate(() => !!(window as any).achar('urbi-3-colunas > urbi-hospedeiro[slot="direita"]')), true, 'com o imóvel aberto, as duas colunas voltam (D-155)');
  } finally {
    await navegador.close();
  }
});

// ---------- O fuso da conta (#262) na troca de conta ----------
// Conta 100 em Tóquio, 200 em São Paulo e o navegador em Auckland: cada hora na tela diz de quem é o fuso.
// `GET /conta` só responde quando o teste manda (`contas[i].ok()` ou `.falha()`), para controlar a ordem.
const HORA = { navegador: '15:30', 100: '11:30', 200: '23:30' };

async function comFusos(pagina: any, varias: boolean) {
  const cdp = await pagina.context().newCDPSession(pagina);
  await cdp.send('Emulation.setTimezoneOverride', { timezoneId: 'Pacific/Auckland' });
  await pagina.clock.setFixedTime(new Date('2026-12-23T16:00:00Z'));
  await pagina.addInitScript((v: boolean) => {
    const w = window as any;
    w.VARIAS = v;
    w.contas = [];
    w.posts = [];
    let atual: any;
    Object.defineProperty(window, 'urbiVerso', {
      configurable: true,
      get: () => atual,
      set: (u) => {
        const api = u.api;
        u.api = async (rota: string, o: any = {}) => {
          const conta = Number(new Headers(o.headers).get('X-Conta')) || w.CONTA;
          if (o.method === 'POST' && rota === '/atividades') return w.posts.push([conta, JSON.parse(o.body).quando]), { id: 9 };
          if (rota.startsWith('/atividades')) return { dados: [{ id: 1, tipo: 'visita', titulo: 'Visita', quando: '2026-12-24T02:30:00Z', status: 'pendente' }], total: 1 };
          if (rota !== '/conta') return api(rota, o);
          return new Promise((ok, falha) =>
            w.contas.push({ conta, ok: () => ok({ fuso: conta === 100 ? 'Asia/Tokyo' : 'America/Sao_Paulo', configuracoes: {} }), falha: () => falha(Object.assign(new Error('x'), { status: 500 })) }),
          );
        };
        atual = u;
      },
    });
    // O primitivo não está registrado aqui: este mostra cada item quando a tela o entrega, e só então (é o redesenho).
    customElements.define('urbi-lista', class extends HTMLElement {
      lista: any[] = [];
      set itens(l: any[]) { this.lista = l; }
      set render_item(f: (i: any) => any) { this.textContent = this.lista.map((i) => JSON.stringify(f(i).values)).join(' '); }
    });
    w.modal = () => w.app.shadowRoot.querySelector('urbi-modal');
    w.novaTarefa = async (oQue: string) => {
      [...w.app.shadowRoot.querySelectorAll('urbi-dropdown-item')].find((e: any) => e.textContent.trim() === 'Nova tarefa').dispatchEvent(new CustomEvent('urbi:dropdown-select', { bubbles: true, composed: true }));
      await w.app.updateComplete;
      w.modal().querySelector('[label="O que fazer"]').dispatchEvent(new CustomEvent('urbi:input-change', { detail: { valor: oQue }, bubbles: true, composed: true }));
      await w.app.updateComplete;
    };
    w.salvar = () => [...w.modal().querySelectorAll('urbi-botao')].find((b: any) => b.textContent.trim() === 'Salvar tarefa').click();
  }, varias);
}

for (const modo of ['conta única trocada pelo shell', 'várias contas, troca pelo seletor'] as const) {
  test(`fuso da conta (${modo}): nunca o da outra conta, na tela e na Nova tarefa, com respostas fora de ordem e falha`, async (t) => {
    const pw = playwright();
    if (!pw) return t.skip('Playwright não instalado neste ambiente');
    const { navegador, pagina, erros } = await montar(pw);
    try {
      await comFusos(pagina, modo.startsWith('várias'));
      await pagina.goto(`${ORIGEM}/portal_corretor/agenda`);
      await esperar(pagina);
      const hora = () => pagina.evaluate(() => /"mono","[^"]*?(\d\d:\d\d)"/.exec((window as any).tudo())?.[1]);
      const lidas = () => pagina.evaluate(() => (window as any).contas.map((c: any) => c.conta));
      const responder = async (i: number, como: 'ok' | 'falha' = 'ok') => {
        await pagina.evaluate(([n, c]: [number, string]) => (window as any).contas[n][c](), [i, como]);
        await esperar(pagina, 60);
      };
      const trocar = async (c: number) => {
        await pagina.evaluate((n: number) => (window as any).trocarConta(n), c);
        await esperar(pagina, 60);
      };
      // Marca a tela de agora; `mesma` diz se ela segue de pé (nem recriada, nem trocada pelo carregando).
      const marcar = () => pagina.evaluate(() => void ((window as any).tela = (window as any).achar('urbi-3-colunas')));
      const mesma = () => pagina.evaluate(() => !!(window as any).tela && (window as any).tela === (window as any).achar('urbi-3-colunas'));

      assert.equal(await hora(), HORA.navegador, 'antes da primeira resposta: o do navegador');
      await marcar();
      await responder(0);
      assert.equal(await hora(), HORA[100], 'a primeira conta respondeu');
      assert.equal(await mesma(), true);

      // A → B: antes da resposta, o navegador (na tela e no que é gravado); depois, B.
      await trocar(200);
      assert.deepEqual(await lidas(), [100, 200]);
      assert.equal(await hora(), HORA.navegador, 'B ainda não respondeu: nunca o fuso de A');
      await pagina.evaluate(() => (window as any).novaTarefa('Antes'));
      await pagina.evaluate(() => (window as any).salvar());
      await esperar(pagina, 60);
      await pagina.evaluate(() => (window as any).novaTarefa('Rascunho'));
      await marcar();
      await responder(1);
      assert.equal(await hora(), HORA[200], 'B respondeu: a tela se redesenha com o fuso dela');
      assert.equal(await mesma(), true, 'sem recriar a tela');
      assert.equal(await pagina.evaluate(() => (window as any).modal().querySelector('[label="O que fazer"]').getAttribute('valor')), 'Rascunho', 'o rascunho fica');
      await pagina.evaluate(() => (window as any).salvar());
      await esperar(pagina, 60);
      // Hoje às 18h: em Auckland (já dia 24) e em São Paulo (dia 23). Em Tóquio seria 2026-12-24T09:00Z.
      assert.deepEqual(await pagina.evaluate(() => (window as any).posts), [[200, '2026-12-24T05:00:00.000Z'], [200, '2026-12-23T21:00:00.000Z']]);

      // Contexto repetido, sem troca: nenhuma leitura nova.
      await pagina.evaluate(() => window.dispatchEvent(new CustomEvent('urbi:contexto-app', { detail: { ...(window as any).urbiVerso.contexto(), appId: 'portal_corretor' } })));
      await esperar(pagina, 60);
      assert.deepEqual(await lidas(), [100, 200]);

      // B → A → B, com a resposta de A depois da de B: a atrasada não grava.
      await trocar(100);
      await trocar(200);
      assert.deepEqual(await lidas(), [100, 200, 100, 200]);
      await responder(3);
      await responder(2);
      assert.equal(await hora(), HORA[200], 'a resposta atrasada de A não muda nada');

      // B → A → B → A, e a primeira leitura de A responde antes da atual: descartada também.
      await trocar(100);
      await trocar(200);
      await trocar(100);
      await responder(4);
      await responder(5);
      assert.equal(await hora(), HORA.navegador, 'só a leitura mais recente vale');
      await responder(6);
      assert.equal(await hora(), HORA[100]);

      await trocar(200);
      await responder(7, 'falha');
      assert.equal(await hora(), HORA.navegador, 'a leitura de B falhou: o do navegador');
      assert.equal((await lidas()).length, 8);
      assert.deepEqual(erros, []);
    } finally {
      await navegador.close();
    }
  });
}

test('fuso da conta: a troca com a primeira leitura em voo lê a conta nova na hora; quem não é corretor não lê', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const { navegador, pagina, erros } = await montar(pw);
  try {
    await comFusos(pagina, true);
    const lidas = () => pagina.evaluate(() => (window as any).contas.map((c: any) => c.conta));
    await pagina.goto(`${ORIGEM}/portal_corretor/agenda`);
    await esperar(pagina);
    await pagina.evaluate(() => (window as any).trocarConta(200));
    await esperar(pagina, 60);
    assert.deepEqual(await lidas(), [100, 200]);
    await pagina.evaluate(() => ((window as any).contas[1].ok(), (window as any).contas[0].ok()));
    await esperar(pagina, 60);
    assert.match(await tudo(pagina), new RegExp(`"mono","[^"]*${HORA[200]}"`));
    assert.deepEqual(await lidas(), [100, 200]);
    for (const papel of ['negociador', 'operacao']) {
      await pagina.addInitScript((r: string) => ((window as any).ROLES = [r]), papel);
      await pagina.goto(`${ORIGEM}/portal_corretor/`);
      await esperar(pagina);
      await pagina.evaluate(() => (window as any).trocarConta(200));
      await esperar(pagina, 60);
      assert.deepEqual(await lidas(), [], papel);
    }
    assert.deepEqual(erros, []);
  } finally {
    await navegador.close();
  }
});

test('a leitura da conta falhou: o próximo evento de contexto tenta de novo, uma vez por evento, e nunca sozinha', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const { navegador, pagina, erros } = await montar(pw);
  try {
    await comFusos(pagina, false);
    await pagina.goto(`${ORIGEM}/portal_corretor/agenda`);
    await esperar(pagina);
    const lidas = () => pagina.evaluate(() => (window as any).contas.length);
    const hora = () => pagina.evaluate(() => /"mono","[^"]*?(\d\d:\d\d)"/.exec((window as any).tudo())?.[1]);
    const responder = async (i: number, como: 'ok' | 'falha') => {
      await pagina.evaluate(([n, c]: [number, string]) => (window as any).contas[n][c](), [i, como]);
      await esperar(pagina, 60);
    };
    const contexto = async () => {
      await pagina.evaluate(() => (window as any).trocarConta(100));
      await esperar(pagina, 60);
    };
    await responder(0, 'falha');
    await esperar(pagina, 500);
    assert.deepEqual([await lidas(), await hora()], [1, HORA.navegador], 'falhou: o fuso do navegador e nenhuma tentativa sozinha');
    await contexto();
    await contexto();
    assert.equal(await lidas(), 2, 'o evento tenta de novo; com a tentativa em voo, o seguinte não repete');
    await responder(1, 'falha');
    assert.equal(await lidas(), 2);
    await contexto();
    await responder(2, 'ok');
    assert.equal(await hora(), HORA[100], 'respondeu: o fuso da conta');
    await contexto();
    assert.equal(await lidas(), 3, 'lida, a conta não é lida de novo');
    assert.deepEqual(erros, []);
  } finally {
    await navegador.close();
  }
});
