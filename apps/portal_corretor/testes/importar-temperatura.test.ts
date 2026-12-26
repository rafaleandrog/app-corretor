import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rotas } from '../backend/rotas';
import { BancoFalso, comServidor, type Ator } from './apoio';

// #495 (T1-04): a temperatura que veio na planilha é escolha do corretor, como a do cadastro à mão.

const UNICOS = { contatos: ['telefone'], etapas_funil: ['pipeline+nome'], origens: ['canal+campanha'] };
const A: Ator = { usuario: 1, conta: 100, papeis: ['corretor'] };
const B: Ator = { usuario: 2, conta: 200, papeis: ['corretor'] };

type Chamar = (m: string, c: string, corpo?: unknown) => Promise<{ status: number; corpo: any }>;

const fone = (n: number) => `6199000${String(n).padStart(4, '0')}`;
const importar = async (chamar: Chamar, linhas: unknown[], modo = 'pular') => {
  const r = await chamar('POST', '/contatos/importar', { linhas, modo });
  assert.equal(r.status, 200);
  return r.corpo;
};
const contato = (banco: BancoFalso, nome: string) => banco.linhas('contatos').find((c) => c.nome === nome)!;
const historico = (banco: BancoFalso, id: number) => banco.linhas('classificacoes').filter((c) => c.contato_id === id).map((c) => `${c.temperatura}/${c.autor}`);
const temp = (c: Record<string, any>) => [c.temperatura, c.temperatura_autor];
const anotar = async (chamar: Chamar, id: number) => assert.equal((await chamar('POST', `/contatos/${id}/notas`, { texto: 'liguei' })).status, 201);

async function cenario(passo: (chamar: Chamar, banco: BancoFalso) => Promise<void>) {
  const banco = new BancoFalso(UNICOS);
  await comServidor(rotas, A, banco, {}, (chamar) => passo(chamar, banco));
}

test('importado "quente" e "frio": a nota não troca a temperatura, autor corretor, uma linha de histórico', () =>
  cenario(async (chamar, banco) => {
    await importar(chamar, [
      { nome: 'Quente', telefone: fone(1), temperatura: 'quente' },
      { nome: 'Frio', telefone: fone(2), temperatura: 'frio' },
    ]);
    for (const [nome, t] of [['Quente', 'quente'], ['Frio', 'frio']]) {
      const id = contato(banco, nome).id;
      assert.deepEqual(temp(contato(banco, nome)), [t, 'corretor']);
      await anotar(chamar, id);
      assert.deepEqual(temp(contato(banco, nome)), [t, 'corretor']);
      assert.deepEqual(historico(banco, id), [`${t}/corretor`]);
    }
  }));

test('linha sem temperatura segue pela regra, no novo e no que já existe', () =>
  cenario(async (chamar, banco) => {
    await importar(chamar, [{ nome: 'Sem', telefone: fone(3) }]);
    const c = contato(banco, 'Sem');
    assert.equal(c.temperatura_autor, 'regra');
    const antes = [temp(c), historico(banco, c.id)];
    for (const modo of ['atualizar_vazios', 'sobrescrever']) await importar(chamar, [{ nome: 'Sem', telefone: fone(3), temperatura: '' }], modo);
    assert.deepEqual([temp(contato(banco, 'Sem')), historico(banco, c.id)], antes);
  }));

test('Completar: a da regra é trocada pela da planilha; a escolhida pelo corretor fica', () =>
  cenario(async (chamar, banco) => {
    await importar(chamar, [{ nome: 'DaRegra', telefone: fone(4) }]);
    await importar(chamar, [{ nome: 'DoCorretor', telefone: fone(5), temperatura: 'frio' }]);
    const regra = contato(banco, 'DaRegra').id;
    const meu = contato(banco, 'DoCorretor').id;
    await importar(
      chamar,
      [
        { nome: 'DaRegra', telefone: fone(4), temperatura: 'quente' },
        { nome: 'DoCorretor', telefone: fone(5), temperatura: 'quente' },
      ],
      'atualizar_vazios',
    );
    await anotar(chamar, regra);
    await anotar(chamar, meu);
    assert.deepEqual(temp(contato(banco, 'DaRegra')), ['quente', 'corretor']);
    assert.deepEqual(temp(contato(banco, 'DoCorretor')), ['frio', 'corretor']);
    assert.deepEqual(historico(banco, meu), ['frio/corretor']);
    assert.equal(historico(banco, regra).filter((h) => h === 'quente/corretor').length, 1);
  }));

