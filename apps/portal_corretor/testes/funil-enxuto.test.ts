import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rotas } from '../backend/rotas';
import { semearFunis } from '../backend/semente';
import { conferirLimiteAbertas, ETAPAS_PADRAO, MENSAGEM_LIMITE_ABERTAS, validarEtapas } from '../comum/crm';
import { ESTADOS_LEAD, estadoDaEtapa, estadoDoLead, MARCO_PADRAO, MARCOS, PLAYBOOK_PADRAO } from '../comum/funil';
import { BancoFalso, comServidor, type Ator } from './apoio';

// #281 (Estado da Arte M2): funil enxuto com 3 a 5 etapas em andamento e estado único do lead, derivado.
const UNICOS = { contatos: ['telefone'], etapas_funil: ['pipeline+nome'], origens: ['canal+campanha'], playbook_funil: ['etapa_id+temperatura'], perfis_corretor: ['usuario_id'], perfil_conta: ['chave'] };
const A: Ator = { usuario: 1, conta: 100, papeis: ['corretor'] };
const B: Ator = { usuario: 2, conta: 200, papeis: ['corretor'] };

/** A semente de antes da #281: o funil de compra com 9 etapas (7 em andamento). */
const NOVE = [
  ['Novo', 'aberta', 0.05, 'novo'], ['Em atendimento', 'aberta', 0.1, 'atendimento'], ['Qualificado', 'aberta', 0.2, 'qualificado'],
  ['Visita agendada', 'aberta', 0.35, 'visita'], ['Visitou', 'aberta', 0.5, 'visitou'], ['Proposta', 'aberta', 0.7, 'proposta'],
  ['Documentação', 'aberta', 0.9, 'documentacao'], ['Ganho', 'ganha', 1, null], ['Perdido', 'perdida', 0, null],
] as const;

async function contaComNove(banco: BancoFalso, conta: number) {
  const d = banco.dados(conta);
  for (const [ordem, [nome, tipo, probabilidade, marco]] of NOVE.entries()) {
    await d.criar('etapas_funil', { pipeline: 'compra', nome, tipo, probabilidade, ordem, marco, ativa: true });
  }
}

const compraDa = (banco: BancoFalso, conta: number) =>
  banco.linhas('etapas_funil').filter((e) => e.conta_id === conta && e.pipeline === 'compra').sort((a, b) => a.ordem - b.ordem);

test('#281 semente: conta nova tem 4 em andamento + Ganho + Perdido em compra e 7 em venda e captação; conta com 9 não muda', async () => {
  const compra = ETAPAS_PADRAO.filter((e) => e.pipeline === 'compra').map((e) => [e.nome, e.tipo, e.probabilidade]);
  assert.deepEqual(compra, [
    ['Novo', 'aberta', 0.05], ['Em atendimento', 'aberta', 0.15], ['Visita', 'aberta', 0.45], ['Proposta', 'aberta', 0.7], ['Ganho', 'ganha', 1], ['Perdido', 'perdida', 0],
  ]);
  assert.equal(ETAPAS_PADRAO.filter((e) => e.pipeline === 'venda_captacao').length, 7, 'venda e captação não muda');
  // Os quatro nomes novos têm marco (entram nas taxas, no playbook e no estado do lead).
  assert.deepEqual(['Novo', 'Em atendimento', 'Visita', 'Proposta'].map((n) => MARCO_PADRAO[n]), ['novo', 'atendimento', 'visitou', 'proposta']);
  // O playbook segue com as linhas dos marcos que saíram da semente, sem quebrar.
  for (const m of ['qualificado', 'visita', 'documentacao']) assert.equal(PLAYBOOK_PADRAO.filter((p) => p.marco === m).length, 3, m);
  for (const m of new Set(PLAYBOOK_PADRAO.map((p) => p.marco))) assert.ok((MARCOS as readonly string[]).includes(m), m);

  const banco = new BancoFalso(UNICOS);
  await contaComNove(banco, 200);
  const antes = JSON.stringify(compraDa(banco, 200));
  await semearFunis(banco.ctxSistema([{ id: 100, nome: 'Nova' }, { id: 200, nome: 'Antiga' }]));
  assert.deepEqual(compraDa(banco, 100).map((e) => [e.nome, e.marco]), [['Novo', 'novo'], ['Em atendimento', 'atendimento'], ['Visita', 'visitou'], ['Proposta', 'proposta'], ['Ganho', null], ['Perdido', null]]);
  assert.equal(banco.linhas('etapas_funil').filter((e) => e.conta_id === 100 && e.pipeline === 'venda_captacao').length, 7);
  assert.equal(JSON.stringify(compraDa(banco, 200)), antes, 'aoIniciar não mexe na conta com 9 etapas');
  await comServidor(rotas, B, banco, {}, async (chamar) => {
    assert.equal((await chamar('POST', '/funil/preparar', {})).status, 200);
  });
  assert.equal(JSON.stringify(compraDa(banco, 200)), antes, 'prepararFunil não mexe na conta com 9 etapas');
});

