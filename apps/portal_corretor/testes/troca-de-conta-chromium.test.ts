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
  { nome: 'Ajustes › Negociador', endereco: '/ajustes/negociador', mostra: true },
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
      colunas: ['Foto', 'Imóvel', 'Situação', 'Preço'], // sem `numeros_90d` na resposta, nada de coluna de números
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
