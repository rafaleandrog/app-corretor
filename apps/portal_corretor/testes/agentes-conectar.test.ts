import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CAMINHO_MCP, CATALOGO_AGENTES, FERRAMENTAS_DA_PLATAFORMA, FRASE_O_QUE_E, FRASE_PEDIDO_INCOMPLETO, FRASE_VARIAS_CONTAS, NUNCA_PODE, PODE_ESCRITA, PODE_LEITURA, pedidoIncompleto, textoDoPedido } from '../comum/agentes';
import { ALIAS_CONECTAR_AGENTE, ehAbaAjustes } from '../comum/ajustes';

// Meu agente › Conectar seu agente (#298): as listas da tela são texto fixo e precisam casar com o
// manifesto (as ferramentas MCP do app). A tela promete só o que o código garante (#298, terceira rodada): os
// itens nomeiam a área, nunca o efeito de uma ferramenta. A tela em si é conferida em `agentes-chromium.test.ts`.

const manifesto = JSON.parse(readFileSync(new URL('../manifesto.json', import.meta.url), 'utf8'));
const rotas: Record<string, { rota: string; descricao?: string; destrutiva?: boolean; classe?: string; categoria?: string }> = manifesto.rotas;
/**
 * Ferramenta = rota com `descricao` (as demais são auxiliares de tela, cobertas ou transporte), no endereço do
 * Meu agente (a raiz do app), que serve só as sem `categoria`. As da categoria `agentes` são do Porteiro, do
 * Mensageiro e do Negociador (B11), e as de `empreendimentos` têm endereço à parte (#441).
 */
const ferramentas = Object.entries(rotas).filter(([, r]) => r.descricao && !r.categoria);

const plataforma = new Set<string>(FERRAMENTAS_DA_PLATAFORMA);

test('cada item de "Pode" casa com ferramentas do endereço: do manifesto ou da plataforma', () => {
  for (const item of [...PODE_LEITURA, ...PODE_ESCRITA]) {
    assert.ok(item.ferramentas.length > 0, item.texto);
    for (const nome of item.ferramentas) assert.ok((rotas[nome]?.descricao && !rotas[nome].categoria) || plataforma.has(nome), `${item.texto}: "${nome}" não é ferramenta do endereço`);
  }
});

test('as ferramentas da plataforma na raiz são as da documentação (mcp.md) e não colidem com o manifesto', () => {
  assert.deepEqual([...FERRAMENTAS_DA_PLATAFORMA], ['docs_listar', 'docs_ler']);
  for (const nome of plataforma) assert.equal(rotas[nome], undefined, nome);
  // Sem ferramentas de dados: elas somem das tabelas `restrito` (banco-de-dados.md § acesso_externo).
  const schema = JSON.parse(readFileSync(new URL('../schema.json', import.meta.url), 'utf8'));
  const tabelas = Object.entries(schema.tabelas ?? schema) as [string, { acesso_externo?: string }][];
  const comAcesso = tabelas.filter(([, t]) => t && typeof t === 'object' && 'acesso_externo' in t);
  assert.ok(comAcesso.length > 0, 'schema sem tabelas');
  for (const [nome, t] of comAcesso) assert.equal(t.acesso_externo, 'restrito', `${nome}: abriria dados_* no endereço do agente`);
});

test('"Pode, só leitura" casa só com GET e as da plataforma; "Pode também" só com escrita', () => {
  for (const item of PODE_LEITURA) for (const nome of item.ferramentas) if (!plataforma.has(nome)) assert.match(rotas[nome].rota, /^GET /, `${item.texto}: ${nome}`);
  for (const item of PODE_ESCRITA) for (const nome of item.ferramentas) {
    assert.ok(!plataforma.has(nome), nome);
    assert.doesNotMatch(rotas[nome].rota, /^GET /, `${item.texto}: ${nome}`);
  }
});

test('as remoções da lista são as ferramentas marcadas como arriscadas', () => {
  const remover = PODE_ESCRITA.find((i) => i.texto.startsWith('Remover'))!;
  assert.ok(remover.ferramentas.length > 0);
  for (const nome of remover.ferramentas) assert.equal(rotas[nome].destrutiva, true, nome);
});

test('toda ferramenta do endereço aparece em um item só: GET e plataforma em "Pode", o resto em "Pode também"', () => {
  const todas = [...PODE_LEITURA, ...PODE_ESCRITA].flatMap((i) => i.ferramentas);
  assert.equal(new Set(todas).size, todas.length, 'ferramenta repetida entre itens');
  const lidas = new Set(PODE_LEITURA.flatMap((i) => i.ferramentas));
  const escritas = new Set(PODE_ESCRITA.flatMap((i) => i.ferramentas));
  for (const [nome, r] of ferramentas) {
    if (/^GET /.test(r.rota)) assert.ok(lidas.has(nome), `${nome} (leitura) não está em PODE_LEITURA`);
    else assert.ok(escritas.has(nome), `${nome} (escrita) não está em PODE_ESCRITA`);
  }
  for (const nome of plataforma) assert.ok(lidas.has(nome), `${nome} (plataforma) não está em PODE_LEITURA`);
  assert.equal(todas.length, ferramentas.length + plataforma.size, 'item com ferramenta que não existe');
});

