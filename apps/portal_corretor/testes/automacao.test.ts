import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rotas, rotinas, reagir } from '../backend/rotas';
import { CONFIGURACOES_PADRAO } from '../comum/conta';
import {
  chaveLeadNovo,
  chaveNegocio,
  chaveProposta,
  chaveSemResposta,
  LIMITE_POR_CONTA,
  linhaDoDisparo,
  regraAtiva,
  regraDoCatalogo,
  textoDaRegra,
  REGRAS,
  validarAlteracaoRegra,
} from '../comum/automacao';
import { BancoFalso, comServidor, type Ator, type Unico } from './apoio';

// Regras prontas de automação (#284, M3). O único de `atividades` vale também para as linhas removidas
// (índice total, sem `onde`): é ele que impede a tarefa apagada de voltar.
const UNICOS: Record<string, Unico[]> = {
  contatos: ['telefone'],
  etapas_funil: ['pipeline+nome'],
  origens: ['canal+campanha'],
  regras_automacao: ['chave'],
  configuracoes_conta: ['chave'],
  atividades: [{ colunas: ['regra_chave', 'regra_alvo'], onde: [] }],
};
const A: Ator = { usuario: 1, conta: 100, papeis: ['corretor'] };
const B: Ator = { usuario: 2, conta: 200, papeis: ['corretor'] };
const DIA = 86400e3;
const atras = (dias: number) => new Date(Date.now() - dias * DIA).toISOString();

function notificacoesFalsas() {
  const enviadas: { usuario: number; mensagem: string; rota?: string; tipo?: string; payload?: unknown }[] = [];
  return { enviadas, notificar: async (usuario: number, mensagem: string, o?: { rota?: string; tipo?: string; payload?: unknown }) => (enviadas.push({ usuario, mensagem, rota: o?.rota, tipo: o?.tipo, payload: o?.payload }), { ok: true }) };
}

function barramento() {
  const emitidos: { tipo: string; payload: any; conta?: number }[] = [];
  return { emitidos, publicar: async (tipo: string, payload: any, o?: { conta_id?: number }) => (emitidos.push({ tipo, payload, conta: o?.conta_id }), { ok: true }) };
}

const tarefas = (banco: BancoFalso, conta: number, regra?: string) => banco.linhas('atividades').filter((a) => a.conta_id === conta && a.regra_chave && (!regra || a.regra_chave === regra));

/** Um contato com negócio aberto na conta, calado desde `ultimo` (ISO). */
async function contatoComNegocio(banco: BancoFalso, conta: number, nome: string, ultimo: string | null, telefone?: string) {
  const d = banco.dados(conta);
  const etapa = banco.linhas('etapas_funil').find((e) => e.conta_id === conta && e.tipo === 'aberta') ?? (await d.criar('etapas_funil', { pipeline: 'compra', nome: 'Novo', tipo: 'aberta', ordem: 1, ativa: true, probabilidade: 0.1 }));
  const c = await d.criar('contatos', { nome, telefone: telefone ?? null, papeis: 'comprador', responsavel_id: conta === 100 ? 1 : 2, ultimo_contato_em: ultimo });
  const n = await d.criar('negocios', { contato_id: c.id, titulo: `Compra — ${nome}`, pipeline: 'compra', etapa_id: etapa.id, etapa_desde: atras(10), responsavel_id: conta === 100 ? 1 : 2 });
  return { contato: c, negocio: n, etapa };
}

// ---------- Puro ----------

test('catálogo: cinco regras, 1 a 4 ligadas e 5 desligada por padrão, com as faixas da issue', () => {
  assert.deepEqual(REGRAS.map((r) => r.chave), ['lead_novo', 'sem_resposta', 'visita_lembrete', 'proposta_vencendo', 'pos_venda']);
  assert.deepEqual(REGRAS.map((r) => r.padrao_ativa), [true, true, true, true, false]);
  assert.deepEqual(REGRAS.map((r) => [r.padrao_dias, r.dias_min, r.dias_max]), [[null, null, null], [3, 1, 30], [24, 1, 168], [1, 1, 7], [3, 0, 30]]);
  // Linha ausente = padrão; linha gravada manda.
  assert.deepEqual(regraAtiva([], null, 'sem_resposta'), { ativa: true, dias: 3 });
  assert.deepEqual(regraAtiva([], null, 'pos_venda'), { ativa: false, dias: 3 });
  assert.deepEqual(regraAtiva([{ chave: 'pos_venda', ativa: true, dias: 0 }], null, 'pos_venda'), { ativa: true, dias: 0 });
  // A visita marcada lê o lembrete da conta: 0 desliga.
  assert.deepEqual(regraAtiva([], { lembrete_visita_horas: 48 }, 'visita_lembrete'), { ativa: true, dias: 48 });
  assert.deepEqual(regraAtiva([{ chave: 'visita_lembrete', ativa: true, dias: 5 }], { lembrete_visita_horas: 0 }, 'visita_lembrete'), { ativa: false, dias: 24 });
  assert.deepEqual(regraAtiva([], null, 'visita_lembrete'), { ativa: true, dias: 24 });
});

