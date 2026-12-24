import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { ABAS_INICIO, APELIDOS_INICIO, ROTA_AGENDA } from '../comum/funil';
import { TELAS_APP, telaBase } from '../comum/assistente';
import { redirecionar, resolverEndereco } from '../frontend/enderecos';

const manifesto = JSON.parse(readFileSync(resolve(process.cwd(), 'manifesto.json'), 'utf8'));
const indice = readFileSync(resolve(process.cwd(), 'frontend/index.ts'), 'utf8');

test('Início: Hoje é a primeira aba; depois, Tarefas e agenda', () => {
  assert.deepEqual(ABAS_INICIO.map((a) => [a.id, a.label]), [['hoje', 'Hoje'], ['tarefas', 'Tarefas e agenda']]);
});

test('/agenda é apelido de Hoje na aba Tarefas e agenda (D-82)', () => {
  assert.equal(APELIDOS_INICIO['/agenda'], 'tarefas');
  assert.ok(ABAS_INICIO.some((a) => a.id === APELIDOS_INICIO['/agenda']));
  // A rota abre a mesma tela de Hoje, não a tela Agenda antiga.
  assert.deepEqual(resolverEndereco('/agenda'), { chave: 'hoje' });
  assert.doesNotMatch(indice, /<pc-tela-agenda>/);
  // O Assistente segue apontando `/agenda`, agora com o nome da aba.
  assert.equal(telaBase('/agenda'), '/agenda');
  assert.equal(TELAS_APP['/agenda'].nome, 'Início › Agenda');
});

test('lembrete de visita abre o Início na aba Tarefas e agenda', () => {
  assert.equal(ROTA_AGENDA, '?aba=agenda');
  assert.equal(manifesto.eventos.lembrete_visita.rota, ROTA_AGENDA);
  // A rota do evento está no manifesto e não muda: o app a leva para a aba nova ao chegar.
  assert.equal(redirecionar('/', ROTA_AGENDA), '/?aba=tarefas');
});
