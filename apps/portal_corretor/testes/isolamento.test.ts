import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Router } from 'express';
import { assincrono } from '../backend/acesso';
import { rotas, reagir } from '../backend/rotas';
import { marcarPrimeiroContato } from '../backend/primeiro-contato';
import { gravarEnvelope } from '../backend/envelope';
import { BancoFalso, comServidor, type Ator } from './apoio';

// Teste de isolamento do bloco 1 (spec 4.5, plano R.2): roda em todo PR. Dois corretores em contas
// distintas, a equipe da plataforma e um usuário sem papel. Cada um só alcança o que deve.
const UNICOS = { perfil_conta: ['chave'], configuracoes_conta: ['chave'], perfis_corretor: ['usuario_id'] };
const A: Ator = { usuario: 1, conta: 100, papeis: ['corretor'] };
const B: Ator = { usuario: 2, conta: 200, papeis: ['corretor'] };
const EQUIPE: Ator = { usuario: 9, conta: null, papeis: ['operacao'] };
const SEM_PAPEL: Ator = { usuario: 7, conta: 300, papeis: [] };
const semShell = {};

test('corretor B não vê a conta, o perfil nem as configurações do corretor A', async () => {
  const banco = new BancoFalso(UNICOS);
  await comServidor(rotas, A, banco, semShell, async (chamar) => {
    assert.equal((await chamar('PUT', '/conta/perfil', { nome: 'Marina Imóveis' })).status, 200);
    assert.equal((await chamar('PUT', '/conta/meu-perfil', { creci: 'df-12345-f', telefone: '(61) 99999-0000' })).status, 200);
    const cfg = { prazo_primeiro_atendimento_min: 3, dias_cliente_parado: 5, validade_selecao_dias: 10 };
    assert.equal((await chamar('PUT', '/conta/configuracoes', cfg)).status, 200);
  });
  await comServidor(rotas, B, banco, semShell, async (chamar) => {
    const r = await chamar('GET', '/conta');
    assert.equal(r.status, 200);
    assert.equal(r.corpo.perfil, null);
    assert.equal(r.corpo.meu_perfil.creci, null);
    assert.equal(r.corpo.configuracoes.padrao, true);
  });
  await comServidor(rotas, A, banco, semShell, async (chamar) => {
    const r = await chamar('GET', '/conta');
    assert.equal(r.corpo.perfil.nome, 'Marina Imóveis');
    assert.equal(r.corpo.meu_perfil.creci, 'DF-12345-F');
    assert.equal(r.corpo.meu_perfil.telefone, '+5561999990000');
    assert.equal(r.corpo.configuracoes.prazo_primeiro_atendimento_min, 3);
  });
  // Toda linha gravada ficou carimbada com a conta de A; nenhuma escrita foi parar em B.
  for (const linhas of banco.tabelas.values()) for (const l of linhas) assert.equal(l.conta_id, 100);
});

test('o perfil gravado é sempre o do usuário logado, mesmo se o corpo mandar outro usuario_id', async () => {
  const banco = new BancoFalso(UNICOS);
  await comServidor(rotas, A, banco, semShell, async (chamar) => {
    await chamar('PUT', '/conta/meu-perfil', { usuario_id: 999, creci: 'SP-1-J' });
  });
  const perfis = banco.linhas('perfis_corretor');
  assert.equal(perfis.length, 1);
  assert.equal(perfis[0].usuario_id, 1);
});

test('o corpo não consegue escrever conta_id nem situação do CRECI', async () => {
  const banco = new BancoFalso(UNICOS);
  await comServidor(rotas, A, banco, semShell, async (chamar) => {
    await chamar('PUT', '/conta/perfil', { nome: 'X', conta_id: 200 });
    await chamar('PUT', '/conta/meu-perfil', { creci: 'DF-1-F', creci_situacao: 'verificado' });
  });
  assert.equal(banco.linhas('perfil_conta')[0].conta_id, 100);
  assert.equal(banco.linhas('perfis_corretor')[0].creci_situacao, undefined);
});

test('cada papel só abre a própria área', async () => {
  const banco = new BancoFalso(UNICOS);
  await comServidor(rotas, SEM_PAPEL, banco, semShell, async (chamar) => {
    assert.equal((await chamar('GET', '/conta')).status, 403);
    assert.equal((await chamar('GET', '/equipe/convites')).status, 403);
  });
  await comServidor(rotas, A, banco, semShell, async (chamar) => {
    assert.equal((await chamar('GET', '/equipe/convites')).status, 403);
    assert.equal((await chamar('POST', '/equipe/convites', { email: 'x@y.com', conta: 'X' })).status, 403);
  });
  await comServidor(rotas, EQUIPE, banco, { externos: { listarConvites: async () => ({ convites: [], total: 0 }) } }, async (chamar) => {
    assert.equal((await chamar('GET', '/conta')).status, 403);
    assert.equal((await chamar('PUT', '/conta/perfil', { nome: 'Invasão' })).status, 403);
    assert.equal((await chamar('GET', '/equipe/convites')).status, 200);
  });
  assert.equal(banco.linhas('perfil_conta').length, 0);
});

test('corretor sem conta resolvida recebe explicação, não formulário vazio', async () => {
  await comServidor(rotas, { usuario: 5, conta: null, papeis: ['corretor'] }, new BancoFalso(UNICOS), semShell, async (chamar) => {
    const r = await chamar('GET', '/conta');
    assert.equal(r.status, 409);
    assert.equal(r.corpo.codigo, 'SEM_CONTA');
  });
});

test('admin da equipe sem nenhuma conta (escopado vazio) recebe SEM_CONTA, nunca "várias contas"', async () => {
  const admin: Ator = { usuario: 6, conta: null, contas: [], resolucao: 'escopado', papeis: [], nivel: 'admin' };
  const banco = new BancoFalso(UNICOS);
  await comServidor(rotas, admin, banco, { externos: { listarConvites: async () => ({ convites: [], total: 0 }) } }, async (chamar) => {
    for (const [metodo, rota, corpo] of [['GET', '/conta'], ['GET', '/funil/etapas'], ['GET', '/contatos'], ['GET', '/pagina'], ['PUT', '/conta/perfil', { nome: 'X' }]] as const) {
      const r = await chamar(metodo, rota, corpo);
      assert.equal(r.status, 409, `${metodo} ${rota}`);
      assert.equal(r.corpo.codigo, 'SEM_CONTA');
      assert.match(r.corpo.mensagem, /nenhuma conta/);
    }
    // A área da equipe não depende de conta e segue aberta para ele.
    assert.equal((await chamar('GET', '/equipe/convites')).status, 200);
  });
  assert.equal(banco.linhas('etapas_funil').length, 0);
});

test('admin do app alcança as áreas de todos os papéis, mesmo sem papel atribuído', async () => {
  const admin: Ator = { usuario: 8, conta: 100, papeis: [], nivel: 'admin' };
  await comServidor(rotas, admin, new BancoFalso(UNICOS), { externos: { listarConvites: async () => ({ convites: [], total: 0 }) } }, async (chamar) => {
    assert.equal((await chamar('GET', '/conta')).status, 200);
    assert.equal((await chamar('GET', '/equipe/convites')).status, 200);
  });
});

test('conta não informada (várias contas, sem X-Conta) diz o que fazer', async () => {
  const roteador = Router();
  roteador.get('/x', assincrono(async () => {
    throw Object.assign(new Error('Escrita em tabela segregada exige conta destino inequívoca'), { codigo: 'CONTA_NAO_INFORMADA', status: 400 });
  }));
  await comServidor(roteador, A, new BancoFalso(UNICOS), semShell, async (chamar) => {
    const r = await chamar('GET', '/x');
    assert.equal(r.status, 400);
    assert.equal(r.corpo.codigo, 'CONTA_NAO_INFORMADA');
    assert.match(r.corpo.mensagem, /seletor/);
  });
});

