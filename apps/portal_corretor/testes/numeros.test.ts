import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rotas } from '../backend/rotas';
import { semear } from '../backend/semente';
import { calcularKpis, chegou, marcoMaisAvancado, previsaoPonderada, serieDeLeads } from '../comum/numeros';
import { BancoFalso, comServidor, type Ator } from './apoio';

const UNICOS = { contatos: ['telefone'], etapas_funil: ['pipeline+nome'], playbook_funil: ['etapa_id+temperatura'], imoveis: ['codigo'], visitas: ['atividade_id'], origens: ['canal+campanha'] };
const A: Ator = { usuario: 1, conta: 100, papeis: ['corretor'] };
const B: Ator = { usuario: 2, conta: 200, papeis: ['corretor'] };

test('regras puras: marco alcançado, KPIs do período e previsão ponderada', () => {
  assert.equal(marcoMaisAvancado('compra', 'visitou', 'atendimento'), 'visitou', 'recuar não apaga o alcançado');
  assert.equal(marcoMaisAvancado('compra', 'visitou', 'proposta'), 'proposta');
  assert.equal(marcoMaisAvancado('compra', null, 'novo'), 'novo');
  const base = { pipeline: 'compra', ganho_em: null, perdido_em: null, motivo_perda: null, valor_estimado_c: null, comissao_pct: null };
  assert.equal(chegou({ ...base, criado_em: '', marco_max: 'proposta' }, 'visitou'), true);
  assert.equal(chegou({ ...base, criado_em: '', marco_max: 'atendimento' }, 'visitou'), false);
  assert.equal(chegou({ ...base, criado_em: '', marco_max: null, ganho_em: 'x' }, 'proposta'), true, 'ganho passou por tudo');
  const de = '2026-10-01T00:00:00.000Z';
  const ate = '2026-11-01T00:00:00.000Z';
  const k = calcularKpis(
    [
      { ...base, criado_em: '2026-10-05T00:00:00.000Z', marco_max: 'novo' },
      { ...base, criado_em: new Date('2026-10-06T00:00:00.000Z'), marco_max: 'visitou', origem_canal: 'portal' },
      { ...base, criado_em: '2026-10-07T00:00:00.000Z', marco_max: 'proposta', ganho_em: '2026-10-17T00:00:00.000Z', valor_estimado_c: 1000, origem_canal: 'portal' },
      { ...base, criado_em: '2026-09-01T00:00:00.000Z', marco_max: 'visitou', perdido_em: '2026-10-10T00:00:00.000Z', motivo_perda: 'preco' },
    ],
    de,
    ate,
  );
  assert.deepEqual([k.leads, k.lead_visita, k.visita_proposta, k.proposta_ganho, k.conversao_total, k.ganhos, k.ciclo_medio_dias, k.vgv_c], [3, 0.667, 0.5, 1, 0.333, 1, 10, 1000]);
  assert.deepEqual(k.motivos_perda, [{ motivo: 'preco', quantidade: 1 }]);
  assert.deepEqual(k.por_origem[0], { canal: 'portal', leads: 2, visitaram: 2, ganhos: 1, abertos: 1, perdidos: 0 });
  assert.deepEqual(k.etapas, { leads: 3, atendimento: 2, visitou: 2, proposta: 1, ganhos: 1 });
  assert.equal(k.clientes_unicos, 3, 'sem contato_id, cada negócio conta como um cliente');
  assert.equal(calcularKpis([{ ...base, criado_em: '2026-10-05T00:00:00.000Z', marco_max: 'novo', contato_id: 7 }, { ...base, criado_em: '2026-10-06T00:00:00.000Z', marco_max: 'novo', contato_id: 7 }], de, ate).clientes_unicos, 1);
  // Série de leads: 7 dias, dia a dia; o anterior alinhado pela posição; venda e fora do alcance ficam de fora.
  const agora = new Date('2026-10-08T00:00:00.000Z');
  const s = serieDeLeads(
    [
      { ...base, criado_em: '2026-10-01T03:00:00.000Z', marco_max: 'novo' },
      { ...base, criado_em: '2026-10-07T23:00:00.000Z', marco_max: 'novo' },
      { ...base, criado_em: '2026-09-24T05:00:00.000Z', marco_max: 'novo' },
      { ...base, pipeline: 'venda_captacao', criado_em: '2026-10-02T00:00:00.000Z', marco_max: 'contato' },
      { ...base, criado_em: '2026-08-01T00:00:00.000Z', marco_max: 'novo' },
    ],
    7,
    agora,
  );
  assert.deepEqual(s.atual, [1, 0, 0, 0, 0, 0, 1]);
  assert.deepEqual(s.anterior, [1, 0, 0, 0, 0, 0, 0]);
  assert.equal(s.categorias.length, 7);
  assert.equal(serieDeLeads([], 365, agora).categorias.length, 12);
  assert.equal(serieDeLeads([], 90, agora).atual.length, 13);
  // Ganho no período de negócio aberto antes: conta em vendas, não entra na coorte; ganho fora não conta.
  const k2 = calcularKpis(
    [
      { ...base, criado_em: '2026-08-01T00:00:00.000Z', marco_max: 'proposta', ganho_em: '2026-10-02T00:00:00.000Z', valor_estimado_c: 500 },
      { ...base, criado_em: '2026-10-03T00:00:00.000Z', marco_max: 'proposta', ganho_em: '2026-11-02T00:00:00.000Z', valor_estimado_c: 700 },
      { ...base, pipeline: 'venda_captacao', criado_em: '2026-10-04T00:00:00.000Z', marco_max: 'autorizacao' },
      { ...base, pipeline: 'venda_captacao', criado_em: '2026-10-04T00:00:00.000Z', marco_max: 'avaliacao' },
    ],
    de,
    ate,
  );
  assert.deepEqual([k2.leads, k2.ganhos, k2.vgv_c, k2.conversao_total, k2.captacoes], [1, 1, 500, 1, 1]);
  assert.equal(calcularKpis([], de, ate).lead_visita, null, 'sem leads, taxa nula');
  assert.equal(calcularKpis([], de, ate).vgv_c, null);
  assert.deepEqual(previsaoPonderada([
    { ...base, criado_em: '', marco_max: null, aberto: true, valor_estimado_c: 100000, comissao_pct: '0.05', probabilidade: '0.5' },
    { ...base, criado_em: '', marco_max: null, aberto: true, valor_estimado_c: 100000, comissao_pct: null, probabilidade: 0.5 },
    { ...base, criado_em: '', marco_max: null, aberto: false, valor_estimado_c: 999, comissao_pct: 1, probabilidade: 1 },
  ]), { valor_c: 2500, sem_dados: 1 });
  assert.deepEqual(previsaoPonderada([]), { valor_c: null, sem_dados: 0 });
});

