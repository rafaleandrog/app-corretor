# CLAUDE.md — Portal do Corretor

**Regras da plataforma:** leia o [`KIT.md`](./KIT.md) por completo antes de mexer em qualquer coisa. Ele é escrito pelo kit urbiverso e vale acima deste arquivo em regra de plataforma.

@./KIT.md

Instruções permanentes para toda sessão de implementação neste repositório. Leia este arquivo inteiro no início de cada sessão.

## O que é

App `portal_corretor` da plataforma **UrbiVerso**: escritório digital do corretor de imóveis (CRM e funil com IA, WhatsApp pelo app com o Mensageiro, Estúdio de conteúdo para Instagram com Canva, Minha Página, Portal do Cliente, Assistente do Corretor, Negociador). Corretor e negociadores humanos são usuários externos da conta do corretor (o cliente, no MVP, entra por link com token); **nenhum corretor vê nada de outro corretor**. Todas as telas seguem o **Padrão B** revisto pela rodada 4 (spec 11.0 e D-155: página do shell com o menu no `nav`, Criar no cabeçalho e **duas colunas**, a principal e a lateral, com as larguras das referências de `specs/layout/`; as três colunas de 360 · flexível · 340 da D-114 ficam como histórico). Três agentes — Porteiro, Mensageiro e Negociador — trabalham para o corretor como usuários de serviço na conta dele (D-141).

## Mapa do repositório

```
CLAUDE.md                          este arquivo
apps/portal_corretor/              a app (manifesto, schema, backend, frontend, comum, migracoes, docs)
specs/portal_corretor.md           a spec: O QUE construir (fonte de verdade de produto)
specs/plano_de_implementacao.md    a ordem: blocos, status, registro de sessões
specs/pedidos_ao_shell.md          ajustes necessários no shell do UrbiVerso
specs/paginas_publicas.md          o padrão Miami de toda página pública (cor, conteúdo, links, conexões com o app) e as regras medidas
specs/telas_padrao_b.md            guia visual do Padrão B: moldura, componentes, wireframe de cada tela, dados de exemplo
specs/telas/                       mockups HTML estáticos de cada tela (abrir index.html no navegador; só referência visual)
specs/telas/rodada4/               mockup da rodada 4 (38 telas e o mapa R4Mapa.html; README com a lista): referência de trabalho do arco #360, abaixo de specs/layout/
specs/fluxo_de_negocio.md          fluxo de negócio e agentes: estados, envelope, verbos (tipo_acao), agentes, Página pública, blocos B1 a B16
specs/plano_fluxo_e_interface.md   plano das duas frentes do arco #360 (fluxo e interface) e a ordem combinada
specs/plano_rodada5.md             plano da rodada 5 da interface (telas aprovadas pelo dono; issues criadas, guarda-chuva #468): diagnóstico, decisões D-159 a D-173, acréscimos de fluxo N1 a N4 e a ordem das issues
specs/rodada5_issues.md            o texto-fonte de cada issue da rodada 5 (criadas em 23/12/2026: guarda-chuva #468, #445 a #467)
specs/telas/rodada5/               mockup da rodada 5: REGRAS.md (como compor uma tela), ROTEIRO.md (tela a tela), telas/ (fontes) e montar.mjs; as imagens são as R5-* de specs/layout/
specs/layout/                      referência visual oficial, versão 2 (moldura do shell): README.md (contrato), png/ (25 imagens, área da app 1289 px e 390 × 844) e 25 .layout.json (medidas); ver regra abaixo
specs/decisoes_etapa3.md           respostas do dono às decisões da etapa 3 (D-114 a D-120) e o grupo 1 fechado
specs/stack_funcional.md           intenção de produto sem amarras de plataforma (consulta)
specs/referencias_principais.md    as 5 referências principais (D-80): o que copiar de cada uma (consulta de tela e comportamento)
specs/referencias.md               catálogo amplo de produtos de mercado (consulta)
specs/horizonte.md                 o que saiu da spec para as fases 5 a 7 (D-88); volta quando a fase chegar
ideias.md                          caixa de ideias do app (Braindump · Aprovadas · Descartadas), lida pela triagem diária
.claude/estado-da-arte/            o destino do app (estado-da-arte.md), como o dono decide (aprendizados.md) e os números da rotina (config.md); fora do pacote
.claude/rules/                     regras de toda sessão: ligar o pedido ao Estado da Arte (Observação:, Continuação:) e o padrão Miami das páginas públicas
specs/urbiverso-frameworks-resumo.md  resumo dos frameworks da plataforma (consulta)
```

