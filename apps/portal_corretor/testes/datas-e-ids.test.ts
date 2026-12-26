import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rotas } from '../backend/rotas';
import { validarPlano } from '../comum/agentes-servico';
import { instanteEscolhido } from '../comum/tarefa';
import { valeAteDoDia } from '../frontend/apoio';
import { BancoFalso, comServidor, type Ator } from './apoio';

// Datas que não existem, ano fora de faixa, id inválido, "Próximo passo: nenhum" e etapa com "__" (#499).

const UNICOS = { contatos: ['telefone'], etapas_funil: ['pipeline+nome'], playbook_funil: ['etapa_id+temperatura'], visitas: ['atividade_id'] };
const A: Ator = { usuario: 1, conta: 100, papeis: ['corretor'], extras: { eventos: { publicar: async () => ({ id: 1 }), agendar: async () => ({ id: 1 }), cancelarAgendamento: async () => true } } };

type Chamar = Parameters<Parameters<typeof comServidor>[4]>[0];
const cena = (fn: (chamar: Chamar, banco: BancoFalso) => Promise<void>, ator: Ator = A) => {
  const banco = new BancoFalso(UNICOS);
  return comServidor(rotas, ator, banco, {}, (chamar) => fn(chamar, banco));
};

/** Dia que não existe, ano fora de 1900 a 2100 (quatro e seis dígitos) e o ano que só vira 10000 no UTC. */
const RUINS = ['2027-02-31T10:00:00Z', '2027-02-30T10:00:00-03:00', '2027-02-29T10:00', '2027-13-01T10:00:00Z', '1899-12-31T10:00:00Z', '9999-12-31T23:59:59-12:00', '275760-01-01T10:00:00Z'];
/** Bordas que existem: bissexto, virada de ano, com e sem fuso, de um lado e do outro do meridiano. */
const BOAS = ['2028-02-29T23:30:00-03:00', '2026-12-31T23:59', '2027-01-01T00:00:00+14:00', '2027-12-31T23:00:00-12:00', '1900-01-01T00:00:00Z', '2100-12-31T23:59:59Z'];

const contato = async (chamar: Chamar, telefone = '61988887777') => (await chamar('POST', '/contatos', { nome: 'Ana Ribeiro', telefone })).corpo.id as number;

const texto422 = (r: { status: number; corpo: any }, onde: string) => {
  assert.equal(r.status, 422, `${onde}: ${JSON.stringify(r.corpo)}`);
  return `${r.corpo.mensagem} ${(r.corpo.detalhes ?? []).join(' ')}`;
};

/** A frase que o corretor lê no formulário: o rótulo do campo e a faixa, sem nome técnico nem formato de máquina. */
const recusa = (r: { status: number; corpo: any }, rotulo: string, onde: string) => {
  const texto = texto422(r, onde);
  assert.ok(texto.includes(`A data de “${rotulo}” não vale.`), `${onde}: ${texto}`);
  assert.match(texto, /o ano com quatro números, de 1900 a 2100/, `${onde}: diz a faixa`);
  assert.doesNotMatch(texto, /_em\b|validade_ate|AAAA/, onde);
};

/** A recusa que diz o campo e o formato: filtros da URL, agendamento e texto que não é data. */
const recusaTecnica = (r: { status: number; corpo: any }, campo: RegExp, onde: string) => {
  const texto = texto422(r, onde);
  assert.match(texto, campo, onde);
  assert.match(texto, /1900 a 2100/, `${onde}: diz a faixa`);
  assert.match(texto, /AAAA-MM-DD/, `${onde}: diz o formato`);
};

