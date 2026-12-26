import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { build } from 'esbuild';

// Regras prontas (Ajustes › Funil): enquanto uma regra grava, os controles de TODAS as regras ficam
// desabilitados, para nenhuma mudança ficar na tela sem ser gravada. Sem Playwright instalado, pula.

function playwright(): any {
  try {
    return createRequire(import.meta.url)('playwright');
  } catch {
    return null;
  }
}

const ORIGEM = 'https://app.exemplo';

const ENTRADA = `
import './frontend/telas/regras-prontas';
window.puts = [];
window.liberar = null;
if (location.hash === '#primitivos') {
  // Primitivos de mentira com o contrato do SDK: \`checked\` e \`valor\` são propriedades que o corretor muda;
  // o atributo \`checked\` só vale como valor inicial (como num elemento Lit comum).
  class Toggle extends HTMLElement { static observedAttributes = ['checked']; checked = false; attributeChangedCallback(n, a, v) { this.checked = v !== null; } }
  class Numero extends HTMLElement { valor = null; }
  customElements.define('urbi-toggle', Toggle);
  customElements.define('urbi-input-numero', Numero);
}
const regra = (chave, unidade) => ({ chave, titulo: chave, descricao: 'd', ativa: true, dias: unidade ? 3 : null, dias_min: 1, dias_max: 30, unidade, ultimo_disparo_em: null, disparos_30d: 0 });
window.urbiVerso = {
  contexto: () => ({ conta: { resolucao: 'escopado', contas: [{ id: 100, nome: 'A' }], contaEscrita: 100 } }),
  alertar: async () => {},
  api: async (rota, op) => {
    if (op?.method === 'PUT') {
      window.puts.push(rota);
      if (window.falhar) throw new Error('falhou');
      await new Promise((r) => (window.liberar = r));
      const chave = rota.split('/').pop();
      return { ...regra(chave, chave === 'visita_lembrete' ? 'horas' : 'dias'), ativa: JSON.parse(op.body).ativa };
    }
    // #visita (#319): a "Visita marcada" e a "Sem resposta" desligadas.
    if (location.hash === '#visita') return { regras: [{ ...regra('visita_lembrete', 'horas'), ativa: false, dias: 24 }, { ...regra('sem_resposta', 'dias'), ativa: false }] };
    return { regras: [regra('a', 'dias'), regra('b', 'horas')] };
  },
};
document.getElementById('raiz').appendChild(document.createElement('pc-regras-prontas'));
`;

test('Regras prontas no Chromium: durante uma gravação todos os controles ficam desabilitados', async (t) => {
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
  const html = `<!doctype html><html><head><meta charset="utf-8"></head><body><div id="raiz"></div><script>${pacote.outputFiles[0].text}</script></body></html>`;
  const navegador = await pw.chromium.launch();
  try {
    const pagina = await navegador.newPage();
    const erros: string[] = [];
    pagina.on('pageerror', (e: Error) => erros.push(e.message));
    await pagina.route(`${ORIGEM}/**`, (r: any) => r.fulfill({ contentType: 'text/html', body: html }));
    await pagina.goto(`${ORIGEM}/`);
    await pagina.waitForTimeout(100);
    const estado = () =>
      pagina.evaluate(() => {
        const raiz = document.querySelector('pc-regras-prontas')!.shadowRoot ?? document.querySelector('pc-regras-prontas')!;
        const toggles = [...raiz.querySelectorAll('urbi-toggle')].map((x) => x.hasAttribute('disabled'));
        const numeros = [...raiz.querySelectorAll('urbi-input-numero')].map((x) => x.hasAttribute('desabilitado'));
        return { toggles, numeros, puts: (window as any).puts.length };
      });
    assert.deepEqual(await estado(), { toggles: [false, false], numeros: [false, false], puts: 0 });
    // Muda a regra a; antes da resposta, os controles da regra b já estão desabilitados.
    await pagina.evaluate(() => {
      const el = document.querySelector('pc-regras-prontas')!;
      const t = (el.shadowRoot ?? el).querySelectorAll('urbi-toggle')[0];
      t.dispatchEvent(new CustomEvent('urbi-toggle:change', { detail: false, bubbles: true }));
    });
    await pagina.waitForTimeout(50);
    assert.deepEqual(await estado(), { toggles: [true, true], numeros: [true, true], puts: 1 });
    await pagina.evaluate(() => (window as any).liberar());
    await pagina.waitForTimeout(80);
    assert.deepEqual(await estado(), { toggles: [false, false], numeros: [false, false], puts: 1 });
    assert.deepEqual(erros, []);
  } finally {
    await navegador.close();
  }
});

