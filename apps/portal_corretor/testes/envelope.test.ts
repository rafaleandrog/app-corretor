import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rotas, rotinas, reagir } from '../backend/rotas';
import {
  classificarPorRegra,
  estadoInicial,
  janelaDesfazer,
  ordenarDecisoes,
  SENSIBILIDADES_QUE_PARAM,
  temChaveSigilosa,
  TIPOS_ACAO,
  trilha,
  validarClassificacao,
  VERBOS_COM_O_CLIENTE,
} from '../comum/envelope';
import { gravarEnvelope } from '../backend/envelope';
import { BancoFalso, comServidor, type Ator, type Unico } from './apoio';

// B8 (#368): o envelope de cada entrada, "Para você", "fizeram hoje" e o Desfazer. Sem agente: quem
// classifica é a regra por código e quem age é o app.

const UNICOS: Record<string, Unico[]> = {
  contatos: ['telefone'],
  etapas_funil: ['pipeline+nome'],
  origens: ['canal+campanha'],
  regras_automacao: ['chave'],
  configuracoes_conta: ['chave'],
  atividades: [{ colunas: ['regra_chave', 'regra_alvo'], onde: [] }],
  acoes_agente: ['chave_idempotencia'],
};
const A: Ator = { usuario: 1, conta: 100, papeis: ['corretor'] };
const B: Ator = { usuario: 2, conta: 200, papeis: ['corretor'] };
const NEGOCIADOR: Ator = { usuario: 3, conta: 100, papeis: ['negociador'] };
const DIA = 86400e3;

function barramento() {
  const emitidos: { tipo: string; payload: any; conta?: number }[] = [];
  return { emitidos, publicar: async (tipo: string, payload: any, o?: { conta_id?: number }) => (emitidos.push({ tipo, payload, conta: o?.conta_id }), { ok: true }) };
}
const notificacoes = { notificar: async () => ({ ok: true }) };

function cenario() {
  const banco = new BancoFalso(UNICOS);
  banco.linhas('perfis_corretor').push({ id: 9001, conta_id: 100, usuario_id: 1, ativo: true } as any);
  banco.linhas('perfis_corretor').push({ id: 9002, conta_id: 200, usuario_id: 2, ativo: true } as any);
  const bus = barramento();
  const ctx = { ...banco.ctxSistema([{ id: 100, nome: 'A' }, { id: 200, nome: 'B' }]), eventos: bus, notificacoes };
  return { banco, bus, ctx };
}
const acoes = (banco: BancoFalso, conta = 100) => banco.linhas('acoes_agente').filter((a) => a.conta_id === conta);
const lead = (id: number, nome: string, telefone: string, mensagem = 'Quero saber se aceita financiamento') => ({
  id, conta_id: 100, payload: { nome, telefone, email: null, mensagem, imovel_codigo: null, origem: 'pagina', responsavel_id: 1 },
});

// ---------- Puro ----------

test('regra por código: lead, reação, portal e rotinas dão o verbo da § 9.6', () => {
  assert.equal(classificarPorRegra({ evento: 'lead_recebido', contato_novo: true, tarefa: true }).tipo_acao, 'cadastrar');
  assert.equal(classificarPorRegra({ evento: 'lead_recebido', contato_novo: false, tarefa: true }).tipo_acao, 'lembrar');
  const visita = classificarPorRegra({ evento: 'reacao_recebida', reacao: 'quero_visitar' });
  assert.deepEqual([visita.tipo_acao, visita.sugerida], ['agendar', true]);
  const preco = classificarPorRegra({ evento: 'acao_cliente_recebida', tipo: 'mensagem', fala_de_preco: true, negociador_ligado: true });
  assert.deepEqual([preco.tipo_acao, preco.destino, preco.sensibilidade], ['negociar', 'negociador', ['preco']]);
  assert.equal(classificarPorRegra({ evento: 'acao_cliente_recebida', tipo: 'mensagem', fala_de_preco: false }).tipo_acao, 'responder');
  for (const e of [{ evento: 'rotina', regra: 'sem_resposta' }, { evento: 'lembrete_visita' }, { evento: 'negocio_ganho' }] as const) {
    assert.equal(classificarPorRegra(e).tipo_acao, 'lembrar');
  }
  // A regra não declara certeza (§ 5.3) e o resumo nunca leva o texto da entrada.
  assert.equal(classificarPorRegra({ evento: 'link_clicado' }).certeza, null);
});

test('§ 5.2: sensibilidade que para e verbo que fala com o cliente nunca são executados sozinhos', () => {
  for (const tipo_acao of TIPOS_ACAO) {
    for (const s of SENSIBILIDADES_QUE_PARAM) assert.notEqual(estadoInicial({ tipo_acao, sensibilidade: [s] }), 'executada', `${tipo_acao} + ${s}`);
  }
  for (const tipo_acao of VERBOS_COM_O_CLIENTE) assert.notEqual(estadoInicial({ tipo_acao, sensibilidade: [] }, true), 'executada', tipo_acao);
  assert.equal(estadoInicial({ tipo_acao: 'lembrar', sensibilidade: [] }), 'executada');
  assert.equal(estadoInicial({ tipo_acao: 'agendar', sensibilidade: [] }, true), 'proposta');
});

