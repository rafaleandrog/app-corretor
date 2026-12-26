import '@urbiverso/sdk/express';
import { Router, type Request, type Response } from 'express';
import type { HelperDados } from '@urbiverso/sdk';
import { normalizarTermo } from '../comum/busca';
import { recusaDeDataNaUrl } from '../comum/data';
import { fusoUtilizavel } from '../comum/fuso';
import {
  CANAIS,
  conferirLimiteAbertas,
  ETAPAS_PADRAO,
  MARCO_ETAPA_NOVA,
  PIPELINE_COM_LIMITE,
  instanteDaUrl,
  limiteParado,
  MOTIVOS_PERDA,
  PIPELINES,
  comissaoValorC,
  reaisDaComissao,
  resolverComissao,
  validarAtividade,
  validarContato,
  validarEtapas,
  type Pipeline,
} from '../comum/crm';
import { gerarCsv, LIMITE_LINHAS_IMPORTACAO } from '../comum/csv';
import { assincrono, erro, guardarCorretor, id, MENSAGEM_VARIAS_CONTAS, negociacaoAbertaImpede, primeiro } from './acesso';
import { classificarManual, etapasPorId, playbookDaConta, prepararFunil, proximaAbordagem, reclassificar } from './inteligencia';
import { encerrarAcessosDoCliente, revogarIngressosDoCliente, tentarPortal, type IngressoDoCliente } from './portal';
import { contatoDaAcao, contatosRemovidos, listarSemRemovidos } from './removidos';
import { ENCERRADOS } from '../comum/negociacao';
import { ESTADOS_FILTRO, ESTADOS_LEAD, estadoDoLead, iso, MARCO_PADRAO, type EstadoLead, type NegocioDoEstado } from '../comum/funil';
import { entrarPelaEtapaProposta } from './negociador-entrada';
import { marcoMaisAvancado } from '../comum/numeros';
import { programarLembreteVisita } from './lembretes';
import { payloadDaMensagem, registrarMensagem } from './conversas';
import { linkWhatsapp } from '../comum/pagina';
import { prepararDocumentos } from './documentos';

const marcoDe = (e: Record<string, any> | null | undefined): string | null => (e ? (e.marco ?? MARCO_PADRAO[e.nome] ?? null) : null);

/** O negócio com a comissão prevista em centavos (#282): o valor informado ou a conta do percentual. */
export const comPrevista = <T extends Record<string, any>>(n: T): T & { comissao_prevista_c: number | null } => ({
  ...n,
  comissao_prevista_c: comissaoValorC(n.valor_estimado_c, n.comissao_pct, n.comissao_valor_c),
});

// CRM do corretor (bloco 2): contatos, negócios, atividades e etapas do funil. Todas as tabelas
// são segregadas por conta; no MVP cada conta tem um corretor, que é o responsável de tudo.
export const crmRotas: Router = Router();

// As guardas valem só nos prefixos do CRM: o router é montado na raiz junto com os outros.
guardarCorretor(crmRotas, ['/contatos', '/negocios', '/atividades', '/funil', '/visitas']);

// Teto do `varrerTudo` com `distinto` sem corte, como no #246 (`funil.ts`): o resultado já é uma linha por contato da página (≤ 50).
const SEM_TETO_DISTINTO = Number.MAX_SAFE_INTEGER;
const POR_PAGINA = 50;
const LIMITE_IMPORTACAO = LIMITE_LINHAS_IMPORTACAO;
/** Linhas aceitas na prévia da importação (`simular`): a tela manda 10. */
const LIMITE_PREVIA = 50;
const eu = (req: Request) => req.contexto!.usuario.id;
import { publicarEvento } from './eventos';
import { marcarPrimeiroContato } from './primeiro-contato';
const agora = () => new Date().toISOString();
const violouUnico = (e: unknown) => (e as { code?: string })?.code === '23505';

/** Uma linha na linha do tempo do contato: o histórico do app (o barramento é efêmero). */
export async function registrar(
  dados: HelperDados,
  req: Request,
  evento: { tipo: string; alvo_tipo: 'contato' | 'negocio' | 'atividade'; alvo_id: number; contato_id: number | null; resumo: string; dados?: unknown },
) {
  // O resumo da linha do tempo cabe em 300; texto maior (nota, abordagem) vai inteiro em `dados.texto`,
  // que a ficha mostra no lugar do resumo, em vez de ser cortado em silêncio (#233).
  const longo = evento.resumo.length > 300;
  const extra = evento.dados && typeof evento.dados === 'object' && !Array.isArray(evento.dados) ? (evento.dados as Record<string, unknown>) : null;
  await dados.criar('linha_do_tempo', {
    ...evento,
    ...(longo ? { dados: { ...(extra ?? {}), texto: evento.resumo.slice(0, 5000) } } : {}),
    resumo: longo ? `${evento.resumo.slice(0, 299)}…` : evento.resumo,
    autor_id: eu(req),
    autor_papel: 'corretor',
    ocorrido_em: agora(),
  });
}

/** A origem (canal + campanha) é reaproveitada: uma linha por par na conta. */
export async function origem(dados: HelperDados, canal: unknown, campanha: unknown): Promise<number | null> {
  const c = typeof canal === 'string' && (CANAIS as readonly string[]).includes(canal) ? canal : null;
  if (!c) return null;
  const camp = typeof campanha === 'string' && campanha.trim() ? campanha.trim().slice(0, 200) : null;
  // Igualdade em texto livre fatia o valor na vírgula (banco-de-dados.md): busca por `[busca]`,
  // que não fatia, e confere a igualdade exata aqui.
  const achar = async () => {
    const r = await dados.listar('origens', {
      filtros: camp ? { canal: c, 'campanha[busca]': camp } : { canal: c, 'campanha[nulo]': 'true' },
      por_pagina: 200,
    });
    return r.dados.find((o) => (o.campanha ?? null) === camp) ?? null;
  };
  const atual = await achar();
  if (atual) return atual.id;
  try {
    return (await dados.criar('origens', { canal: c, campanha: camp })).id;
  } catch (e) {
    if (!violouUnico(e)) throw e;
    return (await achar())?.id ?? null;
  }
}

/**
 * Etapas da conta, só leitura. Conta ainda sem etapas devolve lista vazia; quem precisa delas para gravar
 * chama `prepararFunil` antes. `GET /funil/etapas` prepara a conta na primeira leitura (#340); as demais
 * leituras não gravam, e a tela pede `POST /funil/preparar` quando a resposta traz `preparar: true`.
 */
export async function etapasDaConta(dados: HelperDados, pipeline?: Pipeline) {
  const linhas = await dados.varrerTudo('etapas_funil', { ordenar: 'ordem', ordem: 'asc', maximo: 5000 });
  return linhas.filter((e) => !pipeline || e.pipeline === pipeline);
}

/**
 * Canal e campanha do contato pela `origem_id` (issue #186): o framework junta `origem_canal` e
 * `origem_campanha` pelo `campos_incluir` nas listas; a ficha e a exportação garantem os dois mesmo
 * quando a leitura vem sem a junção, como faz `negociosParaNumeros`.
 */
async function origensPorId(dados: HelperDados): Promise<Map<number, Record<string, any>>> {
  return new Map((await dados.varrerTudo('origens', { maximo: 5000 })).map((o) => [Number(o.id), o]));
}
const origemDe = (c: Record<string, any>, origens: Map<number, Record<string, any>>) => {
  const o = c.origem_id ? origens.get(Number(c.origem_id)) : undefined;
  return { canal: c.origem_canal ?? o?.canal ?? null, campanha: c.origem_campanha ?? o?.campanha ?? null };
};

/**
 * Estado do lead de cada contato (#281), derivado dos negócios (`estadoDoLead`); nunca gravado. `filtroNeg`
 * limita a leitura (os contatos da página); vazio lê os negócios da conta, para o filtro e a contagem.
 */
async function estadosDosContatos(dados: HelperDados, etapas: Map<number, any>, filtroNeg: Record<string, unknown>): Promise<Map<number, EstadoLead>> {
  const negocios = await dados.varrerTudo('negocios', { filtros: filtroNeg });
  const porContato = new Map<number, NegocioDoEstado[]>();
  for (const n of negocios) {
    const c = Number(n.contato_id);
    if (!c) continue;
    porContato.set(c, [...(porContato.get(c) ?? []), n as NegocioDoEstado]);
  }
  return new Map([...porContato].map(([c, lista]) => [c, estadoDoLead(lista, etapas)]));
}

// ---------- Contatos ----------

/** Contagem por estado para os chips da Lista (P04-Cliente-estados). */
const contagemDeEstados = (mapa: Map<number, EstadoLead>) => {
  const n = Object.fromEntries(ESTADOS_FILTRO.map((e) => [e, 0])) as Record<string, number>;
  for (const e of mapa.values()) if (e in n) n[e]++;
  return n;
};

