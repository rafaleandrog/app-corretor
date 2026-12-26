import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rotas } from '../backend/rotas';
import { LIMITE_LEGENDA, textoPublicado, textosDaIa, textosPadrao } from '../comum/estudio';
import { BancoFalso, comServidor, type Ator } from './apoio';

// #501: o que o corretor digitou nunca é cortado calado, e a peça não é aprovada em dobro.

const UNICOS = { marca_conta: ['chave'], marca_arquivos: ['tipo'], perfis_corretor: ['usuario_id'] };
const eventos: string[] = [];
const extras = {
  arquivos: { url: async (arquivo: number) => `/arquivo/${arquivo}` },
  ia: { estadoSlot: async (slot: string) => ({ pedido: slot, efetivo: null, backup: null }) },
  eventos: { publicar: async (tipo: string) => void eventos.push(tipo) },
};
const A: Ator = { usuario: 1, conta: 100, papeis: ['corretor'], extras };

type Chamar = (m: string, c: string, b?: unknown) => Promise<{ status: number; corpo: any }>;

/** Uma peça de tema livre com a arte enviada, pronta para editar e aprovar. */
async function peca(chamar: Chamar) {
  const r = await chamar('POST', '/estudio/pedido', { pedido: '3 dicas para financiar', formatos: ['post_1x1'] });
  assert.equal(r.status, 201, JSON.stringify(r.corpo));
  const id = r.corpo.pecas[0].id as number;
  assert.equal((await chamar('PUT', `/estudio/pecas/${id}/arquivos`, { upload_ids: [1001] })).status, 200);
  return id;
}

test('#501: a legenda de 2.200 caracteres grava inteira; a de 2.201 é recusada com o tamanho e não grava', async () => {
  const banco = new BancoFalso(UNICOS);
  await comServidor(rotas, A, banco, {}, async (chamar) => {
    const id = await peca(chamar);
    const linha = () => banco.linhas('pecas').find((p) => p.id === id)!;
    const cabe = `${'a'.repeat(2190)} CHAMADA!!`.slice(0, 2200);
    assert.equal(cabe.length, 2200);
    assert.equal((await chamar('PATCH', `/estudio/pecas/${id}`, { legenda: cabe })).status, 200);
    assert.equal(linha().legenda, cabe);
    const r = await chamar('PATCH', `/estudio/pecas/${id}`, { legenda: `${cabe}b` });
    assert.equal(r.status, 422, JSON.stringify(r.corpo));
    assert.equal(r.corpo.codigo, 'DADOS_INVALIDOS');
    assert.deepEqual(r.corpo.detalhes, ['A legenda tem 2.201 caracteres e o limite é 2.200. Tire 1 e salve de novo.']);
    assert.equal(linha().legenda, cabe, 'nada foi gravado');
  });
});

test('#501: título, chamada, hashtags e destaques acima do limite são recusados, e nada da edição é gravado', async () => {
  const banco = new BancoFalso(UNICOS);
  await comServidor(rotas, A, banco, {}, async (chamar) => {
    const id = await peca(chamar);
    const antes = { ...banco.linhas('pecas').find((p) => p.id === id)! };
    const casos: [Record<string, unknown>, RegExp][] = [
      [{ titulo: 't'.repeat(81) }, /^O título tem 81 caracteres e o limite é 80\./],
      [{ chamada: 'c'.repeat(121) }, /^A chamada tem 121 caracteres e o limite é 120\./],
      [{ hashtags: `#${'h'.repeat(600)}` }, /^As hashtags têm 601 caracteres e o limite é 600\./],
      [{ destaques: ['Piscina', 'd'.repeat(25)] }, /^O destaque “d{25}” tem 25 caracteres e o limite é 24\./],
      [{ destaques: ['1', '2', '3', '4', '5'] }, /^São 5 destaques e o limite é 4\./],
    ];
    for (const [corpo, frase] of casos) {
      const r = await chamar('PATCH', `/estudio/pecas/${id}`, { legenda: 'não entra', ...corpo });
      assert.equal(r.status, 422, JSON.stringify(corpo));
      assert.match(r.corpo.detalhes.join('\n'), frase);
    }
    const depois = banco.linhas('pecas').find((p) => p.id === id)!;
    for (const c of ['titulo', 'chamada', 'hashtags', 'destaques', 'legenda']) assert.deepEqual(depois[c], antes[c], c);
    // No limite, grava inteiro.
    const r = await chamar('PATCH', `/estudio/pecas/${id}`, { titulo: 't'.repeat(80), chamada: 'c'.repeat(120), destaques: ['d'.repeat(24), '2', '3', '4'] });
    assert.equal(r.status, 200, JSON.stringify(r.corpo));
    assert.deepEqual([r.corpo.titulo.length, r.corpo.chamada.length, r.corpo.destaques.length, r.corpo.destaques[0].length], [80, 120, 4, 24]);
  });
});

