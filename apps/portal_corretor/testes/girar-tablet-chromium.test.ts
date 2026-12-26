import { test } from 'node:test';
import assert from 'node:assert/strict';
import { montar, ORIGEM, playwright } from './apoio-app-chromium';

// Cruzar os 900 px de largura (girar um tablet) com o app inteiro montado (#505, T3-02): o que está digitado, o foco
// e a própria tela continuam, porque a moldura troca só o arranjo das colunas. E a conta trocada em outra aba do
// navegador: a tela é recriada na conta nova. Os campos são substitutos com um `<input>` de verdade na sombra, para
// digitar pelo teclado: como nos primitivos, o texto mora neles até a tela mandar outro valor. Sem Playwright, pula.

const LARGO = { width: 1440, height: 900 };
const ESTREITO = { width: 820, height: 1180 };

/** Os campos de texto da plataforma, o suficiente para digitar neles. */
function campos() {
  const w = window as any;
  const campo = (evento: string, tag: 'input' | 'textarea', prop: string) =>
    class extends HTMLElement {
      static observedAttributes = ['valor'];
      caixa = document.createElement(tag) as HTMLInputElement;
      constructor() {
        super();
        this.attachShadow({ mode: 'open', delegatesFocus: true }).append(this.caixa);
        this.caixa.addEventListener('input', () =>
          this.dispatchEvent(new CustomEvent(evento, { detail: { valor: this.caixa.value, texto: this.caixa.value }, bubbles: true, composed: true })));
        Object.defineProperty(this, prop, { set: (v) => void (String(v ?? '') !== this.caixa.value && (this.caixa.value = String(v ?? ''))), get: () => this.caixa.value });
      }
      attributeChangedCallback(_n: string, _a: string, v: string) {
        if ((v ?? '') !== this.caixa.value) this.caixa.value = v ?? '';
      }
    };
  customElements.define('urbi-input', campo('urbi:input-change', 'input', 'valor'));
  customElements.define('urbi-textarea', campo('urbi:input-change', 'textarea', 'valor'));
  // Como no primitivo: o termo da busca só existe dentro do campo.
  customElements.define('urbi-seletor-objeto', campo('termo-digitado', 'input', 'termo'));
  customElements.define('urbi-redator', campo('urbi:redator-rascunho', 'textarea', 'valorInicial'));
  const agora = new Date().toISOString();
  w.EXTRA = (caminho: string, conta: number, rota: string) => {
    if (caminho === '/conta') return {
      perfil: { nome: 'Conta ' + conta, tipo: 'corretor_autonomo', documento: null, creci_juridico: null },
      configuracoes: { prazo_primeiro_atendimento_min: 30, dias_cliente_parado: 7, validade_selecao_dias: 15, lembrete_visita_horas: 2 },
      meu_perfil: { creci: null, telefone: '61999990000', regioes: 'Regiões da conta ' + conta },
      recursos: { conversas: !!w.CONVERSAS, empreendimentos: false },
    };
    const contato = /^\/contatos\/(\d+)$/.exec(caminho);
    if (contato) return {
      contato: { id: Number(contato[1]), nome: `Cliente ${contato[1]}`, telefone: null, email: null, papeis: 'comprador', temperatura: 'quente', origem_canal: 'pagina', criado_em: agora, primeiro_contato_em: agora },
      negocios: [], atividades: [], visitas: [], linha_do_tempo: [], consentimento: null, consentimento_declarado: null, classificacoes: [], estado: 'novo', abordagem: null,
    };
    const conversa = (id: number) => ({ id, contato_id: id, contato_nome: `Cliente ${id}`, estado: 'aberta', atendido_por: 'corretor', nao_lidas: 0, ultima_mensagem_em: agora });
    if (caminho === '/conversas') {
      const de = Number(new URLSearchParams(rota.split('?')[1]).get('contato_id'));
      return de ? { conversa: conversa(de) } : { dados: [conversa(101), conversa(102)], contadores: {}, limite: { atingido: false, quantas: 2 } };
    }
    const c = /^\/conversas\/(\d+)(\/lida)?$/.exec(caminho);
    if (c) return { conversa: conversa(Number(c[1])), contato: { id: Number(c[1]), nome: `Cliente ${c[1]}`, telefone: null, perfil_busca: null, proximo_passo: null }, mensagens: [], tem_mais: false, negociacao: null, whatsapp: { conectado: false } };
    if (caminho === '/envios' || caminho === '/selecoes' || caminho.endsWith('/tarefas-cliente')) return { dados: [] };
    if (caminho.endsWith('/imoveis-que-combinam')) return { itens: [], perfil_vazio: true, truncado: false };
    if (caminho === '/automacoes') return { regras: [] };
    if (caminho === '/agentes') return { agentes: [], precisa_de_voce: 0 };
    return undefined;
  };
}

