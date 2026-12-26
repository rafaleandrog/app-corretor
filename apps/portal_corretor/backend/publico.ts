import '@urbiverso/sdk/express';
import { fusoValido } from '../comum/assistente';
import { Router, type Request, type Response } from 'express';
import { createHmac, randomBytes } from 'node:crypto';
import type { ContextoListener, HelperDados } from '@urbiverso/sdk';
import { CENTAVOS_MAXIMO, ETAPAS_PADRAO, normalizarPapeis } from '../comum/crm';
import { iso, MARCO_PADRAO } from '../comum/funil';
import { CANAL_DA_UTM, origemDoLink, campanhaLimpa, type OrigemDoLink } from '../comum/pagina';
import { validarLead } from '../comum/pagina';
import { id, temByteNulo } from './acesso';
import { reclassificar } from './inteligencia';
import { lerVitrine, MARCA_AVISO_OFERTA, publicarSelecao, selecaoValida, sincronizarPortal } from './portal';
import { semSigilo } from '../comum/negociacao';
import { negociacaoPublica, ofertaPlausivel, ofertaProvavel, PROPOSTA_NAO_REGISTRADA, propostaAceitavel } from '../comum/portal-cliente';
import { configDaConta, encerrada, gravarPropostaTravada, mandatoVigente, semImovel } from './negociacao';
import { executarMotor } from './negociador';
import { negociadorDeForaAtivo } from './negociador-persona';
import { depoisDeEntrarNoListener, entrarPeloCliente, meioDoListener, motorNaMensagem, rodarMotorNaMensagem, type Entrada } from './negociador-entrada';
import { falaDePreco } from '../comum/negociador-gatilhos';
import { aoPublicacaoProgramada } from './instagram';
import { aoLembreteVisita } from './lembretes';
import { payloadDaMensagem, registrarMensagem } from './conversas';
import { publicarDoSistema } from './eventos';
import { aoNegocioGanho, criarTarefaDeRegra, lerRegras, ROTA_HOJE } from './automacao';
import { chaveLeadNovo, tituloLeadNovo } from '../comum/automacao';
import { CAMPANHA_ATENDENTE, conversaValida, FRASES, PERGUNTAS_POR_MINUTO } from '../comum/atendente';
import { aoAtendenteResponder, atenderVisitante } from './atendente';
import { aoRenovarFotos, linkGuardado } from './fotos-publicas';
import { chaveDe, gravarEnvelope, marca, publicarEntradas } from './envelope';
import { aoAgenteParado } from './agente-parado';
import { classificarPorRegra, tituloDaAcao, type Canal, type EntradaRegra } from '../comum/envelope';
import { prepararDocumentos } from './documentos';

// Superfícies públicas do bloco 5 (paginas-publicas.md, wh.md, D-55):
// - rotas GET anônimas que leem só a vitrine pública (a página, a ficha do imóvel, o link);
// - webhooks recorrentes por conta (formulário de contato e clique no link), que só validam,
//   publicam um evento segregado com a conta do ingresso e respondem — o `req.dados` do handler
//   de wh não serve em app segregada (contas.md § Modo de conexão);
// - listeners que gravam na conta do evento, por `comConta` (contexto SISTEMA).

type Linha = Record<string, any>;
const TTL_FOTO = 6 * 3600;

export const rotasPublicas: Router = Router();

// Endereço com byte nulo não existe: 404 antes de consultar o banco (#229).
rotasPublicas.use((req, res, next) => (temByteNulo(req.query) ? naoEncontrado(res) : next()));

async function vitrine(dados: HelperDados, filtros: Record<string, unknown>) {
  const r = await dados.listar('vitrine_publica', { filtros, por_pagina: 1 });
  return r.dados[0] ?? null;
}

/**
 * URL da foto para o visitante: o link guardado na linha da vitrine (`dados.links`, fotos-publicas.ts),
 * cunhado onde a conta era conhecida. A rota pública não tem conta, e em app segregada `arquivos.url`
 * lança aqui; ele só fica como segunda tentativa (tabela global, instância sem segregação).
 */
async function urlFoto(req: Request, arquivo: number | undefined, conteudo: Linha | null | undefined): Promise<string | null> {
  if (!arquivo) return null;
  const guardado = linkGuardado(conteudo, arquivo);
  if (guardado || !req.arquivos) return guardado;
  try {
    return await req.arquivos.url(arquivo, TTL_FOTO);
  } catch {
    return null; // foto que saiu não derruba a página
  }
}

/** Autorização vencida desde a última publicação: o anúncio some sozinho (data civil, fuso de Brasília). */
const hoje = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' });
const noPrazo = (l: Linha | null) => !!l && (!l.dados?.vigente_ate || String(l.dados.vigente_ate) >= hoje());

const texto = (v: unknown, limite: number) => (typeof v === 'string' ? v.trim().slice(0, limite) : '');
/** Página como sai ao visitante: a foto do corretor vira URL assinada, nunca id de arquivo. */
async function paginaPublica(req: Request, dados: Linha) {
  const { foto, links: _links, ...resto } = (dados ?? {}) as Linha;
  return { ...resto, foto_url: await urlFoto(req, foto ?? undefined, dados) };
}

const naoEncontrado = (res: Response) => res.status(404).json({ erro: true, codigo: 'NAO_ENCONTRADO', mensagem: 'Página não encontrada.' });

/** Página do corretor com os cartões dos imóveis publicados. */
rotasPublicas.get('/vitrine/pagina', async (req, res, next) => {
  try {
    const endereco = texto(req.query.c, 40).toLowerCase();
    const pagina = endereco ? await vitrine(req.dados!, { tipo: 'pagina', chave: endereco }) : null;
    if (!pagina) return naoEncontrado(res);
    const imoveis = await req.dados!.varrerTudo('vitrine_publica', { filtros: { tipo: 'imovel', conta: pagina.conta }, ordenar: 'publicado_em', ordem: 'desc', maximo: 2000 });
    const cartoes = await Promise.all(
      imoveis.filter(noPrazo).map(async (l) => {
        const im = l.dados as Linha;
        return {
          codigo: im.codigo, titulo: im.titulo, tipo: im.tipo, situacao: im.situacao, preco_c: im.preco_c,
          bairro: im.bairro, cidade: im.cidade, quartos: im.quartos, area_util_m2: im.area_util_m2 ?? im.area_total_m2, vagas: im.vagas,
          capa: await urlFoto(req, im.fotos?.[0]?.arquivo, im),
        };
      }),
    );
    res.json({ pagina: await paginaPublica(req, pagina.dados as Linha), imoveis: cartoes });
  } catch (e) {
    next(e);
  }
});

/** Ficha pública de um imóvel da página. */
rotasPublicas.get('/vitrine/imovel', async (req, res, next) => {
  try {
    const endereco = texto(req.query.c, 40).toLowerCase();
    const codigo = texto(req.query.i, 30);
    const pagina = endereco && codigo ? await vitrine(req.dados!, { tipo: 'pagina', chave: endereco }) : null;
    const linha = pagina ? await vitrine(req.dados!, { tipo: 'imovel', conta: pagina.conta, codigo }) : null;
    if (!pagina || !noPrazo(linha)) return naoEncontrado(res);
    const { vigente_ate: _prazo, links: _links, ...im } = linha!.dados as Linha;
    const fotos = await Promise.all((im.fotos ?? []).map(async (f: Linha) => ({ url: await urlFoto(req, f.arquivo, linha!.dados), legenda: f.legenda ?? null })));
    res.json({ pagina: await paginaPublica(req, pagina.dados as Linha), imovel: { ...im, fotos: fotos.filter((f) => f.url) } });
  } catch (e) {
    next(e);
  }
});

/**
 * Link rastreado: para onde vai e onde contar o clique (a contagem entra pelo wh `clique_link`).
 * O endereço de contagem é o da página no ar agora; sem página no ar, nada a contar.
 */
rotasPublicas.get('/vitrine/link', async (req, res, next) => {
  try {
    const codigo = texto(req.query.c, 24);
    const link = codigo ? await vitrine(req.dados!, { tipo: 'link', chave: codigo }) : null;
    if (!link) return naoEncontrado(res);
    const imovel = link.dados?.imovel_chave ? await vitrine(req.dados!, { tipo: 'imovel', conta: link.conta, chave: link.dados.imovel_chave }) : null;
    const pagina = await vitrine(req.dados!, { tipo: 'pagina', conta: link.conta });
    res.json({
      destino: imovel && noPrazo(imovel) && pagina ? `/portal_corretor/p?c=${encodeURIComponent(pagina.chave)}&i=${encodeURIComponent(imovel.codigo)}` : null,
      url_clique: pagina?.dados?.url_clique ?? null,
    });
  } catch (e) {
    next(e);
  }
});

// ---------- Seleção e Portal do Cliente (bloco 5b): o token do ingresso é a credencial ----------

const FORMATO_TOKEN = /^wh_[A-Za-z0-9_]{8,80}$/;

/** Contexto do ingresso pelo token, sem consumir (wh.md § Inspecionar); token inválido, vencido ou revogado → `null`. */
async function contextoDoToken(req: Request, webhook: string, token: string): Promise<Linha | null> {
  if (!FORMATO_TOKEN.test(token)) return null;
  try {
    const r = await req.shell!.inspecionarIngressoWh({ webhook, token });
    return r.contexto ?? null;
  } catch (e) {
    // Qualquer recusa do framework de webhooks (token inválido, webhook desligado ou fora do
    // manifesto, parâmetro fora da forma) é "não encontrado" para o visitante.
    if (String((e as { codigo?: string })?.codigo ?? '').startsWith('WH_')) return null;
    throw e;
  }
}

const idDe = id;

/** Topo da seleção e do portal: a foto do corretor sai como URL assinada, nunca como id de arquivo. */
async function corretorPublico(req: Request, c: Linha | null | undefined, conteudo: Linha) {
  if (!c) return null;
  const { foto, ...resto } = c;
  return { ...resto, foto_url: await urlFoto(req, foto ?? undefined, conteudo) };
}

/** Seleção com as URLs das fotos (assinadas na hora); vencida ou fora da vitrine → `null`. */
async function selecaoPublica(req: Request, conta: number, selecaoId: number) {
  const linha = await vitrine(req.dados!, { tipo: 'selecao', conta, chave: `${conta}:${selecaoId}` });
  if (!linha) return null;
  const { links: _links, ...s } = linha.dados as Linha;
  if (s.expira_em && String(s.expira_em) <= new Date().toISOString()) return null;
  // Item cuja autorização venceu desde a publicação sai, como na Minha Página (#234); o prazo não vai ao visitante.
  const itens = await Promise.all(
    (s.itens ?? []).filter((i: Linha) => noPrazo({ dados: i })).map(async ({ vigente_ate: _prazo, ...i }: Linha) => ({
      ...i,
      fotos: (await Promise.all((i.fotos ?? []).map(async (f: Linha) => ({ url: await urlFoto(req, f.arquivo, linha.dados), legenda: f.legenda ?? null })))).filter((f) => f.url),
    })),
  );
  return { id: selecaoId, ...s, corretor: await corretorPublico(req, s.corretor, linha.dados), itens };
}

rotasPublicas.get('/vitrine/selecao', async (req, res, next) => {
  try {
    const ctx = await contextoDoToken(req, 'reacao_selecao', texto(req.query.t, 90));
    const conta = idDe(ctx?.conta_id);
    const selecaoId = idDe(ctx?.selecao_id);
    const selecao = conta && selecaoId ? await selecaoPublica(req, conta, selecaoId) : null;
    if (!selecao) return res.status(404).json({ erro: true, codigo: 'NAO_ENCONTRADO', mensagem: 'Seleção expirada ou indisponível.' });
    res.json({ selecao });
  } catch (e) {
    next(e);
  }
});

