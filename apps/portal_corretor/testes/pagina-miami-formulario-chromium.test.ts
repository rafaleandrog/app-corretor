import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { build } from 'esbuild';

// Formulário com a escolha "comprar ou vender" e a confirmação na hora (R4PubForm, R4PubOk) no padrão Miami:
// as mesmas regras medidas do teste irmão (pagina-miami-chromium.test.ts). Sem Playwright, pula.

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
  endereco: 'corretor', nome: 'Corretor Exemplo', creci: '12345-DF', telefone: '+5561999990000', cor: '#cc0000', foto_url: FOTO, url_formulario: '${ORIGEM}/api/formulario',
  tema_visual: 'miami',
  blocos: [
    { tipo: 'apresentacao', ativo: true, titulo: 'Encontre o imóvel certo comigo', texto: 'Atendo no Sudoeste.' },
    { tipo: 'imoveis', ativo: true, titulo: 'Imóveis à venda' },
    { tipo: 'sobre', ativo: true, titulo: 'Sobre mim', texto: 'Corretor desde 2014.' },
    { tipo: 'bairros', ativo: true, titulo: 'Onde eu atendo', lista: ['Sudoeste', 'Lago Norte', 'Jardim Botânico', 'Guará II', 'X'.repeat(60)] },
    { tipo: 'formulario', ativo: true, titulo: 'Fale comigo' },
    { tipo: 'contato', ativo: true, whatsapp: true, whatsapp_fixo: true, instagram: 'corretor.imoveis' },
  ],
};
const casa = { codigo: 'IM-0001', titulo: 'Casa 4 quartos com piscina e área gourmet', tipo: 'casa', situacao: 'ativo', preco_c: 145000000, bairro: 'Jardim Botânico', cidade: 'Brasília', quartos: 4, area_util_m2: 320, vagas: 2, capa: null };
const lista = [casa, ...[2, 3, 4, 5, 6].map((n) => ({ ...casa, codigo: 'IM-000' + n, preco_c: 50000000 + n * 7000000 }))];
window.urbiVerso = { api: async () => ({ pagina, imoveis: lista }) };
window.montar = (largura) => {
  document.body.innerHTML = '';
  const el = document.createElement('pc-pagina-publica');
  el.previa = { pagina, imoveis: lista };
  // Com largura, monta como a prévia Celular do editor: o componente numa caixa estreita.
  if (largura) { const caixa = document.createElement('div'); caixa.style.width = largura + 'px'; caixa.appendChild(el); document.body.appendChild(caixa); }
  else document.body.appendChild(el);
  return el;
};
// Montagem real, sem previa: a página carrega pela mesma rota pública de sempre (urbiVerso.api, aqui substituído)
// e o formulário envia de verdade para pagina.url_formulario.
window.montarReal = () => {
  document.body.innerHTML = '';
  const el = document.createElement('pc-pagina-publica');
  document.body.appendChild(el);
  return el;
};
`;

// Contraste WCAG entre duas cores computadas (rgb/rgba sobre o fundo; o Chromium devolve color(srgb …) para color-mix).
const MEDIR = `
// Cor computada -> [r, g, b, alfa] (0 a 255; alfa 0 a 1), nos dois formatos: color(srgb r g b / a) e rgb(a)(r, g, b, a).
window.rgba = (c) => {
  const m = c.match(/color\\(srgb ([\\d.]+) ([\\d.]+) ([\\d.]+)(?: \\/ ([\\d.]+%?))?\\)/);
  const alfa = (v) => (v === undefined ? 1 : v.endsWith('%') ? parseFloat(v) / 100 : +v);
  if (m) return [+m[1] * 255, +m[2] * 255, +m[3] * 255, alfa(m[4])];
  const n = c.match(/rgba?\\(([\\d.]+), ([\\d.]+), ([\\d.]+)(?:, ([\\d.]+))?\\)/);
  return n ? [+n[1], +n[2], +n[3], alfa(n[4])] : null;
};
window.rgb = (c) => {
  if (Array.isArray(c)) return c.slice(0, 3);
  const v = window.rgba(c);
  return v ? v.slice(0, 3) : null;
};
// Fundo efetivo: compõe, em ordem, as camadas de fundo dos ancestrais (atravessando a raiz sombra), cada alfa sobre a
// camada de baixo, parando na primeira camada opaca. Chegou à raiz sem camada opaca: lança erro (nunca inventa preto).
window.fundoEfetivo = (x) => {
  const camadas = [];
  let opaca = false;
  for (let n = x; n && !opaca; n = n.parentElement || (n.getRootNode() && n.getRootNode().host) || null) {
    const c = getComputedStyle(n).backgroundColor;
    const v = window.rgba(c);
    if (!v) throw new Error('fundo ilegível: ' + c);
    if (v[3] > 0) { camadas.push(v); opaca = v[3] >= 1; }
  }
  if (!opaca) throw new Error('sem camada de fundo opaca até a raiz: o fundo efetivo é indefinido');
  const base = camadas.pop();
  const f = camadas.reduceRight((b, [r, g, bl, a]) => [r * a + b[0] * (1 - a), g * a + b[1] * (1 - a), bl * a + b[2] * (1 - a)], base.slice(0, 3));
  return 'rgb(' + f.join(', ') + ')';
};
window.contraste = (a, b) => {
  const l = (c) => { const [r, g, bl] = c.slice(0, 3).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * bl; };
  const [x, y] = [l(window.rgb(a)), l(window.rgb(b))].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};
