import { test } from 'node:test';
import assert from 'node:assert/strict';
import { montar, ORIGEM, playwright } from './apoio-app-chromium';

// Ficha do cliente (rodada 5, #458) no app inteiro, no Chromium: o combinado que só tem data, o botão "Enviar" até a
// lista ser relida, as horas no fuso da conta e onde fica "Registrar o retorno". O resto da ficha está em
// `ficha-cliente-chromium.test.ts`. Os primitivos não estão registrados aqui. Sem Playwright, pula.

/** Quarta, 23 de dezembro, 12h em Brasília; no navegador, em Tóquio, já é dia 24: hora no fuso errado aparece. */
const AGORA = '2026-12-23T15:00:00Z';
const FUSO_DA_CONTA = 'America/Sao_Paulo';
const FUSO_DO_NAVEGADOR = 'Asia/Tokyo';

const PREPARO = () => {
  const w = window as any;
  const pausa = (ms: number) => new Promise((ok) => setTimeout(ok, ms));
  /** Espera a condição valer; não valendo, o teste falha dizendo qual. O relógio é fixo: conta as voltas. */
  w.ate = async (condicao: () => unknown) => {
    for (let i = 0; i < 270; i++, await pausa(15)) if (condicao()) return;
    throw new Error(`não aconteceu: ${condicao}`);
  };
  w.CADASTRO = {};
  w.FICHA = {};
  w.NEGOCIACOES = [];
  w.ENVIOS = [];
  w.ENVIADOS = {};
  w.FALHAR = [];
  w.PRENDER = () => null;
  w.escritas = [];
  w.avisos = [];
  w.alertas = [];
  w.urbiVerso.notificar = (texto: string) => void w.avisos.push(texto);
  w.urbiVerso.alertar = async (a: unknown) => void w.alertas.push(a);
  const base = w.urbiVerso.api;
  const responder = (metodo: string, caminho: string, corpo: any): unknown => {
    if (caminho === '/contatos/101') {
      return {
        contato: { id: 101, nome: 'Ana Souza', telefone: '+5561999990001', email: 'ana@exemplo.com', papeis: 'comprador', temperatura: 'quente', origem_canal: 'instagram',
          primeiro_contato_em: '2026-12-01T12:00:00Z', criado_em: '2026-12-01T12:00:00Z', ultimo_contato_em: '2026-12-22T12:00:00Z', proximo_passo: null, proximo_passo_em: null, perfil_busca: { tipos: ['casa'] }, ...w.CADASTRO },
        negocios: [{ id: 1010, titulo: 'Compra Ana', pipeline: 'compra', etapa_id: 1, etapa_nome: 'Proposta', etapa_tipo: 'aberta' }],
        atividades: [], visitas: [], linha_do_tempo: [], consentimento: null, consentimento_declarado: null, classificacoes: [], estado: 'proposta', abordagem: null, ...w.FICHA,
      };
    }
    if (caminho === '/contatos/101/ia') return { resumo: false, mensagem: false };
    if (caminho === '/contatos/101/imoveis-que-combinam') {
      return { itens: [1, 2].map((id) => ({ id, codigo: `C-${id}`, titulo: `Casa ${id}`, bairro: null, preco_c: 100000000, area_m2: 200, motivos: ['tipo'], enviado_em: w.ENVIADOS[id] ?? null })), perfil_vazio: false, truncado: false };
    }
    if (caminho === '/envios' && metodo === 'POST') return (w.ENVIADOS[corpo.imovel_id] = '2026-12-23T15:00:00Z'), { id: 1, mensagem: null };
    if (caminho === '/envios') return { dados: w.ENVIOS };
    if (caminho === '/negociacoes') return { dados: w.NEGOCIACOES, total: w.NEGOCIACOES.length };
    if (caminho === '/conversas') return { conversa: null };
    if (caminho === '/selecoes') return { dados: [] };
    if (caminho === '/funil/etapas') return { etapas: [{ id: 1, pipeline: 'compra', nome: 'Proposta', tipo: 'aberta', ordem: 1, ativa: true }] };
    if (caminho === '/negocios/1010/documentos') return { feitos: 0, total: 0, texto: '', itens: [] };
    if (caminho === '/atividades' && metodo === 'POST') return { id: 5 };
    return undefined;
  };
  w.urbiVerso.api = async (rota: string, opcoes?: any) => {
    const caminho = rota.split('?')[0];
    const metodo = opcoes?.method ?? 'GET';
    const corpo = opcoes?.body ? JSON.parse(opcoes.body) : null;
    if (metodo !== 'GET') w.escritas.push([metodo, caminho, corpo]);
    // A resposta é a de quando o pedido saiu: a leitura velha chega velha.
    const resposta = responder(metodo, caminho, corpo);
    await w.PRENDER(metodo, caminho);
    if (w.FALHAR.includes(`${metodo} ${caminho}`)) throw Object.assign(new Error('Recusado pelo servidor.'), { status: 502 });
    return resposta ?? base(rota, opcoes);
  };
  /** Prende uma rota até o teste soltar. */
  w.prender = (qual: string) => {
    let soltar = () => {};
    const presa = new Promise<void>((ok) => (soltar = ok));
    w.PRENDER = (m: string, c: string) => (`${m} ${c}` === qual ? ((w.presos = (w.presos ?? 0) + 1), presa) : null);
    w.presos = 0;
    return () => ((w.PRENDER = () => null), soltar());
  };
  w.fundo = (sel: string, n: any = w.app.shadowRoot): any[] => [...n.querySelectorAll('*')].flatMap((e: any) => [...(e.matches(sel) ? [e] : []), ...(e.shadowRoot ? w.fundo(sel, e.shadowRoot) : [])]);
  w.irParaAba = async (id: string) => {
    w.fundo('urbi-abas', w.achar('pc-ficha-contato-foco').shadowRoot)[0].dispatchEvent(new CustomEvent('urbi:aba-selecionar', { detail: { id }, bubbles: true, composed: true }));
    await pausa(60);
  };
  w.cartao = (titulo: string) => w.fundo('urbi-card').find((c: any) => c.getAttribute('titulo') === titulo);
  w.limpo = (e: any) => e.textContent.replace(/\s+/g, ' ').trim();
  /** As linhas da lista de um cartão, desenhadas como a `urbi-lista` faria. */
  w.linhas = (titulo: string) => [...(w.cartao(titulo)?.querySelectorAll('urbi-lista') ?? [])].flatMap((l: any) => (l.itens ?? []).map((i: any) => {
    const d = document.createElement('div');
    w.lit(l.render_item(i), d);
    return d;
  }));
  w.ficha = () => w.achar('pc-ficha-contato-foco')?.ficha;
  w.reler = () => w.ficha().carregar();
};

