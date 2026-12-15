import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { build } from 'esbuild';

// A página pública do corretor no modelo Miami (o único das páginas públicas, specs/paginas_publicas.md) no
// Chromium: as regras do padrão que dá para medir. Fundo escuro; um único itálico com brilho (o nome); texto
// escuro sobre o acento preenchido; contraste de leitura ≥ 4,5:1 (no cartão, no fundo, na capa e no cartão rosa);
// nenhum texto acima de 36 px; todo botão e campo com 44 px de toque; no máximo dois cartões tingidos; a cor da
// marca e o tema gravado não mudam nada; nada passa da borda a 320 e 390 px, nem com um bairro longo; a prévia do
// editor (300 px numa janela larga) fica com a forma de celular; o cartão do corretor e o rodapé citam o CRECI só
// quando há; o aviso de privacidade abre e fecha. Sem Playwright, pula.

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
const FOTO = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="40" height="50"/>');
const pagina = {
  endereco: 'rafael', nome: 'Rafael Gualberto', creci: '12345-DF', telefone: '+5561999990000', cor: '#cc0000', foto_url: FOTO, url_formulario: 'https://x/f',
  tema_visual: 'moderno',
  blocos: [
    { tipo: 'apresentacao', ativo: true, titulo: 'Encontre o imóvel certo comigo', texto: 'Atendo no Sudoeste.' },
    { tipo: 'imoveis', ativo: true, titulo: 'Imóveis à venda' },
    { tipo: 'sobre', ativo: true, titulo: 'Sobre mim', texto: 'Corretor desde 2014.' },
    { tipo: 'bairros', ativo: true, titulo: 'Onde eu atendo', lista: ['Sudoeste', 'Lago Norte', 'Jardim Botânico', 'Guará II', 'X'.repeat(60)] },
    { tipo: 'formulario', ativo: true, titulo: 'Fale comigo' },
    { tipo: 'contato', ativo: true, whatsapp: true, whatsapp_fixo: true, instagram: 'rafael.imoveis' },
  ],
};
const casa = { codigo: 'IM-0001', titulo: 'Casa 4 quartos com piscina e área gourmet', tipo: 'casa', situacao: 'ativo', preco_c: 145000000, bairro: 'Jardim Botânico', cidade: 'Brasília', quartos: 4, area_util_m2: 320, vagas: 2, capa: null };
const lista = [casa, ...[2, 3, 4, 5, 6].map((n) => ({ ...casa, codigo: 'IM-000' + n, preco_c: 50000000 + n * 7000000 }))];
window.urbiVerso = { api: async () => ({}) };
window.montar = (largura, ajuste) => {
  document.body.innerHTML = '';
  const el = document.createElement('pc-pagina-publica');
  el.previa = { pagina: { ...pagina, ...(ajuste || {}) }, imoveis: lista };
  // Com largura, monta como a prévia Celular do editor: o componente numa caixa estreita.
  if (largura) { const caixa = document.createElement('div'); caixa.style.width = largura + 'px'; caixa.appendChild(el); document.body.appendChild(caixa); }
  else document.body.appendChild(el);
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
        const primario = raiz.querySelector('header.topo a.botao.primario') as HTMLElement;
        // A cor de uma variável do hospedeiro, lida por uma sonda (o degradê não tem cor computada).
        const variavel = (nome: string) => {
          const sonda = document.createElement('span');
          sonda.style.backgroundColor = `var(${nome})`;
          raiz.appendChild(sonda);
          const cor = cs(sonda).backgroundColor;
          sonda.remove();
          return cor;
        };
        const rosa = raiz.querySelector('.cartao-mi.rosa')!;
        return {
          tema: el.getAttribute('tema'),
          tingidos: raiz.querySelectorAll('.cartao-mi.rosa, .cartao-mi.violeta').length,
          rosaRotulo: w.contraste(cs(rosa.querySelector('.rotulo')!).color, variavel('--mi-rosa-meio')),
          rosaValor: w.contraste(cs(rosa.querySelector('.valor')!).color, variavel('--mi-rosa-meio')),
          largura: document.documentElement.scrollWidth,
          fundoEscuro: w.contraste(fundo, 'rgb(0, 0, 0)') < 1.3,
          brilhos: todos.filter((x) => cs(x).textShadow !== 'none').map((x) => x.tagName.toLowerCase()),
          italicoNome: (raiz.querySelector('header.topo h1 em') as HTMLElement | null)?.textContent,
          maiorFonte: Math.max(...comTexto.map((x) => parseFloat(cs(x).fontSize))),
          primarioContraste: w.contraste(cs(primario).color, cs(primario).backgroundColor),
          primarioAltura: primario.getBoundingClientRect().height,
          leituraSuperficie: w.contraste(cs(raiz.querySelector('.cartao .dados')!).color, superficie),
          leituraFundo: w.contraste(cs(raiz.querySelector('.corpo-texto')!).color, cs(raiz.querySelector('.cartao-mi:not(.rosa):not(.violeta)')!).backgroundColor),
          rodapeFundo: w.contraste(cs(raiz.querySelector('footer.rodape-pagina')!).color, fundo),
          // O rótulo da capa fica sobre o degradê: mede contra a ponta mais clara dele (--mi-hero-fim).
          rotuloFundo: w.contraste(cs(raiz.querySelector('header.topo .rotulo')!).color, variavel('--mi-hero-fim')),
          // Todo botão e campo visível com 44 px de toque (a caixa de consentimento conta pelo rótulo; o campo de
          // busca, pela caixa em volta).
          toquesBaixos: ([...raiz.querySelectorAll('.botao, button, select, textarea, input:not([type="checkbox"]), label.marcar, .campo-busca')] as HTMLElement[])
            .filter((x) => !x.closest('.escondido') && (x.classList.contains('campo-busca') || !x.closest('.campo-busca')))
            .filter((x) => x.getClientRects().length > 0 && x.getBoundingClientRect().width > 2)
            .filter((x) => x.getBoundingClientRect().height < 44)
            .map((x) => `${x.tagName.toLowerCase()}.${x.className} ${Math.round(x.getBoundingClientRect().height)}px`),
          acento: cs(el).getPropertyValue('--acento').trim(),
          sombras: todos.filter((x) => cs(x).boxShadow !== 'none' && !x.classList.contains('zap-fixo')).length,
          resumo: (raiz.querySelector('header.topo .resumo') as HTMLElement | null)?.textContent?.trim(),
        };
      });
      assert.deepEqual(erros, []);
      assert.equal(m.tema, null, 'sem tema no hospedeiro: o modelo é um só, o tema gravado (moderno) não muda nada');
      assert.equal(m.tingidos, 2, 'no máximo dois cartões tingidos');
      assert.ok(m.rosaRotulo >= 4.5, `rótulo no cartão rosa ≥ 4,5:1 (${m.rosaRotulo.toFixed(2)})`);
      assert.ok(m.rosaValor >= 4.5, `valor no cartão rosa ≥ 4,5:1 (${m.rosaValor.toFixed(2)})`);
      assert.ok(m.rodapeFundo >= 4.5, `rodapé ≥ 4,5:1 (${m.rodapeFundo.toFixed(2)})`);
      assert.equal(m.largura, largura, `${largura} px: nada passa da borda`);
      assert.ok(m.fundoEscuro, 'fundo roxo quase preto');
      assert.deepEqual(m.brilhos, ['em'], 'um único texto com brilho: o nome');
      assert.equal(m.italicoNome, 'Rafael Gualberto');
      assert.ok(m.maiorFonte <= 36, `nenhum texto acima de 36 px (${m.maiorFonte})`);
      assert.ok(m.primarioContraste >= 4.5, `texto escuro sobre o lilás (${m.primarioContraste.toFixed(2)})`);
      assert.ok(m.primarioAltura >= 44, 'botão da capa com 44 px de toque');
      assert.deepEqual(m.toquesBaixos, [], 'todo botão e campo com 44 px de toque');
      assert.ok(m.leituraSuperficie >= 4.5, `texto secundário no cartão ≥ 4,5:1 (${m.leituraSuperficie.toFixed(2)})`);
      assert.ok(m.leituraFundo >= 4.5, `texto dos blocos no cartão ≥ 4,5:1 (${m.leituraFundo.toFixed(2)})`);
      assert.ok(m.rotuloFundo >= 4.5, `rótulo mono ≥ 4,5:1 (${m.rotuloFundo.toFixed(2)})`);
      assert.doesNotMatch(m.acento, /cc0000|204, 0, 0/i, 'a cor da marca não pinta a página');
      assert.equal(m.sombras, 0, 'nenhuma sombra de elevação (só o brilho do botão fixo)');
      assert.equal(m.resumo, '6 imóveis à venda · Atendo em Sudoeste, Lago Norte, Jardim Botânico e região', 'a frase-resumo só com dado real');
      // "Limpar filtros" só existe com filtro ativo: busca sem resultado e mede os dois (o link da barra e o da caixa vazia).
      const limpar = await pagina.evaluate(async () => {
        const el = document.querySelector('pc-pagina-publica') as any;
        const r = el.shadowRoot as ShadowRoot;
        const campo = r.querySelector('.campo-busca input') as HTMLInputElement;
        campo.value = 'nenhum-imovel-assim';
        campo.dispatchEvent(new Event('input', { bubbles: true, composed: true }));
        await new Promise((ok) => setTimeout(ok, 400));
        await el.updateComplete;
        return ([...r.querySelectorAll('.busca button.link, .busca-vazia .mini')] as HTMLElement[]).map((x) => Math.round(x.getBoundingClientRect().height));
      });
      assert.equal(limpar.length, 2, 'com a busca sem resultado aparecem os dois Limpar filtros');
      assert.ok(limpar.every((h: number) => h >= 44), `Limpar filtros com 44 px de toque (${limpar.join(', ')})`);
      if (largura === 1280) {
        // Na janela de computador: a página mostra a foto como arte da capa; a prévia Celular do editor (300 px),
        // na mesma janela, fica com a capa de celular (a capa segue a largura do componente, não a da janela).
        const capa = (larguraCaixa: number | null) => pagina.evaluate(async (l: number | null) => {
          const el = (window as any).montar(l);
          await el.updateComplete;
          const r = el.shadowRoot as ShadowRoot;
          const vis = (sel: string) => { const x = r.querySelector(sel) as HTMLElement | null; return !!x && getComputedStyle(x).display !== 'none'; };
          return { arte: vis('header.topo .capa-arte'), avatar: vis('header.topo .avatar'), cabe: l == null || el.scrollWidth <= l };
        }, larguraCaixa);
        assert.deepEqual(await capa(null), { arte: true, avatar: false, cabe: true }, 'computador: a foto como arte da capa');
        assert.deepEqual(await capa(300), { arte: false, avatar: true, cabe: true }, 'prévia Celular numa janela larga: capa de celular, nada passa da caixa');
      }
      await pagina.close();
    }
  } finally {
    await navegador.close();
  }
});