crmRotas.get(
  '/contatos',
  assincrono(async (req, res) => {
    const filtros: Record<string, unknown> = {};
    const estadoPedido = req.query.estado;
    if (estadoPedido !== undefined && estadoPedido !== '' && !(typeof estadoPedido === 'string' && (ESTADOS_LEAD as readonly string[]).includes(estadoPedido))) {
      return erro(res, 422, 'DADOS_INVALIDOS', `Estado inválido. Use um destes: ${ESTADOS_LEAD.join(', ')}.`);
    }
    const estado = (estadoPedido || '') as EstadoLead | '';
    const dataRuim = recusaDeDataNaUrl(req.query, ['criado_em[gte]', 'proximo_passo_em[lt]', 'temperatura_desde', 'perdido_desde']);
    if (dataRuim) return erro(res, 422, 'DADOS_INVALIDOS', dataRuim, [dataRuim]);
    const papel = typeof req.query.papel === 'string' ? req.query.papel : '';
    if (papel) filtros['papeis[busca]'] = papel;
    if (typeof req.query.temperatura === 'string' && ['frio', 'morno', 'quente'].includes(req.query.temperatura)) {
      filtros.temperatura = req.query.temperatura;
    }
    const parado = limiteParado(req.query.parado_dias);
    if (parado) filtros['ultimo_contato_em[lt]'] = parado;
    // Filtros prontos (spec 15.8): "Novos" e "Retorno vencido" chegam como data; inválida, ignorada.
    const desde = instanteDaUrl(req.query['criado_em[gte]']);
    if (desde) filtros['criado_em[gte]'] = desde;
    const retorno = instanteDaUrl(req.query['proximo_passo_em[lt]']);
    if (retorno) filtros['proximo_passo_em[lt]'] = retorno;
    // "Esfriou desde" (M8, #297): só quem teve a temperatura mudada a partir do instante. Com
    // `temperatura=frio`, responde "quem esfriou desde X" ao agente pelo MCP. Inválido, ignorado.
    const temperaturaDesde = instanteDaUrl(req.query.temperatura_desde);
    if (temperaturaDesde) filtros['temperatura_em[gte]'] = temperaturaDesde;
    // Origem é do contato pela referência: os ids das origens daquele canal na conta.
    const canal = typeof req.query.origem === 'string' ? req.query.origem : '';
    if ((CANAIS as readonly string[]).includes(canal)) {
      const origens = await req.dados!.varrerTudo('origens', { filtros: { canal }, maximo: 5000 });
      if (!origens.length) return res.json({ dados: [], total: 0 });
      filtros.origem_id = origens.map((o) => o.id).join(',');
    }
    // "Ver os N clientes" de Números (P10): quem teve negócio de compra perdido por este motivo desde a
    // data (e, com o filtro de origem de Números, vindo daquele canal). Motivo fora do catálogo é ignorado.
    const perdido = typeof req.query.perdido_motivo === 'string' && (MOTIVOS_PERDA as readonly string[]).includes(req.query.perdido_motivo) ? req.query.perdido_motivo : '';
    if (perdido) {
      const fNeg: Record<string, unknown> = { pipeline: 'compra', motivo_perda: perdido };
      const perdidoDesde = instanteDaUrl(req.query.perdido_desde);
      if (perdidoDesde) fNeg['perdido_em[gte]'] = perdidoDesde;
      const canalPerda = typeof req.query.perdido_origem === 'string' && (CANAIS as readonly string[]).includes(req.query.perdido_origem) ? req.query.perdido_origem : '';
      if (canalPerda) {
        const origens = await req.dados!.varrerTudo('origens', { filtros: { canal: canalPerda }, maximo: 5000 });
        if (!origens.length) return res.json({ dados: [], total: 0 });
        fNeg.origem_id = origens.map((o) => o.id).join(',');
      }
      const negocios = await req.dados!.varrerTudo('negocios', { filtros: fNeg, maximo: 20000 });
      const ids = [...new Set(negocios.filter((n) => n.perdido_em).map((n) => n.contato_id).filter(Boolean))];
      if (!ids.length) return res.json({ dados: [], total: 0 });
      filtros.id = ids.join(',');
    }
    const busca = typeof req.query.busca === 'string' ? req.query.busca.trim().slice(0, 100) : '';
    const pagina = Math.min(Math.max(Math.trunc(Number(req.query.pagina)) || 1, 1), 1000);
    // Estado do lead (#281): o filtro e a contagem dos chips leem os negócios da conta; as outras páginas, só os da página.
    const etapas = await etapasPorId(req.dados!);
    const contaInteira = estado || pagina === 1 ? await estadosDosContatos(req.dados!, etapas, {}) : null;
    if (estado) {
      let ids: number[];
      if (estado === 'sem_negocio') {
        const todos = await req.dados!.varrerTudo('contatos', { filtros });
        ids = todos.map((c) => Number(c.id)).filter((c) => !contaInteira!.has(c));
      } else {
        const ja = filtros.id ? new Set(String(filtros.id).split(',').map(Number)) : null;
        ids = [...contaInteira!].filter(([c, e]) => e === estado && (!ja || ja.has(c))).map(([c]) => c);
      }
      if (!ids.length) return res.json({ dados: [], total: 0, ...(pagina === 1 ? { estados: contagemDeEstados(contaInteira!) } : {}) });
      filtros.id = ids.join(',');
    }
    // Telefone como a tela o mostra (#494): `busca_ou` leva um termo só, então os dígitos vão à coluna de telefone e o
    // texto (sem o "+" inicial) a nome e e-mail. Só se algo casar por nome ou e-mail os ids dos dois lados se somam;
    // senão a própria listagem busca no telefone, sem varrer os contatos que casam por ele.
    const telefone = normalizarTermo(busca)?.telefone;
    const texto = busca.replace(/^\+/, '');
    let busca_ou = busca ? { colunas: ['nome', 'email', 'telefone'], termo: texto } : undefined;
    if (telefone) {
      const porTexto = await req.dados!.varrerTudo('contatos', { filtros, busca_ou: { colunas: ['nome', 'email'], termo: texto } });
      busca_ou = { colunas: ['telefone'], termo: telefone };
      if (porTexto.length) {
        const porTelefone = await req.dados!.varrerTudo('contatos', { filtros, busca_ou });
        filtros.id = [...new Set([...porTelefone, ...porTexto].map((c) => Number(c.id)))].join(',');
        busca_ou = undefined;
      }
    }
    const r = await req.dados!.listar('contatos', {
      filtros,
      busca_ou,
      ordenar: 'nome',
      ordem: 'asc',
      pagina,
      por_pagina: POR_PAGINA,
    });
    // A etapa do negócio em andamento de cada contato da página (P04: lista com etapa, origem e temperatura).
    const ids = r.dados.map((c) => c.id);
    const idsAbertas = [...etapas.values()].filter((e) => e.tipo === 'aberta').map((e) => e.id);
    // Só negócios em etapa aberta, um por contato (o de `etapa_desde` mais recente), sem página única que esconda um contato
    // atrás de outro (mesma leitura do #246 em `funil.ts`).
    const negocios = ids.length && idsAbertas.length
      ? await req.dados!.varrerTudo('negocios', { filtros: { contato_id: ids.join(','), etapa_id: idsAbertas.join(',') }, distinto: 'contato_id', ordenar: 'etapa_desde', ordem: 'desc', maximo: SEM_TETO_DISTINTO })
      : [];
    const etapaDe = new Map<number, string>();
    for (const n of negocios) {
      const e = etapas.get(n.etapa_id);
      if (e?.tipo === 'aberta' && !etapaDe.has(Number(n.contato_id))) etapaDe.set(Number(n.contato_id), String(e.nome));
    }
    const estados = contaInteira ?? (ids.length ? await estadosDosContatos(req.dados!, etapas, { contato_id: ids.join(',') }) : new Map<number, EstadoLead>());
    res.json({
      ...r,
      dados: r.dados.map((c) => ({ ...c, etapa_nome: etapaDe.get(Number(c.id)) ?? null, estado: estados.get(Number(c.id)) ?? 'sem_negocio' })),
      // Quantos contatos em cada estado, na conta inteira (os chips da Lista); só na primeira página.
      ...(pagina === 1 && contaInteira ? { estados: contagemDeEstados(contaInteira) } : {}),
    });
  }),
);

/**
 * Registra o consentimento confirmado pelo corretor (linha em `consentimentos`, `contatos.consentimento_em` e a linha do
 * tempo). Usada pela rota própria e pelo cadastro manual de cliente; devolve o `aceito_em`.
 */
export async function gravarConsentimento(dados: HelperDados, req: Request, contatoId: number, canal: string): Promise<string> {
  const aceito_em = agora();
  await dados.criar('consentimentos', { contato_id: contatoId, texto_versao: 'v1', canal, declarado: false, registrado_por_id: eu(req), aceito_em });
  await dados.atualizar('contatos', contatoId, { consentimento_em: aceito_em });
  await registrar(dados, req, { tipo: 'consentimento.registrado', alvo_tipo: 'contato', alvo_id: contatoId, contato_id: contatoId, resumo: `Consentimento registrado (${canal})` });
  return aceito_em;
}

crmRotas.post(
  '/contatos',
  assincrono(async (req, res) => {
    const v = validarContato(req.body ?? {});
    if (!v.ok) return erro(res, 422, 'DADOS_INVALIDOS', 'Confira o contato.', v.erros);
    const dados = req.dados!;
    // Telefone repetido na mesma conta é recusado (spec 6.2), com o id do contato que já tem o número.
    if (v.dados.telefone) {
      const existente = await primeiro(dados, 'contatos', { telefone: v.dados.telefone });
      if (existente) return erro(res, 409, 'DUPLICATA', `Já existe um contato com este telefone: ${existente.nome}.`, [String(existente.id)]);
    }
    const consentimentoPedido = req.body?.consentimento;
    // Ausente vale falso; fora isso, só booleano (null também é recusado, #283).
    if (consentimentoPedido !== undefined && typeof consentimentoPedido !== 'boolean') {
      return erro(res, 422, 'DADOS_INVALIDOS', 'Confira o contato.', ['O campo consentimento deve ser verdadeiro ou falso.']);
    }
    const origem_id = await origem(dados, req.body?.origem_canal ?? 'outro', req.body?.origem_campanha);
    let contato;
    try {
      // Contato e consentimento na mesma transação: ou entram os dois, ou nenhum (#283).
      contato = await dados.transaction(async (trx) => {
        const criado = await trx.criar('contatos', { ...v.dados, responsavel_id: eu(req), origem_id, ultimo_contato_em: agora() });
        if (consentimentoPedido === true) await gravarConsentimento(trx, req, Number(criado.id), 'cadastro_manual');
        return criado;
      });
    } catch (e) {
      // Outro cadastro com o mesmo telefone entrou entre a conferência e a gravação.
      if (violouUnico(e)) return erro(res, 409, 'DUPLICATA', 'Já existe um contato com este telefone.');
      throw e;
    }
    await registrar(dados, req, { tipo: 'contato.criado', alvo_tipo: 'contato', alvo_id: contato.id, contato_id: contato.id, resumo: 'Contato cadastrado' });
    if (!v.dados.temperatura) await reclassificar(dados, contato.id);
    else await classificarManual(dados, contato.id, v.dados.temperatura as 'frio' | 'morno' | 'quente', null);
    res.status(201).json((await dados.buscar('contatos', contato.id)) ?? contato);
  }),
);