test('quem atende várias contas só enxerga e só mexe na conta ativa', async () => {
  const banco = new BancoFalso(UNICOS);
  await comServidor(rotas, A, banco, semShell, async (chamar) => {
    assert.equal((await chamar('POST', '/contatos', { nome: 'Ana da 100', telefone: '(61) 99999-0001' })).status, 201);
  });
  await comServidor(rotas, B, banco, semShell, async (chamar) => {
    assert.equal((await chamar('POST', '/contatos', { nome: 'Bia da 200', telefone: '(61) 99999-0002' })).status, 201);
  });
  const atendente: Ator = { usuario: 8, conta: 100, contas: [100, 200], papeis: ['corretor'] };
  await comServidor(rotas, atendente, banco, semShell, async (chamar) => {
    const r = await chamar('GET', '/contatos');
    assert.deepEqual(r.corpo.dados.map((c: any) => c.nome), ['Ana da 100']);
  });
  await comServidor(rotas, { ...atendente, conta: 200 }, banco, semShell, async (chamar) => {
    const r = await chamar('GET', '/contatos');
    assert.deepEqual(r.corpo.dados.map((c: any) => c.nome), ['Bia da 200']);
  });
  // Sem conta ativa declarada: nada de lista misturada, e a resposta diz o que fazer.
  await comServidor(rotas, { ...atendente, conta: null }, banco, semShell, async (chamar) => {
    const r = await chamar('GET', '/contatos');
    assert.equal(r.status, 400);
    assert.equal(r.corpo.codigo, 'CONTA_NAO_INFORMADA');
  });
});

test('#290: o corretor da conta B não lê nem muda o tema da página da conta A', async () => {
  const banco = new BancoFalso({ ...UNICOS, paginas_corretor: ['chave'], vitrine_publica: ['tipo+chave'] });
  await comServidor(rotas, A, banco, semShell, async (chamar) => {
    const inicial = (await chamar('GET', '/pagina')).corpo;
    const r = await chamar('PUT', '/pagina', { ...inicial.pagina, endereco: 'pagina-da-a', nome_exibicao: 'A', tema_visual: 'moderno' });
    assert.equal(r.status, 200, JSON.stringify(r.corpo));
  });
  await comServidor(rotas, B, banco, semShell, async (chamar) => {
    // A página de A não aparece para B: B vê só a sugestão da própria conta, no tema padrão.
    const v = (await chamar('GET', '/pagina')).corpo;
    assert.equal(v.salva, false);
    assert.equal(v.pagina.tema_visual, 'miami', 'a B vê a página nova dela (tema inicial), não o Moderno da A');
    assert.notEqual(v.pagina.endereco, 'pagina-da-a');
    // Gravar em B cria a página de B; a de A não muda.
    assert.equal((await chamar('PUT', '/pagina', { ...v.pagina, endereco: 'pagina-da-b', nome_exibicao: 'B', tema_visual: 'vitrine' })).status, 200);
    assert.equal((await chamar('GET', '/pagina')).corpo.pagina.tema_visual, 'vitrine');
  });
  const paginas = banco.linhas('paginas_corretor');
  assert.deepEqual(paginas.map((p) => [p.conta_id, p.endereco, p.tema_visual]).sort(), [[100, 'pagina-da-a', 'moderno'], [200, 'pagina-da-b', 'vitrine']]);
  await comServidor(rotas, A, banco, semShell, async (chamar) => {
    assert.equal((await chamar('GET', '/pagina')).corpo.pagina.tema_visual, 'moderno');
  });
});

test('primeiro contato (#362): o dados da conta B não alcança o contato da conta A', async () => {
  const banco = new BancoFalso({ ...UNICOS, contatos: ['telefone'] });
  let idA = 0;
  await comServidor(rotas, A, banco, semShell, async (chamar) => {
    idA = (await chamar('POST', '/contatos', { nome: 'Ana', telefone: '61922220009' })).corpo.id;
  });
  assert.equal(await marcarPrimeiroContato(banco.dados(200), idA), false);
  assert.equal(banco.linhas('contatos').find((c) => c.id === idA)!.primeiro_contato_em ?? null, null);
  assert.equal(await marcarPrimeiroContato(banco.dados(100), idA), true);
  assert.ok(banco.linhas('contatos').find((c) => c.id === idA)!.primeiro_contato_em);
});

test('números e conversão da conta A não somam negócio, sinal da Página nem contato da conta B (#361)', async () => {
  const banco = new BancoFalso({ ...UNICOS, contatos: ['telefone'], etapas_funil: ['pipeline+nome'], origens: ['canal+campanha'] });
  const agora = () => new Date(Date.now() - 86400e3).toISOString();
  // Conta B: dois contatos com negócio e três visitas à Página.
  await comServidor(rotas, B, banco, semShell, async (chamar) => {
    await chamar('POST', '/funil/preparar', {});
    for (const [nome, tel] of [['Bia', '61911110001'], ['Bruno', '61911110002']]) {
      const c = (await chamar('POST', '/contatos', { nome, telefone: tel, origem_canal: 'pagina' })).corpo;
      assert.equal((await chamar('POST', '/negocios', { contato_id: c.id })).status, 201);
    }
    for (let i = 0; i < 3; i++) await banco.dados(200).criar('sinais_pagina', { tipo: 'visita', ocorrido_em: agora() });
  });
  // Conta A: um contato com negócio e uma visita.
  await comServidor(rotas, A, banco, semShell, async (chamar) => {
    await chamar('POST', '/funil/preparar', {});
    const c = (await chamar('POST', '/contatos', { nome: 'Ana', telefone: '61922220001', origem_canal: 'pagina' })).corpo;
    assert.equal((await chamar('POST', '/negocios', { contato_id: c.id })).status, 201);
    await banco.dados(100).criar('sinais_pagina', { tipo: 'visita', ocorrido_em: agora() });
    const n = (await chamar('GET', '/numeros?dias=30')).corpo.conversao;
    assert.deepEqual(n.funil.map((p: any) => p.contagem).slice(0, 2), [1, 1], 'uma visita e um contato, só da conta A');
    assert.equal(n.taxas.contato_visita.den, 1);
    const r = (await chamar('GET', '/inicio?dias=30')).corpo.resultados;
    assert.equal(r.taxas.contato_visita.den, 1);
    assert.equal(r.taxas.anuncio_contato.den, 1);
    // Filtro com id de origem de B não traz nada de B (o de imóvel, com negócio ganho e comissão, está no teste seguinte).
    const origemB = banco.linhas('origens').find((o) => o.conta_id === 200)!.id;
    assert.equal((await chamar('GET', `/numeros?origem_id=${origemB}`)).corpo.conversao.funil[1].contagem, 0);
  });
});

