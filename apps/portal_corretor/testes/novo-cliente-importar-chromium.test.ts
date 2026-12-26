import { test } from 'node:test';
import assert from 'node:assert/strict';
import { montar, ORIGEM, playwright } from './apoio-app-chromium';

// R5-15 (#459): a janela Novo cliente e a tela Importar, no app inteiro com o servidor simulado.

const esperar = (p: any, ms = 150) => p.waitForTimeout(ms);

/** Depois do `goto`: guarda o corpo dos POSTs, deixa o teste responder e anota as confirmações. */
async function preparar(p: any) {
  await p.evaluate(() => {
    const w = window as any;
    const antes = w.urbiVerso.api;
    w.posts = [];
    w.confirmacoes = [];
    w.urbiVerso.confirmar = async (o: any) => (w.confirmacoes.push(o), w.CONFIRMA ?? false);
    w.urbiVerso.api = async (rota: string, o: any) => {
      if ((o?.method ?? 'GET') === 'POST') {
        const corpo = JSON.parse(o.body);
        const dados = await antes(rota, o);
        if (rota === '/contatos/importar' && corpo.simular) return { previa: corpo.linhas.map((_: unknown, i: number) => ({ linha: i + 2, acao: 'nova', motivo: null })) };
        w.posts.push({ rota, corpo });
        if (w.RESPONDER) return w.RESPONDER(rota, corpo);
        return dados;
      }
      // A ficha aberta no fim não é o assunto: a leitura dela fica em voo (o servidor simulado não a tem).
      if (/^\/contatos\/\d+/.test(rota)) return new Promise(() => {});
      return antes(rota, o);
    };
  });
}

const abrir = async (p: any, caminho: string) => {
  await p.goto(`${ORIGEM}/portal_corretor${caminho}`);
  await esperar(p);
  await preparar(p);
};

/** Aciona o item "Novo cliente" do menu Criar. */
const criarCliente = async (p: any) => {
  await p.evaluate(() => {
    const w = window as any;
    const item = [...w.app.shadowRoot.querySelectorAll('urbi-dropdown-item')].find((e: any) => e.textContent.trim() === 'Novo cliente') as HTMLElement;
    item.dispatchEvent(new CustomEvent('urbi:dropdown-select', { bubbles: true, composed: true }));
  });
  await esperar(p);
};

/** Digita nos campos da janela como o primitivo avisa. */
const digitar = (p: any, valores: Record<string, string>) =>
  p.evaluate((v: Record<string, string>) => {
    const w = window as any;
    for (const [rotulo, valor] of Object.entries(v)) {
      const campo = w.achar(`urbi-modal [label="${rotulo}"]`);
      campo.setAttribute('valor', valor);
      campo.dispatchEvent(new CustomEvent(campo.localName === 'urbi-select' ? 'urbi:select-change' : 'urbi:input-change', { detail: { valor } }));
    }
  }, valores);

const botao = (p: any, rotulo: string, vezes = 1) =>
  p.evaluate(([r, n]: [string, number]) => {
    const w = window as any;
    const andar = (raiz: any): any[] => [...raiz.querySelectorAll('*')].flatMap((e: any) => [e, ...(e.shadowRoot ? andar(e.shadowRoot) : [])]);
    const b = andar(w.app.shadowRoot).find((e: any) => e.localName === 'urbi-botao' && e.textContent.trim() === r);
    for (let i = 0; i < n; i++) b.click();
  }, [rotulo, vezes] as [string, number]);

const janela = (p: any) =>
  p.evaluate(() => {
    const w = window as any;
    const m = w.achar('urbi-modal[title="Novo cliente"]');
    if (!m) return null;
    return {
      texto: m.textContent.replace(/\s+/g, ' '),
      campos: [...m.querySelectorAll('urbi-input, urbi-textarea')].map((e: any) => [e.getAttribute('label'), e.getAttribute('valor') ?? '', e.getAttribute('erro') ?? '']),
      marcado: [...m.querySelectorAll('urbi-checkbox')].map((e: any) => e.marcado),
      estilo: !!m.querySelector('[style]'),
    };
  });

