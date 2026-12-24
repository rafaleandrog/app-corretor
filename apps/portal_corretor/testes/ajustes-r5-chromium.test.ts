import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { build } from 'esbuild';

// Ajustes (rodada 5, R5-21, #465) no DOM de verdade (Chromium): o Salvar de Seu perfil, que grava por mais de
// uma rota (uma recusa não vira "Salvo" nem apaga o digitado; o resto da Página não é tocado; a troca de conta
// não grava na conta errada), o Horário sem o lembrete de visita, o menu e a seção como páginas no celular e a
// forma de cada seção (até quatro cartões, sem `style=`). O Salvar manda só o que mudou, com o resto relido. Os `urbi-*` são elementos sem registro. Sem
// Playwright, pula.

function playwright(): any {
  try {
    return createRequire(import.meta.url)('playwright');
  } catch {
    return null;
  }
}

const ORIGEM = 'https://app.exemplo';

const BLOCOS = [
  { tipo: 'apresentacao', ativo: true, titulo: 'Encontre o imóvel', texto: 'Atendo no Sudoeste.' },
  { tipo: 'contato', ativo: true, whatsapp: true, instagram: null },
];

const ENTRADA = `
import { render } from 'lit';
import { cabecalhoAjustes, renderAjustes } from './frontend/telas/ajustes';
window.chamadas = [];
window.avisos = [];
window.falhas = {};
window.portoes = {};
window.conta = 100;
window.marca = { cor_primaria: '#123456', cor_secundaria: '#abcdef', estilo: 'moderno', assinatura: null, tom_voz: 'proximo', logo_url: null, foto_url: null, referencias: [] };
window.perfil = { nome: 'Imobiliária Marina', tipo: 'corretor_autonomo', documento: null, creci_juridico: null };
window.eu = { creci: null, telefone: '+5561999990000', nome_profissional: 'Marina', regioes: 'Lago Sul' };
window.noAr = true;
window.admin = false;
window.prazos = { prazo_primeiro_atendimento_min: 30, dias_cliente_parado: 7, validade_selecao_dias: 15, lembrete_visita_horas: 2 };
window.pagina = { endereco: 'marina', nome_exibicao: 'Marina Souza', blocos: ${JSON.stringify(BLOCOS)}, tema_visual: 'miami', publicada_em: '2026-11-03T12:00:00.000Z' };
window.urbiVerso = {
  subRota: () => location.pathname.replace(/^\\/portal_corretor/, '') || '/',
  href: (s) => '/portal_corretor' + s,
  navegarSub: () => {},
  usuario: () => ({ id: 1, nome: 'Marina', email: 'marina@exemplo.com' }),
  contexto: () => ({ conta: { resolucao: 'escopado', contas: [{ id: 100, nome: 'A' }, { id: 200, nome: 'B' }], contaEscrita: window.conta } }),
  notificar: (m) => window.avisos.push(m),
  alertar: async () => {},
  api: async (rota, op) => {
    const metodo = op?.method ?? 'GET';
    const [caminho] = rota.split('?');
    const chave = metodo + ' ' + caminho;
    window.chamadas.push({ chave, corpo: typeof op?.body === 'string' ? JSON.parse(op.body) : undefined });
    if (window.portoes[chave]) await window.portoes[chave];
    if (window.falhas[chave]) throw Object.assign(new Error(window.falhas[chave]), { status: 422, codigo: 'DADOS_INVALIDOS' });
    if (chave === 'GET /conta') return {
      perfil: structuredClone(window.perfil),
      configuracoes: structuredClone(window.prazos),
      meu_perfil: structuredClone(window.eu),
      admin_em_conta_real: window.admin,
    };
    // Como o backend: a linha gravada volta inteira.
    if (chave === 'PUT /conta/meu-perfil') return { ...(window.eu = { ...window.eu, ...JSON.parse(op.body) }), avisos: [] };
    if (chave === 'PUT /conta/perfil') return { ...(window.perfil = { ...window.perfil, ...JSON.parse(op.body) }) };
    if (chave === 'PUT /conta/configuracoes') return Object.assign(window.prazos, JSON.parse(op.body));
    if (chave === 'GET /estudio/marca') return structuredClone(window.marca);
    if (chave === 'PUT /estudio/marca') return { ...Object.assign(window.marca, JSON.parse(op.body)), vitrine_desatualizada: !window.noAr };
    if (chave === 'POST /estudio/marca/arquivos' || chave === 'POST /estudio/marca/republicar') return { ...structuredClone(window.marca), vitrine_desatualizada: !window.noAr };
    if (chave === 'GET /pagina') return { pagina: structuredClone(window.pagina), numeros: {} };
    if (chave === 'PUT /pagina') return { pagina: Object.assign(window.pagina, JSON.parse(op.body)) };
    if (chave === 'GET /conexoes') return { instagram: null, disponivel: true, retorno: 'https://app.exemplo/r' };
    if (chave === 'GET /negociador/config') return { ligado: true, conduz_padrao: 'ia', gatilhos: {}, estilo: 'firme', instrucoes_corretor: null, versao: 0 };
    if (chave === 'GET /automacoes') return { regras: [{ chave: 'lead_novo', titulo: 'Cliente novo', descricao: 'd', ativa: true, dias: null, unidade: null, ultimo_disparo_em: null, disparos_30d: 0 }] };
    if (chave === 'GET /agentes') return { agentes: [{ modelo: 'negociador', estado: 'ligado' }], precisa_de_voce: 0 };
    return {};
  },
};
const raiz = document.getElementById('raiz');
const desenhar = () => render(renderAjustes(desenhar), raiz);
window.cabecalho = cabecalhoAjustes;
window.desenhar = desenhar;
window.addEventListener('popstate', desenhar);
desenhar();
window.todos = (seletor, no = document) => {
  const fila = [no];
  const achados = new Set();
  const vistos = new Set();
  while (fila.length) {
    const n = fila.shift();
    if (vistos.has(n)) continue;
    vistos.add(n);
    if (n.shadowRoot) fila.push(n.shadowRoot);
    for (const e of n.querySelectorAll?.(seletor) ?? []) achados.add(e);
    for (const e of n.querySelectorAll?.('*') ?? []) if (e.shadowRoot) fila.push(e.shadowRoot);
  }
  return [...achados];
};
window.digitar = (rotulo, valor) => {
  const e = window.todos('[label]').find((x) => x.getAttribute('label') === rotulo);
  const tipo = e.localName === 'urbi-textarea' || e.localName === 'urbi-input' ? 'urbi:input-change' : 'urbi:input-numero-change';
  e.setAttribute('valor', valor);
  e.dispatchEvent(new CustomEvent(tipo, { detail: { valor }, bubbles: true, composed: true }));
};
window.abrir = (id) => window.todos('urbi-nav')[0].dispatchEvent(new CustomEvent('urbi:nav-selecionar', { detail: { id }, bubbles: true, composed: true }));
window.prender = (chave) => { window.portoes[chave] = new Promise((ok) => (window.soltar = () => { delete window.portoes[chave]; ok(); })); };
window.salvar = () => window.todos('urbi-botao').find((b) => b.textContent.trim() === 'Salvar').click();
window.banners = () => window.todos('urbi-banner').map((b) => b.textContent.replace(/\\s+/g, ' ').trim());
window.valor = (rotulo) => window.todos('[label]').find((x) => x.getAttribute('label') === rotulo)?.getAttribute('valor');
`;

