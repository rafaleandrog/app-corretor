import { test } from 'node:test';
import assert from 'node:assert/strict';
import schema from '../schema.json';
import { rotas } from '../backend/rotas';
import { BancoFalso, comServidor, type Ator, type Unico } from './apoio';

// #493 (QA da rodada 5: T1-01, T2-02 e T4-02): remover um cliente ou um imóvel não deixa pendência viva.
// Início, agenda, Conversas e Para você param de mostrar quem saiu, com as contagens batendo com a lista;
// o imóvel em negociação não se remove, e a negociação que ficou órfã só se encerra.

const EM_ANDAMENTO = (schema.tabelas.negociacoes.unicos as unknown[]).find((u) => !Array.isArray(u)) as Exclude<Unico, string>;
const UNICOS: Record<string, Unico[]> = { negociacoes: [EM_ANDAMENTO, 'codigo'], contatos: ['telefone'], etapas_funil: ['pipeline+nome'], configuracoes_conta: ['chave'] };
const A: Ator = { usuario: 1, conta: 100, papeis: ['corretor'] };
const B: Ator = { usuario: 2, conta: 200, papeis: ['corretor'] };
/** Quem atende as duas contas, com a 100 ativa: as leituras passam pelo escopo de `backend/escopo.ts`. */
const DUAS: Ator = { usuario: 9, conta: 100, contas: [100, 200], papeis: ['corretor'] };
const SHELL = { revogarIngressoWh: async () => ({}) };

type Chamar = Parameters<Parameters<typeof comServidor>[4]>[0];
const em = (banco: BancoFalso, ator: Ator, fn: (chamar: Chamar) => Promise<void>, shell: Record<string, unknown> = SHELL) => comServidor(rotas, ator, banco, shell, fn);

const daqui = (ms: number) => new Date(Date.now() + ms).toISOString();
/** Um instante de hoje, no fuso da conta, que não muda de dia perto da meia-noite. */
const hojeAoMeioDia = () => `${new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' })}T15:00:00.000Z`;

/** Um cliente com visita hoje, conversa, uma decisão esperando e uma ação feita hoje pelo app. */
async function cliente(banco: BancoFalso, conta: number, nome: string, minutos = 0) {
  const d = banco.dados(conta);
  const contato = await d.criar('contatos', { nome, telefone: `+55619${String(conta).slice(0, 1)}${String(banco.linhas('contatos').length).padStart(7, '0')}`, papeis: ['comprador'], responsavel_id: 1 });
  const contato_id = Number(contato.id);
  const visita = await d.criar('atividades', { tipo: 'visita', titulo: `Visita de ${nome}`, contato_id, responsavel_id: 1, quando: hojeAoMeioDia(), status: 'pendente' });
  const conversa = await d.criar('conversas', { contato_id, canal: 'portal', atendido_por: 'humano', estado: 'aguardando_corretor', nao_lidas: 2, ultima_mensagem: `Oi, é ${nome}`, ultima_mensagem_em: daqui(-minutos * 60e3 - 60e3) });
  const decisao = await acao(banco, conta, { refs: { contato_id } });
  const feita = await acao(banco, conta, { refs: { contato_id }, tipo_acao: 'lembrar', estado: 'executada', feito_em: new Date().toISOString(), prazo_ate: null });
  return { id: contato_id, nome, visita, conversa, decisao, feita };
}

let chave = 0;
const acao = (banco: BancoFalso, conta: number, x: Record<string, unknown> = {}) =>
  banco.dados(conta).criar('acoes_agente', {
    chave_idempotencia: `t${++chave}`, versao: 1, recebido_em: daqui(-3600e3), canal: 'portal_cliente', tipo_acao: 'responder', urgencia: 'hoje', agente: 'app', estado: 'escalada',
    prazo_ate: daqui(3600e3), remetente: null, classificado_por: { nivel: 'regra' }, ...x,
  });

/** Como estava antes do conserto: o cliente saiu e os filhos ficaram vivos. */
const orfao = (banco: BancoFalso, contatoId: number) => {
  banco.linhas('contatos').find((c) => c.id === contatoId)!.removido_em = daqui(-86400e3);
};

/** As quatro leituras, com as contagens que as acompanham. */
async function leituras(chamar: Chamar) {
  const [inicio, atividades, conversas, paraVoce] = [
    (await chamar('GET', '/inicio')).corpo, (await chamar('GET', '/atividades?status=pendente')).corpo, (await chamar('GET', '/conversas')).corpo, (await chamar('GET', '/para-voce')).corpo,
  ];
  return {
    fila: inicio.fila.map((i: any) => i.contato_id),
    agenda_hoje: inicio.agenda_hoje.map((i: any) => i.contato_id),
    decisoes_pendentes: inicio.decisoes_pendentes,
    agentes_fizeram_hoje: inicio.agentes_fizeram_hoje,
    atividades: atividades.dados.map((a: any) => a.contato_id),
    atividades_total: atividades.total,
    conversas: conversas.dados.map((c: any) => c.contato_id),
    conversas_total: conversas.total,
    contadores: conversas.contadores,
    decisoes: paraVoce.decisoes.itens.map((i: any) => i.refs.contato_id),
    decisoes_total: paraVoce.decisoes.total,
    fizeram_hoje: paraVoce.fizeram_hoje.map((i: any) => i.refs.contato_id),
    fizeram_hoje_total: paraVoce.fizeram_hoje_total,
  };
}
/** O que as quatro leituras devolvem quando só `c` está na conta. */
const so = (c: number) => ({
  fila: [c], agenda_hoje: [c], decisoes_pendentes: 1, agentes_fizeram_hoje: 1, atividades: [c], atividades_total: 1, conversas: [c], conversas_total: 1, decisoes: [c], decisoes_total: 1, fizeram_hoje: [c], fizeram_hoje_total: 1,
});
const semContadores = ({ contadores: _c, ...r }: Awaited<ReturnType<typeof leituras>>) => r;

