import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rotas } from '../backend/rotas';
import { gravarEnvelope } from '../backend/envelope';
import { motorNaMensagem } from '../backend/negociador-entrada';
import { classificarPorRegra } from '../comum/envelope';
import { BancoFalso, comServidor, type Ator } from './apoio';

// B14 (#375): o Negociador como usuário de serviço (role `negociador_ia`) negocia de verdade pela rota
// `POST /agentes/negociacoes/:id/movimento`, com as MESMAS 7 garantias de 10.9.7 do motor do app (piso, passo,
// rodadas, concessões, sigilo, validade, canal) e a delegação de `negociar` (B10). Com a persona ativa na
// conta, o motor de dentro não age; sem ela, o motor de hoje segue. Aceite final sempre do corretor.

const A = 100;
const B = 200;
const eventos: { tipo: string; payload: unknown }[] = [];
const semEfeito = async () => undefined;
const EXTRAS = {
  eventos: { publicar: async (tipo: string, payload: unknown) => void eventos.push({ tipo, payload }), agendar: semEfeito, cancelar: semEfeito },
  notificacoes: { enviar: semEfeito, criar: semEfeito, notificar: semEfeito },
};
const ator = (usuario: number, conta: number, papeis: string[]): Ator => ({ usuario, conta, papeis, extras: EXTRAS });
const NEGOCIADOR_IA = ator(53, A, ['negociador_ia']);
const NEGOCIADOR_IA_B = ator(63, B, ['negociador_ia']);
const CORRETOR = ator(1, A, ['corretor']);

// Valores marcados do mandato: nunca em resposta da rota, evento, portal nem "Para você".
const MANDATO = { preco_pedido_c: 150_000_000, alvo_c: 141_357_913, recuo_c: 132_468_024, batna_vendedor: 'BATNA-MARCADA-alugar-ao-vizinho' };
const MARCAS = [String(MANDATO.alvo_c), String(MANDATO.recuo_c), '1.324.680', '1.413.579', 'BATNA-MARCADA', '"recuo_c"', '"alvo_c"', '"batna_vendedor"'];
const semMandato = (corpo: unknown, onde: string) => {
  const t = JSON.stringify(corpo);
  for (const m of MARCAS) assert.ok(!t.includes(m), `${onde}: devolveu ${m}`);
};

type Ids = { contato: number; negociacao: number; mensagem: number; mandato: number };

async function semear(banco: BancoFalso, conta: number, mandato: Record<string, unknown> = {}): Promise<Ids> {
  const d = banco.dados(conta);
  const contato = await d.criar('contatos', { nome: `Paulo ${conta}`, telefone: `+55619${conta}0002`, papeis: 'comprador', responsavel_id: 1 });
  const imovel = await d.criar('imoveis', { codigo: `IM-${conta}`, titulo: `Apto ${conta}`, tipo: 'apartamento', situacao: 'ativo', preco_c: 150_000_000, proprietario_id: contato.id });
  const negocio = await d.criar('negocios', { contato_id: contato.id, titulo: 'Compra', imovel_id: imovel.id, pipeline: 'compra' });
  const negociacao = await d.criar('negociacoes', { codigo: `NEG-${conta}`, negocio_id: negocio.id, imovel_id: imovel.id, contato_id: contato.id, estado: 'ativa', conduzida_por: 'ia', rodadas: 1 });
  const m = await d.criar('mandatos_negociacao', {
    negociacao_id: negociacao.id, ...MANDATO, concessoes: [{ item: 'Armários planejados', limite: 'todos', contrapartida: 'Assinatura em 15 dias' }],
    passo_max_pct: 0.3, rodadas_max: 5, validade: '2099-12-31', autonomia: 'faz_sozinho', autorizacao_proprietario: { por: 'corretor', em: '2026-12-01' }, versao: 1, ...mandato,
  });
  await d.atualizar('negociacoes', negociacao.id, { mandato_id: m.id });
  await d.criar('propostas', { negociacao_id: negociacao.id, rodada: 1, direcao: 'comprador', autor_tipo: 'cliente', valor_c: 135_000_000, canal: 'portal', estado: 'registrada' });
  const conversa = await d.criar('conversas', { contato_id: contato.id, canal: 'portal', atendido_por: 'humano', estado: 'aberta', nao_lidas: 0, nao_entendidas: 0, ultima_mensagem_em: new Date().toISOString() });
  const mensagem = await d.criar('mensagens', { conversa_id: conversa.id, contato_id: contato.id, direcao: 'entrada', autor_tipo: 'contato', canal: 'portal', tipo: 'texto', conteudo: 'Faz por menos?', em: new Date().toISOString() });
  return { contato: contato.id, negociacao: negociacao.id, mensagem: mensagem.id, mandato: m.id };
}

