import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rotas, rotasPublicas, webhooks, reagir } from '../backend/rotas';
import { ehRobo, limparLimites, MAXIMO_ORIGENS_DO_LINK } from '../backend/publico';
import { campanhaLimpa, CANAL_DA_UTM, canalDaUtm, LIMITE_CAMPANHA, origemDoLink } from '../comum/pagina';
import schema from '../schema.json';
import { BancoFalso, comServidor, type Ator } from './apoio';

// Medição da Página (#292, spike S2): o wh `sinal_pagina` (visita, ficha ou toque no WhatsApp, com o tipo,
// o código do imóvel da ficha e a campanha do link, sem dado do visitante), o evento segregado `pagina_sinal`, o listener que grava uma linha por evento em `sinais_pagina` e os
// números de 30 dias na Página e no Hoje. Nada do visitante é gravado, e uma conta não lê a outra.

const UNICOS = { paginas_corretor: ['chave'], vitrine_publica: ['tipo+chave'], origens: ['canal+campanha'], contatos: ['telefone'], sinais_pagina: ['evento_id'] };
const A: Ator = { usuario: 1, conta: 100, papeis: ['corretor'] };
const B: Ator = { usuario: 2, conta: 200, papeis: ['corretor'] };
const VISITANTE: Ator = { usuario: 0, conta: null, papeis: [] };
const NAVEGADOR = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1';

let ingressos = 0;
const gerados: { webhook: string; conta: number }[] = [];
const revogados: { webhook: string; id: number }[] = [];
const shell = {
  gerarIngressoWh: async ({ webhook, contexto }: { webhook: string; contexto: { conta_id: number } }) => {
    ingressos++;
    gerados.push({ webhook, conta: contexto.conta_id });
    return { url: `https://corretor.exemplo/api/wh/portal_corretor/wh_${webhook}_${contexto.conta_id}_${ingressos}`, ingresso_id: ingressos, token: 'wh_x', expira_em: null };
  },
  revogarIngressoWh: async ({ webhook, ingresso_id }: { webhook: string; ingresso_id: number }) => {
    revogados.push({ webhook, id: ingresso_id });
    return { revogado: true };
  },
};

function sinal(conta: number | null, corpo: unknown, opcoes: { ip?: string; ua?: string | null } = {}) {
  const publicados: { tipo: string; payload: any; opcoes: any }[] = [];
  const r: { status: number; corpo: any; res: any } = { status: 200, corpo: null, res: null };
  r.res = { status: (s: number) => ((r.status = s), r.res), json: (c: unknown) => ((r.corpo = c), r.res) };
  const ip = opcoes.ip ?? '10.1.0.1';
  const req: any = {
    body: corpo,
    headers: opcoes.ua === null ? {} : { 'user-agent': opcoes.ua ?? NAVEGADOR },
    ip,
    wh: { webhook: 'sinal_pagina', modo: 'recorrente', ingresso_id: 1, contexto: conta ? { conta_id: conta } : null, contador_usos: 0, criado_por: 1 },
    eventos: { publicar: async (tipo: string, payload: any, o: any) => publicados.push({ tipo, payload, opcoes: o }) },
  };
  return Promise.resolve(webhooks.sinal_pagina(req, r.res)).then(() => ({ ...r, publicados }));
}

async function publicar(ator: Ator, banco: BancoFalso, endereco: string) {
  await comServidor(rotas, ator, banco, shell, async (chamar) => {
    const inicial = (await chamar('GET', '/pagina')).corpo;
    assert.equal((await chamar('PUT', '/pagina', { ...inicial.pagina, endereco, nome_exibicao: endereco })).status, 200);
    assert.equal((await chamar('POST', '/pagina/publicar')).status, 200);
  });
}

