import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rotas } from '../backend/rotas';
import { semear } from '../backend/semente';
import { duracaoTexto, medianaMinutos, MOTIVO_LEITURA_PARCIAL_HOJE, origensDoHoje, resumoDoHoje, type NegocioNum } from '../comum/numeros';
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
  // Tudo medido: nenhum número indisponível.
  assert.deepEqual(r.indisponivel, {});
});

test('resumoDoHoje: comissão em jogo em centavos inteiros, arredondada por negócio como na ficha (D-131)', () => {
  const agora = new Date('2026-12-03T12:00:00.000Z');
  const base: NegocioNum = { pipeline: 'compra', criado_em: '2026-12-01T00:00:00.000Z', ganho_em: null, perdido_em: null, marco_max: 'novo', motivo_perda: null, valor_estimado_c: null, comissao_pct: null, aberto: true };
  const vazio = { atividadesFeitas: [], envios: [], conversas: [], visitas: [] };
  // R$ 10,10 × 5% = 50,5 centavos em cada um: por negócio, 51 + 51 = 102 (somar as frações daria 101).
  const meio = { ...base, valor_estimado_c: 1010, comissao_pct: '0.0500' };
  assert.equal(resumoDoHoje({ dias: 7, agora, negocios: [meio, meio], ...vazio }).comissao_em_jogo_c, 102);
  // Valor informado inválido (fração de centavo ou negativo) cai na conta do percentual, como na ficha;
  // sem percentual, o negócio fica fora da soma. Negócio fechado nunca entra.
  const r = resumoDoHoje({
    dias: 7,
    agora,
    negocios: [
      { ...meio, comissao_valor_c: 1.5 },
      { ...meio, comissao_valor_c: -1 },
      { ...base, valor_estimado_c: 1000, comissao_valor_c: 2.5 },
      { ...base, comissao_valor_c: 700, aberto: false },
    ],
    ...vazio,
  });
  assert.equal(r.comissao_em_jogo_c, 102);
  assert.equal(Number.isInteger(r.comissao_em_jogo_c), true);
});

test('resumoDoHoje: abertos sem comissão dão null (nunca 0), com o motivo em `indisponivel`', () => {
  const agora = new Date('2026-12-03T12:00:00.000Z');
  const base: NegocioNum = { pipeline: 'compra', criado_em: '2026-12-01T00:00:00.000Z', ganho_em: null, perdido_em: null, marco_max: 'novo', motivo_perda: null, valor_estimado_c: 50000000, comissao_pct: null, aberto: true };
  const r = resumoDoHoje({ dias: 7, agora, negocios: [base, { ...base, valor_estimado_c: null, comissao_pct: 0.05 }], atividadesFeitas: [], envios: [], conversas: [], visitas: [] });
  assert.equal(r.negocios_abertos, 2);
  assert.equal(r.comissao_em_jogo_c, null);
  assert.equal(r.indisponivel.comissao_em_jogo_c, 'sem_comissao_prevista');
  assert.equal(r.indisponivel.leads_novos, undefined, 'há negócio de compra: leads medidos');
});

test('resumoDoHoje: lead sem contato_id conta no total e nunca como "com contato"', () => {
  const agora = new Date('2026-12-03T12:00:00.000Z');
  const h = (horas: number) => new Date(agora.getTime() - horas * 3600e3).toISOString();
  const base: NegocioNum = { pipeline: 'compra', criado_em: h(5), ganho_em: null, perdido_em: null, marco_max: 'novo', motivo_perda: null, valor_estimado_c: null, comissao_pct: null, aberto: true, contato_id: null };
  const r = resumoDoHoje({
    dias: 7,
    agora,
    negocios: [base, { ...base, contato_id: 8 }],
    // Atividade e envio sem contato não são de lead nenhum; o contato 8 teve atividade 1 h depois.
    atividadesFeitas: [{ contato_id: null, quando: h(4) }, { contato_id: 8, quando: h(4) }],
    envios: [{ contato_id: null, enviado_em: h(3) }],
    conversas: [],
    visitas: [],
  });
  assert.equal(r.leads_total, 2);
  assert.equal(r.leads_com_contato, 1);
  assert.equal(r.tempo_primeiro_contato_min, 60);
});

