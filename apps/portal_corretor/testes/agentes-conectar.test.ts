import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CAMINHO_MCP, FRASE_PEDIDO_INCOMPLETO, NUNCA_PODE, PODE_ESCRITA, PODE_LEITURA, pedidoIncompleto, textoDoPedido } from '../comum/agentes';
import { ALIAS_CONECTAR_AGENTE, ehAbaAjustes } from '../comum/ajustes';

// Meu agente › Conectar seu agente (#298): as listas da tela são texto fixo e precisam casar com o
// manifesto (as ferramentas MCP do app). A tela em si é conferida em `agentes-chromium.test.ts`.

const manifesto = JSON.parse(readFileSync(new URL('../manifesto.json', import.meta.url), 'utf8'));
const rotas: Record<string, { rota: string; descricao?: string; destrutiva?: boolean; classe?: string }> = manifesto.rotas;
/** Ferramenta = rota com `descricao` (as demais são auxiliares de tela, cobertas ou transporte). */
const ferramentas = Object.entries(rotas).filter(([, r]) => r.descricao);

test('cada item de "Pode" casa com ferramentas que existem no manifesto', () => {
  for (const item of [...PODE_LEITURA, ...PODE_ESCRITA]) {
    assert.ok(item.ferramentas.length > 0, item.texto);
    for (const nome of item.ferramentas) assert.ok(rotas[nome]?.descricao, `${item.texto}: "${nome}" não é ferramenta do manifesto`);
  }
});

test('"Pode, só leitura" casa só com ferramentas GET; "Pode também" só com escrita', () => {
  for (const item of PODE_LEITURA) for (const nome of item.ferramentas) assert.match(rotas[nome].rota, /^GET /, `${item.texto}: ${nome}`);
  for (const item of PODE_ESCRITA) for (const nome of item.ferramentas) assert.doesNotMatch(rotas[nome].rota, /^GET /, `${item.texto}: ${nome}`);
});

test('as remoções da lista são as ferramentas marcadas como arriscadas', () => {
  const remover = PODE_ESCRITA.find((i) => i.texto.startsWith('Remover'))!;
  assert.ok(remover.ferramentas.length > 0);
  for (const nome of remover.ferramentas) assert.equal(rotas[nome].destrutiva, true, nome);
});

test('nenhuma ferramenta toca negociação, negociador ou propostas, e "Nunca pode" diz isso', () => {
  for (const [nome, r] of ferramentas) assert.doesNotMatch(`${nome} ${r.rota}`, /negociac|negociador|propostas/i, nome);
  assert.match(NUNCA_PODE.join(' '), /negociações, mandatos e propostas/);
  assert.match(NUNCA_PODE.join(' '), /ajustes do Negociador/);
  assert.match(NUNCA_PODE.join(' '), /outro corretor/);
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
