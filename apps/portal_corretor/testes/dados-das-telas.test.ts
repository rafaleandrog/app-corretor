import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rotas } from '../backend/rotas';
import { BancoFalso, comServidor, type Ator } from './apoio';

// #507: o que as telas da rodada 5 pediam e as rotas não entregavam. O imóvel no cartão do Funil (`GET /funil/quadro`),
// as visitas à ficha e os contatos em 30 dias (`GET /imoveis/:id/contexto`) e o filtro por imóvel e tipo nos números do
// relatório do gráfico semanal (`GET /numeros`). Só leitura, só da conta.

const UNICOS = { contatos: ['telefone'], etapas_funil: ['pipeline+nome'], playbook_funil: ['etapa_id+temperatura'], imoveis: ['codigo'], visitas: ['atividade_id'], origens: ['canal+campanha'], paginas_corretor: ['chave'] };
const A: Ator = { usuario: 1, conta: 100, papeis: ['corretor'] };
const B: Ator = { usuario: 2, conta: 200, papeis: ['corretor'] };
const NEGOCIADOR: Ator = { usuario: 9, conta: 100, papeis: ['negociador'] };
const DIA = 86400e3;
const ha = (dias: number) => new Date(Date.now() - dias * DIA).toISOString();

let tel = 61930000000;
async function negocio(chamar: any, nome: string, mais: Record<string, unknown> = {}) {
  const c = (await chamar('POST', '/contatos', { nome, telefone: String(tel++) })).corpo;
  const n = await chamar('POST', '/negocios', { contato_id: c.id, titulo: `Negócio ${nome}`, ...mais });
  assert.equal(n.status, 201, JSON.stringify(n.corpo));
  return n.corpo;
}
const imovel = async (chamar: any, mais: Record<string, unknown> = {}) => (await chamar('POST', '/imoveis', { tipo: 'casa', cidade: 'Brasília', ...mais })).corpo;

/** O `req.dados` do ator com cada chamada de leitura anotada (`verbo tabela`). */
function anotando(banco: BancoFalso, conta: number, chamadas: string[]): any {
  return new Proxy(banco.dados(conta), {
    get(alvo, verbo) {
      const f = alvo[verbo as string];
      if (typeof f !== 'function' || !['listar', 'varrerTudo', 'buscar', 'existe'].includes(String(verbo))) return f;
      return (tabela: string, ...resto: unknown[]) => {
        chamadas.push(`${String(verbo)} ${tabela}`);
        return f.call(alvo, tabela, ...resto);
      };
    },
  });
}

// ---------- Funil ----------

test('quadro: o cartão leva o imóvel do negócio; sem imóvel ou com ele removido, nulo, e o título continua', async () => {
  const banco = new BancoFalso(UNICOS);
  await comServidor(rotas, A, banco, {}, async (chamar) => {
    const casa = await imovel(chamar, { titulo: 'Casa 4 quartos no Jardim Botânico' });
    const semTitulo = await imovel(chamar);
    const removido = await imovel(chamar, { titulo: 'Casa que saiu' });
    const com = await negocio(chamar, 'Ana', { imovel_id: casa.id });
    const codigo = await negocio(chamar, 'Beto', { imovel_id: semTitulo.id });
    const orfao = await negocio(chamar, 'Caio', { imovel_id: removido.id });
    const sem = await negocio(chamar, 'Duda');
    await banco.dados(100).remover('imoveis', removido.id, 1);
    const q = await chamar('GET', '/funil/quadro?pipeline=compra');
    assert.equal(q.status, 200);
    const de = (id: number) => q.corpo.negocios.find((n: any) => n.id === id);
    assert.deepEqual([de(com.id).imovel_nome, de(com.id).titulo], ['Casa 4 quartos no Jardim Botânico', 'Negócio Ana']);
    assert.equal(de(codigo.id).imovel_nome, semTitulo.codigo, 'imóvel sem título: o código');
    assert.deepEqual([de(orfao.id).imovel_nome, de(orfao.id).titulo], [null, 'Negócio Caio'], 'imóvel removido não quebra o cartão');
    assert.deepEqual([de(sem.id).imovel_nome, de(sem.id).titulo], [null, 'Negócio Duda']);
  });
});

