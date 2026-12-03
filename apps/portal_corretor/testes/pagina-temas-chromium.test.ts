import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { build } from 'esbuild';

// #290 no DOM de verdade (Chromium): o tema vira atributo do hospedeiro da página pública, o cartão do
// corretor mostra o CRECI só quando existe (D-93) e o rodapé tem o ano, o nome e o aviso de privacidade,
// que abre e fecha. A página é montada no modo prévia (os mesmos dados da rota), sem rede. Sem Playwright, pula.

function playwright(): any {
  try {
    return createRequire(import.meta.url)('playwright');
  } catch {
    return null;
  }
}

const ORIGEM = 'https://app.exemplo';

const ENTRADA = `
import './frontend/publico/pagina-publica';
window.urbiVerso = { api: async () => ({}) };
window.montar = (tema, creci) => {
  document.body.innerHTML = '';
  const el = document.createElement('pc-pagina-publica');
  el.previa = {
    pagina: {
      endereco: 'rafael', nome: 'Rafael Gualberto', creci, telefone: '+5561999990000', cor: '#0B5394', foto_url: null, url_formulario: null,
      tema_visual: tema,
      blocos: [
        { tipo: 'apresentacao', ativo: true, titulo: 'Encontre o imóvel certo comigo', texto: 'Atendo no Sudoeste.' },
        { tipo: 'imoveis', ativo: true, titulo: 'Imóveis à venda' },
        { tipo: 'formulario', ativo: true, titulo: 'Fale comigo' },
        { tipo: 'contato', ativo: true, whatsapp: true, whatsapp_fixo: true, instagram: 'rafael.imoveis' },
      ],
    },
    imoveis: [{ codigo: 'IM-0001', titulo: 'Casa 4 quartos', tipo: 'casa', situacao: 'ativo', preco_c: 145000000, bairro: 'Jardim Botânico', cidade: 'Brasília', quartos: 4, area_util_m2: 320, vagas: 2, capa: null }],
  };
  document.body.appendChild(el);
  return el;
};
`;

