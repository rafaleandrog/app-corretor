import '@urbiverso/sdk/express';
import { Router, type Request } from 'express';
import type { HelperDados } from '@urbiverso/sdk';
import {
  ehPipeline,
  LIMITE_DOCUMENTOS_NEGOCIO,
  listaPadrao,
  nomeDocumento,
  resumoDocumentos,
  validarListaPadrao,
} from '../comum/documentos';
import type { Pipeline } from '../comum/crm';
import { assincrono, erro, guardarCorretor, id, primeiro, salvarUnico } from './acesso';

// Documentos do negócio (B7, #367; D-157): a lista do que falta num negócio e a lista padrão de cada
// tipo de negócio, editável pelo corretor. Só o corretor da conta lê e muda: o cliente (portal), as
// rotas públicas e o negociador não passam por aqui. Tudo por `req.dados`, na conta ativa.
export const documentosRotas: Router = Router();

guardarCorretor(documentosRotas, ['/negocios', '/ajustes/documentos-padrao']);

const eu = (req: Request) => req.contexto!.usuario.id;
const agora = () => new Date().toISOString();

/** A configuração gravada da conta (`documentos_padrao`), lida pela conta ativa ou pela conta dada (rota pública). */
async function gravadaDaConta(dados: HelperDados, conta?: number): Promise<unknown> {
  const linha = (await dados.varrerTudo('configuracoes_conta', { filtros: { ...(conta ? { conta_id: conta } : {}), chave: 'conta' }, maximo: 1 }))[0];
  return linha?.documentos_padrao ?? null;
}

/**
 * Dá ao negócio a lista padrão do tipo dele, uma vez só: `negocios.documentos_preparados_em` marca que a
 * lista já foi dada (mesmo vazia, mesmo com todos os itens tirados depois). Quem chama dentro de transação
 * passa o negócio lido com `travar`, para duas leituras simultâneas não darem a lista duas vezes.
 * `conta` só nos caminhos sem conta ativa (webhook público, semente de demonstração).
 */
export async function prepararDocumentos(dados: HelperDados, negocio: Record<string, any>, conta?: number): Promise<void> {
  if (!negocio || negocio.documentos_preparados_em) return;
  const pipeline: Pipeline = ehPipeline(negocio.pipeline) ? negocio.pipeline : 'compra';
  const { itens } = listaPadrao(await gravadaDaConta(dados, conta), pipeline);
  for (const [i, nome] of itens.entries()) {
    await dados.criar('documentos_negocio', { negocio_id: Number(negocio.id), nome, ordem: i + 1, origem: 'padrao' });
  }
  await dados.atualizar('negocios', Number(negocio.id), { documentos_preparados_em: agora() });
}

/**
 * O negócio da conta ativa, já com a lista dada. Negócio que existia antes deste bloco recebe a lista na
 * primeira leitura, numa transação que trava o negócio. Token só de leitura não grava: devolve o que há.
 */
async function negocioComLista(req: Request): Promise<Record<string, any> | null> {
  const nid = id(req.params.id);
  const dados = req.dados!;
  const negocio = nid ? await dados.buscar('negocios', nid) : null;
  if (!negocio) return null;
  const soLeitura = (req.contexto as { tokenSomenteLeitura?: boolean } | undefined)?.tokenSomenteLeitura;
  if (!negocio.documentos_preparados_em && !soLeitura) {
    await dados.transaction(async (trx) => {
      const travado = await trx.buscar('negocios', nid!, { travar: true });
      if (travado) await prepararDocumentos(trx, travado);
    });
  }
  return negocio;
}

const linhasDoNegocio = (dados: HelperDados, nid: number) =>
  dados.varrerTudo('documentos_negocio', { filtros: { negocio_id: nid }, ordenar: 'ordem', ordem: 'asc', maximo: 500 });

const NAO_ENCONTRADO = 'Negócio não encontrado.';

