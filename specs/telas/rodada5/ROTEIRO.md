# Rodada 5 — roteiro de cada tela

O que cada tela autenticada passa a ter, em que ordem, o que sai e de onde vêm os dados. Lê-se junto com
`REGRAS.md` (as regras de composição) e com a imagem de referência de cada tela em `specs/layout/png/R5-*.png`.

**Como ler cada ficha**

- **Mockup:** o identificador da tela (o nome do arquivo de referência é `R5-<id>-computador` e `R5-<id>`).
- **Onde está hoje:** endereço e arquivos em `apps/portal_corretor/frontend/`.
- **Hoje:** o problema que a rodada resolve.
- **Como fica:** os blocos, de cima para baixo, com os títulos exatos.
- **Sai:** o que deixa de aparecer nesta tela (e para onde vai, quando vai).
- **Dados:** as rotas que a tela já usa. "Sem rota nova" quer dizer que a mudança é só de tela.
- **Aceite:** o que a sessão que implementa precisa mostrar para a tela ser dada como pronta.

Dados de exemplo: os de `specs/telas_padrao_b.md` § 5 (Ana Ribeiro, Juliana Prado, Carlos Menezes, Fernanda Souza,
Roberto Lima, Marcos Teixeira; Casa 4 quartos · Jardim Botânico, Apartamento 3 quartos · Sudoeste, Lote 450 m² ·
Reserva do Colorado, Cobertura 3 quartos · Noroeste).

As quatro novidades de fluxo aparecem marcadas como **N1** (Imóveis que combinam), **N2** (Mapa de horários),
**N3** (Tarefa rápida) e **N4** (Imóvel por link). A descrição completa delas está em `specs/plano_rodada5.md` § 5.

---

## 0. O que vale para todas

| Peça | Regra |
|---|---|
| Cabeçalho | `pagina()`: título, frase de estado e, à direita, [ações da tela] · Buscar · Assistente · Criar |
| Menu do app | Os mesmos seis itens do manifesto: Início · Clientes · Imóveis · Estúdio · Página · Ajustes. Conversas entra como sétimo quando o WhatsApp chegar. O menu é da plataforma (abre no nome do app); o app não desenha barra lateral |
| Criar | Seis opções: Novo cliente · Novo imóvel · Nova tarefa · Nova visita · Nova proposta · Nova peça |
| Buscar | Janela com os resultados (seção 13). Sai do cabeçalho da coluna esquerda e vai para o cabeçalho da página |
| Assistente | Janela flutuante (seção 13). Deixa de ser uma coluna que empurra a tela |
| Seletor de conta | Continua como está (só aparece para quem atende duas ou mais contas), à esquerda do Buscar |
| Negociador humano | Continua sem Buscar, sem Assistente e sem Criar; vê só Negociações |
| Cores | As da plataforma: o tema e o esquema (claro ou escuro) que a pessoa escolheu. O app não tem tema nem escreve cor (D-173) |

---

## 1. Início

### 1.1 Início · Hoje

- **Mockup:** `Inicio` · **Onde está hoje:** `/`, `/hoje` · `telas/inicio.ts`
- **Hoje:** até nove blocos na coluna da esquerda (conversão com quatro números e tabela, "Precisa de você",
  primeiros passos, avisos), a fila do dia no centro e, à direita, agenda, dinheiro e dica. O corretor não sabe por
  onde começar.
- **Como fica:**
  1. Cabeçalho: "Início" · "Bom dia, Rafael. Hoje é quarta, 23 de dezembro: 3 decisões e 4 compromissos esperam você."
  2. Abas: **Hoje** · **Tarefas e agenda** · **Conversão**.
  3. Coluna principal:
     - três números: "Clientes novos · 7 dias", "Visitas à Página · 7 dias", "Comissão prevista";
     - cartão **Para você**: lista única, com no máximo cinco linhas, que junta o que os agentes trouxeram para
       decidir e o que é do corretor hoje. Ordem: urgência, depois prazo (fluxo § 8.1). Cada linha: ícone do agente,
       título, uma linha de apoio que começa com o nome do agente, o prazo e um botão ("Decidir", "Ver e enviar",
       "Ver", "Abrir"). Rodapé: "Ver as 8 pendências" (leva a Para você).
  4. Coluna lateral:
     - cartão **Hoje na agenda**: os compromissos de hoje por hora; embaixo, o campo "Nova tarefa para hoje, e Enter" (**N3**);
     - cartão **Seus agentes hoje**: três frases com o que cada agente fez sozinho; rodapé "Ver e desfazer" (leva a
       Para você, parte "Os agentes fizeram hoje").
- **Sai:** a Dica do Assistente (responde a issue #429); os quatro números de conversão e a tabela do funil (vão para
  a aba Conversão); "Precisa de você" (entra na lista Para você); o painel de dinheiro (fica um número aqui e os
  outros dois na aba Conversão); a linha "Mensageiro: ainda não disponível" (o estado dos agentes mora em Ajustes ›
  Agentes); a fileira de atalhos do celular (o cabeçalho já tem Criar e Assistente).
- **Dados:** `GET /inicio` (fila e agenda), `GET /para-voce` (decisões e feitos), `GET /numeros?dias=7` (os números).
  Tarefa rápida: `POST /atividades`. Sem rota nova.