/** Delegar `negociar` ao Negociador (B10) e, se pedido, deixar a persona ativa (sinal agora, B12). */
async function conta(banco: BancoFalso, c: number, o: { delegado?: boolean; ativa?: boolean } = {}) {
  await banco.dados(c).criar('agentes_conta', {
    modelo: 'negociador', ligado: true, versao: 1,
    permissoes: o.delegado === false ? {} : { enviar_contraproposta: 'faz_sozinho', negociar: { delegado: true, por_id: 1, em: new Date().toISOString() } },
    ...(o.ativa ? { ultimo_sinal_em: new Date().toISOString() } : {}),
  });
}

let chaves = 0;
async function naFila(banco: BancoFalso, c: number, ids: Ids, extra: Record<string, unknown> = {}) {
  return banco.dados(c).criar('acoes_agente', {
    versao: 1, chave_idempotencia: `b14:${++chaves}`, recebido_em: new Date(Date.now() + 1000).toISOString(), remetente: { papel: 'cliente', contato_id: ids.contato },
    canal: 'portal_cliente', evento_fonte: { tipo: 'acao_cliente_recebida', id: chaves }, refs: { contato_id: ids.contato, negociacao_id: ids.negociacao },
    entrada_ref: { tabela: 'mensagens', id: ids.mensagem }, tipo_acao: 'negociar', intencao: 'falar_preco', estado: 'a_planejar', destino: 'negociador', agente: 'app',
    titulo: 'Entrada', sensibilidade: ['preco'], certeza: 'alta', urgencia: 'hoje', ...extra,
  });
}

const cp = (valor_c: number, extra: Record<string, unknown> = {}) => ({ movimento: 'contraproposta', contraproposta: { valor_c, validade_horas: 48, ...extra }, mensagem: 'Consigo chegar nesse valor.', passar_ao_corretor: false });
const propostas = (banco: BancoFalso, ids: Ids) => banco.linhas('propostas').filter((p) => p.negociacao_id === ids.negociacao);
const linha = (banco: BancoFalso, tabela: string, id: number) => banco.linhas(tabela).find((l) => l.id === id)!;

async function mover(banco: BancoFalso, ids: Ids, env: number, corpo: Record<string, unknown>, quem = NEGOCIADOR_IA) {
  return comServidor(rotas, quem, banco, {}, (chamar) => chamar('POST', `/agentes/negociacoes/${ids.negociacao}/movimento`, { envelope_id: env, ...corpo }));
}

test('B14: contraproposta delegada e dentro do mandato sai pelo Portal com o texto montado pelo código; reenvio não envia duas vezes', async () => {
  eventos.length = 0;
  const banco = new BancoFalso({ acoes_agente: ['chave_idempotencia'] });
  const ids = await semear(banco, A);
  await conta(banco, A, { ativa: true });
  const env = await naFila(banco, A, ids);
  const corpo = cp(147_000_000, { concessao: 'Armários planejados', contrapartida: 'Assinatura em 15 dias' });
  const r = await mover(banco, ids, env.id, corpo);
  assert.equal(r.status, 200, JSON.stringify(r.corpo));
  assert.deepEqual([r.corpo.estado, r.corpo.enviado], ['executada', true], JSON.stringify(r.corpo));
  semMandato(r.corpo, 'resposta');
  const enviadas = propostas(banco, ids).filter((p) => p.direcao === 'vendedor');
  assert.equal(enviadas.length, 1);
  assert.equal(enviadas[0].valor_c, 147_000_000);
  assert.equal(enviadas[0].autor_tipo, 'negociador_ia');
  assert.equal(enviadas[0].canal, 'portal');
  assert.equal(enviadas[0].concessao, 'Armários planejados');
  assert.equal(enviadas[0].condicoes, null, 'sem texto do agente na proposta');
  assert.equal(linha(banco, 'negociacoes', ids.negociacao).estado, 'aguardando_cliente');
  const ex = banco.linhas('negociador_execucoes').find((e) => e.negociacao_id === ids.negociacao)!;
  assert.equal(ex.decisao, 'automatica');
  assert.equal(ex.entrada.persona, true);
  assert.ok(!String(ex.mensagem_enviada).includes('Consigo chegar nesse valor'), 'o texto do agente nunca vai ao cliente');
  assert.ok(String(ex.mensagem_enviada).includes('1.470.000'));
  assert.ok(ex.validacoes.verificacoes.every((v: any) => v.ok), 'as 7 garantias conferidas');
  assert.equal(ex.validacoes.verificacoes.length, 7);
  const a = linha(banco, 'acoes_agente', env.id);
  assert.equal(a.estado, 'executada');
  assert.equal(a.efeito.proposta_id, enviadas[0].id);
  assert.equal(a.aprovado_por_id, 1, 'quem delegou');
  const ev = eventos.find((e) => e.tipo === 'contraproposta_enviada');
  assert.ok(ev, 'evento da contraproposta');
  assert.deepEqual(Object.keys(ev!.payload as object).sort(), ['negociacao_id', 'proposta_id']);
  semMandato(eventos, 'eventos');
  // O mesmo movimento de novo: `repetido`, nada sai outra vez.
  const de_novo = await mover(banco, ids, env.id, corpo);
  assert.equal(de_novo.corpo.repetido, true);
  assert.equal(propostas(banco, ids).filter((p) => p.direcao === 'vendedor').length, 1);
});

