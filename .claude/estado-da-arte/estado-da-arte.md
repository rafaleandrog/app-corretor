# Estado da Arte — Portal do Corretor (`portal_corretor`)

> Descreve o app como ele deve ser: missão, visão, telas, comandos, agentes, automações, integrações
> e limites. É lido pelas sessões e agentes de IA que trabalham no repositório. Mora em
> `.claude/estado-da-arte/`, fora do pacote do app. **Só muda por PR que o dono mergeia.**
>
> **Versão 2 (03/12/2026).** Reescreve a versão 1 (25/11/2026) com a direção que o dono deu em
> 02 e 03/12/2026, depois de estudar Verta, Neutto e o site de um corretor (fabianoculler.com.br)
> e de medir o que o UrbiVerso (SDK 108, shell 0.57.1) entrega. Material do estudo:
> `specs/referencias/` (leia `DIARIO.md`, `sintese-verta-neutto-nosso.md`, `plataforma-urbiverso.md`,
> `fabianoculler/analise.md`, `meta-instagram-minimo.md`). Situação medida contra o app 0.1.67.
> **Muda em relação à v1:** o destino deixa de ser "tudo da spec nas fases 1 e 2" e passa a ser um
> app **enxuto primeiro, com IA agêntica desde o começo**, que cresce por ondas. O princípio "evolui,
> não substitui" deixa de valer; vale **"enxuto primeiro; nada some do código sem decisão do dono"**.
> Onde a frase é leitura da IA, e não decisão do dono, ela leva **(?)** e está em § Perguntas ao dono.

## 1. Missão, visão e para quem é

**Missão.** Dar ao corretor de imóveis autônomo um escritório digital, no celular e no computador,
que organize o trabalho dele (clientes, imóveis, agenda, conteúdo, página) e use IA e automação para
cuidar do que cansa, de modo que ele **converta mais** clientes em visita, proposta e venda, e isso
possa ser medido.

**Visão de longo prazo.** O corretor conversa com a sua equipe de **agentes de IA** (atendente do
site, mensageiro do WhatsApp, negociador, o seu próprio assistente), cada um com habilidades e
contexto próprios, e o app é o lugar onde ele vê o que os agentes fizeram, aprova o que importa e
acompanha os números. Com o tempo entram WhatsApp, portais imobiliários, proprietários, equipe,
metas e rede de parcerias. Nada disso é pré-requisito do começo.

**Para quem.** O corretor autônomo, que hoje trabalha entre WhatsApp, planilha, Instagram e
portais. O cliente do corretor acompanha o atendimento pelo celular, por link, sem senha. Nenhum
corretor vê nada de outro.

**Como o app se parece.** Bem próximo de Verta e Neutto, que são exemplos funcionando de quem sabe
o que faz: poucos itens de menu, painel inicial com números e primeiros passos, funil em quadro com
poucas etapas, cadastro de imóvel guiado, estados vazios que ensinam, criar e buscar em todo lugar.
O que nos diferencia: fila "o que faço agora", Portal do Cliente por link, Seleções com reação,
Negociador com piso e sigilo, isolamento garantido pelo banco, Assistente que responde pelo manual
do app, e a **interface agêntica**.

## 2. A tese de conversão

O app existe para melhorar, de forma medida, cada passo da jornada do cliente:

| Passo | O que o app faz | Como se mede |
|---|---|---|
| **Captar** | Página própria, ficha pública do imóvel com formulário, link rastreado, importação, cadastro manual; toda entrada grava a **origem** | Leads por origem |
| **Responder** | Aviso imediato, tarefa "responder", Atendente do site, mensagem sugerida | Tempo de primeiro contato |
| **Qualificar** | Funil com temperatura e motivo, próxima abordagem, resumo por IA | Leads por etapa |
| **Apresentar e visitar** | Seleção por link, Portal do Cliente, agenda e visita, lembretes | Visitas marcadas e feitas |
| **Negociar e fechar** | Propostas e rodadas, Negociador, aceite sempre do corretor | Propostas, fechamentos |
| **Pós-venda** | Pedido de indicação e depoimento, rotina de retorno | Indicações |

Regra do funil: o lead tem um **estado único** (novo, em atendimento, visita, proposta, fechado,
perdido) com etapas editáveis, começando com **3 a 5 etapas padrão**.

## 3. Princípios