test('o texto da regra no Início cita o nome do catálogo', () => {
  assert.equal(textoDaRegra('lead_novo', null), 'Regra pronta “Cliente novo”: chegou um pedido pela sua página.');
});

test('validação do PUT: faixa por regra, booleano, regra sem número', () => {
  const sem = regraDoCatalogo('sem_resposta')!;
  assert.deepEqual(validarAlteracaoRegra(sem, { ativa: false, dias: 30 }), { ok: true, dados: { ativa: false, dias: 30 } });
  assert.equal(validarAlteracaoRegra(sem, { dias: 31 }).ok, false);
  assert.equal(validarAlteracaoRegra(sem, { dias: 0 }).ok, false);
  assert.equal(validarAlteracaoRegra(sem, { dias: 2.5 }).ok, false);
  assert.equal(validarAlteracaoRegra(sem, { ativa: 'sim' }).ok, false);
  assert.equal(validarAlteracaoRegra(sem, {}).ok, false);
  assert.equal(validarAlteracaoRegra(regraDoCatalogo('lead_novo')!, { dias: 3 }).ok, false, 'lead novo não tem número');
  assert.equal(validarAlteracaoRegra(regraDoCatalogo('pos_venda')!, { dias: 0 }).ok, true, 'pós-venda aceita 0 dia');
  assert.equal(validarAlteracaoRegra(regraDoCatalogo('proposta_vencendo')!, { dias: 8 }).ok, false);
  assert.equal(validarAlteracaoRegra(regraDoCatalogo('visita_lembrete')!, { dias: 168 }).ok, true);
  assert.equal(regraDoCatalogo('outra'), null);
});

test('chaves de idempotência: uma por pedido, por período de silêncio, por proposta e por negócio', () => {
  assert.equal(chaveLeadNovo(7, 99), 'contato:7:99');
  assert.equal(chaveSemResposta(7, '2026-11-30T15:00:00.000Z', '2026-01-01T00:00:00.000Z'), 'contato:7:2026-11-30');
  assert.equal(chaveSemResposta(7, null, new Date('2026-01-02T10:00:00.000Z')), 'contato:7:2026-01-02', 'sem último contato, o cadastro');
  assert.notEqual(chaveSemResposta(7, '2026-11-30T15:00:00Z', null), chaveSemResposta(7, '2026-12-02T15:00:00Z', null), 'outro período de silêncio, outra chave');
  assert.equal(chaveProposta(3), 'proposta:3');
  assert.equal(chaveNegocio(4), 'negocio:4');
  assert.ok(chaveLeadNovo(1, 'x'.repeat(200)).length <= 80);
  assert.equal(linhaDoDisparo(null, 0), 'Ainda não disparou');
  assert.match(linhaDoDisparo(new Date().toISOString(), 14), /^Último disparo: hoje, .* · 14 nos últimos 30 dias$/);
});

// ---------- Regra 1: lead novo ----------

test('lead novo: contato novo ganha 1 tarefa e 1 aviso; reentrega não duplica; existente ganha 1; desligada, nenhuma', async () => {
  const banco = new BancoFalso(UNICOS);
  banco.linhas('perfis_corretor').push({ id: 9001, conta_id: 100, usuario_id: 1, ativo: true } as any);
  const notificacoes = notificacoesFalsas();
  const ctx = { ...banco.ctxSistema([{ id: 100, nome: 'A' }, { id: 200, nome: 'B' }]), notificacoes };
  const evento = { id: 501, payload: { nome: 'Ana Souza', telefone: '+5561999991111', email: null, mensagem: 'Quero visitar', imovel_codigo: null, origem: 'pagina', responsavel_id: 1 }, conta_id: 100 };
  await reagir.lead_recebido(evento, ctx);
  const ana = banco.linhas('contatos').find((c) => c.conta_id === 100)!;
  assert.equal(tarefas(banco, 100, 'lead_novo').length, 1);
  const t = tarefas(banco, 100, 'lead_novo')[0];
  assert.deepEqual([t.titulo, t.tipo, t.status, t.contato_id, t.responsavel_id, t.regra_alvo], ['Responder Ana Souza', 'tarefa', 'pendente', ana.id, 1, `contato:${ana.id}:501`]);
  assert.equal(notificacoes.enviadas.length, 1);
  assert.deepEqual([notificacoes.enviadas[0].usuario, notificacoes.enviadas[0].rota], [1, '?aba=hoje']);
  assert.equal(notificacoes.enviadas[0].tipo, 'lead_novo', 'notificação direta tipada (SDK 110)');
  assert.deepEqual(notificacoes.enviadas[0].payload, { tarefa_id: t.id }, 'payload só com o id da tarefa criada');
  // Reentrega do mesmo evento (at-least-once): nada novo, nem aviso.
  await reagir.lead_recebido(evento, ctx);
  assert.equal(tarefas(banco, 100, 'lead_novo').length, 1);
  assert.equal(notificacoes.enviadas.length, 1);
  // O mesmo contato pede de novo (outro pedido): UMA tarefa, a do pedido (não a regra + a antiga).
  await reagir.lead_recebido({ ...evento, id: 502, payload: { ...evento.payload, mensagem: 'Outra dúvida' } }, ctx);
  const doContato = banco.linhas('atividades').filter((a) => a.contato_id === ana.id && a.tipo === 'tarefa');
  assert.equal(doContato.length, 2, 'uma por pedido');
  assert.equal(doContato[1].regra_chave, 'lead_novo');
  assert.match(doContato[1].titulo, /^Novo pedido pela página/);
  assert.equal(notificacoes.enviadas.length, 2);
  // Regra desligada (pela rota da conta A): nenhum lead cria tarefa nem aviso.
  await comServidor(rotas, A, banco, {}, async (chamar) => {
    assert.equal((await chamar('PUT', '/automacoes/lead_novo', { ativa: false })).status, 200);
  });
  await reagir.lead_recebido({ ...evento, id: 503, payload: { ...evento.payload, nome: 'Bia', telefone: '+5561988882222' } }, ctx);
  await reagir.lead_recebido({ ...evento, id: 504, payload: { ...evento.payload, mensagem: 'Terceira' } }, ctx);
  assert.ok(banco.linhas('contatos').some((c) => c.nome === 'Bia'), 'o lead entra; só a tarefa não');
  assert.equal(banco.linhas('atividades').filter((a) => a.conta_id === 100 && a.tipo === 'tarefa').length, 2);
  assert.equal(notificacoes.enviadas.length, 2);
});