- **Celular:** números em pílulas, depois Para você, agenda e agentes.
- **Aceite:** no máximo quatro cartões na tela; nenhum bloco de conversão ou de dica; a lista Para você mostra
  decisões de agente e itens do corretor na mesma ordem da tela Para você.

### 1.2 Início · primeiro uso

- **Mockup:** `Inicio-primeiro-uso`
- **Como fica:** o mesmo esqueleto, com a conta vazia.
  - Subtítulo: "Boas-vindas, Rafael. Em quatro passos o seu escritório fica pronto." (sem palavra com gênero).
  - Números com "0" e a frase "Ainda sem dados" como apoio.
  - No lugar da lista Para você: `urbi-estado-vazio` "Nada espera você agora" · "Quando um cliente chegar ou um
    agente precisar de você, aparece aqui." e os botões "Cadastrar um cliente" e "Importar planilha".
  - No topo da lateral: cartão **Primeiros passos · 1 de 4** com a barra de progresso e a lista: "Completar o seu
    perfil" (feito), "Cadastrar o primeiro imóvel", "Publicar a sua Página", "Ligar os agentes". Tem "Dispensar" no menu do cartão.
  - Em conta de teste: `urbi-banner info` "Esta é uma conta de teste." com a ação "Gerar dados de demonstração".
- **Dados:** os mesmos; `POST /demo/semear` no botão da conta de teste.

### 1.3 Início · Tarefas e agenda

- **Mockup:** `Inicio-tarefas` · **Onde está hoje:** `/?aba=agenda`, `/agenda` · `telas/agenda.ts`
- **Hoje:** "Agenda dos próximos 14 dias" como segunda visão do Início, sem jeito de criar tarefa ali.
- **Como fica:**
  1. Coluna principal:
     - o campo "Nova tarefa, e Enter" (**N3**) no topo;
     - uma fileira de filtros: Tudo · Tarefas · Visitas · Ligações · Retornos;
     - um cartão por grupo de dia, nesta ordem: **Atrasadas** (título em alerta), **Hoje**, **Amanhã**, **Esta
       semana**, **Depois**. Linha: hora, título, "cliente · imóvel · local" e os botões "Feito" e o menu (Abrir o
       cliente, Adiar para amanhã, Não veio, Cancelar).
  2. Coluna lateral: cartão **Próximos 7 dias** com os sete dias e a contagem de cada um; botão "Nova visita".
- **Sai:** nada (a tela ganha a criação).
- **Dados:** `GET /atividades?status=pendente&ate=`, `PATCH /atividades/:id`, `POST /atividades`. Sem rota nova.
- **Aceite:** criar tarefa com Enter sem abrir formulário; marcar "Feito" sem sair da tela; grupos vazios não aparecem.

### 1.4 Início · Conversão

- **Mockup:** `Inicio-conversao` · **Onde está hoje:** `/numeros?relatorio=conversao` · `telas/desempenho.ts`, `telas/conversao.ts`
- **Hoje:** a conversão aparece em dois lugares (metade no Início, inteira numa tela fora do menu).
- **Como fica:**
  1. Uma fileira: 30 dias · 90 dias · 12 meses.
  2. Quatro números, cada um com a contagem no rótulo: "Contato vira venda · 2 de 25", "Visita à Página vira contato
     · 25 de 285", "Contato vira visita · 9 de 25", "Visita vira venda · 2 de 9". Com poucos dados, o número dá lugar
     a "poucos dados" (a regra da amostra pequena que já existe).
  3. Coluna principal: cartão **Da visita à Página até a venda** (tabela de seis passos: Visitaram sua Página,
     Entraram em contato, Marcaram visita, Visitaram, Fizeram proposta, Compraram; colunas Passo, Pessoas, Passaram
     adiante) e cartão **Por origem** (Origem, Contatos, Visitas, Vendas).
  4. Coluna lateral: cartão **Dinheiro** (Vendido no mês, Comissão fechada no mês, Comissão prevista) e cartão **O
     que melhorar** (até três frases, cada uma com um atalho). Rodapé: "Outros relatórios" (leva a `/numeros`).
- **Sai:** os seletores Imóvel, Origem e Tipo e o gráfico por semana ficam na tela "Outros relatórios" (`/numeros`),
  que continua existindo fora do menu.
- **Dados:** `GET /numeros?dias=`. Sem rota nova.
- **Aceite:** a conversão aparece num lugar só; `/numeros?relatorio=conversao` leva a esta aba.

---

## 2. Para você

- **Mockup:** `Para-voce` e `Para-voce-feito` · **Onde está hoje:** `/para-voce` · `telas/para-voce.ts`
- **Hoje:** já tem a forma certa (rodada 4). Muda só o cabeçalho e a chegada.
- **Como fica:** página com Voltar "Início"; título "Para você"; subtítulo "3 esperam sua decisão. Os agentes
  resolveram 11 sozinhos hoje."; forma `lista-foco`.
  1. Esquerda: cartão **Esperam sua decisão · 3** (linhas com ícone do agente, título, apoio e prazo; a escolhida
     fica marcada) e cartão **Os agentes fizeram hoje · 11** (as três mais recentes e "Ver os 11").
  2. Direita, a decisão escolhida:
     - cartão de decisão: selo do agente e "sugere"; título; o resumo em uma frase; o texto que o agente quer
       enviar, citado; "Parou porque: o valor muda o acordo e a decisão final é sua."; o prazo; os botões "Aprovar e
       enviar" (principal), "Escrever eu", e o menu (Ligar, Eu assumo a conversa, Descartar);
     - cartão **Como chegou até você**: a trilha em até quatro linhas (quem fez o quê, quando).
  3. `Para-voce-feito`: com um item de "Os agentes fizeram hoje" escolhido, a direita mostra o que foi feito, o
     texto enviado e o botão "Desfazer" com o prazo ("dá para desfazer até 14:32"); depois do prazo, só o registro.
