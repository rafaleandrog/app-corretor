import '@urbiverso/sdk/express';
import { centavosValidos, comissaoValorC, resolverComissao } from '../comum/crm';
import { Router, type Request } from 'express';
import type { HelperDados } from '@urbiverso/sdk';
import {
  CATEGORIAS_OBJECAO,
  comissaoDoNegocio,
  mandatoResumo,
  rodadaResumo,
  validadeDaUltimaProposta,
  CONFIG_NEGOCIADOR_PADRAO,
  DIRECOES,
  ENCERRADOS,
  ESTADOS_NEGOCIACAO,
  ESTILOS,
  GATILHOS,
  LIMITE_INSTRUCOES,
  MOTIVOS_PERDA,
  PLAYBOOK_OBJECOES_PADRAO,
  proximoCodigoNegociacao,
  rodadaDaProposta,
  semSigilo,
  validarMandato,
  type Concessao,
  type Direcao,
} from '../comum/negociacao';
import { mensagemDoEnvioAutomatico, validarMovimento, type MandatoMotor, type PropostaResumo, type ResultadoValidacao } from '../comum/negociador';
import { COMO_ESCREVER_DATA, instanteExistente, recusaDeData } from '../comum/data';
import { fusoUtilizavel, instanteNoDia, somarDias } from '../comum/fuso';
import { inicioDoMes } from '../comum/negociador-ajustes';
import type { Conducao } from '../comum/negociador-gatilhos';
import { assincrono, ehCorretor, erro, guardarCorretor, guardarNegociacao, id, negociacoesAtribuidas, primeiro, salvarUnico, soNegociador } from './acesso';
import { avisarNegociador, conducaoNova, MENSAGEM_SO_TITULAR, negociadoresDaConta, recusaPorNaoTitular, shellConfereNegociadores } from './negociador-padrao';
import { linkWhatsapp } from '../comum/pagina';
import { publicarEvento } from './eventos';
import { comAutonomiaPadrao } from './agentes-dados';
import { registrarMensagem } from './conversas';
import { tentarPortal } from './portal';
import { conducaoDa } from './negociador-persona';
import { contaDoRequest } from './vitrine';

// Negociação (bloco D1 da fase 1.6; spec 6.16, 7.1, 10.9.2, 10.9.3, 13 e Apêndice D). Só os dados e
// as rotas do corretor: o motor do Negociador (sugestão, validações de 10.9.7, envio pelo portal ou
// pelo Fazer agora) é o D2; o negociador humano, o D7. Sigilo (regra do dono): recuo, alvo e BATNA
// do vendedor só saem para a equipe do corretor nas duas rotas do mandato: GET /negociacoes/:id/mandato
// (corretor e negociador humano da negociação atribuída) e a resposta do PUT /negociacoes/:id/mandato
// (só o corretor, que devolve a versão que ele acabou de gravar), e o cartão `mandato_resumo` do
// detalhe (B6, alvo e recuo, mesmos papéis da rota do mandato). Toda outra resposta e todo evento
// passam por `semSigilo()`. O negociador humano (D7, papel `negociador`) passa só nas negociações
// atribuídas a ele (`guardarNegociacao`), lê o mandato completo (spec 11.6 e 14, "Mandato: ler") e a
// resposta do vendedor que ele registra passa pelas mesmas validações do Negociador IA (10.9.7).
export const negociacaoRotas = Router();
guardarNegociacao(negociacaoRotas);
// A decisão do proprietário (`PATCH /propostas/:id`) é só do corretor, na conta ativa.
guardarCorretor(negociacaoRotas, ['/propostas']);

/** O que é só do corretor (spec 14): o negociador humano recebe 403 `SO_O_CORRETOR`. */
export const MENSAGEM_SO_O_CORRETOR = 'Só o corretor da conta faz isto: o negociador conduz a negociação dentro do mandato.';

type Linha = Record<string, any>;

export const texto = (v: unknown, limite: number) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, limite) : null);
export const encerrada = (n: Linha) => (ENCERRADOS as readonly string[]).includes(n.estado);
const violouUnico = (e: unknown) => (e as { code?: string })?.code === '23505';

export const NAO_ENCONTRADA = 'Negociação não encontrada.';
export const MENSAGEM_ENCERRADA = 'Esta negociação já foi encerrada.';

/**
 * Publica um evento da negociação (segregado, payload só com ids). O `semSigilo` é a segunda trava:
 * o payload já nasce só com ids, mas um campo sigiloso nunca chega ao barramento, que os membros da
 * conta leem. A escrita já aconteceu: falha do barramento não desfaz nem derruba a resposta.
 */
export async function publicar(req: Request, tipo: string, payload: Record<string, number | null>) {
  try {
    await req.eventos?.publicar(tipo, semSigilo(payload));
  } catch (e) {
    console.warn(`[portal_corretor] evento ${tipo} não publicado: ${(e as Error).message}`);
  }
}

/**
 * O Portal do Cliente acompanha a negociação (D5, M5b): proposta, estado ou negociação nova mudam o que
 * o cliente vê. Sem derrubar a rota: a vitrine se refaz na próxima mudança, se falhar aqui.
 */
export async function portalDa(req: Request, negociacao: Linha | null | undefined) {
  if (negociacao?.contato_id) await tentarPortal(req.dados!, contaDoRequest(req), Number(negociacao.contato_id), undefined, { fuso: req.contexto?.fuso });
}

/**
 * Configuração do Negociador da conta, sem gravar (a linha nasce no primeiro PUT). `conta` é
 * obrigatória fora de rota (listener, SISTEMA): ali a leitura enxerga todas as contas.
 */
export async function configDaConta(dados: HelperDados, conta?: number) {
  const linha = await primeiro(dados, 'config_negociador', { chave: 'conta', ...(conta ? { conta_id: conta } : {}) });
  if (!linha) return { ...CONFIG_NEGOCIADOR_PADRAO, gatilhos: { ...CONFIG_NEGOCIADOR_PADRAO.gatilhos }, padrao: true };
  return {
    ligado: !!linha.ligado,
    conduz_padrao: linha.conduz_padrao,
    negociador_padrao_id: linha.negociador_padrao_id ?? null,
    gatilhos: { ...CONFIG_NEGOCIADOR_PADRAO.gatilhos, ...(linha.gatilhos ?? {}) },
    estilo: linha.estilo,
    instrucoes_corretor: linha.instrucoes_corretor ?? null,
    assinatura_humana: linha.assinatura_humana ?? null,
    versao: Number(linha.versao),
    padrao: false,
  };
}

/** Quem conduz a negociação nova desta conta, numa rota (D-94; o negociador padrão conferido no shell). */
export async function conducaoDaConta(req: Request, dados: HelperDados): Promise<Conducao> {
  return conducaoNova(req.shell, contaDoRequest(req), await configDaConta(dados));
}

/** Mandato vigente (o da `negociacoes.mandato_id`), com os campos sigilosos. Uso interno. */
export async function mandatoVigente(dados: HelperDados, negociacao: Linha): Promise<Linha | null> {
  if (!negociacao.mandato_id) return null;
  const m = await dados.buscar('mandatos_negociacao', Number(negociacao.mandato_id));
  return m && Number(m.negociacao_id) === Number(negociacao.id) ? normalizarMandato(m) : null;
}

/** A negociação em andamento (não encerrada) do negócio, se houver. */
async function negociacaoAberta(dados: HelperDados, negocioId: number, conta?: number): Promise<Linha | null> {
  const r = await dados.listar('negociacoes', { filtros: { negocio_id: negocioId, ...(conta ? { conta_id: conta } : {}) }, por_pagina: 100 });
  return r.dados.find((n) => !encerrada(n)) ?? null;
}

/** Maior id de proposta já gravada, de qualquer lado (0 sem nenhuma): o marco que a execução guarda em `entrada.propostas_ate`. */
export const ultimaPropostaId = (propostas: Linha[]) =>
  propostas.reduce((m, p) => (Number(p.id) > m ? Number(p.id) : m), 0);

/**
 * Sugestão superada: há execução mais nova na negociação, ou QUALQUER proposta (comprador, vendedor ou
 * proprietário) gravada depois dela — o motor sugeriu sem vê-la. `maisNovaId` é o id da execução mais
 * recente da negociação. Execução antiga, sem `propostas_ate`, cai na data de criação.
 */
export function sugestaoSuperada(execucao: Linha, maisNovaId: number, propostas: Linha[]): boolean {
  if (maisNovaId > Number(execucao.id)) return true;
  const marco = execucao.entrada?.propostas_ate;
  const desde = new Date(execucao.criado_em).getTime();
  return propostas.some((p) => (typeof marco === 'number' ? Number(p.id) > marco : new Date(p.criado_em).getTime() > desde));
}

/** O mandato no formato das validações de 10.9.7 (`comum/negociador.ts`). */
export function paraMotor(m: Linha | null): MandatoMotor | null {
  if (!m) return null;
  return {
    preco_pedido_c: Number(m.preco_pedido_c),
    alvo_c: Number(m.alvo_c),
    recuo_c: Number(m.recuo_c),
    batna_vendedor: m.batna_vendedor ?? null,
    concessoes: Array.isArray(m.concessoes) ? (m.concessoes as Concessao[]) : [],
    passo_max_pct: Number(m.passo_max_pct),
    rodadas_max: Number(m.rodadas_max),
    // `data` pode chegar como texto `AAAA-MM-DD` ou como Date: compara sempre o texto.
    validade: m.validade instanceof Date ? m.validade.toISOString().slice(0, 10) : String(m.validade).slice(0, 10),
    autonomia: m.autonomia,
    autorizacao_proprietario: m.autorizacao_proprietario ?? null,
    validade_contraproposta_horas: m.validade_contraproposta_horas ? Number(m.validade_contraproposta_horas) : null,
  };
}