test('quadro: as leituras são as mesmas com 1 ou com 30 cartões, cada um com o seu imóvel', async () => {
  const leituras = async (quantos: number) => {
    const banco = new BancoFalso(UNICOS);
    await comServidor(rotas, A, banco, {}, async (chamar) => {
      for (let i = 0; i < quantos; i++) await negocio(chamar, `Cliente ${i}`, { imovel_id: (await imovel(chamar, { titulo: `Casa ${i}` })).id });
    });
    const chamadas: string[] = [];
    await comServidor(rotas, { ...A, extras: { dados: anotando(banco, 100, chamadas) } } as Ator, banco, {}, async (chamar) => {
      const q = (await chamar('GET', '/funil/quadro?pipeline=compra')).corpo;
      assert.equal(new Set(q.negocios.map((n: any) => n.imovel_nome)).size, quantos, 'todo cartão com o seu imóvel');
    });
    return chamadas.sort();
  };
  const um = await leituras(1);
  assert.equal(um.filter((c) => c.endsWith(' imoveis')).length, 1, 'os imóveis saem de uma leitura só');
  assert.deepEqual(await leituras(30), um);
});

test('quadro sem negócio com imóvel não lê imóveis', async () => {
  const banco = new BancoFalso(UNICOS);
  await comServidor(rotas, A, banco, {}, async (chamar) => void (await negocio(chamar, 'Ana')));
  const chamadas: string[] = [];
  await comServidor(rotas, { ...A, extras: { dados: anotando(banco, 100, chamadas) } } as Ator, banco, {}, async (chamar) => {
    assert.equal((await chamar('GET', '/funil/quadro')).corpo.negocios.length, 1);
  });
  assert.deepEqual(chamadas.filter((c) => c.endsWith(' imoveis')), []);
});

test('quadro, isolamento: B não vê o imóvel de A, nem por um id que aponte para ele; o negociador humano segue sem o quadro', async () => {
  const banco = new BancoFalso(UNICOS);
  let deA = 0;
  await comServidor(rotas, A, banco, {}, async (chamar) => {
    deA = (await imovel(chamar, { titulo: 'Casa secreta de A' })).id;
    await negocio(chamar, 'Ana', { imovel_id: deA });
  });
  await comServidor(rotas, B, banco, {}, async (chamar) => {
    const n = await negocio(chamar, 'Bruno');
    banco.linhas('negocios').find((l) => l.id === n.id)!.imovel_id = deA;
    const q = await chamar('GET', '/funil/quadro');
    assert.deepEqual(q.corpo.negocios.map((x: any) => [x.id, x.imovel_nome]), [[n.id, null]]);
    assert.ok(!JSON.stringify(q.corpo).includes('secreta'));
  });
  await comServidor(rotas, NEGOCIADOR, banco, {}, async (chamar) => {
    assert.equal((await chamar('GET', '/funil/quadro')).status, 403);
  });
});

// ---------- Ficha do imóvel ----------

const sinal = (banco: BancoFalso, conta: number, imovel_id: number, tipo: string, dias: number) =>
  banco.dados(conta).criar('sinais_pagina', { tipo, imovel_id, ocorrido_em: ha(dias), evento_id: Math.floor(Math.random() * 1e9) });
const pagina = (banco: BancoFalso, conta: number, url_sinal: string | null) =>
  banco.dados(conta).criar('paginas_corretor', { chave: 'conta', endereco: `p${conta}`, nome_exibicao: 'X', url_sinal });