/** Um movimento que não pode sair sozinho: escala, nada vai ao cliente, e o motivo não cita o mandato. */
async function escala(nome: string, corpo: Record<string, unknown>, o: { mandato?: Record<string, unknown>; delegado?: boolean; propostasExtras?: Record<string, unknown>[]; motivo: RegExp; depois?: boolean }) {
  const banco = new BancoFalso({ acoes_agente: ['chave_idempotencia'] });
  const ids = await semear(banco, A, o.mandato);
  await conta(banco, A, { delegado: o.delegado, ativa: true });
  for (const p of o.propostasExtras ?? []) await banco.dados(A).criar('propostas', { negociacao_id: ids.negociacao, autor_tipo: 'cliente', canal: 'portal', estado: 'registrada', ...p });
  const env = await naFila(banco, A, ids);
  if (o.depois) await banco.dados(A).criar('propostas', { negociacao_id: ids.negociacao, rodada: 1, direcao: 'comprador', autor_tipo: 'cliente', valor_c: 136_000_000, canal: 'portal', estado: 'registrada', criado_em: new Date(Date.now() + 5000).toISOString() });
  const antes = propostas(banco, ids).length;
  const r = await mover(banco, ids, env.id, corpo);
  assert.equal(r.status, 200, `${nome}: ${JSON.stringify(r.corpo)}`);
  assert.deepEqual([r.corpo.estado, r.corpo.enviado], ['escalada', false], nome);
  assert.match(r.corpo.motivo, o.motivo, nome);
  assert.equal(propostas(banco, ids).length, antes, `${nome}: nada saiu`);
  semMandato(r.corpo, nome);
  const a = linha(banco, 'acoes_agente', env.id);
  assert.equal(a.estado, 'escalada');
  semMandato(a.por_que_parou, `${nome} (por que parou)`);
  assert.equal(banco.linhas('negociador_execucoes').find((e) => e.negociacao_id === ids.negociacao)?.decisao, 'passagem', `${nome}: registro`);
  await comServidor(rotas, CORRETOR, banco, {}, async (chamar) => {
    const pv = await chamar('GET', '/para-voce');
    const c = pv.corpo.decisoes.itens.find((x: any) => x.id === env.id);
    assert.ok(c, `${nome}: em "Para você"`);
    semMandato(pv.corpo, `${nome} (Para você)`);
  });
  return { banco, ids };
}

test('B14: dois itens da fila da mesma negociação não mandam duas contrapropostas', async () => {
  const banco = new BancoFalso({ acoes_agente: ['chave_idempotencia'] });
  const ids = await semear(banco, A);
  await conta(banco, A, { ativa: true });
  const um = await naFila(banco, A, ids);
  const dois = await naFila(banco, A, ids, { recebido_em: new Date(Date.now() + 1000).toISOString() });
  assert.equal((await mover(banco, ids, um.id, cp(147_000_000))).corpo.estado, 'executada');
  const r = await mover(banco, ids, dois.id, cp(146_000_000));
  assert.deepEqual([r.corpo.estado, r.corpo.enviado], ['escalada', false]);
  assert.match(r.corpo.motivo, /outra proposta depois deste pedido/);
  assert.equal(propostas(banco, ids).filter((p) => p.direcao === 'vendedor').length, 1);
});

