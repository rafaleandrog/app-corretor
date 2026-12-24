import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import schema from '../schema.json';
import manifesto from '../manifesto.json';
import { rotas } from '../backend/rotas';
import { MAXIMO_EXECUCOES_MES } from '../backend/agentes-dados';
import {
  CATALOGO_AGENTES,
  DELEGACOES_POR_MODELO,
  MODELOS_AGENTE,
  MODELOS_LISTADOS,
  MOTIVO_CADEADO,
  NUNCA_DELEGAVEIS,
  PODE_LIGAR,
  VERBOS_SEM_ESCOLHA,
  decidirExecucao,
  delegacoesDoModelo,
  inicioDoDiaNoFuso,
  linhaDosAgentes,
  rotuloDaExecucao,
} from '../comum/agentes';
import { gravarEnvelope } from '../backend/envelope';
import { MENU_AJUSTES, itemDoMenu, linhaDeEstado } from '../comum/ajustes';
import { vazamentos, type MandatoMotor } from '../comum/negociador';
import { BancoFalso, comServidor, type Ator, type Unico } from './apoio';

// Ajustes › Agentes (#296, M8; P18-Agentes): a lista dos quatro agentes, as permissões por ação, o limite
// diário do Negociador com o uso do dia e do mês, o histórico, o isolamento entre contas e o sigilo do
// mandato (recuo, alvo e BATNA nunca chegam a estas rotas).

const EM_ANDAMENTO = (schema.tabelas.negociacoes.unicos as unknown[]).find((u) => !Array.isArray(u)) as Exclude<Unico, string>;
const UNICOS: Record<string, Unico[]> = {
  negociacoes: [EM_ANDAMENTO, 'codigo'],
  mandatos_negociacao: ['negociacao_id+versao'],
  playbook_objecoes: ['categoria+origem'],
  config_negociador: ['chave'],
  agentes_conta: ['modelo'],
};

const PEDIDO = 150_000_000;
const ALVO = 145_000_000;
const RECUO = 136_000_000;
const BATNA = 'Manter anunciado por sessenta dias e esperar a proposta do vizinho do terceiro andar';
const MANDATO = {
  preco_pedido_c: PEDIDO,
  alvo_c: ALVO,
  recuo_c: RECUO,
  batna_vendedor: BATNA,
  concessoes: [{ item: 'prazo de entrega de 90 dias', limite: '90 dias', contrapartida: 'entrada de 30%' }],
  validade: '2099-12-31',
  autonomia: 'pergunta_antes',
};
const MOTOR: MandatoMotor = { ...MANDATO, passo_max_pct: 0.4, rodadas_max: 4, autorizacao_proprietario: null };

function eventosFalsos() {
  const publicados: { tipo: string; payload: Record<string, unknown> }[] = [];
  return { publicados, publicar: async (tipo: string, payload: Record<string, unknown>) => (publicados.push({ tipo, payload }), { id: publicados.length }) };
}

/** Dublê de `req.ia`: conta as chamadas e devolve uma resposta de objeção, sem valores. */
function iaFalsa() {
  const chamadas: unknown[] = [];
  return {
    chamadas,
    estadoSlot: async (slot: string) => ({ pedido: slot, efetivo: { slot, origem: 'global' }, backup: null }),
    consultar: async (o: unknown) => {
      chamadas.push(o);
      return {
        dados: { objecao: null, interesses_identificados: [], teto_estimado_comprador_c: null, fonte_estimativa: null, movimento: 'responder_objecao', contraproposta: null, mensagem: 'Entendo. Posso te mostrar o que o imóvel tem de diferente?', passar_ao_corretor: false, motivo: null, resumo_rodada: null },
        modelo: 'teste',
        tokens_entrada: 100,
        tokens_saida: 50,
        duracao_ms: 10,
      };
    },
  };
}

type Chamar = (metodo: string, caminho: string, corpo?: unknown) => Promise<{ status: number; corpo: any }>;

async function base(banco: BancoFalso, conta: number) {
  const d = banco.dados(conta);
  const contato = await d.criar('contatos', { nome: `Ana ${conta}`, telefone: '+5561988887777' });
  const negocio = await d.criar('negocios', { contato_id: contato.id, titulo: 'Compra apto', pipeline: 'compra', etapa_id: 1, responsavel_id: 1 });
  const imovel = await d.criar('imoveis', { codigo: 'IM-0001', titulo: 'Apto Asa Sul', preco_c: PEDIDO });
  return { contato, negocio, imovel };
}

async function negociacaoCom(chamar: Chamar, b: Awaited<ReturnType<typeof base>>, mandato: Record<string, unknown> | null = MANDATO) {
  const n = await chamar('POST', '/negociacoes', { negocio_id: b.negocio.id, imovel_id: b.imovel.id });
  assert.equal(n.status, 201, JSON.stringify(n.corpo));
  if (mandato) {
    const m = await chamar('PUT', `/negociacoes/${n.corpo.id}/mandato`, mandato);
    assert.equal(m.status, 200, JSON.stringify(m.corpo));
  }
  return n.corpo.id as number;
}

/** Uma execução do Negociador gravada direto no banco (com tokens: conta como resposta). */
async function execucao(banco: BancoFalso, conta: number, nid: number, extra: Record<string, unknown> = {}) {
  return banco.dados(conta).criar('negociador_execucoes', { negociacao_id: nid, decisao: 'descartada', tokens_entrada: 100, tokens_saida: 50, ...extra });
}

/** Nenhum valor nem texto do mandato numa resposta. */
function semMandato(rotulo: string, corpo: unknown) {
  const json = JSON.stringify(corpo);
  for (const marca of [String(RECUO), String(ALVO), 'vizinho do terceiro', 'recuo_c', 'alvo_c', 'batna_vendedor', 'teto_estimado_comprador_c', '1.360.000', '1.450.000']) {
    assert.ok(!json.includes(marca), `${rotulo} trouxe ${marca}`);
  }
  const textos: string[] = [];
  const juntar = (v: unknown): void => {
    if (typeof v === 'string') textos.push(v);
    else if (Array.isArray(v)) v.forEach(juntar);
    else if (v && typeof v === 'object') Object.values(v).forEach(juntar);
  };
  juntar(corpo);
  // Os rótulos fixos do catálogo nomeiam o que nunca entra ("Seu mínimo, seu alvo e a BATNA…"): são nomes, não valores.
  const fixos = new Set(Object.values(CATALOGO_AGENTES).flatMap((m) => [...m.nunca_entra, ...m.acoes.map((a) => a.rotulo), ...m.habilidades]));
  for (const t of textos.filter((x) => !fixos.has(x))) assert.deepEqual(vazamentos(t, MOTOR, [PEDIDO]), [], `${rotulo}: ${t}`);
}

const A: Ator = { usuario: 1, conta: 100, papeis: ['corretor'] };
const B: Ator = { usuario: 2, conta: 200, papeis: ['corretor'] };

// ------------------------------------------------------------------------------------------------

test('catálogo: quatro modelos na ordem da grade, Negociador com as três ações e o limite de 1 a 1000 (padrão 300)', () => {
  assert.deepEqual([...MODELOS_AGENTE], ['negociador', 'meu_agente', 'atendente_site', 'mensageiro']);
  const n = CATALOGO_AGENTES.negociador;
  assert.deepEqual(n.acoes.map((a) => [a.acao, a.editavel]), [['enviar_contraproposta', true], ['aceitar_acordo', false], ['abaixo_do_recuo', false]]);
  assert.deepEqual(n.limite, { padrao: 300, min: 1, max: 1000 });
  assert.deepEqual(n.nunca_entra.slice(0, 2), ['Seu mínimo, seu alvo e a BATNA aparecendo para o cliente, na Página ou no Portal', 'Dados de outros clientes']);
  // O Meu agente não tem interruptor nem limite: o controle é o token (permissoes.md).
  assert.equal(CATALOGO_AGENTES.meu_agente.limite, null);
  assert.deepEqual(CATALOGO_AGENTES.meu_agente.acoes, []);
  assert.match(CATALOGO_AGENTES.meu_agente.texto_estado!, /equipe da plataforma/);
  // O schema aceita os quatro, e a tabela nova é segregada e restrita.
  const t = (schema.tabelas as Record<string, any>).agentes_conta;
  assert.equal(t.segregada_por_conta, true);
  assert.equal(t.acesso_externo, 'restrito');
  // B12: a linha da persona Porteiro (sinal, quedas e uso do dia) mora na mesma tabela.
  assert.deepEqual(t.colunas.modelo.opcoes, [...MODELOS_AGENTE, 'porteiro']);
  assert.deepEqual(t.colunas.limite_dia.intervalo, { min: 1, max: 1000 });
});

