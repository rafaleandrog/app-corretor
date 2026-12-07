import { test } from 'node:test';
import assert from 'node:assert/strict';
import { diaCivil, fusoUtilizavel, horaNoFuso, instanteNoDia, somarDias } from '../comum/fuso';
import { motivoDoItem } from '../comum/hoje';
import { horariosLivres } from '../comum/conversas';

// Fuso da conta nas telas (#262): com o processo (o "navegador") em Auckland e a conta em São Paulo, o chip
// da visita, as horas e os horários livres seguem a conta. Sem fuso, o comportamento antigo (o do processo).

const SP = 'America/Sao_Paulo';

function emAuckland(t: { after: (f: () => void) => void }) {
  const antes = process.env.TZ;
  process.env.TZ = 'Pacific/Auckland';
  t.after(() => {
    if (antes === undefined) delete process.env.TZ;
    else process.env.TZ = antes;
  });
}

test('#262: o chip "Visita hoje/amanhã" segue o fuso da conta, não o do processo', (t) => {
  emAuckland(t);
  // 07/12 às 20h em São Paulo = 08/12 às 12h em Auckland.
  const agora = new Date('2026-12-07T23:00:00Z');
  const visitaAmanhaEmSp = '2026-12-08T13:00:00Z'; // 08/12 10h em SP; em Auckland ainda é 09/12 02h
  assert.equal(motivoDoItem({ tipo: 'visita', quando: visitaAmanhaEmSp }, agora, SP), 'Visita amanhã');
  const visitaHojeEmSp = '2026-12-07T23:30:00Z'; // 07/12 20h30 em SP; em Auckland já é 08/12
  assert.equal(motivoDoItem({ tipo: 'visita', quando: visitaHojeEmSp }, agora, SP), 'Visita hoje');
  // Sem fuso: o do processo, como antes (em Auckland, a de 08/12 12h30 é "hoje").
  assert.equal(motivoDoItem({ tipo: 'visita', quando: visitaHojeEmSp }, agora), 'Visita hoje');
  assert.equal(motivoDoItem({ tipo: 'visita', quando: visitaAmanhaEmSp }, agora), 'Visita amanhã');
});

test('#262: hora e dia civil no fuso da conta', (t) => {
  emAuckland(t);
  assert.equal(horaNoFuso('2026-12-07T17:30:00Z', SP), '14:30');
  assert.equal(diaCivil('2026-12-08T01:00:00Z', SP), '2026-12-07');
  assert.equal(somarDias('2026-12-31', 1), '2027-01-01');
  assert.equal(instanteNoDia('2026-12-08', 9, SP).toISOString(), '2026-12-08T12:00:00.000Z');
  assert.equal(fusoUtilizavel('Fuso/Que-Nao-Existe'), undefined);
  assert.equal(fusoUtilizavel(SP), SP);
});

test('#262: os horários livres da gaveta da visita são 9h a 18h no fuso da conta', (t) => {
  emAuckland(t);
  // Segunda, 07/12, 10h em São Paulo.
  const agora = new Date('2026-12-07T13:00:00Z');
  const livres = horariosLivres([{ quando: '2026-12-07T18:00:00Z' }], agora, 1, SP); // ocupado às 15h de SP
  const hoje = livres.filter((l) => l.rotulo.startsWith('Hoje')).map((l) => l.rotulo);
  assert.deepEqual(hoje, ['Hoje · 11:00', 'Hoje · 12:00', 'Hoje · 13:00', 'Hoje · 14:00', 'Hoje · 16:00', 'Hoje · 17:00', 'Hoje · 18:00']);
  assert.equal(livres.find((l) => l.rotulo === 'Hoje · 11:00')!.iso, '2026-12-07T14:00:00.000Z');
  assert.equal(livres.find((l) => l.rotulo === 'Amanhã · 09:00')!.iso, '2026-12-08T12:00:00.000Z');
});
