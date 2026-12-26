---
titulo: Agentes
descricao: Ajustes › Agentes — os agentes de IA que trabalham com você (Negociador, Meu agente, Atendente do site, Mensageiro e Porteiro), o que cada um vê e faz, o que você delega a cada um, as permissões, o limite diário e o uso, e os agentes como usuários de serviço da sua conta.
---

# Agentes

O passo a passo do **Meu agente** (Claude ou ChatGPT) está em [Conectar seu agente](conectar-seu-agente.md).

Em **Ajustes › Agentes** ficam os agentes de IA que trabalham com você. Você decide o que cada um vê
e faz. Nesta versão os agentes são **modelos prontos**: você liga, desliga e ajusta; não dá para criar um
agente novo.

## A tela

À esquerda fica o menu de Ajustes; a linha de **Agentes** diz quantos estão ligados e quantos chegam em breve. À
direita, de cima para baixo:

- **O resumo do dia** (do Porteiro): **Lidas hoje**, **Resolvidas sem você** e **Passadas a você**; "—" quando o
  app ainda não somou. Logo abaixo, numa linha, quantas negociações esperam a sua decisão, com o atalho
  **Ver nas Negociações**: com alguma esperando, a lista já abre no filtro **Aguardando você** (que traz também as
  negociações que você mesmo conduz); sem nenhuma, abre sem o filtro.
- **Os cinco agentes em cartões** (três por linha; no celular, um embaixo do outro): Porteiro, Mensageiro,
  Negociador, Meu agente e Atendente do site. Cada um traz o que ele faz, em uma frase, o estado e **Abrir**. Os
  do Porteiro, do Mensageiro e do Negociador trazem também a conexão (**Conectado** ou **Sem sinal**; pare em cima
  para ver o último sinal). Só o Negociador e o Atendente do site têm a chave de ligar. O que atrapalha o agente (fora do ar, IA indisponível, Página fora do ar) aparece
  no próprio cartão.
- **O aviso de custo**, sempre visível: "Cada agente roda na sua conta de IA: você conecta e o custo é seu. O que o
  agente lê vai para essa conta. O Negociador recebe o mandato da negociação que você delegou a ele (o mínimo que o
  proprietário aceita, o alvo e a alternativa) para negociar dentro do limite; o Porteiro e o Mensageiro nunca
  recebem esses valores."

**Abrir** troca a tela pela do agente: o nome dele no alto, com o Voltar **Agentes**, e o endereço
`/ajustes?aba=agentes&agente=<agente>`. No alto, o cartão de estado, com a chave de quem tem, e o que ele fez hoje.
Embaixo, só as partes que existem para aquele agente, em abas quando há mais de uma:

- Porteiro: sem chave e sem abas: ele só lê e diz o que fazer. A tela diz o que acontece sempre. Antes do primeiro
  sinal dele, avisa que ele chega com a conexão dos agentes e que, até lá, as entradas são classificadas pela regra
  do app; com a conexão ativa, diz que ele está sempre ligado; se já deu sinal e agora está sem, não diz nenhuma das
  duas coisas, e ficam o selo **Sem sinal** e o último sinal.
- Mensageiro: as permissões; sem chave enquanto a conexão do WhatsApp não chega.
- Negociador: **O que faz** · **Permissões** (com o limite por dia) · **Histórico**.
- Meu agente: **O que faz** · **Conectar** (o endereço, como ativar e a ajuda).
- Atendente do site: **O que faz** (com o limite por dia) · **Ajustes** (saudação, perguntas e teste) · **Histórico** (as conversas).

O que cada parte tem:

- **O que faz:** três listas: o que faz, **O que pode ver** e **Onde nunca entra**. No Negociador, o mínimo, o alvo
  e a BATNA ele lê (da negociação delegada), mas nunca aparecem para o cliente.
- **Permissões:** **O que ele faz sozinho**, uma linha por ação, com "faz sozinho" ou "pergunta antes" e a chave; e
  **Sempre passa por você**, as ações travadas, com o motivo. Travada não se liga de jeito nenhum.
- **Limite por dia:** o número, com **Salvar o limite**, quanto ele usou hoje, os tokens do mês e o custo em reais.
- **Histórico:** as últimas ações, com o cliente e a hora; **Ver mais antigos** traz as anteriores.

A chave e as permissões gravam na hora. Se a gravação falhar, a chave volta ao que estava e a tela avisa.

Se outra pessoa mudar os mesmos ajustes ao mesmo tempo, a tela avisa "Alguém mudou estes ajustes agora.
Recarregamos para você." e mostra o que está gravado, inclusive no campo do limite.

## Os agentes

| Agente | Estado | O que pode ver | Onde nunca entra |
|---|---|---|---|
| **Negociador** | Ligado ou desligado | O mandato da negociação, as propostas daquela negociação, a ficha do imóvel e suas respostas para objeções | Seu mínimo, seu alvo e a BATNA aparecendo para o cliente, na Página ou no Portal (o Negociador os lê só da negociação delegada, para negociar dentro do limite); dados de outros clientes; qualquer coisa de outra conta |
| **Meu agente** | Ativação assistida | Clientes, negócios e atividades; imóveis; funil, busca e números do Início; peças do Estúdio, sua Página, envios e conversas | Mandato, recuo, alvo e BATNA das negociações; conta a que você não tem acesso (quem atende várias contas: o agente alcança todas elas) |
| **Atendente do site** | Ligado ou desligado | Imóveis publicados na Página, textos da Página (Apresentação e Sobre mim), bairros que você atende e suas perguntas e respostas | Endereço exato dos imóveis, dados de proprietários, comissão, propostas, negociações e o seu mandato, outros clientes e conversas, notas internas, imóveis não publicados |
| **Mensageiro** | Em breve | — | — |

## Negociador

Conduz a negociação de preço pelo portal do cliente, dentro do mandato que você define: sugere
contraproposta, responde objeções e passa a negociação a você quando chega num limite. Os ajustes dele
(quando entra, estilo, instruções, respostas a objeções) continuam em **Configurar o Negociador**, e os
valores de cada negociação continuam no mandato — ver [Negociação e mandato](negociacao.md). A tela
Agentes nunca mostra valores de mandato.

Sem IA na instância, o cartão avisa: "IA indisponível nesta instância: o Negociador fica parado e as
negociações seguem com você."

## Negociador: permissões

