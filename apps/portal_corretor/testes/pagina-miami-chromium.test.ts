import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { build } from 'esbuild';

// Tema Miami da página pública (o modelo das páginas públicas, specs/paginas_publicas.md) no Chromium: as
// regras do padrão que dá para medir. Fundo escuro; um único itálico com brilho (o nome); texto escuro sobre o
// acento preenchido; contraste de leitura ≥ 4,5:1; nenhum texto acima de 36 px; botões da capa com 44 px de
// toque; a cor da marca não pinta o tema; nada passa da borda a 320 e 390 px. Sem Playwright, pula.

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
const pagina = {
  endereco: 'rafael', nome: 'Rafael Gualberto', creci: '12345-DF', telefone: '+5561999990000', cor: '#cc0000', foto_url: null, url_formulario: 'https://x/f',
  tema_visual: 'miami',
  blocos: [
    { tipo: 'apresentacao', ativo: true, titulo: 'Encontre o imóvel certo comigo', texto: 'Atendo no Sudoeste.' },
    { tipo: 'imoveis', ativo: true, titulo: 'Imóveis à venda' },
    { tipo: 'sobre', ativo: true, titulo: 'Sobre mim', texto: 'Corretor desde 2014.' },
    { tipo: 'bairros', ativo: true, titulo: 'Onde eu atendo', lista: ['Sudoeste', 'Lago Norte', 'Jardim Botânico', 'Guará II'] },
    { tipo: 'formulario', ativo: true, titulo: 'Fale comigo' },
    { tipo: 'contato', ativo: true, whatsapp: true, whatsapp_fixo: true, instagram: 'rafael.imoveis' },
  ],
};
const casa = { codigo: 'IM-0001', titulo: 'Casa 4 quartos com piscina e área gourmet', tipo: 'casa', situacao: 'ativo', preco_c: 145000000, bairro: 'Jardim Botânico', cidade: 'Brasília', quartos: 4, area_util_m2: 320, vagas: 2, capa: null };
const lista = [casa, ...[2, 3, 4, 5, 6].map((n) => ({ ...casa, codigo: 'IM-000' + n, preco_c: 50000000 + n * 7000000 }))];
window.urbiVerso = { api: async () => ({}) };
window.montar = () => {
  document.body.innerHTML = '';
  const el = document.createElement('pc-pagina-publica');
  el.previa = { pagina, imoveis: lista };
  document.body.appendChild(el);
  return el;
};
`;

// Contraste WCAG entre duas cores computadas (rgb/rgba sobre o fundo; o Chromium devolve color(srgb …) para color-mix).
const MEDIR = `
window.rgb = (c) => {
  const m = c.match(/color\\(srgb ([\\d.]+) ([\\d.]+) ([\\d.]+)/);
  if (m) return [+m[1] * 255, +m[2] * 255, +m[3] * 255];
  const n = c.match(/rgba?\\(([\\d.]+), ([\\d.]+), ([\\d.]+)/);
  return n ? [+n[1], +n[2], +n[3]] : null;
};
window.contraste = (a, b) => {
  const l = (c) => { const [r, g, bl] = c.map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * bl; };
  const [x, y] = [l(window.rgb(a)), l(window.rgb(b))].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};
`;

test('Miami no Chromium: as regras medíveis do padrão das páginas públicas', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const pacote = await build({ stdin: { contents: ENTRADA + MEDIR, resolveDir: process.cwd(), loader: 'ts' }, bundle: true, write: false, format: 'iife', target: 'es2022', tsconfig: 'tsconfig.json', logLevel: 'silent' });
  const html = `<!doctype html><html><head><meta charset="utf-8"></head><body style="margin:0"></body><script>${pacote.outputFiles[0].text}</script></html>`;
  const navegador = await pw.chromium.launch();
  try {
    for (const largura of [320, 390, 1280]) {
      const pagina = await navegador.newPage({ viewport: { width: largura, height: 844 } });
      const erros: string[] = [];
      pagina.on('pageerror', (e: Error) => erros.push(e.message));
      await pagina.route(`${ORIGEM}/**`, (r: any) => r.fulfill({ contentType: 'text/html', body: html }));
      await pagina.goto(`${ORIGEM}/portal_corretor/p?c=rafael`);
      const m = await pagina.evaluate(async () => {
        const w = window as any;
        const el = w.montar();
        await el.updateComplete;
        const raiz = el.shadowRoot as ShadowRoot;
        const cs = (x: Element) => getComputedStyle(x);
        const todos = [...raiz.querySelectorAll('*')] as HTMLElement[];
        const comTexto = todos.filter((x) => [...x.childNodes].some((n) => n.nodeType === 3 && n.textContent!.trim()));
        const fundo = cs(el).backgroundColor;
        const superficie = cs(raiz.querySelector('.cartao')!).backgroundColor;
        const primario = raiz.querySelector('header.topo a.botao') as HTMLElement;
        return {
          tema: el.getAttribute('tema'),
          largura: document.documentElement.scrollWidth,
          fundoEscuro: w.contraste(fundo, 'rgb(0, 0, 0)') < 1.3,
          brilhos: todos.filter((x) => cs(x).textShadow !== 'none').map((x) => x.tagName.toLowerCase()),
          italicoNome: (raiz.querySelector('header.topo h1 em') as HTMLElement | null)?.textContent,
          maiorFonte: Math.max(...comTexto.map((x) => parseFloat(cs(x).fontSize))),
          primarioContraste: w.contraste(cs(primario).color, cs(primario).backgroundColor),
          primarioAltura: primario.getBoundingClientRect().height,
          leituraSuperficie: w.contraste(cs(raiz.querySelector('.cartao .dados')!).color, superficie),
          leituraFundo: w.contraste(cs(raiz.querySelector('.texto.suave')!).color, fundo),
          rotuloFundo: w.contraste(cs(raiz.querySelector('header.topo .rotulo-mi')!).color, fundo),
          acento: cs(el).getPropertyValue('--acento').trim(),
          sombras: todos.filter((x) => cs(x).boxShadow !== 'none' && !x.classList.contains('zap-fixo')).length,
          resumo: (raiz.querySelector('header.topo .resumo') as HTMLElement | null)?.textContent?.trim(),
        };
      });
      assert.deepEqual(erros, []);
      assert.equal(m.tema, 'miami');
      assert.equal(m.largura, largura, `${largura} px: nada passa da borda`);
      assert.ok(m.fundoEscuro, 'fundo roxo quase preto');
      assert.deepEqual(m.brilhos, ['em'], 'um único texto com brilho: o nome');
      assert.equal(m.italicoNome, 'Rafael Gualberto');
      assert.ok(m.maiorFonte <= 36, `nenhum texto acima de 36 px (${m.maiorFonte})`);
      assert.ok(m.primarioContraste >= 4.5, `texto escuro sobre o turquesa (${m.primarioContraste.toFixed(2)})`);
      assert.ok(m.primarioAltura >= 44, 'botão da capa com 44 px de toque');
      assert.ok(m.leituraSuperficie >= 4.5, `texto secundário no cartão ≥ 4,5:1 (${m.leituraSuperficie.toFixed(2)})`);
      assert.ok(m.leituraFundo >= 4.5, `texto secundário no fundo ≥ 4,5:1 (${m.leituraFundo.toFixed(2)})`);
      assert.ok(m.rotuloFundo >= 4.5, `rótulo mono ≥ 4,5:1 (${m.rotuloFundo.toFixed(2)})`);
      assert.doesNotMatch(m.acento, /cc0000|204, 0, 0/i, 'a cor da marca não pinta o Miami');
      assert.equal(m.sombras, 0, 'nenhuma sombra de elevação (só o brilho do botão fixo)');
      assert.equal(m.resumo, '6 imóveis à venda · Atendo em Sudoeste, Lago Norte, Jardim Botânico e região', 'a frase-resumo só com dado real');
      await pagina.close();
    }
  } finally {
    await navegador.close();
  }
});
