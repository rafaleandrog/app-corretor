# Fluxo de negócio e agentes — proposta

> **Proposta para o dono validar (17/12/2026). Não é spec.** Pedido do dono na conversa com a sessão coordenadora.
> Nada aqui muda `specs/portal_corretor.md`, o Estado da Arte, o `schema.json` ou o manifesto: o que exigir mudança
> está marcado **[muda esquema]** e entra só por decisão do dono, em PR próprio.
> Legenda: **[existe]** já está no código · **[novo]** proposta deste documento · **[WA]** depende do WhatsApp
> (bloqueado pela plataforma, P-31/P-32) · **[?]** pergunta ao dono (§ 11).
> Item do Estado da Arte que avança: § 6 (Agentes), § 8 (Automações), § 9 (Resultados) e M3, M8, M9 do MVP.
> Base conferida: `schema.json` e `manifesto.json` da 0.1.79, `comum/agentes.ts`, `backend/negociador-*.ts`,
> `backend/automacao.ts`, `backend/numeros.ts` e os docs do `@urbiverso/sdk` 111 instalado (`ia`, `barramento`,
> `rotinas`, `wh`, `permissoes`, `mcp`, `tokens-api`).

## 0. A ideia em cinco linhas

1. **Toda entrada** (formulário, mensagem do portal, reação, clique, rotina, pedido do corretor, chamada MCP) vira
   um **envelope** com um verbo, `tipo_acao`, que diz o que deve ser feito.
2. O **Porteiro** (IA barata) só classifica: preenche os campos fechados do envelope. Não age.
3. O **Mensageiro** (IA normal) lê o envelope e a entrada, decide e executa o verbo, dentro da permissão por ação.
4. O **Negociador** (IA de poder) entra só nos momentos críticos de preço e fechamento, com as garantias de código
   que já existem (spec 10.9.7).
5. Tudo o que um agente faz ganha uma **marca única**, aparece em "Para você" e pode ser conferido, mudado ou
   desfeito. Preço, desconto, proposta, reserva, comissão e aceite final ficam **sempre** com o corretor.

## 1. Públicos, papéis e canais

| Quem | Como entra no app | O que aciona | Canais hoje | Depois |
|---|---|---|---|---|
| **Visitante** (anônimo) | Página `/p`, ficha do imóvel, link `/l` | sinal de visita e clique no WhatsApp; pergunta ao Atendente; formulário | `sinal_pagina`, `atendente_site`, `formulario_lead` (wh) [existe] | WhatsApp e DM [WA] |
| **Cliente** (comprador, com token) | Portal `/c`, Seleção `/s` | mensagem, remarcar visita, pendência feita, oferta, aceite de condição, reação | `acao_cliente`, `reacao_selecao` (wh) [existe] | WhatsApp [WA] |
| **Proprietário** | não entra no app; é um `contato` com `papeis` = proprietário | quer vender (captação), decide proposta | o corretor registra (`propostas.direcao` = proprietario, evento `proposta_decidida`) [existe] | portal do proprietário por token [?] (Onda 3 no EdA) |
| **Corretor** (role `corretor`) | app autenticado, celular e computador | tudo; decide o que foi escalado | telas, Criar, Assistente [existe] | — |
| **Negociador humano** (role `negociador`) | app autenticado | conduz as negociações atribuídas; nunca aceita o acordo nem envia abaixo do recuo | `atribuicoes_negociacao` [existe] | — |
| **Meu agente** (Claude/ChatGPT do corretor) | MCP `/mcp/apps/portal_corretor`, token que age como o corretor | consulta e atualiza pelas 36 ferramentas | MCP [existe, ativação assistida] | token emitido pelo próprio corretor (S3, pedido ao shell) |
| **Rotina** (sem pessoa) | `rotinas` diárias e `eventos.agendar` | lembretes, esfriamento, vencimentos | 4 rotinas diárias + `lembrete_visita` agendado [existe] | — |

**Celular x computador** (pedido do dono): no celular, **acompanhar e decidir** — Início, "Para você" (Enviar / Ver /
Mudar), ficha do cliente, barra de etapas do negócio. No computador, **cadastrar e configurar** — Novo imóvel em 3
passos, Página (landing), Ajustes › Agentes. O fluxo abaixo não muda por aparelho; muda só a tela onde a decisão aparece.

## 2. Estados do potencial cliente

O estado de cada pessoa é o **marco** do negócio dela (`negocios.marco_max`, `etapas_funil.marco`) [existe]. Os cinco
rótulos do mockup agrupam os marcos que já existem:

| Etapa do mockup | Marcos (`etapas_funil.marco`) | O que a pessoa é |
|---|---|---|
| (antes do funil) | — | visitante anônimo: só `sinais_pagina` e `atendente_mensagens` |
| **Novo** | `novo` | lead com contato, ainda sem resposta do corretor |
| **Atendimento** | `atendimento`, `qualificado` | já houve primeiro contato; qualificado = bairro, faixa e prazo conhecidos |
| **Visita** | `visita`, `visitou` | visita marcada; visitou = visita feita |
| **Proposta** | `proposta`, `documentacao` | negociação aberta (`negociacoes`), propostas e rodadas |
| **Fechado** | etapa `tipo` = ganha | `negocios.ganho_em`; depois, pós-venda |
| (fora da barra) | etapa `tipo` = perdida | `negocios.perdido_em` + `motivo_perda` obrigatório; entra em reativação |

Temperatura (`contatos.temperatura`: frio, morno, quente) é **atributo**, não etapa. Captação de imóvel usa o pipeline
`venda_captacao` (marcos `contato`, `avaliacao`, `autorizacao`, `anunciado`) [existe].

### 2.1 Passagens

| # | De → Para | Gatilho | Regra (código) | Evento | Tabelas |
|---|---|---|---|---|---|
| P1 | anônimo → sinal | visita ou clique no WhatsApp da Página | sem dado do visitante | wh `sinal_pagina` → `sinais_pagina` | `sinais_pagina` |
| P2 | anônimo → Novo | formulário (Página, ficha, Atendente quando o visitante deixa o contato) | nome + telefone ou e-mail; duplicado por telefone junta na ficha; origem e consentimento gravados | `lead_recebido` | `contatos`, `origens`, `consentimentos`, `negocios` (marco `novo`), `conversas` |
| P3 | (entrada manual/importação/MCP) → Novo | Criar › Cliente, planilha, vCard, ferramenta MCP | idem P2; aviso de LGPD; origem `importacao`/`outro` | linha do tempo | idem |
| P4 | Novo → Atendimento | 1º contato registrado (ligação, mensagem, resposta no portal) | fecha o cronômetro do 1º contato | `mensagem_enviada` ou atividade feita | `atividades` (feita), `conversas.primeira_resposta_humana_em`, `contatos.ultimo_contato_em` |
| P5 | Atendimento → qualificado | bairro + faixa + prazo conhecidos | campos de `contatos.perfil_busca`; temperatura recalculada com motivo | — | `contatos`, `classificacoes` |
| P6 | → Visita | visita marcada pelo corretor ou pedida pelo cliente (reação `quero_visitar`, mensagem) | pedido do cliente nasce **a confirmar**; só vale com o corretor | `reacao_recebida`/`acao_cliente_recebida`; `lembrete_visita` agendado | `atividades` (tipo `visita`), `visitas` |
| P7 | Visita → visitou | corretor marca feita | pede feedback; `nao_compareceu` não avança | — | `atividades.status`, `visitas.feedback_*` |
| P8 | → Proposta | negócio na etapa Proposta; oferta registrada ou feita no portal; reação `conversar_preco`; fala de preço no portal | negociação única por negócio aberto; o Negociador entra pelos gatilhos ligados (10.9.4) | `negociacao_iniciada`, `proposta_recebida` | `negociacoes`, `propostas`, `mandatos_negociacao` |
| P9 | Proposta → acordo | cliente aceita condição; corretor aceita a oferta e leva ao proprietário | aceite **sempre do corretor**; proprietário decide (registrado pelo corretor) | `proposta_aceite_cliente`, `negociacao_acordo_proposto`, `proposta_decidida` | `propostas.estado` |
| P10 | → Fechado | proprietário aceita e corretor confirma | imóvel vai a `reservado`/`vendido` só com confirmação | `negociacao_encerrada` | `negocios.ganho_em`, `negociacoes.valor_final_c`, `imoveis.situacao` |
| P11 | qualquer → perdido | corretor | motivo obrigatório | `negociacao_encerrada` | `negocios.perdido_em`, `motivo_perda` |
| P12 | Fechado → pós-venda | regra `pos_venda` | uma vez por negócio | — | `atividades.regra_chave` = `pos_venda` |
| P13 | qualquer aberto → esfriando | sem contato há N dias (rotina) | `regras_automacao.dias` | — | `contatos.temperatura`, `atividades` (`sem_resposta`) |