type Chamada = { chave: string; corpo?: any };

async function montar(pw: any, endereco: string, largura = 1440) {
  const pacote = await build({ stdin: { contents: ENTRADA, resolveDir: process.cwd(), loader: 'ts' }, bundle: true, write: false, format: 'iife', target: 'es2022', tsconfig: 'tsconfig.json', logLevel: 'silent' });
  const html = `<!doctype html><html><head><meta charset="utf-8"></head><body><div id="raiz"></div><script>${pacote.outputFiles[0].text}</script></body></html>`;
  const navegador = await pw.chromium.launch();
  const pagina = await navegador.newPage({ viewport: { width: largura, height: 900 } });
  const erros: string[] = [];
  pagina.on('pageerror', (e: Error) => erros.push(e.message));
  await pagina.route(`${ORIGEM}/**`, (r: any) => r.fulfill({ contentType: 'text/html', body: html }));
  await pagina.goto(`${ORIGEM}/portal_corretor${endereco}`);
  await pagina.waitForTimeout(150);
  return { navegador, pagina, erros };
}

const esperar = (p: any) => p.waitForTimeout(120);
const gravacoes = async (p: any): Promise<Chamada[]> => (await p.evaluate(() => (window as any).chamadas as Chamada[])).filter((c: Chamada) => !c.chave.startsWith('GET '));

