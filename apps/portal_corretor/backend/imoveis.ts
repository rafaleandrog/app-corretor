import '@urbiverso/sdk/express';
import { Router, type Request, type Response } from 'express';
import type { ContextoListener, HelperDados } from '@urbiverso/sdk';
import {
  AMBIENTES,
  autorizacaoVigente,
  combina,
  perfilSemCriterio,
  contextoDescricao,
  INSTRUCAO_DESCRICAO,
  INSTRUCAO_FOTO,
  podeGerarDescricao,
  proximoCodigo,
  qualidadeAnuncio,
  SCHEMA_DESCRICAO,
  SCHEMA_DITADO,
  INSTRUCAO_DITADO,
  INSTRUCAO_LINK,
  camposDoDitado,
  SCHEMA_FOTO,
  SITUACOES_ANUNCIADAS,
  SITUACOES_IMOVEL,
  situacaoAutorizacao,
  sugerirOrdem,
  TIPOS_MATERIAL,
  TIPOS_MIDIA,
  validarAutorizacao,
  validarEmpreendimento,
  validarImovel,
  janelaNumerosImovel,
  numerosPorImovel,
  type Autorizacao,
  type NumerosImovel,
} from '../comum/imoveis';
import { enderecoPermitido } from '../comum/link-anuncio';
import { normalizarPapeis } from '../comum/crm';
import { ROTULO_REACAO_CLIENTE } from '../comum/portal-cliente';
import { ENCERRADOS } from '../comum/negociacao';
import { assincrono, erro, exigirPapel, guardarCorretor, id, negociacaoAbertaImpede, primeiro } from './acesso';
import { lerPagina, PaginaIlegivel, podeLerLink } from './link-anuncio';
import { contaDoRequest, paginaDaConta, tentarSincronizar } from './vitrine';
import { publicarDoSistema, publicarEvento } from './eventos';
import { chaveDaRotina, classificarPorRegra, tituloDaAcao } from '../comum/envelope';
import { diaCivil } from '../comum/fuso';
import { gravarEnvelope, publicarEntradas } from './envelope';
import schema from '../schema.json';

// Imóveis (anúncios), mídias, autorizações de venda e empreendimentos (bloco 3). Tabelas
// segregadas por conta; arquivos servidos só por URL assinada gerada aqui (tabela `restrito`).
export const imoveisRotas: Router = Router();
guardarCorretor(imoveisRotas, ['/imoveis', '/autorizacoes', '/empreendimentos']);

const POR_PAGINA = 50;
const TTL_URL = 3600;
/** Teto de arquivos por imóvel: mantém a listagem (50 imóveis por página) dentro do `maximo` da leitura. */
const LIMITE_MIDIAS = 80;
const violouUnico = (e: unknown) => (e as { code?: string })?.code === '23505';
/** Hoje no fuso da conta, `AAAA-MM-DD` (as datas da autorização são datas civis). */
const hoje = (req: Request) => new Date().toLocaleDateString('sv-SE', { timeZone: req.contexto?.fuso || 'America/Sao_Paulo' });

/** URL assinada de um arquivo; sem `req.arquivos` (teste, contexto sem schema), sem URL. */
async function url(req: Request, arquivo: number | null | undefined): Promise<string | null> {
  if (!arquivo || !req.arquivos) return null;
  try {
    return await req.arquivos.url(arquivo, TTL_URL);
  } catch {
    return null; // arquivo que saiu (Faxina, takedown) não derruba a ficha
  }
}

/**
 * Há CRECI para o aviso da ficha (D-93)? Mesma regra do editor da página (`visao`) e do Estúdio
 * (`creci`): o perfil do próprio usuário na conta de escrita, ou o jurídico dessa conta. Quem atende
 * várias contas lê todas, e o CRECI de outro corretor ou de outra conta não pode contar.
 */
async function temCreci(req: Request): Promise<boolean> {
  const dados = req.dados!;
  const contaId = contaDoRequest(req);
  const [eu, conta] = await Promise.all([
    primeiro(dados, 'perfis_corretor', { usuario_id: req.contexto!.usuario.id, conta_id: contaId }),
    primeiro(dados, 'perfil_conta', { chave: 'conta', conta_id: contaId }),
  ]);
  return !!(eu?.creci || conta?.creci_juridico);
}

/** Erro de `upload_id` recusado pelo framework (vencido, de outro usuário, destino errado). */
export function uploadRecusado(e: unknown): { status: number; mensagem: string } | null {
  const c = (e as { codigo?: string })?.codigo;
  if (!c?.startsWith('ARQUIVOS_')) return null;
  return {
    status: c === 'ARQUIVOS_UPLOAD_DE_OUTRO_USUARIO' ? 403 : c === 'ARQUIVOS_DESTINO_INVALIDO' ? 400 : c === 'ARQUIVOS_NAO_ENCONTRADO' ? 404 : 410,
    mensagem: 'O arquivo enviado expirou ou não serve para este campo. Envie de novo.',
  };
}

/** Mídias, autorizações e a qualidade de um conjunto de imóveis, numa chamada de `varrerTudo` por tabela. */
async function complementos(req: Request, imoveis: Record<string, any>[]) {
  const dados = req.dados!;
  if (!imoveis.length) return new Map<number, { midias: any[]; autorizacoes: any[] }>();
  const ids = imoveis.map((i) => i.id).join(',');
  const [midias, autorizacoes] = await Promise.all([
    dados.varrerTudo('imovel_midias', { filtros: { imovel_id: ids }, ordenar: 'ordem', ordem: 'asc', maximo: 5000 }),
    dados.varrerTudo('autorizacoes_venda', { filtros: { imovel_id: ids }, ordenar: 'id', ordem: 'desc', maximo: 2000 }),
  ]);
  const mapa = new Map<number, { midias: any[]; autorizacoes: any[] }>();
  for (const i of imoveis) mapa.set(i.id, { midias: [], autorizacoes: [] });
  for (const m of midias) mapa.get(m.imovel_id)?.midias.push(m);
  for (const a of autorizacoes) mapa.get(a.imovel_id)?.autorizacoes.push(a);
  return mapa;
}

/** Teto de linhas, por tabela, nas leituras dos números por imóvel: acima dele o imóvel sai com `numeros_90d: null`. */
export const LIMITE_NUMEROS_IMOVEL = 50_000;

/**
 * `maximo` do `varrerTudo` nos números: o dobro do teto. Quem decide "passou do teto" é o `total` do `listar`
 * (banco-de-dados.md: o envelope traz `total`, o COUNT do mesmo recorte) e, depois da leitura, o tamanho do que
 * veio; o `maximo` é só a folga para linhas que cheguem entre essa leitura do `total` e a varredura, e se ainda
 * assim estourar o erro sobe como qualquer outro (o doc diz que `maximo` lança, não corta; a mensagem não é contrato).
 * A varredura pagina em lotes (`lote`, 500 por default, cada lote uma ida ao banco): o `maximo` vale para o total, não por lote.
 */
const MAXIMO_LEITURA_NUMEROS = LIMITE_NUMEROS_IMOVEL * 2;

/**
 * Números de 90 dias (#364) de um conjunto de imóveis. Cada tabela é lida para todos os imóveis da página, nunca
 * por imóvel: um `listar` de uma linha (`por_pagina: 1`, para ler o `total`) e, cabendo no teto, um `varrerTudo`, no máximo duas chamadas do helper
 * por tabela, qualquer que seja o número de imóveis; `atividades` e `propostas` só são lidas se houver visita ou
 * negociação para ligar (senão, zero chamada). Número nunca vem de leitura parcial: se o `total` de alguma tabela
 * (ou o que a varredura trouxe) passa de `LIMITE_NUMEROS_IMOVEL`, todos os imóveis da página saem com
 * `numeros_90d: null` (ausência explícita), sem derrubar a rota. Qualquer erro de leitura sobe. Tudo pelo
 * `req.dados`, restrito à conta ativa: o recorte é por conta.
 */
