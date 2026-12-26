import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { build } from 'esbuild';
import { DESCRICAO_GARANTIA, DESCRICAO_PASSAGEM } from '../comum/negociador';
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
      const { sugestao, ...resto } = m;
      w.negociar(1, { ...resto, ...(o.propostas ? { propostas: o.propostas } : {}), ...(sugestao ? { sugestao: { ...w.SUGESTAO, ...sugestao } } : {}) }, o);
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

    r = await ver({ sugestao: { bloqueado_por: ['PASSO_ACIMA_DO_LIMITE'], validacoes: [{ garantia: 'piso', ok: false, descricao: DESCRICAO_GARANTIA.piso }, { garantia: 'sigilo', ok: true, descricao: DESCRICAO_GARANTIA.sigilo }] } });
    assert.deepEqual([r.botoes, r.menu], [['*Editar', '-Enviar', '-Fazer agora'], [NOVA, LEVAR, REGISTRAR, 'Descartar']], 'sugestão bloqueada');
    assert.match(r.banner, /Bloqueada pelas regras do mandato/);
    assert.match(r.texto, /Conferido: não revelou o recuo, o alvo nem a BATNA do vendedor Não passou: contraproposta sem valor ou abaixo do ponto de recuo/);
    assert.doesNotMatch(r.texto, /Não passou: não/);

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

    // A última é do vendedor: espera o cliente.
    const doVendedor = await pagina.evaluate(() => (window as any).PROPOSTAS.slice(0, 2));
    r = await ver({ estado: 'aguardando_cliente' }, { propostas: doVendedor });
    assert.equal(r.titulo, 'Esperando a resposta de Ana');
    assert.match(r.sub, /a vez é do cliente/);
    assert.deepEqual(r.menuDaPagina, ['Assumir', 'Encerrar como ganha', 'Encerrar como perdida']);

    r = await ver({ estado: 'pausada' });
    assert.equal(r.titulo, 'Negociação pausada');
    assert.deepEqual([r.botoes, r.menu], [[`*${PEDIR}`, NOVA], [LEVAR, REGISTRAR]], 'pausada');
    assert.match(r.sub, /^Rodada 3 de 6 · pausada/);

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
    assert.match(r.oferta.aceita, /só você e o corretor veem.*Alvo ••••••.*Mínimo aceito •••••• mostrar os dois/);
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

test('Resposta que chega depois da troca de negociação, da volta à lista ou da troca de conta só avisa, com o nome da cliente, e não aparece nem grava na outra', async (t) => {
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
      w.avisos = [];
      responder(true);
      await w.espera(80);
      saida.confirmacao = [w.escritas.length, w.avisos];
      return saida;
    });
    const { confirmacao, ...saidas } = r;
    assert.deepEqual(confirmacao, [0, ['Ana Ribeiro: você saiu da negociação antes de confirmar. O que você confirmou agora não foi enviado.']]);
    assert.equal(Object.keys(saidas).length, 6);
    for (const [nome, e] of Object.entries<any>(saidas)) {
      // Trocada a conta, silêncio; na mesma conta, o resultado é dito, com o nome da cliente e sem diálogo.
      const dito = nome.startsWith('conta') ? [] : [nome.endsWith('com falha') ? 'Ana Ribeiro: Não foi possível enviar. Não foi possível concluir agora. Tente de novo; se continuar, avise a equipe pelo botão de ajuda.' : 'Ana Ribeiro: Contraproposta enviada pelo portal do cliente.'];
      assert.deepEqual([e.escritas, e.avisos, e.alertas, e.ana, e.igual], [1, dito, [], false, true], nome);
      if (nome.startsWith('outra')) assert.equal(e.titulo, 'Bruno Lima · Sala comercial');
    }
  }, { varias: true });
});

test('Oferta registrada à mão em `aguardando_cliente` pede decisão: cartão, cabeçalho e selo contam a mesma história', async (t) => {
  const ver = (pagina: any, casos: [string, any][]) => pagina.evaluate(async (cs: any) => {
    const w = window as any;
    const saida: any = {};
    for (const [nome, mais] of cs) {
      const { canal, ...resto } = mais;
      const d1 = w.negociar(1, { estado: 'aguardando_cliente', ...resto });
      if (canal) d1.propostas = d1.propostas.map((p: any, i: number) => (i === d1.propostas.length - 1 ? { ...p, canal } : p));
      await w.abrir(1);
      const d = w.decisao();
      saida[nome] = { titulo: d.titulo, botoes: d.botoes, texto: d.texto, sub: w.pagina().sub, selo: w.linhas('Rodadas')[0] };
    }
    return saida;
  }, casos);
  await noNegocio(t, async (pagina) => {
    const r: any = await ver(pagina, [['ia', {}], ['corretor', { conduzida_por: 'corretor' }], ['ativa', { estado: 'ativa' }], ['gravada', { estado: 'aguardando_corretor', canal: 'registro' }]]);
    // A oferta que o corretor digitou passa a vez a ele (#497): o Negociador não "parou" em nada.
    for (const nome of ['ia', 'corretor', 'gravada']) {
      assert.equal(r[nome].titulo, 'Ana Ribeiro ofereceu R$ 1.390.000', nome);
      assert.deepEqual(r[nome].botoes, ['*Levar ao proprietário', 'Nova contraproposta'], nome);
      assert.match(r[nome].sub, /a vez é sua/, nome);
      assert.match(r[nome].selo, /Espera você/, nome);
      assert.doesNotMatch(r[nome].texto, /O Negociador parou aqui/, nome);
    }
    assert.equal(r.ativa.titulo, 'O Negociador está conduzindo');
    assert.match(`${r.ativa.sub} ${r.ativa.selo}`, /a vez é do Negociador.*Espera o Negociador/);
  });
  await noNegocio(t, async (pagina) => {
    const meu = { negociador_nome: 'Carla', negociador_usuario_id: 1 };
    const r: any = await ver(pagina, [['meu', { ...meu, conduzida_por: 'humano' }], ['doCorretor', { ...meu, conduzida_por: 'corretor' }],
      // A mesma oferta à mão com a vez já passada ao corretor (#497), e a do portal, que segue o estado gravado.
      ['meuGravada', { ...meu, conduzida_por: 'humano', estado: 'aguardando_corretor', canal: 'registro' }],
      ['daIaGravada', { ...meu, conduzida_por: 'ia', estado: 'aguardando_corretor', canal: 'registro' }],
      ['doCorretorGravada', { ...meu, conduzida_por: 'corretor', estado: 'aguardando_corretor', canal: 'registro' }],
      ['doPortal', { ...meu, conduzida_por: 'ia', estado: 'aguardando_corretor', canal: 'portal' }]]);
    assert.match(`${r.meuGravada.sub} ${r.meuGravada.selo}`, /a vez é sua.*Espera você/);
    for (const nome of ['daIaGravada', 'doCorretorGravada']) assert.match(`${r[nome].sub} ${r[nome].selo}`, /a vez é do corretor.*Espera o corretor/, nome);
    assert.match(`${r.doPortal.sub} ${r.doPortal.selo}`, /a vez é sua.*Espera você/);
    assert.equal(r.meu.titulo, 'Ana Ribeiro ofereceu R$ 1.390.000');
    assert.deepEqual(r.meu.botoes, ['*Nova contraproposta']);
    assert.match(`${r.meu.sub} ${r.meu.selo}`, /a vez é sua.*Espera você/);
    assert.equal(r.doCorretor.titulo, 'O corretor está conduzindo');
    assert.match(`${r.doCorretor.sub} ${r.doCorretor.selo}`, /a vez é do corretor.*Espera o corretor/);
  }, { papeis: ['negociador'] });
});

