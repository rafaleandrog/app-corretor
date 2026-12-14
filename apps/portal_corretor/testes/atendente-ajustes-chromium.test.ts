import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { build } from 'esbuild';

// Ajustes do Atendente do site (#330) no DOM de verdade (Chromium): a saudação e as perguntas que gravam
// pelo PUT, o "Testar" que manda as perguntas ainda não salvas, e uma conversa com as falas e o atalho
// para a ficha de quem virou cliente. Os primitivos `urbi-*` são elementos sem registro. Sem Playwright, pula.

function playwright(): any {
  try {
    return createRequire(import.meta.url)('playwright');
  } catch {
    return null;
  }
}

const ORIGEM = 'https://app.exemplo';

const ENTRADA = `
import { render, html } from 'lit';
import './frontend/telas/atendente-ajustes';
window.chamadas = [];
window.navegou = [];
window.urbiVerso = {
  subRota: () => '/ajustes',
  href: (s) => '/portal_corretor' + s,
  navegarSub: (s) => window.navegou.push(s),
  usuario: () => ({ id: 1, nome: 'Marina' }),
  contexto: () => ({ conta: { resolucao: 'escopado', contas: [{ id: 100, nome: 'A' }], contaEscrita: 100 } }),
  notificar: (m) => window.chamadas.push('NOTIFICAR ' + m),
  alertar: async (o) => window.chamadas.push('ALERTAR ' + o.mensagem),
  api: async (rota, op) => {
    window.chamadas.push(op?.method ? op.method + ' ' + rota + ' ' + (op.body ?? '') : rota);
    if (rota === '/agentes/atendente_site/ajustes' && op?.method === 'PUT') {
      const c = JSON.parse(op.body);
      return { saudacao: c.saudacao || null, saudacao_padrao: 'Oi! Posso tirar dúvidas.', perguntas: c.perguntas };
    }
    if (rota === '/agentes/atendente_site/ajustes') return { saudacao: null, saudacao_padrao: 'Oi! Posso tirar dúvidas.', perguntas: [{ pergunta: 'Aceita financiamento?', resposta: 'Sim, pelos bancos.' }] };
    if (rota === '/agentes/atendente_site/testar') return { disponivel: true, resposta: 'Aceita, sim.', sem_resposta: false, imoveis: [{ codigo: 'IM-1', titulo: 'Casa' }] };
    if (rota === '/agentes/atendente_site/conversas/c-um') return { conversa: 'c-um', falas: [
      { pergunta: 'Tem casa?', resposta: 'Tenho a IM-1.', ocorrido_em: '2026-12-07T12:00:00Z', sem_resposta: false },
      { pergunta: 'Aceita permuta?', resposta: null, ocorrido_em: '2026-12-07T12:01:00Z', sem_resposta: true },
    ] };
    return {};
  },
};
const raiz = document.getElementById('raiz');
render(html\`<pc-atendente-ajustes></pc-atendente-ajustes><pc-atendente-conversa .conversa=\${'c-um'} .contato=\${{ id: 7, nome: 'Carla Mendes' }}></pc-atendente-conversa>\`, raiz);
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
window.botao = (texto) => window.todos(document, 'urbi-botao').find((b) => b.textContent.trim() === texto);
window.digitar = (el, valor) => el.dispatchEvent(new CustomEvent('urbi:input-change', { detail: { valor }, bubbles: true, composed: true }));
`;

