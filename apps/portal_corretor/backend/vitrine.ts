import '@urbiverso/sdk/express';
import type { Request } from 'express';
import type { HelperArquivos, HelperDados } from '@urbiverso/sdk';
import { autorizacaoVigente, listaDeCaracteristicas, SITUACOES_ANUNCIADAS, type Autorizacao } from '../comum/imoveis';
import { imovelPublico, temaValido, type Bloco } from '../comum/pagina';
import { primeiro } from './acesso';
import { atendenteNaVitrine } from './atendente-dados';
import { aplicarMarcaNaVitrine, atualizarSelecoesDoImovel, marcaPublica } from './portal';
import { comLinks } from './fotos-publicas';

// Vitrine pública (D-55): a única tabela fora da segregação. Guarda só o que o corretor publicou e
// nenhum dado pessoal; é mantida aqui a cada publicação e lida pelas rotas públicas, que não
// enxergam tabela segregada. Por não ter RLS, toda leitura e escrita filtra a conta explicitamente.

type Linha = Record<string, any>;

/** Conta de escrita do request; a vitrine não tem carimbo automático. */
export function contaDoRequest(req: Request): number {
  const conta = req.contexto?.contaEscrita;
  if (!conta) throw Object.assign(new Error('Escolha a conta.'), { codigo: 'CONTA_NAO_INFORMADA', status: 400 });
  return conta;
}

/** O banco recusou por índice único. */
export const violouUnico = (e: unknown) => (e as { code?: string })?.code === '23505';

const hojeEm = (fuso?: string) => new Date().toLocaleDateString('sv-SE', { timeZone: fuso || 'America/Sao_Paulo' });
const chaveImovel = (conta: number, imovelId: number) => `${conta}:${imovelId}`;

/** Linhas da vitrine desta conta (sempre com o filtro da conta). */
async function linhasDaConta(dados: HelperDados, conta: number, tipo: string, extra: Record<string, unknown> = {}) {
  return dados.varrerTudo('vitrine_publica', { filtros: { conta, tipo, ...extra }, maximo: 5000 });
}

/**
 * Grava a linha da vitrine com os links das fotos já cunhados (fotos-publicas.ts): a rota que grava
 * tem a conta, e a rota pública, que não tem, só lê o link guardado. Outra chamada da mesma conta pode
 * criar a linha entre a leitura e o `criar` (#496): aí o único acusa, e a linha é relida e atualizada.
 * Se ela não é desta conta, o erro sobe (o endereço é de outra página).
 */
async function gravar(dados: HelperDados, arquivos: HelperArquivos | undefined, conta: number, tipo: string, chave: string, codigo: string | null, conteudo: Linha) {
  const agora = new Date().toISOString();
  const atual = (await linhasDaConta(dados, conta, tipo, { chave }))[0];
  const comFotos = await comLinks(arquivos, conteudo, (atual?.dados as Linha | undefined)?.links);
  const mudar = { dados: comFotos, codigo, publicado_em: agora };
  if (atual) return dados.atualizar('vitrine_publica', atual.id, mudar);
  try {
    return await dados.criar('vitrine_publica', { conta, tipo, chave, ...mudar });
  } catch (e) {
    if (!violouUnico(e)) throw e;
    const minha = (await linhasDaConta(dados, conta, tipo, { chave }))[0];
    if (!minha) throw e;
    return dados.atualizar('vitrine_publica', minha.id, mudar);
  }
}

/**
 * A página da conta de escrita. Quem é membro de várias contas lê todas elas: o filtro `conta_id`
 * (permitido em leitura) prende tudo o que vai à vitrine à conta que o request escreve.
 */
export async function paginaDaConta(dados: HelperDados, conta: number) {
  return primeiro(dados, 'paginas_corretor', { chave: 'conta', conta_id: conta });
}

/** A página publicada da conta (ou `null`): sem página no ar, nada de imóvel vai para a vitrine. */
export async function paginaPublicada(dados: HelperDados, conta: number) {
  const p = await paginaDaConta(dados, conta);
  return p?.publicada_em ? p : null;
}

/** Publicável: marcado para a página, anunciado e com autorização vigente (bloco 3). */
export function publicavel(im: Linha, autorizacoes: Linha[], dia: string): boolean {
  return !!im.publicado_pagina && SITUACOES_ANUNCIADAS.includes(im.situacao) && autorizacoes.some((a) => autorizacaoVigente(a as Autorizacao, dia));
}

/** Último dia da autorização vigente mais longa: a rota pública esconde o anúncio depois dele. */
export function vigenteAte(autorizacoes: Linha[], dia: string): string | null {
  const fins = autorizacoes.filter((a) => autorizacaoVigente(a as Autorizacao, dia)).map((a) => String(a.fim ?? '')).filter(Boolean).sort();
  return fins.pop() ?? null;
}

