import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rotas, rotasPublicas } from '../backend/rotas';
import {
  aoRenovarFotos, arquivosDe, EVENTO_RENOVAR, garantirRenovacao, linkGuardado, linksPara, prepararFotosPublicas, RECORRENCIA_RENOVAR, renovarLinksDaVitrine, semLinks, TTL_LINK_S,
} from '../backend/fotos-publicas';
import { BancoFalso, comServidor, type Ator } from './apoio';

// Em app segregada por conta, `arquivos.url` só cunha o link do anexo que a conta do pedido enxerga: na rota
// pública, sem conta, ele lança. Os testes antigos usavam um `arquivos` que sempre respondia, e por isso a
// página pública passou meses sem foto na instância. Aqui o visitante tem o `arquivos` como a plataforma.

const UNICOS = { contatos: ['telefone'], imoveis: ['codigo'], etapas_funil: ['pipeline+nome'], origens: ['canal+campanha'], vitrine_publica: ['tipo+chave'], paginas_corretor: ['chave'] };
const cunhados: number[] = [];
const arquivosDaConta = { url: async (arquivo: number) => (cunhados.push(arquivo), `/api/shell/arquivos/${arquivo}/download?token=t${arquivo}`) };
const naoEnxerga = () => Object.assign(new Error('Arquivo não encontrado'), { codigo: 'ARQUIVOS_NAO_ENCONTRADO', status: 404 });
const arquivosSemConta = { url: async () => { throw naoEnxerga(); } };
const A: Ator = { usuario: 1, conta: 100, papeis: ['corretor'], extras: { arquivos: arquivosDaConta } };
const VISITANTE: Ator = { usuario: 0, conta: null, papeis: [], extras: { arquivos: arquivosSemConta } };
const HOJE = new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' });
const daqui = (dias: number) => new Date(Date.now() + dias * 86400e3).toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' });
let ingressos = 0;
const shell = {
  revogarIngressoWh: async () => ({ revogado: true }),
  gerarIngressoWh: async ({ webhook }: { webhook: string }) => ({ url: `https://corretor.exemplo/api/wh/portal_corretor/wh_${webhook}_${++ingressos}`, ingresso_id: ingressos, token: 'wh_x', expira_em: null }),
};

test('arquivosDe: fotos e foto do corretor, sem repetir e sem ler o próprio mapa de links', () => {
  const conteudo = { foto: 9, fotos: [{ arquivo: 501 }, { arquivo: '502' }, { arquivo: 501 }], corretor: { foto: 7 }, itens: [{ fotos: [{ arquivo: 600 }] }], links: { 999: { url: 'x', ate: 'y' } }, preco_c: 100 };
  assert.deepEqual(arquivosDe(conteudo).sort((a, b) => a - b), [7, 9, 501, 502, 600]);
  assert.deepEqual(arquivosDe({ foto: null, fotos: [] }), []);
});

test('linkGuardado: entrega o link que ainda vale; vencido ou perto de vencer, não', () => {
  const agora = Date.parse('2026-12-15T12:00:00Z');
  const conteudo = { links: { 501: { url: '/a', ate: '2026-12-15T18:00:00Z' }, 502: { url: '/b', ate: '2026-12-15T12:01:00Z' } } };
  assert.equal(linkGuardado(conteudo, 501, agora), '/a');
  assert.equal(linkGuardado(conteudo, '501', agora), '/a');
  assert.equal(linkGuardado(conteudo, 502, agora), null, 'vence em 1 min');
  assert.equal(linkGuardado(conteudo, 503, agora), null);
  assert.equal(linkGuardado(null, 501, agora), null);
});

test('linksPara: reaproveita o que tem mais de 12 h, cunha o resto, e falha não derruba', async () => {
  const agora = Date.parse('2026-12-15T12:00:00Z');
  const pedidos: number[] = [];
  const arquivos = { url: async (id: number, ttl: number) => { pedidos.push(id); assert.equal(ttl, TTL_LINK_S); if (id === 503) throw naoEnxerga(); return `/novo/${id}`; } } as any;
  const anteriores = {
    501: { url: '/velho/501', ate: '2026-12-16T06:00:00Z' }, // 18 h: fica
    502: { url: '/velho/502', ate: '2026-12-15T20:00:00Z' }, // 8 h: renova
    503: { url: '/velho/503', ate: '2026-12-15T13:00:00Z' }, // não cunha: fica o velho enquanto vale
  };
  const links = await linksPara(arquivos, { fotos: [{ arquivo: 501 }, { arquivo: 502 }, { arquivo: 503 }, { arquivo: 504 }] }, anteriores, agora);
  assert.deepEqual(pedidos, [502, 503, 504]);
  assert.equal(links[501].url, '/velho/501');
  assert.deepEqual(links[502], { url: '/novo/502', ate: '2026-12-16T12:00:00.000Z' });
  assert.equal(links[503].url, '/velho/503');
  assert.equal(links[504].url, '/novo/504');
  assert.deepEqual(Object.keys(await linksPara(undefined, { fotos: [{ arquivo: 1 }] }, {}, agora)), [], 'sem helper, nada');
  assert.deepEqual(semLinks({ a: 1, links: {} }), { a: 1 });
});

