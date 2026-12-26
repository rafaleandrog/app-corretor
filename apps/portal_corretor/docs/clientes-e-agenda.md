---
titulo: Clientes, negócios e agenda
descricao: Cadastro de contatos, negócios no funil, atividades, importação e exportação de planilha.
---

# Clientes, negócios e agenda

Tudo aqui é da conta do corretor: ninguém de outra conta vê, abre ou altera. Um endereço de
contato, negócio ou atividade de outra conta responde "não encontrado".

## Clientes

**Clientes** tem três abas, cada uma na largura toda e com uma fileira de filtros: **Lista** (a que abre),
**Funil** e **Negociações**. A aba fica no endereço (`/clientes?visao=funil`, `?visao=negociacoes`).

A **Lista** é uma tabela, uma linha por pessoa, com cinco colunas:

- **Cliente:** o nome e, embaixo, por onde chegou.
- **Etapa:** a etapa do negócio em andamento (ou o estado do lead) e a temperatura.
- **O que procura:** o perfil de busca em uma linha; sem perfil, o interesse anotado no cadastro.
- **Próximo passo:** o combinado e o prazo ("hoje, 18h", "amanhã", "sáb, 10h", "19 jan"; **atrasado** quando a
  data passou), no fuso da conta. É só o que você escreveu: a abordagem sugerida pelo app não entra aqui, então um
  cliente com "—" pode estar com abordagem atrasada no Início e na ficha.
- **Último contato:** há quanto tempo.

No celular, cada cliente ocupa duas linhas: o nome, e a etapa com o próximo passo; o prazo e a temperatura vêm
na linha do nome ou, quando não cabem, logo abaixo dele. O telefone e o papel estão na ficha.

