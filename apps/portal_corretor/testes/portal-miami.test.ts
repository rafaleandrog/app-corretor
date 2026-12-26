import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  atalhosDoPortal,
  avisoPrivacidadePortal,
  linhaDaProposta,
  precisaDeVoce,
  REACOES_PORTAL,
  rodadaAtual,
  telaDoEndereco,
  type NegociacaoPublica,
  type PropostaPublica,
} from '../comum/portal-cliente';

// Portal no padrão Miami (I9, #388): a entrada pelo link e o que ela mostra, a partir do que a vitrine já entrega.

const agora = Date.parse('2026-12-18T15:00:00Z');
const prop = (x: Partial<PropostaPublica>): PropostaPublica => ({ ref: 1, rodada: 1, quem: 'voce', valor_c: 90000000, condicoes: null, concessao: null, contrapartida: null, validade_ate: null, estado: 'enviada', quando: null, ...x });
const neg = (propostas: PropostaPublica[], x: Partial<NegociacaoPublica> = {}): NegociacaoPublica => ({ ref: 11, imovel: { codigo: 'IM-1', titulo: 'Apartamento 3 quartos', bairro: 'Sudoeste', cidade: 'Brasília' }, situacao: 'sua_vez', pode_agir: true, propostas, preco_pedido_c: 98000000, ...x });

test('I9: a tela do endereço — sem âncora é a entrada; as áreas de sempre abrem direto', () => {
  assert.deepEqual(['', '#', '#inicio', '#outra', '#conversa', '#imoveis', '#propostas', '#agenda', '#arquivos'].map(telaDoEndereco), ['inicio', 'inicio', 'inicio', 'inicio', 'conversa', 'imoveis', 'propostas', 'agenda', 'arquivos']);
});

test('I9: "Não é para mim" é só o rótulo novo de nao_gostei; "Conversar sobre o preço" continua (F23)', () => {
  assert.deepEqual(REACOES_PORTAL.map((r) => r.valor), ['gostei', 'nao_gostei', 'quero_visitar', 'conversar_preco']);
  assert.equal(REACOES_PORTAL[1].rotulo, 'Não é para mim');
});

test('I9: "Rodada 2 · vale até 19 dez" — só a rodada atual, nunca o máximo do mandato', () => {
  const n = neg([prop({ rodada: 1 }), prop({ ref: 2, rodada: 1, quem: 'vendedor' }), prop({ ref: 3, rodada: 2 }), prop({ ref: 4, rodada: 2, quem: 'vendedor', validade_ate: '2026-12-19T20:00:00Z' })]);
  assert.equal(rodadaAtual(n), 2);
  assert.equal(linhaDaProposta(n, agora), 'Rodada 2 · vale até 19 dez');
  // Vencida: sem "vale até".
  assert.equal(linhaDaProposta(n, Date.parse('2026-12-20T12:00:00Z')), 'Rodada 2');
  assert.equal(linhaDaProposta(neg([])), 'Sem proposta ainda');
  assert.doesNotMatch(JSON.stringify(atalhosDoPortal({ negociacoes: [n] }, agora)), / de \d/);
});

test('I9: atalhos com o estado real de cada área; Sua proposta só com negociação; Arquivos só sem', () => {
  const p = {
    corretor: { nome: 'Corretor Exemplo' },
    selecoes: [{ itens: [{ codigo: 'A', reacao: 'gostei' }, { codigo: 'B' }, { codigo: 'C' }] }, { itens: [{ codigo: 'A' }, { codigo: 'D', reacao: 'nao_gostei' }] }],
    conversa: [{ de: 'voce', texto: 'Oi', em: '2026-12-18T12:13:00Z' }],
    agenda: [],
  };
  assert.deepEqual(atalhosDoPortal(p, agora), [
    { tela: 'imoveis', titulo: 'Imóveis para você', linha: '4 imóveis · 2 sem sua opinião' },
    { tela: 'conversa', titulo: 'Conversa', linha: 'Última mensagem hoje, 09:13' },
    { tela: 'agenda', titulo: 'Suas visitas', linha: 'Nenhuma visita marcada' },
    { tela: 'arquivos', titulo: 'Arquivos', linha: 'Nenhum arquivo ainda' },
  ]);
  const comNegociacao = atalhosDoPortal({ ...p, conversa: [], negociacoes: [neg([prop({ rodada: 2 })])] }, agora);
  assert.deepEqual(comNegociacao.map((a) => a.titulo), ['Imóveis para você', 'Sua proposta', 'Conversa', 'Suas visitas']);
  assert.equal(comNegociacao[2].linha, 'Escreva para Corretor');
});

test('I9: Precisa de você — a resposta do vendedor vira "Resposta à sua proposta"; sem nada, não aparece', () => {
  const n = neg([prop({ rodada: 1 }), prop({ ref: 2, quem: 'vendedor', validade_ate: '2026-12-19T20:00:00Z' })]);
  assert.deepEqual(precisaDeVoce({ negociacoes: [n] }, agora), { titulo: 'Resposta à sua proposta', detalhe: 'Apartamento 3 quartos · Sudoeste', botao: 'Ver a resposta', tela: 'propostas' });
  assert.equal(precisaDeVoce({}, agora), null);
  assert.equal(precisaDeVoce({ selecoes: [{ itens: [{ codigo: 'A' }] }] }, agora)!.botao, 'Ver os imóveis');
});

test('I9: aviso de privacidade do portal com o nome do corretor', () => {
  assert.match(avisoPrivacidadePortal('Corretor'), /link é pessoal.*vai para Corretor e para quem cuida do seu atendimento/);
});