test('Página pública no Chromium: cartão do corretor e rodapé com o CRECI só se houver, aviso de privacidade e bloco desligado', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const pacote = await build({ stdin: { contents: ENTRADA + MEDIR, resolveDir: process.cwd(), loader: 'ts' }, bundle: true, write: false, format: 'iife', target: 'es2022', tsconfig: 'tsconfig.json', logLevel: 'silent' });
  const html = `<!doctype html><html><head><meta charset="utf-8"></head><body style="margin:0"></body><script>${pacote.outputFiles[0].text}</script></html>`;
  const navegador = await pw.chromium.launch();
  try {
    const pagina = await navegador.newPage({ viewport: { width: 1280, height: 844 } });
    const erros: string[] = [];
    pagina.on('pageerror', (e: Error) => erros.push(e.message));
    await pagina.route(`${ORIGEM}/**`, (r: any) => r.fulfill({ contentType: 'text/html', body: html }));
    await pagina.goto(`${ORIGEM}/portal_corretor/p?c=rafael`);
    const ler = (ajuste: Record<string, unknown>) => pagina.evaluate(async (a: Record<string, unknown>) => {
      const el = (window as any).montar(null, a);
      await el.updateComplete;
      const r = el.shadowRoot as ShadowRoot;
      const cartao = r.querySelector('.cartao-corretor') as HTMLElement | null;
      return {
        cartao: cartao?.textContent?.replace(/\s+/g, ' ').trim() ?? null,
        botoes: cartao ? [...cartao.querySelectorAll('.acoes > *')].map((b) => b.textContent!.trim()) : [],
        rodape: r.querySelector('footer.rodape-pagina')?.textContent?.replace(/\s+/g, ' ').trim() ?? null,
        capa: r.querySelector('header.topo .rotulo')?.textContent?.trim() ?? null,
        zap: [...r.querySelectorAll('a')].some((x) => /wa\.me/.test(x.getAttribute('href') ?? '')),
      };
    }, ajuste);
    const ano = new Date().getFullYear();
    const com = await ler({});
    assert.match(com.cartao!, /Rafael Gualberto ?Corretor de imóveis · CRECI 12345-DF/);
    assert.deepEqual(com.botoes, ['WhatsApp', 'Instagram', 'Enviar mensagem']);
    assert.match(com.rodape!, new RegExp(`© ${ano} Rafael Gualberto · CRECI 12345-DF`));
    assert.equal(com.capa, 'Corretor de imóveis · CRECI 12345-DF');
    const sem = await ler({ creci: null });
    assert.doesNotMatch(sem.cartao!, /CRECI/, 'D-93: sem CRECI, o cartão não cita CRECI nem diz que falta');
    assert.doesNotMatch(sem.rodape!, /CRECI/);
    assert.equal(sem.capa, 'Corretor de imóveis');
    // Bloco "Cartão do corretor" desligado: some o cartão e todo WhatsApp; o rodapé fica.
    const semBloco = await ler({ blocos: [{ tipo: 'imoveis', ativo: true, titulo: 'Imóveis' }] });
    assert.deepEqual([semBloco.cartao, semBloco.zap, !!semBloco.rodape], [null, false, true]);
    // Aviso de privacidade: botão que abre e fecha o texto, com o nome do corretor.
    const aviso = await pagina.evaluate(async () => {
      const el = (window as any).montar(null, {});
      await el.updateComplete;
      const r = el.shadowRoot as ShadowRoot;
      const botao = r.querySelector('footer.rodape-pagina button') as HTMLButtonElement;
      const antes = botao.getAttribute('aria-expanded');
      botao.click();
      await el.updateComplete;
      const texto = r.querySelector('#aviso-privacidade')?.textContent?.trim();
      const aberto = botao.getAttribute('aria-expanded');
      botao.click();
      await el.updateComplete;
      return { rotulo: botao.textContent!.trim(), antes, aberto, texto, depois: botao.getAttribute('aria-expanded'), some: !r.querySelector('#aviso-privacidade') };
    });
    assert.equal(aviso.rotulo, 'Aviso de privacidade');
    assert.deepEqual([aviso.antes, aviso.aberto, aviso.depois, aviso.some], ['false', 'true', 'false', true]);
    assert.match(aviso.texto!, /^Aviso de privacidade\. Os dados que você envia/);
    assert.match(aviso.texto!, /vão só para Rafael Gualberto/);
    assert.deepEqual(erros, []);
  } finally {
    await navegador.close();
  }
});