interface Caso {
  nome: string;
  endereco: string;
  /** O campo, pelo seletor, em qualquer profundidade. */
  campo: string;
  /** O outro item da mesma tela, na mesma conta: o texto não pode aparecer nele. */
  outro?: string;
  conversas?: boolean;
  /** O campo some ao trocar de conta: só vale a parte de girar. */
  soGirar?: boolean;
}

const CASOS: Caso[] = [
  { nome: 'Novo imóvel', endereco: '/imoveis/novo', campo: 'urbi-input[label="Bairro"]' },
  { nome: 'Conversa (aba da ficha)', endereco: '/clientes?item=101&secao=conversa', campo: 'pc-conversa-compositor urbi-redator', outro: '/clientes?item=102&secao=conversa' },
  { nome: 'Conversa (tela Conversas)', endereco: '/conversas?item=101', campo: 'pc-conversa-compositor urbi-redator', outro: '/conversas?item=102', conversas: true },
  { nome: 'Ajustes › Seu perfil', endereco: '/ajustes?aba=conta', campo: 'urbi-input[label^="Regiões"]' },
  { nome: 'Nota da ficha', endereco: '/clientes?item=101&secao=atividade', campo: 'urbi-input[label="Registrar um contato"]', outro: '/clientes?item=102&secao=atividade' },
  { nome: 'Nova tarefa da ficha', endereco: '/clientes?item=101', campo: 'urbi-input[label="Nova tarefa"]', outro: '/clientes?item=102' },
  { nome: 'Nova peça (busca do imóvel)', endereco: '/estudio?criar=post', campo: 'urbi-seletor-objeto', soGirar: true },
];

const esperar = (p: any, ms = 200) => p.waitForTimeout(ms);
/** O valor vivo de todo campo da página, em qualquer sombra: o que se digitou não aparece no texto nem nos atributos. */
const digitados = (p: any): Promise<string[]> =>
  p.evaluate(() => {
    const valores: string[] = [];
    const andar = (raiz: ParentNode) => {
      for (const e of raiz.querySelectorAll('*')) {
        if (e instanceof HTMLInputElement || e instanceof HTMLTextAreaElement) valores.push(e.value);
        if (e.shadowRoot) andar(e.shadowRoot);
      }
    };
    andar(document);
    return valores;
  });
const valor = (p: any, campo: string) => p.evaluate((s: string) => (window as any).achar(s)?.caixa.value ?? null, campo);
/** O foco está no MESMO campo em que se digitou (`digitar` o guarda em `window.campo`), e não em outro qualquer. */
const focoNoCampo = (p: any): Promise<boolean> =>
  p.evaluate(() => {
    let e: any = document.activeElement;
    while (e?.shadowRoot?.activeElement) e = e.shadowRoot.activeElement;
    return !!e && e === (window as any).campo?.caixa;
  });
/** Quantas colunas o app desenha: a moldura de duas colunas ou uma só. */
const duasColunas = (p: any): Promise<boolean> => p.evaluate(() => !!(window as any).achar('urbi-3-colunas'));

async function abrir(pw: any, caso: Caso, viewport = LARGO) {
  const m = await montar(pw, { viewport });
  await m.pagina.addInitScript(campos);
  await m.pagina.addInitScript((c: boolean) => Object.assign(window, { VARIAS: true, CONVERSAS: c }), !!caso.conversas);
  await m.pagina.goto(`${ORIGEM}/portal_corretor${caso.endereco}`);
  await esperar(m.pagina, 300);
  return m;
}

