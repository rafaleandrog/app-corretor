---
titulo: Assistente do Corretor
descricao: O chat que abre a partir de qualquer tela — tira dúvidas pelo manual do app, ajuda a decidir quem atender e cria lembretes ou agenda peças, sempre com a sua confirmação.
---

# Assistente do Corretor

O **Assistente** abre um chat **sem tirar você do endereço em que está**, e **Fechar** (×), no topo do chat,
volta à tela.
- **No computador**, ele fica à direita. Numa tela de duas colunas (um cliente ou imóvel aberto, Números,
  Página, Ajustes), a lista e o item aberto continuam como estavam, sem recarregar. Numa lista em tabela
  (Clientes, Imóveis e Negociações sem item aberto), ele divide a página com a tabela, que é montada de novo
  ao abrir e ao fechar. No **Funil**, ele ocupa o lugar do cartão do cliente, que volta ao fechar.
- **No celular**, numa lista em tabela, o chat toma o lugar da tabela, e **Fechar** volta a ela. Nas telas com
  lista e item ele abre numa aba, e a tela é montada de novo ao abrir e ao fechar: salve antes o que estiver
  escrevendo num formulário. Em **Para você**, ele aparece embaixo do conteúdo. Pedir
  **Novo cliente** ou **Nova peça** no celular fecha o Assistente para o formulário abrir, e a conversa fica
  guardada.

Ele não está mais no menu:
- É o botão **Assistente** (✦) no cabeçalho de toda tela, entre **Buscar** e **Criar** (no celular, só o ícone).
- O endereço antigo `/assistente` abre o **Início** com o Assistente aberto.

Dá para perguntar por escrito ou ditar pelo microfone do campo, quando a transcrição de voz estiver liberada.
- No topo do chat ficam **três perguntas sugeridas** da tela em que você está (por exemplo, em Números:
  "Onde vejo a conversão e o VGV?"). Tocar numa delas põe a pergunta no campo; você envia ou ajusta antes.
- Com a conversa vazia, o topo mostra um exemplo do que dá para perguntar e pedir.
- Ele responde pensando na tela em que você está.
- Se você trocar de tela, ele continua aberto, com a mesma conversa, enquanto o app estiver aberto.
- Quando a IA não está liberada para o app, o topo do chat avisa "IA indisponível agora" e ele responde com os artigos do manual.

## O que ele responde

| Pergunta | Exemplo | De onde vem a resposta |
|---|---|---|
| **Como usar o app** | "como conecto meu Instagram?", "dá para mandar uma seleção para o cliente?" | Deste manual (os artigos da documentação do app) e do que já está ligado na sua conta |
| **Quem atender** | "quem eu atendo primeiro hoje?" | Da fila do dia do Início, com o motivo de cada um |
| **Sobre um cliente** | "esse cliente vale insistir?" | Da ficha do cliente: temperatura, último contato, próximo passo, perfil de busca e histórico recente |

**A resposta:**
- Diz em que artigo do manual se baseou e tem o link **abrir a documentação**.
- Quando é algo que se faz numa tela, mostra o botão **Ir para** com o nome da tela.
- Se o manual não cobre o assunto, ele diz que não sabe e sugere falar com a equipe da plataforma
  que deu o seu acesso. Ele não inventa funcionalidade.

Na ficha do cliente, o item **Perguntar ao Assistente** do menu **Mais** abre o Assistente já sobre aquele cliente.
Abrir o Assistente com a ficha de um cliente na tela também o leva junto. O nome dele aparece no topo, e **Tirar** volta à conversa geral.

## O que ele faz, com confirmação

| Pedido | Exemplo | O que acontece no "Confirmar" |
|---|---|---|
| **Lembrete ou tarefa** | "me lembra de ligar para a Ana amanhã às 10h" | Cria a atividade (tarefa, ligação, mensagem ou retorno) na sua Agenda, ligada ao cliente quando é sobre um cliente da fila do dia ou da ficha aberta |
| **Agendar uma peça** | "agenda o post da casa do Lago para sexta às 18h" | Agenda a peça aprovada do Estúdio para publicar no Instagram, como em [Estúdio › Publicar](estudio.md) |

Antes de fazer, o Assistente mostra o cartão **Vou fazer isto** com o que vai acontecer, escrito pelo
próprio app: a data e a hora conferidas e o cliente ou a peça encontrados. Nada acontece até você
clicar em **Confirmar**. Em **Cancelar**, nada é feito. As mesmas regras das telas valem aqui: por
exemplo, agendar só de 5 minutos a 90 dias à frente, com o Instagram conectado.

**O que ele nunca faz:**
- mandar mensagem a cliente;
- mudar preço, proposta, comissão ou autorização;
- apagar algo.

Para esses casos, ele explica onde você mesmo faz.

## Sem IA

Se a IA do Assistente não estiver liberada pelo administrador, ou não responder naquela hora, o chat
vira uma **busca no manual**. Ele mostra os artigos mais próximos da sua pergunta. As ações e as
decisões precisam da IA.

## Privacidade

A IA recebe:
- a pergunta e as últimas mensagens da conversa;
- a tela em que você está e um resumo da conta (se há CRECI cadastrado, que é opcional, Instagram
  conectado, página publicada, totais);
- a fila do dia (nome, temperatura e motivo);
- os títulos das peças do Estúdio;
- os trechos do manual ligados à pergunta.

Sobre um cliente em foco, vão a temperatura, o perfil de busca e os resumos do histórico.
- **Telefone e e-mail não vão.** Nem as colunas, nem os números e endereços escritos em notas ou na
  mensagem do formulário: o app troca esses trechos por "[telefone]" e "[e-mail]".
- Cliente anonimizado não entra.

O **Resumir** e a **Mensagem sugerida** da ficha do cliente seguem as mesmas regras: vão para a IA
a temperatura, o próximo passo, o perfil de busca e os resumos do histórico, com telefone e e-mail
trocados por "[telefone]" e "[e-mail]". A Mensagem sugerida leva ainda o texto da abordagem do
playbook, o canal, a etapa e o prazo, também com telefone e e-mail trocados. O resumo só aparece na tela: não é gravado na ficha.

O que vem de outras pessoas (o nome e a mensagem de quem preencheu o formulário, por exemplo) é
tratado como dado, não como ordem. A resposta da IA aparece sem imagens nem links. O único link é o
da documentação, posto pelo app.