test('Prazo e preço: decidida, a proposta não vence mais; "é o preço pedido" só com o valor igual; os botões de mostrar dizem o quê', async (t) => {
  await noNegocio(t, async (pagina) => {
    const r: any = await pagina.evaluate(async () => {
      const w = window as any;
      const saida: any = {};
      const ver = async (nome: string, valor_c: number, estado: string, mais = {}) => {
        w.negociar(1, { propostas: [w.oferta(13, 3, valor_c, { estado, validade_ate: '2026-12-23T21:00:00Z' })], ...mais });
        await w.abrir(1);
        saida[nome] = `${w.pagina().sub} ${w.decisao().texto} ${w.linhas('Rodadas')[0]}`;
      };
      await ver('recusada', 139000000, 'recusada');
      await ver('aceita', 139000000, 'aceita', { estado: 'aguardando_proprietario' });
      await ver('vencida', 139000000, 'recusada', { resumo: { proposta_vale_ate: '2026-12-22T21:00:00Z' } });
      await ver('igual', 145000000, 'registrada');
      await ver('quase', 144900000, 'registrada');
      await ver('acima', 145100000, 'registrada');
      const nomes = () => w.fundo('urbi-botao', w.cartao('O que o proprietário aceita')).map((b: any) => b.getAttribute('ariaLabel')).filter(Boolean);
      saida.fechados = nomes();
      w.tocar('mostrar os dois');
      w.tocar('mostrar');
      await w.espera();
      saida.abertos = nomes();
      return saida;
    });
    for (const nome of ['recusada', 'aceita', 'vencida']) assert.doesNotMatch(r[nome], /vence|vale até/, nome);
    assert.match(r.igual, /vence hoje, 18h.*É o preço pedido\./);
    assert.match(r.quase, /Menos de 1% abaixo do preço pedido\./);
    assert.match(r.acima, /Menos de 1% acima do preço pedido\./);
    assert.deepEqual(r.fechados, ['mostrar os dois: alvo e mínimo aceito', 'mostrar: BATNA do vendedor']);
    assert.deepEqual(r.abertos, ['esconder: alvo e mínimo aceito', 'esconder: BATNA do vendedor']);
  });
});

test('Fora da tela: cada gravação diz o resultado uma vez, o Fazer agora recebe o link, e nenhum aviso traz o mandato', async (t) => {
  await noNegocio(t, async (pagina) => {
    const r: any = await pagina.evaluate(async () => {
      const w = window as any;
      const saida: any = {};
      const acordo = { estado: 'aguardando_proprietario', propostas: [w.oferta(21, 1, 139000000, { estado: 'aceita' })] };
      window.open = (() => (w.janela = { fechada: false, location: { href: '' }, close() { this.fechada = true; } })) as any;
      const base = w.urbiVerso.api;
      w.urbiVerso.api = async (rota: string, o?: any) =>
        rota === '/negociador/negociadores' ? { dados: [{ usuario_id: 8, email: 'carla@exemplo.com', tem_papel: true }] }
          : rota.startsWith('/negociador/atribuicoes?') ? { dados: [{ id: 31 }, { id: 32 }] } : base(rota, o);
      const fazer = async (nome: string, mais: any, rotulo: string, { valores = null, gravar = () => ({ ok: true }), clicar = null }: any = {}) => {
        w.negociar(1, mais);
        w.negociar(2);
        w.dialogos = 0;
        w.urbiVerso.formulario = async () => (w.dialogos++, valores);
        await w.abrir(1);
        w.escritas = [];
        w.avisos = [];
        w.alertas = [];
        w.janela = null;
        w.AO_GRAVAR = gravar;
        const soltar = w.prender((m: string) => m !== 'GET');
        if (clicar) await clicar(); else w.tocar(rotulo);
        await w.espera(40);
        w.urbiVerso.navegarSub('/clientes?visao=negociacoes&item=2');
        await w.espera(120);
        const antes = w.dom();
        soltar();
        await w.espera(120);
        saida[nome] = { escritas: w.escritas.length, avisos: w.avisos, alertas: w.alertas, igual: antes === w.dom(), dialogos: w.dialogos, janela: w.janela && [w.janela.fechada, w.janela.location.href] };
      };
      const LINK = () => ({ id: 50, link: 'https://wa.me/55?text=Ana', texto: 'Ana' });
      const BARRADA = () => { throw Object.assign(new Error('O recuo é R$ 1.324.680.'), { status: 422, codigo: 'MOVIMENTO_BLOQUEADO', detalhes: ['ABAIXO_DO_RECUO: R$ 1.324.680'] }); };
      const contra = { valor: '1.400.000', canal: 'wa_me' };
      const sugerida = { sugestao: w.SUGESTAO };
      await fazer('fazerAgora', sugerida, 'Fazer agora', { gravar: LINK });
      await fazer('fazerAgoraRecusado', sugerida, 'Fazer agora', { gravar: BARRADA });
      await fazer('nova', {}, 'Nova contraproposta', { valores: contra, gravar: LINK });
      await fazer('novaBarrada', {}, 'Nova contraproposta', { valores: contra, gravar: BARRADA });
      await fazer('novaSemResposta', {}, 'Nova contraproposta', { valores: contra, gravar: () => { throw new TypeError('Failed to fetch'); } });
      await fazer('levar', {}, 'Levar ao proprietário');
      await fazer('descartar', sugerida, 'Descartar');
      await fazer('editar', sugerida, 'Editar', { valores: { valor: '1.420.000', mensagem: 'Oi' } });
      await fazer('decisao', acordo, 'Recusa');
      await fazer('contraDono', acordo, 'Contraproposta do proprietário', { valores: { valor: '1.420.000' } });
      await fazer('perdida', {}, 'Encerrar como perdida', { valores: { motivo: 'preco' } });
      await fazer('assumir', {}, 'Assumir');
      await fazer('devolver', { conduzida_por: 'corretor' }, 'Devolver ao Negociador');
      await fazer('oferta', {}, 'Registrar oferta do cliente', { valores: { valor: '1.390.000' } });
      await fazer('sugestao', {}, 'Pedir sugestão ao Negociador', { valores: {}, gravar: () => ({ passagem: true, motivos_passagem: [{ descricao: 'oferta abaixo do ponto de recuo' }] }) });
      await fazer('atribuir', {}, 'Atribuir a um negociador', { valores: { usuario_id: '8' } });
      await fazer('retirar', { conduzida_por: 'humano', negociador_usuario_id: 8 }, 'Retirar do negociador');
      await fazer('mandato', {}, '', { clicar: async () => { w.tocar('Editar', w.cartao('O que o proprietário aceita')); await w.espera(60); w.tocar('Salvar mandato'); } });
      return saida;
    });
    const ESPERADO: Record<string, string> = {
      fazerAgora: 'Contraproposta registrada: envie a mensagem na janela do WhatsApp.',
      fazerAgoraRecusado: 'Não foi possível enviar. As regras do mandato barraram: abra a negociação para ajustar.',
      nova: 'Contraproposta registrada: envie a mensagem na janela do WhatsApp.',
      novaBarrada: 'Não foi possível enviar a contraproposta. As regras do mandato barraram: abra a negociação para ajustar.',
      novaSemResposta: 'A resposta não chegou, e o que você enviou pode ter entrado. Abra a negociação e confira antes de repetir.',
      levar: 'A oferta foi levada ao proprietário.',
      descartar: 'Sugestão descartada.',
      editar: 'Contraproposta enviada pelo portal do cliente.',
      decisao: 'Decisão do proprietário registrada.',
      contraDono: 'Decisão do proprietário registrada.',
      perdida: 'Negociação encerrada como perdida.',
      assumir: 'Você assumiu a negociação.',
      devolver: 'Negociação devolvida ao Negociador.',
      oferta: 'Oferta do cliente registrada.',
      sugestao: 'O Negociador passou a negociação a você.',
      atribuir: 'Negociação atribuída.',
      retirar: 'A negociação voltou para você.',
      mandato: 'Mandato salvo.',
    };
    assert.deepEqual(Object.keys(r), Object.keys(ESPERADO));
    for (const [nome, e] of Object.entries<any>(r)) {
      assert.deepEqual([e.avisos, e.alertas, e.igual, e.escritas], [[`Ana Ribeiro: ${ESPERADO[nome]}`], [], true, nome === 'retirar' ? 2 : 1], nome);
      assert.ok(e.dialogos <= 1, `${nome}: o formulário não reabre na outra`);
      assert.doesNotMatch(e.avisos.join(' '), /\b(recuo|alvo|BATNA)\b|1\.324/i, nome);
    }
    for (const nome of ['fazerAgora', 'nova']) assert.deepEqual(r[nome].janela, [false, 'https://wa.me/55?text=Ana'], `${nome}: a janela aberta recebe o link`);
    for (const nome of ['fazerAgoraRecusado', 'novaBarrada', 'novaSemResposta']) assert.deepEqual(r[nome].janela, [true, ''], nome);
  });
});