async function numerosDosImoveis(req: Request, imoveis: Record<string, any>[]): Promise<Map<number, NumerosImovel | null>> {
  if (!imoveis.length) return new Map();
  const dados = req.dados!;
  const ids = imoveis.map((i) => Number(i.id));
  const lista = ids.join(',');
  const j = janelaNumerosImovel(new Date(), req.contexto?.fuso || 'America/Sao_Paulo');
  const janela = (coluna: string) => ({ [`${coluna}[gte]`]: j.de, [`${coluna}[lt]`]: j.ate });
  const semNumeros = () => new Map<number, NumerosImovel | null>(ids.map((i) => [i, null]));
  /** Linhas da tabela no recorte, ou `null` se passam do teto (nunca uma fatia). */
  const ler = async (tabela: string, filtros: Record<string, unknown>): Promise<Record<string, any>[] | null> => {
    const { total } = await dados.listar(tabela, { filtros, por_pagina: 1 });
    if (total > LIMITE_NUMEROS_IMOVEL) return null;
    const linhas = await dados.varrerTudo(tabela, { filtros, maximo: MAXIMO_LEITURA_NUMEROS });
    return linhas.length > LIMITE_NUMEROS_IMOVEL ? null : linhas;
  };
  const [sinais, negocios, visitas, negociacoes] = await Promise.all([
    ler('sinais_pagina', { imovel_id: lista, tipo: 'visita,ficha', ...janela('ocorrido_em') }),
    ler('negocios', { imovel_id: lista, pipeline: 'compra', ...janela('criado_em') }),
    ler('visitas', { imovel_id: lista }),
    ler('negociacoes', { imovel_id: lista }),
  ]);
  if (!sinais || !negocios || !visitas || !negociacoes) return semNumeros();
  const idsAtividade = [...new Set(visitas.map((v) => v.atividade_id).filter((x) => x != null))];
  const idsNegociacao = negociacoes.map((n) => n.id);
  const [atividades, propostas] = await Promise.all([
    idsAtividade.length ? ler('atividades', { id: idsAtividade.join(','), tipo: 'visita', status: 'feita', ...janela('quando') }) : [],
    idsNegociacao.length ? ler('propostas', { negociacao_id: idsNegociacao.join(','), ...janela('criado_em') }) : [],
  ]);
  if (!atividades || !propostas) return semNumeros();
  const atividadePorId = new Map(atividades.map((a) => [a.id, a]));
  const imovelDaNegociacao = new Map(negociacoes.map((n) => [n.id, n.imovel_id]));
  return numerosPorImovel(
    ids,
    {
      sinais,
      negocios,
      visitas: visitas.flatMap((v) => {
        const a = atividadePorId.get(v.atividade_id);
        return a ? [{ imovel_id: v.imovel_id, quando: a.quando, status: a.status }] : [];
      }),
      propostas: propostas.map((p) => ({ imovel_id: imovelDaNegociacao.get(p.negociacao_id), negociacao_id: p.negociacao_id, criado_em: p.criado_em })),
    },
    j,
  );
}

function resumo(im: Record<string, any>, extra: { midias: any[]; autorizacoes: any[] }, dia: string) {
  const vigente = extra.autorizacoes.some((a) => autorizacaoVigente(a as Autorizacao, dia));
  const fotosPublicas = extra.midias.filter((m) => m.tipo === 'foto' && m.publica).length;
  const qualidade = qualidadeAnuncio(im, { fotosPublicas, autorizacaoVigente: vigente });
  // Publicável: o que poderá aparecer fora do app (Minha Página, ficha pública) — bloco 5 lê isto.
  const publicavel = im.publicado_pagina && SITUACOES_ANUNCIADAS.includes(im.situacao) && vigente;
  return { qualidade, autorizacao_vigente: vigente, publicavel, fotos_publicas: fotosPublicas };
}

/** Anunciável (spec 6.3): situação ativa ou reservada e autorização de venda assinada e vigente. Mesma regra da seleção da conversa. */
export async function imovelAnunciavel(req: Request, im: Record<string, any>): Promise<boolean> {
  if (!SITUACOES_ANUNCIADAS.includes(im.situacao)) return false;
  const auts = await req.dados!.listar('autorizacoes_venda', { filtros: { imovel_id: im.id, situacao: 'assinada' }, por_pagina: 50 });
  return auts.dados.some((a) => autorizacaoVigente(a as Autorizacao, hoje(req)));
}

/** Conteúdo devolvido pela extração (texto JSON ou objeto); `null` se não for um objeto. */
function lerObjeto(conteudo: unknown): Record<string, unknown> | null {
  let v = conteudo;
  if (typeof v === 'string') {
    try {
      v = JSON.parse(v);
    } catch {
      return null;
    }
  }
  return v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : null;
}

/**
 * Erro do helper de IA (ia.md: "o helper lança exceções que a app deve capturar"): vira 503 com
 * mensagem do app, sem repassar o texto interno. Erro que não é da IA segue para o tratador.
 */
function falhaIa(res: Response, e: unknown, mensagem: string) {
  const codigo = (e as { codigo?: string })?.codigo;
  // Sem código, ou slot fora do manifesto (bug do app, ia.md): não vira "IA indisponível".
  if (!codigo || codigo === 'SLOT_INVALIDO') throw e;
  return erro(res, 503, 'IA_INDISPONIVEL', codigo === 'SLOT_NAO_CONFIGURADO' ? 'A IA não está liberada para o app agora.' : mensagem);
}

/** `estadoSlot` sem custo; falha da sonda conta como indisponível, salvo slot fora do manifesto. */
async function sondar(req: Request, slot: string) {
  if (!req.ia) return null;
  try {
    return await req.ia.estadoSlot(slot);
  } catch (e) {
    if ((e as { codigo?: string })?.codigo === 'SLOT_INVALIDO') throw e;
    return null;
  }
}

// ---------- Imóveis ----------

imoveisRotas.get(
  '/imoveis',
  assincrono(async (req, res) => {
    const filtros: Record<string, unknown> = {};
    if (typeof req.query.situacao === 'string' && (SITUACOES_IMOVEL as readonly string[]).includes(req.query.situacao)) filtros.situacao = req.query.situacao;
    const eid = id(req.query.empreendimento_id);
    if (eid) filtros.empreendimento_id = eid;
    if (req.query.publicado_pagina === 'true') filtros.publicado_pagina = true;
    // Chip "Privados" (P06): só os que não estão na página.
    if (req.query.publicado_pagina === 'false') filtros.publicado_pagina = false;
    const busca = typeof req.query.busca === 'string' ? req.query.busca.trim().slice(0, 100) : '';
    const pagina = Math.min(Math.max(Math.trunc(Number(req.query.pagina)) || 1, 1), 1000);
    const r = await req.dados!.listar('imoveis', {
      filtros,
      busca_ou: busca ? { colunas: ['codigo', 'titulo', 'bairro', 'cidade'], termo: busca } : undefined,
      ordenar: 'atualizado_em',
      ordem: 'desc',
      pagina,
      por_pagina: POR_PAGINA,
    });
    const [extras, numeros] = await Promise.all([complementos(req, r.dados), numerosDosImoveis(req, r.dados)]);
    const dia = hoje(req);
    const dados = await Promise.all(
      r.dados.map(async (im) => {
        const extra = extras.get(im.id)!;
        const capa = extra.midias.find((m) => m.tipo === 'foto');
        return { ...im, ...resumo(im, extra, dia), capa_url: await url(req, capa?.arquivo), numeros_90d: numeros.get(Number(im.id)) ?? null };
      }),
    );
    res.json({ ...r, dados });
  }),
);

imoveisRotas.post(
  '/imoveis',
  assincrono(async (req, res) => {
    // Rascunho vazio (P07 e M3: o cadastro começa pelas fotos): sem tipo nem cidade, que vêm no passo 2.
    // O tipo é obrigatório na coluna: o rascunho nasce "outro" e a tela o pede de novo no passo 2.
    const vazio = req.body?.rascunho === true;
    const v = validarImovel(req.body ?? {}, vazio);
    if (!v.ok) return erro(res, 422, 'DADOS_INVALIDOS', 'Confira o imóvel.', v.erros);
    if (vazio && !v.dados.tipo) v.dados.tipo = 'outro';
    const dados = req.dados!;
    // Código do corretor, ou o próximo `IM-nnnn`. Código repetido entre os vivos: 409 ou próximo número.
    const proprio = v.dados.codigo;
    for (let tentativa = 0; tentativa < 5; tentativa++) {
      const codigo =
        proprio ?? proximoCodigo((await dados.listar('imoveis', { filtros: { 'codigo[busca]': 'IM-' }, ordenar: 'id', ordem: 'desc', por_pagina: 200 })).dados.map((i) => i.codigo));
      try {
        const imovel = await dados.criar('imoveis', { ...v.dados, codigo, situacao: 'rascunho', publicado_pagina: false });
        await publicarEvento(req, 'imovel_criado', { imovel_id: Number(imovel.id) });
        return res.status(201).json(imovel);
      } catch (e) {
        if (!violouUnico(e)) throw e;
        if (proprio) return erro(res, 409, 'CODIGO_REPETIDO', `Já existe um imóvel com o código ${proprio}.`);
      }
    }
    return erro(res, 409, 'CODIGO_REPETIDO', 'Não foi possível gerar o código agora. Tente de novo.');
  }),
);

imoveisRotas.get(
  '/imoveis/ia',
  assincrono(async (req, res) => {
    // Sonda sem custo (estadoSlot): a tela mostra os botões de IA só quando o slot resolve.
    const estado = async (slot: string) => {
      if (!req.ia) return false;
      try {
        return !!(await req.ia.estadoSlot(slot)).efetivo;
      } catch (e) {
        // Slot fora do manifesto é bug do app, não "IA desligada": não esconde.
        if ((e as { codigo?: string })?.codigo === 'SLOT_INVALIDO') throw e;
        return false;
      }
    };
    res.json({ fotos: await estado('fotos'), conteudo: await estado('conteudo') });
  }),
);

const LINK_ILEGIVEL = 'Não consegui ler este link. Cole o texto do anúncio em Ditar o resto.';

/**
 * Imóvel por link (R5-N4, D-169): lê a página do anúncio e devolve os campos pelo mesmo esquema do ditado.
 * Sugestão: não grava o imóvel, não guarda a página e não copia fotos. A defesa do endereço está em
 * `comum/link-anuncio.ts` e `backend/link-anuncio.ts`.
 */
