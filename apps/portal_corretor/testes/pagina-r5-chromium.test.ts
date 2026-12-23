import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { build } from 'esbuild';

// Página (rodada 5, R5-20, #464) no DOM de verdade (Chromium): a forma `meio` com as quatro abas e a prévia fixa,
// "O que aparece" (chave, ordem, lápis e Atendente), os modelos como cartões de escolha, os números por período,
// o endereço com "Página no ar" e o celular com "Ver a prévia". Os `urbi-*` são elementos sem registro, menos o
// `urbi-lista` (um dublê que desenha as linhas); a prévia (`pc-pagina-publica`) é real. Sem Playwright, pula.

function playwright(): any {
  try {
    return createRequire(import.meta.url)('playwright');
  } catch {
    return null;
  }
}

const ORIGEM = 'https://app.exemplo';

const BLOCOS = [
  { tipo: 'apresentacao', ativo: true, titulo: 'Encontre o imóvel certo comigo', texto: 'Atendo no Sudoeste.' },
  { tipo: 'destaques', ativo: true, titulo: 'Imóveis em destaque', codigos: ['IM-0001'] },
  { tipo: 'imoveis', ativo: true, titulo: 'Imóveis à venda' },
  { tipo: 'sobre', ativo: false, titulo: 'Sobre mim', texto: null },
  { tipo: 'bairros', ativo: false, titulo: 'Onde eu atendo', lista: [] },
  { tipo: 'formulario', ativo: true, titulo: 'Fale comigo' },
  { tipo: 'contato', ativo: true, whatsapp: true, instagram: null },
];

const TEMAS = ['miami', 'classico', 'moderno', 'minimalista', 'vitrine'].map((id) => ({ id, rotulo: 'Modelo ' + id, descricao: 'Descrição ' + id }));