test('Regras prontas no Chromium: PUT que falha devolve ao interruptor e ao número o valor gravado', async (t) => {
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
  const html = `<!doctype html><html><head><meta charset="utf-8"></head><body><div id="raiz"></div><script>${pacote.outputFiles[0].text}</script></body></html>`;
  const navegador = await pw.chromium.launch();
  try {
    const pagina = await navegador.newPage();
    const erros: string[] = [];
    pagina.on('pageerror', (e: Error) => erros.push(e.message));
    await pagina.route(`${ORIGEM}/**`, (r: any) => r.fulfill({ contentType: 'text/html', body: html }));
    await pagina.goto(`${ORIGEM}/#primitivos`);
    await pagina.waitForTimeout(100);
    // O que os primitivos EXIBEM (propriedades), regra a (toggle 0, número 0).
    const exibido = () =>
      pagina.evaluate(() => {
        const raiz = document.querySelector('pc-regras-prontas')!.shadowRoot ?? document.querySelector('pc-regras-prontas')!;
        return {
          toggle: (raiz.querySelectorAll('urbi-toggle')[0] as any).checked,
          numero: (raiz.querySelectorAll('urbi-input-numero')[0] as any).valor,
          puts: (window as any).puts.length,
        };
      });
    assert.deepEqual(await exibido(), { toggle: true, numero: 3, puts: 0 });
    await pagina.evaluate(() => {
      (window as any).falhar = true;
      const raiz = document.querySelector('pc-regras-prontas')!.shadowRoot ?? document.querySelector('pc-regras-prontas')!;
      // O corretor desliga o interruptor: o primitivo muda o próprio estado e emite o evento.
      const t: any = raiz.querySelectorAll('urbi-toggle')[0];
      t.checked = false;
      t.dispatchEvent(new CustomEvent('urbi-toggle:change', { detail: false, bubbles: true }));
    });
    await pagina.waitForTimeout(100);
    assert.deepEqual(await exibido(), { toggle: true, numero: 3, puts: 1 });
    await pagina.evaluate(() => {
      const raiz = document.querySelector('pc-regras-prontas')!.shadowRoot ?? document.querySelector('pc-regras-prontas')!;
      const n: any = raiz.querySelectorAll('urbi-input-numero')[0];
      n.valor = 7;
      n.dispatchEvent(new CustomEvent('urbi:input-numero-change', { detail: { valor: 7 }, bubbles: true }));
      n.dispatchEvent(new FocusEvent('focusout', { bubbles: true })); // sair do campo é o que grava
    });
    await pagina.waitForTimeout(100);
    assert.deepEqual(await exibido(), { toggle: true, numero: 3, puts: 2 });
    // Campo esvaziado: nada é gravado e o campo volta ao número gravado ao sair.
    await pagina.evaluate(() => {
      const raiz = document.querySelector('pc-regras-prontas')!.shadowRoot ?? document.querySelector('pc-regras-prontas')!;
      const n: any = raiz.querySelectorAll('urbi-input-numero')[0];
      n.valor = null;
      n.dispatchEvent(new CustomEvent('urbi:input-numero-change', { detail: { valor: null }, bubbles: true }));
      n.dispatchEvent(new FocusEvent('focusout', { bubbles: true })); // sair do campo é o que grava
    });
    await pagina.waitForTimeout(50);
    assert.deepEqual(await exibido(), { toggle: true, numero: 3, puts: 2 });
    assert.deepEqual(erros, []);
  } finally {
    await navegador.close();
  }
});

