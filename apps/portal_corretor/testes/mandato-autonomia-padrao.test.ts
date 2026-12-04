import { test } from 'node:test';
import assert from 'node:assert/strict';
import { autonomiaComPadraoDaConta } from '../frontend/telas/mandato';
import { errosDoFormularioMandato } from '../comum/negociacao';

// Autonomia do mandato NOVO diante do padrão da conta (#296): tela, rota e docs concordam. "Faz sozinho"
// só vale com a autorização do proprietário; a escolha do corretor prevalece sobre o padrão.

const AUT = { tipo: 'mensagem' as const, arquivo_id: null, data: '2026-12-01' };
const ctx = (o: Partial<{ novo: boolean; padrao: string | null; escolhida: boolean }> = {}) => ({ novo: true, padrao: 'faz_sozinho', escolhida: false, ...o });

test('(a) conta em faz_sozinho, sem autorização: o mandato novo abre em "Pergunta antes"', () => {
  assert.equal(autonomiaComPadraoDaConta({ autonomia: 'pergunta_antes', autorizacao: null }, ctx()), 'pergunta_antes');
});

test('(b) com a autorização registrada, a autonomia passa ao padrão da conta', () => {
  assert.equal(autonomiaComPadraoDaConta({ autonomia: 'pergunta_antes', autorizacao: AUT }, ctx()), 'faz_sozinho');
});

test('(c) a escolha do corretor prevalece, inclusive com leitura atrasada ou autorização registrada depois', () => {
  assert.equal(autonomiaComPadraoDaConta({ autonomia: 'sugere', autorizacao: AUT }, ctx({ escolhida: true })), 'sugere');
  assert.equal(autonomiaComPadraoDaConta({ autonomia: 'pergunta_antes', autorizacao: AUT }, ctx({ escolhida: true })), 'pergunta_antes');
  // Escolheu "Só sugere" antes de a leitura chegar: o padrão não a sobrescreve.
  assert.equal(autonomiaComPadraoDaConta({ autonomia: 'sugere', autorizacao: AUT }, ctx({ escolhida: false })), 'sugere');
});

test('(d) conta em pergunta_antes, leitura que falhou (padrao nulo) ou mandato existente: nada muda', () => {
  assert.equal(autonomiaComPadraoDaConta({ autonomia: 'pergunta_antes', autorizacao: AUT }, ctx({ padrao: 'pergunta_antes' })), 'pergunta_antes');
  assert.equal(autonomiaComPadraoDaConta({ autonomia: 'pergunta_antes', autorizacao: AUT }, ctx({ padrao: null })), 'pergunta_antes');
  assert.equal(autonomiaComPadraoDaConta({ autonomia: 'pergunta_antes', autorizacao: AUT }, ctx({ novo: false })), 'pergunta_antes');
});

test('o formulário que abre no mandato novo (conta em faz_sozinho, sem autorização) é válido quanto à autonomia', () => {
  const f: any = {
    pedido: '1.450.000', alvo: '1.400.000', recuo: '1.360.000', batna: '', concessoes: [], passo_pct: '40', rodadas: '4',
    validade: '2099-12-31', validade_cp: '48', autonomia: 'pergunta_antes', autorizacao: null,
  };
  f.autonomia = autonomiaComPadraoDaConta(f, ctx());
  assert.deepEqual(errosDoFormularioMandato(f).filter((e: string) => /autoriza|sozinho/i.test(e)), []);
});