const ENTRADA = `
import { html, render } from 'lit';
import { aoMudarFrase } from './frontend/cabecalho';
import { desenharCabecalho } from './testes/apoio-cabecalho';
import { aoAbrirPagina, cabecalhoPagina, renderPagina } from './frontend/telas/pagina';
import './frontend/telas/previa-pagina';
customElements.define('urbi-lista', class extends HTMLElement {
  set itens(v) { this._itens = v; this.desenhar(); }
  set render_item(f) { this._item = f; this.desenhar(); }
  desenhar() { if (this._itens && this._item) render(this._itens.map((i) => html\`<div>\${this._item(i)}</div>\`), this); }
});
window.chamadas = [];
window.puts = [];
window.estado = { blocos: ${JSON.stringify(BLOCOS)}, tema: 'miami', publicada_em: '2026-11-03T12:00:00.000Z', versao: 3, atendente: 'ligado' };
window.urbiVerso = {
  subRota: () => location.pathname.replace(/^\\/portal_corretor/, '') || '/',
  href: (s) => '/portal_corretor' + s,
  navegarSub: () => {},
  usuario: () => ({ id: 1, nome: 'Rafael' }),
  contexto: () => ({ conta: { resolucao: 'escopado', contas: [{ id: 100, nome: 'A' }], contaEscrita: 100 } }),
  notificar: () => {},
  alertar: async () => {},
  confirmar: async () => true,
  formulario: async () => null,
  api: async (rota, opcoes) => {
    const e = window.estado;
    const metodo = opcoes?.method ?? 'GET';
    const [caminho] = rota.split('?');
    window.chamadas.push(metodo + ' ' + rota);
    const visao = () => ({
      pagina: { endereco: 'rafael', nome_exibicao: 'Rafael Gualberto', blocos: e.blocos, tema_visual: e.tema, publicada_em: e.publicada_em, gerada_por_ia: false },
      salva: true, temas: ${JSON.stringify(TEMAS)}, url: 'https://corretor.exemplo/portal_corretor/p?c=rafael', marcados_para_pagina: 2, sem_creci: true,
      contato: { whatsapp: '+5561999990000', creci: null }, numeros: { contatos_30d: 14, visitas_30d: null },
    });
    if (caminho === '/pagina' && metodo === 'PUT') {
      const corpo = JSON.parse(opcoes.body);
      window.puts.push(corpo);
      e.blocos = corpo.blocos;
      e.tema = corpo.tema_visual ?? e.tema;
      if (window.portaoPut) await window.portaoPut;
      return visao();
    }
    if (caminho === '/pagina') return visao();
    if (caminho === '/pagina/previa') return {
      publicada: !!e.publicada_em,
      pagina: { endereco: 'rafael', nome: 'Rafael Gualberto', creci: null, telefone: '+5561999990000', cor: '#12302F', foto_url: null, url_formulario: null, tema_visual: e.tema, blocos: e.blocos.filter((b) => b.ativo) },
      imoveis: [{ codigo: 'IM-0001', titulo: 'Casa 4 quartos', tipo: 'casa', situacao: 'ativo', preco_c: 145000000, bairro: 'Jardim Botânico', cidade: 'Brasília', quartos: 4, area_util_m2: 320, vagas: 2, capa: null }],
    };
    if (caminho === '/imoveis') return { dados: [{ codigo: 'IM-0001', titulo: 'Casa 4 quartos', tipo: 'casa', publicado_pagina: true }, { codigo: 'IM-0002', titulo: 'Apto', tipo: 'apartamento', publicado_pagina: true }] };
    if (caminho === '/agentes') return { agentes: [{ modelo: 'atendente_site', nome: 'Atendente do site', estado: e.atendente, pode_ligar: true, bloqueio: null, versao: e.versao }] };
    if (caminho === '/agentes/atendente_site') {
      const corpo = JSON.parse(opcoes.body);
      window.patches = (window.patches ?? []).concat(corpo);
      e.atendente = corpo.ligado ? 'ligado' : 'desligado';
      e.versao += 1;
      return { modelo: 'atendente_site', estado: e.atendente, pode_ligar: true, bloqueio: null, versao: e.versao };
    }
    if (caminho === '/pagina/numeros') {
      const dias = Number(new URLSearchParams(rota.split('?')[1]).get('dias'));
      const resposta = { dias, fuso: 'America/Sao_Paulo', visitas: dias, cliques_whatsapp: 2, contatos: 1, medindo_desde: '2026-01-01T12:00:00.000Z',
        horarios: { linhas: ['seg','ter','qua','qui','sex','sab','dom'], colunas: ['6h','9h','12h','15h','18h','21h'], matriz: Array.from({ length: 7 }, () => [0,0,0,0,1,0]), total: dias, truncado: false, frase: 'Suas visitas se concentram em terça e quinta, das 18h às 21h.' },
        fontes: [{ fonte: 'instagram', visitas: 3 }, { fonte: 'Sem origem no link', visitas: 1 }] };
      if (window.segurarDias === dias) await new Promise((ok) => (window.liberarNumeros = ok));
      return resposta;
    }
    if (caminho === '/pagina/despublicar') { e.publicada_em = null; return {}; }
    if (caminho === '/pagina/publicar') { e.publicada_em = '2026-11-04T12:00:00.000Z'; return { imoveis_publicados: 2 }; }
    return {};
  },
};
const raiz = document.getElementById('raiz');
const desenhar = () => { render(renderPagina(desenhar), raiz); desenharCabecalho(cabecalhoPagina()); };
aoMudarFrase(() => desenharCabecalho(cabecalhoPagina()));
window.desenhar = desenhar;
window.abrir = () => { desenhar(); aoAbrirPagina(); };
window.todos = (no, seletor) => [...(no?.querySelectorAll(seletor) ?? [])];
window.texto = (no) => {
  if (!no) return '';
  const partes = [];
  const andar = (n) => {
    if (n.nodeType === 3) partes.push(n.textContent);
    if (n.nodeType === 1) for (const a of ['titulo', 'mensagem', 'submensagem', 'rotulo', 'label']) if (n.getAttribute(a)) partes.push(n.getAttribute(a));
    if (n.shadowRoot) andar(n.shadowRoot);
    for (const f of n.childNodes) andar(f);
  };
  andar(no);
  return partes.join(' ').replace(/\\s+/g, ' ').trim();
};
`;