test('#501: o tema ou o destaque da Nova peça acima de 1.000 caracteres é recusado, não cortado', async () => {
  const banco = new BancoFalso(UNICOS);
  await comServidor(rotas, A, banco, {}, async (chamar) => {
    const r = await chamar('POST', '/estudio/pedido', { pedido: 'x'.repeat(1001), formatos: ['post_1x1'] });
    assert.equal(r.status, 422, JSON.stringify(r.corpo));
    assert.match(r.corpo.detalhes.join('\n'), /^O que você escreveu para a peça tem 1\.001 caracteres e o limite é 1\.000\. Tire 1 e prepare a peça de novo\.$/);
    assert.equal(banco.linhas('pecas').length, 0);
    assert.equal((await chamar('POST', '/estudio/pedido', { pedido: 'x'.repeat(1000), formatos: ['post_1x1'] })).corpo.pecas[0].pedido.length, 1000);
  });
});

test('#501: duas aprovações simultâneas dão um 200, um 409 PECA_MUDOU e um só evento de peça pronta', async () => {
  const banco = new BancoFalso(UNICOS);
  await comServidor(rotas, A, banco, {}, async (chamar) => {
    const id = await peca(chamar);
    eventos.length = 0;
    // As duas passam pela leitura da peça antes de qualquer uma gravar (a corrida de verdade, sem depender da sorte).
    let chegaram = 0;
    let abrir!: () => void;
    const barreira = new Promise<void>((ok) => (abrir = ok));
    const dados = banco.dados.bind(banco);
    banco.dados = ((...args: Parameters<typeof dados>) => {
      const h = dados(...args);
      const listar = h.listar.bind(h);
      h.listar = async (...a: Parameters<typeof listar>) => {
        if (a[0] === 'peca_arquivos') {
          if (++chegaram === 2) abrir();
          await barreira;
        }
        return listar(...a);
      };
      return h;
    }) as typeof banco.dados;
    const r = await Promise.all([chamar('POST', `/estudio/pecas/${id}/aprovar`), chamar('POST', `/estudio/pecas/${id}/aprovar`)]);
    assert.deepEqual(r.map((x) => x.status).sort(), [200, 409], JSON.stringify(r.map((x) => x.corpo)));
    assert.equal(r.find((x) => x.status === 409)!.corpo.codigo, 'PECA_MUDOU');
    assert.deepEqual(eventos.filter((e) => e === 'peca_pronta'), ['peca_pronta']);
  });
});

test('#501: peça antiga acima do limite com as hashtags não é aprovada, e a pendência diz o que fazer', async () => {
  const banco = new BancoFalso(UNICOS);
  await comServidor(rotas, A, banco, {}, async (chamar) => {
    const id = await peca(chamar);
    const linha = banco.linhas('pecas').find((p) => p.id === id)!;
    linha.legenda = 'a'.repeat(2195);
    linha.hashtags = '#casas';
    const r = await chamar('POST', `/estudio/pecas/${id}/aprovar`);
    assert.equal(r.status, 422);
    assert.deepEqual(r.corpo.detalhes, ['A legenda com as hashtags tem 2.203 caracteres e o limite do Instagram é 2.200. Tire 3 do texto e salve antes de aprovar.']);
    assert.equal(linha.legenda.length, 2195);
  });
});

/** Segura, uma vez, o request que chamar `metodo` na tabela: ele já leu a peça e ainda não gravou. */
function segurar(banco: BancoFalso, metodo: 'buscar' | 'listar', tabela: string) {
  let chegou!: () => void;
  let soltar!: () => void;
  const parou = new Promise<void>((ok) => (chegou = ok));
  const solto = new Promise<void>((ok) => (soltar = ok));
  let usado = false;
  const dados = banco.dados.bind(banco);
  banco.dados = ((...args: Parameters<typeof dados>) => {
    const h = dados(...args);
    const original = h[metodo].bind(h);
    h[metodo] = async (...a: any[]) => {
      const r = await original(...a);
      if (!usado && a[0] === tabela) {
        usado = true;
        chegou();
        await solto;
      }
      return r;
    };
    return h;
  }) as typeof banco.dados;
  return { parou, soltar };
}

