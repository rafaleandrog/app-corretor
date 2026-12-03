import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rotas } from '../backend/rotas';
import { semear } from '../backend/semente';
import { duracaoTexto, medianaMinutos, origensDoHoje, resumoDoHoje, type NegocioNum } from '../comum/numeros';
import { BancoFalso, comServidor, type Ator } from './apoio';

// Cartão "Resultados" do Hoje (#285, M9): os quatro números, a comissão em jogo e a origem dos leads.
// Determinismo e precisão (Estado da Arte § 3): mesmos dados, mesmos números; ausência é frase (null), não zero.

const UNICOS = { contatos: ['telefone'], etapas_funil: ['pipeline+nome'], playbook_funil: ['etapa_id+temperatura'], imoveis: ['codigo'], visitas: ['atividade_id'], origens: ['canal+campanha'] };
const A: Ator = { usuario: 1, conta: 100, papeis: ['corretor'] };
const B: Ator = { usuario: 2, conta: 200, papeis: ['corretor'] };

test('mediana em minutos: ímpar, par (média dos dois do meio, arredondada) e vazia', () => {
  assert.equal(medianaMinutos([30, 10, 20]), 20);
  assert.equal(medianaMinutos([10, 40, 20, 30]), 25);
  assert.equal(medianaMinutos([1, 2]), 2, '1,5 arredonda para 2');
  assert.equal(medianaMinutos([]), null, 'sem contato, null (a tela diz a frase)');
  assert.equal(medianaMinutos([Number.NaN, 7]), 7);
});

test('duração em texto: minutos, horas e dias; sem valor, null', () => {
  assert.equal(duracaoTexto(0), '0 min');
  assert.equal(duracaoTexto(12), '12 min');
  assert.equal(duracaoTexto(60), '1 h');
  assert.equal(duracaoTexto(200), '3 h 20 min');
  assert.equal(duracaoTexto(1440), '1 dia');
  assert.equal(duracaoTexto(2 * 1440 + 300), '2 dias');
  assert.equal(duracaoTexto(null), null);
  assert.equal(duracaoTexto(-1), null);
});

