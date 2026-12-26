import '@urbiverso/sdk/express';
import { Router, type Request } from 'express';
import type { HelperDados } from '@urbiverso/sdk';
import {
  campanhaDaPeca,
  checarPeca,
  LEGENDA_LINK_DA_PECA,
  linkDaPeca,
  pecaDaCampanha,
  contextoPeca,
  FORMATOS,
  imovelParaArte,
  recusasDeTexto,
  INSTRUCAO_PECA,
  legendaComCreci,
  MARCA_PADRAO,
  MAX_SLIDES,
  OBJETIVOS,
  pedidoPadraoDoPacote,
  ferramentaValida,
  FERRAMENTA,
  MAX_REFERENCIAS,
  promptFerramenta,
  SCHEMA_PECA,
  textosDaIa,
  textosPadrao,
  validarMarca,
  type Formato,
  type Objetivo,
  type TextosPeca,
} from '../comum/estudio';
import { autorizacaoVigente, type Autorizacao } from '../comum/imoveis';
import { fracao } from '../comum/numeros';
import { mesCorrente } from './numeros';
import { assincrono, erro, guardarCorretor, id, primeiro } from './acesso';
import { relerSemMudanca, uploadRecusado } from './imoveis';
import { contaDoRequest, origemPublica, paginaPublicada, ressincronizarMarca } from './vitrine';
import { publicarEvento } from './eventos';

// Estúdio de Conteúdo (bloco 8a, spec 9.4, 10.5, D-74): marca, pedido → textos (IA com JSON Schema,
// ou modelo quando a IA não está disponível) e a instrução para a ferramenta; a arte é feita no Canva
// IA (ou em outra ferramenta) e enviada de volta (a plataforma não gera imagem, 10.6; D-86, D-89),
// aprovação com checagens e biblioteca para baixar.
export const estudioRotas: Router = Router();
guardarCorretor(estudioRotas, ['/estudio']);

const TTL = 3600;
// Sem corte: o que passa do limite é recusado antes (`recusasDeTexto`, #501).
const texto = (v: unknown) => (typeof v === 'string' ? v.trim() : '');
const hoje = (req: Request) => new Date().toLocaleDateString('sv-SE', { timeZone: req.contexto?.fuso || 'America/Sao_Paulo' });

async function url(req: Request, arquivo: number | null | undefined): Promise<string | null> {
  if (!arquivo || !req.arquivos) return null;
  try {
    return await req.arquivos.url(arquivo, TTL);
  } catch {
    return null;
  }
}

/** CRECI da conta de escrita: quem atende várias contas lê todas, e o de outra não pode vir junto. */
async function creci(req: Request): Promise<string | null> {
  const dados = req.dados!;
  const contaId = contaDoRequest(req);
  const [eu, conta] = await Promise.all([
    primeiro(dados, 'perfis_corretor', { usuario_id: req.contexto!.usuario.id, conta_id: contaId }),
    primeiro(dados, 'perfil_conta', { chave: 'conta', conta_id: contaId }),
  ]);
  return eu?.creci ?? conta?.creci_juridico ?? null;
}

/**
 * A marca da conta (padrão até o corretor salvar), com logo e foto por URL assinada. Lida com o
 * filtro da conta de escrita: quem atende várias contas nunca vê a marca de outra.
 */
async function marca(req: Request) {
  const dados = req.dados!;
  const conta = contaDoRequest(req);
  const [m, arquivos, pagina] = await Promise.all([
    primeiro(dados, 'marca_conta', { chave: 'conta', conta_id: conta }),
    dados.varrerTudo('marca_arquivos', { filtros: { conta_id: conta }, ordenar: 'id', ordem: 'asc', maximo: 50 }),
    primeiro(dados, 'paginas_corretor', { chave: 'conta', conta_id: conta }),
  ]);
  const de = (tipo: string) => arquivos.find((a) => a.tipo === tipo);
  return {
    nome: pagina?.nome_exibicao || req.contexto!.usuario.nome || 'Corretor',
    creci: await creci(req),
    cor_primaria: m?.cor_primaria ?? MARCA_PADRAO.cor_primaria,
    cor_secundaria: m?.cor_secundaria ?? MARCA_PADRAO.cor_secundaria,
    estilo: m?.estilo ?? MARCA_PADRAO.estilo,
    assinatura: m?.assinatura ?? null,
    tom_voz: m?.tom_voz ?? MARCA_PADRAO.tom_voz,
    salva: !!m,
    logo_url: await url(req, de('logo')?.arquivo),
    foto_url: await url(req, de('foto')?.arquivo),
    // Referências do corretor (D-86): imagens que ele admira, escolhidas na peça para a instrução.
    referencias: (await Promise.all(arquivos.filter((a) => a.tipo === 'referencia').map(async (a) => ({ id: a.id, url: await url(req, a.arquivo) })))).filter((r) => r.url),
  };
}

