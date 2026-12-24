# Roteiro de teste da rodada 5 (para o dono)

A rodada 5 reorganizou as telas do app. Este roteiro diz o que tocar em cada uma e o que deve acontecer. Comece pela
**parte 1** (10 a 15 minutos); a **parte 2** passa por tudo, sem pressa.

## Antes de começar

- **Só vale depois da release.** A instância ainda roda a versão instalada, com as telas antigas. Release é a publicação
  de uma versão nova do app; ela só sai por sua ordem. Depois de publicada e instalada, siga o roteiro.
- Use a **homologação** e uma conta de demonstração. Nada aqui precisa de dado de cliente de verdade.
- Tenha à mão: um computador e um celular, o **link de um anúncio real** de imóvel (de um portal) e uma **planilha CSV**
  pequena (no Excel: "Salvar como" › CSV) com colunas de nome e telefone, usando nomes e telefones inventados.
- **Preparo opcional** (sem ele, o passo diz o que aparece no lugar):
  - **WhatsApp:** conectar o número pelo app (hoje sem conexão, as mensagens abrem no WhatsApp do seu celular);
  - **Instagram:** depende da aprovação do app pela Meta; sem ela, o Estúdio pede para publicar à mão;
  - **Segundo usuário** (para o negociador humano): a instância precisa ter ligada a opção "permite contas
    multi-usuário", e a outra pessoa precisa conseguir entrar.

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
1. **Criar › Novo imóvel**.
2. Cole o endereço do anúncio em **Link do anúncio** e toque em **Preencher**.
3. **Deve acontecer:** a IA preenche o que achar (tipo, bairro, preço, descrição); você confere cada campo. As fotos
   você envia aqui, o app não as copia do anúncio. Se o site não deixar ler, aparece um aviso e você preenche à mão.
4. **Salvar rascunho** (não publique, se for um anúncio de outra pessoa).

### 4. O Assistente sobre uma lista, no celular
1. Abra **Clientes** e toque na **varinha** no alto (Assistente).
2. Pergunte "Quem atendo primeiro?".
3. **Deve acontecer:** a janela sobe por baixo, por cima da lista; a resposta aparece ali e nada é feito sem a sua
   confirmação. Feche no **×**: a lista continua como estava.

### 5. Cadastrar dois clientes seguidos
1. **Criar › Novo cliente**. Preencha nome e telefone inventados e marque **Criar outro em seguida**.
2. **Salvar cliente**, preencha o segundo, desmarque e salve.
3. **Deve acontecer:** depois do primeiro, o formulário volta vazio, sem fechar; os dois aparecem na **Lista**.
4. Tente cadastrar o primeiro telefone de novo: o app avisa que já existe e oferece abrir o cadastro.

### 6. A ficha do cliente
1. Em **Clientes › Lista**, toque num cliente.
2. Passe pelas abas **Visão geral, Atividade, Imóveis, Negócio, Conversa, Dados**.
3. **Deve acontecer:** o **Próximo passo** fica sempre visível; em **Dados › O que procura**, preencha bairro e preço e
   volte a **Imóveis**: aparecem os que combinam. No celular, **Voltar** leva de volta à lista.

### 7. O Negócio com os valores escondidos
1. **Clientes › Negociações**, abra uma negociação.
2. **Deve acontecer:** o **alvo**, o **mínimo aceito** e a **alternativa do vendedor** aparecem como bolinhas
   (••••••); só aparecem quando você toca em **mostrar**. Peça a alguém para olhar a tela antes e depois.
3. Abra uma "Nova contraproposta", aperte o **Voltar do navegador** e depois confirme o formulário.
   **Deve acontecer:** nada é enviado e o aviso diz que você saiu antes de confirmar, sem mostrar valor nenhum.

## Parte 2: o completo

### Cabeçalho (em toda tela)
Lupa (**Buscar** cliente, imóvel ou negociação), varinha (**Assistente**) e **Criar** (Novo cliente, Novo imóvel, Nova
tarefa, Nova visita, Nova proposta, Nova peça). No celular, o que não cabe vai para o menu **⋯**.