test('cliente: data ruim no próximo passo dá 422 no cadastro e na edição; a borda que existe passa', () =>
  cena(async (chamar, banco) => {
    const id = await contato(chamar);
    for (const d of RUINS) {
      recusa(await chamar('POST', '/contatos', { nome: 'Bia', telefone: '61977776666', proximo_passo_em: d }), 'Próximo passo', `POST ${d}`);
      recusa(await chamar('PATCH', `/contatos/${id}`, { proximo_passo_em: d }), 'Próximo passo', `PATCH ${d}`);
    }
    assert.equal(banco.linhas('contatos').length, 1);
    for (const d of BOAS) {
      const r = await chamar('PATCH', `/contatos/${id}`, { proximo_passo_em: d });
      assert.equal(r.status, 200, `${d}: ${JSON.stringify(r.corpo)}`);
      assert.equal(new Date(r.corpo.proximo_passo_em).getTime(), new Date(d).getTime(), `${d} não muda de dia`);
    }
  }));

test('atividade: data ruim em "quando" dá 422 ao criar e ao remarcar', () =>
  cena(async (chamar) => {
    const a = await chamar('POST', '/atividades', { titulo: 'Ligar', quando: '2028-02-29T10:00:00-03:00' });
    assert.equal(a.status, 201, JSON.stringify(a.corpo));
    for (const d of RUINS) {
      recusa(await chamar('POST', '/atividades', { titulo: 'Ligar', quando: d }), 'Quando', `POST ${d}`);
      recusa(await chamar('PATCH', `/atividades/${a.corpo.id}`, { quando: d }), 'Quando', `PATCH ${d}`);
    }
  }));

test('data já gravada fora da faixa continua legível e editável: só a data nova é validada', () =>
  cena(async (chamar, banco) => {
    const id = await contato(chamar);
    const d = banco.dados(100);
    await d.atualizar('contatos', id, { proximo_passo_em: '9999-06-01T12:00:00.000Z' });
    const a = await d.criar('atividades', { tipo: 'tarefa', titulo: 'Antiga', status: 'pendente', contato_id: id, quando: '1800-05-10T15:00:00.000Z' });
    assert.equal((await chamar('GET', `/contatos/${id}`)).status, 200);
    // A ficha reenvia a data que leu, sem os segundos, junto com o texto novo.
    const r = await chamar('PATCH', `/contatos/${id}`, { proximo_passo: 'Ligar', proximo_passo_em: '9999-06-01T12:00:00.000Z' });
    assert.equal(r.status, 200, JSON.stringify(r.corpo));
    assert.equal(new Date(r.corpo.proximo_passo_em).toISOString(), '9999-06-01T12:00:00.000Z');
    const t = await chamar('PATCH', `/atividades/${a.id}`, { titulo: 'Antiga, revista', quando: '1800-05-10T15:00:00Z' });
    assert.equal(t.status, 200, JSON.stringify(t.corpo));
    recusa(await chamar('PATCH', `/contatos/${id}`, { proximo_passo_em: '9999-06-02T12:00:00Z' }), 'Próximo passo', 'data nova');
  }));

test('próximo passo: a data gravada só é tolerada no reenvio quando ela mesma está fora da regra', () =>
  cena(async (chamar, banco) => {
    const id = await contato(chamar);
    const gravar = (proximo_passo_em: string) => banco.dados(100).atualizar('contatos', id, { proximo_passo_em });
    const enviar = (proximo_passo_em: string) => chamar('PATCH', `/contatos/${id}`, { proximo_passo_em });
    const gravada = () => new Date(banco.linhas('contatos')[0].proximo_passo_em).toISOString();
    // Nova válida: grava a nova, mesmo a um minuto da gravada.
    await gravar('2027-03-03T10:00:00.000Z');
    assert.equal((await enviar('2027-03-03T10:01:00Z')).status, 200);
    assert.equal(gravada(), '2027-03-03T10:01:00.000Z');
    // Nova inválida e gravada dentro da regra: recusa, ainda que 31/02 caia em cima da gravada.
    await gravar('2027-03-03T10:00:00.000Z');
    recusa(await enviar('2027-02-31T10:00:00Z'), 'Próximo passo', '31/02');
    assert.equal(gravada(), '2027-03-03T10:00:00.000Z');
    // Gravada fora da regra: a mesma, a menos de dois minutos, fica; outra é recusada.
    for (const [antiga, reenvio, outra] of [
      ['9999-06-01T12:00:30.000Z', '9999-06-01T12:00:00Z', '9999-06-02T12:00:00Z'],
      ['1800-05-10T15:00:30.000Z', '1800-05-10T15:00:00Z', '1800-05-11T15:00:00Z'],
      ['+010000-01-01T02:59:30.000Z', '+010000-01-01T02:59:00.000Z', '+010000-01-02T02:59:00.000Z'],
    ]) {
      await gravar(antiga);
      const r = await enviar(reenvio);
      assert.equal(r.status, 200, `${reenvio}: ${JSON.stringify(r.corpo)}`);
      assert.equal(gravada(), antiga);
      recusa(await enviar(outra), 'Próximo passo', outra);
      assert.equal(gravada(), antiga);
    }
  }));

