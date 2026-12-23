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
| V-19 | O `urbi-kpi` não tem linha de apoio | "Ainda sem dados" vai para baixo da fileira de números | Aceitar |
| V-20 | O título do cartão não aceita cor de alerta | O ícone e a hora das "Atrasadas" levam o alerta | Aceitar |
| V-21 | O item escolhido de uma lista não é pintado pela `urbi-lista` | Para você usa `urbi-inbox-item`; o Estúdio marca com uma seta | Pedido ao shell: item ativo na lista |
| V-22 | Não há campo de escolha única em forma de botões | `urbi-chips-atalho` | Aceitar |
| V-23 | O microfone do `urbi-redator` só aparece com o áudio liberado na instância | O Assistente aparece sem microfone | Conferir na instância ao implementar |
| V-24 | O `urbi-mapa-de-calor` não aceita cor do tema (`cor-base` não aceita token) | Paleta `sequencial-azul`, a única legível no claro e no escuro | Pedido ao shell: paleta que siga o tema |
| V-25 | O `urbi-input tipo="color"` vira um traço | A cor da marca aparece como texto | Conferir ao implementar a Aparência |
| V-26 | O texto de apoio fica colado no separador das listas | — | Aceitar; conferir o espaçamento ao implementar |

## Desvios do roteiro a decidir

O que os desenhos fizeram diferente do `ROTEIRO.md`. Cada linha precisa de uma decisão: acertar a tela ou o roteiro.

| Tela | O desvio | Proposta |
|---|---|---|
| `Inicio-tarefas` | A lateral "Esta semana" virou "Próximos 7 dias" (o título repetia um grupo da lista) | Ficar com "Próximos 7 dias" e acertar o roteiro |
| `Inicio-tarefas` | Cada linha da agenda tem "Feito" e o menu (dois controles no fim) | Aceitar: "Feito" é a ação da linha |
| `Para-voce-feito` | O exemplo de "feito" é uma ligação marcada, porque resposta já enviada não se desfaz (fluxo § 8.2) | Aceitar |
| `Conversas` | No celular mostra só a lista | Aceitar (a conversa abre como página) |
| `Clientes-funil` | Seis colunas, com os nomes do app: Novo · Em atendimento · Visita · Proposta · Ganho · Perdido | Aceitar; os exemplos já usam esses nomes |
| `Cliente-negocio`, `Cliente-dados` | Sete cartões na aba (o limite das regras é seis) | Juntar dois cartões, ou aceitar a exceção por causa dos Documentos |
| `Cliente-conversa` | Feita com `urbi-feed` e `urbi-redator` | Aceitar |
| `Importar` | Sem o campo "De onde vem a planilha?" | Repor se o app ainda usar os modelos de origem |
| `Assistente` | Mantém "Tirar" ao lado do selo de contexto e os botões "Confirmar" e "Cancelar" | Aceitar "Tirar"; trocar "Confirmar" pelo verbo da ação (regras § 7) |
| `Assistente-vazio` | Tela a mais, para mostrar as perguntas sugeridas | Manter |
| `Buscar` | Um imóvel de exemplo inventado para a busca "ana" ter resultado em Imóveis | Aceitar (é só exemplo) |
| `Nova-tarefa`, `Nova-visita`, `Novo-cliente` | "Cancelar" no rodapé dos três | Aceitar e acertar o roteiro |
| `Estudio` | Sem busca, só os atalhos | Aceitar (poucas peças) |
| `Novo-imovel` | "Bairro e cidade" num campo só; "Publicar" desabilitado com 2 de 4 | Conferir com o formulário de hoje |
| `Negocio` (celular) | O título mostra só o nome do cliente | Aceitar |
| `Pagina-numeros` | O mapa de horários tem seis faixas de três horas (oito de duas horas não cabem no celular) | Aceitar e acertar o plano § 5.2 (faixas de três horas) |
| `Ajustes-avisos` | As regras prontas foram reescritas em linguagem simples, e três delas foram supostas a partir do fluxo § 7 | Conferir uma a uma com as regras que existem no app antes de implementar |
| `Ajustes-whatsapp` | Sem a chave do Mensageiro e sem os dados da conta | Conferir com a tela de hoje (I10) |
| `Ajustes-horario`, `Ajustes-avisos` | O lembrete de visita aparece nas duas | Deixar só em Avisos |
| Ajustes | Oito telas a mais que o roteiro (as outras abas do agente, do Negociador e do Funil, e o perfil no celular) | Manter: completam o desenho das abas |


## Estado do trabalho

<!-- ESTADO -->
**Atualizado em 23/12/2026, na pausa da sessão do plano.**

Feito e na branch `claude/adoring-cerf-sr93cq`:

- o plano (`specs/plano_rodada5.md`), as issues a criar (`specs/rodada5_issues.md`), as regras e o roteiro;
- as decisões D-159 a D-172 na spec e a fase 1.9 no plano de implementação;
- os três temas, a fonte e o script de montagem;
- os fontes de todas as telas em `telas/`, em cinco grupos: Início e Para você (7 telas), janelas e estados (10),
  Clientes e Negócio (9, mais as 3 telas-base), Imóveis e Estúdio (9), Página e Ajustes (23).

Conferido pelas imagens, no computador e no escuro: Início (4), Para você (2), Clientes (3), ficha do cliente (6),
Negócio, Importar, Conversas, Imóveis, ficha do imóvel (3 das 4 abas).

**Falta, nesta ordem:**

1. Conferir pelas imagens o que ainda não foi olhado: aba Arquivos do imóvel, Novo imóvel, Estúdio, Nova peça, as
   janelas (Assistente, Buscar, Criar, Nova tarefa, Nova visita, Novo cliente), os três estados, Página (4) e
   Ajustes (11); e **todas as telas no celular**. Roteiro: montar tudo com
   `node specs/telas/rodada5/montar.mjs --modo ambos --saida <pasta>` e juntar em folhas com `apoio/folhas.py`.
2. Decidir os desvios do roteiro listados abaixo (acertar a tela ou o roteiro).
3. Uma captura no esquema claro por grupo (`--esquema claro`).
4. Gerar as referências: `node specs/telas/rodada5/montar.mjs --modo ambos --referencias`. Só **soma** arquivos
   `R5-*` em `specs/layout/`; nada é apagado.
5. Preencher o mapa das telas acima e a seção da versão 4 em `specs/layout/README.md` (o `apoio/gerar-guia.py`
   monta as duas tabelas a partir dos `.layout.json`).
6. Abrir o PR só de documentos (sem merge) e comentar na issue #429 e no painel (#238).
7. Só com a ordem do dono: criar as issues de `specs/rodada5_issues.md`.

Nada em `apps/` foi alterado, e nenhuma issue foi criada.
<!-- /ESTADO -->