/** A proposta no formato das validações de 10.9.7. */
export const paraResumo = (p: Linha): PropostaResumo => ({
  direcao: p.direcao as Direcao,
  valor_c: Number(p.valor_c),
  rodada: p.rodada ?? null,
  condicoes: p.condicoes ?? null,
  concessao: typeof p.concessao === 'string' ? p.concessao : null,
  contrapartida: typeof p.contrapartida === 'string' ? p.contrapartida : null,
  canal: p.canal ?? null,
  estado: p.estado ?? null,
});

/** `decimal` chega como texto do banco: a fração volta como número. */
function normalizarMandato(m: Linha): Linha {
  return { ...m, passo_max_pct: Number(m.passo_max_pct) };
}

/**
 * Nome do cliente e título e código do imóvel de cada negociação (#178), lidos pela conta ativa
 * (`req.dados`). Não são sigilosos: a lista e o cabeçalho de P15 e M8 mostram "Ana Ribeiro · Casa
 * 4 quartos, Jardim Botânico". Contato ou imóvel removido sai como `null`, e
 * `imovel_removido` diz que o imóvel saiu da carteira (#493: a tela mostra "Imóvel removido").
 */
export async function rotulosDasNegociacoes(dados: HelperDados, negociacoes: Linha[]) {
  const ids = (campo: string) => [...new Set(negociacoes.map((n) => Number(n[campo])).filter((v) => v > 0))];
  const [contatos, imoveis] = await Promise.all([
    ids('contato_id').length ? dados.varrerTudo('contatos', { filtros: { id: ids('contato_id').join(',') }, maximo: 500 }) : [],
    ids('imovel_id').length ? dados.varrerTudo('imoveis', { filtros: { id: ids('imovel_id').join(',') }, maximo: 500 }) : [],
  ]);
  const nome = new Map(contatos.map((c) => [Number(c.id), (c.nome as string) ?? null]));
  const imovel = new Map(imoveis.map((i) => [Number(i.id), i]));
  return (n: Linha) => {
    const im = imovel.get(Number(n.imovel_id));
    return { contato_nome: nome.get(Number(n.contato_id)) ?? null, imovel_titulo: (im?.titulo as string) ?? null, imovel_codigo: (im?.codigo as string) ?? null, imovel_removido: !!n.imovel_id && !im };
  };
}

negociacaoRotas.get(
  '/negociacoes',
  assincrono(async (req, res) => {
    const dados = req.dados!;
    const filtros: Record<string, unknown> = {};
    const estados = typeof req.query.estado === 'string' ? req.query.estado.split(',').filter((e) => (ESTADOS_NEGOCIACAO as readonly string[]).includes(e)) : [];
    if (estados.length) filtros.estado = estados.join(',');
    for (const chave of ['contato_id', 'negocio_id', 'imovel_id']) {
      const v = id(req.query[chave]);
      if (v) filtros[chave] = v;
    }
    const por_pagina = Math.min(100, id(req.query.por_pagina) ?? 50);
    const pagina = id(req.query.pagina) ?? 1;
    // Negociador humano (D7): só as negociações atribuídas a ele, ativas.
    if (soNegociador(req)) {
      const minhas = await negociacoesAtribuidas(dados, req.contexto!.usuario.id);
      if (!minhas.length) return res.json({ dados: [], total: 0, pagina, por_pagina, paginas: 0 });
      filtros.id = minhas.join(',');
    }
    const r = await dados.listar('negociacoes', { filtros, ordenar: 'atualizado_em', ordem: 'desc', pagina, por_pagina });
    const ids = r.dados.map((n) => n.id);
    const mandatos = r.dados.map((n) => n.mandato_id).filter(Boolean);
    const [todas, vigentes, rotulos] = await Promise.all([
      ids.length ? dados.varrerTudo('propostas', { filtros: { negociacao_id: ids.join(',') }, ordenar: 'id', ordem: 'desc', maximo: 5000 }) : [],
      mandatos.length ? dados.varrerTudo('mandatos_negociacao', { filtros: { id: mandatos.join(',') }, maximo: 100 }) : [],
      rotulosDasNegociacoes(dados, r.dados),
    ]);
    // A última oferta do comprador (× pedido) e a última rodada de qualquer lado ("há 2 dias", P15).
    const ultima = new Map<number, Linha>();
    const rodada = new Map<number, Linha>();
    for (const p of todas) {
      const n = Number(p.negociacao_id);
      if (!rodada.has(n)) rodada.set(n, p);
      if (p.direcao === 'comprador' && !ultima.has(n)) ultima.set(n, p);
    }
    // Da lista só sai o preço pedido do mandato (não é sigiloso): a tela mostra "última oferta × pedido".
    const pedido = new Map(vigentes.map((m) => [Number(m.id), Number(m.preco_pedido_c)]));
    const linhas = r.dados.map((n) => ({
      ...n,
      ultima_oferta_c: ultima.get(Number(n.id))?.valor_c ?? null,
      ultima_oferta_em: ultima.get(Number(n.id))?.criado_em ?? null,
      preco_pedido_c: n.mandato_id ? (pedido.get(Number(n.mandato_id)) ?? null) : null,
      ultima_rodada_em: rodada.get(Number(n.id))?.criado_em ?? null,
      // R5-F1: a mesma validade de `resumo.proposta_vale_ate` do detalhe (a coluna "Prazo" da lista).
      proposta_vale_ate: validadeDaUltimaProposta(rodada.has(Number(n.id)) ? [rodada.get(Number(n.id))!] : []),
      ...rotulos(n),
    }));
    res.json(semSigilo({ ...r, dados: linhas }));
  }),
);

negociacaoRotas.post(
  '/negociacoes',
  assincrono(async (req, res) => {
    if (!ehCorretor(req)) return erro(res, 403, 'SO_O_CORRETOR', MENSAGEM_SO_O_CORRETOR);
    const dados = req.dados!;
    const negocioId = id(req.body?.negocio_id);
    const imovelId = id(req.body?.imovel_id);
    if (!negocioId || !imovelId) return erro(res, 422, 'DADOS_INVALIDOS', 'Informe o negócio e o imóvel da negociação.');
    // `buscar` só enxerga a conta ativa: negócio ou imóvel de outra conta é "não encontrado".
    const [negocio, imovel] = await Promise.all([dados.buscar('negocios', negocioId), dados.buscar('imoveis', imovelId)]);
    if (!negocio) return erro(res, 404, 'NAO_ENCONTRADO', 'Negócio não encontrado.');
    if (!imovel) return erro(res, 404, 'NAO_ENCONTRADO', 'Imóvel não encontrado.');
    // Uma negociação em andamento por negócio (6.16): a encerrada não impede uma nova. A leitura aqui
    // só dá a mensagem com o código; quem garante é o único parcial do schema.json (negocio_id onde o
    // estado não é ganha nem perdida), que recusa a segunda criada ao mesmo tempo.
    const aberta = await negociacaoAberta(dados, negocioId);
    if (aberta) return erro(res, 409, 'NEGOCIACAO_EXISTENTE', `Este negócio já está em negociação (${aberta.codigo}).`);
    // Quem conduz: o pedido (ia ou corretor), ou o padrão da conta (D-94: o Negociador IA; com o padrão
    // `humano`, a pessoa escolhida em Ajustes › Equipe, já atribuída; desligado, o corretor).
    const pedida = req.body?.conduzida_por;
    if (pedida !== undefined && pedida !== 'ia' && pedida !== 'corretor') {
      return erro(res, 422, 'DADOS_INVALIDOS', 'Quem conduz: use ia ou corretor.');
    }
    const conducao = pedida !== undefined ? { conduzida_por: pedida as 'ia' | 'corretor', negociador_usuario_id: null } : await conducaoDaConta(req, dados);
    const r = await criarNegociacao(dados, { negocio, imovelId, conducao, atribuidaPor: req.contexto?.usuario.id ?? null, tentativas: 5 });
    if ('existente' in r) return erro(res, 409, 'NEGOCIACAO_EXISTENTE', `Este negócio já está em negociação (${r.existente.codigo}).`);
    // Removido entre a leitura acima e a trava dele: como se já não estivesse lá.
    if ('imovel_removido' in r) return erro(res, 404, 'NAO_ENCONTRADO', 'Imóvel não encontrado.');
    if ('codigo_repetido' in r) return erro(res, 409, 'CODIGO_REPETIDO', 'Não foi possível gerar o código agora. Tente de novo.');
    await depoisDeCriar(req, r.negociacao);
    return res.status(201).json(semSigilo(r.negociacao));
  }),
);

/**
 * O que segue a criação da negociação numa rota: o evento (só ids), o portal do cliente e, se ela nasceu
 * atribuída a um negociador humano, o aviso direto a ele (`req.notificacoes`, nunca evento segregado).
 */