test('resumoDoHoje: conta vazia não mostra zero onde a regra pede frase', () => {
  const r = resumoDoHoje({ dias: 30, agora: new Date(), negocios: [], atividadesFeitas: [], envios: [], conversas: [], visitas: [] });
  assert.equal(r.tem_negocios, false);
  assert.equal(r.tempo_primeiro_contato_min, null);
  assert.equal(r.comissao_em_jogo_c, null);
  assert.deepEqual(r.origens, []);
  assert.equal(r.parcial, false);
  assert.deepEqual(r.indisponivel, {
    leads_novos: 'sem_negocios_de_compra',
    tempo_primeiro_contato_min: 'sem_lead_com_contato',
    comissao_em_jogo_c: 'sem_comissao_prevista',
  });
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

    assert.deepEqual(vazio.indisponivel, { leads_novos: 'sem_negocios_de_compra', tempo_primeiro_contato_min: 'sem_lead_com_contato', comissao_em_jogo_c: 'sem_comissao_prevista' });

    assert.equal((await chamar('POST', '/demo/semear', {})).status, 201);
    // Só a semente: ela cria 6 negócios de compra agora, um por canal, todos em etapa aberta, 5% de comissão.
    // Conferência manual (docs/desempenho.md, "Resultados no Hoje"):
    const semente = (await chamar('GET', '/inicio?dias=7')).corpo.resultados;
    assert.equal(semente.leads_novos, 6);
    assert.equal(semente.negocios_abertos, 6);
    // Visitas criadas agora: a marcada da Ana (pendente) e a do Marcos (feita há 12 dias, registrada agora).
    assert.equal(semente.visitas_marcadas, 2);
    // Sem o gerador de links do shell (`{}` aqui), a semente não envia o link do portal da Ana. Os contatos
    // que sobram são anteriores aos leads (criados agora): a resposta humana na conversa da Ana (há 49 h,
    // lida pelo `[lte]`) e a visita feita do Marcos (há 12 dias). Nenhum lead tem contato registrado. Com o
    // gerador, como na instância, a conta é outra: ver o teste "semente como na instância", abaixo.
    assert.equal(semente.leads_com_contato, 0);
    assert.equal(semente.tempo_primeiro_contato_min, null);
    // 5% de cada valor, em centavos: 72.500 + 46.000 + 40.000 + 20.000 + 30.000 + 19.750 = R$ 228.250,00.
    assert.equal(semente.comissao_em_jogo_c, 22825000);
    assert.deepEqual(semente.indisponivel, { tempo_primeiro_contato_min: 'sem_lead_com_contato' });

    // Um lead de 15 dias atrás (dentro de 30, fora de 7), pelo Portal, com contato e uma visita criada no
    // mesmo dia; aberto, sem comissão (não muda a comissão em jogo). A visita está pendente: não é contato.
    // O tempo de primeiro contato pela rota está no teste "primeiro contato pela rota", abaixo.
    const DIA = 86400e3;
    const ha = (ms: number) => new Date(Date.now() - ms).toISOString();
    const etapaNovo = banco.linhas('etapas_funil').find((e) => e.conta_id === 100 && e.pipeline === 'compra' && e.nome === 'Novo')!;
    const portal = banco.linhas('origens').find((o) => o.conta_id === 100 && o.canal === 'portal')!;
    const criado = ha(15 * DIA);
    banco.linhas('contatos').push({ id: 9002, conta_id: 100, nome: 'Paula Antiga', telefone: '+5561990000999', papeis: 'comprador', responsavel_id: 1, origem_id: portal.id, criado_em: criado, atualizado_em: criado, removido_em: null });
    banco.linhas('negocios').push({ id: 9001, conta_id: 100, contato_id: 9002, titulo: 'Compra — Paula Antiga', pipeline: 'compra', etapa_id: etapaNovo.id, etapa_desde: criado, valor_estimado_c: 30000000, comissao_pct: null, comissao_valor_c: null, responsavel_id: 1, origem_id: portal.id, marco_max: 'novo', criado_em: criado, atualizado_em: criado, removido_em: null });
    banco.linhas('atividades').push({ id: 9004, conta_id: 100, tipo: 'visita', titulo: 'Visita ao apartamento', contato_id: 9002, negocio_id: 9001, responsavel_id: 1, quando: ha(10 * DIA), status: 'pendente', criado_em: criado, atualizado_em: criado, removido_em: null });

    const esperado: Record<number, Record<string, unknown>> = {
      7: { leads_novos: 6, leads_total: 6, leads_com_contato: 0, tempo_primeiro_contato_min: null, visitas_marcadas: 2, indisponivel: { tempo_primeiro_contato_min: 'sem_lead_com_contato' },
        origens: [['indicacao', 1], ['instagram', 1], ['pagina', 1], ['placa', 1], ['portal', 1], ['whatsapp', 1]] },
      30: { leads_novos: 7, leads_total: 7, leads_com_contato: 0, tempo_primeiro_contato_min: null, visitas_marcadas: 3, indisponivel: { tempo_primeiro_contato_min: 'sem_lead_com_contato' },
        origens: [['portal', 2], ['indicacao', 1], ['instagram', 1], ['pagina', 1], ['placa', 1], ['whatsapp', 1]] },
    };
    for (const dias of [7, 30]) {
      const r = await chamar('GET', `/inicio?dias=${dias}`);
      assert.equal(r.status, 200);
      const res = r.corpo.resultados;
      const e = esperado[dias];
      assert.equal(res.dias, dias);
      assert.equal(res.leads_novos, e.leads_novos, `leads novos em ${dias} dias`);
      assert.equal(res.leads_total, e.leads_total);
      assert.equal(res.leads_com_contato, e.leads_com_contato);
      assert.equal(res.tempo_primeiro_contato_min, e.tempo_primeiro_contato_min);
      assert.equal(res.visitas_marcadas, e.visitas_marcadas, `visitas em ${dias} dias`);
      assert.deepEqual(res.indisponivel, e.indisponivel);
      assert.deepEqual(res.origens.map((o: any) => [o.canal, o.leads]), e.origens);
      // Agora, o período não se aplica: os 6 da semente e o lead antigo; a comissão segue a da semente.
      assert.equal(res.negocios_abertos, 7);
      assert.equal(res.comissao_em_jogo_c, 22825000);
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
    assert.deepEqual(res.indisponivel, { leads_novos: 'sem_negocios_de_compra', tempo_primeiro_contato_min: 'sem_lead_com_contato', comissao_em_jogo_c: 'sem_comissao_prevista' });
  });
});