test('#292 sinal_pagina: visita e WhatsApp viram evento na conta do ingresso; tipo, robô, excesso e ingresso sem conta', async () => {
  limparLimites();
  const v = await sinal(100, { tipo: 'visita' });
  assert.equal(v.status, 200);
  assert.deepEqual(v.corpo, { ok: true });
  assert.deepEqual(v.publicados, [{ tipo: 'pagina_sinal', payload: { tipo: 'visita', imovel_codigo: null, fonte: null, campanha: null }, opcoes: { conta_id: 100 } }], 'só o tipo (sem imóvel nem campanha), na conta do ingresso');
  assert.deepEqual((await sinal(100, { tipo: 'whatsapp' })).publicados.map((p) => p.payload), [{ tipo: 'whatsapp', imovel_codigo: null, fonte: null, campanha: null }]);
  const ruim = await sinal(100, { tipo: 'x' });
  assert.equal(ruim.status, 422);
  assert.equal(ruim.corpo.codigo, 'DADOS_INVALIDOS');
  assert.equal(ruim.publicados.length, 0);
  assert.equal((await sinal(100, {})).status, 422);
  // Robô e prévia de link: 200 sem evento (sem pista a quem abusa).
  for (const ua of ['facebookexternalhit/1.1', 'WhatsApp/2.23.20.0', 'Googlebot/2.1', 'Mozilla/5.0 HeadlessChrome/120', 'curl/8.4.0', null, '']) {
    const r = await sinal(100, { tipo: 'visita' }, { ua, ip: '10.1.0.9' });
    assert.equal(r.status, 200, String(ua));
    assert.equal(r.publicados.length, 0, `robô não conta: ${String(ua)}`);
  }
  assert.equal(ehRobo(NAVEGADOR), false);
  // 20 por minuto por origem: o 21º responde 200 sem evento; outra origem continua contando.
  limparLimites();
  let contados = 0;
  for (let i = 0; i < 21; i++) contados += (await sinal(100, { tipo: 'visita' }, { ip: '10.2.0.1' })).publicados.length;
  assert.equal(contados, 20);
  const vigesimoSegundo = await sinal(100, { tipo: 'visita' }, { ip: '10.2.0.1' });
  assert.deepEqual([vigesimoSegundo.status, vigesimoSegundo.publicados.length], [200, 0]);
  assert.equal((await sinal(100, { tipo: 'visita' }, { ip: '10.2.0.2' })).publicados.length, 1);
  // Ingresso sem conta: 404, como os outros endereços da página.
  const semConta = await sinal(null, { tipo: 'visita' });
  assert.equal(semConta.status, 404);
  assert.equal(semConta.publicados.length, 0);
  // Byte nulo: a trava de sempre.
  assert.equal((await sinal(100, { tipo: 'visita\u0000' })).status, 422);
});

test('#292 listener: uma linha por evento, sem repetir na reentrega e sem conta não grava', async () => {
  const banco = new BancoFalso(UNICOS);
  const ctx = banco.ctxSistema([{ id: 100, nome: 'A' }, { id: 200, nome: 'B' }]);
  const evento = { id: 501, payload: { tipo: 'visita' }, conta_id: 100, criado_em: new Date('2026-12-01T13:00:00Z') };
  await reagir.pagina_sinal(evento, ctx);
  await reagir.pagina_sinal(evento, ctx);
  const linhas = banco.linhas('sinais_pagina');
  assert.equal(linhas.length, 1, 'a reentrega do mesmo evento não conta de novo');
  assert.deepEqual([linhas[0].conta_id, linhas[0].tipo, linhas[0].evento_id], [100, 'visita', 501]);
  assert.equal(new Date(linhas[0].ocorrido_em).toISOString(), '2026-12-01T13:00:00.000Z', 'a hora é a do evento');
  assert.deepEqual(Object.keys(linhas[0]).filter((k) => !['id', 'conta_id', 'criado_em', 'atualizado_em'].includes(k)).sort(), ['evento_id', 'fonte', 'imovel_id', 'ocorrido_em', 'origem_id', 'tipo'], 'nada do visitante');
  assert.deepEqual([linhas[0].imovel_id, linhas[0].origem_id, linhas[0].fonte], [null, null, null], 'sem imóvel nem campanha no evento');
  await reagir.pagina_sinal({ id: 502, payload: { tipo: 'visita' }, conta_id: null }, ctx);
  await reagir.pagina_sinal({ payload: { tipo: 'visita' }, conta_id: 100 }, ctx);
  await reagir.pagina_sinal({ id: 503, payload: { tipo: 'outro' }, conta_id: 100 }, ctx);
  assert.equal(banco.linhas('sinais_pagina').length, 1, 'sem conta, sem id ou com tipo estranho: nada');
});