test('contexto do imóvel: visitas à ficha e contatos dos últimos 30 dias, pela mesma regra dos números de 90 dias', async () => {
  const banco = new BancoFalso(UNICOS);
  await pagina(banco, 100, 'https://exemplo.test/sinal');
  await comServidor(rotas, A, banco, {}, async (chamar) => {
    const im = await imovel(chamar);
    const outro = await imovel(chamar);
    for (const [tipo, dias] of [['visita', 1], ['ficha', 29], ['ficha', 31], ['whatsapp', 1]] as const) await sinal(banco, 100, im.id, tipo, dias);
    await sinal(banco, 100, outro.id, 'ficha', 1);
    await negocio(chamar, 'Ana', { imovel_id: im.id });
    const antigo = await negocio(chamar, 'Beto', { imovel_id: im.id });
    banco.linhas('negocios').find((n) => n.id === antigo.id)!.criado_em = ha(31);
    await negocio(chamar, 'Caio', { imovel_id: im.id, pipeline: 'venda_captacao' });
    await negocio(chamar, 'Duda', { imovel_id: outro.id });
    const r = await chamar('GET', `/imoveis/${im.id}/contexto`);
    assert.equal(r.status, 200);
    assert.deepEqual([r.corpo.numeros.visitas_ficha, r.corpo.numeros.contatos], [2, 1], 'sem o clique no WhatsApp, a captação, o antigo e o outro imóvel');
    const n90 = (await chamar('GET', `/imoveis/${im.id}`)).corpo.imovel.numeros_90d;
    assert.deepEqual([n90.visitas_ficha, n90.contatos], [3, 2], 'os de 90 dias incluem os de 30');
  });
});

test('contexto do imóvel: zero só com a Página medindo; sem medição, visitas à ficha vêm nulas', async () => {
  for (const [url, dias, esperado] of [[null, null, null], ['https://exemplo.test/sinal', null, 0], [null, 5, 1], [null, 40, null]] as const) {
    const banco = new BancoFalso(UNICOS);
    await pagina(banco, 100, url);
    await comServidor(rotas, A, banco, {}, async (chamar) => {
      const im = await imovel(chamar);
      if (dias) await sinal(banco, 100, im.id, 'ficha', dias);
      const { numeros } = (await chamar('GET', `/imoveis/${im.id}/contexto`)).corpo;
      assert.equal(numeros.visitas_ficha, esperado, `medindo=${!!url}, sinal há ${dias} dias`);
      assert.equal(numeros.contatos, 0, 'o app registra todo negócio: zero contatos é zero de verdade');
    });
  }
});

test('contexto do imóvel, isolamento: sinal, negócio e Página de B não contam para A; o negociador humano segue sem a rota', async () => {
  const banco = new BancoFalso(UNICOS);
  await pagina(banco, 200, 'https://exemplo.test/sinal-b');
  let im = 0;
  await comServidor(rotas, A, banco, {}, async (chamar) => void (im = (await imovel(chamar)).id));
  // Linhas de B que apontam para o imóvel de A: nem assim somam.
  await sinal(banco, 200, im, 'ficha', 1);
  await comServidor(rotas, B, banco, {}, async (chamar) => {
    const n = await negocio(chamar, 'Bruno');
    banco.linhas('negocios').find((l) => l.id === n.id)!.imovel_id = im;
    assert.equal((await chamar('GET', `/imoveis/${im}/contexto`)).status, 404);
  });
  await comServidor(rotas, A, banco, {}, async (chamar) => {
    const { numeros } = (await chamar('GET', `/imoveis/${im}/contexto`)).corpo;
    assert.deepEqual([numeros.visitas_ficha, numeros.contatos], [null, 0]);
  });
  await comServidor(rotas, NEGOCIADOR, banco, {}, async (chamar) => {
    assert.equal((await chamar('GET', `/imoveis/${im}/contexto`)).status, 403);
  });
});