| Ação | Opções |
|---|---|
| Responder contraproposta | **Pergunta antes** (padrão) ou **faz sozinho** |
| Fazer ou aceitar proposta | Sempre passa por você (travada) |
| Aceitar o acordo | Sempre passa por você (travada) |
| Enviar abaixo do seu recuo | Nunca (travada) |

A mesma permissão aparece em **Ajustes › Negociador**, na aba **Quando entra**.

"Responder contraproposta" é o **padrão dos mandatos novos**: o primeiro mandato de uma negociação começa
com a autonomia que você escolheu aqui. "Faz sozinho" continua pedindo a autorização do proprietário no
mandato; sem ela, o mandato fica em "Pergunta antes". Mandatos que já existem não mudam, e em cada
mandato você ainda escolhe **Só sugere**, **Pergunta antes** ou **Faz sozinho**.

## Negociador: limite diário e uso

O **limite diário** é quantas respostas o Negociador dá por dia na sua conta, de 1 a 1.000 (padrão 300).
Uma resposta é cada vez que ele consulta a IA. O dia vai de 0h a 0h no horário de Brasília. No limite,
ele não consulta a IA: a negociação passa a você e aparece em **Para você**, no Início, com "O
Negociador passou a você: chegou ao limite diário de respostas". Se você pedir uma sugestão nesse
momento, a resposta é "O Negociador chegou ao limite de N respostas hoje. Aumente o limite em Ajustes ›
Agentes ou siga você."

**Uso:** "Hoje ele usou 4 de 300" e os **tokens no mês** (o que entrou e o que saiu da IA, desde o dia
1, no horário de Brasília). O app soma os tokens de até 20.000 execuções no mês; acima disso não soma e
mostra "tokens no mês: não somados", em vez de um número parcial. O **custo em reais** aparece como
"—": a plataforma ainda não informa ao app quanto custa cada consulta à IA.

**Histórico:** "Sugeriu contraproposta", "Passou a você: limite do mandato", "Passou a você: limite
diário", "Bloqueado pela validação: …", "Enviou contraproposta sozinho" e as suas decisões sobre as
sugestões. Sem valores em reais e sem o texto da IA.

## Meu agente

O seu Claude ou ChatGPT consulta e atualiza o app por você. **Ele não tem interruptor nem limite
aqui**, de propósito: o app não consegue saber se um pedido veio desta tela ou do seu agente, então um
botão de liga/desliga seria enfeite. Quem controla o seu agente é o acesso que a equipe da plataforma
emite: só leitura, a menos que você peça outro. Para cortar o acesso, peça à equipe da plataforma que
revogue o seu. O passo a passo de conexão está em [Conectar seu agente](conectar-seu-agente.md), e a
tela traz o mesmo roteiro.

## Atendente do site

Responde visitantes da sua Página com o que você publicou e passa o contato para você. Liga só com a
Página no ar. As permissões são fixas: **Responder visitantes** (faz sozinho), **Criar cliente** (só
quando o visitante deixa o contato) e **Combinar preço, visita ou reserva** (nunca: passa para você). O
**Limite por dia** mostra as respostas de hoje contra o limite (padrão 50, de 1 a 300) e os tokens
do mês; o **Histórico** são as conversas. Tudo sobre ele em [Atendente do site](atendente-do-site.md).

## Mensageiro

O **Mensageiro** vai atender pelo seu WhatsApp e chega com a conexão do WhatsApp. Até lá,
abrir o cartão mostra o que ele poderá fazer sozinho; o que você liberar já fica gravado.

### Cadastro por conversa colada

O Mensageiro também monta o cadastro de um cliente a partir de uma conversa que você cola em **Colar uma
conversa**, no **⋯** de Clientes (detalhe em [Clientes e agenda](clientes-e-agenda.md), "Colar uma conversa"). A
entrada nasce pelo app, com canal `app`, você como remetente e o verbo `cadastrar`, já classificada por regra: não passa pelo
Porteiro. Aqui o `cadastrar` **nunca** executa sozinho, mesmo que você tenha delegado o verbo: vira o
cadastro sugerido, à espera da sua confirmação, e só então o app grava o contato (telefone repetido junta,
origem gravada, aviso de LGPD). Com o Mensageiro desligado, o app responde na hora que o cadastro automático
não está disponível. O cadastro sugerido não aparece em Para você: ele espera na tela do cadastro.

## O que cada agente faz sozinho (delegação)

**Quem aprova é você.** Você pode **delegar** ao agente, ação por ação, o que ele faz sem perguntar, e
voltar atrás quando quiser: desligada, a ação vai para **Para você**, com o motivo, e você decide (ao
responder, perguntar ou retomar, o Mensageiro deixa no cartão o texto que preparou, para você ver e enviar; só
o texto que cita dado sigiloso do vendedor é descartado); ligada, ele faz, e a ação aparece em **Os agentes fizeram hoje** (com
Desfazer quando houver). **Ao instalar, nada está
delegado**: você liga o que quiser. Desligar vale já na ação seguinte. As chaves
ficam em **Permissões**, no agente aberto.

| Agente | Ações que você pode delegar | Sempre com você (cadeado) |
|---|---|---|
| **Mensageiro** | Responder clientes · Fazer perguntas de perfil · Cadastrar imóvel em rascunho · Atualizar o cadastro (próximo passo, perfil de busca e etiquetas) · Marcar visita (continua nascendo "a confirmar") · Mandar imóvel, seleção ou link do Portal · Retomar cliente frio | Combinar preço · Dar desconto · Reservar o imóvel · Combinar comissão · Aprovar peça do Estúdio |
| **Negociador** | Responder contraproposta, **só** com mandato vigente e a autorização do proprietário | Fazer ou aceitar proposta · Aceitar o acordo · Enviar abaixo do seu recuo |
| **Porteiro** | — (ele só classifica o que chega; não age e não tem liga e desliga) | — |

O que o app faz sem escolha a fazer — **lembrar, avisar, registrar e
ignorar** (spam, duplicado), e cadastrar o cliente que chega pelo formulário — não entra na lista: não há o
que ligar. Pesquisar, avaliar e resumir, que o Mensageiro pode pedir num plano, o app ainda não faz: vão a
Para você com o conteúdo que ele trouxe, nunca como feitos.

**Ignorar nunca vale para cliente com negócio aberto** (negócio sem ganho nem perda, não removido, da sua
conta): quando um agente propõe ignorar uma entrada desse cliente, o app a grava como **registrar**, e ela
fica no histórico do cliente em vez de sumir.

Mesmo com a ação delegada, o agente **para e passa a você** quando:

