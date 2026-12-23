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
>
> **Versão 3 (18/12/2026).** Leva ao destino o que o dono validou em 17 e 18/12/2026: o fluxo de negócio
> (`specs/fluxo_de_negocio.md`) e a rodada 4 do mockup (`specs/telas/rodada4/`). Muda: três agentes (Porteiro,
> Mensageiro, Negociador) como usuários de serviço na conta do corretor, rodando na conta de IA dele, aprovação do corretor com delegação
> por verbo, toda taxa com a contagem, menu com **Início**, duas colunas, Página pública e Portal do Cliente no
> padrão Miami. O que ainda não foi fechado pelo dono leva **(por recomendação)** e segue a recomendação do
> fluxo (§ 12) até ele dizer outra coisa. Nada aqui autoriza apagar o que já existe.

## 1. Missão, visão e para quem é

**Missão.** Dar ao corretor de imóveis autônomo um escritório digital, no celular e no computador,
que organize o trabalho dele (clientes, imóveis, agenda, conteúdo, página) e use IA e automação para
cuidar do que cansa, de modo que ele **converta mais** clientes em visita, proposta e venda, e isso
possa ser medido.

**Visão de longo prazo.** O corretor trabalha com uma equipe de **três agentes de IA**: o
**Porteiro** (IA barata, lê tudo o que chega e só classifica), o **Mensageiro** (IA normal, recebe tudo
do Porteiro, decide e age) e o **Negociador** (IA de poder, nos momentos críticos da negociação). Os três
são **usuários de serviço na conta do corretor** e rodam na conta de IA dele, que os liga e paga. Ao lado
deles continuam o **Atendente do site** e o **Meu agente** (o assistente do próprio corretor por MCP). O
app é o lugar onde o corretor vê o que os agentes fizeram, aprova o que importa e acompanha os números. Com o tempo entram WhatsApp, portais imobiliários, proprietários, equipe,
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

**Cada passo se mede pelo funil de seis passos**, com a contagem e o % da passagem anterior: viram seus
anúncios (visitas à Página) → entraram em contato → marcaram visita → visitaram → fizeram proposta →
compraram ("12 → 5 · 41,7%"). As taxas de passagem usam a coorte (negócios criados no período e até onde
chegaram); as somas, o fluxo do período.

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
- **O corretor aprova e pode delegar por verbo.** Cada ação de agente é um verbo (`tipo_acao`); o
  corretor aprova ou delega ao agente, verbo por verbo, e liga ou desliga a delegação quando quiser; o
  que nunca é delegável fica com cadeado. A delegação por verbo não alcança o aceite final do acordo,
  que é sempre do corretor, nem qualquer movimento abaixo do ponto de recuo. Preço, desconto,
  proposta, reserva e comissão só saem da IA dentro do mandato aprovado pelo corretor e das
  validações de código (spec 10.9.7). O Meu agente não aprova por padrão.
- **Duas formas de IA.** A IA de dentro do app (Assistente, Estúdio, Funil e, por recomendação, o
  Atendente do site) roda por `req.ia.consultar` com JSON Schema, e degrada com mensagem clara quando o
  slot não está disponível. A IA dos agentes roda **fora** do `req.ia`: cada agente é usuário de serviço na
  conta do corretor e roda na conta de IA dele; o app confere o JSON Schema na rota que recebe, aplica as mesmas regras e, se o
  agente para, segue pela regra por código.
- **Cada agente e cada página pública diz o que nunca entra:** fonte liberada explícita e lista de
  "nunca entra" (ponto de recuo, alvo e BATNA do vendedor, dados de outros clientes etc.).
- **Origem e dinheiro sempre à vista:** de onde veio cada lead; comissão prevista por negócio.
- **Automação em regras prontas** que o corretor liga e desliga, não um construtor de fluxos.
- **Determinismo e precisão.** Mesmos dados, mesmos números; KPI só com fonte, período e fórmula;
  ausência é frase, não zero; dinheiro em reais com duas casas, sem perda (D-131).
- **Toda taxa com a contagem:** "5,3% · 2 de 38". Sem caso no período, uma frase; **abaixo de 10
  casos, só a fração** ("2 de 6 · poucos casos"); com 10 ou mais, a porcentagem com uma casa e a fração.
  Comparação só com o período anterior do próprio corretor.