- **Enxuto primeiro.** Seis itens no menu; o resto em abas, no Criar, no Assistente e em Ajustes.
  Ajuste ou tela sem uso na versão corrente não aparece (spec 2.6, princípios 13 e 14).
- **Só entra no MVP o que a plataforma garante:** capacidade documentada no SDK, padrão já usado no
  app, sem parceiro externo pendente. O resto é spike, onda ou pedido ao shell.
- **Isolamento é inegociável.** Nenhum corretor vê nada de outro; recurso de outra conta responde
  "não encontrado"; o cliente só vê o que recebeu; o teste de isolamento roda em todo PR. Exceções
  só as do `CLAUDE.md` (`vitrine_publica`, D-55; conversa do portal, D-132).
- **IA propõe, o corretor confirma.** Nada de preço, desconto, proposta, reserva ou comissão é
  decidido pela IA; o aceite final é do corretor. IA só por `req.ia.consultar` com JSON Schema; o
  app valida e executa; degrada com mensagem clara quando o slot não está disponível.
- **Cada agente e cada página pública diz o que nunca entra:** fonte liberada explícita e lista de
  "nunca entra" (ponto de recuo, alvo e BATNA do vendedor, dados de outros clientes etc.).
- **Origem e dinheiro sempre à vista:** de onde veio cada lead; comissão prevista por negócio.
- **Automação em regras prontas** que o corretor liga e desliga, não um construtor de fluxos.
- **Determinismo e precisão.** Mesmos dados, mesmos números; KPI só com fonte, período e fórmula;
  ausência é frase, não zero; dinheiro em reais com duas casas, sem perda (D-131).
- **Estado vazio ensina:** exemplo marcado como exemplo e 1 a 3 ações.
- **LGPD no cadastro manual:** aviso discreto no cadastro e consentimento registrado nos leads.
- **CRECI é opcional e nunca bloqueia** (D-93). Negociador não exige CRECI.
- **Contratos da plataforma.** Banco só por `req.dados`, hora marcada por `req.eventos.agendar`,
  UI só com `urbi-*` e tokens no Padrão B, permissão só por `nivelApp`/`rolesApp`, telas chamam o
  app por `chamarApi`. O que o SDK não permite vira **pedido ao shell**, nunca contorno.
- **Referência visual oficial é `specs/layout/`.** Tela nova ou alterada só com PNG e
  `.layout.json` aprovados antes e conferência visual da seção 6 do README de lá.
- **O código e o `schema.json` mandam sobre documentos consultivos;** divergência vira issue.
- **A documentação servida descreve a tela:** `apps/portal_corretor/docs/` no mesmo PR, com `pnpm ajuda`.
- **Congelar não é apagar.** O que sai do menu continua no código, atrás de interruptor, até o dono
  decidir apagar.

## 4. O app em uma página: estrutura

**Menu (6 itens, decisão do dono em 03/12/2026):** Hoje · Clientes · Imóveis · Estúdio · Página ·
Ajustes. Conversas viram aba da ficha do cliente (voltam como item quando o WhatsApp existir);
Números viram parte do Hoje (o relatório completo segue a um toque). Para quem atende várias
contas, "Equipe da plataforma › Corretores" continua à parte.

**Presente em toda tela (Padrão B, spec 11.0):** botão **Criar** no cabeçalho (novo cliente,
imóvel, peça, tarefa, visita, proposta); **Buscar**; **Assistente** no cabeçalho da coluna
esquerda; três colunas de 360 · flexível · 340 (lista, foco e contexto); no celular, uma coluna por
vez. Estados de carregamento, vazio e erro em todas as telas.

**Entrada pública (sem login):** página do corretor, ficha do imóvel, link rastreado, Seleção,
Portal do Cliente por token.

## 5. As telas, uma a uma

### 5.1 Hoje — "o que eu faço agora?"
Fila do dia com uma ação principal por cartão; **Precisa de você** (o que os agentes pararam para
perguntar); **Primeiros passos** dispensável; agenda do dia; Dica do Assistente; e **quatro números
com fonte, período e fórmula** (leads novos, tempo de primeiro contato, visitas marcadas, negócios
em aberto) com a **origem dos leads**. Estado vazio com exemplo. As regras prontas de automação (§
8) aparecem aqui como tarefas e avisos.