test('lead novo: contato existente com responsável fora da conta ativa avisa o corretor ativo, nunca o responsável gravado', async () => {
  const banco = new BancoFalso(UNICOS);
  // Usuário 1 é corretor ativo da conta 100; o 7 teve perfil aqui e foi desativado (e tem a app por outra conta, a 200);
  // o 8 nunca teve perfil na conta 100.
  banco.linhas('perfis_corretor').push(
    { id: 9001, conta_id: 100, usuario_id: 1, ativo: true } as any,
    { id: 9002, conta_id: 100, usuario_id: 7, ativo: false } as any,
    { id: 9003, conta_id: 200, usuario_id: 7, ativo: true } as any,
  );
  const notificacoes = notificacoesFalsas();
  const ctx = { ...banco.ctxSistema([{ id: 100, nome: 'A' }, { id: 200, nome: 'B' }]), notificacoes };
  const d = banco.dados(100);
  await d.criar('contatos', { nome: 'Caio Lima', telefone: '+5561977770001', papeis: 'comprador', responsavel_id: 7 });
  await d.criar('contatos', { nome: 'Dora Reis', telefone: '+5561977770002', papeis: 'comprador', responsavel_id: 8 });
  const base = { email: null, mensagem: 'Quero visitar', imovel_codigo: null, origem: 'pagina', responsavel_id: 1 };
  await reagir.lead_recebido({ id: 601, payload: { ...base, nome: 'Caio Lima', telefone: '+5561977770001' }, conta_id: 100 }, ctx);
  await reagir.lead_recebido({ id: 602, payload: { ...base, nome: 'Dora Reis', telefone: '+5561977770002' }, conta_id: 100 }, ctx);
  assert.equal(tarefas(banco, 100, 'lead_novo').length, 2, 'a tarefa nasce como antes');
  assert.deepEqual(notificacoes.enviadas.map((n) => n.usuario), [1, 1], 'o aviso vai ao corretor ativo da conta');
  assert.ok(!notificacoes.enviadas.some((n) => n.usuario === 7 || n.usuario === 8), 'quem não é corretor ativo da conta não recebe o nome do lead');
  // Sem nenhum corretor ativo na conta: a tarefa nasce, mas ninguém é avisado.
  banco.linhas('perfis_corretor').find((p) => p.id === 9001)!.ativo = false;
  await reagir.lead_recebido({ id: 603, payload: { ...base, nome: 'Caio Lima', telefone: '+5561977770001', mensagem: 'Outra' }, conta_id: 100 }, ctx);
  assert.equal(tarefas(banco, 100, 'lead_novo').length, 3);
  assert.equal(notificacoes.enviadas.length, 2);
});

// ---------- Regras 2 e 4: a rotina diária ----------

