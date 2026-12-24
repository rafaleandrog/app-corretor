import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { build } from 'esbuild';
import { montar, ORIGEM, playwright } from './apoio-app-chromium';

// A página do Negócio (rodada 5, #460; roteiro § 3.7) no app inteiro, no Chromium: os quatro cartões, o cartão Sua decisão
// em cada estado com os botões e o corpo de cada ação, o sigilo do mandato (uma vez, escondido até "mostrar" e escondido
// de novo a cada visita), o negociador humano, o clique duplo, a troca de negociação e de conta com a resposta em voo e a
// linha do tempo das rodadas. Os valores são fictícios. Os primitivos não estão registrados: o teste mede a estrutura e o
// que é entregue a eles. Sem Playwright, pula.

const PREPARO = () => {
  const w = window as any;
  w.espera = (ms = 60) => new Promise((ok) => setTimeout(ok, ms));
  w.escritas = [];
  w.alertas = [];
  w.avisos = [];
  w.confirmacoes = [];
  w.D = {};
  w.M = {};
  const MANDATO = { id: 3, versao: 1, preco_pedido_c: 145000000, alvo_c: 141357900, recuo_c: 132468000, batna_vendedor: 'Aluga ao vizinho', passo_max_pct: 0.03, rodadas_max: 6,
    concessoes: [{ item: 'armários planejados', limite: null, contrapartida: 'entrada de 30%' }], validade: '2027-01-31', autonomia: 'pergunta_antes', autorizacao_proprietario: null };
  const { alvo_c: _a, recuo_c: _r, batna_vendedor: _b, ...PUBLICO } = MANDATO;
  const oferta = (id: number, rodada: number, valor_c: number, mais = {}) => ({ id, rodada, direcao: 'comprador', autor_tipo: 'cliente', valor_c, condicoes: null, concessao: null, contrapartida: null, validade_ate: null, canal: 'portal', estado: 'registrada', criado_em: '2026-12-23T11:12:00Z', ...mais });
  w.oferta = oferta;
  w.PROPOSTAS = [
    oferta(11, 1, 135000000, { criado_em: '2026-12-17T13:00:00Z', condicoes: 'financiamento aprovado', estado: 'recusada' }),
    { ...oferta(12, 2, 142000000), direcao: 'vendedor', autor_tipo: 'negociador_ia', estado: 'enviada', criado_em: '2026-12-22T19:05:00Z', concessao: 'armários planejados', contrapartida: 'entrada de 30%' },
    oferta(13, 3, 139000000, { condicoes: 'à vista', validade_ate: '2026-12-23T21:00:00Z' }),
  ];
  w.SUGESTAO = { execucao_id: 9, bloqueado_por: null, validacoes: [{ ok: true, descricao: 'dentro do passo' }, { ok: true, descricao: 'não cita valor secreto' }],
    resposta: { contraproposta: { valor_c: 142000000, condicoes: 'entrega em 60 dias', validade_horas: 48 }, mensagem: 'Ana, consigo 1.420.000.', interesses_identificados: ['mudar antes do fim do ano'] } };
  /** A negociação 1 é da Ana e a 2, do Bruno; o teste muda o que precisar. */
  w.negociar = (id: number, mais: any = {}, { mandato = true } = {}) => {
    w.M[id] = mandato ? MANDATO : null;
    w.D[id] = { id, codigo: `NG-000${id}`, contato_nome: id === 1 ? 'Ana Ribeiro' : 'Bruno Lima', imovel_id: 5, imovel_codigo: `IM-000${id}`, imovel_titulo: id === 1 ? 'Casa 4 quartos · Jardim Botânico' : 'Sala comercial',
      estado: 'aguardando_corretor', conduzida_por: 'ia', negociador_nome: null, negociador_usuario_id: null, rodadas: 3, teto_estimado_comprador_c: 139500000, fonte_estimativa: 'banco aprovou',
      batna_estimada_comprador: null, mandato: mandato ? PUBLICO : null, propostas: w.PROPOSTAS, objecoes: [{ categoria: 'preco' }], sugestao: null,
      ultima_fala: { texto: 'Chegamos a 1,39, à vista. É o nosso limite.', em: '2026-12-23T11:12:00Z' },
      resumo: { rodada: { texto: mandato ? 'Rodada 3 de 6' : 'Rodada 3' }, proposta_vale_ate: '2026-12-23T21:00:00Z', comissao_negocio: { rotulo: 'Comissão deste negócio', texto: 'R$ 69.500 · 5% de R$ 1.390 mil' } },
      ...(mandato ? { mandato_resumo: { so_voce_ve: true, preco_pedido_c: 145000000, alvo_c: 141357900, recuo_c: 132468000, rodadas_max: 6, passo_max_pct: 3 } } : {}), ...mais };
    return w.D[id];
  };
  w.urbiVerso.alertar = async (a: any) => void w.alertas.push(`${a.titulo} | ${a.mensagem}`);
  w.urbiVerso.notificar = (m: string) => void w.avisos.push(m);
  w.urbiVerso.confirmar = async (c: any) => (w.confirmacoes.push(c), true);
  const base = w.urbiVerso.api;
  w.PRENDER = () => null;
  w.IA = true;
  w.urbiVerso.api = async (rota: string, opcoes?: any) => {
    const [caminho] = rota.split('?');
    const metodo = opcoes?.method ?? 'GET';
    if (metodo !== 'GET') w.escritas.push([metodo, caminho, opcoes?.body ? JSON.parse(opcoes.body) : null]);
    await w.PRENDER(metodo, caminho);
    if (caminho === '/negociador/ia') return { disponivel: w.IA };
    const m = /^\/negociacoes\/(\d+)(\/mandato)?$/.exec(caminho);
    if (m && metodo === 'GET') return m[2] ? { vigente: w.M[m[1]], versoes: [] } : structuredClone(w.D[m[1]]);
    if (metodo !== 'GET') return w.AO_GRAVAR ? w.AO_GRAVAR(metodo, caminho) : { ok: true };
    return base(rota, opcoes);
  };
  /** Prende os pedidos escolhidos até o teste soltar. */
  w.prender = (quais: (metodo: string, caminho: string) => boolean) => {
    let soltar = () => {};
    const presa = new Promise<void>((ok) => (soltar = ok));
    w.PRENDER = (m: string, c: string) => (quais(m, c) ? presa : null);
    return () => ((w.PRENDER = () => null), soltar());
  };
  w.desenhada = (l: any, i: any) => {
    const d = document.createElement('div');
    w.lit(l.render_item(i), d);
    return d;
  };
  // Texto e TODO atributo do que está na página, atravessando sombras e as linhas das listas: o que o DOM guarda.
  w.dom = (raiz: any = w.app) => {
    const partes: string[] = [];
    const andar = (n: any) => {
      if (n.nodeType === 3 || (n.nodeType === 8 && !/lit\$/.test(n.data))) partes.push(n.data);
      if (n.nodeType === 1) for (const a of n.attributes) partes.push(a.value);
      if (n.localName === 'urbi-lista') for (const i of n.itens ?? []) andar(w.desenhada(n, i));
      if (n.shadowRoot) andar(n.shadowRoot);
      for (const f of n.childNodes) andar(f);
    };
    andar(raiz);
    return partes.join(' ').replace(/\s+/g, ' ').trim();
  };
  w.fundo = (sel: string, n: any = w.app.shadowRoot): any[] => [...n.querySelectorAll('*')].flatMap((e: any) => [...(e.matches(sel) ? [e] : []), ...(e.shadowRoot ? w.fundo(sel, e.shadowRoot) : [])]);
  w.cartao = (titulo: string) => w.fundo('urbi-card').find((c: any) => c.getAttribute('titulo') === titulo);
  w.texto = (e: any) => {
    const partes: string[] = [];
    const andar = (n: any) => (n.nodeType === 3 ? partes.push(n.data) : n.childNodes.forEach(andar));
    andar(e);
    return partes.join(' ').replace(/\s+/g, ' ').trim();
  };
  w.linhas = (titulo: string) => [...w.cartao(titulo).querySelectorAll('urbi-lista')].flatMap((l: any) => l.itens.map((i: any) => w.texto(w.desenhada(l, i))));
  w.achada = (rotulo: string, raiz: any = w.app.shadowRoot) => {
    const e = w.fundo('urbi-botao, urbi-dropdown-item', raiz.shadowRoot ?? raiz).find((x: any) => w.texto(x) === rotulo);
    if (!e) throw new Error(`não achei "${rotulo}"`);
    return e;
  };
  w.tocar = (rotulo: string, raiz?: any) => {
    const e = w.achada(rotulo, raiz);
    e.dispatchEvent(e.localName === 'urbi-botao' ? new MouseEvent('click', { bubbles: true, composed: true }) : new CustomEvent('urbi:dropdown-select', { bubbles: true, composed: true }));
  };
  /** O cartão Sua decisão: o título, os botões (o principal com `*`, o desabilitado com `-`) e os itens do menu. */
  w.decisao = () => {
    const c = w.cartao('Sua decisão');
    if (!c) return null;
    return {
      titulo: w.texto(c.querySelector('urbi-prosa[papel="titulo"]')),
      botoes: [...c.querySelectorAll('urbi-botao:not([slot="trigger"])')].map((b: any) => `${b.getAttribute('variante') === 'primario' ? '*' : ''}${b.hasAttribute('desabilitado') ? '-' : ''}${w.texto(b)}`),
      menu: [...c.querySelectorAll('urbi-dropdown-item')].map(w.texto),
      texto: w.texto(c),
    };
  };
  w.pagina = () => {
    const p = w.app.shadowRoot.querySelector('urbi-shell-page');
    return { titulo: p.getAttribute('titulo'), sub: p.getAttribute('subtitulo'), menu: [...p.querySelectorAll('[slot="actions"] urbi-dropdown-item')].map((x: any) => w.texto(x) as string).filter((x: string) => /Encerrar|Assumir|Devolver/.test(x)) };
  };
  w.abrir = async (id: number) => {
    w.urbiVerso.navegarSub('/imoveis');
    await w.espera(40);
    w.urbiVerso.navegarSub(`${w.ROLES?.includes('negociador') ? '/negociacoes?' : '/clientes?visao=negociacoes&'}item=${id}`);
    await w.espera(120);
  };
};

