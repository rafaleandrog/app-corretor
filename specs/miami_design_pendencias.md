# Miami Design: estado e pendências (sessão de 14/12/2026)

Pedido do dono: trocar toda a identidade visual do app do corretor pela skill `miami-design`, só visual, com
`"ui": false` no manifesto. Páginas públicas (Minha Página, Seleção, Portal do Cliente) ficam como estão.

**Branch:** `claude/ecstatic-turing-5i3j3z` (sem PR ainda). **Não mergeado, sem release.**

## Feito
- `frontend/miami/tema.ts` (tokens, fontes, remapeamento dos tokens do shell enquanto o app está aberto) e
  `frontend/miami/kit.ts` (componentes `mi-*`, com os mesmos atributos, slots e eventos `urbi:*` dos primitivos).
- Etiquetas trocadas em todas as telas do corretor; continuam `urbi-*`: ícone, chat, feed, quadro (kanban),
  redator, gráficos, árvore, seletor e visualizador de arquivo (só recebem as cores).
- `index.ts`: barra lateral, barra superior (conta, Buscar, Assistente), hero, barra inferior no celular.
- `telas/inicio.ts`: Hoje como painel de cards no computador (`painelDeHoje`).
- `docs/README.md` com a seção do visual; `manifesto.json` com `"ui": false`.
- Conferido na homologação (bundle local por interceptação, só leitura): Hoje, Clientes, Imóveis, Estúdio,
  Página, Ajustes no computador; Hoje e Clientes no celular.

## Falta
1. **Testes:** os nomes `urbi-*` já foram trocados por `mi-*` em `testes/`, mas sobram falhas dos testes que
   travam a estrutura antiga (moldura com `urbi-shell-page`/`urbi-inbox`, Buscar e Assistente no cabeçalho da
   coluna, "sem CSS próprio", Hoje em três colunas no computador). Rodar `pnpm test`, e ajustar cada um ao
   desenho novo sem afrouxar o que é comportamento.
2. Conferir no navegador as telas que não foram abertas: ficha do cliente, Funil, Negociações, Conversas,
   Números, Novo imóvel, Importar, Corretores; e os diálogos (`mi-modal`, `mi-dropdown`, `mi-select` pesquisável).
3. `pnpm -r empacotar` (checagens do instalador) e PR; release só por ordem do dono (`versao` do manifesto idem).
4. `specs/layout/` e a regra "UI só com `urbi-*`" do `CLAUDE.md` e do Estado da Arte ficaram superadas por
   decisão do dono: propor a atualização em PR separado.
5. Ícones seguem FontAwesome (preenchidos); a skill pede traço fino. Arte do hero: só o gradiente até o dono mandar a imagem.
