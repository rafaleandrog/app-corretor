import { test } from 'node:test';
import assert from 'node:assert/strict';
// @ts-expect-error migração é JS puro (o runner do shell a importa), sem declaração de tipos.
import semJanela from '../migracoes/001_sem_aprovacao_por_janela.js';
// @ts-expect-error idem.
import semColunasDaJanela from '../migracoes/002_sem_colunas_da_janela.js';
// @ts-expect-error idem.
import primeiroContato from '../migracoes/003_primeiro_contato.js';
import schema from '../schema.json';
import { BancoFalso } from './apoio';

/**
 * O contexto da migração (upgrade-e-migracoes.md): roda pelo role de migração, então lê e grava em
 * todas as contas. A leitura é a do SISTEMA do banco falso; a escrita vai direto à linha pelo id.
 */
function contextoMigracao(banco: BancoFalso) {
  const cancelados: number[] = [];
  const avisos: string[] = [];
  const leitura = banco.ctxSistema([]).dados;
  const dados = {
    varrerTudo: leitura.varrerTudo,
    async atualizar(tabela: string, id: number, d: Record<string, unknown>) {
      const alvo = banco.linhas(tabela).find((l) => l.id === id);
      return alvo ? Object.assign(alvo, d) : null;
    },
  };
  // Igual ao contrato do helper `eventos` da migração (upgrade-e-migracoes.md § Helper eventos): sem
  // `cancelarAgendamento`, que só existe em `req.eventos` (#73). O evento que fica órfão não publica: o
  // listener confere o estado da peça (testes/instagram.test.ts, "#73").
  const eventos = {} as { cancelarAgendamento?: (id: number) => Promise<boolean> };
  void cancelados;
  const relato = { avisar: (m: string) => avisos.push(m), erro: (m: string) => avisos.push(m) };
  return { ctx: { dados, eventos, relato }, cancelados, avisos };
}

test('migração 001: rascunho agendado pela janela volta a rascunho, conta "janela" vira "manual"; segunda execução não muda nada', async () => {
  const banco = new BancoFalso();
  const agora = new Date(Date.now() + 3600e3).toISOString();
  banco.linhas('pecas').push(
    { id: 1, conta_id: 100, estado: 'agendada', aprovada_em: null, agendada_para: agora, agendamento_id: 11 },
    { id: 2, conta_id: 100, estado: 'agendada', aprovada_em: '2026-10-20T10:00:00Z', agendada_para: agora, agendamento_id: 12 },
    { id: 3, conta_id: 200, estado: 'agendada', aprovada_em: null, agendada_para: agora, agendamento_id: 13 },
    { id: 4, conta_id: 200, estado: 'rascunho', aprovada_em: null },
  );
  banco.linhas('configuracoes_conta').push(
    { id: 1, conta_id: 100, chave: 'conta', modo_aprovacao_conteudo: 'janela', janela_aprovacao_horas: 24 },
    { id: 2, conta_id: 200, chave: 'conta', modo_aprovacao_conteudo: 'manual', janela_aprovacao_horas: 24 },
  );
  const m = contextoMigracao(banco);
  await semJanela(m.ctx);
  const peca = (id: number) => banco.linhas('pecas').find((p) => p.id === id)!;
  // Sem aprovação, nas duas contas: volta a rascunho, sem agendamento (o helper da migração não cancela o evento).
  for (const id of [1, 3]) assert.deepEqual([peca(id).estado, peca(id).agendada_para, peca(id).agendamento_id], ['rascunho', null, null]);
  assert.deepEqual(m.cancelados, []);
  // Aprovada continua agendada; o rascunho comum não muda.
  assert.deepEqual([peca(2).estado, peca(2).agendamento_id], ['agendada', 12]);
  assert.equal(peca(4).estado, 'rascunho');
  assert.deepEqual(banco.linhas('configuracoes_conta').map((c) => c.modo_aprovacao_conteudo), ['manual', 'manual']);
  assert.equal(m.avisos.length, 1);

  // Segunda execução (retry do boot): nada a fazer.
  const antes = JSON.stringify([...banco.tabelas]);
  const m2 = contextoMigracao(banco);
  await semJanela(m2.ctx);
  assert.equal(JSON.stringify([...banco.tabelas]), antes);
  assert.deepEqual([m2.cancelados, m2.avisos], [[], []]);
});

