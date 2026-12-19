import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { rotas } from '../backend/rotas';
import { LIMITE_NUMEROS_IMOVEL } from '../backend/imoveis';
import {
  ABAS_IMOVEIS,
  APELIDOS_IMOVEIS,
  autorizacaoVigente,
  contextoDescricao,
  podeGerarDescricao,
  proximoCodigo,
  qualidadeAnuncio,
  secaoDaFalta,
  situacaoAutorizacao,
  sugerirOrdem,
  validarImovel,
  DIAS_NUMEROS_IMOVEL,
  FRASE_SEM_VISITA_FICHA,
  janelaNumerosImovel,
  numerosPorImovel,
} from '../comum/imoveis';
import { TELAS_APP, telaBase } from '../comum/assistente';
import { MENU, resolverEndereco } from '../frontend/enderecos';
import { BancoFalso, comServidor, type Ator } from './apoio';

const raiz = (arquivo: string) => readFileSync(resolve(process.cwd(), arquivo), 'utf8');

test('Imóveis: abas Carteira e Empreendimentos, nesta ordem; Carteira é a primeira (D-84)', () => {
  assert.deepEqual(ABAS_IMOVEIS.map((a) => a.id), ['carteira', 'empreendimentos']);
  // Imóveis está no trilho; Empreendimentos é aba, não item (o `nav` em menu.test.ts).
  assert.ok(MENU.some((n) => n.rota === '/imoveis'));
  assert.ok(!MENU.some((n) => n.rota === '/empreendimentos'), 'Empreendimentos fora do menu');
});

test('/empreendimentos é apelido de Imóveis na aba Empreendimentos (D-84)', () => {
  assert.equal(APELIDOS_IMOVEIS['/empreendimentos'], 'empreendimentos');
  assert.ok(ABAS_IMOVEIS.some((a) => a.id === APELIDOS_IMOVEIS['/empreendimentos']));
  assert.deepEqual(resolverEndereco('/imoveis'), { chave: 'imoveis' });
  assert.deepEqual(resolverEndereco('/empreendimentos'), { chave: 'imoveis' });
  // A ficha do empreendimento segue com a rota dela.
  assert.deepEqual(resolverEndereco('/empreendimentos/7'), { chave: 'empreendimento', param: '7' });
  // O Início não tem mais o link de Empreendimentos no pé.
  assert.doesNotMatch(raiz('frontend/telas/inicio.ts'), /href\('\/empreendimentos'\)/);
  assert.equal(telaBase('/empreendimentos'), '/empreendimentos');
  assert.equal(telaBase('/empreendimentos/7'), '/empreendimentos');
  assert.equal(TELAS_APP['/empreendimentos'].nome, 'Imóveis › Empreendimentos');
  assert.equal(TELAS_APP['/imoveis'].nome, 'Imóveis');
});

test('o que falta: cada pendência leva à seção que a resolve', () => {
  const { faltas } = qualidadeAnuncio({ tipo: 'apartamento' }, { fotosPublicas: 0, autorizacaoVigente: false });
  assert.equal(faltas.length, 6, 'imóvel vazio: falta tudo (o CRECI não entra, D-93)');
  assert.deepEqual(
    Object.fromEntries(faltas.map((f) => [f, secaoDaFalta(f)])),
    {
      'Pelo menos 8 fotos públicas (tem 0)': 'fotos',
      'Descrição com pelo menos 400 caracteres': 'descricao',
      'Preço informado': 'dados',
      'Autorização de venda assinada e vigente': 'autorizacao',
      'Área e cômodos (quartos e banheiros)': 'dados',
      'Localização (bairro e cidade)': 'dados',
    },
  );
});

const UNICOS = { contatos: ['telefone'], imoveis: ['codigo'], empreendimentos: ['nome'], visitas: ['atividade_id'], etapas_funil: ['pipeline+nome'] };
const arquivos = { url: async (arquivo: number) => `/arquivo/${arquivo}` };
const iaLigada = (resposta: Record<string, unknown> = {}, captura: { contexto?: string } = {}) => ({
  estadoSlot: async (slot: string) => ({ pedido: slot, efetivo: { slot, origem: 'global' }, backup: null }),
  extrairConteudo: async () => ({ conteudo: { ambiente: 'fachada', nota: 9, legenda: 'Fachada com jardim' } }),
  consultar: async (o: { contexto: string }) => {
    captura.contexto = o.contexto;
    return { dados: { titulo: 'Casa com jardim', descricao: 'x'.repeat(600), destaques: ['Jardim'], ...resposta } };
  },
});
const iaDesligada = { estadoSlot: async (slot: string) => ({ pedido: slot, efetivo: null, backup: null }) };
const A: Ator = { usuario: 1, conta: 100, papeis: ['corretor'], extras: { arquivos, ia: iaLigada() } };
const B: Ator = { usuario: 2, conta: 200, papeis: ['corretor'], extras: { arquivos } };
const HOJE = new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' });
const dia = (delta: number) => new Date(Date.now() + delta * 86400e3).toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' });

