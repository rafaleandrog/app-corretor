import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ORIGEM, montar, playwright } from './apoio-app-chromium';

// #502: o toque num botão da linha do "Para você" não pode virar também o toque na linha. O SDK só publica os
// tipos dos primitivos, então a lista e o botão daqui seguem o contrato de `ui-componentes-conteudo.md`:
// `urbi-lista clicavel` desenha cada item num `.item` focável (`role="button"`) que emite `urbi:lista-click` no
// clique e, no Enter/Espaço, só quando o foco é o próprio item; `urbi-botao href` é um `<a>` de verdade que
// navega por dentro da app. Os testes que despacham o evento à mão não veem o caminho do clique.

const PRIMITIVOS = `
customElements.define('urbi-lista', class extends HTMLElement {
  constructor() { super(); this.attachShadow({ mode: 'open' }); }
  set itens(v) { this._i = v; this.desenhar(); }
  get itens() { return this._i; }
  set render_item(f) { this._f = f; this.desenhar(); }
  connectedCallback() { this.desenhar(); }
  desenhar() {
    if (!this._f || !window.lit) return;
    const clicavel = this.hasAttribute('clicavel');
    this.shadowRoot.replaceChildren(...(this._i ?? []).map((item, indice) => {
      const caixa = document.createElement('div');
      caixa.className = 'item';
      window.lit(this._f(item, indice), caixa);
      if (!clicavel) return caixa;
      caixa.tabIndex = 0;
      caixa.setAttribute('role', 'button');
      const emitir = () => this.dispatchEvent(new CustomEvent('urbi:lista-click', { detail: { item, indice } }));
      caixa.addEventListener('click', emitir);
      caixa.addEventListener('keydown', (e) => { if (e.target === caixa && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); emitir(); } });
      return caixa;
    }));
  }
});
customElements.define('urbi-botao', class extends HTMLElement {
  connectedCallback() {
    if (this.shadowRoot) return;
    const raiz = this.attachShadow({ mode: 'open' });
    const href = this.getAttribute('href');
    const dentro = document.createElement(href ? 'a' : 'button');
    if (href) {
      dentro.href = href;
      dentro.addEventListener('click', (e) => { e.preventDefault(); window.urbiVerso.navegarSub(href.replace('/portal_corretor', '')); });
    }
    dentro.append(document.createElement('slot'));
    raiz.append(dentro);
  }
});
// A fila do Início e a ficha do cliente 7, com abordagem (é o que faz o \`?sugerir=1\` pedir a mensagem).
let shell;
Object.defineProperty(window, 'urbiVerso', {
  get: () => shell,
  set: (v) => {
    const api = v.api;
    // O shell de verdade também acorda a app no popstate, que é por onde \`irParaComQuery\` (o toque na linha) navega.
    shell = { ...v, escutarRota: (cb) => {
      const aoVoltar = () => cb(v.subRota());
      window.addEventListener('popstate', aoVoltar);
      const soltar = v.escutarRota(cb);
      return () => (window.removeEventListener('popstate', aoVoltar), soltar());
    }, api: async (rota, opcoes) => {
      const resposta = await api(rota, opcoes);
      const caminho = rota.split('?')[0];
      if (caminho === '/inicio') return { ...resposta, agenda_hoje: [], fila: [{ tipo: 'quente_sem_resposta', contato_id: 7, contato_nome: 'Ana Ribeiro', temperatura: 'quente', quando: new Date().toISOString(), texto: 'Ligar' }] };
      if (caminho === '/contatos/7') return {
        contato: { id: 7, nome: 'Ana Ribeiro', temperatura: 'quente', papeis: 'comprador' }, negocios: [], atividades: [], visitas: [], linha_do_tempo: [], classificacoes: [], estado: 'proposta',
        abordagem: { abordagem: 'Retomar a conversa', vence_em: null, vencida: false },
      };
      if (caminho === '/contatos/7/mensagem-sugerida') return { mensagem: 'Oi, Ana!', ia: false };
      return resposta;
    } };
  },
});
`;

