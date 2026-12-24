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

test('Novo cliente: "Criar outro em seguida" reabre vazia, com o consentimento desmarcado; a Lista relê', (t) =>
  cenario(t, '/clientes', async (p) => {
    await criarCliente(p);
    await digitar(p, { Nome: 'Ana', 'WhatsApp ou telefone': '61999990000' });
    await p.evaluate(() => {
      const w = window as any;
      const [sim, outro] = [...w.achar('urbi-modal').querySelectorAll('urbi-checkbox')] as any[];
      for (const c of [sim, outro]) c.dispatchEvent(new CustomEvent('urbi:checkbox-change', { detail: { marcado: true } }));
      w.RESPONDER = () => ({ id: 56 });
      w.marco = w.chamadas.length;
    });
    await botao(p, 'Salvar cliente');
    await esperar(p, 300);
    const depois = (await janela(p))!;
    assert.deepEqual(depois.campos.map((c: string[]) => c[1]), ['', '', '', '', '']);
    assert.deepEqual(depois.marcado, [false, true]);
    assert.match(depois.texto, /Ana: cadastro salvo\./);
    assert.equal(await p.evaluate(() => (window as any).posts[0].corpo.consentimento), true);
    const relidas = await p.evaluate(() => (window as any).chamadas.slice((window as any).marco).filter((c: string) => c.startsWith('GET /contatos?')));
    assert.ok(relidas.length >= 1, 'a Lista e a frase relêem');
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

test('Importar: clique duplo importa uma vez e o relatório toma o lugar da Prévia; lote que falha não vira "tudo importado"', (t) =>
  cenario(t, '/clientes/importar', async (p) => {
    await arquivo(p, 'nome\nAna\nBia\n');
    await esperar(p);
    await p.evaluate(() => ((window as any).RESPONDER = () => new Promise((r) => setTimeout(() => r({ criados: 1, unidos: 0, pulados: 0, rejeitados: [{ linha: 3, motivo: 'Telefone inválido.' }] }), 100))));
    await botao(p, 'Importar 2 contatos', 2);
    await esperar(p, 400);
    assert.equal(await p.evaluate(() => (window as any).posts.length), 1);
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