test('frase da data: dia que não vale fala com o corretor; texto que não é data diz o campo e o formato', () =>
  cena(async (chamar, banco) => {
    const d = banco.dados(100);
    const cid = await contato(chamar);
    const negocio = await d.criar('negocios', { contato_id: cid, titulo: 'Compra', pipeline: 'compra', etapa_id: 1, responsavel_id: 1 });
    const imovel = await d.criar('imoveis', { codigo: 'IM-0001', titulo: 'Apto', preco_c: 95_000_000 });
    const nid = (await chamar('POST', '/negociacoes', { negocio_id: negocio.id, imovel_id: imovel.id })).corpo.id;
    const campos: [string, RegExp, (v: string) => ReturnType<Chamar>][] = [
      ['Próximo passo', /proximo_passo_em.*AAAA-MM-DD/, (v) => chamar('PATCH', `/contatos/${cid}`, { proximo_passo_em: v })],
      ['Quando', /quando.*AAAA-MM-DD/, (v) => chamar('POST', '/atividades', { titulo: 'Ligar', quando: v })],
      ['Vale até', /validade_ate.*AAAA-MM-DD/, (v) => chamar('POST', `/negociacoes/${nid}/propostas`, { direcao: 'comprador', valor_c: 90_000_000, validade_ate: v })],
    ];
    for (const [rotulo, formato, enviar] of campos) {
      for (const v of ['0026-12-31T12:00:00.000Z', '2027-02-31T10:00:00Z', '-000001-01-01T00:00:00.000Z']) recusa(await enviar(v), rotulo, `${rotulo} ${v}`);
      for (const v of ['7pm', 'ontem']) recusaTecnica(await enviar(v), formato, `${rotulo} ${v}`);
    }
    for (const [, formato, enviar] of campos.slice(0, 2)) recusaTecnica(await enviar('2027-03-01 10:00'), formato, 'sem o T');
  }));

test('importação: a data ruim reprova só a linha, e o relatório sai', () =>
  cena(async (chamar, banco) => {
    const linhas = [
      { nome: 'Um', telefone: '61911110001' },
      { nome: 'Dois', telefone: '61911110002', proximo_passo_em: '9999-12-31T23:59:59-12:00' },
      { nome: 'Três', telefone: '61911110003', proximo_passo_em: '2027-02-31T10:00:00Z' },
      { nome: 'Quatro', telefone: '61911110004', proximo_passo_em: '2028-02-29T10:00:00Z' },
    ];
    const previa = await chamar('POST', '/contatos/importar', { linhas, simular: true });
    assert.deepEqual(previa.corpo.previa.map((p: any) => p.acao), ['nova', 'ignorada', 'ignorada', 'nova']);
    const r = await chamar('POST', '/contatos/importar', { linhas });
    assert.equal(r.status, 200, JSON.stringify(r.corpo));
    assert.equal(r.corpo.criados, 2);
    assert.deepEqual(r.corpo.rejeitados.map((x: any) => x.linha), [3, 4]);
    assert.equal(banco.linhas('contatos').length, 2);
  }));

