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
window.conta = 100;
window.avisos = [];
window.alertas = [];
window.confirma = true;
window.formularios = [];
window.respostas = [];
// Uma vez por chamada, pela chave 'METODO /caminho': \`falhar\` recusa sem gravar; \`segurar\` prende a resposta, já
// montada com os dados da hora do pedido, até \`soltar\`.
const falhas = {}, portoes = {}, presas = {};
window.falhar = (chave, erro = {}) => void (falhas[chave] = Object.assign(new Error('Recusado no teste.'), { status: 422, ...erro }));
window.segurar = (chave) => void (portoes[chave] = new Promise((ok) => (presas[chave] = ok)));
window.soltar = (chave) => presas[chave]();
window.estado = { blocos: ${JSON.stringify(BLOCOS)}, tema: 'miami', publicada_em: '2026-11-03T12:00:00.000Z', versao: 3, atendente: 'ligado', medindo: true, agente: {} };
window.urbiVerso = {
  subRota: () => location.pathname.replace(/^\\/portal_corretor/, '') || '/',
  href: (s) => '/portal_corretor' + s,
  navegarSub: () => {},
  usuario: () => ({ id: 1, nome: 'Corretor' }),
  contexto: () => ({ conta: { resolucao: 'escopado', contas: [{ id: window.conta, nome: 'A' }], contaEscrita: window.conta } }),
  notificar: (m) => void window.avisos.push(m),
  alertar: async (a) => void window.alertas.push(a),
  confirmar: async () => window.confirma,
  // Cada abertura fica em \`formularios\`; a resposta sai de \`respostas\` (vazia: cancelado).
  formulario: async (o) => (window.formularios.push(o), window.respostas.shift() ?? null),
  api: async (rota, opcoes) => {
    const chave = (opcoes?.method ?? 'GET') + ' ' + rota.split('?')[0];
    const erro = falhas[chave], portao = portoes[chave];
    delete falhas[chave];
    delete portoes[chave];
    if (erro) window.chamadas.push(chave);
    const r = erro ? null : await responder(rota, opcoes);
    if (portao) await portao;
    if (erro) throw erro;
    return r;
  },
};
async function responder(rota, opcoes) {
    const e = window.estado;
    const metodo = opcoes?.method ?? 'GET';
    const [caminho] = rota.split('?');
    window.chamadas.push(metodo + ' ' + rota);
    const visao = () => ({
      pagina: { endereco: e.endereco ?? 'corretor', nome_exibicao: e.nome ?? 'Corretor Exemplo', blocos: e.blocos, tema_visual: e.tema, publicada_em: e.publicada_em, gerada_por_ia: false },
      salva: true, temas: ${JSON.stringify(TEMAS)}, url: 'https://corretor.exemplo/portal_corretor/p?c=corretor', marcados_para_pagina: 2, sem_creci: true,
      contato: { whatsapp: '+5561999990000', creci: null }, numeros: { contatos_30d: 14, visitas_30d: null },
    });
    if (caminho === '/pagina' && metodo === 'PUT') {
      const corpo = JSON.parse(opcoes.body);
      window.puts.push(corpo);
      e.blocos = corpo.blocos;
      e.tema = corpo.tema_visual ?? e.tema;
      e.nome = corpo.nome_exibicao;
      e.endereco = corpo.endereco;
      if (window.portaoPut) await window.portaoPut;
      return visao();
    }
    if (caminho === '/pagina') return visao();
    if (caminho === '/pagina/previa') return {
      publicada: !!e.publicada_em,
      pagina: { endereco: 'corretor', nome: 'Corretor Exemplo', creci: null, telefone: '+5561999990000', cor: '#12302F', foto_url: null, url_formulario: null, tema_visual: e.tema, blocos: e.blocos.filter((b) => b.ativo) },
      imoveis: [{ codigo: 'IM-0001', titulo: 'Casa 4 quartos', tipo: 'casa', situacao: 'ativo', preco_c: 145000000, bairro: 'Jardim Botânico', cidade: 'Brasília', quartos: 4, area_util_m2: 320, vagas: 2, capa: null }],
    };
    if (caminho === '/imoveis') return { dados: [{ codigo: 'IM-0001', titulo: 'Casa 4 quartos', tipo: 'casa', publicado_pagina: true }, { codigo: 'IM-0002', titulo: 'Apto', tipo: 'apartamento', publicado_pagina: true }, ...(e.imoveisNovos ?? [])] };
    if (caminho === '/agentes') return { agentes: [{ modelo: 'atendente_site', nome: 'Atendente do site', estado: e.atendente, pode_ligar: true, bloqueio: null, versao: e.versao, ...e.agente }] };
    if (caminho === '/agentes/atendente_site') {
      const corpo = JSON.parse(opcoes.body);
      window.patches = (window.patches ?? []).concat(corpo);
      e.atendente = corpo.ligado ? 'ligado' : 'desligado';
      e.versao += 1;
      return { modelo: 'atendente_site', estado: e.atendente, pode_ligar: true, bloqueio: null, versao: e.versao };
    }
    if (caminho === '/pagina/numeros') {
      const dias = Number(new URLSearchParams(rota.split('?')[1]).get('dias'));
      const resposta = { dias, fuso: 'America/Sao_Paulo', visitas: e.medindo ? dias : null, cliques_whatsapp: e.medindo ? 2 : null, contatos: 1, medindo_desde: '2026-01-01T12:00:00.000Z',
        horarios: { linhas: ['seg','ter','qua','qui','sex','sab','dom'], colunas: ['6h','9h','12h','15h','18h','21h'], matriz: Array.from({ length: 7 }, () => [0,0,0,0,1,0]), total: dias, truncado: false, frase: 'Suas visitas se concentram em terça e quinta, das 18h às 21h.' },
        fontes: [{ fonte: 'instagram', visitas: 3 }, { fonte: 'Sem origem no link', visitas: 1 }] };
      if (window.segurarDias === dias) await new Promise((ok) => (window.liberarNumeros = ok));
      return resposta;
    }
    if (caminho === '/pagina/despublicar') { e.publicada_em = null; return {}; }
    if (caminho === '/pagina/publicar') { e.publicada_em = '2026-11-04T12:00:00.000Z'; return { imoveis_publicados: 2 }; }
    if (caminho === '/pagina/atualizar') { e.medindo = true; return { imoveis_publicados: 2 }; }
    return {};
}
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
const MOLDURA = 'pc-moldura{display:block}pc-moldura>urbi-hospedeiro{display:block;min-width:0;grid-row:1}pc-moldura>[slot=esquerda]{grid-column:1}pc-moldura>[slot=direita]{grid-column:3}';
// O primitivo do teste, na sombra do `pc-moldura`, onde a folha do documento não entra.
const TRES_COLUNAS = `<script>customElements.define('urbi-3-colunas', class extends HTMLElement { connectedCallback() { this.style.cssText = 'display:grid;grid-template-columns:minmax(0,1fr) 0 minmax(0,1fr);gap:8px;width:100%'; } });</script>`;