async function naFicha(t: any, caso: (pagina: any, ir: (sub: string) => Promise<void>) => Promise<void>) {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const { navegador, pagina, erros } = await montar(pw);
  try {
    await pagina.clock.setFixedTime(AGORA);
    await (await pagina.context().newCDPSession(pagina)).send('Emulation.setTimezoneOverride', { timezoneId: FUSO_DO_NAVEGADOR });
    // O app lê `GET /conta` ao nascer, antes do PREPARO.
    await pagina.addInitScript((fuso: string) => {
      let shell: any;
      Object.defineProperty(window, 'urbiVerso', { configurable: true, get: () => shell, set: (v) => {
        const api = v.api;
        v.api = async (rota: string, o?: unknown) => (rota === '/conta' ? { ...(await api(rota, o)), fuso } : api(rota, o));
        shell = v;
      } });
    }, FUSO_DA_CONTA);
    await pagina.goto(`${ORIGEM}/portal_corretor/imoveis`);
    await pagina.waitForFunction(() => !!(window as any).app?.shadowRoot?.childElementCount);
    await pagina.evaluate(PREPARO);
    await caso(pagina, async (sub) => {
      await pagina.evaluate(async (s: string) => {
        const w = window as any;
        w.urbiVerso.navegarSub(s);
        await w.ate(() => w.ficha()?.s.ficha && w.cartao('Próximo passo'));
      }, sub);
    });
    assert.deepEqual(erros, [], 'nenhum erro na página');
  } finally {
    await navegador.close();
  }
}

