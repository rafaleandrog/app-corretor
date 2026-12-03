# Proposta de Estado da Arte, versão 2 (rascunho para o dono)

> **Rascunho. Não é o Estado da Arte.** Quando o dono aprovar o recorte, o texto abaixo vira PR separado contra `.claude/estado-da-arte/estado-da-arte.md`, que só muda por PR que o dono mergeia. Base: `sintese-verta-neutto-nosso.md`, `plataforma-urbiverso.md`, direção do dono em 02 e 03/12/2026. Situação medida contra o app 0.1.67 (manifesto, docs e plano). Certeza: **A** existe e testado · **B** documentado no SDK 108 com padrão já usado no app · **C** só depois de spike.

## Mudança de direção que este texto propõe (a confirmar)
O Estado da Arte v1 dizia: "o app já está evoluído: evolui, não substitui", destino fases 1 e 2 da spec. O dono pediu em 03/12/2026 um app **bem mais enxuto no começo**, que "pode perder muita coisa" e **cresce por ondas**. Este rascunho troca esse princípio por **"enxuto primeiro; nada some do código sem decisão do dono"** e reordena os itens em **MVP garantido → Spikes → Ondas**.

## Para quem é e o que resolve
Corretor de imóveis autônomo: **um CRM no celular e no computador** que junta clientes e funil, imóveis, conteúdo e página, com **IA e automações** que cuidam do que cansa (responder, acompanhar, divulgar), para que ele **converta mais** clientes. Cada corretor numa conta própria; nada de um corretor vira dado de outro.

## Princípios (v2)
- **Enxuto primeiro.** Seis itens no menu; o resto em abas, no Criar e no Assistente. Congelar não é apagar.
- **Só entra no MVP o que a plataforma garante** (capacidade no SDK, padrão já usado, sem parceiro externo pendente).
- **Isolamento é inegociável**, **IA propõe e o corretor confirma**, **determinismo** (KPI com fonte, período e fórmula; ausência é frase), **precisão em reais**, **a tela só oferece o que o servidor aceita**, **contratos da plataforma** (banco por `req.dados`, IA por `req.ia.consultar` com JSON Schema, hora marcada por `req.eventos.agendar`, UI só com `urbi-*`), **documentação servida em dia**. (Mantidos da v1.)
- **Origem e dinheiro sempre à vista:** de onde veio cada lead; quanto está em jogo.
- **Automação em regras prontas**, não construtor.
- **Cada fonte da IA e cada página pública diz o que nunca entra.**

## MVP (tudo com certeza A ou B)

### M1. Captar e cadastrar
- **O que é:** Página pública e ficha do imóvel com formulário (vira lead), cadastro manual com aviso de LGPD, importação de planilha e vCard, detecção de duplicado, origem sempre gravada.
- **Garantia:** `rotas_publicas`, `paginas_publicas`, webhook `formulario_lead`, evento `lead_recebido` **(A)**.
- **Pronto quando:** um visitante envia contato pela Página e ele aparece no funil com origem e consentimento; duplicado se junta.
- **Situação:** feito no código (itens 3 e 9 da v1); falta o aviso de LGPD e o exemplo nos estados vazios.

### M2. Funil e ficha do cliente
- **O que é:** lista, funil com **3 a 5 etapas padrão editáveis**, ficha (resumo, linha do tempo, enviados, negócios), tarefas, agenda e visitas, temperatura com motivo.
- **Garantia:** schema, rotas e rotina `reclassificar_contatos` **(A)**.
- **Pronto quando:** cadastrar, mover, agendar visita e registrar retorno funcionam no computador e no celular.
- **Situação:** parcial (v1, item 3).

### M3. Hoje e automações prontas
- **O que é:** fila do dia (uma ação por cartão), Precisa de você, Primeiros passos, **cinco regras prontas** que o corretor liga e desliga: lead novo → tarefa "responder" e aviso; sem resposta em N dias → lembrete; visita marcada → lembrete no dia anterior; proposta que vence → aviso; negócio ganho → pedir indicação e depoimento (decisão do dono: fase 2).
- **Garantia:** eventos declarados, `req.eventos.agendar` (um disparo futuro), rotinas diárias, notificações **(A/B)**.
- **Pronto quando:** cada regra dispara uma vez (idempotente), aparece no Hoje e pode ser desligada.
- **Situação:** fila feita; regras parcialmente (rotinas e eventos existem; as regras como conjunto ligável, não).

