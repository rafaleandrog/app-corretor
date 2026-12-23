# Rodada 5 — as issues a criar

As 24 issues e a guarda-chuva que saem de `specs/plano_rodada5.md`. Cada bloco abaixo é o texto de uma issue, pronto
para ser criado no GitHub. **Nenhuma foi criada ainda**: elas nascem quando o dono aprovar o plano (plano § 13).

**Como criar:** uma issue por bloco, com o título e o corpo como estão; trocar `R5-xx` pelo número real nas linhas
"Depende de" depois que as issues existirem; rótulos sugeridos em cada bloco; a guarda-chuva por último, com a lista
de conferência apontando para os números reais.

**Vale para todas** (não repetido em cada bloco):

- **Leia antes de começar:** `CLAUDE.md`, `KIT.md`, `specs/plano_rodada5.md` § 11.1 (as dez regras de toda sessão) e
  `specs/telas/rodada5/REGRAS.md`.
- **Não fazer:** mudar `schema.json`, criar migração, subir o SDK, subir `versao`, fazer release, escrever CSS,
  mexer em página pública, mexer em regra de agente ou de Negociador. Rota só muda quando o bloco diz.
- **Cores (D-173, decisão do dono):** nenhuma cor literal, nenhum `style=`, nenhum tema nem fonte do app. A tela
  usa só primitivos `urbi-*` e tokens e segue o tema e o esquema que a pessoa escolheu na plataforma. A cor das
  imagens de referência não é normativa; a estrutura e as medidas são.
- **Toda issue de tela termina com:** teste de estrutura no Chromium, doc do app atualizada (`pnpm ajuda`),
  conferência visual contra a referência `R5-*` (computador, celular e uma captura no claro), `revisar-pr-apps`,
  e merge só com ordem do dono.
- **Item do Estado da Arte:** §§ 4 e 5.

Tamanho: P (sessão curta) · M (uma sessão) · G (sessão longa ou duas). "Modelo simples: sim" quer dizer que uma
sessão com modelo mais barato dá conta seguindo o roteiro.

---

## Guarda-chuva

**Título:** Arco: rodada 5 da interface (telas limpas, cores só da plataforma e quatro acréscimos de fluxo)
**Rótulos:** `enhancement`, `prioridade:alta`, `plano-grande`

Reorganiza as telas autenticadas do app sobre o que a rodada 4 entregou: cabeçalho igual, listas com
uma fileira de filtros, fichas em abas, Início curto e quatro acréscimos de fluxo (imóveis que combinam, mapa de
horários, tarefa rápida, imóvel por link). Sem mudança no banco. Plano: `specs/plano_rodada5.md`. Roteiro das telas:
`specs/telas/rodada5/ROTEIRO.md`. Referências: `specs/layout/png/R5-*`.

Lista de conferência (marcar quando o PR entrar na `main`):

- Fase 0: R5-00 · R5-01 · R5-02 · R5-03 · R5-04 · R5-05
- Fase 1: R5-N1 · R5-N2 · R5-N4 · R5-F1
- Fase 2, trilha A: R5-10 · R5-11 · R5-12
- Fase 2, trilha B: R5-13 · R5-14 · R5-15 · R5-16
- Fase 2, trilha C: R5-17 · R5-18 · R5-19
- Fase 2, trilha D: R5-20 · R5-21 · R5-22
- Fase 3: R5-30

Regras do arco: plano § 11.1 e § 11.3 (ordem). Arquivos de colisão em sequência. Release só por ordem do dono.

---

## Fase 0 — base

### R5-00 — Documentos da rodada 5 na `main`

**Rótulos:** `documentation`, `prioridade:alta` · **Tamanho:** — · **Depende de:** nada

**Não vira issue: é o PR #444**, aberto pela sessão que escreveu o plano. Onde as outras issues dizem "Depende de:
R5-00", leia "depende do PR #444 na `main`". Conteúdo: `specs/plano_rodada5.md`, `specs/rodada5_issues.md`,
`specs/telas/rodada5/` (regras, roteiro, fontes do mockup, script), as referências `R5-*` em `specs/layout/`,
as decisões D-159 a D-173 na spec, a fase 1.9 no plano de implementação e a linha no `CLAUDE.md`.

