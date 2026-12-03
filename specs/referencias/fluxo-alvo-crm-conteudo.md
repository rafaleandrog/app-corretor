# Fluxo-alvo: CRM + criador de conteúdo com IA para o corretor

> **Rascunho de análise (IA), 02/12/2026, para o dono revisar.** Base: 19 prints do Verta (conta em teste, quase sem dados) enviados pelo dono. O Neutto ainda não foi mapeado. **Não é spec**: onde divergir da spec ou do código, vale a spec; nada aqui muda o Estado da Arte (só PR que o dono mergeia).
> Legenda: **[V]** visto nos prints do Verta · **[T]** o app já tem ou já está na spec · **[P]** proposta desta análise (decisão do dono) · **[fora]** fora do destino atual (fases 3 a 7).
> Item do Estado da Arte que avança: 2 (Hoje), 3 (Clientes e funil), 4 (IA do funil), 5 (Imóveis), 8 (Estúdio), 9 (Página), 10 (Portal), 13 (Números). Itens de Proprietários, Condomínios, Lançamentos e Mercado são **[fora]**.

## 1. A tese em uma frase
O corretor ganha dinheiro quando **mais gente certa o procura, ele responde rápido e acompanha cada pessoa até a escritura**. O app tem que fazer cinco coisas em ordem, sem o corretor montar nada: **Captar → Responder → Qualificar → Apresentar e visitar → Negociar e fechar**, e depois **Reativar e pedir indicação**. O conteúdo (Instagram, site, blog) e a IA existem para alimentar a captação e encurtar cada passo.

## 2. Fluxograma geral

```mermaid
flowchart TD
  subgraph CAPTAR["1 · CAPTAR"]
    C1["Minha Página / site do corretor"]
    C2["Janela de captura + link rastreado (UTM)"]
    C3["Atendente IA no site"]
    C4["Instagram: peças e link na bio"]
    C5["Portais imobiliários"]
    C6["WhatsApp"]
    C7["Cadastro manual / importação"]
    C8["Conteúdo para o Google: blog, bairros"]
  end
  C1 & C2 & C3 & C4 & C5 & C6 & C7 --> L
  C8 --> C1
  L["LEAD entra com: origem, imóvel visto, consentimento LGPD, hora"] --> D{"Duplicado?"}
  D -- sim --> M["Junta na ficha existente e avisa"]
  D -- não --> N["Novo lead na fila do HOJE"]
  M --> N
  N --> R["2 · RESPONDER: cronômetro do primeiro contato + mensagem sugerida pela IA"]
  R --> Q["3 · QUALIFICAR: perguntas (bairro, faixa, prazo, financia?), temperatura com motivo"]
  Q --> E{"Temperatura"}
  E -- quente --> V["4 · APRESENTAR: seleção ou apresentação por link + visita"]
  E -- morno --> NU["Nutrir: próxima abordagem, tarefa com prazo"]
  E -- frio --> RE["Reativar depois: lista de reativação"]
  NU --> Q
  V --> VI["Visita marcada (A confirmar → Confirmada) → Visitou + retorno"]
  VI --> P["5 · NEGOCIAR: proposta, contraproposta, aceite do corretor"]
  P --> F["Documentação → Fechado (ganho)"]
  P --> X["Perdido (com motivo)"]
  F --> PV["6 · PÓS-VENDA: pedir indicação e depoimento, aniversário, recompra"]
  PV --> C8
  X --> RE
  RE --> Q
  IA(("IA em cada passo: proposta, corretor confirma"))
  IA -.-> R & Q & V & P & PV
```

## 3. Estados do lead e regras de passagem

| De → Para | Gatilho | Regra | Automação ao entrar |
|---|---|---|---|
| (entrada) → **Novo** | formulário, atendente, portal, WhatsApp, manual | origem e imóvel de interesse gravados; consentimento LGPD registrado (cadastro manual fica "sem data de autorização" **[V]**) | tarefa "Responder em X min"; aparece no Hoje; push |
| Novo → **Em contato** | 1ª mensagem ou ligação registrada | fecha o cronômetro de primeiro contato (KPI) | sugere perguntas de qualificação |
| Em contato → **Qualificado** | bairro + faixa + prazo preenchidos (pelo atendente IA ou pelo corretor) | campos obrigatórios mínimos | temperatura calculada com motivo |
| Qualificado → **Visita** | pedido do cliente ou do corretor | pedido pelo site entra "A confirmar"; só vale depois do corretor confirmar **[V]** | evento na agenda, lembrete ao cliente, tarefa "retorno da visita" |
| Visita → **Proposta** | "Abrir negócio" a partir do lead e do imóvel **[V]** | proposta é privada: nunca vai ao site nem ao relatório do proprietário **[V]** | lista "o que falta" da etapa; tarefa "Levar a proposta ao proprietário" hoje **[V]** |
| Proposta → **Aceite** → **Documentação** → **Fechado** | corretor muda a etapa | aceite final é sempre do corretor (regra do app); cada etapa tem checklist | site só mostra Reservado, Vendido ou Alugado, quando o corretor confirma **[V]** |
| qualquer → **Perdido** | corretor | motivo obrigatório | entra na lista de reativação com data |
| **Sem resposta** por N dias | rotina | N configurável | vira "esfriando" no Hoje; mensagem sugerida |

