import { test, type TestContext } from 'node:test';
import assert from 'node:assert/strict';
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
      return { m, rotulos: w.rotulos(), botao: !!w.botao(w.modal(), 'Marcar visita') };
    });
    assert.deepEqual(f.m, ['Agendar', ['ligacao', 'mensagem', 'retorno', 'reuniao', 'tarefa', 'visita'], 101, 'Ana']);
    assert.deepEqual([f.rotulos, f.botao], [['O que fazer', 'Tipo', 'Cliente (opcional)', 'Imóvel (opcional)', 'Local (opcional)'], true]);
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