### Início
- **Hoje:** toque numa linha de **Para você** e resolva (**Fazer agora**, **Assumir**). A linha some e o contador desce.
  Numa conta nova, aparecem os **Primeiros passos**.
- **Tarefas e agenda:** digite uma tarefa no campo e dê Enter; toque em **Feito** numa atrasada; marque uma **Nova
  visita**.
- **Conversão:** troque 30, 90 dias e 12 meses. Com poucos casos, aparece "poucos casos" no lugar de porcentagem.

### Para você
Pelo **Ver as pendências** do Início: a lista fica à esquerda e a decisão à direita (no celular, uma de cada vez). Em
**Os agentes fizeram hoje**, abra um item e, quando houver **Desfazer**, teste.

### Clientes
- **Lista:** busque por nome ou telefone; use os atalhos (Novos, Sem contato, Quentes, Retorno vencido) e **Filtros**.
- **Funil:** arraste um cliente para outra etapa (no celular, role o quadro para o lado).
- **Negociações:** filtre Em andamento, Aguardando você e Encerradas.
- **Importar clientes** (menu **⋯**): escolha **Planilha ou CSV**, envie o arquivo, confira a prévia, escolha **Pular**,
  **Completar** ou **Substituir** e importe. **Deve acontecer:** o resultado diz quantos entraram, e os importados
  aparecem sem autorização de contato registrada.

### Ficha do cliente
Em **Dados**: **Copiar link** do Portal do Cliente, registre o consentimento e exporte os dados. Em **Negócio**: mude a
etapa, marque uma visita e marque um documento como recebido. Em **Conversa**, sem WhatsApp conectado, o envio abre o
WhatsApp do seu celular e fica registrado.

### Imóveis
A lista tem busca e filtros. Na ficha: **Visão geral, Interessados, Reservado** (só você vê) e **Arquivos**; envie uma
foto, peça **Melhorar com IA** na descrição, veja a **Qualidade do anúncio** e ligue **Aparece na sua Página**. Para
publicar, o imóvel pede a autorização de venda assinada.

### Estúdio
**Nova peça**: escolha o imóvel e o formato, e **Preparar a peça**. Copie a legenda, envie a arte e **Aprovar**. Sem
Instagram conectado, baixe e publique à mão.

### Página
Abas **Conteúdo, Aparência, Números, Endereço**, com a prévia ao lado (no celular, embaixo). Ligue e desligue um bloco,
mude a ordem e confira a prévia. **Abrir a Página** mostra o que o visitante vê. Envie um contato de teste pelo
formulário: ele aparece em Clientes.

### Ajustes
Menu à esquerda (no celular, uma lista que abre cada parte): Seu perfil, Horário de atendimento, Privacidade, Agentes,
Negociador, Equipe, WhatsApp, Instagram e Canva, Avisos, Funil e abordagens. Mude uma coisa, salve, volte e confira que
ficou.
- **Agentes:** abra cada um. Só ligue um agente se a sua conta de IA estiver conectada: o custo é seu.
- **Negociador:** em **Testar**, pergunte o preço mínimo. **Deve acontecer:** ele não revela.

### Negociador humano (precisa do segundo usuário)
1. Em **Ajustes › Equipe**, **Convidar negociador** com o e-mail da segunda pessoa. Ela aceita e entra.
2. Numa negociação sua, no **⋯** do Resumo, **Atribuir a um negociador** e escolha essa pessoa.
3. No acesso dela. **Deve acontecer:** ela entra direto em **Negociações**, só com as atribuídas; vê o mandato sem
   poder editar; não tem **Levar ao proprietário**; lê "Aceitar o acordo é do corretor"; não tem Buscar, Assistente nem
   Criar.
4. No seu acesso, **Retirar do negociador** e confira que sumiu da lista dela.

## O que anotar
Para cada coisa estranha: a tela, computador ou celular, o que você tocou, o que esperava e o que aconteceu. Uma foto da
tela ajuda (sem dado de cliente real).
