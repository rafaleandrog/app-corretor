import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rotas } from '../backend/rotas';
import { LIMITE_IMOVEIS_VARRIDOS } from '../backend/imoveis';
import { perfilSemCriterio } from '../comum/imoveis';
import { BancoFalso, comServidor } from './apoio';

// R5-N1 (#450): `GET /contatos/:id/imoveis-que-combinam` (plano da rodada 5 § 5.1).

const A = { usuario: 1, conta: 100, papeis: ['corretor'] };
const B = { usuario: 2, conta: 200, papeis: ['corretor'] };
const PERFIL = { tipos: ['casa'], regioes: ['lago'], preco_max_c: 100_000_00 };
const rota = (contato: number) => `/contatos/${contato}/imoveis-que-combinam`;

type Dados = ReturnType<BancoFalso['dados']>;

async function imovel(d: Dados, codigo: string, extra: Record<string, unknown> = {}, autorizado = true) {
  const im = await d.criar('imoveis', { codigo, tipo: 'casa', bairro: 'Lago Sul', preco_c: 90_000_00, area_util_m2: 120, situacao: 'ativo', ...extra });
  if (autorizado) await d.criar('autorizacoes_venda', { imovel_id: im.id, situacao: 'assinada', documento_midia_id: 1, inicio: '2000-01-01', fim: '2999-12-31' });
  return im;
}

const contato = (d: Dados, perfil: unknown = PERFIL) => d.criar('contatos', { nome: 'Ana', telefone: '+5561900000001', papeis: 'comprador', perfil_busca: perfil });

test('só os que batem e que a Nova seleção aceita, do mais recente ao mais antigo, com enviado_em', async () => {
  const banco = new BancoFalso();
  const da = banco.dados(100);
  const ana = await contato(da);
  const antigo = await imovel(da, 'IM-1');
  const reservado = await imovel(da, 'IM-2', { situacao: 'reservado', area_util_m2: null, area_total_m2: 300 });
  const naSelecao = await imovel(da, 'IM-3', { titulo: 'Casa do lago' });
  await imovel(da, 'IM-4', { tipo: 'apartamento' });
  await imovel(da, 'IM-5', { situacao: 'vendido' });
  await imovel(da, 'IM-6', {}, false);
  const removido = await imovel(da, 'IM-7');
  await da.atualizar('imoveis', removido.id, { removido_em: new Date().toISOString() });
  await da.criar('envios', { contato_id: ana.id, imovel_id: antigo.id, tipo: 'imovel', enviado_em: '2026-12-01T12:00:00.000Z' });
  await da.criar('envios', { contato_id: ana.id, imovel_id: antigo.id, tipo: 'imovel', enviado_em: '2026-12-12T12:00:00.000Z' });
  const sel = await da.criar('selecoes', { contato_id: ana.id, titulo: 'S', enviada_em: '2026-12-10T12:00:00.000Z' });
  await da.criar('selecao_itens', { selecao_id: sel.id, imovel_id: naSelecao.id, ordem: 0 });
  // Envio do mesmo imóvel a outro contato não marca este.
  await da.criar('envios', { contato_id: ana.id + 999, imovel_id: reservado.id, tipo: 'imovel', enviado_em: '2026-12-12T12:00:00.000Z' });

  // Fora da vigência não aparece; seleção de outro contato não marca este.
  const vencido = await imovel(da, 'IM-8', {}, false);
  await da.criar('autorizacoes_venda', { imovel_id: vencido.id, situacao: 'assinada', documento_midia_id: 1, inicio: '2000-01-01', fim: '2000-12-31' });
  const alheia = await da.criar('selecoes', { contato_id: ana.id + 999, titulo: 'O', enviada_em: '2026-12-20T12:00:00.000Z' });
  await da.criar('selecao_itens', { selecao_id: alheia.id, imovel_id: reservado.id, ordem: 0 });
  await comServidor(rotas, A, banco, {}, async (chamar) => {
    const r = await chamar('GET', rota(ana.id));
    assert.equal(r.status, 200);
    assert.equal(r.corpo.perfil_vazio, false);
    assert.equal(r.corpo.truncado, false);
    assert.deepEqual(r.corpo.itens.map((i: any) => [i.codigo, i.enviado_em]), [
      ['IM-3', '2026-12-10T12:00:00.000Z'],
      ['IM-2', null],
      ['IM-1', '2026-12-12T12:00:00.000Z'],
    ]);
    assert.deepEqual(r.corpo.itens[1], { id: reservado.id, codigo: 'IM-2', titulo: null, bairro: 'Lago Sul', preco_c: 90_000_00, area_m2: 300, motivos: ['tipo', 'região', 'preço'], enviado_em: null });
  });
});