// Só do teste: as duas colunas do `urbi-3-colunas` lado a lado.
const MOLDURA = 'urbi-3-colunas{display:grid;grid-template-columns:minmax(0,1fr) 0 minmax(0,1fr);gap:8px;width:100%}urbi-3-colunas>urbi-hospedeiro{display:block;min-width:0;grid-row:1}urbi-3-colunas>[slot=esquerda]{grid-column:1}urbi-3-colunas>[slot=direita]{grid-column:3}';

async function montar(pw: any, viewport: { width: number; height: number }, rota = '/pagina') {
  const pacote = await build({ stdin: { contents: ENTRADA, resolveDir: process.cwd(), loader: 'ts' }, bundle: true, write: false, format: 'iife', target: 'es2022', tsconfig: 'tsconfig.json', logLevel: 'silent' });
  const html = `<!doctype html><html><head><meta charset="utf-8"><style>${MOLDURA}</style></head><body><div id="raiz"></div><script>${pacote.outputFiles[0].text}</script></body></html>`;
  const navegador = await pw.chromium.launch();
  const pagina = await navegador.newPage({ viewport });
  const erros: string[] = [];
  pagina.on('pageerror', (e: Error) => erros.push(e.message));
  await pagina.route(`${ORIGEM}/**`, (r: any) => r.fulfill({ contentType: 'text/html', body: html }));
  await pagina.goto(`${ORIGEM}/portal_corretor${rota}`);
  await pagina.evaluate(() => (window as any).abrir());
  await pagina.waitForTimeout(150);
  const esperar = () => pagina.waitForTimeout(150);
  return { navegador, pagina, erros, esperar };
}

const cartoes = (p: any, coluna: string) =>
  p.evaluate((s: string) => (window as any).todos(document.querySelector(s), 'urbi-card').map((c: Element) => c.getAttribute('titulo')), coluna) as Promise<string[]>;
const ESQ = 'urbi-hospedeiro[slot="esquerda"]';
const DIR = 'urbi-hospedeiro[slot="direita"]';
const linhas = (p: any) => p.evaluate(() => (window as any).todos(document.querySelector('#raiz'), '[data-bloco]').map((l: Element) => l.getAttribute('data-bloco'))) as Promise<string[]>;
const aba = (p: any, id: string) =>
  p.evaluate((id: string) => document.querySelector('urbi-abas')!.dispatchEvent(new CustomEvent('urbi:aba-selecionar', { detail: { id } })), id);
/** Clica num botão pelo `ariaLabel` (ícone) ou pelo texto. */
const clicar = (p: any, nome: string) =>
  p.evaluate((nome: string) => (window as any).todos(document, 'urbi-botao').find((b: Element) => (b.getAttribute('ariaLabel') ?? b.textContent!.trim()) === nome).click(), nome);
const semEstilo = async (p: any) => assert.equal(await p.evaluate(() => document.querySelectorAll('#raiz style, #raiz [style]').length), 0, 'nenhum <style> nem style=');

