import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { TemplateResult } from 'lit';
import { rotas, reagir } from '../backend/rotas';
import { estadoTela } from '../frontend/estados';
import { BancoFalso, comServidor, type Ator } from './apoio';

// #283: estados vazios que ensinam (exemplo marcado, 1 a 3 ações) e consentimento no cadastro manual.

const UNICOS = { contatos: ['telefone'], etapas_funil: ['pipeline+nome'], origens: ['canal+campanha'], playbook_funil: ['etapa_id+temperatura'], visitas: ['atividade_id'] };
const A: Ator = { usuario: 1, conta: 100, papeis: ['corretor'] };
const B: Ator = { usuario: 2, conta: 200, papeis: ['corretor'] };
const fonte = (f: string) => readFileSync(resolve(process.cwd(), f), 'utf8');

/** Texto de um template do lit, com os aninhados: o que a tela entrega aos primitivos. */
function achatar(v: unknown): string {
  if (Array.isArray(v)) return v.map(achatar).join('');
  if (v && typeof v === 'object' && 'strings' in v) {
    const t = v as TemplateResult;
    return t.strings.map((s, i) => s + (i < t.values.length ? achatar(t.values[i]) : '')).join('');
  }
  return typeof v === 'string' ? v : '';
}

test('vazio que ensina: mensagem, selo Exemplo, até 3 ações (a primeira é a principal)', () => {
  const vazio = estadoTela('vazio', {
    mensagem: 'Seus clientes aparecem aqui',
    exemplo: ['Marina Souza · Novo'],
    acoes: ['A', 'B', 'C', 'D'].map((rotulo) => ({ rotulo, aoEscolher: () => {} })),
  });
  const texto = achatar(vazio);
  assert.match(texto, /Exemplo/);
  assert.match(texto, /Marina Souza · Novo/);
  assert.match(texto, /urbi-badge/, 'o selo é o primitivo urbi-badge');
  assert.equal((texto.match(/<urbi-botao/g) ?? []).length, 3, 'a quarta ação é cortada');
  assert.match(texto, /<urbi-botao variante=primario/);
  assert.doesNotMatch(texto, /@click=[^>]*Exemplo/, 'o cartão de exemplo não é clicável');
  // Sem `exemplo` (vazio por filtro ou busca): nenhum selo. A antiga `acao` continua valendo.
  const semExemplo = achatar(estadoTela('vazio', { mensagem: 'Nenhum', acao: { rotulo: 'Ir', aoEscolher: () => {} } }));
  assert.doesNotMatch(semExemplo, /Exemplo/);
  assert.equal((semExemplo.match(/<urbi-botao/g) ?? []).length, 1);
});

