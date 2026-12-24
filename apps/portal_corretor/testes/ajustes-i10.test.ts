import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const ler = (f: string) => readFileSync(resolve(RAIZ, f), 'utf8');

// I10 (#389): a entrada de Ajustes e as cinco telas.

test('I10, R5-21: o menu traz as seções na ordem dos grupos e os endereços antigos continuam abrindo', async () => {
  const { MENU_AJUSTES, ABAS_AJUSTES, OPCOES_ABA_AJUSTES, itemDoMenu, ehAbaAjustes } = await import('../comum/ajustes');
  assert.deepEqual(MENU_AJUSTES.map((a) => a.id), ['conta', 'atendimento', 'privacidade', 'agentes', 'negociador', 'equipe', 'whatsapp', 'instagram', 'avisos', 'funil']);
  assert.ok(ABAS_AJUSTES.length > 0);
  for (const id of ['conta', 'conexoes', 'negociador', 'mensageiro', 'whatsapp', 'instagram', 'equipe', 'avisos']) assert.ok(ehAbaAjustes(id), id);
  assert.equal(itemDoMenu('conexoes'), 'instagram');
  assert.equal(OPCOES_ABA_AJUSTES.apelidos['/ajustes/conexoes'], 'conexoes');
  assert.equal(OPCOES_ABA_AJUSTES.apelidos['/conta'], 'conta');
});

test('I10: linhas de estado: WhatsApp mostra o número e conversas indisponíveis, nunca "Conectado"', async () => {
  const { linhaDeEstado } = await import('../comum/ajustes');
  assert.equal(linhaDeEstado('whatsapp', { whatsapp: { telefone: '(61) 99999-0000', cliques_30d: 3 } }), '(61) 99999-0000 · conversas no app: indisponível');
  // "sem número" só com a leitura feita e sem telefone; antes dela, a linha descritiva.
  assert.equal(linhaDeEstado('whatsapp', { whatsapp: { telefone: null, cliques_30d: null } }), 'sem número · conversas no app: indisponível');
  assert.equal(linhaDeEstado('whatsapp', {}), 'número e botão da Página');
  assert.doesNotMatch(linhaDeEstado('whatsapp', { whatsapp: { telefone: 'x', cliques_30d: 1 } }), /onectado/);
  assert.equal(linhaDeEstado('avisos', { avisos: { ligadas: 3, total: 5 } }), '3 de 5 regras ligadas');
  assert.equal(linhaDeEstado('equipe', { negociador: { ligado: true, estilo: 'firme', conduz_padrao: 'ia' } }), 'Negociador IA · ativo');
});

// R5-21: o card "Situação" saiu; o estado fica na linha e no ponto de cada item do menu e na frase do cabeçalho.
test('R5-21: ponto do menu e frase do cabeçalho; leitura que falhou nunca vira "tudo certo"', async () => {
  const { indicadorDe, fraseDosAjustes, linhaDeEstado } = await import('../comum/ajustes');
  const tudo = {
    instagram: 'conectado' as const,
    negociador: { ligado: true, estilo: 'firme' as const, conduz_padrao: 'ia' as const },
    configuracoes: { dias_cliente_parado: 7, validade_selecao_dias: 14 },
    whatsapp: { telefone: '(61) 99999-0000', cliques_30d: null },
    avisos: { ligadas: 5, total: 5 },
    agentes: [{ modelo: 'mensageiro' as const, estado: 'em_breve' as const }, { modelo: 'negociador' as const, estado: 'ligado' as const }],
    precisa: 0,
  };
  assert.equal(fraseDosAjustes({}), '', 'nada lido: sem frase');
  assert.equal(fraseDosAjustes(tudo), 'Tudo certo.');
  assert.equal(fraseDosAjustes({ ...tudo, instagram: 'atencao' }), 'Tudo certo. 1 item pede atenção.');
  assert.equal(fraseDosAjustes({ ...tudo, instagram: 'atencao', precisa: 2 }), 'Tudo certo. 2 itens pedem atenção.');
  for (const chave of ['instagram', 'negociador', 'configuracoes', 'whatsapp', 'avisos', 'agentes'] as const) {
    assert.doesNotMatch(fraseDosAjustes({ ...tudo, [chave]: null }), /Tudo certo/, chave);
  }
  assert.deepEqual(['agentes', 'negociador', 'whatsapp', 'instagram', 'conta'].map((id) => indicadorDe(id as never, tudo)), ['sucesso', 'sucesso', 'off', 'sucesso', undefined]);
  assert.equal(indicadorDe('instagram', { instagram: 'atencao' }), 'novo');
  assert.equal(indicadorDe('negociador', { negociador: null }), undefined);
  assert.equal(linhaDeEstado('whatsapp', { whatsapp: null }), 'número e botão da Página');
});