- **Sai:** nada.
- **Dados:** `GET /para-voce`, `GET /para-voce/:id`, `POST /para-voce/:id/decidir`, `POST /para-voce/:id/desfazer`. Sem rota nova.
- **Celular:** a lista; tocar abre a decisão como página, com Voltar.
- **Aceite:** os campos do cartão são os do fluxo § 8.1; a ordem da lista é a mesma do Início.

---

## 3. Clientes

### 3.1 Clientes · Lista

- **Mockup:** `Clientes` · **Onde está hoje:** `/clientes` · `telas/clientes.ts`
- **Hoje:** quatro fileiras de filtro, tabela de sete colunas e a ficha espremida ao lado da lista.
- **Como fica:**
  1. Cabeçalho: "Clientes" · "6 clientes. 1 com retorno vencido." · menu (Importar clientes, Exportar a lista).
  2. Abas: **Lista** · **Funil** · **Negociações**.
  3. Uma fileira: busca "Buscar por nome, telefone ou imóvel" · Todos · Novos · Sem contato · Quentes · Retorno
     vencido · **Filtros** (papel: compradores ou proprietários; etapa; temperatura; origem; mostrar perdidos).
  4. Tabela de cinco colunas: **Cliente** (avatar, nome, origem), **Etapa** (etapa e selo de temperatura), **O que
     procura**, **Próximo passo** (e o prazo), **Último contato**. Rodapé: "Mostrar mais".
  5. Clicar na linha abre a ficha do cliente como página.
- **Sai:** as colunas Telefone ou e-mail, Origem, Papel e Temperatura (a informação continua: origem embaixo do nome,
  temperatura ao lado da etapa, papel no filtro, telefone na ficha); as fileiras de papel e de estado (vão para
  "Filtros"); os botões "Importar" e "Novo" soltos no topo (Importar vai para o menu; Novo é o Criar).
- **Dados:** `GET /contatos` com os filtros que já existem. Se "último contato" não vier no retorno, ele entra no
  retorno (sem mudar o banco).
- **Celular:** lista de duas linhas por cliente (nome; "etapa · próximo passo"; prazo e temperatura).
- **Aceite:** uma fileira de filtros; cinco colunas; a ficha deixa de dividir a tela com a lista.

### 3.2 Clientes · Funil

- **Mockup:** `Clientes-funil` · **Onde está hoje:** `/clientes?visao=funil`, `/funil` · `telas/clientes-quadro.ts`
- **Hoje:** a única tela com três colunas: filtros à esquerda (quatro fileiras), quadro no meio e ficha à direita.
- **Como fica:**
  1. Uma fileira: Compra · Venda e captação (qual funil) · **Filtros** (filtros prontos e temperatura).
  2. O quadro (`urbi-kanban`) na largura inteira, com a contagem em cada etapa. Cartão: nome, o imóvel ou o que
     procura, valor, selo de temperatura e o prazo do próximo passo.
  3. Clicar no cartão abre a ficha como página. Arrastar muda a etapa; para "Perdido" pergunta o motivo (como hoje).
- **Sai:** a coluna de filtros e a coluna da ficha; os números de passagem entre etapas (estão na aba Conversão).
- **Dados:** `GET /funil/quadro`, `PATCH /negocios/:id`. Sem rota nova.
- **Celular:** o modo de celular do próprio quadro (tocar abre "mover para").
- **Aceite:** o Funil deixa de usar três colunas (`centroSolto` sai de `moldura.ts`).

### 3.3 Clientes · Negociações

- **Mockup:** `Clientes-negociacoes` · **Onde está hoje:** `/clientes?visao=negociacoes`, `/negociacoes` · `telas/negociacoes.ts`
- **Como fica:**
  1. Uma fileira: Em andamento · Aguardando você · Encerradas · **Filtros** (com quem está: Negociador, cliente, proprietário).
  2. Tabela de cinco colunas: **Negociação** (cliente e imóvel), **Última oferta** (valor e rodada), **A vez é de**
     (selo: Você, Negociador, Cliente, Proprietário), **Prazo**, **Quem negocia**.
  3. Clicar abre o Negócio como página.
- **Sai:** a segunda fileira de filtros; o botão "Nova proposta" solto (está no Criar).
- **Dados:** `GET /negociacoes`. Sem rota nova.
- **Aceite:** uma fileira; para o negociador humano a mesma tabela aparece em `/negociacoes`, só com as dele.

### 3.4 Ficha do cliente

- **Mockup:** `Cliente` (Visão geral), `Cliente-atividade`, `Cliente-imoveis`, `Cliente-negocio`, `Cliente-conversa`, `Cliente-dados`
- **Onde está hoje:** `/clientes?item=` · `telas/ficha-contato.ts`, `telas/selecoes-cliente.ts`, `telas/conversa-painel.ts`
- **Hoje:** cinco abas (Resumo, Linha do tempo, Enviados, Negócios, Conversa) e três cartões soltos embaixo (perfil
  de busca, portal, privacidade), dentro de meia tela.