test('rotina regras_diarias: sem resposta uma vez por período, proposta que vence uma vez, nada sem validade', async () => {
  const banco = new BancoFalso(UNICOS);
  const bus = barramento();
  const ctx = { ...banco.ctxSistema([{ id: 100, nome: 'A' }, { id: 200, nome: 'B' }]), eventos: bus };
  const calado = await contatoComNegocio(banco, 100, 'Roberto Lima', atras(5), '61900000001');
  await contatoComNegocio(banco, 100, 'Recente', atras(1), '61900000002');
  // Nunca houve contato: conta o cadastro (aqui, hoje: não entra).
  await contatoComNegocio(banco, 100, 'Novo', null, '61900000003');
  // Conta B com o mesmo cenário: a tarefa nasce na conta dela, nunca na de A.
  await contatoComNegocio(banco, 200, 'Cliente de B', atras(10), '61900000009');

  const r1 = await rotinas.regras_diarias(ctx);
  assert.equal(r1.ok, true, JSON.stringify(r1));
  assert.deepEqual(tarefas(banco, 100, 'sem_resposta').map((t) => [t.titulo, t.contato_id, t.negocio_id]), [['Retomar contato com Roberto Lima', calado.contato.id, calado.negocio.id]]);
  assert.deepEqual(tarefas(banco, 200, 'sem_resposta').map((t) => t.titulo), ['Retomar contato com Cliente de B']);
  // Segunda vez seguida: nada novo.
  const r2 = await rotinas.regras_diarias(ctx);
  assert.equal(r2.resultado.criadas, 0);
  assert.equal(tarefas(banco, 100, 'sem_resposta').length, 1);
  // Tarefa apagada não volta.
  await comServidor(rotas, A, banco, {}, async (chamar) => {
    assert.equal((await chamar('PATCH', `/atividades/${tarefas(banco, 100, 'sem_resposta')[0].id}/remover`)).status, 200);
  });
  const r3 = await rotinas.regras_diarias(ctx);
  assert.equal(r3.ok, true, JSON.stringify(r3));
  assert.equal(r3.resultado.criadas, 0, 'a removida segura a chave: nada novo nesta execução');
  assert.equal(tarefas(banco, 100, 'sem_resposta').length, 1, 'a removida segura a chave');
  // O corretor falou com ele; depois ele sumiu de novo: outro período, outra tarefa.
  banco.linhas('contatos').find((c) => c.id === calado.contato.id)!.ultimo_contato_em = atras(4);
  await rotinas.regras_diarias(ctx);
  assert.equal(tarefas(banco, 100, 'sem_resposta').length, 2);
  // Regra com N maior (10 dias): os 4 dias de silêncio não contam.
  banco.linhas('contatos').find((c) => c.id === calado.contato.id)!.ultimo_contato_em = atras(6);
  await comServidor(rotas, A, banco, {}, async (chamar) => {
    assert.equal((await chamar('PUT', '/automacoes/sem_resposta', { dias: 10 })).corpo.dias, 10);
  });
  await rotinas.regras_diarias(ctx);
  assert.equal(tarefas(banco, 100, 'sem_resposta').length, 2);

  // Proposta que vence: validade amanhã → tarefa e evento, uma vez; sem validade, nada; encerrada, nada.
  const d = banco.dados(100);
  const imovel = await d.criar('imoveis', { codigo: 'AP-1', titulo: 'Apto' });
  const neg = await d.criar('negociacoes', { codigo: 'N-1', negocio_id: calado.negocio.id, imovel_id: imovel.id, contato_id: calado.contato.id, estado: 'ativa' });
  const vence = await d.criar('propostas', { negociacao_id: neg.id, rodada: 1, direcao: 'comprador', autor_tipo: 'cliente', valor_c: 100_000_00, estado: 'registrada', validade_ate: new Date(Date.now() + 20 * 3600e3).toISOString() });
  await d.criar('propostas', { negociacao_id: neg.id, rodada: 2, direcao: 'vendedor', autor_tipo: 'corretor', valor_c: 110_000_00, estado: 'enviada', validade_ate: null });
  await d.criar('propostas', { negociacao_id: neg.id, rodada: 3, direcao: 'vendedor', autor_tipo: 'corretor', valor_c: 110_000_00, estado: 'enviada', validade_ate: new Date(Date.now() + 5 * DIA).toISOString() });
  const encerrada = await d.criar('negociacoes', { codigo: 'N-2', negocio_id: calado.negocio.id, imovel_id: imovel.id, contato_id: calado.contato.id, estado: 'perdida' });
  await d.criar('propostas', { negociacao_id: encerrada.id, rodada: 1, direcao: 'comprador', autor_tipo: 'cliente', valor_c: 100_000_00, estado: 'registrada', validade_ate: new Date(Date.now() + 3600e3).toISOString() });
  bus.emitidos.length = 0;
  await rotinas.regras_diarias(ctx);
  await rotinas.regras_diarias(ctx);
  assert.deepEqual(tarefas(banco, 100, 'proposta_vencendo').map((t) => [t.regra_alvo, t.contato_id]), [[`proposta:${vence.id}`, calado.contato.id]]);
  assert.match(tarefas(banco, 100, 'proposta_vencendo')[0].titulo, /^Proposta de Roberto Lima vence \d{2}\/\d{2}$/);
  // B8: a tarefa nova também publica `entrada_recebida` (o envelope); aqui conta só o aviso da proposta.
  const avisos = bus.emitidos.filter((e) => e.tipo !== 'entrada_recebida');
  assert.deepEqual(avisos.map((e) => [e.tipo, e.payload.proposta_id, e.payload.negociacao_id, e.conta]), [['proposta_vencendo', vence.id, neg.id, 100]]);
  assert.deepEqual(Object.keys(avisos[0].payload).sort(), ['negociacao_id', 'proposta_id', 'quando'], 'só ids e a data');
  // Desligada: nada novo.
  await d.criar('propostas', { negociacao_id: neg.id, rodada: 4, direcao: 'comprador', autor_tipo: 'cliente', valor_c: 100_000_00, estado: 'registrada', validade_ate: new Date(Date.now() + 3600e3).toISOString() });
  await comServidor(rotas, A, banco, {}, async (chamar) => {
    await chamar('PUT', '/automacoes/proposta_vencendo', { ativa: false });
  });
  await rotinas.regras_diarias(ctx);
  assert.equal(tarefas(banco, 100, 'proposta_vencendo').length, 1);
});