test('JSON Schema da classificação: aceita a resposta certa e recusa campo a mais, valor fora da lista e resumo longo', () => {
  const certa = { intencao: 'falar_preco', tipo_acao: 'negociar', urgencia: 'hoje', sensibilidade: ['preco'], destino: 'negociador', certeza: 'alta', resumo: 'Pede desconto.' };
  assert.equal(validarClassificacao(certa).ok, true);
  assert.equal(validarClassificacao({ ...certa, recuo_c: 1 }).ok, false);
  assert.equal(validarClassificacao({ ...certa, tipo_acao: 'aceitar_acordo' }).ok, false);
  assert.equal(validarClassificacao({ ...certa, sensibilidade: ['preco', 'preco'] }).ok, false);
  assert.equal(validarClassificacao({ ...certa, resumo: 'x'.repeat(281) }).ok, false);
  const { resumo: _r, ...sem } = certa;
  assert.equal(validarClassificacao(sem).ok, false);
});

test('Desfazer (F11): cadastrar 24 h, lembrar até o horário, enviar revoga o link, responder e negociar não desfazem', () => {
  const feito = '2026-12-17T13:00:00.000Z';
  const marca = { id: 1, atualizado_em: feito };
  assert.deepEqual(janelaDesfazer({ tipo_acao: 'cadastrar', estado: 'executada', feito_em: feito, efeito: { contato: marca } }, '10:00'), { tipo: 'desfazer', ate: '2026-12-18T13:00:00.000Z' });
  const longe = '2026-12-25T13:00:00.000Z';
  assert.equal(janelaDesfazer({ tipo_acao: 'lembrar', estado: 'executada', feito_em: feito, efeito: { atividade: { ...marca, quando: longe } } }, '10:00').ate, longe);
  assert.equal(janelaDesfazer({ tipo_acao: 'enviar', estado: 'executada', feito_em: feito }, '10:00').tipo, 'revogar_link');
  for (const tipo_acao of ['responder', 'negociar', 'registrar']) {
    const j = janelaDesfazer({ tipo_acao, estado: 'executada', feito_em: feito, efeito: null }, '10:00');
    assert.deepEqual([j.tipo, j.texto], [null, 'feita às 10:00'], tipo_acao);
  }
});

test('ordem e trilha de "Para você"; sigilo detecta chave do mandato', () => {
  const ord = ordenarDecisoes([
    { id: 1, urgencia: 'hoje', prazo_ate: '2026-12-17T20:00:00Z' },
    { id: 2, urgencia: 'agora', prazo_ate: '2026-12-17T21:00:00Z' },
    { id: 3, urgencia: 'hoje', prazo_ate: '2026-12-17T18:00:00Z' },
  ]);
  assert.deepEqual(ord.map((a) => a.id), [2, 3, 1]);
  const t = trilha({ canal: 'formulario', tipo_acao: 'responder', estado: 'escalada', classificado_por: { nivel: 'regra' } }, 'Fernanda');
  assert.deepEqual(t.map((p) => p.texto), ['Fernanda (formulário)', 'classificado por regra', 'você']);
  assert.equal(temChaveSigilosa({ refs: { recuo_c: 1 } }), true);
  assert.equal(temChaveSigilosa({ efeito: { alvo_c: 1 } }), true);
  assert.equal(temChaveSigilosa({ batna_vendedor: 'x' }), true);
  assert.equal(temChaveSigilosa({ contato_id: 1, negociacao_id: 2 }), false);
});

// ---------- Listeners e rotinas ----------

test('lead do formulário: um envelope com chave única; a reentrega não duplica envelope, ação nem evento; o texto não é copiado', async () => {
  const { banco, bus, ctx } = cenario();
  const ev = lead(701, 'Fernanda Alves', '+5561999990701', 'Texto-Marcado-Que-Nao-Pode-Vazar');
  await reagir.lead_recebido(ev, ctx);
  await reagir.lead_recebido(ev, ctx);
  const env = acoes(banco);
  assert.equal(env.length, 1);
  const [a] = env;
  assert.deepEqual([a.chave_idempotencia, a.tipo_acao, a.estado, a.agente, a.canal], ['lead_recebido:701', 'cadastrar', 'executada', 'app', 'formulario']);
  assert.deepEqual(a.classificado_por, { nivel: 'regra' });
  assert.equal(a.entrada_ref.tabela, 'linha_do_tempo');
  assert.ok(!JSON.stringify(a).includes('Texto-Marcado'), 'o texto da entrada não entra no envelope');
  assert.ok(!JSON.stringify(a).includes('Fernanda'), 'nem o nome');
  assert.equal(banco.linhas('contatos').length, 1, 'o que o app já fazia continua igual');
  assert.equal(banco.linhas('atividades').length, 1);
  const entradas = bus.emitidos.filter((e) => e.tipo === 'entrada_recebida');
  assert.deepEqual(entradas.map((e) => [e.payload, e.conta]), [[{ acao_id: a.id }, 100]], 'um evento, só com o id');
});

