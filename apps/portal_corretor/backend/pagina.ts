import '@urbiverso/sdk/express';
import { Router, type Request } from 'express';
import { blocosPadrao, FORMATO_ENDERECO, mapaDeHorarios, PERIODOS_NUMEROS, sugerirEndereco, TEMA_INICIAL, TEMAS_VISUAIS, temaValido, TETO_VISITAS_MAPA, validarPagina, visitasPorFonte, type NumerosDoPeriodo } from '../comum/pagina';
import { fusoUtilizavel } from '../comum/fuso';
import { assincrono, erro, guardarCorretor, primeiro } from './acesso';
import { cartoesDaPrevia, conteudoPagina, contaDoRequest, origemPublica, paginaDaConta, sincronizarTudo, violouUnico } from './vitrine';
import { publicarEvento } from './eventos';
import { garantirIngressoAtendente, revogarIngressoAtendente } from './atendente-dados';
import { garantirRenovacao } from './fotos-publicas';

// Minha Página (bloco 5, spec 6.15 `paginas_corretor`, 11.3): o corretor monta a página por blocos,
// escolhe o endereço e publica. Publicar gera os endereços de entrada (wh) do formulário e dos
// cliques e copia para a vitrine pública só o que pode ser visto fora.
export const paginaRotas: Router = Router();
guardarCorretor(paginaRotas, ['/pagina']);

type Linha = Record<string, any>;

const SCHEMA_TEXTOS = {
  type: 'object',
  properties: {
    apresentacao: { type: 'string', default: '' },
    sobre: { type: 'string', default: '' },
  },
};
const INSTRUCAO_TEXTOS =
  'Você escreve textos curtos para a página pessoal de um corretor de imóveis no Brasil, em português do Brasil. ' +
  'Use só o que foi informado: não invente prêmios, anos de experiência, números de vendas nem especialidades. ' +
  'Sem promessas (como "melhor negócio garantido") e sem linguagem discriminatória. Tom próximo e profissional, na primeira pessoa. ' +
  'apresentacao: de 120 a 250 caracteres. sobre: de 300 a 700 caracteres, em parágrafos curtos.';

/** Endereço já usado por outra conta (a vitrine é única entre todas as contas). */
async function enderecoOcupado(req: Request, endereco: string): Promise<boolean> {
  const conta = contaDoRequest(req);
  const r = await req.dados!.listar('vitrine_publica', { filtros: { tipo: 'pagina', chave: endereco }, por_pagina: 5 });
  return r.dados.some((l) => Number(l.conta) !== conta);
}

/**
 * #41: endereço sugerido livre. Quem atende várias contas tem o mesmo nome em todas; se o endereço
 * do nome já é da página publicada de outra conta, a sugestão ganha um sufixo (`-2`, `-3`…). Só a
 * página no ar reserva o endereço: a despublicada sai da vitrine e o libera (docs/minha-pagina.md).
 */
export async function enderecoLivre(req: Request, base: string): Promise<string> {
  if (!(await enderecoOcupado(req, base))) return base;
  for (let n = 2; n < 100; n++) {
    const sufixo = `-${n}`;
    const candidato = `${base.slice(0, 40 - sufixo.length).replace(/-+$/g, '')}${sufixo}`;
    if (!(await enderecoOcupado(req, candidato))) return candidato;
  }
  return base;
}

/**
 * A vez de mudar o estado da página da conta (#496): trava a linha até o fim de `fn`, que recebe o
 * request com `dados` na mesma transação e a linha como está agora. Publicar e tirar do ar passam um de
 * cada vez; a vitrine é escrita depois, fora da trava ({@link sincronizarTudo} segue a linha).
 */
function naVezDaPagina<T>(req: Request, id: number, fn: (naVez: Request, pagina: Linha | null) => Promise<T>): Promise<T> {
  return req.dados!.transaction(async (trx) => {
    const pagina = await trx.buscar('paginas_corretor', id, { travar: true });
    return fn(Object.assign(Object.create(req), { dados: trx }) as Request, pagina as Linha | null);
  }) as Promise<T>;
}