// ---------- Cliente removido pela rota ----------

test('remover o cliente fecha o que era dele: some das quatro leituras; o de outro cliente fica', async () => {
  const banco = new BancoFalso(UNICOS);
  const sai = await cliente(banco, 100, 'Sai');
  const fica = await cliente(banco, 100, 'Fica', 5);
  const feitaAntes = await banco.dados(100).criar('atividades', { tipo: 'ligacao', titulo: 'Já ligou', contato_id: sai.id, responsavel_id: 1, quando: daqui(-86400e3), status: 'feita' });
  // Esperando um agente, e uma conhecida só pelo remetente: também eram do cliente.
  const naFila = await acao(banco, 100, { refs: {}, remetente: { contato_id: sai.id }, estado: 'a_classificar' });
  const doOutro = await acao(banco, 100, { refs: { contato_id: fica.id }, estado: 'a_planejar' });
  await em(banco, A, async (chamar) => {
    assert.deepEqual((await chamar('PATCH', `/contatos/${sai.id}/remover`)).corpo, { id: sai.id, removido: true });
    assert.deepEqual(semContadores(await leituras(chamar)), so(fica.id));
  });
  // Nada é apagado: cancela, arquiva e encerra.
  const linha = (t: string, id: unknown) => banco.linhas(t).find((l) => l.id === id)!;
  assert.deepEqual([linha('atividades', sai.visita.id).status, linha('atividades', sai.visita.id).removido_em ?? null], ['cancelada', null]);
  assert.equal(linha('atividades', feitaAntes.id).status, 'feita', 'o que já foi feito não muda');
  assert.ok(linha('conversas', sai.conversa.id).arquivada_em);
  for (const id of [sai.decisao.id, naFila.id]) {
    const a = linha('acoes_agente', id);
    assert.deepEqual([a.estado, a.aprovado_por_id, a.classificado_por.encerrada_por, !!a.decidido_em], ['recusada', 1, 'cliente_removido', true]);
  }
  assert.equal(linha('acoes_agente', sai.feita.id).estado, 'executada', 'o que o app já fez continua registrado');
  assert.deepEqual([linha('atividades', fica.visita.id).status, linha('conversas', fica.conversa.id).arquivada_em ?? null, linha('acoes_agente', fica.decisao.id).estado, linha('acoes_agente', doOutro.id).estado], ['pendente', null, 'escalada', 'a_planejar']);
  // O registro da remoção, com o motivo e o que ela fechou.
  const registro = banco.linhas('linha_do_tempo').filter((l) => l.tipo === 'contato.removido');
  assert.equal(registro.length, 1);
  assert.deepEqual([registro[0].contato_id, registro[0].autor_id], [sai.id, 1]);
  assert.match(registro[0].resumo, /Cliente removido/);
  assert.deepEqual(registro[0].dados, { atividades_canceladas: [sai.visita.id], conversas_arquivadas: [sai.conversa.id], acoes_encerradas: [sai.decisao.id, naFila.id] });
});

test('a remoção do cliente é uma transação só: uma falha no meio não deixa nada pela metade', async () => {
  const banco = new BancoFalso(UNICOS);
  const c = await cliente(banco, 100, 'Sai');
  const revogados: number[] = [];
  await banco.dados(100).criar('acessos_cliente', { contato_id: c.id, ingresso_id: 7 });
  const original = banco.dados.bind(banco);
  // A última escrita (o próprio contato) falha.
  banco.dados = ((conta: number | null, global?: boolean) => {
    const d = original(conta, global);
    const transaction = d.transaction;
    d.transaction = (fn: any) => transaction((trx: any) => fn({ ...trx, remover: async (t: string, ...r: unknown[]) => { if (t === 'contatos') throw new Error('banco fora'); return trx.remover(t, ...r); } }));
    const remover = d.remover;
    d.remover = async (t: string, ...r: any[]) => { if (t === 'contatos') throw new Error('banco fora'); return (remover as any)(t, ...r); };
    return d;
  }) as typeof banco.dados;
  await em(banco, A, async (chamar) => {
    assert.equal((await chamar('PATCH', `/contatos/${c.id}/remover`)).status, 500);
  }, { revogarIngressoWh: async (o: { ingresso_id: number }) => void revogados.push(o.ingresso_id) });
  assert.equal(banco.linhas('atividades')[0].status, 'pendente');
  assert.equal(banco.linhas('conversas')[0].arquivada_em ?? null, null);
  assert.equal(banco.linhas('acoes_agente')[0].estado, 'escalada');
  assert.equal(banco.linhas('acessos_cliente')[0].revogado_em ?? null, null);
  assert.equal(banco.linhas('linha_do_tempo').length, 0);
  assert.equal(banco.linhas('contatos')[0].removido_em ?? null, null);
  assert.deepEqual(revogados, [], 'o link só é revogado depois de a remoção valer');
});

