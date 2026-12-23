---
titulo: Funil, temperatura e fila do dia
descricao: A visão Funil de Clientes, os documentos do negócio, temperatura do contato com motivo, abordagens recomendadas e a fila do dia no Início.
---

# Funil, temperatura e fila do dia

## Funil: Clientes › Funil

O funil é a visão **Funil** de **Clientes** (o botão **Funil**, ao lado de **Lista**, no alto
da coluna da esquerda). O endereço é `/clientes?visao=funil`; os endereços antigos `/funil` e
`/clientes?visao=quadro` continuam abrindo a visão Funil. A tela tem três colunas:

A coluna da direita mostra uma dica enquanto nenhum cartão foi escolhido; ao tocar num cartão, ela
abre com o cliente.

Quadro vazio: sem negócio neste funil, o centro diz "Nenhum negócio neste funil" com o botão para abrir negócio pela ficha de um cliente. O cartão **Exemplo** ("Coluna Visita · Marina Souza") só aparece quando a conta não tem nenhum negócio, em qualquer funil e em qualquer etapa (ganho e perdido contam; negócio removido não); com negócio no outro funil, só com negócios ganhos ou perdidos, ou com filtro de temperatura ou pronto, não aparece. O quadro traz isso em `tem_negocio`.

**Esquerda: o que mostrar.** Tudo em chips. **Todas** vem primeiro em Filtros prontos e Por
temperatura (é o chip que desliga o filtro); em Funis um funil fica sempre escolhido, e Compra é
o padrão:

- **Funis**: "Compra" e "Venda e captação", cada um com quantos negócios estão em andamento. Quem
  pede pela Página para **vender** um imóvel e ainda não é seu cliente entra direto em "Venda e captação",
  na etapa Contato (ou na primeira etapa em andamento ligada, se você desligou a Contato; sem nenhuma,
  a captação não é aberta e a tarefa avisa), como proprietário; quem já é cliente só ganha o papel proprietário, e a captação você
  abre depois de confirmar (ver [Formulário de contato](minha-pagina.md#formulário-de-contato)).
- **Filtros prontos**: Novos, Sem contato, Quentes e Retorno vencido, os mesmos da Lista ("Sem
  contato" usa o N de Ajustes › Horário de atendimento).
- **Por temperatura**: Quentes, Mornos e Frios, cada um com quantos clientes têm negócio em
  andamento no funil. A contagem não muda com os filtros; tocar numa delas filtra o quadro. Embaixo,
  a regra em uma linha: quente é quem tem proposta, visita marcada ou gostou da visita; morno,
  quem conversou nos últimos 7 dias; frio, quem está há mais de 7 dias sem contato.
  Contato recém-cadastrado, sem mensagem, nota, tarefa feita nem outro registro, fica morno com o
  motivo "Novo, sem conversa registrada" (a data de último contato é a do cadastro, de propósito, para
  o filtro "parados há N dias"; o texto "Conversou hoje" só aparece com conversa de fato).
- **Quem é só proprietário não mostra chip nem motivo de temperatura** na Lista de Clientes, na
  ficha, no quadro do Funil, na fila do Início e em Conversas: a temperatura mede a intenção de
  compra. Quem também é comprador (ou tem outro papel) mantém o chip. O que **segue pelo valor
  gravado**, sem mudança: os filtros e as contagens por temperatura, a entrada na fila do dia como
  "quente sem resposta" (o cartão sai sem chip e com o texto "Sem contato há mais de um dia"), o
  Assistente do dia e a coluna Temperatura da exportação em planilha.
- O lead que chega pela página (`lead.recebido`) sai como "Conversou hoje, sem visita marcada", não
  como "Novo, sem conversa registrada": ele pediu contato e o app já registra isso na linha do tempo;
  a tarefa de retorno só nasce com a regra pronta **Lead novo** ligada (ligada por padrão; ver [Regras prontas](#regras-prontas)).
- Para decidir "sem conversa registrada", a reclassificação de um contato ainda sem nenhum registro
  consulta tarefas feitas, mensagens e linha do tempo (três leituras); contato que já tem registro
  não paga isso.

Não há listas salvas: os filtros prontos ocupam o lugar delas. Tudo o que você escolhe fica no
endereço da página.

**Centro: o quadro.** No alto, o funil e quantos negócios estão em andamento, e a **taxa de
passagem** entre cada etapa e a seguinte, em números ("86%" sobre "Novo → Em atendimento"; passe o
mouse para ver quantos de quantos). Abaixo, o quadro ocupa a altura que sobra no centro e rola por
dentro: uma coluna por etapa, e em cada cartão o nome do cliente, o título, o valor, o **último
sinal** (o que aconteceu por último com ele: "Abriu Casa do Lago 2x", "Pediu fotos da casa"), a
**comissão prevista** ("Comissão prevista R$ 19.600", ou "Sem comissão prevista", nunca R$ 0), a
temperatura e o aviso de **abordagem atrasada**. No cabeçalho de cada coluna em andamento, ao lado
de quantos negócios ela tem, a **comissão prevista na etapa**: a soma da comissão prevista dos
cartões da coluna ("2 · comissão R$ 72.500"; sem nenhum com comissão, "—"). As colunas de ganho e
perda mostram só a contagem. A comissão é uma estimativa sua (ver
[Comissão prevista](clientes-e-agenda.md#comissão-prevista)).

- **Como a taxa é contada:** dos negócios do quadro que chegaram a uma etapa, quantos chegaram à
  seguinte. Ela usa a etapa mais avançada a que cada negócio chegou, como em
  [Números](desempenho.md): quem voltou ou foi perdido conta até onde foi, e o ganho passou por
  todas. A conta é sobre os negócios do quadro (os em andamento e os ganhos e perdidos dos últimos
  30 dias), sem os filtros. A taxa segue o **Conta como** de cada etapa (Ajustes › Funil): etapa
  marcada como "Não conta" não tem taxa, e uma etapa tirada do funil que ainda tem negócio aparece
  como coluna, mas não entra na conta.
- **Rolagem:** com mais de três colunas, uma linha acima do quadro avisa para rolar para o lado (são
  as etapas em andamento, com Ganho e Perdido no fim).
- **Arraste** o cartão para mudar de etapa. Ao soltar em **Perdido**, o app pergunta o motivo; sem
  motivo, nada é gravado e o cartão volta. Ao soltar um negócio de compra com imóvel em
  **Proposta**, o Negociador entra: a negociação nasce e a tela avisa com o código dela (ver
  [Quando o Negociador entra](negociacao.md#quando-o-negociador-entra)). Não há "desfazer" por
  tempo: para voltar, arraste o cartão de volta.
- A rota do quadro (`GET /funil/quadro`) também devolve o `proximo_passo_em` do cliente de cada negócio
  (vazio quando não há próximo passo); o cartão ainda não mostra esse prazo.
- O **último sinal** do cartão é o mais recente entre a linha do tempo do cliente e o último clique
  num envio (imóvel, seleção, link), com quantas vezes ele abriu.
- **Toque** no cartão para ver o cliente na coluna da direita, sem sair do Funil. No cartão com
  **abordagem atrasada**, o cliente abre já com a **Mensagem sugerida** pronta.
- Ganhos e perdidos ficam no quadro por 30 dias; os em andamento ficam sempre.

**Direita: o cliente do cartão escolhido.**

- A temperatura com o motivo ("Por que quente: tem visita marcada") e a etapa.
- A **próxima abordagem**, com **Mensagem pronta** (a mensagem sugerida, ver
  [Próxima abordagem](#próxima-abordagem)), **Fazer agora** (abre o WhatsApp do celular com ela e
  registra a abordagem) e **Virar tarefa**.
- **Registrar proposta**: registra a oferta do cliente (imóvel e valor) e abre a negociação em
  Clientes › Negociações — ver [Negociação e mandato](negociacao.md#nova-proposta-e-o-cartão-negociação).
- **Resumir** (quando a IA está liberada), **Criar tarefa** (a abordagem vira tarefa no prazo do
  playbook; sem abordagem, o formulário de agendar), **Abrir conversa** (a conversa do cliente em
  [Conversas](conversas.md)) e **Abrir ficha**.
- **Enviados**: o que foi mandado ao cliente, quando ele abriu o link e quantos cliques deu.

## Documentos do negócio

Cada negócio tem a lista dos documentos que faltam para fechar, com a contagem pronta: **"Documentos 3
de 5"** (3 já chegaram, de 5 na lista). Lista vazia aparece como "Sem documentos nesta lista". A tela
do Negócio ainda vai mostrar a lista; por enquanto ela é lida e mudada pelas rotas abaixo.

- **A lista nasce pronta.** Todo negócio novo (aberto por você, pela Página, pelo "quero vender" ou
  pela demonstração) recebe a lista padrão do tipo dele: uma para **compra** e outra para **venda e
  captação**. Se isso falhar na hora de abrir pelo "novo negócio", o negócio abre assim mesmo e a lista
  vem na primeira leitura. O negócio que já existia antes recebe a lista padrão **vigente naquele
  momento** na primeira vez que alguém abre a lista dele, ou acrescenta, marca, renomeia ou tira um documento
  (se você trocou a padrão antes disso, vale a nova), uma vez só. Quem entra com acesso só de leitura não dispara isso: vê "Sem documentos nesta lista" até
  alguém com acesso de escrita abrir a lista.
- **Você marca, desmarca, muda o nome, tira e acrescenta.** Marcar guarda a data e quem marcou;
  desmarcar limpa as duas. Tirar um item é remoção lógica: ele some da lista e da contagem, e a lista
  padrão não volta, nem se você tirar todos. Acrescentar põe o item no fim. Até 50 documentos por
  negócio, nome com até 120 caracteres.
- **A lista padrão é sua.** Você troca a lista padrão de cada tipo (até 30 itens, sem nome repetido;
  vazia também vale) pela rota de ajustes abaixo; a tela vem junto com a do Negócio. A troca vale para os negócios que ainda não receberam a lista (os novos
  e os antigos ainda não lidos); os que já a receberam a guardam. Enquanto você não muda, vale a lista de fábrica:
  - compra: documentos pessoais do comprador, comprovante de renda, aprovação do financiamento,
    matrícula atualizada do imóvel e certidões do vendedor;
  - venda e captação: documentos pessoais do proprietário, matrícula atualizada do imóvel, IPTU do
    ano, certidões do proprietário e declaração de quitação do condomínio.
- **Só você vê.** A lista é do corretor da conta: o cliente (Portal do Cliente), a Página, a vitrine
  e o negociador humano não a leem. Negócio ou documento de outra conta responde "não encontrado".
- **Só a lista.** O arquivo do documento (anexo), o envio pelo cliente e o lembrete de documento
  faltando ficam para depois.

Rotas: `GET /negocios/:id/documentos` (contagem e itens), `POST /negocios/:id/documentos` com
`{ "nome" }`, `PATCH /negocios/:id/documentos/:doc` com `{ "feito": true }`, `{ "feito": false }` ou
`{ "nome" }`, `PATCH /negocios/:id/documentos/:doc/remover`; a lista padrão em
`GET /ajustes/documentos-padrao?pipeline=compra` e `PUT /ajustes/documentos-padrao` com
`{ "pipeline": "compra", "itens": ["..."] }` (o tipo também vale na query).

O que cada rota devolve: a leitura, a contagem e os itens; criar (`201`) e marcar ou renomear (`200`),
o item e a contagem com a lista; remover (`200`), `{ id, removido: true }` com a contagem e a lista; o
`PUT` da lista padrão, só `{ pipeline, itens, de_fabrica: false }` (sem contagem). Erros, na ordem em que
são checados: `422` para texto com caractere nulo (corpo ou query), antes de qualquer rota, até em negócio
inexistente; `409` para quem é corretor e não tem conta; `400` para quem atende várias contas e não
escolheu a ativa (`X-Conta`), mesmo sem o papel de corretor; `403` sem o papel de corretor; `404` para
negócio ou documento inexistente, removido, de outra conta ou de outro negócio, conferido antes do corpo
(corpo ruim em negócio inexistente é `404`, não `422`, salvo o caractere nulo); `422` para nome vazio ou
com mais de 120 caracteres, `PATCH` sem `feito` nem `nome` (ou `feito` que não é verdadeiro/falso), mais
de 50 documentos no negócio, tipo da lista padrão diferente de `compra` ou `venda_captacao`, e lista
padrão com mais de 30 itens, item inválido ou repetido.

## Temperatura do contato

Cada contato é **frio**, **morno** ou **quente**, sempre com o motivo em uma frase. O app
recalcula quando acontece algo com o contato (cadastro, nota, visita marcada, retorno de visita,
mudança de etapa, atividade concluída, abordagem feita) e, uma vez por dia, esfria quem passou 7
dias sem contato:

| Temperatura | Quando |
|---|---|
| Quente | Negócio em proposta ou documentação (inclui "Proposta recebida" na venda); visita marcada nos próximos 14 dias; retorno de visita com nota 4 ou 5 nos últimos 14 dias |
| Morno | Teve contato nos últimos 7 dias, sem visita marcada; ou retorno de visita com nota 1 ou 2 |
| Frio | Mais de 7 dias sem contato, ou nenhum contato registrado |

O corretor pode trocar a temperatura na edição do contato, com o motivo (confirmar a mesma
temperatura com um motivo também conta como escolha dele). **A escolha vale até surgir um sinal
forte depois dela**: visita marcada, retorno de visita ou negócio que entra em proposta. O que já
existia quando ele escolheu não desfaz a escolha (remarcar uma visita antiga também não), e um
sinal fraco, como uma nota, também não. A
ficha guarda o histórico das últimas mudanças.

**Quem esfriou desde uma data (para quem usa agente):** a ferramenta de listar clientes aceita
"temperatura mudou desde" (`temperatura_desde`, data e hora com fuso). Com a temperatura Frio, ela
responde perguntas como "quem esfriou esta semana?", sempre só da conta em que você está.

## Próxima abordagem

Para cada contato com negócio em andamento, a etapa e a temperatura apontam uma abordagem do
**playbook** (sem linha para essa combinação, não há abordagem): o que fazer, por onde (WhatsApp, ligação, e-mail, visita) e em quanto tempo. O prazo
conta do mais recente entre a entrada na etapa, o último contato e o último "pular".

Na ficha do cliente, a abordagem aparece no cartão **Próximo passo**, com dois botões:

- **Mensagem sugerida** mostra o texto pronto para mandar ao cliente. Com a IA liberada, ela adapta
  a abordagem do playbook ao histórico recente do contato (sem repetir o que já foi mandado; onde
  faltar imóvel ou horário, deixa um espaço como "[imóvel]" para você completar). Sem a IA, aparece
  o texto do playbook como está. Revise antes de enviar: nada sai sozinho.
  - Acima do texto, os **objetivos de um toque** trocam o que a mensagem faz: **Pelo playbook** (o
    padrão, quando há abordagem), **Apresentação**, **Retorno**, **Ainda procurando?** e **Manter
    contato**. Com a IA liberada, ela escreve para o objetivo com o histórico do contato (as mesmas
    regras: sem telefone nem e-mail); sem a IA, aparece um modelo pronto do objetivo para você
    ajustar. Os objetivos funcionam também sem negócio em andamento.
  - **Fazer agora** abre o WhatsApp do cliente com a mensagem e registra a abordagem no histórico
    ("Abordagem por WhatsApp: …"), contando como contato. Uma linha só: não entra em "Enviados ao
    cliente".
  - Contato sem telefone: o botão vira **Copiar texto**, e você registra depois pelo menu **Mais ›
    Registrar abordagem feita**.
- **Virar tarefa** põe a abordagem na agenda: ligação vira ligação, visita vira visita, WhatsApp
  vira mensagem e e-mail vira tarefa, no prazo do playbook (se o prazo já passou, conta de agora),
  ligada ao contato e ao negócio.

No menu **Mais** da ficha:

- **Registrar abordagem feita** anota o que você fez por outro caminho (ligou, encontrou) e conta
  como contato.
- **Pular a abordagem** recomeça o prazo a partir de agora.

### Ajustes › Funil e abordagens

Abaixo das etapas, a tabela de abordagens por etapa e temperatura. O app semeia uma abordagem
para cada etapa da semente e cada temperatura; toque numa linha para mudar o texto, o canal e o
prazo. Etapas criadas pelo corretor começam sem abordagem: use **Nova abordagem**. A etapa continua
na lista de **Nova abordagem** enquanto faltar alguma das três temperaturas; quando ela já tem alguma, o nome diz quais faltam.

### Regras prontas

Em **Ajustes › Avisos** (não mais em Funil e abordagens), a seção **Regras prontas**: cinco regras fixas que você liga e desliga,
uma por linha, com o interruptor, o número de dias (ou de horas, na visita) quando a regra tem um, e a
linha do último disparo ("Último disparo: hoje, 9:12 · 14 nos últimos 30 dias", ou "Ainda não disparou").
Cada mudança grava na hora. Não é um construtor de fluxos: as regras criam **tarefas e avisos no Início** e
**nada é enviado ao cliente sozinho**.

| Regra | Quando dispara | O que faz | Padrão |
|---|---|---|---|
| **Lead novo** | na hora, quando chega um pedido pela sua página (contato novo ou que já existia) | tarefa "Responder <nome>" (para quem já existia, "Novo pedido pela página", com o que veio no pedido; quem já existia e quer vender, "Quer vender um imóvel pela página") para agora e um aviso a você | ligada |
| **Sem resposta** | uma vez por dia | contato com negócio aberto e sem conversa há mais de N dias (desde o último contato ou, se nunca houve, desde o cadastro) vira a tarefa "Retomar contato com <nome>" | ligada, 3 dias (1 a 30) |
| **Visita marcada** | na hora marcada | lembrete a você N horas antes de cada visita (é o mesmo lembrete de Ajustes › Horário de atendimento; desligar aqui é o mesmo que pôr 0 lá) | ligada, 24 horas (1 a 168) |
| **Proposta que vence** | uma vez por dia | proposta ativa (registrada ou enviada) cuja validade vence nos próximos N dias vira a tarefa "Proposta de <nome> vence <data>" e o aviso `proposta_vencendo`; proposta sem validade não avisa | ligada, 1 dia (1 a 7) |
| **Pós-venda** | na hora, quando um negócio é ganho | tarefa "Pedir indicação e depoimento a <nome>" para N dias depois do ganho | **desligada**, 3 dias (0 a 30) |

- **Cada tarefa nasce uma vez só**, mesmo que a regra rode de novo ou o aviso chegue duas vezes. A tarefa
  que você apagou ou concluiu **não volta**. No "Sem resposta", se você falar com o cliente e ele sumir de
  novo, é outro período de silêncio e outra tarefa.
- **Desligar** uma regra mostra "Desligada. Nada novo será criado; o que já foi criado continua no Início."
- "Sem resposta" e "Proposta que vence" rodam **uma vez por dia**, no horário que o administrador da
  instância escolheu para as rotinas do app (rotina "Regras prontas do dia"). Em cada execução, cada conta recebe no
  máximo 200 tarefas novas entre as duas (o teto é somado, não por regra); o que passar fica para a execução seguinte, e só entra se ainda for elegível: o contato segue sem conversa e a proposta segue dentro do prazo. Proposta com validade já vencida não entra. Se o teto estourar de novo, espera mais um dia.
- A validade da proposta é a que o app grava: a da contraproposta enviada (pelo pedido ou, sem ele, a do
  mandato) e a do registro da oferta do cliente, pelo campo **Vale até (opcional)** dos formulários
  Registrar oferta do cliente, Nova proposta e Proposta pela conversa (a oferta vale até o fim do dia
  escolhido). Vale até num dia que já passou não é aceito: o formulário reabre com o aviso "a validade já
  passou". Sem o campo, a oferta fica sem prazo e a regra não avisa.
- **O aviso sai uma vez por proposta, e não se perde.** O app guarda quando o aviso `proposta_vencendo` foi
  publicado. Se a publicação falhar (o aviso não saiu), a tarefa continua no Início e o aviso é tentado de novo
  na execução seguinte, enquanto a proposta estiver dentro do prazo e a regra ligada. Duas exceções: se o app
  não conseguir guardar esse registro depois de publicar, o aviso sai de novo na execução seguinte; e as
  propostas de antes da versão 0.1.74 não têm o registro, então as que ainda estão no prazo recebem um aviso
  a mais na primeira execução depois da atualização.
- **Visita marcada desligada:** o campo de horas fica desabilitado até a regra ser ligada de novo (desligada,
  as horas não ficam guardadas; ao religar, volta o padrão de 24 horas, que você ajusta).

**Para quem desenvolve:** `GET /automacoes` devolve `regras` (cada uma com `chave`, `titulo`, `descricao`,
`ativa`, `dias`, `dias_min`, `dias_max`, `unidade`, `padrao_ativa`, `quando`, `ultimo_disparo_em` e
`disparos_30d`) e não grava nada; conta que nunca mexeu fica com os padrões. `PUT /automacoes/:chave`
recebe `{ ativa?, dias? }` e devolve a regra; chave desconhecida é 404 e número fora da faixa, 422
`DADOS_INVALIDOS` (também `dias` na `visita_lembrete` desligada). Só o corretor (e o admin do app). As tarefas levam `regra_chave` e `regra_alvo` (a chave
de idempotência, única por conta com `regra_chave`, inclusive nas tarefas removidas). A proposta guarda
em `aviso_vencimento_em` quando o aviso `proposta_vencendo` saiu; a rotina publica enquanto ele está vazio e o
grava depois de publicar (o resultado da rotina conta os `avisos` e lista as publicações recusadas em
`falhas`). `POST /negociacoes/:id/propostas` com `validade_ate` no passado responde 422 `DADOS_INVALIDOS`.

**Quando as etapas e abordagens padrão entram na conta.** Ao iniciar, o app prepara toda conta ativa
que ainda não tem etapas nem abordagens. A conta criada depois disso é preparada na primeira vez que
uma tela do funil (Funil, Ajustes › Funil e abordagens, a ficha do cliente) abre, por um pedido de
gravação próprio (`POST /funil/preparar`), na primeira leitura das etapas (`GET /funil/etapas`, para
um assistente ou integração que só lê não ver o funil vazio), ou no primeiro negócio criado. Sem conta
escolhida (quem atende várias contas) ou com acesso só de leitura, a leitura das etapas não grava e a
tela prepara pelo pedido próprio; as outras leituras nunca gravam.

## Início (até a 0.1.80, Hoje)

**Início** (o item do menu se chamava **Hoje** até a versão 0.1.80) responde "o que eu faço agora". Ela
vem em duas colunas: à esquerda, os atalhos, "Precisa de você" e Primeiros passos; à direita, a fila e,
embaixo, a agenda de hoje, o dinheiro do mês e a Dica. No celular, sem abas, tudo numa
só rolagem: os atalhos do dia (**Criar · Imóveis · Assistente**, e **Conversas** antes deles só com os [recursos congelados](README.md#recursos-congelados) ligados), "Precisa de você", a fila do dia em
linhas compactas (ou a Agenda dos próximos 14 dias, quando ela está escolhida: a Agenda troca só o
bloco da fila), os demais blocos da coluna esquerda (Primeiros passos, enquanto houver passo a
fazer, o aviso de CRECI e o banner da conta de demonstração, quando existem) e, embaixo, o
contexto: a agenda de hoje e a Dica do Assistente (o período, as taxas e o dinheiro vêm antes de "Precisa de você"). Ao girar o aparelho ou redimensionar a
janela, a tela se redesenha com a estrutura certa. Com o Assistente aberto, a tela volta às três
colunas (no celular, em abas). O endereço `/hoje` também abre a tela.

**À esquerda:**

- As abas **Hoje · Agenda** (a Agenda é a lista dos próximos 14 dias), o dia por extenso e o estado
  do Mensageiro (por enquanto, "ainda não disponível": ele chega com o WhatsApp).
- **Precisa de você**: só as negociações que esperam a sua decisão (as que o Negociador passou a
  você, ou com uma oferta do cliente esperando resposta), cada uma com o motivo em uma linha e o
  botão **Assumir**. A que o Negociador passou tem a etiqueta **Negociador** antes do motivo; quando
  ele chegou ao limite diário de respostas ([Agentes](agentes.md#negociador-limite-diário-e-uso)), o motivo diz isso. Com
  **Assumir**, você passa a conduzir a negociação e ela abre em Clientes › Negociações; se o
  Negociador atendia a conversa do cliente, a conversa também passa a você e é ela que abre. A lista
  mostra até 20 negociações. Os clientes quentes sem resposta ficam na fila do dia.
- **Primeiros passos · x de 5**, com as bolinhas de progresso e um **Fazer** em cada passo pendente:
  dar nome à conta, informar o seu telefone, conectar o Instagram, cadastrar o primeiro imóvel e
  publicar a Página. Some quando os 5 estão feitos. Quando o WhatsApp e o Mensageiro existirem, os
  passos deles entram aqui.
- O CRECI **não** é um passo: sem ele, aparece só o aviso discreto *"Adicione seu CRECI ao perfil para
  que ele apareça nos anúncios"*, com o atalho **Ajustes › Seu perfil** (o CRECI jurídico da conta também vale).
- Nas contas de teste ainda sem contatos, o convite para **Gerar dados de demonstração**.

**No centro**, a **fila do dia** em cartões, na ordem do mais urgente, com cada cliente uma vez só
(no motivo mais urgente):

1. **Quentes sem resposta**: quente e mais de um dia sem contato.
2. **Abordagens atrasadas**: o prazo do playbook passou.
3. **Visitas de hoje e amanhã**.
4. **Tarefas automáticas**: as tarefas que uma [regra pronta](#regras-prontas) criou e cuja hora chegou
   (inclusive as atrasadas).
5. **Propostas recebidas**: a última proposta da negociação é do comprador e ainda não foi respondida.
6. **Próximos passos vencidos** (retorno vencido).
7. **Peças aguardando**: peças do Estúdio aprovadas e ainda sem data para publicar.
8. **Autorizações vencendo**: autorizações de venda assinadas que vencem nos próximos 30 dias (a mesma
   janela do aviso de autorização vencendo).

**Dia e hora no fuso da conta.** O "hoje" e o "amanhã" do chip da visita, as horas da fila, da Agenda e
das Conversas e os horários livres que a marcação de visita oferece seguem o fuso da conta (o mesmo com
que a fila do dia é montada), mesmo com o computador em outro fuso (viagem, VPN). As páginas do cliente
(seleção e portal) seguem no fuso de quem as abre.

Cada cartão traz o chip do **motivo** (Sem resposta, Abordagem atrasada, Visita hoje ou amanhã,
Proposta recebida, Retorno vencido, Peça aguardando, Autorização vencendo), a temperatura do cliente
(quando há), o nome, o motivo em uma linha, **um** botão principal, um secundário e o "Mais", onde
**Agora não** tira o cliente da fila pelo resto do dia (no fuso da conta), em qualquer motivo com
cliente, e o prazo da abordagem recomeça a contar de agora. No dia seguinte ele volta normalmente;
**Fiz** desfaz o adiamento. Peças, autorizações e "Precisa de você" não são afetados:

| Motivo | Botão | Secundário | No "Mais" |
|---|---|---|---|
| Sem resposta | **Fazer agora** (abre a ficha com a mensagem sugerida) | **Falar com <nome>** (a conversa dele) | Agora não |
| Abordagem atrasada | **Fazer agora** | **Falar com <nome>** | **Fiz** (registra a abordagem feita), Agora não |
| Visita | **Abrir** (a ficha do cliente) | **Falar com <nome>** | **Visita feita**, Agora não |
| Tarefa automática | **Abrir tarefa** (a ficha do cliente; sem cliente, a Agenda) | **Feito** (conclui a tarefa) | Agora não |
| Proposta recebida | **Responder** (abre a negociação) | **Registrar proposta** | Agora não |
| Retorno vencido | **Abrir** | **Falar com <nome>** | Agora não |
| Peça aguardando | **Revisar** (abre a peça no Estúdio) | — | — |
| Autorização vencendo | **Abrir** (o imóvel, na autorização) | — | — |

O cartão da tarefa automática traz o ícone de raio, o selo **Automático**, o chip da regra que a criou
(por exemplo "Sem resposta · 3 dias"), o título da tarefa e, em uma linha, por que ela nasceu.

Aparecem 8 cartões; o resto fica em **Mais N para depois**. O WhatsApp abre na ficha, no clique do
**Fazer agora** de lá: o Início e a visão Funil só levam até a mensagem pronta (e ela só é gerada se o contato
tiver abordagem). Fila vazia mostra "Nada urgente agora" com os botões **Cadastrar um cliente** e **Importar planilha**; na conta sem nenhum cliente (`tem_cliente` de `GET /inicio`: nenhum contato, removidos não contam), também um cartão cinza com o selo **Exemplo** ("Responder Marina"), que nunca é gravado nem clicável. Com clientes cadastrados, num dia só tranquilo, sem o exemplo, mesmo que os Primeiros passos estejam por fazer.

**À direita:**

- **Agenda de hoje**: o que está pendente hoje, por horário, até 20 compromissos. Sem nada marcado, diz "Nada marcado para hoje"; na conta sem nenhuma atividade (`tem_atividade` de `GET /inicio`: nenhuma atividade de qualquer status e dia, removidas não contam; não é a regra da fila, que olha clientes), mostra também o cartão **Exemplo** ("15h visita com João, Rua das Flores") e o botão **Agendar visita**, que abre o formulário de nova visita. **Ver agenda** troca o centro pela lista
  dos próximos 14 dias (ver [Clientes, negócios e agenda](clientes-e-agenda.md#agenda)), e **Voltar
  para a fila** desfaz. O endereço `/agenda` abre o Início direto na agenda.
- **Conversão e dinheiro** (I3): o período (**30 dias**, **90 dias** ou **12 meses**, no endereço), as quatro taxas com a fração ("5,3% · 2 de 38"), a tabela **Da visita à Página até a venda**, o aviso "N decisões esperam você. Os agentes resolveram outras N hoje." com o botão **Ver**, que abre [Para você](agentes.md#a-tela-para-você) e o dinheiro do mês (**Vendido**, **Comissão fechada** e **Comissão prevista**, cada um com a contagem). Como cada número é contado: [Números › O Início: conversão e dinheiro](desempenho.md#o-início-conversão-e-dinheiro-i3). A Página dos últimos 30 dias e **De onde vêm** saíram do Início: a Página mostra as visitas, e a Conversão, o caminho por origem.
- **Dica do Assistente**: uma sugestão a partir do que está na tela e um botão só: com uma **ação**
  quando há o que fazer, o botão da ação; sem ação, **Perguntar ao Assistente**. Com ação: com um quente sem resposta, **Criar o lembrete** (uma ligação daqui a 1 hora para
  responder a ele); com uma abordagem atrasada, um retorno daqui a 2 horas; com uma peça aprovada
  sem data, **Agendar a peça** (amanhã às 18 h no fuso da conta, a mesma hora do resumo que você confirma). O botão pede confirmação ("Posso fazer isto?") e só
  então executa, pela mesma rota de sempre (a atividade entra na agenda; a peça é agendada). Sem
  ação (o primeiro passo ainda não feito, ou "nada urgente"), **Perguntar ao Assistente** abre o
  Assistente já com a dica como pergunta; quando a IA não está liberada, esse botão fica desligado,
  com a nota "IA indisponível agora" embaixo. O botão de uma ação não usa IA e funciona igual com a
  IA fora do ar. Sem IA, uma faixa no alto do centro avisa; o resto do Início funciona.

Tudo vem numa chamada só (`GET /inicio`), relida a cada vez que você entra no Início ou troca de conta. Ao trocar de conta, o Início mostra
"carregando" até chegarem os dados da conta nova (nada da conta anterior fica na tela); se a
releitura falhar, aparece o erro com **Tentar de novo** no lugar dos dados; se a resposta for 403 ou 404, aparece **Não encontrado**.

As passagens do Mensageiro e os frios que reagiram a um envio entram com o WhatsApp e com os envios
rastreados.

**Para quem desenvolve:** `GET /inicio` devolve `fila` (cada item com `tipo`, `contato_id` — nulo na
peça e na autorização —, `negociacao_id`, `peca_id` ou `imovel_id` conforme o tipo), `passagens` (com
`conversa_id` quando o Negociador atende a conversa) e `dica` (`texto` e `acao` já conferida pelo
`validarAcao` do Assistente: `rota` e `corpo` da execução, ou nulo), `tem_cliente` (a conta tem algum contato), `tem_atividade` (a conta tem alguma atividade, de qualquer status; removidos não contam) e `pagina_30d` (`visitas`,
`cliques_whatsapp` e `contatos` da Página nos últimos 30 dias, os mesmos da tela Página; `null` com a
página fora do ar; visitas e cliques `null` enquanto a medição não foi ligada — ver
[Medição](minha-pagina.md#medição)). Assumir é `POST
/negociacoes/:id/assumir` e, com conversa, `POST /conversas/:id/assumir`; "Agora não" é `POST
/abordagens/:contato/adiar`.