## 4. Módulos: o que cada um tem e as regras

### 4.1 Hoje (início)
- **[V]** Saudação com data, frase de estado ("Nada urgente por agora"), seletor 7/30/90 dias, quatro números (Leads novos, Visitas no site, Captações, Tempo de primeiro contato), gráfico de leads por dia, "Para agora" e "Hoje", "Copiar o link do site", "Divulgar no Instagram", "Primeiros passos 3/5", site no ar com atalho "Ver o site".
- **Regras:** (1) a fila "Para agora" é a mesma lista de tarefas, visitas, respostas pendentes e propostas que vencem, ordenada por urgência; um botão principal por item. (2) Número sem dado mostra "—", nunca zero enganoso (princípio 5 do app). (3) Estado vazio mostra gráfico "fantasma" de exemplo marcado **EXEMPLO** e 1 a 2 ações. **[T]** boa parte já existe (item 2 do EdA).

### 4.2 Leads (Clientes)
- **[V]** Lista com colunas Contato, Etapa, Origem, "Chegou"; linha de exemplo marcada "Exemplo"; vazio com 3 ações: Cadastrar um contato, Criar uma janela de captura, Ligar um portal. Novo lead: nome, telefone/WhatsApp (com DDD), e-mail, "imóvel de interesse (opcional)", cartão-prévia à direita, `Ctrl+Enter` salva, aviso LGPD.
- **Regras:** nome + (telefone ou e-mail) obrigatórios; duplicado por telefone/e-mail; origem sempre gravada; ficha com linha do tempo única (mensagens, visitas, propostas, o que viu no site); filtros por etapa, origem, temperatura; ações em lote; importar e exportar. **[T]** (item 3 do EdA). **[P]** mostrar na ficha "o que a pessoa viu no site" (imóveis, páginas) quando houver rastreio.

### 4.3 Negócios (proposta até a escritura)
- **[V]** Quadro de colunas Proposta · Aceite · Documentação, cartão com imóvel e comprador, chips ("Proposta vence amanhã", "Sinal recebido"); "Abrir negócio": venda ou locação, comprador (escolher lead ou cliente novo), imóvel, valor, válida até, forma de pagamento; ao abrir nasce a lista "o que falta" e uma tarefa.
- **Regras:** tudo privado; checklist por etapa e por tipo (venda/locação); validade da proposta gera alerta; fechamento atualiza o status público do imóvel (Reservado/Vendido/Alugado) só com confirmação. **[T]** Negociações (P15) e Negociador existem; **[P]** checklist por etapa e chips de vencimento.

### 4.4 Agenda e visitas
- **[V]** "Horários de visita": liga ou desliga "Aceitar visitas marcadas pelo site"; horários por dia da semana com vários intervalos, "Copiar para os outros dias"; o site só mostra horários livres; todo pedido chega "A confirmar".
- **Regras:** visita confirmada bloqueia o horário; cliente recebe lembrete e botão de remarcar (Portal); pós-visita gera tarefa de retorno. **[T]** agenda e visitas existem; **[P]** marcação de visita pela página pública com horários livres e confirmação.

### 4.5 Tarefas
- **[V]** Painel "Nova tarefa": título (Enter cria), status, prioridade, prazo, responsável, etiquetas, "Ligada a" (lead, imóvel, proprietário), descrição com ditado por voz; grupos por dia; tarefas com prazo também aparecem na Agenda.
- **Regras:** toda tarefa pode ter vínculo; tarefas automáticas nascem de eventos (lead novo, visita, proposta); a IA só sugere, o corretor ativa com um clique. **[T]** existe; **[P]** ditado por voz e vínculo com imóvel.

