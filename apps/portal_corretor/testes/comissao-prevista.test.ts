import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rotas, rotasPublicas } from '../backend/rotas';
import { limparLimites } from '../backend/publico';
import {
  AVISO_PERCENTUAL_AJUSTADO,
  bpDoValor,
  comissaoDoPercentual,
  comissaoValorC,
  corpoDoRascunho,
  rascunhoDoNegocio,
  recalcularRascunho,
  reaisCompactos,
  reaisDaComissao,
  resolverComissao,
  rotuloComissaoPrevista,
  somaComissaoPrevista,
} from '../comum/crm';
import { previsaoPonderada, type NegocioNum } from '../comum/numeros';
import { BancoFalso, comServidor, type Ator } from './apoio';

// Comissão prevista no negócio, em percentual e em valor (#282, M2/S5; D-131: dinheiro sem perda).

const UNICOS = { contatos: ['telefone'], imoveis: ['codigo'], visitas: ['atividade_id'], etapas_funil: ['pipeline+nome'], origens: ['canal+campanha'], vitrine_publica: ['tipo+chave'], selecao_itens: ['selecao_id+imovel_id'], paginas_corretor: ['chave'], marca_conta: ['chave'], perfis_corretor: ['usuario_id'] };
const publicados: { tipo: string; payload: unknown }[] = [];
const eventos = { publicar: async (tipo: string, payload: unknown) => void publicados.push({ tipo, payload }) };
const arquivos = { url: async (arquivo: number) => `/arquivo/${arquivo}` };
const A: Ator = { usuario: 1, conta: 100, papeis: ['corretor'], extras: { eventos, arquivos } };
const B: Ator = { usuario: 2, conta: 200, papeis: ['corretor'], extras: { eventos, arquivos } };
const VISITANTE: Ator = { usuario: 0, conta: null, papeis: [], extras: { arquivos } };
const vazio = { valor_estimado_c: null, comissao_pct: null, comissao_valor_c: null };

test('regra pura: conta exata em centavos, meio-para-cima, sem ponto flutuante', () => {
  // 450.000,00 × 5% = 22.500,00
  assert.equal(comissaoValorC(45_000_000, 0.05, null), 2_250_000);
  assert.equal(comissaoValorC(45_000_000, '0.0500', null), 2_250_000, 'percentual como o banco devolve (texto)');
  // 333.333,33 × 3,5% = 11.666,666550 → 11.666,67 (meio-para-cima ao centavo)
  assert.equal(comissaoValorC(33_333_333, 0.035, null), 1_166_667);
  assert.equal(comissaoDoPercentual(1, 5000), 1, '0,5 centavo sobe');
  assert.equal(comissaoDoPercentual(1, 4999), 0);
  // O valor informado é preservado exatamente.
  assert.equal(comissaoValorC(45_000_000, 0.05, 1_234_567), 1_234_567);
  // 0,1 + 0,2: o percentual que em ponto flutuante dá 0,30000000000000004 vira 30 pontos-base inteiros.
  assert.equal(comissaoValorC(10_000_000, 0.1 + 0.2, null), 3_000_000);
  // Teto da coluna: 21.474.836,47 a 100% fica exato (o produto passa de 2^53 só pelo BigInt).
  assert.equal(comissaoValorC(2_147_483_647, 1, null), 2_147_483_647);
  assert.equal(comissaoDoPercentual(2_147_483_647, 9_999), 2_147_268_899);
  // Faltando valor ou percentual: null, nunca R$ 0 inventado.
  assert.equal(comissaoValorC(null, 0.05, null), null);
  assert.equal(comissaoValorC(45_000_000, null, null), null);
  // Percentual do valor: 72.500 em 1.450.000 = 5%.
  assert.equal(bpDoValor(7_250_000, 145_000_000), 500);
  assert.equal(bpDoValor(7_250_000, null), null);
  assert.equal(reaisDaComissao(1_166_667), 'R$ 11.666,67');
  assert.equal(reaisDaComissao(null), 'sem comissão prevista');
});