const TEXTO = 'Asa Sul, perto do parque';
async function digitar(p: any, campo: string) {
  assert.notEqual(await valor(p, campo), null, 'o campo está na tela');
  await p.evaluate((s: string) => ((window as any).campo = (window as any).achar(s)).caixa.focus(), campo);
  await p.keyboard.press('Control+A');
  await p.keyboard.type(TEXTO);
  assert.equal(await valor(p, campo), TEXTO);
  assert.ok((await digitados(p)).includes(TEXTO), 'a busca pelos campos o encontra');
}

for (const caso of CASOS) {
  test(`${caso.nome}: cruzar os 900 px, ida e volta, mantém o texto, o foco, o endereço e a tela`, async (t) => {
    const pw = playwright();
    if (!pw) return t.skip('Playwright não instalado neste ambiente');
    for (const [de, para] of [[LARGO, ESTREITO], [ESTREITO, LARGO]]) {
      const { navegador, pagina, erros } = await abrir(pw, caso, de);
      try {
        await digitar(pagina, caso.campo);
        const antes = (await pagina.evaluate(() => (window as any).chamadas.length)) as number;
        const lugar = () => pagina.evaluate(() => [location.pathname + location.search, history.length]);
        const lugarAntes = await lugar();
        for (const [viewport, passo] of [[para, 'ida'], [de, 'volta']] as const) {
          await pagina.setViewportSize(viewport);
          await esperar(pagina);
          const onde = `${de.width} → ${para.width}, ${passo}`;
          assert.equal(await duasColunas(pagina), viewport === LARGO, `${onde}: a forma da largura`);
          assert.equal(await valor(pagina, caso.campo), TEXTO, `${onde}: o texto continua`);
          assert.equal(await pagina.evaluate((s: string) => (window as any).campo === (window as any).achar(s), caso.campo), true, `${onde}: é o mesmo campo`);
          assert.equal(await focoNoCampo(pagina), true, `${onde}: o foco continua no mesmo campo`);
        }
        assert.deepEqual(await pagina.evaluate((n: number) => (window as any).chamadas.slice(n), antes), [], 'nada é lido nem gravado por girar');
        assert.deepEqual(await lugar(), lugarAntes, 'o endereço e o Voltar ficam como estavam');
        assert.deepEqual(erros, []);
      } finally {
        await navegador.close();
      }
    }
  });

  if (caso.soGirar) continue;
  test(`${caso.nome}: o texto não passa para outro item nem para outra conta`, async (t) => {
    const pw = playwright();
    if (!pw) return t.skip('Playwright não instalado neste ambiente');
    const { navegador, pagina, erros } = await abrir(pw, caso);
    try {
      const semTexto = async (onde: string) => {
        const agora = await valor(pagina, caso.campo);
        assert.notEqual(agora, null, `${onde}: o campo está na tela`);
        assert.notEqual(agora, TEXTO, onde);
        assert.ok(!((await pagina.evaluate(() => (window as any).tudo())) as string).includes(TEXTO), `${onde}: em lugar nenhum`);
        assert.ok(!(await digitados(pagina)).some((v) => v.includes(TEXTO)), `${onde}: em campo nenhum`);
      };
      if (caso.outro) {
        await digitar(pagina, caso.campo);
        await pagina.setViewportSize(ESTREITO);
        await esperar(pagina);
        await pagina.evaluate((s: string) => { history.pushState(null, '', '/portal_corretor' + s); (window as any).urbiVerso.navegarSub(s); }, caso.outro);
        await esperar(pagina, 300);
        await semTexto('outro cliente');
        await pagina.setViewportSize(LARGO);
        await esperar(pagina);
        await semTexto('outro cliente, depois de voltar à largura');
      }
      await digitar(pagina, caso.campo);
      await pagina.setViewportSize(ESTREITO);
      await esperar(pagina);
      await pagina.evaluate(() => (window as any).trocarConta(200));
      await esperar(pagina, 300);
      await semTexto('outra conta');
      assert.deepEqual(erros, []);
    } finally {
      await navegador.close();
    }
  });
}