export async function depoisDeCriar(req: Request, negociacao: Linha) {
  await publicar(req, 'negociacao_iniciada', { negociacao_id: Number(negociacao.id), negocio_id: Number(negociacao.negocio_id) });
  // D-127: a conversa do cliente ganha o aviso de sistema "Negociação aberta" (como "assumiu a conversa").
  // Falha aqui não desfaz a negociação: a conversa é um registro a mais.
  if (negociacao.contato_id) {
    try {
      await registrarMensagem(req.dados!, {
        contato_id: Number(negociacao.contato_id), direcao: 'saida', autor_tipo: 'sistema', canal: 'sistema', tipo: 'sistema',
        conteudo: `Negociação aberta (${negociacao.codigo})`, dados: { negociacao_id: Number(negociacao.id) },
      });
    } catch (e) {
      console.warn(`[portal_corretor] aviso da negociação na conversa não gravado: ${(e as Error).message}`);
    }
  }
  await portalDa(req, negociacao);
  if (negociacao.conduzida_por === 'humano' && negociacao.negociador_usuario_id) {
    await avisarNegociador(req.notificacoes, Number(negociacao.negociador_usuario_id), negociacao);
  }
}

export type ResultadoCriacao = { negociacao: Linha } | { existente: Linha } | { codigo_repetido: true } | { imovel_removido: true };

/**
 * Cria a negociação de um negócio (6.16), com quem conduz já decidido. Uma em andamento por negócio:
 * a encerrada não impede uma nova. A leitura antes só dá a mensagem; quem garante é o único parcial do
 * schema.json, que recusa a segunda criada ao mesmo tempo. `conta` é obrigatória fora de rota (listener
 * em SISTEMA, onde a leitura enxerga todas as contas). Com `tentativas: 1` (dentro da transação do
 * listener) a violação de único sobe: quem chama repete o bloco inteiro, e na segunda vez a negociação
 * já existe. Nascendo com um negociador humano, grava também a atribuição ativa dele: as duas linhas
 * existem juntas ou nenhuma. `aoGravar` (o gatilho da etapa Proposta: a tarefa do mandato) entra no
 * mesmo bloco: ou a negociação nasce com o que vem junto, ou nada nasce. Na rota (`tentativas` > 1,
 * `dados` solto) esse bloco vai numa `transaction()` própria, e a falha desfaz tudo antes da releitura,
 * feita fora dela. No listener (`tentativas: 1`) `dados` já é a transação do `comConta`, que desfaz
 * tudo se algo lança: lá não se abre outra (aninhar `transaction()` não é contrato do SDK).
 *
 * O imóvel é travado antes de gravar (#493), como na remoção dele: os dois se enfileiram, e nunca nasce
 * negociação de imóvel que acabou de sair (`imovel_removido`).
 *
 * Corrida na rota: o contrato da `transaction()` promete o `ROLLBACK`, não que o erro do banco chegue
 * com o `code` 23505. Por isso, depois de qualquer falha, quem decide é a releitura, não o código do
 * erro: outra negociação em andamento do negócio → `existente`; o código tentado agora é de outra
 * linha → tenta o próximo; nenhum dos dois → a falha era outra, e sobe como veio.
 */
export async function criarNegociacao(
  dados: HelperDados,
  o: {
    negocio: Linha;
    imovelId: number;
    conducao: Conducao;
    atribuidaPor: number | null;
    conta?: number;
    tentativas: number;
    aoGravar?: (h: HelperDados, negociacao: Linha) => Promise<void>;
  },
): Promise<ResultadoCriacao> {
  const negocioId = Number(o.negocio.id);
  const daConta = o.conta ? { conta_id: o.conta } : {};
  const aberta = await negociacaoAberta(dados, negocioId, o.conta);
  if (aberta) return { existente: aberta };
  const humano = o.conducao.conduzida_por === 'humano' && !!o.conducao.negociador_usuario_id;
  for (let tentativa = 0; tentativa < o.tentativas; tentativa++) {
    const codigos = (await dados.listar('negociacoes', { filtros: { ...daConta, 'codigo[busca]': 'NG-' }, ordenar: 'id', ordem: 'desc', por_pagina: 200 })).dados.map((n) => n.codigo);
    const codigo = proximoCodigoNegociacao(codigos);
    const gravar = async (h: HelperDados): Promise<ResultadoCriacao> => {
      if (!(await h.buscar('imoveis', o.imovelId, { travar: true }))) return { imovel_removido: true };
      // Relida sob a trava: outra tela pode ter aberto a do mesmo negócio enquanto esta esperava.
      const outra = await negociacaoAberta(h, negocioId, o.conta);
      if (outra) return { existente: outra };
      const negociacao = await h.criar('negociacoes', {
        codigo,
        negocio_id: negocioId,
        imovel_id: o.imovelId,
        contato_id: o.negocio.contato_id,
        estado: 'ativa',
        conduzida_por: humano ? 'humano' : o.conducao.conduzida_por === 'humano' ? 'corretor' : o.conducao.conduzida_por,
        rodadas: 0,
        ...(humano ? { negociador_usuario_id: o.conducao.negociador_usuario_id } : {}),
      });
      if (humano) {
        await h.criar('atribuicoes_negociacao', { negociacao_id: negociacao.id, usuario_id: o.conducao.negociador_usuario_id, atribuida_por: o.atribuidaPor, ativa: true });
      }
      if (o.aoGravar) await o.aoGravar(h, negociacao);
      return { negociacao };
    };
    try {
      return o.tentativas > 1 ? await dados.transaction(gravar) : await gravar(dados);
    } catch (e) {
      if (o.tentativas === 1) throw e;
      // Dois únicos na tabela: o da negociação em andamento por negócio (outra tela criou agora) e o do
      // `codigo` (tenta outro). Relê para saber qual foi, sem depender do nome do índice nem do `code`.
      const outra = await negociacaoAberta(dados, negocioId, o.conta);
      if (outra) return { existente: outra };
      const tomado = await dados.listar('negociacoes', { filtros: { ...daConta, codigo }, por_pagina: 1 });
      if (!tomado.dados.length) throw e;
    }
  }
  return { codigo_repetido: true };
}

negociacaoRotas.get(
  '/negociacoes/:id',
  assincrono(async (req, res) => {
    const dados = req.dados!;
    const nid = id(req.params.id);
    const negociacao = nid ? await dados.buscar('negociacoes', nid) : null;
    if (!negociacao) return erro(res, 404, 'NAO_ENCONTRADO', NAO_ENCONTRADA);
    const [mandato, propostas, objecoes, execucoes, rotulos] = await Promise.all([
      mandatoVigente(dados, negociacao),
      dados.varrerTudo('propostas', { filtros: { negociacao_id: nid }, ordenar: 'id', ordem: 'asc', maximo: 500 }),
      dados.varrerTudo('objecoes_detectadas', { filtros: { negociacao_id: nid }, ordenar: 'id', ordem: 'asc', maximo: 500 }),
      dados.listar('negociador_execucoes', { filtros: { negociacao_id: nid }, ordenar: 'id', ordem: 'desc', por_pagina: 20 }),
      rotulosDasNegociacoes(dados, [negociacao]),
    ]);
    // Para a tela (P15): a última fala do cliente registrada e a sugestão do Negociador que espera o
    // corretor. A saída gravada já é a guardável (o que vazaria o sigilo foi retido no motor, D2).
    // Só a execução MAIS RECENTE, pendente e sem proposta (de qualquer lado) depois dela: a superada não aparece.
    const fala = execucoes.dados.find((e) => e.mensagem_cliente);
    const ultima = execucoes.dados[0];
    const pendente = ultima?.decisao === 'pendente' && !sugestaoSuperada(ultima, Number(ultima.id), propostas) ? ultima : null;
    const sugestao = pendente
      ? { execucao_id: pendente.id, resposta: pendente.saida ?? null, validacoes: pendente.validacoes?.verificacoes ?? [], bloqueado_por: pendente.bloqueado_por ?? null, criado_em: pendente.criado_em }
      : null;
    // Resumo da tela do Negócio (B6): rodada, validade da última proposta e a comissão deste negócio
    // (nunca ponderada pela etapa). Nada sigiloso.
    const negocio = negociacao.negocio_id ? await dados.buscar('negocios', Number(negociacao.negocio_id)) : null;
    const resumo = {
      rodada: rodadaResumo(negociacao.rodadas, mandato?.rodadas_max),
      proposta_vale_ate: validadeDaUltimaProposta(propostas),
      comissao_negocio: comissaoDoNegocio(negocio),
    };
    // O mandato aparece em `mandato` sem recuo, alvo nem BATNA (o completo é a rota /mandato). O cartão
    // "O que o proprietário aceita" (`mandato_resumo`, com alvo e recuo) entra DEPOIS de `semSigilo()`,
    // só para o corretor e o negociador humano (a guarda já o restringiu à negociação atribuída, D-112).
    // Qualquer outro papel não chega aqui (guarda `corretor`/`negociador`); mesmo assim, sem a chave.
    // Quem conduz (B14, para a tela do Negócio): o Negociador de fora, o motor do app, a pessoa ou o corretor.
    const conducao = await conducaoDa(dados, contaDoRequest(req), negociacao, (await configDaConta(dados)).ligado);
    const corpo = semSigilo({ ...negociacao, ...rotulos(negociacao), mandato, propostas, objecoes, ultima_fala: fala ? { texto: fala.mensagem_cliente, em: fala.criado_em } : null, sugestao, resumo, conducao });
    const veMandato = ehCorretor(req) || soNegociador(req);
    res.json(veMandato ? { ...corpo, mandato_resumo: mandatoResumo(mandato) } : corpo);
  }),
);

