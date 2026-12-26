import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rotas } from '../backend/rotas';
import { BancoFalso, comServidor, type Ator } from './apoio';

// Corridas da publicação da Página (#496): a intercalação é forçada com esperas nas chamadas ao shell
// e aos arquivos, entre a leitura e a gravação da vitrine.

const UNICOS = { vitrine_publica: ['tipo+chave'], paginas_corretor: ['chave'], imoveis: ['codigo'], contatos: ['telefone'] };
const espera = (ms: number) => new Promise((ok) => setTimeout(ok, ms));
const HOJE = new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' });
const DEPOIS = new Date(Date.now() + 90 * 86400e3).toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' });

interface Atrasos { gerar: number; revogar: number; arquivo: number }

function ambiente(atrasos: Atrasos) {
  let n = 0;
  const gerados: number[] = [];
  const revogados = new Set<number>();
  const shell = {
    gerarIngressoWh: async ({ webhook }: { webhook: string }) => {
      await espera(atrasos.gerar);
      const id = ++n;
      gerados.push(id);
      return { url: `https://corretor.exemplo/api/wh/portal_corretor/${webhook}_${id}`, ingresso_id: id, token: 'wh_x', expira_em: null };
    },
    revogarIngressoWh: async ({ ingresso_id }: { ingresso_id: number }) => {
      await espera(atrasos.revogar);
      revogados.add(ingresso_id);
      return { revogado: true };
    },
  };
  // Segura só o próximo link deste arquivo, até o teste soltar.
  const segurar: { arquivo: number; ate: Promise<void> | null; chegou: () => void } = { arquivo: 0, ate: null, chegou: () => {} };
  const arquivos = {
    url: async (arquivo: number) => {
      if (segurar.ate && arquivo === segurar.arquivo) {
        const ate = segurar.ate;
        segurar.ate = null;
        segurar.chegou();
        await ate;
      }
      await espera(atrasos.arquivo);
      return `/arquivo/${arquivo}`;
    },
  };
  const ator = (usuario: number, conta: number): Ator => ({ usuario, conta, papeis: ['corretor'], extras: { arquivos } });
  return { shell, gerados, revogados, segurar, A: ator(1, 100), B: ator(2, 200) };
}

type Chamar = (m: string, c: string, b?: unknown) => Promise<{ status: number; corpo: any }>;

/** Página salva (fora do ar) com um imóvel publicável com foto. */
async function preparar(chamar: Chamar, endereco: string) {
  const im = (await chamar('POST', '/imoveis', { tipo: 'apartamento', cidade: 'Brasília', titulo: 'Apto' })).corpo;
  await chamar('PATCH', `/imoveis/${im.id}`, { preco: 850000 });
  const dono = (await chamar('POST', '/contatos', { nome: 'Dona', telefone: '61911110001' })).corpo;
  const aut = (await chamar('POST', '/autorizacoes', { imovel_id: im.id, proprietario_id: dono.id, inicio: HOJE, fim: DEPOIS, comissao_pct: '5', preco_autorizado: '850.000' })).corpo;
  await chamar('POST', `/imoveis/${im.id}/midias`, { upload_id: 501, tipo: 'foto' });
  const doc = (await chamar('POST', `/imoveis/${im.id}/midias`, { upload_id: 502, tipo: 'documento' })).corpo;
  await chamar('PATCH', `/autorizacoes/${aut.id}`, { documento_midia_id: doc.id, situacao: 'assinada' });
  assert.equal((await chamar('PATCH', `/imoveis/${im.id}`, { situacao: 'ativo', publicado_pagina: true })).status, 200);
  const p = (await chamar('GET', '/pagina')).corpo.pagina;
  assert.equal((await chamar('PUT', '/pagina', { ...p, endereco })).status, 200);
}

