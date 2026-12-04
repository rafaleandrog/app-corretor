import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CAMINHO_MCP, FERRAMENTAS_DA_PLATAFORMA, FRASE_O_QUE_E, FRASE_PEDIDO_INCOMPLETO, NUNCA_PODE, PODE_ESCRITA, PODE_LEITURA, pedidoIncompleto, textoDoPedido } from '../comum/agentes';
import { ALIAS_CONECTAR_AGENTE, ehAbaAjustes } from '../comum/ajustes';

// Meu agente › Conectar seu agente (#298): as listas da tela são texto fixo e precisam casar com o
// manifesto (as ferramentas MCP do app). A tela em si é conferida em `agentes-chromium.test.ts`.

const manifesto = JSON.parse(readFileSync(new URL('../manifesto.json', import.meta.url), 'utf8'));
const rotas: Record<string, { rota: string; descricao?: string; destrutiva?: boolean; classe?: string }> = manifesto.rotas;
/** Ferramenta = rota com `descricao` (as demais são auxiliares de tela, cobertas ou transporte). */
const ferramentas = Object.entries(rotas).filter(([, r]) => r.descricao);

const plataforma = new Set<string>(FERRAMENTAS_DA_PLATAFORMA);

/**
 * A enumeração conferida no código (#298, segunda rodada): cada ferramenta do endereço, o handler e o que
 * ela faz além do óbvio sobre negociação, sobre o que o cliente vê (Portal do Cliente) ou fora do app
 * (Página, seleções enviadas). O texto do item que a nomeia tem de dizer isso. Ferramenta nova no manifesto
 * sem linha aqui (nem em SEM_EFEITO) derruba o teste: alguém lê o handler antes de escrever a frase.
 */
const EFEITOS: Record<string, { onde: string; diz: RegExp }> = {
  // Leitura que devolve algo de negociação (sempre sem mandato, recuo, alvo e BATNA).
  busca_ler: { onde: 'backend/busca.ts:41 (semSigilo: código, estado, cliente, imóvel)', diz: /negociações \(da negociação, só o código, o estado, o cliente e o imóvel\)/ },
  inicio_ler: { onde: 'backend/funil.ts:509, propostasRecebidas e passagens (semSigilo; valor da oferta)', diz: /propostas do comprador que esperam resposta, com o valor oferecido/ },
  conversas_listar: { onde: 'backend/conversas.ts:198 (quem atende: corretor ou Negociador)', diz: /negociação em andamento do cliente \(só o código, o estado e quem conduz\)/ },
  conversa_ler: { onde: 'backend/conversas.ts:274-297 (negociacao: id, estado, conduzida_por, codigo)', diz: /negociação em andamento do cliente \(só o código, o estado e quem conduz\)/ },
  contato_ler: { onde: 'backend/crm.ts:325 (linha do tempo; publico.ts:776 "Ofereceu pelo portal R$…")', diz: /ofertas que ele fez pelo portal/ },
  atividade_listar: { onde: 'backend/crm.ts:608 (tarefa de publico.ts:771/818 "Responder a oferta do portal: R$…")', diz: /tarefas de responder a uma oferta do cliente, com o valor/ },
  // Escrita que abre negociação (o gatilho da etapa Proposta) e a leva ao portal do cliente.
  negocio_criar: { onde: 'backend/crm.ts:505 → negociador-entrada.ts:55-71 → negociacao.ts:276-290', diz: /etapa Proposta pode abrir uma negociação conduzida pelo Negociador, que aparece no Portal do Cliente/ },
  negocio_editar: { onde: 'backend/crm.ts:585 → negociador-entrada.ts:55-71 → negociacao.ts:276-290', diz: /etapa Proposta pode abrir uma negociação conduzida pelo Negociador, que aparece no Portal do Cliente/ },
  // Escrita que muda o que o cliente vê no portal.
  contato_editar: { onde: 'backend/crm.ts:393-395 (proximo_passo_cliente → portal.ts:244)', diz: /próximo passo para o cliente aparece no Portal do Cliente/ },
  atividade_criar: { onde: 'backend/crm.ts:719-722 (visita → agenda do portal)', diz: /visita aparece na agenda do Portal do Cliente/ },
  atividade_editar: { onde: 'backend/crm.ts:752 (visita → portal)', diz: /visita aparece na agenda do Portal do Cliente/ },
  visita_retorno_registrar: { onde: 'backend/crm.ts:814 (visita feita → portal)', diz: /visita aparece na agenda do Portal do Cliente/ },
  abordagem_feita_registrar: { onde: 'backend/funil.ts:245-246 (wa_me → chat do portal, portal.ts:293-303)', diz: /com texto pelo WhatsApp entra na conversa e aparece ao cliente no portal dele; o app não envia o WhatsApp/ },
  contato_remover: { onde: 'backend/crm.ts:412 (encerrarAcessosDoCliente)', diz: /remover um cliente encerra o portal dele/ },
  atividade_remover: { onde: 'backend/crm.ts:770 (visita sai do portal)', diz: /O que estava no Portal do Cliente, na sua Página ou numa seleção sai de lá também/ },
  // Escrita que muda a Página pública e as seleções enviadas.
  imovel_editar: { onde: 'backend/imoveis.ts:440 → vitrine.ts:96-108', diz: /muda o que o visitante e o cliente veem/ },
  imovel_remover: { onde: 'backend/imoveis.ts:461-464 → vitrine.ts:96-108', diz: /O que estava no Portal do Cliente, na sua Página ou numa seleção sai de lá também/ },
};

