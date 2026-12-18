import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rotas } from '../backend/rotas';
import { marcarPrimeiroContato } from '../backend/primeiro-contato';
import { primeiroContatoDoPeriodo } from '../comum/numeros';
import { BancoFalso, comServidor, type Ator } from './apoio';

// Primeiro contato humano (#362, B2): gravado uma vez, no primeiro contato que o corretor registra.

const UNICOS = { contatos: ['telefone'], etapas_funil: ['pipeline+nome'], playbook_funil: ['etapa_id+temperatura'], imoveis: ['codigo'], visitas: ['atividade_id'], origens: ['canal+campanha'] };
const A: Ator = { usuario: 1, conta: 100, papeis: ['corretor'] };
const B: Ator = { usuario: 2, conta: 200, papeis: ['corretor'] };

test('tempo até o 1º contato: mediana dos que tiveram contato, com quantos entraram e quantos esperam; sem contato, frase', () => {
  const de = '2026-12-01T00:00:00.000Z';
  const ate = '2026-12-08T00:00:00.000Z';
  const r = primeiroContatoDoPeriodo(
    [
      { criado_em: '2026-12-02T10:00:00.000Z', primeiro_contato_em: '2026-12-02T10:30:00.000Z' },
      { criado_em: '2026-12-03T10:00:00.000Z', primeiro_contato_em: '2026-12-03T11:00:00.000Z' },
      { criado_em: '2026-12-04T10:00:00.000Z', primeiro_contato_em: '2026-12-04T10:10:00.000Z' },
      { criado_em: '2026-12-05T10:00:00.000Z', primeiro_contato_em: null },
      // Fora do período: não conta.
      { criado_em: '2026-11-20T10:00:00.000Z', primeiro_contato_em: '2026-11-20T10:01:00.000Z' },
    ],
    de,
    ate,
  );
  assert.deepEqual(r, { mediana_min: 30, texto: '30 min', forma: 'valor', leads: 4, esperando: 1, parcial: false });
  assert.deepEqual(primeiroContatoDoPeriodo([{ criado_em: '2026-12-02T10:00:00.000Z' }], de, ate), { mediana_min: null, texto: 'Ainda sem primeiro contato neste período', forma: 'frase', leads: 1, esperando: 1, parcial: false });
  assert.equal(primeiroContatoDoPeriodo([], de, ate).texto, 'Nenhum cliente novo neste período');
});

test('o primeiro contato grava a data uma vez; tarefa só criada, "não compareceu" e cancelada não contam', async () => {
  const banco = new BancoFalso(UNICOS);
  await comServidor(rotas, A, banco, {}, async (chamar) => {
    const c = (await chamar('POST', '/contatos', { nome: 'Fernanda Lima', telefone: '61988887777' })).corpo;
    const contato = () => banco.linhas('contatos').find((x) => x.id === c.id)!;
    // Tarefa pendente (como a "Responder" da regra Lead novo): ainda não é contato.
    const t = (await chamar('POST', '/atividades', { contato_id: c.id, tipo: 'tarefa', titulo: 'Responder', quando: new Date(Date.now() + 3600e3).toISOString() })).corpo;
    assert.equal(contato().primeiro_contato_em ?? null, null);
    // Visita que o cliente não compareceu, e uma cancelada: também não.
    const v = (await chamar('POST', '/atividades', { contato_id: c.id, tipo: 'visita', titulo: 'Visita', quando: new Date(Date.now() - 3600e3).toISOString() })).corpo;
    assert.equal((await chamar('PATCH', `/atividades/${v.id}`, { status: 'nao_compareceu' })).status, 200);
    assert.equal((await chamar('PATCH', `/atividades/${t.id}`, { status: 'cancelada' })).status, 200);
    assert.equal(contato().primeiro_contato_em ?? null, null);
    // Ligação registrada como feita: é o primeiro contato, na hora da ligação.
    const quando = new Date(Date.now() - 600e3).toISOString();
    assert.equal((await chamar('POST', '/atividades', { contato_id: c.id, tipo: 'ligacao', titulo: 'Liguei', quando, status: 'feita' })).status, 201);
    assert.equal(contato().primeiro_contato_em, quando);
    // O segundo contato não muda a data.
    const t2 = (await chamar('POST', '/atividades', { contato_id: c.id, tipo: 'tarefa', titulo: 'Retornar', quando: new Date().toISOString() })).corpo;
    assert.equal((await chamar('PATCH', `/atividades/${t2.id}`, { status: 'feita' })).status, 200);
    assert.equal(contato().primeiro_contato_em, quando);
    // A ficha traz a data.
    assert.equal((await chamar('GET', `/contatos/${c.id}`)).corpo.primeiro_contato_em ?? (await chamar('GET', `/contatos/${c.id}`)).corpo.contato?.primeiro_contato_em, quando);
    // O número do Início e de Números conta quem entrou e quem espera.
    const outro = (await chamar('POST', '/contatos', { nome: 'Gabriel Souza', telefone: '61977776666' })).corpo;
    assert.ok(outro.id);
    const r = (await chamar('GET', '/inicio')).corpo.resultados.primeiro_contato;
    assert.deepEqual([r.leads, r.esperando, r.forma], [2, 1, 'valor']);
    assert.equal(typeof r.mediana_min, 'number');
    assert.deepEqual((await chamar('GET', '/numeros?dias=7')).corpo.primeiro_contato.leads, 2);
  });
});

test('mensagem do corretor e envio contam; mensagem de outra conta nunca grava (isolamento)', async () => {
  const banco = new BancoFalso(UNICOS);
  let deA = 0;
  await comServidor(rotas, A, banco, {}, async (chamar) => {
    const c = (await chamar('POST', '/contatos', { nome: 'Helena', telefone: '61966665555' })).corpo;
    deA = c.id;
    const r = await chamar('POST', `/abordagens/${c.id}/feita`, { texto: 'Olá, Helena! Vi seu pedido.', canal: 'registro' });
    assert.ok([200, 201].includes(r.status), `abordagem: ${r.status}`);
    assert.ok(banco.linhas('contatos').find((x) => x.id === c.id)!.primeiro_contato_em, 'mensagem do corretor grava');
  });
  await comServidor(rotas, B, banco, {}, async (chamar) => {
    // B tenta registrar contato no cliente de A: não encontra e não grava nada.
    const r = await chamar('POST', `/abordagens/${deA}/feita`, { texto: 'invasão', canal: 'registro' });
    assert.equal(r.status, 404);
    assert.equal(await marcarPrimeiroContato(banco.dados(200), deA), false, 'pelo dados da conta B, o contato de A não existe');
    const n = (await chamar('GET', '/numeros?dias=7')).corpo.primeiro_contato;
    assert.deepEqual([n.leads, n.esperando, n.forma], [0, 0, 'frase'], 'o número de B não usa contato de A');
  });
});