test('dinheiro, funil de seis passos e filtro por imóvel da conta A não somam negócio ganho, negociação, comissão nem imóvel da conta B (#361)', async () => {
  const banco = new BancoFalso({ ...UNICOS, contatos: ['telefone'], etapas_funil: ['pipeline+nome'], origens: ['canal+campanha'] });
  const DIA = 86400e3;
  const ha = (ms: number) => new Date(Date.now() - ms).toISOString();
  const agora = new Date().toISOString();
  const etapa = (conta: number, tipo: string) => banco.linhas('etapas_funil').find((e) => e.conta_id === conta && e.pipeline === 'compra' && e.tipo === tipo)!;
  const negocio = (id: number, conta: number, etapaId: number, extra: Record<string, unknown>) =>
    banco.linhas('negocios').push({ id, conta_id: conta, contato_id: null, titulo: `Compra ${id}`, pipeline: 'compra', etapa_id: etapaId, comissao_pct: null, comissao_valor_c: null, valor_estimado_c: null, marco_max: 'novo', ganho_em: null, perdido_em: null, origem_id: null, imovel_id: null, atualizado_em: agora, removido_em: null, ...extra });
  const semear = async (ator: Ator) => comServidor(rotas, ator, banco, semShell, async (chamar) => { await chamar('POST', '/funil/preparar', {}); });
  await semear(B);
  await semear(A);
  // Conta B: o que mudaria cada número se vazasse. Dois imóveis (um de cada conta), um negócio ganho neste mês
  // (R$ 800.000,00 estimado, R$ 790.000,00 de valor final na negociação ganha, comissão de R$ 40.000,00) criado
  // há 5 dias e com imóvel, e um negócio aberto na etapa Novo, com marco de proposta, e comissão de R$ 15.000,00.
  banco.linhas('imoveis').push({ id: 700001, conta_id: 200, codigo: 'B-1', titulo: 'Casa de B', removido_em: null });
  banco.linhas('imoveis').push({ id: 700002, conta_id: 100, codigo: 'A-1', titulo: 'Apto de A', removido_em: null });
  negocio(710001, 200, etapa(200, 'ganha').id, { criado_em: ha(5 * DIA), ganho_em: agora, marco_max: 'proposta', valor_estimado_c: 80000000, comissao_valor_c: 4000000, imovel_id: 700001 });
  banco.linhas('negociacoes').push({ id: 720001, conta_id: 200, negocio_id: 710001, estado: 'ganha', valor_final_c: 79000000, removido_em: null });
  negocio(710002, 200, etapa(200, 'aberta').id, { criado_em: ha(4 * DIA), marco_max: 'proposta', valor_estimado_c: 30000000, comissao_valor_c: 1500000, imovel_id: 700001 });
  // Conta A: um lead novo de hoje (Ana, sem imóvel), um negócio ganho neste mês criado há 40 dias (fora dos 30,
  // dentro dos 90) com imóvel, R$ 190.000,00 de valor final e comissão de R$ 4.000,00, e um aberto na etapa Novo
  // criado há 40 dias, sem imóvel, com comissão de R$ 2.500,00.
  const etapaAberta = etapa(100, 'aberta');
  negocio(710003, 100, etapa(100, 'ganha').id, { criado_em: ha(40 * DIA), ganho_em: agora, marco_max: 'proposta', valor_estimado_c: 20000000, comissao_valor_c: 400000, imovel_id: 700002 });
  banco.linhas('negociacoes').push({ id: 720002, conta_id: 100, negocio_id: 710003, estado: 'ganha', valor_final_c: 19000000, removido_em: null });
  negocio(710004, 100, etapaAberta.id, { criado_em: ha(40 * DIA), valor_estimado_c: 50000000, comissao_valor_c: 250000 });
  await comServidor(rotas, A, banco, semShell, async (chamar) => {
    const c = (await chamar('POST', '/contatos', { nome: 'Ana', telefone: '61922220001', origem_canal: 'pagina' })).corpo;
    assert.equal((await chamar('POST', '/negocios', { contato_id: c.id })).status, 201);
    const n = (await chamar('GET', '/numeros?dias=30')).corpo.conversao;
    // Coorte de 30 dias: só Ana (sem nenhuma visita à Página, sem marco). Os negócios de B, criados há 4 e 5 dias, não entram.
    assert.deepEqual(n.funil.map((p: any) => p.contagem), [0, 1, 0, 0, 0, 0], 'os seis passos, só da conta A');
    assert.deepEqual([n.taxas.contato_visita.num, n.taxas.contato_visita.den], [0, 1]);
    assert.deepEqual([n.taxas.marcou_visitou.num, n.taxas.marcou_visitou.den], [0, 0]);
    assert.deepEqual([n.taxas.visita_proposta.num, n.taxas.visita_proposta.den], [0, 0]);
    // Coorte de venda de 90 dias: Ana, o ganho e o aberto de A. B tem mais dois negócios, que ficam de fora.
    assert.deepEqual([n.taxas.contato_venda.num, n.taxas.contato_venda.den], [1, 3]);
    assert.deepEqual([n.taxas.visita_venda.num, n.taxas.visita_venda.den], [1, 1]);
    assert.deepEqual([n.taxas.proposta_venda.num, n.taxas.proposta_venda.den], [1, 1]);
    assert.equal(n.sem_imovel, null);
    assert.equal(n.evolucao.reduce((s: number, p: any) => s + p.contato_visita.den, 0), 1, 'a evolução soma só o lead de A');
    // I3: "Por origem" soma os 3 contatos da coorte de venda de A (nenhum de B) e a fração acompanha vendas e contatos.
    assert.equal(n.por_origem.reduce((t: number, o: any) => t + o.contatos, 0), 3, 'por origem: só a conta A');
    assert.equal(n.por_origem.reduce((t: number, o: any) => t + o.vendas, 0), 1);
    for (const o of n.por_origem) assert.deepEqual([o.contato_venda.num, o.contato_venda.den], [o.vendas, o.contatos]);
    // O Início: dinheiro do mês e taxas de venda, só da conta A.
    const r = (await chamar('GET', '/inicio?dias=30')).corpo.resultados;
    assert.deepEqual(r.vendido_mes, { valor_c: 19000000, negocios: 1 });
    assert.deepEqual(r.comissao_fechada_mes, { valor_c: 400000, negocios: 1 });
    assert.equal(r.comissao_prevista.negocios, 1);
    assert.equal(r.comissao_prevista.sem_ponderar_c, 250000);
    assert.equal(r.comissao_prevista.valor_c, 12500, 'R$ 2.500,00 × 5% da etapa Novo');
    assert.deepEqual([r.taxas.contato_venda.num, r.taxas.contato_venda.den], [1, 3]);
    assert.deepEqual([r.taxas.visita_venda.num, r.taxas.visita_venda.den], [1, 1]);
    // Filtro por imóvel de B, chamado por A, não conta nada de B e responde igual a um imóvel que não existe.
    const deB = (await chamar('GET', '/numeros?dias=90&imovel_id=700001')).corpo.conversao;
    const inexistente = (await chamar('GET', '/numeros?dias=90&imovel_id=799999')).corpo.conversao;
    assert.deepEqual(deB.funil.map((p: any) => p.contagem), [null, 0, 0, 0, 0, 0]);
    assert.deepEqual(deB.funil.map((p: any) => p.contagem), inexistente.funil.map((p: any) => p.contagem));
    assert.deepEqual([deB.sem_imovel, inexistente.sem_imovel], [2, 2], 'sem imóvel: Ana e o aberto de A');
    assert.deepEqual([deB.taxas.contato_venda.num, deB.taxas.contato_venda.den], [0, 0]);
    assert.deepEqual([deB.taxas.visita_venda.num, deB.taxas.visita_venda.den], [0, 0]);
    // Controle positivo: o imóvel de A, no mesmo pedido, traz o ganho de A.
    const deA = (await chamar('GET', '/numeros?dias=90&imovel_id=700002')).corpo.conversao;
    assert.deepEqual(deA.funil.map((p: any) => p.contagem), [null, 1, 1, 1, 1, 1]);
  });
});

test('B8 (#368): o envelope e "Para você" são só da própria conta; decidir ou desfazer ação de outra conta é "não encontrado"', async () => {
  const banco = new BancoFalso({ ...UNICOS, acoes_agente: ['chave_idempotencia'] });
  const daA = await banco.dados(100).criar('acoes_agente', {
    chave_idempotencia: 'teste:1', recebido_em: new Date().toISOString(), tipo_acao: 'responder', estado: 'escalada', agente: 'app', urgencia: 'hoje', resumo: 'Da conta A',
  });
  await comServidor(rotas, B, banco, semShell, async (chamar) => {
    const r = await chamar('GET', '/para-voce');
    assert.equal(r.status, 200);
    assert.equal(r.corpo.decisoes.total, 0);
    assert.ok(!JSON.stringify(r.corpo).includes('Da conta A'));
    const uma = await chamar('GET', `/para-voce/${daA.id}`);
    assert.equal(uma.status, 404);
    assert.ok(!JSON.stringify(uma.corpo).includes('Da conta A'));
    assert.equal((await chamar('POST', `/para-voce/${daA.id}/decidir`, { decisao: 'assumir' })).status, 404);
    assert.equal((await chamar('POST', `/para-voce/${daA.id}/desfazer`)).status, 404);
  });
  await comServidor(rotas, A, banco, semShell, async (chamar) => {
    assert.equal((await chamar('GET', '/para-voce')).corpo.decisoes.total, 1);
    assert.equal((await chamar('GET', `/para-voce/${daA.id}`)).status, 200, 'controle positivo: A lê a própria');
  });
  assert.equal(banco.linhas('acoes_agente')[0].estado, 'escalada', 'B não mudou nada');
});