`;


test('Miami no Chromium: formulário com a escolha e confirmação na hora', async (t) => {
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
      await pagina.goto(`${ORIGEM}/portal_corretor/p?c=corretor`);
      const m = await pagina.evaluate(async () => {
        const w = window as any;
        const el = w.montar();
        await el.updateComplete;
        const raiz = el.shadowRoot as ShadowRoot;
        const cs = (x: Element) => getComputedStyle(x);
        const grupo = [...raiz.querySelectorAll('#fale-comigo [role="group"] button')] as HTMLElement[];
        const antes = grupo.map((b) => b.getAttribute('aria-pressed'));
        grupo[1].click();
        await el.updateComplete;
        const depois = grupo.map((b) => b.getAttribute('aria-pressed'));
        const consentimento = !!raiz.querySelector('#fale-comigo input[name="consentimento"][required]');
        const medir = () => {
          const todos = [...raiz.querySelectorAll('#fale-comigo *')] as HTMLElement[];
          const comTexto = todos.filter((x) => [...x.childNodes].some((n) => n.nodeType === 3 && n.textContent!.trim()));
          const caixa = raiz.querySelector('#fale-comigo .caixa') as HTMLElement;
          const fora = (todos as HTMLElement[]).filter((x) => x.getClientRects().length > 0 && !x.closest('.escondido') && x.getBoundingClientRect().right > window.innerWidth + 0.5);
          return {
            maiorFonte: Math.max(...comTexto.map((x) => parseFloat(cs(x).fontSize))),
            toquesBaixos: ([...raiz.querySelectorAll('#fale-comigo .botao, #fale-comigo button, #fale-comigo input:not([type="checkbox"]), #fale-comigo textarea, #fale-comigo label.marcar')] as HTMLElement[])
              .filter((x) => !x.closest('.escondido') && x.getClientRects().length > 0 && x.getBoundingClientRect().width > 2 && x.getBoundingClientRect().height < 44)
              .map((x) => `${x.tagName.toLowerCase()}.${x.className} ${Math.round(x.getBoundingClientRect().height)}px`),
            brilhos: todos.filter((x) => cs(x).textShadow !== 'none').length,
            // Todo texto, botões inclusive, contra o fundo efetivo do próprio elemento.
            leitura: Math.min(...comTexto.map((x) => w.contraste(cs(x).color, w.fundoEfetivo(x)))),
            botoesMedidos: comTexto.filter((x) => x.closest('.botao') || x.matches('button, .botao')).map((x) => x.textContent!.trim()),
            fundoEscuro: w.contraste(w.fundoEfetivo(caixa), 'rgb(0, 0, 0)') < 1.3 && w.contraste(w.fundoEfetivo(el), 'rgb(0, 0, 0)') < 1.3,
            largura: document.documentElement.scrollWidth,
            passaDaBorda: fora.map((x) => `${x.tagName.toLowerCase()}.${x.className}`),
          };
        };
        const form = medir();
        el.confirmacao = { nome: 'Fernanda' };
        await el.updateComplete;
        const caixa = raiz.querySelector('#fale-comigo .confirmacao') as HTMLElement;
        return { antes, depois, consentimento, form, titulo: caixa?.querySelector('h2')?.textContent, botoes: [...caixa.querySelectorAll('.botao')].map((b) => b.textContent!.trim()), conf: medir() };
      });
      assert.deepEqual(erros, []);
      assert.deepEqual(m.antes, ['true', 'false'], 'abre em "Quero comprar"');
      assert.deepEqual(m.depois, ['false', 'true'], 'tocar em "Quero vender" troca a escolha');
      assert.ok(m.consentimento, 'a caixa de autorização continua obrigatória');
      assert.equal(m.titulo, 'Recebemos o seu contato, Fernanda');
      assert.deepEqual(m.botoes, ['Falar agora no WhatsApp', 'Ver outros imóveis']);
      for (const [nome, x] of [['formulário', m.form], ['confirmação', m.conf]] as const) {
        assert.ok(x.maiorFonte <= 36, `${nome}: nenhum texto acima de 36 px (${x.maiorFonte})`);
        assert.deepEqual(x.toquesBaixos, [], `${nome}: toque de 44 px`);
        assert.equal(x.brilhos, 0, `${nome}: o único brilho é o do nome, na capa`);
        assert.ok(x.leitura >= 4.5, `${nome}: contraste ≥ 4,5:1, botões inclusive (${x.leitura.toFixed(2)})`);
        assert.ok(x.fundoEscuro, `${nome}: fundo escuro`);
        assert.equal(x.largura, largura, `${largura} px, ${nome}: nada passa da borda`);
        assert.deepEqual(x.passaDaBorda, [], `${largura} px, ${nome}: nenhum elemento passa da borda`);
      }
      assert.deepEqual(m.form.botoesMedidos, ['Quero comprar', 'Quero vender', 'Enviar'], 'formulário: o texto dos botões entra no contraste');
      assert.deepEqual(m.conf.botoesMedidos, ['Falar agora no WhatsApp', 'Ver outros imóveis'], 'confirmação: o texto dos botões entra no contraste');
      await pagina.close();
    }
  } finally {
    await navegador.close();
  }
});

test('Miami no Chromium: envio real do formulário (sem prévia), confirmação e erro', async (t) => {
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
      const posts: any[] = [];
      let status = 200;
      await pagina.route(`${ORIGEM}/**`, (r: any) => r.fulfill({ contentType: 'text/html', body: html }));
      await pagina.route(`${ORIGEM}/api/formulario`, (r: any) => {
        posts.push(r.request().postDataJSON());
        const ok = status < 300;
        return r.fulfill({ status, contentType: 'application/json', body: JSON.stringify(ok ? { ok: true } : status === 422 ? { mensagem: 'Telefone inválido', detalhes: ['Confira o telefone.'] } : {}) });
      });
      await pagina.goto(`${ORIGEM}/portal_corretor/p?c=corretor`);
      await pagina.evaluate(() => (window as any).montarReal());
      const f = '#fale-comigo';
      await pagina.waitForSelector(`${f} form`);
      const pressionado = (nome: string) => pagina.getAttribute(`${f} [role="group"] button:has-text("${nome}")`, 'aria-pressed');
      assert.equal(await pagina.evaluate(() => (document.querySelector('pc-pagina-publica') as any).previa), null, 'montada sem prévia');

      await pagina.click(`${f} [role="group"] button:has-text("Quero vender")`);
      assert.equal(await pressionado('Quero vender'), 'true');
      await pagina.fill(`${f} input[name="nome"]`, 'Fernanda Souza');
      await pagina.fill(`${f} input[name="telefone"]`, '(61) 99999-0000');

      // (d) sem a caixa de consentimento marcada o navegador barra: nenhum POST.
      await pagina.click(`${f} button[type="submit"]`);
      await pagina.waitForTimeout(300);
      assert.equal(posts.length, 0, 'sem consentimento nenhum POST sai');
      assert.ok(await pagina.isVisible(`${f} form`), 'sem consentimento o formulário fica');

      // (c) resposta 422 e depois 500: o formulário permanece, a mensagem de erro aparece, sem confirmação.
      await pagina.check(`${f} input[name="consentimento"]`);
      for (const [codigo, texto] of [[422, 'Confira o telefone.'], [500, 'Não foi possível enviar agora. Tente de novo em instantes.']] as const) {
        status = codigo;
        const antes: number = posts.length;
        await pagina.click(`${f} button[type="submit"]`);
        await pagina.waitForSelector(`${f} .aviso.erro`);
        assert.equal(posts.length, antes + 1, `${codigo}: um POST`);
        assert.equal((await pagina.textContent(`${f} .aviso.erro`))!.trim(), texto, `${codigo}: mensagem de erro`);
        assert.ok(await pagina.isVisible(`${f} form`), `${codigo}: o formulário permanece`);
        assert.equal(await pagina.locator(`${f} .confirmacao`).count(), 0, `${codigo}: sem confirmação`);
        assert.equal(await pressionado('Quero vender'), 'true', `${codigo}: a escolha é mantida`);
      }

      // (a) o corpo do POST e (b) a confirmação com 2xx.
      status = 200;
      await pagina.click(`${f} button[type="submit"]`);
      await pagina.waitForSelector(`${f} .confirmacao`);
      assert.equal(posts.length, 3);
      const corpo = posts[2];
      assert.equal(corpo.assunto, 'vender');
      assert.equal(corpo.consentimento, true);
      assert.equal(corpo.nome, 'Fernanda Souza');
      assert.equal(corpo.telefone, '(61) 99999-0000');
      assert.equal((await pagina.textContent(`${f} .confirmacao h2`))!.trim(), 'Recebemos o seu contato, Fernanda');
      assert.equal(await pagina.locator(`${f} form`).count(), 0, 'a confirmação ocupa o lugar do formulário');

      // (e) depois do sucesso o assunto volta a "comprar".
      await pagina.click(`${f} .confirmacao button:has-text("Ver outros imóveis")`);
      await pagina.waitForSelector(`${f} form`);
      assert.equal(await pressionado('Quero comprar'), 'true', 'o assunto volta a "comprar"');
      assert.equal(await pressionado('Quero vender'), 'false');
      assert.deepEqual(erros, []);
      await pagina.close();
    }
  } finally {
    await navegador.close();
  }
});