- o assunto é jurídico, de documento ou em tom agressivo (sempre, em qualquer agente);
- fala de preço, desconto ou comissão, em qualquer ação que não seja a do Negociador: só o Negociador fala
  de preço, e só dentro do mandato e das travas dele (ver a última regra);
- o Porteiro não teve certeza do que era (certeza baixa: vale para qualquer ação, até as automáticas); com
  certeza média (ou sem Porteiro), nada que fale com o cliente (responder, mandar, retomar) sai sem você;
- o Mensageiro quer **responder, fazer perguntas de perfil, marcar visita, mandar imóvel ou retomar** um
  cliente com **negociação em andamento** (não encerrada): ali quem conduz é o Negociador ou você. Cadastrar e
  atualizar o cadastro continuam. O app descobre a negociação pelo próprio registro: a negociação citada, o
  negócio ou o cliente (contato) do registro ou de quem escreveu; negociação de outra conta não conta. Se a
  negociação citada já foi encerrada, o app procura outra em andamento do mesmo cliente (também pelo cliente
  e pelo negócio daquela negociação) e, achando, vale esta mesma regra;
- o registro, proposto pelo Mensageiro ou pelo Negociador, cita uma negociação **já encerrada** e o cliente
  não tem outra em andamento: nenhuma ação dele sai sozinha, nem as automáticas (os registros do próprio app
  e das rotinas não passam por esta checagem); vai para você com o motivo "A negociação citada já foi encerrada e este
  cliente não tem outra em andamento";
- quem escreveu é **visitante** (ou um papel que o app não reconhece): ao visitante quem responde é o
  Atendente do site, e o agente só pesquisa e, se o visitante deixou o contato, cadastra; o resto vai para
  você;
- a ação não é daquele agente ou você não a delegou;
- é negociação e falta alguma coisa: não há negociação desta conta, o Negociador não disse o que faria, o app
  não recebeu a mensagem que o cliente mandou nesta entrada (sem ela não dá para conferir se ele pediu uma
  pessoa ou fechou o acordo), ele mesmo passou o caso a você (ou um gatilho de passagem do mandato mandou:
  cliente pedindo uma pessoa, aceitando ou fechando), o movimento não é uma contraproposta com valor (o
  Negociador só envia sozinho a contraproposta com valor; resposta em texto, como contornar objeção ou pedir
  informação, passa por você), a negociação está com você, com
  o negociador da equipe, pausada, aguardando o proprietário ou encerrada, não há mandato vigente, o mandato
  não está em "Faz sozinho" com a autorização do proprietário, ou o movimento não passou nas travas do
  mandato (piso, passo máximo, rodadas, concessões, sigilo, validade e canal; o cartão diz quais).
  Aceitar o acordo e ficar abaixo do recuo **nunca** saem sozinhos.

Lembrar, avisar, registrar e os outros automáticos não dependem de delegação e seguem valendo para o
visitante e na negociação em andamento. Eles só param pelas duas primeiras regras acima (assunto sensível,
inclusive preço, desconto e comissão) e quando o Porteiro não teve certeza.

"Responder contraproposta" é o mesmo ajuste de **Enviar contraproposta dentro do mandato** (Faz sozinho =
delegada): mudar um muda o outro.

## Onde ficaram Negociador e Mensageiro

No menu de Ajustes, o grupo **Agentes** tem **Agentes**, **Negociador** e **Equipe**. O **Mensageiro** é um
dos cartões de Agentes; `/ajustes/mensageiro` e `/ajustes?aba=mensageiro` abrem direto nele, com o menu marcando
**Agentes** e o Voltar **Agentes**.

## Os agentes como usuários de serviço