test('cliente com negociação em andamento não sai (409 NEGOCIACAO_ABERTA); encerrada, sai', async () => {
  const banco = new BancoFalso(UNICOS);
  const { contato, negociacao } = await emNegociacao(banco, 100);
  await em(banco, A, async (chamar) => {
    const r = await chamar('PATCH', `/contatos/${contato.id}/remover`);
    assert.deepEqual([r.status, r.corpo.codigo, r.corpo.detalhes], [409, 'NEGOCIACAO_ABERTA', [String(negociacao.id)]]);
    assert.equal(banco.linhas('contatos')[0].removido_em ?? null, null);
    assert.equal((await chamar('PATCH', `/negociacoes/${negociacao.id}`, { estado: 'perdida', motivo_perda: 'desistiu' })).status, 200);
    assert.equal((await chamar('PATCH', `/contatos/${contato.id}/remover`)).status, 200);
  });
});

// ---------- O que já ficou órfão ----------

test('dado antigo (cliente já removido, filhos vivos) também some das quatro leituras, sem escrever nada', async () => {
  for (const ator of [A, DUAS]) {
    const banco = new BancoFalso(UNICOS);
    const sai = await cliente(banco, 100, 'Saiu antes');
    const fica = await cliente(banco, 100, 'Fica', 5);
    await cliente(banco, 200, 'Outra conta');
    orfao(banco, sai.id);
    const antes = JSON.stringify([...banco.tabelas].filter(([t]) => ['atividades', 'conversas', 'acoes_agente'].includes(t)));
    await em(banco, ator, async (chamar) => {
      const r = await leituras(chamar);
      assert.deepEqual(semContadores(r), so(fica.id));
      assert.equal(r.contadores.nao_lidas, 1);
      // A busca também não o traz de volta pela última mensagem.
      assert.deepEqual((await chamar('GET', '/conversas?q=saiu')).corpo.dados, []);
      assert.deepEqual((await chamar('GET', `/atividades?contato_id=${sai.id}`)).corpo.dados, []);
      for (const [metodo, rota, corpo] of [['GET', `/para-voce/${sai.decisao.id}`], ['POST', `/para-voce/${sai.decisao.id}/decidir`, { decisao: 'assumir' }]] as const) {
        assert.equal((await chamar(metodo, rota, corpo)).status, 404, rota);
      }
    });
    assert.equal(JSON.stringify([...banco.tabelas].filter(([t]) => ['atividades', 'conversas', 'acoes_agente'].includes(t))), antes);
  }
});

test('atividade e decisão sem cliente continuam aparecendo, com ou sem cliente removido na conta', async () => {
  const banco = new BancoFalso(UNICOS);
  const sai = await cliente(banco, 100, 'Saiu antes');
  const semCliente = await banco.dados(100).criar('atividades', { tipo: 'tarefa', titulo: 'Pagar o condomínio', contato_id: null, responsavel_id: 1, quando: hojeAoMeioDia(), status: 'pendente' });
  const solta = await acao(banco, 100, { refs: { imovel_id: 3 } });
  orfao(banco, sai.id);
  await em(banco, A, async (chamar) => {
    const lista = (await chamar('GET', '/atividades?status=pendente')).corpo;
    assert.deepEqual([lista.dados.map((a: any) => a.id), lista.total], [[semCliente.id], 1]);
    assert.deepEqual((await chamar('GET', '/inicio')).corpo.agenda_hoje.map((a: any) => a.id), [semCliente.id]);
    const pv = (await chamar('GET', '/para-voce')).corpo;
    assert.deepEqual([pv.decisoes.itens.map((i: any) => i.id), pv.decisoes.total], [[solta.id], 1]);
  });
});

test('a página cheia de órfãos não esconde quem ficou: tetos e totais valem sobre a lista filtrada', async () => {
  const banco = new BancoFalso(UNICOS);
  const sai = await cliente(banco, 100, 'Saiu antes');
  const fica = await cliente(banco, 100, 'Fica', 9000);
  const d = banco.dados(100);
  // 25 visitas do removido antes da de quem ficou (a agenda do Início lê 20) e 210 conversas mais novas (a caixa lê 200).
  for (let i = 0; i < 25; i++) await d.criar('atividades', { tipo: 'visita', titulo: `V${i}`, contato_id: sai.id, responsavel_id: 1, quando: hojeAoMeioDia().replace('15:00', '14:00'), status: 'pendente' });
  for (let i = 0; i < 210; i++) {
    const c = await d.criar('contatos', { nome: `Removido ${i}`, telefone: `+5561800${String(i).padStart(5, '0')}`, papeis: [] });
    await d.criar('conversas', { contato_id: c.id, canal: 'portal', atendido_por: 'humano', estado: 'aberta', nao_lidas: 1, ultima_mensagem_em: daqui(-i * 1000) });
    await acao(banco, 100, { refs: { contato_id: c.id }, urgencia: 'agora' });
    orfao(banco, Number(c.id));
  }
  orfao(banco, sai.id);
  await em(banco, A, async (chamar) => {
    assert.deepEqual(semContadores(await leituras(chamar)), so(fica.id));
    const r = (await chamar('GET', '/conversas')).corpo;
    assert.deepEqual([r.limite_atingido, r.contadores.nao_lidas], [false, 1]);
    const a = (await chamar('GET', '/atividades?status=pendente')).corpo;
    assert.deepEqual([a.total, a.paginas, a.por_pagina], [1, 1, 500]);
  });
});