async function cenario(t: any, caminho: string, passo: (p: any) => Promise<void>) {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const { navegador, pagina, erros } = await montar(pw);
  try {
    await abrir(pagina, caminho);
    await passo(pagina);
    assert.deepEqual(erros, []);
  } finally {
    await navegador.close();
  }
}

test('Novo cliente: abre pelo Criar sobre a tela atual; obrigatórios; o corpo de sempre; clique duplo cria um só; a ficha fica à mão', (t) =>
  cenario(t, '/', async (p) => {
    await criarCliente(p);
    assert.equal(await p.evaluate(() => location.pathname + location.search), '/portal_corretor/');
    const vazia = (await janela(p))!;
    assert.deepEqual(vazia.campos.map((c: string[]) => c[0]), ['Nome', 'WhatsApp ou telefone', 'E-mail', 'O que procura (opcional)', 'Anotação (opcional)']);
    assert.deepEqual(vazia.marcado, [false, false], 'consentimento e Criar outro nascem desmarcados');
    assert.equal(vazia.estilo, false);
    assert.match(vazia.texto, /Você só guarda o contato de quem sabe disso \(LGPD\)\./);
    assert.match(vazia.texto, /Colar uma conversa e deixar o Mensageiro cadastrar/);

    await botao(p, 'Salvar cliente');
    await esperar(p);
    assert.equal(await p.evaluate(() => (window as any).posts.length), 0);
    assert.deepEqual((await janela(p))!.campos.map((c: string[]) => c[2]).slice(0, 2), ['Escreva o nome.', 'Escreva o WhatsApp ou telefone.']);

    await digitar(p, { Nome: 'Marcos Teles', 'WhatsApp ou telefone': '61997774321', 'O que procura (opcional)': 'casa', 'Anotação (opcional)': 'ligar à tarde' });
    await p.evaluate(() => ((window as any).RESPONDER = () => new Promise((r) => setTimeout(() => r({ id: 55 }), 100))));
    await botao(p, 'Salvar cliente', 2);
    await esperar(p, 400);
    assert.deepEqual(await p.evaluate(() => (window as any).posts), [{
      rota: '/contatos',
      corpo: { nome: 'Marcos Teles', telefone: '61997774321', origem_canal: 'indicacao', papeis: 'comprador', observacoes: 'Interesse: casa\nligar à tarde', consentimento: false },
    }]);
    assert.match((await janela(p))!.texto, /Marcos Teles: cadastro salvo\./);
    await botao(p, 'Abrir a ficha');
    await esperar(p);
    assert.equal(await janela(p), null);
    assert.equal(await p.evaluate(() => location.pathname + location.search), '/portal_corretor/clientes?item=55');
  }));

test('Novo cliente: "Criar outro em seguida" reabre vazia, com o consentimento desmarcado; e-mail e Proprietário vão no corpo', (t) =>
  cenario(t, '/clientes', async (p) => {
    await criarCliente(p);
    await digitar(p, { Nome: 'Ana', 'WhatsApp ou telefone': '61999990000', 'E-mail': ' ana@x.invalid ' });
    await p.evaluate(() => {
      const w = window as any;
      w.achar('urbi-modal urbi-chips-atalho').dispatchEvent(new CustomEvent('urbi:chip-atalho:click', { detail: { id: 'proprietario' } }));
      const [sim, outro] = [...w.achar('urbi-modal').querySelectorAll('urbi-checkbox')] as any[];
      for (const c of [sim, outro]) c.dispatchEvent(new CustomEvent('urbi:checkbox-change', { detail: { marcado: true } }));
      w.RESPONDER = () => ({ id: 56 });
    });
    await botao(p, 'Salvar cliente');
    await esperar(p, 300);
    const depois = (await janela(p))!;
    assert.deepEqual(depois.campos.map((c: string[]) => c[1]), ['', '', '', '', '']);
    assert.deepEqual(depois.marcado, [false, true]);
    assert.match(depois.texto, /Ana: cadastro salvo\./);
    const corpo = await p.evaluate(() => (window as any).posts[0].corpo);
    assert.deepEqual([corpo.consentimento, corpo.email, corpo.papeis], [true, 'ana@x.invalid', 'proprietario']);
    assert.equal(await p.evaluate(() => location.pathname), '/portal_corretor/clientes');
  }));