**Aceite:** o dono olhou as telas, aprovou as referências e mergeou. A partir daí as referências R5 valem para as
telas autenticadas (regra do `CLAUDE.md`: tela só é implementada com referência aprovada).

### R5-01 — Estado da Arte: o que a rodada 5 muda

**Rótulos:** `estado-da-arte`, `depende-do-dono` · **Tamanho:** P · **Modelo simples:** sim · **Depende de:** R5-00

PR separado, que **só o dono mergeia**, com as seis trocas de texto listadas em `specs/plano_rodada5.md` § 10:
Início com três números e abas; imóveis que combinam; mapa de horários (e a exceção na lista "Fora"); imóvel por
link em M4; Resultados na aba Conversão em M9; Assistente em janela.

**Aceite:** o diff tem só essas seis trocas (a frase "a área autenticada segue o visual da plataforma" não muda, D-173); o dono mergeia ou recusa.

### R5-02 — Cores só da plataforma: trava contra cor literal e conferência nos temas

**Rótulos:** `enhancement` · **Tamanho:** P · **Modelo simples:** sim · **Depende de:** R5-00
**Leia:** plano § 4 (G1), § 2.4 e § 7 (D-173); a doc `ui.md` do SDK, seções "Temas" e "O que nunca fazer";
`specs/telas/rodada5/temas-da-plataforma.png`.

**Por quê:** decisão do dono (23/12/2026): a área autenticada não tem cor inventada nem tema próprio. Segue só o
contrato de UI da plataforma (tokens, esquema claro ou escuro e os temas que ela entrega). A única identidade
autoral em cor é a das páginas públicas (`frontend/publico/`, modelo Miami). Hoje o app já está assim; falta a
trava para continuar assim durante a rodada.

**O que fazer**
1. Teste novo em `apps/portal_corretor/testes/` que lê os arquivos de `frontend/` **fora** de `frontend/publico/` e
   falha se achar: cor literal (`#rgb`, `#rrggbb`, `rgb(`, `rgba(`, `hsl(`, `hsla(`, ou nome de cor em propriedade
   de cor), `style=` com cor, ou `@font-face`. A mensagem de erro diz o arquivo e a linha. Exceções só por lista
   nomeada no próprio teste, com o motivo ao lado (hoje: nenhuma cor; `index.ts`, `telas/previa-pagina.ts` e
   `telas/escolha-tema.ts` têm CSS, todo com tokens).
2. No mesmo teste: `manifesto.json` não pode ter o campo `"tema"`.
3. Em `scripts/conferencia-visual/capturar.mjs`: opções `--tema <urbiverso|sepia|cyberpunk|filhos>` e
   `--esquema <escuro|claro>`, que só mudam os atributos `data-theme` e `data-esquema` do `<html>` antes da captura
   (como faz `specs/telas/rodada5/montar.mjs`). Sem as opções, o script continua como hoje.
4. Em `apps/portal_corretor/docs/`, uma linha dizendo que o app segue o tema e o esquema da plataforma (e `pnpm ajuda`).

**Não fazer:** criar `tema.css`, declarar `"tema"` no manifesto, empacotar fonte, remapear token no `:host`, mudar
qualquer tela, mexer em `frontend/publico/`.
**Aceite:** o teste passa na `main` de hoje e falha quando se põe uma cor literal de propósito numa tela (mostrar
no PR); o script captura a mesma tela em `urbiverso` escuro e claro; `git diff` não toca em `frontend/telas/`.

### R5-03 — Moldura: cabeçalho igual, quatro formas de coluna e Criar

**Rótulos:** `enhancement`, `prioridade:alta` · **Tamanho:** G · **Modelo simples:** não · **Depende de:** R5-00
**Leia:** plano § 4 (G2, G7, G9) e § 8 (itens 9 e 10); `REGRAS.md` §§ 2 e 3; `specs/telas/rodada5/telas/_comum.js`
(as funções `pagina`, `duas`, `FRACOES`, `OPCOES_CRIAR` mostram o resultado esperado).