test('regras puras: código, valores, qualidade, autorização, ordem e descrição', () => {
  assert.equal(proximoCodigo([]), 'IM-0001');
  assert.equal(proximoCodigo(['IM-0009', 'X-3', 'IM-0002']), 'IM-0010');
  const v = validarImovel({ tipo: 'casa', cidade: 'Brasília', preco: '850.000,00', area_util_m2: '120,5', quartos: '3', caracteristicas: 'piscina, churrasqueira, piscina' });
  assert.ok(v.ok);
  if (v.ok) {
    assert.equal(v.dados.preco_c, 85000000);
    assert.equal(v.dados.area_util_m2, 120.5);
    assert.equal(v.dados.quartos, 3);
    assert.equal(v.dados.caracteristicas, 'piscina, churrasqueira');
  }
  assert.equal(validarImovel({ tipo: 'nave', cidade: 'x' }).ok, false);
  assert.equal(validarImovel({ tipo: 'casa' }).ok, false, 'cidade é obrigatória no cadastro');
  assert.equal(validarImovel({ quartos: 2.5 }, true).ok, false);

  const completo = { tipo: 'apartamento', descricao: 'd'.repeat(400), preco_c: 1, area_util_m2: 80, quartos: 2, banheiros: 1, bairro: 'Asa Sul', cidade: 'Brasília' };
  // Sem CRECI na conta a nota chega a 100 (D-93): o CRECI não pesa.
  assert.deepEqual(qualidadeAnuncio(completo, { fotosPublicas: 8, autorizacaoVigente: true }), { nota: 100, faltas: [] });
  const q = qualidadeAnuncio({ ...completo, quartos: null }, { fotosPublicas: 3, autorizacaoVigente: false });
  assert.equal(q.nota, 100 - 30 - 10 - 15);
  assert.equal(q.faltas[0], 'Pelo menos 8 fotos públicas (tem 3)');
  // Lote não precisa de quartos.
  assert.equal(qualidadeAnuncio({ ...completo, tipo: 'lote', quartos: null, banheiros: null }, { fotosPublicas: 8, autorizacaoVigente: true }).nota, 100);

  const aut = { situacao: 'assinada', inicio: '2026-01-01', fim: '2026-06-30', documento_midia_id: 5 };
  assert.equal(autorizacaoVigente(aut, '2026-03-01'), true);
  assert.equal(autorizacaoVigente({ ...aut, documento_midia_id: null }, '2026-03-01'), false);
  assert.equal(autorizacaoVigente(aut, '2026-07-01'), false);
  assert.equal(situacaoAutorizacao(aut, '2026-07-01'), 'vencida');
  assert.equal(situacaoAutorizacao(aut, '2026-06-30'), 'assinada');

  const m = (id: number, tipo: string, ordem: number, amb: string | null, nota: number | null) => ({ id, tipo, ordem, ia_ambiente: amb, ia_nota: nota });
  assert.deepEqual(
    sugerirOrdem([m(1, 'foto', 0, 'quarto', 9), m(2, 'foto', 1, 'fachada', 6), m(3, 'foto', 2, 'sala', 8), m(4, 'documento', 3, null, null), m(5, 'foto', 4, null, null), m(6, 'foto', 5, 'quarto', 4)]),
    [3, 2, 1, 6, 5, 4],
  );

  assert.match(podeGerarDescricao({ tipo: 'casa', area_util_m2: null, area_total_m2: null }) ?? '', /área/);
  assert.equal(podeGerarDescricao({ tipo: 'casa', area_util_m2: 90 }), null);
  const ctx = contextoDescricao({ tipo: 'casa', bairro: 'Lago Sul', cidade: 'Brasília', endereco: { logradouro: 'SHIS QI 9' }, proprietario_nome: 'Fulano', area_util_m2: 300 }, ['fachada']);
  assert.ok(ctx.includes('Lago Sul') && !ctx.includes('SHIS') && !ctx.includes('Fulano'));
});

test('cadastro: código automático, código próprio único, proprietário ganha o papel', async () => {
  const banco = new BancoFalso(UNICOS);
  await comServidor(rotas, A, banco, {}, async (chamar) => {
    const um = await chamar('POST', '/imoveis', { tipo: 'casa', cidade: 'Brasília', bairro: 'Lago Sul' });
    assert.equal(um.status, 201);
    assert.equal(um.corpo.codigo, 'IM-0001');
    assert.equal(um.corpo.situacao, 'rascunho');
    assert.equal((await chamar('POST', '/imoveis', { tipo: 'apartamento', cidade: 'Brasília' })).corpo.codigo, 'IM-0002');
    assert.equal((await chamar('POST', '/imoveis', { tipo: 'lote', cidade: 'Brasília', codigo: 'lt-7' })).corpo.codigo, 'LT-7');
    assert.equal((await chamar('POST', '/imoveis', { tipo: 'lote', cidade: 'Brasília', codigo: 'LT-7' })).status, 409);
    const dono = (await chamar('POST', '/contatos', { nome: 'Dona Rosa', telefone: '61988887777' })).corpo;
    // Recusado (sem autorização para publicar): o contato não ganha o papel.
    assert.equal((await chamar('PATCH', `/imoveis/${um.corpo.id}`, { proprietario_id: dono.id, publicado_pagina: true })).status, 409);
    assert.equal(banco.linhas('contatos')[0].papeis, 'comprador');
    assert.equal((await chamar('PATCH', `/imoveis/${um.corpo.id}`, { proprietario_id: dono.id, preco: '1.200.000' })).status, 200);
    assert.equal(banco.linhas('contatos')[0].papeis, 'comprador,proprietario');
    assert.equal(banco.linhas('imoveis')[0].preco_c, 120000000);
    const lista = await chamar('GET', '/imoveis?busca=lago');
    assert.equal(lista.corpo.total, 1);
    assert.equal(lista.corpo.dados[0].qualidade.nota, 10 + 15, 'localização + preço');
  });
});

