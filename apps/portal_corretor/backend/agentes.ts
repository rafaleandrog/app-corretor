import '@urbiverso/sdk/express';
import { Router, type Request } from 'express';
import type { HelperDados } from '@urbiverso/sdk';
import {
  CARTAO_PORTEIRO,
  CATALOGO_AGENTES,
  CHAVE_LEGADA_NEGOCIAR,
  FUSO_AGENTES,
  HISTORICO_POR_PAGINA,
  MODELOS_LISTADOS,
  PODE_LIGAR,
  VALORES_PERMISSAO,
  acoesEditaveis,
  aplicarDelegacoes,
  conferirDelegacoes,
  delegacoesDoModelo,
  ehModeloAgente,
  limiteDoDia,
  rotuloDaExecucao,
  valorDaAcao,
  type EstadoAgente,
  type ModeloAgente,
  type ModeloListado,
} from '../comum/agentes';
import { semSigilo } from '../comum/negociacao';
import { assincrono, erro, guardarCorretor, id } from './acesso';
import { linhaDoAgente, respostasDeHoje, tokensDoMes } from './agentes-dados';
import { atendenteDisponivel, conversasDoAtendente } from './atendente';
import { garantirIngressoAtendente, respostasHojeAtendente, tokensMesAtendente } from './atendente-dados';
import { contarPassagens } from './funil';
import { configDaConta, gravarConfigNegociador } from './negociacao';
import { slotDisponivel } from './negociador';
import { contaDoRequest, paginaPublicada, sincronizarTudo } from './vitrine';
import { conexaoDe, envelopesDeHoje, linhaDaPersona, resumoDaPersona } from './agente-parado';
import { fusoUtilizavel } from '../comum/fuso';

// Ajustes › Agentes (#296, M8; P18-Agentes): a lista dos agentes da conta, as permissões por ação, o limite
// diário e o uso, e o histórico do que cada um fez. Só do corretor da conta (papel `corretor` ou admin do
// app), com a conta resolvida. Aceitam escrita o Negociador e o Atendente do site (#294), sobre a mesma
// tabela `agentes_conta`; os ajustes, o "Testar" e as conversas do Atendente moram em `atendente.ts`.
//
// Sigilo (regra do dono): nenhuma resposta daqui traz valor de mandato (recuo, alvo, BATNA, teto
// estimado). Tudo o que sai passa por `semSigilo`, e o histórico só leva a decisão e o motivo, nunca a
// entrada ou a saída da IA.
//
// Delegação por verbo (B10, #370): cada agente traz `pode_ligar` e `delegacoes` (a lista de verbos com
// liga e desliga e os de cadeado), gravadas em `agentes_conta.permissoes` com chave = verbo. O `PATCH`
// recusa (422) delegar verbo com cadeado. O Porteiro entra na lista só como cartão: não age, não tem linha.
//
// O Meu agente (MCP) não tem interruptor nem limite: o app não sabe se a chamada veio da tela ou de um
// agente (permissoes.md: a credencial não chega à rota). O controle dele é o token, na plataforma.
export const agentesRotas = Router();
guardarCorretor(agentesRotas, ['/agentes']);

type Linha = Record<string, any>;

/** O cartão do Porteiro: só classifica, sem liga e desliga nem delegação (§ 10). Até o B11, "em breve". */
const porteiro = (persona: Awaited<ReturnType<typeof daPersona>>) => ({
  ...CARTAO_PORTEIRO,
  estado: 'em_breve' as EstadoAgente,
  pode_ligar: false,
  delegacoes: [],
  habilidades: [],
  contexto_liberado: [],
  nunca_entra: [],
  permissoes: [],
  limite: null,
  uso_mes: null,
  configurar: null,
  versao: 0,
  ...persona,
});

type Hoje = Promise<Record<string, any>[] | null>;

/**
 * A conexão do agente como usuário de serviço (Porteiro, Mensageiro e Negociador), o resumo do dia e o uso
 * (B12, #372): `conexao` `{ ativa, ultimo_sinal_em }` (ativa = deu sinal nas últimas 24 h e não está numa
 * queda aberta), `resumo_dia` (lidas, resolvidas sem você, escaladas, quedas de hoje e a frase) e `uso`
 * (`hoje` e `limite_dia`). Ativar a persona é da equipe da plataforma (B13).
 */
async function daPersona(req: Request, dados: HelperDados, conta: number, p: 'porteiro' | 'mensageiro' | 'negociador', hoje: Hoje) {
  const fuso = fusoUtilizavel(req.contexto?.fuso) ?? FUSO_AGENTES;
  const [linha, doDia] = await Promise.all([linhaDaPersona(dados, conta, p), hoje]);
  return { conexao: conexaoDe(linha), ...resumoDaPersona(p, linha, doDia, fuso) };
}