const COMPUTADOR = {};
const CELULAR = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true };

function tela(nome: string, opcoes: Record<string, unknown>, corpo: (pagina: any) => Promise<void>) {
  test(nome, async (t) => {
    const pw = playwright();
    if (!pw) return t.skip('Playwright não instalado neste ambiente');
    const { navegador, pagina, erros } = await montar(pw, opcoes);
    try {
      await pagina.addInitScript(PRIMITIVOS);
      await pagina.goto(`${ORIGEM}/portal_corretor/`);
      await pagina.getByRole('link', { name: 'Fazer agora' }).waitFor();
      await corpo(pagina);
      assert.deepEqual(erros, []);
    } finally {
      await navegador.close();
    }
  });
}

const chamadas = (pagina: any) => pagina.evaluate(() => (window as any).chamadas.map((c: string) => c.split(' @')[0]));
const endereco = (pagina: any) => pagina.evaluate(() => location.pathname + location.search);
const botao = (pagina: any) => pagina.getByRole('link', { name: 'Fazer agora' });
/** `navegou` só registra `navegarSub`; o toque na linha (defeito da #502) abre `?item=` por `irParaComQuery`,
 *  fora dele: quem o acusa é a asserção de `listaClicada` igual a 0. */
const vigiar = (pagina: any) => pagina.evaluate(() => {
  const w = window as any;
  w.navegou = [];
  const navegar = w.urbiVerso.navegarSub;
  w.urbiVerso.navegarSub = (s: string) => (w.navegou.push(s), navegar(s));
  w.listaClicada = 0;
  w.achar('urbi-lista[clicavel]').addEventListener('urbi:lista-click', () => w.listaClicada++);
});

for (const [gesto, opcoes, acionar] of [
  ['mouse', COMPUTADOR, (p: any) => botao(p).click()],
  ['teclado', COMPUTADOR, async (p: any) => { await botao(p).focus(); await p.keyboard.press('Enter'); }],
  ['toque', CELULAR, (p: any) => botao(p).tap()],
] as const) {
  tela(`Fazer agora por ${gesto}: só a ficha com a mensagem sugerida, sem o toque na linha`, opcoes, async (pagina) => {
    await vigiar(pagina);
    await acionar(pagina);
    await pagina.waitForFunction(() => (window as any).chamadas.some((c: string) => c.includes('/contatos/7/mensagem-sugerida')));
    assert.deepEqual(await pagina.evaluate(() => [(window as any).navegou, (window as any).listaClicada]), [['/clientes/7?sugerir=1'], 0]);
    assert.equal(await endereco(pagina), '/portal_corretor/clientes?item=7', 'a ficha gasta o ?sugerir=1 depois de ler');
  });
}

tela('o ⋯ da linha não abre a ficha, nem pelo mouse nem pelo teclado', COMPUTADOR, async (pagina) => {
  await vigiar(pagina);
  const mais = pagina.getByRole('button', { name: /Ana Ribeiro/ }).locator('urbi-botao[title="Mais"] button');
  await mais.click();
  await mais.press('Enter');
  await mais.press('Space');
  assert.deepEqual(await pagina.evaluate(() => [(window as any).navegou, (window as any).listaClicada]), [[], 0]);
  assert.equal(await endereco(pagina), '/portal_corretor/');
});

for (const [gesto, acionar] of [
  ['clique', (p: any) => p.getByText('Ana Ribeiro', { exact: true }).click()],
  ['Enter', (p: any) => p.getByRole('button', { name: /Ana Ribeiro/ }).press('Enter')],
] as const) {
  tela(`o resto da linha continua abrindo a ficha, por ${gesto}, sem pedir mensagem`, COMPUTADOR, async (pagina) => {
    await acionar(pagina);
    await pagina.waitForFunction(() => location.search === '?item=7' && (window as any).chamadas.some((c: string) => c.startsWith('GET /contatos/7 ')));
    await pagina.waitForTimeout(200);
    assert.ok(!(await chamadas(pagina)).some((c: string) => c.includes('mensagem-sugerida')));
  });
}
