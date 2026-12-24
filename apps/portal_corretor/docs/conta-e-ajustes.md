---
titulo: Conta e ajustes
descricao: A tela de Ajustes (Seu perfil, Agentes, WhatsApp, Instagram e Canva, Equipe, Avisos, Funil e abordagens, Horário de atendimento, Privacidade) — seus dados de corretor, a conta, a marca e as regras de atendimento.
---

# Conta e ajustes

**Ajustes** é a última tela do menu. Ela segue o desenho das outras telas, em duas colunas: as seções à
esquerda e, à direita, o conteúdo com a ajuda embaixo (no celular, uma coluna só, numa rolagem). O que
segue descreve cada parte. No topo do menu de Ajustes, um cartão **Situação** resume o que está
valendo: Página (no ar · N imóveis), WhatsApp e Agentes (N ligados · N decisões esperam você).

- **à esquerda**, as seções, cada uma com uma linha do que está valendo (por exemplo, "Instagram
  conectado" em Instagram e Canva ou "1 ligado · 2 em breve" em Agentes);
- **à direita**, o conteúdo da seção escolhida. Em **Seu perfil**, os campos ficam na própria tela,
  com **Salvar perfil e conta** e **Salvar marca**; em Horário de atendimento, o bloco tem o botão de
  lápis para editar;
- **embaixo do conteúdo**, uma ajuda curta da seção e o botão **Perguntar ao Assistente**. Em Seu perfil,
  aparece ali também o aviso do CRECI, quando ele falta; no Negociador, o simulador e os números do mês.

| Seção | O que tem |
|---|---|
| **Seu perfil** (antes Conta e marca) | Seu perfil (nome profissional, WhatsApp, e-mail, **CRECI (opcional)** e regiões que atende; "Sem CRECI você usa tudo normalmente. Ele só aparece na sua Página se você preencher."), os dados da conta e a marca (logo, sua foto, cores, estilo, assinatura e tom de voz) |
| **Agentes** | Os agentes de IA da conta (Negociador, Meu agente, Atendente do site e Mensageiro): o que cada um vê e faz, as permissões, o limite diário do Negociador, o uso e o histórico — ver [Agentes](agentes.md) |
| **Agentes › Meu agente** | O passo a passo para ligar o seu Claude ou ChatGPT ao app (endereço do servidor, pedido de ativação à equipe, o que ele pode e não pode) — ver [Conectar seu agente](conectar-seu-agente.md) |
| **Agentes › Mensageiro** | Ainda nada para configurar: o Mensageiro chega com a conexão do WhatsApp |
| **Agentes › Negociador** | Quando entra (quatro momentos), quem negocia por padrão (o Negociador IA ou uma pessoa, com **Convidar negociador**, só o e-mail, e os convites), estilo, regras fixas, suas instruções e respostas a objeções; à direita, **Testar** e os números do mês — ver [Ajustes do Negociador](negociacao.md#ajustes-do-negociador) e [Negociador humano](negociacao.md#negociador-humano) |
| **WhatsApp** | Aviso de que o WhatsApp pelo app ainda depende da plataforma (o botão da sua Página abre o seu WhatsApp normal); o seu número, o botão na Página (ligado ou não), os **cliques no botão de WhatsApp da sua Página** nos últimos 30 dias e "Conversas no app: Indisponível". Duas chaves: **Mostrar o botão do WhatsApp na Página** (funciona) e **Mensageiro responde no WhatsApp** (desabilitada, com o motivo). Não há botão para conectar |
| **Instagram e Canva** | O Instagram (com **Testar publicação** e o aviso da renovação de 60 dias) e o Canva, que é só o atalho **Abrir o Canva**: a arte é feita lá e trazida de volta ao Estúdio, sem conexão — ver [Instagram](conexoes.md) |
| **Equipe** | "Quem negocia por você": o Negociador (padrão em todo negócio; o aceite final é sempre seu) e, só onde a instalação permite mais de uma pessoa por conta, o **Negociador humano (opcional)** com **Convidar negociador** — ver [Negociador humano](negociacao.md#negociador-humano) |
| **Avisos** | As cinco regras prontas do app, cada uma com liga e desliga: **Lead novo**, **Sem resposta**, **Visita marcada**, **Proposta que vence** e **Pós-venda** (desligada por padrão) — ver [Regras prontas](funil.md#regras-prontas). Por onde o aviso chega (celular, e-mail) é preferência da plataforma e não fica no app |
| **Funil e abordagens** | Etapas de cada funil e a abordagem por etapa e temperatura — ver [Funil](funil.md) |
| **Horário de atendimento** | As regras de atendimento, abaixo |
| **Privacidade** | O consentimento dos clientes (que fica na ficha de cada um) e **Exportar contatos** |

A seção aberta fica no endereço (`/ajustes?aba=conexoes`, por exemplo): dá para guardar ou mandar o
link direto, e recarregar a tela volta à mesma seção. Os endereços antigos continuam abrindo:

- `/conta` abre Seu perfil (antes Conta e marca);
- `/ajustes/marca` e `?aba=marca` também abrem Seu perfil, porque a Marca agora fica nessa seção;
- `/ajustes/conexoes` e `/ajustes/funil` abrem as seções deles;
- Negociador e Mensageiro saíram do menu (versão 0.1.71) e abrem pela tela Agentes, mas
  `/ajustes?aba=negociador`, `/ajustes/negociador` e `/ajustes?aba=mensageiro` continuam abrindo. Abertos,
  o menu marca **Agentes** e o topo tem **← Agentes**.

## Seu perfil › Perfil

Os campos ficam na tela; **Salvar perfil e conta** grava o seu perfil e, se mudou, a conta. Um erro
de preenchimento aparece logo acima do botão, com os campos como você deixou.

- **Nome profissional**: o nome com que os clientes te conhecem. Ele aparece no topo da seleção e do
  portal do cliente e é o nome sugerido da sua página (quando a página tem nome próprio, vale o da
  página). Sem ele, vale o seu nome de usuário da plataforma.
- **Regiões que atende**: texto livre, por exemplo "Lago Sul, Sudoeste, Jardim Botânico".
- A **foto** do perfil fica em **Sua marca**, logo abaixo.

**Administrador do app numa conta que não é de demonstração:** o seu perfil de corretor não é gravado
(os campos ficam desligados, com o aviso). Para avaliar o app sem deixar dados na conta de um corretor
real, use uma conta de demonstração (nome terminado em "(demo)"). Os dados da conta continuam editáveis.

- **CRECI** (opcional): é aqui que você cadastra. O formato usual é `UF-número-F` (pessoa física)
  ou `-J` (pessoa jurídica), por exemplo `DF-12345-F`. Pode digitar em minúsculas: o app passa
  para maiúsculas e tira os espaços das pontas. Se você digitar a palavra "CRECI" antes do número
  (`CRECI: DF-12345-F`), ela é tirada ao salvar, porque o app já a escreve onde o CRECI aparece. Se o CRECI estiver fora desse formato, ele é salvo
  assim mesmo e o app avisa para você conferir; só recusa o que passa de 20 caracteres. Com o CRECI
  cadastrado, ele aparece no rodapé das artes (pela descrição do Estúdio), na legenda das peças, na
  sua página, nas seleções e no portal do cliente.
- **Sem CRECI nada fica travado.** Onde ele faria falta (o Início, a peça do Estúdio, o editor da
  página e "o que falta" na ficha do imóvel), aparece só o aviso discreto *"Adicione seu CRECI ao
  perfil para que ele apareça nos anúncios"*, com o atalho **Ajustes › Seu perfil** (na peça do Estúdio, só o lembrete), e também na coluna da direita desta seção. O CRECI jurídico da
  conta também vale: com ele, o aviso some.
- **WhatsApp** com DDD, por exemplo `(61) 99999-9999` (o zero antes do DDD pode ficar).
  Sem o `+` do país, o app entende que é um número do Brasil e exige DDD e 8 ou 9 dígitos.
- Não há verificação nem selo do CRECI: o app não mostra "verificado" nem "não verificado".

## Seu perfil › Conta

- **Nome da conta**: o nome com que você trabalha; nas próximas versões aparece na sua página e
  para os seus clientes.
- **Tipo**: corretor autônomo, imobiliária ou incorporadora.
- **CPF ou CNPJ** e **CRECI jurídico** (imobiliária): opcionais.

## Trocar de conta

Quem atende mais de uma conta escolhe em qual está no seletor **Conta**, no topo do app. Quem atende
uma conta só não vê seletor; se a equipe da plataforma trocar a sua conta, a troca passa a valer na tela
quando a plataforma recarrega os seus dados de acesso, o que acontece ao navegar de novo para o app (por
exemplo, ao trocar de tela pelo menu) ou ao reabrir a página, e não no instante em que a equipe muda a conta.

Nos dois casos, a tela em que você está abre de novo, do zero, já na conta nova: nada da conta
anterior (lista, ficha aberta, contagens do Funil, rascunho do Novo imóvel, textos da Página, números)
continua na tela. O que estava carregando ou sendo feito na conta anterior termina em silêncio: a
resposta que chega depois da troca é descartada e não aparece na conta nova. Isso vale para todo pedido
do app, em qualquer tela, porque quem descarta é o próprio envio: a resposta ou o erro de um pedido feito
na conta anterior não vira lista, aviso nem alerta na conta nova, mesmo que você já esteja em outra tela. Um diálogo
que ficou aberto durante a troca (como **Nova proposta**) para de sugerir clientes e
imóveis na busca e, confirmado, não envia nada: feche-o e abra de novo na conta nova. As janelas **Buscar**, **Nova
tarefa** e **Nova visita** fecham sozinhas na troca. O que o servidor já
tinha gravado fica gravado, na conta em que foi pedido. A conversa do **Assistente** também é de uma
conta só: ela recomeça vazia na conta nova.

## A marca

A seção **Seu perfil** guarda também a marca da conta, e ela é uma só para tudo o que o cliente vê.
Na tela: **Logo** e **Sua foto** com a prévia e o botão de trocar (salvos ao escolher o arquivo), **Cor
principal** e **Cor de apoio** com a amostra da cor (o seletor de cor do navegador), o **estilo das
artes**, a **assinatura** e o **tom de voz** (Próximo e direto · Sofisticado · Formal), que vai para
os textos que a IA escreve nas peças do Estúdio. **Salvar marca** grava cores, estilo, assinatura e tom.

| Onde | O que da marca aparece |
|---|---|
| [Estúdio](estudio.md#sua-marca) | Tudo: cores, estilo, assinatura, logo e foto, na descrição para o Canva e no logo para anexar; as referências, só na descrição (o cliente nunca as vê) |
| [Página](minha-pagina.md) | A cor principal (topo, botões e destaques) e a sua foto na capa; sem foto, a capa mostra as iniciais |
| [Seleção e Portal do Cliente](selecoes-e-portal.md) | A cor principal e a sua foto, no topo |

Até você salvar a marca, vale o padrão: azul `#0b5394` e cor de apoio amarela, sem foto. A página
não tem mais cor própria. Quem tinha escolhido uma cor para a página antes desta versão (que não
fosse o "Oceano", que já é o azul padrão) e ainda não tinha salvo a marca ganha essa cor como cor
principal da marca; o app faz isso sozinho, ao iniciar, uma vez por conta. Quem já tinha marca
salva fica com a marca. Se a página for refeita antes de esse preenchimento rodar, ela sai no azul
padrão, e o preenchimento não a refaz: ela só ganha a cor quando for refeita de novo, por **Atualizar agora** (Página) ou **Atualizar o que está no ar** (Ajustes › Seu perfil), ou ao salvar a marca.

**Salvar a marca, ou trocar a foto, já atualiza o que está no ar**: a página publicada, as seleções
válidas e os portais dos clientes passam a usar a cor e a foto novas, sem publicar de novo. Se algo
disso não acompanhar, a marca fica salva mesmo assim e a seção **Seu perfil** mostra o alerta "A marca
foi salva, mas a sua página, as seleções ou o portal do cliente ainda mostram a marca anterior",
com o botão **Atualizar o que está no ar**. Ele refaz a página (se estiver publicada), as seleções
e os portais com a marca salva, e também funciona com a página fora do ar. O **Atualizar agora**
da Página refaz só a página, não as seleções nem os portais. O logo vale só nas artes do
Estúdio.

## Horário de atendimento

| Ajuste | Padrão | Para que serve |
|---|---|---|
| Cliente parado depois de | 7 dias | Quando um cliente sem conversa entra na fila de retomada |
| Validade da seleção enviada | 14 dias | Por quanto tempo o link de uma seleção de imóveis vale |
| Lembrete de visita | 24 horas antes | Notificação para você antes de cada visita pendente; 0 desliga (é a regra pronta "Visita marcada" de Ajustes › Avisos: as duas telas mexem no mesmo valor) |

Enquanto você não salvar, valem os padrões.

O prazo de primeiro atendimento (meta de 5 minutos para responder um contato novo) saiu da tela:
volta junto com o WhatsApp, quando houver mensagem para medir. O valor gravado continua guardado.

## Privacidade

- **Consentimento:** cada cliente diz se aceita receber mensagens suas e do atendimento automático.
  Você registra ou revoga isso na ficha dele, no cartão **Privacidade** (aba Dados). A seção tem o
  atalho **Abrir Clientes**.
- **Exportar contatos:** baixa a planilha com os contatos da sua conta, a mesma do botão
  **Exportar os dados** da ficha do cliente (cartão Privacidade). Para tirar um contato da lista, use
  **Remover o cliente** no mesmo cartão: o histórico fica guardado.


Os endereços antigos continuam abrindo: `?aba=conexoes` e `/ajustes/conexoes` (retorno do Instagram) abrem Instagram e Canva; `?aba=negociador` abre o Negociador dentro de Agentes. As regras prontas, que ficavam em Funil e abordagens, agora estão em Avisos.