test('anúncio só com autorização assinada, com documento e vigente', async () => {
  const banco = new BancoFalso(UNICOS);
  await comServidor(rotas, A, banco, {}, async (chamar) => {
    const im = (await chamar('POST', '/imoveis', { tipo: 'casa', cidade: 'Brasília' })).corpo;
    const dono = (await chamar('POST', '/contatos', { nome: 'Seu Zé', telefone: '61977776666' })).corpo;
    assert.equal((await chamar('PATCH', `/imoveis/${im.id}`, { publicado_pagina: true })).corpo.codigo, 'SEM_AUTORIZACAO');
    assert.equal((await chamar('PATCH', `/imoveis/${im.id}`, { situacao: 'ativo' })).status, 409);
    assert.equal((await chamar('POST', '/autorizacoes', { imovel_id: im.id, inicio: HOJE, fim: dia(90), comissao_pct: 5, preco_autorizado: 900000 })).status, 422, 'sem proprietário');
    const aut = await chamar('POST', '/autorizacoes', { imovel_id: im.id, proprietario_id: dono.id, inicio: HOJE, fim: dia(90), comissao_pct: '5', preco_autorizado: '900.000', exclusiva: true });
    assert.equal(aut.status, 201);
    assert.equal(aut.corpo.situacao, 'rascunho');
    assert.equal((await chamar('PATCH', `/autorizacoes/${aut.corpo.id}`, { situacao: 'assinada' })).corpo.codigo, 'DOCUMENTO_OBRIGATORIO');
    const doc = (await chamar('POST', `/imoveis/${im.id}/midias`, { upload_id: 77, tipo: 'foto' })).corpo;
    assert.equal(doc.url, '/arquivo/77');
    const assinada = await chamar('PATCH', `/autorizacoes/${aut.corpo.id}`, { documento_midia_id: doc.id, situacao: 'assinada' });
    assert.equal(assinada.status, 200);
    const midia = banco.linhas('imovel_midias')[0];
    assert.deepEqual([midia.tipo, midia.publica], ['documento', false], 'documento nunca fica público');
    assert.equal((await chamar('PATCH', `/imoveis/${im.id}`, { situacao: 'ativo', publicado_pagina: true })).status, 200);
    let ficha = (await chamar('GET', `/imoveis/${im.id}`)).corpo;
    assert.equal(ficha.publicavel, true);
    assert.equal(ficha.autorizacoes[0].vigente, true);
    assert.equal(banco.linhas('imoveis')[0].proprietario_id, dono.id, 'a autorização preenche o proprietário');
    assert.equal((await chamar('PATCH', `/imoveis/${im.id}/midias/${doc.id}/remover`)).status, 409, 'documento de autorização assinada');
    // Nem pela edição o documento vira foto pública.
    assert.equal((await chamar('PATCH', `/imoveis/${im.id}/midias/${doc.id}`, { tipo: 'foto', publica: true })).corpo.codigo, 'DOCUMENTO_EM_USO');
    assert.equal((await chamar('PATCH', `/imoveis/${im.id}/midias/${doc.id}`, { publica: true })).status, 409);
    assert.equal((await chamar('PATCH', `/imoveis/${im.id}/midias/${doc.id}`, { legenda: 'Autorização assinada' })).status, 200);
    assert.deepEqual([banco.linhas('imovel_midias')[0].tipo, banco.linhas('imovel_midias')[0].publica], ['documento', false]);
    // Assinada não fica sem documento.
    assert.equal((await chamar('PATCH', `/autorizacoes/${aut.corpo.id}`, { documento_midia_id: null })).corpo.codigo, 'DOCUMENTO_OBRIGATORIO');
    // Vencida: continua assinada no banco, aparece vencida e o anúncio deixa de ser publicável.
    banco.linhas('autorizacoes_venda')[0].fim = dia(-1);
    banco.linhas('autorizacoes_venda')[0].inicio = dia(-100);
    ficha = (await chamar('GET', `/imoveis/${im.id}`)).corpo;
    assert.equal(ficha.autorizacoes[0].situacao_efetiva, 'vencida');
    assert.equal(ficha.publicavel, false);
    assert.equal((await chamar('PATCH', `/autorizacoes/${aut.corpo.id}`, { inicio: dia(10), fim: dia(5) })).status, 422);
  });
});

test('mídias: ordem, ordem sugerida pela leitura da IA, legenda e remoção', async () => {
  const banco = new BancoFalso(UNICOS);
  await comServidor(rotas, A, banco, {}, async (chamar) => {
    const im = (await chamar('POST', '/imoveis', { tipo: 'casa', cidade: 'Brasília' })).corpo;
    const ids: number[] = [];
    for (const u of [11, 12, 13]) ids.push((await chamar('POST', `/imoveis/${im.id}/midias`, { upload_id: u })).corpo.id);
    assert.deepEqual(banco.linhas('imovel_midias').map((m) => m.ordem), [0, 1, 2]);
    assert.equal((await chamar('POST', `/imoveis/${im.id}/midias`, {})).status, 422);
    assert.equal((await chamar('PUT', `/imoveis/${im.id}/midias/ordem`, { ids: [ids[0], ids[1]] })).status, 422, 'todas, uma vez cada');
    assert.equal((await chamar('PUT', `/imoveis/${im.id}/midias/ordem`, { ids: [ids[2], ids[0], ids[1]] })).status, 200);
    assert.deepEqual(banco.linhas('imovel_midias').map((m) => m.ordem), [1, 2, 0]);
    // Leitura da foto: preenche ambiente, nota e a legenda vazia — nunca troca a do corretor.
    await chamar('PATCH', `/imoveis/${im.id}/midias/${ids[1]}`, { legenda: 'Minha legenda' });
    const lida = await chamar('POST', `/imoveis/${im.id}/midias/${ids[1]}/analisar`);
    assert.equal(lida.corpo.ia_ambiente, 'fachada');
    assert.equal(lida.corpo.legenda, 'Minha legenda');
    assert.equal((await chamar('POST', `/imoveis/${im.id}/midias/${ids[0]}/analisar`)).corpo.legenda, 'Fachada com jardim');
    banco.linhas('imovel_midias')[0].ia_nota = 3;
    const sugerida = await chamar('POST', `/imoveis/${im.id}/midias/ordem-sugerida`);
    assert.deepEqual(sugerida.corpo.ids, [ids[1], ids[0], ids[2]]);
    assert.equal((await chamar('PATCH', `/imoveis/${im.id}/midias/${ids[2]}/remover`)).status, 200);
    assert.equal(banco.linhas('imovel_midias').length, 2);
    const ficha = (await chamar('GET', `/imoveis/${im.id}`)).corpo;
    assert.equal(ficha.fotos_publicas, 2);
    assert.deepEqual(ficha.midias.map((m: any) => m.url), ['/arquivo/12', '/arquivo/11']);
  });
});

test('IA: descrição só com tipo e área, sem dados do proprietário; indisponível vira 503', async () => {
  const banco = new BancoFalso(UNICOS);
  const captura: { contexto?: string } = {};
  const comIa: Ator = { ...A, extras: { arquivos, ia: iaLigada({}, captura) } };
  let imId = 0;
  await comServidor(rotas, comIa, banco, {}, async (chamar) => {
    const dono = (await chamar('POST', '/contatos', { nome: 'Proprietária Secreta', telefone: '61966665555' })).corpo;
    imId = (await chamar('POST', '/imoveis', { tipo: 'casa', cidade: 'Brasília', bairro: 'Park Way' })).corpo.id;
    await chamar('PATCH', `/imoveis/${imId}`, { proprietario_id: dono.id });
    assert.equal((await chamar('POST', `/imoveis/${imId}/descricao`)).corpo.codigo, 'DADOS_INSUFICIENTES');
    await chamar('PATCH', `/imoveis/${imId}`, { area_total_m2: 2500, endereco: { logradouro: 'Quadra 26 conjunto 3' } });
    const r = await chamar('POST', `/imoveis/${imId}/descricao`);
    assert.equal(r.status, 200);
    assert.equal(r.corpo.titulo, 'Casa com jardim');
    assert.equal(banco.linhas('imoveis')[0].descricao ?? null, null, 'sugestão não grava');
    assert.ok(captura.contexto!.includes('Park Way'));
    assert.ok(!captura.contexto!.includes('Secreta') && !captura.contexto!.includes('Quadra 26'));
    assert.deepEqual((await chamar('GET', '/imoveis/ia')).corpo, { fotos: true, conteudo: true });
  });
  await comServidor(rotas, { ...A, extras: { arquivos, ia: iaDesligada } }, banco, {}, async (chamar) => {
    assert.equal((await chamar('POST', `/imoveis/${imId}/descricao`)).status, 503);
    assert.deepEqual((await chamar('GET', '/imoveis/ia')).corpo, { fotos: false, conteudo: false });
  });
  await comServidor(rotas, { ...A, extras: { arquivos } }, banco, {}, async (chamar) => {
    assert.equal((await chamar('GET', '/imoveis/ia')).corpo.fotos, false, 'sem req.ia');
  });
});

