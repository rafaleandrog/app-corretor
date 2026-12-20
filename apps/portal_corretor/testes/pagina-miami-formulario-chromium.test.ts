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
  endereco: 'rafael', nome: 'Rafael Gualberto', creci: '12345-DF', telefone: '+5561999990000', cor: '#cc0000', foto_url: FOTO, url_formulario: 'https://x/f',
  tema_visual: 'miami',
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
window.montar = (largura) => {
  document.body.innerHTML = '';
  const el = document.createElement('pc-pagina-publica');
  el.previa = { pagina, imoveis: lista };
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
      await pagina.goto(`${ORIGEM}/portal_corretor/p?c=rafael`);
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
          return {
            maiorFonte: Math.max(...comTexto.map((x) => parseFloat(cs(x).fontSize))),
            toquesBaixos: ([...raiz.querySelectorAll('#fale-comigo .botao, #fale-comigo button, #fale-comigo input:not([type="checkbox"]), #fale-comigo textarea, #fale-comigo label.marcar')] as HTMLElement[])
              .filter((x) => !x.closest('.escondido') && x.getClientRects().length > 0 && x.getBoundingClientRect().width > 2 && x.getBoundingClientRect().height < 44)
              .map((x) => `${x.tagName.toLowerCase()}.${x.className} ${Math.round(x.getBoundingClientRect().height)}px`),
            brilhos: todos.filter((x) => cs(x).textShadow !== 'none').length,
            leitura: Math.min(...comTexto.filter((x) => !x.closest('.botao')).map((x) => w.contraste(cs(x).color, cs(raiz.querySelector('#fale-comigo .caixa')!).backgroundColor))),
          };
        };
        const form = medir();
        el.confirmacao = { nome: 'Fernanda' };
        await el.updateComplete;
        const caixa = raiz.querySelector('#fale-comigo .confirmacao') as HTMLElement;
        return { antes, depois, consentimento, form, titulo: caixa?.querySelector('h2')?.textContent, botoes: [...caixa.querySelectorAll('.botao')].map((b) => b.textContent!.trim()), conf: medir(), largura: document.documentElement.scrollWidth };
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
        assert.ok(x.leitura >= 4.5, `${nome}: contraste ≥ 4,5:1 (${x.leitura.toFixed(2)})`);
      }
      assert.equal(m.largura, largura, `${largura} px: nada passa da borda`);
      await pagina.close();
    }
  } finally {
    await navegador.close();
  }
});