crmRotas.get(
  '/contatos/exportar',
  assincrono(async (req, res) => {
    const dados = req.dados!;
    const [linhas, origens] = await Promise.all([dados.varrerTudo('contatos', { ordenar: 'nome', ordem: 'asc', maximo: 50000 }), origensPorId(dados)]);
    const csv = gerarCsv(
      ['Nome', 'Telefone', 'E-mail', 'Papéis', 'Temperatura', 'Origem', 'Campanha', 'Próximo passo', 'Próximo passo em', 'Cadastrado em'],
      linhas.map((c) => [
        c.nome, c.telefone, c.email, c.papeis, c.temperatura, origemDe(c, origens).canal, origemDe(c, origens).campanha,
        c.proximo_passo, c.proximo_passo_em ? new Date(c.proximo_passo_em).toLocaleString('pt-BR', { timeZone: req.contexto?.fuso }) : '',
        new Date(c.criado_em).toLocaleDateString('pt-BR', { timeZone: req.contexto?.fuso }),
      ]),
    );
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="contatos.csv"');
    res.send(csv);
  }),
);

crmRotas.post(
  '/contatos/importar',
  assincrono(async (req, res) => {
    const linhas = Array.isArray(req.body?.linhas) ? (req.body.linhas as Record<string, unknown>[]) : [];
    const modo = ['pular', 'atualizar_vazios', 'sobrescrever'].includes(req.body?.modo) ? req.body.modo : 'pular';
    if (!linhas.length) return erro(res, 422, 'DADOS_INVALIDOS', 'Nenhuma linha para importar.');
    if (linhas.length > LIMITE_IMPORTACAO) return erro(res, 422, 'DADOS_INVALIDOS', `Importe no máximo ${LIMITE_IMPORTACAO} linhas por vez.`);
    const dados = req.dados!;
    // Número da primeira linha do envio na planilha (a 1 é o cabeçalho): a tela manda em lotes (#40) e o
    // relatório de cada lote sai com o número da linha do arquivo original.
    const primeiraLinha = Number.isInteger(req.body?.primeira_linha) && req.body.primeira_linha >= 2 && req.body.primeira_linha <= 1_000_000 ? (req.body.primeira_linha as number) : 2;
    // Prévia (P14): o que aconteceria em cada linha, sem gravar nada. A mesma validação e a mesma
    // busca de repetidos da importação; um repetido dentro da própria planilha conta como "já existe".
    if (req.body?.simular === true) {
      // A prévia é uma amostra (a tela manda as 10 primeiras): cada linha custa até duas leituras.
      if (linhas.length > LIMITE_PREVIA) return erro(res, 422, 'DADOS_INVALIDOS', `A prévia mostra no máximo ${LIMITE_PREVIA} linhas por vez.`);
      const vistos = new Set<string>();
      const previa = [];
      for (const [i, bruta] of linhas.entries()) {
        const linha = i + primeiraLinha;
        const v = validarContato(bruta ?? {});
        if (!v.ok) {
          previa.push({ linha, acao: 'ignorada', motivo: v.erros.join(' ') });
          continue;
        }
        const chaves = [v.dados.telefone && `t:${v.dados.telefone}`, v.dados.email && `e:${v.dados.email}`].filter(Boolean) as string[];
        const existe =
          chaves.some((k) => vistos.has(k)) ||
          !!(v.dados.telefone && (await primeiro(dados, 'contatos', { telefone: v.dados.telefone }))) ||
          !!(v.dados.email && (await primeiro(dados, 'contatos', { email: v.dados.email })));
        chaves.forEach((k) => vistos.add(k));
        previa.push({ linha, acao: !existe ? 'nova' : modo === 'pular' ? 'pulada' : modo === 'sobrescrever' ? 'substituida' : 'completada', motivo: null });
      }
      return res.json({ previa });
    }
    const arquivo = typeof req.body?.arquivo === 'string' ? req.body.arquivo : null;
    const origem_id = await origem(dados, 'importacao', arquivo);
    const relatorio = { criados: 0, unidos: 0, pulados: 0, rejeitados: [] as { linha: number; motivo: string }[] };
    for (const [i, bruta] of linhas.entries()) {
      // Linha da planilha como o corretor a vê: a 1 é o cabeçalho.
      const linha = i + primeiraLinha;
      const rejeitar = (motivo: string) => relatorio.rejeitados.push({ linha, motivo });
      const v = validarContato(bruta ?? {});
      if (!v.ok) {
        rejeitar(v.erros.join(' '));
        continue;
      }
      // Papel ausente na planilha não é dado: não sobrescreve o de quem já existe.
      const semPapel = bruta?.papeis === undefined || bruta?.papeis === null || bruta?.papeis === '';
      if (semPapel) delete v.dados.papeis;
      // Temperatura que veio na planilha é escolha do corretor, como no cadastro à mão (#495).
      const temperatura = (v.dados.temperatura ?? null) as 'frio' | 'morno' | 'quente' | null;
      try {
        // Duplicata por telefone; se o telefone não achar ninguém (ou não houver), pelo e-mail (spec 12.1).
        const existente =
          (v.dados.telefone && (await primeiro(dados, 'contatos', { telefone: v.dados.telefone }))) ||
          (v.dados.email && (await primeiro(dados, 'contatos', { email: v.dados.email }))) ||
          null;
        if (!existente) {
          // Importado entra sem consentimento registrado (12.1); o corretor registra na ficha.
          // A data da importação conta como último contato, para o filtro "parados há N dias" o alcançar.
          const criar = async (d: HelperDados) => {
            const criado = await d.criar('contatos', { papeis: 'comprador', ...v.dados, responsavel_id: eu(req), origem_id, ultimo_contato_em: agora() });
            if (temperatura) await classificarManual(d, Number(criado.id), temperatura, null);
            return criado;
          };
          // Com temperatura são duas gravações: na mesma transação, para a linha não ficar sem autor.
          const c = temperatura ? await dados.transaction(criar) : await criar(dados);
          await registrar(dados, req, { tipo: 'contato.importado', alvo_tipo: 'contato', alvo_id: c.id, contato_id: c.id, resumo: `Importado de ${arquivo ?? 'planilha'}` });
          // Como no cadastro: sem temperatura na planilha, a regra classifica (frio, morno, quente, com motivo; #233).
          if (!temperatura) await reclassificar(dados, c.id);
          relatorio.criados++;
        } else if (modo === 'pular') {
          relatorio.pulados++;
        } else {
          const novos: Record<string, unknown> = Object.fromEntries(
            Object.entries(v.dados).filter(([k, val]) => k !== 'temperatura' && val !== null && (modo === 'sobrescrever' || existente[k] === null || existente[k] === '')),
          );
          // Completar só troca a temperatura vazia ou posta pela regra. A mesma escolha de novo não entra no histórico.
          const troca =
            temperatura &&
            (modo === 'sobrescrever' || !existente.temperatura || existente.temperatura_autor === 'regra') &&
            !(existente.temperatura === temperatura && existente.temperatura_autor === 'corretor');
          const unir = async (d: HelperDados) => {
            if (Object.keys(novos).length) await d.atualizar('contatos', existente.id, novos);
            if (troca) await classificarManual(d, Number(existente.id), temperatura, null);
          };
          await (troca ? dados.transaction(unir) : unir(dados));
          relatorio.unidos++;
        }
      } catch (e) {
        // Uma linha que esbarra num único (gravação simultânea) não derruba as outras.
        if (!violouUnico(e)) throw e;
        rejeitar('Já existe um contato com este telefone.');
      }
    }
    await publicarEvento(req, 'contatos_importados', { total: linhas.length, novos: relatorio.criados, atualizados: relatorio.unidos, ignorados: relatorio.pulados + relatorio.rejeitados.length });
    res.json(relatorio);
  }),
);

crmRotas.get(
  '/contatos/:id',
  assincrono(async (req, res) => {
    const cid = id(req.params.id);
    const dados = req.dados!;
    const contato = cid ? await dados.buscar('contatos', cid) : null;
    if (!contato) return erro(res, 404, 'NAO_ENCONTRADO', 'Contato não encontrado.');
    const [negocios, atividades, linha] = await Promise.all([
      dados.listar('negocios', { filtros: { contato_id: cid }, por_pagina: 100 }),
      dados.listar('atividades', { filtros: { contato_id: cid }, ordenar: 'quando', ordem: 'desc', por_pagina: 100 }),
      dados.listar('linha_do_tempo', { filtros: { contato_id: cid }, ordenar: 'ocorrido_em', ordem: 'desc', por_pagina: 50 }),
    ]);
    // Consentimento confirmado (pelo corretor) × só declarado no formulário da página (D-129): o
    // declarado não conta como consentimento até o corretor confirmar.
    const vigentes = (await dados.listar('consentimentos', { filtros: { contato_id: cid, 'revogado_em[nulo]': 'true' }, ordenar: 'aceito_em', ordem: 'desc', por_pagina: 50 })).dados;
    const consentimento = vigentes.find((c) => !c.declarado) ?? null;
    const consentimento_declarado = consentimento ? null : (vigentes.find((c) => c.declarado) ?? null);
    const idsVisita = atividades.dados.filter((a) => a.tipo === 'visita').map((a) => a.id);
    const visitas = idsVisita.length ? (await dados.listar('visitas', { filtros: { atividade_id: idsVisita.join(',') }, por_pagina: 100 })).dados : [];
    const etapas = await etapasPorId(dados);
    const [playbook, classificacoes] = await Promise.all([
      playbookDaConta(dados, etapas),
      dados.listar('classificacoes', { filtros: { contato_id: cid }, ordenar: 'em', ordem: 'desc', por_pagina: 10 }),
    ]);
    const abordagem = proximaAbordagem(contato, negocios.dados, etapas, playbook);
    const origem = contato.origem_id ? await dados.buscar('origens', Number(contato.origem_id)) : null;
    const comOrigem = { ...contato, origem_canal: contato.origem_canal ?? origem?.canal ?? null, origem_campanha: contato.origem_campanha ?? origem?.campanha ?? null };
    const estado = estadoDoLead(negocios.dados as NegocioDoEstado[], etapas);
    res.json({ contato: comOrigem, negocios: negocios.dados.map(comPrevista), atividades: atividades.dados, visitas, linha_do_tempo: linha.dados, consentimento, consentimento_declarado, abordagem, classificacoes: classificacoes.dados, estado });
  }),
);