test('IA fora do formato ou com erro degrada para 503, sem gravar', async () => {
  const banco = new BancoFalso(UNICOS);
  const respostas: unknown[] = ['isto não é json', 'null', null, JSON.stringify({ ambiente: 'nave', nota: 7, legenda: 'ok' })];
  const ia = {
    ...iaLigada(),
    extrairConteudo: async () => ({ conteudo: respostas.shift() }),
    consultar: async () => {
      throw Object.assign(new Error('limite interno 10/min [detalhe do provedor]'), { codigo: 'RATE_LIMIT' });
    },
  };
  await comServidor(rotas, { ...A, extras: { arquivos, ia } }, banco, {}, async (chamar) => {
    const im = (await chamar('POST', '/imoveis', { tipo: 'casa', cidade: 'Brasília' })).corpo;
    await chamar('PATCH', `/imoveis/${im.id}`, { area_util_m2: 90 });
    const m = (await chamar('POST', `/imoveis/${im.id}/midias`, { upload_id: 3 })).corpo;
    for (let i = 0; i < 3; i++) assert.equal((await chamar('POST', `/imoveis/${im.id}/midias/${m.id}/analisar`)).status, 503);
    assert.equal(banco.linhas('imovel_midias')[0].ia_ambiente ?? null, null);
    // Ambiente fora da lista vira "outro".
    assert.equal((await chamar('POST', `/imoveis/${im.id}/midias/${m.id}/analisar`)).corpo.ia_ambiente, 'outro');
    const d = await chamar('POST', `/imoveis/${im.id}/descricao`);
    assert.equal(d.status, 503);
    assert.ok(!d.corpo.mensagem.includes('provedor'), 'mensagem do app, não a interna');
  });
});

test('empreendimentos: cadastro, materiais, imóveis ligados e remoção protegida', async () => {
  const banco = new BancoFalso(UNICOS);
  await comServidor(rotas, A, banco, {}, async (chamar) => {
    const e = await chamar('POST', '/empreendimentos', { nome: 'Residencial Ipê', construtora: 'Alfa', fase: 'obras', preco_min: '450.000', preco_max: '780.000' });
    assert.equal(e.status, 201);
    assert.equal(e.corpo.preco_min_c, 45000000);
    assert.equal((await chamar('POST', '/empreendimentos', { nome: 'Residencial Ipê' })).status, 409);
    assert.equal((await chamar('POST', '/empreendimentos', { nome: 'X', preco_min: 10, preco_max: 5 })).status, 422);
    const mat = await chamar('POST', `/empreendimentos/${e.corpo.id}/materiais`, { upload_id: 90, titulo: 'Tabela de preços', tipo: 'tabela' });
    assert.equal(mat.status, 201);
    const im = (await chamar('POST', '/imoveis', { tipo: 'apartamento', cidade: 'Brasília' })).corpo;
    assert.equal((await chamar('PATCH', `/imoveis/${im.id}`, { empreendimento_id: e.corpo.id })).status, 200);
    const ficha = (await chamar('GET', `/empreendimentos/${e.corpo.id}`)).corpo;
    assert.equal(ficha.materiais[0].url, '/arquivo/90');
    assert.equal(ficha.imoveis.length, 1);
    assert.equal((await chamar('PATCH', `/empreendimentos/${e.corpo.id}/remover`)).status, 409);
    await chamar('PATCH', `/imoveis/${im.id}`, { empreendimento_id: null });
    assert.equal((await chamar('PATCH', `/empreendimentos/${e.corpo.id}/materiais/${mat.corpo.id}/remover`)).status, 200);
    assert.equal((await chamar('PATCH', `/empreendimentos/${e.corpo.id}/remover`)).status, 200);
    assert.equal((await chamar('GET', '/empreendimentos')).corpo.total, 0);
  });
});

test('visita a um imóvel: agenda, retorno do cliente e aparece nas duas fichas', async () => {
  const banco = new BancoFalso(UNICOS);
  await comServidor(rotas, A, banco, {}, async (chamar) => {
    const im = (await chamar('POST', '/imoveis', { tipo: 'casa', cidade: 'Brasília' })).corpo;
    const c = (await chamar('POST', '/contatos', { nome: 'Comprador Bia', telefone: '61955554444' })).corpo;
    const neg = await chamar('POST', '/negocios', { contato_id: c.id, imovel_id: im.id });
    assert.equal(neg.corpo.imovel_id, im.id);
    const a = await chamar('POST', '/atividades', { tipo: 'visita', titulo: 'Visita à casa', quando: '2026-11-03T14:00:00.000Z', contato_id: c.id, imovel_id: im.id });
    assert.equal(a.status, 201);
    assert.equal(banco.linhas('visitas').length, 1);
    assert.equal((await chamar('POST', `/visitas/${a.corpo.id}/feedback`, {})).status, 422);
    assert.equal((await chamar('POST', `/visitas/${a.corpo.id}/feedback`, { nota: 7 })).status, 422);
    const fb = await chamar('POST', `/visitas/${a.corpo.id}/feedback`, { nota: 4, texto: 'Gostou do quintal, achou a cozinha pequena', compartilhar: false });
    assert.equal(fb.status, 200);
    assert.equal(fb.corpo.compartilhar_com_proprietario, false);
    assert.equal(banco.linhas('atividades')[0].status, 'feita');
    const fichaContato = (await chamar('GET', `/contatos/${c.id}`)).corpo;
    assert.equal(fichaContato.visitas[0].feedback_nota, 4);
    const fichaImovel = (await chamar('GET', `/imoveis/${im.id}`)).corpo;
    assert.equal(fichaImovel.visitas[0].contato_id, c.id);
    assert.equal(fichaImovel.negocios.length, 1);
    // Tarefa comum não vira visita, mesmo com imovel_id.
    await chamar('POST', '/atividades', { tipo: 'ligacao', titulo: 'Ligar', quando: '2026-11-04T14:00:00.000Z', contato_id: c.id, imovel_id: im.id });
    assert.equal(banco.linhas('visitas').length, 1);
  });
});