test('Novo cliente: recusado, o digitado fica; telefone repetido oferece abrir o cadastro', (t) =>
  cenario(t, '/', async (p) => {
    await criarCliente(p);
    await digitar(p, { Nome: 'Bia', 'WhatsApp ou telefone': '61999990000' });
    await p.evaluate(() => ((window as any).RESPONDER = () => Promise.reject(Object.assign(new Error('Já existe um contato com este telefone: Ana.'), { codigo: 'DUPLICATA', detalhes: [7] }))));
    await botao(p, 'Salvar cliente');
    await esperar(p, 300);
    assert.equal(await p.evaluate(() => (window as any).confirmacoes[0].rotuloConfirmar), 'Abrir Ana');
    const fica = (await janela(p))!;
    assert.deepEqual(fica.campos.map((c: string[]) => c[1]).slice(0, 2), ['Bia', '61999990000']);
    assert.match(fica.texto, /Não foi possível salvar/);
    await p.evaluate(() => ((window as any).CONFIRMA = true));
    await botao(p, 'Salvar cliente');
    await esperar(p, 300);
    assert.equal(await janela(p), null);
    assert.equal(await p.evaluate(() => location.search), '?item=7');
  }));

test('Novo cliente: conta trocada com o envio em voo fecha a janela, sem aviso na outra', (t) =>
  cenario(t, '/', async (p) => {
    await criarCliente(p);
    await digitar(p, { Nome: 'Bia', 'WhatsApp ou telefone': '61999990000' });
    await p.evaluate(() => ((window as any).RESPONDER = () => new Promise((r) => setTimeout(() => r({ id: 9 }), 200))));
    await botao(p, 'Salvar cliente');
    await p.evaluate(() => (window as any).trocarConta(200));
    await esperar(p, 500);
    assert.equal(await janela(p), null);
    assert.deepEqual(await p.evaluate(() => (window as any).alertas ?? []), []);
  }));

test('/clientes?criar=cliente abre a janela uma vez: o pedido sai do endereço e recarregar não reabre', (t) =>
  cenario(t, '/clientes?criar=cliente', async (p) => {
    assert.ok(await janela(p));
    assert.equal(await p.evaluate(() => location.search), '');
    await p.reload();
    await esperar(p);
    assert.equal(await janela(p), null);
  }));

