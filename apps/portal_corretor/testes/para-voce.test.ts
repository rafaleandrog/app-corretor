import { test } from 'node:test';
import assert from 'node:assert/strict';
import { acaoPrincipal, botaoDesfazer, confirmacaoDesfazer, ehDecisao, fraseDoAviso, fraseDeEstado, horaDoRegistro, itemPedido, quandoComDia, quemFez, REVOGAR_LINK_EM_BREVE, VERBO_FEITO, ASSUNTO_DO_VERBO } from '../comum/para-voce';
import { TIPOS_ACAO } from '../comum/envelope';
import { resolverEndereco } from '../frontend/enderecos';

// Para você (I4, #383): as regras puras da tela.

const futuro = new Date(Date.now() + 3600_000).toISOString();
const passado = new Date(Date.now() - 3600_000).toISOString();

test('Desfazer: botão em cadastrar e lembrar dentro da janela; enviar diz que Revogar link ainda não está disponível; nunca em responder e negociar', () => {
  assert.equal(botaoDesfazer({ verbo: 'cadastrar', desfazer: { tipo: 'desfazer', ate: futuro } }).rotulo, 'Desfazer');
  assert.equal(botaoDesfazer({ verbo: 'lembrar', desfazer: { tipo: 'desfazer', ate: futuro } }).rotulo, 'Desfazer');
  // A rota de desfazer recusa `revogar_link` (409; etapa 2 do B8): sem botão que sempre falha.
  assert.deepEqual(botaoDesfazer({ verbo: 'enviar', desfazer: { tipo: 'revogar_link', ate: null } }), { rotulo: null, texto: REVOGAR_LINK_EM_BREVE });
  // Mesmo que a rota mandasse o botão, a tela não o mostra em responder e negociar.
  assert.equal(botaoDesfazer({ verbo: 'responder', desfazer: { tipo: 'desfazer', ate: futuro } }).rotulo, null);
  assert.equal(botaoDesfazer({ verbo: 'negociar', desfazer: { tipo: 'desfazer', ate: null } }).rotulo, null);
  // Fora da janela, ou sem tipo: o texto no lugar.
  assert.deepEqual(botaoDesfazer({ verbo: 'cadastrar', desfazer: { tipo: 'desfazer', ate: passado } }), { rotulo: null, texto: null });
  assert.deepEqual(botaoDesfazer({ verbo: 'registrar', desfazer: { tipo: null, ate: null, texto: 'feita às 08:00' } }), { rotulo: null, texto: 'feita às 08:00' });
});

test('Confirmação do Desfazer diz o que acontece', () => {
  assert.match(confirmacaoDesfazer({ verbo: 'cadastrar', titulo: 'Cliente novo: Ana' }).mensagem, /lixeira/);
  assert.match(confirmacaoDesfazer({ verbo: 'lembrar', titulo: 'Lembrete: Ana' }).mensagem, /cancelado/);
});

test('Ação principal: Responder com texto pronto; Negociador abre a negociação (a contraproposta não sai por Para você)', () => {
  assert.deepEqual(acaoPrincipal({ agente: 'mensageiro', verbo: 'responder', acoes: ['ver_e_enviar', 'escrever_eu'], refs: { contato_id: 3 } }), { tipo: 'enviar', rotulo: 'Responder' });
  assert.deepEqual(acaoPrincipal({ agente: 'negociador', verbo: 'negociar', acoes: ['escrever_eu'], refs: { contato_id: 3, negociacao_id: 9 } }), { tipo: 'negociacao', rotulo: 'Abrir a negociação', negociacao_id: 9 });
  assert.deepEqual(acaoPrincipal({ agente: 'app', verbo: 'agendar', acoes: ['escrever_eu'], refs: { contato_id: 3 } }), { tipo: 'ficha', rotulo: 'Combinar a visita', contato_id: 3 });
  assert.equal(acaoPrincipal({ agente: 'app', verbo: 'responder', acoes: ['escrever_eu'], refs: {} }), null);
});

test('Aviso do Início: as contagens reais, sem aviso quando não há nada', () => {
  assert.equal(fraseDoAviso(2, 5), '2 decisões esperam você. Os agentes resolveram outras 5 hoje.');
  assert.equal(fraseDoAviso(1, 1), '1 decisão espera você. Os agentes resolveram outra 1 hoje.');
  assert.equal(fraseDoAviso(3, 0), '3 decisões esperam você.');
  assert.equal(fraseDoAviso(0, 4), 'Os agentes resolveram 4 coisas hoje.');
  assert.equal(fraseDoAviso(0, 0), null);
  assert.equal(fraseDoAviso(null, null), null);
});

test('?item= da notificação: só id positivo; o cartão avulso é decisão quando traz acoes', () => {
  assert.equal(itemPedido('12'), 12);
  for (const v of [null, '', '0', '-3', '1.5', 'abc']) assert.equal(itemPedido(v), null, String(v));
  assert.equal(ehDecisao({ acoes: ['descartar'] } as never), true);
  assert.equal(ehDecisao({ desfazer: { tipo: null, ate: null } } as never), false);
});

test('Todo verbo tem rótulo; /para-voce abre a tela e não está no menu', () => {
  for (const v of TIPOS_ACAO) {
    assert.ok(VERBO_FEITO[v], `feito: ${v}`);
    assert.ok(ASSUNTO_DO_VERBO[v], `assunto: ${v}`);
  }
  assert.equal(resolverEndereco('/para-voce').chave, 'para_voce');
});

test('Cabeçalho, quem fez e as horas no fuso da conta', () => {
  assert.equal(fraseDeEstado(4, 11), '4 esperam sua decisão. Os agentes resolveram 11 sozinhos hoje.');
  assert.equal(fraseDeEstado(1, 1), '1 espera sua decisão. Os agentes resolveram 1 sozinho hoje.');
  assert.equal(fraseDeEstado(0, 0), 'Nada espera sua decisão agora.');
  assert.equal(quemFez('mensageiro'), 'Mensageiro');
  assert.equal(quemFez('app'), 'Rotina');
  const fuso = 'America/Sao_Paulo';
  const agora = Date.parse('2026-12-24T15:00:00Z');
  assert.equal(horaDoRegistro('2026-12-24T11:12:00Z', fuso, agora), '08:12');
  assert.equal(horaDoRegistro('2026-12-24T01:00:00Z', fuso, agora), 'ontem, 22:00');
  assert.equal(quandoComDia('2026-12-25T12:00:00Z', fuso, agora), 'amanhã, 09:00');
  assert.equal(horaDoRegistro(undefined, fuso, agora), '');
  assert.equal(horaDoRegistro('x', fuso, agora), '');
});