negociacaoRotas.patch(
  '/negociacoes/:id',
  assincrono(async (req, res) => {
    const dados = req.dados!;
    const nid = id(req.params.id);
    const atual = nid ? await dados.buscar('negociacoes', nid) : null;
    if (!atual) return erro(res, 404, 'NAO_ENCONTRADO', NAO_ENCONTRADA);
    if (encerrada(atual)) return erro(res, 409, 'NEGOCIACAO_ENCERRADA', MENSAGEM_ENCERRADA);
    const b = (req.body ?? {}) as Record<string, unknown>;
    // O negociador humano só atualiza a leitura do comprador: encerrar (o valor final e o motivo) e
    // trocar quem conduz são do corretor (spec 14; o aceite final e a decisão do proprietário, D-98).
    if (soNegociador(req) && ['estado', 'conduzida_por', 'valor_final_c', 'motivo_perda'].some((c) => b[c] !== undefined)) {
      return erro(res, 403, 'SO_O_CORRETOR', MENSAGEM_SO_O_CORRETOR);
    }
    const mudancas: Record<string, unknown> = {};
    const erros: string[] = [];
    if (b.estado !== undefined) {
      if (!(ESTADOS_NEGOCIACAO as readonly unknown[]).includes(b.estado)) erros.push('estado: valor desconhecido.');
      else mudancas.estado = b.estado;
    }
    if (b.conduzida_por !== undefined) {
      if (b.conduzida_por !== 'ia' && b.conduzida_por !== 'corretor') erros.push('conduzida_por: use ia ou corretor.');
      else mudancas.conduzida_por = b.conduzida_por;
    }
    for (const campo of ['teto_estimado_comprador_c', 'valor_final_c']) {
      if (b[campo] === undefined) continue;
      if (b[campo] !== null && !(centavosValidos(b[campo]) || b[campo] === 0)) erros.push(`${campo}: use centavos (inteiro, até R$ 21.474.836,47).`);
      else mudancas[campo] = b[campo];
    }
    if (b.fonte_estimativa !== undefined) mudancas.fonte_estimativa = texto(b.fonte_estimativa, 300);
    if (b.batna_estimada_comprador !== undefined) mudancas.batna_estimada_comprador = texto(b.batna_estimada_comprador, 500);
    if (b.motivo_perda !== undefined) {
      if (b.motivo_perda !== null && !(MOTIVOS_PERDA as readonly unknown[]).includes(b.motivo_perda)) erros.push('motivo_perda: valor desconhecido.');
      else mudancas.motivo_perda = b.motivo_perda;
    }
    if (erros.length) return erro(res, 422, 'DADOS_INVALIDOS', 'Confira a negociação.', erros);
    if (!Object.keys(mudancas).length) return erro(res, 422, 'DADOS_INVALIDOS', 'Nada para alterar.');
    const fim = mudancas.estado === 'ganha' || mudancas.estado === 'perdida';
    // O valor que fica gravado é o do pedido quando ele traz o campo (null inclusive), senão o atual.
    const final = (campo: string) => (campo in mudancas ? mudancas[campo] : atual[campo]);
    const condicoes: Record<string, unknown> = { estado: atual.estado };
    if (mudancas.estado === 'ganha') {
      if (!(Number(final('valor_final_c')) > 0)) return erro(res, 422, 'DADOS_INVALIDOS', 'Para encerrar como ganha, informe o valor final.');
      // Apoiado no valor já gravado: outro PATCH não pode apagá-lo entre a leitura e esta escrita.
      if (!('valor_final_c' in mudancas)) condicoes.valor_final_c = atual.valor_final_c;
    }
    if (mudancas.estado === 'perdida') {
      if (!final('motivo_perda')) return erro(res, 422, 'DADOS_INVALIDOS', 'Para encerrar como perdida, informe o motivo.');
      if (!('motivo_perda' in mudancas)) condicoes.motivo_perda = atual.motivo_perda;
    }
    if (fim) mudancas.encerrada_em = new Date();
    // Condicionada ao estado lido (e ao valor ou motivo em que o encerramento se apoia): dois
    // encerramentos simultâneos não publicam duas vezes, e nenhum grava ganha sem valor.
    const salva = await dados.atualizarSe('negociacoes', nid!, mudancas, condicoes);
    if (!salva) return erro(res, 409, 'NEGOCIACAO_ALTERADA', 'A negociação mudou enquanto você editava. Abra de novo.');
    if (fim) await publicar(req, 'negociacao_encerrada', { negociacao_id: nid! });
    // Ganha: o valor final vira o valor do negócio, e a comissão prevista sai dele (P15, "Encerrar").
    const comissao_prevista_c = mudancas.estado === 'ganha' ? await comissaoPrevista(dados, salva) : null;
    await portalDa(req, salva);
    res.json(semSigilo({ ...salva, comissao_prevista_c }));
  }),
);

/**
 * Negociação ganha (P15, "Encerrar"): o valor final vira o valor do negócio pela regra da edição
 * (`resolverComissao`: com percentual, a comissão em reais é recalculada; só em reais, ela fica). Se
 * `resolverComissao` recusar (ex.: comissão em reais maior que o novo valor), grava só o valor do
 * negócio, sem mexer na comissão. Devolve a comissão prevista do negócio já atualizado, via
 * `comissaoValorC`, em centavos (null sem negócio, sem valor final ou sem comissão).
 */
export async function comissaoPrevista(dados: HelperDados, negociacao: Linha): Promise<number | null> {
  const valor = Number(negociacao.valor_final_c);
  const negocio = negociacao.negocio_id ? await dados.buscar('negocios', Number(negociacao.negocio_id)) : null;
  if (!negocio || !(valor > 0)) return null;
  // O valor final vira o valor do negócio pela mesma regra da edição (#282): com percentual, a comissão
  // em reais é recalculada sobre ele; com comissão só em reais, ela fica e o percentual acompanha.
  if (Number(negocio.valor_estimado_c) !== valor) {
    const r = resolverComissao(
      { valor_estimado_c: negocio.valor_estimado_c ?? null, comissao_pct: negocio.comissao_pct ?? null, comissao_valor_c: negocio.comissao_valor_c ?? null },
      { valor_estimado: valor / 100 },
    );
    const mudar = r.ok ? r.mudar : { valor_estimado_c: valor };
    await dados.atualizar('negocios', Number(negocio.id), mudar);
    Object.assign(negocio, mudar);
  }
  const prevista = comissaoValorC(negocio.valor_estimado_c, negocio.comissao_pct, negocio.comissao_valor_c);
  return prevista || null;
}

const DECISOES_PROPRIETARIO = ['aceita', 'recusa', 'contraproposta'] as const;

/**
 * Decisão do proprietário sobre o acordo levado a ele (P15, "Registrar decisão"; D-15, D-98): só o
 * corretor registra. Aceita encerra a negociação como ganha pelo valor da proposta (com a comissão
 * prevista); recusa e contraproposta do proprietário devolvem a negociação ao corretor, e a
 * contraproposta vira uma rodada do proprietário na escada. Evento `proposta_decidida`, só ids.
 */