test('GET /inicio: semente como na instância (com o gerador de links): 1 de 6 com contato, 0 min', async () => {
  const banco = new BancoFalso(UNICOS);
  await semear(banco.ctxSistema([{ id: 100, nome: 'Corretora Teste (demo)' }]));
  const shell = { gerarIngressoWh: async () => ({ url: 'https://instancia.exemplo/wh/x', token: 't', ingresso_id: 1 }) };
  await comServidor(rotas, A, banco, shell, async (chamar) => {
    assert.equal((await chamar('POST', '/demo/semear', {})).status, 201);
    for (const dias of [7, 30]) {
      const r = (await chamar('GET', `/inicio?dias=${dias}`)).corpo.resultados;
      // Conferência manual (docs/desempenho.md): o link do portal da Ana sai segundos depois da criação do
      // lead dela (primeiro contato ≈ 0 min); a resposta na conversa (49 h antes) e a visita feita do
      // Marcos (12 dias antes) são anteriores aos leads e não contam.
      assert.equal(r.leads_total, 6);
      assert.equal(r.leads_com_contato, 1, `1 de 6 em ${dias} dias`);
      assert.equal(r.tempo_primeiro_contato_min, 0);
      assert.deepEqual(r.indisponivel, {});
      assert.equal(r.parcial, false);
    }
  });
});