test('regra pura: percentual, valor, os dois, limpar e recusas', () => {
  const pct = resolverComissao(vazio, { valor_estimado: '1.450.000,00', comissao: '5' });
  assert.deepEqual(pct, { ok: true, aviso: null, mudar: { valor_estimado_c: 145_000_000, comissao_pct: 0.05, comissao_valor_c: 7_250_000 } });
  const val = resolverComissao(vazio, { valor_estimado: '1.450.000,00', comissao_valor: '12.345,67' });
  assert.ok(val.ok);
  assert.equal(val.mudar.comissao_valor_c, 1_234_567, 'o valor informado fica exato');
  assert.equal(val.mudar.comissao_pct, 0.0085, '12.345,67 / 1.450.000 = 0,85%');
  // Os dois: o valor manda; divergindo mais de 0,01 ponto, aviso.
  const dois = resolverComissao(vazio, { valor_estimado: 1000000, comissao: '5', comissao_valor: '60.000' });
  assert.ok(dois.ok);
  assert.equal(dois.mudar.comissao_valor_c, 6_000_000);
  assert.equal(dois.mudar.comissao_pct, 0.06);
  assert.equal(dois.aviso, AVISO_PERCENTUAL_AJUSTADO);
  const iguais = resolverComissao(vazio, { valor_estimado: 1000000, comissao: '5', comissao_valor: '50.000' });
  assert.ok(iguais.ok && iguais.aviso === null);
  // Sem valor do negócio: a comissão em reais fica, o percentual não existe.
  const semValor = resolverComissao(vazio, { comissao_valor: '10.000' });
  assert.deepEqual(semValor.ok && semValor.mudar, { comissao_valor_c: 1_000_000, comissao_pct: null });
  // Recusas.
  const maior = resolverComissao(vazio, { valor_estimado: '100.000', comissao_valor: '100.000,01' });
  assert.deepEqual(!maior.ok && maior.codigo, 'COMISSAO_MAIOR_QUE_NEGOCIO');
  assert.deepEqual((resolverComissao(vazio, { comissao: '101' }) as { codigo: string }).codigo, 'DADOS_INVALIDOS');
  assert.deepEqual((resolverComissao(vazio, { comissao: '-1' }) as { codigo: string }).codigo, 'DADOS_INVALIDOS');
  assert.deepEqual((resolverComissao(vazio, { comissao_valor: '21.474.836,48' }) as { codigo: string }).codigo, 'DADOS_INVALIDOS', 'acima do teto');
  assert.ok(resolverComissao(vazio, { valor_estimado: '21.474.836,47', comissao_valor: '21.474.836,47' }).ok, 'no teto passa');
  // Mudar só o valor do negócio: com percentual, a comissão acompanha; só em reais, ela fica.
  const comPct = { valor_estimado_c: 100_000_000, comissao_pct: '0.0500', comissao_valor_c: 5_000_000 };
  assert.deepEqual((resolverComissao(comPct, { valor_estimado: '2.000.000' }) as { mudar: unknown }).mudar, { valor_estimado_c: 200_000_000, comissao_valor_c: 10_000_000 });
  const soReais = { valor_estimado_c: null, comissao_pct: null, comissao_valor_c: 5_000_000 };
  assert.deepEqual((resolverComissao(soReais, { valor_estimado: '1.000.000' }) as { mudar: unknown }).mudar, { valor_estimado_c: 100_000_000, comissao_pct: 0.05 });
  // null limpa a comissão (os dois campos).
  assert.deepEqual((resolverComissao(comPct, { comissao: null }) as { mudar: unknown }).mudar, { comissao_pct: null, comissao_valor_c: null });
  assert.deepEqual((resolverComissao(comPct, { comissao_valor: '' }) as { mudar: unknown }).mudar, { comissao_pct: null, comissao_valor_c: null });
});