test('Novo cliente: com o envio em voo, o aviso do anterior sai e nada fecha a janela; recusado, só o erro; salvo, o aviso é o novo', (t) =>
  cenario(t, '/', async (p) => {
    await criarCliente(p);
    await digitar(p, { Nome: 'Ana', 'WhatsApp ou telefone': '61999990000' });
    await p.evaluate(() => {
      const w = window as any;
      const outro = w.achar('urbi-modal').querySelectorAll('urbi-checkbox')[1];
      outro.dispatchEvent(new CustomEvent('urbi:checkbox-change', { detail: { marcado: true } }));
      w.RESPONDER = () => ({ id: 56 });
    });
    await botao(p, 'Salvar cliente');
    await esperar(p, 300);
    assert.match((await janela(p))!.texto, /Ana: cadastro salvo\..*Abrir a ficha/);

    await digitar(p, { Nome: 'Bia', 'WhatsApp ou telefone': '61988880000' });
    await p.evaluate(() => ((window as any).RESPONDER = () => new Promise((ok, nao) => Object.assign(window, { ok, nao }))));
    await botao(p, 'Salvar cliente');
    await esperar(p);
    await p.evaluate(() => (window as any).achar('urbi-modal').dispatchEvent(new CustomEvent('urbi-modal:close')));
    await esperar(p);
    const emVoo = (await janela(p))!;
    assert.doesNotMatch(emVoo.texto, /cadastro salvo|Abrir a ficha/);
    const travados = await p.evaluate(() =>
      [...(window as any).achar('urbi-modal').querySelectorAll('urbi-botao')].map((b: any) => [b.textContent.trim(), b.hasAttribute('desabilitado') || b.hasAttribute('carregando')]));
    assert.deepEqual(travados.filter((b: [string, boolean]) => !b[1]), [], 'nenhum botão solto durante o envio');

    await p.evaluate(() => (window as any).nao(new Error('Telefone inválido.')));
    await esperar(p);
    const recusado = (await janela(p))!;
    assert.match(recusado.texto, /Telefone inválido\./);
    assert.doesNotMatch(recusado.texto, /cadastro salvo|Abrir a ficha/);
    assert.deepEqual(recusado.campos.map((c: string[]) => c[1]).slice(0, 2), ['Bia', '61988880000']);

    await botao(p, 'Salvar cliente');
    await p.evaluate(() => (window as any).ok({ id: 57 }));
    await esperar(p, 300);
    assert.match((await janela(p))!.texto, /Bia: cadastro salvo\..*Abrir a ficha/);
  }));

test('Novo cliente: Enter num campo de uma linha salva; na Anotação, não', (t) =>
  cenario(t, '/', async (p) => {
    await criarCliente(p);
    await digitar(p, { Nome: 'Ana', 'WhatsApp ou telefone': '61999990000' });
    const enter = (rotulo: string) =>
      p.evaluate((r: string) => (window as any).achar(`urbi-modal [label="${r}"]`).dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, composed: true })), rotulo);
    await enter('Anotação (opcional)');
    await esperar(p);
    assert.equal(await p.evaluate(() => (window as any).posts.length), 0);
    await enter('Nome');
    await esperar(p);
    assert.equal(await p.evaluate(() => (window as any).posts.length), 1);
  }));

/** Cadastra pela janela e conta as leituras que o cadastro provocou. */
async function releituras(p: any, rotas: string[]) {
  await criarCliente(p);
  await digitar(p, { Nome: 'Ana', 'WhatsApp ou telefone': '61999990000' });
  await p.evaluate(() => {
    const w = window as any;
    w.RESPONDER = () => ({ id: 56 });
    w.marco = w.chamadas.length;
  });
  await botao(p, 'Salvar cliente');
  await esperar(p, 400);
  return p.evaluate((rs: string[]) => {
    const w = window as any;
    return rs.map((r) => w.chamadas.slice(w.marco).filter((c: string) => c === `GET ${r} @100`).length);
  }, rotas);
}

// A frase de Clientes também lê `/contatos?`: com o papel no endereço, a leitura da Lista é outra rota.
for (const [nome, caminho, rotas, vezes] of [
  ['Lista', '/clientes?papel=comprador', ['/contatos?papel=comprador', '/contatos?'], [1, 1]],
  ['Funil', '/clientes?visao=funil', ['/funil/quadro?'], [1]],
  ['Início', '/', ['/inicio'], [1]],
] as const)
  test(`Novo cliente: ${nome} relê uma vez depois do cadastro`, (t) =>
    cenario(t, caminho, async (p) => assert.deepEqual(await releituras(p, [...rotas]), vezes)));

const lista = (p: any) =>
  p.evaluate(() => {
    const r = (window as any).achar('pc-tela-clientes').shadowRoot;
    return { tabela: !!r.querySelector('urbi-tabela'), erro: r.innerHTML.includes('Não foi possível carregar os clientes'), semFiltro: r.innerHTML.includes('Nenhum cliente com estes filtros') };
  });

