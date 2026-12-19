import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rotas } from '../backend/rotas';
import { prepararDocumentos } from '../backend/documentos';
import { DOCUMENTOS_PADRAO, listaPadrao, textoDocumentos, validarListaPadrao } from '../comum/documentos';
import { BancoFalso, comServidor, type Ator } from './apoio';

// Documentos do negócio (B7, #367): a lista nasce com a lista padrão do tipo, o corretor marca, tira e
// acrescenta, e a lista padrão da conta vale só para os negócios novos.
const UNICOS = { contatos: ['telefone'], etapas_funil: ['pipeline+nome'], origens: ['canal+campanha'], configuracoes_conta: ['chave'] };
const A: Ator = { usuario: 1, conta: 100, papeis: ['corretor'] };

async function novoContato(chamar: (m: string, c: string, b?: unknown) => Promise<{ status: number; corpo: any }>, nome: string) {
  const r = await chamar('POST', '/contatos', { nome, telefone: `6199${Math.floor(Math.random() * 1e7)}`, papeis: 'comprador' });
  assert.equal(r.status, 201, JSON.stringify(r.corpo));
  return Number(r.corpo.id);
}

test('regras puras: lista de fábrica, validação da lista padrão e o texto da contagem', () => {
  assert.equal(DOCUMENTOS_PADRAO.compra.length, 5);
  assert.equal(DOCUMENTOS_PADRAO.venda_captacao.length, 5);
  assert.equal(textoDocumentos(3, 5), 'Documentos 3 de 5');
  assert.equal(textoDocumentos(0, 0), 'Sem documentos nesta lista');
  assert.deepEqual(validarListaPadrao(['  Matrícula   do imóvel ', 'IPTU']), { ok: true, itens: ['Matrícula do imóvel', 'IPTU'] });
  assert.deepEqual(validarListaPadrao([]), { ok: true, itens: [] });
  assert.equal(validarListaPadrao(['IPTU', 'iptu']).ok, false);
  assert.equal(validarListaPadrao(['']).ok, false);
  assert.equal(validarListaPadrao(['x'.repeat(121)]).ok, false);
  assert.equal(validarListaPadrao(Array.from({ length: 31 }, (_, i) => `Doc ${i}`)).ok, false);
  assert.equal(validarListaPadrao('IPTU').ok, false);
  assert.deepEqual(listaPadrao(null, 'compra'), { itens: [...DOCUMENTOS_PADRAO.compra], de_fabrica: true });
  assert.deepEqual(listaPadrao({ compra: ['A'] }, 'compra'), { itens: ['A'], de_fabrica: false });
  assert.deepEqual(listaPadrao({ compra: ['A'] }, 'venda_captacao').de_fabrica, true);
  assert.deepEqual(listaPadrao({ compra: 'lixo' }, 'compra').de_fabrica, true);
});