async function imovelPorLink(req: Request, res: Response) {
  const url = enderecoPermitido(req.body.url);
  if (!url) return erro(res, 422, 'LINK_INVALIDO', 'Cole o endereço completo do anúncio, começando com https://.');
  const conta = contaDoRequest(req);
  // A sonda vem antes da leitura: sem IA, nada sai para a internet nem gasta o limite.
  const estado = await sondar(req, 'conteudo');
  if (!estado?.efetivo) return erro(res, 503, 'IA_INDISPONIVEL', 'A IA não está disponível agora. Preencha os campos à mão.');
  if (!podeLerLink(conta)) return erro(res, 429, 'MUITAS_LEITURAS', 'Você já leu muitos links nesta hora. Espere um pouco ou cole o texto do anúncio em Ditar o resto.');
  let pagina;
  try {
    pagina = await lerPagina(url);
  } catch (e) {
    if (!(e instanceof PaginaIlegivel)) throw e;
    return erro(res, 422, 'LINK_ILEGIVEL', LINK_ILEGIVEL);
  }
  let r;
  try {
    r = await req.ia!.consultar({ contexto: `Texto da página do anúncio:\n${pagina.texto}`, schema: SCHEMA_DITADO, slot: 'conteudo', instrucoes_sistema: INSTRUCAO_LINK });
  } catch (e) {
    return falhaIa(res, e, 'A IA não entendeu agora. Tente de novo ou preencha à mão.');
  }
  const campos = camposDoDitado((r.dados ?? {}) as Record<string, unknown>);
  const avisos: string[] = [];
  if (!Object.keys(campos).length) avisos.push('Não achei dados do imóvel nesta página.');
  if (campos.preco) avisos.push('Confira o preço: ele veio do anúncio.');
  if (pagina.cortada) avisos.push('A página é muito grande: li só o começo dela.');
  res.json({ campos, origem: { host: pagina.host }, avisos });
}

// "Ditar o resto" (P07, passo 2): o texto que o microfone do `urbi-redator` transcreveu vira os campos
// do cadastro. Sugestão: não grava; a tela preenche só o que o corretor ainda não mexeu. Com `{ url }` no lugar
// de `{ texto }`, os campos vêm da página de um anúncio (`imovelPorLink`).
imoveisRotas.post(
  '/imoveis/ia',
  assincrono(async (req, res) => {
    if (req.body?.url !== undefined) return imovelPorLink(req, res);
    const texto = typeof req.body?.texto === 'string' ? req.body.texto.trim().slice(0, 4000) : '';
    if (!texto) return erro(res, 422, 'DADOS_INVALIDOS', 'Dite ou escreva os dados do imóvel.');
    const estado = await sondar(req, 'conteudo');
    if (!estado?.efetivo) return erro(res, 503, 'IA_INDISPONIVEL', 'A IA não está disponível agora. Preencha os campos à mão.');
    let r;
    try {
      r = await req.ia!.consultar({ contexto: `Fala do corretor: ${texto}`, schema: SCHEMA_DITADO, slot: 'conteudo', instrucoes_sistema: INSTRUCAO_DITADO });
    } catch (e) {
      return falhaIa(res, e, 'A IA não entendeu agora. Tente de novo ou preencha à mão.');
    }
    res.json({ campos: camposDoDitado((r.dados ?? {}) as Record<string, unknown>) });
  }),
);

imoveisRotas.get(
  '/imoveis/:id',
  assincrono(async (req, res) => {
    const iid = id(req.params.id);
    const dados = req.dados!;
    const imovel = iid ? await dados.buscar('imoveis', iid) : null;
    if (!imovel) return erro(res, 404, 'NAO_ENCONTRADO', 'Imóvel não encontrado.');
    const [extras, creci, visitas, negocios, numeros, reacoes] = await Promise.all([
      complementos(req, [imovel]),
      temCreci(req),
      dados.listar('visitas', { filtros: { imovel_id: iid }, ordenar: 'id', ordem: 'desc', por_pagina: 100 }),
      dados.listar('negocios', { filtros: { imovel_id: iid }, por_pagina: 100 }),
      numerosDosImoveis(req, [imovel]),
      dados.listar('selecao_itens', { filtros: { imovel_id: iid }, ordenar: 'id', ordem: 'desc', por_pagina: 100 }),
    ]);
    const interessados = await interessadosDoImovel(dados, negocios.dados, reacoes.dados, negocios.total > negocios.dados.length || reacoes.total > reacoes.dados.length);
    const extra = extras.get(iid!)!;
    const dia = hoje(req);
    const idsAtividade = visitas.dados.map((v) => v.atividade_id);
    const atividades = idsAtividade.length ? (await dados.listar('atividades', { filtros: { id: idsAtividade.join(',') }, por_pagina: 100 })).dados : [];
    const porAtividade = new Map(atividades.map((a) => [a.id, a]));
    res.json({
      // Números de 90 dias (#364) dentro do imóvel, a mesma chave de cada item da lista.
      imovel: { ...imovel, numeros_90d: numeros.get(Number(imovel.id)) ?? null },
      ...resumo(imovel, extra, dia),
      // Só para o aviso discreto em "o que falta" (D-93): o CRECI não pesa na nota.
      sem_creci: !creci,
      midias: await Promise.all(extra.midias.map(async (m) => ({ ...m, url: await url(req, m.arquivo) }))),
      autorizacoes: extra.autorizacoes.map((a) => ({ ...a, situacao_efetiva: situacaoAutorizacao(a as Autorizacao, dia), vigente: autorizacaoVigente(a as Autorizacao, dia) })),
      visitas: visitas.dados.map((v) => {
        const a = porAtividade.get(v.atividade_id);
        return { ...v, quando: a?.quando ?? null, status: a?.status ?? null, contato_id: a?.contato_id ?? null, contato_nome: a?.contato_nome ?? null };
      }),
      negocios: negocios.dados,
      // Interessados (I6): quem tem negócio ligado ao imóvel ou reagiu a ele numa seleção, com a situação de cada um.
      interessados: interessados.lista,
      // Passou dos tetos de leitura (100 negócios, 100 reações, 50 pessoas): a lista é dos primeiros, e a tela diz isso.
      interessados_truncado: interessados.truncado,
    });
  }),
);

/**
 * Interessados do imóvel: o contato de cada negócio ligado a ele (etapa do negócio) e de cada seleção com
 * reação dele ao imóvel. Um contato aparece uma vez (o negócio vale mais que a reação). Só leitura da conta
 * ativa (`req.dados`); contato anonimizado ou removido não entra.
 */
async function interessadosDoImovel(dados: HelperDados, negocios: Record<string, any>[], itens: Record<string, any>[], leituraCortada: boolean) {
  const comReacao = itens.filter((i) => i.reacao);
  const selecoes = comReacao.length ? (await dados.listar('selecoes', { filtros: { id: [...new Set(comReacao.map((i) => i.selecao_id))].join(',') }, por_pagina: 100 })).dados : [];
  const contatoDaSelecao = new Map(selecoes.map((s) => [Number(s.id), Number(s.contato_id)]));
  const etapaIds = [...new Set(negocios.map((n) => n.etapa_id).filter(Boolean))];
  const etapas = etapaIds.length ? (await dados.listar('etapas_funil', { filtros: { id: etapaIds.join(',') }, por_pagina: 100 })).dados : [];
  const nomeEtapa = new Map(etapas.map((e) => [Number(e.id), String(e.nome)]));
  const situacao = new Map<number, { situacao: string; origem: 'negocio' | 'selecao' }>();
  for (const n of negocios) {
    const c = Number(n.contato_id);
    if (c && !situacao.has(c)) situacao.set(c, { situacao: n.ganho_em ? 'Fechou' : n.perdido_em ? 'Perdeu' : (nomeEtapa.get(Number(n.etapa_id)) ?? 'Negócio aberto'), origem: 'negocio' });
  }
  for (const i of comReacao) {
    const c = contatoDaSelecao.get(Number(i.selecao_id));
    if (c && !situacao.has(c)) situacao.set(c, { situacao: ROTULO_REACAO_CLIENTE[String(i.reacao)] ?? 'Reagiu', origem: 'selecao' });
  }
  const todos = [...situacao.keys()];
  const ids = todos.slice(0, 50);
  const truncado = leituraCortada || todos.length > ids.length;
  if (!ids.length) return { lista: [], truncado };
  const contatos = (await dados.listar('contatos', { filtros: { id: ids.join(',') }, por_pagina: 50 })).dados;
  const lista = contatos
    .filter((c) => !c.anonimizado_em)
    .map((c) => ({ contato_id: Number(c.id), nome: String(c.nome ?? 'Cliente'), ...situacao.get(Number(c.id))! }));
  return { lista, truncado };
}

/** Linhas por ida ao banco e tetos da rota de contexto: `varrerTudo` lança ao passar do `maximo`, e a rota não pode falhar pelo tamanho da conta. */
const LOTE_CONTEXTO = 500;
const LIMITE_ENVIOS_CONTEXTO = 10_000;
const LIMITE_PERFIS_CONTEXTO = 10_000;

/** Lê por páginas até `limite` linhas, sem lançar: passou disso, devolve o que leu (por padrão, as mais novas). */
async function lerAte(dados: HelperDados, tabela: string, filtros: Record<string, unknown>, limite: number, ordem: 'asc' | 'desc' = 'desc') {
  const linhas: Record<string, any>[] = [];
  for (let pagina = 1; linhas.length < limite; pagina++) {
    const r = await dados.listar(tabela, { filtros, ordenar: 'id', ordem, por_pagina: LOTE_CONTEXTO, pagina });
    linhas.push(...r.dados);
    if (pagina >= r.paginas) break;
  }
  return linhas.slice(0, limite);
}