/**
 * Põe ou tira um imóvel da vitrine conforme o estado atual. Chamada depois de toda mudança que
 * afeta o anúncio (dados, fotos, autorização, remoção). Idempotente.
 */
export async function sincronizarImovel(req: Request, imovelId: number): Promise<void> {
  const dados = req.dados!;
  const conta = contaDoRequest(req);
  const chave = chaveImovel(conta, imovelId);
  const pagina = await paginaPublicada(dados, conta);
  const lido = await dados.buscar('imoveis', imovelId);
  const im = lido && Number(lido.conta_id) === conta ? lido : null; // BIGINT pode chegar como texto
  let entra = false;
  let midias: Linha[] = [];
  let autorizacoes: Linha[] = [];
  if (pagina && im) {
    const [m, a] = await Promise.all([
      dados.varrerTudo('imovel_midias', { filtros: { imovel_id: imovelId, conta_id: conta }, maximo: 200 }),
      dados.varrerTudo('autorizacoes_venda', { filtros: { imovel_id: imovelId, conta_id: conta }, maximo: 200 }),
    ]);
    midias = m;
    autorizacoes = a;
    entra = publicavel(im, a, hojeEm(req.contexto?.fuso));
  }
  if (entra) {
    await gravar(dados, req.arquivos, conta, 'imovel', chave, im!.codigo, { ...imovelPublico(im!, midias), vigente_ate: vigenteAte(autorizacoes, hojeEm(req.contexto?.fuso)) });
  } else {
    for (const l of await linhasDaConta(dados, conta, 'imovel', { chave })) await dados.deletar('vitrine_publica', l.id);
  }
}

/**
 * Mesma coisa, sem derrubar a rota que já gravou a mudança principal: se falhar, a página pública
 * fica como estava até o "Atualizar agora" ou a próxima publicação (docs/minha-pagina.md).
 */
export async function tentarSincronizar(req: Request, imovelId: number): Promise<void> {
  try {
    await sincronizarImovel(req, imovelId);
  } catch (e) {
    console.warn(`[portal_corretor] vitrine: imóvel ${imovelId} não sincronizado: ${(e as Error).message}`);
  }
  // As seleções enviadas com este imóvel acompanham o anúncio (bloco 5b), mesmo se a página falhou.
  try {
    await atualizarSelecoesDoImovel(req.dados!, contaDoRequest(req), imovelId);
  } catch (e) {
    console.warn(`[portal_corretor] seleções do imóvel ${imovelId} não atualizadas: ${(e as Error).message}`);
  }
}

/**
 * Dados públicos da página: só o que o corretor escreveu e o contato profissional dele. Na prévia
 * (`previa`), o Atendente vai sem endereço de entrada.
 */
export async function conteudoPagina(req: Request, pagina: Linha, opcoes: { previa?: boolean } = {}) {
  const dados = req.dados!;
  const contaId = contaDoRequest(req);
  const [eu, conta, marca, atendente] = await Promise.all([
    primeiro(dados, 'perfis_corretor', { usuario_id: req.contexto!.usuario.id, conta_id: contaId }),
    primeiro(dados, 'perfil_conta', { chave: 'conta', conta_id: contaId }),
    marcaPublica(dados, contaId),
    atendenteNaVitrine(dados, contaId, opcoes),
  ]);
  return {
    endereco: pagina.endereco,
    nome: pagina.nome_exibicao,
    creci: eu?.creci ?? conta?.creci_juridico ?? null,
    telefone: eu?.telefone ?? null,
    // A cor da marca (Ajustes › Marca, D-85); a página não tem mais cor própria.
    cor: marca.cor,
    // Um dos quatro temas prontos (M7, #290): valor fechado da lista, nunca CSS do corretor (P-30).
    tema_visual: temaValido(pagina.tema_visual),
    // A foto do corretor (Ajustes › Marca) para a capa (M6); a rota pública troca por uma URL assinada.
    foto: marca.foto,
    blocos: (pagina.blocos as Bloco[]).filter((b) => b.ativo),
    url_formulario: pagina.url_formulario ?? null,
    // Lida pelos links rastreados na hora do clique: republicar a página troca o endereço de entrada
    // e os links enviados antes passam a contar no novo.
    url_clique: pagina.url_clique ?? null,
    // Medição (#292): a página pública manda aqui a visita e o toque no WhatsApp, só com o tipo.
    url_sinal: pagina.url_sinal ?? null,
    // Atendente do site (#294): saudação, endereço de entrada, as perguntas e respostas do corretor e o
    // limite do dia, só com ele ligado (`null` desligado); `atendente_uso` é o uso de hoje, que o
    // listener também atualiza a cada resposta e o handler lê para o teto.
    atendente: atendente.atendente,
    atendente_uso: atendente.atendente_uso,
  };
}

