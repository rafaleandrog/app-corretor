import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rotas } from '../backend/rotas';
import { FRASE_POUCAS_VISITAS, fraseDosHorarios, mapaDeHorarios, SEM_FONTE, TETO_VISITAS_MAPA } from '../comum/pagina';
import { BancoFalso, comServidor, type Ator } from './apoio';

// Números da Página por período (#451, R5-N2): `GET /pagina/numeros?dias=7|30|90`.

const A: Ator = { usuario: 1, conta: 100, papeis: ['corretor'] };
const B: Ator = { usuario: 2, conta: 200, papeis: ['corretor'] };
const SP = 'America/Sao_Paulo';
const haDias = (n: number) => new Date(Date.now() - n * 86400e3).toISOString();

let evento = 0;
function sinal(banco: BancoFalso, conta: number, tipo: string, ocorrido_em: string, fonte: string | null = null) {
  banco.linhas('sinais_pagina').push({ id: 10000 + ++evento, conta_id: conta, tipo, ocorrido_em, evento_id: evento, imovel_id: null, origem_id: null, fonte });
}

function comPagina(banco: BancoFalso, conta: number, medindo = true) {
  banco.linhas('paginas_corretor').push({ id: conta, conta_id: conta, chave: 'conta', url_sinal: medindo ? 'https://x/wh' : null });
}

const ler = async (ator: Ator, banco: BancoFalso, consulta = '') =>
  comServidor(rotas, ator, banco, {}, (chamar) => chamar('GET', `/pagina/numeros${consulta}`));

const soma = (m: number[][]) => m.flat().reduce((s, n) => s + n, 0);

test('#451 visita às 23h30 de sábado no fuso da conta cai em sábado; madrugada fica fora da grade', () => {
  // 2026-12-20T02:30Z é sábado 19/12 às 23h30 em São Paulo (domingo em UTC).
  const m = mapaDeHorarios(['2026-12-20T02:30:00.000Z', '2026-12-20T08:00:00.000Z', '2026-12-20T09:00:00.000Z', '2026-12-21T03:00:00.000Z'], SP, false);
  assert.deepEqual(m.linhas, ['seg', 'ter', 'qua', 'qui', 'sex', 'sab', 'dom']);
  assert.deepEqual(m.colunas, ['6h', '9h', '12h', '15h', '18h', '21h']);
  assert.equal(m.matriz[5][5], 1, 'sábado, 21h às 24h');
  assert.equal(m.matriz[6][0], 1, 'domingo, 6h em ponto');
  assert.equal(soma(m.matriz), 2, '5h e meia-noite de domingo ficam fora');
  assert.equal(m.total, 4, 'mas entram no total');
});

test('#451 frase: trinta visitas no mapa; os dois dias na ordem da semana e a faixa mais forte', () => {
  const m = Array.from({ length: 7 }, () => [0, 0, 0, 0, 0, 0]);
  m[3][4] = 20; // quinta, 18h
  m[1][4] = 9; // terça
  assert.equal(fraseDosHorarios(m), FRASE_POUCAS_VISITAS);
  m[5][0] = 1;
  assert.equal(fraseDosHorarios(m), 'Suas visitas se concentram em terça e quinta, das 18h às 21h.');
});

test('#451 frase: a faixa é a mais forte dentro dos dias citados, não na semana inteira', () => {
  const m = Array.from({ length: 7 }, (_, d) => (d === 1 || d === 3 ? [0, 20, 0, 0, 0, 0] : [0, 0, 0, 0, 15, 0]));
  assert.equal(fraseDosHorarios(m), 'Suas visitas se concentram em terça e quinta, das 9h às 12h.');
  const um = Array.from({ length: 7 }, (_, d) => [0, 0, 0, 0, d === 3 ? 30 : 0, 0]);
  assert.equal(fraseDosHorarios(um), 'Suas visitas se concentram em quinta, das 18h às 21h.');
});

test('#451 a rota usa o fuso do contexto da requisição', async () => {
  const banco = new BancoFalso();
  comPagina(banco, 100);
  // Anteontem às 02h30 UTC: 11h30 do mesmo dia em Tóquio; 23h30 da véspera em São Paulo.
  const instante = new Date(Date.now() - 2 * 86400e3);
  instante.setUTCHours(2, 30, 0, 0);
  sinal(banco, 100, 'visita', instante.toISOString());
  const contexto = { usuario: { id: A.usuario }, rolesApp: A.papeis, resolucao: 'escopado', contas: [100], contaEscrita: 100, fuso: 'Asia/Tokyo' };
  const r = (await ler({ ...A, extras: { contexto } }, banco, '?dias=7')).corpo;
  assert.equal(r.fuso, 'Asia/Tokyo');
  assert.equal(r.horarios.matriz[(instante.getUTCDay() + 6) % 7][1], 1, 'no dia UTC, das 9h às 12h');
});

