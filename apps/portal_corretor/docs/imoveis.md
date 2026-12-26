---
titulo: Imóveis e empreendimentos
descricao: Carteira de imóveis com fotos, qualidade do anúncio, autorização de venda, descrição com IA, visitas e empreendimentos.
---

# Imóveis e empreendimentos

Tudo é da conta do corretor: ninguém de outra conta vê, abre ou altera. Endereço de imóvel,
foto, autorização ou empreendimento de outra conta responde "não encontrado"; um vínculo com algo
de outra conta (proprietário, empreendimento, imóvel, documento) é recusado como "não encontrado".

## Carteira

No menu, **Imóveis** abre a **Carteira** na largura toda. No alto, quantos imóveis estão ativos e quantos são
rascunho ("3 ativos. 1 rascunho."; com vendidos, "2 vendidos."). Imóvel novo entra pelo **Criar**, o botão do
alto de toda tela.

**A fileira de filtros:**

- **Busca** por nome, código, bairro ou cidade.
- Os atalhos **Todos**, **Ativos**, **Rascunhos** e **Vendidos**, um de cada vez. As demais
  situações aparecem em Todos. **Ativo** é a situação do imóvel, não o que está na sua Página: um imóvel ativo com a
  autorização vencida ou com "Aparece na sua Página" desligado não aparece para o visitante (a ficha diz se ele está
  na Página e por quê).
- **Filtros**, com a contagem dos que estão em uso: **Quem vê** (na sua Página ou só você), **Tipo** e **Faixa de
  preço**. Imóvel sem preço não entra em faixa nenhuma.