/**
 * Até 10 compradores com perfil de busca (não anonimizados) que combinam com o imóvel. Procura nos primeiros
 * `LIMITE_PERFIS_CONTEXTO` contatos com perfil, em ordem de cadastro, e para ao achar 10: em conta enorme a lista
 * pode ser um subconjunto dos que combinam.
 */
async function compradoresQueCombinam(dados: HelperDados, imovel: Record<string, any>) {
  const achados: { id: number; nome: string; temperatura: string | null; motivos: string[] }[] = [];
  let lidos = 0;
  for (let pagina = 1; achados.length < 10 && lidos < LIMITE_PERFIS_CONTEXTO; pagina++) {
    const r = await dados.listar('contatos', {
      filtros: { 'perfil_busca[nulo]': 'false', 'anonimizado_em[nulo]': 'true' },
      ordenar: 'id',
      ordem: 'asc',
      por_pagina: LOTE_CONTEXTO,
      pagina,
    });
    lidos += r.dados.length;
    for (const c of r.dados) {
      if (achados.length >= 10) break;
      if (!normalizarPapeis(c.papeis).includes('comprador')) continue;
      const motivos = combina(c.perfil_busca, imovel);
      if (motivos) achados.push({ id: c.id, nome: c.nome, temperatura: c.temperatura ?? null, motivos });
    }
    if (pagina >= r.paginas) break;
  }
  return achados;
}

/**
 * Coluna da direita da ficha (P06): a qualidade com o que falta, os números dos últimos 30 dias do
 * imóvel e os clientes da conta cujo perfil de busca combina com ele (`combina`, comum/imoveis.ts).
 * Tudo pelo `req.dados`: o imóvel de outra conta é "não encontrado", e os clientes são os da conta.
 */
imoveisRotas.get(
  '/imoveis/:id/contexto',
  assincrono(async (req, res) => {
    const iid = id(req.params.id);
    const dados = req.dados!;
    const imovel = iid ? await dados.buscar('imoveis', iid) : null;
    if (!imovel) return erro(res, 404, 'NAO_ENCONTRADO', 'Imóvel não encontrado.');
    const desde = new Date(Date.now() - 30 * 86400e3).toISOString();
    const [extras, creci, visitas, envios, negocios, perfis, sinais, contatos, pagina] = await Promise.all([
      complementos(req, [imovel]),
      temCreci(req),
      dados.listar('visitas', { filtros: { imovel_id: iid, 'criado_em[gte]': desde }, por_pagina: 1 }),
      lerAte(dados, 'envios', { imovel_id: iid, 'enviado_em[gte]': desde }, LIMITE_ENVIOS_CONTEXTO, 'asc'),
      dados.listar('negocios', { filtros: { imovel_id: iid }, por_pagina: 1 }),
      compradoresQueCombinam(dados, imovel),
      // Visitas à ficha e contatos (#507): a regra de `numerosPorImovel`, na janela dos outros números deste cartão.
      dados.listar('sinais_pagina', { filtros: { imovel_id: iid, tipo: 'visita,ficha', 'ocorrido_em[gte]': desde }, por_pagina: 1 }),
      dados.listar('negocios', { filtros: { imovel_id: iid, pipeline: 'compra', 'criado_em[gte]': desde }, por_pagina: 1 }),
      paginaDaConta(dados, Number(imovel.conta_id)),
    ]);
    const { qualidade } = resumo(imovel, extras.get(iid!)!, hoje(req));
    const combinam = perfis;
    res.json({
      qualidade,
      sem_creci: !creci,
      numeros: {
        visitas: visitas.total,
        enviados: new Set(envios.map((e) => e.contato_id)).size,
        cliques: envios.reduce((s, e) => s + (Number(e.cliques) || 0), 0),
        negocios: negocios.total,
        // Sem nenhuma visita e com a medição desligada (a mesma regra de `numerosPagina`), não há o que contar: nulo, não zero.
        visitas_ficha: sinais.total || pagina?.url_sinal ? sinais.total : null,
        contatos: contatos.total,
      },
      combinam,
      anunciavel: await imovelAnunciavel(req, imovel),
    });
  }),
);

/** Teto de imóveis anunciados varridos e de achados devolvidos em "imóveis que combinam" (R5-N1). */
export const LIMITE_IMOVEIS_VARRIDOS = 10_000;
const LIMITE_IMOVEIS_QUE_COMBINAM = 20;
/** Teto, por tabela, das leituras dos itens achados (autorizações, envios e seleções). */
const LIMITE_LEITURA_COMBINAM = 10_000;

/** Quando cada imóvel foi enviado ao contato pela última vez: envio do imóvel ou seleção com ele. */
async function enviadosAoContato(dados: HelperDados, contatoId: number, imovelIds: number[]) {
  const quando = new Map<number, string>();
  if (!imovelIds.length) return quando;
  const marcar = (imovelId: unknown, em: unknown) => {
    if (!em) return;
    const t = new Date(em as string).toISOString();
    const i = Number(imovelId);
    if (t > (quando.get(i) ?? '')) quando.set(i, t);
  };
  const ids = imovelIds.join(',');
  const [envios, selecoes] = await Promise.all([
    lerAte(dados, 'envios', { contato_id: contatoId, imovel_id: ids }, LIMITE_LEITURA_COMBINAM),
    lerAte(dados, 'selecoes', { contato_id: contatoId, 'enviada_em[nulo]': 'false' }, LIMITE_LEITURA_COMBINAM),
  ]);
  for (const e of envios) marcar(e.imovel_id, e.enviado_em);
  if (selecoes.length) {
    const enviadaEm = new Map(selecoes.map((s) => [Number(s.id), s.enviada_em]));
    const itens = await lerAte(dados, 'selecao_itens', { selecao_id: [...enviadaEm.keys()].join(','), imovel_id: ids }, LIMITE_LEITURA_COMBINAM);
    for (const i of itens) marcar(i.imovel_id, enviadaEm.get(Number(i.selecao_id)));
  }
  return quando;
}

/**
 * Imóveis da conta que combinam com o que o cliente procura (R5-N1, plano da rodada 5 § 5.1): o sentido
 * inverso de `compradoresQueCombinam`, com a mesma regra (`combina`). Só entram os que a "Nova seleção"
 * aceita (ativo ou reservado, com autorização de venda vigente). `combina` exige todos os critérios
 * informados, então todo achado bate a mesma quantidade deles e a ordem é a do mais recente: por isso
 * dá para parar no vigésimo. `truncado`: sobrou imóvel sem olhar (vinte achados ou teto de leitura).
 */
imoveisRotas.get(
  '/contatos/:id/imoveis-que-combinam',
  exigirPapel('corretor'),
  assincrono(async (req, res) => {
    const cid = id(req.params.id);
    const dados = req.dados!;
    const contato = cid ? await dados.buscar('contatos', cid) : null;
    if (!contato) return erro(res, 404, 'NAO_ENCONTRADO', 'Contato não encontrado.');
    if (perfilSemCriterio(contato.perfil_busca)) return res.json({ itens: [], perfil_vazio: true, truncado: false });
    const dia = hoje(req);
    const achados: { im: Record<string, any>; motivos: string[] }[] = [];
    let lidos = 0;
    let truncado = false;
    for (let pagina = 1; ; pagina++) {
      const r = await dados.listar('imoveis', { filtros: { situacao: SITUACOES_ANUNCIADAS.join(',') }, ordenar: 'id', ordem: 'desc', por_pagina: LOTE_CONTEXTO, pagina });
      const candidatos = r.dados.flatMap((im) => {
        const motivos = combina(contato.perfil_busca, im);
        return motivos ? [{ im, motivos }] : [];
      });
      const autorizacoes = candidatos.length
        ? await lerAte(dados, 'autorizacoes_venda', { imovel_id: candidatos.map((c) => c.im.id).join(','), situacao: 'assinada' }, LIMITE_LEITURA_COMBINAM)
        : [];
      const vigentes = new Set(autorizacoes.filter((a) => autorizacaoVigente(a as Autorizacao, dia)).map((a) => Number(a.imovel_id)));
      for (const c of candidatos) {
        if (!vigentes.has(Number(c.im.id))) continue;
        achados.push(c);
        if (achados.length === LIMITE_IMOVEIS_QUE_COMBINAM) break;
      }
      lidos += r.dados.length;
      const ultimoAchado = achados.at(-1);
      if (achados.length === LIMITE_IMOVEIS_QUE_COMBINAM) {
        truncado = pagina < r.paginas || r.dados.at(-1)?.id !== ultimoAchado!.im.id;
        break;
      }
      if (pagina >= r.paginas) break;
      if (lidos >= LIMITE_IMOVEIS_VARRIDOS) {
        truncado = true;
        break;
      }
    }
    const enviados = await enviadosAoContato(dados, cid!, achados.map((c) => Number(c.im.id)));
    res.json({
      itens: achados.map(({ im, motivos }) => ({
        id: im.id,
        codigo: im.codigo,
        titulo: im.titulo ?? null,
        bairro: im.bairro ?? null,
        preco_c: im.preco_c ?? null,
        area_m2: im.area_util_m2 ?? im.area_total_m2 ?? null,
        motivos,
        enviado_em: enviados.get(Number(im.id)) ?? null,
      })),
      perfil_vazio: false,
      truncado,
    });
  }),
);

