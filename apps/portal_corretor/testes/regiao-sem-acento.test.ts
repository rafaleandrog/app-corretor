import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rotas } from '../backend/rotas';
import { combina } from '../comum/imoveis';
import { BancoFalso, comServidor } from './apoio';

// #500, item 2 (T1-10): a região do perfil combina com bairro e cidade sem diferença de acento nem de maiúscula,
// no sentido imóvel → compradores (`/imoveis/:id/contexto`) e cliente → imóveis (`/contatos/:id/imoveis-que-combinam`).

const A = { usuario: 1, conta: 100, papeis: ['corretor'] };
const casa = { tipo: 'casa', bairro: 'Águas Claras', cidade: 'Brasília' };

test('"brasilia", "Brasília" e "BRASÍLIA" combinam entre si, nos dois lados', () => {
  for (const regiao of ['brasilia', 'Brasília', 'BRASÍLIA']) {
    for (const cidade of ['brasilia', 'Brasília', 'BRASÍLIA']) {
      assert.deepEqual(combina({ regioes: [regiao] }, { ...casa, bairro: null, cidade }), ['região'], `${regiao} × ${cidade}`);
    }
  }
  // Bairro, e região em texto solto (não lista), com o acento composto de outro jeito (NFD).
  assert.deepEqual(combina({ regioes: 'aguas' }, casa), ['região']);
  assert.deepEqual(combina({ regioes: ['Aguas Claras'.normalize('NFD')] }, casa), ['região']);
  // Os demais casos seguem como eram: outra região não combina, e tipo continua exato.
  assert.equal(combina({ regioes: ['goiania'] }, casa), null);
  assert.equal(combina({ tipos: ['apartamento'], regioes: ['brasilia'] }, casa), null);
});

test('só sem o acento, a região vale como palavra inteira; o que já combinava por trecho continua', () => {
  const tabela: [string, string, boolean][] = [
    ['aguas', 'Águas Claras', true],
    ['aguas claras', 'Águas Claras', true],
    ['aguas claras'.normalize('NFD'), 'Águas Claras', true],
    ['aguas claras', 'Águas Claras'.normalize('NFD'), true],
    ['Sé', 'Setor Bueno', false],
    ['Sé', 'Sé', true],
    ['se', 'Sé', true],
    ['Guará', 'Guarapari', false],
    ['Guará', 'Guara II', true],
    ['guara', 'Guará II', true],
    ['set', 'Setor Bueno', true],
    ['clar', 'Águas Claras', true],
    ['taguatinga', 'Taguatinga/Norte', true],
    ['aguas-claras', 'Águas Claras', true],
    ['-', 'Águas Claras', false],
    ['...', 'Águas Claras', false],
    ['\u0301', 'Águas Claras', false],
  ];
  for (const [regiao, lugar, vale] of tabela) {
    for (const im of [{ tipo: 'casa', bairro: lugar }, { tipo: 'casa', cidade: lugar }]) {
      assert.deepEqual(combina({ regioes: [regiao] }, im), vale ? ['região'] : null, `${regiao} × ${lugar}`);
    }
  }
});

test('as duas rotas combinam "brasilia" com imóvel em "Brasília"', async () => {
  const banco = new BancoFalso();
  const da = banco.dados(100);
  const ana = await da.criar('contatos', { nome: 'Ana', telefone: '+5561900000001', papeis: 'comprador', perfil_busca: { regioes: ['brasilia'] } });
  const im = await da.criar('imoveis', { codigo: 'IM-1', tipo: 'casa', bairro: 'Lago Sul', cidade: 'Brasília', situacao: 'ativo' });
  await da.criar('autorizacoes_venda', { imovel_id: im.id, situacao: 'assinada', documento_midia_id: 1, inicio: '2000-01-01', fim: '2999-12-31' });
  await comServidor(rotas, A, banco, {}, async (chamar) => {
    const doCliente = await chamar('GET', `/contatos/${ana.id}/imoveis-que-combinam`);
    assert.deepEqual(doCliente.corpo.itens.map((i: any) => i.codigo), ['IM-1']);
    const doImovel = await chamar('GET', `/imoveis/${im.id}/contexto`);
    assert.deepEqual(doImovel.corpo.combinam.map((c: any) => c.nome), ['Ana']);
  });
});

test('#500: o 54º proprietário é achado por nome ou telefone; a conta B não vê os de A', async () => {
  const banco = new BancoFalso();
  const da = banco.dados(100);
  for (let i = 1; i <= 54; i++) await da.criar('contatos', { nome: `Dono ${String(i).padStart(2, '0')}`, telefone: `+55619000000${String(i).padStart(2, '0')}`, papeis: 'proprietario' });
  const pedir = async (conta: typeof A, busca: string) => {
    let nomes: string[] = [];
    await comServidor(rotas, conta, banco, {}, async (chamar) => {
      nomes = (await chamar('GET', `/contatos?papel=proprietario&busca=${encodeURIComponent(busca)}`)).corpo.dados.map((c: any) => c.nome);
    });
    return nomes;
  };
  assert.ok(!(await pedir(A, '')).includes('Dono 54'), 'fora da primeira página');
  assert.deepEqual(await pedir(A, 'Dono 54'), ['Dono 54']);
  // A regra de telefone da #494: como a tela o mostra.
  assert.deepEqual(await pedir(A, '(61) 90000-0054'), ['Dono 54']);
  assert.deepEqual(await pedir({ usuario: 2, conta: 200, papeis: ['corretor'] }, 'Dono 54'), []);
});