test('Ficha: o combinado que só tem data aparece com o prazo, sozinho, com abordagem e com decisão pendente', async (t) => {
  await naFicha(t, async (pagina, ir) => {
    await ir('/clientes?item=101');
    const ler = (em: string | null, ficha: unknown = {}, negociacoes: unknown[] = []) => pagina.evaluate(async ([em, ficha, negociacoes]: any) => {
      const w = window as any;
      w.CADASTRO = { proximo_passo: null, proximo_passo_em: em };
      w.FICHA = ficha;
      w.NEGOCIACOES = negociacoes;
      await w.reler();
      await w.achar('pc-ficha-contato-passo').updateComplete;
      const c = w.cartao('Próximo passo');
      return {
        textos: [...c.querySelectorAll('urbi-prosa')].map((p: any) => [p.getAttribute('papel'), w.limpo(p)]),
        botoes: [...c.querySelectorAll('urbi-botao:not([slot])')].map(w.limpo),
        menu: [...c.querySelectorAll('urbi-dropdown-item')].map(w.limpo),
      };
    }, [em, ficha, negociacoes]);
    const PASSOU = '2026-12-03T12:00:00Z';
    const passou = await ler(PASSOU);
    assert.deepEqual(passou.textos, [[null, 'Próximo passo combinado'], ['alerta', 'Atrasado, era 03/12, 9h']]);
    assert.deepEqual([passou.botoes, passou.menu], [['Mensagem sugerida'], ['Combinar próximo passo']], 'como qualquer combinado');
    const vem = await ler('2026-12-23T21:00:00Z');
    assert.deepEqual(vem.textos, [[null, 'Próximo passo combinado'], ['secundario', 'Até hoje, 18h']]);

    const abordagem = { abordagem: { abordagem: 'Ligar', canal_sugerido: 'whatsapp', vence_em: null, prazo_horas: 24, vencida: false, etapa_nome: 'Proposta' } };
    assert.deepEqual((await ler(PASSOU, abordagem)).textos.at(-1), ['secundario', 'Próximo passo combinado · atrasado, era 03/12, 9h']);
    const decisao = await ler(PASSOU, {}, [{ id: 9, estado: 'aguardando_corretor', imovel_titulo: 'Casa' }]);
    assert.deepEqual(decisao.textos.at(-1), ['alerta', 'Próximo passo combinado · Atrasado, era 03/12, 9h']);

    const nada = await ler(null);
    assert.deepEqual([nada.textos, nada.botoes], [[['secundario', 'Nada combinado.']], ['Combinar próximo passo']]);
  });
});

const COMBINAM = 'GET /contatos/101/imoveis-que-combinam';

/** Os botões "Enviar" (o imóvel e se está ocupado) e o toque num deles. */
const DOS_ENVIOS = () => {
  const w = window as any;
  w.TITULO = 'Combinam com o que procura';
  w.botoes = () => w.linhas(w.TITULO).map((d: any) => d.querySelector('urbi-botao')).filter(Boolean);
  w.estado = () => w.botoes().map((b: any) => [b.getAttribute('ariaLabel'), b.hasAttribute('carregando')]);
  w.enviar = (n: number) => w.botoes().find((b: any) => b.getAttribute('ariaLabel') === `Enviar Casa ${n}`).click();
  w.enviados = () => w.escritas.filter((e: any) => e[1] === '/envios').map((e: any) => e[2].imovel_id);
};

