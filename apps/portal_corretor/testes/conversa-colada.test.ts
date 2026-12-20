import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { rotas } from '../backend/rotas';
import { proporCadastro, textoDaEntradaColada } from '../backend/conversa-colada';
import { AVISO_LGPD_CADASTRO, LIMITE_CONVERSA_COLADA, sanearCadastro, validarConfirmacao, validarEntradaColada } from '../comum/conversa-colada';
import { BancoFalso, comServidor, type Ator } from './apoio';

// B15 (#376): colar uma conversa no Novo cliente rápido. O texto fica numa linha própria, o envelope leva só
// o ponteiro, o Mensageiro monta o cadastro (B11) e só a confirmação do corretor grava o contato.

const UNICOS = { contatos: ['telefone'], acoes_agente: ['chave_idempotencia'], agentes_conta: ['modelo'], origens: ['canal+campanha'] };
const A: Ator = { usuario: 1, conta: 100, papeis: ['corretor'] };
const B: Ator = { usuario: 2, conta: 200, papeis: ['corretor'] };
const semShell = {};
const TEXTO = 'Oi, aqui é a Marina Lopes (61) 99999-0000. Indicação da Paula. Quero um apartamento de 2 quartos na Asa Norte e visitar no sábado.';
const CADASTRO = { nome: 'Marina Lopes', telefone: '(61) 99999-0000', interesse: 'Apartamento de 2 quartos na Asa Norte', origem: 'indicacao', anotacao: 'Quer visitar no sábado.' };

const novo = () => new BancoFalso(UNICOS);
const ligar = (banco: BancoFalso, conta: number) => banco.dados(conta).criar('agentes_conta', { modelo: 'mensageiro', ligado: true, permissoes: {}, versao: 1 });
const retrato = (banco: BancoFalso) => JSON.stringify([...banco.tabelas]);
const COLAR = { texto: TEXTO, ciente_envio_ia: true };

/** O Mensageiro devolve o cadastro: o que a rota do plano (B11) faz com o passo `cadastrar` desta entrada. */
async function mensageiroPropoe(banco: BancoFalso, conta: number, acaoId: number, cadastro: unknown = CADASTRO) {
  const acao = banco.linhas('acoes_agente').find((l) => l.id === acaoId)!;
  return banco.dados(conta).transaction((trx: any) => proporCadastro(trx, acao, cadastro, 'Cadastro da conversa colada.', 52));
}

test('B15 puro: a entrada precisa do "ciente" e de texto até o limite; o cadastro do agente é limpo; a confirmação exige nome e telefone', () => {
  assert.equal(validarEntradaColada({ texto: TEXTO, ciente_envio_ia: true }).ok, true);
  assert.equal(validarEntradaColada({ texto: TEXTO }).ok, false, 'sem ciente');
  assert.equal(validarEntradaColada({ texto: TEXTO, ciente_envio_ia: 'sim' }).ok, false, 'ciente só vale true');
  assert.equal(validarEntradaColada({ texto: '   ', ciente_envio_ia: true }).ok, false, 'texto vazio');
  assert.equal(validarEntradaColada({ texto: 'a'.repeat(LIMITE_CONVERSA_COLADA), ciente_envio_ia: true }).ok, true);
  assert.equal(validarEntradaColada({ texto: 'a'.repeat(LIMITE_CONVERSA_COLADA + 1), ciente_envio_ia: true }).ok, false);
  assert.equal(validarEntradaColada(null).ok, false);
  const c = sanearCadastro({ ...CADASTRO, recuo_c: 1, nome: ' Marina ', origem: 'outra_coisa', telefone: '123' });
  assert.deepEqual(Object.keys(c).sort(), ['anotacao', 'interesse', 'nome', 'origem', 'telefone']);
  assert.equal(c.nome, 'Marina');
  assert.equal(c.origem, null, 'origem fora da lista');
  assert.equal(c.telefone, null, 'telefone inválido');
  assert.equal(sanearCadastro({ telefone: '(61) 99999-0000' }).telefone, '+5561999990000');
  assert.equal(validarConfirmacao({ nome: 'Ana', telefone: '61988887777' }).ok, true);
  assert.equal(validarConfirmacao({ nome: '', telefone: '61988887777' }).ok, false);
  assert.equal(validarConfirmacao({ nome: 'Ana' }).ok, false);
  assert.equal(validarConfirmacao({ nome: 'Ana', telefone: '61988887777', consentimento: 'sim' }).ok, false);
});

