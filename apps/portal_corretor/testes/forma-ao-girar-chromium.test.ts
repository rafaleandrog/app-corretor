import { test } from 'node:test';
import assert from 'node:assert/strict';
import { montar, ORIGEM, playwright } from './apoio-app-chromium';

// Cruzar os 900 px com o app inteiro montado: a tela preservada (#505) fica com a mesma forma que teria aberta direto
// naquela largura, nos dois sentidos, sem reler nada e sem recriar o que guarda estado. A forma é a árvore que o app
// desenha (etiquetas, os atributos que mudam a forma e os textos), atravessando as sombras. Sem Playwright, pula.

const LARGO = { width: 1440, height: 900 };
const ESTREITO = { width: 820, height: 1180 };

/** Os primitivos de que os casos precisam (a lista que desenha as linhas, os campos de digitar) e as respostas das rotas. */
function preparo() {
  const w = window as any;
  customElements.define('urbi-lista', class extends HTMLElement {
    lidos: any = {};
    constructor() {
      super();
      this.attachShadow({ mode: 'open' });
      for (const p of ['itens', 'render_item']) Object.defineProperty(this, p, { get: () => this.lidos[p], set: (v) => ((this.lidos[p] = v), queueMicrotask(() => this.desenhar())) });
    }
    desenhar() {
      const { itens, render_item: linha } = this.lidos;
      if (itens && linha) w.lit(itens.map((i: unknown) => linha(i)), this.shadowRoot);
    }
  });
  const campo = (tag: 'input' | 'textarea') => class extends HTMLElement {
    static observedAttributes = ['valor'];
    caixa = document.createElement(tag) as HTMLInputElement;
    constructor() {
      super();
      this.attachShadow({ mode: 'open', delegatesFocus: true }).append(this.caixa);
      this.caixa.addEventListener('input', () => this.dispatchEvent(new CustomEvent('urbi:input-change', { detail: { valor: this.caixa.value }, bubbles: true, composed: true })));
    }
    attributeChangedCallback(_n: string, _a: string, v: string) {
      if ((v ?? '') !== this.caixa.value) this.caixa.value = v ?? '';
    }
  };
  customElements.define('urbi-input', campo('input'));
  customElements.define('urbi-textarea', campo('textarea'));

  const dia = '2026-01-05T12:00:00Z';
  const listas = { nome: 'Agente', funcao: 'Cuida', habilidades: ['Responder'], contexto_liberado: ['A Página'], nunca_entra: ['Mandato'], texto_estado: null, permissoes: [], uso_mes: null, configurar: null, versao: 1 };
  const delegacoes = [{ verbo: 'a', rotulo: 'Responder', delegavel: true, delegado: true }, { verbo: 'b', rotulo: 'Aceitar', delegavel: false }];
  const rotas: Record<string, unknown> = {
    '/pagina': {
      pagina: { endereco: 'p', nome_exibicao: 'Marina', blocos: [{ tipo: 'apresentacao', ativo: true, titulo: 'A', texto: 'Casas e apartamentos. '.repeat(20) }], publicada_em: null, gerada_por_ia: false },
      salva: true, url: 'https://corretor.exemplo/p', marcados_para_pagina: 0, sem_creci: false, numeros: { contatos_30d: 0, visitas_30d: null },
    },
    '/contatos/101': {
      contato: { id: 101, nome: 'Ana', telefone: null, email: null, papeis: 'comprador', temperatura: 'quente', origem_canal: 'indicacao', criado_em: dia, primeiro_contato_em: dia },
      negocios: [{ id: 7, titulo: 'Compra', etapa_nome: 'Novo', pipeline: 'compra' }], atividades: [], visitas: [], linha_do_tempo: [], consentimento: null, consentimento_declarado: null, classificacoes: [], estado: 'novo', abordagem: null,
    },
    '/contatos/101/imoveis-que-combinam': { itens: [], perfil_vazio: true, truncado: false },
    '/contatos/101/portal': { ativo: true, criado_em: dia, ultimo_acesso_em: null },
    '/contatos/101/tarefas-cliente': { dados: [] },
    '/envios': { dados: [] },
    '/selecoes': { dados: [{ id: 3, titulo: 'Casas', itens: [{ imovel_id: 1, imovel_codigo: 'IM-1' }], enviada_em: dia, expira_em: dia, valida: true, link: 'https://corretor.exemplo/s', revogada_em: null }] },
    '/negocios/7/documentos': { feitos: 0, total: 1, itens: [{ id: 1, nome: 'RG', feito: false, feito_em: null }] },
    '/agentes': { agentes: ['negociador', 'atendente_site'].map((modelo) => ({ ...listas, modelo, estado: 'ligado', pode_ligar: true, delegacoes: modelo === 'negociador' ? delegacoes : [], limite: null })), precisa_de_voce: 0 },
    '/atendente-site/ajustes': { saudacao: '', saudacao_padrao: 'Olá', perguntas: [] },
    '/negociador/teste': { resposta: { mensagem: 'Resposta de teste' }, validacoes: [] },
  };
  w.EXTRA = (caminho: string) => rotas[caminho];

  // Os ouvintes de largura ligados agora, para conferir que nenhum sobra.
  w.ouvintes = 0;
  const { addEventListener: ligar, removeEventListener: soltar } = MediaQueryList.prototype;
  MediaQueryList.prototype.addEventListener = function (this: MediaQueryList, ...a: any) { w.ouvintes++; return (ligar as any).apply(this, a); } as any;
  MediaQueryList.prototype.removeEventListener = function (this: MediaQueryList, ...a: any) { w.ouvintes--; return (soltar as any).apply(this, a); } as any;

  const DE_FORMA = ['slot', 'rows', 'expandir', 'sem-expandir', 'aninhado', 'papel-layout', 'papel-host', 'papel-fill'];
  w.forma = (sel?: string) => {
    const linhas: string[] = [];
    const andar = (n: any, nivel: number) => {
      const recuo = ' '.repeat(nivel);
      if (n.nodeType === 3 && n.textContent.trim()) linhas.push(recuo + n.textContent.trim().replace(/\s+/g, ' '));
      if (n.nodeType === 1 && n.localName !== 'style') linhas.push(`${recuo}<${[n.localName, ...DE_FORMA.filter((a) => n.hasAttribute(a)).map((a) => `${a}=${n.getAttribute(a)}`)].join(' ')}>`);
      for (const f of [...(n.shadowRoot?.childNodes ?? []), ...n.childNodes]) andar(f, nivel + 1);
    };
    andar(sel ? w.achar(sel) : w.app, 0);
    return linhas.join('\n');
  };
}