// A ficha do imóvel como nos portais: mosaico de fotos, tela cheia com anterior e próxima, todos os números
// preenchidos (nada cortado), e "Ver imóveis" levando a uma seção que existe quando só há destaques.
const ENTRADA_FICHA = `
import './frontend/publico/pagina-publica';
const foto = (n) => ({ url: 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600"><rect width="800" height="600" fill="gray"/><text x="20" y="60" font-size="40">' + n + '</text></svg>'), legenda: null });
const pagina = {
  endereco: 'rafael', nome: 'Rafael Gualberto', creci: null, telefone: '+5561999990000', cor: '#cc0000', foto_url: null, url_formulario: 'https://x/f',
  blocos: [
    { tipo: 'destaques', ativo: true, titulo: 'Imóveis em destaque', codigos: ['IM-0001'] },
    { tipo: 'imoveis', ativo: true, titulo: 'Imóveis à venda' },
    { tipo: 'formulario', ativo: true, titulo: 'Fale comigo' },
    { tipo: 'contato', ativo: true, whatsapp: true, whatsapp_fixo: true, instagram: null },
  ],
};
const imovel = { codigo: 'IM-0001', titulo: 'Casa 4 quartos com piscina', tipo: 'casa', situacao: 'ativo', preco_c: 145000000, bairro: 'Jardim Botânico', cidade: 'Brasília', uf: 'DF',
  quartos: 4, suites: 2, banheiros: 5, vagas: 3, area_util_m2: '320.00', area_total_m2: 800, condominio_c: 95000, iptu_anual_c: 480000, descricao: 'Casa térrea.', caracteristicas: ['Piscina', 'Churrasqueira'],
  fotos: [1, 2, 3, 4, 5, 6, 7].map(foto), endereco: null };
const cartao = { codigo: 'IM-0001', titulo: imovel.titulo, tipo: 'casa', situacao: 'ativo', preco_c: imovel.preco_c, bairro: imovel.bairro, cidade: imovel.cidade, quartos: 4, area_util_m2: 320, vagas: 3, capa: null };
window.urbiVerso = { api: async (url) => (String(url).includes('/vitrine/imovel') ? { pagina, imovel } : { pagina, imoveis: [cartao] }) };
window.montar = () => { document.body.innerHTML = ''; const el = document.createElement('pc-pagina-publica'); document.body.appendChild(el); return el; };
`;