const AGORA = '2026-12-23T15:00:00Z';

async function noNegocio(t: any, caso: (pagina: any) => Promise<void>, { viewport = { width: 1440, height: 900 }, papeis = ['corretor'], varias = false } = {}) {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const { navegador, pagina, erros } = await montar(pw);
  try {
    await pagina.setViewportSize(viewport);
    await pagina.clock.setFixedTime(AGORA);
    await (await pagina.context().newCDPSession(pagina)).send('Emulation.setTimezoneOverride', { timezoneId: 'America/Sao_Paulo' });
    await pagina.addInitScript(([r, v]: [string[], boolean]) => Object.assign(window, { ROLES: r, VARIAS: v }), [papeis, varias]);
    await pagina.goto(`${ORIGEM}/portal_corretor/imoveis`);
    await pagina.waitForTimeout(100);
    await pagina.evaluate(PREPARO);
    await caso(pagina);
    assert.deepEqual(erros, [], 'nenhum erro na página');
  } finally {
    await navegador.close();
  }
}

/** O alvo, o mínimo e a BATNA fictícios, em qualquer forma em que a tela os escreveria. */
const SIGILO = /1\.413\.579|1\.324\.680|141357900|132468000|1,41 mi|1,32 mi|Aluga ao vizinho|alcança o mínimo|abaixo do mínimo/;