test('os removidos são lidos uma vez por leitura, não uma por item', async () => {
  const contar = async (quantos: number) => {
    const banco = new BancoFalso(UNICOS);
    for (let i = 0; i < quantos; i++) orfao(banco, (await cliente(banco, 100, `Saiu ${i}`)).id);
    await cliente(banco, 100, 'Fica');
    const original = banco.dados.bind(banco);
    let lidas = 0;
    banco.dados = ((conta: number | null, global?: boolean) => {
      const d = original(conta, global);
      for (const verbo of ['listar', 'varrerTudo', 'buscar', 'existe']) { const f = d[verbo]; d[verbo] = (...a: unknown[]) => (lidas++, f(...a)); }
      return d;
    }) as typeof banco.dados;
    const r: number[] = [];
    await em(banco, A, async (chamar) => {
      for (const rota of ['/inicio', '/atividades', '/conversas', '/para-voce']) { lidas = 0; await chamar('GET', rota); r.push(lidas); }
    });
    return r;
  };
  assert.deepEqual(await contar(12), await contar(1));
});

test('proposta e passagem de cliente removido não ficam no Início nem na contagem', async () => {
  const banco = new BancoFalso(UNICOS);
  const oferta = await emNegociacao(banco, 100, { estado: 'ativa' });
  await banco.dados(100).criar('propostas', { negociacao_id: oferta.negociacao.id, direcao: 'comprador', estado: 'registrada', valor_c: 80_000_000, rodada: 1 });
  const passagem = await emNegociacao(banco, 100, { estado: 'aguardando_corretor' });
  await em(banco, A, async (chamar) => {
    const antes = (await chamar('GET', '/inicio')).corpo;
    assert.deepEqual([antes.fila.some((i: any) => i.tipo === 'proposta_recebida'), antes.passagens.length], [true, 1]);
    orfao(banco, Number(oferta.contato.id));
    orfao(banco, Number(passagem.contato.id));
    const depois = (await chamar('GET', '/inicio')).corpo;
    assert.deepEqual([depois.fila, depois.passagens], [[], []]);
  });
});

test('o Desfazer do cadastro continua no "fizeram hoje" depois de tirar o cliente', async () => {
  const banco = new BancoFalso(UNICOS);
  const d = banco.dados(100);
  const contato = await d.criar('contatos', { nome: 'Helena', telefone: '+5561999990714', papeis: ['comprador'] });
  const marca = { id: contato.id, atualizado_em: new Date(contato.atualizado_em).toISOString() };
  const a = await acao(banco, 100, { tipo_acao: 'cadastrar', estado: 'executada', refs: { contato_id: contato.id }, feito_em: new Date().toISOString(), efeito: { contato: marca } });
  await em(banco, A, async (chamar) => {
    assert.equal((await chamar('POST', `/para-voce/${a.id}/desfazer`)).status, 200);
    const pv = (await chamar('GET', '/para-voce')).corpo;
    assert.deepEqual([pv.fizeram_hoje.map((f: any) => [f.id, f.estado]), pv.fizeram_hoje_total], [[[a.id, 'desfeita']], 1]);
    assert.equal((await chamar('GET', '/inicio')).corpo.agentes_fizeram_hoje, 1);
  });
});

test('GET /para-voce: `resolvidas_hoje` conta além das 100 da lista, sem as desfeitas e sem as de cliente removido (#505)', async () => {
  const banco = new BancoFalso(UNICOS);
  const saiu = await banco.dados(100).criar('contatos', { nome: 'Saiu', telefone: '+5561999990715', papeis: ['comprador'] });
  const feita = (estado: string, x: Record<string, unknown> = {}) => acao(banco, 100, { tipo_acao: 'registrar', estado, feito_em: new Date().toISOString(), prazo_ate: null, ...x });
  for (let i = 0; i < 6; i++) await feita('desfeita');
  for (let i = 0; i < 120; i++) await feita('executada');
  await feita('executada', { refs: { contato_id: saiu.id } });
  await feita('desfeita', { refs: { contato_id: saiu.id } });
  orfao(banco, Number(saiu.id));
  await em(banco, A, async (chamar) => {
    const { corpo } = await chamar('GET', '/para-voce');
    assert.deepEqual([corpo.fizeram_hoje.length, corpo.fizeram_hoje_total, corpo.resolvidas_hoje], [100, 126, 120]);
  });
  await em(banco, B, async (chamar) => assert.equal((await chamar('GET', '/para-voce')).corpo.resolvidas_hoje, 0, 'outra conta não conta nada daqui'));
});

// ---------- Imóvel e negociação ----------

async function emNegociacao(banco: BancoFalso, conta: number, x: Record<string, unknown> = {}) {
  const d = banco.dados(conta);
  const n = banco.linhas('negociacoes').length + 1;
  const contato = await d.criar('contatos', { nome: `Ana ${conta}-${n}`, telefone: `+5561977${conta}${String(n).padStart(3, '0')}`, papeis: ['comprador'] });
  const negocio = await d.criar('negocios', { contato_id: contato.id, titulo: 'Compra', pipeline: 'compra', etapa_id: 1, responsavel_id: 1, ganho_em: daqui(0) });
  const imovel = await d.criar('imoveis', { codigo: `IM-000${n}`, titulo: 'Casa do Lago', preco_c: 95_000_000, situacao: 'ativo', publicado_pagina: true });
  const negociacao = await d.criar('negociacoes', { codigo: `NG-000${n}`, negocio_id: negocio.id, imovel_id: imovel.id, contato_id: contato.id, estado: 'ativa', conduzida_por: 'corretor', rodadas: 0, ...x });
  return { contato, negocio, imovel, negociacao };
}