/** O GET da Lista passa a responder o que o teste mandar em `LER`. */
const interceptarLista = (p: any) =>
  p.evaluate(() => {
    const w = window as any;
    const antes = w.urbiVerso.api;
    w.urbiVerso.api = (rota: string, o: any) => (w.LER && rota.startsWith('/contatos?') && !o?.method ? w.LER(rota) : antes(rota, o));
  });

const criado = (p: any) => p.evaluate(() => window.dispatchEvent(new CustomEvent('pc:cliente-criado', { detail: { id: 56 } })));

test('Lista: a releitura do cadastro que falha mantém as linhas; com o filtro trocado, só o erro', (t) =>
  cenario(t, '/clientes', async (p) => {
    await interceptarLista(p);
    await p.evaluate(() => ((window as any).LER = () => Promise.reject(new Error('Falhou.'))));
    await criado(p);
    await esperar(p);
    assert.deepEqual(await lista(p), { tabela: true, erro: true, semFiltro: false });
    // Filtro trocado com a leitura em voo: as linhas em memória são do filtro antigo, e a releitura do cadastro falha.
    await p.evaluate(() => {
      const w = window as any;
      w.LER = () => new Promise(() => {});
      w.achar('pc-tela-clientes').shadowRoot.querySelector('urbi-chips-atalho').dispatchEvent(new CustomEvent('urbi:chip-atalho:click', { detail: { id: 'novos' } }));
    });
    await esperar(p);
    assert.equal(await p.evaluate(() => location.search), '?pronto=novos');
    assert.deepEqual(await lista(p), { tabela: false, erro: false, semFiltro: false });
    await p.evaluate(() => ((window as any).LER = () => Promise.reject(new Error('Falhou.'))));
    await criado(p);
    await esperar(p);
    assert.deepEqual(await lista(p), { tabela: false, erro: true, semFiltro: false });
  }));

// Com o papel no endereço, a leitura da Lista se distingue da frase de Clientes.
test('Lista: "Tentar de novo" depois da releitura que falhou relê as mesmas páginas; falhando outra vez, as linhas ficam', (t) =>
  cenario(t, '/clientes?papel=comprador', async (p) => {
    await interceptarLista(p);
    await p.evaluate(() => {
      const w = window as any;
      w.LER = (rota: string) => {
        const pagina = Number(new URLSearchParams(rota.split('?')[1]).get('pagina') ?? 1);
        if (rota.includes('papel=comprador')) (w.paginas ??= []).push(pagina);
        return w.FALHA ? Promise.reject(new Error('Falhou.')) : Promise.resolve({ dados: [{ id: pagina, nome: `Cliente ${pagina}`, papeis: 'comprador' }], total: 3 });
      };
    });
    const lidas = () => p.evaluate(() => (window as any).paginas.splice(0));
    const linhas = () => p.evaluate(() => (window as any).achar('pc-tela-clientes').shadowRoot.querySelector('urbi-tabela')?.linhas.map((c: any) => c.id) ?? null);
    await criado(p);
    await esperar(p);
    await botao(p, 'Mostrar mais (2)');
    await esperar(p);
    assert.deepEqual([await lidas(), await linhas()], [[1, 2], [1, 2]]);

    await p.evaluate(() => ((window as any).FALHA = true));
    await criado(p);
    await esperar(p);
    assert.deepEqual([await lidas(), await linhas()], [[1, 2], [1, 2]]);
    await botao(p, 'Tentar de novo');
    await esperar(p);
    assert.deepEqual([await lidas(), await linhas()], [[1, 2], [1, 2]]);
    assert.equal((await lista(p)).erro, true);

    await p.evaluate(() => ((window as any).FALHA = false));
    await botao(p, 'Tentar de novo');
    await esperar(p);
    assert.deepEqual([await lidas(), await linhas()], [[1, 2], [1, 2]]);
    assert.equal((await lista(p)).erro, false);
  }));