test('visitante sem conta vê as fotos: a página, a ficha e a capa saem do link guardado ao publicar', async () => {
  const banco = new BancoFalso(UNICOS);
  let codigo = '';
  await comServidor(rotas, A, banco, shell, async (chamar) => {
    const im = (await chamar('POST', '/imoveis', { tipo: 'casa', cidade: 'Brasília', bairro: 'Lago Norte', titulo: 'Casa com piscina' })).corpo;
    codigo = im.codigo;
    await chamar('PATCH', `/imoveis/${im.id}`, { preco: 1650000 });
    const dono = (await chamar('POST', '/contatos', { nome: 'Dono de teste', telefone: '61911112222' })).corpo;
    const aut = (await chamar('POST', '/autorizacoes', { imovel_id: im.id, proprietario_id: dono.id, inicio: HOJE, fim: daqui(90), comissao_pct: '5', preco_autorizado: '1.650.000' })).corpo;
    await chamar('POST', `/imoveis/${im.id}/midias`, { upload_id: 501, tipo: 'foto', legenda: 'Sala' });
    await chamar('POST', `/imoveis/${im.id}/midias`, { upload_id: 503, tipo: 'foto', legenda: 'Piscina' });
    const doc = (await chamar('POST', `/imoveis/${im.id}/midias`, { upload_id: 502, tipo: 'documento' })).corpo;
    await chamar('PATCH', `/autorizacoes/${aut.id}`, { documento_midia_id: doc.id, situacao: 'assinada' });
    assert.equal((await chamar('PATCH', `/imoveis/${im.id}`, { situacao: 'ativo', publicado_pagina: true })).status, 200);
    const inicial = (await chamar('GET', '/pagina')).corpo;
    assert.equal((await chamar('PUT', '/pagina', { ...inicial.pagina, endereco: 'rafa-corretor', nome_exibicao: 'Rafa' })).status, 200);
    assert.equal((await chamar('POST', '/pagina/publicar')).status, 200);
  });
  const anuncio = banco.linhas('vitrine_publica').find((l) => l.tipo === 'imovel')!.dados;
  assert.deepEqual(Object.keys(anuncio.links).sort(), ['501', '503'], 'só as fotos públicas ganham link; o documento não');
  assert.ok(!JSON.stringify(banco.linhas('vitrine_publica')).includes('t502'), 'o link do documento nunca vai à vitrine');

  await comServidor(rotasPublicas, VISITANTE, banco, {}, async (chamar) => {
    const p = await chamar('GET', '/vitrine/pagina?c=rafa-corretor');
    assert.equal(p.status, 200);
    assert.equal(p.corpo.imoveis[0].capa, '/api/shell/arquivos/501/download?token=t501');
    assert.equal(p.corpo.pagina.links, undefined, 'o mapa não vai ao visitante');
    const f = await chamar('GET', `/vitrine/imovel?c=rafa-corretor&i=${codigo}`);
    assert.deepEqual(f.corpo.imovel.fotos, [
      { url: '/api/shell/arquivos/501/download?token=t501', legenda: 'Sala' },
      { url: '/api/shell/arquivos/503/download?token=t503', legenda: 'Piscina' },
    ]);
    assert.equal(f.corpo.imovel.links, undefined);
  });
});

test('renovação: o evento recorrente cunha os links que faltam ou vencem, em todas as contas, e só regrava o que mudou', async () => {
  const quase = new Date(Date.now() + 3600e3).toISOString();
  const folgado = new Date(Date.now() + 20 * 3600e3).toISOString();
  const linhas: any[] = [
    { id: 1, tipo: 'imovel', conta: 100, dados: { fotos: [{ arquivo: 10 }] } }, // vitrine anterior a esta versão
    { id: 2, tipo: 'selecao', conta: 200, dados: { itens: [{ fotos: [{ arquivo: 20 }] }], corretor: { foto: 21 }, links: { 20: { url: '/v', ate: quase } } } },
    { id: 3, tipo: 'pagina', conta: 100, dados: { foto: 30, links: { 30: { url: '/ok', ate: folgado } } } },
  ];
  const gravadas: number[] = [];
  const dados: any = {
    varrerTudo: async (tabela: string) => (assert.equal(tabela, 'vitrine_publica'), structuredClone(linhas)),
    buscar: async (_t: string, id: number) => structuredClone(linhas.find((l) => l.id === id) ?? null),
    atualizar: async (_t: string, id: number, mudar: any) => { gravadas.push(id); Object.assign(linhas.find((l) => l.id === id), mudar); },
  };
  const arquivos: any = { url: async (id: number) => `/sistema/${id}` };
  assert.equal(await renovarLinksDaVitrine(dados, arquivos), 2);
  assert.deepEqual(gravadas, [1, 2], 'a página com link folgado não é regravada');
  assert.equal(linhas[0].dados.links[10].url, '/sistema/10');
  assert.deepEqual([linhas[1].dados.links[20].url, linhas[1].dados.links[21].url], ['/sistema/20', '/sistema/21']);
  assert.equal(await renovarLinksDaVitrine(dados, undefined), 0);
});

