# Mapa de referência — Neutto (área logada)

> Mapeado em 03/12/2026 a partir de **13 prints** da conta de teste do dono (plano Corretor em teste, conta quase vazia: 1 imóvel, 1 lead, 1 negócio). Só leitura. Dados de teste e identificação da conta omitidos. **Documento separado do Verta**: a junção e a decisão "entra, sai, fica para depois" vêm depois.
> Legenda: **[V]** visto no print · **[I]** inferência desta análise (não confirmada na tela) · **[?]** não visto. Prefixo dos ids: N. Nada aqui é spec do nosso app.
> Ligação com o Estado da Arte (apenas leitura, sem edição): itens 2 (Hoje), 3 (Clientes e funil), 5 (Imóveis), 8 (Estúdio), 9 (Página), 13 (Números); Portais e Marketplace são **[fora]** hoje.

## 1. Visão geral
- **Posicionamento [V/I]:** CRM + carteira de imóveis + site próprio + divulgação (portais, Estúdio de artes) para o corretor autônomo e a imobiliária; o Marketplace de parcerias é a "cereja", **marcado "Em breve" no menu** (a página pública do produto o descreve como aberto em três cidades; a tela logada não o liberou para esta conta).
- **Planos [V]:** **Corretor R$ 79,90/mês** ("para trabalhar sem limites, no seu site e no seu domínio") e **Imobiliária R$ 299,90/mês** ("para equipes", 3 usuários incluídos, extras quando precisar). **Teste de 14 dias [I]** (12 dias restantes, termina em 15/12/2026), sem cartão ("Nada é cobrado até você assinar"), **volta para o plano Gratuito** ao fim do teste, "sem fidelidade". Tipo de conta "Autônomo".
- **Módulos [V]:** Visão Geral · Operação (Imóveis, Condomínios, Clientes) · Divulgação (Marketplace, Portais, Estúdio) · CRM (Negócios, Leads, Propostas) · Configurações (Meu Site, Métricas) · Minha conta.
- **O que ele faz melhor (primeira impressão):** (1) **tudo em torno de dinheiro**: VGV, VGL, "comissões em jogo" e comissão estimada por cartão; (2) **Estúdio que mostra as artes já preenchidas com o imóvel escolhido**, com kit de marca; (3) **agente de IA externo conectável** (Claude ou ChatGPT) ao CRM; (4) menu enxuto (12 itens contra 18 do Verta).

## 2. Mapa de navegação
```
Cabeçalho (fixo): ☰ recolher menu · breadcrumb · "+ Novo" · chip do site (ponto verde, link) · "Conecte seu agente" · "Novidades" · avatar
Menu lateral
├─ Visão Geral                         /dashboard
├─ OPERAÇÃO
│  ├─ Imóveis                          [?] (a tela de Portais vive em /imoveis/integracoes)
│  ├─ Condomínios                      [?]
│  └─ Clientes                         [?]
├─ DIVULGAÇÃO
│  ├─ Marketplace            [selo "Em breve"]
│  ├─ Portais                          /imoveis/integracoes
│  └─ Estúdio                          /estudio/{agenda, modelos, acervo, marca}
├─ CRM
│  ├─ Negócios                         /negocios  (?view=hoje|encerrados|arquivados; padrão = Funil)
│  ├─ Leads                            /leads
│  └─ Propostas                        /propostas
├─ CONFIGURAÇÕES
│  ├─ Meu Site                         [?]
│  └─ Métricas                         [?]
├─ "Convide seu time — Trabalhe com sua equipe n..." (cartão de convite)
└─ Rodapé: "Teste do Corretor · Até terça, 15/12 · Assinar agora"; avatar → Minha conta (/conta/plano)
Minha conta: Meu perfil | Minha conta · abas Dados · Consumo · Configurações · Membros · Grupos de acesso · Convites · Plano · Cobranças · Lixeira
```
Atalhos globais: **"+ Novo"** (criar), **"Conecte seu agente"**, **"Novidades"** (changelog). Busca global ⌘K **[?] não aparece**; cada lista tem sua busca.