/** Compensação depois de um único violado: tentada, mas sem derrubar a resposta 409. */
async function desfazer(fn: () => Promise<unknown>) {
  try {
    await fn();
  } catch (e) {
    console.warn(`[portal_corretor] página: compensação não aplicada: ${(e as Error).message}`);
  }
}

async function visao(req: Request) {
  const dados = req.dados!;
  const contaId = contaDoRequest(req);
  const p = await paginaDaConta(dados, contaId);
  const [conta, eu] = await Promise.all([
    primeiro(dados, 'perfil_conta', { chave: 'conta', conta_id: contaId }),
    primeiro(dados, 'perfis_corretor', { usuario_id: req.contexto!.usuario.id, conta_id: contaId }),
  ]);
  const nome = eu?.nome_profissional || req.contexto!.usuario.nome || conta?.nome || 'Corretor';
  const [imoveis, numeros] = await Promise.all([
    dados.listar('imoveis', { filtros: { publicado_pagina: true, conta_id: contaId }, por_pagina: 1 }),
    numerosPagina(dados, contaId, p),
  ]);
  const pagina = p ?? { endereco: await enderecoLivre(req, sugerirEndereco(nome)), nome_exibicao: nome, blocos: blocosPadrao(), tema_visual: TEMA_INICIAL, publicada_em: null, gerada_por_ia: false };
  const base = origemPublica(p?.url_formulario);
  return {
    pagina: {
      endereco: pagina.endereco,
      nome_exibicao: pagina.nome_exibicao,
      blocos: pagina.blocos,
      tema_visual: temaValido(pagina.tema_visual),
      publicada_em: pagina.publicada_em ?? null,
      gerada_por_ia: !!pagina.gerada_por_ia,
    },
    salva: !!p,
    // Os temas prontos (M7, #290; o Miami é o inicial), para a escolha em Aparência.
    temas: TEMAS_VISUAIS.map((t) => ({ id: t.id, rotulo: t.rotulo, descricao: t.descricao })),
    // Caminho da página pública; a tela completa com a origem quando a instância não tem URL pública.
    url: `${base}/portal_corretor/p?c=${encodeURIComponent(pagina.endereco)}`,
    marcados_para_pagina: imoveis.total,
    // CRECI opcional (D-93): a página publica sem ele; o editor só mostra o aviso discreto.
    sem_creci: !eu?.creci && !conta?.creci_juridico,
    // Só para mostrar em "Quem é você" (R4): o telefone e o CRECI do perfil do próprio corretor.
    contato: { whatsapp: eu?.telefone ?? null, creci: eu?.creci ?? null },
    // Últimos 30 dias (P09b, direita; #292): visitas e cliques no WhatsApp medidos pela página pública e
    // os contatos que chegaram pelo formulário.
    numeros,
  };
}

export interface NumerosPagina {
  /** Visitas à página (e às fichas) nos últimos 30 dias; `null` enquanto a medição não foi ligada. */
  visitas_30d: number | null;
  /** Toques num botão de WhatsApp da página nos últimos 30 dias; `null` como as visitas. */
  cliques_whatsapp_30d: number | null;
  contatos_30d: number;
  /** Primeiro sinal gravado (ISO), para "Medindo desde"; `null` sem nenhum. */
  medindo_desde: string | null;
}

/**
 * Números da Página nos últimos 30 dias (#292), da conta `contaId` (o `conta_id` prende as leituras à
 * conta que o request escreve, como em `contatosDaPagina`). Visitas e cliques vêm de `sinais_pagina`,
 * gravados pelo listener `aoSinalPagina`; sem `url_sinal` (página nunca publicada desde a 0.1.72) a
 * medição não está ligada e os dois são `null`.
 */