negociacaoRotas.patch(
  '/propostas/:id',
  assincrono(async (req, res) => {
    if (!ehCorretor(req)) return erro(res, 403, 'SO_O_CORRETOR', MENSAGEM_SO_O_CORRETOR);
    const dados = req.dados!;
    const pid = id(req.params.id);
    const proposta = pid ? await dados.buscar('propostas', pid) : null;
    if (!proposta) return erro(res, 404, 'NAO_ENCONTRADO', 'Proposta não encontrada.');
    const nid = Number(proposta.negociacao_id);
    const b = (req.body ?? {}) as Record<string, unknown>;
    if (!(DECISOES_PROPRIETARIO as readonly unknown[]).includes(b.decisao)) return erro(res, 422, 'DADOS_INVALIDOS', 'decisao: use aceita, recusa ou contraproposta.');
    if (b.decisao === 'contraproposta' && !centavosValidos(b.valor_c)) return erro(res, 422, 'DADOS_INVALIDOS', 'Informe o valor da contraproposta do proprietário.');
    const r = await dados.transaction(async (trx) => {
      const viva = await trx.buscar('negociacoes', nid, { travar: true });
      if (!viva) return { recusa: 404 as const };
      if (encerrada(viva)) return { recusa: 'encerrada' as const };
      if (viva.estado !== 'aguardando_proprietario') return { recusa: 'sem_acordo' as const };
      const atual = await trx.buscar('propostas', pid!);
      if (!atual || atual.direcao !== 'comprador' || atual.estado !== 'aceita') return { recusa: 'proposta' as const };
      if (b.decisao === 'aceita') {
        const salva = await trx.atualizar('negociacoes', nid, { estado: 'ganha', valor_final_c: Number(atual.valor_c), encerrada_em: new Date() });
        return { negociacao: salva ?? viva, nova: null };
      }
      if (b.decisao === 'contraproposta' && (await semImovel(trx, viva))) return { recusa: 'imovel_removido' as const };
      await trx.atualizar('propostas', pid!, { estado: 'recusada' });
      let nova: Linha | null = null;
      if (b.decisao === 'contraproposta') {
        const g = await gravarPropostaTravada(trx, nid, {
          direcao: 'proprietario',
          autor_tipo: 'proprietario',
          autor_usuario_id: req.contexto?.usuario.id ?? null,
          valor_c: b.valor_c as number,
          condicoes: texto(b.condicoes, 500),
          concessao: null,
          contrapartida: null,
          validade_ate: null,
          canal: 'registro',
          estado: 'registrada',
        });
        if (!('proposta' in g)) throw new Error(`negociação ${nid} recusou a proposta sob a própria trava`);
        nova = g.proposta;
      }
      const salva = await trx.atualizar('negociacoes', nid, { estado: 'aguardando_corretor' });
      return { negociacao: salva ?? viva, nova };
    });
    if ('recusa' in r) {
      if (r.recusa === 404) return erro(res, 404, 'NAO_ENCONTRADO', NAO_ENCONTRADA);
      if (r.recusa === 'encerrada') return erro(res, 409, 'NEGOCIACAO_ENCERRADA', MENSAGEM_ENCERRADA);
      if (r.recusa === 'imovel_removido') return erro(res, 409, 'IMOVEL_REMOVIDO', MENSAGEM_IMOVEL_REMOVIDO);
      if (r.recusa === 'sem_acordo') return erro(res, 409, 'SEM_ACORDO', 'Esta negociação não está aguardando o proprietário.');
      return erro(res, 409, 'PROPOSTA_INDISPONIVEL', 'A decisão do proprietário é sobre a proposta do comprador aceita por você.');
    }
    await publicar(req, 'proposta_decidida', { negociacao_id: nid, proposta_id: pid! });
    let comissao_prevista_c: number | null = null;
    if (b.decisao === 'aceita') {
      await publicar(req, 'negociacao_encerrada', { negociacao_id: nid });
      comissao_prevista_c = await comissaoPrevista(dados, r.negociacao);
    }
    await portalDa(req, r.negociacao);
    res.json(semSigilo({ ok: true, decisao: b.decisao, negociacao: r.negociacao, proposta: r.nova, comissao_prevista_c }));
  }),
);

// Com a resposta do PUT abaixo, as únicas que devolvem recuo, alvo e BATNA do vendedor: à equipe do
// corretor. O negociador humano (D7) lê o mandato completo, só da negociação atribuída a ele (a guarda
// `guardarNegociacao` responde 404 nas outras), como o corretor (spec 11.6 e 14, "Mandato: ler").
negociacaoRotas.get(
  '/negociacoes/:id/mandato',
  assincrono(async (req, res) => {
    const dados = req.dados!;
    const nid = id(req.params.id);
    const negociacao = nid ? await dados.buscar('negociacoes', nid) : null;
    if (!negociacao) return erro(res, 404, 'NAO_ENCONTRADO', NAO_ENCONTRADA);
    const versoes = await dados.varrerTudo('mandatos_negociacao', { filtros: { negociacao_id: nid }, ordenar: 'versao', ordem: 'desc', maximo: 200 });
    const corpo = { vigente: await mandatoVigente(dados, negociacao), versoes: versoes.map(normalizarMandato) };
    res.json(corpo);
  }),
);

negociacaoRotas.put(
  '/negociacoes/:id/mandato',
  assincrono(async (req, res) => {
    // Mudar o mandato é só do corretor (D-15, D-98).
    if (!ehCorretor(req)) return erro(res, 403, 'SO_O_CORRETOR', MENSAGEM_SO_O_CORRETOR);
    const dados = req.dados!;
    const nid = id(req.params.id);
    const negociacao = nid ? await dados.buscar('negociacoes', nid) : null;
    if (!negociacao) return erro(res, 404, 'NAO_ENCONTRADO', NAO_ENCONTRADA);
    if (encerrada(negociacao)) return erro(res, 409, 'NEGOCIACAO_ENCERRADA', MENSAGEM_ENCERRADA);
    const v = validarMandato(await comAutonomiaPadrao(dados, negociacao, (req.body ?? {}) as Record<string, unknown>));
    if (!v.ok) return res.status(v.status).json({ erro: true, codigo: v.codigo, motivo: v.motivo, mensagem: v.mensagem, ...(v.detalhes ? { detalhes: v.detalhes } : {}) });
    // Validade no passado (#340): o mandato já nasceria vencido e todo envio pararia em MANDATO_VENCIDO.
    // Mesmo dia civil da conta da garantia do envio (vence quando `validade < hoje`): hoje ainda vale.
    const hojeNaConta = new Date().toLocaleDateString('sv-SE', { timeZone: req.contexto?.fuso || 'America/Sao_Paulo' });
    if (String(v.dados.validade) < hojeNaConta) return erro(res, 422, 'DADOS_INVALIDOS', 'validade: a data já passou; use hoje ou uma data futura.');
    // Autorização por anexo: o documento é uma mídia tipo documento do MESMO imóvel da negociação (não há
    // armazenamento próprio; o documento entra pela ficha do imóvel). `buscar` só enxerga a conta ativa.
    // A mídia é relida DENTRO da transação, com a negociação e a própria mídia travadas (F2, #134): a
    // remoção da mídia trava a mesma linha, então ou ela apaga antes (e aqui a mídia some: 422) ou espera
    // este mandato gravar (e lá recusa: 409). Ordem de trava: negociação, depois mídia.
    const aut = v.dados.autorizacao_proprietario as { tipo: string; arquivo_id: number | null } | null;
    const ANEXO_INVALIDO = 'O documento da autorização tem de ser um documento anexado a este imóvel (ficha do imóvel › Arquivos).';
    // Cada alteração é uma versão nova; as anteriores ficam (histórico). A vigente é a da negociação.
    let resultado: { mandato: Linha } | { recusa: 'encerrada' | 'anexo' | 'sumiu' };
    try {
      resultado = await dados.transaction(async (trx) => {
        const viva = await trx.buscar('negociacoes', nid!, { travar: true });
        if (!viva) return { recusa: 'sumiu' as const };
        if (encerrada(viva)) return { recusa: 'encerrada' as const };
        if (aut?.tipo === 'anexo') {
          const midia = await trx.buscar('imovel_midias', Number(aut.arquivo_id), { travar: true });
          if (!midia || midia.tipo !== 'documento' || Number(midia.imovel_id) !== Number(viva.imovel_id)) return { recusa: 'anexo' as const };
        }
        const ultima = (await trx.listar('mandatos_negociacao', { filtros: { negociacao_id: nid }, ordenar: 'versao', ordem: 'desc', por_pagina: 1 })).dados[0];
        const criado = await trx.criar('mandatos_negociacao', {
          ...v.dados,
          negociacao_id: nid,
          versao: (ultima ? Number(ultima.versao) : 0) + 1,
          alterado_por_id: req.contexto?.usuario.id ?? null,
        });
        await trx.atualizar('negociacoes', nid!, { mandato_id: criado.id });
        return { mandato: criado };
      });
    } catch (e) {
      if (!violouUnico(e)) throw e;
      return erro(res, 409, 'MANDATO_ALTERADO', 'O mandato foi alterado agora por outra tela. Abra de novo.');
    }
    if ('recusa' in resultado) {
      if (resultado.recusa === 'sumiu') return erro(res, 404, 'NAO_ENCONTRADO', NAO_ENCONTRADA);
      if (resultado.recusa === 'encerrada') return erro(res, 409, 'NEGOCIACAO_ENCERRADA', MENSAGEM_ENCERRADA);
      return erro(res, 422, 'DADOS_INVALIDOS', ANEXO_INVALIDO);
    }
    const mandato = resultado.mandato;
    // Sem valores: só os ids (13.1).
    await publicar(req, 'mandato_alterado', { negociacao_id: nid!, mandato_id: mandato.id });
    // Ao corretor que gravou, a versão completa (com recuo, alvo e BATNA), como no GET do mandato.
    res.json(normalizarMandato(mandato));
  }),
);

negociacaoRotas.get(
  '/negociacoes/:id/propostas',
  assincrono(async (req, res) => {
    const dados = req.dados!;
    const nid = id(req.params.id);
    const negociacao = nid ? await dados.buscar('negociacoes', nid) : null;
    if (!negociacao) return erro(res, 404, 'NAO_ENCONTRADO', NAO_ENCONTRADA);
    const propostas = await dados.varrerTudo('propostas', { filtros: { negociacao_id: nid }, ordenar: 'id', ordem: 'asc', maximo: 500 });
    res.json(semSigilo({ dados: propostas }));
  }),
);

export interface NovaProposta {
  direcao: Direcao;
  autor_tipo: string;
  autor_usuario_id: number | null;
  valor_c: number;
  condicoes: string | null;
  concessao: string | null;
  contrapartida: string | null;
  validade_ate: Date | null;
  canal: string;
  estado: string;
}

/**
 * `propostas.concessao` e `contrapartida` são colunas `json` (JSONB): a string crua chega ao banco como
 * texto a interpretar e "Prazo de entrega" não é JSON (#337, o 500). Codificada, vira o valor JSON
 * string, e a leitura devolve a mesma string de antes. Sem mudança de schema.
 */
