import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rotas, reagir } from '../backend/rotas';
import { gravarEnvelope, publicarEntradas } from '../backend/envelope';
import { PRAZO_AGENTE_MS, textoForaDoAr } from '../backend/agente-parado';
import { classificarPorRegra, trilha } from '../comum/envelope';
import { diaCivil } from '../comum/fuso';
import { BancoFalso, comServidor, type Ator, type Unico } from './apoio';

// B12 (#372): agente parado e limites diários. Envelope que espera um agente agenda o lembrete de 10 minutos;
// na hora, se ainda espera, a regra por código o trata e ele vem ao corretor (nada fala com o cliente). O limite
// do dia por persona recusa o excedente (429) e escala. A queda avisa uma vez e entra no resumo do dia.

const UNICOS: Record<string, Unico[]> = { contatos: ['telefone'], acoes_agente: ['chave_idempotencia'] };
const A = 100;
const B = 200;

function barramento() {
  const emitidos: { tipo: string; payload: Record<string, unknown>; via: string; conta?: unknown; em?: Date }[] = [];
  return {
    emitidos,
    publicar: async (tipo: string, payload: Record<string, unknown>, o?: { conta_id?: unknown }) => {
      emitidos.push({ tipo, payload, via: 'publicar', conta: o?.conta_id });
      return { id: emitidos.length };
    },
    agendar: async (tipo: string, payload: Record<string, unknown>, o: { em: Date; conta_id?: unknown }) => {
      emitidos.push({ tipo, payload, via: 'agendar', conta: o?.conta_id, em: o?.em });
      return { id: emitidos.length };
    },
    cancelar: async () => true,
  };
}

const nada = async () => undefined;
const ator = (usuario: number, conta: number, papeis: string[], bus: ReturnType<typeof barramento>): Ator => ({
  usuario, conta, papeis, extras: { eventos: bus, notificacoes: { notificar: nada, enviar: nada, criar: nada } },
});

async function semear(banco: BancoFalso, conta: number) {
  const d = banco.dados(conta);
  const contato = await d.criar('contatos', { nome: `Cliente ${conta}`, telefone: `+55619${conta}0001`, papeis: 'comprador', responsavel_id: 1 });
  const conversa = await d.criar('conversas', { contato_id: contato.id, canal: 'portal', atendido_por: 'humano', estado: 'aberta', nao_lidas: 0, nao_entendidas: 0, ultima_mensagem_em: new Date().toISOString() });
  const mensagem = await d.criar('mensagens', { conversa_id: conversa.id, contato_id: contato.id, direcao: 'entrada', autor_tipo: 'contato', canal: 'portal', tipo: 'texto', conteudo: 'Tem vaga de garagem?', em: new Date().toISOString() });
  return { contato: Number(contato.id), mensagem: Number(mensagem.id) };
}

let n = 0;
/** Grava uma entrada do portal pelo caminho do listener (gravarEnvelope + publicarEntradas). */
async function entrada(banco: BancoFalso, conta: number, ids: { contato: number; mensagem: number }, bus: ReturnType<typeof barramento>) {
  const ctx = { ...banco.ctxSistema([{ id: A, nome: 'A' }, { id: B, nome: 'B' }]), eventos: bus };
  const r = (await ctx.dados.comConta(conta, (trx: any) =>
    gravarEnvelope(trx, conta, {
      chave: `b12:${++n}`, agente: 'app', canal: 'portal_cliente', nivel: 'regra', regra: 'mensagem_portal',
      classificacao: classificarPorRegra({ evento: 'acao_cliente_recebida', tipo: 'mensagem', fala_de_preco: false }),
      titulo: 'Responder', remetente: { papel: 'cliente', contato_id: ids.contato }, evento_fonte: { tipo: 'acao_cliente_recebida', id: n },
      refs: { contato_id: ids.contato }, entrada_ref: { tabela: 'mensagens', id: ids.mensagem },
    }),
  )) as { linha: Record<string, any>; nova: boolean };
  await publicarEntradas(ctx, conta, [Number(r.linha.id)]);
  return { id: Number(r.linha.id), ctx };
}

