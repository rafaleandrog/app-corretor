import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { build } from 'esbuild';

// #294 no DOM de verdade (Chromium): com o Atendente ligado a página pública mostra a pílula "Perguntar"
// no canto esquerdo; desligado (ou na prévia), não. Enviar mostra a resposta e o mini cartão do imóvel;
// 429 mostra a frase certa; "Quero falar com" abre o mini formulário, que manda a `conversa` ao
// formulário da página. O aviso de privacidade ganha a frase do assistente. Envio simulado, sem rede.

function playwright(): any {
  try {
    return createRequire(import.meta.url)('playwright');
  } catch {
    return null;
  }
}

const ORIGEM = 'https://app.exemplo';
const URL_ATENDENTE = 'https://app.exemplo/api/wh/portal_corretor/wh_atendente';
const URL_FORMULARIO = 'https://app.exemplo/api/wh/portal_corretor/wh_form';

const ENTRADA = `
import './frontend/publico/pagina-publica';
window.envios = [];
window.respostas = [];
window.fetch = async (url, op) => {
  const corpo = op && op.body ? JSON.parse(op.body) : null;
  window.envios.push({ url: String(url), corpo });
  const r = window.respostas.shift() || { status: 200, corpo: { ok: true } };
  return new Response(JSON.stringify(r.corpo), { status: r.status, headers: { 'Content-Type': 'application/json' } });
};
const pagina = (o = {}) => ({
  endereco: 'corretor', nome: 'Corretor Exemplo', creci: null, telefone: '+5561999990000', cor: '#0B5394', foto_url: null,
  url_formulario: '${URL_FORMULARIO}', tema_visual: 'classico',
  atendente: o.desligado ? null : { ligado: true, saudacao: 'Olá! Sou o assistente do Corretor.', url: o.previa ? null : '${URL_ATENDENTE}', perguntas: [], limite_dia: 50 },
  blocos: [{ tipo: 'contato', ativo: true, whatsapp: true, whatsapp_fixo: true, instagram: null }],
});
let dados = null;
window.urbiVerso = { api: async () => dados };
window.montar = async (o = {}) => {
  document.body.innerHTML = '';
  const el = document.createElement('pc-pagina-publica');
  dados = { pagina: pagina(o), imoveis: [] };
  if (o.previa) el.previa = dados;
  document.body.appendChild(el);
  for (let i = 0; i < 50 && !el.shadowRoot?.querySelector('footer'); i++) await new Promise((r) => setTimeout(r, 10));
  await el.updateComplete;
};
window.atendente = () => document.querySelector('pc-pagina-publica').shadowRoot.querySelector('pc-atendente-site');
window.raiz = () => window.atendente()?.shadowRoot;
window.esperar = async (fn) => { for (let i = 0; i < 100; i++) { if (fn()) return true; await new Promise((r) => setTimeout(r, 10)); } return false; };
`;