/** Conferidas no handler: nada sobre negociação, nada que o cliente veja, nada que saia do app. */
const SEM_EFEITO = [
  'numeros_ler', 'funil_quadro_ler', 'contatos_listar', 'imoveis_listar', 'imovel_ler', 'empreendimentos_listar', 'empreendimento_ler',
  'estudio_pecas_listar', 'estudio_peca_ler', 'pagina_ler', 'envios_listar', 'automacoes_ler', 'docs_listar', 'docs_ler',
  'contato_criar', 'contato_nota_criar', 'abordagem_adiar', 'negocio_remover', 'imovel_criar', 'empreendimento_criar', 'empreendimento_editar',
  'empreendimento_remover',
];

const itemDe = (nome: string) => [...PODE_LEITURA, ...PODE_ESCRITA].find((i) => i.ferramentas.includes(nome));

test('cada item de "Pode" casa com ferramentas do endereço: do manifesto ou da plataforma', () => {
  for (const item of [...PODE_LEITURA, ...PODE_ESCRITA]) {
    assert.ok(item.ferramentas.length > 0, item.texto);
    for (const nome of item.ferramentas) assert.ok(rotas[nome]?.descricao || plataforma.has(nome), `${item.texto}: "${nome}" não é ferramenta do endereço`);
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

test('a enumeração cobre toda ferramenta, e o item de cada uma diz o efeito sobre negociação, cliente e Página', () => {
  const enumeradas = [...Object.keys(EFEITOS), ...SEM_EFEITO];
  assert.equal(new Set(enumeradas).size, enumeradas.length, 'ferramenta em EFEITOS e em SEM_EFEITO');
  const doEndereco = [...ferramentas.map(([n]) => n), ...plataforma].sort();
  assert.deepEqual([...enumeradas].sort(), doEndereco, 'leia o handler da ferramenta nova e ponha em EFEITOS ou SEM_EFEITO');
  for (const [nome, { onde, diz }] of Object.entries(EFEITOS)) {
    const item = itemDe(nome);
    assert.ok(item, nome);
    assert.match(item!.texto, diz, `${nome} (${onde}): o item não diz o efeito`);
  }
  // Quem o manifesto diz que pode acionar o Negociador está entre as que abrem negociação.
  for (const [nome, r] of ferramentas) {
    if (/acionar o Negociador/.test(r.descricao!)) assert.match(EFEITOS[nome]?.diz.source ?? '', /abrir uma negociação/, nome);
  }
});

test('"Nunca pode" é verdade: nenhuma ferramenta toca mandato, Negociador ou proposta, nem envia ou publica', () => {
  // Nome e rota: nenhuma ferramenta (leitura ou escrita) é rota de negociação, mandato, Negociador ou proposta.
  for (const [nome, r] of ferramentas) assert.doesNotMatch(`${nome} ${r.rota}`, /negociac|negociador|propostas?|mandato|batna|recuo/i, nome);
  // Nem de Instagram, WhatsApp, e-mail ou mensagem da conversa (enviar fica na tela).
  for (const [nome, r] of ferramentas) assert.doesNotMatch(`${nome} ${r.rota}`, /instagram|publicar|whatsapp|e-?mail|\/mensagens|conectar/i, nome);
  // Descrição: só fala de negociação, proposta ou Negociador quem está em EFEITOS (o item diz o quê).
  for (const [nome, r] of ferramentas) {
    if (/negocia[çc]|negociador|proposta|mandato|batna|recuo/i.test(r.descricao!) && nome !== 'automacoes_ler' && nome !== 'negocio_remover') {
      assert.ok(EFEITOS[nome], `${nome} fala de negociação: confira o handler e ponha em EFEITOS`);
    }
  }
  const nunca = NUNCA_PODE.join(' ');
  assert.match(nunca, /mandato das negociações nem o ponto de recuo, o alvo e a BATNA do vendedor/);
  assert.match(nunca, /Mudar mandatos, registrar ou responder propostas, aceitar o acordo, nem mudar os ajustes do Negociador/);
  assert.match(nunca, /Enviar WhatsApp, e-mail ou mensagem pelo Instagram, nem publicar no Instagram/);
  assert.match(nunca, /outro corretor/);
  // O que alguma ferramenta faz não pode estar em "Nunca" (a primeira e a segunda rodada).
  assert.doesNotMatch(nunca, /[Cc]riar ou mudar negociações|mandar mensagem a clientes|Ver ou mexer em negociações/);
});

test('a tela e o doc dizem o mesmo e não prometem comportamento do cliente de IA', () => {
  const doc = readFileSync(new URL('../docs/conectar-seu-agente.md', import.meta.url), 'utf8').replace(/\s+/g, ' ');
  const fonte = readFileSync(new URL('../frontend/telas/agentes-conectar.ts', import.meta.url), 'utf8');
  for (const t of [...PODE_LEITURA, ...PODE_ESCRITA].map((i) => i.texto).concat(NUNCA_PODE)) {
    assert.ok(doc.includes(t.charAt(0).toLowerCase() + t.slice(1)), `o doc não traz: ${t}`);
  }
  // "O que é": a tela usa a frase de comum/agentes.ts, e o doc abre com ela; nada de "enxerga o que você enxerga".
  assert.match(fonte, /export \{ FRASE_O_QUE_E \}/);
  assert.ok(doc.includes(FRASE_O_QUE_E), 'o doc não traz o "O que é" da tela');
  assert.match(FRASE_O_QUE_E, /o mandato, o detalhe das negociações e os ajustes do Negociador ficam de fora/);
  for (const texto of [doc, fonte, FRASE_O_QUE_E, PODE_ESCRITA.map((i) => i.texto).join(' ')]) {
    assert.doesNotMatch(texto, /pede confirmação antes/);
    assert.doesNotMatch(texto, /só enxerga a sua conta/);
    assert.doesNotMatch(texto, /enxerga o que você enxerga/);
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
