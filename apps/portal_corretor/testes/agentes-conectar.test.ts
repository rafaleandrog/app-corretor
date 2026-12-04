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

test('toda ferramenta do manifesto aparece em um item: GET em "Pode", o resto em "Pode também"', () => {
  const lidas = new Set(PODE_LEITURA.flatMap((i) => i.ferramentas));
  const escritas = new Set(PODE_ESCRITA.flatMap((i) => i.ferramentas));
  for (const [nome, r] of ferramentas) {
    if (/^GET /.test(r.rota)) assert.ok(lidas.has(nome) && !escritas.has(nome), `${nome} (leitura) não está em PODE_LEITURA`);
    else assert.ok(escritas.has(nome) && !lidas.has(nome), `${nome} (escrita) não está em PODE_ESCRITA`);
  }
  assert.equal(lidas.size + escritas.size, ferramentas.length, 'item com ferramenta que não existe ou repetida');
});

test('"Nunca pode" é verdade: nenhuma ferramenta toca mandato, negociador ou proposta; só busca e Hoje leem negociação, e o texto diz isso', () => {
  // Nome e rota: nenhuma ferramenta (leitura ou escrita) mexe em negociação, mandato, negociador ou proposta.
  for (const [nome, r] of ferramentas) assert.doesNotMatch(`${nome} ${r.rota}`, /negociac|negociador|propostas?|mandato|batna|recuo/i, nome);
  // Descrição: quem fala de negociação, proposta ou Negociador é conhecido, e só os negocio_* escrevem.
  const comNegociacao = ferramentas.filter(([, r]) => /negocia[çc]|negociador|proposta|mandato|batna|recuo/i.test(r.descricao!)).map(([n]) => n);
  const permitidas = ['busca_ler', 'inicio_ler', 'conversas_listar', 'conversa_ler', 'negocio_criar', 'negocio_editar', 'negocio_remover', 'automacoes_ler'];
  for (const nome of comNegociacao) assert.ok(permitidas.includes(nome), `${nome} fala de negociação: confira o texto de "Pode"/"Nunca pode"`);
  for (const nome of comNegociacao) if (!/^GET /.test(rotas[nome].rota)) assert.match(nome, /^negocio_/, `${nome}: escrita que fala de negociação`);
  // Quem aciona o Negociador (negocio_*) tem o aviso no item de escrita.
  const acionam = ferramentas.filter(([, r]) => /acionar o Negociador/.test(r.descricao!)).map(([n]) => n);
  assert.ok(acionam.length > 0);
  for (const nome of acionam) {
    const item = PODE_ESCRITA.find((i) => i.ferramentas.includes(nome))!;
    assert.match(item.texto, /Proposta pode acionar o Negociador/, nome);
  }
  // O texto: o que ele vê sobre negociação (busca e Hoje) está dito; o que nunca vê e nunca faz também.
  const leitura = PODE_LEITURA.map((i) => i.texto).join(' ');
  assert.match(leitura, /negociações \(da negociação, só o código, o estado, o cliente e o imóvel\)/);
  assert.match(leitura, /propostas do comprador que esperam resposta, com o valor oferecido/);
  const nunca = NUNCA_PODE.join(' ');
  assert.match(nunca, /mandato das negociações nem o ponto de recuo, o alvo e a BATNA do vendedor/);
  assert.match(nunca, /Criar ou mudar negociações, propostas e mandatos, nem mudar os ajustes do Negociador/);
  assert.match(nunca, /outro corretor/);
  assert.doesNotMatch(nunca, /Ver ou mexer em negociações/);
});

test('a tela e o doc dizem o mesmo e não prometem comportamento do cliente de IA', () => {
  const doc = readFileSync(new URL('../docs/conectar-seu-agente.md', import.meta.url), 'utf8').replace(/\s+/g, ' ');
  const fonte = readFileSync(new URL('../frontend/telas/agentes-conectar.ts', import.meta.url), 'utf8');
  for (const t of [...PODE_LEITURA, ...PODE_ESCRITA].map((i) => i.texto).concat(NUNCA_PODE)) {
    assert.ok(doc.includes(t.charAt(0).toLowerCase() + t.slice(1)), `o doc não traz: ${t}`);
  }
  for (const texto of [doc, fonte, PODE_ESCRITA.map((i) => i.texto).join(' ')]) {
    assert.doesNotMatch(texto, /pede confirmação antes/);
    assert.doesNotMatch(texto, /só enxerga a sua conta/);
  }
  assert.match(doc, /marcada como arriscada para o agente/);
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