test('semente marca a conta de teste; demonstração gera o conjunto e os números batem com a conferência manual', async () => {
  const banco = new BancoFalso(UNICOS);
  // Conta demo pela semente do boot.
  await semear(banco.ctxSistema([{ id: 100, nome: 'Corretora Teste (demo)' }]));
  assert.equal(banco.linhas('perfil_conta')[0].demo, true);
  await comServidor(rotas, A, banco, {}, async (chamar) => {
    assert.equal((await chamar('GET', '/inicio')).corpo.demo_disponivel, true);
    const g = await chamar('POST', '/demo/semear', {});
    assert.equal(g.status, 201);
    assert.equal((await chamar('POST', '/demo/semear', {})).status, 409, 'só numa conta vazia');
    const n = (await chamar('GET', '/numeros?dias=30')).corpo;
    // Conferência manual em docs/desempenho.md (conjunto do guia, specs/telas_padrao_b.md §5).
    assert.deepEqual(
      [n.atual.leads, n.atual.lead_atendimento, n.atual.lead_visita, n.atual.visita_proposta, n.atual.proposta_ganho, n.atual.conversao_total, n.atual.ganhos, n.atual.vgv_c, n.atual.captacoes, n.atual.visitas],
      [6, 0.833, 0.5, 0.667, 0, 0, 0, 0, 0, 1],
    );
    assert.deepEqual(n.atual.motivos_perda, []);
    assert.deepEqual(n.atual.etapas, { leads: 6, atendimento: 5, visitou: 3, proposta: 2, ganhos: 0 });
    assert.equal(n.atual.clientes_unicos, 6);
    assert.deepEqual(n.atual.por_origem.map((o: any) => [o.canal, o.leads, o.abertos]).sort(), [['indicacao', 1, 1], ['instagram', 1, 1], ['pagina', 1, 1], ['placa', 1, 1], ['portal', 1, 1], ['whatsapp', 1, 1]]);
    assert.equal(n.serie_leads.atual.reduce((a: number, b: number) => a + b, 0), 6, 'a série soma os leads do período');
    // 5% × (1,45 mi × 70% + 920 mil × 70% + 800 mil × 15% + 400 mil × 5% + 600 mil × 15% + 395 mil × 45%)
    // (#281: funil enxuto, Carlos e Roberto em "Em atendimento" a 15%, Marcos em "Visita" a 45%; eram 10482500)
    assert.deepEqual(n.previsao, { valor_c: 10333750, sem_dados: 0 });
    assert.equal(n.anterior.leads, 0);
    const inicio = (await chamar('GET', '/inicio')).corpo;
    assert.deepEqual([inicio.semana.novos_contatos, inicio.semana.leads, inicio.semana.atendidos, inicio.semana.previsao_c], [6, 6, 5, 10333750]);
    assert.equal(inicio.demo_disponivel, false, 'com contatos, a demonstração não se oferece mais');
  });
  // Conta que não é de teste não gera.
  await comServidor(rotas, B, banco, {}, async (chamar) => {
    assert.equal((await chamar('POST', '/demo/semear', {})).status, 403);
    assert.equal((await chamar('GET', '/inicio')).corpo.demo_disponivel, false);
  });
});