test('rotina regras_diarias: limite de 200 tarefas por conta e falha de uma conta não impede as outras', async () => {
  const banco = new BancoFalso(UNICOS);
  for (let i = 0; i < LIMITE_POR_CONTA + 5; i++) await contatoComNegocio(banco, 100, `Cliente ${i}`, atras(5 + (i % 3)), `6190${String(i).padStart(7, '0')}`);
  await contatoComNegocio(banco, 200, 'Cliente de B', atras(10), '61999990000');
  const base = banco.ctxSistema([{ id: 100, nome: 'A' }, { id: 200, nome: 'B' }]);
  const original = base.dados.comConta;
  let quebrar = true;
  base.dados.comConta = (id: number, fn: (trx: any) => Promise<unknown>) => (id === 200 && quebrar ? Promise.reject(new Error('conta fora do ar')) : original(id, fn));
  const r = await rotinas.regras_diarias(base);
  assert.equal(r.ok, false);
  assert.match((r as { erro?: string }).erro ?? '', /conta 200: conta fora do ar/);
  assert.equal(tarefas(banco, 100, 'sem_resposta').length, LIMITE_POR_CONTA, 'o teto do dia');
  assert.equal(r.resultado.adiadas, 5);
  quebrar = false;
  const r2 = await rotinas.regras_diarias(base);
  assert.equal(r2.ok, true);
  assert.equal(tarefas(banco, 100, 'sem_resposta').length, LIMITE_POR_CONTA + 5, 'o resto entra no dia seguinte');
  assert.equal(tarefas(banco, 200, 'sem_resposta').length, 1);
});

// ---------- Regra 5: pós-venda ----------

test('pós-venda: desligada por padrão; ligada, tarefa em ganho + N dias, uma só mesmo reentregue', async () => {
  const banco = new BancoFalso(UNICOS);
  const ctx = banco.ctxSistema([{ id: 100, nome: 'A' }]);
  const { contato, negocio } = await contatoComNegocio(banco, 100, 'Carla', atras(1));
  const ganho = new Date(Date.now() - 3600e3).toISOString();
  banco.linhas('negocios').find((n) => n.id === negocio.id)!.ganho_em = ganho;
  const evento = { payload: { negocio_id: negocio.id, contato_id: contato.id }, conta_id: 100 };
  await reagir.negocio_ganho(evento, ctx);
  assert.equal(tarefas(banco, 100, 'pos_venda').length, 0, 'desligada por padrão (#288)');
  await comServidor(rotas, A, banco, {}, async (chamar) => {
    const r = await chamar('PUT', '/automacoes/pos_venda', { ativa: true, dias: 5 });
    assert.deepEqual([r.status, r.corpo.ativa, r.corpo.dias], [200, true, 5]);
  });
  await reagir.negocio_ganho(evento, ctx);
  await reagir.negocio_ganho(evento, ctx);
  const t = tarefas(banco, 100, 'pos_venda');
  assert.equal(t.length, 1);
  assert.deepEqual([t[0].titulo, t[0].regra_alvo, t[0].negocio_id], ['Pedir indicação e depoimento a Carla', `negocio:${negocio.id}`, negocio.id]);
  assert.equal(Date.parse(t[0].quando) - Date.parse(ganho), 5 * DIA);
  // Evento de outra conta com o id do negócio de A: nada (a leitura filtra a conta do evento).
  await assert.rejects(reagir.negocio_ganho({ ...evento, conta_id: 200 }, ctx), { codigo: 'CONTA_INVALIDA' });
  assert.equal(tarefas(banco, 100, 'pos_venda').length, 1);
});

// ---------- Rotas ----------

