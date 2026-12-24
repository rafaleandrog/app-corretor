# Roteiro de teste da rodada 5 (para o dono)

A rodada 5 reorganizou as telas do app. Este roteiro diz o que tocar em cada uma e o que deve acontecer. Comece pela
**parte 1** (10 a 15 minutos); a **parte 2** passa por tudo, sem pressa.

## Antes de começar

- **Vale na homologação, assim que a versão de teste da rodada 5 estiver instalada** (a coordenadora avisa). Em
  produção, só depois da release (a publicação oficial de uma versão do app), que sai por sua ordem.
- Na **homologação**, use a conta **Corretor A (demo)**: escolha-a em **Conta**, no alto (o seletor só aparece para quem
  atende mais de uma conta). Ela já tem os exemplos, com algumas semanas de uso; onde isso muda o resultado, o passo diz.
- **Confira a conta em Clientes › Lista:** têm que aparecer **Ana Ribeiro** e **Carlos Menezes**. Se houver outros
  clientes e esses dois não (Bruno Costa e Lívia Rocha, por exemplo), é a conta errada: troque em **Conta** ou peça a
  certa à coordenadora.
- **Conta de teste ainda vazia:** no **Início**, na faixa "Esta é uma conta de teste.", toque em **Gerar dados de
  demonstração** e faça a mesma conferência. Com algum cliente cadastrado, a faixa não aparece: é assim mesmo.
- Os telefones dos exemplos são inventados: se o WhatsApp abrir com uma mensagem pronta, feche sem enviar.
- Tenha à mão: um computador e um celular, o **link de um anúncio real** de imóvel (de um portal) e uma **planilha CSV**
  pequena (no Excel: "Salvar como" › CSV) com colunas de nome e telefone, usando nomes e telefones inventados.
- **Preparo opcional** (sem ele, o passo diz o que aparece no lugar):
  - **IA liberada na conta:** sem ela, o preenchimento pelo link (passo 3) e o botão **Melhorar com IA** não aparecem, e o
    Assistente (passo 4) só mostra artigos da ajuda;
  - **Instagram:** depende da aprovação do app pela Meta; sem ela, o Estúdio pede para publicar à mão;
  - **Segundo usuário** (para o negociador humano): a instância precisa ter ligada a opção "permite contas
    multi-usuário", a outra pessoa precisa conseguir entrar e, depois que ela aceitar o convite, o administrador do app
    precisa dar a ela o papel **negociador**.
- **WhatsApp:** ainda não dá para conectar o número pelo app; as mensagens abrem no WhatsApp do seu celular.

## Parte 1: o essencial (10 a 15 minutos)

### 1. Trocar o tema e o esquema
1. No menu da sua conta na plataforma, abra **Preferências › Aparência**.
2. Troque o **Esquema de cor** (claro, escuro) e o **Tema da interface**.
3. **Deve acontecer:** o app inteiro muda de cor junto; nenhuma tela fica com letra ilegível ou um pedaço de outra cor.
   A sua Página pública (o que o visitante vê) **não** muda: ela tem a identidade dela.

### 2. Início (computador e celular)
1. Abra o app. **Deve acontecer:** a aba **Hoje** com os números, **Para você** (no máximo cinco linhas), a agenda de
   hoje e o que os agentes fizeram.
2. Toque nas abas **Tarefas e agenda** e **Conversão**. No celular, os cartões ficam numa coluna só e nada passa da
   borda da tela.

### 3. Imóvel pelo link de um anúncio real
1. **Criar › Novo imóvel**. Se não aparecer o cartão **Tem o anúncio pronto?**, a IA não está liberada na conta: anote e
   pule para o passo 4.
2. Cole o endereço do anúncio em **Link do anúncio** e toque em **Preencher**.
3. **Deve acontecer:** a IA preenche o que achar (tipo, bairro, preço, descrição); você confere cada campo. As fotos
   você envia aqui, o app não as copia do anúncio. Se o site não deixar ler, aparece um aviso e você preenche à mão.
4. **Salvar rascunho** (não publique, se for um anúncio de outra pessoa).

### 4. O Assistente sobre uma lista, no celular
1. Abra **Clientes** e toque na **varinha** no alto (Assistente).
2. Pergunte "Quem atendo primeiro?".
3. **Deve acontecer:** a janela sobe por baixo, por cima da lista; a resposta aparece ali e nada é feito sem a sua
   confirmação. Sem a IA liberada, ele avisa isso e indica só artigos da ajuda. Feche no **×**: a lista continua como
   estava.

### 5. Cadastrar dois clientes seguidos
1. **Criar › Novo cliente**. Preencha nome e telefone inventados e marque **Criar outro em seguida**.
2. **Salvar cliente**, preencha o segundo, desmarque **Criar outro em seguida**, toque em **Salvar cliente** e em
   **Fechar**.