test('rótulos do histórico e linha do menu', () => {
  assert.equal(rotuloDaExecucao({ decisao: 'pendente' }), 'Sugeriu contraproposta');
  assert.equal(rotuloDaExecucao({ decisao: 'passagem' }), 'Passou a você: limite do mandato');
  assert.equal(rotuloDaExecucao({ decisao: 'passagem', bloqueado_por: 'limite_diario' }), 'Passou a você: limite diário');
  assert.equal(rotuloDaExecucao({ decisao: 'passagem', bloqueado_por: 'ABAIXO_DO_RECUO' }), 'Bloqueado pela validação: piso do mandato');
  assert.equal(linhaDosAgentes([{ modelo: 'negociador', estado: 'ligado' }, { modelo: 'meu_agente', estado: 'ativacao_assistida' }, { modelo: 'atendente_site', estado: 'em_breve' }, { modelo: 'mensageiro', estado: 'em_breve' }]), '1 ligado · 2 em breve');
  assert.equal(linhaDeEstado('agentes', {}), 'quem trabalha com você');
  assert.deepEqual(MENU_AJUSTES.map((a) => a.label), ['Seu perfil', 'Horário de atendimento', 'Privacidade', 'Agentes', 'Negociador', 'Equipe', 'WhatsApp', 'Instagram e Canva', 'Avisos', 'Funil e abordagens']);
  // R5-21: o Negociador voltou a ser item do menu.
  assert.equal(itemDoMenu('negociador'), 'negociador');
  assert.equal(itemDoMenu('mensageiro'), 'agentes');
  assert.equal(itemDoMenu('conexoes'), 'instagram');
  // O dia começa às 00:00 de Brasília: 03:00 em UTC.
  assert.equal(inicioDoDiaNoFuso('America/Sao_Paulo', '2026-12-03'), '2026-12-03T03:00:00.000Z');
  assert.equal(inicioDoDiaNoFuso('America/Sao_Paulo', undefined, new Date('2026-12-04T02:00:00Z')), '2026-12-03T03:00:00.000Z');
});

test('GET /agentes: os quatro modelos e os estados; o Negociador segue config_negociador.ligado', async () => {
  const banco = new BancoFalso(UNICOS);
  const ev = eventosFalsos();
  await comServidor(rotas, { ...A, extras: { eventos: ev, ia: iaFalsa() } }, banco, {}, async (chamar) => {
    let r = await chamar('GET', '/agentes');
    assert.equal(r.status, 200, JSON.stringify(r.corpo));
    // B10: o Porteiro entra no fim da lista, só como cartão (sem liga e desliga).
    assert.deepEqual(r.corpo.agentes.map((a: any) => [a.modelo, a.estado]), [['negociador', 'ligado'], ['meu_agente', 'ativacao_assistida'], ['atendente_site', 'desligado'], ['mensageiro', 'em_breve'], ['porteiro', 'em_breve']]);
    const neg = r.corpo.agentes[0];
    assert.deepEqual(neg.limite, { dia: 300, usados_hoje: 0, min: 1, max: 1000 });
    assert.deepEqual(neg.uso_mes, { tokens: 0, tokens_completo: true, custo_reais: null }, 'custo em reais é null, nunca zero');
    assert.equal(neg.ia_disponivel, true);
    assert.equal(neg.configurar, 'ajustes?aba=negociador');
    assert.deepEqual(neg.permissoes.map((p: any) => [p.acao, p.valor, p.editavel]), [['enviar_contraproposta', 'pergunta_antes', true], ['aceitar_acordo', 'Sempre você', false], ['abaixo_do_recuo', 'Nunca', false]]);
    assert.equal(neg.versao, 0);
    // O Atendente do site (#294) tem limite e uso; os outros dois, não.
    for (const outro of r.corpo.agentes.slice(1).filter((x: any) => x.modelo !== 'atendente_site')) {
      assert.equal(outro.limite, null, outro.modelo);
      assert.equal(outro.uso_mes, null, outro.modelo);
    }
    assert.equal(r.corpo.precisa_de_voce, 0);
    // Desligado na tela do Negociador: a tela Agentes mostra desligado.
    assert.equal((await chamar('PUT', '/negociador/config', { ligado: false })).status, 200);
    r = await chamar('GET', '/agentes');
    assert.equal(r.corpo.agentes[0].estado, 'desligado');
  });
  // IA indisponível na instância: o GET diz isso (a tela mostra a frase).
  const semIa = { estadoSlot: async (slot: string) => ({ pedido: slot, efetivo: null, backup: null }) };
  await comServidor(rotas, { ...A, extras: { eventos: ev, ia: semIa } }, banco, {}, async (chamar) => {
    assert.equal((await chamar('GET', '/agentes')).corpo.agentes[0].ia_disponivel, false);
  });
});

test('papéis: negociador, operacao e sem papel recebem 403; sem conta, 409 SEM_CONTA', async () => {
  const banco = new BancoFalso(UNICOS);
  for (const papeis of [['negociador'], ['operacao'], []]) {
    await comServidor(rotas, { usuario: 5, conta: 100, papeis }, banco, {}, async (chamar) => {
      for (const [m, c] of [['GET', '/agentes'], ['PATCH', '/agentes/negociador'], ['GET', '/agentes/negociador/historico']] as const) {
        const r = await chamar(m, c, m === 'PATCH' ? { versao: 0, limite_dia: 10 } : undefined);
        assert.equal(r.status, 403, `${papeis.join(',') || 'sem papel'} ${m} ${c}`);
        assert.equal(r.corpo.codigo, 'SEM_PAPEL');
      }
    });
  }
  await comServidor(rotas, { usuario: 6, conta: null, papeis: ['corretor'] }, banco, {}, async (chamar) => {
    const r = await chamar('GET', '/agentes');
    assert.equal(r.status, 409);
    assert.equal(r.corpo.codigo, 'SEM_CONTA');
  });
  assert.equal(banco.linhas('agentes_conta').length, 0, 'nada gravado');
});

test('PATCH /agentes/negociador: grava limite e permissões, confere a versão e recusa o que não pode', async () => {
  const banco = new BancoFalso(UNICOS);
  const ev = eventosFalsos();
  await comServidor(rotas, { ...A, extras: { eventos: ev, ia: iaFalsa() } }, banco, {}, async (chamar) => {
    let r = await chamar('PATCH', '/agentes/negociador', { versao: 0, limite_dia: 120, permissoes: { enviar_contraproposta: 'faz_sozinho' } });
    assert.equal(r.status, 200, JSON.stringify(r.corpo));
    assert.equal(r.corpo.limite.dia, 120);
    assert.equal(r.corpo.permissoes[0].valor, 'faz_sozinho');
    assert.equal(r.corpo.versao, 1);
    assert.equal(banco.linhas('agentes_conta')[0].atualizado_por_id, 1);
    // Versão velha: conflito, com a versão atual.
    r = await chamar('PATCH', '/agentes/negociador', { versao: 0, limite_dia: 10 });
    assert.equal(r.status, 409);
    assert.equal(r.corpo.codigo, 'VERSAO_CONFLITO');
    assert.equal(r.corpo.versao, 1);
    // Limite fora de 1 a 1000, ação com cadeado, ação ou valor desconhecido: 422.
    for (const corpo of [
      { versao: 1, limite_dia: 0 },
      { versao: 1, limite_dia: 1001 },
      { versao: 1, limite_dia: 2.5 },
      { versao: 1, permissoes: { aceitar_acordo: 'faz_sozinho' } },
      { versao: 1, permissoes: { abaixo_do_recuo: 'faz_sozinho' } },
      { versao: 1, permissoes: { inventada: 'faz_sozinho' } },
      { versao: 1, permissoes: { enviar_contraproposta: 'sugere' } },
      { limite_dia: 10 },
    ]) {
      r = await chamar('PATCH', '/agentes/negociador', corpo);
      assert.equal(r.status, 422, JSON.stringify(corpo));
      assert.equal(r.corpo.codigo, 'CAMPO_INVALIDO');
    }
    // Meu agente e Porteiro não aceitam escrita; fora do catálogo, também 404.
    for (const m of ['meu_agente', 'porteiro', 'outro']) {
      r = await chamar('PATCH', `/agentes/${m}`, { versao: 0, ligado: true });
      assert.equal(r.status, 404, m);
    }
    // O Mensageiro (B10) aceita só as delegações: ligar é recusado.
    r = await chamar('PATCH', '/agentes/mensageiro', { versao: 0, ligado: true });
    assert.equal(r.status, 422);
    // Limite de volta ao padrão.
    r = await chamar('PATCH', '/agentes/negociador', { versao: 1, limite_dia: null });
    assert.equal(r.corpo.limite.dia, 300);
    // O interruptor desliga o Negociador onde ele mora (config_negociador) e publica o evento auditável.
    r = await chamar('PATCH', '/agentes/negociador', { versao: 2, ligado: false });
    assert.equal(r.status, 200);
    assert.equal(r.corpo.estado, 'desligado');
    assert.equal((await chamar('GET', '/negociador/config')).corpo.ligado, false);
    const evento = ev.publicados.find((e) => e.tipo === 'negociador_config_alterada');
    assert.ok(evento, 'evento publicado');
    assert.deepEqual(Object.keys(evento!.payload).sort(), [...(manifesto.eventos as any).negociador_config_alterada.campos].sort());
  });
});

