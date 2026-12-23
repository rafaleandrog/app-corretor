import { test, type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { montar, ORIGEM, playwright } from './apoio-app-chromium';

// As janelas da rodada 5 (R5-04, #448) no app inteiro, no Chromium: o Assistente e o Buscar em `urbi-janela`, Nova
// tarefa e Nova visita em `urbi-modal`, montados uma vez pelo `index.ts`, fora das telas. Os primitivos são elementos
// sem registro: o teste mede a estrutura e os eventos, não larguras em pixel. Sem Playwright, pula.

const COMPUTADOR = { width: 1440, height: 900 };
const CELULAR = { width: 390, height: 844 };

async function noApp(t: TestContext, fn: (pagina: any) => Promise<void>) {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const { navegador, pagina, erros } = await montar(pw);
  try {
    await pagina.addInitScript(() => {
      const w = window as any;
      w.avisos = [];
      w.posts = [];
      const naoAchou = async () => { throw Object.assign(new Error('Não encontrado.'), { status: 404, codigo: 'NAO_ENCONTRADO' }); };
      w.respostas = {
        'GET /envios': async () => ({ dados: [] }),
        'GET /selecoes': async () => ({ dados: [] }),
        'GET /contatos/101': async () => ({
          contato: { id: 101, nome: 'Ana', telefone: null, email: null, papeis: 'comprador', temperatura: null, origem_canal: null, proximo_passo: null, proximo_passo_em: null, criado_em: '2026-10-01T12:00:00Z', ultimo_contato_em: null, observacoes: null, perfil_busca: null },
          negocios: [], atividades: [], visitas: [], linha_do_tempo: [], consentimento: null, abordagem: null, classificacoes: [],
        }),
      };
      let atual: any;
      // Cada rota em `respostas` (função do pedido) vence a resposta simulada do apoio.
      Object.defineProperty(window, 'urbiVerso', {
        configurable: true,
        get: () => atual,
        set: (v) => {
          const api = v.api;
          v.api = async (rota: string, o: any = {}) => {
            const chave = `${o.method ?? 'GET'} ${rota.split('?')[0]}`;
            if (o.method === 'POST') w.posts.push([rota, o.body ? JSON.parse(o.body) : null]);
            if (w.respostas[chave]) return w.respostas[chave](rota, o);
            // O resto do cliente e do imóvel 101 (IA, portal, qualidade) não interessa aqui: "não encontrado".
            return /^\/(contatos|imoveis)\/101(\/|$)/.test(rota) ? naoAchou() : api(rota, o);
          };
          atual = v;
        },
      });
      w.J = (titulo: string) => w.app.shadowRoot.querySelector(`urbi-janela[titulo="${titulo}"]`);
      w.aberta = (titulo: string) => !!w.J(titulo)?.hasAttribute('aberta');
      w.modal = () => w.app.shadowRoot.querySelector('urbi-modal');
      w.emitir = async (el: Element, evento: string, detail: unknown = {}) => {
        el.dispatchEvent(new CustomEvent(evento, { detail, bubbles: true, composed: true }));
        await w.app.updateComplete;
      };
      w.botao = (raiz: Element, texto: string) => [...raiz.querySelectorAll('urbi-botao')].find((b) => b.textContent!.trim() === texto) as HTMLElement;
      w.campo = (rotulo: string) => w.modal().querySelector(`[label="${rotulo}"], [rotulo="${rotulo}"]`);
      w.rotulos = () => [...w.modal().querySelectorAll('[label], [rotulo]')].map((e: any) => e.getAttribute('label') ?? e.getAttribute('rotulo'));
      w.cabecalho = (nome: string) => w.app.shadowRoot.querySelector(`urbi-shell-page > [slot="actions"] urbi-botao[ariaLabel="${nome}"]`).click();
      w.criar = (rotulo: string) =>
        [...w.app.shadowRoot.querySelectorAll('urbi-dropdown-item')].find((e: any) => e.textContent.trim() === rotulo).dispatchEvent(new CustomEvent('urbi:dropdown-select', { bubbles: true, composed: true }));
    });
    await fn(pagina);
    assert.deepEqual(erros, []);
  } finally {
    await navegador.close();
  }
}

const ir = async (pagina: any, endereco: string) => {
  await pagina.goto(`${ORIGEM}/portal_corretor${endereco}`);
  await pagina.waitForTimeout(200);
};

test('abrir e fechar o Assistente não muda coluna nenhuma nem recria a tela, no computador e no celular', async (t) => {
  await noApp(t, async (pagina) => {
    for (const tamanho of [COMPUTADOR, CELULAR]) {
      await pagina.setViewportSize(tamanho);
      for (const endereco of ['/', '/para-voce', '/clientes', '/clientes?item=101', '/clientes?visao=funil', '/imoveis', '/estudio', '/pagina', '/numeros', '/ajustes']) {
        await ir(pagina, endereco);
        const r = await pagina.evaluate(async () => {
          const w = window as any;
          const espera = () => new Promise((ok) => setTimeout(ok, 60));
          // Os elementos do corpo da página (o cabeçalho muda a cor do botão) e as larguras de cada um.
          const corpo = () => [...w.app.shadowRoot.querySelector('urbi-shell-page').children].filter((e: Element) => e.getAttribute('slot') !== 'actions').flatMap((e: Element) => [e, ...e.querySelectorAll('*')]);
          const larguras = (els: Element[]) => els.map((e) => ['slot', 'gap', 'largura-esquerda', 'largura-direita', 'painel-ativo'].map((a) => e.getAttribute(a)).join('|')).join();
          const antes = corpo();
          const l = larguras(antes);
          const mesmos = () => { const c = corpo(); return c.length === antes.length && c.every((e, i) => e === antes[i]) && larguras(c) === l; };
          w.cabecalho('Abrir o Assistente');
          await espera();
          const aberto = [w.aberta('Assistente'), mesmos()];
          await w.emitir(w.J('Assistente'), 'urbi:janela-fechar', { motivo: 'botao' });
          await espera();
          return { n: antes.length, aberto, fechado: [w.aberta('Assistente'), mesmos()], naTela: !!w.app.shadowRoot.querySelector('urbi-shell-page urbi-janela') };
        });
        assert.ok(r.n > 0, endereco);
        assert.deepEqual([r.aberto, r.fechado], [[true, true], [false, true]], `${endereco} a ${tamanho.width} px`);
        assert.equal(r.naTela, false, 'a janela mora fora das telas');
      }
    }
  });
});

test('o rascunho de um formulário e o texto digitado no Assistente sobrevivem a abrir, fechar e navegar', async (t) => {
  await noApp(t, async (pagina) => {
    await ir(pagina, '/imoveis/novo');
    const r = await pagina.evaluate(async () => {
      const w = window as any;
      const codigo = () => w.achar('urbi-input[label="Seu código (opcional)"]');
      codigo().dispatchEvent(new CustomEvent('urbi:input-change', { detail: { valor: 'CASA-7' }, bubbles: true, composed: true }));
      const antes = codigo();
      const redator = w.achar('urbi-redator');
      w.cabecalho('Abrir o Assistente');
      await w.app.updateComplete;
      w.cabecalho('Fechar o Assistente');
      await new Promise((ok) => setTimeout(ok, 60));
      const mesmo = codigo() === antes;
      w.urbiVerso.navegarSub('/ajustes');
      await new Promise((ok) => setTimeout(ok, 100));
      return { mesmo, valor: antes.getAttribute('valor') ?? antes.valor, redator: redator === w.achar('urbi-redator') };
    });
    assert.deepEqual(r, { mesmo: true, valor: 'CASA-7', redator: true });
  });
});

test('/assistente abre a janela sobre o Início; quem não é corretor não tem janela nenhuma', async (t) => {
  await noApp(t, async (pagina) => {
    await ir(pagina, '/assistente');
    assert.deepEqual(await pagina.evaluate(() => [(window as any).aberta('Assistente'), (window as any).app.shadowRoot.querySelector('urbi-shell-page').getAttribute('titulo')]), [true, 'Início']);
    for (const roles of [['negociador'], ['operacao']]) {
      await pagina.addInitScript((r: string[]) => ((window as any).ROLES = r), roles);
      await ir(pagina, '/');
      await pagina.keyboard.press('a');
      await pagina.keyboard.press('/');
      assert.equal(await pagina.evaluate(() => (window as any).app.shadowRoot.querySelectorAll('urbi-janela, urbi-modal').length), 0, roles[0]);
    }
  });
});

test('Assistente: perguntas só na conversa vazia; a proposta tem o botão com o nome da ação; confirmar grava; posição lembrada', async (t) => {
  await noApp(t, async (pagina) => {
    await ir(pagina, '/clientes');
    const r = await pagina.evaluate(async () => {
      const w = window as any;
      const espera = () => new Promise((ok) => setTimeout(ok, 60));
      const corpo = { tipo: 'ligacao', titulo: 'Ligar', quando: '2027-01-30T12:00:00.000Z' };
      w.respostas['POST /assistente/perguntar'] = async () => ({ resposta: 'Certo.', artigos: [], tela: { sub: '/imoveis', nome: 'Imóveis' }, acao: { tipo: 'criar_atividade', resumo: 'Criar ligação “Ligar”.', rota: '/atividades', corpo } });
      w.respostas['POST /atividades'] = async () => ({ id: 9 });
      w.cabecalho('Abrir o Assistente');
      await espera();
      const j = w.J('Assistente');
      const chips = j.querySelector('urbi-chips-atalho');
      const vazia = [chips.opcoes.length, !!j.querySelector('urbi-chat')];
      const pergunta = chips.opcoes[1].id;
      const campo = j.querySelector('urbi-redator');
      await w.emitir(chips, 'urbi:chip-atalho:click', { id: pergunta });
      const preencheu = [campo.valorInicial === pergunta, w.posts.length];
      // Apagado pelo corretor, o mesmo chip preenche de novo.
      await w.emitir(campo, 'urbi:redator-rascunho', { texto: '', mencoes: [] });
      const limpo = campo.valorInicial;
      await w.emitir(chips, 'urbi:chip-atalho:click', { id: pergunta });
      const deNovo = campo.valorInicial === pergunta;
      await campo.aoEnviar({ texto: pergunta });
      await espera();
      const chat = j.querySelector('urbi-chat');
      const comResposta = {
        chips: !!j.querySelector('urbi-chips-atalho'), itens: chat.itens.length, semRedator: chat.hasAttribute('sem-redator'),
        botoes: [...j.querySelectorAll('urbi-botao')].map((b: any) => b.textContent.trim()), campo: j.querySelector('urbi-redator') === campo, slot: campo.getAttribute('slot'),
      };
      w.botao(j, 'Criar a ligação').click();
      await espera();
      await w.emitir(j, 'urbi:janela-movida', { posicao: { x: 40, y: 50 } });
      await w.emitir(j, 'urbi:janela-fechar', { motivo: 'esc' });
      w.cabecalho('Abrir o Assistente');
      await espera();
      return { vazia, preencheu, limpo, deNovo, comResposta, posts: w.posts.slice(1), corpo, fim: j.textContent.includes('Vou fazer isto'), itens: j.querySelector('urbi-chat').itens.length, posicao: j.posicao };
    });
    assert.deepEqual(r.vazia, [3, false]);
    assert.deepEqual([r.preencheu, r.limpo, r.deNovo], [[true, 0], '', true]);
    assert.deepEqual(r.comResposta, { chips: false, itens: 2, semRedator: true, botoes: ['Criar a ligação', 'Cancelar', 'Ir para Imóveis'], campo: true, slot: 'rodape' });
    assert.deepEqual(r.posts, [['/atividades', r.corpo]]);
    assert.equal(r.fim, false, 'confirmada, a proposta sai');
    assert.deepEqual([r.itens, r.posicao], [3, { x: 40, y: 50 }], 'a conversa e a posição ficam');
  });
});

test('Buscar: três grupos; Enter abre o primeiro, mesmo antes de a resposta chegar; a atrasada não vence; erro tenta de novo', async (t) => {
  await noApp(t, async (pagina) => {
    await ir(pagina, '/');
    await pagina.evaluate(() => {
      const w = window as any;
      w.buscas = [];
      w.respostas['GET /busca'] = (rota: string) =>
        new Promise((ok, falhar) => w.buscas.push({ q: new URLSearchParams(rota.split('?')[1]).get('q'), falhar: () => falhar(Object.assign(new Error('x'), { status: 503 })), responder: (r: any) => ok({ clientes: [], imoveis: [], negociacoes: [], ...r }) }));
      w.digitar = (valor: string) => w.emitir(w.J('Buscar').querySelector('urbi-input'), 'urbi:input-change', { valor });
      w.enter = () => w.J('Buscar').querySelector('urbi-input').dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, composed: true }));
      w.linhas = () => [...w.J('Buscar').querySelectorAll('urbi-stack')].map((g: any) => [g.querySelector('urbi-prosa').textContent, g.querySelector('urbi-lista').itens.length]);
    });
    const aberta = () => pagina.evaluate(() => (window as any).aberta('Buscar'));
    const texto = () => pagina.evaluate(() => (window as any).J('Buscar').textContent);
    await pagina.keyboard.press('/');
    await pagina.waitForTimeout(50);
    assert.equal(await aberta(), true, 'a tecla / abre');
    assert.deepEqual(await pagina.evaluate(() => ['ancora', 'largura', 'focar-ao-abrir'].map((a) => (window as any).J('Buscar').getAttribute(a))), ['centro', '560', '']);
    assert.match(await texto(), /Digite pelo menos 2 letras[\s\S]*Enter abre o primeiro resultado/);

    // Um pedido por pausa; curto demais, nenhum.
    await pagina.evaluate(async () => { const w = window as any; await w.digitar('a'); await w.digitar('an'); await w.digitar('ana'); });
    await pagina.waitForTimeout(350);
    await pagina.evaluate(() => (window as any).digitar('ana b'));
    await pagina.waitForTimeout(350);
    assert.deepEqual(await pagina.evaluate(() => (window as any).buscas.map((b: any) => b.q)), ['ana', 'ana b']);
    // A segunda responde primeiro; a de "ana", atrasada, não a troca.
    await pagina.evaluate(async () => {
      const w = window as any;
      w.buscas[1].responder({ clientes: [{ id: 101, nome: 'Ana B', telefone: null, email: null }], imoveis: [{ id: 5, codigo: 'IM-5', titulo: 'Casa', bairro: null }], negociacoes: [{ id: 3, codigo: 'NG-3', contato_nome: 'Ana B', imovel_codigo: null, imovel_titulo: null }] });
      await new Promise((ok) => setTimeout(ok, 30));
      w.buscas[0].responder({ clientes: [] });
      await new Promise((ok) => setTimeout(ok, 30));
    });
    assert.deepEqual(await pagina.evaluate(() => (window as any).linhas()), [['Clientes', 1], ['Imóveis', 1], ['Negociações', 1]]);

    // Enter com a busca nova em voo: espera por ela e abre o primeiro dela, não o da lista anterior.
    await pagina.evaluate(() => (window as any).digitar('casa'));
    await pagina.evaluate(() => (window as any).enter());
    await pagina.waitForTimeout(350);
    assert.equal(await aberta(), true, 'espera a resposta');
    await pagina.evaluate(() => (window as any).buscas[2].responder({ imoveis: [{ id: 101, codigo: 'IM-1', titulo: 'Casa', bairro: null }] }));
    await pagina.waitForTimeout(100);
    assert.deepEqual([await aberta(), await pagina.evaluate(() => location.pathname)], [false, '/portal_corretor/imoveis/101']);

    // Reabre vazia, pelo botão. Falhou: "Tentar de novo" repete o mesmo termo. Nada achado é frase.
    await pagina.evaluate(() => (window as any).cabecalho('Buscar'));
    await pagina.waitForTimeout(50);
    assert.match(await texto(), /Digite pelo menos 2 letras/);
    await pagina.evaluate(() => (window as any).digitar('zz'));
    await pagina.waitForTimeout(350);
    await pagina.evaluate(() => (window as any).buscas[3].falhar());
    await pagina.waitForTimeout(50);
    assert.match(await texto(), /Não foi possível buscar agora/);
    await pagina.evaluate(() => (window as any).botao((window as any).J('Buscar'), 'Tentar de novo').click());
    await pagina.waitForTimeout(50);
    await pagina.evaluate(() => (window as any).buscas[4].responder({}));
    await pagina.waitForTimeout(50);
    assert.match(await texto(), /Nada encontrado para “zz”/);
    await pagina.evaluate(() => (window as any).enter());
    assert.equal(await aberta(), true, 'Enter sem resultado não faz nada');
    await pagina.setViewportSize(CELULAR);
    await pagina.waitForTimeout(100);
    assert.doesNotMatch(await texto(), /Enter abre/, 'no celular não há tecla a anunciar');
  });
});