test('Completar: temperatura preenchida sem autor (importação antiga) não é da regra e fica', () =>
  cenario(async (chamar, banco) => {
    await importar(chamar, [{ nome: 'Antigo', telefone: fone(6) }]);
    Object.assign(contato(banco, 'Antigo'), { temperatura: 'frio', temperatura_autor: null });
    await importar(chamar, [{ nome: 'Antigo', telefone: fone(6), temperatura: 'quente' }], 'atualizar_vazios');
    assert.deepEqual(temp(contato(banco, 'Antigo')), ['frio', null]);
  }));

test('Substituir: a planilha vence, com autor corretor; reimportar o mesmo não repete histórico nem apaga o motivo', () =>
  cenario(async (chamar, banco) => {
    await importar(chamar, [{ nome: 'Ana', telefone: fone(7), temperatura: 'frio' }]);
    const id = contato(banco, 'Ana').id;
    const linha = [{ nome: 'Ana', telefone: fone(7), temperatura: 'quente' }];
    await importar(chamar, linha, 'sobrescrever');
    await anotar(chamar, id);
    assert.deepEqual(temp(contato(banco, 'Ana')), ['quente', 'corretor']);
    Object.assign(contato(banco, 'Ana'), { temperatura_motivo: 'Vai fechar' });
    await importar(chamar, linha, 'sobrescrever');
    assert.equal(contato(banco, 'Ana').temperatura_motivo, 'Vai fechar');
    assert.deepEqual(historico(banco, id), ['frio/corretor', 'quente/corretor']);
  }));

test('Pular não mexe na temperatura', () =>
  cenario(async (chamar, banco) => {
    await importar(chamar, [{ nome: 'Ana', telefone: fone(8) }]);
    const antes = temp(contato(banco, 'Ana'));
    await importar(chamar, [{ nome: 'Ana', telefone: fone(8), temperatura: 'quente' }]);
    assert.deepEqual(temp(contato(banco, 'Ana')), antes);
  }));

test('falha ao gravar o histórico não deixa a linha pela metade', () =>
  cenario(async (chamar, banco) => {
    await importar(chamar, [{ nome: 'Ana', telefone: fone(9) }]);
    const antes = { ...contato(banco, 'Ana') };
    const linhas = banco.linhas('classificacoes');
    const push = linhas.push.bind(linhas);
    linhas.push = () => {
      throw new Error('falhou');
    };
    for (const [modo, linha] of [
      ['sobrescrever', { nome: 'Ana Nova', telefone: fone(9), temperatura: 'quente' }],
      ['pular', { nome: 'Bia', telefone: fone(10), temperatura: 'quente' }],
    ] as const) {
      assert.equal((await chamar('POST', '/contatos/importar', { linhas: [linha], modo })).status, 500);
    }
    linhas.push = push;
    assert.deepEqual(banco.linhas('contatos').map((c) => [c.nome, ...temp(c)]), [[antes.nome, ...temp(antes)]]);
  }));

test('a importação de outra conta não toca o contato desta', async () => {
  const banco = new BancoFalso({ ...UNICOS, contatos: [] });
  await comServidor(rotas, A, banco, {}, async (chamar) => {
    await importar(chamar, [{ nome: 'Ana', telefone: fone(11), temperatura: 'frio' }]);
  });
  await comServidor(rotas, B, banco, {}, async (chamar) => {
    await importar(chamar, [{ nome: 'Ana', telefone: fone(11), temperatura: 'quente' }], 'sobrescrever');
  });
  assert.deepEqual(banco.linhas('contatos').map((c) => [c.conta_id, c.temperatura]), [[100, 'frio'], [200, 'quente']]);
  assert.deepEqual(banco.linhas('classificacoes').map((c) => [c.conta_id, c.temperatura]), [[100, 'frio'], [200, 'quente']]);
});