documentosRotas.get(
  '/negocios/:id/documentos',
  assincrono(async (req, res) => {
    const negocio = await negocioComLista(req);
    if (!negocio) return erro(res, 404, 'NAO_ENCONTRADO', NAO_ENCONTRADO);
    res.json(resumoDocumentos(await linhasDoNegocio(req.dados!, Number(negocio.id))));
  }),
);

documentosRotas.post(
  '/negocios/:id/documentos',
  assincrono(async (req, res) => {
    // O negócio antes do corpo: de outra conta, removido ou inexistente é 404 qualquer que seja o corpo.
    const negocio = await negocioComLista(req);
    if (!negocio) return erro(res, 404, 'NAO_ENCONTRADO', NAO_ENCONTRADO);
    const nome = nomeDocumento(req.body?.nome);
    if (!nome) return erro(res, 422, 'DADOS_INVALIDOS', 'Dê um nome ao documento, com até 120 caracteres.');
    const nid = Number(negocio.id);
    const dados = req.dados!;
    // Teto e ordem contados com o negócio travado: dois acréscimos ao mesmo tempo não passam do teto.
    // Removido entre a leitura de fora e a trava, a leitura travada vem `null` e nada nasce.
    const criado = await dados.transaction(async (trx) => {
      if (!(await trx.buscar('negocios', nid, { travar: true }))) return 'sumiu' as const;
      const vivos = await linhasDoNegocio(trx, nid);
      if (vivos.length >= LIMITE_DOCUMENTOS_NEGOCIO) return null;
      const ordem = vivos.reduce((m, l) => Math.max(m, Number(l.ordem) || 0), 0) + 1;
      return trx.criar('documentos_negocio', { negocio_id: nid, nome, ordem, origem: 'corretor' });
    });
    if (criado === 'sumiu') return erro(res, 404, 'NAO_ENCONTRADO', NAO_ENCONTRADO);
    if (!criado) return erro(res, 422, 'DADOS_INVALIDOS', `Um negócio tem no máximo ${LIMITE_DOCUMENTOS_NEGOCIO} documentos na lista.`);
    const resumo = resumoDocumentos(await linhasDoNegocio(dados, nid));
    res.status(201).json({ item: resumo.itens.find((i) => i.id === Number(criado.id)) ?? null, ...resumo });
  }),
);

/** O documento do negócio: de outro negócio, removido ou de outra conta responde "não encontrado". */
async function documentoDoNegocio(req: Request, nid: number) {
  const did = id(req.params.doc);
  const doc = did ? await req.dados!.buscar('documentos_negocio', did) : null;
  return doc && Number(doc.negocio_id) === nid ? doc : null;
}

documentosRotas.patch(
  '/negocios/:id/documentos/:doc',
  assincrono(async (req, res) => {
    // Negócio e documento antes do corpo: o que não existe nesta conta é 404 qualquer que seja o corpo.
    const negocio = await negocioComLista(req);
    if (!negocio) return erro(res, 404, 'NAO_ENCONTRADO', NAO_ENCONTRADO);
    const nid = Number(negocio.id);
    const doc = await documentoDoNegocio(req, nid);
    if (!doc) return erro(res, 404, 'NAO_ENCONTRADO', 'Documento não encontrado neste negócio.');
    const corpo = req.body ?? {};
    const mudar: Record<string, unknown> = {};
    if ('feito' in corpo) {
      if (typeof corpo.feito !== 'boolean') return erro(res, 422, 'DADOS_INVALIDOS', '"feito" é verdadeiro ou falso.');
    }
    if ('nome' in corpo) {
      const nome = nomeDocumento(corpo.nome);
      if (!nome) return erro(res, 422, 'DADOS_INVALIDOS', 'Dê um nome ao documento, com até 120 caracteres.');
      mudar.nome = nome;
    }
    if (!('feito' in corpo) && !('nome' in corpo)) return erro(res, 422, 'DADOS_INVALIDOS', 'Mande "feito" ou "nome".');
    // Marcar o que já está feito mantém a data e quem marcou; desmarcar limpa os dois.
    if (corpo.feito === true && !doc.feito_em) Object.assign(mudar, { feito_em: agora(), feito_por_id: eu(req) });
    if (corpo.feito === false && doc.feito_em) Object.assign(mudar, { feito_em: null, feito_por_id: null });
    if (Object.keys(mudar).length && !(await req.dados!.atualizar('documentos_negocio', Number(doc.id), mudar))) {
      return erro(res, 404, 'NAO_ENCONTRADO', 'Documento não encontrado neste negócio.');
    }
    const resumo = resumoDocumentos(await linhasDoNegocio(req.dados!, nid));
    res.json({ item: resumo.itens.find((i) => i.id === Number(doc.id)) ?? null, ...resumo });
  }),
);