test('Negócio: quatro cartões, um principal, nenhum style=, o cabeçalho com quem é, a rodada, a vez e o prazo', async (t) => {
  await noNegocio(t, async (pagina) => {
    const r: any = await pagina.evaluate(async () => {
      const w = window as any;
      w.negociar(1);
      await w.abrir(1);
      const colunas = ['pc-negociacao-foco', 'pc-negociacao-contexto'].map((s) => w.fundo('urbi-card', w.achar(s).shadowRoot).map((c: any) => c.getAttribute('titulo')));
      const daqui = [w.achar('pc-negociacao-foco'), w.achar('pc-negociacao-contexto')];
      return { colunas, pagina: w.pagina(), primarios: daqui.flatMap((c) => w.fundo('urbi-botao[variante="primario"]', c.shadowRoot)).length, estilos: daqui.flatMap((c) => w.fundo('[style]', c.shadowRoot)).length,
        voltar: w.app.shadowRoot.querySelector('[slot="voltar"]').getAttribute('texto'), resumo: w.texto(w.cartao('Resumo')), aceita: w.texto(w.cartao('O que o proprietário aceita')) };
    });
    assert.deepEqual(r.colunas, [['Sua decisão', 'Rodadas'], ['O que o proprietário aceita', 'Resumo']]);
    assert.deepEqual([r.primarios, r.estilos, r.voltar], [1, 0, 'Negociações']);
    assert.deepEqual(r.pagina, { titulo: 'Ana Ribeiro · Casa 4 quartos · Jardim Botânico', sub: 'Rodada 3 de 6 · a vez é sua · vence hoje, 18h', menu: ['Assumir', 'Encerrar como ganha', 'Encerrar como perdida'] });
    assert.match(r.aceita, /só você vê.*Pedido R\$ 1\.450\.000.*Validade até 31 de janeiro de 2027.*até 6 rodadas · passo de até 3%.*pergunta antes.*armários planejados ↔ entrada de 30%/);
    assert.match(r.resumo, /Quem negocia Negociador IA Assumir.*Comissão deste negócio R\$ 69\.500.*Objeções: .*Teto estimado de R\$ 1\.395\.000 \(banco aprovou\).*NG-0001 · IM-0001/);
  });
});

