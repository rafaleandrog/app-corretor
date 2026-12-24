import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { contatoDoEndereco, enderecoDoAssistente, REDIRECIONAMENTOS, redirecionar, resolverEndereco } from '../frontend/enderecos';
import { abaAtual, normalizarAliasConectar } from '../frontend/telas/ajustes';
import { TELAS_APP } from '../comum/assistente';

// Endereços antigos da rodada 5 (roteiro § 12.4): um teste por linha da tabela. O esperado é escrito à mão, e
// não lido da tabela, para a troca de um destino numa issue de tela aparecer aqui.

/** [endereço de hoje, onde ele abre agora (`null`: já é o certo), o destino do roteiro que ainda não existe]. */
const LINHAS: [string, string | null, string?][] = [
  ['/agenda', '/?aba=agenda', '/?aba=tarefas'],
  ['/?aba=agenda', null, '/?aba=tarefas'],
  ['/desempenho', '/numeros'],
  ['/numeros', null, '/?aba=conversao'],
  ['/funil', '/clientes?visao=funil'],
  ['/minha-pagina', '/pagina'],
  ['/conta', '/ajustes?aba=conta'],
  ['/ajustes/conta', '/ajustes?aba=conta'],
  ['/ajustes/marca', '/ajustes?aba=conta'],
  ['/ajustes?aba=marca', '/ajustes?aba=conta'],
  ['/ajustes/agentes', '/ajustes?aba=agentes'],
  ['/ajustes/whatsapp', '/ajustes?aba=whatsapp'],
  ['/ajustes/instagram', '/ajustes?aba=instagram'],
  ['/ajustes/conexoes', '/ajustes?aba=instagram'],
  ['/ajustes?aba=conexoes', '/ajustes?aba=instagram'],
  ['/ajustes/equipe', '/ajustes?aba=equipe'],
  ['/ajustes/avisos', '/ajustes?aba=avisos'],
  ['/ajustes/funil', '/ajustes?aba=funil'],
  ['/ajustes/atendimento', '/ajustes?aba=atendimento'],
  ['/ajustes/privacidade', '/ajustes?aba=privacidade'],
  ['/ajustes/negociador', '/ajustes?aba=negociador'],
  ['/ajustes/mensageiro', '/ajustes?aba=agentes&agente=mensageiro'],
  ['/ajustes?aba=conectar-agente', '/ajustes?aba=agentes&agente=meu_agente&secao=conectar'],
  ['/ajustes?aba=atendente', '/ajustes?aba=agentes&agente=atendente_site&secao=ajustes'],
];
const partes = (e: string): [string, string] => (e.includes('?') ? [e.slice(0, e.indexOf('?')), e.slice(e.indexOf('?'))] : [e, '']);

test('a tabela de redirecionamento inteira está coberta, linha por linha', () => {
  assert.equal(LINHAS.length, REDIRECIONAMENTOS.length);
});

for (const [i, [de, para, final]] of LINHAS.entries()) {
  test(`endereço antigo ${de} → ${para ?? 'o de hoje'}${final ? ` (depois, ${final})` : ''}`, () => {
    const [sub, busca] = partes(de);
    assert.equal(redirecionar(sub, busca), para);
    assert.equal(redirecionar(sub === '/' ? sub : `${sub}/`, busca), para, 'com a barra no fim');
    // O destino abre uma tela que existe hoje, nunca uma vazia, e é estável: chegar nele não troca de novo.
    const destino = para ?? de;
    assert.ok(resolverEndereco(partes(destino)[0]).chave, destino);
    assert.equal(redirecionar(...partes(destino)), null, 'o destino é estável');
    assert.equal(REDIRECIONAMENTOS[i].final?.para, final, 'o destino que falta está anotado na tabela');
  });
}