export async function numerosPagina(dados: NonNullable<Request['dados']>, contaId: number, pagina?: Linha | null): Promise<NumerosPagina> {
  const p = pagina === undefined ? await paginaDaConta(dados, contaId) : pagina;
  const contatos = await contatosDaPagina(dados, contaId);
  if (!p?.url_sinal) return { visitas_30d: null, cliques_whatsapp_30d: null, contatos_30d: contatos, medindo_desde: null };
  const de = new Date(Date.now() - 30 * 86400e3).toISOString();
  const contar = async (tipo: string) =>
    Number((await dados.listar('sinais_pagina', { filtros: { tipo, conta_id: contaId, 'ocorrido_em[gte]': de }, por_pagina: 1 })).total ?? 0);
  const [visitas, cliques, primeiro] = await Promise.all([
    contar('visita'),
    contar('whatsapp'),
    dados.listar('sinais_pagina', { filtros: { conta_id: contaId }, ordenar: 'ocorrido_em', ordem: 'asc', por_pagina: 1 }),
  ]);
  const desde = primeiro.dados[0]?.ocorrido_em;
  return { visitas_30d: visitas, cliques_whatsapp_30d: cliques, contatos_30d: contatos, medindo_desde: desde ? new Date(desde as string).toISOString() : null };
}

/**
 * Contatos da conta do request cadastrados pelo formulário da página (origem canal `pagina`) nos últimos
 * `dias` dias. Quem é membro de várias contas lê todas: `conta_id` prende as duas leituras à conta que
 * o request escreve. A campanha é texto livre (uma origem por par), então o teto é o do CRM (5000).
 */
async function contatosDaPagina(dados: NonNullable<Request['dados']>, contaId: number, dias = 30): Promise<number> {
  const origens = await dados.varrerTudo('origens', { filtros: { canal: 'pagina', conta_id: contaId }, maximo: 5000 });
  if (!origens.length) return 0;
  const de = new Date(Date.now() - dias * 86400e3).toISOString();
  const r = await dados.listar('contatos', { filtros: { origem_id: origens.map((o) => o.id).join(','), conta_id: contaId, 'criado_em[gte]': de }, por_pagina: 1 });
  return r.total;
}

paginaRotas.get(
  '/pagina',
  assincrono(async (req, res) => {
    res.json(await visao(req));
  }),
);

/**
 * Números da Página no período (#451): os três de {@link numerosPagina} com `dias` no lugar dos 30, o mapa
 * de horários e as visitas por fonte, da conta `contaId`. O mapa e as fontes saem da mesma leitura, das
 * visitas mais recentes até o teto: o `listar` do backend obedece o `por_pagina` escrito aqui (o
 * `varrerTudo` lançaria acima do `maximo`, sem cortar), e o `total` dele é a contagem real.
 */
export async function numerosDoPeriodo(dados: NonNullable<Request['dados']>, contaId: number, dias: NumerosDoPeriodo['dias'], fuso: string): Promise<NumerosDoPeriodo> {
  const p = await paginaDaConta(dados, contaId);
  const contatos = await contatosDaPagina(dados, contaId, dias);
  if (!p?.url_sinal) return { dias, fuso, visitas: null, cliques_whatsapp: null, contatos, medindo_desde: null, horarios: null, fontes: [] };
  const de = new Date(Date.now() - dias * 86400e3).toISOString();
  const doTipo = (tipo: string) => ({ tipo, conta_id: contaId, 'ocorrido_em[gte]': de });
  const [visitas, cliques, primeiroSinal] = await Promise.all([
    dados.listar('sinais_pagina', { filtros: doTipo('visita'), ordenar: 'ocorrido_em', ordem: 'desc', por_pagina: TETO_VISITAS_MAPA }),
    dados.listar('sinais_pagina', { filtros: doTipo('whatsapp'), por_pagina: 1 }),
    dados.listar('sinais_pagina', { filtros: { conta_id: contaId }, ordenar: 'ocorrido_em', ordem: 'asc', por_pagina: 1 }),
  ]);
  const total = Number(visitas.total ?? 0);
  const desde = primeiroSinal.dados[0]?.ocorrido_em;
  return {
    dias,
    fuso,
    visitas: total,
    cliques_whatsapp: Number(cliques.total ?? 0),
    contatos,
    medindo_desde: desde ? new Date(desde as string).toISOString() : null,
    horarios: mapaDeHorarios(visitas.dados.map((v) => v.ocorrido_em as string), fuso, total > visitas.dados.length),
    fontes: visitasPorFonte(visitas.dados),
  };
}