O **Porteiro**, o **Mensageiro** e o **Negociador** são agentes da sua conta que rodam **fora do app**, na sua
própria conta de IA. Cada um é um usuário de serviço da sua conta, com o seu token e um papel só dele no app:
`porteiro`, `mensageiro` e `negociador_ia`. O app só lhes oferece as conexões: cada um lê o que é dele e
devolve o resultado, e o app confere tudo antes de agir. Ligar um agente (criar o usuário de serviço e o
token) ainda é feito pela equipe da plataforma; o roteiro está em
[Conectar seu agente](conectar-seu-agente.md#porteiro-mensageiro-e-negociador).

- **Porteiro:** lê cada entrada que chega (o texto que a pessoa escreveu e só o nome do imóvel citado) e diz o
  que ela é e o que fazer com ela. Não responde ninguém e não lê a ficha, o mandato, a comissão nem outras
  conversas. O texto da entrada que cita o recuo, o alvo ou a BATNA de uma negociação do cliente chega retido:
  no lugar dele vai só um aviso. O app corrige o destino pelas regras: preço vai ao Negociador só quando ele conduz a negociação
  daquele cliente; jurídico, documento, tom agressivo, pedido de falar com uma pessoa e certeza baixa vêm a
  você; registrar, lembrar, avisar e ignorar o app faz sozinho.
- **Mensageiro:** lê o que o Porteiro passou a ele, a ficha **daquele** cliente (sem as suas notas, o telefone
  e o e-mail), a conversa dele e os imóveis publicados na sua Página, e prepara a resposta. Só sai sozinho o
  que você delegou (seção sobre delegação, acima) e é seguro: a resposta sem valor em reais nem percentual,
  com o Porteiro e ele concordando e com certeza alta. O resto vem a Para você com o texto pronto. Ele nunca
  lê o mandato, a comissão nem outros clientes, e não responde quando há negociação em andamento com o
  cliente. Da conversa ele lê só as últimas 30 mensagens que o cliente de fato viu ou mandou (portal e
  WhatsApp; sem avisos internos, links do Portal, mensagens do sistema nem envios que falharam). A mensagem
  que cita o recuo, o alvo ou a BATNA de uma negociação do cliente chega retida: no lugar do texto vai só um
  aviso. O mesmo vale para a entrada que ele lê e para o resumo que o Porteiro deixou no envelope.
- **Negociador:** lê só as negociações abertas que **a IA conduz**, fora de **pausada** e de **aguardando o
  proprietário** (nessas duas, e nas encerradas, a negociação responde "não encontrada"), com o mandato marcado como sigiloso, e
  propõe o movimento. **Ele só envia sozinho a contraproposta com valor**, pelo Portal do cliente, quando
  tudo isto vale: você delegou a ele **Negociar** (Ajustes › Agentes), o mandato está vigente em "Faz sozinho"
  com a autorização do proprietário, e o movimento passou nas **7 garantias** do mandato (piso, passo, rodadas,
  concessões, sigilo, validade e canal), as mesmas do Negociador do app, conferidas pelo mesmo código. Ao
  cliente sai só o texto que o app monta (valor, item do mandato e validade), nunca o texto do agente. Qualquer
  outra coisa (abaixo do limite combinado com o proprietário, garantia que não passou, pedido de passagem,
  proposta nova que chegou depois do pedido) vem a Para você com o motivo, sem citar recuo, alvo nem BATNA. Ele
  nunca aceita o acordo, nunca envia abaixo do recuo e nunca muda o mandato: o aceite final é sempre seu.

**Um Negociador por vez.** Com o Negociador conectado à sua conta (ativo: deu sinal nas últimas 24 horas e não
está fora do ar), a fala de preço e a oferta do cliente numa negociação conduzida pela IA vão para ele, e o
Negociador do app não age na sua conta (Pedir sugestão responde que o Negociador conectado conduz). Sem ele
conectado, ou com ele fora do ar, vale o Negociador do app, como antes, se estiver ligado. O aceite do cliente
pelo Portal vem sempre a você. Cada movimento dele fica no registro do Negociador da negociação.

O que eles devolvem fora do formato combinado é recusado e a entrada fica onde estava; o mesmo resultado
enviado duas vezes não gera duas ações. Nenhum número de cliente nem conta vem deles: o app lê tudo do banco. Os valores que o
Negociador traz são o da contraproposta e a estimativa do teto do comprador (opcional). O app confere a
contraproposta contra o mandato antes de qualquer coisa. Do movimento fica guardado o que o cartão mostra, sem
o teto estimado: dele só se guarda a impressão, para reconhecer o reenvio. Um agente de outra conta nunca alcança nada da sua ("não encontrado").

## Agente parado e limite do dia

Os agentes rodam fora do app e podem cair ou atrasar. **Nada fica parado por isso, e nada que fale com o
cliente sai sozinho quando um agente cai.**

- **Quem espera o Porteiro:** com o Porteiro conectado (ele deu sinal nas últimas 24 horas e não está fora do
  ar), a entrada de fora que a regra do app traria a você espera a classificação dele. A que o app já resolveu
  sozinho (cadastrar o cliente novo, registrar, lembrar) não espera, e a fala de preço continua com a regra e
  o Negociador de hoje. Sem o Porteiro conectado, tudo segue como antes: a regra decide na hora.
- **10 minutos:** se o agente da vez (o Porteiro, ou o Mensageiro ou o Negociador a quem a entrada foi
  passada) não responde em 10 minutos, o app aplica a **regra por código**: a entrada vem a você em Para você,
  com "O Porteiro não respondeu em 10 minutos (fora do ar): …" em "Por que parou", e a trilha mostra
  "classificado por regra". O agente que responder depois encontra a entrada já tratada: nada é feito em dobro.
- **Sem lembrete:** se o app não conseguiu agendar o prazo de 10 minutos, a entrada vem a você na hora, com
  "O Porteiro não foi acionado com prazo (lembrete não agendado): …" em "Por que parou"; isso não conta como
  queda do agente.
- **Fora do ar:** quando o prazo de 10 minutos vence com a entrada ainda esperando, o agente passa a constar
  como fora do ar e você recebe **um aviso por queda** (não um por entrada). Só a queda do **Porteiro** muda
  o que vem depois: enquanto ele está fora, as entradas novas de fora não esperam a classificação dele e vão
  direto à regra. Uma entrada já passada ao Mensageiro ou ao Negociador espera os 10 minutos dele mesmo que
  ele conste como fora do ar. Quando o agente volta a chamar o app, a queda se fecha.
- **Limite do dia:** cada agente tem um limite de respostas por dia: Porteiro 1.000, Mensageiro 300 e
  Negociador 300 (o Negociador usa o mesmo limite que você ajusta para ele). Ao bater, o que passar vem a você
  ("O Porteiro atingiu o limite do dia (1.000): esta entrada veio a você."). A contagem recomeça à meia-noite,
  no fuso da sua conta.
- **Resumo do dia:** por agente, quantas entradas ele leu, quantas resolveu sem você, quantas vieram a você e
  quanto tempo ficou fora do ar ("O Porteiro esteve fora das 9h às 11h.").

## Para você e fizeram hoje

Toda entrada que chega ao app vira um **registro** (o "envelope"): o pedido do formulário da página, a
mensagem, o pedido de remarcar, a oferta e a pendência feita pelo portal, a reação à seleção, o primeiro
clique num link que você mandou, o lembrete de visita e as tarefas das regras prontas e das rotinas do dia.
O registro diz **o que deve ser feito** (o verbo: responder, cadastrar, lembrar, avisar, registrar,
negociar, combinar visita) e quem fez. O que o app já fazia — cadastrar o cliente, criar a tarefa, avisar
você — continua igual; o registro é a mais.

Hoje quem decide o verbo é uma **regra fixa do app** ("classificado por regra"), e quem age é o próprio app.
O app já está pronto para receber o **Porteiro**, o **Mensageiro** e o **Negociador** como agentes da sua
conta (a seção [Os agentes como usuários de serviço](#os-agentes-como-usuarios-de-servico), acima): quando
eles estiverem conectados, o Porteiro classifica a entrada, o Mensageiro prepara a resposta e o Negociador
propõe o movimento, no mesmo registro e com a mesma regra de delegação (a seção sobre delegação, acima).
Enquanto não estiverem conectados, nada muda: vale a regra fixa do app.

**Para você** são as decisões que esperam você, cada uma com o resumo, o **porquê de ter parado** e a
**trilha** (por exemplo, "Fernanda (portal) → classificado por regra → você"). Ficam em Para você:

- mensagem do cliente pelo portal (o registro em si não manda nada ao cliente);
- fala de preço, desconto ou comissão, e assunto jurídico, de documento ou em tom agressivo: o registro
  das regras fixas do app não os executa sozinho. (Um Negociador com a negociação delegada pode agir em preço,
  mas só nas condições da seção de delegação, acima, com mandato e travas; jurídico, documento e tom agressivo
  ele nunca executa.)
- oferta e aceite pelo portal (o aceite final é sempre seu);
- pedido de visita ("quero visitar" e "remarcar": só você confirma o horário).

O registro não muda o que o Negociador faz: se ele está ligado e conduz a negociação, continua como antes,
respondendo à mensagem ou à oferta do cliente dentro do mandato que você deu; a decisão em Para você fica ao
lado, para você acompanhar, e o aceite final continua sendo seu.

Em cada decisão você pode **Eu assumo a conversa** (você assume), **Ligar** (quando o cliente tem telefone) ou
**Descartar**. O botão principal é a ação pronta: **Responder** (ou **Perguntar** ou **Retomar**, conforme o
assunto) quando o Mensageiro deixou o texto; senão, **Abrir a negociação**, **Combinar a visita** ou **Abrir o
cliente**. Ao enviar, o texto vai (como está ou com a sua mudança) ao cliente pelo Portal, em seu nome; a
decisão e a mensagem valem juntas (ou as duas, ou nenhuma), e um texto igual ao que acabou de ser enviado nessa
conversa (nos últimos 2 minutos) é recusado. A contraproposta do Negociador ainda
não sai por aqui: você lê o que ele propôs e responde pela negociação.
A ordem é pela urgência e depois pelo prazo. O Início traz as mesmas decisões na lista **Para você**, pela
mesma urgência e prazo; uma decisão pode subir quando a linha junta um item mais urgente do mesmo assunto. Também
traz o cartão **Seus agentes hoje** com **Ver e desfazer**.
Se o Início demorar ou não responder, Para você mostra as decisões assim mesmo: na última ordem lida ou, se ainda
não leu nenhuma, só pela urgência e pelo prazo, avisando que no Início a ordem pode ser outra.

### A tela Para você

Para você não fica no menu: abre pelo Início (tocando numa decisão ou em **Ver e desfazer**) e pela
notificação de entrada nova, que já abre a entrada dela: a decisão, se ainda espera você; se não, como ela está
agora (já feita ou decidida, ainda sendo lida ou preparada por um agente, ou não concluída), ou o aviso de que não
está mais aqui. No alto ficam **Início** para voltar, o título
e a frase de estado ("4 esperam sua decisão. Os agentes resolveram 11 sozinhos hoje."; o que foi desfeito não
conta). No computador, as duas listas ficam à esquerda e o item escolhido, à direita. No celular a tela é só as
listas: tocar num item abre a página dele, e **Para você**, no alto, devolve a lista onde você estava. Enviada
ou descartada a decisão, a lista volta sozinha, e o Voltar seguinte sai de Para você; **Eu assumo a conversa** abre a
ficha do cliente.

- **Esperam sua decisão · N**: uma linha por decisão, com o agente, o título, o resumo e o prazo ("vence hoje,
  18h", "atrasado"). A ordem é a mesma da lista **Para você** do Início, salvo quando o Início não responde (acima).
- **A decisão aberta**: a etiqueta de quem passou (Negociador, Mensageiro, Porteiro ou App), "sugere", o assunto
  ("decidir preço", "responder"), o prazo, o título, o resumo, a sugestão (o texto pronto ou o valor da
  contraproposta) e **Parou porque: …**. Os botões: a ação pronta (**Responder**, quando o Mensageiro deixou o
  texto: abre o texto para você ver, mudar e enviar, e se chama **Perguntar** quando o assunto é perguntar o perfil
  ou **Retomar** quando é retomar um cliente frio; **Abrir a negociação**, quando quem passou foi o Negociador;
  **Abrir o cliente** ou **Combinar a visita** nos outros casos), **Eu assumo a conversa** (a decisão fica com
  você e a conversa do cliente abre na ficha) e, no menu **…**, **Ligar** (abre o cliente, quando ele tem
  telefone) e **Descartar** (pede confirmação; nada vai ao cliente). O cartão nunca mostra o ponto de recuo, o
  alvo nem a BATNA de uma negociação.
- **Como chegou até você** (abaixo da decisão): a trilha, do cliente ao agente e a você, com o que cada um fez,
  quem e a hora. Passo sem hora guardada aparece sem hora.
- **Os agentes fizeram hoje · N**: quem fez (um agente ou o App, quando foi uma regra do próprio app), o que fez, a hora e "dá para desfazer"
  quando dá. O item aberto também diz o que foi feito ("lembrou", "cadastrou"). Aparecem as 3 mais recentes e **Ver os N** mostra as outras (até as
  100 mais recentes do dia;
  passando disso, a tela avisa quantas mostra). Tocar numa delas abre o que foi feito, com o botão **Desfazer** e
  até quando ele vale (cadastrar e lembrar), sempre com confirmação. **Respondeu** e **negociou** nunca têm
  Desfazer. Em **enviou**, aparece "Revogar link: ainda não disponível": revogar o link por aqui ainda não existe.

**Os agentes fizeram hoje** mostra o que o app (ou, quando se conectarem, um agente com a ação delegada) fez
sozinho desde a meia-noite (no seu fuso): cliente novo cadastrado, lembretes, avisos, registros. Onde é
seguro, há **Desfazer**:

| O que foi feito | O Desfazer | Até quando |
|---|---|---|
| Cadastrar o cliente da página | remove (vai para a lixeira) o cliente, o negócio e a tarefa, **só se ninguém mexeu** depois: com o cadastro editado, outro pedido, mensagem, atividade, seleção ou portal, o Desfazer recusa e diz por quê | 24 horas |
| Lembrete (tarefa de uma regra pronta ou do pedido de quem já é cliente) | cancela a tarefa, se ela ainda está pendente e ninguém a mudou | até o horário do lembrete (no mínimo 24 horas) |
| Registro na linha do tempo, aviso, temperatura, lembrete de visita já enviado | **sem Desfazer**: o cartão mostra "feita às 14:02" | — |
| Responder e negociar | **nunca** se desfazem (a mensagem já saiu) | — |

**Cliente removido:** o que era dele sai de Para você e de "fizeram hoje", e das contagens do Início; as decisões que
esperavam são encerradas junto com a remoção. Só o cadastro desfeito continua em "fizeram hoje", como registro do Desfazer.

O que você mesmo decidiu em Para você não aparece em "fizeram hoje" e não tem Desfazer: o que separa uma
ação feita por delegação de uma decidida por você é o registro da decisão no cartão (só a sua decisão o tem).

Depois de **12 meses**, a rotina do dia apaga os textos do registro (título, resumo, sugestão, porquê de
ter parado e efeito). O resto fica: o verbo, o estado, as datas e as referências por número (o cliente, a
negociação, de onde veio a entrada e a origem), sem texto.

O registro **nunca** guarda o texto que o cliente escreveu (só aponta para a mensagem ou a linha do tempo
de onde veio) nem o ponto de recuo, o alvo ou a BATNA de uma negociação.

## Para o administrador

- As preferências ficam na tabela `agentes_conta`, uma linha por conta e agente, criada na primeira vez
  que o corretor salva. O "ligado" do Negociador continua em `config_negociador`; o do Atendente do site
  é o de `agentes_conta` (o slot de IA e o webhook dele: [Atendente do site](atendente-do-site.md#para-o-administrador)).
- Abre esta tela (e as rotas de Ajustes › Agentes, `GET /agentes` e `PATCH /agentes/:modelo`) quem tem o papel
  `corretor` ou o nível admin do app, que vale por todos os papéis; o negociador humano e os outros papéis
  recebem 403 `SEM_PAPEL`, e sem conta resolvida a resposta é 409 `SEM_CONTA`. As rotas das personas
  (`/agentes/porteiro/...`, `/agentes/mensageiro/...`, `/agentes/negociador/...`, `/agentes/envelopes/...`,
  `/agentes/imoveis`, `/agentes/negociacoes/...`) são o contrário: só o papel da persona (`porteiro`,
  `mensageiro` ou `negociador_ia`) passa; `corretor` e admin do app recebem 403 `SEM_PAPEL`.
- As rotas de Ajustes › Agentes não viram ferramentas do agente pelo MCP: o sigilo do Negociador fica fora
  dele. As das personas viram (categoria `agentes`), cada uma só com o token da sua persona.
- **Para você e fizeram hoje** moram na tabela `acoes_agente` (segregada por conta, restrita), uma linha
  por entrada, com a chave de idempotência única (`evento + id`, ou `rotina + regra + alvo + dia`): o mesmo
  evento entregue de novo, ou a rotina rodada duas vezes no dia, não gera um segundo registro. Cada registro
  novo publica `entrada_recebida` (só o número do registro).
- Rotas (todas só do corretor e **fora do MCP**: o Meu agente não aprova nem desfaz):
  - `GET /para-voce` → `decisoes` (`total`, a contagem real, e `itens`, até 200, na ordem urgência e prazo;
    cada item com `id`, `agente`, `verbo`, `titulo`, `resumo`, `sugestao` {`texto`, `valor_c`},
    `por_que_parou`, `trilha`, `urgencia`, `prazo_ate`, `acoes` e `refs`), `fizeram_hoje` (até 100, cada um com
    `desfazer` {`tipo`: `desfazer`, `revogar_link` ou nulo, `ate`; nulo traz `texto`}), `fizeram_hoje_total` e
    `resolvidas_hoje` (as de hoje sem as desfeitas, também sem o teto de 100: é o número da frase do cabeçalho).
    `agente` é `app`, `rotina`, `porteiro`, `mensageiro` ou `negociador`. `sugestao.texto` traz o texto que o
    Mensageiro preparou (ou a mensagem do movimento do Negociador, sem nada do mandato), `sugestao.valor_c` o
    valor da contraproposta e, quando o Porteiro e o Mensageiro leram a entrada de jeitos diferentes,
    `sugestao.opcoes` traz as duas leituras (`[{ quem, tipo_acao }]`). `ver_e_enviar` entra em `acoes` só para
    a resposta do Mensageiro (responder, perguntar ou retomar) de cliente identificado. A `trilha` ganha os
    passos dos agentes, no mesmo formato: `{ "quem": "porteiro", "texto": "classificou responder · certeza
    alta" }`, `{ "quem": "mensageiro", "texto": "preparou a resposta" }` (ou "respondeu ao cliente", quando
    saiu sozinho; "discordou: era agendar", na discordância) e `{ "quem": "negociador", "texto": "preparou um
    movimento" }`. Ação executada por delegação entra em `fizeram_hoje` sem `decisao`, e seu
    `desfazer` segue o verbo e o `efeito` gravado (cadastrar, lembrar, `revogar_link` em enviar; responder e negociar não).
    A `trilha` só vem nas ações que esperam você. Nela, `em` (data e hora) aparece no passo da chegada (cliente
    ou rotina) e, quando a regra trouxe a entrada a você na hora, nos passos da regra e "você". Os dois saem sem
    `em` quando a entrada passou por um agente (inclusive o movimento do Negociador) ou chegou a você depois, por
    agente parado, lembrete não agendado ou limite do dia. Os passos dos agentes também não trazem `em`.
  - `GET /para-voce/:id` → uma ação da conta, no mesmo cartão da lista: a que espera você vem como um item
    de `decisoes.itens`; as outras, como um item de `fizeram_hoje`. Sem o efeito e sem o texto da entrada. A que você já decidiu vem sem Desfazer, com a hora da decisão no texto ("feita às 14:02" ou "descartada às 14:02").
    De outra conta, ou inexistente: 404. É o endereço do evento `entrada_recebida` (`para-voce/{acao_id}`).
  - `POST /para-voce/:id/decidir` com `{ "decisao": "assumir" | "descartar" | "enviar", "texto"? }` →
    `{ "estado": "executada" }` (assumir) ou `{ "estado": "recusada" }` (descartar). Decidida antes: 409.
    `enviar` manda `texto` (ou, sem ele, o texto pronto) pelo Portal ao cliente, como mensagem sua, e responde
    `{ "estado": "executada" }`; sem texto pronto do Mensageiro (inclusive no movimento do Negociador): 409
    `SEM_SUGESTAO`. A decisão e a mensagem são gravadas juntas, numa transação: se a gravação da mensagem falhar,
    nada é gravado e a decisão continua esperando você. Uma exceção: se só a sincronia da mensagem com o
    Portal do cliente falhar, sem erro de banco, a falha fica no log do app e a mensagem e a decisão
    continuam gravadas. Texto idêntico a uma mensagem já enviada nessa conversa nos
    últimos 2 minutos é recusado: 409 `MENSAGEM_REPETIDA`, e a decisão continua esperando.
  - `POST /para-voce/:id/desfazer` → `{ "estado": "desfeita" }`; sem Desfazer, fora do prazo ou com alguém
    tendo mexido depois: 409 com `motivo` em frase.
  - `GET /inicio` traz `decisoes_pendentes` e `agentes_fizeram_hoje` (a contagem de "fizeram hoje"; cada um
    nulo se a contagem falhar).
- Registro de outra conta responde "não encontrado". O negociador humano não lê Para você.
- **Os agentes como usuários de serviço (B11):** roles externos de escrita `porteiro`, `mensageiro` e
  `negociador_ia` (o `negociador` sem `_ia` continua sendo a pessoa). As rotas ficam em
  `backend/agentes-servico.ts`, cada uma só com o role da persona (o admin do app não vale por persona; o
  corretor, o negociador humano e os outros papéis recebem 403 `SEM_PAPEL`), e viram ferramentas MCP na
  categoria `agentes`, uma subcategoria por persona. O contrato de cada rota está em
  [Conectar seu agente](conectar-seu-agente.md#porteiro-mensageiro-e-negociador).
  - O envelope passa por `a_classificar` (espera o Porteiro) e `a_planejar` (espera o Mensageiro ou o
    Negociador, conforme `destino`). A classificação guarda em `classificado_por` `{ nivel: "porteiro",
    usuario_id, tipo_acao, certeza, porteiro: {...} }`; o plano do Mensageiro, em `sugestao` (`texto`,
    `plano`, `opcoes` na discordância, `instrucao_negociador` na passagem ao Negociador); o movimento do
    Negociador, em `sugestao.movimento` (sem a estimativa do teto do comprador). Os passos 2 e 3 de um plano
    viram registros irmãos, com a chave `<chave do envelope>:passo:<n>`.
  - A resposta que sai sozinha é gravada como mensagem do agente (`autor_tipo` = `agente`) na conversa do
    Portal do cliente **na mesma transação** do registro: ou as duas coisas existem, ou nenhuma. Qualquer
    falha ao gravar a mensagem desfaz o plano inteiro: nada é gravado, o envelope continua a planejar e a rota
    responde 503 `ENVIO_FALHOU`, para o agente reenviar o plano. A exceção é a sincronia da mensagem com o
    Portal do cliente (`tentarPortal`): quando ela falha sem lançar erro, só fica no log do app, e a mensagem e o
    plano continuam gravados.
  - **Sigilo do mandato:** a garantia que vale é a estrutural. O Porteiro e o Mensageiro nunca recebem recuo,
    alvo ou BATNA como dado. A retenção do texto livre que repete um valor do mandato é defesa em profundidade,
    não promessa de cobertura total (outras negociações do mesmo contato, sem teto: issue #415).
  - `lembrar` usa o `quando` do plano quando é uma hora no futuro; no passado, ou sem ele, o lembrete nasce
    pelo prazo da urgência.
  - Discordância entre Porteiro e Mensageiro em verbo sensível vale para **cada passo** do plano: o primeiro
    escala se o verbo dele ou o do Porteiro é sensível e eles diferem; um passo seguinte escala se o verbo
    dele é sensível e não é o que o Porteiro leu. O cartão traz as duas leituras em `opcoes`.
  - O reenvio do movimento do Negociador compara o corpo inteiro (inclusive a estimativa do teto do comprador,
    de que só a impressão é guardada): igual responde 200 `repetido`; qualquer diferença responde 409
    `JA_TRATADO`.
  - O texto do Mensageiro que citar valor do mandato do cliente é descartado (o app confere com as mesmas
    regras de sigilo do Negociador); o que citar valor em reais ou percentual vem a você.
  - Nenhuma destas rotas publica evento, mas a classificação que passa a entrada a `a_planejar` e o passo do
    plano que passa ao Negociador **agendam** `agente_parado` (só `acao_id`, 10 min). O aviso à persona é o
    evento `entrada_recebida` (só o número do registro), com a fila como reserva.
  - Toda chamada à rota da persona com o papel certo e a conta resolvida conta como sinal (o middleware
    `persona` grava o sinal e fecha a queda aberta antes de validar o corpo): um 422 não muda o envelope, mas
    já vale como sinal.
- **Delegação por verbo:** fica em `agentes_conta.permissoes` da linha do agente, com a chave = o verbo e o
  valor `{ "delegado": true|false, "por_id": <quem mudou>, "em": <quando> }`. `negociar` lê a chave antiga
  `enviar_contraproposta` (`faz_sozinho` = delegado) e grava as duas. Sem linha ou sem chave: não delegado.
  - `GET /agentes` traz, em cada agente, `pode_ligar` e `delegacoes`: lista de
    `{ verbo, rotulo, delegavel, delegado?, observacao?, condicao?, cadeado? }` (`delegado` só nos delegáveis,
    `cadeado` com o motivo só nos outros). O **Porteiro** vem no fim, com `pode_ligar: false`, `delegacoes: []`
    e estado `em_breve`; na tela, é o primeiro cartão. Porteiro, Mensageiro e Negociador trazem também
    (B12) `conexao: { "ativa", "ultimo_sinal_em" }` (ativa = sinal nas últimas 24 h e sem queda aberta),
    `resumo_dia: { lidas, resolvidas_sem_voce, escaladas, fora_do_ar: [{ de, ate }], texto_fora_do_ar }` (as
    contagens são dos registros recebidos hoje, no fuso da conta, e vêm nulas se passarem de 10.000; sem queda,
    `fora_do_ar` é `[]` e `texto_fora_do_ar` é nulo; `ate` nulo = ainda fora) e `uso: { hoje, limite_dia }`.
- **Agente parado e limite do dia (B12):** o estado de cada persona mora na linha dela em `agentes_conta`
  (`modelo` `porteiro`, `mensageiro` ou `negociador`): `ultimo_sinal_em` (gravado em toda chamada a uma rota
  da persona, no máximo uma vez por minuto, e que fecha a queda aberta), `fora_do_ar` (até 30 intervalos
  `{ de, ate }`), `uso_dia` e `uso_dia_em` (o dia civil no fuso da conta).
  - `gravarEnvelope` grava em `a_classificar` a entrada com `agente` `app` cuja regra não executou (ficaria
    `escalada` ou `proposta`), fora `negociar`, quando o Porteiro está conectado; o que a regra decidiu fica
    em `classificado_por.se_parar` (`{ estado, por_que_parou }`). `publicarEntradas` agenda para ela o evento
    `agente_parado` (só `acao_id`, 10 min). A classificação que passa a `a_planejar` e o passo do plano que
    passa ao Negociador agendam o mesmo evento pela rota. Só o Porteiro é conferido na gravação
    (`porteiroConectado`: sinal nas últimas 24 h e sem queda aberta); a passagem ao Mensageiro e ao
    Negociador sempre agenda o lembrete, mesmo com a persona constando como fora do ar.
  - O prazo é da espera de agora: toda transição para `a_classificar` ou `a_planejar` grava
    `classificado_por.espera_desde`, e o listener só trata quando essa espera já durou o prazo (menos 30 s de
    folga). O lembrete de uma etapa anterior chega, encontra espera mais nova e não faz nada. Sem
    `espera_desde` (registro antigo), o lembrete vale.
  - Se o lembrete não pôde ser agendado (sem `eventos`, ou o `agendar` falhou), a entrada é tratada na hora
    (`tratarSemLembrete`), pela mesma regra, com `classificado_por.sem_lembrete` = a persona, e **sem abrir
    queda** nem publicar `agente_fora_do_ar`.
  - O listener de `agente_parado` só age se o registro **da conta do evento** ainda está `a_classificar` ou
    `a_planejar`, com a gravação condicionada ao estado (reentrega não trata duas vezes). `a_classificar` volta
    ao `se_parar` com `classificado_por` `{ nivel: "regra", regra?, fora_do_ar: "porteiro" }` (sem
    `espera_desde`); `a_planejar`
    vira `escalada` e mantém a classificação do Porteiro (sem `espera_desde`) com `fora_do_ar` = a persona.
    Nunca executa: o estado final é `escalada` ou `proposta`. `por_que_parou` começa com "O <agente> não
    respondeu em 10 minutos (fora do ar)" (no tratamento sem lembrete, com "O <agente> não foi acionado com
    prazo (lembrete não agendado)", e a marca é `sem_lembrete`). No prazo vencido, a queda abre um intervalo
    (desde `espera_desde`, ou do `recebido_em` se não houver) se não há um aberto e publica
    `agente_fora_do_ar` (só `agente_id`, a linha de `agentes_conta`) uma vez. Abrir e fechar a queda leem a
    lista e gravam com a linha da persona travada, na mesma transação: só quem abre publica o aviso.
  - O limite é contado na rota que recebe o resultado (classificação, plano, movimento), na mesma transação,
    com a linha da persona travada: o `limite_dia` gravado (1 a 1.000) ou o padrão (1.000, 300, 300). No
    limite, a rota responde **429 `LIMITE_DIA`** com `motivo` e `limite_dia`, não conta, e o registro vira
    `escalada` (o do Porteiro, o `se_parar`) com o motivo do limite e `classificado_por.limite_dia` = a
    persona. A trilha de quem veio pela regra traz `{ "quem": "regra", "texto": "classificado por regra" }`.
  - `PATCH /agentes/:modelo` com `{ "versao": n, "delegacoes": { "responder": true } }` → o agente
    atualizado (Mensageiro e Negociador). Verbo com cadeado: **422 `NAO_DELEGAVEL`** com `motivo` em frase.
    Verbo automático, de outro agente, desconhecido ou valor que não seja verdadeiro ou falso: 422
    `CAMPO_INVALIDO`. No Mensageiro, só `delegacoes` (ligar e limite: 422). Quem passa é o papel `corretor` ou o admin do app; os outros papéis levam 403.
  - Quando um agente (Mensageiro ou Negociador) propõe uma ação, o app lê a delegação da conta na hora
    (`planoDoAgente`) e decide: executada, com `executado_por_id` = o usuário do agente (sem `decisao`, que é
    a de um cartão); ou escalada para Para você, com o motivo em `por_que_parou`. As rotas dos agentes não
    passam por `gravarEnvelope` (ele grava entradas novas, com `sugestao` nula): o plano do Mensageiro
    **atualiza a linha do envelope** (o primeiro passo, só se ainda estiver a planejar) e **cria registros
    irmãos** para os passos 2 e 3; o movimento do Negociador atualiza a linha. Nelas `sugestao` leva o
    `texto` (o do Mensageiro; a mensagem do Negociador, sem vazamento do mandato), então a ação escalada ou
    proposta pode vir com texto pronto. O
    `aprovado_por_id` só leva o `por_id` gravado na delegação, isto é, quem comprovadamente ligou o verbo; se
    a delegação não tem autoria (por exemplo, só a chave antiga `enviar_contraproposta`, sem `por_id`), a linha
    fica sem `aprovado_por_id`, e nunca se credita a quem mudou outro ajuste.
  - Em `negociar` o agente manda o `movimento` no formato da resposta do motor do Negociador:
    `{ movimento, contraproposta: { valor_c, ... }, mensagem, passar_ao_corretor }`. O app o sanea e passa
    pelas 7 garantias do mandato (10.9.7) e pelos gatilhos de passagem; sem `movimento`, nada sai sozinho.
    Só sai sozinho `movimento` = `contraproposta` com `valor_c` maior que zero; qualquer outro movimento
    (texto livre) vai a Para você, e `resumir_acordo` (aceite) e valor abaixo do recuo nunca saem. O app
    lê o mandato, as propostas e a negociação (conta, vigência, autonomia, autorização, quem conduz) do banco,
    nunca do agente, na mesma transação, e compara o valor com o recuo sem guardar nem devolver o recuo.
  - O chamador de `gravarEnvelope` passa também `mensagem_cliente`: o texto que o cliente mandou nesta
    entrada, lido pela rota que recebe a entrada (nunca o que o agente diz); `''` = entrada sem texto. Os
    gatilhos de passagem (10.9.5) são avaliados com ele; ausente ou nulo, nada sai sozinho. A mensagem não é
    gravada no registro. Para o Mensageiro, o app também checa na hora se o cliente do registro
    (`refs.negociacao_id`, `refs.negocio_id`, `refs.contato_id` ou `remetente.contato_id`) tem negociação
    em andamento e barra responder, qualificar, agendar, enviar e reativar. Com `refs.negociacao_id` de
    negociação encerrada (`ganha` ou `perdida`), a ativa do cliente é procurada também pelo `contato_id` e
    pelo `negocio_id` daquela negociação (`situacaoDoCliente` em `backend/envelope.ts`); sem nenhuma ativa,
    `decidirExecucao` recebe `negociacao_encerrada_sem_ativa` e nada executa sozinho, de nenhum agente.
    Toda leitura é filtrada pela conta.
  - `ignorar` com cliente de negócio aberto vira `registrar` em `gravarEnvelope`, antes do plano: a linha é
    gravada com `tipo_acao` `registrar` e segue a regra dele. Negócio aberto é o critério do CRM ao remover
    o contato (`NEGOCIO_ABERTO`): linha viva de `negocios` com `ganho_em` e `perdido_em` nulos, da conta. O
    cliente é achado por `refs.negocio_id`, `refs.contato_id`, `remetente.contato_id` e pelo contato e o
    negócio da negociação de `refs.negociacao_id`.
