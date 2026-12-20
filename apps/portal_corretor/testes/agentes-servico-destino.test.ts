import { test } from 'node:test';
import assert from 'node:assert/strict';
import { corrigirDestino, motivoDoHumano, VERBOS_DO_APP, type ContextoDestino, type Leitura } from '../comum/agentes-servico';

// B1: o verbo do app (lembrar, avisar, registrar, ignorar) só vai a `nenhum` quando nenhuma regra de parada
// (§ 5.1 e § 5.2: pedir pessoa, jurídico, documental, agressividade, certeza baixa) se aplica.

const ctx: ContextoDestino = { papel: 'cliente', negociacao: null };
const leitura = (p: Partial<Leitura>): Leitura => ({ intencao: 'informar', tipo_acao: 'registrar', sensibilidade: [], certeza: 'alta', ...p } as Leitura);

test('registrar com sensibilidade juridica, documental ou agressividade vai ao corretor', () => {
  for (const s of ['juridico', 'documental', 'agressividade'] as const) {
    const c = leitura({ tipo_acao: 'registrar', sensibilidade: [s] });
    assert.equal(corrigirDestino(c, ctx), 'humano', s);
  }
  assert.match(motivoDoHumano(leitura({ sensibilidade: ['juridico'] }), ctx), /jurídico/);
  assert.match(motivoDoHumano(leitura({ sensibilidade: ['agressividade'] }), ctx), /agressivo/);
});

test('ignorar com intencao pedir_pessoa vai ao corretor', () => {
  const c = leitura({ tipo_acao: 'ignorar', intencao: 'pedir_pessoa' });
  assert.equal(corrigirDestino(c, ctx), 'humano');
  assert.match(motivoDoHumano(c, ctx), /falar com uma pessoa/);
});

test('lembrar e avisar com certeza baixa vao ao corretor', () => {
  for (const t of ['lembrar', 'avisar'] as const) {
    const c = leitura({ tipo_acao: t, certeza: 'baixa' });
    assert.equal(corrigirDestino(c, ctx), 'humano', t);
    assert.match(motivoDoHumano(c, ctx), /não teve certeza/);
  }
});

test('todo verbo do app com qualquer regra de parada vai ao corretor', () => {
  for (const t of VERBOS_DO_APP) {
    assert.equal(corrigirDestino(leitura({ tipo_acao: t, certeza: 'baixa' }), ctx), 'humano', t);
    assert.equal(corrigirDestino(leitura({ tipo_acao: t, intencao: 'pedir_pessoa' }), ctx), 'humano', t);
    assert.equal(corrigirDestino(leitura({ tipo_acao: t, sensibilidade: ['documental'] }), ctx), 'humano', t);
  }
});

test('verbo do app com preco, desconto ou comissao vai ao corretor, com o motivo de preco', () => {
  for (const t of VERBOS_DO_APP) {
    for (const s of ['preco', 'desconto', 'comissao'] as const) {
      const c = leitura({ tipo_acao: t, sensibilidade: [s] });
      assert.equal(corrigirDestino(c, ctx), 'humano', `${t}/${s}`);
      assert.equal(corrigirDestino(c, { papel: 'cliente', negociacao: 'ia' }), 'humano', `${t}/${s} com negociador`);
      assert.match(motivoDoHumano(c, ctx), /preço/);
    }
  }
});

test('controles: o resto do comportamento não muda', () => {
  for (const t of VERBOS_DO_APP) assert.equal(corrigirDestino(leitura({ tipo_acao: t }), ctx), 'nenhum', t);
  assert.equal(corrigirDestino(leitura({ tipo_acao: 'registrar', certeza: 'media' }), ctx), 'nenhum');
  assert.equal(corrigirDestino(leitura({ tipo_acao: 'responder' }), ctx), 'mensageiro');
  assert.equal(corrigirDestino(leitura({ tipo_acao: 'negociar' }), { papel: 'cliente', negociacao: 'ia' }), 'negociador');
  assert.equal(corrigirDestino(leitura({ tipo_acao: 'negociar' }), ctx), 'humano');
});
