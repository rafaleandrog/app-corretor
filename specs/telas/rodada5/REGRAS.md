# Rodada 5 — regras de composição das telas

Vale para toda tela autenticada do `portal_corretor`. As páginas públicas (Página do corretor, Seleção, Portal do
Cliente, Atendente) **não** seguem isto: seguem o padrão Miami (`specs/paginas_publicas.md`).

As peças citadas aqui estão em `telas/_comum.js`, com o nome do arquivo de destino no código do app em cada comentário.

## 1. O que é permitido usar

1. Só primitivos `urbi-*` e os papéis semânticos deles (`papel="secundario"`, `variante="primario"`, `cor="alerta"`).
2. Nenhum `div` de layout, nenhum `style=`, nenhuma classe, nenhum CSS, nenhuma cor escrita à mão.
3. Cor, fonte, raio e sombra vêm **da plataforma**: do tema e do esquema (claro ou escuro) que cada pessoa
   escolheu. O app não tem tema, paleta nem fonte suas (D-173, decisão do dono). A tela nunca escolhe cor: usa o
   papel do primitivo (`variante`, `tom`, `papel`, `cor="alerta"`). Toda tela tem de ficar certa em `urbiverso`
   escuro e claro, `sepia`, `cyberpunk` e `filhos`; a prova está em `temas-da-plataforma.png`.
   Único valor de cor que aparece num fonte do mockup: os dois exemplos de **cor da marca do corretor** em Seu perfil
   (`urbi-input tipo="color"`). É dado que o corretor escolhe para a Página pública e para as artes; não pinta
   tela nenhuma do app.
4. O que a plataforma não tem vira **pendência visual** (lista em `README.md` § Pendências visuais), com o substituto
   mais próximo. Nunca se resolve com CSS próprio.

## 2. O esqueleto de toda tela

```
pagina({ titulo, subtitulo, voltar?, acoes?, corpo })        urbi-shell-page (modo dashboard)
  cabeçalho: título · uma frase de estado
             à direita: [ações da tela] · Buscar · Assistente · Criar
  corpo:     abas(...)            quando a tela tem mais de um assunto
             duas({...})          quando há principal + lateral, ou lista + foco
             urbi-hospedeiro      quando é uma coluna só
```

- **Título:** o nome do lugar ("Clientes") ou do item ("Ana Ribeiro"). **Subtítulo:** uma frase que diz o estado
  ("6 clientes. 2 pedem atenção hoje."). Sem subtítulo decorativo.
- **Voltar:** só em tela de item (ficha, formulário), com o nome do lugar de origem.
- **Ações da tela:** no máximo UMA ação com texto e o menu `mais([...])` (os três pontos). No celular, só o menu.
- **Buscar, Assistente e Criar** aparecem em toda tela, nesta ordem, sempre no cabeçalho.

## 3. Duas colunas (quatro formas, e só quatro)

| Forma | Esquerda | Direita | Onde |
|---|---|---|---|
| `principal-lateral` | 67%: o conteúdo | 33%: o apoio | Início, fichas, formulários, Negócio |
| `lista-foco` | 43%: a lista | 57%: o item escolhido | Para você, Estúdio, Conversas |
| `menu-foco` | 26%: o menu | 74%: a seção | Ajustes |
| `meio` | 50% | 50% | Página (formulário e prévia) |

- `destaque`: o cartão que pede ação agora ("Próximo passo", "Sua decisão"). No computador abre a lateral; no celular
  sobe para o topo da tela.
- Celular (até 900 px): uma coluna só, na ordem `destaque` → `primeiro` → a outra. Nada some, com uma exceção: na ficha, a faixa de resumo aparece só na primeira aba.
- Tela de uma coluna só (tabela de Clientes, Imóveis, o quadro do Funil) usa a largura inteira.

## 4. Abas

- `abas(lista, ativa, conteudo)`. O conteúdo de cada aba é um `urbi-hospedeiro slot="<nome da aba>" expandir` ou um
  `duas({ slot: '<nome da aba>', ... })`.
- Aba é para **assuntos diferentes do mesmo objeto**. Nunca para esconder um formulário longo em passos.
- No máximo seis abas. No celular viram a faixa de botões do próprio primitivo.

## 5. Listas e tabelas

- **Tabela** (`urbi-tabela`) só no computador e com no máximo **cinco colunas**; a primeira coluna tem avatar ou
  miniatura, nome e uma linha de apoio.