test('Nova tarefa: tipos, Local só na reunião, data no fuso da conta antes e depois das 18h, e a recusa mantém o digitado', async (t) => {
  await noApp(t, async (pagina) => {
    // 13h em São Paulo e, no fuso da conta (Tóquio), 1h da manhã do dia seguinte.
    const casos = [
      { fuso: 'America/Sao_Paulo', agora: '2026-12-23T16:00:00Z', ativo: 'hoje', quando: '2026-12-23T21:00:00.000Z', aviso: 'Tarefa criada para hoje, 18h.' },
      { fuso: 'Asia/Tokyo', agora: '2026-12-23T16:00:00Z', ativo: 'hoje', quando: '2026-12-24T09:00:00.000Z', aviso: 'Tarefa criada para hoje, 18h.' },
      { fuso: 'America/Sao_Paulo', agora: '2026-12-23T22:00:00Z', ativo: 'amanha', quando: '2026-12-24T12:00:00.000Z', aviso: 'Tarefa criada para amanhã, 9h.' },
    ];
    for (const c of casos) {
      await pagina.clock.setFixedTime(new Date(c.agora));
      await pagina.addInitScript((fuso: string) => ((window as any).FUSO = fuso), c.fuso);
      await pagina.addInitScript(() => ((window as any).respostas['GET /conta'] = async () => ({ fuso: (window as any).FUSO, configuracoes: {} })));
      await ir(pagina, '/clientes');
      await pagina.evaluate(() => (window as any).criar('Nova tarefa'));
      await pagina.waitForTimeout(50);
      const r = await pagina.evaluate(async () => {
        const w = window as any;
        const inicial = { titulo: w.modal().getAttribute('title'), rotulos: w.rotulos(), tipos: w.campo('Tipo').opcoes.map((o: any) => o.rotulo), ativo: w.modal().querySelector('urbi-chips-atalho').getAttribute('ativo'), fora: w.modal().closeOnBackdrop };
        w.botao(w.modal(), 'Salvar tarefa').click();
        await w.app.updateComplete;
        const semTexto = [w.campo('O que fazer').getAttribute('erro'), w.posts.length];
        await w.emitir(w.campo('Tipo'), 'urbi:select-change', { valor: 'reuniao' });
        const naReuniao = w.rotulos();
        await w.emitir(w.campo('O que fazer'), 'urbi:input-change', { valor: ' Reunir com a Ana ' });
        await w.emitir(w.campo('Local'), 'urbi:input-change', { valor: 'Escritório' });
        // Escolher Hoje depois das 18h: a janela diz para quando fica.
        await w.emitir(w.modal().querySelector('urbi-chips-atalho'), 'urbi:chip-atalho:click', { id: 'hoje' });
        const dica = /Já passa das 18h: fica para amanhã, 9h/.test(w.modal().textContent);
        // Recusada: a janela continua com o digitado e a frase do erro.
        w.respostas['POST /atividades'] = async () => { throw Object.assign(new Error('x'), { status: 500 }); };
        w.botao(w.modal(), 'Salvar tarefa').click();
        await new Promise((ok) => setTimeout(ok, 30));
        const recusada = [!!w.modal().querySelector('urbi-banner[variante="erro"]'), w.campo('O que fazer').getAttribute('valor'), w.campo('Local').getAttribute('valor'), w.avisos.length];
        w.respostas['POST /atividades'] = async () => ({ id: 9 });
        w.campo('O que fazer').dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, composed: true }));
        await new Promise((ok) => setTimeout(ok, 30));
        return { inicial, semTexto, naReuniao, dica, recusada, fechou: !w.modal(), post: w.posts.at(-1), n: w.posts.length, avisos: w.avisos };
      });
      const caso = `${c.agora} em ${c.fuso}`;
      assert.deepEqual(r.inicial, { titulo: 'Nova tarefa', rotulos: ['O que fazer', 'Tipo', 'Cliente (opcional)'], tipos: ['Tarefa', 'Ligação', 'Reunião', 'Retorno', 'Mensagem'], ativo: c.ativo, fora: false }, caso);
      assert.deepEqual(r.semTexto, ['Escreva o que fazer.', 0]);
      assert.deepEqual(r.naReuniao, ['O que fazer', 'Tipo', 'Cliente (opcional)', 'Local']);
      assert.equal(r.dica, c.ativo === 'amanha', caso);
      assert.deepEqual(r.recusada, [true, ' Reunir com a Ana ', 'Escritório', 0]);
      assert.deepEqual([r.fechou, r.n, r.post, r.avisos], [true, 2, ['/atividades', { tipo: 'reuniao', titulo: 'Reunir com a Ana', quando: c.quando, local: 'Escritório' }], [c.aviso]], caso);
    }
  });
});