### 5.2 Clientes — "quem são e onde estão?"
Lista com busca, chips e funil em quadro (3 a 5 etapas editáveis) como visão da mesma tela. **Ficha:**
resumo (temperatura com motivo, próxima abordagem, resumir com IA), linha do tempo, enviados,
negócios, tarefas, agenda e visitas, **conversa** (aba), **comissão prevista** no negócio
(percentual e valor; campo simples), origem. Cadastro manual com aviso de LGPD; **importação** de
planilha e vCard com detecção de duplicado; exportação. A **Negociação** é aba do negócio:
propostas e rodadas, aceite do corretor (agente Negociador em § 6).

### 5.3 Imóveis — "o que tenho para vender?"
Carteira numa tela. **Novo imóvel** guiado, **fotos primeiro**: a IA lê as fotos e escreve a
descrição; "o que falta" para publicar; autorização de venda com documento; visibilidade (privado,
oculto, público). Etiquetas como "novo" e "destaque" e preço anterior ("de/por") nos cartões
(Onda 2). Empreendimentos congelados no MVP.

### 5.4 Estúdio — "o que eu publico?" (simplificado)
Escolhe o imóvel, vê a peça com a marca do corretor, texto com IA, prévia, aprova e **baixa**
(sempre disponível); **publica agora** e **agenda** no Instagram quando a conta está conectada. A
arte é feita fora do app (Canva IA do corretor ou outra), a partir da descrição que o Estúdio
prepara; o corretor devolve a arte pronta. Sem aprovação por janela. Modelos próprios, kit de
marca e Motion são Onda 2.

### 5.5 Página — "como me acham?" (inclui a landing personalizada)
A **landing page do corretor**, por blocos que ele escolhe, ordena, mostra ou oculta: apresentação,
imóveis em destaque, todos os imóveis, sobre mim, bairros, formulário de contato (vira cliente no
funil, com origem e consentimento), WhatsApp rastreado, Instagram. O corretor **sobe contexto e
informações** (texto, fotos, logo), cadastra os imóveis, escolhe a **cor** e um **tema** entre os
prontos (estilo de capa e cartão). O modelo inicial é o **Miami** (fundo escuro, neon rosa e turquesa,
serifada e mono), o padrão de **toda página pública** do app (`specs/paginas_publicas.md`); outros
modelos vêm depois, e a área autenticada segue o visual da plataforma, e a IA escreve e refaz a página; prévia em celular e computador;
publicar e tirar do ar; endereço próprio dentro da plataforma. Itens essenciais de uma landing de
corretor: capa com nome, foto e cor; destaques; lista com **busca simples e filtros**; ficha com fotos
e "Quero saber mais"; formulário; **botão fixo de WhatsApp**; sobre mim; bairros; cartão do corretor
(CRECI só se houver); rodapé com aviso de privacidade. **Medição:** visitas, cliques no WhatsApp e
formulários nos últimos 30 dias (hoje "—"; spike S2). Não é HTML livre (P-30): o app guarda a
página como **dados** e a renderiza.

### 5.6 Ajustes
**Conta e marca** (a cor e a foto vêm daqui para a Página e o Estúdio); **Conexões** (Instagram;
WhatsApp "em breve"); **Agentes** (§ 6; posição a confirmar, ver § Perguntas); **Funil e
abordagens**; **Horário de atendimento**; **Privacidade**; **Conectar seu agente** (§ 6.4).

### 5.7 Portal do Cliente e Seleções (páginas públicas por token)
O cliente abre pelo celular, sem senha, "Meu atendimento": próximo passo, conversa, imóveis,
agenda (pede remarcar), propostas; reage às Seleções (gostei, não gostei, quero visitar); o
corretor é avisado quando o cliente abre. O cliente vê só o que está em `itens_cliente`.

## 6. Agentes (o diferencial desde o começo)

**O que são.** Interface simples que simula agentes de IA, cada um com **habilidades e contexto
próprios**, personalizados pelo corretor ou já vindos da plataforma, atuando na operação e na
comunicação com clientes, proprietários e outros envolvidos. Mensageiro e Negociador são os
primeiros exemplos, não os únicos. Cada agente tem:
- **Função e habilidades** (o que sabe fazer: responder, qualificar, marcar visita, resumir, negociar);
- **Contexto liberado** (fontes que pode ler: imóveis públicos, perguntas frequentes, bairros) e
  **"Nunca entra"** (o que jamais lê ou diz);