crmRotas.patch(
  '/contatos/:id',
  assincrono(async (req, res) => {
    const cid = id(req.params.id);
    const dados = req.dados!;
    const atual = cid ? await dados.buscar('contatos', cid) : null;
    if (!atual) return erro(res, 404, 'NAO_ENCONTRADO', 'Contato não encontrado.');
    const v = validarContato(req.body ?? {}, true, atual.proximo_passo_em);
    if (!v.ok) return erro(res, 422, 'DADOS_INVALIDOS', 'Confira o contato.', v.erros);
    // A edição não deixa o contato sem meio de contato (#233): vale o estado final, atual + mudança.
    const fica = (c: 'telefone' | 'email') => (c in v.dados ? v.dados[c] : atual[c]);
    if (('telefone' in v.dados || 'email' in v.dados) && !fica('telefone') && !fica('email')) return erro(res, 422, 'DADOS_INVALIDOS', 'Confira o contato.', ['Informe telefone ou e-mail.']);
    if (v.dados.telefone && v.dados.telefone !== atual.telefone) {
      const outro = await primeiro(dados, 'contatos', { telefone: v.dados.telefone });
      if (outro) return erro(res, 409, 'DUPLICATA', `Já existe um contato com este telefone: ${outro.nome}.`, [String(outro.id)]);
    }
    // Temperatura escolhida pelo corretor tem histórico próprio e vale até um sinal forte (10.4).
    const { temperatura, ...resto } = v.dados;
    // Mudou a temperatura, ou confirmou a da regra com um motivo: vira escolha do corretor.
    const motivoInformado = typeof req.body?.temperatura_motivo === 'string' && req.body.temperatura_motivo.trim() !== '';
    const manual = 'temperatura' in v.dados && (temperatura !== atual.temperatura || (motivoInformado && !!temperatura));
    let contato;
    try {
      contato = await dados.atualizar('contatos', cid!, resto);
    } catch (e) {
      if (violouUnico(e)) return erro(res, 409, 'DUPLICATA', 'Já existe um contato com este telefone.');
      throw e;
    }
    if (!contato) return erro(res, 404, 'NAO_ENCONTRADO', 'Contato não encontrado.');
    if (manual) {
      const motivo = typeof req.body?.temperatura_motivo === 'string' ? req.body.temperatura_motivo : null;
      await classificarManual(dados, cid!, (temperatura ?? null) as 'frio' | 'morno' | 'quente' | null, motivo);
      contato = (await dados.buscar('contatos', cid!)) ?? contato;
    }
    if ('proximo_passo' in v.dados || 'proximo_passo_em' in v.dados) {
      // Só a data também é um combinado (#499): "nenhum" é quando não ficou nem texto nem data.
      const resumo = !contato.proximo_passo && contato.proximo_passo_em
        ? `Próximo passo combinado para ${new Date(contato.proximo_passo_em).toLocaleDateString('pt-BR', { timeZone: fusoUtilizavel(req.contexto?.fuso) ?? 'America/Sao_Paulo' })}`
        : `Próximo passo: ${contato.proximo_passo ?? 'nenhum'}`;
      await registrar(dados, req, { tipo: 'contato.proximo_passo', alvo_tipo: 'contato', alvo_id: cid!, contato_id: cid!, resumo });
    }
    // O próximo passo para o cliente vai ao topo do portal (bloco 9): o portal acompanha na hora.
    if ('proximo_passo_cliente' in v.dados && (v.dados.proximo_passo_cliente ?? null) !== (atual.proximo_passo_cliente ?? null)) {
      await registrar(dados, req, { tipo: 'contato.proximo_passo_cliente', alvo_tipo: 'contato', alvo_id: cid!, contato_id: cid!, resumo: `Próximo passo para o cliente: ${contato.proximo_passo_cliente ?? 'nenhum'}` });
      await tentarPortal(dados, req.contexto?.contaEscrita, cid, undefined, { fuso: req.contexto?.fuso });
    }
    res.json(contato);
  }),
);

/** Ações dos agentes ainda sem desfecho: esperam um agente ou o corretor. */
const ACOES_EM_ABERTO = 'a_classificar,a_planejar,proposta,escalada';

/** As ações em aberto deste cliente, em ordem de id. `refs` é json, fora do filtro do banco: lê as em aberto da conta e fica com as dele. */
const acoesEmAberto = async (trx: HelperDados, contatoId: number) =>
  (await trx.varrerTudo('acoes_agente', { filtros: { estado: ACOES_EM_ABERTO, 'decidido_em[nulo]': 'true' }, ordenar: 'id', ordem: 'asc', maximo: Number.MAX_SAFE_INTEGER })).filter((a) => contatoDaAcao(a) === contatoId);

interface Fechado {
  atividades_canceladas: number[];
  conversas_arquivadas: number[];
  acoes_encerradas: number[];
}

/**
 * O que era pendência do cliente que sai (#493): as atividades por fazer são canceladas, a conversa é arquivada e as
 * ações dos agentes sem desfecho são encerradas (`recusada`, com `encerrada_por: cliente_removido`). O que já foi feito não
 * muda. Restaurado pela Lixeira da plataforma, o cliente volta sem reabrir nada disto.
 */
async function fecharPendenciasDoCliente(trx: HelperDados, contatoId: number, usuario: number): Promise<Fechado> {
  const [atividades, conversas, acoes] = [
    await trx.varrerTudo('atividades', { filtros: { contato_id: contatoId, status: 'pendente' }, ordenar: 'id', ordem: 'asc' }),
    await trx.varrerTudo('conversas', { filtros: { contato_id: contatoId, 'arquivada_em[nulo]': 'true' }, ordenar: 'id', ordem: 'asc' }),
    await acoesEmAberto(trx, contatoId),
  ];
  const em = agora();
  const fechado: Fechado = { atividades_canceladas: [], conversas_arquivadas: [], acoes_encerradas: [] };
  // Condicionadas ao que se leu: o que mudou de estado no meio (feita, decidida) fica como está.
  for (const a of atividades) if (await trx.atualizarSe('atividades', Number(a.id), { status: 'cancelada' }, { status: 'pendente' })) fechado.atividades_canceladas.push(Number(a.id));
  for (const c of conversas) if (await trx.atualizar('conversas', Number(c.id), { arquivada_em: em })) fechado.conversas_arquivadas.push(Number(c.id));
  for (const a of acoes) {
    const feita = await trx.atualizarSe(
      'acoes_agente', Number(a.id),
      { estado: 'recusada', aprovado_por_id: usuario, decidido_em: em, classificado_por: { ...(a.classificado_por ?? {}), encerrada_por: 'cliente_removido' } },
      { estado: a.estado, 'decidido_em[nulo]': 'true' },
    );
    if (feita) fechado.acoes_encerradas.push(Number(a.id));
  }
  return fechado;
}

function resumoDaRemocao(f: Fechado): string {
  const n = (q: number, um: string, varios: string) => (q ? `${q} ${q === 1 ? um : varios}` : '');
  const partes = [
    n(f.atividades_canceladas.length, 'atividade cancelada', 'atividades canceladas'),
    n(f.conversas_arquivadas.length, 'conversa arquivada', 'conversas arquivadas'),
    n(f.acoes_encerradas.length, 'ação dos agentes encerrada', 'ações dos agentes encerradas'),
  ].filter(Boolean);
  return `Cliente removido${partes.length ? `: ${partes.join(', ')}` : ''}`;
}