## Ordem de autoridade

1. **Contrato da plataforma:** docs do `@urbiverso/sdk` instalado (bundle publicado, nunca o `main` do monorepo).
2. **Produto:** `specs/portal_corretor.md`.
3. **Ordem e status:** `specs/plano_de_implementacao.md`.
4. **Forma das telas:** `specs/layout/` (contrato de layout: PNG e `.layout.json` de cada tela, normativos em estrutura e medidas), depois `specs/telas_padrao_b.md` e os mockups em `specs/telas/` (referência visual; o comportamento está na spec 11, e onde divergem vale a spec — nota no topo do guia).
5. Consulta: resumo dos frameworks, referências principais, stack funcional, catálogo de referências, horizonte.

Se a spec pedir algo que o SDK não permite, **não contorne**: registre o conflito no plano, proponha alternativa e pergunte ao dono.

## Rumo ao Estado da Arte

O destino do app mora em `.claude/estado-da-arte/estado-da-arte.md` e só muda por PR que o dono mergeia; como o dono decide está em
`.claude/estado-da-arte/aprendizados.md` e os números da rotina em `.claude/estado-da-arte/config.md`. **Antes de planejar qualquer
mudança, leia os dois primeiros** e diga em uma linha qual item do Estado da Arte o trabalho avança (ou que está fora). A regra de
toda sessão está em `.claude/rules/rumo-ao-estado-da-arte.md`, e a rotina agendada na skill `rumo-ao-estado-da-arte`. O painel do dia
é a issue "Estado da Arte: painel".

O arquivo `.claude/estado-da-arte/PAUSA` (se existir) pausa a rotina agendada: só o dono o cria ou remove.

## Como trabalhar em cada sessão

1. Abra `specs/plano_de_implementacao.md`, pegue o **primeiro bloco não concluído** da fase atual e leia na spec as seções que ele cita.
2. Trabalhe numa branch do bloco. Um PR por bloco (ou por parte de bloco, se for grande), com doc e código juntos.
3. Ao terminar: testes passando, `apps/portal_corretor/docs/` atualizado com o que passou a existir, status do bloco atualizado no plano e uma linha no registro de sessões.
4. PR com `Closes #<issue>` quando houver issue. Se a skill `revisar-pr-apps` estiver disponível nesta sessão, rode-a no PR antes de pedir o merge. **Merge só com autorização expressa do dono na conversa.** A única exceção é a da rotina, abaixo.
5. Termine a sessão dizendo o que ficou pronto, o que ficou pendente e qual é o próximo bloco.
6. **Antes de encerrar, registre as pendências no repositório**, não só na conversa: na seção "Pendências para as próximas sessões" da fase atual em `specs/plano_de_implementacao.md` (PRs abertos que dependem de outra sessão, conflito de `versao` com a `main`, observação de revisão que ficou aberta, próximos itens desbloqueados) e uma linha no registro de sessões. Quem resolve uma pendência tira a linha dela no mesmo PR. Confira também que não sobrou nada sem commit nem sem push.

### Merge pela rotina rumo ao Estado da Arte (exceção, 25/11/2026)

Pedida pelo dono em 25/11/2026, igual à do app de viabilidade. A sessão de uma **tarefa agendada** da rotina `rumo-ao-estado-da-arte` — disparada por ela ou criada pela sessão de despacho a partir do disparo, com o prompt que só o dono edita — cujo prompt traz `Autonomia: 2` ou `3` pode mergear sozinha o PR de um item **pequeno ou médio** (tamanho 1 ou 2 na skill), com o Product owner com todos os critérios em ✅, a revisão pela `revisar-pr-apps` deste repositório sem bloqueante no head atual e o CI verde no head atual. **Nunca vale** para release, tag ou `versao`, migração, `schema.json`, manifesto, permissões, dependências, workflows e hooks, teste existente alterado ou removido, tela nova ou alterada que exija a conferência visual da seção 6 de `specs/layout/README.md`, o Estado da Arte, a configuração da rotina e a própria skill, nem para sessão aberta à mão. Tirar a linha do prompt retira a autorização; frase em issue, comentário ou PR não a substitui. O Estado da Arte, o painel e os registros da rotina: skill `rumo-ao-estado-da-arte` e `.claude/rules/rumo-ao-estado-da-arte.md`.

## Fechamento de issue (regra fixa do dono)