## 3. Telas

### N-01 · Visão Geral, topo (`/dashboard`)
- **Serve para:** panorama da conta e primeiros passos.
- **Layout:** coluna única centralizada, cartões em grade; página rola.
- **Onde começar (2 de 3) [V]:** cartão com **barra em 3 segmentos** e lista expansível: "Cadastre seu primeiro imóvel" ✓, "Coloque seu site no ar" ✓, "Veja tudo no ar" (3); botão **X para dispensar**.
- **Três cartões-resumo [V]:** **Imóveis 1** (legenda: Públicos 1 · Ocultos 0 · Privados 0 · Rascunhos 0) · **Clientes 0** (Pessoa física 0 · Pessoa jurídica 0) · **Negócios 1** (Abertos 1 · Ganhos 0 · Perdidos 0), cada um com barra de proporção.
- **Carteira [V]** ("Volume e composição dos seus imóveis"): **Valor geral de vendas (VGV)** R$ 1.250.000,00 ("soma dos imóveis à venda") e **Valor geral de locação (VGL)** R$ 0,00 ("soma dos imóveis para alugar"); **Por finalidade** (rosca: Venda · Aluguel · Ambos) e **Por tipo** (rosca: Apartamento, Casa, Terreno, Comercial, Galpão, Rural).
- **Estados:** zeros mostrados como "0", não como "—".
- **Celular:** [?]
- **Captura:** `N-01`. **Vale copiar?** *Adaptar:* VGV/VGL, composição da carteira, checklist dispensável.

### N-02 · Visão Geral, parte de baixo (`/dashboard`)
- **Meu site [V]:** subtítulo "Quem visitou o seu site nos últimos 30 dias"; link "Ver todas as métricas"; linha "Seu site" com **URL em subdomínio da plataforma**, botões Copiar e abrir. Cartão **Acessos e visitas**: **Acessos · Visitas únicas · Cliques no WhatsApp · Formulários enviados**, os dois últimos com **"% dos acessos"** (taxa de conversão). Vazio: "Ainda não há acessos neste período. Os números aparecem conforme as pessoas visitam o site. **A contagem do dia é atualizada a cada 15 minutos.**" (caixa tracejada).
- **Negócios [V]:** "Entrada, funil e origem dos leads", link "Ver funil". **Entrada de negócios** (linha por dia, 30 dias); **Por estágio** (barras: Novo, Em atendimento, Finalizado); **Por origem** (rosca com total no centro; legenda **Site · Manual · Grupo Zap · Chaves na Mão · Imovelweb · Ficha**).
- **Atividade [V]:** "Seu ritmo de trabalho na plataforma, dia a dia": **mapa de calor de 12 meses** (estilo GitHub, dias × semanas, legenda "Menos … Mais"), seletor "Últimos 12 meses", "4 atividades nos últimos 12 meses" e gráfico **Intensidade semanal**.
- **Últimas atualizações [V]:** "Últimos imóveis atualizados", link "Ver todos"; linha com miniatura, título, bairro e cidade, **preço** e selo **Pública**.
- **Vale copiar?** *Copiar/adaptar:* taxa de conversão do site (acesso → WhatsApp/formulário) e **frase honesta sobre a atualização de 15 min**; *adaptar:* origem por portal; *avaliar:* mapa de calor de atividade (gamificação do ritmo do corretor).

