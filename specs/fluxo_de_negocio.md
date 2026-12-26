# Fluxo de negócio e agentes — proposta

> **Proposta para o dono validar (17/12/2026, revisão 3). Não é spec.** Pedido do dono na conversa com a sessão
> coordenadora. Nada aqui muda `specs/portal_corretor.md`, o Estado da Arte, o `schema.json` ou o manifesto: o que
> exigir mudança está marcado **[muda esquema]** ou **[muda manifesto]** e entra em PR próprio, na implementação.
> Legenda: **[existe]** já está no código · **[novo]** proposta deste documento · **[WA]** depende do WhatsApp
> (bloqueado pela plataforma, P-31/P-32) · **[shell]** pedido à plataforma · **F*n*** dúvida pendente (§ 12).
> Item do Estado da Arte que avança: § 6 (Agentes), § 8 (Automações), § 9 (Resultados) e M3, M8, M9 do MVP.
> Base conferida: `schema.json` e `manifesto.json` da 0.1.79, `comum/agentes.ts`, `backend/negociador-*.ts`,
> `backend/automacao.ts`, `backend/numeros.ts` e os docs do `@urbiverso/sdk` 111 instalado (citados pelo nome do
> arquivo e do título da seção).

## Decisões do dono em 17/12/2026

| # | Pergunta | Resposta do dono | Onde entrou |
|---|---|---|---|
| 1 | Renomear e reorganizar os agentes? | **Não.** Valem os três nomes e usos que ele deu: Porteiro (IA barata, só classifica), Mensageiro (IA normal, recebe tudo do Porteiro, interpreta e decide a ação), Negociador (IA de poder, momentos críticos da negociação). O que já existe (Atendente do site, Meu agente) fica como está | §§ 0, 10 |
| 2 | Como rodam os agentes? | Como **usuário externo de serviço com token**, conectado ao app, não a app chamando IA. "Verifica a viabilidade disso" | § 9 |
| 3 | O Porteiro responde perguntas simples? | **Não.** "Porteiro só classifica, quem responde são os outros" | §§ 5, 6A |
| 4 | Portal do proprietário? | **Não.** O corretor continua registrando | § 2.2 |
| 5 | Comparação com outros? | Só com o período anterior do próprio corretor | § 3 |
| 6 | Comissão do mês? | Só o que dá para calcular hoje: **fechada** e **prevista**; sem "recebida" | § 3 |
| 7 | Quem aprova? | **Humano**, com opção de delegar ao agente, verbo por verbo, ligável e desligável. O Meu agente não aprova por padrão | §§ 5.1, 8 |
| 8 | Mudanças de esquema? | OK, em PRs próprios, na implementação | §§ 3, 8.3 |
| 9 | Limiares 0,5/0,8 e padrões de permissão | "De quem é isso?" → reescrito em linguagem de dono | § 5.3 |
| 10 | "Qualificado" e "documentação" somem? | **Não**: continuam visíveis como classificação do cliente ou negócio, e como pendência quando houver | § 2 |
| 11 | Núcleo do MVP | OK | § 5.4 |
| 12 | Amostra pequena | OK | § 3.3 |
| A | (regra nova) | Toda taxa aparece com as contagens: "5,3% · 2 de 38" | § 3 |
| B | (regra nova) | Tela só com o que a UI do UrbiVerso oferece; o resto vira "pendência visual" | § 13 |
| | **Respondidas pelo dono diretamente nesta sessão, 17/12** | | |
| F20 | O texto colado de uma conversa pode ir ao provedor de IA do Mensageiro? | **Sim** (com aviso na tela; o corretor confere o cadastro) | §§ 13.1, 14 (B15) |
| F22 | "Hoje" ou "Início"? | **Início** | §§ 3.2, 15 |
| F1 | Quantos usuários de serviço? | **3 por corretor** (externos, na conta dele) | § 9.2 |
| F2 | Quem roda e paga o programa de cada agente? | **O corretor.** A plataforma oferece as conexões (usuário de serviço, token, rotas e MCP); o corretor liga cada agente por API às contas de IA dele, e o custo é todo dele | §§ 9.3, 9.4 |
| F5 | IA dos agentes fora do app e mandato indo ao provedor? | Funciona como no F2: cada agente roda na conta de IA do próprio corretor; nada diferente disso hoje | § 9.5 |
| F21 | Lista de documentos do negócio | **Lista padrão por tipo de negócio, editável** | § 14 (B7) |
| Mockup | Telas, Portal do Cliente e menu | Todas as telas do mapa desenhadas menos Conversa; **Portal do Cliente passa ao padrão Miami**; **"Conversas" vira o 7º item do menu quando o WhatsApp chegar** | §§ 13, 15 |

## 0. A ideia em cinco linhas

1. **Toda entrada** (formulário, mensagem do portal, reação, clique, rotina, pedido do corretor) vira um
   **envelope** gravado pelo app, com um verbo, `tipo_acao`, que diz o que deve ser feito.
2. O **Porteiro** (IA barata) só classifica: preenche os campos fechados do envelope. Não age e não responde.
3. O **Mensageiro** (IA normal) lê o envelope e a entrada, decide e devolve um plano de ação; o app confere e executa.
4. O **Negociador** (IA de poder) entra só nos momentos críticos de preço e fechamento, com as garantias de código
   que já existem (spec 10.9.7).
5. Os três são **usuários de serviço** da plataforma, cada um com seu token, que recebem trabalho e devolvem
   resultado pelas rotas do app. **Quem aprova é o corretor**; ele pode delegar verbo por verbo. Preço, desconto,
   proposta, reserva, comissão e aceite final nunca são delegáveis.

## 1. Públicos, papéis e canais

| Quem | Como entra no app | O que aciona | Canais hoje | Depois |
|---|---|---|---|---|
| **Visitante** (anônimo) | Página `/p`, ficha do imóvel, link `/l` | sinal de visita e clique no WhatsApp; pergunta ao Atendente do site; formulário | `sinal_pagina`, `atendente_site`, `formulario_lead` (wh) [existe] | WhatsApp e DM [WA] |
| **Cliente** (comprador, com token) | Portal `/c`, Seleção `/s` | mensagem, remarcar visita, pendência feita, oferta, aceite de condição, reação | `acao_cliente`, `reacao_selecao` (wh) [existe] | WhatsApp [WA] |
| **Proprietário** | não entra no app; é um `contato` com `papeis` = proprietário | quer vender, autoriza, decide proposta | o corretor registra [existe] | portal do proprietário: **fora** (decisão 4) |
| **Corretor** (role `corretor`) | app autenticado, celular e computador | tudo; aprova o que os agentes propõem | telas, Criar, Assistente [existe] | — |
| **Negociador humano** (role `negociador`) | app autenticado | conduz as negociações atribuídas; nunca aceita o acordo nem envia abaixo do recuo | `atribuicoes_negociacao` [existe] | — |
| **Porteiro, Mensageiro, Negociador** (usuários de serviço) | token Bearer, rotas e ferramentas MCP do app | classificam, planejam, negociam | — | [novo], § 9 |
| **Atendente do site** | dentro do app (slot `atendente`) | responde visitantes na Página | [existe, fica como está] | — |
| **Meu agente** (Claude/ChatGPT do corretor) | MCP com token que age como o corretor | consulta e atualiza pelas ferramentas | [existe, ativação assistida] | — |
| **Rotina** (sem pessoa) | `rotinas` diárias e `eventos.agendar` | lembretes, esfriamento, vencimentos | 4 rotinas diárias + `lembrete_visita` [existe] | — |

**Celular x computador:** no celular, **acompanhar e decidir** (Início, "Para você", ficha, barra de etapas); no
computador, **cadastrar e configurar** (Novo imóvel, Página, Ajustes › Agentes). O fluxo é o mesmo nos dois.

## 2. Estados do potencial cliente

O estado de cada pessoa é o **marco** do negócio dela (`negocios.marco_max`, `etapas_funil.marco`) [existe]. A barra
do mockup tem cinco etapas; os marcos de dentro de cada etapa **continuam visíveis** (decisão 10), como
classificação do cliente ou do negócio e como pendência quando houver:

| Etapa da barra | Marcos | Como o marco interno aparece |
|---|---|---|
| (antes do funil) | — | visitante anônimo: só `sinais_pagina` e `atendente_mensagens` |
| **Novo** | `novo` | — |
| **Atendimento** | `atendimento`, `qualificado` | etiqueta **Qualificado** na ficha e no cartão; enquanto faltar bairro, faixa ou prazo, pendência "falta qualificar: faixa de preço" |
| **Visita** | `visita`, `visitou` | etiqueta **Visitou**; visita feita sem retorno vira pendência "registrar o retorno" |
| **Proposta** | `proposta`, `documentacao` | etiqueta **Documentação**; a lista do que falta (certidões, financiamento) aparece como pendências do negócio |
| **Fechado** | etapa `tipo` = ganha | `negocios.ganho_em`; depois, pós-venda |
| (fora da barra) | etapa `tipo` = perdida | `negocios.perdido_em` + `motivo_perda` obrigatório; entra em reativação |

Temperatura (`contatos.temperatura`) é atributo, não etapa. Captação de imóvel usa o pipeline `venda_captacao`
(marcos `contato`, `avaliacao`, `autorizacao`, `anunciado`) [existe].

### 2.1 Passagens

| # | De → Para | Gatilho | Regra (código) | Evento | Tabelas |
|---|---|---|---|---|---|
| P1 | anônimo → sinal | visita ou clique no WhatsApp da Página | sem dado do visitante | wh `sinal_pagina` | `sinais_pagina` |
| P2 | anônimo → Novo | formulário (Página, ficha, Atendente quando o visitante deixa o contato) | nome + telefone ou e-mail; duplicado por telefone junta; origem e consentimento gravados | `lead_recebido` | `contatos`, `origens`, `consentimentos`, `negocios` (`novo`), `conversas` |
| P3 | entrada manual → Novo | Criar › Cliente, planilha, vCard, ferramenta MCP | idem P2; aviso de LGPD | linha do tempo | idem |
| P4 | Novo → Atendimento | 1º contato registrado | fecha o cronômetro do 1º contato | `mensagem_enviada` ou atividade feita | `atividades`, `conversas.primeira_resposta_humana_em`, `contatos.ultimo_contato_em` |
| P5 | → Qualificado | bairro + faixa + prazo conhecidos | `contatos.perfil_busca`; temperatura com motivo | — | `contatos`, `classificacoes` |
| P6 | → Visita | visita marcada pelo corretor ou pedida pelo cliente | pedido do cliente nasce **a confirmar** | `reacao_recebida`, `acao_cliente_recebida`, `lembrete_visita` | `atividades` (`visita`), `visitas` |
| P7 | → Visitou | corretor marca feita | `nao_compareceu` não avança | — | `atividades.status`, `visitas.feedback_*` |
| P8 | → Proposta | etapa Proposta; oferta; reação `conversar_preco`; fala de preço | negociação única por negócio aberto; o Negociador entra pelos gatilhos (10.9.4) | `negociacao_iniciada`, `proposta_recebida` | `negociacoes`, `propostas`, `mandatos_negociacao` |
| P9 | → Documentação | corretor | lista do que falta | — | `etapas_funil.marco` |
| P10 | → acordo | cliente aceita condição; corretor leva ao proprietário | aceite **sempre do corretor**; proprietário decide, corretor registra | `proposta_aceite_cliente`, `negociacao_acordo_proposto`, `proposta_decidida` | `propostas.estado` |
| P11 | → Fechado | proprietário aceita e corretor confirma | imóvel a `reservado`/`vendido` só com confirmação | `negociacao_encerrada` | `negocios.ganho_em`, `negociacoes.valor_final_c`, `imoveis.situacao` |
| P12 | → perdido | corretor | motivo obrigatório | `negociacao_encerrada` | `negocios.perdido_em`, `motivo_perda` |
| P13 | Fechado → pós-venda | regra `pos_venda` | uma vez por negócio | — | `atividades.regra_chave` |
| P14 | aberto → esfriando | sem contato há N dias (rotina) | `regras_automacao.dias` | — | `contatos.temperatura`, `atividades` |

### 2.2 Fluxos do proprietário

O proprietário não entra no app; o corretor registra o que ele diz (decisão 4: portal do proprietário **fora**).

