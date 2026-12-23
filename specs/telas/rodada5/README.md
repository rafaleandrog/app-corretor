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
61 telas e variações, 119 imagens (computador em 1440 px e celular em 390 px), todas no tema Tinta, esquema escuro.
Clique no tamanho para abrir a imagem. A descrição de cada tela está no [`ROTEIRO.md`](ROTEIRO.md).

| Referência | Tela | Computador | Celular |
|---|---|---|---|
| **Início** | | | |
| `R5-Inicio` | Início · Hoje | [1440 × 624](../../layout/png/R5-Inicio-computador.png) | [390 × 1530](../../layout/png/R5-Inicio.png) |
| `R5-Inicio-conversao` | Início · Conversão | [1440 × 879](../../layout/png/R5-Inicio-conversao-computador.png) | [390 × 1548](../../layout/png/R5-Inicio-conversao.png) |
| `R5-Inicio-primeiro-uso` | Início · primeiro uso | [1440 × 665](../../layout/png/R5-Inicio-primeiro-uso-computador.png) | [390 × 1315](../../layout/png/R5-Inicio-primeiro-uso.png) |
| `R5-Inicio-tarefas` | Início · Tarefas e agenda | [1440 × 1129](../../layout/png/R5-Inicio-tarefas-computador.png) | [390 × 2008](../../layout/png/R5-Inicio-tarefas.png) |
| **Para você** | | | |
| `R5-Para-voce` | Para você · decisão escolhida | [1440 × 690](../../layout/png/R5-Para-voce-computador.png) | [390 × 915](../../layout/png/R5-Para-voce.png) |
| `R5-Para-voce-decisao` | Para você · a decisão aberta (celular) | — | [390 × 939](../../layout/png/R5-Para-voce-decisao.png) |
| `R5-Para-voce-feito` | Para você · feito por um agente, com Desfazer | [1440 × 651](../../layout/png/R5-Para-voce-feito-computador.png) | [390 × 544](../../layout/png/R5-Para-voce-feito.png) |
| **Clientes** | | | |
| `R5-Cliente` | Ficha do cliente · Visão geral | [1440 × 830](../../layout/png/R5-Cliente-computador.png) | [390 × 1909](../../layout/png/R5-Cliente.png) |
| `R5-Cliente-atividade` | Ficha do cliente · Atividade | [1440 × 934](../../layout/png/R5-Cliente-atividade-computador.png) | [390 × 1923](../../layout/png/R5-Cliente-atividade.png) |
| `R5-Cliente-conversa` | Ficha do cliente · Conversa | [1440 × 878](../../layout/png/R5-Cliente-conversa-computador.png) | [390 × 1833](../../layout/png/R5-Cliente-conversa.png) |
| `R5-Cliente-dados` | Ficha do cliente · Dados | [1440 × 1072](../../layout/png/R5-Cliente-dados-computador.png) | [390 × 2563](../../layout/png/R5-Cliente-dados.png) |
| `R5-Cliente-imoveis` | Ficha do cliente · Imóveis | [1440 × 903](../../layout/png/R5-Cliente-imoveis-computador.png) | [390 × 2048](../../layout/png/R5-Cliente-imoveis.png) |
| `R5-Cliente-negocio` | Ficha do cliente · Negócio | [1440 × 1118](../../layout/png/R5-Cliente-negocio-computador.png) | [390 × 2460](../../layout/png/R5-Cliente-negocio.png) |
| `R5-Clientes` | Clientes · Lista | [1440 × 652](../../layout/png/R5-Clientes-computador.png) | [390 × 866](../../layout/png/R5-Clientes.png) |
| `R5-Clientes-funil` | Clientes · Funil | [1440 × 534](../../layout/png/R5-Clientes-funil-computador.png) | [390 × 593](../../layout/png/R5-Clientes-funil.png) |
| `R5-Clientes-negociacoes` | Clientes · Negociações | [1440 × 447](../../layout/png/R5-Clientes-negociacoes-computador.png) | [390 × 546](../../layout/png/R5-Clientes-negociacoes.png) |
| `R5-Importar` | Importar clientes | [1440 × 1227](../../layout/png/R5-Importar-computador.png) | [390 × 1937](../../layout/png/R5-Importar.png) |
| `R5-Negocio` | Negócio | [1440 × 705](../../layout/png/R5-Negocio-computador.png) | [390 × 1528](../../layout/png/R5-Negocio.png) |
| **Imóveis** | | | |
| `R5-Imoveis` | Imóveis · carteira | [1440 × 487](../../layout/png/R5-Imoveis-computador.png) | [390 × 486](../../layout/png/R5-Imoveis.png) |
| `R5-Imovel` | Ficha do imóvel · Visão geral | [1440 × 763](../../layout/png/R5-Imovel-computador.png) | [390 × 2110](../../layout/png/R5-Imovel.png) |
| `R5-Imovel-arquivos` | Ficha do imóvel · Arquivos | [1440 × 1296](../../layout/png/R5-Imovel-arquivos-computador.png) | [390 × 2233](../../layout/png/R5-Imovel-arquivos.png) |
| `R5-Imovel-interessados` | Ficha do imóvel · Interessados | [1440 × 890](../../layout/png/R5-Imovel-interessados-computador.png) | [390 × 2033](../../layout/png/R5-Imovel-interessados.png) |
| `R5-Imovel-reservado` | Ficha do imóvel · Reservado | [1440 × 738](../../layout/png/R5-Imovel-reservado-computador.png) | [390 × 2025](../../layout/png/R5-Imovel-reservado.png) |
| `R5-Novo-imovel` | Novo imóvel | [1440 × 1489](../../layout/png/R5-Novo-imovel-computador.png) | [390 × 2591](../../layout/png/R5-Novo-imovel.png) |
| **Estúdio** | | | |
| `R5-Estudio` | Estúdio · peças e a peça escolhida | [1440 × 924](../../layout/png/R5-Estudio-computador.png) | [390 × 962](../../layout/png/R5-Estudio.png) |
| `R5-Estudio-peca` | Estúdio · a peça aberta (celular) | — | [390 × 1106](../../layout/png/R5-Estudio-peca.png) |
| `R5-Nova-peca` | Estúdio · Nova peça | [1440 × 592](../../layout/png/R5-Nova-peca-computador.png) | [390 × 560](../../layout/png/R5-Nova-peca.png) |
| **Página** | | | |
| `R5-Pagina-aparencia` | Página · Aparência | [1440 × 1191](../../layout/png/R5-Pagina-aparencia-computador.png) | [390 × 1140](../../layout/png/R5-Pagina-aparencia.png) |
| `R5-Pagina-conteudo` | Página · Conteúdo | [1440 × 1191](../../layout/png/R5-Pagina-conteudo-computador.png) | [390 × 946](../../layout/png/R5-Pagina-conteudo.png) |
| `R5-Pagina-endereco` | Página · Endereço | [1440 × 1191](../../layout/png/R5-Pagina-endereco-computador.png) | [390 × 810](../../layout/png/R5-Pagina-endereco.png) |
| `R5-Pagina-numeros` | Página · Números | [1440 × 1191](../../layout/png/R5-Pagina-numeros-computador.png) | [390 × 1103](../../layout/png/R5-Pagina-numeros.png) |
| **Ajustes** | | | |
| `R5-Ajustes` | Ajustes · Seu perfil (no celular, só o menu) | [1440 × 1265](../../layout/png/R5-Ajustes-computador.png) | [390 × 841](../../layout/png/R5-Ajustes.png) |
| `R5-Ajustes-agente` | Ajustes · Mensageiro · Permissões | [1440 × 1152](../../layout/png/R5-Ajustes-agente-computador.png) | [390 × 1741](../../layout/png/R5-Ajustes-agente.png) |
| `R5-Ajustes-agente-historico` | Ajustes · Mensageiro · Histórico | [1440 × 806](../../layout/png/R5-Ajustes-agente-historico-computador.png) | [390 × 978](../../layout/png/R5-Ajustes-agente-historico.png) |
| `R5-Ajustes-agente-o-que-faz` | Ajustes · Mensageiro · O que faz | [1440 × 806](../../layout/png/R5-Ajustes-agente-o-que-faz-computador.png) | [390 × 835](../../layout/png/R5-Ajustes-agente-o-que-faz.png) |
| `R5-Ajustes-agentes` | Ajustes · Agentes | [1440 × 806](../../layout/png/R5-Ajustes-agentes-computador.png) | [390 × 1125](../../layout/png/R5-Ajustes-agentes.png) |
| `R5-Ajustes-avisos` | Ajustes · Avisos | [1440 × 806](../../layout/png/R5-Ajustes-avisos-computador.png) | [390 × 1098](../../layout/png/R5-Ajustes-avisos.png) |
| `R5-Ajustes-equipe` | Ajustes · Equipe | [1440 × 806](../../layout/png/R5-Ajustes-equipe-computador.png) | [390 × 637](../../layout/png/R5-Ajustes-equipe.png) |
| `R5-Ajustes-funil` | Ajustes · Funil e abordagens · Compra | [1440 × 806](../../layout/png/R5-Ajustes-funil-computador.png) | [390 × 734](../../layout/png/R5-Ajustes-funil.png) |
| `R5-Ajustes-funil-abordagens` | Ajustes · Funil e abordagens · Abordagens | [1440 × 806](../../layout/png/R5-Ajustes-funil-abordagens-computador.png) | [390 × 782](../../layout/png/R5-Ajustes-funil-abordagens.png) |
| `R5-Ajustes-funil-venda` | Ajustes · Funil e abordagens · Venda e captação | [1440 × 806](../../layout/png/R5-Ajustes-funil-venda-computador.png) | [390 × 750](../../layout/png/R5-Ajustes-funil-venda.png) |
| `R5-Ajustes-horario` | Ajustes · Horário de atendimento | [1440 × 806](../../layout/png/R5-Ajustes-horario-computador.png) | [390 × 491](../../layout/png/R5-Ajustes-horario.png) |
| `R5-Ajustes-instagram` | Ajustes · Instagram e Canva | [1440 × 806](../../layout/png/R5-Ajustes-instagram-computador.png) | [390 × 590](../../layout/png/R5-Ajustes-instagram.png) |
| `R5-Ajustes-negociador` | Ajustes · Negociador · Quando entra | [1440 × 806](../../layout/png/R5-Ajustes-negociador-computador.png) | [390 × 741](../../layout/png/R5-Ajustes-negociador.png) |
| `R5-Ajustes-negociador-estilo` | Ajustes · Negociador · Estilo e regras | [1440 × 917](../../layout/png/R5-Ajustes-negociador-estilo-computador.png) | [390 × 1418](../../layout/png/R5-Ajustes-negociador-estilo.png) |
| `R5-Ajustes-negociador-instrucoes` | Ajustes · Negociador · Instruções e objeções | [1440 × 1104](../../layout/png/R5-Ajustes-negociador-instrucoes-computador.png) | [390 × 1502](../../layout/png/R5-Ajustes-negociador-instrucoes.png) |
| `R5-Ajustes-negociador-testar` | Ajustes · Negociador · Testar | [1440 × 939](../../layout/png/R5-Ajustes-negociador-testar-computador.png) | [390 × 1337](../../layout/png/R5-Ajustes-negociador-testar.png) |
| `R5-Ajustes-perfil` | Ajustes · Seu perfil (página do celular) | — | [390 × 1563](../../layout/png/R5-Ajustes-perfil.png) |
| `R5-Ajustes-privacidade` | Ajustes · Privacidade | [1440 × 806](../../layout/png/R5-Ajustes-privacidade-computador.png) | [390 × 539](../../layout/png/R5-Ajustes-privacidade.png) |
| `R5-Ajustes-whatsapp` | Ajustes · WhatsApp | [1440 × 806](../../layout/png/R5-Ajustes-whatsapp-computador.png) | [390 × 520](../../layout/png/R5-Ajustes-whatsapp.png) |
| **Janelas** | | | |
| `R5-Assistente` | Assistente · conversa com ação proposta | [1440 × 900](../../layout/png/R5-Assistente-computador.png) | [390 × 844](../../layout/png/R5-Assistente.png) |
| `R5-Assistente-vazio` | Assistente · conversa vazia | [1440 × 900](../../layout/png/R5-Assistente-vazio-computador.png) | [390 × 844](../../layout/png/R5-Assistente-vazio.png) |
| `R5-Buscar` | Buscar | [1440 × 900](../../layout/png/R5-Buscar-computador.png) | [390 × 844](../../layout/png/R5-Buscar.png) |
| `R5-Criar` | Criar · menu aberto | [1440 × 900](../../layout/png/R5-Criar-computador.png) | [390 × 844](../../layout/png/R5-Criar.png) |
| `R5-Nova-tarefa` | Nova tarefa | [1440 × 900](../../layout/png/R5-Nova-tarefa-computador.png) | [390 × 844](../../layout/png/R5-Nova-tarefa.png) |
| `R5-Nova-visita` | Nova visita | [1440 × 900](../../layout/png/R5-Nova-visita-computador.png) | [390 × 844](../../layout/png/R5-Nova-visita.png) |
| `R5-Novo-cliente` | Novo cliente | [1440 × 900](../../layout/png/R5-Novo-cliente-computador.png) | [390 × 844](../../layout/png/R5-Novo-cliente.png) |
| **Estados** | | | |
| `R5-Estado-carregando` | Estado · carregando | [1440 × 265](../../layout/png/R5-Estado-carregando-computador.png) | [390 × 384](../../layout/png/R5-Estado-carregando.png) |
| `R5-Estado-erro` | Estado · erro | [1440 × 202](../../layout/png/R5-Estado-erro-computador.png) | [390 × 236](../../layout/png/R5-Estado-erro.png) |
| `R5-Estado-vazio` | Estado · vazio | [1440 × 401](../../layout/png/R5-Estado-vazio-computador.png) | [390 × 460](../../layout/png/R5-Estado-vazio.png) |
| **Conversas** | | | |
| `R5-Conversas` | Conversas (futuro) | [1440 × 773](../../layout/png/R5-Conversas-computador.png) | [390 × 913](../../layout/png/R5-Conversas.png) |

Tabela gerada por `apoio/gerar-guia.py` a partir dos `.layout.json`.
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

**Também feito:** o PR só de documentos está aberto (#444, sem merge); as referências `R5-*` foram geradas em `specs/layout/` (119 imagens e 119 arquivos de medidas,
marcados como "proposta"), e o mapa das telas acima foi preenchido.

**Falta, nesta ordem:**

1. Conferir pelas imagens o que ainda não foi olhado por quem escreveu o plano: Página (4), Ajustes (19), os três
   estados e **todas as telas no celular**. Cada grupo foi conferido por quem o desenhou; falta a conferência de
   conjunto. Para juntar várias imagens numa folha: `apoio/folhas.py`.
2. Decidir os desvios do roteiro listados abaixo (acertar a tela ou o roteiro) e gerar de novo as referências das
   telas que mudarem (`montar.mjs --telas <id> --modo ambos --referencias`).
3. Uma captura no esquema claro por grupo (`--esquema claro`), para o PR.
4. Só com a ordem do dono: criar as issues de `specs/rodada5_issues.md`.

Nada em `apps/` foi alterado, e nenhuma issue foi criada.
<!-- /ESTADO -->