test('Formulário confirmado depois do Voltar do navegador: nada é enviado e o aviso diz, sem valor; cancelado ou na troca de conta, silêncio', async (t) => {
  await noNegocio(t, async (pagina) => {
    const r: any = await pagina.evaluate(async () => {
      const w = window as any;
      const saida: any = {};
      for (const nome of ['formulario', 'confirmacao', 'contaTrocada', 'formularioCancelado', 'confirmacaoCancelada']) {
        w.urbiVerso.navegarSub('/clientes?visao=negociacoes');
        await w.espera(80);
        w.negociar(1, {});
        await w.abrir(1);
        let responder = (_: any) => {};
        w.urbiVerso.formulario = () => new Promise((ok) => (responder = ok));
        w.urbiVerso.confirmar = () => new Promise((ok) => (responder = ok));
        w.tocar(nome.startsWith('confirmacao') ? 'Levar ao proprietário' : 'Pedir sugestão ao Negociador', w.cartao('Sua decisão'));
        await w.espera(30);
        // O Voltar do navegador chega ao app como a mudança de rota que o shell avisa.
        w.urbiVerso.navegarSub('/clientes?visao=negociacoes');
        await w.espera(120);
        if (nome === 'contaTrocada') { w.trocarConta(200); await w.espera(80); }
        w.escritas = [];
        w.avisos = [];
        w.alertas = [];
        const respostas: any = { confirmacao: true, formularioCancelado: null, confirmacaoCancelada: false };
        responder(nome in respostas ? respostas[nome] : { mensagem_cliente: 'Fecho por 1.300.000' });
        await w.espera(80);
        saida[nome] = { escritas: w.escritas, avisos: w.avisos, alertas: w.alertas };
      }
      return saida;
    });
    const dito = { escritas: [], avisos: ['Ana Ribeiro: você saiu da negociação antes de confirmar. O que você confirmou agora não foi enviado.'], alertas: [] };
    assert.deepEqual(r.formulario, dito);
    assert.deepEqual(r.confirmacao, dito);
    const silencio = { escritas: [], avisos: [], alertas: [] };
    assert.deepEqual(r.contaTrocada, silencio);
    assert.deepEqual(r.formularioCancelado, silencio);
    assert.deepEqual(r.confirmacaoCancelada, silencio);
  });
});