test('migração 001: sem cancelarAgendamento no contexto, a peça volta a rascunho mesmo assim', async () => {
  const banco = new BancoFalso();
  banco.linhas('pecas').push({ id: 1, conta_id: 100, estado: 'agendada', aprovada_em: null, agendada_para: new Date().toISOString(), agendamento_id: 11 });
  const m = contextoMigracao(banco);
  await semJanela({ ...m.ctx, eventos: {} });
  assert.deepEqual([banco.linhas('pecas')[0].estado, banco.linhas('pecas')[0].agendamento_id], ['rascunho', null]);
});

test('migração 002 (#62, release B): as colunas da aprovação por janela saem do schema e são esvaziadas', async () => {
  const colunas = Object.keys((schema.tabelas as any).configuracoes_conta.colunas);
  assert.ok(!colunas.includes('modo_aprovacao_conteudo') && !colunas.includes('janela_aprovacao_horas'));
  const limpas: string[] = [];
  await semColunasDaJanela({ dados: { limparColuna: async (t: string, c: string) => limpas.push(`${t}.${c}`) } });
  assert.deepEqual(limpas, ['configuracoes_conta.modo_aprovacao_conteudo', 'configuracoes_conta.janela_aprovacao_horas']);
});

test('migração 003 (#362): preenche o primeiro contato pelo menor registro humano depois da criação, só da própria conta; idempotente', async () => {
  const banco = new BancoFalso();
  banco.linhas('contatos').push(
    // Conta 100: contato com atividade feita, envio e resposta na conversa; vale a menor depois da criação.
    { id: 1, conta_id: 100, nome: 'Ana', criado_em: '2026-10-01T10:00:00.000Z' },
    // Conta 100: só tarefa pendente e visita "não compareceu": nada conta.
    { id: 2, conta_id: 100, nome: 'Bia', criado_em: '2026-10-01T10:00:00.000Z' },
    // Conta 100: já tem a data; não muda.
    { id: 3, conta_id: 100, nome: 'Caio', criado_em: '2026-10-01T10:00:00.000Z', primeiro_contato_em: '2026-10-05T00:00:00.000Z' },
    // Conta 200, mesmo id de contato nas fontes da conta 100 abaixo não pode preencher este.
    { id: 4, conta_id: 200, nome: 'Davi', criado_em: '2026-10-01T10:00:00.000Z' },
  );
  banco.linhas('atividades').push(
    { id: 1, conta_id: 100, contato_id: 1, status: 'feita', quando: '2026-10-02T12:00:00.000Z' },
    // Registro anterior à criação do contato não conta.
    { id: 2, conta_id: 100, contato_id: 1, status: 'feita', quando: '2026-09-01T12:00:00.000Z' },
    { id: 3, conta_id: 100, contato_id: 2, status: 'pendente', quando: '2026-10-02T09:00:00.000Z' },
    { id: 4, conta_id: 100, contato_id: 2, status: 'nao_compareceu', quando: '2026-10-02T09:00:00.000Z' },
    // Fonte da conta 100 apontando para o id 4 (que é da conta 200): não preenche.
    { id: 5, conta_id: 100, contato_id: 4, status: 'feita', quando: '2026-10-02T09:00:00.000Z' },
  );
  banco.linhas('envios').push(
    { id: 1, conta_id: 100, contato_id: 1, autor_tipo: 'humano', enviado_em: '2026-10-02T11:00:00.000Z' },
    { id: 2, conta_id: 100, contato_id: 2, autor_tipo: 'mensageiro', enviado_em: '2026-10-02T11:00:00.000Z' },
  );
  banco.linhas('conversas').push({ id: 1, conta_id: 100, contato_id: 1, primeira_resposta_humana_em: '2026-10-01T10:30:00.000Z' });
  const m = contextoMigracao(banco);
  await primeiroContato(m.ctx);
  const c = (id: number) => banco.linhas('contatos').find((x) => x.id === id)!;
  assert.equal(c(1).primeiro_contato_em, '2026-10-01T10:30:00.000Z', 'a resposta na conversa é a menor depois da criação');
  assert.equal(c(2).primeiro_contato_em ?? null, null, 'tarefa pendente, não compareceu e envio de agente não contam');
  assert.equal(c(3).primeiro_contato_em, '2026-10-05T00:00:00.000Z', 'quem já tem a data não muda');
  assert.equal(c(4).primeiro_contato_em ?? null, null, 'registro de outra conta nunca preenche');
  const antes = JSON.stringify(banco.linhas('contatos'));
  await primeiroContato(contextoMigracao(banco).ctx);
  assert.equal(JSON.stringify(banco.linhas('contatos')), antes, 'segunda execução não muda nada');
});
