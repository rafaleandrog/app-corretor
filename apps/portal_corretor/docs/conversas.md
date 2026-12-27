---
titulo: Conversas
---

# Conversas

> **Congelada desde a versão 0.1.75.** A tela saiu do menu e só abre com o parâmetro
> `mostrar_recursos_congelados` ligado ([Recursos congelados](README.md#recursos-congelados)). Desligado (o
> padrão), `/conversas?item=<conversa>` leva à ficha do cliente dessa conversa, na aba **Conversa**, e
> `/conversas` sem item leva a Clientes. As conversas e as rotas continuam iguais: nada foi apagado.

**Conversas** (endereço `/conversas`) é a caixa de conversas do corretor: tudo o que cada
cliente escreveu e tudo o que o corretor mandou a ele, numa conversa por cliente. Nesta versão o WhatsApp
ainda não está ligado ao app (ele chega com a conexão em Ajustes › WhatsApp), então a conversa é alimentada
por:

- **o que o cliente escreve pelo Portal do Cliente** (a aba Conversa do portal e a mensagem ao corretor de
  uma negociação) e as **reações** dele a uma seleção ("Quero visitar", "Conversar sobre o preço"), que
  chegam como avisos na conversa;
- **o que você manda**: o texto do compositor e o "Fazer agora" da ficha, que abrem o **WhatsApp do seu
  celular** com a mensagem pronta e ficam registrados aqui; os **envios** (imóvel, arquivo, localização,
  link do portal), com o cartão do que foi enviado.

Uma faixa no topo da conversa lembra que o WhatsApp não está conectado, com o atalho para Ajustes › WhatsApp.
Até lá, "Reativar Mensageiro", a janela de 24 horas e os modelos de mensagem ficam desligados.

## A tela

| Parte | O que tem |
|---|---|
| Cabeçalho | **Nova** (abre a conversa de um cliente) |
| Esquerda | Busca por nome, telefone ou imóvel; filtros **Minha vez · Mensageiro · Negociador · Aguardando · Não lidas · Arquivadas** (com a contagem); a lista com nome, há quanto tempo, a última mensagem e os chips de status ("Sua vez", "Imóvel enviado", "Negociador atendendo") e de origem ("Anúncio Instagram", "Minha Página", "Portal") |
| Conversa (à direita) | A faixa do WhatsApp; o cabeçalho com nome, temperatura, próximo passo e origem, quem atende (**você**, ou o **Negociador IA** quando ele conduz uma negociação do cliente) com **Assumir** ou **Devolver ao Negociador** e **Arquivar**; as mensagens (as do cliente à esquerda, as suas e as do Negociador à direita, os avisos ao centro); as ações rápidas **Imóvel · Seleção · Arquivo · Localização · Agendar visita · Portal do cliente · Proposta**; a **sugestão** da IA (um clique a põe no compositor); o compositor com microfone |
| Embaixo da conversa | **Próxima abordagem** com "Usar mensagem pronta"; **Enviado para o cliente** com o que ele clicou ou abriu; **Também combinam** (imóveis ativos que batem com o perfil de busca, com **Enviar**); os chips do perfil de busca e **Abrir ficha completa** |

A conversa de um cliente também abre na aba **Conversa** da ficha (Clientes, `?item=<cliente>&secao=conversa`), com o mesmo painel (cabeçalho, mensagens e compositor); a ação **Mensagem** da ficha, "Falar com …" e "Assumir" do Início levam a essa aba, mas nenhum deles cria a conversa: quem cria é **Iniciar conversa** (ou **Nova**, na tela Conversas). O "Assumir" do Início grava antes de navegar: assume a negociação e, quando há conversa, assume a conversa também (sem conversa, abre a negociação). A conversa aberta fica no endereço (`?item=`); os filtros ficam em `?filtro=` e `?q=`. Abrir uma conversa
marca as mensagens dela como lidas. A busca acha pelo nome, pelo telefone e pelo imóvel enviado ao
cliente (código ou título) em toda a conta, com um limite por busca: até 200 clientes e 100 imóveis que casem
com o que foi digitado (quando é um número de telefone, até 200 clientes pelo telefone e mais 200 pelo nome). Acha também pela
última mensagem nas conversas da caixa. O telefone pode ser digitado como a tela o mostra
(`(61) 90000-1101`, `90000-1101`) ou só em números; o resultado vem da conversa mais recente para a mais antiga. A caixa carrega as 200 conversas mais recentes; acima disso uma
faixa avisa, e os filtros e as contagens valem sobre essas 200.

## O que cada ação faz

| Ação | O que acontece |
|---|---|
| Escrever e enviar | A mensagem é gravada como enviada e o WhatsApp do seu celular abre com ela (cliente sem WhatsApp cadastrado: fica só registrada). Conta como abordagem feita na linha do tempo do cliente |
| Imóvel | Escolhe um imóvel da carteira; registra o envio (com o link rastreado quando o imóvel está na sua página), abre o WhatsApp com a mensagem pronta e põe o cartão na conversa |
| Seleção | Abre a janela com os imóveis da carteira que podem ir ao cliente (ativos ou reservados, com autorização vigente), **já marcados os que combinam com o perfil de busca** dele; dê o título e **Criar e enviar**: a seleção é criada, o cartão dela (título, quantos imóveis, link) entra na conversa, o portal do cliente a recebe e o WhatsApp do seu celular abre com a mensagem pronta |
| Arquivo | Registra na conversa um arquivo que você mandou pelo seu WhatsApp (o arquivo em si não fica no app) |
| Localização | Escolhe o imóvel; registra o envio e abre o WhatsApp com a localização |
| Agendar visita | Abre a janela com o imóvel (os da carteira que podem ir ao cliente; o último enviado vem escolhido) e os **horários livres** dos próximos dias (das 9 h às 18 h, de hora em hora, sem domingo e sem bater com as atividades pendentes da sua agenda); **Marcar e confirmar** cria a visita (com o lembrete, quando ele está ligado e a visita ainda está a mais horas do que a antecedência dele), registra a confirmação na conversa e abre o WhatsApp do seu celular com ela, tudo de uma vez (o dia e a hora da mensagem são os da agenda, no fuso da conta, mesmo com o aparelho em outro fuso): se a confirmação não entrar na conversa, a visita fica marcada mesmo assim e um aviso diz que só a confirmação faltou (não marque de novo) |
| Portal do cliente | Gera (ou reenvia) o link do Portal do Cliente e abre o WhatsApp com ele; o link entra na conversa |
| Proposta | O registro de proposta ligado ao negócio do cliente: escolha a negociação em andamento ou um negócio aberto de compra com imóvel (sem negociação, ela é aberta agora) e, se quiser, a oferta que ele fez. A conversa ganha o aviso **Negociação aberta (NG-0001)** e a negociação abre em Clientes › Negociações. Sem negócio com imóvel, cai na **Nova proposta** com o cliente já escolhido |
| Assumir / Devolver ao Negociador | Trocam quem atende. Com uma negociação aberta conduzida pelo Negociador IA, a tela muda a negociação primeiro (as regras são as de [Negociação e mandato](negociacao.md)) e a conversa depois |
| Arquivar / Desarquivar | Tira a conversa da caixa (filtro **Arquivadas**); se o cliente voltar a falar, ela reabre sozinha. Remover o cliente arquiva a conversa dele, e ela sai da caixa e das contagens |
| Nova | Escolhe um cliente e abre a conversa dele (a que já existe, se houver) |

## Para quem desenvolve

Tabelas `conversas` (uma por contato; `canal` `portal`, `registro` ou `wa_me`; `atendido_por`, `agente`,
`estado`, `nao_lidas`, `arquivada_em`, resumo da última mensagem) e `mensagens` (`direcao`, `autor_tipo`,
`canal`, `tipo` `texto`/`imovel`/`selecao`/`arquivo`/`localizacao`/`link_portal`/`sistema`, `conteudo`,
`dados` com o cartão). Rotas: `GET /conversas?filtro=&q=` (`limite` e `limite_atingido` na resposta), `POST /conversas` (`contato_id`),
`GET /conversas?contato_id=` (só leitura: `{conversa}` do contato, com os mesmos campos do item da lista, ou `{conversa: null}`; contato de outra conta 404; id inválido 422; é o que abre a aba Conversa da ficha, que depois marca a conversa como lida pelo `PATCH .../lida`, como esta tela), `GET /conversas/:id` (só leitura), `PATCH /conversas/:id/lida` (marca como lida e alinha quem atende), `POST /conversas/:id/mensagens` (`texto`; devolve o link `wa.me`),
`POST /conversas/:id/assumir`, `POST /conversas/:id/devolver`, `PATCH /conversas/:id` (`arquivada`).
A Seleção é `POST /selecoes` (que registra a mensagem `selecao` com `dados` `{ selecao_id, titulo, quantidade, link }`
e devolve `mensagem`, `link_whatsapp` e `conversa_id`); depois de a seleção estar no ar (link, ingresso e vitrine), nenhum passo
seguinte (envio, linha do tempo, portal, cartão na conversa, limpeza) vira erro: a resposta é 201 e a falha fica no log, com
`conversa_id` nulo quando o cartão não entrou. Sem URL pública na instância o `link` vem como caminho e a tela completa a
mensagem com a origem dela antes de abrir o WhatsApp. Agendar visita é uma chamada só, `POST /atividades` (`tipo: visita`,
`imovel_id`, `confirmacao` com o texto ao cliente): a rota cria a visita e o lembrete e registra a confirmação na conversa do
contato (o da visita ou, quando ela vem só com `negocio_id`, o do negócio); quando há contato, a resposta traz `confirmacao: { link, conversa_id }`
(`conversa_id` nulo quando a confirmação não entrou); sem contato resolvível, a visita é criada e a resposta vem sem `confirmacao`. `confirmacao` só vale para `tipo: visita`: em outro tipo a rota recusa
com 422 `DADOS_INVALIDOS`. Gravada a visita, nenhum passo seguinte (lembrete, eventos, mensagem, linha do tempo, último
contato, temperatura, portal) vira erro: cada um falha sozinho, vai ao log com o id da atividade, e a resposta é 201. "Abrir conversa" em outras telas é `POST /conversas` com o `contato_id`.
Eventos: `mensagem_recebida` (listener do portal), `mensagem_enviada` (compositor, "Fazer agora", envios,
link do portal, seleção, confirmação da visita), `envio_criado` (envios e seleção), `visita_agendada`, `conversa_assumida`,
`conversa_devolvida`; só ids, nunca o texto nem o canal.