test('I4 (#383): "os agentes resolveram outras N hoje" do Início conta só o que foi feito na própria conta, sem conteúdo', async () => {
  const banco = new BancoFalso({ ...UNICOS, acoes_agente: ['chave_idempotencia'] });
  const feita = (conta: number, n: number) => banco.dados(conta).criar('acoes_agente', {
    chave_idempotencia: `i4:${conta}:${n}`, recebido_em: new Date().toISOString(), feito_em: new Date().toISOString(), tipo_acao: 'responder',
    estado: 'executada', agente: 'mensageiro', resumo: `Feita na conta ${conta}`,
  });
  await feita(100, 1);
  await feita(200, 1);
  await feita(200, 2);
  await comServidor(rotas, A, banco, semShell, async (chamar) => {
    const r = await chamar('GET', '/inicio');
    assert.equal(r.status, 200);
    assert.equal(r.corpo.agentes_fizeram_hoje, 1, 'A não conta as duas de B');
    assert.ok(!JSON.stringify(r.corpo).includes('Feita na conta'), 'só a contagem, sem o conteúdo');
  });
  await comServidor(rotas, B, banco, semShell, async (chamar) => {
    assert.equal((await chamar('GET', '/inicio')).corpo.agentes_fizeram_hoje, 2, 'controle: B conta as suas');
  });
});

test('campanha e imóvel da Página (#363): imóvel de outra conta não entra no sinal; origem de uma conta não aparece na outra', async () => {
  const banco = new BancoFalso({ ...UNICOS, origens: ['canal+campanha'], sinais_pagina: ['evento_id'] });
  const ctx = banco.ctxSistema([{ id: 100, nome: 'A' }, { id: 200, nome: 'B' }]);
  await banco.dados(200).criar('imoveis', { codigo: 'IM-0200', titulo: 'Casa de B' });
  const p = { tipo: 'visita', imovel_codigo: 'IM-0200', fonte: 'instagram', campanha: 'so-de-a' };
  await reagir.pagina_sinal({ id: 9001, payload: p, conta_id: 100 }, ctx);
  const sinalA = banco.linhas('sinais_pagina')[0];
  assert.deepEqual([sinalA.conta_id, sinalA.imovel_id], [100, null], 'código de imóvel de B não liga o sinal de A');
  // A mesma campanha em B cria a origem de B, sem reaproveitar a de A.
  await reagir.pagina_sinal({ id: 9002, payload: { ...p, imovel_codigo: null }, conta_id: 200 }, ctx);
  const origens = banco.linhas('origens');
  assert.deepEqual(origens.map((o) => o.conta_id).sort(), [100, 200]);
  const deB = (await banco.dados(200).listar('origens', { por_pagina: 100 })).dados;
  assert.ok(deB.every((o: any) => o.conta_id === 200), 'B lê só a própria origem');
  assert.equal(banco.linhas('sinais_pagina').find((l) => l.conta_id === 200)!.origem_id, deB[0].id);
});

test('B9 (#369): a captação do "quero vender" vai para a conta do ingresso; o contato de mesmo telefone em B não ganha papel nem negócio', async () => {
  const banco = new BancoFalso({ ...UNICOS, contatos: ['telefone'], etapas_funil: ['pipeline+nome'], origens: ['canal+campanha'] });
  let deB = 0;
  await comServidor(rotas, B, banco, semShell, async (chamar) => {
    deB = (await chamar('POST', '/contatos', { nome: 'Cliente de B', telefone: '61999990000', papeis: 'comprador' })).corpo.id;
    await chamar('POST', '/funil/preparar');
  });
  banco.linhas('perfis_corretor').push({ id: 9101, conta_id: 200, usuario_id: 2, ativo: true } as any, { id: 9102, conta_id: 100, usuario_id: 1, ativo: true } as any);
  const ctx = banco.ctxSistema([{ id: 100, nome: 'A' }, { id: 200, nome: 'B' }]);
  // `responsavel_id` de B no payload não leva a captação para B.
  const payload = { nome: 'Carlos', telefone: '+5561999990000', email: null, mensagem: null, imovel_codigo: null, origem: 'pagina', responsavel_id: 2, assunto: 'vender', imovel_tipo: 'casa', imovel_bairro: 'Lago Sul' };
  await reagir.lead_recebido({ id: 9201, payload, conta_id: 100 }, ctx);
  const captacao = banco.linhas('negocios').filter((n) => n.pipeline === 'venda_captacao');
  assert.deepEqual(captacao.map((n) => [n.conta_id, n.responsavel_id]), [[100, 1]]);
  assert.equal(banco.linhas('etapas_funil').find((e) => e.id === captacao[0].etapa_id)!.conta_id, 100, 'etapa da própria conta, não a de B');
  const b = banco.linhas('contatos').find((c) => c.id === deB)!;
  assert.deepEqual([b.nome, b.papeis], ['Cliente de B', 'comprador']);
  assert.equal(banco.linhas('negocios').filter((n) => n.conta_id === 200).length, 0);
  await comServidor(rotas, B, banco, semShell, async (chamar) => {
    const lista = (await chamar('GET', '/contatos')).corpo;
    const ids = (lista.contatos ?? lista.itens ?? lista.dados ?? lista).map((c: any) => c.id);
    assert.deepEqual(ids, [deB], 'B não lista o proprietário de A');
    const deA = banco.linhas('contatos').find((c) => c.conta_id === 100)!;
    assert.equal((await chamar('GET', `/contatos/${deA.id}`)).status, 404);
  });
});

test('B6 (#366): o corretor da conta B não lê o resumo nem o cartão do mandato da negociação da conta A', async () => {
  const banco = new BancoFalso(UNICOS);
  banco.linhas('negocios').push({ id: 730001, conta_id: 100, valor_estimado_c: 95_500_000, comissao_pct: '0.0500', removido_em: null });
  banco.linhas('mandatos_negociacao').push({ id: 730002, conta_id: 100, negociacao_id: 730003, versao: 1, preco_pedido_c: 99_000_000, alvo_c: 96_000_000, recuo_c: 93_000_000, rodadas_max: 4, passo_max_pct: '0.020', removido_em: null });
  banco.linhas('negociacoes').push({ id: 730003, conta_id: 100, negocio_id: 730001, mandato_id: 730002, estado: 'ativa', rodadas: 2, removido_em: null });
  await comServidor(rotas, A, banco, semShell, async (chamar) => {
    const r = await chamar('GET', '/negociacoes/730003');
    assert.equal(r.status, 200);
    assert.equal(r.corpo.resumo.rodada.texto, 'Rodada 2 de 4');
    assert.equal(r.corpo.mandato_resumo.recuo_c, 93_000_000);
  });
  await comServidor(rotas, B, banco, semShell, async (chamar) => {
    const r = await chamar('GET', '/negociacoes/730003');
    assert.deepEqual([r.status, r.corpo.codigo], [404, 'NAO_ENCONTRADO']);
    const texto = JSON.stringify(r.corpo);
    assert.ok(!texto.includes('mandato_resumo') && !texto.includes('93000000') && !texto.includes('96000000'));
  });
});

test('B4 (#364): os números do imóvel da conta A não somam sinal, negócio, visita nem proposta da conta B, mesmo com o mesmo código', async () => {
  const banco = new BancoFalso({ ...UNICOS, imoveis: ['codigo'] });
  const dentro = new Date(Date.now() - 3 * 86400e3).toISOString();
  const imA = await banco.dados(100).criar('imoveis', { codigo: 'IM-0088', tipo: 'casa', situacao: 'ativo', finalidade: 'venda', origem_estoque: 'proprio' });
  const imB = await banco.dados(200).criar('imoveis', { codigo: 'IM-0088', tipo: 'casa', situacao: 'ativo', finalidade: 'venda', origem_estoque: 'proprio' });
  // Conta B: tudo o que mudaria os números de A se vazasse, apontando para o imóvel de B e (linha forjada) para o de A.
  for (const [k, alvo] of [[0, imB.id], [1, imA.id]] as const) {
    const viva = { conta_id: 200, removido_em: null };
    for (let s = 0; s < 5; s++) banco.linhas('sinais_pagina').push({ ...viva, id: 990000 + k * 100 + s, tipo: 'ficha', ocorrido_em: dentro, evento_id: 990000 + k * 100 + s, imovel_id: alvo });
    banco.linhas('negocios').push({ ...viva, id: 991000 + k, pipeline: 'compra', criado_em: dentro, imovel_id: alvo });
    banco.linhas('atividades').push({ ...viva, id: 992000 + k, tipo: 'visita', titulo: 'Visita', status: 'feita', quando: dentro });
    banco.linhas('visitas').push({ ...viva, id: 993000 + k, atividade_id: 992000 + k, imovel_id: alvo });
    banco.linhas('negociacoes').push({ ...viva, id: 994000 + k, imovel_id: alvo, negocio_id: 991000 + k });
    banco.linhas('propostas').push({ ...viva, id: 995000 + k, negociacao_id: 994000 + k, rodada: 1, criado_em: dentro });
  }
  // Conta A: uma visita à ficha e um contato.
  banco.linhas('sinais_pagina').push({ conta_id: 100, removido_em: null, id: 996000, tipo: 'visita', ocorrido_em: dentro, evento_id: 996000, imovel_id: imA.id });
  banco.linhas('negocios').push({ conta_id: 100, removido_em: null, id: 996001, pipeline: 'compra', criado_em: dentro, imovel_id: imA.id });
  const esperado = { visitas_ficha: 1, contatos: 1, visitas: 0, propostas: 0, taxa_contato: { num: 1, den: 1, pct: null, forma: 'fracao', texto: '1 de 1 · poucos casos' } };
  await comServidor(rotas, { ...A, extras: { arquivos: { url: async () => null } } }, banco, semShell, async (chamar) => {
    const lista = (await chamar('GET', '/imoveis')).corpo.dados;
    assert.deepEqual(lista.map((i: any) => i.id), [imA.id], 'A lista só o próprio imóvel');
    assert.deepEqual(lista[0].numeros_90d, esperado);
    assert.deepEqual((await chamar('GET', `/imoveis/${imA.id}`)).corpo.imovel.numeros_90d, esperado);
    assert.equal((await chamar('GET', `/imoveis/${imB.id}`)).status, 404, 'o imóvel de B não existe para A');
  });
});