test('I10: o atalho do banner de conversas leva a Ajustes › WhatsApp, com o rótulo do item do menu', async () => {
  const { MENU_AJUSTES } = await import('../comum/ajustes');
  const label = MENU_AJUSTES.find((a) => a.id === 'whatsapp')!.label;
  const f = ler('frontend/telas/conversas.ts');
  assert.ok(f.includes(`href=\${urbiVerso.href('/ajustes/whatsapp')}>${label}</urbi-botao>`));
  assert.doesNotMatch(f, /ajustes\/conexoes/);
});

test('I10: WhatsApp diz que o app está indisponível, só tem a chave do botão e fala em "cliques no botão de WhatsApp da sua Página"', () => {
  const f = ler('frontend/telas/conexoes.ts');
  assert.match(f, /O WhatsApp pelo app ainda depende da plataforma\. Por enquanto o botão da sua Página abre o seu WhatsApp normal\./);
  assert.match(f, /Ainda não conectado\. Chega em breve\./);
  assert.match(f, /Cliques no botão de WhatsApp da sua Página/);
  assert.match(f, /Mostrar o botão do WhatsApp na Página/);
  // R5-21: a chave desabilitada do Mensageiro saiu.
  assert.doesNotMatch(f, /Mensageiro responde no WhatsApp/);
  assert.doesNotMatch(f, /Conectar WhatsApp/);
});

test('I10: Canva é atalho, sem Conectar; Instagram nunca recebe segredo na tela', () => {
  const f = ler('frontend/telas/conexoes.ts');
  assert.match(f, /Abrir o Canva/);
  assert.doesNotMatch(f, /Conectar Canva/);
  assert.doesNotMatch(f, /access_token|token_acesso|segredo/);
});

test('I10: perfil traz o CRECI como opcional e a frase de apoio; Equipe e Avisos não mostram recuo, alvo nem BATNA', async () => {
  const { TEXTO_CRECI } = await import('../frontend/telas/conta');
  assert.equal(TEXTO_CRECI, 'Sem CRECI você usa tudo normalmente. Ele só aparece na sua Página se você preencher.');
  const conta = ler('frontend/telas/conta.ts');
  assert.match(conta, /CRECI \(opcional\)/);
  const equipe = ler('frontend/telas/negociador-ajustes.ts').split("@customElement('pc-ajustes-equipe')")[1];
  assert.match(equipe, /O aceite final é sempre seu/);
  assert.match(equipe, /nunca envia abaixo do mínimo/);
  assert.doesNotMatch(equipe, /recuo|batna|alvo_|valor_alvo|ponto_de_recuo/i);
  assert.match(equipe, /humanoPossivel/);
  const avisos = ler('frontend/telas/regras-prontas.ts');
  assert.doesNotMatch(avisos, /Na hora, no celular|Por e-mail/);
});

test('I10: frase dos agentes: sem ninguém ligado, os números do dia não ganham sujeito', async () => {
  const { fraseDosAgentes } = await import('../comum/ajustes');
  const hoje = { lidas: 17, resolvidas: 15 };
  assert.equal(fraseDosAgentes([], hoje), 'Nenhum agente ligado. Resolvidas sem você hoje: 15 de 17.');
  assert.equal(fraseDosAgentes([{ modelo: 'negociador', estado: 'ligado' }], hoje), 'Negociador ligado. Hoje resolveram 15 de 17 sem você.');
});

test('I10: telas chamam o servidor por chamarApi/enviar, nunca por fetch cru', () => {
  for (const f of ['conexoes', 'ajustes', 'negociador-ajustes', 'regras-prontas', 'conta']) {
    assert.doesNotMatch(ler(`frontend/telas/${f}.ts`), /urbiVerso\.api\(|[^a-zA-Z.]fetch\(/, f);
  }
});
