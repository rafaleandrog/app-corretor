import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const ler = (f: string) => readFileSync(resolve(RAIZ, f), 'utf8');

// I10 (#389): a entrada de Ajustes e as cinco telas.

test('I10: o menu traz as seis entradas na ordem do mockup e os endereços antigos continuam abrindo', async () => {
  const { MENU_AJUSTES, ABAS_AJUSTES, OPCOES_ABA_AJUSTES, itemDoMenu, ehAbaAjustes } = await import('../comum/ajustes');
  assert.deepEqual(MENU_AJUSTES.slice(0, 6).map((a) => a.label), ['Seu perfil', 'Agentes', 'WhatsApp', 'Instagram e Canva', 'Equipe', 'Avisos']);
  // Funil, Horário e Privacidade não saem (decisão do dono): ficam depois das seis.
  assert.deepEqual(MENU_AJUSTES.slice(6).map((a) => a.id), ['funil', 'atendimento', 'privacidade']);
  assert.ok(ABAS_AJUSTES.length > 0);
  for (const id of ['conta', 'conexoes', 'negociador', 'mensageiro', 'whatsapp', 'instagram', 'equipe', 'avisos']) assert.ok(ehAbaAjustes(id), id);
  assert.equal(itemDoMenu('conexoes'), 'instagram');
  assert.equal(OPCOES_ABA_AJUSTES.apelidos['/ajustes/conexoes'], 'conexoes');
  assert.equal(OPCOES_ABA_AJUSTES.apelidos['/conta'], 'conta');
});

test('I10: linhas de estado: WhatsApp mostra o número e conversas indisponíveis, nunca "Conectado"', async () => {
  const { linhaDeEstado } = await import('../comum/ajustes');
  assert.equal(linhaDeEstado('whatsapp', { whatsapp: { telefone: '(61) 99999-0000', cliques_30d: 3 } }), '(61) 99999-0000 · conversas no app: indisponível');
  assert.equal(linhaDeEstado('whatsapp', {}), 'sem número · conversas no app: indisponível');
  assert.doesNotMatch(linhaDeEstado('whatsapp', { whatsapp: { telefone: 'x', cliques_30d: 1 } }), /onectado/);
  assert.equal(linhaDeEstado('avisos', { avisos: { ligadas: 3, total: 5 } }), '3 de 5 regras ligadas');
  assert.equal(linhaDeEstado('equipe', { negociador: { ligado: true, estilo: 'firme', conduz_padrao: 'ia' } }), 'Negociador IA · ativo');
});

test('I10: card "Situação": três linhas (Página, WhatsApp, Agentes), só leitura, e degrada sem dado', async () => {
  const { linhasDaSituacao } = await import('../comum/ajustes');
  const l = linhasDaSituacao({
    pagina: { no_ar: true, imoveis: 4 },
    whatsapp: { telefone: '(61) 99999-0000', cliques_30d: 0 },
    agentes: [{ modelo: 'mensageiro', estado: 'em_breve' }, { modelo: 'negociador', estado: 'ligado' }],
    precisa: 2,
  });
  assert.deepEqual(l.map((x) => x.rotulo), ['Página', 'WhatsApp', 'Agentes']);
  assert.deepEqual([l[0].badge?.texto, l[0].valor], ['No ar', '4 imóveis']);
  assert.equal(l[1].valor, '(61) 99999-0000 · conversas no app: indisponível');
  assert.doesNotMatch(l[1].valor, /onectado/);
  assert.equal(l[2].valor, '1 ligado · 1 em breve · 2 decisões esperam você');
  const fora = linhasDaSituacao({ pagina: { no_ar: false, imoveis: 4 }, precisa: 1 });
  assert.deepEqual([fora[0].badge?.texto, fora[0].valor], ['Fora do ar', '']);
  assert.match(fora[2].valor, /1 decisão espera você$/);
  const vazio = linhasDaSituacao({});
  assert.equal(vazio.length, 3);
  assert.deepEqual([vazio[0].badge, vazio[0].valor], [undefined, '']);
  assert.equal(vazio[1].valor, 'sem número · conversas no app: indisponível');
  assert.equal(vazio[2].valor, 'quem trabalha com você');
  const f = ler('frontend/telas/ajustes.ts');
  assert.match(f, /titulo="Situação"/);
  assert.match(f, /publicada_em/);
  assert.match(f, /marcados_para_pagina/);
});

test('I10: o atalho do banner de conversas leva a Ajustes › WhatsApp, com o rótulo do item do menu', async () => {
  const { MENU_AJUSTES } = await import('../comum/ajustes');
  const label = MENU_AJUSTES.find((a) => a.id === 'whatsapp')!.label;
  const f = ler('frontend/telas/conversas.ts');
  assert.ok(f.includes(`href=\${urbiVerso.href('/ajustes/whatsapp')}>${label}</urbi-botao>`));
  assert.doesNotMatch(f, /ajustes\/conexoes/);
});

test('I10: WhatsApp diz que o app está indisponível, tem a chave do Mensageiro desabilitada com o motivo e fala em "cliques no botão de WhatsApp da sua Página"', () => {
  const f = ler('frontend/telas/conexoes.ts');
  assert.match(f, /O WhatsApp pelo app ainda depende da plataforma\. Por enquanto o botão da sua Página abre o seu WhatsApp normal\./);
  assert.match(f, /Cliques no botão de WhatsApp da sua Página/);
  assert.match(f, /Mensageiro responde no WhatsApp/);
  assert.match(f, /<urbi-toggle \.checked=\$\{false\} disabled/);
  assert.match(f, /Mostrar o botão do WhatsApp na Página/);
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

test('I10: telas chamam o servidor por chamarApi/enviar, nunca por fetch cru', () => {
  for (const f of ['conexoes', 'ajustes', 'negociador-ajustes', 'regras-prontas', 'conta']) {
    assert.doesNotMatch(ler(`frontend/telas/${f}.ts`), /urbiVerso\.api\(|[^a-zA-Z.]fetch\(/, f);
  }
});