test('B15: o aviso de LGPD da resposta é o mesmo do cadastro manual da tela', () => {
  const tela = readFileSync(new URL('../frontend/telas/clientes.ts', import.meta.url), 'utf8');
  assert.ok(tela.includes(`export const AVISO_LGPD = '${AVISO_LGPD_CADASTRO}'`));
});

test('B15: sem "ciente_envio_ia", sem texto ou com texto grande demais, 422 e nada é gravado nem vai ao Mensageiro', async () => {
  const banco = novo();
  await ligar(banco, 100);
  const antes = retrato(banco);
  await comServidor(rotas, A, banco, semShell, async (chamar) => {
    for (const corpo of [{ texto: TEXTO }, { texto: TEXTO, ciente_envio_ia: false }, { ciente_envio_ia: true }, { texto: 'x'.repeat(LIMITE_CONVERSA_COLADA + 1), ciente_envio_ia: true }, {}]) {
      const r = await chamar('POST', '/entradas/conversa-colada', corpo);
      assert.equal(r.status, 422, JSON.stringify(corpo).slice(0, 80));
    }
  });
  assert.equal(retrato(banco), antes);
});

test('B15: Mensageiro desligado ou sem linha: 409 na hora, com o motivo, e nada é gravado', async () => {
  const banco = novo();
  await comServidor(rotas, A, banco, semShell, async (chamar) => {
    const sem = await chamar('POST', '/entradas/conversa-colada', COLAR);
    assert.equal(sem.status, 409);
    assert.equal(sem.corpo.motivo, 'O Mensageiro não está ligado. Preencha o cadastro à mão.');
  });
  await banco.dados(100).criar('agentes_conta', { modelo: 'mensageiro', ligado: false, permissoes: {}, versao: 1 });
  const antes = retrato(banco);
  await comServidor(rotas, A, banco, semShell, async (chamar) => {
    assert.equal((await chamar('POST', '/entradas/conversa-colada', COLAR)).status, 409);
  });
  assert.equal(retrato(banco), antes);
});

test('B15: o texto vira envelope `app` do corretor, `cadastrar` a planejar, com o ponteiro; o texto não é copiado e nenhum contato, negócio ou tarefa nasce', async () => {
  const banco = novo();
  await ligar(banco, 100);
  await comServidor(rotas, A, banco, semShell, async (chamar) => {
    const r = await chamar('POST', '/entradas/conversa-colada', COLAR);
    assert.equal(r.status, 202, JSON.stringify(r.corpo));
    assert.equal(r.corpo.estado, 'a_planejar');
    const a = banco.linhas('acoes_agente')[0];
    assert.equal(a.id, r.corpo.id);
    assert.deepEqual([a.canal, a.remetente.papel, a.remetente.usuario_id, a.tipo_acao, a.estado, a.destino, a.agente], ['app', 'corretor', 1, 'cadastrar', 'a_planejar', 'mensageiro', 'app']);
    assert.deepEqual(a.entrada_ref, { tabela: 'entradas_coladas', id: banco.linhas('entradas_coladas')[0].id });
    assert.equal(a.classificado_por.nivel, 'regra');
    assert.ok(!JSON.stringify(a).includes('Marina Lopes') && !JSON.stringify(a).includes('99999'), 'o texto não é copiado para o envelope');
    const entrada = banco.linhas('entradas_coladas')[0];
    assert.equal(entrada.texto, TEXTO);
    assert.equal(entrada.ciente_envio_ia, true);
    for (const t of ['contatos', 'negocios', 'atividades', 'linha_do_tempo']) assert.equal(banco.linhas(t).length, 0, t);
    const lida = await chamar('GET', `/entradas/${r.corpo.id}`);
    assert.deepEqual(lida.corpo, { id: r.corpo.id, estado: 'a_planejar' });
    // O Mensageiro lê o texto só pelo ponteiro.
    assert.equal(await textoDaEntradaColada(banco.dados(100), a.entrada_ref), TEXTO);
    assert.equal(await textoDaEntradaColada(banco.dados(200), a.entrada_ref), null, 'outra conta não lê o texto');
  });
});