estudioRotas.get(
  '/estudio/marca',
  assincrono(async (req, res) => {
    res.json(await marca(req));
  }),
);

estudioRotas.put(
  '/estudio/marca',
  assincrono(async (req, res) => {
    const v = validarMarca(req.body ?? {});
    if (!v.ok) return erro(res, 422, 'DADOS_INVALIDOS', 'Confira a marca.', v.erros);
    // Como `salvarUnico`, mas com a leitura presa à conta de escrita: quem atende várias contas lê
    // todas, e a linha de outra conta não pode ser tomada pela desta.
    const dados = req.dados!;
    const daConta = () => primeiro(dados, 'marca_conta', { chave: 'conta', conta_id: contaDoRequest(req) });
    const atual = await daConta();
    if (atual) await dados.atualizar('marca_conta', atual.id, { ...v.dados });
    else {
      try {
        await dados.criar('marca_conta', { chave: 'conta', ...v.dados });
      } catch (e) {
        const vencedora = (e as { code?: string })?.code === '23505' ? await daConta() : null;
        if (!vencedora) throw e;
        await dados.atualizar('marca_conta', vencedora.id, { ...v.dados });
      }
    }
    // A marca fica salva mesmo se o que está no ar não acompanhar; a tela avisa e oferece refazer.
    const ok = await ressincronizarMarca(req);
    res.json({ ...(await marca(req)), vitrine_desatualizada: !ok });
  }),
);

/**
 * Refaz o que está no ar com a marca atual: a página (se publicada), as seleções e os portais.
 * É o conserto que Ajustes › Marca oferece quando salvar não conseguiu atualizar tudo; funciona com
 * a página fora do ar.
 */
estudioRotas.post(
  '/estudio/marca/republicar',
  assincrono(async (req, res) => {
    const ok = await ressincronizarMarca(req);
    res.json({ ...(await marca(req)), vitrine_desatualizada: !ok });
  }),
);

/** Logo ou foto do corretor (upload em 2 passos): troca o anterior. Referência soma, até o limite. */
estudioRotas.post(
  '/estudio/marca/arquivos',
  assincrono(async (req, res) => {
    const tipo = ['logo', 'foto', 'referencia'].includes(req.body?.tipo) ? (req.body.tipo as string) : null;
    const upload = id(req.body?.upload_id);
    if (!tipo || !upload) return erro(res, 422, 'DADOS_INVALIDOS', 'Envie o logo, a foto ou a referência.');
    const dados = req.dados!;
    if (tipo === 'referencia') {
      const ja = await dados.listar('marca_arquivos', { filtros: { tipo, conta_id: contaDoRequest(req) }, por_pagina: 1 });
      if (ja.total >= MAX_REFERENCIAS) return erro(res, 422, 'LIMITE', `Até ${MAX_REFERENCIAS} referências. Tire uma antes de enviar outra.`);
    }
    const atual = tipo === 'referencia' ? null : await primeiro(dados, 'marca_arquivos', { tipo, conta_id: contaDoRequest(req) });
    try {
      if (atual) await dados.atualizar('marca_arquivos', atual.id, { arquivo: upload });
      else await dados.criar('marca_arquivos', { tipo, arquivo: upload });
    } catch (e) {
      const recusa = uploadRecusado(e);
      if (recusa) return erro(res, recusa.status, 'UPLOAD_RECUSADO', recusa.mensagem);
      throw e;
    }
    // A foto aparece no topo da seleção e do portal; o logo, só nas artes: não ressincroniza e, por
    // isso, a resposta não traz `vitrine_desatualizada` (não afirma nada sobre o que está no ar).
    if (tipo !== 'foto') return res.json(await marca(req));
    const ok = await ressincronizarMarca(req);
    res.json({ ...(await marca(req)), vitrine_desatualizada: !ok });
  }),
);

/**
 * Tira uma referência. `marca_arquivos` não tem soft delete: apagar leva o arquivo para a fila de
 * exclusão (arquivos.md). Só referência sai por aqui; logo e foto se trocam enviando outro.
 */
estudioRotas.patch(
  '/estudio/marca/arquivos/:id/remover',
  assincrono(async (req, res) => {
    const aid = id(req.params.id);
    const ref = aid ? await req.dados!.buscar('marca_arquivos', aid) : null;
    if (!ref || ref.tipo !== 'referencia' || Number(ref.conta_id) !== contaDoRequest(req)) return erro(res, 404, 'NAO_ENCONTRADO', 'Referência não encontrada.');
    await req.dados!.deletar('marca_arquivos', ref.id);
    res.json(await marca(req));
  }),
);

// ---------- Peças ----------