test('Ficha e página no Chromium: mosaico, tela cheia, todos os números e "Ver imóveis" com só destaques', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const pacote = await build({ stdin: { contents: ENTRADA_FICHA, resolveDir: process.cwd(), loader: 'ts' }, bundle: true, write: false, format: 'iife', target: 'es2022', tsconfig: 'tsconfig.json', logLevel: 'silent' });
  const html = `<!doctype html><html><head><meta charset="utf-8"></head><body style="margin:0"></body><script>${pacote.outputFiles[0].text}</script></html>`;
  const navegador = await pw.chromium.launch();
  try {
    for (const largura of [320, 390, 1280]) {
      const pagina = await navegador.newPage({ viewport: { width: largura, height: 844 } });
      const erros: string[] = [];
      pagina.on('pageerror', (e: Error) => erros.push(e.message));
      await pagina.route(`${ORIGEM}/**`, (r: any) => r.fulfill({ contentType: 'text/html', body: html }));
      await pagina.goto(`${ORIGEM}/portal_corretor/p?c=rafael&i=IM-0001`);
      const m = await pagina.evaluate(async () => {
        const el = (window as any).montar();
        for (let i = 0; i < 50 && !el.shadowRoot?.querySelector('.mosaico'); i++) await new Promise((ok) => setTimeout(ok, 10));
        await el.updateComplete;
        const r = el.shadowRoot as ShadowRoot;
        const vis = (x: Element) => x.getClientRects().length > 0 && getComputedStyle(x).display !== 'none';
        const numeros = [...r.querySelectorAll('.numeros-ficha li')].map((li) => [...li.children].map((c) => c.textContent!.trim()).join(' '));
        const miniaturas = [...r.querySelectorAll('.mosaico .miniatura')].filter(vis).length;
        const mais = r.querySelector('.mosaico .mais')?.textContent;
        const toquesBaixos = ([...r.querySelectorAll('.botao, button, input:not([type="checkbox"]), textarea, label.marcar')] as HTMLElement[])
          .filter((x) => !x.closest('.escondido') && vis(x) && x.getBoundingClientRect().height < 44 && !x.closest('.mosaico'))
          .map((x) => `${x.tagName.toLowerCase()}.${x.className}`);
        (r.querySelector('.mosaico .principal') as HTMLButtonElement).click();
        await el.updateComplete;
        const contador = () => r.querySelector('.tela-cheia .contador-foto')?.textContent?.trim();
        const c1 = contador();
        (r.querySelector('.tela-cheia .anterior') as HTMLButtonElement).click();
        await el.updateComplete;
        const c2 = contador();
        r.querySelector('.tela-cheia')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
        await el.updateComplete;
        const c3 = contador();
        const foco = (r.activeElement as HTMLElement | null)?.className;
        r.querySelector('.tela-cheia')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
        await el.updateComplete;
        return { numeros, miniaturas, mais, toquesBaixos, c1, c2, c3, foco, fechou: !r.querySelector('.tela-cheia'), largura: document.documentElement.scrollWidth,
          maior: Math.max(...([...r.querySelectorAll('*')] as HTMLElement[]).filter((x) => [...x.childNodes].some((n) => n.nodeType === 3 && n.textContent!.trim())).map((x) => parseFloat(getComputedStyle(x).fontSize))) };
      });
      assert.deepEqual(erros, []);
      assert.equal(m.largura, largura, `${largura} px: nada passa da borda na ficha`);
      assert.deepEqual(m.numeros, ['320 m² Área útil', '800 m² Área total', '4 Quartos', '2 Suítes', '5 Banheiros', '3 Vagas'], 'todos os números preenchidos, sem corte');
      assert.equal(m.miniaturas, largura >= 800 ? 4 : 0, 'mosaico: mais quatro fotos no computador, só a principal no celular');
      assert.equal(m.mais, '+2', 'a última miniatura conta as fotos que sobram');
      assert.deepEqual(m.toquesBaixos, [], 'todo botão e campo com 44 px');
      assert.deepEqual([m.c1, m.c2, m.c3, m.fechou], ['1 / 7', '7 / 7', '1 / 7', true], 'tela cheia: abre na 1, volta em roda, seta do teclado passa, Esc fecha');
      assert.match(m.foco ?? '', /fechar/, 'o foco vai para Fechar ao abrir');
      assert.ok(m.maior <= 36, `nenhum texto acima de 36 px (${m.maior})`);
      // Página com o único imóvel em destaque: "Ver imóveis" e o atalho levam aos destaques.
      const alvo = await pagina.evaluate(async () => {
        history.replaceState(null, '', '/portal_corretor/p?c=rafael');
        const el = (window as any).montar();
        for (let i = 0; i < 50 && !el.shadowRoot?.querySelector('#destaques'); i++) await new Promise((ok) => setTimeout(ok, 10));
        await el.updateComplete;
        const r = el.shadowRoot as ShadowRoot;
        let rolou = '';
        for (const s of r.querySelectorAll('section')) (s as HTMLElement).scrollIntoView = function () { rolou = (this as HTMLElement).id; };
        const ver = [...r.querySelectorAll('header.topo button')].find((b) => b.textContent!.trim() === 'Ver imóveis') as HTMLButtonElement | undefined;
        ver?.click();
        return { ver: !!ver, rolou, imoveis: !!r.querySelector('#imoveis') };
      });
      assert.deepEqual(alvo, { ver: true, rolou: 'destaques', imoveis: false });
      await pagina.close();
    }
  } finally {
    await navegador.close();
  }
});