test('Nova visita: cliente e dia obrigatórios; grava com o imóvel e abre a ficha; o Agendar da ficha tem todos os tipos e o cliente', async (t) => {
  await noApp(t, async (pagina) => {
    await ir(pagina, '/');
    await pagina.evaluate(() => (window as any).criar('Nova visita'));
    await pagina.waitForTimeout(50);
    const r = await pagina.evaluate(async () => {
      const w = window as any;
      const inicial = [w.modal().getAttribute('title'), ...w.rotulos(), w.campo('Hora').getAttribute('valor')];
      w.botao(w.modal(), 'Marcar visita').click();
      await w.app.updateComplete;
      const erros = [w.campo('Cliente').getAttribute('erro'), w.campo('Dia').getAttribute('erro'), w.posts.length];
      const achados = await w.campo('Imóvel (opcional)').buscar('casa', new AbortController().signal);
      await w.emitir(w.campo('Cliente'), 'urbi:seletor-objeto-selecionou', { id: 101, id_legivel: 'Ana' });
      await w.emitir(w.campo('Imóvel (opcional)'), 'urbi:seletor-objeto-selecionou', achados[0]);
      await w.emitir(w.campo('Dia'), 'urbi:input-data-change', { valor: '2027-01-30' });
      await w.emitir(w.campo('Hora'), 'urbi:input-change', { valor: '15:00' });
      w.respostas['POST /atividades'] = async () => ({ id: 9, contato_id: 101 });
      w.botao(w.modal(), 'Marcar visita').click();
      await new Promise((ok) => setTimeout(ok, 100));
      return { inicial, erros, achados, post: w.posts.at(-1), quando: new Date('2027-01-30T15:00:00').toISOString(), avisos: w.avisos, url: location.pathname + location.search };
    });
    assert.deepEqual(r.inicial, ['Nova visita', 'Cliente', 'Imóvel (opcional)', 'Dia', 'Hora', 'Local (opcional)', '10:00']);
    assert.deepEqual(r.erros, ['Escolha o cliente.', 'Escolha o dia.', 0]);
    assert.deepEqual(r.achados, [{ id: 101, id_legivel: 'IM-100 · Casa CONTA 100' }]);
    assert.deepEqual(r.post, ['/atividades', { tipo: 'visita', titulo: 'Visita', quando: r.quando, contato_id: 101, imovel_id: 101 }]);
    assert.deepEqual([r.avisos, r.url], [['Visita marcada para 30/01, 15h.'], '/portal_corretor/clientes?item=101']);

    // A ficha: "Agendar" abre a mesma janela com o cliente já escolhido e também marca visita, com imóvel e local.
    await ir(pagina, '/clientes?item=101&secao=negocios');
    const f = await pagina.evaluate(async () => {
      const w = window as any;
      w.achar('urbi-botao[ariaLabel="Agendar"]').click();
      await w.app.updateComplete;
      const m = [w.modal().getAttribute('title'), w.campo('Tipo').opcoes.map((o: any) => o.valor).sort(), w.campo('Cliente (opcional)').valor, w.campo('Cliente (opcional)').getAttribute('rotulo-valor')];
      await w.emitir(w.campo('Tipo'), 'urbi:select-change', { valor: 'visita' });
      const botao = !!w.botao(w.modal(), 'Marcar visita');
      const rotulos = w.rotulos();
      // Visita sem cliente não sai, também aqui; trocado o tipo, o cliente volta a ser opcional e sem erro.
      const posts = w.posts.length;
      const obrigatorio = [w.campo('Cliente').hasAttribute('obrigatorio')];
      await w.emitir(w.campo('O que fazer'), 'urbi:input-change', { valor: 'Visitar' });
      await w.emitir(w.campo('Cliente'), 'urbi:seletor-objeto-limpou');
      w.botao(w.modal(), 'Marcar visita').click();
      await w.app.updateComplete;
      const semCliente = [w.campo('Cliente').getAttribute('erro'), w.posts.length - posts];
      await w.emitir(w.campo('Tipo'), 'urbi:select-change', { valor: 'ligacao' });
      const opcional = w.campo('Cliente (opcional)');
      obrigatorio.push(opcional.hasAttribute('obrigatorio'));
      return { m, rotulos, botao, obrigatorio, semCliente, erro: opcional.getAttribute('erro') };
    });
    assert.deepEqual(f.m, ['Agendar', ['ligacao', 'mensagem', 'retorno', 'reuniao', 'tarefa', 'visita'], 101, 'Ana']);
    assert.deepEqual([f.rotulos, f.botao], [['O que fazer', 'Tipo', 'Cliente', 'Imóvel (opcional)', 'Local (opcional)'], true]);
    assert.deepEqual([f.obrigatorio, f.semCliente, f.erro], [[true, false], ['Escolha o cliente.', 0], '']);
  });
});