crmRotas.patch(
  '/contatos/:id/remover',
  assincrono(async (req, res) => {
    const cid = id(req.params.id);
    const dados = req.dados!;
    if (!cid || !(await dados.buscar('contatos', cid))) return erro(res, 404, 'NAO_ENCONTRADO', 'Contato não encontrado.');
    const conta = req.contexto?.contaEscrita;
    if (!conta) return erro(res, 400, 'CONTA_NAO_INFORMADA', MENSAGEM_VARIAS_CONTAS);
    // Uma transação só (#493): ou o cliente sai com tudo o que era dele fechado, ou nada muda. Nada é apagado.
    type Desfecho = { recusa: 'nao_encontrado' | 'negocio' | Record<string, any> } | { ingressos: IngressoDoCliente[] };
    const r = await dados.transaction(async (trx: HelperDados): Promise<Desfecho> => {
      // Ação antes do cliente, a ordem de quem executa uma ação (Enviar, agentes): ao contrário, as duas transações se travariam.
      for (const a of await acoesEmAberto(trx, cid)) await trx.buscar('acoes_agente', Number(a.id), { travar: true });
      if (!(await trx.buscar('contatos', cid, { travar: true }))) return { recusa: 'nao_encontrado' };
      const abertos = await trx.listar('negocios', { filtros: { contato_id: cid, 'ganho_em[nulo]': 'true', 'perdido_em[nulo]': 'true' }, por_pagina: 1 });
      if (abertos.total) return { recusa: 'negocio' };
      const negociacao = (await trx.varrerTudo('negociacoes', { filtros: { contato_id: cid }, maximo: 5000 })).find((n) => !ENCERRADOS.includes(n.estado));
      if (negociacao) return { recusa: negociacao };
      const fechado = await fecharPendenciasDoCliente(trx, cid, eu(req));
      // Portal e seleções do cliente param de abrir junto (bloco 5b).
      const ingressos = await encerrarAcessosDoCliente(trx, conta, cid);
      await registrar(trx, req, { tipo: 'contato.removido', alvo_tipo: 'contato', alvo_id: cid, contato_id: cid, resumo: resumoDaRemocao(fechado), dados: fechado });
      await trx.remover('contatos', cid, eu(req));
      return { ingressos };
    });
    if ('recusa' in r) {
      if (r.recusa === 'nao_encontrado') return erro(res, 404, 'NAO_ENCONTRADO', 'Contato não encontrado.');
      if (typeof r.recusa === 'string') return erro(res, 409, 'NEGOCIO_ABERTO', 'Este contato tem negócio em andamento. Encerre o negócio antes de remover o contato.');
      return negociacaoAbertaImpede(res, r.recusa, 'o contato');
    }
    await revogarIngressosDoCliente(req.shell!, r.ingressos);
    res.json({ id: cid, removido: true });
  }),
);

crmRotas.post(
  '/contatos/:id/notas',
  assincrono(async (req, res) => {
    const cid = id(req.params.id);
    const dados = req.dados!;
    const texto = typeof req.body?.texto === 'string' ? req.body.texto.trim() : '';
    if (!texto) return erro(res, 422, 'DADOS_INVALIDOS', 'Escreva a nota.');
    if (texto.length > 5000) return erro(res, 422, 'DADOS_INVALIDOS', 'A nota passou de 5.000 caracteres: divida em duas.');
    if (!cid || !(await dados.buscar('contatos', cid))) return erro(res, 404, 'NAO_ENCONTRADO', 'Contato não encontrado.');
    await registrar(dados, req, { tipo: 'contato.nota', alvo_tipo: 'contato', alvo_id: cid, contato_id: cid, resumo: texto });
    await dados.atualizar('contatos', cid, { ultimo_contato_em: agora() });
    await reclassificar(dados, cid);
    res.status(201).json({ ok: true });
  }),
);

crmRotas.post(
  '/contatos/:id/consentimento',
  assincrono(async (req, res) => {
    const cid = id(req.params.id);
    const dados = req.dados!;
    if (!cid || !(await dados.buscar('contatos', cid))) return erro(res, 404, 'NAO_ENCONTRADO', 'Contato não encontrado.');
    const canal = typeof req.body?.canal === 'string' && req.body.canal.trim() ? req.body.canal.trim().slice(0, 30) : 'informado_pelo_corretor';
    const aceito_em = await gravarConsentimento(dados, req, cid, canal);
    res.status(201).json({ consentimento_em: aceito_em });
  }),
);

crmRotas.post(
  '/contatos/:id/consentimento/revogar',
  assincrono(async (req, res) => {
    const cid = id(req.params.id);
    const dados = req.dados!;
    if (!cid || !(await dados.buscar('contatos', cid))) return erro(res, 404, 'NAO_ENCONTRADO', 'Contato não encontrado.');
    const vigentes = await dados.listar('consentimentos', { filtros: { contato_id: cid, 'revogado_em[nulo]': 'true' }, por_pagina: 100 });
    for (const c of vigentes.dados) await dados.atualizar('consentimentos', c.id, { revogado_em: agora() });
    await dados.atualizar('contatos', cid, { consentimento_em: null });
    await registrar(dados, req, { tipo: 'consentimento.revogado', alvo_tipo: 'contato', alvo_id: cid, contato_id: cid, resumo: 'Consentimento revogado' });
    res.json({ consentimento_em: null });
  }),
);

// ---------- Negócios ----------

/** Id de vínculo no corpo (#499): ausente, nulo ou vazio é "sem vínculo"; presente e inválido é `false`. */
const vinculo = (v: unknown): number | null | false => (v === undefined || v === null || v === '' ? null : (id(v) ?? false));
const idInvalido = (res: Response, campo: string) => {
  const frase = `${campo} inválido: envie o número do cadastro, ou deixe o campo de fora.`;
  return erro(res, 422, 'DADOS_INVALIDOS', frase, [frase]);
};

crmRotas.post(
  '/negocios',
  assincrono(async (req, res) => {
    const dados = req.dados!;
    const cid = id(req.body?.contato_id);
    const contato = cid ? await dados.buscar('contatos', cid) : null;
    if (!contato) return erro(res, 422, 'DADOS_INVALIDOS', 'Escolha o contato do negócio.');
    // Funil que veio e não existe é recusado, em vez de virar "compra" em silêncio (#233).
    if (req.body?.pipeline !== undefined && req.body?.pipeline !== null && !(PIPELINES as readonly string[]).includes(req.body.pipeline)) {
      return erro(res, 422, 'DADOS_INVALIDOS', 'Funil inválido.');
    }
    const pipeline = (PIPELINES as readonly string[]).includes(req.body?.pipeline) ? (req.body.pipeline as Pipeline) : 'compra';
    const contaFunil = req.contexto?.contaEscrita;
    await prepararFunil(dados, contaFunil ? { conta_id: contaFunil } : {});
    const etapas = await etapasDaConta(dados, pipeline);
    const primeira = etapas.find((e) => e.ativa && e.tipo === 'aberta');
    if (!primeira) return erro(res, 409, 'SEM_ETAPA', 'Este funil não tem etapa em andamento ativa. Revise em Ajustes › Funil.');
    // Valor do negócio e comissão prevista (#282): a mesma regra do PATCH, sobre um negócio vazio.
    const dinheiro = resolverComissao({ valor_estimado_c: null, comissao_pct: null, comissao_valor_c: null }, req.body ?? {});
    if (!dinheiro.ok) return erro(res, 422, dinheiro.codigo, dinheiro.mensagem);
    const titulo = (typeof req.body?.titulo === 'string' && req.body.titulo.trim()) || (pipeline === 'compra' ? `Compra — ${contato.nome}` : `Venda — ${contato.nome}`);
    const iid = vinculo(req.body?.imovel_id);
    if (iid === false) return idInvalido(res, 'imovel_id');
    if (iid && !(await dados.buscar('imoveis', iid))) return erro(res, 422, 'DADOS_INVALIDOS', 'Imóvel não encontrado.');
    const negocio = await dados.criar('negocios', {
      imovel_id: iid,
      comissao_pct: dinheiro.mudar.comissao_pct ?? null,
      comissao_valor_c: dinheiro.mudar.comissao_valor_c ?? null,
      marco_max: marcoDe(primeira),
      contato_id: cid,
      titulo: titulo.slice(0, 200),
      pipeline,
      etapa_id: primeira.id,
      etapa_desde: agora(),
      valor_estimado_c: dinheiro.mudar.valor_estimado_c ?? null,
      responsavel_id: eu(req),
      origem_id: contato.origem_id ?? null,
    });
    // Documentos do negócio (B7, #367): nasce com a lista padrão do tipo dele. Falha aqui não desfaz o
    // negócio: a primeira leitura de `/negocios/:id/documentos` dá a lista.
    try {
      await dados.transaction(async (trx) => prepararDocumentos(trx, (await trx.buscar('negocios', Number(negocio.id), { travar: true }))!));
    } catch (e) {
      console.warn(`[portal_corretor] negócio ${negocio.id}: lista de documentos não preparada: ${(e as Error).message}`);
    }
    await registrar(dados, req, { tipo: 'negocio.criado', alvo_tipo: 'negocio', alvo_id: negocio.id, contato_id: cid, resumo: `Negócio aberto: ${negocio.titulo} (${primeira.nome})` });
    // Gatilho `etapa_proposta` (10.9.4) também no negócio que já nasce na Proposta (o funil cuja primeira
    // etapa em andamento é ela): o Negociador entra como entraria se o negócio tivesse chegado lá.
    const entrou = await entrarPelaEtapaProposta(req, negocio, primeira);
    const corpo = { ...comPrevista(negocio), ...(dinheiro.aviso ? { aviso: dinheiro.aviso } : {}) };
    res.status(201).json(entrou ? { ...corpo, negociador_entrou: entrou } : corpo);
  }),
);

