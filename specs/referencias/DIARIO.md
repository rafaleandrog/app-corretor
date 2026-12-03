# Diário do estudo de referências (Verta, Neutto, UrbiVerso)

> Registro vivo do trabalho de estudo. Cada sessão acrescenta uma entrada no fim e atualiza "Decisões do dono" e "Em aberto". **Nenhum item daqui foi para o Estado da Arte**: por ordem do dono (02/12/2026), por enquanto só se estudam mecânicas e telas e se comparam as referências. Quando o dono mandar, as decisões firmes viram proposta de PR do Estado da Arte, em PR separado.

## Regras deste estudo
1. Estudar três coisas juntas: (a) o que a **plataforma UrbiVerso entrega** (SDK 108), (b) o que **queremos** na mão do corretor, (c) o que **Verta e Neutto** entregam. Ver `plataforma-urbiverso.md` e `comparativo-verta-neutto-nosso.md`.
2. Não alterar `.claude/estado-da-arte/`, a spec, o plano nem o código por conta deste estudo.
3. Tudo que for conclusão fica escrito aqui ou nos arquivos ao lado; a conversa só discute.
4. Marcas: **[V]** visto no Verta · **[N]** visto no Neutto · **[T]** o app já tem ou a spec já prevê · **[P]** proposta · **[fora]** fora do destino atual.
5. Princípios herdados: o app evolui, não substitui; menos é mais (7 telas no menu); IA propõe e o corretor confirma; isolamento entre corretores é inegociável.

## Fontes já analisadas
| Fonte | Conteúdo | Cobertura |
|---|---|---|
| Verta, 19 prints (conta em teste, quase vazia) | Início, Leads (lista e novo), Negócios (quadro e abrir), Agenda (horários de visita), Tarefas, Apresentações (lista e nova), Imóveis (cadastrar), Atendente do site (5 abas), Conteúdo do site, Analytics, Verta IA | Telas sem dados. Faltam funil populado, ficha de lead, Captação, Proprietários, Condomínios, Lançamentos, Mercado, editor de apresentação, widget público, celular |
| Neutto, 1 print da página pública `/funcionalidades/marketplace` | Marketplace de parcerias: oferta de imóvel com divisão de comissão e vitrine | Só marketing. **Nada da área logada do Neutto foi visto.** O domínio `neutto.com.br` não é alcançável da nuvem (rede restrita; o dono recusou liberá-lo). **Atualização 03/12:** o dono mandou 13 prints da área logada (conta de teste): ver linha abaixo |
| Neutto, 13 prints da área logada (03/12/2026) | Visão Geral (topo e base), Minha conta › Plano, Portais, Estúdio (Modelos com visual ligado e desligado, Marca), Propostas com o conector de agente, Leads, Negócios (Funil, Encerrados, Agenda) | Conta de teste quase vazia. Faltam Imóveis, Condomínios, Clientes, Marketplace ("Em breve"), Meu Site, Métricas, Estúdio Agenda e Acervo, fluxo de ativar portal, abas da conta, celular. Mapa: `neutto/mapa.md` |

## Decisões do dono
**02/12/2026, respostas às seis perguntas do `fluxo-alvo-crm-conteudo.md`:**
| # | Tema | Resposta | Como entendi |
|---|---|---|---|
| 1 | Atendente IA no site | "Fase 1 no começo, podendo ser aperfeiçoado com o tempo" | Entra **já na fase 1, numa versão enxuta**, e evolui por versões. Detalhe do que é a versão enxuta: `plataforma-urbiverso.md` § 3.1 |
| 2 | Marcação de visita pela página e medição | "Se for possível mapear, é um indicador importante" | **Leitura a confirmar** (ver "Em aberto"): medir visitas e pedidos vindos da página é indicador importante, desde que tecnicamente possível |
| 3 | Textos para o Google (blog e bairros) | "Instagram" | Conteúdo fica **só no Instagram** por ora; blog e Google **[fora]** |
| 4 | Dados de mercado por bairro (IBGE) | "Fora" | **[fora]** |
| 5 | Pedir indicação e depoimento no pós-venda | "Sim" | Entra como **automação simples na fase 2** |
| 6 | Menu de 7 telas, tudo dentro das telas atuais | "Pode ser" | Vale como premissa do estudo (sem item novo de menu) |

**02/12/2026, direção do estudo:** não preencher o Estado da Arte ainda; estudar mecânicas e telas com o que o UrbiVerso entrega, com o que queremos para o corretor, e comparar com o Neutto; continuar a discussão na conversa e registrar nos arquivos.

**03/12/2026, direção do dono (nova etapa):**
- Fazer a **junção**: o que é comum e diferente entre Verta e Neutto, o que aproveitar, alinhado ao plano e ao Estado da Arte, e **garantido pelo que o UrbiVerso entrega**.
- Definir um **MVP enxuto e garantido** (CRM, automação, agente) e um **backlog** de tudo o mais (cópia ou ideia original); ambos entram no **Estado da Arte**, por PR.
- **O app pode perder muita coisa** e ficar minimalista no começo; cresce por ondas. Descrever as **issues**, **sem alterar o app** por enquanto; antes, discussões.
- Objetivo do app: CRM do corretor com funcionalidades agênticas, automações e tudo que o UrbiVerso entrega, para controle, comunicação, contato, criação de conteúdo e envio de materiais, que **melhorem a conversão**.
- **Isto reverte o princípio da v1 "o app evolui, não substitui"**: registrar como aprendizado do dono quando for ao painel e propor a troca no Estado da Arte v2.