test('GET /inicio: primeiro contato pela rota, com contato depois da criação e um anterior que não conta', async () => {
  const banco = new BancoFalso(UNICOS);
  // Só a etapa aberta de que os leads precisam (sem a semente da demonstração: nenhum outro contato).
  const etapaNovo = { id: 9001, conta_id: 100, pipeline: 'compra', nome: 'Novo', tipo: 'aberta', marco: 'novo', probabilidade: 5, ordem: 1, removido_em: null };
  banco.linhas('etapas_funil').push(etapaNovo);
  const HORA = 3600e3;
  const DIA = 24 * HORA;
  const agora = Date.now();
  const em = (ms: number) => new Date(ms).toISOString();
  const contato = (id: number, criado: string) =>
    banco.linhas('contatos').push({ id, conta_id: 100, nome: `Cliente ${id}`, telefone: `+55619900${id}`, papeis: 'comprador', responsavel_id: 1, criado_em: criado, atualizado_em: criado, removido_em: null });
  const negocio = (id: number, contatoId: number, criado: string) =>
    banco.linhas('negocios').push({ id, conta_id: 100, contato_id: contatoId, titulo: `Compra ${id}`, pipeline: 'compra', etapa_id: etapaNovo.id, etapa_desde: criado, valor_estimado_c: null, comissao_pct: null, comissao_valor_c: null, responsavel_id: 1, origem_id: null, marco_max: 'novo', criado_em: criado, atualizado_em: criado, removido_em: null });
  // Lead 1, criado há 10 dias (dentro de 30, fora de 7). Contatos dele:
  // - envio 2 h ANTES da criação: anterior ao lead, não conta;
  // - atividade pendente 1 h depois: não é feita, não conta;
  // - ligação feita 3 h depois: o primeiro contato (180 min);
  // - primeira resposta humana na conversa 5 h depois: posterior à ligação.
  const c1 = agora - 10 * DIA;
  contato(9101, em(c1));
  negocio(9201, 9101, em(c1));
  banco.linhas('envios').push({ id: 9301, conta_id: 100, contato_id: 9101, tipo: 'imovel', canal: 'whatsapp', autor_tipo: 'humano', enviado_em: em(c1 - 2 * HORA), criado_em: em(c1 - 2 * HORA), removido_em: null });
  banco.linhas('atividades').push({ id: 9401, conta_id: 100, tipo: 'tarefa', titulo: 'Ligar', contato_id: 9101, responsavel_id: 1, quando: em(c1 + HORA), status: 'pendente', criado_em: em(c1), removido_em: null });
  banco.linhas('atividades').push({ id: 9402, conta_id: 100, tipo: 'ligacao', titulo: 'Ligação', contato_id: 9101, responsavel_id: 1, quando: em(c1 + 3 * HORA), status: 'feita', criado_em: em(c1), removido_em: null });
  banco.linhas('conversas').push({ id: 9501, conta_id: 100, contato_id: 9101, primeira_resposta_humana_em: em(c1 + 5 * HORA), criado_em: em(c1), removido_em: null });
  // Lead 2, criado há 2 h (dentro de 7 e de 30): o único contato é uma atividade feita 1 dia ANTES dele.
  const c2 = agora - 2 * HORA;
  contato(9102, em(c2 - 2 * DIA));
  negocio(9202, 9102, em(c2));
  banco.linhas('atividades').push({ id: 9403, conta_id: 100, tipo: 'ligacao', titulo: 'Ligação antiga', contato_id: 9102, responsavel_id: 1, quando: em(c2 - DIA), status: 'feita', criado_em: em(c2 - DIA), removido_em: null });

  await comServidor(rotas, A, banco, {}, async (chamar) => {
    // 30 dias: leads 1 e 2; só o 1 tem contato depois de criado, 180 min (3 h) depois. Mediana de [180] = 180.
    const r30 = (await chamar('GET', '/inicio?dias=30')).corpo.resultados;
    assert.equal(r30.leads_total, 2);
    assert.equal(r30.leads_com_contato, 1);
    assert.equal(r30.tempo_primeiro_contato_min, 180);
    assert.equal('tempo_primeiro_contato_min' in r30.indisponivel, false, 'tempo medido: sem motivo');
    assert.equal(r30.parcial, false);
    // 7 dias: só o lead 2, cujo único contato é anterior à criação: nenhum lead com contato.
    const r7 = (await chamar('GET', '/inicio?dias=7')).corpo.resultados;
    assert.equal(r7.leads_total, 1);
    assert.equal(r7.leads_com_contato, 0);
    assert.equal(r7.tempo_primeiro_contato_min, null);
    assert.equal(r7.indisponivel.tempo_primeiro_contato_min, 'sem_lead_com_contato');
  });
});

test('resumoDoHoje: leitura parcial sem contato diz que a leitura foi parcial, não que ninguém teve contato', () => {
  const agora = new Date('2026-12-03T12:00:00.000Z');
  const lead: NegocioNum = { pipeline: 'compra', criado_em: '2026-12-02T12:00:00.000Z', ganho_em: null, perdido_em: null, marco_max: 'novo', motivo_perda: null, valor_estimado_c: null, comissao_pct: null, aberto: true, contato_id: 1 };
  const vazio = { atividadesFeitas: [], envios: [], conversas: [], visitas: [] };
  const parcial = resumoDoHoje({ dias: 7, agora, negocios: [lead], ...vazio, parcial: true });
  assert.equal(parcial.tempo_primeiro_contato_min, null);
  assert.equal(parcial.indisponivel.tempo_primeiro_contato_min, MOTIVO_LEITURA_PARCIAL_HOJE);
  assert.equal(MOTIVO_LEITURA_PARCIAL_HOJE, 'leitura_parcial');
  assert.equal(parcial.parcial, true);
  // Leitura inteira e sem contato: aí sim, nenhum lead teve contato.
  assert.equal(resumoDoHoje({ dias: 7, agora, negocios: [lead], ...vazio }).indisponivel.tempo_primeiro_contato_min, 'sem_lead_com_contato');
  // Parcial, mas com contato medido: o tempo sai e não há motivo.
  const medido = resumoDoHoje({ dias: 7, agora, negocios: [lead], ...vazio, atividadesFeitas: [{ contato_id: 1, quando: '2026-12-02T12:30:00.000Z' }], parcial: true });
  assert.equal(medido.tempo_primeiro_contato_min, 30);
  assert.equal('tempo_primeiro_contato_min' in medido.indisponivel, false);
});

