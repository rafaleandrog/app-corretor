import { test } from 'node:test';
import assert from 'node:assert/strict';
import { quemFez, textoDoRegistro } from '../frontend/telas/ficha-contato-pecas';

// Ficha do cliente (#458), sem Chromium: quem fez cada registro da atividade, com o `tipo`, o `autor_papel` e os
// `dados` como o backend grava, e a linha de uma seleção.

const ctx = { cliente: 'Ana Souza', eu: 1, atividades: [] };
const quem = (l: Record<string, unknown>) => quemFez(l, ctx);

test('o registro do Porteiro sai com o nome e o ícone dele; o do Mensageiro, com os do Mensageiro', () => {
  // `agentes-servico.ts`: o Porteiro grava como `sistema`, com o id do usuário de serviço.
  assert.deepEqual(quem({ tipo: 'agente.registro', autor_papel: 'sistema', autor_id: 9, autor_nome: 'Serviço' }), { nome: 'Porteiro', icone: 'fa-solid fa-door-open' });
  assert.deepEqual(quem({ tipo: 'agente.registro', autor_papel: 'mensageiro', autor_id: null }), { nome: 'Mensageiro', icone: 'fa-solid fa-paper-plane' });
});

test('formulário com nome diferente do cadastro não é da pessoa do cadastro', () => {
  const lead = { tipo: 'lead.recebido', autor_papel: 'sistema', autor_id: null };
  assert.deepEqual(quem({ ...lead, dados: { nome_diverge: true, nome_enviado: 'Carlos Lima' } }), { nome: 'Carlos Lima', icone: null });
  assert.equal(quem({ ...lead, dados: { nome_diverge: true, nome_enviado: null } }).nome, 'Formulário da página');
  assert.equal(quem({ ...lead, dados: { nome_diverge: false, nome_enviado: 'ana souza' } }).nome, 'Ana Souza');
  assert.equal(quem(lead).nome, 'Ana Souza');
});

test('corretor, outra pessoa da conta, cliente e sistema', () => {
  assert.equal(quem({ tipo: 'contato.nota', autor_papel: 'corretor', autor_id: 1 }).nome, 'Você');
  assert.equal(quem({ tipo: 'contato.nota', autor_papel: 'corretor', autor_id: 2, autor_nome: 'Nina' }).nome, 'Nina');
  for (const tipo of ['envio.aberto', 'selecao.reacao', 'portal.mensagem', 'portal.tarefa_feita', 'portal.proposta_nova', 'portal.proposta_aceite', 'portal.remarcar']) {
    assert.equal(quem({ tipo, autor_papel: 'sistema' }).nome, 'Ana Souza', tipo);
  }
  assert.equal(quem({ tipo: 'negocio.etapa_mudou', autor_papel: 'sistema' }).nome, 'App');
});

test('pedido de remarcar pelo portal: a Atividade diz que é remarcação e de qual visita, com a frase inteira', () => {
  // `aoReceberAcaoCliente` (backend/publico.ts): o resumo leva a frase cortada em 200, e `dados.texto`, a inteira.
  const comeco = 'Pediu para remarcar a visita de 05/12/2026, 10:00';
  const pedido = (texto: string | null) => ({ tipo: 'portal.remarcar', resumo: `${comeco}${texto ? `: ${texto.slice(0, 200)}` : ''}`, dados: { atividade_id: 7, texto } });
  assert.equal(textoDoRegistro(pedido('Pode ser sábado?')), `${comeco}: Pode ser sábado?`);
  const longa = `Motivo: ${'viagem a trabalho '.repeat(20)}fim`;
  assert.equal(textoDoRegistro(pedido(longa)), `${comeco}: ${longa}`);
  assert.equal(textoDoRegistro(pedido(null)), comeco);
  // Nos outros, `dados.texto` já é o texto todo.
  assert.equal(textoDoRegistro({ tipo: 'contato.nota', resumo: 'Ligou…', dados: { texto: 'Ligou e pediu fotos' } }), 'Ligou e pediu fotos');
  assert.equal(textoDoRegistro({ tipo: 'portal.mensagem', resumo: 'Mensagem pelo portal: Oi', dados: { texto: 'Oi' } }), 'Oi');
  assert.equal(textoDoRegistro({ tipo: 'contato.criado', resumo: 'Contato cadastrado' }), 'Contato cadastrado');
});

test('a linha da seleção diz todos os imóveis, com a reação dos que têm', async () => {
  const g = globalThis as any;
  g.window ??= { matchMedia: () => ({ matches: false, addEventListener() {} }), innerWidth: 1289, location: { origin: '' } };
  g.urbiVerso ??= { usuario: () => ({ id: 1 }), conta: () => null };
  const { PcSelecoesCliente } = await import('../frontend/telas/selecoes-cliente');
  const el = new PcSelecoesCliente() as any;
  /** O texto de um template do lit: os pedaços fixos e os valores, na ordem. */
  const texto = (v: any): string =>
    v?.strings ? v.strings.map((s: string, i: number) => s + texto(v.values[i])).join('') : Array.isArray(v) ? v.map(texto).join('') : typeof v === 'string' || typeof v === 'number' ? String(v) : '';
  const linha = (itens: Record<string, unknown>[]) => texto(el.selecao({ titulo: 'Imóveis para você', enviada_em: '2026-12-05T12:00:00Z', valida: false, itens }));

  const comResposta = linha([{ imovel_id: 1, imovel_codigo: 'IM-1', reacao: 'gostei' }, { imovel_id: 2, imovel_codigo: 'IM-2' }, { imovel_id: 3, imovel_codigo: null }]);
  assert.match(comResposta, /IM-1: gostou · IM-2 · #3/);
  assert.doesNotMatch(comResposta, /sem resposta/);
  assert.match(comResposta, /3 imóveis/);
  assert.match(linha([{ imovel_id: 1, imovel_codigo: 'IM-1' }, { imovel_id: 2, imovel_codigo: 'IM-2' }]), /IM-1 · IM-2 · sem resposta ainda/);
});