- **Como fica:** página com Voltar "Clientes"; título com o nome; subtítulo "Quente · em negociação · chegou pelo
  Instagram · último contato há 2 h"; ações: "Mensagem" e o menu (Ligar, Marcar visita, Enviar uma seleção de
  imóveis, Mudar de etapa, Editar o cadastro, Marcar como perdido). Forma `principal-lateral`.
  1. Principal, no topo: **faixa de resumo** de quatro células: Etapa · O que procura · Imóvel em foco · Próxima visita.
  2. Abas:
     - **Visão geral:** cartão **Resumo** (o resumo em três frases e os selos do que procura), cartão **Imóveis que
       combinam** (**N1**; até três, com "Enviar"), cartão **Últimas atividades** (três, com "Ver toda a atividade").
     - **Atividade:** campo "Registrar um contato, e Enter"; uma fileira Tudo · Mensagens · Visitas · Propostas ·
       Anotações; a linha do tempo agrupada por dia (ícone de quem fez, o que aconteceu, hora). O que um agente fez
       aparece com o ícone e o nome dele: é aqui que a trilha dos agentes (bloco B8) chega à ficha.
     - **Imóveis:** cartão **Combinam com o que procura** (**N1**, a lista inteira), cartão **Enviados** (imóvel,
       quando, e o que a pessoa fez: viu, clicou, gostou), cartão **Seleções** (link, validade, "Nova seleção").
     - **Negócio:** cartão **Negócio** (etapa, valor, comissão prevista, "Mudar etapa"), cartão **Negociação** (a
       última oferta, de quem é a vez e "Abrir a negociação"), cartão **Visitas** (as marcadas e as feitas) e cartão
       **Documentos** (os documentos do negócio, bloco B7: nome, "recebido" ou "falta", "Pedir ao cliente").
     - **Conversa:** as mensagens e o campo de escrever (como hoje; sem WhatsApp conectado, o aviso e "Iniciar conversa").
     - **Dados:** cartão **Cadastro** (nome, telefones, e-mail, origem, papel), cartão **O que procura** (tipo,
       regiões, preço, quartos, vagas, área; "Editar"), cartão **Portal do cliente** (link ativo, o que falta do
       cliente), cartão **Privacidade** (consentimento, "Exportar os dados", "Remover o cliente").
  3. Lateral:
     - cartão **Próximo passo** (o destaque): o que fazer, a sugestão do agente em uma frase, o prazo e os botões
       (a ação e "Adiar");
     - cartão **Tarefas**: as abertas com caixa de marcar e o campo "Nova tarefa, e Enter" (**N3**);
     - cartão **Contato**: telefone, e-mail, por onde chegou, consentimento.
- **Sai:** "Perguntar ao Assistente" como botão da ficha (o Assistente está no cabeçalho e já sabe de qual cliente
  se trata); a repetição de "Próximo passo" em quatro lugares (fica um só, na lateral); "Enviados" como aba própria
  (vira cartão da aba Imóveis).
- **Dados:** os de hoje (`GET /contatos/:id`, `/envios?contato_id=`, `/selecoes?contato_id=`, `/conversas?contato_id=`,
  `/contatos/:id/portal`). **N1:** rota nova de leitura `GET /contatos/:id/imoveis-que-combinam` (plano § 5.1).
- **Celular:** Próximo passo, faixa de resumo (só na aba Visão geral; nas outras abas o conteúdo vem logo depois das abas), abas, e a lateral no fim.
- **Aceite:** seis abas; "Próximo passo" aparece uma vez; nenhum cartão fora das abas na coluna principal.

### 3.5 Novo cliente

- **Mockup:** `Novo-cliente` · **Onde está hoje:** `/clientes?criar=cliente` · `telas/clientes.ts`
- **Como fica:** janela curta (`urbi-modal`), título "Novo cliente".
  1. Campos: Nome (obrigatório), WhatsApp, E-mail, O que procura (uma linha, opcional), Como chegou (escolha).
  2. Uma fileira: Comprador · Proprietário.
  3. Caixa "A pessoa aceitou receber mensagens" e a dica "Você só guarda o contato de quem sabe disso (LGPD)."
  4. Rodapé: caixa "Criar outro em seguida" · "Cancelar" · "Salvar cliente" (principal).
  5. Embaixo: "Colar uma conversa e deixar o Mensageiro cadastrar".
- **Dados:** `POST /contatos`, `POST /entradas/conversa-colada`. Sem rota nova.
- **Aceite:** cadastro em uma janela, sem sair da tela onde o corretor estava.

### 3.6 Importar clientes

- **Mockup:** `Importar` · **Onde está hoje:** `/clientes/importar` · `telas/importar.ts`
- **Como fica:** página com Voltar "Clientes"; título "Importar clientes". Forma `principal-lateral`.
  1. Principal: cartão **De onde vêm** (Planilha ou CSV · Contatos do celular), cartão **Arquivo** (área de soltar),
     cartão **Colunas** (qual coluna é o quê), cartão **Prévia** (as cinco primeiras linhas).
  2. Lateral: cartão **Se o contato já existir** (Pular · Completar · Substituir), cartão **Depois de importar** e o
     botão "Importar 42 contatos" (principal).