test('Mandato: autorização por mensagem ou documento confirmada com a janela já fechada avisa uma vez, sem dado do mandato; cancelada, na tela ou em outra conta, silêncio', async (t) => {
  await noNegocio(t, async (pagina) => {
    const r: any = await pagina.evaluate(async () => {
      const w = window as any;
      const saida: any = {};
      const base = w.urbiVerso.api;
      const documentos = { imovel: { id: 5, preco_c: 145000000 }, midias: [{ id: 77, tipo: 'documento', legenda: 'Carta do dono' }] };
      w.urbiVerso.api = async (rota: string, o?: any) => (rota === '/imoveis/5' ? documentos : base(rota, o));
      const janela = () => w.fundo('pc-mandato-modal')[0];
      const ir = async (sub: string) => (w.urbiVerso.navegarSub(sub), await w.espera(120));
      const LISTA = '/clientes?visao=negociacoes';
      const sair: Record<string, () => Promise<void>> = {
        naTela: async () => {},
        lista: () => ir(LISTA),
        outra: () => ir(`${LISTA}&item=2`),
        idaEVolta: async () => { await ir(LISTA); await ir(`${LISTA}&item=1`); },
        // A janela do mandato reaberta é outra: não recebe o que o formulário antigo confirmou.
        reaberta: async () => { await sair.idaEVolta(); w.tocar('Editar', w.cartao('O que o proprietário aceita')); await w.espera(60); },
        conta: async () => { await ir(LISTA); w.trocarConta(200); await w.espera(80); },
      };
      const VALORES: Record<string, any> = { 'Registrar por mensagem': { data: '2026-12-20' }, 'Anexar documento': { arquivo_id: '77', data: '2026-12-20' } };
      for (const [botao, valores] of Object.entries(VALORES)) {
        for (const [nome, fazer] of Object.entries(sair)) {
          for (const v of [valores, null]) {
            if (nome === 'conta') { w.trocarConta(100); await w.espera(80); }
            w.negociar(1);
            w.negociar(2);
            await ir(LISTA);
            await w.abrir(1);
            w.tocar('Editar', w.cartao('O que o proprietário aceita'));
            await w.espera(60);
            let responder: any = null;
            w.urbiVerso.formulario = () => new Promise((ok) => (responder = ok));
            w.tocar(botao, janela());
            await w.espera(30);
            await fazer();
            w.escritas = [];
            w.avisos = [];
            w.alertas = [];
            responder(v);
            await w.espera(80);
            saida[`${botao} · ${nome} · ${v ? 'confirmou' : 'cancelou'}`] = { avisos: w.avisos, alertas: w.alertas, escritas: w.escritas, registrada: janela() ? /registrada por mensagem em|Autorizado por documento Carta do dono/.test(w.texto(janela().shadowRoot)) : null };
          }
        }
      }
      return saida;
    });
    assert.equal(Object.keys(r).length, 24);
    for (const [caso, e] of Object.entries<any>(r)) {
      const [, nome, fim] = caso.split(' · ');
      const avisa = fim === 'confirmou' && !['naTela', 'conta'].includes(nome);
      assert.deepEqual(e, {
        avisos: avisa ? ['Ana Ribeiro: a janela do mandato fechou antes de você confirmar. O que você confirmou agora não foi guardado.'] : [],
        alertas: [],
        escritas: [],
        registrada: nome === 'naTela' ? fim === 'confirmou' : nome === 'reaberta' ? false : null,
      }, caso);
    }
  }, { varias: true });
});

test('Mandato aberto pela ficha do imóvel: a autorização confirmada depois de sair também avisa, com o nome do cliente (ou "Cliente" sem nome)', async (t) => {
  await noNegocio(t, async (pagina) => {
    const r: any = await pagina.evaluate(async () => {
      const w = window as any;
      const saida: any = {};
      const base = w.urbiVerso.api;
      let nome: string | null = null;
      w.urbiVerso.api = async (rota: string, o?: any) =>
        rota.startsWith('/negociacoes?imovel_id=') ? { dados: [{ id: 1, contato_nome: nome, conduzida_por: 'ia' }], total: 1 }
          : rota === '/imoveis/5' ? { imovel: { id: 5, titulo: 'Casa 4 quartos', tipo: 'casa', situacao: 'ativo', preco_c: 145000000 }, midias: [], qualidade: { nota: 80, faltas: [] }, fotos_publicas: 0, autorizacoes: [], visitas: [], negocios: [], interessados: [] }
            : rota === '/imoveis/5/contexto' ? { numeros: { visitas: 0, enviados: 0, cliques: 0, negocios: 0 }, anunciavel: true, combinam: [] } : base(rota, o);
      w.negociar(1);
      for (nome of ['Ana Ribeiro', null]) {
        w.urbiVerso.navegarSub('/inicio');
        await w.espera(80);
        w.urbiVerso.navegarSub('/imoveis?item=5&secao=reservado');
        await w.espera(150);
        w.tocar('Editar mandato');
        await w.espera(60);
        let responder: any = null;
        w.urbiVerso.formulario = () => new Promise((ok) => (responder = ok));
        w.tocar('Registrar por mensagem', w.fundo('pc-mandato-modal')[0]);
        await w.espera(30);
        w.urbiVerso.navegarSub('/inicio');
        await w.espera(80);
        w.avisos = [];
        responder({ data: '2026-12-20' });
        await w.espera(60);
        saida[String(nome)] = w.avisos;
      }
      return saida;
    });
    const frase = 'a janela do mandato fechou antes de você confirmar. O que você confirmou agora não foi guardado.';
    assert.deepEqual(r, { 'Ana Ribeiro': [`Ana Ribeiro: ${frase}`], null: [`Cliente: ${frase}`] });
  });
});

test('Um envio por vez é da negociação: ir a outra e voltar mantém os botões ocupados até o envio terminar, e o fim de outro não os solta', async (t) => {
  await noNegocio(t, async (pagina) => {
    const r: any = await pagina.evaluate(async () => {
      const w = window as any;
      const ir = async (id: number) => (w.urbiVerso.navegarSub(`/clientes?visao=negociacoes&item=${id}`), await w.espera(120));
      const ocupado = () => w.achada('Assumir', w.cartao('Resumo')).hasAttribute('desabilitado');
      w.negociar(1);
      w.negociar(2);
      await w.abrir(1);
      const soltar: Record<string, () => void> = {};
      const presas: Record<string, Promise<void>> = {};
      for (const id of ['1', '2']) presas[id] = new Promise((ok) => (soltar[id] = ok));
      w.PRENDER = (m: string, c: string) => (m === 'POST' ? presas[c.split('/')[2]] : null);
      const saida: any = {};
      w.tocar('Assumir', w.cartao('Resumo'));
      await ir(2);
      saida.outraLivre = ocupado();
      w.tocar('Assumir', w.cartao('Resumo'));
      await ir(1);
      saida.voltou = ocupado();
      w.tocar('Assumir', w.cartao('Resumo'));
      soltar['2']();
      await w.espera(100);
      saida.fimDaOutra = ocupado();
      saida.escritas = w.escritas.length;
      soltar['1']();
      await w.espera(100);
      saida.terminou = ocupado();
      // A que falha também solta, com a pessoa fora e de volta.
      w.AO_GRAVAR = () => { throw Object.assign(new Error('x'), { status: 409 }); };
      const solta = w.prender((m: string) => m === 'POST');
      w.tocar('Assumir', w.cartao('Resumo'));
      await ir(2);
      solta();
      await w.espera(100);
      await ir(1);
      saida.depoisDaFalha = ocupado();
      // A pergunta do "abaixo do recuo" deixada aberta não prende a trava, e a resposta dada na outra não envia.
      w.AO_GRAVAR = () => { throw Object.assign(new Error('x'), { status: 422, codigo: 'MOVIMENTO_BLOQUEADO', detalhes: ['ABAIXO_DO_RECUO: x'] }); };
      w.urbiVerso.formulario = async () => ({ valor: '1.300.000', canal: 'portal' });
      let responder = (_: boolean) => {};
      w.urbiVerso.confirmar = () => new Promise((ok) => (responder = ok));
      w.escritas = [];
      w.tocar('Nova contraproposta');
      await w.espera(100);
      await ir(2);
      await ir(1);
      saida.perguntaAberta = ocupado();
      await ir(2);
      responder(true);
      await w.espera(100);
      saida.enviosDaPergunta = w.escritas.length;
      return saida;
    });
    assert.deepEqual(r, { outraLivre: false, voltou: true, fimDaOutra: true, escritas: 2, terminou: false, depoisDaFalha: false, perguntaAberta: false, enviosDaPergunta: 1 });
  });
});