const pagina = (banco: BancoFalso, conta: number) => banco.linhas('paginas_corretor').find((l) => l.conta_id === conta)!;
const vitrine = (banco: BancoFalso, conta: number) => banco.linhas('vitrine_publica').filter((l) => l.conta === conta).map((l) => l.tipo).sort();

test('duas publicações ao mesmo tempo na mesma conta: a Página fica no ar e ninguém ouve "endereço em uso"', async () => {
  const atrasos = { gerar: 0, revogar: 0, arquivo: 0 };
  const amb = ambiente(atrasos);
  const banco = new BancoFalso(UNICOS);
  await comServidor(rotas, amb.A, banco, amb.shell, async (chamar) => {
    await preparar(chamar, 'joao-corretor');
    Object.assign(atrasos, { gerar: 5, arquivo: 20 });
    const rs = await Promise.all([chamar('POST', '/pagina/publicar'), chamar('POST', '/pagina/publicar')]);
    assert.deepEqual(rs.map((r) => [r.status, r.corpo.codigo]), [[200, undefined], [200, undefined]]);
  });
  const p = pagina(banco, 100);
  assert.ok(p.publicada_em, 'a página está no ar');
  assert.deepEqual(vitrine(banco, 100), ['imovel', 'pagina']);
  // Nenhum endereço de entrada sobra gerado e esquecido (ficaria valendo depois de tirar do ar).
  assert.deepEqual(amb.gerados.sort(), [p.ingresso_formulario_id, p.ingresso_clique_id, p.ingresso_sinal_id].sort());
});

test('dois "Atualizar agora" ao mesmo tempo, com a vitrine sem as linhas: os dois gravam', async () => {
  const atrasos = { gerar: 0, revogar: 0, arquivo: 0 };
  const amb = ambiente(atrasos);
  const banco = new BancoFalso(UNICOS);
  await comServidor(rotas, amb.A, banco, amb.shell, async (chamar) => {
    await preparar(chamar, 'joao-corretor');
    await chamar('POST', '/pagina/publicar');
    banco.linhas('vitrine_publica').length = 0;
    atrasos.arquivo = 20;
    const rs = await Promise.all([chamar('POST', '/pagina/atualizar'), chamar('POST', '/pagina/atualizar')]);
    assert.deepEqual(rs.map((r) => r.status), [200, 200]);
  });
  assert.deepEqual(vitrine(banco, 100), ['imovel', 'pagina']);
});

test('duas contas publicam o mesmo endereço ao mesmo tempo: uma publica, a outra recebe 409', async () => {
  const atrasos = { gerar: 0, revogar: 0, arquivo: 0 };
  const amb = ambiente(atrasos);
  const banco = new BancoFalso(UNICOS);
  await comServidor(rotas, amb.A, banco, amb.shell, (chamar) => preparar(chamar, 'mesmo-endereco'));
  await comServidor(rotas, amb.B, banco, amb.shell, (chamar) => preparar(chamar, 'mesmo-endereco'));
  Object.assign(atrasos, { gerar: 5, arquivo: 20 });
  const [a, b] = await Promise.all(
    [amb.A, amb.B].map((ator) => comServidor(rotas, ator, banco, amb.shell, (chamar) => chamar('POST', '/pagina/publicar'))),
  );
  assert.deepEqual([a.status, b.status].sort(), [200, 409]);
  const [ganhou, perdeu] = a.status === 200 ? [100, 200] : [200, 100];
  const recusado = (a.status === 409 ? a : b).corpo;
  assert.equal(recusado.codigo, 'ENDERECO_EM_USO');
  // As duas passaram pela conferência antes de gravar: quem decide é o único da vitrine.
  assert.match(JSON.stringify(recusado), /acabou de ser escolhido/);
  assert.ok(pagina(banco, ganhou).publicada_em, 'quem publicou segue no ar');
  assert.deepEqual(vitrine(banco, ganhou), ['imovel', 'pagina']);
  assert.equal(pagina(banco, perdeu).publicada_em, null);
  assert.deepEqual(vitrine(banco, perdeu), []);
});