test('corpo sem dinheiro nunca é recusado por comissão maior que o negócio (encerramento deixa assim no banco)', async () => {
  const estourado = { valor_estimado_c: 50_000, comissao_pct: null, comissao_valor_c: 100_000 };
  for (const corpo of [{ titulo: 'x' }, { etapa_id: 3 }, {}]) {
    const r = resolverComissao(estourado, corpo);
    assert.ok(r.ok, JSON.stringify(corpo));
    assert.deepEqual((r as { mudar: unknown }).mudar, {});
  }
  const semValor = resolverComissao({ valor_estimado_c: null, comissao_pct: null, comissao_valor_c: 100_000 }, { valor_estimado: 500 });
  assert.deepEqual([semValor.ok, (semValor as { codigo?: string }).codigo], [false, 'COMISSAO_MAIOR_QUE_NEGOCIO']);
  const maior = resolverComissao({ valor_estimado_c: 100_000, comissao_pct: null, comissao_valor_c: null }, { comissao_valor: 2000 });
  assert.deepEqual([maior.ok, (maior as { codigo?: string }).codigo], [false, 'COMISSAO_MAIOR_QUE_NEGOCIO']);

  // Rota: negócio gravado com comissão em reais maior que o valor; PATCH de título e de etapa passam.
  const banco = new BancoFalso(UNICOS);
  await comServidor(rotas, A, banco, {}, async (chamar) => {
    await chamar('POST', '/funil/preparar', {});
    const c = (await chamar('POST', '/contatos', { nome: 'Ana Souza', telefone: '61966660009' })).corpo;
    const neg = (await chamar('POST', '/negocios', { contato_id: c.id, valor_estimado: '1.000', comissao_valor: '100' })).corpo;
    const linha = banco.linhas('negocios').find((n) => n.id === neg.id)!;
    linha.valor_estimado_c = 50_000;
    linha.comissao_valor_c = 100_000;
    const t = await chamar('PATCH', `/negocios/${neg.id}`, { titulo: 'Novo título' });
    assert.equal(t.status, 200, JSON.stringify(t.corpo));
    const etapas = banco.linhas('etapas_funil').filter((e) => e.pipeline === neg.pipeline);
    const outra = etapas.find((e) => e.id !== neg.etapa_id);
    assert.ok(outra, 'o funil preparado precisa ter outra etapa para exercitar o PATCH de etapa');
    assert.equal(outra.tipo, 'aberta', 'o PATCH de etapa só aceita etapa em andamento');
    const e = await chamar('PATCH', `/negocios/${neg.id}`, { etapa_id: outra.id });
    assert.equal(e.status, 200, JSON.stringify(e.corpo));
    const r = await chamar('PATCH', `/negocios/${neg.id}`, { comissao_valor: '1.000' });
    assert.deepEqual([r.status, r.corpo.codigo], [422, 'COMISSAO_MAIOR_QUE_NEGOCIO']);
  });
});

test('tela (regras puras): editar % atualiza R$ e vice-versa; vazio é frase, nunca R$ 0', () => {
  const n = { valor_estimado_c: 145_000_000, comissao_pct: '0.0500', comissao_prevista_c: 7_250_000 };
  const r0 = rascunhoDoNegocio(n);
  assert.deepEqual([r0.valor, r0.pct, r0.rs], ['1.450.000,00', '5', '72.500,00']);
  const r1 = recalcularRascunho(r0, 'pct', '6');
  assert.equal(r1.rs, '87.000,00');
  assert.deepEqual(corpoDoRascunho(r1), { comissao: '6' });
  const r2 = recalcularRascunho(r0, 'rs', '43.500,00');
  assert.equal(r2.pct, '3');
  assert.deepEqual(corpoDoRascunho(r2), { comissao_valor: '43.500,00' });
  // Mudou o valor do negócio: o campo que manda segue o último editado.
  assert.equal(recalcularRascunho(r1, 'valor', '1.000.000,00').rs, '60.000,00');
  assert.equal(recalcularRascunho(r2, 'valor', '1.000.000,00').pct, '4,35');
  assert.deepEqual(corpoDoRascunho(recalcularRascunho(r2, 'valor', '1.000.000,00')), { valor_estimado: '1.000.000,00', comissao_valor: '43.500,00' });
  // Digitação pela metade não apaga o outro campo; apagar limpa.
  assert.equal(recalcularRascunho(r0, 'pct', 'x').rs, '72.500,00');
  assert.equal(recalcularRascunho(r0, 'pct', '').rs, '');
  assert.deepEqual(corpoDoRascunho(recalcularRascunho(r0, 'pct', '')), { comissao: null });
  // Negócio sem comissão: campos em branco; os rótulos nunca dizem R$ 0.
  const semNada = rascunhoDoNegocio({ valor_estimado_c: null, comissao_pct: null, comissao_prevista_c: null });
  assert.deepEqual([semNada.valor, semNada.pct, semNada.rs], ['', '', '']);
  assert.equal(rotuloComissaoPrevista(null), 'Sem comissão prevista');
  assert.equal(rotuloComissaoPrevista(0), 'Sem comissão prevista');
  assert.equal(rotuloComissaoPrevista(1_960_000), 'Comissão prevista R$ 19.600');
  assert.equal(reaisCompactos(123_456), 'R$ 1.234,56');
  assert.equal(somaComissaoPrevista([{ comissao_prevista_c: 7_250_000 }, { comissao_prevista_c: null }, { comissao_prevista_c: 4_600_000 }]), 11_850_000);
  assert.equal(somaComissaoPrevista([{ comissao_prevista_c: null }]), null, 'coluna sem comissão: "—"');
});

