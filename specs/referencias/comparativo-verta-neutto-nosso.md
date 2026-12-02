# Comparativo: Verta × Neutto × nosso app × UrbiVerso

> Estudo, não spec. **Neutto: aguardando o material do dono** (combinado em 02/12/2026); a coluna só traz o que o único print público mostrou. Verta: 19 prints de conta em teste, sem dados. "Nosso app" = spec e Estado da Arte (0.1.67); "Plataforma" = `plataforma-urbiverso.md`. Legenda: ✅ temos/viável · 🟡 parcial ou com ressalva · ➕ lacuna nossa · ⛔ não permitido hoje · ❔ não visto.

## A. Captar e responder
| Capacidade | Verta [V] | Neutto [N] | Nosso app | Plataforma | Direção (estudo) |
|---|---|---|---|---|---|
| Site/página própria do corretor | Site principal no ar em subdomínio, vários sites, blocos | ❔ | ✅ Minha Página por blocos | ✅ página pública | manter |
| Formulário que vira lead | Janela de captura | ❔ | ✅ formulário da Página | ✅ `wh` + listener | manter; **janela/botão flutuante** é melhoria barata |
| **Atendente IA no site** | Widget com identidade, tom, mensagem de abertura, 4 sugestões, perguntas de qualificação, fontes liberadas com "nunca entra", conhecimento, aparência, conversas filtradas, "Testar" | ❔ | ➕ (o Mensageiro é só WhatsApp) | ✅ `wh` + `req.ia` (confirmar handler); teto de uso é nosso | **Decidido: fase 1, versão enxuta** (`plataforma-urbiverso.md` § 3.1) |
| Pedido de visita pelo site, horário livre, "A confirmar" | ✅ horários por dia com vários intervalos, liga/desliga | ❔ | 🟡 agenda e visitas internas | ✅ GET de horários + `wh` | a confirmar (Diário, em aberto 1) |
| Portais imobiliários | "Ligar um portal" | ❔ | ➕ [fora] | depende de parceiros | fora |
| WhatsApp | atalho "cliques no WhatsApp" | ❔ | 🟡 tela existe, integração bloqueada | ⛔ P-31/P-32 (confirmar no SDK 108) | aguardar plataforma |
| Origem e UTM | "De onde vieram", campanhas por UTM, ajuda de como montar o link | ❔ | 🟡 link rastreado | ✅ | **mostrar origem e UTM em Números** |

## B. Qualificar e acompanhar
| Capacidade | Verta | Neutto | Nosso app | Plataforma | Direção |
|---|---|---|---|---|---|
| Lista de leads (Contato, Etapa, Origem, Chegou) | ✅ vazio com 3 ações e linha "Exemplo" | ❔ | ✅ Clientes lista e ficha | ✅ | padrão de **estado vazio com exemplo** vale adotar |
| Cadastro manual com aviso LGPD | ✅ "fica sem data de autorização" | ❔ | 🟡 | ✅ | **adotar o aviso** |
| Funil em colunas, etapas | ❔ não visto (conta vazia) | ❔ | ✅ Funil | ✅ | mapear depois |
| Temperatura e IA (resumir, mensagem, próxima abordagem) | "Verta IA" (chat sobre dados) | ❔ | ✅ botões no funil (A3) | ✅ | **nosso modelo (botão na tela) é mais alinhado ao princípio**; o chat do Verta equivale ao Assistente |
| Tarefas ligadas a lead, imóvel, proprietário, com voz | ✅ painel lateral, etiquetas, prioridade, ditado | ❔ | ✅ tarefas | 🟡 sem `drawer` (usa modal); ✅ `transcrever` | ditado é viável; **vínculo com imóvel** a conferir |
| Tarefa automática por evento | ✅ "Levar a proposta ao proprietário" ao abrir negócio | ❔ | 🟡 | ✅ eventos | **regra "um evento, uma consequência"** |
| Cronômetro de primeiro contato | KPI "Primeiro contato" no Início | ❔ | 🟡 depende do WhatsApp | ✅ `eventos.agendar` | indicador-chave; medir por corretor |

## C. Imóveis, apresentar e visitar
| Capacidade | Verta | Neutto | Nosso app | Plataforma | Direção |
|---|---|---|---|---|---|
| Cadastro de imóvel | 7 passos laterais, prévia "Como fica no site", checklist "1 de 4 prontos", rascunho automático, código ao salvar | ❔ | ✅ 4 passos, fotos primeiro, IA lê fotos, "o que falta" | ✅ | equivalente; **prévia ao vivo** a considerar |
| Preencher por link, áudio, foto | ✅ "Cole o link do anúncio; áudio e fotos também valem" | ❔ | 🟡 fotos | ✅ áudio e fotos; 🟡 link (rede e termos) | **áudio e texto colado primeiro; link só com decisão** |
| "Só você vê" (campos privados) | ✅ passo separado | ❔ | ✅ | ✅ | manter |
| Apresentação por link privado | ✅ 4 caminhos (imóvel, comparar, bairro, branco), "você vê quando ele abre" | ❔ | 🟡 seleções e Portal do Cliente | ✅ | **aviso de abertura** vira evento e tarefa de retorno |
| Dados de bairro (IBGE) | ✅ | ❔ | ➕ | — | **fora** (decisão do dono) |
| Pós-visita | ❔ | ❔ | ✅ retorno da visita | ✅ | manter |