test('#281 estadoDoLead: cada marco, etapa sem marco, vários negócios e sem negócio', () => {
  const etapas = new Map<number, { tipo: string; marco: string | null; nome: string }>([
    [1, { tipo: 'aberta', marco: 'novo', nome: 'Novo' }],
    [2, { tipo: 'aberta', marco: 'atendimento', nome: 'Em atendimento' }],
    [3, { tipo: 'aberta', marco: 'qualificado', nome: 'Qualificado' }],
    [4, { tipo: 'aberta', marco: 'visita', nome: 'Visita agendada' }],
    [5, { tipo: 'aberta', marco: 'visitou', nome: 'Visita' }],
    [6, { tipo: 'aberta', marco: 'proposta', nome: 'Proposta' }],
    [7, { tipo: 'aberta', marco: 'documentacao', nome: 'Documentação' }],
    [8, { tipo: 'ganha', marco: null, nome: 'Ganho' }],
    [9, { tipo: 'perdida', marco: null, nome: 'Perdido' }],
    [10, { tipo: 'aberta', marco: null, nome: 'Minha etapa' }],
    [11, { tipo: 'aberta', marco: 'anunciado', nome: 'Anunciado' }],
  ]);
  const um = (etapa_id: number) => estadoDoLead([{ etapa_id, etapa_desde: '2026-11-01T00:00:00Z' }], etapas);
  assert.deepEqual(
    [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map(um),
    ['novo', 'em_atendimento', 'em_atendimento', 'visita', 'visita', 'proposta', 'proposta', 'fechado', 'perdido', 'em_atendimento', 'em_atendimento'],
  );
  assert.equal(estadoDoLead([], etapas), 'sem_negocio');
  // Vale o em andamento mais recente, mesmo com um ganho mais novo.
  assert.equal(
    estadoDoLead([
      { etapa_id: 6, etapa_desde: '2026-10-01T00:00:00Z' },
      { etapa_id: 2, etapa_desde: '2026-11-01T00:00:00Z' },
      { etapa_id: 8, etapa_desde: '2026-11-20T00:00:00Z', ganho_em: '2026-11-20T00:00:00Z' },
    ], etapas),
    'em_atendimento',
  );
  // Sem nenhum em andamento: o encerrado mais recente.
  assert.equal(
    estadoDoLead([
      { etapa_id: 8, etapa_desde: '2026-10-01T00:00:00Z', ganho_em: '2026-10-01T00:00:00Z' },
      { etapa_id: 9, etapa_desde: '2026-11-01T00:00:00Z', perdido_em: '2026-11-01T00:00:00Z' },
    ], etapas),
    'perdido',
  );
  // Sem marco gravado, o nome da semente dá o marco; etapa desconhecida conta pelo ganho/perda do negócio.
  assert.equal(estadoDaEtapa({ tipo: 'aberta', marco: null, nome: 'Visitou' }), 'visita');
  assert.equal(estadoDoLead([{ etapa_id: 999, ganho_em: '2026-11-01T00:00:00Z' }], etapas), 'fechado');
  assert.equal(ESTADOS_LEAD.length, 7);
});

test('#281 GET /contatos: estado em cada item, filtro ?estado=, contagem, 422 para estado desconhecido e isolamento', async () => {
  const banco = new BancoFalso(UNICOS);
  await comServidor(rotas, A, banco, {}, async (chamar) => {
    const criar = async (nome: string, tel: string) => (await chamar('POST', '/contatos', { nome, telefone: tel })).corpo.id as number;
    const [ana, beto, caio, dani] = [await criar('Ana', '61955550001'), await criar('Beto', '61955550002'), await criar('Caio', '61955550003'), await criar('Dani', '61955550004')];
    await chamar('POST', '/negocios', { contato_id: ana, titulo: 'Ana' });
    const etapas = (await chamar('GET', '/funil/etapas?pipeline=compra')).corpo.etapas as any[];
    const porNome = (n: string) => etapas.find((e) => e.nome === n);
    const b = (await chamar('POST', '/negocios', { contato_id: beto, titulo: 'Beto' })).corpo;
    assert.equal((await chamar('PATCH', `/negocios/${b.id}`, { etapa_id: porNome('Visita').id })).status, 200);
    const c = (await chamar('POST', '/negocios', { contato_id: caio, titulo: 'Caio' })).corpo;
    assert.equal((await chamar('PATCH', `/negocios/${c.id}`, { etapa_id: porNome('Perdido').id, motivo_perda: 'preco' })).status, 200);
    const r = (await chamar('GET', '/contatos')).corpo;
    const estado = (id: number) => r.dados.find((x: any) => x.id === id).estado;
    assert.deepEqual([estado(ana), estado(beto), estado(caio), estado(dani)], ['novo', 'visita', 'perdido', 'sem_negocio']);
    assert.deepEqual(r.estados, { novo: 1, em_atendimento: 0, visita: 1, proposta: 0, fechado: 0, perdido: 1 });
    const visita = (await chamar('GET', '/contatos?estado=visita')).corpo;
    assert.deepEqual(visita.dados.map((x: any) => x.id), [beto]);
    assert.equal(visita.total, 1);
    assert.deepEqual((await chamar('GET', '/contatos?estado=sem_negocio')).corpo.dados.map((x: any) => x.id), [dani]);
    assert.deepEqual((await chamar('GET', '/contatos?estado=proposta')).corpo.dados, []);
    // Combina com a busca.
    assert.deepEqual((await chamar('GET', '/contatos?estado=novo&busca=Beto')).corpo.dados, []);
    const ruim = await chamar('GET', '/contatos?estado=xyz');
    assert.equal(ruim.status, 422);
    assert.equal(ruim.corpo.codigo, 'DADOS_INVALIDOS');
    // A ficha mostra o mesmo estado.
    assert.equal((await chamar('GET', `/contatos/${beto}`)).corpo.estado, 'visita');
  });
  await comServidor(rotas, B, banco, {}, async (chamar) => {
    assert.deepEqual((await chamar('GET', '/contatos?estado=visita')).corpo.dados, [], 'B não vê os contatos de A');
    assert.deepEqual((await chamar('GET', '/contatos?estado=sem_negocio')).corpo.dados, []);
    assert.equal((await chamar('GET', '/contatos')).corpo.total, 0);
  });
});

test('#281 PUT /funil/etapas: de 3 a 5 em andamento, a conta com 9 só reduz, e o "Conta como" é gravado', () => {
  assert.equal(conferirLimiteAbertas('compra', 2, 4), MENSAGEM_LIMITE_ABERTAS);
  assert.equal(conferirLimiteAbertas('compra', 6, 4), MENSAGEM_LIMITE_ABERTAS);
  assert.equal(conferirLimiteAbertas('compra', 6, 7), null, 'a conta com 7 reduz');
  assert.equal(conferirLimiteAbertas('compra', 7, 7), null, 'e mantém');
  assert.equal(conferirLimiteAbertas('compra', 3, 4), null);
  assert.equal(conferirLimiteAbertas('compra', 5, 4), null);
  assert.ok(conferirLimiteAbertas('compra', 8, 7), 'mas não aumenta');
  assert.equal(conferirLimiteAbertas('venda_captacao', 1, 5), null, 'venda e captação fica fora do limite');
  const v = validarEtapas('compra', [{ nome: 'A', tipo: 'aberta', probabilidade: 0.1, marco: 'nada' }, { nome: 'G', tipo: 'ganha', probabilidade: 1 }, { nome: 'P', tipo: 'perdida', probabilidade: 0 }]);
  assert.equal(v.ok, false);
});

test('#281 PUT /funil/etapas pela rota: limites, conta antiga e marco', async () => {
  const banco = new BancoFalso(UNICOS);
  await comServidor(rotas, A, banco, {}, async (chamar) => {
    assert.equal((await chamar('POST', '/funil/preparar', {})).status, 200);
    const etapas = (await chamar('GET', '/funil/etapas?pipeline=compra')).corpo.etapas as any[];
    const abertas = etapas.filter((e) => e.tipo === 'aberta');
    const finais = etapas.filter((e) => e.tipo !== 'aberta');
    // 2 em andamento: recusa com a mensagem.
    const duas = await chamar('PUT', '/funil/etapas/compra', { etapas: [...abertas.slice(0, 2), ...finais] });
    assert.equal(duas.status, 422);
    assert.equal(duas.corpo.codigo, 'DADOS_INVALIDOS');
    assert.equal(duas.corpo.mensagem, MENSAGEM_LIMITE_ABERTAS);
    // 6 em andamento numa conta nova: recusa.
    const novas = [{ nome: 'Extra 1', tipo: 'aberta', probabilidade: 0.2 }, { nome: 'Extra 2', tipo: 'aberta', probabilidade: 0.3 }];
    assert.equal((await chamar('PUT', '/funil/etapas/compra', { etapas: [...abertas, ...novas, ...finais] })).status, 422);
    // "Conta como" inválido: recusa.
    assert.equal((await chamar('PUT', '/funil/etapas/compra', { etapas: [...abertas.map((e, i) => (i === 0 ? { ...e, marco: 'xyz' } : e)), ...finais] })).status, 422);
    // 5 em andamento, a nova sem marco (vira atendimento) e uma com marco trocado: grava.
    const ok = await chamar('PUT', '/funil/etapas/compra', { etapas: [...abertas.map((e) => (e.nome === 'Visita' ? { ...e, marco: 'visita' } : e)), novas[0], ...finais] });
    assert.equal(ok.status, 200);
    const gravadas = compraDa(banco, 100).filter((e) => e.ativa);
    assert.equal(gravadas.find((e) => e.nome === 'Visita')!.marco, 'visita');
    const extra = gravadas.find((e) => e.nome === 'Extra 1')!;
    assert.equal(extra.marco, 'atendimento');
    // A abordagem da etapa nova continua pela "Nova abordagem" (#233): nada é semeado nela.
    assert.equal(banco.linhas('playbook_funil').filter((p) => p.etapa_id === extra.id).length, 0);
    // Sem `marco` no corpo, o da etapa fica como estava.
    const atuais = (await chamar('GET', '/funil/etapas?pipeline=compra')).corpo.etapas.filter((e: any) => e.ativa).map(({ marco: _m, ...e }: any) => e);
    assert.equal((await chamar('PUT', '/funil/etapas/compra', { etapas: atuais })).status, 200);
    assert.equal(compraDa(banco, 100).find((e) => e.nome === 'Visita')!.marco, 'visita');
  });
  // Conta com as 9 etapas de antes: reduzir para 8 passa; aumentar não.
  await contaComNove(banco, 200);
  await comServidor(rotas, B, banco, {}, async (chamar) => {
    const etapas = (await chamar('GET', '/funil/etapas?pipeline=compra')).corpo.etapas as any[];
    const semQualificado = etapas.filter((e) => e.nome !== 'Qualificado');
    const reduz = await chamar('PUT', '/funil/etapas/compra', { etapas: semQualificado });
    assert.equal(reduz.status, 200);
    assert.equal(reduz.corpo.etapas.filter((e: any) => e.ativa && e.tipo === 'aberta').length, 6);
    const atuais = reduz.corpo.etapas.filter((e: any) => e.ativa);
    const fim = atuais.findIndex((e: any) => e.tipo !== 'aberta');
    const aumenta = [...atuais.slice(0, fim), { nome: 'Mais uma', tipo: 'aberta', probabilidade: 0.5 }, ...atuais.slice(fim)];
    const r = await chamar('PUT', '/funil/etapas/compra', { etapas: aumenta });
    assert.equal(r.status, 422);
    assert.match(r.corpo.mensagem, /Você tem 6/);
    // Mesma quantidade (só renomear) continua valendo.
    assert.equal((await chamar('PUT', '/funil/etapas/compra', { etapas: atuais.map((e: any) => (e.nome === 'Novo' ? { ...e, nome: 'Lead' } : e)) })).status, 200);
  });
});