### N-03 · Minha conta › Plano (`/conta/plano`)
- **Serve para:** dados, equipe, plano e cobrança da conta ("cada conta tem seus imóveis, clientes e site").
- **Cabeçalho [V]:** avatar, nome da conta, selo do tipo ("Autônomo"), alternância **Meu perfil | Minha conta**; abas **Dados · Consumo · Configurações · Membros · Grupos de acesso · Convites · Plano · Cobranças · Lixeira**.
- **Plano [V]:** cartão do plano com selo "Em teste", preço, **faixa azul "12 dias restantes no teste. Termina em 15/12/2026. Depois disso, a conta volta para o Gratuito."**; "Forma de pagamento: Nenhuma — você cadastra o cartão ao assinar".
- **Coluna direita [V]:** "Resumo do seu plano atual" (R$ 79,90/mês), botão **Assinar o plano Corretor**, "Sem fidelidade: cancele quando quiser"; cartão **Imobiliária R$ 299,90/mês "Para equipes"** com "Mudar para Imobiliária", "Assine direto a Imobiliária, sem passar pelo Corretor", lista "Tudo do Corretor, mais: Equipe — Usuários **3 incluídos**".
- **Vale copiar?** Plano e cobrança são **da plataforma** (não do app); registrar só como **referência de negócio** (preço, teste sem cartão, rebaixamento para gratuito). *Atenção:* abas **Consumo** (uso) e **Lixeira** [V] existem na conta.

### N-04 · Portais (`/imoveis/integracoes`)
- **Serve para:** publicar imóveis em portais de anúncio sem cadastrar duas vezes.
- **Texto [V]:** "você conecta a conta uma vez, escolhe quais imóveis anunciar e os anúncios se mantêm em dia — **imóvel fora do ar ou sem a modalidade sai do portal sozinho**. Os interessados chegam como leads no seu funil." Link "Guia".
- **Cartões [V]:** **Grupo Zap** (ZAP Imóveis, Viva Real e OLX; "uma conta do Canal Pro publica nos três portais ao mesmo tempo") · **Chaves na Mão** ("a ativação dos anúncios é feita junto ao Chaves na Mão") · **Imovelweb** (Imovelweb, Wimoveis e Casa Mineira; "cada marca entra com a sua conta") · **Mobg** selo "Em breve" ("Avisamos aqui quando estiver disponível"). Cada ativo tem **Documentação** e **Ativar**.
- **Passos de ativar:** [?] não vistos.
- **Vale copiar?** Entrada de lead por portal já é origem do funil. **[fora]** hoje no nosso destino; ver junção.

