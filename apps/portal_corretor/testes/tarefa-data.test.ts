import { test } from 'node:test';
import assert from 'node:assert/strict';
import { instanteEscolhido, passouDasDezoito, quandoCurto, quandoDaTarefa } from '../comum/tarefa';

// A data das tarefas (rodada 5, plano § 5.3), no fuso da conta: hoje às 18h; passadas as 18h, amanhã às 9h.
const SP = 'America/Sao_Paulo';
const TOQUIO = 'Asia/Tokyo';

test('"Hoje" é às 18h no fuso da conta; das 18h em diante, amanhã às 9h; "Amanhã" é sempre às 9h', () => {
  const casos: [string, string, string, string][] = [
    // agora, fuso, hoje →, amanhã →
    ['2026-12-23T13:00:00Z', SP, '2026-12-23T21:00:00.000Z', '2026-12-24T12:00:00.000Z'],
    ['2026-12-23T20:59:59Z', SP, '2026-12-23T21:00:00.000Z', '2026-12-24T12:00:00.000Z'],
    ['2026-12-23T21:00:00Z', SP, '2026-12-24T12:00:00.000Z', '2026-12-24T12:00:00.000Z'],
    // 22h30 em São Paulo já é outro dia em UTC: o dia é o da conta.
    ['2026-12-24T01:30:00Z', SP, '2026-12-24T12:00:00.000Z', '2026-12-24T12:00:00.000Z'],
    ['2026-12-31T22:00:00Z', SP, '2027-01-01T12:00:00.000Z', '2027-01-01T12:00:00.000Z'],
    // No mesmo instante, em Tóquio já são 22h.
    ['2026-12-23T13:00:00Z', TOQUIO, '2026-12-24T00:00:00.000Z', '2026-12-24T00:00:00.000Z'],
  ];
  for (const [agora, fuso, hoje, amanha] of casos) {
    const a = new Date(agora);
    assert.equal(quandoDaTarefa('hoje', a, fuso).toISOString(), hoje, `${agora} ${fuso} hoje`);
    assert.equal(quandoDaTarefa('amanha', a, fuso).toISOString(), amanha, `${agora} ${fuso} amanhã`);
    assert.equal(passouDasDezoito(a, fuso), hoje === amanha, `${agora} ${fuso}`);
  }
});

test('dia e hora escolhidos viram o instante no fuso da conta; incompleto ou inválido é null', () => {
  assert.equal(instanteEscolhido('2026-12-26', '15:30', SP)?.toISOString(), '2026-12-26T18:30:00.000Z');
  assert.equal(instanteEscolhido('2026-12-26', '09:00', TOQUIO)?.toISOString(), '2026-12-26T00:00:00.000Z');
  for (const [dia, hora] of [['', '09:00'], ['2026-12-26', ''], ['2026-12-26', '25:00'], ['2026-12-26', '10:70'], ['26/12', '10:00']]) assert.equal(instanteEscolhido(dia, hora, SP), null, `${dia} ${hora}`);
});

test('o aviso diz para quando ficou', () => {
  const agora = new Date('2026-12-23T22:00:00Z');
  assert.equal(quandoCurto(quandoDaTarefa('hoje', agora, SP), agora, SP), 'amanhã, 9h');
  assert.equal(quandoCurto(new Date('2026-12-23T22:30:00Z'), agora, SP), 'hoje, 19h30');
  assert.equal(quandoCurto(new Date('2026-12-26T18:00:00Z'), agora, SP), '26/12, 15h');
});