test('filtros da URL: data ruim dá 422 com o nome do filtro; texto que não é data segue ignorado', () =>
  cena(async (chamar) => {
    await contato(chamar);
    const RUINS_URL = ['2027-02-31', '9999-12-31T23:59:59-12:00', '10000-01-01', '275760-01-01T00:00:00Z', '+010000-01-01T00:00:00Z', 'December 31, 10000'];
    const rotasDeFiltro: [string, string][] = [
      ['/contatos', 'criado_em[gte]'], ['/contatos', 'proximo_passo_em[lt]'], ['/contatos', 'temperatura_desde'], ['/contatos?perdido_motivo=preco', 'perdido_desde'],
      ['/atividades', 'de'], ['/atividades', 'ate'], ['/funil/quadro', 'criado_em[gte]'], ['/funil/quadro', 'proximo_passo_em[lt]'],
    ];
    for (const [rota, campo] of rotasDeFiltro) {
      const url = (v: string) => `${rota}${rota.includes('?') ? '&' : '?'}${campo}=${encodeURIComponent(v)}`;
      for (const v of RUINS_URL) recusaTecnica(await chamar('GET', url(v)), new RegExp(campo.replace(/[[\]]/g, '\\$&')), `${rota} ${campo}=${v}`);
      for (const v of ['2028-02-29', '2026-12-31T23:59:59-03:00', '2027-01-01T00:00', 'ontem', '']) {
        assert.equal((await chamar('GET', url(v))).status, 200, `${rota} ${campo}=${v}`);
      }
    }
  }));

test('números: de, ate e mes fora de faixa ou que não existem dão 422; bissexto e virada passam', () =>
  cena(async (chamar) => {
    for (const q of ['de=9999-12-31&ate=9999-12-31', 'mes=9999-12', 'mes=1899-01', 'de=2027-02-30&ate=2027-03-01', 'de=0001-01-01&ate=0001-01-02']) {
      const r = await chamar('GET', `/numeros?${q}`);
      assert.equal(r.status, 422, `${q}: ${JSON.stringify(r.corpo)}`);
    }
    for (const q of ['de=2028-02-29&ate=2028-02-29', 'de=2026-12-31&ate=2027-01-01', 'de=2100-12-31&ate=2100-12-31', 'mes=2100-12', 'mes=1900-01']) {
      assert.equal((await chamar('GET', `/numeros?${q}`)).status, 200, q);
    }
  }));

test('id presente e inválido dá 422; ausente, nulo ou vazio continua sem vínculo', () =>
  cena(async (chamar, banco) => {
    const cid = await contato(chamar);
    const corpo = { titulo: 'Ligar', quando: '2027-03-01T10:00:00-03:00' };
    for (const v of ['abc', 99999999999, 0, -1, 1.5, true, [1]]) {
      for (const [rota, extra, campo] of [
        ['/negocios', { contato_id: cid, imovel_id: v }, /imovel_id/],
        ['/atividades', { ...corpo, contato_id: v }, /contato_id/],
        ['/atividades', { ...corpo, contato_id: cid, negocio_id: v }, /negocio_id/],
        ['/atividades', { ...corpo, tipo: 'visita', contato_id: cid, imovel_id: v }, /imovel_id/],
      ] as const) {
        const r = await chamar('POST', rota, extra);
        assert.equal(r.status, 422, `${rota} ${JSON.stringify(v)}: ${JSON.stringify(r.corpo)}`);
        assert.match(`${r.corpo.mensagem} ${(r.corpo.detalhes ?? []).join(' ')}`, campo);
      }
    }
    assert.deepEqual([banco.linhas('negocios').length, banco.linhas('atividades').length], [0, 0]);
    for (const v of [undefined, null, '']) {
      assert.equal((await chamar('POST', '/atividades', { ...corpo, tipo: 'visita', contato_id: v, negocio_id: v, imovel_id: v })).status, 201, String(v));
      assert.equal((await chamar('POST', '/negocios', { contato_id: cid, imovel_id: v })).status, 201, String(v));
    }
    // Número como texto continua valendo.
    assert.equal((await chamar('POST', '/atividades', { ...corpo, contato_id: String(cid) })).corpo.contato_id, cid);
  }));