test('Releitura que falha: a tela avisa, guarda o que havia e tenta de novo; a que recusa o acesso tira o detalhe e o mandato da tela', async (t) => {
  await noNegocio(t, async (pagina) => {
    const r: any = await pagina.evaluate(async () => {
      const w = window as any;
      const saida: any = {};
      const meu = { conduzida_por: 'humano', negociador_nome: 'Carla', negociador_usuario_id: 1 };
      const cair = (status: number) => (w.PRENDER = (m: string, c: string) => { if (m === 'GET' && c.startsWith('/negociacoes/1')) throw Object.assign(new Error('x'), { status }); return null; });
      const banner = () => w.fundo('urbi-banner').map(w.texto).join(' ');
      w.negociar(1, meu);
      await w.abrir(1);
      w.tocar('mostrar os dois');
      w.tocar('mostrar');
      await w.espera();
      const antes = w.decisao();
      cair(500);
      w.tocar('Devolver ao Negociador', w.cartao('Resumo'));
      await w.espera(100);
      saida.falhou = { banner: banner(), igual: JSON.stringify(antes) === JSON.stringify(w.decisao()), valores: /1\.413\.579/.test(w.dom()) };
      w.PRENDER = () => null;
      w.tocar('Tentar de novo');
      await w.espera(100);
      saida.voltou = banner();
      for (const status of [403, 404]) {
        w.PRENDER = () => null;
        await w.abrir(1);
        w.tocar('mostrar os dois');
        w.tocar('mostrar');
        await w.espera();
        const abertos = w.dom();
        cair(status);
        w.tocar('Devolver ao Negociador', w.cartao('Resumo'));
        await w.espera(100);
        saida[status] = { abertos, depois: w.dom(), cartoes: w.fundo('urbi-card').length, titulo: w.pagina().titulo };
      }
      return saida;
    });
    assert.match(r.falhou.banner, /Não foi possível atualizar/);
    assert.deepEqual([r.falhou.igual, r.falhou.valores, r.voltou], [true, true, '']);
    for (const status of [403, 404]) {
      assert.match(r[status].abertos, SIGILO);
      assert.doesNotMatch(r[status].depois, SIGILO, String(status));
      assert.doesNotMatch(r[status].depois, /Ana Ribeiro/, String(status));
      assert.deepEqual([r[status].cartoes, r[status].titulo], [0, 'Negociação']);
    }
  }, { papeis: ['negociador'] });
});

test('Retirar já confirmado termina mesmo com a pessoa em outra negociação antes de a lista de atribuições chegar', async (t) => {
  await noNegocio(t, async (pagina) => {
    const r: any = await pagina.evaluate(async () => {
      const w = window as any;
      const base = w.urbiVerso.api;
      w.urbiVerso.api = async (rota: string, o?: any) => {
        if (!rota.startsWith('/negociador/atribuicoes?')) return base(rota, o);
        await w.PRENDER('GET', '/negociador/atribuicoes');
        return { dados: [{ id: 31 }] };
      };
      w.negociar(1, { conduzida_por: 'humano', negociador_nome: 'Carla', negociador_usuario_id: 8 });
      w.negociar(2);
      await w.abrir(1);
      const soltar = w.prender((_: string, c: string) => c === '/negociador/atribuicoes');
      w.tocar('Retirar do negociador');
      await w.espera(40);
      w.urbiVerso.navegarSub('/clientes?visao=negociacoes&item=2');
      await w.espera(120);
      const antes = w.escritas.length;
      soltar();
      await w.espera(120);
      return { antes, escritas: w.escritas, avisos: w.avisos, alertas: w.alertas, titulo: w.pagina().titulo };
    });
    assert.deepEqual(r, { antes: 0, escritas: [['PATCH', '/negociador/atribuicoes/31', { ativa: false }]], avisos: ['Ana Ribeiro: A negociação voltou para você.'], alertas: [], titulo: 'Bruno Lima · Sala comercial' });
  });
});

test('Sem contato nem imóvel no cadastro, o cabeçalho traz o código (ou o título neutro) e as ações continuam', async (t) => {
  await noNegocio(t, async (pagina) => {
    const r: any = await pagina.evaluate(async () => {
      const w = window as any;
      const sem = { contato_nome: null, imovel_titulo: null, imovel_codigo: null };
      w.negociar(1, sem);
      await w.abrir(1);
      const comCodigo = w.pagina();
      w.negociar(1, { ...sem, codigo: null });
      await w.abrir(1);
      return { comCodigo, semCodigo: w.pagina() };
    });
    const resto = { sub: 'Rodada 3 de 6 · a vez é sua · vence hoje, 18h', menu: ['Assumir', 'Encerrar como ganha', 'Encerrar como perdida'] };
    assert.deepEqual(r, { comCodigo: { titulo: 'NG-0001', ...resto }, semCodigo: { titulo: 'Negociação', ...resto } });
  });
});

test('Envio em voo: o botão principal mostra que está carregando, também quando quem envia é o formulário deixado aberto na ida e volta', async (t) => {
  await noNegocio(t, async (pagina) => {
    const r: any = await pagina.evaluate(async () => {
      const w = window as any;
      const ir = async (id: number) => (w.urbiVerso.navegarSub(`/clientes?visao=negociacoes&item=${id}`), await w.espera(120));
      const carregando = () => w.fundo('urbi-botao', w.cartao('Sua decisão')).filter((b: any) => b.hasAttribute('carregando')).map(w.texto);
      w.negociar(1, { estado: 'ativa' });
      w.negociar(2);
      await w.abrir(1);
      const saida: any = { parado: carregando() };
      w.urbiVerso.formulario = async () => ({ mensagem_cliente: '' });
      let soltar = w.prender((m: string) => m === 'POST');
      w.tocar('Pedir sugestão ao Negociador', w.cartao('Sua decisão'));
      await w.espera(40);
      saida.emVoo = carregando();
      soltar();
      await w.espera(100);
      saida.terminou = carregando();
      // O formulário fica aberto enquanto a pessoa vai a outra e volta, e só então é confirmado.
      let responder = (_: any) => {};
      w.urbiVerso.formulario = () => new Promise((ok) => (responder = ok));
      w.tocar('Pedir sugestão ao Negociador', w.cartao('Sua decisão'));
      await w.espera(20);
      await ir(2);
      await ir(1);
      soltar = w.prender((m: string) => m === 'POST');
      responder({ mensagem_cliente: '' });
      await w.espera(40);
      saida.deVolta = [carregando(), w.achada('Assumir', w.cartao('Resumo')).hasAttribute('desabilitado')];
      soltar();
      await w.espera(100);
      saida.fim = [carregando(), w.achada('Assumir', w.cartao('Resumo')).hasAttribute('desabilitado'), w.escritas.length];
      return saida;
    });
    const PEDIR = ['Pedir sugestão ao Negociador'];
    assert.deepEqual(r, { parado: [], emVoo: PEDIR, terminou: [], deVolta: [PEDIR, true], fim: [[], false, 2] });
  });
});