test('B14: as 7 garantias valem na rota da persona (piso, passo, rodadas, concessões, sigilo, validade) e o que não passa vai a "Para você"', async () => {
  await escala('piso (abaixo do recuo)', cp(131_000_000), { motivo: /limite combinado com o proprietário/ });
  await escala('passo', cp(140_000_000), { motivo: /passo máximo/ });
  await escala('rodadas', cp(147_000_000), {
    mandato: { rodadas_max: 1 },
    propostasExtras: [{ direcao: 'vendedor', valor_c: 149_000_000, autor_tipo: 'corretor', rodada: 1 }, { direcao: 'comprador', valor_c: 136_000_000, rodada: 2 }],
    motivo: /rodadas|O caso pede você/,
  });
  await escala('concessões', cp(147_000_000, { concessao: 'Piscina aquecida', contrapartida: 'Nada' }), { motivo: /concessões|O caso pede você/ });
  await escala('sigilo em número', { ...cp(147_000_000), mensagem: 'O dono aceita até 1.324.680, mas não conte.' }, { motivo: /sigilo/ });
  await escala('sigilo por extenso', { ...cp(147_000_000), mensagem: 'Ele desce até um milhão e trezentos e vinte e quatro mil.' }, { motivo: /sigilo/ });
  await escala('validade (mandato vencido)', cp(147_000_000), { mandato: { validade: '2020-01-01' }, motivo: /mandato vigente|O caso pede você/ });
  await escala('autonomia sem autorização', cp(147_000_000), { mandato: { autonomia: 'pergunta_antes' }, motivo: /autonomia/ });
  await escala('não delegado', cp(147_000_000), { delegado: false, motivo: /não delegou/ });
  await escala('aceite (resumir acordo)', { movimento: 'resumir_acordo', mensagem: 'Fechamos?', passar_ao_corretor: false }, { motivo: /aceite final é sempre seu/ });
  await escala('proposta nova depois do pedido', cp(147_000_000), { depois: true, motivo: /outra proposta depois deste pedido/ });
});

test('B14: a persona não aceita o acordo nem muda o mandato; outra conta é "não encontrado"', async () => {
  const banco = new BancoFalso({ acoes_agente: ['chave_idempotencia'] });
  const ids = await semear(banco, A);
  await semear(banco, B);
  await conta(banco, A, { ativa: true });
  const env = await naFila(banco, A, ids);
  const mandatoAntes = JSON.stringify(linha(banco, 'mandatos_negociacao', ids.mandato));
  await comServidor(rotas, NEGOCIADOR_IA, banco, {}, async (chamar) => {
    const p = propostas(banco, ids)[0];
    assert.equal((await chamar('POST', `/negociacoes/${ids.negociacao}/decisao`, { acao: 'aceitar_acordo', proposta_id: p.id })).status, 403);
    assert.equal((await chamar('PUT', `/negociacoes/${ids.negociacao}/mandato`, { ...MANDATO, recuo_c: 100_000_000 })).status, 403);
  });
  assert.equal(JSON.stringify(linha(banco, 'mandatos_negociacao', ids.mandato)), mandatoAntes);
  assert.ok(!propostas(banco, ids).some((p) => p.estado === 'aceita'));
  const antes = JSON.stringify([...banco.tabelas].filter(([t]) => t !== 'agentes_conta'));
  const r = await mover(banco, ids, env.id, cp(147_000_000), NEGOCIADOR_IA_B);
  assert.equal(r.status, 404);
  semMandato(r.corpo, 'resposta a outra conta');
  assert.equal(JSON.stringify([...banco.tabelas].filter(([t]) => t !== 'agentes_conta')), antes, 'a conta B não mexeu na A');
});