test('resumoDoHoje: conferência manual dos quatro números, da comissão em jogo e das origens', () => {
  const agora = new Date('2026-12-03T12:00:00.000Z');
  const h = (horas: number) => new Date(agora.getTime() - horas * 3600e3).toISOString();
  const base: Omit<NegocioNum, 'criado_em'> = { pipeline: 'compra', ganho_em: null, perdido_em: null, marco_max: 'novo', motivo_perda: null, valor_estimado_c: null, comissao_pct: null, aberto: true };
  const negocios: NegocioNum[] = [
    // 1: lead de 2 dias atrás, contato 1; primeiro contato = atividade feita 30 min depois (o envio é 2 h depois).
    { ...base, criado_em: h(48), contato_id: 1, origem_canal: 'pagina', valor_estimado_c: 100000000, comissao_pct: 0.05 },
    // 2: lead de 1 dia atrás, contato 2; primeiro contato = resposta humana 90 min depois.
    { ...base, criado_em: h(24), contato_id: 2, origem_canal: 'pagina', comissao_valor_c: 3000000 },
    // 3: lead de 10 h atrás, contato 3; o envio é ANTERIOR à criação do lead (não conta) e a atividade é 4 h depois.
    { ...base, criado_em: h(10), contato_id: 3, origem_canal: 'indicacao' },
    // 4: lead sem contato registrado (contato 4).
    { ...base, criado_em: h(5), contato_id: 4, origem_canal: null },
    // 5: lead de 10 dias atrás: fora dos 7 dias; em aberto, conta em "Negócios em aberto".
    { ...base, criado_em: h(240), contato_id: 5, origem_canal: 'portal', valor_estimado_c: 50000000, comissao_pct: 0.06 },
    // 6: ganho no período: não está aberto, mas é lead do período.
    { ...base, criado_em: h(30), contato_id: 6, origem_canal: 'pagina', aberto: false, ganho_em: h(1) },
    // 7: captação aberta: não é lead nem "em aberto" (compra), mas a comissão dela entra em jogo.
    { ...base, pipeline: 'venda_captacao', criado_em: h(20), contato_id: 7, marco_max: 'contato', comissao_valor_c: 1000000 },
  ];
  const r = resumoDoHoje({
    dias: 7,
    agora,
    negocios,
    atividadesFeitas: [
      { contato_id: 1, quando: h(47.5) },
      { contato_id: 3, quando: h(6) },
      { contato_id: 9, quando: h(2) }, // contato sem lead no período
    ],
    envios: [
      { contato_id: 1, enviado_em: h(46) },
      { contato_id: 3, enviado_em: h(11) }, // antes da criação do lead 3: ignorado
    ],
    conversas: [{ contato_id: 2, primeira_resposta_humana_em: h(22.5) }],
    visitas: [
      { criado_em: h(3), status: 'pendente' },
      { criado_em: h(50), status: 'feita' },
      { criado_em: h(4), status: 'cancelada' }, // cancelada: fora
      { criado_em: h(200), status: 'pendente' }, // criada antes do período: fora
    ],
  });
  // Leads: negócios de compra criados nos últimos 7 dias = 1, 2, 3, 4 e 6.
  assert.equal(r.leads_novos, 5);
  assert.equal(r.leads_total, 5);
  // Tempos: lead 1 = 30 min, lead 2 = 90 min, lead 3 = 240 min; 4 e 6 sem contato. Mediana de [30, 90, 240] = 90.
  assert.equal(r.leads_com_contato, 3);
  assert.equal(r.tempo_primeiro_contato_min, 90);
  assert.equal(r.visitas_marcadas, 2);
  // Em aberto (compra): 1, 2, 3, 4 e 5.
  assert.equal(r.negocios_abertos, 5);
  // Comissão em jogo: 1 mi × 5% = 5.000.000 + 3.000.000 (informada) + 500 mil × 6% = 3.000.000 + 1.000.000 (captação).
  assert.equal(r.comissao_em_jogo_c, 12000000);
  assert.equal(r.tem_negocios, true);
  assert.deepEqual(r.origens, [
    { canal: 'pagina', leads: 3 },
    { canal: 'indicacao', leads: 1 },
    { canal: 'nao_informada', leads: 1 },
  ]);
  assert.deepEqual(r.periodo, { de: '2026-11-26T12:00:00.000Z', ate: agora.toISOString() });
  // Determinismo: a mesma entrada dá a mesma saída, campo a campo.
  assert.deepEqual(resumoDoHoje({ dias: 7, agora, negocios, atividadesFeitas: [], envios: [], conversas: [], visitas: [] }), resumoDoHoje({ dias: 7, agora, negocios, atividadesFeitas: [], envios: [], conversas: [], visitas: [] }));
});

test('resumoDoHoje: conta vazia não mostra zero onde a regra pede frase', () => {
  const r = resumoDoHoje({ dias: 30, agora: new Date(), negocios: [], atividadesFeitas: [], envios: [], conversas: [], visitas: [] });
  assert.equal(r.tem_negocios, false);
  assert.equal(r.tempo_primeiro_contato_min, null);
  assert.equal(r.comissao_em_jogo_c, null);
  assert.deepEqual(r.origens, []);
  assert.equal(r.parcial, false);
});

test('De onde vêm: até 5 origens pela quantidade, empate pelo rótulo, o resto em "Outras"', () => {
  const rotulo = (c: string) => ({ pagina: 'Minha página', portal: 'Portal imobiliário', indicacao: 'Indicação', placa: 'Placa', evento: 'Evento', rede: 'Rede', outro: 'Outro' })[c] ?? c;
  const o = origensDoHoje(
    [
      { canal: 'placa', leads: 1 },
      { canal: 'pagina', leads: 4 },
      { canal: 'rede', leads: 1 },
      { canal: 'portal', leads: 2 },
      { canal: 'indicacao', leads: 2 },
      { canal: 'evento', leads: 1 },
      { canal: 'outro', leads: 1 },
    ],
    rotulo,
  );
  assert.deepEqual(o.linhas.map((l) => [l.rotulo, l.leads, l.fracao]), [
    ['Minha página', 4, 1],
    ['Indicação', 2, 0.5],
    ['Portal imobiliário', 2, 0.5],
    ['Evento', 1, 0.25],
    ['Outro', 1, 0.25],
  ]);
  assert.deepEqual(o.outras, { origens: 2, leads: 2 }, 'Placa e Rede');
  assert.equal(origensDoHoje([{ canal: 'pagina', leads: 1 }], rotulo).outras, null);
});

