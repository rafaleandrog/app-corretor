# Síntese: Verta × Neutto × nosso app (o que é comum, o que é diferente, o que aproveitar)

> Estudo, 03/12/2026. Junta `verta/` (19 prints, `fluxo-alvo-crm-conteudo.md`), `neutto/mapa.md` (13 prints), o app 0.1.67 e o que o UrbiVerso entrega (`plataforma-urbiverso.md`). Ainda nada foi decidido nem alterado no app. Legenda de certeza em § 5: **A** existe e está no app · **B** documentado no SDK 108 e com padrão já usado · **C** precisa de teste antes (spike) ou de pedido à plataforma.

## 1. Quem é cada um, em uma linha
- **Verta:** "site + atendente de IA + CRM" para corretor e imobiliária. A IA mora **dentro** do produto (atendente no site, Verta IA, escrever com IA, preencher imóvel por link). Menu de 18 itens.
- **Neutto:** "carteira + funil + divulgação" com foco em **dinheiro** (VGV, comissões em jogo), Estúdio de artes e portais; a IA fica **fora** (conector para Claude e ChatGPT). Marketplace de parcerias ainda "Em breve". Menu de 12 itens.
- **Nós:** escritório do corretor com fila do dia, funil com IA em botões, Portal do Cliente por link, Estúdio de Instagram, Página, Negociador e Assistente. Menu de 8 itens, **mas** com muita profundidade dentro de cada um.

## 2. O melhor de cada um
| Verta | Neutto |
|---|---|
| Atendente IA no site com fontes liberadas e "Nunca entra" | Estúdio: escolhe o imóvel e vê 27 artes já preenchidas |
| Janela de captura e horários de visita pelo site | Kit de marca (3 cores, fonte, cantos) puxado do site |
| Apresentação por link privado com aviso de abertura | "Comissões em jogo" no funil, VGV e VGL na carteira |
| Estado vazio com exemplo e 1 a 3 ações | Cartão de negócio com orçamento, comissão estimada e imóveis ofertados |
| Limite e custo da IA à vista ("0 de 300 hoje") | Conector de agente (MCP) para Claude e ChatGPT |
| Aviso de LGPD no cadastro manual | Portais (Zap, Viva Real, OLX, Chaves na Mão, Imovelweb) com saída automática do anúncio |
| Checklist "o que falta para publicar" | Taxa de conversão do site (acesso → WhatsApp e formulário) |
| Preencher imóvel por link, áudio e foto | Funil de 3 etapas, editável; agenda como visão do CRM |

## 3. O que é comum aos dois (convergências)
Quando **os dois** fazem a mesma coisa, é sinal de padrão de mercado. Estas são as ideias com mais chance de pertencer ao MVP.