// ---------- Conversão: o relatório do gráfico semanal ----------

async function doisImoveis(banco: BancoFalso, chamar: any) {
  const casa = await imovel(chamar, { titulo: 'Casa' });
  const apto = await imovel(chamar, { tipo: 'apartamento', titulo: 'Apto' });
  // 12 contatos pela casa (6 visitaram), 11 pelo apartamento (nenhum) e 2 sem imóvel.
  for (let i = 0; i < 25; i++) {
    const n = await negocio(chamar, `C${i}`, i < 12 ? { imovel_id: casa.id } : i < 23 ? { imovel_id: apto.id } : {});
    Object.assign(banco.linhas('negocios').find((l) => l.id === n.id)!, { criado_em: ha(2), marco_max: i < 6 ? 'visitou' : 'novo' });
  }
  return { casa, apto };
}
const soma = (evolucao: any[], campo: 'num' | 'den') => evolucao.reduce((t, p) => t + p.contato_visita[campo], 0);

test('números: imóvel e tipo filtram a evolução semanal e os outros números com a mesma regra', async () => {
  const banco = new BancoFalso(UNICOS);
  await comServidor(rotas, A, banco, {}, async (chamar) => {
    const { casa, apto } = await doisImoveis(banco, chamar);
    const ler = async (q: string) => (await chamar('GET', `/numeros?dias=30${q}`)).corpo;
    for (const [q, contatos, visitaram, semImovel] of [
      ['', 25, 6, null], [`&imovel_id=${casa.id}`, 12, 6, 2], ['&tipo=apartamento', 11, 0, 2], [`&imovel_id=${apto.id}&tipo=apartamento`, 11, 0, 2], [`&imovel_id=${casa.id}&tipo=apartamento`, 0, 0, 2],
    ] as const) {
      const r = await ler(q);
      assert.deepEqual([soma(r.conversao.evolucao, 'den'), soma(r.conversao.evolucao, 'num')], [contatos, visitaram], `gráfico ${q}`);
      assert.deepEqual([r.atual.leads, r.atual.etapas.visitou], [contatos, visitaram], `números ${q}`);
      assert.deepEqual([r.conversao.taxas.contato_visita.den, r.conversao.taxas.contato_visita.num], [contatos, visitaram], `taxas ${q}`);
      assert.equal(r.por_hora.horas.reduce((a: number, b: number) => a + b, 0), contatos, `por hora ${q}`);
      assert.equal(r.conversao.sem_imovel, semImovel);
      assert.equal(r.atual.visitas === null, q !== '', 'visita feita não se liga ao negócio do filtro: sem medida');
    }
    // "O que melhorar" abre a lista de Clientes, que não filtra por imóvel: segue de todos os imóveis.
    assert.deepEqual((await ler(`&imovel_id=${apto.id}`)).o_que_melhorar.texto, (await ler('')).o_que_melhorar.texto);
  });
});

test('números, isolamento: o imóvel de A filtrado por B não traz nada de A; o negociador humano segue sem a rota', async () => {
  const banco = new BancoFalso(UNICOS);
  let casa = 0;
  await comServidor(rotas, A, banco, {}, async (chamar) => void (casa = (await doisImoveis(banco, chamar)).casa.id));
  await comServidor(rotas, B, banco, {}, async (chamar) => {
    await negocio(chamar, 'Bruno');
    for (const q of [`imovel_id=${casa}`, 'tipo=casa']) {
      const r = (await chamar('GET', `/numeros?dias=30&${q}`)).corpo;
      assert.deepEqual([r.atual.leads, soma(r.conversao.evolucao, 'den'), r.conversao.sem_imovel], [0, 0, 1], q);
    }
  });
  await comServidor(rotas, NEGOCIADOR, banco, {}, async (chamar) => {
    assert.equal((await chamar('GET', `/numeros?imovel_id=${casa}`)).status, 403);
  });
});