test('conta trocada com a janela aberta ou o envio em voo: Nova tarefa e Nova visita fecham em silêncio e nada vai à conta nova', async (t) => {
  await noApp(t, async (pagina) => {
    for (const opcao of ['Nova tarefa', 'Nova visita']) {
      for (const emVoo of [false, true]) {
        await ir(pagina, '/clientes');
        await pagina.evaluate((o: string) => (window as any).criar(o), opcao);
        await pagina.waitForTimeout(50);
        const r = await pagina.evaluate(async (voo: boolean) => {
          const w = window as any;
          const m = w.modal();
          let soltar = (_v: unknown) => {};
          w.respostas['POST /atividades'] = () => new Promise((ok) => (soltar = ok));
          const buscar = w.campo('Cliente') ? w.campo('Cliente').buscar : w.campo('Cliente (opcional)').buscar;
          if (w.campo('O que fazer')) await w.emitir(w.campo('O que fazer'), 'urbi:input-change', { valor: 'X' });
          else {
            await w.emitir(w.campo('Cliente'), 'urbi:seletor-objeto-selecionou', { id: 101, id_legivel: 'Ana' });
            await w.emitir(w.campo('Dia'), 'urbi:input-data-change', { valor: '2027-01-30' });
          }
          const salvar = w.botao(m, 'Salvar tarefa') ?? w.botao(m, 'Marcar visita');
          if (voo) salvar.click();
          await w.app.updateComplete;
          w.trocarConta(200);
          await new Promise((ok) => setTimeout(ok, 100));
          salvar.click();
          soltar({ id: 9, contato_id: 101 });
          await new Promise((ok) => setTimeout(ok, 100));
          return { modal: !!w.modal(), posts: w.posts.length, avisos: w.avisos, alertas: w.alertas ?? [], url: location.search, lista: await buscar('a', new AbortController().signal) };
        }, emVoo);
        assert.deepEqual(r, { modal: false, posts: emVoo ? 1 : 0, avisos: [], alertas: [], url: '', lista: [] }, `${opcao}${emVoo ? ' em voo' : ''}`);
      }
    }
  });
});