test('campanha da peça (#365): visita e contato com o mesmo texto de campanha em outra conta não entram nos números da peça', async () => {
  const banco = new BancoFalso({ origens: ['canal+campanha'], paginas_corretor: ['chave'] });
  const agora = new Date().toISOString();
  const peca = await banco.dados(100).criar('pecas', { formato: 'post_1x1', objetivo: 'destaque', estado: 'rascunho' });
  const outraConta = await banco.dados(200).criar('pecas', { formato: 'post_1x1', objetivo: 'destaque', estado: 'rascunho' });
  const campanha = `peca-${peca.id}`;
  const oA = await banco.dados(100).criar('origens', { canal: 'pagina', campanha });
  const oB = await banco.dados(200).criar('origens', { canal: 'pagina', campanha });
  await banco.dados(100).criar('sinais_pagina', { tipo: 'visita', ocorrido_em: agora, origem_id: oA.id });
  await banco.dados(200).criar('contatos', { nome: 'Lead B', telefone: '61922220001', origem_id: oB.id });
  for (let i = 0; i < 3; i++) await banco.dados(200).criar('sinais_pagina', { tipo: 'visita', ocorrido_em: agora, origem_id: oB.id });
  // B também tem a origem da campanha da própria peça, com 2 visitas e 1 contato: B os vê, A não.
  const oB2 = await banco.dados(200).criar('origens', { canal: 'pagina', campanha: `peca-${outraConta.id}` });
  for (let i = 0; i < 2; i++) await banco.dados(200).criar('sinais_pagina', { tipo: 'visita', ocorrido_em: agora, origem_id: oB2.id });
  await banco.dados(200).criar('contatos', { nome: 'Lead B2', telefone: '61922220002', origem_id: oB2.id });
  await comServidor(rotas, A, banco, semShell, async (chamar) => {
    const n = (await chamar('GET', `/estudio/pecas/${peca.id}`)).corpo.peca.numeros;
    assert.deepEqual([n.visitas_pagina, n.contatos], [1, 0], 'só a visita da conta A; o lead e as visitas de B ficam fora');
    assert.equal((await chamar('GET', `/estudio/pecas/${outraConta.id}`)).status, 404, 'peça de B responde não encontrado');
  });
  await comServidor(rotas, B, banco, semShell, async (chamar) => {
    const n = (await chamar('GET', `/estudio/pecas/${outraConta.id}`)).corpo.peca.numeros;
    assert.deepEqual([n.visitas_pagina, n.contatos], [2, 1], 'só as visitas e o contato da campanha da peça de B');
    assert.equal((await chamar('GET', `/estudio/pecas/${peca.id}`)).status, 404);
  });
});

test('B10 (#370): a delegação de uma conta não vale em outra; B não lê nem muda as delegações de A', async () => {
  const banco = new BancoFalso({ ...UNICOS, agentes_conta: ['modelo'], acoes_agente: ['chave_idempotencia'] });
  const ia = { estadoSlot: async (slot: string) => ({ pedido: slot, efetivo: null, backup: null }) };
  const eventos = { publicar: async () => ({ id: 1 }) };
  await comServidor(rotas, { ...A, extras: { ia, eventos } }, banco, semShell, async (chamar) => {
    const r = await chamar('PATCH', '/agentes/mensageiro', { versao: 0, delegacoes: { responder: true } });
    assert.equal(r.status, 200, JSON.stringify(r.corpo));
  });
  await comServidor(rotas, { ...B, extras: { ia, eventos } }, banco, semShell, async (chamar) => {
    const lista = await chamar('GET', '/agentes');
    const msg = lista.corpo.agentes.find((a: any) => a.modelo === 'mensageiro');
    assert.equal(msg.delegacoes.find((d: any) => d.verbo === 'responder').delegado, false, 'B não vê a delegação de A');
    assert.equal(msg.versao, 0);
    // B grava a própria linha, sem tocar na de A.
    assert.equal((await chamar('PATCH', '/agentes/mensageiro', { versao: 0, delegacoes: { agendar: true } })).status, 200);
  });
  const linhas = banco.linhas('agentes_conta');
  assert.equal(linhas.length, 2);
  const deA = linhas.find((l) => l.conta_id === 100)!;
  assert.deepEqual([deA.permissoes.responder?.delegado, deA.permissoes.agendar], [true, undefined], 'a linha de A ficou como A deixou');
  // O agente agindo em B não usa a delegação de A: vai a "Para você" de B.
  const envelope = (conta: number) =>
    banco.dados(conta).transaction((trx: any) =>
      gravarEnvelope(trx, conta, {
        chave: `b10-iso:${conta}`, agente: 'mensageiro', canal: 'portal_cliente', nivel: 'porteiro', titulo: 'Teste', remetente: { papel: 'cliente' },
        evento_fonte: { tipo: 'teste', id: conta }, refs: {},
        classificacao: { intencao: 'pedir_informacao', tipo_acao: 'responder', urgencia: 'hoje', sensibilidade: [], destino: 'mensageiro', certeza: 'alta', resumo: 'x' },
      } as never),
    );
  assert.equal((await envelope(200)).linha.estado, 'escalada', 'em B, responder não foi delegado');
  assert.equal((await envelope(100)).linha.estado, 'executada', 'controle positivo: em A, foi');
});