test('#290 no Chromium: tema no hospedeiro, cartão do corretor com CRECI só se houver e rodapé com o aviso', async (t) => {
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
  const html = `<!doctype html><html><head><meta charset="utf-8"></head><body></body><script>${pacote.outputFiles[0].text}</script></html>`;
  const navegador = await pw.chromium.launch();
  try {
    const pagina = await navegador.newPage({ viewport: { width: 390, height: 844 } });
    const erros: string[] = [];
    pagina.on('pageerror', (e: Error) => erros.push(e.message));
    await pagina.route(`${ORIGEM}/**`, (r: any) => r.fulfill({ contentType: 'text/html', body: html }));
    await pagina.goto(`${ORIGEM}/portal_corretor/p?c=rafael`);

    const ler = (tema: string | null, creci: string | null) =>
      pagina.evaluate(async ([tema, creci]: [string | null, string | null]) => {
        const el = (window as any).montar(tema, creci);
        await el.updateComplete;
        const raiz = el.shadowRoot as ShadowRoot;
        const cartao = raiz.querySelector('section[aria-label="Cartão do corretor"]') as HTMLElement | null;
        const rodape = raiz.querySelector('footer') as HTMLElement | null;
        const capa = raiz.querySelector('header.topo') as HTMLElement;
        return {
          atributo: el.getAttribute('tema'),
          capaFundo: getComputedStyle(capa).backgroundColor,
          cartao: cartao?.textContent?.replace(/\s+/g, ' ').trim() ?? null,
          botoes: [...(cartao?.querySelectorAll('.acoes .botao') ?? [])].map((b) => b.textContent!.trim()),
          rodape: rodape?.textContent?.replace(/\s+/g, ' ').trim() ?? null,
          selo: !!raiz.querySelector('.cartao .selo-preco'),
        };
      }, [tema, creci]);

    const ano = String(new Date().getFullYear());
    const fundos = new Map<string, string>();
    for (const tema of ['classico', 'moderno', 'minimalista', 'vitrine']) {
      const r = await ler(tema, '12345');
      assert.equal(r.atributo, tema, `hospedeiro com tema="${tema}"`);
      fundos.set(tema, r.capaFundo);
      assert.match(r.cartao!, /Rafael Gualberto/);
      assert.match(r.cartao!, /Corretor\(a\) de imóveis · CRECI 12345/, `${tema}: CRECI no cartão`);
      assert.deepEqual(r.botoes, ['WhatsApp', 'Instagram', 'Enviar mensagem']);
      assert.match(r.rodape!, new RegExp(`© ${ano} Rafael Gualberto · CRECI 12345`));
      assert.equal(r.selo, tema === 'moderno', 'selo de preço sobre a foto só no Moderno');
    }
    assert.notEqual(fundos.get('minimalista'), fundos.get('classico'), 'Minimalista tem capa branca, não a da cor');

    // Tema ausente ou desconhecido: Clássico.
    assert.equal((await ler(null, null)).atributo, 'classico');
    assert.equal((await ler('neon', null)).atributo, 'classico');

    // Sem CRECI (D-93): nem o cartão nem o rodapé citam CRECI, nem dizem que falta.
    for (const tema of ['classico', 'moderno', 'minimalista', 'vitrine']) {
      const r = await ler(tema, null);
      assert.match(r.cartao!, /Corretor\(a\) de imóveis/);
      assert.doesNotMatch(r.cartao!, /CRECI/, `${tema}: cartão sem CRECI`);
      assert.doesNotMatch(r.rodape!, /CRECI/, `${tema}: rodapé sem CRECI`);
      assert.match(r.rodape!, new RegExp(`© ${ano} Rafael Gualberto`));
    }

    // O aviso de privacidade abre e fecha, com o nome do corretor.
    const aviso = await pagina.evaluate(async () => {
      const el = (window as any).montar('classico', null);
      await el.updateComplete;
      const raiz = el.shadowRoot as ShadowRoot;
      const botao = raiz.querySelector('footer button') as HTMLButtonElement;
      const antes = { expandido: botao.getAttribute('aria-expanded'), texto: !!raiz.querySelector('#aviso-privacidade') };
      botao.click();
      await el.updateComplete;
      const aberto = { expandido: botao.getAttribute('aria-expanded'), controla: botao.getAttribute('aria-controls'), texto: raiz.querySelector('#aviso-privacidade')?.textContent?.replace(/\s+/g, ' ').trim() };
      botao.click();
      await el.updateComplete;
      return { antes, aberto, depois: botao.getAttribute('aria-expanded'), rotulo: botao.textContent!.trim() };
    });
    assert.equal(aviso.rotulo, 'Aviso de privacidade');
    assert.deepEqual(aviso.antes, { expandido: 'false', texto: false });
    assert.equal(aviso.aberto.expandido, 'true');
    assert.equal(aviso.aberto.controla, 'aviso-privacidade');
    assert.match(aviso.aberto.texto!, /^Aviso de privacidade\. Os dados que você envia/);
    assert.match(aviso.aberto.texto!, /vão só para Rafael Gualberto, corretor\(a\) de imóveis/);
    assert.match(aviso.aberto.texto!, /fale com Rafael Gualberto pelo WhatsApp/);
    assert.equal(aviso.depois, 'false');

    // Bloco desligado: sem cartão (e o WhatsApp sai da capa).
    const semBloco = await pagina.evaluate(async () => {
      const el = (window as any).montar('classico', null);
      el.previa = { ...el.previa, pagina: { ...el.previa.pagina, blocos: el.previa.pagina.blocos.filter((b: any) => b.tipo !== 'contato') } };
      await el.updateComplete;
      const raiz = el.shadowRoot as ShadowRoot;
      return { cartao: !!raiz.querySelector('section[aria-label="Cartão do corretor"]'), zap: raiz.querySelector('header')!.textContent!.includes('WhatsApp'), rodape: !!raiz.querySelector('footer') };
    });
    assert.deepEqual(semBloco, { cartao: false, zap: false, rodape: true });
    assert.deepEqual(erros, []);
  } finally {
    await navegador.close();
  }
});