test('#292 publicar gera o ingresso uma vez; atualizar liga a página antiga; despublicar revoga; a vitrine leva url_sinal', async () => {
  const banco = new BancoFalso(UNICOS);
  gerados.length = 0;
  revogados.length = 0;
  await publicar(A, banco, 'ana-medida');
  const pagina = () => banco.linhas('paginas_corretor').find((l) => l.conta_id === 100)!;
  assert.equal(gerados.filter((g) => g.webhook === 'sinal_pagina').length, 1);
  assert.deepEqual(gerados.find((g) => g.webhook === 'sinal_pagina'), { webhook: 'sinal_pagina', conta: 100 }, 'o ingresso leva a conta');
  assert.match(pagina().url_sinal, /wh_sinal_pagina_100_/);
  await comServidor(rotas, A, banco, shell, async (chamar) => {
    assert.equal((await chamar('POST', '/pagina/publicar')).status, 200);
    assert.equal((await chamar('POST', '/pagina/atualizar')).status, 200);
  });
  assert.equal(gerados.filter((g) => g.webhook === 'sinal_pagina').length, 1, 'republicar e atualizar reaproveitam');
  await comServidor(rotasPublicas, VISITANTE, banco, {}, async (chamar) => {
    assert.equal((await chamar('GET', '/vitrine/pagina?c=ana-medida')).corpo.pagina.url_sinal, pagina().url_sinal);
  });
  // Página no ar antes da medição (sem url_sinal): "Atualizar agora" liga.
  const id = pagina().ingresso_sinal_id;
  Object.assign(pagina(), { url_sinal: null, ingresso_sinal_id: null });
  await comServidor(rotas, A, banco, shell, async (chamar) => {
    assert.equal((await chamar('GET', '/pagina')).corpo.numeros.visitas_30d, null, 'página antiga: medição desligada');
    assert.equal((await chamar('POST', '/pagina/atualizar')).status, 200);
    assert.equal(typeof (await chamar('GET', '/pagina')).corpo.numeros.visitas_30d, 'number', 'ligada depois de Atualizar agora');
  });
  assert.equal(gerados.filter((g) => g.webhook === 'sinal_pagina').length, 2);
  await comServidor(rotasPublicas, VISITANTE, banco, {}, async (chamar) => {
    assert.ok((await chamar('GET', '/vitrine/pagina?c=ana-medida')).corpo.pagina.url_sinal, 'a vitrine já leva o endereço novo');
  });
  const novo = pagina().ingresso_sinal_id;
  assert.notEqual(novo, id);
  await comServidor(rotas, A, banco, shell, async (chamar) => {
    assert.equal((await chamar('POST', '/pagina/despublicar')).status, 200);
  });
  assert.ok(revogados.some((r) => r.webhook === 'sinal_pagina' && r.id === novo), 'despublicar revoga o ingresso da medição');
  assert.deepEqual([pagina().url_sinal, pagina().ingresso_sinal_id], [null, null]);
});