### 2.2 Fluxos do proprietário (independentes de canal)

Hoje o proprietário não entra no app: é um `contato` com `papeis` = proprietário, e o corretor registra o que ele diz.
Os fluxos abaixo funcionam assim já; um canal próprio (portal do proprietário por token, WhatsApp) só troca o
`remetente.papel` de "corretor registrando" para "proprietario" e o `canal`, sem mudar verbo nem regra.

| Fluxo | Entrada e envelope | Verbo | Quem age | O corretor confirma | Canal novo |
|---|---|---|---|---|---|
| **Quer vender** (captação) | formulário da Página ou mensagem; Porteiro: `intencao` = `quer_vender_imovel` | `cadastrar` (contato com papel proprietário + negócio `venda_captacao` no marco `contato` + imóvel em `rascunho`) e `agendar` (visita de avaliação, "a confirmar") | Mensageiro | o imóvel (sempre rascunho, nunca público), a visita de avaliação, o preço | não (o formulário já existe) |
| **Avaliação e preço** | corretor registra a visita de avaliação | `avaliar` (o que falta para publicar; comparáveis da própria carteira) | Mensageiro | o preço é **sempre** do corretor com o proprietário; a IA não sugere valor | não |
| **Autorização de venda** | corretor sobe o documento (`autorizacoes_venda`) | `registrar` + `lembrar` (renovar antes do `fim`) | código | assinatura e condições (exclusividade, comissão, portais) | portal do proprietário para assinar [?] |
| **Autorização vencendo** | rotina `avisar_autorizacoes_vencendo` | `lembrar` + `avisar`; mensagem sugerida ao proprietário (`responder`, PA) | rotina, Mensageiro | o envio da mensagem | WhatsApp para enviar direto [WA] |
| **Retorno de visita** | visita feita com `visitas.compartilhar_com_proprietario` = sim | `resumir` (feedback dos visitantes, sem nome nem contato deles) → `enviar` ao proprietário (PA) | Mensageiro | o texto que vai ao proprietário | portal do proprietário [?] |
| **Decisão sobre proposta** | acordo proposto (`negociacao_acordo_proposto`) | `escalar` ao corretor com o resumo do acordo; a decisão do proprietário volta como `proposta_decidida` | Negociador (resumo), corretor | **tudo**: o corretor leva, o proprietário decide, o corretor registra | portal do proprietário para decidir [?] |
| **Contraproposta do proprietário** | corretor registra (`propostas.direcao` = proprietario) | `negociar` (o Negociador ajusta a escada; o mandato pode precisar de nova versão) | Negociador | mudança de mandato é **só** do corretor | portal do proprietário [?] |

O que **nunca** vai ao proprietário: dados pessoais dos compradores e visitantes, as conversas com eles, o teto estimado
do comprador e a comissão de outros negócios.

## 3. Indicadores de conversão

Regras gerais: só a conta do corretor; **coorte** para taxas (negócios **criados** no período e até onde chegaram),
**fluxo** para somas (o que aconteceu no período). Comparação **só com o período anterior do próprio corretor**
[existe em `numeros.ts`]. Sem dado, frase ("ainda sem visitas registradas"), nunca zero. Referência anônima da
plataforma: **[?]** (o isolamento proíbe comparar com outro corretor; uma média anônima de todas as contas exigiria
leitura fora do RLS, que hoje só existe para `vitrine_publica`).

| Indicador | Fórmula | Fonte | Hoje |
|---|---|---|---|
| **Anúncio → contato** | leads com origem `pagina` no período ÷ visitas à Página no período | `contatos` (criados, `origem_id` → `origens.canal`) ÷ `sinais_pagina` (`tipo` = visita) | **parcial**: só a Página inteira; sem imóvel, campanha nem Instagram |
| **Contato → visita** | negócios da coorte com `marco_max` ≥ `visita` ÷ negócios da coorte | `negocios` (`created_em`, `marco_max`, pipeline `compra`) | **sim** |
| **Visita → proposta** | coorte com `marco_max` ≥ `proposta` ÷ coorte com `marco_max` ≥ `visita` | `negocios.marco_max` | **sim** |
| **Proposta → venda** | coorte com `ganho_em` ÷ coorte com `marco_max` ≥ `proposta` | `negocios.ganho_em`, `marco_max` | **sim** (venda lenta: coorte de 90 dias é a leitura útil) |
| **Contato → venda (geral)** | coorte com `ganho_em` ÷ coorte | `negocios` | **sim** |
| **Tempo até o 1º contato** | mediana de (1º contato − chegada do lead) | portal: `conversas.primeira_resposta_humana_em − primeira_entrada_em`; formulário: 1ª `atividades` feita do contato − `contatos.created_em` | **parcial**: falta `contatos.primeiro_contato_em` (o `ultimo_contato_em` é sobrescrito) |
| **Vendido no mês** | soma e contagem dos negócios com `ganho_em` no mês | `negociacoes.valor_final_c`, senão `negocios.valor_estimado_c` | **sim** (com a ressalva do valor estimado) |
| **Comissão do mês** | soma da comissão dos ganhos no mês | `negocios.comissao_valor_c`, senão `comissao_pct × valor` | **sim** como "comissão fechada"; **não** existe "recebida" [?] |
| **Comissão prevista** | soma da comissão dos negócios abertos × probabilidade da etapa | `negocios` abertos, `etapas_funil.probabilidade` | **sim** (mostrar também sem ponderar) |
| Visitas feitas | atividades `visita` com `status` = feita no período | `atividades` | sim |
| Leads por origem | contagem por `origens.canal`/`campanha` | `contatos`, `negocios.origem_id` | sim |
| Decisões dos agentes aceitas sem mudança | aceitas sem edição ÷ decididas | `negociador_execucoes.aprovada_sem_edicao` (só Negociador) | parcial; demais agentes **[muda esquema]** (§ 8.3) |

**Filtros da seção Conversão:** período (7, 30, 90 dias, mês, personalizado), origem (`origens.canal`, `campanha`),
imóvel (`negocios.imovel_id`), categoria (`imoveis.tipo`, `finalidade`), faixa de preço (`imoveis.preco_c`),
temperatura, pipeline. Ressalva: negócio sem imóvel (comum em Novo e Atendimento) só entra no filtro por imóvel depois
de ganhar `imovel_id` — mostrar "N negócios sem imóvel" junto do filtro.