test('#451 períodos: 7, 30 e 90 dias; sem dias ou outro valor, 30; fontes só de visitas', async () => {
  const banco = new BancoFalso();
  comPagina(banco, 100);
  sinal(banco, 100, 'visita', haDias(1), 'instagram');
  sinal(banco, 100, 'visita', haDias(2), 'instagram');
  sinal(banco, 100, 'visita', haDias(20));
  sinal(banco, 100, 'visita', haDias(60), 'facebook');
  sinal(banco, 100, 'whatsapp', haDias(3), 'tiktok');
  sinal(banco, 100, 'ficha', haDias(3));
  const sete = (await ler(A, banco, '?dias=7')).corpo;
  assert.deepEqual([sete.dias, sete.fuso, sete.visitas, sete.cliques_whatsapp, sete.contatos], [7, SP, 2, 1, 0]);
  assert.deepEqual(sete.fontes, [{ fonte: 'instagram', visitas: 2 }]);
  assert.deepEqual([sete.horarios.total, sete.horarios.truncado, sete.horarios.frase], [2, false, FRASE_POUCAS_VISITAS]);
  const noventa = (await ler(A, banco, '?dias=90')).corpo;
  assert.equal(noventa.visitas, 4);
  assert.deepEqual(noventa.fontes, [{ fonte: 'instagram', visitas: 2 }, { fonte: SEM_FONTE, visitas: 1 }, { fonte: 'facebook', visitas: 1 }].sort((x, y) => y.visitas - x.visitas || x.fonte.localeCompare(y.fonte)));
  assert.equal(noventa.medindo_desde, banco.linhas('sinais_pagina').map((l) => l.ocorrido_em).sort()[0]);
  for (const consulta of ['', '?dias=15', '?dias=abc', '?dias=30']) {
    const r = (await ler(A, banco, consulta)).corpo;
    assert.deepEqual([r.dias, r.visitas], [30, 3], consulta);
  }
});

test('#451 período sem visita: zeros medidos; sem medição ligada: null, nunca zero', async () => {
  const banco = new BancoFalso();
  comPagina(banco, 100);
  comPagina(banco, 200, false);
  sinal(banco, 100, 'visita', haDias(40));
  const semVisita = (await ler(A, banco, '?dias=7')).corpo;
  assert.deepEqual([semVisita.visitas, semVisita.cliques_whatsapp, semVisita.horarios.total, soma(semVisita.horarios.matriz)], [0, 0, 0, 0]);
  assert.equal(semVisita.horarios.frase, FRASE_POUCAS_VISITAS);
  assert.deepEqual(semVisita.fontes, []);
  const desligada = (await ler(B, banco)).corpo;
  assert.deepEqual([desligada.visitas, desligada.cliques_whatsapp, desligada.medindo_desde, desligada.horarios, desligada.fontes], [null, null, null, null, []]);
});

test('#451 teto: o mapa e as fontes usam as 20.000 visitas mais recentes; a contagem continua real', async () => {
  const banco = new BancoFalso();
  comPagina(banco, 100);
  for (let i = 0; i < TETO_VISITAS_MAPA; i++) sinal(banco, 100, 'visita', haDias(1));
  for (let i = 0; i < 5; i++) sinal(banco, 100, 'visita', haDias(10), 'placa');
  const r = (await ler(A, banco)).corpo;
  assert.equal(r.visitas, TETO_VISITAS_MAPA + 5);
  assert.deepEqual([r.horarios.total, r.horarios.truncado], [TETO_VISITAS_MAPA, true]);
  assert.deepEqual(r.fontes, [{ fonte: SEM_FONTE, visitas: TETO_VISITAS_MAPA }], 'as antigas ficam de fora');
});

test('#451 dias=30 bate com GET /pagina; isolamento e papel', async () => {
  const banco = new BancoFalso();
  comPagina(banco, 100);
  comPagina(banco, 200);
  banco.linhas('origens').push({ id: 1, conta_id: 100, canal: 'pagina' }, { id: 2, conta_id: 200, canal: 'pagina' });
  banco.linhas('contatos').push(
    { id: 1, conta_id: 100, origem_id: 1, criado_em: haDias(2) },
    { id: 2, conta_id: 100, origem_id: 1, criado_em: haDias(45) },
    { id: 3, conta_id: 200, origem_id: 2, criado_em: haDias(2) },
  );
  for (let i = 0; i < 3; i++) sinal(banco, 100, 'visita', haDias(i + 1));
  sinal(banco, 100, 'visita', haDias(31));
  sinal(banco, 100, 'whatsapp', haDias(4));
  for (let i = 0; i < 7; i++) sinal(banco, 200, 'visita', haDias(1), 'portal');
  await comServidor(rotas, A, banco, {}, async (chamar) => {
    const n = (await chamar('GET', '/pagina')).corpo.numeros;
    const r = (await chamar('GET', '/pagina/numeros?dias=30')).corpo;
    assert.deepEqual([r.visitas, r.cliques_whatsapp, r.contatos, r.medindo_desde], [n.visitas_30d, n.cliques_whatsapp_30d, n.contatos_30d, n.medindo_desde]);
    assert.deepEqual([r.visitas, r.cliques_whatsapp, r.contatos], [3, 1, 1]);
    assert.deepEqual(r.fontes, [{ fonte: SEM_FONTE, visitas: 3 }]);
    assert.equal((await chamar('GET', '/pagina/numeros?dias=90')).corpo.contatos, 2);
  });
  const deB = (await ler(B, banco)).corpo;
  assert.deepEqual([deB.visitas, deB.cliques_whatsapp, deB.contatos], [7, 0, 1]);
  assert.equal((await ler({ usuario: 3, conta: 100, papeis: ['negociador'] }, banco)).status, 403);
});