test('demonstração convive com imóvel e origem já cadastrados e explica etapa renomeada', async () => {
  const banco = new BancoFalso(UNICOS);
  const C: Ator = { usuario: 3, conta: 300, papeis: ['corretor'] };
  const D: Ator = { usuario: 4, conta: 400, papeis: ['corretor'] };
  await semear(banco.ctxSistema([{ id: 300, nome: 'Teste C (demo)' }, { id: 400, nome: 'Teste D (demo)' }]));
  await comServidor(rotas, C, banco, {}, async (chamar) => {
    await chamar('POST', '/imoveis', { tipo: 'casa', cidade: 'Brasília', codigo: 'IM-0001' });
    const c = (await chamar('POST', '/contatos', { nome: 'Temporário', telefone: '61911112222', origem_canal: 'portal' })).corpo;
    await chamar('PATCH', `/contatos/${c.id}/remover`, {});
    const g = await chamar('POST', '/demo/semear', {});
    assert.equal(g.status, 201);
    const codigos = banco.linhas('imoveis').filter((i) => i.conta_id === 300).map((i) => i.codigo).sort();
    assert.deepEqual(codigos, ['IM-0001', 'IM-0002', 'IM-0003', 'IM-0004', 'IM-0005']);
    assert.equal(banco.linhas('origens').filter((o) => o.conta_id === 300 && o.canal === 'portal').length, 1, 'origem existente reaproveitada');
  });
  await comServidor(rotas, D, banco, {}, async (chamar) => {
    await chamar('POST', '/funil/preparar', {}); // semeia as etapas padrão (issue #32: o GET não grava)
    // A conta 400 recebe o conjunto do segundo corretor, que usa "Em atendimento".
    banco.linhas('etapas_funil').find((e) => e.conta_id === 400 && e.nome === 'Em atendimento')!.nome = 'Atendendo';
    const r = await chamar('POST', '/demo/semear', {});
    assert.equal(r.status, 422);
    assert.equal(r.corpo.codigo ?? r.corpo.erro?.codigo, 'ETAPAS_ALTERADAS');
    assert.equal(banco.linhas('contatos').filter((x) => x.conta_id === 400).length, 0);
  });
});