test('previsão ponderada: dado antigo dá o mesmo número; com valor informado, usa o valor', () => {
  const base = { pipeline: 'compra', criado_em: '2026-10-01', ganho_em: null, perdido_em: null, marco_max: null, motivo_perda: null, aberto: true };
  const antigos: NegocioNum[] = [
    { ...base, valor_estimado_c: 33_333_333, comissao_pct: '0.0350', probabilidade: 0.45 },
    { ...base, valor_estimado_c: 145_000_000, comissao_pct: 0.05, probabilidade: '0.3' },
    { ...base, valor_estimado_c: null, comissao_pct: 0.05, probabilidade: 0.5 },
  ];
  // A fórmula de antes (Σ valor × pct × probabilidade, arredondada no fim), reescrita aqui como referência.
  const antes = Math.round(33_333_333 * 0.035 * 0.45 + 145_000_000 * 0.05 * 0.3);
  assert.deepEqual(previsaoPonderada(antigos), { valor_c: antes, sem_dados: 1 });
  assert.deepEqual(previsaoPonderada(antigos.map((n) => ({ ...n, comissao_valor_c: null }))), { valor_c: antes, sem_dados: 1 });
  // Com a comissão em reais, ela manda (mesmo sem valor do negócio).
  const novos: NegocioNum[] = [{ ...base, valor_estimado_c: null, comissao_pct: null, comissao_valor_c: 1_000_000, probabilidade: 0.5 }];
  assert.deepEqual(previsaoPonderada(novos), { valor_c: 500_000, sem_dados: 0 });
});

test('rotas: criar com %, com R$ e com os dois; PATCH recalcula, limpa e recusa; linha do tempo', async () => {
  const banco = new BancoFalso(UNICOS);
  await comServidor(rotas, A, banco, {}, async (chamar) => {
    await chamar('POST', '/funil/preparar', {});
    const c = (await chamar('POST', '/contatos', { nome: 'Ana Ribeiro', telefone: '61966660002' })).corpo;
    const pct = await chamar('POST', '/negocios', { contato_id: c.id, valor_estimado: '1.450.000,00', comissao: 5 });
    assert.equal(pct.status, 201, JSON.stringify(pct.corpo));
    assert.equal(pct.corpo.comissao_valor_c, 7_250_000);
    assert.equal(pct.corpo.comissao_prevista_c, 7_250_000);
    assert.equal(Number(pct.corpo.comissao_pct), 0.05);
    const val = await chamar('POST', '/negocios', { contato_id: c.id, valor_estimado: '450.000', comissao_valor: '12.345,67' });
    assert.equal(val.corpo.comissao_prevista_c, 1_234_567);
    const dois = await chamar('POST', '/negocios', { contato_id: c.id, valor_estimado: '1.000.000', comissao: '5', comissao_valor: '60.000' });
    assert.equal(dois.status, 201);
    assert.equal(dois.corpo.aviso, AVISO_PERCENTUAL_AJUSTADO);
    assert.equal(dois.corpo.comissao_prevista_c, 6_000_000);
    const sem = await chamar('POST', '/negocios', { contato_id: c.id });
    assert.equal(sem.corpo.comissao_prevista_c, null);
    // Recusas na criação.
    assert.equal((await chamar('POST', '/negocios', { contato_id: c.id, valor_estimado: '100.000', comissao_valor: '200.000' })).corpo.codigo, 'COMISSAO_MAIOR_QUE_NEGOCIO');
    assert.equal((await chamar('POST', '/negocios', { contato_id: c.id, comissao: 150 })).status, 422);

    // PATCH: muda o valor do negócio e a comissão por percentual acompanha.
    const p1 = await chamar('PATCH', `/negocios/${pct.corpo.id}`, { valor_estimado: '2.000.000' });
    assert.equal(p1.status, 200);
    assert.equal(p1.corpo.comissao_prevista_c, 10_000_000);
    // Só em reais: fica exato e o % recalcula.
    const p2 = await chamar('PATCH', `/negocios/${pct.corpo.id}`, { comissao_valor: '90.000' });
    assert.equal(p2.corpo.comissao_valor_c, 9_000_000);
    assert.equal(Number(p2.corpo.comissao_pct), 0.045);
    // null limpa.
    const p3 = await chamar('PATCH', `/negocios/${pct.corpo.id}`, { comissao: null });
    assert.equal(p3.corpo.comissao_prevista_c, null);
    assert.equal(p3.corpo.comissao_pct, null);
    // Recusas no PATCH.
    const r1 = await chamar('PATCH', `/negocios/${pct.corpo.id}`, { comissao_valor: '3.000.000' });
    assert.deepEqual([r1.status, r1.corpo.codigo], [422, 'COMISSAO_MAIOR_QUE_NEGOCIO']);
    assert.equal((await chamar('PATCH', `/negocios/${pct.corpo.id}`, { comissao: 'abc' })).status, 422);
    assert.equal((await chamar('PATCH', `/negocios/${pct.corpo.id}`, { comissao_valor: '99.999.999,00' })).status, 422);
    // Negócio antigo (só percentual, sem a coluna nova): a leitura deriva o valor.
    const antigo = (await chamar('POST', '/negocios', { contato_id: c.id })).corpo;
    banco.linhas('negocios').find((n) => n.id === antigo.id)!.valor_estimado_c = 45_000_000;
    banco.linhas('negocios').find((n) => n.id === antigo.id)!.comissao_pct = '0.0500';
    const ficha = await chamar('GET', `/contatos/${c.id}`);
    assert.equal(ficha.corpo.negocios.find((n: any) => n.id === antigo.id).comissao_prevista_c, 2_250_000);
    const quadro = await chamar('GET', '/funil/quadro?pipeline=compra');
    assert.equal(quadro.corpo.negocios.find((n: any) => n.id === antigo.id).comissao_prevista_c, 2_250_000);
    assert.equal(quadro.corpo.negocios.find((n: any) => n.id === sem.corpo.id).comissao_prevista_c, null);
    // Linha do tempo: a mudança fica registrada, com os dois valores.
    const resumos = banco.linhas('linha_do_tempo').filter((l) => l.tipo === 'negocio.comissao_mudou').map((l) => l.resumo);
    assert.ok(resumos.includes('Comissão prevista alterada de R$ 72.500,00 para R$ 100.000,00'), JSON.stringify(resumos));
    assert.ok(resumos.includes('Comissão prevista alterada de R$ 90.000,00 para sem comissão prevista'));
  });
});

