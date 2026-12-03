# O que o UrbiVerso entrega e o que isso permite (e não permite) ao app

> Leitura dos docs do `@urbiverso/sdk` **108.0.0** (instalado) e das regras do `CLAUDE.md`, para saber o que as ideias de Verta e Neutto exigem da plataforma. **Fora do pacote não existe**: nada daqui supõe código do shell. Pontos marcados **(confirmar)** não li por inteiro no SDK e pedem conferência antes de virar plano.

## 1. Capacidades que usamos ou podemos usar
| Capacidade | O que é | Para o corretor |
|---|---|---|
| **Páginas públicas** | Telas anônimas sem o chrome do shell, como custom elements; dados por `rotasPublicas` (**só GET**, em `/api/pub/<app>/...`) | Minha Página, ficha do imóvel, Portal do Cliente por token |
| **Webhooks de entrada (`wh`)** | Única porta para **escrita anônima** (POST): token opaco, trilha de auditoria; recebe arquivo também | Formulário que vira lead, pedido de visita, reação do cliente |
| **Embed** | Página pública pode ir em `<iframe>` de outro site, só se a app pede (`permite_embed`) **e** o admin cadastra os domínios | Widget no site próprio do corretor (passo de admin) |
| **IA por slots** | `req.ia.consultar` com JSON Schema; slots `poder`, `normal`, `barato`, `arquivos` (`extrairConteudo` de PDF e imagem), `audio` (`transcrever`), `classificador` (`classificar`); fila assíncrona com retry; `estadoSlot` para degradar | Resumir, sugerir mensagem, ler fotos do imóvel, transcrever áudio, temperatura |
| **Geração de imagem** | Slot `gera_imagem` é **V2, sem API** | Artes não saem de IA do shell (ficam pelo gerador do app e Canva) |
| **Eventos e agendamento** | `req.eventos.publicar` e `reagir`; `agendar(tipo, payload, { em })` para **um disparo futuro** | Lembretes, cronômetro de resposta, SLA, pós-visita |
| **Rotinas** | Cron gerenciado, **intervalo mínimo diário** | Reclassificar temperatura, lista de reativação |
| **E-mail** | Transacional com marca; **não serve para campanha em massa** | Link do portal, avisos |
| **Notificações** | Barramento com canais e preferências | "Precisa de você" |
| **Arquivos, banco, parâmetros** | `req.arquivos`, `req.dados`, `req.parametros` | Fotos, cadastro, chaves |
| **MCP** | A instância expõe a app como ferramentas para clientes de IA | Assistente externo (futuro) |

## 2. Limites que moldam o produto
1. **Escrita pública não grava direto em tabela segregada.** O handler de `wh` roda anônimo e `req.dados` fica inoperante em app segregada por conta (falha fechada). O padrão que o app já usa: o handler **publica um evento** e um **listener** grava (por exemplo, o último acesso do Portal). Vale para pedido de visita, mensagem de widget, medição.
2. **Rotas públicas são GET.** Qualquer interação (enviar pergunta ao atendente, pedir visita, formulário) precisa de ingresso `wh`.
3. **Proteção contra abuso é de quem opera a instância.** Página e rotas públicas ficam abertas à internet; o custo de IA exposta ao público precisa de teto no próprio app (por conversa, por dia, por corretor).
4. **Sem agendamento recorrente menor que diário na rotina.** Alertas por prazo curto usam `eventos.agendar` (um disparo por evento).
5. **Sem toast com ação e sem gaveta (`drawer`) no SDK atual** (pedidos ao shell 24 e 10): o "desfazer em 8 s" e painéis laterais como o do Verta usam alternativas.
6. **WhatsApp:** P-31 e P-32 (verificação GET da Meta e corpo cru) não existiam no SDK 100; não os encontrei no 108 **(confirmar)**. Até lá nada que dependa de WhatsApp entra.
7. **Isolamento:** toda tabela segregada por conta e `restrito`; a única exceção decidida é `vitrine_publica` (e a conversa do portal, D-132). Qualquer ideia entre corretores (Rede, Marketplace) exige **nova exceção explícita do dono**.
8. **IA só por `req.ia.consultar` com JSON Schema**, com o app validando e executando; sem chamar provedor direto.

## 3. O que isso diz sobre as ideias que apareceram

### 3.1 Atendente IA no site (decisão: fase 1, versão enxuta, evolui depois)
**Viável.** Desenho que cabe na plataforma **(confirmar a parte do handler)**:
- Widget como componente da **Minha Página** (página pública). O visitante envia a pergunta por ingresso `wh`; o handler chama `req.ia.consultar` com o contexto liberado e **devolve a resposta**; um evento grava a conversa e o lead por listener.
- **Versão enxuta (V1):** responde só com (a) imóveis publicados, (b) perfil do corretor, (c) perguntas e respostas escritas por ele; pergunta uma coisa por vez para qualificar (bairro, faixa, prazo); ao receber o contato cria o lead com origem "Atendente" e o resumo; avisa "assistente virtual, pode errar"; nunca inventa preço, desconto ou disponibilidade; liga e desliga; botão **Testar** que não conta no limite; lista de conversas com filtros.
- **Fica para versões seguintes:** aprendizado por conversas sem resposta ("Sugerir pelas conversas"), aparência avançada, embed em site externo (passo de admin), passagem para o WhatsApp.
- **Obrigatório já na V1:** teto de uso (por conversa e por dia) e degradação por `estadoSlot`; lista do que **nunca** entra (endereço exato, proprietário, notas, proposta, piso e alvo).

### 3.2 Visitas e medição da Página (resposta 2 do dono, a confirmar)
- **Pedido de visita pela página:** viável com o mesmo padrão (`rotasPublicas` GET para horários livres; `wh` POST para o pedido; listener cria visita "A confirmar"; corretor confirma).
- **Medir visitas e cliques da Página:** só é possível se a página **envia um sinal por `wh`** (visualização, clique no WhatsApp, pedido de visita) e um listener agrega. Hoje a Página mostra "—" porque não mede. Ressalvas: robôs e rastreadores contam como visita, sem cookie a contagem de pessoas é aproximada, e cada sinal consome uma chamada. **Dá para medir; o número será "visitas estimadas".**

### 3.3 Cadastrar imóvel por link, áudio e foto
- **Áudio** (`transcrever`) e **fotos** (`extrairConteudo`): viáveis com os slots existentes; o app já faz fotos primeiro.
- **Colar link de anúncio de outro site:** tecnicamente possível com `fetch()` do backend, mas **depende de rede liberada na instância e pode violar termos do site de origem** e direitos do anúncio. **Recomendação do estudo: começar por áudio, texto colado e fotos; link só depois de decisão do dono.**

### 3.4 Rede e Marketplace (Neutto)
Exige ver dados de **outra conta**. Hoje só `vitrine_publica` fura o isolamento. A spec já prevê Rede na fase 5 (`compartilhamentos`, `parcerias`, `protecoes_cliente`, `perfis_rede`). **Não há impedimento técnico conhecido, e sim uma decisão de produto e de isolamento.** Ver comparativo.

### 3.5 Instagram (resposta 3)
Já existe no Estúdio; depende das credenciais da Meta na instância (#30). Sem blog nem Google por ora.
