# Issues propostas (rascunho; nenhuma foi publicada no GitHub)

> Descrevem o que seria preciso para levar o app ao Estado da Arte v2 (`proposta-estado-da-arte-v2.md`). **Nenhuma muda o app agora**: servem para discutir. Quando o dono aprovar, publico no GitHub, uma por vez, com o texto abaixo. Tamanho: P (1 sessão curta), M (1 sessão), G (várias). Todas obedecem: isolamento A × B no teste, `versao` sobe se schema, rota ou pisos mudam, docs e `pnpm ajuda` no mesmo PR, e **tela nova ou alterada precisa de PNG e `.layout.json` aprovados antes** (`specs/layout/`).

## Decisões que bloqueiam (responder antes de publicar)
1. **Menu do MVP com 6 itens** (Hoje, Clientes, Imóveis, Estúdio, Página, Ajustes), fundindo **Conversas** na ficha do cliente e **Números** no Hoje: confirma?
2. **Congelar** (esconder atrás de um interruptor, manter o código) **Negociador IA e humano com mandato, Empreendimentos e Mensageiro**, ou remover de vez? Recomendo congelar.
3. **Ativação assistida do conector de agente no piloto** (a plataforma emite o token, porque o corretor externo não emite o próprio) e abrir pedido ao shell para self-service: confirma?
4. **Atendente IA no site**: fazer o spike S1 antes de entrar no MVP?
5. **Comissão em jogo**: aceita um campo simples de comissão (percentual e valor) em cada negócio, no MVP?
6. **Estúdio**: MVP mantém o fluxo atual (texto com IA, arte pelo Canva, baixar) e os modelos próprios com kit de marca ficam na Onda 2 depois do spike S4?
7. **Portais** (Zap, Viva Real, OLX, Chaves na Mão, Imovelweb, que os dois concorrentes têm) ficam na Onda 3, porque dependem de contas e parceiros?
8. **Pendente da rodada anterior:** a "resposta 2" era sobre marcar visita pela Página, sobre medir a Página, ou os dois?

## Grupo A. Estado da Arte e documentação
### A1. Estado da Arte v2 (PR de documento)
- **Objetivo:** substituir o conteúdo de `.claude/estado-da-arte/estado-da-arte.md` pelo texto aprovado de `proposta-estado-da-arte-v2.md`; registrar em `aprendizados.md` como o dono decide (enxuto primeiro, congelar não é apagar, garantia antes de promessa).
- **Fora:** código.
- **Pronto quando:** o dono mergeia; a issue do painel recebe o comentário de continuação.
- **Tamanho:** P. **Depende:** decisões 1 a 8.

## Grupo B. Enxugar o app (sem apagar)
### B1. Navegação do MVP
- **Escopo:** manifesto `nav` com 6 itens; ficha do cliente ganha a aba **Conversa**; **Números** vira o bloco "Resultados" do Hoje; endereços antigos (`/conversas`, `/numeros`) continuam abrindo o lugar novo; interruptor de recursos congelados por parâmetro da instância.
- **Fora:** apagar telas, rotas ou tabelas.
- **Pronto quando:** teste de navegação passa; conferência visual da seção 6 de `specs/layout/README.md` com novos PNG e `.layout.json` aprovados; `versao` sobe.
- **Tamanho:** G. **Depende:** decisão 1; layouts aprovados.
### B2. Congelar Negociador, Empreendimentos e Mensageiro
- **Escopo:** esconder as entradas de menu, atalhos e abas; manter a **Negociação como registro manual** (proposta, rodadas, aceite do corretor); esconder a aba Propostas do portal enquanto o Negociador estiver congelado, **sem perder dados**.
- **Pronto quando:** nenhum rótulo do que foi congelado aparece; o isolamento e os testes seguem verdes; um parâmetro reativa tudo.
- **Tamanho:** M. **Depende:** decisão 2.
### B3. Estados vazios com exemplo e aviso de LGPD
- **Escopo:** exemplo marcado "Exemplo", 1 a 3 ações e texto de ajuda nas telas do MVP; aviso "fica sem data de autorização (LGPD)" no cadastro manual; `Ctrl+Enter` para salvar nos formulários.
- **Tamanho:** M.