/** Confere que o proprietário é um contato da conta. Não grava nada: o papel vem depois do sucesso. */
async function proprietario(dados: HelperDados, bruto: unknown): Promise<{ id: number | null; contato?: Record<string, any> } | { erro: string }> {
  if (bruto === null || bruto === '') return { id: null };
  const cid = id(bruto);
  const contato = cid ? await dados.buscar('contatos', cid) : null;
  if (!contato) return { erro: 'Proprietário não encontrado entre os seus contatos.' };
  return { id: cid, contato };
}

/** O contato que passou a ser proprietário ganha o papel `proprietario` se ainda não tinha. */
async function marcarProprietario(dados: HelperDados, contato?: Record<string, any>) {
  if (!contato) return;
  const papeis = normalizarPapeis(contato.papeis);
  if (!papeis.includes('proprietario')) await dados.atualizar('contatos', contato.id, { papeis: normalizarPapeis([...papeis, 'proprietario']).join(',') });
}

/** `preco_anterior_c`: o de antes quando o novo é menor; preço igual mantém o que já existe (o formulário sempre manda o preço); sobe ou some, null. */
export function precoAnteriorAoMudar(antes: unknown, depois: unknown, anteriorAtual: unknown = null): number | null {
  if (typeof antes === 'number' && typeof depois === 'number') {
    if (depois < antes && antes > 0) return antes;
    if (depois === antes) return typeof anteriorAtual === 'number' ? anteriorAtual : null;
  }
  return null;
}

imoveisRotas.patch(
  '/imoveis/:id',
  assincrono(async (req, res) => {
    const iid = id(req.params.id);
    const dados = req.dados!;
    const atual = iid ? await dados.buscar('imoveis', iid) : null;
    if (!atual) return erro(res, 404, 'NAO_ENCONTRADO', 'Imóvel não encontrado.');
    const corpo = req.body ?? {};
    const v = validarImovel(corpo, true);
    if (!v.ok) return erro(res, 422, 'DADOS_INVALIDOS', 'Confira o imóvel.', v.erros);
    const mudar: Record<string, unknown> = { ...v.dados };
    let novoProprietario: Record<string, any> | undefined;
    if ('proprietario_id' in corpo) {
      const p = await proprietario(dados, corpo.proprietario_id);
      if ('erro' in p) return erro(res, 422, 'DADOS_INVALIDOS', p.erro);
      mudar.proprietario_id = p.id;
      novoProprietario = p.contato;
    }
    if ('empreendimento_id' in corpo) {
      const eid = corpo.empreendimento_id === null || corpo.empreendimento_id === '' ? null : id(corpo.empreendimento_id);
      if (corpo.empreendimento_id !== null && corpo.empreendimento_id !== '' && (!eid || !(await dados.buscar('empreendimentos', eid)))) {
        return erro(res, 422, 'DADOS_INVALIDOS', 'Empreendimento não encontrado.');
      }
      mudar.empreendimento_id = eid;
    }
    if ('situacao' in corpo) {
      if (!(SITUACOES_IMOVEL as readonly string[]).includes(corpo.situacao)) return erro(res, 422, 'DADOS_INVALIDOS', 'Situação inválida.');
      mudar.situacao = corpo.situacao;
    }
    if ('publicado_pagina' in corpo) mudar.publicado_pagina = corpo.publicado_pagina === true;
    // Anúncio só dentro da autorização (spec 6.3): ativo, reservado e publicado pedem autorização vigente.
    const situacao = (mudar.situacao ?? atual.situacao) as string;
    const publicando = mudar.publicado_pagina === true && !atual.publicado_pagina;
    const anunciando = mudar.situacao !== undefined && SITUACOES_ANUNCIADAS.includes(situacao) && !SITUACOES_ANUNCIADAS.includes(atual.situacao);
    if (publicando || anunciando) {
      const auts = await dados.listar('autorizacoes_venda', { filtros: { imovel_id: iid, situacao: 'assinada' }, por_pagina: 50 });
      if (!auts.dados.some((a) => autorizacaoVigente(a as Autorizacao, hoje(req)))) {
        return erro(res, 409, 'SEM_AUTORIZACAO', 'Para anunciar, anexe a autorização de venda assinada e dentro da vigência.');
      }
    }
    // Preço anterior (só para a arte "Baixou o preço"): guarda o valor de antes quando o preço cai; limpa quando sobe ou some; igual mantém.
    if ('preco_c' in mudar) mudar.preco_anterior_c = precoAnteriorAoMudar(atual.preco_c, mudar.preco_c, atual.preco_anterior_c);
    try {
      const imovel = await dados.atualizar('imoveis', iid!, mudar);
      if (!imovel) return erro(res, 404, 'NAO_ENCONTRADO', 'Imóvel não encontrado.');
      await marcarProprietario(dados, novoProprietario);
      // A vitrine pública acompanha o anúncio (bloco 5).
      await tentarSincronizar(req, imovel.id);
      // Eventos do catálogo (13.1): o que mudou de fato, lido do antes e do depois.
      const iid_ = Number(imovel.id);
      if (mudar.situacao === 'ativo' && atual.situacao !== 'ativo') await publicarEvento(req, 'imovel_ativado', { imovel_id: iid_ });
      if (mudar.situacao === 'vendido' && atual.situacao !== 'vendido') await publicarEvento(req, 'imovel_vendido', { imovel_id: iid_ });
      if (typeof mudar.preco_c === 'number' && typeof atual.preco_c === 'number' && mudar.preco_c < atual.preco_c) await publicarEvento(req, 'imovel_preco_reduzido', { imovel_id: iid_, valor_c: mudar.preco_c });
      if (['publicado_pagina', 'compartilhado_rede', 'endereco_publico'].some((c) => c in mudar && mudar[c] !== atual[c])) await publicarEvento(req, 'imovel_visibilidade_mudou', { imovel_id: iid_ });
      res.json(imovel);
    } catch (e) {
      if (violouUnico(e)) return erro(res, 409, 'CODIGO_REPETIDO', 'Já existe um imóvel com este código.');
      throw e;
    }
  }),
);

imoveisRotas.patch(
  '/imoveis/:id/remover',
  assincrono(async (req, res) => {
    const iid = id(req.params.id);
    const dados = req.dados!;
    if (!iid || !(await dados.buscar('imoveis', iid))) return erro(res, 404, 'NAO_ENCONTRADO', 'Imóvel não encontrado.');
    // Trava o imóvel antes de procurar a negociação (#493): `criarNegociacao` trava a mesma linha, então abrir uma
    // negociação e remover o imóvel ao mesmo tempo se enfileiram aqui, e a segunda vê o que a primeira gravou.
    const r = await dados.transaction(async (trx: HelperDados) => {
      if (!(await trx.buscar('imoveis', iid, { travar: true }))) return { recusa: null };
      const aberta = (await trx.varrerTudo('negociacoes', { filtros: { imovel_id: iid }, maximo: 5000 })).find((n) => !ENCERRADOS.includes(n.estado));
      if (aberta) return { recusa: aberta };
      // Sai da página antes de sair da lista; mídias e autorizações ficam (soft delete).
      await trx.atualizar('imoveis', iid, { publicado_pagina: false });
      await trx.remover('imoveis', iid, req.contexto!.usuario.id);
      return {};
    });
    if ('recusa' in r) return r.recusa ? negociacaoAbertaImpede(res, r.recusa, 'o imóvel') : erro(res, 404, 'NAO_ENCONTRADO', 'Imóvel não encontrado.');
    await tentarSincronizar(req, iid);
    res.json({ ok: true });
  }),
);

// ---------- Mídias ----------

async function imovelOu404(req: Request) {
  const iid = id(req.params.id);
  return iid ? await req.dados!.buscar('imoveis', iid) : null;
}

async function midiaDoImovel(req: Request, imovelId: number) {
  const mid = id(req.params.midia);
  const m = mid ? await req.dados!.buscar('imovel_midias', mid) : null;
  return m && m.imovel_id === imovelId ? m : null;
}

/** Um valor comparável: data em ISO, objeto ou lista em JSON com as chaves em ordem, o resto como texto. */
function comparavel(x: unknown): string {
  if (x == null) return '';
  if (x instanceof Date) return x.toISOString();
  if (typeof x === 'object') {
    const ordenar = (v: unknown): unknown =>
      Array.isArray(v) ? v.map(ordenar) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, ordenar((v as Record<string, unknown>)[k])])) : v;
    return JSON.stringify(ordenar(x));
  }
  return String(x);
}

/**
 * Trava de edição simultânea (#143), com o mesmo caminho do F2 (#134): relê a linha DENTRO da
 * transação com `buscar(…, { travar: true })` e a compara com a que a rota leu antes de validar. A
 * segunda de duas edições concorrentes espera a trava; ao entrar, vê a linha já gravada pela primeira
 * (o `atualizado_em` avançou) e recusa, em vez de sobrescrever o que não leu. `null` quando a linha sumiu.
 *
 * A comparação é por campo: o `atualizado_em` e cada coluna declarada no `schema.json` da tabela. O que
 * a leitura acrescenta (os `campos_incluir`, a ordem das chaves) não conta: só muda o que foi gravado
 * (issue #157: a comparação da linha inteira por JSON podia dar 409 falso).
 */