test('o retorno do Instagram leva `code` e `state` inteiros para a seção', () => {
  assert.equal(redirecionar('/ajustes/conexoes', '?code=AQB%2Fx-1%3D&state=st_9.z'), '/ajustes?code=AQB%2Fx-1%3D&state=st_9.z&aba=instagram');
  const erro = new URLSearchParams(redirecionar('/ajustes/conexoes', '?error=access_denied&error_reason=user_denied&state=st')!.split('?')[1]);
  assert.deepEqual([...erro], [['error', 'access_denied'], ['error_reason', 'user_denied'], ['state', 'st'], ['aba', 'instagram']]);
  // A seção consome só o que é do retorno: a aba fica na barra.
  const tela = readFileSync(resolve(process.cwd(), 'frontend/telas/conexoes.ts'), 'utf8');
  assert.match(tela, /'code'/);
  assert.doesNotMatch(tela, /replaceState\([^)]*href\('\/ajustes'\)\s*\)/, 'não apaga a query inteira');
});

test('a query que chegou vale mais que a do destino, e o resto dela segue', () => {
  assert.equal(redirecionar('/funil', '?busca=ana&visao=lista'), '/clientes?busca=ana&visao=lista');
  assert.equal(redirecionar('/desempenho', '?dias=90'), '/numeros?dias=90');
  assert.equal(redirecionar('/ajustes', '?aba=conectar-agente&agente=x&y=1'), '/ajustes?y=1&aba=agentes&agente=meu_agente&secao=conectar');
  for (const [sub, busca] of [['/', ''], ['/clientes', '?item=7'], ['/ajustes', ''], ['/ajustes', '?aba=equipe'], ['/numeros', '?relatorio=resumo'], ['/assistente', '']]) {
    assert.equal(redirecionar(sub, busca), null, `${sub}${busca}`);
  }
});

test('trocar o destino pelo do roteiro basta para a issue da tela: a cadeia segue', () => {
  const definitiva = REDIRECIONAMENTOS.map((r) => (r.final ? { ...r, para: r.final.para, troca: ['aba'] } : r));
  assert.equal(redirecionar('/agenda', '', definitiva), '/?aba=tarefas');
  assert.equal(redirecionar('/', '?aba=agenda', definitiva), '/?aba=tarefas');
  assert.equal(redirecionar('/desempenho', '?dias=90', definitiva), '/?dias=90&aba=conversao', 'Desempenho → Números → a aba do Início');
});

test('cada seção de Ajustes abre pela aba do endereço novo e o Assistente continua sabendo qual é', () => {
  const g = globalThis as Record<string, unknown>;
  for (const [de, para] of LINHAS) {
    if (!para?.startsWith('/ajustes')) continue;
    const [sub, busca] = partes(para);
    g.window = { location: { pathname: `/portal_corretor${sub}`, search: busca } };
    g.urbiVerso = { subRota: () => sub, contexto: () => ({ roles: ['corretor'] }) };
    const aba = new URLSearchParams(busca).get('aba')!;
    assert.equal(abaAtual(), aba, de);
    const agente = new URLSearchParams(busca).get('agente');
    assert.equal(enderecoDoAssistente(sub, busca), agente === 'mensageiro' ? '/ajustes/mensageiro' : `/ajustes/${aba}`);
  }
  assert.equal(enderecoDoAssistente('/', '?aba=agenda'), '/agenda');
  assert.equal(enderecoDoAssistente('/clientes', '?aba=x'), '/clientes');
  assert.equal(enderecoDoAssistente('/ajustes', '?aba=__proto__'), '/ajustes');
});

test('quem chega por um endereço antigo mantém o contexto que o Assistente tinha dele', () => {
  for (const [de, para] of LINHAS) {
    const [sub, busca] = partes(de);
    const antigo = TELAS_APP[sub];
    if (!antigo || busca) continue;
    const novo = TELAS_APP[enderecoDoAssistente(...partes(para ?? de))];
    // `/ajustes/marca` cai em Seu perfil: o mesmo nome, com o artigo de ajuda do perfil.
    assert.equal(novo.nome, antigo.nome, de);
    if (de !== '/ajustes/marca') assert.equal(novo.doc, antigo.doc, de);
  }
});

