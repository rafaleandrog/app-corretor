# Mockup da rodada 5

Proposta de desenho das telas autenticadas do Portal do Corretor, à espera da aprovação do dono. O plano inteiro
está em [`specs/plano_rodada5.md`](../../plano_rodada5.md); as issues a criar, em
[`specs/rodada5_issues.md`](../../rodada5_issues.md).

## O que há nesta pasta

| Arquivo | Para quê |
|---|---|
| [`REGRAS.md`](REGRAS.md) | Como compor qualquer tela: primitivos, cabeçalho, colunas, abas, listas, cartões, textos, agentes, estados e janelas |
| [`ROTEIRO.md`](ROTEIRO.md) | Tela a tela: como é hoje, como fica, o que sai, de onde vêm os dados, o celular e o critério de aceite |
| `telas/*.js` | O fonte de cada tela do mockup (modelo Lit só com primitivos `urbi-*`). `_comum.js` tem as peças comuns e os dados de exemplo |
| `temas/tinta.css`, `cobalto.css`, `salvia.css` | As três opções do tema do app. `comparacao-inicio.png` e `comparacao-cliente.png` mostram as três, no escuro e no claro |
| `fontes/` | A fonte Hanken Grotesk (licença aberta), empacotada com o tema |
| `montar.mjs` | O script que monta as telas com os componentes de verdade e tira a imagem e as medidas |

As imagens e as medidas de cada tela ficam em `specs/layout/` (`png/R5-*.png` e `R5-*.layout.json`).

## Como as telas foram feitas

O `montar.mjs` junta os arquivos de `telas/` com o esbuild da app, abre a instância de homologação pelo navegador
(Playwright), monta cada tela dentro da área da app com os **componentes reais da plataforma**, aplica o tema como a
plataforma aplicaria, e grava a imagem e as medidas. É só leitura: toda chamada que gravaria algo na instância é
barrada. O que aparece na imagem é o que os primitivos entregam, não um desenho à mão.

```bash
node specs/telas/rodada5/montar.mjs --telas Inicio,Clientes --modo ambos
```

Opções: `--tema tinta|cobalto|salvia|nenhum` · `--esquema escuro|claro` · `--modo computador|celular|ambos` ·
`--saida <pasta>` · `--referencias` (grava em `specs/layout/`) · `--arquivos a.js,b.js` (só esses fontes).
Precisa da variável `URBIVERSO_INSTANCIAS` com a instância `pinguim`. Sem `--saida`, grava em `saida/` (fora do git).

Cada arquivo de `telas/` exporta `telas`, uma lista de objetos
`{ id, titulo, grupo, arquivo, render(ctx), sobreposta?, modos? }`; `ctx.celular` diz o modo.

## Mapa das telas

<!-- TABELA-TELAS -->
_A tabela entra quando as referências forem geradas (ver "Estado do trabalho")._
<!-- /TABELA-TELAS -->

## Pendências visuais encontradas ao desenhar

As gerais estão em `specs/plano_rodada5.md` § 9 (V-01 a V-12). As que apareceram ao montar as telas:

| Nº | O que aconteceu | Como ficou no desenho | O que fazer |
|---|---|---|---|
| V-13 | A janela do Assistente (`urbi-janela`) nasce no topo da área da app e cobre os botões do cabeçalho | A janela é arrastável | Pedido ao shell: âncora abaixo do cabeçalho da página. Até lá, aceitar |
| V-14 | O `urbi-modal` pinta com o papel de painel (`--cor-sidebar`), que o tema precisa declarar | Declarado nos três temas | A issue R5-02 confere no empacotador |
| V-15 | O `urbi-chat` não rola sozinho até a última mensagem dentro da janela | A captura foi rolada pelo mockup | Na implementação, a tela rola até a última mensagem a cada resposta |
| V-16 | O `urbi-estado-vazio` não tem lugar para botão | Os botões ficam logo abaixo dele | Aceitar |
| V-17 | A `urbi-lista` não destaca o primeiro resultado da busca | O rodapé diz "Enter abre o primeiro resultado" | Aceitar |
| V-18 | O `urbi-modal` fecha ao clicar fora | — | Na implementação dos modais de criar, não fechar ao clicar fora quando houver texto digitado |

## Estado do trabalho

<!-- ESTADO -->
**23/12/2026, sessão do plano, em andamento.** Escritos e na branch: o plano, as issues, as regras, o roteiro, os
temas e o script. As telas de `telas/` estão sendo desenhadas e revisadas; as referências `R5-*` em `specs/layout/`
ainda **não** foram geradas. Para retomar: (1) rodar `montar.mjs --modo ambos` e conferir que todas as telas do
roteiro montam; (2) revisar as imagens contra o `ROTEIRO.md` e o `REGRAS.md`; (3) gerar as referências com
`--referencias`; (4) preencher o mapa acima e a seção da versão 4 em `specs/layout/README.md`; (5) abrir o PR só de
documentos.
<!-- /ESTADO -->