function caso(nome: string, endereco: string, fn: (p: any) => Promise<void>, largura?: number) {
  test(`Ajustes R5-21: ${nome}`, async (t) => {
    const pw = playwright();
    if (!pw) return t.skip('Playwright não instalado neste ambiente');
    const { navegador, pagina, erros } = await montar(pw, endereco, largura);
    try {
      await fn(pagina);
      assert.deepEqual(erros, []);
    } finally {
      await navegador.close();
    }
  });
}

caso('muda só o telefone: só o perfil é gravado; Página, conta e marca não', '/ajustes', async (p) => {
  await p.evaluate(() => {
    const w = window as any;
    w.digitar('WhatsApp', '(61) 98888-0000');
    w.salvar();
  });
  await esperar(p);
  assert.deepEqual((await gravacoes(p)).map((c) => c.chave), ['PUT /conta/meu-perfil']);
});

caso('nome e frase vão pelo PUT /pagina relido, sem tocar nos outros blocos, no tema nem na publicação', '/ajustes', async (p) => {
  await p.evaluate(() => {
    const w = window as any;
    w.digitar('Frase de apresentação (na sua Página)', 'Nova frase.');
    // Mudança feita em outra aba depois que a tela leu: não pode ser desfeita.
    w.pagina.nome_exibicao = 'Nome de outra aba';
    w.pagina.blocos = w.pagina.blocos.map((b: any) => (b.tipo === 'contato' ? { ...b, instagram: 'marina' } : b));
    w.salvar();
  });
  await esperar(p);
  const put = (await gravacoes(p)).find((c) => c.chave === 'PUT /pagina')!;
  assert.deepEqual(put.corpo, {
    endereco: 'marina',
    nome_exibicao: 'Nome de outra aba',
    blocos: [{ ...BLOCOS[0], texto: 'Nova frase.' }, { ...BLOCOS[1], instagram: 'marina' }],
    tema_visual: 'miami',
  });
});