### 3.1 O funil de seis passos do mockup

| Passo do mockup | Conta | Fonte |
|---|---|---|
| viram seus anúncios | visitas à Página no período | `sinais_pagina` (`tipo` = visita) |
| entraram em contato | negócios de compra **criados** no período (a coorte) | `negocios.created_em` |
| marcaram visita | coorte com `marco_max` ≥ `visita` | `negocios.marco_max` |
| visitaram | coorte com `marco_max` ≥ `visitou` | `negocios.marco_max` (o marco `visitou` vem da visita marcada como feita) |
| fizeram proposta | coorte com `marco_max` ≥ `proposta` | `negocios.marco_max` |
| compraram | coorte com `ganho_em` | `negocios.ganho_em` |

Duas taxas a mais, além da tabela acima:

| Indicador | Fórmula | Fonte | Hoje |
|---|---|---|---|
| **Marcou visita → visitou** (comparecimento) | coorte com `marco_max` ≥ `visitou` ÷ coorte com `marco_max` ≥ `visita` | `negocios.marco_max`; conferência: `atividades` `visita` com `status` = feita ÷ feita + `nao_compareceu` | **sim** |
| **Visita → venda** | coorte com `ganho_em` ÷ coorte com `marco_max` ≥ `visitou` | `negocios` | **sim** |

O passo "viram seus anúncios" fica de fora da coorte: visita à Página não tem pessoa nem negócio, então a primeira
passagem é uma razão entre contagens do mesmo período, não uma coorte. O mockup deve dizer "visitas à Página" enquanto o
Instagram e os portais não tiverem alcance guardado (item 4 abaixo).

### 3.2 No Início (celular)

As **quatro taxas do mockup ficam**: contato → venda, anúncio → contato, contato → visita, visita → venda. Junto delas,
vendido no mês, comissão fechada no mês e comissão prevista. Tempo até o 1º contato, comparecimento e o resto ficam a um
toque, na seção Conversão. Visita → venda é instável com poucos negócios, mas a regra abaixo resolve isso; não precisa
trocar no mockup.

### 3.3 Amostra pequena (vale para toda taxa)

| Denominador no período | Como aparece |
|---|---|
| 0 | frase: "Ainda sem visitas neste período" (o texto nomeia o denominador) |
| 1 a 9 | fração, sem porcentagem: "2 de 6" e a etiqueta "poucos casos" |
| 10 ou mais | porcentagem com uma casa decimal e a fração ao lado em letra menor |

Taxas que terminam em venda (proposta → venda, visita → venda, contato → venda) usam por padrão a coorte de **90 dias**,
porque a venda leva semanas; com 30 dias a coorte ainda está aberta e a taxa sai baixa. Comparação com o período
anterior só aparece quando os dois períodos têm denominador ≥ 10.

**O que falta no esquema para o funil completo [muda esquema]:**
1. `sinais_pagina` sem `imovel_id`, `origem_id`/`campanha`: anúncio → contato por imóvel e por campanha é impossível.
2. `contatos.primeiro_contato_em` (gravado uma vez, em P4).
3. Data de cada marco do negócio (hoje só `etapa_desde` e `marco_max`): sem ela não há "tempo entre etapas"; ou uma
   tabela `marcos_negocio`, ou confirmar se a `linha_do_tempo` já guarda a mudança de etapa e ler dali.
4. Alcance do Instagram (impressões por peça) não é guardado; "anúncio" no Instagram só entra pela origem do lead.
5. Comissão recebida (data e valor), se "comissão do mês" for caixa e não fechamento.

## 4. O envelope

### 4.1 Quem preenche o quê

O **código** preenche tudo o que já sabe (quem, canal, origem, referências, idempotência). A **IA** só preenche os
campos fechados (`intencao`, `tipo_acao`, `urgencia`, `sensibilidade`, `destino`) e o `resumo`. Assim o Porteiro não
inventa id, valor nem conta, e um erro de classificação nunca muda **onde** algo é gravado.

### 4.2 Campos

| Campo | Quem | Por quê (uma linha) |
|---|---|---|
| `versao` | código | o formato vai evoluir; leitor antigo recusa o que não conhece |
| `chave_idempotencia` | código | `evento_fonte.tipo + id` (ou rotina + alvo + dia): a mesma entrada nunca gera duas ações |
| `recebido_em` | código | ordena e mede o tempo de resposta |
| `remetente.papel` | código | visitante, cliente, proprietário, corretor, negociador humano, rotina, meu agente: decide o que o verbo pode fazer |
| `remetente.contato_id` / `usuario_id` | código | quem é, quando se sabe; nunca vem da IA |
| `canal` | código | onde chegou; o mesmo verbo responde por canais diferentes |
| `origem` | código | `origens.canal` + `campanha`: atribuição do funil |
| `evento_fonte` | código | o evento do manifesto ou a rotina que gerou a entrada (rastro e desfazer) |
| `refs` | código | contato, imóvel, negócio, negociação, proposta, atividade, seleção, conversa: o alvo da ação |
| `entrada_ref` | código | ponteiro para o texto original (`mensagens.id`, `atendente_mensagens.id`), que não é copiado para o envelope |
| `intencao` | IA | o que a pessoa quer (lista fechada, § 4.3) |
| `tipo_acao` | IA (ou regra) | o verbo do que deve ser feito (§ 5) |
| `urgencia` | IA | agora, hoje, esta_semana, sem_pressa: ordena "Para você" e o prazo |
| `confianca` | medida | probabilidade do classificador nativo; **ausente** quando a classificação foi por texto (§ 9.1) |
| `sensibilidade` | IA + código | preço, desconto, comissão, dado pessoal, jurídico, documental, financiamento, agressividade: qualquer uma restringe o "faz sozinho" |
| `destino` | IA, corrigido pelo código | mensageiro, negociador, humano, nenhum; o código força `humano` quando a regra manda (§ 5.3) |
| `prazo_ate` | código, a partir da `urgencia` | quando a ação vence; vira `eventos.agendar` se precisar lembrar |
| `resumo` | IA | até 280 caracteres, sem valores do mandato; é o texto do cartão |
| `classificado_por` | código | `porteiro` (IA), `regra` (sem IA) ou `rotina`, com slot e versão das instruções: auditoria e custo |

### 4.3 Listas fechadas

- `intencao`: `interesse_imovel`, `pedir_informacao`, `pedir_visita`, `remarcar_visita`, `falar_preco`,
  `fazer_oferta`, `aceitar_condicao`, `objecao`, `financiamento`, `documentacao`, `quer_vender_imovel`,
  `reclamacao`, `desistir`, `pedir_pessoa`, `social` (obrigado, ok), `spam`, `outra`.
- `canal`: `pagina`, `ficha_imovel`, `formulario`, `atendente_site`, `portal_cliente`, `selecao`, `link_rastreado`,
  `app`, `mcp`, `rotina`, `importacao`, `whatsapp` [WA], `instagram_dm` [WA].
- `remetente.papel`: `visitante`, `cliente`, `proprietario`, `corretor`, `negociador_humano`, `meu_agente`, `rotina`.

### 4.4 JSON Schema (o que a IA devolve)

A IA devolve só esta parte; o código junta com a parte dele e valida o todo antes de seguir.