documentosRotas.patch(
  '/negocios/:id/documentos/:doc/remover',
  assincrono(async (req, res) => {
    const negocio = await negocioComLista(req);
    if (!negocio) return erro(res, 404, 'NAO_ENCONTRADO', NAO_ENCONTRADO);
    const nid = Number(negocio.id);
    const doc = await documentoDoNegocio(req, nid);
    if (!doc) return erro(res, 404, 'NAO_ENCONTRADO', 'Documento não encontrado neste negócio.');
    await req.dados!.remover('documentos_negocio', Number(doc.id), eu(req));
    res.json({ id: Number(doc.id), removido: true, ...resumoDocumentos(await linhasDoNegocio(req.dados!, nid)) });
  }),
);

// ---------- Lista padrão por tipo de negócio (Ajustes) ----------

const pipelineDe = (req: Request): Pipeline | null => {
  const v = req.query.pipeline ?? req.body?.pipeline;
  return ehPipeline(v) ? v : null;
};

documentosRotas.get(
  '/ajustes/documentos-padrao',
  assincrono(async (req, res) => {
    const pipeline = pipelineDe(req);
    if (!pipeline) return erro(res, 422, 'DADOS_INVALIDOS', 'Diga o tipo de negócio: pipeline=compra ou pipeline=venda_captacao.');
    res.json({ pipeline, ...listaPadrao(await gravadaDaConta(req.dados!), pipeline) });
  }),
);

documentosRotas.put(
  '/ajustes/documentos-padrao',
  assincrono(async (req, res) => {
    const pipeline = pipelineDe(req);
    if (!pipeline) return erro(res, 422, 'DADOS_INVALIDOS', 'Diga o tipo de negócio: pipeline=compra ou pipeline=venda_captacao.');
    const v = validarListaPadrao(req.body?.itens);
    if (!v.ok) return erro(res, 422, 'DADOS_INVALIDOS', 'Confira a lista de documentos.', v.erros);
    const dados = req.dados!;
    // Só o tipo pedido muda; o outro tipo e as demais configurações da conta ficam como estão. Vale para
    // os negócios novos: os que já existem guardam a lista que receberam.
    // A linha da conta existe antes da transação (`salvarUnico` resolve a corrida de criação pelo único
    // em `chave`: quem perde atualiza a vencedora); dentro dela, ler-mesclar-gravar roda com a linha
    // travada, e dois PUTs ao mesmo tempo (compra e venda_captacao) terminam com as duas listas.
    const linha = (await primeiro(dados, 'configuracoes_conta', { chave: 'conta' })) ?? (await salvarUnico(dados, 'configuracoes_conta', { chave: 'conta' }, { chave: 'conta' }));
    await dados.transaction(async (trx) => {
      const travada = await trx.buscar('configuracoes_conta', Number(linha.id), { travar: true });
      if (!travada) throw new Error('configuracoes_conta: a linha da conta sumiu durante a gravação');
      const gravada = travada.documentos_padrao;
      const atual = gravada && typeof gravada === 'object' && !Array.isArray(gravada) ? (gravada as Record<string, unknown>) : {};
      await trx.atualizar('configuracoes_conta', Number(linha.id), { documentos_padrao: { ...atual, [pipeline]: v.itens } });
    });
    res.json({ pipeline, itens: v.itens, de_fabrica: false });
  }),
);