/** Na página: a ficha 101 com um negócio, o editor de valores aberto com um rascunho, e as leituras dela contadas. */
async function comFicha(pagina: any, endereco = '/clientes?item=101&secao=negocios') {
  await ir(pagina, endereco);
  await pagina.evaluate(async () => {
    const w = window as any;
    const ler = w.respostas['GET /contatos/101'];
    w.lidas = 0;
    w.respostas['GET /contatos/101'] = async () => {
      w.lidas++;
      const f = await ler();
      return { ...f, negocios: [{ id: 5, titulo: 'Compra', pipeline: 'compra', etapa_id: 1, etapa_nome: 'Novo', etapa_tipo: 'aberta', valor_estimado_c: 100000 }] };
    };
    w.espera = (ms = 80) => new Promise((ok) => setTimeout(ok, ms));
    w.gravar = (contato_id: number | null) => (w.respostas['POST /atividades'] = async () => ({ id: 9, contato_id }));
    w.gravar(101);
    w.preencher = async (cliente: number | null, tipo?: string) => {
      if (tipo) await w.emitir(w.campo('Tipo'), 'urbi:select-change', { valor: tipo });
      if (w.campo('O que fazer')) await w.emitir(w.campo('O que fazer'), 'urbi:input-change', { valor: 'Ligar' });
      else await w.emitir(w.campo('Dia'), 'urbi:input-data-change', { valor: '2027-01-30' });
      const c = w.campo('Cliente') ?? w.campo('Cliente (opcional)');
      if (cliente) await w.emitir(c, 'urbi:seletor-objeto-selecionou', { id: cliente, id_legivel: 'X' });
      else await w.emitir(c, 'urbi:seletor-objeto-limpou');
    };
    w.salvar = async () => {
      (w.botao(w.modal(), 'Salvar tarefa') ?? w.botao(w.modal(), 'Marcar visita')).click();
      await w.espera();
    };
    w.propor = async (rota = '/atividades') => {
      w.respostas['POST /assistente/perguntar'] = async () => ({ resposta: 'Certo.', artigos: [], tela: null, acao: { tipo: 'criar_atividade', resumo: 'Ligar.', rota, corpo: { tipo: 'ligacao' } } });
      if (!w.aberta('Assistente')) w.cabecalho('Abrir o Assistente');
      await w.app.updateComplete;
      await w.J('Assistente').querySelector('urbi-redator').aoEnviar({ texto: 'x' });
      await w.espera();
    };
    w.anuncios = [];
    window.addEventListener('pc:tarefa-criada', (e: any) => w.anuncios.push(e.detail?.contato_id));
  });
}