- **Estado vazio ensina:** exemplo marcado como exemplo e 1 a 3 ações.
- **LGPD no cadastro manual:** aviso discreto no cadastro e consentimento registrado nos leads.
- **CRECI é opcional e nunca bloqueia** (D-93). Negociador não exige CRECI.
- **Contratos da plataforma.** Banco só por `req.dados`, hora marcada por `req.eventos.agendar`,
  UI só com `urbi-*` e tokens no Padrão B, permissão só por `nivelApp`/`rolesApp`, telas chamam o
  app por `chamarApi`. O que o SDK não permite vira **pedido ao shell**, nunca contorno. A tela
  autenticada usa só o que a UI do UrbiVerso oferece; o que falta vira **pendência visual** registrada.
- **Referência visual oficial é `specs/layout/`.** Tela nova ou alterada só com PNG e
  `.layout.json` aprovados antes e conferência visual da seção 6 do README de lá.
- **O código e o `schema.json` mandam sobre documentos consultivos;** divergência vira issue.
- **A documentação servida descreve a tela:** `apps/portal_corretor/docs/` no mesmo PR, com `pnpm ajuda`.
- **Congelar não é apagar.** O que sai do menu continua no código, atrás de interruptor, até o dono
  decidir apagar.

## 4. O app em uma página: estrutura

**Menu (6 itens):** **Início** · Clientes · Imóveis · Estúdio · Página · Ajustes, no nome do app (barra
da plataforma). "Início" substitui "Hoje" (decisão do dono, 17/12/2026). **Conversas** vira o sétimo
item quando o WhatsApp chegar; até lá é aba da ficha do cliente. Números viram a seção **Conversão**, a
um toque do Início. Para quem atende várias
contas, "Equipe da plataforma › Corretores" continua à parte.

**Presente em toda tela (Padrão B revisto pela rodada 4):** botão **Criar** no cabeçalho da página
(novo cliente, imóvel, peça, tarefa, visita, proposta); **Assistente e Buscar em janela, em qualquer tela**;
**duas colunas em quatro formas; tabelas e o Funil na largura inteira**, no lugar das três de 360 · flexível · 340; no celular, uma coluna. Estados de carregamento, vazio e erro em todas as telas.

**Entrada pública (sem login):** página do corretor, ficha do imóvel, link rastreado, Seleção,
Portal do Cliente por token.

## 5. As telas, uma a uma

### 5.1 Início — "o que eu faço agora?"
Abas **Hoje, Tarefas e agenda e Conversão**, com **tarefa rápida**. Uma lista única **Para você**, que junta as
decisões dos agentes e a fila do dia, com uma ação principal por cartão; cada decisão com a trilha (cliente → Porteiro → Mensageiro ou Negociador → você), o porquê de ter parado e os
botões, e o que os agentes e as regras **fizeram hoje**, com **Desfazer** onde cabe; **Primeiros
passos** dispensável; agenda do dia; **três números do dia**; as **quatro taxas com a contagem** (contato →
venda, anúncio → contato, contato → visita, visita → venda) ficam na aba Conversão; **comissão prevista** em
Hoje; **vendido**, **comissão fechada** e **prevista** na aba Conversão, com a quantidade de negócios. A seção **Conversão** (funil de seis passos, filtros
por período, origem, imóvel, categoria, faixa e temperatura) fica a um toque. Estado vazio com exemplo. As regras prontas de automação (§
8) aparecem aqui como tarefas e avisos.

### 5.2 Clientes — "quem são e onde estão?"
Lista com busca, chips e funil em quadro (3 a 5 etapas editáveis) como visão da mesma tela. No
negócio, uma **barra de 5 etapas**; "Qualificado" e "Documentação" continuam como **etiqueta** e como
**pendência** quando houver, não como etapa. **Novo cliente rápido** no celular (nome, telefone,
interesse, de onde veio, anotação, com o aviso de LGPD). **Ficha:**
resumo (temperatura com motivo, próxima abordagem, resumir com IA), linha do tempo, enviados,
negócios, **imóveis que combinam com o que o cliente procura**, tarefas, agenda e visitas, **conversa** (aba), **comissão prevista** no negócio
(percentual e valor; campo simples), origem. Cadastro manual com aviso de LGPD; **importação** de
planilha e vCard com detecção de duplicado; exportação. A **Negociação** é aba do negócio:
propostas e rodadas, aceite do corretor (agente Negociador em § 6).