crmRotas.patch(
  '/negocios/:id',
  assincrono(async (req, res) => {
    const nid = id(req.params.id);
    const dados = req.dados!;
    const atual = nid ? await dados.buscar('negocios', nid) : null;
    if (!atual) return erro(res, 404, 'NAO_ENCONTRADO', 'Negócio não encontrado.');
    const mudar: Record<string, unknown> = {};
    if ('titulo' in (req.body ?? {})) {
      const t = typeof req.body.titulo === 'string' ? req.body.titulo.trim().slice(0, 200) : '';
      if (!t) return erro(res, 422, 'DADOS_INVALIDOS', 'Informe o título.');
      mudar.titulo = t;
    }
    // Valor do negócio e comissão prevista (#282): corpo parcial, `null` limpa; a regra é `resolverComissao`.
    const dinheiro = resolverComissao(
      { valor_estimado_c: atual.valor_estimado_c ?? null, comissao_pct: atual.comissao_pct ?? null, comissao_valor_c: atual.comissao_valor_c ?? null },
      req.body ?? {},
    );
    if (!dinheiro.ok) return erro(res, 422, dinheiro.codigo, dinheiro.mensagem);
    Object.assign(mudar, dinheiro.mudar);
    const previstaAntes = comissaoValorC(atual.valor_estimado_c, atual.comissao_pct, atual.comissao_valor_c);
    if ('imovel_id' in (req.body ?? {})) {
      const iid = id(req.body.imovel_id);
      if (req.body.imovel_id !== null && req.body.imovel_id !== '' && (!iid || !(await dados.buscar('imoveis', iid)))) {
        return erro(res, 422, 'DADOS_INVALIDOS', 'Imóvel não encontrado.');
      }
      mudar.imovel_id = iid;
    }
    let resumo: string | null = null;
    let etapa: Record<string, any> | null = null;
    const etapaId = id(req.body?.etapa_id);
    // Etapa que veio e não é um id válido (texto, 0, acima do teto) é recusada, não ignorada (#233).
    if (req.body?.etapa_id !== undefined && req.body?.etapa_id !== null && !etapaId) return erro(res, 422, 'DADOS_INVALIDOS', 'Etapa de outro funil.');
    if (etapaId && etapaId !== atual.etapa_id) {
      etapa = await dados.buscar('etapas_funil', etapaId);
      if (!etapa || etapa.pipeline !== atual.pipeline) return erro(res, 422, 'DADOS_INVALIDOS', 'Etapa de outro funil.');
      // Etapa tirada do funil não recebe negócio: ele sumiria do quadro (#230).
      if (etapa.ativa === false) return erro(res, 422, 'ETAPA_INATIVA', 'Essa etapa foi tirada do funil.');
      const motivo = req.body?.motivo_perda;
      if (etapa.tipo === 'perdida' && !(MOTIVOS_PERDA as readonly string[]).includes(motivo)) {
        return erro(res, 422, 'MOTIVO_OBRIGATORIO', 'Informe o motivo da perda.');
      }
      Object.assign(mudar, {
        // O marco mais avançado alcançado não volta quando o negócio recua (números, spec 11.2).
        marco_max: marcoMaisAvancado(atual.pipeline, atual.marco_max ?? marcoDe(await dados.buscar('etapas_funil', atual.etapa_id)), marcoDe(etapa)),
        etapa_id: etapaId,
        etapa_desde: agora(),
        ganho_em: etapa.tipo === 'ganha' ? agora() : null,
        perdido_em: etapa.tipo === 'perdida' ? agora() : null,
        motivo_perda: etapa.tipo === 'perdida' ? motivo : null,
      });
      resumo = `${atual.titulo}: ${atual.etapa_nome} → ${etapa.nome}`;
    }
    if (!Object.keys(mudar).length) return res.json(comPrevista(atual));
    const salvo = await dados.atualizar('negocios', nid!, mudar);
    if (!salvo) return erro(res, 404, 'NAO_ENCONTRADO', 'Negócio não encontrado.');
    const negocio = { ...comPrevista(salvo), ...(dinheiro.aviso ? { aviso: dinheiro.aviso } : {}) };
    if (previstaAntes !== negocio.comissao_prevista_c) {
      await registrar(dados, req, {
        tipo: 'negocio.comissao_mudou', alvo_tipo: 'negocio', alvo_id: nid!, contato_id: atual.contato_id,
        resumo: `Comissão prevista alterada de ${reaisDaComissao(previstaAntes)} para ${reaisDaComissao(negocio.comissao_prevista_c)}`,
      });
    }
    if (resumo) {
      await registrar(dados, req, {
        tipo: 'negocio.etapa_mudou', alvo_tipo: 'negocio', alvo_id: nid!, contato_id: atual.contato_id, resumo,
        dados: { de: atual.etapa_id, para: etapaId, motivo_perda: mudar.motivo_perda ?? null },
      });
      await dados.atualizar('contatos', atual.contato_id, { ultimo_contato_em: agora() });
      await reclassificar(dados, atual.contato_id);
      await publicarEvento(req, 'negocio_etapa_mudou', { negocio_id: nid!, contato_id: Number(atual.contato_id), etapa_id: etapaId });
      if (etapa?.tipo === 'ganha') await publicarEvento(req, 'negocio_ganho', { negocio_id: nid!, contato_id: Number(atual.contato_id) });
      if (etapa?.tipo === 'perdida') await publicarEvento(req, 'negocio_perdido', { negocio_id: nid!, contato_id: Number(atual.contato_id), motivo_perda: (mudar.motivo_perda as string | null) ?? null });
      // Gatilho `etapa_proposta` (F3, 10.9.4): chegou à Proposta, o Negociador entra. A tela avisa.
      const entrou = await entrarPelaEtapaProposta(req, negocio, etapa);
      if (entrou) return res.json({ ...negocio, negociador_entrou: entrou });
    }
    res.json(negocio);
  }),
);

crmRotas.patch(
  '/negocios/:id/remover',
  assincrono(async (req, res) => {
    const nid = id(req.params.id);
    const dados = req.dados!;
    const atual = nid ? await dados.buscar('negocios', nid) : null;
    if (!atual) return erro(res, 404, 'NAO_ENCONTRADO', 'Negócio não encontrado.');
    await dados.remover('negocios', nid!, eu(req));
    await registrar(dados, req, { tipo: 'negocio.removido', alvo_tipo: 'negocio', alvo_id: nid!, contato_id: atual.contato_id, resumo: `Negócio removido: ${atual.titulo}` });
    res.json({ id: nid, removido: true });
  }),
);

// ---------- Atividades (agenda, tarefas, visitas) ----------

crmRotas.get(
  '/atividades',
  assincrono(async (req, res) => {
    const filtros: Record<string, unknown> = {};
    const dataRuim = recusaDeDataNaUrl(req.query, ['de', 'ate']);
    if (dataRuim) return erro(res, 422, 'DADOS_INVALIDOS', dataRuim, [dataRuim]);
    const de = typeof req.query.de === 'string' ? new Date(req.query.de) : null;
    const ate = typeof req.query.ate === 'string' ? new Date(req.query.ate) : null;
    if (de && !Number.isNaN(de.getTime())) filtros['quando[gte]'] = de.toISOString();
    if (ate && !Number.isNaN(ate.getTime())) filtros['quando[lt]'] = ate.toISOString();
    if (typeof req.query.status === 'string' && ['pendente', 'feita', 'cancelada', 'nao_compareceu'].includes(req.query.status)) {
      filtros.status = req.query.status;
    }
    // `?contato_id=` (issue #196): só as atividades daquele contato; valor que não é id é recusado.
    if (req.query.contato_id !== undefined) {
      const cid = id(req.query.contato_id);
      if (!cid) return erro(res, 422, 'DADOS_INVALIDOS', 'contato_id inválido.');
      filtros.contato_id = cid;
    }
    const dados = req.dados!;
    // Literal no backend é obedecido (banco-de-dados.md); a tela avisa quando `total` passa disso.
    // A de cliente removido não entra na lista nem no `total` (#493); a sem cliente continua.
    const r = await listarSemRemovidos(dados, 'atividades', { filtros, ordenar: 'quando', ordem: 'asc', por_pagina: 500 }, await contatosRemovidos(dados));
    // Nome do contato e código do imóvel da visita junto de cada atividade (issue #196), mesmo quando a
    // leitura vem sem a junção automática.
    const idsContato = [...new Set(r.dados.map((a) => a.contato_id).filter(Boolean))];
    const idsVisita = r.dados.filter((a) => a.tipo === 'visita').map((a) => a.id);
    const [contatos, visitas] = await Promise.all([
      idsContato.length ? dados.varrerTudo('contatos', { filtros: { id: idsContato.join(',') }, maximo: 1000 }) : [],
      idsVisita.length ? dados.listar('visitas', { filtros: { atividade_id: idsVisita.join(',') }, por_pagina: 500 }) : { dados: [] as Record<string, any>[] },
    ]);
    const imoveisIds = [...new Set(visitas.dados.map((v) => v.imovel_id).filter(Boolean))];
    const imoveis = imoveisIds.length ? await dados.varrerTudo('imoveis', { filtros: { id: imoveisIds.join(',') }, maximo: 500 }) : [];
    const nome = new Map(contatos.map((c) => [Number(c.id), c.nome]));
    const codigo = new Map(imoveis.map((i) => [Number(i.id), i.codigo]));
    const visitaDe = new Map(visitas.dados.map((v) => [Number(v.atividade_id), v]));
    res.json({
      ...r,
      dados: r.dados.map((a) => {
        const v = visitaDe.get(Number(a.id));
        return {
          ...a,
          contato_nome: a.contato_nome ?? (a.contato_id ? (nome.get(Number(a.contato_id)) ?? null) : null),
          imovel_id: v?.imovel_id ?? null,
          imovel_codigo: v?.imovel_codigo ?? (v?.imovel_id ? (codigo.get(Number(v.imovel_id)) ?? null) : null),
        };
      }),
    });
  }),
);

