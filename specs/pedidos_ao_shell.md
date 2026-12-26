# Pedidos ao shell do UrbiVerso — Portal do Corretor

Ajustes pequenos e gerais que o app precisa da plataforma. Servem a qualquer app que receba webhooks da Meta (WhatsApp, Instagram, Facebook). Verificar primeiro no SDK instalado se já existem; se não, propor ao dono um PR no monorepo do UrbiVerso.

## 1. Verificação por `GET` no endereço do `wh` (P-31) — bloqueia o bloco 6 do MVP

**Por quê:** a Meta só aceita um endereço de webhook depois de chamar esse mesmo endereço com `GET ?hub.mode=subscribe&hub.verify_token=<token>&hub.challenge=<n>` e receber de volta o valor de `hub.challenge` em texto puro com status 200. Vale para o endereço padrão do app e para o endereço alternativo de cada número de corretor. Hoje o `wh` só aceita `POST`.

**Proposta mínima:** no `POST /api/wh/:app_id/:token`, aceitar também `GET` quando o webhook declarar `"verificacao": "desafio_meta"` no manifesto; o shell compara `hub.verify_token` com um valor guardado no ingresso (definido em `gerarIngressoWh({ ..., verify_token })`) e devolve `hub.challenge`. Alternativa genérica: export `webhooks_verificacao.<nome>(req, res)` chamado no `GET`.