### 5.3 Imóveis — "o que tenho para vender?"
Carteira numa tela, com **números por imóvel** (visitas à ficha, contatos, visitas e propostas, com a
taxa e a contagem). **Novo imóvel** guiado, **fotos primeiro**: a IA lê as fotos e escreve a
descrição; "o que falta" para publicar; autorização de venda com documento; quem vê: todos ou só
você ("só por link" volta quando houver o campo no banco). Etiquetas como "novo" e "destaque" e preço anterior ("de/por") nos cartões
(Onda 2). Empreendimentos congelados no MVP.

### 5.4 Estúdio — "o que eu publico?" (simplificado)
Escolhe o imóvel, vê a peça com a marca do corretor, texto com IA, prévia, aprova e **baixa**
(sempre disponível); **publica agora** e **agenda** no Instagram quando a conta está conectada. A
arte é feita fora do app (Canva IA do corretor ou outra), a partir da descrição que o Estúdio
prepara; o corretor devolve a arte pronta. O **link de cada peça leva a campanha** (por recomendação,
o Estúdio a põe sozinho), e o Estúdio mostra os **contatos que vieram de cada peça** pelo link dela.
Sem aprovação por janela. Modelos próprios, kit de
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
formulários, **por imóvel e por campanha**, e **mapa de horários das visitas** (a Página lê os `utm_*` do link; o atalho `?o=` por
recomendação). O formulário tem a escolha **"comprar ou vender"** (por recomendação): "vender" chega
como captação, com o contato como proprietário. A Página pública segue o desenho da rodada 4. Não é HTML livre (P-30): o app guarda a
página como **dados** e a renderiza.

### 5.6 Ajustes
Quatro grupos:
- **Você:** Seu perfil, com a conta e a marca (a cor e a foto vêm daqui para a Página e o Estúdio); Horário de
  atendimento; Privacidade.
- **Agentes:** Agentes (§ 6, com Conectar seu agente, § 6.4); Negociador; Equipe.
- **Conexões:** WhatsApp ("em breve"); Instagram e Canva.
- **Regras:** Avisos; Funil e abordagens.

### 5.7 Portal do Cliente e Seleções (páginas públicas por token)
O cliente abre pelo celular, sem senha, "Meu atendimento": próximo passo, conversa, imóveis,
agenda (pede remarcar), propostas; reage às Seleções (gostei, não gostei, quero visitar); o
corretor é avisado quando o cliente abre. O cliente vê só o que está em `itens_cliente`. O Portal do
Cliente segue o **padrão Miami**, como a Página pública; a seleção mantém "Conversar sobre o preço" (por
recomendação).

## 6. Agentes (o diferencial desde o começo)

**O que são.** Interface simples que simula agentes de IA, cada um com **habilidades e contexto
próprios**, personalizados pelo corretor ou já vindos da plataforma, atuando na operação e na
comunicação com clientes, proprietários e outros envolvidos. Mensageiro e Negociador são os
primeiros exemplos, não os únicos. Cada agente tem:
- **Função e habilidades** (o que sabe fazer: responder, qualificar, marcar visita, resumir, negociar);
- **Contexto liberado** (fontes que pode ler: imóveis públicos, perguntas frequentes, bairros) e
  **"Nunca entra"** (o que jamais lê ou diz);
- **Aprovação por verbo:** cada ação é um verbo do catálogo `tipo_acao` (responder, qualificar,
  cadastrar, agendar, enviar, negociar, reativar, publicar…); o corretor aprova ou delega o verbo ao
  agente, ligando e desligando; o que não é delegável fica com cadeado (delegação padrão ao instalar:
  tudo desligado, por recomendação);
- **Limites e custo à vista** (por exemplo "0 de 300 respostas hoje");
- **Passagem ao corretor** com resumo, e histórico do que fez (o que aparece em "Para você").

**Tudo passa por um envelope.** Cada coisa que chega (formulário, portal, rotina, conversa colada,
agente) vira um envelope com quem mandou, o que é, a certeza e o verbo; o mesmo registro alimenta "Para
você", "fizeram hoje" e a trilha, com ou sem agente. **Os três agentes são usuários de serviço** na
conta do corretor, cada um com o seu papel no app, e rodam na conta de IA dele, que ele liga por API e
paga; a plataforma dá as conexões (usuário de serviço, token, rotas e MCP). O app confere cada resposta
no JSON Schema e, se um agente para, a regra por código segue e o corretor é avisado.