test('imóvel com negociação em andamento não sai (409 com o código dela); encerrada, sai', async () => {
  const banco = new BancoFalso(UNICOS);
  const { imovel, negociacao } = await emNegociacao(banco, 100);
  await em(banco, A, async (chamar) => {
    for (const estado of ['ativa', 'aguardando_cliente', 'aguardando_corretor', 'aguardando_proprietario']) {
      banco.linhas('negociacoes')[0].estado = estado;
      const r = await chamar('PATCH', `/imoveis/${imovel.id}/remover`);
      assert.deepEqual([r.status, r.corpo.codigo, r.corpo.detalhes], [409, 'NEGOCIACAO_ABERTA', [String(negociacao.id)]], estado);
      assert.match(r.corpo.mensagem, /NG-0001.*antes de remover o imóvel/);
    }
    const im = banco.linhas('imoveis')[0];
    assert.deepEqual([im.removido_em ?? null, im.publicado_pagina], [null, true], 'recusado, nada mudou');
    assert.equal((await chamar('PATCH', `/negociacoes/${negociacao.id}`, { estado: 'perdida', motivo_perda: 'desistiu' })).status, 200);
    assert.equal((await chamar('PATCH', `/imoveis/${imovel.id}/remover`)).status, 200);
    assert.deepEqual([!!im.removido_em, im.publicado_pagina], [true, false]);
  });
});

/** Remover o imóvel e abrir a negociação ao mesmo tempo: a segunda espera a trava do imóvel. */
async function corrida(primeira: 'remover' | 'abrir') {
  const banco = new BancoFalso(UNICOS);
  const d = banco.dados(100);
  const contato = await d.criar('contatos', { nome: 'Ana', telefone: '+5561977770001', papeis: ['comprador'] });
  const negocio = await d.criar('negocios', { contato_id: contato.id, titulo: 'Compra', pipeline: 'compra', etapa_id: 1, responsavel_id: 1 });
  const imovel = await d.criar('imoveis', { codigo: 'IM-0001', titulo: 'Casa', preco_c: 95_000_000 });
  const trava = `imoveis:${imovel.id}`;
  let esperou = false;
  let r: { remover: any; abrir: any } = null!;
  await em(banco, A, async (chamar) => {
    let abrirPortao!: () => void;
    const portao = new Promise<void>((ok) => (abrirPortao = ok));
    let segundaTerminou = false;
    banco.pausaNaTransacao = async (tabela) => {
      if (tabela !== 'imoveis:travada') return;
      banco.pausaNaTransacao = null;
      abrirPortao();
      while (!segundaTerminou && banco.esperando(trava) === 0) await new Promise((ok) => setTimeout(ok, 1));
      esperou = banco.esperando(trava) > 0;
    };
    const remover = () => chamar('PATCH', `/imoveis/${imovel.id}/remover`);
    const abrir = () => chamar('POST', '/negociacoes', { negocio_id: negocio.id, imovel_id: imovel.id, conduzida_por: 'corretor' });
    const [a, b] = await Promise.all([
      (primeira === 'remover' ? remover() : abrir()).finally(() => ((banco.pausaNaTransacao = null), abrirPortao())),
      portao.then(primeira === 'remover' ? abrir : remover).finally(() => (segundaTerminou = true)),
    ]);
    r = primeira === 'remover' ? { remover: a, abrir: b } : { remover: b, abrir: a };
  });
  assert.ok(esperou, 'a segunda esperou a trava do imóvel');
  const orfas = banco.linhas('negociacoes').filter((n) => banco.linhas('imoveis').find((i) => i.id === n.imovel_id)!.removido_em);
  assert.equal(orfas.length, 0, 'nunca uma negociação viva de um imóvel removido');
  return r;
}

test('corrida: o imóvel sai primeiro; abrir a negociação espera e responde 404', async () => {
  const r = await corrida('remover');
  assert.deepEqual([r.remover.status, r.abrir.status, r.abrir.corpo.codigo], [200, 404, 'NAO_ENCONTRADO']);
});

test('corrida: a negociação abre primeiro; remover o imóvel espera e responde 409', async () => {
  const r = await corrida('abrir');
  assert.deepEqual([r.abrir.status, r.remover.status, r.remover.corpo.codigo], [201, 409, 'NEGOCIACAO_ABERTA']);
});

test('negociação que já ficou órfã do imóvel: a lista e a página dizem, oferta nova é 409 e encerrar funciona', async () => {
  const banco = new BancoFalso(UNICOS);
  const { imovel, negociacao } = await emNegociacao(banco, 100);
  const viva = await emNegociacao(banco, 100);
  banco.linhas('imoveis').find((i) => i.id === imovel.id)!.removido_em = daqui(-86400e3);
  await em(banco, A, async (chamar) => {
    const lista = (await chamar('GET', '/negociacoes')).corpo.dados;
    const marca = (id: unknown) => { const n = lista.find((x: any) => x.id === id); return [n.imovel_removido, n.imovel_titulo]; };
    assert.deepEqual([marca(negociacao.id), marca(viva.negociacao.id)], [[true, null], [false, 'Casa do Lago']]);
    assert.equal((await chamar('GET', `/negociacoes/${negociacao.id}`)).corpo.imovel_removido, true);
    const nova = (nid: unknown) => chamar('POST', `/negociacoes/${nid}/propostas`, { direcao: 'comprador', valor_c: 80_000_000 });
    const recusada = await nova(negociacao.id);
    assert.deepEqual([recusada.status, recusada.corpo.codigo], [409, 'IMOVEL_REMOVIDO']);
    assert.equal(banco.linhas('propostas').length, 0);
    assert.equal((await nova(viva.negociacao.id)).status, 201);
    assert.equal((await chamar('PATCH', `/negociacoes/${negociacao.id}`, { estado: 'perdida', motivo_perda: 'desistiu' })).status, 200);
  });
});