/**
 * Reconstrói a vitrine inteira da conta: a página e todos os imóveis publicáveis; o que deixou de
 * ser publicável sai. Usada ao publicar, ao tirar do ar e no "Atualizar agora".
 *
 * A vitrine segue a linha da página (#496): se enquanto se escrevia a linha mudou (saiu do ar, voltou,
 * endereço, endereços de entrada ou texto), escreve de novo pelo estado atual. Quem muda o estado chama
 * isto depois de gravar, e quem escreveu com o estado velho percebe na releitura.
 */
export async function sincronizarTudo(req: Request): Promise<{ imoveis: number }> {
  const conta = contaDoRequest(req);
  for (let volta = 1; ; volta++) {
    const pagina = await paginaPublicada(req.dados!, conta);
    const r = await escreverVitrine(req, conta, pagina);
    const depois = await paginaPublicada(req.dados!, conta);
    // A linha inteira (datas viram texto igual): escreverVitrine não grava nela, então só outra chamada a muda.
    if (volta >= 3 || JSON.stringify(depois) === JSON.stringify(pagina)) return r;
  }
}

async function escreverVitrine(req: Request, conta: number, pagina: Linha | null): Promise<{ imoveis: number }> {
  const dados = req.dados!;
  if (!pagina) {
    await despublicarTudo(dados, conta);
    return { imoveis: 0 };
  }
  // Endereço mudou: a linha antiga da página sai.
  for (const l of await linhasDaConta(dados, conta, 'pagina')) if (l.chave !== pagina.endereco) await dados.deletar('vitrine_publica', l.id);
  await gravar(dados, req.arquivos, conta, 'pagina', pagina.endereco, null, await conteudoPagina(req, pagina));
  const imoveis = await dados.varrerTudo('imoveis', { filtros: { publicado_pagina: true, conta_id: conta }, maximo: 5000 });
  const ids = imoveis.map((i) => i.id).join(',');
  const [midias, autorizacoes] = imoveis.length
    ? await Promise.all([
        dados.varrerTudo('imovel_midias', { filtros: { imovel_id: ids, conta_id: conta }, maximo: 50000 }),
        dados.varrerTudo('autorizacoes_venda', { filtros: { imovel_id: ids, conta_id: conta }, maximo: 20000 }),
      ])
    : [[], []];
  const dia = hojeEm(req.contexto?.fuso);
  const ficam = new Set<string>();
  for (const im of imoveis) {
    const dele = autorizacoes.filter((a) => a.imovel_id === im.id);
    if (!publicavel(im, dele, dia)) continue;
    const chave = chaveImovel(conta, im.id);
    ficam.add(chave);
    await gravar(dados, req.arquivos, conta, 'imovel', chave, im.codigo, { ...imovelPublico(im, midias.filter((m) => m.imovel_id === im.id)), vigente_ate: vigenteAte(dele, dia) });
  }
  for (const l of await linhasDaConta(dados, conta, 'imovel')) if (!ficam.has(l.chave)) await dados.deletar('vitrine_publica', l.id);
  return { imoveis: ficam.size };
}

/**
 * Marca salva (D-85): a vitrine é um retrato, então a página no ar é republicada e as seleções e
 * portais da conta ganham a cor e a foto novas. Falha aqui não desfaz a marca salva: devolve `false`
 * e a rota avisa o corretor (`vitrine_desatualizada`), que refaz tudo pelo "Atualizar o que está no
 * ar" de Ajustes › Marca (`POST /estudio/marca/republicar`, que chama esta mesma função).
 */
export async function ressincronizarMarca(req: Request): Promise<boolean> {
  const conta = contaDoRequest(req);
  let ok = true;
  try {
    if (await paginaPublicada(req.dados!, conta)) await sincronizarTudo(req);
  } catch (e) {
    ok = false;
    console.warn(`[portal_corretor] marca: página não republicada: ${(e as Error).message}`);
  }
  try {
    await aplicarMarcaNaVitrine(req.dados!, conta);
  } catch (e) {
    ok = false;
    console.warn(`[portal_corretor] marca: seleções e portais não atualizados: ${(e as Error).message}`);
  }
  return ok;
}

/**
 * #179: até a 0.1.48 os imóveis iam à vitrine sem as características (o texto do imóvel não virava
 * lista). No boot, cada imóvel publicado sem características ganha a lista do imóvel. Idempotente:
 * a linha que já tem lista, ou cujo imóvel não tem características, não é tocada. Toca só o campo
 * `caracteristicas` da cópia publicada (o resto do retrato fica como o corretor publicou).
 */