### 6.1 Atendente do site
Responde visitantes na Página e na ficha, com as fontes liberadas pelo corretor, e transforma
conversa em lead. Versão enxuta no MVP **se o spike S1 passar** (o `wh` precisa devolver a resposta
da IA na hora e a conversa só se grava por listener).

### 6.2 Mensageiro
O **nível normal**: recebe tudo do Porteiro, decide e age em todo canal (portal, Página, conversa colada
no Novo cliente, e o WhatsApp quando existir), pelos verbos que o corretor delegou; o resto vai a "Para
você". O WhatsApp pelo app segue **bloqueado pela plataforma** (P-31 e P-32); no código seguem a
configuração, as permissões e a conversa de teste. **Nunca lê o mandato de negociação** (recuo, alvo e
BATNA do vendedor): só o Negociador o lê (§ 6.3).

### 6.3 Negociador (IA e humano)
Já construído: mandato sigiloso por negócio, validações de código (piso, passo, rodadas,
concessões, validade, canal), três níveis de autonomia, aceite final sempre do corretor, negociador
humano opcional que só vê as negociações atribuídas. Recuo, alvo e BATNA nunca chegam a rota
pública, vitrine, evento, exportação ou tela do cliente. No MVP continua acessível dentro do negócio.
Pode rodar também como **usuário de serviço** na conta do corretor, na conta de IA dele (papel `negociador_ia`, por
recomendação), com as mesmas garantias de código; nesse caso o mandato vai à conta de IA do próprio
corretor (decisão do dono), e a tela de Agentes avisa.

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

### 6.6 Porteiro
Lê tudo o que chega e **só classifica**: quem é, o que quer, a urgência e a certeza, e passa ao
Mensageiro, ao Negociador ou ao corretor. **Nunca responde.** Não tem botão de ligar na tela de
Agentes: aparece na trilha de cada decisão e no resumo do dia (lidas, resolvidas, escaladas, fora do ar).
**Nunca lê o mandato de negociação** (recuo, alvo e BATNA do vendedor): só o Negociador o lê (§ 6.3), e
esse conteúdo nunca chega a rota pública, vitrine, evento, exportação ou tela do cliente.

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

Cinco regras que o corretor liga e desliga, idempotentes, que aparecem no Início:
1. Lead novo → tarefa "responder" e aviso.
2. Sem resposta em N dias → lembrete.
3. Visita marcada → lembrete no dia anterior.
4. Proposta que vence → aviso.
5. Negócio ganho → pedir indicação e depoimento.

Cada regra grava o que fez no mesmo **envelope** dos agentes, e aparece em "fizeram hoje". Somam-se
três: **visita sem retorno** (lembra de registrar o retorno), **seleção não aberta** (dois dias sem clique)
e **agente parado** (se o agente não responder no prazo, por recomendação 10 min, a regra por código
segue e nada que fale com o cliente sai sozinho).
Base técnica: eventos declarados, `req.eventos.agendar` (disparo futuro único ou recorrente por cron),
rotinas diárias, notificações. Rotinas existentes: reclassificar contatos, renovar
tokens do Instagram, avisar autorizações vencendo.

## 9. Resultados e medição
Quatro taxas na aba Conversão do Início e a seção Conversão a um toque: o **funil de seis passos**, cada passo com a
contagem e o % da passagem; **toda taxa com a fração** e a **regra de amostra** (frase sem casos; só a
fração abaixo de 10; porcentagem com uma casa e a fração com 10 ou mais); comparação **só com o período
anterior do próprio corretor**, nunca com outros corretores; vendido, comissão **fechada** e **prevista**
(sem "recebida"); leads por origem e por campanha; tempo até o primeiro contato.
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
(slot sem API); e-mail em massa. Rotina declarada é no mínimo diária, mas o `req.eventos.agendar`
aceita recorrência por cron (até por minuto): disparo com menos de um dia de intervalo não é limite.
**Os agentes:** a plataforma não hospeda o programa do agente (ele roda na conta de IA do corretor); a
app não cria sozinha os usuários de serviço de cada conta nem o corretor emite o token deles (pedidos
ao shell).

## 12. Escopo: MVP, spikes, ondas e fora