async function montar(pw: any, viewport: { width: number; height: number }, rota = '/pagina') {
  const pacote = await build({ stdin: { contents: ENTRADA, resolveDir: process.cwd(), loader: 'ts' }, bundle: true, write: false, format: 'iife', target: 'es2022', tsconfig: 'tsconfig.json', logLevel: 'silent' });
  const html = `<!doctype html><html><head><meta charset="utf-8"><style>${MOLDURA}</style></head><body><div id="raiz"></div>${TRES_COLUNAS}<script>${pacote.outputFiles[0].text}</script></body></html>`;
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
      const c = document.querySelector('pc-moldura')!.shadowRoot!.querySelector('urbi-3-colunas')!;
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
    assert.match(quem.texto, /Corretor Exemplo .*Atendo no Sudoeste\..*WhatsApp: \+5561999990000 .*sem CRECI/);
    // R5-21: nome e frase se mudam em Seu perfil; a explicação de onde muda cada um saiu.
    assert.doesNotMatch(quem.texto, /você muda/);
    assert.match(quem.texto, /Editar em Ajustes › Seu perfil/);
    assert.equal(quem.destinos.at(-1), '/portal_corretor/ajustes?aba=conta', 'o atalho do fim do cartão (antes dele, o do aviso de CRECI)');

    assert.deepEqual(await linhas(pagina), [...BLOCOS.map((b) => b.tipo), 'atendente']);
    const apoio = (tipo: string) => pagina.evaluate((x: string) => (window as any).texto((window as any).todos(document, `[data-bloco="${x}"]`)[0]), tipo);
    assert.match(await apoio('destaques'), /1 imóvel escolhido · 2 imóveis marcados para a página/);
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

    // Sua marca só promete a cor e a foto: o nome da Página se muda na aba Endereço.
    const marca = await pagina.evaluate(() => (window as any).texto((window as any).todos(document, 'urbi-card[titulo="Sua marca"]')[0]));
    assert.match(marca, /A cor e a foto vêm da sua marca, as mesmas do Estúdio, das seleções e do portal\./);
    assert.doesNotMatch(marca, /o nome/);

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
    assert.equal(await pagina.evaluate(() => document.querySelector('urbi-qrcode')!.getAttribute('conteudo')), 'https://corretor.exemplo/portal_corretor/p?c=corretor');
    assert.equal(await pagina.evaluate(() => document.querySelector('urbi-prosa a')!.getAttribute('target')), '_blank');
    // O endereço quebra inteiro no celular (`pre`), e o molde não põe espaço nem quebra em volta dele.
    const endereco = () => pagina.evaluate(() => {
      const e = document.querySelector('urbi-prosa[papel="mono"]')!;
      return { pre: e.hasAttribute('pre'), texto: e.textContent, link: !!e.querySelector('a') };
    });
    const inteiro = { pre: true, texto: 'https://corretor.exemplo/portal_corretor/p?c=corretor' };
    assert.deepEqual(await endereco(), { ...inteiro, link: true });
    const chave = (v: boolean) => pagina.evaluate((v: boolean) => document.querySelector('[data-bloco="no-ar"] urbi-toggle')!.dispatchEvent(new CustomEvent('urbi-toggle:change', { detail: v })), v);
    await chave(false);
    await esperar();
    assert.ok(await pagina.evaluate(() => (window as any).chamadas.includes('POST /pagina/despublicar')));
    assert.equal(await pagina.evaluate(() => document.querySelector('#cabecalho p')!.textContent), 'Fora do ar.');
    assert.deepEqual(await endereco(), { ...inteiro, link: false });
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
    assert.equal(await pagina.evaluate(() => !!document.querySelector('pc-moldura, pc-previa-pagina')), false);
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

// ── Corridas, falhas e rascunhos ──────────────────────────────────────────────

type Tela = Awaited<ReturnType<typeof montar>>;

/** Um teste com a tela montada, que fecha o navegador e confere que nenhum erro escapou. */
const naTela = (nome: string, rota: string, fn: (x: Tela) => Promise<void>, viewport = { width: 1440, height: 900 }) =>
  test(nome, async (t) => {
    const pw = playwright();
    if (!pw) return t.skip('Playwright não instalado neste ambiente');
    const x = await montar(pw, viewport, rota);
    try {
      await fn(x);
      await semEstilo(x.pagina);
      assert.deepEqual(x.erros, []);
    } finally {
      await x.navegador.close();
    }
  });

const segurar = (p: any, chave: string) => p.evaluate((c: string) => (window as any).segurar(c), chave);
const soltar = (p: any, chave: string) => p.evaluate((c: string) => (window as any).soltar(c), chave);
const falhar = (p: any, chave: string, erro = {}) => p.evaluate(([c, e]: any) => (window as any).falhar(c, e), [chave, erro]);
const chamadas = (p: any, trecho: string) => p.evaluate((x: string) => (window as any).chamadas.filter((c: string) => c.startsWith(x)).length, trecho) as Promise<number>;
const alertas = (p: any) => p.evaluate(() => (window as any).alertas.length) as Promise<number>;
const kpisDe = (p: any) => p.evaluate(() => (window as any).todos(document, 'urbi-kpi').map((k: Element) => k.getAttribute('valor'))) as Promise<string[]>;
const textoEsq = (p: any) => p.evaluate(() => (window as any).texto(document.querySelector('urbi-hospedeiro[slot="esquerda"]'))) as Promise<string>;
/** Como o `urbi-toggle` de verdade: a chave já virou (`checked`) quando o evento sai. */
const virar = (p: any, bloco: string, v: boolean) =>
  p.evaluate(([b, v]: any) => {
    const c = document.querySelector(`[data-bloco="${b}"] urbi-toggle`) as any;
    c.checked = v;
    c.dispatchEvent(new CustomEvent('urbi-toggle:change', { detail: v }));
  }, [bloco, v]);
const ligada = (p: any, bloco: string) => p.evaluate((b: string) => (document.querySelector(`[data-bloco="${b}"] urbi-toggle`) as any)?.checked ?? null, bloco) as Promise<boolean | null>;
const janelaDe = (p: any) => p.evaluate(() => document.querySelector('urbi-modal[data-janela="bloco"]')?.getAttribute('title') ?? null) as Promise<string | null>;
const etiquetas = (p: any) =>
  p.evaluate(() => (window as any).todos(document, '[data-bloco] urbi-badge').map((b: Element) => b.closest('[data-bloco]')!.getAttribute('data-bloco'))) as Promise<string[]>;
const digitado = (p: any) => p.evaluate(() => document.querySelector('urbi-modal urbi-textarea')!.getAttribute('valor')) as Promise<string>;
const digitarTexto = (p: any, valor: string) =>
  p.evaluate((v: string) => document.querySelector('urbi-modal urbi-textarea')!.dispatchEvent(new CustomEvent('urbi:input-change', { detail: { valor: v } })), valor);
const fecharJanela = (p: any) => p.evaluate(() => document.querySelector('urbi-modal')!.dispatchEvent(new CustomEvent('urbi-modal:close')));
const fechaPeloFundo = (p: any) => p.evaluate(() => (document.querySelector('urbi-modal') as any).closeOnBackdrop) as Promise<boolean>;
const abrirBloco = async ({ pagina, esperar }: Tela, nome: string) => {
  await clicar(pagina, `Editar ${nome}`);
  await esperar();
};
/** Digita no bloco e fecha a janela sem salvar. */
const rascunhar = async (x: Tela, nome: string, valor: string) => {
  await abrirBloco(x, nome);
  await digitarTexto(x.pagina, valor);
  await fecharJanela(x.pagina);
  await x.esperar();
};

naTela('Números: Atualizar agora faz a aba reler no período escolhido', '/pagina?aba=endereco&dias=7', async ({ pagina, esperar }) => {
  await pagina.evaluate(() => ((window as any).estado.medindo = false));
  await aba(pagina, 'numeros');
  await esperar();
  assert.deepEqual(await kpisDe(pagina), ['—', '1', '—']);
  assert.equal(await chamadas(pagina, 'GET /pagina/numeros?dias=7'), 1, '`?dias=7` abre em 7');
  assert.equal(await pagina.evaluate(() => document.querySelector('urbi-hospedeiro[slot="esquerda"] urbi-chips-atalho')!.getAttribute('ativo')), '7');
  await aba(pagina, 'endereco');
  await clicar(pagina, 'Atualizar agora');
  await esperar();
  await aba(pagina, 'numeros');
  await esperar();
  assert.equal(await chamadas(pagina, 'GET /pagina/numeros?dias=7'), 2);
  assert.deepEqual(await kpisDe(pagina), ['7', '1', '2']);
});

for (const antes of [true, false]) {
  naTela(`Números: a leitura em voo antes da ação é descartada (chega ${antes ? 'antes' : 'depois'} de voltar à aba)`, '/pagina?aba=endereco', async ({ pagina, esperar }) => {
    const chegar = async () => {
      await soltar(pagina, 'GET /pagina/numeros');
      await esperar();
    };
    await pagina.evaluate(() => ((window as any).estado.medindo = false));
    await segurar(pagina, 'GET /pagina/numeros');
    await aba(pagina, 'numeros');
    await esperar();
    await aba(pagina, 'endereco');
    await clicar(pagina, 'Atualizar agora');
    await esperar();
    if (antes) await chegar();
    await aba(pagina, 'numeros');
    await esperar();
    assert.deepEqual(await kpisDe(pagina), ['30', '1', '2'], 'leitura nova, sem ficar carregando');
    if (!antes) await chegar();
    assert.deepEqual(await kpisDe(pagina), ['30', '1', '2'], 'a resposta velha não entra');
  });
}

naTela('Números: publicar e tirar do ar também invalidam; ação que falha mantém os lidos', '/pagina?aba=numeros', async ({ pagina, esperar }) => {
  await aba(pagina, 'endereco');
  await falhar(pagina, 'POST /pagina/atualizar');
  await clicar(pagina, 'Atualizar agora');
  await esperar();
  assert.equal(await alertas(pagina), 1);
  await aba(pagina, 'numeros');
  await esperar();
  assert.equal(await chamadas(pagina, 'GET /pagina/numeros'), 1, 'não releu');
  assert.deepEqual(await kpisDe(pagina), ['30', '1', '2']);

  // A Página muda de no ar para fora do ar (ou volta) por fora: uma gravação de bloco traz a visão nova, sem invalidar nada.
  const mudarPorFora = async (publicada_em: string | null) => {
    await pagina.evaluate((p: string | null) => ((window as any).estado.publicada_em = p), publicada_em);
    await aba(pagina, 'conteudo');
    await clicar(pagina, 'Descer Apresentação');
    await esperar();
  };
  const verNumeros = async () => {
    await aba(pagina, 'numeros');
    await esperar();
  };

  // Só tirar do ar.
  await aba(pagina, 'endereco');
  await virar(pagina, 'no-ar', false);
  await esperar();
  await verNumeros();
  assert.deepEqual(await kpisDe(pagina), [], 'fora do ar, sem números');
  assert.match(await textoEsq(pagina), /[Pp]ublique/);
  assert.equal(await chamadas(pagina, 'GET /pagina/numeros'), 1, 'fora do ar não lê');
  await mudarPorFora('2026-11-05T12:00:00.000Z');
  await verNumeros();
  assert.equal(await chamadas(pagina, 'GET /pagina/numeros'), 2, 'tirar do ar invalidou os lidos');

  // Só publicar.
  await mudarPorFora(null);
  await aba(pagina, 'endereco');
  await virar(pagina, 'no-ar', true);
  await esperar();
  assert.equal(await chamadas(pagina, 'POST /pagina/publicar'), 1);
  await verNumeros();
  assert.equal(await chamadas(pagina, 'GET /pagina/numeros'), 3, 'publicar invalidou os lidos');
});

naTela('Números: erro ao ler mostra o erro, e Tentar de novo mostra que está carregando já no toque', '/pagina?aba=endereco', async ({ pagina, esperar }) => {
  await falhar(pagina, 'GET /pagina/numeros', { status: 500 });
  await aba(pagina, 'numeros');
  await esperar();
  assert.match(await textoEsq(pagina), /Não foi possível carregar os números agora\./);
  assert.deepEqual(await kpisDe(pagina), []);
  await segurar(pagina, 'GET /pagina/numeros');
  await clicar(pagina, 'Tentar de novo');
  await esperar();
  assert.match(await textoEsq(pagina), /Carregando os números…/);
  assert.doesNotMatch(await textoEsq(pagina), /Não foi possível/);
  await soltar(pagina, 'GET /pagina/numeros');
  await esperar();
  assert.deepEqual(await kpisDe(pagina), ['30', '1', '2']);
});

naTela('Rascunho por bloco: abrir, salvar e descartar um não mexe no outro', '/pagina', async (x) => {
  const { pagina, esperar } = x;
  await rascunhar(x, 'Apresentação', 'Rascunho A');
  await abrirBloco(x, 'Sobre mim');
  assert.deepEqual(await etiquetas(pagina), ['apresentacao']);
  assert.equal(await digitado(pagina), '', 'o outro bloco abre limpo');
  assert.equal(await fechaPeloFundo(pagina), true, 'o rascunho do outro bloco não prende esta janela');
  await digitarTexto(pagina, 'Rascunho B');
  await esperar();
  assert.equal(await fechaPeloFundo(pagina), false);
  assert.deepEqual(await etiquetas(pagina), ['apresentacao', 'sobre']);

  await clicar(pagina, 'Salvar bloco');
  await esperar();
  const enviados = await pagina.evaluate(() => (window as any).puts.at(-1).blocos.filter((b: any) => ['apresentacao', 'sobre'].includes(b.tipo)).map((b: any) => b.texto));
  assert.deepEqual(enviados, ['Atendo no Sudoeste.', 'Rascunho B'], 'o rascunho do outro bloco não vai junto');
  assert.deepEqual(await etiquetas(pagina), ['apresentacao']);

  await rascunhar(x, 'Sobre mim', 'Rascunho B2');
  await abrirBloco(x, 'Apresentação');
  assert.equal(await digitado(pagina), 'Rascunho A');
  await clicar(pagina, 'Descartar');
  await esperar();
  assert.equal(await janelaDe(pagina), null);
  assert.deepEqual(await etiquetas(pagina), ['sobre']);
  await abrirBloco(x, 'Apresentação');
  assert.equal(await digitado(pagina), 'Atendo no Sudoeste.');
});

for (const falha of [false, true]) {
  naTela(`Rascunho: o salvar em voo ${falha ? 'falha' : 'termina bem'} com outro bloco aberto`, '/pagina', async (x) => {
    const { pagina, esperar } = x;
    await abrirBloco(x, 'Apresentação');
    await digitarTexto(pagina, 'Rascunho A');
    await segurar(pagina, 'PUT /pagina');
    if (falha) await falhar(pagina, 'PUT /pagina');
    await esperar();
    await clicar(pagina, 'Salvar bloco');
    await fecharJanela(pagina);
    await abrirBloco(x, 'Sobre mim');
    await digitarTexto(pagina, 'Rascunho B');
    await soltar(pagina, 'PUT /pagina');
    await esperar();
    assert.equal(await janelaDe(pagina), 'Bloco: Sobre mim', 'a janela do outro bloco segue aberta');
    assert.equal(await digitado(pagina), 'Rascunho B');
    assert.deepEqual(await etiquetas(pagina), falha ? ['apresentacao', 'sobre'] : ['sobre']);
    assert.equal(await alertas(pagina), falha ? 1 : 0);
    await fecharJanela(pagina);
    await abrirBloco(x, 'Apresentação');
    assert.equal(await digitado(pagina), 'Rascunho A', falha ? 'o digitado ficou' : 'o salvo');
  });
}

naTela('Rascunho: fica ao sair e voltar na mesma conta e não aparece na outra', '/pagina', async (x) => {
  const { pagina, esperar } = x;
  await rascunhar(x, 'Apresentação', 'Rascunho A');
  await rascunhar(x, 'Sobre mim', 'Rascunho B');
  await pagina.evaluate(() => (window as any).abrir());
  await esperar();
  assert.deepEqual(await etiquetas(pagina), ['apresentacao', 'sobre']);
  await pagina.evaluate(() => { const w = window as any; w.conta = 200; w.abrir(); });
  await esperar();
  assert.deepEqual(await etiquetas(pagina), []);
  await abrirBloco(x, 'Apresentação');
  assert.equal(await digitado(pagina), 'Atendo no Sudoeste.');
});

naTela('Bloco: com a gravação em voo, Descartar não age; quando ela falha, volta', '/pagina', async (x) => {
  const { pagina, esperar } = x;
  const descartarDesabilitado = () =>
    pagina.evaluate(() => (window as any).todos(document, 'urbi-modal urbi-botao').find((b: Element) => b.textContent!.trim() === 'Descartar').hasAttribute('desabilitado'));
  await abrirBloco(x, 'Apresentação');
  await digitarTexto(pagina, 'Rascunho A');
  await esperar();
  assert.equal(await descartarDesabilitado(), false);
  await segurar(pagina, 'PUT /pagina');
  await falhar(pagina, 'PUT /pagina');
  await clicar(pagina, 'Salvar bloco');
  await esperar();
  assert.equal(await descartarDesabilitado(), true);
  await clicar(pagina, 'Descartar');
  await esperar();
  assert.equal(await janelaDe(pagina), 'Bloco: Apresentação');
  assert.equal(await digitado(pagina), 'Rascunho A');
  assert.deepEqual(await etiquetas(pagina), ['apresentacao']);

  await soltar(pagina, 'PUT /pagina');
  await esperar();
  assert.equal(await descartarDesabilitado(), false);
  await clicar(pagina, 'Descartar');
  await esperar();
  assert.equal(await janelaDe(pagina), null);
  assert.deepEqual(await etiquetas(pagina), []);
});

naTela('Bloco: a gravação que falha mantém a janela e o digitado; a chave volta', '/pagina', async (x) => {
  const { pagina, esperar } = x;
  await falhar(pagina, 'PUT /pagina');
  await virar(pagina, 'imoveis', false);
  await esperar();
  assert.equal(await ligada(pagina, 'imoveis'), true, 'a chave volta');
  assert.equal(await alertas(pagina), 1);

  await abrirBloco(x, 'Apresentação');
  await digitarTexto(pagina, 'Rascunho A');
  await falhar(pagina, 'PUT /pagina');
  await clicar(pagina, 'Salvar bloco');
  await esperar();
  assert.equal(await janelaDe(pagina), 'Bloco: Apresentação');
  assert.equal(await digitado(pagina), 'Rascunho A');
  assert.equal(await alertas(pagina), 2);
});

naTela('Bloco: a chave que grava muda o ativo só daquele bloco', '/pagina', async ({ pagina, esperar }) => {
  await virar(pagina, 'imoveis', false);
  await esperar();
  assert.deepEqual(await pagina.evaluate(() => (window as any).puts.map((p: any) => p.blocos)), [BLOCOS.map((b) => (b.tipo === 'imoveis' ? { ...b, ativo: false } : b))]);
  assert.equal(await ligada(pagina, 'imoveis'), false);
});

naTela('Endereço: Mudar o endereço grava sem tocar no nome, e recusado reabre com o digitado', '/pagina?aba=endereco', async ({ pagina, esperar }) => {
  const digitados = { endereco: '  Exemplo-Imoveis ' };
  await pagina.evaluate((v: unknown) => (window as any).respostas.push(v), digitados);
  await falhar(pagina, 'PUT /pagina', { status: 409, codigo: 'ENDERECO_EM_USO', message: 'Este endereço já está em uso.' });
  await clicar(pagina, 'Mudar o endereço');
  await esperar();
  const formularios = await pagina.evaluate(() => (window as any).formularios.map((f: any) => ({ valores: f.campos.map((c: any) => c.valor), mensagem: f.mensagem ?? '' })));
  assert.equal(formularios.length, 2, 'reabriu');
  // R5-21: só o endereço; o nome se muda em Seu perfil.
  assert.deepEqual(formularios[0].valores, ['corretor']);
  assert.deepEqual(formularios[1].valores, [digitados.endereco]);
  assert.match(formularios[1].mensagem, /Este endereço já está em uso\./);
  assert.equal(await chamadas(pagina, 'PUT /pagina'), 1);

  await pagina.evaluate((v: unknown) => (window as any).respostas.push(v), digitados);
  await clicar(pagina, 'Mudar o endereço');
  await esperar();
  const enviados = await pagina.evaluate(() => (window as any).puts.map((p: any) => [p.nome_exibicao, p.endereco, p.blocos]));
  assert.deepEqual(enviados, [['Corretor Exemplo', 'exemplo-imoveis', BLOCOS]]);
});

naTela('Destaques: os imóveis são relidos a cada entrada, e a leitura da entrada anterior não vale', '/pagina', async (x) => {
  const { pagina, esperar } = x;
  const escolhas = () => pagina.evaluate(() => (window as any).todos(document.querySelector('urbi-modal'), 'urbi-checkbox').map((c: Element) => c.getAttribute('label')!.split(' ')[0])) as Promise<string[]>;
  const entrar = async () => {
    await fecharJanela(pagina);
    await pagina.evaluate(() => (window as any).abrir());
    await esperar();
  };
  const marcar = (...codigos: string[]) =>
    pagina.evaluate((c: string[]) => ((window as any).estado.imoveisNovos = c.map((codigo) => ({ codigo, titulo: 'Novo', tipo: 'casa', publicado_pagina: true }))), codigos);

  await abrirBloco(x, 'Imóveis em destaque');
  assert.deepEqual(await escolhas(), ['IM-0001', 'IM-0002']);
  await marcar('IM-0003');
  await entrar();
  await abrirBloco(x, 'Imóveis em destaque');
  assert.deepEqual(await escolhas(), ['IM-0001', 'IM-0002', 'IM-0003'], 'relidos na entrada nova');

  // A leitura presa da entrada anterior não impede a nova nem a sobrescreve.
  await entrar();
  await segurar(pagina, 'GET /imoveis');
  await abrirBloco(x, 'Imóveis em destaque');
  await marcar('IM-0003', 'IM-0004');
  await entrar();
  await abrirBloco(x, 'Imóveis em destaque');
  const novos = ['IM-0001', 'IM-0002', 'IM-0003', 'IM-0004'];
  assert.deepEqual(await escolhas(), novos);
  await soltar(pagina, 'GET /imoveis');
  await esperar();
  assert.deepEqual(await escolhas(), novos, 'a resposta velha não entra');
});

naTela('Atendente: a leitura antiga não sobrescreve a gravação concluída', '/pagina', async ({ pagina, esperar }) => {
  await segurar(pagina, 'GET /agentes');
  await pagina.evaluate(() => (window as any).abrir());
  await esperar();
  await virar(pagina, 'atendente', false);
  await esperar();
  await soltar(pagina, 'GET /agentes');
  await esperar();
  assert.equal(await ligada(pagina, 'atendente'), false);
  await virar(pagina, 'atendente', true);
  await esperar();
  assert.deepEqual(await pagina.evaluate(() => (window as any).patches.map((c: any) => c.versao)), [3, 4], 'a versão gravada também fica');
});

naTela('Atendente: a gravação que falha devolve a chave, e o conflito de versão relê', '/pagina', async ({ pagina, esperar }) => {
  await falhar(pagina, 'PATCH /agentes/atendente_site');
  await virar(pagina, 'atendente', false);
  await esperar();
  assert.equal(await ligada(pagina, 'atendente'), true);
  assert.equal(await alertas(pagina), 1);

  // Mudou em outro lugar: desligado, versão 9.
  await pagina.evaluate(() => Object.assign((window as any).estado, { atendente: 'desligado', versao: 9 }));
  await falhar(pagina, 'PATCH /agentes/atendente_site', { status: 409, codigo: 'VERSAO_CONFLITO' });
  await virar(pagina, 'atendente', false);
  await esperar();
  assert.equal(await alertas(pagina), 1, 'conflito é aviso, não alerta');
  assert.match(await pagina.evaluate(() => (window as any).avisos.at(-1)), /mudou em outro lugar/);
  assert.equal(await ligada(pagina, 'atendente'), false);
  await virar(pagina, 'atendente', true);
  await esperar();
  assert.deepEqual(await pagina.evaluate(() => (window as any).patches), [{ ligado: true, versao: 9 }]);
});

naTela('Atendente: bloqueado, a chave desligada não liga e a linha diz por quê; sem poder ligar, sem chave', '/pagina', async ({ pagina, esperar }) => {
  const reabrir = async (atendente: string, agente: Record<string, unknown>) => {
    await pagina.evaluate(([a, b]: any) => { const w = window as any; Object.assign(w.estado, { atendente: a, agente: b }); w.abrir(); }, [atendente, agente]);
    await esperar();
    return pagina.evaluate(() => {
      const l = document.querySelector('[data-bloco="atendente"]')!;
      return { chave: l.querySelector('urbi-toggle')?.hasAttribute('disabled') ?? null, texto: (window as any).texto(l) };
    });
  };
  const frases = { pagina_fora_do_ar: /Publique a Página para ligar\./, ia_indisponivel: /A IA do Atendente ainda não foi liberada nesta instância\./ };
  for (const [bloqueio, frase] of Object.entries(frases)) {
    const desligado = await reabrir('desligado', { bloqueio });
    assert.equal(desligado.chave, true, `${bloqueio}: não dá para ligar`);
    assert.match(desligado.texto, frase);
    const aindaLigado = await reabrir('ligado', { bloqueio });
    assert.equal(aindaLigado.chave, false, `${bloqueio}: ligado, ainda dá para desligar`);
    assert.match(aindaLigado.texto, frase);
  }
  assert.equal((await reabrir('desligado', { pode_ligar: false })).chave, null);
});

naTela('Endereço: cancelar Tirar do ar não chama a rota e a chave volta a ligada', '/pagina?aba=endereco', async ({ pagina, esperar }) => {
  await pagina.evaluate(() => ((window as any).confirma = false));
  await virar(pagina, 'no-ar', false);
  await esperar();
  assert.equal(await chamadas(pagina, 'POST /pagina/despublicar'), 0);
  assert.equal(await ligada(pagina, 'no-ar'), true);
});

naTela('Aparência: tema recusado volta ao salvo e mostra a frase', '/pagina?aba=aparencia', async ({ pagina, esperar }) => {
  const emUso = () => pagina.evaluate(() => (window as any).todos(document, 'urbi-card[selecionado]').map((c: Element) => c.getAttribute('data-modelo')));
  const naPrevia = () => pagina.evaluate(() => (document.querySelector('pc-previa-pagina') as any).previa.pagina.tema_visual);
  await falhar(pagina, 'PUT /pagina', { codigo: 'DADOS_INVALIDOS' });
  await segurar(pagina, 'PUT /pagina');
  await pagina.evaluate(() => document.querySelector('urbi-card[data-modelo="moderno"]')!.dispatchEvent(new CustomEvent('urbi:card-click')));
  await esperar();
  assert.equal(await naPrevia(), 'moderno', 'a prévia muda na hora');
  await soltar(pagina, 'PUT /pagina');
  await esperar();
  assert.deepEqual(await emUso(), ['miami']);
  assert.equal(await naPrevia(), 'miami');
  assert.equal(await pagina.evaluate(() => document.querySelector('urbi-banner[variante="erro"]')!.textContent), 'Recusado no teste.');
});

naTela('Cabeçalho com a Página no ar: Abrir a Página, Copiar o link e Tirar do ar', '/pagina', async ({ pagina, esperar }) => {
  await pagina.evaluate(() => {
    const w = window as any;
    w.open = (...a: unknown[]) => void (w.abertas = a);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: async (t: string) => void (w.copiado = t) }, configurable: true });
  });
  const menu = () => pagina.evaluate(() => (window as any).todos(document, '#cabecalho urbi-dropdown-item').map((i: Element) => i.textContent!.trim()));
  const escolher = (rotulo: string) =>
    pagina.evaluate((r: string) => (window as any).todos(document, '#cabecalho urbi-dropdown-item').find((i: Element) => i.textContent!.trim() === r).dispatchEvent(new CustomEvent('urbi:dropdown-select')), rotulo);
  assert.deepEqual((await menu()).slice(0, 2), ['Copiar o link', 'Tirar do ar']);
  const link = 'https://corretor.exemplo/portal_corretor/p?c=corretor';
  await clicar(pagina, 'Abrir a Página');
  assert.deepEqual(await pagina.evaluate(() => (window as any).abertas), [link, '_blank', 'noopener']);
  await escolher('Copiar o link');
  await esperar();
  assert.equal(await pagina.evaluate(() => (window as any).copiado), link);
  assert.equal(await pagina.evaluate(() => (window as any).avisos.at(-1)), 'Link copiado.');
  await escolher('Tirar do ar');
  await esperar();
  assert.equal(await chamadas(pagina, 'POST /pagina/despublicar'), 1);
  assert.equal((await menu()).includes('Tirar do ar'), false, 'fora do ar, sem as ações da Página no ar');
});

