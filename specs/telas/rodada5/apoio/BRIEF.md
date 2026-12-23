# Brief comum — desenhar telas do mockup da rodada 5 (portal_corretor)

Você vai compor telas de um **mockup** (não é código do app) com os componentes reais da plataforma UrbiVerso
(`urbi-*`), como templates Lit, e conferir cada uma em captura de tela real. O resultado vira a referência visual
que outras sessões vão seguir para implementar. Capricho e limpeza valem mais que velocidade.

## Leia primeiro, nesta ordem

1. `/home/user/app-corretor/specs/telas/rodada5/REGRAS.md` — as regras de composição (obrigatórias).
2. `/home/user/app-corretor/specs/telas/rodada5/ROTEIRO.md` — o que cada tela tem. Leia a seção 0 e as fichas das SUAS telas.
3. `/home/user/app-corretor/specs/telas/rodada5/telas/_comum.js` — as peças prontas (`pagina`, `duas`, `abas`, `linha`,
   `lista`, `filtros`, `mais`, `par`, `verTudo`, `avatarAgente`, `seloAgente`, `miniatura`, `celular`, dados de exemplo).
4. `/home/user/app-corretor/specs/telas/rodada5/telas/inicio.js`, `clientes.js`, `cliente.js` — o padrão já aprovado. Imite.
5. `/tmp/claude-0/s/461771348138/scratchpad/estudo/primitivos.md` — a cola dos primitivos (atributos, slots, o que não existe).
   Em dúvida sobre um primitivo, leia a doc: `/home/user/app-corretor/apps/portal_corretor/node_modules/@urbiverso/sdk/docs/ui-componentes-layout.md`,
   `ui-componentes-conteudo.md` e `ui.md` (procure pelo nome do componente; não leia os arquivos inteiros).
6. Para o conteúdo (textos, campos, botões que existem hoje), consulte o arquivo atual da tela em
   `/home/user/app-corretor/apps/portal_corretor/frontend/telas/` (citado em cada ficha do roteiro) e, se ajudar, a
   referência da rodada 4 em `/home/user/app-corretor/specs/layout/png/R4-*.png`.

## Como escrever

- Um módulo por arquivo em `/home/user/app-corretor/specs/telas/rodada5/telas/<seu-arquivo>.js`, no formato:

```js
import { html, nothing } from 'lit';
import { pagina, duas, abas, linha, lista /* … */ } from './_comum.js';
export const telas = [
  { id: 'Imoveis', titulo: 'Imóveis · carteira', grupo: 'Imóveis', arquivo: 'imoveis.js', render: (ctx) => pagina({ … }) },
];
```

- `id` é o identificador da ficha do roteiro (campo "Mockup"). Campos opcionais da tela: `sobreposta: true` (a tela tem
  modal, janela ou menu aberto: a captura pega a janela inteira do navegador, com a barra do shell) e `altura: 900`
  (fixa a altura da janela em vez de crescer até o conteúdo caber).
- Pode importar de `inicio.js`, `clientes.js` e `cliente.js` o que eles exportam (abas, colunas, cartões) para não repetir.
- Comente em português, curto, cada função: o que é e o arquivo de destino no app.

## Como conferir (obrigatório para toda tela, computador E celular)

```bash
cd /home/user/app-corretor && node specs/telas/rodada5/montar.mjs --arquivos <seu-arquivo>.js --saida /tmp/claude-0/s/461771348138/scratchpad/r5/<seu-grupo>
```

Opções: `--telas Id1,Id2` (só essas), `--modo computador|celular` (padrão: os dois), `--esquema claro` (padrão escuro).
Saem `R5-<id>-computador.png` (1440 de largura) e `R5-<id>.png` (390 × 844 ou mais alto). **Abra as imagens com a
ferramenta Read e olhe**: texto cortado, coisa passando da borda, espaço vazio estranho, linha espremida, botão demais.
Corrija e monte de novo até ficar limpo. Cada montagem leva cerca de 30 a 60 segundos; agrupe as telas por montagem.
Confira também uma ou duas telas suas com `--esquema claro`.

Para ver várias capturas numa imagem só (economiza leitura):
`python3 /tmp/claude-0/s/461771348138/scratchpad/r5/folha.py <saida.png> <img1> <img2> <img3>`

## Armadilhas já conhecidas

- `urbi-prosa papel="secao"` sai em MAIÚSCULAS pequenas: não use para título de item. Texto normal é `urbi-prosa` sem papel.
- O slot `acoes` do `urbi-card` só comporta botão de ícone (caixa de 40 px). Texto ali quebra em três linhas. "Ver tudo" vai no rodapé (`verTudo`).
- `urbi-grid` declara `[expandir]` sozinho: use `sem-expandir` quando houver conteúdo depois dele.
- Conteúdo de aba: `urbi-hospedeiro slot="<id da aba>" expandir` ou `duas({ slot: '<id da aba>', … })`. O id da aba é o próprio rótulo.
- `urbi-2x1` só tem presets com a ESQUERDA estreita. Para principal + lateral use `duas()`.
- No celular, `linha()` já desce o `fim` para a linha de baixo. Não ponha mais de um botão no `fim`.
- No celular, as ações da tela no cabeçalho devem ser só o menu `mais([...])` (veja `ACOES_CLIENTE` em `cliente.js`).
- `urbi-mapa-de-calor` com 24 colunas passa da largura do cartão: use faixas de hora (por exemplo 6h a 23h de duas em duas horas) e uma escala que se leia no claro e no escuro.
- `urbi-tabela`: só no computador; no celular troque por `lista(itens.map(linha))` (veja `clientes.js`).
- Dropdown, modal e janela abertos: confira na doc o atributo que abre (`aberto`, `aberta`) e marque a tela como `sobreposta: true`.
- Foto de imóvel: a plataforma não tem miniatura nem galeria. Use `miniatura()` (avatar com ícone) e registre como pendência visual. Não use `<img>` (única exceção: a prévia da Página pública, que pode ser um `<img>` de `specs/layout/png/R4-Pagina-publica.png` importado com `import previa from '../../../layout/png/R4-Pagina-publica.png'`).

## Limites (não negociáveis)

- Escreva **somente** nos seus arquivos dentro de `specs/telas/rodada5/telas/`. Não edite `_comum.js`, `montar.mjs`,
  `inicio.js`, `clientes.js`, `cliente.js`, `REGRAS.md`, `ROTEIRO.md` nem arquivo de outro grupo. Se faltar uma peça comum,
  defina-a no seu arquivo e diga isso no relatório.
- Não toque em nada dentro de `apps/`. Não faça commit, push, PR nem comentário no GitHub.
- Nunca mostre o conteúdo da variável de ambiente `URBIVERSO_INSTANCIAS` (ela tem um token). O script só lê a instância; não grave nada nela.
- Só primitivos `urbi-*`: nenhum `div`, `span`, `style=`, classe ou CSS. Textos em português do Brasil, simples, sem a palavra "lead".
- Siga o roteiro. Se algo do roteiro não couber num primitivo ou ficar ruim na tela, escolha a melhor solução dentro das
  regras, e relate a diferença e o motivo.

## O relatório final (curto e estruturado)

Para cada tela: `id` · blocos e primitivos usados (uma linha) · diferenças em relação ao roteiro e por quê · pendências
visuais (o que a plataforma não tinha e o substituto usado) · como ficou no celular. No fim: peças que deveriam ir para
o `_comum.js` e qualquer problema que tenha ficado aberto. Não cole o código no relatório.
