import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rotas } from '../backend/rotas';
import { BancoFalso, comServidor } from './apoio';

// I6 (#385): `interessados` na ficha do imóvel (GET /imoveis/:id): quem tem negócio ligado a ele ou reagiu a ele numa
// seleção, com a situação de cada um, só da conta ativa.

const UNICOS = { contatos: ['telefone'], imoveis: ['codigo'] };
const A = { usuario: 1, conta: 100, papeis: ['corretor'] };
const B = { usuario: 2, conta: 200, papeis: ['corretor'] };

test('a ficha traz os interessados: negócio (com a etapa) e reação em seleção; cada contato uma vez; nada de outra conta', async () => {
  const banco = new BancoFalso(UNICOS);
  const ids: Record<string, number> = {};
  const da = banco.dados(100);
  const db = banco.dados(200);
  await comServidor(rotas, A, banco, {}, async (chamar) => {
    ids.imovel = (await chamar('POST', '/imoveis', { tipo: 'casa', cidade: 'Brasília', codigo: 'IM-1' })).corpo.id;
  });
  const etapa = await da.criar('etapas_funil', { pipeline: 'compra', nome: 'Proposta', ordem: 3, tipo: 'aberta', probabilidade: 50, ativa: true });
  const ana = await da.criar('contatos', { nome: 'Ana', telefone: '+5561900000001', papeis: 'comprador' });
  const beto = await da.criar('contatos', { nome: 'Beto', telefone: '+5561900000002', papeis: 'comprador' });
  const caio = await da.criar('contatos', { nome: 'Caio', telefone: '+5561900000003', papeis: 'comprador' });
  await da.criar('negocios', { contato_id: ana.id, titulo: 'Ana', pipeline: 'compra', etapa_id: etapa.id, imovel_id: ids.imovel });
  // Beto reagiu "gostei"; Ana também reagiu, mas o negócio dela vale mais; Caio recebeu e não reagiu (não é interessado).
  for (const [contato, reacao] of [[beto, 'gostei'], [ana, 'quero_visitar'], [caio, null]] as const) {
    const sel = await da.criar('selecoes', { contato_id: contato.id, titulo: 'Seleção', enviada_em: new Date().toISOString() });
    await da.criar('selecao_itens', { selecao_id: sel.id, imovel_id: ids.imovel, ordem: 1, reacao, reacao_em: reacao ? new Date().toISOString() : null });
  }
  // Outra conta com contato e negócio ligados a um imóvel de mesmo código: não aparece para A.
  const imovelB = await db.criar('imoveis', { codigo: 'IM-1', tipo: 'casa', cidade: 'Gama', situacao: 'rascunho' });
  const intruso = await db.criar('contatos', { nome: 'Intruso B', telefone: '+5561900000009', papeis: 'comprador' });
  await db.criar('negocios', { contato_id: intruso.id, titulo: 'B', pipeline: 'compra', imovel_id: imovelB.id });
  // E linhas de B apontando para o MESMO id do imóvel de A (negócio e reação): o escopo da conta é que as esconde de A.
  await db.criar('negocios', { contato_id: intruso.id, titulo: 'B→A', pipeline: 'compra', imovel_id: ids.imovel });
  const selB = await db.criar('selecoes', { contato_id: intruso.id, titulo: 'Seleção B', enviada_em: new Date().toISOString() });
  await db.criar('selecao_itens', { selecao_id: selB.id, imovel_id: ids.imovel, ordem: 1, reacao: 'gostei', reacao_em: new Date().toISOString() });

  await comServidor(rotas, A, banco, {}, async (chamar) => {
    const r = (await chamar('GET', `/imoveis/${ids.imovel}`)).corpo;
    const lista = r.interessados.map((i: any) => `${i.nome}:${i.situacao}:${i.origem}`).sort();
    assert.deepEqual(lista, ['Ana:Proposta:negocio', 'Beto:Gostei:selecao']);
    assert.ok(!JSON.stringify(r.interessados).includes('Intruso'));
    assert.equal(r.interessados_truncado, false);
  });
  await comServidor(rotas, B, banco, {}, async (chamar) => {
    assert.equal((await chamar('GET', `/imoveis/${ids.imovel}`)).status, 404, 'B não abre o imóvel de A');
    const r = (await chamar('GET', `/imoveis/${imovelB.id}`)).corpo;
    assert.deepEqual(r.interessados.map((i: any) => i.nome), ['Intruso B']);
  });
});