const linha = (banco: BancoFalso, tabela: string, id: number) => banco.linhas(tabela).find((l) => l.id === id)!;
const persona = (banco: BancoFalso, conta: number, modelo: string) => banco.linhas('agentes_conta').find((l) => l.conta_id === conta && l.modelo === modelo);
const conectar = (banco: BancoFalso, conta: number, modelo: string, extra: Record<string, unknown> = {}) =>
  banco.dados(conta).criar('agentes_conta', { modelo, ligado: false, ultimo_sinal_em: new Date().toISOString(), ...extra });
const CLASSIFICACAO = { intencao: 'pedir_informacao', tipo_acao: 'responder', urgencia: 'hoje', sensibilidade: [], destino: 'mensageiro', certeza: 'alta', resumo: 'Quer saber da garagem.' };
const PLANO = { passos: [{ tipo_acao: 'responder', parametros: { texto: 'Tem sim, uma vaga.' } }], precisa_aprovacao: false, motivo: 'Resposta simples.', certeza: 'alta' };
/** O tempo passa: a espera de agora começou há `ms` (o padrão, o prazo inteiro). Simula o lembrete na hora certa. */
const envelhecer = (banco: BancoFalso, id: number, ms = PRAZO_AGENTE_MS) => {
  const a = linha(banco, 'acoes_agente', id);
  a.classificado_por = { ...a.classificado_por, espera_desde: new Date(Date.now() - ms).toISOString() };
};
const saidas = (banco: BancoFalso) => banco.linhas('mensagens').filter((m) => m.direcao === 'saida').length;

test('B12: sem o Porteiro conectado, a entrada vai direto à regra (sem lembrete); conectado, espera e agenda o lembrete de 10 min', async () => {
  const banco = new BancoFalso(UNICOS);
  const ids = await semear(banco, A);
  const bus = barramento();
  const sem = await entrada(banco, A, ids, bus);
  assert.equal(linha(banco, 'acoes_agente', sem.id).estado, 'escalada');
  assert.equal(bus.emitidos.filter((e) => e.tipo === 'agente_parado').length, 0);
  await conectar(banco, A, 'porteiro');
  const antes = Date.now();
  const com = await entrada(banco, A, ids, bus);
  const a = linha(banco, 'acoes_agente', com.id);
  assert.equal(a.estado, 'a_classificar');
  assert.equal(a.por_que_parou ?? null, null);
  assert.deepEqual(a.classificado_por.se_parar.estado, 'escalada', 'o que a regra decidiu fica guardado');
  const ag = bus.emitidos.filter((e) => e.tipo === 'agente_parado');
  assert.equal(ag.length, 1);
  assert.deepEqual(ag[0].payload, { acao_id: com.id }, 'só o id');
  assert.equal(ag[0].conta, A);
  assert.ok(Math.abs(ag[0].em!.getTime() - antes - PRAZO_AGENTE_MS) < 5000, 'daqui a 10 minutos');
});