**O que fazer**
1. `frontend/index.ts`: o `urbi-shell-page` passa a receber `subtitulo` (a frase de estado da tela) e, no slot
   `actions`, nesta ordem: as ações da tela, Buscar, Assistente, Criar. No celular, Buscar e Assistente só com ícone.
2. Cada tela passa a informar título, frase de estado e ações por uma função (por exemplo no registro `TELAS`), e
   deixa de desenhar o próprio título. Nesta issue a frase pode ficar vazia nas telas que ainda não mudaram.
3. `frontend/moldura.ts`: sair `cabecalhoColuna`, `botaoBuscarColuna` e `botaoAssistenteColuna` (as telas param de
   chamá-las); `REFERENCIAS_R4` dá lugar às quatro formas (`principal-lateral` 0,67 · `lista-foco` 0,43 ·
   `menu-foco` 0,26 · `meio` 0,5); cada tela aponta a forma mais próxima da que usa hoje. O parâmetro `destaque`
   (o cartão que sobe para o topo no celular) entra aqui.
4. `frontend/criar.ts`: seis opções (Novo cliente, Novo imóvel, Nova tarefa, Nova visita, Nova proposta, Nova
   peça). "Nova tarefa" pode abrir, por ora, o formulário simples; a janela definitiva é da R5-04.
5. `scripts/conferencia-visual/capturar.mjs`: acrescentar a lista das telas R5 (nome da referência e endereço).
6. Atualizar o teste de moldura para as quatro formas.

**Não fazer:** reorganizar o conteúdo das telas (é das issues de tela); tirar `centroSolto` (sai na R5-13).
**Aceite:** todas as telas do corretor têm o cabeçalho com Buscar, Assistente e Criar; nenhuma repete o título no
corpo; o negociador humano continua sem os três; os testes existentes passam; conferência visual do cabeçalho em
três telas (Início, Clientes, Ajustes), computador e celular.

### R5-04 — Assistente e Buscar em janela; Nova tarefa e Nova visita

**Rótulos:** `enhancement` · **Tamanho:** M · **Modelo simples:** não · **Depende de:** R5-03
**Leia:** plano § 4 (G3, G4) e § 5.3; roteiro § 8; referências `R5-Assistente`, `R5-Buscar`, `R5-Nova-tarefa`,
`R5-Nova-visita`; `specs/telas/rodada5/telas/janelas.js`.

**O que fazer**
1. `frontend/telas/assistente.ts`: o painel passa a ser o conteúdo de uma `urbi-janela` (à direita; no celular,
   folha de baixo), montada uma vez em `index.ts`, fora das telas. Mesma conversa, mesmo contexto ("Sobre: …"),
   mesmas rotas. No cartão "Vou fazer isto", o botão principal diz a ação ("Criar a tarefa", "Marcar a visita"),
   nunca "Confirmar".
2. `frontend/moldura.ts`: sair o caminho do Assistente como coluna (`direitaAssistente`, as larguras 360 · foco · 380
   e `comAssistente`).
3. `frontend/telas/buscar.ts` (novo) e `frontend/atalhos.ts`: o Buscar em `urbi-janela` no centro, com o campo e os
   resultados em três grupos; `GET /busca?q=` é a mesma; Enter abre o primeiro; `/` abre a janela.
4. "Nova tarefa" (`urbi-modal`: O que fazer; Hoje · Amanhã · Escolher a data; Cliente opcional) e "Nova visita"
   (`urbi-modal` com os campos de hoje). As duas usam `POST /atividades`. A data da tarefa segue o plano § 5.3.

**Aceite:** abrir e fechar o Assistente não muda a largura de coluna nenhuma nem recria a tela (um rascunho de
formulário sobrevive: teste); as teclas A, `/` e C continuam; as quatro referências batem.

### R5-05 — Filtros e estados comuns

**Rótulos:** `enhancement` · **Tamanho:** P · **Modelo simples:** sim · **Depende de:** R5-03
**Leia:** plano § 4 (G5, G8); `REGRAS.md` §§ 5 e 9; referências `R5-Estado-carregando`, `R5-Estado-vazio`, `R5-Estado-erro`.

**O que fazer**
1. `frontend/visual.ts`: a peça `filtros({ busca, opcoes, ativo })` (busca, até cinco atalhos, botão "Filtros" com a
   contagem dos ativos) e o formulário dos demais critérios (`urbiVerso.formulario`), lendo e gravando os filtros na
   URL como hoje.
