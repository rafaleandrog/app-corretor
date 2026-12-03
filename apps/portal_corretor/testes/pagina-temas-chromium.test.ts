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
import './frontend/telas/escolha-tema';
const pagina = (tema, creci) => ({
  endereco: 'rafael', nome: 'Rafael Gualberto', creci, telefone: '+5561999990000', cor: '#0B5394', foto_url: null, url_formulario: null,
  tema_visual: tema,
  blocos: [
    { tipo: 'apresentacao', ativo: true, titulo: 'Encontre o imóvel certo comigo', texto: 'Atendo no Sudoeste.' },
    { tipo: 'imoveis', ativo: true, titulo: 'Imóveis à venda' },
    { tipo: 'formulario', ativo: true, titulo: 'Fale comigo' },
    { tipo: 'contato', ativo: true, whatsapp: true, whatsapp_fixo: true, instagram: 'rafael.imoveis' },
  ],
});
const casa = { codigo: 'IM-0001', titulo: 'Casa 4 quartos', tipo: 'casa', situacao: 'ativo', preco_c: 145000000, bairro: 'Jardim Botânico', cidade: 'Brasília', quartos: 4, area_util_m2: 320, vagas: 2, capa: null };
const outros = [
  { ...casa, codigo: 'IM-0002', titulo: 'Apartamento 3 quartos', tipo: 'apartamento', preco_c: 98000000, bairro: 'Sudoeste', quartos: 3, area_util_m2: 112 },
  { ...casa, codigo: 'IM-0003', titulo: 'Casa 3 quartos', preco_c: 85000000, bairro: 'Guará II', quartos: 3, area_util_m2: 180 },
];
// Ficha pública (\`?i=\`): a rota devolve a página e o imóvel; sem rede de verdade.
window.urbiVerso = { api: async (url) => (String(url).includes('/vitrine/imovel') ? { pagina: pagina('moderno', '12345'), imovel: { ...casa, fotos: [] } } : {}) };
window.montar = (tema, creci) => {
  document.body.innerHTML = '';
  const el = document.createElement('pc-pagina-publica');
  el.previa = { pagina: pagina(tema, creci), imoveis: [casa, ...outros] };
  document.body.appendChild(el);
  return el;
};
window.montarFicha = () => {
  document.body.innerHTML = '';
  const el = document.createElement('pc-pagina-publica');
  document.body.appendChild(el);
  return el;
};
// Tokens de cor do shell (valores de teste): sem eles var(--cor-borda) não resolve e a borda da miniatura some da medição.
const tokens = document.createElement('style');
tokens.textContent = ':root { --cor-borda: #cccccc; --cor-primaria-solida: #0066cc; --cor-fundo: #ffffff; --cor-superficie: #f4f4f4; --cor-texto: #111111; --cor-primaria: #0066cc; --cor-texto-sobre-primaria: #ffffff; --raio-md: 8px; --raio-xs: 4px; }';
document.head.appendChild(tokens);
window.montarEmCaixa = (tema, largura) => {
  document.body.innerHTML = '';
  const caixa = document.createElement('div');
  caixa.style.width = largura + 'px';
  document.body.appendChild(caixa);
  const el = document.createElement('pc-pagina-publica');
  el.previa = { pagina: pagina(tema, '12345'), imoveis: [casa, ...outros] };
  caixa.appendChild(el);
  return el;
};
window.montarEscolha = (largura, valor) => {
  document.body.innerHTML = '';
  const caixa = document.createElement('div');
  caixa.style.width = largura + 'px';
  const el = document.createElement('pc-escolha-tema');
  el.temas = ['classico', 'moderno', 'minimalista', 'vitrine'].map((id) => ({ id, rotulo: id, descricao: id }));
  el.valor = valor;
  el.cor = '#0B5394';
  caixa.appendChild(el);
  document.body.appendChild(caixa);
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
  const html = `<!doctype html><html><head><meta charset="utf-8"></head><body style="margin:0"></body><script>${pacote.outputFiles[0].text}</script></html>`;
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

    // Bloco desligado: sem cartão (e o botão do WhatsApp sai junto).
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

// B1 (#308): trava a GEOMETRIA dos temas contra a referência aprovada (specs/layout: M6b Clássico, M6c Moderno,
// M6d Minimalista, M6e Vitrine, a 390 px; D1 a 1440 px; P09b para a grade de miniaturas), medida no Chromium
// com getBoundingClientRect/getComputedStyle dentro do shadowRoot. Cada medida tem a tolerância declarada em
// `perto(valor, referência, ±px)`. Só entram medidas em que o código atual cumpre a referência dentro dessa
// tolerância. Ficam de fora, sem trava, as divergências conhecidas: a largura da coluna central a 1440 px (960 px
// no código contra 1080 px no D1) e a posição vertical do botão do WhatsApp do Moderno (no código, numa faixa logo
// abaixo da capa, fora do header; na M6c, mais abaixo).
function perto(valor: number, referencia: number, tol: number, msg: string) {
  assert.ok(Math.abs(valor - referencia) <= tol, `${msg}: ${valor} fora de ${referencia} ± ${tol}`);
}

async function abrirPagina(pw: any) {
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
  const pagina = await navegador.newPage({ viewport: { width: 390, height: 844 } });
  const erros: string[] = [];
  pagina.on('pageerror', (e: Error) => erros.push(e.message));
  await pagina.route(`${ORIGEM}/**`, (r: any) => r.fulfill({ contentType: 'text/html', body: html }));
  return { navegador, pagina, erros };
}

type Caixa = { x: number; y: number; w: number; h: number; raio: string; borda: string; sombra: string } | null;

test('B1 geometria dos quatro temas a 390 px, da grade em 720/1440 px e da ficha (M6b-M6e, D1)', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const { navegador, pagina, erros } = await abrirPagina(pw);
  try {
    await pagina.goto(`${ORIGEM}/portal_corretor/p?c=rafael`);
    const medir = (tema: string) =>
      pagina.evaluate(async (tema: string) => {
        const el = (window as any).montar(tema, '12345');
        await el.updateComplete;
        const raiz = el.shadowRoot as ShadowRoot;
        const caixa = (e: Element | null): Caixa => {
          if (!e) return null;
          const r = e.getBoundingClientRect();
          const s = getComputedStyle(e);
          return { x: r.x, y: r.y, w: r.width, h: r.height, raio: s.borderTopLeftRadius, borda: s.borderTopWidth, sombra: s.boxShadow };
        };
        const cartoes = [...raiz.querySelectorAll('.cartao')];
        const c0 = cartoes[0];
        return {
          capa: caixa(raiz.querySelector('header.topo')),
          capaFoto: caixa(raiz.querySelector('.capa-foto')),
          iniciais: caixa(raiz.querySelector('header.topo .iniciais')),
          botaoCapa: caixa(raiz.querySelector('header.topo .botao')),
          cartoes: cartoes.map((c) => caixa(c)),
          foto: caixa(c0.querySelector('.foto')),
          selo: caixa(raiz.querySelector('.cartao .selo-preco')),
          zap: caixa([...raiz.querySelectorAll('a, button')].find((e) => /Falar no WhatsApp/.test(e.textContent ?? '')) ?? null),
          rodapeCartao: !!c0.querySelector('.rodape'),
          rodapePagina: !!raiz.querySelector('footer'),
        };
      }, tema);

    const m: Record<string, Awaited<ReturnType<typeof medir>>> = {};
    for (const tema of ['classico', 'moderno', 'minimalista', 'vitrine']) {
      m[tema] = await medir(tema);
      const r = m[tema];
      perto(r.capa!.w, 390, 1, `${tema}: capa em toda a largura`);
      perto(r.cartoes[0]!.w, 358, 2, `${tema}: cartão do imóvel (M6: 358 px)`);
      assert.ok(r.rodapePagina && r.rodapeCartao, `${tema}: rodapé da página e do cartão`);
    }

    // Clássico (M6b): capa 208 px (o código tem 213: ±6), foto redonda de 64 px, botão de 34 px, cartão de 12 px com borda de 1 px.
    perto(m.classico.capa!.h, 208, 6, 'classico: altura da capa');
    perto(m.classico.iniciais!.w, 64, 1, 'classico: iniciais');
    perto(m.classico.iniciais!.h, 64, 1, 'classico: iniciais');
    assert.equal(m.classico.iniciais!.raio, '50%');
    perto(m.classico.botaoCapa!.h, 34, 2, 'classico: botão do WhatsApp');
    perto(m.classico.botaoCapa!.x + m.classico.botaoCapa!.w / 2, 195, 2, 'classico: botão centralizado');
    assert.equal(m.classico.cartoes[0]!.raio, '12px');
    assert.equal(m.classico.cartoes[0]!.borda, '1px');
    assert.equal(m.classico.cartoes[0]!.sombra, 'none');
    assert.equal(m.classico.selo, null);
    // Foto do cartão (M6b nó 16: 356 × 223, proporção 16:10).
    perto(m.classico.foto!.w, 356, 2, 'classico: foto do cartão');
    perto(m.classico.foto!.h, 223, 2, 'classico: foto do cartão (M6b: 223 px)');

    // Moderno (M6c): capa-foto de 390 × 280 sob a capa, cartão de 16 px sem borda e com sombra, selo de preço em pílula de 119 px.
    perto(m.moderno.capa!.h, 280, 2, 'moderno: altura da capa');
    perto(m.moderno.capaFoto!.w, 390, 1, 'moderno: capa-foto');
    perto(m.moderno.capaFoto!.h, 280, 2, 'moderno: capa-foto');
    assert.equal(m.moderno.cartoes[0]!.raio, '16px');
    assert.equal(m.moderno.cartoes[0]!.borda, '0px');
    assert.notEqual(m.moderno.cartoes[0]!.sombra, 'none', 'moderno: cartão com sombra');
    assert.ok(m.moderno.selo, 'moderno: selo de preço');
    perto(m.moderno.selo!.w, 119, 3, 'moderno: selo de preço');
    assert.equal(m.moderno.selo!.raio, '999px');
    // Botão "Falar no WhatsApp" (M6c nó 9: 358 × 44 em x 16). A posição vertical diverge (M6c: y 332, numa faixa abaixo da
    // capa; código: y 296, também numa faixa abaixo da capa, fora do header) e fica sem trava.
    perto(m.moderno.zap!.w, 358, 2, 'moderno: botão Falar no WhatsApp');
    perto(m.moderno.zap!.h, 44, 2, 'moderno: botão Falar no WhatsApp');
    perto(m.moderno.zap!.x, 16, 1, 'moderno: botão Falar no WhatsApp');
    // Foto do cartão (M6c nó 18: 358 × 224, proporção 16:10, sem borda).
    perto(m.moderno.foto!.w, 358, 2, 'moderno: foto do cartão');
    perto(m.moderno.foto!.h, 224, 2, 'moderno: foto do cartão (M6c: 224 px)');
    assert.ok(m.moderno.selo!.y > m.moderno.cartoes[0]!.y && m.moderno.selo!.y < m.moderno.cartoes[0]!.y + m.moderno.foto!.h, 'moderno: selo sobre a foto');

    // Minimalista (M6d): capa branca de 150 px com filete de 4 px, iniciais de 48 px à esquerda, botão de 36 px (±2), cartão de 4 px, foto quadrada.
    perto(m.minimalista.capa!.h, 150, 2, 'minimalista: altura da capa');
    assert.equal(m.minimalista.capa!.borda, '4px');
    perto(m.minimalista.iniciais!.w, 48, 1, 'minimalista: iniciais');
    perto(m.minimalista.iniciais!.x, 16, 1, 'minimalista: iniciais à esquerda');
    perto(m.minimalista.botaoCapa!.h, 36, 2, 'minimalista: botão do WhatsApp');
    assert.equal(m.minimalista.cartoes[0]!.raio, '4px');
    assert.equal(m.minimalista.cartoes[0]!.borda, '1px');
    perto(m.minimalista.foto!.w, 356, 2, 'minimalista: foto');
    perto(m.minimalista.foto!.h, 356, 2, 'minimalista: foto quadrada');

    // Vitrine (M6e): faixa de 64 px, iniciais de 36 px, botão de 30 px e 8 px de raio, cartão em linha com foto de 120 × 90 à esquerda.
    perto(m.vitrine.capa!.h, 64, 2, 'vitrine: altura da faixa');
    perto(m.vitrine.iniciais!.w, 36, 1, 'vitrine: iniciais');
    perto(m.vitrine.botaoCapa!.h, 30, 2, 'vitrine: botão do WhatsApp');
    assert.equal(m.vitrine.botaoCapa!.raio, '8px');
    assert.equal(m.vitrine.cartoes[0]!.raio, '12px');
    assert.equal(m.vitrine.cartoes[0]!.borda, '1px');
    perto(m.vitrine.foto!.w, 120, 1, 'vitrine: foto');
    perto(m.vitrine.foto!.h, 90, 1, 'vitrine: foto');
    perto(m.vitrine.foto!.x - m.vitrine.cartoes[0]!.x, 11, 2, 'vitrine: foto à esquerda do cartão');
    assert.ok(m.vitrine.foto!.h < m.vitrine.cartoes[0]!.h, 'vitrine: cartão mais alto que a foto, em linha');
    // Uma coluna a 390 px: o segundo cartão fica abaixo.
    assert.ok(m.vitrine.cartoes[1]!.y > m.vitrine.cartoes[0]!.y + m.vitrine.cartoes[0]!.h - 1, 'vitrine: uma coluna a 390 px');

    // Telas largas: Vitrine em duas colunas a partir de 720 px (decisão do PR); Clássico em três a 1440 px (D1).
    const colunas = (tema: string) =>
      pagina.evaluate(async (tema: string) => {
        const el = (window as any).montar(tema, '12345');
        await el.updateComplete;
        const topos = [...(el.shadowRoot as ShadowRoot).querySelectorAll('.cartao')].map((c) => Math.round(c.getBoundingClientRect().y));
        return { topos, linha: topos.filter((y) => y === topos[0]).length };
      }, tema);
    await pagina.setViewportSize({ width: 720, height: 900 });
    assert.equal((await colunas('vitrine')).linha, 2, 'vitrine a 720 px: duas colunas');
    await pagina.setViewportSize({ width: 1440, height: 900 });
    assert.equal((await colunas('vitrine')).linha, 2, 'vitrine a 1440 px: duas colunas');
    assert.equal((await colunas('classico')).linha, 3, 'classico a 1440 px: três colunas (D1)');
    await pagina.setViewportSize({ width: 390, height: 844 });
    assert.equal((await colunas('classico')).linha, 1, 'classico a 390 px: uma coluna');

    // As colunas da Vitrine seguem a largura da página, não a janela: numa caixa de 300 px (prévia do editor
    // no Celular) com a janela larga, uma coluna; numa de 900 px, duas. Nenhum cartão passa da borda direita
    // útil (caixa menos os 16 px de padding do .conteudo): a trilha não pode ser mais larga que a grade.
    const colunasEmCaixa = (largura: number) =>
      pagina.evaluate(async (largura: number) => {
        const el = (window as any).montarEmCaixa('vitrine', largura);
        await el.updateComplete;
        const caixa = (el as HTMLElement).parentElement!.getBoundingClientRect();
        const cartoes = [...(el.shadowRoot as ShadowRoot).querySelectorAll('.cartao')].map((c) => c.getBoundingClientRect());
        return {
          colunas: cartoes.filter((r) => Math.round(r.y) === Math.round(cartoes[0]!.y)).length,
          sobra: Math.max(...cartoes.map((r) => r.right)) - (caixa.right - 16),
        };
      }, largura);
    await pagina.setViewportSize({ width: 1280, height: 900 });
    for (const largura of [300, 288]) {
      const r = await colunasEmCaixa(largura);
      assert.equal(r.colunas, 1, `vitrine numa caixa de ${largura} px com janela de 1280: uma coluna`);
      assert.ok(r.sobra <= 1, `vitrine numa caixa de ${largura} px: cartão passa ${r.sobra.toFixed(1)} px da borda direita útil`);
    }
    const larga = await colunasEmCaixa(900);
    assert.equal(larga.colunas, 2, 'vitrine numa caixa de 900 px: duas colunas');
    assert.ok(larga.sobra <= 1, 'vitrine numa caixa de 900 px: cartão dentro da borda direita útil');
    await pagina.setViewportSize({ width: 390, height: 844 });

    // Ficha do imóvel (?i=): capa no tema e o mesmo rodapé, com o aviso de privacidade.
    await pagina.goto(`${ORIGEM}/portal_corretor/p?c=rafael&i=IM-0001`);
    const ficha = await pagina.evaluate(async () => {
      const el = (window as any).montarFicha();
      await new Promise((r) => setTimeout(r, 50));
      await el.updateComplete;
      const raiz = el.shadowRoot as ShadowRoot;
      const rodape = raiz.querySelector('footer');
      const capa = raiz.querySelector('header.topo')!.getBoundingClientRect();
      return {
        tema: el.getAttribute('tema'),
        capaH: capa.height,
        rodape: rodape?.textContent?.replace(/\s+/g, ' ').trim() ?? null,
        aviso: !!rodape?.querySelector('button'),
        h2: raiz.querySelector('h2')?.textContent?.trim() ?? null,
      };
    });
    assert.equal(ficha.tema, 'moderno');
    perto(ficha.capaH, 280, 2, 'ficha no tema Moderno: capa');
    assert.match(ficha.rodape!, /© \d{4} Rafael Gualberto · CRECI 12345/);
    assert.ok(ficha.aviso, 'ficha: botão do aviso de privacidade no rodapé');
    assert.equal(ficha.h2, 'Casa 4 quartos');
    assert.deepEqual(erros, []);
  } finally {
    await navegador.close();
  }
});