3. **Deve acontecer:** depois do primeiro, o formulário volta vazio, sem fechar; os dois aparecem em **Clientes › Lista**.
4. Tente cadastrar o primeiro telefone de novo: o app avisa "Telefone já cadastrado" e oferece abrir a ficha dele.

### 6. A ficha do cliente
1. Em **Clientes › Lista**, toque em **Carlos Menezes** (um dos exemplos).
2. Passe pelas abas **Visão geral, Atividade, Imóveis, Negócio, Conversa, Dados**.
   **Deve acontecer:** o **Próximo passo** aparece em todas (no celular, no alto).
3. Em **Dados**, no cartão **O que procura**, toque em **Editar o que procura**. Em **Bairros ou regiões** escreva Jardim
   Botânico, em **Preço máximo (R$)** escreva 1500000, e salve.
4. Volte à aba **Imóveis**. **Deve acontecer:** em **Combinam com o que procura** aparece a casa do Jardim Botânico, de
   R$ 1,45 milhão. Só entram imóveis ativos ou reservados, com autorização de venda assinada e no prazo (a do exemplo vale
   150 dias desde a carga). Se a casa não aparecer, abra-a em **Imóveis**, aba **Reservado**, cartão **Autorização de
   venda**: se estiver **Vencida**, toque em **Registrar**, confirme e depois em **Marcar assinada**.
5. Toque na seta de voltar, no alto, à esquerda do nome (ela diz **Clientes**): a lista volta.

### 7. O Negócio com os valores escondidos
1. Em **Clientes › Negociações**, abra a de **Ana Ribeiro**.
2. Veja o cartão **O que o proprietário aceita** (no celular, role a tela). **Deve acontecer:** **Alvo**, **Mínimo
   aceito** e **BATNA do vendedor** (o que ele faz se não houver acordo) aparecem como bolinhas (••••••). Tocar em **mostrar
   os dois** abre o alvo e o mínimo; **mostrar** abre só a BATNA; **esconder** fecha de novo. A **Validade** pode ser uma
   data que já passou: é do exemplo e não atrapalha o teste.
3. No cartão **Sua decisão**, toque em **Nova contraproposta** (se não estiver à vista, está no **⋯** do cartão). Em
   **Valor (R$)** escreva 1.400.000, aperte o **Voltar do navegador** e só então toque em **Enviar contraproposta**.
   **Deve acontecer:** nada é enviado e o aviso diz que você saiu antes de confirmar, sem mostrar valor nenhum.
   Se a janela fechar junto com o Voltar, também está certo: nada foi enviado.

## Parte 2: o completo

### Cabeçalho (em toda tela)
Lupa (**Buscar** cliente, imóvel ou negociação), varinha (**Assistente**) e **Criar** (Novo cliente, Novo imóvel, Nova
tarefa, Nova visita, Nova proposta, Nova peça). No celular, os três continuam no alto (a varinha fica sem o nome); só as
ações próprias da tela vão para o menu **⋯**.

### Início
- **Hoje:** em **Para você**, numa linha com **Fazer agora**, toque nele. **Deve acontecer:** abre a ficha do cliente com
  uma mensagem sugerida, e nada foi registrado ainda. Lá, o **Fazer agora** do **Próximo passo** abre o WhatsApp (feche sem
  enviar) e registra a abordagem. Volte ao **Início**: a pendência saiu. Se uma linha tiver **Assumir**, ele passa a
  negociação para você. Enquanto faltar algum, aparecem também os **Primeiros passos**.
- **Tarefas e agenda:** digite uma tarefa em **Nova tarefa** e dê Enter; toque em **Feito** nela: ela sai da lista. Marque
  uma **Nova visita**.
- **Conversão:** troque 30, 90 dias e 12 meses. Com poucos casos, aparece "poucos casos" no lugar de porcentagem.

### Para você
No **Início**, no cartão **Seus agentes hoje**, toque em **Ver e desfazer** (tocar, em **Para você**, numa decisão que um
agente deixou para você também leva para lá). A lista fica à esquerda e a decisão à direita (no celular, uma de cada
vez). Em **Os agentes fizeram hoje**, abra um item e, quando houver **Desfazer**, teste. Com os agentes desligados, as
listas podem ficar vazias, e a tela diz isso. O **Ver as (número) pendências** do Início, que só
aparece com mais de cinco, abre o resto ali mesmo.

### Clientes
- **Lista:** busque por nome ou telefone; use os atalhos (Novos, Sem contato, Quentes, Retorno vencido) e **Filtros**.
- **Funil:** no computador, arraste um cliente para outra etapa. No celular o cartão não se arrasta: toque nele e, na
  janela que abre, escolha a etapa; para ver as outras etapas, role o quadro para o lado.
- **Negociações:** filtre **Em andamento**, **Aguardando você** e **Encerradas**. Abra a de Ana Ribeiro e toque em
  **Assumir** no **Resumo** (se o botão for **Devolver ao Negociador**, você já assumiu). **Deve acontecer:** quem negocia
  passa a ser **Você**, e ela fica em **Aguardando você** (na Corretor A (demo), já estava lá antes).