naTela('No celular: Subir, Descer e Editar pelo menu da linha, e a prévia fechada a cada entrada', '/pagina', async ({ pagina, esperar }) => {
  const itens = (bloco: string) => pagina.evaluate((b: string) => (window as any).todos(document, `[data-bloco="${b}"] urbi-dropdown-item`).map((i: Element) => i.textContent!.trim()), bloco);
  const escolher = async (bloco: string, rotulo: string) => {
    await pagina.evaluate(([b, r]: string[]) => (window as any).todos(document, `[data-bloco="${b}"] urbi-dropdown-item`).find((i: Element) => i.textContent!.trim() === r).dispatchEvent(new CustomEvent('urbi:dropdown-select')), [bloco, rotulo]);
    await esperar();
  };
  const ordem = () => pagina.evaluate(() => (window as any).puts.at(-1).blocos.slice(0, 2).map((b: any) => b.tipo));
  assert.deepEqual(await itens('apresentacao'), ['Descer Apresentação', 'Editar Apresentação'], 'a primeira não sobe');
  await escolher('apresentacao', 'Descer Apresentação');
  assert.deepEqual(await ordem(), ['destaques', 'apresentacao']);
  await escolher('apresentacao', 'Subir Apresentação');
  assert.deepEqual(await ordem(), ['apresentacao', 'destaques']);
  await escolher('apresentacao', 'Editar Apresentação');
  assert.equal(await janelaDe(pagina), 'Bloco: Apresentação');
  await fecharJanela(pagina);

  const previa = () => pagina.evaluate(() => !!document.querySelector('urbi-modal[data-janela="previa"]'));
  await clicar(pagina, 'Ver a prévia');
  await esperar();
  assert.equal(await previa(), true);
  await pagina.evaluate(() => (window as any).abrir());
  await esperar();
  assert.equal(await previa(), false);
}, { width: 390, height: 844 });