2. `frontend/estados.ts`: três funções (carregando, vazio com até três ações, erro com "Tentar de novo"), sem a
   classe `exemplo`.

**Não fazer:** trocar os filtros das telas (cada tela adota na issue dela).
**Aceite:** teste das peças; as três referências de estado batem numa tela de exemplo.

---

## Fase 1 — fluxo (rotas)

### R5-N1 — Rota "imóveis que combinam com o cliente"

**Rótulos:** `enhancement` · **Tamanho:** P · **Modelo simples:** sim · **Depende de:** nada
**Leia:** plano § 5.1; `comum/imoveis.ts` (função `combina`); `backend/imoveis.ts` (como `/imoveis/:id/contexto` usa
a regra no sentido inverso, com teto de leitura).

**O que fazer:** `GET /contatos/:id/imoveis-que-combinam`, papel `corretor`, só por `req.dados`, com a resposta, a
ordem, o teto e o `enviado_em` descritos no plano § 5.1; declarar a rota no manifesto como as demais rotas de tela;
documentar em `apps/portal_corretor/docs/`.
**Não fazer:** IA, pontuação, aviso automático ao publicar imóvel (Onda 2).
**Aceite:** testes de isolamento entre duas contas (contato de outra conta: não encontrado; imóvel de outra conta
nunca aparece), perfil em branco (`perfil_vazio`), teto (`truncado`), negociador humano recusado; o teste de
isolamento geral do app continua passando.

### R5-N2 — Rota "horários das visitas à Página"

**Rótulos:** `enhancement` · **Tamanho:** P · **Modelo simples:** sim · **Depende de:** nada
**Leia:** plano § 5.2; `backend/pagina.ts` (como `numerosPagina` lê `sinais_pagina`); `comum/fuso.ts`.

**O que fazer:** `GET /pagina/horarios?dias=7|30|90`, papel `corretor`, com a matriz de sete dias por seis faixas de três
horas (das 6h às 24h) no fuso da conta, o teto de 20.000 sinais e a frase por regra (plano § 5.2); declarar no manifesto; documentar.
**Não fazer:** IA; mapa por imóvel ou por origem.
**Aceite:** testes: visita às 23h30 de sábado no fuso da conta cai em sábado; teto; período sem visita; menos de
trinta visitas devolve a frase "ainda há poucas visitas"; isolamento.

### R5-N4 — Ler o link de um anúncio no Novo imóvel

**Rótulos:** `enhancement`, `prioridade:media` · **Tamanho:** M · **Modelo simples:** **não** · **Depende de:** nada
**Leia:** plano § 5.4 inteiro; `backend/imoveis.ts` (`POST /imoveis/ia`, `SCHEMA_DITADO`, `camposDoDitado`).

**O que fazer:** `POST /imoveis/ia` passa a aceitar `{ url }`: conferir o endereço, ler a página, tirar o texto,
perguntar à IA com o mesmo esquema do ditado e devolver `{ campos, origem, avisos }`, sem gravar. Os cinco passos, os
limites (8 s, 1,5 MB, três redirecionamentos, vinte leituras por hora por conta) e as mensagens de erro estão no
plano § 5.4. A conferência do endereço fica numa função própria em `comum/`, com teste próprio.
**Não fazer:** copiar fotos; gravar o imóvel; guardar a página; estimar preço.
**Aceite:** testes de segurança (IP escrito à mão, nome que resolve para rede interna, redirecionamento para dentro,
`http`, porta diferente de 443); tamanho e prazo; duas páginas de exemplo (com e sem dados estruturados) com a IA
simulada; IA fora do ar responde 503; a revisão do PR olha de propósito o acesso a endereços internos.

### R5-F1 — Leituras pequenas: último contato e hora na trilha

**Rótulos:** `enhancement`, `prioridade:baixa` · **Tamanho:** P · **Modelo simples:** sim · **Depende de:** nada
**Leia:** plano § 5.5.