test('Negócio: o cartão Sua decisão em cada estado da tabela do roteiro, com os botões de cada um', async (t) => {
  await noNegocio(t, async (pagina) => {
    const ver = (mais: any, opcoes = {}) => pagina.evaluate(async ([m, o]: any) => {
      const w = window as any;
      const { propostas, sugestao, ...resto } = m;
      w.negociar(1, { ...resto, ...(propostas ? { propostas: propostas(w) } : {}), ...(sugestao ? { sugestao: { ...w.SUGESTAO, ...sugestao } } : {}) }, o);
      await w.abrir(1);
      return { ...w.decisao(), sub: w.pagina().sub, menuDaPagina: w.pagina().menu, cartoes: w.fundo('urbi-card').map((c: any) => c.getAttribute('titulo')), banner: w.fundo('urbi-banner').map(w.texto).join(' ') };
    }, [mais, opcoes]);
    const PEDIR = 'Pedir sugestão ao Negociador';
    const REGISTRAR = 'Registrar oferta do cliente';
    const LEVAR = 'Levar ao proprietário';
    const NOVA = 'Nova contraproposta';

    let r = await ver({});
    assert.equal(r.titulo, 'Ana Ribeiro ofereceu R$ 1.390.000');
    assert.deepEqual([r.botoes, r.menu], [[`*${LEVAR}`, NOVA], [PEDIR, REGISTRAR]], 'oferta esperando');
    assert.match(r.texto, /vence hoje, 18h.*Subiu de R\$ 1\.350\.000 para R\$ 1\.390\.000, à vista\. −4% em relação ao preço pedido\. O Negociador parou aqui: aceitar a oferta é sempre decisão sua, e quem fecha é o proprietário\./);

    r = await ver({ resumo: { rodada: { texto: 'Rodada 3 de 6' }, proposta_vale_ate: '2026-12-22T21:00:00Z' } });
    assert.match(r.texto, /a proposta venceu/, 'vencida: o cartão avisa, e a rota decide');
    assert.match(r.sub, /a proposta venceu/);
    assert.deepEqual(r.botoes, [`*${LEVAR}`, NOVA]);

    r = await ver({ sugestao: {} });
    assert.equal(r.titulo, 'Negociador sugere responder R$ 1.420.000');
    assert.deepEqual([r.botoes, r.menu], [['*Enviar', 'Fazer agora'], ['Editar', NOVA, LEVAR, REGISTRAR, 'Descartar']], 'sugestão pendente');
    assert.match(r.texto, /Conferido: dentro do passo · não cita valor secreto/);
    assert.equal(r.banner, '');

    r = await ver({ sugestao: { bloqueado_por: ['PASSO_ACIMA_DO_LIMITE'], validacoes: [{ ok: false, descricao: 'passo acima do limite' }] } });
    assert.deepEqual([r.botoes, r.menu], [['*Editar', '-Enviar', '-Fazer agora'], [NOVA, LEVAR, REGISTRAR, 'Descartar']], 'sugestão bloqueada');
    assert.match(r.banner, /Bloqueada pelas regras do mandato/);
    assert.match(r.texto, /Não passou: passo acima do limite/);

    r = await ver({ estado: 'aguardando_proprietario' });
    assert.equal(r.titulo, 'O acordo está com o proprietário');
    assert.match(r.texto, /Registre a decisão dele\./);
    assert.deepEqual([r.botoes, r.menu], [['*Aceita', 'Recusa', 'Contraproposta do proprietário'], [REGISTRAR]], 'com o proprietário');
    assert.match(r.sub, /a vez é do proprietário/);

    r = await ver({}, { mandato: false });
    assert.equal(r.titulo, 'Sem mandato, nenhuma contraproposta sai');
    assert.deepEqual([r.botoes, r.menu], [['*Definir o mandato'], [LEVAR, PEDIR, REGISTRAR]], 'sem mandato');
    assert.ok(!r.cartoes.includes('O que o proprietário aceita'));

    r = await ver({ estado: 'ativa' });
    assert.equal(r.titulo, 'O Negociador está conduzindo');
    assert.deepEqual([r.botoes, r.menu], [[`*${PEDIR}`, NOVA], [LEVAR, REGISTRAR]], 'conduzida pelo Negociador');

    r = await ver({ estado: 'ativa', conduzida_por: 'humano', negociador_nome: 'Carla', negociador_usuario_id: 8 });
    assert.equal(r.titulo, 'Carla está conduzindo');
    assert.deepEqual([r.botoes, r.menu], [[`*${PEDIR}`, NOVA], [LEVAR, REGISTRAR]], 'conduzida por negociador humano');

    r = await ver({ estado: 'aguardando_cliente' });
    assert.equal(r.titulo, 'Esperando a resposta de Ana');
    assert.deepEqual(r.menuDaPagina, ['Assumir', 'Encerrar como ganha', 'Encerrar como perdida']);

    for (const estado of ['ganha', 'perdida']) {
      r = await ver({ estado });
      assert.equal(r.titulo, undefined, `${estado}: sem o cartão da decisão`);
      assert.deepEqual([r.cartoes, r.menuDaPagina, r.sub], [['Rodadas', 'O que o proprietário aceita', 'Resumo'], [], `Rodada 3 de 6 · ${estado}`]);
    }

    // Com a IA fora, a sugestão sai do menu, o aviso diz o porquê e o resto continua.
    await pagina.evaluate(() => ((window as any).IA = false));
    r = await ver({});
    assert.deepEqual([r.botoes, r.menu], [[`*${LEVAR}`, NOVA], [REGISTRAR]]);
    assert.match(r.texto, /IA indisponível agora/);
  });
});