test('#292 números de 30 dias na Página e no Hoje; zero é zero; conta A × conta B', async () => {
  const banco = new BancoFalso(UNICOS);
  const dias = (n: number) => new Date(Date.now() - n * 86400e3).toISOString();
  // Sem página publicada: medição desligada na Página e nada no Hoje.
  await comServidor(rotas, A, banco, shell, async (chamar) => {
    assert.deepEqual((await chamar('GET', '/pagina')).corpo.numeros, { visitas_30d: null, cliques_whatsapp_30d: null, contatos_30d: 0, medindo_desde: null });
    assert.equal((await chamar('GET', '/inicio')).corpo.pagina_30d, null);
  });
  await publicar(A, banco, 'ana-numeros');
  await comServidor(rotas, A, banco, shell, async (chamar) => {
    assert.deepEqual((await chamar('GET', '/pagina')).corpo.numeros, { visitas_30d: 0, cliques_whatsapp_30d: 0, contatos_30d: 0, medindo_desde: null }, 'ligada e sem sinal: zero');
    assert.deepEqual((await chamar('GET', '/inicio')).corpo.pagina_30d, { visitas: 0, cliques_whatsapp: 0, contatos: 0 });
  });
  // A semente: 3 visitas e 1 clique nos últimos 30 dias, e 2 visitas com 31 dias. B tem os dele.
  const ctx = banco.ctxSistema([{ id: 100, nome: 'A' }, { id: 200, nome: 'B' }]);
  let ev = 1000;
  const grava = (conta: number, tipo: string, quando: string) => reagir.pagina_sinal({ id: ++ev, payload: { tipo }, conta_id: conta, criado_em: quando }, ctx);
  for (const d of [1, 5, 29]) await grava(100, 'visita', dias(d));
  await grava(100, 'whatsapp', dias(2));
  await grava(100, 'visita', dias(31));
  await grava(100, 'visita', dias(31));
  for (let i = 0; i < 7; i++) await grava(200, 'visita', dias(1));
  await grava(200, 'whatsapp', dias(1));
  await publicar(B, banco, 'bruno-numeros');
  await comServidor(rotas, A, banco, shell, async (chamar) => {
    await chamar('POST', '/contatos', { nome: 'Veio da Página', telefone: '61922223333', origem_canal: 'pagina' });
    const n = (await chamar('GET', '/pagina')).corpo.numeros;
    assert.deepEqual([n.visitas_30d, n.cliques_whatsapp_30d, n.contatos_30d], [3, 1, 1]);
    assert.ok(n.medindo_desde < dias(30) && n.medindo_desde > dias(32), `medindo desde o primeiro sinal (${n.medindo_desde})`);
    assert.deepEqual((await chamar('GET', '/inicio')).corpo.pagina_30d, { visitas: 3, cliques_whatsapp: 1, contatos: 1 }, 'o Hoje lê os mesmos números');
  });
  await comServidor(rotas, B, banco, shell, async (chamar) => {
    const n = (await chamar('GET', '/pagina')).corpo.numeros;
    assert.deepEqual([n.visitas_30d, n.cliques_whatsapp_30d, n.contatos_30d], [7, 1, 0], 'B não vê os sinais de A');
    assert.deepEqual((await chamar('GET', '/inicio')).corpo.pagina_30d, { visitas: 7, cliques_whatsapp: 1, contatos: 0 });
  });
  // A tabela é segregada: lida pelo `req.dados` de B, nenhuma linha de A aparece.
  const deB = (await banco.dados(200).listar('sinais_pagina', { por_pagina: 100 })).dados;
  assert.equal(deB.length, 8);
  assert.ok(deB.every((l: any) => l.conta_id === 200));
  // Cliente e operação não leem os números.
  await comServidor(rotas, { usuario: 9, conta: 100, papeis: ['cliente'] }, banco, shell, async (chamar) => {
    assert.equal((await chamar('GET', '/pagina')).status, 403);
  });
});

// ---------- #363 (B3): visita por imóvel e campanha no link ----------