/** Imóvel da conta para a peça, com as fotos públicas (URL assinada) na ordem do anúncio. */
async function imovelDaPeca(req: Request, imovelId: number | null) {
  if (!imovelId) return null;
  const dados = req.dados!;
  const im = await dados.buscar('imoveis', imovelId);
  if (!im || Number(im.conta_id) !== contaDoRequest(req)) return null;
  const [midias, autorizacoes] = await Promise.all([
    dados.varrerTudo('imovel_midias', { filtros: { imovel_id: im.id, tipo: 'foto', publica: true }, ordenar: 'ordem', ordem: 'asc', maximo: 200 }),
    dados.varrerTudo('autorizacoes_venda', { filtros: { imovel_id: im.id }, maximo: 200 }),
  ]);
  const fotos = (await Promise.all(midias.slice(0, 10).map(async (m) => ({ id: m.id, url: await url(req, m.arquivo), legenda: m.legenda ?? null })))).filter((f) => f.url);
  return { linha: im, arte: imovelParaArte(im), fotos, vigente: autorizacoes.some((a) => autorizacaoVigente(a as Autorizacao, hoje(req))) };
}

/** Textos da peça: IA (slot `conteudo`, JSON Schema) ou o modelo, quando a IA não está disponível. */
async function textos(req: Request, pedido: string, im: ReturnType<typeof imovelParaArte> | null, objetivo: Objetivo, formato: Formato): Promise<{ textos: TextosPeca; ia: boolean }> {
  const padrao = textosPadrao(im, objetivo, await creci(req));
  if (!req.ia) return { textos: padrao, ia: false };
  try {
    const estado = await req.ia.estadoSlot('conteudo');
    if (!estado?.efetivo) return { textos: padrao, ia: false };
    // O tom de voz da marca (P13) vai como contexto; sem marca salva, o padrão.
    const m = await primeiro(req.dados!, 'marca_conta', { chave: 'conta', conta_id: contaDoRequest(req) });
    const r = await req.ia.consultar({ contexto: contextoPeca(pedido, im, objetivo, formato, m?.tom_voz ?? MARCA_PADRAO.tom_voz), schema: SCHEMA_PECA, slot: 'conteudo', instrucoes_sistema: INSTRUCAO_PECA });
    return { textos: textosDaIa((r.dados ?? {}) as Record<string, unknown>, padrao), ia: true };
  } catch (e) {
    const codigo = (e as { codigo?: string })?.codigo;
    if (!codigo || codigo === 'SLOT_INVALIDO') throw e; // bug do app, não "IA indisponível"
    return { textos: padrao, ia: false };
  }
}

/** `estadoSlot` do slot `conteudo`, sem custo; falha da sonda conta como indisponível, salvo slot fora do manifesto. */
async function conteudoDisponivel(req: Request): Promise<boolean> {
  if (!req.ia) return false;
  try {
    return !!(await req.ia.estadoSlot('conteudo'))?.efetivo;
  } catch (e) {
    if ((e as { codigo?: string })?.codigo === 'SLOT_INVALIDO') throw e;
    return false;
  }
}

/** Código e título do imóvel de cada peça, para a lista de pedidos (uma leitura só, presa à conta pelo RLS). */
async function comImovel(req: Request, pecas: Record<string, any>[]) {
  const ids = [...new Set(pecas.map((p) => p.imovel_id).filter(Boolean))];
  if (!ids.length) return pecas;
  const imoveis = await req.dados!.varrerTudo('imoveis', { filtros: { id: ids.join(',') }, maximo: 500 });
  const por = new Map(imoveis.map((i) => [i.id, i]));
  return pecas.map((p) => ({ ...p, imovel_codigo: por.get(p.imovel_id)?.codigo ?? null, imovel_titulo: por.get(p.imovel_id)?.titulo ?? null }));
}

/**
 * Lê todas as linhas de uma tabela com `varrerTudo` (ordena por `id` ascendente: inserção concorrente cai no fim e a
 * varredura não repete nem pula linha). Teto de 100 mil linhas, que uma conta não alcança em origens nem peças.
 */
const lerTodas = (dados: HelperDados, tabela: string, filtros: Record<string, unknown>): Promise<Record<string, any>[]> => dados.varrerTudo(tabela, { filtros, maximo: 100_000 });

const emLotes = <T>(itens: T[], n: number): T[][] => Array.from({ length: Math.ceil(itens.length / n) }, (_, i) => itens.slice(i * n, (i + 1) * n));

/**
 * Link da campanha e números de cada peça (#365). A origem da campanha é a `pagina` + `peca-<id>` que a Página
 * grava (B3): visitas = sinais `visita` com essa origem; contatos = contatos com essa origem. Tudo pelo
 * `req.dados` (preso à conta): a campanha de uma peça nunca conta visita nem contato de outra conta.
 */