| # | Ideia comum | Verta | Neutto | Nosso hoje | Leitura |
|---|---|---|---|---|---|
| C1 | **Lead entra com origem e já vira item do funil** | Leads (Origem, Etapa) + Negócios | Leads → negócio "Novo", origem por portal/site/manual | ✅ contato com origem e funil | manter; **origem sempre visível** |
| C2 | **Funil em quadro com poucas etapas** e cartões | Proposta · Aceite · Documentação | Novo · Em atendimento · Finalizado | ✅ funil com etapas configuráveis | **começar com poucas etapas padrão** |
| C3 | **Tarefas e agenda ligadas ao lead e ao imóvel** | Tarefas + Agenda | Agenda dentro do CRM | ✅ | manter |
| C4 | **Site próprio por subdomínio com métricas** (acessos, WhatsApp, formulário) | Site principal + Analytics | Meu Site + Acessos e visitas | 🟡 Página sem medição ("—") | **medir a Página** (spike) |
| C5 | **Formulário do site vira lead** | Janela de captura | Formulários enviados | ✅ `formulario_lead` → `lead_recebido` | manter; janela flutuante depois |
| C6 | **Portais como origem de lead** | "Ligar um portal" | Portais (3 grupos) | ➕ fora | **Onda 3** (parceiros e credenciais) |
| C7 | **Cadastro de imóvel guiado**, com rascunho, checklist e público/privado | 7 passos, "1 de 4 prontos" | Públicos/Ocultos/Privados/Rascunhos | ✅ 4 passos, "o que falta", visibilidade | manter |
| C8 | **Painel inicial com números + primeiros passos dispensáveis** | Início, "Primeiros passos 3/5" | Visão Geral, "Onde começar" | ✅ Hoje | manter; **KPIs de dinheiro** |
| C9 | **Estado vazio com exemplo marcado** | "Exemplo" | "Exemplo" | 🟡 | **adotar em todas as telas** |
| C10 | **Criar global** e busca | Buscar ⌘K | "+ Novo" | ✅ Criar e Buscar | manter |
| C11 | **Proposta privada, ligada ao negócio** | Propostas privadas | Propostas (também do site) | ✅ Negociações | **simplificar** (§ 4) |
| C12 | **IA sobre os dados da conta** | Verta IA | Conector MCP | ✅ Assistente + 36 ferramentas MCP declaradas | **agente é o lugar de crescer** |
| C13 | **Menu agrupado e curto** | 4 grupos | 4 grupos | 🟡 8 itens | **6 itens** (§ 4) |
| C14 | **Teste grátis sem cartão e plano** | sim | sim | plataforma | fora do app |
| C15 | **Condomínios** como módulo | Condomínios, Lançamentos | Condomínios | 🟡 Empreendimentos | **Onda 3** |

## 4. O que é diferente (só um tem) e o que fazer
| Só no Verta | Leitura |
|---|---|
| Atendente IA no site | **Já decidido: fase 1, versão enxuta** → spike para garantir (S1) |
| Apresentações por link | Nossa **Seleção + Portal** cobre; ganhar o **aviso de abertura** |
| Conteúdo/blog para o Google, Mercado/IBGE | Fora (decisão do dono) |
| Horários de visita pelo site | Onda 2 (depende da resposta 2) |
| Proprietários, Lançamentos | Onda 3 |
| **Só no Neutto** | **Leitura** |
| Estúdio com modelos próprios, kit de marca, Motion | Onda 2 (spike de renderização S4); MVP mantém o fluxo atual |
| **Conector de agente (MCP)** | **MVP**: já temos 36 ferramentas; falta a tela e o token (S3) |
| VGV, VGL, comissões em jogo | **MVP-lite**: campo simples de comissão no negócio (S5) |
| Marketplace de parcerias | Onda 3 (e ainda "Em breve" nele) |
| Planos Corretor/Imobiliária, Membros, Grupos de acesso, Lixeira | Da plataforma |
| Mapa de calor de atividade | Não prioritário |

**O que temos e eles não** (manter como diferencial): Portal do Cliente por link sem senha com conversa e agenda; seleções com reação; Negociador com piso, sigilo e aceite do corretor; isolamento por conta garantido pelo banco; fila "o que faço agora" no Hoje; Assistente que responde pelo manual do app.

## 5. Princípios do app enxuto (derivados dos dois)
1. **Seis itens de menu**, tudo o mais dentro de abas e do botão Criar.
2. **Uma pergunta por tela:** "o que faço agora?" (Hoje), "quem são e onde estão?" (Clientes), "o que tenho para vender?" (Imóveis), "o que publico?" (Estúdio), "como me acham?" (Página).
3. **Poucas etapas de funil por padrão** (3 a 5), editáveis.
4. **Origem e dinheiro sempre à vista** (origem do lead; comissão em jogo).
5. **IA propõe, o corretor confirma**; IA como botão no lugar, mais **um agente externo** para quem quiser conversar com os dados.
6. **Automação como regras prontas**, ligar e desligar, não um construtor de fluxos.
7. **Estado vazio ensina**, com exemplo marcado e 1 a 3 ações.
8. **Nunca vaza**: cada fonte da IA e cada página pública diz o que **nunca** entra.
9. **Só entra no MVP o que a plataforma garante**; o resto espera spike ou onda.
10. **Congelar não é apagar**: o que sai do menu continua no código, atrás de um interruptor, até o dono decidir.