test('Regras prontas no Chromium (#319): com a Visita marcada desligada, o campo de horas fica desabilitado; ligada, volta', async (t) => {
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
  const html = `<!doctype html><html><head><meta charset="utf-8"></head><body><div id="raiz"></div><script>${pacote.outputFiles[0].text}</script></body></html>`;
  const navegador = await pw.chromium.launch();
  try {
    const pagina = await navegador.newPage();
    const erros: string[] = [];
    pagina.on('pageerror', (e: Error) => erros.push(e.message));
    await pagina.route(`${ORIGEM}/**`, (r: any) => r.fulfill({ contentType: 'text/html', body: html }));
    await pagina.goto(`${ORIGEM}/#visita`);
    await pagina.waitForTimeout(100);
    const numeros = () =>
      pagina.evaluate(() => {
        const raiz = document.querySelector('pc-regras-prontas')!.shadowRoot ?? document.querySelector('pc-regras-prontas')!;
        return [...raiz.querySelectorAll('urbi-input-numero')].map((x) => [x.getAttribute('label'), x.hasAttribute('desabilitado')]);
      });
    // Só a visita tem o campo travado: a "Sem resposta" desligada guarda os dias e continua editável.
    assert.deepEqual(await numeros(), [['Horas antes', true], ['Dias', false]]);
    // Liga a visita: com a resposta gravada, o campo de horas volta a editar.
    await pagina.evaluate(() => {
      const el = document.querySelector('pc-regras-prontas')!;
      const tg = (el.shadowRoot ?? el).querySelectorAll('urbi-toggle')[0];
      tg.dispatchEvent(new CustomEvent('urbi-toggle:change', { detail: true, bubbles: true }));
    });
    await pagina.waitForTimeout(50);
    await pagina.evaluate(() => (window as any).liberar());
    await pagina.waitForTimeout(80);
    assert.deepEqual(await numeros(), [['Horas antes', false], ['Dias', false]], 'religada, as horas voltam a editar');
    assert.deepEqual(erros, []);
  } finally {
    await navegador.close();
  }
});

// O número (dias ou horas) com teclado e mouse de verdade. O campo de mentira imita o `urbi-input-numero` real medido
// no Chromium: `<input>` na sombra, `urbi:input-numero-change` ANTES do `input` nativo, `change` nativo que não sai da
// sombra e `desabilitado` que tira o foco. O servidor de mentira guarda o que recebe e responde em 80 ms.
const ENTRADA_REAL = `
import './frontend/telas/regras-prontas';
class Toggle extends HTMLElement {
  static observedAttributes = ['disabled'];
  _c = false;
  constructor() {
    super();
    this.attachShadow({ mode: 'open' }).innerHTML = '<button>chave</button>';
    this.b = this.shadowRoot.querySelector('button');
    this.b.addEventListener('click', () => { this._c = !this._c; this.dispatchEvent(new CustomEvent('urbi-toggle:change', { detail: this._c, bubbles: true, composed: true })); });
  }
  get checked() { return this._c; } set checked(v) { this._c = v; }
  attributeChangedCallback(n, a, v) { this.b.disabled = v !== null; }
}
class Numero extends HTMLElement {
  static observedAttributes = ['desabilitado'];
  constructor() {
    super();
    this.attachShadow({ mode: 'open' }).innerHTML = '<input type="number">';
    this.i = this.shadowRoot.querySelector('input');
    this.i.addEventListener('input', () => this.dispatchEvent(new CustomEvent('urbi:input-numero-change', { detail: { valor: this.valor }, bubbles: true, composed: true })), true);
  }
  get valor() { return this.i.value === '' ? null : Number(this.i.value); } set valor(v) { this.i.value = v === null ? '' : String(v); }
  attributeChangedCallback(n, a, v) { if (v !== null) this.i.blur(); this.i.disabled = v !== null; }
}
customElements.define('urbi-toggle', Toggle);
customElements.define('urbi-input-numero', Numero);
const regra = (chave) => ({ chave, titulo: chave, descricao: 'd', ativa: true, dias: 3, dias_min: 1, dias_max: 90, unidade: 'dias', ultimo_disparo_em: null, disparos_30d: 0 });
window.banco = { a: regra('a'), b: regra('b') };
window.puts = [];
window.alertas = 0;
window.falhar = '';
window.conta = 100;
window.urbiVerso = {
  contexto: () => ({ conta: { resolucao: 'escopado', contas: [{ id: window.conta, nome: 'A' }], contaEscrita: window.conta } }),
  alertar: async () => { window.alertas++; },
  api: async (rota, op) => {
    if (op?.method !== 'PUT') return { regras: Object.values(window.banco).map((r) => ({ ...r })) };
    const chave = rota.split('/').pop();
    window.puts.push(chave + ' ' + op.body);
    await new Promise((r) => setTimeout(r, 80));
    if (window.falhar === chave) throw new Error('falhou');
    Object.assign(window.banco[chave], JSON.parse(op.body));
    return { ...window.banco[chave] };
  },
};
document.getElementById('raiz').appendChild(document.createElement('pc-regras-prontas'));
`;

