import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rotas } from '../backend/rotas';
import { sincronizarPortal } from '../backend/portal';
import { BancoFalso, comServidor, type Ator } from './apoio';

// I9 (#388): depois de a `main` trazer o B14 (o Negociador envia a contraproposta pelo Portal), o que o
// cliente recebe no Portal (a vitrine `portal`, de onde `pc-portal-cliente` monta a tela) continua sem
// recuo, alvo, BATNA, teto estimado nem quem conduz, e mostra a contraproposta enviada (o teste não é vazio).

const A = 100;
const semEfeito = async () => undefined;
const EXTRAS = {
  eventos: { publicar: semEfeito, agendar: semEfeito, cancelar: semEfeito },
  notificacoes: { enviar: semEfeito, criar: semEfeito, notificar: semEfeito },
};
const NEGOCIADOR_IA: Ator = { usuario: 53, conta: A, papeis: ['negociador_ia'], extras: EXTRAS };

const MANDATO = { preco_pedido_c: 150_000_000, alvo_c: 141_357_913, recuo_c: 132_468_024, batna_vendedor: 'BATNA-MARCADA-alugar-ao-vizinho' };
const TETO = 139_876_543;
const MARCAS = [String(MANDATO.alvo_c), String(MANDATO.recuo_c), '1.324.680', '1.413.579', String(TETO), '1.398.765', 'BATNA-MARCADA', 'teto-marcado',
  'recuo', 'alvo_c', 'batna', 'teto_estimado', 'fonte_estimativa', 'conduzida_por', 'mandato', 'rodadas_max', 'negociador_ia'];

test('I9 sigilo: depois da contraproposta do Negociador (B14), a vitrine do Portal não leva nada do mandato', async () => {
  const banco = new BancoFalso({ acoes_agente: ['chave_idempotencia'] });
  const d = banco.dados(A);
  const contato = await d.criar('contatos', { nome: 'Paulo', telefone: '+5561900000002', papeis: 'comprador', responsavel_id: 1 });
  const imovel = await d.criar('imoveis', { codigo: 'IM-1', titulo: 'Apto 1', tipo: 'apartamento', situacao: 'ativo', preco_c: 150_000_000, proprietario_id: contato.id });
  const negocio = await d.criar('negocios', { contato_id: contato.id, titulo: 'Compra', imovel_id: imovel.id, pipeline: 'compra' });
  const neg = await d.criar('negociacoes', { codigo: 'NEG-1', negocio_id: negocio.id, imovel_id: imovel.id, contato_id: contato.id, estado: 'ativa', conduzida_por: 'ia', rodadas: 1, teto_estimado_comprador_c: TETO, fonte_estimativa: 'teto-marcado' });
  const m = await d.criar('mandatos_negociacao', {
    negociacao_id: neg.id, ...MANDATO, concessoes: [], passo_max_pct: 0.3, rodadas_max: 5, validade: '2099-12-31',
    autonomia: 'faz_sozinho', autorizacao_proprietario: { por: 'corretor', em: '2026-12-01' }, versao: 1,
  });
  await d.atualizar('negociacoes', neg.id, { mandato_id: m.id });
  await d.criar('propostas', { negociacao_id: neg.id, rodada: 1, direcao: 'comprador', autor_tipo: 'cliente', valor_c: 135_000_000, canal: 'portal', estado: 'registrada' });
  const conversa = await d.criar('conversas', { contato_id: contato.id, canal: 'portal', atendido_por: 'humano', estado: 'aberta', nao_lidas: 0, nao_entendidas: 0, ultima_mensagem_em: new Date().toISOString() });
  const msg = await d.criar('mensagens', { conversa_id: conversa.id, contato_id: contato.id, direcao: 'entrada', autor_tipo: 'contato', canal: 'portal', tipo: 'texto', conteudo: 'Faz por menos?', em: new Date().toISOString() });
  await d.criar('acessos_cliente', { contato_id: contato.id, perfil: 'comprador', url_acoes: 'https://instancia.teste/wh/acoes', link: 'https://instancia.teste/p/x' });
  await d.criar('agentes_conta', {
    modelo: 'negociador', ligado: true, versao: 1, ultimo_sinal_em: new Date().toISOString(),
    permissoes: { enviar_contraproposta: 'faz_sozinho', negociar: { delegado: true, por_id: 1, em: new Date().toISOString() } },
  });
  const env = await d.criar('acoes_agente', {
    versao: 1, chave_idempotencia: 'i9:1', recebido_em: new Date(Date.now() + 1000).toISOString(), remetente: { papel: 'cliente', contato_id: contato.id },
    canal: 'portal_cliente', evento_fonte: { tipo: 'acao_cliente_recebida', id: 1 }, refs: { contato_id: contato.id, negociacao_id: neg.id },
    entrada_ref: { tabela: 'mensagens', id: msg.id }, tipo_acao: 'negociar', intencao: 'falar_preco', estado: 'a_planejar', destino: 'negociador', agente: 'app',
    titulo: 'Entrada', sensibilidade: ['preco'], certeza: 'alta', urgencia: 'hoje',
  });

  const r = await comServidor(rotas, NEGOCIADOR_IA, banco, {}, (chamar) => chamar('POST', `/agentes/negociacoes/${neg.id}/movimento`, {
    envelope_id: env.id, movimento: 'contraproposta', contraproposta: { valor_c: 147_000_000, validade_horas: 48 }, mensagem: 'Consigo chegar nesse valor.', passar_ao_corretor: false,
  }));
  assert.equal(r.status, 200, JSON.stringify(r.corpo));
  assert.equal(r.corpo.enviado, true, JSON.stringify(r.corpo));

  await sincronizarPortal(banco.dados(A), A, contato.id);
  const portal = banco.linhas('vitrine_publica').filter((l) => l.tipo === 'portal');
  assert.equal(portal.length, 1, 'a vitrine do portal existe');
  const texto = JSON.stringify(portal[0]);
  assert.ok(texto.includes('147000000'), 'a contraproposta enviada aparece no portal');
  for (const marca of MARCAS) assert.ok(!texto.toLowerCase().includes(marca.toLowerCase()), `o portal leva "${marca}"`);
  // Nenhuma outra linha pública (vitrine sem RLS) carrega o mandato.
  const todas = JSON.stringify(banco.linhas('vitrine_publica'));
  for (const marca of MARCAS.slice(0, 7)) assert.ok(!todas.includes(marca), `vitrine pública leva "${marca}"`);
});