A busca, a situação e quem vê procuram na carteira inteira. **Tipo e faixa de preço valem para os imóveis já
carregados na tela**: quando a carteira é maior do que isso e um dos dois está ligado, embaixo da lista aparece o
aviso, com quantos imóveis estão carregados e quantos existem ("Tipo e faixa de preço valem para os 50 imóveis
carregados, de 120."), passem todos, alguns ou nenhum pelo filtro. Sem tipo nem faixa, o aviso é "Mostrando 50 de
120.". Refine a busca ou a situação para alcançar os demais.

**A tabela**, do mais recente para o mais antigo, tem cinco colunas:

| Coluna | O que mostra |
|---|---|
| Imóvel | A capa, o nome e, embaixo, a área, o bairro e o código |
| Situação | **Publicado** só quando o imóvel ativo aparece mesmo na Página, com ela no ar; senão, a situação dele (**Ativo**, **Reservado**…). Ao lado, a [qualidade do anúncio](#qualidade-do-anúncio-0-a-100) |
| Preço | O preço, ou "Sob consulta" |
| Visitas à ficha · 90 dias | Ver [Números do imóvel](#números-do-imóvel-90-dias) |
| Interessados | Contatos, visitas e propostas dos últimos 90 dias e a taxa de contato com a contagem. Num **rascunho**, "Ainda não aparece na sua Página" e o que falta |

Imóvel sem número mostra "—", nunca um zero inventado. Embaixo da tabela, quando há números, a nota diz que eles são
dos últimos 90 dias e que o percentual é contatos sobre visitas à ficha.

Enquanto o app confere se a sua Página está no ar, o imóvel que pode estar nela mostra "Conferindo…" no lugar do selo;
se a conferência falhar, fica a situação dele ("Ativo"), sem dizer que está na Página. No **celular**, a tabela vira uma lista de duas linhas: o nome
e "preço · situação". Tocar numa linha abre a ficha.

Conta **sem nenhum imóvel** mostra "Cadastre o primeiro imóvel", um **Exemplo** ("Apto 2 quartos · R$ 450.000", que
nunca é gravado) e o botão **Novo imóvel (com fotos)**. Busca ou filtro sem resultado mostra a dica de mudá-los.

A busca, os filtros, o imóvel e a aba da ficha ficam no endereço (`/imoveis?item=<número>&secao=<aba>`): o link que
você guardar volta no mesmo lugar, e **Imóveis**, no alto da ficha, volta à carteira com os filtros de antes.
`/imoveis/<número>` abre a mesma ficha. Com os [recursos congelados](README.md#recursos-congelados) ligados, a tela
ganha as abas **Carteira** e **Empreendimentos**, cada uma com o total; desligados (o padrão), não há abas, e
`/empreendimentos` leva à Carteira com o aviso "Empreendimentos estão congelados".

### Novo imóvel

**Criar › Novo imóvel** (no alto de toda tela) e o passo "Cadastrar o primeiro
imóvel" do Início abrem o **Novo imóvel** (`/imoveis/novo`): **uma página só**, em duas colunas (no celular,
uma coluna só, na mesma ordem, sem rolagem lateral), com o **Voltar** para Imóveis. Nada pede o CRECI, e o
rascunho salva sem completar. Com o rascunho criado, o alto da tela diz o código e quando ele foi salvo
("IM-0007 · rascunho salvo há 1 min"; num imóvel que já não é rascunho, "IM-0007 · salvo há 1 min"), ou que há
alterações ainda não salvas. **Voltar** com algo por salvar (inclusive **Só você** num imóvel que está na Página)
pergunta antes de sair; com fotos sendo enviadas, a pergunta avisa que as que faltam não vão. **Sair sem salvar** para também um
salvamento em curso: o envio que já tinha saído chega, e nenhum outro começa. **Sair pelo menu não pergunta**: o que
não foi salvo se perde. Um salvamento em curso termina, sem trazer você de volta.

**À esquerda**, nesta ordem (com a IA fora do ar, uma faixa no topo diz o que deixou de funcionar):

- **Tem o anúncio pronto?** (só com a IA de conteúdo): cole o link do anúncio e aperte **Preencher**. A IA lê
  a página e preenche o que achar **nos campos que você não mexeu e que estão vazios** (as características se
  somam), com o rótulo **preenchido pela IA**; o preço vem como **Preço (R$) · confira**. O que você ditou também
  fica; outro link pode trocar o que o anterior preencheu, enquanto você não mexer. O que o segundo link não
  disser continua com o valor do primeiro, e as características dos dois se somam. Nada é gravado nem
  publicado sozinho: se a resposta do link ou do ditado chega durante um salvamento ou um envio, ela só preenche
  depois dele. Se o salvamento dá certo e a tela sai, essa resposta se perde. Se a leitura falhar,
  o motivo aparece no próprio cartão, para tentar de novo. As fotos você envia na própria tela ([Imóvel por link](#imóvel-por-link)).

1. **Fotos.** **Tirar fotos ou escolher da galeria** (no celular abre a câmera ou a galeria; no computador dá
   para arrastar várias): JPG, PNG ou WEBP, até 25 MB cada. Não pede tipo nem cidade: a primeira foto cria o
   **rascunho** e grava nele o que já está preenchido na tela (menos o proprietário). Com a leitura de fotos ligada, a IA diz o ambiente de cada foto ("A IA já entendeu: fachada,
   sala, cozinha") e põe a melhor de fachada, sala ou vista como capa, marcada **Capa sugerida**. O menu **⋯**
   de cada foto tem **Usar como capa**, **Mover para antes**, **Mover para depois** e **Apagar**; o menu do
   cartão tem **Refazer a leitura das fotos**, que pede de novo à IA o que elas mostram (o que você digitou não
   se perde). Sem miniatura no seletor: a grade de fotos é a mesma exceção da ficha.
2. **O imóvel.** Tipo, finalidade, bairro, cidade, UF, endereço (rua, quadra e número), quartos, suítes,
   banheiros, vagas, área útil, condomínio, seu código (só antes de o rascunho existir; em branco, o app numera
   `IM-0001`, `IM-0002`…), características, título e descrição. As características que as fotos mostram chegam
   **preenchidas pela IA** até você mexer no campo, e só são gravadas depois de aparecer nele: se chegam no meio do
   Salvar ou do Publicar, a tela para e pede para conferir. **Tipo e cidade são obrigatórios**: o destaque
   "Obrigatório" só aparece depois de mexer no campo ou de tentar publicar. **Ditar o resto** (com a IA de
   conteúdo ligada): fale ou escreva o que falta; a IA preenche só o que você ainda não mexeu, e nada é salvo
   até você conferir.
3. **Preço e quem vê.** **Preço (R$)** se escreve como de costume, com ponto de milhar e vírgula decimal
   ("1.450.000"). Quem vê: **Todos** (depois de publicado, aparece na sua Página e pode ir nas seleções)
   ou **Só você** (fora da Página). Nos dois casos, só vai numa seleção o imóvel ativo ou reservado, com a
   autorização assinada e vigente: um rascunho não vai. **Só você** tira da Página o imóvel que estava nela, ao
   **Salvar rascunho**. Ao reabrir ou recarregar um rascunho, Quem vê volta em **Só você**: para publicar, escolha
   **Todos** de novo.
4. **Reservado · opcional** (só você vê). **Proprietário** (ver [Campo de proprietário](#campo-de-proprietário)),
   a autorização de venda com **Registrar autorização** (o mesmo formulário da ficha), **Anexar o documento
   assinado** e **Marcar como assinada**. Sem autorização assinada e vigente, um aviso diz que o rascunho
   salva e que publicar pede a autorização. **Registrar autorização** e **Anexar o documento assinado** pedem tipo e
   cidade. Antes disso, gravam o que está na tela se o rascunho ainda não existe ou se há um proprietário
   escolhido e não salvo; nos outros casos, o que falta salvar continua por salvar. Nunca vai para a Página nem para a prévia.

**À direita**, dois cartões:

- **Para publicar · N de 4** (fotos, título e descrição, bairro e preço, cada um **feito** ou **falta**), com
  **Publicar** e **Salvar rascunho**. Depois que o rascunho existe, o menu **⋯** do cartão tem **Pacote de
  lançamento**, que abre o Estúdio com o imóvel já escolhido.
- **Como fica na sua Página**: a prévia do cartão do imóvel, com o que já está na tela. O selo **Na página** só
  aparece num imóvel já publicado, com autorização vigente e com a Página no ar.

**Salvar rascunho** grava o que está na tela e abre a ficha do imóvel na carteira (a ficha de um rascunho tem
**Continuar cadastro**, que volta a esta página; num imóvel que já não é rascunho, o aviso diz só "Imóvel salvo.").
**Publicar** só habilita com **Todos** escolhido e os quatro
itens completos (e, na hora, tipo e cidade); ele ativa o imóvel, que aparece na Página quando ela está no ar, e a rota confere a
autorização de venda assinada e vigente: sem ela, o app avisa o que falta e a página continua aberta. As fotos
e a autorização salvam na hora. Se algo que você digitou durante a publicação não salvar, o aviso diz que o imóvel já foi
publicado e o que falta gravar. Os dados salvam em Salvar rascunho ou Publicar, e também quando uma foto, um documento
ou a autorização cria o rascunho (o texto digitado com um salvamento a
caminho vai no salvamento seguinte; se a pessoa não para de digitar, aparece "Você continuou editando enquanto
salvava. Tente de novo."). O endereço guarda o imóvel (`/imoveis/novo?item=<número>`): recarregar volta ao
mesmo rascunho. O endereço com o número de um imóvel de outra conta, ou com algo que não é um
número, responde "não encontrado".

### Depois do cadastro

- A leitura das fotos pela IA também dá uma nota para o anúncio e escreve uma legenda quando a foto
  não tem uma (a do corretor nunca é trocada). Na ficha, **Ordem sugerida** refaz a ordem: a melhor
  foto de fachada, sala ou vista como capa e as demais na sequência de uma visita.
- **Editar** (no **⋯** do alto da ficha): preço (vazio = sob consulta), condomínio, IPTU, áreas, cômodos, endereço,
  características, proprietário (ver [Campo de proprietário](#campo-de-proprietário)) e empreendimento (o campo Empreendimento só aparece com os recursos
  congelados ligados; sem ele, o empreendimento já ligado ao imóvel fica como está).
- Valores em reais vão até **R$ 21.474.836,47** (o que a coluna guarda). Acima disso o app recusa
  com "Preço inválido" (ou o nome do campo), em vez de erro interno. O mesmo vale para condomínio,
  IPTU, preço autorizado e o valor estimado do negócio.
- **Preço anterior:** ao baixar o preço, o app guarda o valor de antes (só para a arte "Baixou o preço" do Estúdio); ao subir ou apagar o preço, ele é apagado; salvar com o mesmo preço o mantém. Não vai para a página pública, a vitrine nem o portal.

### A ficha do imóvel

A ficha é uma página: as quatro abas à esquerda e, à direita, o apoio, que é o mesmo em todas elas (no celular, uma
coluna só: a aba primeiro e o apoio embaixo).

**No alto:** **Imóveis** (volta), o nome com o bairro e a frase com preço, área, situação, quem vê e código. O botão é
**Criar peça** (abre o Estúdio com este imóvel já escolhido) ou, num rascunho, **Continuar cadastro**, que volta ao
Novo imóvel. No **⋯**: **Ver na Página** (com o imóvel marcado para a Página), **Editar**, **Mudar a situação**,
**Copiar o link** (com o imóvel marcado, ativo ou reservado e com autorização vigente; se a Página não está no ar, o
app avisa em vez de copiar) e **Remover**. A frase diz "todos veem" só com a Página no ar; se não deu para conferir,
ela não diz quem vê.

As teclas **J** e **K** passam ao imóvel seguinte e ao anterior da carteira com os filtros do endereço, também quando a
ficha foi aberta direto pelo link.

**À direita:**

- **Situação:** o selo com **Mudar** e a chave **Aparece na sua Página**, com a frase de quem vê o imóvel. Com o
  imóvel marcado, ativo ou reservado, com autorização vigente e a Página fora do ar, a frase diz que falta publicar a Página. Sem autorização de venda vigente a
  chave não liga: o app avisa o que falta e ela volta ao que estava. Enquanto grava, a chave fica parada.
- **Qualidade do anúncio:** a nota, a barra e **o que falta**, cada item com **Resolver**, que leva à aba ou abre o
  formulário certo. Sem o seu CRECI, aparece também o aviso *"Adicione seu CRECI ao perfil para que ele apareça nos
  anúncios"*, com o atalho **Seu perfil**; o CRECI não entra na nota nem bloqueia nada.
- **Números · 30 dias:** o que aconteceu com o imóvel nos últimos 30 dias corridos. Zero quer dizer que não houve
  nenhum; número sem medida não aparece:
  - **Visitas à ficha**: quantas vezes a ficha do imóvel foi aberta na sua Página, uma por aba, por dia e por imóvel.
    O clique no WhatsApp não conta. Sem nenhuma visita nos últimos 30 dias e com a contagem da Página desligada, o número não aparece;
  - **Enviado a**: a quantos clientes o imóvel foi enviado, e **Cliques nos envios** (até 10 000 envios no período);
  - **Contatos**: os negócios de compra ligados a este imóvel que começaram no período, qualquer que seja a origem.
    Quem pede contato para comprar pela página do imóvel e ainda não era seu cliente entra aqui. O pedido de quem já é
    cliente não abre negócio e não conta aqui: fica no histórico do cliente e, com a regra "Lead novo" ligada, vira
    tarefa. Quem abriu a página e não falou com você também não conta;
  - **Visitas marcadas**: as visitas marcadas no período para este imóvel.

  Visita à ficha e contato são contados como nos [números de 90 dias da carteira](#números-do-imóvel-90-dias); só
  muda o período, aqui de 30 dias corridos. Uma diferença: com a contagem da Página desligada e nenhuma visita no
  período, a ficha esconde Visitas à ficha, e a tabela da Carteira mostra 0. Na rota, `numeros.visitas_ficha` (`null` sem medida) e `numeros.contatos` de `GET /imoveis/:id/contexto`.
  Se a leitura falhar, a tela diz isso e oferece tentar de novo.

**As abas:**

- **Visão geral.** As primeiras **fotos**, com a capa marcada e **Ver as N fotos**; **O imóvel**, com os dados
  preenchidos e a frase do que a Página mostra do endereço (só o bairro, só a região ou o endereço completo, pela sua
  escolha); e a **Descrição**, com **Melhorar com IA**.
- **Interessados.** **Clientes que combinam**, **Enviado a**, **Visitas** (com o retorno) e **Negócios**, os três
  últimos com a contagem no título ("Visitas · 3"). A de Negócios é o total ligado ao imóvel, de todo o período. A
  ficha traz até 100 linhas de cada: no teto, o título diz "100 ou mais" (em **Enviado a**, pode passar de 100: soma quem só reagiu numa seleção). **Enviado a** fica sem contagem se os envios
  não carregam ou se a lista de interessados foi cortada com os envios abaixo do teto.
    - *Clientes que combinam*: até 10 compradores da conta cujo **perfil de busca** bate com o imóvel, com o que bateu
      (tipo, região, preço, quartos, vagas, área) e o botão **Enviar**: registra o envio, põe a mensagem pronta com o
      cartão do imóvel na conversa do cliente e o link rastreado (se o imóvel está na página); o botão vira
      **Enviado**. O **Enviar** só aparece (e a rota `POST /envios` só aceita, senão 422 `IMOVEL_NAO_ANUNCIAVEL`)
      quando o imóvel é anunciável: ativo ou reservado, com autorização de venda assinada e vigente (a regra vale para
      o cartão pelo WhatsApp; registrar um envio já feito por e-mail ou pessoalmente não a exige). Cada critério do
      perfil precisa bater; o que o perfil não diz não conta, e perfil vazio não combina com nada. A região é comparada
      com o bairro e a cidade sem diferença de maiúscula; o acento também não conta quando a região é uma palavra inteira
      deles ("brasilia" combina com "Brasília", mas "Guará" não combina com "Guarapari"). O perfil vem da
      importação de contatos ou é editado na ficha do cliente, em **Editar o que procura** (aba **Dados**). Contatos anonimizados não entram.
      Em conta muito grande a busca olha só os primeiros 10 000 contatos com perfil e para ao achar 10.
    - *Enviado a*: uma linha por envio, com quem recebeu e se abriu o link, e quem recebeu numa seleção, com a reação (Gostei, Quero
      visitar…). A rota `GET /imoveis/:id` entrega as reações em `interessados`, com tetos de leitura (100 negócios, 100
      reações e 50 pessoas, em que quem tem negócio entra primeiro). Passou de algum (`interessados_truncado`), o cartão
      avisa que podem faltar reações de seleção; sem envio nenhum, diz só que o imóvel não foi enviado.
- **Reservado**, com o selo **só você vê**: nada desta aba vai para a Página, para as seleções nem para o cliente (a
  vitrine guarda só a data-limite da autorização, que a rota pública remove). Tem o **Proprietário** (com **Abrir o
  contato**), a [autorização de venda](#autorização-de-venda) e, com uma negociação em andamento, **O que o
  proprietário aceita**: preço pedido, rodadas e passo, com o alvo e o mínimo escondidos ("••••••") até você tocar em
  **Mostrar os valores**. Dali se abre o negócio ou se edita o mandato.
- **Arquivos.** Enviar, e os cartões **Fotos**, **Vídeos e plantas** (quando há) e **Documentos**. Ver
  [Fotos e arquivos](#fotos-e-arquivos).

O formulário de dados pede só o que o corretor usa agora; campos das fases seguintes (compartilhamento na rede, origem
do estoque, posição no mapa) não aparecem.

### Números do imóvel (90 dias)

Os números dos **últimos 90 dias** de cada imóvel, na tabela da Carteira, contados em dias do fuso da conta
(hoje incluído):

- **Visitas à ficha:** quantas vezes a ficha do imóvel foi aberta na sua Página — uma por aba, por dia e por
  imóvel (a mesma regra da visita da Página). O clique no WhatsApp não conta.
- **Contatos:** negócios de compra ligados ao imóvel e criados no período (a mesma contagem de "contatos"
  dos Números). A captação do proprietário não entra.
- **Visitas:** visitas ao imóvel marcadas como feitas, com a data no período.
- **Propostas:** negociações do imóvel com pelo menos uma proposta no período; as rodadas da mesma
  negociação contam uma vez.
- **Taxa de contato:** contatos sobre visitas à ficha, sempre com a contagem: "5,3% · 2 de 38". Com menos de
  10 visitas à ficha, só a fração ("2 de 6 · poucos casos"); sem nenhuma, uma frase ("Ainda sem visitas à
  ficha nos últimos 90 dias"). Imóvel que nunca foi à Página sai com 0 visitas e a frase.

Só entra o que é da conta ativa: o app lê tudo restrito a ela, e sinal, negócio, visita ou proposta de outra
conta não soma, mesmo com o mesmo código de imóvel. Na resposta das rotas, os números vêm em `numeros_90d` (em cada
item de `GET /imoveis` e dentro do `imovel` de `GET /imoveis/:id`), e o texto da taxa vem pronto. Os números
nunca saem de leitura parcial: se o total de linhas de alguma das tabelas lidas (decidido pelo `total` do
`listar`, não pelo texto de um erro) passa de 50 mil, `numeros_90d` vem `null` nos imóveis da página (ausência,
nunca um número menor que o real) e o resto da resposta segue igual; qualquer erro de leitura derruba a rota.
A lista lê cada tabela dos números para a página inteira, não uma por imóvel: no máximo uma chamada de `listar`
(com `por_pagina: 1`, para ler o `total`) e uma de `varrerTudo` por tabela, e nenhuma nas tabelas de atividades e
propostas quando não há visita nem negociação para ligar. Essas são chamadas do helper; por dentro, o `varrerTudo`
pagina em lotes de 500 linhas por default, e cada lote é uma ida ao banco.
A tabela mostra o texto da taxa como a rota o entrega, sem recalcular. Sem `numeros_90d` na resposta (ou `null`), a
linha mostra "—": nada de zero inventado. A ficha mostra os [números de 30 dias](#a-ficha-do-imóvel).

### Fotos e arquivos

Cada arquivo tem tipo (foto, vídeo, planta, tour, documento), legenda e a marca "pode aparecer no
anúncio". **Documento nunca aparece no anúncio**, mesmo marcado; o documento de uma autorização
não pode virar foto nem ficar público, e o de uma autorização assinada não pode ser apagado. O mesmo
vale para o documento que é a autorização do proprietário no mandato de uma negociação em andamento:
enquanto o mandato vigente usa o anexo, ele não é apagado, não vira foto nem fica público (troque o
anexo no mandato ou encerre a negociação antes). Se alguém apaga o documento no mesmo instante em
que o mandato é salvo com ele, um espera o outro: ou o documento é apagado e o mandato recusa o anexo
(peça para anexar de novo), ou o mandato é salvo e a exclusão é recusada; o mandato nunca fica
apontando para um documento apagado. Se duas telas editam o mesmo arquivo (tipo, legenda ou "pode
aparecer no anúncio") ao mesmo tempo, a primeira grava e a segunda é recusada com "Este arquivo foi
alterado agora por outra tela. Abra de novo." (`MIDIA_ALTERADA`), em vez de desfazer calada o que a
primeira gravou. Cada imóvel guarda até 80 arquivos. Em **Arquivos**, cada um tem **Ver** e, no
**⋯**, usar como capa, subir, descer, editar e apagar (apagar é de vez, para liberar o espaço). A primeira foto é a
capa; subir e descer trocam de lugar só com arquivos do mesmo cartão. As fotos são mostradas por um link temporário, que vale uma
hora. Desde a 0.1.77 esse link abre sem login até vencer: é assim que a foto aparece para o visitante da sua
página e chega ao Instagram. Quem recebe o link vê só aquela foto, e só até o prazo acabar.

### Qualidade do anúncio (0 a 100)

Calculada a cada leitura, nunca gravada. A lateral da ficha mostra o que falta, na ordem do peso:

| Item | Pontos |
|---|---|
| 8 ou mais fotos que podem aparecer no anúncio | 30 |
| Descrição com 400 caracteres ou mais | 20 |
| Preço informado | 15 |
| Autorização de venda assinada e vigente | 15 |
| Área e cômodos (quartos e banheiros; lote, galpão, rural, sala e loja só a área) | 10 |
| Localização (bairro e cidade) | 10 |

O CRECI é opcional e não pesa na nota: um imóvel completo chega a 100 com ou sem CRECI.

### Descrição com IA

**Melhorar com IA** sugere título, descrição e destaques a partir dos dados cadastrados e dos
ambientes vistos nas fotos. A sugestão abre para o corretor revisar; só é salva quando ele
confirma. A IA não recebe os campos de proprietário, endereço completo e comissão (o título, as
características e a descrição que o corretor escreveu vão como estão), e é instruída a não
inventar informação nem citar endereço ou nome. Sem tipo ou sem área, o app não pede a descrição.

Os botões de IA só aparecem quando a IA está liberada para o app. Sem ela, tudo funciona à mão.
Se a IA falhar ou responder fora do formato, o app avisa e não grava nada.

### Situação e publicação

Situações: rascunho, em captação, ativo, reservado, vendido, suspenso e encerrado.

**Anúncio só com autorização.** Para pôr o imóvel em **ativo** ou **reservado**, ou marcá-lo para
**a sua página**, é preciso uma autorização de venda **assinada, com o documento anexado e dentro
da vigência**. O imóvel só aparece fora do app quando as três coisas valem juntas: ativo ou
reservado, marcado para a página e autorização vigente. Se a autorização vence ou é revogada, o
imóvel deixa de aparecer, mesmo continuando marcado (a ficha avisa).

**Remover** tira o imóvel da página e da carteira; fotos e autorizações ficam guardadas. Imóvel com **negociação em
andamento** não sai: o aviso diz qual é e traz **Abrir a negociação**, para você encerrá-la antes.

## Campo de proprietário

No **Novo imóvel**, na **Autorização de venda** e em **Editar** da ficha, o proprietário é escolhido entre os contatos
com o papel "proprietário". Digite o nome ou o telefone (como a tela o mostra ou só os dígitos): o campo procura só
entre esses contatos, mas a lista mostra só os 50 primeiros em ordem alfabética; se não achar, digite mais do
nome ou do telefone. O já escolhido aparece no campo; o **X** do campo limpa a
escolha.

## Autorização de venda

Na aba **Reservado** da ficha, **Registrar** (à vista quando não há autorização ou só há vencidas e revogadas; com uma
assinada ou por assinar, é **Registrar outra**, no **⋯**): proprietário que assina (ver [Campo de proprietário](#campo-de-proprietário)), início, fim,
preço autorizado, comissão e o que ela permite (exclusiva, placa, portais, parceria). Nasce como
rascunho. Assinada, o corretor envia o documento na aba **Arquivos** e usa **Marcar assinada**,
escolhendo o arquivo: ele vira documento interno. A autorização assinada cujo fim passou aparece
como **vencida**. No **⋯** ficam **Ver as anteriores** e **Revogar**, que encerra a autorização. O documento de uma autorização assinada não
pode ser apagado.

Se duas telas editam a mesma autorização ao mesmo tempo (por exemplo, uma marca assinada e outra
revoga), a primeira grava e a segunda é recusada com "Esta autorização foi alterada agora por outra
tela. Abra de novo." (`AUTORIZACAO_ALTERADA`): abra de novo, confira e repita se ainda fizer sentido.

O proprietário escolhido ganha o papel "proprietário" na ficha dele, se ainda não tinha.

## Imóvel por link

A partir do endereço de um anúncio que já está na internet, a IA lê a página e devolve os campos do **Novo
imóvel** (tipo, bairro, cidade, UF, quartos, suítes, banheiros, vagas, área útil, preço, condomínio e
características). Na tela, é o cartão **Tem o anúncio pronto?** ([Novo imóvel](#novo-imóvel)); a rota é
`POST /imoveis/ia` com `{ "url": "https://…" }` no lugar de `{ "texto": "…" }`. Resposta:
`{ campos, origem: { host }, avisos }`.

- É sugestão: **nada é gravado**, a página não é guardada e **as fotos não são copiadas**. Vem só o que está
  escrito no anúncio. A IA recebe a ordem de não estimar o preço (sem preço de venda escrito, o campo fica
  vazio), mas nenhum código confere o valor contra a página; por isso o preço sempre chega com o aviso para
  conferir. Nome e telefone de pessoas são ignorados.
- O link precisa começar com `https://` e ser de um site público. Endereço escrito em número (IP), com outra
  porta, com usuário e senha ou de rede interna é recusado, também quando o site redireciona para um deles.
  São seguidos até três redirecionamentos.
- A leitura espera no máximo 8 segundos e lê até 1,5 MB; de página maior, só o começo, com aviso.
- Respostas que não são sucesso: `422 LINK_INVALIDO` (não é um endereço `https` aceito); `422 LINK_ILEGIVEL`
  ("Não consegui ler este link. Cole o texto do anúncio em Ditar o resto.": site que bloqueia, demora, não é
  página ou não pode ser alcançado); `429 MUITAS_LEITURAS` (até **20 leituras por hora** por conta, contando as
  que falham; a contagem fica na memória do servidor, então reiniciar a instância zera); `503 IA_INDISPONIVEL` (IA de conteúdo desligada ou fora do ar).

## Visitas

Na ficha do cliente, **Marcar visita** (no ⋯ do cabeçalho ou na aba **Negócio**) com o imóvel escolhido cria a visita. Depois,
no cartão **Visitas** da mesma aba, **Registrar o retorno** guarda se o cliente gostou (nota de 1 a 5), o que ele disse e se o
retorno pode ser compartilhado com o proprietário (sem o nome do cliente). Já registrado, **Mudar o retorno** fica no ⋯ da
visita. Registrar o retorno marca a visita como
feita e entra na linha do tempo. A ficha do imóvel lista as visitas com os retornos.

Negócios também podem ser ligados a um imóvel; a ficha do imóvel mostra os negócios dele.

## Empreendimentos

> **Congelados desde a versão 0.1.75.** A aba só aparece com o parâmetro `mostrar_recursos_congelados`
> ligado ([Recursos congelados](README.md#recursos-congelados)). Desligada, os empreendimentos e os vínculos
> dos imóveis continuam gravados e as rotas respondem igual; só a tela não os mostra.

Ficam na aba **Empreendimentos** de **Imóveis**, na mesma moldura: a lista à esquerda (busca e
**Novo**), a ficha à direita e, embaixo dela, o atalho para criar peça no Estúdio. O endereço
`/empreendimentos` abre a aba, e `/empreendimentos/<número>` abre a mesma tela com ele escolhido. São os lançamentos que o corretor vende, com nome (sem repetir),
construtora, tipo (prédio, condomínio de casas, loteamento), fase (lançamento, em obras, pronto),
local, faixa de preço, tipologias e descrição.

- **Materiais**: planta, tabela de preços, memorial, book (PDF ou imagem), cada um marcado se pode
  ser enviado ao cliente.
- **Unidades na sua carteira**: os imóveis ligados ao empreendimento (escolhido nos dados do
  imóvel).
- Empreendimento com imóveis ligados não pode ser removido: desligue-os antes.