test('Ficha: "Enviar" segue ocupado até a lista ser relida, sem travar os outros; a releitura que falha oferece "Tentar de novo"', async (t) => {
  await naFicha(t, async (pagina, ir) => {
    await ir('/clientes?item=101&secao=imoveis');
    await pagina.evaluate(DOS_ENVIOS);
    const r = await pagina.evaluate(async (COMBINAM: string) => {
      const w = window as any;
      const saida: any = {};
      await w.ate(() => w.botoes().length === 2);
      const soltar = w.prender(COMBINAM);
      w.enviar(1);
      await w.ate(() => w.presos === 1 && w.ficha().s.enviando === null);
      await w.fundo('pc-ficha-combinam')[0].updateComplete;
      saida.relendo = w.estado();
      w.enviar(1);
      w.enviar(2);
      await w.ate(() => w.presos === 2 && w.ficha().s.enviando === null);
      await w.fundo('pc-ficha-combinam')[0].updateComplete;
      saida.osDois = w.estado();
      w.FALHAR = [COMBINAM];
      soltar();
      await w.ate(() => w.cartao(w.TITULO).querySelector('urbi-banner[variante="erro"]'));
      saida.falhou = w.estado();
      w.FALHAR = [];
      const soltarOutra = w.prender(COMBINAM);
      [...w.cartao(w.TITULO).querySelectorAll('urbi-botao')].find((b: any) => w.limpo(b) === 'Tentar de novo').click();
      await w.ate(() => w.presos === 1 && w.botoes().length === 2);
      saida.tentando = w.estado();
      soltarOutra();
      await w.ate(() => w.botoes().length === 0);
      saida.enviados = w.enviados();
      saida.linhas = w.linhas(w.TITULO).map(w.limpo);
      return saida;
    }, COMBINAM);
    assert.deepEqual(r.relendo, [['Enviar Casa 1', true], ['Enviar Casa 2', false]]);
    assert.deepEqual(r.osDois, [['Enviar Casa 1', true], ['Enviar Casa 2', true]]);
    assert.deepEqual(r.falhou, []);
    assert.deepEqual(r.tentando, [['Enviar Casa 1', true], ['Enviar Casa 2', true]], 'a lista velha não volta a aceitar o toque');
    assert.deepEqual(r.enviados, [1, 2], 'um envio por imóvel');
    for (const l of r.linhas) assert.match(l, /enviado em 23 de dezembro/);
  });
});

test('Ficha: envio recusado devolve o botão; girar o celular com o envio em voo não o libera nem o prende', async (t) => {
  await naFicha(t, async (pagina, ir) => {
    await ir('/clientes?item=101&secao=imoveis');
    await pagina.evaluate(DOS_ENVIOS);
    const recusado = await pagina.evaluate(async () => {
      const w = window as any;
      await w.ate(() => w.botoes().length === 2);
      w.FALHAR = ['POST /envios'];
      w.enviar(1);
      await w.ate(() => w.alertas.length && w.ficha().s.enviando === null);
      await w.fundo('pc-ficha-combinam')[0].updateComplete;
      w.FALHAR = [];
      w.ENVIADOS = {};
      w.escritas = [];
      const estado = w.estado();
      w.soltar = w.prender('POST /envios');
      w.antes = w.achar('pc-ficha-contato-foco');
      w.enviar(1);
      await w.ate(() => w.presos === 1);
      // A lista que o cartão recriado (pela troca de aba, abaixo) lê com o envio em voo ainda não o conhece.
      w.ENVIADOS = {};
      return estado;
    });
    assert.deepEqual(recusado, [['Enviar Casa 1', false], ['Enviar Casa 2', false]]);
    await pagina.setViewportSize({ width: 390, height: 844 });
    const r = await pagina.evaluate(async () => {
      const w = window as any;
      await w.ate(() => w.achar('pc-ficha-contato-foco') === w.antes && w.botoes().length === 2);
      const girado = w.estado();
      // Girar não recria mais a ficha (#505); sair da aba e voltar recria os cartões, e o envio em voo segue valendo.
      const cartao = w.fundo('pc-ficha-combinam')[0];
      await w.irParaAba('atividade');
      await w.irParaAba('imoveis');
      await w.ate(() => w.fundo('pc-ficha-combinam')[0] && w.fundo('pc-ficha-combinam')[0] !== cartao && w.botoes().length === 2);
      const recriado = w.estado();
      w.enviar(1);
      w.ENVIADOS = { 1: '2026-12-23T15:00:00Z' };
      w.soltar();
      await w.ate(() => w.botoes().length === 1 && w.ficha().s.enviando === null);
      await w.fundo('pc-ficha-combinam')[0].updateComplete;
      return { girado, recriado, depois: w.estado(), enviados: w.enviados() };
    });
    assert.deepEqual(r.girado, [['Enviar Casa 1', true], ['Enviar Casa 2', false]]);
    assert.deepEqual(r.recriado, r.girado);
    assert.deepEqual([r.depois, r.enviados], [[['Enviar Casa 2', false]], [1]]);
  });
});