test('GET /inicio: resultados da semente batem com a conferência manual e com Números; período, 422 e isolamento', async () => {
  const banco = new BancoFalso(UNICOS);
  await semear(banco.ctxSistema([{ id: 100, nome: 'Corretora Teste (demo)' }]));
  await comServidor(rotas, A, banco, {}, async (chamar) => {
    // Conta vazia: nenhum zero onde a regra pede frase.
    const vazio = (await chamar('GET', '/inicio')).corpo.resultados;
    assert.equal(vazio.dias, 7, '7 dias é o padrão');
    assert.equal(vazio.tem_negocios, false);
    assert.equal(vazio.tempo_primeiro_contato_min, null);
    assert.equal(vazio.comissao_em_jogo_c, null);
    assert.deepEqual(vazio.origens, []);

    assert.equal((await chamar('POST', '/demo/semear', {})).status, 201);
    for (const dias of [7, 30]) {
      const r = await chamar('GET', `/inicio?dias=${dias}`);
      assert.equal(r.status, 200);
      const res = r.corpo.resultados;
      assert.equal(res.dias, dias);
      // A semente cria 6 negócios de compra agora, um por canal, todos em etapa aberta, 5% de comissão.
      // Conferência manual (docs/desempenho.md, "Resultados no Hoje"):
      assert.equal(res.leads_novos, 6);
      assert.equal(res.negocios_abertos, 6);
      // Visitas criadas agora: a marcada da Ana (pendente) e a do Marcos (feita há 12 dias, registrada agora).
      assert.equal(res.visitas_marcadas, 2);
      // A única visita feita é de 12 dias atrás, anterior aos leads: sem atividade, envio nem resposta humana
      // depois da criação dos leads, nenhum lead tem contato registrado.
      assert.equal(res.leads_com_contato, 0);
      assert.equal(res.tempo_primeiro_contato_min, null);
      // 5% × (1,45 mi + 920 mil + 800 mil + 400 mil + 600 mil + 395 mil) = 5% × 4,565 mi = R$ 228.250,00.
      assert.equal(res.comissao_em_jogo_c, 22825000);
      assert.deepEqual(res.origens.map((o: any) => [o.canal, o.leads]), [['indicacao', 1], ['instagram', 1], ['pagina', 1], ['placa', 1], ['portal', 1], ['whatsapp', 1]]);
      assert.equal(res.parcial, false);
      // Leads novos do Hoje = leads de Números no mesmo período (nunca divergem).
      const n = (await chamar('GET', `/numeros?dias=${dias}`)).corpo;
      assert.equal(res.leads_novos, n.atual.leads);
      // O campo antigo continua na resposta (ferramenta `inicio_ler`), marcado obsoleto no doc.
      assert.ok(r.corpo.semana, '`semana` ainda presente');
    }
    const ruim = await chamar('GET', '/inicio?dias=5');
    assert.equal(ruim.status, 422);
    assert.equal(ruim.corpo.erro?.codigo ?? ruim.corpo.codigo, 'DADOS_INVALIDOS');
  });
  // Isolamento (spec 4.5): B não vê os números de A.
  await comServidor(rotas, B, banco, {}, async (chamar) => {
    const res = (await chamar('GET', '/inicio?dias=30')).corpo.resultados;
    assert.equal(res.tem_negocios, false);
    assert.equal(res.leads_novos, 0);
    assert.equal(res.negocios_abertos, 0);
    assert.equal(res.visitas_marcadas, 0);
    assert.equal(res.comissao_em_jogo_c, null);
    assert.deepEqual(res.origens, []);
  });
});