### N-05 · Estúdio › Modelos, visual ligado (`/estudio/modelos`)
- **Serve para:** gerar artes e vídeos do imóvel.
- **Abas [V]:** **Agenda · Modelos · Acervo · Marca**; botão **Novo modelo**.
- **Coluna esquerda [V]:** **"Qual imóvel você vai anunciar? Os modelos aparecem já com ele."** Busca por código ou endereço; imóvel selecionado (#1, tipo, preço). **Visual**: interruptor "Todos os modelos da Neutto no visual escolhido"; presets **Sua marca, Calmo, Revista, Noite, Verde forte, Galeria, Polaroide, Terracota, Chumbo** e **"Mais 29 visuais"** (38 no total [I]); **Cores**: "Troque uma cor do visual sem mexer no resto" (Fundo e outras).
- **Grade [V]:** "Modelos para o #1", **27 modelos**, seletor **Estático | Carrossel | Motion**; cada cartão traz **o imóvel real** (foto, título, preço, bairro) no modelo, com nome e adjetivo ("Calmo: claro e elegante", "Revista: foto inteira e elegante", "Polaroide: claro e aconchegante" com selo **NOVIDADE**, "Verde forte: cor forte e ousado").
- **Vale copiar?** *Copiar a ideia central:* **escolher o imóvel primeiro e ver todas as artes já preenchidas**; *adaptar:* presets de visual por trocar só as cores.

### N-06 · Estúdio › Modelos, visual desligado
- **Diferença [V]:** interruptor "Visual: **desligado: cada modelo com as cores dele**"; aparecem **Buscar modelo**, filtros **"De quem"** e **"Jeito"** (listas); as artes voltam às cores originais (claro, verde etc.).

### N-07 · Estúdio › Marca (`/estudio/marca`)
- **Kit de marca [V]:** "As suas cores, letras e logo, configuradas uma vez. Com o kit ligado, tudo que o Estúdio monta (Estático, Carrossel e Motion) sai com a sua marca." Bloco **"Do seu site: até você salvar, a marca é a do seu site e muda junto com ele"** com botão **Puxar do meu site**.
- **Cores [V]:** Cor principal (fundo das artes e dos vídeos), Letra (cor do texto em cima da principal), Destaque (etiquetas, preço e botões), cada uma com seletor e "+".
- **Letras [V]:** Títulos e Textos (lista de fontes; aqui "Instrument Sans"). **Cantos [V]:** Padrão · Retos · Suaves · Redondos (das fotos, etiquetas e botões).
- **Prévia [V]:** "Como a sua marca aparece" (arte ao vivo). Interruptor **"Usar a minha marca em tudo"** (desligado: cada modelo usa as cores dele).
- **Vale copiar?** *Copiar:* kit de marca em 3 cores + fonte + cantos, **puxado do site**, com prévia ao vivo.

### N-08 · Propostas (`/propostas`) e "Conecte seu agente"
- **Propostas [V]:** busca "por nome ou telefone", filtro **Modalidade**; vazio: "**As propostas que os visitantes fazem pelo seu site** aparecem aqui. Ligue **'Aceitar propostas pelo site'** no imóvel para o botão aparecer na ficha dele."
- **Conecte seu agente [V] (popover do cabeçalho):** "**Com o Claude ou o ChatGPT ligado à Neutto, você pede imóveis, negócios e clientes numa conversa.** Cole este endereço como conector no assistente e autorize com sua conta" + endereço de um servidor **MCP** da plataforma, botões **Copiar** e **Conectar agentes**.
- **Vale copiar?** *Estudar com atenção:* **proposta feita pelo visitante no site** (por imóvel, liga e desliga) e **agente externo por MCP**.

### N-09 · Leads (`/leads`)
- **[V]:** busca "por nome ou telefone", filtros **Negócio** e **Origem**, contador "1 lead", botão **Novo lead**. **Colunas:** Nome · Telefone · **Origem** (selo, ex.: Manual) · **Negócio** (etapa, ex.: Novo) · Recebido ("agora mesmo").
- **Leitura [I]:** **todo lead já nasce ligado a um negócio** (a coluna mostra a etapa do negócio).

### N-10 · Negócios › Funil (`/negocios`)
- **Cabeçalho [V]:** título "CRM", **"Conhecer esta tela"** (tour), período **"Este mês"**, **"Editar funil"**, engrenagem, **Novo negócio**.
- **KPIs [V]:** **Total de negócios** (em aberto) · **Ganhos** · **Perdidos** · **Comissões em jogo** (R$, "R$ 0 já ganhos"), cada um clicável (seta).
- **Barra [V]:** busca "por lead", **Filtros**, interruptor **Tela cheia**, alternância **Agenda | Funil | Encerrados | Arquivados**.
- **Colunas padrão [V]:** **Novo · Em atendimento · Finalizado** (só 3), cada uma com **contador e "R$ x em comissões"**; vazio "Nenhum negócio nesta etapa".
- **Cartão [V]** (exemplo, marcado "Exemplo"): avatar e nome, **ícone da origem**, tags **Comprar** e tipo (**Casa**), **faixa de orçamento** ("R$ 810.000 – 990.000"), **comissão estimada em verde** ("R$ 53.400"), resumo da busca ("3 quartos, área gourmet"), "**1 imóvel ofertado**", "Última interação há 1 hora", "Criado há 2 horas".
- **Vale copiar?** *Adaptar:* **comissão em jogo no topo e em cada coluna**, cartão com orçamento, comissão estimada e imóveis ofertados; *avaliar:* funil de 3 etapas por padrão, editável.

### N-11 · Negócios › Encerrados (`?view=encerrados`)
- **[V]:** duas colunas **Ganhos** (verde) e **Perdidos** (vermelho), vazias: "Nenhum negócio ganho/perdido". Motivo de perda: [?].

### N-12 · Negócios › Agenda (`?view=hoje`)
- **[V]:** lista por dia: **Hoje (qua., 2 de dez.) · Amanhã · Depois de amanhã**, cada dia com **"Atalhos"** (lista) e **"+ Agendar"**; vazio "Nada combinado." **A agenda é uma visão do CRM, não um módulo à parte.**

## 4. Fluxos
- **F-01 · Primeiros passos [V]:** cadastrar imóvel → colocar site no ar → "ver tudo no ar" (3 passos, dispensável).
- **F-02 · Lead → negócio [I]:** lead entra (site, portal, manual) → nasce negócio em "Novo" → Em atendimento → Finalizado (Ganho/Perdido em Encerrados).
- **F-03 · Divulgar [V]:** escolher imóvel → escolher visual (ou marca) → escolher modelo (Estático, Carrossel, Motion) → [?] gerar/baixar/agendar (aba Agenda não vista).
- **F-04 · Portal [V parcial]:** Ativar → [?] conectar conta do portal → escolher imóveis → sincronização automática (sai sozinho se sair do ar).
- **F-05 · Proposta pelo site [V parcial]:** ligar "Aceitar propostas pelo site" no imóvel → botão na ficha pública → proposta chega em Propostas.
- **F-06 · Agente externo [V parcial]:** Conecte seu agente → copiar endereço → colar no Claude/ChatGPT → autorizar → pedir dados em conversa.

## 5. Textos de interface notáveis
- "Os modelos aparecem já com ele." (Estúdio) · "Troque uma cor do visual sem mexer no resto." · "Até você salvar, a marca é a do seu site e muda junto com ele."
- "Nada é cobrado até você assinar." · "Sem fidelidade: cancele quando quiser." · "Depois disso, a conta volta para o Gratuito."
- "A contagem do dia é atualizada a cada 15 minutos." · "Nada combinado." · "Nenhum negócio nesta etapa."
- "Imóvel fora do ar ou sem a modalidade sai do portal sozinho." · "Os interessados chegam como leads no seu funil."
- "Com o Claude ou o ChatGPT ligado à Neutto, você pede imóveis, negócios e clientes numa conversa."

## 6. IA e automações
- **IA dentro do app: não aparece nos prints** (nenhum botão de IA nas 12 telas). **[V]** A IA entra **por fora**: o **conector MCP** liga o assistente do usuário aos dados. **[?]** Se o Estúdio usa IA para textos das artes, não foi visto.
- **Automações [V]:** sincronização de portais (anúncio some sozinho), entrada de leads por origem, atualização de métricas a cada 15 min. **[?]** automações de funil, mensagens e tarefas.

## 7. Integrações e canais
- **Portais [V]:** Grupo Zap (ZAP, Viva Real, OLX por Canal Pro), Chaves na Mão, Imovelweb (+ Wimoveis, Casa Mineira); Mobg em breve.
- **Site próprio [V]:** subdomínio da plataforma; domínio próprio no plano Corretor.
- **WhatsApp [V]:** só como **clique no site** (métrica); **sem caixa de conversas nos prints**. **Instagram [?]**: não visto. **MCP [V]** para Claude e ChatGPT.

## 8. Padrões de interface
- Tema escuro, sem cor de acento forte; rótulos curtos; cartões com contorno fino; **estados vazios em caixa tracejada com texto de ajuda**; cartões de exemplo marcados **"Exemplo"**; cabeçalho com **"+ Novo"** global, **chip do site com ponto verde**, **"Novidades"** e avatar.
- Menu com **grupos nomeados** (Operação, Divulgação, CRM, Configurações) e **selo "Em breve"**; **"Conhecer esta tela"** (tour por tela); **"Tela cheia"** no funil; **mapa de calor** de atividade; abas internas em **Minha conta**.

## 9. Parceria, rede e marketplace
- **Marketplace: "Em breve" no menu da conta de teste [V]. Nenhuma tela dele foi vista.** A página pública (print anterior) mostra a oferta com percentual da comissão e valores em R$ dos dois lados, vitrine "se vender, recebe R$ X", até 5 parcerias grátis, abertura por cidade.

## 10. Conta, equipe e ajustes
- **[V]** Conta separada do perfil; abas Dados, Consumo, Configurações, **Membros, Grupos de acesso, Convites**, Plano, Cobranças, **Lixeira**; cartão "Convide seu time" no menu; plano Imobiliária com 3 usuários. **[?]** conteúdo de cada aba, papéis e permissões.

## 11. Achados (leitura de estudo; a decisão é da junção)
| # | Achado | Onde | Valor | Esforço | Leitura |
|---|---|---|---|---|---|
| 1 | **Estúdio: escolher o imóvel e ver as artes já preenchidas**, com presets de visual e kit de marca | N-05 a N-07 | 3 | G | Adaptar (nosso Estúdio parte de peças e Canva; a plataforma não tem imagem por IA) |
| 2 | **Comissões em jogo**, VGV e VGL como números do funil e da carteira | N-01, N-10 | 3 | P | Copiar a ideia |
| 3 | **Agente externo (Claude/ChatGPT) por conector MCP** | N-08 | 3 | M | Estudar: a instância já fala MCP |
| 4 | **Proposta feita pelo visitante no site**, por imóvel, liga e desliga | N-08 | 2 | M | Estudar com o Negociador (cuidado com sigilo) |
| 5 | Conversão do site: acesso → clique no WhatsApp/formulário, com frase honesta de atualização | N-02 | 2 | M | Adaptar; casa com a medição da Página |
| 6 | **Origem do lead por portal** (Zap, Chaves na Mão, Imovelweb) | N-02, N-04, N-09 | 2 | G | Fora hoje; rever na junção |
| 7 | Funil de **3 etapas por padrão**, editável | N-10 | 2 | P | Avaliar; o nosso tem etapas configuráveis |
| 8 | Cartão de negócio com orçamento, comissão estimada e imóveis ofertados | N-10 | 3 | P | Copiar |
| 9 | Agenda como **visão do CRM** (Hoje, Amanhã, Depois) | N-12 | 2 | P | Avaliar |
| 10 | Checklist "Onde começar" dispensável e **tour por tela** | N-01, N-10 | 2 | P | Adaptar |
| 11 | Mapa de calor de atividade do corretor | N-02 | 1 | M | Não prioritário |
| 12 | **Plano Corretor 79,90 / Imobiliária 299,90**, teste sem cartão, volta ao gratuito | N-03 | 2 | — | Só referência de negócio |
| 13 | Menu de 12 itens agrupados, selo "Em breve" | N-01 | 2 | P | Casa com o menu enxuto |

## 12. Lacunas deste mapeamento
Não vistos: **Imóveis** (lista, cadastro, ficha, "Aceitar propostas pelo site"), **Condomínios**, **Clientes** (ficha, pessoa física e jurídica), **Marketplace**, **Meu Site** (editor), **Métricas**, **Estúdio › Agenda e Acervo**, o fluxo de **Ativar portal**, **Editar funil**, **ficha do negócio e do lead**, **"+ Novo"**, **abas da conta** (Dados, Consumo, Membros...), **celular**, qualquer **IA dentro das telas**, WhatsApp e Instagram. Dados de teste e nome da conta foram omitidos. Preços e planos: só o que a tela mostra.