const textoEmJson = (v: string | null): string | null => (v === null ? null : JSON.stringify(v));

/** O imóvel da negociação já saiu da carteira (dado de antes de #493): dá para encerrar, não para negociar mais. */
export const semImovel = async (dados: HelperDados, n: Linha): Promise<boolean> => !!n.imovel_id && !(await dados.buscar('imoveis', Number(n.imovel_id)));
export const MENSAGEM_IMOVEL_REMOVIDO = 'O imóvel desta negociação foi removido: não dá para registrar nem enviar proposta. Encerre a negociação.';

/**
 * Grava uma proposta dentro de uma transação já aberta: trava a negociação ANTES de contar
 * (banco-de-dados.md, Trava de linha), calcula a rodada e materializa `rodadas`. Duas propostas ao
 * mesmo tempo se enfileiram aqui, e a segunda conta já com a primeira. Relida travada, ninguém a
 * encerra entre esta checagem e a escrita. Usada pelo registro do corretor e pelo envio do Negociador.
 */
export async function gravarPropostaTravada(
  trx: HelperDados,
  nid: number,
  nova: NovaProposta,
  validar?: (trx: HelperDados, viva: Linha, anteriores: Linha[]) => Promise<ResultadoValidacao | null>,
): Promise<{ recusa: 404 | 409 | 'imovel_removido' } | { recusa: 'bloqueado'; validacao: ResultadoValidacao } | { proposta: Linha; negociacao: Linha }> {
  const viva = await trx.buscar('negociacoes', nid, { travar: true });
  if (!viva) return { recusa: 404 };
  if (encerrada(viva)) return { recusa: 409 };
  if (await semImovel(trx, viva)) return { recusa: 'imovel_removido' };
  const anteriores = await trx.varrerTudo('propostas', { filtros: { negociacao_id: nid }, ordenar: 'id', ordem: 'asc', maximo: 500 });
  // Validação opcional sob a mesma trava (mandato e propostas lidos aqui): reprovada, nada é gravado.
  const validacao = validar ? await validar(trx, viva, anteriores) : null;
  if (validacao && !validacao.ok) return { recusa: 'bloqueado', validacao };
  const rodada = rodadaDaProposta(anteriores.map((p) => p.direcao as Direcao), nova.direcao);
  const proposta = await trx.criar('propostas', {
    negociacao_id: nid,
    rodada,
    ...nova,
    concessao: textoEmJson(nova.concessao),
    contrapartida: textoEmJson(nova.contrapartida),
  });
  // `rodadas` é materializado a cada proposta (6.16), lido da linha travada: nunca regride.
  if (rodada > Number(viva.rodadas ?? 0)) await trx.atualizar('negociacoes', nid, { rodadas: rodada });
  return { proposta, negociacao: viva };
}

// Quem é o autor de cada direção no registro feito pelo corretor (o Negociador grava as suas no D2).
const AUTOR_DO_REGISTRO: Record<Direcao, string> = { comprador: 'cliente', vendedor: 'corretor', proprietario: 'proprietario' };

