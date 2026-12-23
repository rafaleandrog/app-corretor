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
| `temas-da-plataforma.png` | A prova de que as telas seguem o contrato de cores: o Início nos cinco pares de tema e esquema que a plataforma entrega (`urbiverso` escuro e claro, `sepia`, `cyberpunk`, `filhos`), sem mudar uma linha da tela |
| `claro-computador.png`, `claro-celular.png` | Folhas de conferência: uma tela de cada grupo no esquema claro |
| `apoio/` | O que ajudou a desenhar: `BRIEF.md` (as instruções de quem desenhou cada grupo), `folhas.py` (junta várias imagens numa folha) e `gerar-guia.py` (gera o mapa das telas a partir das medidas) |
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

Opções: `--tema urbiverso|sepia|cyberpunk|filhos` (um tema nativo da plataforma; o padrão é `urbiverso`) · `--esquema escuro|claro` · `--modo computador|celular|ambos` ·
`--saida <pasta>` · `--referencias` (grava em `specs/layout/`) · `--arquivos a.js,b.js` (só esses fontes).
Precisa da variável `URBIVERSO_INSTANCIAS` com a instância `pinguim`. Sem `--saida`, grava em `saida/` (fora do git).

Cada arquivo de `telas/` exporta `telas`, uma lista de objetos
`{ id, titulo, grupo, arquivo, render(ctx), sobreposta?, modos? }`; `ctx.celular` diz o modo.

## Mapa das telas

<!-- TABELA-TELAS -->
61 telas e variações, 119 imagens (computador em 1440 px e celular em 390 px), todas no tema padrão da plataforma (`urbiverso`), esquema escuro. A cor não é normativa: cada pessoa vê as telas no tema e no esquema que escolheu.
Clique no tamanho para abrir a imagem. A descrição de cada tela está no [`ROTEIRO.md`](ROTEIRO.md).