rotasPublicas.get('/vitrine/portal', async (req, res, next) => {
  try {
    const ctx = await contextoDoToken(req, 'acao_cliente', texto(req.query.t, 90));
    const conta = idDe(ctx?.conta_id);
    const contatoId = idDe(ctx?.contato_id);
    const portal = conta && contatoId ? await vitrine(req.dados!, { tipo: 'portal', conta, chave: `${conta}:${contatoId}` }) : null;
    if (!portal) return res.status(404).json({ erro: true, codigo: 'NAO_ENCONTRADO', mensagem: 'Portal indisponível.' });
    const p = portal.dados as Linha;
    const selecoes = (await Promise.all((p.selecoes ?? []).map((sid: number) => selecaoPublica(req, conta!, sid)))).filter(Boolean);
    res.json({
      portal: {
        corretor: await corretorPublico(req, p.corretor, p), url_acoes: p.url_acoes, proximo_passo: p.proximo_passo ?? null,
        agenda: p.agenda ?? [], tarefas: p.tarefas ?? [], jornada: p.jornada ?? null, selecoes,
        // Já na lista permitida ao publicar (negociacaoPublica); `semSigilo` de novo na saída, por garantia.
        negociacoes: semSigilo(p.negociacoes ?? []),
        conversa: Array.isArray(p.conversa) ? p.conversa : [],
        // Fuso da conta que publicou: a página formata a hora da visita nele, não no do navegador do cliente.
        fuso: fusoValido(p.fuso),
      },
    });
  } catch (e) {
    next(e);
  }
});

// ---------- Webhooks ----------

/** Limite por origem em memória (7.3: 3 envios por minuto por IP). Chave só com a origem embaralhada (HMAC), nunca o IP; o limite em si não grava nada. O HMAC com o segredo do app (ou `null`, sem segredo) segue no payload do `lead_recebido` e é gravado em `consentimentos.ip_hash` (D-129). */
const janelas = new Map<string, number[]>();
export function dentroDoLimite(chave: string, maximo: number, agora = Date.now()): boolean {
  const recentes = (janelas.get(chave) ?? []).filter((t) => agora - t < 60_000);
  if (recentes.length >= maximo) {
    janelas.set(chave, recentes);
    return false;
  }
  recentes.push(agora);
  janelas.set(chave, recentes);
  if (janelas.size > 5000) for (const [k, v] of janelas) if (!v.some((t) => agora - t < 60_000)) janelas.delete(k);
  return true;
}
export function limparLimites() {
  janelas.clear();
}

/** Parâmetro `secret` do manifesto com o segredo do HMAC da origem (P-48). Quem o preenche é o administrador do app, em Config › Parâmetros. */
export const PARAMETRO_SEGREDO_ORIGEM = 'ip_hash_segredo';
/** Chave só da memória deste processo: serve ao limite por minuto quando não há segredo configurado; nunca é gravada nem sai daqui. */
const chaveDoProcesso = randomBytes(32);
const hmac16 = (chave: string | Buffer, ip: string) => createHmac('sha256', chave).update(ip || 'desconhecido').digest('hex').slice(0, 16);
/** HMAC-SHA-256 do IP com o segredo, nos primeiros 16 caracteres hexadecimais (P-48). Puro, para teste. */
export const hashDaOrigem = (ip: string, segredo: string) => hmac16(segredo, ip);

/**
 * Origem do envio para o limite por minuto: `req.ip` (o primeiro X-Forwarded-For é do cliente e se falsifica)
 * embaralhado com a chave do processo, só em memória. Se o shell não declarar o proxy confiável, `req.ip` é o
 * do balanceador e o limite passa a valer por conta — confirmação pedida em specs/pedidos_ao_shell.md.
 */
function origem(req: Request): string {
  return hmac16(chaveDoProcesso, req.ip || 'desconhecido');
}

/**
 * O que vai ao evento e ao banco: HMAC com o segredo do parâmetro, ou `null` quando ele não está preenchido
 * (degrade explícito: sem segredo nada recuperável por força bruta é gravado; o formulário segue funcionando).
 * Leitura que falha avisa no log (sem o valor) e também degrada para `null`.
 */
async function origemGravada(req: Request): Promise<string | null> {
  try {
    const v = await req.parametros?.obter<string>(PARAMETRO_SEGREDO_ORIGEM);
    return typeof v === 'string' && v.trim() ? hashDaOrigem(req.ip || 'desconhecido', v) : null;
  } catch {
    console.warn('[portal_corretor] ip_hash_segredo ilegível: o ip_hash não será gravado');
    return null;
  }
}

const REACOES = ['gostei', 'nao_gostei', 'quero_visitar', 'conversar_preco'];
const ROTULO_REACAO: Record<string, string> = { gostei: 'Gostou do', nao_gostei: 'Não gostou do', quero_visitar: 'Quer visitar o', conversar_preco: 'Quer conversar sobre o preço do' };

/** O que o cliente faz pelo portal (bloco 9 e D5, M5b). */
const TIPOS_ACAO = ['mensagem', 'remarcar', 'tarefa_feita', 'proposta_nova', 'proposta_aceite'];
/** Teto de uma oferta digitada no portal: o que a coluna guarda (R$ 21,4 mi); acima disso é erro de digitação. */
const VALOR_MAXIMO_C = CENTAVOS_MAXIMO;
/** Começo do recado ao corretor quando a oferta do portal é implausível (#194). */
const AVISO_OFERTA_IMPLAUSIVEL = 'Pelo portal, o cliente';

/**
 * O que a página pública mede (#292). `visita` é a visita da aba no dia (uma por aba e dia, entre pela
 * página ou direto pela ficha; é o denominador de anúncio → contato). `ficha` (#363) é a ficha de outro
 * imóvel aberta na mesma aba e dia: conta só nos números por imóvel, nunca de novo como visita.
 */
const TIPOS_SINAL = ['visita', 'whatsapp', 'ficha'];
/** As fontes que o sinal aceita gravar: o vocabulário de `CANAL_DA_UTM` (o mesmo de `origens.canal`). */
const FONTES = new Set(Object.values(CANAL_DA_UTM));
/** User-Agent de robô, prévia de link ou ferramenta de linha de comando: não conta (vazio também não). */
const ROBO = /bot|crawl|spider|slurp|preview|headless|facebookexternalhit|whatsapp|telegram|curl|wget|python/i;
export function ehRobo(userAgent: unknown): boolean {
  const ua = Array.isArray(userAgent) ? userAgent.join(' ') : typeof userAgent === 'string' ? userAgent : '';
  return !ua.trim() || ROBO.test(ua);
}

const contaDoIngresso = (req: Request) => {
  const c = Number((req.wh?.contexto as Linha | null)?.conta_id);
  return Number.isInteger(c) && c > 0 ? c : null;
};

/** Fonte e campanha no payload dos eventos da Página (#363): `null` nos dois quando o link não traz nada; só com `utm_source`, fonte sem campanha. */
const camposDaCampanha = (o: OrigemDoLink | null) => ({ fonte: o?.fonte ?? null, campanha: o?.campanha ?? null });

/** Teto de origens por conta (todas as da conta, não só as do link): com o teto, campanha nova do link público não cria linha (ninguém enche a lista de origens). */
export const MAXIMO_ORIGENS_DO_LINK = 300;

/**
 * A origem `pagina` + `campanha` da conta (decisão do B3: quem entra pela Página fica no canal `pagina`; a
 * fonte do anúncio é guardada à parte), criada se faltar e houver espaço. `null` sem campanha no evento
 * (link sem campanha, só com fonte ou sem nada) ou com a conta no teto (conta todas as origens dela). A
 * criação concorrente cai no único `canal+campanha` e o bloco repete.
 */
async function origemDaCampanha(trx: HelperDados, conta: number, p: Linha): Promise<Linha | null> {
  const campanha = typeof p.campanha === 'string' && p.campanha ? p.campanha : null;
  if (!campanha) return null;
  const canal = 'pagina';
  // Filtro da campanha no banco (campanha nunca é nula aqui): não depende de quantas origens `pagina` a conta tem.
  const [achada] = await trx.varrerTudo('origens', { filtros: { conta_id: conta, canal, campanha }, maximo: 200 });
  if (achada) return achada;
  const { total } = await trx.listar('origens', { filtros: { conta_id: conta }, por_pagina: 1 });
  if (Number(total) >= MAXIMO_ORIGENS_DO_LINK) return null;
  return trx.criar('origens', { canal, campanha });
}