// A vitrine compara a linha inteira da página, não só o endereço: quem leu os endereços de entrada
// antigos e gravou por último escreve de novo.
test('publicação lenta atravessada por tirar do ar e publicar: a vitrine fica com os endereços de entrada atuais', async () => {
  const atrasos = { gerar: 0, revogar: 0, arquivo: 0 };
  const amb = ambiente(atrasos);
  const banco = new BancoFalso(UNICOS);
  await comServidor(rotas, amb.A, banco, amb.shell, async (chamar) => {
    await preparar(chamar, 'joao-corretor');
    // A foto do corretor (Ajustes › Marca) tem o link cunhado depois de a página ser lida e antes de a
    // linha da página entrar na vitrine: é onde a primeira publicação fica parada.
    await banco.dados(100).criar('marca_arquivos', { tipo: 'foto', arquivo: 900 });
    let soltar = () => {};
    const parada = new Promise<void>((ok) => (amb.segurar.chegou = ok));
    Object.assign(amb.segurar, { arquivo: 900, ate: new Promise<void>((ok) => (soltar = ok)) });
    const lenta = chamar('POST', '/pagina/publicar');
    await parada;
    assert.equal((await chamar('POST', '/pagina/despublicar')).status, 200);
    assert.equal((await chamar('POST', '/pagina/publicar')).status, 200);
    soltar();
    assert.equal((await lenta).status, 200);
  });
  const p = pagina(banco, 100);
  const v = banco.linhas('vitrine_publica').find((l) => l.conta === 100 && l.tipo === 'pagina')!.dados;
  assert.deepEqual([v.url_formulario, v.url_clique, v.url_sinal], [p.url_formulario, p.url_clique, p.url_sinal]);
  for (const url of [v.url_formulario, v.url_clique, v.url_sinal]) {
    assert.ok(!amb.revogados.has(Number(String(url).split('_').pop())), `endereço revogado na vitrine: ${url}`);
  }
});

// As revogações não voltam com a transação: a falha no Atendente não pode devolver ao ar a página cujos
// endereços de entrada já morreram.
test('tirar do ar com falha ao revogar o Atendente: erro, mas a página fica fora do ar e publica de novo com endereços novos', async () => {
  const amb = ambiente({ gerar: 0, revogar: 0, arquivo: 0 });
  const banco = new BancoFalso(UNICOS);
  let falhas = 1;
  const shell = {
    ...amb.shell,
    revogarIngressoWh: async (a: { webhook: string; ingresso_id: number }) => {
      if (a.webhook === 'atendente_site' && falhas-- > 0) throw new Error('plataforma fora');
      return amb.shell.revogarIngressoWh(a);
    },
  };
  const atendente = () => banco.linhas('atendente_site').find((l) => l.conta_id === 100)!;
  const ids = () => ['ingresso_formulario_id', 'ingresso_clique_id', 'ingresso_sinal_id'].map((c) => pagina(banco, 100)[c]);
  const urls = () => ['url_formulario', 'url_clique', 'url_sinal'].map((c) => pagina(banco, 100)[c]);
  await comServidor(rotas, amb.A, banco, shell, async (chamar) => {
    await preparar(chamar, 'joao-corretor');
    assert.equal((await chamar('POST', '/pagina/publicar')).status, 200);
    await banco.dados(100).criar('atendente_site', { chave: 'conta', ingresso_id: 900, url: 'https://corretor.exemplo/api/wh/portal_corretor/atendente_site_900', perguntas: [] });
    const antigos = ids();

    assert.equal((await chamar('POST', '/pagina/despublicar')).status, 500);
    assert.deepEqual([...amb.revogados].sort(), [...antigos].sort(), 'os três da página foram revogados');
    assert.equal(pagina(banco, 100).publicada_em, null, 'a página fica fora do ar');
    assert.deepEqual([...ids(), ...urls()], [null, null, null, null, null, null], 'sem endereço de entrada');
    assert.deepEqual(vitrine(banco, 100), [], 'vitrine vazia');
    assert.equal(atendente().ingresso_id, 900, 'o Atendente guarda o ingresso para a nova tentativa');

    // A trava foi solta: a publicação seguinte passa, com três endereços novos.
    assert.equal((await chamar('POST', '/pagina/publicar')).status, 200);
    assert.ok(pagina(banco, 100).publicada_em);
    assert.ok(urls().every(Boolean));
    for (const id of ids()) assert.ok(id && !antigos.includes(id) && !amb.revogados.has(id), `endereço revogado reaproveitado: ${id}`);
    assert.deepEqual(vitrine(banco, 100), ['imovel', 'pagina']);

    assert.equal((await chamar('POST', '/pagina/despublicar')).status, 200);
    assert.ok(amb.revogados.has(900), 'a nova tentativa revoga o Atendente');
    assert.deepEqual([atendente().ingresso_id, atendente().url], [null, null]);
  });
});