test('#363 campanha: limpeza, mapa de utm_source para a fonte e atalho o', () => {
  assert.equal(campanhaLimpa('  apto-asa-norte '), 'apto-asa-norte');
  assert.equal(campanhaLimpa('<script>alert(1)</script>'), 'alert 1');
  assert.equal(campanhaLimpa('"><img src=x onerror=alert(1)>verão'), 'verão');
  assert.equal(campanhaLimpa('a'.repeat(500))!.length, LIMITE_CAMPANHA);
  assert.equal(campanhaLimpa('<>'), null);
  assert.equal(campanhaLimpa(42), null);
  assert.equal(canalDaUtm('Instagram'), 'instagram');
  assert.equal(canalDaUtm('ig'), 'instagram');
  assert.equal(canalDaUtm('fb'), 'facebook');
  assert.equal(canalDaUtm('Zap Imoveis'), 'portal');
  assert.equal(canalDaUtm('newsletter'), 'outro', 'desconhecido cai em outro, sem canal novo');
  assert.equal(canalDaUtm(undefined), 'pagina');
  const opcoes = (schema as any).tabelas.origens.colunas.canal.opcoes as string[];
  for (const c of new Set(Object.values(CANAL_DA_UTM))) assert.ok(opcoes.includes(c), `canal ${c} existe em origens`);
  assert.equal(origemDoLink({}), null, 'sem utm nem o: como hoje');
  assert.deepEqual(origemDoLink({ o: 'apto' }), { fonte: null, campanha: 'apto' });
  assert.deepEqual(origemDoLink({ o: 'atalho', utm_campaign: 'oficial', utm_source: 'instagram' }), { fonte: 'instagram', campanha: 'oficial' }, 'utm_campaign vale sobre o');
  assert.deepEqual(origemDoLink({ utm_source: 'tiktok' }), { fonte: 'tiktok', campanha: null });
  const fontes = (schema as any).tabelas.sinais_pagina.colunas.fonte.opcoes as string[];
  for (const c of new Set(Object.values(CANAL_DA_UTM))) assert.ok(fontes.includes(c), `fonte ${c} cabe em sinais_pagina.fonte`);
});

test('#363 sinal_pagina leva imóvel e campanha já cortados; sem campanha, nulos', async () => {
  limparLimites();
  const r = await sinal(100, { tipo: 'visita', imovel_codigo: 'IM-0088', utm_source: 'instagram', utm_medium: 'estudio', utm_campaign: '<b>apto-asa-norte</b>' });
  assert.deepEqual(r.publicados[0].payload, { tipo: 'visita', imovel_codigo: 'IM-0088', fonte: 'instagram', campanha: 'apto-asa-norte' }, 'a tag sai inteira');
  const s = await sinal(100, { tipo: 'whatsapp' });
  assert.deepEqual(s.publicados[0].payload, { tipo: 'whatsapp', imovel_codigo: null, fonte: null, campanha: null });
  // `ficha` (a ficha aberta depois da visita do dia) só com imóvel.
  assert.equal((await sinal(100, { tipo: 'ficha' })).status, 422);
  assert.deepEqual((await sinal(100, { tipo: 'ficha', imovel_codigo: 'IM-0088' })).publicados[0].payload, { tipo: 'ficha', imovel_codigo: 'IM-0088', fonte: null, campanha: null });
});