test('portal: fala de preço vira decisão em "Para você" (nunca sozinha) e nada sai ao cliente', async () => {
  const { banco, ctx } = cenario();
  await reagir.lead_recebido(lead(702, 'Paulo', '+5561999990702'), ctx);
  const contato = banco.linhas('contatos')[0];
  const msg = { contato_id: contato.id, tipo: 'mensagem', texto: 'Aceita um desconto no preço?', visita: null, tarefa: null, negociacao: null, proposta: null, valor_c: null };
  await reagir.acao_cliente_recebida({ id: 801, payload: msg, conta_id: 100 } as never, ctx);
  await reagir.acao_cliente_recebida({ id: 801, payload: msg, conta_id: 100 } as never, ctx);
  const preco = acoes(banco).filter((a) => a.tipo_acao === 'negociar');
  assert.equal(preco.length, 1);
  assert.deepEqual([preco[0].estado, preco[0].sensibilidade, preco[0].por_que_parou], ['escalada', ['preco'], 'Fala de preço: quem decide é você.']);
  assert.equal(preco[0].entrada_ref.tabela, 'mensagens');
  assert.ok(!JSON.stringify(preco[0]).includes('desconto no preço'));
  assert.equal(banco.linhas('mensagens').filter((m) => m.direcao === 'saida').length, 0, 'nada sai ao cliente');
});

test('rotina do dia rodada duas vezes não cria dois envelopes (rotina + alvo + dia); a retenção apaga o texto depois de 12 meses', async () => {
  const { banco, ctx } = cenario();
  const d = banco.dados(100);
  const etapa = await d.criar('etapas_funil', { pipeline: 'compra', nome: 'Novo', tipo: 'aberta', ordem: 1, ativa: true, probabilidade: 0.1 });
  const c = await d.criar('contatos', { nome: 'Calado', papeis: 'comprador', responsavel_id: 1, ultimo_contato_em: new Date(Date.now() - 20 * DIA).toISOString() });
  await d.criar('negocios', { contato_id: c.id, titulo: 'Compra', pipeline: 'compra', etapa_id: etapa.id, etapa_desde: new Date().toISOString(), responsavel_id: 1 });
  const velho = await d.criar('acoes_agente', {
    chave_idempotencia: 'velho', recebido_em: new Date(Date.now() - 400 * DIA).toISOString(), tipo_acao: 'lembrar', estado: 'executada', agente: 'rotina', resumo: 'texto antigo', titulo: 'antigo',
  });
  await rotinas.regras_diarias(ctx);
  await rotinas.regras_diarias(ctx);
  const daRotina = acoes(banco).filter((a) => a.chave_idempotencia.startsWith('rotina:sem_resposta:'));
  assert.equal(daRotina.length, 1);
  assert.deepEqual([daRotina[0].tipo_acao, daRotina[0].estado, daRotina[0].classificado_por.nivel], ['lembrar', 'executada', 'rotina']);
  const v = banco.linhas('acoes_agente').find((a) => a.id === velho.id)!;
  assert.deepEqual([v.resumo, v.titulo, v.tipo_acao, v.estado], [null, null, 'lembrar', 'executada'], 'apaga o texto, guarda a contagem');
  assert.ok(v.texto_apagado_em);
});

// ---------- Rotas ----------