test('B12: envelope parado 10 min cai na regra por código e vem a você; lembrete duas vezes não trata duas vezes; o Porteiro atrasado recebe 409; a queda avisa uma vez', async () => {
  const banco = new BancoFalso(UNICOS);
  const ids = await semear(banco, A);
  const bus = barramento();
  await conectar(banco, A, 'porteiro');
  const { id, ctx } = await entrada(banco, A, ids, bus);
  envelhecer(banco, id);
  await reagir.agente_parado({ payload: { acao_id: id }, conta_id: A } as never, ctx as never);
  const a = linha(banco, 'acoes_agente', id);
  assert.equal(a.estado, 'escalada');
  assert.equal(a.classificado_por.nivel, 'regra');
  assert.match(a.por_que_parou, /Porteiro não respondeu em 10 minutos \(fora do ar\)/);
  assert.ok(a.prazo_ate, 'com prazo pela urgência');
  assert.deepEqual(trilha(a as never, 'Cliente').find((p) => p.quem === 'regra'), { quem: 'regra', texto: 'classificado por regra' });
  const marca = JSON.stringify(a);
  await reagir.agente_parado({ payload: { acao_id: id }, conta_id: A } as never, ctx as never);
  assert.equal(JSON.stringify(linha(banco, 'acoes_agente', id)), marca, 'a reentrega não muda nada');
  assert.equal(bus.emitidos.filter((e) => e.tipo === 'agente_fora_do_ar').length, 1, 'um aviso por queda');
  assert.deepEqual(bus.emitidos.find((e) => e.tipo === 'agente_fora_do_ar')!.payload, { agente_id: persona(banco, A, 'porteiro')!.id });
  assert.equal(saidas(banco), 0, 'nada falou com o cliente');
  // Durante a queda, a entrada nova não espera: vai direto à regra.
  const durante = await entrada(banco, A, ids, bus);
  assert.equal(linha(banco, 'acoes_agente', durante.id).estado, 'escalada');
  // O Porteiro volta: a resposta atrasada é recusada (nenhuma ação em dobro) e o sinal fecha a queda.
  await comServidor(rotas, ator(51, A, ['porteiro'], bus), banco, {}, async (chamar) => {
    const r = await chamar('PATCH', `/agentes/envelopes/${id}/classificacao`, CLASSIFICACAO);
    assert.equal(r.status, 409);
    assert.equal(r.corpo.codigo, 'JA_CLASSIFICADA');
  });
  const quedas = persona(banco, A, 'porteiro')!.fora_do_ar as { de: string; ate: string | null }[];
  assert.equal(quedas.length, 1);
  assert.ok(quedas[0].ate, 'a queda fechou no sinal');
  // Outra entrada parada abre outra queda (outro aviso).
  const outra = await entrada(banco, A, ids, bus);
  assert.equal(linha(banco, 'acoes_agente', outra.id).estado, 'a_classificar');
  envelhecer(banco, outra.id);
  await reagir.agente_parado({ payload: { acao_id: outra.id }, conta_id: A } as never, ctx as never);
  assert.equal(bus.emitidos.filter((e) => e.tipo === 'agente_fora_do_ar').length, 2);
});

test('B12: o agente que respondeu antes do lembrete: nada muda; a_planejar parado vem a você com o motivo, e o Mensageiro atrasado leva 409', async () => {
  const banco = new BancoFalso(UNICOS);
  const ids = await semear(banco, A);
  const bus = barramento();
  await conectar(banco, A, 'porteiro');
  const { id, ctx } = await entrada(banco, A, ids, bus);
  await comServidor(rotas, ator(51, A, ['porteiro'], bus), banco, {}, async (chamar) => {
    const r = await chamar('PATCH', `/agentes/envelopes/${id}/classificacao`, CLASSIFICACAO);
    assert.equal(r.status, 200, JSON.stringify(r.corpo));
    assert.equal(r.corpo.estado, 'a_planejar');
  });
  // A classificação passou ao Mensageiro: novo lembrete, pela rota.
  assert.equal(bus.emitidos.filter((e) => e.tipo === 'agente_parado' && e.payload.acao_id === id).length, 2);
  // O lembrete do Porteiro chega depois da classificação: o envelope já não espera o Porteiro, e o Mensageiro
  // ainda está no prazo dele: nada muda. O lembrete do Mensageiro, 10 minutos depois, o trata.
  const classificado = JSON.stringify(linha(banco, 'acoes_agente', id));
  await reagir.agente_parado({ payload: { acao_id: id }, conta_id: A } as never, ctx as never);
  assert.equal(JSON.stringify(linha(banco, 'acoes_agente', id)), classificado);
  envelhecer(banco, id);
  await reagir.agente_parado({ payload: { acao_id: id }, conta_id: A } as never, ctx as never);
  const a = linha(banco, 'acoes_agente', id);
  assert.equal(a.estado, 'escalada');
  assert.equal(a.classificado_por.nivel, 'porteiro', 'a classificação do Porteiro fica');
  assert.equal(a.classificado_por.fora_do_ar, 'mensageiro');
  assert.match(a.por_que_parou, /Mensageiro não respondeu em 10 minutos/);
  assert.ok(trilha(a as never, 'Cliente').some((p) => p.quem === 'regra'));
  await comServidor(rotas, ator(52, A, ['mensageiro'], bus), banco, {}, async (chamar) => {
    const r = await chamar('POST', `/agentes/envelopes/${id}/plano`, PLANO);
    assert.equal(r.status, 409, 'o plano atrasado não gera ação');
    assert.equal(r.corpo.codigo, 'JA_PLANEJADO');
  });
  assert.equal(saidas(banco), 0);
  // Respondeu antes: o Porteiro classifica `registrar` (automático) e o lembrete não muda nada.
  const outra = await entrada(banco, A, ids, bus);
  await comServidor(rotas, ator(51, A, ['porteiro'], bus), banco, {}, async (chamar) => {
    const r = await chamar('PATCH', `/agentes/envelopes/${outra.id}/classificacao`, { ...CLASSIFICACAO, tipo_acao: 'registrar', destino: 'nenhum' });
    assert.equal(r.corpo.estado, 'executada');
  });
  const marca = JSON.stringify(linha(banco, 'acoes_agente', outra.id));
  await reagir.agente_parado({ payload: { acao_id: outra.id }, conta_id: A } as never, ctx as never);
  assert.equal(JSON.stringify(linha(banco, 'acoes_agente', outra.id)), marca);
});