async function comCampanha(req: Request, pecas: Record<string, any>[]): Promise<Record<string, any>[]> {
  if (!pecas.length) return pecas;
  const pagina = await paginaPublicada(req.dados!, contaDoRequest(req));
  const base = origemPublica(pagina?.url_formulario);
  const campanhas = pecas.map((p) => campanhaDaPeca(p.id)).filter((c): c is string => !!c);
  const origens = campanhas.length ? await lerTodas(req.dados!, 'origens', { canal: 'pagina', campanha: campanhas.join(',') }) : [];
  const origemDe = new Map(origens.map((o) => [String(o.campanha), Number(o.id)]));
  // Uma contagem por origem (`total` de uma página de 1): sem varrer sinais nem contatos, sem teto que derrube a rota.
  const contagens = new Map<number, { visitas: number; contatos: number }>();
  // Em lotes de 20 origens por vez, para não abrir dezenas de consultas juntas.
  for (const lote of emLotes([...origemDe.values()], 20)) {
    await Promise.all(
      lote.map(async (oid) => {
        const [v, c] = await Promise.all([
          req.dados!.listar('sinais_pagina', { filtros: { tipo: 'visita', origem_id: oid }, por_pagina: 1 }),
          req.dados!.listar('contatos', { filtros: { origem_id: oid }, por_pagina: 1 }),
        ]);
        contagens.set(oid, { visitas: v.total, contatos: c.total });
      }),
    );
  }
  const contar = (campo: 'visitas' | 'contatos', origem: number | undefined) => (origem === undefined ? 0 : (contagens.get(origem)?.[campo] ?? 0));
  return pecas.map((p) => {
    const campanha = campanhaDaPeca(p.id);
    const origem = campanha ? origemDe.get(campanha) : undefined;
    const { link, motivo } = linkDaPeca({ base, endereco: pagina?.endereco ?? null, imovelCodigo: p.imovel_codigo ?? null, pecaId: p.id });
    return {
      ...p,
      link_campanha: link,
      ...(motivo ? { motivo_link: motivo } : {}),
      numeros: { visitas_pagina: contar('visitas', origem), contatos: contar('contatos', origem), legenda: LEGENDA_LINK_DA_PECA },
    };
  });
}

/** O mês civil corrente no fuso da conta: quantas peças foram publicadas e quantos contatos do mês vieram pelo link delas. */
async function resumoDoMes(req: Request) {
  const { de } = mesCorrente(new Date(), req.contexto?.fuso || 'America/Sao_Paulo');
  const dados = req.dados!;
  const [publicadas, contatos, origensPagina] = await Promise.all([
    dados.listar('pecas', { filtros: { estado: 'publicada', 'publicada_em[gte]': de }, por_pagina: 1 }),
    dados.listar('contatos', { filtros: { 'criado_em[gte]': de }, por_pagina: 1 }),
    lerTodas(dados, 'origens', { canal: 'pagina' }),
  ]);
  // Só a campanha de uma peça que existe nesta conta (um `peca-N` de texto livre sem peça por trás não conta).
  const candidatas = origensPagina.map((o) => ({ origem: Number(o.id), peca: pecaDaCampanha(o.campanha) })).filter((o): o is { origem: number; peca: number } => o.peca !== null);
  const idsDePecas = new Set<number>();
  for (const lote of emLotes([...new Set(candidatas.map((o) => o.peca))], 200)) {
    for (const p of await lerTodas(dados, 'pecas', { id: lote.join(',') })) idsDePecas.add(Number(p.id));
  }
  const origensDePeca = candidatas.filter((o) => idsDePecas.has(o.peca)).map((o) => o.origem);
  let num = 0;
  for (const lote of emLotes(origensDePeca, 200)) {
    num += (await dados.listar('contatos', { filtros: { 'criado_em[gte]': de, origem_id: lote.join(',') }, por_pagina: 1 })).total;
  }
  return {
    publicadas: publicadas.total,
    contatos_das_pecas: fracao(num, contatos.total, 'Ainda sem contatos neste mês'),
    legenda: LEGENDA_LINK_DA_PECA,
  };
}

async function comArquivos(req: Request, pecas: Record<string, any>[]) {
  if (!pecas.length) return [];
  const arquivos = await req.dados!.varrerTudo('peca_arquivos', { filtros: { peca_id: pecas.map((p) => p.id).join(',') }, ordenar: 'ordem', ordem: 'asc', maximo: 2000 });
  return Promise.all(
    pecas.map(async (p) => ({
      ...p,
      arquivos: await Promise.all(arquivos.filter((a) => a.peca_id === p.id).map(async (a) => ({ id: a.id, ordem: a.ordem, url: await url(req, a.arquivo) }))),
    })),
  );
}