test('B7 (#367): documentos do negócio da conta A não aparecem para B; negócio e documento de A respondem "não encontrado"; a lista padrão de B não vale em A', async () => {
  const banco = new BancoFalso({ ...UNICOS, contatos: ['telefone'], etapas_funil: ['pipeline+nome'], origens: ['canal+campanha'] });
  let negA = 0;
  let docA = 0;
  await comServidor(rotas, A, banco, semShell, async (chamar) => {
    const cid = (await chamar('POST', '/contatos', { nome: 'Cliente de A', telefone: '61988887777', papeis: 'comprador' })).corpo.id;
    negA = (await chamar('POST', '/negocios', { contato_id: cid })).corpo.id;
    const r = await chamar('GET', `/negocios/${negA}/documentos`);
    assert.equal(r.corpo.texto, 'Documentos 0 de 5');
    docA = r.corpo.itens[0].id;
  });
  await comServidor(rotas, B, banco, semShell, async (chamar) => {
    // A lista padrão de B é só de B.
    assert.equal((await chamar('PUT', '/ajustes/documentos-padrao', { pipeline: 'compra', itens: ['Só de B'] })).status, 200);
    assert.deepEqual([(await chamar('GET', `/negocios/${negA}/documentos`)).status], [404]);
    assert.equal((await chamar('POST', `/negocios/${negA}/documentos`, { nome: 'Invasão' })).status, 404);
    assert.equal((await chamar('PATCH', `/negocios/${negA}/documentos/${docA}`, { feito: true })).status, 404);
    assert.equal((await chamar('PATCH', `/negocios/${negA}/documentos/${docA}/remover`)).status, 404);
    // Documento de A pendurado num negócio de B também não passa.
    const cidB = (await chamar('POST', '/contatos', { nome: 'Cliente de B', telefone: '61977776666', papeis: 'comprador' })).corpo.id;
    const negB = (await chamar('POST', '/negocios', { contato_id: cidB })).corpo.id;
    const docsB = (await chamar('GET', `/negocios/${negB}/documentos`)).corpo;
    assert.deepEqual(docsB.itens.map((i: any) => i.nome), ['Só de B']);
    assert.equal((await chamar('PATCH', `/negocios/${negB}/documentos/${docA}`, { feito: true })).status, 404);
  });
  const deA = banco.linhas('documentos_negocio').filter((d) => d.conta_id === 100);
  assert.equal(deA.length, 5);
  assert.ok(deA.every((d) => !d.feito_em && !d.removido_em && d.nome !== 'Invasão'), 'B não mexeu em nada de A');
  await comServidor(rotas, A, banco, semShell, async (chamar) => {
    assert.equal((await chamar('GET', '/ajustes/documentos-padrao?pipeline=compra')).corpo.de_fabrica, true, 'A não herda a lista de B');
  });
  // O lead da Página na conta A nasce com a lista de A, não com a de B.
  banco.linhas('perfis_corretor').push({ id: 9301, conta_id: 100, usuario_id: 1, ativo: true } as any);
  const ctx = banco.ctxSistema([{ id: 100, nome: 'A' }, { id: 200, nome: 'B' }]);
  await reagir.lead_recebido({ id: 9302, payload: { nome: 'Lia', telefone: '+5561966665555', email: null, mensagem: null, imovel_codigo: null, origem: 'pagina' }, conta_id: 100 }, ctx);
  const doLead = banco.linhas('negocios').find((n) => n.conta_id === 100 && n.titulo === 'Compra — Lia')!;
  const docsLead = banco.linhas('documentos_negocio').filter((d) => d.negocio_id === doLead.id);
  assert.equal(docsLead.length, 5);
  assert.ok(docsLead.every((d) => d.conta_id === 100 && d.nome !== 'Só de B'));
});

test('O4 (#367): o mesmo corretor com as contas 100 e 200, alternando a conta ativa, não mistura lista padrão nem documentos; sem conta ativa as rotas recusam', async () => {
  const banco = new BancoFalso({ ...UNICOS, contatos: ['telefone'], etapas_funil: ['pipeline+nome'], origens: ['canal+campanha'] });
  const emA: Ator = { usuario: 1, conta: 100, contas: [100, 200], papeis: ['corretor'] };
  const emB: Ator = { usuario: 1, conta: 200, contas: [100, 200], papeis: ['corretor'] };
  const semAtiva: Ator = { usuario: 1, conta: null, contas: [100, 200], papeis: ['corretor'] };
  let negA = 0;
  let docA = 0;
  await comServidor(rotas, emA, banco, semShell, async (chamar) => {
    assert.equal((await chamar('PUT', '/ajustes/documentos-padrao?pipeline=compra', { itens: ['Só da conta A'] })).status, 200);
    const cid = (await chamar('POST', '/contatos', { nome: 'Cliente de A', telefone: '61988887777', papeis: 'comprador' })).corpo.id;
    negA = (await chamar('POST', '/negocios', { contato_id: cid })).corpo.id;
    const r = await chamar('GET', `/negocios/${negA}/documentos`);
    assert.deepEqual(r.corpo.itens.map((i: any) => i.nome), ['Só da conta A']);
    docA = r.corpo.itens[0].id;
  });
  await comServidor(rotas, emB, banco, semShell, async (chamar) => {
    // A lista de A não aparece em B; o negócio e o documento de A respondem "não encontrado".
    const padrao = (await chamar('GET', '/ajustes/documentos-padrao?pipeline=compra')).corpo;
    assert.equal(padrao.de_fabrica, true);
    assert.ok(!padrao.itens.includes('Só da conta A'));
    for (const [m, c, corpo] of [
      ['GET', `/negocios/${negA}/documentos`, undefined],
      ['POST', `/negocios/${negA}/documentos`, { nome: 'Invasão' }],
      ['PATCH', `/negocios/${negA}/documentos/${docA}`, { feito: true }],
      ['PATCH', `/negocios/${negA}/documentos/${docA}/remover`, undefined],
    ] as const) {
      const r = await chamar(m, c, corpo);
      assert.deepEqual([r.status, r.corpo.codigo], [404, 'NAO_ENCONTRADO'], `${m} ${c}`);
    }
    assert.equal((await chamar('PUT', '/ajustes/documentos-padrao?pipeline=compra', { itens: ['Só da conta B'] })).status, 200);
  });
  // Volta para A: a lista de B não vazou e nada de A foi mexido.
  await comServidor(rotas, emA, banco, semShell, async (chamar) => {
    assert.deepEqual((await chamar('GET', '/ajustes/documentos-padrao?pipeline=compra')).corpo.itens, ['Só da conta A']);
    const r = (await chamar('GET', `/negocios/${negA}/documentos`)).corpo;
    assert.deepEqual(r.itens.map((i: any) => [i.nome, i.feito]), [['Só da conta A', false]]);
  });
  // Sem conta ativa (várias contas e nenhum X-Conta): recusa com 400 CONTA_NAO_INFORMADA (backend/escopo.ts:96-98).
  await comServidor(rotas, semAtiva, banco, semShell, async (chamar) => {
    for (const [m, c, corpo] of [
      ['GET', `/negocios/${negA}/documentos`, undefined],
      ['POST', `/negocios/${negA}/documentos`, { nome: 'X' }],
      ['PATCH', `/negocios/${negA}/documentos/${docA}`, { feito: true }],
      ['GET', '/ajustes/documentos-padrao?pipeline=compra', undefined],
      ['PUT', '/ajustes/documentos-padrao?pipeline=compra', { itens: ['X'] }],
    ] as const) {
      const r = await chamar(m, c, corpo);
      assert.deepEqual([r.status, r.corpo.codigo], [400, 'CONTA_NAO_INFORMADA'], `${m} ${c}`);
    }
  });
  assert.ok(!banco.linhas('documentos_negocio').some((d) => d.nome === 'X' || d.nome === 'Invasão'));
});

test('B15 (#376): a conversa colada só existe na conta ativa; B não lê, não confirma nem alcança o texto de A', async () => {
  const banco = new BancoFalso({ ...UNICOS, contatos: ['telefone'], acoes_agente: ['chave_idempotencia'], agentes_conta: ['modelo'], origens: ['canal+campanha'] });
  await banco.dados(100).criar('agentes_conta', { modelo: 'mensageiro', ligado: true, permissoes: {}, versao: 1 });
  const id = await comServidor(rotas, A, banco, semShell, async (chamar) => {
    const r = await chamar('POST', '/entradas/conversa-colada', { texto: 'Marina Lopes, 61 99999-0000', ciente_envio_ia: true });
    assert.equal(r.status, 202);
    return r.corpo.id as number;
  });
  await banco.dados(100).atualizar('acoes_agente', id, { estado: 'proposta', sugestao: { cadastro: { nome: 'Marina Lopes', telefone: '61999990000' } } });
  const antes = JSON.stringify([...banco.tabelas]);
  await comServidor(rotas, B, banco, semShell, async (chamar) => {
    const lida = await chamar('GET', `/entradas/${id}`);
    assert.equal(lida.status, 404);
    assert.ok(!JSON.stringify(lida.corpo).includes('Marina'));
    assert.equal((await chamar('POST', `/entradas/${id}/confirmar`, { nome: 'Marina', telefone: '61999990000' })).status, 404);
  });
  assert.equal(JSON.stringify([...banco.tabelas]), antes, 'B não mudou nada de A');
  await comServidor(rotas, A, banco, semShell, async (chamar) => assert.equal((await chamar('GET', `/entradas/${id}`)).status, 200, 'controle positivo'));
});