test('B12: limite do dia por persona: o excedente é recusado (429) e escalado; a contagem zera na virada do dia', async () => {
  const banco = new BancoFalso(UNICOS);
  const ids = await semear(banco, A);
  const bus = barramento();
  const hoje = diaCivil(new Date(), 'America/Sao_Paulo');
  await conectar(banco, A, 'porteiro', { limite_dia: 2, uso_dia: 2, uso_dia_em: hoje });
  const { id } = await entrada(banco, A, ids, bus);
  await comServidor(rotas, ator(51, A, ['porteiro'], bus), banco, {}, async (chamar) => {
    const r = await chamar('PATCH', `/agentes/envelopes/${id}/classificacao`, CLASSIFICACAO);
    assert.equal(r.status, 429);
    assert.equal(r.corpo.codigo, 'LIMITE_DIA');
    assert.equal(r.corpo.limite_dia, 2);
  });
  let a = linha(banco, 'acoes_agente', id);
  assert.equal(a.estado, 'escalada');
  assert.match(a.por_que_parou, /Porteiro atingiu o limite do dia \(2\)/);
  assert.equal(persona(banco, A, 'porteiro')!.uso_dia, 2, 'o recusado não conta');
  // Virou o dia: a contagem recomeça.
  await banco.dados(A).atualizar('agentes_conta', Number(persona(banco, A, 'porteiro')!.id), { uso_dia_em: '2000-01-01' });
  const outra = await entrada(banco, A, ids, bus);
  await comServidor(rotas, ator(51, A, ['porteiro'], bus), banco, {}, async (chamar) => {
    assert.equal((await chamar('PATCH', `/agentes/envelopes/${outra.id}/classificacao`, CLASSIFICACAO)).status, 200);
  });
  assert.deepEqual([persona(banco, A, 'porteiro')!.uso_dia, persona(banco, A, 'porteiro')!.uso_dia_em], [1, hoje]);
  // O Mensageiro no limite (300 por padrão): o plano é recusado e a entrada vem a você.
  await conectar(banco, A, 'mensageiro', { uso_dia: 300, uso_dia_em: hoje });
  await comServidor(rotas, ator(52, A, ['mensageiro'], bus), banco, {}, async (chamar) => {
    const r = await chamar('POST', `/agentes/envelopes/${outra.id}/plano`, PLANO);
    assert.equal(r.status, 429);
    assert.match(r.corpo.motivo, /Mensageiro atingiu o limite do dia \(300\)/);
  });
  a = linha(banco, 'acoes_agente', outra.id);
  assert.equal(a.estado, 'escalada');
  assert.equal(saidas(banco), 0, 'nada saiu ao cliente');
});