## D. Negociar, medir e conteúdo
| Capacidade | Verta | Neutto | Nosso app | Plataforma | Direção |
|---|---|---|---|---|---|
| Negócios em quadro (Proposta, Aceite, Documentação) com chips ("vence amanhã", "sinal recebido") | ✅ privado; site só vê Reservado/Vendido/Alugado | ❔ | ✅ Negociações e Negociador (sigilo de recuo) | ✅ | **nosso é mais forte**; ganhar **checklist por etapa** e chips de vencimento |
| Analytics (visitantes, imóveis vistos, cliques no WhatsApp, leads, páginas, aparelhos) | ✅ | ❔ | 🟡 Números; Página mostra "—" | 🟡 só por sinal `wh` (§ 3.2) | **decisão 2: mapear é indicador importante**; número "estimado" |
| Conteúdo | blog, bairros, escritórios, imprensa, depoimentos com IA | ❔ | ✅ Estúdio Instagram | ✅; imagem por IA ⛔ V2 | **só Instagram por ora**; Google fora |
| Assistente de IA | chat com limite diário "0 de 300", Artefatos, Memória | ❔ | ✅ Assistente | ✅ | **mostrar custo e limite**; relatório do mês e memória a estudar |
| Indicação e depoimento no pós-venda | depoimentos como conteúdo do site | ❔ | ➕ | ✅ eventos | **decisão 5: automação simples na fase 2** |

## E. Parcerias e marketplace (só o que o print público do Neutto mostra)
| Capacidade | Neutto [N] (1 print público) | Nosso app (spec, **fase 5**) | Plataforma | Leitura |
|---|---|---|---|---|
| Ofertar imóvel para parceria | Tela única: cartão do imóvel, controle de "parte de quem vender, um percentual da comissão" (0 a 100%, exemplo 50%), **valores em R$ dos dois lados** (R$ 22.200,00 cada), botão "Oferecer este imóvel" | `compartilhamentos.divisao_pct_parceiro`, `parcerias`, termo, ciência do titular se exclusivo, `protecoes_cliente`, `perfis_rede` | ⛔ exige exceção de isolamento (como `vitrine_publica`) | Modelo de dados nosso **cobre**; o que o Neutto mostra de melhor é a **UX**: percentual e **reais dos dois lados ao vivo** |
| Vitrine para quem vende | Lista de imóveis de outros com "**Se vender, recebe R$ X**" (ganho antes do percentual) | "Imóveis de parceiros" (fase 5) | idem | **Mostrar o ganho em R$**, não só %, é ideia a guardar |
| Regras combinadas antes | Slogan "com as regras combinadas antes" | Termo digital de parceria (assinatura eletrônica fica na fase 6) | — | Nosso é juridicamente mais completo; Neutto vende **simplicidade** |
| Gancho comercial | "Ofertar e ter até 5 parcerias é grátis"; abre por cidade (Chapecó, Pinhalzinho, Xanxerê) | — | plano é da plataforma | Estratégia de **lançamento local e freemium**; guardar |
| Marca e navegação | Funcionalidades, Preços, Treinamentos, Blog, Novidades | — | — | **Treinamento e comunidade** como canal de aquisição; guardar |
| Todo o resto do Neutto | ❔ | | | **Aguarda o material do dono** |

## F. Ideias do Verta que valem registrar (sem decidir)
1. **Fontes da IA com "Nunca entra:"** escrito ao lado de cada fonte; dá confiança e é barato.
2. **Estado vazio com exemplo marcado "Exemplo"** e 1 a 3 ações.
3. **Limite e custo da IA à vista** ("0 de 300 hoje"; "teste não conta no limite").
4. **"Só lê, nunca muda nada"** como promessa do atendente; casa com nosso princípio "IA propõe, corretor confirma".
5. **Atalho `Ctrl+Enter` para salvar** em formulários.
6. **Checklist "o que falta para publicar"** (já temos algo parecido).

## G. O que o app já faz melhor que o Verta (pelo que foi visto)
Negociação com sigilo e validações de código; Portal do Cliente por link sem senha; Estúdio de Instagram integrado; isolamento por conta; Padrão B de três colunas (lista, foco e contexto). O Verta usa muitos itens de menu (18); o nosso princípio (7) é mais enxuto.
