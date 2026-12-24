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
  data passou), no fuso da conta.
- **Último contato:** há quanto tempo.

No celular, cada cliente ocupa duas linhas: o nome, e a etapa com o próximo passo; o prazo e a temperatura vêm
embaixo. O telefone e o papel estão na ficha.

**A ficha é uma página.** Clicar numa linha (ou num cartão do Funil) abre o cliente no lugar da lista: a **ficha** à
esquerda e, à direita, o **perfil de busca**, o **portal do cliente** e a **privacidade** (no celular, um embaixo do
outro). O **Voltar** do cabeçalho devolve a aba com a busca e os filtros como estavam, e o voltar do navegador também.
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

- **Busca** por nome ou telefone (o e-mail também encontra).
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
  **Abrir <nome>** abre a ficha dele (ou **Corrigir**). Clicar fora não fecha a janela; **Cancelar** e o **×** fecham e
  descartam. **Colar uma conversa e deixar o Mensageiro cadastrar** fica embaixo da janela.
- **Papéis de rede** (investidor, parceiro, fornecedor) não se escolhem no filtro nem no cadastro;
  quem já os tem (por planilha ou edição na ficha) continua com eles, e a ficha os mostra.

### Duplicatas

Na mesma conta não existem dois contatos ativos com o mesmo telefone. Ao cadastrar ou editar com
um telefone que já existe, o app recusa e, em geral, diz o nome de quem já tem aquele número: no
**Novo cliente** e no **Editar contato** da ficha, **Abrir <nome>** abre a ficha de quem já tem o número,
e **Corrigir** volta ao que você digitou. No formulário do **Editar contato**, clicar fora ou apertar Esc também cancela e descarta o que foi digitado, como o **Cancelar**. Se a gravação falhar por rede ou erro do servidor, antes de salvar de novo confira na lista se o registro já não entrou, porque o servidor pode ter gravado antes de a resposta se perder. Contato removido libera o telefone.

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
  telefone, ou nulo) e o `aviso_lgpd`, o mesmo do cadastro manual. `executada`: já confirmada, com o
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

A ficha é a página do cliente, em duas colunas (no desenho da ficha de pessoa do Follow Up Boss).

**À esquerda, o cliente.** No alto, o **cabeçalho**: a inicial (ou foto), o nome, o telefone, o e-mail
e o papel; os chips de **temperatura** (passe o mouse para ver o motivo), **estado do lead** (passe o
mouse para ver a etapa do negócio) e **origem**; uma linha com o motivo da temperatura e o último contato; e os botões:

- **Conversa:** abre a aba **Conversa** da ficha (`?secao=conversa`); a conversa só é criada em
  **Iniciar conversa**, nunca ao abrir a aba.
- **Resumir:** a IA resume o histórico em até três frases, logo abaixo; o resumo não fica gravado.
  Sem a IA do Assistente liberada, o botão fica desligado com "IA indisponível agora".
- **WhatsApp**, **Ligar** e **E-mail** (os ícones), quando há telefone e e-mail.
- **Mais:** Editar contato, Perguntar ao Assistente (abre a janela do Assistente, já sobre
  este cliente), Remover contato e, com abordagem, Registrar abordagem feita e Pular a abordagem.

Embaixo, cinco abas: **Resumo · Linha do tempo · Enviados N · Negócios N · Conversa N** (N é a contagem; na Conversa, as mensagens não lidas). A
ficha abre na **Linha do tempo**; a aba aberta fica no endereço (`?secao=`) e volta ao recarregar.