test('Lista: no primeiro cliente da conta, a releitura em voo não diz "Nenhum cliente com estes filtros"', (t) =>
  cenario(t, '/clientes', async (p) => {
    await interceptarLista(p);
    await p.evaluate(() => {
      const w = window as any;
      w.LER = () => Promise.resolve({ dados: [], total: 0 });
      return w.achar('pc-tela-clientes').carregar();
    });
    await p.evaluate(() => ((window as any).LER = () => new Promise(() => {})));
    await criado(p);
    await esperar(p);
    assert.deepEqual(await lista(p), { tabela: false, erro: false, semFiltro: false });
  }));

/** "Colar uma conversa" pela janela, até a confirmação; a espera do Mensageiro (2 s) é de verdade. */
async function colarPelaJanela(p: any) {
  await criarCliente(p);
  await p.evaluate(() => {
    const w = window as any;
    const antes = w.urbiVerso.api;
    let n = 0;
    w.urbiVerso.formulario = async () => (n++ ? { nome: 'Caio', telefone: '61977770000', consentimento: false } : { texto: 'Oi', ciente: true });
    w.urbiVerso.api = (rota: string, o: any) => (rota === '/entradas/3' ? Promise.resolve({ estado: 'proposta', cadastro_sugerido: {} }) : antes(rota, o));
    w.RESPONDER = (rota: string) => (rota === '/entradas/conversa-colada' ? { id: 3 } : { contato_id: 77 });
  });
  await botao(p, 'Colar uma conversa e deixar o Mensageiro cadastrar');
  await esperar(p);
}

const rotasDosPosts = (p: any) => p.evaluate(() => (window as any).posts.map((x: any) => x.rota));

test('Novo cliente: "Colar uma conversa" termina na janela, com "Abrir a ficha"', (t) =>
  cenario(t, '/', async (p) => {
    await colarPelaJanela(p);
    await esperar(p, 2300);
    assert.deepEqual(await rotasDosPosts(p), ['/entradas/conversa-colada', '/entradas/3/confirmar']);
    assert.match((await janela(p))!.texto, /Cadastro salvo\..*Abrir a ficha/);
    assert.deepEqual(await p.evaluate(() => (window as any).avisos ?? []), []);
  }));

test('Novo cliente: janela fechada durante a leitura, o cadastro confirmado avisa sem navegar', (t) =>
  cenario(t, '/', async (p) => {
    await colarPelaJanela(p);
    await botao(p, 'Cancelar');
    await esperar(p, 2300);
    assert.deepEqual(await rotasDosPosts(p), ['/entradas/conversa-colada', '/entradas/3/confirmar']);
    assert.deepEqual(await p.evaluate(() => (window as any).avisos), ['Cadastro salvo.']);
    assert.equal(await janela(p), null);
    assert.equal(await p.evaluate(() => location.pathname + location.search), '/portal_corretor/');
  }));

test('Novo cliente: conta trocada durante a leitura do Mensageiro, silêncio', (t) =>
  cenario(t, '/', async (p) => {
    await colarPelaJanela(p);
    await p.evaluate(() => (window as any).trocarConta(200));
    await esperar(p, 2300);
    assert.deepEqual(await rotasDosPosts(p), ['/entradas/conversa-colada']);
    assert.deepEqual(await p.evaluate(() => [(window as any).avisos ?? [], (window as any).alertas ?? []]), [[], []]);
  }));

const tela = (p: any) =>
  p.evaluate(() => {
    const w = window as any;
    const principal = w.achar('pc-tela-importar').shadowRoot;
    const lateral = w.achar('pc-importar-regras').shadowRoot;
    const titulos = (r: any) => [...r.querySelectorAll('urbi-card')].map((c: any) => c.getAttribute('titulo'));
    return {
      principal: titulos(principal),
      lateral: titulos(lateral),
      estilo: !!principal.querySelector('[style]') || !!lateral.querySelector('[style]'),
      selects: [...principal.querySelectorAll('urbi-select')].map((s: any) => s.getAttribute('label')),
      botoes: [...lateral.querySelectorAll('urbi-botao')].map((b: any) => b.textContent.trim()),
      texto: principal.textContent.replace(/\s+/g, ' '),
      forma: w.achar('urbi-3-colunas')?.getAttribute('largura-esquerda') ?? null,
    };
  });

