import { test } from 'node:test';
import assert from 'node:assert/strict';
import schema from '../schema.json';
import { rotas } from '../backend/rotas';
import { trilha } from '../comum/envelope';
import { CAMPOS_SIGILOSOS } from '../comum/negociacao';
import { BancoFalso, comServidor, type Ator, type Unico } from './apoio';

// R5-F1 (#453): as quatro leituras que a interface da rodada 5 pede. Só leitura, sem mudar esquema.

const EM_ANDAMENTO = (schema.tabelas.negociacoes.unicos as unknown[]).find((u) => !Array.isArray(u)) as Exclude<Unico, string>;
const UNICOS: Record<string, Unico[]> = { contatos: ['telefone'], etapas_funil: ['pipeline+nome'], playbook_funil: ['etapa_id+temperatura'], negociacoes: [EM_ANDAMENTO, 'codigo'], mandatos_negociacao: ['negociacao_id+versao'] };
const A: Ator = { usuario: 1, conta: 100, papeis: ['corretor'] };
const B: Ator = { usuario: 2, conta: 200, papeis: ['corretor'] };

const RECEBIDO = '2026-12-23T12:00:00.000Z';
const CRIADO = '2026-12-23T12:00:01.000Z';
const FEITO = '2026-12-23T12:05:00.000Z';

test('GET /contatos devolve o último contato de cada cliente', async () => {
  const banco = new BancoFalso(UNICOS);
  await comServidor(rotas, A, banco, {}, async (chamar) => {
    const c = (await chamar('POST', '/contatos', { nome: 'Ana', telefone: '61911110001' })).corpo;
    await banco.dados(100).atualizar('contatos', c.id, { ultimo_contato_em: RECEBIDO });
    const lista = await chamar('GET', '/contatos');
    assert.equal(lista.status, 200);
    assert.equal(lista.corpo.dados[0].ultimo_contato_em, RECEBIDO);
  });
});

test('GET /funil/quadro devolve o próximo passo do cliente de cada negócio, só da conta', async () => {
  const banco = new BancoFalso(UNICOS);
  let id = 0;
  await comServidor(rotas, A, banco, {}, async (chamar) => {
    const c = (await chamar('POST', '/contatos', { nome: 'Ana', telefone: '61911110002' })).corpo;
    id = (await chamar('POST', '/negocios', { contato_id: c.id })).corpo.id;
    let quadro = await chamar('GET', '/funil/quadro?pipeline=compra');
    assert.equal(quadro.corpo.negocios[0].proximo_passo_em, null, 'sem próximo passo, nulo');
    await banco.dados(100).atualizar('contatos', c.id, { proximo_passo_em: FEITO });
    quadro = await chamar('GET', '/funil/quadro?pipeline=compra');
    assert.equal(quadro.corpo.negocios.find((n: { id: number }) => n.id === id).proximo_passo_em, FEITO);
  });
  await comServidor(rotas, B, banco, {}, async (chamar) => {
    assert.deepEqual((await chamar('GET', '/funil/quadro?pipeline=compra')).corpo.negocios, []);
  });
});

test('GET /negociacoes devolve a validade da última proposta, igual ao detalhe, sem campo do mandato', async () => {
  const banco = new BancoFalso(UNICOS);
  const d = banco.dados(100);
  const contato = await d.criar('contatos', { nome: 'Ana', telefone: '+5561900000001' });
  const imovel = await d.criar('imoveis', { codigo: 'IM-0001', titulo: 'Apto', preco_c: 95_000_000 });
  const neg = async (codigo: string, negocio: number) => d.criar('negociacoes', { codigo, negocio_id: negocio, imovel_id: imovel.id, contato_id: contato.id, estado: 'ativa', conduzida_por: 'corretor', rodadas: 0 });
  const com = await neg('NG-0001', 11);
  const sem = await neg('NG-0002', 12);
  const vencida = await neg('NG-0003', 13);
  const mandato = await d.criar('mandatos_negociacao', { negociacao_id: com.id, versao: 1, preco_pedido_c: 95_000_000, alvo_c: 91_234_567, recuo_c: 87_654_321, batna_vendedor: 'segredo', validade: '2099-12-31' });
  await d.atualizar('negociacoes', com.id, { mandato_id: mandato.id });
  const proposta = (negociacao_id: number, validade_ate: string | null) => d.criar('propostas', { negociacao_id, direcao: 'vendedor', valor_c: 90_000_000, estado: 'enviada', validade_ate });
  await proposta(com.id, RECEBIDO);
  await proposta(com.id, FEITO);
  await proposta(vencida.id, FEITO);
  await proposta(vencida.id, null);
  await comServidor(rotas, A, banco, {}, async (chamar) => {
    const lista = await chamar('GET', '/negociacoes');
    assert.equal(lista.status, 200);
    const por = new Map<number, Record<string, unknown>>(lista.corpo.dados.map((n: { id: number }) => [n.id, n]));
    assert.equal(por.get(com.id)!.proposta_vale_ate, FEITO, 'a da proposta de maior id');
    assert.equal(por.get(sem.id)!.proposta_vale_ate, null);
    assert.equal(por.get(vencida.id)!.proposta_vale_ate, null, 'a última sem validade não herda a anterior');
    for (const n of [com.id, sem.id, vencida.id]) {
      assert.equal(por.get(n)!.proposta_vale_ate, (await chamar('GET', `/negociacoes/${n}`)).corpo.resumo.proposta_vale_ate);
    }
    const texto = JSON.stringify(lista.corpo);
    for (const campo of CAMPOS_SIGILOSOS) assert.ok(!texto.includes(`"${campo}"`), campo);
    assert.ok(!texto.includes('91234567') && !texto.includes('87654321') && !texto.includes('segredo'));
  });
});

