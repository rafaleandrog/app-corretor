import { test } from 'node:test';
import assert from 'node:assert/strict';
import schema from '../schema.json';
import { rotas, reagir } from '../backend/rotas';
import { semear } from '../backend/semente';
import { DOCUMENTOS_PADRAO } from '../comum/documentos';
import { BancoFalso, comServidor, type Ator, type Unico } from './apoio';

// Cobertura complementar dos documentos do negócio (B7, #367): captação do "quero vender", semente de
// demonstração, token só de leitura, pipeline só na query e convivência com as configurações da conta.

const EM_ANDAMENTO = (schema.tabelas.negociacoes.unicos as unknown[]).find((u) => !Array.isArray(u)) as Exclude<Unico, string>;
const UNICOS: Record<string, Unico[]> = {
  contatos: ['telefone'], etapas_funil: ['pipeline+nome'], playbook_funil: ['etapa_id+temperatura'], imoveis: ['codigo'], visitas: ['atividade_id'],
  origens: ['canal+campanha'], negociacoes: [EM_ANDAMENTO, 'codigo'], mandatos_negociacao: ['negociacao_id+versao'], perfis_corretor: ['usuario_id'],
  perfil_conta: ['chave'], configuracoes_conta: ['chave'],
};
const A: Ator = { usuario: 1, conta: 100, papeis: ['corretor'] };
const semShell = {};

test('O5a: o "quero vender" abre a captação com a lista de venda e captação e marca documentos_preparados_em', async () => {
  const banco = new BancoFalso(UNICOS);
  banco.linhas('perfis_corretor').push({ id: 9401, conta_id: 100, usuario_id: 1, ativo: true } as any);
  const ctx = banco.ctxSistema([{ id: 100, nome: 'A' }]);
  const payload = { nome: 'Carlos', telefone: '+5561999990000', email: null, mensagem: null, imovel_codigo: null, origem: 'pagina', assunto: 'vender', imovel_tipo: 'casa', imovel_bairro: 'Lago Sul' };
  await reagir.lead_recebido({ id: 9402, payload, conta_id: 100 }, ctx);
  const captacao = banco.linhas('negocios').filter((n) => n.pipeline === 'venda_captacao');
  assert.equal(captacao.length, 1);
  assert.ok(captacao[0].documentos_preparados_em, 'marcador gravado');
  const docs = banco.linhas('documentos_negocio').filter((d) => d.negocio_id === captacao[0].id).sort((a, b) => a.ordem - b.ordem);
  assert.deepEqual(docs.map((d) => d.nome), [...DOCUMENTOS_PADRAO.venda_captacao]);
  assert.equal(docs.length, 5);
  assert.ok(docs.every((d) => d.origem === 'padrao' && d.conta_id === 100));
});

test('O5b: a demonstração deixa cada negócio criado com a lista e o marcador', async () => {
  const banco = new BancoFalso(UNICOS);
  // Como em demo.test.ts: o boot marca a conta principal antes de a rota semear o conjunto.
  await semear(banco.ctxSistema([{ id: 200, nome: 'Segundo Corretor (demo)' }, { id: 100, nome: 'Rafael Gualberto (demo)' }]));
  await comServidor(rotas, A, banco, semShell, async (chamar) => {
    assert.equal((await chamar('POST', '/demo/semear', {})).status, 201);
  });
  const negocios = banco.linhas('negocios').filter((n) => n.conta_id === 100);
  assert.ok(negocios.length >= 1);
  for (const n of negocios) {
    assert.ok(n.documentos_preparados_em, `negócio ${n.id} sem marcador`);
    const nomes = banco.linhas('documentos_negocio').filter((d) => d.negocio_id === n.id).map((d) => d.nome);
    assert.deepEqual(nomes, [...DOCUMENTOS_PADRAO[n.pipeline as 'compra' | 'venda_captacao']], `negócio ${n.id}`);
  }
});

test('O5c: token só de leitura lê negócio antigo sem criar documento nem marcar; a leitura normal dá a lista uma vez só', async () => {
  const banco = new BancoFalso(UNICOS);
  const antigo = await banco.dados(100).criar('negocios', { titulo: 'Antigo', pipeline: 'compra' });
  const somenteLeitura: Ator = {
    ...A,
    extras: {
      contexto: {
        usuario: { id: 1, nome: 'U1', tipo: 'nao_informado', natureza: 'nao_informado', avatar_url: null },
        nivelApp: 'escrita', rolesApp: ['corretor'], permissoesApps: {}, resolucao: 'escopado', contas: [100], contaEscrita: 100, tokenSomenteLeitura: true,
      },
    },
  };
  await comServidor(rotas, somenteLeitura, banco, semShell, async (chamar) => {
    const r = await chamar('GET', `/negocios/${antigo.id}/documentos`);
    assert.equal(r.status, 200);
    assert.equal(r.corpo.total, 0);
  });
  assert.equal(banco.linhas('documentos_negocio').length, 0);
  assert.ok(!banco.linhas('negocios').find((n) => n.id === antigo.id)!.documentos_preparados_em);
  await comServidor(rotas, A, banco, semShell, async (chamar) => {
    assert.equal((await chamar('GET', `/negocios/${antigo.id}/documentos`)).corpo.total, 5);
    assert.equal((await chamar('GET', `/negocios/${antigo.id}/documentos`)).corpo.total, 5);
  });
  assert.equal(banco.linhas('documentos_negocio').length, 5);
  assert.ok(banco.linhas('negocios').find((n) => n.id === antigo.id)!.documentos_preparados_em);
});

test('O5d: PUT com pipeline só na query e corpo só com itens grava a lista de venda e não mexe na de compra', async () => {
  const banco = new BancoFalso(UNICOS);
  await comServidor(rotas, A, banco, semShell, async (chamar) => {
    assert.equal((await chamar('PUT', '/ajustes/documentos-padrao?pipeline=compra', { itens: ['Só compra'] })).status, 200);
    const r = await chamar('PUT', '/ajustes/documentos-padrao?pipeline=venda_captacao', { itens: ['Só venda'] });
    assert.deepEqual([r.status, r.corpo.pipeline, r.corpo.itens], [200, 'venda_captacao', ['Só venda']]);
    assert.deepEqual((await chamar('GET', '/ajustes/documentos-padrao?pipeline=venda_captacao')).corpo.itens, ['Só venda']);
    assert.deepEqual((await chamar('GET', '/ajustes/documentos-padrao?pipeline=compra')).corpo.itens, ['Só compra']);
  });
});

test('O5e: gravar a lista padrão depois das configurações da conta mantém as configurações e GET /conta traz documentos_padrao', async () => {
  const banco = new BancoFalso(UNICOS);
  await comServidor(rotas, A, banco, semShell, async (chamar) => {
    const cfg = { prazo_primeiro_atendimento_min: 3, dias_cliente_parado: 5, validade_selecao_dias: 10 };
    assert.equal((await chamar('PUT', '/conta/configuracoes', cfg)).status, 200);
    assert.equal((await chamar('PUT', '/ajustes/documentos-padrao?pipeline=compra', { itens: ['RG', 'CPF'] })).status, 200);
    const c = (await chamar('GET', '/conta')).corpo.configuracoes;
    assert.equal(c.prazo_primeiro_atendimento_min, 3);
    assert.equal(c.dias_cliente_parado, 5);
    assert.equal(c.validade_selecao_dias, 10);
    assert.deepEqual(c.documentos_padrao, { compra: ['RG', 'CPF'] });
  });
});