test('o nome que o Assistente guarda não muda o cliente em foco, com o Funil ou a Lista', () => {
  assert.equal(enderecoDoAssistente('/clientes', '?visao=funil&item=7'), '/funil');
  // A visão troca sem trocar de tela: a tela guardada segue `/funil` com a query da Lista.
  for (const busca of ['', '?item=7', '?visao=lista&item=7', '?visao=funil', '?visao=funil&item=7', '?visao=negociacoes&item=7', '?item=abc']) {
    assert.equal(contatoDoEndereco('/funil', busca), contatoDoEndereco('/clientes', busca), busca);
  }
  assert.equal(contatoDoEndereco('/funil', '?item=7'), 7);
  assert.equal(contatoDoEndereco('/funil', '?visao=funil&item=7'), 7);
});

/** Barra mínima: `replaceState` só troca o endereço. */
function barra(endereco: string) {
  const url = new URL(`/portal_corretor${endereco}`, 'https://instancia.exemplo');
  const g = globalThis as Record<string, unknown>;
  g.window = { location: url };
  g.history = {
    state: null,
    replaceState(_e: unknown, _t: string, nova: string) {
      const n = new URL(nova, url);
      url.pathname = n.pathname;
      url.search = n.search;
    },
  };
  g.urbiVerso = {
    subRota: () => url.pathname.replace(/^\/portal_corretor/, '') || '/',
    href: (s: string) => `/portal_corretor${s}`,
  };
  return () => [url.pathname.replace(/^\/portal_corretor/, ''), Object.fromEntries(url.searchParams)];
}

/** [endereço antigo, agente, aba do agente]. */
const DOS_AGENTES: [string, string, string?][] = [
  ['/ajustes?aba=conectar-agente', 'meu_agente', 'conectar'],
  ['/ajustes?aba=atendente', 'atendente_site', 'ajustes'],
  ['/ajustes?aba=mensageiro', 'mensageiro'],
  ['/ajustes/mensageiro', 'mensageiro'],
];

test('endereço antigo de agente abre na aba certa, também com `secao` velha e com o app já em Ajustes', () => {
  for (const [antigo, agente, secao] of DOS_AGENTES) {
    for (const sobra of ['', 'secao=historico', 'agente=negociador&secao=permissoes', 'y=1']) {
      const de = sobra ? `${antigo}${antigo.includes('?') ? '&' : '?'}${sobra}` : antigo;
      const esperado = { aba: 'agentes', agente, ...(secao ? { secao } : {}), ...(sobra === 'y=1' ? { y: '1' } : {}) };
      // Pela tela (o app aberto em Ajustes não passa pela chegada).
      const ler = barra(de);
      normalizarAliasConectar();
      assert.deepEqual(ler(), ['/ajustes', esperado], de);
      // Pela chegada (a tabela); `?aba=mensageiro` não está nela.
      const novo = redirecionar(...partes(de));
      if (antigo === '/ajustes?aba=mensageiro') continue;
      assert.deepEqual([partes(novo!)[0], Object.fromEntries(new URLSearchParams(partes(novo!)[1]))], ['/ajustes', esperado], de);
    }
  }
});

test('depois de chegar, a normalização não desfaz a troca de aba nem de agente', () => {
  for (const busca of ['?aba=agentes&agente=meu_agente&secao=historico', '?aba=agentes&agente=atendente_site&secao=o-que-faz', '?aba=agentes&agente=negociador', '?aba=equipe', '?aba=__proto__']) {
    const ler = barra(`/ajustes${busca}`);
    const antes = ler();
    normalizarAliasConectar();
    assert.deepEqual(ler(), antes, busca);
    assert.equal(redirecionar('/ajustes', busca), null, busca);
  }
});