- **Sai da tela, por enquanto:** o campo "De onde vem a planilha?". Hoje só existe um modelo conferido ("Planilha simples", `comum/csv.ts`) e o campo não muda nada; ele volta, dentro do cartão **De onde vêm**, quando houver o segundo modelo conferido com uma exportação real (Kenlo, Jetimob ou Imobzi). O código de `MODELOS_IMPORTACAO` fica como está.
- **Dados:** `POST /contatos/importar`. Sem rota nova.

### 3.7 Negócio

- **Mockup:** `Negocio` · **Onde está hoje:** `/clientes?visao=negociacoes&item=` · `telas/negociacoes.ts`, `telas/mandato.ts`
- **Hoje:** cerca de doze blocos; o mandato do proprietário aparece em três lugares.
- **Como fica:** página com Voltar "Negociações"; título "Ana Ribeiro · Casa 4 quartos · Jardim Botânico"; subtítulo
  "Rodada 3 · a vez é sua · vence hoje, 18h"; menu (Encerrar como ganha, Encerrar como perdida). Forma `principal-lateral`.
  1. Principal:
     - cartão **Sua decisão**: "Negociador sugere aceitar R$ 1.390.000", o porquê em uma frase, e os botões "Aceitar
       e enviar" (principal), "Fazer contraproposta" e o menu (Recusar, Levar ao proprietário, Registrar oferta do cliente);
     - cartão **Rodadas**: a escada de propostas, da mais nova para a mais antiga (quem, valor, quando, situação), com
       a última fala do cliente citada na rodada dela.
  2. Lateral:
     - cartão **O que o proprietário aceita** com o selo **só você vê**: Pedido, Alvo e Mínimo aceito (os dois escondidos
       até "mostrar os dois"), Concessões, Validade; "Editar" abre o formulário do mandato;
     - cartão **Resumo**: Quem negocia (Negociador, com "Assumir"), Comissão deste negócio, Leitura do comprador em duas frases.
- **Sai:** os blocos "Faixa da negociação", "Mandato" (o do contexto), "Próximo movimento" e "Resumo" repetido: a
  informação cabe nos quatro cartões acima.
- **Dados:** os de hoje (`GET /negociacoes/:id`, `/mandato`, `/propostas`; `POST /decisao`, `/propostas`, `/assumir`, `/devolver`). Sem rota nova.
- **Sigilo:** o cartão "O que o proprietário aceita" nunca aparece para o cliente nem em rota pública; para o
  negociador humano, só leitura (D-112). Nada disto muda.
- **Aceite:** o mandato aparece uma vez; quatro cartões; o "Alvo" e o "Mínimo aceito" começam escondidos.

---

## 4. Imóveis

### 4.1 Imóveis · carteira

- **Mockup:** `Imoveis` · **Onde está hoje:** `/imoveis` · `telas/imoveis.ts`
- **Como fica:**
  1. Cabeçalho: "Imóveis" · "3 publicados. 1 rascunho."
  2. Uma fileira: busca "Buscar por nome, bairro ou código" · Todos · Publicados · Rascunhos · Vendidos · **Filtros**
     (quem vê: todos ou só você; tipo; faixa de preço).
  3. Tabela de cinco colunas: **Imóvel** (miniatura, nome, área), **Situação** (selo e "92 de 100" de qualidade),
     **Preço**, **Visitas à ficha · 90 dias**, **Interessados** (contatos, visitas e propostas numa frase).
  4. Clicar abre a ficha do imóvel como página.
- **Sai:** a segunda fileira (Públicos · Privados vai para "Filtros"); as colunas Contatos, Visitas e Propostas
  separadas (viram "Interessados"); o botão "Novo" solto (é o Criar).
- **Dados:** `GET /imoveis`. Sem rota nova.
- **Celular:** lista de duas linhas (nome; "preço · situação").

### 4.2 Ficha do imóvel

- **Mockup:** `Imovel` (Visão geral), `Imovel-interessados`, `Imovel-reservado`, `Imovel-arquivos`
- **Onde está hoje:** `/imoveis/:id` · `telas/ficha-imovel.ts`, `telas/imoveis.ts` (contexto)
- **Hoje:** cerca de treze blocos numa rolagem só, mais quatro no contexto; a qualidade aparece em três lugares e os
  números em dois períodos diferentes.
- **Como fica:** página com Voltar "Imóveis"; título "Casa 4 quartos · Jardim Botânico"; subtítulo "R$ 1.450.000 ·
  320 m² · publicado · todos veem"; ações: "Criar peça" e o menu (Ver na Página, Editar, Mudar a situação, Copiar o
  link, Remover). Forma `principal-lateral`.
  1. Abas:
     - **Visão geral:** cartão **Fotos** (a capa e as demais, com "Ver todas"), cartão **O imóvel** (tipo, quartos,
       suítes, vagas, área, bairro, endereço, em pares), cartão **Descrição** (o texto e "Melhorar com IA").
     - **Interessados:** cartão **Clientes que combinam** (com "Enviar"), cartão **Enviado a** (quem, quando, o que
       fez), cartão **Visitas** (marcadas e feitas), cartão **Negócios** (os ligados a este imóvel).
     - **Reservado** (selo **só você vê**): cartão **Proprietário**, cartão **Autorização de venda** (situação,
       validade, "Registrar" ou "Marcar assinada"), cartão **O que o proprietário aceita** (o mandato, "Definir" ou "Editar").
     - **Arquivos:** as fotos e os documentos em lista, com "Subir", "Descer", "Usar como capa", "Apagar" e "Ordem
       sugerida"; a área de soltar arquivos.
  2. Lateral (igual em todas as abas):
     - cartão **Situação**: o selo (Publicado, Rascunho, Vendido), a chave "Aparece na sua Página" e "Mudar";
     - cartão **Qualidade do anúncio · 92 de 100**: a barra e o que falta, item por item;
     - cartão **Números · 90 dias**: Visitas à ficha, Enviado a, Cliques, Contatos.