test('B15: o cadastro sugerido vem com o aviso de LGPD e o duplicado; antes da confirmação nenhum contato existe', async () => {
  const banco = novo();
  await ligar(banco, 100);
  await comServidor(rotas, A, banco, semShell, async (chamar) => {
    const id = (await chamar('POST', '/entradas/conversa-colada', COLAR)).corpo.id;
    await mensageiroPropoe(banco, 100, id);
    const r = await chamar('GET', `/entradas/${id}`);
    assert.equal(r.status, 200);
    assert.equal(r.corpo.estado, 'proposta');
    assert.deepEqual(r.corpo.cadastro_sugerido, { nome: 'Marina Lopes', telefone: '+5561999990000', interesse: 'Apartamento de 2 quartos na Asa Norte', origem: 'indicacao', anotacao: 'Quer visitar no sábado.' });
    assert.equal(r.corpo.duplicado_de, null);
    assert.equal(r.corpo.aviso_lgpd, AVISO_LGPD_CADASTRO);
    assert.equal(banco.linhas('contatos').length, 0);
    // A proposta espera na tela do cadastro: não entra em "Para você" nem na contagem.
    const pv = await chamar('GET', '/para-voce');
    assert.equal(pv.corpo.decisoes.total, 0);
    assert.equal(pv.corpo.decisoes.itens.length, 0);
    assert.equal((await chamar('POST', `/para-voce/${id}/decidir`, { decisao: 'descartar' })).status, 409);
    // Telefone que já existe na conta: a resposta aponta o duplicado.
    const existente = await banco.dados(100).criar('contatos', { nome: 'Marina (antiga)', telefone: '+5561999990000', papeis: 'comprador', responsavel_id: 1 });
    assert.equal((await chamar('GET', `/entradas/${id}`)).corpo.duplicado_de, existente.id);
  });
});

test('B15: o Mensageiro só propõe: o passo `cadastrar` nunca vira executada, e a proposta só vale uma vez', async () => {
  const banco = novo();
  await ligar(banco, 100);
  await banco.dados(100).atualizar('agentes_conta', banco.linhas('agentes_conta')[0].id, { permissoes: { cadastrar: { delegado: true, por_id: 1, em: new Date().toISOString() } } });
  await comServidor(rotas, A, banco, semShell, async (chamar) => {
    const id = (await chamar('POST', '/entradas/conversa-colada', COLAR)).corpo.id;
    const feita = await mensageiroPropoe(banco, 100, id);
    assert.equal(feita?.estado, 'proposta', 'mesmo com `cadastrar` delegado');
    assert.equal(await mensageiroPropoe(banco, 100, id), null, 'só enquanto está a planejar');
    assert.equal(banco.linhas('contatos').length, 0);
  });
});

