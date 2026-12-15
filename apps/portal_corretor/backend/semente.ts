import type { AoIniciarApp, ContextoListener } from '@urbiverso/sdk';
import { CONFIGURACOES_PADRAO } from '../comum/conta';
import { MARCA_PADRAO } from '../comum/estudio';
import { TEMAS } from '../comum/pagina';
import { PLAYBOOK_OBJECOES_PADRAO } from '../comum/negociacao';
import { caracteristicasNaVitrine } from './vitrine';
import { etapasPorId, garantirEtapas, garantirPlaybook } from './inteligencia';
import { prepararFotosPublicas } from './fotos-publicas';

// Semente de demonstração (spec 12.2), idempotente: roda a cada boot e só cria o que falta.
// Alcança apenas as contas cujo nome termina em "(demo)" — as contas de teste da equipe, criadas à
// mão na instância (migração e hook não criam conta nem usuário). O critério é o nome: a equipe não
// deve usar o sufixo em conta de corretor real, e a semente só cria o que falta (nunca sobrescreve).
export const SUFIXO_DEMO = '(demo)';

export function ehContaDemo(nome: string): boolean {
  return nome.trim().toLowerCase().endsWith(SUFIXO_DEMO);
}

export async function semear(ctx: ContextoListener): Promise<number> {
  if (!ctx.dados?.comConta || !ctx.contas) return 0;
  const contas = (await ctx.contas.listarAtivas()).filter((c) => ehContaDemo(c.nome));
  // A conta de teste de menor id recebe o conjunto do guia; as outras, o do segundo corretor (spec 4.5).
  const principal = Math.min(...contas.map((c) => c.id));
  const falhas: string[] = [];
  for (const conta of contas) {
    // Uma conta com problema não impede as outras; a falha volta ao shell no fim (iniciar_falhou).
    try {
      await semearConta(ctx, conta, conta.id === principal ? 'principal' : 'isolamento');
    } catch (e) {
      falhas.push(`${conta.nome}: ${(e as Error).message}`);
    }
  }
  if (falhas.length) throw new Error(`Semente incompleta — ${falhas.join('; ')}`);
  return contas.length;
}

async function semearConta(ctx: ContextoListener, conta: { id: number; nome: string }, conjunto: 'principal' | 'isolamento') {
  await ctx.dados!.comConta!(conta.id, async (trx) => {
    // Em contexto SISTEMA a leitura enxerga todas as contas: filtrar `conta_id` é obrigatório.
    const perfil = (await trx.listar('perfil_conta', { filtros: { conta_id: conta.id, chave: 'conta' }, por_pagina: 1 })).dados[0];
    if (!perfil) {
      await trx.criar('perfil_conta', {
        chave: 'conta',
        tipo: 'corretor_autonomo',
        nome: conta.nome.trim().slice(0, -SUFIXO_DEMO.length).trim() || conta.nome,
        demo: true,
        demo_conjunto: conjunto,
      });
    } else if (!perfil.demo || !perfil.demo_conjunto) {
      // Marca a conta de teste: libera "Gerar dados de demonstração" no Hoje (bloco 4b). O conjunto,
      // uma vez marcado, não muda: a conta que já gerou continua com o que gerou.
      await trx.atualizar('perfil_conta', perfil.id, { demo: true, demo_conjunto: perfil.demo_conjunto ?? conjunto });
    }
    const temConfig = await trx.existe('configuracoes_conta', { conta_id: conta.id, chave: 'conta' });
    if (!temConfig) await trx.criar('configuracoes_conta', { chave: 'conta', ...CONFIGURACOES_PADRAO });
  });
}

// Marca única (D-85): a cor pública vem de `marca_conta.cor_primaria`. Conta que escolheu uma cor na
// Minha Página (`paginas_corretor.tema`) e ainda não salvou a marca ganha essa cor na marca, para a
// página, as seleções e o portal não mudarem de cor. Não é migração: em migração só a adoção grava
// `conta_id` explícito; aqui a escrita vai pela conta do bloco `comConta`, como a semente acima.
// Idempotente: conta com marca fica como está (inclusive a que o próprio preenchimento criou).
// "Oceano" é o azul padrão da marca, e tema fora de TEMAS não tem cor a levar: nada a gravar.
export async function levarTemaParaMarca(ctx: ContextoListener): Promise<number> {
  if (!ctx.dados?.comConta || !ctx.contas) return 0;
  const contas = await ctx.contas.listarAtivas();
  const falhas: string[] = [];
  let criadas = 0;
  for (const conta of contas) {
    try {
      if (await temaParaMarcaConta(ctx, conta.id)) criadas++;
    } catch (e) {
      falhas.push(`${conta.nome}: ${(e as Error).message}`);
    }
  }
  if (falhas.length) throw new Error(`Cor da página para a marca incompleta — ${falhas.join('; ')}`);
  return criadas;
}

async function temaParaMarcaConta(ctx: ContextoListener, contaId: number): Promise<boolean> {
  let criou = false;
  await ctx.dados!.comConta!(contaId, async (trx) => {
    // Em contexto SISTEMA a leitura enxerga todas as contas: filtrar `conta_id` é obrigatório.
    const pagina = (await trx.listar('paginas_corretor', { filtros: { conta_id: contaId, chave: 'conta' }, por_pagina: 1 })).dados[0];
    const cor = pagina ? TEMAS[String(pagina.tema)]?.cor : undefined;
    if (!cor || cor.toLowerCase() === MARCA_PADRAO.cor_primaria) return;
    if (await trx.existe('marca_conta', { conta_id: contaId, chave: 'conta' })) return;
    try {
      await trx.criar('marca_conta', { chave: 'conta', ...MARCA_PADRAO, cor_primaria: cor });
      criou = true;
    } catch (e) {
      // O corretor salvou a marca entre a leitura e a escrita: a dele prevalece.
      if ((e as { code?: string }).code !== '23505') throw e;
    }
  });
  return criou;
}