test('envio registrado entra no histórico, conta como contato e traz o texto pronto', async () => {
  const banco = new BancoFalso(UNICOS);
  await comServidor(rotas, A, banco, {}, async (chamar) => {
    const c = (await chamar('POST', '/contatos', { nome: 'Rita Souza', telefone: '61988881111' })).corpo;
    const im = (await chamar('POST', '/imoveis', { tipo: 'apartamento', cidade: 'Brasília', bairro: 'Sudoeste', titulo: 'Apto 2 quartos' })).corpo;
    // Anunciável (envio só aceita imóvel ativo com autorização vigente).
    banco.linhas('imoveis').find((i) => i.id === im.id)!.situacao = 'ativo';
    await banco.dados(100).criar('autorizacoes_venda', { imovel_id: im.id, situacao: 'assinada', inicio: '2020-01-01', fim: '2099-12-31', documento_midia_id: 1 });
    await chamar('PATCH', `/imoveis/${im.id}`, { preco: 720000 });
    banco.linhas('contatos')[0].ultimo_contato_em = '2020-01-01T00:00:00.000Z';
    assert.equal((await chamar('POST', '/envios', { contato_id: c.id, tipo: 'imovel' })).status, 422, 'imóvel obrigatório');
    const r = await chamar('POST', '/envios', { contato_id: c.id, tipo: 'imovel', imovel_id: im.id, canal: 'whatsapp' });
    assert.equal(r.status, 201);
    assert.match(r.corpo.mensagem, /Olá, Rita! .*Apto 2 quartos em Sudoeste, Brasília, R\$\s?720\.000,00/);
    assert.ok(r.corpo.envio.link_rastreado);
    assert.ok(banco.linhas('contatos')[0].ultimo_contato_em > '2026-01-01');
    assert.equal((await chamar('GET', `/envios?contato_id=${c.id}`)).corpo.total, 1);
    assert.equal((await chamar('GET', `/envios?imovel_id=${im.id}`)).corpo.total, 1);
    assert.ok(banco.linhas('linha_do_tempo').some((l) => l.tipo === 'envio.registrado'));
  });
  await comServidor(rotas, B, banco, {}, async (chamar) => {
    const meu = (await chamar('POST', '/contatos', { nome: 'Outro', telefone: '61955550000' })).corpo;
    const alheioImovel = banco.linhas('imoveis').find((i) => i.conta_id === 100)!.id;
    const alheioNegocio = (await comServidor(rotas, A, banco, {}, async (ch) => (await ch('POST', '/negocios', { contato_id: banco.linhas('contatos')[0].id })).corpo.id));
    assert.equal((await chamar('POST', '/envios', { contato_id: meu.id, tipo: 'mensagem', imovel_id: alheioImovel })).status, 422, 'imóvel de outra conta');
    assert.equal((await chamar('POST', '/envios', { contato_id: meu.id, tipo: 'mensagem', negocio_id: alheioNegocio })).status, 422, 'negócio de outra conta');
    assert.equal((await chamar('GET', '/envios')).corpo.total, 0);
    assert.equal((await chamar('POST', '/envios', { contato_id: banco.linhas('contatos')[0].id, tipo: 'mensagem' })).status, 422);
    assert.equal((await chamar('GET', '/numeros')).corpo.atual.leads, 0);
  });
  await comServidor(rotas, { usuario: 9, conta: null, papeis: ['operacao'] }, banco, {}, async (chamar) => {
    assert.equal((await chamar('GET', '/numeros')).status, 403);
    assert.equal((await chamar('POST', '/envios', {})).status, 403);
    assert.equal((await chamar('POST', '/demo/semear', {})).status, 403);
  });
});

test('negócio guarda o marco mais avançado e a comissão em fração', async () => {
  const banco = new BancoFalso(UNICOS);
  await comServidor(rotas, A, banco, {}, async (chamar) => {
    const c = (await chamar('POST', '/contatos', { nome: 'Saulo', telefone: '61977771111' })).corpo;
    assert.equal((await chamar('POST', '/negocios', { contato_id: c.id, comissao: 150 })).status, 422);
    const n = (await chamar('POST', '/negocios', { contato_id: c.id, comissao: '6,5' })).corpo;
    assert.deepEqual([n.marco_max, Number(n.comissao_pct)], ['novo', 0.065]);
    const etapas = (await chamar('GET', '/funil/etapas?pipeline=compra')).corpo.etapas;
    const visitou = etapas.find((e: any) => e.nome === 'Visita'); // #281: a etapa de visita do funil enxuto (marco visitou)
    const atendimento = etapas.find((e: any) => e.nome === 'Em atendimento');
    await chamar('PATCH', `/negocios/${n.id}`, { etapa_id: visitou.id });
    await chamar('PATCH', `/negocios/${n.id}`, { etapa_id: atendimento.id });
    assert.equal(banco.linhas('negocios')[0].marco_max, 'visitou');
    assert.equal((await chamar('PATCH', `/negocios/${n.id}`, { comissao: 4 })).status, 200);
    assert.equal(Number(banco.linhas('negocios')[0].comissao_pct), 0.04);
    assert.equal((await chamar('PATCH', `/negocios/${n.id}`, { comissao: -1 })).status, 422);
  });
});