test('B15: confirmar grava o contato com a origem e a anotação, o consentimento pedido e apaga o texto; confirmar de novo não cria outro', async () => {
  const banco = novo();
  await ligar(banco, 100);
  await comServidor(rotas, A, banco, semShell, async (chamar) => {
    const id = (await chamar('POST', '/entradas/conversa-colada', COLAR)).corpo.id;
    // Antes da proposta não há o que confirmar.
    assert.equal((await chamar('POST', `/entradas/${id}/confirmar`, { nome: 'Marina', telefone: '61999990000' })).status, 409);
    await mensageiroPropoe(banco, 100, id);
    // O corretor muda o nome; sem nome ou telefone, 422 e nada grava.
    assert.equal((await chamar('POST', `/entradas/${id}/confirmar`, { nome: '', telefone: '61999990000' })).status, 422);
    assert.equal(banco.linhas('contatos').length, 0);
    const origem = await banco.dados(100).criar('origens', { canal: 'indicacao', campanha: null });
    const corpo = { nome: 'Marina Lopes Souza', telefone: '(61) 99999-0000', interesse: 'Apto 2 quartos', origem_id: origem.id, anotacao: 'Visita no sábado.', consentimento: true };
    const r = await chamar('POST', `/entradas/${id}/confirmar`, corpo);
    assert.equal(r.status, 201, JSON.stringify(r.corpo));
    const c = banco.linhas('contatos');
    assert.equal(c.length, 1);
    assert.deepEqual([c[0].id, c[0].nome, c[0].telefone, c[0].origem_id, c[0].responsavel_id], [r.corpo.contato_id, 'Marina Lopes Souza', '+5561999990000', origem.id, 1]);
    assert.equal(c[0].observacoes, 'Interesse: Apto 2 quartos\nVisita no sábado.');
    assert.ok(c[0].consentimento_em);
    assert.equal(banco.linhas('consentimentos').filter((x) => x.contato_id === c[0].id).length, 1);
    const a = banco.linhas('acoes_agente')[0];
    assert.deepEqual([a.estado, a.aprovado_por_id, a.refs.contato_id, a.efeito.contato.id], ['executada', 1, c[0].id, c[0].id]);
    assert.equal(a.sugestao, null, 'o cadastro sugerido não fica no envelope');
    const e = banco.linhas('entradas_coladas')[0];
    assert.deepEqual([e.texto, e.contato_id], [null, c[0].id]);
    assert.ok(e.texto_apagado_em && e.confirmado_em);
    // Duas vezes a mesma entrada: o mesmo contato, nada novo.
    const de_novo = await chamar('POST', `/entradas/${id}/confirmar`, corpo);
    assert.equal(de_novo.status, 200);
    assert.deepEqual(de_novo.corpo, { contato_id: r.corpo.contato_id, repetido: true });
    assert.equal(banco.linhas('contatos').length, 1);
    assert.equal(banco.linhas('consentimentos').length, 1);
    const lida = await chamar('GET', `/entradas/${id}`);
    assert.deepEqual([lida.corpo.estado, lida.corpo.contato_id], ['executada', c[0].id]);
  });
});

test('B15: telefone que já existe junta ao contato, sem criar outro e sem apagar o que ele tinha', async () => {
  const banco = novo();
  await ligar(banco, 100);
  const existente = await banco.dados(100).criar('contatos', { nome: 'Marina Lopes', telefone: '+5561999990000', papeis: 'proprietario', observacoes: 'Nota antiga.', responsavel_id: 1 });
  await comServidor(rotas, A, banco, semShell, async (chamar) => {
    const id = (await chamar('POST', '/entradas/conversa-colada', COLAR)).corpo.id;
    await mensageiroPropoe(banco, 100, id);
    const r = await chamar('POST', `/entradas/${id}/confirmar`, { nome: 'Outro Nome', telefone: '61999990000', interesse: 'Apto', anotacao: 'Quer visitar.' });
    assert.equal(r.status, 200, JSON.stringify(r.corpo));
    assert.deepEqual(r.corpo, { contato_id: existente.id, junto: true });
    const c = banco.linhas('contatos');
    assert.equal(c.length, 1);
    assert.equal(c[0].nome, 'Marina Lopes', 'o nome que já estava fica');
    assert.equal(c[0].observacoes, 'Nota antiga.\n\nInteresse: Apto\nQuer visitar.');
    const a = banco.linhas('acoes_agente')[0];
    assert.equal(a.estado, 'executada');
    assert.equal(a.efeito, null, 'o contato já existia: nada a desfazer');
  });
});

test('B15: Mensageiro que não montou o cadastro: a tela vê o motivo e não confirma', async () => {
  const banco = novo();
  await ligar(banco, 100);
  await comServidor(rotas, A, banco, semShell, async (chamar) => {
    const id = (await chamar('POST', '/entradas/conversa-colada', COLAR)).corpo.id;
    await banco.dados(100).atualizar('acoes_agente', id, { estado: 'escalada', por_que_parou: 'Não achei nome nem telefone na conversa.' });
    const r = await chamar('GET', `/entradas/${id}`);
    assert.deepEqual([r.status, r.corpo.estado, r.corpo.motivo], [200, 'escalada', 'Não achei nome nem telefone na conversa.']);
    assert.equal((await chamar('POST', `/entradas/${id}/confirmar`, { nome: 'Ana', telefone: '61988887777' })).status, 409);
    assert.equal(banco.linhas('contatos').length, 0);
  });
});