const webhooksBrutos = {
  /** Formulário da página e da ficha (7.3): honeypot `site`, limite por IP, consentimento obrigatório. */
  formulario_lead: async (req: Request, res: Response) => {
    const conta = contaDoIngresso(req);
    if (!conta) return res.status(404).json({ erro: true, codigo: 'NAO_ENCONTRADO', mensagem: 'Formulário indisponível.' });
    const corpo = (req.body ?? {}) as Record<string, unknown>;
    // Robô preencheu o campo escondido: responde como sucesso e não faz nada.
    if (typeof corpo.site === 'string' && corpo.site.trim()) return res.json({ ok: true });
    if (!dentroDoLimite(`lead:${conta}:${origem(req)}`, 3)) {
      return res.status(429).json({ erro: true, codigo: 'MUITAS_TENTATIVAS', mensagem: 'Muitos envios seguidos. Espere um minuto e tente de novo.' });
    }
    const v = validarLead(corpo);
    if (!v.ok) return res.status(422).json({ erro: true, codigo: 'DADOS_INVALIDOS', mensagem: 'Confira o formulário.', detalhes: v.erros });
    await req.eventos!.publicar(
      'lead_recebido',
      // `ip_hash`: a origem do envio como HMAC com segredo (nunca o IP; `null` sem o segredo configurado), guardada com a declaração de consentimento (D-129).
      // `conversa`: o lead nasceu no painel do Atendente do site (#294); o listener liga a conversa ao cliente.
      {
        ...v.dados,
        origem: v.dados.imovel_codigo ? 'ficha_imovel' : 'pagina',
        responsavel_id: req.wh?.criado_por ?? null,
        ip_hash: await origemGravada(req),
        conversa: conversaValida(corpo.conversa) ? corpo.conversa : null,
        // A campanha do link (#363): canal e campanha já limpos; sem `utm_*` nem `o`, `null` (como hoje).
        ...camposDaCampanha(origemDoLink(corpo)),
      },
      { conta_id: conta },
    );
    res.json({ ok: true });
  },

  /** Reação a um imóvel da seleção (7.3): token válido e imóvel da seleção (o listener confere). */
  reacao_selecao: async (req: Request, res: Response) => {
    const ctx = req.wh?.contexto as Linha | null;
    const conta = contaDoIngresso(req);
    const selecaoId = idDe(ctx?.selecao_id);
    const corpo = (req.body ?? {}) as Linha;
    const codigo = texto(corpo.imovel_codigo, 30);
    const reacao = REACOES.includes(corpo.reacao) ? (corpo.reacao as string) : null;
    if (!conta || !selecaoId || !codigo || !reacao) return res.status(422).json({ erro: true, codigo: 'DADOS_INVALIDOS', mensagem: 'Reação inválida.' });
    if (!dentroDoLimite(`reacao:${conta}:${selecaoId}:${origem(req)}`, 30)) {
      return res.status(429).json({ erro: true, codigo: 'MUITAS_TENTATIVAS', mensagem: 'Muitas reações seguidas. Espere um minuto.' });
    }
    await req.eventos!.publicar('reacao_recebida', { selecao_id: selecaoId, imovel_codigo: codigo, reacao, comentario: texto(corpo.comentario, 300) || null }, { conta_id: conta });
    res.json({ ok: true });
  },

  /**
   * Ação do cliente no portal: mensagem ao corretor, pedido de remarcar uma visita ou pendência
   * marcada como feita (bloco 9). Se a pendência é deste cliente, quem confere é o listener.
   */
  acao_cliente: async (req: Request, res: Response) => {
    const ctx = req.wh?.contexto as Linha | null;
    const conta = contaDoIngresso(req);
    const contatoId = idDe(ctx?.contato_id);
    const corpo = (req.body ?? {}) as Linha;
    const tipo = TIPOS_ACAO.includes(corpo.tipo) ? (corpo.tipo as string) : null;
    const ehProposta = tipo === 'proposta_nova' || tipo === 'proposta_aceite';
    // Oferta e aceite não levam texto livre (a conversa segue pela Conversa): o evento carrega só ids e o valor.
    const mensagem = tipo === 'tarefa_feita' || ehProposta ? null : texto(corpo.texto, 1000) || null;
    const visita = tipo === 'remarcar' ? idDe(corpo.visita) : null;
    const tarefa = tipo === 'tarefa_feita' ? idDe(corpo.tarefa) : null;
    // A mensagem enviada da seção de uma negociação leva o id dela (F3: o Negociador entra naquela);
    // o listener confere que a negociação é deste cliente, nesta conta.
    const negociacao = ehProposta || tipo === 'mensagem' ? idDe(corpo.negociacao) : null;
    const proposta = tipo === 'proposta_aceite' ? idDe(corpo.proposta) : null;
    const valor_c = tipo === 'proposta_nova' && Number.isSafeInteger(corpo.valor_c) && corpo.valor_c > 0 && corpo.valor_c <= VALOR_MAXIMO_C ? (corpo.valor_c as number) : null;
    if (
      !conta || !contatoId || !tipo ||
      (tipo === 'mensagem' && !mensagem) || (tipo === 'remarcar' && !visita) || (tipo === 'tarefa_feita' && !tarefa) ||
      (ehProposta && !negociacao) || (tipo === 'proposta_aceite' && !proposta) || (tipo === 'proposta_nova' && !valor_c)
    ) {
      const msg = tipo === 'mensagem' ? 'Escreva a mensagem.' : tipo === 'proposta_nova' ? 'Informe o valor da oferta em reais.' : 'Pedido inválido.';
      return res.status(422).json({ erro: true, codigo: 'DADOS_INVALIDOS', mensagem: msg });
    }
    if (!dentroDoLimite(`acao:${conta}:${contatoId}:${origem(req)}`, 5)) {
      return res.status(429).json({ erro: true, codigo: 'MUITAS_TENTATIVAS', mensagem: 'Muitos envios seguidos. Espere um minuto.' });
    }
    // #194: oferta implausível (menos de R$ 10 mil ou de metade do preço pedido) não vira rodada nem
    // aciona o Negociador. O preço vem do portal publicado (vitrine, não segregada; o handler de `wh`
    // não lê a conta). Vira só uma mensagem ao corretor na conversa, e o cliente recebe 422.
    let naoRecebe = false;
    if (ehProposta) {
      const portal = await lerVitrine(req.dados!, conta, 'portal', contatoId).catch(() => null);
      const neg = ((portal?.dados as Linha | undefined)?.negociacoes as Linha[] | undefined)?.find((n) => Number(n.ref) === negociacao);
      // #504: o imóvel saiu da carteira. O cliente recebe a recusa agora; o evento segue, e o listener deixa o recado.
      naoRecebe = !!neg?.indisponivel;
      const pedido = Number(neg?.preco_pedido_c) || null;
      if (tipo === 'proposta_nova' && !naoRecebe && !ofertaPlausivel(valor_c!, pedido)) {
        const provavel = ofertaProvavel(valor_c!, pedido);
        await req.eventos!.publicar(
          'acao_cliente_recebida',
          { contato_id: contatoId, tipo: 'mensagem', texto: `${AVISO_OFERTA_IMPLAUSIVEL} tentou ofertar ${reaisPt(valor_c!)}; a oferta não foi registrada (valor fora do esperado).`, visita: null, tarefa: null, negociacao: null, proposta: null, valor_c: null },
          { conta_id: conta },
        );
        return res.status(422).json({
          erro: true,
          codigo: 'OFERTA_IMPLAUSIVEL',
          mensagem: provavel
            ? `A oferta de ${reaisPt(valor_c!)} parece incompleta. Você quis dizer ${reaisPt(provavel)}? Confira o valor e envie de novo.`
            : `A oferta de ${reaisPt(valor_c!)} está muito abaixo do preço pedido. Confira o valor e envie de novo.`,
          sugerido_c: provavel,
        });
      }
    }
    // Payload fechado (barramento): toda chave declarada em `campos` sai, com `null` onde não se aplica.
    // Se a negociação e a proposta são deste cliente e ainda aceitam, quem confere é o listener (sob a trava).
    await req.eventos!.publicar(
      'acao_cliente_recebida',
      { contato_id: contatoId, tipo, texto: mensagem, visita, tarefa, negociacao, proposta, valor_c },
      { conta_id: conta },
    );
    if (naoRecebe) return res.status(409).json({ erro: true, codigo: 'PROPOSTA_INDISPONIVEL', mensagem: PROPOSTA_NAO_REGISTRADA });
    res.json({ ok: true });
  },

  /** Clique no link rastreado: só conta, sem dado do visitante. */
  clique_link: async (req: Request, res: Response) => {
    const conta = contaDoIngresso(req);
    const codigo = texto((req.body as Linha | undefined)?.codigo, 24);
    if (!conta || !codigo) return res.status(422).json({ erro: true, codigo: 'DADOS_INVALIDOS', mensagem: 'Link inválido.' });
    if (dentroDoLimite(`clique:${conta}:${origem(req)}`, 30)) await req.eventos!.publicar('link_clicado', { codigo }, { conta_id: conta });
    res.json({ ok: true });
  },

  /**
   * Medição da página (#292): visita ou toque no WhatsApp, só com o tipo (nada do visitante). Robô
   * conhecido e excesso da mesma origem respondem 200 sem contar (sem dar pista a quem abusa).
   */
  sinal_pagina: async (req: Request, res: Response) => {
    const conta = contaDoIngresso(req);
    if (!conta) return res.status(404).json({ erro: true, codigo: 'NAO_ENCONTRADO', mensagem: 'Página indisponível.' });
    const tipo = (req.body as Linha | undefined)?.tipo;
    if (!TIPOS_SINAL.includes(tipo)) return res.status(422).json({ erro: true, codigo: 'DADOS_INVALIDOS', mensagem: 'Sinal inválido.' });
    if (ehRobo(req.headers?.['user-agent'])) return res.json({ ok: true });
    if (!dentroDoLimite(`sinal:${conta}:${origem(req)}`, 20)) return res.json({ ok: true });
    const corpo = req.body as Linha;
    // Ficha do imóvel e campanha do link (#363): o código e a campanha, já cortados; o listener confere o imóvel na conta.
    const imovel_codigo = campanhaLimpa(corpo.imovel_codigo)?.slice(0, 30) ?? null;
    // A ficha sem imóvel não é sinal de nada.
    if (tipo === 'ficha' && !imovel_codigo) return res.status(422).json({ erro: true, codigo: 'DADOS_INVALIDOS', mensagem: 'Sinal inválido.' });
    await req.eventos!.publicar('pagina_sinal', { tipo, imovel_codigo, ...camposDaCampanha(origemDoLink(corpo)) }, { conta_id: conta });
    res.json({ ok: true });
  },

  /**
   * Atendente do site (#294): a pergunta do visitante, respondida na hora pela IA do slot `atendente`
   * com as fontes da vitrine da conta (`atendente.ts`). A resposta só se grava pelo evento e o listener.
   */
  atendente_site: async (req: Request, res: Response) => {
    const conta = contaDoIngresso(req);
    if (!conta) return res.status(404).json({ erro: true, codigo: 'NAO_ENCONTRADO', mensagem: 'Assistente indisponível.' });
    const corpo = (req.body ?? {}) as Linha;
    // Robô preencheu o campo escondido: sucesso sem resposta e sem gastar IA.
    if (typeof corpo.site === 'string' && corpo.site.trim()) return res.json({ ok: true, resposta: null });
    if (!dentroDoLimite(`atendente:${conta}:${origem(req)}`, PERGUNTAS_POR_MINUTO)) {
      return res.status(429).json({ erro: true, codigo: 'MUITAS_PERGUNTAS', mensagem: FRASES.muitasPerguntas });
    }
    const r = await atenderVisitante(req, conta, { conversa: corpo.conversa, mensagem: corpo.mensagem, historico: corpo.historico, imovel_codigo: corpo.imovel_codigo });
    if (r.evento) await req.eventos!.publicar('atendente_respondeu', r.evento, { conta_id: conta });
    res.status(r.status).json(r.corpo);
  },
};

/** Webhooks com a mesma trava das rotas: corpo com byte nulo responde 422, sem publicar evento (#229). */
export const webhooks = Object.fromEntries(
  Object.entries(webhooksBrutos).map(([nome, fn]) => [
    nome,
    (req: Request, res: Response) =>
      temByteNulo(req.body) ? res.status(422).json({ erro: true, codigo: 'TEXTO_INVALIDO', mensagem: 'Um dos campos tem um caractere inválido.' }) : fn(req, res),
  ]),
) as typeof webhooksBrutos;

// ---------- Listeners ----------

interface EventoConta {
  id?: number;
  criado_em?: Date | string;
  payload: Record<string, any>;
  conta_id?: number | null;
}

/**
 * Roda o bloco na conta e, se outro lead criou a mesma linha ao mesmo tempo (único: origem ou
 * telefone), roda de novo numa transação nova — na segunda vez a linha já existe e é reaproveitada.
 */
async function comContaRepetindo(ctx: ContextoListener, conta: number, fn: (trx: HelperDados) => Promise<void>) {
  try {
    await ctx.dados!.comConta!(conta, fn);
  } catch (e) {
    if ((e as { code?: string })?.code !== '23505') throw e;
    await ctx.dados!.comConta!(conta, fn);
  }
}

/** Os `usuario_id` dos corretores ativos da conta (perfil em `perfis_corretor`, `ativo !== false`). */
async function corretoresAtivos(dados: HelperDados, conta: number): Promise<number[]> {
  const perfis = await dados.varrerTudo('perfis_corretor', { filtros: { conta_id: conta }, maximo: 200 });
  return perfis.filter((p) => p.ativo !== false).map((p) => Number(p.usuario_id));
}

/** Quem responde pelo lead: quem gerou o ingresso (publicou a página), ou o primeiro corretor ativo da conta. */
async function responsavel(dados: HelperDados, conta: number, sugerido: unknown): Promise<number | null> {
  const ativos = await corretoresAtivos(dados, conta);
  const s = Number(sugerido);
  if (ativos.includes(s)) return s;
  return ativos[0] ?? (Number.isInteger(s) && s > 0 ? s : null);
}