test('GET /para-voce, /inicio, decidir e Desfazer: cadastrar desfaz só sem mexida; lembrar cancela; responder não desfaz', async () => {
  const { banco, ctx } = cenario();
  await reagir.lead_recebido(lead(711, 'Fernanda', '+5561999990711'), ctx);
  await reagir.lead_recebido(lead(712, 'Gustavo', '+5561999990712'), ctx);
  const [fer, gus] = banco.linhas('contatos');
  // Gustavo pede de novo: contato existente → `lembrar`.
  await reagir.lead_recebido(lead(713, 'Gustavo', '+5561999990712', 'Outra pergunta'), ctx);
  // Fernanda escreve pelo portal: `responder`, decisão.
  const msg = { contato_id: fer.id, tipo: 'mensagem', texto: 'Tem vaga de garagem?', visita: null, tarefa: null, negociacao: null, proposta: null, valor_c: null };
  await reagir.acao_cliente_recebida({ id: 811, payload: msg, conta_id: 100 } as never, ctx);
  const porVerbo = (v: string) => acoes(banco).filter((a) => a.tipo_acao === v);
  const [cadFer, cadGus] = porVerbo('cadastrar');
  const [lembrete] = porVerbo('lembrar');
  const [resp] = porVerbo('responder');

  await comServidor(rotas, A, banco, {}, async (chamar) => {
    const r = await chamar('GET', '/para-voce');
    assert.equal(r.status, 200);
    assert.equal(r.corpo.decisoes.total, 1);
    const [d] = r.corpo.decisoes.itens;
    assert.deepEqual([d.id, d.agente, d.titulo, d.urgencia], [resp.id, 'app', 'Responder a Fernanda', 'hoje']);
    assert.deepEqual(d.acoes, ['escrever_eu', 'ligar', 'descartar'], 'ligar só com telefone; sem sugestão, sem "ver e enviar"');
    assert.deepEqual(d.sugestao, { texto: null, valor_c: null });
    assert.deepEqual(d.trilha.map((p: any) => p.texto), ['Fernanda (portal)', 'classificado por regra', 'você']);
    assert.equal(r.corpo.fizeram_hoje_total, 3);
    const feitos = new Map(r.corpo.fizeram_hoje.map((f: any) => [f.id, f]));
    assert.equal((feitos.get(cadFer.id) as any).desfazer.tipo, 'desfazer');
    assert.equal((feitos.get(lembrete.id) as any).desfazer.tipo, 'desfazer');
    const inicio = (await chamar('GET', '/inicio')).corpo;
    assert.equal(inicio.decisoes_pendentes, 1);
    // I4: "os agentes resolveram outras N hoje" é a mesma contagem de "fizeram hoje".
    assert.equal(inicio.agentes_fizeram_hoje, 3);

    // Desfazer de quem não tem: `responder` (decisão) responde 409 com a frase.
    const semDesfazer = await chamar('POST', `/para-voce/${resp.id}/desfazer`);
    assert.equal(semDesfazer.status, 409);
    assert.ok(semDesfazer.corpo.motivo);

    // Cadastrar de Fernanda: ela já tem outro registro (a mensagem do portal) → 409, nada removido.
    const mexido = await chamar('POST', `/para-voce/${cadFer.id}/desfazer`);
    assert.equal(mexido.status, 409, JSON.stringify(mexido.corpo));
    assert.ok(!banco.linhas('contatos').find((c) => c.id === fer.id)!.removido_em);

    // Lembrar de Gustavo: cancela a tarefa do segundo pedido.
    const tarefaDoLembrete = lembrete.efeito.atividade.id;
    assert.deepEqual((await chamar('POST', `/para-voce/${lembrete.id}/desfazer`)).corpo, { id: lembrete.id, estado: 'desfeita' });
    assert.equal(banco.linhas('atividades').find((a) => a.id === tarefaDoLembrete)!.status, 'cancelada');
    assert.equal((await chamar('POST', `/para-voce/${lembrete.id}/desfazer`)).status, 409, 'uma vez só');

    // Cadastrar de Gustavo: ele já tem o segundo pedido na linha do tempo → 409.
    assert.equal((await chamar('POST', `/para-voce/${cadGus.id}/desfazer`)).status, 409);
  });

  // Um cliente novo, intocado: o Desfazer remove contato, negócio e tarefa (soft delete).
  await reagir.lead_recebido(lead(714, 'Helena', '+5561999990714'), ctx);
  const hel = banco.linhas('contatos').find((c) => c.nome === 'Helena')!;
  const cadHel = porVerbo('cadastrar').find((a) => a.refs.contato_id === hel.id)!;
  await comServidor(rotas, A, banco, {}, async (chamar) => {
    assert.deepEqual((await chamar('POST', `/para-voce/${cadHel.id}/desfazer`)).corpo, { id: cadHel.id, estado: 'desfeita' });
  });
  assert.ok(banco.linhas('contatos').find((c) => c.id === hel.id)!.removido_em);
  assert.ok(banco.linhas('negocios').filter((n) => n.contato_id === hel.id).every((n) => n.removido_em));
  assert.ok(banco.linhas('atividades').filter((a) => a.contato_id === hel.id).every((a) => a.removido_em));

  // Fora da janela (24 h): 409.
  await reagir.lead_recebido(lead(715, 'Iara', '+5561999990715'), ctx);
  const cadIara = porVerbo('cadastrar').find((a) => a.estado === 'executada' && a.chave_idempotencia === 'lead_recebido:715')!;
  cadIara.feito_em = new Date(Date.now() - 2 * DIA).toISOString();
  await comServidor(rotas, A, banco, {}, async (chamar) => {
    const r = await chamar('POST', `/para-voce/${cadIara.id}/desfazer`);
    assert.equal(r.status, 409);
    assert.match(r.corpo.motivo, /prazo/);
  });
  // Mexido depois (o corretor editou o cadastro): 409.
  await reagir.lead_recebido(lead(716, 'Joana', '+5561999990716'), ctx);
  const joana = banco.linhas('contatos').find((c) => c.nome === 'Joana')!;
  const cadJoana = porVerbo('cadastrar').find((a) => a.refs.contato_id === joana.id)!;
  await new Promise((ok) => setTimeout(ok, 5));
  await comServidor(rotas, A, banco, {}, async (chamar) => {
    assert.equal((await chamar('PATCH', `/contatos/${joana.id}`, { nome: 'Joana Lima' })).status, 200);
    assert.equal((await chamar('POST', `/para-voce/${cadJoana.id}/desfazer`)).status, 409);
  });
  assert.ok(!banco.linhas('contatos').find((c) => c.id === joana.id)!.removido_em);
  void gus;
});