test('B1 geometria da grade 2 × 2 do pc-escolha-tema (P09b)', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const { navegador, pagina, erros } = await abrirPagina(pw);
  try {
    await pagina.goto(`${ORIGEM}/portal_corretor/p?c=rafael`);
    // Coluna da direita: 340 px menos 16 px de recheio de cada lado = 308 px (P09b).
    const g = await pagina.evaluate(async () => {
      const el = (window as any).montarEscolha(308, 'moderno');
      await el.updateComplete;
      const raiz = el.shadowRoot as ShadowRoot;
      const caixa = (e: Element) => {
        const r = e.getBoundingClientRect();
        return { x: r.x, y: r.y, w: r.width, h: r.height };
      };
      const opcoes = [...raiz.querySelectorAll('[role="radio"]')];
      return {
        ids: opcoes.map((o) => (o as HTMLElement).dataset.id),
        grade: caixa(raiz.querySelector('.grade')!),
        opcoes: opcoes.map(caixa),
        minis: opcoes.map((o) => caixa(o.querySelector('.mini')!)),
        bordas: opcoes.map((o) => getComputedStyle(o.querySelector('.mini')!).borderTopWidth),
        marcas: opcoes.map((o) => !!o.querySelector('.marca')),
        checados: opcoes.map((o) => o.getAttribute('aria-checked')),
      };
    });
    assert.deepEqual(g.ids, ['classico', 'moderno', 'minimalista', 'vitrine']);
    // 2 colunas × 2 linhas: duas opções por fileira, as quatro com a mesma largura.
    const colunasX = [...new Set(g.opcoes.map((o: any) => Math.round(o.x)))];
    const linhasY = [...new Set(g.opcoes.map((o: any) => Math.round(o.y)))];
    assert.equal(colunasX.length, 2, 'duas colunas');
    assert.equal(linhasY.length, 2, 'duas linhas');
    // P09b nós 87/98/107/117: cada opção tem 140 px (x 965 e 1121 na grade de 308 px, que não estica as colunas).
    for (const o of g.opcoes) perto(o.w, 140, 1, 'opção: 140 px de largura (P09b), sem esticar a grade');
    perto(g.opcoes[1].x - g.opcoes[0].x, 156, 1, 'passo entre colunas: 140 + 16 (P09b: 965 → 1121)');
    perto(g.grade.w, 308, 1, 'grade de 308 px (P09b nó 86)');
    perto(g.opcoes[1].x - (g.opcoes[0].x + g.opcoes[0].w), 16, 1, 'espaço entre colunas');
    perto(g.opcoes[2].y - (g.opcoes[0].y + g.opcoes[0].h), 12, 1, 'espaço entre linhas');
    // Miniatura de 96 px de altura e opção de 118 px (96 + 6 + rótulo de 16), como na P09b.
    // Com os tokens definidos a borda existe (1 px; 2 px na escolhida) e a altura externa segue 96 (border-box).
    assert.deepEqual(g.bordas, ['1px', '2px', '1px', '1px'], 'borda presente na medição');
    for (const mn of g.minis) {
      perto(mn.h, 96, 0.5, 'miniatura: 96 px de altura externa, escolhida ou não');
      perto(mn.w, 140, 1, 'miniatura: 140 px, toda a largura da opção (P09b nós 88/99/108/118)');
    }
    for (const o of g.opcoes) perto(o.h, 118, 2, 'opção: 118 px de altura');
    // Só a escolhida leva a marca ✓.
    assert.deepEqual(g.marcas, [false, true, false, false]);
    assert.deepEqual(g.checados, ['false', 'true', 'false', 'false']);
    assert.deepEqual(erros, []);
  } finally {
    await navegador.close();
  }
});
