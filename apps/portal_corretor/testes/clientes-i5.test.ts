import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { AVISO_LGPD_CADASTRO, AVISO_RESTO_CADASTRO } from '../comum/conversa-colada';

// I5 (#384): Clientes, ficha, Novo cliente rápido e Negócio. Confere o que a tela promete, pela fonte (as telas
// dependem do shell e não sobem no Node) e pelas funções puras.

const fonte = (f: string) => readFileSync(resolve(process.cwd(), f), 'utf8');

test('Novo cliente rápido: aviso sempre visível, nome e telefone obrigatórios, interesse e anotação', () => {
  const tela = fonte('frontend/telas/novo-cliente.ts');
  assert.equal(AVISO_LGPD_CADASTRO, 'Cadastre só quem autorizou o contato.');
  assert.match(AVISO_RESTO_CADASTRO, /Mensageiro preenche/);
  assert.match(tela, /DICA_LGPD = 'Você só guarda o contato de quem sabe disso \(LGPD\)\.'/);
  assert.match(tela, /\$\{f\.colando \? .*: AVISO_RESTO_CADASTRO\}/);
  assert.match(tela, /texto\('nome', 'Nome', \{ obrigatorio: true \}\)/);
  assert.match(tela, /texto\('telefone', 'WhatsApp ou telefone', \{ obrigatorio: true/);
  assert.match(tela, />Salvar cliente<\/urbi-botao>/);
});

test('Colar uma conversa: o aviso do envio vem antes e o cadastro só grava depois da confirmação (F20)', () => {
  const tela = fonte('frontend/telas/clientes.ts');
  assert.match(tela, /rotulo: 'Colar uma conversa'[^}]*colarConversa\(\)/, 'no menu da tela');
  assert.match(tela, /mensagem: AVISO_ENVIO_IA/);
  assert.match(tela, /ciente_envio_ia: true/);
  // O POST de confirmação vem depois do formulário de conferência.
  assert.ok(tela.indexOf("titulo: 'Confira o cadastro'") < tela.indexOf('/confirmar`'));
});

test('Colar uma conversa: consulta que falha avisa, e a confirmação recusada reabre o formulário sobre a mesma entrada', () => {
  const tela = fonte('frontend/telas/clientes.ts');
  const f = tela.slice(tela.indexOf('async function colarConversa'), tela.indexOf('const FILTROS_DA_LISTA'));
  // (B) a consulta do laço de espera está num try/catch com alerta (nenhuma exceção solta).
  assert.match(f, /try\s*\{\s*r = await vida\.esperar\(chamarApi\(`\/entradas\/\$\{entrada\.id\}`\)\)[\s\S]*?\}\s*catch \(e\) \{[\s\S]*?urbiVerso\.alertar/);
  // (A) a confirmação passa por formularioQueSalva (reabre com o digitado e o erro), sem chamada solta e sem reenviar a conversa.
  assert.match(f, /formularioQueSalva[\s\S]*?salvar:[\s\S]*?\/entradas\/\$\{entrada\.id\}\/confirmar/);
  assert.equal(f.split('/entradas/conversa-colada').length - 1, 1);
  assert.doesNotMatch(f, /await vida\.esperar\(enviar\('POST', `\/entradas\/\$\{entrada\.id\}\/confirmar`/);
});

test('A opção de Etapa mostra quantos clientes há em cada uma, com as contagens da rota', () => {
  assert.match(fonte('frontend/telas/clientes.ts'), /ROTULO_ESTADO\[valor\]\} \(\$\{this\.estados\[valor\] \?\? 0\}\)/);
});

test('A ficha e o Negócio dizem "Comissão deste negócio", nunca "comissão prevista"', () => {
  for (const f of ['frontend/telas/ficha-contato.ts', 'frontend/telas/negociacoes.ts']) {
    const t = fonte(f);
    // Nenhum texto da tela usa o termo da soma ponderada do Início, em qualquer caixa e sem a função que o monta.
    assert.doesNotMatch(t, /comiss(ã|a)o prevista/i, f);
    assert.doesNotMatch(t, /rotuloComissaoPrevista/, f);
    assert.match(t, /Comissão deste negócio/, f);
  }
});

test('A trilha "Como chegou até você" só aparece na ficha enquanto o cliente é novo, da Página, sem primeiro contato', () => {
  const t = fonte('frontend/telas/ficha-contato.ts');
  assert.match(t, /if \(c\.origem_canal !== 'pagina' \|\| c\.primeiro_contato_em\) return nothing;/);
  assert.match(t, /case 'geral':\s*return html`\$\{this\.cartaoComoChegou\(\)\}\$\{this\.cartaoResumo\(\)\}/);
});

test('O cartão "O que o proprietário aceita" só nasce de mandato_resumo, que a rota entrega ao corretor e ao negociador atribuído', () => {
  const t = fonte('frontend/telas/negociacoes.ts');
  assert.match(t, /const m = d\.mandato_resumo as Linha \| null \| undefined;\n\s+if \(!m\) return nothing;/);
  assert.match(t, /Só você e o Negociador veem\. O cliente nunca vê\./);
  // Sem pedir a rota do mandato: nenhum BATNA no cartão.
  const cartao = t.slice(t.indexOf('private cartaoAceita'), t.indexOf('render() {', t.indexOf('private cartaoAceita')));
  assert.doesNotMatch(cartao, /batna/i);
});