/** Nome comparável: sem acento, minúsculo e com espaços simples. */
const nomeComparavel = (n: unknown) => semAcentoMinusculo(String(n ?? '')).replace(/\s+/g, ' ').trim();
function semAcentoMinusculo(t: string) {
  return t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

/** Versão do texto de consentimento do formulário da página (`frontend/publico/pagina-publica.ts`). */
export const VERSAO_TEXTO_FORMULARIO = 'formulario-v1';

/**
 * Lead da página (7.3, D-129). Quem não existe na conta vira contato e negócio "Novo". Quem já existe
 * (mesmo telefone; sem telefone, mesmo e-mail) **não é alterado**: e-mail, consentimento, último
 * contato e funil ficam como estão, porque o formulário é anônimo e qualquer um pode digitar o
 * telefone de outra pessoa. O pedido vira linha do tempo e a tarefa "Novo pedido pela página", com o
 * nome enviado destacado quando diverge do cadastro. Em todos os casos o consentimento é guardado como
 * **declarado no formulário** (data, versão do texto e a origem embaralhada do envio), ligado ao
 * envio pela linha do tempo, e o contato só fica consentido quando o corretor confirma na ficha.
 * Em SISTEMA a leitura enxerga todas as contas: toda leitura filtra a conta do evento.
 */
export async function aoReceberLead(evento: EventoConta, ctx: ContextoListener) {
  const conta = evento.conta_id;
  if (!conta || !ctx.dados?.comConta) return;
  const p = evento.payload;
  // "Quero vender" no formulário (#369, B9): nasce proprietário, com o negócio de captação. Sem `assunto`, comprar (como antes).
  const vender = p.assunto === 'vender';
  // O que a pessoa contou do imóvel a vender (tipo e bairro, já conferidos no `validarLead`), para a linha do tempo e a tarefa.
  const doImovel = vender ? [p.imovel_tipo, p.imovel_bairro].filter((x) => typeof x === 'string' && x).join(', ').slice(0, 80) : '';
  const querVender = `Quer vender um imóvel${doImovel ? ` (${doImovel})` : ''}`;
  const dadosDoAssunto = { assunto: vender ? 'vender' : 'comprar', imovel_tipo: vender ? (p.imovel_tipo ?? null) : null, imovel_bairro: vender ? (p.imovel_bairro ?? null) : null };
  // A tarefa que a regra "Lead novo" criou nesta entrega (o aviso sai só depois do commit).
  let tarefaDoLead: Linha | null = null;
  let nomeDoLead = '';
  // Quem recebe o aviso: só um corretor ativo desta conta (nenhum corretor vê nada de outro). O
  // responsável gravado no contato pode ter saído da conta ou ficado inativo e ainda ter a app por
  // outra conta; aí o aviso vai a quem `responsavel()` escolhe para a conta. Ninguém válido, sem aviso.
  let avisarA: number | null = null;
  // Os envelopes que nasceram nesta entrega (B8): `entrada_recebida` sai só depois do commit.
  let novas: number[] = [];
  await comContaRepetindo(ctx, conta, async (trx) => {
    tarefaDoLead = null;
    avisarA = null;
    novas = [];
    const agora = new Date().toISOString();
    const regraLead = (await lerRegras(trx, conta)).estado('lead_novo');
    // Mesmo telefone; sem contato com o telefone, o mesmo e-mail.
    const procurar = async () =>
      (p.telefone ? (await trx.varrerTudo('contatos', { filtros: { conta_id: conta, telefone: p.telefone }, maximo: 1 }))[0] : undefined) ??
      (p.email ? (await trx.varrerTudo('contatos', { filtros: { conta_id: conta, email: p.email }, maximo: 1 }))[0] : undefined);
    let contato: Linha | null = (await procurar()) ?? null;
    // Mesmo envio repetido em poucos minutos (duplo clique, reenvio): não duplica nada. Com o contato
    // existente, trava a linha dele ANTES de conferir a duplicata (`buscar` com `travar`, sdk_min 94):
    // o segundo envio concorrente espera o primeiro commitar e então enxerga o que ele gravou.
    if (contato) {
      const travado = await trx.buscar('contatos', Number(contato.id), { travar: true });
      if (!travado) throw new Error('contato removido durante o lead; o evento será reentregue');
      contato = travado;
      const limite = new Date(Date.now() - 5 * 60_000).toISOString();
      // Só a janela de 5 minutos (`maximo` lança, não corta: contato com muitos pedidos antigos segue recebendo).
      const recentes = await trx.varrerTudo('linha_do_tempo', {
        filtros: { conta_id: conta, contato_id: contato.id, tipo: 'lead.recebido', 'ocorrido_em[gte]': limite }, maximo: 50,
      });
      // Igual = mesma mensagem, mesmo imóvel E o mesmo assunto (#369: "vender" e "comprar" são pedidos diferentes, e
      // com "vender" o imóvel é o tipo e o bairro contados); imóveis diferentes sem mensagem são pedidos diferentes.
      const igual = (l: Linha) => {
        const d = (l.dados as Linha | null) ?? {};
        return (
          (d.mensagem ?? null) === (p.mensagem ?? null) && (d.imovel_codigo ?? null) === (p.imovel_codigo ?? null) &&
          (d.assunto ?? 'comprar') === dadosDoAssunto.assunto &&
          (d.imovel_tipo ?? null) === dadosDoAssunto.imovel_tipo && (d.imovel_bairro ?? null) === dadosDoAssunto.imovel_bairro
        );
      };
      if (recentes.some((l) => (iso(l.ocorrido_em) ?? '') >= limite && igual(l))) return;
    }
    const dono = await responsavel(trx, conta, p.responsavel_id);
    if (!dono) throw new Error('conta sem corretor ativo para receber o lead');
    const imovel = p.imovel_codigo ? (await trx.varrerTudo('imoveis', { filtros: { conta_id: conta, codigo: p.imovel_codigo }, maximo: 1 }))[0] : null;
    // Lead deixado no painel do Atendente do site (#294): a conversa vem junto.
    const conversa = conversaValida(p.conversa) ? p.conversa : null;
    const onde = conversa ? 'pelo Atendente do site' : imovel ? `pela ficha do ${imovel.codigo}` : 'pela sua página';
    const canal: Canal = conversa ? 'atendente_site' : imovel ? 'ficha_imovel' : 'formulario';
    // O envelope do lead (B8): um por entrega, com o verbo da regra por código e o efeito para o Desfazer.
    const envelope = async (c: Linha, pedidoId: number, extra: { negocio_id?: number | null; origem_id?: number | null; novo: boolean }) => {
      const t = tarefaDoLead as Linha | null;
      const classificacao = classificarPorRegra({ evento: 'lead_recebido', contato_novo: extra.novo, tarefa: !!t, assunto: vender ? 'vender' : 'comprar', captacao_aberta: !!extra.negocio_id });
      const atividade = t ? await marca(trx, 'atividades', Number(t.id)) : undefined;
      const r = await gravarEnvelope(trx, conta, {
        chave: chaveDe('lead_recebido', evento, `lt${pedidoId}`), agente: 'app', canal, classificacao, nivel: 'regra',
        titulo: tituloDaAcao(
          classificacao.tipo_acao,
          vender
            ? (classificacao.tipo_acao === 'lembrar' ? 'responder a quem quer vender' : classificacao.tipo_acao === 'cadastrar' ? 'captação pela página' : 'pedido de venda pela página')
            : (classificacao.tipo_acao === 'lembrar' ? 'responder ao pedido pela página' : 'pedido pela página'),
        ), remetente: { papel: 'visitante', contato_id: Number(c.id) },
        evento_fonte: { tipo: 'lead_recebido', id: evento.id ?? null }, refs: { contato_id: Number(c.id), imovel_id: imovel ? Number(imovel.id) : null, negocio_id: extra.negocio_id ?? null },
        entrada_ref: { tabela: 'linha_do_tempo', id: pedidoId }, origem: extra.origem_id ? { origem_id: extra.origem_id, canal: 'pagina', campanha: conversa ? CAMPANHA_ATENDENTE : null } : null,
        efeito: {
          ...(extra.novo ? { contato: await marca(trx, 'contatos', Number(c.id)), negocio: await marca(trx, 'negocios', extra.negocio_id) } : {}),
          ...(atividade ? { atividade: { ...atividade, quando: iso(t!.quando) } } : {}),
          linhas_do_tempo: [pedidoId],
        },
      });
      if (r.nova) novas.push(Number(r.linha.id));
    };
    const declarar = async (contatoId: number) =>
      trx.criar('consentimentos', {
        contato_id: contatoId, texto_versao: VERSAO_TEXTO_FORMULARIO, canal: 'formulario_pagina', registrado_por_id: null, aceito_em: agora,
        declarado: true, ip_hash: typeof p.ip_hash === 'string' ? p.ip_hash.slice(0, 64) : null,
      });
    if (contato) {
      // Contato que já existe: nada no cadastro muda (D-129). Pedido na linha do tempo e tarefa ao corretor.
      const nomeDiverge = nomeComparavel(p.nome) !== nomeComparavel(contato.nome);
      const emailDiverge = !!p.email && String(p.email).toLowerCase() !== String(contato.email ?? '').toLowerCase();
      const consentimento = await declarar(Number(contato.id));
      const veioComo = nomeDiverge ? ` (veio como ${String(p.nome).slice(0, 80)})` : '';
      // "Quero vender" de quem já existe (#369): só o papel proprietário é acrescentado, sem tirar nenhum (o resto do
      // cadastro não muda, D-129). O negócio de captação fica com o corretor, depois de confirmar com o cliente.
      const papeis = normalizarPapeis(contato.papeis);
      const papelNovo = vender && !papeis.includes('proprietario');
      if (papelNovo) await trx.atualizar('contatos', contato.id, { papeis: normalizarPapeis([...papeis, 'proprietario']).join(',') });
      const pedido = await trx.criar('linha_do_tempo', {
        tipo: 'lead.recebido', alvo_tipo: 'contato', alvo_id: contato.id, contato_id: contato.id, autor_id: null, autor_papel: 'sistema',
        resumo: `${vender ? `${querVender} ${onde}` : `Novo pedido ${onde}`}${veioComo}${p.mensagem ? `: ${String(p.mensagem).slice(0, 180)}` : ''}`.slice(0, 300),
        dados: {
          origem: p.origem, imovel_codigo: p.imovel_codigo ?? null, mensagem: p.mensagem ?? null, existente: true, ...dadosDoAssunto, papel_acrescentado: papelNovo ? 'proprietario' : null,
          // A fonte e a campanha do link (#363) ficam só citadas: o contato que já existia não muda de origem (D-129).
          fonte: p.fonte ?? null, campanha: p.campanha ?? null,
          nome_enviado: p.nome ?? null, nome_diverge: nomeDiverge, email_enviado: emailDiverge ? p.email : null, consentimento_id: Number(consentimento.id),
          // Contato que já existia não ganha a conversa (D-129: o formulário é anônimo); ela fica citada aqui.
          conversa,
        },
        ocorrido_em: agora,
      });
      // A tarefa do pedido é a da regra pronta "Lead novo" (#284): uma por pedido, e nenhuma com a regra desligada.
      if (!regraLead.ativa) return envelope(contato, Number(pedido.id), { novo: false });
      tarefaDoLead = await criarTarefaDeRegra(trx, conta, {
        regra: 'lead_novo', alvo: chaveLeadNovo(Number(contato.id), evento.id ?? `lt${pedido.id}`), contato_id: Number(contato.id),
        titulo: `${vender ? `${querVender} pela página` : 'Novo pedido pela página'}${veioComo}`.slice(0, 200), responsavel_id: Number(contato.responsavel_id ?? dono), quando: agora,
        resultado: [
          `Pedido ${onde}. Confira com o cliente antes de mudar o cadastro.`,
          vender ? `${querVender}. O papel proprietário foi acrescentado; abra a captação depois de confirmar com o cliente.` : null,
          nomeDiverge ? `Nome enviado: ${String(p.nome).slice(0, 120)} (cadastro: ${contato.nome}).` : null,
          emailDiverge ? `E-mail enviado: ${String(p.email).slice(0, 200)} (não foi gravado).` : null,
          'Consentimento declarado no formulário: confirme na ficha se o cliente autorizou.',
          p.mensagem ? `Mensagem: ${String(p.mensagem).slice(0, 600)}` : null,
        ].filter(Boolean).join('\n'),
      });
      nomeDoLead = contato.anonimizado_em ? '' : String(contato.nome ?? '');
      avisarA = await destinatarioDoAviso(trx, conta, tarefaDoLead?.responsavel_id, dono);
      await envelope(contato, Number(pedido.id), { novo: false });
      return;
    }
    // Origem: canal `pagina`; pelo Atendente, a campanha "Atendente do site" (criada se faltar). Com a
    // campanha do link (#363), `pagina` + a campanha (a fonte do anúncio fica à parte, nos dados da
    // atividade); conta no teto de origens, a da página.
    const campanha = conversa ? CAMPANHA_ATENDENTE : null;
    const origemPagina = async () =>
      (await trx.varrerTudo('origens', { filtros: { conta_id: conta, canal: 'pagina', ...(campanha ? { campanha } : { 'campanha[nulo]': 'true' }) }, maximo: 200 }))[0];
    const origem = (conversa ? null : await origemDaCampanha(trx, conta, p)) ?? (await origemPagina()) ?? (await trx.criar('origens', { canal: 'pagina', campanha }));
    contato = await trx.criar('contatos', {
      nome: p.nome, telefone: p.telefone ?? null, email: p.email ?? null, papeis: vender ? 'proprietario' : 'comprador',
      responsavel_id: dono, origem_id: origem.id, ultimo_contato_em: agora,
    });
    const consentimento = await declarar(Number(contato!.id));
    let negocioId: number | null = null;
    // "Quero vender" (#369): a captação, com o nome da etapa em que ela nasceu (para a tarefa); senão, a compra (como antes).
    let captacao: { id: number; etapa: string } | null = null;
    if (vender) {
      captacao = await abrirCaptacao(trx, conta, { contato_id: Number(contato!.id), nome: String(p.nome ?? ''), dono, origem_id: Number(origem.id), agora });
      negocioId = captacao?.id ?? null;
    } else {
      const etapas = await etapasDoPipeline(trx, conta, 'compra');
      const novo = etapas.filter((e) => e.tipo === 'aberta' && e.ativa !== false).sort((a, b) => a.ordem - b.ordem)[0];
      if (novo) {
        // Imóvel citado (ficha pública): liga o negócio a ele, se ainda for da conta.
        const n = await trx.criar('negocios', {
          contato_id: contato!.id, titulo: `Compra — ${p.nome}`.slice(0, 200), pipeline: 'compra', etapa_id: novo.id, etapa_desde: agora,
          responsavel_id: dono, origem_id: origem.id, imovel_id: imovel?.id ?? null, marco_max: novo.marco ?? MARCO_PADRAO[novo.nome] ?? null,
        });
        negocioId = n.id;
        await prepararDocumentos(trx, n, conta);
      }
    }
    const pedido = await trx.criar('linha_do_tempo', {
      tipo: 'lead.recebido', alvo_tipo: 'contato', alvo_id: contato!.id, contato_id: contato!.id, autor_id: null, autor_papel: 'sistema',
      resumo: (conversa
        ? `Veio pelo Atendente do site${p.mensagem ? `: ${String(p.mensagem).replace(/^Pelo Atendente do site:\s*/, '').slice(0, 200)}` : ''}`
        : `${vender ? `${querVender} ${onde}` : `Pediu contato ${onde}`}${p.mensagem ? `: ${String(p.mensagem).slice(0, 200)}` : ''}`
      ).slice(0, 300),
      dados: {
        origem: p.origem, imovel_codigo: p.imovel_codigo ?? null, mensagem: p.mensagem ?? null, negocio_id: negocioId, consentimento_id: Number(consentimento.id), conversa, ...dadosDoAssunto,
        fonte: p.fonte ?? null, campanha: p.campanha ?? null,
      },
      ocorrido_em: agora,
    });
    // As respostas do Atendente nesta conversa passam a ser do cliente novo.
    if (conversa) {
      for (const m of await trx.varrerTudo('atendente_mensagens', { filtros: { conta_id: conta, conversa, 'contato_id[nulo]': 'true' }, maximo: 200 })) {
        await trx.atualizar('atendente_mensagens', m.id, { contato_id: contato!.id });
      }
    }
    await reclassificar(trx, contato!.id);
    // Regra pronta "Lead novo" (#284): o contato novo também ganha a tarefa "Responder".
    if (regraLead.ativa) {
      tarefaDoLead = await criarTarefaDeRegra(trx, conta, {
        regra: 'lead_novo', alvo: chaveLeadNovo(Number(contato!.id), evento.id ?? `lt${pedido.id}`), contato_id: Number(contato!.id), negocio_id: negocioId,
        titulo: tituloLeadNovo(String(p.nome ?? 'cliente')), responsavel_id: Number(dono), quando: agora,
        resultado: [
          `Pedido ${onde}.`,
          !vender ? null
            : captacao ? `${querVender}: a captação está aberta no funil Venda e captação, na etapa ${captacao.etapa}.`
            : `${querVender}: o funil Venda e captação não tem etapa em andamento ligada, então a captação não foi aberta.`,
          p.mensagem ? `Mensagem: ${String(p.mensagem).slice(0, 600)}` : null].filter(Boolean).join('\n'),
      });
      nomeDoLead = String(p.nome ?? '');
      avisarA = await destinatarioDoAviso(trx, conta, tarefaDoLead?.responsavel_id, dono);
    }
    await envelope(contato!, Number(pedido.id), { novo: true, negocio_id: negocioId, origem_id: Number(origem.id) });
  });
  await publicarEntradas(ctx, conta, novas);
  // O aviso ao responsável, só pela tarefa que nasceu agora (reentrega não avisa de novo). Falha no aviso
  // não desfaz o lead: a tarefa está no Hoje.
  const t = tarefaDoLead as Linha | null;
  const destino = avisarA as number | null;
  if (t && destino && ctx.notificacoes) {
    try {
      const quem = nomeDoLead || 'um cliente';
      await ctx.notificacoes.notificar(destino, `Lead novo: ${quem}. A tarefa está no seu Hoje.`.slice(0, 300), { tipo: 'lead_novo', rota: ROTA_HOJE, payload: { tarefa_id: Number(t.id) } });
    } catch (e) {
      console.warn(`[portal_corretor] aviso do lead novo não enviado (conta ${conta}):`, (e as Error).message);
    }
  }
}

/**
 * O negócio de captação do "quero vender" (#369, B9): pipeline `venda_captacao`, na etapa aberta de marco
 * `contato` (a primeira aberta, se o corretor a renomeou ou tirou). Conta sem etapas de captação ganha as da
 * semente ({@link etapasDoPipeline}). `null` sem etapa em andamento ligada. Não cria imóvel nem preço (§ 2.2: o imóvel nasce em rascunho, pelo corretor).
 */
async function abrirCaptacao(
  trx: HelperDados, conta: number, c: { contato_id: number; nome: string; dono: number; origem_id: number; agora: string },
): Promise<{ id: number; etapa: string } | null> {
  const etapas = await etapasDoPipeline(trx, conta, 'venda_captacao');
  const abertas = etapas.filter((e) => e.tipo === 'aberta' && e.ativa !== false).sort((a, b) => a.ordem - b.ordem);
  const marcoDe = (e: Linha) => e.marco ?? MARCO_PADRAO[e.nome] ?? null;
  const etapa = abertas.find((e) => marcoDe(e) === 'contato') ?? abertas[0];
  if (!etapa) return null;
  const n = await trx.criar('negocios', {
    contato_id: c.contato_id, titulo: `Captação — ${c.nome}`.slice(0, 200), pipeline: 'venda_captacao', etapa_id: etapa.id, etapa_desde: c.agora,
    responsavel_id: c.dono, origem_id: c.origem_id, imovel_id: null, marco_max: marcoDe(etapa),
  });
  await prepararDocumentos(trx, n, conta);
  return { id: Number(n.id), etapa: String(etapa.nome) };
}

/**
 * As etapas de um pipeline da conta. Sem nenhuma (conta criada depois do último início do app), semeia as
 * padrão, como `POST /funil/preparar` faria: a semente inteira na conta sem etapa nenhuma; só as do pipeline
 * que falta na conta que já tem as do outro (sem colidir no único `pipeline+nome`).
 */
async function etapasDoPipeline(trx: HelperDados, conta: number, pipeline: 'compra' | 'venda_captacao'): Promise<Linha[]> {
  const ler = () => trx.varrerTudo('etapas_funil', { filtros: { conta_id: conta, pipeline }, maximo: 200 });
  const etapas = await ler();
  if (etapas.length) return etapas;
  const temAlguma = (await trx.listar('etapas_funil', { filtros: { conta_id: conta }, por_pagina: 1 })).dados.length > 0;
  for (const e of temAlguma ? ETAPAS_PADRAO.filter((x) => x.pipeline === pipeline) : ETAPAS_PADRAO) {
    await trx.criar('etapas_funil', { ...e, ativa: true, marco: MARCO_PADRAO[e.nome] ?? null });
  }
  return ler();
}

/**
 * Destinatário do aviso do lead novo: o responsável da tarefa, se for corretor ativo da conta; senão
 * o `dono` que `responsavel()` escolheu, se for; senão ninguém. A tarefa segue com quem ela já tem.
 */
async function destinatarioDoAviso(trx: HelperDados, conta: number, daTarefa: unknown, dono: number): Promise<number | null> {
  const ativos = await corretoresAtivos(trx, conta);
  const r = Number(daTarefa);
  if (ativos.includes(r)) return r;
  return ativos.includes(Number(dono)) ? Number(dono) : null;
}

/** Clique no link: soma no envio da conta e registra o primeiro na linha do tempo. */
export async function aoClicarLink(evento: EventoConta, ctx: ContextoListener) {
  const conta = evento.conta_id;
  if (!conta || !ctx.dados?.comConta) return;
  const codigo = String(evento.payload.codigo ?? '');
  let novas: number[] = [];
  await ctx.dados.comConta(conta, async (trx) => {
    novas = [];
    const envio = (await trx.varrerTudo('envios', { filtros: { conta_id: conta, link_rastreado: codigo }, maximo: 1 }))[0];
    if (!envio) return;
    const agora = new Date().toISOString();
    const primeiro = !envio.primeiro_clique_em;
    await trx.atualizar('envios', envio.id, { cliques: (envio.cliques ?? 0) + 1, ...(primeiro ? { primeiro_clique_em: agora } : {}) });
    if (primeiro) {
      await trx.criar('linha_do_tempo', {
        tipo: 'envio.aberto', alvo_tipo: 'contato', alvo_id: envio.contato_id, contato_id: envio.contato_id, autor_id: null, autor_papel: 'sistema',
        resumo: `Abriu o link que você mandou${envio.imovel_codigo ? ` (${envio.imovel_codigo})` : ''}`, dados: { envio_id: envio.id }, ocorrido_em: agora,
      });
      // O primeiro clique é a entrada (B8): `registrar`, uma vez por envio.
      const r = await gravarEnvelope(trx, conta, {
        chave: `link_clicado:envio${envio.id}`, agente: 'app', canal: 'link_rastreado', classificacao: classificarPorRegra({ evento: 'link_clicado' }), nivel: 'regra',
        titulo: tituloDaAcao('registrar', 'abriu o link'), remetente: { papel: 'cliente', contato_id: Number(envio.contato_id) || null },
        evento_fonte: { tipo: 'link_clicado', id: evento.id ?? null }, refs: { contato_id: Number(envio.contato_id) || null, envio_id: Number(envio.id) },
        entrada_ref: { tabela: 'envios', id: Number(envio.id) },
      });
      if (r.nova) novas.push(Number(r.linha.id));
    }
  });
  await publicarEntradas(ctx, conta, novas);
}

/**
 * Sinal da página (#292): uma linha em `sinais_pagina` por evento, na conta do evento. O `evento_id` é
 * único: o mesmo evento entregue de novo cai no único e não conta duas vezes.
 */
export async function aoSinalPagina(evento: EventoConta, ctx: ContextoListener) {
  const conta = evento.conta_id;
  const eventoId = Number(evento.id);
  const tipo = evento.payload?.tipo;
  if (!conta || !Number.isSafeInteger(eventoId) || eventoId <= 0 || !TIPOS_SINAL.includes(tipo) || !ctx.dados?.comConta) return;
  const quando = evento.criado_em ? new Date(evento.criado_em) : new Date();
  const ocorrido_em = (Number.isNaN(quando.getTime()) ? new Date() : quando).toISOString();
  const p = evento.payload;
  const codigo = typeof p.imovel_codigo === 'string' && p.imovel_codigo ? p.imovel_codigo.slice(0, 30) : null;
  // Uma transação; o único que cair (outro evento criando a mesma origem, ou a reentrega deste) faz
  // repetir uma vez, e na repetição a linha já existe: a origem é reaproveitada e o sinal não conta de novo.
  await comContaRepetindo(ctx, conta, async (trx) => {
    if ((await trx.varrerTudo('sinais_pagina', { filtros: { conta_id: conta, evento_id: eventoId }, maximo: 1 })).length) return;
    // Imóvel da ficha (#363): só se o código é de um imóvel desta conta; senão o sinal fica sem imóvel.
    const imovel = codigo ? (await trx.varrerTudo('imoveis', { filtros: { conta_id: conta, codigo }, maximo: 1 }))[0] : null;
    // A ficha (#363) só vale pelo imóvel: sem imóvel desta conta, não grava nada (não é visita).
    if (tipo === 'ficha' && !imovel) return;
    const origem = await origemDaCampanha(trx, conta, p);
    // A fonte do anúncio fica à parte da origem (decisão do B3), só com valor do vocabulário.
    const fonte = typeof p.fonte === 'string' && FONTES.has(p.fonte) ? p.fonte : null;
    await trx.criar('sinais_pagina', { tipo, ocorrido_em, evento_id: eventoId, imovel_id: imovel?.id ?? null, origem_id: origem?.id ?? null, fonte });
  });
}

/** Tarefa para o corretor, sem repetir uma igual que ainda está pendente. */
async function tarefa(trx: HelperDados, conta: number, contato: Linha, titulo: string) {
  const curto = titulo.slice(0, 200);
  const pendentes = await trx.varrerTudo('atividades', { filtros: { conta_id: conta, contato_id: contato.id, tipo: 'tarefa', status: 'pendente' }, maximo: 200 });
  if (pendentes.some((a) => a.titulo === curto)) return;
  await trx.criar('atividades', { tipo: 'tarefa', titulo: curto, contato_id: contato.id, responsavel_id: contato.responsavel_id, quando: new Date().toISOString(), status: 'pendente', criada_por_agente: false });
}

/** Linha do tempo do sistema; a mesma linha nos últimos 5 minutos (evento entregue de novo) não se repete. */
async function linhaDoTempo(trx: HelperDados, contatoId: number, tipo: string, resumo: string, dados: unknown, conta?: number) {
  if (conta) {
    const limite = new Date(Date.now() - 5 * 60_000).toISOString();
    const recentes = await trx.varrerTudo('linha_do_tempo', { filtros: { conta_id: conta, contato_id: contatoId, tipo, 'ocorrido_em[gte]': limite }, maximo: 50 });
    if (recentes.some((l) => l.resumo === resumo.slice(0, 300) && (iso(l.ocorrido_em) ?? '') >= limite)) return;
  }
  await trx.criar('linha_do_tempo', {
    tipo, alvo_tipo: 'contato', alvo_id: contatoId, contato_id: contatoId, autor_id: null, autor_papel: 'sistema',
    resumo: resumo.slice(0, 300), dados, ocorrido_em: new Date().toISOString(),
  });
}

/** Reação do cliente: grava no item, avisa na linha do tempo, "quero visitar" vira tarefa. */
export async function aoReceberReacao(evento: EventoConta, ctx: ContextoListener) {
  const conta = evento.conta_id;
  if (!conta || !ctx.dados?.comConta) return;
  const p = evento.payload;
  let entrada: Entrada | null = null;
  let pediuVisita: { contato_id: number; selecao_id: number; imovel_id: number } | null = null;
  let novas: number[] = [];
  await comContaRepetindo(ctx, conta, async (trx) => {
    entrada = null;
    pediuVisita = null;
    novas = [];
    const selecao = (await trx.varrerTudo('selecoes', { filtros: { conta_id: conta, id: p.selecao_id }, maximo: 1 }))[0];
    if (!selecao || !selecaoValida(selecao)) return;
    const imovel = (await trx.varrerTudo('imoveis', { filtros: { conta_id: conta, codigo: p.imovel_codigo }, maximo: 1 }))[0];
    const item = imovel ? (await trx.varrerTudo('selecao_itens', { filtros: { conta_id: conta, selecao_id: selecao.id, imovel_id: imovel.id }, maximo: 1 }))[0] : null;
    if (!item) return; // imóvel que não é desta seleção
    const contato = (await trx.varrerTudo('contatos', { filtros: { conta_id: conta, id: selecao.contato_id }, maximo: 1 }))[0];
    if (!contato) return;
    const agora = new Date().toISOString();
    if (item.reacao !== p.reacao || (p.comentario && p.comentario !== item.comentario)) {
      await trx.atualizar('selecao_itens', item.id, { reacao: p.reacao, reacao_em: agora, ...(p.comentario ? { comentario: p.comentario } : {}) });
      await linhaDoTempo(trx, contato.id, 'selecao.reacao', `${ROTULO_REACAO[p.reacao]} ${imovel.codigo}${p.comentario ? `: ${p.comentario}` : ''} (seleção "${selecao.titulo}")`, { selecao_id: selecao.id, imovel_codigo: imovel.codigo, reacao: p.reacao });
      // A reação (só quando muda) entra na conversa (P02) como aviso vindo do cliente: "Quero visitar · IM-0001".
      await registrarMensagem(trx, { conta, contato_id: Number(contato.id), direcao: 'entrada', autor_tipo: 'contato', canal: 'portal', tipo: 'sistema', conteudo: `${ROTULO_REACAO[p.reacao] ?? p.reacao}: ${imovel.codigo}${imovel.titulo ? ` · ${imovel.titulo}` : ''}${p.comentario ? ` — ${String(p.comentario).slice(0, 200)}` : ''}`, dados: { selecao_id: Number(selecao.id), imovel_id: Number(imovel.id), reacao: p.reacao } });
      // O aviso `visita_pedida` só quando a reação (ou o comentário) muda: reentrega e clique idêntico não publicam de novo.
      if (p.reacao === 'quero_visitar') pediuVisita = { contato_id: Number(contato.id), selecao_id: Number(selecao.id), imovel_id: Number(imovel.id) };
      // A reação que mudou é a entrada (B8): "quero visitar" vira `agendar` sugerido, preço vira decisão.
      const classificacao = classificarPorRegra({ evento: 'reacao_recebida', reacao: String(p.reacao) });
      const r = await gravarEnvelope(trx, conta, {
        chave: chaveDe('reacao_recebida', evento, `${item.id}:${p.reacao}:${agora}`), agente: 'app', canal: 'selecao', classificacao, nivel: 'regra',
        titulo: tituloDaAcao(classificacao.tipo_acao, `cliente da seleção (${imovel.codigo})`), remetente: { papel: 'cliente', contato_id: Number(contato.id) },
        evento_fonte: { tipo: 'reacao_recebida', id: evento.id ?? null }, refs: { contato_id: Number(contato.id), imovel_id: Number(imovel.id), selecao_id: Number(selecao.id) },
        entrada_ref: { tabela: 'selecao_itens', id: Number(item.id) },
      });
      if (r.nova) novas.push(Number(r.linha.id));
    }
    if (p.reacao === 'quero_visitar') await tarefa(trx, conta, contato, `Marcar visita: ${imovel.codigo}${imovel.titulo ? ` · ${imovel.titulo}` : ''}`);
    // "Conversar sobre o preço" (F3, 10.9.4): a tarefa avisa o corretor e, com o gatilho `reacao_preco`
    // ligado, o Negociador entra na negociação daquele imóvel (ou a abre, no negócio de compra dele).
    if (p.reacao === 'conversar_preco') {
      await tarefa(trx, conta, contato, `Conversar sobre o preço: ${imovel.codigo}${imovel.titulo ? ` · ${imovel.titulo}` : ''}`);
      entrada = await entrarPeloCliente(trx, ctx, conta, { gatilho: 'reacao_preco', contato, imovelId: Number(imovel.id) });
    }
    await trx.atualizar('contatos', contato.id, { ultimo_contato_em: agora });
    await reclassificar(trx, contato.id);
    await publicarSelecao(trx, conta, selecao);
    await sincronizarPortal(trx, conta, contato.id);
  });
  // Depois da gravação (o evento é aviso): "quero visitar" avisa o corretor pelo barramento (13.1).
  if (pediuVisita) await publicarDoSistema(ctx, Number(conta), 'visita_pedida', pediuVisita);
  await publicarEntradas(ctx, Number(conta), novas);
  await depoisDeEntrarNoListener(ctx, conta, entrada);
}

/**
 * Pendência marcada como feita pelo cliente: grava `feita_em`, registra na linha do tempo e
 * ressincroniza o portal (o item sai). Pendência de outro cliente, removida ou já feita: nada muda.
 */
async function tarefaFeita(trx: HelperDados, conta: number, contato: Linha, tarefaId: unknown) {
  const tid = idDe(tarefaId);
  if (!tid) return false;
  const t = (await trx.varrerTudo('tarefas_cliente', { filtros: { conta_id: conta, id: tid, contato_id: contato.id }, maximo: 1 }))[0];
  if (!t || t.feita_em) return false;
  // Ler e gravar num comando só (#80): duas entregas do mesmo aviso ao mesmo tempo não gravam a hora nem
  // a linha do tempo duas vezes; a que perde a corrida recebe `null` e para aqui.
  const feita = await trx.atualizarSe('tarefas_cliente', t.id, { feita_em: new Date().toISOString() }, { 'feita_em[nulo]': 'true', contato_id: contato.id });
  if (!feita) return false;
  await linhaDoTempo(trx, contato.id, 'portal.tarefa_feita', `Marcou como feito no portal: ${t.texto}`, { tarefa_id: t.id }, conta);
  return true;
}

const reaisPt = (c: number) => (c / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 2 });