test('Ficha: com um envio em voo, o "Enviar" dos outros imóveis fica desabilitado', async (t) => {
  await naFicha(t, async (pagina, ir) => {
    await ir('/clientes?item=101&secao=imoveis');
    await pagina.evaluate(DOS_ENVIOS);
    const r = await pagina.evaluate(async () => {
      const w = window as any;
      const desligados = () => w.botoes().map((b: any) => b.hasAttribute('desabilitado'));
      await w.ate(() => w.botoes().length === 2);
      const soltar = w.prender('POST /envios');
      w.enviar(1);
      await w.ate(() => w.presos === 1);
      await w.fundo('pc-ficha-combinam')[0].updateComplete;
      const emVoo = desligados();
      soltar();
      await w.ate(() => w.botoes().length === 1 && w.ficha().s.enviando === null);
      await w.fundo('pc-ficha-combinam')[0].updateComplete;
      return { emVoo, depois: desligados() };
    });
    assert.deepEqual(r, { emVoo: [false, true], depois: [false] });
  });
});

test('Ficha: girar o celular com o diálogo aberto: o que se grava depois relê os cartões que estão na tela', async (t) => {
  await naFicha(t, async (pagina, ir) => {
    await ir('/clientes?item=101&secao=imoveis');
    await pagina.evaluate(() => {
      const w = window as any;
      const api = w.urbiVerso.api;
      w.urbiVerso.api = async (rota: string, o?: any) => {
        const caminho = rota.split('?')[0];
        const r = await api(rota, o);
        if (caminho === '/imoveis') return { dados: [{ id: 1, codigo: 'C-1', autorizacao_vigente: true }], paginas: 1 };
        return caminho === '/selecoes' && o?.method === 'POST' ? { link: 'https://x' } : r;
      };
      w.urbiVerso.formulario = () => new Promise((ok) => (w.responder = ok));
    });
    const gestos: [string, object][] = [['cartao', { titulo: 'X', im_1: true }], ['cabecalho', { titulo: 'X', im_1: true }], ['perfil', { finalidade: 'moradia' }]];
    const lidas: Record<string, number[]> = {};
    for (const [n, [gesto, valores]] of gestos.entries()) {
      await pagina.evaluate(async (gesto: string) => {
        const w = window as any;
        await w.ate(() => w.cartao('Seleções'));
        w.antes = w.achar('pc-ficha-contato-foco');
        delete w.responder;
        if (gesto === 'cartao') [...w.cartao('Seleções').querySelectorAll('urbi-botao')].find((b: any) => w.limpo(b) === 'Nova seleção').click();
        else if (gesto === 'perfil') w.ficha().editarPerfil();
        else w.ficha().cabecalho().acoes.find((a: any) => a.rotulo === 'Enviar uma seleção de imóveis').aoEscolher();
        await w.ate(() => w.responder);
      }, gesto).catch((e: Error) => assert.fail(`${gesto}: ${e.message}`));
      await pagina.setViewportSize(n % 2 ? { width: 1440, height: 900 } : { width: 390, height: 844 });
      lidas[gesto] = await pagina.evaluate(async (valores: object) => {
        const w = window as any;
        const pausa = () => new Promise((ok) => setTimeout(ok, 300));
        await w.ate(() => w.achar('pc-ficha-contato-foco') === w.antes && w.cartao('Seleções'));
        await pausa();
        const vistas: string[] = [];
        w.PRENDER = (m: string, c: string) => (vistas.push(`${m} ${c}`), null);
        w.responder(valores);
        await pausa();
        w.PRENDER = () => null;
        return ['GET /contatos/101/imoveis-que-combinam', 'GET /selecoes'].map((q) => vistas.filter((v) => v === q).length);
      }, valores);
    }
    // [Combinam, Seleções]. Girar não recria a ficha (#505): o cartão que abriu o diálogo é o que está na tela, e relê uma vez.
    assert.deepEqual(lidas, { cartao: [1, 1], cabecalho: [1, 1], perfil: [1, 0] });
  });
});