test('isolamento dos imóveis: o corretor B não vê, não edita e não vincula nada do A', async () => {
  const banco = new BancoFalso(UNICOS);
  const a: Record<string, number> = {};
  await comServidor(rotas, A, banco, {}, async (chamar) => {
    a.imovel = (await chamar('POST', '/imoveis', { tipo: 'casa', cidade: 'Brasília' })).corpo.id;
    a.midia = (await chamar('POST', `/imoveis/${a.imovel}/midias`, { upload_id: 5 })).corpo.id;
    a.dono = (await chamar('POST', '/contatos', { nome: 'Dono A', telefone: '61944443333' })).corpo.id;
    a.aut = (await chamar('POST', '/autorizacoes', { imovel_id: a.imovel, proprietario_id: a.dono, inicio: HOJE, fim: dia(30), comissao_pct: 5, preco_autorizado: 1 })).corpo.id;
    a.emp = (await chamar('POST', '/empreendimentos', { nome: 'Do A' })).corpo.id;
  });
  await comServidor(rotas, B, banco, {}, async (chamar) => {
    assert.equal((await chamar('GET', '/imoveis')).corpo.total, 0);
    assert.equal((await chamar('GET', `/imoveis/${a.imovel}`)).status, 404);
    assert.equal((await chamar('PATCH', `/imoveis/${a.imovel}`, { titulo: 'x' })).status, 404);
    assert.equal((await chamar('PATCH', `/imoveis/${a.imovel}/remover`)).status, 404);
    assert.equal((await chamar('POST', `/imoveis/${a.imovel}/midias`, { upload_id: 6 })).status, 404);
    assert.equal((await chamar('PATCH', `/imoveis/${a.imovel}/midias/${a.midia}/remover`)).status, 404);
    assert.equal((await chamar('POST', `/imoveis/${a.imovel}/descricao`)).status, 404);
    assert.equal((await chamar('PATCH', `/autorizacoes/${a.aut}`, { situacao: 'revogada' })).status, 404);
    assert.equal((await chamar('POST', '/autorizacoes', { imovel_id: a.imovel, inicio: HOJE, fim: dia(1), comissao_pct: 1, preco_autorizado: 1 })).status, 422);
    assert.equal((await chamar('GET', `/empreendimentos/${a.emp}`)).status, 404);
    assert.equal((await chamar('GET', '/empreendimentos')).corpo.total, 0);
    // Vínculos com IDs do A no corpo.
    const meu = (await chamar('POST', '/imoveis', { tipo: 'sala', cidade: 'Brasília' })).corpo.id;
    assert.equal((await chamar('PATCH', `/imoveis/${meu}`, { proprietario_id: a.dono })).status, 422);
    assert.equal((await chamar('PATCH', `/imoveis/${meu}`, { empreendimento_id: a.emp })).status, 422);
    const minhaAut = (await chamar('POST', '/autorizacoes', { imovel_id: meu, proprietario_id: (await chamar('POST', '/contatos', { nome: 'Dono B', telefone: '61933332222' })).corpo.id, inicio: HOJE, fim: dia(1), comissao_pct: 1, preco_autorizado: 1 })).corpo.id;
    assert.equal((await chamar('PATCH', `/autorizacoes/${minhaAut}`, { documento_midia_id: a.midia })).status, 422);
    const c = (await chamar('POST', '/contatos', { nome: 'Cliente B', telefone: '61922221111' })).corpo.id;
    assert.equal((await chamar('POST', '/negocios', { contato_id: c, imovel_id: a.imovel })).status, 422);
    assert.equal((await chamar('POST', '/atividades', { tipo: 'visita', titulo: 'x', quando: '2026-11-01T10:00:00Z', contato_id: c, imovel_id: a.imovel })).status, 422);
    assert.equal(banco.linhas('imoveis').find((i) => i.id === meu)!.codigo, 'IM-0001', 'código conta por conta');
  });
  assert.equal(banco.linhas('autorizacoes_venda').find((x) => x.id === a.aut)!.situacao, 'rascunho');
  assert.equal(banco.linhas('imoveis').find((x) => x.id === a.imovel)!.removido_em ?? null, null);
});

test('equipe da plataforma não alcança imóveis', async () => {
  await comServidor(rotas, { usuario: 9, conta: null, papeis: ['operacao'] }, new BancoFalso(UNICOS), {}, async (chamar) => {
    assert.equal((await chamar('GET', '/imoveis')).status, 403);
    assert.equal((await chamar('POST', '/empreendimentos', { nome: 'x' })).status, 403);
    assert.equal((await chamar('PATCH', '/autorizacoes/1', {})).status, 403);
    assert.equal((await chamar('POST', '/visitas/1/feedback', { nota: 3 })).status, 403);
  });
});

import { rascunhoSemTipo as rascunhoSemTipoDoConserto } from '../comum/imoveis';
import { obrigatoriosVazios as obrigatoriosVaziosDoConserto } from '../comum/imoveis';

test('Rascunho das fotos com cidade preenchida e tipo de reserva continua sem tipo escolhido e o "Tipo" segue obrigatório', () => {
  const rascunho = { situacao: 'rascunho', tipo: 'outro', cidade: 'Brasília' };
  assert.equal(rascunhoSemTipoDoConserto(rascunho), true);
  // A tela zera o tipo nesse caso (doImovel): o obrigatório do passo Dados aponta o Tipo e a cidade preenchida não o esconde.
  assert.deepEqual(obrigatoriosVaziosDoConserto({ tipo: '', cidade: 'Brasília' }), ['Tipo']);
  assert.equal(rascunhoSemTipoDoConserto({ situacao: 'ativo', tipo: 'outro', cidade: '' }), false);
  assert.equal(rascunhoSemTipoDoConserto({ situacao: 'rascunho', tipo: 'casa', cidade: '' }), false);
});