| Referência | Tela | Computador | Celular |
|---|---|---|---|
| **Início** | | | |
| `R5-Inicio` | Início · Hoje | [1440 × 612](../../layout/png/R5-Inicio-computador.png) | [390 × 1525](../../layout/png/R5-Inicio.png) |
| `R5-Inicio-conversao` | Início · Conversão | [1440 × 852](../../layout/png/R5-Inicio-conversao-computador.png) | [390 × 1519](../../layout/png/R5-Inicio-conversao.png) |
| `R5-Inicio-primeiro-uso` | Início · primeiro uso | [1440 × 652](../../layout/png/R5-Inicio-primeiro-uso-computador.png) | [390 × 1283](../../layout/png/R5-Inicio-primeiro-uso.png) |
| `R5-Inicio-tarefas` | Início · Tarefas e agenda | [1440 × 1112](../../layout/png/R5-Inicio-tarefas-computador.png) | [390 × 1985](../../layout/png/R5-Inicio-tarefas.png) |
| **Para você** | | | |
| `R5-Para-voce` | Para você · decisão escolhida | [1440 × 682](../../layout/png/R5-Para-voce-computador.png) | [390 × 924](../../layout/png/R5-Para-voce.png) |
| `R5-Para-voce-decisao` | Para você · a decisão aberta (celular) | — | [390 × 925](../../layout/png/R5-Para-voce-decisao.png) |
| `R5-Para-voce-feito` | Para você · feito por um agente, com Desfazer | [1440 × 643](../../layout/png/R5-Para-voce-feito-computador.png) | [390 × 531](../../layout/png/R5-Para-voce-feito.png) |
| **Clientes** | | | |
| `R5-Cliente` | Ficha do cliente · Visão geral | [1440 × 813](../../layout/png/R5-Cliente-computador.png) | [390 × 1872](../../layout/png/R5-Cliente.png) |
| `R5-Cliente-atividade` | Ficha do cliente · Atividade | [1440 × 911](../../layout/png/R5-Cliente-atividade-computador.png) | [390 × 1688](../../layout/png/R5-Cliente-atividade.png) |
| `R5-Cliente-conversa` | Ficha do cliente · Conversa | [1440 × 859](../../layout/png/R5-Cliente-conversa-computador.png) | [390 × 1596](../../layout/png/R5-Cliente-conversa.png) |
| `R5-Cliente-dados` | Ficha do cliente · Dados | [1440 × 1055](../../layout/png/R5-Cliente-dados-computador.png) | [390 × 2334](../../layout/png/R5-Cliente-dados.png) |
| `R5-Cliente-imoveis` | Ficha do cliente · Imóveis | [1440 × 887](../../layout/png/R5-Cliente-imoveis-computador.png) | [390 × 1818](../../layout/png/R5-Cliente-imoveis.png) |
| `R5-Cliente-negocio` | Ficha do cliente · Negócio | [1440 × 1101](../../layout/png/R5-Cliente-negocio-computador.png) | [390 × 2227](../../layout/png/R5-Cliente-negocio.png) |
| `R5-Clientes` | Clientes · Lista | [1440 × 640](../../layout/png/R5-Clientes-computador.png) | [390 × 846](../../layout/png/R5-Clientes.png) |
| `R5-Clientes-funil` | Clientes · Funil | [1440 × 524](../../layout/png/R5-Clientes-funil-computador.png) | [390 × 583](../../layout/png/R5-Clientes-funil.png) |
| `R5-Clientes-negociacoes` | Clientes · Negociações | [1440 × 437](../../layout/png/R5-Clientes-negociacoes-computador.png) | [390 × 533](../../layout/png/R5-Clientes-negociacoes.png) |
| `R5-Importar` | Importar clientes | [1440 × 1200](../../layout/png/R5-Importar-computador.png) | [390 × 1888](../../layout/png/R5-Importar.png) |
| `R5-Negocio` | Negócio | [1440 × 696](../../layout/png/R5-Negocio-computador.png) | [390 × 1506](../../layout/png/R5-Negocio.png) |
| **Imóveis** | | | |
| `R5-Imoveis` | Imóveis · carteira | [1440 × 477](../../layout/png/R5-Imoveis-computador.png) | [390 × 476](../../layout/png/R5-Imoveis.png) |
| `R5-Imovel` | Ficha do imóvel · Visão geral | [1440 × 751](../../layout/png/R5-Imovel-computador.png) | [390 × 2077](../../layout/png/R5-Imovel.png) |
| `R5-Imovel-arquivos` | Ficha do imóvel · Arquivos | [1440 × 1280](../../layout/png/R5-Imovel-arquivos-computador.png) | [390 × 2194](../../layout/png/R5-Imovel-arquivos.png) |
| `R5-Imovel-interessados` | Ficha do imóvel · Interessados | [1440 × 878](../../layout/png/R5-Imovel-interessados-computador.png) | [390 × 1997](../../layout/png/R5-Imovel-interessados.png) |
| `R5-Imovel-reservado` | Ficha do imóvel · Reservado | [1440 × 725](../../layout/png/R5-Imovel-reservado-computador.png) | [390 × 1991](../../layout/png/R5-Imovel-reservado.png) |
| `R5-Novo-imovel` | Novo imóvel | [1440 × 1504](../../layout/png/R5-Novo-imovel-computador.png) | [390 × 2589](../../layout/png/R5-Novo-imovel.png) |
| **Estúdio** | | | |
| `R5-Estudio` | Estúdio · peças e a peça escolhida | [1440 × 904](../../layout/png/R5-Estudio-computador.png) | [390 × 944](../../layout/png/R5-Estudio.png) |
| `R5-Estudio-peca` | Estúdio · a peça aberta (celular) | — | [390 × 1082](../../layout/png/R5-Estudio-peca.png) |
| `R5-Nova-peca` | Estúdio · Nova peça | [1440 × 584](../../layout/png/R5-Nova-peca-computador.png) | [390 × 545](../../layout/png/R5-Nova-peca.png) |
| **Página** | | | |
| `R5-Pagina-aparencia` | Página · Aparência | [1440 × 1182](../../layout/png/R5-Pagina-aparencia-computador.png) | [390 × 1100](../../layout/png/R5-Pagina-aparencia.png) |
| `R5-Pagina-conteudo` | Página · Conteúdo | [1440 × 1182](../../layout/png/R5-Pagina-conteudo-computador.png) | [390 × 936](../../layout/png/R5-Pagina-conteudo.png) |
| `R5-Pagina-endereco` | Página · Endereço | [1440 × 1182](../../layout/png/R5-Pagina-endereco-computador.png) | [390 × 800](../../layout/png/R5-Pagina-endereco.png) |
| `R5-Pagina-numeros` | Página · Números | [1440 × 1182](../../layout/png/R5-Pagina-numeros-computador.png) | [390 × 1081](../../layout/png/R5-Pagina-numeros.png) |
| **Ajustes** | | | |
| `R5-Ajustes` | Ajustes · Seu perfil (no celular, só o menu) | [1440 × 1225](../../layout/png/R5-Ajustes-computador.png) | [390 × 797](../../layout/png/R5-Ajustes.png) |
| `R5-Ajustes-agente` | Ajustes · Mensageiro · Permissões | [1440 × 1137](../../layout/png/R5-Ajustes-agente-computador.png) | [390 × 1723](../../layout/png/R5-Ajustes-agente.png) |
| `R5-Ajustes-agente-historico` | Ajustes · Mensageiro · Histórico | [1440 × 762](../../layout/png/R5-Ajustes-agente-historico-computador.png) | [390 × 958](../../layout/png/R5-Ajustes-agente-historico.png) |
| `R5-Ajustes-agente-o-que-faz` | Ajustes · Mensageiro · O que faz | [1440 × 762](../../layout/png/R5-Ajustes-agente-o-que-faz-computador.png) | [390 × 821](../../layout/png/R5-Ajustes-agente-o-que-faz.png) |
| `R5-Ajustes-agentes` | Ajustes · Agentes | [1440 × 762](../../layout/png/R5-Ajustes-agentes-computador.png) | [390 × 1127](../../layout/png/R5-Ajustes-agentes.png) |
| `R5-Ajustes-avisos` | Ajustes · Avisos | [1440 × 762](../../layout/png/R5-Ajustes-avisos-computador.png) | [390 × 750](../../layout/png/R5-Ajustes-avisos.png) |
| `R5-Ajustes-equipe` | Ajustes · Equipe | [1440 × 762](../../layout/png/R5-Ajustes-equipe-computador.png) | [390 × 663](../../layout/png/R5-Ajustes-equipe.png) |
| `R5-Ajustes-funil` | Ajustes · Funil e abordagens · Compra | [1440 × 762](../../layout/png/R5-Ajustes-funil-computador.png) | [390 × 721](../../layout/png/R5-Ajustes-funil.png) |
| `R5-Ajustes-funil-abordagens` | Ajustes · Funil e abordagens · Abordagens | [1440 × 762](../../layout/png/R5-Ajustes-funil-abordagens-computador.png) | [390 × 762](../../layout/png/R5-Ajustes-funil-abordagens.png) |
| `R5-Ajustes-funil-venda` | Ajustes · Funil e abordagens · Venda e captação | [1440 × 762](../../layout/png/R5-Ajustes-funil-venda-computador.png) | [390 × 738](../../layout/png/R5-Ajustes-funil-venda.png) |
| `R5-Ajustes-horario` | Ajustes · Horário de atendimento | [1440 × 762](../../layout/png/R5-Ajustes-horario-computador.png) | [390 × 440](../../layout/png/R5-Ajustes-horario.png) |
| `R5-Ajustes-instagram` | Ajustes · Instagram e Canva | [1440 × 762](../../layout/png/R5-Ajustes-instagram-computador.png) | [390 × 578](../../layout/png/R5-Ajustes-instagram.png) |
| `R5-Ajustes-negociador` | Ajustes · Negociador · Quando entra | [1440 × 762](../../layout/png/R5-Ajustes-negociador-computador.png) | [390 × 713](../../layout/png/R5-Ajustes-negociador.png) |
| `R5-Ajustes-negociador-estilo` | Ajustes · Negociador · Estilo e regras | [1440 × 904](../../layout/png/R5-Ajustes-negociador-estilo-computador.png) | [390 × 1398](../../layout/png/R5-Ajustes-negociador-estilo.png) |
| `R5-Ajustes-negociador-instrucoes` | Ajustes · Negociador · Instruções e objeções | [1440 × 1084](../../layout/png/R5-Ajustes-negociador-instrucoes-computador.png) | [390 × 1469](../../layout/png/R5-Ajustes-negociador-instrucoes.png) |
| `R5-Ajustes-negociador-testar` | Ajustes · Negociador · Testar | [1440 × 921](../../layout/png/R5-Ajustes-negociador-testar-computador.png) | [390 × 1302](../../layout/png/R5-Ajustes-negociador-testar.png) |
| `R5-Ajustes-perfil` | Ajustes · Seu perfil (página do celular) | — | [390 × 1511](../../layout/png/R5-Ajustes-perfil.png) |
| `R5-Ajustes-privacidade` | Ajustes · Privacidade | [1440 × 762](../../layout/png/R5-Ajustes-privacidade-computador.png) | [390 × 528](../../layout/png/R5-Ajustes-privacidade.png) |
| `R5-Ajustes-whatsapp` | Ajustes · WhatsApp | [1440 × 762](../../layout/png/R5-Ajustes-whatsapp-computador.png) | [390 × 511](../../layout/png/R5-Ajustes-whatsapp.png) |
| **Janelas** | | | |
| `R5-Assistente` | Assistente · conversa com ação proposta | [1440 × 900](../../layout/png/R5-Assistente-computador.png) | [390 × 844](../../layout/png/R5-Assistente.png) |
| `R5-Assistente-vazio` | Assistente · conversa vazia | [1440 × 900](../../layout/png/R5-Assistente-vazio-computador.png) | [390 × 844](../../layout/png/R5-Assistente-vazio.png) |
| `R5-Buscar` | Buscar | [1440 × 900](../../layout/png/R5-Buscar-computador.png) | [390 × 844](../../layout/png/R5-Buscar.png) |
| `R5-Criar` | Criar · menu aberto | [1440 × 900](../../layout/png/R5-Criar-computador.png) | [390 × 844](../../layout/png/R5-Criar.png) |
| `R5-Nova-tarefa` | Nova tarefa | [1440 × 900](../../layout/png/R5-Nova-tarefa-computador.png) | [390 × 844](../../layout/png/R5-Nova-tarefa.png) |
| `R5-Nova-visita` | Nova visita | [1440 × 900](../../layout/png/R5-Nova-visita-computador.png) | [390 × 844](../../layout/png/R5-Nova-visita.png) |
| `R5-Novo-cliente` | Novo cliente | [1440 × 900](../../layout/png/R5-Novo-cliente-computador.png) | [390 × 844](../../layout/png/R5-Novo-cliente.png) |
| **Estados** | | | |
| `R5-Estado-carregando` | Estado · carregando | [1440 × 261](../../layout/png/R5-Estado-carregando-computador.png) | [390 × 376](../../layout/png/R5-Estado-carregando.png) |
| `R5-Estado-erro` | Estado · erro | [1440 × 200](../../layout/png/R5-Estado-erro-computador.png) | [390 × 234](../../layout/png/R5-Estado-erro.png) |
| `R5-Estado-vazio` | Estado · vazio | [1440 × 389](../../layout/png/R5-Estado-vazio-computador.png) | [390 × 448](../../layout/png/R5-Estado-vazio.png) |
| **Conversas** | | | |
| `R5-Conversas` | Conversas (futuro) | [1440 × 757](../../layout/png/R5-Conversas-computador.png) | [390 × 897](../../layout/png/R5-Conversas.png) |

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
| V-27 | No esquema claro, os quadros vazios do mapa de horários quase somem no fundo do cartão | — | Aceitar (quadro vazio é hora sem visita); entra no pedido da V-24 |
| V-28 | No celular, as abas da ficha do cliente (seis) passam da largura e rolam para o lado | A aba escolhida aparece inteira | Aceitar: é o comportamento do `urbi-tabs` |