test('#330 no Chromium: saudação e perguntas pelo PUT, Testar com as perguntas não salvas e a conversa com o atalho para a ficha', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const pacote = await build({ stdin: { contents: ENTRADA, resolveDir: process.cwd(), loader: 'ts' }, bundle: true, write: false, format: 'iife', target: 'es2022', tsconfig: 'tsconfig.json', logLevel: 'silent' });
  const html = `<!doctype html><html><head><meta charset="utf-8"></head><body><div id="raiz"></div><script>${pacote.outputFiles[0].text}</script></body></html>`;
  const navegador = await pw.chromium.launch();
  try {
    const p = await navegador.newPage({ viewport: { width: 1440, height: 900 } });
    const erros: string[] = [];
    p.on('pageerror', (e: Error) => erros.push(e.message));
    await p.route(`${ORIGEM}/**`, (r: any) => r.fulfill({ contentType: 'text/html', body: html }));
    await p.goto(`${ORIGEM}/portal_corretor/ajustes?aba=agentes&agente=atendente_site`);
    await p.waitForTimeout(150);
    const esperar = () => p.waitForTimeout(100);

    // Carregou: a pergunta gravada e a saudação padrão como dica; "Salvar" desligado sem mudança.
    let r = await p.evaluate(() => {
      const w = window as any;
      const campos = w.todos(document.querySelector('pc-atendente-ajustes'), 'urbi-input, urbi-textarea');
      return { campos: campos.map((c: Element) => [c.getAttribute('label'), c.getAttribute('valor') ?? (c as any).valor ?? '']), salvar: w.botao('Salvar').hasAttribute('desabilitado'), placeholder: campos[0].getAttribute('placeholder') };
    });
    assert.deepEqual(r.campos.slice(0, 3), [['Saudação', ''], ['Pergunta 1', 'Aceita financiamento?'], ['Resposta', 'Sim, pelos bancos.']]);
    assert.equal(r.placeholder, 'Oi! Posso tirar dúvidas.');
    assert.equal(r.salvar, true, 'sem mudança, nada a salvar');

    // Adicionar pergunta, preencher e testar antes de salvar: o Testar leva as perguntas da tela.
    await p.evaluate(() => (window as any).botao('Adicionar pergunta').click());
    await esperar();
    await p.evaluate(() => {
      const w = window as any;
      const campos = w.todos(document.querySelector('pc-atendente-ajustes'), 'urbi-input, urbi-textarea');
      w.digitar(campos.find((c: Element) => c.getAttribute('label') === 'Pergunta 2'), 'Tem visita no sábado?');
      w.digitar(campos.filter((c: Element) => c.getAttribute('label') === 'Resposta')[1], 'Tem, das 9h às 13h.');
      w.digitar(campos.find((c: Element) => c.getAttribute('label') === 'Saudação'), 'Olá! Sou o assistente da Marina.');
      w.digitar(campos.find((c: Element) => c.getAttribute('label') === 'Pergunta de teste'), 'Aceita financiamento?');
    });
    await esperar();
    await p.evaluate(() => (window as any).botao('Testar').click());
    await esperar();
    const teste = await p.evaluate(() => {
      const w = window as any;
      const c = w.chamadas.find((x: string) => x.startsWith('POST /agentes/atendente_site/testar'));
      return { corpo: JSON.parse(c.slice(c.indexOf('{'))), texto: document.querySelector('pc-atendente-ajustes')!.shadowRoot!.textContent!.replace(/\s+/g, ' ') };
    });
    assert.deepEqual(teste.corpo, { mensagem: 'Aceita financiamento?', perguntas: [{ pergunta: 'Aceita financiamento?', resposta: 'Sim, pelos bancos.' }, { pergunta: 'Tem visita no sábado?', resposta: 'Tem, das 9h às 13h.' }] });
    assert.match(teste.texto, /Resposta do Atendente Aceita, sim\./);
    assert.match(teste.texto, /IM-1 · Casa/);

    // Salvar grava a saudação e as duas perguntas; depois, "Salvar" volta a desligar.
    await p.evaluate(() => (window as any).botao('Salvar').click());
    await esperar();
    const salvo = await p.evaluate(() => {
      const w = window as any;
      const c = w.chamadas.find((x: string) => x.startsWith('PUT /agentes/atendente_site/ajustes'));
      return { corpo: JSON.parse(c.slice(c.indexOf('{'))), aviso: w.chamadas.some((x: string) => x.startsWith('NOTIFICAR Atendente atualizado')), salvar: w.botao('Salvar').hasAttribute('desabilitado') };
    });
    assert.equal(salvo.corpo.saudacao, 'Olá! Sou o assistente da Marina.');
    assert.equal(salvo.corpo.perguntas.length, 2);
    assert.equal(salvo.aviso, true);
    assert.equal(salvo.salvar, true);

    // A conversa: as falas na ordem, a sem resposta marcada e o atalho para a ficha do cliente.
    const conversa = await p.evaluate(() => {
      const w = window as any;
      const el = document.querySelector('pc-atendente-conversa')!;
      const lista = w.todos(el, 'urbi-lista')[0];
      return { titulo: w.todos(el, 'urbi-card')[0].getAttribute('titulo'), falas: lista.itens.map((f: any) => [f.pergunta, f.sem_resposta]) };
    });
    assert.deepEqual(conversa, { titulo: 'Conversa com Carla Mendes', falas: [['Tem casa?', false], ['Aceita permuta?', true]] });
    await p.evaluate(() => (window as any).botao('Abrir a ficha de Carla Mendes').click());
    await esperar();
    assert.equal(await p.evaluate(() => location.pathname + location.search), '/portal_corretor/clientes?item=7');
    assert.deepEqual(erros, []);
  } finally {
    await navegador.close();
  }
});