test('a decisão do proprietário na negociação órfã: a contraproposta é 409, não erro; recusar funciona', async () => {
  const banco = new BancoFalso(UNICOS);
  const { imovel, negociacao } = await emNegociacao(banco, 100, { estado: 'aguardando_proprietario' });
  const p = await banco.dados(100).criar('propostas', { negociacao_id: negociacao.id, direcao: 'comprador', estado: 'aceita', valor_c: 80_000_000, rodada: 1 });
  banco.linhas('imoveis').find((i) => i.id === imovel.id)!.removido_em = daqui(-86400e3);
  await em(banco, A, async (chamar) => {
    const r = await chamar('PATCH', `/propostas/${p.id}`, { decisao: 'contraproposta', valor_c: 90_000_000 });
    assert.deepEqual([r.status, r.corpo.codigo], [409, 'IMOVEL_REMOVIDO']);
    assert.equal(banco.linhas('propostas')[0].estado, 'aceita', 'recusada, a transação não deixa meia decisão');
    assert.equal((await chamar('PATCH', `/propostas/${p.id}`, { decisao: 'recusa' })).status, 200);
  });
});

// ---------- Contas ----------

test('isolamento: a remoção de A não toca o que é de B, e B não remove nem lê o que é de A', async () => {
  const banco = new BancoFalso(UNICOS);
  const a = await cliente(banco, 100, 'De A');
  const b = await cliente(banco, 200, 'De B');
  const negA = await emNegociacao(banco, 100);
  const doB = () => JSON.stringify([...banco.tabelas].map(([t, ls]) => [t, ls.filter((l) => l.conta_id === 200)]).filter(([, ls]) => ls.length));
  const antes = doB();
  await em(banco, B, async (chamar) => {
    const r = await chamar('PATCH', `/contatos/${a.id}/remover`);
    assert.deepEqual([r.status, r.corpo.codigo], [404, 'NAO_ENCONTRADO']);
    const im = await chamar('PATCH', `/imoveis/${negA.imovel.id}/remover`);
    assert.deepEqual([im.status, im.corpo.codigo, im.corpo.detalhes], [404, 'NAO_ENCONTRADO', undefined]);
  });
  await em(banco, DUAS, async (chamar) => {
    assert.equal((await chamar('PATCH', `/contatos/${b.id}/remover`)).status, 404, 'a conta ativa é a 100');
    assert.equal((await chamar('PATCH', `/contatos/${a.id}/remover`)).status, 200);
  });
  assert.equal(doB(), antes);
  await em(banco, B, async (chamar) => assert.deepEqual(semContadores(await leituras(chamar)), so(b.id)));
});

// ---------- As três portas do Negociador na negociação órfã do imóvel ----------

const VALOR = 147_000_000;
/** Negociação da IA com mandato "faz sozinho" autorizado, a oferta do comprador e a delegação ao Negociador conectado (ativo ou não). */
async function comNegociador(conectado: boolean) {
  const banco = new BancoFalso(UNICOS);
  const d = banco.dados(100);
  const n = await emNegociacao(banco, 100, { conduzida_por: 'ia', rodadas: 1 });
  const nid = Number(n.negociacao.id);
  const mandato = await d.criar('mandatos_negociacao', {
    negociacao_id: nid, preco_pedido_c: 150_000_000, alvo_c: 141_357_913, recuo_c: 132_468_024, batna_vendedor: 'Esperar', concessoes: [], passo_max_pct: 0.3, rodadas_max: 5,
    validade: '2099-12-31', autonomia: 'faz_sozinho', autorizacao_proprietario: { por: 'corretor', em: '2026-12-01' }, versao: 1,
  });
  await d.atualizar('negociacoes', nid, { mandato_id: mandato.id });
  await d.criar('propostas', { negociacao_id: nid, rodada: 1, direcao: 'comprador', autor_tipo: 'cliente', valor_c: 135_000_000, canal: 'portal', estado: 'registrada', criado_em: daqui(-60e3) });
  await d.criar('agentes_conta', {
    modelo: 'negociador', ligado: true, versao: 1, permissoes: { enviar_contraproposta: 'faz_sozinho', negociar: { delegado: true, por_id: 1, em: daqui(0) } },
    ...(conectado ? { ultimo_sinal_em: daqui(0) } : {}),
  });
  const tirarImovel = () => void (banco.linhas('imoveis').find((i) => i.id === n.imovel.id)!.removido_em = daqui(-1000));
  const enviadas = () => banco.linhas('propostas').filter((p) => p.direcao === 'vendedor').length;
  return { banco, d, nid, contato: Number(n.contato.id), tirarImovel, enviadas };
}
const CONTRAPROPOSTA = { movimento: 'contraproposta', contraproposta: { valor_c: VALOR, validade_horas: 48 }, mensagem: 'Consigo chegar nesse valor.', passar_ao_corretor: false };

test('Negociador do app na negociação órfã: pedir a sugestão é 409 IMOVEL_REMOVIDO, sem gastar IA', async () => {
  const { banco, nid, tirarImovel } = await comNegociador(false);
  let consultas = 0;
  const ia = { estadoSlot: async (slot: string) => ({ efetivo: { slot } }), consultar: async () => (consultas++, { dados: CONTRAPROPOSTA, modelo: 'teste' }) };
  await em(banco, { ...A, extras: { ia } }, async (chamar) => {
    const pedir = () => chamar('POST', `/negociacoes/${nid}/sugestao`, { mensagem_cliente: 'Consegue melhorar o valor?', canal: 'wa_me' });
    const viva = await pedir();
    assert.deepEqual([viva.status, consultas], [200, 1], JSON.stringify(viva.corpo));
    tirarImovel();
    const execucoes = banco.linhas('negociador_execucoes').length;
    const r = await pedir();
    assert.deepEqual([r.status, r.corpo.codigo, consultas, banco.linhas('negociador_execucoes').length], [409, 'IMOVEL_REMOVIDO', 1, execucoes]);
  });
});

