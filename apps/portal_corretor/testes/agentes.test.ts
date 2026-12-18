import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import schema from '../schema.json';
import manifesto from '../manifesto.json';
import { rotas } from '../backend/rotas';
import { MAXIMO_EXECUCOES_MES } from '../backend/agentes-dados';
import { CATALOGO_AGENTES, MODELOS_AGENTE, inicioDoDiaNoFuso, linhaDosAgentes, rotuloDaExecucao } from '../comum/agentes';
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
  // Os rótulos fixos do catálogo nomeiam o que nunca entra ("Seu ponto de recuo"): são nomes, não valores.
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
  assert.deepEqual(n.nunca_entra.slice(0, 3), ['Seu ponto de recuo', 'Seu alvo', 'A alternativa do vendedor (BATNA)']);
  // O Meu agente não tem interruptor nem limite: o controle é o token (permissoes.md).
  assert.equal(CATALOGO_AGENTES.meu_agente.limite, null);
  assert.deepEqual(CATALOGO_AGENTES.meu_agente.acoes, []);
  assert.match(CATALOGO_AGENTES.meu_agente.texto_estado!, /equipe da plataforma/);
  // O schema aceita os quatro, e a tabela nova é segregada e restrita.
  const t = (schema.tabelas as Record<string, any>).agentes_conta;
  assert.equal(t.segregada_por_conta, true);
  assert.equal(t.acesso_externo, 'restrito');
  assert.deepEqual(t.colunas.modelo.opcoes, [...MODELOS_AGENTE]);
  assert.deepEqual(t.colunas.limite_dia.intervalo, { min: 1, max: 1000 });
});

test('rótulos do histórico e linha do menu', () => {
  assert.equal(rotuloDaExecucao({ decisao: 'pendente' }), 'Sugeriu contraproposta');
  assert.equal(rotuloDaExecucao({ decisao: 'passagem' }), 'Passou a você: limite do mandato');
  assert.equal(rotuloDaExecucao({ decisao: 'passagem', bloqueado_por: 'limite_diario' }), 'Passou a você: limite diário');
  assert.equal(rotuloDaExecucao({ decisao: 'passagem', bloqueado_por: 'ABAIXO_DO_RECUO' }), 'Bloqueado pela validação: piso do mandato');
  assert.equal(linhaDosAgentes([{ modelo: 'negociador', estado: 'ligado' }, { modelo: 'meu_agente', estado: 'ativacao_assistida' }, { modelo: 'atendente_site', estado: 'em_breve' }, { modelo: 'mensageiro', estado: 'em_breve' }]), '1 ligado · 2 em breve');
  assert.equal(linhaDeEstado('agentes', {}), 'quem trabalha com você');
  assert.deepEqual(MENU_AJUSTES.map((a) => a.label), ['Conta e marca', 'Agentes', 'Conexões', 'Funil e abordagens', 'Horário de atendimento', 'Privacidade']);
  assert.equal(itemDoMenu('negociador'), 'agentes');
  assert.equal(itemDoMenu('mensageiro'), 'agentes');
  assert.equal(itemDoMenu('conexoes'), 'conexoes');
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
    assert.deepEqual(r.corpo.agentes.map((a: any) => [a.modelo, a.estado]), [['negociador', 'ligado'], ['meu_agente', 'ativacao_assistida'], ['atendente_site', 'desligado'], ['mensageiro', 'em_breve']]);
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
    // Só o Negociador aceita escrita nesta versão; fora do catálogo, também 404.
    for (const m of ['mensageiro', 'meu_agente', 'outro']) {
      r = await chamar('PATCH', `/agentes/${m}`, { versao: 0, ligado: true });
      assert.equal(r.status, 404, m);
    }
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
  const bloco = manifesto.rotas as Record<string, { rota: string; classe?: string }>;
  const minhas = Object.values(bloco).filter((d) => d.rota.split(' ')[1].startsWith('/agentes'));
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

test('tela Agentes: chama o app só por chamarApi/enviar, mostra "Nunca entra" e as permissões, e o Negociador tem "← Agentes"', () => {
  const tela = raiz('frontend/telas/agentes.ts');
  assert.doesNotMatch(tela, /urbiVerso\.api\(|urbiVerso\.fetch\(|\bfetch\(/, 'só chamarApi/enviar (X-Conta)');
  assert.match(tela, /chamarApi\('\/agentes'\)/);
  assert.match(tela, /enviar\('PATCH', `\/agentes\/\$\{a\.modelo\}`/);
  for (const texto of ['Nunca entra', 'Permissões', 'O que pode ver', 'O que faz', 'Limite e uso', 'Histórico', 'Configurar o Negociador', 'Limite por dia']) assert.ok(tela.includes(texto), texto);
  assert.match(tela, /customElement\('pc-ajustes-agentes'\)/);
  assert.doesNotMatch(tela, /<style|style=/, 'UI só com urbi-* e tokens');
  assert.doesNotMatch(tela, /recuo_c|alvo_c|batna_vendedor/);
  const ajustes = raiz('frontend/telas/ajustes.ts');
  assert.match(ajustes, /<pc-ajustes-agentes \.ir=\$\{ir\}>/);
  assert.match(ajustes, /voltarAgentes/);
  assert.match(ajustes, /Ver no Início/);
});