### M4. Imóveis
- **O que é:** cadastro em poucos passos com **fotos primeiro**, IA lendo as fotos e escrevendo a descrição, "o que falta", visibilidade e autorização de venda.
- **Garantia:** slots `fotos` e `conteudo` **(A)**.
- **Pronto quando:** imóvel com fotos cadastrado em menos de 3 minutos e só os públicos aparecem fora.
- **Situação:** parcial (v1, item 5; PR #226 aguardando conferência visual).

### M5. Enviar e acompanhar
- **O que é:** **Seleção** por link com reação do cliente e **Portal do Cliente** por link sem senha (próximo passo, conversa, imóveis, agenda, remarcar), com aviso quando o cliente abre.
- **Garantia:** páginas `/s`, `/c`, `/l`, eventos `link_clicado`, `reacao_recebida` **(A)**.
- **Pronto quando:** cliente de teste abre, reage, remarca e manda mensagem; vê só o que recebeu.
- **Situação:** feito no código (v1, item 10).

### M6. Conteúdo para o Instagram
- **O que é:** criar peça por imóvel (texto com IA, arte pelo Canva ou outra ferramenta, prévia), aprovar e **baixar**; publicar e agendar quando a conta do Instagram estiver conectada.
- **Garantia:** Estúdio existe; publicar depende da configuração da Meta na instância (#30) **(A com ressalva)**.
- **Pronto quando:** peça criada e baixada; publicada numa conta de teste quando conectada.
- **Situação:** parcial (v1, item 8).

### M7. IA e agente
- **O que é:** IA em botões (Resumir, Mensagem sugerida, Próxima abordagem, Virar tarefa), **Assistente** com confirmação e **Conectar seu agente**: o corretor liga Claude ou ChatGPT ao app (36 ferramentas MCP já declaradas: contatos, negócios, atividades, imóveis, funil, busca, Hoje, Números, conversas, Estúdio). Fontes e limites visíveis; custo e teto de uso.
- **Garantia:** `req.ia` com slots, bloco `rotas` do manifesto, servidor MCP da instância **(A)**. **Limite:** o corretor é usuário externo e **não emite o próprio token**; no piloto a **plataforma emite o token (ativação assistida)** **(B)**.
- **Pronto quando:** um corretor de teste, com token emitido pela plataforma, pede ao seu assistente "quem esfriou esta semana?" e "crie uma tarefa para X", e a ação respeita a conta dele.
- **Situação:** botões e Assistente feitos; conector: ferramentas feitas, **faltam a tela de ajuda em Ajustes, o roteiro de ativação e os testes ponta a ponta**.

### M8. Resultados (dentro do Hoje)
- **O que é:** quatro números com fonte, período e fórmula (leads novos, tempo de primeiro contato, visitas marcadas, negócios em aberto), **origem dos leads** e funil por origem; relatório completo continua a um toque.
- **Garantia:** dados do próprio app **(A)**.
- **Pronto quando:** números batem com a conferência manual sobre a semente.
- **Situação:** parcial (v1, item 13); primeiro contato depende de registro manual até o WhatsApp.

## Spikes (viram MVP só se passarem)
| # | Spike | Pergunta a responder | Se passar |
|---|---|---|---|
| S1 | **Atendente IA no site, versão enxuta** | O `wh` devolve a resposta da IA na hora? Como limitar custo por conversa e por dia? Como gravar a conversa só por listener? | Entra no MVP (decisão do dono: fase 1) |
| S2 | **Medição da Página** (visitas, cliques no WhatsApp, pedidos) | Sinal por `wh` por visualização é viável e custa quanto? O número "estimado" serve? | Entra em M8 |
| S3 | **Token do agente pelo próprio corretor** | A plataforma aceita emissão por externo ou outro caminho? | Pedido ao shell; até lá, ativação assistida |
| S4 | **Estúdio com modelos próprios e kit de marca** | Dá para renderizar a arte no navegador e baixar? | Onda 2 |
| S5 | **Comissão em jogo** | Campo simples de comissão por negócio (percentual e valor) basta? | Entra em M3 e M8 |

## Ondas depois do MVP
**Onda 2 (depois de validar com 3 a 5 corretores):** Atendente IA v2 (aprende com perguntas sem resposta); marcação de visita pela Página com horários livres; apresentação por link com aviso de abertura; janela de captura e QR; modelos de arte e kit de marca; **casamento automático de imóvel novo com clientes compatíveis** (ideia nossa); **resumo semanal** ao corretor; ditado por voz para tarefas e notas; modelos de mensagem por situação; pós-venda (indicação e depoimento) como cadência; importação Kenlo, Jetimob e Imobzi (#65); desfazer em 8 s (depende do shell).
**Onda 3 (depende de plataforma ou parceiro):** WhatsApp e Mensageiro (P-31 e P-32); portais Zap, Viva Real, OLX, Chaves na Mão, Imovelweb; Instagram em contas reais (Meta); Negociador IA e humano reativados; Empreendimentos e Condomínios; Rede e Marketplace de parcerias (exige exceção de isolamento); portal do proprietário; equipe, metas e comissões.
**Fora:** blog e Google (por ora), dados de mercado por bairro (IBGE), geração de imagem por IA (slot sem API), mapa de calor.

## O que sai do menu no MVP (congelar, não apagar)
Conversas (vira aba da ficha até o WhatsApp), Números (vira parte do Hoje), Empreendimentos, Mensageiro, Negociador IA e humano com mandato (a Negociação fica como **registro manual de proposta e rodadas, aceite do corretor**). Em Ajustes: ficam Conta e marca, Conexões, Funil e abordagens, Horário, Privacidade e **Conectar agente**.

## Perguntas ao dono
Ver `issues-propostas.md`, § "Decisões que bloqueiam".