test('#363 listener: imóvel da conta, origem por campanha reaproveitada, reentrega e teto de origens', async () => {
  const banco = new BancoFalso(UNICOS);
  const ctx = banco.ctxSistema([{ id: 100, nome: 'A' }, { id: 200, nome: 'B' }]);
  const imA = await banco.dados(100).criar('imoveis', { codigo: 'IM-0088', titulo: 'Apto' });
  await banco.dados(200).criar('imoveis', { codigo: 'IM-0099', titulo: 'Casa de B' });
  const p = { tipo: 'visita', imovel_codigo: 'IM-0088', fonte: 'instagram', campanha: 'apto-asa-norte' };
  await reagir.pagina_sinal({ id: 701, payload: p, conta_id: 100 }, ctx);
  await reagir.pagina_sinal({ id: 701, payload: p, conta_id: 100 }, ctx);
  await reagir.pagina_sinal({ id: 702, payload: p, conta_id: 100 }, ctx);
  const linhas = banco.linhas('sinais_pagina');
  assert.equal(linhas.length, 2, 'reentrega não conta de novo');
  assert.ok(linhas.every((l) => l.imovel_id === imA.id));
  const origens = banco.linhas('origens');
  assert.equal(origens.length, 1, 'a mesma campanha reaproveita a origem');
  assert.deepEqual([origens[0].conta_id, origens[0].canal, origens[0].campanha], [100, 'pagina', 'apto-asa-norte'], 'canal da Página; a fonte fica à parte');
  assert.ok(linhas.every((l) => l.origem_id === origens[0].id && l.fonte === 'instagram'));
  // Fonte fora do vocabulário não grava.
  await reagir.pagina_sinal({ id: 706, payload: { ...p, fonte: '<x>' }, conta_id: 100 }, ctx);
  assert.equal(banco.linhas('sinais_pagina').find((l) => l.evento_id === 706)!.fonte, null);
  // Só fonte, sem campanha: sem origem, com a fonte.
  await reagir.pagina_sinal({ id: 707, payload: { tipo: 'visita', fonte: 'tiktok', campanha: null }, conta_id: 100 }, ctx);
  const so = banco.linhas('sinais_pagina').find((l) => l.evento_id === 707)!;
  assert.deepEqual([so.origem_id, so.fonte], [null, 'tiktok']);
  // `ficha` de imóvel que não é da conta não grava; do imóvel da conta, grava com o imóvel.
  await reagir.pagina_sinal({ id: 708, payload: { tipo: 'ficha', imovel_codigo: 'IM-0099' }, conta_id: 100 }, ctx);
  assert.equal(banco.linhas('sinais_pagina').filter((l) => l.evento_id === 708).length, 0);
  await reagir.pagina_sinal({ id: 709, payload: { tipo: 'ficha', imovel_codigo: 'IM-0088' }, conta_id: 100 }, ctx);
  assert.equal(banco.linhas('sinais_pagina').find((l) => l.evento_id === 709)!.imovel_id, imA.id);
  // Código de imóvel de outra conta: grava o sinal sem imóvel.
  await reagir.pagina_sinal({ id: 703, payload: { ...p, imovel_codigo: 'IM-0099' }, conta_id: 100 }, ctx);
  assert.equal(banco.linhas('sinais_pagina').find((l) => l.evento_id === 703)!.imovel_id, null);
  // Sem campanha: sem origem, como hoje.
  await reagir.pagina_sinal({ id: 704, payload: { tipo: 'visita', imovel_codigo: null, fonte: null, campanha: null }, conta_id: 100 }, ctx);
  assert.equal(banco.linhas('sinais_pagina').find((l) => l.evento_id === 704)!.origem_id, null);
  // Conta no teto de origens: campanha nova não cria linha; o sinal conta sem origem.
  for (let i = banco.linhas('origens').length; i < MAXIMO_ORIGENS_DO_LINK; i++) await banco.dados(100).criar('origens', { canal: 'outro', campanha: `c${i}` });
  await reagir.pagina_sinal({ id: 705, payload: { ...p, campanha: 'nova-demais' }, conta_id: 100 }, ctx);
  assert.equal(banco.linhas('origens').filter((o) => o.campanha === 'nova-demais').length, 0);
  assert.equal(banco.linhas('sinais_pagina').find((l) => l.evento_id === 705)!.origem_id, null);
});

test('#363 listener: imóvel removido com o mesmo código não liga; o ativo liga', async () => {
  const banco = new BancoFalso(UNICOS);
  const ctx = banco.ctxSistema([{ id: 100, nome: 'A' }]);
  const dados = banco.dados(100);
  const velho = await dados.criar('imoveis', { codigo: 'IM-0500', titulo: 'Removido' });
  await dados.remover('imoveis', velho.id);
  await reagir.pagina_sinal({ id: 801, payload: { tipo: 'visita', imovel_codigo: 'IM-0500', fonte: null, campanha: null }, conta_id: 100 }, ctx);
  assert.equal(banco.linhas('sinais_pagina').find((l) => l.evento_id === 801)!.imovel_id, null, 'só removido: sem imóvel');
  const ativo = await dados.criar('imoveis', { codigo: 'IM-0500', titulo: 'Ativo' });
  await reagir.pagina_sinal({ id: 802, payload: { tipo: 'visita', imovel_codigo: 'IM-0500', fonte: null, campanha: null }, conta_id: 100 }, ctx);
  assert.equal(banco.linhas('sinais_pagina').find((l) => l.evento_id === 802)!.imovel_id, ativo.id, 'removido e ativo: liga ao ativo');
});