caso('uma parte recusada: diz qual não salvou, mantém o digitado e não afirma "Salvo"', '/ajustes', async (p) => {
  await p.evaluate(() => {
    const w = window as any;
    w.falhas['PUT /pagina'] = 'Este endereço já está em uso.';
    w.digitar('WhatsApp', '(61) 98888-0000');
    w.digitar('Nome na sua Página', 'Marina Imóveis');
    w.digitar('Cor principal', '#000000');
    w.salvar();
  });
  await esperar(p);
  const banner = (await p.evaluate(() => (window as any).banners() as string[])).join(' | ');
  assert.match(banner, /Não salvou: Nome e frase na Página \(/);
  assert.match(banner, /Salvou: Seu perfil, Sua marca\./);
  assert.equal(await p.evaluate(() => (window as any).valor('Nome na sua Página')), 'Marina Imóveis');
  assert.deepEqual(await p.evaluate(() => (window as any).avisos), []);
  // Tentar de novo grava só o que faltou.
  await p.evaluate(() => {
    const w = window as any;
    delete w.falhas['PUT /pagina'];
    w.chamadas = [];
    w.salvar();
  });
  await esperar(p);
  assert.deepEqual((await gravacoes(p)).map((c) => c.chave), ['PUT /pagina']);
  assert.deepEqual(await p.evaluate(() => (window as any).avisos), ['Salvo.']);
});

caso('nome da Página vazio barra tudo antes do primeiro envio', '/ajustes', async (p) => {
  await p.evaluate(() => {
    const w = window as any;
    w.digitar('Nome na sua Página', '  ');
    w.salvar();
  });
  await esperar(p);
  assert.deepEqual(await gravacoes(p), []);
  assert.match((await p.evaluate(() => (window as any).banners() as string[])).join(' '), /Informe o nome que aparece na página\./);
});

caso('troca de conta no meio do Salvar: nada mais é enviado nem avisado', '/ajustes', async (p) => {
  await p.evaluate(() => {
    const w = window as any;
    w.prender('PUT /conta/meu-perfil');
    w.digitar('WhatsApp', '(61) 98888-0000');
    w.digitar('Nome da conta', 'Outra');
    w.digitar('Nome na sua Página', 'Marina Imóveis');
    w.digitar('Cor principal', '#000000');
    w.salvar();
  });
  await esperar(p);
  await p.evaluate(() => {
    const w = window as any;
    w.conta = 200;
    w.soltar();
  });
  await esperar(p);
  assert.deepEqual((await gravacoes(p)).map((c) => c.chave), ['PUT /conta/meu-perfil']);
  assert.deepEqual(await p.evaluate(() => (window as any).avisos), []);
});

caso('Horário de atendimento grava os dois prazos sem o lembrete de visita', '/ajustes?aba=atendimento', async (p) => {
  await p.evaluate(() => {
    const w = window as any;
    w.digitar('Cliente parado depois de (dias)', 9);
    w.salvar();
  });
  await esperar(p);
  assert.deepEqual(await gravacoes(p), [{ chave: 'PUT /conta/configuracoes', corpo: { prazo_primeiro_atendimento_min: 30, dias_cliente_parado: 9, validade_selecao_dias: 15 } }]);
});

const chaves = async (p: any) => (await gravacoes(p)).map((c) => c.chave);
const avisos = (p: any): Promise<string[]> => p.evaluate(() => (window as any).avisos);
const valor = (p: any, rotulo: string): Promise<string> => p.evaluate((r: string) => (window as any).valor(r), rotulo);

caso('nada mudado: nenhum PUT, e o aviso não diz "Salvo."', '/ajustes', async (p) => {
  await p.evaluate(() => (window as any).salvar());
  await esperar(p);
  assert.deepEqual(await gravacoes(p), []);
  assert.deepEqual(await avisos(p), ['Nada mudou: não há o que salvar.']);
});

caso('muda só a cor: PUT só da marca, com o resto como está gravado agora', '/ajustes', async (p) => {
  await p.evaluate(() => {
    const w = window as any;
    w.digitar('Cor principal', '#000000');
    w.marca.assinatura = 'De outra aba';
    w.salvar();
  });
  await esperar(p);
  assert.deepEqual(await gravacoes(p), [{ chave: 'PUT /estudio/marca', corpo: { cor_primaria: '#000000', cor_secundaria: '#abcdef', estilo: 'moderno', assinatura: 'De outra aba', tom_voz: 'proximo' } }]);
  assert.equal(await valor(p, 'Assinatura curta (opcional)'), 'De outra aba');
});

caso('muda só o telefone enquanto outra aba mudou o CRECI: vai o telefone novo com o CRECI da outra aba', '/ajustes', async (p) => {
  await p.evaluate(() => {
    const w = window as any;
    w.digitar('WhatsApp', '(61) 98888-0000');
    w.eu.creci = 'DF-12345-F';
    w.salvar();
  });
  await esperar(p);
  assert.deepEqual(await gravacoes(p), [{ chave: 'PUT /conta/meu-perfil', corpo: { creci: 'DF-12345-F', telefone: '(61) 98888-0000', nome_profissional: 'Marina', regioes: 'Lago Sul' } }]);
  assert.equal(await valor(p, 'CRECI (opcional)'), 'DF-12345-F');
});

caso('o perfil grava e a conta falha: o segundo Salvar manda só a conta; uma leitura serve às duas', '/ajustes', async (p) => {
  await p.evaluate(() => {
    const w = window as any;
    w.falhas['PUT /conta/perfil'] = 'Recusado.';
    w.digitar('Regiões que atende', 'Sudoeste');
    w.digitar('Nome da conta', 'Marina Imóveis');
    w.chamadas = [];
    w.salvar();
  });
  await esperar(p);
  assert.deepEqual(await chaves(p), ['PUT /conta/meu-perfil', 'PUT /conta/perfil']);
  // Depois de salvar, o menu e o aviso do CRECI também releem /conta: aqui contam só as chamadas do Salvar.
  const todas: Chamada[] = await p.evaluate(() => (window as any).chamadas);
  assert.deepEqual(todas.slice(0, 3).map((c) => c.chave), ['GET /conta', 'PUT /conta/meu-perfil', 'PUT /conta/perfil']);
  assert.equal(await valor(p, 'Nome da conta'), 'Marina Imóveis');
  assert.deepEqual(await avisos(p), []);
  await p.evaluate(() => {
    const w = window as any;
    delete w.falhas['PUT /conta/perfil'];
    w.chamadas = [];
    w.salvar();
  });
  await esperar(p);
  assert.deepEqual(await gravacoes(p), [{ chave: 'PUT /conta/perfil', corpo: { nome: 'Marina Imóveis', tipo: 'corretor_autonomo', documento: '', creci_juridico: '' } }]);
  assert.deepEqual(await avisos(p), ['Salvo.']);
});

caso('a releitura antes de gravar falha: a parte conta como não salva e nada dela é enviado', '/ajustes', async (p) => {
  await p.evaluate(() => {
    const w = window as any;
    w.digitar('WhatsApp', '(61) 98888-0000');
    w.falhas['GET /conta'] = 'Fora do ar.';
    w.salvar();
  });
  await esperar(p);
  assert.deepEqual(await gravacoes(p), []);
  assert.match((await p.evaluate(() => (window as any).banners() as string[])).join(' '), /Não salvou: Seu perfil \(/);
  assert.equal(await valor(p, 'WhatsApp'), '(61) 98888-0000');
  assert.deepEqual(await avisos(p), []);
});

caso('o digitado durante o envio (no perfil, na Página e na marca) fica e vai no próximo Salvar', '/ajustes', async (p) => {
  await p.evaluate(() => {
    const w = window as any;
    w.digitar('WhatsApp', '(61) 98888-0000');
    w.digitar('Nome na sua Página', 'Marina Imóveis');
    w.digitar('Cor principal', '#000000');
    w.prender('PUT /conta/meu-perfil');
    w.salvar();
  });
  await esperar(p);
  await p.evaluate(() => {
    const w = window as any;
    w.digitar('Regiões que atende', 'Durante o perfil');
    w.digitar('Frase de apresentação (na sua Página)', 'Durante o perfil');
    const solta = w.soltar;
    w.prender('PUT /estudio/marca');
    solta();
  });
  await esperar(p);
  await p.evaluate(() => {
    const w = window as any;
    w.digitar('Assinatura curta (opcional)', 'Durante a marca');
    const solta = w.soltar;
    w.prender('PUT /pagina');
    solta();
  });
  await esperar(p);
  await p.evaluate(() => {
    const w = window as any;
    w.digitar('Nome na sua Página', 'Durante a Página');
    w.soltar();
  });
  await esperar(p);
  assert.deepEqual(await avisos(p), ['Salvo.']);
  assert.deepEqual(
    await Promise.all(['WhatsApp', 'Regiões que atende', 'Frase de apresentação (na sua Página)', 'Assinatura curta (opcional)', 'Nome na sua Página'].map((r) => valor(p, r))),
    ['(61) 98888-0000', 'Durante o perfil', 'Durante o perfil', 'Durante a marca', 'Durante a Página'],
  );
  await p.evaluate(() => {
    const w = window as any;
    w.chamadas = [];
    w.salvar();
  });
  await esperar(p);
  const g = await gravacoes(p);
  assert.deepEqual(g.map((c) => c.chave), ['PUT /conta/meu-perfil', 'PUT /estudio/marca', 'PUT /pagina']);
  assert.deepEqual([g[0].corpo.regioes, g[1].corpo.assinatura, g[2].corpo.nome_exibicao, g[2].corpo.blocos[0].texto], ['Durante o perfil', 'Durante a marca', 'Durante a Página', 'Durante o perfil']);
});

caso('conta ainda sem perfil: o nome digitado a cria', '/ajustes', async (p) => {
  await p.evaluate(() => {
    const w = window as any;
    w.perfil = null;
    w.eu = { creci: null, telefone: null, nome_profissional: null, regioes: null };
    w.abrir('avisos');
  });
  await esperar(p);
  await p.evaluate(() => (window as any).abrir('conta'));
  await esperar(p);
  await p.evaluate(() => {
    const w = window as any;
    w.digitar('Nome da conta', 'Marina');
    w.digitar('WhatsApp', '61988880000');
    w.salvar();
  });
  await esperar(p);
  assert.deepEqual(await gravacoes(p), [
    { chave: 'PUT /conta/meu-perfil', corpo: { creci: '', telefone: '61988880000', nome_profissional: '', regioes: '' } },
    { chave: 'PUT /conta/perfil', corpo: { nome: 'Marina', tipo: 'corretor_autonomo', documento: '', creci_juridico: '' } },
  ]);
});

caso('bloco Apresentação desligado: a dica avisa que a frase não aparece; ligado, não há dica', '/ajustes', async (p) => {
  const dicas = () => p.evaluate(() => (window as any).todos('urbi-prosa').filter((x: any) => /bloco Apresentação está desligado/.test(x.textContent)).length);
  assert.equal(await dicas(), 0);
  // A frase inteira cabe na tela: a caixa cresce com o texto.
  assert.equal(await p.evaluate(() => (window as any).todos('urbi-textarea')[0].hasAttribute('auto-resize')), true);
  await p.evaluate(() => {
    const w = window as any;
    w.pagina.blocos[0].ativo = false;
    w.abrir('avisos');
  });
  await esperar(p);
  await p.evaluate(() => (window as any).abrir('conta'));
  await esperar(p);
  assert.equal(await dicas(), 1);
});

caso('marca que não acompanhou no ar: um aviso só, que some quando a foto, a marca ou o botão sincroniza', '/ajustes', async (p) => {
  const noAr = () => p.evaluate(() => (window as any).banners().filter((b: string) => /ainda mostram a marca anterior/.test(b)).length);
  const foto = (acompanha: boolean) =>
    p.evaluate((ok: boolean) => {
      const w = window as any;
      w.noAr = ok;
      const s = w.todos('urbi-seletor-arquivo').find((x: any) => x.getAttribute('label') === 'Sua foto (opcional)');
      s.dispatchEvent(new CustomEvent('urbi:seletor-arquivo-change', { detail: { arquivos: [new File(['x'], 'f.png', { type: 'image/png' })] }, bubbles: true, composed: true }));
    }, acompanha);
  const cor = (valorNovo: string, acompanha: boolean) =>
    p.evaluate(([v, ok]: [string, boolean]) => {
      const w = window as any;
      w.noAr = ok;
      w.digitar('Cor principal', v);
      w.salvar();
    }, [valorNovo, acompanha]);
  await foto(false);
  await esperar(p);
  assert.equal(await noAr(), 1);
  await cor('#000001', false);
  await esperar(p);
  assert.equal(await noAr(), 1, 'as duas falharam: um aviso');
  await foto(true);
  await esperar(p);
  assert.equal(await noAr(), 0, 'a foto sincronizou tudo');
  await foto(false);
  await esperar(p);
  await cor('#000002', true);
  await esperar(p);
  assert.equal(await noAr(), 0, 'a marca sincronizou tudo');
  await foto(false);
  await esperar(p);
  // A última falha é a da marca: o botão é o de `pc-tela-marca`, onde está o digitado.
  await cor('#000003', false);
  await esperar(p);
  const donos = await p.evaluate(() => (window as any).todos('urbi-botao').filter((b: any) => b.textContent.trim() === 'Atualizar o que está no ar').map((b: any) => b.getRootNode().host.localName));
  assert.deepEqual(donos, ['pc-tela-marca']);
  await p.evaluate(() => {
    const w = window as any;
    w.noAr = true;
    w.digitar('Assinatura curta (opcional)', 'Não salva');
    w.todos('urbi-botao').find((b: any) => b.textContent.trim() === 'Atualizar o que está no ar').click();
  });
  await esperar(p);
  assert.equal(await noAr(), 0, 'o botão sincronizou tudo');
  assert.equal(await valor(p, 'Assinatura curta (opcional)'), 'Não salva');
});

caso('Horário de atendimento recusado: a mensagem na tela, o digitado fica e nada diz "Salvo."', '/ajustes?aba=atendimento', async (p) => {
  await p.evaluate(() => {
    const w = window as any;
    w.falhas['PUT /conta/configuracoes'] = 'Confira as configurações.';
    w.digitar('Cliente parado depois de (dias)', 9);
    w.salvar();
  });
  await esperar(p);
  assert.deepEqual(await chaves(p), ['PUT /conta/configuracoes']);
  assert.match((await p.evaluate(() => (window as any).banners() as string[])).join(' '), /Confira as configurações\./);
  assert.equal(await p.evaluate(() => (window as any).todos('urbi-input-numero')[0].valor), 9);
  assert.deepEqual(await avisos(p), []);
});

caso('Horário de atendimento: o digitado durante o envio fica e vai no próximo Salvar', '/ajustes?aba=atendimento', async (p) => {
  const prazos = () => p.evaluate(() => (window as any).todos('urbi-input-numero').map((x: any) => x.valor));
  await p.evaluate(() => {
    const w = window as any;
    w.digitar('Cliente parado depois de (dias)', 9);
    w.prender('PUT /conta/configuracoes');
    w.salvar();
  });
  await esperar(p);
  await p.evaluate(() => {
    const w = window as any;
    w.digitar('Validade da seleção enviada (dias)', 20);
    w.soltar();
  });
  await esperar(p);
  assert.deepEqual(await avisos(p), ['Salvo.']);
  assert.deepEqual(await prazos(), [9, 20]);
  await p.evaluate(() => {
    const w = window as any;
    w.chamadas = [];
    w.salvar();
  });
  await esperar(p);
  assert.deepEqual(await gravacoes(p), [{ chave: 'PUT /conta/configuracoes', corpo: { prazo_primeiro_atendimento_min: 30, dias_cliente_parado: 9, validade_selecao_dias: 20 } }]);
  assert.deepEqual(await prazos(), [9, 20]);
});

caso('a releitura depois de salvar falha: "Salvo." aparece, o digitado fica e não há erro', '/ajustes', async (p) => {
  await p.evaluate(() => {
    const w = window as any;
    w.digitar('WhatsApp', '(61) 98888-0000');
    w.prender('PUT /conta/meu-perfil');
    w.salvar();
  });
  await esperar(p);
  // A leitura de antes do envio já passou: só a do fim falha.
  await p.evaluate(() => {
    const w = window as any;
    w.digitar('Regiões que atende', 'Durante o envio');
    w.falhas['GET /conta'] = 'Fora do ar.';
    w.chamadas = [];
    w.soltar();
  });
  await esperar(p);
  assert.ok((await p.evaluate(() => (window as any).chamadas as Chamada[])).some((c: Chamada) => c.chave === 'GET /conta'));
  assert.deepEqual(await avisos(p), ['Salvo.']);
  assert.deepEqual(await p.evaluate(() => (window as any).todos('urbi-banner[variante="erro"]').length), 0);
  assert.equal(await valor(p, 'WhatsApp'), '(61) 98888-0000');
  assert.equal(await valor(p, 'Regiões que atende'), 'Durante o envio');
});

caso('admin do app em conta real: Salvar grava a conta e nunca o perfil de corretor', '/ajustes', async (p) => {
  await p.evaluate(() => {
    const w = window as any;
    w.admin = true;
    w.abrir('avisos');
  });
  await esperar(p);
  await p.evaluate(() => (window as any).abrir('conta'));
  await esperar(p);
  await p.evaluate(() => {
    const w = window as any;
    // O campo está desabilitado; mesmo que mude, não é enviado.
    w.digitar('WhatsApp', '(61) 98888-0000');
    w.digitar('Nome da conta', 'Marina Imóveis');
    w.salvar();
  });
  await esperar(p);
  assert.deepEqual(await chaves(p), ['PUT /conta/perfil']);
});

for (const [onde, largura, confere] of [
  ['no celular, quatro linhas ou mais', 390, (n: number) => n >= 4],
  ['no computador, duas', 1440, (n: number) => n === 2],
] as const) {
  caso(`frase gravada de 130 caracteres: ${onde}, e digitar não muda a altura inicial`, '/ajustes?aba=conta', async (p) => {
    const ROTULO = 'Frase de apresentação (na sua Página)';
    const linhas = () => p.evaluate(() => Number((window as any).todos('urbi-textarea')[0].getAttribute('rows')));
    await p.evaluate(() => {
      const w = window as any;
      w.pagina.blocos[0].texto = 'x'.repeat(130);
      // Reabre a seção para ela ler a frase nova.
      w.todos('pc-tela-conta')[0].remove();
      const nova = document.createElement('pc-tela-conta');
      document.getElementById('raiz')!.append(nova);
    });
    await esperar(p);
    const antes = await linhas();
    assert.ok(confere(antes), `${antes} linhas`);
    await p.evaluate((r: string) => (window as any).digitar(r, 'y'.repeat(900)), ROTULO);
    await esperar(p);
    assert.equal(await linhas(), antes);
  }, largura);
}

caso('cada seção: até quatro cartões na direita, sem style=, e o cabeçalho com a frase de estado', '/ajustes', async (p) => {
  for (const aba of ['conta', 'atendimento', 'privacidade', 'negociador', 'equipe', 'whatsapp', 'instagram', 'avisos']) {
    await p.evaluate((a: string) => {
      const w = window as any;
      w.todos('urbi-nav')[0].dispatchEvent(new CustomEvent('urbi:nav-selecionar', { detail: { id: a }, bubbles: true, composed: true }));
    }, aba);
    await esperar(p);
    const r = await p.evaluate(() => {
      const w = window as any;
      const direita = document.querySelector('urbi-hospedeiro[slot="direita"]')!;
      // O aviso do CRECI é um aviso, não um cartão da seção.
      return { cartoes: w.todos('urbi-card', direita).filter((c: any) => c.getRootNode().host?.localName !== 'pc-ajustes-aviso-creci').length, estilos: w.todos('[style]', document.getElementById('raiz')).length + w.todos('style', document.getElementById('raiz')).length };
    });
    assert.ok(r.cartoes >= 1 && r.cartoes <= 4, `${aba}: ${r.cartoes} cartões`);
    assert.equal(r.estilos, 0, aba);
  }
  assert.deepEqual(await p.evaluate(() => (window as any).cabecalho()), { titulo: 'Ajustes', subtitulo: 'Tudo certo.' });
});

caso('no celular, o menu é uma página e a seção outra, com Voltar', '/ajustes', async (p) => {
  const estado = () =>
    p.evaluate(() => {
      const w = window as any;
      return { menu: w.todos('urbi-nav').length, secao: w.todos('pc-tela-conta, pc-ajustes-privacidade').length, url: location.pathname + location.search, cabecalho: w.cabecalho() };
    });
  let r = await estado();
  assert.deepEqual([r.menu, r.secao, r.cabecalho.titulo, r.cabecalho.voltar], [1, 0, 'Ajustes', undefined]);
  await p.evaluate(() => (window as any).todos('urbi-nav')[0].dispatchEvent(new CustomEvent('urbi:nav-selecionar', { detail: { id: 'privacidade' }, bubbles: true, composed: true })));
  await esperar(p);
  r = await estado();
  assert.deepEqual([r.menu, r.secao, r.url], [0, 1, '/portal_corretor/ajustes?aba=privacidade']);
  assert.equal(r.cabecalho.titulo, 'Privacidade');
  assert.deepEqual(r.cabecalho.voltar, { texto: 'Ajustes', sub: '/ajustes' });
  await p.goBack();
  await esperar(p);
  r = await estado();
  assert.deepEqual([r.menu, r.secao, r.url], [1, 0, '/portal_corretor/ajustes']);
}, 390);