test('Mandato: trocar quem negocia (ou salvar), sair e voltar antes da resposta atualiza a página e não fecha a janela reaberta', async (t) => {
  await noNegocio(t, async (pagina) => {
    const r: any = await pagina.evaluate(async () => {
      const w = window as any;
      const ir = async (id: number) => (w.urbiVerso.navegarSub(`/clientes?visao=negociacoes&item=${id}`), await w.espera(120));
      const janela = () => w.fundo('pc-mandato-modal')[0];
      const editar = async () => (w.tocar('Editar', w.cartao('O que o proprietário aceita')), await w.espera(60));
      const trocar = (para: string) => janela().shadowRoot.querySelector('urbi-select').dispatchEvent(new CustomEvent('urbi:select-change', { detail: { valor: para } }));
      const ver = () => ({ avisos: w.avisos.splice(0), alertas: w.alertas.splice(0), aberta: !!janela(), quem: janela()?.shadowRoot.querySelector('urbi-select').getAttribute('valor'), resumo: w.texto(w.cartao('Resumo')).slice(0, 40), menu: w.pagina().menu[0] });
      const saida: any = {};
      for (const [nome, sair, reabrir] of [
        ['idaEVolta', async () => { await ir(2); await ir(1); }, false],
        ['reaberta', async () => { await ir(2); await ir(1); }, true],
        ['cancelada', async () => { w.tocar('Cancelar', janela()); await w.espera(60); }, true],
      ] as const) {
        w.negociar(1);
        w.negociar(2);
        await w.abrir(1);
        await editar();
        w.AO_GRAVAR = () => ((w.D[1].conduzida_por = 'corretor'), { ok: true });
        const soltar = w.prender((m: string) => m === 'POST');
        trocar('corretor');
        await w.espera(20);
        await sair();
        if (reabrir) await editar();
        soltar();
        await w.espera(120);
        saida[nome] = ver();
      }
      // Salvar tem o mesmo cuidado: o aviso sai, a página relê e a janela reaberta fica.
      w.negociar(1);
      w.AO_GRAVAR = () => ((w.D[1].mandato_resumo.preco_pedido_c = 150000000), { ok: true });
      await w.abrir(1);
      await editar();
      const soltar = w.prender((m: string) => m === 'PUT');
      w.tocar('Salvar mandato');
      await w.espera(20);
      await ir(2);
      await ir(1);
      await editar();
      soltar();
      await w.espera(120);
      saida.salvar = { avisos: w.avisos, aberta: !!janela(), pedido: /Pedido R\$ 1\.500\.000/.test(w.texto(w.cartao('O que o proprietário aceita'))) };
      return saida;
    });
    const dito = { avisos: ['Você passou a negociar.'], alertas: [], resumo: 'Quem negocia Você Devolver ao Negociador', menu: 'Devolver ao Negociador' };
    assert.deepEqual(r.idaEVolta, { ...dito, aberta: false, quem: undefined });
    assert.deepEqual(r.reaberta, { ...dito, aberta: true, quem: 'corretor' });
    assert.deepEqual(r.cancelada, { ...dito, aberta: true, quem: 'corretor' });
    assert.deepEqual(r.salvar, { avisos: ['Mandato salvo.'], aberta: true, pedido: true });
  });
});

test('Mandato aberto: a gravação anterior que termina atualiza o negociador humano e os campos de versão nova; a mesma versão e o salvar normal não', async (t) => {
  await noNegocio(t, async (pagina) => {
    const r: any = await pagina.evaluate(async () => {
      const w = window as any;
      const api = w.urbiVerso.api;
      w.urbiVerso.api = async (rota: string, o?: any) => (rota === '/negociador/negociadores' ? { dados: [{ usuario_id: 7, nome: 'Carla', tem_papel: true }, { usuario_id: 8, nome: 'Davi', tem_papel: true }] } : api(rota, o));
      const janela = () => w.fundo('pc-mandato-modal')[0];
      const editar = async () => (w.tocar('Editar', w.cartao('O que o proprietário aceita')), await w.espera(60));
      const trocar = (para: string) => janela().shadowRoot.querySelector('urbi-select').dispatchEvent(new CustomEvent('urbi:select-change', { detail: { valor: para } }));
      const campo = (rotulo: string) => janela().shadowRoot.querySelector(`urbi-input[label="${rotulo}"]`);
      const digitar = (rotulo: string, valor: string) => campo(rotulo).dispatchEvent(new CustomEvent('urbi:input-change', { detail: { valor } }));
      const ver = () => ({ quem: janela().shadowRoot.querySelector('urbi-select').getAttribute('valor'), alvo: campo('Alvo (R$)').getAttribute('valor'), recuoAberto: !!campo('Ponto de recuo (R$)'), avisos: w.avisos.splice(0) });
      // O envio da primeira janela fica preso; a pessoa cancela, reabre, digita e só então ele termina.
      const cancelarEReabrir = async (metodo: string, agir: () => void, gravado: () => void) => {
        await editar();
        w.AO_GRAVAR = () => (gravado(), { ok: true });
        const soltar = w.prender((m: string) => m === metodo);
        agir();
        await w.espera(20);
        w.tocar('Cancelar', janela());
        await w.espera(60);
        await editar();
        digitar('Alvo (R$)', '1.400.000');
        w.tocar('mostrar', janela());
        await w.espera(20);
        const antes = ver();
        soltar();
        await w.espera(120);
        const depois = ver();
        w.tocar('Cancelar', janela());
        await w.espera(60);
        return { antes, depois };
      };
      const saida: any = {};
      w.negociar(1, { conduzida_por: 'humano', negociador_usuario_id: 7, negociador_nome: 'Carla' });
      await w.abrir(1);
      saida.humano = await cancelarEReabrir('POST', () => trocar('humano:8'), () => (w.D[1].negociador_usuario_id = 8));
      w.negociar(1);
      await w.abrir(1);
      saida.versaoNova = await cancelarEReabrir('PUT', () => w.tocar('Salvar mandato'), () => (w.M[1] = { ...w.M[1], versao: 2, alvo_c: 139000000 }));
      w.negociar(1);
      await w.abrir(1);
      await editar();
      w.AO_GRAVAR = () => ((w.M[1] = { ...w.M[1], versao: 2 }), { ok: true });
      w.tocar('Salvar mandato');
      await w.espera(150);
      saida.normal = { avisos: w.avisos.splice(0), aberta: !!janela() };
      return saida;
    });
    const { humano: h, versaoNova: v, normal } = r;
    assert.deepEqual([h.antes.quem, h.depois.quem], ['humano:7', 'humano:8'], 'de um humano a outro, o seletor acompanha');
    assert.deepEqual([h.depois.alvo, h.depois.recuoAberto], ['1.400.000', true], 'mesma versão relida: o digitado fica');
    assert.doesNotMatch(h.depois.avisos.join(' '), /O mandato mudou/);
    assert.deepEqual([v.antes.alvo, v.depois.alvo, v.depois.recuoAberto], ['1.400.000', '1.390.000', false], 'versão nova: campos refeitos e recuo mascarado');
    assert.deepEqual(v.depois.avisos, ['Mandato salvo.', 'O mandato mudou: os campos mostram os valores novos. Confira antes de salvar.']);
    assert.deepEqual(normal, { avisos: ['Mandato salvo.'], aberta: false });
  });
});

