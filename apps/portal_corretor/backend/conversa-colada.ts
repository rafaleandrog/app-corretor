import '@urbiverso/sdk/express';
import { createHash } from 'node:crypto';
import { Router, type Request } from 'express';
import type { HelperDados } from '@urbiverso/sdk';
import { AVISO_LGPD_CADASTRO, MENSAGEIRO_FORA, observacoesDoCadastro, sanearCadastro, validarConfirmacao, validarEntradaColada } from '../comum/conversa-colada';
import { CANAIS } from '../comum/crm';
import { prazoDaUrgencia, tituloDaAcao, VERSAO_ENVELOPE } from '../comum/envelope';
import { assincrono, erro, guardarCorretor, id, primeiro } from './acesso';
import { gravarConsentimento, origem, registrar } from './crm';
import { marca } from './envelope';
import { reclassificar } from './inteligencia';
import { contaDoRequest } from './vitrine';

// Colar uma conversa no Novo cliente rápido (B15, #376; `specs/fluxo_de_negocio.md` §§ 4, 5.1 e 13.1).
// O corretor cola o texto; o app guarda o texto numa linha própria (`entradas_coladas`) e grava um envelope
// com o ponteiro (`entrada_ref`), nunca o texto; o Mensageiro (usuário de serviço da conta de IA do corretor)
// lê a fila, monta o cadastro sugerido e o devolve no plano (B11). O passo `cadastrar` desta entrada nunca
// executa sozinho, mesmo delegado: vira `proposta` com o cadastro, e só a confirmação do corretor grava o
// contato. Nada de contato, negócio ou tarefa existe antes disso. Tudo por `req.dados`: entrada de outra
// conta é "não encontrada".

type Linha = Record<string, any>;

export const conversaColadaRotas: Router = Router();
guardarCorretor(conversaColadaRotas, ['/entradas']);

const TABELA = 'entradas_coladas';
const eu = (req: Request) => req.contexto!.usuario.id;
const agora = () => new Date().toISOString();
const violouUnico = (e: unknown) => (e as { code?: string })?.code === '23505';

/** A entrada colada é a que nasceu por esta rota: canal `app` com o ponteiro para `entradas_coladas`. */
export const ehEntradaColada = (a: Linha | null | undefined): boolean => !!a && a.canal === 'app' && a.entrada_ref?.tabela === TABELA;

/**
 * O texto de uma entrada colada, pelo ponteiro do envelope; `null` se já foi apagado. É o que o Mensageiro lê
 * (`textoDaEntrada`, B11), sempre como texto de terceiro.
 */
export async function textoDaEntradaColada(dados: HelperDados, ref: Linha | null | undefined): Promise<string | null> {
  const rid = id(ref?.id);
  if (!rid || ref?.tabela !== TABELA) return null;
  const l = await dados.buscar(TABELA, rid);
  return l && typeof l.texto === 'string' && !l.texto_apagado_em ? l.texto : null;
}

/**
 * O Mensageiro está ligado na conta? Enquanto o B12/B13 não dão o sinal de conexão da persona, vale o
 * "ligado" da linha do Mensageiro em `agentes_conta`. Sem a linha, ou desligado: o corretor preenche à mão.
 */
export async function mensageiroLigado(dados: HelperDados): Promise<boolean> {
  const l = await primeiro(dados, 'agentes_conta', { modelo: 'mensageiro' });
  return l?.ligado === true;
}

/** A marca do plano para conferir a reentrega: só a impressão digital, nunca o plano (que traz o motivo livre do agente). */
export const marcaDoPlano = (impressao: string) => createHash('sha256').update(impressao).digest('hex');

/**
 * O passo `cadastrar` de uma entrada colada: o envelope vira `proposta` com o cadastro sugerido (limpo pelo
 * app), à espera do corretor. Nunca `executada`, qualquer que seja a delegação. Chamada pela rota do plano
 * do Mensageiro (B11), dentro da transação dela; devolve a linha só se o envelope ainda estava a planejar.
 */
export async function proporCadastro(trx: HelperDados, acao: Linha, cadastro: unknown, _motivo: string | null, usuario: number | null, impressao?: string): Promise<Linha | null> {
  const limpo = sanearCadastro(cadastro);
  return trx.atualizarSe(
    'acoes_agente',
    Number(acao.id),
    {
      estado: 'proposta',
      sugestao: { cadastro: limpo, texto: null, ...(impressao ? { plano: marcaDoPlano(impressao) } : {}) },
      por_que_parou: 'Cadastro montado pelo Mensageiro: confira antes de salvar.',
      // O resumo fica o do app: o `motivo` do agente é texto livre e poderia repetir dado da conversa, que o envelope nunca guarda.
      agente: 'mensageiro',
      ...(usuario ? { executado_por_id: usuario } : {}),
    },
    { estado: 'a_planejar' },
  );
}