negociacaoRotas.post(
  '/negociacoes/:id/propostas',
  assincrono(async (req, res) => {
    const dados = req.dados!;
    const nid = id(req.params.id);
    const negociacao = nid ? await dados.buscar('negociacoes', nid) : null;
    if (!negociacao) return erro(res, 404, 'NAO_ENCONTRADO', NAO_ENCONTRADA);
    if (encerrada(negociacao)) return erro(res, 409, 'NEGOCIACAO_ENCERRADA', MENSAGEM_ENCERRADA);
    const b = (req.body ?? {}) as Record<string, unknown>;
    const erros: string[] = [];
    if (!(DIRECOES as readonly unknown[]).includes(b.direcao)) erros.push('direcao: use comprador, vendedor ou proprietario.');
    if (!centavosValidos(b.valor_c)) erros.push('valor_c: informe o valor em centavos (até R$ 21.474.836,47).');
    let validadeInformada: Date | null = null;
    if (b.validade_ate !== undefined && b.validade_ate !== null) {
      // Só o dia vale até o fim dele no fuso da conta: à meia-noite em UTC ele cairia na véspera (#499).
      const escrita = typeof b.validade_ate === 'string' ? b.validade_ate : '';
      let d = instanteExistente(escrita);
      if (d && !escrita.includes('T')) d = new Date(instanteNoDia(somarDias(escrita, 1), 0, fusoUtilizavel(req.contexto?.fuso) ?? 'America/Sao_Paulo').getTime() - 1000);
      if (!d) erros.push(recusaDeData('Vale até', escrita, `validade_ate: data inválida. ${COMO_ESCREVER_DATA}`));
      // Proposta que já nasce vencida não se registra (#319): a regra "Proposta que vence" nunca a veria e o
      // aceite a recusaria (PROPOSTA_VENCIDA). Use uma data futura, ou deixe sem validade.
      else if (d.getTime() <= Date.now()) erros.push('A data de “Vale até” já passou. Escolha uma data futura ou deixe em branco.');
      else validadeInformada = d;
    }
    for (const campo of ['concessao', 'contrapartida']) {
      if (b[campo] !== undefined && b[campo] !== null && typeof b[campo] !== 'string') erros.push(`${campo}: use texto.`);
    }
    if (erros.length) return erro(res, 422, 'DADOS_INVALIDOS', 'Confira a proposta.', erros);
    // A decisão do proprietário é registrada só pelo corretor (spec 14).
    const humano = soNegociador(req);
    if (humano && b.direcao === 'proprietario') return erro(res, 403, 'SO_O_CORRETOR', MENSAGEM_SO_O_CORRETOR);
    // Registro (o que aconteceu fora do app) ou envio da contraproposta do vendedor pelo portal ou pelo
    // Fazer agora (D-120, "Nova contraproposta"): o envio passa pelas validações de 10.9.7 no código.
    const canal = b.canal ?? 'registro';
    if (canal !== 'registro' && canal !== 'portal' && canal !== 'wa_me') {
      return erro(res, 422, 'CANAL_INDISPONIVEL', 'Canal: use registro, portal ou wa_me (Fazer agora). O WhatsApp do app ainda não existe.');
    }
    const envio = canal !== 'registro';
    if (envio && b.direcao !== 'vendedor') return erro(res, 422, 'DADOS_INVALIDOS', 'Só a contraproposta do vendedor sai pelo portal ou pelo Fazer agora.');
    // Com o acordo levado ao proprietário, nenhuma contraproposta sai até a decisão dele. Esta leitura é
    // só o atalho; quem decide é a linha relida sob a trava (no `validar` abaixo), porque o "Aceitar
    // acordo" pode entrar entre esta leitura e a transação.
    const ACORDO_PROPOSTO = 'O acordo está com o proprietário: registre a decisão dele antes de enviar outra contraproposta.';
    if (envio && negociacao.estado === 'aguardando_proprietario') return erro(res, 409, 'ACORDO_PROPOSTO', ACORDO_PROPOSTO);
    const contato = envio && negociacao.contato_id ? await dados.buscar('contatos', Number(negociacao.contato_id)) : null;
    if (canal === 'wa_me' && !linkWhatsapp(contato?.telefone, '-')) {
      return erro(res, 422, 'SEM_WHATSAPP', 'O cliente não tem um telefone de WhatsApp válido no cadastro. Envie pelo portal ou corrija o telefone do contato.');
    }
    const direcao = b.direcao as Direcao;
    const concessao = texto(b.concessao, 200);
    const contrapartida = texto(b.contrapartida, 200);
    const mensagemDoCorretor = envio ? texto(b.mensagem, 1000) : null;
    const validade_horas = Number.isInteger(b.validade_horas) && (b.validade_horas as number) > 0 && (b.validade_horas as number) <= 720 ? (b.validade_horas as number) : null;
    // Abaixo do ponto de recuo (D-120): só o corretor, e só com a confirmação explícita da tela. O
    // passo é medido até o recuo, então abaixo dele também não vale; as outras garantias continuam.
    const confirmouAbaixo = envio && !humano && b.confirmar_abaixo_do_recuo === true;
    let abaixoDoRecuo = false;
    let validadeDoMandato: number | null = null;
    let acordoNoProprietario = false;
    // A resposta do vendedor registrada pelo negociador humano passa pelas mesmas 7 garantias do
    // Negociador IA (10.9.7): piso, passo, rodadas, concessões, sigilo e validade, com o mandato e as
    // propostas lidos sob a trava. O registro é a resposta que ele deu fora do app, pelo próprio
    // celular: o canal validado é o do Fazer agora (`wa_me`, D-107). O corretor registra o que o dono
    // decidiu, sem essa trava; a decisão do proprietário é só dele (403 acima).
    const validar =
      (humano && direcao === 'vendedor') || envio
        ? async (trx: HelperDados, viva: Linha, anteriores: Linha[]): Promise<ResultadoValidacao> => {
            // Decidido sobre a linha travada: com o acordo no proprietário, o envio não grava nada.
            if (envio && viva.estado === 'aguardando_proprietario') {
              acordoNoProprietario = true;
              return { ok: false, bloqueado_por: [], verificacoes: [], passa_ao_corretor: false };
            }
            const mandato = paraMotor(await mandatoVigente(trx, viva));
            validadeDoMandato = mandato?.validade_contraproposta_horas ?? null;
            const v = validarMovimento(
              {
                movimento: 'contraproposta',
                contraproposta: { valor_c: b.valor_c as number, condicoes: texto(b.condicoes, 500), concessao, contrapartida, validade_horas },
                mensagem: mensagemDoCorretor,
              },
              mandato,
              anteriores.map(paraResumo),
              { hoje: new Date().toLocaleDateString('sv-SE', { timeZone: req.contexto?.fuso || 'America/Sao_Paulo' }), canal: envio ? (canal as string) : 'wa_me', automatico: false },
            );
            const resto = v.bloqueado_por.filter((c) => c !== 'ABAIXO_DO_RECUO' && c !== 'PASSO_ACIMA_DO_LIMITE');
            if (!v.ok && confirmouAbaixo && v.bloqueado_por.includes('ABAIXO_DO_RECUO') && !resto.length && !v.passa_ao_corretor) {
              abaixoDoRecuo = true;
              return { ...v, ok: true };
            }
            return v;
          }
        : undefined;
    const validade_ate = (): Date | null => {
      const horas = validade_horas ?? validadeDoMandato;
      return envio && horas ? new Date(Date.now() + horas * 3600e3) : validadeInformada;
    };
    const resultado = await dados.transaction(async (trx) => {
      const r = await gravarPropostaTravada(trx, nid!, {
        direcao,
        // A resposta do vendedor registrada pelo negociador humano leva o rótulo dele na escada (11.6).
        autor_tipo: humano && direcao === 'vendedor' ? 'negociador_humano' : AUTOR_DO_REGISTRO[direcao],
        autor_usuario_id: req.contexto?.usuario.id ?? null,
        valor_c: b.valor_c as number,
        condicoes: texto(b.condicoes, 500),
        concessao,
        contrapartida,
        validade_ate: null,
        canal: canal as string,
        estado: envio ? 'enviada' : 'registrada',
      }, validar);
      if (!('proposta' in r)) return r;
      // A validade sai do pedido ou, sem ela, do padrão do mandato (P16 bloco 3), lido sob a trava.
      const ate = validade_ate();
      const proposta = (ate ? await trx.atualizar('propostas', Number(r.proposta.id), { validade_ate: ate }) : null) ?? r.proposta;
      // De quem passa a ser a vez, pelo estado lido sob a trava. Enviada ao cliente: dele (como na aprovação da sugestão).
      // Oferta dele registrada à mão enquanto se esperava por ele: do corretor (#497). Nenhum outro registro muda o estado.
      const estado = r.negociacao.estado;
      const para = envio ? 'aguardando_cliente' : direcao === 'comprador' && estado === 'aguardando_cliente' ? 'aguardando_corretor' : estado;
      if (para !== estado) await trx.atualizarSe('negociacoes', nid!, { estado: para }, { estado });
      return { ...r, proposta };
    });
    if ('recusa' in resultado) {
      if (resultado.recusa === 'imovel_removido') return erro(res, 409, 'IMOVEL_REMOVIDO', MENSAGEM_IMOVEL_REMOVIDO);
      if (resultado.recusa === 'bloqueado') {
        if (acordoNoProprietario) return erro(res, 409, 'ACORDO_PROPOSTO', ACORDO_PROPOSTO);
        const { validacao } = resultado;
        return res.status(422).json({
          erro: true,
          codigo: 'MOVIMENTO_BLOQUEADO',
          mensagem:
            !humano && envio && validacao.bloqueado_por.includes('ABAIXO_DO_RECUO')
              ? 'Esta contraproposta fica abaixo do ponto de recuo do mandato. Confirme para enviar mesmo assim (fica registrado).'
              : 'Esta contraproposta não pode sair: está fora do mandato.',
          confirmar_abaixo_do_recuo: !humano && envio && validacao.bloqueado_por.includes('ABAIXO_DO_RECUO') && validacao.bloqueado_por.every((c) => c === 'ABAIXO_DO_RECUO' || c === 'PASSO_ACIMA_DO_LIMITE'),
          bloqueado_por: validacao.bloqueado_por,
          detalhes: validacao.verificacoes.filter((v) => !v.ok).map((v) => `${v.codigo}: ${v.detalhe}`),
        });
      }
      return resultado.recusa === 404 ? erro(res, 404, 'NAO_ENCONTRADO', NAO_ENCONTRADA) : erro(res, 409, 'NEGOCIACAO_ENCERRADA', MENSAGEM_ENCERRADA);
    }
    const { proposta } = resultado;
    if (envio) await publicar(req, 'contraproposta_enviada', { negociacao_id: nid!, proposta_id: proposta.id });
    else await publicar(req, direcao === 'comprador' ? 'proposta_recebida' : 'proposta_registrada', { negociacao_id: nid!, proposta_id: proposta.id });
    // D-120: o envio abaixo do recuo fica na trilha de auditoria da plataforma (quem, qual negociação).
    if (abaixoDoRecuo) {
      await publicarEvento(req, 'contraproposta_abaixo_do_recuo', {
        negociacao_id: nid!,
        proposta_id: Number(proposta.id),
        ator_id: req.contexto!.usuario.id,
        ator_nome: (req.contexto!.usuario.nome ?? '').trim() || `Usuário ${req.contexto!.usuario.id}`,
      });
    }
    await portalDa(req, negociacao);
    if (!envio) return res.status(201).json(semSigilo(proposta));
    // Fazer agora: o texto pronto e o wa.me do cliente; o envio é do celular do corretor (D-107).
    const item = concessao && contrapartida ? { item: concessao, limite: '', contrapartida } : null;
    const horas = proposta.validade_ate ? Math.round((new Date(proposta.validade_ate).getTime() - Date.now()) / 3600e3) : null;
    const textoPronto =
      mensagemDoCorretor ??
      mensagemDoEnvioAutomatico({ valor_c: Number(proposta.valor_c), item, validade_horas: horas, primeiro_nome: String(contato?.nome ?? '').split(/\s+/)[0] });
    res.status(201).json(
      semSigilo({ ...proposta, abaixo_do_recuo: abaixoDoRecuo, texto: textoPronto, link: canal === 'wa_me' ? linkWhatsapp(contato?.telefone, textoPronto) : null }),
    );
  }),
);

negociacaoRotas.get(
  '/negociador/config',
  assincrono(async (req, res) => {
    res.json(await configDaConta(req.dados!));
  }),
);

negociacaoRotas.put(
  '/negociador/config',
  assincrono(async (req, res) => {
    const dados = req.dados!;
    const b = (req.body ?? {}) as Record<string, unknown>;
    const atual = await configDaConta(dados);
    const erros: string[] = [];
    const valores: Record<string, unknown> = {};
    if (b.ligado !== undefined) {
      if (typeof b.ligado !== 'boolean') erros.push('ligado: use verdadeiro ou falso.');
      else valores.ligado = b.ligado;
    }
    // Negociador padrão (F3): a pessoa precisa ter aceitado o convite DESTA conta e ter o papel
    // `negociador` (a mesma lista de quem recebe negociações). `null` tira a pessoa e volta à IA.
    let pessoaPadrao = atual.negociador_padrao_id as number | null;
    if (b.negociador_padrao_id !== undefined) {
      const uid = b.negociador_padrao_id === null ? null : id(b.negociador_padrao_id);
      if (b.negociador_padrao_id !== null && !uid) erros.push('negociador_padrao_id: escolha um negociador da lista.');
      else if (uid) {
        if (!shellConfereNegociadores(req.shell)) {
          return erro(res, 503, 'CONVITE_INDISPONIVEL', 'A lista de negociadores não está disponível nesta instância agora. Tente mais tarde.');
        }
        let pessoa;
        try {
          pessoa = (await negociadoresDaConta(req.shell, contaDoRequest(req))).find((n) => n.usuario_id === uid);
        } catch (e) {
          if (recusaPorNaoTitular(e)) return erro(res, 403, 'CONVITE_SO_TITULAR', MENSAGEM_SO_TITULAR);
          throw e;
        }
        if (!pessoa) return erro(res, 404, 'NEGOCIADOR_NAO_ENCONTRADO', 'Negociador não encontrado nesta conta. Convide a pessoa em Ajustes › Equipe.');
        if (!pessoa.tem_papel) {
          return erro(res, 409, 'NEGOCIADOR_SEM_PAPEL', 'Esta pessoa aceitou o convite, mas ainda não tem o papel negociador ou perdeu o acesso ao app. Peça ao administrador do app para conferir em Configurações › Usuários.');
        }
        valores.negociador_padrao_id = uid;
        pessoaPadrao = uid;
      } else {
        valores.negociador_padrao_id = null;
        pessoaPadrao = null;
        // Sem a pessoa, o padrão volta ao Negociador IA (D-94), salvo se o pedido trouxe outro.
        if (b.conduz_padrao === undefined && atual.conduz_padrao === 'humano') valores.conduz_padrao = 'ia';
      }
    }
    if (b.conduz_padrao !== undefined) {
      if (b.conduz_padrao !== 'ia' && b.conduz_padrao !== 'humano') erros.push('conduz_padrao: use ia ou humano.');
      else if (b.conduz_padrao === 'humano' && !pessoaPadrao) erros.push('conduz_padrao: escolha antes o negociador humano que recebe as negociações novas.');
      else valores.conduz_padrao = b.conduz_padrao;
    }
    if (b.estilo !== undefined) {
      if (!(ESTILOS as readonly unknown[]).includes(b.estilo)) erros.push('estilo: use cooperativo, firme ou consultivo.');
      else valores.estilo = b.estilo;
    }
    if (b.gatilhos !== undefined) {
      const g = b.gatilhos as Record<string, unknown>;
      if (!g || typeof g !== 'object' || Array.isArray(g) || Object.entries(g).some(([k, v]) => !(GATILHOS as readonly string[]).includes(k) || typeof v !== 'boolean')) {
        erros.push(`gatilhos: marque verdadeiro ou falso em ${GATILHOS.join(', ')}.`);
      } else valores.gatilhos = { ...atual.gatilhos, ...g };
    }
    if (b.instrucoes_corretor !== undefined) {
      if (b.instrucoes_corretor !== null && typeof b.instrucoes_corretor !== 'string') erros.push('instrucoes_corretor: use texto.');
      else if (typeof b.instrucoes_corretor === 'string' && b.instrucoes_corretor.trim().length > LIMITE_INSTRUCOES) {
        erros.push(`instrucoes_corretor: até ${LIMITE_INSTRUCOES.toLocaleString('pt-BR')} caracteres.`);
      } else valores.instrucoes_corretor = texto(b.instrucoes_corretor, LIMITE_INSTRUCOES);
    }
    if (b.assinatura_humana !== undefined) {
      if (b.assinatura_humana !== null && typeof b.assinatura_humana !== 'string') erros.push('assinatura_humana: use texto.');
      else if (typeof b.assinatura_humana === 'string' && b.assinatura_humana.trim().length > 120) erros.push('assinatura_humana: até 120 caracteres.');
      else valores.assinatura_humana = texto(b.assinatura_humana, 120);
    }
    if (erros.length) return erro(res, 422, 'DADOS_INVALIDOS', 'Confira os ajustes do Negociador.', erros);
    res.json(await gravarConfigNegociador(req, atual, valores));
  }),
);