| Fluxo | Entrada | Verbo | Quem age | O corretor confirma | Canal novo |
|---|---|---|---|---|---|
| **Quer vender** | formulário da Página; Porteiro: `intencao` = `quer_vender_imovel` | `cadastrar` (contato proprietário + negócio `venda_captacao` + imóvel em `rascunho`) e `agendar` (avaliação, a confirmar) | Mensageiro | o imóvel (sempre rascunho), a visita, o preço | não |
| **Avaliação** | corretor registra a visita de avaliação | `avaliar` (o que falta para publicar) | Mensageiro | o preço é **sempre** do corretor; a IA não sugere valor | não |
| **Autorização de venda** | corretor sobe o documento (`autorizacoes_venda`) | `registrar` + `lembrar` (antes do `fim`) | código | condições (exclusividade, comissão, portais) | não |
| **Autorização vencendo** | rotina `avisar_autorizacoes_vencendo` | `lembrar` + `avisar`; texto sugerido ao proprietário (`responder`) | rotina, Mensageiro | o envio, que o corretor faz | enviar direto: [WA] |
| **Retorno de visita** | visita feita com `visitas.compartilhar_com_proprietario` | `resumir` (sem nome nem contato dos visitantes) | Mensageiro | o texto, que o corretor manda | enviar direto: [WA] |
| **Decisão sobre proposta** | `negociacao_acordo_proposto` | `escalar` com o resumo do acordo; a decisão volta como `proposta_decidida` | Negociador (resumo), corretor | tudo | não |
| **Contraproposta do proprietário** | corretor registra (`propostas.direcao` = proprietario) | `negociar` | Negociador | nova versão do mandato é **só** do corretor | não |

Nunca vai ao proprietário: dados dos compradores e visitantes, as conversas com eles, o teto estimado do comprador.

## 3. Indicadores de conversão

Regras: só a conta do corretor; **coorte** para taxas (negócios **criados** no período e até onde chegaram),
**fluxo** para somas. Comparação **só com o período anterior do próprio corretor** [existe em `numeros.ts`].
**Toda taxa aparece com as contagens** (regra A): "5,3% · 2 de 38". Sem dado, frase.

| Indicador | Fórmula | Fonte | Números que acompanham | Hoje |
|---|---|---|---|---|
| **Anúncio → contato** | leads com origem `pagina` ÷ visitas à Página, no período | `contatos` (`origem_id` → `origens.canal`) ÷ `sinais_pagina` (visita) | leads da Página e visitas à Página | **parcial**: Página inteira; sem imóvel, campanha nem Instagram |
| **Contato → visita** | coorte com `marco_max` ≥ `visita` ÷ coorte | `negocios` (pipeline `compra`) | visitas marcadas e contatos | sim |
| **Marcou visita → visitou** | coorte ≥ `visitou` ÷ coorte ≥ `visita` | `negocios.marco_max`; conferência em `atividades` (feita ÷ feita + `nao_compareceu`) | visitas feitas e marcadas | sim |
| **Visita → proposta** | coorte ≥ `proposta` ÷ coorte ≥ `visitou` | `negocios.marco_max` | propostas e visitas feitas | sim |
| **Visita → venda** | coorte com `ganho_em` ÷ coorte ≥ `visitou` | `negocios` | vendas e visitas feitas | sim |
| **Proposta → venda** | coorte com `ganho_em` ÷ coorte ≥ `proposta` | `negocios` | vendas e propostas | sim |
| **Contato → venda** | coorte com `ganho_em` ÷ coorte | `negocios` | vendas e contatos | sim |
| **Tempo até o 1º contato** | mediana (1º contato − chegada) | portal: `conversas.primeira_resposta_humana_em − primeira_entrada_em`; formulário: 1ª atividade feita − `contatos.created_em` | quantos leads entraram na conta e quantos ainda esperam | **parcial**: falta `contatos.primeiro_contato_em` |
| **Vendido no mês** | soma dos ganhos no mês | `negociacoes.valor_final_c`, senão `negocios.valor_estimado_c` | quantos negócios | sim |
| **Comissão fechada no mês** | soma da comissão dos ganhos no mês | `negocios.comissao_valor_c`, senão `comissao_pct × valor` | quantos negócios | sim |
| **Comissão prevista** | comissão dos abertos × probabilidade da etapa | `negocios` abertos, `etapas_funil.probabilidade` | quantos negócios abertos e o valor sem ponderar | sim |
| Leads por origem | contagem por `origens.canal`/`campanha` | `contatos`, `negocios.origem_id` | o total | sim |
| Decisões aceitas sem mudança | aceitas sem edição ÷ decididas | `negociador_execucoes.aprovada_sem_edicao`; demais agentes em `acoes_agente` [muda esquema] | aceitas e decididas | parcial |

**Filtros da seção Conversão:** período (7, 30, 90 dias, mês, personalizado), origem, imóvel
(`negocios.imovel_id`), categoria (`imoveis.tipo`, `finalidade`), faixa de preço, temperatura, pipeline. Negócio sem
imóvel só entra no filtro por imóvel quando ganha `imovel_id`: mostrar "N negócios sem imóvel" junto do filtro.

### 3.1 O funil de seis passos

| Passo | Conta | Fonte |
|---|---|---|
| viram seus anúncios | visitas à Página no período | `sinais_pagina` |
| entraram em contato | a coorte | `negocios.created_em` |
| marcaram visita | coorte ≥ `visita` | `negocios.marco_max` |
| visitaram | coorte ≥ `visitou` | `negocios.marco_max` |
| fizeram proposta | coorte ≥ `proposta` | `negocios.marco_max` |
| compraram | coorte com `ganho_em` | `negocios.ganho_em` |

Cada passo mostra a contagem e o % da passagem anterior ("12 → 5 · 41,7%"). "Viram seus anúncios" é contagem do
período, não coorte (visita à Página não tem pessoa); a legenda diz "visitas à Página".

### 3.2 No Início

As quatro taxas do mockup: **contato → venda, anúncio → contato, contato → visita, visita → venda**, cada uma com a
fração ("5,3% · 2 de 38"). Junto, vendido no mês (valor e quantidade), comissão fechada no mês e comissão prevista
(valor e quantidade de negócios). O resto, a um toque, na seção Conversão.

### 3.3 Amostra pequena

| Denominador no período | Como aparece |
|---|---|
| 0 | frase: "Ainda sem visitas neste período" |
| 1 a 9 | só a fração: "2 de 6 · poucos casos" |
| 10 ou mais | porcentagem com uma casa e a fração: "41,7% · 5 de 12" |

Taxas que terminam em venda usam por padrão a coorte de **90 dias**. Comparação com o período anterior só com
denominador ≥ 10 nos dois períodos.

**Falta no esquema [muda esquema]:** `imovel_id` e `origem_id`/`campanha` em `sinais_pagina`;
`contatos.primeiro_contato_em`; data de cada marco do negócio (tempo entre etapas); alcance do Instagram por peça.

## 4. O envelope

### 4.1 Quem preenche o quê

O **app** grava o envelope no momento em que a entrada chega (listener, rota ou rotina), com tudo o que já sabe:
quem, canal, origem, referências, idempotência. O **Porteiro** só preenche os campos fechados (`intencao`,
`tipo_acao`, `urgencia`, `sensibilidade`, `destino`, `certeza`) e o `resumo`, por uma rota que confere o JSON Schema.
Assim nenhum agente inventa id, valor ou conta, e um erro de classificação nunca muda **onde** algo é gravado.

### 4.2 Campos

| Campo | Quem | Por quê |
|---|---|---|
| `versao` | app | o formato vai evoluir; leitor antigo recusa o que não conhece |
| `chave_idempotencia` | app | `evento_fonte.tipo + id` (ou rotina + alvo + dia): a mesma entrada nunca gera duas ações |
| `recebido_em` | app | ordena e mede o tempo de resposta |
| `remetente.papel` | app | visitante, cliente, proprietário (registrado pelo corretor), corretor, negociador humano, rotina, meu agente |
| `remetente.contato_id` / `usuario_id` | app | quem é, quando se sabe; nunca vem de agente |
| `canal` | app | onde chegou |
| `origem` | app | `origens.canal` + `campanha`: atribuição do funil |
| `evento_fonte` | app | o evento do manifesto ou a rotina que gerou a entrada |
| `refs` | app | contato, imóvel, negócio, negociação, proposta, atividade, seleção, conversa |
| `entrada_ref` | app | ponteiro para o texto original, que não é copiado para o envelope |
| `intencao` | Porteiro | o que a pessoa quer (§ 4.3) |
| `tipo_acao` | Porteiro (ou regra) | o verbo (§ 5) |
| `urgencia` | Porteiro | agora, hoje, esta_semana, sem_pressa |
| `sensibilidade` | Porteiro + app | preço, desconto, comissão, dado pessoal, jurídico, documental, financiamento, agressividade |
| `destino` | Porteiro, corrigido pelo app | mensageiro, negociador, humano, nenhum |
| `certeza` | Porteiro | alta, média, baixa: a certeza que o próprio Porteiro declara (§ 5.3) |
| `prazo_ate` | app, a partir da `urgencia` | quando a ação vence |
| `resumo` | Porteiro | até 280 caracteres, sem valores do mandato |
| `classificado_por` | app | `porteiro` (com o id do usuário de serviço), `regra` ou `rotina` |

### 4.3 Listas fechadas

- `intencao`: `interesse_imovel`, `pedir_informacao`, `pedir_visita`, `remarcar_visita`, `falar_preco`,
  `fazer_oferta`, `aceitar_condicao`, `objecao`, `financiamento`, `documentacao`, `quer_vender_imovel`,
  `reclamacao`, `desistir`, `pedir_pessoa`, `social`, `spam`, `outra`.
- `canal`: `pagina`, `ficha_imovel`, `formulario`, `atendente_site`, `portal_cliente`, `selecao`, `link_rastreado`,
  `app`, `mcp`, `rotina`, `importacao`, `whatsapp` [WA], `instagram_dm` [WA].

### 4.4 JSON Schema da classificação (o que o Porteiro devolve)

```json
{
  "type": "object",
  "additionalProperties": false,
  "required": ["intencao", "tipo_acao", "urgencia", "sensibilidade", "destino", "certeza", "resumo"],
  "properties": {
    "intencao": { "enum": ["interesse_imovel","pedir_informacao","pedir_visita","remarcar_visita","falar_preco","fazer_oferta","aceitar_condicao","objecao","financiamento","documentacao","quer_vender_imovel","reclamacao","desistir","pedir_pessoa","social","spam","outra"] },
    "tipo_acao": { "enum": ["responder","qualificar","cadastrar","atualizar","agendar","lembrar","avisar","enviar","pesquisar","avaliar","resumir","registrar","negociar","reativar","publicar","escalar","ignorar"] },
    "urgencia": { "enum": ["agora","hoje","esta_semana","sem_pressa"] },
    "sensibilidade": { "type": "array", "uniqueItems": true, "items": { "enum": ["preco","desconto","comissao","dado_pessoal","juridico","documental","financiamento","agressividade"] } },
    "destino": { "enum": ["mensageiro","negociador","humano","nenhum"] },
    "certeza": { "enum": ["alta","media","baixa"] },
    "resumo": { "type": "string", "maxLength": 280 }
  }
}
```