**O que fazer:** (1) `GET /contatos` devolve o último contato de cada cliente, se ainda não devolve (conferir
primeiro o que a rota já traz); (2) a `trilha` de `GET /para-voce` e `GET /para-voce/:id` ganha `em` por passo.
**Aceite:** teste de cada rota; nenhuma mudança de esquema.

---

## Fase 2 — telas

### R5-10 — Início · Hoje e primeiro uso

**Rótulos:** `enhancement`, `prioridade:alta` · **Tamanho:** M · **Modelo simples:** sim · **Depende de:** R5-03, R5-04, R5-05
**Leia:** plano § 5.3 e § 7 (D-162); roteiro §§ 1.1 e 1.2; referências `R5-Inicio`, `R5-Inicio-primeiro-uso`;
`specs/telas/rodada5/telas/inicio.js` e `inicio2.js`. **Fecha a issue #429** (a decisão é a D-162).

**O que fazer:** em `frontend/telas/inicio.ts`: as três abas (Hoje ativa; as outras duas chegam na R5-11 e, até lá,
mostram o conteúdo de hoje); os três números; a lista única "Para você" (decisões de `GET /para-voce` e fila de
`GET /inicio`, na ordem urgência e prazo, cinco linhas e "Ver as N pendências"); "Hoje na agenda" com a tarefa
rápida; "Seus agentes hoje"; o primeiro uso (estado vazio, "Primeiros passos" dispensável, faixa da conta de teste).
Tirar a Dica do Assistente, "Precisa de você" como bloco, o painel de dinheiro, a linha do Mensageiro e os atalhos
do celular.
**Aceite:** os itens "Aceite" das fichas 1.1 e 1.2; teste da data da tarefa rápida no fuso (antes e depois das 18h).

### R5-11 — Início · Tarefas e agenda e Conversão

**Rótulos:** `enhancement` · **Tamanho:** M · **Modelo simples:** sim · **Depende de:** R5-10
**Leia:** roteiro §§ 1.3 e 1.4; plano § 5.5 (redirecionamentos); referências `R5-Inicio-tarefas`, `R5-Inicio-conversao`.