/** O contato da conta que já tem este telefone (a junção de P3), ou `null`. */
async function contatoDoTelefone(dados: HelperDados, telefone: string | null): Promise<Linha | null> {
  return telefone ? primeiro(dados, 'contatos', { telefone }) : null;
}

/** A entrada colada pelo id do envelope, só na conta ativa (RLS) e só se for do tipo colado. */
async function daConta(req: Request): Promise<Linha | null> {
  const eid = id(req.params.id);
  const a = eid ? await req.dados!.buscar('acoes_agente', eid) : null;
  return ehEntradaColada(a) ? a : null;
}
const naoEncontrada = (res: Parameters<typeof erro>[0]) => erro(res, 404, 'NAO_ENCONTRADO', 'Entrada não encontrada.');

conversaColadaRotas.post(
  '/entradas/conversa-colada',
  assincrono(async (req, res) => {
    const v = validarEntradaColada(req.body);
    if (!v.ok) return erro(res, 422, 'DADOS_INVALIDOS', 'Confira a conversa colada.', v.erros);
    const dados = req.dados!;
    // Sem Mensageiro, resposta na hora: nada é gravado e nada fica esperando.
    if (!(await mensageiroLigado(dados))) return res.status(409).json({ erro: 'SEM_AGENTE', codigo: 'SEM_AGENTE', mensagem: MENSAGEIRO_FORA, motivo: MENSAGEIRO_FORA });
    const conta = contaDoRequest(req);
    const recebido = new Date();
    const envelope = await dados.transaction(async (trx) => {
      const entrada = await trx.criar(TABELA, { texto: v.texto, ciente_envio_ia: true });
      return trx.criar('acoes_agente', {
        versao: VERSAO_ENVELOPE,
        chave_idempotencia: `conversa_colada:${conta}:${entrada.id}`,
        recebido_em: recebido.toISOString(),
        remetente: { papel: 'corretor', usuario_id: eu(req) },
        canal: 'app',
        evento_fonte: { tipo: 'conversa_colada', id: Number(entrada.id) },
        refs: {},
        entrada_ref: { tabela: TABELA, id: Number(entrada.id) },
        // Já classificada por regra (não passa pelo Porteiro): colar para cadastrar é `cadastrar`, do Mensageiro.
        intencao: 'outra',
        tipo_acao: 'cadastrar',
        urgencia: 'hoje',
        sensibilidade: ['dado_pessoal'],
        destino: 'mensageiro',
        certeza: null,
        prazo_ate: prazoDaUrgencia('hoje', recebido),
        resumo: 'Conversa colada pelo corretor para montar um cadastro.',
        titulo: tituloDaAcao('cadastrar', 'cliente'),
        classificado_por: { nivel: 'regra', regra: 'conversa_colada' },
        agente: 'app',
        estado: 'a_planejar',
      });
    });
    res.status(202).json({ id: Number(envelope.id), estado: 'a_planejar' });
  }),
);

conversaColadaRotas.get(
  '/entradas/:id',
  assincrono(async (req, res) => {
    const a = await daConta(req);
    if (!a) return naoEncontrada(res);
    const base = { id: Number(a.id), estado: a.estado as string };
    if (a.estado === 'a_planejar') return res.json(base);
    if (a.estado === 'proposta') {
      const cadastro = sanearCadastro(a.sugestao?.cadastro);
      const existente = await contatoDoTelefone(req.dados!, cadastro.telefone);
      return res.json({ ...base, cadastro_sugerido: cadastro, duplicado_de: existente ? Number(existente.id) : null, aviso_lgpd: AVISO_LGPD_CADASTRO });
    }
    if (a.estado === 'executada') return res.json({ ...base, contato_id: id(a.refs?.contato_id) });
    // Escalada, recusada ou falhou: o Mensageiro não montou o cadastro. O corretor preenche à mão.
    res.json({ ...base, motivo: a.por_que_parou ?? 'O Mensageiro não montou o cadastro. Preencha à mão.' });
  }),
);