const arquivo = (p: any, texto: string) =>
  p.evaluate(async (t: string) => {
    await (window as any).achar('pc-tela-importar').escolher({ detail: { arquivo: new File([t], 'clientes.csv', { type: 'text/csv' }) } });
  }, texto);

test('Importar: os quatro cartões em principal-lateral; o número do botão vem do arquivo; "De onde vem a planilha?" só com dois modelos', (t) =>
  cenario(t, '/clientes/importar', async (p) => {
    let r = await tela(p);
    assert.deepEqual(r.principal, ['De onde vêm', 'Arquivo']);
    assert.deepEqual(r.lateral, ['Se o contato já existir', 'Depois de importar']);
    assert.match(r.forma!, /0\.67/);
    await arquivo(p, 'nome,telefone,email\nAna,61999990001,a@x.invalid\nBia,61999990002,\n,61999990003,\n');
    await esperar(p);
    r = await tela(p);
    assert.deepEqual(r.principal, ['De onde vêm', 'Arquivo', 'Colunas', 'Prévia']);
    assert.deepEqual(r.botoes, ['Importar 2 contatos', 'Cancelar']);
    assert.equal(r.estilo, false);
    assert.ok(!r.selects.includes('De onde vem a planilha?'), 'um modelo só: o campo não aparece');
    await p.evaluate(() => {
      const w = window as any;
      w.MODELOS.push({ id: 'outro', rotulo: 'Outro modelo', campos: {} });
      w.achar('pc-tela-importar').requestUpdate();
    });
    await esperar(p);
    assert.ok((await tela(p)).selects.includes('De onde vem a planilha?'));
  }));

test('Importar: a regra dos repetidos escolhida vai no envio; clique duplo importa uma vez e o relatório toma o lugar da Prévia; lote que falha não vira "tudo importado"', (t) =>
  cenario(t, '/clientes/importar', async (p) => {
    await arquivo(p, 'nome\nAna\nBia\n');
    await esperar(p);
    // A regra dos repetidos: outro atalho troca a explicação e vai no corpo do envio.
    const regra = () => p.evaluate(() => (window as any).achar('pc-importar-regras').shadowRoot.querySelector('urbi-chips-atalho ~ urbi-prosa').textContent);
    assert.match(await regra(), /^Pular: o contato que já existe fica como está\./);
    await p.evaluate(() => (window as any).achar('pc-importar-regras').shadowRoot.querySelector('urbi-chips-atalho').dispatchEvent(new CustomEvent('urbi:chip-atalho:click', { detail: { id: 'atualizar_vazios' } })));
    await esperar(p);
    assert.match(await regra(), /^Completar: preenche só os campos que estão vazios/);
    await p.evaluate(() => ((window as any).RESPONDER = () => new Promise((r) => setTimeout(() => r({ criados: 1, unidos: 0, pulados: 0, rejeitados: [{ linha: 3, motivo: 'Telefone inválido.' }] }), 100))));
    await botao(p, 'Importar 2 contatos', 2);
    await esperar(p, 400);
    assert.deepEqual(await p.evaluate(() => (window as any).posts.map((x: any) => [x.rota, x.corpo.modo])), [['/contatos/importar', 'atualizar_vazios']]);
    const r = await tela(p);
    assert.deepEqual(r.principal, ['De onde vêm', 'Arquivo', 'Colunas', 'Relatório da importação']);
    assert.match(r.texto, /1 criados .* 1 rejeitados/);
    assert.match(r.texto, /Baixar relatório/);

    // Duas partes (401 linhas): a segunda falha.
    await arquivo(p, `nome\n${Array.from({ length: 401 }, (_, i) => `C${i}`).join('\n')}\n`);
    await esperar(p);
    await p.evaluate(() => {
      const w = window as any;
      let n = 0;
      w.RESPONDER = () => (n++ ? Promise.reject(new Error('Falhou.')) : { criados: 400, unidos: 0, pulados: 0, rejeitados: [] });
    });
    await botao(p, 'Importar 401 contatos');
    await esperar(p, 400);
    assert.match((await tela(p)).texto, /A importação parou no meio\. Até aqui: 400 criados/);
    assert.deepEqual(await p.evaluate(() => (window as any).alertas), ['A importação parou']);
  }));