paginaRotas.get(
  '/pagina/numeros',
  assincrono(async (req, res) => {
    const dias = PERIODOS_NUMEROS.find((d) => d === Number(req.query.dias)) ?? 30;
    const fuso = fusoUtilizavel(req.contexto?.fuso) ?? 'America/Sao_Paulo';
    res.json(await numerosDoPeriodo(req.dados!, contaDoRequest(req), dias, fuso));
  }),
);

/**
 * Prévia da Página (P09, centro): o mesmo conteúdo que o visitante veria, montado da página salva (ou da
 * sugestão, antes de salvar) e dos imóveis publicáveis agora. Sem endereço de entrada: na prévia o
 * formulário não envia e nenhum clique conta. Só a própria conta; nada é gravado.
 */
paginaRotas.get(
  '/pagina/previa',
  assincrono(async (req, res) => {
    const v = await visao(req);
    const { foto, url_formulario: _f, url_clique: _c, url_sinal: _s, ...pagina } = await conteudoPagina(req, { ...v.pagina, url_formulario: null, url_clique: null, url_sinal: null }, { previa: true });
    let foto_url: string | null = null;
    if (foto && req.arquivos) {
      try {
        foto_url = await req.arquivos.url(Number(foto), 3600);
      } catch {
        foto_url = null;
      }
    }
    res.json({ pagina: { ...pagina, foto_url, url_formulario: null }, imoveis: await cartoesDaPrevia(req), publicada: !!v.pagina.publicada_em });
  }),
);

paginaRotas.put(
  '/pagina',
  assincrono(async (req, res) => {
    const dados = req.dados!;
    const atual = await paginaDaConta(dados, contaDoRequest(req));
    // Sem `tema_visual` no corpo, fica o tema gravado.
    const v = validarPagina(req.body ?? {}, atual ? atual.tema_visual : TEMA_INICIAL);
    if (!v.ok) return erro(res, 422, 'DADOS_INVALIDOS', 'Confira a página.', v.erros);
    if (await enderecoOcupado(req, v.dados.endereco)) return erro(res, 409, 'ENDERECO_EM_USO', 'Este endereço já é de outra página. Escolha outro.');
    const ia = req.body?.gerada_por_ia === true ? { gerada_por_ia: true } : {};
    if (atual) await dados.atualizar('paginas_corretor', atual.id, { ...v.dados, ...ia });
    else await dados.criar('paginas_corretor', { chave: 'conta', ...v.dados, ...ia });
    // Página no ar: a vitrine acompanha a edição na hora. Outra conta que tomou o endereço no
    // mesmo instante cai no único da vitrine: a página volta ao endereço anterior.
    if (atual?.publicada_em) {
      try {
        await sincronizarTudo(req);
      } catch (e) {
        if (!violouUnico(e)) throw e;
        // Volta o endereço anterior, se o que está gravado ainda é o que esta chamada gravou.
        await desfazer(async () => {
          await naVezDaPagina(req, atual.id, async (naVez, agora) => {
            if (agora?.endereco === v.dados.endereco) await naVez.dados!.atualizar('paginas_corretor', atual.id, { endereco: atual.endereco });
          });
          await sincronizarTudo(req);
        });
        return erro(res, 409, 'ENDERECO_EM_USO', 'Este endereço acabou de ser escolhido por outra página. Escolha outro.');
      }
    }
    res.json(await visao(req));
  }),
);