test('trilha: a hora de cada passo é a que o envelope guarda; sem hora guardada, o passo sai sem `em`', () => {
  const base = { canal: 'formulario', recebido_em: RECEBIDO, criado_em: new Date(CRIADO), feito_em: null };
  assert.deepEqual(
    trilha({ ...base, tipo_acao: 'responder', estado: 'escalada', agente: 'app', classificado_por: { nivel: 'regra' } }, 'Fernanda').map((p) => [p.quem, p.em]),
    [['cliente', RECEBIDO], ['regra', CRIADO], ['voce', CRIADO]],
  );
  assert.deepEqual(
    trilha({ ...base, tipo_acao: 'cadastrar', estado: 'executada', agente: 'app', feito_em: FEITO, classificado_por: { nivel: 'regra' } }, 'Fernanda').map((p) => [p.quem, p.em]),
    [['cliente', RECEBIDO], ['app', FEITO], ['regra', CRIADO]],
  );
  // Agente parado: a regra trouxe a você depois; essa hora não fica guardada.
  for (const marca of [{ fora_do_ar: 'porteiro' }, { sem_lembrete: 'porteiro' }, { limite_dia: 'porteiro' }]) {
    const t = trilha({ ...base, tipo_acao: 'responder', estado: 'escalada', agente: 'app', classificado_por: { nivel: 'regra', ...marca } }, 'Fernanda');
    assert.deepEqual(t.map((p) => p.em), [RECEBIDO, ...t.slice(1).map(() => undefined)]);
  }
  // Agentes: a hora da leitura não fica guardada; a resposta que saiu sozinha usa `feito_em`.
  const agentes = trilha({ ...base, tipo_acao: 'responder', estado: 'executada', agente: 'mensageiro', feito_em: FEITO, classificado_por: { nivel: 'porteiro' } }, 'Fernanda');
  assert.deepEqual(agentes.map((p) => [p.quem, p.em]), [['cliente', RECEBIDO], ['porteiro', undefined], ['mensageiro', FEITO]]);
  const horas = (mais: object) => trilha({ ...base, tipo_acao: 'responder', estado: 'escalada', agente: 'app', ...mais }, 'Fernanda').map((p) => [p.quem, p.em]);
  assert.deepEqual(horas({ classificado_por: { nivel: 'rotina' } }), [['rotina', RECEBIDO], ['voce', CRIADO]]);
  assert.deepEqual(horas({ agente: 'negociador', classificado_por: { nivel: 'regra' } }), [['cliente', RECEBIDO], ['regra', undefined], ['negociador', undefined], ['voce', undefined]]);
  assert.deepEqual(horas({ agente: 'mensageiro', classificado_por: { nivel: 'porteiro', discordancia: 'agendar' } }), [['cliente', RECEBIDO], ['porteiro', undefined], ['mensageiro', undefined], ['mensageiro', undefined], ['voce', undefined]]);
});

test('GET /para-voce e /para-voce/:id devolvem `em` na trilha, só da conta', async () => {
  const banco = new BancoFalso(UNICOS);
  const a = await banco.dados(100).criar('acoes_agente', {
    versao: 1, chave_idempotencia: 'x:1', recebido_em: RECEBIDO, canal: 'formulario', tipo_acao: 'responder', urgencia: 'hoje',
    agente: 'app', estado: 'escalada', titulo: 'Responder', classificado_por: { nivel: 'regra' },
  });
  await comServidor(rotas, A, banco, {}, async (chamar) => {
    const lista = await chamar('GET', '/para-voce');
    assert.equal(lista.status, 200);
    const t = lista.corpo.decisoes.itens[0].trilha;
    assert.equal(t[0].em, RECEBIDO);
    assert.equal(t.at(-1).em, new Date(a.criado_em).toISOString());
    assert.deepEqual((await chamar('GET', `/para-voce/${a.id}`)).corpo.trilha, t);
  });
  await comServidor(rotas, B, banco, {}, async (chamar) => {
    assert.equal((await chamar('GET', `/para-voce/${a.id}`)).status, 404);
  });
});