test('Página: forma meio, quatro abas, prévia fixa, O que aparece e a janela do bloco', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const { navegador, pagina, erros, esperar } = await montar(pw, { width: 1440, height: 900 });
  try {
    const moldura = await pagina.evaluate(() => {
      const c = document.querySelector('urbi-3-colunas')!;
      return [c.getAttribute('largura-esquerda'), c.getAttribute('largura-direita')];
    });
    assert.deepEqual(moldura, Array(2).fill('calc((100% - 16px) * 0.50)'), 'forma meio');
    assert.deepEqual(await pagina.evaluate(() => (document.querySelector('urbi-abas') as any).abas.map((a: any) => a.label)), ['Conteúdo', 'Aparência', 'Números', 'Endereço']);
    assert.deepEqual(await cartoes(pagina, ESQ), ['Quem é você', 'O que aparece']);
    assert.deepEqual(await cartoes(pagina, DIR), ['Prévia']);
    await semEstilo(pagina);
    assert.equal(await pagina.evaluate(() => document.querySelector('#cabecalho p')!.textContent), 'No ar. Publicada em 3 de novembro.');

    // Quem é você só mostra e leva a Seu perfil.
    const quem = await pagina.evaluate(() => {
      const c = (window as any).todos(document, 'urbi-card')[0];
      return { campos: c.querySelectorAll('urbi-input, urbi-textarea').length, texto: (window as any).texto(c), destinos: (window as any).todos(c, 'urbi-botao[href]').map((b: Element) => b.getAttribute('href')) };
    });
    assert.equal(quem.campos, 0);
    assert.match(quem.texto, /Rafael Gualberto .*Atendo no Sudoeste\..*WhatsApp: \+5561999990000 .*sem CRECI/);
    assert.equal(quem.destinos.at(-1), '/portal_corretor/ajustes?aba=conta', 'o atalho do fim do cartão (antes dele, o do aviso de CRECI)');

    assert.deepEqual(await linhas(pagina), [...BLOCOS.map((b) => b.tipo), 'atendente']);
    const apoio = (tipo: string) => pagina.evaluate((x: string) => (window as any).texto((window as any).todos(document, `[data-bloco="${x}"]`)[0]), tipo);
    assert.match(await apoio('destaques'), /1 imóvel escolhido · 2 publicados/);
    assert.equal(await pagina.evaluate(() => (window as any).todos(document, '[data-bloco] urbi-toggle').length), 8, 'uma chave por bloco, e a do Atendente');
    const desabilitado = (nome: string) => pagina.evaluate((n: string) => (window as any).todos(document, 'urbi-botao').find((b: Element) => b.getAttribute('ariaLabel') === n).hasAttribute('desabilitado'), nome);
    assert.equal(await desabilitado('Subir Apresentação'), true);
    assert.equal(await desabilitado('Descer Cartão do corretor'), true);

    // Subir e Descer gravam a nova ordem.
    await clicar(pagina, 'Descer Apresentação');
    await esperar();
    assert.deepEqual(await pagina.evaluate(() => (window as any).puts.at(-1).blocos.slice(0, 2).map((b: any) => b.tipo)), ['destaques', 'apresentacao']);
    await clicar(pagina, 'Subir Apresentação');
    await esperar();
    assert.equal(await pagina.evaluate(() => (window as any).puts.at(-1).blocos[0].tipo), 'apresentacao');

    // A chave do Atendente usa o PATCH de Ajustes › Agentes, com a versão lida.
    await pagina.evaluate(() => document.querySelector('[data-bloco="atendente"] urbi-toggle')!.dispatchEvent(new CustomEvent('urbi-toggle:change', { detail: false })));
    await esperar();
    assert.deepEqual(await pagina.evaluate(() => (window as any).patches), [{ ligado: false, versao: 3 }]);

    // O lápis abre a janela do bloco; fechar guarda o rascunho, e a linha diz que ele não foi salvo.
    const janela = () => pagina.evaluate(() => document.querySelector('urbi-modal[data-janela="bloco"]')?.getAttribute('title') ?? null);
    assert.equal(await janela(), null);
    await clicar(pagina, 'Editar Apresentação');
    await esperar();
    assert.equal(await janela(), 'Bloco: Apresentação');
    assert.match(pagina.url(), /item=apresentacao/);
    const destacados = () => pagina.evaluate(() => (document.querySelector('pc-previa-pagina') as any).shadowRoot.querySelector('pc-pagina-publica').shadowRoot.querySelectorAll('.destacado').length);
    assert.equal(await destacados(), 1, 'o bloco aberto contornado na prévia');
    const digitar = (valor: string) =>
      pagina.evaluate((v: string) => document.querySelector('urbi-modal urbi-textarea')!.dispatchEvent(new CustomEvent('urbi:input-change', { detail: { valor: v } })), valor);
    await digitar('Rascunho');
    await pagina.evaluate(() => document.querySelector('urbi-modal')!.dispatchEvent(new CustomEvent('urbi-modal:close')));
    await esperar();
    assert.equal(await janela(), null);
    assert.match(await pagina.evaluate(() => (window as any).texto(document.querySelector('[data-bloco="apresentacao"]'))), /Apresentação/);
    assert.equal(await pagina.evaluate(() => document.querySelector('[data-bloco="apresentacao"] urbi-badge')?.textContent), 'Mudança não salva');
    // Trocar de aba não perde o rascunho.
    await aba(pagina, 'aparencia');
    await aba(pagina, 'conteudo');
    await clicar(pagina, 'Editar Apresentação');
    await esperar();
    assert.equal(await pagina.evaluate(() => document.querySelector('urbi-modal urbi-textarea')!.getAttribute('valor')), 'Rascunho');

    // Digitado com o salvar em voo: não se perde, a janela segue aberta e o Salvar habilitado.
    const salvarBloco = () => clicar(pagina, 'Salvar bloco');
    const antes = await pagina.evaluate(() => (window as any).puts.length);
    await pagina.evaluate(() => { const w = window as any; w.portaoPut = new Promise((ok) => (w.liberarPut = ok)); });
    await salvarBloco();
    await pagina.waitForFunction((n: number) => (window as any).puts.length > n, antes);
    await digitar('Rascunho maior');
    await pagina.evaluate(() => { const w = window as any; w.liberarPut(); w.portaoPut = null; });
    await esperar();
    assert.equal(await pagina.evaluate(() => document.querySelector('urbi-modal urbi-textarea')!.getAttribute('valor')), 'Rascunho maior');
    assert.equal(await pagina.evaluate(() => (window as any).todos(document, 'urbi-modal urbi-botao').find((b: Element) => b.textContent!.trim() === 'Salvar bloco').hasAttribute('desabilitado')), false);
    await salvarBloco();
    await esperar();
    assert.equal(await janela(), null, 'salvo, a janela fecha');
    assert.equal(await pagina.evaluate(() => (window as any).puts.at(-1).blocos[0].texto), 'Rascunho maior');

    // Os destaques: até 6 imóveis, na janela.
    await clicar(pagina, 'Editar Imóveis em destaque');
    await esperar();
    await esperar();
    const escolhas = await pagina.evaluate(() => (window as any).todos(document.querySelector('urbi-modal'), 'urbi-checkbox').map((c: Element) => [c.getAttribute('label'), c.hasAttribute('marcado')]));
    assert.deepEqual(escolhas, [['IM-0001 · Casa 4 quartos', true], ['IM-0002 · Apto', false]]);
    await semEstilo(pagina);
    assert.deepEqual(erros, []);
  } finally {
    await navegador.close();
  }
});