conversaColadaRotas.post(
  '/entradas/:id/confirmar',
  assincrono(async (req, res) => {
    const a = await daConta(req);
    if (!a) return naoEncontrada(res);
    const dados = req.dados!;
    // Confirmar de novo devolve o mesmo contato: nunca cria outro.
    if (a.estado === 'executada' && id(a.refs?.contato_id)) return res.json({ contato_id: id(a.refs.contato_id), repetido: true });
    if (a.estado !== 'proposta') {
      return res.status(409).json({ erro: 'ESTADO_INVALIDO', codigo: 'ESTADO_INVALIDO', mensagem: 'Esta entrada ainda não tem cadastro para confirmar.', motivo: a.estado === 'a_planejar' ? 'O Mensageiro ainda está montando o cadastro.' : (a.por_que_parou ?? 'O Mensageiro não montou o cadastro. Preencha à mão.') });
    }
    const v = validarConfirmacao(req.body);
    if (!v.ok) return erro(res, 422, 'DADOS_INVALIDOS', 'Confira o cadastro.', v.erros);
    const c = v.dados;
    const sugerido = sanearCadastro(a.sugestao?.cadastro);
    let origem_id = c.origem_id;
    if (origem_id) {
      if (!(await dados.buscar('origens', origem_id))) return erro(res, 422, 'DADOS_INVALIDOS', 'Confira o cadastro.', ['origem_id não encontrada.']);
    } else {
      const canal = sugerido.origem && (CANAIS as readonly string[]).includes(sugerido.origem) ? sugerido.origem : 'outro';
      origem_id = await origem(dados, canal, null);
    }
    const observacoes = observacoesDoCadastro(c.interesse, c.anotacao);
    let resultado: { contato_id: number; junto: boolean; novo: Linha | null } | 'ja_confirmada';
    try {
      // Contato (ou a junção), consentimento e o fechamento do envelope juntos: ou entra tudo, ou nada.
      resultado = await dados.transaction(async (trx) => {
        const viva = await trx.buscar('acoes_agente', Number(a.id), { travar: true });
        if (!viva || viva.estado !== 'proposta') return 'ja_confirmada' as const;
        let existente = await contatoDoTelefone(trx, c.telefone);
        // Duas junções ao mesmo contato não se sobrescrevem: a linha é travada antes de ler a nota.
        if (existente) existente = (await trx.buscar('contatos', Number(existente.id), { travar: true })) ?? existente;
        let contato: Linha;
        if (existente) {
          // P3: telefone repetido junta, sem criar outro contato. O que veio entra como nota; o que já estava fica.
          const nota = observacoes ? [existente.observacoes, observacoes].filter(Boolean).join('\n\n') : existente.observacoes;
          contato = (await trx.atualizar('contatos', Number(existente.id), { ...(observacoes ? { observacoes: nota } : {}), ultimo_contato_em: agora() })) ?? existente;
        } else {
          contato = await trx.criar('contatos', { nome: c.nome, telefone: c.telefone, papeis: 'comprador', observacoes, responsavel_id: eu(req), origem_id, ultimo_contato_em: agora() });
        }
        if (c.consentimento && !contato.consentimento_em) await gravarConsentimento(trx, req, Number(contato.id), 'cadastro_manual');
        await registrar(trx, req, existente
          ? { tipo: 'contato.atualizado', alvo_tipo: 'contato', alvo_id: Number(contato.id), contato_id: Number(contato.id), resumo: 'Dados de uma conversa colada juntados ao contato' }
          : { tipo: 'contato.criado', alvo_tipo: 'contato', alvo_id: Number(contato.id), contato_id: Number(contato.id), resumo: 'Contato cadastrado a partir de uma conversa colada' });
        const efeito = existente ? null : { contato: await marca(trx, 'contatos', Number(contato.id)) };
        const fechada = await trx.atualizarSe(
          'acoes_agente',
          Number(a.id),
          {
            // `destino` `nenhum`: o Mensageiro não alcança mais o envelope, que agora aponta para o contato (e seu histórico).
            destino: 'nenhum', estado: 'executada', decisao: 'assumir', decidido_em: agora(), feito_em: agora(), aprovado_por_id: eu(req), efeito, sugestao: null,
            refs: { contato_id: Number(contato.id) }, por_que_parou: null, prazo_ate: null,
          },
          { estado: 'proposta' },
        );
        if (!fechada) return 'ja_confirmada' as const;
        // O texto colado é de terceiro: depois de confirmado, não há por que guardá-lo.
        await trx.atualizar(TABELA, Number(a.entrada_ref.id), { texto: null, texto_apagado_em: agora(), contato_id: Number(contato.id), confirmado_em: agora() });
        return { contato_id: Number(contato.id), junto: !!existente, novo: existente ? null : contato };
      });
    } catch (e) {
      // Outro cadastro com o mesmo telefone entrou entre a conferência e a gravação.
      if (violouUnico(e)) return erro(res, 409, 'DUPLICATA', 'Já existe um contato com este telefone. Confirme de novo para juntar.');
      throw e;
    }
    if (resultado === 'ja_confirmada') {
      const atual = await dados.buscar('acoes_agente', Number(a.id));
      return res.json({ contato_id: id(atual?.refs?.contato_id), repetido: true });
    }
    // A classificação do funil é derivada e se refaz sozinha: falhar aqui não desfaz o cadastro já confirmado.
    if (resultado.novo) await reclassificar(dados, resultado.contato_id).catch((e) => console.warn('[portal_corretor] reclassificar após conversa colada:', (e as Error)?.message));
    res.status(resultado.junto ? 200 : 201).json({ contato_id: resultado.contato_id, ...(resultado.junto ? { junto: true } : {}) });
  }),
);