estudioRotas.get(
  '/estudio/pecas',
  assincrono(async (req, res) => {
    const filtros: Record<string, unknown> = {};
    if (typeof req.query.estado === 'string' && req.query.estado) filtros.estado = req.query.estado;
    const iid = id(req.query.imovel_id);
    if (iid) filtros.imovel_id = iid;
    const [r, ia] = await Promise.all([req.dados!.listar('pecas', { filtros, ordenar: 'criado_em', ordem: 'desc', por_pagina: 200 }), conteudoDisponivel(req)]);
    // `ia`: o slot `conteudo` está liberado agora (sonda sem custo); a tela mostra "IA indisponível" sem ele.
    res.json({ ...r, dados: await comCampanha(req, await comImovel(req, await comArquivos(req, r.dados))), resumo_mes: await resumoDoMes(req), ia });
  }),
);

/**
 * Pedido em texto (ou voz, transcrita no navegador): uma peça por formato pedido, com os textos já
 * prontos. A arte é feita no Canva IA (instrução em `/instrucao`) e enviada em `/arquivos` (D-89).
 */
estudioRotas.post(
  '/estudio/pedido',
  assincrono(async (req, res) => {
    const pedido = texto(req.body?.pedido);
    const longos = recusasDeTexto({ pedido });
    if (longos.length) return erro(res, 422, 'DADOS_INVALIDOS', 'Confira os textos.', longos);
    const objetivo = (OBJETIVOS as readonly string[]).includes(req.body?.objetivo) ? (req.body.objetivo as Objetivo) : 'destaque';
    const formatos = [...new Set((Array.isArray(req.body?.formatos) ? req.body.formatos : []).filter((f: unknown) => (FORMATOS as readonly string[]).includes(f as string)))] as Formato[];
    if (!formatos.length) return erro(res, 422, 'DADOS_INVALIDOS', 'Escolha ao menos um formato.');
    const iid = id(req.body?.imovel_id);
    const imovel = await imovelDaPeca(req, iid);
    if (iid && !imovel) return erro(res, 422, 'DADOS_INVALIDOS', 'Imóvel não encontrado.');
    if (!imovel && !pedido) return erro(res, 422, 'DADOS_INVALIDOS', 'Escreva o pedido ou escolha um imóvel.');
    const criadas: Record<string, any>[] = [];
    let usouIa = false;
    for (const formato of formatos) {
      const t = await textos(req, pedido, imovel?.arte ?? null, objetivo, formato);
      usouIa ||= t.ia;
      criadas.push(
        await req.dados!.criar('pecas', {
          imovel_id: imovel?.linha.id ?? null, formato, objetivo, pedido: pedido || null, titulo: t.textos.titulo, chamada: t.textos.chamada,
          destaques: t.textos.destaques, legenda: t.textos.legenda, hashtags: t.textos.hashtags.join(' '), motor: 'canva_ia', estado: 'rascunho', gerada_por_ia: t.ia,
        }),
      );
    }
    res.status(201).json({ pecas: await comArquivos(req, criadas), ia: usouIa, imovel: imovel ? { arte: imovel.arte, fotos: imovel.fotos } : null });
  }),
);

/** Pacote de lançamento (10.5): post, carrossel e story de um imóvel, de uma vez. */
estudioRotas.post(
  '/estudio/pacote',
  assincrono(async (req, res) => {
    const iid = id(req.body?.imovel_id);
    if (!iid) return erro(res, 422, 'DADOS_INVALIDOS', 'Escolha o imóvel do lançamento.');
    const imovel = await imovelDaPeca(req, iid);
    if (!imovel) return erro(res, 422, 'DADOS_INVALIDOS', 'Imóvel não encontrado.');
    const objetivo = (OBJETIVOS as readonly string[]).includes(req.body?.objetivo) ? (req.body.objetivo as Objetivo) : 'novo_imovel';
    const longos = recusasDeTexto({ pedido: req.body?.pedido });
    if (longos.length) return erro(res, 422, 'DADOS_INVALIDOS', 'Confira os textos.', longos);
    const pedido = texto(req.body?.pedido) || pedidoPadraoDoPacote(objetivo);
    const criadas: Record<string, any>[] = [];
    let usouIa = false;
    for (const formato of ['post_1x1', 'carrossel', 'story'] as Formato[]) {
      const t = await textos(req, pedido, imovel.arte, objetivo, formato);
      usouIa ||= t.ia;
      criadas.push(
        await req.dados!.criar('pecas', {
          imovel_id: imovel.linha.id, formato, objetivo, pedido, titulo: t.textos.titulo, chamada: t.textos.chamada, destaques: t.textos.destaques,
          legenda: t.textos.legenda, hashtags: t.textos.hashtags.join(' '), motor: 'canva_ia', estado: 'rascunho', gerada_por_ia: t.ia,
        }),
      );
    }
    res.status(201).json({ pecas: await comArquivos(req, criadas), ia: usouIa, imovel: { arte: imovel.arte, fotos: imovel.fotos } });
  }),
);