**Conferido no SDK 108 (03/12/2026): o `wh` continua só `POST`** (`wh.md`: o ingresso público é `POST /api/wh/{app}/{token}`; nenhuma menção a `GET`, `hub.challenge` ou verificação). Segue bloqueando o bloco 6; nenhum item do arco MVP v2 depende dele além do WhatsApp (#8, #9).

## 2. Corpo cru e cabeçalhos no handler do `wh` (P-32) — bloqueia o bloco 6

**Por quê:** a Meta assina cada `POST` com HMAC-SHA256 do corpo exatamente como enviado, no cabeçalho `X-Hub-Signature-256`, usando o segredo do app. Para validar, o handler precisa dos bytes originais e dos cabeçalhos.

**Proposta mínima:** `req.wh.corpo_bruto` (Buffer) disponível no handler. Os cabeçalhos o handler já tem (ver "Conferido"). Alternativa: o shell valida, se o webhook declarar `"assinatura": { "tipo": "hmac_sha256", "cabecalho": "X-Hub-Signature-256", "parametro_segredo": "meta_app_secret" }`.

**Conferido no SDK 108 (03/12/2026): falta só o corpo cru.** Os cabeçalhos já chegam: o handler do `wh` é "Express-like (recebe `req`, `res`)" (`wh.md`, seção do handler) e `Request` estende `Express.Request` (`express.d.ts`), como as rotas, que leem `req.headers` (`autenticacao.md`, anti-pattern "Implementar autenticação própria"). O corpo cru não: o shell o guarda num slot **privado** da request, que só os helpers de integração leem, e "não há `req.rawBody` no SDK" (`slack.md`, HMAC do `receberEvento`; `wh.md` lembra que o `req.slack` do `wh` é recriado por request para ver o corpo cru e os headers). A proposta mínima fica mais barata: expor esse mesmo corpo como `req.wh.corpo_bruto`, ou validar a assinatura declarada no manifesto.

## 3. Confirmar no SDK (sem mudança, se já houver) (P-33) — bloco 0

- O handler do `wh` lê o **contexto do ingresso** (o `contexto` passado em `gerarIngressoWh`), para saber de qual conta é a mensagem.
- O handler publica evento segregado com `{ conta_id }` e o listener `reagir` grava com `dados.comConta(contaId, …)`.
- **Rotas públicas** (Minha Página, ficha, seleção) leem tabelas segregadas de uma conta conhecida pela URL. Se não houver caminho sancionado, o app mantém `vitrine_publica` (só dados publicados, sem dado pessoal) — decidir com o dono.
- O frontend da app pode redirecionar para o cadastro incorporado hospedado da Meta e para o login do Instagram e receber o retorno numa sub-rota autenticada (P-36).

## 4. Confirmar no SDK: `req.ip` no handler do `wh` (bloco 5a)

O formulário da Minha Página limita 3 envios por minuto por origem usando `req.ip` (o primeiro `X-Forwarded-For` é do cliente e se falsifica). Os docs do SDK não dizem se o shell declara o proxy confiável (`trust proxy`) para os handlers de `wh`. Sem isso, `req.ip` é o endereço do balanceador e o limite passa a valer para a conta inteira. **Pedido:** confirmar o comportamento ou expor no `req.wh` um endereço de origem confiável.

## 5. Assistente da app em todas as telas e canal de suporte do externo (bloco 9, P-39)

A spec 10.2 pede o Assistente "em qualquer tela (botão fixo)". O contrato de UI proíbe `position: fixed` e altura própria na tela, e não há primitivo de painel lateral ou flutuante que a app possa abrir sobre as próprias telas. Por isso, no MVP, o Assistente é um item do menu (D-76). Pedido: um primitivo, ou um slot no `urbi-shell-page`, para um painel de chat fixo da app. E, para o corretor (externo, shell reduzido, sem "Reportar bug"), um caminho de suporte que a app possa indicar quando o Assistente não sabe responder.

## 6. Externo cai numa página inicial vazia (19/10/2026)

O corretor é externo. Ao entrar pela raiz da instância, ele vê só a marca e o avatar: o shell reduzido do externo não tem seletor de apps nem menu (permissoes.md § Usuário externo, "Gap conhecido"). Hoje ele só chega ao app por link direto (`/portal_corretor`), e o e-mail de convite não leva esse endereço. Na homologação o dono entrou como corretor e achou que não tinha acesso a nada. **Pedido:** externo com acesso a um app só cai direto nele (ou vê o atalho dos apps liberados na página inicial); e o convite emitido por uma app leva ao resgate e depois ao app que convidou.

## 7. Cartão com capa (imagem) nas telas autenticadas (spec 1.1, D-84)

A carteira de imóveis pede cartão com foto dominante (referência: imagem 1 da spec 2.7 e Kenlo). Nas páginas públicas o app tem CSS próprio e faz. Nas telas autenticadas o contrato de UI proíbe CSS da tela e o `urbi-card` do SDK 100 só tem `titulo`, `icone`, `clicavel` e os slots `detalhe` e `acoes`; o único primitivo com imagem é o `urbi-avatar`. **Pedido:** prop `imagem` (URL, proporção 4:3 ou 1:1) no `urbi-card`, ou um primitivo de cartão com capa. Até lá, a app usa `urbi-grid` + `urbi-card` + `urbi-avatar` grande (exceção nomeada D-65).

## 8. Estado da aba do `urbi-abas` na URL (spec 1.1, D-81)

Com Início, Clientes, Imóveis e Ajustes em abas, a aba ativa precisa sobreviver ao recarregar e poder ser compartilhada por link. Hoje a app lê `?aba=` em `window.location.search` e reflete com `history.replaceState`, à mão em cada tela. **Pedido:** atributo opcional no `urbi-abas` (por exemplo `parametro-url="aba"`) que faça isso pelo shell, ou documentar o padrão recomendado.

## 9. `cancelarAgendamento` no contexto de migração de app (D-86)

**Por quê:** a migração 001 do Estúdio devolve a rascunho as peças agendadas sem aprovação e precisa cancelar, no barramento, o `publicacao_programada` já marcado de cada uma. O `barramento.md` lista `cancelarAgendamento` em `req.eventos`, mas o helper `eventos` do contexto de migração (`upgrade-e-migracoes.md`, § Helper `eventos`) só tem as operações de inscrição. A migração chama o método de forma protegida (`typeof … === 'function'`), então sem ele o agendamento fica órfão e o listener descarta o evento na hora marcada. **Pedido:** expor `cancelarAgendamento` também no contexto de migração de app, ou documentar como uma migração cancela um agendamento.

## 10. Gaveta (drawer) nas telas autenticadas (spec 1.2, Padrão B)

**Por quê:** o Padrão B (spec 11.0) abre o mandato de negociação (P16) e, em telas estreitas, a coluna de contexto numa gaveta lateral sobre a tela. O catálogo `ui-componentes-*` do SDK 100 não tem gaveta, e o contrato de UI proíbe a tela de escrever CSS estrutural (`position`, altura própria).

**Até lá:** `urbi-modal`, como exceção nomeada (spec 11.9).

**Proposta mínima:** `urbi-gaveta` com lado (direita/baixo), largura em token, foco preso e fechar por Esc, com o mesmo contrato de eventos do `urbi-modal`.

## 11. Barra de progresso (spec 1.2, P01)

**Por quê:** "Primeiros passos" em Hoje (P01) mostra quanto da configuração inicial já foi feito. O SDK 100 tem `urbi-grafico-medidor` e `urbi-kpi`, mas não uma barra de progresso linear simples.

**Até lá:** texto "3 de 5" (exceção nomeada, spec 11.9).

**Proposta mínima:** `urbi-progresso` com `valor`, `maximo` e rótulo acessível.

## 12. Seletor segmentado de três posições (spec 1.2, P11 e P16)

**Por quê:** cada ação do Mensageiro e o nível de autonomia do Negociador se escolhem entre "Não faz · Pergunta antes · Faz sozinho" (ou "Só sugere · Pergunta antes · Faz sozinho"), lado a lado, com a posição visível de relance. O SDK 100 tem `urbi-toggle` (duas posições) e `urbi-select` (lista), não um seletor segmentado.

**Até lá:** `urbi-select` (exceção nomeada, spec 11.9).

**Proposta mínima:** `urbi-segmentado` com opções, valor e evento de mudança, acessível como grupo de rádios.

## 13. Faixa ZOPA (régua com marcas e intervalo colorido) (spec 1.2, P15, D-102)

**Por quê:** a negociação (P15) mostra numa régua horizontal o preço pedido, o alvo, o ponto de recuo, a última oferta, o teto estimado do comprador e a ZOPA pintada entre o recuo e o teto. Não há primitivo de régua ou faixa no SDK 100, e um componente de domínio com CSS próprio pede exceção nomeada.

**Até lá:** os valores em `urbi-kpi`, com a ZOPA dita em texto ("ZOPA estimada: R$ 1,35 mi a R$ 1,42 mi" ou "Sem ZOPA") (spec 11.9).

**Proposta mínima:** `urbi-regua` genérica: mínimo, máximo, marcas com rótulo e cor por papel, e intervalos coloridos; serve também a metas e faixas de preço.

## 14. Atalho de trilho que abre menu (spec 1.2, moldura do Padrão B, item B1)

**Por quê:** o guia do Padrão B põe o **Criar** no topo do trilho, abrindo um menu (Novo cliente, Novo imóvel, Novo post, Nova visita, Nova proposta). O `urbi-trilho-atalhos` do SDK 100 só emite `urbi:atalho-click` e não ancora um `urbi-dropdown`; um menu posicionado à mão pediria CSS estrutural.

**Até lá:** o Criar é um `urbi-dropdown` no `actions` do `urbi-shell-page`, no alto de toda tela do corretor (exceção nomeada em 11.9).

**Proposta mínima:** um campo `itens` no `UrbiAtalhoTrilho` (como o submenu do `urbi-menu-contexto`), que abre o menu ancorado no atalho e emite a escolha.

## 15. Saber se o menu da app aparece para quem está vendo (spec 11.0.1, item B1)

**Por quê:** pela regra 11.0.1, onde o menu do shell aparece o trilho fica só com Criar e Assistente. Mas o externo não abre o menu de navegação da app na topbar reduzida (gap em `permissoes.md` § Usuário externo), e a app não pode saber o tipo de quem vê. Sem um sinal, o trilho mostra os itens do menu sempre, e quem é da equipe os vê duas vezes.

**Até lá:** trilho com os itens do menu e o Assistente.

**Atualização (#166, 0.1.43, D-113):** a duplicação foi resolvida do lado do app, sem depender deste pedido: o `nav` do manifesto deixou de repetir as sete telas do trilho e ficou só com Equipe da plataforma › Corretores. O trilho é o menu das telas para todo mundo. O pedido continua valendo só se um dia o trilho tiver que encolher onde o menu do shell aparece (a regra antiga de 11.0.1).

**Proposta mínima:** fechar o gap (o externo abre o menu da app) ou expor em `urbiVerso.contexto()` um booleano "o menu da app está visível".

## 16. Evento segregado lido por todo membro da conta, e `wh` sem `req.dados` segregado (F4, #136)

**Por quê:** o negociador humano (D7) é membro da conta do corretor e lê, pelo barramento (listagem, busca individual e notificações por inscrição), todo evento segregado da conta: o recorte é por conta, não por papel nem por registro. O `destinatarios` do `publicar` recorta só o stream SSE (`barramento.md` § Destinatários). Os eventos de negociação já saem só com ids, mas quatro eventos nascem num handler de `wh`, onde o `req.dados` não é segregado e o app não pode gravar na conta antes de publicar (`wh.md`, `contas.md` § Modo de conexão). O dado pessoal só chega ao listener pelo evento:

- `lead_recebido`: nome, telefone, e-mail e mensagem de quem pediu contato, o bairro do imóvel de quem quer vender (`imovel_bairro`, #369), e `ip_hash` (a origem do envio embaralhada, nunca o IP);
- `reacao_recebida`: o comentário do cliente na seleção;
- `acao_cliente_recebida`: o texto da mensagem do cliente pelo portal;
- `atendente_respondeu` (#294): a pergunta do visitante ao Atendente do site e a resposta dada a ele.

**Até lá:** risco residual documentado em `apps/portal_corretor/docs/negociacao.md` (Negociador humano) e avisado na tela e no diálogo de convite; o teste `eventos-sem-dado-pessoal.test.ts` emite todos os eventos do app pelos caminhos reais e barra qualquer outro campo pessoal em evento (#151).

**Situação (05/11/2026, #151):** em aberto. O SDK instalado segue 100.0.0 e o próprio `wh.md` reconhece a lacuna: "`req.dados` não serve aqui (ainda)".

**Proposta mínima (qualquer uma fecha):** (a) `req.dados` segregado no handler de `wh`, com a conta do contexto do ingresso (como o listener recebe), para o app gravar o pedido e publicar só o id; ou (b) recorte de leitura do evento segregado por papel da app ou pela lista `destinatarios` também na listagem, no pull e nas inscrições, não só no SSE.

## 17. Saber se a política "permite contas multi-usuário" está ligada (F4, #136)

**Por quê:** o convite do negociador humano só funciona com a política ligada; desligada, a emissão é recusada com `CONVITE_MULTI_USUARIO_BLOQUEADO` (`contas.md` § Políticas de instância). O SDK 100 não tem como o app consultar a política antes, então a tela não pode esconder o botão nem dizer de antemão se vai dar certo.

**Até lá:** Ajustes › Negociador explica a política antes de convidar e, na recusa, traduz o código.

**Proposta mínima:** expor a política ao app, por exemplo um booleano `multi_usuario` em `req.shell.externos` (ou no retorno de uma consulta de capacidades do provisionamento), legível por quem pode convidar.

## 18. Atalho global de teclado e teclas reservadas pelo shell (spec 11.0.6, item B10, #145)

**Por quê:** os atalhos do corretor (`/` busca, `C` Criar, `A` Assistente, `J`/`K` e `E`) escutam `keydown` na janela (`frontend/atalhos.ts`). O SDK 100 não tem contrato para a app ouvir o teclado fora da própria tela nem diz quais teclas o shell usa ou vai usar; o único texto é "Sem atalho de teclado nesta versão." (`ui-componentes-layout.md`, no trilho). Hoje não há colisão, e o app se protege: não age em campo de texto, diálogo aberto nem com Ctrl, Cmd ou Alt. O risco é o shell ganhar um atalho com a mesma tecla e as duas ações dispararem juntas.

**Até lá:** o listener do app como está, desligado ao sair do app, e sem tecla com modificador.

**Proposta mínima:** documentar no SDK se a app pode ouvir teclado global e quais teclas o shell reserva (ou um registro de atalhos da app no shell, que resolva a colisão e mostre a lista ao usuário).

## 19. Prefixo das tags internas da app (`app-{pasta}` × prefixo próprio) (item B7, #145)

**Por quê:** o `ui.md` diz "Apps registram como `app-{nome-da-pasta}`" e não esclarece se a regra vale para os componentes internos da tela ou só para o componente de entrada. O app usa `pc-*` nos internos desde o início, e o empacotador não reclama.

**Até lá:** `pc-*` nos internos.

**Proposta mínima:** uma frase no `ui.md` dizendo a regra das tags internas (e, se for `app-{pasta}-*`, que o empacotador avise).

## 20. Comprimento CSS em prop de primitivo (`urbi-grid min`/`gap`) (item B5b, #145)

**Por quê:** o `ui.md` proíbe comprimento CSS em atributo de primitivo, mas o catálogo publica `min` e `gap` do `urbi-grid` com valores em px (`min="180px"`). O app segue o catálogo (`frontend/telas/novo-imovel.ts`, Números), e a revisão aponta a contradição a cada PR.

**Até lá:** o que o catálogo publica.

**Proposta mínima:** o `ui.md` abrir a exceção para as props documentadas do `urbi-grid` (ou o catálogo trocar px por um token de tamanho).

## 21. Primitivos `urbi-*` disponíveis para teste fora do shell (itens B5b e B7, #145)

**Por quê:** os testes no Chromium (`testes/*-chromium.test.ts`) montam as telas sem os primitivos, que não vêm no SDK. Por isso eles travam a árvore da moldura e os slots, mas não medem o layout real (largura das colunas, empilhamento no celular) e simulam o clique de `urbi-botao-alternar` em vez de clicar no primitivo de verdade.

**Até lá:** CSS de teste que imita o desktop documentado, e a medição registrada como limite da superfície nos próprios testes.

**Proposta mínima:** publicar no SDK um bundle dos primitivos (ou um registro de teste) que um teste possa carregar fora do shell.

## 22. Superfície de "conta ativa" no SDK: evento ou leitura (#144, sobra do B6)

**Por quê:** as telas do app guardam estado da conta em que estão (lista, ficha aberta, rascunho, conversa do Assistente) e precisam saber, na hora, quando a conta muda, para recriar a tela e descartar o que ainda chega da conta anterior. O SDK 100 não tem uma superfície própria de "conta ativa". O app deduz a conta de `urbiVerso.contexto().conta` (`contaEscrita` com uma conta só; o seletor próprio do app, guardado no navegador, com várias) e só fica sabendo da mudança pelo `urbi:contexto-app`, que dispara quando o contexto inteiro muda (`autenticacao.md` § Quando o contexto existe), sem dizer se o que mudou foi a conta. Também não há garantia documentada de que o contexto seja recarregado quando a conta muda no servidor: o shell o busca a cada navegação para a app, então uma troca feita pela plataforma só chega à tela na próxima navegação ou recarga, sem evento no meio. O caso que motivou o pedido: o operador que atende uma conta só tem a conta trocada; até a 0.1.36, a chave das telas usava só a conta do seletor (nula sem seletor) e a troca passava despercebida.

**Até lá:** `contaDeTrabalho()` (`frontend/apoio.ts`) é a identidade da conta para o estado das telas; a cada `urbi:contexto-app` o app a relê e, se mudou, recria a tela (chave `sub|conta|visita` em `frontend/index.ts`), relê os dados de módulo e recomeça o Assistente. Teste `troca-de-conta-chromium.test.ts` em cada tela do menu.

**Diálogo aberto durante a troca (#157):** `urbiVerso.formulario` e `urbiVerso.confirmar` abertos numa conta continuam abertos depois da troca, e o app não tem como fechá-los. Até a superfície existir, o app prende ao gesto que abriu o diálogo a busca dos campos `busca` (`buscaDoGesto`, em "Nova visita" e "Nova proposta": depois da troca ela não lista nem consulta nada) e descarta o que for confirmado depois. Com (a) ou (b), o shell poderia fechar os diálogos da app quando a conta muda.

**Proposta mínima (qualquer uma fecha):** (a) um evento `urbi:conta-ativa` no `window`, com `{ appId, conta }` no `detail`, disparado quando a conta de trabalho da app muda (inclusive a troca feita pela plataforma); ou (b) uma leitura `urbiVerso.contaAtiva(): number | null` com o mesmo significado do `req.contexto.contaEscrita` do backend, mais a garantia documentada de que o `urbi:contexto-app` dispara quando ela muda. Com (a) ou (b), o seletor de conta poderia também ser do shell, e o app deixaria de guardar a escolha no navegador.

## 23. Cor fixa de página pública × aviso `[tokens]` do empacotador (#168)

**Por quê:** `paginas-publicas.md` manda a página pública **não** adotar tokens de tema (visitante anônimo) e ter "HTML nativo com visual fixo" até existir vocabulário de marca, no mesmo bundle da app ("sem bundle separado"). Visual fixo é cor literal. Mas o empacotador (e a instalação) varre todo `frontend/**` com extensão `.js`, `.css` ou `.html` (pulando pastas com ponto e `node_modules`) atrás de literal de cor e avisa `[tokens] N literais de cor fora de token no bundle`, sem distinguir página pública de tela autenticada e sem marcação de exceção (só ignora comentário de bloco). O `"ui": false` do manifesto não resolve: essa auditoria roda sem olhar esse campo, e o `ui.md` diz que a página pública é ortogonal a ele. Resultado: toda instalação do app sai com aviso, e o aviso não tem conserto legítimo do lado da app. O registro de exceções do `ui.md` também não tem linha para página pública.

**Até lá (11/11/2026):** exceção nomeada "paleta das páginas públicas" (spec 11.9). Por ordem do dono, o aviso foi zerado na 0.1.63: as 14 cores de `frontend/publico/estilo.ts` deixaram de ser literais e viraram `color-mix()` de cores nomeadas, com tons próximos dos antigos. Antes disso o aviso ficava (14 literais) e era esperado. Até a 0.1.44 a paleta era montada por uma função (`color(srgb …)` a partir de canais), que fazia a heurística contar 1 em vez de 14 — disfarce desfeito na 0.1.45.

**Proposta mínima (qualquer uma fecha):** (a) o vocabulário de marca para páginas públicas (tokens próprios, não de tema), que tiraria os literais; ou (b) a auditoria `[tokens]` ignorar o CSS dos componentes declarados em `paginas_publicas` do manifesto (ou um arquivo/pasta convencionado para eles), mais uma linha "Página pública: paleta fixa" no registro de exceções do `ui.md`.

## 24. Primitivos e contratos aquém do layout v2 (fase 1.7, grupo 1)

**Por quê:** a referência visual v2 (`specs/layout/README.md` § 3, aprovada pelo dono) fixa botão de 34 px, campo de 36 px e raio 12, e a conferência da P02 (`specs/prints/conferencia-p02-0.1.46/`) mostrou três pontos em que o primitivo não chega lá sem CSS da tela, que a regra 10 de `ui.md` proíbe:

1. **Botão só ícone** (`urbi-botao` com `icone` e `ariaLabel`, sem texto): sai 48 × 29. O contrato pede 34 × 34, quadrado, para o Assistente no cabeçalho da coluna esquerda de toda tela (D-114).
2. **Item ativo do `urbi-lista`**: `itemAtivo` marca `aria-current="true"` mas não pinta; o destaque "continua vindo de `classe-item`/`render_item`", isto é, de CSS da tela. Toda lista de três colunas (Conversas, Clientes, Imóveis) mostra o item aberto sem fundo.
3. **`urbi-redator` como compositor de conversa**: textarea de 75 px com auto-resize e "Enviar" de 25 px com texto; a referência é um campo de uma linha (38 px) com botões só ícone de 34 × 34 (anexar, enviar, microfone).

**Até lá:** usar o primitivo e registrar a diferença em cada PR de tela (README § 1).

4. **`urbi-feed` com conteúdo livre por mensagem** (balão espelhado por autor, cartão de imóvel, aviso ao centro): hoje a P02 monta os balões com `urbi-linha` + `urbi-card` (exceção nomeada "balões da conversa", spec 11.9) e perde o que o feed dá de graça (abertura no fim, scroll próprio, fill no celular).
5. **Contrato do `nav` do manifesto no bundle do SDK**: `apps-em-repo-proprio.md` remete a "Arquitetura e Apps", que não vem no bundle; falta dizer itens, níveis, ícone, rota `/`, e se o `nav` é filtrado por papel e mostrado ao usuário externo (o bundle do shell 0.56.37 sugere que mostra, `_renderExterno` da topbar; a confirmar entrando como o corretor demo; `permissoes.md` § Usuário externo ainda diz que não).
6. **`urbi-stack` com `gap`**: a tela precisa de um empilhamento mais apertado (nome + chips) e o catálogo diz "Props: nenhuma"; ou o stack ganha `gap` documentado (como `urbi-linha`), ou um papel "compacto".

7. **`criarOuAtualizar` sobre único parcial em tabela segregada:** `banco-de-dados.md` não diz se a chave do `ON CONFLICT` inclui `conta_id` quando o `unicos` da tabela é parcial (`onde removido_em nulo`) e a tabela é `segregada_por_conta`. Hoje a P02 lê e depois cria a conversa (uma por contato) e trata o `23505` relendo; com a resposta, o verbo certo substitui os dois passos.

8. **Categoria de auditoria para fato da conta:** `auditoria.md` define as oito categorias pela plataforma (`configuracao` = "mudança de config da plataforma: Slack, domínio de email"); conectar ou desconectar um canal da conta de um corretor (`canal_conectado`/`canal_desconectado`, 13.1) não tem categoria própria e usa `configuracao`. Pedir uma categoria para apps (ou a definição do uso por apps).
9. **Escopo do `ctx.dados` em listener e rotina de app segregada:** `contas.md` chama o filtro `conta_id` na leitura de "inócuo", mas em contexto SISTEMA (`varrerTudo` em listener e rotina) ele é o que separa as contas; `rotinas.md` não diz o escopo do `ctx.dados` numa app segregada. Documentar.
10. **Erro de único no `criar`:** `banco-de-dados.md` diz que o erro chega cru com `code` para CHECK (`23514`) e para o `restaurar` (`23505`); para o `criar` a app lê `code === '23505'` por analogia. Confirmar no doc.

**Proposta mínima:** (1) `urbi-botao` sem texto vira quadrado da altura do botão (34, ou 25 com `pequeno`); (2) `urbi-lista` pinta o item `aria-current` com o fundo de seleção do tema; (3) `urbi-redator` com uma prop `compacto` (ou `uma-linha`): campo de 36 px que cresce só ao digitar várias linhas e botões só ícone; (4) a (10) acima.

## 25. `nav` do manifesto filtrado por papel (D-125)

**Por quê:** o `nav` é o menu da app para todo usuário que a abre, e a app tem papéis externos com alcance diferente: o `corretor` usa as oito telas; o `negociador` humano só pode ver Clientes › Negociações (as atribuídas a ele). Sem filtro por papel, o negociador vê oito itens que respondem erro ou vazio. Até o grupo 1 da fase 1.7 o trilho da app resolvia isso (`MENU_NEGOCIADOR`); com o menu no `nav` (D-114), não há como.

**Até lá (D-125):** a app abre direto em Clientes › Negociações para quem tem só o papel `negociador` e redireciona qualquer outra rota para lá; o `nav` segue inteiro.

**Proposta mínima:** cada item do `nav` aceitar `papeis: ["corretor"]` (slugs de `roles`/`roles_externos`); sem o campo, o item vale para todos. E o contrato do `nav` (itens, níveis, ícone, rota `/`, visibilidade para o externo) entrar no bundle do SDK (`apps-em-repo-proprio.md`), que hoje remete a um documento que não vem no bundle.

## 26. Meta tags por página pública (prévia do link no WhatsApp e no Instagram) (#181, etapa 4, grupo 4)

**Por quê:** o corretor manda o link da Minha Página, da ficha de um imóvel, da seleção e do portal pelo WhatsApp. Quem gera a prévia do link (WhatsApp, Instagram, Facebook) lê só o HTML servido, sem rodar JavaScript. Pelo contrato (`paginas-publicas.md`, SDK 100), o `titulo` de cada entrada de `paginas_publicas` é uma string fixa do manifesto e vira o `<title>` da aba; o doc não prevê `description` nem `og:*`. No manifesto da app, a Minha Página tem `titulo: "Corretor de imóveis"`, a ficha "Abrindo o imóvel", a seleção "Imóveis para você" e o portal "Portal do cliente": todo link sai com esse texto fixo, sem o nome do corretor, a foto ou o imóvel.

**Até lá:** o app escreve o `document.title` certo depois de carregar ("Nome · Corretor de imóveis"; na ficha, "Título do imóvel · Nome"), o que vale para a aba do navegador, não para a prévia do link.

**Proposta mínima:** cada entrada de `paginas_publicas` aceitar `meta: "/rota-publica"`: ao servir o documento da página, o shell chama a rota pública da app (`GET /api/pub/{app}/{rota}` com a mesma query) e escreve no `<head>` o que ela devolver em `{ titulo, descricao, imagem }` (texto puro, com tamanho máximo, imagem só `https` ou URL assinada de arquivo da app), como `<title>`, `meta name="description"` e `og:title`/`og:description`/`og:image`. Sem resposta em tempo curto (ex.: 300 ms), fica o `titulo` do manifesto.

**Conferido no SDK 108 (03/12/2026): continua faltando.** `paginas-publicas.md` só define `titulo` fixo por entrada (`{ caminho: { titulo, componente, permite_embed? } }`, "vira `<title>` da aba"); nada de `description` nem `og:*`. O Estado da Arte v2 pede **título e prévia social dinâmicos por página** (Minha Página, ficha do imóvel, seleção, portal); a proposta mínima acima (`meta: "/rota-publica"`) cobre todos. Depende dele: a Minha Página (M7).

## 27. Consumo de IA legível pela app (créditos do mês no Estúdio) (D-119, etapa 4, grupo 4)

**Por quê:** a referência P08 (D-119) mostra **Créditos do mês** no Estúdio. O consumo de IA fica em `shell.log_ia` e aparece ao admin (rota `GET /ia/uso` e aba Utilização, `ia.md` § Settings operacionais da app, "Como a recusa aparece", e § Log de uso); o SDK 100 não documenta à app uma leitura agregada de uso (chamadas, tokens ou custo), nem por conta. Só o retorno de cada `consultar` traz `tokens_entrada` e `tokens_saida` (`RespostaIA`, `ia.md`).

**Até lá:** o cartão mostra "—" com a explicação e conta o que o app sabe (peças escritas pela IA no mês). Alternativa sem mudança no shell: o app gravar e somar os `tokens_entrada`/`tokens_saida` de cada consulta que ele mesmo faz (só o que passa pelo app, sem o custo).

**Proposta mínima:** `req.ia.uso({ de, ate, slot?, conta_id? })` → `{ chamadas, tokens_entrada, tokens_saida, custo_estimado? }` da própria app, filtrável pela conta do request (o `log_ia` precisaria guardar a conta de escrita da chamada).

**Conferido no SDK 108 (03/12/2026): continua faltando.** `ia.md` só traz `tokens_entrada`/`tokens_saida` no retorno de cada `consultar` e o admin vê o consumo em `GET /ia/uso`; não há `req.ia.uso`. A tela Ajustes › Agentes (M8, #296), que chega com o PR #315 (ainda aberto), vai mostrar o limite e o custo de cada agente, e sem esta leitura o custo em reais ficará "—". Mantém-se a alternativa: o app soma os `tokens_*` que ele mesmo grava (sem o custo).

## 28. Superfície branca para as colunas do painel e contraste do texto dos primitivos (#176, etapa 4, grupo 5; medido de novo no grupo A)

**Por quê:** o guia do Padrão B pede colunas e cartões brancos sobre um fundo claro, com texto secundário a 4,5:1 ou mais. No shell 0.56.37 a área de trabalho sai cinza: o `urbi-inbox` pinta `div.layout` com `rgba(13, 27, 42, 0.04)` e `section.detail-pane` com `rgba(13, 27, 42, 0.05)` (estilo computado no QA de 07/11), e o texto secundário da lista de Clientes medido sobre esse véu ficou em ~2,9:1. O véu é do primitivo; o contrato (`ui.md`, regra 10) proíbe a tela de escrever CSS, e os tokens de superfície (`--cor-superficie`, `--cor-superficie-elevada`) só são consumidos pelo primitivo, não escolhidos pela tela. O app já não usa `urbi-inbox` (a moldura é `urbi-3-colunas` com `urbi-hospedeiro`, D-114), mas a conferência visual mostra o mesmo cinza nas colunas.

**Medido de novo em 09/11 (app 0.1.51, shell 0.56.37, `specs/prints/issue-176/`; estilos computados, alfas compostos sobre o fundo efetivo, tema claro do usuário e escuro trocado só no navegador; remedido na revisão do PR #213):** três fontes, que não se misturam. **Documentado no SDK:** só o trilho em hover do `urbi-3-colunas` (`--urbi-3-colunas-trilho-fundo-hover`, padrão `--cor-superficie-hover` do tema, `ui-componentes-layout.md`); o SDK não documenta cor, tamanho nem contraste do que os demais primitivos pintam. **Medido no shell 0.56.37 (`specs/prints/issue-176/`), não é contrato do SDK:** o que `urbi-card`, `urbi-3-colunas`, `urbi-hospedeiro` e `urbi-estado-vazio` pintam em repouso e as cores dos textos abaixo; um shell futuro pode mudar. **Relatado no QA de 07/11 (issue #176), sem registro arquivado nesta pasta:** o véu do `urbi-inbox` (`.04` em `div.layout`, `.05` em `section.detail-pane`) e o ~2,9:1 da lista de Clientes sobre ele; a tela não usa mais o `urbi-inbox`, então a remedição não o reproduz. O `urbi-3-colunas` e o `urbi-hospedeiro` não pintam nada em repouso (medido; o trilho em hover é o documentado acima); as colunas mostram o `div.conteudo` do `urbi-shell-page`, opaco, com `--cor-fundo` (`#F2F4F7` no claro, `#0D1B2A` no escuro). O `urbi-card` pinta `--cor-superficie` (`rgba(13,27,42,.04)`), e o cartão sai **mais escuro** que a coluna (`#E9EBEF`): o contrário do guia, que pede coluna e cartão brancos. Método da remedição: o texto de um `urbi-badge` herda a cor pelo `<slot>` (a medição anterior lia a cor do host). Texto abaixo de 4,5:1 no tema claro, por quem escolhe a cor:

| Diferença | Causa | Decisão (D-124) |
|---|---|---|
| Coluna `#F2F4F7` e cartão `#E9EBEF` contra coluna e cartão `#FFFFFF` sobre `#F4F3EF` (guia § 1) | Medido no shell 0.56.37, não é contrato do SDK: o tema claro define `--cor-superficie` como véu escuro translúcido, e a coluna não tem superfície própria | Usa-se o primitivo como é; nenhuma cor na tela. Pedido abaixo (a) |
| `urbi-prosa papel="fraco"` a 3,04 (cartão) e 3,10 (coluna) no claro, 3,70 e 3,78 no escuro, e a 2,89 no sinal do cartão do Funil (claro); o aviso de IA da ficha, medido (a sonda GET foi respondida no navegador, nada gravado), 3,04 e 3,70 com `fraco` | O SDK documenta `--cor-texto-fraco` (`rgba(13,27,42,.48)`) como meta, placeholder e desabilitado (`ui.md` § Tokens), e a Constituição usa `papel="fraco"` como exemplo de texto pouco importante; no shell 0.56.37 o token mede abaixo de 4,5:1, e o app usava `fraco` para texto de apoio | **Corrigido no app (0.1.58):** `papel="dica"` (mesmo tamanho, `--cor-texto-sec`). Medido no shell 0.56.37, não é contrato do SDK (o SDK só diz "Texto auxiliar" e não documenta cor, tamanho nem contraste do `dica`; um shell futuro pode mudar): **medido no shell 0.56.37, app 0.1.58 (conferência real, só leitura, `specs/prints/conferencia-0.1.58/`)**, as telas medidas passam de 4,5:1 com `dica`/`secundario`, salvo três exceções. Passam: Clientes 4,74 claro / 5,18 escuro; ficha, Imóveis e Hoje 4,60 / 4,97; a `dica` de Ajustes 4,60 / 4,97; o aviso de IA 4,60 / 4,97. **Exceções:** (1) **Funil**, claro **4,24** (sinal do cartão, `clientes-quadro.ts:218`, sobre o cartão `variante-alerta`, fundo `#D8D4CE`; 4,30 sobre cartão sem variante) e escuro 4,69; (2) **modal de mandato**, claro **4,49** e escuro 5,10; (3) **Ajustes**, texto `secundario` dentro do cartão de tom ("Fala como você fala…", fundo `#E0E3E7` claro): **4,47** claro e 4,69 escuro. **Do shell, na cor do token fraco (entram no item (b))**: versão na barra do topo (3,16 claro, 3,80 escuro), submensagem do `urbi-estado-vazio` (3,10, 3,78) e "Vazio" no quadro do `urbi-kanban` (2,97, 3,75); nenhum `papel="fraco"` do app resta na árvore. Alturas: linha de apoio 17,39 → 16,19 px (−1,20), duas linhas 34,78 → 32,38 (−2,40), lista de 5 clientes 372,01 → 366,00 (−6,01); as listas de Hoje não mudam. `testes/contraste.test.ts` impede a volta do `fraco` enquanto o token mede abaixo de 4,5:1 (a rever se o shell o subir) |
| `--cor-texto-sec` (`dica`, `secundario`) sobre o cartão `variante-alerta` a 4,24 (Funil, claro) | Cor do tema sobre a variante do cartão (fundo `#D8D4CE`) | Fica; pedido (c) |
| `urbi-chips-atalho` ativo a 4,05 (texto 12 px/600 em `--cor-primaria-solida` sobre `--cor-primaria-fundo`) | Cor do primitivo | Fica; pedido (b) |
| `urbi-badge` de estado no claro de 3,02 a 4,15 (3,02 = Morno e Abordagem atrasada no cartão `variante-alerta` do Funil; Quente, Morno, Frio, Feito, link ativo) e no escuro de 3,30 a 7,11 (3,30 = Quente no Funil); selo neutro 4,50 (claro) e 4,68 (escuro) só sobre a coluna, 4,36 e 4,37 dentro de um cartão | Cor saturada do estado sobre a tinta `-fundo`, composta sobre o cartão | Fica: trocar a variante tira a temperatura (decisão de produto). Pedido (b) |
| Iniciais do `urbi-avatar` a 3,76 a 4,05; rótulo do `urbi-kpi` a 4,47; submensagem do `urbi-estado-vazio` a 3,10; versão na barra a 3,16; "Vazio" no quadro do `urbi-kanban` a 2,97 (claro) e 3,75 (escuro) | Cor do primitivo e do shell (medido no shell 0.56.37; os três últimos reconferidos na 0.1.58) | Fica; pedido (b) |
| Menu da app (o `nav`, 11,83:1) e secundário da ficha (`secundario`, 4,60) | — | Passam; o "rótulo do trilho" da issue não existe mais (D-114) |

**Até lá:** o app não compensa com CSS: coluna e cartão ficam como o tema os pinta. O texto de apoio usa `papel="dica"` ou `"secundario"`, nunca `"fraco"` (enquanto o token medir abaixo de 4,5:1). Não é exceção nomeada (spec 11.9), porque o app não escreve HTML nem cor fora dos primitivos; é diferença de primitivo e tema (D-124).

**Proposta mínima:** (a) um atributo nos primitivos de painel (`urbi-3-colunas`, `urbi-2x1`, `urbi-hospedeiro`) que pinte a coluna com uma superfície opaca (ex.: `superficie`), ou um token próprio de fundo de coluna (`--cor-fundo-coluna`) que o tema claro defina branco, com o `urbi-card` claro sobre ele; (b) piso de 4,5:1 em `contraste-temas.test.ts` para o texto dos primitivos sobre a composição real em que aparecem (coluna e cartão): estado do `urbi-badge` (inclusive o neutro dentro de cartão), `urbi-chips-atalho` ativo, iniciais do `urbi-avatar`, rótulo do `urbi-kpi`, submensagem do `urbi-estado-vazio`, versão na barra do topo e "Vazio" do `urbi-kanban` (os três últimos usam `--cor-texto-fraco`); (c) piso de 4,5:1 para `--cor-texto-sec` (`dica`/`secundario`) sobre as variantes de cartão (`variante-alerta` mede 4,24 no Funil; o cartão de tom de Ajustes mede 4,47 e o modal de mandato 4,49, ambos no claro).

## 29. Nome acessível nos campos do `formulario`, rádio e busca sem resultado vazio (#192, #182, etapa 4, grupo 5)

**Por quê:** nos formulários abertos por `urbiVerso.formulario` (Novo cliente, Editar dados do imóvel, Registrar oferta, os filtros Temperatura e Origem de Clientes), o rótulo e o campo estão em shadow roots diferentes, sem `aria-labelledby` nem `aria-label`: o leitor de tela anuncia "caixa de texto" sem nome e `getByLabel` não acha o campo (árvore de acessibilidade do Chromium, QA de 07/11). Nos campos que a app monta, ela passa `label` em todo `urbi-input`, `urbi-select`, `urbi-textarea` e `urbi-seletor-arquivo` (grupo 5), e o SDK não diz se o primitivo liga esse rótulo ao campo interno. Ainda: o SDK 100 não tem rádio nem grupo de opções (a referência pede "Pular · Completar · Substituir" e o tom de voz como rádios com explicação), e o campo `busca` do formulário mostra "Nenhum resultado" com o campo vazio, cobrindo os botões do diálogo (#182, item 1).

**Lacuna de acessibilidade (teclado):** o catálogo `ui-componentes-conteudo.md` do SDK 100.0.0 (`apps/portal_corretor/node_modules/@urbiverso/sdk/docs/`) só promete foco e teclado onde diz: na `urbi-lista`, "`clicavel`: além do cursor e do hover, torna o item **focável e acionável por teclado** — `tabindex="0"`, `role="button"`, `Enter`/`Space` emitindo o mesmo `urbi:lista-click` do mouse". O `urbi-card` não diz o mesmo: "**Props:** `titulo`, `icone` (…), `clicavel`, `[expandir]`" e "**Evento:** `urbi:card-click` (quando `clicavel=true`)", sem foco nem Enter/Espaço. O `urbi-badge interativo` descreve `tabindex="0"`, `role="button"` e Enter/Espaço, mas como botão com `aria-pressed`, não como opção de uma escolha única. Ou seja, `urbi-card clicavel` e `urbi-badge interativo` não prometem, como escolha única, foco nem Enter/Espaço (só `urbi-lista clicavel` promete). A app compensa no helper `escolhaUnica` (`role="radiogroup"`, `tabindex` e setas por conta própria), o que o SDK não garante nem protege de mudança.

**Medido na homologação (09/11, app 0.1.51, shell 0.56.37, `specs/prints/issue-192/`):** o `label` dos primitivos de campo também não chega ao controle. O SDK 100 só lista `label` como "Rótulo acima do campo" no `urbi-input` e no `urbi-textarea`; no `urbi-select` só o lista na linha de props (`label`, `valor`, `opcoes`…), sem esse texto; e só promete o nome acessível no `urbi-slider` ("`label` dá o nome acessível ao controle"); `urbi-input`, `urbi-select` e `urbi-textarea` não têm `ariaLabel` (`index.d.ts`), só o `urbi-toggle` tem. Na árvore do Chromium, em Clientes (lista e Filtros), Novo imóvel (passo 1), Importar e Ajustes › Conta e marca: 21 campos, **13 sem nome** (todo `urbi-select`, inclusive o seletor Conta que a app monta na moldura, os `urbi-input` sem placeholder, como "CPF ou CNPJ", e os de cor, que saem só com o valor) e **8 com o placeholder no lugar do nome** ("Buscar nome ou telefone", "DF-12345-F"); nenhum com o rótulo. O `urbi-checkbox` liga o `label` (os gatilhos do Negociador saem com nome) (a tela de login do shell parece ter o mesmo defeito: observado de passagem, sem captura arquivada). Do lado da app não há o que fazer pelo contrato: todo campo já passa `label` (72 campos montados) e todo campo do `formulario` passa `rotulo` (187), o que `testes/rotulos.test.ts` e `testes/rotulos-chromium.test.ts` passam a vigiar; `aria-label` no host não nomeia o controle dentro da sombra (e não é prop documentada desses primitivos); montar `<label>` e campo à mão é HTML fora dos primitivos, que `ui.md` (regra 5 de "Tela que os primitivos não suportam") manda resolver no primitivo; e repetir o rótulo no placeholder muda o que o corretor vê.

**Até lá:** os campos ficam com `label`/`rotulo` e sem compensação; os testes de navegador acham os campos pelo atributo `label`, não por `getByLabel`. A app usa cartões clicáveis (`urbi-card clicavel`, com o círculo marcado no ícone e `role="radio"`) para a escolha única (`escolhaUnica`, `frontend/visual.ts`); a busca global não leva o asterisco de obrigatório e só busca a partir de 2 letras.

**Proposta mínima:** (a) o `formulario` e os primitivos de campo (`urbi-input` e família `urbi-input-*`, `urbi-textarea`, `urbi-select`, inclusive o `pesquisavel`, `urbi-select-usuarios`, `urbi-seletor-objeto`, `urbi-editor-markdown`) ligarem o `rotulo`/`label` ao controle interno (`<label for>` na mesma sombra, ou `aria-label` no elemento nativo), dizerem isso no catálogo como já diz o `urbi-slider`, e o `urbi-input-hora` ganhar `label`; (b) um `urbi-opcoes` (rádio com rótulo e explicação por opção, evento `{ valor }`); (c) o campo `busca` não mostrar a lista vazia antes de o usuário digitar; (d) para o teclado, um primitivo de escolha única com teclado (o mesmo `urbi-opcoes` do item b, com foco, setas e Enter/Espaço), ou, no mínimo, foco e teclado (`tabindex="0"`, Enter/Espaço) no `urbi-card clicavel` e no `urbi-badge interativo`.

## 30. Formulário que valida no servidor sem fechar (#187)

**Por quê:** o `urbiVerso.formulario` só coleta e fecha ao confirmar; a gravação é da app, depois do `await` (`ui-componentes-conteudo.md` do SDK 100.0.0, "Formulário de vários campos": "erro de servidor exibido dentro do diálogo (o formulário fecha ao confirmar; se a gravação falhar, a app avisa com `notificar`/`alertar` e pode reabrir o formulário com os valores que recebeu)"). Quando o servidor recusa (`422 DADOS_INVALIDOS` "Telefone inválido", `409 DUPLICATA` "Já existe um contato com este telefone"), o diálogo já fechou: o erro não aparece no campo que o causou, o diálogo fecha e reabre e o foco volta ao primeiro campo. No QA de 07/11 (0.1.45), o Novo cliente perdia nome e e-mail depois do aviso "Não foi possível salvar".

**Até lá:** o laço `formularioQueSalva` (`frontend/apoio.ts`), usado pelo `formularioEnviar` e pelas telas que gravam depois de um formulário, reabre o formulário com os mesmos valores e a frase do erro (`fraseDoErro`) no topo (`mensagem`), até salvar ou o corretor cancelar; na `DUPLICATA` com o id do contato, oferece **Abrir <nome>**. Conta trocada no meio termina em silêncio. As negociações (Clientes › Negociações) ainda avisam e fecham (pendência no plano).

**Proposta mínima:** `urbiVerso.formulario({ …, aoEnviar })`: com `aoEnviar(valores) => Promise<void | { erros?: Record<string, string>; mensagem?: string }>`, o diálogo fica aberto com o Salvar ocupado enquanto a Promise corre; resolvida sem erros, fecha e resolve com os valores; com `erros` (por `nome` de campo) ou `mensagem`, mostra cada erro no campo dele (onde já aparece o erro de `min`/`max` do `numero`) e a mensagem no topo, e continua aberto com o digitado; rejeitada, mostra uma mensagem genérica no topo e continua aberto. Opcional: uma ação secundária no diálogo (por exemplo, "Abrir Ana Ribeiro" na duplicata).

## 31. Estrutura imposta pelo `urbi-hospedeiro` e grade de KPIs equilibrada (#180)

**Por quê:** (1) `ui.md` § Papéis de UI (SDK 100) diz que "quem hospeda IMPÕE a estrutura correspondente (`display`/`flex-direction`/`min-height`) no nó slotado direto" que declara papel. E o mesmo doc diz que "`urbi-stack` e `urbi-hospedeiro` impõem `min-height: 0 !important` a **todo** filho direto" e que o guard visual só acende em alguns slots ("os demais primitivos impõem sem acender"). No shell 0.56.37, medido na 0.1.51 (`specs/prints/issue-180/`): o `urbi-hospedeiro` não impôs `display`/`flex-direction` ao `papel-fill`: o `pc-clientes-quadro` (componente de app em light DOM com `papel-fill`) ficou `display: block` dentro dele, e o `urbi-stack expandir` de dentro não enche a altura (o quadro do Funil parava em 817 de 984 px). Solto no slot `centro` do `urbi-3-colunas`, o quadro encheu a altura (medido assim na 0.1.51). Não foram medidos `papel-host` nem `papel-layout`. (2) Os quatro KPIs da P10 numa linha pedem ~596 px (`urbi-grid min="140px"`, o piso do `urbi-kpi`); com centro de 531 px (janela de 1280) a grade sai 3 + 1, com um cartão órfão. Não há como pedir "4 ou 2 + 2" sem CSS da tela.

**Até lá:** (1) o quadro do Funil (`pc-clientes-quadro`, light DOM com `papel-fill`) vai direto no slot da aba do `urbi-abas`, sem `urbi-hospedeiro` em volta; o respiro é o `urbi-hospedeiro expandir` que ele desenha por dentro. (2) 3 + 1 abaixo de ~1377 px de janela (o centro mede largura − 749; quatro cartões pedem 596 mais ~32 de respiro = 628); em 1440 (o tamanho da referência) são 4 numa linha.

**Proposta mínima:** (1) o `urbi-hospedeiro` impor `display`/`flex-direction` no filho com `papel-fill`, como diz o `ui.md`; (2) `urbi-grid` com uma opção de quebra equilibrada (por exemplo `colunas="4 2 1"`: a maior contagem que cabe no `min`, entre as listadas).

## 32. Moldura do celular: barra de atalhos no rodapé, ações fixas no rodapé e menos altura antes do conteúdo (#190)

**Por quê:** as referências do celular (`specs/layout/README.md` § 3 "Celular"; `M1-Hoje`, `M3-Novo-imovel`, `M8-Aprovar-negociacao`) põem o cabeçalho do shell (51 px na referência M1, nó 2 de `M1-Hoje.layout.json`; medido 56 px) e o conteúdo logo abaixo, uma **barra de atalhos fixa no rodapé** em Hoje (Conversas · Criar · Imóveis · Assistente, quatro botões de 87 × 37 em y 793) e as ações da tela **fixas no rodapé** (M3: Salvar rascunho · Continuar; M8: Enviar · Editar · Assumir, y 794). Medido na homologação em 390 × 844 (0.1.51, `specs/prints/issue-190/`): barra do shell 0–56, título da página com o Criar 64–101, seletor **Conta** 113–167 (só para quem atende 2 ou mais contas) e a barra de abas do `urbi-3-colunas` 167–204; o trabalho começa em y 220 (166 sem o seletor; com o `urbi-2x1` da 0.1.56, y 183 com o seletor e cerca de 129 sem ele). Nada no rodapé da janela. Pelo SDK 100: o `urbi-shell-page` só tem os slots `voltar`, `header-extra`, `actions` e o corpo (`ui-componentes-layout.md` § `urbi-shell-page`), sem rodapé; o `urbi-3-colunas` mostra as abas no celular sempre e não tem slot de rodapé (§ `urbi-3-colunas`); o `urbi-2x1` tem `esquerda-rodape`/`direita-rodape` fixos, mas no celular empilha tudo na ordem `esquerda-topo → esquerda → esquerda-rodape → direita-topo → direita → direita-rodape` (§ `urbi-2x1`): só o `direita-rodape` fica no fim da rolagem, e o `esquerda-rodape` fica no meio dela. Fixar com CSS da tela é o que a regra 10 de `ui.md` proíbe (D-124).

**Até lá (0.1.56):** Hoje no celular vai no `urbi-2x1` (sem a barra de abas, uma rolagem só, contexto embaixo; com o Assistente aberto, volta às três colunas) e mantém a linha de atalhos do dia no topo (spec 11.5); no M3 e no M8 as ações ficam no fim da coluna e do cartão da sugestão (spec 11.9, D-124). O cabeçalho do shell (título + Criar) e o seletor de conta ficam como estão. Hoje a tela escolhe entre `urbi-2x1` e `urbi-3-colunas` em JS, com `noCelular` e `escutarCelular` (`frontend/visual.ts`): é o `matchMedia` próprio que o SDK manda apagar quando o shell resolver (`compatibilidade.md`, entrada v0.53.29, "apaga o próprio `matchMedia`"), e sai quando existir a prop para esconder as abas do `urbi-3-colunas` no celular (proposta 2 deste pedido). O corte de 900 px está copiado como número fixo em `visual.ts` (`max-width: 900px`): o SDK só o diz em texto ("Em ≤900px", `ui.md` § No mobile o conteúdo sempre rola) e não o exporta como símbolo; trocar por símbolo exportado se o shell oferecer.

**Proposta mínima:** (1) o `urbi-shell-page` ganhar um slot `rodape` que no celular (≤ 900 px) fica fixo no pé da janela, com a altura descontada da área do corpo (para a barra de atalhos de Hoje e para as ações de M3 e M8); ou, para a barra de atalhos, o `nav` do manifesto aceitar até quatro `atalhos_celular` que o shell desenhe no rodapé, com selo; (2) o `urbi-3-colunas` ganhar slots `esquerda-rodape`/`centro-rodape`/`direita-rodape` fixos no pé do painel visível também no celular, e uma prop para esconder as abas no celular quando a tela controla o `painel-ativo` (Novo imóvel e a negociação já abrem no painel certo); (3) no celular, o título da página e o `actions` na mesma faixa do cabeçalho do shell, como na referência (o Criar some do título quando a barra de atalhos o traz).

## 33. `maximo` do `varrerTudo` com `distinto`: conta linhas brutas ou devolvidas? (#246, #249, #253)

**Por quê:** o `banco-de-dados.md` do SDK (lido na 107.0.0, sem diferença na 108.0.0) diz que o `maximo` é o "teto de segurança em linhas" e que, estourado, o verbo lança ("`maximo` lança, não corta"; "se a tabela passa do `maximo`, o verbo lança já na primeira página"). Diz também que o `total` do `listar` é um `COUNT(*)` sem `DISTINCT` e, "com `distinto`, conta **linhas** do recorte" (§ leitura polimórfica). Os dois trechos **sugerem** que o teto conta as linhas brutas, mas nenhum fala do `maximo` com `distinto` de modo expresso. A dúvida importa porque o Funil, o Hoje e a lista de Clientes leem o último sinal, a última proposta e a etapa do negócio aberto por chave, e a conta cresce com o histórico.

**Até lá:** `SEM_TETO_DISTINTO = Number.MAX_SAFE_INTEGER` em `backend/funil.ts` e em `backend/crm.ts`: o teto não pode cortar nada nem lançar em conta grande, e o volume que fica em memória é uma linha por chave, limitado pela leitura das chaves (contatos do quadro ≤ 5000; negociações ≤ 50 e ≤ 20). O comentário no código não atribui ao SDK o que ele não diz (#253).

**Proposta mínima:** o `banco-de-dados.md` dizer, na seção do `varrerTudo`, se o `maximo` com `distinto` conta as linhas brutas do recorte ou só as devolvidas (e, se for a das linhas brutas, oferecer um teto sobre as devolvidas).

## 34. `X-Conta` malformado: 403 `CONTA_INVALIDA` no runtime, e o doc fala de 400 (#35, item 5)

**Por quê:** no shell 0.57.1 (conferido em 01/12/2026 na homologação, em `GET /api/portal_corretor/status`), `X-Conta: abc` responde **`403 CONTA_INVALIDA`** ("Header X-Conta inválido — informe um único id numérico de conta"), o mesmo código de uma conta bem formada fora da pertença (`X-Conta: 99999`: "fora da sua membership ativa"). O `contas.md` do SDK descreve `400 CONTA_NAO_INFORMADA` para "escrita de usuário com N contas sem header `X-Conta` válido" e `403 CONTA_INVALIDA` só para "`X-Conta` fora da pertença ativa". O header malformado cai, no runtime, no segundo caso, e o doc o leria como o primeiro. Prioridade baixa: nenhuma tela do app manda valor malformado.

**Até lá:** nada a fazer no app; `testes/conta-ativa.test.ts` e os testes `troca-de-conta-*` cobrem o seletor de conta.

**Proposta mínima:** o shell ou o doc decidir. Ou o header malformado passa a responder `400` (com `CONTA_NAO_INFORMADA` ou um código próprio, como `CONTA_MALFORMADA`), ou o `contas.md` passa a dizer que o malformado é `403 CONTA_INVALIDA`.

## 35. Token de agente emitido pelo próprio corretor (externo) (Estado da Arte v2 § 6.4, S3; #300)

**Por quê:** o "Meu agente" (MCP em `/mcp/apps/portal_corretor`) precisa de um token do usuário. O corretor é externo, e `/tokens-api/meus` responde `403` para externo: `tokens-api.md`, "Seus próprios tokens", "**Externo fica fora** (`403`) … O token de um externo continua sendo emitido por quem tem `usuarios`". Conferido no SDK 108 em 03/12/2026: continua faltando. Hoje só quem tem a alçada **Usuários** emite, o que obriga a ativação assistida pela equipe e não escala para corretores reais.

**Até lá:** ativação assistida. A equipe emite pelo "+ Servidor MCP" em Admin › Usuários › Tokens, somente leitura por padrão, e entrega por canal seguro (o doc `conectar-seu-agente.md` está previsto na #298, ainda aberta, e ainda não existe).

**Proposta mínima:** uma permissão por app, declarada no manifesto (ex.: `"tokens_externos": { "mcp": true }`) e ligada pelo admin da app, que libera ao externo daquela app a família `/tokens-api/meus` com estes limites: só endereços MCP de apps em que ele tem nível; **somente leitura** por padrão, com escrita só se a app declarar; prazo máximo (ex.: 90 dias); escopo de alçadas sempre vazio; limite de tokens ativos por usuário (ex.: 3); o externo lista e **revoga** os próprios tokens; emissão e revogação na trilha de auditoria. Na tela, o mesmo modal "+ Servidor MCP" de `/preferencias`.

## 36. Domínio próprio da página do corretor (Estado da Arte v2 § 5.5, M7; #300)

**Por quê:** o corretor quer divulgar `www.anasouzaimoveis.com.br`, e não `https://<instância>/portal_corretor/p?…`. `paginas-publicas.md`: a URL final é sempre `https://<domínio da instância>/{app_id}{caminho}`, e o único domínio externo previsto é o de **embed** em `<iframe>` (`permite_embed` + domínios cadastrados pelo admin, "Embed em outros sites"). Embed não serve como site próprio: SEO, prévia de link e barra de endereço ficam do domínio de quem embute. Conferido no SDK 108 em 03/12/2026: continua faltando.

**Até lá:** o endereço dentro da plataforma (`/portal_corretor/p?…`) e, para quem tem site, o embed com domínio cadastrado pelo admin.

**Proposta mínima:** domínios personalizados por página pública e por conta. O admin da app (ou o corretor, com aprovação do admin) cadastra o domínio, o shell confere a posse (registro DNS TXT) e emite o certificado, e o documento da página pública é servido nesse domínio, com a conta resolvida pelo shell (a app a recebe como receberia pela query). Rotas públicas e `wh` continuam no domínio da instância, com CORS para o domínio cadastrado.

## 37. Endereço amigável por imóvel e por corretor (Estado da Arte v2 § 5.5, M7; #300)

**Por quê:** links como `/portal_corretor/l?…` não dizem nada a quem recebe e não ajudam a busca. O ideal é `/portal_corretor/p/ana-souza` e `/portal_corretor/p/ana-souza/apartamento-3-quartos-sudoeste`. `paginas-publicas.md`: `caminho` é literal (ex.: `/agendamento/visita/unidade-centro`), sem segmento variável. Conferido no SDK 108 em 03/12/2026: continua faltando.

**Até lá:** os caminhos curtos atuais (`/p`, `/l`, `/s`, `/c`) com dados na query.

**Proposta mínima:** aceitar `:parametro` no `caminho` de `paginas_publicas` (ex.: `"/p/:apelido"` e `"/p/:apelido/:imovel"`), entregue ao componente como atributo ou propriedade, com a mesma regra de segmentos do bloco `rotas` (só segmentos literais e `:parametro`).

**Nota (não é pedido): o app não sabe se a chamada veio de um agente.** Por decisão da plataforma (`permissoes.md`, "O middleware de autorização … remove … `req.contexto.credencial` e `tokenExpiraEm`": "app que ramificasse em 'veio por token' estaria segregando agente não-humano"), o app não distingue chamada da tela de chamada por MCP. Por isso o "Meu agente" não tem interruptor nem limite no app: o controle é o token (somente leitura, prazo, revogação). Não pedimos mudança; se a plataforma um dia oferecer limite por token ou por agente, a tela Agentes passa a mostrá-lo.

## 38. Menu (`nav`) condicional por parâmetro ou interruptor da instância (MVP v2, #287; #300)

**Por quê:** o menu de 6 itens do MVP (#287) esconde Conversas e Números até o WhatsApp entrar, e deve poder voltar sem nova versão. `overview.md` (§ Navegação declarativa): `NavItem` só tem `titulo`, `rota`, `icone` e `itens`; o `nav` é estático e igual para todos. Conferido no SDK 108 em 03/12/2026: continua faltando. Complementa o item 25 (filtro por papel).

**Até lá:** o `nav` do manifesto lista hoje os oito itens (Hoje, Conversas, Clientes, Imóveis, Estúdio, Página, Números e Ajustes, mais Equipe da plataforma). Quando a #287 (ainda aberta) enxugar o menu para o MVP, voltar com Conversas ou Números pedirá nova `versao` do app.

**Proposta mínima:** cada item do `nav` aceitar `visivel_se: "<nome do parâmetro booleano da app>"` (parâmetro `boolean` de `parametros`, que o admin liga em Configurações), com o shell escondendo o item e recusando a rota enquanto estiver desligado.

## 39. Tempo limite por chamada em `req.ia.consultar` (Atendente do site, #294; spike #293; #300)

**Por quê:** o Atendente do site responde dentro do `wh`, que corta em 30 s (`wh.md`, "Handler timeout (>30s)", `504`, sem abortar o handler). `ia.md`: `OpcoesConsultaIA` tem `contexto`, `schema`, `slot`, `instrucoes_sistema`, `modelo` e `cache`; o único tempo limite é o `timeout_segundos` por app (padrão 120 s, `1..600`, Settings operacionais), igual para todas as chamadas. Conferido no SDK 108 em 03/12/2026: continua faltando.

**Até lá:** hoje o app não limita o tempo da chamada. O contorno planejado para o Atendente (#294, ainda aberta, a partir do spike #293) é correr a chamada contra um `Promise.race` de ~25 s e responder com a resposta de reserva; a chamada ao provedor continuaria e seria cobrada.

**Proposta mínima:** `timeout_ms?: number` em `OpcoesConsultaIA`, que aborta a chamada ao provedor (mesmo `AbortController` do `timeout_segundos`), limitado ao teto da app, com erro de código próprio (`IA_TIMEOUT`).

## 40. Lacunas de UI confirmadas nas revisões dos PRs #310, #311 e #315 (#300)

**Por quê:** conferidas de novo no SDK 131 (`ui-componentes-conteudo.md` e os tipos do pacote), na #506. O pedido nasceu no SDK 108, e parte dele já foi atendida ou contornada:

- **`urbi-card` com variante tracejada: continua faltando.** O estado selecionado já existe desde o SDK 109 (`selecionavel`, `selecionado`, `desabilitado`, `motivo`) e os modelos da Página o usam (`frontend/telas/escolha-tema.ts`). `escolhaUnica` (`frontend/visual.ts`) ainda usa `clicavel` com o círculo no ícone: trocar é código do app, não depende do shell.
- **Máscara de moeda pt-BR no `urbi-input` e no `urbi-input-numero`: continua faltando** (é o item b do pedido 44).
- **Subtítulo de coluna no `urbi-kanban`: continua faltando** em `UrbiKanbanLista` (`id`, `label`, `icone?`, `contagem?`). Desde a #282 o quadro do funil já põe a soma da comissão no `contagem`, junto da quantidade (`frontend/telas/clientes-quadro.ts`), então nada da tela espera por isto.

**Até lá:** cartão tracejado: `urbi-card` como ele é, com o estado dito por `urbi-badge` e pelo ícone. `div` com estilo próprio não é paliativo (`ui.md`, regra 5 de "O que nunca fazer" e "Registro de exceções"); HTML próprio só como exceção nomeada (spec 11.9), com a linha no registro no mesmo PR. Moeda: número com "(R$)" no rótulo ou texto formatado pela app.

**Proposta mínima:** `variante="tracejado"` no `urbi-card`; `mascara="moeda"` nos campos (exibe `R$ 1.234,56`, emite o número); `subtitulo?: string` em `UrbiKanbanLista`, para separar a soma da contagem.

## 41. A app criar os usuários de serviço dos agentes, por conta (D-141; arco #360, F1)

**Por quê:** cada corretor tem três agentes (Porteiro, Mensageiro e Negociador), usuários externos de serviço na conta dele (D-141). Conferido no SDK 111 (`contas.md`, "Todo usuário externo tem uma conta"): criar um externo direto exige as alçadas `usuarios` **e** `contas`, que a app não tem. O caminho que o SDK documenta para a app é o convite (`contas.md`, "Provisionamento por app: a app admite externo, por convite"; o manifesto já declara `provisiona_externos` para o corretor), mas ele não atende o usuário de serviço: "A app **não cria usuário**. Ela emite um **convite**", que só resolve "no aceite" ("O convidado recebe um link … e informa o nome"), com e-mail de ativação, e "só a credencial de **e-mail** tem fluxo de aceite implementado"; o agente não tem pessoa nem e-mail para aceitar (item 43). Além disso, mais de um externo na mesma conta só com a política "permite contas multi-usuário" (`contas.md`, "Políticas de instância"). `specs/fluxo_de_negocio.md` § 9.4.

**Até lá:** ativação assistida: a equipe da plataforma cria os três usuários na conta do corretor e liga a política (bloco B13, #373).

**Proposta mínima:** a app declarar no manifesto os usuários de serviço que cada conta recebe (nome, role do app, natureza) e o shell criá-los quando a conta é criada ou a app é instalada nela, sem alçada extra para quem usa a app, com a criação na trilha de auditoria.

## 42. O corretor emitir e renovar o token dos agentes (D-141; arco #360, F2)

**Por quê:** o corretor liga cada agente por API à conta de IA dele (D-141), e para isso precisa do token de cada usuário de serviço. `tokens-api.md` ("Quem pode emitir" e "Seus próprios tokens", SDK 111): quem emite o token de um externo é a alçada Usuários; o externo não emite nem renova. Estende o item 35 (token do Meu agente) aos três usuários de serviço da conta.

**Até lá:** a equipe emite e entrega por canal seguro, com prazo; a renovação também passa por ela.

**Proposta mínima:** o titular da conta emitir, renovar e revogar o token dos usuários de serviço da própria conta, com prazo máximo, escopo de alçadas vazio e registro na trilha de auditoria (mesma forma do item 35).

## 43. Externo de natureza `servico` sem e-mail (D-141; arco #360, F19)

**Por quê:** os agentes não têm e-mail. `autenticacao.md` (SDK 111) descreve a natureza `servico`, em que "a única credencial é o token de API", mas `contas.md` trata a criação de externo como ato de membership "com um e-mail escolhido por quem cria", sem dizer se aceita natureza sem e-mail.

**Até lá:** conferir na instância de teste (F19, por recomendação do plano, até o dono confirmar). Este pedido só vale **se a conferência mostrar que falta**; se a instância aceitar, o item sai daqui.

**Proposta mínima:** criar externo de natureza `servico` sem e-mail, só com o token como credencial.

## 44. Lacunas de UI da rodada 4 do mockup (D-150; spec 11.9)

**Por quê:** a rodada 4 (`specs/telas/rodada4/`) desenha a tela autenticada só com a UI do UrbiVerso (D-150); o que os primitivos do SDK 111 (`ui-componentes-*`) não têm virou pendência visual na spec 11.9, com o substituto que a tela usa. Conferir de novo no SDK 118 (fase I0c, #378) antes de cada fase de tela.

- **a. Miniatura de foto e galeria ordenável.** O `urbi-seletor-arquivo` lista só nome e tamanho; não há imagem quadrada nem galeria que arraste (complementa o item 7, cartão com capa).
- **b. Campo de dinheiro.** `urbi-input-numero` com máscara "R$" e pontos de milhar (o mesmo do item 40, máscara de moeda).
- **c. Variação e linha secundária no KPI.** `urbi-kpi` com variação (seta e valor, ex.: "+0,8") e um subtítulo menor sob o número (ex.: "2 de 38").
- **d. Passos numerados.** Um stepper ("1 de 3") para o cadastro em etapas no celular.
- **e. Linha do tempo com trilho.** `urbi-feed` com trilho vertical e marcadores.
- **f. Funil.** Gráfico de funil (trapézios) com contagem e % por etapa.
- **g. Barra de etapas em seta.** Etapas do negócio em seta, com a atual marcada. A barra de progresso linear do item 11 já existe no SDK 111 (`urbi-barra-progresso`, `ui-componentes-conteudo.md`, "Disponível a partir do **SDK 104**"); o que falta aqui são as etapas em seta com a atual marcada, que ela não faz.

**Até lá:** os substitutos da tabela "Pendências visuais da rodada 4" da spec 11.9; nada de CSS próprio na tela autenticada.

**Proposta mínima:** os sete itens acima como props ou primitivos novos do catálogo `urbi-*`.

**Rodada 5 (R5-30, #467; conferido no SDK 131):** os itens **a** e **b** continuam faltando e são as pendências visuais V-03 (galeria com miniatura, capa e arrastar para reordenar), V-08 (cartão com foto de capa e miniatura de imóvel em lista) e V-04 (campo de dinheiro) de `specs/plano_rodada5.md` § 9. O `urbi-seletor-arquivo` segue mostrando só nome e tamanho, e o `urbi-input-numero` não tem máscara. Até lá: na ficha do imóvel, lista de arquivos com "Subir", "Descer" e "Usar como capa" no menu (`frontend/telas/ficha-imovel.ts`); no Novo imóvel, miniaturas em `urbi-avatar` com menu próprio ("Usar como capa", "Mover para antes", "Mover para depois" e "Apagar"; `frontend/telas/novo-imovel.ts`); `urbi-avatar` com ícone ou foto (D-65); número com "(R$)" no rótulo.

## 45. Largura livre (ou proporção) nas duas colunas do `urbi-2x1` (D-155; I2, #381) — resolvido no SDK 118 sem pedido

**Por quê era pedido:** a moldura da rodada 4 tem duas colunas com proporções diferentes por tela (`specs/layout/README.md` § 7): lista estreita e foco largo em Clientes, Para você e Agentes (cerca de 43 % · 57 % da área de 1289 px), e conteúdo largo com lateral estreita à direita em Início, Ajustes, Imóvel, Página, Negócio e Novo imóvel (cerca de 65 % · 35 %). O `urbi-2x1` do SDK 118 (`ui-componentes-layout.md` § `urbi-2x1`) só aceita presets para o painel esquerdo (`igual`, `largo`, `mediano`, `estreito`), e "os presets deliberadamente substituem valores livres".

**Por que não é lacuna (revisão do PR #400, 18/12/2026):** o SDK 118 já oferece largura livre em dois primitivos de estrutura macro, conferido no bundle (`ui-componentes-layout.md`): o `urbi-3-colunas` (`largura-esquerda`, `largura-direita`, `gap`, `painel-esquerda`/`painel-direita`; § `urbi-3-colunas`) e o `urbi-inbox` (`largura-sidebar`, `sem-redimensionar`, `painel-sidebar`; § `urbi-inbox`, Resize da sidebar). A moldura usa o `urbi-3-colunas`: a lista na `esquerda` e o foco na `direita`, cada um com a largura da referência R4 da tela (proporcional à área), o `centro` vazio com largura 0 e `gap="8px"` (os dois gaps somam os 16 px entre as colunas). O `urbi-inbox` não serve: não tem coluna para o Assistente aberto (D-109) e tem arrasto e voltar próprios. As abas do `urbi-3-colunas` no celular não aparecem porque, abaixo de 900 px, a moldura usa uma coluna só (`frontend/moldura.ts`).

**O que fica para a conferência visual na instância:** que o `urbi-3-colunas` real aceite `calc()` nas larguras (o doc diz que o primitivo passa o valor ao CSS, § `urbi-inbox`, e só o arrasto lê `px`/`%`; a moldura não liga `redimensionavel`) e que a coluna do `centro` vazia saia com largura 0. Se não sair, volta a ser pedido: um `urbi-2x1` com largura livre, ou o `urbi-3-colunas` sem o centro.

## 46. `fetch()` que não alcance a rede interna e preserve o proxy de saída (R5-N4, #452; R5-30, #467)

**Por quê:** o Novo imóvel lê o endereço de um anúncio que o corretor cola. A app resolve o nome e recusa IP interno, mas o `fetch()` resolve o nome de novo ao conectar: um DNS hostil ainda provoca uma tentativa de conexão na 443 de um IP interno (o pedido HTTP só sai com certificado válido para o nome). Fixar o IP conferido exige um `dispatcher` próprio, e `guia-desenvolvimento.md` § 9 (SDK 131) diz que um `dispatcher` explícito ignora a regra do proxy de egresso da instância.

**Até lá:** a conferência antes de cada salto (https na 443, só IP público, três redirecionamentos, 8 s, 1,5 MB, 20 leituras por hora por conta; `backend/link-anuncio.ts`).

**Proposta mínima:** uma opção do `fetch()` da plataforma para fixar o IP já conferido, ou para recusar destino de rede interna na conexão, mantendo o proxy de saída.

## 47. `auto-resize` do `urbi-textarea` ajustar também o valor já gravado (R5-21, #465; R5-30, #467)

**Por quê:** `ui-componentes-conteudo.md` (SDK 131, `urbi-textarea`) diz que o `auto-resize` "cresce conforme o conteúdo até `max-rows`". O comentário de `linhasDaFrase` (`frontend/telas/conta.ts`) registra que ele só age ao digitar: o campo que abre já preenchido ficaria com a altura de `rows` e esconderia o texto. Não há captura nem teste que mostre isso: a conferir na instância.

**Até lá:** a app estima as linhas do texto gravado e passa em `rows` (`linhasDaFrase`, `frontend/telas/conta.ts`).

**Proposta mínima:** o ajuste rodar também quando `valor` chega ou muda por programa.

## 48. `urbi-lista` pintar o item ativo (R5-30, #467): é o item 2 do pedido 24

**Por quê:** o mesmo do **pedido 24, item 2** (`itemAtivo` só marca `aria-current`; conferido de novo no SDK 131, `ui-componentes-conteudo.md`, `urbi-lista`). A rodada 5 trouxe outras listas com item escolhido (Estúdio, Números, a semana da Agenda).

**Até lá:** o `urbi-lista` tem a prop `indicador` (ponto colorido à esquerda), que Conversas já usa para marcar o item aberto (`frontend/telas/conversas.ts`). Estúdio, Números e a semana da Agenda não a usam: ali o item não tem marca na lista, e só o conteúdo ao lado mostra qual está aberto.

**Proposta mínima:** a do pedido 24; não é um pedido à parte.

## 49. Foco inicial em `urbi-modal` e `urbi-input` (R5-04, #448; R5-30, #467)

**Por quê:** `ui-componentes-layout.md` (SDK 131): a `urbi-janela` tem `focar-ao-abrir` e os diálogos de resposta já põem o foco no primeiro campo, mas o `urbi-modal` montado à mão não tem prop de foco, e o `urbi-input` não tem `autofocus` nem `focar()` (só o redator tem). Nova tarefa e Nova visita abrem sem o cursor no primeiro campo.

**Até lá:** o corretor toca ou tabula até o campo.

**Proposta mínima:** `focar-ao-abrir` no `urbi-modal`, como na janela, e `focar()` no `urbi-input`.

## 50. O Tab percorre a tela atrás da janela aberta (T3-06, #506)

**Por quê:** com "Novo cliente" aberta (um `urbi-modal`, `frontend/telas/novo-cliente.ts`), o foco fica no corpo da página e o Tab passa pelas abas, pela busca e pelos filtros da tela de trás, cerca de 10 toques até chegar aos campos (QA da rodada 5, T3). A seção do `urbi-modal` em `ui-componentes-layout.md` (SDK 131) não descreve foco preso; só a da `urbi-janela` dá a entender que há, ao dizer que ela, "ao contrário do `urbi-modal`", "não prende o foco". É diferente do pedido 49, que trata só do foco inicial.

**Até lá:** o corretor clica ou toca no campo. O app não monta armadilha de foco própria.

**Proposta mínima:** o `urbi-modal` prender o Tab enquanto estiver aberto, mesmo quando o foco ainda está no corpo da página, e o doc garantir isso, como já faz para o menu da mensagem do `urbi-feed` (`ui-componentes-conteudo.md`). Vale para todos os modais do app. A `urbi-janela` fica como está: é não modal, e nela o Tab sai para a página por contrato.

## 51. Área de toque de 44 px nos primitivos, no celular (T3-07, #506)

**Por quê:** no celular (QA da rodada 5, T3, shell 0.58.1) o alvo de toque mede de 29 a 34 px no `urbi-botao`, 36 px no `urbi-abas`, 31 px no voltar, 24 px nos chips e 20 px nas chaves (`urbi-toggle`), abaixo de 44 px. Os atalhos em texto do app ("mostrar os dois" no Negócio; "Mudar" e "Resolver" na ficha do imóvel; "Ver as 2 fotos") são `urbi-botao pequeno` e medem 25 px. O primitivo não tem prop que aumente só a área de toque: o `compacto` mantém a altura, e tirar o `pequeno` mudaria o desenho sem chegar a 44 px (`ui-componentes-conteudo.md`, § `urbi-botao`, SDK 131). CSS do app sobre o primitivo é violação (`ui.md`).

**Até lá:** fica como está; nada muda na tela.

**Proposta mínima:** em dispositivo de toque (`(hover: none)`), área clicável de 44 px sem mudar o desenho, como o gatilho do `urbi-reacoes` e o "⋮" do `urbi-feed` já fazem, em `urbi-botao` (inclusive `pequeno`), `urbi-abas`, `urbi-botao-voltar`, chips e `urbi-toggle`.

## Se o shell não puder atender 1 e 2 a tempo

Usar um parceiro de soluções da Meta já aprovado (caminho B da spec 9.0) como ponte: ele recebe da Meta e reenvia por `POST` simples para o `wh` do app, sem desafio e com autenticação própria. Custo e dependência a decidir com o dono.