- **Sai:** a qualidade repetida em "Dados" e no contexto; os números de 30 dias (fica um período só, 90 dias); o
  proprietário repetido em "Dados" (fica na aba Reservado).
- **Dados:** os de hoje (`GET /imoveis/:id`, `/imoveis/:id/contexto`, `/envios?imovel_id=`). Sem rota nova.
- **Aceite:** quatro abas; qualidade, números e proprietário aparecem uma vez cada.

### 4.3 Novo imóvel

- **Mockup:** `Novo-imovel` · **Onde está hoje:** `/imoveis/novo` · `telas/novo-imovel.ts`
- **Como fica:** página com Voltar "Imóveis"; título "Novo imóvel"; subtítulo "Rascunho salvo há 1 min". Forma `principal-lateral`.
  1. Principal:
     - cartão **Tem o anúncio pronto?** (**N4**): campo "Cole o link do anúncio" e "Preencher"; dica "A IA lê o
       anúncio e preenche o que achar. Você confere tudo antes de publicar. As fotos você envia aqui.";
     - cartão **1 · Fotos**: a área de soltar e as fotos enviadas, com a capa marcada;
     - cartão **2 · O imóvel**: tipo, finalidade, bairro e cidade (dois campos, como hoje; a cidade é obrigatória), endereço, quartos, suítes, vagas, área, título e
       descrição; "Ditar o resto" (campo de texto que a IA transforma em dados);
     - cartão **3 · Preço e quem vê**: "Preço (R$)" e uma fileira **Todos** · **Só você**;
     - cartão **Reservado · opcional** (selo **só você vê**): proprietário e autorização de venda.
  2. Lateral:
     - cartão **Para publicar · 2 de 4**: Fotos, Título e descrição, Bairro, Preço, cada um com feito ou falta; os
       botões "Publicar" (principal) e "Salvar rascunho";
     - cartão **Como fica na sua Página**: a prévia do cartão do imóvel.
- **Sai:** a opção "Só por link" (hoje grava o mesmo que "Só você"; volta quando houver o campo no banco, em issue
  própria); o cartão "A IA" (o aviso de IA indisponível passa a ser um `urbi-banner` só quando ela estiver fora).
- **Dados:** os de hoje; **N4:** `POST /imoveis/ia` passa a aceitar um endereço (plano § 5.4).
- **Aceite:** duas opções de visibilidade; "Para publicar" sempre visível ao lado; o link preenche campos sem publicar nada.

---

## 5. Estúdio

### 5.1 Estúdio e peça

- **Mockup:** `Estudio` · **Onde está hoje:** `/estudio` · `telas/estudio.ts`
- **Hoje:** a peça tem sete blocos e muitos botões; não havia desenho de computador.
- **Como fica:** cabeçalho "Estúdio" · "2 peças esperam você. 5 publicadas este mês."; forma `lista-foco`.
  1. Esquerda: uma fileira Todas · Esperam você · Agendadas · Publicadas; a lista de peças (miniatura, título,
     situação e quando).
  2. Direita, a peça escolhida, em **três cartões**:
     - **Arte**: a imagem (ou as imagens do carrossel), "Abrir no Canva" e o menu (Trocar as fotos, Enviar outra
       arte, Baixar, Usar outra ferramenta);
     - **Legenda**: o texto editável, "Reescrever" e "Salvar";
     - **Publicação**: quando (Agora · Agendar, com data e hora), os avisos discretos (sem CRECI, sem autorização:
       aviso com atalho, nunca bloqueio) e o botão "Aprovar e agendar" (principal); o menu (Publiquei por fora,
       Voltar a rascunho, Copiar o link, Remover).
- **Sai:** os números soltos do topo (vão para o subtítulo); os alternadores de ferramenta à vista (vão para o menu
  da Arte); "Ver/Esconder descrição e fotos".
- **Dados:** os de hoje (`GET /estudio/pecas`, `PATCH /estudio/pecas/:id`, `POST …/aprovar`, `…/agendar`, `…/publicar`). Sem rota nova.
- **Celular:** a lista; tocar abre a peça como página.
- **Aceite:** três cartões na peça; uma ação principal; o Instagram desconectado vira aviso com atalho para Ajustes.

### 5.2 Nova peça

- **Mockup:** `Nova-peca` · **Onde está hoje:** `/estudio?criar=post` · `telas/estudio.ts`
- **Como fica:** no lugar da peça, à direita, o cartão **Nova peça**: "Sobre o quê" (um imóvel da carteira ou um
  tema livre), "Formato" (Post · Carrossel · Story), "O que destacar" (texto curto) e "Preparar a peça" (principal).
  A lista fica à esquerda.
- **Dados:** `POST /estudio/pedido`. Sem rota nova.

---

## 6. Página (configurar a Página pública)