for (const largura of [1289, 390]) {
  naTela(`Fora do ar (${largura} px): "Mudar o endereço" abre o endereço e "Editar nome e foto" abre Seu perfil (#504)`, '/pagina', async ({ pagina, esperar }) => {
    await pagina.setViewportSize({ width: largura, height: 844 });
    await pagina.evaluate(async () => {
      const w = window as any;
      w.estado.publicada_em = null;
      await w.abrir();
    });
    await esperar();
    if (largura === 390) { await clicar(pagina, 'Ver a prévia'); await esperar(); }
    const vazio = () => pagina.evaluate(() => (window as any).todos(document.body, 'urbi-botao').map((b: Element) => b.textContent!.trim()));
    const botoes = await vazio();
    assert.ok(!botoes.includes('Editar a página'), botoes.join(' | '));
    await clicar(pagina, 'Editar nome e foto');
    await esperar();
    assert.deepEqual(await pagina.evaluate(() => [location.pathname + location.search, (window as any).formularios.length]), ['/portal_corretor/ajustes?aba=conta', 0]);
    await clicar(pagina, 'Mudar o endereço');
    await esperar();
    assert.deepEqual(await pagina.evaluate(() => (window as any).formularios.map((f: any) => f.titulo)), ['Endereço da página']);
  });
}