test('#363 lead com campanha: o formulário leva fonte e campanha; contato e negócio novos herdam a origem da Página com a campanha', async () => {
  limparLimites();
  const banco = new BancoFalso({ ...UNICOS, etapas_funil: ['pipeline+nome'] });
  const ctx = banco.ctxSistema([{ id: 100, nome: 'A' }]);
  await banco.dados(100).criar('perfis_corretor', { usuario_id: 1, ativo: true });
  const publicados: any[] = [];
  const res: any = { status: () => res, json: () => res };
  await webhooks.formulario_lead({
    body: { nome: 'Fernanda', telefone: '+5561999990000', consentimento: true, imovel_codigo: 'IM-0088', utm_source: 'instagram', utm_medium: 'estudio', o: 'atalho', utm_campaign: 'apto-asa-norte' },
    headers: {}, ip: '10.3.0.1', wh: { contexto: { conta_id: 100 }, criado_por: 1 }, eventos: { publicar: async (tipo: string, payload: any) => publicados.push({ tipo, payload }) },
  } as any, res);
  assert.equal(publicados[0].payload.fonte, 'instagram');
  assert.equal(publicados[0].payload.campanha, 'apto-asa-norte');
  await reagir.lead_recebido({ id: 801, payload: publicados[0].payload, conta_id: 100 }, ctx);
  const origem = banco.linhas('origens').find((o) => o.campanha === 'apto-asa-norte')!;
  assert.equal(origem.canal, 'pagina', 'a porta de entrada segue sendo a Página (decisão do B3)');
  const dadosDe = (a: any) => (typeof a.dados === 'string' ? JSON.parse(a.dados) : (a.dados ?? {}));
  const pedido = banco.linhas('linha_do_tempo').map(dadosDe).find((d) => d.fonte);
  assert.deepEqual([pedido?.fonte, pedido?.campanha], ['instagram', 'apto-asa-norte'], 'a fonte fica à parte, no pedido');
  assert.equal(banco.linhas('contatos')[0].origem_id, origem.id);
  assert.equal(banco.linhas('negocios')[0].origem_id, origem.id);
  // Sem campanha: a origem da página, como hoje.
  await reagir.lead_recebido({ id: 802, payload: { nome: 'Gil', telefone: '+5561988880000', origem: 'pagina', fonte: null, campanha: null }, conta_id: 100 }, ctx);
  const gil = banco.linhas('contatos').find((c) => c.nome === 'Gil')!;
  const daPagina = banco.linhas('origens').find((o) => o.id === gil.origem_id)!;
  assert.deepEqual([daPagina.canal, daPagina.campanha ?? null], ['pagina', null]);
});

test('#363 origem da Página sem campanha: com mais de 200 origens `pagina` na conta, o lead novo é criado (o `maximo` do varrerTudo lança, não corta)', async () => {
  limparLimites();
  const banco = new BancoFalso({ ...UNICOS, etapas_funil: ['pipeline+nome'] });
  const ctx = banco.ctxSistema([{ id: 100, nome: 'A' }]);
  await banco.dados(100).criar('perfis_corretor', { usuario_id: 1, ativo: true });
  for (let i = 0; i < 250; i++) await banco.dados(100).criar('origens', { canal: 'pagina', campanha: `camp-${i}` });
  await reagir.lead_recebido({ id: 810, payload: { nome: 'Hugo', telefone: '+5561966660000', origem: 'pagina', fonte: null, campanha: null }, conta_id: 100 }, ctx);
  const hugo = banco.linhas('contatos').find((c) => c.nome === 'Hugo')!;
  assert.ok(hugo, 'o contato foi criado');
  const daPagina = banco.linhas('origens').find((o) => o.id === hugo.origem_id)!;
  assert.deepEqual([daPagina.canal, daPagina.campanha ?? null], ['pagina', null], 'origem Página sem campanha');
  // O segundo lead sem campanha reaproveita a mesma origem.
  await reagir.lead_recebido({ id: 811, payload: { nome: 'Ivo', telefone: '+5561966660001', origem: 'pagina', fonte: null, campanha: null }, conta_id: 100 }, ctx);
  assert.equal(banco.linhas('contatos').find((c) => c.nome === 'Ivo')!.origem_id, hugo.origem_id);
  assert.equal(banco.linhas('origens').length, 251);
});