- **Resumo:**
  - **Próximo passo:** a próxima abordagem do playbook (o que fazer, por onde, até quando e a
    etapa, com o chip **Atrasada** quando venceu), o passo **combinado** por você e o que o cliente
    lê no portal. Os botões **Mensagem sugerida** e **Virar tarefa** ficam aqui (ver
    [Próxima abordagem](funil.md#próxima-abordagem)). Sem negócio em andamento, ou sem linha do
    playbook para a etapa e a temperatura dele, não há abordagem: **Virar tarefa** não aparece, e a
    **Mensagem sugerida** começa pelo objetivo **Retorno** (troque nos objetivos de um toque:
    Apresentação, Retorno, Ainda procurando? e Manter contato). Sem a IA liberada, a mensagem vem do
    texto do playbook ou do modelo do objetivo. O lápis do cartão, **Combinar próximo passo**, define
    o passo combinado e o campo **Para o cliente** (opcional, até 120 letras), que aparece no topo do
    portal, por exemplo "Visita sábado às 10h". O passo combinado é nota sua e nunca aparece para o
    cliente.
  - **Cadastro:** origem e campanha, data de cadastro, observações e o **consentimento** numa linha
    (registrado em … · revogar, ou registrar). Quem pediu contato pelo formulário da página aparece
    com "Declarou consentimento no formulário…" e o botão **Confirmar**: a declaração não vale como
    consentimento até você confirmar com o cliente. O lápis edita o contato; a edição não deixa o
    contato sem telefone e sem e-mail ao mesmo tempo.
- **Conversa:** a conversa do cliente, com o mesmo painel da tela [Conversas](conversas.md) (cabeçalho com quem atende, **Assumir**, mensagens, compositor). Sem conversa, a aba mostra "Ainda não há conversa com <nome>", um cartão de exemplo e **Iniciar conversa**: abrir a aba não cria a conversa, só **Iniciar conversa** cria. Com conversa, abrir a aba a marca como lida, como na tela Conversas, e o número some do rótulo da aba. O topo da conversa fica em cima, as mensagens enchem o meio e rolam por dentro, e o compositor fica fixo no rodapé da coluna. No celular (até 900px) a aba rola inteira e o compositor fica no fim da conversa, não fixo.
- **Linha do tempo:** **Registrar contato** (nota livre, até 5.000 caracteres, guardada inteira) e **Registrar envio** no topo (por e-mail ou pessoalmente, o registro não exige imóvel anunciável; só o cartão pelo WhatsApp exige); abaixo, tudo o
  que aconteceu com o contato, com autor e hora.
- **Enviados:** imóveis, arquivos e mensagens registrados, com os cliques no link; o **+** registra um
  envio (ver [Enviados ao cliente](desempenho.md#enviados-ao-cliente)).
- **Negócios:**
  - **Negócios:** cada negócio com a etapa, o valor, o imóvel e a **comissão deste negócio**
    ("Comissão deste negócio R$ 72.500 · 5%", ou "Sem comissão neste negócio"), e os botões **Editar valores**
    e **Mudar etapa**; o **+** abre um negócio novo. **Editar valores** abre, dentro do negócio, os
    três campos **Valor do negócio (R$)**, **Comissão deste negócio (%)** e **Comissão deste negócio (R$)**: ao
    digitar num, o outro de comissão é recalculado na hora; **Salvar** grava, **Cancelar** desfaz (ver
    [Comissão prevista](#comissão-prevista)). Com a aba Negócios aberta, a coluna da direita mostra o
    cartão **Negócio** (o que está em edição, ou o primeiro em andamento): etapa, chance da etapa,
    valor, comissão deste negócio e imóvel, com o lembrete de que a comissão fica só com você.
  - **Agenda:** as atividades marcadas com o contato, da mais próxima para a mais distante, com
    **Feito** e, nas visitas, **Retorno**; o **+** abre a janela **Agendar**, com o cliente já escolhido:
    tarefa, ligação, reunião, retorno, mensagem ou visita (esta com o imóvel, e só com um cliente
    escolhido). O que você cria para este cliente ali, no **Criar** ou pelo Assistente aparece na hora, sem
    mudar de aba nem perder o que estava em edição. As já feitas, canceladas ou sem
    comparecimento ficam na seta do cartão.
  - **Seleções:** as seleções de imóveis enviadas, com as reações; o **+** monta uma seleção nova
    (ver [Seleções e Portal do Cliente](selecoes-e-portal.md)).
  - **Negociações:** as negociações do cliente, com a última oferta e o estado; tocar numa delas
    abre Clientes › Negociações. **Nova proposta** registra uma oferta.

**À direita, o contexto:**

- **Perfil de busca:** o que o cliente procura, em etiquetas (finalidade, tipos, regiões, faixa de
  preço, quartos, vagas, área). **Editar perfil** abre o formulário; é o perfil que decide os imóveis
  que combinam em Conversas e os marcados numa seleção nova.
- **Portal do cliente:** se há link ativo, quando foi gerado e o **último acesso** (a última vez que
  o cliente agiu pelo portal: mensagem, pedido de remarcar, pendência feita ou oferta; abrir a página
  sem agir não conta). **Liberar item** monta uma seleção nova, que entra no portal; **Reenviar link**
  copia a mensagem com o mesmo link; **Revogar**; ou **Gerar link do portal**. A seta do cartão abre
  **o que falta do cliente** (botão **Pedir ao cliente**). Ver [Seleções e Portal do Cliente](selecoes-e-portal.md#portal-do-cliente).
- **Privacidade:** o consentimento em uma linha, **Exportar dados** (a planilha dos contatos da
  conta) e **Remover cliente** (o contato sai das listas, mas não é apagado). Contato com negócio em
  andamento não pode ser removido: encerre o negócio antes.

Vindo do **Fazer agora** do Início, a ficha abre na aba **Resumo**, com o cartão **Próximo passo** e a
**Mensagem sugerida** já carregada (o endereço traz `?sugerir=1`), e o **Fazer agora** dela abre o
WhatsApp (por outro caminho vale a regra de sempre: a **Linha do tempo**, ou a aba do endereço). No Funil, tocar num cartão
com **Abordagem atrasada** abre a ficha do cliente como página, também com a
**Mensagem sugerida** pronta. Sem abordagem, ou abrindo o cliente por outro caminho, nada é gerado
sozinho.

Um cliente de outra conta, aberto por um link ou pelo endereço, mostra "Não encontrado".

### Imóveis que combinam com o cliente

O app já sabe responder quais imóveis da sua carteira combinam com o que o cliente procura; a
ficha ainda não mostra a lista (a resposta vem de `GET /contatos/:id/imoveis-que-combinam`).

- **A regra** é a mesma dos [clientes que combinam](imoveis.md) com um imóvel: cada critério do
  **perfil de busca** (tipo, região, preço, quartos, vagas, área) precisa bater; critério em branco
  não conta. Sem nenhum critério preenchido, a resposta avisa que o perfil está vazio.
- **Quais imóveis:** os da sua conta que a **Nova seleção** aceita, ou seja, ativos ou reservados com
  autorização de venda vigente. Vendidos e removidos ficam fora.
- **Ordem:** do mais recente ao mais antigo (todo imóvel da lista bate todos os critérios informados).
- **Já enviado:** o imóvel continua na lista, com a data do último envio, avulso ou dentro de uma seleção.
- **Limite:** até 20 imóveis, procurando em até 10.000 anunciados. Se sobrou imóvel sem olhar, a
  resposta avisa.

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
`contato_nome` e, na visita, `imovel_id` e `imovel_codigo`; `contato_id` que não é um id responde 422.

**Lembrete de visita:** um dia antes de cada visita pendente (ou no prazo escolhido em Ajustes ›
Avisos, na regra "Visita marcada"), você recebe uma notificação na plataforma com a visita, a hora, o
cliente e o local. Clicar nela abre o Início na agenda dos próximos 14 dias.
- Visita feita, cancelada ou removida antes da hora não gera lembrete.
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
   o nome do arquivo, quantas linhas e quantas colunas ele tem.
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
   sem os campos do contato (vazia ou mal formada no arquivo). Contato criado sem temperatura na
   planilha ganha a da regra, com o motivo, como no cadastro. **Baixar relatório** baixa
   uma planilha com as linhas rejeitadas: o número da linha, o motivo e as células originais, para
   corrigir e importar de novo. **Cancelar** limpa o arquivo e recomeça.

Na lateral:

- **Se o contato já existir** (mesmo telefone; se o telefone não achar ninguém, mesmo e-mail): uma
  das três opções, cada uma com a explicação: **Pular** (fica como está), **Completar** (preenche só
  os campos vazios) ou **Substituir** (a planilha substitui os dados). Coluna não mapeada não apaga nem troca nada: sem a coluna de papel,
  o contato existente fica com os papéis que tinha (o novo entra como comprador).
- **Consentimento**: contatos importados entram sem consentimento registrado (ver abaixo). A tela de importar avisa isso uma vez: "Contatos importados entram sem autorização registrada; registre na ficha de cada um."

Limite de 2.000 linhas por vez, com quantas colunas a planilha tiver. Como a plataforma aceita no
máximo 100 kB por envio, o app manda a importação em partes (até 400 linhas e cerca de 80 kB cada),
uma depois da outra, e soma os relatórios; a tela mostra "Enviando a parte N de M". Se uma parte
falhar, o que já entrou fica, o relatório mostra até onde foi e o aviso diz a partir de qual linha
importar de novo. Contatos importados entram
**sem consentimento** e com origem "importação".

## Exportar

**Exportar dados** (no cartão Privacidade da ficha) baixa todos os contatos ativos da conta em CSV para o Excel (separador `;`, acentos
preservados): nome, telefone, e-mail, papéis, temperatura, origem e campanha (por onde cada um chegou), próximo passo (o quê e quando) e
data de cadastro. Células que começam como fórmula (`=`, `@`, ou `+`/`-` seguidos de texto) ganham um
apóstrofo para o Excel não executá-las; telefones e números com sinal saem como estão.

### Lista, ficha e Negócio (I5)

- A quantidade de clientes em proposta está no botão **Filtros**, na opção Proposta da etapa. Só contagens reais.
- Na ficha, enquanto o cliente é novo (veio da Página e ainda não teve o primeiro contato), o cartão **Como
  chegou até você** mostra o formulário e o cadastro na hora pelo app. Depois do primeiro contato o cartão sai e
  a trilha fica na linha do tempo. Os passos do Porteiro e do Mensageiro entram com o registro das ações dos agentes.
- Na tela do Negócio, o cabeçalho traz "Rodada 2 de 4" e "Proposta vale até 19 dez", o resumo traz a **Comissão
  deste negócio** e, só para o corretor e o negociador humano atribuído, o cartão **O que o proprietário aceita**.