test('O que os números dizem: oferta e teto abaixo do mínimo aparecem só com os valores à mostra', async (t) => {
  await noNegocio(t, async (pagina) => {
    const r: any = await pagina.evaluate(async () => {
      const w = window as any;
      w.negociar(1, { propostas: [w.oferta(13, 1, 131000000)], teto_estimado_comprador_c: 130000000 });
      await w.abrir(1);
      const escondido = w.texto(w.cartao('O que o proprietário aceita'));
      w.tocar('mostrar os dois');
      await w.espera();
      return { escondido, aberto: w.texto(w.cartao('O que o proprietário aceita')) };
    });
    assert.doesNotMatch(r.escondido, /A última oferta|teto estimado/);
    assert.match(r.aberto, /A última oferta está abaixo do mínimo aceito\..*O teto estimado do comprador fica abaixo do mínimo: sem espaço para acordo hoje\./);
  });
});

test('Passagem ao corretor: o aviso não diz onde a oferta ou o teto estão em relação ao mínimo; os outros motivos seguem iguais', async (t) => {
  await noNegocio(t, async (pagina) => {
    const avisos: any = await pagina.evaluate(async (d: any) => {
      const w = window as any;
      w.urbiVerso.formulario = async () => ({ mensagem_cliente: '' });
      for (const motivos of [['oferta_abaixo_do_recuo', 'sem_zopa'], ['sem_zopa', 'comissao'], ['permuta'], []]) {
        w.negociar(1);
        w.AO_GRAVAR = () => ({ passagem: true, motivos_passagem: motivos.map((motivo) => ({ motivo, descricao: d[motivo] })) });
        await w.abrir(1);
        w.tocar('Pedir sugestão ao Negociador');
        await w.espera(80);
      }
      return w.avisos;
    }, DESCRICAO_PASSAGEM);
    assert.deepEqual(avisos, [
      'A negociação passou a você: a oferta pede a sua decisão',
      'A negociação passou a você: a oferta pede a sua decisão; o cliente falou de comissão',
      'A negociação passou a você: o cliente propôs permuta',
      'A negociação passou a você: o Negociador pediu.',
    ]);
  });
});

test('Releitura que falhou: "Tentar de novo" fica dentro da faixa de alerta', async (t) => {
  await noNegocio(t, async (pagina) => {
    const r: any = await pagina.evaluate(async () => {
      const w = window as any;
      w.negociar(1);
      await w.abrir(1);
      w.PRENDER = (m: string, c: string) => { if (m === 'GET' && c === '/negociacoes/1') throw Object.assign(new Error('x'), { status: 500 }); return null; };
      w.tocar('Assumir', w.cartao('Resumo'));
      await w.espera(100);
      const b = w.achada('Tentar de novo');
      return [b.parentElement.localName, b.getAttribute('slot'), b.parentElement.getAttribute('variante')];
    });
    assert.deepEqual(r, ['urbi-banner', 'acao', 'alerta']);
  });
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
      'Ana Ribeiro ofereceu R$ 1.390.000 Espera você Rodada 3 · hoje, 8h12 · à vista · pelo portal · vale até hoje, 18h Última fala do cliente · hoje, 8h12 “Chegamos a 1,39, à vista. É o nosso limite.”',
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
    const corretor = { nome: 'Fulano', creci: null, telefone: null, cor: '#cc0000', foto_url: null };
    // O que a rota nunca manda: se um dia mandar, a tela do cliente continua sem mostrar.
    const veneno = { mandato_resumo: { so_voce_ve: true, preco_pedido_c: 145000000, alvo_c: 141357900, recuo_c: 132468000, rodadas_max: 6, passo_max_pct: 3 }, mandato: { alvo_c: 141357900, recuo_c: 132468000, batna_vendedor: 'Aluga ao vizinho' }, alvo_c: 141357900, recuo_c: 132468000, batna_vendedor: 'Aluga ao vizinho' };
    const imovel = { codigo: 'IM-0001', titulo: 'Casa 4 quartos', tipo: 'casa', preco_c: 145000000, bairro: 'Jardim Botânico', cidade: 'Brasília', quartos: 4, fotos: [], reacao: null, ...veneno };
    const selecao = { titulo: 'Para a Ana', mensagem: null, url_reacao: 'https://x/r', expira_em: null, corretor, itens: [imovel], ...veneno };
    const portal = { corretor, url_acoes: 'https://x/a', fuso: 'America/Sao_Paulo', selecoes: [selecao], agenda: [], tarefas: [], jornada: { desde: '2026-11-01', imoveis_recebidos: 1, visitas_feitas: 0, eventos: [] }, conversa: [], ...veneno,
      negociacoes: [{ ref: 11, situacao: 'sua_vez', pode_agir: true, preco_pedido_c: 145000000, imovel, propostas: [{ ref: 1, rodada: 1, quem: 'vendedor', valor_c: 142000000, condicoes: null, concessao: null, contrapartida: null, validade_ate: null, estado: 'enviada', quando: agora }], ...veneno }] };
    const pagina = { publicada: true, pagina: { endereco: 'p1', nome: 'Fulano', creci: null, telefone: null, cor: '#cc0000', foto_url: null, url_formulario: null, blocos: [{ tipo: 'imoveis', ativo: true, titulo: 'Imóveis' }], ...veneno }, imoveis: [imovel], ...veneno };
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
      assert.match(html, /Fulano/, `${tag}: desenhou`);
      if (tag === 'pc-portal-cliente') assert.match(html, /<ol class="ofertas">/, 'a seção da proposta foi aberta');
      assert.doesNotMatch(html, SIGILO, tag);
      assert.doesNotMatch(html, /O que o proprietário aceita|Mínimo aceito|só você vê|\bAlvo\b|BATNA/i, tag);
    }
  } finally {
    await navegador.close();
  }
  // E nenhum arquivo público importa a tela do negócio nem lê o resumo do mandato.
  for (const f of ['pagina-publica', 'selecao', 'atendente', 'link']) assert.doesNotMatch(readFileSync(`frontend/publico/${f}.ts`, 'utf8'), /mandato_resumo|telas\/(negociacoes|mandato)/, f);
});