/** Negociação em que o cliente não age pelo portal: encerrada, pausada ou com o acordo já com o proprietário. */
const clienteNaoAge = (n: Linha) => encerrada(n) || n.estado === 'aguardando_proprietario' || n.estado === 'pausada';

/**
 * Oferta e "aceitar condição" pelo portal (D5, M5b; 10.9.4 e 10.9.5). Tudo sob a trava da negociação,
 * conferindo que ela é deste cliente, nesta conta. O aceite do cliente NUNCA fecha o acordo: vira uma
 * oferta dele no mesmo valor e passagem ao corretor (`aguardando_corretor`), que é quem aceita (D-98) e
 * leva ao proprietário (D-15). A oferta nova entra na escada; se o Negociador conduz e o gatilho
 * "oferta registrada" está ligado, o motor do D2 roda depois do commit (com as 7 garantias); senão, a
 * negociação passa ao corretor. Entregue de novo, o mesmo evento não grava a segunda oferta. Com o imóvel já fora da
 * carteira (dado de antes de #493), nada vale: devolve `imovel_removido`, e o corretor recebe só o recado na conversa.
 */
async function aoPropostaDoPortal(conta: number, p: Linha, ctx: ContextoListener): Promise<'imovel_removido' | void> {
  const gravado = await ctx.dados!.comConta!(conta, async (trx) => {
    const contato = (await trx.varrerTudo('contatos', { filtros: { conta_id: conta, id: p.contato_id }, maximo: 1 }))[0];
    const nid = idDe(p.negociacao);
    if (!contato || !nid) return null;
    // Acesso do cliente revogado entre o envio e o processamento: nada é gravado (mesma leitura do sincronizarPortal).
    const acesso = (await trx.varrerTudo('acessos_cliente', { filtros: { conta_id: conta, contato_id: contato.id, 'revogado_em[nulo]': 'true' }, maximo: 1 }))[0];
    if (!acesso) return null;
    const viva = await trx.buscar('negociacoes', nid, { travar: true });
    // Negociação de outra conta (ou sem conta) ou de outro cliente: ignorada, como se não existisse.
    if (!viva || Number(viva.conta_id) !== conta || Number(viva.contato_id) !== Number(contato.id) || clienteNaoAge(viva)) return null;
    const propostas = await trx.varrerTudo('propostas', { filtros: { conta_id: conta, negociacao_id: nid }, ordenar: 'id', ordem: 'asc', maximo: 500 });
    if (await semImovel(trx, viva)) {
      const doVendedor = propostas.find((x) => Number(x.id) === Number(p.proposta) && x.direcao === 'vendedor');
      const tentou = p.tipo === 'proposta_aceite' ? `aceitar ${doVendedor ? `a proposta de ${reaisPt(Number(doVendedor.valor_c))}` : 'uma proposta'}` : `ofertar ${reaisPt(Number(p.valor_c))}`;
      // A mensagem gravada ressincroniza o portal, que deixa de oferecer a proposta; a marca a tira do chat do cliente.
      await registrarMensagem(trx, { conta, contato_id: Number(contato.id), direcao: 'entrada', autor_tipo: 'contato', canal: 'portal', tipo: 'texto', conteudo: `${AVISO_OFERTA_IMPLAUSIVEL} tentou ${tentou}; a proposta não foi registrada: o imóvel desta negociação foi removido.`, dados: { negociacao_id: nid, aviso: MARCA_AVISO_OFERTA } });
      return 'imovel_removido' as const;
    }
    const ultima = propostas[propostas.length - 1];
    let valor_c: number;
    let aceite: Linha | null = null;
    if (p.tipo === 'proposta_aceite') {
      aceite = propostas.find((x) => Number(x.id) === Number(p.proposta)) ?? null;
      // A mesma regra do portal: a proposta aceitável sobre a lista PÚBLICA (sem registro interno nem a do
      // proprietário), enviada e dentro da validade; o que já foi respondido não se aceita.
      const aceitavel = propostaAceitavel(negociacaoPublica(viva, propostas, null));
      if (!aceite || !aceitavel || aceitavel.ref !== Number(aceite.id)) return null;
      valor_c = Number(aceite.valor_c);
    } else {
      valor_c = Number(p.valor_c);
      // #194, segunda trava (sob a trava): mede pelo MESMO preço do webhook (o preço pedido público do
      // imóvel, `imoveis.preco_c`). Sem preço ("sob consulta") nenhuma das duas aplica a plausibilidade
      // (só o piso absoluto): o preço do mandato é sigiloso e nunca entra aqui. Oferta implausível não
      // grava rodada nem aciona o Negociador, e o corretor recebe um recado na conversa.
      const imovel = viva.imovel_id ? (await trx.varrerTudo('imoveis', { filtros: { conta_id: conta, id: viva.imovel_id }, maximo: 1 }))[0] : null;
      if (!ofertaPlausivel(valor_c, Number(imovel?.preco_c) || null)) {
        // Recado ao corretor, não fala do cliente: a marca `aviso` o tira do chat do portal (D-132); a P02 o
        // mostra como antes (o texto não muda).
        await registrarMensagem(trx, { conta, contato_id: Number(contato.id), direcao: 'entrada', autor_tipo: 'contato', canal: 'portal', tipo: 'texto', conteudo: `${AVISO_OFERTA_IMPLAUSIVEL} tentou ofertar ${reaisPt(valor_c)}; a oferta não foi registrada (valor fora do esperado).`, dados: { negociacao_id: nid, aviso: MARCA_AVISO_OFERTA } });
        return null;
      }
      // O mesmo evento entregue de novo: a oferta igual do portal já é a última.
      if (ultima && ultima.direcao === 'comprador' && ultima.canal === 'portal' && Number(ultima.valor_c) === valor_c) return null;
    }
    const r = await gravarPropostaTravada(trx, nid, {
      direcao: 'comprador',
      autor_tipo: 'cliente',
      autor_usuario_id: null,
      valor_c,
      condicoes: null,
      concessao: null,
      contrapartida: null,
      validade_ate: null,
      canal: 'portal',
      estado: 'enviada',
    });
    if ('recusa' in r) return null;
    const config = await configDaConta(trx, conta);
    const mandato = await mandatoVigente(trx, viva);
    const hoje = new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' });
    // O motor roda só numa oferta nova (o aceite é sempre passagem), com o Negociador ligado e conduzindo,
    // o gatilho "oferta registrada" ligado e mandato vigente.
    // B14: com o Negociador de fora ativo na conta, a oferta nova da negociação da IA vai para ele (o envelope
    // da oferta entra na fila dele, `envelopeDaPropostaDoPortal`): nem o motor do app, nem a tarefa de agora.
    const persona = !aceite && viva.conduzida_por === 'ia' && (await negociadorDeForaAtivo(trx, conta));
    const motor =
      !persona && !aceite && config.ligado && config.gatilhos.oferta_registrada !== false && viva.conduzida_por === 'ia' && !!mandato && String(mandato.validade).slice(0, 10) >= hoje;
    if (!motor && !persona) {
      await trx.atualizarSe('negociacoes', nid, { estado: 'aguardando_corretor' }, { estado: viva.estado });
      await tarefa(trx, conta, contato, aceite ? `Cliente aceitou a proposta de ${reaisPt(valor_c)}: confirme e leve ao proprietário` : `Responder a oferta do portal: ${reaisPt(valor_c)}`);
    }
    const resumo = aceite
      ? `Aceitou pelo portal a proposta de ${reaisPt(valor_c)} (${viva.codigo ?? 'negociação'}); o acordo depende de você e do proprietário`
      : `Ofereceu pelo portal ${reaisPt(valor_c)} (${viva.codigo ?? 'negociação'})`;
    await linhaDoTempo(trx, contato.id, aceite ? 'portal.proposta_aceite' : 'portal.proposta_nova', resumo, { negociacao_id: nid, proposta_id: r.proposta.id }, conta);
    await trx.atualizar('contatos', contato.id, { ultimo_contato_em: new Date().toISOString() });
    await sincronizarPortal(trx, conta, contato.id);
    return { nid, contatoId: Number(contato.id), proposta: r.proposta, aceite: !!aceite, motor, responsavel: Number(contato.responsavel_id) || null };
  });
  if (gravado === 'imovel_removido') return gravado;
  if (!gravado) return;
  const publicar = async (tipo: string, payload: Record<string, number | null>) => {
    try {
      await ctx.eventos.publicar(tipo, semSigilo(payload), { conta_id: conta });
    } catch (e) {
      console.warn(`[portal_corretor] evento ${tipo} não publicado: ${(e as Error).message}`);
    }
  };
  await publicar(gravado.aceite ? 'proposta_aceite_cliente' : 'proposta_recebida', { negociacao_id: gravado.nid, proposta_id: Number(gravado.proposta.id) });
  if (!gravado.motor) return;

  // O motor do D2, depois do commit e fora de transação para a chamada de IA, com a escrita na conta.
  const meio = await meioDoListener(ctx, conta, gravado.responsavel);
  let enviada = false;
  let sugestao = false;
  try {
    const r = await executarMotor(meio, gravado.nid, { mensagem_cliente: null, canal: 'portal' });
    if ('execucao' in r) {
      enviada = !!r.proposta;
      sugestao = !r.proposta && !r.passagem;
    }
  } catch (e) {
    console.warn(`[portal_corretor] Negociador não rodou na oferta do portal ${gravado.proposta.id}: ${(e as Error).message}`);
  }
  await ctx.dados!.comConta!(conta, async (trx) => {
    const viva = await trx.buscar('negociacoes', gravado.nid, { travar: true });
    const contato = (await trx.varrerTudo('contatos', { filtros: { conta_id: conta, id: gravado.contatoId }, maximo: 1 }))[0];
    if (!viva || !contato) return;
    // Só o envio automático responde ao cliente. Sugestão à espera de aprovação, passagem, IA fora ou
    // recusa: a oferta não fica sem dono — vai ao corretor, como sem o Negociador.
    // Sob a trava: se o corretor já respondeu no meio (proposta do vendedor depois da oferta gravada) ou o
    // estado já saiu do que o cliente alcança, nada regride.
    const propostas = await trx.varrerTudo('propostas', { filtros: { conta_id: conta, negociacao_id: gravado.nid }, ordenar: 'id', ordem: 'asc', maximo: 500 });
    const respondida = propostas.some((x) => x.direcao === 'vendedor' && Number(x.id) > Number(gravado.proposta.id));
    if (!enviada && !respondida && !clienteNaoAge(viva)) {
      await trx.atualizarSe('negociacoes', gravado.nid, { estado: 'aguardando_corretor' }, { estado: viva.estado });
      const valor = reaisPt(Number(gravado.proposta.valor_c));
      await tarefa(trx, conta, contato, sugestao ? `Aprovar a sugestão do Negociador para a oferta do portal: ${valor}` : `Responder a oferta do portal: ${valor}`);
    }
    await sincronizarPortal(trx, conta, contato.id);
  });
}