test('rotas GET/PUT /automacoes: padrões, faixas, 404, 422 e a visita marcada no lembrete da conta', async () => {
  const banco = new BancoFalso(UNICOS);
  await comServidor(rotas, A, banco, {}, async (chamar) => {
    const g = await chamar('GET', '/automacoes');
    assert.equal(g.status, 200);
    assert.deepEqual(g.corpo.regras.map((r: any) => [r.chave, r.ativa, r.dias]), [['lead_novo', true, null], ['sem_resposta', true, 3], ['visita_lembrete', true, 24], ['proposta_vencendo', true, 1], ['pos_venda', false, 3]]);
    assert.deepEqual(g.corpo.regras.map((r: any) => r.ultimo_disparo_em), [null, null, null, null, null]);
    assert.equal(banco.linhas('regras_automacao').length, 0, 'GET não grava');
    assert.equal((await chamar('PUT', '/automacoes/inventada', { ativa: true })).status, 404);
    const fora = await chamar('PUT', '/automacoes/sem_resposta', { dias: 31 });
    assert.deepEqual([fora.status, fora.corpo.codigo], [422, 'DADOS_INVALIDOS']);
    assert.equal((await chamar('PUT', '/automacoes/proposta_vencendo', { dias: 0 })).status, 422);
    // Só `dias`: a regra continua ligada.
    const s = await chamar('PUT', '/automacoes/sem_resposta', { dias: 7 });
    assert.deepEqual([s.status, s.corpo.ativa, s.corpo.dias], [200, true, 7]);
    // Visita marcada: grava o lembrete da conta sem perder os outros prazos.
    await chamar('PUT', '/conta/configuracoes', { ...CONFIGURACOES_PADRAO, dias_cliente_parado: 9 });
    const v = await chamar('PUT', '/automacoes/visita_lembrete', { dias: 48 });
    assert.deepEqual([v.status, v.corpo.ativa, v.corpo.dias, v.corpo.unidade], [200, true, 48, 'horas']);
    const config = () => banco.linhas('configuracoes_conta').find((c) => c.conta_id === 100)!;
    assert.deepEqual([config().lembrete_visita_horas, config().dias_cliente_parado], [48, 9]);
    assert.equal((await chamar('PUT', '/automacoes/visita_lembrete', { ativa: false })).corpo.ativa, false);
    assert.deepEqual([config().lembrete_visita_horas, config().dias_cliente_parado], [0, 9], '0 desliga');
    assert.equal((await chamar('PUT', '/automacoes/visita_lembrete', { ativa: true })).corpo.dias, 24, 'religada volta ao padrão');
    assert.equal(banco.linhas('regras_automacao').filter((r) => r.chave === 'visita_lembrete').length, 0, 'sem linha própria para a visita');
  });
  // Quem não é corretor não chega às regras.
  await comServidor(rotas, { usuario: 9, conta: 100, papeis: ['negociador'] }, banco, {}, async (chamar) => {
    assert.equal((await chamar('GET', '/automacoes')).status, 403);
  });
});

test('isolamento (spec 4.5): B não lê nem muda as regras e tarefas de A', async () => {
  const banco = new BancoFalso(UNICOS);
  await comServidor(rotas, A, banco, {}, async (chamar) => {
    await chamar('PUT', '/automacoes/sem_resposta', { ativa: false });
  });
  const { contato } = await contatoComNegocio(banco, 100, 'Ana de A', atras(9), '61911112222');
  await banco.dados(100).criar('atividades', { tipo: 'tarefa', titulo: 'Retomar contato com Ana de A', contato_id: contato.id, responsavel_id: 1, quando: atras(1), status: 'pendente', regra_chave: 'lead_novo', regra_alvo: 'contato:1:x' });
  await comServidor(rotas, B, banco, {}, async (chamar) => {
    const g = await chamar('GET', '/automacoes');
    assert.equal(g.corpo.regras.find((r: any) => r.chave === 'sem_resposta').ativa, true, 'B vê o padrão, não a escolha de A');
    assert.equal(g.corpo.regras.find((r: any) => r.chave === 'lead_novo').ultimo_disparo_em, null, 'nem os disparos de A');
    await chamar('PUT', '/automacoes/sem_resposta', { ativa: true, dias: 2 });
    const tarefaDeA = banco.linhas('atividades').find((a) => a.conta_id === 100)!;
    assert.equal((await chamar('PATCH', `/atividades/${tarefaDeA.id}`, { status: 'feita' })).status, 404);
    assert.ok(!(await chamar('GET', '/inicio')).corpo.fila.some((i: any) => i.tipo === 'automacao'));
  });
  assert.deepEqual(banco.linhas('regras_automacao').map((r) => [r.conta_id, r.chave, r.ativa, r.dias]), [[100, 'sem_resposta', false, 3], [200, 'sem_resposta', true, 2]]);
  // A rotina respeita a escolha de cada conta: A desligou, então nada para Ana.
  await rotinas.regras_diarias(banco.ctxSistema([{ id: 100, nome: 'A' }, { id: 200, nome: 'B' }]));
  assert.equal(tarefas(banco, 100, 'sem_resposta').length, 0);
});

// ---------- Hoje ----------