export async function caracteristicasNaVitrine(dados: HelperDados, conta: number): Promise<number> {
  let corrigidas = 0;
  for (const l of await linhasDaConta(dados, conta, 'imovel')) {
    const atual = (l.dados ?? {}) as Linha;
    if (Array.isArray(atual.caracteristicas) && atual.caracteristicas.length) continue;
    const imovelId = Number(String(l.chave).split(':')[1]);
    if (!Number.isInteger(imovelId) || imovelId <= 0) continue;
    const im = (await dados.varrerTudo('imoveis', { filtros: { conta_id: conta, id: imovelId }, maximo: 1 }))[0];
    const lista = listaDeCaracteristicas(im?.caracteristicas, 40);
    if (!lista.length) continue;
    await dados.atualizar('vitrine_publica', l.id, { dados: { ...atual, caracteristicas: lista } });
    corrigidas++;
  }
  return corrigidas;
}

/** Tira a página e os imóveis da conta da vitrine (os links ficam, e passam a dizer "indisponível"). */
export async function despublicarTudo(dados: HelperDados, conta: number) {
  for (const tipo of ['pagina', 'imovel']) for (const l of await linhasDaConta(dados, conta, tipo)) await dados.deletar('vitrine_publica', l.id);
}

/** Origem pública da instância, tirada da URL absoluta do ingresso (vazia se a instância não tem URL pública). */
export function origemPublica(urlIngresso: string | null | undefined): string {
  try {
    return urlIngresso ? new URL(urlIngresso).origin : '';
  } catch {
    return '';
  }
}

/**
 * Link rastreado (D-68) para um imóvel enviado: só quando a página está no ar e o imóvel está na
 * vitrine. Devolve a URL completa ou `null`.
 */
export async function criarLink(req: Request, codigoLink: string, imovelId: number): Promise<string | null> {
  const dados = req.dados!;
  const conta = contaDoRequest(req);
  const pagina = await paginaPublicada(dados, conta);
  // Sem URL pública na instância o endereço sairia relativo e não abriria no WhatsApp do cliente.
  if (!pagina?.url_clique || !origemPublica(pagina.url_clique)) return null;
  const naVitrine = (await linhasDaConta(dados, conta, 'imovel', { chave: chaveImovel(conta, imovelId) }))[0];
  if (!naVitrine) return null;
  await gravar(dados, req.arquivos, conta, 'link', codigoLink, naVitrine.codigo, { imovel_chave: naVitrine.chave });
  return `${origemPublica(pagina.url_clique)}/portal_corretor/l?c=${encodeURIComponent(codigoLink)}`;
}

/**
 * Prévia da Página no editor (P09): os cartões dos imóveis que a página mostraria agora, com a mesma
 * regra da publicação (marcado para a página, anunciado e com autorização vigente) e os mesmos campos
 * da rota pública. Lê só as tabelas da própria conta; não grava nada na vitrine. Os tetos de
 * `varrerTudo` (que lança, não corta) são os de `sincronizarTudo`: conta que publica também abre a prévia.
 */
export async function cartoesDaPrevia(req: Request): Promise<Linha[]> {
  const dados = req.dados!;
  const conta = contaDoRequest(req);
  const imoveis = await dados.varrerTudo('imoveis', { filtros: { publicado_pagina: true, conta_id: conta }, ordenar: 'criado_em', ordem: 'desc', maximo: 5000 });
  if (!imoveis.length) return [];
  const ids = imoveis.map((i) => i.id).join(',');
  const [midias, autorizacoes] = await Promise.all([
    dados.varrerTudo('imovel_midias', { filtros: { imovel_id: ids, conta_id: conta }, maximo: 50000 }),
    dados.varrerTudo('autorizacoes_venda', { filtros: { imovel_id: ids, conta_id: conta }, maximo: 20000 }),
  ]);
  const dia = hojeEm(req.contexto?.fuso);
  const cartoes: Linha[] = [];
  for (const im of imoveis) {
    if (!publicavel(im, autorizacoes.filter((a) => a.imovel_id === im.id), dia)) continue;
    const p = imovelPublico(im, midias.filter((m) => m.imovel_id === im.id));
    let capa: string | null = null;
    if (p.fotos[0] && req.arquivos) {
      try {
        capa = await req.arquivos.url(p.fotos[0].arquivo, 3600);
      } catch {
        capa = null; // foto que saiu não derruba a prévia
      }
    }
    cartoes.push({
      codigo: p.codigo, titulo: p.titulo, tipo: p.tipo, situacao: p.situacao, preco_c: p.preco_c,
      bairro: p.bairro, cidade: p.cidade, quartos: p.quartos, area_util_m2: p.area_util_m2 ?? p.area_total_m2, vagas: p.vagas, capa,
    });
  }
  return cartoes;
}
