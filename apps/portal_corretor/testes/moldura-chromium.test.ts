import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { build } from 'esbuild';

// A moldura no DOM de verdade (Chromium): propriedades e eventos ligados, a árvore de primitivos
// travada, nenhum estilo próprio e, ao abrir e fechar o Assistente, as mesmas instâncias da lista e do
// centro (B2 da revisão do PR #400: trocar de template recriava as telas e perdia o rascunho). Os primitivos `urbi-*` são da instância e não vêm no SDK; aqui são
// elementos sem registro, então o teste mede a ESTRUTURA que a moldura entrega a eles (tags, slots,
// atributos, propriedades), não larguras. As larguras são as dos primitivos e se conferem na instância.
// Sem Playwright instalado (o CI do kit não traz navegador), o teste pula.

function playwright(): any {
  try {
    return createRequire(import.meta.url)('playwright');
  } catch {
    return null;
  }
}

const ENTRADA = `
import { html, render } from 'lit';
import { comAssistente, moldura, telaInteira } from './frontend/moldura';
import { ESTADOS, estadoTela } from './frontend/estados';
import { abrirAssistente, aoMudarAssistente, fecharAssistente } from './frontend/telas/assistente';
const navegou = [];
window.navegou = navegou;
window.urbiVerso = {
  subRota: () => '/numeros',
  href: (s) => '/portal_corretor' + s,
  navegarSub: (s) => navegou.push(s),
  usuario: () => ({ id: 1, nome: 'Marina' }),
  contexto: () => ({ contaEscrita: 100 }),
  api: async () => ({ assistente: true }),
  notificar: () => {},
};
// Telas de teste com estado próprio, como o \`PcTelaConta\` (o rascunho em @state): contam as conexões.
window.conexoes = { lista: 0, centro: 0 };
class TesteLista extends HTMLElement { connectedCallback() { window.conexoes.lista++; } }
class TesteCentro extends HTMLElement { connectedCallback() { window.conexoes.centro++; } }
customElements.define('pc-teste-lista', TesteLista);
customElements.define('pc-teste-centro', TesteCentro);
const raiz = document.getElementById('raiz');
let modo = 'completa';
let menu = '/numeros';
const desenhar = () => render(
  modo === 'sem-lista' ? moldura({ menu, centro: 'CENTRO', contexto: 'CONTEXTO' }, desenhar)
    : modo === 'comAssistente' ? comAssistente('TELA')
    : modo === 'tabela' ? telaInteira('TABELA')
    : modo === 'telas' ? moldura({ menu, forma: 'menu-foco', lista: html\`<pc-teste-lista></pc-teste-lista>\`, centro: html\`<pc-teste-centro></pc-teste-centro>\`, contexto: 'CONTEXTO' }, desenhar)
    : moldura({ menu, lista: 'LISTA', centro: 'CENTRO', contexto: 'CONTEXTO' }, desenhar),
  raiz,
);
window.desenhar = () => ((modo = 'completa'), desenhar());
window.desenharSemLista = () => ((modo = 'sem-lista'), desenhar());
window.desenharComAssistente = () => ((modo = 'comAssistente'), desenhar());
window.desenharMenu = (m) => ((menu = m), (modo = 'completa'), desenhar());
window.desenharTabela = () => ((modo = 'tabela'), desenhar());
window.desenharTelas = () => ((modo = 'telas'), desenhar());
// Como o app raiz (index.ts): a conversa redesenha a página quando muda.
aoMudarAssistente(desenhar);
window.fecharAssistente = fecharAssistente;
window.abrirAssistente = abrirAssistente;
window.estados = () => ESTADOS.map((t) => {
  const div = document.createElement('div');
  render(estadoTela(t, { aoTentar: () => {}, acao: { rotulo: 'Resolver', aoEscolher: () => {} } }), div);
  return [t, [...div.querySelectorAll('*')].map((e) => e.localName)];
});
desenhar();
`;