test('B11 (#371): o token do Porteiro, do Mensageiro e do Negociador da conta B não lê nem grava envelope, contato, imóvel ou negociação da conta A', async () => {
  const banco = new BancoFalso({ ...UNICOS, acoes_agente: ['chave_idempotencia'] });
  const dA = banco.dados(100);
  const contato = await dA.criar('contatos', { nome: 'Cliente de A', papeis: 'comprador', responsavel_id: 1 });
  const imovel = await dA.criar('imoveis', { codigo: 'IM-A', titulo: 'Apto de A', tipo: 'apartamento', situacao: 'ativo' });
  const negociacao = await dA.criar('negociacoes', { codigo: 'NEG-A', contato_id: contato.id, imovel_id: imovel.id, estado: 'ativa', conduzida_por: 'ia', rodadas: 0 });
  const base = { versao: 1, recebido_em: new Date().toISOString(), remetente: { papel: 'cliente', contato_id: contato.id }, canal: 'portal_cliente', agente: 'app', titulo: 'x', sensibilidade: [], tipo_acao: 'responder' };
  const aClassificar = await dA.criar('acoes_agente', { ...base, chave_idempotencia: 'b11:1', estado: 'a_classificar', refs: { contato_id: contato.id, imovel_id: imovel.id } });
  const aPlanejar = await dA.criar('acoes_agente', { ...base, chave_idempotencia: 'b11:2', estado: 'a_planejar', destino: 'mensageiro', refs: { contato_id: contato.id } });
  const doNegociador = await dA.criar('acoes_agente', { ...base, chave_idempotencia: 'b11:3', estado: 'a_planejar', destino: 'negociador', tipo_acao: 'negociar', refs: { contato_id: contato.id, negociacao_id: negociacao.id } });
  // B12: o sinal de cada persona grava a linha dela em `agentes_conta`, na conta dela (200); a conta A não muda.
  const daContaA = () => JSON.stringify([...banco.tabelas].map(([t, ls]) => [t, (ls as Record<string, unknown>[]).filter((l) => l.conta_id === 100)]).filter(([, ls]) => (ls as unknown[]).length));
  const antes = daContaA();
  const classificacao = { intencao: 'outra', tipo_acao: 'registrar', urgencia: 'hoje', sensibilidade: [], destino: 'nenhum', certeza: 'alta', resumo: 'x' };
  const plano = { passos: [{ tipo_acao: 'responder', parametros: { texto: 'Oi' } }], precisa_aprovacao: false, motivo: 'x' };
  await comServidor(rotas, { usuario: 61, conta: 200, papeis: ['porteiro'] }, banco, semShell, async (chamar) => {
    assert.equal((await chamar('PATCH', `/agentes/envelopes/${aClassificar.id}/classificacao`, classificacao)).status, 404);
    const fila = await chamar('GET', '/agentes/porteiro/fila');
    assert.equal(fila.corpo.total, 0, 'a fila de B não traz o envelope de A');
  });
  await comServidor(rotas, { usuario: 62, conta: 200, papeis: ['mensageiro'] }, banco, semShell, async (chamar) => {
    assert.equal((await chamar('GET', `/agentes/envelopes/${aPlanejar.id}/contexto`)).status, 404);
    assert.equal((await chamar('POST', `/agentes/envelopes/${aPlanejar.id}/plano`, plano)).status, 404);
    assert.equal((await chamar('GET', '/agentes/mensageiro/fila')).corpo.total, 0);
  });
  await comServidor(rotas, { usuario: 63, conta: 200, papeis: ['negociador_ia'] }, banco, semShell, async (chamar) => {
    assert.equal((await chamar('GET', `/agentes/negociacoes/${negociacao.id}`)).status, 404);
    assert.equal((await chamar('POST', `/agentes/negociacoes/${negociacao.id}/movimento`, { envelope_id: doNegociador.id, movimento: 'pedir_informacao' })).status, 404);
    assert.equal((await chamar('GET', '/agentes/negociador/fila')).corpo.total, 0);
  });
  assert.equal(daContaA(), antes, 'nenhuma persona de B gravou na conta A');
  // Controle positivo: a persona de A alcança o próprio envelope.
  await comServidor(rotas, { usuario: 51, conta: 100, papeis: ['porteiro'] }, banco, semShell, async (chamar) => {
    assert.equal((await chamar('GET', '/agentes/porteiro/fila')).corpo.total, 1);
  });
});

test('B12 (#372): o lembrete de agente parado só toca envelope da própria conta; o limite e o resumo do dia de uma conta não contam a outra', async () => {
  const banco = new BancoFalso({ ...UNICOS, acoes_agente: ['chave_idempotencia'] });
  const hoje = new Date().toISOString();
  const env = (conta: number, chave: string) =>
    banco.dados(conta).criar('acoes_agente', {
      versao: 1, chave_idempotencia: chave, recebido_em: hoje, remetente: { papel: 'cliente' }, canal: 'portal_cliente', agente: 'app', titulo: 'x',
      sensibilidade: [], tipo_acao: 'responder', estado: 'a_classificar', refs: {}, classificado_por: { nivel: 'regra', se_parar: { estado: 'escalada', por_que_parou: null } },
    });
  const deA = await env(100, 'b12:a');
  await banco.dados(100).criar('agentes_conta', { modelo: 'porteiro', ligado: false, ultimo_sinal_em: hoje, uso_dia: 7, uso_dia_em: hoje.slice(0, 10) });
  const ctx = { ...banco.ctxSistema([{ id: 100, nome: 'A' }, { id: 200, nome: 'B' }]), eventos: { publicar: async () => ({ id: 1 }), agendar: async () => ({ id: 1 }) } };
  // O lembrete com a conta B e o id do envelope de A não muda nada (nem em A, nem cria queda em B).
  const antes = JSON.stringify(banco.linhas('acoes_agente'));
  await reagir.agente_parado({ payload: { acao_id: deA.id }, conta_id: 200 } as never, ctx as never);
  assert.equal(JSON.stringify(banco.linhas('acoes_agente')), antes, 'envelope de A intocado pelo lembrete de B');
  assert.equal(banco.linhas('agentes_conta').filter((l) => l.conta_id === 200).length, 0, 'nenhuma queda aberta em B');
  // O Porteiro de B classifica um envelope de B: conta só em B; o uso de A continua 7.
  const deB = await env(200, 'b12:b');
  await comServidor(rotas, { usuario: 61, conta: 200, papeis: ['porteiro'] }, banco, semShell, async (chamar) => {
    const r = await chamar('PATCH', `/agentes/envelopes/${deB.id}/classificacao`, { intencao: 'outra', tipo_acao: 'registrar', urgencia: 'hoje', sensibilidade: [], destino: 'nenhum', certeza: 'alta', resumo: 'x' });
    assert.equal(r.status, 200, JSON.stringify(r.corpo));
  });
  const uso = (conta: number) => banco.linhas('agentes_conta').find((l) => l.conta_id === conta && l.modelo === 'porteiro')?.uso_dia;
  assert.deepEqual([uso(100), uso(200)], [7, 1]);
  // O resumo do dia de A não conta a leitura do Porteiro de B.
  await comServidor(rotas, { usuario: 1, conta: 100, papeis: ['corretor'] }, banco, semShell, async (chamar) => {
    const p = (await chamar('GET', '/agentes')).corpo.agentes.find((x: any) => x.modelo === 'porteiro');
    assert.equal(p.resumo_dia.lidas, 0);
    assert.equal(p.uso.hoje >= 0, true);
  });
  await comServidor(rotas, { usuario: 2, conta: 200, papeis: ['corretor'] }, banco, semShell, async (chamar) => {
    const p = (await chamar('GET', '/agentes')).corpo.agentes.find((x: any) => x.modelo === 'porteiro');
    assert.deepEqual([p.resumo_dia.lidas, p.uso.hoje], [1, 1]);
  });
  // Na conta certa, o lembrete trata o envelope de A.
  await reagir.agente_parado({ payload: { acao_id: deA.id }, conta_id: 100 } as never, ctx as never);
  assert.equal(banco.linhas('acoes_agente').find((l) => l.id === deA.id)!.estado, 'escalada');
});