test('Hoje: a tarefa automática vencida entra na fila com o selo da regra e sai ao concluir', async () => {
  const banco = new BancoFalso(UNICOS);
  const ctx = banco.ctxSistema([{ id: 100, nome: 'A' }]);
  await contatoComNegocio(banco, 100, 'Roberto Lima', atras(4), '61933334444');
  await rotinas.regras_diarias(ctx);
  // Uma tarefa automática para o futuro (pós-venda em 3 dias) ainda não aparece.
  await banco.dados(100).criar('atividades', { tipo: 'tarefa', titulo: 'Futura', responsavel_id: 1, quando: new Date(Date.now() + 3 * DIA).toISOString(), status: 'pendente', regra_chave: 'pos_venda', regra_alvo: 'negocio:999' });
  await comServidor(rotas, A, banco, {}, async (chamar) => {
    const fila = (await chamar('GET', '/inicio')).corpo.fila as any[];
    const auto = fila.filter((i) => i.tipo === 'automacao');
    assert.equal(auto.length, 1, JSON.stringify(fila));
    assert.deepEqual([auto[0].titulo, auto[0].regra_chave, auto[0].regra_selo], ['Retomar contato com Roberto Lima', 'sem_resposta', 'Sem resposta · 3 dias']);
    assert.match(auto[0].texto, /Regra pronta “Sem resposta”/);
    assert.ok(auto[0].atividade_id);
    assert.equal((await chamar('PATCH', `/atividades/${auto[0].atividade_id}`, { status: 'feita' })).status, 200);
    assert.ok(!((await chamar('GET', '/inicio')).corpo.fila as any[]).some((i) => i.tipo === 'automacao'), 'feita, sai da fila');
  });
});

// ---------- #319: validade no passado e o marcador de publicação do aviso ----------

test('registro de proposta (#319): validade no passado responde 422 e nada é gravado; futura, 201', async () => {
  const banco = new BancoFalso(UNICOS);
  const bus = barramento();
  const d = banco.dados(100);
  const contato = await d.criar('contatos', { nome: 'Ana', papeis: 'comprador', responsavel_id: 1 });
  const imovel = await d.criar('imoveis', { codigo: 'AP-1', titulo: 'Apto' });
  const neg = await d.criar('negociacoes', { codigo: 'N-1', imovel_id: imovel.id, contato_id: contato.id, estado: 'ativa' });
  await comServidor(rotas, { ...A, extras: { eventos: bus } }, banco, {}, async (chamar) => {
    for (const passada of ['2020-01-01T12:00:00Z', new Date(Date.now() - 60_000).toISOString()]) {
      const r = await chamar('POST', `/negociacoes/${neg.id}/propostas`, { direcao: 'comprador', valor_c: 100_000_00, validade_ate: passada });
      assert.equal(r.status, 422, passada);
      assert.equal(r.corpo.codigo, 'DADOS_INVALIDOS');
      assert.deepEqual(r.corpo.detalhes, ['A data de “Vale até” já passou. Escolha uma data futura ou deixe em branco.']);
    }
    assert.equal(banco.linhas('propostas').length, 0, 'nenhuma proposta vencida gravada');
    const ok = await chamar('POST', `/negociacoes/${neg.id}/propostas`, { direcao: 'comprador', valor_c: 100_000_00, validade_ate: new Date(Date.now() + DIA).toISOString() });
    assert.equal(ok.status, 201, JSON.stringify(ok.corpo));
    const sem = await chamar('POST', `/negociacoes/${neg.id}/propostas`, { direcao: 'comprador', valor_c: 101_000_00 });
    assert.equal(sem.status, 201, 'sem validade continua valendo');
  });
});

test('proposta que vence (#319): o aviso publicado grava o marcador e não sai de novo; a publicação que falhou fica sem marcador e a rotina tenta de novo', async () => {
  const banco = new BancoFalso(UNICOS);
  const emitidos: { tipo: string; payload: any }[] = [];
  let recusar = true;
  const eventos = { publicar: async (tipo: string, payload: any) => {
    if (recusar) throw new Error('barramento fora do ar');
    emitidos.push({ tipo, payload });
    return { ok: true };
  } };
  const ctx = { ...banco.ctxSistema([{ id: 100, nome: 'A' }]), eventos };
  const { contato, negocio } = await contatoComNegocio(banco, 100, 'Roberto Lima', atras(0), '61900000001');
  const d = banco.dados(100);
  const imovel = await d.criar('imoveis', { codigo: 'AP-1', titulo: 'Apto' });
  const neg = await d.criar('negociacoes', { codigo: 'N-1', negocio_id: negocio.id, imovel_id: imovel.id, contato_id: contato.id, estado: 'ativa' });
  const p = await d.criar('propostas', { negociacao_id: neg.id, rodada: 1, direcao: 'comprador', autor_tipo: 'cliente', valor_c: 100_000_00, estado: 'registrada', validade_ate: new Date(Date.now() + 20 * 3600e3).toISOString() });
  const marcador = () => banco.linhas('propostas').find((x) => x.id === p.id)!.aviso_vencimento_em ?? null;

  // 1) A publicação falha: a tarefa nasce, o marcador fica vazio e a falha aparece no resultado.
  const r1 = await rotinas.regras_diarias(ctx);
  assert.equal(r1.ok, false);
  assert.match((r1 as { erro?: string }).erro ?? '', /evento proposta_vencendo recusado \(proposta \d+\)/);
  assert.equal(tarefas(banco, 100, 'proposta_vencendo').length, 1);
  assert.equal(marcador(), null, 'aviso não publicado: sem marcador');
  assert.equal(emitidos.length, 0);

  // 2) A execução seguinte tenta de novo: o aviso sai, o marcador grava, a tarefa não se repete.
  recusar = false;
  const r2 = await rotinas.regras_diarias(ctx);
  assert.equal(r2.ok, true, JSON.stringify(r2));
  assert.equal(r2.resultado.avisos, 1);
  assert.equal(r2.resultado.criadas, 0);
  assert.deepEqual(emitidos.map((e) => [e.tipo, e.payload.proposta_id]), [['proposta_vencendo', p.id]]);
  assert.ok(marcador(), 'publicado: marcador gravado');
  assert.equal(tarefas(banco, 100, 'proposta_vencendo').length, 1);

  // 3) Com o marcador, o aviso não sai de novo.
  const r3 = await rotinas.regras_diarias(ctx);
  assert.equal(r3.ok, true);
  assert.equal(r3.resultado.avisos, 0);
  assert.equal(emitidos.length, 1, 'um aviso só');
  // Sem dado pessoal nem mandato no aviso: só ids e a data.
  assert.deepEqual(Object.keys(emitidos[0].payload).sort(), ['negociacao_id', 'proposta_id', 'quando']);
});