// ── Ajustes sem seção no endereço ──────────────────────────────────────────────
// No computador `/ajustes` mostra Seu perfil ao lado do menu; no celular é só o menu. Girar mantém a seção à vista.

const REGIOES = 'urbi-input[label^="Regiões"]';
const ajustes = (p: any): Promise<any> =>
  p.evaluate(() => {
    const w = window as any;
    const menu = w.achar('urbi-nav');
    return {
      menu: menu ? menu.getAttribute('ativo') : null,
      secao: !!w.achar('pc-tela-conta'),
      voltar: w.achar('urbi-botao-voltar')?.getAttribute('texto') ?? null,
      titulo: w.achar('urbi-shell-page').getAttribute('titulo'),
    };
  });
const NO_COMPUTADOR = { menu: 'conta', secao: true, voltar: null, titulo: 'Ajustes' };
const NO_CELULAR = { menu: null, secao: true, voltar: 'Ajustes', titulo: 'Seu perfil' };
const SO_O_MENU = { menu: '', secao: false, voltar: null, titulo: 'Ajustes' };
const historico = (p: any): Promise<number> => p.evaluate(() => history.length);
const clicarVoltar = (p: any) =>
  p.evaluate(() => (window as any).achar('urbi-botao-voltar').dispatchEvent(new CustomEvent('urbi:voltar', { bubbles: true, composed: true, cancelable: true })));

/** O shell acorda o `escutarRota` no `popstate`, o que o simulado não faz sozinho. */
function comPopstate() {
  let v: any;
  Object.defineProperty(window, 'urbiVerso', {
    configurable: true,
    get: () => v,
    set: (novo) => {
      v = novo;
      const escutar = v.escutarRota;
      v.escutarRota = (cb: (s: string) => void) => (window.addEventListener('popstate', () => cb(v.subRota())), escutar(cb));
    },
  });
}

test('Ajustes sem seção no endereço: girar do computador e voltar mantém Seu perfil, o campo, o texto e o foco', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const { navegador, pagina, erros } = await abrir(pw, { nome: '', endereco: '/ajustes', campo: REGIOES });
  try {
    assert.deepEqual(await ajustes(pagina), NO_COMPUTADOR);
    const antes = await historico(pagina);
    await digitar(pagina, REGIOES);
    const chamadas = await pagina.evaluate(() => (window as any).chamadas.length);
    for (const [viewport, forma] of [[ESTREITO, NO_CELULAR], [LARGO, NO_COMPUTADOR], [ESTREITO, NO_CELULAR]] as const) {
      await pagina.setViewportSize(viewport);
      await esperar(pagina);
      assert.deepEqual(await ajustes(pagina), forma, `${viewport.width}: a forma da largura`);
      assert.equal(await valor(pagina, REGIOES), TEXTO, `${viewport.width}: o texto continua`);
      assert.equal(await pagina.evaluate((s: string) => (window as any).campo === (window as any).achar(s), REGIOES), true, `${viewport.width}: é o mesmo campo`);
      assert.equal(await focoNoCampo(pagina), true, `${viewport.width}: o foco continua no mesmo campo`);
    }
    assert.equal(await pagina.evaluate(() => (window as any).chamadas.length), chamadas, 'nada é lido nem gravado por girar');
    assert.equal(await historico(pagina), antes, 'abrir e girar não empilham histórico');
    await clicarVoltar(pagina);
    await esperar(pagina);
    assert.deepEqual(await ajustes(pagina), SO_O_MENU, 'o Voltar do cabeçalho leva ao menu');
    assert.deepEqual(erros, []);
  } finally {
    await navegador.close();
  }
});