const campos = (p: Record<string, any>, arquivos: number) => ({ formato: p.formato, objetivo: p.objetivo, legenda: p.legenda ?? null, hashtags: p.hashtags ?? null, arquivos });

async function pecaOu404(req: Request) {
  const pid = id(req.params.id);
  return pid ? req.dados!.buscar('pecas', pid) : null;
}

/**
 * Grava a edição de textos decidindo pelo estado que a linha tem agora, com ela travada: a aprovada no meio-tempo volta a
 * rascunho; a agendada, em publicação ou publicada não muda.
 */
async function gravarEdicao(req: Request, pecaId: number, mudar: Record<string, unknown>) {
  return req.dados!.transaction(async (trx) => {
    const viva = await trx.buscar('pecas', pecaId, { travar: true });
    if (!viva) return 'sumiu' as const;
    if (['agendada', 'publicando', 'publicada'].includes(viva.estado)) return 'travada' as const;
    // Texto novo pede nova aprovação, inclusive na peça que falhou ao publicar (estava aprovada).
    const volta = ['aprovada', 'rejeitada', 'erro'].includes(viva.estado) ? { estado: 'rascunho', aprovada_em: null, aprovada_por_id: null, erro: null } : {};
    const tudo = { ...mudar, ...volta };
    return { salva: Object.keys(tudo).length ? await trx.atualizar('pecas', pecaId, tudo) : viva };
  });
}

/** Ficha da peça: textos, arquivos, o imóvel e as checagens. */
estudioRotas.get(
  '/estudio/pecas/:id',
  assincrono(async (req, res) => {
    const p = await pecaOu404(req);
    if (!p) return erro(res, 404, 'NAO_ENCONTRADO', 'Peça não encontrada.');
    const [peca0] = await comArquivos(req, [p]);
    const [peca] = await comCampanha(req, await comImovel(req, [peca0]));
    const imovel = await imovelDaPeca(req, p.imovel_id ?? null);
    const checagem = checarPeca(campos(p, peca.arquivos.length), { creci: await creci(req), imovel: !!p.imovel_id, autorizacaoVigente: !!imovel?.vigente });
    res.json({ peca, imovel: imovel ? { arte: imovel.arte, fotos: imovel.fotos } : null, marca: await marca(req), checagem });
  }),
);

/**
 * Reescrever a legenda (R4Peca): a mesma geração de textos da criação (`textos`, slot `conteudo`, JSON Schema, com a
 * marca), só a legenda e as hashtags mudam. Sem IA o botão da tela fica desabilitado e a rota recusa (503), nunca
 * troca o texto pelo modelo do app. Peça aprovada volta a rascunho, como em qualquer mudança de texto.
 */
estudioRotas.post(
  '/estudio/pecas/:id/reescrever',
  assincrono(async (req, res) => {
    const p = await pecaOu404(req);
    if (!p) return erro(res, 404, 'NAO_ENCONTRADO', 'Peça não encontrada.');
    if (['agendada', 'publicando', 'publicada'].includes(p.estado)) return erro(res, 409, 'PECA_TRAVADA', 'Peça agendada, em publicação ou publicada não muda. Duplique ou cancele o agendamento.');
    if (!(await conteudoDisponivel(req))) return erro(res, 503, 'IA_INDISPONIVEL', 'A IA não está disponível agora.');
    const imovel = await imovelDaPeca(req, p.imovel_id ?? null);
    const t = await textos(req, p.pedido ?? '', imovel?.arte ?? null, p.objetivo, p.formato);
    if (!t.ia) return erro(res, 503, 'IA_INDISPONIVEL', 'A IA não está disponível agora.');
    // A IA demora: `gravarEdicao` decide pelo estado de agora (outra aba pode ter aprovado, agendado ou publicado).
    const r = await gravarEdicao(req, p.id, { legenda: t.textos.legenda, hashtags: t.textos.hashtags.join(' ') });
    if (r === 'sumiu') return erro(res, 404, 'NAO_ENCONTRADO', 'Peça não encontrada.');
    if (r === 'travada') return erro(res, 409, 'PECA_TRAVADA', 'Peça agendada, em publicação ou publicada não muda. Duplique ou cancele o agendamento.');
    res.json(r.salva);
  }),
);