test('Negociador do app na negociação órfã: aprovar a sugestão pendente é 409 IMOVEL_REMOVIDO e nada sai', async () => {
  for (const removido of [true, false]) {
    const { banco, d, nid, tirarImovel, enviadas } = await comNegociador(false);
    const ex = await d.criar('negociador_execucoes', { negociacao_id: nid, saida: CONTRAPROPOSTA, entrada: { canal: 'portal' }, decisao: 'pendente' });
    if (removido) tirarImovel();
    await em(banco, A, async (chamar) => {
      const r = await chamar('POST', `/negociacoes/${nid}/decisao`, { acao: 'aprovar', execucao_id: ex.id, canal: 'portal' });
      assert.deepEqual([r.status, r.corpo.codigo, enviadas()], removido ? [409, 'IMOVEL_REMOVIDO', 0] : [200, undefined, 1], JSON.stringify(r.corpo));
      assert.equal(banco.linhas('negociador_execucoes')[0].decisao, removido ? 'pendente' : 'aprovada');
    });
  }
});

test('Negociador conectado na negociação órfã: nada é enviado e o item volta para o corretor com o motivo', async () => {
  for (const removido of [true, false]) {
    const { banco, d, nid, contato, tirarImovel, enviadas } = await comNegociador(true);
    const conversa = await d.criar('conversas', { contato_id: contato, canal: 'portal', atendido_por: 'humano', estado: 'aberta', nao_lidas: 0 });
    const mensagem = await d.criar('mensagens', { conversa_id: conversa.id, contato_id: contato, direcao: 'entrada', autor_tipo: 'contato', canal: 'portal', tipo: 'texto', conteudo: 'Faz por menos?', em: daqui(0) });
    const item = await acao(banco, 100, {
      refs: { contato_id: contato, negociacao_id: nid }, remetente: { papel: 'cliente', contato_id: contato }, entrada_ref: { tabela: 'mensagens', id: mensagem.id }, recebido_em: daqui(0),
      tipo_acao: 'negociar', intencao: 'falar_preco', estado: 'a_planejar', destino: 'negociador', certeza: 'alta', sensibilidade: ['preco'],
    });
    if (removido) tirarImovel();
    await em(banco, { usuario: 53, conta: 100, papeis: ['negociador_ia'] }, async (chamar) => {
      const r = await chamar('POST', `/agentes/negociacoes/${nid}/movimento`, { envelope_id: item.id, ...CONTRAPROPOSTA });
      assert.deepEqual([r.status, r.corpo.estado, r.corpo.enviado, enviadas()], removido ? [200, 'escalada', false, 0] : [200, 'executada', true, 1], JSON.stringify(r.corpo));
      if (removido) assert.match(r.corpo.motivo, /imóvel desta negociação foi removido/);
    });
    if (removido) await em(banco, A, async (chamar) => {
      const cartao = (await chamar('GET', '/para-voce')).corpo.decisoes.itens.find((i: any) => i.id === item.id);
      assert.match(cartao.por_que_parou, /imóvel desta negociação foi removido/);
    });
  }
});

// ---------- Travas da remoção e leituras só para contar ----------

/** Embrulha o banco: `fn` troca os verbos do helper; dentro de `transaction`, os da transação. */
function embrulhar(banco: BancoFalso, fn: (d: any) => Record<string, unknown>) {
  const original = banco.dados.bind(banco);
  banco.dados = ((conta: number | null, global?: boolean) => {
    const d = original(conta, global);
    return { ...d, ...fn(d), transaction: (f: any) => d.transaction((trx: any) => f({ ...trx, ...fn(trx) })) };
  }) as typeof banco.dados;
}

test('a remoção trava as ações do cliente, em ordem, e só depois o cliente; sem ação, só o cliente', async () => {
  const banco = new BancoFalso(UNICOS);
  const sai = await cliente(banco, 100, 'Sai');
  await cliente(banco, 100, 'Fica');
  const outra = await acao(banco, 100, { refs: {}, remetente: { contato_id: sai.id }, estado: 'a_planejar' });
  const semAcao = await banco.dados(100).criar('contatos', { nome: 'Sem ação', telefone: '+5561900000001', papeis: [] });
  const travas: string[] = [];
  embrulhar(banco, (d) => ({ buscar: (t: string, id: number, o?: { travar?: boolean }) => (o?.travar && travas.push(`${t}:${id}`), d.buscar(t, id, o)) }));
  await em(banco, A, async (chamar) => {
    assert.equal((await chamar('PATCH', `/contatos/${sai.id}/remover`)).status, 200);
    assert.deepEqual(travas.splice(0), [`acoes_agente:${sai.decisao.id}`, `acoes_agente:${outra.id}`, `contatos:${sai.id}`]);
    assert.equal((await chamar('PATCH', `/contatos/${semAcao.id}/remover`)).status, 200);
    assert.deepEqual(travas, [`contatos:${semAcao.id}`]);
  });
});