test('próximo passo só com a data: a linha do tempo diz a data, no fuso da conta', async () => {
  const comFuso = (fuso: string): Ator => ({
    ...A,
    extras: { ...A.extras, contexto: { usuario: { id: 1, nome: 'Corretor' }, nivelApp: 'escrita', rolesApp: ['corretor'], permissoesApps: {}, resolucao: 'escopado', contas: [100], contaEscrita: 100, fuso } },
  });
  for (const [fuso, dia] of [['America/Sao_Paulo', '31/12/2026'], ['Asia/Tokyo', '01/01/2027']]) {
    await cena(async (chamar, banco) => {
      const id = await contato(chamar);
      const resumo = () => banco.linhas('linha_do_tempo').filter((l) => l.tipo === 'contato.proximo_passo').at(-1)!.resumo;
      await chamar('PATCH', `/contatos/${id}`, { proximo_passo_em: '2027-01-01T01:00:00Z' });
      assert.equal(resumo(), `Próximo passo combinado para ${dia}`);
      await chamar('PATCH', `/contatos/${id}`, { proximo_passo: 'Ligar' });
      assert.equal(resumo(), 'Próximo passo: Ligar');
      await chamar('PATCH', `/contatos/${id}`, { proximo_passo: '', proximo_passo_em: '' });
      assert.equal(resumo(), 'Próximo passo: nenhum');
    }, comFuso(fuso));
  }
});

test('etapa: nome novo não começa com "__"; etapa que já se chamava assim continua salvando', () =>
  cena(async (chamar, banco) => {
    const ler = async () => (await chamar('GET', '/funil/etapas?pipeline=venda_captacao')).corpo.etapas.filter((e: any) => e.ativa);
    const gravar = (etapas: any[]) => chamar('PUT', '/funil/etapas/venda_captacao', { etapas });
    const etapas = await ler();
    const r = await gravar(etapas.map((e: any, i: number) => (i === 0 ? { ...e, nome: `__${etapas[1].id}` } : e)));
    assert.equal(r.status, 422, JSON.stringify(r.corpo));
    assert.match(r.corpo.detalhes.join(' '), /não pode começar com "__"/);
    assert.equal((await gravar([...etapas, { nome: '__nova', tipo: 'aberta', probabilidade: 0.5 }])).status, 422);
    assert.deepEqual((await ler()).map((e: any) => e.nome), etapas.map((e: any) => e.nome), 'nada mudou');
    // No meio ou um só sublinhado, segue valendo.
    assert.equal((await gravar(etapas.map((e: any, i: number) => (i === 0 ? { ...e, nome: '_Lead__novo' } : e)))).status, 200);
    // Gravada antes desta regra, com o número de outra etapa (o nome provisório antigo): salva e reordena.
    const antes = await ler();
    await banco.dados(100).atualizar('etapas_funil', antes[1].id, { nome: `__${antes[0].id}` });
    const legado = await gravar(await ler());
    assert.equal(legado.status, 200, JSON.stringify(legado.corpo));
    assert.equal(legado.corpo.etapas.find((e: any) => e.id === antes[1].id).nome, `__${antes[0].id}`);
  }));