test('renovação não regrava conteúdo antigo quando o corretor republica no meio', async () => {
  const linha: any = { id: 7, conta: 100, dados: { titulo: 'antigo', fotos: [{ arquivo: 1 }, { arquivo: 2 }] } };
  const dados: any = {
    varrerTudo: async () => [structuredClone(linha)],
    buscar: async () => structuredClone(linha),
    atualizar: async (_t: string, _id: number, mudar: any) => Object.assign(linha, mudar),
  };
  const gerados: number[] = [];
  const arquivos: any = {
    url: async (id: number) => {
      gerados.push(id);
      // Enquanto o link é gerado, o corretor tira a foto 2, troca o título e põe a foto 3.
      if (id === 2) linha.dados = { titulo: 'novo', fotos: [{ arquivo: 1 }, { arquivo: 3 }] };
      return `/s/${id}`;
    },
  };
  assert.equal(await renovarLinksDaVitrine(dados, arquivos, 100), 1);
  assert.equal(linha.dados.titulo, 'novo');
  assert.deepEqual(linha.dados.fotos, [{ arquivo: 1 }, { arquivo: 3 }]);
  assert.deepEqual(Object.keys(linha.dados.links).sort(), ['1', '3'], 'a foto tirada não volta e a nova ganha link');
  assert.deepEqual(gerados, [1, 2, 3], 'o link já gerado da foto 1 é reaproveitado');
});

test('início da app: renova já e deixa um só agendamento recorrente por conta com vitrine', async () => {
  const agendados: any[] = [];
  const ctx: any = {
    dados: { varrerTudo: async () => [{ id: 1, conta: 100, dados: {} }, { id: 2, conta: 200, dados: {} }, { id: 3, conta: 100, dados: {} }], buscar: async () => null, atualizar: async () => undefined },
    arquivos: { url: async () => '/x' },
    eventos: {
      listarAgendamentos: async ({ tipo }: { tipo: string }) => agendados.filter((a) => a.tipo === tipo).map((a) => ({ ...a, status: 'pendente' })),
      agendar: async (tipo: string, payload: unknown, opcoes: any) => (agendados.push({ tipo, payload, ...opcoes }), { id: agendados.length, executar_em: new Date() }),
    },
  };
  await prepararFotosPublicas(ctx);
  await prepararFotosPublicas(ctx);
  assert.deepEqual(agendados, [
    { tipo: EVENTO_RENOVAR, payload: {}, recorrencia: RECORRENCIA_RENOVAR, conta_id: 100 },
    { tipo: EVENTO_RENOVAR, payload: {}, recorrencia: RECORRENCIA_RENOVAR, conta_id: 200 },
  ]);
});

test('na rota do corretor a conta vem do request: o agendamento sai sem conta_id, uma vez; falha não derruba', async () => {
  const agendados: any[] = [];
  const eventos: any = {
    listarAgendamentos: async () => agendados.map((a) => ({ ...a, conta_id: 100, status: 'pendente' })),
    agendar: async (tipo: string, payload: unknown, opcoes: any) => (agendados.push({ tipo, payload, ...opcoes }), { id: 1, executar_em: new Date() }),
  };
  await garantirRenovacao(eventos, 100, false);
  await garantirRenovacao(eventos, 100, false);
  assert.deepEqual(agendados, [{ tipo: EVENTO_RENOVAR, payload: {}, recorrencia: RECORRENCIA_RENOVAR }]);
  await garantirRenovacao({ agendar: async () => { throw new Error('fora do ar'); } } as any, 100, false);
  await garantirRenovacao(undefined, 100, false);
});

test('listener: renova só a vitrine da conta do agendamento', async () => {
  const filtros: any[] = [];
  const ctx: any = { dados: { varrerTudo: async (_t: string, o: any) => (filtros.push(o.filtros), []), atualizar: async () => undefined }, arquivos: { url: async () => '/x' } };
  await aoRenovarFotos({ tipo: EVENTO_RENOVAR, payload: {}, conta_id: 100 } as any, ctx);
  await aoRenovarFotos({ tipo: EVENTO_RENOVAR, payload: {}, conta_id: null } as any, ctx);
  assert.deepEqual(filtros, [{ conta: 100 }]);
});
