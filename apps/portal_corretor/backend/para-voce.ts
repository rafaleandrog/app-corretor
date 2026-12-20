import '@urbiverso/sdk/express';
import { Router, type Request, type Response } from 'express';
import type { HelperDados } from '@urbiverso/sdk';
import {
  DECISOES,
  dentroDaJanela,
  janelaDesfazer,
  ordenarDecisoes,
  tituloDaAcao,
  trilha,
  type Decisao,
  type Efeito,
} from '../comum/envelope';
import { diaCivil, horaNoFuso, instanteNoDia } from '../comum/fuso';
import { iso } from '../comum/funil';
import { assincrono, erro, guardarCorretor, id } from './acesso';

// "Para você" e "Os agentes fizeram hoje" (B8; `specs/fluxo_de_negocio.md` § 8). Leitura do que espera o
// corretor e do que o app fez sozinho hoje, a decisão do corretor e o Desfazer. Só o corretor da conta (o
// negociador humano não lê, e o Meu agente não decide: as rotas são `auxiliar_de_tela` no manifesto, fora do
// MCP). Tudo por `req.dados`: ação de outra conta é "não encontrada".

type Linha = Record<string, any>;

export const paraVoceRotas: Router = Router();
guardarCorretor(paraVoceRotas, ['/para-voce']);

/** Estados que esperam o corretor. */
const ESPERAM = 'escalada,proposta';
/** A conversa colada (canal `app`) espera na tela do Novo cliente rápido, não aqui (B15): fora de "Para você" e da contagem. */
const DA_CONVERSA_COLADA = { estado: ESPERAM, canal: 'app', 'decidido_em[nulo]': 'true' };
const colada = (a: Record<string, any>) => a.canal === 'app';
/** Teto de cartões lidos de uma vez; `total` é sempre a contagem real. */
const MAX_DECISOES = 200;
const MAX_FEITAS = 100;

const eu = (req: Request) => req.contexto!.usuario.id;
const fusoDe = (req: Request) => req.contexto?.fuso || 'America/Sao_Paulo';
const nomeDe = (c: Linha | undefined) => (c && !c.anonimizado_em && c.nome ? String(c.nome) : null);

/** "N decisões esperam você" (Início, I3): a contagem real, sem teto. */
export async function decisoesPendentes(dados: HelperDados): Promise<number> {
  const [todas, coladas] = await Promise.all([
    dados.listar('acoes_agente', { filtros: { estado: ESPERAM, 'decidido_em[nulo]': 'true' }, por_pagina: 1 }),
    dados.listar('acoes_agente', { filtros: DA_CONVERSA_COLADA, por_pagina: 1 }),
  ]);
  return todas.total - coladas.total;
}

async function contatosDe(dados: HelperDados, acoes: Linha[]): Promise<Map<number, Linha>> {
  const ids = [...new Set(acoes.map((a) => Number(a.refs?.contato_id)).filter((n) => Number.isInteger(n) && n > 0))];
  if (!ids.length) return new Map();
  const linhas = await dados.varrerTudo('contatos', { filtros: { id: ids.join(',') }, maximo: ids.length });
  return new Map(linhas.map((c) => [Number(c.id), c]));
}

function cartao(a: Linha, contato: Linha | undefined) {
  const nome = nomeDe(contato);
  const sugestao = a.sugestao && typeof a.sugestao === 'object' ? { texto: a.sugestao.texto ?? null, valor_c: a.sugestao.valor_c ?? null } : { texto: null, valor_c: null };
  const acoes = [...(sugestao.texto ? ['ver_e_enviar'] : []), 'escrever_eu', ...(contato?.telefone && !contato.anonimizado_em ? ['ligar'] : []), 'descartar'];
  return {
    id: Number(a.id),
    agente: a.agente,
    verbo: a.tipo_acao,
    estado: a.estado,
    titulo: nome ? tituloDaAcao(a.tipo_acao, nome) : (a.titulo ?? tituloDaAcao(a.tipo_acao, 'cliente')),
    resumo: a.resumo ?? null,
    sugestao,
    por_que_parou: a.por_que_parou ?? null,
    trilha: trilha(a as never, nome),
    urgencia: a.urgencia ?? null,
    prazo_ate: iso(a.prazo_ate),
    acoes,
    refs: a.refs ?? {},
  };
}