test('Negócio: cada botão usa a ação de sempre, com o mesmo corpo e a mesma confirmação', async (t) => {
  await noNegocio(t, async (pagina) => {
    const r: any = await pagina.evaluate(async () => {
      const w = window as any;
      const saida: any = {};
      const fazer = async (nome: string, mais: any, rotulo: string, resposta?: any) => {
        w.escritas = [];
        w.confirmacoes = [];
        w.negociar(1, mais);
        if (resposta !== undefined) w.urbiVerso.formulario = async (f: any) => ((w.formulario = f.titulo), resposta);
        await w.abrir(1);
        w.tocar(rotulo);
        await w.espera(80);
        saida[nome] = { escritas: w.escritas, confirmou: w.confirmacoes.map((c: any) => c.titulo) };
      };
      await fazer('levar', {}, 'Levar ao proprietário');
      await fazer('enviar', { sugestao: w.SUGESTAO }, 'Enviar');
      await fazer('descartar', { sugestao: w.SUGESTAO }, 'Descartar');
      const acordo = { estado: 'aguardando_proprietario', propostas: [w.oferta(21, 1, 139000000, { estado: 'aceita' })] };
      await fazer('aceita', acordo, 'Aceita');
      await fazer('recusa', acordo, 'Recusa');
      await fazer('contra', acordo, 'Contraproposta do proprietário', { valor: '1.420.000', condicoes: '' });
      await fazer('assumir', {}, 'Assumir');
      await fazer('devolver', { conduzida_por: 'corretor' }, 'Devolver ao Negociador');
      await fazer('perdida', {}, 'Encerrar como perdida', { motivo: 'preco' });
      return saida;
    });
    const DECISAO = '/negociacoes/1/decisao';
    assert.deepEqual(r.levar, { escritas: [['POST', DECISAO, { acao: 'aceitar_acordo', proposta_id: 13 }]], confirmou: ['Levar ao proprietário'] });
    assert.deepEqual(r.enviar, { escritas: [['POST', DECISAO, { acao: 'aprovar', execucao_id: 9, canal: 'portal' }]], confirmou: [] });
    assert.deepEqual(r.descartar.escritas, [['POST', DECISAO, { acao: 'descartar', execucao_id: 9 }]]);
    assert.deepEqual(r.aceita, { escritas: [['PATCH', '/propostas/21', { decisao: 'aceita' }]], confirmou: ['O proprietário aceitou'] });
    assert.deepEqual(r.recusa, { escritas: [['PATCH', '/propostas/21', { decisao: 'recusa' }]], confirmou: ['O proprietário recusou'] });
    assert.deepEqual(r.contra.escritas, [['PATCH', '/propostas/21', { decisao: 'contraproposta', valor_c: 142000000, condicoes: null }]]);
    assert.deepEqual(r.assumir.escritas, [['POST', '/negociacoes/1/assumir', {}]]);
    assert.deepEqual(r.devolver.escritas, [['POST', '/negociacoes/1/devolver', {}]]);
    assert.deepEqual(r.perdida.escritas, [['PATCH', '/negociacoes/1', { estado: 'perdida', motivo_perda: 'preco' }]]);
  });
});

test('Sigilo: alvo, mínimo e BATNA fora do DOM até "mostrar", só no cartão do mandato, e escondidos de novo ao trocar, sair ou mudar de conta', async (t) => {
  await noNegocio(t, async (pagina) => {
    const r: any = await pagina.evaluate(async () => {
      const w = window as any;
      const saida: any = {};
      w.negociar(1);
      w.negociar(2);
      await w.abrir(1);
      saida.fechado = w.dom();
      saida.vezes = w.fundo('urbi-card').filter((c: any) => /Mínimo aceito/.test(c.textContent)).length;
      const revelar = async () => { w.tocar('mostrar os dois'); w.tocar('mostrar'); await w.espera(); };
      const fora = () => {
        // Tudo o que não é o cartão do mandato: o resto da página, o cabeçalho, o endereço, o título e os avisos.
        const cartao = w.cartao('O que o proprietário aceita');
        const guardado = [...cartao.childNodes];
        cartao.replaceChildren();
        const texto = [w.dom(), location.href, document.title, JSON.stringify(history.state), ...w.avisos, ...w.alertas].join(' ');
        cartao.replaceChildren(...guardado);
        return texto;
      };
      await revelar();
      saida.aberto = w.texto(w.cartao('O que o proprietário aceita'));
      saida.fora = fora();
      w.tocar('esconder');
      await w.espera();
      saida.escondeu = w.texto(w.cartao('O que o proprietário aceita'));
      w.tocar('mostrar os dois');
      await w.espera();
      w.urbiVerso.navegarSub('/clientes?visao=negociacoes&item=2');
      await w.espera(120);
      saida.outra = w.dom();
      await revelar();
      w.urbiVerso.navegarSub('/clientes?visao=negociacoes');
      await w.espera(120);
      saida.lista = w.dom();
      await w.abrir(2);
      saida.volta = w.dom();
      await revelar();
      w.trocarConta(200);
      await w.espera(200);
      saida.conta = w.dom();
      return saida;
    });
    assert.doesNotMatch(r.fechado, SIGILO, 'fechado: nem no texto, nem num atributo');
    assert.match(r.fechado, /Alvo ••••••/);
    assert.equal(r.vezes, 1, 'o mandato aparece uma vez');
    assert.match(r.aberto, /Alvo R\$ 1\.413\.579.*Mínimo aceito R\$ 1\.324\.680.*BATNA do vendedor Aluga ao vizinho.*A última oferta alcança o mínimo aceito.*há espaço para acordo/);
    assert.doesNotMatch(r.fora, SIGILO, 'revelado, só dentro do cartão');
    assert.doesNotMatch(r.escondeu, /1\.413\.579|1\.324\.680/, 'esconder tira os dois');
    assert.match(r.outra, /Bruno Lima/);
    for (const [onde, texto] of [['outra negociação', r.outra], ['lista', r.lista], ['volta', r.volta], ['outra conta', r.conta]]) assert.doesNotMatch(texto, SIGILO, onde);
  }, { varias: true });
});