### 4.6 Apresentações e seleções
- **[V]** Nova apresentação por 4 caminhos: Apresentar um imóvel (8 a 10 slides), Comparar imóveis (2 a 3), Apresentar um bairro, Em branco. "Dados do Mercado" (IBGE e OpenStreetMap) com opções ligáveis (bairro em números, caminhabilidade, perfil de moradia; preço do m² e mapa de setores desligados por padrão). Link privado por cliente, "você vê quando ele abre"; slides ligados ao cadastro: mudou o imóvel, muda a apresentação; o link mostra só o que o site mostraria (sem endereço completo e sem notas).
- **Regras:** nunca expor dado privado; aviso de visualização vira evento na ficha do lead e tarefa de retorno. **[T]** seleções e Portal do Cliente cobrem parte; **[P]** modo "apresentação em tela cheia" e comparação lado a lado; **[fora]** dados de mercado por bairro (IBGE) e o módulo Mercado.

### 4.7 Imóveis: cadastro
- **[V]** "Cadastrar imóvel": cole o link de um anúncio (ou áudio e fotos) e a IA preenche; passos laterais (O essencial, Fotos, Valores, Localização, Descrição, Mais detalhes, Só você vê); finalidade, área, tipo, quartos, suítes, banheiros, vagas; título automático editável; prévia "Como fica no site"; "Para publicar: 1 de 4 prontos" (título, preço ou "Consulte", bairro e cidade, 1 foto, descrição recomendada); opções Destaque e "Pedir contato antes de mostrar"; rascunho salva sozinho; Salvar e sair / Publicar no site.
- **Regras:** campos "Só você vê" (proprietário, notas, comissão) nunca saem; checklist do que falta para publicar; um cadastro alimenta site, apresentação, atendente, Instagram, Portal. **[T]** 4 passos, fotos primeiro, IA lê fotos, qualidade "o que falta". **[P]** **preencher por link de anúncio, áudio e ditado** (novo) e prévia ao vivo.

### 4.8 Atendente IA do site (widget)
- **[V]** Liga/desliga; abas Identidade, Conhecimento, Fontes, Aparência, Conversas. Identidade: nome, tom, mensagem de abertura, até 4 sugestões de primeira pergunta, "o que perguntar para qualificar" (bairros, faixa de preço...), prévia do widget e "Testar" (não conta no limite nem vira lead). Fontes: liga e desliga o que ele pode ler (imóveis publicados, base de conhecimento, perfil do corretor, bairros e mercado, condomínios), cada uma com "**Nunca entra:** ..." explícito. Conhecimento: perguntas e respostas e textos escritos pelo corretor; "Sugerir pelas conversas" mostra perguntas sem resposta. Conversas: filtros Todas, Pediu visita, Deixou contato, Foi ao WhatsApp, Só dúvidas, Sem resposta; resumo do mês. Frase-chave: "Só lê, nunca muda nada."
- **Regras:** só responde com o que o corretor liberou; nunca inventa preço, desconto nem disponibilidade; qualifica uma pergunta por vez; ao captar contato cria lead com origem "Atendente" e resumo da conversa; passa ao corretor com resumo; aviso "assistente virtual, pode errar"; limite de uso visível. **[T]** o Mensageiro (WhatsApp) tem a mesma lógica, mas o **widget no site é novo [P]**; é o maior candidato a "alavanca de conversão" desta análise.

### 4.9 Captação (de lead e de imóvel)
- **[V]** "Criar uma janela de captura", "Ligar um portal", item de menu Captação (imóveis de proprietários).
- **Regras:** toda janela e todo link tem origem e UTM; lead de portal entra com o anúncio de origem; atribuição aparece em Números. **[T]** formulário da Página e link rastreado; **[P]** janela de captura (pop-up ou botão flutuante) e QR; **[fora]** integração com portais (depende de contas e parceiros).

### 4.10 Conteúdo
- **[V]** "Conteúdo do site" com abas Blog, Bairros, Escritórios, Imprensa, Depoimentos; "Escrever com a Verta IA"; rascunho só no painel, vai ao site ao publicar; Mídia; "Seu site no Google"; Instagram.
- **Regras:** a IA escreve a partir de dados reais do corretor (bairros que atende, imóveis), nunca inventa fato; cada texto vira página pública com SEO; cada post de Instagram aponta para uma página ou imóvel com link rastreado; aprovação manual antes de publicar. **[T]** Estúdio e Instagram existem (item 8). **[P]** textos para o Google (blog e bairros) a partir da Página, com "Escrever com IA"; **[fora]** biblioteca de Mídia própria.

### 4.11 Analytics e Números
- **[V]** Visitantes por período, imóveis vistos, cliques no WhatsApp, leads pelo site, imóveis mais vistos, "de onde vieram" (acesso direto, campanhas por UTM), páginas mais vistas, aparelhos; textos de ajuda ("Para ver cada anúncio separado, use links com utm_source...").
- **Regras:** cada KPI com fonte, período e fórmula; vazio é frase; funil de conversão ponta a ponta (visita ao site → lead → contato → visita → proposta → fechado) por origem. **[T]** Números existem; **[P]** **visitas e cliques no WhatsApp da Página** (hoje "—"), funil por origem.