/** O cartão de "fizeram hoje": o que o app fez sozinho e se ainda dá para desfazer. */
function feita(a: Linha, contato: Linha | undefined, fuso: string) {
  const nome = nomeDe(contato);
  // A decisão do corretor (assumida ou descartada) não tem Desfazer; sem `feito_em` (descartada), vale a hora da decisão.
  const decidida = Boolean(a.decidido_em);
  const quando = a.feito_em ?? iso(a.decidido_em);
  const hora = quando ? horaNoFuso(quando, fuso) : '';
  const janela = decidida
    ? { tipo: null, ate: null, texto: a.estado === 'recusada' ? `descartada às ${hora}` : `feita às ${hora}` }
    : janelaDesfazer(a as never, hora);
  const vale = dentroDaJanela(janela as never);
  return {
    id: Number(a.id),
    agente: a.agente,
    verbo: a.tipo_acao,
    estado: a.estado,
    titulo: a.titulo ?? tituloDaAcao(a.tipo_acao, nome ?? 'cliente'),
    resumo: a.resumo ?? null,
    feito_em: a.feito_em,
    refs: a.refs ?? {},
    desfazer: vale ? { tipo: janela.tipo, ate: janela.ate } : { tipo: null, ate: null, texto: janela.texto ?? `feita às ${hora}` },
  };
}

const comoTexto = (a: Linha): Linha & { id: number } => ({ ...a, id: Number(a.id), prazo_ate: iso(a.prazo_ate), recebido_em: iso(a.recebido_em), feito_em: iso(a.feito_em) });
const esperaOCorretor = (a: Linha) => !a.decidido_em && ESPERAM.split(',').includes(a.estado);

/**
 * Os até `MAX_DECISOES` cartões mais urgentes, na ordem de `ordenarDecisoes`. O vocabulário só ordena por uma
 * coluna, e `prazo_ate` sozinho não basta (é `recebido_em` + 1 h, 8 h ou 120 h conforme a urgência: um `hoje`
 * antigo vence antes de um `agora` recente). Então lê por faixa de urgência, da mais urgente para a menos, cada
 * uma pelo prazo (dentro da faixa, prazo e chegada andam juntos), e para quando enche.
 */
async function maisUrgentes(dados: HelperDados): Promise<Linha[]> {
  const faixas: Record<string, string>[] = [
    { urgencia: 'agora' }, { urgencia: 'hoje' }, { urgencia: 'esta_semana' }, { urgencia: 'sem_pressa' }, { 'urgencia[nulo]': 'true' },
  ];
  const lidas: Linha[] = [];
  // As da conversa colada saem da leitura; pede-se a mais o tanto que há delas, para não faltar cartão.
  const coladas = (await dados.listar('acoes_agente', { filtros: DA_CONVERSA_COLADA, por_pagina: 1 })).total;
  for (const faixa of faixas) {
    if (lidas.length >= MAX_DECISOES) break;
    const semPrazo = 'urgencia[nulo]' in faixa || faixa.urgencia === 'sem_pressa';
    const r = await dados.listar('acoes_agente', {
      filtros: { estado: ESPERAM, 'decidido_em[nulo]': 'true', ...faixa }, ordenar: semPrazo ? 'recebido_em' : 'prazo_ate', ordem: 'asc', por_pagina: MAX_DECISOES - lidas.length + coladas,
    });
    lidas.push(...r.dados.filter((a) => !colada(a)).slice(0, MAX_DECISOES - lidas.length));
  }
  return lidas;
}

paraVoceRotas.get(
  '/para-voce',
  assincrono(async (req: Request, res) => {
    const dados = req.dados!;
    const fuso = fusoDe(req);
    const inicioDoDia = instanteNoDia(diaCivil(new Date(), fuso), 0, fuso).toISOString();
    const [esperam, total, feitas] = await Promise.all([
      maisUrgentes(dados),
      decisoesPendentes(dados),
      dados.listar('acoes_agente', {
        filtros: { estado: 'executada,desfeita', 'feito_em[gte]': inicioDoDia, 'decidido_em[nulo]': 'true' }, ordenar: 'feito_em', ordem: 'desc', por_pagina: MAX_FEITAS,
      }),
    ]);
    const contatos = await contatosDe(dados, [...esperam, ...feitas.dados]);
    const itens = ordenarDecisoes(esperam.map(comoTexto)).map((a) => cartao(a, contatos.get(Number(a.refs?.contato_id))));
    const fizeram_hoje = feitas.dados.map(comoTexto).map((a) => feita(a, contatos.get(Number(a.refs?.contato_id)), fuso));
    res.json({ decisoes: { total, itens }, fizeram_hoje, fizeram_hoje_total: feitas.total });
  }),
);

/**
 * Uma ação da conta (o `api` do evento `entrada_recebida`): o mesmo cartão da lista. A que espera o
 * corretor vem como em `decisoes.itens`; as outras, como em `fizeram_hoje`. Sem o efeito, sem o texto da
 * entrada e sem nada do mandato. De outra conta, ou inexistente: 404.
 */