/** Editar os textos; peça já aprovada volta a rascunho (o que muda precisa de nova aprovação). */
estudioRotas.patch(
  '/estudio/pecas/:id',
  assincrono(async (req, res) => {
    const p = await pecaOu404(req);
    if (!p) return erro(res, 404, 'NAO_ENCONTRADO', 'Peça não encontrada.');
    if (['agendada', 'publicando', 'publicada'].includes(p.estado)) return erro(res, 409, 'PECA_TRAVADA', 'Peça agendada, em publicação ou publicada não muda. Duplique ou cancele o agendamento.');
    const c = req.body ?? {};
    const longos = recusasDeTexto({ titulo: c.titulo, chamada: c.chamada, legenda: c.legenda, hashtags: c.hashtags, destaques: c.destaques });
    if (longos.length) return erro(res, 422, 'DADOS_INVALIDOS', 'Confira os textos.', longos);
    const mudar: Record<string, unknown> = {};
    if (texto(c.titulo)) mudar.titulo = texto(c.titulo);
    if ('chamada' in c) mudar.chamada = texto(c.chamada) || null;
    if ('legenda' in c) mudar.legenda = texto(c.legenda) || null;
    if ('hashtags' in c) mudar.hashtags = texto(c.hashtags) || null;
    if ('destaques' in c) mudar.destaques = (Array.isArray(c.destaques) ? c.destaques : []).map(texto).filter(Boolean);
    const r = await gravarEdicao(req, p.id, mudar);
    if (r === 'sumiu') return erro(res, 404, 'NAO_ENCONTRADO', 'Peça não encontrada.');
    if (r === 'travada') return erro(res, 409, 'PECA_TRAVADA', 'Peça agendada, em publicação ou publicada não muda. Duplique ou cancele o agendamento.');
    res.json(r.salva);
  }),
);

/**
 * Arte da peça: as imagens feitas no Canva ou em outra ferramenta (ou, nas peças antigas, pelo gerador do app), enviadas em
 * 2 passos. Substitui as anteriores; arte nova pede nova aprovação.
 */
estudioRotas.put(
  '/estudio/pecas/:id/arquivos',
  assincrono(async (req, res) => {
    const p = await pecaOu404(req);
    if (!p) return erro(res, 404, 'NAO_ENCONTRADO', 'Peça não encontrada.');
    if (['agendada', 'publicando', 'publicada'].includes(p.estado)) return erro(res, 409, 'PECA_TRAVADA', 'Peça agendada, em publicação ou publicada não muda.');
    const uploads = (Array.isArray(req.body?.upload_ids) ? req.body.upload_ids : []).map(id);
    const limite = p.formato === 'carrossel' ? MAX_SLIDES : 1;
    if (!uploads.length || uploads.some((u: number | null) => !u) || uploads.length > limite) {
      return erro(res, 422, 'DADOS_INVALIDOS', limite === 1 ? 'Envie uma imagem.' : `Envie de 1 a ${limite} imagens.`);
    }
    const motor = ['interno', 'canva_ia', 'upload'].includes(req.body?.motor) ? req.body.motor : 'upload';
    const dados = req.dados!;
    try {
      await dados.transaction(async (trx) => {
        // Os antigos são lidos dentro da transação: dois envios seguidos não somam artes.
        // Apagar leva o arquivo antigo para a fila de exclusão (arquivos.md).
        for (const a of await trx.varrerTudo('peca_arquivos', { filtros: { peca_id: p.id }, maximo: 50 })) await trx.deletar('peca_arquivos', a.id);
        for (const [ordem, upload] of uploads.entries()) await trx.criar('peca_arquivos', { peca_id: p.id, arquivo: upload, ordem });
        await trx.atualizar('pecas', p.id, { motor, ...(p.estado === 'aprovada' || p.estado === 'rejeitada' || p.estado === 'erro' ? { estado: 'rascunho', aprovada_em: null, aprovada_por_id: null, erro: null } : {}) });
      });
    } catch (e) {
      const recusa = uploadRecusado(e);
      if (recusa) return erro(res, recusa.status, 'UPLOAD_RECUSADO', recusa.mensagem);
      throw e;
    }
    const [peca] = await comArquivos(req, [(await dados.buscar('pecas', p.id))!]);
    res.json(peca);
  }),
);