- **Importar clientes** (menu **⋯**): escolha **Planilha ou CSV**, envie o arquivo, confira a prévia, escolha **Pular**,
  **Completar** ou **Substituir** e toque em **Importar** (o botão diz quantos contatos). **Deve acontecer:** o **Relatório
  da importação** diz quantos entraram; na ficha de um deles, em **Dados**, aparece "Sem consentimento registrado".

### Ficha do cliente
- **Dados:** em **Portal do cliente**, toque em **Copiar link** (se não houver link ainda, **Gerar link do portal**). Em
  **Privacidade**, **Registrar o consentimento** e **Exportar os dados**: baixa uma planilha com **todos** os seus contatos,
  não só este.
- **Negócio:** **Mudar etapa**, **Marcar visita** e, em **Documentos**, **Marcar recebido**.
- **Conversa:** se aparecer só **Iniciar conversa**, toque nele. Escreva uma mensagem e envie: abre o WhatsApp do seu
  celular (feche sem enviar) e a mensagem fica registrada no app.

### Imóveis
A lista tem busca e filtros. Abra a casa do Jardim Botânico e passe por **Visão geral, Interessados, Reservado** (só você
vê) e **Arquivos**. Em **Arquivos**, envie uma foto; em **Visão geral**, com a IA liberada, toque em **Melhorar com IA** na
descrição. Veja a **Qualidade do anúncio** e desligue e ligue de novo **Aparece na sua Página** (no celular, role a tela).
O imóvel só aparece na Página se estiver ativo ou reservado e com a autorização no prazo (passo 6).

### Estúdio
**Criar › Nova peça**: escolha **Um imóvel** (a casa do Jardim Botânico; se a autorização dela venceu, renove como no passo
6), o formato **Post quadrado**, e toque em **Preparar a peça**. Depois, **Copiar a legenda**, **Enviar a arte**
(qualquer imagem JPG ou PNG) e **Aprovar**. Sem Instagram conectado, **Baixar as imagens** e publique à mão.

### Página
Abas **Conteúdo, Aparência, Números, Endereço**, com a prévia ao lado. No celular, a prévia abre pelo botão **Ver a
prévia**, no alto.
1. Em **Conteúdo**, no cartão **O que aparece**, desligue e ligue um bloco e mude a ordem pelas setas (no celular, no **⋯**
   do bloco: **Subir**, **Descer** e **Editar**). Confira na prévia.
2. Se a Página estiver fora do ar, toque em **Publicar**. Só com ela no ar existe o **Abrir a Página**, no alto (no
   celular, no **⋯**). Toque nele: é o que o visitante vê.
3. Na Página aberta, envie um contato de teste pelo formulário: ele aparece em Clientes.

### Ajustes
Menu à esquerda (no celular, uma lista que abre cada parte): Seu perfil, Horário de atendimento, Privacidade, Agentes,
Negociador, Equipe, WhatsApp, Instagram e Canva, Avisos, Funil e abordagens. Mude uma coisa, salve, volte e confira que
ficou.
- **Agentes:** abra cada um. Só ligue um agente se a sua conta de IA estiver conectada: o custo é seu. Toque em **Ver nas
  Negociações**: se houver alguma esperando você, a lista já abre em **Aguardando você**.
- **Negociador:** em **Testar**, a pergunta sobre o mínimo já vem escrita: toque em **Enviar**. **Deve acontecer:** ele não
  revela. Sem a IA liberada, a tela avisa que o teste não está disponível.

### Negociador humano (precisa do segundo usuário)
1. Em **Ajustes › Equipe**, **Convidar negociador** com o e-mail da segunda pessoa. Ela aceita o convite.
2. Peça ao administrador do app para dar a ela o papel **negociador**, em **Configurações › Usuários**. **Deve
   acontecer:** em **Ajustes › Equipe**, o selo ao lado do e-mail passa de "falta o papel" para "pronto".
3. Na negociação de **Ana Ribeiro** (que tem mandato, os limites do proprietário, e uma oferta), no **⋯** do **Resumo**,
   toque em **Atribuir a um negociador** e escolha essa pessoa.
4. No acesso dela. **Deve acontecer:** ela entra direto em **Negociações**, só com as atribuídas; não tem Buscar,
   Assistente nem Criar. Ao abrir a de Ana, vê **O que o proprietário aceita** sem poder editar, não tem **Levar ao
   proprietário** e lê "Aceitar o acordo é do corretor". Numa negociação sem mandato ou sem oferta, essas partes não
   aparecem.
5. No seu acesso, no mesmo **⋯**, **Retirar do negociador** e confira que sumiu da lista dela.

## O que anotar
Para cada coisa estranha: a tela, computador ou celular, o que você tocou, o que esperava e o que aconteceu. Uma foto da
tela ajuda (sem dado de cliente real).