test('decidir: assumir executa, descartar recusa, decidir de novo é 409, enviar sem sugestão é 409, decisão inválida é 422', async () => {
  const { banco, ctx } = cenario();
  await reagir.lead_recebido(lead(721, 'Lia', '+5561999990721'), ctx);
  const c = banco.linhas('contatos')[0];
  const msg = (texto: string) => ({ contato_id: c.id, tipo: 'mensagem', texto, visita: null, tarefa: null, negociacao: null, proposta: null, valor_c: null });
  await reagir.acao_cliente_recebida({ id: 821, payload: msg('Pergunta um'), conta_id: 100 } as never, ctx);
  await reagir.acao_cliente_recebida({ id: 822, payload: msg('Pergunta dois, outra'), conta_id: 100 } as never, ctx);
  const [d1, d2] = acoes(banco).filter((a) => a.tipo_acao === 'responder');
  await comServidor(rotas, A, banco, {}, async (chamar) => {
    assert.equal((await chamar('POST', `/para-voce/${d1.id}/decidir`, { decisao: 'aprovar' })).status, 422);
    assert.equal((await chamar('POST', `/para-voce/${d1.id}/decidir`, { decisao: 'enviar', texto: 'Oi' })).status, 409);
    assert.deepEqual((await chamar('POST', `/para-voce/${d1.id}/decidir`, { decisao: 'assumir' })).corpo, { id: d1.id, estado: 'executada' });
    assert.equal((await chamar('POST', `/para-voce/${d1.id}/decidir`, { decisao: 'descartar' })).status, 409);
    assert.deepEqual((await chamar('POST', `/para-voce/${d2.id}/decidir`, { decisao: 'descartar' })).corpo, { id: d2.id, estado: 'recusada' });
    const r = await chamar('GET', '/para-voce');
    assert.equal(r.corpo.decisoes.total, 0);
    assert.ok(!r.corpo.fizeram_hoje.some((f: any) => f.id === d1.id), 'decidido pelo corretor não entra em "fizeram hoje"');
    // O que o corretor aprovou não se desfaz por aqui.
    assert.equal((await chamar('POST', `/para-voce/${d1.id}/desfazer`)).status, 409);
    // A decisão do corretor, lida por GET /para-voce/:id: texto completo com a hora, sem Desfazer, nunca "feita às " vazio.
    for (const [d, frase] of [[d2, /^descartada às \d{1,2}[:h]\d{2}/], [d1, /^feita às \d{1,2}[:h]\d{2}/]] as const) {
      const g = await chamar('GET', `/para-voce/${d.id}`);
      assert.equal(g.status, 200);
      assert.equal(g.corpo.desfazer.tipo, null);
      assert.match(g.corpo.desfazer.texto, frase, JSON.stringify(g.corpo.desfazer));
      assert.ok(!/às\s*$/.test(g.corpo.desfazer.texto));
    }
  });
  const feita = banco.linhas('acoes_agente').find((a) => a.id === d1.id)!;
  assert.deepEqual([feita.decisao, feita.aprovado_por_id], ['assumir', 1]);
});

test('decidir enviar: decisão e mensagem juntas ou nenhuma; falha depois do insert desfaz tudo; enviar de novo é 409 sem segunda mensagem', async () => {
  const { banco } = cenario();
  banco.linhas('contatos').push({ id: 501, conta_id: 100, nome: 'Rui', telefone: '+5561999990501' } as any);
  const semear = (id: number) =>
    banco.linhas('acoes_agente').push({
      id, conta_id: 100, tipo_acao: 'responder', estado: 'proposta', agente: 'mensageiro', decidido_em: null,
      sugestao: { texto: 'Olá, Rui!' }, refs: { contato_id: 501 }, chave_idempotencia: `k${id}`,
    } as any);
  semear(901);
  semear(902);
  const acao = (id: number) => banco.linhas('acoes_agente').find((a) => a.id === id)!;
  const mensagens = () => banco.linhas('mensagens').filter((m) => m.contato_id === 501);
  await comServidor(rotas, A, banco, {}, async (chamar) => {
    // Falha depois do insert da mensagem (na leitura seguinte da transação): nada fica gravado.
    let gravada = false;
    banco.pausaNaTransacao = async () => {
      if (mensagens().length) {
        gravada = true;
        throw Object.assign(new Error('falha simulada'), { code: '40001' });
      }
    };
    const falha = await chamar('POST', '/para-voce/901/decidir', { decisao: 'enviar' });
    banco.pausaNaTransacao = null;
    assert.ok(gravada, 'a falha simulada aconteceu depois do insert da mensagem');
    assert.ok(falha.status >= 500, `status ${falha.status}`);
    assert.equal(mensagens().length, 0, 'nenhuma mensagem gravada');
    assert.equal(acao(901).estado, 'proposta');
    assert.equal(acao(901).decidido_em ?? null, null);
    // Sem a falha, enviar funciona; de novo é 409 e não cria segunda mensagem.
    assert.deepEqual((await chamar('POST', '/para-voce/901/decidir', { decisao: 'enviar' })).corpo, { id: 901, estado: 'executada' });
    assert.equal(mensagens().length, 1);
    assert.equal((await chamar('POST', '/para-voce/901/decidir', { decisao: 'enviar' })).status, 409);
    assert.equal(mensagens().length, 1, 'segundo enviar não cria outra mensagem');
    // Outra decisão com o mesmo texto, logo depois: 409 MENSAGEM_REPETIDA, sem nova mensagem, e a decisão segue esperando.
    const antes902 = { estado: acao(902).estado, decidido_em: acao(902).decidido_em ?? null };
    const repetida = await chamar('POST', '/para-voce/902/decidir', { decisao: 'enviar' });
    assert.equal(repetida.status, 409);
    assert.equal(repetida.corpo.codigo, 'MENSAGEM_REPETIDA');
    assert.equal(mensagens().length, 1, 'texto repetido não grava outra mensagem');
    assert.deepEqual({ estado: acao(902).estado, decidido_em: acao(902).decidido_em ?? null }, antes902);
    assert.equal(acao(902).estado, 'proposta');
    assert.equal(acao(902).decidido_em ?? null, null);
  });
});