test('Importar: arquivo sem linhas e coluna do nome faltando mostram a frase de hoje', (t) =>
  cenario(t, '/clientes/importar', async (p) => {
    await arquivo(p, 'nome\n');
    assert.deepEqual(await p.evaluate(() => (window as any).alertas), ['Arquivo vazio']);
    await arquivo(p, 'xpto\nAna\n');
    await esperar(p);
    const r = await tela(p);
    assert.match(r.texto, /Escolha qual coluna da planilha tem o nome do contato\./);
    assert.deepEqual(r.botoes, ['Importar 0 contatos', 'Cancelar']);
  }));

// #495: dois arquivos em seguida. Vale o último escolhido, qualquer que seja a ordem das leituras.
for (const ordem of [['b', 'a'], ['a', 'b']] as const)
  test(`Importar: dois arquivos em seguida, leitura termina na ordem ${ordem.join(', ')}; a prévia é a do segundo`, (t) =>
    cenario(t, '/clientes/importar', async (p) => {
      await p.evaluate(() => {
        const w = window as any;
        const tela = w.achar('pc-tela-importar');
        w.ler = {};
        for (const [id, nome] of [['a', 'Ana'], ['b', 'Bia']]) {
          const bytes = new TextEncoder().encode(`nome,telefone\n${nome},61999990000\n`);
          const arquivo = { name: `${id}.csv`, arrayBuffer: () => new Promise((r) => (w.ler[id] = () => r(bytes.buffer))) };
          void tela.escolher({ detail: { arquivo } });
        }
      });
      // Com a leitura em voo, não há o que importar.
      const texto = () => p.evaluate(() => (window as any).achar('pc-importar-regras').shadowRoot.textContent.replace(/\s+/g, ' '));
      assert.doesNotMatch(await texto(), /Importar \d/);
      for (const id of ordem) {
        await p.evaluate((i: string) => (window as any).ler[i](), id);
        await esperar(p);
      }
      const tela = await p.evaluate(() => {
        const r = (window as any).achar('pc-tela-importar').shadowRoot;
        return { texto: r.textContent.replace(/\s+/g, ' '), nomes: r.querySelector('urbi-tabela')?.linhas.map((l: any) => l.nome) ?? null };
      });
      assert.match(tela.texto, /b\.csv/);
      assert.deepEqual(tela.nomes, ['Bia']);
    }));

test('Importar: arquivo trocado e depois limpo com a leitura em voo não reaparece; o mesmo ao trocar a fonte', (t) =>
  cenario(t, '/clientes/importar', async (p) => {
    for (const desistir of ['limpar', 'fonte']) {
      await p.evaluate(async (como: string) => {
        const w = window as any;
        const tela = w.achar('pc-tela-importar');
        const bytes = new TextEncoder().encode('nome,telefone\nAna,61999990000\n');
        let ler!: () => void;
        const feito = tela.escolher({ detail: { arquivo: { name: 'a.csv', arrayBuffer: () => new Promise((r) => (ler = () => r(bytes.buffer))) } } });
        if (como === 'limpar') void tela.escolher({ detail: { arquivo: null } });
        else tela.fonte('vcard');
        ler();
        await feito;
      }, desistir);
      await esperar(p);
      assert.doesNotMatch(await p.evaluate(() => (window as any).achar('pc-tela-importar').shadowRoot.textContent), /a\.csv/, desistir);
    }
  }));