crmRotas.post(
  '/atividades',
  assincrono(async (req, res) => {
    const dados = req.dados!;
    const v = validarAtividade(req.body ?? {});
    if (!v.ok) return erro(res, 422, 'DADOS_INVALIDOS', 'Confira a atividade.', v.erros);
    const cid = vinculo(req.body?.contato_id);
    if (cid === false) return idInvalido(res, 'contato_id');
    const nid = vinculo(req.body?.negocio_id);
    if (nid === false) return idInvalido(res, 'negocio_id');
    const contato = cid ? await dados.buscar('contatos', cid) : null;
    if (cid && !contato) return erro(res, 422, 'DADOS_INVALIDOS', 'Contato não encontrado.');
    const negocio = nid ? await dados.buscar('negocios', nid) : null;
    if (nid && (!negocio || (cid && negocio.contato_id !== cid))) return erro(res, 422, 'DADOS_INVALIDOS', 'Negócio não encontrado para este contato.');
    // Visita a um imóvel ganha o detalhe em `visitas` (retorno do cliente, compartilhar com o proprietário).
    const iid = v.dados.tipo === 'visita' ? vinculo(req.body?.imovel_id) : null;
    if (iid === false) return idInvalido(res, 'imovel_id');
    if (iid && !(await dados.buscar('imoveis', iid))) return erro(res, 422, 'DADOS_INVALIDOS', 'Imóvel não encontrado.');
    // `confirmacao` (o texto que vai ao cliente) só existe na visita: em outro tipo é recusada, nunca ignorada.
    const textoConfirmacao = typeof req.body?.confirmacao === 'string' ? req.body.confirmacao.trim().slice(0, 4000) : '';
    if (req.body?.confirmacao != null && v.dados.tipo !== 'visita') return erro(res, 422, 'DADOS_INVALIDOS', 'A confirmação ao cliente só vale para a visita.');
    // Visita marcada só pelo negócio: a confirmação vai ao contato do negócio (lido pela conta ativa).
    const contatoDaConfirmacao = textoConfirmacao ? (contato ?? (negocio?.contato_id ? await dados.buscar('contatos', Number(negocio.contato_id)) : null)) : null;
    const atividade = await dados.transaction(async (trx) => {
      const a = await trx.criar('atividades', {
        status: 'pendente',
        ...v.dados,
        contato_id: cid ?? negocio?.contato_id ?? null,
        negocio_id: nid,
        responsavel_id: eu(req),
      });
      if (iid) await trx.criar('visitas', { atividade_id: a.id, imovel_id: iid });
      return a;
    });
    // Daqui em diante a atividade (e a visita) já está gravada: nenhum passo seguinte vira erro para o corretor,
    // senão a gaveta ficaria aberta e a repetição criaria outra visita, outro lembrete e outra confirmação.
    // Cada passo falha sozinho e vai ao log com o id da atividade.
    const semErro = async <T>(nome: string, fn: () => Promise<T>): Promise<T | null> => {
      try {
        return await fn();
      } catch (e) {
        console.warn(`[portal_corretor] atividade ${atividade.id}: ${nome} não concluído: ${(e as Error).message}`);
        return null;
      }
    };
    await semErro('lembrete da visita', () => programarLembreteVisita(req, atividade));
    await semErro('evento atividade_criada', () => publicarEvento(req, 'atividade_criada', { atividade_id: Number(atividade.id), contato_id: atividade.contato_id ?? null, negocio_id: atividade.negocio_id ?? null, tipo: String(atividade.tipo) }));
    if (atividade.tipo === 'visita') await semErro('evento visita_agendada', () => publicarEvento(req, 'visita_agendada', { atividade_id: Number(atividade.id), contato_id: atividade.contato_id ?? null, negocio_id: atividade.negocio_id ?? null, quando: atividade.quando ? new Date(atividade.quando as string).toISOString() : null }));
    // Agendar visita da Conversa (P02, D-127): `confirmacao` entra na conversa do contato nesta mesma chamada,
    // como consequência da visita criada; `conversa_id` nulo na resposta quando a mensagem não entrou.
    let confirmacao: { link: string | null; conversa_id: number | null } | undefined;
    if (textoConfirmacao && contatoDaConfirmacao) {
      const cont = contatoDaConfirmacao;
      const link = linkWhatsapp(cont.telefone, textoConfirmacao);
      confirmacao = { link, conversa_id: null };
      const r = await semErro('confirmação na conversa', () =>
        registrarMensagem(dados, { contato_id: Number(cont.id), direcao: 'saida', autor_tipo: 'humano', autor_id: eu(req), canal: link ? 'wa_me' : 'registro', tipo: 'texto', conteudo: textoConfirmacao }),
      );
      if (r) {
        confirmacao.conversa_id = Number(r.conversa.id);
        await semErro('evento mensagem_enviada', async () => req.eventos?.publicar('mensagem_enviada', payloadDaMensagem(r)));
      }
      await semErro('linha do tempo da confirmação', () =>
        registrar(dados, req, {
          tipo: 'abordagem.feita', alvo_tipo: 'contato', alvo_id: Number(cont.id), contato_id: Number(cont.id),
          resumo: `Mensagem ${link ? 'pelo WhatsApp' : 'registrada'}: ${textoConfirmacao.slice(0, 200)}`, dados: { canal: link ? 'whatsapp' : 'registro', conversa_id: confirmacao!.conversa_id },
        }),
      );
      await semErro('último contato', () => dados.atualizar('contatos', Number(cont.id), { ultimo_contato_em: agora(), abordagem_adiada_em: null }));
    }
    // Atividade registrada já feita é contato humano (#362), na hora dela.
    if (atividade.contato_id && atividade.status === 'feita') await semErro('primeiro contato', () => marcarPrimeiroContato(dados, atividade.contato_id, atividade.quando));
    if (atividade.contato_id) {
      const cidAtividade = Number(atividade.contato_id);
      await semErro('linha do tempo', () => registrar(dados, req, { tipo: 'atividade.criada', alvo_tipo: 'atividade', alvo_id: atividade.id, contato_id: cidAtividade, resumo: `${atividade.status === 'feita' ? 'Registrado' : 'Agendado'}: ${atividade.titulo}` }));
      if (atividade.tipo === 'visita') {
        await semErro('reclassificação', () => reclassificar(dados, cidAtividade));
        // A agenda do portal do cliente mostra as visitas marcadas (bloco 5b).
        await semErro('portal do cliente', () => tentarPortal(dados, req.contexto?.contaEscrita, cidAtividade, undefined, { fuso: req.contexto?.fuso }));
      }
    }
    res.status(201).json(confirmacao ? { ...atividade, confirmacao } : atividade);
  }),
);

crmRotas.patch(
  '/atividades/:id',
  assincrono(async (req, res) => {
    const aid = id(req.params.id);
    const dados = req.dados!;
    const atual = aid ? await dados.buscar('atividades', aid) : null;
    if (!atual) return erro(res, 404, 'NAO_ENCONTRADO', 'Atividade não encontrada.');
    const v = validarAtividade(req.body ?? {}, true, atual.quando);
    if (!v.ok) return erro(res, 422, 'DADOS_INVALIDOS', 'Confira a atividade.', v.erros);
    const atividade = await dados.atualizar('atividades', aid!, v.dados);
    if (!atividade) return erro(res, 404, 'NAO_ENCONTRADO', 'Atividade não encontrada.');
    if (atual.contato_id && v.dados.status && v.dados.status !== atual.status) {
      const rotulo: Record<string, string> = { feita: 'Feito', cancelada: 'Cancelado', nao_compareceu: 'Não compareceu', pendente: 'Reaberto' };
      await registrar(dados, req, { tipo: 'atividade.status', alvo_tipo: 'atividade', alvo_id: aid!, contato_id: atual.contato_id, resumo: `${rotulo[v.dados.status as string]}: ${atual.titulo}` });
      if (v.dados.status === 'feita') {
        await dados.atualizar('contatos', atual.contato_id, { ultimo_contato_em: agora() });
        // Marcada como feita: contato humano (#362). "Não compareceu" e "cancelada" não contam.
        await marcarPrimeiroContato(dados, atual.contato_id, atividade.quando ?? atual.quando);
      }
      await reclassificar(dados, atual.contato_id);
    }
    if (atual.tipo === 'visita') await tentarPortal(dados, req.contexto?.contaEscrita, atual.contato_id, undefined, { fuso: req.contexto?.fuso });
    // Remarcou, reabriu ou virou visita: agenda o lembrete da nova hora (o da hora velha é ignorado).
    const remarcou = v.dados.quando !== undefined && iso(v.dados.quando) !== iso(atual.quando);
    const reabriu = v.dados.status === 'pendente' && atual.status !== 'pendente';
    const virouVisita = v.dados.tipo === 'visita' && atual.tipo !== 'visita';
    if (remarcou || reabriu || virouVisita) await programarLembreteVisita(req, atividade);
    res.json(atividade);
  }),
);

crmRotas.patch(
  '/atividades/:id/remover',
  assincrono(async (req, res) => {
    const aid = id(req.params.id);
    const dados = req.dados!;
    const atual = aid ? await dados.buscar('atividades', aid) : null;
    if (!atual) return erro(res, 404, 'NAO_ENCONTRADO', 'Atividade não encontrada.');
    await dados.remover('atividades', aid!, eu(req));
    if (atual.tipo === 'visita') await tentarPortal(dados, req.contexto?.contaEscrita, atual.contato_id, undefined, { fuso: req.contexto?.fuso });
    res.json({ id: aid, removido: true });
  }),
);

// ---------- Visitas: retorno do cliente ----------