test('atividade criada com a ficha do cliente aberta: só ela relê, uma vez, e a tela, a aba e o rascunho ficam', async (t) => {
  await noApp(t, async (pagina) => {
    await comFicha(pagina);
    const r = await pagina.evaluate(async () => {
      const w = window as any;
      // Relê uma vez com a resposta nova (o negócio) e abre o editor de valores, com um rascunho.
      window.dispatchEvent(new CustomEvent('pc:tarefa-criada', { detail: { contato_id: 101 } }));
      await w.espera();
      w.anuncios.length = 0;
      const ficha = w.achar('pc-ficha-contato-foco');
      const lado = w.achar('pc-ficha-contato-contexto');
      // O editor é desenhado pelo `urbi-lista` (sem registro aqui): o rascunho é lido no estado que ele mostra.
      const estado = ficha.ficha;
      estado.editarValores(estado.s.ficha.negocios[0]);
      estado.digitarValor('valor', '7.777,00');
      const url = location.pathname + location.search;
      const historico = history.length;
      const saida: Record<string, unknown> = {};
      const passo = async (nome: string, fn: () => Promise<void>) => {
        const [lidas, anuncios] = [w.lidas, w.anuncios.length];
        await fn();
        const mesma = w.achar('pc-ficha-contato-foco') === ficha && ficha.isConnected && w.achar('pc-ficha-contato-contexto') === lado 
          && ficha.ficha === estado && estado.s.editando === 5 && estado.s.rascunho.valor === '7.777,00' && estado.s.aba === 'negocios';
        saida[nome] = [w.lidas - lidas, w.anuncios.slice(anuncios), mesma, location.pathname + location.search === url && history.length === historico];
      };
      const abrir: Record<string, () => void> = {
        'Nova tarefa': () => w.criar('Nova tarefa'),
        'Nova visita': () => w.criar('Nova visita'),
        Agendar: () => w.achar('urbi-botao[ariaLabel="Agendar"]').click(),
      };
      const focos: unknown[] = [];
      for (const [nome, clicar] of Object.entries(abrir)) {
        await passo(nome, async () => {
          clicar();
          await w.app.updateComplete;
          focos.push((w.campo('Cliente') ?? w.campo('Cliente (opcional)')).valor);
          await w.preencher(101);
          await w.salvar();
        });
      }
      await passo('Agendar visita', async () => { abrir.Agendar(); await w.app.updateComplete; await w.preencher(101, 'visita'); await w.salvar(); });
      await passo('Assistente', async () => { await w.propor(); w.botao(w.J('Assistente'), 'Criar a ligação').click(); await w.espera(); });
      await passo('Assistente, outra rota', async () => { await w.propor('/estudio/pecas/1/agendar'); w.botao(w.J('Assistente'), 'Criar a ligação').click(); await w.espera(); });
      // De outro cliente, ou sem cliente: anunciada, e esta ficha não relê.
      w.gravar(102);
      await passo('Agendar para outro', async () => { abrir.Agendar(); await w.app.updateComplete; await w.preencher(102); await w.salvar(); });
      await passo('Assistente para outro', async () => { await w.propor(); w.botao(w.J('Assistente'), 'Criar a ligação').click(); await w.espera(); });
      w.gravar(null);
      await passo('sem cliente', async () => { abrir['Nova tarefa'](); await w.app.updateComplete; await w.preencher(null); await w.salvar(); });
      return { saida, focos };
    });
    const desta = [1, [101], true, true];
    assert.deepEqual(r.focos, [101, 101, 101], 'o Criar traz o cliente em foco');
    assert.deepEqual(r.saida, {
      'Nova tarefa': desta, 'Nova visita': desta, Agendar: desta, 'Agendar visita': desta, Assistente: desta,
      'Assistente, outra rota': [0, [], true, true],
      'Agendar para outro': [0, [102], true, true], 'Assistente para outro': [0, [102], true, true], 'sem cliente': [0, [null], true, true],
    });

    // Fora da tela, a ficha para de ouvir. Nova visita de um cliente que não está na tela abre a ficha dele.
    const fora = await pagina.evaluate(async () => {
      const w = window as any;
      w.urbiVerso.navegarSub('/imoveis');
      await w.espera();
      const antes = w.lidas;
      window.dispatchEvent(new CustomEvent('pc:tarefa-criada', { detail: { contato_id: 101 } }));
      await w.espera();
      const parada = w.lidas - antes;
      w.gravar(101);
      w.criar('Nova visita');
      await w.app.updateComplete;
      await w.preencher(101);
      await w.salvar();
      return [parada, location.pathname + location.search];
    });
    assert.deepEqual(fora, [0, '/portal_corretor/clientes?item=101']);
  });
});