test('isolamento: cada conta lê só o seu limite e o seu histórico; com duas contas sem X-Conta, 400', async () => {
  const banco = new BancoFalso(UNICOS);
  const ev = eventosFalsos();
  const nids: Record<number, number> = {};
  for (const ator of [A, B]) {
    const b = await base(banco, ator.conta!);
    await comServidor(rotas, { ...ator, extras: { eventos: ev } }, banco, {}, async (chamar) => {
      nids[ator.conta!] = await negociacaoCom(chamar, b);
      const r = await chamar('PATCH', '/agentes/negociador', { versao: 0, limite_dia: ator === A ? 5 : 50 });
      assert.equal(r.status, 200);
    });
  }
  await execucao(banco, 100, nids[100]);
  await execucao(banco, 200, nids[200], { decisao: 'passagem' });
  await execucao(banco, 200, nids[200]);
  await comServidor(rotas, { ...A, extras: { eventos: ev } }, banco, {}, async (chamar) => {
    const r = await chamar('GET', '/agentes');
    assert.equal(r.corpo.agentes[0].limite.dia, 5);
    assert.equal(r.corpo.agentes[0].limite.usados_hoje, 1, 'só as respostas de A');
    assert.equal(r.corpo.agentes[0].uso_mes.tokens, 150);
    const h = await chamar('GET', '/agentes/negociador/historico');
    assert.equal(h.corpo.itens.length, 1);
    assert.ok(h.corpo.itens.every((i: any) => i.negociacao_id === nids[100]), 'nada de B');
    assert.equal(h.corpo.itens[0].cliente_nome, 'Ana 100');
  });
  await comServidor(rotas, { ...B, extras: { eventos: ev } }, banco, {}, async (chamar) => {
    const r = await chamar('GET', '/agentes');
    assert.equal(r.corpo.agentes[0].limite.dia, 50);
    assert.equal(r.corpo.agentes[0].limite.usados_hoje, 2);
    assert.equal((await chamar('GET', '/agentes/negociador/historico')).corpo.itens.length, 2);
  });
  // Quem atende as duas contas precisa dizer qual (X-Conta).
  await comServidor(rotas, { usuario: 9, conta: null, contas: [100, 200], papeis: ['corretor'] }, banco, {}, async (chamar) => {
    const r = await chamar('PATCH', '/agentes/negociador', { versao: 1, limite_dia: 7 });
    assert.equal(r.status, 400);
    assert.equal(r.corpo.codigo, 'CONTA_NAO_INFORMADA');
  });
  assert.deepEqual(banco.linhas('agentes_conta').map((l) => [l.conta_id, l.limite_dia]).sort(), [[100, 5], [200, 50]]);
});

test('uso do mês acima do teto: GET /agentes responde 200 com tokens null e tokens_completo falso; abaixo, soma exata', async () => {
  const banco = new BancoFalso(UNICOS);
  const ev = eventosFalsos();
  const b = await base(banco, 100);
  let nid = 0;
  await comServidor(rotas, { ...A, extras: { eventos: ev } }, banco, {}, async (chamar) => {
    nid = await negociacaoCom(chamar, b);
  });
  // Execuções direto na tabela falsa (o `criar` confere únicos linha a linha): uma acima do teto.
  const agora = new Date().toISOString();
  const tabela = banco.linhas('negociador_execucoes');
  for (let i = 0; i < MAXIMO_EXECUCOES_MES; i++) {
    tabela.push({ id: 1_000_000 + i, conta_id: 100, negociacao_id: nid, decisao: 'descartada', tokens_entrada: 1, tokens_saida: 1, criado_em: agora, removido_em: null });
  }
  await comServidor(rotas, { ...A, extras: { eventos: ev } }, banco, {}, async (chamar) => {
    const r = await chamar('GET', '/agentes');
    assert.equal(r.status, 200, JSON.stringify(r.corpo));
    assert.deepEqual(r.corpo.agentes[0].uso_mes, { tokens: 2 * MAXIMO_EXECUCOES_MES, tokens_completo: true, custo_reais: null }, 'no teto, soma exata');
  });
  tabela.push({ id: 2_000_000, conta_id: 100, negociacao_id: nid, decisao: 'descartada', tokens_entrada: 1, tokens_saida: 1, criado_em: agora, removido_em: null });
  await comServidor(rotas, { ...A, extras: { eventos: ev } }, banco, {}, async (chamar) => {
    const r = await chamar('GET', '/agentes');
    assert.equal(r.status, 200, JSON.stringify(r.corpo));
    assert.deepEqual(r.corpo.agentes[0].uso_mes, { tokens: null, tokens_completo: false, custo_reais: null }, 'acima do teto: sinalizado, sem zero nem soma parcial');
    const p = await chamar('PATCH', '/agentes/negociador', { versao: r.corpo.agentes[0].versao, limite_dia: 10 });
    assert.equal(p.status, 200, 'a resposta do PATCH usa o mesmo agenteDaConta');
    assert.equal(p.corpo.uso_mes.tokens_completo, false);
  });
});

test('limite diário: no limite, a IA não é chamada, a negociação passa ao corretor e o Hoje diz por quê; ontem não conta', async () => {
  const banco = new BancoFalso(UNICOS);
  const ev = eventosFalsos();
  const ia = iaFalsa();
  const b = await base(banco, 100);
  let nid = 0;
  await comServidor(rotas, { ...A, extras: { eventos: ev, ia } }, banco, {}, async (chamar) => {
    nid = await negociacaoCom(chamar, b);
    assert.equal((await chamar('PATCH', '/agentes/negociador', { versao: 0, limite_dia: 2 })).status, 200);
  });
  // Ontem (no fuso de Brasília) não conta: uma resposta às 23h de ontem.
  const ontem = new Date(new Date(inicioDoDiaNoFuso('America/Sao_Paulo')).getTime() - 3600e3).toISOString();
  await execucao(banco, 100, nid, { criado_em: ontem });
  // Execução sem tokens (passagem sem IA) também não conta.
  await execucao(banco, 100, nid, { tokens_entrada: null, tokens_saida: null, decisao: 'passagem' });
  await comServidor(rotas, { ...A, extras: { eventos: ev, ia } }, banco, {}, async (chamar) => {
    // Primeira e segunda respostas de hoje: a IA é chamada.
    for (let i = 0; i < 2; i++) {
      const r = await chamar('POST', `/negociacoes/${nid}/sugestao`, { mensagem_cliente: 'Está caro.' });
      assert.equal(r.status, 200, JSON.stringify(r.corpo));
    }
    assert.equal(ia.chamadas.length, 2);
    assert.equal((await chamar('GET', '/agentes')).corpo.agentes[0].limite.usados_hoje, 2);
    // A terceira: 409, e a IA não é chamada.
    const r = await chamar('POST', `/negociacoes/${nid}/sugestao`, { mensagem_cliente: 'E então?' });
    assert.equal(r.status, 409);
    assert.equal(r.corpo.codigo, 'LIMITE_DIARIO_AGENTE');
    assert.equal(r.corpo.mensagem, 'O Negociador chegou ao limite de 2 respostas hoje. Aumente o limite em Ajustes › Agentes ou siga você.');
    assert.equal(ia.chamadas.length, 2, 'a IA não foi chamada');
    const n = banco.linhas('negociacoes').find((x) => x.id === nid)!;
    assert.equal(n.estado, 'aguardando_corretor');
    const ultima = banco.linhas('negociador_execucoes').at(-1)!;
    assert.equal(ultima.bloqueado_por, 'limite_diario');
    assert.equal(ultima.decisao, 'passagem');
    assert.equal(ultima.tokens_entrada ?? null, null, 'a passagem pelo limite não conta como resposta');
    assert.ok(ev.publicados.some((e) => e.tipo === 'negociacao_limite_atingido' && e.payload.negociacao_id === nid));
    // "Precisa de você" com o chip do Negociador e o motivo do limite.
    const inicio = await chamar('GET', '/inicio');
    const p = inicio.corpo.passagens.find((x: any) => x.negociacao_id === nid);
    assert.equal(p.agente, 'negociador');
    assert.equal(p.motivo, 'O Negociador passou a você: chegou ao limite diário de respostas');
    // O histórico diz a mesma coisa, sem valores; e a tela Agentes conta a negociação esperando.
    const h = await chamar('GET', '/agentes/negociador/historico');
    assert.equal(h.corpo.itens[0].rotulo, 'Passou a você: limite diário');
    assert.equal((await chamar('GET', '/agentes')).corpo.precisa_de_voce, 1);
    // Subir o limite libera de novo.
    assert.equal((await chamar('PATCH', '/agentes/negociador', { versao: 1, limite_dia: 3 })).status, 200);
    assert.equal((await chamar('POST', `/negociacoes/${nid}/sugestao`, { mensagem_cliente: 'E então?' })).status, 200);
    assert.equal(ia.chamadas.length, 3);
  });
});

test('mandato novo sem autonomia herda "faz sozinho" da conta (com a autorização); mandato existente não muda', async () => {
  const banco = new BancoFalso(UNICOS);
  const ev = eventosFalsos();
  const b = await base(banco, 100);
  const { autonomia: _sem, ...semAutonomia } = MANDATO;
  const autorizado = { ...semAutonomia, autorizacao_proprietario: { tipo: 'mensagem', data: '2026-10-20' } };
  await comServidor(rotas, { ...A, extras: { eventos: ev } }, banco, {}, async (chamar) => {
    // Sem escolha da conta: o padrão de sempre.
    const n1 = await negociacaoCom(chamar, b, null);
    let m = await chamar('PUT', `/negociacoes/${n1}/mandato`, autorizado);
    assert.equal(m.corpo.autonomia, 'pergunta_antes');
    // A conta escolhe "Faz sozinho".
    assert.equal((await chamar('PATCH', '/agentes/negociador', { versao: 0, permissoes: { enviar_contraproposta: 'faz_sozinho' } })).status, 200);
    // O mandato que já existe não muda, nem numa versão nova sem autonomia.
    m = await chamar('PUT', `/negociacoes/${n1}/mandato`, autorizado);
    assert.equal(m.corpo.autonomia, 'pergunta_antes');
    assert.equal((await chamar('GET', `/negociacoes/${n1}/mandato`)).corpo.vigente.autonomia, 'pergunta_antes');
    await chamar('PATCH', `/negociacoes/${n1}/estado`, { estado: 'perdida', motivo_perda: 'desistiu' });
    // Negociação nova: herda "faz sozinho" quando há a autorização; sem ela, "pergunta antes" (não recusa).
    const negocio2 = await banco.dados(100).criar('negocios', { contato_id: b.contato.id, titulo: 'Outro', pipeline: 'compra', etapa_id: 1, responsavel_id: 1 });
    const imovel2 = await banco.dados(100).criar('imoveis', { codigo: 'IM-0002', titulo: 'Casa', preco_c: PEDIDO });
    const n2 = await chamar('POST', '/negociacoes', { negocio_id: negocio2.id, imovel_id: imovel2.id });
    m = await chamar('PUT', `/negociacoes/${n2.corpo.id}/mandato`, autorizado);
    assert.equal(m.status, 200, JSON.stringify(m.corpo));
    assert.equal(m.corpo.autonomia, 'faz_sozinho');
    const negocio3 = await banco.dados(100).criar('negocios', { contato_id: b.contato.id, titulo: 'Mais um', pipeline: 'compra', etapa_id: 1, responsavel_id: 1 });
    const imovel3 = await banco.dados(100).criar('imoveis', { codigo: 'IM-0003', titulo: 'Sala', preco_c: PEDIDO });
    const n3 = await chamar('POST', '/negociacoes', { negocio_id: negocio3.id, imovel_id: imovel3.id });
    m = await chamar('PUT', `/negociacoes/${n3.corpo.id}/mandato`, semAutonomia);
    assert.equal(m.status, 200, JSON.stringify(m.corpo));
    assert.equal(m.corpo.autonomia, 'pergunta_antes');
    // Autonomia explícita no corpo vale sempre.
    const negocio4 = await banco.dados(100).criar('negocios', { contato_id: b.contato.id, titulo: 'Quarto', pipeline: 'compra', etapa_id: 1, responsavel_id: 1 });
    const imovel4 = await banco.dados(100).criar('imoveis', { codigo: 'IM-0004', titulo: 'Loja', preco_c: PEDIDO });
    const n4 = await chamar('POST', '/negociacoes', { negocio_id: negocio4.id, imovel_id: imovel4.id });
    m = await chamar('PUT', `/negociacoes/${n4.corpo.id}/mandato`, { ...autorizado, autonomia: 'sugere' });
    assert.equal(m.corpo.autonomia, 'sugere');
  });
});