test('isolamento: B não lê, não decide e não desfaz o que é de A (404); o negociador humano não lê "Para você"', async () => {
  const { banco, ctx } = cenario();
  await reagir.lead_recebido(lead(731, 'Marta', '+5561999990731'), ctx);
  const c = banco.linhas('contatos')[0];
  await reagir.acao_cliente_recebida({ id: 831, payload: { contato_id: c.id, tipo: 'mensagem', texto: 'Oi', visita: null, tarefa: null, negociacao: null, proposta: null, valor_c: null }, conta_id: 100 } as never, ctx);
  const cad = acoes(banco).find((a) => a.tipo_acao === 'cadastrar')!;
  const resp = acoes(banco).find((a) => a.tipo_acao === 'responder')!;
  const antes = JSON.stringify(banco.linhas('acoes_agente'));
  await comServidor(rotas, B, banco, {}, async (chamar) => {
    const r = await chamar('GET', '/para-voce');
    assert.deepEqual([r.corpo.decisoes.total, r.corpo.fizeram_hoje.length], [0, 0]);
    assert.equal((await chamar('POST', `/para-voce/${resp.id}/decidir`, { decisao: 'descartar' })).status, 404);
    assert.equal((await chamar('POST', `/para-voce/${cad.id}/desfazer`)).status, 404);
  });
  await comServidor(rotas, NEGOCIADOR, banco, {}, async (chamar) => {
    assert.equal((await chamar('GET', '/para-voce')).status, 403);
    assert.equal((await chamar('POST', `/para-voce/${resp.id}/decidir`, { decisao: 'descartar' })).status, 403);
  });
  assert.equal(JSON.stringify(banco.linhas('acoes_agente')), antes, 'nada mudou');
  assert.ok(!banco.linhas('contatos')[0].removido_em);
});

test('gravarEnvelope recusa refs ou efeito com chave do mandato (recuo_c, alvo_c, batna) e não grava linha', async () => {
  const { banco } = cenario();
  const d = banco.dados(100);
  const base = {
    agente: 'app' as const, canal: 'formulario' as const, nivel: 'regra' as const, titulo: 'Cadastrar',
    classificacao: classificarPorRegra({ evento: 'lead_recebido', contato_novo: true, tarefa: true }),
    remetente: { papel: 'cliente' }, evento_fonte: { tipo: 'lead_recebido', id: 1 },
  };
  const sigilosos = [
    { refs: { contato_id: 1, recuo_c: 1 } },
    { refs: { contato_id: 1, alvo_c: 2 } },
    { refs: { contato_id: 1 }, efeito: { contato: { id: 1, atualizado_em: null }, batna_vendedor: 'x' } as never },
    { refs: { contato_id: 1 }, efeito: { negocio: { id: 1, atualizado_em: null, alvo_c: 3 } } as never },
  ];
  for (const [i, extra] of sigilosos.entries()) {
    await assert.rejects(d.transaction((trx: any) => gravarEnvelope(trx, 100, { ...base, chave: `sigilo:${i}`, ...extra } as never)), /mandato/, JSON.stringify(extra));
  }
  assert.equal(banco.linhas('acoes_agente').length, 0, 'nenhuma linha gravada');
});