test('B12: GET /agentes traz conexão, resumo do dia e uso de cada persona; sem queda, fora_do_ar [] e texto nulo', async () => {
  const banco = new BancoFalso(UNICOS);
  const ids = await semear(banco, A);
  const bus = barramento();
  await conectar(banco, A, 'porteiro');
  const um = await entrada(banco, A, ids, bus);
  await comServidor(rotas, ator(51, A, ['porteiro'], bus), banco, {}, async (chamar) => {
    await chamar('PATCH', `/agentes/envelopes/${um.id}/classificacao`, { ...CLASSIFICACAO, tipo_acao: 'registrar', destino: 'nenhum' });
  });
  const dois = await entrada(banco, A, ids, bus);
  await comServidor(rotas, ator(1, A, ['corretor'], bus), banco, {}, async (chamar) => {
    const r = await chamar('GET', '/agentes');
    assert.equal(r.status, 200);
    const p = r.corpo.agentes.find((x: any) => x.modelo === 'porteiro');
    assert.equal(p.conexao.ativa, true);
    assert.deepEqual(p.resumo_dia, { lidas: 1, resolvidas_sem_voce: 1, escaladas: 0, fora_do_ar: [], texto_fora_do_ar: null });
    assert.deepEqual(p.uso, { hoje: 1, limite_dia: 1000 });
    const m = r.corpo.agentes.find((x: any) => x.modelo === 'mensageiro');
    assert.deepEqual(m.uso, { hoje: 0, limite_dia: 300 });
    assert.equal(m.conexao.ativa, false);
    assert.deepEqual(r.corpo.agentes.find((x: any) => x.modelo === 'negociador').uso, { hoje: 0, limite_dia: 300 });
  });
  envelhecer(banco, dois.id);
  await reagir.agente_parado({ payload: { acao_id: dois.id }, conta_id: A } as never, dois.ctx as never);
  await comServidor(rotas, ator(1, A, ['corretor'], bus), banco, {}, async (chamar) => {
    const p = (await chamar('GET', '/agentes')).corpo.agentes.find((x: any) => x.modelo === 'porteiro');
    assert.equal(p.conexao.ativa, false, 'em queda');
    assert.equal(p.resumo_dia.fora_do_ar.length, 1);
    assert.equal(p.resumo_dia.fora_do_ar[0].ate, null);
    assert.match(p.resumo_dia.texto_fora_do_ar, /^O Porteiro está fora do ar desde as \d{1,2}h(\d{2})?\.$/);
  });
});

test('B12: a frase do resumo junta as quedas do dia', () => {
  const f = 'America/Sao_Paulo';
  assert.equal(textoForaDoAr('porteiro', [], f), null);
  assert.equal(textoForaDoAr('porteiro', [{ de: '2026-12-17T12:00:00Z', ate: '2026-12-17T14:00:00Z' }], f), 'O Porteiro esteve fora das 9h às 11h.');
  assert.equal(
    textoForaDoAr('mensageiro', [{ de: '2026-12-17T12:00:00Z', ate: '2026-12-17T14:00:00Z' }, { de: '2026-12-17T17:00:00Z', ate: '2026-12-17T17:20:00Z' }, { de: '2026-12-17T19:05:00Z', ate: null }], f),
    'O Mensageiro esteve fora das 9h às 11h e das 14h às 14h20. O Mensageiro está fora do ar desde as 16h05.',
  );
});

// ---------------------------------------------------------------------------------------------------
// Achados da revisão: o prazo de cada persona (B1), um aviso por queda com lembretes em paralelo (B2), e
// nada parado quando o lembrete não pôde ser agendado (B3).
// ---------------------------------------------------------------------------------------------------