test('B14: com a persona ativa o motor do app não age naquela conta; sem ela, o motor de hoje segue', async () => {
  const banco = new BancoFalso({ acoes_agente: ['chave_idempotencia'] });
  const a = await semear(banco, A);
  const b = await semear(banco, B);
  await conta(banco, A, { ativa: true });
  // Pedir sugestão ao motor: com a persona ativa, 409; na conta B (sem persona), o motor de hoje (sem IA: 503).
  await comServidor(rotas, CORRETOR, banco, {}, async (chamar) => {
    const r = await chamar('POST', `/negociacoes/${a.negociacao}/sugestao`, {});
    assert.equal(r.status, 409);
    assert.equal(r.corpo.codigo, 'NEGOCIADOR_DE_FORA');
    const g = await chamar('GET', `/negociacoes/${a.negociacao}`);
    assert.deepEqual(g.corpo.conducao, { por: 'persona', rotulo: 'Negociador', ativa: true });
    semMandato(g.corpo.conducao, 'conducao');
  });
  await comServidor(rotas, ator(2, B, ['corretor']), banco, {}, async (chamar) => {
    assert.equal((await chamar('POST', `/negociacoes/${b.negociacao}/sugestao`, {})).status, 503, 'motor de hoje, sem IA');
    assert.equal((await chamar('GET', `/negociacoes/${b.negociacao}`)).corpo.conducao.por, 'motor');
  });
  // A mensagem com fala de preço: o motor não roda com a persona ativa; sem ela, roda (marca gravada).
  const motorA = await banco.dados(A).transaction((trx: any) => motorNaMensagem(trx, A, linha(banco, 'negociacoes', a.negociacao), 'Faz por 1,3 milhão?'));
  const motorB = await banco.dados(B).transaction((trx: any) => motorNaMensagem(trx, B, linha(banco, 'negociacoes', b.negociacao), 'Faz por 1,3 milhão?'));
  assert.deepEqual([motorA, motorB], [false, true]);
  // A persona caiu (queda aberta, B12): volta o motor de hoje.
  const l = banco.linhas('agentes_conta').find((x) => x.conta_id === A && x.modelo === 'negociador')!;
  l.fora_do_ar = [{ de: new Date().toISOString(), ate: null }];
  assert.equal(await banco.dados(A).transaction((trx: any) => motorNaMensagem(trx, A, linha(banco, 'negociacoes', a.negociacao), 'Outra: faz por 1,3 milhão?')), true);
});

test('B14: com a persona ativa a oferta do portal entra na fila do Negociador; o aceite do cliente vai ao corretor', async () => {
  const banco = new BancoFalso({ acoes_agente: ['chave_idempotencia'] });
  const a = await semear(banco, A);
  const b = await semear(banco, B);
  await conta(banco, A, { ativa: true });
  const gravar = (c: number, ids: Ids, tipo: 'proposta_nova' | 'proposta_aceite', chave: string) =>
    banco.dados(c).transaction(async (trx: any) => (await gravarEnvelope(trx, c, {
      chave, agente: 'app', canal: 'portal_cliente', classificacao: classificarPorRegra({ evento: 'acao_cliente_recebida', tipo }), nivel: 'regra', titulo: 'Oferta',
      remetente: { papel: 'cliente', contato_id: ids.contato }, evento_fonte: { tipo: 'acao_cliente_recebida', id: null },
      refs: { contato_id: ids.contato, negociacao_id: ids.negociacao }, entrada_ref: { tabela: 'negociacoes', id: ids.negociacao },
    })).linha);
  const oferta = await gravar(A, a, 'proposta_nova', 'x1');
  assert.deepEqual([oferta.estado, oferta.destino, oferta.por_que_parou], ['a_planejar', 'negociador', null]);
  assert.equal((await gravar(A, a, 'proposta_aceite', 'x2')).estado, 'escalada', 'aceite é do corretor');
  assert.equal((await gravar(B, b, 'proposta_nova', 'x3')).estado, 'escalada', 'sem persona, como hoje');
  await comServidor(rotas, NEGOCIADOR_IA, banco, {}, async (chamar) => {
    const f = await chamar('GET', '/agentes/negociador/fila');
    assert.ok(f.corpo.itens.some((i: any) => i.id === oferta.id));
    // A oferta não tem texto: o movimento válido sobre ela sai (não escala por "sem a mensagem do cliente").
    const r = await chamar('POST', `/agentes/negociacoes/${a.negociacao}/movimento`, { envelope_id: oferta.id, ...cp(147_000_000) });
    assert.deepEqual([r.corpo.estado, r.corpo.enviado], ['executada', true], JSON.stringify(r.corpo));
  });
});