test('validade da proposta: data que não existe ou fora de faixa dá 422; só o dia vale até o fim dele, no fuso da conta', () =>
  cena(async (chamar, banco) => {
    const d = banco.dados(100);
    const cid = await contato(chamar);
    const negocio = await d.criar('negocios', { contato_id: cid, titulo: 'Compra', pipeline: 'compra', etapa_id: 1, responsavel_id: 1 });
    const imovel = await d.criar('imoveis', { codigo: 'IM-0001', titulo: 'Apto', preco_c: 95_000_000 });
    const nid = (await chamar('POST', '/negociacoes', { negocio_id: negocio.id, imovel_id: imovel.id })).corpo.id;
    const propor = (validade_ate: string) => chamar('POST', `/negociacoes/${nid}/propostas`, { direcao: 'comprador', valor_c: 90_000_000, validade_ate });
    for (const v of ['2027-02-30', '2027-02-30T23:59:59-03:00', '275760-01-01', '+010000-01-01T02:59:59.000Z', '9999-12-31']) recusa(await propor(v), 'Vale até', v);
    assert.equal(banco.linhas('propostas').length, 0);
    const r = await propor('2027-12-31');
    assert.equal(r.status, 201, JSON.stringify(r.corpo));
    assert.equal(new Date(banco.linhas('propostas')[0].validade_ate).toLocaleString('sv-SE', { timeZone: 'America/Sao_Paulo' }), '2027-12-31 23:59:59');
    assert.equal((await propor('2028-02-29T12:00:00Z')).status, 201);
  }));

test('"Vale até" da tela: vazio fica sem validade; dia bom vira o fim do dia; o que não dá para converter vai ao servidor', () =>
  cena(async (chamar, banco) => {
    for (const v of [undefined, null, 20271231, '', '   ']) assert.equal(valeAteDoDia(v), null, String(v));
    for (const v of ['2027-12-31', ' 2028-02-29 ']) assert.equal(valeAteDoDia(v), new Date(`${v.trim()}T23:59:59`).toISOString(), v);
    for (const v of ['12026-12-31', '202026-12-31', '2027-13-01', 'ontem']) assert.equal(valeAteDoDia(` ${v} `), v);
    const d = banco.dados(100);
    const cid = await contato(chamar);
    const negocio = await d.criar('negocios', { contato_id: cid, titulo: 'Compra', pipeline: 'compra', etapa_id: 1, responsavel_id: 1 });
    const imovel = await d.criar('imoveis', { codigo: 'IM-0001', titulo: 'Apto', preco_c: 95_000_000 });
    const nid = (await chamar('POST', '/negociacoes', { negocio_id: negocio.id, imovel_id: imovel.id })).corpo.id;
    const r = await chamar('POST', `/negociacoes/${nid}/propostas`, { direcao: 'comprador', valor_c: 90_000_000, validade_ate: valeAteDoDia('12026-12-31') });
    recusa(r, 'Vale até', '12026-12-31');
    assert.equal(banco.linhas('propostas').length, 0);
  }));

test('agendar no Instagram: dia que não existe ou ano fora de faixa dá 422', () =>
  cena(async (chamar, banco) => {
    const peca = await banco.dados(100).criar('pecas', { estado: 'aprovada', aprovada_em: new Date().toISOString(), formato: 'post_1x1' });
    for (const quando of RUINS) recusaTecnica(await chamar('POST', `/estudio/pecas/${peca.id}/agendar`, { quando }), /quando/, quando);
  }));

test('plano do agente: "quando" de um dia que não existe é recusado, dizendo o campo e o formato', () => {
  const plano = (quando: string) => validarPlano({ passos: [{ tipo_acao: 'lembrar', parametros: { quando } }], precisa_aprovacao: false, motivo: 'm' });
  for (const q of ['2027-02-31T10:00:00-03:00', '9999-12-31T23:00:00Z']) {
    const r = plano(q);
    assert.equal(r.ok, false, q);
    assert.match((r as { erros: string[] }).erros.join(' '), /passos\[0\]\.parametros\.quando.*AAAA-MM-DDTHH:mm.*1900 a 2100/);
  }
  assert.equal(plano('2028-02-29T10:00:00-03:00').ok, true);
});

test('ano de dois dígitos no campo de data (0026) não vira 1926 calado', () => {
  for (const fuso of ['America/Sao_Paulo', undefined]) {
    const d = instanteEscolhido('0026-12-31', '09:00', fuso);
    assert.equal(d?.toISOString().slice(0, 4), '0026', String(fuso));
  }
  assert.equal(instanteEscolhido('2028-02-29', '09:00', 'America/Sao_Paulo')?.toISOString(), '2028-02-29T12:00:00.000Z');
});