const esperar = (p: any, ms = 200) => p.waitForTimeout(ms);
const forma = (p: any, sel?: string): Promise<string> => p.evaluate((s?: string) => (window as any).forma(s), sel);
const quantas = (p: any): Promise<number> => p.evaluate(() => (window as any).chamadas.length);

async function abrir(pw: any, endereco: string, viewport: typeof LARGO) {
  const m = await montar(pw, { viewport });
  await m.pagina.addInitScript(preparo);
  await m.pagina.goto(`${ORIGEM}/portal_corretor${endereco}`);
  await esperar(m.pagina, 400);
  return m;
}

/** Cada tela com o componente dela que lê a largura. */
const CASOS: { nome: string; endereco: string; componente: string }[] = [
  { nome: 'Ajustes › Funil', endereco: '/ajustes?aba=funil', componente: 'pc-tela-funil-ajustes' },
  { nome: 'Ajustes › Negociador › Instruções', endereco: '/ajustes?aba=negociador&secao=instrucoes', componente: 'pc-ajustes-negociador' },
  { nome: 'Ajustes › Negociador › Testar', endereco: '/ajustes?aba=negociador&secao=testar', componente: 'pc-ajustes-negociador' },
  { nome: 'Ajustes › Negociador › Quando entra', endereco: '/ajustes?aba=negociador&secao=entra', componente: 'pc-agente-controles' },
  { nome: 'Ajustes › Agentes › um agente', endereco: '/ajustes?aba=agentes&agente=negociador&secao=permissoes', componente: 'pc-ajustes-agentes' },
  { nome: 'Ajustes › Seu perfil, a frase', endereco: '/ajustes?aba=conta', componente: 'pc-tela-conta' },
  { nome: 'Ficha do cliente › Imóveis', endereco: '/clientes?item=101&secao=imoveis', componente: 'pc-selecoes-cliente' },
  { nome: 'Ficha do cliente › Dados', endereco: '/clientes?item=101&secao=dados', componente: 'pc-selecoes-cliente' },
  { nome: 'Ficha do cliente › Negócio', endereco: '/clientes?item=101&secao=negocio', componente: 'pc-ficha-documentos' },
];