## Grupo C. Automação e agente
### C1. Regras prontas de automação
- **Escopo:** cinco regras ligáveis em Ajustes › Funil e abordagens (lead novo, sem resposta em N dias, lembrete de visita, proposta vencendo, pós-venda com pedido de indicação e depoimento); idempotentes; cada disparo registrado na linha do tempo; usa eventos, `req.eventos.agendar` e rotina diária.
- **Fora:** construtor de fluxos.
- **Pronto quando:** teste prova um disparo por evento e nenhum na reentrega; o corretor liga e desliga cada uma.
- **Tamanho:** G.
### C2. Conectar seu agente
- **Escopo:** em Ajustes, a seção **Conectar agente** com o endereço MCP do app, o passo a passo para Claude e ChatGPT, **o roteiro de ativação assistida** (quem emite o token na plataforma, somente leitura ou completo, prazo), e a lista do que o agente pode fazer; marcar `destrutiva: true` onde há envio ou exclusão; conferir as 36 ferramentas ponta a ponta; testes de isolamento pelo token.
- **Fora:** emissão do token pelo próprio corretor.
- **Pronto quando:** com um token de teste, o agente lista clientes, cria tarefa e mexe no funil só na conta do corretor; mudança em conta B responde "não encontrado".
- **Tamanho:** M. **Depende:** decisão 3.
### C3. Pedido ao shell: token do agente emitido pelo corretor externo
- **Escopo:** registrar em `specs/pedidos_ao_shell.md` a necessidade (hoje `/tokens-api/meus` recusa externo), com o caso de uso e a proposta (escopo mínimo, somente leitura por padrão).
- **Tamanho:** P.

## Grupo D. Números e medição
### D1. Resultados no Hoje
- **Escopo:** quatro números com fonte, período e fórmula, origem dos leads e funil por origem; **comissão em jogo** por etapa e total, com campo simples de comissão no negócio; ausência é frase.
- **Fora:** metas e comissões da equipe (fase 4).
- **Pronto quando:** os números batem com a conferência manual sobre a semente.
- **Tamanho:** M. **Depende:** decisão 5; muda `schema.json` e `versao`.
### D2. Spike S2: medição da Página
- **Pergunta:** sinal por `wh` a cada visualização, clique no WhatsApp e pedido; custo, filtro de robôs, número "estimado".
- **Entrega:** nota técnica em `specs/referencias/` e protótipo descartável; **nada em produção**.
- **Tamanho:** P.

## Grupo E. Atendente IA no site
### E1. Spike S1: versão enxuta
- **Pergunta:** o handler de `wh` responde com a saída de `req.ia.consultar` no mesmo pedido? Como gravar a conversa e o lead só por evento e listener (o handler não grava em tabela segregada)? Como limitar uso por conversa e por dia sem sessão? O que **nunca** entra (endereço exato, proprietário, notas, proposta)?
- **Entrega:** nota técnica, desenho das telas (Ajustes › Atendente do site: Identidade, Conhecimento, Fontes, Conversas) e plano de testes de vazamento.
- **Tamanho:** M. **Depende:** decisão 4.
### E2. Atendente IA v1 (só depois do spike)
- **Escopo:** widget na Página; responde com imóveis publicados, perfil e perguntas e respostas escritas; qualifica uma pergunta por vez; cria o lead com origem "Atendente" e resumo; botão Testar que não conta no limite; liga e desliga; teto de uso.
- **Tamanho:** G.

## Grupo F. Estúdio
### F1. Spike S4: renderizar a arte no navegador
- **Pergunta:** modelos próprios (texto, foto, preço, marca) renderizados no navegador e baixados em PNG; kit de marca (3 cores, fonte, cantos) puxado da Página.
- **Tamanho:** M. **Depende:** decisão 6.

## Grupo G. Backlog em ordem (nenhuma issue ainda)
Onda 2: visita pela Página com horários livres; apresentação com aviso de abertura; janela de captura e QR; casamento de imóvel novo com clientes compatíveis; resumo semanal; ditado por voz; modelos de mensagem; importação Kenlo, Jetimob e Imobzi; desfazer em 8 s. Onda 3: WhatsApp e Mensageiro; portais; Instagram em contas reais; Negociador reativado; Empreendimentos e Condomínios; Rede e Marketplace; proprietário; equipe e comissões.