test('moldura no Chromium (D-155, rodada 4): árvore de primitivos, duas colunas, Assistente na direita do mesmo urbi-3-colunas e sem CSS próprio', async (t) => {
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
  const navegador = await pw.chromium.launch();
  try {
    const pagina = await navegador.newPage({ viewport: { width: 1440, height: 900 } });
    await pagina.setContent('<!doctype html><html><body><div id="raiz"></div></body></html>');
    await pagina.addScriptTag({ content: pacote.outputFiles[0].text });

    const arvore = await pagina.evaluate(() => {
      const q = (s: string) => document.querySelector(s);
      const colunas = q('#raiz > urbi-3-colunas');
      const hosp = (slot: string) => q(`urbi-3-colunas > urbi-hospedeiro[slot="${slot}"][expandir]`)?.textContent?.trim();
      return {
        semTrilho: !q('urbi-inbox') && !q('urbi-trilho-atalhos') && !q('urbi-2x1'),
        colunas: ['gap', 'largura-esquerda', 'largura-direita', 'painel-esquerda', 'painel-direita'].map((a) => colunas?.getAttribute(a)),
        slots: [...(colunas?.children ?? [])].map((c) => c.getAttribute('slot')),
        conteudo: [hosp('esquerda'), hosp('direita')],
        estilos: document.querySelectorAll('style, [style]').length,
      };
    });
    assert.equal(arvore.semTrilho, true, 'sem inbox nem trilho: o menu é o nav do shell');
    // `lista-foco` (o padrão): 0,43 e 0,57 da área útil (menos os 16 px), os dois lados no papel principal.
    assert.deepEqual(arvore.colunas, ['8px', 'calc((100% - 16px) * 0.43)', 'calc((100% - 16px) * 0.57)', 'principal', 'principal']);
    assert.deepEqual(arvore.slots, ['esquerda', 'direita'], 'nada no centro: duas colunas visíveis');
    assert.deepEqual(arvore.conteudo, ['LISTA', 'CENTROCONTEXTO'], 'o contexto desce para o foco, embaixo do centro');
    assert.equal(arvore.estilos, 0, 'nenhum <style> nem style= na moldura');

    // O Assistente abre na coluna da direita (pelo botão do cabeçalho da coluna esquerda, `abrirAssistente`).
    const depois = await pagina.evaluate(async () => {
      (window as any).abrirAssistente();
      await new Promise((r) => setTimeout(r, 0));
      const direita = document.querySelector('urbi-3-colunas > urbi-hospedeiro[slot="direita"]')!;
      const r = {
        // O chat é filho DIRETO da coluna (sem hospedeiro entre eles), com `expandir`; o topo é o hospedeiro irmão.
        chat: !!document.querySelector('urbi-3-colunas > urbi-chat[slot="direita"][expandir]'),
        chatEmHospedeiro: !!document.querySelector('urbi-hospedeiro urbi-chat'),
        contexto: direita.textContent!.includes('CONTEXTO'),
        centro: document.querySelector('urbi-hospedeiro[slot="centro"]')!.textContent!.trim(),
        largura: document.querySelector('urbi-3-colunas')!.getAttribute('largura-direita'),
        esquerda: document.querySelector('urbi-3-colunas')!.getAttribute('largura-esquerda'),
      };
      // Fechar pelo botão do painel devolve as duas colunas, com o contexto no foco.
      (direita.querySelector('urbi-botao[icone="fa-solid fa-xmark"]') as HTMLElement).click();
      r.contexto = document.querySelector('urbi-3-colunas > urbi-hospedeiro[slot="direita"]')!.textContent!.includes('CONTEXTO');
      return r;
    });
    assert.equal(depois.chat, true, 'chat filho direto do slot direita do urbi-3-colunas');
    assert.equal(depois.chatEmHospedeiro, false, 'nenhum hospedeiro em volta do chat');
    assert.equal(depois.centro, 'CENTROCONTEXTO', 'o foco (centro e contexto) passa ao centro');
    assert.deepEqual([depois.esquerda, depois.largura], ['360px', '380px'], 'aberto, as larguras da v2');
    assert.equal(depois.contexto, true, 'fechar devolve o contexto');

    // B2: abrir e fechar o Assistente não recria a lista nem o centro (mesma instância, nenhuma reconexão),
    // nem o hospedeiro do foco; só a coluna da direita muda.
    const ident = await pagina.evaluate(async () => {
      const w = window as any;
      w.fecharAssistente();
      w.desenharTelas();
      const pegar = () => ({
        lista: document.querySelector('pc-teste-lista'),
        centro: document.querySelector('pc-teste-centro') as any,
        foco: document.querySelector('pc-teste-centro')?.parentElement,
        slotFoco: document.querySelector('pc-teste-centro')?.parentElement?.getAttribute('slot'),
        moldura: document.querySelector('#raiz > urbi-3-colunas'),
      });
      const antes = pegar();
      antes.centro.rascunho = 'nome editado';
      w.abrirAssistente();
      await new Promise((r) => setTimeout(r, 0));
      const aberto = pegar();
      const chatNaDireita = !!document.querySelector('urbi-3-colunas > urbi-chat[slot="direita"]');
      w.fecharAssistente();
      await new Promise((r) => setTimeout(r, 0));
      const fechado = pegar();
      const mesmo = (a: any, b: any) => ['lista', 'centro', 'foco', 'moldura'].map((k) => a[k] !== null && a[k] === b[k]);
      return {
        aberto: mesmo(antes, aberto), fechado: mesmo(antes, fechado), slots: [antes.slotFoco, aberto.slotFoco, fechado.slotFoco],
        chatNaDireita, rascunho: fechado.centro.rascunho, conexoes: w.conexoes,
      };
    });
    assert.deepEqual(ident.aberto, [true, true, true, true], 'aberto: a mesma lista, o mesmo centro, o mesmo foco e a mesma moldura');
    assert.deepEqual(ident.fechado, [true, true, true, true], 'fechado de novo: as mesmas instâncias');
    assert.deepEqual(ident.slots, ['direita', 'centro', 'direita'], 'o foco só muda de slot');
    assert.equal(ident.chatNaDireita, true, 'aberto, o Assistente ocupa a coluna da direita (D-109)');
    assert.equal(ident.rascunho, 'nome editado', 'o estado da tela no centro sobrevive');
    assert.deepEqual(ident.conexoes, { lista: 1, centro: 1 }, 'nenhuma reconexão (o connectedCallback de PcTelaConta refaria o rascunho)');

    // Sem lista (`urbi-2x1`) e tela fora da moldura (`comAssistente`): topo na zona `direita-topo`, chat solto em `direita`.
    const doisLayouts = await pagina.evaluate(async () => {
      const w = window as any;
      const medir = () => ({
        chat: !!document.querySelector('urbi-2x1 > urbi-chat[slot="direita"][expandir]'),
        topo: !!document.querySelector('urbi-2x1 > urbi-hospedeiro[slot="direita-topo"] urbi-botao[icone="fa-solid fa-xmark"]'),
        emHospedeiro: !!document.querySelector('urbi-hospedeiro urbi-chat'),
      });
      w.fecharAssistente();
      w.desenharSemLista();
      w.abrirAssistente();
      await new Promise((r) => setTimeout(r, 0));
      const semLista = medir();
      w.fecharAssistente();
      w.desenharComAssistente();
      w.abrirAssistente();
      await new Promise((r) => setTimeout(r, 0));
      const comAssist = medir();
      w.fecharAssistente();
      return { semLista, comAssist };
    });
    for (const [nome, m] of Object.entries(doisLayouts)) assert.deepEqual(m, { chat: true, topo: true, emHospedeiro: false }, nome);

    // Lista em tabela (B2): no computador, tabela e Assistente; no celular (o `urbi-2x1` empilha), só o
    // Assistente; Fechar volta à tabela.
    const tabela = async (width: number) => {
      await pagina.setViewportSize({ width, height: 844 });
      return pagina.evaluate(async () => {
        const w = window as any;
        const medir = () => ({
          tabela: document.getElementById('raiz')!.textContent!.includes('TABELA'),
          chat: !!document.querySelector('urbi-2x1 > urbi-chat[slot="direita"][expandir]'),
        });
        w.desenharTabela();
        w.abrirAssistente();
        await new Promise((r) => setTimeout(r, 0));
        const aberto = medir();
        (document.querySelector('urbi-botao[icone="fa-solid fa-xmark"]') as HTMLElement).click();
        return { aberto, fechado: medir() };
      });
    };
    const soTabela = { tabela: true, chat: false };
    assert.deepEqual(await tabela(1440), { aberto: { tabela: true, chat: true }, fechado: soTabela }, 'computador');
    assert.deepEqual(await tabela(390), { aberto: { tabela: false, chat: true }, fechado: soTabela }, 'celular');

    // Os 7 estados no DOM: cada um com o primitivo certo.
    const estados = Object.fromEntries(await pagina.evaluate(() => (window as any).estados()));
    assert.ok(estados.carregando.includes('urbi-loading'));
    assert.ok(estados.vazio.includes('urbi-estado-vazio') && estados.vazio.includes('urbi-botao'));
    assert.ok(estados.erro.includes('urbi-banner') && estados.erro.includes('urbi-botao'));
    assert.ok(estados.sem_permissao.includes('urbi-estado-vazio'));
    for (const faixa of ['desconectada', 'sem_credito', 'ia_indisponivel']) assert.ok(estados[faixa].includes('urbi-banner'), faixa);
  } finally {
    await navegador.close();
  }
});