test('Negociador humano: só leitura do mandato, sem levar ao proprietário, sem a decisão dele, sem encerrar nem atribuir', async (t) => {
  await noNegocio(t, async (pagina) => {
    const r: any = await pagina.evaluate(async () => {
      const w = window as any;
      const saida: any = {};
      const meu = { conduzida_por: 'humano', negociador_nome: 'Carla', negociador_usuario_id: 1 };
      const ver = async (nome: string, mais: any, opcoes = {}) => {
        w.negociar(1, { ...meu, ...mais }, opcoes);
        await w.abrir(1);
        saida[nome] = { ...w.decisao(), pagina: w.pagina(), tudo: w.dom(), aceita: w.cartao('O que o proprietário aceita') ? w.texto(w.cartao('O que o proprietário aceita')) : null };
      };
      await ver('oferta', {});
      await ver('sugestao', { sugestao: w.SUGESTAO });
      await ver('proprietario', { estado: 'aguardando_proprietario' });
      await ver('semMandato', {}, { mandato: false });
      return saida;
    });
    for (const [nome, e] of Object.entries<any>(r)) {
      assert.doesNotMatch(e.tudo, /Levar ao proprietário|Encerrar como|Atribuir a um|Definir o mandato|Registre a decisão|CRECI/, nome);
      assert.ok(!e.botoes.some((b: string) => /Aceita|Recusa|do proprietário/.test(b)), nome);
      assert.match(e.texto, /Aceitar o acordo é do corretor\./, nome);
      assert.deepEqual(e.pagina.menu, ['Devolver ao Negociador'], nome);
    }
    assert.deepEqual([r.oferta.botoes, r.oferta.menu], [['*Nova contraproposta'], ['Pedir sugestão ao Negociador', 'Registrar oferta do cliente']]);
    assert.match(r.oferta.aceita, /só você vê.*Alvo ••••••.*Mínimo aceito •••••• mostrar os dois/);
    assert.doesNotMatch(r.oferta.aceita, /Editar/, 'só leitura');
    assert.match(r.proprietario.texto, /O corretor registra a decisão dele/);
    assert.match(r.semMandato.texto, /fale com o corretor/);
  }, { papeis: ['negociador'] });
});

test('Clique duplo não leva, envia nem encerra duas vezes, nem com a releitura ainda em voo', async (t) => {
  await noNegocio(t, async (pagina) => {
    const r: any = await pagina.evaluate(async () => {
      const w = window as any;
      const saida: any = {};
      const dobro = async (nome: string, mais: any, rotulo: string, formulario?: any) => {
        w.negociar(1, mais);
        await w.abrir(1);
        w.escritas = [];
        w.dialogos = 0;
        w.urbiVerso.formulario = async () => (w.dialogos++, await w.espera(20), formulario);
        w.urbiVerso.confirmar = async () => (w.dialogos++, await w.espera(20), true);
        w.tocar(rotulo);
        w.tocar(rotulo);
        await w.espera(100);
        saida[nome] = [w.escritas.length, w.dialogos];
      };
      await dobro('levar', {}, 'Levar ao proprietário');
      await dobro('enviar', { sugestao: w.SUGESTAO }, 'Enviar');
      await dobro('ganha', {}, 'Encerrar como ganha', { valor: '1.390.000' });
      // Gravou, mas a releitura demora: o botão segue desligado até a tela ter o estado novo.
      w.negociar(1, { sugestao: w.SUGESTAO });
      await w.abrir(1);
      w.escritas = [];
      const soltar = w.prender((m: string, c: string) => m === 'GET' && c === '/negociacoes/1');
      w.tocar('Enviar');
      await w.espera(60);
      saida.desligado = w.achada('Enviar').hasAttribute('desabilitado');
      w.tocar('Enviar');
      soltar();
      await w.espera(80);
      saida.releitura = w.escritas.length;
      return saida;
    });
    assert.deepEqual(r, { levar: [1, 1], enviar: [1, 0], ganha: [1, 1], desligado: true, releitura: 1 });
  });
});