### 4.5 Exemplos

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
  "sensibilidade": ["preco", "desconto"],
  "destino": "negociador",
  "certeza": "alta",
  "prazo_ate": "2026-12-17T20:00:00-03:00",
  "resumo": "Pede 10% de desconto no apartamento da Asa Norte; diz que tem outra opção no bairro.",
  "classificado_por": { "nivel": "porteiro", "usuario_id": 9001 }
}
```

Rotina (sem agente):

```json
{
  "versao": 1, "chave_idempotencia": "rotina:proposta_vencendo:propostas:912:2026-12-17",
  "recebido_em": "2026-12-17T06:00:00-03:00", "remetente": { "papel": "rotina" }, "canal": "rotina",
  "evento_fonte": { "tipo": "regras_diarias", "id": null }, "refs": { "negociacao_id": 44, "proposta_id": 912 },
  "intencao": "outra", "tipo_acao": "lembrar", "urgencia": "hoje", "sensibilidade": ["preco"],
  "destino": "nenhum", "prazo_ate": "2026-12-18T12:00:00-03:00",
  "resumo": "Proposta da negociação NEG-44 vence amanhã ao meio-dia.",
  "classificado_por": { "nivel": "rotina", "regra": "proposta_vencendo" }
}
```

## 5. Catálogo de `tipo_acao`

### 5.1 Os verbos e quem aprova

Decisão 7: **quem aprova é o corretor**. Em Ajustes › Agentes ele pode **delegar** um verbo ao agente (liga e
desliga, verbo por verbo); delegado, o agente executa sem perguntar, e a ação aparece em "fizeram hoje" com Desfazer
quando houver. Três situações não dependem do corretor:

- **Automático, sem agente:** o app faz sozinho porque não há escolha a fazer (registrar um fato, criar o lembrete de
  uma regra que o corretor ligou, avisar).
- **Nunca delegável:** fica com o corretor sempre, com cadeado na tela.
- **Atendente do site:** continua respondendo visitantes sozinho, como hoje (F6).

| Verbo | Quem executa | Parâmetros | O app confere antes | Aprovação | Nunca | Vira `escalar` quando |
|---|---|---|---|---|---|---|
| `responder` | Mensageiro | contato ou conversa, texto, fontes citadas | texto sem valor fora das fontes liberadas; sem preço diferente do publicado; sem mandato; limite do dia | corretor; delegável | prometer preço, desconto, disponibilidade, visita confirmada | sensibilidade preço/jurídico/agressividade; pergunta sem resposta nas fontes |
| `qualificar` | Mensageiro | contato, campo do `perfil_busca` | uma pergunta por vez | corretor; delegável | perguntar renda ou documento | cliente recusa ou se irrita |
| `cadastrar` | Mensageiro | tipo (contato, imóvel rascunho, captação), campos mínimos | duplicado junta; LGPD; imóvel nasce `rascunho` | contato do formulário: automático (como hoje); imóvel: corretor, delegável | publicar imóvel; definir preço | dado conflita com cadastro existente |
| `atualizar` | Mensageiro | alvo, campos | só campos não sensíveis (próximo passo, perfil de busca, etiquetas) | corretor; delegável | mudar preço, comissão, etapa ganha/perdida, mandato | campo sensível |
| `agendar` | Mensageiro | contato, tipo, janela proposta | dentro de `horario_atendimento`; sem conflito; nasce "a confirmar" | corretor; delegável (o "a confirmar" continua) | confirmar visita em nome do corretor | conflito; imóvel não ativo |
| `lembrar` | app | alvo, quando, texto | idempotente por (`regra_chave`, `regra_alvo`) | automático | — | — |
| `avisar` | app | destinatário, texto, rota | só para quem tem acesso ao alvo | automático | avisar cliente de algo interno | — |
| `enviar` | Mensageiro | contato, imóvel/seleção/link do portal | imóvel público; item vai a `itens_cliente`; link rastreado | corretor; delegável | imóvel não publicado ou dado de outro cliente | sem consentimento |
| `pesquisar` | Mensageiro | critérios | só imóveis da conta; para o cliente, só públicos | automático (o resultado vai ao corretor ou vira `enviar`) | ler outra conta | nada compatível → `avisar` |
| `avaliar` | Mensageiro (lead, imóvel) · Negociador (proposta) | alvo, critério | só juízo e motivo; não muda nada | automático | decidir ou sugerir preço | proposta fora do mandato |
| `resumir` | Mensageiro | conversa ou negócio | sem mandato se o destino é o cliente | automático | — | — |
| `registrar` | app | alvo, fato | só fato observado | automático | — | — |
| `negociar` | Negociador | negociação, entrada do comprador | as 7 garantias da spec 10.9.7 | corretor; delegável **só** com mandato vigente e autorização do proprietário (`mandatos_negociacao.autonomia`); aceite e abaixo do recuo: nunca delegáveis | revelar recuo, alvo, BATNA | gatilhos da spec 10.9.5 |
| `reativar` | Mensageiro | contato frio, motivo | intervalo mínimo; consentimento | corretor; delegável | insistir depois de recusa | — |
| `publicar` | Mensageiro | peça, quando | peça aprovada; Instagram conectado | aprovar a peça é do corretor (nunca delegável); agendar depois é automático | publicar sem aprovação | erro da Meta |
| `escalar` | — | motivo, sugestão, opções | — | — | — | é o próprio verbo (§ 8) |
| `ignorar` | app | motivo (spam, duplicado, social) | nunca para cliente com negócio aberto (vira `registrar`) | automático | ignorar `pedir_pessoa` | — |

O **Meu agente** (MCP do corretor) não aprova nada por padrão (decisão 7): a rota de decidir itens de "Para você" não
vira ferramenta MCP (`classe` `auxiliar_de_tela` no manifesto, `mcp.md` § Rotas próprias das apps).

### 5.2 Regras que valem para todo verbo

1. **Sensibilidade manda:** com `preco`, `desconto` ou `comissao`, só `negociar` (dentro do mandato) ou `escalar`.
   Com `juridico`, `documental` ou `agressividade`, `escalar` sempre, mesmo com o verbo delegado.
2. **Papel manda:** visitante só recebe `responder` (pelo Atendente do site), `pesquisar` e `cadastrar` quando deixa
   o contato.
3. **Um atendente por vez** (spec 10.9.4): enquanto o Negociador ou o corretor conduz a conversa, o Mensageiro não
   responde nela.
4. **Agente fora do ar ou desligado:** § 9.6.
5. **Limite diário** por agente (`agentes_conta.limite_dia`), contado na rota que recebe o resultado: ao bater, `escalar`.

### 5.3 A certeza do Porteiro, em linguagem de dono

O dono perguntou de quem eram os números 0,5 e 0,8. **Eram uma proposta deste documento** para a "confiança" que a
plataforma mede quando o próprio app chama o classificador dela (`req.ia.classificar`, `ia.md` § Classificação).
Com os agentes como usuários de serviço (decisão 2), o app não chama esse classificador, e **esse número deixa de
existir**. No lugar dele:

| O quê | De quem é | Quem muda | Onde aparece |
|---|---|---|---|
| **Certeza declarada** (alta, média, baixa) | do Porteiro: é a palavra dele sobre a própria classificação, não uma medida | ninguém; é a resposta do agente | na trilha da decisão: "Porteiro classificou · certeza média" |
| **Concordância** | do app: o Mensageiro lê a mesma entrada; se ele escolhe outro verbo, o app registra a discordância | ninguém | na trilha: "Mensageiro discordou: era pedido de visita" |
| **Conferência do app** | do app: as regras de § 5.1 e § 5.2 (sensibilidade, papel, campos, mandato) | só por mudança no código | no cartão: "por que parou" |

A regra, fixa no app (não é ajuste da tela):

| Situação | O que acontece |
|---|---|
| certeza alta, Mensageiro concorda | segue o verbo, com a aprovação de § 5.1 |
| certeza média | segue, mas **nunca** executa sozinho verbo que fala com o cliente (`responder`, `enviar`, `reativar`), mesmo delegado |
| certeza baixa, ou Porteiro e Mensageiro discordam em verbo sensível | `escalar` com as duas leituras como opções |
| resposta fora do JSON Schema | a rota recusa; o envelope fica "a classificar" e cai na regra de § 9.6 |

### 5.4 Núcleo do MVP (aprovado)

| Leva | Verbos | Motivo |
|---|---|---|
| **1ª** | `registrar`, `lembrar`, `avisar`, `escalar`, `responder`, `cadastrar`, `negociar`, `ignorar` | já têm base no código (linha do tempo, regras prontas, notificações, portal, formulário, Negociador) |
| 2ª | `agendar`, `enviar`, `qualificar`, `resumir`, `avaliar` | pedem o Mensageiro conversando no portal e checagem de agenda e consentimento |
| 3ª | `atualizar`, `pesquisar`, `reativar`, `publicar` | mexem em cadastro, dependem de Onda 2 (casamento) ou do Instagram conectado (#30) |

## 6. Negociador

**Entra:**

| Vem de | Gatilho | Envelope |
|---|---|---|
| Porteiro | mensagem do portal com `falar_preco`, `fazer_oferta` ou `objecao` e negociação aberta | `negociar`, destino negociador |
| app | reação `conversar_preco`; oferta registrada ou feita no portal; negócio na etapa Proposta | regra (hoje: `negociador-entrada.ts`) |
| Mensageiro | o cliente volta a falar de preço numa conversa que ele atendia | `negociar` com instrução (§ 6A.2) |
| corretor | "Fazer agora" / pede sugestão | `negociar`, remetente corretor |
| rotina [novo] | proposta do comprador sem resposta há N horas dentro da validade | `negociar`, urgência hoje |

**Recebe:** a passagem (§ 6A.2) + o contexto da spec 10.9.8 (mandato marcado como sigiloso, escada de propostas,
últimas 30 mensagens, objeções, imóvel). **Devolve:** o JSON da spec 10.9.8 (`movimento`, `contraproposta`,
`mensagem`, `passar_ao_corretor`, `motivo`), pela rota que aplica as 7 garantias antes de qualquer envio. O registro
continua em `negociador_execucoes`. **Sai:** acordo proposto → `escalar` ao corretor; cliente volta a buscar
imóveis → Mensageiro (`pesquisar`); encerrada → `registrar`.

## 6A. Contrato por persona

### 6A.1 Plano do Mensageiro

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
    "certeza": { "enum": ["alta","media","baixa"] }
  }
}
```

`publicar` fica fora do plano de propósito: aprovar a peça é sempre do corretor. `precisa_aprovacao` só **endurece**: pedida pelo Mensageiro, escala mesmo com o verbo delegado. Fonte citada que não
está liberada para ele: escala.

### 6A.2 Passagem ao Negociador (sem mandato)

| Campo | Quem preenche | Para quê |
|---|---|---|
| `envelope` | app | por que entrou |
| `negociacao_id` | app | a negociação aberta; sem ela, o app abre pela regra de 10.9.4 ou escala |
| `motivo_entrada` | app | `fala_preco`, `oferta`, `objecao`, `conversar_preco`, `etapa_proposta`, `proposta_sem_resposta`, `pedido_corretor` |
| `trecho_cliente` | app (cópia, marcada como texto de terceiro) | a frase que disparou |
| `valor_citado_c` | app (da oferta registrada; nunca de agente) | a oferta do comprador |
| `instrucao` | Mensageiro (até 400 caracteres) ou corretor | o contexto da conversa |
| `perfil_comprador` | app | `perfil_busca`, temperatura e motivo |

### 6A.3 Resumo por persona

| Persona | Recebe | Devolve | Contexto liberado | Nunca vê |
|---|---|---|---|---|
| **Porteiro** | o envelope com a parte do app + o texto da entrada | a classificação (§ 4.4) | a entrada; nome do imóvel citado | mandato, comissão, ficha completa, outras conversas, outros contatos |
| **Mensageiro** | envelope classificado + entrada + ficha do contato + imóveis | plano (§ 6A.1) | imóveis da conta (públicos para o cliente), Página, bairros, perguntas e respostas, ficha e histórico **daquele** contato | mandato (recuo, alvo, BATNA), comissão, notas privadas, outros clientes |
| **Negociador** | passagem (§ 6A.2) + contexto da spec 10.9.8 | JSON da spec 10.9.8 | mandato (sigiloso), propostas, 30 últimas mensagens, objeções, imóvel | outros clientes, comissão, notas privadas; nunca devolve o mandato em texto |
| **Atendente do site** [existe] | a pergunta do visitante | a resposta | o que o corretor publicou | o da lista "Nunca entra" de `comum/agentes.ts` |
| **Meu agente** [existe] | o que as ferramentas MCP devolvem ao token do corretor | chamadas às rotas | o que o corretor vê, menos o mandato | aprovar itens de "Para você" |

## 7. Rotinas no mesmo envelope

Rotina é código do app, sem agente: gera envelopes com `classificado_por.nivel` = rotina, já com o verbo.

| Rotina | Quando | Envelope | Hoje |
|---|---|---|---|
| 1. Lead novo | `lead_recebido` | `lembrar` "responder" + `avisar` | [existe] |
| 2. Sem resposta em N dias | diária | `lembrar` + `reativar` sugerido ao Mensageiro | [existe], sugestão [novo] |
| 3. Visita amanhã | `lembrete_visita` agendado | `lembrar`; `avisar` o cliente no portal [novo] | [existe] |
| 4. Proposta que vence | diária | `lembrar`; se o Negociador conduz, `negociar` | [existe], `negociar` [novo] |
| 5. Negócio ganho | `negociacao_encerrada` ganha | `lembrar` "pedir indicação e depoimento" + `responder` sugerido | [existe] |
| Temperatura | diária | `avaliar` por regra | [existe] |
| Autorização vencendo | diária | `lembrar` + `avisar` | [existe] |
| Visita sem retorno | diária | `lembrar` "registrar o retorno" | [novo] |
| Seleção não aberta | diária, 2 dias sem clique | `lembrar` + `reativar` sugerido | [novo] |
| Cliente abriu o link | `link_clicado` | `registrar` + `avisar` | [existe] |
| Agente parado | `eventos.agendar` 10 min após cada envelope (prazo: F7) | se ainda "a classificar" ou "a planejar", aplica § 9.6 | [novo] |
| Imóvel novo compatível · Resumo semanal | ao publicar · semanal | `pesquisar` → `enviar` · `resumir` | Onda 2 no EdA |