test('Ficha: a tarefa da abordagem, a chegada, o clique no envio e as tarefas passadas dizem a hora no fuso da conta', async (t) => {
  await naFicha(t, async (pagina, ir) => {
    // 23h30 do dia 9 em Brasília; em Tóquio, 11h30 do dia 10.
    await pagina.evaluate(() => {
      const w = window as any;
      const quando = '2026-12-10T02:30:00Z';
      w.CADASTRO = { origem_canal: 'pagina', primeiro_contato_em: null };
      w.ENVIOS = [{ id: 1, tipo: 'imovel', canal: 'whatsapp', imovel_id: 7, imovel_codigo: 'EN-7', enviado_em: quando, primeiro_clique_em: quando, cliques: 1 }];
      w.FICHA = {
        abordagem: { abordagem: 'Ligar', canal_sugerido: 'whatsapp', vence_em: '2026-12-25T02:30:00Z', prazo_horas: 24, negocio_id: 1010, vencida: false, etapa_nome: 'Proposta' },
        linha_do_tempo: [{ id: 1, tipo: 'lead.recebido', resumo: 'Pediu contato', ocorrido_em: quando, autor_papel: 'sistema' }],
        atividades: [{ id: 1, tipo: 'tarefa', titulo: 'Pedir o IPTU', quando, status: 'feita' }],
      };
    });
    await ir('/clientes?item=101');
    const r = await pagina.evaluate(async () => {
      const w = window as any;
      const saida: any = { chegou: w.linhas('Como chegou até você').map(w.limpo)[0], tarefa: w.linhas('Tarefas').map(w.limpo)[0] };
      [...w.cartao('Próximo passo').querySelectorAll('urbi-dropdown-item')].find((x: any) => w.limpo(x) === 'Virar tarefa').dispatchEvent(new CustomEvent('urbi:dropdown-select', { bubbles: true, composed: true }));
      await w.ate(() => w.avisos.length);
      saida.aviso = w.avisos;
      w.ficha().escolherAba('imoveis');
      await w.ate(() => w.linhas('Enviados').length);
      saida.envio = w.linhas('Enviados').map(w.limpo)[0];
      return saida;
    });
    assert.match(r.chegou, /Pediu contato · 9 de dezembro, 23h30/);
    assert.match(r.tarefa, /9 de dezembro, 23h30 · feita/);
    assert.deepEqual(r.aviso, ['Tarefa criada para amanhã, 23h30.']);
    assert.match(r.envio, /aberto em 9 de dezembro, 23h30 · 1 clique/);
  });
});

test('Ficha: "Registrar o retorno" fica à vista na visita que passou e na feita sem retorno; em "Não compareceu" e na cancelada, no menu', async (t) => {
  await naFicha(t, async (pagina, ir) => {
    await pagina.evaluate(() => {
      const w = window as any;
      const visitas: [number, string, string, number | null][] = [
        [1, 'pendente', '2026-12-20T12:00:00Z', null], [2, 'pendente', '2026-12-28T12:00:00Z', null], [3, 'feita', '2026-12-19T12:00:00Z', null],
        [4, 'feita', '2026-12-18T12:00:00Z', 5], [5, 'nao_compareceu', '2026-12-17T12:00:00Z', null], [6, 'cancelada', '2026-12-16T12:00:00Z', null],
      ];
      w.FICHA = {
        atividades: visitas.map(([id, status, quando]) => ({ id, tipo: 'visita', titulo: `Visita ${id}`, quando, status })),
        visitas: visitas.map(([id, , , nota]) => ({ id, atividade_id: id, imovel_id: id, imovel_codigo: `IM-${id}`, imovel_titulo: `Imóvel ${id}`, feedback_nota: nota, feedback_texto: null })),
      };
    });
    await ir('/clientes?item=101&secao=negocio');
    const r = await pagina.evaluate(async () => {
      const w = window as any;
      await w.ate(() => w.linhas('Visitas').length === 6);
      return Object.fromEntries(w.linhas('Visitas').map((d: any) => [w.limpo(d).match(/Imóvel (\d)/)?.[1], [
        w.limpo(d.querySelector('urbi-badge')), [...d.querySelectorAll('urbi-botao:not([slot])')].map(w.limpo), [...d.querySelectorAll('urbi-dropdown-item')].map(w.limpo),
      ]]));
    });
    const RETORNO = 'Registrar o retorno';
    assert.deepEqual(r, {
      1: ['Sem retorno', [RETORNO], ['Marcar como feita']],
      2: ['Marcada', [], [RETORNO, 'Marcar como feita']],
      3: ['Feita', [RETORNO], []],
      4: ['Feita', [], ['Mudar o retorno']],
      5: ['Não compareceu', [], [RETORNO]],
      6: ['Cancelada', [], [RETORNO]],
    });
  });
});