estudioRotas.post(
  '/estudio/pecas/:id/aprovar',
  assincrono(async (req, res) => {
    const p = await pecaOu404(req);
    if (!p) return erro(res, 404, 'NAO_ENCONTRADO', 'Peça não encontrada.');
    // Peça com erro sem aprovação (de antes da D-86, quando a publicação aprovava na hora) também pode ser aprovada.
    if (!(p.estado === 'rascunho' || p.estado === 'rejeitada' || (p.estado === 'erro' && !p.aprovada_em))) return erro(res, 409, 'ESTADO_INVALIDO', 'Só rascunho é aprovado.');
    const arquivos = await req.dados!.listar('peca_arquivos', { filtros: { peca_id: p.id }, por_pagina: 1 });
    const imovel = await imovelDaPeca(req, p.imovel_id ?? null);
    const meuCreci = await creci(req);
    // CRECI na legenda (10.5) só se couber (D-93): a checagem roda sobre a legenda do corretor, e o
    // CRECI que não cabe no limite vira aviso, nunca pendência.
    const comCreci = legendaComCreci(p.legenda ?? null, p.hashtags ?? null, meuCreci);
    const checagem = checarPeca({ ...campos(p, arquivos.total), legenda: comCreci.legenda || null }, { creci: meuCreci, imovel: !!p.imovel_id, autorizacaoVigente: !!imovel?.vigente });
    if (!checagem.ok) return erro(res, 422, 'CHECAGEM_PENDENTE', 'Antes de aprovar, resolva:', checagem.pendencias);
    // Vale só sobre a peça que foi checada (#501): com a linha travada, qualquer mudança desde a leitura recusa. Assim uma
    // edição salva nesse meio-tempo não é desfeita, e de duas aprovações juntas sai uma, com um aviso de peça pronta.
    const aprovada = await req.dados!.transaction(async (trx) => {
      const viva = await relerSemMudanca(trx, 'pecas', p);
      if (viva === 'sumiu' || viva === 'mudou') return viva;
      return trx.atualizar('pecas', p.id, { estado: 'aprovada', ...(comCreci.legenda !== (p.legenda ?? '') ? { legenda: comCreci.legenda } : {}), aprovada_em: new Date().toISOString(), aprovada_por_id: req.contexto!.usuario.id });
    });
    if (aprovada === 'sumiu') return erro(res, 404, 'NAO_ENCONTRADO', 'Peça não encontrada.');
    if (aprovada === 'mudou') return erro(res, 409, 'PECA_MUDOU', 'A peça mudou ou já foi aprovada. Confira a situação dela.');
    await publicarEvento(req, 'peca_pronta', { peca_id: Number(p.id), imovel_id: p.imovel_id ? Number(p.imovel_id) : null });
    res.json({ ...aprovada, avisos: comCreci.aviso ? [...checagem.avisos, comCreci.aviso] : checagem.avisos });
  }),
);

estudioRotas.post(
  '/estudio/pecas/:id/rejeitar',
  assincrono(async (req, res) => {
    const p = await pecaOu404(req);
    if (!p) return erro(res, 404, 'NAO_ENCONTRADO', 'Peça não encontrada.');
    if (p.estado === 'publicada') return erro(res, 409, 'ESTADO_INVALIDO', 'Peça publicada não volta.');
    if (p.estado === 'agendada' || p.estado === 'publicando') return erro(res, 409, 'PECA_AGENDADA', 'Cancele o agendamento antes de rejeitar (peça em publicação não volta).');
    res.json(await req.dados!.atualizar('pecas', p.id, { estado: 'rejeitada', aprovada_em: null, aprovada_por_id: null }));
  }),
);

estudioRotas.patch(
  '/estudio/pecas/:id/remover',
  assincrono(async (req, res) => {
    const p = await pecaOu404(req);
    if (!p) return erro(res, 404, 'NAO_ENCONTRADO', 'Peça não encontrada.');
    if (p.estado === 'agendada' || p.estado === 'publicando') return erro(res, 409, 'PECA_AGENDADA', 'Cancele o agendamento antes de remover (peça em publicação espera o resultado).');
    await req.dados!.remover('pecas', p.id, req.contexto!.usuario.id);
    res.json({ id: p.id, removido: true });
  }),
);

/**
 * "Fazer em outra ferramenta" (D-74, D-86): a instrução pronta para a ferramenta escolhida
 * (`?ferramenta=canva|claude_design|outra`), as fotos públicas e o logo para baixar e as referências
 * escolhidas (`?referencias=1,2`), sempre só as da conta de escrita.
 */
estudioRotas.get(
  '/estudio/pecas/:id/instrucao',
  assincrono(async (req, res) => {
    const p = await pecaOu404(req);
    if (!p) return erro(res, 404, 'NAO_ENCONTRADO', 'Peça não encontrada.');
    const ferramenta = ferramentaValida(req.query.ferramenta);
    const imovel = await imovelDaPeca(req, p.imovel_id ?? null);
    const m = await marca(req);
    const pedidas = new Set(String(req.query.referencias ?? '').split(',').map(id).filter(Boolean));
    const referencias = m.referencias.filter((r) => pedidas.has(r.id));
    const fotos = (imovel?.fotos ?? []).slice(0, p.formato === 'carrossel' ? MAX_SLIDES : 3);
    const prompt = promptFerramenta(
      ferramenta,
      { formato: p.formato, objetivo: p.objetivo, textos: { titulo: p.titulo, chamada: p.chamada ?? '', destaques: Array.isArray(p.destaques) ? p.destaques : [], legenda: p.legenda ?? '', hashtags: [] }, fotos: fotos.length, referencias: referencias.map((r) => r.url!), logo: !!m.logo_url },
      m,
      imovel?.arte ?? null,
    );
    res.json({ ferramenta, prompt, onde: FERRAMENTA[ferramenta].onde, fotos, logo_url: m.logo_url, referencias, abrir: FERRAMENTA[ferramenta].abrir });
  }),
);