test('B15 isolamento: a entrada colada só existe na conta ativa; ler ou confirmar a de outra conta é "não encontrado"; os outros papéis não entram', async () => {
  const banco = novo();
  await ligar(banco, 100);
  const id = await comServidor(rotas, A, banco, semShell, async (chamar) => {
    const feito = (await chamar('POST', '/entradas/conversa-colada', COLAR)).corpo.id;
    await mensageiroPropoe(banco, 100, feito);
    return feito;
  });
  const antes = retrato(banco);
  await comServidor(rotas, B, banco, semShell, async (chamar) => {
    const lida = await chamar('GET', `/entradas/${id}`);
    assert.equal(lida.status, 404);
    assert.ok(!JSON.stringify(lida.corpo).includes('Marina'));
    assert.equal((await chamar('POST', `/entradas/${id}/confirmar`, { nome: 'Marina', telefone: '61999990000' })).status, 404);
    // B não colou nada: o Mensageiro dele está desligado e a rota responde na hora, sem tocar na conta de A.
    assert.equal((await chamar('POST', '/entradas/conversa-colada', COLAR)).status, 409);
  });
  assert.equal(retrato(banco), antes, 'B não mudou nada de A');
  for (const papeis of [['negociador'], ['cliente'], ['mensageiro'], []]) {
    await comServidor(rotas, { usuario: 5, conta: 100, papeis }, banco, semShell, async (chamar) => {
      for (const [m, c, corpo] of [['POST', '/entradas/conversa-colada', COLAR], ['GET', `/entradas/${id}`], ['POST', `/entradas/${id}/confirmar`, { nome: 'Ana', telefone: '61988887777' }]] as const) {
        assert.equal((await chamar(m, c, corpo)).status, 403, `${papeis.join(',') || 'sem papel'} ${m} ${c}`);
      }
    });
  }
  assert.equal(retrato(banco), antes);
  await comServidor(rotas, A, banco, semShell, async (chamar) => assert.equal((await chamar('GET', `/entradas/${id}`)).status, 200, 'controle positivo: A lê a própria'));
});

test('B15 ponta a ponta no código: o Mensageiro lê o texto colado pela fila, devolve o plano com `cadastrar` e o app só propõe, mesmo delegado; o corretor confirma', async () => {
  const banco = novo();
  await banco.dados(100).criar('agentes_conta', { modelo: 'mensageiro', ligado: true, permissoes: { cadastrar: { delegado: true, por_id: 1, em: new Date().toISOString() } }, versao: 1 });
  const MENSAGEIRO: Ator = { usuario: 52, conta: 100, papeis: ['mensageiro'] };
  const id = await comServidor(rotas, A, banco, semShell, async (chamar) => (await chamar('POST', '/entradas/conversa-colada', COLAR)).corpo.id as number);
  const plano = { passos: [{ tipo_acao: 'cadastrar', parametros: { cadastro: CADASTRO } }], precisa_aprovacao: false, motivo: 'Cadastro da conversa.', certeza: 'alta' };
  await comServidor(rotas, MENSAGEIRO, banco, semShell, async (chamar) => {
    const fila = await chamar('GET', '/agentes/mensageiro/fila');
    assert.equal(fila.corpo.itens.length, 1);
    const ctx = await chamar('GET', `/agentes/envelopes/${id}/contexto`);
    assert.equal(ctx.status, 200, JSON.stringify(ctx.corpo));
    assert.equal(ctx.corpo.entrada.texto, TEXTO);
    assert.equal(ctx.corpo.entrada.de_terceiro, true);
    assert.equal((await chamar('POST', `/agentes/envelopes/${id}/plano`, { ...plano, passos: [{ tipo_acao: 'cadastrar', parametros: { cadastro: { ...CADASTRO, recuo_c: 1 } } }] })).status, 422, 'campo a mais no cadastro');
    const r = await chamar('POST', `/agentes/envelopes/${id}/plano`, plano);
    assert.equal(r.status, 200, JSON.stringify(r.corpo));
    assert.equal(r.corpo.estado, 'proposta');
    assert.equal(banco.linhas('contatos').length, 0, 'nada gravado antes da confirmação');
    assert.equal((await chamar('POST', `/agentes/envelopes/${id}/plano`, plano)).corpo.repetido, true, 'o mesmo plano de novo não muda nada');
  });
  await comServidor(rotas, A, banco, semShell, async (chamar) => {
    assert.equal((await chamar('GET', `/entradas/${id}`)).corpo.cadastro_sugerido.nome, 'Marina Lopes');
    assert.equal((await chamar('GET', '/para-voce')).corpo.decisoes.total, 0);
    assert.equal((await chamar('POST', `/entradas/${id}/confirmar`, { nome: 'Marina Lopes', telefone: '61999990000' })).status, 201);
  });
  // Plano sem cadastro: o corretor preenche à mão.
  const id2 = await comServidor(rotas, A, banco, semShell, async (chamar) => (await chamar('POST', '/entradas/conversa-colada', COLAR)).corpo.id as number);
  await comServidor(rotas, MENSAGEIRO, banco, semShell, async (chamar) => {
    assert.equal((await chamar('POST', `/agentes/envelopes/${id2}/plano`, { passos: [{ tipo_acao: 'registrar', parametros: { texto: 'x' } }], precisa_aprovacao: false, motivo: 'Sem dados.' })).corpo.estado, 'escalada');
  });
  await comServidor(rotas, A, banco, semShell, async (chamar) => assert.equal((await chamar('GET', `/entradas/${id2}`)).corpo.estado, 'escalada'));
});

