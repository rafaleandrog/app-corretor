import { test } from 'node:test';
import assert from 'node:assert/strict';
import { prazoCurto } from '../comum/prazo';

// O prazo das listas e dos cartões (rodada 5, R5-13): poucas letras, no fuso da conta.

const fuso = 'America/Sao_Paulo';
// Quarta-feira, 23/12/2026, 14h em Brasília.
const agora = Date.parse('2026-12-23T17:00:00Z');
const texto = (iso: string | null, vencido?: string) => prazoCurto(iso, { agora, fuso, vencido })?.texto ?? null;

test('prazo curto: vencido, hoje, amanhã, dia da semana e data', () => {
  assert.equal(texto('2026-12-23T16:59:00Z'), 'atrasado');
  assert.equal(texto('2026-12-20T12:00:00Z', 'venceu'), 'venceu');
  assert.equal(texto('2026-12-23T21:00:00Z'), 'hoje, 18h');
  assert.equal(texto('2026-12-24T12:30:00Z'), 'amanhã, 9h30');
  assert.equal(texto('2026-12-26T13:00:00Z'), 'sáb, 10h');
  assert.equal(texto('2026-12-30T13:00:00Z'), '30 dez', 'daqui a sete dias o nome do dia confundiria com hoje');
  assert.equal(texto('2027-01-19T13:00:00Z'), '19 jan');
  assert.equal(texto('2027-12-19T13:00:00Z'), '19 dez 2027', 'longe, em outro ano, leva o ano');
  assert.deepEqual([prazoCurto('2026-12-23T21:00:00Z', { agora, fuso })?.quando, prazoCurto('2026-12-24T21:00:00Z', { agora, fuso })?.quando], ['hoje', 'depois']);
});

test('prazo curto: a virada do dia não vira hora marcada, o dia é o do fuso da conta e data ruim não tem prazo', () => {
  assert.equal(texto('2026-12-24T03:00:00Z'), 'amanhã', '0:00 em Brasília');
  assert.equal(texto('2026-12-24T02:59:00Z'), 'hoje', '23:59 em Brasília, já dia 24 em UTC');
  assert.equal(texto('2026-12-24T01:30:00Z'), 'hoje, 22h30');
  for (const v of [null, '', 'xyz']) assert.equal(texto(v), null);
});