test('sigilo: GET /agentes e o histórico não trazem recuo, alvo nem BATNA', async () => {
  const banco = new BancoFalso(UNICOS);
  const ev = eventosFalsos();
  const b = await base(banco, 100);
  await comServidor(rotas, { ...A, extras: { eventos: ev, ia: iaFalsa() } }, banco, {}, async (chamar) => {
    const nid = await negociacaoCom(chamar, b);
    assert.equal((await chamar('POST', `/negociacoes/${nid}/sugestao`, { mensagem_cliente: 'Qual o mínimo?' })).status, 200);
    // Uma execução com o mandato copiado na entrada e na saída (o pior caso): o histórico não a abre.
    await execucao(banco, 100, nid, { entrada: { recuo_c: RECUO, alvo_c: ALVO, batna: BATNA }, saida: { teto_estimado_comprador_c: RECUO, mensagem: BATNA }, bloqueado_por: 'ABAIXO_DO_RECUO', decisao: 'passagem' });
    const agentes = await chamar('GET', '/agentes');
    semMandato('GET /agentes', agentes.corpo);
    const h = await chamar('GET', '/agentes/negociador/historico');
    assert.equal(h.corpo.itens.length, 2);
    for (const i of h.corpo.itens) assert.deepEqual(Object.keys(i).sort(), ['bloqueado_por', 'cliente_nome', 'decisao', 'em', 'negociacao_id', 'rotulo']);
    semMandato('GET /agentes/negociador/historico', h.corpo);
    // Os outros modelos não têm histórico.
    assert.deepEqual((await chamar('GET', '/agentes/mensageiro/historico')).corpo.itens, []);
    assert.equal((await chamar('GET', '/agentes/inventado/historico')).status, 404);
  });
});

test('manifesto: as rotas de Agentes são auxiliares de tela, nenhuma vira ferramenta MCP, e a versão subiu', () => {
  const bloco = manifesto.rotas as Record<string, { rota: string; classe?: string; categoria?: string }>;
  // As ferramentas dos agentes como usuários de serviço (B11, categoria `agentes`) têm teste próprio
  // (`agentes-servico.test.ts`): aqui ficam as de Ajustes › Agentes, do corretor.
  const minhas = Object.values(bloco).filter((d) => d.rota.split(' ')[1].startsWith('/agentes') && d.categoria !== 'agentes');
  // As do Atendente do site (#294) entram no mesmo grupo.
  assert.deepEqual(minhas.map((d) => d.rota).sort(), [
    'GET /agentes', 'GET /agentes/:modelo/historico', 'GET /agentes/atendente_site/ajustes', 'GET /agentes/atendente_site/conversas/:conversa',
    'PATCH /agentes/:modelo', 'POST /agentes/atendente_site/testar', 'PUT /agentes/atendente_site/ajustes',
  ]);
  assert.ok(minhas.every((d) => d.classe === 'auxiliar_de_tela'));
  // Subiu com a #296 (0.1.71) e continua subindo com os PRs de schema que vêm depois.
  const [, menor, patch] = String(manifesto.versao).split('.').map(Number);
  assert.ok(menor > 1 || patch >= 71, `versao ${manifesto.versao}`);
});

// ------------------------------------------------------------------------------------------------
// Tela (padrão de testes/*-padrao-b.test.ts): o que o código da tela entrega.

const raiz = (f: string) => readFileSync(resolve(process.cwd(), f), 'utf8');