test('B15 revisão: depois de confirmar o Mensageiro não alcança mais a entrada; o motivo do agente não vai ao envelope; o texto não confirmado some em 30 dias', async () => {
  const banco = novo();
  await ligar(banco, 100);
  const MENSAGEIRO: Ator = { usuario: 52, conta: 100, papeis: ['mensageiro'] };
  const existente = await banco.dados(100).criar('contatos', { nome: 'Marina', telefone: '+5561999990000', papeis: 'comprador', responsavel_id: 1 });
  const id = await comServidor(rotas, A, banco, semShell, async (chamar) => (await chamar('POST', '/entradas/conversa-colada', COLAR)).corpo.id as number);
  const plano = { passos: [{ tipo_acao: 'cadastrar', parametros: { cadastro: CADASTRO } }], precisa_aprovacao: false, motivo: 'Marina Lopes 61 99999-0000 quer apto' };
  await comServidor(rotas, MENSAGEIRO, banco, semShell, async (chamar) => {
    assert.equal((await chamar('POST', `/agentes/envelopes/${id}/plano`, plano)).status, 200);
  });
  assert.ok(!JSON.stringify(banco.linhas('acoes_agente')[0].resumo).includes('Marina'), 'o motivo livre do agente não vira resumo');
  assert.ok(!JSON.stringify(banco.linhas('acoes_agente')[0].sugestao).includes('quer apto'), 'nem fica no envelope dentro da marca do plano');
  await comServidor(rotas, MENSAGEIRO, banco, semShell, async (chamar) => {
    assert.equal((await chamar('POST', `/agentes/envelopes/${id}/plano`, plano)).corpo.repetido, true, 'a reentrega continua reconhecida pela marca');
  });
  await comServidor(rotas, A, banco, semShell, async (chamar) => {
    assert.equal((await chamar('POST', `/entradas/${id}/confirmar`, { nome: 'Marina', telefone: '61999990000' })).status, 200);
    assert.ok(banco.linhas('linha_do_tempo').some((l) => l.contato_id === existente.id && l.tipo === 'contato.atualizado'));
  });
  await comServidor(rotas, MENSAGEIRO, banco, semShell, async (chamar) => {
    assert.equal((await chamar('GET', `/agentes/envelopes/${id}/contexto`)).status, 404, 'o contexto do contato não é mais alcançável');
  });
  // Texto de uma conversa que ninguém confirmou.
  const id2 = await comServidor(rotas, A, banco, semShell, async (chamar) => (await chamar('POST', '/entradas/conversa-colada', COLAR)).corpo.id as number);
  const linha = banco.linhas('entradas_coladas').find((l) => l.texto)!;
  assert.ok(id2 && linha);
  const { apagarTextosColados } = await import('../backend/automacao');
  const depois = new Date(Date.now() + 31 * 86_400_000);
  const n = await banco.dados(100).transaction((trx: any) => apagarTextosColados(trx, 100, depois));
  assert.equal(n, 1);
  assert.equal(banco.linhas('entradas_coladas').find((l) => l.id === linha.id)!.texto, null);
});