test('Ajustes direto no celular: é o menu; a seção que girar deixou à vista volta a ele, e nada sobra em outra tela ou conta', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const { navegador, pagina, erros } = await montar(pw, { viewport: ESTREITO });
  try {
    await pagina.addInitScript(comPopstate);
    await pagina.addInitScript(campos);
    await pagina.addInitScript(() => ((window as any).VARIAS = true));
    await pagina.goto(`${ORIGEM}/portal_corretor/ajustes`);
    await esperar(pagina, 300);
    const ir = async (acao: () => Promise<unknown>) => (await acao(), await esperar(pagina, 300));
    const navegar = (s: string) => pagina.evaluate((x: string) => (window as any).urbiVerso.navegarSub(x), s);
    const girar = (v: typeof LARGO) => pagina.setViewportSize(v);
    const voltarDoNavegador = () => pagina.evaluate(() => history.back());
    assert.deepEqual(await ajustes(pagina), SO_O_MENU, 'nenhuma seção montada');

    // Escolher uma seção empilha; o Voltar do navegador devolve o menu.
    const antes = await historico(pagina);
    await ir(() => pagina.evaluate(() => (window as any).achar('urbi-nav').dispatchEvent(new CustomEvent('urbi:nav-selecionar', { detail: { id: 'conta' }, bubbles: true, composed: true }))));
    assert.deepEqual(await ajustes(pagina), NO_CELULAR);
    assert.equal(await historico(pagina), antes + 1, 'a seção empilha uma entrada');
    await ir(voltarDoNavegador);
    assert.deepEqual(await ajustes(pagina), SO_O_MENU, 'o Voltar do navegador devolve o menu');

    // Menu → computador → celular: fica a seção que estava à vista, e o Voltar dela leva ao menu.
    await ir(() => girar(LARGO));
    assert.deepEqual(await ajustes(pagina), NO_COMPUTADOR);
    await ir(() => girar(ESTREITO));
    assert.deepEqual(await ajustes(pagina), NO_CELULAR);
    await ir(() => clicarVoltar(pagina));
    assert.deepEqual(await ajustes(pagina), SO_O_MENU, 'o Voltar da seção leva ao menu');
    await ir(voltarDoNavegador);
    assert.deepEqual(await ajustes(pagina), NO_CELULAR, 'e o do navegador, à seção de onde se veio');

    // A seção é do endereço: outra tela e outra conta não a herdam.
    await ir(() => navegar('/clientes'));
    await ir(() => navegar('/ajustes'));
    assert.deepEqual(await ajustes(pagina), SO_O_MENU, 'de volta de outra tela, o menu');
    await ir(() => pagina.evaluate(() => (window as any).trocarConta(200)));
    assert.deepEqual(await ajustes(pagina), SO_O_MENU, 'na outra conta, o menu');
    assert.deepEqual(erros, []);
  } finally {
    await navegador.close();
  }
});

/** Outro documento da mesma origem grava a conta: só os demais recebem o `storage`, como entre duas abas. */
const outraAbaEscolhe = (p: any, chave: string, conta: string | null) =>
  p.evaluate(([k, c]: [string, string | null]) => {
    const f = (window as any).outraAba ??= document.body.appendChild(document.createElement('iframe'));
    if (c === null) f.contentWindow.localStorage.removeItem(k);
    else f.contentWindow.localStorage.setItem(k, c);
  }, [chave, conta]);
const contaNoSeletor = (p: any) => p.evaluate(() => (window as any).achar('urbi-select[label="Conta"]')?.getAttribute('valor'));

const avisos = (p: any) => p.evaluate(() => (window as any).avisos ?? []);
const AVISO = (nome: string) => `A conta foi trocada em outra aba do navegador. Agora você está em ${nome}.`;