paraVoceRotas.get(
  '/para-voce/:id',
  assincrono(async (req: Request, res) => {
    const aid = id(req.params.id);
    const dados = req.dados!;
    const a = aid ? await dados.buscar('acoes_agente', aid) : null;
    if (!a) return erro(res, 404, 'NAO_ENCONTRADO', 'Ação não encontrada.');
    const contato = (await contatosDe(dados, [a])).get(Number(a.refs?.contato_id));
    const linha = comoTexto(a);
    res.json(esperaOCorretor(linha) ? cartao(linha, contato) : feita(linha, contato, fusoDe(req)));
  }),
);

/** 409 com a frase do porquê (`motivo`), como a tela mostra. */
const conflito = (res: Response, codigo: string, motivo: string) => res.status(409).json({ erro: true, codigo, mensagem: motivo, motivo });

paraVoceRotas.post(
  '/para-voce/:id/decidir',
  assincrono(async (req: Request, res) => {
    const aid = id(req.params.id);
    const corpo = (req.body ?? {}) as Record<string, unknown>;
    const decisao = corpo.decisao as Decisao;
    if (!(DECISOES as readonly string[]).includes(String(decisao))) return erro(res, 422, 'DADOS_INVALIDOS', 'A decisão é enviar, assumir ou descartar.');
    if (corpo.texto !== undefined && corpo.texto !== null && (typeof corpo.texto !== 'string' || corpo.texto.length > 2000)) {
      return erro(res, 422, 'DADOS_INVALIDOS', 'O texto tem até 2000 caracteres.');
    }
    const dados = req.dados!;
    const a = aid ? await dados.buscar('acoes_agente', aid) : null;
    if (!a) return erro(res, 404, 'NAO_ENCONTRADO', 'Decisão não encontrada.');
    if (a.decidido_em || !ESPERAM.split(',').includes(a.estado) || a.canal === 'app') return conflito(res, 'JA_DECIDIDA', 'Esta decisão já foi tomada.');
    // Enviar executa a sugestão do agente (Ver e enviar). Neste bloco ainda não há agente e nenhuma decisão traz
    // texto pronto: o envio ao cliente entra com o Mensageiro e o Negociador (B11).
    if (decisao === 'enviar') return conflito(res, 'SEM_SUGESTAO', 'Ainda não há texto pronto para enviar nesta decisão: use Escrever eu.');
    const agora = new Date().toISOString();
    const estado = decisao === 'descartar' ? 'recusada' : 'executada';
    const feita = await dados.atualizarSe(
      'acoes_agente', aid!,
      { estado, decisao, aprovado_por_id: eu(req), decidido_em: agora, ...(estado === 'executada' ? { feito_em: agora } : {}) },
      { estado: a.estado, 'decidido_em[nulo]': 'true' },
    );
    if (!feita) return conflito(res, 'JA_DECIDIDA', 'Esta decisão acabou de ser tomada por outra tela.');
    res.json({ id: aid, estado });
  }),
);

/** Erro que vira 409 com a frase, de dentro da transação do Desfazer. */
class Conflito extends Error {}

/** Outras linhas do cliente além das que o próprio cadastro criou: se houver, alguém mexeu depois. */
async function mexeramNoCliente(trx: HelperDados, contatoId: number, efeito: Efeito): Promise<boolean> {
  const proprias: Record<string, number[]> = {
    atividades: efeito.atividade ? [efeito.atividade.id] : [],
    negocios: efeito.negocio ? [efeito.negocio.id] : [],
    linha_do_tempo: efeito.linhas_do_tempo ?? [],
  };
  for (const tabela of ['atividades', 'negocios', 'linha_do_tempo', 'envios', 'selecoes', 'acessos_cliente', 'conversas', 'negociacoes']) {
    // As removidas também contam (alguém mexeu); `removidos` só nas tabelas com soft delete.
    const removidos = ['atividades', 'negocios', 'conversas'].includes(tabela) ? { removidos: 'incluir' as const } : {};
    const linhas = await trx.varrerTudo(tabela, { filtros: { contato_id: contatoId }, ...removidos, maximo: 1000 });
    if (linhas.some((l) => !(proprias[tabela] ?? []).includes(Number(l.id)))) return true;
  }
  return false;
}

/**
 * Trava a linha (`SELECT … FOR UPDATE`, banco-de-dados.md § buscar-travar) sem conferir nada: quem edita ou conclui
 * depois espera o COMMIT. Linha ausente devolve null, e nada fica travado.
 */
async function travar(trx: HelperDados, tabela: string, m: { id: number; atualizado_em: string | null } | undefined): Promise<Linha | null> {
  return m ? trx.buscar(tabela, m.id, { travar: true }) : null;
}