test('Regras prontas no Chromium: o número grava inteiro ao sair do campo ou no Enter, sem travar nem perder nada', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const pacote = await build({
    stdin: { contents: ENTRADA_REAL, resolveDir: process.cwd(), loader: 'js' },
    bundle: true,
    write: false,
    format: 'iife',
    target: 'es2022',
    tsconfig: 'tsconfig.json',
    logLevel: 'silent',
  });
  const html = `<!doctype html><html><head><meta charset="utf-8"></head><body><div id="raiz"></div><p id="fora">fora</p><script>${pacote.outputFiles[0].text}</script></body></html>`;
  const navegador = await pw.chromium.launch();
  const caso = (nome: string, passos: (c: any) => Promise<void>) =>
    t.test(nome, async () => {
      const pagina = await navegador.newPage({ viewport: { width: 1100, height: 800 } });
      try {
        const erros: string[] = [];
        pagina.on('pageerror', (e: Error) => erros.push(e.message));
        await pagina.route(`${ORIGEM}/**`, (r: any) => r.fulfill({ contentType: 'text/html', body: html }));
        await pagina.goto(`${ORIGEM}/`);
        const campo = (i: number) => pagina.locator('urbi-input-numero input').nth(i);
        await campo(1).waitFor();
        await passos({
          pagina,
          campo,
          /** Entra no campo com o número todo selecionado: a primeira tecla substitui. */
          entrar: async (i: number) => { await campo(i).click(); await pagina.keyboard.press('Control+A'); },
          digitar: (texto: string) => pagina.keyboard.type(texto, { delay: 30 }),
          clicar: async (alvo: any) => {
            const c = await alvo.boundingBox();
            await pagina.mouse.move(c.x + c.width / 2, c.y + c.height / 2);
            await pagina.mouse.down();
            await pagina.waitForTimeout(40);
            await pagina.mouse.up();
          },
          chave: (i: number) => pagina.locator('urbi-toggle button').nth(i),
          puts: () => pagina.evaluate(() => (window as any).puts),
          alertas: () => pagina.evaluate(() => (window as any).alertas),
          valores: async () => [await campo(0).inputValue(), await campo(1).inputValue()],
          assentar: () => pagina.waitForTimeout(400),
        });
        assert.deepEqual(erros, []);
      } finally {
        await pagina.close();
      }
    });
  try {
    await caso('digitar 48 e Enter, e depois sair, grava 48 uma vez', async (c) => {
      await c.entrar(0);
      await c.digitar('48');
      await c.pagina.waitForTimeout(120);
      assert.deepEqual(await c.puts(), [], 'digitar não grava');
      await c.pagina.keyboard.press('Enter');
      await c.clicar(c.pagina.locator('#fora'));
      await c.assentar();
      assert.deepEqual(await c.puts(), ['a {"dias":48}']);
      assert.deepEqual(await c.valores(), ['48', '3']);
    });
    await caso('digitar 48 e sair grava 48; o mesmo número de novo não grava', async (c) => {
      for (let i = 0; i < 2; i++) {
        await c.entrar(0);
        await c.digitar('48');
        await c.clicar(c.pagina.locator('#fora'));
        await c.assentar();
      }
      assert.deepEqual(await c.puts(), ['a {"dias":48}']);
    });
    await caso('a seta grava na hora, sem tirar o foco', async (c) => {
      await c.entrar(0);
      await c.pagina.keyboard.press('ArrowUp');
      await c.assentar();
      assert.deepEqual(await c.puts(), ['a {"dias":4}']);
      await c.pagina.keyboard.press('ArrowUp');
      await c.assentar();
      assert.deepEqual(await c.puts(), ['a {"dias":4}', 'a {"dias":5}']);
    });
    for (const i of [0, 1]) {
      await caso(`digitar 21 e clicar no liga/desliga da ${i ? 'outra' : 'mesma'} regra grava os dois, na ordem`, async (c) => {
        await c.entrar(0);
        await c.digitar('21');
        await c.clicar(c.chave(i));
        await c.pagina.waitForTimeout(20);
        assert.equal(await c.chave(1).isDisabled(), true, 'o liga/desliga na fila desabilita os controles');
        await c.assentar();
        assert.deepEqual(await c.puts(), ['a {"dias":21}', `${'ab'[i]} {"ativa":false}`]);
        assert.deepEqual(await c.valores(), ['21', '3']);
        assert.equal(await c.chave(1).isDisabled(), false);
      });
    }
    await caso('digitar em A e seguir para B digitando: a gravação de A não apaga nem trava B', async (c) => {
      await c.entrar(0);
      await c.digitar('21');
      await c.entrar(1);
      await c.pagina.keyboard.type('15', { delay: 150 });
      assert.deepEqual(await c.puts(), ['a {"dias":21}']);
      assert.deepEqual(await c.valores(), ['21', '15']);
      await c.pagina.keyboard.press('Enter');
      await c.assentar();
      assert.deepEqual(await c.puts(), ['a {"dias":21}', 'b {"dias":15}']);
    });
    await caso('falha em A: um alerta, A volta ao gravado e o digitado em B fica', async (c) => {
      await c.pagina.evaluate(() => { (window as any).falhar = 'a'; });
      await c.entrar(0);
      await c.digitar('48');
      await c.pagina.keyboard.press('Enter');
      await c.entrar(1);
      await c.digitar('15');
      await c.assentar();
      assert.equal(await c.alertas(), 1);
      assert.deepEqual(await c.valores(), ['3', '15']);
      assert.deepEqual(await c.puts(), ['a {"dias":48}']);
      await c.pagina.keyboard.press('Enter');
      await c.assentar();
      assert.deepEqual(await c.puts(), ['a {"dias":48}', 'b {"dias":15}']);
    });
    await caso('campo esvaziado não grava e volta ao gravado ao sair', async (c) => {
      await c.entrar(0);
      await c.pagina.keyboard.press('Backspace');
      assert.deepEqual(await c.valores(), ['', '3']);
      await c.clicar(c.pagina.locator('#fora'));
      await c.assentar();
      assert.deepEqual(await c.valores(), ['3', '3']);
      assert.deepEqual(await c.puts(), []);
    });
    await caso('girar o tablet com número digitado grava uma vez e mantém o número', async (c) => {
      await c.entrar(0);
      await c.digitar('48');
      await c.pagina.setViewportSize({ width: 800, height: 1100 });
      await c.assentar();
      assert.deepEqual(await c.puts(), ['a {"dias":48}']);
      assert.deepEqual(await c.valores(), ['48', '3']);
    });
    await caso('sair da tela com número digitado grava uma vez, e a falha ainda avisa', async (c) => {
      await c.pagina.evaluate(() => { (window as any).falhar = 'a'; });
      await c.entrar(0);
      await c.digitar('48');
      await c.pagina.evaluate(() => document.querySelector('pc-regras-prontas')!.remove());
      await c.assentar();
      assert.deepEqual(await c.puts(), ['a {"dias":48}']);
      assert.equal(await c.alertas(), 1);
    });
    await caso('conta trocada: o número digitado não vai para a conta nova', async (c) => {
      await c.entrar(0);
      await c.digitar('48');
      await c.pagina.evaluate(() => {
        (window as any).conta = 200;
        document.querySelector('pc-regras-prontas')!.remove();
      });
      await c.assentar();
      assert.deepEqual(await c.puts(), []);
      assert.equal(await c.alertas(), 0);
    });
  } finally {
    await navegador.close();
  }
});