### 4.12 Assistente (Verta IA)
- **[V]** Conversa sobre os dados da conta ("de onde cada número veio"), limite diário visível ("0 de 300 hoje"), Artefatos, Memória, atalhos ("Cadastrar um imóvel", "Escrever um post", "Monte um relatório do mês"), aviso "Nada muda sem o seu clique", áudio e anexos.
- **Regras:** responde só do que o corretor tem acesso; ação só com confirmação; cita a origem do número. **[T]** Assistente existe; **[P]** relatório do mês e memória de preferências.

### 4.13 Onboarding, trial e plano
- **[V]** Primeiros passos 3/5, estados vazios com exemplo, contagem "faltam 10 dias" e "Assinar o plano" no rodapé, bônus "Você ganhou mais 7 dias de teste". **Regras:** cada passo leva à tela certa; tudo liberado no teste. **[T]** Primeiros passos existe; trial e planos são da plataforma.

## 5. Regras de harmonia (valem para tudo)
1. **Uma fonte da verdade:** o imóvel e o lead são cadastrados uma vez; site, apresentação, atendente, posts, Portal e relatórios leem dali. Mudou o imóvel, mudou tudo **[V]**.
2. **Toda entrada vira lead** com origem, imóvel de interesse, consentimento e hora; duplicado se junta.
3. **IA propõe, o corretor confirma.** Nenhuma ação sai sem clique **[V: "Nada muda sem o seu clique"]**. IA como botão no lugar certo.
4. **Público × privado:** cada fonte da IA e cada página pública lista o que **nunca** entra (endereço exato, proprietário, notas, proposta, piso e alvo do negociador) **[V]**.
5. **Um evento, uma consequência:** abrir negócio, pedir visita, lead novo e visualização de apresentação geram tarefa e linha do tempo sozinhos.
6. **Tempo de resposta é o KPI rei:** o cronômetro do primeiro contato aparece no Hoje e nos Números.
7. **Estado vazio ensina:** exemplo marcado "EXEMPLO", 1 a 3 ações, nunca tela em branco **[V]**.
8. **Custo e limite da IA visíveis** ("0 de 300 hoje") **[V]**; ausência de dado é frase, não zero.
9. **Menos é mais:** o Verta tem 18 itens no menu; o nosso princípio é 7. Tudo acima entra **dentro** de telas existentes (abas e menu "mais"), não como itens novos.

## 6. Onde isso cabe nas telas do app (sem item novo de menu)

| Capacidade | Tela do app | Situação |
|---|---|---|
| Atendente IA no site | Ajustes › Mensageiro (aba "Site") + Página | **[P]** novo |
| Janela de captura e QR | Página › Captação | **[P]** novo |
| Visitas pelo site com horários livres | Agenda (Hoje/Clientes) + Página | **[P]** novo |
| Apresentação por link com aviso de abertura | Imóveis/Clientes › "Enviar" (seleção) | **[T]** parcial |
| Preencher imóvel por link, áudio, ditado | Imóveis › Novo | **[P]** novo |
| Textos para o Google (blog e bairros) | Estúdio (aba "Site") | **[P]** novo |
| Funil por origem, visitas e cliques da Página | Números | **[P]** completa item 13 |
| Checklist por etapa de negócio e vencimento | Clientes › Negociações | **[P]** |
| Lista de reativação e pedir indicação | Hoje / Clientes | **[P]** |

## 7. Perguntas ao dono
1. O **Atendente IA no site** entra no destino (fases 1 e 2) ou fica para depois do WhatsApp (bloqueado pela plataforma)? É a alavanca de captação que não depende da Meta.
2. **Marcação de visita pela página pública** com confirmação do corretor: entra?
3. **Textos para o Google (blog e bairros) com IA** no Estúdio: entra, ou só Instagram por ora?
4. **Dados de mercado por bairro (IBGE)** nas apresentações: fica **[fora]**, certo?
5. Pós-venda, **pedir indicação e depoimento**: entra como automação simples na fase 2?
6. Confirmo a leitura de que **tudo vai dentro das telas atuais** (sem aumentar o menu de 7)?

## 8. Limites desta análise
- A conta do Verta estava em teste e **quase vazia**: não vi lista com dados, ficha de lead, funil populado, Captação, Proprietários, Condomínios, Lançamentos, Mercado, editor de apresentação, widget público nem celular. Seguem como lacuna.
- Regras de plano, limites e preço não apareceram.
- O Neutto (Marketplace de parcerias e comissão) não foi analisado.