// ---------- Números por imóvel (#364, B4) ----------

test('B4: janela de 90 dias civis no fuso da conta, hoje incluído', () => {
  const agora = new Date('2026-12-19T02:00:00Z'); // ainda 18/12 em São Paulo
  assert.deepEqual(janelaNumerosImovel(agora, 'America/Sao_Paulo'), { de: '2026-09-20T03:00:00.000Z', ate: '2026-12-19T03:00:00.000Z' });
  assert.deepEqual(janelaNumerosImovel(agora, 'UTC'), { de: '2026-09-21T00:00:00.000Z', ate: '2026-12-20T00:00:00.000Z' });
  assert.equal(DIAS_NUMEROS_IMOVEL, 90);
});

test('B4: números por imóvel contam só o que é do imóvel e da janela; taxa com a contagem e a regra de poucos casos', () => {
  const j = { de: '2026-09-20T03:00:00.000Z', ate: '2026-12-19T03:00:00.000Z' };
  const dentro = '2026-12-01T12:00:00Z';
  const fora = '2026-09-01T12:00:00Z';
  const r = numerosPorImovel(
    [1, 2, 3],
    {
      sinais: [
        ...Array.from({ length: 38 }, (_, k) => ({ imovel_id: 1, tipo: k % 2 ? 'visita' : 'ficha', ocorrido_em: dentro })),
        { imovel_id: 1, tipo: 'whatsapp', ocorrido_em: dentro },
        { imovel_id: 1, tipo: 'visita', ocorrido_em: fora },
        { imovel_id: 1, tipo: 'visita', ocorrido_em: j.ate }, // o fim é aberto
        { imovel_id: 9, tipo: 'visita', ocorrido_em: dentro }, // imóvel fora da lista
        ...Array.from({ length: 6 }, () => ({ imovel_id: 2, tipo: 'ficha', ocorrido_em: dentro })),
      ],
      negocios: [
        { imovel_id: 1, pipeline: 'compra', criado_em: dentro },
        { imovel_id: 1, pipeline: 'compra', criado_em: j.de }, // o início é fechado
        { imovel_id: 1, pipeline: 'venda_captacao', criado_em: dentro },
        { imovel_id: 1, pipeline: 'compra', criado_em: fora },
        { imovel_id: 2, pipeline: 'compra', criado_em: dentro },
        { imovel_id: 2, pipeline: 'compra', criado_em: dentro },
      ],
      visitas: [
        { imovel_id: 1, quando: dentro, status: 'feita' },
        { imovel_id: 1, quando: dentro, status: 'pendente' },
        { imovel_id: 1, quando: dentro, status: 'cancelada' },
        { imovel_id: 1, quando: fora, status: 'feita' },
      ],
      propostas: [
        { imovel_id: 1, negociacao_id: 50, criado_em: dentro },
        { imovel_id: 1, negociacao_id: 50, criado_em: dentro }, // outra rodada da mesma negociação
        { imovel_id: 1, negociacao_id: 51, criado_em: fora },
        { imovel_id: 2, negociacao_id: 52, criado_em: dentro },
      ],
    },
    j,
  );
  assert.deepEqual(r.get(1), {
    visitas_ficha: 38, contatos: 2, visitas: 1, propostas: 1,
    taxa_contato: { num: 2, den: 38, pct: 5.3, forma: 'porcentagem', texto: '5,3% · 2 de 38' },
  });
  assert.deepEqual(r.get(2)!.taxa_contato, { num: 2, den: 6, pct: null, forma: 'fracao', texto: '2 de 6 · poucos casos' });
  assert.equal(r.get(2)!.propostas, 1);
  assert.deepEqual(r.get(3), {
    visitas_ficha: 0, contatos: 0, visitas: 0, propostas: 0,
    taxa_contato: { num: 0, den: 0, pct: null, forma: 'frase', texto: FRASE_SEM_VISITA_FICHA },
  });
  assert.equal(r.has(9), false);
});

/** `req.dados` que conta as leituras por tabela (a lista não pode ler uma vez por imóvel). */
function contandoLeituras(dados: any, leituras: Map<string, number>) {
  return new Proxy(dados, {
    get(alvo, chave) {
      const v = alvo[chave];
      if (typeof v !== 'function') return v;
      return (tabela: unknown, ...resto: unknown[]) => {
        if (typeof tabela === 'string' && ['listar', 'varrerTudo', 'buscar'].includes(String(chave))) leituras.set(tabela, (leituras.get(tabela) ?? 0) + 1);
        return v.call(alvo, tabela, ...resto);
      };
    },
  });
}