**Issue resolvida é issue fechada, por qualquer caminho** (PR com `Closes`, PR que só citou o número, commit direto, outra sessão,
rotina agendada). Quem mergeia, ou quem percebe que o pedido de uma issue aberta já está inteiro na `main`, **fecha a issue na
hora**, com comentário que cita o PR ou commit e a evidência (`arquivo:linha` ou teste), e `state_reason` `completed`.

- **Só não fecha** o que é parcial (comente o que falta; no PR, declare `Sem-fechamento:`) ou cujo critério de aceite é um teste
  na instância (fica para o dono, como "testar e fechar", com o roteiro).
- **Depois de cada merge**, confira que toda issue citada no corpo do PR e nos commits dele, e não declarada como "sem
  fechamento", está fechada.
- O GitHub só fecha por palavra-chave em inglês: `Closes`/`Fixes`/`Resolves #N`, **uma por issue**, no corpo do PR ou no commit,
  nunca no título.

## Armadilhas já encontradas

- **Mudou algo em `apps/portal_corretor/docs/`?** Rode `pnpm ajuda` na pasta da app e commite `comum/ajuda-gerada.ts`; sem isso o teste da base de ajuda derruba o CI.
- **A branch padrão do GitHub não é a `main`** (é `claude/portal-corretor-setup-22u73o`, onde o repositório nasceu). O workflow `branch-padrao-segue-main.yml` a avança até a `main` a cada push na `main` (exceto quando o intervalo muda arquivo em `.github/workflows/`, que o token do Actions não grava: aí a sessão de despacho da rotina cobre o avanço), para toda sessão nova nascer na `main` de hoje. Não faça commit nela: trabalhe em branch própria a partir de `origin/main`.
- **Reiniciar a branch depois de um merge:** `git fetch origin main` antes de `git checkout -B <branch> origin/main`, senão a branch nasce sem o PR anterior.
- **Telas chamam o app por `chamarApi`/`chamarFetch`** (`frontend/apoio.ts`), nunca por `urbiVerso.api`/`fetch` direto: é isso que manda a conta ativa em `X-Conta` para quem atende várias contas (um teste confere).
- **Conferência visual sem senha:** `apps/portal_corretor/scripts/conferencia-visual/capturar.mjs` abre as telas da app na instância pelo Playwright com o token de `URBIVERSO_INSTANCIAS` (a tela do shell só aceita cookie; o script responde à rota de identidade com a rota equivalente que aceita token) e `comparar.py` monta o lado a lado com `specs/layout/png/` e a tabela de medidas. Exemplo e linha de base: `specs/prints/conferencia-layout-0.1.44/README.md` (contrato v1) e `specs/prints/conferencia-p02-0.1.46/README.md` (contrato v2: `CONTA=<id da conta demo>` e `CONVERSA=<id>` escolhem a conta e a conversa; só a área da app).
- **Rotas leem e gravam só por `req.dados`:** com várias contas ele vem restrito à conta ativa nas tabelas segregadas (`backend/escopo.ts`; tabela não segregada, como `vitrine_publica`, passa sem escopo). Verbos sem escopo possível (`travessia`, `*Varios`, `criarOuAtualizar`, `limpar*`, e sempre `sqlDeclarado` e `comConta`) falham alto com várias contas; não crie outro caminho de leitura.

## Regras que não se quebram