## Desvios do roteiro: decididos

O que os desenhos fizeram diferente do `ROTEIRO.md`, e a decisão de cada um (conferência de conjunto de
23/12/2026). O roteiro, as regras, o plano e as issues já estão com a decisão.

| Tela | O desvio | Decisão |
|---|---|---|
| `Inicio-tarefas` | A lateral "Esta semana" virou "Próximos 7 dias" (o título repetia um grupo da lista) | Fica "Próximos 7 dias"; roteiro acertado |
| `Inicio-tarefas` | Cada linha da agenda tem "Feito" e o menu (dois controles no fim) | Aceito: "Feito" é a ação da linha |
| `Para-voce-feito` | O exemplo de "feito" é uma ligação marcada, porque resposta já enviada não se desfaz (fluxo § 8.2) | Aceito |
| `Conversas` | No celular mostra só a lista | Aceito (a conversa abre como página) |
| `Clientes-funil` | Seis colunas, com os nomes do app: Novo · Em atendimento · Visita · Proposta · Ganho · Perdido | Aceito |
| `Cliente-negocio`, `Cliente-dados` | Sete cartões na tela (o limite era "seis visíveis") | A regra ficou precisa: até quatro cartões na coluna principal e três na lateral (`REGRAS.md` § 6). As duas telas cabem nela |
| Ficha do cliente (celular) | A faixa de resumo repetia em todas as abas e empurrava o conteúdo para baixo | No celular a faixa aparece só na Visão geral; telas e roteiro acertados |
| `Cliente-conversa` | Feita com `urbi-feed` e `urbi-redator` | Aceito |
| `Importar` | Sem o campo "De onde vem a planilha?" | O campo só aparece com mais de um modelo conferido; hoje há um (`comum/csv.ts`), então fica escondido. Roteiro e issue R5-15 acertados |
| `Assistente` | "Tirar" ao lado do selo de assunto; botões "Confirmar" e "Cancelar" | "Tirar" fica; "Confirmar" virou o verbo da ação ("Criar a tarefa"); tela, roteiro e issue R5-04 acertados |
| `Assistente-vazio` | Tela a mais, para mostrar as perguntas sugeridas | Fica |
| `Buscar` | Um imóvel de exemplo inventado para a busca "ana" ter resultado em Imóveis | Aceito (é só exemplo) |
| `Nova-tarefa`, `Nova-visita`, `Novo-cliente` | "Cancelar" no rodapé dos três | Aceito; regras § 10 e roteiro acertados |
| `Estudio` | Sem busca, só os atalhos | Aceito (poucas peças) |
| `Novo-imovel` | "Bairro e cidade" num campo só | Voltou a ser dois campos, como o app grava hoje (cidade obrigatória); tela, roteiro e issue R5-18 acertados |
| `Novo-imovel` | "Publicar" desabilitado com 2 de 4 | Aceito: é como o app faz hoje (`itensParaPublicar`) |
| `Negocio` (celular) | O título mostra só o nome do cliente | Aceito |
| `Pagina-numeros` | O mapa de horários tem seis faixas de três horas | Aceito; plano § 5.2, roteiro e issue R5-N2 já dizem "seis faixas de três horas, das 6h às 24h" |
| `Ajustes-avisos` | Oito regras, três delas supostas | Ficaram as **cinco regras que o app já tem** (`comum/automacao.ts`); nenhuma regra nova. Só o nome "Lead novo" passa a "Cliente novo". Tela, roteiro e issue R5-21 acertados |
| `Ajustes-whatsapp` | Sem a chave "Mensageiro responde no WhatsApp" | Aceito: a chave está desabilitada hoje e sai da tela até o WhatsApp pelo app chegar. A chave do botão da Página é a que já existe |
| `Ajustes-horario`, `Ajustes-avisos` | O lembrete de visita aparecia nas duas | Fica só em Avisos (as duas gravam o mesmo campo, `lembrete_visita_horas`); tela, roteiro e issue R5-21 acertados |
| Ajustes | Oito telas a mais que o roteiro (as outras abas do agente, do Negociador e do Funil, e o perfil no celular) | Ficam: completam o desenho das abas |