test('B4: tabela acima do teto dá numeros_90d null e a rota responde 200; qualquer erro de leitura sobe', async () => {
  const banco = new BancoFalso(UNICOS);
  let imId = 0;
  await comServidor(rotas, A, banco, {}, async (chamar) => {
    imId = (await chamar('POST', '/imoveis', { tipo: 'casa', cidade: 'Brasília' })).corpo.id;
    semearNumeros(banco, 100, imId, 900000);
  });
  /** Dublê do `req.dados`: `listar`, `varrerTudo` e `buscar` da tabela passam por `desvio`, que pode trocar o desfecho. */
  const com = (desvio: (verbo: string, tabela: string, op: any, original: () => Promise<any>) => Promise<any>): Ator => ({
    ...A,
    extras: {
      ...A.extras,
      dados: new Proxy(banco.dados(100), {
        get(alvo, chave) {
          const v = alvo[chave];
          if (chave !== 'listar' && chave !== 'varrerTudo') return v;
          return (t: string, op: any) => desvio(String(chave), t, op, () => v.call(alvo, t, op));
        },
      }),
    },
  });
  assert.equal(LIMITE_NUMEROS_IMOVEL, 50_000, 'a doc promete 50 mil de teto');
  // Tabela com mais linhas que o teto do código: o `total` do `listar` (a única fonte da decisão) passa dele.
  const acimaDoTeto = (tabela: string) =>
    com(async (verbo, t, op, original) => {
      const r = await original();
      return verbo === 'listar' && t === tabela && op?.por_pagina === 1 ? { ...r, total: LIMITE_NUMEROS_IMOVEL + 1 } : r;
    });
  for (const tabela of ['visitas', 'sinais_pagina']) {
    await comServidor(rotas, acimaDoTeto(tabela), banco, {}, async (chamar) => {
      const lista = await chamar('GET', '/imoveis');
      assert.equal(lista.status, 200);
      const item = lista.corpo.dados.find((i: any) => i.id === imId);
      assert.equal(item.numeros_90d, null, tabela);
      for (const campo of ['codigo', 'qualidade', 'autorizacao_vigente', 'publicavel', 'fotos_publicas', 'capa_url']) assert.ok(campo in item, `a lista segue com ${campo}`);
      const ficha = await chamar('GET', `/imoveis/${imId}`);
      assert.equal(ficha.status, 200);
      assert.equal(ficha.corpo.imovel.numeros_90d, null, tabela);
      assert.ok('midias' in ficha.corpo && ficha.corpo.imovel.codigo);
    });
  }
  // No limite exato (total == teto) ainda há número: o teto é inclusivo.
  await comServidor(
    rotas,
    com(async (verbo, t, op, original) => {
      const r = await original();
      return verbo === 'listar' && t === 'visitas' && op?.por_pagina === 1 ? { ...r, total: LIMITE_NUMEROS_IMOVEL } : r;
    }),
    banco,
    {},
    async (chamar) => {
      assert.deepEqual((await chamar('GET', `/imoveis/${imId}`)).corpo.imovel.numeros_90d, NUMEROS_SEMENTE);
    },
  );
  // Linhas que chegam entre o `total` e a varredura: a varredura traz mais que o teto, e o desfecho é `null`, não contagem.
  await comServidor(
    rotas,
    com(async (verbo, t, _op, original) => {
      const r = await original();
      return verbo === 'varrerTudo' && t === 'negocios' ? Array.from({ length: LIMITE_NUMEROS_IMOVEL + 1 }, (_, k) => ({ ...r[0], id: k })) : r;
    }),
    banco,
    {},
    async (chamar) => {
      const ficha = await chamar('GET', `/imoveis/${imId}`);
      assert.equal(ficha.status, 200);
      assert.equal(ficha.corpo.imovel.numeros_90d, null);
    },
  );
  // Qualquer erro de leitura sobe, inclusive um cuja mensagem cita "máximo" ou "maximo" (não é o teto), no `listar` ou no `varrerTudo`.
  const falhas: [string, string, string][] = [
    ['varrerTudo', 'visitas', 'varrerTudo(visitas): a tabela tem 60000 linhas, acima do maximo (50000)'],
    ['varrerTudo', 'negocios', 'valor máximo da conexão excedido'],
    ['varrerTudo', 'sinais_pagina', 'conexão perdida'],
    ['listar', 'negociacoes', 'passo máximo inválido'],
    ['listar', 'visitas', 'conexão perdida'],
  ];
  for (const [verbo, tabela, mensagem] of falhas) {
    const ator = com((v, t, op, original) => (v === verbo && t === tabela && (verbo === 'varrerTudo' || op?.por_pagina === 1) ? Promise.reject(new Error(mensagem)) : original()));
    await comServidor(rotas, ator, banco, {}, async (chamar) => {
      assert.equal((await chamar('GET', '/imoveis')).status, 500, `${verbo} ${tabela}: ${mensagem}`);
      assert.equal((await chamar('GET', `/imoveis/${imId}`)).status, 500, `${verbo} ${tabela}: ${mensagem}`);
    });
  }
});

test('B4: o fuso da conta decide pela rota se um registro perto da virada do dia entra na janela', async () => {
  const SP = 'America/Sao_Paulo';
  const KIR = 'Pacific/Kiritimati'; // UTC+14: o fim da janela cai 17 h antes do de São Paulo
  // Relógio fixo (só `Date`): a semente e a janela da rota partem do mesmo instante, em qualquer hora real.
  const agora = new Date('2026-12-19T12:00:00Z');
  try {
    mock.timers.enable({ apis: ['Date'], now: agora });
  const ate = (fuso: string) => new Date(janelaNumerosImovel(new Date(), fuso).ate);
  const [tardio, cedo] = ate(SP) > ate(KIR) ? [SP, KIR] : [KIR, SP];
  const quando = new Date(ate(tardio).getTime() - 60_000).toISOString(); // 1 min antes do fim da janela do fuso tardio
  const contar = async (fuso: string) => {
    const banco = new BancoFalso(UNICOS);
    const ator: Ator = {
      ...A,
      extras: {
        ...A.extras,
        contexto: { usuario: { id: 1, nome: 'Usuário 1', tipo: 'nao_informado', natureza: 'nao_informado', avatar_url: null }, nivelApp: 'escrita', rolesApp: ['corretor'], permissoesApps: {}, resolucao: 'escopado', contas: [100], contaEscrita: 100, fuso },
      },
    };
    return comServidor(rotas, ator, banco, {}, async (chamar) => {
      const im = (await chamar('POST', '/imoveis', { tipo: 'casa', cidade: 'Brasília' })).corpo;
      banco.linhas('sinais_pagina').push({ conta_id: 100, removido_em: null, id: 1, tipo: 'ficha', ocorrido_em: quando, evento_id: 1, imovel_id: im.id });
      return (await chamar('GET', `/imoveis/${im.id}`)).corpo.imovel.numeros_90d.visitas_ficha;
    });
  };
    assert.notEqual(ate(SP).getTime(), ate(KIR).getTime(), 'os dois fusos têm janelas diferentes no instante fixo');
    assert.equal(await contar(tardio), 1, 'dentro da janela do fuso em que o dia ainda não virou');
    assert.equal(await contar(cedo), 0, 'fora da janela do fuso em que o dia já virou');
  } finally {
    mock.timers.reset();
  }
});