for (const caso of CASOS) {
  test(`${caso.nome}: girar dá a forma de abrir direto naquela largura, nos dois sentidos, sem reler`, async (t) => {
    const pw = playwright();
    if (!pw) return t.skip('Playwright não instalado neste ambiente');
    const direto = new Map<typeof LARGO, { app: string; parte: string; girada: string }>();
    for (const [de, para] of [[LARGO, ESTREITO], [ESTREITO, LARGO]]) {
      const { navegador, pagina } = await abrir(pw, caso.endereco, de);
      try {
        const [app, parte] = [await forma(pagina), await forma(pagina, caso.componente)];
        const antes = await quantas(pagina);
        await pagina.setViewportSize(para);
        await esperar(pagina);
        direto.set(de, { app, parte, girada: await forma(pagina) });
        assert.equal(await quantas(pagina), antes, `${de.width} → ${para.width}: nada é lido nem gravado por girar`);
      } finally {
        await navegador.close();
      }
    }
    const [largo, estreito] = [direto.get(LARGO)!, direto.get(ESTREITO)!];
    assert.notEqual(largo.parte, estreito.parte, 'o componente muda de forma com a largura (senão o caso não prova nada)');
    assert.equal(largo.girada, estreito.app, 'do computador para o celular');
    assert.equal(estreito.girada, largo.app, 'do celular para o computador');
  });
}

test('Testar do Negociador: girar, ida e volta, mantém os seis campos, a conversa, o foco e o mesmo elemento', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  for (const [de, para] of [[LARGO, ESTREITO], [ESTREITO, LARGO]]) {
    const { navegador, pagina, erros } = await abrir(pw, '/ajustes?aba=negociador&secao=testar', de);
    try {
      const campos = () => pagina.evaluate(() => [...(window as any).achar('pc-negociador-teste').shadowRoot.querySelectorAll('urbi-input, urbi-textarea')].map((c: any) => c.caixa.value));
      await pagina.evaluate(() => {
        const w = window as any;
        w.painel = w.achar('pc-negociador-teste');
        [...w.painel.shadowRoot.querySelectorAll('urbi-botao')].find((b: any) => b.textContent.trim() === 'Enviar').click();
      });
      await esperar(pagina);
      await pagina.evaluate(() => (window as any).painel.shadowRoot.querySelectorAll('urbi-input, urbi-textarea').forEach((c: any, i: number) => {
        c.caixa.value = `texto ${i}`;
        c.caixa.dispatchEvent(new Event('input'));
        c.caixa.focus();
      }));
      const digitado = await campos();
      assert.deepEqual(digitado, [0, 1, 2, 3, 4, 5].map((i) => `texto ${i}`));
      const antes = await quantas(pagina);
      for (const viewport of [para, de]) {
        await pagina.setViewportSize(viewport);
        await esperar(pagina);
        const onde = `${de.width}, agora em ${viewport.width}`;
        assert.equal(await pagina.evaluate(() => (window as any).painel === (window as any).achar('pc-negociador-teste')), true, `${onde}: o mesmo elemento`);
        assert.deepEqual(await campos(), digitado, `${onde}: os campos`);
        assert.match(await forma(pagina, 'pc-negociador-teste'), /Resposta de teste/, `${onde}: a conversa`);
        assert.equal(await pagina.evaluate(() => {
          let e: any = document.activeElement;
          while (e?.shadowRoot?.activeElement) e = e.shadowRoot.activeElement;
          return e?.value;
        }), 'texto 5', `${onde}: o foco`);
      }
      assert.equal(await quantas(pagina), antes, 'nada é lido nem gravado por girar');
      assert.deepEqual(erros, []);
    } finally {
      await navegador.close();
    }
  }
});