```json
{
  "type": "object",
  "additionalProperties": false,
  "required": ["intencao", "tipo_acao", "urgencia", "sensibilidade", "destino", "resumo"],
  "properties": {
    "intencao": { "enum": ["interesse_imovel","pedir_informacao","pedir_visita","remarcar_visita","falar_preco","fazer_oferta","aceitar_condicao","objecao","financiamento","documentacao","quer_vender_imovel","reclamacao","desistir","pedir_pessoa","social","spam","outra"] },
    "tipo_acao": { "enum": ["responder","qualificar","cadastrar","atualizar","agendar","lembrar","avisar","enviar","pesquisar","avaliar","resumir","registrar","negociar","reativar","publicar","escalar","ignorar"] },
    "urgencia": { "enum": ["agora","hoje","esta_semana","sem_pressa"] },
    "sensibilidade": { "type": "array", "uniqueItems": true, "items": { "enum": ["preco","desconto","comissao","dado_pessoal","juridico","documental","financiamento","agressividade"] } },
    "destino": { "enum": ["mensageiro","negociador","humano","nenhum"] },
    "resumo": { "type": "string", "maxLength": 280 }
  }
}
```

### 4.5 Envelope completo (exemplos)

Cliente pede desconto pelo portal:

```json
{
  "versao": 1,
  "chave_idempotencia": "acao_cliente_recebida:98213",
  "recebido_em": "2026-12-17T14:02:11-03:00",
  "remetente": { "papel": "cliente", "contato_id": 512 },
  "canal": "portal_cliente",
  "origem": { "origem_id": 7, "canal": "instagram", "campanha": "apto-asa-norte" },
  "evento_fonte": { "tipo": "acao_cliente_recebida", "id": 98213 },
  "refs": { "contato_id": 512, "imovel_id": 88, "negocio_id": 301, "negociacao_id": 44, "conversa_id": 640 },
  "entrada_ref": { "tabela": "mensagens", "id": 77120 },
  "intencao": "falar_preco",
  "tipo_acao": "negociar",
  "urgencia": "hoje",
  "confianca": 0.91,
  "sensibilidade": ["preco", "desconto"],
  "destino": "negociador",
  "prazo_ate": "2026-12-17T20:00:00-03:00",
  "resumo": "Pede 10% de desconto no apartamento da Asa Norte; diz que tem outra opção no bairro.",
  "classificado_por": { "nivel": "porteiro", "slot": "porteiro", "instrucoes": "porteiro-v1" }
}
```

Proprietário escreve pelo formulário querendo vender (vira captação, decide o Mensageiro):

```json
{
  "versao": 1, "chave_idempotencia": "lead_recebido:5531", "recebido_em": "2026-12-17T09:40:00-03:00",
  "remetente": { "papel": "visitante" }, "canal": "formulario",
  "origem": { "origem_id": 1, "canal": "pagina", "campanha": null },
  "evento_fonte": { "tipo": "lead_recebido", "id": 5531 }, "refs": {},
  "entrada_ref": { "tabela": "lead_recebido", "id": 5531 },
  "intencao": "quer_vender_imovel", "tipo_acao": "cadastrar", "urgencia": "hoje", "confianca": 0.84,
  "sensibilidade": ["dado_pessoal"], "destino": "mensageiro", "prazo_ate": "2026-12-17T18:00:00-03:00",
  "resumo": "Quer vender casa de 3 quartos no Lago Sul e pede avaliação.",
  "classificado_por": { "nivel": "porteiro", "slot": "porteiro", "instrucoes": "porteiro-v1" }
}
```

Rotina (sem IA):

```json
{
  "versao": 1, "chave_idempotencia": "rotina:proposta_vencendo:propostas:912:2026-12-17",
  "recebido_em": "2026-12-17T06:00:00-03:00", "remetente": { "papel": "rotina" }, "canal": "rotina",
  "evento_fonte": { "tipo": "regras_diarias", "id": null }, "refs": { "negociacao_id": 44, "proposta_id": 912 },
  "intencao": "outra", "tipo_acao": "lembrar", "urgencia": "hoje", "sensibilidade": ["preco"],
  "destino": "nenhum", "prazo_ate": "2026-12-18T12:00:00-03:00",
  "resumo": "Proposta da negociação NEG-44 vence amanhã ao meio-dia.",
  "classificado_por": { "nivel": "regra", "regra": "proposta_vencendo" }
}
```

## 5. Catálogo de `tipo_acao`

### 5.1 Os verbos

Permissão: **FS** faz sozinho · **PA** pergunta antes · **H** sempre humano (fixo) · **N** nunca. O padrão está em
negrito; o corretor muda só o que não é fixo (Ajustes › Agentes, como hoje em `agentes_conta.permissoes`).

| Verbo | Executa | Parâmetros exigidos | O código valida antes | Permissão | Nunca | Vira `escalar` quando |
|---|---|---|---|---|---|---|
| `responder` | Mensageiro | `refs.contato_id` ou conversa do Atendente, texto, fontes citadas | texto sem valor fora das fontes liberadas; sem preço diferente do publicado; sem mandato; canal aberto; limite diário | **FS** para visitante (Atendente, como hoje); **PA** para cliente | prometer preço, desconto, disponibilidade, visita confirmada | sensibilidade preço/jurídico/agressividade; pergunta sem resposta nas fontes |
| `qualificar` | Mensageiro | contato, campo a perguntar ou preencher (`perfil_busca`) | uma pergunta por vez; não repete o que já se sabe | **FS** perguntar; **PA** gravar temperatura | perguntar renda ou documento | cliente recusa ou irrita-se |
| `cadastrar` | Mensageiro | tipo (contato, imóvel rascunho, captação), campos mínimos | duplicado por telefone/e-mail junta; LGPD; imóvel nasce `rascunho`, nunca público | **FS** contato vindo de formulário (como hoje); **PA** imóvel | publicar imóvel; definir preço | dado conflita com cadastro existente |
| `atualizar` | Mensageiro | alvo, campos | só campos não sensíveis (próximo passo, perfil de busca, etiquetas) | **PA** | mudar preço, comissão, etapa para ganha/perdida, mandato | mudança em campo sensível |
| `agendar` | Mensageiro | contato, tipo (visita, retorno), janela proposta | horário dentro de `horario_atendimento`; sem conflito na agenda; visita do cliente nasce "a confirmar" | **PA** (sempre "a confirmar") | confirmar visita em nome do corretor | conflito de agenda; imóvel não ativo |
| `lembrar` | código / Mensageiro | alvo, quando, texto | idempotente por (`regra_chave`, `regra_alvo`) | **FS** | — | — |
| `avisar` | código | destinatário (corretor ou negociador humano), texto, rota | notificação só para quem tem acesso ao alvo | **FS** | avisar cliente de algo interno | — |
| `enviar` | Mensageiro | contato, o que (imóvel, seleção, link do portal), canal | imóvel público; item vai a `itens_cliente`; link rastreado | **PA** | enviar imóvel não publicado ou dado de outro cliente | contato sem consentimento |
| `pesquisar` | Mensageiro | critérios (do `perfil_busca` ou da pergunta) | só imóveis da conta; para cliente, só públicos | **FS** (resultado vai ao corretor ou vira `enviar`) | ler outra conta | nada compatível → `avisar` |
| `avaliar` | Mensageiro (lead, imóvel) · Negociador (proposta) | alvo, critério (temperatura, "o que falta para publicar", proposta x mandato) | só produz juízo e motivo; não muda nada | **FS** | decidir preço | proposta fora do mandato → Negociador ou humano |
| `resumir` | Mensageiro | alvo (conversa, negócio) | sem mandato no texto se o destino é o cliente | **FS** | — | — |
| `registrar` | código | alvo, fato (abriu link, reagiu, visitou) | só fato observado | **FS** | — | — |
| `negociar` | Negociador | negociação, entrada do comprador | as 7 garantias da spec 10.9.7 | conforme `mandatos_negociacao.autonomia` (**PA** padrão); aceite **H**; abaixo do recuo **N** | revelar recuo, alvo, BATNA | os gatilhos da spec 10.9.5 |
| `reativar` | Mensageiro | contato frio, motivo | intervalo mínimo entre tentativas; consentimento | **PA** | insistir depois de recusa | — |
| `publicar` | Mensageiro (Estúdio) | peça, quando | peça aprovada (`pecas.aprovada_em`); Instagram conectado | **H** (aprovar é do corretor; depois, agendar é FS) | publicar sem aprovação | erro da Meta |
| `escalar` | — | motivo, sugestão, opções | — | — | — | é o próprio verbo: leva à decisão humana (§ 7) |
| `ignorar` | código | motivo (spam, duplicado, social) | nunca para cliente identificado com negócio aberto (vira `registrar`) | **FS** | ignorar `pedir_pessoa` | — |