export async function relerSemMudanca(trx: HelperDados, tabela: string, lida: Record<string, unknown>) {
  const viva = await trx.buscar(tabela, Number(lida.id), { travar: true });
  if (!viva) return 'sumiu' as const;
  const versao = (x: unknown) => (x == null ? '' : new Date(x as string).toISOString());
  if (versao(viva.atualizado_em) !== versao(lida.atualizado_em)) return 'mudou' as const;
  const colunas = Object.keys((schema.tabelas as Record<string, { colunas: Record<string, unknown> }>)[tabela]?.colunas ?? {});
  if (colunas.some((c) => comparavel(viva[c]) !== comparavel(lida[c]))) return 'mudou' as const;
  return viva;
}

imoveisRotas.post(
  '/imoveis/:id/midias',
  assincrono(async (req, res) => {
    const imovel = await imovelOu404(req);
    if (!imovel) return erro(res, 404, 'NAO_ENCONTRADO', 'Imóvel não encontrado.');
    const upload = id(req.body?.upload_id);
    if (!upload) return erro(res, 422, 'DADOS_INVALIDOS', 'Envie o arquivo antes.');
    const tipo = (TIPOS_MIDIA as readonly string[]).includes(req.body?.tipo) ? req.body.tipo : 'foto';
    const dados = req.dados!;
    const ultima = await dados.listar('imovel_midias', { filtros: { imovel_id: imovel.id }, ordenar: 'ordem', ordem: 'desc', por_pagina: 1 });
    if (ultima.total >= LIMITE_MIDIAS) return erro(res, 409, 'LIMITE_MIDIAS', `Cada imóvel guarda até ${LIMITE_MIDIAS} arquivos. Apague alguns antes.`);
    try {
      const midia = await dados.criar('imovel_midias', {
        imovel_id: imovel.id,
        arquivo: upload,
        tipo,
        ordem: (ultima.dados[0]?.ordem ?? -1) + 1,
        legenda: typeof req.body?.legenda === 'string' ? req.body.legenda.trim().slice(0, 200) || null : null,
        // Documento (autorização, matrícula) nunca é público; o resto nasce público.
        publica: tipo === 'documento' ? false : req.body?.publica !== false,
      });
      await tentarSincronizar(req, imovel.id);
      res.status(201).json({ ...midia, url: await url(req, midia.arquivo) });
    } catch (e) {
      const r = uploadRecusado(e);
      if (r) return erro(res, r.status, 'UPLOAD_RECUSADO', r.mensagem);
      throw e;
    }
  }),
);

imoveisRotas.put(
  '/imoveis/:id/midias/ordem',
  assincrono(async (req, res) => {
    const imovel = await imovelOu404(req);
    if (!imovel) return erro(res, 404, 'NAO_ENCONTRADO', 'Imóvel não encontrado.');
    const ids: unknown[] = Array.isArray(req.body?.ids) ? req.body.ids : [];
    const dados = req.dados!;
    const atuais = await dados.varrerTudo('imovel_midias', { filtros: { imovel_id: imovel.id }, maximo: 1000 });
    const daqui = new Set(atuais.map((m) => m.id));
    const lista = ids.map(id);
    if (lista.length !== atuais.length || new Set(lista).size !== lista.length || lista.some((m) => !m || !daqui.has(m))) {
      return erro(res, 422, 'DADOS_INVALIDOS', 'Envie todas as mídias do imóvel, uma vez cada.');
    }
    await dados.transaction(async (trx) => {
      for (const [ordem, mid] of lista.entries()) await trx.atualizar('imovel_midias', mid!, { ordem });
    });
    await tentarSincronizar(req, imovel.id);
    res.json({ ok: true });
  }),
);

imoveisRotas.post(
  '/imoveis/:id/midias/ordem-sugerida',
  assincrono(async (req, res) => {
    const imovel = await imovelOu404(req);
    if (!imovel) return erro(res, 404, 'NAO_ENCONTRADO', 'Imóvel não encontrado.');
    const dados = req.dados!;
    const atuais = await dados.varrerTudo('imovel_midias', { filtros: { imovel_id: imovel.id }, maximo: 1000 });
    const ordem = sugerirOrdem(atuais as any);
    await dados.transaction(async (trx) => {
      for (const [i, mid] of ordem.entries()) await trx.atualizar('imovel_midias', mid, { ordem: i });
    });
    // A nova capa e a nova ordem chegam à página pública e às seleções, como no PUT da ordem (#234).
    await tentarSincronizar(req, imovel.id);
    res.json({ ids: ordem });
  }),
);

/**
 * O documento é a autorização do proprietário (anexo) no mandato VIGENTE de uma negociação em andamento
 * deste imóvel? Enquanto for, não sai, não vira foto nem fica público. Só por `req.dados` (conta ativa).
 */
async function anexoDeMandatoVigente(dados: HelperDados, imovelId: number, midiaId: number): Promise<boolean> {
  const negociacoes = await dados.varrerTudo('negociacoes', { filtros: { imovel_id: imovelId }, maximo: 500 });
  for (const n of negociacoes) {
    if ((ENCERRADOS as readonly string[]).includes(n.estado) || !n.mandato_id) continue;
    const m = await dados.buscar('mandatos_negociacao', Number(n.mandato_id));
    const aut = m && Number(m.negociacao_id) === Number(n.id) ? (m.autorizacao_proprietario as { tipo?: string; arquivo_id?: number | null } | null) : null;
    if (aut?.tipo === 'anexo' && Number(aut.arquivo_id) === Number(midiaId)) return true;
  }
  return false;
}

imoveisRotas.patch(
  '/imoveis/:id/midias/:midia',
  assincrono(async (req, res) => {
    const imovel = await imovelOu404(req);
    const midia = imovel ? await midiaDoImovel(req, imovel.id) : null;
    if (!midia) return erro(res, 404, 'NAO_ENCONTRADO', 'Arquivo não encontrado.');
    const mudar: Record<string, unknown> = {};
    const corpo = req.body ?? {};
    if ('legenda' in corpo) mudar.legenda = typeof corpo.legenda === 'string' ? corpo.legenda.trim().slice(0, 200) || null : null;
    if ('tipo' in corpo) {
      if (!(TIPOS_MIDIA as readonly string[]).includes(corpo.tipo)) return erro(res, 422, 'DADOS_INVALIDOS', 'Tipo de arquivo inválido.');
      mudar.tipo = corpo.tipo;
    }
    if ('publica' in corpo) mudar.publica = corpo.publica === true;
    // Documento público de antes da regra (legado): qualquer PATCH, inclusive a vazia, o repara para
    // interno, pelo mesmo caminho travado (issue #157).
    const legado = midia.tipo === 'documento' && midia.publica === true;
    if (!Object.keys(mudar).length && !legado) {
      await tentarSincronizar(req, imovel!.id);
      return res.json(midia);
    }
    // Confere e grava com a mídia travada (#143, mesmo caminho do F2): a remoção e o PUT do mandato
    // travam a mesma linha, e uma segunda edição simultânea recusa (409) em vez de sobrescrever.
    const r = await req.dados!.transaction(async (trx) => {
      const viva = await relerSemMudanca(trx, 'imovel_midias', midia);
      if (viva === 'sumiu' || viva === 'mudou') return viva;
      // O documento de uma autorização nunca vira foto nem fica público, por nenhum caminho.
      if ((mudar.tipo !== undefined && mudar.tipo !== 'documento') || mudar.publica === true) {
        if (await primeiro(trx, 'autorizacoes_venda', { documento_midia_id: midia.id })) return 'autorizacao' as const;
        if (await anexoDeMandatoVigente(trx, imovel!.id, midia.id)) return 'mandato' as const;
      }
      if ((mudar.tipo ?? viva.tipo) === 'documento' && (mudar.publica ?? viva.publica)) mudar.publica = false;
      if (!Object.keys(mudar).length) return { salva: viva };
      return { salva: await trx.atualizar('imovel_midias', midia.id, mudar) };
    });
    if (r === 'sumiu') return erro(res, 404, 'NAO_ENCONTRADO', 'Arquivo não encontrado.');
    if (r === 'mudou') return erro(res, 409, 'MIDIA_ALTERADA', 'Este arquivo foi alterado agora por outra tela. Abra de novo.');
    if (r === 'autorizacao') return erro(res, 409, 'DOCUMENTO_EM_USO', 'Este arquivo é o documento de uma autorização: fica sempre interno.');
    if (r === 'mandato') {
      return erro(res, 409, 'DOCUMENTO_EM_USO', 'Este arquivo é a autorização do proprietário no mandato de uma negociação em andamento: fica sempre interno.');
    }
    await tentarSincronizar(req, imovel!.id);
    res.json(r.salva);
  }),
);