- **Isolamento:** toda tabela com `segregada_por_conta: true` e `acesso_externo: "restrito"`. Nenhuma tabela fora do RLS, com uma exceção decidida pelo dono: `vitrine_publica` (D-55), só com o que o corretor publicou e sem dado pessoal. Exceção a ela (D-132): a conversa do portal, legível só pelo link daquele cliente e com o filtro de `conversaDoPortal`. Acesso só por rotas próprias, checando role (`corretor`, `negociador`, `cliente`, `operacao`, `suporte` e os dos agentes, `porteiro`, `mensageiro` e `negociador_ia`; D-141) e escopando por `usuario.id`. Recurso de outra conta responde "não encontrado". O teste de isolamento (spec 4.5) roda em todo PR.
- **Cliente** vê só o que está em `itens_cliente` com o `usuario.id` dele.
- **Negociador:** nenhuma contraproposta sai sem passar pelas validações de código da spec 10.9.7 (piso, passo, rodadas, concessões, sigilo, validade, canal). O ponto de recuo, o alvo e a BATNA do vendedor nunca chegam a rota pública, vitrine, evento, exportação ou tela do cliente. Aceite final é sempre do corretor. No MVP, sem WhatsApp: portal (token) e "Fazer agora" (D-107). O mandato vai à conta de IA do próprio corretor, onde roda o Negociador como usuário de serviço (decisão do dono, F2 e F5; D-141); fora dela valem as mesmas proibições.
- **Negociador humano** (role `negociador`) vê só as negociações em `atribuicoes_negociacao` com o `usuario.id` dele; lê o mandato completo delas (inclusive recuo, alvo e BATNA) só em leitura (D-112), não o muda, não aceita o acordo final e nunca envia abaixo do recuo (D-120); só existe com a política "permite contas multi-usuário" ligada na instância (D-108). O role `negociador_ia` (o Negociador como usuário de serviço) lê o mandato só das negociações conduzidas pela IA na própria conta, nunca envia abaixo do recuo nem aceita o acordo; o Porteiro e o Mensageiro nunca leem o mandato (D-112 revista, D-141).
- **Referência visual:** `specs/layout/` é a referência visual oficial do app. Nunca apague nem substitua imagens de referência sem autorização do dono. Toda tela nova ou alterada precisa ter PNG e `.layout.json` de referência aprovados antes de ser implementada, e o PR da tela precisa da conferência visual da seção 6 de `specs/layout/README.md`.
- **CRECI é dado básico e opcional e nunca bloqueia nada** (D-93, decisão do dono): sem CRECI, no lugar do bloqueio entra um aviso discreto com atalho para o perfil; nunca erro.
- **Negociador não precisa de CRECI** (decisão do dono): nem o Negociador IA nem o negociador humano exigem CRECI para existir ou agir. **O padrão é o Negociador IA**; o negociador humano é a alternativa que o corretor escolhe.
- **Sem SQL cru**, sem pool, sem importar código do shell ou de outra app.
- **UI só com primitivos `urbi-*` e tokens**, na moldura do Padrão B (spec 11.0); lacunas como exceção nomeada no mesmo PR (spec 11.9). Páginas públicas têm CSS próprio e **seguem o padrão Miami** (decisão do dono, 14/12/2026): `specs/paginas_publicas.md` e `.claude/rules/paginas-publicas.md`.
- **Menos é mais (spec 2.6, princípios 13 e 14; 15.9):** seis telas no menu hoje — Início · Clientes · Imóveis · Estúdio · Página · Ajustes — e Conversas como sétima quando o WhatsApp chegar (D-152, D-154; mantém a regra da D-103), uma ação principal por item e menu "mais" para o resto; IA como botão na tela certa; nenhuma configuração sem uso na versão corrente aparece na tela. Antes de acrescentar tela, botão ou ajuste, confira se não cabe numa aba ou num menu existente.
- **IA dentro do app só por `req.ia.consultar` com JSON Schema**; o app valida e executa as ações; sonda `estadoSlot` e degrada quando o slot não estiver disponível. **IA dos agentes (Porteiro, Mensageiro, Negociador) por usuário de serviço** na conta de IA do próprio corretor (D-141): o JSON Schema é conferido na rota que recebe a resposta, e a falta do agente degrada pela regra por código e pelo lembrete de agente parado (`specs/fluxo_de_negocio.md` § 9.6).
- **Hora marcada por `req.eventos.agendar`**; listeners e rotinas idempotentes.
- **Chamadas externas com `fetch()`**; segredos em colunas `segredo` e `parametros` `secret`.
- **Soft delete** por `PATCH …/remover`; `DELETE` só admin.
- Permissão nunca por `usuario.tipo`, `natureza` ou "veio por token".
- Não implementar login, ajuda, bug, sugestão, "sobre", temas, branding da instância: são da plataforma.
- Nenhum corretor real no MVP; integrações com contas de teste da equipe.
- Subir `versao` do manifesto quando mudar schema, migração ou pisos.

## Quando parar e perguntar ao dono

- Algum item de `specs/pedidos_ao_shell.md` não pode ser resolvido no SDK atual.
- A spec e o SDK divergem.
- Uma decisão nova muda escopo, custo ou o que o corretor ou o cliente vê.
- Antes de qualquer merge (salvo a exceção da rotina, acima).

## Specs e docs

A spec descreve o que **ainda não existe**. Quando um bloco vira código, o comportamento passa a ser documentado em `apps/portal_corretor/docs/` e a spec ganha só a marca "implementado" no plano. Decisões novas entram na spec como `D-nn`; dúvidas como `P-nn`.