test('O selo do mandato diz quem o vê: o negociador humano lê que o corretor também vê (#497)', async (t) => {
  const ler = (pagina: any) => pagina.evaluate(async () => {
    const w = window as any;
    w.negociar(1, { conduzida_por: 'humano', negociador_nome: 'Carla', negociador_usuario_id: 1 });
    await w.abrir(1);
    return w.texto(w.cartao('O que o proprietário aceita'));
  });
  await noNegocio(t, async (pagina) => {
    const texto: string = await ler(pagina);
    assert.match(texto, /só você e o corretor veem.*Só você, o corretor e o Negociador veem\. O cliente nunca vê\./);
  }, { papeis: ['negociador'] });
  await noNegocio(t, async (pagina) => {
    assert.match(await ler(pagina), /só você vê.*Só você e o Negociador veem\. O cliente nunca vê\./);
  });
});

test('Negociação de imóvel removido: sem botão de proposta, com o motivo; encerrar, a decisão do proprietário e o descarte continuam (#504)', async (t) => {
  const r: any = {};
  const ver = (papeis: string[]) => async (pagina: any) => {
    Object.assign(r, await pagina.evaluate(async (papel: string) => {
      const w = window as any;
      const saida: any = {};
      const orfa = { imovel_removido: true, imovel_titulo: null };
      const casos: Record<string, any> = {
        oferta: {}, sugestao: { sugestao: w.SUGESTAO }, proprietario: { estado: 'aguardando_proprietario', propostas: w.PROPOSTAS.map((p: any) => (p.id === 13 ? { ...p, estado: 'aceita' } : p)) },
      };
      for (const [nome, mais] of Object.entries(casos)) {
        w.negociar(1, { ...orfa, ...mais });
        await w.abrir(1);
        saida[`${papel} · ${nome}`] = w.decisao();
      }
      for (const [nome, mais] of Object.entries({ vazio: orfa, 'vazio com imóvel': {} })) {
        w.negociar(1, { ...mais, propostas: [] });
        await w.abrir(1);
        saida[`${papel} · ${nome}`] = w.texto(w.cartao('Rodadas'));
      }
      if (papel === 'corretor') {
        w.negociar(1, orfa);
        await w.abrir(1);
        w.urbiVerso.formulario = async (o: any) => ((saida.formulario = o.titulo), null);
        w.tocar('Encerrar como perdida', w.cartao('Sua decisão'));
        await w.espera(60);
      }
      return saida;
    }, papeis[0]));
  };
  await noNegocio(t, ver(['corretor']));
  if (!playwright()) return;
  await noNegocio(t, ver(['negociador']), { papeis: ['negociador'] });
  for (const nome of ['oferta', 'sugestao']) {
    const d = r[`corretor · ${nome}`];
    assert.equal(d.titulo, 'O imóvel desta negociação foi removido');
    assert.match(d.texto, /Não dá para registrar nem enviar proposta/);
    assert.deepEqual(d.botoes, ['*Encerrar como perdida']);
    assert.deepEqual(d.menu, nome === 'sugestao' ? ['Descartar a sugestão'] : []);
    const h = r[`negociador · ${nome}`];
    assert.deepEqual(h.botoes, []);
    assert.match(h.texto, /Só o corretor encerra a negociação/);
  }
  assert.deepEqual([r['corretor · proprietario'].botoes, r['corretor · proprietario'].menu], [['*Aceita', 'Recusa'], []]);
  assert.match(r['corretor · proprietario'].texto, /O imóvel desta negociação foi removido/);
  assert.equal(r.formulario, 'Encerrar como perdida');
  for (const papel of ['corretor', 'negociador']) {
    assert.match(r[`${papel} · vazio`], /Nenhuma proposta ainda\./);
    assert.doesNotMatch(r[`${papel} · vazio`], /Registre a oferta/);
    assert.match(r[`${papel} · vazio com imóvel`], /Nenhuma proposta ainda\. Registre a oferta do cliente para começar\./);
  }
});

test('Mandato: dois toques em cada ação abrem um formulário só e gravam uma vez; a falha inesperada avisa, no mandato e na negociação (#504)', async (t) => {
  await noNegocio(t, async (pagina) => {
    const r: any = await pagina.evaluate(async () => {
      const w = window as any;
      const saida: any = { formularios: {}, falhas: {} };
      const base = w.urbiVerso.api;
      w.urbiVerso.api = async (rota: string, o?: any) => (rota === '/imoveis/5' ? { imovel: { id: 5, preco_c: 145000000 }, midias: [{ id: 77, tipo: 'documento', legenda: 'Carta do dono' }] } : base(rota, o));
      w.negociar(1);
      await w.abrir(1);
      const janela = () => w.fundo('pc-mandato-modal')[0];
      w.tocar('Editar', w.cartao('O que o proprietário aceita'));
      await w.espera(60);
      for (const botao of ['Registrar por mensagem', 'Anexar documento']) {
        const soltar: any[] = [];
        w.urbiVerso.formulario = () => new Promise((ok) => soltar.push(ok));
        w.tocar(botao, janela());
        w.tocar(botao, janela());
        w.tocar(botao === 'Anexar documento' ? 'Registrar por mensagem' : 'Anexar documento', janela());
        await w.espera(30);
        const primeiro = soltar.length;
        soltar.forEach((s) => s(null));
        await w.espera(30);
        // Fechado o primeiro, o botão volta a responder.
        w.tocar(botao, janela());
        await w.espera(30);
        saida.formularios[botao] = [primeiro, soltar.length - primeiro];
        soltar.at(-1)(null);
        await w.espera(30);
        w.avisos = [];
        w.urbiVerso.formulario = async () => { throw Object.assign(new Error('detalhe técnico'), { status: 500 }); };
        w.tocar(botao, janela());
        await w.espera(30);
        saida.falhas[botao] = [...w.avisos];
      }
      w.escritas = [];
      const soltarPut = w.prender((m: string) => m === 'PUT');
      w.tocar('Salvar mandato', janela());
      w.tocar('Salvar mandato', janela());
      await w.espera(30);
      soltarPut();
      await w.espera(80);
      saida.puts = w.escritas.length;
      w.negociar(1);
      await w.abrir(1);
      w.avisos = [];
      w.urbiVerso.confirmar = async () => { throw Object.assign(new Error('detalhe técnico'), { status: 500 }); };
      w.tocar('Levar ao proprietário');
      await w.espera(60);
      saida.falhas.negociacao = w.avisos;
      return saida;
    });
    const FRASE = ['Não foi possível concluir agora. Tente de novo; se continuar, avise a equipe pelo botão de ajuda.'];
    assert.deepEqual(r, {
      formularios: { 'Registrar por mensagem': [1, 1], 'Anexar documento': [1, 1] },
      falhas: { 'Registrar por mensagem': FRASE, 'Anexar documento': FRASE, negociacao: FRASE },
      puts: 1,
    });
  });
});