test('Desfazer de cadastrar trava contato, negócio e tarefa nessa ordem; negócio ou tarefa alterados depois → 409 e nada removido', async () => {
  const { banco, ctx } = cenario();
  const cadastro = async (n: number, nome: string) => {
    await reagir.lead_recebido(lead(n, nome, `+55619999907${n % 100}`), ctx);
    const c = banco.linhas('contatos').find((x) => x.nome === nome)!;
    return { c, a: acoes(banco).find((x) => x.tipo_acao === 'cadastrar' && x.refs.contato_id === c.id)! };
  };
  const nada = (cid: number) => {
    assert.ok(!banco.linhas('contatos').find((x) => x.id === cid)!.removido_em, 'contato fica');
    assert.ok(banco.linhas('negocios').filter((x) => x.contato_id === cid).every((x) => !x.removido_em), 'negócio fica');
    assert.ok(banco.linhas('atividades').filter((x) => x.contato_id === cid).every((x) => !x.removido_em), 'tarefa fica');
  };
  const depois = () => new Date(Date.now() + 60e3).toISOString();

  // (1) Ninguém mexeu: desfeita, e as travas vêm antes da conferência, contato primeiro.
  const livre = await cadastro(741, 'Livia');
  assert.ok(livre.a.efeito.negocio && livre.a.efeito.atividade, 'o cadastro criou negócio e tarefa');
  const travadas: string[] = [];
  banco.pausaNaTransacao = async (t) => void (t.endsWith(':travada') && travadas.push(t));
  await comServidor(rotas, A, banco, {}, async (chamar) => {
    assert.deepEqual((await chamar('POST', `/para-voce/${livre.a.id}/desfazer`)).corpo, { id: livre.a.id, estado: 'desfeita' });
  });
  banco.pausaNaTransacao = null;
  assert.deepEqual(travadas, ['contatos:travada', 'negocios:travada', 'atividades:travada']);

  // (1b) Contato editado: o 409 sai, mas só depois das três travas (contato, negócio, tarefa), e nada é removido.
  const editado = await cadastro(744, 'Edna');
  banco.linhas('contatos').find((x) => x.id === editado.c.id)!.atualizado_em = depois();
  const travadasNoConflito: string[] = [];
  banco.pausaNaTransacao = async (t) => void (t.endsWith(':travada') && travadasNoConflito.push(t));
  await comServidor(rotas, A, banco, {}, async (chamar) => {
    const r = await chamar('POST', `/para-voce/${editado.a.id}/desfazer`);
    assert.equal(r.status, 409, JSON.stringify(r.corpo));
    assert.match(r.corpo.motivo, /mexeu depois/);
  });
  banco.pausaNaTransacao = null;
  assert.deepEqual(travadasNoConflito, ['contatos:travada', 'negocios:travada', 'atividades:travada']);
  nada(editado.c.id);
  assert.equal(editado.a.estado, 'executada');

  // Negócio alterado depois do cadastro (o `atualizado_em` mudou): 409, nada removido.
  const neg = await cadastro(742, 'Nina');
  banco.linhas('negocios').find((x) => x.id === neg.a.efeito.negocio.id)!.atualizado_em = depois();
  // Tarefa alterada depois do cadastro: 409, nada removido.
  const tar = await cadastro(743, 'Tereza');
  banco.linhas('atividades').find((x) => x.id === tar.a.efeito.atividade.id)!.atualizado_em = depois();
  await comServidor(rotas, A, banco, {}, async (chamar) => {
    for (const { a } of [neg, tar]) {
      const r = await chamar('POST', `/para-voce/${a.id}/desfazer`);
      assert.equal(r.status, 409, JSON.stringify(r.corpo));
      assert.match(r.corpo.motivo, /mexeu depois/);
    }
  });
  nada(neg.c.id);
  nada(tar.c.id);
  assert.deepEqual([neg.a.estado, tar.a.estado], ['executada', 'executada']);
});

test('Desfazer de lembrar com a tarefa já concluída → 409 e a tarefa não muda', async () => {
  const { banco, ctx } = cenario();
  await reagir.lead_recebido(lead(751, 'Olga', '+5561999990751'), ctx);
  await reagir.lead_recebido(lead(752, 'Olga', '+5561999990751', 'De novo'), ctx);
  const lembrete = acoes(banco).find((a) => a.tipo_acao === 'lembrar')!;
  await comServidor(rotas, A, banco, {}, async (chamar) => {
    // O corretor concluiu a tarefa antes do Desfazer (pela ficha): muda o status e o `atualizado_em`.
    const tarefa = banco.linhas('atividades').find((a) => a.id === lembrete.efeito.atividade.id)!;
    Object.assign(tarefa, { status: 'concluida', atualizado_em: new Date(Date.now() + 60e3).toISOString() });
    const r = await chamar('POST', `/para-voce/${lembrete.id}/desfazer`);
    assert.equal(r.status, 409, JSON.stringify(r.corpo));
    assert.ok(r.corpo.motivo);
    assert.equal(tarefa.status, 'concluida');
  });
  assert.equal(lembrete.estado, 'executada');
});

test('GET /para-voce/:id: o cartão de uma ação da conta (decisão ou feita), sem efeito nem texto; outra conta ou inexistente é 404', async () => {
  const { banco, ctx } = cenario();
  await reagir.lead_recebido(lead(761, 'Rosa', '+5561999990761'), ctx);
  const c = banco.linhas('contatos')[0];
  const msg = { contato_id: c.id, tipo: 'mensagem', texto: 'Texto-Que-Nao-Sai', visita: null, tarefa: null, negociacao: null, proposta: null, valor_c: null };
  await reagir.acao_cliente_recebida({ id: 861, payload: msg, conta_id: 100 } as never, ctx);
  const cad = acoes(banco).find((a) => a.tipo_acao === 'cadastrar')!;
  const resp = acoes(banco).find((a) => a.tipo_acao === 'responder')!;
  await comServidor(rotas, A, banco, {}, async (chamar) => {
    const lista = await chamar('GET', '/para-voce');
    const d = await chamar('GET', `/para-voce/${resp.id}`);
    assert.equal(d.status, 200);
    assert.deepEqual(d.corpo, lista.corpo.decisoes.itens.find((i: any) => i.id === resp.id), 'o mesmo cartão da lista');
    const f = await chamar('GET', `/para-voce/${cad.id}`);
    assert.deepEqual(f.corpo, lista.corpo.fizeram_hoje.find((i: any) => i.id === cad.id), 'o mesmo item de "fizeram hoje"');
    for (const r of [d, f]) {
      assert.ok(!('efeito' in r.corpo) && !JSON.stringify(r.corpo).includes('Texto-Que-Nao-Sai'));
    }
    assert.equal((await chamar('GET', '/para-voce/999999')).status, 404);
  });
  await comServidor(rotas, B, banco, {}, async (chamar) => {
    assert.equal((await chamar('GET', `/para-voce/${resp.id}`)).status, 404);
  });
  await comServidor(rotas, NEGOCIADOR, banco, {}, async (chamar) => {
    assert.equal((await chamar('GET', `/para-voce/${resp.id}`)).status, 403);
  });
});