test('negócio novo nasce com a lista padrão do tipo dele; marcar, desmarcar, renomear, tirar e acrescentar conferem a contagem', async () => {
  const banco = new BancoFalso(UNICOS);
  await comServidor(rotas, A, banco, {}, async (chamar) => {
    const cid = await novoContato(chamar, 'Ana');
    const compra = (await chamar('POST', '/negocios', { contato_id: cid })).corpo;
    const venda = (await chamar('POST', '/negocios', { contato_id: cid, pipeline: 'venda_captacao' })).corpo;
    // Nasce com a lista, sem precisar de leitura.
    assert.equal(banco.linhas('documentos_negocio').filter((d) => d.negocio_id === compra.id).length, 5);
    let r = await chamar('GET', `/negocios/${compra.id}/documentos`);
    assert.equal(r.status, 200);
    assert.deepEqual([r.corpo.feitos, r.corpo.total, r.corpo.texto], [0, 5, 'Documentos 0 de 5']);
    assert.deepEqual(r.corpo.itens.map((i: any) => i.nome), DOCUMENTOS_PADRAO.compra);
    assert.ok(r.corpo.itens.every((i: any) => i.origem === 'padrao' && i.feito === false && i.feito_em === null));
    const v = (await chamar('GET', `/negocios/${venda.id}/documentos`)).corpo;
    assert.deepEqual(v.itens.map((i: any) => i.nome), DOCUMENTOS_PADRAO.venda_captacao);

    const [d1, d2, d3, d4] = r.corpo.itens.map((i: any) => i.id);
    for (const d of [d1, d2, d3]) {
      const m = await chamar('PATCH', `/negocios/${compra.id}/documentos/${d}`, { feito: true });
      assert.equal(m.status, 200);
      assert.equal(m.corpo.item.feito, true);
      assert.ok(m.corpo.item.feito_em);
    }
    r = await chamar('GET', `/negocios/${compra.id}/documentos`);
    assert.equal(r.corpo.texto, 'Documentos 3 de 5');
    assert.equal(banco.linhas('documentos_negocio').find((d) => d.id === d1)!.feito_por_id, 1, 'quem marcou');
    // Marcar de novo mantém a data; desmarcar limpa.
    const antes = banco.linhas('documentos_negocio').find((d) => d.id === d1)!.feito_em;
    await chamar('PATCH', `/negocios/${compra.id}/documentos/${d1}`, { feito: true });
    assert.equal(banco.linhas('documentos_negocio').find((d) => d.id === d1)!.feito_em, antes);
    r = await chamar('PATCH', `/negocios/${compra.id}/documentos/${d3}`, { feito: false });
    assert.deepEqual([r.corpo.texto, r.corpo.item.feito_em], ['Documentos 2 de 5', null]);
    // Renomear.
    r = await chamar('PATCH', `/negocios/${compra.id}/documentos/${d4}`, { nome: 'Matrícula com ônus reais' });
    assert.equal(r.corpo.item.nome, 'Matrícula com ônus reais');
    assert.equal(r.corpo.texto, 'Documentos 2 de 5');
    // Tirar (soft delete).
    r = await chamar('PATCH', `/negocios/${compra.id}/documentos/${d2}/remover`);
    assert.deepEqual([r.status, r.corpo.removido, r.corpo.texto], [200, true, 'Documentos 1 de 4']);
    assert.ok(banco.linhas('documentos_negocio').find((d) => d.id === d2)!.removido_em, 'remoção lógica');
    assert.equal((await chamar('PATCH', `/negocios/${compra.id}/documentos/${d2}`, { feito: true })).status, 404, 'removido não volta pela edição');
    // Acrescentar.
    r = await chamar('POST', `/negocios/${compra.id}/documentos`, { nome: 'Laudo de avaliação do banco' });
    assert.equal(r.status, 201);
    assert.deepEqual([r.corpo.item.origem, r.corpo.texto], ['corretor', 'Documentos 1 de 5']);
    assert.equal(r.corpo.itens.at(-1).nome, 'Laudo de avaliação do banco', 'entra no fim');

    // Entradas recusadas.
    assert.equal((await chamar('POST', `/negocios/${compra.id}/documentos`, { nome: '  ' })).status, 422);
    assert.equal((await chamar('PATCH', `/negocios/${compra.id}/documentos/${d1}`, {})).status, 422);
    assert.equal((await chamar('PATCH', `/negocios/${compra.id}/documentos/${d1}`, { feito: 'sim' })).status, 422);
    assert.equal((await chamar('PATCH', `/negocios/${compra.id}/documentos/${d1}`, { nome: '' })).status, 422);
    // Documento de outro negócio da mesma conta: não encontrado.
    const deVenda = v.itens[0].id;
    assert.equal((await chamar('PATCH', `/negocios/${compra.id}/documentos/${deVenda}`, { feito: true })).status, 404);
    assert.equal((await chamar('PATCH', `/negocios/${compra.id}/documentos/${deVenda}/remover`)).status, 404);
    assert.equal((await chamar('GET', '/negocios/999999/documentos')).status, 404);
  });
});

test('teto de documentos num negócio', async () => {
  const banco = new BancoFalso(UNICOS);
  await comServidor(rotas, A, banco, {}, async (chamar) => {
    const cid = await novoContato(chamar, 'Bia');
    const n = (await chamar('POST', '/negocios', { contato_id: cid })).corpo;
    for (let i = 0; i < 45; i++) assert.equal((await chamar('POST', `/negocios/${n.id}/documentos`, { nome: `Extra ${i}` })).status, 201);
    const r = await chamar('POST', `/negocios/${n.id}/documentos`, { nome: 'Um a mais' });
    assert.deepEqual([r.status, r.corpo.codigo], [422, 'DADOS_INVALIDOS']);
  });
});