/** O Porteiro classifica o envelope para o Mensageiro (pela rota). */
async function classificar(banco: BancoFalso, id: number, bus: ReturnType<typeof barramento>) {
  await comServidor(rotas, ator(51, A, ['porteiro'], bus), banco, {}, async (chamar) => {
    const r = await chamar('PATCH', `/agentes/envelopes/${id}/classificacao`, CLASSIFICACAO);
    assert.equal(r.status, 200, JSON.stringify(r.corpo));
    assert.equal(r.corpo.estado, 'a_planejar');
  });
}

test('B12 (B1): cada persona tem os 10 minutos dela: o lembrete do Porteiro não escala o Mensageiro que acabou de receber; o dele escala', async () => {
  const banco = new BancoFalso(UNICOS);
  const ids = await semear(banco, A);
  const bus = barramento();
  await conectar(banco, A, 'porteiro');
  await conectar(banco, A, 'mensageiro');
  const { id, ctx } = await entrada(banco, A, ids, bus);
  // O Porteiro recebe aos 0 e classifica aos 9: a espera do Mensageiro começa aos 9.
  envelhecer(banco, id, 9 * 60_000);
  await classificar(banco, id, bus);
  assert.ok(Date.now() - Date.parse(linha(banco, 'acoes_agente', id).classificado_por.espera_desde) < 5000, 'a espera do Mensageiro começa agora');
  // O lembrete dos 10 (o do Porteiro) chega 1 minuto depois: nada muda, e a queda do Mensageiro não abre.
  envelhecer(banco, id, 60_000);
  const antes = JSON.stringify(linha(banco, 'acoes_agente', id));
  await reagir.agente_parado({ payload: { acao_id: id }, conta_id: A } as never, ctx as never);
  assert.equal(JSON.stringify(linha(banco, 'acoes_agente', id)), antes, 'o lembrete antigo não escala o Mensageiro');
  assert.equal(bus.emitidos.filter((e) => e.tipo === 'agente_fora_do_ar').length, 0);
  assert.equal(persona(banco, A, 'mensageiro')!.fora_do_ar ?? null, null);
  // O lembrete dos 19 (o do Mensageiro, 10 minutos depois da classificação) escala.
  envelhecer(banco, id, PRAZO_AGENTE_MS);
  await reagir.agente_parado({ payload: { acao_id: id }, conta_id: A } as never, ctx as never);
  const a = linha(banco, 'acoes_agente', id);
  assert.equal(a.estado, 'escalada');
  assert.equal(a.classificado_por.fora_do_ar, 'mensageiro');
  assert.equal(a.classificado_por.espera_desde, undefined, 'tratado, não espera mais');
  assert.equal(bus.emitidos.filter((e) => e.tipo === 'agente_fora_do_ar').length, 1);
  // O Porteiro que não respondeu: o lembrete dos 10 escala na hora certa.
  const outra = await entrada(banco, A, ids, bus);
  envelhecer(banco, outra.id, PRAZO_AGENTE_MS);
  await reagir.agente_parado({ payload: { acao_id: outra.id }, conta_id: A } as never, ctx as never);
  assert.equal(linha(banco, 'acoes_agente', outra.id).classificado_por.fora_do_ar, 'porteiro');
  assert.equal(saidas(banco), 0);
});