- **No celular** a mesma lista é `lista(itens.map(linha))`: duas linhas por item.
- **Linha padrão** `linha({ inicio, titulo, apoio, fim })`: `inicio` é avatar, miniatura ou hora; `titulo` em texto
  normal; `apoio` em `papel="secundario"`, uma linha; `fim` é prazo, selo e no máximo um botão pequeno.
- **Uma fileira de filtros** por tela: `filtros({ busca, opcoes, ativo })` = busca + até cinco atalhos (um ativo) +
  o botão "Filtros" para todo o resto.
- "Ver tudo" de um cartão fica no rodapé do cartão (`verTudo('Ver as 8 pendências')`), nunca no canto do título.

## 6. Cartões

- `urbi-card titulo icone`. Título curto, sem ponto. Um assunto por cartão.
- Uma tela tem no máximo **quatro cartões na coluna principal e três na lateral**, sem trocar de aba; passou disso, vira aba ou sai. Os grupos de uma mesma lista (os dias da agenda, os dias da linha do tempo) contam como um cartão só, e a fileira de números não conta.
- Uma **ação principal** (`variante="primario"`) por tela visível; as demais são `secundario`, `fantasma` ou `texto`. O Criar do cabeçalho não entra nessa conta: é o mesmo em toda tela.
- Números de resumo: `urbi-grid min="220px" sem-expandir` com `urbi-kpi` (no máximo quatro).
- Par rótulo e valor: `par('Telefone', '(61) …')`.

## 7. Textos

- Português do Brasil, frases curtas, sem jargão: "cliente" (não "lead"), "Página" (não "landing"), "peça" (não "post").
- Botão diz o que faz, com verbo: "Ver e enviar", "Decidir", "Publicar". Nunca "OK" ou "Confirmar" soltos.
- Prazo sempre relativo e curto: "hoje, 18h", "há 12 min", "atrasado" (este em `papel="alerta"`).
- O que só o corretor vê leva a etiqueta **"só você vê"** (mandato do proprietário, recuo, alvo).
- Dinheiro: "R$ 1.390.000" (sem centavos em valor de imóvel); comissão com a palavra "prevista" quando ainda não foi fechada (o app não tem comissão "recebida").

## 8. Agentes

- Cada agente tem ícone e cor fixos em todo o app (`ICONE_AGENTE`, `COR_AGENTE`): Porteiro, Mensageiro, Negociador,
  mais "Você" e "Rotina". Use `avatarAgente(nome)` em listas e `seloAgente(nome)` no cartão de decisão.
- Toda decisão que um agente traz mostra: o que ele propõe, por que parou, o prazo e os botões (fluxo § 8.1).
- O que um agente fez sozinho aparece com "Desfazer" enquanto a janela de desfazer estiver aberta (fluxo § 8.2).

## 9. Estados

| Estado | Como desenhar |
|---|---|
| Carregando | `urbi-loading mensagem="Carregando clientes…"` no lugar do conteúdo; o cabeçalho e as abas já aparecem |
| Vazio | `urbi-estado-vazio` com ícone, uma frase do que aparece ali e uma dica; embaixo, de uma a três ações. Onde a tela de hoje mostra um exemplo no vazio, ele continua, marcado como "exemplo" (Estado da Arte § 3). Número sem dado é traço e frase, nunca zero |
| Erro | `urbi-banner variante="erro"` no topo do conteúdo, com o que aconteceu em uma frase e o botão "Tentar de novo" |
| Sem permissão ou sem conta | o estado de página inteira que já existe (`frontend/estados.ts`); não muda |
| Aviso que não bloqueia (ex.: sem CRECI) | `urbi-banner variante="info"` discreto com atalho; nunca erro (D-93) |

## 10. Janelas

- **Assistente** e **Buscar**: `urbi-janela` (flutuante, não bloqueia a tela; no celular vira folha de baixo).
- **Criar rápido** (Novo cliente, Nova tarefa, Nova visita): `urbi-modal`, curto, com "Cancelar" e uma ação principal no rodapé. Com texto digitado, o modal não fecha ao clicar fora.
- **Formulário longo** (Novo imóvel, Nova peça, Importar): página própria, com Voltar.
- Confirmação e pergunta de um campo: `urbiVerso.confirmar` / `urbiVerso.prompt` / `urbiVerso.formulario`.