- **Mockup:** `Pagina-conteudo`, `Pagina-aparencia`, `Pagina-numeros`, `Pagina-endereco`
- **Onde está hoje:** `/pagina` · `telas/pagina.ts`, `telas/previa-pagina.ts`, `telas/escolha-tema.ts`
- **Hoje:** cerca de nove blocos; o nome e a frase do corretor são editados em três lugares.
- **Como fica:** cabeçalho "Página" · "No ar. Atualizada há 2 dias."; ações: "Abrir a Página" e o menu (Copiar o
  link, Tirar do ar). Forma `meio`: à esquerda as abas, à direita a **prévia fixa** (Celular · Computador).
  - **Conteúdo:** cartão **Quem é você** (nome, frase e foto, com o atalho "Editar em Ajustes › Seu perfil") e cartão
    **O que aparece**: um bloco por linha (Apresentação, Imóveis em destaque, Todos os imóveis, Sobre mim, Bairros
    que atendo, Formulário de contato, Cartão do corretor, Atendente do site), cada um com a chave de ligar, as setas
    de ordem e o lápis. Rodapé: "Refazer os textos com IA".
  - **Aparência:** cartão **Modelo** (os modelos como cartões de escolha) e cartão **Sua marca** (logo e cores, com o
    atalho para Ajustes › Seu perfil).
  - **Números:** uma fileira 7 dias · 30 dias · 90 dias; três números (Visitas, Contatos, Cliques no WhatsApp);
    cartão **Mapa de horários** (**N2**: dias da semana nas linhas, seis faixas de três horas nas colunas, das 6h às 24h, mais escuro onde há mais
    visitas, e a frase "Suas visitas se concentram em terça e quinta, das 19h às 22h."); cartão **De onde vêm**.
  - **Endereço:** cartão **Endereço da Página** (o endereço, "Copiar" e o código QR) e cartão **No ar** (a chave
    "Página no ar" e "Atualizar agora").
- **Sai:** a edição do nome em três lugares (fica em Ajustes › Seu perfil, e a Página só mostra); "Perguntar ao
  Assistente" como botão; o CSS próprio de `escolha-tema.ts` na parte autenticada (os modelos viram cartões de
  escolha; a prévia continua sendo a página pública de verdade, que é Miami e tem CSS próprio por ser pública).
- **Dados:** os de hoje (`GET /pagina`, `/pagina/previa`, `PUT /pagina`, `POST /pagina/publicar`). **N2:** rota nova
  de leitura `GET /pagina/horarios?dias=` (plano § 5.2).
- **Celular:** as abas; a prévia vira o botão "Ver a prévia" no topo.
- **Aceite:** quatro abas; a prévia não some ao trocar de aba; nome e frase editados num lugar só.

---

## 7. Ajustes

### 7.1 Ajustes (menu) e Seu perfil

- **Mockup:** `Ajustes` · **Onde está hoje:** `/ajustes` · `telas/ajustes.ts`, `telas/conta.ts`, `telas/marca.ts`
- **Como fica:** cabeçalho "Ajustes" · "Tudo certo. 1 item pede atenção."; forma `menu-foco`.
  1. Esquerda: o menu (`urbi-nav`) em quatro grupos, cada item com o estado ao lado:
     - **Você:** Seu perfil · Horário de atendimento · Privacidade
     - **Agentes:** Agentes · Negociador · Equipe
     - **Conexões:** WhatsApp · Instagram e Canva
     - **Regras:** Avisos · Funil e abordagens
  2. Direita, a seção. **Seu perfil:** cartão **Você** (foto, nome, WhatsApp, e-mail, CRECI com a palavra
     "opcional"), cartão **Sua marca** (logo, cores, tom de voz), cartão **Referências** e "Salvar".
- **Sai:** o cartão "Situação" (o estado está ao lado de cada item); o cartão de ajuda com "Perguntar ao Assistente".
- **Dados:** os de hoje. Sem rota nova.
- **Celular:** o menu; tocar abre a seção como página, com Voltar "Ajustes".

### 7.2 Agentes

- **Mockup:** `Ajustes-agentes` e `Ajustes-agente` · **Onde está hoje:** `/ajustes?aba=agentes` · `telas/agentes.ts`
- **Hoje:** cerca de onze blocos numa rolagem.
- **Como fica:**
  1. Três números: "Lidas hoje", "Resolvidas sem você", "Passadas a você".
  2. Cinco cartões, um por agente (Porteiro, Mensageiro, Negociador, Meu agente, Atendente do site): ícone, uma frase
     do que faz, a chave de ligar e "Abrir".
  3. `Ajustes-agente`: o agente aberto, com Voltar "Agentes" e abas **O que faz** (o que faz, o que pode ver, onde
     nunca entra) · **Permissões** (verbo por verbo: "pergunta antes" ou "faz sozinho"; os que nunca se delegam
     aparecem travados) · **Histórico** (o que fez, com data) · e, só onde existe, **Ajustes** (Atendente: saudação e
     perguntas, "Testar") ou **Conectar** (Meu agente: endereço e como ativar).
- **Sai:** "Conexão dos agentes" e "O que cada um faz sozinho" como blocos soltos (viram as abas do agente).
- **Dados:** `GET /agentes`, `GET /agentes/:modelo/historico`, `PATCH /agentes/:modelo`. Sem rota nova.
- **Aceite:** a tela de Agentes cabe sem rolar no computador; o que não se delega (fluxo § 5) continua travado.

### 7.3 Demais seções