/** Semente dos números por imóvel: imóvel `id` da conta, com o que cada contagem deve achar. */
function semearNumeros(banco: BancoFalso, conta: number, imovelId: number, base: number) {
  const dentro = new Date(Date.now() - 5 * 86400e3).toISOString();
  const fora = new Date(Date.now() - 120 * 86400e3).toISOString();
  const viva = { conta_id: conta, removido_em: null };
  // 12 visitas à ficha na janela (uma de WhatsApp e uma antiga não contam).
  for (let k = 0; k < 12; k++) banco.linhas('sinais_pagina').push({ ...viva, id: base + k, tipo: k < 4 ? 'visita' : 'ficha', ocorrido_em: dentro, evento_id: base + k, imovel_id: imovelId });
  banco.linhas('sinais_pagina').push({ ...viva, id: base + 20, tipo: 'whatsapp', ocorrido_em: dentro, evento_id: base + 20, imovel_id: imovelId });
  banco.linhas('sinais_pagina').push({ ...viva, id: base + 21, tipo: 'visita', ocorrido_em: fora, evento_id: base + 21, imovel_id: imovelId });
  // 2 contatos (negócios de compra na janela); captação e negócio antigo não contam.
  banco.linhas('negocios').push({ ...viva, id: base + 30, pipeline: 'compra', criado_em: dentro, imovel_id: imovelId });
  banco.linhas('negocios').push({ ...viva, id: base + 31, pipeline: 'compra', criado_em: dentro, imovel_id: imovelId });
  banco.linhas('negocios').push({ ...viva, id: base + 32, pipeline: 'venda_captacao', criado_em: dentro, imovel_id: imovelId });
  banco.linhas('negocios').push({ ...viva, id: base + 33, pipeline: 'compra', criado_em: fora, imovel_id: imovelId });
  // 1 visita feita na janela; pendente e feita antiga não contam.
  for (const [k, status, quando] of [[0, 'feita', dentro], [1, 'pendente', dentro], [2, 'feita', fora]] as const) {
    banco.linhas('atividades').push({ ...viva, id: base + 40 + k, tipo: 'visita', titulo: 'Visita', status, quando });
    banco.linhas('visitas').push({ ...viva, id: base + 50 + k, atividade_id: base + 40 + k, imovel_id: imovelId });
  }
  // 1 proposta: duas rodadas da mesma negociação na janela; a outra negociação só tem proposta antiga.
  banco.linhas('negociacoes').push({ ...viva, id: base + 60, imovel_id: imovelId, negocio_id: base + 30 });
  banco.linhas('negociacoes').push({ ...viva, id: base + 61, imovel_id: imovelId, negocio_id: base + 31 });
  for (const [k, neg, quando] of [[0, 60, dentro], [1, 60, dentro], [2, 61, fora]] as const) banco.linhas('propostas').push({ ...viva, id: base + 70 + k, negociacao_id: base + neg, rodada: k + 1, criado_em: quando });
}

const NUMEROS_SEMENTE = {
  visitas_ficha: 12, contatos: 2, visitas: 1, propostas: 1,
  taxa_contato: { num: 2, den: 12, pct: 16.7, forma: 'porcentagem', texto: '16,7% · 2 de 12' },
};

test('B4: GET /imoveis e GET /imoveis/:id trazem numeros_90d batendo com a semente; os campos de antes continuam', async () => {
  const banco = new BancoFalso(UNICOS);
  await comServidor(rotas, A, banco, {}, async (chamar) => {
    const im = (await chamar('POST', '/imoveis', { tipo: 'casa', cidade: 'Brasília' })).corpo;
    const outro = (await chamar('POST', '/imoveis', { tipo: 'apartamento', cidade: 'Brasília' })).corpo;
    semearNumeros(banco, 100, im.id, 900000);
    const lista = (await chamar('GET', '/imoveis')).corpo.dados;
    const doIm = lista.find((i: any) => i.id === im.id);
    assert.deepEqual(doIm.numeros_90d, NUMEROS_SEMENTE);
    for (const campo of ['codigo', 'qualidade', 'autorizacao_vigente', 'publicavel', 'fotos_publicas', 'capa_url']) assert.ok(campo in doIm, `a lista segue com ${campo}`);
    assert.deepEqual(lista.find((i: any) => i.id === outro.id).numeros_90d.taxa_contato.forma, 'frase', 'imóvel que nunca foi à Página: taxa em frase');
    const ficha = (await chamar('GET', `/imoveis/${im.id}`)).corpo;
    assert.deepEqual(ficha.imovel.numeros_90d, NUMEROS_SEMENTE);
    for (const campo of ['qualidade', 'midias', 'autorizacoes', 'visitas', 'negocios', 'sem_creci']) assert.ok(campo in ficha, `a ficha segue com ${campo}`);
    assert.equal(ficha.imovel.codigo, im.codigo);
  });
});

test('B4: a lista lê cada tabela dos números por uma chamada de total e uma de varredura, com 1 ou com 5 imóveis', async () => {
  const contar = async (quantos: number, semear = true) => {
    const banco = new BancoFalso(UNICOS);
    const leituras = new Map<string, number>();
    await comServidor(rotas, A, banco, {}, async (chamar) => {
      for (let k = 0; k < quantos; k++) {
        const im = (await chamar('POST', '/imoveis', { tipo: 'casa', cidade: 'Brasília' })).corpo;
        if (semear) semearNumeros(banco, 100, im.id, 900000 + k * 1000);
      }
    });
    const ator: Ator = { ...A, extras: { ...A.extras, dados: contandoLeituras(banco.dados(100), leituras) } };
    await comServidor(rotas, ator, banco, {}, async (chamar) => {
      const lista = (await chamar('GET', '/imoveis')).corpo.dados;
      assert.equal(lista.length, quantos);
      if (semear) for (const i of lista) assert.deepEqual(i.numeros_90d, NUMEROS_SEMENTE);
    });
    return Object.fromEntries(['sinais_pagina', 'negocios', 'visitas', 'atividades', 'negociacoes', 'propostas'].map((t) => [t, leituras.get(t) ?? 0]));
  };
  const um = await contar(1);
  const cinco = await contar(5);
  assert.deepEqual(cinco, um, 'o número de leituras não cresce com os imóveis');
  assert.ok(Object.values(um).every((n) => n === 2), `um listar (total) e um varrerTudo por tabela: ${JSON.stringify(um)}`);
  // Sem visita nem negociação para ligar, `atividades` e `propostas` não são lidas.
  const vazio = await contar(3, false);
  assert.equal(vazio.atividades, 0);
  assert.equal(vazio.propostas, 0);
  assert.ok(['sinais_pagina', 'negocios', 'visitas', 'negociacoes'].every((t) => (vazio as any)[t] === 2), JSON.stringify(vazio));
});