test('isolamento: contato de outra conta é não encontrado; imóvel de outra conta nunca aparece', async () => {
  const banco = new BancoFalso();
  const da = banco.dados(100);
  const db = banco.dados(200);
  const ana = await contato(da);
  const meu = await imovel(da, 'IM-A');
  await imovel(db, 'IM-B');
  // Linhas de B apontando para ids de A (autorização e envio): o escopo da conta as esconde.
  const semAutorizacao = await imovel(da, 'IM-A2', {}, false);
  await db.criar('autorizacoes_venda', { imovel_id: semAutorizacao.id, situacao: 'assinada', documento_midia_id: 1, inicio: '2000-01-01', fim: '2999-12-31' });
  await db.criar('envios', { contato_id: ana.id, imovel_id: meu.id, tipo: 'imovel', enviado_em: '2026-12-12T12:00:00.000Z' });

  await comServidor(rotas, A, banco, {}, async (chamar) => {
    const itens = (await chamar('GET', rota(ana.id))).corpo.itens;
    assert.deepEqual(itens.map((i: any) => [i.codigo, i.enviado_em]), [['IM-A', null]]);
  });
  await comServidor(rotas, B, banco, {}, async (chamar) => {
    assert.equal((await chamar('GET', rota(ana.id))).status, 404);
  });
});

test('perfil em branco: perfil_vazio, sem itens; o negociador humano é recusado', async () => {
  const banco = new BancoFalso();
  const da = banco.dados(100);
  await imovel(da, 'IM-1');
  for (const perfil of [null, {}, { tipos: [], regioes: '', preco_max_c: '' }]) {
    const c = await contato(da, perfil);
    await comServidor(rotas, A, banco, {}, async (chamar) => {
      assert.deepEqual((await chamar('GET', rota(c.id))).corpo, { itens: [], perfil_vazio: true, truncado: false });
    });
  }
  assert.equal(perfilSemCriterio({ quartos: 0 }), false);
  const ana = await contato(da);
  await comServidor(rotas, { usuario: 3, conta: 100, papeis: ['negociador'] }, banco, {}, async (chamar) => {
    assert.equal((await chamar('GET', rota(ana.id))).status, 403);
  });
});

test('para em vinte achados e avisa com truncado só quando sobrou imóvel sem olhar', async () => {
  const banco = new BancoFalso();
  const da = banco.dados(100);
  const ana = await contato(da);
  for (let i = 1; i <= 20; i++) await imovel(da, `IM-${i}`);
  const ler = () =>
    comServidor(rotas, A, banco, {}, async (chamar) => (await chamar('GET', rota(ana.id))).corpo);
  const vinte = await ler();
  assert.equal(vinte.itens.length, 20);
  assert.equal(vinte.truncado, false);
  await imovel(da, 'IM-21');
  const mais = await ler();
  assert.equal(mais.itens.length, 20);
  assert.equal(mais.itens[0].codigo, 'IM-21');
  assert.ok(!mais.itens.some((i: any) => i.codigo === 'IM-1'));
  assert.equal(mais.truncado, true);
});

test('teto de leitura: passou dele sem olhar tudo, truncado', async () => {
  const banco = new BancoFalso();
  const da = banco.dados(100);
  const ana = await contato(da);
  await imovel(da, 'ANTIGO'); // bate, mas está além do teto (o mais antigo)
  const linhas = banco.linhas('imoveis');
  for (let i = 0; i < LIMITE_IMOVEIS_VARRIDOS; i++) linhas.push({ id: 1_000 + i, conta_id: 100, codigo: `L-${i}`, tipo: 'lote', situacao: 'ativo' });
  await comServidor(rotas, A, banco, {}, async (chamar) => {
    assert.deepEqual((await chamar('GET', rota(ana.id))).corpo, { itens: [], perfil_vazio: false, truncado: true });
  });
});