type Recusa = { ok: false; status: number; codigo: string; mensagem: string };
const NAO_SALVA: Recusa = { ok: false, status: 422, codigo: 'PAGINA_NAO_SALVA', mensagem: 'Salve a página antes de publicar.' };

/**
 * Publica a página salva: endereços de entrada (gerados uma vez), `publicada_em` e a vitrine inteira.
 * Usada pela rota e pela semente de demonstração (#189). Não publica o evento: quem chama decide.
 */
export async function publicarPagina(req: Request): Promise<{ ok: true; imoveis: number; pagina_id: number } | Recusa> {
  const salva = await paginaDaConta(req.dados!, contaDoRequest(req));
  if (!salva) return NAO_SALVA;
  const id = Number(salva.id);
  const recusa = await naVezDaPagina(req, id, ligarPagina);
  if (recusa) return recusa;
  try {
    const r = await sincronizarTudo(req);
    return { ok: true, imoveis: r.imoveis, pagina_id: id };
  } catch (e) {
    if (!violouUnico(e)) throw e;
    // Outra conta publicou o mesmo endereço no mesmo instante. Relê: só sai do ar a página que de fato
    // não está na vitrine (outra chamada desta conta pode tê-la publicado em outro endereço).
    await desfazer(async () => {
      await naVezDaPagina(req, id, async (naVez, agora) => {
        if (!agora) return;
        const noAr = await naVez.dados!.listar('vitrine_publica', { filtros: { conta: contaDoRequest(req), tipo: 'pagina', chave: agora.endereco }, por_pagina: 1 });
        if (!noAr.dados.length) await naVez.dados!.atualizar('paginas_corretor', id, { publicada_em: null });
      });
      await sincronizarTudo(req);
    });
    return { ok: false, status: 409, codigo: 'ENDERECO_EM_USO', mensagem: 'Este endereço acabou de ser escolhido por outra página. Escolha outro.' };
  }
}

/** Dentro da vez: confere e grava na linha o que põe a página no ar. Devolve a recusa, ou `null`. */
async function ligarPagina(req: Request, p: Linha | null): Promise<Recusa | null> {
  const dados = req.dados!;
  if (!p) return NAO_SALVA;
  if (!FORMATO_ENDERECO.test(p.endereco)) return { ok: false, status: 422, codigo: 'DADOS_INVALIDOS', mensagem: 'Endereço da página inválido.' };
  if (await enderecoOcupado(req, p.endereco)) return { ok: false, status: 409, codigo: 'ENDERECO_EM_USO', mensagem: 'Este endereço já é de outra página. Escolha outro.' };
  const conta = contaDoRequest(req);
  const mudar: Record<string, unknown> = { publicada_em: new Date().toISOString() };
  // Endereços de entrada da conta (wh recorrente): gerados uma vez e reaproveitados.
  if (!p.url_formulario) {
    const g = await req.shell!.gerarIngressoWh({ webhook: 'formulario_lead', contexto: { conta_id: conta } });
    Object.assign(mudar, { ingresso_formulario_id: g.ingresso_id, url_formulario: g.url });
  }
  if (!p.url_clique) {
    const g = await req.shell!.gerarIngressoWh({ webhook: 'clique_link', contexto: { conta_id: conta } });
    Object.assign(mudar, { ingresso_clique_id: g.ingresso_id, url_clique: g.url });
  }
  Object.assign(mudar, await ingressoSinal(req, p));
  await dados.atualizar('paginas_corretor', p.id, mudar);
  // Atendente do site ligado (#294): a Página que volta ao ar ganha de novo o endereço dele.
  await garantirIngressoAtendente(req, conta);
  return null;
}