/** A linha travada ainda é a que o app deixou (existe e o `atualizado_em` não mudou)? Sem marca (`m` ausente), não há o que conferir. */
function intacta(m: { id: number; atualizado_em: string | null } | undefined, l: Linha | null): Linha | null {
  if (!m) return null;
  if (!l) throw new Conflito('O que o app criou já foi removido.');
  if (iso(l.atualizado_em) !== m.atualizado_em) throw new Conflito('Alguém mexeu depois: desfaça pela ficha.');
  return l;
}

paraVoceRotas.post(
  '/para-voce/:id/desfazer',
  assincrono(async (req: Request, res) => {
    const aid = id(req.params.id);
    const dados = req.dados!;
    const a = aid ? await dados.buscar('acoes_agente', aid) : null;
    if (!a) return erro(res, 404, 'NAO_ENCONTRADO', 'Ação não encontrada.');
    if (a.estado === 'desfeita') return conflito(res, 'JA_DESFEITA', 'Esta ação já foi desfeita.');
    const feitoEm = iso(a.feito_em);
    const janela = janelaDesfazer({ ...a, feito_em: feitoEm } as never, feitoEm ? horaNoFuso(feitoEm, fusoDe(req)) : '');
    if (a.decidido_em || janela.tipo === null) return conflito(res, 'SEM_DESFAZER', 'Esta ação não tem Desfazer.');
    if (janela.tipo === 'revogar_link') return conflito(res, 'SEM_DESFAZER', 'Revogue o link pela ficha do cliente.');
    if (!dentroDaJanela(janela)) return conflito(res, 'FORA_DA_JANELA', `Passou o prazo do Desfazer (até ${horaNoFuso(janela.ate!, fusoDe(req))}).`);
    const efeito = (a.efeito ?? {}) as Efeito;
    const agora = new Date().toISOString();
    try {
      await dados.transaction(async (trx: HelperDados) => {
        if (a.tipo_acao === 'cadastrar') {
          // Remove (soft delete) o que o cadastro criou, só se ninguém mexeu depois. Primeiro trava as três linhas que
          // existirem, sempre na mesma ordem (contato, negócio, tarefa), antes de qualquer conferência (`atualizado_em`,
          // status, `mexeramNoCliente`); só então confere e remove. Assim, os 409 deste bloco saem com as linhas
          // já travadas, e a transação as solta ao sair; os 409 da rota antes da transação (já desfeita, sem Desfazer,
          // fora da janela) não chegam aqui. A varredura de `mexeramNoCliente` enxerga o que outra transação já commitou.
          const [lContato, lNegocio, lTarefa] = [
            await travar(trx, 'contatos', efeito.contato),
            await travar(trx, 'negocios', efeito.negocio),
            await travar(trx, 'atividades', efeito.atividade),
          ];
          const contato = intacta(efeito.contato, lContato);
          const negocio = intacta(efeito.negocio, lNegocio);
          const tarefa = intacta(efeito.atividade, lTarefa);
          if (!contato) throw new Conflito('Não há cadastro a desfazer.');
          if (tarefa && tarefa.status !== 'pendente') throw new Conflito('A tarefa do cliente já foi tratada: desfaça pela ficha.');
          if (await mexeramNoCliente(trx, Number(contato.id), efeito)) throw new Conflito('O cliente já tem outros registros: desfaça pela ficha.');
          if (tarefa) await trx.remover('atividades', Number(tarefa.id), eu(req));
          if (negocio) await trx.remover('negocios', Number(negocio.id), eu(req));
          await trx.remover('contatos', Number(contato.id), eu(req));
        } else if (a.tipo_acao === 'lembrar') {
          // Cancela a tarefa do lembrete (não há agendamento à parte: a tarefa é o lembrete). É a única linha do
          // efeito: travada antes de conferir, ninguém a conclui entre a conferência e esta escrita.
          const tarefa = intacta(efeito.atividade, await travar(trx, 'atividades', efeito.atividade));
          if (!tarefa || tarefa.status !== 'pendente') throw new Conflito('O lembrete já foi tratado.');
          await trx.atualizar('atividades', Number(tarefa.id), { status: 'cancelada' });
        } else {
          throw new Conflito('Esta ação não tem Desfazer.');
        }
        const ok = await trx.atualizarSe('acoes_agente', aid!, { estado: 'desfeita', desfeito_em: agora, desfeito_por_id: eu(req) }, { estado: 'executada' });
        if (!ok) throw new Conflito('Esta ação acabou de mudar em outra tela.');
      });
    } catch (e) {
      if (e instanceof Conflito) return conflito(res, 'NAO_DESFEITA', e.message);
      throw e;
    }
    res.json({ id: aid, estado: 'desfeita' });
  }),
);