test('B12 (B1): a espera do Negociador recém-começada não é escalada pelo lembrete do Mensageiro; o dela, sim', async () => {
  const banco = new BancoFalso(UNICOS);
  const bus = barramento();
  const d = banco.dados(A);
  await conectar(banco, A, 'mensageiro');
  const velho = new Date(Date.now() - 9 * 60_000).toISOString();
  // Envelope recebido há 9 minutos que acabou de passar ao Negociador (espera dele começa agora).
  const env = await d.criar('acoes_agente', {
    versao: 1, chave_idempotencia: 'b12:neg', recebido_em: velho, remetente: { papel: 'cliente' }, canal: 'portal_cliente', agente: 'porteiro', titulo: 'x',
    sensibilidade: [], tipo_acao: 'negociar', intencao: 'falar_preco', estado: 'a_planejar', destino: 'negociador', refs: {},
    classificado_por: { nivel: 'porteiro', espera_desde: new Date().toISOString() },
  });
  const ctx = { ...banco.ctxSistema([{ id: A, nome: 'A' }]), eventos: bus };
  // O lembrete do Mensageiro (aos 10) encontra a espera do Negociador de agora: nada muda.
  const antes = JSON.stringify(linha(banco, 'acoes_agente', Number(env.id)));
  await reagir.agente_parado({ payload: { acao_id: env.id }, conta_id: A } as never, ctx as never);
  assert.equal(JSON.stringify(linha(banco, 'acoes_agente', Number(env.id))), antes);
  envelhecer(banco, Number(env.id));
  await reagir.agente_parado({ payload: { acao_id: env.id }, conta_id: A } as never, ctx as never);
  assert.equal(linha(banco, 'acoes_agente', Number(env.id)).classificado_por.fora_do_ar, 'negociador');
});

test('B12 (B2): dois lembretes de envelopes diferentes da mesma persona, em paralelo, abrem uma queda e publicam um aviso', async () => {
  const banco = new BancoFalso(UNICOS);
  const ids = await semear(banco, A);
  const bus = barramento();
  await conectar(banco, A, 'porteiro');
  const um = await entrada(banco, A, ids, bus);
  const dois = await entrada(banco, A, ids, bus);
  envelhecer(banco, um.id);
  envelhecer(banco, dois.id);
  // Segura cada transação depois de travar a linha da persona: a outra tem de esperar a trava (a corrida).
  const chave = `agentes_conta:${persona(banco, A, 'porteiro')!.id}`;
  let esperou = 0;
  banco.pausaNaTransacao = async (t) => {
    if (t !== 'agentes_conta:travada') return;
    await new Promise((ok) => setTimeout(ok, 20));
    esperou = Math.max(esperou, banco.esperando(chave));
  };
  await Promise.all([
    reagir.agente_parado({ payload: { acao_id: um.id }, conta_id: A } as never, um.ctx as never),
    reagir.agente_parado({ payload: { acao_id: dois.id }, conta_id: A } as never, dois.ctx as never),
  ]);
  banco.pausaNaTransacao = null;
  assert.equal(esperou, 1, 'a segunda transação esperou a trava da linha da persona');
  assert.deepEqual([linha(banco, 'acoes_agente', um.id).estado, linha(banco, 'acoes_agente', dois.id).estado], ['escalada', 'escalada']);
  assert.equal(bus.emitidos.filter((e) => e.tipo === 'agente_fora_do_ar').length, 1, 'um aviso por queda');
  assert.equal((persona(banco, A, 'porteiro')!.fora_do_ar as unknown[]).length, 1, 'uma queda aberta');
});

