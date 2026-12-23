---
titulo: Imóveis e empreendimentos
descricao: Carteira de imóveis com fotos, qualidade do anúncio, autorização de venda, descrição com IA, visitas e empreendimentos.
---

# Imóveis e empreendimentos

Tudo é da conta do corretor: ninguém de outra conta vê, abre ou altera. Endereço de imóvel,
foto, autorização ou empreendimento de outra conta responde "não encontrado"; um vínculo com algo
de outra conta (proprietário, empreendimento, imóvel, documento) é recusado como "não encontrado".

## Carteira

No menu, **Imóveis** abre numa **tabela** da Carteira na largura toda: uma linha por imóvel, com foto,
imóvel (título, código e bairro), situação, preço e, quando o app tem os [números do imóvel](#números-do-imóvel-90-dias),
**visitas à ficha**, **contatos** (com a taxa e a contagem), **visitas** e **propostas** dos últimos 90 dias.
Em cima, "3 publicados · 1 rascunho", a busca e os chips (no celular, cada linha vira um cartão com os
mesmos dados). Embaixo da tabela: "Números dos últimos 90 dias. O percentual é contatos sobre visitas à ficha."
Sem os números (a rota não os entrega, ou o imóvel passa do teto de leitura), as quatro colunas e a nota do
rodapé não aparecem: nunca há um zero inventado, e o imóvel sem número mostra "—".
Num **rascunho**, a linha diz o que falta ("Falta: preço informado.") e "Ainda não aparece na sua Página". Conta sem nenhum imóvel: o exemplo que ensina aparece embaixo da tabela. Clicar numa linha abre
o imóvel em duas colunas: a Carteira à esquerda e, à direita, a ficha com o contexto embaixo (no
celular, uma coluna só: a ficha primeiro e a Carteira embaixo).

**À esquerda**, o título **Imóveis** com **Novo** e a Carteira. Com os [recursos congelados](README.md#recursos-congelados)
ligados, duas abas, cada uma com o total: **Carteira** (a primeira) e **Empreendimentos**; desligados (o
padrão desde a versão 0.1.75), não há barra de abas. Na Carteira:

- No alto, **Imóveis** com **Novo** e o **Assistente**, como no cabeçalho das outras telas.
- **Busca** por código, título, bairro ou cidade.
- **Chips** de situação, um de cada vez, cada um com a contagem: **Todos · 7**, **Publicados · 6**
  (os ativos), **Rascunhos · 1** e **Vendidos · 0** (as demais situações aparecem em Todos); e de visibilidade: **Todas**, **Públicos** (na sua página) e
  **Privados** (só você vê).
- A **lista**, do mais recente para o mais antigo, com a miniatura da capa, o título curto e, na linha
  de baixo, o bairro e o preço ("Jardim Botânico · R$ 1.450.000"), a situação e a nota de qualidade.
  O que não cabe termina em "…": a coluna não rola para o lado.
- **Sem imóvel nenhum**, a lista mostra só a frase curta "Nenhum imóvel ainda." (sem exemplo e sem
  botão: o convite fica no centro). Com busca ou chip sem resultado, mostra "Nenhum imóvel com estes
  filtros", com a dica de mudar a busca ou a situação.

**No centro, sem imóvel escolhido**: conta sem nenhum imóvel mostra o vazio que ensina, com o ícone,
"Cadastre o primeiro imóvel", a explicação, um cartão **Exemplo** ("Apto 2 quartos · R$ 450.000", só
para ver como fica: nunca é gravado) e o botão **Novo imóvel (com fotos)**, que abre o mesmo cadastro
do **Novo**. Conta com imóveis (mesmo que a busca esteja sem resultado) mostra só
"Escolha um imóvel na lista". Na aba **Empreendimentos**, o centro continua "Escolha um empreendimento
na lista".

A busca, o chip, a aba e o imóvel escolhido ficam no endereço da página (`/imoveis?item=<número>`),
então o link que você guardar volta no mesmo lugar. O endereço antigo `/empreendimentos` abre direto
a aba Empreendimentos (congelada: desligada, leva à Carteira com o aviso "Empreendimentos estão
congelados"), e `/imoveis/<número>` abre a mesma tela com o imóvel escolhido.

**À direita**, a ficha do imóvel escolhido (abaixo) e, **embaixo dela**, o contexto:

- **Qualidade do anúncio**: a nota de 0 a 100 (verde a partir de 80, âmbar de 60 a 79, vermelho
  abaixo de 60; no código, as cores `sucesso`, `alerta` e `erro` do selo), com as bolinhas de 0 a 10 no lugar da barra, que o catálogo de telas ainda não
  tem. Embaixo, **o que falta**: cada pendência leva ao lugar que a resolve — fotos rola até o
  cartão de fotos; descrição abre a descrição; preço, área, cômodos e localização abrem os dados;
  autorização abre a nova autorização (ou "marcar assinada", se já há uma em andamento). Sem o seu
  CRECI nesta conta e sem o CRECI jurídico dela, aparece também o aviso discreto *"Adicione seu
  CRECI ao perfil para que ele apareça nos anúncios"*, com o atalho **Ajustes › Seu perfil**; o CRECI não
  entra na nota.
- **Últimos 30 dias**, um número embaixo do outro: visitas cadastradas nos últimos 30 dias, a quantos clientes o imóvel foi enviado, os cliques nesses
  envios e os negócios ligados a ele (este último, de todo o período).
- **Clientes que combinam**: até 10 compradores da conta cujo **perfil de busca** bate com o imóvel,
  com o que bateu (tipo, região, preço, quartos, vagas, área) e o botão **Enviar**, que envia o
  imóvel ali mesmo: registra o envio, põe a mensagem pronta com o cartão do imóvel na conversa do
  cliente e o link rastreado (se o imóvel está na página); o botão vira **Enviado**. O **Enviar** só aparece (e a rota `POST /envios` só aceita, senão 422 `IMOVEL_NAO_ANUNCIAVEL`) quando o imóvel é anunciável: ativo ou reservado, com autorização de venda assinada e vigente (a regra vale para o cartão pelo WhatsApp; registrar um envio já feito por e-mail ou pessoalmente não a exige). Cada critério do perfil precisa bater; o que o
  perfil não diz não conta, e perfil vazio não combina com nada. O perfil de busca vem da
  importação de contatos ou é editado na ficha do cliente, em **Editar perfil**. Contatos anonimizados não entram. Em
  conta muito grande a busca olha só os primeiros 10 000 contatos com perfil (em ordem de cadastro) e
  para ao achar 10; os números dos últimos 30 dias contam até 10 000 envios do imóvel no período.

### Novo imóvel

**Novo** (na Carteira), **Criar › Novo imóvel** (no alto de toda tela) e o passo "Cadastrar o primeiro
imóvel" do Início abrem o **Novo imóvel** (`/imoveis/novo`): **uma página só**, em duas colunas (no celular,
uma coluna só, sem rolagem lateral). Nada pede o CRECI, e o rascunho salva sem completar.

**À esquerda**, três cartões numerados e, opcional, o bloco **Reservado**:

1. **Fotos.** **Tirar fotos ou escolher da galeria**, o botão grande no topo (no celular abre a câmera ou
   a galeria; no computador dá para arrastar várias): JPG, PNG ou WEBP, até 25 MB cada. Não pede tipo nem
   cidade: a primeira foto cria o **rascunho** e, se quiser, um código seu (sem código, o app numera
   `IM-0001`, `IM-0002`…). Com a leitura de fotos ligada, a IA diz o ambiente de cada foto ("A IA já
   entendeu: fachada, sala, cozinha") e põe a melhor de fachada, sala ou vista como capa, marcada **Capa
   sugerida**. Cada foto tem as setas **Mover para antes** e **Mover para depois** (a primeira é a capa) e
   **Apagar**. Sem miniatura no seletor: a grade de fotos é a mesma exceção da ficha.
2. **O imóvel.** Tipo, bairro, cidade, UF, quartos, suítes, banheiros, vagas, área útil, título, descrição e
   características, **preenchidos a partir das fotos** (as características que as fotos mostram chegam com o
   rótulo **preenchido pela IA** até você mexer no campo) e com **Refazer**, que pede de novo à IA o que as
   fotos mostram (o que você digitou não se perde). **Tipo e cidade são obrigatórios**: o destaque
   "Obrigatório" só aparece depois de mexer no campo ou de tentar publicar. **Ditar o resto** (com a IA de
   conteúdo ligada): fale ou escreva o que falta; a IA preenche só o que você ainda não mexeu, e nada é
   salvo até você conferir. O app também já sabe ler o **link de um anúncio** com as mesmas regras, mas esta
   tela ainda não tem o campo para colar o link ([Imóvel por link](#imóvel-por-link)).
3. **Preço e quem vê.** **Preço (R$)** e **Condomínio (R$)** se escrevem como de costume, com ponto de
   milhar e vírgula decimal ("1.450.000"). **O preço não tem sugestão da IA.** Quem vê: **Todos** (aparece
   na sua Página), **Só por link** (fora da Página; você envia o link aos clientes pelas seleções) e
   **Só você** (só na sua carteira). Hoje **Só por link** e **Só você** têm o mesmo efeito: tiram o imóvel da
   Página ao **Salvar rascunho** (o app não guarda a diferença entre eles).
4. **Reservado · opcional.** Proprietário e autorização de venda: **Registrar autorização** (o mesmo
   formulário da ficha), **Anexar o documento assinado** e **Marcar como assinada**. Só o corretor vê: nunca
   vai para a Página nem para a prévia.

**À direita**, **Como fica na sua Página** (o cartão do imóvel como a Página o mostra, com o que já está na
tela), **Para publicar: 3 de 4** (fotos, título e descrição, bairro e preço, cada um com o visto) e a caixa
da **IA** (quantas fotos ela leu, o que pôs nas características e "Depois de salvar posso: …", com o atalho
**Pacote de lançamento**, que abre o Estúdio com o imóvel já escolhido). Com a IA desligada, a caixa diz
que os dados são preenchidos à mão, e nada trava.

**Rodapé:** **Salvar rascunho** e **Publicar**. **Salvar rascunho** grava o que está na tela e abre a
ficha do imóvel na carteira (a ficha de um rascunho tem **Continuar cadastro**, que volta a esta página).
**Publicar** só habilita com **Todos** escolhido e os quatro itens de "Para publicar" completos (e, na hora, tipo
e cidade); ele ativa o imóvel e o põe na Página, e a rota confere a autorização de venda assinada e vigente:
sem ela, o app avisa o que falta e a página continua aberta. As fotos e a autorização salvam na hora; os
dados, em Salvar rascunho ou Publicar (o texto digitado com um salvamento a caminho vai no salvamento
seguinte; se a pessoa não para de digitar, aparece "Você continuou editando enquanto salvava. Tente de
novo."). O endereço guarda o imóvel (`/imoveis/novo?item=<número>`): recarregar volta ao mesmo rascunho. O
endereço com o número de um imóvel de outra conta responde "não encontrado".

### Depois do cadastro

- A leitura das fotos pela IA também dá uma nota para o anúncio e escreve uma legenda quando a foto
  não tem uma (a do corretor nunca é trocada). Na ficha, **Ordem sugerida** refaz a ordem: a melhor
  foto de fachada, sala ou vista como capa e as demais na sequência de uma visita.
- **Editar dados** (no botão de lápis do cartão do imóvel ou em **Mais**): preço (vazio = sob consulta), condomínio, IPTU, áreas, cômodos, endereço,
  características, proprietário e empreendimento (o campo Empreendimento só aparece com os recursos
  congelados ligados; sem ele, o empreendimento já ligado ao imóvel fica como está).
- Valores em reais vão até **R$ 21.474.836,47** (o que a coluna guarda). Acima disso o app recusa
  com "Preço inválido" (ou o nome do campo), em vez de erro interno. O mesmo vale para condomínio,
  IPTU, preço autorizado e o valor estimado do negócio.
- **Preço anterior:** ao baixar o preço, o app guarda o valor de antes (só para a arte "Baixou o preço" do Estúdio); ao subir ou apagar o preço, ele é apagado; salvar com o mesmo preço o mantém. Não vai para a página pública, a vitrine nem o portal.

### A ficha do imóvel

- No alto, o título, o bairro e o código, **Ver na Página** (com o imóvel na Página), **Editar** (os dados) e
  **Criar peça** (abre o Estúdio com um post novo e este imóvel já escolhido). No **Mais**: situação e remover. Num rascunho, também
  **Continuar cadastro**, que volta ao Novo imóvel.
- **O que falta**, logo abaixo: a nota de 0 a 100 e cada pendência como um atalho para resolvê-la.
- **Números · últimos 90 dias** (só quando o app os tem; sem eles, o cartão não aparece): visitas à ficha,
  contatos (com a taxa e a contagem, "2,3% · 14 de 612"; abaixo de 10 visitas à ficha, só a fração e
  "poucos casos"), visitas e propostas. "O percentual é contatos sobre visitas à ficha."
- **Interessados · N**: quem tem negócio ligado ao imóvel (com a etapa do negócio) ou reagiu a ele numa
  seleção (Gostei, Quero visitar…), com a situação de cada um; tocar abre o cliente. Cada pessoa aparece uma
  vez (o negócio vale mais que a reação). A lista tem tetos de leitura (100 negócios, 100 reações e 50 pessoas); acima deles a tela mostra "Mostrando os primeiros N" (`interessados_truncado`). A rota `GET /imoveis/:id` entrega a lista em `interessados`, lida só
  na conta ativa e sem contato anonimizado.
- **Reservado**: proprietário, autorização de venda ("Até 30/03/2026") e comissão da autorização. **Só você
  vê. Nunca vai para a Página**: a Página pública e a prévia não levam nenhum desses três (a vitrine guarda só a data-limite da autorização, que a rota pública remove).
  **Abrir autorização** rola até a autorização de venda da ficha (ou, sem nenhuma, **Nova autorização**).
- A **grade de fotos**: a capa e as miniaturas das outras, até 6, e **+N fotos** quando há mais (leva ao
  cartão de fotos). As miniaturas usam o componente de avatar da plataforma até existir um de galeria.
- **Dados**, em grade de pares rótulo/valor: situação, qualidade, tipo, preço, condomínio, local, **endereço
  público** (Só o bairro, Só a região ou Endereço completo, pela escolha do corretor), cômodos, proprietário,
  empreendimento e características.
- **Descrição** (com **Melhorar com IA**) e **Autorização de venda** abertas, nessa ordem.
- **Quem vê este imóvel**: se ele está na sua página pública, e o botão **Publicar na página** (ou
  **Tirar da página**, se já está marcado).
- Os cartões de fotos, visitas, envios e negócios mostram um resumo; a lista completa abre pela seta
  do cartão. Sem foto, os arquivos ficam à mostra.
- À direita, com uma negociação em andamento deste imóvel, o **Mandato** resumido: preço pedido, alvo
  e o recuo mascarado ("•••• mostrar"), com **Definir mandato** (ou **Editar mandato**), que abre o
  mesmo formulário de Clientes › Negociações.
- O formulário de dados pede só o que o corretor usa agora; campos das fases seguintes
  (compartilhamento na rede, origem do estoque, posição no mapa) não aparecem.

### Números do imóvel (90 dias)

Os números dos **últimos 90 dias** de cada imóvel, na lista e na ficha, contados em dias do fuso da conta
(hoje incluído). Eles chegam na resposta das rotas e a lista e a ficha os mostram:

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
A lista (colunas **Visitas à ficha**, **Contatos**, **Visitas** e **Propostas**) e a ficha (cartão **Números ·
últimos 90 dias**) mostram o texto da taxa como a rota o entrega, sem recalcular. Sem `numeros_90d` na resposta
(ou `null`), nenhuma coluna nem cartão de números aparece: nada de zero inventado.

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
primeira gravou. Cada imóvel guarda até 80 arquivos. Dá para subir, descer,
ver, editar e apagar (apagar é de vez, para liberar o espaço). As fotos são mostradas por um link temporário, que vale uma
hora. Desde a 0.1.77 esse link abre sem login até vencer: é assim que a foto aparece para o visitante da sua
página e chega ao Instagram. Quem recebe o link vê só aquela foto, e só até o prazo acabar.

### Qualidade do anúncio (0 a 100)

Calculada a cada leitura, nunca gravada. O contexto da ficha mostra o que falta, na ordem do peso:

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

**Remover** tira o imóvel da página e da carteira; fotos e autorizações ficam guardadas.

## Autorização de venda

**Nova autorização**: proprietário que assina (um contato com papel proprietário), início, fim,
preço autorizado, comissão e o que ela permite (exclusiva, placa, portais, parceria). Nasce como
rascunho. Assinada, o corretor envia o documento em "Fotos e arquivos" e usa **Marcar assinada**,
escolhendo o arquivo: ele vira documento interno. A autorização assinada cujo fim passou aparece
como **vencida**. **Revogar** encerra a autorização. O documento de uma autorização assinada não
pode ser apagado.

Se duas telas editam a mesma autorização ao mesmo tempo (por exemplo, uma marca assinada e outra
revoga), a primeira grava e a segunda é recusada com "Esta autorização foi alterada agora por outra
tela. Abra de novo." (`AUTORIZACAO_ALTERADA`): abra de novo, confira e repita se ainda fizer sentido.

O proprietário escolhido ganha o papel "proprietário" na ficha dele, se ainda não tinha.

## Imóvel por link

A partir do endereço de um anúncio que já está na internet, a IA lê a página e devolve os campos do **Novo
imóvel** (tipo, bairro, cidade, UF, quartos, suítes, banheiros, vagas, área útil, preço, condomínio e
características). **A tela ainda não tem o campo para colar o link**; por enquanto existe só a rota,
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

Na ficha do cliente, **Agendar** com o tipo **visita** e o imóvel escolhido cria a visita. Depois,
**Retorno** registra se o cliente gostou (nota de 1 a 5), o que ele disse e se o retorno pode ser
compartilhado com o proprietário (sem o nome do cliente). Registrar o retorno marca a visita como
feita e entra na linha do tempo. A ficha do imóvel lista as visitas com os retornos.

Negócios também podem ser ligados a um imóvel; a ficha do imóvel mostra os negócios dele.

## Empreendimentos

> **Congelados desde a versão 0.1.75.** A aba só aparece com o parâmetro `mostrar_recursos_congelados`
> ligado ([Recursos congelados](README.md#recursos-congelados)). Desligada, os empreendimentos e os vínculos
> dos imóveis continuam gravados e as rotas respondem igual; só a tela não os mostra.

Ficam na aba **Empreendimentos** de **Imóveis**, na mesma moldura: a lista à esquerda (busca e
**Novo**), a ficha no centro e, à direita, os atalhos para vender (**Criar conteúdo**). O endereço
`/empreendimentos` abre a aba, e `/empreendimentos/<número>` abre a mesma tela com ele escolhido. São os lançamentos que o corretor vende, com nome (sem repetir),
construtora, tipo (prédio, condomínio de casas, loteamento), fase (lançamento, em obras, pronto),
local, faixa de preço, tipologias e descrição.

- **Materiais**: planta, tabela de preços, memorial, book (PDF ou imagem), cada um marcado se pode
  ser enviado ao cliente.
- **Unidades na sua carteira**: os imóveis ligados ao empreendimento (escolhido nos dados do
  imóvel).
- Empreendimento com imóveis ligados não pode ser removido: desligue-os antes.