test('Página: Aparência, Números e Endereço, com a prévia sempre à direita', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const { navegador, pagina, erros, esperar } = await montar(pw, { width: 1440, height: 900 }, '/pagina?aba=aparencia');
  try {
    const modelos = () => pagina.evaluate(() => (window as any).todos(document, 'urbi-card[selecionavel]').map((c: Element) => [c.getAttribute('data-modelo'), c.hasAttribute('selecionado')]));
    assert.deepEqual(await modelos(), TEMAS.map((x) => [x.id, x.id === 'miami']));
    assert.deepEqual(await cartoes(pagina, ESQ), ['Modelo', ...TEMAS.map((x) => x.rotulo), 'Sua marca']);
    await pagina.evaluate(() => document.querySelector('urbi-card[data-modelo="moderno"]')!.dispatchEvent(new CustomEvent('urbi:card-click')));
    await esperar();
    assert.equal(await pagina.evaluate(() => (window as any).puts.at(-1).tema_visual), 'moderno');
    assert.deepEqual((await modelos()).filter((m: any) => m[1]), [['moderno', true]]);
    await semEstilo(pagina);

    // Números: três números, a frase da rota como vem e as visitas por fonte.
    await aba(pagina, 'numeros');
    await esperar();
    assert.match(pagina.url(), /aba=numeros/);
    assert.deepEqual(await cartoes(pagina, ESQ), ['Mapa de horários', 'De onde vêm']);
    assert.deepEqual(await cartoes(pagina, DIR), ['Prévia'], 'a prévia não some ao trocar de aba');
    const kpis = () => pagina.evaluate(() => (window as any).todos(document, 'urbi-kpi').map((k: Element) => k.getAttribute('valor')));
    assert.deepEqual(await kpis(), ['30', '1', '2']);
    const mapa = await pagina.evaluate(() => {
      const m = document.querySelector('urbi-mapa-de-calor') as any;
      return { linhas: m.linhas, matriz: m.matriz.length };
    });
    assert.deepEqual(mapa, { linhas: ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'], matriz: 7 });
    assert.match(await pagina.evaluate(() => (window as any).texto(document.querySelector('urbi-hospedeiro[slot="esquerda"]'))), /Suas visitas se concentram em terça e quinta, das 18h às 21h\..*Instagram 3 visitas/);

    // O período: a resposta atrasada do período anterior não aparece sob o novo.
    const periodo = (id: string) => pagina.evaluate((id: string) => document.querySelector('urbi-hospedeiro[slot="esquerda"] urbi-chips-atalho')!.dispatchEvent(new CustomEvent('urbi:chip-atalho:click', { detail: { id } })), id);
    await pagina.evaluate(() => ((window as any).segurarDias = 7));
    await periodo('7');
    await esperar();
    assert.deepEqual(await kpis(), [], 'sem os números de 30 dias sob o rótulo de 7');
    await periodo('90');
    await esperar();
    await pagina.evaluate(() => (window as any).liberarNumeros());
    await esperar();
    assert.deepEqual(await kpis(), ['90', '1', '2']);
    await semEstilo(pagina);

    // Endereço: código QR, o link e a chave "Página no ar", que tira do ar e publica de novo.
    await aba(pagina, 'endereco');
    await esperar();
    assert.deepEqual(await cartoes(pagina, ESQ), ['Endereço da Página', 'No ar']);
    assert.equal(await pagina.evaluate(() => document.querySelector('urbi-qrcode')!.getAttribute('conteudo')), 'https://corretor.exemplo/portal_corretor/p?c=rafael');
    assert.equal(await pagina.evaluate(() => document.querySelector('urbi-prosa a')!.getAttribute('target')), '_blank');
    const chave = (v: boolean) => pagina.evaluate((v: boolean) => document.querySelector('[data-bloco="no-ar"] urbi-toggle')!.dispatchEvent(new CustomEvent('urbi-toggle:change', { detail: v })), v);
    await chave(false);
    await esperar();
    assert.ok(await pagina.evaluate(() => (window as any).chamadas.includes('POST /pagina/despublicar')));
    assert.equal(await pagina.evaluate(() => document.querySelector('#cabecalho p')!.textContent), 'Fora do ar.');
    await chave(true);
    await esperar();
    assert.ok(await pagina.evaluate(() => (window as any).chamadas.includes('POST /pagina/publicar')));
    await semEstilo(pagina);
    assert.deepEqual(erros, []);
  } finally {
    await navegador.close();
  }
});

test('Página no celular: "Ver a prévia" no topo, a prévia numa janela e o menu de cada bloco', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const { navegador, pagina, erros, esperar } = await montar(pw, { width: 390, height: 844 });
  try {
    assert.equal(await pagina.evaluate(() => !!document.querySelector('urbi-3-colunas, pc-previa-pagina')), false);
    assert.equal(await pagina.evaluate(() => document.querySelector('#raiz urbi-botao')!.textContent!.trim()), 'Ver a prévia');
    assert.equal(await pagina.evaluate(() => (window as any).todos(document, '[data-bloco] urbi-dropdown').length), 7, 'um menu por bloco');
    await clicar(pagina, 'Ver a prévia');
    await esperar();
    assert.ok(await pagina.evaluate(() => !!document.querySelector('urbi-modal[data-janela="previa"] pc-previa-pagina')));
    await semEstilo(pagina);
    assert.deepEqual(erros, []);
  } finally {
    await navegador.close();
  }
});