/**
 * Endereço de entrada da medição (#292, wh `sinal_pagina` recorrente, um por conta): gerado só quando
 * falta. Devolve as colunas a gravar, ou nada. Página no ar antes da 0.1.72 ganha o seu no próximo
 * Publicar ou "Atualizar agora".
 */
async function ingressoSinal(req: Request, p: Linha): Promise<Record<string, unknown>> {
  if (p.url_sinal) return {};
  const g = await req.shell!.gerarIngressoWh({ webhook: 'sinal_pagina', contexto: { conta_id: contaDoRequest(req) } });
  return { ingresso_sinal_id: g.ingresso_id, url_sinal: g.url };
}

paginaRotas.post(
  '/pagina/publicar',
  assincrono(async (req, res) => {
    const r = await publicarPagina(req);
    if (!r.ok) return erro(res, r.status, r.codigo, r.mensagem);
    await publicarEvento(req, 'pagina_publicada', { pagina_id: r.pagina_id });
    // Os links das fotos vencem em 24 h: a conta no ar ganha a renovação recorrente (fotos-publicas.ts).
    await garantirRenovacao(req.eventos, contaDoRequest(req), false);
    res.json({ ...(await visao(req)), imoveis_publicados: r.imoveis });
  }),
);

paginaRotas.post(
  '/pagina/atualizar',
  assincrono(async (req, res) => {
    const p = await paginaDaConta(req.dados!, contaDoRequest(req));
    if (!p?.publicada_em) return erro(res, 422, 'PAGINA_FORA_DO_AR', 'A página ainda não foi publicada.');
    // Página publicada antes da medição (#292): liga agora, e a vitrine abaixo já leva o endereço.
    if (!p.url_sinal) {
      await naVezDaPagina(req, p.id, async (naVez, agora) => {
        if (!agora?.publicada_em) return;
        const sinal = await ingressoSinal(naVez, agora);
        if (Object.keys(sinal).length) await naVez.dados!.atualizar('paginas_corretor', p.id, sinal);
      });
    }
    const r = await sincronizarTudo(req);
    res.json({ imoveis_publicados: r.imoveis });
  }),
);

/**
 * Dentro da vez: revoga os endereços de entrada e grava a página fora do ar. A falha ao revogar o
 * Atendente é devolvida, não lançada: lançar desfaria a gravação, e as revogações da página não voltam.
 */
async function desligarPagina(req: Request, p: Linha | null): Promise<{ falha: unknown } | null> {
  if (p) {
    // Fora do ar, o formulário, a contagem de cliques e a medição da página param de receber: os
    // endereços de entrada são revogados e nascem de novo na próxima publicação.
    for (const [webhook, id] of [['formulario_lead', p.ingresso_formulario_id], ['clique_link', p.ingresso_clique_id], ['sinal_pagina', p.ingresso_sinal_id]] as const) {
      if (!id) continue;
      try {
        await req.shell!.revogarIngressoWh({ webhook, ingresso_id: id });
      } catch (e) {
        // Ingresso ou webhook que já não existem: nada a revogar, e a página sai do ar mesmo assim.
        const codigo = (e as { codigo?: string })?.codigo;
        if (codigo !== 'WH_INGRESSO_NAO_ENCONTRADO' && codigo !== 'WH_NAO_ENCONTRADO') throw e;
        console.warn(`[portal_corretor] página: ingresso ${id} de ${webhook} não encontrado ao revogar`);
      }
    }
    await req.dados!.atualizar('paginas_corretor', p.id, { publicada_em: null, ingresso_formulario_id: null, url_formulario: null, ingresso_clique_id: null, url_clique: null, ingresso_sinal_id: null, url_sinal: null });
  }
  // O Atendente do site (#294) também para: o endereço dele é revogado e nasce de novo ao publicar.
  try {
    await revogarIngressoAtendente(req, contaDoRequest(req));
    return null;
  } catch (falha) {
    return { falha };
  }
}

