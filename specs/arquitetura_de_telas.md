# Arquitetura de telas: o que falta do Estado da Arte e como separar os assuntos

> Proposta de 14/12/2026, para o dono aprovar. **Nada aqui está implementado.** Avança o Estado da Arte
> § 4 (estrutura) e § 5 (as telas, uma a uma); fecha as lacunas de § 5, § 6 e § 12 que a auditoria achou.
> Fontes: o código na `main` (0.1.78, com o visual Miami), `.claude/estado-da-arte/estado-da-arte.md` e os
> exemplos que o dono trouxe em `specs/referencias/` (Verta, Neutto e o site fabianoculler.com.br).

## 1. Onde o app está

O app já cumpre quase todo o Estado da Arte. A coluna "Situação (0.1.67)" do § 12 está velha: M1
(LGPD e vazios com exemplo), M3 (cinco regras que ligam e desligam), M7 (temas, busca, botão de
WhatsApp, medição) e a tela Agentes de M8 **já estão feitos**.

| Item | Situação real | O que falta |
|---|---|---|
| M1 Captar e cadastrar | feito | — |
| M2 Funil e ficha | feito no código | conferência no celular |
| M3 Hoje e regras | feito | — |
| M4 Imóveis | parcial | visibilidade "oculto"; descrição escrita sozinha a partir das fotos (hoje só depois de salvar, por "Melhorar com IA") |
| M5 Seleção e Portal | feito | aviso ao corretor quando o cliente **abre** o portal (hoje só o clique no link rastreado vai à linha do tempo, sem notificação) |
| M6 Estúdio e Instagram | parcial | só o dono: credenciais da Meta (#30) |
| M7 Página | feito | — |
| M8 Agentes | parcial | permissão por ação editável (hoje só "enviar contraproposta" do Negociador); custo à vista (hoje "—"); ligar e desligar em todos os modelos; teste ponta a ponta do Meu agente (#302, do dono) |
| M9 Resultados | parcial | um teste que confira os números do Hoje contra a semente |

Lacunas menores de § 5: **Primeiros passos** não se dispensa (só some quando tudo está feito); o
**Criar** não tem "Nova tarefa"; etiquetas "novo/destaque" e preço "de/por" nos cartões são Onda 2
(o preço anterior já é gravado).

## 2. O problema de separação

Com o visual Miami, várias telas juntaram assuntos diferentes numa vista só:

1. **Hoje** virou um painel de 6 cartões: comissão, resultados, agenda, fila, "Precisa de você" (que
   carrega também Primeiros passos, aviso de CRECI e gerador de demonstração) e Dica (que carrega a
   medição da Página). Os quatro números estão partidos entre dois cartões e a fórmula só aparece ao
   passar o mouse.
2. **Ficha do cliente:** a aba Negócios junta negócios, agenda e tarefas, seleções e negociações; a
   coluna da direita junta edição do negócio, perfil de busca, portal e privacidade.
3. **Ficha do imóvel:** 10 blocos empilhados no meio; "o que falta" aparece duas vezes; o mandato de
   negociação aparece no imóvel.
4. **Estúdio:** a coluna esquerda junta conexão, criar e lista de pedidos; a direita, semana,
   biblioteca, créditos e CRECI.
5. **Página:** a direita junta o bloco, a aparência, a medição, a publicação e o Assistente; Publicar
   fica à esquerda e Tirar do ar no menu "mais" da direita.
6. **Ajustes:** "Funil e abordagens" junta etapas, regras de automação e roteiros; "Agentes" é um
   produto inteiro (até 8 cartões por agente) dentro de uma seção; "Conta e marca" junta perfil, conta
   e marca.

## 3. A regra proposta: três níveis, um assunto por vista

- **Menu (6 itens, decisão do dono):** a pergunta do corretor. Hoje · Clientes · Imóveis · Estúdio ·
  Página · Ajustes. Nada novo no menu.
- **Abas (2 a 5 por tela):** cada aba responde **uma** pergunta. O endereço guarda a aba (`?aba=`),
  como já é feito hoje.
- **Seções dentro da aba:** blocos do mesmo assunto. A coluna da direita mostra **só o que é do item
  aberto**; aviso geral (CRECI, conta de demonstração) vira faixa fina no topo, nunca um cartão.
- Uma ação principal por vista; o resto no menu "mais".

## 4. As telas, uma a uma

Referência em cada linha: **[V]** Verta, **[N]** Neutto, **[F]** fabianoculler, **[T]** já temos.

### Hoje — abas Agora · Agenda · Resultados
| Aba | Pergunta | O que mostra |
|---|---|---|
| **Agora** (padrão) | o que faço agora? | "Precisa de você" (só o que os agentes pararam para perguntar) · Fila do dia · agenda de hoje (curta) · uma linha de Dica do Assistente |
| **Agenda** | o que vem pela frente? | visitas e tarefas dos próximos 14 dias **[T]** **[N: Negócios › Agenda]** |
| **Resultados** | estou convertendo? | os quatro números **juntos**, com fonte, período e fórmula visíveis · origem dos leads · comissão em jogo **[N: VGV, comissões em jogo]** · Sua página (30 dias) · "Ver relatório completo" (a tela Números) |

**Primeiros passos** vira uma faixa no topo, só em conta nova, com "Dispensar"; o gerador de
demonstração mora nela **[V: Início]**.

### Clientes — visões Lista · Funil · Negociações (como hoje)
- **Funil** ganha o filtro **Encerrados** (ganhos e perdidos) **[N: Negócios › Encerrados]**.
- **Ficha do cliente**, abas: **Resumo** (próximo passo, temperatura com motivo, cadastro, perfil de
  busca) · **Linha do tempo** · **Conversa** · **Negócios** (negócio, comissão prevista e a negociação)
  · **Agenda** (visitas e tarefas, separadas de Negócios) · **Enviados** (seleções e portal).
- Coluna da direita: só o cartão do cliente, o link do portal e "Resumir com IA". Privacidade e
  exportação vão para o "mais" da ficha.

### Imóveis — Carteira e a ficha em abas
- **Carteira:** tabela com chips Públicos · Ocultos · Privados (o "oculto" é lacuna de M4).
- **Ficha do imóvel**, abas: **Anúncio** (fotos, dados, descrição) · **Documentos** (autorização de
  venda, arquivos) · **Interessados** (clientes que combinam, enviados a, visitas, negócios) ·
  **Desempenho** (últimos 30 dias). **[V: cadastrar imóvel]** **[F: ficha com migalha de pão]**
- Coluna da direita: **Qualidade do anúncio** como único lugar do "o que falta", e Quem vê. O
  mandato sai do imóvel e fica só no negócio.

### Estúdio — abas Criar · Peças · Calendário
**[N: Estúdio › Modelos · Marca · Agenda · Acervo]**
| Aba | O que mostra |
|---|---|
| **Criar** (padrão) | escolher o imóvel, a peça com a marca, texto com IA, prévia, aprovar, baixar |
| **Peças** | os pedidos e a biblioteca, com chips por etapa |
| **Calendário** | a semana: agendadas e publicadas no Instagram |

O estado do Instagram vira faixa no topo (conectado, ou "conectar" com atalho para Ajustes ›
Conexões). Créditos ficam no "mais". A marca continua em Ajustes (o Estado da Arte diz que ela
alimenta Página e Estúdio), com atalho "Editar marca".

### Página — abas Conteúdo · Aparência · Resultados
| Aba | O que mostra |
|---|---|
| **Conteúdo** (padrão) | os blocos (escolher, ordenar, mostrar, ocultar), o bloco aberto e "Refazer com IA" |
| **Aparência** | os 4 temas e a cor **[F]** |
| **Resultados** | visitas, cliques no WhatsApp e formulários em 30 dias **[N: taxa de conversão do site]** |

Prévia celular e computador ao centro em todas as abas. **Uma barra de publicação no topo** com o
endereço, o estado, Publicar e Tirar do ar juntos. Atalho para o Atendente do site (que mora em
Ajustes › Agentes, decisão do dono).

### Ajustes — quatro grupos no menu da esquerda
**[N: menu com grupos nomeados; Minha conta com abas]**
| Grupo | Itens |
|---|---|
| **Minha conta** | Perfil e conta · Marca · Horário de atendimento · Privacidade |
| **Agentes** | Atendente do site · Negociador · Meu agente · Mensageiro (em breve) |
| **Funil e automação** | Etapas · Regras prontas · Abordagens |
| **Conexões** | Instagram · WhatsApp (em breve) |

Cada **agente** abre a sua página com as mesmas abas **[V: Atendente com Identidade, Conhecimento,
Fontes, Aparência, Conversas]**: **O que faz** (função, liga e desliga, saudação) · **O que pode ver**
(contexto liberado e "Nunca entra") · **Permissões** (pergunta antes ou faz sozinho, ação por ação;
limite e custo) · **Histórico** (conversas e passagens ao corretor) · **Testar**.

## 5. Ordem sugerida de PRs (depois da aprovação)

1. **Referências visuais** (PNG e `.layout.json` de cada tela nova), num PR só de `specs/layout/`.
2. **Hoje em abas** (tela mais cheia; sem mudança de banco).
3. **Ajustes em grupos** e a página de cada agente em abas, com as permissões por ação editáveis e o
   ligar e desligar em todos (lacunas de M8; mexe no banco, sobe `versao`).
4. **Ficha do cliente** e **ficha do imóvel** em abas, com o "oculto" (lacuna de M4; mexe no banco).
5. **Estúdio** e **Página** em abas.
6. Lacunas pequenas: "Nova tarefa" no Criar, aviso de abertura do portal, teste do Hoje contra a semente.

Fora destes PRs: Instagram (#30) e ativação do Meu agente (#302), que dependem do dono; etiquetas e
"de/por" (Onda 2).

## 6. Perguntas ao dono

1. Aprova a regra de três níveis e as abas propostas para cada tela (§ 4)?
2. A tela **Números** vira a aba Resultados do Hoje (com o relatório completo dentro), ou continua tela à
   parte a um toque?
3. Os agentes ficam em **Ajustes › Agentes** (decisão de 03/12) ou sobem para um item próprio do menu,
   já que viraram o diferencial do app? (Sobe o menu para 7.)
4. As referências visuais de cada tela nova: aprova que a sessão as desenhe e você confere depois da
   release (como no arco do MVP), ou quer vê-las antes?