for (const creciDoPerfil of [null, '12345-DF']) {
  test(`#501: a edição salva enquanto a peça é aprovada não é desfeita (${creciDoPerfil ? 'com CRECI a acrescentar' : 'sem CRECI'})`, async () => {
    const banco = new BancoFalso(UNICOS);
    if (creciDoPerfil) await banco.dados(100).criar('perfis_corretor', { usuario_id: 1, creci: creciDoPerfil });
    await comServidor(rotas, A, banco, {}, async (chamar) => {
      const id = await peca(chamar);
      eventos.length = 0;
      const aprovacao = segurar(banco, 'listar', 'peca_arquivos');
      const aprovar = chamar('POST', `/estudio/pecas/${id}/aprovar`);
      await aprovacao.parou;
      assert.equal((await chamar('PATCH', `/estudio/pecas/${id}`, { legenda: 'legenda nova' })).status, 200);
      aprovacao.soltar();
      const r = await aprovar;
      assert.equal(r.status, 409, JSON.stringify(r.corpo));
      assert.equal(r.corpo.codigo, 'PECA_MUDOU');
      const linha = banco.linhas('pecas').find((p) => p.id === id)!;
      assert.deepEqual([linha.legenda, linha.estado], ['legenda nova', 'rascunho']);
      assert.deepEqual(eventos, []);
    });
  });
}

test('#501: a peça aprovada entre a leitura e a gravação da edição volta a rascunho com o texto novo', async () => {
  const banco = new BancoFalso(UNICOS);
  await comServidor(rotas, A, banco, {}, async (chamar) => {
    const id = await peca(chamar);
    const edicao = segurar(banco, 'buscar', 'pecas');
    const editar = chamar('PATCH', `/estudio/pecas/${id}`, { legenda: 'legenda nova' });
    await edicao.parou;
    assert.equal((await chamar('POST', `/estudio/pecas/${id}/aprovar`)).status, 200);
    edicao.soltar();
    const r = await editar;
    assert.equal(r.status, 200, JSON.stringify(r.corpo));
    const linha = banco.linhas('pecas').find((p) => p.id === id)!;
    assert.deepEqual([linha.legenda, linha.estado, linha.aprovada_em], ['legenda nova', 'rascunho', null]);
  });
});

test('#501: a peça que começa a publicar entre a leitura e a gravação da edição não muda', async () => {
  const banco = new BancoFalso(UNICOS);
  await comServidor(rotas, A, banco, {}, async (chamar) => {
    const id = await peca(chamar);
    assert.equal((await chamar('POST', `/estudio/pecas/${id}/aprovar`)).status, 200);
    const linha = banco.linhas('pecas').find((p) => p.id === id)!;
    const edicao = segurar(banco, 'buscar', 'pecas');
    const editar = chamar('PATCH', `/estudio/pecas/${id}`, { legenda: 'legenda nova' });
    await edicao.parou;
    linha.estado = 'publicando';
    const antes = { ...linha };
    edicao.soltar();
    const r = await editar;
    assert.equal(r.status, 409, JSON.stringify(r.corpo));
    assert.equal(r.corpo.codigo, 'PECA_TRAVADA');
    assert.deepEqual(linha, antes);
  });
});

test('#501: a legenda da IA cede o lugar das hashtags, e as duas juntas cabem no limite do Instagram', () => {
  const padrao = textosPadrao(null, 'destaque', null);
  const longas = Array.from({ length: 8 }, (_, i) => `${'h'.repeat(38)}${i}`);
  for (const hashtags of [longas, []]) {
    const t = textosDaIa({ legenda: 'a'.repeat(2500), hashtags }, hashtags.length ? padrao : { ...padrao, hashtags: longas.map((h) => `#${h}`) });
    assert.equal(t.hashtags.length, 8);
    assert.equal(textoPublicado(t.legenda, t.hashtags.join(' ')).length, LIMITE_LEGENDA);
  }
  const comPadrao = textosDaIa({ legenda: 'a'.repeat(2500) }, padrao);
  assert.deepEqual(comPadrao.hashtags, padrao.hashtags);
  assert.equal(comPadrao.legenda.length, 2000);
});
