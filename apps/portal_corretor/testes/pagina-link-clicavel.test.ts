import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// O endereço da página, na coluna da tela Página, é um link que abre a página pública numa aba nova
// quando ela está no ar (no rascunho a página pública ainda não existe: fica só o texto).
test('tela Página: endereço da página publicada é link clicável em aba nova', () => {
  const fonte = readFileSync(new URL('../frontend/telas/pagina.ts', import.meta.url), 'utf8');
  assert.match(fonte, /noAr\s*\? html`<urbi-banner variante="sucesso">(?:.|\n)*?<a class="link-pagina" href=\$\{urlCompleta\(\)\} target="_blank" rel="noopener">/);
});