- **Permissão por ação:** *pergunta antes* ou *faz sozinho*, ação por ação;
- **Limites e custo à vista** (por exemplo "0 de 300 respostas hoje");
- **Passagem ao corretor** com resumo, e histórico do que fez (o que aparece em "Precisa de você").

### 6.1 Atendente do site
Responde visitantes na Página e na ficha, com as fontes liberadas pelo corretor, e transforma
conversa em lead. Versão enxuta no MVP **se o spike S1 passar** (o `wh` precisa devolver a resposta
da IA na hora e a conversa só se grava por listener).

### 6.2 Mensageiro
Atende pelo WhatsApp do corretor. **Bloqueado pela plataforma** (P-31 e P-32); no código seguem a
configuração, as permissões e a conversa de teste. Entra quando o SDK permitir.

### 6.3 Negociador (IA e humano)
Já construído: mandato sigiloso por negócio, validações de código (piso, passo, rodadas,
concessões, validade, canal), três níveis de autonomia, aceite final sempre do corretor, negociador
humano opcional que só vê as negociações atribuídas. Recuo, alvo e BATNA nunca chegam a rota
pública, vitrine, evento, exportação ou tela do cliente. No MVP continua acessível dentro do negócio.

### 6.4 Meu agente (Conectar seu agente por MCP)
O corretor liga o Claude ou o ChatGPT dele ao app pelo servidor MCP da instância
(`/mcp/apps/portal_corretor`): **36 ferramentas já declaradas** (contatos, negócios, atividades,
imóveis, empreendimentos, funil, busca, início, números, peças do Estúdio, página, envios,
conversas). O token age como o usuário; o app é segregado por conta (`X-Conta`); rotas arriscadas
são `destrutiva: true`; há token só de leitura. **Limite:** o corretor é usuário externo e **não
emite o próprio token** (só quem tem a alçada "Usuários"); no piloto a **equipe da plataforma emite
o token (ativação assistida)** e o pedido de emissão pelo próprio corretor vai ao shell.

### 6.5 Agentes do corretor (customizados)
O corretor poderá criar agentes seus escolhendo função, contexto liberado, "nunca entra" e permissões,
a partir de modelos da plataforma. Na primeira versão, os agentes são **modelos prontos que ele
liga, desliga e ajusta**; a criação livre é Onda 2.

## 7. Conexões e integrações