test('corrida: Enviar de Para você chega primeiro; a remoção espera a ação, sem impasse, e fecha o resto', async () => {
  const banco = new BancoFalso(UNICOS);
  const c = await cliente(banco, 100, 'Ana');
  Object.assign(banco.linhas('acoes_agente').find((a) => a.id === c.decisao.id)!, { sugestao: { texto: 'Posso te ligar hoje?' } });
  // O banco falso só trava no `buscar(…, { travar })`. Aqui, como no PostgreSQL, o UPDATE da ação trava a linha dela e
  // a mensagem espera o cliente dela (a chave estrangeira); esperar demais é o impasse, que aborta quem esperou.
  const esperar = (p: Promise<unknown>) => {
    let t: NodeJS.Timeout;
    return Promise.race([p, new Promise((_, nao) => (t = setTimeout(() => nao(new Error('impasse')), 1000)))]).finally(() => clearTimeout(t));
  };
  const original = banco.dados.bind(banco);
  banco.dados = ((conta: number | null, global?: boolean) => {
    const d = original(conta, global);
    return { ...d, transaction: (f: any) => d.transaction((trx: any) => f({
      ...trx,
      atualizarSe: async (t: string, id: number, ...r: unknown[]) => (t === 'acoes_agente' && (await trx.buscar(t, id, { travar: true })), trx.atualizarSe(t, id, ...r)),
      criar: async (t: string, l: any) => (t === 'mensagens' && (await esperar(trx.buscar('contatos', l.contato_id, { travar: true }))), trx.criar(t, l)),
    })) };
  }) as typeof banco.dados;
  let esperou = false;
  await em(banco, A, async (chamar) => {
    let abrirPortao!: () => void;
    const portao = new Promise<void>((ok) => (abrirPortao = ok));
    // Enviar já travou a ação e ainda não gravou a mensagem: a remoção entra aqui.
    banco.pausaNaTransacao = async (tabela) => {
      if (tabela !== 'acoes_agente:travada') return;
      banco.pausaNaTransacao = null;
      abrirPortao();
      for (let i = 0; i < 500 && !esperou; i++) {
        await new Promise((ok) => setTimeout(ok, 1));
        esperou = banco.esperando(`acoes_agente:${c.decisao.id}`) > 0;
      }
    };
    const [enviar, remover] = await Promise.all([
      chamar('POST', `/para-voce/${c.decisao.id}/decidir`, { decisao: 'enviar' }).finally(() => abrirPortao()),
      portao.then(() => chamar('PATCH', `/contatos/${c.id}/remover`)),
    ]);
    assert.deepEqual([enviar.status, remover.status], [200, 200], JSON.stringify([enviar.corpo, remover.corpo]));
  });
  assert.ok(esperou, 'a remoção esperou a ação');
  assert.equal(banco.linhas('acoes_agente').find((a) => a.id === c.decisao.id)!.estado, 'executada', 'o que foi enviado fica como enviado');
  assert.equal(banco.linhas('mensagens').length, 1);
  assert.ok(banco.linhas('contatos')[0].removido_em);
  assert.ok(banco.linhas('conversas').every((x) => x.arquivada_em));
});

test('quem só conta não carrega as linhas dos removidos, e Para você conta as decisões deles uma vez', async () => {
  const banco = new BancoFalso(UNICOS);
  const sai = await cliente(banco, 100, 'Saiu antes');
  const d = banco.dados(100);
  for (let i = 0; i < 300; i++) await d.criar('atividades', { tipo: 'ligacao', titulo: `L${i}`, contato_id: sai.id, responsavel_id: 1, quando: daqui(-90 * 86400e3), status: 'feita' });
  for (let i = 0; i < 30; i++) await d.criar('negociacoes', { codigo: `NG-9${i}`, negocio_id: 9000 + i, imovel_id: 9000 + i, contato_id: sai.id, estado: 'aguardando_corretor', conduzida_por: 'corretor', rodadas: 0 });
  orfao(banco, sai.id);
  const lidas: { verbo: string; tabela: string; filtros: any; linhas: any[] }[] = [];
  embrulhar(banco, (h) => ({
    listar: async (tabela: string, o: any) => { const r = await h.listar(tabela, o); lidas.push({ verbo: 'listar', tabela, filtros: o?.filtros ?? {}, linhas: r.dados }); return r; },
    varrerTudo: async (tabela: string, o: any) => { const r = await h.varrerTudo(tabela, o); lidas.push({ verbo: 'varrerTudo', tabela, filtros: o?.filtros ?? {}, linhas: r }); return r; },
  }));
  await em(banco, A, async (chamar) => {
    assert.equal((await chamar('GET', '/inicio')).corpo.tem_atividade, false);
    const feitas = Math.max(...lidas.filter((l) => l.tabela === 'atividades').map((l) => l.linhas.filter((a) => a.status === 'feita').length));
    assert.ok(feitas <= 1, `uma leitura do Início trouxe ${feitas} atividades antigas`);
    lidas.length = 0;
    assert.equal((await chamar('GET', '/agentes')).corpo.precisa_de_voce, 0);
    const passagens = lidas.filter((l) => l.tabela === 'negociacoes' && l.filtros.estado === 'aguardando_corretor');
    assert.ok(passagens.length && passagens.every((l) => l.linhas.length <= 1));
    lidas.length = 0;
    assert.equal((await chamar('GET', '/para-voce')).corpo.decisoes.total, 0);
    assert.equal(lidas.filter((l) => l.verbo === 'varrerTudo' && l.tabela === 'acoes_agente' && l.filtros.estado === 'escalada,proposta').length, 1);
  });
});
