# R5-05 (#449): filtros e estados comuns, conferência visual

Feita na homologação (`pinguim`, conta demo, só leitura). A conta tem dados, então os três estados não se alcançam
nas telas de hoje: o que aparece é a **tela de teste** `apps/portal_corretor/testes/apoio-estados.ts`, servida no
lugar do app por `scripts/conferencia-visual/tela-de-estados.ts` (como rodar está no topo do arquivo). Os primitivos
são os reais do shell. Nada foi instalado nem gravado.

Arquivos: `Estado-<estado>[-computador]-<escuro|claro>.png`, contra `specs/layout/png/R5-Estado-<estado>*.png`.

| Diferença | Causa | Decisão |
|---|---|---|
| Carregando: rótulo "Buscar" acima do campo de busca; o que vem abaixo desce cerca de 18 px | Todo campo do app tem rótulo (#192, travado por dois testes) e o `urbi-input` não tem outra forma de receber nome; a referência mostra só o `placeholder` | Mantido o rótulo. `busca.rotulo` troca o texto por tela |

Vazio e erro: sem diferença de estrutura nem de posição, no computador e no celular. No claro, só as cores do tema.