test('Ajustes do Atendente, dentro do agente aberto: girar, ida e volta, mantém o texto e o mesmo campo', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  for (const [de, para] of [[LARGO, ESTREITO], [ESTREITO, LARGO]]) {
    const { navegador, pagina, erros } = await abrir(pw, '/ajustes?aba=agentes&agente=atendente_site&secao=ajustes', de);
    try {
      await pagina.evaluate(() => {
        const w = window as any;
        w.campo = w.achar('urbi-textarea[label="Saudação"]');
        w.campo.caixa.focus();
      });
      await pagina.keyboard.type('Oi, que bom ver você');
      const antes = await quantas(pagina);
      for (const viewport of [para, de]) {
        await pagina.setViewportSize(viewport);
        await esperar(pagina);
        const onde = `${de.width}, agora em ${viewport.width}`;
        const agora = await pagina.evaluate(() => {
          const c = (window as any).achar('urbi-textarea[label="Saudação"]');
          return { mesmo: c === (window as any).campo, texto: c?.caixa.value, foco: c?.shadowRoot.activeElement === c?.caixa };
        });
        assert.deepEqual(agora, { mesmo: true, texto: 'Oi, que bom ver você', foco: true }, onde);
      }
      assert.equal(await quantas(pagina), antes, 'nada é lido nem gravado por girar');
      assert.deepEqual(erros, []);
    } finally {
      await navegador.close();
    }
  }
});

test('Ajustes com abas: todo filho do slot de `urbi-abas` declara o seu papel, nas duas larguras', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  for (const endereco of ['/ajustes?aba=negociador&secao=testar', '/ajustes?aba=agentes&agente=negociador&secao=permissoes', '/ajustes?aba=funil', '/ajustes?aba=funil&secao=abordagens']) {
    const { navegador, pagina } = await abrir(pw, endereco, LARGO);
    try {
      for (const viewport of [LARGO, ESTREITO]) {
        await pagina.setViewportSize(viewport);
        await esperar(pagina);
        // Sem papel, a plataforma pinta o contorno vermelho (ui.md § Papéis de UI). Os dois primitivos o declaram sozinhos.
        const filhos: { nome: string; papeis: string[] }[] = await pagina.evaluate(() =>
          [...(window as any).achar('urbi-abas').children].map((f: any) => ({ nome: f.localName, papeis: f.getAttributeNames().filter((a: string) => /^papel-(layout|host|fill)$/.test(a)) })));
        assert.ok(filhos.length, 'há uma aba aberta');
        const semPapel = filhos.filter((f) => !['urbi-stack', 'urbi-hospedeiro'].includes(f.nome) && f.papeis.length !== 1);
        assert.deepEqual(semPapel, [], `${endereco} em ${viewport.width}`);
      }
    } finally {
      await navegador.close();
    }
  }
});

test('fora da página, nenhum ouvinte da largura sobra', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const { navegador, pagina } = await abrir(pw, '/ajustes?aba=negociador&secao=testar', LARGO);
  try {
    assert.ok((await pagina.evaluate(() => (window as any).ouvintes)) > 0, 'o app ouve a largura');
    await pagina.evaluate(() => (window as any).app.remove());
    assert.equal(await pagina.evaluate(() => (window as any).ouvintes), 0);
  } finally {
    await navegador.close();
  }
});
