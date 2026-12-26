import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { build } from 'esbuild';

// #291 no DOM de verdade (Chromium): a busca da lista de imóveis (aparece com 5 ou mais no Clássico e com 1
// no Vitrine, filtra enquanto digita, o vazio e "Limpar filtros"), o botão fixo de WhatsApp (aparece só com
// o bloco "Cartão do corretor" ligado, WhatsApp e botão fixo marcados e telefone) e a geometria em 320 e
// 1440 px (M6b, M6f e D1). Página pública com a rota GET simulada, sem rede. Sem Playwright, pula.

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
const pagina = (o = {}) => ({
  endereco: 'corretor', nome: 'Corretor Exemplo', creci: '12345', telefone: o.telefone === undefined ? '+5561999990000' : o.telefone,
  cor: '#0B5394', foto_url: null, url_formulario: 'https://app.exemplo/api/wh/x', tema_visual: o.tema ?? 'classico',
  blocos: [
    { tipo: 'apresentacao', ativo: true, titulo: 'Encontre o imóvel certo comigo', texto: 'Atendo no Sudoeste.' },
    { tipo: 'imoveis', ativo: true, titulo: 'Imóveis à venda' },
    { tipo: 'formulario', ativo: true, titulo: 'Fale comigo' },
    { tipo: 'contato', ativo: o.contato ?? true, whatsapp: o.whatsapp ?? true, ...(o.fixo === undefined ? { whatsapp_fixo: true } : o.fixo === null ? {} : { whatsapp_fixo: o.fixo }), instagram: null },
  ],
});
const base = { titulo: null, tipo: 'casa', situacao: 'ativo', preco_c: 50000000, bairro: 'Sudoeste', cidade: 'Brasília', quartos: 3, area_util_m2: 120, vagas: 2, capa: null };
const LISTA = [
  { ...base, codigo: 'IM-0001', titulo: 'Casa 4 quartos', bairro: 'Lago Sul', quartos: 4, preco_c: 145000000 },
  { ...base, codigo: 'IM-0002', titulo: 'Apartamento 2 quartos', tipo: 'apartamento', bairro: 'Águas Claras', quartos: 2, preco_c: 42000000 },
  { ...base, codigo: 'IM-0003', titulo: 'Cobertura duplex', tipo: 'apartamento', bairro: 'Sudoeste', preco_c: 98000000 },
  { ...base, codigo: 'IM-0004', titulo: 'Lote 450 m²', tipo: 'lote', bairro: 'Jardim Botânico', quartos: null, preco_c: 38000000 },
  { ...base, codigo: 'IM-0005', titulo: 'Casa no Guará', bairro: 'Guará II', preco_c: 85000000 },
  { ...base, codigo: 'IM-0006', titulo: 'Sala comercial', tipo: 'sala', bairro: 'Asa Norte', quartos: null, preco_c: 30000000 },
];
let dados = null;
window.urbiVerso = { api: async (url) => {
  if (String(url).includes('/vitrine/imovel')) return { pagina: dados.pagina, imovel: { ...LISTA[0], fotos: [], caracteristicas: [] } };
  return dados;
} };
window.montar = (n, o = {}) => {
  document.body.innerHTML = '';
  const el = document.createElement('pc-pagina-publica');
  dados = { pagina: pagina(o), imoveis: LISTA.slice(0, n) };
  if (o.previa) {
    const caixa = document.createElement('div');
    caixa.style.cssText = 'width:300px;margin:0 auto';
    el.previa = dados;
    caixa.appendChild(el);
    document.body.appendChild(caixa);
  } else document.body.appendChild(el);
  return el;
};
`;

test('#291 no Chromium: busca com filtros, vazio, botão fixo de WhatsApp e geometria em 320 e 1440 px', async (t) => {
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
    const abrir = async (largura: number, busca = '?c=corretor') => {
      const p = await navegador.newPage({ viewport: { width: largura, height: 844 } });
      const erros: string[] = [];
      p.on('pageerror', (e: Error) => erros.push(e.message));
      await p.route(`${ORIGEM}/**`, (r: any) => r.fulfill({ contentType: 'text/html', body: html }));
      await p.goto(`${ORIGEM}/portal_corretor/p${busca}`);
      return { p, erros };
    };
    const montar = (p: any, n: number, o: Record<string, unknown> = {}) =>
      p.evaluate(async ([n, o]: [number, Record<string, unknown>]) => {
        const el = (window as any).montar(n, o);
        for (let i = 0; i < 20 && el.shadowRoot?.querySelector('.centro'); i++) await new Promise((r) => setTimeout(r, 10));
        await el.updateComplete;
      }, [n, o]);
    const raiz = 'pc-pagina-publica';

    // ---- Celular (390): quando a busca aparece, filtrar, vazio e limpar.
    const { p, erros } = await abrir(390);
    await montar(p, 4);
    assert.equal(await p.locator(`${raiz} [role="search"]`).count(), 0, 'Clássico com 4 imóveis: sem busca');
    await montar(p, 6);
    assert.equal(await p.locator(`${raiz} [role="search"]`).count(), 1, 'Clássico com 6 imóveis: busca');
    const contador = p.locator(`${raiz} .busca .contador`);
    const cartoes = p.locator(`${raiz} .grade .cartao`);
    assert.equal(await contador.textContent(), '6 imóveis');
    assert.equal(await p.locator(`${raiz} .busca button.link`).count(), 0, 'sem filtro, sem "Limpar filtros"');
    assert.equal(await p.locator(`${raiz} input[type="search"]`).getAttribute('placeholder'), 'Bairro, código ou palavra');
    assert.equal(await p.locator(`${raiz} input[type="search"]`).getAttribute('aria-label'), 'Buscar imóveis');

    await p.locator(`${raiz} input[type="search"]`).fill('agua');
    await p.waitForTimeout(350);
    assert.equal(await contador.textContent(), '1 imóvel', '"agua" acha "Águas Claras"');
    assert.equal(await cartoes.count(), 1);
    assert.equal(await p.locator(`${raiz} .busca button.link`).textContent(), 'Limpar filtros');

    await p.locator(`${raiz} input[type="search"]`).fill('nada disso');
    await p.waitForTimeout(350);
    assert.equal(await contador.textContent(), '0 imóveis');
    assert.equal(await cartoes.count(), 0);
    assert.equal((await p.locator(`${raiz} .busca-vazia p`).textContent())!.trim(), 'Nenhum imóvel com esses filtros.');
    await p.locator(`${raiz} .busca-vazia button`).click();
    assert.equal(await cartoes.count(), 6, '"Limpar filtros" devolve todos');
    assert.equal(await p.locator(`${raiz} input[type="search"]`).inputValue(), '', 'e esvazia o campo');

    // Seletores: escondidos até tocar em "Filtros"; só o que existe na lista.
    assert.equal(await p.locator(`${raiz} .seletores`).isVisible(), false, 'seletores fechados no celular');
    await p.locator(`${raiz} .botao-filtros`).click();
    assert.equal(await p.locator(`${raiz} .botao-filtros`).getAttribute('aria-expanded'), 'true');
    assert.equal(await p.locator(`${raiz} .seletores`).isVisible(), true);
    const tipos = await p.locator(`${raiz} select[aria-label="Tipo"] option`).allTextContents();
    assert.deepEqual(tipos.map((x: string) => x.trim()), ['Tipo', 'Casa', 'Apartamento', 'Lote', 'Sala']);
    await p.locator(`${raiz} select[aria-label="Tipo"]`).selectOption('apartamento');
    assert.equal(await contador.textContent(), '2 imóveis');
    await p.locator(`${raiz} select[aria-label="Quartos"]`).selectOption('3');
    assert.equal(await contador.textContent(), '1 imóvel', 'filtros combinam com "e"');
    await p.locator(`${raiz} .busca button.link`).click();
    assert.equal(await contador.textContent(), '6 imóveis');
    assert.equal(await p.locator(`${raiz} select[aria-label="Tipo"]`).inputValue(), '', 'seletor volta a "Tipo"');

    // ---- Botão fixo de WhatsApp.
    const fixo = p.locator(`${raiz} a.zap-fixo`);
    assert.equal(await fixo.count(), 1, 'com whatsapp_fixo');
    assert.equal(await fixo.getAttribute('aria-label'), 'Falar no WhatsApp');
    assert.equal(await fixo.getAttribute('target'), '_blank');
    assert.equal(await fixo.getAttribute('rel'), 'noopener');
    assert.match((await fixo.getAttribute('href'))!, /^https:\/\/wa\.me\/5561999990000\?text=/);
    const caixaFixo = await fixo.boundingBox();
    assert.deepEqual([caixaFixo.x, caixaFixo.y, caixaFixo.width, caixaFixo.height], [390 - 16 - 56, 844 - 16 - 56, 56, 56], 'canto inferior direito, 16 px das bordas');
    // Verde #25D366 = rgb(37, 211, 102), escrito por color-mix (o Chromium devolve `color(srgb r g b)` em 0 a 1).
    const verde = (await fixo.evaluate((a: HTMLElement) => getComputedStyle(a).backgroundColor)).match(/[\d.]+/g)!.map(Number);
    assert.deepEqual(verde.slice(-3).map((c: number) => Math.round(c * 255)), [37, 211, 102], 'verde do WhatsApp');
    for (const [o, motivo] of [
      [{ fixo: false }, 'whatsapp_fixo desligado'],
      [{ telefone: null }, 'sem telefone'],
      [{ contato: false }, 'bloco contato desligado'],
      [{ whatsapp: false }, 'WhatsApp desligado no cartão'],
    ] as [Record<string, unknown>, string][]) {
      await montar(p, 6, o);
      assert.equal(await fixo.count(), 0, `sem botão fixo: ${motivo}`);
    }
    // Página salva antes da #290 (sem `whatsapp_fixo`): vale marcado, como a caixa do editor mostra.
    await montar(p, 6, { fixo: null });
    assert.equal(await fixo.count(), 1, 'sem o campo, o botão fixo aparece');
    assert.equal(erros.length, 0, erros.join('\n'));

    // ---- Vitrine: a busca na faixa logo abaixo da capa, já com 1 imóvel (M6e).
    await montar(p, 1, { tema: 'vitrine' });
    const capa = await p.locator(`${raiz} header.topo`).boundingBox();
    const faixa = await p.locator(`${raiz} .faixa-busca`).boundingBox();
    assert.ok(faixa, 'Vitrine com 1 imóvel: busca');
    assert.equal(faixa.y, capa.y + capa.height, 'faixa logo abaixo da capa');
    assert.equal(await p.locator(`${raiz} section [role="search"]`).count(), 0, 'no Vitrine, a busca não se repete no bloco');
    const campoV = await p.locator(`${raiz} .campo-busca`).boundingBox();
    assert.deepEqual([campoV.x, campoV.y - faixa.y, campoV.height], [16, 12, 36], 'M6e: campo a 16 px e 12 px da faixa, 36 px de altura');

    // ---- Prévia: o botão fixo fica preso ao quadro da prévia, não à janela.
    await montar(p, 6, { previa: true });
    const hosp = await p.locator(raiz).boundingBox();
    const fixoPrevia = await fixo.boundingBox();
    assert.equal(fixoPrevia.x + 56, hosp.x + hosp.width - 16, 'prévia: 16 px da borda direita do quadro');
    assert.equal(fixoPrevia.y + 56, hosp.y + hosp.height - 16, 'prévia: 16 px da borda de baixo do quadro');

    // ---- Ficha do imóvel: o botão fixo com a mensagem da ficha.
    const ficha = await abrir(390, '?c=corretor&i=IM-0001');
    await ficha.p.evaluate(() => (window as any).montar(0));
    await ficha.p.locator(`${raiz} a.zap-fixo`).waitFor();
    assert.match(decodeURIComponent((await ficha.p.locator(`${raiz} a.zap-fixo`).getAttribute('href'))!), /Olá! Vi o imóvel IM-0001 na sua página\./);
    await ficha.p.close();
    await p.close();

    // ---- Geometria em 320 px (celular estreito): sem rolagem lateral, campo + "Filtros" e 2 × 2.
    const estreito = await abrir(320);
    await montar(estreito.p, 6);
    const q = (s: string) => estreito.p.locator(`${raiz} ${s}`);
    assert.equal(await estreito.p.evaluate(() => document.documentElement.scrollWidth), 320, '320 px: nada passa da largura');
    const campo = await q('.campo-busca').boundingBox();
    const botao = await q('.botao-filtros').boundingBox();
    assert.equal(campo.x, 16);
    assert.equal(campo.height, 36);
    assert.equal(botao.height, 36);
    assert.equal(botao.y, campo.y, 'campo e "Filtros" na mesma linha');
    assert.equal(campo.x + campo.width + 8, botao.x, '8 px entre o campo e "Filtros"');
    assert.equal(botao.x + botao.width, 320 - 16, '"Filtros" encostado na margem direita');
    await q('.botao-filtros').click();
    const sel = await Promise.all(['Tipo', 'Bairro', 'Preço', 'Quartos'].map((r) => q(`select[aria-label="${r}"]`).boundingBox()));
    assert.equal(sel[0].y, sel[1].y, 'Tipo e Bairro na primeira linha');
    assert.equal(sel[2].y, sel[3].y, 'Preço e Quartos na segunda');
    assert.equal(sel[2].y - sel[0].y, 36 + 8, 'linhas de 36 px com 8 px entre elas');
    assert.equal(sel[0].width, sel[1].width, 'duas colunas iguais');
    assert.equal(sel[1].x + sel[1].width, 320 - 16);
    const grade = await q('.grade').boundingBox();
    const cartao = await q('.grade .cartao').first().boundingBox();
    assert.ok(cartao.x + cartao.width <= grade.x + grade.width, 'cartão dentro da grade em 320 px (minmax(min(260px, 100%)))');
    const fixo320 = await q('a.zap-fixo').boundingBox();
    assert.deepEqual([fixo320.x, fixo320.y], [320 - 72, 844 - 72]);
    const rodape = await q('footer.rodape-pagina').evaluate((f: HTMLElement) => getComputedStyle(f).paddingBottom);
    assert.equal(rodape, '116px', 'rodapé ganha 88 px para o botão não cobrir o fim da página');
    assert.equal(estreito.erros.length, 0, estreito.erros.join('\n'));
    await estreito.p.close();

    // ---- Geometria em 1440 px (D1): tudo numa linha, sem o botão "Filtros".
    const largo = await abrir(1440);
    await montar(largo.p, 6);
    const r = (s: string) => largo.p.locator(`${raiz} ${s}`);
    assert.equal(await r('.botao-filtros').isVisible(), false, 'computador: sem "Filtros"');
    const campoL = await r('.campo-busca').boundingBox();
    const selL = await Promise.all(['Tipo', 'Bairro', 'Preço', 'Quartos'].map((x) => r(`select[aria-label="${x}"]`).boundingBox()));
    const cont = await r('.busca .contador').boundingBox();
    const gradeL = await r('.grade').boundingBox();
    assert.equal(campoL.height, 36);
    assert.equal(campoL.width, 308, 'D1: campo de 308 px');
    for (const s of selL) {
      assert.equal(s.y, campoL.y, 'seletores na linha do campo');
      assert.equal(s.height, 36);
    }
    assert.equal(selL[0].x, campoL.x + campoL.width + 10, '10 px entre o campo e o primeiro seletor');
    assert.equal(selL[1].x - (selL[0].x + selL[0].width), 10);
    assert.ok(Math.abs(cont.y + cont.height / 2 - (campoL.y + 18)) <= 1, 'contador centrado na linha');
    assert.equal(Math.round(cont.x + cont.width), Math.round(gradeL.x + gradeL.width), 'contador encostado à direita da lista');
    assert.equal(campoL.x, gradeL.x, 'campo alinhado à grade');
    const fixoL = await r('a.zap-fixo').boundingBox();
    assert.deepEqual([fixoL.x, fixoL.y], [1440 - 72, 844 - 72], 'D1: botão fixo no canto');
    assert.equal(await r('footer.rodape-pagina').evaluate((f: HTMLElement) => getComputedStyle(f).paddingBottom), '28px', 'computador: rodapé como antes');
    assert.equal(await largo.p.evaluate(() => document.documentElement.scrollWidth), 1440);
    assert.equal(largo.erros.length, 0, largo.erros.join('\n'));
    await largo.p.close();
  } finally {
    await navegador.close();
  }
});
