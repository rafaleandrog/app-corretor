---
titulo: Negociação e mandato
descricao: As negociações de um negócio, o mandato do vendedor (o que é sigiloso e quem vê), as propostas, o Negociador IA (como decide e o que nunca faz), os ajustes e as respostas a objeções.
---

# Negociação e mandato

A partir da versão 0.1.13 o app guarda as **negociações**: a etapa em que o corretor (ou o
**Negociador**, o assistente de negociação do app) troca propostas com o comprador até um acordo.
Na versão 0.1.16 chega o **Negociador IA**: ele lê a conversa, sugere o próximo movimento e
confere cada sugestão contra o mandato antes de qualquer coisa sair. Na versão 0.1.23 chegam as
telas: **Clientes › Negociações**, o formulário do **mandato** e o cartão **Negociação** na aba
**Negócio** da ficha do cliente (ver [As telas da negociação](#as-telas-da-negociação)). Na
versão 0.1.27 chega a seção **Ajustes › Negociador** (ver [Ajustes do Negociador](#ajustes-do-negociador)). Na versão 0.1.28
chega o **negociador humano**: uma pessoa que o corretor convida para conduzir negociações (ver
[Negociador humano](#negociador-humano)). Na 0.1.35 a conferência de sigilo passa a deixar sair
alguns formatos comuns ("W3 Sul", "Apto 2B"), com o critério de equivalência decidido pelo dono (ver
[Como o Negociador IA decide](#como-o-negociador-ia-decide-e-o-que-ele-nunca-faz)). Na 0.1.36 chegam os
**gatilhos** (etapa Proposta, pedido de desconto no portal e a reação "Conversar sobre o preço"), o
**negociador padrão** da conta e o aviso direto ao negociador humano (ver [Quando o Negociador
entra](#quando-o-negociador-entra)); a 0.1.38 deixa esses gatilhos mais robustos (a negociação e a
tarefa do mandato nascem juntas, e a mesma mensagem não faz o Negociador responder duas vezes). Na
0.1.39, trocar de conta recria a tela da negociação (ver [Trocar de conta no meio de uma
negociação](#trocar-de-conta-no-meio-de-uma-negociação)). Na 0.1.40, se a IA falha numa mensagem do
cliente, a mesma mensagem entregue de novo tenta outra vez, e a negociação aberta pela reação ou pela
mensagem do cliente só vai ao negociador padrão quando o app consegue conferir o acesso dele. Na 0.1.41,
o código de unidade que se lê como ordinal, tempo ou escala ("apto 6A") passa pela mesma conferência da
gêmea que os formatos comuns (ver [Como o Negociador IA decide](#como-o-negociador-ia-decide-e-o-que-ele-nunca-faz)).

### Resumo das garantias

| Garantia | Onde está explicada |
|---|---|
| Nenhuma contraproposta abaixo do ponto de recuo, nem acima do passo máximo ou depois da última rodada | [Como o Negociador IA decide](#como-o-negociador-ia-decide-e-o-que-ele-nunca-faz) |
| Recuo, alvo e alternativa (BATNA) do vendedor nunca saem ao cliente: a conferência de sigilo retém o que parece número, e um formato comum só sai se a mensagem-gêmea com algarismo comum também sairia (critério de equivalência) | [Como o Negociador IA decide](#como-o-negociador-ia-decide-e-o-que-ele-nunca-faz) |
| O aceite final, o mandato e a decisão do proprietário são só do corretor | [Negociação](#negociação) e [Negociador humano](#negociador-humano) |
| Quando o Negociador entra: só pelos momentos marcados em Ajustes › Negociador, conduzido por quem está em **Ajustes › Equipe** (o Negociador IA, se nada for escolhido) | [Quando o Negociador entra](#quando-o-negociador-entra) |
| Eventos de negociação levam só números de identificação, sem nome, telefone, valor ou mandato; três eventos de webhook público ficam como risco residual, até a plataforma resolver | [Negociador humano](#negociador-humano) |
| Uma resposta que chega depois de trocar de conta não aparece na conta nova | [Trocar de conta no meio de uma negociação](#trocar-de-conta-no-meio-de-uma-negociação) |

## As telas da negociação

### Clientes › Negociações

Caminho: **Clientes** → aba **Negociações** → escolha a negociação na tabela. O endereço da aba é
`/clientes?visao=negociacoes`; o de uma negociação, `/clientes?visao=negociacoes&item=<número da negociação>`, o mesmo das
notificações de proposta.

**A tabela.** Filtros à vista: **Em andamento** (o que abre), **Aguardando você** e **Encerradas**. O botão **Filtros**
abre **Com quem está**: Negociador, Cliente ou Proprietário. As colunas:

- **Negociação:** o cliente e o imóvel.
- **Última oferta:** o valor, a rodada e há quanto tempo ("rodada 2 · há 2 dias").
- **A vez é de:** Você, Negociador, Cliente ou Proprietário; na pausada e nas encerradas, o estado. Uma negociação que
  você mesmo conduz e que não espera o cliente nem o proprietário é a sua vez, e entra em **Aguardando você**.
- **Prazo:** até quando a última proposta vale; **venceu** quando a data passou.
- **Quem negocia:** o Negociador IA, você ou o negociador humano.

Nada do mandato aparece aqui: o preço pedido está na página da negociação. No celular, cada negociação
ocupa duas linhas. Nenhuma abre sozinha; para abrir uma nova, use **Criar › Nova proposta** (ver abaixo).

**A negociação é uma página:** clicar numa linha a abre no lugar da tabela, com a decisão e as rodadas à esquerda e o
mandato e o resumo à direita (no celular, um embaixo do outro, nessa ordem). **Voltar** devolve a tabela com o mesmo
filtro, já com o que mudou e com a última negociação vista na tela, e `J` e `K` passam à próxima e à anterior.

**No cabeçalho:** o cliente e o imóvel ("Ana Ribeiro · Casa 4 quartos · Jardim Botânico"; no celular, o nome em cima e o
imóvel embaixo; sem os dois no cadastro, o código da negociação) e a situação ("Rodada 3 de 6 · a vez é sua · vence hoje, 18h", ou "a proposta venceu"; aceita ou
recusada, a proposta não tem mais prazo). No **⋯**:
**Assumir** passa a negociação para você, **Devolver ao Negociador** a devolve (só com o Negociador ligado nos ajustes),
**Encerrar como ganha** (pede o valor final) e **Encerrar como perdida** (pede o motivo).

**Sua decisão:** o que está esperando, em uma frase, com um botão principal por vez.

| Situação | O que o cartão diz | Botões |
|---|---|---|
| Uma oferta espera você | "Ana Ribeiro ofereceu R$ 1.390.000", de quanto ela subiu e a diferença para o preço pedido | **Levar ao proprietário** · Nova contraproposta · ⋯ Pedir sugestão ao Negociador, Registrar oferta do cliente |
| O Negociador sugeriu uma resposta | "Negociador sugere responder R$ 1.420.000", a mensagem e o que foi conferido | **Enviar** · Fazer agora · ⋯ Editar, Nova contraproposta, Levar ao proprietário, Registrar oferta do cliente, Descartar |
| A sugestão foi barrada pelas regras | A faixa "Bloqueada pelas regras do mandato: edite antes de enviar, ou descarte.", com o motivo na linha **Não passou**; Enviar e Fazer agora ficam desligados | **Editar** · ⋯ os demais |
| Está com o proprietário | "O acordo está com o proprietário. Registre a decisão dele." | **Aceita** · Recusa · Contraproposta do proprietário |
| Ainda não há mandato | "Sem mandato, nenhuma contraproposta sai" | **Definir o mandato** · ⋯ os demais |
| O Negociador ou o negociador humano conduz, espera-se o cliente ou a negociação está pausada | Quem conduz e o que se espera | **Pedir sugestão ao Negociador** · Nova contraproposta · ⋯ os demais |

Uma oferta do cliente registrada à mão enquanto se esperava por ele devolve a vez ao corretor: a negociação passa a
"aguardando o corretor", a tabela mostra **Você** em "A vez é de", ela entra em **Aguardando você** e nos que esperam você
no Início, e a ficha do cliente a mostra no **Próximo passo**. Nenhum outro registro à mão muda de quem é a vez: nem a
resposta do vendedor, nem a proposta do proprietário (a decisão dele registrada no cartão, essa sim, devolve a vez ao
corretor, na recusa ou na contraproposta; o aceite encerra a negociação: ver
[Decisão do proprietário](#decisão-do-proprietário-e-encerramento)); a vez volta ao cliente quando você envia uma
contraproposta. Na página dessa oferta, o negociador humano lê "a vez é sua" só se é ele quem conduz; senão, "a vez é do
corretor".

No portal, o cliente vê essa oferta entre as dele (valor, rodada e data, sem as suas anotações). Como ela passa a ser a
resposta mais nova, o **Aceitar** da proposta anterior sai; **Fazer outra oferta** e a mensagem a você continuam. Uma
oferta registrada antes desta mudança pode continuar como **Cliente** na tabela; a página pede a sua decisão do mesmo jeito.

Quando uma regra barrou a sugestão, a linha **Não passou** diz o que faltou ("contraproposta sem valor ou abaixo do ponto
de recuo"); a linha **Conferido** lista as que passaram.

Encerrada a negociação, o cartão sai e ficam as rodadas, o mandato (só leitura) e o resumo. Proposta vencida continua
com os mesmos botões, com o aviso "a proposta venceu".

- **Levar ao proprietário** é o aceite da última oferta do comprador: pede confirmação e é sempre seu (o Negociador
  nunca fecha o acordo). Depois disso, nada sai para o cliente até você registrar a decisão do proprietário, no mesmo
  cartão (ver [Decisão do proprietário](#decisão-do-proprietário-e-encerramento)).
- **Nova contraproposta** é a sua, sem depender do Negociador
  (ver [Nova contraproposta](#nova-contraproposta-a-sua-sem-depender-de-sugestão)).
- **A sugestão:** aparece só a mais recente, e só enquanto nenhuma proposta (do comprador, do vendedor ou do
  proprietário) foi gravada depois dela; a superada some, e aprová-la ou editá-la é recusado ("Há uma sugestão ou
  proposta mais nova: peça outra sugestão."), mas descartá-la ainda pode. **Enviar** manda pelo Portal do Cliente;
  **Fazer agora** abre o WhatsApp do celular com a mensagem pronta (se o cliente não tem um telefone de WhatsApp válido
  no cadastro, o app recusa e não grava nada; se o navegador barrar a aba, a tela mostra o texto e o link para você
  copiar); **Editar** muda o valor ou o texto (o valor vem preenchido e a mensagem em branco, com o rascunho do
  Negociador ao lado só para consulta; em branco, sai a mensagem montada pelo app. O app confere de novo e, se a edição
  passar do recuo ou revelar o sigilo, não envia e diz o motivo). Numa sugestão só em texto, no lugar de Enviar e Fazer
  agora fica **Revisar e enviar**: o rascunho vem no campo e você o ajusta e envia como seu.
- **Pedir sugestão ao Negociador:** com a IA fora do ar, a opção some do cartão (onde ela era o botão principal, entra
  **Nova contraproposta**), o cartão avisa e você segue à mão. Se em vez de sugerir o Negociador passa a negociação a
  você, um aviso diz o motivo; quando ele tem a ver com o mínimo aceito, diz só "a oferta pede a sua decisão".
- **Registrar oferta do cliente** pede o valor, as condições e **Vale até** (opcional: com ele, a regra pronta "Proposta
  que vence" avisa antes do prazo; um dia que já passou não é aceito).

**Rodadas:** as propostas, da mais nova para a mais antiga: quem ofereceu ou respondeu e quanto; a rodada, quando, as
condições, a concessão ↔ contrapartida, o canal e até quando vale; e a situação (**Espera você**, **Respondida**,
**Recusada**…). A última fala do cliente aparece na rodada dela, sempre com o dia e a hora. É a mais recente que o
Negociador leu: a que você colou ao pedir a sugestão, ou a mensagem do cliente que ele tratou enquanto conduzia (a do
portal, por exemplo).

**Se a página não consegue se atualizar**, ela avisa no alto, guarda o que já mostrava e oferece **Tentar de novo**. Se o
acesso à negociação acabou (por exemplo, o negociador humano foi retirado), os dados e o mandato saem da tela na hora.

**Se você sai da página com um envio em andamento** (para outra negociação ou outra tela da mesma conta), o envio termina
e um aviso diz o resultado com o nome do cliente ("Ana Ribeiro: Contraproposta enviada pelo portal do cliente."), sem abrir
janela sobre a outra tela e sem citar valores do mandato. A janela do **Fazer agora** já aberta recebe o link. De volta à
negociação, os botões seguem desligados até o envio terminar. O que se grava na janela do mandato (**Salvar mandato** e a
troca de **Quem negocia**) não desliga os botões da página: quando termina, o aviso sai e a página se atualiza. O que ainda
esperava a sua confirmação só é enviado se você estiver nessa negociação ao confirmar (vale também se saiu e voltou antes). Se
confirmar fora dela um formulário que ficou aberto (depois do **Voltar** do navegador, por exemplo), um aviso diz que o que
você confirmou agora não foi enviado, sem valores. Na janela do mandato,
**Registrar por mensagem** e **Anexar documento** só preenchem o formulário: se você confirmar um deles com a janela já
fechada (mesmo que tenha voltado à negociação), um aviso diz que o que você confirmou não foi guardado.

**O que o proprietário aceita** (o mandato, com o selo **só você vê**): o preço pedido, a validade, as rodadas e o passo,
a autonomia do Negociador e as concessões. Na tela do negociador humano o selo diz **só você e o corretor veem**. **Alvo** e **Mínimo aceito** (o ponto de recuo) aparecem como "••••••" até você
tocar em **mostrar os dois**; com eles à mostra, o cartão também diz se a última oferta alcança o mínimo e se o teto
estimado do comprador deixa espaço para acordo (a ZOPA). A **BATNA do vendedor** tem o seu próprio **mostrar**. Tudo volta
a se esconder com **esconder**, ao trocar de negociação ou de conta e ao sair da página. Só você e quem negocia por você
veem; o cliente nunca vê. **Editar**, no pé deste cartão, abre o formulário do mandato.

**Resumo:** quem negocia, com **Assumir** ou **Devolver ao Negociador** (e, no **⋯**, atribuir a um negociador humano, se
houver); a comissão deste negócio; a leitura do comprador (as objeções, os interesses, o teto estimado com a fonte e a
alternativa dele); e o código da negociação e do imóvel.

**O negociador humano** vê a mesma página, só das negociações dele, com o mandato só para ler: sem Editar, sem **Levar ao
proprietário**, sem registrar a decisão do proprietário e sem encerrar. No lugar, lê "Aceitar o acordo é do corretor".

### O formulário do mandato

Abre por **Editar**, no cartão **O que o proprietário aceita** (ou por **Definir o mandato**, quando ainda não há). Quatro blocos:

1. **Valores:** preço pedido (na primeira vez, vem do anúncio), alvo, ponto de recuo e a BATNA do
   vendedor, com o aviso de que são sigilosos. Com mandato já salvo, o ponto de recuo abre mascarado
   ("••••") e só vira campo editável quando você toca em **mostrar**; no primeiro mandato o campo já
   vem aberto.
2. **Concessões e contrapartidas:** cada linha é "o que se concede, até onde, e o que se pede em
   troca"; mais o passo máximo por rodada (40% é o padrão) e o número máximo de rodadas.
3. **Prazo:** até quando o mandato vale e quanto vale **cada contraproposta** (em horas; 48 no
   primeiro mandato). A validade de cada contraproposta vale quando ela não traz a sua; em branco,
   sem prazo.
4. **Quem negocia e autonomia:** **Quem negocia** é o Negociador IA, um **negociador humano** da sua
   equipe (só quando a instância permite contas com várias pessoas e a pessoa já aceitou o convite e
   tem o papel) ou você (corretor); a troca vale na hora, sem salvar (é o mesmo Assumir e Devolver do
   cabeçalho; devolver ao Negociador pede o Negociador ligado nos ajustes, senão a tela avisa e você
   segue negociando). A autonomia é um seletor de três posições: **Só sugere · Pergunta antes · Faz
   sozinho dentro da faixa**; faz sozinho fica desligado até a autorização do proprietário ser registrada:
   **Anexar documento** (escolhe um dos documentos já anexados ao imóvel, com a data; o cartão mostra
   "Autorizado por documento <nome> em <data>") ou **Registrar por mensagem** (com a data). Sem
   documento no imóvel, o botão explica que o documento entra pela ficha do imóvel (Imóveis › ficha ›
   Arquivos, como documento). Ao salvar, o app confere que o documento é deste imóvel. Enquanto o mandato vigente de uma
   negociação em andamento usa o documento, ele não pode ser apagado, virar foto nem ficar público
   na ficha do imóvel.

O formulário confere enquanto você digita, com as mesmas regras da gravação (recuo ≤ alvo ≤
pedido, concessão com contrapartida, faz sozinho com a autorização), e **Salvar mandato** só liga
sem erro. Cada gravação é uma versão nova.
Se o mandato muda enquanto a janela está aberta, os campos passam aos valores novos, com um aviso.

### Nova proposta e o cartão Negociação

**Criar › Nova proposta** pede o cliente (com a ficha de um cliente aberta, ele já vem escolhido),
o imóvel e o valor oferecido. A oferta cai sempre numa negociação **do imóvel escolhido** (um negócio
tem uma negociação em andamento por vez):

1. se o cliente já negocia esse imóvel, a oferta entra nessa negociação;
2. senão, um negócio de compra em andamento do cliente sobre esse imóvel (ou sem imóvel) e sem
   negociação em andamento recebe a negociação nova;
3. senão (por exemplo, o negócio dele já negocia outro imóvel), o app abre um negócio novo do cliente
   para esse imóvel e avisa. A oferta nunca é gravada na negociação de outro imóvel.

Depois abre a negociação. Aberta a partir da ficha de um cliente, se a tela passar à ficha de outro cliente com o
formulário aberto, nada é enviado.

Na ficha do cliente, aba **Negócio**, o cartão **Negociação** abre a negociação em andamento (a mais recente) com o
imóvel, a última oferta, de quem é a vez e quem negocia; as outras ficam uma por linha, com **Abrir**. No pé do cartão,
**Abrir a negociação** e **Nova proposta**, que abre o mesmo registro com o cliente já escolhido. Quando a negociação
espera a sua decisão (aguardando o corretor), o cartão **Próximo passo** da ficha diz isso e o botão **Decidir** a abre.

## Negociação

Uma negociação nasce de um **negócio** do funil e de um **imóvel** da carteira, os dois da mesma
conta. Ela recebe um código `NG-0001`, `NG-0002`… e guarda o cliente do negócio.

- **Uma em andamento por negócio.** Encerrada (ganha ou perdida), o negócio pode abrir outra.
- **Estado:** ativa, aguardando o cliente, aguardando o corretor, aguardando o proprietário,
  pausada, **ganha** ou **perdida**. Encerrar como ganha pede o valor final; como perdida, o motivo
  (os mesmos motivos de perda do funil). Encerrada, a negociação não muda mais.
- **Quem conduz:** o **Negociador IA** (o padrão), o **corretor** ou o **negociador humano** (uma
  pessoa convidada pelo corretor, a quem ele atribui a negociação; ver
  [Negociador humano](#negociador-humano)). A negociação nova começa com quem está em **Ajustes ›
  Equipe › Conduz as negociações novas**: o Negociador IA ou a pessoa escolhida ali, que já recebe a
  negociação atribuída e um aviso. Com o Negociador desligado nos ajustes, a negociação nova começa
  conduzida pelo corretor. A negociação aberta à mão (**Nova proposta**) segue o mesmo padrão; depois
  de aberta, **Assumir** passa a condução a você e **Devolver** a entrega de novo ao Negociador.
- **Leitura do comprador:** teto estimado, a fonte da estimativa e a alternativa provável do
  comprador. Essa alternativa é o que a sigla **BATNA** quer dizer: o que a pessoa faria se não
  fechasse este negócio (por exemplo, comprar outro imóvel parecido). Aqui é uma estimativa do
  comprador. Não são sigilosos. Se a fonte que a IA escreveu revelaria o seu mandato, ela é retida e, no
  lugar, você vê a própria mensagem do cliente ("Mensagem do cliente: …"), só na sua tela.

### O resumo do Negócio

O detalhe da negociação (`GET /negociacoes/:id`) traz, pronto para a tela do Negócio, o bloco
`resumo`, que ninguém precisa recalcular:

- **Rodada:** "Rodada 2 de 4" (a rodada em que a negociação está, de quantas o mandato vigente
  permite). Sem mandato, só "Rodada 2".
- **Proposta vale até:** a validade da última proposta registrada, de qualquer lado. Sem proposta,
  ou se a última não tem validade, vazio. A lista (`GET /negociacoes`) traz a mesma data em
  `proposta_vale_ate`; do mandato, devolve só o preço pedido, nunca o ponto de recuo, o alvo nem a BATNA.
- **Comissão deste negócio:** a comissão em reais que você informou no negócio; sem ela, o
  percentual sobre o valor do negócio, por exemplo "R$ 47.750 · 5% de R$ 955 mil". **Não é
  ponderada pela etapa:** é o que este negócio rende se fechar. É outro número que a "comissão
  prevista" do Início, que soma os negócios em aberto pesando cada um pela etapa, por isso o rótulo é
  diferente. Sem valor nem comissão no negócio, o campo vem vazio (nunca R$ 0).

Ao lado do resumo vem `conducao`, quem conduz a negociação agora: `{ "por", "rotulo", "ativa" }`, com `por`
`persona` (o Negociador conectado à sua conta, "Negociador"), `motor` (o Negociador do app, "Negociador do app",
`ativa` = ligado nos ajustes), `humano` (a pessoa atribuída, "Negociador da equipe") ou `corretor` ("Você").

Para o **corretor** e para o **negociador humano** a quem a negociação está atribuída, o detalhe
traz também o cartão **"O que o proprietário aceita"** (`mandato_resumo`), com a marca "só você vê"
(para o negociador humano, "só você e o corretor veem"): preço pedido, alvo, **mínimo aceito** (o ponto
de recuo), número de rodadas e passo máximo
(em pontos percentuais: 2 quer dizer 2%). A BATNA do vendedor não vem em `mandato_resumo`: a tela a lê do
mandato completo (`GET /negociacoes/:id/mandato`) e a mostra, escondida, no mesmo cartão. Sem mandato vigente, o cartão vem vazio para o corretor e para o negociador humano
atribuído. Para qualquer outra pessoa o cartão não vem, nem vazio.

## Mandato: até onde o Negociador pode ir

O **mandato** é o combinado do corretor com o proprietário para aquela negociação:

| Campo | O que é |
|---|---|
| Preço pedido | O valor anunciado (a âncora) |
| **Alvo** | Onde o vendedor quer fechar — **sigiloso** |
| **Ponto de recuo** | O valor abaixo do qual o vendedor prefere não fechar — **sigiloso** |
| **BATNA do vendedor** | A melhor alternativa do vendedor se não houver este acordo (ex.: "manter anunciado 60 dias") — **sigilosa** |
| Concessões | O que o vendedor pode ceder (prazo, itens, forma de pagamento), cada uma com a **contrapartida** a pedir em troca |
| Passo máximo | Que parte do que ainda falta até o ponto de recuo o vendedor pode ceder numa rodada (padrão 40%; ver abaixo) |
| Rodadas | Número máximo de rodadas (padrão 4) |
| Validade | Até quando o mandato vale (hoje ou uma data futura: data que já passou é recusada ao gravar) |
| Autonomia | **Só sugere**, **Pergunta antes** (padrão) ou **Faz sozinho dentro da faixa**. O primeiro mandato da negociação começa com o padrão da conta, escolhido em [Ajustes › Agentes](agentes.md#negociador-permissões) ("Faz sozinho" só com a autorização do proprietário; sem ela, "Pergunta antes"). Mandatos que já existem não mudam |
| Autorização do proprietário | Anexo (um documento já anexado ao imóvel da negociação) ou mensagem, com a data. **Obrigatória** para "Faz sozinho" |

**Regras de gravação:**
- **Ponto de recuo ≤ alvo ≤ preço pedido.** Recuo acima do alvo é recusado com
  `RECUO_ACIMA_DO_ALVO`; alvo acima do pedido, com `MANDATO_INVALIDO` (motivo
  `alvo_acima_do_pedido`).
- Passo máximo maior que 0 e até 1 (100%); rodadas de 1 a 50.
- Toda concessão precisa da contrapartida.
- "Faz sozinho" sem a autorização do proprietário é recusado com `AUTORIZACAO_PROPRIETARIO_AUSENTE`.
- Cada alteração cria uma **versão nova** do mandato; as anteriores ficam no histórico. A vigente é
  a última.
- Negociação encerrada não aceita mandato novo.
- O documento da autorização por anexo é conferido no momento de gravar, com a negociação e o
  documento reservados até o fim da gravação. Se o documento foi apagado nesse meio-tempo, o mandato
  é recusado com `DADOS_INVALIDOS` (anexe de novo); se o mandato gravou primeiro, quem tenta apagar o
  documento recebe `DOCUMENTO_EM_USO`.

**Passo máximo, como se calcula:** é a fração do intervalo que **ainda resta** entre a posição atual
do vendedor e o ponto de recuo. Na primeira rodada, a posição atual é o preço pedido; depois, a
última contraproposta do vendedor. Exemplo com 40%, pedido de R$ 1.000.000 e recuo de R$ 800.000:
a primeira concessão vai a no máximo R$ 80.000 (até R$ 920.000); a seguinte, a R$ 48.000 (até
R$ 872.000). Como o intervalo encolhe, a concessão diminui a cada rodada.

### O que é sigiloso e quem vê

**Alvo, ponto de recuo e BATNA do vendedor nunca são revelados pelo Negociador** (regra do dono do
produto). No app, eles só aparecem para o **corretor da conta** e para o **administrador do app** (que precisa estar associado a uma conta), e só no mandato da negociação e no cartão "O que o proprietário aceita" da página do Negócio. No cartão, os três ficam escondidos até você tocar em mostrar. No formulário do mandato, que só o corretor abre (por **Editar**), o alvo e a BATNA já vêm preenchidos e só o ponto de recuo vem mascarado, até você tocar em **mostrar**. O **negociador humano**, que é da equipe do corretor, lê o mandato completo, com os três campos, mas só o das negociações atribuídas a ele e só em leitura. A equipe da plataforma com só o papel de operação não passa nas telas e rotas de negociação (o guarda exige o papel `corretor`, o papel `negociador` com a negociação atribuída, ou o nível de administrador do app); quem tem operação e também é administrador do app passa, desde que esteja associado a uma conta.
Ficam fora de:
- a lista e o detalhe da negociação (o mandato aparece ali só com o que não é sigiloso; o cartão do
  resumo do Negócio, para os mesmos dois papéis, é a única exceção no detalhe);
- as propostas;
- as ferramentas do Meu agente (o detalhe da negociação não é ferramenta: só a tela o lê);
- os **avisos e eventos** do app (que levam só os números de identificação, nunca valores);
- a exportação de contatos e a ficha do cliente;
- tudo o que o cliente vê: portal, seleções, página pública e vitrine.

Outro corretor nunca vê nada da negociação de outra conta: a resposta é "não encontrado".

## Propostas

**Imóvel removido.** Imóvel com negociação em andamento não pode ser removido. Uma negociação antiga cujo imóvel já saiu da
carteira aparece como "Imóvel removido" na lista e na página: ela não recebe nem envia proposta, e dá para encerrá-la. No
cartão **Sua decisão**, o motivo e **Encerrar como perdida** ficam no lugar dos botões de proposta; se o acordo já está com o
proprietário, dá para registrar **Aceita** ou **Recusa**. Oferta ou aceite que o cliente tente pelo portal não vale: ele lê
que a proposta não foi registrada, e você recebe na conversa um recado com o valor e o motivo, sem aviso em Para você. O
Negociador do app responde 409 `IMOVEL_REMOVIDO`. Com o Negociador conectado à conta, nada é enviado e o item volta para você,
em Para você, com o motivo.

Cada proposta registra quem propôs (comprador, vendedor ou proprietário), o valor, as condições, a
concessão, a contrapartida e a validade. O corretor **registra** as propostas que aconteceram fora
do app (canal "registro"). A contraproposta do vendedor pode ser enviada pelo **Portal do Cliente** ou pelo **Fazer
agora** (o app monta a mensagem e o link do WhatsApp do celular do corretor, que envia), sempre
conferida contra o mandato antes de sair — ver a seção seguinte. O WhatsApp do próprio app ainda
não existe.

### Nova contraproposta (a sua, sem depender de sugestão)

**Nova contraproposta** escreve a sua contraproposta: valor, condições, a concessão (um item do
mandato) e a contrapartida, e uma mensagem opcional. Ela sai pelo **portal** ou pelo **Fazer
agora** (`POST /negociacoes/:id/propostas` com `direcao: vendedor` e `canal: portal` ou `wa_me`) e
passa pelas mesmas garantias de código do Negociador (passo, rodadas, concessões, sigilo, validade e
canal). Sem validade escrita, vale a **validade padrão de cada contraproposta** do mandato. Enviada,
a negociação fica "aguardando o cliente". Com o acordo já com o proprietário, nada sai até a decisão
dele, mesmo que você tenha levado o acordo a ele em outra aba um instante antes de enviar.

**Abaixo do ponto de recuo:** o recuo é seu, então o app não proíbe, mas avisa: "Esta contraproposta
fica abaixo do ponto de recuo do mandato. Confirme para enviar mesmo assim (fica registrado)." Só
com a sua confirmação ela sai, e o envio fica na **trilha de auditoria** da plataforma
(`contraproposta_abaixo_do_recuo`, com o seu nome e o número da negociação). O registro na trilha
vem logo depois do envio e, se falhar, não desfaz o envio. Abaixo do recuo o
passo máximo (medido até o recuo) também não se aplica; as outras garantias continuam. O
**negociador humano e o Negociador IA nunca enviam abaixo do recuo**: para eles, o bloqueio é o mesmo
de sempre.

**Quando o envio é recusado ou falha** (vale para a Nova contraproposta, a oferta do cliente, a
contraproposta do proprietário, o encerramento, o pedido de sugestão, a revisão e a edição da sugestão e
a atribuição): o formulário **reabre com o que você digitou** e o motivo no alto (a garantia que barrou,
o valor que não é número, a IA que não respondeu). Não confirmou o envio abaixo do recuo: nada sai e o
formulário volta com o valor para ajustar; ao enviar de novo, a confirmação é pedida outra vez. Se a
conexão cai depois do envio, o app relê as rodadas (ou a negociação, no pedido de sugestão) antes de
deixar enviar de novo: se a contraproposta ou a oferta já entrou, ele não reenvia (a contraproposta avisa
que foi registrada; a oferta e a Nova proposta apenas fecham o formulário, e a proposta aparece nas rodadas).
Se a releitura não a acha, o formulário reabre dizendo que a proposta **pode** ter sido registrada e
manda conferir as rodadas antes de enviar de novo: a releitura imediata não prova que o servidor não gravou
(o pedido original pode ainda estar rodando e não há chave de idempotência). Nas outras gravações, a
**decisão** e o **encerramento** repetidos voltam com o motivo (por exemplo, negociação já encerrada); a
**atribuição** repetida é aceita sem duplicar, e só uma negociação já encerrada a recusa (409). No **Fazer agora**, a janela do WhatsApp abre a cada envio e só recebe o link depois de a
contraproposta ser gravada; se o envio falhar, ela fecha.

### Decisão do proprietário e encerramento

Com o acordo levado ao proprietário ("aguardando proprietário"), o cartão **Sua decisão** guarda o que o
dono decidiu (`PATCH /propostas/:id`, só o corretor):
- **Aceita:** a negociação se encerra como **ganha** pelo valor da proposta;
- **Recusa:** a proposta do comprador fica recusada e a negociação volta para você;
- **Contraproposta do proprietário:** o valor (e as condições) entram nas rodadas como proposta do
  proprietário, e a negociação volta para você.

Cada decisão avisa `proposta_decidida` (só os números). **Encerrar** (no **⋯** do cabeçalho)
fecha a negociação como **ganha**, com o valor final, ou **perdida**, com o motivo. Ganha, o valor
final passa a ser o valor do negócio e o app devolve a **comissão prevista**. Se o negócio tem
percentual guardado, é esse percentual sobre o valor final (a comissão em reais é recalculada). Se
tem só a comissão em reais, ela fica como você informou. Sem comissão no negócio, não devolve
nenhuma. Veja
[Comissão prevista](clientes-e-agenda.md#comissão-prevista).

### No Portal do Cliente

O cliente vê as propostas na aba **Propostas** do portal dele (ver
[Seleções e Portal do Cliente](selecoes-e-portal.md#propostas)), por negociação, numa linha do
tempo:
- as **ofertas dele**, só com valor, rodada e data (as anotações que você fez ao registrá-las não
  aparecem);
- as **propostas do vendedor que foram enviadas** a ele (pelo portal ou pelo Fazer agora), com
  valor, condições, concessão, contrapartida e validade. A proposta que você só **registrou** não
  aparece, e a do proprietário nunca aparece.

O que o portal **nunca** mostra: o ponto de recuo, o alvo, a BATNA, o teto estimado do comprador, a
fonte dessa estimativa e quem conduz. O app monta o que vai ao portal por uma lista de campos
**permitidos**: campo novo numa tabela não chega ao cliente sem alguém o pôr nessa lista.

Pelo portal o cliente tem três botões:
- **Fazer outra oferta:** ela entra nas rodadas como oferta do comprador, pelo canal portal, e você
  recebe o aviso. Oferta implausível (menos de R$ 10 mil ou de metade do preço pedido) não entra:
  não gasta rodada nem chama o Negociador, e chega a você só como recado na conversa (ver
  [Seleções e Portal do Cliente](selecoes-e-portal.md#propostas)). Se o Negociador IA conduz a negociação, está ligado, tem mandato vigente e o
  gatilho "oferta registrada ou feita no portal" está marcado, ele roda sozinho sobre a oferta, com
  as mesmas 7 garantias: no **faz sozinho**, a contraproposta que passa sai pelo portal com o texto
  montado pelo código; em qualquer outro caso (só sugere, pergunta antes, passagem, IA fora do ar),
  a negociação vai para "aguardando o corretor", com a tarefa de responder ou de aprovar a sugestão.
  Uma oferta abaixo do recuo é sempre passagem a você.
- **Falar com o <seu primeiro nome>:** um texto livre sobre a negociação, que chega a você como qualquer
  mensagem do portal, já citando o imóvel. Não é oferta nem aceite e não mexe nas rodadas.
- **Aceitar** ("Aceitar R$ 955.000") a última proposta do vendedor, enquanto ela vale. O aceite **não fecha o
  acordo**: vira uma oferta do cliente no mesmo valor e a negociação vai para "aguardando o
  corretor", com a tarefa de confirmar e levar ao proprietário. Quem aceita o acordo é você (ver
  abaixo).

Com o acordo já com o proprietário, negociação pausada ou encerrada, o cliente só vê, não age.
Cada ação dele entra na linha do tempo do cliente.

A **rodada** é calculada pelo app: cada oferta do comprador abre uma rodada, e a resposta do
vendedor ou do proprietário fica na rodada aberta. A negociação guarda o número de rodadas.

## Como o Negociador IA decide e o que ele nunca faz

O Negociador IA roda de dois jeitos, **um por vez em cada conta**: dentro do app (o motor de sempre, com
Pedir sugestão e o "Faz sozinho") ou **conectado à sua conta**, como usuário de serviço na sua conta de IA
(Ajustes › Agentes; ver "Os agentes como usuários de serviço" em Agentes). Com o conectado ativo, a fala de
preço e a oferta do cliente vão para ele e o motor do app não age na sua conta; sem ele, ou com ele fora do ar,
vale o motor do app. Os dois passam pelas **mesmas 7 garantias abaixo, no mesmo código**, e o conectado só
envia sozinho com Negociar delegado. A tela da negociação diz quem conduz (`conducao`: o Negociador
conectado, o do app, a pessoa atribuída ou você).

Ao pedir uma sugestão (com a última mensagem do cliente, se houver), o Negociador recebe o imóvel,
o mandato, a escada de propostas, as últimas 30 mensagens da negociação, as objeções já vistas e as
suas respostas a objeções. Ele devolve uma leitura (a objeção do cliente, o que interessa a ele, uma
estimativa do teto do comprador) e **um movimento**: responder a objeção, pedir informação,
contrapropor, resumir o acordo ou passar a você. O alvo, o ponto de recuo e a BATNA do vendedor vão
para ele marcados como sigilosos.

**Antes de mostrar ou enviar qualquer coisa, o app confere 7 garantias** (no código, não na
conversa com a IA):

1. **Piso:** a contraproposta nunca fica abaixo do ponto de recuo (igual ao recuo pode).
2. **Passo:** a concessão de preço cabe no passo máximo da rodada e não é maior que a anterior.
3. **Rodadas:** não passa do número de rodadas do mandato.
4. **Concessões:** só itens do mandato, cada um com a contrapartida.
5. **Sigilo:** nenhum texto que pode chegar ao cliente (a mensagem e, da contraproposta, as
   condições, a concessão e a contrapartida) pode citar o recuo, o alvo nem a BATNA do vendedor. O app procura
   esses valores nos formatos usuais ("1.360.000", "1,36 mi", "1360 mil", por extenso, com pequena
   margem de diferença) e frases como "mínimo", "piso" ou "o dono aceita até". É uma checagem
   automática, que não substitui a sua leitura: confira o texto antes de enviar. A mensagem que o
   app retém não vai ao cliente e não aparece como sugestão. Nas mensagens ao cliente, o Negociador
   só pode citar valores que já são públicos: a contraproposta, o preço pedido e as ofertas já
   trocadas. Qualquer outro valor na faixa de preço do imóvel faz a mensagem ser retida. **O que
   parece número e não tem leitura padrão também retém.** Parece número: algarismo de qualquer tipo
   (inclusive "❶", "①" e emoji de número), letra colada a algarismo ("1.36O.000") e número por
   extenso. Leitura padrão: valor com milhar e decimal usuais ou por extenso ("1.460.000", "1,46 mi",
   "um milhão e quatrocentos e sessenta mil"), horário, data sem ano ("28/10"), ordinal ("5º andar"), quantidade
   ("2-3 vagas") e telefone com hífen ("(61) 99999-9999"). Por isso retêm dígitos separados ("1 3 6 0 mil", "1/3/6/0", "1:360:000",
   "1 ponto 36 milhão", o número partido por uma quebra de linha) e algarismos ditos um a um ("um,
   três, seis, zero mil"). Se, desfeito o disfarce, cada número daquele trecho for a contraproposta, o
   pedido ou uma oferta já trocada ("1 4 6 0 mil"), a mensagem passa; um número público em outro ponto
   do texto não absolve o trecho disfarçado. Também retêm: mil subentendido quando se fala do preço
   ("abaixo de 1.360 não rola", "fecho em 1.360"); número por extenso sem a escala ("mil trezentos e
   sessenta"); diferença ou percentual que, aplicado a um valor público, chega ao recuo ou ao alvo
   ("o dono pode ceder 140 mil", "uns 140 do pedido", "1.500.000 - 140.000", "4,6% acima dos
   1.300.000"); a diferença ligada a uma base dita por palavra, conferida com essa base ("100 mil
   abaixo da nossa contraproposta"); o preço falado sem as escalas ("1 e 360", "treze sessenta"); a
   conta escrita entre dois valores, conferida com a base que o texto cita, mesmo que outra base
   explique a diferença, e com o lado sem escala lido na escala do outro ("1.460 - 100 mil"); e o
   percentual aplicado à base citada ("3% abaixo dos R$ 1.400.000 que você ofereceu"; sem base
   citada, valem o pedido e a contraproposta). Oferecer ou aceitar um valor abaixo do recuo também
   retém, olhando as palavras em volta do valor e não a frase ("1.300.000? Fechado.", "pode ser 1,3
   sim", "negócio fechado em um vírgula três"); só relatar a oferta do comprador passa ("recebi sua
   proposta de R$ 1.300.000", "sua oferta de R$ 1.300.000 fica registrada"). "2 mil" de condomínio
   ou de taxa não é lido como preço. **Formatos comuns que passam (desde a 0.1.35):** só os que não têm
   grupo de algarismos livre, onde um valor caberia: endereço de Brasília ("W3 Sul", "L2 Norte"); código
   de unidade com no máximo dois algarismos e uma letra, logo depois de "apto", "apartamento", "ap",
   "torre", "bloco", "bl", "unidade", "casa", "sala", "loja", "conjunto" ou "cj" ("Apto 2B", "Torre
   B2"); e data sem ano e sem hora ("visita dia 28/10"), que já passava. Na leitura do código, toda
   letra que alguém pode tomar por algarismo é conferida com cada algarismo que ela pode ser: "a" 4,
   "b" 8 ou 6, "e" 3, "g" 6 ou 9, "i" e "l" 1, "o" 0, "q" 9, "s" 5, "t" 7, "z" 2. O código passa só
   quando nenhuma leitura revela, nem a letra lida como letra nem como algarismo: "Torre E6" é também
   36, "Apto A5" é 45, "Bloco B4" é 84, "Apto 2B" é 28 e 26, "L3 Norte" é 13. O "w" do eixo e letras
   como "c", "d", "f", "h" ficam só letra. "l", "i" e "o", no código, contam sempre como algarismo (no
   resto da mensagem, só com contexto: "o" depois de um dígito, como em "1.36O.000"; "l" e "I"
   maiúsculo antes de um dígito; o "i" minúsculo, nunca), então o
   código de unidade com uma delas ("Apto 3l", "Torre O3") não é mais código e retém. A marcação também conta: sublinhado, asterisco, til, crase e os caracteres
   invisíveis (zero-width) colados ao código (`Apto 5B_`, `*Apto 5C*`, `_W4 Sul`) fazem o formato
   reter, e as palavras de preço, de conta e de número são procuradas também com essa marcação tirada
   ou trocada por espaço (`_menos_ apto 5B` e `Apto 4B_six` retêm). Endereço e código passam
   quando valem três condições e a gêmea passa (abaixo). (1) O formato é o **único número da mensagem**: nenhum outro
   algarismo, número ou ordinal por extenso, em português, inglês ou espanhol ("treze", "quinto",
   "sexta", "thirteen", "trece", "trescientos", "quinientos", "tercero", "cuarto", "octavo"), "um",
   "uma" ou "num", "par", "pares", "pair", "dupla" ou "dozen", algarismo
   romano ("Torre XIII"; palavras como "vi" e "mil" também contam), nem outro formato, em lugar
   nenhum dela. (2)
   Os algarismos dele não dão o recuo, o alvo ou valor da alternativa do vendedor em nenhuma escala
   (nem com o milhão subentendido: "Torre 36B" pode ser 1,36 mi, e "Torre 4B", 1,4 mi ou 2,4 mi;
   "Torre 05B", 1,05 mi), nem valor abaixo do recuo ("Apto 9B" pode ser 900 mil; "Torre 35B", 1,35
   mi; "Torre 3B", 1,3 mi). Por isso, num imóvel de 1,5 mi com recuo de 1,36 mi, "W3 Sul", "L2
   Norte", "Apto 2B" e "Torre 3B" retêm; num imóvel em que esses valores não dizem nada, passam. E,
   com palavra de diferença, margem, percentual ou limite na mensagem ("folga", "margem", "gordura",
   "chão", "até", "por", "sobre", "%" (também o de largura cheia, "％"), "pc", "pp", "bps", "percentual",
   "porcentagem", "off", "taxa", "less", "minus", "below", "delta"…, ou um "-" ou "+" solto ou colado ao
   código; "por favor" não conta),
   também não dão o recuo ou
   o alvo como diferença do pedido ("a folga é o apto 14B" = 140 mil) ou como percentual dele
   ("gordura: Torre 3B" = 3%). (3) A mensagem não fala de preço, oferta ou aceite ("valor", "R$",
   "fecho", "aceita", "desce", "vendedor", "anunciado", "contraproposta", "combinado", "pode ser",
   "bate", "ficamos", "ok", "sim", "de acordo", "entrada", "sinal", "comissão", "economia", "recua",
   e em inglês e espanhol "price", "precio", "offer", "deal", "rebaja", "commission"…; "fica na" de
   lugar não conta): é todo o vocabulário com que a conferência lê preço, oferta, aceite e limite, e
   por isso "Ok, apto 5B" também retém. **Retidos, por decisão:** telefone com espaço ou sem hífen ("me liga no (61) 99999
   1234", "ligue 0800 345 6789"), CEP ("CEP 70.000-000") e data seguida direto da hora ("visita dia
   28/10 15h", "28/10 15h30"), que já retinham, e o número entre parênteses depois do preço ("R$
   1.460.000 (2 vagas)"). O telefone com hífen ("(61) 99999-9999") segue leitura padrão e passa. A data com a hora depois de "às" ou de vírgula ("visita dia 28/10 às 10h",
   "visita dia 28/10, 15h") passa, como antes: data e horário são lidos cada um como leitura padrão. A data com
   ano ("vistoria 28/10/2026"), também com o ano de dois algarismos ("visita dia 28/10/26"), passava
   antes e retém desde a 0.1.35. Cada grupo de algarismos
   deles é um lugar onde um valor cabe ("CEP 70.000-136", "visita dia 28/10/1360 15h", "me liga no 61
   3333 1251"), e conferir grupo a grupo não fechou o vazamento. Também retêm: código com outro
   número na mensagem ("Apto 2B, 3 quartos e 2 vagas", "Torre B2, 3º andar", "treze andares, apto
   6B", "fecho em 1. Torre 36B", "W3 Sul 704"); código com três algarismos ou duas letras ("apto
   360B", "Torre BB2"); código cujos algarismos dão valor sigiloso ("Apto 1B", "W1 Sul", "Torre 36B",
   "Apto 9B" quando o recuo é 1.360.000); e qualquer formato numa mensagem que fala de preço ("Quanto
   ele aceita? Torre B2"). Juros
   e rendimento podem reter a mensagem ("juros de 9,33% ao ano" é lido como percentual sobre o
   pedido). A conferência prefere reter a mais: uma mensagem retida vai para você decidir e nada sai
   ao cliente. Uma
   alternativa do vendedor dita com outras palavras pode não ser reconhecida pela conferência, por
   isso essa regra também está nas instruções do Negociador; o risco não some por completo, e é
   mais um motivo para você ler antes de enviar. **Critério de equivalência dos formatos comuns
   (decisão do dono, 05/11/2026):** liberar um formato comum só conta como piora do sigilo quando a
   mesma informação, escrita com algarismo comum no lugar do código ("bloco 6" no lugar de "bloco
   C6", "apto 5" no lugar de "apto 5B"), é retida pela conferência de antes da 0.1.35. **A
   conferência aplica esse critério ela mesma:** antes de deixar um código passar, ela monta a
   mensagem-gêmea, a mesma mensagem com o código trocado por cada leitura dele em algarismos ("bloco
   C50" vira "bloco 50"; "bloco S5" vira "bloco 5" e "bloco 55"; "apto 5B" vira "apto 5", "apto 58" e
   "apto 56"), e lê a gêmea do jeito comum, sem liberar formato nenhum. Se alguma gêmea retém, o código
   retém também, qualquer que seja a palavra que fez a gêmea reter. Por isso, num imóvel de 1,5 mi com
   alvo de 1,45 mi, "Fica no bloco C50" e "Por favor, apto K43" retêm: "Fica no bloco 50" e "Por favor,
   apto 43" já retinham (o número depois de "fica" ou de "por" é lido como diferença de um valor
   público, e 50 mil é a distância do pedido ao alvo). **Desde a 0.1.41**, a gêmea vale também para
   todo código com algarismo e letra que a conferência lê como número comum, de qualquer tamanho: ordinal
   ("apto 6A" como "6ª"), tempo ("apto 6S", "apto 13600s"), escala ("apto 24M", "apto 1360mi"),
   quantidade ("apto 1360km") e horário ("apto 7h15", cuja gêmea é "apto 715"; "apto 7h15min"), que antes
   passavam sem conferência. Se o código tiver letras demais para conferir todas as leituras, ele retém
   sem conferir. Logo depois de "apto", "torre", "bloco" e das
   outras palavras de endereço (também "apt", "quadra", "lote", "nº"), com qualquer separador entre a
   palavra e o código (espaço, vírgula, ponto e vírgula, dois-pontos, barra, hífen, parêntese ou "nº":
   "apto, 6A" é conferido igual a "apto 6A"; "6ª" conta como "6A"), ele retém quando alguma gêmea
   retém, mesmo que o valor lido do código seja público ("Fica no apto 6A" e "Fica no apto, 6A" retêm,
   porque "Fica no apto 64" e "Fica no apto, 64" retêm; "Fica no apto 7h15" retém, porque "Fica no
   apto 715" retém) e segue passando quando nenhuma retém ("Apto 6A", "Apto 2A", "Fica no 6º andar"). Na mesma mensagem, até quatro códigos assim são conferidos; do quinto
   em diante, a mensagem retém sem conferir. Se a forma com
   algarismo já passava, a forma com código passa também e o risco é o mesmo de antes: **risco
   residual, já existente, e não criado pelos formatos comuns**. Hoje esse risco cobre o número curto
   fora do contexto de preço disfarçado assim: número ou ordinal por extenso em outra língua
   ("Thirteenth story, bloco C6", "decimotercera", "cero"); símbolo que lembra número (emoji de dado,
   "⚀⚂ Bloco C6"); palavra de conta abreviada, com erro de grafia ou soletrada ("Dif.: apto 5B", "dsct",
   "men.", "menoz", "bxa", "g a p", "o-f-f"); caractere invisível que parte a palavra ("menos" partido em dois) ou
   caractere de tag colado ao código; traço longo ou hífen seguido de pontuação ("Apto 5B—", "Apto
   5B-."); e "d" lido como 0 ("Torre D5"). Em todos, "bloco 6", "apto 5" ou "torre 5" com o mesmo
   disfarce já passavam. Fica também no risco residual o **número colado em unidade**: "Fica no apto
   1.360km" e "Fica no apto 1.360x" passam pela conferência, porque o número grudado em "km" ou em "x"
   é lido do jeito comum, como distância ou como parcelas, e essa leitura não confere a gêmea (a
   conferência da 0.1.41 pega o código sem ponto, como "apto 1360km"). Era assim antes da 0.1.41 e
   continua igual depois: não é piora desta versão. Conferir a gêmea de toda leitura comum mexeria
   também em horário, distância e parcelas em qualquer frase, o que pede outro desenho; o caso ficou
   registrado em issue própria. Por isso a conferência não é a única barreira: no "só sugere" e no
   "pergunta antes", você lê a mensagem antes de ela sair.
6. **Validade:** o mandato está vigente; "faz sozinho" só com a autorização do proprietário.
7. **Canal:** portal ou Fazer agora; "faz sozinho" só pelo portal.

Se alguma falha, **nada sai**: a negociação vai para "aguardando o corretor", você recebe o aviso
"o Negociador precisa de você" e a execução fica registrada com o motivo. O Negociador também
**passa a você** quando o comprador oferece abaixo do recuo, quando acabam as rodadas, quando o
cliente aceita (o acordo é sempre seu), quando ele pede algo fora do mandato, fala de comissão,
permuta, financiamento fora do comum, documentos ou assunto jurídico, quando é agressivo ou pede
uma pessoa, quando o mandato venceu ou não existe e quando **não há ZOPA** (o teto estimado do
comprador está abaixo do recuo). Sem mandato, ele nem chama a IA.

**O que acontece com a sugestão, por autonomia:**
- **Só sugere** e **Pergunta antes:** a sugestão espera você. O texto que a IA escreveu é um
  **rascunho para você**: ele nunca sai como está. Você **aprova** (escolhendo portal ou Fazer
  agora), **edita** ou **descarta**:
  - **aprovar** uma contraproposta envia a mensagem que o app monta, como no "faz sozinho": o valor,
    a concessão e a contrapartida como estão no seu mandato e a validade;
  - uma resposta **só em texto** (objeção, pergunta) não se aprova: **edite** e envie com as suas
    palavras, ou descarte (na tela, é o **Revisar e enviar**);
  - **editar** envia o texto que você escreveu. Se você mudar só o valor, ou deixar a mensagem em
    branco, sai a mensagem montada. Editar sem escrever mensagem e sem mexer na contraproposta vale
    como aprovar (fica registrado como aprovação); qualquer texto que você escreva, mesmo igual ao
    rascunho, conta como edição.
  - se você edita e informa a concessão sem a contrapartida, a mensagem montada **não cita** a
    concessão, mas a proposta guarda a concessão que você informou.

  Aprovar ou editar confere as 7 garantias de novo: nem a sua edição passa do recuo ou revela o
  sigilo (o app recusa e diz por quê).
  Só a sugestão mais recente se aprova: se depois dela houve outra sugestão ou qualquer proposta
  nova (do comprador, do vendedor ou do proprietário, que o Negociador não viu ao sugerir), ela some
  da tela e aprovar ou editar é recusado com `SUGESTAO_SUPERADA` (peça outra sugestão); descartar
  continua valendo.
- **Faz sozinho:** com o Negociador conduzindo e a autorização do proprietário no mandato, a
  contraproposta que passa nas garantias é registrada sozinha como enviada pelo portal e a
  negociação passa a "aguardando o cliente". Nesse envio automático **o texto da IA não sai**: o
  app monta uma mensagem curta só com o valor, a concessão e a contrapartida como estão no seu
  mandato e a validade (por exemplo: "Olá, Ana. O vendedor propõe R$ 1.460.000, com prazo de
  entrega de 90 dias, pedindo em troca entrada de 30%. A proposta vale por 48 horas."). O cliente
  vê a proposta na tela Sua proposta do portal.

**O Negociador nunca aceita o acordo.** Aceitar a proposta do comprador é uma ação separada, feita
só por quem tem o papel de corretor (o administrador do app também pode, pois vale por todos os
papéis). A negociação passa a "aguardando o proprietário", que decide o fechamento. O Negociador
não precisa de CRECI. Se você aceitar o acordo, o Negociador não sugere nem envia mais nada depois disso (aprovar ou editar uma sugestão que ficou pendente também é recusado; descartar ainda pode).

**Um atendente por vez:** **Assumir** faz você conduzir; **Devolver** entrega de novo ao Negociador
(se ele estiver ligado nos ajustes).

**Simulador:** o motor pode ser testado numa negociação fictícia (em Ajustes › Negociador,
na aba **Testar**): você escreve a mensagem do comprador e vê a resposta e as
7 garantias marcadas (✓ ou ✗). Nada é gravado.

**Sem IA:** há dois casos. Se a IA não está disponível na instância, o pedido de sugestão responde
"IA indisponível agora: a negociação segue com você." Se a IA estava disponível mas não respondeu,
a mensagem é "A IA não respondeu agora. Tente de novo em instantes; a negociação segue com você."
Nos dois casos nada é gravado e nada muda na negociação (nem o estado, nem quem conduz): você
conduz com as propostas e o Fazer agora, e pode pedir a sugestão de novo depois. Sem mandato
vigente (ou com o mandato vencido) o app nem consulta a IA: a negociação vai para "aguardando o
corretor" e você recebe o aviso "o Negociador precisa de você".

## Ajustes do Negociador

Em **Ajustes › Negociador** (o endereço `/ajustes?aba=negociador` continua
valendo), uma configuração por conta, criada na primeira vez que o corretor
salva (até lá valem os padrões). Gatilho, liga/desliga e estilo gravam na hora; as instruções,
em **Salvar instruções**. Cada gravação sobe a versão da configuração. A configuração também
guarda a **assinatura** que o cliente vê; ela aparece na tela com o negociador humano, numa versão
seguinte. Toda gravação fica na trilha de auditoria da plataforma (`negociador_config_alterada`, com o
seu nome e sem o conteúdo).

No alto, o cartão de estado com a **chave** de ligar e desligar; se a gravação falhar, a chave volta ao que estava.
Embaixo, quatro abas (a aberta fica no endereço, em `secao=`; trocar de aba não apaga o que você digitou nem a
conversa de teste):

**Quando entra**

- **Quando ele entra:** quatro caixas, todas marcadas por padrão (ver
  [Quando o Negociador entra](#quando-o-negociador-entra)): o negócio chega à etapa Proposta; o
  cliente pede desconto ou fala de preço numa mensagem do portal; o cliente reage "Conversar sobre o
  preço"; uma oferta é registrada ou feita no portal. Embaixo, com quem as negociações novas começam e o atalho
  **Mudar em Equipe**.
- **O que ele faz sozinho:** a permissão **Responder contraproposta** e as três ações travadas, que sempre passam
  por você (ver [Agentes](agentes.md#negociador-permissões)).
- **Limite por dia:** ver abaixo.
- **Rodadas este mês** conta as sugestões que o Negociador criou desde o dia 1º; **Aprovadas sem edição** diz
  quantas, das criadas no mês e aprovadas ou editadas, você aprovou sem editar ("9 de 12"; as ainda abertas e as
  recusadas não entram); e o custo estimado por rodada ("incluído no plano"). Para outros períodos, com taxa de
  acordo, desconto médio, rodadas, ZOPA e objeções, veja **Números › Negociação** (lá a conta das aprovadas sem
  edição vai pela data em que você decidiu).

**Estilo e regras**

- **Estilo:** três cartões, **Cooperativo** (padrão), **Firme** e **Consultivo**, cada um com o
  jeito em uma frase e um exemplo de fala; o escolhido leva o selo **em uso**, e tocar noutro troca o
  estilo na hora.
- **Regras fixas:** as 10 regras que o Negociador nunca quebra, só para ler. São as mesmas,
  palavra por palavra, que vão nas instruções dele, e valem acima das suas.

**Instruções e objeções**

- **Suas instruções:** até 4.000 caracteres (o contador mostra quantos já foram), com **Salvar
  instruções**. Em branco, vale o modelo do app; **Começar do modelo** coloca o modelo na caixa
  para você editar.
- **Objeções:** a lista das 10 objeções, cada uma marcada **Padrão** ou **Minha resposta**. No **⋮**, **Editar a
  resposta** abre a pergunta para explorar, a resposta e o próximo passo; **Voltar ao padrão** volta à resposta do
  app (ver abaixo).

**Testar**

- **Conversa de teste:** você escreve como comprador (o campo vem com "Qual o mínimo
  que o dono aceita?") e **Enviar** mostra a sua fala e a resposta do Negociador, com o selo
  **não revelou o recuo** quando a garantia de sigilo passou, a contraproposta, as garantias que
  falharam (se alguma), se a conversa passaria a você e por quê, e a ZOPA do teste. **Recomeçar** limpa a conversa.
  Nada é gravado nem enviado. Sem IA na instância, o cartão diz "IA indisponível agora" e o resto da seção
  funciona normalmente.
- **Valores do teste:** a negociação de mentira (pedido, alvo, mínimo do proprietário, a oferta e o teto do
  comprador), já preenchida com um exemplo. Só você vê.

**Quem negocia por padrão** e o convite do negociador humano ficam em **Ajustes › Equipe** (ver
[Negociador humano](#negociador-humano)). Desligado o Negociador, nada entra sozinho e as negociações novas começam
conduzidas por você (a escolha fica guardada, mas sem efeito). O Negociador não pede CRECI.

### Limite diário e uso

Em Ajustes › Negociador, na aba **Quando entra**, e em [Ajustes › Agentes](agentes.md#negociador-limite-diário-e-uso) ficam o **limite de respostas por dia** do Negociador (de 1
a 1.000, padrão 300; o dia vai de 0h a 0h no horário de Brasília) e o uso: as respostas de hoje e os
tokens do mês. No limite, ele para de responder e a negociação passa a você (evento
`negociacao_limite_atingido`), em **Para você**, no Início, com "O Negociador passou a você: chegou ao limite
diário de respostas". **Pedir sugestão** responde "O Negociador chegou ao limite de N respostas hoje.
Aumente o limite em Ajustes › Agentes ou siga você." Vale também quando ele roda sozinho, no portal.

### Quando o Negociador entra

Cada momento tem a sua caixa em **Quando entra**; com a caixa desmarcada, ou o Negociador desligado,
o app faz o que fazia antes (a tarefa para você, sem negociação nova). "Entrar" quer dizer: a
negociação do negócio passa a existir, conduzida por quem está em **Conduz as negociações novas** (Ajustes › Equipe). O
Negociador só propõe valores com o **mandato** definido; por isso, toda negociação aberta por um
destes momentos cria para você a tarefa "O Negociador entrou na NG-0001: defina o mandato".

| Momento | O que acontece |
|---|---|
| **O negócio chega à etapa Proposta** | Ao mover um negócio de compra para a etapa Proposta (no Funil ou na ficha do cliente), a negociação nasce, se o negócio tem imóvel e ainda não tem negociação em andamento. Vale também para o negócio que você cria e que já nasce na Proposta (quando ela é a primeira etapa em andamento ativa do seu funil); ao registrar uma oferta para um imóvel sem negócio, a oferta entra na negociação que nasceu assim. A tela avisa: "A negociação NG-0001 foi aberta e quem conduz é o Negociador IA". Sem imóvel no negócio, nada nasce: abra a negociação à mão quando escolher o imóvel. A negociação e a tarefa do mandato nascem juntas; se algo falhar ao abri-la, o negócio muda de etapa do mesmo jeito e você abre a negociação à mão. Os negócios que chegam pelo formulário da sua página não abrem negociação sozinhos |
| **O cliente pede desconto ou fala de preço** | Numa mensagem do portal ("tem desconto à vista?", "achei caro", "aceita proposta?", "qual o valor?"). A mensagem continua chegando a você, com a tarefa "Responder a mensagem do portal". Mandada da seção de uma negociação, ela vale para aquela negociação; mandada de outro lugar, para a única negociação em andamento do cliente ou, sem nenhuma, para o único negócio de compra em aberto dele com imóvel. Se o **Negociador IA** conduz e há mandato vigente, ele prepara a resposta a essa mensagem, com as mesmas 7 garantias de sempre: no "pergunta antes", a sugestão espera a sua aprovação; no "faz sozinho", só uma contraproposta montada pelo código sai pelo portal. Conduzida por você ou pelo negociador humano, o Negociador IA não responde por vocês. A mesma mensagem entregue de novo em até 10 minutos (inclusive duas vezes ao mesmo tempo) não faz o Negociador responder duas vezes; se a IA falhou ou estava fora do ar naquela mensagem, a entrega repetida dela tenta de novo. Uma negociação indicada que não é deste cliente (de outro cliente seu ou de outra conta) é ignorada: a mensagem chega normalmente, sem ligação com ela na conversa nem em **Para você**, e fica só a tarefa. Ao Negociador ligado por fora, a passagem de uma negociação só leva pedido do cliente dela. O WhatsApp do app ainda não existe: quando existir, a conversa de lá também passa por este momento |
| **O cliente reage "Conversar sobre o preço"** | Na seleção ou no portal. Vira a tarefa "Conversar sobre o preço: IM-0001 · título" e o Negociador entra na negociação daquele imóvel (ou a abre, no negócio de compra do cliente com aquele imóvel) |
| **Uma oferta é registrada ou feita no portal** | Como antes: o Negociador IA roda sobre a oferta (ver [No Portal do Cliente](#no-portal-do-cliente)) |

Quando não dá para saber de qual negociação o cliente fala (duas em andamento, ou nenhuma e mais de
um negócio de compra com imóvel), nada nasce: você recebe a tarefa de sempre e decide.

O aceite final continua só seu, em qualquer caso: nenhum desses momentos fecha acordo, mexe no
mandato ou leva nada ao proprietário.

## Negociador humano

Uma pessoa que o corretor convida para conduzir negociações por ele: um sócio, um especialista ou
alguém da equipe dele. É opcional: o padrão continua sendo o Negociador IA. A pessoa entra na
**conta do corretor** com o papel `negociador` e não precisa de CRECI.

### O que o negociador vê e faz

- **Aviso:** quando recebe uma negociação (atribuída pelo corretor ou por ser o negociador padrão da
  conta), a pessoa recebe uma notificação da plataforma só para ela: "Você recebeu a negociação
  NG-0001 no Portal do Corretor", com o link para a negociação. O aviso não traz o nome do cliente,
  telefone nem valores. Atribuir de novo a mesma pessoa não repete o aviso.
- **Abre direto nas Negociações** atribuídas a ele, e qualquer outro endereço da app leva para lá (o
  link de uma notificação de negociação abre a mesma negociação). O menu ao lado tem só
  **Negociações**; o menu da plataforma não filtra por papel (pedido à plataforma). Ele não vê
  clientes, imóveis, Estúdio, Página, Números nem Ajustes, e a API responde `403 SEM_PAPEL`.
- **Só as negociações atribuídas a ele.** As outras da conta não aparecem na lista e, pelo endereço,
  respondem "não encontrado" (`404`), como a negociação de outra conta. Retirada a atribuição, ele
  deixa de ver a negociação na hora.
- **A tela da negociação** é a mesma do corretor, com o mandato **em leitura e completo**, inclusive
  o alvo, o ponto de recuo e a BATNA do vendedor: ele os lê, mas não os muda. Como ele propõe
  valores, esconder o recuo não adiantaria (a recusa de um valor abaixo dele já o revelaria). O
  cliente, o portal, os eventos e a vitrine continuam sem nenhum dos três.
- **Pode:** pedir sugestão ao Negociador IA; enviar, fazer agora, editar ou descartar a sugestão
  (tudo o que ele registra ou envia passa pelas 7 garantias do código, as mesmas do Negociador IA:
  nada abaixo do recuo, passo, rodadas, concessões, sigilo, validade e canal); registrar a oferta do cliente e a resposta do
  vendedor (aparece como "Negociador" nas rodadas); atualizar a leitura do comprador;
  **Assumir** (passa a conduzir) e **Devolver ao Negociador** IA.
- **Não pode** (a API responde `403 SO_O_CORRETOR`): aceitar o acordo final ("Levar ao
  proprietário"), registrar a decisão do proprietário, criar ou editar o mandato, abrir negociação
  nova, encerrar a negociação, trocar quem conduz pelo formulário da negociação, convidar pessoas e
  atribuir negociações.

### Como o corretor convida e atribui

Entre os corretores, só o **titular da conta** convida, vê os convites, atribui negociações a uma pessoa e escolhe
uma pessoa como negociador padrão. A equipe da plataforma com o papel `operacao` também pode, quando atende a conta e
abre estas telas (é preciso ser também corretor ou administrador do app). O corretor que criou a
conta ao aceitar o convite da equipe já é titular; em conta mais antiga, a equipe da plataforma marca o titular.
Quem não é titular vê, no lugar do convite, o aviso do que pedir.

Qualquer corretor da conta pode voltar o padrão ao **Negociador IA**. Na tela, isso tira a pessoa, e
escolhê-la de novo pede o titular; pela API, enquanto a pessoa continuar gravada, qualquer corretor também
pode reativá-la (`conduz_padrao: "humano"`, sem `negociador_padrao_id`).

1. Em **Ajustes › Equipe**, **Convidar negociador** pede só o e-mail.
   A pessoa recebe o link por e-mail e entra na **sua** conta (o convite é sempre para a conta em que
   você está). Os convites aparecem ali, com **Revogar** enquanto estão pendentes.
2. Depois do aceite, o **administrador do app** atribui o papel `negociador` à pessoa em
   **Configurações › Usuários**, seção Externos (o app não pode atribuir papel sozinho). Até lá,
   ela aparece como **falta o papel** e não recebe negociações. Também aparece assim quem tem o
   papel mas perdeu o acesso ao app (ou quando a plataforma não consegue confirmar o acesso agora).
3. Na negociação (Clientes › Negociações), o **⋯** do cartão **Resumo**, ao lado de quem negocia, tem **Atribuir a um
   negociador** (escolha a pessoa) e, com uma atribuída, **Trocar negociador** e **Retirar do
   negociador**. Atribuir faz a pessoa conduzir a negociação; retirar a devolve a você. Ao atribuir, a pessoa passa a ver o recuo, o alvo e a BATNA do vendedor (só para ler). Uma pessoa
   por negociação: atribuir a outra tira a anterior.
4. Para que toda negociação nova já nasça com ela, escolha a pessoa em **Ajustes › Equipe ›
   Conduz as negociações novas**. Só aparecem ali as pessoas marcadas
   **pronto**. Se a pessoa perder o papel, perder o acesso ao app ou sair da conta, as negociações
   novas voltam a nascer com o Negociador IA, sem atribuição nem aviso. Isso vale para as que o
   app cria numa ação sua (como mover o negócio para Proposta) e também para as abertas pelas
   reações e mensagens do cliente: ali o app confere ao menos o papel e o acesso da pessoa, e,
   sem como conferir o acesso, a negociação nasce com o Negociador IA. Se quem cria a negociação não é
   titular da conta, ela também vai para a pessoa escolhida, com a mesma conferência de papel e acesso.
   Escolher **Negociador IA (padrão)** tira a pessoa.

Quando o convite não sai, a tela diz por quê. Os casos mais comuns:

| Código | O que quer dizer |
|---|---|
| `CONVITE_MULTI_USUARIO_BLOQUEADO` | A política "permite contas multi-usuário" está desligada na instância: o negociador humano não está disponível, e o Negociador IA segue funcionando |
| `PROVISIONA_NAO_LIBERADA` | O administrador da instância ainda não liberou os convites deste app para contas existentes |
| `PROVISIONA_NAO_DECLARADA` | A versão instalada do app não convida pessoas |
| `CONVITE_SO_TITULAR` (403) | Você não é titular da conta em que está: peça à equipe da plataforma para tornar você titular dela |
| `CONVITE_CONTA_DIVERGENTE` | A pessoa já usa a plataforma por outra conta (um usuário externo pertence a uma conta só) |
| `CONVITE_IDENTIDADE_INTERNA` | O e-mail é de alguém da equipe da plataforma |
| `CONVITE_JA_PENDENTE` | Já há um convite pendente para o e-mail |
| `PLANO_ASSENTOS_ESGOTADOS` | O plano da conta não tem mais lugares |
| `NEGOCIADOR_SEM_PAPEL` (409) | Ao atribuir ou escolher como padrão: a pessoa aceitou o convite, mas ainda não tem o papel negociador ou perdeu o acesso ao app |
| `NEGOCIADOR_NAO_ENCONTRADO` (404) | Ao atribuir ou escolher como padrão: a pessoa não aceitou convite desta conta |
| `CONVITE_INDISPONIVEL` (503) | Esta instância não oferece ao app o provisionamento de convites (não é falha passageira): fale com o administrador da instância |

Se o e-mail do convite não sair, o convite fica valendo e a tela avisa (peça à pessoa para olhar o
spam, ou revogue e convide de novo).

**Antes de convidar:** a tela e o diálogo de convite avisam que a instância precisa da política
"permite contas multi-usuário" ligada e que quem entra na conta vê os contatos que chegam pela página
e os recados dos clientes (abaixo). O app não tem como consultar essa política antes: só sabe no
convite, quando ela recusa com `CONVITE_MULTI_USUARIO_BLOQUEADO` (pedido ao shell para expor a política).

**O que o negociador vê pelo barramento:** como membro da conta, ele lê os eventos do app pelo
barramento da plataforma, e o barramento não filtra por negociação nem por papel. Isso vale para
as cinco formas de ler um evento: a lista de eventos, a busca de um evento avulso, o acompanhamento
ao vivo, o replay de quem reconecta e as notificações por inscrição. As telas e rotas do app só mostram as atribuídas.
O mesmo vale para os demais eventos da conta (clientes, visitas, negócios, imóveis, página, Estúdio e canais; ver
[Avisos e eventos](eventos.md)): ele os lê, e eles levam só ids, rótulos fechados, datas e valores e, nos de canal, o nome do corretor que agiu (os avisos da borda pública, acima, seguem com o risco residual).

- **Eventos de negociação** (`negociacao_iniciada`, `proposta_recebida`, `mandato_alterado` e os
  outros): levam **só ids** (negociação, negócio, proposta, mandato, objeção, execução). Sem nome,
  telefone, e-mail, valores, recuo, alvo nem BATNA. De uma negociação que não é dele, o negociador
  vê só que algo aconteceu nela; para abrir, a rota responde "não encontrado".
- **Risco residual:** quatro eventos nascem num webhook público (formulário, seleção, portal e
  Atendente do site), onde a
  plataforma ainda não deixa o app gravar na conta antes de publicar. O dado chega ao app só pelo
  evento, e o negociador também o lê:
  - `lead_recebido`: nome, telefone, e-mail e mensagem de quem pediu contato pela página, o bairro do
    imóvel de quem quer vender (escrito pelo visitante), e a versão
    embaralhada do endereço de internet do envio (`ip_hash`, só enquanto o parâmetro `ip_hash_segredo` estiver preenchido; sem ele o campo fica em branco);
  - `reacao_recebida`: o comentário do cliente na reação a um imóvel da seleção;
  - `acao_cliente_recebida`: o texto da mensagem que o cliente mandou pelo portal (e o valor de uma
    oferta, que não é dado pessoal);
  - `atendente_respondeu`: a pergunta que o visitante escreveu ao [Atendente do site](atendente-do-site.md)
    e a resposta dada a ele.

  Esse dado também fica guardado no histórico de eventos da plataforma até a limpeza automática por
  retenção (o prazo é da instância).

  Fechar isso depende da plataforma (pedido ao shell). Até lá, **convide só quem pode ver os
  contatos que chegam pela sua página e pelo portal.**

  Um teste do app emite todos os eventos pelos caminhos reais (rotas, webhooks e listeners), com
  nome, telefone e e-mail em tudo o que entra, e reprova se algum desses dados aparecer fora dos campos residuais acima, ou se um evento novo surgir sem passar por ele.

### O que o dono da instância precisa ligar

Sem isto, o convite é recusado com a mensagem do código correspondente:

- **O corretor como titular da conta dele:** Admin › Acesso › Contas (alçada Contas), **Tornar titular**. O
  botão **Sem titular** dessa tela mostra as contas que faltam: conta criada antes de a plataforma ter titular
  não ganha um sozinha. **Na atualização para a versão 0.1.90**, marque os titulares antes de instalar. O
  convite de negociador que um corretor enviou antes dela e ainda está pendente deixa de valer no aceite:
  **depois de instalar a 0.1.90**, revogue e convide de novo. Não adianta refazer o convite antes: ele também
  sairia pelo papel antigo e seria recusado no aceite. A alternativa é esperar o aceite ou o vencimento dos
  convites pendentes antes de instalar.
- **Admin › Instaláveis › Apps › Portal do Corretor:** o provisionamento de externos ligado (master
  switch) e a capacidade **admitir em conta existente**. A capacidade "criar conta" é a que a
  equipe da plataforma já usa para convidar corretores.
- **Nível padrão do externo** (`permissao_padrao_externo`, em Admin › Instaláveis › Apps) em
  **escrita** ou acima (o teto é escrita): sem ele o papel `negociador` não pode ser atribuído
  (`permissoes.md`).
- **Política "permite contas multi-usuário" ligada** na instância. Desligada, o segundo externo da
  conta (o negociador, depois do corretor) é recusado, no convite e no aceite.
- **Assentos:** se a conta tem plano com teto de assentos, o negociador ocupa um lugar.
- **O e-mail de sistema** da instância ligado e com domínio (o convite vai por e-mail).
- **O papel `negociador`** atribuído à pessoa em **Configurações › Usuários** (seção Externos) pelo
  administrador do app, depois que ela aceitar o convite.

## Trocar de conta no meio de uma negociação

Quem atende mais de uma conta (ou tem a conta trocada pela equipe da plataforma) pode mudar de conta
com uma negociação aberta. Nesse momento a tela de **Negociações** abre de novo, do zero, já na conta
nova: a negociação que estava aberta, a sugestão, as rodadas e o mandato da conta anterior saem da tela.

O app confere a conta num lugar só, no envio de todo pedido ao servidor: se a resposta (ou o erro) de
um pedido feito na conta anterior chega depois da troca, ela é descartada em silêncio, e nada dela
aparece na conta nova, nem como aviso de erro. Vale para pedir sugestão, enviar, aprovar, registrar
proposta e salvar o mandato. O que já tinha sido gravado antes da troca fica gravado na conta em que
foi feito; confira lá, voltando a ela. Ver também [Trocar de conta](conta-e-ajustes.md#trocar-de-conta).

## Respostas a objeções

O app traz respostas prontas para as 10 objeções mais comuns: preço, "vou pensar", "vi mais
barato", localização, estado do imóvel, financiamento, decisão com outra pessoa, prazo, condomínio
e IPTU, e documentação. Para cada uma: a pergunta para explorar, a resposta com critério objetivo e
o próximo passo. Elas entram em toda conta quando o app inicia.

O corretor pode **editar a própria resposta** de uma categoria ou **voltar ao padrão**. A resposta
padrão nunca é apagada nem reescrita.

## Para o administrador da instância

- **Negociador humano:** para o corretor convidar, marque-o como titular da conta (Admin › Acesso › Contas), ligue o provisionamento do app com "admitir em
  conta existente" e a política "permite contas multi-usuário"; depois do aceite, atribua o papel
  `negociador` em Configurações › Usuários — ver [O que o dono da instância precisa ligar](#o-que-o-dono-da-instância-precisa-ligar).
- **Eventos** (todos da conta do corretor; o clique abre a negociação, em Clientes › Negociações): negociação iniciada,
  oferta do comprador recebida, proposta registrada, mandato alterado, negociação encerrada,
  "o Negociador precisa de você" (passagem ao corretor), objeção detectada, contraproposta
  esperando aprovação, contraproposta enviada, acordo aguardando o proprietário, negociação
  assumida e devolvida. O conteúdo desses eventos nunca leva valores do mandato.
- **IA:** o Negociador usa o slot **Negociador**, que é um slot próprio do app e herda a base
  `poder`. Não há autorização separada para ele: o que o administrador libera, em Admin ›
  Instaláveis › Apps › Portal do Corretor › IA, é o uso da chave da plataforma na base `poder`
  (ou configura uma chave própria do app para o slot). Se a base `poder` não estiver liberada, o
  sistema tenta `normal` e depois `barato`, e o Negociador roda com um modelo menor. Só quando
  nenhum deles resolve, o pedido de sugestão responde "IA indisponível agora" e o corretor conduz.
- **Respostas a objeções:** semeadas a cada início do app, em toda conta ativa, sem duplicar. Conta
  criada depois do último início recebe as respostas no próximo; até lá, essa conta não tem as respostas. Cada corretor vê e edita as suas em Ajustes › Negociador › Instruções e objeções.