test('B14 (#375): o Negociador de fora de uma conta não envia nem lê na outra; a persona ativa em A não desliga o motor de B', async () => {
  const banco = new BancoFalso({ ...UNICOS, acoes_agente: ['chave_idempotencia'] });
  const semear = async (conta: number) => {
    const d = banco.dados(conta);
    const contato = await d.criar('contatos', { nome: `Cliente ${conta}`, papeis: 'comprador', responsavel_id: 1 });
    const n = await d.criar('negociacoes', { codigo: `NEG-${conta}`, contato_id: contato.id, estado: 'ativa', conduzida_por: 'ia', rodadas: 1 });
    const m = await d.criar('mandatos_negociacao', { negociacao_id: n.id, preco_pedido_c: 150_000_000, alvo_c: 141_357_913, recuo_c: 132_468_024, concessoes: [], passo_max_pct: 0.3, rodadas_max: 5, validade: '2099-12-31', autonomia: 'faz_sozinho', autorizacao_proprietario: { por: 'corretor' }, versao: 1 });
    await d.atualizar('negociacoes', n.id, { mandato_id: m.id });
    await d.criar('propostas', { negociacao_id: n.id, rodada: 1, direcao: 'comprador', autor_tipo: 'cliente', valor_c: 135_000_000, canal: 'portal', estado: 'registrada' });
    await d.criar('agentes_conta', { modelo: 'negociador', ligado: true, versao: 1, permissoes: { enviar_contraproposta: 'faz_sozinho' }, ...(conta === 100 ? { ultimo_sinal_em: new Date().toISOString() } : {}) });
    const env = await d.criar('acoes_agente', { versao: 1, chave_idempotencia: `b14:${conta}`, recebido_em: new Date(Date.now() + 1000).toISOString(), remetente: { papel: 'cliente', contato_id: contato.id }, canal: 'portal_cliente', agente: 'app', titulo: 'x', sensibilidade: ['preco'], certeza: 'alta', tipo_acao: 'negociar', intencao: 'falar_preco', estado: 'a_planejar', destino: 'negociador', refs: { contato_id: contato.id, negociacao_id: n.id } });
    return { n, env };
  };
  const a = await semear(100);
  const b = await semear(200);
  // Quem conduz: a persona ativa em A não vale em B (lá segue o motor do app). Antes de a persona de B dar sinal.
  await comServidor(rotas, B, banco, semShell, async (chamar) => {
    assert.equal((await chamar('GET', `/negociacoes/${a.n.id}`)).status, 404);
    assert.equal((await chamar('GET', `/negociacoes/${b.n.id}`)).corpo.conducao.por, 'motor');
  });
  await comServidor(rotas, A, banco, semShell, async (chamar) => {
    assert.equal((await chamar('GET', `/negociacoes/${a.n.id}`)).corpo.conducao.por, 'persona');
  });
  const daContaA = () => JSON.stringify([...banco.tabelas].map(([t, ls]) => [t, (ls as Record<string, unknown>[]).filter((l) => l.conta_id === 100 && t !== 'agentes_conta')]));
  const antes = daContaA();
  const mov = { envelope_id: a.env.id, movimento: 'contraproposta', contraproposta: { valor_c: 147_000_000, validade_horas: 48 }, passar_ao_corretor: false };
  await comServidor(rotas, { usuario: 63, conta: 200, papeis: ['negociador_ia'] }, banco, semShell, async (chamar) => {
    const r = await chamar('POST', `/agentes/negociacoes/${a.n.id}/movimento`, mov);
    assert.equal(r.status, 404);
    assert.ok(!JSON.stringify(r.corpo).includes('132468024'));
    assert.equal((await chamar('POST', `/agentes/negociacoes/${b.n.id}/movimento`, mov)).status, 404, 'envelope de A na negociação de B');
  });
  assert.equal(daContaA(), antes, 'a persona de B não enviou nada na conta A');
  assert.ok(!banco.linhas('propostas').some((p) => p.direcao === 'vendedor'));
});

test('#498: a mensagem do portal só se liga a negociação da mesma conta e do mesmo cliente', async () => {
  const banco = new BancoFalso({ ...UNICOS, acoes_agente: ['chave_idempotencia'] });
  const dA = banco.dados(100);
  const semear = async (d: ReturnType<BancoFalso['dados']>, nome: string) => {
    const contato = await d.criar('contatos', { nome, papeis: 'comprador', responsavel_id: 1 });
    const n = await d.criar('negociacoes', { codigo: `NEG-${nome}`, contato_id: contato.id, estado: 'ativa', conduzida_por: 'corretor', rodadas: 0 });
    return { contato: contato.id as number, negociacao: n.id as number };
  };
  const cliente = await semear(dA, 'Cliente');
  const vizinho = await semear(dA, 'Vizinho');
  const deFora = await semear(banco.dados(200), 'Fora');
  const ctx = { ...banco.ctxSistema([{ id: 100, nome: 'A' }, { id: 200, nome: 'B' }]), eventos: { publicar: async () => ({ id: 1 }), agendar: async () => ({ id: 1 }) } };
  let evento = 0;
  const mandar = async (texto: string, negociacao: number | null) => {
    await reagir.acao_cliente_recebida({ id: ++evento, payload: { contato_id: cliente.contato, tipo: 'mensagem', texto, visita: null, tarefa: null, negociacao, proposta: null, valor_c: null }, conta_id: 100 } as never, ctx as never);
    const mensagem = banco.linhas('mensagens').find((m) => m.conteudo === texto)!;
    assert.ok(mensagem, `a mensagem "${texto}" chega`);
    assert.equal(mensagem.contato_id, cliente.contato);
    const envelope = banco.linhas('acoes_agente').find((a) => a.entrada_ref?.id === mensagem.id)!;
    return [mensagem.dados?.negociacao_id ?? null, envelope.refs.negociacao_id ?? null];
  };
  assert.deepEqual(await mandar('Bom dia', cliente.negociacao), [cliente.negociacao, cliente.negociacao], 'controle positivo');
  for (const [caso, alheia] of [['outro cliente', vizinho.negociacao], ['outra conta', deFora.negociacao]] as const) {
    assert.deepEqual(await mandar(`Olá (${caso})`, alheia), [null, null], caso);
    // Com fala de preço também: o Negociador não troca a referência alheia pela negociação do cliente.
    assert.deepEqual(await mandar(`Faz um desconto? (${caso})`, alheia), [null, null], `${caso}, com fala de preço`);
  }
});

test('#498: a passagem ao Negociador não traz item de outro cliente', async () => {
  const banco = new BancoFalso({ ...UNICOS, acoes_agente: ['chave_idempotencia'] });
  const d = banco.dados(100);
  const contato = await d.criar('contatos', { nome: 'Cliente', papeis: 'comprador', responsavel_id: 1 });
  const vizinho = await d.criar('contatos', { nome: 'Vizinho', papeis: 'comprador', responsavel_id: 1 });
  const n = await d.criar('negociacoes', { codigo: 'NEG-1', contato_id: contato.id, estado: 'ativa', conduzida_por: 'ia', rodadas: 0 });
  const item = async (quem: number, texto: string, recebido_em: string) => {
    const msg = await d.criar('mensagens', { contato_id: quem, direcao: 'entrada', autor_tipo: 'contato', canal: 'portal', tipo: 'texto', conteudo: texto, em: recebido_em });
    return d.criar('acoes_agente', {
      versao: 1, chave_idempotencia: `498:${msg.id}`, recebido_em, remetente: { papel: 'cliente', contato_id: quem }, canal: 'portal_cliente', agente: 'app', titulo: 'x', sensibilidade: [],
      tipo_acao: 'negociar', intencao: 'falar_preco', estado: 'a_planejar', destino: 'negociador', refs: { contato_id: quem, negociacao_id: n.id }, entrada_ref: { tabela: 'mensagens', id: msg.id },
    });
  };
  const proprio = await item(contato.id, 'Texto do cliente', '2026-12-01T10:00:00.000Z');
  // O item alheio é o mais recente: sem a trava, seria o escolhido.
  const alheio = await item(vizinho.id, 'Texto do vizinho', '2026-12-02T10:00:00.000Z');
  await comServidor(rotas, { usuario: 63, conta: 100, papeis: ['negociador_ia'] }, banco, semShell, async (chamar) => {
    for (const url of [`/agentes/negociacoes/${n.id}`, `/agentes/negociacoes/${n.id}?envelope_id=${alheio.id}`]) {
      const r = await chamar('GET', url);
      assert.equal(r.status, 200, JSON.stringify(r.corpo));
      assert.notEqual(r.corpo.passagem.envelope?.id, alheio.id, url);
      assert.ok(!JSON.stringify(r.corpo.passagem).includes('Texto do vizinho'), url);
    }
    assert.equal((await chamar('GET', `/agentes/negociacoes/${n.id}`)).corpo.passagem.envelope.id, proprio.id, 'controle positivo');
  });
});