**A ficha é uma página.** Clicar numa linha (ou num cartão do Funil) abre o cliente no lugar da lista: a **ficha** à
esquerda, em seis abas, e, à direita, o **próximo passo**, as **tarefas** e o **contato** (ver
[Ficha do contato](#ficha-do-contato)). O **Voltar** do cabeçalho devolve a aba com a busca e os filtros como estavam, e o voltar do navegador também.
A Lista volta com as páginas que o **Mostrar mais** tinha aberto, relidas na hora, e com o último cliente visto na tela; o Funil volta com o cartão dele à vista.
`J` e `K` passam ao próximo e ao anterior da lista sem voltar a ela. O cliente aberto fica no endereço
(`/clientes?item=<número>`): recarregar ou abrir o link guardado reabre o mesmo cliente. O endereço antigo
(`/clientes/<número>`) continua funcionando.

No cabeçalho, a frase diz quantos clientes há na conta e quantos estão com o retorno vencido ("6 clientes. 1 com retorno
vencido."), igual nas três abas. O **⋯** tem **Importar clientes** (planilha ou contatos do celular), **Exportar a
lista** (a planilha com todos os clientes da conta, sem os filtros) e **Colar uma conversa**. O cadastro rápido é o
**Criar › Novo cliente**.

**Conta sem nenhum cliente.** No lugar da tabela, a Lista ensina em vez de ficar em branco: "Seus clientes aparecem
aqui", uma frase do porquê e um cartão cinza com o selo **Exemplo** (uma ficha de mentira, que nunca é
gravada nem abre ficha), com os botões **Novo cliente** e **Importar clientes**. O exemplo some
assim que existe um cliente, e não aparece quando a lista está vazia só por causa de busca ou filtro.
O mesmo vale, para conta sem registro do tipo, no Início (a lista Para você só em conta sem nenhum cliente e Hoje na agenda só em conta sem nenhuma atividade), no Funil (só sem nenhum negócio, em qualquer funil e etapa, ganhos e perdidos inclusive), em Imóveis, no
Estúdio e na Página antes de publicar.

**Novo cliente** abre numa janela por cima da tela em que você está (pelo **Criar**, pela tecla **C**, pelo vazio da Lista
ou pelo endereço `/clientes?criar=cliente`). A caixa **A pessoa aceitou receber mensagens** vem desmarcada, com a dica
"Você só guarda o contato de quem sabe disso (LGPD)". Marcada, o app registra o consentimento (canal "cadastro manual",
confirmado por você) na mesma hora do cadastro e na linha do tempo; desmarcada, o cliente fica "sem consentimento
registrado" na ficha e você registra depois. Nunca impede de salvar. A rota `POST /contatos` aceita o campo opcional
`consentimento` (verdadeiro ou falso; outro tipo é recusado).

- **Lista**: os contatos da conta, 50 de cada vez e em ordem alfabética. **Mostrar mais** traz os 50 seguintes.
- **Funil**: o quadro por etapa (arrastar muda a etapa); clicar num cartão abre a ficha do cliente — ver
  [Funil, temperatura e fila do dia](funil.md). Os endereços antigos `/funil` e `/clientes?visao=quadro` abrem
  esta aba.
- **Negociações**: as propostas e contrapropostas de cada negociação, com o mandato — ver
  [Negociação e mandato](negociacao.md#as-telas-da-negociação).

Na **Lista**:

- **Busca** por nome ou telefone (o e-mail também encontra). O telefone pode ser digitado como a tela o mostra
  — `(61) 90000-1101`, `90000-1101`, `+55 61 90000-1101` — ou só em números.
- **Filtros prontos**, um de cada vez:

  | Filtro | Quem aparece |
  |---|---|
  | Novos | Cadastrados nos últimos 7 dias |
  | Sem contato | Sem contato registrado há mais de N dias, o N de **Ajustes › Horário de atendimento** ("Cliente parado depois de"); para quem veio de planilha, conta a partir da importação |
  | Quentes | Temperatura quente (escolher uma temperatura no filtro tira este, e vice-versa) |
  | Retorno vencido | O próximo passo combinado já passou da data |

  **Todos** desliga o filtro pronto. Com um filtro ligado, uma linha diz o que ele quer dizer e quantos clientes passaram.
- O botão **Filtros** abre o resto e mostra quantos estão ligados: **papel** (comprador ou proprietário), **etapa** (o
  estado do lead, com quantos clientes há em cada um: Novo · Em atendimento · Visita · Proposta · Fechado · Perdido;
  ver [Estado do lead](#estado-do-lead), abaixo), **temperatura** e **origem** (por onde o contato chegou). Tudo combina
  com a busca e com o filtro pronto.
- **Perdidos por um motivo:** quem chega por Números › **Ver os N clientes** vê um aviso com o motivo e **Tirar o filtro**.
- A busca e os filtros ficam no endereço da página: dá para voltar ou guardar o link.
- **Criar › Novo cliente**: **Nome** e **WhatsApp ou telefone** (os dois obrigatórios), **E-mail**, **O que procura**,
  **Anotação** (os dois viram as observações do contato), **Como chegou** e **Comprador · Proprietário** (um dos dois). A
  faixa de preço, os bairros e o prazo o Mensageiro preenche a partir da conversa. O telefone é guardado no formato
  internacional (`+55…`); sem o `+`, o app assume Brasil. Salvo, a janela diz quem foi cadastrado e oferece **Abrir a
  ficha**; você continua na tela em que estava, e a Lista, o Funil, o Início e a Agenda abertos se atualizam. Com **Criar
  outro em seguida** marcado, o formulário volta vazio (a caixa do consentimento desmarcada). Se o app recusar (telefone
  inválido, por exemplo), o que você digitou fica e a mensagem aparece no alto; se o telefone já for de outro contato,
  **Abrir <nome>** abre a ficha dele (ou **Corrigir**). Clicar fora não fecha a janela; **Cancelar**, o **×** e o Esc fecham e
  descartam. **Colar uma conversa e deixar o Mensageiro cadastrar** fica embaixo da janela.
- **Papéis de rede** (investidor, parceiro, fornecedor) não se escolhem no filtro nem no cadastro;
  quem já os tem (por planilha ou edição na ficha) continua com eles, e a ficha os mostra.

### Duplicatas

Na mesma conta não existem dois contatos ativos com o mesmo telefone. Ao cadastrar ou editar com
um telefone que já existe, o app recusa e, em geral, diz o nome de quem já tem aquele número: no
**Novo cliente** e no **Editar o cadastro** da ficha, **Abrir <nome>** abre a ficha de quem já tem o número,
e **Corrigir** volta ao que você digitou. No formulário do **Editar o cadastro**, clicar fora ou apertar Esc também cancela e descarta o que foi digitado, como o **Cancelar**. Se a gravação falhar por rede ou erro do servidor, antes de salvar de novo confira na lista se o registro já não entrou, porque o servidor pode ter gravado antes de a resposta se perder. Contato removido libera o telefone.

### Colar uma conversa no Novo cliente rápido

No celular, os contatos chegam por conversa fora do app. Em vez de digitar, você cola a conversa e o
**Mensageiro** monta o cadastro (nome, telefone, interesse, de onde veio, anotação). **Nenhum contato é gravado até
você conferir e confirmar.** A tela é o item **Colar uma conversa**, no **⋯** de Clientes (ou o link no fim da janela Novo cliente): ela mostra o aviso de que o
texto vai ao Mensageiro, espera o cadastro sugerido, deixa você conferir e só então grava; estas são as rotas que ela usa (todas do
corretor da conta, nenhuma é ferramenta MCP):

- `POST /entradas/conversa-colada` com `{ "texto": "...", "ciente_envio_ia": true }`. O texto vai ao Mensageiro,
  que roda na conta de IA do corretor, por isso a tela mostra o aviso antes e `ciente_envio_ia` registra que
  você viu. Sem `ciente_envio_ia: true`, texto vazio ou com mais de 2000 caracteres, a resposta é 422 e nada
  sai. Com o Mensageiro desligado, a resposta é 409 na hora ("O Mensageiro não está ligado. Preencha o
  cadastro à mão.") e nada é gravado. Deu certo: 202 com `{ id, estado: "a_planejar" }`.
- `GET /entradas/:id` mostra em que ponto está. `a_planejar`: o Mensageiro ainda trabalha, consulte de novo
  ou preencha à mão. `proposta`: vem o `cadastro_sugerido`, o `duplicado_de` (o contato que já tem aquele
  telefone, ou nulo) e o `aviso_lgpd` ("Cadastre só quem autorizou o contato."). `executada`: já confirmada, com o
  `contato_id`. `escalada`: o Mensageiro não conseguiu, com o `motivo`; preencha à mão.
- `POST /entradas/:id/confirmar` com o cadastro como você o deixou (`nome` e `telefone` obrigatórios;
  `interesse`, `anotacao`, `origem_id`, `consentimento`). Grava pelas mesmas regras do cadastro manual: telefone
  que já existe **junta ao contato** (200, `junto: true`; o que o contato já tinha fica, o que veio entra na
  nota), a origem é gravada (sem `origem_id`, vale a que o Mensageiro viu ou "outro") e o consentimento só
  é registrado se você marcar. Confirmar duas vezes devolve o mesmo contato (`repetido: true`). Ao confirmar,
  o texto colado é apagado do app; a conversa que ninguém confirma perde o texto em 30 dias.

O texto colado fica numa linha própria; o registro da entrada (o envelope de "Para você") guarda só o
ponteiro, nunca o texto. O app entrega ao Mensageiro apenas o texto colado, como texto de terceiro, sem juntar mandato,
comissão nem dados de outro cliente. Depois da confirmação ele não alcança mais a entrada. A entrada colada só existe na conta ativa: de outra conta, a
resposta é "não encontrado".

### Ficha do contato

A ficha é a página do cliente, em duas colunas. O **cabeçalho** traz o nome, uma frase com a temperatura, o estado do
lead, por onde chegou e o último contato, e as ações:

- **Mensagem:** abre a aba **Conversa** (`?secao=conversa`); a conversa só é criada em **Iniciar conversa**.
- **No menu ⋯:** Ligar, Abrir o WhatsApp e Mandar um e-mail (quando há telefone ou e-mail), **Marcar visita**, **Enviar
  uma seleção de imóveis**, **Mudar de etapa**, **Editar o cadastro** e **Marcar como perdido**, que pede o motivo e leva o
  negócio à etapa de perda. As duas de negócio só aparecem com um em andamento; com mais de um, levam à aba Negócio
  para você escolher qual (ali, cada negócio em andamento tem **Marcar como perdido** no ⋯ do próprio cartão). No celular, **Mensagem** também fica no menu.

**À esquerda, o cliente.** No alto, a **faixa** com Etapa, O que procura, Imóvel em foco e Próxima visita ("—" quando não
há; no celular, só na Visão geral). Embaixo, seis abas: **Visão geral · Atividade · Imóveis · Negócio · Conversa · Dados**.
A ficha abre na **Visão geral**; a aba aberta fica no endereço (`?secao=`) e volta ao recarregar. A Conversa mostra no
nome quantas mensagens não foram lidas. Os endereços das abas antigas continuam valendo: Resumo abre a Visão geral;
Linha do tempo, a Atividade; Enviados, a Imóveis; Negócios, a Negócio. Se um cartão não carregar, ele mostra **Tentar de
novo** e os outros seguem.

- **Visão geral:**
  - **Como chegou até você:** só enquanto o cliente é novo (veio da Página e ainda não teve o primeiro contato).
  - **Resumo:** as observações do cadastro, a temperatura com o motivo (e se foi marcada por você) e o que o cliente
    procura, em etiquetas. **Resumir com IA** resume o histórico na hora, em até três frases; o resumo não fica gravado.
    Sem a IA liberada, o botão fica desligado com "IA indisponível agora".
  - **Imóveis que combinam:** até três, com **Enviar** (ver [abaixo](#imóveis-que-combinam-com-o-cliente)).
  - **Últimas atividades:** as três mais recentes, com **Ver toda a atividade**.
- **Atividade:** **Registrar um contato** é um campo: escreva e aperte Enter (nota de até 5.000 caracteres, guardada
  inteira). Se a gravação falhar, o texto fica no campo. Abaixo, tudo o que aconteceu, um cartão por dia, com o ícone e o
  nome de quem fez (você, o cliente, o app ou o agente) e a hora. O registro do Porteiro aparece com o nome dele. Um pedido
  pelo formulário que chegou com nome diferente do cadastro não leva o nome do cliente: mostra o nome digitado no
  formulário (ou "Formulário da página"). Os filtros são **Tudo · Mensagens · Visitas · Propostas ·
  Anotações**. Em **Propostas** entram as ofertas e os aceites que o cliente mandou pelo portal; o que você registra na
  negociação não vai para a linha do tempo e fica na aba **Negócio**, em **Negociação**. **Mostrar atividades mais antigas** abre mais 15, até os 50 registros mais recentes. Quando a tarefa veio de
  um agente e o registro não diz qual, aparece "Agente".
- **Imóveis:**
  - **Combinam com o que procura:** a lista inteira, com **Enviar**.
  - **Enviados:** imóveis, arquivos e mensagens, com a data, a abertura e os cliques do link e, quando o cliente reagiu
    numa seleção, o que achou. **Registrar envio** anota o que você mandou (por e-mail ou pessoalmente, o registro não
    exige imóvel anunciável; só o cartão pelo WhatsApp exige). Ver [Enviados ao cliente](desempenho.md#enviados-ao-cliente).
  - **Seleções:** cada uma com a validade, os códigos de todos os imóveis dela (com a reação dos que têm), **Copiar link** e, no menu, **Revogar**; **Nova seleção** no rodapé
    (ver [Seleções e Portal do Cliente](selecoes-e-portal.md)).
- **Negócio:**
  - **Negócio** (um cartão por negócio): a etapa (com a chance dela, em andamento), o valor, a **comissão deste negócio** e o imóvel.
    **Mudar etapa**, **Editar valores** e, no rodapé, **Novo negócio**. O negócio em andamento tem **Marcar como perdido** no ⋯ do cartão. **Editar valores** abre no próprio cartão os três
    campos **Valor do negócio (R$)**, **Comissão deste negócio (%)** e **Comissão deste negócio (R$)**: ao digitar num, o
    outro de comissão é recalculado na hora; **Salvar** grava, **Cancelar** desfaz (ver
    [Comissão prevista](#comissão-prevista)). A comissão fica só com você.
  - **Negociação:** a última oferta com a diferença para o pedido, de quem é a vez e quem negocia, com **Abrir a negociação** e **Nova proposta**.
  - **Visitas:** as marcadas e as feitas. A que já passou, ainda sem retorno, mostra **Registrar o retorno** (nota, o que o cliente achou
    e se vai ao proprietário); no menu, **Marcar como feita**. Em "Não compareceu", o retorno fica no ⋯. A visita marcada sem imóvel também recebe o retorno, que fica só na
    linha do tempo: depois de feita, a ação continua no ⋯. **Marcar visita** abre a janela com o cliente já escolhido.
  - **Documentos:** o que falta receber para o negócio, com **Marcar recebido**, **Acrescentar documento** e, no menu,
    voltar para "Falta" ou **Remover**. É uma lista sua: não guarda arquivo e não pede nada ao cliente. A lista padrão já
    vem quando o negócio é criado; o negócio antigo, ainda sem lista, a recebe na primeira vez que ela é lida, por exemplo
    ao abrir a aba (ver [Documentos do negócio](funil.md#documentos-do-negócio)).
- **Conversa:** a conversa do cliente, com o mesmo painel da tela [Conversas](conversas.md) (cabeçalho com quem atende, **Assumir**, mensagens, compositor). Sem conversa, a aba mostra "Ainda não há conversa com <nome>", um cartão de exemplo e **Iniciar conversa**: abrir a aba não cria a conversa, só **Iniciar conversa** cria. Com conversa, abrir a aba a marca como lida, como na tela Conversas, e o número some do rótulo da aba. O topo da conversa fica em cima, as mensagens enchem o meio e rolam por dentro, e o compositor fica fixo no rodapé da coluna. No celular (até 900px) a aba rola inteira e o compositor fica no fim da conversa, não fixo.
- **Dados:**
  - **Cadastro:** nome, WhatsApp, e-mail, origem e campanha, papel e data. **Editar o cadastro** não deixa o contato sem
    telefone e sem e-mail ao mesmo tempo.
  - **O que procura:** finalidade, tipo, regiões, preço, quartos, vagas e área. É o que decide os imóveis que combinam e os
    marcados numa seleção nova.
  - **Portal do cliente:** o link, o último acesso e **o que falta do cliente** (ver
    [Portal do Cliente](selecoes-e-portal.md#portal-do-cliente)).
  - **Privacidade:** o **consentimento** (registrar ou revogar), **Exportar os dados** (a planilha dos contatos da
    conta) e **Remover o cliente** (o contato sai das listas, mas não é apagado). Quem pediu contato pelo formulário da
    página aparece como "Declarou o consentimento na sua página": a declaração não vale como consentimento até você
    confirmar com o cliente e tocar em **Registrar o consentimento**. Contato com negócio ou negociação em andamento não pode ser removido: encerre antes (na
    negociação, o aviso traz **Abrir a negociação**).

**O que acontece ao remover um cliente.** Tudo de uma vez, ou nada: as atividades por fazer dele são **canceladas**, a
conversa é **arquivada**, o que esperava a sua decisão em Para você é **encerrado** e o portal e as seleções param de
abrir. Nada é apagado: o que já foi feito continua no histórico, que ganha a linha "Cliente removido" com o que foi fechado.
Quem administra o app pode restaurar o cliente na **Lixeira** da plataforma: ele volta com o cadastro e o histórico, mas as
atividades continuam canceladas, a conversa arquivada (reabre sozinha se ele escrever), as decisões encerradas e os links
revogados; marque e envie de novo o que ainda valer. O que ficou aberto de clientes removidos antes desta regra não aparece
mais no Início, na agenda, em Conversas nem em Para você, e não entra nas contagens.

**À direita, o que fazer** (no celular, o Próximo passo abre a tela e os outros dois ficam no fim):

- **Próximo passo:** a próxima abordagem do playbook (o que fazer, até quando, por onde e a etapa), ou o passo **combinado**
  por você, e o que o cliente lê no portal. O botão é **Mensagem sugerida**, que traz o texto pronto (ver
  [Próxima abordagem](funil.md#próxima-abordagem)); havendo abordagem, ao lado fica **Adiar**, que a pula. No ⋯:
  **Combinar próximo passo**, **Fiz** (registra a abordagem feita) e **Virar tarefa**. Com a mensagem sugerida aberta,
  **Adiar** vai para o ⋯. O prazo que já passou diz quando era ("Atrasado, era 03/12, 9h"), aqui e nas **Tarefas**. As datas
  e as horas são as do fuso da conta, inclusive no formulário do combinado.
  Combinado só com a data, sem o texto, aparece como "Próximo passo combinado", com o prazo.
  - **Decisão pendente:** quando uma negociação do cliente espera você ("aguardando o corretor"), o cartão diz isso, com
    a última oferta do comprador e o prazo, se houver, e o botão vira **Decidir**, que abre a negociação. **Mensagem
    sugerida**, **Combinar próximo passo** e, havendo abordagem, **Fiz**, **Virar tarefa** e **Adiar** ficam no ⋯.
    Se as negociações não puderem ser lidas, o cartão avisa que não deu para conferir e oferece **Tentar de novo**; o resto dele segue.
  - **Sem abordagem** (sem negócio em andamento, ou sem linha do playbook para a etapa e a temperatura dele): **Adiar**,
    **Fiz** e **Virar tarefa** não aparecem, e a mensagem sugerida começa pelo objetivo **Retorno** (troque nos objetivos
    de um toque: Apresentação, Retorno, Ainda procurando? e Manter contato). Sem nada combinado, o botão é
    **Combinar próximo passo** e a **Mensagem sugerida** fica no ⋯.
  - Sem a IA liberada, a mensagem vem do texto do playbook ou do modelo do objetivo.
  - **Combinar próximo passo** define o passo combinado, que é nota sua e nunca aparece para o cliente, e o campo
    **Para o cliente** (opcional, até 120 letras), que aparece no topo do portal, por exemplo "Visita sábado às 10h".
    No histórico do cliente entra "Próximo passo: <texto>"; combinado só o dia, "Próximo passo combinado para
    31/12/2026", no fuso da conta.
- **Tarefas:** as abertas; marcar a caixa conclui. Em **Nova tarefa**, escreva e aperte Enter: ela fica para hoje às 18h ou,
  passada a hora, amanhã às 9h, e o aviso diz para quando ficou. O ícone **Agendar** abre a janela com o cliente já
  escolhido: tarefa, ligação, reunião, retorno, mensagem ou visita. O que você cria para este cliente ali, no **Criar** ou
  pelo Assistente aparece na hora, sem mudar de aba nem perder o que estava em edição. As já feitas ou canceladas ficam na
  seta do cartão.
- **Contato:** telefone, e-mail, por onde chegou e o consentimento.

Vindo do **Fazer agora** do Início, a ficha abre com a **Mensagem sugerida** já carregada no **Próximo passo** (o endereço
traz `?sugerir=1`), e o **Fazer agora** dela abre o WhatsApp. No Funil, tocar num cartão com **Abordagem atrasada** faz o
mesmo. Sem abordagem, ou abrindo o cliente por outro caminho, nada é gerado sozinho.

Um cliente de outra conta, aberto por um link ou pelo endereço, mostra "Não encontrado".

### Imóveis que combinam com o cliente

A ficha mostra os imóveis da sua carteira que combinam com o que o cliente procura: até três na **Visão geral** e a lista
inteira na aba **Imóveis**. **Enviar** registra o envio pelo WhatsApp e copia a mensagem com o link; o botão
daquele imóvel fica ocupado até a data do envio aparecer no lugar dele. Sem o que o cliente
procura preenchido, o cartão pede para preencher (a resposta vem de `GET /contatos/:id/imoveis-que-combinam`). Criada
uma seleção para o cliente, o cartão se atualiza.

- **A regra** é a mesma dos [clientes que combinam](imoveis.md) com um imóvel: cada critério do
  **perfil de busca** (tipo, região, preço, quartos, vagas, área) precisa bater; critério em branco
  não conta. A região é comparada com o bairro e a cidade sem diferença de maiúscula; o acento
  também não conta quando a região é uma palavra inteira deles. Sem nenhum
  critério preenchido, a resposta avisa que o perfil está vazio.
- **Quais imóveis:** os da sua conta que a **Nova seleção** aceita, ou seja, ativos ou reservados com
  autorização de venda vigente. Vendidos e removidos ficam fora.
- **Ordem:** do mais recente ao mais antigo (todo imóvel da lista bate todos os critérios informados).
- **Já enviado:** o imóvel continua na lista, com a data do último envio, avulso ou dentro de uma seleção.
- **Limite:** até 20 imóveis, procurando em até 10.000 anunciados. Se sobrou imóvel sem olhar, a
  resposta avisa.

## Datas e vínculos aceitos

- **Datas:** o dia tem de existir e o ano ficar entre 1900 e 2100. Vale para o próximo passo, a tarefa, a visita, a
  validade da proposta, o agendamento no Estúdio, os filtros de data do endereço, o período dos Números e o que os
  agentes marcam. 31/02 é recusado, em vez de virar 3 de março; 29/02 passa nos anos bissextos. A recusa (422) do
  próximo passo, da tarefa, da visita e da validade diz o nome do campo na tela e pede para conferir o dia e o ano;
  um texto que não é data recebe o nome técnico do campo e o formato, para quem integra.
- **Assistente:** o que ele propõe não passa por essa recusa quando o dia não existe: a proposta já mostra a data
  calculada (31/02 aparece como 3 de março), para o corretor conferir antes de confirmar.
- **Data antiga:** a que já estava gravada fora dessa faixa continua aparecendo, e o cadastro continua editável
  enquanto ela não mudar.
- **Vínculos:** ao criar atividade, um número de cliente ou de negócio que não é um número de cadastro é recusado
  (422). O do imóvel é conferido só ao abrir negócio ou marcar visita. Sem o campo, ou vazio, fica sem vínculo.

## Negócios e funil

Um negócio é uma oportunidade com um contato, em um de dois funis:

| Funil | Para | Etapas iniciais |
|---|---|---|
| Compra | Cliente comprador | Novo → Em atendimento → Visita → Proposta → Ganho / Perdido |
| Venda e captação | Proprietário | Contato → Avaliação → Autorização assinada → Anunciado → Proposta recebida → Vendido / Encerrado |

- Negócio novo começa na primeira etapa em andamento do funil.
- Valores em reais; o app aceita `1.234,56` ou `1234.56`.
- Mover para a etapa de **perda** pede o motivo (preço, localização, financiamento, desistiu,
  comprou com outro, sem resposta, outro). Ganho e perda ficam com data.
- Cada mudança de etapa vai para a linha do tempo e conta como contato com o cliente.

O funil de compra nasce **enxuto**, com quatro etapas em andamento, nas contas criadas a partir da
versão do funil enxuto. A conta que já tinha as nove etapas de antes (Qualificado, Visita agendada,
Visitou, Documentação…) continua com elas: nada é renomeado nem apagado sozinho.

### Estado do lead

Cada cliente tem **um estado**, que sai da etapa do negócio dele e nunca é digitado à parte (assim
nunca diverge do quadro):

| Estado | Quando |
|---|---|
| Novo | O negócio está numa etapa que conta como **Novo** |
| Em atendimento | Etapa que conta como **Atendimento** (ou Qualificado), ou etapa em andamento sem "Conta como" |
| Visita | Etapa que conta como **Visita** (inclusive Visita agendada e Visitou, das contas antigas) |
| Proposta | Etapa que conta como **Proposta** (inclusive Documentação) |
| Fechado | O negócio foi ganho |
| Perdido | O negócio foi perdido |
| Sem negócio | O cliente ainda não tem negócio (não aparece chip) |

Com vários negócios, vale o **em andamento mais recente** (pela entrada na etapa); sem nenhum em
andamento, o encerrado mais recente. Nos negócios de venda e captação, as etapas em andamento contam
como Em atendimento, e Proposta recebida como Proposta.

A rota `GET /contatos` devolve o `estado` e o último contato (`ultimo_contato_em`) de cada cliente e aceita o filtro `?estado=` (`novo`,
`em_atendimento`, `visita`, `proposta`, `fechado`, `perdido` ou `sem_negocio`; outro valor é recusado);
na primeira página, `estados` traz quantos clientes da conta estão em cada um dos seis estados (`novo` a `perdido`); `sem_negocio` não entra na contagem.

### Comissão prevista

Cada negócio pode ter a sua **comissão prevista**, em percentual ou em reais. É uma estimativa sua: o
app não decide valor nem desconto, e a IA não mexe nela.

- **Em %:** a comissão em reais é calculada sobre o valor do negócio, ao centavo (meio centavo
  arredonda para cima). Mudou o valor do negócio depois, a comissão em reais acompanha.
- **Em reais:** o valor que você digitou fica exatamente como está, e o percentual é recalculado
  sobre o valor do negócio (sem valor do negócio, fica só o valor em reais). Se o negócio já tinha
  valor quando você digitou os reais, o percentual fica guardado, e mudar o valor do negócio depois
  recalcula a comissão em reais por esse percentual (os reais mudam). Os reais só ficam e o
  percentual acompanha quando a comissão foi dada num negócio sem valor: ao informar o valor, o
  percentual é calculado.
- **Os dois de uma vez:** vale o valor em reais, e o percentual guardado é sempre o calculado a
  partir dele. O app só avisa quando o percentual que você digitou difere do calculado em mais de
  0,01 ponto percentual (sem valor do negócio não há percentual a comparar, então não avisa).
- **Apagar** o campo da comissão (no editor) tira a comissão do negócio.
- Comissão maior que o valor do negócio é recusada só quando a edição traz o valor do negócio ou a comissão; editar só o título ou a etapa nunca é recusado. Exceção: ao encerrar uma
  negociação como ganha, se o negócio tem só a comissão em reais (sem percentual guardado) e o valor
  final é menor que ela, o encerramento não é recusado; o app grava o valor final e deixa a comissão
  em reais como estava. Com percentual guardado isso não acontece, porque a comissão é recalculada
  sobre o valor final. O percentual vai de 0 a 100%.
- Quando a comissão prevista em reais muda ao editar o negócio, isso vai para a linha do tempo do
  cliente: "Comissão prevista alterada de R$ 72.500,00 para R$ 87.000,00". Mudar só o percentual de
  um negócio sem valor apaga a comissão em reais que ele tivesse (fica só o percentual); se havia
  reais, isso é registrado ("de R$ ... para sem comissão prevista"), e se não havia, não registra. O
  recálculo feito ao encerrar uma negociação como ganha não registra.
- Negócio antigo, criado antes deste campo, mostra a comissão calculada pelo percentual que já tinha.
- **Sigilo:** a comissão fica só com você. Não aparece para o cliente, na Página, no portal, nas
  seleções, nos avisos (eventos) nem na planilha exportada.
- A comissão prevista alimenta a previsão de [Números](desempenho.md) e o quadro do
  [Funil](funil.md).

### Ajustes › Funil

Cada funil tem a sua lista de etapas, na ordem, com o **Conta como** e a chance de fechar (de 0 a
100%), usada nas previsões. O corretor cria etapa pelo botão **Adicionar etapa**; renomeia, reordena e
tira pelo menu "mais" de cada linha. Salva um funil por vez. **Ganho** e **Perdido** são fixos, ficam no fim e só têm a chance editável.

- **De 3 a 5 etapas em andamento** no funil de compra ("Use de 3 a 5 etapas abertas. Mais que isso
  esconde o que importa."). O contador ao lado do título mostra quantas há, e **Adicionar etapa** fica
  desligado em 5. A conta que já tinha mais de 5 (as nove de antes) salva normalmente enquanto não
  aumentar: "Você tem N etapas; reduza quando quiser." O funil de venda e captação não tem esse limite.
- **Conta como** liga a etapa a um ponto do caminho (Novo, Atendimento, Visita ou Proposta; em venda e
  captação, Contato, Avaliação, Autorização, Anunciado ou Proposta). É o que calcula as taxas do funil,
  os números e o estado do lead. Etapa nova começa como **Atendimento** no funil de compra; a abordagem
  dela continua sendo criada em **Nova abordagem**.

Regras: ao menos uma etapa em andamento, exatamente uma de ganho e uma de perda, que ficam no fim
do funil, e nomes sem repetição. Etapa com negócio em andamento não sai do funil: mova os negócios para
outra etapa antes. Etapa que já tem negócios também não troca de tipo (em andamento, ganho ou perda): crie
uma etapa nova com o tipo que quer. Etapa tirada do funil fica inativa, não recebe negócio e deixa de
aparecer para os negócios novos; se ainda houver negócio nela, ela continua como coluna no quadro, antes
das etapas de ganho e perda, até ele sair.

## Agenda

Atividades são tarefas, ligações, mensagens, visitas, reuniões e retornos, com dia, hora e local,
ligadas ou não a um contato e a um negócio.

A **Agenda** é a aba **Tarefas e agenda** do Início (também pelo **Ver a agenda completa** de Hoje na agenda; o
endereço `/agenda` abre o Início direto nela). No alto, a **tarefa rápida** (o mesmo campo de Hoje) e uma fileira
de filtros: **Tudo · Tarefas · Visitas · Ligações · Retornos** (`?atividade=`). Embaixo, um cartão por grupo, pelo
dia no fuso da conta: **Atrasadas**, **Hoje**, **Amanhã**, **Esta semana** (de segunda a domingo) e **Depois**, com o que
está pendente nos próximos 14 dias, até 500 de uma vez (passando disso, um aviso pede para resolver as
atrasadas). Ao lado, **Próximos 7 dias** conta os compromissos de cada dia; tocar num dia mostra só ele
(`?dia=`), e **Nova visita** abre a janela. Cada linha tem o botão **Feito** e, no **⋯**, **Abrir o cliente**,
**Adiar para amanhã** (mesma hora; só em **Atrasadas** e **Hoje**, porque nos outros grupos o compromisso já é
amanhã ou depois), **Não veio** (só visitas) e **Cancelar**. Marcar como **feita** registra o
contato com o cliente; feita, cancelada e "não compareceu" vão para a linha do tempo. Sem nada pendente, o
botão **Abrir Clientes** leva à lista para agendar pela ficha; o exemplo fica em Hoje na agenda, na aba Hoje.

Cada linha mostra o cliente e, nas visitas, o código do imóvel. O detalhe da visita (retorno do
cliente) fica na ficha do imóvel; numa visita marcada sem imóvel, o retorno vai para a linha do tempo
do cliente.

**Para quem desenvolve:** `GET /atividades?status=&de=&ate=&contato_id=` devolve cada atividade com
`contato_nome` e, na visita, `imovel_id` e `imovel_codigo` (atividade de cliente removido não vem nem conta no `total`; a sem cliente vem); `contato_id` que não é um id responde 422.

**Lembrete de visita:** um dia antes de cada visita pendente (ou no prazo escolhido em Ajustes ›
Avisos, na regra "Visita marcada"), você recebe uma notificação na plataforma com a visita, a hora, o
cliente e o local. Clicar nela abre o Início na agenda dos próximos 14 dias.
- Visita feita, cancelada ou removida antes da hora não gera lembrete (remover o cliente cancela as visitas dele).
- Visita marcada para dali a menos tempo que o prazo também não gera.
- Mudar o prazo ou desligar a regra "Visita marcada" (em Ajustes › Avisos) vale na hora para os lembretes que ainda não saíram; com outro
  prazo, as visitas já marcadas ficam sem lembrete, e as próximas usam o prazo novo.
- Se a plataforma estiver fora do ar na hora do lembrete e só voltar mais de meia hora depois, ele
  não sai.

O lembrete para o cliente, pelo WhatsApp, chega com o Mensageiro.

## Importar planilha ou contatos do celular

**Clientes › Importar** recebe um arquivo CSV com cabeçalho (no Excel: Salvar como › CSV) ou o
arquivo vCard (`.vcf`) dos contatos do celular. A tela tem duas colunas: na principal, **De onde vêm**, **Arquivo**,
**Colunas** e **Prévia** (ou o relatório, depois de importar); na lateral, **Se o contato já existir**, **Depois de
importar** e o botão **Importar N contatos**. No celular, uma coluna só, nessa ordem.

- **De onde vêm.** **Planilha ou CSV** e **Contatos do celular** (vCard). Não há fonte "Outro CRM": uma
  dica no cartão manda exportar os clientes do outro CRM em CSV e escolher Planilha.
- **Contatos do celular.** Exporte os contatos como vCard (no iPhone, em iCloud › Contatos ›
  Exportar vCard; no Android, em Contatos › Exportar) e escolha o arquivo. O app lê o arquivo no
  navegador e transforma cada contato numa linha com **Nome**, **Telefone** (o celular, se houver
  mais de um), **E-mail** e **Observações** (a nota do contato); daí em diante é igual à planilha
  (colunas, prévia, importação). Contato sem nome e sem telefone fica de fora. Um arquivo `.vcf`
  escolhido com a fonte Planilha também é reconhecido.

Na principal:

1. Hoje há um modelo de planilha conferido (colunas `Nome`, `Telefone` e `E-mail`, sem diferença de acento ou maiúscula),
   e ele vale sozinho. O campo **De onde vem a planilha?** só aparece quando houver um segundo modelo: os de outros CRMs
   (Kenlo, Jetimob, Imobzi) entram depois de conferidos com uma exportação real do sistema. O modelo só pré-preenche as
   colunas; o que ele não encontra fica com a sugestão pelo nome do cabeçalho.
2. O app lê o arquivo no navegador (UTF-8 ou o formato do Excel antigo) e aceita `;` ou `,`. Mostra
   o nome do arquivo, quantas linhas e quantas colunas ele tem. Escolhendo outro arquivo, o anterior
   sai na hora e vale o último escolhido.
3. Sugere qual coluna é nome, telefone, e-mail, papel e observações; o corretor confere e muda. Sem a coluna do
   nome, a tela avisa e o botão fica desligado.
4. **Prévia**: as 5 primeiras linhas como ficariam (nome com e-mail e papel, telefone e observações) e, para cada uma, **o que acontece**: novo
   contato, já existe (e o que a regra de repetidos faz com ele) ou ignorada, com o motivo. A prévia
   usa a mesma validação e a mesma busca de repetidos da importação, sem gravar nada; uma linha
   repetida dentro da própria planilha aparece como "já existe".
5. **Importar N contatos** (N são as linhas com nome) e o relatório: quantos foram criados, unidos a
   contatos existentes, pulados e rejeitados (no lugar da Prévia), com a linha da planilha (contando o cabeçalho como
   linha 1) e o motivo de cada rejeição. Uma linha que esbarra no telefone de outro contato (por
   exemplo, cadastrado ao mesmo tempo) é rejeitada, e as demais seguem; o mesmo vale para uma linha
   sem os campos do contato (vazia ou mal formada no arquivo). A tela não importa a temperatura, mesmo que a
   planilha tenha essa coluna (como a que o app exporta): o contato novo ganha a da regra, com o
   motivo, como no cadastro. **Baixar relatório** baixa uma planilha com as linhas rejeitadas: o
   número da linha, o motivo e as células originais, para corrigir e importar de novo. **Cancelar** limpa o arquivo e recomeça.

Na lateral:

- **Se o contato já existir** (mesmo telefone; se o telefone não achar ninguém, mesmo e-mail): uma
  das três opções, cada uma com a explicação: **Pular** (fica como está), **Completar** (preenche só
  os campos vazios) ou **Substituir** (a planilha substitui os dados). Coluna não mapeada não apaga nem troca nada: sem a coluna de papel,
  o contato existente fica com os papéis que tinha (o novo entra como comprador).
  A temperatura de quem já existe não muda com a importação, em nenhuma das três opções.
- **Consentimento**: contatos importados entram sem consentimento registrado (ver abaixo). A tela de importar avisa isso uma vez: "Contatos importados entram sem autorização registrada; registre na ficha de cada um."

Limite de 2.000 linhas por vez, com quantas colunas a planilha tiver. Como a plataforma aceita no
máximo 100 kB por envio, o app manda a importação em partes (até 400 linhas e cerca de 80 kB cada),
uma depois da outra, e soma os relatórios; a tela mostra "Enviando a parte N de M". Se uma parte
falhar, o que já entrou fica, o relatório mostra até onde foi e o aviso diz a partir de qual linha
importar de novo. Contatos importados entram
**sem consentimento** e com origem "importação".

Uma linha com data ruim é recusada e aparece no relatório; as outras entram.

## Exportar

A planilha de contatos se baixa em três lugares, sempre a mesma: **Exportar a lista** (no **⋯** de Clientes),
**Exportar os dados** (na aba Dados da ficha, no cartão Privacidade) e **Exportar contatos** (em Ajustes ›
Privacidade). Ela traz todos os contatos ativos da conta, em CSV para o Excel (separador `;`, acentos
preservados): nome, telefone, e-mail, papéis, temperatura, origem e campanha (por onde cada um chegou), próximo passo (o quê e quando) e
data de cadastro. Células que começam como fórmula (`=`, `@`, ou `+`/`-` seguidos de texto) ganham um
apóstrofo para o Excel não executá-las; telefones e números com sinal saem como estão.

### Lista, ficha e Negócio (I5)

- A quantidade de clientes em proposta está no botão **Filtros**, na opção Proposta da etapa. Só contagens reais.
- Na ficha, enquanto o cliente é novo (veio da Página e ainda não teve o primeiro contato), o cartão **Como
  chegou até você** mostra o formulário e o cadastro na hora pelo app. Depois do primeiro contato o cartão sai e
  a trilha fica na aba Atividade. Os passos do Porteiro e do Mensageiro entram com o registro das ações dos agentes.
- Na tela do Negócio, o cabeçalho traz "Rodada 2 de 4" e "Proposta vale até 19 dez", o resumo traz a **Comissão
  deste negócio** e, só para o corretor e o negociador humano atribuído, o cartão **O que o proprietário aceita**.