test('à direita do Funil, a tarefa só relê o cliente e a Nova visita vai à ficha dele; pelo caminho antigo, a ficha fica', async (t) => {
  await noApp(t, async (pagina) => {
    const FICHA = '/portal_corretor/clientes?item=101';
    const FUNIL = '/portal_corretor/clientes?visao=funil&item=101';
    const casos = [
      ['/clientes?visao=funil&item=101', 'pc-ficha-contato-funil', 'Nova tarefa', FUNIL],
      ['/clientes?visao=funil&item=101', 'pc-ficha-contato-funil', 'Nova visita', FICHA],
      ['/clientes/101', 'pc-ficha-contato-foco', 'Nova tarefa', FICHA],
      ['/clientes/101', 'pc-ficha-contato-foco', 'Nova visita', FICHA],
    ];
    for (const [endereco, coluna, opcao, destino] of casos) {
      await comFicha(pagina, endereco);
      const r = await pagina.evaluate(async ([o, c]: string[]) => {
        const w = window as any;
        const antes = w.achar(c);
        w.criar(o);
        await w.app.updateComplete;
        await w.preencher(101);
        await w.salvar();
        return { havia: !!antes, mesma: w.achar(c) === antes, lidas: w.lidas, ficha: !!w.achar('pc-ficha-contato-foco'), url: location.pathname + location.search };
      }, [opcao, coluna]);
      const caso = `${endereco}, ${opcao}`;
      const saiDoFunil = destino === FICHA && coluna === 'pc-ficha-contato-funil';
      assert.deepEqual([r.havia, r.mesma, r.ficha, r.url], [true, !saiDoFunil, destino === FICHA, destino], caso);
      // Ao sair do Funil, a coluna relê pelo aviso e a ficha nova lê ao abrir.
      assert.equal(r.lidas, saiDoFunil ? 2 : 1, caso);
    }
  });
});

test('conta trocada: a ficha não relê, e a confirmação do Assistente em voo não anuncia nada; o campo dele é recriado', async (t) => {
  await noApp(t, async (pagina) => {
    await comFicha(pagina);
    const r = await pagina.evaluate(async () => {
      const w = window as any;
      await w.propor();
      let soltar = (_v: unknown) => {};
      w.respostas['POST /atividades'] = () => new Promise((ok) => (soltar = ok));
      const campo = w.J('Assistente').querySelector('urbi-redator');
      w.botao(w.J('Assistente'), 'Criar a ligação').click();
      await w.espera();
      const enviados = w.posts.filter(([rota]: string[]) => rota === '/atividades').length;
      // Trocada a conta no shell e ainda não na tela: a ficha antiga ouve o aviso, e não lê.
      const antes = w.lidas;
      w.CONTA = 200;
      window.dispatchEvent(new CustomEvent('pc:tarefa-criada', { detail: { contato_id: 101 } }));
      const leuNaOutra = w.lidas - antes;
      w.anuncios.length = 0;
      w.trocarConta(200);
      await w.espera();
      soltar({ id: 9, contato_id: 101 });
      await w.espera();
      const novo = w.J('Assistente').querySelector('urbi-redator');
      return { enviados, leuNaOutra, anuncios: w.anuncios, avisos: w.avisos, campo: !!novo && novo !== campo, chat: !!w.J('Assistente').querySelector('urbi-chat') };
    });
    assert.deepEqual(r, { enviados: 1, leuNaOutra: 0, anuncios: [], avisos: [], campo: true, chat: false });
  });
});

test('pedir outra janela com uma aberta mantém o digitado; Cancelar e fechar não gravam; clique duplo grava uma vez', async (t) => {
  await noApp(t, async (pagina) => {
    await comFicha(pagina);
    const r = await pagina.evaluate(async () => {
      const w = window as any;
      const pedidos = [() => w.criar('Nova tarefa'), () => w.criar('Nova visita'), () => w.achar('urbi-botao[ariaLabel="Agendar"]').click()];
      const mantidos: unknown[] = [];
      for (const abrir of pedidos) {
        abrir();
        await w.app.updateComplete;
        const m = w.modal();
        const local = !w.campo('O que fazer');
        const rotulo = local ? 'Local (opcional)' : 'O que fazer';
        await w.emitir(w.campo(rotulo), 'urbi:input-change', { valor: 'digitado' });
        const titulo = m.getAttribute('title');
        for (const outra of pedidos) outra();
        await w.espera();
        w.app.requestUpdate();
        await w.app.updateComplete;
        mantidos.push(w.modal() === m && m.getAttribute('title') === titulo && w.campo(rotulo).getAttribute('valor') === 'digitado');
        // Cancelar numa, o × do modal nas outras.
        if (local) await w.emitir(m, 'urbi-modal:close');
        else w.botao(m, 'Cancelar').click();
        await w.espera();
        mantidos.push(!w.modal());
      }
      const semGravar = [w.posts.length, w.anuncios.length, w.lidas];
      // Com o POST em voo: o segundo clique não envia, e o × espera a resposta.
      let soltar = (_v: unknown) => {};
      w.respostas['POST /atividades'] = () => new Promise((ok) => (soltar = ok));
      w.criar('Nova tarefa');
      await w.app.updateComplete;
      await w.preencher(101);
      const salvar = w.botao(w.modal(), 'Salvar tarefa');
      salvar.click();
      salvar.click();
      await w.app.updateComplete;
      salvar.click();
      await w.emitir(w.modal(), 'urbi-modal:close');
      const emVoo = !!w.modal();
      soltar({ id: 9, contato_id: 101 });
      await w.espera();
      return { mantidos, semGravar, emVoo, posts: w.posts.length, anuncios: w.anuncios.length, fechou: !w.modal(), avisos: w.avisos.length };
    });
    assert.deepEqual(r, { mantidos: Array(6).fill(true), semGravar: [0, 0, 0], emVoo: true, posts: 1, anuncios: 1, fechou: true, avisos: 1 });
  });
});