**O que fazer:** a aba Tarefas e agenda (`telas/agenda.ts`: campo de tarefa rápida, uma fileira de filtros, grupos
por dia, "Esta semana" ao lado) e a aba Conversão (`telas/conversao.ts` e o relatório de conversão de
`telas/desempenho.ts`: período, quatro números com contagem, a tabela de seis passos, por origem, dinheiro, "O que
melhorar", "Outros relatórios"). `/numeros?relatorio=conversao` passa a levar a `/?aba=conversao` e `/agenda` a
`/?aba=tarefas`. A tela `/numeros` continua com os outros relatórios.
**Aceite:** os das fichas 1.3 e 1.4; a conversão aparece num lugar só.

### R5-12 — Para você

**Rótulos:** `enhancement`, `prioridade:baixa` · **Tamanho:** P · **Modelo simples:** sim · **Depende de:** R5-03, R5-F1
**Leia:** roteiro § 2; `specs/fluxo_de_negocio.md` § 8; referências `R5-Para-voce`, `R5-Para-voce-feito`, `R5-Para-voce-decisao`.

**O que fazer:** em `frontend/telas/para-voce.ts`: o cabeçalho novo (Voltar "Início", frase de estado), a forma
`lista-foco`, a hora em cada passo de "Como chegou até você", e no celular a decisão como página.
**Não fazer:** mudar os campos do cartão de decisão nem as rotas de decidir e desfazer.
**Aceite:** o da ficha 2; a ordem da lista é igual à do Início.

### R5-13 — Clientes: Lista, Funil e Negociações

**Rótulos:** `enhancement`, `prioridade:alta` · **Tamanho:** G · **Modelo simples:** não · **Depende de:** R5-03, R5-05, R5-F1
**Leia:** roteiro §§ 3.1 a 3.3 e § 10; plano § 4 (G5, G7) e § 5.5; referências `R5-Clientes`, `R5-Clientes-funil`,
`R5-Clientes-negociacoes`, `R5-Estado-*`.

**O que fazer**
1. `telas/clientes.ts`: abas Lista · Funil · Negociações; a fileira única de filtros (os mesmos filtros de hoje; os
   de papel, etapa e origem vão para "Filtros"); a tabela de cinco colunas no computador e a lista de duas linhas no
   celular; Importar e Exportar no menu da tela.
2. Com `?item=`, a tela mostra a ficha como página (com Voltar que preserva busca e filtros). Nesta issue a ficha
   pode ser a de hoje dentro da página; a ficha nova é a R5-14.
3. `telas/clientes-quadro.ts`: o Funil na largura inteira, com uma fileira (Compra · Venda e captação · Filtros);
   clicar no cartão abre a ficha como página; sair a coluna de filtros, a coluna da ficha e os números de passagem.
4. `frontend/moldura.ts`: sair `centroSolto` e as três colunas.
5. `telas/negociacoes.ts` (a lista): uma fileira e a tabela de cinco colunas; a mesma tabela para o negociador humano.

**Aceite:** os das fichas 3.1 a 3.3; nenhuma tela do app usa três colunas; o negociador humano vê só as negociações dele.

### R5-14 — Ficha do cliente

**Rótulos:** `enhancement`, `prioridade:alta` · **Tamanho:** G · **Modelo simples:** não · **Depende de:** R5-13, R5-N1
**Leia:** roteiro § 3.4; plano §§ 5.1 e 5.3; referências `R5-Cliente`, `R5-Cliente-atividade`, `-imoveis`,
`-negocio`, `-conversa`, `-dados`; `specs/telas/rodada5/telas/cliente.js` e `cliente2.js`.

**O que fazer:** em `telas/ficha-contato.ts` (e `selecoes-cliente.ts`, `conversa-painel.ts`): o cabeçalho da ficha
(nome, frase, "Mensagem" e o menu); a faixa de resumo de quatro células; as seis abas com os cartões do roteiro; a
lateral (Próximo passo como `destaque`, Tarefas com a tarefa rápida, Contato); "Imóveis que combinam" pela rota da
R5-N1; os documentos do negócio na aba Negócio; a trilha dos agentes na aba Atividade. No celular, a faixa de
resumo aparece só na aba Visão geral (nas outras, o conteúdo vem logo depois das abas). Tirar "Perguntar ao
Assistente", a aba Enviados e as repetições de "Próximo passo".
**Não fazer:** mudar o que cada ação grava; mexer no consentimento ou na exportação além de mudar de lugar.
**Aceite:** os da ficha 3.4; "Próximo passo" aparece uma vez; nenhum dado de outro cliente aparece (teste).

### R5-15 — Novo cliente e Importar

**Rótulos:** `enhancement` · **Tamanho:** P · **Modelo simples:** sim · **Depende de:** R5-13
**Leia:** roteiro §§ 3.5 e 3.6; referências `R5-Novo-cliente`, `R5-Importar`.

**O que fazer:** o Novo cliente em `urbi-modal` (campos, Comprador · Proprietário, a caixa de consentimento com a
dica de LGPD, "Criar outro em seguida", "Colar uma conversa…"), aberto pelo Criar em qualquer tela; a tela Importar
na forma `principal-lateral`, com os quatro cartões e a decisão "Se o contato já existir" ao lado. O campo "De
onde vem a planilha?" só aparece quando `MODELOS_IMPORTACAO` (`comum/csv.ts`) tiver mais de um modelo; hoje tem
um, então o campo fica escondido e o modelo simples vale sozinho (o código dos modelos não muda).
**Aceite:** cadastrar sem sair da tela de origem; com "Criar outro em seguida" a janela reabre vazia; as duas referências batem.

### R5-16 — Negócio

**Rótulos:** `enhancement`, `prioridade:alta` · **Tamanho:** M · **Modelo simples:** **não** (sigilo) · **Depende de:** R5-13
**Leia:** roteiro § 3.7; `specs/fluxo_de_negocio.md` § 13; as regras do Negociador no `CLAUDE.md`; plano § 5.5;
referência `R5-Negocio`.

**O que fazer:** em `telas/negociacoes.ts` (o foco e o contexto): a página com Voltar "Negociações"; quatro cartões
(Sua decisão, Rodadas | O que o proprietário aceita, Resumo); o mandato uma vez só, com o selo "só você vê"; "Mínimo
aceito" e "Alvo" escondidos até "mostrar"; "Editar" abrindo o formulário do mandato (`telas/mandato.ts`); o rótulo
"Comissão deste negócio".
**Não fazer:** mudar qualquer validação de contraproposta, rota de decisão ou o que o negociador humano pode ver.
**Aceite:** o da ficha 3.7; teste de que o cartão do mandato não aparece em nenhuma rota pública nem na tela do
cliente (o teste de sigilo existente continua passando); para o negociador humano o cartão é só leitura.

### R5-17 — Imóveis: carteira e ficha do imóvel

**Rótulos:** `enhancement`, `prioridade:alta` · **Tamanho:** G · **Modelo simples:** não · **Depende de:** R5-03, R5-05
**Leia:** roteiro §§ 4.1 e 4.2; referências `R5-Imoveis`, `R5-Imovel`, `R5-Imovel-interessados`, `-reservado`, `-arquivos`.

**O que fazer:** `telas/imoveis.ts`: uma fileira de filtros, tabela de cinco colunas (lista no celular), a ficha
como página. `telas/ficha-imovel.ts`: o cabeçalho (nome, frase, "Criar peça" e o menu), as quatro abas e a lateral
(Situação, Qualidade do anúncio, Números · 90 dias), com cada informação uma vez só. O contexto do imóvel
(`pc-contexto-imovel`) se dissolve na lateral e na aba Interessados.
**Aceite:** os das fichas 4.1 e 4.2; a aba Reservado leva o selo "só você vê" e nada dela aparece na vitrine pública (teste existente).

### R5-18 — Novo imóvel

**Rótulos:** `enhancement` · **Tamanho:** M · **Modelo simples:** sim · **Depende de:** R5-17, R5-N4
**Leia:** roteiro § 4.3; plano § 5.4 (a parte "Na tela") e § 7 (D-170); referência `R5-Novo-imovel`.

**O que fazer:** em `telas/novo-imovel.ts`: o cartão "Tem o anúncio pronto?" no topo (campo, "Preencher", a dica;
preenche só os campos que o corretor não mexeu; o preço com "confira"; as mensagens de erro do plano § 5.4); duas
opções de quem vê (Todos · Só você); Bairro e Cidade continuam dois campos, com a cidade obrigatória; "Para
publicar · N de 4" e os botões sempre ao lado; "Como fica na sua Página"
embaixo; o aviso de IA fora do ar como faixa. Sem a IA, o cartão do link não aparece.
**Aceite:** o da ficha 4.3; o link nunca publica nem grava sozinho.

### R5-19 — Estúdio e Nova peça

**Rótulos:** `enhancement` · **Tamanho:** M · **Modelo simples:** sim · **Depende de:** R5-03, R5-05
**Leia:** roteiro § 5; referências `R5-Estudio`, `R5-Estudio-peca`, `R5-Nova-peca`.

**O que fazer:** em `telas/estudio.ts`: o cabeçalho com a frase (peças que esperam, publicadas no mês); a lista com
uma fileira; a peça em três cartões (Arte, Legenda, Publicação) com uma ação principal e o resto nos menus; a Nova
peça no lugar da peça; no celular, a peça como página. Sem CRECI ou sem autorização: aviso discreto com atalho,
nunca bloqueio.
**Aceite:** os das fichas 5.1 e 5.2.

### R5-20 — Página

**Rótulos:** `enhancement` · **Tamanho:** M · **Modelo simples:** sim · **Depende de:** R5-03, R5-N2
**Leia:** roteiro § 6; plano § 5.2; `.claude/rules/paginas-publicas.md`; referências `R5-Pagina-conteudo`,
`-aparencia`, `-numeros`, `-endereco`.

**O que fazer:** em `telas/pagina.ts`: a forma `meio` com as quatro abas à esquerda e a prévia fixa à direita
(Celular · Computador); Conteúdo (Quem é você só mostra e leva a Seu perfil; O que aparece com chave, ordem e
lápis); Aparência (os modelos como `urbi-card selecionavel`, sem o CSS de `escolha-tema.ts`); Números (período, três
números, o mapa de horários pela rota da R5-N2, "De onde vêm"); Endereço (endereço, copiar, código QR, a chave "no ar").
**Não fazer:** mexer na página pública nem no componente da prévia (são Miami e têm CSS próprio por serem públicos).
**Aceite:** o da ficha 6; `escolha-tema.ts` sem `static styles`.

### R5-21 — Ajustes

**Rótulos:** `enhancement` · **Tamanho:** M · **Modelo simples:** sim · **Depende de:** R5-03
**Leia:** roteiro §§ 7.1 e 7.3; plano § 7 (D-171); referências `R5-Ajustes` e `R5-Ajustes-<seção>`.

**O que fazer:** em `telas/ajustes.ts` e `comum/ajustes.ts`: o menu em quatro grupos (`urbi-nav`), com o estado ao
lado de cada item (as leituras de estado que a tela já faz); a forma `menu-foco`; no celular, o menu e a seção como
página. As seções Seu perfil, Equipe, WhatsApp, Instagram e Canva, Avisos, Funil e abordagens (três abas), Horário
de atendimento e Privacidade conforme a tabela do roteiro. Tirar o cartão "Situação" e o cartão de ajuda.
Três acertos decididos na conferência do mockup: (a) **Avisos** mostra as cinco regras que já existem em
`comum/automacao.ts`, sem regra nova; só o título "Lead novo" passa a "Cliente novo"; (b) o **lembrete de
visita** sai de Horário de atendimento e fica só em Avisos, na regra "Visita marcada" (as duas telas já gravam o
mesmo campo, `configuracoes_conta.lembrete_visita_horas`; `PUT /conta` continua aceitando o campo); (c) em
**WhatsApp**, a chave desabilitada "Mensageiro responde no WhatsApp" sai da tela até o WhatsApp pelo app chegar.
**Não fazer:** criar regra de aviso nova; mudar rota, schema ou o que cada ajuste grava.
**Aceite:** nenhum ajuste em uso some (saem só o lembrete repetido e a chave desabilitada); mudar as horas em
"Visita marcada" continua agendando o lembrete (teste); CRECI com a palavra "opcional" e sem bloquear nada.

### R5-22 — Agentes e Negociador

**Rótulos:** `enhancement` · **Tamanho:** M · **Modelo simples:** não · **Depende de:** R5-21
**Leia:** roteiro § 7.2 e a linha do Negociador em § 7.3; `specs/fluxo_de_negocio.md` § 5 (verbos e o que nunca se
delega); referências `R5-Ajustes-agentes`, `R5-Ajustes-agente`, `R5-Ajustes-negociador`.

**O que fazer:** `telas/agentes.ts`: três números, cinco cartões, e o agente aberto em abas (O que faz · Permissões ·
Histórico · Ajustes ou Conectar); `telas/negociador-ajustes.ts`: a chave "Ligado" e as quatro abas.
**Não fazer:** mudar o que cada chave grava; destravar verbo que nunca se delega.
**Aceite:** os verbos travados continuam travados (teste); a tela de Agentes cabe sem rolar no computador.

---

## Fase 3 — fechamento

### R5-30 — Limpeza e conferência geral

**Rótulos:** `enhancement` · **Tamanho:** M · **Modelo simples:** sim · **Depende de:** todas as anteriores
**Leia:** plano § 4 (G10), § 9 e § 13.

**O que fazer**
1. Tirar de `frontend/` o que ficou sem uso (funções da moldura antiga, botões "Perguntar ao Assistente", o painel
   do Assistente como coluna, textos de ajuda que falam em "centro" e "direita").
2. Registrar em `specs/pedidos_ao_shell.md` os pedidos das pendências visuais (miniatura e galeria; campo de dinheiro).
3. Marcar no `specs/layout/README.md` as referências R4 das telas autenticadas como "substituída pela R5".
4. Rodar a conferência visual de todas as telas na instância (computador, celular, claro e escuro) e publicar o
   lado a lado em `specs/prints/`.
5. Atualizar `specs/plano_de_implementacao.md` (fase 1.9 concluída) e preparar o roteiro de teste para o dono.

**Aceite:** nenhuma função sem uso apontada pelo lint; todas as telas conferidas; a lista de conferência da
guarda-chuva completa. A release fica para a ordem do dono.
