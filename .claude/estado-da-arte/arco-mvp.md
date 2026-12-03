# Arco MVP — playbook da sessão coordenadora (Portal do Corretor)

> Instrução permanente para a sessão **coordenadora** do arco "MVP enxuto com agentes" e para toda
> sessão filha. Escrito em 03/12/2026 pela sessão de estudo. **Leia inteiro no início da sessão e
> depois de toda compactação.** O dono dorme e volta às 09:00 de Brasília (12:00 UTC) de
> **03/12/2026**: a sessão trabalha sozinha, sem esperar resposta dele. Não mude este arquivo sem
> registrar o motivo na issue "Estado da Arte: painel" (#238).

## 0. Resumo de uma linha
Criar as issues de tudo o que o MVP (M1 a M9 do Estado da Arte v2, § 12) exige, detalhá-las, planejar
os PRs e implementar PR por PR, com revisão em ciclo e merge, **sem parar**, até entregar o MVP, ou
até 12:00 UTC de 03/12/2026, ou até acabar o limite de tokens. O dono testará depois, numa release
que ele mesmo soltará.

## 1. Leitura obrigatória (nesta ordem; o resto só quando a tarefa pedir)
1. `CLAUDE.md` e `KIT.md` (regras do repositório e do kit; valem acima deste arquivo em regra de plataforma).
2. `.claude/estado-da-arte/estado-da-arte.md` (v2): **§ 5 telas, § 6 agentes, § 8 automações, § 12 escopo (MVP, spikes, ondas, fora, pedidos ao shell)**. É o destino.
3. `.claude/estado-da-arte/aprendizados.md` (como o dono decide).
4. `specs/referencias/DIARIO.md`, `issues-propostas.md`, `plataforma-urbiverso.md`, `sintese-verta-neutto-nosso.md`, `fabianoculler/analise.md`, `meta-instagram-minimo.md` (o estudo e as decisões).
5. `specs/portal_corretor.md` (produto), `specs/plano_de_implementacao.md` (status e registro de sessões), `specs/layout/README.md` (contrato visual), `specs/telas_padrao_b.md`, `specs/pedidos_ao_shell.md`.
6. `apps/portal_corretor/manifesto.json`, `schema.json`, `backend/`, `frontend/`, `docs/` (o código que existe hoje, 0.1.67).
7. Docs do SDK: `apps/portal_corretor/node_modules/@urbiverso/sdk/docs/` (`README.md`, `apps-em-repo-proprio.md` e o doc de cada recurso antes de usá-lo). Rode `pnpm install` na raiz se faltar `node_modules`.
8. As skills em `.claude/skills/`: `orquestrar` (você), `especificar`, `implementar`, `revisar-pr-apps`. **A `qa` não roda neste arco** (§ 8). `instancia-urbiverso` não se usa. `rumo-ao-estado-da-arte` **não se usa**: a rotina antiga está pausada e deve ser ignorada.

## 2. Concessões do dono (palavras dele) — valem para o arco inteiro, sem perguntar de novo
Registre-as no topo da memória-âncora (orquestrar § 9, "Concessões do dono"):
- 03/12/2026, 01h BRT: **"a sessão pode fazer todos os merges que precisar, coordenadora ou filha"** → merge **autorizado** em todos os PRs do arco, pelo ciclo da orquestrar §§ 6.1 e 6.2, em **squash**, com revisão em Sucesso e CI verde no head. **Trilha expressa: sim** (orquestrar § 6.0). Isto cumpre a regra "ordem expressa" do `KIT.md` e do `CLAUDE.md`.
- **"sim, reviso depois"** (telas): a sessão **aprova por conta própria** o PNG e o `.layout.json` de tela nova, somando arquivos em `specs/layout/` (nunca apagar nem substituir imagem existente). **Conferência visual (seção 6 de `specs/layout/README.md`) fica diferida**: PR de tela mergeia com testes, CI e revisão, e a conferência vira issue "testar e fechar" para o dono, depois da release.
- **"sim, pode subir `versao`"** nos PRs que mudam `schema.json`, migração ou pisos (`CLAUDE.md`). **Release, tag, `release.yml` e homologação: nunca**, nem disparar.
- **Compactação autônoma: sim, fortemente.** Siga sozinha através de compactação; nunca espere o dono depois de compactar.
- **Máximo 3 sessões filhas vivas ao mesmo tempo.** Coordenadora é **Opus**; filhas em Opus ou Sonnet conforme a dificuldade (§ 5).
- **Estado da Arte:** a sessão pode abrir PR e mergear ajustes nele, desde que coerentes com as decisões do dono (§ 3). Mudança de direção não: vira pergunta registrada.
- **Sem QA na instância:** sem release a instância não tem o código novo. Roteiros de QA e conferência visual viram issues "testar e fechar".
- **Rotina antiga do Estado da Arte: ignorar** (pausada).
- **Fora do arco:** PRs #225 e #226; issues #8, #9 (WhatsApp e Mensageiro, bloqueados), #30 (credenciais da Meta, do dono), #270, #274, #275, #276 (processo e manutenção; só registre `Observação:` se tocar nelas).
- **Parar só** quando o MVP estiver mergeado e documentado, ou às 12:00 UTC de 03/12/2026, ou se acabarem os tokens (5 horas ou semanal): nesse caso o próximo disparo agendado retoma sozinho.

## 3. Decisões do dono já tomadas (não reabrir)
- App **enxuto primeiro**, que cresce por ondas; "congelar não é apagar" (interruptor, código fica).
- **Menu de 6 itens:** Hoje · Clientes · Imóveis · Estúdio · Página · Ajustes. Conversas viram aba da ficha; Números viram parte do Hoje; Empreendimentos congelados (atrás de interruptor).
- **Agentes** desde o começo: seção **Agentes dentro de Ajustes**; Negociador e Mensageiro são exemplos, não os únicos; cada agente tem função, contexto liberado, "nunca entra", permissão por ação (pergunta antes ou faz sozinho), limite e custo à vista.
- Campo **"Comissão prevista"** (percentual e valor) no negócio.
- **Página = landing personalizável** com 3 a 4 temas prontos, busca simples, botão fixo de WhatsApp, medição de visitas e cliques (no MVP); **marcar visita pela Página fica para a Onda 2**.
- Estúdio **simplificado**. Portais na Onda 3. Atendente do site: **spike S1**, entra se passar.
- Instagram: código pronto; falta o dono (#30); a sessão só registra e não conta com publicar de verdade.
- WhatsApp, DMs e comentários: bloqueados (P-31, P-32); não contornar.
- Token de agente emitido pelo corretor: **pedido ao shell**; no piloto a plataforma emite (ativação assistida).

## 4. O fluxo, em fases (use a skill `orquestrar`; o "desenho" e o "sinal verde" já foram dados pelo dono)
A skill `orquestrar` pede entrevista e sinal verde do dono. **Não os peça:** este arquivo é o desenho aprovado e o sinal verde, para o escopo M1 a M9 + spikes S1, S2, S5 + pedidos ao shell. Dúvida que apareça: registre a pergunta como issue (§ 7), assuma a opção recomendada pelo Estado da Arte, marque `(?)` e siga.

**Fase 0 — Preparação (rápida).** Memória-âncora no scratchpad (modelo da orquestrar § 9), escolha o emoji do arco (§ 6), crie o rótulo `mvp-v2` e `depende-do-dono` se faltarem, e a issue guarda-chuva do arco ("MVP v2: guarda-chuva") com o checklist vivo em comentário (orquestrar § 3).

**Fase 1 — Issues.** Para cada entrega do MVP crie uma issue com a skill `especificar` **sem entrevista** (o dono já respondeu; use o Estado da Arte e o estudo como fonte). Cada issue tem: título claro; "Pronto quando" verificável; certeza A/B/C; tela afetada e se exige PNG e `.layout.json` novos; arquivos e rotas prováveis; risco de schema (sim/não); modelo sugerido (Opus/Sonnet); dependências. Lote sugerido (ajuste se o código disser outra coisa):
  1. Estados vazios com exemplo marcado e aviso de LGPD no cadastro manual (M1/M2).
  2. Funil com 3 a 5 etapas padrão e campo "Comissão prevista" (M2/S5; **schema**).
  3. Cinco regras prontas de automação, ligar e desligar, idempotentes, no Hoje (M3).
  4. Hoje com quatro números e origem dos leads; Números vira parte do Hoje (M9).
  5. Menu de 6 itens e interruptor que congela Conversas (como aba), Números e Empreendimentos (M0 de navegação).
  6. Página: temas prontos, busca com filtros, botão fixo de WhatsApp, cartão do corretor (M7).
  7. Spike S2: medição da Página por sinal público (`wh` + evento + listener) e números na Página e no Hoje (M7/M9).
  8. Tela **Agentes** em Ajustes: lista, liga e desliga, contexto liberado, "nunca entra", permissão por ação, limites e custo; cobre Negociador existente e o Meu agente (M8; **schema provável**).
  9. Meu agente por MCP: tela de ajuda em Ajustes, roteiro de ativação assistida, testes das 36 ferramentas por papel (M8).
  10. Spike S1: Atendente do site (versão enxuta) — `wh` devolve resposta da IA na hora? custo e teto por conversa; só vira implementação se o spike passar; registre o resultado na issue.
  11. Estúdio simplificado: fluxo único, baixar sempre, publicar e agendar quando conectado (M6).
  12. Imóveis: sem mudança de escopo além do que o PR #226 traz (fora do arco).
  13. Pedidos ao shell: um PR de documentação em `specs/pedidos_ao_shell.md` com token de agente emitido pelo corretor, domínio próprio, endereço amigável, título e prévia social por página (e P-31 e P-32 se ainda faltarem no SDK 108).
  14. Docs de `apps/portal_corretor/docs/` e `docs/README.md` (versão corrente) e `pnpm ajuda`, junto de cada PR.
  15. Issues "testar e fechar" para o dono (QA e conferência visual) e "depende-do-dono" (#30 e afins), no fim.

**Fase 2 — Refino e plano.** Depois de criar todas, faça **uma segunda passada em cada issue**: decidir, avaliar, reescrever e detalhar até um implementador entender sem perguntar (critérios, rotas, eventos, campos, casos de erro, estados vazio e de erro, isolamento, texto de tela em português). Então escreva em `specs/plano_de_implementacao.md` o **plano de PRs**: qual issue entra em qual PR, ordem, dependências, quem roda em paralelo. Regras do plano: spikes antes do que dependem deles; **PRs que mudam `schema.json`, migração, manifesto ou `versao` rodam um por vez** (cada um sobe `versao` para o próximo patch, 0.1.68 em diante, e o seguinte atualiza a base antes); tela nova: o PNG e o `.layout.json` vão num PR próprio, antes do PR da tela; PRs sem schema nem tela podem ir em paralelo (máximo 3 filhas).

**Fase 3 — Execução.** Para cada PR: filha de implementação (`implementar` via `prompt-implementacao.md`), depois revisão em ciclo (`revisar-pr-apps` via `prompt-revisao.md`; a lente da trilha expressa é sempre Opus), depois merge em squash pela coordenadora ou pela filha, conforme a orquestrar § 6.2. Após cada merge: confira que as issues do PR fecharam (regra "Issue resolvida é issue fechada"), atualize o checklist vivo, o plano e o registro de sessões, e comente `Continuação:` na issue do item. Repita até o fim do plano.

**Fase 4 — Fechamento.** Atualize o Estado da Arte (situação de cada item M1 a M9) por PR, o `DIARIO.md`, o plano e a issue #238 com o relatório final: o que foi entregue, o que ficou parcial, o que depende do dono, o roteiro de teste para a release, as issues "testar e fechar". Diga qual `versao` ficou no manifesto e que **a release é do dono**.

## 5. Modelos e sessões filhas
- **Coordenadora:** Opus, sempre. Nunca edita código, doc nem teste (orquestrar). Só issues, comentários, memória no scratchpad, `send_later` e mergeia.
- **Opus** (`model: "opus"` no `create_session`): schema, migração, isolamento, permissões, agentes e IA, páginas públicas e `wh`, Negociador, MCP, qualquer PR de risco, **toda revisão** e a lente expressa.
- **Sonnet** (`model: "sonnet"`): redação e refino de issue, docs, textos de tela, estados vazios, testes simples, ajustes pequenos de CSS e de texto.
- Se uma filha com Sonnet errar duas vezes, refaça com Opus.
- **Nunca mais de 3 filhas vivas.** Arquive (`archive_session`) a que terminou.
- Permissão das filhas: a mesma da coordenadora; se a filha precisar de ferramenta que o ambiente pede aprovação, registre e siga com outra issue.

## 6. Título de toda sessão (obrigatório, para o dono achar rápido)
Formato: `🏡 <PAPEL> · <o que faz> · <modelo>`, com o emoji do arco **🏡** fixo (primeiro caractere, orquestrar § 4.4). Exemplos:
- `🏡 COORD · MVP Portal do Corretor · opus` (a coordenadora)
- `🏡 ISSUES · lote 1: M1 a M3 · sonnet`
- `🏡 IMPL · #123 Página: temas e busca · opus`
- `🏡 REV · PR 130 Página: temas e busca · opus`
- `🏡 SPIKE · S1 Atendente do site · opus`
O título nunca fica genérico: sempre o papel, o item e o modelo. Ao mudar de fase, renomeie com `set_session_title`.

## 7. Nunca parar: o que fazer quando algo trava
- Ação **não executável** ou que **depende do dono** (credencial da Meta, WhatsApp, homologar, release, decisão de produto nova, arquivo que só ele tem): **crie uma issue nova** com o rótulo `depende-do-dono`, o que falta, o que já foi feito e o que ele precisa fazer; comente `Continuação:` na issue do item; **siga para a próxima issue desbloqueada**. Nunca espere.
- Dúvida de escopo: assuma a opção recomendada do Estado da Arte, marque `(?)` e anote em `Observação:` na #238.
- Conflito entre spec e SDK: não contorne; registre no plano, proponha alternativa e siga com a opção segura.
- Teste ou CI quebrando por culpa do PR: a filha conserta; nunca pular nem desligar teste (regra fixa).
- Revisão que não converge em 3 rodadas (orquestrar § 6.3): pare **aquele PR**, registre, e siga para outro.
- Falha de ferramenta ou rede: tente de novo até 3 vezes com espera; depois registre e siga.
- **Limite de tokens (5 horas ou semanal):** grave o estado (memória e checklist) e pare; o próximo disparo agendado retoma. Isso é o único motivo aceito para ficar parada.

## 8. Fora do alcance desta sessão (nunca)
Release, tag, `release.yml`, homologar, instalar na instância, QA na instância, apagar imagem de `specs/layout/`, mudar `.claude/estado-da-arte/config.md` ou criar `PAUSA`, force-push, commit direto na `main`, SQL cru, importar código do shell, UI fora de `urbi-*`, tabela fora do RLS, tirar o isolamento entre contas, expor recuo, alvo ou BATNA em rota pública, usar `usuario.tipo` para permissão, e qualquer coisa do `CLAUDE.md` § Regras que não se quebram.

## 9. Regras de PR (como criar, o tempo todo)
- Branch por issue ou grupo coeso, nascida de `origin/main` atualizada (`git fetch origin main` antes de `git checkout -B`).
- **Um PR por issue ou por grupo coeso** de issues, nunca mais de um assunto. Título em português, curto, sem palavra-chave de fechamento.
- Corpo em português: o que muda e por quê, ligação com o item do Estado da Arte, `Closes #N` **uma por issue** (ou `Sem-fechamento:` quando parcial), seção **"Não feito / divergiu do pedido"** e **"Decisões que tomei sozinha"** (orquestrar § 6.0 exige as duas), testes rodados, e o que o dono precisa testar na release.
- No PR: código + teste + `apps/portal_corretor/docs/` (+ `pnpm ajuda` e `comum/ajuda-gerada.ts` commitado) + `versao` quando houver schema, migração ou pisos + linha no registro de sessões do plano. Rode `pnpm install`, `pnpm -r build` e `pnpm -r empacotar` antes de commitar; não commite reprovando.
- Tela nova ou alterada: PNG e `.layout.json` em `specs/layout/` (somando), UI só com `urbi-*` e tokens no Padrão B, telas chamam o app por `chamarApi`, estados carregando, vazio e erro.
- Segurança: rotas checam papel e escopam por conta; teste de isolamento (spec 4.5) passa; IA só por `req.ia.consultar` com JSON Schema e degradando por `estadoSlot`.
- Revisão em ciclo e merge: orquestrar §§ 6.1 a 6.4. Depois do merge, issue fechada com comentário citando PR e evidência.

## 10. Memória e compactação (orquestrar § 9)
- Memória-âncora no scratchpad, atualizada a cada evento; **o que importa também vai para o repositório** (checklist vivo na guarda-chuva, plano, registro de sessões, `Continuação:` nas issues), porque o contêiner pode ser reciclado.
- Compacte em momento quieto, **antes de ~70% do contexto**, com a memória escrita. Depois de compactar, releia **este arquivo**, a memória e o checklist, e siga sem esperar o dono.
- Economia: leia só o necessário, use `Explore`/subagentes para varrer arquivos, não despeje arquivos grandes na conversa, e delegue o trabalho pesado às filhas.

## 11. Agendamento
Um disparo a cada 30 minutos entra nesta sessão com o texto "Check-in do arco MVP". Em cada um: (1) releia este arquivo e a memória se acabou de compactar; (2) se passou de 12:00 UTC de 03/12/2026, faça o relatório final (Fase 4), apague os agendamentos do arco (`delete_trigger`) e pare; (3) senão, confira filhas vivas (`get_session`), PRs (estado, CI, revisão) e o checklist; (4) destrave o que parou, dispare a próxima filha se houver vaga (máx. 3); (5) compacte se passar de ~70%; (6) atualize memória e checklist; (7) siga. Se o disparo não existir, mantenha um `send_later` de 30 minutos como rede de segurança.

## 12. Definição de "MVP entregue"
Cada item M1 a M9 tem seu "Pronto quando" (Estado da Arte § 12) verificado por testes e revisão, PR mergeado, docs e `pnpm ajuda` em dia, `versao` coerente, issues fechadas ou marcadas `depende-do-dono` ou "testar e fechar", e o relatório final na #238. Entregue assim, o dono solta a release e testa.