/** Um agente como a tela o desenha (o item de `GET /agentes` e a resposta do `PATCH`). */
async function agenteDaConta(req: Request, dados: HelperDados, conta: number, modelo: ModeloListado, hoje?: Hoje) {
  const doDia = () => (hoje ??= envelopesDeHoje(dados, conta, fusoUtilizavel(req.contexto?.fuso) ?? FUSO_AGENTES));
  if (modelo === 'porteiro') return porteiro(await daPersona(req, dados, conta, 'porteiro', doDia()));
  const def = CATALOGO_AGENTES[modelo];
  const linha = await linhaDoAgente(dados, conta, modelo);
  let estado: EstadoAgente = def.estado_fixo ?? 'desligado';
  let ia_disponivel: boolean | undefined;
  let bloqueio: 'pagina_fora_do_ar' | 'ia_indisponivel' | null | undefined;
  let limite: { dia: number; usados_hoje: number; min: number; max: number } | null = null;
  let uso_mes: { tokens: number | null; tokens_completo: boolean; custo_reais: null } | null = null;
  if (modelo === 'negociador') {
    // A fonte do "ligado" do Negociador continua sendo `config_negociador.ligado`.
    const [config, usados, tokens, ia] = await Promise.all([configDaConta(dados), respostasDeHoje(dados, conta), tokensDoMes(dados, conta), slotDisponivel(req.ia)]);
    estado = config.ligado ? 'ligado' : 'desligado';
    ia_disponivel = ia;
    limite = { dia: limiteDoDia(modelo, linha?.limite_dia)!, usados_hoje: usados, min: def.limite!.min, max: def.limite!.max };
    // O SDK 108 não expõe ao app o custo da IA em reais (ia.md; pedido ao shell 27): `null`, nunca zero.
    // Acima do teto de execuções somadas, `tokens` é `null` e `tokens_completo` é falso (agentes-dados.ts).
    uso_mes = { tokens: tokens.tokens, tokens_completo: tokens.completo, custo_reais: null };
  } else if (modelo === 'atendente_site') {
    // O "ligado" do Atendente é o de `agentes_conta`; o uso, as respostas gravadas pelo listener.
    const [usados, tokens, ia, pagina] = await Promise.all([respostasHojeAtendente(dados, conta), tokensMesAtendente(dados, conta), atendenteDisponivel(req.ia), paginaPublicada(dados, conta)]);
    estado = linha?.ligado ? 'ligado' : 'desligado';
    ia_disponivel = ia;
    bloqueio = !pagina ? 'pagina_fora_do_ar' : !ia ? 'ia_indisponivel' : null;
    limite = { dia: limiteDoDia(modelo, linha?.limite_dia)!, usados_hoje: usados, min: def.limite!.min, max: def.limite!.max };
    uso_mes = { tokens: tokens.tokens, tokens_completo: tokens.completo, custo_reais: null };
  }
  return semSigilo({
    modelo,
    nome: def.nome,
    estado,
    funcao: def.funcao,
    habilidades: def.habilidades,
    contexto_liberado: def.contexto_liberado,
    nunca_entra: def.nunca_entra,
    texto_estado: def.texto_estado,
    permissoes: def.acoes.map((a) => ({
      acao: a.acao,
      rotulo: a.rotulo,
      valor: a.editavel ? valorDaAcao(modelo, a.acao, linha?.permissoes) : a.fixo,
      editavel: a.editavel,
    })),
    pode_ligar: PODE_LIGAR[modelo],
    delegacoes: delegacoesDoModelo(modelo, linha?.permissoes),
    limite,
    uso_mes,
    configurar: def.configurar,
    ...(modelo === 'mensageiro' || modelo === 'negociador' ? await daPersona(req, dados, conta, modelo, doDia()) : {}),
    ...(ia_disponivel === undefined ? {} : { ia_disponivel }),
    ...(bloqueio === undefined ? {} : { bloqueio }),
    versao: Number(linha?.versao ?? 0),
  });
}

agentesRotas.get(
  '/agentes',
  assincrono(async (req, res) => {
    const dados = req.dados!;
    const conta = contaDoRequest(req);
    // Os envelopes de hoje, lidos uma vez para o resumo das três personas.
    const hoje = envelopesDeHoje(dados, conta, fusoUtilizavel(req.contexto?.fuso) ?? FUSO_AGENTES);
    const [agentes, precisa_de_voce] = await Promise.all([
      Promise.all(MODELOS_LISTADOS.map((m) => agenteDaConta(req, dados, conta, m, hoje))),
      contarPassagens(dados),
    ]);
    res.json({ agentes, precisa_de_voce });
  }),
);