crmRotas.post(
  '/visitas/:atividade/feedback',
  assincrono(async (req, res) => {
    const aid = id(req.params.atividade);
    const dados = req.dados!;
    const atividade = aid ? await dados.buscar('atividades', aid) : null;
    const visita = atividade ? await primeiro(dados, 'visitas', { atividade_id: aid }) : null;
    if (!atividade || (!visita && atividade.tipo !== 'visita')) return erro(res, 404, 'NAO_ENCONTRADO', 'Visita não encontrada.');
    const nota = req.body?.nota === undefined || req.body?.nota === null || req.body?.nota === '' ? null : Number(req.body.nota);
    if (nota !== null && !(Number.isInteger(nota) && nota >= 1 && nota <= 5)) return erro(res, 422, 'DADOS_INVALIDOS', 'Nota de 1 a 5.');
    const texto = typeof req.body?.texto === 'string' ? req.body.texto.trim().slice(0, 4000) || null : null;
    if (nota === null && !texto) return erro(res, 422, 'DADOS_INVALIDOS', 'Dê uma nota ou escreva o retorno do cliente.');
    // Visita marcada sem imóvel (#233): não há linha em `visitas` (o imóvel é obrigatório nela), então o
    // retorno vai para a linha do tempo do cliente e a visita fica feita.
    if (!visita) {
      if (atividade.status === 'pendente') await dados.atualizar('atividades', aid!, { status: 'feita' });
      if (atividade.contato_id) {
        await registrar(dados, req, {
          tipo: 'visita.feedback', alvo_tipo: 'atividade', alvo_id: aid!, contato_id: atividade.contato_id,
          resumo: `Retorno da visita${nota ? ` (nota ${nota})` : ''}${texto ? `: ${texto}` : ''}`,
        });
        await dados.atualizar('contatos', atividade.contato_id, { ultimo_contato_em: agora() });
        if (atividade.status === 'pendente' || atividade.status === 'feita') await marcarPrimeiroContato(dados, atividade.contato_id, atividade.quando);
        await reclassificar(dados, atividade.contato_id);
      }
      return res.json({ atividade_id: aid, feedback_nota: nota, feedback_texto: texto, sem_imovel: true });
    }
    const compartilhar = req.body?.compartilhar === undefined ? visita.compartilhar_com_proprietario : req.body.compartilhar === true;
    const salva = await dados.atualizar('visitas', visita.id, { feedback_nota: nota, feedback_texto: texto, compartilhar_com_proprietario: compartilhar, feedback_em: agora() });
    // Registrar o retorno é sinal de que a visita aconteceu.
    if (atividade.status === 'pendente') await dados.atualizar('atividades', aid!, { status: 'feita' });
    if (atividade.contato_id) {
      await registrar(dados, req, {
        tipo: 'visita.feedback', alvo_tipo: 'atividade', alvo_id: aid!, contato_id: atividade.contato_id,
        resumo: `Retorno da visita ao ${visita.imovel_codigo ?? 'imóvel'}${nota ? ` (nota ${nota})` : ''}${texto ? `: ${texto}` : ''}`,
      });
      await dados.atualizar('contatos', atividade.contato_id, { ultimo_contato_em: agora() });
      if (atividade.status === 'pendente' || atividade.status === 'feita') await marcarPrimeiroContato(dados, atividade.contato_id, atividade.quando);
      await reclassificar(dados, atividade.contato_id);
      await tentarPortal(dados, req.contexto?.contaEscrita, atividade.contato_id, undefined, { fuso: req.contexto?.fuso });
    }
    await publicarEvento(req, 'visita_feedback', { atividade_id: aid!, contato_id: atividade.contato_id ?? null, visita_id: Number(visita.id) });
    res.json(salva);
  }),
);

// ---------- Etapas do funil (Ajustes › Funil) ----------

crmRotas.get(
  '/funil/etapas',
  assincrono(async (req, res) => {
    const pipeline = (PIPELINES as readonly string[]).includes(req.query.pipeline as string) ? (req.query.pipeline as Pipeline) : undefined;
    const dados = req.dados!;
    const faltaPreparar = async () => {
      const [algumaEtapa, algumaAbordagem] = await Promise.all([dados.listar('etapas_funil', { por_pagina: 1 }), dados.listar('playbook_funil', { por_pagina: 1 })]);
      return !algumaEtapa.dados.length || !algumaAbordagem.dados.length;
    };
    let preparar = await faltaPreparar();
    // Conta ainda sem etapas ou sem abordagens (#340, decisão do dono 07/12): prepara já na primeira leitura,
    // para um agente ou integração que só lê não ver o funil vazio. A preparação é idempotente. Sem conta de
    // escrita ou com token só de leitura, segue como antes: `preparar: true` e a tela pede `POST /funil/preparar`.
    const contaFunil = req.contexto?.contaEscrita;
    if (preparar && contaFunil && !(req.contexto as { tokenSomenteLeitura?: boolean } | undefined)?.tokenSomenteLeitura) {
      try {
        await prepararFunil(dados, { conta_id: contaFunil });
        preparar = await faltaPreparar();
      } catch {
        // Falhou: a leitura não cai; a tela ainda pode preparar pelo POST.
      }
    }
    const etapas = await etapasDaConta(dados, pipeline);
    res.json({ etapas, preparar });
  }),
);

crmRotas.put(
  '/funil/etapas/:pipeline',
  assincrono(async (req, res) => {
    const pipeline = req.params.pipeline as Pipeline;
    if (!(PIPELINES as readonly string[]).includes(pipeline)) return erro(res, 404, 'NAO_ENCONTRADO', 'Funil não encontrado.');
    const v = validarEtapas(pipeline, req.body?.etapas);
    if (!v.ok) return erro(res, 422, 'DADOS_INVALIDOS', 'Confira as etapas.', v.erros);
    const dados = req.dados!;
    const contaFunil = req.contexto?.contaEscrita;
    await prepararFunil(dados, contaFunil ? { conta_id: contaFunil } : {}); // etapasDaConta é só leitura: a conta ganha as etapas padrão antes de qualquer escrita
    const atuais = await etapasDaConta(dados, pipeline);
    const porId = new Map(atuais.map((e) => [e.id, e]));
    for (const e of v.dados) if (e.id && !porId.has(e.id)) return erro(res, 422, 'DADOS_INVALIDOS', 'Etapa de outro funil ou inexistente.');
    // "__" é o começo do nome provisório da troca abaixo (#499). Etapa que já se chamava assim segue salvando.
    const reservados = v.dados.filter((e) => e.nome.startsWith('__') && porId.get(e.id!)?.nome !== e.nome).map((e) => `Etapa "${e.nome}": o nome não pode começar com "__" (dois sublinhados).`);
    if (reservados.length) return erro(res, 422, 'DADOS_INVALIDOS', 'Confira as etapas.', reservados);
    // De 3 a 5 etapas em andamento no funil de compra (#281); a conta que já passa de 5 só não aumenta.
    const abertasAtuais = atuais.filter((e) => e.ativa && e.tipo === 'aberta').length;
    const limite = conferirLimiteAbertas(pipeline, v.dados.filter((e) => e.tipo === 'aberta').length, abertasAtuais);
    if (limite) return erro(res, 422, 'DADOS_INVALIDOS', limite, [limite]);
    const ids = v.dados.map((e) => e.id).filter(Boolean);
    if (new Set(ids).size !== ids.length) return erro(res, 422, 'DADOS_INVALIDOS', 'A mesma etapa aparece duas vezes.');
    const mantidas = new Set(v.dados.map((e) => e.id).filter(Boolean));
    // Negócios não ficam órfãos nem incoerentes (#230):
    // - etapa com negócio em andamento não sai do funil (sumiria do quadro);
    // - etapa com negócio não troca de tipo (ganho_em/perdido_em ficariam errados nos números).
    // A contagem roda na mesma transação da gravação, com a etapa travada (`travar`), e conta também
    // negócio removido no caso do tipo (uma restauração cairia na etapa trocada).
    class Bloqueio extends Error {
      constructor(readonly motivos: string[]) {
        super('ETAPA_COM_NEGOCIOS');
      }
    }
    try {
    await dados.transaction(async (trx) => {
      const quantos = async (etapaId: number, soAbertos: boolean) => {
        await trx.buscar('etapas_funil', etapaId, { travar: true });
        const filtros = { etapa_id: etapaId, ...(soAbertos ? { 'ganho_em[nulo]': 'true', 'perdido_em[nulo]': 'true' } : {}) };
        return (await trx.listar('negocios', { filtros, por_pagina: 1, ...(soAbertos ? {} : { removidos: 'incluir' as const }) })).total ?? 0;
      };
      const bloqueios: string[] = [];
      for (const e of atuais) {
        if (!e.ativa || mantidas.has(e.id)) continue;
        const n = await quantos(e.id, true);
        if (n) bloqueios.push(`"${e.nome}" tem ${n} negócio(s) em andamento: mova-os para outra etapa antes de tirá-la.`);
      }
      for (const e of v.dados) {
        const antes = e.id ? porId.get(e.id) : undefined;
        if (antes && antes.tipo !== e.tipo) {
          const n = await quantos(e.id!, false);
          if (n) bloqueios.push(`"${antes.nome}" tem ${n} negócio(s): o tipo dela não muda. Crie uma etapa nova com o tipo que quer.`);
        }
      }
      if (bloqueios.length) throw new Bloqueio(bloqueios);
      // Etapa que saiu da lista não é apagada (pode haver negócio nela): fica inativa, com nome livre.
      for (const e of atuais) {
        if (!mantidas.has(e.id) && e.ativa) await trx.atualizar('etapas_funil', e.id, { ativa: false, nome: `${e.nome} (inativa ${e.id})`.slice(0, 60), ordem: 999 });
      }
      // Ordem e nomes trocam de posição sem colidir no único (pipeline, nome): primeiro um nome provisório.
      for (const e of v.dados) if (e.id) await trx.atualizar('etapas_funil', e.id, { nome: `__troca ${e.id} ${Date.now()}` });
      for (const e of v.dados) {
        // "Conta como" (#281): ausente mantém o marco da etapa; etapa nova de compra sem marco conta como atendimento.
        const marco = e.tipo !== 'aberta' ? { marco: null } : e.marco !== undefined ? { marco: e.marco } : e.id ? {} : { marco: pipeline === PIPELINE_COM_LIMITE ? MARCO_ETAPA_NOVA : null };
        const linha = { nome: e.nome, ordem: e.ordem, tipo: e.tipo, probabilidade: e.probabilidade, ativa: true, ...marco };
        if (e.id) await trx.atualizar('etapas_funil', e.id, linha);
        else await trx.criar('etapas_funil', { ...linha, pipeline });
      }
    });
    } catch (e) {
      if (e instanceof Bloqueio) return erro(res, 422, 'ETAPA_COM_NEGOCIOS', 'Estas etapas têm negócios.', e.motivos);
      throw e;
    }
    res.json({ etapas: await etapasDaConta(dados, pipeline) });
  }),
);