test('Resposta que chega depois da troca de negociação, da volta à lista ou da troca de conta não aparece nem grava na outra', async (t) => {
  await noNegocio(t, async (pagina) => {
    const r: any = await pagina.evaluate(async () => {
      const w = window as any;
      const saida: any = {};
      const sair: Record<string, () => void> = {
        outra: () => w.urbiVerso.navegarSub('/clientes?visao=negociacoes&item=2'),
        lista: () => w.urbiVerso.navegarSub('/clientes?visao=negociacoes'),
        conta: () => w.trocarConta(200),
      };
      for (const [nome, ir] of Object.entries(sair)) {
        for (const falha of [false, true]) {
          w.trocarConta(100);
          await w.espera(150);
          w.negociar(1, { sugestao: w.SUGESTAO });
          w.negociar(2);
          await w.abrir(1);
          w.escritas = [];
          w.avisos = [];
          w.alertas = [];
          w.AO_GRAVAR = () => { if (falha) throw Object.assign(new Error('Recusado.'), { status: 409 }); return { ok: true }; };
          const soltar = w.prender((m: string) => m === 'POST');
          w.tocar('Enviar');
          await w.espera(20);
          ir();
          await w.espera(150);
          const antes = w.dom();
          soltar();
          await w.espera(150);
          saida[`${nome}${falha ? ' com falha' : ''}`] = { escritas: w.escritas.length, avisos: w.avisos, alertas: w.alertas, ana: nome === 'outra' && /Ana Ribeiro/.test(w.dom()), titulo: nome === 'outra' ? w.pagina().titulo : null, igual: nome !== 'outra' || antes === w.dom() };
        }
      }
      // A confirmação que só responde na outra negociação não envia nada.
      w.trocarConta(100);
      await w.espera(150);
      w.negociar(1);
      await w.abrir(1);
      w.escritas = [];
      let responder = (_: boolean) => {};
      w.urbiVerso.confirmar = () => new Promise((ok) => (responder = ok));
      w.tocar('Levar ao proprietário');
      await w.espera(20);
      sair.outra();
      await w.espera(120);
      responder(true);
      await w.espera(80);
      saida.confirmacao = w.escritas.length;
      return saida;
    });
    const { confirmacao, ...saidas } = r;
    assert.equal(confirmacao, 0);
    assert.equal(Object.keys(saidas).length, 6);
    for (const [nome, e] of Object.entries<any>(saidas)) {
      assert.deepEqual([e.escritas, e.avisos, e.alertas, e.ana, e.igual], [1, [], [], false, true], nome);
      if (nome.startsWith('outra')) assert.equal(e.titulo, 'Bruno Lima · Sala comercial');
    }
  }, { varias: true });
});

test('Rodadas: da mais nova para a mais antiga, com quem, quando, as condições, a situação e a fala na rodada dela; no celular o selo desce e o título fica curto', async (t) => {
  await noNegocio(t, async (pagina) => {
    const ler = () => pagina.evaluate(async () => {
      const w = window as any;
      w.negociar(1);
      await w.abrir(1);
      return { linhas: w.linhas('Rodadas'), pagina: w.pagina() };
    });
    const r: any = await ler();
    assert.deepEqual(r.linhas, [
      'Ana Ribeiro ofereceu R$ 1.390.000 Espera você Rodada 3 · hoje, 8h12 · à vista · pelo portal · vale até hoje, 18h “Chegamos a 1,39, à vista. É o nosso limite.”',
      'Negociador IA respondeu R$ 1.420.000 Respondida Rodada 2 · ontem, 16h05 · armários planejados ↔ entrada de 30% · pelo portal',
      'Ana Ribeiro ofereceu R$ 1.350.000 Recusada Rodada 1 · 17 de dezembro, 10h · financiamento aprovado · pelo portal',
    ]);
    const vazia: any = await pagina.evaluate(async () => {
      const w = window as any;
      w.negociar(1, { propostas: [], estado: 'ativa', conduzida_por: 'corretor', ultima_fala: null, resumo: null, rodadas: 0 });
      await w.abrir(1);
      return { cartao: w.texto(w.cartao('Rodadas')), decisao: w.decisao(), sub: w.pagina().sub };
    });
    assert.match(vazia.cartao, /Nenhuma proposta ainda\. Registre a oferta do cliente para começar\./);
    assert.ok(vazia.decisao.menu.includes('Registrar oferta do cliente') && !vazia.decisao.menu.includes('Levar ao proprietário'));
    assert.equal(vazia.sub, 'Rodada 0 de 6 · a vez é sua');
    await pagina.setViewportSize({ width: 390, height: 844 });
    const c: any = await ler();
    assert.match(c.linhas[0], /limite\.” Espera você$/, 'no celular, o selo embaixo');
    assert.equal(c.pagina.titulo, 'Ana Ribeiro');
    assert.match(c.pagina.sub, /^Casa 4 quartos · Jardim Botânico · Rodada 3 de 6 · a vez é sua/);
  });
});