/**
 * Grava os ajustes já validados do Negociador da conta e publica `negociador_config_alterada`. Usada pelo
 * `PUT /negociador/config` e pelo interruptor de Ajustes › Agentes (`PATCH /agentes/negociador`, #296).
 * Só conta alteração efetiva: cada chave enviada contra o valor atual (gatilhos já mesclados); sem ela,
 * nada é gravado nem publicado (a trilha auditável é imutável). Devolve a configuração relida.
 */
export async function gravarConfigNegociador(req: Request, atual: Awaited<ReturnType<typeof configDaConta>>, valores: Record<string, unknown>) {
  const dados = req.dados!;
  const mudou = Object.entries(valores).some(([k, v]) => JSON.stringify(v ?? null) !== JSON.stringify((atual as Record<string, unknown>)[k] ?? null));
  if (!mudou) return atual;
  // A primeira gravação leva os padrões junto (a linha nasce aqui, nunca dentro de um GET).
  const base = atual.padrao
    ? { ligado: atual.ligado, conduz_padrao: atual.conduz_padrao, gatilhos: atual.gatilhos, estilo: atual.estilo }
    : {};
  const salva = await salvarUnico(dados, 'config_negociador', { chave: 'conta' }, { ...base, ...valores, versao: atual.versao + 1 });
  // Auditável (13.1, P17): quem mudou os ajustes do Negociador fica na trilha da plataforma. Só ids e o
  // nome de quem agiu (como `canal_conectado`); o que mudou fica na linha, nunca no evento.
  await publicarEvento(req, 'negociador_config_alterada', {
    config_id: Number(salva.id),
    tipo: 'negociador',
    ator_id: req.contexto!.usuario.id,
    ator_nome: (req.contexto!.usuario.nome ?? '').trim() || `Usuário ${req.contexto!.usuario.id}`,
  });
  return configDaConta(dados);
}

/**
 * Números do mês do Negociador (P17, direita): rodadas que ele preparou (execuções) e quantas das
 * decididas pelo corretor saíram sem edição. Só contagens da conta, nada do conteúdo.
 */
negociacaoRotas.get(
  '/negociador/numeros',
  assincrono(async (req, res) => {
    const dados = req.dados!;
    const fuso = req.contexto?.fuso || 'America/Sao_Paulo';
    const desde = inicioDoMes(fuso);
    // O começo do dia 1 no fuso da conta, como instante (o filtro é sobre `criado_em`, data e hora).
    const inicio = new Date(new Date(`${desde}T00:00:00Z`).getTime() - deslocamento(fuso, `${desde}T12:00:00Z`)).toISOString();
    const contar = async (filtros: Record<string, unknown>) =>
      (await dados.listar('negociador_execucoes', { filtros: { 'criado_em[gte]': inicio, ...filtros }, por_pagina: 1 })).total;
    const [rodadas, decididas, sem_edicao] = await Promise.all([
      contar({}),
      contar({ decisao: 'aprovada,editada' }),
      contar({ decisao: 'aprovada,editada', aprovada_sem_edicao: true }),
    ]);
    res.json({ desde, rodadas, decididas, aprovadas_sem_edicao: sem_edicao });
  }),
);

/** Diferença, em ms, do relógio do fuso para o UTC num instante (negativa a oeste de Greenwich, ex.: -3h em Brasília). */
function deslocamento(fuso: string, iso: string): number {
  const d = new Date(iso);
  const local = new Date(d.toLocaleString('en-US', { timeZone: fuso }));
  const utc = new Date(d.toLocaleString('en-US', { timeZone: 'UTC' }));
  return local.getTime() - utc.getTime();
}

/**
 * O playbook da conta por categoria: o padrão (Apêndice D) e a resposta do corretor, quando houver.
 * `conta` é obrigatória fora de rota (listener, SISTEMA): ali a leitura enxerga todas as contas.
 */
export async function objecoesDaConta(dados: HelperDados, conta?: number) {
  const linhas = await dados.varrerTudo('playbook_objecoes', { ...(conta ? { filtros: { conta_id: conta } } : {}), maximo: 100 });
  return PLAYBOOK_OBJECOES_PADRAO.map((p) => {
    // Conta criada depois do último boot ainda não tem a semente: o padrão vem da constante.
    const padrao = linhas.find((l) => l.categoria === p.categoria && l.origem === 'padrao') ?? p;
    const minha = linhas.find((l) => l.categoria === p.categoria && l.origem === 'corretor') ?? null;
    const resposta = (l: Linha) => ({ pergunta_exploracao: l.pergunta_exploracao, resposta_base: l.resposta_base, proximo_passo: l.proximo_passo });
    return {
      categoria: p.categoria,
      titulo: p.titulo,
      fala_cliente: padrao.fala_cliente ?? p.fala_cliente,
      padrao: resposta(padrao),
      minha: minha ? { id: minha.id, ...resposta(minha) } : null,
      usando: minha ? 'corretor' : 'padrao',
    };
  });
}

negociacaoRotas.get(
  '/negociador/objecoes',
  assincrono(async (req, res) => {
    res.json({ dados: await objecoesDaConta(req.dados!) });
  }),
);

// Uma categoria por vez: "editar a minha resposta" grava a do corretor; "usar padrão" a remove.
negociacaoRotas.put(
  '/negociador/objecoes',
  assincrono(async (req, res) => {
    const dados = req.dados!;
    const b = (req.body ?? {}) as Record<string, unknown>;
    if (!(CATEGORIAS_OBJECAO as readonly unknown[]).includes(b.categoria)) return erro(res, 422, 'DADOS_INVALIDOS', 'Categoria de objeção desconhecida.');
    const minha = await primeiro(dados, 'playbook_objecoes', { categoria: b.categoria, origem: 'corretor' });
    if (b.usar_padrao === true) {
      if (minha) await dados.remover('playbook_objecoes', minha.id, req.contexto?.usuario.id);
    } else {
      const limites: Record<string, number> = { pergunta_exploracao: 300, resposta_base: 1000, proximo_passo: 500 };
      const erros = Object.entries(limites)
        .filter(([campo, limite]) => typeof b[campo] !== 'string' || !(b[campo] as string).trim() || (b[campo] as string).trim().length > limite)
        .map(([campo, limite]) => `${campo}: obrigatório, até ${limite} caracteres.`);
      if (erros.length) return erro(res, 422, 'DADOS_INVALIDOS', 'Confira a resposta.', erros);
      const valores = Object.fromEntries(Object.keys(limites).map((c) => [c, (b[c] as string).trim()]));
      const padrao = PLAYBOOK_OBJECOES_PADRAO.find((p) => p.categoria === b.categoria)!;
      if (minha) await dados.atualizar('playbook_objecoes', minha.id, valores);
      else {
        try {
          await dados.criar('playbook_objecoes', { categoria: b.categoria, origem: 'corretor', fala_cliente: padrao.fala_cliente, ...valores });
        } catch (e) {
          if (!violouUnico(e)) throw e;
          return erro(res, 409, 'OBJECAO_ALTERADA', 'Esta resposta foi salva agora por outra tela. Abra de novo.');
        }
      }
    }
    const item = (await objecoesDaConta(dados)).find((o) => o.categoria === b.categoria);
    res.json(item);
  }),
);