test('#363 decisão do B3: lead com utm_source=instagram segue no canal Página (numerador e Contatos 30 dias); página → ficha na mesma aba conta uma visita', async () => {
  limparLimites();
  const banco = new BancoFalso({ ...UNICOS, etapas_funil: ['pipeline+nome'] });
  const ctx = banco.ctxSistema([{ id: 100, nome: 'A' }]);
  await banco.dados(100).criar('perfis_corretor', { usuario_id: 1, ativo: true });
  await publicar(A, banco, 'ana-b3');
  const imovel = await banco.dados(100).criar('imoveis', { codigo: 'IM-0301', titulo: 'Apto' });
  // Dois leads do anúncio no Instagram: só a fonte, e fonte com campanha.
  let ev = 3000;
  const lead = async (corpo: Record<string, unknown>) => {
    const publicados: any[] = [];
    const res: any = { status: () => res, json: () => res };
    await webhooks.formulario_lead({
      body: { consentimento: true, ...corpo }, headers: {}, ip: `10.4.0.${ev % 200}`, wh: { contexto: { conta_id: 100 }, criado_por: 1 },
      eventos: { publicar: async (tipo: string, payload: any) => publicados.push({ tipo, payload }) },
    } as any, res);
    await reagir.lead_recebido({ id: ++ev, payload: publicados[0].payload, conta_id: 100 }, ctx);
  };
  await lead({ nome: 'Iara', telefone: '+5561977770001', utm_source: 'instagram' });
  await lead({ nome: 'Joel', telefone: '+5561977770002', utm_source: 'instagram', utm_campaign: 'apto-asa-norte', imovel_codigo: 'IM-0301' });
  const canais = banco.linhas('contatos').map((c) => banco.linhas('origens').find((o) => o.id === c.origem_id)!.canal);
  assert.deepEqual(canais, ['pagina', 'pagina'], 'a fonte do anúncio não troca o canal da origem');
  // A mesma aba: abre a página (visita, com a fonte) e depois a ficha (`ficha`, só nos números por imóvel).
  // O que a página manda é o que `contarVisita` decide; aqui, o que o servidor faz com isso.
  for (const corpo of [{ tipo: 'visita', utm_source: 'instagram' }, { tipo: 'ficha', imovel_codigo: 'IM-0301', utm_source: 'instagram' }]) {
    const r = await sinal(100, corpo, { ip: '10.4.1.1' });
    for (const pub of r.publicados) await reagir.pagina_sinal({ id: ++ev, payload: pub.payload, conta_id: 100 }, ctx);
  }
  const sinais = banco.linhas('sinais_pagina');
  assert.deepEqual(sinais.map((l) => [l.tipo, l.imovel_id, l.fonte]), [['visita', null, 'instagram'], ['ficha', imovel.id, 'instagram']]);
  await comServidor(rotas, A, banco, shell, async (chamar) => {
    const n = (await chamar('GET', '/pagina')).corpo.numeros;
    assert.deepEqual([n.visitas_30d, n.contatos_30d], [1, 2], 'página → ficha: uma visita; os dois leads do Instagram contam em Contatos (30 dias)');
    const c = (await chamar('GET', '/numeros?dias=30')).corpo.conversao;
    assert.deepEqual([c.taxas.anuncio_contato.num, c.taxas.anuncio_contato.den], [2, 1], 'numerador: os dois leads da Página; denominador: uma visita');
    assert.equal(c.funil[0].contagem, 1, 'o primeiro passo do funil é a visita da aba, uma só');
  });
});