### 5.2 Regras que valem para todo verbo

1. **Sensibilidade manda:** com `preco`, `desconto` ou `comissao`, só `negociar` (dentro do mandato) ou `escalar`.
   Com `juridico`, `documental` ou `agressividade`, `escalar` sempre.
2. **Papel manda:** visitante só recebe `responder`, `pesquisar`, `cadastrar` (quando deixa o contato). Proprietário
   e decisões dele vão sempre ao corretor.
3. **Um atendente por vez** (spec 10.9.4): enquanto o Negociador ou o corretor conduz a conversa, o Mensageiro não responde nela.
4. **Desligado é desligado:** agente desligado ou slot indisponível → a entrada vira tarefa para o corretor
   (como hoje: "a mensagem sempre vira tarefa").
5. **Limite diário** por agente (`agentes_conta.limite_dia`): ao bater, `escalar` com o motivo "limite do dia".

### 5.3 Baixa confiança

| Situação | O que acontece |
|---|---|
| `confianca` ≥ 0,8 (medida) | segue o `tipo_acao` com a permissão normal |
| 0,5 ≤ `confianca` < 0,8 | o Mensageiro reclassifica lendo a entrada inteira; nada de FS em verbo que fala com o cliente |
| `confianca` < 0,5 | `escalar` com o resumo e as duas leituras mais prováveis como opções |
| sem `confianca` (classificação por texto) | trata como a faixa do meio: pode seguir, nunca FS em `responder`, `enviar`, `reativar` |
| Porteiro e Mensageiro discordam em verbo sensível | `escalar` |
| JSON inválido ou fora do schema | não age; `escalar` com "não entendi" e conta em `conversas.nao_entendidas` |

Os limiares 0,5 e 0,8 são ponto de partida **[?]**; a régua só vale para a confiança **medida** (o SDK não devolve
número na classificação por texto, de propósito).

### 5.4 Núcleo do MVP

O mínimo que fecha o fluxo de ponta a ponta com o que o código já tem (formulário, portal, seleção, regras prontas,
Negociador, Atendente do site):