| Seção | Mockup | Como fica | Arquivo hoje |
|---|---|---|---|
| Negociador | `Ajustes-negociador` | A chave "Ligado" no topo e abas **Quando entra** · **Estilo e regras** · **Instruções e objeções** · **Testar** (eram oito blocos numerados numa rolagem) | `telas/negociador-ajustes.ts` |
| Equipe | `Ajustes-equipe` | Cartão **Quem negocia por você** (Negociador é o padrão) e, se a instância permite, cartão **Negociador humano (opcional)** com "Convidar" | `telas/negociador-ajustes.ts` |
| WhatsApp | `Ajustes-whatsapp` | Cartão **Situação** ("Ainda não conectado. Chega em breve.") e cartão **Botão na Página** (a chave que já existe, com os cliques dos últimos 30 dias). A chave desabilitada "Mensageiro responde no WhatsApp" sai da tela até o WhatsApp pelo app chegar (nenhum ajuste sem uso aparece) | `telas/conexoes.ts` |
| Instagram e Canva | `Ajustes-instagram` | Um cartão por conexão, com a situação e uma ação (Conectar, Reconectar, Desconectar) | `telas/conexoes.ts` |
| Avisos | `Ajustes-avisos` | Cartão **Regras prontas · 4 de 5 ligadas**: as cinco regras que o app já tem (`comum/automacao.ts`: Cliente novo, Sem resposta, Visita marcada, Proposta que vence, Pós-venda), uma linha por regra, com o número de dias ou horas e a chave. Nenhuma regra nova; só o nome "Lead novo" passa a "Cliente novo" | `telas/regras-prontas.ts` |
| Funil e abordagens | `Ajustes-funil` | Abas **Compra** · **Venda e captação** · **Abordagens** | `telas/funil-ajustes.ts`, `telas/playbook.ts` |
| Horário de atendimento | `Ajustes-horario` | Um cartão com dois campos (cliente parado, validade da seleção) e "Salvar". O lembrete de visita fica só em Avisos, na regra "Visita marcada" | `telas/conta.ts` |
| Privacidade | `Ajustes-privacidade` | Cartão **Consentimento dos clientes** e cartão **Exportar os seus contatos** | `telas/ajustes.ts` |

Nenhuma destas seções ganha rota nova.

---

## 8. Janelas e criação rápida

| Janela | Mockup | Como fica |
|---|---|---|
| **Assistente** | `Assistente` | `urbi-janela` à direita, título "Assistente", que não bloqueia a tela. De cima para baixo: o selo "Sobre: Ana Ribeiro" (o assunto vem da tela aberta), a conversa, três perguntas sugeridas quando a conversa está vazia, o cartão "Vou fazer isto" com o botão que diz a ação ("Criar a tarefa") e "Cancelar" quando ele propõe uma ação, o "Tirar" ao lado do selo de assunto, e o campo de escrever (com microfone) no rodapé. No celular vira folha de baixo |
| **Buscar** | `Buscar` | `urbi-janela` no centro, título "Buscar": o campo e os resultados em três grupos (Clientes, Imóveis, Negociações), cada linha com nome e apoio. A tecla `/` abre; Enter abre o primeiro |
| **Criar** | `Criar` | O menu do botão Criar aberto, com as seis opções |
| **Nova tarefa** | `Nova-tarefa` | `urbi-modal` curto: "O que fazer", uma fileira Hoje · Amanhã · Escolher a data, "Cliente (opcional)", "Cancelar" e "Salvar tarefa" |
| **Nova visita** | `Nova-visita` | `urbi-modal`: Cliente, Imóvel (opcional), Dia, Hora, Local (opcional), "Cancelar" e "Marcar visita" (os campos de hoje) |

- **Dados:** Assistente `POST /assistente/perguntar`; Buscar `GET /busca?q=`; tarefa e visita `POST /atividades`. Sem rota nova.
- **Sai:** o painel do Assistente como coluna (`direitaAssistente` em `moldura.ts`); o formulário "Buscar" de um campo só.

---

## 9. Conversas (futuro)

- **Mockup:** `Conversas` · **Onde está hoje:** `/conversas`, congelada · `telas/conversas.ts`
- **Como fica:** desenhada para quando o WhatsApp chegar, e marcada **futuro**: não entra em nenhuma issue de
  implementação desta rodada. Forma `lista-foco`: à esquerda, uma fileira (Todas · Minha vez · Com o Mensageiro · Não
  lidas) e a lista de conversas; à direita, o nome e quem atende, as mensagens e o campo de escrever com uma fileira
  de anexos (Imóvel, Seleção, Visita, Proposta).

---

## 10. Estados

| Mockup | O que mostra |
|---|---|
| `Estado-carregando` | Clientes com o cabeçalho e as abas já na tela e `urbi-loading` "Carregando clientes…" no lugar da tabela |
| `Estado-vazio` | Clientes sem nenhum cliente: `urbi-estado-vazio` "Seus clientes aparecem aqui" · "Cadastre o primeiro ou traga a sua planilha." e os botões "Novo cliente" e "Importar clientes" |
| `Estado-erro` | Clientes com `urbi-banner erro` "Não foi possível carregar os clientes agora." e "Tentar de novo" |

---

## 11. O que não muda

- **Página pública, Seleção, Portal do Cliente e Atendente:** seguem a rodada 4 e o padrão Miami. Fora do contrato de UI.
- **Corretores** (equipe da plataforma): a tela continua como está.
- **Empreendimentos:** continuam congelados.
- **Mandato** (formulário): continua como janela; só é aberto de dois lugares (Negócio e aba Reservado do imóvel).