/** Modelos que aceitam escrita nesta versão. O Mensageiro, só as delegações (B10). */
const GRAVAVEIS: ReadonlySet<ModeloAgente> = new Set(['negociador', 'atendente_site', 'mensageiro']);

agentesRotas.patch(
  '/agentes/:modelo',
  assincrono(async (req, res) => {
    const modelo = req.params.modelo;
    if (!ehModeloAgente(modelo) || !GRAVAVEIS.has(modelo)) return erro(res, 404, 'NAO_ENCONTRADO', 'Agente não encontrado.');
    const dados = req.dados!;
    const conta = contaDoRequest(req);
    const def = CATALOGO_AGENTES[modelo];
    const b = (req.body ?? {}) as Record<string, unknown>;
    const erros: string[] = [];
    if (!Number.isInteger(b.versao) || (b.versao as number) < 0) erros.push('versao: envie a versão que você leu.');
    if (b.ligado !== undefined && typeof b.ligado !== 'boolean') erros.push('ligado: use verdadeiro ou falso.');
    if (modelo === 'mensageiro') {
      // O Mensageiro chega com a conexão dos agentes: nesta versão só as delegações se gravam.
      for (const k of ['ligado', 'limite_dia', 'permissoes']) if (b[k] !== undefined) erros.push(`${k}: o Mensageiro ainda não tem este ajuste; só as ações delegadas.`);
    }
    let delegacoes: ReturnType<typeof conferirDelegacoes>['pares'] = [];
    if (b.delegacoes !== undefined) {
      const r = conferirDelegacoes(modelo, b.delegacoes);
      // Verbo com cadeado: recusa com o motivo em frase, antes de qualquer outra conferência (§ 5.1).
      if (r.cadeado) return res.status(422).json({ erro: true, codigo: 'NAO_DELEGAVEL', mensagem: r.cadeado, motivo: r.cadeado, detalhes: r.erros });
      erros.push(...r.erros);
      delegacoes = r.pares;
    }
    const valores: Record<string, unknown> = {};
    if (b.limite_dia !== undefined) {
      const lim = def.limite;
      if (!lim) erros.push('limite_dia: este agente não tem limite diário.');
      else if (b.limite_dia === null) valores.limite_dia = null;
      else if (!Number.isInteger(b.limite_dia) || (b.limite_dia as number) < lim.min || (b.limite_dia as number) > lim.max) {
        erros.push(`limite_dia: use um número inteiro de ${lim.min} a ${lim.max.toLocaleString('pt-BR')}.`);
      } else valores.limite_dia = b.limite_dia;
    }
    if (b.permissoes !== undefined) {
      const p = b.permissoes as Record<string, unknown>;
      const editaveis = acoesEditaveis(modelo);
      if (!p || typeof p !== 'object' || Array.isArray(p)) erros.push('permissoes: envie um objeto { ação: valor }.');
      else {
        for (const [acao, valor] of Object.entries(p)) {
          const conhecida = def.acoes.find((a) => a.acao === acao);
          if (!conhecida) erros.push(`permissoes.${acao}: ação desconhecida.`);
          else if (!editaveis.includes(acao)) erros.push(`permissoes.${acao}: esta ação é fixa (${conhecida.fixo}) e não muda.`);
          else if (!(VALORES_PERMISSAO as readonly unknown[]).includes(valor)) erros.push(`permissoes.${acao}: use ${VALORES_PERMISSAO.join(' ou ')}.`);
        }
      }
    }
    if (erros.length) return erro(res, 422, 'CAMPO_INVALIDO', 'Confira os ajustes do agente.', erros);

    // Concorrência otimista: a versão lida tem de ser a gravada (0 = a linha ainda não existe).
    const linha = await linhaDoAgente(dados, conta, modelo);
    const atual = Number(linha?.versao ?? 0);
    const conflito = () =>
      res.status(409).json({ erro: true, codigo: 'VERSAO_CONFLITO', mensagem: 'Alguém mudou estes ajustes agora. Recarregamos para você.', versao: atual });
    if (b.versao !== atual) return conflito();

    // Atendente do site: liga só com a Página no ar; o "ligado" é desta tabela.
    if (modelo === 'atendente_site' && typeof b.ligado === 'boolean') {
      if (b.ligado && !(await paginaPublicada(dados, conta))) return erro(res, 422, 'PAGINA_FORA_DO_AR', 'Publique a Página antes de ligar o Atendente.');
      valores.ligado = b.ligado;
    }

    const quem = req.contexto?.usuario.id ?? null;
    const agora = new Date().toISOString();
    if (b.permissoes !== undefined || delegacoes.length) {
      let p: Linha = { ...((linha?.permissoes as Linha | null) ?? {}), ...((b.permissoes as Linha | undefined) ?? {}) };
      // A chave antiga do Negociador é a mesma delegação de `negociar`: mudar por ela marca quem mudou.
      const legada = (b.permissoes as Linha | undefined)?.[CHAVE_LEGADA_NEGOCIAR];
      if (modelo === 'negociador' && legada !== undefined && !delegacoes.some(([v]) => v === 'negociar')) delegacoes.push(['negociar', legada === 'faz_sozinho']);
      p = aplicarDelegacoes(p, delegacoes, quem, agora);
      valores.permissoes = p;
    }
    if (Object.keys(valores).length) {
      const gravar = { ...valores, versao: atual + 1, atualizado_por_id: quem };
      if (linha) {
        const salva = await dados.atualizarSe('agentes_conta', Number(linha.id), gravar, { versao: atual });
        if (!salva) return conflito();
      } else {
        try {
          await dados.criar('agentes_conta', { modelo, ligado: false, permissoes: {}, ...gravar });
        } catch (e) {
          // Outra tela criou a linha no meio: é o mesmo conflito de versão.
          if ((e as { code?: string })?.code === '23505') return conflito();
          throw e;
        }
      }
    }
    // O interruptor do Negociador grava na configuração dele, pelo mesmo caminho do PUT /negociador/config.
    if (modelo === 'negociador' && typeof b.ligado === 'boolean') await gravarConfigNegociador(req, await configDaConta(dados), { ligado: b.ligado });
    // Atendente: na primeira vez que liga, o endereço de entrada; com a Página no ar, a vitrine leva o
    // estado novo (ligado, limite). Desligar não revoga o endereço: a vitrine sem `atendente` já faz o
    // handler responder 404.
    if (modelo === 'atendente_site' && Object.keys(valores).length) {
      await garantirIngressoAtendente(req, conta);
      if (await paginaPublicada(dados, conta)) await sincronizarTudo(req);
    }
    res.json(await agenteDaConta(req, dados, conta, modelo));
  }),
);