test('"Nunca pode" confere os nomes e rotas do manifesto: nenhuma ferramenta é rota de negociação, mandato ou proposta', () => {
  // O mandato (recuo, alvo, BATNA) mora em `mandatos_negociacao` e só sai pelas rotas de negociação, que não
  // são ferramentas; a busca e o Hoje, que citam negociações, passam por `semSigilo`.
  for (const [nome, r] of ferramentas) assert.doesNotMatch(`${nome} ${r.rota}`, /negociac|negociador|propostas?|mandato|batna|recuo/i, nome);
  const busca = readFileSync(new URL('../backend/busca.ts', import.meta.url), 'utf8');
  assert.match(busca, /res\.json\(\s*semSigilo\(/);
  const funil = readFileSync(new URL('../backend/funil.ts', import.meta.url), 'utf8');
  assert.match(funil, /return semSigilo\(/);
  assert.equal(NUNCA_PODE.length, 3);
  assert.match(NUNCA_PODE[0], /mandato das negociações: o ponto de recuo, o alvo e a BATNA/);
  assert.match(NUNCA_PODE[1], /conta a que você não tem acesso/);
  assert.match(NUNCA_PODE[2], /acesso só de leitura/);
});

/** Todo texto que o Meu agente mostra ou documenta: tela, doc, cartão do catálogo e linha de docs/agentes.md. */
function textosDoMeuAgente() {
  const doc = readFileSync(new URL('../docs/conectar-seu-agente.md', import.meta.url), 'utf8').replace(/\s+/g, ' ');
  const fonte = readFileSync(new URL('../frontend/telas/agentes-conectar.ts', import.meta.url), 'utf8');
  const tabela = readFileSync(new URL('../docs/agentes.md', import.meta.url), 'utf8').split('\n').find((l) => l.startsWith('| **Meu agente**'))!;
  const cartao = CATALOGO_AGENTES.meu_agente;
  const listas = [...PODE_LEITURA, ...PODE_ESCRITA].map((i) => i.texto).concat(NUNCA_PODE, FRASE_O_QUE_E, FRASE_VARIAS_CONTAS);
  return { doc, fonte, tabela, cartao, todos: [doc, fonte, tabela, ...cartao.contexto_liberado, ...cartao.nunca_entra, ...listas] };
}

test('o Meu agente não descreve efeito por ferramenta: os itens só nomeiam a área', () => {
  const { todos } = textosDoMeuAgente();
  const efeito = /Portal do Cliente|sai de lá|pode abrir|abrir uma negocia|entra na conversa|aparece ao cliente|só (o )?código|detalhe das negociações|visitante e o cliente veem|encerra o portal|marcada como arriscada|com o valor/i;
  for (const t of todos) assert.doesNotMatch(t, efeito, t.slice(0, 80));
  for (const i of [...PODE_LEITURA, ...PODE_ESCRITA]) assert.doesNotMatch(i.texto, /[(;:]/, `item com efeito ou ressalva: ${i.texto}`);
});

test('o Meu agente não promete "outra conta" e avisa quem atende várias contas', () => {
  const { doc, fonte, tabela, todos } = textosDoMeuAgente();
  for (const t of todos) assert.doesNotMatch(t, /outra conta|nunca entra em outra|de outras contas/i, t.slice(0, 80));
  assert.match(FRASE_VARIAS_CONTAS, /o token age como você em todas as contas a que você tem acesso/);
  assert.match(FRASE_VARIAS_CONTAS, /dizer qual conta usar/);
  assert.match(fonte, /\$\{FRASE_VARIAS_CONTAS\}/, 'a tela mostra o aviso de várias contas');
  assert.ok(doc.includes(FRASE_VARIAS_CONTAS), 'o "Se algo der errado" do doc traz o aviso de várias contas');
  assert.match(tabela, /várias contas/);
});

test('as promessas que sobram: mandato, conta, leitura sem gravar e escrita só nas listas', () => {
  assert.match(FRASE_O_QUE_E, /nunca vê o mandato das negociações/);
  assert.match(FRASE_O_QUE_E, /só as contas a que você mesmo tem acesso/);
  assert.match(FRASE_O_QUE_E, /só de leitura, não grava nada/);
  assert.match(FRASE_O_QUE_E, /só o que está nas listas do que ele pode/);
  assert.match(FRASE_O_QUE_E, /é uma requisição a uma rota do próprio app, com o seu acesso/);
  // Nada de equivalência total: o agente não faz tudo o que as telas fazem (muita escrita de tela é auxiliar_de_tela).
  for (const t of textosDoMeuAgente().todos) assert.doesNotMatch(t.replace(/\s+/g, ' '), /faz o que você faz nas telas|mesmos efeitos|mesmo efeito|mesma rota que a tela|como se você fizesse|mesma coisa na tela|as telas fazem|como a tela faz|só na tela|mesmas regras e checagens/i, t.slice(0, 80));
  // O cartão do Meu agente e a linha de docs/agentes.md prometem o mesmo, nada a mais.
  const { tabela, cartao } = textosDoMeuAgente();
  assert.deepEqual(cartao.nunca_entra, ['Mandato, recuo, alvo e BATNA das negociações', 'Conta a que você não tem acesso']);
  for (const c of cartao.contexto_liberado) assert.ok(tabela.includes(c.charAt(0).toLowerCase() + c.slice(1)) || tabela.includes(c), `docs/agentes.md não traz: ${c}`);
  for (const c of cartao.nunca_entra) assert.ok(tabela.toLowerCase().includes(c.toLowerCase()), `docs/agentes.md não traz: ${c}`);
});

test('a tela e o doc dizem o mesmo e não prometem comportamento do cliente de IA', () => {
  const { doc, fonte } = textosDoMeuAgente();
  for (const t of [...PODE_LEITURA, ...PODE_ESCRITA].map((i) => i.texto).concat(NUNCA_PODE)) {
    assert.ok(doc.includes(t.charAt(0).toLowerCase() + t.slice(1)), `o doc não traz: ${t}`);
  }
  // "O que é": a tela usa a frase de comum/agentes.ts, e o doc abre com ela; nada de "enxerga o que você enxerga".
  assert.match(fonte, /export \{ FRASE_O_QUE_E \}/);
  assert.ok(doc.includes(FRASE_O_QUE_E), 'o doc não traz o "O que é" da tela');
  for (const texto of [doc, fonte, FRASE_O_QUE_E, PODE_ESCRITA.map((i) => i.texto).join(' ')]) {
    assert.doesNotMatch(texto, /pede confirmação antes/);
    assert.doesNotMatch(texto, /só enxerga a sua conta/);
    assert.doesNotMatch(texto, /enxerga o que você enxerga/);
  }
});

test('o endereço do servidor é o do manifesto do app e nenhum token passa pela tela', () => {
  assert.equal(CAMINHO_MCP, `/mcp/apps/${manifesto.id ?? manifesto.app_id ?? 'portal_corretor'}`);
  const fonte = readFileSync(new URL('../frontend/telas/agentes-conectar.ts', import.meta.url), 'utf8');
  assert.doesNotMatch(fonte, /<urbi-(input|textarea)|<input|<textarea/);
  assert.doesNotMatch(fonte, /urbiVerso\.api|\bfetch\(/, 'chama o app só por chamarApi');
  assert.match(fonte, /chamarApi\('\/conta'\)/);
  assert.equal((fonte.match(/chamarApi\(/g) ?? []).length, 1, 'só GET /conta');
});

test('o pedido de ativação leva nome, e-mail, conta e o acesso; campo vazio fica entre chaves', () => {
  const d = { nome: 'Ana Souza', email: 'ana@exemplo.com', conta: 'Conta Ana Souza Imóveis' };
  assert.equal(
    textoDoPedido(d, 'leitura'),
    'Olá! Quero conectar meu agente de IA ao Portal do Corretor. Nome: Ana Souza. E-mail: ana@exemplo.com. Conta: Conta Ana Souza Imóveis. Acesso: só leitura.',
  );
  assert.match(textoDoPedido(d, 'escrita'), /Acesso: leitura e escrita\.$/);
  assert.equal(pedidoIncompleto(textoDoPedido(d, 'leitura')), false);
  const vazio = textoDoPedido({ nome: '', email: null }, 'leitura');
  assert.match(vazio, /Nome: \{seu nome\}\. E-mail: \{seu e-mail\}\. Conta: \{sua conta\}\./);
  assert.equal(pedidoIncompleto(vazio), true);
  assert.equal(FRASE_PEDIDO_INCOMPLETO, 'Preencha seus dados antes de enviar');
});

test('o apelido conectar-agente não é uma seção do menu (abre Agentes › Meu agente)', () => {
  assert.equal(ALIAS_CONECTAR_AGENTE, 'conectar-agente');
  assert.equal(ehAbaAjustes(ALIAS_CONECTAR_AGENTE), false);
});