test('quem pede uma janela com outra aberta recebe null, e a aberta segue até o fim', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const { outputFiles } = await build({
    stdin: { contents: "import * as n from './frontend/telas/nova-atividade'; window.N = n;", resolveDir: process.cwd(), loader: 'ts' },
    bundle: true, write: false, format: 'iife', target: 'es2022', tsconfig: 'tsconfig.json', logLevel: 'silent',
  });
  const navegador = await pw.chromium.launch();
  try {
    const pagina = await navegador.newPage();
    await pagina.addScriptTag({ content: `window.urbiVerso = { contexto: () => ({ contaEscrita: 100, roles: ['corretor'] }), api: async () => ({}) };${outputFiles[0].text}` });
    const r = await pagina.evaluate(async () => {
      const { abrirNovaTarefa, abrirNovaVisita, atividadeAberta } = (window as any).N;
      let primeira = 'aberta';
      void abrirNovaTarefa().then(() => (primeira = 'fechada'));
      // Quem ficasse esperando a janela aberta apareceria como 'preso', sem travar o teste.
      const logo = (p: Promise<unknown>) => Promise.race([p, new Promise((ok) => setTimeout(() => ok('preso'), 50))]);
      const outras = [await logo(abrirNovaTarefa()), await logo(abrirNovaVisita()), await logo(abrirNovaTarefa({ naFicha: true }))];
      return { outras, primeira, aberta: atividadeAberta() };
    });
    assert.deepEqual(r, { outras: [null, null, null], primeira: 'aberta', aberta: true });
  } finally {
    await navegador.close();
  }
});

test('o × fecha o Buscar; "Ir para" fecha a folha do Assistente no celular, e não a janela no computador', async (t) => {
  await noApp(t, async (pagina) => {
    for (const [tamanho, aberta] of [[COMPUTADOR, true], [CELULAR, false]] as const) {
      await pagina.setViewportSize(tamanho);
      await ir(pagina, '/clientes');
      const r = await pagina.evaluate(async () => {
        const w = window as any;
        const espera = () => new Promise((ok) => setTimeout(ok, 60));
        w.cabecalho('Buscar');
        await espera();
        const buscar = [w.aberta('Buscar')];
        await w.emitir(w.J('Buscar'), 'urbi:janela-fechar', { motivo: 'botao' });
        await espera();
        buscar.push(w.aberta('Buscar'));
        w.respostas['POST /assistente/perguntar'] = async () => ({ resposta: 'Veja.', artigos: [], tela: { sub: '/imoveis', nome: 'Imóveis' }, acao: null });
        w.cabecalho('Abrir o Assistente');
        await espera();
        await w.J('Assistente').querySelector('urbi-redator').aoEnviar({ texto: 'x' });
        await espera();
        w.botao(w.J('Assistente'), 'Ir para Imóveis').click();
        await espera();
        return { buscar, assistente: w.aberta('Assistente') };
      });
      assert.deepEqual(r, { buscar: [true, false], assistente: aberta }, `${tamanho.width} px`);
    }
  });
});

test('ficha do cliente com duas leituras sobrepostas: só a mais recente grava, e a atrasada não traz dado velho nem erro', async (t) => {
  await noApp(t, async (pagina) => {
    for (const atrasada of ['responde', 'falha'] as const) {
      await ir(pagina, '/clientes');
      const r = await pagina.evaluate(async (como: string) => {
        const w = window as any;
        const espera = () => new Promise((ok) => setTimeout(ok, 80));
        const base = await w.respostas['GET /contatos/101']();
        const leituras: { ok: (nome: string) => void; falha: () => void }[] = [];
        w.respostas['GET /contatos/101'] = () =>
          new Promise((ok, falhar) => leituras.push({
            ok: (nome) => ok({ ...base, contato: { ...base.contato, nome }, abordagem: { tipo: 'primeiro_contato', objetivo: 'Falar' } }),
            falha: () => falhar(Object.assign(new Error('x'), { status: 502 })),
          }));
        let sugestoes = 0;
        w.respostas['GET /contatos/101/mensagem-sugerida'] = async () => (sugestoes++, { mensagem: 'Oi', ia: false });
        // A primeira carga (por `?sugerir=1`) fica em voo, e a atividade criada pede a releitura.
        w.urbiVerso.navegarSub('/clientes?item=101&sugerir=1');
        await espera();
        window.dispatchEvent(new CustomEvent('pc:tarefa-criada', { detail: { contato_id: 101 } }));
        await espera();
        const s = w.achar('pc-ficha-contato-foco').ficha.s;
        leituras[1].ok('Nova');
        await espera();
        if (como === 'falha') leituras[0].falha();
        else leituras[0].ok('Velha');
        await espera();
        return { leituras: leituras.length, nome: s.ficha?.contato.nome, falha: !!s.falha, sugestoes, url: location.search };
      }, atrasada);
      assert.deepEqual(r, { leituras: 2, nome: 'Nova', falha: false, sugestoes: 1, url: '?item=101' }, `a atrasada ${atrasada}`);
    }
  });
});

test('escolher um resultado do Buscar fecha a folha do Assistente no celular, com o rascunho dele, e não a janela no computador', async (t) => {
  await noApp(t, async (pagina) => {
    for (const [tamanho, aberta] of [[COMPUTADOR, true], [CELULAR, false]] as const) {
      await pagina.setViewportSize(tamanho);
      await ir(pagina, '/clientes');
      const r = await pagina.evaluate(async () => {
        const w = window as any;
        const espera = (ms = 60) => new Promise((ok) => setTimeout(ok, ms));
        w.respostas['GET /busca'] = async () => ({ clientes: [], imoveis: [{ id: 101, codigo: 'IM-1', titulo: 'Casa', bairro: null }], negociacoes: [] });
        w.cabecalho('Abrir o Assistente');
        await espera();
        // O texto digitado mora no redator: o rascunho fica enquanto ele for o mesmo elemento.
        const redator = w.J('Assistente').querySelector('urbi-redator');
        w.cabecalho('Buscar');
        await espera();
        await w.emitir(w.J('Buscar').querySelector('urbi-input'), 'urbi:input-change', { valor: 'casa' });
        await espera(350);
        const lista = w.J('Buscar').querySelector('urbi-lista');
        await w.emitir(lista, 'urbi:lista-click', { item: lista.itens[0] });
        await espera();
        return { buscar: w.aberta('Buscar'), assistente: w.aberta('Assistente'), rascunho: w.J('Assistente').querySelector('urbi-redator') === redator, onde: location.pathname };
      });
      assert.deepEqual(r, { buscar: false, assistente: aberta, rascunho: true, onde: '/portal_corretor/imoveis/101' }, `${tamanho.width} px`);
    }
  });
});