// Playbook de objeções do Negociador (Apêndice D, spec 6.16): as 10 respostas padrão entram em
// `playbook_objecoes` com `origem: padrao` em cada conta ativa. Idempotente: só cria a categoria que
// falta e nunca reescreve a linha (nem a padrão, nem a "minha resposta" do corretor, que é outra
// linha com `origem: corretor`). Conta criada depois do boot é semeada no próximo; até lá, a rota
// devolve o padrão da constante.
export async function semearObjecoes(ctx: ContextoListener): Promise<number> {
  if (!ctx.dados?.comConta || !ctx.contas) return 0;
  const contas = await ctx.contas.listarAtivas();
  const falhas: string[] = [];
  let criadas = 0;
  for (const conta of contas) {
    try {
      criadas += await objecoesDaConta(ctx, conta.id);
    } catch (e) {
      falhas.push(`${conta.nome}: ${(e as Error).message}`);
    }
  }
  if (falhas.length) throw new Error(`Playbook de objeções incompleto — ${falhas.join('; ')}`);
  return criadas;
}

async function objecoesDaConta(ctx: ContextoListener, contaId: number): Promise<number> {
  let criadas = 0;
  await ctx.dados!.comConta!(contaId, async (trx) => {
    // Em contexto SISTEMA a leitura enxerga todas as contas: filtrar `conta_id` é obrigatório.
    const existentes = await trx.varrerTudo('playbook_objecoes', { filtros: { conta_id: contaId, origem: 'padrao' }, maximo: 100 });
    const ja = new Set(existentes.map((l) => l.categoria));
    for (const p of PLAYBOOK_OBJECOES_PADRAO) {
      if (ja.has(p.categoria)) continue;
      // Sem capturar o erro de único (23505): `comConta` roda dentro da transação que o framework abriu
      // (contas.md, "depois que o framework abriu a transação"), e no PostgreSQL um erro de único a
      // deixa abortada — engolir o erro e seguir faria o bloco voltar normal, o commit virar rollback
      // e `criadas` contar linhas desfeitas. Se outro boot semeou a mesma categoria entre a leitura e
      // a escrita, o erro sobe, o bloco inteiro é desfeito e a função lança: a falha é desta conta
      // (o laço de `semearObjecoes` a junta) e o próximo boot, já vendo as linhas, completa o que falta.
      await trx.criar('playbook_objecoes', {
        categoria: p.categoria,
        fala_cliente: p.fala_cliente,
        pergunta_exploracao: p.pergunta_exploracao,
        resposta_base: p.resposta_base,
        proximo_passo: p.proximo_passo,
        origem: 'padrao',
      });
      criadas++;
    }
  });
  // Só chega aqui com o bloco confirmado; qualquer erro (da escrita ou do commit) lançou antes.
  return criadas;
}

// As tarefas são independentes: a falha de uma não impede as outras. Se alguma falhar, o hook lança
// no fim com as mensagens — o shell registra `iniciar_falhou` e a app segue operacional
// (overview.md § Hooks de ciclo de vida); no próximo boot, cada uma retoma só o que falta.
/** #179: republica as características dos imóveis já publicados, conta a conta (idempotente). */
export async function republicarCaracteristicas(ctx: ContextoListener): Promise<number> {
  if (!ctx.dados?.comConta || !ctx.contas) return 0;
  let total = 0;
  const falhas: string[] = [];
  for (const conta of await ctx.contas.listarAtivas()) {
    try {
      await ctx.dados.comConta(conta.id, async (trx) => {
        total += await caracteristicasNaVitrine(trx, conta.id);
      });
    } catch (e) {
      falhas.push(`${conta.nome}: ${(e as Error).message}`);
    }
  }
  if (falhas.length) throw new Error(`Características da vitrine incompletas — ${falhas.join('; ')}`);
  return total;
}

/**
 * Etapas e abordagens padrão em toda conta ativa que ainda não as tem (issue #32): a semeadura saiu dos
 * GET. Conta criada depois deste início recebe pelo `POST /funil/preparar` que as telas chamam, ou na
 * primeira gravação que precisa de etapa (novo negócio, lead da página, demonstração). Idempotente.
 */
export async function semearFunis(ctx: ContextoListener): Promise<number> {
  if (!ctx.dados?.comConta || !ctx.contas) return 0;
  const contas = await ctx.contas.listarAtivas();
  const falhas: string[] = [];
  for (const conta of contas) {
    try {
      await ctx.dados.comConta(conta.id, async (trx) => {
        // Em contexto SISTEMA a leitura enxerga todas as contas: o filtro da conta é obrigatório.
        const daConta = { conta_id: conta.id };
        await garantirEtapas(trx, daConta);
        await garantirPlaybook(trx, await etapasPorId(trx, daConta), daConta);
      });
    } catch (e) {
      falhas.push(`${conta.nome}: ${(e as Error).message}`);
    }
  }
  if (falhas.length) throw new Error(`Funil padrão incompleto — ${falhas.join('; ')}`);
  return contas.length;
}

export const aoIniciar: AoIniciarApp = async (ctx) => {
  const falhas: string[] = [];
  for (const tarefa of [semear, semearFunis, levarTemaParaMarca, semearObjecoes, republicarCaracteristicas, prepararFotosPublicas]) {
    try {
      await tarefa(ctx);
    } catch (e) {
      falhas.push((e as Error).message);
    }
  }
  if (falhas.length) throw new Error(falhas.join(' | '));
};