test('Sigilo: o cartão do mandato não aparece na tela do cliente nem na página pública, nem que a rota mande os valores', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const entrada = `
    import './frontend/publico/selecao';
    import './frontend/publico/pagina-publica';
    const agora = new Date().toISOString();
    const corretor = { nome: 'Rafael', creci: null, telefone: null, cor: '#cc0000', foto_url: null };
    // O que a rota nunca manda: se um dia mandar, a tela do cliente continua sem mostrar.
    const veneno = { mandato_resumo: { so_voce_ve: true, preco_pedido_c: 145000000, alvo_c: 141357900, recuo_c: 132468000, rodadas_max: 6, passo_max_pct: 3 }, mandato: { alvo_c: 141357900, recuo_c: 132468000, batna_vendedor: 'Aluga ao vizinho' }, alvo_c: 141357900, recuo_c: 132468000, batna_vendedor: 'Aluga ao vizinho' };
    const imovel = { codigo: 'IM-0001', titulo: 'Casa 4 quartos', tipo: 'casa', preco_c: 145000000, bairro: 'Jardim Botânico', cidade: 'Brasília', quartos: 4, fotos: [], reacao: null, ...veneno };
    const selecao = { titulo: 'Para a Ana', mensagem: null, url_reacao: 'https://x/r', expira_em: null, corretor, itens: [imovel], ...veneno };
    const portal = { corretor, url_acoes: 'https://x/a', fuso: 'America/Sao_Paulo', selecoes: [selecao], agenda: [], tarefas: [], jornada: { desde: '2026-11-01', imoveis_recebidos: 1, visitas_feitas: 0, eventos: [] }, conversa: [], ...veneno,
      negociacoes: [{ ref: 11, situacao: 'sua_vez', pode_agir: true, preco_pedido_c: 145000000, imovel, propostas: [{ ref: 1, rodada: 1, quem: 'vendedor', valor_c: 142000000, condicoes: null, concessao: null, contrapartida: null, validade_ate: null, estado: 'enviada', quando: agora }], ...veneno }] };
    const pagina = { publicada: true, pagina: { endereco: 'p1', nome: 'Rafael', creci: null, telefone: null, cor: '#cc0000', foto_url: null, url_formulario: null, blocos: [{ tipo: 'imoveis', ativo: true, titulo: 'Imóveis' }], ...veneno }, imoveis: [imovel], ...veneno };
    window.urbiVerso = { href: (s) => s, api: async (url) => structuredClone(url.includes('/selecao') ? { selecao } : url.includes('/pagina') ? pagina : { portal }) };
  `;
  const pacote = await build({ stdin: { contents: entrada, resolveDir: process.cwd(), loader: 'ts' }, bundle: true, write: false, format: 'iife', target: 'es2022', tsconfig: 'tsconfig.json', logLevel: 'silent' });
  const navegador = await pw.chromium.launch();
  try {
    const pagina = await navegador.newPage({ viewport: { width: 390, height: 844 } });
    await pagina.route(`${ORIGEM}/**`, (r: any) => r.fulfill({ contentType: 'text/html', body: `<!doctype html><meta charset="utf-8"><body><script>${pacote.outputFiles[0].text}</script></body>` }));
    for (const tag of ['pc-portal-cliente', 'pc-selecao-publica', 'pc-pagina-publica']) {
      await pagina.goto(`${ORIGEM}/portal_corretor/x?t=abc&c=p1`);
      const html = await pagina.evaluate(async (nome: string) => {
        if (!customElements.get(nome)) return `${nome}: não registrado`;
        const el = document.createElement(nome);
        document.body.append(el);
        const partes: string[] = [];
        const ler = () => partes.push(el.shadowRoot!.innerHTML);
        await new Promise((ok) => setTimeout(ok, 250));
        ler();
        // Cada seção da tela do cliente, inclusive a da proposta.
        for (const b of [...el.shadowRoot!.querySelectorAll<HTMLElement>('nav button, nav a, [role="tab"]')]) {
          b.click();
          await new Promise((ok) => setTimeout(ok, 40));
          ler();
        }
        return partes.join(' ');
      }, tag);
      assert.match(html, /Rafael/, `${tag}: desenhou`);
      assert.doesNotMatch(html, SIGILO, tag);
      assert.doesNotMatch(html, /O que o proprietário aceita|Mínimo aceito|só você vê|\bAlvo\b|BATNA/i, tag);
    }
  } finally {
    await navegador.close();
  }
  // E nenhum arquivo público importa a tela do negócio nem lê o resumo do mandato.
  for (const f of ['pagina-publica', 'selecao', 'atendente', 'link']) assert.doesNotMatch(readFileSync(`frontend/publico/${f}.ts`, 'utf8'), /mandato_resumo|telas\/(negociacoes|mandato)/, f);
});
