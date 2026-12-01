# Roteiro de captura (no seu computador, com o Claude Code local)

Objetivo: gerar os PNGs, o texto visível e o inventário de cada tela listada no `telas.json`, sempre do mesmo jeito (computador 1440 × 900 e celular 390 × 844). A extensão descobre as telas; o script fotografa.

## Preparo (uma vez)
```bash
git fetch origin claude/sweet-maxwell-5m3gz7 && git checkout claude/sweet-maxwell-5m3gz7
npm i playwright && npx playwright install chromium
```

## 1. Entrar na conta (uma vez por produto)
O script abre uma janela. Você entra (inclusive 2FA) e aperta Enter no terminal. A sessão fica na sua máquina em `~/perfis-mapeamento/<produto>`. Esse perfil nunca vai para o repositório.
```bash
node specs/referencias/scripts/capturar-referencia.mjs verta specs/referencias/verta/telas.json specs/referencias/verta --login
```

## 2. Capturar
```bash
node specs/referencias/scripts/capturar-referencia.mjs verta specs/referencias/verta/telas.json specs/referencias/verta
```
Saída em `specs/referencias/<produto>/`:
- `png/<id>-<tela>-desktop.png` e `-celular.png`, e uma `--<aba>` para cada rótulo de `clicar`.
- `dados/<id>-<tela>.json`: cabeçalhos, botões, abas, menu, campos, colunas, links e o texto visível.
- `dados/indice.md`: tabela de conferência.

## Cuidados embutidos
- E-mail, telefone e CPF são mascarados na tela antes do print.
- O script só abre as URLs do `telas.json` e só clica nos rótulos de `clicar`. Rótulos como Salvar, Excluir, Enviar, Publicar, Assinar ou Pagar são pulados.
- `SO_LEITURA=1` bloqueia também POST, PUT, PATCH e DELETE (pode quebrar apps que leem por POST).
- Páginas com dados de lead real: use uma conta de teste ou confira o print antes de commitar.
- Telas que dependem de estado (modal aberto, passo 3 de um formulário) o script não alcança: peça ao Claude Code local, com o Playwright MCP, para percorrer aquele fluxo e salvar o print.

## 3. Entregar
```bash
git add specs/referencias && git commit -m "docs: referências Verta e Neutto" && git push
```
Depois, numa sessão Code, peça o `comparativo.md` (função × Verta × Neutto × nosso app × lacuna) e a proposta de PR do Estado da Arte.