## Cores: só as da plataforma

Decisão do dono (23/12/2026, D-173): o app **não tem tema próprio**. Nenhuma tela escreve cor; todas usam os
primitivos e os tokens da plataforma, e por isso acompanham o tema e o esquema que cada pessoa escolheu. A primeira
versão deste mockup tinha três opções de tema do app (Tinta, Cobalto e Sálvia) e uma fonte própria; elas foram
**retiradas** e as referências foram capturadas de novo no tema padrão da plataforma. A prova de que as telas não
dependem de cor nenhuma: [`temas-da-plataforma.png`](temas-da-plataforma.png).

A única parte do produto com cores autorais é a página pública do corretor (modelo Miami), que não faz parte deste
mockup.

## No esquema claro

Uma tela de cada grupo no esquema claro da plataforma, para conferir que nada depende do escuro:
[`claro-computador.png`](claro-computador.png) (oito telas) e
[`claro-celular.png`](claro-celular.png) (doze telas). São folhas de conferência, não referências: a
referência de cada tela é a `R5-*` de `specs/layout/`, no escuro. Para repetir:
`node montar.mjs --telas <ids> --modo ambos --esquema claro --saida <pasta fora de specs/layout>`.

## Estado do trabalho

<!-- ESTADO -->
**Atualizado em 23/12/2026, no fim da sessão do plano. O mockup está pronto.**

Feito e na branch `claude/adoring-cerf-sr93cq` (PR #444, só documentos, sem merge):

- o plano (`specs/plano_rodada5.md`), as issues a criar (`specs/rodada5_issues.md`), as regras e o roteiro;
- as decisões D-159 a D-173 na spec e a fase 1.9 no plano de implementação;
- o script de montagem (sem tema próprio: D-173);
- os fontes de todas as telas em `telas/`: 61 telas e variações;
- as referências `R5-*` em `specs/layout/` (119 imagens e 119 arquivos de medidas, marcados como "proposta") e o
  mapa das telas acima;
- a **conferência de conjunto**: todas as telas olhadas no computador e no celular (escuro), mais uma tela de cada
  grupo no claro; os desvios do roteiro foram decididos (tabela acima) e as telas que mudaram foram geradas de novo.

**Falta, e não é desta sessão:**

1. O dono aprovar as referências e mergear o PR #444 (plano § 13).
2. Com a ordem do dono: criar as issues de `specs/rodada5_issues.md` e seguir a ordem do plano § 11.3.

Nada em `apps/` foi alterado, e nenhuma issue foi criada.
<!-- /ESTADO -->