## 8. Escalada ao humano e registro

> **Rodada 5 (23/12/2026, proposta).** Nada deste capítulo muda de regra. O que a rodada 5 propõe
> (`specs/plano_rodada5.md` § 5): (1) a lista "Para você" do Início mostra as mesmas decisões da tela Para você, na
> mesma ordem, junto com a fila do dia (D-162); (2) cada passo de "Como chegou até você" ganha a hora (campo `em`
> na trilha); (3) o que um agente fez aparece na aba Atividade da ficha do cliente; (4) quatro acréscimos fora dos
> agentes, sem mudança de esquema: imóveis que combinam (N1), mapa de horários da Página (N2), tarefa rápida (N3)
> e imóvel por link (N4).

### 8.1 Cartão de "Para você"

| Campo | De onde |
|---|---|
| etiqueta do agente | quem propôs (Porteiro, Mensageiro, Negociador ou App; o "App" é o nome único do autor automático, #504) |
| título | verbo + alvo ("Responder a Ana sobre o apto da Asa Norte") |
| resumo | `envelope.resumo` |
| o que o agente sugere | texto pronto e, quando houver, só o valor da contraproposta |
| por que parou | regra de § 5.2/5.3 ou da spec 10.9.5, em frase |
| trilha | "Fernanda (formulário) → app cadastrou na hora, sem agente → Porteiro classificou `responder` (certeza alta) → Mensageiro preparou a resposta → você" |
| prazo | `prazo_ate` |
| opções | **Ver e enviar** (abre a sugestão; enviar executa como está ou com a mudança feita ali) · **Escrever eu** (o corretor assume: o agente para naquela conversa) · ação de contato quando houver telefone (**Ligar**) · descartar no menu "mais" |

Ordem: `urgencia`, depois `prazo_ate`. O bloco "N decisões esperam você" do Início é a contagem. Os rótulos dos botões seguem o mockup da rodada 4.

### 8.2 "Os agentes fizeram hoje" e o Desfazer

Só o que foi **delegado** ou é **automático** aparece aqui. Janelas: F11.

| Verbo | Desfazer faz | Janela |
|---|---|---|
| `cadastrar` | remove (soft delete) se ninguém mexeu depois | 24 h |
| `atualizar` | volta os campos ao valor anterior | 24 h |
| `lembrar` / `agendar` | cancela a atividade e o agendamento | até o horário |
| `registrar` | apaga a linha da linha do tempo | 24 h |
| `enviar` | **Revogar link** (a mensagem já saiu) | enquanto o link valer |
| `responder`, `negociar` | **não desfaz**: mostra "enviada às 14:02" | — |

### 8.3 Onde mora [muda esquema]

Uma tabela `acoes_agente` (segregada, restrita): envelope, verbo, estado (`a_classificar`, `a_planejar`,
`proposta`, `executada`, `escalada`, `recusada`, `desfeita`, `falhou`), qual usuário de serviço agiu, quem aprovou e
quando, o efeito (para desfazer) e `chave_idempotencia` única. Retenção: F10. As delegações por verbo ficam em
`agentes_conta.permissoes` [existe a coluna], com chaves = `tipo_acao`.

## 9. Os agentes como usuários de serviço (decisão 2)

### 9.1 Viabilidade no SDK 111

| Peça | O que o SDK diz | Onde |
|---|---|---|
| Usuário sem e-mail e senha, só token | natureza `servico`: "a única credencial é o token de API" | `autenticacao.md` § Quatro tipos de caller e § Tipos de usuário |
| Agente que recebe aviso por **webhook** | natureza `openclaw`: notificações por webhook, com `api`, `rota` e `ferramenta` em chaves separadas | `autenticacao.md` § Tipos de usuário; `barramento.md` § Entrega de notificações e § O envelope em linhas |
| Natureza não decide permissão | "`natureza` é descritiva — nunca eixo de autorização"; o app decide só por `nivelApp` e `rolesApp` | `autenticacao.md` § Tipos de usuário; `permissoes.md` § Isolamento do tipo de usuário |
| Token herda nível, roles e conta do usuário | "O token é vinculado a um usuário e herda dele o nível nos apps, os roles e a conta" | `autenticacao.md` § Autenticação via token |
| Quem emite o token de um externo | quem tem a alçada **Usuários**; o externo **não** emite nem roda o próprio token | `tokens-api.md` § Quem pode emitir e § Seus próprios tokens |
| Externo pertence a **exatamente uma** conta, para sempre | criar externo exige conta e as alçadas `usuarios` **e** `contas` | `contas.md` § Todo usuário externo tem uma conta |
| Mais de um externo na mesma conta | só com a política "permite contas multi-usuário" ligada; com plano, conta assento | `contas.md` § Políticas de instância e § Plano da conta |
| Mesma conta = mesmo alcance no banco | "humano + agente autônomo" na mesma conta: a fronteira dentro dela é só o role do app | `contas.md` § Dentro da conta não há graduação |
| Rotas viram ferramentas MCP | toda rota se declara no bloco `rotas`; "permissão não se declara": a rota decide por `rolesApp`; endereço por `categoria` | `mcp.md` § Rotas próprias das apps |
| Escutar eventos ao vivo | SSE com ticket efêmero obtido por Bearer; `destinatarios` por usuário | `barramento.md` § Stream SSE e § Destinatários no stream SSE |
| Inscrição forte da persona no evento | `req.eventos.inscreverUsuario`, só no namespace do app | `barramento.md` § 3. Inscreva o usuário pelo contexto |
| Lembrete de "agente parado" | `req.eventos.agendar` one-shot, granularidade de minuto | `barramento.md` § Agendamento de eventos |

**Conclusão: é viável com o SDK 111**, com os limites de § 9.4.

### 9.2 Ponta a ponta

1. **Criar as personas.** Para cada conta de corretor, a equipe da plataforma (alçadas `usuarios` e `contas`) cria
   três usuários `externo` na conta dele, com natureza `openclaw` (aviso por webhook) ou `servico` (aviso na caixa
   de entrada) (F3), e emite um token para cada. Exige a política "permite contas multi-usuário" ligada (como o
   negociador humano, D-108).
2. **Roles** em `roles_externos`, nível `escrita` [muda manifesto]: `porteiro` (lê envelopes "a classificar" e grava
   a classificação), `mensageiro` (lê envelopes classificados, a ficha e os imóveis do alvo, grava o plano) e, para o
   Negociador, um role próprio, `negociador_ia`, que lê o mandato só das negociações com `conduzida_por` = ia. O role
   `negociador` que já existe é da pessoa e só alcança as negociações atribuídas a ela; reaproveitá-lo exigiria
   atribuir cada negociação ao usuário de serviço (F4).
3. **Chega uma entrada.** O app (listener, rota ou rotina) grava o envelope com a parte do app, em `a_classificar`,
   publica o evento `entrada_recebida` (só ids) e agenda o lembrete de "agente parado" (10 min).
4. **O Porteiro recebe trabalho** por um destes caminhos, todos documentados: inscrição forte no evento →
   notificação por webhook (`openclaw`) ou caixa de entrada (`servico`), com a ferramenta MCP a chamar; ou SSE com
   ticket; ou consulta periódica à fila `GET /agentes/fila`.
5. **O Porteiro devolve** em `PATCH /agentes/envelopes/:id/classificacao`, que confere o JSON Schema de § 4.4, o
   role e a idempotência, corrige o `destino` pelas regras e passa o envelope a `a_planejar` (ou executa o verbo
   automático).
6. **O Mensageiro** recebe do mesmo jeito e devolve em `POST /agentes/envelopes/:id/plano` (§ 6A.1). A rota aplica
   §§ 5.1 a 5.3: executa o que está delegado ou é automático, e escala o resto para "Para você".
7. **O Negociador** recebe a passagem e devolve em `POST /agentes/negociacoes/:id/movimento` (JSON da spec 10.9.8),
   e a rota aplica as 7 garantias de 10.9.7, iguais às do negociador humano.
8. **O corretor decide** em "Para você" (tela); a rota de decidir não é ferramenta MCP.

**Ferramentas MCP por persona** (`categoria` própria, cada persona conecta ao endereço dela): `agentes/porteiro`:
fila e classificação; `agentes/mensageiro`: fila, ficha do alvo, busca de imóveis, plano; `agentes/negociador`:
negociação com mandato e movimento. A lista do MCP não é filtrada por role (`mcp.md`: "a rota decide cada
chamada"): uma persona vê o endereço da outra, mas a rota responde 403.

**O que o app confere é o mesmo** em qualquer modo: JSON Schema, role, conta (RLS), permissões e delegações, as
regras de sensibilidade e papel, as 7 garantias do Negociador, o limite diário e a idempotência.

### 9.3 Latência e custo

- **Página pública:** o visitante **não espera** pelos usuários de serviço. O Atendente do site continua
  respondendo na hora, dentro do app, como hoje; o Porteiro classifica depois, para o corretor.
- **Portal do cliente:** a resposta depende do agente receber o aviso e responder: segundos por webhook, até o
  intervalo da consulta na fila. O portal mostra "recebemos a sua mensagem" na hora.
- **Custo:** a IA roda na conta de IA do próprio corretor (F2), **fora da instância**. O custo é todo dele e não aparece no controle de IA da plataforma (`ia.md` § Para administradores); o app só conta o volume
  (limite diário por persona) pelas chamadas que recebe. O Porteiro vê toda entrada, então é o maior volume.

### 9.4 O que não é possível hoje (sem contornar)

| Limite | Por quê | Saída |
|---|---|---|
| O app criar as personas sozinho, por conta | criar externo exige as alçadas `usuarios` e `contas` | ativação assistida pela equipe; ou **[shell]** provisionar usuários de serviço de uma app por conta |
| O corretor emitir ou renovar o token das personas | externo não emite nem renova o próprio token; quem emite é a alçada Usuários | ativação assistida; **[shell]** emissão pelo titular da conta (já pedido como S3) |
| Externo com natureza `servico` (sem e-mail) | os docs dizem que criar externo é ato de membership "com um e-mail escolhido por quem cria"; não dizem se aceita natureza sem e-mail | conferir na instância; se não aceitar, **[shell]** |
| Rodar o cliente de IA das personas | a plataforma não hospeda o processo do agente (o laço que recebe o aviso, pensa e chama a rota) | decidido (F2): roda na conta de IA do próprio corretor, que paga |
| Uma persona atender várias contas | externo tem exatamente uma conta | 3 usuários por corretor; ou usuário **interno** que "atende" várias contas, com o risco concentrado num token só (F1) |
| Fronteira dura entre a persona e o resto da conta | dentro da conta, só o role do app separa (`contas.md`) | as rotas filtram por role; o teste de isolamento ganha casos por persona |

### 9.5 Regras do repositório que mudam por decisão do dono

O dono decidiu (F2, F5) que cada agente roda na conta de IA do próprio corretor. Ficam por registrar no `CLAUDE.md` e no Estado da Arte (§ 15):

1. **"IA só por `req.ia.consultar` com JSON Schema"** (`CLAUDE.md`, EdA § 3): com os agentes como usuários de
   serviço, a IA roda fora do `req.ia`. O JSON Schema continua, mas é conferido na rota que recebe o resultado.
2. **Mandato saindo da instância:** o Negociador como usuário de serviço lê recuo, alvo e BATNA e os manda ao
   provedor do cliente de IA dele. Hoje só o slot `negociador`, dentro da instância, e a pessoa com o role
   `negociador` (D-112) os leem. A regra "recuo, alvo e BATNA nunca chegam a rota pública, evento ou exportação"
   continua de pé (a rota é autenticada e o evento leva só ids), mas o dado passa a sair para um terceiro.
3. **"Sonda `estadoSlot` e degrada"**: deixa de valer para os três; vale a regra de § 9.6.
4. **Slots `negociador` e `funil`** e o motor do Negociador que roda hoje dentro do app: continuam no código ("nada
   some sem decisão do dono") até o dono decidir desligá-los.

### 9.6 Persona fora do ar

O lembrete de "agente parado" (10 min, F7) encontra o envelope parado e o app aplica a **regra por código**, como faz
hoje: tipo do evento → verbo (`lead_recebido` → `lembrar`; reação `quero_visitar` → `agendar` sugerido; fala de
preço pela lista `falaDePreco` → `negociar` pelo motor de hoje, se ligado). `classificado_por` = regra, e nada que
fale com o cliente sai sozinho. O que a regra não sabe classificar vira tarefa para o corretor. A trilha mostra
"classificado por regra" e o resumo do dia avisa "o Porteiro esteve fora das 9h às 11h".

## 10. Convivência com o que existe

| Já existe | Fica | Como convive com os três |
|---|---|---|
| **Atendente do site** | como está (decisão 1) | responde o visitante na hora; quando o visitante deixa o contato ou pergunta algo sensível, a conversa vira entrada para o Porteiro |
| **Meu agente** | como está | é o agente do corretor, com o token dele; consulta e atualiza, não aprova "Para você" por padrão |
| **Negociador IA dentro do app** (slot `negociador`) | no código até decisão do dono | enquanto o usuário de serviço Negociador não estiver ativo na conta, quem conduz é o motor de hoje |
| **Mensageiro do WhatsApp** (cartão "em breve") | como está | o canal `whatsapp` entra no envelope quando existir; o Mensageiro (nível normal) é quem atende por ele |
| Permissões em `agentes_conta.permissoes` | mesma coluna | chaves passam a ser os verbos delegáveis |
| Rastro em quatro lugares | continua | `acoes_agente` junta tudo para a tela [muda esquema] |
| Etapas com qualificado e documentação | continuam (decisão 10) | barra de 5 etapas + etiquetas e pendências dos marcos internos |

**Porteiro na tela:** aparece na **trilha** de cada decisão e no **resumo do dia** (lidas, resolvidas sem você,
escaladas, tempo fora do ar), e na tela Agentes como cartão **sem** botão de ligar e desligar: ele não age, e sem
ele as entradas caem na regra por código. O **Organizador** do mockup some: cadastrar, lembrar e avisar são do
Mensageiro ou do app, e a etiqueta no "fizeram hoje" é "Mensageiro" ou "App".

## 11. O caminho da Página pública

A landing page do corretor é página pública: **CSS próprio no padrão Miami** (`specs/paginas_publicas.md`,
`frontend/publico/estilo.ts`), não a UI autenticada. Ela mostra o que o corretor cadastrou e todo interessado que
deixa contato vira cliente no app. A gravação do contato **não depende de agente**: o app grava na hora, e os agentes
entram depois, sobre o que já está gravado.

### 11.1 De onde vem cada informação

| O corretor cadastra | Onde fica | Vai à vitrine (`vitrine_publica`, D-55) | O visitante vê |
|---|---|---|---|
| Imóvel: tipo, título, preço, condomínio, IPTU, áreas, cômodos, características, descrição | `imoveis` | só se **publicável**: marcado para a página (`publicado_pagina`), anunciado e com autorização de venda vigente | cartão na lista e ficha `/p?c=<endereço>&i=<código>` |
| Fotos marcadas como públicas | `imovel_midias.publica` | link assinado de 24 h, renovado a cada 6 h | galeria |
| Escolha "endereço público" (região, bairro, completo) | `imoveis.endereco_publico` | só o nível escolhido | cidade, bairro ou endereço |
| Blocos, textos (Apresentação, Sobre mim, bairros), endereço da página, tema | `paginas_corretor` | ao publicar ou "Atualizar agora" | a página, no tema Miami |
| Cor, foto, assinatura | `marca_conta`, `marca_arquivos` | ao salvar a marca (republica) | capa e cartão do corretor |
| Nome profissional, telefone, CRECI (opcional) | `perfis_corretor` | contato profissional | cartão do corretor; CRECI só se houver |

Tudo passa por `backend/vitrine.ts` (a única escrita na vitrine, sempre com o filtro da conta) e as rotas públicas
leem **só** a vitrine. A autorização que vence tira o imóvel no dia seguinte, sem nova publicação.

**Nunca aparece:** proprietário, comissão, autorização e documentos, fotos privadas, imóvel em rascunho ou não marcado
para a página, endereço além do nível escolhido, propostas, negociações e mandato, dados e conversas de clientes,
notas internas [existe: `docs/minha-pagina.md` § O que vai para a internet].

### 11.2 Onde o interessado deixa contato

| Ponto | Campos | Consentimento | O que o app grava | Duplicado | Antispam | Página fora do ar | Hoje |
|---|---|---|---|---|---|---|---|
| **Formulário geral** (bloco Formulário) | nome; telefone **ou** e-mail; mensagem (opcional) | caixa obrigatória; gravado como **declarado** (data, versão do texto, origem embaralhada); o contato só fica consentido quando o corretor confirma na ficha (D-129) | evento `lead_recebido` → `contatos` (comprador, origem `pagina`), `consentimentos`, `negocios` (Novo), `linha_do_tempo`, tarefa "Responder" (regra Lead novo) e aviso | mesmo telefone; sem telefone, mesmo e-mail: o cadastro **não muda**; o pedido vira linha do tempo e tarefa; o mesmo envio repetido em 5 min é ignorado | campo escondido (`site`), 3 envios por minuto por origem | os ingressos são revogados: o envio responde 404 e o link mostra "indisponível" | [existe] |
| **Tenho interesse** (ficha do imóvel) | os mesmos, com o código do imóvel | idem | idem, com origem `ficha_imovel` e o negócio ligado ao imóvel | idem; pedidos de imóveis diferentes contam como pedidos diferentes | idem | idem | [existe] |
| **Atendente do site** | conversa; o contato só quando o visitante quer | idem, no painel do Atendente | conversa em `atendente_mensagens`; ao deixar o contato, `lead_recebido` com a conversa, campanha "Atendente do site", e as mensagens passam ao cliente | idem | limite diário do Atendente; limite por origem | ingresso do Atendente revogado | [existe] |
| **Clique no WhatsApp** (capa, cartão, botão fixo, ficha) | nenhum (abre o WhatsApp do corretor com o código do imóvel no texto) | — | só `sinais_pagina` (`whatsapp`), sem dado do visitante; a conversa acontece fora do app | — | robô não conta; 20 por minuto por origem | ingresso revogado | [existe]; o lead nascer daí: [WA] |
| **Visita à Página** | — | — | `sinais_pagina` (`visita`), uma por aba por dia | — | idem | idem | [existe] |
| **Pedir visita** | os do formulário + janela preferida | idem | `lead_recebido` + atividade `visita` **a confirmar** | idem | idem | idem | [falta] (Onda 2 no EdA; F13) |
| **Quero vender meu imóvel** | os do formulário + tipo e bairro do imóvel | idem | contato com papel proprietário + negócio `venda_captacao` (marco `contato`) | idem | idem | idem | [falta]: hoje entra como comprador com a mensagem, e o Porteiro classifica `quer_vender_imovel` (F14) |

### 11.3 Do envio aos agentes

1. O navegador envia ao webhook (`formulario_lead`); o handler confere campos, consentimento, campo escondido e
   limite, publica `lead_recebido` e responde **na hora** [existe]. O handler não grava (o `req.dados` de webhook não
   serve em app segregada, `wh.md` § Registrar handler).
2. O listener `aoReceberLead` grava contato, consentimento, negócio, linha do tempo e a tarefa da regra Lead novo, e
   avisa o corretor [existe]. **Até aqui nada depende de agente.**
3. [novo] O mesmo listener grava o envelope com a parte do app (`a_classificar`) e publica `entrada_recebida`.
4. O **Porteiro** classifica (intenção, verbo, urgência, sensibilidade).
5. O **Mensageiro** devolve o plano: em geral `responder` (primeira resposta sugerida) e `qualificar`; para "quero
   vender", `cadastrar` a captação. Tudo vai a "Para você" para o corretor aprovar, a menos que ele tenha delegado o
   verbo. Sensível (preço, desconto, jurídico): `escalar`.
6. **Porteiro fora** (§ 9.6): a regra por código já cumpriu o essencial no passo 2 (contato e tarefa); o envelope
   fica "classificado por regra" com `lembrar`, e não sai resposta ao interessado.

"Tenho interesse no imóvel X":

```json
{
  "versao": 1,
  "chave_idempotencia": "lead_recebido:5530",
  "recebido_em": "2026-12-17T10:12:40-03:00",
  "remetente": { "papel": "visitante", "contato_id": 733 },
  "canal": "ficha_imovel",
  "origem": { "origem_id": 3, "canal": "pagina", "campanha": "instagram-dez-asa-norte" },
  "evento_fonte": { "tipo": "lead_recebido", "id": 5530 },
  "refs": { "contato_id": 733, "imovel_id": 88, "negocio_id": 412 },
  "entrada_ref": { "tabela": "linha_do_tempo", "id": 20931 },
  "intencao": "interesse_imovel",
  "tipo_acao": "responder",
  "urgencia": "agora",
  "sensibilidade": ["dado_pessoal"],
  "destino": "mensageiro",
  "certeza": "alta",
  "prazo_ate": "2026-12-17T10:42:40-03:00",
  "resumo": "Quer saber se o apartamento IM-0088 aceita financiamento e pede para ver no sábado.",
  "classificado_por": { "nivel": "porteiro", "usuario_id": 9001 }
}
```

"Quero vender" (pelo formulário geral):

```json
{
  "versao": 1,
  "chave_idempotencia": "lead_recebido:5531",
  "recebido_em": "2026-12-17T09:40:00-03:00",
  "remetente": { "papel": "visitante", "contato_id": 734 },
  "canal": "formulario",
  "origem": { "origem_id": 1, "canal": "pagina", "campanha": null },
  "evento_fonte": { "tipo": "lead_recebido", "id": 5531 },
  "refs": { "contato_id": 734, "negocio_id": 413 },
  "entrada_ref": { "tabela": "linha_do_tempo", "id": 20932 },
  "intencao": "quer_vender_imovel",
  "tipo_acao": "cadastrar",
  "urgencia": "hoje",
  "sensibilidade": ["dado_pessoal"],
  "destino": "mensageiro",
  "certeza": "media",
  "prazo_ate": "2026-12-17T18:00:00-03:00",
  "resumo": "Quer vender uma casa de 3 quartos no Lago Sul e pede avaliação.",
  "classificado_por": { "nivel": "porteiro", "usuario_id": 9001 }
}
```

Neste segundo caso o listener criou um negócio de **compra** (hoje o formulário não distingue); o plano do Mensageiro
propõe trocar o papel para proprietário, abrir o negócio de captação e encerrar o de compra, e o corretor aprova.

### 11.4 O que cada um vê

- **Visitante:** na hora em que o envio volta com sucesso, "Recebemos o seu contato. <nome do corretor> vai
  responder em breve", sem esperar agente. Erro de campo: o formulário mostra o que corrigir; excesso de envios:
  "Espere um minuto e tente de novo".
- **Corretor:** o aviso "Novo contato pela sua página"; em Clientes, o cliente novo com origem "Minha Página" (e a
  campanha, quando houver), o imóvel de interesse no negócio, a tarefa "Responder" no prazo de
  `configuracoes_conta.prazo_primeiro_atendimento_min` e o tempo até o 1º contato contando a partir da chegada. Em
  "Para você", a primeira resposta sugerida pelo Mensageiro, quando ele estiver ativo.

### 11.5 Como alimenta a Conversão

- **Visita por imóvel e por campanha** [muda esquema, aprovado]: `sinais_pagina` ganha `imovel_id` e `origem_id`;
  o sinal da ficha leva o código do imóvel.
- **Campanha no link:** a página lê `utm_source`, `utm_medium`, `utm_campaign` (e um atalho `?o=<campanha>`) da URL,
  guarda na aba e manda junto no sinal e no formulário [muda manifesto: campos novos nos webhooks `sinal_pagina` e
  `formulario_lead`]. O app resolve para `origens` (`canal`, `campanha`), que já tem a unicidade por par. O lead
  herda a origem; o negócio também (`negocios.origem_id`).
- **O Estúdio** monta o link da peça com a campanha já preenchida (F16), para o corretor saber de qual anúncio veio.
- Daí o funil de § 3.1 por origem e por imóvel: visitas à Página → contato → visita → proposta → venda.

### 11.6 O que falta

| Item | Estado |
|---|---|
| Vitrine, página Miami, ficha, formulário, consentimento declarado, duplicado, limite, campo escondido, revogação ao tirar do ar | [existe] |
| Atendente do site com passagem do contato | [existe] |
| Sinais de visita e de WhatsApp | [existe], mas sem imóvel e sem campanha: [parcial] |
| Campanha (utm) no link, no sinal e no lead | [falta] [muda manifesto] |
| `imovel_id` e `origem_id` em `sinais_pagina` | [falta] [muda esquema] |
| `contatos.primeiro_contato_em` | [falta] [muda esquema] |
| "Quero vender" no formulário | [falta] [muda manifesto] |
| Pedir visita pela Página | [falta] (Onda 2; F13) |
| Envelope e `acoes_agente` | [falta] [muda esquema] |
| Confirmação ao visitante com o nome do corretor | [parcial]: conferir o texto atual em `pagina-publica.ts` |
| Teste Miami (`testes/pagina-miami-chromium.test.ts`) para cada bloco novo | obrigatório em todo PR de página |

## 12. Dúvidas pendentes para o dono

Cada uma se responde em uma linha. **Rec.** = recomendação desta proposta.

| # | Dúvida | Opções | Rec. | O que trava sem resposta |
|---|---|---|---|---|
| F3 | Como a persona recebe o aviso? | webhook (`openclaw`) · caixa de entrada (`servico`) · fila consultada | webhook, com a fila como reserva | a rota de entrega |
| F4 | Qual role dá ao Negociador acesso ao mandato? | role novo `negociador_ia` · o `negociador` de hoje com atribuição | `negociador_ia` | o manifesto do Negociador |
| F6 | Atendente do site continua chamando a IA de dentro do app? | sim (exceção à decisão 2) · vira usuário de serviço | sim: o visitante não pode esperar | nada (ele já existe); só registrar a exceção |
| F7 | Prazo do "agente parado" | 5 · 10 · 30 min | 10 min | a regra por código (§ 9.6) |
| F8 | Limite diário por persona | Porteiro 1.000, Mensageiro 300, Negociador 300 (o de hoje) · outro | esses | contagem nas rotas |
| F9 | Quem é avisado quando uma persona cai? | corretor · equipe da plataforma · os dois | o corretor (o agente roda na conta de IA dele, F2), no aviso e no resumo do dia | o aviso |
| F10 | Retenção de `acoes_agente` | 6 · 12 · 24 meses | 12 meses; depois apaga o texto e guarda as contagens | a tabela |
| F11 | Janelas do Desfazer (§ 8.2: 24 h; agenda até o horário; responder e negociar sem desfazer) | essas · outras | essas | o "fizeram hoje" |
| F12 | Delegação padrão ao instalar | tudo desligado · alguns verbos ligados | tudo desligado; o corretor liga | Ajustes › Agentes |
| F13 | Pedir visita pela Página entra agora? | agora · Onda 2 (como está no EdA) | Onda 2 | o ponto de contato "pedir visita" |
| F14 | "Quero vender" vira opção do formulário? | sim · não (o Porteiro classifica pela mensagem) | sim: uma escolha "comprar ou vender" no formulário | o caminho de captação |
| F15 | Formato da campanha no link | `utm_*` · atalho `?o=` · os dois | os dois | o atributo de origem |
| F16 | O Estúdio põe a campanha no link da peça sozinho? | sim · não | sim | a origem dos leads do Instagram |
| F17 | O clique no WhatsApp pede o nome antes de abrir? | não (anônimo, como hoje) · sim (vira lead) | não: atrito derruba o clique | nada; só confirma o desenho |
| F18 | Consentimento e duplicado continuam como hoje (declarado no formulário, confirmado pelo corretor; duplicado por telefone, senão e-mail, sem mudar o cadastro, D-129)? | sim · mudar | sim | nada; só confirma |
| F19 | Autoriza conferir na instância de teste se ela cria externo com natureza `servico` (sem e-mail)? | sim · não | sim | saber se precisa de pedido ao shell |
| F23 | A seleção do portal mantém o botão "Conversar sobre o preço"? | manter · tirar (o cliente fala de preço por mensagem ou oferta) | manter: é um dos gatilhos do Negociador | o desenho do Portal do Cliente em Miami |

## 13. O que o mockup precisa mudar


Componentes conferidos em `ui.md`, `ui-componentes-layout.md` e `ui-componentes-conteudo.md` do SDK 111.

| Tela | Ajuste | Por quê | Como se constrói |
|---|---|---|---|
| Para você › decisões | cartão com etiqueta do agente, resumo, sugestão, "por que parou" e botões | § 8.1 | `urbi-card` (título, conteúdo, `slot="detalhe"` para a trilha) + `urbi-badge` (etiqueta) + `urbi-botao` (Ver e enviar, Escrever eu, Ligar) + `urbi-menu-contexto` (descartar) |
| Para você › trilha | "cliente → Porteiro → Negociador → você" | § 8.1 | linha de `urbi-badge` com `urbi-icone` em `urbi-linha`; uma linha do tempo com marcadores é **pendência visual** |
| Para você › fizeram hoje | lista com Desfazer; sem Desfazer em `responder` e `negociar`; "Revogar link" em `enviar` | § 8.2 | `urbi-lista` (ou `urbi-tabela`) com `urbi-botao` por linha; confirmação em `urbi-modal`; retorno em `urbi-toaster` |
| Início | quatro taxas com fração ("5,3% · 2 de 38") | regra A | `urbi-kpi` com `formato="texto"` em `urbi-grid min="140px"` (o KPI não tem linha secundária: a fração vai no próprio valor; um subtítulo menor sob o número é **pendência visual**) |
| Início | vendido no mês, comissão fechada no mês, comissão prevista | decisão 6 | `urbi-kpi` |
| Início | "N decisões esperam você" | § 8.1 | `urbi-banner` ou `urbi-card` com `urbi-botao` |
| Início e Conversão | "2 de 6 · poucos casos"; sem casos, frase | § 3.3 | `urbi-kpi` texto + `urbi-badge`; frase em `urbi-estado-vazio` |
| Conversão › funil de seis passos | barra por passo com contagem e % | § 3.1 | `urbi-barra-progresso` por passo (escala 0 a 1) com rótulo, ou `urbi-grafico-colunas`; funil afunilado (trapézios) é **pendência visual** |
| Conversão › evolução | taxa ao longo do tempo | § 3 | `urbi-grafico-linha` (`formato="porcentagem"`) |
| Conversão › filtros | período, origem, imóvel, categoria, faixa, temperatura | § 3 | `urbi-chips-atalho` (período), `urbi-badge` interativo (chips de filtro), `urbi-select`, `urbi-seletor-objeto` (imóvel) |
| Conversão › filtros | "N negócios sem imóvel" junto do filtro por imóvel | § 3 | `urbi-badge` |
| Conversão | legenda "visitas à Página" em anúncio → contato; nada de média de outros corretores | §§ 3, 3.1; decisão 5 | texto do `urbi-kpi` |
| Agentes | Porteiro sem botão de ligar; sem cartão "Organizador" | § 10 | `urbi-card` sem `urbi-toggle` |
| Agentes | delegação por verbo (liga e desliga), com cadeado no que não é delegável | § 5.1, decisão 7 | `urbi-tabela` ou `urbi-lista` com `urbi-toggle` por verbo; cadeado com `urbi-icone` e o toggle desabilitado |
| Agentes | resumo do dia do Porteiro (lidas, resolvidas, escaladas, fora do ar) | § 10 | `urbi-kpi` em `urbi-grid` |
| Negócio | barra de 5 etapas + etiquetas Qualificado, Visitou, Documentação + pendências | § 2, decisão 10 | etapas: `urbi-chips-atalho` (seleção) ou `urbi-barra-progresso`; etiquetas: `urbi-badge`; pendências: `urbi-lista` com `urbi-checkbox`. Uma barra de etapas em seta (stepper) é **pendência visual** |
| Negócio | "Levar ao proprietário" antes de "Fechado" | § 2.2 | `urbi-botao` |
| Novo imóvel, passo 3 | preço sem sugestão da IA | § 2.2 | `urbi-input-numero` |

### 13.1 Telas novas da rodada 4: cada número é calculável?

| Tela | Número ou elemento | Fonte | Estado |
|---|---|---|---|
| Imóveis (lista) | visitas à ficha, por imóvel | `sinais_pagina` com `imovel_id` | [muda esquema] (aprovado; bloco B3) |
| Imóveis | contatos, por imóvel | `negocios.imovel_id` (o formulário da ficha já liga o negócio ao imóvel) | [existe] |
| Imóveis | visitas, por imóvel | `atividades` (`visita`) + `visitas.imovel_id` | [existe] |
| Imóveis | propostas, por imóvel | `negociacoes.imovel_id` / `propostas` | [existe] |
| Imóveis | % contatos ÷ visitas à ficha (90 dias) | as duas acima | [muda esquema] (B3); com a fração e a regra de amostra (§ 3.3) |
| Estúdio | publicados no mês | `pecas.publicada_em` | [existe] |
| Estúdio | "contatos que vieram deles (11 · 29% dos 38)" | leads com a campanha da peça ÷ leads do mês | [depende de F15, F16] e [muda manifesto] (campanha no link e no formulário, B3 e B5); o "38" (leads do mês) [existe] |
| Estúdio | por peça, "214 visitas à Página · 3 contatos" | `sinais_pagina` e `contatos` com a campanha da peça | [muda esquema] + [depende de F16]; só conta quem chegou pelo link da peça (o alcance no Instagram não é guardado) |
| Negócio | "Rodada 2 de 4" | `negociacoes.rodadas` ÷ `mandatos_negociacao.rodadas_max` | [existe] |
| Negócio | "proposta vale até" | `propostas.validade_ate` da última proposta | [existe] |
| Negócio | cartão "O que o proprietário aceita": pedido, alvo, mínimo aceito, rodadas, passo | `mandatos_negociacao` (`preco_pedido_c`, `alvo_c`, `recuo_c`, `rodadas_max`, `passo_max_pct`) | [existe]. Quem vê: o corretor, o negociador humano atribuído (D-112, só leitura) e o Negociador; com o Negociador como usuário de serviço, [depende de F4] (F5 decidido) |
| Negócio | "Comissão prevista R$ 47.750 · 5% de R$ 955 mil" | `negocios.comissao_pct` × `valor_estimado_c` (ou `comissao_valor_c`) | [existe]. É a comissão **do negócio**, sem ponderar; a "comissão prevista" do Início (§ 3) é a soma ponderada pela etapa. Os dois rótulos devem deixar isso claro |
| Negócio | "Documentos 3 de 5" | não há tabela de documentos do negócio (só `autorizacoes_venda.documento_midia_id`) | [muda esquema]; lista padrão por tipo, editável (F21 decidido) |
| Cliente da Página | trilha "formulário → app cadastrou na hora → Porteiro → Mensageiro → você" | `linha_do_tempo` (`lead.recebido`) + `acoes_agente` | cadastro e tarefa: [existe]; trilha dos agentes: [muda esquema] (B8) e personas ativas (B10 a B12) |
| Cliente da Página | botões "Ver e enviar", "Escrever eu", "Ligar" | § 8.1 | [existe] como ações de tela; "Ver e enviar" depende do Mensageiro ativo |
| Novo cliente rápido (celular) | nome, telefone, interesse, de onde veio, anotação | `contatos.nome`, `telefone`, `perfil_busca`, `origem_id`, `observacoes` | [existe]; o aviso de LGPD do cadastro manual é obrigatório (EdA § 3) e precisa estar na tela |
| Novo cliente rápido | "Colar uma conversa e deixar o Mensageiro cadastrar" | entrada `canal` = `app`, remetente corretor, verbo `cadastrar` | [depende de F3, F4] (F1, F2, F5 e F20 decidido: o texto pode ir ao Mensageiro, com aviso); o corretor confere o cadastro antes de salvar |
| Ficha do Imóvel | números em 90 dias: visitas à ficha · contatos · visitas · propostas | como na lista (B4) | visitas à ficha [muda esquema] (B3); o resto [existe] |
| Ficha do Imóvel | interessados | contatos com negócio ligado ao imóvel (`negocios.imovel_id`) + reações em seleções (`selecao_itens.reacao`) | [existe] |
| Ficha do Imóvel | "autorização de venda até" | `autorizacoes_venda.fim` da autorização vigente | [existe]; o aviso de vencimento já roda (rotina diária) |
| Estúdio › Peça | link da peça com campanha | `utm_campaign` = a peça | [falta] (B5) + [depende de F15, F16] |
| Estúdio › Peça e Nova peça | agendar a publicação | `pecas.agendada_para` + `req.eventos.agendar` (`publicacao_programada`) | [existe]; publicar de fato depende do Instagram conectado (#30) |
| Ajustes › Perfil | nome profissional, telefone, CRECI (opcional), regiões | `perfis_corretor` | [existe]; CRECI nunca bloqueia (D-93) |
| Ajustes › WhatsApp | "86 cliques em 90 dias" | `sinais_pagina` com `tipo` = whatsapp | [existe], mas são **cliques no botão de WhatsApp da Página**; a conexão do WhatsApp segue bloqueada (P-31, P-32) |
| Ajustes › Instagram | conectar, testar, renovação de 60 dias | `canais_sociais` | [existe] |
| Ajustes › Canva | conectar o Canva | — | [falta] e **fora do MVP** (EdA § 7: sem integração por API; a arte é feita fora e devolvida) |
| Ajustes › Equipe | negociador humano: convidar e atribuir | `atribuicoes_negociacao`, convite externo com role `negociador` | [existe], só com a política multi-usuário (D-108); com F1, os três usuários de serviço também aparecem aqui |
| Ajustes › Avisos (cinco chaves) | ligar e desligar | se as cinco chaves são as regras prontas (lead novo, sem resposta, visita, proposta que vence, pós-venda): `regras_automacao` [existe] | se forem canais (e-mail, push, Slack), **é da plataforma** (`barramento.md` § Preferências de notificação por usuário) e não entra no app |
| Portal do Cliente › entrada | "Meu atendimento" por link | `acessos_cliente`, `itens_cliente` | [existe]; passa ao padrão Miami (decisão do dono), com o teste Miami |
| Portal do Cliente › seleção | Gostei · Não é para mim · Quero visitar | `selecao_itens.reacao` (`gostei`, `nao_gostei`, `quero_visitar`) | [existe]; "Não é para mim" é só o rótulo de `nao_gostei` |
| Portal do Cliente › proposta | Aceitar · Fazer outra oferta · Falar com o corretor | `acao_cliente` (`proposta_aceite`, `proposta_nova`, `mensagem`) | [existe]; "Falar com o corretor" chega ao Porteiro como `pedir_pessoa`, que vai sempre a você |

**O que no mockup contradiz o fluxo:**
1. "Mínimo aceito" é o **ponto de recuo**: tem de levar a marca "só você vê" e nunca aparecer em tela de cliente,
   Página, exportação ou evento (já é regra). O cartão não pode aparecer para o Porteiro nem para o Mensageiro.
2. Dois números chamados "comissão prevista" (negócio sem ponderar e Início ponderado): trocar um dos rótulos, por
   exemplo "comissão deste negócio" no negócio.
3. Números do Estúdio por peça só valem para quem chegou pelo link da peça; a legenda deve dizer "pelo link da peça",
   não "do Instagram".
4. Taxas por imóvel e por peça com poucos casos seguem § 3.3 ("2 de 6 · poucos casos"), não porcentagem solta.
5. Na trilha, "App cadastrou na hora, sem agente" está certo e deve ficar: a gravação do contato não depende de agente.
6. A seleção do portal não mostra "Conversar sobre o preço" (`conversar_preco`). Essa reação é um dos gatilhos de
   entrada do Negociador (spec 10.9.4); sem o botão, o cliente só chega ao preço por mensagem ou por oferta. Manter o
   botão ou aceitar a perda do gatilho é escolha do dono (F23).
7. "WhatsApp" em Ajustes com "86 cliques" pode ser lido como conexão do WhatsApp; a legenda deve dizer "cliques no
   botão de WhatsApp da sua Página".
8. Canva em Ajustes promete integração que não existe no MVP; trocar por um atalho "abrir o Canva" sem conexão, ou tirar.
9. "Avisos" só cabe no app se forem as regras prontas; preferência de canal de notificação é da plataforma.

## 14. Ordem de implementação proposta

Blocos pequenos, um PR cada. Toda tela nova ou alterada precisa antes de PNG e `.layout.json` aprovados em
`specs/layout/` e, no PR, da conferência visual da seção 6 do README de lá (regra do `CLAUDE.md`). **Sobe `versao`**
quem muda `schema.json`, migração ou manifesto. "Começa já" = não depende de nenhuma resposta do dono.

| # | Bloco | O que entrega ao corretor | O que muda | Depende de | `versao` | Começa já |
|---|---|---|---|---|---|---|
| B1 | Números com contagem e regra de amostra | Início com as quatro taxas, vendido, comissão fechada e prevista, todas com a fração; seção Conversão com o funil de seis passos e filtros | rota de números (`backend/numeros.ts`), telas Início e Conversão; nada de esquema | layout aprovado | não | **sim** |
| B2 | `contatos.primeiro_contato_em` | tempo até o 1º contato certo também para quem veio do formulário | `schema.json` + migração que preenche o passado pela 1ª atividade feita; gravação em P4 | — | **sim** | **sim** |
| B3 | Visita por imóvel e campanha no link | visitas à ficha por imóvel; de qual anúncio veio cada lead | `sinais_pagina.imovel_id` e `origem_id`; campos novos nos webhooks `sinal_pagina` e `formulario_lead`; a página lê `utm_*` e guarda na aba | F15 só para o atalho `?o=` (os `utm_*` começam já) | **sim** | **sim** |
| B4 | Números por imóvel | na lista de Imóveis, visitas à ficha · contatos · visitas · propostas e a taxa | rota de imóveis, tela Imóveis | B3; layout | não | depois de B3 |
| B5 | Campanha automática nas peças | "contatos que vieram desta peça" no Estúdio | Estúdio monta o link com a campanha; números da peça | B3, F16 | não | não |
| B6 | Negócio: rodada, validade, mandato e comissão do negócio | "Rodada 2 de 4", "vale até", cartão "o que o proprietário aceita" (só você vê), "comissão deste negócio" | só tela e rota de leitura (tudo existe no esquema) | layout | não | **sim** |
| B7 | Documentos do negócio | "Documentos 3 de 5" com a lista do que falta | tabela nova de documentos do negócio | F21 decidido | **sim** | **sim** |
| B8 | Envelope e registro, sem agente | "Para você" e "fizeram hoje" já com o que as regras e o app fazem (lead novo, lembretes, avisos), com Desfazer; trilha "app cadastrou na hora" | tabela `acoes_agente`; envelope gravado nos listeners e rotinas; regra por código; telas Para você | F10 e F11 têm recomendação; pode começar com ela | **sim** | **sim** (com as recomendações de F10 e F11) |
| B9 | "Quero vender" no formulário | captação que nasce como proprietário, não como comprador | campo novo no webhook `formulario_lead`; listener abre `venda_captacao`; bloco da página Miami (+ teste Miami) | F14 | **sim** | não |
| B10 | Delegação por verbo | Ajustes › Agentes com liga e desliga por verbo e cadeado no que não é delegável | `agentes_conta.permissoes` com chaves = verbos; tela | F12 | não | não |
| B11 | Rotas e roles dos agentes | o app pronto para receber Porteiro, Mensageiro e Negociador como usuários de serviço | `roles_externos` `porteiro`, `mensageiro`, `negociador_ia`; rotas de fila, classificação, plano e movimento; categorias MCP; testes de isolamento por persona | F3, F4 (F1 e F5 decididos) | **sim** | não |
| B12 | Agente parado e limites | lembrete de 10 min, regra por código, aviso de persona fora do ar, limite diário por persona | `eventos.agendar` nos listeners; contagem nas rotas; evento novo de aviso | F7, F8, F9 | **sim** (evento novo no manifesto) | não |
| B13 | Ativação das personas | os três agentes ligados numa conta de teste | nada no código: usuários, tokens e política multi-usuário na instância (equipe da plataforma) | F19 (F1 e F2 decididos) | não | não |
| B14 | Negociador como usuário de serviço | o Negociador de fora negociando com as mesmas 7 garantias | rota de movimento com as garantias; desligar o motor interno por conta quando a persona estiver ativa | B11, F4 (F5 decidido) | não | não |
| B15 | Colar conversa no Novo cliente rápido | o Mensageiro cadastra a partir de uma conversa colada; o corretor confere | entrada `canal` = `app`; tela Novo cliente rápido | B11 (F20 decidido); só o teste de ponta a ponta na instância espera o B13 | não | não |
| B16 | Pedir visita pela Página | visitante pede visita; nasce "a confirmar" | webhook, listener, bloco Miami (+ teste Miami) | F13 (Onda 2) | **sim** | não |

**Podem começar sem resposta do dono:** B1, B2, B3 (com `utm_*`), B6, B7 (F21 decidido) e B8 (com as recomendações de F10 e F11).

### 14.1 Roteiro de PR por bloco

Caminhos relativos a `apps/portal_corretor/`. Todo PR roda `pnpm -r build`, o empacotador e a suíte; mudou `docs/`,
roda `pnpm ajuda` e commita `comum/ajuda-gerada.ts`. **Isolamento** = caso novo em `testes/isolamento.test.ts`
(conta B não lê nem grava o que é da conta A; recurso de outra conta responde "não encontrado"). **Etapa da
interface** = a etapa da Frente B (`specs/plano_fluxo_e_interface.md`) que desenha a tela do bloco.

| Bloco | Arquivos que mudam | Teste que prova o aceite | Isolamento | Etapa da interface |
|---|---|---|---|---|
| B1 Números com contagem | `backend/numeros.ts`, `comum/` (fração e regra de amostra, funções puras), `frontend/telas/inicio.ts`, `frontend/telas/desempenho.ts`, `docs/desempenho.md` | `testes/numeros.test.ts` e `testes/resultados-hoje.test.ts`: cada taxa volta com numerador e denominador; denominador 0 dá frase, 1 a 9 dá só fração, ≥ 10 dá % com uma casa; coorte de 90 dias nas taxas de venda; números batem com a semente | números da conta A não somam negócios da conta B | **I3** |
| B2 `primeiro_contato_em` | `schema.json`, `migracoes/003_*.js` (preenche pelo 1º contato registrado), `backend/crm.ts` e `backend/conversas.ts` (gravam uma vez, em P4), `backend/numeros.ts`, `manifesto.json` (`versao`), `docs/desempenho.md` | `testes/migracoes.test.ts` (migração idempotente) e teste novo: o 1º contato grava a data, o 2º não muda; mediana do tempo até o 1º contato inclui quem veio do formulário | a migração só preenche contatos da própria conta | I3 |
| B3 Visita por imóvel e campanha | `schema.json` (`sinais_pagina.imovel_id`, `origem_id`), `manifesto.json` (campos novos em `sinal_pagina` e `formulario_lead`; `versao`), `backend/publico.ts` (webhook e listener resolvem a origem), `frontend/publico/pagina-publica.ts` (lê `utm_*`, guarda na aba, envia), `docs/minha-pagina.md` | `testes/pagina-medicao.test.ts`: sinal da ficha grava o imóvel; `utm_campaign` vira `origens.campanha` e passa ao lead e ao negócio; campanha com texto malicioso é cortada e escapada; `testes/pagina-miami-chromium.test.ts` segue verde | sinal com código de imóvel de outra conta não grava `imovel_id` (o listener confere a conta do ingresso) | **I8** |
| B4 Números por imóvel | `backend/imoveis.ts` (contagens de 90 dias), `frontend/telas/imoveis.ts`, `frontend/telas/ficha-imovel.ts`, `docs/imoveis.md` | `testes/imoveis.test.ts`: visitas à ficha, contatos, visitas e propostas por imóvel batem com a semente; fração abaixo de 10 | contagem de um imóvel não inclui negócio de outra conta com o mesmo código | **I6** |
| B5 Campanha nas peças | `backend/estudio.ts` (link da peça com `utm_campaign`), `frontend/telas/estudio.ts`, `docs/estudio.md` | `testes/estudio.test.ts`: o link de cada peça leva a campanha da peça; contatos por peça contam só quem veio dela | campanha de peça da conta A não conta lead da conta B | **I7** |
| B6 Rodada, validade, mandato e comissão do negócio | `backend/negociacao.ts` (leitura), `frontend/telas/negociacoes.ts`, `frontend/telas/ficha-contato.ts`, `docs/negociacao.md` | `testes/negociacao.test.ts`: "Rodada 2 de 4", "vale até", comissão deste negócio; o cartão do mandato só vem para o corretor e o negociador atribuído | `testes/sigilo.test.ts` e `testes/ataques-sigilo.ts`: recuo, alvo e BATNA nunca no portal, na vitrine, no evento nem na rota de quem não tem o role | **I5** |
| B7 Documentos do negócio | `schema.json` (tabela `documentos_negocio` e lista padrão por tipo), semente idempotente em `aoIniciar`, `backend/crm.ts`, `frontend/telas/ficha-contato.ts`, `manifesto.json` (`versao`), `docs/negociacao.md` | teste novo: negócio de venda nasce com a lista padrão; o corretor marca, tira e acrescenta; "3 de 5" confere | documento de um negócio não aparece em negócio de outra conta | **I5** |
| B8 Envelope e registro, sem agente | `schema.json` (`acoes_agente`), `manifesto.json` (evento `entrada_recebida`; `versao`), `backend/automacao.ts` e listeners de `backend/publico.ts` (gravam o envelope), `comum/` (JSON Schema do envelope, regra por código), rota de "Para você" e de Desfazer, `frontend/telas/inicio.ts`, `docs/agentes.md` | teste novo: lead do formulário gera um envelope com `chave_idempotencia` única (reentrega não duplica); Desfazer de `cadastrar` remove só se ninguém mexeu; `responder` não tem Desfazer; `testes/eventos-sem-dado-pessoal.test.ts` segue verde (o evento leva só ids) | envelope e "Para você" só da própria conta; Desfazer de ação de outra conta responde "não encontrado" | **I4** |
| B9 "Quero vender" no formulário | `manifesto.json` (campo `assunto` em `formulario_lead`; `versao`), `comum/pagina.ts` (`validarLead`), `backend/publico.ts` (abre `venda_captacao` com papel proprietário), `frontend/publico/pagina-publica.ts`, `docs/minha-pagina.md` | `testes/pagina.test.ts`: "vender" cria contato proprietário e negócio de captação; "comprar" segue como hoje; `testes/pagina-miami-chromium.test.ts` com a escolha nova (contraste, toque de 44 px, 320 e 390 px) | captação vai para a conta do ingresso | **I8** |
| B10 Delegação por verbo | `comum/agentes.ts` (verbos delegáveis e com cadeado), `backend/agentes.ts`, `frontend/telas/agentes.ts`, `docs/agentes.md` | `testes/agentes.test.ts`: verbo com cadeado recusa delegação; delegado executa e registra; padrão ao instalar = tudo desligado | delegação de uma conta não vale em outra | **I4** |
| B11 Rotas e roles dos agentes | `manifesto.json` (`roles_externos` `porteiro`, `mensageiro`, `negociador_ia`; rotas declaradas com categorias MCP `agentes/*`; `versao`), `backend/agentes-servico.ts` (novo: fila, classificação, plano, movimento), `comum/` (JSON Schemas), `docs/agentes.md` | teste novo por persona: o Porteiro só grava classificação; o Mensageiro não lê mandato (403); resposta fora do JSON Schema é recusada; plano com verbo não delegado vai a "Para você"; `testes/manifesto-rotas.test.ts` e `testes/mcp-ferramentas.test.ts` | **um caso por persona**: token do Porteiro da conta A não lê envelope da conta B; Mensageiro nunca recebe recuo, alvo ou BATNA | I4 |
| B12 Agente parado e limites | `backend/agentes-servico.ts`, listeners (agendam com `req.eventos.agendar`), `manifesto.json` (evento de aviso; `versao`), `docs/agentes.md` | teste novo: envelope parado 10 min cai na regra por código e vira tarefa; limite diário por persona recusa o excedente e escala | o lembrete só toca envelope da própria conta | I4 |
| B13 Ativação das personas | nenhum arquivo do app; roteiro em `docs/conectar-seu-agente.md` | roteiro de ativação conferido na instância de teste (F19) | — | — |
| B14 Negociador como usuário de serviço | `backend/agentes-servico.ts` (rota de movimento com as 7 garantias), `backend/negociador-entrada.ts` (desliga o motor interno quando a persona está ativa), `docs/negociacao.md` | `testes/negociador.test.ts` e `testes/negociador-robustez.test.ts` rodando contra a rota da persona: abaixo do recuo bloqueia, passo, rodadas, concessões, sigilo, validade, canal | `testes/sigilo.test.ts`: o role `negociador_ia` só lê o mandato das negociações conduzidas pela IA na própria conta | I5 |
| B15 Colar conversa | `frontend/criar.ts` (Novo cliente rápido), rota de entrada `canal` = `app`, `docs/clientes-e-agenda.md` | teste novo: texto colado vira envelope com remetente corretor; o cadastro só grava depois da confirmação; aviso "o texto vai ao Mensageiro" na tela; aviso de LGPD presente (`testes/vazios-lgpd.test.ts`); o teste de ponta a ponta na instância espera o B13 | entrada colada só na conta ativa (`X-Conta`) | I4 |
| B16 Pedir visita pela Página | `manifesto.json` (webhook ou campo; `versao`), `backend/publico.ts`, `frontend/publico/pagina-publica.ts`, `docs/minha-pagina.md` | teste novo: pedido nasce atividade `visita` "a confirmar"; teste Miami da página | visita vai para a conta do ingresso | I8 |

## 15. O que muda nos documentos do repositório (se o dono aprovar tudo)

Lista para o PR do Estado da Arte e dos documentos; nada disto foi editado.

### 15.1 `.claude/estado-da-arte/estado-da-arte.md`

| Onde | Texto atual (resumo) | Muda para |
|---|---|---|
| § 1 Visão | "equipe de agentes de IA (atendente do site, mensageiro do WhatsApp, negociador, o seu próprio assistente)" | três agentes, Porteiro (classifica), Mensageiro (decide e age), Negociador (momentos críticos), como usuários de serviço; o Atendente do site e o Meu agente continuam |
| § 2 Tese | tabela Captar…Pós-venda; "como se mede" | cada passo medido pelo funil de seis passos com contagem e % (§ 3 deste documento) |
| § 3 Princípios | "IA propõe, o corretor confirma… IA só por `req.ia.consultar`… degrada" | "o corretor aprova e pode delegar por verbo"; IA dos agentes fora do `req.ia` (usuários de serviço), com o JSON Schema conferido na rota; o Atendente do site segue no `req.ia` (F6) |
| § 3 Princípios | "Determinismo e precisão… KPI só com fonte, período e fórmula" | acrescentar: toda taxa com a contagem; abaixo de 10 casos, só fração |
| § 4 Estrutura | menu "Hoje · Clientes · Imóveis · Estúdio · Página · Ajustes" | "Início" no lugar de "Hoje" (decisão F22) |
| § 5.1 Hoje | "Precisa de você"; "quatro números… leads novos, tempo de primeiro contato, visitas marcadas, negócios em aberto" | "Para você" (decisões com trilha; "fizeram hoje" com Desfazer); quatro taxas (contato → venda, anúncio → contato, contato → visita, visita → venda) + vendido, comissão fechada e prevista |
| § 5.2 Clientes | ficha e funil de 3 a 5 etapas | barra de 5 etapas com os marcos internos como etiqueta e pendência (decisão 10); Novo cliente rápido no celular |
| § 5.3 Imóveis | carteira, novo imóvel guiado | números por imóvel (visitas à ficha, contatos, visitas, propostas) |
| § 5.4 Estúdio | peça, texto, baixar, publicar | link de cada peça com campanha; contatos por peça |
| § 5.5 Página | "Medição: visitas, cliques no WhatsApp e formulários (hoje '—'; spike S2)" | medição por imóvel e campanha (`utm_*`); "quero vender" no formulário |
| § 6 Agentes | "Permissão por ação: pergunta antes ou faz sozinho" | aprovação do corretor com delegação por verbo; envelope e `tipo_acao`; Porteiro na trilha e no resumo do dia |
| § 6.2 Mensageiro | "Atende pelo WhatsApp do corretor. Bloqueado pela plataforma" | o nível normal, que decide e age em todo canal; o WhatsApp é só um dos canais, ainda bloqueado |
| § 6.3 Negociador | "Já construído… no MVP continua acessível dentro do negócio" | mesmo comportamento, podendo rodar como usuário de serviço com o role `negociador_ia` (F4; F5 decidido) |
| § 6 (novo) | — | § 6.x Porteiro |
| § 8 Automações | cinco regras | as mesmas, gravando envelope; mais "visita sem retorno", "seleção não aberta" e "agente parado" |
| § 9 Resultados | quatro números e relatório | funil de seis passos, frações, regra de amostra, comparação só com o período anterior |
| § 11 Limites | "disparo recorrente com menos de um dia" | conferir: o SDK 111 documenta `eventos.agendar` com `recorrencia` cron por minuto |
| § 12 MVP | M3, M8, M9 | M3: regras gravando envelope; M8: agentes como usuários de serviço e delegação por verbo; M9: números com contagem |
| § 12 Pedidos ao shell | token do agente pelo corretor… | + provisionar usuários de serviço de uma app por conta; + externo natureza `servico` sem e-mail, se F19 mostrar que falta |
| § 12 Onda 3 | "portal do proprietário" | continua fora (decisão 4) |

### 15.2 `specs/portal_corretor.md`

Decisões novas (a última hoje é D-140; numerar a partir de D-141): agentes como usuários de serviço; envelope e
catálogo de `tipo_acao`; Porteiro só classifica; aprovação do corretor com delegação por verbo; Meu agente não
aprova; portal do proprietário fora; comparação só com o período anterior; comissão fechada e prevista; marcos
internos como etiqueta e pendência; taxa com contagem e regra de amostra; tela autenticada só com a UI da plataforma;
campanha no link; "quero vender" no formulário.

| Decisão ou seção revista | Hoje | Revisão |
|---|---|---|
| D-114 (moldura, três colunas 360 · flexível · 340) | três colunas | conforme o mockup da rodada 4 (a coordenadora fala em duas colunas; conferir nas referências novas) |
| D-103 (menu de sete itens, Conversas com o WhatsApp) e § 348 | "Hoje · Clientes · Imóveis · Estúdio · Página · Números · Ajustes" | seis itens hoje: Início · Clientes · Imóveis · Estúdio · Página · Ajustes (já é o `nav` do manifesto, com "Hoje"); Conversas como 7º com o WhatsApp |
| D-94 (Negociador IA é o padrão) | motor dentro do app | o padrão é o Negociador; dentro do app ou como usuário de serviço |
| D-112 (negociador humano lê o mandato) | só a pessoa com o role `negociador` | estender ao role `negociador_ia`, só leitura |
| D-108 (política multi-usuário) | necessária para o negociador humano | também para as personas na conta do corretor |
| 10.9.8 (contexto enviado ao slot `negociador`) | slot dentro do app | o mesmo contexto entregue pela rota à persona Negociador |
| 10.9.7 (garantias) | antes de enviar | iguais, aplicadas na rota de movimento |
| Seção de agentes e A5 | Mensageiro = WhatsApp | três níveis, envelope, delegação |
| Seção 11 (telas) | P01 Hoje, P10 Números, P18 Agentes | Início com taxas e Para você; Conversão; Agentes com delegação por verbo |

### 15.3 `CLAUDE.md`

| Regra atual | Muda para |
|---|---|
| "**IA só por `req.ia.consultar` com JSON Schema**; … sonda `estadoSlot` e degrada" | IA dentro do app por `req.ia`; IA dos agentes por usuário de serviço, com o JSON Schema conferido na rota que recebe; degrada pela regra por código e pelo lembrete de "agente parado" |
| "sete telas no menu (Conversas entra com o WhatsApp, D-103)" | seis telas hoje (Início · Clientes · Imóveis · Estúdio · Página · Ajustes); Conversas vira a 7ª quando o WhatsApp chegar (decisão do dono, mantém D-103) |
| "**Negociador humano** (role `negociador`)…" | acrescentar o role `negociador_ia` (persona): lê o mandato só das negociações conduzidas pela IA, nunca envia abaixo do recuo nem aceita o acordo |
| Lista de roles ("`corretor`, `negociador`, `cliente`, `operacao`, `suporte`") | + `porteiro`, `mensageiro`, `negociador_ia` |
| "Negociador: … aceite final é sempre do corretor" | sem mudança; acrescentar "o mandato vai à conta de IA do próprio corretor, onde roda a persona Negociador (decisão do dono, F2 e F5)" |
| "Telas chamam o app por `chamarApi`" | sem mudança |
| "Referência visual" | sem mudança (as telas novas seguem a regra) |

### 15.4 `specs/layout/`

Referências novas (PNG e `.layout.json`) antes de implementar:

| Tela | Referência hoje | Precisa |
|---|---|---|
| Início com quatro taxas e "N decisões esperam você" | `P01-Hoje*.png`, `M1-Hoje*.png` | nova (rodada 4) |
| Para você (decisões e fizeram hoje) | — | nova |
| Conversão (funil de seis passos, filtros) | `P10-Numeros.png` | nova |
| Imóveis com números por imóvel | `P06-Imoveis*.png` | revista |
| Estúdio com números por peça | `P08*-Estudio*.png` | revista |
| Negócio (barra de etapas, rodada, mandato, comissão, documentos) | `P03-Funil*.png`, `P15-Negociacoes.png`, `P16-Mandato.png`, `M8-Aprovar-negociacao.png` | revista |
| Cliente que veio da Página (trilha) | `P04-Cliente*.png` | revista |
| Novo cliente rápido (celular) | `P04-Cliente-vazio-novo.png` | nova versão celular |
| Agentes com delegação por verbo e Porteiro | `P18-Agentes.png`, `P11-Mensageiro.png` | revista |
| Página pública com "quero vender" e pedir visita | `M6*-Pagina-publica*.png`, `D1-Pagina-publica-computador.png` | revista (padrão Miami) |