test('isolamento (spec 4.5): a conta B não lê nem muda a comissão do negócio da conta A', async () => {
  const banco = new BancoFalso(UNICOS);
  let negocio = 0;
  await comServidor(rotas, A, banco, {}, async (chamar) => {
    await chamar('POST', '/funil/preparar', {});
    const c = (await chamar('POST', '/contatos', { nome: 'Ana', telefone: '61966660003' })).corpo;
    negocio = (await chamar('POST', '/negocios', { contato_id: c.id, valor_estimado: '1.000.000', comissao: 5 })).corpo.id;
  });
  await comServidor(rotas, B, banco, {}, async (chamar) => {
    for (const corpo of [{ comissao: 10 }, { comissao_valor: '1' }, { valor_estimado: '1' }, { comissao: null }]) {
      const r = await chamar('PATCH', `/negocios/${negocio}`, corpo);
      assert.deepEqual([r.status, r.corpo.codigo], [404, 'NAO_ENCONTRADO']);
    }
    await chamar('POST', '/funil/preparar', {});
    const quadro = await chamar('GET', '/funil/quadro?pipeline=compra');
    assert.ok(!JSON.stringify(quadro.corpo).includes('5000000'), 'o quadro de B não traz a comissão de A');
  });
  const n = banco.linhas('negocios').find((x) => x.id === negocio)!;
  assert.deepEqual([Number(n.comissao_pct), n.comissao_valor_c, n.valor_estimado_c], [0.05, 5_000_000, 100_000_000]);
  assert.ok(!banco.linhas('linha_do_tempo').some((l) => l.conta_id === 200 && l.tipo === 'negocio.comissao_mudou'));
});