imoveisRotas.patch(
  '/imoveis/:id/midias/:midia/remover',
  assincrono(async (req, res) => {
    const imovel = await imovelOu404(req);
    const midia = imovel ? await midiaDoImovel(req, imovel.id) : null;
    if (!midia) return erro(res, 404, 'NAO_ENCONTRADO', 'Arquivo não encontrado.');
    // Confere e apaga com a mídia travada (F2, #134). O PUT do mandato trava a mesma linha ao reler o
    // anexo: quem chega depois espera o outro terminar. Se o mandato gravou antes, a checagem abaixo já
    // o vê e recusa (409); se a remoção apagou antes, o PUT relê a mídia e recusa o anexo (422). Assim o
    // mandato vigente nunca aponta para um documento apagado. Recusar é o caminho conservador: o "faz
    // sozinho" (D-99) não é desligado por baixo dos panos; o corretor troca o anexo ou encerra antes.
    const recusa = await req.dados!.transaction(async (trx) => {
      const viva = await trx.buscar('imovel_midias', midia.id, { travar: true });
      if (!viva || Number(viva.imovel_id) !== Number(imovel!.id)) return 'sumiu' as const;
      const usa = await primeiro(trx, 'autorizacoes_venda', { documento_midia_id: midia.id, situacao: 'assinada' });
      if (usa) return 'autorizacao' as const;
      if (await anexoDeMandatoVigente(trx, imovel!.id, midia.id)) return 'mandato' as const;
      // Apagar de verdade leva o arquivo para a fila de exclusão (arquivos.md).
      await trx.deletar('imovel_midias', midia.id);
      return null;
    });
    if (recusa === 'sumiu') return erro(res, 404, 'NAO_ENCONTRADO', 'Arquivo não encontrado.');
    if (recusa === 'autorizacao') return erro(res, 409, 'DOCUMENTO_EM_USO', 'Este arquivo é o documento de uma autorização assinada. Revogue ou troque o documento antes.');
    if (recusa === 'mandato') {
      return erro(res, 409, 'DOCUMENTO_EM_USO', 'Este arquivo é a autorização do proprietário no mandato de uma negociação em andamento. Troque o anexo no mandato ou encerre a negociação antes.');
    }
    await tentarSincronizar(req, imovel!.id);
    res.json({ ok: true });
  }),
);

imoveisRotas.post(
  '/imoveis/:id/midias/:midia/analisar',
  assincrono(async (req, res) => {
    const imovel = await imovelOu404(req);
    const midia = imovel ? await midiaDoImovel(req, imovel.id) : null;
    if (!midia) return erro(res, 404, 'NAO_ENCONTRADO', 'Arquivo não encontrado.');
    if (midia.tipo !== 'foto') return erro(res, 422, 'DADOS_INVALIDOS', 'Só fotos são lidas.');
    const estado = await sondar(req, 'fotos');
    if (!estado?.efetivo) return erro(res, 503, 'IA_INDISPONIVEL', 'A leitura de fotos não está disponível agora.');
    let bruto: Record<string, unknown> | null;
    try {
      const r = await req.ia!.extrairConteudo({ arquivo_id: midia.arquivo }, { instrucao: INSTRUCAO_FOTO, schema: SCHEMA_FOTO, slot: 'fotos' });
      bruto = lerObjeto(r.conteudo);
    } catch (e) {
      return falhaIa(res, e, 'A leitura da foto falhou agora.');
    }
    // O app valida a resposta: fora do formato, não grava nada.
    if (!bruto) return erro(res, 503, 'IA_INDISPONIVEL', 'A leitura da foto voltou fora do formato. Tente de novo.');
    const ambiente = (AMBIENTES as readonly string[]).includes(bruto.ambiente as string) ? (bruto.ambiente as string) : 'outro';
    const nota = Number.isInteger(bruto.nota) ? Math.min(Math.max(bruto.nota as number, 0), 10) : null;
    const legenda = typeof bruto.legenda === 'string' ? bruto.legenda.trim().slice(0, 200) : '';
    const salva = await req.dados!.atualizar('imovel_midias', midia.id, {
      ia_ambiente: ambiente,
      ia_nota: nota,
      // A legenda da IA só preenche a vazia: a do corretor nunca é trocada.
      ...(midia.legenda || !legenda ? {} : { legenda }),
    });
    if (!midia.legenda && legenda) await tentarSincronizar(req, imovel!.id);
    res.json(salva);
  }),
);

imoveisRotas.post(
  '/imoveis/:id/descricao',
  assincrono(async (req, res) => {
    const imovel = await imovelOu404(req);
    if (!imovel) return erro(res, 404, 'NAO_ENCONTRADO', 'Imóvel não encontrado.');
    const falta = podeGerarDescricao(imovel);
    if (falta) return erro(res, 422, 'DADOS_INSUFICIENTES', falta);
    const estado = await sondar(req, 'conteudo');
    if (!estado?.efetivo) return erro(res, 503, 'IA_INDISPONIVEL', 'A escrita com IA não está disponível agora. Escreva a descrição à mão.');
    const midias = await req.dados!.listar('imovel_midias', { filtros: { imovel_id: imovel.id, tipo: 'foto' }, por_pagina: 100 });
    const ambientes = midias.dados.map((m) => m.ia_ambiente).filter(Boolean) as string[];
    let r;
    try {
      r = await req.ia!.consultar({ contexto: contextoDescricao(imovel, ambientes), schema: SCHEMA_DESCRICAO, slot: 'conteudo', instrucoes_sistema: INSTRUCAO_DESCRICAO });
    } catch (e) {
      return falhaIa(res, e, 'A escrita com IA falhou agora. Tente de novo ou escreva à mão.');
    }
    // Sugestão: não grava. O corretor revisa e salva pela edição do imóvel.
    res.json({
      titulo: String(r.dados.titulo ?? '').slice(0, 120),
      descricao: String(r.dados.descricao ?? '').slice(0, 8000),
      destaques: Array.isArray(r.dados.destaques) ? r.dados.destaques.map(String).slice(0, 8) : [],
    });
  }),
);

// ---------- Autorizações de venda ----------

imoveisRotas.post(
  '/autorizacoes',
  assincrono(async (req, res) => {
    const dados = req.dados!;
    const iid = id(req.body?.imovel_id);
    const imovel = iid ? await dados.buscar('imoveis', iid) : null;
    if (!imovel) return erro(res, 422, 'DADOS_INVALIDOS', 'Imóvel não encontrado.');
    const v = validarAutorizacao(req.body ?? {});
    if (!v.ok) return erro(res, 422, 'DADOS_INVALIDOS', 'Confira a autorização.', v.erros);
    const p = await proprietario(dados, req.body?.proprietario_id ?? imovel.proprietario_id);
    if ('erro' in p || !p.id) return erro(res, 422, 'DADOS_INVALIDOS', 'erro' in p ? p.erro : 'Escolha o proprietário que assina a autorização.');
    const situacao = v.dados.situacao === 'assinada' ? 'rascunho' : (v.dados.situacao ?? 'rascunho'); // assinar pede documento: rota de PATCH
    // Autorização, proprietário do imóvel e papel do contato juntos: retry não duplica pela metade.
    const aut = await dados.transaction(async (trx) => {
      const nova = await trx.criar('autorizacoes_venda', { ...v.dados, situacao, imovel_id: iid, proprietario_id: p.id });
      if (!imovel.proprietario_id) await trx.atualizar('imoveis', imovel.id, { proprietario_id: p.id });
      await marcarProprietario(trx, p.contato);
      return nova;
    });
    await tentarSincronizar(req, imovel.id);
    res.status(201).json(aut);
  }),
);

imoveisRotas.patch(
  '/autorizacoes/:id',
  assincrono(async (req, res) => {
    const aid = id(req.params.id);
    const dados = req.dados!;
    const atual = aid ? await dados.buscar('autorizacoes_venda', aid) : null;
    if (!atual) return erro(res, 404, 'NAO_ENCONTRADO', 'Autorização não encontrada.');
    const v = validarAutorizacao(req.body ?? {}, true);
    if (!v.ok) return erro(res, 422, 'DADOS_INVALIDOS', 'Confira a autorização.', v.erros);
    const mudar: Record<string, unknown> = { ...v.dados };
    const inicio = (mudar.inicio ?? atual.inicio) as string;
    const fim = (mudar.fim ?? atual.fim) as string;
    if (fim < inicio) return erro(res, 422, 'DADOS_INVALIDOS', 'O fim vem depois do início.');
    const trocaDocumento = 'documento_midia_id' in (req.body ?? {});
    const mid = trocaDocumento ? id(req.body.documento_midia_id) : null;
    if (trocaDocumento && req.body.documento_midia_id !== null && !mid) {
      return erro(res, 422, 'DADOS_INVALIDOS', 'Escolha um arquivo deste imóvel como documento.');
    }
    if (trocaDocumento) mudar.documento_midia_id = mid;
    const situacao = (mudar.situacao ?? atual.situacao) as string;
    const documento = 'documento_midia_id' in mudar ? mudar.documento_midia_id : atual.documento_midia_id;
    if (situacao === 'assinada' && !documento) {
      return erro(res, 422, 'DOCUMENTO_OBRIGATORIO', 'Anexe o documento assinado antes de marcar a autorização como assinada.');
    }
    // Confere e grava com a autorização travada (#143, mesmo caminho do F2): uma segunda edição
    // simultânea recusa (409) em vez de sobrescrever. Ordem de trava: autorização, depois a mídia
    // do documento (relida travada: a remoção e a edição da mídia travam a mesma linha).
    const r = await dados.transaction(async (trx) => {
      const viva = await relerSemMudanca(trx, 'autorizacoes_venda', atual);
      if (viva === 'sumiu' || viva === 'mudou') return viva;
      if (mid) {
        const doc = await trx.buscar('imovel_midias', mid, { travar: true });
        if (!doc || doc.imovel_id !== atual.imovel_id) return 'documento' as const;
        // O documento assinado nunca fica público.
        if (doc.tipo !== 'documento' || doc.publica) await trx.atualizar('imovel_midias', doc.id, { tipo: 'documento', publica: false });
      }
      return { aut: await trx.atualizar('autorizacoes_venda', aid!, mudar) };
    });
    if (r === 'sumiu') return erro(res, 404, 'NAO_ENCONTRADO', 'Autorização não encontrada.');
    if (r === 'mudou') return erro(res, 409, 'AUTORIZACAO_ALTERADA', 'Esta autorização foi alterada agora por outra tela. Abra de novo.');
    if (r === 'documento') return erro(res, 422, 'DADOS_INVALIDOS', 'Escolha um arquivo deste imóvel como documento.');
    await tentarSincronizar(req, atual.imovel_id);
    res.json(r.aut);
  }),
);