test('editar a lista padrão vale para os negócios novos e não mexe nos que já existem', async () => {
  const banco = new BancoFalso(UNICOS);
  await comServidor(rotas, A, banco, {}, async (chamar) => {
    let p = await chamar('GET', '/ajustes/documentos-padrao?pipeline=compra');
    assert.deepEqual([p.status, p.corpo.de_fabrica, p.corpo.itens], [200, true, DOCUMENTOS_PADRAO.compra]);
    assert.equal((await chamar('GET', '/ajustes/documentos-padrao')).status, 422);
    assert.equal((await chamar('GET', '/ajustes/documentos-padrao?pipeline=aluguel')).status, 422);

    const cid = await novoContato(chamar, 'Caio');
    const velho = (await chamar('POST', '/negocios', { contato_id: cid })).corpo;

    const g = await chamar('PUT', '/ajustes/documentos-padrao', { pipeline: 'compra', itens: ['RG e CPF', 'Carta de crédito', 'Certidão de casamento'] });
    assert.deepEqual([g.status, g.corpo.itens.length, g.corpo.de_fabrica], [200, 3, false]);
    assert.equal((await chamar('PUT', '/ajustes/documentos-padrao', { pipeline: 'compra', itens: ['A', 'a'] })).status, 422);
    assert.equal((await chamar('PUT', '/ajustes/documentos-padrao', { pipeline: 'compra' })).status, 422);
    p = await chamar('GET', '/ajustes/documentos-padrao?pipeline=compra');
    assert.deepEqual([p.corpo.de_fabrica, p.corpo.itens], [false, ['RG e CPF', 'Carta de crédito', 'Certidão de casamento']]);
    // O outro tipo fica como estava, e a configuração da conta não perde os outros campos.
    assert.equal((await chamar('GET', '/ajustes/documentos-padrao?pipeline=venda_captacao')).corpo.de_fabrica, true);

    const novo = (await chamar('POST', '/negocios', { contato_id: cid })).corpo;
    assert.equal((await chamar('GET', `/negocios/${novo.id}/documentos`)).corpo.texto, 'Documentos 0 de 3');
    assert.equal((await chamar('GET', `/negocios/${velho.id}/documentos`)).corpo.texto, 'Documentos 0 de 5', 'o negócio que já existia guarda a lista dele');

    // Lista vazia: o negócio novo nasce sem documentos, com a frase.
    assert.equal((await chamar('PUT', '/ajustes/documentos-padrao', { pipeline: 'compra', itens: [] })).status, 200);
    const vazio = (await chamar('POST', '/negocios', { contato_id: cid })).corpo;
    const r = (await chamar('GET', `/negocios/${vazio.id}/documentos`)).corpo;
    assert.deepEqual([r.total, r.texto, r.itens], [0, 'Sem documentos nesta lista', []]);
    // E não ganha a lista depois que o corretor mudar a padrão de novo.
    await chamar('PUT', '/ajustes/documentos-padrao', { pipeline: 'compra', itens: ['Outro'] });
    assert.equal((await chamar('GET', `/negocios/${vazio.id}/documentos`)).corpo.total, 0);
  });
});

test('negócio que já existia recebe a lista na primeira leitura, uma vez só; a semente é idempotente', async () => {
  const banco = new BancoFalso(UNICOS);
  banco.linhas('negocios').push({ id: 5001, conta_id: 100, contato_id: 1, pipeline: 'venda_captacao', titulo: 'Antigo', removido_em: null });
  await comServidor(rotas, A, banco, {}, async (chamar) => {
    const [r1, r2] = await Promise.all([chamar('GET', '/negocios/5001/documentos'), chamar('GET', '/negocios/5001/documentos')]);
    assert.equal(r1.corpo.total, 5);
    assert.equal(r2.corpo.total, 5);
    assert.equal(banco.linhas('documentos_negocio').length, 5, 'duas leituras ao mesmo tempo não duplicam');
    // Tirar todos não faz a lista voltar.
    for (const i of r1.corpo.itens) await chamar('PATCH', `/negocios/5001/documentos/${i.id}/remover`);
    assert.equal((await chamar('GET', '/negocios/5001/documentos')).corpo.total, 0);
  });
  // Rodar a semente de novo sobre o mesmo negócio não duplica.
  const dados = banco.dados(100, false) as any;
  const n = await dados.buscar('negocios', 5001);
  await prepararDocumentos(dados, n);
  await prepararDocumentos(dados, n);
  assert.equal(banco.linhas('documentos_negocio').length, 5);
});

test('só o corretor da conta: cliente, negociador e quem não tem papel não leem nem mudam a lista', async () => {
  const banco = new BancoFalso(UNICOS);
  banco.linhas('negocios').push({ id: 5002, conta_id: 100, contato_id: 1, pipeline: 'compra', titulo: 'N', removido_em: null });
  for (const papeis of [['cliente'], ['negociador'], []]) {
    await comServidor(rotas, { usuario: 50, conta: 100, papeis }, banco, {}, async (chamar) => {
      assert.equal((await chamar('GET', '/negocios/5002/documentos')).status, 403, papeis.join());
      assert.equal((await chamar('POST', '/negocios/5002/documentos', { nome: 'X' })).status, 403);
      assert.equal((await chamar('GET', '/ajustes/documentos-padrao?pipeline=compra')).status, 403);
      assert.equal((await chamar('PUT', '/ajustes/documentos-padrao', { pipeline: 'compra', itens: [] })).status, 403);
    });
  }
  assert.equal(banco.linhas('documentos_negocio').length, 0);
});