test('sigilo: comissão não sai no portal, na vitrine, na seleção pública, em evento nem na exportação', async () => {
  limparLimites();
  publicados.length = 0;
  const banco = new BancoFalso(UNICOS);
  const ingressos = new Map<string, { webhook: string; contexto: unknown }>();
  let n = 0;
  const shell = {
    gerarIngressoWh: async ({ webhook, contexto }: { webhook: string; contexto: unknown }) => {
      const token = `wh_${webhook}_${++n}x`;
      ingressos.set(token, { webhook, contexto });
      return { url: `https://corretor.exemplo/api/wh/portal_corretor/${token}`, token, ingresso_id: n, expira_em: null };
    },
    inspecionarIngressoWh: async ({ webhook, token }: { webhook: string; token: string }) => {
      const i = ingressos.get(token);
      if (!i || i.webhook !== webhook) throw Object.assign(new Error('inválido'), { codigo: 'WH_INGRESSO_INVALIDO' });
      return { ingresso_id: 1, contexto: i.contexto, expira_em: null, contador_usos: 0 };
    },
    revogarIngressoWh: async () => ({ revogado: true }),
  };
  let portal = '';
  let selecao = '';
  let exportacao = '';
  await comServidor(rotas, A, banco, shell, async (chamar) => {
    await chamar('POST', '/funil/preparar', {});
    const im = (await chamar('POST', '/imoveis', { tipo: 'casa', cidade: 'Brasília', bairro: 'Jardim Botânico', titulo: 'Casa 4 quartos', endereco_publico: 'bairro' })).corpo;
    await chamar('PATCH', `/imoveis/${im.id}`, { preco: 1450000, quartos: 4 });
    // A seleção só aceita imóvel ativo com autorização de venda vigente e assinada (como em cliente.test).
    const hoje = new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' });
    const fim = new Date(Date.now() + 60 * 86400e3).toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' });
    const dono = (await chamar('POST', '/contatos', { nome: 'Dono Proprietário', telefone: '61966660005' })).corpo;
    const aut = (await chamar('POST', '/autorizacoes', { imovel_id: im.id, proprietario_id: dono.id, inicio: hoje, fim, comissao_pct: '5', preco_autorizado: '1.450.000' })).corpo;
    await chamar('POST', `/imoveis/${im.id}/midias`, { upload_id: 701, tipo: 'foto', legenda: 'Fachada' });
    const doc = (await chamar('POST', `/imoveis/${im.id}/midias`, { upload_id: 702, tipo: 'documento' })).corpo;
    await chamar('PATCH', `/autorizacoes/${aut.id}`, { documento_midia_id: doc.id, situacao: 'assinada' });
    await chamar('PATCH', `/imoveis/${im.id}`, { situacao: 'ativo' });
    const c = (await chamar('POST', '/contatos', { nome: 'Ana Ribeiro', telefone: '61966660004' })).corpo;
    const neg = (await chamar('POST', '/negocios', { contato_id: c.id, imovel_id: im.id, valor_estimado: '1.450.000', comissao_valor: '72.345,67' })).corpo;
    await chamar('PATCH', `/negocios/${neg.id}`, { comissao: '4,99' });
    portal = (await chamar('POST', `/contatos/${c.id}/portal`)).corpo?.link ?? '';
    selecao = (await chamar('POST', '/selecoes', { contato_id: c.id, titulo: 'Casas', imovel_ids: [im.id] })).corpo?.link ?? '';
    const e = await chamar('GET', '/contatos/exportar');
    exportacao = typeof e.corpo === 'string' ? e.corpo : JSON.stringify(e.corpo);
  });
  const proibidos = ['comissao', 'Comissão', '7234567', '72.345', '72345', '7235500', '72.355'];
  const sem = (rotulo: string, x: unknown) => {
    const texto = typeof x === 'string' ? x : JSON.stringify(x);
    for (const p of proibidos) assert.ok(!texto.includes(p), `${rotulo} sem ${p}`);
  };
  sem('vitrine', banco.linhas('vitrine_publica'));
  sem('eventos', publicados);
  sem('exportação', exportacao);
  sem('itens do cliente', banco.linhas('itens_cliente'));
  await comServidor(rotasPublicas, VISITANTE, banco, shell, async (chamar) => {
    const tk = (link: string) => new URL(link).searchParams.get('t')!;
    assert.ok(portal, 'o link do portal foi gerado');
    assert.ok(selecao, 'o link da seleção foi gerado');
    const p = await chamar('GET', `/vitrine/portal?t=${tk(portal)}`);
    assert.equal(p.status, 200);
    sem('portal (/c)', p.corpo);
    const s = await chamar('GET', `/vitrine/selecao?t=${tk(selecao)}`);
    assert.equal(s.status, 200);
    sem('seleção (/s)', s.corpo);
  });
});
