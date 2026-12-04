import '@urbiverso/sdk/express';
import type { Request } from 'express';
import type { HelperDados } from '@urbiverso/sdk';
import { FUSO_AGENTES, inicioDoDiaNoFuso, limiteDoDia } from '../comum/agentes';
import { diaDoAtendente, perguntasGravadas, SAUDACAO_PADRAO } from '../comum/atendente';
import { inicioDoMes } from '../comum/negociador-ajustes';
import { primeiro } from './acesso';
import { linhaDoAgente, MAXIMO_EXECUCOES_MES, type TokensDoMes } from './agentes-dados';

// Leituras do Atendente do site (#294) sem rota: a linha de ajustes da conta, o uso do dia e do mês, o
// bloco `atendente` que vai à vitrine pública e o endereço de entrada (`wh` `atendente_site`). Toda
// leitura filtra a conta (no listener, dentro do `comConta`, a leitura enxerga todas as contas). Nenhum
// verbo sem escopo (`travessia`, `*Varios`, `criarOuAtualizar`, `sqlDeclarado`).

type Linha = Record<string, any>;

/** A linha de ajustes do Atendente na conta (saudação, perguntas, ingresso), ou `null`. */
export async function linhaAtendente(dados: HelperDados, conta: number): Promise<Linha | null> {
  return primeiro(dados, 'atendente_site', { chave: 'conta', conta_id: conta });
}

/** Respostas do Atendente desde 00:00 de hoje em America/Sao_Paulo. */
export async function respostasHojeAtendente(dados: HelperDados, conta: number, agora = new Date()): Promise<number> {
  const r = await dados.listar('atendente_mensagens', {
    filtros: { conta_id: conta, 'ocorrido_em[gte]': inicioDoDiaNoFuso(FUSO_AGENTES, undefined, agora) },
    por_pagina: 1,
  });
  return Number(r.total ?? 0);
}

/** Tokens do Atendente no mês (entrada + saída), com o mesmo teto e o mesmo "incompleto" do Negociador. */
export async function tokensMesAtendente(dados: HelperDados, conta: number, agora = new Date()): Promise<TokensDoMes> {
  const desde = inicioDoDiaNoFuso(FUSO_AGENTES, inicioDoMes(FUSO_AGENTES, agora));
  const filtros = { conta_id: conta, 'ocorrido_em[gte]': desde };
  const contar = async () => Number((await dados.listar('atendente_mensagens', { filtros, por_pagina: 1 })).total ?? 0);
  const incompleto: TokensDoMes = { tokens: null, completo: false };
  if ((await contar()) > MAXIMO_EXECUCOES_MES) return incompleto;
  let linhas: Linha[];
  try {
    linhas = await dados.varrerTudo('atendente_mensagens', { filtros, maximo: MAXIMO_EXECUCOES_MES });
  } catch (e) {
    if ((await contar()) > MAXIMO_EXECUCOES_MES) return incompleto;
    throw e;
  }
  return { tokens: linhas.reduce((s, m) => s + (Number(m.tokens_entrada) || 0) + (Number(m.tokens_saida) || 0), 0), completo: true };
}

/** O que a vitrine pública leva do Atendente: só com ele ligado e com endereço de entrada. */
export interface AtendentePublico {
  ligado: true;
  saudacao: string;
  url: string | null;
  perguntas: { pergunta: string; resposta: string }[];
  limite_dia: number;
}

/**
 * O bloco `atendente` do `dados` da página na vitrine (D-55: só o que o corretor escreveu, sem dado
 * pessoal) e o uso de hoje. Desligado ou sem endereço → `atendente: null`. Na prévia, `url: null` (a
 * prévia não pergunta de verdade).
 */
export async function atendenteNaVitrine(dados: HelperDados, conta: number, opcoes: { previa?: boolean } = {}) {
  const [agente, linha] = await Promise.all([linhaDoAgente(dados, conta, 'atendente_site'), linhaAtendente(dados, conta)]);
  if (!agente?.ligado || (!opcoes.previa && !linha?.url)) return { atendente: null, atendente_uso: null };
  const atendente: AtendentePublico = {
    ligado: true,
    saudacao: String(linha?.saudacao || SAUDACAO_PADRAO),
    url: opcoes.previa ? null : String(linha!.url),
    perguntas: perguntasGravadas(linha?.perguntas),
    limite_dia: limiteDoDia('atendente_site', agente.limite_dia)!,
  };
  return { atendente, atendente_uso: { dia: diaDoAtendente(), respostas: await respostasHojeAtendente(dados, conta) } };
}

/**
 * O endereço de entrada do Atendente da conta: gerado na primeira vez que liga (ou depois de a Página
 * sair do ar, que o revoga) e reaproveitado. Só com o Atendente ligado. Devolve a URL ou `null`.
 */
export async function garantirIngressoAtendente(req: Request, conta: number): Promise<string | null> {
  const dados = req.dados!;
  const agente = await linhaDoAgente(dados, conta, 'atendente_site');
  if (!agente?.ligado) return null;
  const linha = await linhaAtendente(dados, conta);
  if (linha?.url) return String(linha.url);
  const g = await req.shell!.gerarIngressoWh({ webhook: 'atendente_site', contexto: { conta_id: conta } });
  if (linha) await dados.atualizar('atendente_site', Number(linha.id), { ingresso_id: g.ingresso_id, url: g.url });
  else await dados.criar('atendente_site', { chave: 'conta', ingresso_id: g.ingresso_id, url: g.url, perguntas: [] });
  return g.url;
}

/** Página fora do ar: o endereço do Atendente é revogado e some, como os outros da Página. */
export async function revogarIngressoAtendente(req: Request, conta: number): Promise<void> {
  const dados = req.dados!;
  const linha = await linhaAtendente(dados, conta);
  if (!linha?.ingresso_id) return;
  try {
    await req.shell!.revogarIngressoWh({ webhook: 'atendente_site', ingresso_id: Number(linha.ingresso_id) });
  } catch (e) {
    const codigo = (e as { codigo?: string })?.codigo;
    if (codigo !== 'WH_INGRESSO_NAO_ENCONTRADO' && codigo !== 'WH_NAO_ENCONTRADO') throw e;
    console.warn(`[portal_corretor] atendente: ingresso ${linha.ingresso_id} não encontrado ao revogar`);
  }
  await dados.atualizar('atendente_site', Number(linha.id), { ingresso_id: null, url: null });
}