// ---------- Empreendimentos ----------

imoveisRotas.get(
  '/empreendimentos',
  assincrono(async (req, res) => {
    const busca = typeof req.query.busca === 'string' ? req.query.busca.trim().slice(0, 100) : '';
    const r = await req.dados!.listar('empreendimentos', {
      busca_ou: busca ? { colunas: ['nome', 'construtora', 'cidade', 'regiao'], termo: busca } : undefined,
      ordenar: 'nome',
      ordem: 'asc',
      por_pagina: 200,
    });
    res.json(r);
  }),
);

imoveisRotas.post(
  '/empreendimentos',
  assincrono(async (req, res) => {
    const v = validarEmpreendimento(req.body ?? {});
    if (!v.ok) return erro(res, 422, 'DADOS_INVALIDOS', 'Confira o empreendimento.', v.erros);
    try {
      res.status(201).json(await req.dados!.criar('empreendimentos', v.dados));
    } catch (e) {
      if (violouUnico(e)) return erro(res, 409, 'NOME_REPETIDO', 'Já existe um empreendimento com este nome.');
      throw e;
    }
  }),
);

imoveisRotas.get(
  '/empreendimentos/:id',
  assincrono(async (req, res) => {
    const eid = id(req.params.id);
    const dados = req.dados!;
    const emp = eid ? await dados.buscar('empreendimentos', eid) : null;
    if (!emp) return erro(res, 404, 'NAO_ENCONTRADO', 'Empreendimento não encontrado.');
    const [materiais, imoveis] = await Promise.all([
      dados.listar('empreendimento_materiais', { filtros: { empreendimento_id: eid }, ordenar: 'id', ordem: 'asc', por_pagina: 200 }),
      dados.listar('imoveis', { filtros: { empreendimento_id: eid }, ordenar: 'codigo', ordem: 'asc', por_pagina: 200 }),
    ]);
    res.json({
      empreendimento: emp,
      materiais: await Promise.all(materiais.dados.map(async (m) => ({ ...m, url: await url(req, m.arquivo) }))),
      imoveis: imoveis.dados,
    });
  }),
);

imoveisRotas.patch(
  '/empreendimentos/:id',
  assincrono(async (req, res) => {
    const eid = id(req.params.id);
    const dados = req.dados!;
    if (!eid || !(await dados.buscar('empreendimentos', eid))) return erro(res, 404, 'NAO_ENCONTRADO', 'Empreendimento não encontrado.');
    const v = validarEmpreendimento(req.body ?? {}, true);
    if (!v.ok) return erro(res, 422, 'DADOS_INVALIDOS', 'Confira o empreendimento.', v.erros);
    try {
      res.json(await dados.atualizar('empreendimentos', eid, v.dados));
    } catch (e) {
      if (violouUnico(e)) return erro(res, 409, 'NOME_REPETIDO', 'Já existe um empreendimento com este nome.');
      throw e;
    }
  }),
);

imoveisRotas.patch(
  '/empreendimentos/:id/remover',
  assincrono(async (req, res) => {
    const eid = id(req.params.id);
    const dados = req.dados!;
    if (!eid || !(await dados.buscar('empreendimentos', eid))) return erro(res, 404, 'NAO_ENCONTRADO', 'Empreendimento não encontrado.');
    const vinculados = await dados.listar('imoveis', { filtros: { empreendimento_id: eid }, por_pagina: 1 });
    if (vinculados.total) return erro(res, 409, 'EM_USO', 'Há imóveis ligados a este empreendimento. Desligue-os antes de remover.');
    await dados.remover('empreendimentos', eid, req.contexto!.usuario.id);
    res.json({ ok: true });
  }),
);

imoveisRotas.post(
  '/empreendimentos/:id/materiais',
  assincrono(async (req, res) => {
    const eid = id(req.params.id);
    const dados = req.dados!;
    if (!eid || !(await dados.buscar('empreendimentos', eid))) return erro(res, 404, 'NAO_ENCONTRADO', 'Empreendimento não encontrado.');
    const upload = id(req.body?.upload_id);
    const titulo = typeof req.body?.titulo === 'string' ? req.body.titulo.trim().slice(0, 120) : '';
    if (!upload || !titulo) return erro(res, 422, 'DADOS_INVALIDOS', 'Envie o arquivo e dê um título.');
    const tipo = (TIPOS_MATERIAL as readonly string[]).includes(req.body?.tipo) ? req.body.tipo : 'outro';
    try {
      const m = await dados.criar('empreendimento_materiais', { empreendimento_id: eid, arquivo: upload, titulo, tipo, publico: req.body?.publico !== false });
      res.status(201).json({ ...m, url: await url(req, m.arquivo) });
    } catch (e) {
      const r = uploadRecusado(e);
      if (r) return erro(res, r.status, 'UPLOAD_RECUSADO', r.mensagem);
      throw e;
    }
  }),
);

imoveisRotas.patch(
  '/empreendimentos/:id/materiais/:material/remover',
  assincrono(async (req, res) => {
    const eid = id(req.params.id);
    const mid = id(req.params.material);
    const dados = req.dados!;
    const m = mid ? await dados.buscar('empreendimento_materiais', mid) : null;
    if (!m || m.empreendimento_id !== eid) return erro(res, 404, 'NAO_ENCONTRADO', 'Material não encontrado.');
    await dados.deletar('empreendimento_materiais', m.id);
    res.json({ ok: true });
  }),
);

/**
 * Rotina diária (13.1 `autorizacao_vencendo`): avisa UMA vez cada autorização assinada que vence em até
 * 30 dias; a marca `aviso_vencimento_em` é o que torna a rotina idempotente. A conta vai explícita no
 * evento (contexto sem usuário).
 */
export async function avisarAutorizacoesVencendo(ctx: ContextoListener) {
  if (!ctx.dados?.comConta) return { ok: true, resultado: { resumo: 'sem dados' } };
  const hojeSp = new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' });
  const limite = new Date(Date.now() + 31 * 86400e3).toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' });
  const vencendo = await ctx.dados.varrerTudo('autorizacoes_venda', { filtros: { situacao: 'assinada', 'aviso_vencimento_em[nulo]': 'true', 'fim[gte]': hojeSp, 'fim[lt]': limite }, maximo: 5000 });
  // Sem `ctx.contas` não há como saber quem está ativa: o `comConta` recusa conta inativa, e isso vira falha contada.
  const ativas = ctx.contas ? new Set((await ctx.contas.listarAtivas()).map((c) => c.id)) : null;
  let avisadas = 0;
  const falhas: string[] = [];
  for (const a of vencendo) {
    const conta = Number(a.conta_id);
    if (ativas && !ativas.has(conta)) continue;
    try {
      // O evento sai primeiro e a marca só depois: evento recusado fica sem marca e volta amanhã; marca
      // que falhar depois do evento repete o aviso no dia seguinte, que é o erro mais barato dos dois.
      const saiu = await publicarDoSistema(ctx, conta, 'autorizacao_vencendo', { autorizacao_id: Number(a.id), imovel_id: Number(a.imovel_id), quando: String(a.fim).slice(0, 10) });
      if (!saiu) {
        falhas.push(`conta ${conta}: evento autorizacao_vencendo recusado (autorização ${a.id})`);
        continue;
      }
      let nova: number | null = null;
      const marcada = await ctx.dados.comConta(conta, async (trx) => {
        const m = await trx.atualizar('autorizacoes_venda', a.id, { aviso_vencimento_em: new Date().toISOString() });
        if (!m) return m;
        // O aviso é a entrada (B8, § 7): `avisar` pela rotina, um por autorização.
        const e = await gravarEnvelope(trx, conta, {
          chave: chaveDaRotina('autorizacao_vencendo', `autorizacao${a.id}`, diaCivil(new Date(), 'America/Sao_Paulo')), agente: 'rotina', canal: 'rotina',
          classificacao: classificarPorRegra({ evento: 'rotina', regra: 'autorizacao_vencendo' }), nivel: 'rotina', regra: 'autorizacao_vencendo',
          titulo: tituloDaAcao('avisar', 'autorização de venda vencendo'), remetente: { papel: 'rotina' }, evento_fonte: { tipo: 'avisar_autorizacoes_vencendo', id: null },
          refs: { imovel_id: Number(a.imovel_id), autorizacao_id: Number(a.id) }, entrada_ref: { tabela: 'autorizacoes_venda', id: Number(a.id) },
        });
        nova = e.nova ? Number(e.linha.id) : null;
        return m;
      });
      if (!marcada) throw new Error(`autorização ${a.id} não encontrada ao marcar`);
      if (nova) await publicarEntradas(ctx, conta, [nova]);
      avisadas++;
    } catch (e) {
      falhas.push(`conta ${conta}: ${(e as Error).message}`);
    }
  }
  const resumo = `${avisadas} autorização(ões) avisada(s)${falhas.length ? `, ${falhas.length} com falha` : ''}`;
  return falhas.length ? { ok: false, resultado: { resumo }, erro: falhas.join('; ').slice(0, 1000) } : { ok: true, resultado: { resumo } };
}
