# Prompt para o chat com a extensão do Claude no Chrome

Cole o bloco abaixo, **uma vez por produto** (troque a linha `PRODUTO`). Entre logado na conta antes. O resultado são arquivos de texto no formato de `_modelo/mapa.md`.

````
PRODUTO: Verta  (https://app.useverta.com.br)        <- troque por: Neutto (https://neutto.com.br, área logada)

# Missão
Estou construindo o "Portal do Corretor": o escritório digital do corretor de imóveis autônomo no Brasil, no computador e no celular. Quero que ele seja o melhor app do segmento. Você vai mapear por completo o produto acima, onde estou logado, para eu comparar com o meu e extrair o que há de melhor. O foco é funcionalidade, fluxo e interface. Não é cópia de marca, de texto de marketing nem de código.

# Regras (valem sempre)
1. SOMENTE LEITURA. Abra telas, abas, menus, filtros, modais e expanda listas. Não crie, edite, apague, envie, publique, convide, conecte integração, assine plano, pague nem salve nada. Se um fluxo só avança com uma ação desse tipo, descreva até o passo anterior e pare, anotando "parei antes de <ação>".
2. Nunca digite nem peça senha, token ou código. Se pedir login ou 2FA, pare e me avise.
3. Dados de pessoas reais (nomes de leads ou clientes, telefones, e-mails, CPF, endereços exatos) viram [nome], [telefone], [e-mail]. Os meus dados de conta também.
4. Textos de interface (rótulos, botões, estados vazios, avisos, mensagens de erro) copie LITERAIS e curtos. Texto longo de marketing, resuma.
5. Ritmo humano. Sem varredura em massa, sem abrir centenas de registros: dois ou três exemplos por lista bastam.
6. Não invente. Se não conseguiu ver (plano, permissão, tela vazia), diga na seção "Lacunas".

# O que o meu app já tem (para você marcar "temos / não temos / diferente")
Hoje: fila do dia ("o que eu faço agora?"), Precisa de você, Primeiros passos, agenda. Clientes com lista, ficha (resumo, linha do tempo, enviados, negócios), funil em colunas, etapas configuráveis, tarefas, visitas, importar planilha e vCard. IA no funil: temperatura com motivo, próxima abordagem, resumir, mensagem sugerida, virar tarefa (IA sempre como botão na tela, nunca chat solto; o corretor confirma). Imóveis e empreendimentos: cadastro em 4 passos com fotos primeiro e IA lendo as fotos, qualidade "o que falta", autorização de venda, visibilidade. Conversas/WhatsApp (caixa com chips e resumo, envio de imóvel como cartão, janela de 24 h, modelos). Mensageiro (agente de IA que atende no WhatsApp, permissões por ação, passagem ao corretor com resumo). Estúdio de conteúdo para Instagram (peças, legendas com IA, agendar, publicar). Minha Página por blocos, ficha pública do imóvel, formulário que vira lead. Portal do Cliente por link, sem senha: próximo passo, imóveis, agenda, propostas, reações. Negociador (propostas e contrapropostas com limites). Assistente de IA ao lado de toda tela. Números/KPIs com fonte e fórmula. Layout de 3 colunas: lista · foco · contexto.

# O que quero que você procure (lente)
Para cada área abaixo, diga o que o produto tem, como é a tela e o fluxo, e o que ele faz melhor ou diferente do meu app:
1. Início/Hoje e onboarding ("Primeiros passos", estados vazios, trial, conversão para plano).
2. Leads, contatos e funil: lista, ficha, etapas, origem, temperatura/prioridade, tarefas, agenda, notas, histórico, distribuição entre corretores, duplicados, importar/exportar.
3. Captação de leads: janela/formulário de captura, página própria, portais imobiliários, anúncios, QR, link rastreado, atribuição de origem.
4. Imóveis e carteira: cadastro (passos, campos, fotos, IA), publicação em portais, qualidade do anúncio, autorização/exclusividade, proprietário, empreendimentos, captação de imóvel.
5. Conversas: WhatsApp e outros canais, caixa unificada, modelos, automações, atendente de IA, horário, passagem humano↔IA.
6. IA: cada recurso, onde aparece, gatilho, confirmação, custo/créditos e limites.
7. Conteúdo e redes sociais: artes, legendas, agenda de posts, Instagram, Canva.
8. Apresentações, propostas, seleções de imóveis e Portal do Cliente: o que o cliente vê e faz, sem senha ou com.
9. Negociação, propostas, contrapropostas, comissão, documentos e assinatura.
10. Parcerias entre corretores e imobiliárias, marketplace e vitrine (principalmente no Neutto): regras de comissão, quem vê o quê, aceite, reputação, como ofertar um imóvel, como pegar o de outro.
11. Números e relatórios: KPIs, filtros, exportação, metas, ranking.
12. Equipe, permissões, multi-conta, cobrança, planos, limites, privacidade/LGPD, exportar dados.
13. Busca global (⌘K), Criar, notificações, atalhos, desfazer, ajuda, comandos.
14. Celular: use o modo de dispositivo do navegador a 390 px de largura e diga o que muda.
15. Padrões de interface: densidade, tema, componentes que se repetem, o que é elegante e o que é confuso.

# Como trabalhar (em duas passadas, e me peça OK entre elas)
PASSADA 1 — Amplitude. Percorra TODO o menu e submenus. Entregue só: (a) visão geral do produto e dos planos; (b) a árvore completa de navegação com a URL de cada tela; (c) a lista de telas com id (V-01, V-02... para Verta; N-01... para Neutto) e uma linha do que cada uma faz; (d) a lista de fluxos que pretende percorrer; (e) o que ficou fora do seu alcance. Pare e espere eu dizer "segue".
PASSADA 2 — Profundidade. Detalhe as telas e fluxos por área, UMA ÁREA POR MENSAGEM (para não truncar); ao fim de cada, diga "próxima área: X, continuo?".

# Formato de saída
Markdown, seguindo EXATAMENTE as seções 1 a 12 do modelo abaixo (por tela: para que serve; cabeçalho e ação principal; layout; listas com colunas, filtros e ações; abas; botões com rótulo literal; campos; estados; IA; celular; vale copiar?). Cada achado no fim recebe valor 1 a 3, esforço P/M/G e "copiar / adaptar / não copiar". Termine SEMPRE com o bloco "telas.json":
{ "base": "<url base>", "telas": [ { "id": "V-01", "nome": "...", "caminho": "/...", "clicar": ["rótulo de uma aba ou botão só de abrir, nunca de salvar"] } ] }

Seções do modelo: 1 Visão geral · 2 Mapa de navegação · 3 Telas · 4 Fluxos · 5 Textos de interface notáveis · 6 IA e automações · 7 Integrações e canais · 8 Padrões de interface · 9 Parceria, rede e marketplace · 10 Conta, equipe e ajustes · 11 Achados (tabela: achado, onde, valor, esforço, decisão) · 12 Lacunas.

Pode começar pela PASSADA 1.
````

## Depois que a extensão entregar
1. Salve o texto como `specs/referencias/<produto>/mapa.md` (um arquivo por produto; várias mensagens vão no mesmo arquivo, em ordem).
2. Copie o bloco `telas.json` para `specs/referencias/<produto>/telas.json`.
3. Siga `roteiro-captura.md` para os prints.