test('tela Agentes: chama o app só por chamarApi/enviar, mostra "Onde nunca entra" e as permissões, e o agente aberto volta para "Agentes"', () => {
  const tela = raiz('frontend/telas/agentes.ts');
  assert.doesNotMatch(tela, /urbiVerso\.api\(|urbiVerso\.fetch\(|\bfetch\(/, 'só chamarApi/enviar (X-Conta)');
  assert.match(tela, /chamarApi\('\/agentes'\)/);
  assert.match(tela, /enviar\('PATCH', `\/agentes\/\$\{a\.modelo\}`/);
  for (const texto of ['Onde nunca entra', 'Permissões', 'O que pode ver', 'O que faz', 'Histórico', 'Configurar o Negociador', 'Limite por dia', 'Ver nas Negociações']) assert.ok(tela.includes(texto), texto);
  assert.match(tela, /customElement\('pc-ajustes-agentes'\)/);
  assert.doesNotMatch(tela, /<style|style=/, 'UI só com urbi-* e tokens');
  assert.doesNotMatch(tela, /recuo_c|alvo_c|batna_vendedor/);
  const ajustes = raiz('frontend/telas/ajustes.ts');
  assert.match(ajustes, /<pc-ajustes-agentes \.ir=\$\{ir\} \.aberto=\$\{agenteDaUrl\(\)\}>/);
  assert.match(ajustes, /voltar: \{ texto: 'Agentes', sub: '\/ajustes\?aba=agentes' \}/);
});

// ------------------------------------------------------------------------------------------------
// B10 (#370): delegação por verbo. O corretor delega verbo por verbo; o que tem cadeado a rota recusa; a
// decisão "executa ou vai a Para você" é pura e o registro em `acoes_agente` lê a delegação na hora.

const UNICOS_B10: Record<string, Unico[]> = { ...UNICOS, acoes_agente: ['chave_idempotencia'] };

test('B10 catálogo: delegáveis, automáticos fora da lista e cadeados com motivo; Porteiro sem liga e desliga', () => {
  assert.deepEqual([...MODELOS_LISTADOS], ['negociador', 'meu_agente', 'atendente_site', 'mensageiro', 'porteiro']);
  assert.equal(PODE_LIGAR.porteiro, false);
  assert.deepEqual(DELEGACOES_POR_MODELO.porteiro, []);
  const msg = DELEGACOES_POR_MODELO.mensageiro;
  assert.deepEqual(msg.filter((d) => d.delegavel).map((d) => d.verbo), ['responder', 'qualificar', 'cadastrar', 'atualizar', 'agendar', 'enviar', 'reativar']);
  assert.deepEqual(DELEGACOES_POR_MODELO.negociador.filter((d) => d.delegavel).map((d) => d.verbo), ['negociar']);
  // Todo nunca delegável aparece em algum agente, com cadeado e motivo em frase.
  const cadeados = Object.values(DELEGACOES_POR_MODELO).flat().filter((d) => !d.delegavel);
  assert.deepEqual(cadeados.map((d) => d.verbo).sort(), [...NUNCA_DELEGAVEIS].sort());
  for (const c of cadeados) assert.match(c.cadeado!, /\.$/, c.verbo);
  // Automáticos não vêm na lista (não há o que ligar).
  const listados = new Set(Object.values(DELEGACOES_POR_MODELO).flat().map((d) => d.verbo as string));
  for (const v of VERBOS_SEM_ESCOLHA) assert.ok(!listados.has(v), v);
  assert.match(msg.find((d) => d.verbo === 'agendar')!.observacao!, /a confirmar/);
  // Ao instalar, nada delegado (F12).
  for (const m of MODELOS_LISTADOS) for (const d of delegacoesDoModelo(m, null)) if (d.delegavel) assert.equal((d as { delegado: boolean }).delegado, false, `${m}.${d.verbo}`);
});

test('B10 decidirExecucao: delegação, sensibilidade, certeza e mandato', () => {
  const base = { agente: 'mensageiro' as const, sensibilidade: [] as never[], certeza: 'alta' as const, papel: 'cliente' };
  const sim = { executar: true };
  // Não delegado → Para você; delegado → executa.
  assert.equal(decidirExecucao({ ...base, verbo: 'responder', delegado: false }).executar, false);
  assert.deepEqual(decidirExecucao({ ...base, verbo: 'responder', delegado: true }), sim);
  // Automático executa sem delegação; mas escalar e publicar nunca.
  assert.deepEqual(decidirExecucao({ ...base, verbo: 'registrar', delegado: false }), sim);
  assert.equal(decidirExecucao({ ...base, verbo: 'escalar', delegado: true }).executar, false);
  assert.equal(decidirExecucao({ ...base, verbo: 'publicar', delegado: true }).executar, false);
  // Mesmo delegado: jurídico, documental e agressividade sempre escalam (até o automático).
  for (const s of ['juridico', 'documental', 'agressividade'] as const) {
    assert.equal(decidirExecucao({ ...base, verbo: 'responder', delegado: true, sensibilidade: [s] }).executar, false, s);
    assert.equal(decidirExecucao({ ...base, verbo: 'registrar', delegado: false, sensibilidade: [s] }).executar, false, s);
  }
  // Preço, desconto e comissão: só por negociar.
  for (const s of ['preco', 'desconto', 'comissao'] as const) assert.equal(decidirExecucao({ ...base, verbo: 'responder', delegado: true, sensibilidade: [s] }).executar, false, s);
  // Certeza média nunca executa sozinha o que fala com o cliente; baixa nunca executa; sem Porteiro conta como média.
  for (const verbo of ['responder', 'enviar', 'reativar'] as const) {
    assert.equal(decidirExecucao({ ...base, verbo, delegado: true, certeza: 'media' }).executar, false, verbo);
    assert.equal(decidirExecucao({ ...base, verbo, delegado: true, certeza: null }).executar, false, verbo);
  }
  assert.deepEqual(decidirExecucao({ ...base, verbo: 'atualizar', delegado: true, certeza: 'media' }), sim);
  assert.equal(decidirExecucao({ ...base, verbo: 'atualizar', delegado: true, certeza: 'baixa' }).executar, false);
  // Verbo de outro agente não vale: o Negociador não responde pela delegação do Mensageiro.
  assert.equal(decidirExecucao({ ...base, agente: 'negociador', verbo: 'responder', delegado: true }).executar, false);
  // negociar: delegado, conduzida pela IA, mandato vigente, faz sozinho e autorização, com movimento que passou
  // nas 7 garantias de 10.9.7 (garantias_ok); aceite, abaixo do recuo e passagem ao corretor nunca.
  const ok = { conduzida_pela_ia: true, mandato_vigente: true, autonomia_faz_sozinho: true, autorizacao_proprietario: true, movimento: true, garantias_ok: true, mensagem_cliente_conferida: true, contraproposta_com_valor: true };
  const neg = { agente: 'negociador' as const, verbo: 'negociar' as const, delegado: true, sensibilidade: ['preco'] as never[], certeza: 'alta' as const, papel: 'cliente' };
  assert.deepEqual(decidirExecucao({ ...neg, negociacao: ok }), sim);
  assert.equal(decidirExecucao({ ...neg, delegado: false, negociacao: ok }).executar, false);
  for (const falta of ['conduzida_pela_ia', 'mandato_vigente', 'autonomia_faz_sozinho', 'autorizacao_proprietario', 'movimento', 'garantias_ok', 'mensagem_cliente_conferida', 'contraproposta_com_valor'] as const) {
    assert.equal(decidirExecucao({ ...neg, negociacao: { ...ok, [falta]: false } }).executar, false, falta);
  }
  assert.equal(decidirExecucao({ ...neg, negociacao: null }).executar, false);
  const aceite = decidirExecucao({ ...neg, negociacao: { ...ok, aceite: true } });
  assert.deepEqual(aceite, { executar: false, motivo: 'O aceite final é sempre seu.' });
  assert.deepEqual(decidirExecucao({ ...neg, negociacao: { ...ok, abaixo_do_recuo: true } }), { executar: false, motivo: MOTIVO_CADEADO.abaixo_do_recuo });
  assert.notEqual(MOTIVO_CADEADO.abaixo_do_recuo, MOTIVO_CADEADO.aceite_final, 'os dois motivos são distintos');
  assert.equal(decidirExecucao({ ...neg, negociacao: { ...ok, passa_ao_corretor: true } }).executar, false, 'passagem ao corretor');
  const passo = decidirExecucao({ ...neg, negociacao: { ...ok, garantias_ok: false, garantias_barradas: ['passo'] } });
  assert.equal(passo.executar, false);
  assert.match((passo as { motivo: string }).motivo, /garantias do mandato \(passo máximo\)/);
  assert.equal(decidirExecucao({ ...neg, sensibilidade: ['juridico'] as never[], negociacao: ok }).executar, false, 'jurídico escala mesmo em negociar');
  // B7: o motivo da escalada sem delegação não promete nada preparado.
  assert.doesNotMatch((decidirExecucao({ ...base, verbo: 'responder', delegado: false }) as { motivo: string }).motivo, /preparou/);
  // B4: um atendente por vez — com negociação em andamento o Mensageiro não age sozinho; o Negociador sim.
  const andamento = decidirExecucao({ ...base, verbo: 'responder', delegado: true, negociacao_em_andamento: true });
  assert.equal(andamento.executar, false);
  assert.match((andamento as { motivo: string }).motivo, /negociação em andamento/);
  assert.deepEqual(decidirExecucao({ ...base, verbo: 'responder', delegado: true, negociacao_em_andamento: false }), sim);
  assert.deepEqual(decidirExecucao({ ...neg, negociacao: ok, negociacao_em_andamento: true }), sim, 'a regra é do Mensageiro');
  // B5: papel manda — ao visitante o agente só pesquisa e cadastra quem deixou o contato; responder é do Atendente.
  const vis = { ...base, papel: 'visitante' };
  for (const verbo of ['responder', 'qualificar', 'agendar', 'enviar', 'reativar', 'atualizar'] as const) {
    assert.equal(decidirExecucao({ ...vis, verbo, delegado: true }).executar, false, verbo);
  }
  assert.match((decidirExecucao({ ...vis, verbo: 'responder', delegado: true }) as { motivo: string }).motivo, /Atendente do site/);
  assert.equal(decidirExecucao({ ...vis, agente: 'negociador', verbo: 'negociar', delegado: true, sensibilidade: ['preco'] as never[], negociacao: ok }).executar, false, 'negociar com visitante');
  assert.deepEqual(decidirExecucao({ ...vis, verbo: 'pesquisar', delegado: false }), sim);
  assert.deepEqual(decidirExecucao({ ...vis, verbo: 'registrar', delegado: false }), sim, 'o automático segue');
  assert.equal(decidirExecucao({ ...vis, verbo: 'cadastrar', delegado: true }).executar, false, 'sem contato deixado');
  assert.deepEqual(decidirExecucao({ ...vis, verbo: 'cadastrar', delegado: true, contato_deixado: true }), sim);
  assert.equal(decidirExecucao({ ...base, papel: 'inventado', verbo: 'responder', delegado: true }).executar, false, 'papel fora da lista conta como visitante');
  assert.deepEqual(decidirExecucao({ ...base, papel: 'cliente', verbo: 'responder', delegado: true }), sim);
});

test('B10 rotas: padrão desligado; o corretor liga e desliga; cadeado e automático recusados na rota; negociar usa a chave antiga', async () => {
  const banco = new BancoFalso(UNICOS);
  await comServidor(rotas, { ...A, extras: { eventos: eventosFalsos(), ia: iaFalsa() } }, banco, {}, async (chamar) => {
    let r = await chamar('GET', '/agentes');
    const por = (m: string) => r.corpo.agentes.find((a: any) => a.modelo === m);
    assert.deepEqual([por('porteiro').pode_ligar, por('porteiro').delegacoes], [false, []]);
    assert.equal(por('mensageiro').pode_ligar, true);
    for (const a of r.corpo.agentes) for (const d of a.delegacoes) if (d.delegavel) assert.equal(d.delegado, false, `${a.modelo}.${d.verbo} nasce desligado`);
    const publicar = por('mensageiro').delegacoes.find((d: any) => d.verbo === 'publicar');
    assert.deepEqual(publicar, { verbo: 'publicar', rotulo: 'Aprovar peça do Estúdio', delegavel: false, cadeado: 'Aprovar a peça é sempre seu.' });
    semMandato('GET /agentes', r.corpo);

    r = await chamar('PATCH', '/agentes/mensageiro', { versao: 0, delegacoes: { responder: true, agendar: true } });
    assert.equal(r.status, 200, JSON.stringify(r.corpo));
    assert.deepEqual(r.corpo.delegacoes.filter((d: any) => d.delegado).map((d: any) => d.verbo), ['responder', 'agendar']);
    const linha = banco.linhas('agentes_conta').find((l) => l.modelo === 'mensageiro')!;
    assert.equal(linha.permissoes.responder.delegado, true);
    assert.equal(linha.permissoes.responder.por_id, 1, 'quem delegou');
    assert.equal(linha.ligado, false, 'delegar não liga o Mensageiro');

    // Verbo com cadeado: 422 com o motivo em frase, em qualquer agente, e nada muda.
    for (const [m, verbo] of [['mensageiro', 'publicar'], ['mensageiro', 'preco'], ['mensageiro', 'desconto'], ['mensageiro', 'reserva'], ['mensageiro', 'comissao'], ['negociador', 'aceite_final'], ['negociador', 'abaixo_do_recuo'], ['negociador', 'proposta'], ['mensageiro', 'aceite_final']] as const) {
      const x = await chamar('PATCH', `/agentes/${m}`, { versao: 1, delegacoes: { [verbo]: true } });
      assert.equal(x.status, 422, `${m}.${verbo}`);
      assert.equal(x.corpo.codigo, 'NAO_DELEGAVEL');
      assert.equal(x.corpo.motivo, MOTIVO_CADEADO[verbo]);
    }
    // Automático, desconhecido, de outro agente ou valor errado: 422 de campo.
    for (const corpo of [{ registrar: true }, { inventado: true }, { negociar: true }, { responder: 'sim' }, {}]) {
      const x = await chamar('PATCH', '/agentes/mensageiro', { versao: 1, delegacoes: corpo });
      assert.equal(x.status, 422, JSON.stringify(corpo));
      assert.equal(x.corpo.codigo, 'CAMPO_INVALIDO');
    }
    assert.equal((await chamar('PATCH', '/agentes/atendente_site', { versao: 0, delegacoes: { responder: true } })).status, 422, 'Atendente não tem delegação');
    assert.equal(banco.linhas('agentes_conta').find((l) => l.modelo === 'mensageiro')!.versao, 1, 'nenhuma recusa gravou');

    // Desligar grava.
    r = await chamar('PATCH', '/agentes/mensageiro', { versao: 1, delegacoes: { responder: false } });
    assert.deepEqual(r.corpo.delegacoes.filter((d: any) => d.delegado).map((d: any) => d.verbo), ['agendar']);

    // negociar = "Faz sozinho" da chave antiga, nos dois sentidos.
    r = await chamar('PATCH', '/agentes/negociador', { versao: 0, delegacoes: { negociar: true } });
    assert.equal(r.status, 200, JSON.stringify(r.corpo));
    assert.equal(r.corpo.permissoes[0].valor, 'faz_sozinho');
    assert.equal(r.corpo.delegacoes[0].delegado, true);
    r = await chamar('PATCH', '/agentes/negociador', { versao: 1, permissoes: { enviar_contraproposta: 'pergunta_antes' } });
    assert.equal(r.corpo.delegacoes[0].delegado, false);
  });
  // Só o corretor muda delegação: negociador humano e outros papéis, 403.
  for (const papeis of [['negociador'], ['operacao'], ['cliente']]) {
    await comServidor(rotas, { usuario: 5, conta: 100, papeis }, banco, {}, async (chamar) => {
      assert.equal((await chamar('PATCH', '/agentes/mensageiro', { versao: 2, delegacoes: { responder: true } })).status, 403, papeis[0]);
    });
  }
  assert.equal(banco.linhas('agentes_conta').find((l) => l.modelo === 'mensageiro')!.permissoes.responder.delegado, false);
});

test('B10 execução: delegado executa e registra em acoes_agente com quem delegou; desligar vale na ação seguinte; negociar lê o mandato', async () => {
  const banco = new BancoFalso(UNICOS_B10);
  const d = banco.dados(100);
  let n = 0;
  const env = (agente: 'mensageiro' | 'negociador', tipo_acao: string, extra: Record<string, unknown> = {}, classe: Record<string, unknown> = {}) =>
    d.transaction((trx: any) =>
      gravarEnvelope(trx, 100, {
        chave: `b10:${++n}`, agente, canal: 'portal_cliente', nivel: 'porteiro', titulo: 'Teste', remetente: { papel: 'cliente' },
        evento_fonte: { tipo: 'teste', id: n }, refs: {}, executado_por_id: 77,
        classificacao: { intencao: 'pedir_informacao', tipo_acao, urgencia: 'hoje', sensibilidade: [], destino: agente, certeza: 'alta', resumo: 'x', ...classe },
        ...extra,
      } as never),
    );
  // Sem delegação: Para você, com o motivo.
  let r = await env('mensageiro', 'responder');
  assert.equal(r.linha.estado, 'escalada');
  assert.match(r.linha.por_que_parou, /não delegou/);
  assert.ok(!r.linha.aprovado_por_id);
  await comServidor(rotas, { ...A, extras: { eventos: eventosFalsos(), ia: iaFalsa() } }, banco, {}, async (chamar) => {
    assert.equal((await chamar('PATCH', '/agentes/mensageiro', { versao: 0, delegacoes: { responder: true } })).status, 200);
  });
  r = await env('mensageiro', 'responder');
  assert.equal(r.linha.estado, 'executada');
  assert.equal(r.linha.aprovado_por_id, 1, 'quem delegou');
  assert.equal(r.linha.executado_por_id, 77);
  assert.equal(r.linha.agente, 'mensageiro');
  assert.ok(r.linha.feito_em);
  assert.equal(r.linha.decisao ?? null, null, 'não é decisão de cartão');
  // Mesmo delegado: jurídico escala; certeza média não fala com o cliente.
  assert.equal((await env('mensageiro', 'responder', {}, { sensibilidade: ['juridico'] })).linha.estado, 'escalada');
  assert.equal((await env('mensageiro', 'responder', {}, { certeza: 'media' })).linha.estado, 'escalada');
  // Desligar vale na ação seguinte.
  await comServidor(rotas, { ...A, extras: { eventos: eventosFalsos(), ia: iaFalsa() } }, banco, {}, async (chamar) => {
    assert.equal((await chamar('PATCH', '/agentes/mensageiro', { versao: 1, delegacoes: { responder: false } })).status, 200);
  });
  assert.equal((await env('mensageiro', 'responder')).linha.estado, 'escalada');

  // negociar: delegado + mandato vigente com faz sozinho e autorização + conduzida pela IA + as 7 garantias.
  const neg = await d.criar('negociacoes', { codigo: 'N-1', estado: 'ativa', conduzida_por: 'ia' });
  const mand = await d.criar('mandatos_negociacao', { negociacao_id: neg.id, versao: 1, ...MANDATO, passo_max_pct: 0.4, rodadas_max: 4, autonomia: 'faz_sozinho', autorizacao_proprietario: { tipo: 'mensagem', data: '2026-10-20' } });
  await d.atualizar('negociacoes', Number(neg.id), { mandato_id: mand.id });
  const preco = { sensibilidade: ['preco'], intencao: 'fazer_oferta' };
  // A mensagem do cliente daquela entrada vem do backend que chama (R2-B2); neutra por padrão.
  const negociar = (extra: Record<string, unknown> = {}) => env('negociador', 'negociar', { refs: { negociacao_id: neg.id }, mensagem_cliente: 'Consegue melhorar o valor?', ...extra }, preco);
  const contra = (valor_c: number) => ({ movimento: { movimento: 'contraproposta', contraproposta: { valor_c }, mensagem: null } });
  const semSigilo = (linha: Record<string, unknown>) => {
    const t = JSON.stringify(linha);
    for (const v of [RECUO, ALVO, RECUO - 1]) assert.ok(!t.includes(String(v)), `sem ${v} no envelope`);
    assert.ok(!t.includes(BATNA), 'sem BATNA no envelope');
  };
  assert.equal((await negociar(contra(PEDIDO - 1_000_000))).linha.estado, 'escalada', 'sem delegação');
  await comServidor(rotas, { ...A, extras: { eventos: eventosFalsos(), ia: iaFalsa() } }, banco, {}, async (chamar) => {
    assert.equal((await chamar('PATCH', '/agentes/negociador', { versao: 0, delegacoes: { negociar: true } })).status, 200);
  });
  // B3: movimento válido (dentro do passo, rodada 1, portal) executa.
  r = await negociar(contra(PEDIDO - 1_000_000));
  assert.equal(r.linha.estado, 'executada', JSON.stringify(r.linha.por_que_parou));
  assert.equal(r.linha.aprovado_por_id, 1);
  // B3: acima do recuo, mas concessão maior que o passo máximo: escala, com a garantia nomeada e sem valor.
  r = await negociar(contra(RECUO + 4_000_000));
  assert.equal(r.linha.estado, 'escalada');
  assert.match(r.linha.por_que_parou, /garantias do mandato \(passo máximo\)/);
  semSigilo(r.linha);
  // B3: sigilo — mensagem que revela o recuo escala, e o envelope não guarda a mensagem.
  r = await negociar({ movimento: { movimento: 'contraproposta', contraproposta: { valor_c: PEDIDO - 1_000_000 }, mensagem: `nosso mínimo é ${RECUO / 100}` } });
  assert.equal(r.linha.estado, 'escalada');
  semSigilo(r.linha);
  // Abaixo do recuo e aceite: nunca, com motivos distintos; o motivo não traz o valor do recuo.
  r = await negociar(contra(RECUO - 1));
  assert.equal(r.linha.estado, 'escalada');
  assert.equal(r.linha.por_que_parou, MOTIVO_CADEADO.abaixo_do_recuo);
  semSigilo(r.linha);
  assert.equal((await negociar({ movimento: { movimento: 'resumir_acordo', contraproposta: null, mensagem: null } })).linha.por_que_parou, 'O aceite final é sempre seu.');
  // Passar ao corretor, movimento fora da lista e sem movimento: escala.
  assert.equal((await negociar({ movimento: { movimento: 'passar_ao_corretor' } })).linha.estado, 'escalada');
  assert.equal((await negociar({ movimento: { movimento: 'aceitar_acordo' } })).linha.estado, 'escalada');
  r = await negociar();
  assert.equal(r.linha.estado, 'escalada', 'sem movimento');
  assert.match(r.linha.por_que_parou, /não disse o que faria/);
  // B5: o mesmo movimento válido com remetente visitante não sai sozinho.
  assert.equal((await negociar({ ...contra(PEDIDO - 1_000_000), remetente: { papel: 'visitante' } })).linha.estado, 'escalada');
  // B3: rodadas esgotadas (mandato de 1 rodada e o comprador já na 2ª): escala mesmo dentro do recuo e do passo.
  await d.atualizar('mandatos_negociacao', Number(mand.id), { rodadas_max: 1 });
  for (const valor_c of [137_000_000, 138_000_000]) await d.criar('propostas', { negociacao_id: neg.id, direcao: 'comprador', valor_c, estado: 'ativa', canal: 'portal' });
  r = await negociar(contra(PEDIDO - 1_000_000));
  assert.equal(r.linha.estado, 'escalada', 'rodadas esgotadas');
  semSigilo(r.linha);
  await d.atualizar('mandatos_negociacao', Number(mand.id), { rodadas_max: 4 });
  assert.equal((await negociar(contra(PEDIDO - 1_000_000))).linha.estado, 'executada', 'de volta dentro das rodadas');
  // O1: delegação sem autoria (conta anterior ao B10, só a chave antiga): executa, mas sem inventar quem aprovou.
  const linhaNeg = banco.linhas('agentes_conta').find((l) => l.modelo === 'negociador')!;
  await d.atualizar('agentes_conta', Number(linhaNeg.id), { permissoes: { enviar_contraproposta: 'faz_sozinho' } });
  r = await negociar(contra(PEDIDO - 1_000_000));
  assert.equal(r.linha.estado, 'executada');
  assert.ok(!r.linha.aprovado_por_id, 'sem por_id, aprovado_por_id fica nulo');
  // Mandato vencido, negociação com o corretor ou sem negociação: escala.
  await d.atualizar('mandatos_negociacao', Number(mand.id), { validade: '2020-01-01' });
  assert.equal((await negociar(contra(PEDIDO - 1_000_000))).linha.estado, 'escalada');
  await d.atualizar('mandatos_negociacao', Number(mand.id), { validade: '2099-12-31' });
  await d.atualizar('negociacoes', Number(neg.id), { conduzida_por: 'corretor' });
  assert.equal((await negociar(contra(PEDIDO - 1_000_000))).linha.estado, 'escalada');
  assert.equal((await env('negociador', 'negociar', contra(PEDIDO - 1_000_000), preco)).linha.estado, 'escalada', 'sem negociação');

  // B4: um atendente por vez — o Mensageiro delegado não responde sozinho na negociação em andamento.
  await comServidor(rotas, { ...A, extras: { eventos: eventosFalsos(), ia: iaFalsa() } }, banco, {}, async (chamar) => {
    assert.equal((await chamar('PATCH', '/agentes/mensageiro', { versao: 2, delegacoes: { responder: true } })).status, 200);
  });
  assert.equal((await env('mensageiro', 'responder')).linha.estado, 'executada', 'sem negociação apontada');
  r = await env('mensageiro', 'responder', { refs: { negociacao_id: neg.id } });
  assert.equal(r.linha.estado, 'escalada');
  assert.match(r.linha.por_que_parou, /negociação em andamento/);
  await d.atualizar('negociacoes', Number(neg.id), { estado: 'ganha' });
  // R3-B2: a entrada cita negociação encerrada e o cliente não tem outra ativa → não executa sozinha.
  r = await env('mensageiro', 'responder', { refs: { negociacao_id: neg.id } });
  assert.equal(r.linha.estado, 'escalada', 'encerrada sem outra ativa');
  assert.match(r.linha.por_que_parou, /já foi encerrada/);
  // B5: ao visitante quem responde é o Atendente do site; pesquisar segue.
  r = await env('mensageiro', 'responder', { remetente: { papel: 'visitante' } });
  assert.equal(r.linha.estado, 'escalada');
  assert.match(r.linha.por_que_parou, /Atendente do site/);
  assert.equal((await env('mensageiro', 'pesquisar', { remetente: { papel: 'visitante' } })).linha.estado, 'executada');
});

// B10, segunda passagem da revisão (R2): um atendente por vez achado pelo cliente (não só pela negociação),
// só os verbos que falam com o cliente, gatilhos de passagem com a mensagem real e, sozinho, só contraproposta com valor.
test('B10 R2-O1 decidirExecucao: com negociação em andamento só o que fala com o cliente é barrado; o automático segue', () => {
  const base = { agente: 'mensageiro' as const, sensibilidade: [] as never[], certeza: 'alta' as const, papel: 'cliente', negociacao_em_andamento: true };
  for (const verbo of ['responder', 'qualificar', 'agendar', 'enviar', 'reativar'] as const) {
    const d = decidirExecucao({ ...base, verbo, delegado: true });
    assert.equal(d.executar, false, verbo);
    assert.match((d as { motivo: string }).motivo, /negociação em andamento/, verbo);
  }
  for (const verbo of ['registrar', 'avisar', 'lembrar', 'pesquisar', 'avaliar', 'resumir'] as const) {
    assert.deepEqual(decidirExecucao({ ...base, verbo, delegado: false }), { executar: true }, verbo);
  }
  assert.deepEqual(decidirExecucao({ ...base, verbo: 'atualizar', delegado: true }), { executar: true }, 'atualizar fica no CRM');
});

test('B10 R2 execução: cliente em negociação pelo contato; gatilhos com a mensagem do cliente; sozinho só contraproposta com valor', async () => {
  const banco = new BancoFalso(UNICOS_B10);
  const d = banco.dados(100);
  let n = 0;
  const env = (agente: 'mensageiro' | 'negociador', tipo_acao: string, extra: Record<string, unknown> = {}, classe: Record<string, unknown> = {}) =>
    d.transaction((trx: any) =>
      gravarEnvelope(trx, 100, {
        chave: `b10r2:${++n}`, agente, canal: 'portal_cliente', nivel: 'porteiro', titulo: 'Teste', remetente: { papel: 'cliente' },
        evento_fonte: { tipo: 'teste', id: n }, refs: {},
        classificacao: { intencao: 'pedir_informacao', tipo_acao, urgencia: 'hoje', sensibilidade: [], destino: agente, certeza: 'alta', resumo: 'x', ...classe },
        ...extra,
      } as never),
    );
  await comServidor(rotas, { ...A, extras: { eventos: eventosFalsos(), ia: iaFalsa() } }, banco, {}, async (chamar) => {
    assert.equal((await chamar('PATCH', '/agentes/mensageiro', { versao: 0, delegacoes: { responder: true } })).status, 200);
    assert.equal((await chamar('PATCH', '/agentes/negociador', { versao: 0, delegacoes: { negociar: true } })).status, 200);
  });

  // R2-B1: só `refs.contato_id`, com negociação aberta desse cliente → escala; pelo remetente e pelo negócio também.
  const neg = await d.criar('negociacoes', { codigo: 'N-R2', estado: 'ativa', conduzida_por: 'ia', contato_id: 501, negocio_id: 601 });
  let r = await env('mensageiro', 'responder', { refs: { contato_id: 501 } });
  assert.equal(r.linha.estado, 'escalada', 'pelo refs.contato_id');
  assert.match(r.linha.por_que_parou, /negociação em andamento/);
  assert.equal((await env('mensageiro', 'responder', { remetente: { papel: 'cliente', contato_id: 501 } })).linha.estado, 'escalada', 'pelo remetente.contato_id');
  assert.equal((await env('mensageiro', 'responder', { refs: { negocio_id: 601 } })).linha.estado, 'escalada', 'pelo refs.negocio_id');
  // R2-O1: o automático do Mensageiro com a negociação aberta segue.
  assert.equal((await env('mensageiro', 'registrar', { refs: { contato_id: 501 } })).linha.estado, 'executada', 'automático não é barrado');
  // Outro cliente da mesma conta: responde.
  assert.equal((await env('mensageiro', 'responder', { refs: { contato_id: 502 } })).linha.estado, 'executada', 'outro cliente');
  // Negociação de OUTRA conta com o mesmo contato_id não conta.
  await banco.dados(200).criar('negociacoes', { codigo: 'N-OUTRA', estado: 'ativa', conduzida_por: 'ia', contato_id: 502, negocio_id: 602 });
  assert.equal((await env('mensageiro', 'responder', { refs: { contato_id: 502, negocio_id: 602 } })).linha.estado, 'executada', 'outra conta não conta');
  // Encerrada não impede.
  await d.atualizar('negociacoes', Number(neg.id), { estado: 'perdida' });
  assert.equal((await env('mensageiro', 'responder', { refs: { contato_id: 501 } })).linha.estado, 'executada', 'encerrada não impede');
  await d.atualizar('negociacoes', Number(neg.id), { estado: 'ativa' });

  // negociar: mandato vigente, faz sozinho e autorização.
  const mand = await d.criar('mandatos_negociacao', { negociacao_id: neg.id, versao: 1, ...MANDATO, passo_max_pct: 0.4, rodadas_max: 4, autonomia: 'faz_sozinho', autorizacao_proprietario: { tipo: 'mensagem', data: '2026-10-20' } });
  await d.atualizar('negociacoes', Number(neg.id), { mandato_id: mand.id });
  const preco = { sensibilidade: ['preco'], intencao: 'fazer_oferta' };
  const negociar = (extra: Record<string, unknown>) => env('negociador', 'negociar', { refs: { negociacao_id: neg.id }, ...extra }, preco);
  const valido = { movimento: 'contraproposta', contraproposta: { valor_c: PEDIDO - 1_000_000 }, mensagem: null };
  const semSigiloNemTexto = (linha: Record<string, unknown>, texto?: string) => {
    const t = JSON.stringify(linha);
    for (const v of [RECUO, ALVO, RECUO - 1]) assert.ok(!t.includes(String(v)), `sem ${v} no envelope`);
    assert.ok(!t.includes(BATNA), 'sem BATNA no envelope');
    if (texto) assert.ok(!t.includes(texto), 'sem o texto do cliente no envelope');
  };

  // R2-B2: mensagem neutra + contraproposta válida → executa.
  r = await negociar({ movimento: valido, mensagem_cliente: 'Consegue melhorar o valor?' });
  assert.equal(r.linha.estado, 'executada', JSON.stringify(r.linha.por_que_parou));
  // Pedido de pessoa ou aceite na mensagem do cliente → escala, sem o texto no envelope.
  for (const texto of ['Quero falar com o corretor, por favor', 'Fechado, eu topo!']) {
    r = await negociar({ movimento: valido, mensagem_cliente: texto });
    assert.equal(r.linha.estado, 'escalada', texto);
    assert.match(r.linha.por_que_parou, /pede você/, texto);
    semSigiloNemTexto(r.linha, texto);
  }
  // Sem a mensagem fornecida pelo chamador → escala com motivo em frase.
  for (const extra of [{}, { mensagem_cliente: null }]) {
    r = await negociar({ movimento: valido, ...extra });
    assert.equal(r.linha.estado, 'escalada', JSON.stringify(extra));
    assert.match(r.linha.por_que_parou, /Sem a mensagem do cliente/);
  }
  // A estimativa nova do teto entra nos gatilhos como no motor: teto abaixo do recuo (sem ZOPA) → escala.
  r = await negociar({ movimento: { ...valido, teto_estimado_comprador_c: 100_000_000 }, mensagem_cliente: 'Consegue melhorar o valor?' });
  assert.equal(r.linha.estado, 'escalada', 'sem ZOPA pela estimativa nova');
  semSigiloNemTexto(r.linha);

  // R2-B3: responder objeção ou pedir informação (texto livre da IA) não sai sozinho.
  for (const movimento of ['responder_objecao', 'pedir_informacao']) {
    r = await negociar({ movimento: { movimento, contraproposta: null, mensagem: 'Entendo, o imóvel tem vaga coberta e reforma recente.' }, mensagem_cliente: 'Achei o preço alto.' });
    assert.equal(r.linha.estado, 'escalada', movimento);
    assert.match(r.linha.por_que_parou, /contraproposta com valor/, movimento);
    semSigiloNemTexto(r.linha, 'Achei o preço alto.');
  }
});

// B10, terceira passagem da revisão (R3): `ignorar` nunca para cliente com negócio aberto (§ 5.1) e a
// negociação citada que já acabou procura a ativa do mesmo cliente (§ 5.2 regra 3).
test('B10 R3 decidirExecucao: negociação citada encerrada sem outra ativa não executa nada sozinha', () => {
  const base = { agente: 'mensageiro' as const, sensibilidade: [] as never[], certeza: 'alta' as const, papel: 'cliente', negociacao_encerrada_sem_ativa: true };
  for (const verbo of ['responder', 'registrar', 'avisar'] as const) {
    const d = decidirExecucao({ ...base, verbo, delegado: true });
    assert.equal(d.executar, false, verbo);
    assert.match((d as { motivo: string }).motivo, /já foi encerrada/, verbo);
  }
  assert.deepEqual(decidirExecucao({ ...base, verbo: 'registrar', delegado: false, negociacao_encerrada_sem_ativa: false }), { executar: true });
});

test('B10 R3 execução: ignorar com negócio aberto vira registrar; negociação citada encerrada procura a ativa do cliente', async () => {
  const banco = new BancoFalso(UNICOS_B10);
  const d = banco.dados(100);
  let n = 0;
  const env = (agente: 'mensageiro' | 'negociador', tipo_acao: string, extra: Record<string, unknown> = {}) =>
    d.transaction((trx: any) =>
      gravarEnvelope(trx, 100, {
        chave: `b10r3:${++n}`, agente, canal: 'portal_cliente', nivel: 'porteiro', titulo: 'Teste', remetente: { papel: 'cliente' },
        evento_fonte: { tipo: 'teste', id: n }, refs: {},
        classificacao: { intencao: 'pedir_informacao', tipo_acao, urgencia: 'hoje', sensibilidade: [], destino: agente, certeza: 'alta', resumo: 'x' },
        ...extra,
      } as never),
    );
  await comServidor(rotas, { ...A, extras: { eventos: eventosFalsos(), ia: iaFalsa() } }, banco, {}, async (chamar) => {
    assert.equal((await chamar('PATCH', '/agentes/mensageiro', { versao: 0, delegacoes: { responder: true } })).status, 200);
  });

  // R3-B1: negócio aberto (sem ganho_em nem perdido_em) do contato 701 → `ignorar` é gravado como `registrar`.
  const negocio = await d.criar('negocios', { contato_id: 701, titulo: 'Compra', pipeline: 'compra', etapa_id: 1, etapa_desde: '2026-12-01T12:00:00Z', responsavel_id: 1 });
  for (const extra of [{ refs: { contato_id: 701 } }, { remetente: { papel: 'cliente', contato_id: 701 } }, { refs: { negocio_id: negocio.id } }]) {
    const r = await env('mensageiro', 'ignorar', extra);
    assert.equal(r.linha.tipo_acao, 'registrar', JSON.stringify(extra));
    assert.equal(r.linha.estado, 'executada', JSON.stringify(extra));
  }
  // Pela negociação citada: o contato dela tem o negócio aberto.
  const negr = await d.criar('negociacoes', { codigo: 'N-R3A', estado: 'ativa', conduzida_por: 'ia', contato_id: 701, negocio_id: negocio.id });
  assert.equal((await env('negociador', 'ignorar', { refs: { negociacao_id: negr.id } })).linha.tipo_acao, 'registrar', 'pela negociação');
  // Sem negócio aberto: `ignorar` segue. Negócio ganho, perdido ou removido não conta.
  assert.equal((await env('mensageiro', 'ignorar', { refs: { contato_id: 702 } })).linha.tipo_acao, 'ignorar', 'sem negócio');
  const ganho = await d.criar('negocios', { contato_id: 703, titulo: 'Ganho', pipeline: 'compra', etapa_id: 1, etapa_desde: '2026-12-01T12:00:00Z', responsavel_id: 1, ganho_em: '2026-12-10T12:00:00Z' });
  assert.equal((await env('mensageiro', 'ignorar', { refs: { contato_id: 703 } })).linha.tipo_acao, 'ignorar', 'ganho não é aberto');
  assert.equal((await env('mensageiro', 'ignorar', { refs: { negocio_id: ganho.id } })).linha.tipo_acao, 'ignorar', 'ganho pelo negócio');
  const removido = await d.criar('negocios', { contato_id: 704, titulo: 'Removido', pipeline: 'compra', etapa_id: 1, etapa_desde: '2026-12-01T12:00:00Z', responsavel_id: 1 });
  await d.remover('negocios', Number(removido.id), 1);
  assert.equal((await env('mensageiro', 'ignorar', { refs: { contato_id: 704 } })).linha.tipo_acao, 'ignorar', 'removido não conta');
  // Negócio aberto de OUTRA conta, com o mesmo contato e o mesmo número, não conta.
  const outro = await banco.dados(200).criar('negocios', { contato_id: 705, titulo: 'Outra conta', pipeline: 'compra', etapa_id: 1, etapa_desde: '2026-12-01T12:00:00Z', responsavel_id: 1 });
  assert.equal((await env('mensageiro', 'ignorar', { refs: { contato_id: 705 } })).linha.tipo_acao, 'ignorar', 'outra conta pelo contato');
  assert.equal((await env('mensageiro', 'ignorar', { refs: { negocio_id: outro.id } })).linha.tipo_acao, 'ignorar', 'outra conta pelo negócio');

  // R3-B2: negociação citada encerrada + outra ativa do mesmo contato (achada pelo contato DA encerrada) → escala.
  const velha = await d.criar('negociacoes', { codigo: 'N-R3V', estado: 'perdida', conduzida_por: 'ia', contato_id: 801, negocio_id: 901 });
  const ativa = await d.criar('negociacoes', { codigo: 'N-R3N', estado: 'ativa', conduzida_por: 'ia', contato_id: 801, negocio_id: 902 });
  let r = await env('mensageiro', 'responder', { refs: { negociacao_id: velha.id } });
  assert.equal(r.linha.estado, 'escalada', 'encerrada com outra ativa do contato');
  assert.match(r.linha.por_que_parou, /negociação em andamento/);
  // Também pelo negócio da encerrada.
  const encerrada903 = await d.criar('negociacoes', { codigo: 'N-R3W', estado: 'ganha', conduzida_por: 'ia', contato_id: 802, negocio_id: 903 });
  const pelaNegocio = await d.criar('negociacoes', { codigo: 'N-R3X', estado: 'ativa', conduzida_por: 'ia', contato_id: 803, negocio_id: 903 });
  assert.equal((await env('mensageiro', 'responder', { refs: { negociacao_id: encerrada903.id } })).linha.estado, 'escalada', 'pelo negócio da encerrada');
  // Encerrada sem nenhuma ativa do cliente → escala e não executa, nem o automático; com motivo em frase.
  await d.atualizar('negociacoes', Number(ativa.id), { estado: 'ganha' });
  await d.atualizar('negociacoes', Number(pelaNegocio.id), { estado: 'perdida' });
  for (const verbo of ['responder', 'registrar']) {
    r = await env('mensageiro', verbo, { refs: { negociacao_id: velha.id } });
    assert.equal(r.linha.estado, 'escalada', verbo);
    assert.match(r.linha.por_que_parou, /já foi encerrada e este cliente não tem outra em andamento/, verbo);
    assert.equal(r.linha.efeito, null, `${verbo}: sem efeito executado`);
  }
  // Ativa de OUTRA conta com o mesmo contato e o mesmo negócio não conta: segue encerrada sem ativa.
  await banco.dados(200).criar('negociacoes', { codigo: 'N-R3O', estado: 'ativa', conduzida_por: 'ia', contato_id: 801, negocio_id: 901 });
  r = await env('mensageiro', 'responder', { refs: { negociacao_id: velha.id } });
  assert.equal(r.linha.estado, 'escalada');
  assert.match(r.linha.por_que_parou, /já foi encerrada/, 'outra conta não conta como ativa');
});