## Achado de plataforma (03/12/2026)
O app já declara **36 ferramentas MCP**, mas o corretor, como usuário **externo**, **não emite o próprio token** (`/tokens-api/meus` recusa externo; o token é emitido por quem tem a alçada Usuários). O "Conecte seu agente" do Neutto não fica self-service: no piloto, **ativação assistida** pela plataforma e pedido ao shell.

## Em aberto
1. **Resposta 2, confirmar:** a pergunta era sobre marcar visita pela página pública com confirmação do corretor. A resposta fala em "mapear" e "indicador". Quero confirmar: (a) a marcação de visita pela página entra? (b) medir visitas e cliques da Página é o indicador a que você se refere?
2. **Neutto:** mapa separado pronto (`neutto/mapa.md`). **A junção com o Verta e o nosso app (entra, sai, fica para depois) foi adiada por ordem do dono**; o `comparativo-verta-neutto-nosso.md` ainda não foi atualizado com a coluna [N] de propósito.
3. **Marketplace de parcerias:** a spec já o prevê como **fase 5 (Rede)**; o Neutto o põe no centro. Decidir se algo da versão simples do Neutto sobe de fase (ver comparativo, linha "Parcerias").
4. **WhatsApp:** a spec registra P-31 e P-32 como não existentes no SDK 100. O SDK instalado agora é o 108 e não achei nos docs dele a verificação GET da Meta. **A confirmar** com o time da plataforma antes de qualquer plano.

## Log de sessões
| Data | O que foi feito | Arquivos |
|---|---|---|
| 03/12/2026 | Junção: síntese Verta × Neutto × nosso app, proposta de Estado da Arte v2 (MVP garantido, spikes, ondas) e issues em rascunho; nada alterado no app nem no Estado da Arte real | `sintese-verta-neutto-nosso.md`, `proposta-estado-da-arte-v2.md`, `issues-propostas.md`, este diário |
| 03/12/2026 | Documento específico do Neutto a partir de 13 prints (separado do Verta, sem junção) | `neutto/mapa.md`, `neutto/telas.json`, este diário |
| 02/12/2026 | Kit de mapeamento (prompt da extensão, modelo, roteiro, script de captura); fluxo-alvo a partir dos 19 prints do Verta; respostas do dono; análise da plataforma e comparativo | `README.md`, `prompt-extensao-chrome.md`, `roteiro-captura.md`, `scripts/`, `_modelo/`, `fluxo-alvo-crm-conteudo.md`, `plataforma-urbiverso.md`, `comparativo-verta-neutto-nosso.md`, este diário |

## Próximos passos sugeridos
1. Dono confirma "Em aberto" 1 (visita pela página e medição).
2. Mapear o que faltou do Verta (funil populado, ficha de lead, editor de apresentação, widget público, celular).
3. Desenhar, só em papel, a **versão enxuta do Atendente IA no site** (conversa, regras, limites de custo) e a **medição da Página**.
4. Quando o dono mandar: proposta de PR do Estado da Arte com o que estiver firme.

## 03/12/2026 · rodada 3 (respostas do dono)
- Menu de 6 itens: aprovado. Campo de comissão: aceito; nome novo proposto **"Comissão prevista"**. Estúdio: simplificar. Portais na Onda 3: sim. Spike do Atendente IA: sim.
- **Decisão:** manter a lógica do app com **interface agêntica desde o começo**. Mensageiro e Negociador são exemplos de "Agentes": habilidades e contexto próprios, do corretor ou da plataforma, atuando com clientes, proprietários e outros. Anula o "congelar Negociador/Mensageiro" da proposta v2 e da issue B2 (a revisar).
- Dúvida do dono sobre token de usuário externo: respondida no chat (externo não emite o próprio; "pedir ao shell" = pedir à equipe da plataforma).
- Novos estudos: `fabianoculler/analise.md` (landing), `meta-instagram-minimo.md`.
- Pendente: confirmar o que o dono quis dizer em "resposta 2" (visita agendada pela página, medir visitas, ou ambos).
- Nada gravado no Estado da Arte real nem no GitHub.

## 03/12/2026 · rodada final (respostas às 14 perguntas)
- Decisões fechadas e registradas no Estado da Arte v2 § 15 e no playbook `.claude/estado-da-arte/arco-mvp.md` (concessões do dono, fluxo, modelos, títulos, agendamento).
- Estado da Arte v2 mergeado (#278). Coordenadora Opus e tarefa agendada de 30 em 30 minutos criadas pela sessão de estudo. Resposta 2: medir na MVP, marcar visita na Onda 2.
