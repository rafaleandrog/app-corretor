---
titulo: Avisos e eventos
descricao: O que o app avisa pelo sininho e por e-mail, e o que fica na trilha de auditoria.
---

# Avisos e eventos

Tudo o que acontece de importante na sua conta vira um **evento** da plataforma: ele aparece no sininho,
pode chegar por e-mail ou Slack conforme as suas **Preferências de notificação**, e é o que liga as
automações (o Negociador IA, os lembretes). Cada evento carrega só os números de registro (do cliente, do
imóvel, da conversa), rótulos fechados (o tipo da atividade, o motivo da perda), datas e valores, e não o
nome, o telefone ou o texto de um cliente. Quem abre o aviso vê o resto na tela certa. Duas exceções: os
avisos que nascem na borda pública (`lead_recebido`, `reacao_recebida`, `acao_cliente_recebida` e
`atendente_respondeu`) levam o que o visitante escreveu (o `lead_recebido` leva também a origem do envio embaralhada, nunca o endereço de
internet, para a declaração de consentimento), porque ainda não há registro para apontar (ver o risco residual em
[Negociação e mandato](negociacao.md)); e a trilha de auditoria, abaixo, leva o **seu** nome.

Os eventos são sempre da **sua conta**: o corretor de outra conta não recebe nem vê os seus.

## O que avisa

| Quando | Evento |
|---|---|
| Alguém pede contato pela sua página ou pela ficha de um imóvel (com a fonte e a campanha do link, quando houver) | `lead_recebido` |
| O cliente clica num link de imóvel que você mandou | `link_clicado` |
| O Atendente do site responde um visitante da sua página (ninguém é avisado; é o que grava a conversa) | `atendente_respondeu` |
| O cliente reage a uma seleção (gostei, quero visitar, conversar sobre o preço) | `reacao_recebida`; "quero visitar" também avisa `visita_pedida` |
| O cliente escreve ou age pelo Portal do Cliente | `acao_cliente_recebida`, `mensagem_recebida` |
| Você manda uma mensagem, um imóvel, um arquivo ou o link do portal | `mensagem_enviada`, `envio_criado`, `acesso_cliente_convidado` |
| Você assume ou devolve uma conversa ao Negociador | `conversa_assumida`, `conversa_devolvida` |
| Entra uma atividade na agenda; uma visita é marcada; você registra o retorno de uma visita | `atividade_criada`, `visita_agendada`, `visita_feedback`, e o `lembrete_visita` na hora combinada |
| Uma planilha ou um arquivo de contatos do celular é importado (um aviso por parte enviada, quando a importação vai em partes) | `contatos_importados` |
| Um negócio muda de etapa, é ganho ou perdido | `negocio_etapa_mudou`, `negocio_ganho` (com a regra pronta "Pós-venda" ligada, vira a tarefa de pedir indicação), `negocio_perdido` |
| Um imóvel entra, é anunciado, baixa de preço, muda de visibilidade ou é vendido | `imovel_criado`, `imovel_ativado`, `imovel_preco_reduzido`, `imovel_visibilidade_mudou`, `imovel_vendido` |
| Uma autorização de venda vence em até 30 dias (aviso diário, uma vez por autorização) | `autorizacao_vencendo` |
| Uma proposta ativa vence nos próximos dias, com a regra pronta "Proposta que vence" ligada (aviso diário, uma vez por proposta, salvo falha ao guardar o registro do aviso e propostas de antes da versão 0.1.74, que podem ganhar um aviso a mais; ver [Regras prontas](funil.md#regras-prontas)) | `proposta_vencendo` |
| Uma entrada (formulário, portal, reação, primeiro clique, lembrete ou rotina) vira registro em "Para você" ou em "fizeram hoje" (só o número do registro; o clique abre a entrada em Para você; ver [Para você e fizeram hoje](agentes.md#para-você-e-fizeram-hoje)) | `entrada_recebida` |
| Um agente da conta (Porteiro, Mensageiro ou Negociador) não respondeu em 10 minutos: aquela entrada vem a você pela regra e, enquanto o Porteiro está fora do ar, as entradas novas de fora também (um aviso por queda, só o número da linha do agente; ver [Agente parado e limite do dia](agentes.md#agente-parado-e-limite-do-dia)) | `agente_fora_do_ar`, e o `agente_parado` 10 minutos depois de cada entrada que passa a esperar um agente (sem lembrete agendado, a entrada vem a você na hora e não há queda) |
| A página é publicada | `pagina_publicada` |
| Alguém visita a sua página ou toca no WhatsApp dela (o tipo, o código do imóvel da ficha, a fonte e a campanha do link, sem dado do visitante; o app não inscreve ninguém nesse aviso; quem quiser o recebe pelas Preferências de notificação — ver [Medição](minha-pagina.md#medição)) | `pagina_sinal` |
| Uma peça do Estúdio fica pronta; é publicada no Instagram (pelo app ou marcada por fora); a publicação falha | `peca_pronta`, `publicacao_feita`, `publicacao_falhou`, e `publicacao_programada` na hora agendada |
| O Instagram recusa, vence ou fica fora do ar | `integracao_erro` |
| Negociações (propostas, contrapropostas, mandato, acordo, limite, objeções, assumir e devolver) | ver [Negociação e mandato](negociacao.md) |

## Avisos só para você

Três avisos não são eventos da conta: vão direto a uma pessoa (no sininho e nos canais que ela escolheu nas
Preferências de notificação), porque só ela precisa saber. Cada um leva um **tipo** fixo e, no `payload`,
só o número do registro, nenhum dado do cliente:

| Tipo | Quando | Para quem | Abre em | `payload` |
|---|---|---|---|---|
| `lead_novo` | Chega um pedido pela sua página e nasce a tarefa de responder (regra pronta **Cliente novo** ligada) | quem responde pela tarefa, se ainda for corretor ativo da conta; senão, quem a página indica ou o primeiro corretor ativo; se nenhum estiver ativo, ninguém é avisado | Início | `tarefa_id` |
| `lembrete_visita` | No prazo do **Lembrete de visita** (Ajustes), antes de cada visita pendente | o responsável pela visita | Agenda | `atividade_id` |
| `negociacao_atribuida` | Uma negociação passa a um negociador humano | o negociador | a negociação | `negociacao_id` |

## Trilha de auditoria

Conectar ou desconectar um canal (hoje, o Instagram) fica também na **trilha de auditoria** da
plataforma, que o administrador da instância consulta: `canal_conectado` e `canal_desconectado` guardam
quem fez (o nome de quem estava logado) e qual canal. A contraproposta que você confirma **abaixo do
ponto de recuo** (`contraproposta_abaixo_do_recuo`) também fica na trilha, com o seu nome e o número
da negociação, sem valores. Mudar os **ajustes do Negociador** (ligar ou pausar, quem negocia, estilo,
gatilhos, instruções) também fica na trilha (`negociador_config_alterada`), com o seu nome e o número
da configuração, sem o conteúdo. São os únicos casos em que um nome vai no evento, e é o seu, não o de um cliente.

## O que ainda não existe

Avisos do WhatsApp e do Mensageiro (mensagem que falhou, conversa passada do Mensageiro a você) chegam
com a conexão do WhatsApp; a decisão do proprietário registrada por você avisa como `proposta_decidida` (ver
[Negociação e mandato](negociacao.md)); parcerias, reservas e cotas são de versões futuras.