test('a conta trocada em outra aba do navegador atualiza o seletor e a tela, sem nada da conta anterior', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const { navegador, pagina, erros } = await montar(pw);
  try {
    await pagina.addInitScript(() => ((window as any).VARIAS = true));
    await pagina.goto(`${ORIGEM}/portal_corretor/clientes`);
    await esperar(pagina, 300);
    const tudo = () => pagina.evaluate(() => (window as any).tudo()) as Promise<string>;
    assert.match(await tudo(), /Ana CONTA 100/);
    assert.equal(await contaNoSeletor(pagina), '100');
    // Outra chave gravada, ou a mesma conta: nada é relido.
    const antes = await pagina.evaluate(() => (window as any).chamadas.length);
    await outraAbaEscolhe(pagina, 'outra:chave', '200');
    await outraAbaEscolhe(pagina, 'portal_corretor:conta', '100');
    await esperar(pagina);
    assert.equal(await pagina.evaluate(() => (window as any).chamadas.length), antes, 'nada muda sem troca de conta');
    assert.deepEqual(await avisos(pagina), [], 'sem troca, sem aviso');
    // Um pedido da conta 100 em voo quando a outra aba troca: a resposta tardia é descartada.
    await pagina.evaluate(() => { (window as any).SEGURAR = true; (window as any).urbiVerso.navegarSub('/clientes'); });
    await esperar(pagina, 50);
    await outraAbaEscolhe(pagina, 'portal_corretor:conta', '200');
    await esperar(pagina, 300);
    await pagina.evaluate(() => (window as any).liberar());
    await esperar(pagina);
    assert.equal(await contaNoSeletor(pagina), '200', 'o seletor mostra a conta nova');
    assert.match(await tudo(), /Ana CONTA 200/);
    assert.doesNotMatch(await tudo(), /CONTA 100/, 'nada da conta anterior');
    assert.deepEqual(await avisos(pagina), [AVISO('B')], 'um aviso só, com a conta que ficou');
    // `localStorage.clear()` na outra aba (chave nula no evento) volta à primeira conta.
    await pagina.evaluate(() => ((window as any).SEGURAR = false, (window as any).outraAba.contentWindow.localStorage.clear()));
    await esperar(pagina, 300);
    assert.equal(await contaNoSeletor(pagina), '100');
    assert.match(await tudo(), /Ana CONTA 100/);
    assert.doesNotMatch(await tudo(), /CONTA 200/);
    assert.deepEqual(erros, []);
  } finally {
    await navegador.close();
  }
});

test('aviso da conta trocada em outra aba: espera a aba ser vista e sai uma vez; a escolha feita aqui não avisa', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const { navegador, pagina, erros } = await montar(pw);
  try {
    await pagina.addInitScript(() => {
      (window as any).VARIAS = true;
      Object.defineProperty(document, 'hidden', { get: () => !!(window as any).ESCONDIDA });
    });
    await pagina.goto(`${ORIGEM}/portal_corretor/clientes`);
    await esperar(pagina, 300);
    const mostrar = (escondida: boolean) => pagina.evaluate((e: boolean) => { (window as any).ESCONDIDA = e; document.dispatchEvent(new Event('visibilitychange')); }, escondida);
    await pagina.evaluate(() => (window as any).trocarConta(200));
    await esperar(pagina);
    assert.deepEqual(await avisos(pagina), [], 'trocada pelo seletor desta aba, não há o que avisar');
    await mostrar(true);
    for (const conta of ['100', '200', '100']) await outraAbaEscolhe(pagina, 'portal_corretor:conta', conta);
    await esperar(pagina);
    assert.deepEqual(await avisos(pagina), [], 'escondida, o aviso sumiria sem ser visto');
    await mostrar(false);
    await mostrar(true);
    await mostrar(false);
    assert.deepEqual(await avisos(pagina), [AVISO('A')]);
    assert.deepEqual(erros, []);
  } finally {
    await navegador.close();
  }
});

test('com uma conta só, outra aba não provoca aviso', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const { navegador, pagina } = await montar(pw);
  try {
    await pagina.goto(`${ORIGEM}/portal_corretor/clientes`);
    await esperar(pagina, 300);
    // A conta única é a do shell: muda por fora antes de o `storage` chegar.
    await pagina.evaluate(() => ((window as any).CONTA = 200));
    await outraAbaEscolhe(pagina, 'portal_corretor:conta', '200');
    await esperar(pagina);
    assert.deepEqual(await avisos(pagina), []);
  } finally {
    await navegador.close();
  }
});