paginaRotas.post(
  '/pagina/despublicar',
  assincrono(async (req, res) => {
    const conta = contaDoRequest(req);
    const salva = await paginaDaConta(req.dados!, conta);
    let atendente: { falha: unknown } | null = null;
    if (salva) atendente = await naVezDaPagina(req, Number(salva.id), desligarPagina);
    else await revogarIngressoAtendente(req, conta);
    // A vitrine segue a linha: sai tudo; se alguém publicou depois desta vez, fica o que foi publicado.
    await sincronizarTudo(req);
    // A página já saiu do ar; o erro avisa que o Atendente ficou por revogar (tirar do ar de novo revoga).
    if (atendente) throw atendente.falha;
    res.json(await visao(req));
  }),
);

/** Sugestão de textos (apresentação e "sobre mim") pela IA; não grava, o corretor revisa. */
paginaRotas.post(
  '/pagina/sugerir-textos',
  assincrono(async (req, res) => {
    if (!req.ia) return erro(res, 503, 'IA_INDISPONIVEL', 'A escrita com IA não está disponível agora. Escreva os textos à mão.');
    let estado;
    try {
      estado = await req.ia.estadoSlot('conteudo');
    } catch (e) {
      if ((e as { codigo?: string })?.codigo === 'SLOT_INVALIDO') throw e;
    }
    if (!estado?.efetivo) return erro(res, 503, 'IA_INDISPONIVEL', 'A escrita com IA não está disponível agora. Escreva os textos à mão.');
    const dados = req.dados!;
    const [eu, conta, imoveis] = await Promise.all([
      primeiro(dados, 'perfis_corretor', { usuario_id: req.contexto!.usuario.id, conta_id: contaDoRequest(req) }),
      primeiro(dados, 'perfil_conta', { chave: 'conta', conta_id: contaDoRequest(req) }),
      dados.listar('imoveis', { filtros: { publicado_pagina: true, conta_id: contaDoRequest(req) }, por_pagina: 50 }),
    ]);
    const bairros = [...new Set(imoveis.dados.map((i) => [i.bairro, i.cidade].filter(Boolean).join(', ')).filter(Boolean))].slice(0, 8);
    const tipos = [...new Set(imoveis.dados.map((i) => i.tipo))].slice(0, 5);
    const contexto = [
      `Nome: ${String(req.body?.nome_exibicao ?? req.contexto!.usuario.nome ?? '').slice(0, 120)}`,
      // Mesma condição do `sem_creci` de `visao`: o jurídico da conta também conta.
      eu?.creci || conta?.creci_juridico ? 'Tem CRECI cadastrado.' : null,
      bairros.length ? `Regiões dos imóveis que anuncia: ${bairros.join('; ')}` : null,
      tipos.length ? `Tipos de imóvel que anuncia: ${tipos.join(', ')}` : null,
      typeof req.body?.observacoes === 'string' && req.body.observacoes.trim() ? `O corretor contou: ${req.body.observacoes.trim().slice(0, 500)}` : null,
    ].filter(Boolean).join('\n');
    let r;
    try {
      r = await req.ia.consultar({ contexto, schema: SCHEMA_TEXTOS, slot: 'conteudo', instrucoes_sistema: INSTRUCAO_TEXTOS });
    } catch (e) {
      const codigo = (e as { codigo?: string })?.codigo;
      if (!codigo || codigo === 'SLOT_INVALIDO') throw e;
      return erro(res, 503, 'IA_INDISPONIVEL', 'A escrita com IA falhou agora. Tente de novo ou escreva à mão.');
    }
    res.json({ apresentacao: String(r.dados.apresentacao ?? '').slice(0, 1500), sobre: String(r.dados.sobre ?? '').slice(0, 1500) });
  }),
);
