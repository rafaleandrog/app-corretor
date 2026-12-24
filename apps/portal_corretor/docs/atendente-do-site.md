---
titulo: Atendente do site
descricao: O agente que responde visitantes da sua Página com o que você publicou, passa o contato para você e mostra as conversas em Ajustes › Agentes.
---

# Atendente do site

O **Atendente do site** responde, na hora, quem visita a sua **Página** e a ficha de um imóvel. Ele usa
só o que você publicou e as perguntas e respostas que você escreveu, e, quando o visitante se
interessa, oferece o seu contato. Quem deixa nome e telefone vira cliente seu, como no formulário da
Página.

## Como ligar

A tela dele fica em **Ajustes › Agentes › Atendente do site** (também em `/ajustes?aba=atendente`, que abre
na aba **Ajustes**).

1. Publique a **Página** (o Atendente só funciona com ela no ar).
2. Em **Ajustes › Agentes**, ligue a chave do cartão **Atendente do site**.
3. Pronto: a sua Página e as fichas dos imóveis ganham o botão **Perguntar** no canto de baixo, à
   esquerda.

Desligar a chave tira o botão da Página na hora. Tirar a Página do ar também para o Atendente;
publicada de novo, ele volta sozinho se estiver ligado.

Se o cartão diz **"Publique a Página para ligar."**, a Página está fora do ar (com o
agente aberto, o botão **Abrir a Página** leva até ela). Se diz **"A IA do Atendente ainda não foi liberada nesta instância."**, quem administra a
instância ainda não liberou a IA dele (ver [Para o administrador](#para-o-administrador)).

## O que o visitante vê

- O botão **Perguntar** (o canto direito é do botão fixo de WhatsApp).
- Tocando nele, abre a conversa: no celular, a tela toda; no computador, uma janela no canto. No topo,
  o seu nome e o aviso de que as respostas são automáticas e de que não se deve escrever dados pessoais
  ali.
- A saudação, o campo **Escreva sua pergunta** e **Enviar**. Cada resposta pode trazer até três
  imóveis citados, em mini cartões que abrem a ficha.
- O botão **Quero falar com {seu nome}**, sempre visível. Ele abre um mini formulário (nome, telefone
  e a autorização de contato, com o mesmo texto do formulário da Página). Ele também aparece sozinho
  quando o visitante mostra interesse ou quando o Atendente não sabe responder.
- Na ficha de um imóvel, o Atendente sabe de que imóvel o visitante está falando.
- A conversa fica só na página aberta: recarregar começa outra. Nada é guardado no navegador.
- O aviso de privacidade da Página ganha uma frase dizendo que as perguntas feitas ali ficam guardadas
  para você poder responder.

## De onde ele tira as respostas

Só destas fontes, que você controla:

- os **imóveis publicados na Página** (até os 60 mais recentes): título, tipo, bairro e cidade, preço
  anunciado, condomínio, IPTU, áreas, quartos, suítes, banheiros, vagas, até 15 características e o
  começo da descrição;
- os textos da Página (**Apresentação** e **Sobre mim**) e os **bairros que você atende**;
- as **perguntas e respostas** que você escreveu para ele (até 20) e a **saudação**.

**Nunca entra:** o endereço exato dos imóveis (mesmo quando publicado), dados de proprietários,
comissão, propostas, negociações e o seu mandato (recuo, alvo e a alternativa do vendedor), outros
clientes e conversas, notas internas e imóveis não publicados. Ele nem consegue ler isso: o Atendente
só enxerga o que está publicado na Página.

Ele também é instruído a não combinar nada: sobre desconto, proposta, financiamento aprovado, reserva, visita marcada
ou comissão, responde que quem combina isso é você. Quando não sabe, diz "Essa eu não sei responder com
certeza. Quer deixar seu contato para {seu nome} te responder?". Ele é instruído a nunca pedir CPF, documento, renda
nem dado bancário, e a não falar de desconto, proposta ou comissão. Isso é orientação dada à IA, que o app
não confere palavra por palavra (o app só garante que ela cite imóveis publicados).

## Limites

- **Por dia:** o Atendente responde até **50** perguntas por dia na sua conta (você muda de 1 a 300 em
  **Limite por dia**). Chegou no limite, o visitante lê que as respostas automáticas acabaram por hoje e
  pode deixar o contato. O dia conta no horário
  de Brasília. Perguntas que chegam ao mesmo tempo não passam do limite: a vaga é reservada antes de
  a IA responder e volta se a IA não responder. A conta ainda é aproximada em dois casos: com mais de um
  servidor do app no ar cada um conta por si (eles só se acertam pelo uso que o app publica na Página
  depois de gravar a conversa), e um reinício zera a contagem em memória, que volta pelo uso publicado.
- **Por conversa:** até **8 respostas** (também reservadas antes da IA responder, com as mesmas
  ressalvas de servidores e reinício); depois, "Para continuar, deixe seu contato ou fale no
  WhatsApp.".
- **Por endereço de rede:** até 10 perguntas por minuto vindas do mesmo endereço de rede (contado por servidor do app; quem divide a rede com outros visitantes divide o limite); acima disso, "Muitas perguntas seguidas. Espere um
  minuto.".
- **Tempo:** se a IA não responder em 20 segundos, ou falhar, o visitante lê "Não consegui responder
  agora. Tente de novo em instantes ou deixe seu contato." e essa pergunta não conta no limite.

## Uso e custo

Em **Ajustes › Agentes › Atendente do site**, aba **O que faz**, o cartão **Limite por dia** mostra "Hoje ele
usou 12 de 50" e os **tokens no mês** (a medida de uso da IA). O **custo em reais** aparece como "—": a
plataforma ainda não informa esse valor ao app (pedido ao shell 27).

## Conversas recentes

A aba **Histórico** lista as conversas dos últimos 90 dias, a mais nova primeiro: a
primeira pergunta, o número de respostas, a hora e, quando o visitante deixou o contato, o nome do
cliente e "virou cliente". **Ver mais antigos** traz as anteriores. Sem nenhuma ainda: "Nenhuma conversa ainda.
Quando alguém perguntar na sua Página, aparece aqui.".

Tocar numa conversa abre, logo abaixo, as **falas** na ordem (a pergunta do visitante, a resposta do
Atendente e a marca **Sem resposta nas fontes** quando ele não soube responder). Se o visitante virou
cliente, o botão **Abrir a ficha de {nome}** leva à ficha dele em Clientes. **Fechar** recolhe as falas.

## Saudação, perguntas e Testar

Em Ajustes › Agentes › Atendente do site, aba **Ajustes**:

- **Saudação**: a primeira frase que o visitante vê ao abrir o Atendente (até 200 caracteres). Em
  branco, vale a padrão "Oi! Posso tirar dúvidas sobre os imóveis desta página.".
- **Perguntas respondidas** (até 20): perguntas que você já sabe responder, cada uma com a resposta (até
  600 caracteres). O Atendente usa essas respostas antes de tudo. **Adicionar pergunta** abre um par novo;
  a lixeira tira um. **Salvar** grava a saudação e as perguntas (só fica ligado quando algo mudou); com a
  Página no ar, ela já passa a usar o que você salvou.
- **Testar**: escreva uma pergunta como um visitante e toque em **Testar**. A resposta usa as perguntas
  da tela, mesmo antes de salvar, mostra os imóveis que ela citou e avisa quando o Atendente não achou a
  resposta nas fontes. O teste não grava nada e não conta no limite do dia.

## Quem deixa o contato

O pedido entra como o do formulário da Página: o cliente novo nasce com a origem **Página**, campanha
**Atendente do site**, um negócio na primeira etapa do funil, a linha do tempo "Veio pelo Atendente do
site: {última pergunta}" e a tarefa de responder (com a regra "Cliente novo" ligada). As respostas daquela
conversa que já estavam guardadas quando o pedido é processado passam a ser do cliente, e as que chegam depois
acompanham o cliente. Se o pedido for processado antes de a primeira resposta ser guardada, ou quase ao
mesmo tempo que uma resposta, essa resposta pode ficar sem ligação com o cliente (a conversa continua na
lista de conversas recentes). Se o telefone já é de um cliente seu, nada no cadastro dele muda (como
no formulário) e a conversa fica só citada no pedido.

## O que ainda não tem nesta versão

- Escolher as fontes e mudar as permissões por ação (fixas nesta versão), aprender com as perguntas sem
  resposta, marcar visita, responder pelo WhatsApp ou Instagram e pôr o Atendente em outro site.

## Para o administrador

- **IA:** o app declara o slot **`atendente`** (base `barato`). Em Admin › Instaláveis › Apps ›
  Portal do Corretor › IA, autorize o slot (ou a base `barato`) com a chave da plataforma, ou configure
  uma chave própria do app para ele. Sem isso, o cartão diz que a IA não foi liberada e o visitante não
  vê resposta de IA.
- **Requests por minuto:** o limite de chamadas de IA é **por app** (padrão 10) e soma todos os usos de IA do
  app (o Estúdio, o Negociador, o Atendente e os outros). Para o piloto, suba para pelo menos 60 em Configurações da app ›
  IA › Configurações; estourado, o visitante lê a frase de "não consegui responder agora".
- **Webhook `atendente_site`:** um endereço por conta, gerado quando o corretor liga o Atendente com a
  Página no ar e revogado quando a Página sai do ar. No registro de chamadas da plataforma, a pergunta
  (`mensagem`) e o histórico da conversa (`historico`) **não ficam guardados** (`descartar`); ficam o id
  da conversa e o código do imóvel da ficha.
- **Evento `atendente_respondeu`:** da conta, leva a pergunta e a resposta, os imóveis citados e os
  tokens. Ninguém é inscrito para ser avisado dele. Como a pergunta é texto livre do visitante e todo
  membro da conta lê os eventos dela (inclusive um negociador convidado), ele entra no **risco
  residual** documentado em [Negociação e mandato](negociacao.md), como o `lead_recebido`, até a
  plataforma deixar o webhook gravar na conta (pedido ao shell 16).
- **Tabelas:** `atendente_site` (a saudação, as perguntas e o endereço de entrada; uma linha por conta)
  e `atendente_mensagens` (uma linha por resposta, com os tokens), as duas da conta. A saudação, as
  perguntas e respostas e o limite do dia vão também para a vitrine pública da Página (são texto que o
  corretor escreveu para ser público), junto com o uso do dia.
- **Rotas** (só o corretor da conta ou o administrador do app; nenhuma vira ferramenta do MCP):
  `GET/PUT /agentes/atendente_site/ajustes`, `POST /agentes/atendente_site/testar` (não grava nem conta
  no limite), `GET /agentes/atendente_site/conversas/:conversa`, e as de Agentes (`GET /agentes`,
  `PATCH /agentes/atendente_site` com `ligado` e `limite_dia`, `GET /agentes/atendente_site/historico`).