/**
 * "Último acesso" do portal (P04, direita): toda ação do cliente pelo portal marca `ultimo_acesso_em` no
 * acesso ativo dele. O `wh` não grava em tabela segregada (wh.md), então é o listener, na conta, que
 * marca; a abertura da página sem ação não conta (o portal público não escreve nada). Falha aqui não
 * impede a ação do cliente de entrar.
 */
async function marcarAcessoDoPortal(ctx: ContextoListener, conta: number, contatoId: number | null) {
  if (!contatoId || !ctx.dados?.comConta) return;
  try {
    await ctx.dados.comConta(conta, async (trx) => {
      const acesso = (await trx.varrerTudo('acessos_cliente', { filtros: { conta_id: conta, contato_id: contatoId, 'revogado_em[nulo]': 'true' }, maximo: 1 }))[0];
      if (acesso) await trx.atualizar('acessos_cliente', acesso.id, { ultimo_acesso_em: new Date().toISOString() });
    });
  } catch (e) {
    console.warn(`[portal_corretor] último acesso do portal do contato ${contatoId} não marcado: ${(e as Error).message}`);
  }
}

/** Mensagem, pedido de remarcar ou pendência feita vindo do portal: linha do tempo (e tarefa para o corretor). */
export async function aoReceberAcaoCliente(evento: EventoConta, ctx: ContextoListener) {
  const conta = evento.conta_id;
  if (!conta || !ctx.dados?.comConta) return;
  const p = evento.payload;
  await marcarAcessoDoPortal(ctx, conta, idDe(p.contato_id));
  if (p.tipo === 'proposta_nova' || p.tipo === 'proposta_aceite') {
    if ((await aoPropostaDoPortal(conta, p, ctx)) === 'imovel_removido') return;
    return envelopeDaPropostaDoPortal(evento, ctx, conta);
  }
  let entrada: Entrada | null = null;
  let motor: { nid: number; responsavel: number | null } | null = null;
  let naConversa: Awaited<ReturnType<typeof registrarMensagem>> | null = null;
  let novas: number[] = [];
  await comContaRepetindo(ctx, conta, async (trx) => {
    entrada = null;
    motor = null;
    naConversa = null;
    novas = [];
    const contato = (await trx.varrerTudo('contatos', { filtros: { conta_id: conta, id: p.contato_id }, maximo: 1 }))[0];
    if (!contato) return;
    // O envelope desta ação (B8), gravado na mesma transação do que o app já fazia.
    const envelope = async (regra: EntradaRegra, refs: Record<string, number | null>, entradaRef: { tabela: string; id: number } | null, sufixo: string) => {
      const classificacao = classificarPorRegra(regra);
      const r = await gravarEnvelope(trx, conta, {
        chave: chaveDe('acao_cliente_recebida', evento, `${contato.id}:${p.tipo}:${sufixo}`), agente: 'app', canal: 'portal_cliente', classificacao, nivel: 'regra',
        titulo: tituloDaAcao(classificacao.tipo_acao, 'cliente do portal'), remetente: { papel: 'cliente', contato_id: Number(contato.id) },
        evento_fonte: { tipo: 'acao_cliente_recebida', id: evento.id ?? null }, refs: { contato_id: Number(contato.id), ...refs }, entrada_ref: entradaRef,
      });
      if (r.nova) novas.push(Number(r.linha.id));
    };
    if (p.tipo === 'tarefa_feita') {
      if (!(await tarefaFeita(trx, conta, contato, p.tarefa))) return;
      await envelope({ evento: 'acao_cliente_recebida', tipo: 'tarefa_feita' }, { tarefa_cliente_id: idDe(p.tarefa) }, { tabela: 'tarefas_cliente', id: idDe(p.tarefa)! }, String(idDe(p.tarefa)));
      await trx.atualizar('contatos', contato.id, { ultimo_contato_em: new Date().toISOString() });
      await reclassificar(trx, contato.id);
      await sincronizarPortal(trx, conta, contato.id);
      return;
    }
    if (p.tipo === 'mensagem') {
      // A negociação citada só vale se for desta conta e deste cliente (#498): resolvida aqui, uma vez, para
      // a mensagem, o Negociador e o envelope. A de outro fica de fora e a mensagem segue sem referência.
      const citada = idDe(p.negociacao);
      const negociacaoId = citada && (await trx.varrerTudo('negociacoes', { filtros: { conta_id: conta, id: citada, contato_id: contato.id }, maximo: 1 }))[0] ? citada : null;
      await linhaDoTempo(trx, contato.id, 'portal.mensagem', `Mensagem pelo portal: ${String(p.texto ?? '').slice(0, 250)}`, { texto: p.texto }, conta);
      await tarefa(trx, conta, contato, 'Responder a mensagem do portal');
      // A mensagem entra na conversa do cliente (P02, D-116): de entrada, pelo portal.
      naConversa = await registrarMensagem(trx, { conta, contato_id: Number(contato.id), direcao: 'entrada', autor_tipo: 'contato', canal: 'portal', tipo: 'texto', conteudo: String(p.texto ?? ''), dados: negociacaoId ? { negociacao_id: negociacaoId } : null });
      // Pedido de desconto ou fala de preço (F3, 10.9.4, gatilho `pedido_desconto`): o Negociador entra na
      // negociação (a da seção de onde a mensagem saiu, ou a única do cliente) e, conduzindo com mandato
      // vigente, prepara a resposta pelo motor do D2. A tarefa acima continua: a mensagem é do corretor.
      // O aviso de oferta implausível (#194) não aciona o Negociador: é só um recado ao corretor.
      // Quem indicou uma negociação que não é dele fica só com a tarefa: o Negociador não escolhe outra.
      if ((!citada || negociacaoId) && falaDePreco(String(p.texto ?? '')) && !String(p.texto ?? '').startsWith(AVISO_OFERTA_IMPLAUSIVEL)) {
        entrada = await entrarPeloCliente(trx, ctx, conta, { gatilho: 'pedido_desconto', contato, negociacaoId });
        if (entrada?.nova) await sincronizarPortal(trx, conta, contato.id);
        motor = entrada && (await motorNaMensagem(trx, conta, entrada.negociacao, String(p.texto))) ? { nid: Number(entrada.negociacao.id), responsavel: Number(contato.responsavel_id) || null } : null;
      }
      // Só o ponteiro para a mensagem gravada; o texto do cliente não entra no envelope (§ 4.2).
      const gravada = naConversa as Awaited<ReturnType<typeof registrarMensagem>> | null;
      const ent = entrada as Entrada | null;
      const preco = falaDePreco(String(p.texto ?? '')) && !String(p.texto ?? '').startsWith(AVISO_OFERTA_IMPLAUSIVEL);
      await envelope(
        { evento: 'acao_cliente_recebida', tipo: 'mensagem', fala_de_preco: preco, negociador_ligado: !!ent },
        { negociacao_id: ent ? Number(ent.negociacao.id) : negociacaoId },
        gravada ? { tabela: 'mensagens', id: Number(gravada.mensagem.id) } : null,
        gravada ? `m${gravada.mensagem.id}` : String(Date.now()),
      );
    } else {
      const visita = (await trx.varrerTudo('atividades', { filtros: { conta_id: conta, id: p.visita, contato_id: contato.id, tipo: 'visita' }, maximo: 1 }))[0];
      if (!visita) return; // visita que não é deste cliente
      const quando = iso(visita.quando);
      const dia = quando ? new Date(quando).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', dateStyle: 'short', timeStyle: 'short' }) : '';
      await linhaDoTempo(trx, contato.id, 'portal.remarcar', `Pediu para remarcar a visita de ${dia}${p.texto ? `: ${String(p.texto).slice(0, 200)}` : ''}`, { atividade_id: visita.id, texto: p.texto ?? null }, conta);
      await tarefa(trx, conta, contato, `Remarcar visita: ${visita.titulo}`);
      await envelope({ evento: 'acao_cliente_recebida', tipo: 'remarcar' }, { atividade_id: Number(visita.id) }, { tabela: 'atividades', id: Number(visita.id) }, `v${visita.id}:${Date.now()}`);
    }
    await trx.atualizar('contatos', contato.id, { ultimo_contato_em: new Date().toISOString() });
    await reclassificar(trx, contato.id);
  });
  const gravada = naConversa as Awaited<ReturnType<typeof registrarMensagem>> | null;
  // Em contexto sem usuário a conta é obrigatória e explícita no 3º argumento (barramento.md § Eventos
  // segregados por conta); a reentrega do mesmo evento não publica de novo.
  if (gravada && !gravada.repetida) {
    try {
      await ctx.eventos?.publicar('mensagem_recebida', payloadDaMensagem(gravada), { conta_id: conta });
    } catch (e) {
      console.warn('[portal_corretor] evento mensagem_recebida não publicado:', (e as Error).message);
    }
  }
  await publicarEntradas(ctx, conta, novas);
  await depoisDeEntrarNoListener(ctx, conta, entrada);
  const m = motor as { nid: number; responsavel: number | null } | null;
  if (m) {
    await rodarMotorNaMensagem(ctx, conta, m.nid, m.responsavel, String(p.texto));
    await ctx.dados!.comConta!(conta, (trx) => sincronizarPortal(trx, conta, Number(p.contato_id)));
  }
}