// Publicar e tirar do ar juntos: qualquer que seja a ordem, a página, a vitrine e os endereços de
// entrada concordam. Cada caso atrasa um lado diferente, partindo da página no ar ou fora dele.
for (const noAr of [false, true]) {
  for (const [primeiro, atrasoDoSegundo] of [['publicar', 0], ['publicar', 10], ['publicar', 40], ['despublicar', 0], ['despublicar', 10], ['despublicar', 40]] as const) {
    for (const [nome, lentos] of [['shell lento', { gerar: 25, revogar: 25, arquivo: 1 }], ['fotos lentas', { gerar: 1, revogar: 1, arquivo: 60 }]] as const) {
      test(`publicar e tirar do ar juntos (${noAr ? 'no ar' : 'fora do ar'}; ${primeiro} antes, ${atrasoDoSegundo} ms; ${nome})`, async () => {
        const atrasos = { gerar: 0, revogar: 0, arquivo: 0 };
        const amb = ambiente(atrasos);
        const banco = new BancoFalso(UNICOS);
        await comServidor(rotas, amb.A, banco, amb.shell, async (chamar) => {
          await preparar(chamar, 'joao-corretor');
          if (noAr) {
            await chamar('POST', '/pagina/publicar');
            // Os links das fotos são cunhados de novo, para a publicação ter onde demorar.
            for (const l of banco.linhas('vitrine_publica')) delete l.dados.links;
          }
          Object.assign(atrasos, lentos);
          const segundo = primeiro === 'publicar' ? 'despublicar' : 'publicar';
          const um = chamar('POST', `/pagina/${primeiro}`);
          await espera(atrasoDoSegundo);
          const rs = await Promise.all([um, chamar('POST', `/pagina/${segundo}`)]);
          assert.deepEqual(rs.map((r) => r.status), [200, 200]);
        });
        const p = pagina(banco, 100);
        const urls = [p.url_formulario, p.url_clique, p.url_sinal];
        if (p.publicada_em) {
          assert.deepEqual(vitrine(banco, 100), ['imovel', 'pagina'], 'no ar: a vitrine tem a página e o imóvel');
          assert.ok(urls.every(Boolean), 'no ar: com os três endereços de entrada');
          for (const id of [p.ingresso_formulario_id, p.ingresso_clique_id, p.ingresso_sinal_id]) assert.ok(!amb.revogados.has(id), 'e nenhum revogado');
        } else {
          assert.deepEqual(vitrine(banco, 100), [], 'fora do ar: vitrine vazia');
          assert.deepEqual(urls.filter(Boolean), [], 'fora do ar: sem endereço de entrada');
          assert.deepEqual(amb.gerados.filter((id) => !amb.revogados.has(id)), [], 'e todos os gerados revogados');
        }
      });
    }
  }
}