### MVP (só o que tem certeza A ou B)
| # | Item | Pronto quando | Situação (0.1.67) |
|---|---|---|---|
| M1 | **Captar e cadastrar:** Página, ficha com formulário, cadastro manual com LGPD, importação, duplicado, origem | Visitante envia contato e ele aparece no funil com origem e consentimento | feito; falta aviso de LGPD e exemplos nos vazios |
| M2 | **Funil e ficha:** 3 a 5 etapas, ficha, tarefas, agenda, temperatura | Cadastrar, mover, agendar visita e registrar retorno no computador e no celular | parcial |
| M3 | **Início e cinco regras prontas, gravando envelope** | Cada regra dispara uma vez, grava o que fez no envelope, aparece em "fizeram hoje" e pode ser desligada | fila feita; regras como conjunto ligável faltam |
| M4 | **Imóveis** com fotos primeiro, IA e **imóvel por link** | Imóvel com fotos em menos de 3 minutos; só os públicos aparecem fora | parcial (PR #226 aguarda conferência visual) |
| M5 | **Enviar e acompanhar:** Seleção e Portal | Cliente de teste abre, reage, remarca e vê só o que recebeu | feito |
| M6 | **Estúdio e Instagram** simplificados | Peça criada e baixada; publicada numa conta de teste quando conectada | parcial (depende de #30) |
| M7 | **Página/landing personalizável**: blocos, cor, temas (o Miami como modelo inicial das páginas públicas), busca, botão de WhatsApp, medição | Corretor monta e publica em minutos; contato chega ao funil | blocos e IA feitos; temas, busca, botão fixo e medição faltam |
| M8 | **Agentes:** Porteiro, Mensageiro e Negociador como usuários de serviço na conta do corretor, rodando na conta de IA dele, delegação por verbo, tela Agentes, Meu agente por MCP, fonte liberada e "nunca entra" | Numa conta de teste, os três agentes ligados respeitam a conta e as delegações; o corretor de teste, com token da plataforma, pergunta "quem esfriou esta semana?" e o agente respeita a conta | Negociador e ferramentas MCP feitos; tela Agentes e ativação faltam |
| M9 | **Resultados na aba Conversão do Início com a contagem** | Cada taxa traz numerador e denominador, segue a regra de amostra e bate com a conferência manual sobre a semente | parcial |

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
  parcerias (exige exceção de isolamento); equipe, metas e comissões.
- **Portal do proprietário:** fora (decisão do dono, 17/12/2026); o corretor continua registrando.
- **Fora:** blog e Google (por ora), dados de mercado por bairro, geração de imagem por IA, mapa
  de calor (menos o mapa de horários da Página), planos e cobrança (da plataforma), login, ajuda, temas e branding da instância (da
  plataforma), HTML livre como página (P-30).

### Pedidos ao shell (a registrar em `specs/pedidos_ao_shell.md`)
Emissão de token de agente pelo corretor (externo) · domínio próprio da página · endereço amigável
por imóvel · título e prévia de rede social dinâmicos por página · verificação GET e corpo cru de
webhook (P-31, P-32, se ainda faltam no SDK 108) · a app criar os usuários de serviço dos agentes em
cada conta · o corretor emitir e renovar o token deles · externo de natureza `servico` sem e-mail, se a
conferência na instância mostrar que falta.

### O que sai do menu no MVP (congelar, não apagar)
Conversas (viram aba da ficha), Números (viram a Conversão, a um toque do Início), Empreendimentos; Mensageiro ligado ao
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
- **17 e 18/12/2026 (fluxo de negócio e rodada 4):** agentes com os nomes e usos do dono (Porteiro só
  classifica, Mensageiro decide e age, Negociador nos momentos críticos), três usuários de serviço por
  corretor, na conta dele, rodando na conta de IA dele, inclusive o Negociador e o mandato; quem aprova é o corretor, com
  delegação por verbo; sem portal do proprietário; comparação só com o período anterior; comissão
  fechada e prevista; "Qualificado" e "Documentação" como etiqueta e pendência; toda taxa com a
  contagem; tela autenticada só com a UI do UrbiVerso; "Início" no lugar de "Hoje"; Página pública e
  Portal do Cliente no padrão Miami, valendo o desenho da rodada 4; conversa colada pode ir ao
  Mensageiro, com aviso; documentos do negócio por lista padrão editável; "Conversas" como sétimo item
  quando o WhatsApp chegar. **Por recomendação, até o dono dizer outra coisa:** M1 a M9 (menos a M6,
  resolvida pela D-158), F3, F4, F6 a F19 e F23 (`specs/fluxo_de_negocio.md` § 12).
