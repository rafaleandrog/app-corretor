---
titulo: Números, envios e dados de demonstração
descricao: Os números do corretor (leads, conversão por etapa e por canal, gráficos, vendas, VGV, previsão de comissão, negociação), o histórico de envios e a conta de demonstração.
---

# Números, envios e dados de demonstração

## Números

**Números** (o antigo Desempenho; o endereço `/desempenho` continua valendo como apelido de `/numeros` e,
sem relatório, abre a aba Conversão do Início) fica em duas colunas
(no celular, uma só):

- **À esquerda, os relatórios:** **Funil e conversão** (o primeiro) · **Resumo** · **Origem dos contatos** ·
  **Conteúdo** · **Negociação**. Tempo de resposta e
  Mensageiro só aparecem quando o WhatsApp chegar, e Créditos não entram em Números.
  O relatório aberto fica no endereço (`/numeros?relatorio=funil`; o `?item=` antigo continua abrindo).
  A **Conversão** mora no Início ([A aba Conversão do Início](#a-aba-conversão-do-início)): `/numeros` sem
  relatório e `/numeros?relatorio=conversao` abrem a aba, com o período e os filtros do endereço.
  O **Voltar** do título de Números (**Conversão**) leva de volta à aba.
- **À direita, o relatório aberto.** No alto, o título e três escolhas:
  - o **período**: 7, 30 ou 90 dias, ou 12 meses (`?dias=30`), sempre comparado ao período anterior
    de mesmo tamanho;
  - **Comparar**: ligado (o padrão), cada número traz a comparação em texto pequeno e os gráficos
    mostram o período anterior ao lado; desligado (`?comparar=0`), só o período;
  - a **origem**: **Todas as origens** ou um canal que teve leads (`?origem=instagram`). Com um
    canal, todos os números contam só os negócios daquele canal; as visitas feitas, que não têm
    origem, aparecem como "—".

  Em **Funil e conversão** há também **Filtros**, com o **imóvel** (`?imovel=`) e o **tipo** (`?tipo=`), os mesmos
  da aba Conversão. Eles valem para o relatório inteiro: o gráfico **Contato vira visita, por semana** e os outros
  números contam os mesmos negócios. Os negócios ainda sem imóvel ficam de fora, e um aviso diz quantos. **O que
  melhorar** é a exceção: leva à lista de Clientes, que não filtra por imóvel, então segue só a origem, e o cartão
  avisa isso. Ao abrir outro relatório, os dois filtros saem.

  As escolhas ficam no endereço sem criar entrada no histórico do navegador (o Voltar não as
  desfaz), e recarregar ou abrir o link guardado mantém as mesmas. Se a leitura do filtro novo
  falhar, a tela mostra o erro, com a opção de tentar de novo, e não os números do filtro anterior.
- **Embaixo do relatório:**
  - **O que melhorar**: uma leitura curta feita pelo app com os números do período, sem IA. Ela
    aponta o passo do funil em que mais se perde (entre contato → visita, visita → proposta e
    proposta → venda) e o motivo de perda informado mais comum (as perdas marcadas sem motivo não
    entram nessa escolha). Havendo esse motivo, **Ver os N clientes**
    abre Clientes só com quem teve negócio de compra perdido por ele desde o início do período (e
    do canal escolhido, se houver). N conta clientes, não negócios: dois negócios perdidos do mesmo
    cliente contam um, e negócio sem cliente não conta. Em Clientes, uma faixa diz que o filtro veio de Números, com **Tirar o
    filtro**;
  - **Melhores origens**: até quatro canais, os que mais levaram leads do período à visita (no
    empate, os com mais leads), com as visitas e os leads de cada um;
  - **Exportar CSV**: baixa uma planilha (separador `;`) com um indicador por linha, o período e o
    anterior: leads, etapas, taxas, vendas, VGV, ciclo, visitas, captações, comissão prevista,
    leads fora do horário, peças publicadas, leads por origem, perdas por motivo e leads por hora.
    Só números da conta, nenhum dado de cliente. A planilha segue os filtros e diz quais são: a
    origem e, se escolhidos, o imóvel e o tipo. **Peças publicadas** não segue filtro, e **Visitas
    feitas** fica em branco com qualquer um deles.

Os quatro números de cada relatório ficam numa linha (no celular, em pílulas), em janelas a partir de ~1377 px de largura; abaixo disso o quarto cai para a linha de baixo até o shell ajustar o `urbi-grid` (pedido 31). Valores em reais
de R$ 1.000 para cima aparecem sem centavos ("R$ 103.338"); abaixo disso, com centavos.

### Resumo

Quatro números: **Leads**, **Conversão total**, **Vendas** e **Comissão prevista**. Abaixo de cada
um, em texto pequeno, a comparação com o período anterior ("+3 que nos 30 dias anteriores"; nas
taxas, em pontos). A comissão prevista não tem comparação: é a previsão de hoje, sobre os negócios
em andamento. Depois, **Resultados** (VGV, ciclo médio, visitas feitas e captações) e **Leads ao
longo do período**.

### Funil e conversão

Quatro números: **Contatos** (os leads), **Contato → visita**, **Visita → proposta** e **Ganhos**
(com o valor das vendas, quando há). Depois:

- **Até onde os contatos chegaram**: as colunas de cada etapa (explicadas abaixo) e, abrindo o
  cartão, as taxas entre etapas;
- **Contatos por horário**: a hora do dia em que cada lead do período chegou, no fuso da conta, com
  os que chegaram **fora do horário comercial** (antes das 8h ou a partir das 19h) em destaque e a
  conta "N de M no período". O app ainda não tem horário de atendimento configurável, por isso vale
  esse horário fixo;
- **Contato vira visita, por semana**: duas linhas, o período e o anterior de mesmo tamanho; semana com
  menos de 10 contatos fica sem ponto (poucos casos). Embaixo, a frase que explica **Contato vira venda**.
  Com **Comparar** desligado, só a linha do período, e a frase não cita o anterior;
- **Por que perdemos**: os motivos de perda do período.

### Origem dos contatos

**Leads por canal** (pizza), **Situação por canal** (dos leads de cada canal, quantos estão ganhos,
em andamento e perdidos hoje) e a tabela **Por canal**: leads, quantos visitaram, em andamento,
ganhos, perdidos e a conversão de cada canal.

### Conteúdo

**Conteúdo** mostra as **peças publicadas** pelo Estúdio no período e os **leads do Instagram**
(pela origem do contato), com a comparação. Alcance, cliques e leads de cada peça ainda não têm
fonte.

### Negociação

Os números das negociações da conta no período escolhido. Com **Comparar** ligado (o padrão), cada
número traz a comparação em texto pequeno (taxas e porcentagens em pontos; contagens e médias em
diferença simples) e o gráfico de objeções mostra o período anterior ao lado, nas mesmas categorias
do período atual. A comparação só aparece quando há valor nos dois períodos: sem valor em qualquer
um deles, some (nunca "0"). Contagens, como Propostas recebidas, são sempre número e por isso
comparam também contra 0. Com Comparar desligado, só o período atual.
São só somas e médias: nenhum valor do mandato (recuo, alvo, BATNA) nem a estimativa do teto do
comprador aparece, e nada é mostrado negociação por negociação. O filtro de origem não vale neste
relatório (a escolha some do alto dele). Quando falta dado, aparece uma frase no lugar do número.

| Número | Como é contado | Sem dado |
|---|---|---|
| **Propostas recebidas** | Propostas do comprador registradas no período (pelo portal, pelo WhatsApp ou pelo corretor) | "Nenhuma proposta no período" |
| **Taxa de acordo** | Das negociações encerradas no período, quantas foram ganhas; abaixo, "N de M encerradas" | "Nenhuma negociação encerrada no período" |
| **Desconto médio** | Nas ganhas no período, a média de (preço pedido − valor final) ÷ preço pedido. O preço pedido é o do mandato ligado à negociação; ganha sem mandato fica de fora. Venda acima do pedido entra como desconto negativo | "Nenhum acordo com preço pedido no período" |
| **Rodadas até o acordo** | Média de rodadas das negociações ganhas no período | "Nenhum acordo no período" |
| **Acordos dentro da ZOPA** | Das ganhas no período que têm o recuo do mandato ligado à negociação, o teto do comprador estimado e o valor final, quantas fecharam entre o seu recuo e esse teto. As que não têm algum desses três (por exemplo, sem estimativa ou sem mandato) são contadas à parte | "Nenhum acordo com o teto do comprador estimado" (ou "Nenhum acordo no período") |
| **Sugestões aprovadas sem edição** | Das sugestões do Negociador enviadas no período (aprovadas ou editadas por você, pela data da decisão), quantas saíram sem edição; abaixo, "N de M enviadas". Envio automático e descartadas não entram | "Nenhuma sugestão do Negociador enviada no período" |
| **Objeções mais frequentes** | Objeções detectadas no período, por tipo (os mesmos nomes de Ajustes › Negociador › Instruções e objeções), da mais comum para a menos | "Nenhuma objeção registrada no período." |

"Encerrada no período" e "ganha no período" valem pela data em que a negociação foi encerrada.
Só o corretor da conta e o admin do app abrem este relatório; quem negocia por ele (o negociador
convidado) não vê Números.

### Como cada número é contado

**Até onde os contatos chegaram** (em Funil e conversão). A turma é a dos negócios de compra
**abertos no período** (os leads). Para cada um, conta até onde ele chegou, mesmo que depois tenha
recuado ou sido perdido. O cartão mostra um gráfico de colunas das etapas (com Comparar, o período
anterior ao lado) e quantos **clientes únicos** há entre os leads (um cliente com dois negócios
conta uma vez):

| Etapa | Conta |
|---|---|
| Leads | Negócios de compra abertos no período |
| Em atendimento | Dos leads, quantos chegaram a "Em atendimento" ou além |
| Visitaram | Dos leads, quantos chegaram a "Visita" (nas contas antigas, "Visitou") ou além |
| Proposta | Dos leads, quantos chegaram a "Proposta" ou além |
| Ganhos | Dos leads, quantos foram ganhos |

Abrindo o cartão (seta), aparecem as taxas entre etapas, com a comparação em pontos:

| Taxa | Conta |
|---|---|
| Lead → atendimento | Em atendimento sobre leads |
| Lead → visita | Visitaram sobre leads |
| Visita → proposta | Dos que visitaram, quantos chegaram à proposta |
| Proposta → ganho | Dos que chegaram à proposta, quantos foram ganhos |

A conversão total (ganhos sobre leads) é um dos quatro números do Resumo e também aparece entre as taxas.

"Chegar a uma etapa" vale pelo papel da etapa no funil, não pelo nome: renomear "Visita" não
muda a conta. O papel é o **Conta como** da etapa (Ajustes › Funil); etapa marcada como "Não conta"
não tem papel próprio: o negócio continua contado nos leads e vale o papel mais avançado que ele já
alcançou. Para negócios abertos
antes desta versão, o app só sabe a etapa atual: um negócio desses que já foi perdido não conta
como tendo chegado a visita ou proposta. Sem leads, as taxas aparecem
como "—".

**Comissão prevista** (no Resumo) é a soma, nos negócios em andamento, da comissão prevista de cada
um × chance da etapa (Ajustes › Funil). A comissão prevista do negócio é a que você informou em reais
ou, sem ela, valor × comissão em % (ver [Comissão prevista](clientes-e-agenda.md#comissão-prevista)).
Negócio sem comissão fica de fora e é contado à parte.

O cartão **Resultados**, do relatório, traz o resto: VGV (soma do valor estimado das vendas), ciclo médio (dias
entre abrir e ganhar), visitas feitas e captações (negócios de venda abertos no período que
chegaram à autorização assinada). **Vendas**, no Resumo, são os ganhos no período.

**Leads ao longo do período**: os leads abertos em cada intervalo, ao lado do período anterior na
mesma posição. Intervalo de um dia em 7 e 30 dias, de uma semana em 90 dias e de um doze avos do ano
em 12 meses.

Ainda sem fonte: tempo de primeiro atendimento e números do atendimento automático (o Mensageiro),
que chegam com o WhatsApp; alcance do conteúdo; custo por lead e por venda (o investimento por
canal ainda não se informa no app), comissão recebida e metas, em versões seguintes.

### A aba Conversão do Início

A aba **Conversão** do Início (`/?aba=conversao`) é o lugar único da conversão. **Toda taxa aparece com a
contagem de que saiu** (regra do dono); com poucos casos, só a fração; sem casos, um traço e uma frase, nunca
"0%". A tela não faz conta: mostra o que a rota devolve ([Conversão com contagem](#conversão-com-contagem)).

- **Período**: **30 dias**, **90 dias** (o padrão) ou **12 meses** (fica no endereço, `?dias=`; `7` também é
  aceito de um link). **Filtros**: imóvel (`?imovel=`), origem (`?origem=`), tipo (`?tipo=`) e **Comparar com o
  período anterior** (ligado por padrão; **Não** grava `?comparar=0`). Ao filtrar por imóvel, os negócios ainda
  sem imóvel ficam de fora, e um aviso diz quantos.
- **As quatro taxas**: Contato vira venda, Visita à Página vira contato, Contato vira visita e Visita vira
  venda, cada uma com a fração. Embaixo, a frase da comparação e o **Tempo até o primeiro contato**. O tempo
  é sempre de todos os clientes do período: com filtro de imóvel, origem ou tipo, a linha avisa "de todos os
  clientes do período; o filtro não vale aqui".
- **Da visita à Página até a venda**: cada passo, quantas pessoas e quantas passaram adiante.
- **Por origem**: contatos, visitas e vendas de cada canal, com as propostas e o contato vira venda.
- **Dinheiro**: **Vendido no mês**, **Comissão fechada no mês** e **Comissão prevista**, cada um com a
  contagem; sem valor, traço e frase.
- **O que melhorar**: uma leitura feita com os números do período, sem IA, com **Ver os N clientes**, que abre
  Clientes só com quem teve negócio de compra perdido por aquele motivo desde o início do período. Depois dele,
  **Outros relatórios**. **O que melhorar** não segue o imóvel nem o tipo, só a origem; com um desses
  filtros, o cartão avisa.
- **Exportar CSV**, no **⋯** do título: a planilha do período (separador `;`), só com números da conta. Ela
  segue os filtros e diz quais são: a origem e, se escolhidos, o imóvel e o tipo. **Peças publicadas** não segue
  filtro, e **Visitas feitas** fica em branco com qualquer um deles.

Cada bloco carrega e falha sozinho, com **Tentar de novo**: a falha do dinheiro não apaga as taxas, e a das
taxas não apaga o dinheiro. As taxas, a tabela, a origem e a leitura vêm de `GET /numeros` (chave `conversao`);
o dinheiro, de `GET /inicio` (`resultados`).

Na aba **Hoje** fica só a **Comissão prevista**, entre os três números ([Funil › Aba Hoje](funil.md#aba-hoje)).

#### `resultados` em `GET /inicio`

Os números do dia a dia, por período: **7 dias** (o padrão) ou **30 dias**, a janela que termina agora. A aba
Conversão usa daqui o dinheiro; o resto da resposta nenhuma tela desenha hoje, e continua disponível na rota e
na ferramenta `inicio_ler`.

| Número | Como é contado | Sem dado |
|---|---|---|
| **Leads novos** | Negócios de compra criados no período: a mesma conta de **Leads** em Números, que sempre bate com o relatório. | Conta sem nenhum negócio: "Ainda sem leads. Cadastre um cliente ou publique sua Página." (com negócios, 0 é 0) |
| **Tempo de primeiro contato** | **Mediana** do tempo entre a criação do lead e o primeiro contato com o cliente, entre os leads do período que já tiveram contato. Primeiro contato é o que vier antes: uma atividade marcada como feita, um envio ao cliente (seleção, link do portal) ou a primeira resposta sua na conversa, sempre depois da criação do lead. Aparece como "12 min", "3 h 20 min" ou "2 dias", com "N de M leads com contato" embaixo. | Duas frases, conforme o caso: "Sem contato registrado ainda" quando nenhum lead do período teve contato; "Medida incompleta: leitura parcial dos registros" quando não há tempo medido e alguma leitura do cartão bateu no teto de registros (o aviso de período com muito movimento aparece junto), porque os contatos que faltam podem estar além do teto |
| **Visitas marcadas** | Visitas criadas no período, fora as canceladas. | "Nenhuma visita marcada neste período" |
| **Negócios em aberto** | Negócios de compra numa etapa em andamento, **agora** (o período não se aplica). | "Nenhum negócio em aberto" |
| **Comissão prevista em jogo** | Soma da comissão prevista de todos os negócios em andamento (compra e captação), **se todos fecharem**: sem ponderar pela probabilidade da etapa (diferente da comissão prevista de Números). A comissão de cada negócio é a mesma da ficha: o valor informado em reais; sem ele, valor × percentual, arredondado ao centavo (meio centavo sobe) em cada negócio, e a soma é feita em centavos inteiros. Negócio aberto sem comissão não entra na soma. | "—" quando nenhum negócio aberto tem comissão |

O tempo de primeiro contato pelo WhatsApp chega com o WhatsApp; até lá, valem atividade feita, envio e
resposta na conversa. Em conta com muito movimento, cada fonte do período é lida até 5.000 registros
(os mais antigos do período, que são os que contam para o primeiro contato); passando disso, a resposta vem
com `parcial: true`.

Na ferramenta `inicio_ler` (e em `GET /inicio`), o parâmetro `dias` (7 ou 30; outro valor é recusado)
escolhe o período, e a resposta traz `resultados`: `dias`, `periodo` (`de`, `ate`), `tem_negocios`,
`leads_novos`, `tempo_primeiro_contato_min` (ou `null`), `leads_com_contato`, `leads_total`,
`visitas_marcadas`, `negocios_abertos`, `comissao_em_jogo_c` (em centavos, ou `null`), `origens`
(`canal`, `leads`), `indisponivel` e `parcial`. **`indisponivel`** é sempre um objeto: cada número
devolvido sem medida aparece com o motivo, e com tudo medido ele vem vazio (`{}`):

| Chave | Motivo | Quando |
|---|---|---|
| `leads_novos` | `sem_negocios_de_compra` | A conta não tem nenhum negócio de compra (é sem medida, não 0). |
| `tempo_primeiro_contato_min` | `sem_lead_com_contato` | Nenhum lead do período teve contato registrado. |
| `tempo_primeiro_contato_min` | `leitura_parcial` | Nenhum contato apareceu, mas alguma fonte passou do limite de leitura (`parcial` é `true`): os contatos podem estar além dele, então o app não afirma que ninguém teve contato. |
| `comissao_em_jogo_c` | `sem_comissao_prevista` | Nenhum negócio em andamento tem comissão. |

O campo antigo `semana` (contatos novos, visitas feitas, leads,
atendidos e comissão prevista ponderada dos últimos 7 dias) continua na resposta, mas está
**obsoleto**: a tela não o usa mais.

### Primeiro contato de cada cliente

Cada cliente guarda a **data do primeiro contato**: o primeiro momento em que você falou com ele. Ela
é gravada uma vez só e não muda depois. Conta como contato:
- uma mensagem sua na conversa (inclusive a confirmação de visita e a abordagem);
- um envio ao cliente (imóvel, seleção, link do portal);
- uma atividade marcada como feita (ligação, visita, a tarefa "Responder").

Não contam a tarefa só criada, a visita com "não compareceu", a atividade cancelada, a mensagem do
sistema ou de agente e o que o próprio cliente faz no portal. A data aparece na ficha do cliente.

Para os clientes que já existiam antes desta versão, o app preencheu a data uma vez, pelo primeiro
contato já registrado depois do cadastro: atividade feita, envio seu ou sua primeira resposta na
conversa. Quem não tinha nada registrado fica sem data até o primeiro contato.

**Tempo até o 1º contato**, com as contagens: entre os clientes que entraram no período (pelo
formulário da Página, pelo Atendente, pelo portal ou cadastrados à mão), a **mediana** do tempo entre o
cadastro e o primeiro contato, com quantos entraram e quantos ainda esperam ("42 min · 3 de 38
esperando"). Sem nenhum cliente com contato no período, uma frase: "Ainda sem primeiro contato neste
período" (ou "Nenhum cliente novo neste período").

Na ferramenta `inicio_ler` (em `resultados`) e na `numeros_ler`, a chave **`primeiro_contato`** traz
`mediana_min` (ou `null`), `texto`, `leads`, `esperando`, `forma` (`valor` ou `frase`) e `parcial`
(a leitura passou de 5.000 clientes no período). O `tempo_primeiro_contato_min` antigo continua na
resposta, com a conta de antes (por negócio, a partir das atividades, envios e conversas).

### Conversão com contagem

Toda taxa de conversão vem com os números de que saiu: **"5,3% · 2 de 38"** quer dizer 2 de 38
negócios de compra. Conta-se negócio, não cliente: o mesmo cliente com dois negócios entra duas vezes. Com poucos casos, a porcentagem engana, então a regra é esta:

| Quantos casos há na base da taxa | Como aparece |
|---|---|
| nenhum | uma frase: "Ainda sem visitas neste período" |
| de 1 a 9 | só a fração: "2 de 6 · poucos casos" |
| 10 ou mais | porcentagem com uma casa e a fração: "41,7% · 5 de 12" |

**As taxas.** Cada uma olha os negócios de compra **criados** no período (a turma do período) e até onde
eles chegaram, pelo marco mais avançado do negócio:

| Taxa | Conta | Período |
|---|---|---|
| Anúncio → contato | contatos que vieram pela Página (origem de canal Página, com ou sem fonte e campanha do link) ÷ visitas à Página no período (uma por aba e dia, entrando pela página ou direto pela ficha de um imóvel; página → ficha na mesma aba é uma visita) | o escolhido |
| Contato → visita | turma que marcou visita ÷ turma | o escolhido |
| Marcou visita → visitou | turma que visitou ÷ turma que marcou visita | o escolhido |
| Visita → proposta | turma que chegou à proposta ÷ turma que visitou | o escolhido |
| Visita → venda | turma que comprou ÷ turma que visitou | **90 dias** |
| Proposta → venda | turma que comprou ÷ turma que chegou à proposta | **90 dias** |
| Contato → venda | turma que comprou ÷ turma | **90 dias** |

As três que terminam em venda olham uma turma de pelo menos **90 dias**, terminando no fim do período:
a venda leva semanas, e com 7 ou 30 dias a turma ainda não teve tempo de comprar. A resposta diz isso em
`coorte_dias`.

**O funil de seis passos.** Viram seus anúncios (visitas à Página no período) → entraram em contato →
marcaram visita → visitaram → fizeram proposta → compraram, cada passo com a contagem e a passagem do
anterior ("412 → 38 · 9,2%"). A passagem do primeiro passo usa só os contatos que vieram pela Página,
porque as visitas são da Página. "Viram seus anúncios" ainda é só a Página: o alcance do Instagram não é
guardado.

**Comparação.** Só com o período anterior, do mesmo tamanho, da sua própria conta (nunca com outros
corretores), e só quando os dois períodos têm 10 casos ou mais.

**Filtros.** Origem, imóvel, tipo e finalidade do imóvel, faixa de preço e temperatura do cliente. O
filtro por imóvel diz também quantos negócios do período ainda não têm imóvel (eles ficam de fora do
filtro). Com qualquer filtro além de `pipeline` (origem, imóvel, tipo, finalidade, faixa de preço ou temperatura),
as visitas à Página ficam sem medida: o app ainda não lê as visitas por imóvel ou origem, as visitas mais
antigas foram gravadas sem imóvel e sem origem (as novas guardam quando o link traz), e a visita não é de
nenhum cliente, então não há como filtrá-la por temperatura; a taxa anúncio → contato vira frase.

**Dinheiro no Início.** **Vendido no mês**: soma dos negócios ganhos no mês corrente (no fuso da conta),
pelo valor final da negociação quando há, senão pelo valor do negócio, com a quantidade de negócios.
**Comissão fechada no mês**: a comissão desses negócios (a informada; sem ela, o percentual sobre o
valor), com quantos têm comissão. **Comissão prevista**: a comissão dos negócios em andamento ponderada
pela probabilidade da etapa, com a quantidade e o valor sem ponderar. Tudo em centavos inteiros. Não há
"comissão recebida": o app ainda não guarda o recebimento.

Na ferramenta `numeros_ler` (e em `GET /numeros`), a chave **`conversao`** traz `periodo`, `dias`,
`filtros`, `taxas` (as sete acima, cada uma com `num`, `den`, `pct`, `forma` — `porcentagem`, `fracao` ou
`frase` —, `texto` e `anterior`), `funil` (os seis passos: `passo`, `contagem`, `passagem` e, em dois deles, `legenda`),
`evolucao` e `evolucao_anterior` (só contato → visita; a anterior é a mesma conta na janela anterior, de mesmo tamanho; cada ponto traz `inicio` e `contato_visita`, e o passo depende do
período: 1 dia até 7 dias, 7 dias de 8 a 90 dias, e 30 dias corridos, não mês do calendário, acima de 90) `por_origem` (por canal, na coorte de venda: `contatos`, `visitas`, `propostas`, `vendas` e `contato_venda`, a fração contato → venda no formato das taxas; do canal com mais contatos para o com menos) e `sem_imovel` (com filtro por
imóvel; senão `null`). O período da conversão é `dias` (7, 30, 90 ou 365), `mes` (`AAAA-MM`) ou `de` e
`ate` (`AAAA-MM-DD`, até 731 dias); os filtros são `origem`, `origem_id`, `imovel_id`, `tipo`,
`finalidade`, `preco_min_c`, `preco_max_c`, `temperatura` e `pipeline` (só `compra`). Vira 422 o `mes` ou o `de` e `ate`
mal escritos, `de` depois de `ate`, `origem_id` ou `imovel_id` que não é id, `preco_min_c` ou `preco_max_c`
que não é inteiro sem sinal (ou o mínimo maior que o máximo), `tipo` ou `finalidade` com mais de 30
caracteres, `temperatura` que não é frio, morno ou quente, `pipeline` diferente de `compra` e período de `de` a `ate` com mais de 731 dias. Duas
exceções: `origem` fora da lista de canais é ignorada (sem filtro) e `dias` fora de 7, 30, 90 e 365 vira 30.
Os filtros valem para a resposta inteira, não só para `conversao`: `atual`, `anterior`, `previsao`, `serie_leads`,
`por_hora` e `melhores_origens` contam os mesmos negócios, e com qualquer um deles `visitas` (as feitas) vem `null`. Ficam
de fora `o_que_melhorar`, que segue só a `origem`, e `primeiro_contato`, `conteudo` e `origens_disponiveis`, que não seguem nenhum.
Em `GET /inicio`, `resultados` ganha `taxas` (contato → venda, anúncio → contato,
contato → visita e visita → venda), `vendido_mes`, `comissao_fechada_mes` e `comissao_prevista`; os
campos antigos continuam. Os três blocos de dinheiro trazem `valor_c` (em centavos, `null` quando não há
nenhum negócio na soma) e `negocios` (quantos entraram); `comissao_prevista` traz ainda `sem_ponderar_c`.

## Enviados ao cliente

Na ficha do cliente, na aba **Imóveis**, no cartão **Enviados**, **Registrar envio** anota o que o corretor mandou (imóvel, arquivo,
mensagem, localização) e por onde (WhatsApp, e-mail, pessoalmente). Com um imóvel, o app devolve
a mensagem pronta para colar no WhatsApp (nome do cliente, título, bairro e preço; nunca o
proprietário nem o endereço completo). O envio conta como contato com o cliente e entra na linha
do tempo. A ficha do imóvel mostra a quem ele foi enviado.

Com a Página no ar e o imóvel publicado, a mensagem leva um link rastreado: o cartão
**Enviados** da ficha (aba **Imóveis**) mostra quando ele abriu e quantos cliques teve — ver [Página, ficha pública e link rastreado](minha-pagina.md#link-rastreado).

## Dados de demonstração

Nas contas de teste (nome terminado em "(demo)"), o Início oferece **Gerar dados de
demonstração** enquanto a conta não tem nenhum contato. Os dados são os do guia das telas, e o
corretor de teste é o responsável por tudo. Origens que já existem são reaproveitadas, e imóveis
e negociações recebem o próximo código livre. Se alguma etapa padrão foi renomeada ou removida, o
app avisa qual é e não grava nada.

Além dos clientes, imóveis e da negociação, a geração deixa a demonstração pronta para mostrar
todas as telas:

- **fotos de exemplo** nos imóveis ativos (imagens simples geradas pelo app: 12 na casa, 8 no
  apartamento, 3 no lote);
- **autorização de venda assinada**, com o documento anexado (um PDF de exemplo, sempre interno),
  em cada imóvel ativo; a da casa é exclusiva. Os proprietários entram como contatos com o papel
  proprietário (Helena Duarte, Sérgio Mattos e Wagner Lopes; no segundo corretor, Otávio Reis);
- os imóveis ativos **marcados para a Minha Página** e a **página publicada**, com o endereço livre
  sugerido pelo nome do corretor;
- a **conversa** da Ana (quatro mensagens de exemplo), uma **seleção** com os três imóveis ativos e
  o **portal do cliente** dela, que entram na conversa como cartões.
- o **WhatsApp fictício** do corretor no perfil (é dele que sai o "Falar no WhatsApp" da capa da
  página pública) e os **imóveis em destaque** da página (a casa e o apartamento);
- no Estúdio, quatro **peças** de exemplo: duas em rascunho sem arte (falta a arte), uma em rascunho
  com arte (para aprovar) e uma aprovada. As duas que têm arte (a de rascunho e a aprovada) só são
  criadas quando o envio de arquivos está disponível na instância; sem ele, entram só as duas sem
  arte. O mesmo vale para as fotos de exemplo e a autorização com documento. Nada é agendado nem
  publicado no Instagram, e nenhum evento é disparado.

**Rodar de novo completa o que falta e não duplica nada.** Numa conta que já tem contatos, o botão
(ou `POST /demo/semear`) só acrescenta o que ainda não existe: fotos só em imóvel sem foto,
autorização só em imóvel sem autorização vigente, dados só nos campos vazios, conversa, seleção e
portal só se a Ana ainda não tem. A conversa da Ana gravada por versões anteriores também é
corrigida: antes, as mensagens, o cartão da seleção e o link do portal dela eram gravados como
anotação, e o portal esconde anotação; rodar de novo as transforma em conversa de verdade, e a Ana as
vê na aba Conversa do portal. Só mudam as mensagens idênticas às da demonstração, sem contar o nome na
saudação da mensagem recebida (o que você escreveu na conversa dela fica como está), e a resposta traz "conversa de Ana Ribeiro no portal"
com o número de mensagens corrigidas. O WhatsApp fictício do corretor só entra se o perfil não tem telefone (sem perfil, o perfil é criado
já com ele; o número que o corretor digitou fica); os
destaques, só se o bloco está ligado e vazio (a escolha do corretor fica); as peças, só se a conta
não tem nenhuma. Uma página já salva fica com o endereço e os blocos dela; se não
está no ar, é publicada. A escada antiga da negociação (até a versão 0.1.49) é trocada pela do guia
só quando está exatamente como a semente antiga gravou. A resposta diz o que foi feito
(`completado`) e o que não deu certo sem mudar nada (`avisos`, uma lista de textos, vazia quando
tudo correu bem; por exemplo "página não publicada: Este endereço já é de outra página. Escolha
outro."). Aviso não conta como completado: sem mais nada a fazer, a geração é recusada como antes e
a mensagem traz o aviso entre parênteses. Sem nada a completar, a geração é recusada como antes ("Esta conta já tem
contatos").

**Qual conjunto cada conta recebe.** Ao iniciar, o app marca as contas de teste:

- a de **menor número** (id) é a principal e recebe o conjunto completo do corretor de
  demonstração, o "Corretor A" (nome fictício);
- as outras recebem um conjunto **menor e diferente**, o do segundo corretor, para o roteiro de
  isolamento: um corretor nunca vê nada do outro.

A marca é decidida quando o app vê a conta pela primeira vez e não muda depois. Por isso, se for
criada depois uma conta de teste de número menor, ela também vira principal, e a que já era
principal continua sendo: pode haver mais de uma conta principal.

Depois de uma atualização do app, a conta de teste que já tinha gerado a demonstração antiga
continua com os clientes e imóveis dela; gerar de novo só completa o que faltar (acima).

**O nome do corretor de demonstração mudou** para o fictício "Corretor A". A demonstração já gerada
não muda sozinha: a saudação da primeira mensagem da Ana, o nome na página e o nome do usuário de
teste ficam como estão. A geração não reescreve mensagem nem recria cliente, e o app não tem botão
para refazer. Para refazer: troque o nome do usuário de teste na instância, ajuste o nome em Página e
gere a demonstração numa instalação nova do app numa instância de teste (ou numa conta de teste que o
app veja como principal, ainda sem nenhum contato).

**O corretor.** O nome que aparece é o do usuário na instância (crie o usuário de teste como
"Corretor A"). Se o corretor ainda não tem perfil, ganha um CRECI fictício (DF-12345-F; no
segundo corretor, DF-54321-F) e um WhatsApp fictício (+55 61 99000-0100; no segundo corretor,
+55 61 99000-0200), de onde sai o "Falar no WhatsApp" da página pública. Se já tem perfil, o
perfil fica como está, com ou sem CRECI; só o telefone entra, e só se estiver vazio. **Nada
depende do CRECI.**

### Conjunto do guia (conta principal)

| Cliente | Etapa | Valor | Origem | Temperatura (pela regra) |
|---|---|---|---|---|
| Ana Ribeiro | Proposta; visita sábado às 10 h; em negociação | R$ 1.450.000 | Instagram | quente |
| Juliana Prado | Proposta (R$ 920 mil no apartamento do Sudoeste) | R$ 920.000 | Portal imobiliário | quente |
| Carlos Menezes | Em atendimento | R$ 800.000 | Minha Página | morno |
| Fernanda Souza | Novo (quer lote) | R$ 400.000 | Indicação | morno |
| Roberto Lima | Em atendimento, sem resposta há 9 dias | R$ 600.000 | WhatsApp | frio |
| Marcos Teixeira | Visita (visitou o lote há 12 dias, nota 3) | R$ 395.000 | Placa | frio |

Todos com comissão de 5%. As temperaturas não são gravadas à mão: saem da regra de sempre, a
partir da etapa, das visitas e do último contato.

| Imóvel | Preço | Situação | Qualidade |
|---|---|---|---|
| Casa 4 quartos · Jardim Botânico (320 m²) | R$ 1.450.000 | ativo | 100 |
| Apartamento 3 quartos · Sudoeste (112 m²) | R$ 980.000 | ativo | 80 (descrição curta) |
| Lote 450 m² · Reserva do Colorado Q1-03 | R$ 395.000 | ativo | 70 (3 fotos) |
| Cobertura 3 quartos · Noroeste (180 m²) | R$ 2.100.000 | rascunho | 35 (sem fotos, descrição nem autorização) |

A nota de qualidade é a do cálculo real, e a semente não força nada. Ela anda de 5 em 5, por isso
fica no valor mais perto possível dos números do guia (92, 78, 64 e 41) com dados coerentes.

**A negociação (tela de negociações).** Ana · Casa Jardim Botânico, conduzida pelo Negociador IA:

- **Mandato:** pedido R$ 1.450.000, alvo R$ 1.400.000, ponto de recuo R$ 1.360.000 (sigiloso),
  4 rodadas, autonomia "pergunta antes", válido por 5 dias. As concessões são o prazo de entrega
  de 60 dias, em troca de entrada de 30%, e os móveis planejados da cozinha, em troca de
  fechamento em 7 dias.
- **Escada (a do guia):** o anúncio pede 1.450.000; a Ana oferece 1.300.000; o Negociador responde
  1.400.000 (enviada pelo portal); a Ana sobe a 1.320.000. Estamos na rodada 2 (cada oferta do
  comprador abre uma rodada).
- **Teto estimado do comprador:** R$ 1.390.000.
- **Objeção registrada:** preço.

### Conjunto do segundo corretor (as outras contas de teste)

- **Clientes:** Bruno Costa (Em atendimento, WhatsApp, R$ 520.000) e Lívia Rocha (Novo,
  indicação, R$ 450.000).
- **Imóvel:** um, o Apartamento 2 quartos · Águas Claras (R$ 520.000), com 2 fotos, autorização
  assinada e na página do segundo corretor.
- Nenhuma negociação.

### Conferência manual (conta principal, últimos 30 dias, logo depois de gerar)

- Leads: **6**, todos de compra, em 6 clientes únicos.
- Etapas: 6 leads, 5 em atendimento (todos menos a Fernanda), 3 visitaram (Ana, Juliana e Marcos,
  porque quem chegou à proposta passou pela visita), 2 na proposta, 0 ganhos.
- Lead → atendimento: 5 de 6 = **83%**.
- Lead → visita: 3 de 6 = **50%**.
- Visita → proposta: 2 de 3 = **67%**.
- Proposta → ganho: **0%**.
- Conversão total: **0%**.
- Vendas: **0**. VGV: **R$ 0**. Captações: **0**.
- Visitas feitas: **1** (Marcos).
- Por origem: cada canal com 1 lead em andamento (Instagram, Portal imobiliário, Minha Página,
  Indicação, WhatsApp, Placa).
- `resultados` de `GET /inicio` (7 ou 30 dias): **6** leads novos; tempo de primeiro contato **0 min**, com "1 de 6
  leads com contato": a Ana, porque o link do portal dela é enviado na geração, segundos depois de o
  lead ser criado. Os outros contatos registrados são anteriores aos leads e não contam: a resposta à
  Ana na conversa é de 49 h antes e a visita feita do Marcos, de 12 dias antes. **2** visitas marcadas
  (a da Ana, pendente, e a do Marcos, registrada agora); **6** negócios em aberto; comissão prevista em
  jogo **R$ 228.250,00** (5% de cada um dos seis valores, já em centavos inteiros: 72.500 + 46.000 +
  40.000 + 20.000 + 30.000 + 19.750); De onde vêm: 1 lead em cada um dos seis canais; `indisponivel` =
  `{}`.
- Funil e conversão: Contatos **6**, Contato → visita **50%**, Visita → proposta **67%**, Ganhos
  **0**; Contatos por horário soma 6.
- Conversão com contagem: contato → visita **"3 de 6 · poucos casos"**, visita → proposta **"2 de 3 ·
  poucos casos"**, contato → venda **"0 de 6 · poucos casos"** (turma de 90 dias); funil 6 → 3 → 3 → 2 → 0;
  sem visitas à Página medidas, anúncio → contato vem como frase. No Início, vendido e comissão fechada
  no mês sem valor (nenhum ganho), comissão prevista **R$ 103.337,50** em 6 negócios, sem ponderar
  **R$ 228.250,00**.
- O que melhorar: sem perdas, só a leitura do funil ("67% das visitas viram proposta, mas só 0% das
  propostas viram venda"), sem o botão Ver os N clientes.
- Melhores origens: primeiro os canais com 1 visita (Instagram, Portal imobiliário e Placa), depois
  um canal com 1 lead e nenhuma visita.
- Comissão prevista: 5% × (1,45 mi × 70% + 920 mil × 70% + 800 mil × 15% + 400 mil × 5% + 600 mil
  × 15% + 395 mil × 45%) = **R$ 103.337,50** (na tela, "R$ 103.338"). A conta antiga, com as nove
  etapas de antes, usa a etapa Visitou para o Marcos.
- **Negociação:** última oferta × pedido = 1.320.000 ÷ 1.450.000 = **−9%**. ZOPA de R$ 1.360.000
  (recuo) a R$ 1.390.000 (teto estimado). O vendedor já concedeu R$ 50.000, e a próxima concessão
  cabe em 40% de (1.400.000 − 1.360.000) = **R$ 16.000**.