| Verbo | Entra | Motivo |
|---|---|---|
| `registrar` | **primeiro** | sem IA; já existe como linha do tempo; é a base do "fizeram hoje" |
| `lembrar` | **primeiro** | as 5 regras prontas já criam tarefas; só passam a sair pelo envelope |
| `avisar` | **primeiro** | já existe como notificação dos eventos |
| `escalar` | **primeiro** | é o "Para você"; sem ele nenhum outro verbo pode pedir aprovação |
| `responder` | **primeiro** | o Atendente do site já responde; o portal ganha a resposta sugerida (PA) |
| `cadastrar` | **primeiro** | o formulário já cria o contato; só ganha a marca e o Desfazer |
| `negociar` | **primeiro** | o Negociador já existe; só passa a receber o envelope |
| `ignorar` | **primeiro** | spam e "obrigado" não podem virar tarefa para o corretor |
| `agendar` | depois (2ª leva) | o pedido de visita pelo portal já existe; falta o "a confirmar" com checagem de agenda |
| `enviar` | depois (2ª leva) | envios já existem, mas o agente enviar sozinho pede regra de consentimento conferida |
| `qualificar` | depois (2ª leva) | exige o Mensageiro conversando com o cliente no portal; hoje só o Atendente conversa |
| `resumir` | depois (2ª leva) | o "resumir com IA" da ficha já existe; vira verbo quando o Mensageiro existir |
| `avaliar` | depois (2ª leva) | temperatura por regra já roda; a versão por IA vem com o Mensageiro |
| `atualizar` | depois (3ª leva) | mexe em cadastro; só com o Desfazer provado nos verbos anteriores |
| `pesquisar` | depois (3ª leva) | casamento de imóvel com cliente é Onda 2 no EdA |
| `reativar` | depois (3ª leva) | fala com cliente frio por iniciativa própria; precisa de canal de saída além do portal |
| `publicar` | depois (3ª leva) | depende do Instagram conectado (#30) |

## 6. Negociador

**Entra** (todos já existem como gatilho ou evento, exceto o último):

| Vem de | Gatilho | Envelope |
|---|---|---|
| Porteiro | mensagem do portal com intenção `falar_preco`/`fazer_oferta`/`objecao` e negociação aberta | `tipo_acao` = `negociar`, `destino` = negociador |
| código | reação `conversar_preco`; oferta registrada ou feita no portal; negócio na etapa Proposta | regra, sem IA (hoje: `negociador-entrada.ts`) |
| Mensageiro | o cliente volta a falar de preço numa conversa que ele atendia | `negociar` com o `resumo` da conversa como instrução |
| corretor | "Fazer agora" / pede sugestão na negociação | `negociar`, remetente corretor |
| rotina [novo] | proposta do comprador sem resposta há N horas dentro da validade | `negociar` com `urgencia` = hoje |

**Recebe:** o envelope (para saber por que entrou) + o contexto da spec 10.9.8 (mandato marcado como sigiloso,
escada de propostas, últimas 30 mensagens, objeções, imóvel). O Porteiro e o Mensageiro **nunca** recebem o
mandato; o Negociador **nunca** o devolve no `resumo`.

**Devolve:** o JSON da spec 10.9.8 que já existe (`movimento`, `contraproposta`, `mensagem`, `passar_ao_corretor`,
`motivo`), mais, por fora, o envelope de saída: `responder` (mensagem ao cliente, depois das garantias),
`avaliar` (objeção e teto estimado, para o corretor) ou `escalar` (acordo à vista, limite, ZOPA inexistente). O
registro continua em `negociador_execucoes`.

**Sai:** acordo proposto → `escalar` ao corretor (aceite **H**); cliente desiste de negociar e volta a buscar imóveis
→ devolve ao Mensageiro (`pesquisar`); encerrada → `registrar`.

## 6A. Contrato por persona

### 6A.1 Saída do Mensageiro (plano de ação)

O Mensageiro recebe o envelope e a entrada e devolve **um plano**; o código valida cada passo (§ 5.1) e decide, pela
permissão, se executa ou escala. O texto e os parâmetros são proposta; ids e valores são conferidos contra o banco.

```json
{
  "type": "object",
  "additionalProperties": false,
  "required": ["passos", "precisa_aprovacao", "motivo"],
  "properties": {
    "passos": {
      "type": "array", "minItems": 1, "maxItems": 3,
      "items": {
        "type": "object",
        "additionalProperties": false,
        "required": ["tipo_acao", "parametros"],
        "properties": {
          "tipo_acao": { "enum": ["responder","qualificar","cadastrar","atualizar","agendar","lembrar","avisar","enviar","pesquisar","avaliar","resumir","registrar","negociar","reativar","escalar","ignorar"] },
          "parametros": {
            "type": "object",
            "additionalProperties": false,
            "properties": {
              "texto": { "type": "string", "maxLength": 1200 },
              "campo": { "type": "string", "maxLength": 60 },
              "valor": { "type": "string", "maxLength": 300 },
              "quando": { "type": "string", "format": "date-time" },
              "imovel_codigos": { "type": "array", "maxItems": 6, "items": { "type": "string", "maxLength": 20 } },
              "tipo_envio": { "enum": ["imovel","selecao","link_portal"] },
              "instrucao_negociador": { "type": "string", "maxLength": 400 }
            }
          },
          "fontes_citadas": { "type": "array", "items": { "enum": ["imoveis_publicos","pagina","bairros","perguntas_respostas","ficha_contato","historico_conversa"] } }
        }
      }
    },
    "precisa_aprovacao": { "type": "boolean" },
    "motivo": { "type": "string", "maxLength": 280 },
    "confianca_verbal": { "enum": ["alta","media","baixa"] }
  }
}
```

- `precisa_aprovacao` só **endurece**: se o Mensageiro pede aprovação, o código escala mesmo com FS; se ele diz que
  não precisa, o código ainda aplica a permissão e as regras de § 5.2.
- `confianca_verbal` nunca é comparada com os limiares de § 5.3 (régua diferente); serve só para escalar quando "baixa".
- `fontes_citadas`: o código confere que cada fonte está liberada para aquele agente; fonte não liberada = escala.

### 6A.2 Passagem ao Negociador

O que o Porteiro e o Mensageiro mandam quando o destino é o Negociador. **Sem mandato** (nenhum dos dois o lê).

| Campo | Quem preenche | Para quê |
|---|---|---|
| `envelope` | código | por que entrou (verbo, intenção, sensibilidade, refs) |
| `negociacao_id` | código | a negociação aberta do negócio; sem ela, o código abre pela regra de 10.9.4 ou escala |
| `motivo_entrada` | código | `fala_preco`, `oferta`, `objecao`, `conversar_preco`, `etapa_proposta`, `proposta_sem_resposta`, `pedido_corretor` |
| `trecho_cliente` | código (cópia da mensagem, marcada como texto de terceiro) | a frase que disparou |
| `valor_citado_c` | código (extraído da oferta registrada; nunca da IA) | a oferta do comprador, quando houver |
| `instrucao` | Mensageiro (`instrucao_negociador`, até 400 caracteres) ou corretor | o contexto da conversa: "voltou a falar de preço depois da visita; tem outra opção no bairro" |
| `perfil_comprador` | código | `perfil_busca`, temperatura e motivo |

### 6A.3 Resumo por persona

| Persona | Recebe | Devolve | Contexto liberado | Nunca vê |
|---|---|---|---|---|
| **Porteiro** | a entrada (texto curto) + o que o código já sabe (papel, canal, refs) | campos fechados do envelope (§ 4.4) | a própria entrada; nome do imóvel citado | mandato, comissão, outras conversas, dados de outros contatos |
| **Mensageiro** | envelope + entrada + ficha do contato + imóveis públicos | plano de ação (§ 6A.1) | imóveis da conta (públicos para o cliente), Página, bairros, perguntas e respostas, ficha e histórico **daquele** contato | mandato (recuo, alvo, BATNA), comissão, notas privadas, outros clientes, outra conta |
| **Negociador** | passagem (§ 6A.2) + contexto da spec 10.9.8 | JSON da spec 10.9.8 + envelope de saída | mandato (como sigiloso), escada de propostas, 30 últimas mensagens, objeções, imóvel | dados de outros clientes, comissão, notas privadas; e nunca devolve o mandato em texto |
| **Meu agente** (externo) | o que as ferramentas MCP devolvem ao token do corretor | chamadas às rotas | o que o corretor vê | mandato pelas ferramentas (já é assim); conta a que o corretor não tem acesso |

## 7. Rotinas no mesmo envelope

Toda rotina gera envelopes com `remetente.papel` = rotina e `classificado_por.nivel` = regra (sem Porteiro: a rotina
já sabe o verbo).

| Rotina | Quando | Envelope gerado | Hoje |
|---|---|---|---|
| 1. Lead novo | `lead_recebido` | `lembrar` "responder" (prazo = `prazo_primeiro_atendimento_min`) + `avisar` | [existe] |
| 2. Sem resposta em N dias | diária | `lembrar` + `reativar` (sugestão de mensagem, PA) | [existe], sugestão [novo] |
| 3. Visita amanhã | agendada por `eventos.agendar` (`lembrete_visita`) | `lembrar` ao corretor; `avisar` ao cliente no portal [novo] | [existe] |
| 4. Proposta que vence | diária | `lembrar`; se o Negociador conduz, `negociar` | [existe], `negociar` [novo] |
| 5. Negócio ganho | `negociacao_encerrada` ganha | `lembrar` "pedir indicação e depoimento" + `responder` sugerido (PA) | [existe] |
| Temperatura | diária (`reclassificar_contatos`) | `avaliar` (regra) | [existe] |
| Autorização vencendo | diária | `lembrar` + `avisar` | [existe] |
| Visita sem feedback | diária, visita feita há 1 dia | `lembrar` "registrar o retorno" + `qualificar` | [novo] |
| Seleção não aberta | diária, enviada há 2 dias sem clique | `lembrar` + `reativar` (PA) | [novo] |
| Cliente abriu o link | `link_clicado` | `registrar` + `avisar` | [existe] |
| Imóvel novo compatível | ao publicar imóvel | `pesquisar` clientes com `perfil_busca` compatível → `enviar` (PA) | Onda 2 no EdA |
| Resumo semanal | semanal | `resumir` para o corretor | Onda 2 no EdA |
| Renovar Instagram | diária | fora do envelope (manutenção, sem decisão) | [existe] |

## 8. Escalada ao humano e registro

### 8.1 Cartão de "Para você" (decisões)

| Campo | De onde |
|---|---|
| etiqueta do agente | `classificado_por` / quem executou (Mensageiro, Negociador, Rotina) |
| título | verbo + alvo ("Responder a Ana sobre o apto da Asa Norte") |
| resumo | `envelope.resumo` |
| o que o agente sugere | texto pronto e, quando houver, valores (só o valor da contraproposta, nunca o mandato) |
| por que parou | regra de § 5.2/5.3 ou da spec 10.9.5, em frase |
| prazo | `prazo_ate` e a `urgencia` |
| opções | **Enviar** (executa a sugestão como está) · **Mudar** (edita e executa) · **Ver** (abre o alvo) · **Assumir** (o corretor conduz; o agente para naquela conversa) · descartar |

Ordem: `urgencia`, depois `prazo_ate`. O bloco "N decisões esperam você" do Início é a contagem disto.

### 8.2 "Os agentes fizeram hoje" e o Desfazer

Cada linha: marca do agente, verbo, alvo, quando, e o botão Desfazer enquanto valer.

| Verbo | Desfazer faz | Janela |
|---|---|---|
| `cadastrar` contato | remove (soft delete) se ninguém mexeu depois | 24 h |
| `atualizar` | volta os campos ao valor anterior | 24 h |
| `lembrar` / `agendar` | cancela a atividade e o `eventos.agendar` | até o horário |
| `registrar` | apaga a linha da linha do tempo | 24 h |
| `enviar` | revoga o link ou a seleção (a mensagem já saiu) | enquanto o link valer |
| `responder` | **não desfaz** (a mensagem saiu); por isso FS só para visitante | — |
| `negociar` | **não desfaz** o que saiu; só existe FS com mandato e autorização do proprietário | — |

### 8.3 Onde isso mora [muda esquema]

Hoje o rastro está espalhado: `atividades.criada_por_agente`, `linha_do_tempo.autor_papel`, `negociador_execucoes`,
`atendente_mensagens`. Para a marca única e o Desfazer, propõe-se **uma** tabela `acoes_agente` (segregada,
restrita): envelope, verbo, nível, estado (`proposta`, `executada`, `escalada`, `recusada`, `desfeita`, `falhou`),
quem decidiu e quando, o efeito (ids criados ou valores anteriores, para desfazer), `chave_idempotencia` única. O
`negociador_execucoes` continua como detalhe do Negociador.

## 9. Encaixe na plataforma (SDK 111)

| Peça | Como | Conferido em |
|---|---|---|
| **Porteiro** | `req.ia.classificar` num slot custom de base `classificador` (devolve `confianca` medida) com perguntas `escolha` para `intencao`, `tipo_acao`, `urgencia`, `destino` e `sim_nao` por sensibilidade; o `resumo` vem de uma `consultar` curta no slot `barato`. Sem `classificador` configurado: `classificarPorTexto` no `barato`, **sem** número de confiança (§ 5.3) | `ia.md` § Classificação |
| **Mensageiro** | `req.ia.consultar` com JSON Schema do plano de ação (verbo, parâmetros, texto), slot custom de base `normal`; `estadoSlot` antes, para degradar | `ia.md` §§ 2, 5 |
| **Negociador** | slot `negociador` (base `poder`) que já existe | manifesto |
| **Entradas anônimas** | `wh` → evento → listener: o handler de `wh` não usa `req.dados` em app segregada, então o Porteiro roda no listener (como `lead_recebido` já faz) | `wh.md` § Registrar handler |
| **Trabalho sem pressa** | `classificarAsync`/`consultarAsync` com `aoConcluir` (evento de volta) para rotinas e reclassificação | `ia.md` § Modo assíncrono |
| **Prazos e lembretes** | `req.eventos.agendar` (one-shot; também aceita `recorrencia` cron, granularidade de minuto) | `barramento.md` § Agendamento |
| **Rotinas** | `rotinas` diária, semanal ou mensal, idempotentes | `rotinas.md` |
| **Avisos** | eventos segregados por conta, só com ids (sem valores do mandato) | `barramento.md` § Eventos segregados |
| **Meu agente (MCP)** | entra como `canal` = `mcp`, `remetente.papel` = `meu_agente`; as rotas que ele chama passam pelas mesmas validações | `mcp.md` |

**Conflitos e perguntas (não contornar):**

1. **Agente como "usuário de serviço" [?].** Ver § 9.1: os dois modos lado a lado. Recomendação: modo A para
   Porteiro e Mensageiro; modo B só onde o raciocínio já é de fora (Meu agente) ou se o dono quiser o Negociador fora.
2. **Decisões pelo MCP [?].** O token do Meu agente age como o corretor: se a rota de decidir "Para você" for
   ferramenta, o agente externo do corretor aprova envio de contraproposta. Proposta: decidir verbo sensível **não**
   vira ferramenta MCP (declarar como `auxiliar_de_tela`); consultar a fila, sim.
3. **Recorrência menor que um dia.** O EdA § 11 lista como limite, mas o SDK 111 documenta `eventos.agendar` com
   `recorrencia` cron por minuto. Precisa conferir na instância antes de usar; se valer, o EdA está desatualizado.
4. **WhatsApp** (P-31, P-32): todo o desenho acima é independente de canal; `canal` = `whatsapp` só passa a existir
   quando o SDK permitir.
5. **Classificador TypeSafe:** o slot `classificador` depende de o admin da instância configurar o provedor; sem
   ele, o Porteiro roda pelo texto e perde a confiança medida.

### 9.1 Dois modos de rodar uma persona

O dono pediu personas usadas por conexão de API, como usuários de serviço. Os dois modos, para escolher sabendo o custo:

| | **A. Dentro do app** (recomendado para Porteiro e Mensageiro) | **B. Usuário de serviço** (persona com token, por rotas/MCP) |
|---|---|---|
| Onde roda o raciocínio | listener, rotina ou rota do app, por `req.ia.classificar`/`consultar` com JSON Schema | fora do app: um cliente de IA (Claude, ChatGPT, outro serviço) com o token da persona |
| Identidade | rótulo gravado em cada ação (`classificado_por`, autor em `acoes_agente`) | usuário da plataforma, tipo `externo`, membro da conta do corretor, com role própria; aparece como autor de verdade |
| Quem cria | nada a criar; o corretor liga e desliga em Ajustes › Agentes | quem tem a alçada "Usuários" cria o usuário e emite o token, **por persona e por conta** (o corretor não emite: S3, pedido ao shell); conta com vários membros exige a política "permite contas multi-usuário" (D-108), como o negociador humano |
| Como recebe o envelope | o próprio código monta e passa | **puxa**: `GET /agentes/fila?persona=…` (rota nova, devolve envelopes pendentes da conta, só os do papel dele) — ou **escuta**: stream SSE do shell com ticket efêmero (`POST /api/shell/eventos/sse-ticket` por Bearer, `barramento.md` § Stream SSE), evento segregado com `destinatarios` = o usuário da persona, só com ids; depois lê o envelope pela rota |
| Como devolve | o código recebe o JSON e valida | `POST /agentes/acoes/:id/plano` com o **mesmo** JSON Schema do § 6A.1 (ou o do Negociador, spec 10.9.8); a rota valida e executa ou escala |
| Roles (manifesto, `roles_externos`) | — | `porteiro` (só lê a fila e grava a classificação), `mensageiro` (fila + plano), `negociador` (**já existe**: lê o mandato só em leitura e nunca envia abaixo do recuo nem aceita o acordo) **[muda manifesto]** |
| O que o código valida | §§ 5.1 a 5.3, 6A, as 7 garantias de 10.9.7, permissões, limite diário, idempotência | **exatamente o mesmo**, na rota que recebe o plano: a validação mora na rota, não no agente |
| IA | `req.ia` (regra do `CLAUDE.md`), custo no slot da app, `estadoSlot` para degradar | fora do `req.ia`: **quebra a regra "IA só por `req.ia.consultar`"**; o custo e o modelo saem do controle da instância e do log de IA; o dono teria de mudar a regra |
| Sigilo | o mandato só entra no slot `negociador`, dentro do app | o mandato sai da instância para o provedor do cliente de IA da persona Negociador; o role `negociador` já permite ler, mas hoje quem lê é uma pessoa |
| Latência | na hora (listener) | depende do agente puxar ou escutar; resposta ao visitante na Página fica lenta |
| O SDK 111 permite hoje | sim, tudo | usuário externo com role e token: **sim**; SSE com ticket para agentes: **sim**; rotas novas de fila e plano: **sim**, são rotas da app. **Não** permite: o corretor emitir o token da persona (S3); app criar usuário sozinha para cada conta (a criação é da alçada "Usuários") |

**Dá para misturar.** Porteiro e Mensageiro dentro (modo A: volume alto, barato, resposta na hora); **Meu agente**
fora (modo B, já é assim); o **Negociador** pode rodar dentro (como hoje) ou fora como usuário com o role
`negociador` que já existe, porque as garantias estão na rota de envio e valem igual para o negociador humano. Se o
dono quiser um só modo para todos, o modo A é o único que cumpre as regras atuais sem pedido ao shell.

## 10. Diferenças para o que existe hoje

| Hoje | Proposta |
|---|---|
| Agentes por **função** (Negociador, Atendente do site, Mensageiro do WhatsApp, Meu agente) | Agentes por **nível** (Porteiro, Mensageiro, Negociador) + Meu agente externo |
| Atendente do site responde sozinho no slot `atendente` (barato) | a resposta passa a ser verbo `responder` do Mensageiro (normal); custo maior por resposta [?] |
| Gatilhos do Negociador por regra e lista de palavras (`falaDePreco`) | o Porteiro classifica `falar_preco`; a lista fica como reserva quando o slot não responde |
| Permissões por agente em `agentes_conta.permissoes` (ações próprias de cada um) | permissões por **verbo**, na mesma coluna (chaves = `tipo_acao`) |
| Rastro em quatro lugares | `acoes_agente` única [muda esquema] |
| "Precisa de você" (EdA 5.1) | "Para você" com Enviar / Mudar / Ver / Assumir e "fizeram hoje" com Desfazer |
| 5 etapas padrão com qualificado e documentação à parte | 5 rótulos que agrupam os 11 marcos (nada some do esquema) |

**Conflito de nomes — proposta (decisão do dono [?]):**
- **Mensageiro** passa a ser o **nível normal**, que atende em **qualquer canal** (Página, portal, e o WhatsApp quando
  existir). O WhatsApp deixa de ser um agente e vira um canal.
- O **Atendente do site** vira o **rosto público do Mensageiro na Página** (nome, saudação e fontes configuráveis,
  como hoje), não um agente separado.
- O **Organizador** do mockup (cadastra, lembra, avisa) **some dentro do Mensageiro** (`cadastrar`, `lembrar`,
  `avisar`); a etiqueta no "fizeram hoje" é "Mensageiro" ou "Rotina".
- O **Porteiro**: concordo com a conciliação da coordenadora. Ele aparece na **trilha** de cada decisão ("cliente →
  Porteiro classificou → Negociador sugeriu → você") e no **resumo do dia** (lidas, resolvidas sem você, escaladas),
  e na tela Agentes como cartão **sem** botão de ligar e desligar, com o custo do dia. Desligar o Porteiro não faz
  sentido: ele não age, e sem ele nada chega aos outros.
- **Porteiro indisponível** (slot sem configuração, cota estourada, erro): o código monta o envelope **por regra**,
  como já faz hoje (tipo do evento → verbo; `falaDePreco` → `negociar`; reação `quero_visitar` → `agendar`),
  com `classificado_por.nivel` = regra e sem `confianca`. Vale a faixa do meio de § 5.3: nada que fale com o cliente
  sai sozinho, e o que a regra não sabe classificar vira tarefa para o corretor ("a mensagem sempre vira tarefa"). A
  trilha mostra "classificado por regra" e o resumo do dia avisa que o Porteiro esteve fora.
- Alternativa, se o dono preferir manter os nomes do EdA: níveis chamados **Triagem · Atendimento · Estratégia**,
  e os agentes atuais seguem com seus nomes por cima deles.

## 11. Perguntas ao dono

1. **Nomes:** Mensageiro como nível normal em todo canal, Atendente do site como o rosto dele na Página, Organizador
   dentro do Mensageiro e WhatsApp como canal? Ou os níveis ganham outros nomes (Triagem, Atendimento, Estratégia)?
2. **Modo de cada persona (§ 9.1):** Porteiro e Mensageiro dentro do app (proposta), e o Negociador dentro ou como
   usuário de serviço com o role `negociador`? O modo B para qualquer persona exige mudar a regra "IA só por
   `req.ia`" e tirar o mandato da instância, no caso do Negociador.
3. **Custo do Atendente:** responder visitante passa do slot barato para o normal. Aceita, ou o Porteiro pode
   responder sozinho perguntas simples (horário, se o imóvel ainda está à venda) a partir das fontes liberadas?
4. **Proprietário:** ele ganha um portal por token (ver e decidir proposta, ver visitas e feedback) agora, ou fica
   na Onda 3 e o corretor continua registrando as decisões dele?
5. **Comparação:** além do período anterior do próprio corretor, quer uma **média anônima da plataforma**? (Exige
   uma leitura agregada fora do RLS, nova exceção ao isolamento.)
6. **"Comissão do mês"** é a comissão dos negócios **fechados** no mês (calculável hoje) ou a **recebida** (precisa
   de campo novo)?
7. **Meu agente pelo MCP** pode decidir itens de "Para você" (aprovar envio), ou só consultar?
8. **Esquema:** autoriza, em PRs próprios, `acoes_agente`, `contatos.primeiro_contato_em`, `imovel_id` e origem em
   `sinais_pagina` e a data de cada marco do negócio? (Sobe `versao`.)
9. **Limiares de confiança** (0,5 e 0,8) e **padrões de permissão** do § 5.1: ficam assim para começar?
10. **Funil de 5 rótulos:** "qualificado" e "documentação" deixam de ser etapas visíveis e viram marcos internos de
    Atendimento e Proposta?
11. **Núcleo do MVP (§ 5.4):** os oito verbos da primeira leva estão certos?
12. **Amostra pequena (§ 3.3):** abaixo de 10 casos, fração ("2 de 6") em vez de porcentagem; venda pela coorte de
    90 dias. Fica assim?

## 12. O que o mockup precisa mudar

| Tela | Ajuste | Por quê |
|---|---|---|
| "Para você" › fizeram hoje | sem **Desfazer** em `responder` e `negociar` (mostrar "enviada às 14:02", sem botão); em `enviar`, o botão diz **Revogar link** | a mensagem já saiu (§ 8.2) |
| "Para você" › decisões | quinto botão ou menu "mais": **Assumir** (além de Enviar / Ver / Mudar) | o corretor tira o agente daquela conversa (spec 10.9.4) |
| "Para você" › decisões | linha "por que parou" em cada cartão | o corretor precisa ver a regra que escalou |
| "Para você" › trilha | "classificado por regra" quando o Porteiro esteve fora | § 10 |
| Início | rótulos **"comissão fechada no mês"** e **"comissão prevista"** (não "comissão do mês") até o dono responder a pergunta 6 | não há comissão recebida no esquema |
| Início e Conversão | taxa com menos de 10 casos mostra **"2 de 6 · poucos casos"**, não porcentagem; sem casos, frase | § 3.3 |
| Início e Conversão | "anúncio → contato" com a legenda **"visitas à Página"** | Instagram e portais não têm alcance guardado |
| Conversão › funil | os seis passos com "visitaram" separado de "marcaram visita" e a taxa de **comparecimento** | § 3.1 |
| Conversão › filtros | **"N negócios sem imóvel"** junto do filtro por imóvel | negócio cedo ainda não tem `imovel_id` |
| Conversão › comparação | só "período anterior" e só com 10 casos nos dois lados; nada de "média dos corretores" | isolamento; pergunta 5 |
| Conversão › vendas | período padrão de 90 dias nas taxas que terminam em venda | § 3.3 |
| Agentes | Porteiro como cartão **sem** botão de ligar; sem cartão "Organizador"; Atendente do site como "Mensageiro na Página" (se o dono aprovar a pergunta 1) | § 10 |
| Agentes | permissões por **verbo** (Responder, Agendar, Enviar...) com "Pergunta antes / Faz sozinho"; aceite final e "abaixo do recuo" com cadeado | § 5.1 |
| Negócio | Proposta e Fechado: o botão de fechar diz **"Levar ao proprietário"** antes de "Fechado" | o proprietário decide, o corretor registra (§ 2.2) |
| Novo imóvel, passo 3 | preço sem sugestão da IA | a IA não decide preço (§ 2.2) |
| Ficha do proprietário | (quando houver) retorno de visita para enviar ao proprietário, com o texto para revisar | § 2.2 |