| Conexão | Estado | O que falta |
|---|---|---|
| **Instagram** (conta profissional; login do próprio Instagram, sem página do Facebook) | Código pronto: conectar, testar publicação, publicar agora, agendar por `eventos.agendar`, baixar pacote, renovar o acesso de 60 dias por rotina diária | App na Meta em modo de desenvolvimento, `meta_app_id` e `meta_app_secret` nos parâmetros (#30) e contas de piloto como testadoras. Para corretores reais: P-26, verificação da empresa e revisão do app |
| **WhatsApp, DMs e comentários** | Bloqueado: precisa de verificação GET e corpo cru do webhook (P-31, P-32; não constam nos docs do SDK 108, confirmar com a plataforma) | SDK ou decisão do dono (parceiro Meta, D-59) |
| **Portais** (Zap, Viva Real, OLX, Chaves na Mão, Imovelweb) | Fora do MVP | Onda 3 (parceiros e credenciais) |
| **Agente MCP** | Ferramentas prontas | Tela de ajuda, roteiro de ativação e testes ponta a ponta |
| **Canva** | Sem integração por API no MVP | Fase posterior, se houver conta Enterprise e decisão do dono |
| **Agenda externa** | Fora | Fase posterior |

## 8. Automações (regras prontas)

Cinco regras que o corretor liga e desliga, idempotentes, que aparecem no Hoje:
1. Lead novo → tarefa "responder" e aviso.
2. Sem resposta em N dias → lembrete.
3. Visita marcada → lembrete no dia anterior.
4. Proposta que vence → aviso.
5. Negócio ganho → pedir indicação e depoimento.
Base técnica: eventos declarados, `req.eventos.agendar` (disparo futuro único), rotinas diárias
(intervalo mínimo de um dia), notificações. Rotinas existentes: reclassificar contatos, renovar
tokens do Instagram, avisar autorizações vencendo.

## 9. Resultados e medição
Quatro números no Hoje e relatório completo a um toque: leads por origem, tempo de primeiro contato
(registro manual até o WhatsApp), visitas marcadas, negócios por etapa, comissão prevista em jogo.
**Página:** visitas, cliques no WhatsApp e formulários por sinal público (spike S2).

## 10. Segurança e isolamento
Toda tabela `segregada_por_conta: true` e `acesso_externo: "restrito"`; acesso só por rotas
próprias que checam papel (`corretor`, `negociador`, `cliente`, `operacao`, `suporte`) e escopam por
`usuario.id`; soft delete por `PATCH …/remover`; segredos em colunas `segredo`; páginas públicas
com CSS próprio e abuso a cargo do operador da instância; embed em outro site só com `permite_embed`
mais domínio cadastrado pelo admin.

## 11. O que a plataforma garante, e os limites

**Garante (A/B):** páginas e rotas públicas; webhooks `wh` com listener que grava; `req.ia` com
slots (conteudo, fotos, assistente, funil, negociador) e `estadoSlot`; eventos e agendamento único;
rotina diária; notificações; e-mail transacional; `fetch()`; servidor MCP; RLS por conta.
**Limites (C, viram spike ou pedido ao shell):** WhatsApp (P-31, P-32); token do agente emitido pelo
externo; domínio próprio, endereço amigável por imóvel e prévia de rede social (título e OG)
dinâmica por imóvel (o `titulo` da página é fixo e não há docs de OG); geração de imagem por IA
(slot sem API); disparo recorrente com menos de um dia de intervalo; e-mail em massa.

## 12. Escopo: MVP, spikes, ondas e fora

### MVP (só o que tem certeza A ou B)
| # | Item | Pronto quando | Situação (0.1.67) |
|---|---|---|---|
| M1 | **Captar e cadastrar:** Página, ficha com formulário, cadastro manual com LGPD, importação, duplicado, origem | Visitante envia contato e ele aparece no funil com origem e consentimento | feito; falta aviso de LGPD e exemplos nos vazios |
| M2 | **Funil e ficha:** 3 a 5 etapas, ficha, tarefas, agenda, temperatura | Cadastrar, mover, agendar visita e registrar retorno no computador e no celular | parcial |
| M3 | **Hoje e cinco regras prontas** | Cada regra dispara uma vez, aparece no Hoje e pode ser desligada | fila feita; regras como conjunto ligável faltam |
| M4 | **Imóveis** com fotos primeiro e IA | Imóvel com fotos em menos de 3 minutos; só os públicos aparecem fora | parcial (PR #226 aguarda conferência visual) |
| M5 | **Enviar e acompanhar:** Seleção e Portal | Cliente de teste abre, reage, remarca e vê só o que recebeu | feito |
| M6 | **Estúdio e Instagram** simplificados | Peça criada e baixada; publicada numa conta de teste quando conectada | parcial (depende de #30) |
| M7 | **Página/landing personalizável**: blocos, cor, temas (o Miami como modelo inicial das páginas públicas), busca, botão de WhatsApp, medição | Corretor monta e publica em minutos; contato chega ao funil | blocos e IA feitos; temas, busca, botão fixo e medição faltam |
| M8 | **Agentes:** tela Agentes, Negociador, Meu agente por MCP, fonte liberada e "nunca entra" | Corretor de teste, com token da plataforma, pergunta "quem esfriou esta semana?" e o agente respeita a conta | Negociador e ferramentas MCP feitos; tela Agentes e ativação faltam |
| M9 | **Resultados no Hoje** | Números batem com a conferência manual sobre a semente | parcial |

### Spikes (viram MVP só se passarem)
S1 Atendente do site (o `wh` devolve a resposta da IA na hora? custo por conversa e por dia?) ·
S2 Medição da Página por sinal público · S3 token do agente emitido pelo corretor (pedido ao shell)
· S4 renderização própria de arte no Estúdio · S5 campo "Comissão prevista".

### Ondas depois do MVP
- **Onda 2 (após validar com 3 a 5 corretores):** Atendente v2 (aprende com perguntas sem
  resposta); agentes criados pelo corretor; marcação de visita pela Página com horários livres (se
  o dono confirmar); apresentação por link com aviso de abertura; janela de captura e QR; modelos de
  arte e kit de marca; casamento automático de imóvel novo com clientes compatíveis; resumo semanal;
  ditado por voz; etiqueta e "de/por" nos cartões; simulador de financiamento (Price) e imprimir ficha.
- **Onda 3 (depende da plataforma ou de parceiro):** WhatsApp e Mensageiro; portais imobiliários;
  Instagram em contas reais; Empreendimentos e Condomínios; favoritar imóvel; Rede e Marketplace de
  parcerias (exige exceção de isolamento); portal do proprietário; equipe, metas e comissões.
- **Fora:** blog e Google (por ora), dados de mercado por bairro, geração de imagem por IA, mapa
  de calor, planos e cobrança (da plataforma), login, ajuda, temas e branding da instância (da
  plataforma), HTML livre como página (P-30).

### Pedidos ao shell (a registrar em `specs/pedidos_ao_shell.md`)
Emissão de token de agente pelo corretor (externo) · domínio próprio da página · endereço amigável
por imóvel · título e prévia de rede social dinâmicos por página · verificação GET e corpo cru de
webhook (P-31, P-32, se ainda faltam no SDK 108).

### O que sai do menu no MVP (congelar, não apagar)
Conversas (viram aba da ficha), Números (parte do Hoje), Empreendimentos; Mensageiro ligado ao
WhatsApp até o item existir. Negociador permanece, dentro do negócio.

## 13. O que copiar de cada referência
- **Verta:** Atendente de IA com fontes e "nunca entra"; estado vazio com exemplo; limite e custo da
  IA à vista; aviso de LGPD; checklist "o que falta para publicar"; preencher imóvel por link,
  áudio e foto; apresentação por link com aviso de abertura.
- **Neutto:** foco em dinheiro (comissão prevista, VGV); cartão de negócio com orçamento e imóveis
  ofertados; kit de marca puxado do site; Estúdio com modelos; conector de agente MCP; funil de 3
  etapas; taxa de conversão do site.
- **fabianoculler.com.br (vitrine):** busca com filtros no topo, cartões com etiqueta e preço
  anterior, ficha com migalha de pão, favoritar e compartilhar, simulador de financiamento, botão
  fixo de WhatsApp, cartão do corretor.
- **Nossos diferenciais a preservar:** Portal do Cliente, Seleções, Negociador, isolamento, fila do
  dia, Assistente, agentes.

## 14. Perguntas ao dono (abertas)
Nenhuma aberta em 03/12/2026 (as cinco da v2 foram respondidas; ver § 15). Perguntas novas vão à conversa
e, quando a sessão trabalha sozinha, viram issue com o rótulo `depende-do-dono`.

## 15. Respostas do dono

- **25/11/2026 (PREPARAR):** merge automático da rotina para itens pequenos e médios com
  `Autonomia: 2`; um Construtor por dia (6h17) e Merge à 0h17.
- **02/12/2026:** fase 1 no começo, aperfeiçoando com o tempo; Instagram; Atendente IA no site
  entra (versão enxuta); sim ao casamento automático e ao resumo semanal (Onda 2); portais fora do
  começo.
- **03/12/2026:** direção nova, app enxuto que pode perder muita coisa e crescer por ondas; menu de
  6 itens aprovado; **interface agêntica desde o começo** (Mensageiro e Negociador como exemplos);
  spike do Atendente aprovado; campo de comissão aprovado (nome a trocar); Estúdio simplificado;
  portais na Onda 3; o app deve permitir a **criação da landing page** pelo corretor; Estado da Arte
  autorizado a ser reescrito para descrever o app por inteiro.
- **03/12/2026 (rodada final):** visita pela Página: **medir visitas e cliques no MVP; marcar visita
  na Onda 2**. Agentes ficam em Ajustes; campo **"Comissão prevista"**; **3 a 4 temas** na landing;
  Estúdio simplificado; sessões podem mergear tudo no arco (coordenadora ou filha), com trilha
  expressa; telas novas aprovadas pela sessão e conferência visual diferida para o dono depois da
  release; `versao` sobe nos PRs que a exigem; **release e homologação nunca pela sessão**; sem QA
  na instância; compactação autônoma; máximo 3 filhas em paralelo; coordenadora Opus, filhas Opus
  ou Sonnet; trabalhar sem parar até 12:00 UTC (09:00 Brasília) de 03/12/2026. Execução em
  `.claude/estado-da-arte/arco-mvp.md`.