agentesRotas.get(
  '/agentes/:modelo/historico',
  assincrono(async (req, res) => {
    const modelo = req.params.modelo;
    if (!ehModeloAgente(modelo)) return erro(res, 404, 'NAO_ENCONTRADO', 'Agente não encontrado.');
    const pagina = id(req.query.pagina) ?? 1;
    const dados = req.dados!;
    const conta = contaDoRequest(req);
    if (modelo === 'atendente_site') return res.json(await conversasDoAtendente(dados, conta, pagina));
    if (modelo !== 'negociador') return res.json({ itens: [], pagina, total: 0, tem_mais: false });
    const r = await dados.listar('negociador_execucoes', {
      filtros: { conta_id: conta },
      ordenar: 'id',
      ordem: 'desc',
      pagina,
      por_pagina: HISTORICO_POR_PAGINA,
    });
    // O nome do cliente vem do contato da negociação, como em "Precisa de você".
    const nids = [...new Set(r.dados.map((e) => Number(e.negociacao_id)))];
    const negociacoes = nids.length ? await dados.varrerTudo('negociacoes', { filtros: { conta_id: conta, id: nids.join(',') }, maximo: nids.length }) : [];
    const cids = [...new Set(negociacoes.map((n) => Number(n.contato_id)).filter(Boolean))];
    const contatos = cids.length ? await dados.varrerTudo('contatos', { filtros: { conta_id: conta, id: cids.join(',') }, maximo: cids.length }) : [];
    const contatoDa = new Map(negociacoes.map((n) => [Number(n.id), Number(n.contato_id)]));
    const nome = new Map(contatos.map((c) => [Number(c.id), String(c.nome ?? '')]));
    const total = Number(r.total ?? 0);
    res.json(
      semSigilo({
        // Só a decisão e o motivo: sem valores em reais, sem a entrada ou a saída da IA, sem mandato.
        itens: r.dados.map((e) => ({
          em: e.criado_em,
          negociacao_id: Number(e.negociacao_id),
          cliente_nome: nome.get(contatoDa.get(Number(e.negociacao_id)) ?? 0) || 'Cliente',
          decisao: e.decisao,
          bloqueado_por: e.bloqueado_por ?? null,
          rotulo: rotuloDaExecucao(e),
        })),
        pagina,
        total,
        tem_mais: pagina * HISTORICO_POR_PAGINA < total,
      }),
    );
  }),
);