test('proposta que vence (B1): validade 23:59:59 de São Paulo (dia seguinte em UTC) leva `quando` no dia de São Paulo, o mesmo do título da tarefa', async () => {
  const banco = new BancoFalso(UNICOS);
  const emitidos: { tipo: string; payload: any }[] = [];
  const eventos = { publicar: async (tipo: string, payload: any) => { emitidos.push({ tipo, payload }); return { ok: true }; } };
  const ctx = { ...banco.ctxSistema([{ id: 100, nome: 'A' }]), eventos };
  const { contato, negocio } = await contatoComNegocio(banco, 100, 'Roberto Lima', atras(0), '61900000001');
  const d = banco.dados(100);
  const imovel = await d.criar('imoveis', { codigo: 'AP-1', titulo: 'Apto' });
  const neg = await d.criar('negociacoes', { codigo: 'N-1', negocio_id: negocio.id, imovel_id: imovel.id, contato_id: contato.id, estado: 'ativa' });
  // Próximo 02:59:59Z (= 23:59:59 em São Paulo do dia anterior): cai sempre dentro da janela de 1 dia da regra.
  const agora = Date.now();
  let instante = Date.UTC(new Date(agora).getUTCFullYear(), new Date(agora).getUTCMonth(), new Date(agora).getUTCDate(), 2, 59, 59);
  if (instante <= agora + 60e3) instante += 24 * 3600e3;
  const validade = new Date(instante).toISOString();
  const diaSp = new Date(instante).toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' });
  assert.notEqual(diaSp, validade.slice(0, 10), 'o cenário exige dia UTC diferente do dia em São Paulo');
  await d.criar('propostas', { negociacao_id: neg.id, rodada: 1, direcao: 'comprador', autor_tipo: 'cliente', valor_c: 100_000_00, estado: 'registrada', validade_ate: validade });

  const r = await rotinas.regras_diarias(ctx);
  assert.equal(r.ok, true, JSON.stringify(r));
  // B8: o envelope da tarefa publica `entrada_recebida`; aqui conta só o aviso da proposta.
  const avisos = emitidos.filter((e) => e.tipo !== 'entrada_recebida');
  assert.equal(avisos.length, 1);
  assert.equal(avisos[0].payload.quando, diaSp);
  const [ano, mes, dia] = diaSp.split('-');
  assert.match(String(tarefas(banco, 100, 'proposta_vencendo')[0].titulo), new RegExp(`vence ${dia}/${mes}$`));
  assert.ok(ano);
});

test('Visita marcada desligada (#319): as horas não se ajustam (422) e nada muda; ligada, ajustam', async () => {
  const banco = new BancoFalso(UNICOS);
  await comServidor(rotas, A, banco, {}, async (chamar) => {
    const off = await chamar('PUT', '/automacoes/visita_lembrete', { ativa: false });
    assert.equal(off.corpo.ativa, false);
    const r = await chamar('PUT', '/automacoes/visita_lembrete', { dias: 12 });
    assert.equal(r.status, 422);
    assert.match(r.corpo.detalhes.join(' '), /Ligue a regra Visita marcada/);
    assert.equal(banco.linhas('configuracoes_conta').find((c) => c.conta_id === 100)!.lembrete_visita_horas, 0, 'continua desligada');
    const on = await chamar('PUT', '/automacoes/visita_lembrete', { ativa: true, dias: 12 });
    assert.deepEqual([on.status, on.corpo.ativa, on.corpo.dias], [200, true, 12]);
  });
});