test('cada vazio da tabela da #283 traz mensagem, exemplo e ações; o vazio por filtro não traz exemplo', () => {
  const casos: Array<[string, RegExp[]]> = [
    ['frontend/telas/inicio.ts', [/Nada espera você agora/, /Responder Marina/, /Cadastrar um cliente/, /Importar planilha/]],
    ['frontend/telas/inicio.ts', [/Nada marcado para hoje/, /15h visita com João/, /Agendar visita/, /novaVisita\(\)/]],
    ['frontend/telas/clientes.ts', [/Seus clientes aparecem aqui/, /Marina Souza · Novo · veio pela Página/, /Novo cliente/, /rotulo: 'Importar clientes'/]],
    ['frontend/telas/clientes-quadro.ts', [/Nenhum negócio neste funil/, /Coluna Visita/, /Abrir negócio pela ficha de um cliente/]],
    ['frontend/telas/imoveis.ts', [/Cadastre o primeiro imóvel/, /Apto 2 quartos · R\$ 450\.000/, /Novo imóvel \(com fotos\)/]],
    ['frontend/telas/estudio.ts', [/Nenhuma peça ainda/, /Carrossel · 5 imagens · legenda pronta/, /Nova peça/]],
    ['frontend/telas/pagina.ts', [/Sua página ainda não está no ar/, /Capa com seu nome/, /Mudar o endereço/, /Editar nome e foto/]],
  ];
  for (const [arquivo, padroes] of casos) for (const p of padroes) assert.match(fonte(arquivo), p, `${arquivo}: ${p}`);
  // A aba de 14 dias não tem exemplo nem fala de hoje; o exemplo da agenda só aparece sem nenhuma atividade (`tem_atividade`, qualquer status e dia) e o da fila sem nenhum cliente (`tem_cliente`).
  assert.doesNotMatch(fonte('frontend/telas/agenda.ts'), /Exemplo|exemplo|estadoTela|Nada marcado para hoje|Agendar visita/);
  // O exemplo da fila só vale sem nenhum cliente e o da agenda sem nenhuma atividade (dados da rota, não os Primeiros passos).
  assert.match(fonte('frontend/telas/inicio.ts'), /d\.tem_atividade === false\s*\? estadoTela\('vazio', \{\s*icone: 'fa-solid fa-calendar-check'/);
  assert.match(fonte('frontend/telas/inicio.ts'), /\.\.\.\(d\.tem_cliente === false \? \{ exemplo: \['Responder Marina/);
  assert.doesNotMatch(fonte('frontend/telas/inicio.ts'), /contaNova/);
  // O exemplo do Funil só vale sem negócio nenhum, em qualquer funil e estado (`tem_negocio` do quadro).
  assert.match(fonte('frontend/telas/clientes-quadro.ts'), /\.\.\.\(semNegocios \? \{ exemplo: \['Coluna Visita/);
  assert.match(fonte('frontend/telas/clientes-quadro.ts'), /const semNegocios = this\.quadro\.tem_negocio === false/);
  assert.doesNotMatch(fonte('frontend/telas/clientes-quadro.ts'), /funis \?\? \{ x: 1 \}/);
  // Vazio por filtro continua sem exemplo.
  assert.match(fonte('frontend/telas/imoveis.ts'), /mensagem: 'Nenhum imóvel com estes filtros', submensagem: 'Mude a busca ou a situação\.' \}\)/);
  assert.match(fonte('frontend/telas/clientes-quadro.ts'), /estadoVazio\(\{ icone: 'fa-solid fa-filter', mensagem: 'Nenhum negócio com estes filtros', dica: '[^']*' \}\)/);
  assert.match(fonte('frontend/telas/clientes.ts'), /mensagem: 'Nenhum cliente com estes filtros', dica: '[^']*' \}\)/);
});

test('o exemplo nunca é gravado e só aparece sem nenhum cliente e sem filtro', () => {
  const tela = fonte('frontend/telas/clientes.ts');
  const trecho = tela.slice(tela.indexOf('private semClientes()'), tela.indexOf('private lista()'));
  assert.match(trecho, /exemplo: \['Marina Souza/);
  assert.doesNotMatch(trecho, /enviar\(|'POST'|'PATCH'|'PUT'|'DELETE'/);
  assert.match(tela, /if \(!this\.carregando && !this\.falha && !this\.total && !this\.temFiltro\(\)\) return this\.semClientes\(\);/);
});

test('cadastro manual: aviso de LGPD e caixa desmarcada que não bloqueia; importação avisa uma vez', () => {
  const tela = fonte('frontend/telas/clientes.ts');
  assert.match(tela, /Cadastre só quem autorizou o contato\./);
  assert.match(tela, /nome: 'consentimento', tipo: 'booleano', rotulo: 'O cliente autorizou ser contatado', valor: false/);
  assert.doesNotMatch(tela, /nome: 'consentimento'[^}]*obrigatorio/);
  // A janela do Novo cliente (R5-15): a caixa nasce desmarcada e não é obrigatória.
  const janela = fonte('frontend/telas/novo-cliente.ts');
  assert.match(janela, /consentimento: false, erros/);
  assert.match(janela, /<urbi-checkbox label="A pessoa aceitou receber mensagens" \.marcado=\$\{live\(f\.consentimento\)\}/);
  assert.match(janela, /Você só guarda o contato de quem sabe disso \(LGPD\)\./);
  assert.match(fonte('frontend/telas/importar.ts'), /Contatos importados entram sem autorização registrada; registre na ficha de cada um\./);
});

test('POST /contatos: consentimento true grava contato, consentimento, consentimento_em e linha do tempo; sem o campo, nada; texto e null → 422', async () => {
  const banco = new BancoFalso(UNICOS);
  await comServidor(rotas, A, banco, {}, async (chamar) => {
    const com = await chamar('POST', '/contatos', { nome: 'Ana Ribeiro', telefone: '61988887777', consentimento: true });
    assert.equal(com.status, 201, JSON.stringify(com.corpo));
    assert.ok(com.corpo.consentimento_em, 'o contato volta com consentimento_em');
    const cs = banco.linhas('consentimentos').filter((c) => c.contato_id === com.corpo.id);
    assert.equal(cs.length, 1);
    assert.deepEqual([cs[0].canal, cs[0].declarado, cs[0].texto_versao, cs[0].registrado_por_id], ['cadastro_manual', false, 'v1', 1]);
    assert.ok(cs[0].aceito_em);
    assert.ok(banco.linhas('linha_do_tempo').some((l) => l.contato_id === com.corpo.id && l.tipo === 'consentimento.registrado'));

    const sem = await chamar('POST', '/contatos', { nome: 'Bruno Lima', telefone: '61977776666' });
    assert.equal(sem.status, 201);
    assert.equal(sem.corpo.consentimento_em ?? null, null);
    assert.equal(banco.linhas('consentimentos').filter((c) => c.contato_id === sem.corpo.id).length, 0);
    assert.ok(!banco.linhas('linha_do_tempo').some((l) => l.contato_id === sem.corpo.id && l.tipo === 'consentimento.registrado'));

    const falso = await chamar('POST', '/contatos', { nome: 'Caio', telefone: '61966665555', consentimento: false });
    assert.equal(falso.status, 201);
    assert.equal(banco.linhas('consentimentos').filter((c) => c.contato_id === falso.corpo.id).length, 0);

    const texto = await chamar('POST', '/contatos', { nome: 'Davi', telefone: '61955554444', consentimento: 'sim' });
    assert.equal(texto.status, 422);
    assert.equal(texto.corpo.codigo ?? texto.corpo.erro?.codigo, 'DADOS_INVALIDOS');
    assert.equal(banco.linhas('contatos').filter((c) => c.nome === 'Davi').length, 0, 'recusado, nada é gravado');

    const nulo = await chamar('POST', '/contatos', { nome: 'Edu', telefone: '61944443333', consentimento: null });
    assert.equal(nulo.status, 422, JSON.stringify(nulo.corpo));
    assert.equal(nulo.corpo.codigo ?? nulo.corpo.erro?.codigo, 'DADOS_INVALIDOS');
    assert.equal(banco.linhas('contatos').filter((c) => c.nome === 'Edu' || String(c.telefone ?? '').includes('944443333')).length, 0, 'null é recusado, nada é gravado');
  });
});

test('isolamento: a conta B não vê o contato nem o consentimento da conta A (404 na ficha)', async () => {
  const banco = new BancoFalso(UNICOS);
  let id = 0;
  await comServidor(rotas, A, banco, {}, async (chamar) => {
    id = (await chamar('POST', '/contatos', { nome: 'Ana Ribeiro', telefone: '61988887777', consentimento: true })).corpo.id;
    assert.ok((await chamar('GET', `/contatos/${id}`)).corpo.consentimento, 'A vê o consentimento na ficha');
  });
  await comServidor(rotas, B, banco, {}, async (chamar) => {
    assert.equal((await chamar('GET', `/contatos/${id}`)).status, 404);
    assert.equal((await chamar('POST', `/contatos/${id}/consentimento`, { canal: 'x' })).status, 404);
  });
});

test('formulário público grava consentimento declarado (declarado: true) para contato novo e existente', async () => {
  const banco = new BancoFalso(UNICOS);
  banco.linhas('perfis_corretor').push({ id: 9002, conta_id: 100, usuario_id: 1, ativo: true } as any);
  const ctx = banco.ctxSistema([{ id: 100, nome: 'A' }]);
  const evento = (mensagem: string) => ({ payload: { nome: 'Ana Souza', telefone: '+5561999991111', email: null, mensagem, imovel_codigo: null, origem: 'pagina', responsavel_id: 1 }, conta_id: 100 });
  await reagir.lead_recebido(evento('Quero visitar'), ctx);
  let cs = banco.linhas('consentimentos').filter((c) => c.conta_id === 100);
  assert.deepEqual(cs.map((c) => [c.declarado, c.canal]), [[true, 'formulario_pagina']], 'contato novo');
  await reagir.lead_recebido(evento('Outra dúvida'), ctx);
  cs = banco.linhas('consentimentos').filter((c) => c.conta_id === 100);
  assert.equal(cs.length, 2, 'contato existente: a nova declaração também é gravada');
  assert.ok(cs.every((c) => c.declarado === true));
  assert.equal(banco.linhas('contatos').filter((c) => c.conta_id === 100).every((c) => !c.consentimento_em), true, 'declarado não vira consentimento confirmado');
});

test('GET /inicio: tem_cliente e tem_atividade dizem se a conta tem registro (e a conta B não vê os da A)', async () => {
  const banco = new BancoFalso(UNICOS);
  await comServidor(rotas, A, banco, {}, async (chamar) => {
    const vazia = (await chamar('GET', '/inicio')).corpo;
    assert.equal(vazia.tem_cliente, false);
    assert.equal(vazia.tem_atividade, false);
    assert.equal((await chamar('POST', '/contatos', { nome: 'Ana Ribeiro', telefone: '61988887777' })).status, 201);
    const comCliente = (await chamar('GET', '/inicio')).corpo;
    assert.equal(comCliente.tem_cliente, true);
    assert.equal(comCliente.tem_atividade, false, 'cliente não é atividade: o exemplo da agenda segue');
    banco.linhas('atividades').push({ id: 1, conta_id: 100, tipo: 'ligacao', titulo: 'Ligar', status: 'feita', quando: '2020-01-01T10:00:00.000Z' } as any);
    const comAtividade = (await chamar('GET', '/inicio')).corpo;
    assert.equal(comAtividade.tem_atividade, true, 'atividade de qualquer status e dia conta');
  });
  await comServidor(rotas, B, banco, {}, async (chamar) => {
    const b = (await chamar('GET', '/inicio')).corpo;
    assert.equal(b.tem_cliente, false);
    assert.equal(b.tem_atividade, false);
  });
});

test('GET /funil/quadro: tem_negocio é true com só um negócio ganho; a conta B segue sem registro', async () => {
  const banco = new BancoFalso(UNICOS);
  await comServidor(rotas, A, banco, {}, async (chamar) => {
    await chamar('POST', '/funil/preparar');
    const vazio = await chamar('GET', '/funil/quadro');
    assert.equal(vazio.status, 200, JSON.stringify(vazio.corpo));
    assert.equal(vazio.corpo.tem_negocio, false);
    const ganha = banco.linhas('etapas_funil').find((e) => e.conta_id === 100 && e.tipo === 'ganha');
    assert.ok(ganha, 'a conta preparada tem etapa ganha');
    banco.linhas('negocios').push({ id: 1, conta_id: 100, pipeline: 'compra', etapa_id: ganha.id, contato_id: 1, titulo: 'Apto', etapa_desde: '2020-01-01T00:00:00.000Z' } as any);
    const com = (await chamar('GET', '/funil/quadro')).corpo;
    assert.equal(com.tem_negocio, true);
    assert.deepEqual(com.funis, { compra: 0, venda_captacao: 0 }, 'sem negócio aberto: o exemplo antigo apareceria');
  });
  await comServidor(rotas, B, banco, {}, async (chamar) => {
    await chamar('POST', '/funil/preparar');
    assert.equal((await chamar('GET', '/funil/quadro')).corpo.tem_negocio, false);
  });
});

test('B15 (#376): o cadastro sugerido pela conversa colada traz o aviso de LGPD do cadastro manual e só grava depois da confirmação', async () => {
  const banco = new BancoFalso(UNICOS);
  const ator: Ator = { usuario: 1, conta: 100, papeis: ['corretor'] };
  await banco.dados(100).criar('agentes_conta', { modelo: 'mensageiro', ligado: true, permissoes: {}, versao: 1 });
  await comServidor(rotas, ator, banco, {}, async (chamar) => {
    const id = (await chamar('POST', '/entradas/conversa-colada', { texto: 'Marina, 61 99999-0000', ciente_envio_ia: true })).corpo.id;
    await banco.dados(100).atualizar('acoes_agente', id, { estado: 'proposta', sugestao: { cadastro: { nome: 'Marina', telefone: '61999990000' } } });
    const r = await chamar('GET', `/entradas/${id}`);
    assert.match(r.corpo.aviso_lgpd, /Cadastre só quem autorizou o contato\./);
    assert.equal(banco.linhas('contatos').length, 0);
    const c = await chamar('POST', `/entradas/${id}/confirmar`, { nome: 'Marina', telefone: '61999990000' });
    assert.equal(c.status, 201);
    assert.equal(banco.linhas('consentimentos').length, 0, 'a caixa desmarcada não grava consentimento e não bloqueia');
  });
});