test('#294 no Chromium: pílula só com o Atendente ligado, resposta com mini cartão, 429 e o contato pela conversa', async (t) => {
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
  const html = `<!doctype html><html><head><meta charset="utf-8"></head><body style="margin:0"></body><script>${pacote.outputFiles[0].text}</script></html>`;
  const navegador = await pw.chromium.launch();
  try {
    const p = await navegador.newPage({ viewport: { width: 390, height: 844 } });
    const erros: string[] = [];
    p.on('pageerror', (e: Error) => erros.push(e.message));
    await p.route(`${ORIGEM}/**`, (r: any) => r.fulfill({ contentType: 'text/html', body: html }));
    await p.goto(`${ORIGEM}/portal_corretor/p?c=corretor`);

    // Desligado e prévia: nada de pílula.
    await p.evaluate(() => (window as any).montar({ desligado: true }));
    assert.equal(await p.evaluate(() => !!(window as any).raiz()?.querySelector('.pilula')), false, 'desligado: sem pílula');
    await p.evaluate(() => (window as any).montar({ previa: true }));
    assert.equal(await p.evaluate(() => !!(window as any).atendente()), false, 'prévia: sem pílula');

    // Ligado: a pílula no canto inferior esquerdo, 48 px de altura, a 16 px das bordas.
    await p.evaluate(() => (window as any).montar());
    const pilula = await p.evaluate(() => {
      const b = (window as any).raiz().querySelector('.pilula') as HTMLElement;
      const r = b.getBoundingClientRect();
      return { texto: b.textContent!.trim(), x: r.x, baixo: innerHeight - r.bottom, h: r.height };
    });
    assert.deepEqual(pilula, { texto: 'Perguntar', x: 16, baixo: 16, h: 48 });
    // O aviso de privacidade ganha a frase do assistente.
    const aviso = await p.evaluate(async () => {
      const raiz = document.querySelector('pc-pagina-publica')!.shadowRoot!;
      (raiz.querySelector('footer button') as HTMLButtonElement).click();
      await (document.querySelector('pc-pagina-publica') as any).updateComplete;
      return raiz.querySelector('#aviso-privacidade')!.textContent;
    });
    assert.match(aviso, /Se você usar o assistente, suas perguntas ficam guardadas para Corretor Exemplo poder te responder\./);

    // Abre o painel: cabeçalho, aviso, saudação e "Quero falar com".
    await p.evaluate(async () => {
      (window as any).raiz().querySelector('.pilula').click();
      await (window as any).atendente().updateComplete;
    });
    const painel = await p.evaluate(() => {
      const r = (window as any).raiz();
      const caixa = r.querySelector('.painel').getBoundingClientRect();
      return { titulo: r.querySelector('.cabeca .titulo').textContent.trim(), linha: r.querySelector('.cabeca .linha').textContent.trim(), saudacao: r.querySelector('.bolha.atendente').textContent.trim(), falar: r.querySelector('.botao.contorno').textContent.trim(), w: caixa.width, h: caixa.height };
    });
    assert.deepEqual(painel, {
      titulo: 'Assistente de Corretor Exemplo',
      linha: 'Respostas automáticas sobre os imóveis desta página. Não escreva dados pessoais aqui.',
      saudacao: 'Olá! Sou o assistente do Corretor.',
      falar: 'Quero falar com Corretor Exemplo',
      w: 390,
      h: 844,
    });

    // Pergunta: vai a conversa e a mensagem; a resposta e o mini cartão aparecem.
    await p.evaluate(async () => {
      (window as any).respostas.push({ status: 200, corpo: { ok: true, resposta: 'Tem, sim: a casa no Jardim Botânico.', imoveis: [{ codigo: 'IM-0001', titulo: 'Casa 4 quartos', preco_c: 145000000, bairro: 'Jardim Botânico', capa: null }], sugerir_contato: false, restantes_conversa: 7 } });
      const r = (window as any).raiz();
      const campo = r.querySelector('.rodape input') as HTMLInputElement;
      campo.value = 'Tem casa de 4 quartos?';
      campo.dispatchEvent(new Event('input'));
      await (window as any).atendente().updateComplete;
      (r.querySelector('.rodape form button') as HTMLButtonElement).click();
      await (window as any).esperar(() => r.querySelectorAll('.bolha.atendente').length >= 2 && !r.querySelector('.escrevendo'));
    });
    const envio = await p.evaluate(() => (window as any).envios[0]);
    assert.equal(envio.url, URL_ATENDENTE);
    assert.match(envio.corpo.conversa, /^c-[a-z0-9]{16}$/);
    assert.equal(envio.corpo.mensagem, 'Tem casa de 4 quartos?');
    assert.equal(envio.corpo.historico, undefined, 'primeira pergunta sem histórico');
    const falas = await p.evaluate(() => [...(window as any).raiz().querySelectorAll('.bolha, .mini')].map((b: any) => b.innerText.replace(/\s+/g, ' ').trim()));
    assert.deepEqual(falas, ['Olá! Sou o assistente do Corretor.', 'Tem casa de 4 quartos?', 'Tem, sim: a casa no Jardim Botânico.', 'Casa 4 quartos Jardim Botânico R$ 1.450.000']);
    assert.equal(await p.evaluate(() => (window as any).raiz().querySelector('.mini').getAttribute('href')), '/portal_corretor/p?c=corretor&i=IM-0001');

    // 429: a frase certa. A segunda pergunta leva o histórico.
    await p.evaluate(async () => {
      (window as any).respostas.push({ status: 429, corpo: { erro: true, codigo: 'MUITAS_PERGUNTAS', mensagem: 'x' } });
      const r = (window as any).raiz();
      const campo = r.querySelector('.rodape input') as HTMLInputElement;
      campo.value = 'E o IPTU?';
      campo.dispatchEvent(new Event('input'));
      await (window as any).atendente().updateComplete;
      (r.querySelector('.rodape form button') as HTMLButtonElement).click();
      await (window as any).esperar(() => r.querySelectorAll('.bolha.atendente').length >= 3 && !r.querySelector('.escrevendo'));
    });
    const segunda = await p.evaluate(() => (window as any).envios[1].corpo);
    assert.deepEqual(segunda.historico, [{ de: 'visitante', texto: 'Tem casa de 4 quartos?' }, { de: 'atendente', texto: 'Tem, sim: a casa no Jardim Botânico.' }]);
    assert.equal(segunda.conversa, envio.corpo.conversa, 'a mesma conversa');
    assert.equal(await p.evaluate(() => [...(window as any).raiz().querySelectorAll('.bolha.atendente')].at(-1).textContent.trim()), 'Muitas perguntas seguidas. Espere um minuto.');

    // "Quero falar com": o mini formulário manda a conversa e a última pergunta ao formulário da página.
    await p.evaluate(async () => {
      const r = (window as any).raiz();
      (r.querySelector('.botao.contorno') as HTMLButtonElement).click();
      await (window as any).atendente().updateComplete;
      const f = r.querySelector('form.contato') as HTMLFormElement;
      (f.querySelector('[name=nome]') as HTMLInputElement).value = 'Carla Mendes';
      (f.querySelector('[name=telefone]') as HTMLInputElement).value = '61988887777';
      (f.querySelector('[name=consentimento]') as HTMLInputElement).checked = true;
      (f.querySelector('button[type=submit]') as HTMLButtonElement).click();
      await (window as any).esperar(() => !r.querySelector('form.contato'));
    });
    const lead = await p.evaluate(() => (window as any).envios[2]);
    assert.equal(lead.url, URL_FORMULARIO);
    assert.deepEqual(lead.corpo, { consentimento: true, conversa: envio.corpo.conversa, mensagem: 'Pelo Atendente do site: E o IPTU?', nome: 'Carla Mendes', telefone: '61988887777' });
    assert.match(await p.evaluate(() => (window as any).raiz().querySelector('.falas').textContent), /Pronto! Corretor Exemplo vai falar com você em breve\./);

    // No computador, o painel fica no canto: 380 × 560.
    await p.setViewportSize({ width: 1280, height: 900 });
    const canto = await p.evaluate(() => {
      const r = (window as any).raiz().querySelector('.painel').getBoundingClientRect();
      return { x: r.x, w: r.width, h: r.height, baixo: innerHeight - r.bottom };
    });
    assert.deepEqual(canto, { x: 16, w: 380, h: 560, baixo: 16 });
    assert.equal(erros.length, 0, erros.join('\n'));
  } finally {
    await navegador.close();
  }
});