/**
 * Envelope da oferta ou do aceite pelo portal (B8): só registra a entrada; não manda nada ao cliente. É
 * gravado numa transação à parte, depois de `aoPropostaDoPortal`, que segue igual: com o Negociador ligado,
 * o motor ainda responde a oferta dentro do mandato antes deste registro. O aceite final é do corretor.
 * Só ids: o valor da oferta fica na proposta, e nada do mandato entra aqui.
 */
async function envelopeDaPropostaDoPortal(evento: EventoConta, ctx: ContextoListener, conta: number) {
  const p = evento.payload;
  const contatoId = idDe(p.contato_id);
  const nid = idDe(p.negociacao);
  if (!contatoId || !nid || !ctx.dados?.comConta) return;
  let novas: number[] = [];
  await comContaRepetindo(ctx, conta, async (trx) => {
    novas = [];
    const n = (await trx.varrerTudo('negociacoes', { filtros: { conta_id: conta, id: nid, contato_id: contatoId }, maximo: 1 }))[0];
    if (!n) return;
    const classificacao = classificarPorRegra({ evento: 'acao_cliente_recebida', tipo: p.tipo === 'proposta_aceite' ? 'proposta_aceite' : 'proposta_nova' });
    const r = await gravarEnvelope(trx, conta, {
      chave: chaveDe('acao_cliente_recebida', evento, `${contatoId}:${p.tipo}:${nid}:${idDe(p.proposta) ?? Date.now()}`), agente: 'app', canal: 'portal_cliente', classificacao, nivel: 'regra',
      titulo: tituloDaAcao(classificacao.tipo_acao, 'cliente do portal'), remetente: { papel: 'cliente', contato_id: contatoId },
      evento_fonte: { tipo: 'acao_cliente_recebida', id: evento.id ?? null }, refs: { contato_id: contatoId, negociacao_id: nid, negocio_id: Number(n.negocio_id) || null },
      entrada_ref: { tabela: 'negociacoes', id: nid },
    });
    if (r.nova) novas.push(Number(r.linha.id));
  });
  await publicarEntradas(ctx, conta, novas);
}

export const reagir = {
  lead_recebido: aoReceberLead,
  link_clicado: aoClicarLink,
  pagina_sinal: aoSinalPagina,
  atendente_respondeu: aoAtendenteResponder,
  reacao_recebida: aoReceberReacao,
  acao_cliente_recebida: aoReceberAcaoCliente,
  publicacao_programada: aoPublicacaoProgramada,
  lembrete_visita: aoLembreteVisita,
  // Regra pronta "Pós-venda" (#284): o evento da própria app vira a tarefa de pedir indicação.
  negocio_ganho: aoNegocioGanho,
  // Renova os links das fotos das páginas públicas (fotos-publicas.ts), a cada 6 h.
  fotos_publicas_renovar: aoRenovarFotos,
  // Agente parado (B12): 10 min depois de a entrada passar a esperar um agente, a regra por código a trata.
  agente_parado: aoAgenteParado,
};