test('B12 (B2): o sinal da persona e a abertura da queda em paralelo: o fechamento não se perde nem a queda reabre', async () => {
  const banco = new BancoFalso(UNICOS);
  const ids = await semear(banco, A);
  const bus = barramento();
  await conectar(banco, A, 'porteiro');
  const um = await entrada(banco, A, ids, bus);
  envelhecer(banco, um.id);
  await reagir.agente_parado({ payload: { acao_id: um.id }, conta_id: A } as never, um.ctx as never);
  // Queda aberta. O sinal (fila do Porteiro) e um segundo lembrete correm juntos.
  const dois = await entrada(banco, A, ids, bus);
  assert.equal(linha(banco, 'acoes_agente', dois.id).estado, 'escalada', 'em queda, a entrada vai direto à regra');
  const tres = (await banco.dados(A).criar('acoes_agente', {
    versao: 1, chave_idempotencia: 'b12:tres', recebido_em: new Date().toISOString(), remetente: { papel: 'cliente' }, canal: 'portal_cliente', agente: 'app', titulo: 'x',
    sensibilidade: [], tipo_acao: 'responder', estado: 'a_classificar', refs: {}, classificado_por: { nivel: 'regra', se_parar: { estado: 'escalada' }, espera_desde: new Date(Date.now() - PRAZO_AGENTE_MS).toISOString() },
  })) as Record<string, any>;
  banco.pausaNaTransacao = async (t) => {
    if (t === 'agentes_conta:travada') await new Promise((ok) => setTimeout(ok, 20));
  };
  await Promise.all([
    comServidor(rotas, ator(51, A, ['porteiro'], bus), banco, {}, async (chamar) => {
      assert.equal((await chamar('GET', '/agentes/porteiro/fila')).status, 200);
    }),
    reagir.agente_parado({ payload: { acao_id: tres.id }, conta_id: A } as never, um.ctx as never),
  ]);
  banco.pausaNaTransacao = null;
  const lista = persona(banco, A, 'porteiro')!.fora_do_ar as { de: string; ate: string | null }[];
  // Em qualquer ordem: a primeira queda fecha pelo sinal e nunca reabre; no máximo uma aberta (a nova).
  assert.ok(lista[0].ate, 'o fechamento da primeira queda não se perdeu');
  assert.ok(lista.filter((q) => q.ate === null).length <= 1);
  assert.equal(bus.emitidos.filter((e) => e.tipo === 'agente_fora_do_ar').length, lista.length, 'um aviso por queda aberta');
});

test('B12 (B3): o lembrete que não pôde ser agendado não deixa a entrada esperando: ela vem a você na hora, e nada sai ao cliente', async () => {
  const banco = new BancoFalso(UNICOS);
  const ids = await semear(banco, A);
  const bus = { ...barramento(), agendar: async () => { throw new Error('barramento fora'); } };
  await conectar(banco, A, 'porteiro');
  // Pelo listener (publicarEntradas): a entrada que esperaria o Porteiro vem pela regra.
  const { id } = await entrada(banco, A, ids, bus as never);
  let a = linha(banco, 'acoes_agente', id);
  assert.equal(a.estado, 'escalada');
  assert.equal(a.classificado_por.nivel, 'regra');
  assert.equal(a.classificado_por.sem_lembrete, 'porteiro');
  assert.match(a.por_que_parou, /Porteiro não foi acionado com prazo/);
  assert.ok(a.prazo_ate);
  assert.equal(bus.emitidos.filter((e) => e.tipo === 'agente_fora_do_ar').length, 0, 'sem lembrete não é queda');
  // Pela rota de classificação: a passagem ao Mensageiro sem lembrete vem a você na hora.
  const ok = barramento();
  const outra = await entrada(banco, A, ids, ok);
  assert.equal(linha(banco, 'acoes_agente', outra.id).estado, 'a_classificar');
  await comServidor(rotas, ator(51, A, ['porteiro'], bus as never), banco, {}, async (chamar) => {
    const r = await chamar('PATCH', `/agentes/envelopes/${outra.id}/classificacao`, CLASSIFICACAO);
    assert.equal(r.status, 200, JSON.stringify(r.corpo));
    assert.equal(r.corpo.estado, 'escalada');
  });
  a = linha(banco, 'acoes_agente', outra.id);
  assert.equal(a.estado, 'escalada');
  assert.equal(a.classificado_por.nivel, 'porteiro', 'a classificação do Porteiro fica');
  assert.equal(a.classificado_por.sem_lembrete, 'mensageiro');
  // Sem `eventos` na rota: o mesmo.
  const terceira = await entrada(banco, A, ids, ok);
  await comServidor(rotas, { usuario: 51, conta: A, papeis: ['porteiro'] }, banco, {}, async (chamar) => {
    assert.equal((await chamar('PATCH', `/agentes/envelopes/${terceira.id}/classificacao`, CLASSIFICACAO)).corpo.estado, 'escalada');
  });
  assert.equal(saidas(banco), 0, 'nada falou com o cliente');
});