test('Para você com mais de 200 pendentes: o recorte pega as mais urgentes (uma "agora" recente entra) e o total é o real', async () => {
  const { banco } = cenario();
  const d = banco.dados(100);
  const agora = Date.now();
  const pendente = (i: number, urgencia: string | null, recebido: number) =>
    d.criar('acoes_agente', {
      chave_idempotencia: `teto:${i}`, recebido_em: new Date(recebido).toISOString(), tipo_acao: 'responder', estado: 'escalada', agente: 'app', canal: 'portal_cliente',
      urgencia, prazo_ate: urgencia === 'hoje' ? new Date(recebido + 8 * 3600e3).toISOString() : urgencia === 'agora' ? new Date(recebido + 3600e3).toISOString() : null, titulo: `t${i}`,
    });
  for (let i = 0; i < 205; i++) await pendente(i, 'hoje', agora - 7 * 3600e3 + i * 1000);
  await pendente(900, null, agora - 30 * DIA);
  const urgente = await pendente(901, 'agora', agora);
  await comServidor(rotas, A, banco, {}, async (chamar) => {
    const r = await chamar('GET', '/para-voce');
    assert.equal(r.corpo.decisoes.total, 207, 'a contagem real');
    assert.equal(r.corpo.decisoes.itens.length, 200);
    assert.equal(r.corpo.decisoes.itens[0].id, urgente.id, 'a "agora" recente vem primeiro');
    assert.ok(!r.corpo.decisoes.itens.some((i: any) => i.titulo === 't900'), 'sem urgência fica para depois');
  });
});

test('ação executada por delegação (aprovado_por_id sem decidido_em) aparece em "fizeram hoje" e desfaz; a decidida pelo corretor não', async () => {
  const { banco, ctx } = cenario();
  const cadastro = async (n: number, nome: string) => {
    await reagir.lead_recebido(lead(n, nome, `+55619999908${n % 100}`), ctx);
    const c = banco.linhas('contatos').find((x) => x.nome === nome)!;
    return acoes(banco).find((x) => x.tipo_acao === 'cadastrar' && x.refs.contato_id === c.id)!;
  };
  // Delegada: o agente executou em nome do corretor; sem `decisao` nem `decidido_em`.
  const delegada = await cadastro(751, 'Delma');
  Object.assign(delegada, { agente: 'mensageiro', aprovado_por_id: 1, decisao: null, decidido_em: null });
  // Decidida pelo corretor no cartão: tem `decidido_em` (e `decisao`).
  const decidida = await cadastro(752, 'Dora');
  Object.assign(decidida, { aprovado_por_id: 1, decisao: 'assumir', decidido_em: new Date().toISOString() });
  // Automática do app: igual a antes.
  const automatica = await cadastro(753, 'Alda');
  assert.ok(!automatica.aprovado_por_id && !automatica.decidido_em);

  await comServidor(rotas, A, banco, {}, async (chamar) => {
    const r = await chamar('GET', '/para-voce');
    assert.equal(r.status, 200);
    const ids = r.corpo.fizeram_hoje.map((f: any) => f.id);
    assert.ok(ids.includes(delegada.id), 'a delegada aparece em "fizeram hoje"');
    assert.ok(ids.includes(automatica.id));
    assert.ok(!ids.includes(decidida.id), 'a decidida pelo corretor continua fora');
    assert.equal(r.corpo.fizeram_hoje_total, 2);
    assert.equal(r.corpo.fizeram_hoje.find((f: any) => f.id === delegada.id).desfazer.tipo, 'desfazer');

    // O Desfazer da delegada não é recusado por SEM_DESFAZER (e, intocada, desfaz).
    assert.deepEqual((await chamar('POST', `/para-voce/${delegada.id}/desfazer`)).corpo, { id: delegada.id, estado: 'desfeita' });
    // A decidida pelo corretor segue sem Desfazer.
    const sem = await chamar('POST', `/para-voce/${decidida.id}/desfazer`);
    assert.equal(sem.status, 409);
    assert.equal(sem.corpo.codigo, 'SEM_DESFAZER');
  });
});