test('banco falso: gt, gte, lt, lte e neq como no contrato (borda inclusa em gte/lte; nulo nunca passa)', async () => {
  const banco = new BancoFalso();
  const t = (dia: number) => `2026-12-0${dia}T00:00:00.000Z`;
  for (const [id, quando] of [[1, t(1)], [2, t(2)], [3, t(3)], [4, null]] as const) banco.linhas('atividades').push({ id, conta_id: 100, quando, removido_em: null });
  const dados = banco.dados(100);
  const ids = async (filtros: Record<string, string>) => (await dados.listar('atividades', { filtros, ordenar: 'id' })).dados.map((l: any) => l.id);
  assert.deepEqual(await ids({ 'quando[lte]': t(2) }), [1, 2], 'lte inclui a borda');
  assert.deepEqual(await ids({ 'quando[lt]': t(2) }), [1]);
  assert.deepEqual(await ids({ 'quando[gte]': t(2) }), [2, 3], 'gte inclui a borda');
  assert.deepEqual(await ids({ 'quando[gt]': t(2) }), [3]);
  assert.deepEqual(await ids({ 'quando[neq]': t(2) }), [1, 3], 'neq: nulo não passa (NULL <> x não é verdadeiro)');
  assert.deepEqual(await ids({ 'quando[gte]': t(2), 'quando[lte]': t(2) }), [2], 'intervalo fechado de um instante');
});

test('GET /inicio: as quatro taxas com a fração e o dinheiro do mês entram sem tirar as chaves antigas (#361)', async () => {
  const banco = new BancoFalso(UNICOS);
  await semear(banco.ctxSistema([{ id: 100, nome: 'Corretora Teste (demo)' }]));
  await comServidor(rotas, A, banco, {}, async (chamar) => {
    assert.equal((await chamar('POST', '/demo/semear', {})).status, 201);
    const r = (await chamar('GET', '/inicio?dias=30')).corpo.resultados;
    assert.deepEqual(Object.keys(r.taxas), ['contato_venda', 'anuncio_contato', 'contato_visita', 'visita_venda']);
    assert.deepEqual(r.taxas.contato_visita, { num: 3, den: 6, pct: null, forma: 'fracao', texto: '3 de 6 · poucos casos' });
    assert.deepEqual([r.taxas.contato_venda.texto, r.taxas.contato_venda.coorte_dias, r.taxas.visita_venda.coorte_dias], ['0 de 6 · poucos casos', 90, 90]);
    assert.equal(r.taxas.anuncio_contato.legenda, 'visitas à Página');
    assert.equal(r.taxas.anuncio_contato.forma, 'frase', 'sem visita medida, frase');
    // Nada ganho no mês: valor nulo (frase na tela), quantidade zero.
    assert.deepEqual(r.vendido_mes, { valor_c: null, negocios: 0 });
    assert.deepEqual(r.comissao_fechada_mes, { valor_c: null, negocios: 0 });
    // Prevista ponderada = a previsão de Números da mesma semente (numeros.test.ts); sem ponderar = Σ da comissão dos abertos.
    assert.deepEqual([r.comissao_prevista.valor_c, r.comissao_prevista.negocios, r.comissao_prevista.sem_ponderar_c], [10333750, 6, r.comissao_em_jogo_c]);
    // As chaves que a tela atual lê continuam.
    for (const k of ['leads_novos', 'tempo_primeiro_contato_min', 'visitas_marcadas', 'negocios_abertos', 'comissao_em_jogo_c', 'origens', 'indisponivel', 'parcial']) assert.ok(k in r, k);
  });
});
