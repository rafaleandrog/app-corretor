# Rodada 5 — diagnóstico, desenho e plano da interface e do fluxo

**Situação:** telas aprovadas pelo dono e plano na `main` por ordem dele (PR #444, 23/12/2026); issues criadas
(guarda-chuva #468); implementação ainda não começou. Nenhuma linha de código do app foi alterada para
escrever este documento. **Data:** 23/12/2026. **Item do Estado da Arte:** §§ 4 e 5 (as telas, uma a uma), sem mexer
no § 6 (o fluxo dos agentes).

Este documento é a fonte única da rodada 5. Quem vai implementar lê, nesta ordem:

1. este plano (o porquê, as decisões, a ordem e os critérios);
2. `specs/telas/rodada5/REGRAS.md` (como compor qualquer tela);
3. `specs/telas/rodada5/ROTEIRO.md` (o que cada tela tem);
4. a imagem e as medidas da tela em `specs/layout/png/R5-*.png` e `specs/layout/R5-*.layout.json`;
5. o código de exemplo da tela em `specs/telas/rodada5/telas/*.js` (é mockup: mostra a composição, não é para copiar para o app sem os dados de verdade).

Sumário: 1. Resumo · 2. Diagnóstico · 3. Princípios · 4. Mudanças gerais de interface · 5. Fluxo de negócio ·
6. Tela a tela · 7. Decisões · 8. Inconsistências resolvidas · 9. Pendências visuais · 10. Documentos que mudam ·
11. Plano de implementação e issues · 12. Riscos · 13. O que o dono precisa fazer · 14. Como este plano foi conferido.

---

## 1. Resumo

**O pedido do dono** (23/12/2026): usar vinte capturas de tela de um produto de referência (o Verta) para
melhorar a interface do app, em cima do que já existe; manter o fluxo de negócio, com poucos acréscimos que
completem a interface; telas simples, sem poluição; sempre com as ferramentas do contrato de UI do UrbiVerso; a
página pública do corretor fica fora desse contrato (segue o modelo Miami); e deixar tudo descrito e desenhado no
repositório para que outras sessões implementem depois, a partir de issues.

**O que a rodada 5 entrega**

| | |
|---|---|
| Cores só da plataforma | o app não tem tema, paleta nem fonte suas (D-173): cada tela usa os tokens da plataforma e segue o tema e o esquema, claro ou escuro, que a pessoa escolheu |
| Um cabeçalho igual em toda tela | título, uma frase de estado e, à direita, Buscar, Assistente e Criar |
| Assistente e Buscar em janela | deixam de empurrar ou trocar a tela |
| Listas mais limpas | uma fileira de filtros; tabela de cinco colunas; a ficha abre como página |
| Fichas em abas | cliente (6), imóvel (4), Página (4), agente (3 ou 4), Negociador (4) |
| Início curto | três números, uma lista "Para você", a agenda do dia; Tarefas e Conversão viram abas |
| Quatro acréscimos de fluxo | imóveis que combinam, mapa de horários, tarefa rápida, imóvel por link |
| Nada muda no banco | nenhuma tabela, coluna ou migração nova |

**O que não muda:** as etapas do cliente e do negócio; os verbos dos agentes e o que se delega; quem aprova o quê; as
sete garantias e o sigilo do Negociador; o isolamento entre corretores; LGPD; CRECI opcional; as páginas públicas
(Página, Seleção, Portal do Cliente, Atendente), que seguem a rodada 4 e o padrão Miami; os seis itens do menu.

**Tamanho:** 61 telas e variações desenhadas (119 imagens, computador e celular), 15 decisões novas (D-159 a D-173), 23 issues e a guarda-chuva (#468),
criadas em 23/12/2026 (seção 11), nenhuma mudança de esquema.

---

## 2. Diagnóstico

### 2.1 De onde o app parte

O app tem 36 telas autenticadas no código (levantamento feito na versão 0.1.89; a `main` hoje está na 0.1.90, que não mudou tela). A rodada 4 (arco #360, fases I0 a I10)
já entregou a moldura de duas colunas, o Início com a conversão, Para você, Agentes, Clientes e ficha, Negócio,
Imóveis, Estúdio, Página e Ajustes, e levou as páginas públicas ao padrão Miami. O arco está pausado por ordem do
dono desde 20/12/2026, com a frente de fluxo (B1 a B15) inteira na `main`.

A rodada 5 **não refaz** esse trabalho. Ela reorganiza o que já existe em cada tela, sem inventar cor nem tema: a
aparência continua sendo a que a plataforma entrega. As rotas, as tabelas e as regras ficam como estão.

### 2.2 O que foi medido no código

Levantamento das 36 telas (arquivo, blocos, botões, rotas, estados, celular, CSS próprio). Os achados:

| Achado | Onde | Quanto |
|---|---|---|
| Telas com mais de seis blocos numa rolagem | Ficha do imóvel (cerca de 13, mais 4 ao lado), Agentes (11), Minha Página (9), Números (9), Início à esquerda (até 9), Negociação (8, mais 4), Negociador (8), peça do Estúdio (7) | 8 telas |
| Mais de uma fileira de filtros | Clientes Lista (4), Funil (4), Imóveis (2), Negociações (2), Início (2) | 5 telas |
| A mesma informação em mais de um lugar | 12 casos; os piores: o mandato do proprietário em três blocos, "Próximo passo" em quatro lugares, a conversão em duas telas, a qualidade do anúncio em três blocos, o nome do corretor editado em três lugares | 12 |
| Várias portas para a mesma criação | cliente (3), proposta (4), visita (4), peça (4) | 4 objetos |
| "Perguntar ao Assistente" como botão solto | Ajustes, Página, Números, ficha | 4 telas |
| Tela com três colunas | só o Funil | 1 |
| CSS próprio na área autenticada | `escolha-tema.ts` (extenso), `previa-pagina.ts`, mais três pontos pequenos | 5 arquivos |
| Código que não aparece | Conversas e Empreendimentos (congelados), o botão textual "Assistente", a seção Mensageiro de Ajustes | 4 |
| Erro de comportamento | No Novo imóvel, "Só por link" e "Só você" gravam o mesmo | 1 |

O diagnóstico em uma frase: **o app tem as funções certas, mas mostra coisas demais ao mesmo tempo e repete a
mesma informação**. O corretor abre o Início e encontra até quinze blocos; abre a ficha de um imóvel e rola treze.

### 2.3 O que a referência ensina

As vinte capturas que o dono enviou na conversa mostram um produto para o mesmo público. Elas **não foram gravadas
no repositório** (trazem a tela de outro produto e a barra do navegador do dono); o que se tira delas está descrito
nas duas tabelas abaixo. O estudo anterior do mesmo produto está em `specs/referencias/`
(`sintese-verta-neutto-nosso.md` e `comparativo-verta-neutto-nosso.md`) e continua valendo como contexto: ele olhou
as funções; a rodada 5 olha a forma das telas. O que vale trazer e o que não vale:

| Da referência | Trazemos? | Como |
|---|---|---|
| Tema escuro, sóbrio, com uma cor só de destaque | Não como tema nosso | O escuro e o claro são os da plataforma, escolhidos por cada pessoa; o app não tem paleta nem fonte suas (D-173). Da referência fica a sobriedade: poucos números, uma ação principal, muito respiro |
| Início com saudação, poucos números e a lista do dia | Sim | Início · Hoje |
| Lista em tabela larga, com busca e filtros numa linha | Sim | Clientes, Imóveis, Negociações |
| Ficha como página, com um resumo no topo e abas | Sim | Ficha do cliente e do imóvel |
| Criar rápido numa janela curta | Sim | Novo cliente, Nova tarefa, Nova visita |
| Tarefas com criação numa linha | Sim | Tarefa rápida (N3) |
| Cadastro de imóvel a partir de um link | Sim | Imóvel por link (N4) |
| Checklist "o que falta para publicar" | Sim | Já existe; passa a ficar sempre visível ao lado |
| Mapa de horários | Sim | Na Página › Números (N2) |
| Barra lateral fixa com o menu | Não | O menu é da plataforma e abre no nome do app; o app não desenha barra própria |
| Gaveta lateral que escurece a tela | Não | A plataforma não tem; usamos a janela (`urbi-janela`) e o modal |
| Componentes desenhados à mão | Não | Só primitivos `urbi-*` |
| A palavra "lead" e termos em inglês | Não | "Cliente", "Página", "peça" |
| Agentes como menu principal | Não | Ficam em Ajustes, com atalho em "Para você" e "Seus agentes hoje" |

**Cada funcionalidade da referência e onde ela está no nosso app** (para nada ficar de fora):

| Na referência | No Portal do Corretor | Situação |
|---|---|---|
| Início | Início · Hoje | Rodada 5 |
| IA do produto | Assistente (janela, em toda tela) | Rodada 5 muda a forma |
| Agentes | Ajustes › Agentes; decisões em "Para você"; resumo em "Seus agentes hoje" | Rodada 5 |
| Leads (lista e ficha) | Clientes · Lista e ficha do cliente | Rodada 5 |
| "O que procura" do lead | Ficha › Dados › O que procura, e os selos no Resumo | Já existe (perfil de busca); muda de lugar |
| Imóveis que combinam com o lead | Ficha › Visão geral e › Imóveis | **Novo (N1)** |
| Negócios (quadro) | Clientes · Funil (Compra) e Clientes · Negociações | Rodada 5 |
| Captação de proprietários (quadro) | Clientes · Funil (Venda e captação) | Já existe |
| Proprietários | Clientes, com o filtro de papel "proprietários" | Já existe |
| Contratos | Ficha › Negócio › Documentos (documentos do negócio, bloco B7) | Já existe no banco; chega à ficha na rodada 5 |
| Agenda | Início · Tarefas e agenda | Rodada 5 |
| Tarefas, com criação numa linha | Início e ficha | **Novo (N3)** |
| Apresentações (enviar imóveis ao cliente) | Seleções: Ficha › Imóveis › Seleções, e o Portal do Cliente | Já existe |
| Imóveis (carteira e ficha) | Imóveis | Rodada 5 |
| Novo imóvel com "para publicar" | Novo imóvel | Já existe; rodada 5 arruma |
| Preencher imóvel por link | Novo imóvel › Tem o anúncio pronto? | **Novo (N4)** |
| Condomínios e Lançamentos | Empreendimentos | Congelado (Onda 3 do Estado da Arte) |
| Rede de parceiros | — | Fora (Onda 3; exige exceção de isolamento) |
| Mercado (dados por bairro) | — | Fora (lista "Fora" do Estado da Arte) |
| Sites (site do corretor) | Página (configurar) e a Página pública, no padrão Miami | Rodada 4 para a pública; rodada 5 para a configuração |
| Atendente do site | Agente "Atendente do site" (Ajustes › Agentes) e o bloco na Página | Já existe |
| Analytics do site | Página › Números (visitas, contatos, de onde vêm) | Já existe; ganha o mapa de horários (**N2**) |
| Conteúdo e Mídia | Estúdio (peças para o Instagram, com Canva) | Rodada 5 |
| Minha marca | Ajustes › Seu perfil › Sua marca | Já existe |
| Instagram | Ajustes › Instagram e Canva, e a publicação no Estúdio | Já existe |
| Google | — | Fora por ora (Estado da Arte) |
| WhatsApp pelo app | Conversas e o Mensageiro | Espera a plataforma (Onda 3); desenhado como "futuro" |

### 2.4 O que a plataforma permite

- **Contrato de UI:** a tela autenticada é montada só com primitivos `urbi-*`. Sem `div` de layout, sem `style=`,
  sem CSS. Uma app pode sair do contrato inteiro (`"ui": false`), e foi isso que o PR #353 fez e o #354 desfez em
  14/12/2026. A rodada 5 **fica dentro do contrato**.
- **Tema e esquema são da plataforma e de cada pessoa.** A plataforma entrega os temas (`urbiverso`, o padrão, em
  escuro e claro; `sepia`; `cyberpunk`; `filhos`; e os temas que a instância cadastrar) e o esquema claro ou escuro.
  A pessoa escolhe os dois nas preferências; a instância define o padrão. Componente que usa só tokens funciona em
  todo par de tema e esquema sem mudar nada (doc `ui.md` § Temas).
- **O app não declara tema (D-173, decisão do dono).** O SDK permite a uma app trazer um `tema.css` com cores
  próprias; a rodada 5 **não usa** esse recurso. Nenhuma cor literal, nenhuma fonte empacotada, nenhum `"tema"` no
  manifesto. A única identidade autoral é a das páginas públicas (modelo Miami).
- **Os componentes são os mesmos no SDK 118 e no 131.** O levantamento foi feito com o 118 e o desenho montado na homologação, já no 131; a subida do SDK (versão 0.1.90, PR #443) não muda nada do desenho.
- **O que a plataforma não tem** está na seção 9, com o substituto usado.

### 2.5 Prova de que o desenho é possível

Cada tela do mockup foi montada com os componentes **de verdade**, dentro da homologação, pelo script
`specs/telas/rodada5/montar.mjs` (só leitura; nada é gravado na instância). O que se vê em `specs/layout/png/R5-*`
é o que os primitivos entregam, no tema padrão da plataforma (`urbiverso`, escuro). Onde o primitivo não
entrega o que se queria, o desenho já mostra o substituto.

---

## 3. Princípios da rodada 5

1. **Menos é mais.** No máximo quatro cartões na coluna principal e três na lateral; passou disso, vira aba ou sai.
2. **Cada informação num lugar só.** Se aparece em dois, um deles vira atalho.
3. **Uma fileira de filtros.** Busca, até cinco atalhos e o botão "Filtros".
4. **Uma ação principal por tela.** O resto é secundário ou vai para o menu dos três pontos.
5. **A ficha é uma página.** Lista e ficha não dividem a tela; a ficha tem Voltar.
6. **O que pede ação vem primeiro.** "Próximo passo" e "Sua decisão" abrem a lateral no computador e o topo no celular.
7. **O agente sempre diz por que parou.** Toda decisão mostra o que ele propõe, o motivo, o prazo e os botões.
8. **Só primitivos e tokens da plataforma.** Nenhum CSS novo, nenhuma cor literal e nenhum tema do app na área
   autenticada; o que faltar vira pendência visual.
9. **O que só o corretor vê diz isso.** Selo "só você vê" no mandato e na aba Reservado.
10. **Nada some sem destino.** Tudo o que sai de uma tela tem para onde vai, escrito no roteiro.

As regras de composição completas estão em `specs/telas/rodada5/REGRAS.md`.

---

## 4. Mudanças gerais de interface

Cada item traz o que muda, os arquivos do app envolvidos e como saber que ficou pronto.

### G1. Cores, fonte e cantos: só o que a plataforma entrega

- **Decisão do dono (23/12/2026, D-173):** a área autenticada não tem cor inventada nem modelo próprio. Segue
  estritamente o contrato de UI da plataforma: os tokens, o esquema claro ou escuro e os temas que ela entrega. A
  única coisa autoral em cor é a página pública do corretor (modelo Miami), que tem CSS próprio e não entra aqui.
- **O que isso quer dizer na prática:**
  1. o manifesto **não** ganha `"tema"`, e não existe `frontend/tema.css` nem fonte empacotada;
  2. nenhuma tela autenticada escreve cor (`#…`, `rgb()`, `hsl()`, nome de cor) nem `style=`; cor só por papel do
     primitivo (`variante`, `tom`, `papel`) ou por token (`var(--cor-…)`) nas exceções nomeadas;
  3. toda tela tem de ficar certa nos cinco pares que a plataforma tem hoje: `urbiverso` escuro, `urbiverso` claro,
     `sepia`, `cyberpunk` e `filhos`. A prova no mockup está em `specs/telas/rodada5/temas-da-plataforma.png` (o
     Início nos cinco, sem mudar uma linha da tela);
  4. as imagens `R5-*` foram capturadas no `urbiverso` escuro. **A cor das imagens não é normativa**: o que vale
     nelas é a estrutura e as medidas.
- **Como o app está hoje (conferido no código em 23/12/2026):** nenhuma cor literal em `frontend/` fora de
  `frontend/publico/`; o manifesto não tem `"tema"`; três arquivos autenticados têm CSS próprio, todos só com
  tokens (`index.ts`, o `:host` da moldura; `telas/previa-pagina.ts`, a moldura da prévia; `telas/escolha-tema.ts`,
  as miniaturas dos modelos da Página, que a rodada 5 troca por cartões de escolha, item G10).
- **O que falta (issue R5-02):** uma trava. Um teste que falha se aparecer cor literal, `style=` com cor ou o campo
  `"tema"` no manifesto; e a opção de tema e esquema no script de conferência visual, para toda tela nova ser
  olhada no escuro e no claro.
- **Arquivos:** `testes/` (teste novo), `scripts/conferencia-visual/capturar.mjs` (opções `--tema` e `--esquema`).
  Nenhuma tela muda.
- **Pronto quando:** o teste passa na `main` de hoje e falha com uma cor literal de propósito; o script captura a
  mesma tela em `urbiverso` escuro e claro.

### G2. Cabeçalho igual em toda tela

- **O que é:** toda tela do corretor tem título, uma frase de estado e, à direita, [ações da tela] · Buscar ·
  Assistente · Criar. Hoje o Criar está no cabeçalho da página e o Buscar e o Assistente no topo da coluna esquerda.
- **Arquivos:** `frontend/index.ts` (o `urbi-shell-page` ganha `subtitulo` e as três ações), `frontend/criar.ts`,
  `frontend/moldura.ts` (saem `cabecalhoColuna`, `botaoBuscarColuna` e `botaoAssistenteColuna`), e cada tela, que
  deixa de desenhar o próprio título.
- **A frase de estado** vem de uma função por tela (por exemplo `estadoClientes()`), com o que a tela já carregou;
  enquanto carrega, fica vazia. Nunca inventa número.
- **Celular:** Buscar e Assistente só com ícone; as ações da tela viram o menu dos três pontos.
- **Pronto quando:** as 14 telas do corretor têm o mesmo cabeçalho; nenhuma tela repete o título no corpo; o
  negociador humano continua sem Buscar, Assistente e Criar.

### G3. Assistente em janela

- **O que é:** o Assistente abre numa `urbi-janela` à direita, que flutua por cima da tela e não a bloqueia. No
  celular vira folha de baixo. A conversa, o contexto ("Sobre: Ana Ribeiro"), as perguntas sugeridas e o cartão
  "Vou fazer isto" continuam os mesmos.
- **Arquivos:** `frontend/telas/assistente.ts` (o painel vira o conteúdo da janela), `frontend/moldura.ts` (sai o
  reflow 360 · foco · 380 e `direitaAssistente`), `frontend/index.ts` (a janela é montada uma vez, fora das telas).
- **Pronto quando:** abrir e fechar o Assistente não muda a largura de nenhuma coluna nem recria a tela; o rascunho
  de um formulário aberto sobrevive; a tecla A continua abrindo.

### G4. Buscar em janela

- **O que é:** o Buscar abre numa `urbi-janela` no centro, com o campo e os resultados em três grupos (Clientes,
  Imóveis, Negociações). Hoje é um formulário de um campo que leva direto ao primeiro resultado.
- **Arquivos:** `frontend/atalhos.ts`, e um arquivo novo `frontend/telas/buscar.ts`. A rota `GET /busca?q=` é a mesma.
- **Pronto quando:** digitar mostra resultados sem sair da tela; Enter abre o primeiro; a tecla `/` continua abrindo.

### G5. Uma fileira de filtros

- **O que é:** `filtros({ busca, opcoes, ativo })` em Clientes, Funil, Negociações, Imóveis, Estúdio e Tarefas. O que
  não cabe vai para o botão "Filtros", que abre um formulário (`urbiVerso.formulario`) com os demais critérios e
  mostra quantos estão ativos ("Filtros (2)").
- **Arquivos:** `frontend/visual.ts` (a peça comum) e as seis telas.
- **Os filtros são os de hoje**, com os mesmos nomes e a mesma leitura na URL; só mudam de lugar. Nenhuma rota muda.
- **Pronto quando:** nenhuma tela tem duas fileiras de atalhos.

### G6. Abas no lugar da rolagem longa

- **Onde:** Início (3), Clientes (3), ficha do cliente (6), ficha do imóvel (4), Página (4), agente (3 ou 4),
  Negociador (4), Funil e abordagens (3).
- **Regra:** aba separa assuntos do mesmo objeto; a aba ativa fica na URL (`?aba=`), como já é em Ajustes e no Início.
- **Pronto quando:** nenhuma tela passa de quatro cartões na coluna principal e três na lateral (regra completa em `REGRAS.md` § 6).

### G7. Duas colunas, em quatro formas

- **O que é:** as larguras deixam de ser uma por tela (`REFERENCIAS_R4`, dez valores) e passam a ser quatro formas:
  `principal-lateral` (67 e 33), `lista-foco` (43 e 57), `menu-foco` (26 e 74) e `meio` (50 e 50).
- **O Funil sai das três colunas** e o caminho `centroSolto` sai de `moldura.ts` (só depois que a tela do Funil mudar).
- **Arquivos:** `frontend/moldura.ts`.
- **Pronto quando:** `moldura.ts` tem as quatro formas e nenhuma tela usa três colunas.

### G8. Carregando, vazio e erro com um padrão só

- **O que é:** a tabela da seção 9 de `REGRAS.md`. O cabeçalho e as abas aparecem antes dos dados; o vazio tem
  ícone, uma frase, uma dica e de uma a três ações; o erro é uma faixa com "Tentar de novo".
- **Arquivos:** `frontend/estados.ts` e as telas que hoje desenham o próprio vazio.
- **Pronto quando:** as três variações de Clientes batem com `R5-Estado-*`, e as demais telas usam as mesmas funções.

### G9. Criar

- **O que é:** seis opções. Entra **Nova tarefa** (janela curta). "Novo post" passa a se chamar **Nova peça**.
  "Novo cliente", "Nova tarefa" e "Nova visita" abrem em janela, sem sair da tela.
- **Arquivos:** `frontend/criar.ts`, `frontend/atalhos.ts`.
- **Pronto quando:** as seis opções aparecem em toda tela do corretor e a tecla C continua abrindo.

### G10. Limpeza

- Saem os botões "Perguntar ao Assistente" soltos (4 telas), o cartão "Situação" de Ajustes, a Dica do Assistente
  do Início e os atalhos do celular no Início.
- O CSS próprio de `escolha-tema.ts` sai da área autenticada (os modelos viram cartões de escolha). A prévia da
  Página continua mostrando a página pública de verdade, que tem CSS próprio por ser pública.
- O código congelado (Conversas, Empreendimentos) fica como está.

---

## 5. Fluxo de negócio

### 5.0 O que não muda

Nada do que está em `specs/fluxo_de_negocio.md` muda de regra:

- as etapas do cliente e do negócio, os estados do envelope e os verbos (`tipo_acao`);
- Porteiro classifica, Mensageiro age, Negociador negocia; o corretor aprova e delega verbo por verbo;
- o que nunca se delega continua travado;
- o cartão de decisão (§ 8.1) e a janela de desfazer (§ 8.2);
- as sete garantias do Negociador, o sigilo do recuo, do alvo e da BATNA, e o aceite final do corretor;
- as regras prontas (Avisos), o isolamento por conta, LGPD e consentimento, CRECI opcional.

A interface muda **onde** algumas coisas aparecem, não o que elas fazem. Os quatro acréscimos abaixo são leituras
novas ou caminhos mais curtos para ações que já existem. Nenhum cria tabela, coluna ou migração.

### 5.1 N1 — Imóveis que combinam (na ficha do cliente)

| | |
|---|---|
| **O que é** | Na ficha do cliente, a lista dos imóveis da carteira que batem com o que ele procura |
| **Por quê** | Hoje a pergunta só é respondida ao contrário: a ficha do imóvel mostra "Clientes que combinam". Quem atende um cliente quer o outro lado |
| **Onde aparece** | Ficha do cliente › Visão geral (até três) e › Imóveis (a lista, até vinte) |
| **Regra** | A mesma de hoje: `combina(perfil, imovel)` em `comum/imoveis.ts`. Cada critério que o cliente informou (tipo, região, preço, quartos, vagas, área) precisa bater; critério em branco não conta; perfil sem critério não combina com nada |
| **Quais imóveis** | Só os da conta, na mesma situação que a "Nova seleção" já aceita (conferir o filtro em `telas/selecoes-cliente.ts`); vendido e removido ficam fora |
| **Ordem** | Mais critérios batidos primeiro; em empate, o mais recente |
| **Já enviado** | Não some da lista: aparece com "enviado em 12/12" no lugar do botão |

- **Rota nova (leitura):** `GET /contatos/:id/imoveis-que-combinam`
  - Papel: `corretor` (o mesmo de `GET /contatos/:id`). O negociador humano não tem.
  - Resposta: `{ itens: [{ id, codigo, titulo, bairro, preco_c, area_m2, motivos: ['tipo','região','preço'], enviado_em }], perfil_vazio, truncado }`.
  - Lê por `req.dados` (conta ativa). Contato de outra conta responde "não encontrado". Imóvel de outra conta nunca aparece.
  - Teto de leitura como o de `LIMITE_PERFIS_CONTEXTO` (hoje usado no sentido inverso): varre a carteira em lotes,
    para em vinte achados ou no teto, e avisa com `truncado`.
  - Declarar a rota no manifesto como as demais rotas de tela.
- **Botão "Enviar":** usa `POST /envios`, como o "Enviar" de "Clientes que combinam" hoje. Nada novo.
- **Perfil em branco:** o cartão mostra "Diga o que a pessoa procura para ver os imóveis que combinam" e "Editar o que procura".
- **Sem IA.** Não há pontuação nem texto gerado.
- **Testes:** rota (isolamento entre duas contas, perfil em branco, teto, negociador recusado); a regra `combina` já tem teste.
- **Fica de fora:** avisar o corretor quando um imóvel novo combina com clientes (está na Onda 2 do Estado da Arte);
  ordenar por IA.

### 5.2 N2 — Mapa de horários (na Página › Números)

| | |
|---|---|
| **O que é** | Uma grade de sete dias da semana por seis faixas de três horas (das 6h às 24h), mais escura onde a Página recebe mais visitas. As visitas da madrugada (0h às 6h) não entram na grade; entram no total |
| **Por quê** | Dizer ao corretor quando vale publicar e quando vale estar disponível |
| **Onde aparece** | Página › Números: os três números, o cartão "Mapa de horários" e o cartão "De onde vêm", todos no período escolhido (7, 30 ou 90 dias) |
| **De onde vem** | `sinais_pagina` (tipo `visita`, campo `ocorrido_em`). O dado já é gravado desde a issue #292 |

- **Rota nova (leitura):** `GET /pagina/numeros?dias=7|30|90`. Hoje `numerosPagina` (`backend/pagina.ts`) só conta
  os últimos 30 dias e vai dentro de `GET /pagina`; isso continua. A rota nova serve a aba Números com o período.
  - Papel: `corretor`. Sem `dias`, ou com outro valor: 30.
  - Resposta: `{ dias, fuso, visitas, cliques_whatsapp, contatos, medindo_desde, horarios: { linhas: ['seg',…,'dom'],
    colunas: ['6h','9h','12h','15h','18h','21h'], matriz: number[7][6], total, truncado, frase }, fontes: [{ fonte, visitas }] }`.
  - Os três números: a mesma conta de `numerosPagina`, com o período no lugar dos 30 dias (contagem por
    `listar(..., { por_pagina: 1 }).total`). Sem medição ligada (`url_sinal` vazio), `visitas` e `cliques_whatsapp`
    vêm `null` e a tela mostra a frase de hoje, nunca zero.
  - `horarios`: `varrerTudo('sinais_pagina', { filtros: { tipo: 'visita', 'ocorrido_em[gte]': de }, maximo: 20000 })`;
    cada visita cai no dia e na faixa de três horas **do fuso da conta** (`comum/fuso.ts`: `diaCivil`, `diaDaSemana`,
    `horaNoFuso`). Passou do teto: `truncado: true` e a tela diz "Mostrando as visitas mais recentes".
  - `frase`: montada por regra, sem IA. Com trinta visitas ou mais: "Suas visitas se concentram em terça e quinta,
    das 18h às 21h." (os dois dias e a faixa mais fortes). Com menos: "Ainda há poucas visitas para ver um padrão."
  - `fontes`: as visitas do período agrupadas pela coluna `fonte` de `sinais_pagina` (vocabulário fechado, gravado
    desde o bloco B3), na mesma leitura do mapa; visita sem fonte entra como "Sem origem no link". **Só visitas**: o
    contato por fonte não é contado nesta rodada.
  - Declarar a rota no manifesto.
- **Tela:** `urbi-mapa-de-calor` (primitivo da plataforma).
- **Privacidade:** o sinal não tem dado pessoal. A leitura é só da conta ativa.
- **Estado da Arte:** hoje "mapa de calor" está na lista "Fora". Este é o único caso em que ele entra; a exceção vai
  no PR do Estado da Arte (seção 10).
- **Testes:** visita às 23h30 de sábado no fuso da conta cai em sábado (e não em domingo); teto; período sem visita;
  isolamento.
- **Fica de fora:** mapa por imóvel ou por origem; contatos por fonte; o Estúdio escolher sozinho o horário de publicar.

### 5.3 N3 — Tarefa rápida

| | |
|---|---|
| **O que é** | Um campo de uma linha: escrever e apertar Enter cria a tarefa |
| **Por quê** | Hoje não há como anotar um "lembrar de" sem abrir um formulário de visita ou a ficha de um cliente |
| **Onde aparece** | Início › Hoje (cartão "Hoje na agenda"), Início › Tarefas e agenda (no topo), ficha do cliente (cartão "Tarefas") e Criar › Nova tarefa (janela com data) |

- **Sem rota nova:** `POST /atividades` com `tipo: 'tarefa'`, `titulo`, `quando` e, na ficha, `contato_id`.
- **A data:** o banco exige `quando`. A tarefa rápida nasce para **hoje às 18h, no fuso da conta**. Depois das 18h,
  nasce para **amanhã às 9h**, e o aviso diz isso ("Tarefa criada para amanhã, 9h"). Na janela "Nova tarefa" o
  corretor escolhe Hoje, Amanhã ou uma data.
- **Comportamento:** Enter cria, o campo esvazia e a tarefa aparece na lista. Com erro, o texto fica no campo e o
  erro aparece nele. Campo vazio não cria nada.
- **Concluir:** a caixa de marcar faz `PATCH /atividades/:id` com `status: 'feita'` (já existe).
- **Sem IA.** O app não tenta adivinhar data nem cliente a partir do texto.
- **Testes:** a data no fuso (antes e depois das 18h); título em branco; a tarefa aparece sem recarregar a tela.
- **Fica de fora:** entender "amanhã ligar para a Ana" e preencher data e cliente (ideia para depois, com o Assistente).

### 5.4 N4 — Imóvel por link

| | |
|---|---|
| **O que é** | Colar o endereço de um anúncio e a IA preencher os campos do Novo imóvel |
| **Por quê** | O corretor que já anunciou em outro lugar não deveria digitar tudo de novo. O Estado da Arte já prevê "preencher imóvel por link, áudio e foto" |
| **Onde aparece** | Novo imóvel, cartão "Tem o anúncio pronto?", no topo |
| **O que reaproveita** | O "Ditar o resto": a rota `POST /imoveis/ia`, o esquema `SCHEMA_DITADO` e o slot de IA `conteudo` |

- **Rota (ampliada):** `POST /imoveis/ia` passa a aceitar `{ url }` além de `{ texto }`.
  1. **Validar o endereço:** só `https`; sem porta diferente de 443; sem IP escrito à mão; o nome não pode resolver
     para rede interna, local ou reservada. Cada redirecionamento (no máximo três) passa pela mesma conferência.
  2. **Ler a página:** `fetch()` com prazo de 8 segundos e no máximo 1,5 MB; só HTML; identificação genérica, sem
     nenhum dado do corretor.
  3. **Tirar o texto:** título, descrição, dados estruturados do anúncio (JSON-LD e Open Graph) e o corpo sem as
     marcas, até 8.000 caracteres.
  4. **Perguntar à IA:** `req.ia.consultar` com o `SCHEMA_DITADO`, slot `conteudo` e instrução própria: usar só o que
     está no texto, deixar em branco o que faltar, ignorar nome e telefone de pessoas, não estimar preço.
  5. **Responder:** `{ campos, origem: { host }, avisos }`. **Não grava nada.**
- **Na tela:** os campos preenchidos são só os que o corretor ainda não mexeu (a regra do ditado). O preço vem com o
  aviso "confira". As fotos não são copiadas (direito de imagem e peso): a dica diz "As fotos você envia aqui".
- **Quando não dá:** site que bloqueia, prazo estourado ou página que não é HTML respondem 422 com "Não consegui
  ler este link. Cole o texto do anúncio em Ditar o resto." IA fora do ar responde 503, como hoje.
- **Limite:** vinte leituras por hora por conta.
- **Segurança:** o perigo é o app ser usado para alcançar endereços internos. Por isso a conferência do passo 1 é
  obrigatória e tem teste próprio (IP privado, nome que resolve para IP privado, redirecionamento para dentro,
  `http`, porta estranha). Nada do que a página traz é executado nem guardado.
- **Testes:** os de segurança; tamanho e prazo; páginas de exemplo com e sem dados estruturados; IA simulada; IA fora.
- **Fica de fora:** copiar fotos; importar vários anúncios; ler PDF.

### 5.5 Ajustes pequenos que a interface pede (sem regra nova)

| Ajuste | Por quê | Onde |
|---|---|---|
| A lista "Para você" do Início junta as decisões dos agentes e a fila do dia, na mesma ordem da tela Para você | Responde a issue #429 | `frontend/telas/inicio.ts`; usa `GET /inicio` e `GET /para-voce` |
| `GET /contatos` devolve o último contato de cada cliente, se ainda não devolve | Coluna "Último contato" da lista | `backend/crm.ts` (leitura) |
| "Mínimo aceito" e "Alvo" começam escondidos no cartão "O que o proprietário aceita" | Pendência da I5 (PR #435, item 6); o sigilo pede | `frontend/telas/negociacoes.ts` |
| O botão "Editar" do mesmo cartão abre o formulário do mandato | Pendência da I5 (item 5) | `frontend/telas/negociacoes.ts`, `telas/mandato.ts` |
| A hora de cada passo em "Como chegou até você" | Pendência da I4 (falta `em` na trilha de `GET /para-voce`) | `backend/para-voce.ts` (leitura) |
| `/numeros?relatorio=conversao` leva a `/?aba=conversao`; `/agenda` leva a `/?aba=tarefas` | A conversão e a agenda viram abas do Início | `frontend/enderecos.ts` |
| Com `?item=`, Clientes, Imóveis e Negociações mostram a ficha como página | A ficha deixa de dividir a tela | `frontend/telas/clientes.ts`, `imoveis.ts`, `negociacoes.ts` |
| O quadro do Funil devolve o `proximo_passo_em` do cliente de cada negócio, se ainda não devolve | Prazo no cartão do Funil | `backend/funil.ts` (leitura; a rota já lê o campo para filtrar) |
| `GET /negociacoes` devolve a validade da proposta viva de cada negociação (o detalhe já calcula em `resumo.proposta_vale_ate`) | Coluna "Prazo" da lista de negociações | `backend/negociacao.ts` (leitura) |
| Os documentos do negócio ganham tela: o cartão Documentos da ficha usa as rotas `/negocios/:id/documentos`, que existem desde o bloco B7 e nenhuma tela usa | O Estado da Arte pede; a rota está pronta | `frontend/telas/ficha-contato.ts` (sem rota nova) |
| Todo endereço de hoje continua levando a algum lugar | Abas e seções mudaram de lugar | tabela no roteiro § 12.4; `frontend/enderecos.ts` |

Em `specs/fluxo_de_negocio.md` entra só uma nota no § 8 (o Início mostra a mesma lista, na mesma ordem) e a
referência às quatro novidades. Nenhum bloco B muda.

---

## 6. Tela a tela

A descrição completa de cada tela (o que tem hoje, como fica, o que sai, os dados e o critério de aceite) está em
`specs/telas/rodada5/ROTEIRO.md`. Aqui fica o mapa: cada tela, a referência, o arquivo do app e a issue que a implementa.

| Tela | Referência (`specs/layout/`) | Arquivo do app (`frontend/`) | Issue |
|---|---|---|---|
| Início · Hoje | `R5-Inicio` | `telas/inicio.ts` | R5-10 |
| Início · primeiro uso | `R5-Inicio-primeiro-uso` | `telas/inicio.ts` | R5-10 |
| Início · Tarefas e agenda | `R5-Inicio-tarefas` | `telas/inicio.ts`, `telas/agenda.ts` | R5-11 |
| Início · Conversão | `R5-Inicio-conversao` | `telas/inicio.ts`, `telas/conversao.ts`, `telas/desempenho.ts` | R5-11 |
| Para você | `R5-Para-voce`, `R5-Para-voce-feito`, `R5-Para-voce-decisao` | `telas/para-voce.ts` | R5-12 |
| Clientes · Lista | `R5-Clientes`, `R5-Estado-*` | `telas/clientes.ts` | R5-13 |
| Clientes · Funil | `R5-Clientes-funil` | `telas/clientes-quadro.ts` | R5-13 |
| Clientes · Negociações | `R5-Clientes-negociacoes` | `telas/negociacoes.ts` | R5-13 |
| Ficha do cliente | `R5-Cliente`, `-atividade`, `-imoveis`, `-negocio`, `-conversa`, `-dados` | `telas/ficha-contato.ts`, `telas/selecoes-cliente.ts`, `telas/conversa-painel.ts` | R5-14 |
| Novo cliente | `R5-Novo-cliente` | `telas/clientes.ts` | R5-15 |
| Importar clientes | `R5-Importar` | `telas/importar.ts` | R5-15 |
| Negócio | `R5-Negocio` | `telas/negociacoes.ts`, `telas/mandato.ts` | R5-16 |
| Imóveis · carteira | `R5-Imoveis` | `telas/imoveis.ts` | R5-17 |
| Ficha do imóvel | `R5-Imovel`, `-interessados`, `-reservado`, `-arquivos` | `telas/ficha-imovel.ts`, `telas/imoveis.ts` | R5-17 |
| Novo imóvel | `R5-Novo-imovel` | `telas/novo-imovel.ts` | R5-18 |
| Estúdio e peça | `R5-Estudio`, `R5-Estudio-peca` | `telas/estudio.ts` | R5-19 |
| Nova peça | `R5-Nova-peca` | `telas/estudio.ts` | R5-19 |
| Página | `R5-Pagina-conteudo`, `-aparencia`, `-numeros`, `-endereco` | `telas/pagina.ts`, `telas/escolha-tema.ts` | R5-20 |
| Ajustes e Seu perfil | `R5-Ajustes` | `telas/ajustes.ts`, `telas/conta.ts`, `telas/marca.ts` | R5-21 |
| Equipe, WhatsApp, Instagram e Canva, Avisos, Funil e abordagens, Horário, Privacidade | `R5-Ajustes-<seção>` | `telas/negociador-ajustes.ts`, `conexoes.ts`, `regras-prontas.ts`, `funil-ajustes.ts`, `playbook.ts`, `conta.ts`, `ajustes.ts` | R5-21 |
| Agentes e um agente | `R5-Ajustes-agentes`, `R5-Ajustes-agente` | `telas/agentes.ts`, `agentes-conectar.ts`, `atendente-ajustes.ts` | R5-22 |
| Negociador | `R5-Ajustes-negociador` | `telas/negociador-ajustes.ts` | R5-22 |
| Assistente | `R5-Assistente` | `telas/assistente.ts`, `moldura.ts`, `index.ts` | R5-04 |
| Buscar | `R5-Buscar` | `atalhos.ts`, `telas/buscar.ts` (novo) | R5-04 |
| Criar, Nova tarefa, Nova visita | `R5-Criar`, `R5-Nova-tarefa`, `R5-Nova-visita` | `criar.ts`, `atalhos.ts` | R5-03 e R5-04 |
| Conversas (futuro) | `R5-Conversas` | `telas/conversas.ts` | nenhuma nesta rodada |

Não mudam e não têm referência R5: Corretores, Empreendimentos (congelado), o formulário do mandato e todas as
páginas públicas (seguem as referências R4).

---

## 7. Decisões

Entram na spec (`specs/portal_corretor.md`) como D-159 a D-173. Foram tomadas com base nas oito recomendações que o
dono aceitou em 23/12/2026 ("tudo o que você recomendou eu aceito") e na ordem de decidir as dúvidas sem perguntar.
O dono pode vetar qualquer uma ao aprovar este documento.

| Nº | Decisão | Por quê |
|---|---|---|
| D-159 | A rodada 5 passa a ser a referência visual das telas autenticadas. As referências R4 dessas telas ficam marcadas "substituída pela R5" (nada é apagado). As R4 das páginas públicas continuam valendo | Um destino só para quem implementa |
| D-160 | ~~O app tem tema próprio, pelo recurso "tema de app"~~ **Revogada pela D-173** no mesmo dia | — |
| D-161 | Buscar, Assistente e Criar ficam no cabeçalho de toda página. O Assistente e o Buscar abrem em janela | O cabeçalho fica igual em todas as telas e a tela não é empurrada |
| D-162 | O Início tem três abas (Hoje, Tarefas e agenda, Conversão). Em Hoje: três números, a lista "Para você" (decisões dos agentes e fila do dia juntas), a agenda de hoje e "Seus agentes hoje". A Dica do Assistente sai. **Responde a issue #429** | O corretor precisa de uma lista só para começar o dia |
| D-163 | Listas em tabela de até cinco colunas, com uma fileira de filtros. A ficha (cliente, imóvel, negócio) abre como página com Voltar. O Funil deixa as três colunas | Mais espaço para a lista e para a ficha; uma moldura só |
| D-164 | Fichas e seções longas viram abas: cliente (6), imóvel (4), Página (4), agente (3 ou 4), Negociador (4), Funil e abordagens (3) | Acaba a rolagem de treze blocos |
| D-165 | O Criar tem seis opções: entra "Nova tarefa" e "Novo post" passa a "Nova peça" | Tarefa não tinha porta; "peça" é o nome usado no Estúdio |
| D-166 | N1: a ficha do cliente mostra os imóveis que combinam com o que ele procura, pela regra que já existe | Completa o casamento que hoje só aparece do lado do imóvel |
| D-167 | N2: a Página › Números ganha o mapa de horários das visitas. É a única exceção ao item "mapa de calor" da lista "Fora" do Estado da Arte | O dado já é gravado e responde "quando publicar" |
| D-168 | N3: tarefa rápida, criada com Enter, para hoje às 18h (ou amanhã às 9h, depois das 18h) | Anotar um lembrete sem formulário |
| D-169 | N4: o Novo imóvel aceita o link de um anúncio e a IA preenche os campos, sem gravar e sem copiar fotos | Já previsto no Estado da Arte; reaproveita o ditado |
| D-170 | O Novo imóvel mostra duas opções de quem vê: "Todos" e "Só você". "Só por link" volta quando houver o campo no banco, em issue própria | Hoje as duas opções gravam o mesmo; mostrar três engana |
| D-171 | Ajustes tem o menu em quatro grupos (Você, Agentes, Conexões, Regras), com o estado ao lado de cada item. Sai o cartão "Situação" | O estado fica onde a pessoa já está olhando |
| D-172 | O que a plataforma não tem vira pendência visual (V-01 em diante), com o substituto mais próximo e, quando fizer sentido, um pedido ao shell. Nunca CSS próprio na área autenticada | Mantém o app dentro do contrato |
| D-173 | **Sem tema próprio.** A área autenticada usa só os tokens, o esquema (claro ou escuro) e os temas que a plataforma entrega, escolhidos por cada pessoa ou pela instância. Nenhuma cor literal, nenhuma fonte empacotada, nenhum `"tema"` no manifesto. A única identidade autoral em cor é a das páginas públicas (modelo Miami) | Decisão do dono ao aprovar as telas (23/12/2026): "todo o resto é seguindo estritamente o contrato de UI". Revoga a D-160 |

---

## 8. Inconsistências encontradas e como ficam

| # | Inconsistência | Como fica |
|---|---|---|
| 1 | O Estado da Arte diz que "a área autenticada segue o visual da plataforma" (§ 5), e em 14/12/2026 o dono reverteu a identidade Miami do app (PRs #353 e #354). A primeira versão deste plano propunha um tema próprio do app | Resolvido pela D-173: o app **não tem** tema próprio. A frase do Estado da Arte fica como está |
| 2 | Claro ou escuro é escolha de cada pessoa na plataforma; a referência usada pelo dono é escura | As telas usam só tokens e ficam certas nos dois esquemas e nos temas da plataforma. As referências R5 são no `urbiverso` escuro, e a cor delas não é normativa |
| 3 | "Mapa de calor" está em "Fora" no Estado da Arte | Exceção só para o mapa de horários da Página (D-167), no PR do Estado da Arte |
| 4 | O Estado da Arte põe quatro taxas e a Dica do Assistente no Início | As taxas vão para a aba Conversão ("a um toque", como o próprio texto diz) e a Dica sai (D-162) |
| 5 | "Só por link" e "Só você" gravam o mesmo no Novo imóvel | Duas opções na tela (D-170); a terceira pede coluna nova |
| 6 | A referência tem barra lateral fixa; o menu do app é da plataforma | O menu continua no nome do app, com os seis itens |
| 7 | A rodada 4 deixou "Mínimo aceito" e "Alvo" à vista no cartão do mandato (pendência do PR #435) | Começam escondidos, com "mostrar" (seção 5.5) |
| 8 | A regra das páginas públicas (`.claude/rules/paginas-publicas.md`, item 4) ainda lista Seleção e Portal como "ainda claras" | Não é desta rodada; segue como pendência da I9 para o dono |
| 9 | O teste de moldura usa as larguras `REFERENCIAS_R4`, uma por tela | Passam a ser quatro formas (G7); o teste muda junto, na issue R5-03 |
| 10 | O script de conferência visual (`scripts/conferencia-visual/capturar.mjs`) lista as telas pelos nomes antigos (P01…) | Ganha a lista das telas R5, na issue R5-03 |

---

## 9. Pendências visuais

O que a plataforma não tem, e o que o desenho usa no lugar. Nenhuma se resolve com CSS próprio. As que fazem falta
de verdade viram pedido em `specs/pedidos_ao_shell.md`.

| Nº | Falta | Substituto no desenho | Pedido ao shell? |
|---|---|---|---|
| V-01 | Gaveta lateral que escurece a tela | `urbi-janela` (flutuante) e `urbi-modal` | Não |
| V-02 | Barra de passos com nome | Cartões numerados ("1 · Fotos") e a lista "Para publicar" | Não |
| V-03 | Galeria de fotos com miniatura, capa e arrastar para reordenar | Lista de arquivos com "Subir", "Descer" e "Usar como capa" (como hoje) | Sim: miniatura e galeria |
| V-04 | Campo de dinheiro com "R$" e separador de milhar | `urbi-input-numero` com "(R$)" no rótulo | Sim |
| V-05 | Variação ao lado do número ("+12%") | A contagem vai no rótulo do número | Não |
| V-06 | Linha do tempo com trilho | `urbi-lista` agrupada por dia | Não |
| V-07 | Funil em forma de funil | Tabela de seis passos | Não |
| V-08 | Cartão com foto de capa e miniatura de imóvel em lista | `urbi-avatar` com ícone (ou com a foto, como o cartão de imóvel já faz pela exceção D-65) | Sim: junto com a V-03 |
| V-09 | Grupo de atalhos de múltipla escolha | Vários `urbi-badge interativo` | Não |
| V-10 | Tela de carregamento em "esqueleto" | `urbi-loading` | Não |
| V-11 | Texto no canto do título do cartão (o slot `acoes` só comporta ícone) | "Ver tudo" no rodapé do cartão | Não |
| V-12 | Duas colunas com a esquerda larga (o `urbi-2x1` só tem a esquerda estreita) | `urbi-3-colunas` com o centro vazio, como o app já faz desde a rodada 4 | Já é o pedido 45 |

(As pendências que apareceram ao desenhar cada grupo de telas estão no fim de `specs/telas/rodada5/README.md`.)

---

## 10. Documentos que mudam

| Documento | O que muda | Quem muda |
|---|---|---|
| `specs/plano_rodada5.md` | Este plano | Este PR |
| `specs/telas/rodada5/` | Regras, roteiro, fontes do mockup, script de montagem, mapa das telas | Este PR |
| `specs/layout/` | Somam as referências `R5-*` (imagem e medidas); o README ganha a seção da versão 4. Nada é apagado | Este PR |
| `specs/portal_corretor.md` | Entram D-159 a D-173 | Este PR |
| `specs/plano_de_implementacao.md` | Entra a fase 1.9 (rodada 5), as pendências e a linha no registro de sessões | Este PR |
| `specs/fluxo_de_negocio.md` | Nota no § 8 e a lista das quatro novidades | Este PR |
| `CLAUDE.md` | A linha da rodada 5 no mapa do repositório e na ordem de autoridade | Este PR |
| `.claude/estado-da-arte/estado-da-arte.md` | Ver abaixo | **PR separado, que só o dono mergeia** |
| `specs/pedidos_ao_shell.md` | Miniatura e galeria (V-03, V-08) e campo de dinheiro (V-04) | Na issue R5-30 |
| `apps/portal_corretor/docs/` | Cada tela, no PR que a implementa (e `pnpm ajuda`) | As issues de tela |

**O que o PR do Estado da Arte propõe** (texto atual → texto proposto). São onze trocas (as seis primeiras do plano
original e mais cinco que a conferência de 23/12/2026 achou); a frase "a área autenticada segue o visual da
plataforma" **não muda** (D-173):

1. § 5.1, Início: sai "Dica do Assistente"; "quatro taxas com a contagem" passa a "três números do dia; as quatro
   taxas com a contagem ficam na aba Conversão"; entra "abas Hoje, Tarefas e agenda e Conversão" e "tarefa rápida".
2. § 5, ficha do cliente: entra "imóveis que combinam com o que o cliente procura".
3. § 5, Página: entra "mapa de horários das visitas".
4. § 12, "Fora": "mapa de calor" passa a "mapa de calor (menos o mapa de horários da Página)".
5. § 12, M4: marca "imóvel por link" como parte do item; M9: "Resultados no Início" passa a "Resultados na aba Conversão do Início".
6. § 4, "Presente em toda tela": "Assistente" passa a "Assistente e Buscar em janela, em qualquer tela".
7. § 4, "Presente em toda tela": "duas colunas, a principal e a lateral" passa a "duas colunas em quatro formas;
   tabelas e o Funil na largura inteira".
8. § 5.1, Início: "Fila do dia… Para você…" passa a "lista única Para você, que junta as decisões dos agentes e a
   fila do dia"; "vendido, comissão fechada e comissão prevista" passa a "comissão prevista em Hoje; vendido,
   fechada e prevista na aba Conversão".
9. § 9: "Quatro taxas no Início" passa a "Quatro taxas na aba Conversão do Início".
10. § 5.3: "visibilidade (privado, oculto, público)" passa a "quem vê: todos ou só você ('só por link' volta quando
    houver o campo no banco)" (D-170).
11. § 5.6, Ajustes: a lista passa aos quatro grupos da D-171 (Você · Agentes · Conexões · Regras).

O que o Estado da Arte pede e a rodada 5 **não** entrega (continua como destino, sem troca de texto): "Primeiros
passos dispensável" (não há onde guardar a dispensa); a barra de cinco etapas na ficha (a etapa segue como texto e
"Mudar etapa", como hoje); a trilha completa dos agentes na ficha do cliente (bloco B8 da frente de fluxo).

---

## 11. Plano de implementação e issues

### 11.1 Regras de toda sessão que implementa

1. Ler o `CLAUDE.md`, o `KIT.md`, a seção deste plano citada na issue, o `REGRAS.md`, a ficha da tela no
   `ROTEIRO.md` e abrir a imagem e as medidas da referência.
2. Trabalhar numa branch a partir de `origin/main`. Um PR por issue, com `Closes #<issue>`.
3. **Mudar só a tela.** Rota, tabela e regra ficam como estão, a não ser que a issue diga o contrário.
4. Reaproveitar o que a tela já tem (chamadas, estados, textos de erro). A rodada reorganiza; não reescreve.
5. Só primitivos `urbi-*` e tokens da plataforma. **Nenhuma cor literal** (`#…`, `rgb()`, `hsl()`, nome de cor),
   nenhum `style=`, nenhum tema do app (D-173). Faltou algo: pendência visual no PR, nunca CSS.
6. Testes: os que existem continuam passando; cada tela ganha (ou atualiza) o teste de estrutura no Chromium com
   estas conferências: nenhum `style=`; uma fileira de filtros; no máximo quatro cartões na coluna principal e três na lateral; o cabeçalho com
   Buscar, Assistente e Criar; os títulos dos cartões iguais aos do roteiro.
7. Doc: atualizar `apps/portal_corretor/docs/` e rodar `pnpm ajuda`.
8. Conferência visual (seção 6 de `specs/layout/README.md`) contra a referência `R5-*`, no computador e no celular,
   e uma captura no esquema claro (`--esquema claro`). A cor da referência não é normativa: confere-se a estrutura
   e as medidas. As imagens vão no PR.
9. Rodar a `revisar-pr-apps` no PR. **Merge só com ordem do dono.**
10. Registrar pendências no plano de implementação e deixar o comentário `Continuação:` na issue.

**Arquivos de colisão** (dois PRs abertos não mexem neles ao mesmo tempo): `manifesto.json`,
`comum/ajuda-gerada.ts`, `frontend/index.ts`, `frontend/moldura.ts`, `frontend/visual.ts`, `frontend/criar.ts` e
`specs/plano_de_implementacao.md`.

**O que nenhuma issue faz:** mudar `schema.json`, criar migração, subir o SDK, subir `versao` ou fazer release.
A `versao` e a release ficam para a ordem do dono, no fim.

### 11.2 As issues

Tamanho: **P** (uma sessão curta), **M** (uma sessão), **G** (uma sessão longa ou duas). "Modelo simples" diz se
uma sessão com modelo mais barato dá conta, seguindo o roteiro.

**Fase 0 — base (em sequência)**

| Issue | Faz | Depende | Tamanho | Modelo simples | Aceite |
|---|---|---|---|---|---|
| **R5-00** Documentos da rodada 5 | Este PR: plano, regras, roteiro, mockup, referências, decisões | — | — | — | O dono aprova as referências R5 e mergeia |
| **R5-01** (#445) Estado da Arte | O PR separado da seção 10 | R5-00 | P | sim | O dono mergeia |
| **R5-02** (#446) Cores só da plataforma: trava e conferência (G1) | Teste que falha com cor literal, `style=` com cor ou `"tema"` no manifesto; opções `--tema` e `--esquema` no script de conferência visual | R5-00 | P | sim | O teste passa na `main` e falha com uma cor literal de propósito; nenhuma tela alterada |
| **R5-03** (#447) Moldura e cabeçalho (G2, G7, G9) | O cabeçalho igual, as quatro formas de coluna, as seis opções do Criar, a lista de telas R5 no script de conferência visual | R5-00 | G | não | As telas de hoje continuam funcionando, agora com o cabeçalho novo; o teste de moldura passa com as quatro formas |
| **R5-04** (#448) Janelas (G3, G4, N3 em parte) | Assistente em `urbi-janela`, Buscar com resultados, Nova tarefa e Nova visita em janela | R5-03 | M | não | Abrir o Assistente não muda a tela; `R5-Assistente`, `R5-Buscar`, `R5-Nova-tarefa`, `R5-Nova-visita` |
| **R5-05** (#449) Filtros e estados comuns (G5, G8) | A peça `filtros`, o botão "Filtros" com formulário, as três funções de estado | R5-03 | P | sim | `R5-Estado-*`; nenhuma tela ainda muda de filtro (as telas adotam nas issues delas) |

**Fase 1 — fluxo (rotas; pode andar junto com a fase 0)**

| Issue | Faz | Depende | Tamanho | Modelo simples | Aceite |
|---|---|---|---|---|---|
| **R5-N1** (#450) Rota "imóveis que combinam" | Seção 5.1 | — | P | sim | Testes de isolamento, perfil em branco e teto |
| **R5-N2** (#451) Rota "números da Página por período" | Seção 5.2 | — | P | sim | Testes de fuso, teto, período vazio e os números de 30 dias iguais aos de `GET /pagina` |
| **R5-N4** (#452) Ler o link do anúncio | Seção 5.4 | — | M | **não** (segurança) | Todos os testes de segurança da seção 5.4; IA simulada; revisão com atenção ao acesso a endereços internos |
| **R5-F1** (#453) Leituras pequenas | Último contato em `GET /contatos`, a hora na trilha de `GET /para-voce`, o prazo no quadro do Funil e na lista de negociações (seção 5.5) | — | P | sim | Testes das quatro rotas |

**Fase 2 — telas (cada uma depende de R5-03 e R5-05; quatro trilhas em paralelo)**

| Trilha | Issue | Faz | Depende também de | Tamanho | Modelo simples |
|---|---|---|---|---|---|
| A | **R5-10** (#454) Início · Hoje e primeiro uso | Roteiro 1.1 e 1.2; a tarefa rápida no Início. Fecha a #429 | R5-04 | M | sim |
| A | **R5-11** (#455) Início · Tarefas e agenda e Conversão | Roteiro 1.3 e 1.4; os redirecionamentos | R5-10 | M | sim |
| A | **R5-12** (#456) Para você | Roteiro 2: cabeçalho novo e a hora na trilha | R5-F1 | P | sim |
| B | **R5-13** (#457) Clientes: Lista, Funil e Negociações | Roteiro 3.1 a 3.3; a ficha como página; sai `centroSolto` | R5-F1 | G | não |
| B | **R5-14** (#458) Ficha do cliente | Roteiro 3.4: faixa de resumo, seis abas, lateral, N1 e N3 na ficha | R5-13, R5-N1 | G | não |
| B | **R5-15** (#459) Novo cliente e Importar | Roteiro 3.5 e 3.6 | R5-13 | P | sim |
| B | **R5-16** (#460) Negócio | Roteiro 3.7; o "Mínimo aceito" escondido e o "Editar" do mandato | R5-13 | M | **não** (sigilo) |
| C | **R5-17** (#461) Imóveis e ficha do imóvel | Roteiro 4.1 e 4.2 | — | G | não |
| C | **R5-18** (#462) Novo imóvel | Roteiro 4.3; o cartão do link | R5-17, R5-N4 | M | sim |
| C | **R5-19** (#463) Estúdio e Nova peça | Roteiro 5 | — | M | sim |
| D | **R5-20** (#464) Página | Roteiro 6; o mapa de horários; os modelos sem CSS próprio | R5-N2 | M | sim |
| D | **R5-21** (#465) Ajustes | Roteiro 7.1 e 7.3 (menos o Negociador) | — | M | sim |
| D | **R5-22** (#466) Agentes e Negociador | Roteiro 7.2 e a linha do Negociador em 7.3 | R5-21 | M | não |

**Fase 3 — fechamento**

| Issue | Faz | Depende | Tamanho |
|---|---|---|---|
| **R5-30** (#467) Limpeza e conferência geral | G10; tirar de `moldura.ts` o que ficou sem uso; os pedidos ao shell das pendências visuais; a ajuda; a conferência visual de todas as telas na instância; marcar as R4 autenticadas como substituídas no README do layout | todas | M |

São 23 issues e uma guarda-chuva ("Arco: rodada 5 da interface", **#468**), que traz esta tabela como lista de conferência. Foram criadas em 23/12/2026; a R5-00 é o PR #444.

### 11.3 Ordem

1. O dono lê, aprova as referências e mergeia R5-00. Uma sessão abre o PR da R5-01 e o dono mergeia (ou não).
2. R5-02 (pequena: a trava de cor e as opções do script) e depois R5-03, em sequência, porque as duas mexem no script
   de conferência visual. Em paralelo, as quatro rotas da fase 1.
3. R5-04 e R5-05.
4. As quatro trilhas de tela ao mesmo tempo, uma issue de cada vez dentro da trilha. O arquivo `comum/ajuda-gerada.ts`
   é regenerado por quem mergeia por último (trazer a `main` antes da revisão).
5. R5-30, a conferência com o dono na instância e, por ordem dele, a release.

Com quatro trilhas, são cerca de sete rodadas de sessões entre a aprovação e o fechamento.

### 11.4 O texto de cada issue

Toda issue segue este molde (a coordenadora ou a sessão que criar as issues preenche a partir das tabelas acima):

```
Título: R5-14 — Ficha do cliente: faixa de resumo, seis abas e lateral

## O que fazer
<a linha "Faz" da tabela 11.2>

## Leia antes
- specs/plano_rodada5.md § <seções> e § 11.1 (regras de toda sessão)
- specs/telas/rodada5/REGRAS.md
- specs/telas/rodada5/ROTEIRO.md § <ficha>
- specs/layout/png/R5-<tela>*.png e specs/layout/R5-<tela>*.layout.json
- specs/telas/rodada5/telas/<arquivo>.js (composição de exemplo)

## Arquivos
<a coluna "Arquivo do app" da tabela da seção 6>

## Não fazer
Não mudar schema, migração, SDK, versao nem rota (salvo o que a issue diz). Não escrever CSS.

## Aceite
- <os itens "Aceite" da ficha do roteiro>
- teste de estrutura no Chromium (plano § 11.1, item 6)
- conferência visual contra a referência, computador e celular, e uma captura no claro
- docs e `pnpm ajuda`

Depende de: #<issues>. Item do Estado da Arte: § 5.
```

---

## 12. Riscos

| Risco | O que pode acontecer | Como o plano trata |
|---|---|---|
| Uma tela ficar ruim num tema da plataforma que ninguém olhou (sépia, cyberpunk, filhos ou um tema da instância) | Texto com pouco contraste ou selo ilegível naquele tema | As telas só usam primitivos e papéis; a R5-02 dá o script para capturar em qualquer tema, cada PR de tela confere escuro e claro, e a R5-30 confere uma tela de cada grupo nos outros três |
| A ficha como página tirar o costume de ver lista e ficha juntas | Mais um clique para trocar de cliente | Voltar preserva a busca e os filtros (já estão na URL); o Funil e a busca continuam abrindo a ficha direto |
| Abas esconderem informação | O corretor não acha o que estava à vista | A aba com conteúdo novo leva a contagem no rótulo; "Visão geral" resume as outras |
| N4 ser usado para alcançar endereço interno | Falha de segurança | Conferência do endereço obrigatória, com testes próprios; a issue não vai para modelo simples |
| Portais bloquearem a leitura do anúncio | O link não preenche | A tela oferece colar o texto no "Ditar o resto" |
| Poucas visitas na Página | Mapa de horários vazio ou enganoso | Com menos de trinta visitas, a frase diz que ainda não há padrão |
| Muitos PRs pequenos nos mesmos arquivos | Conflito e retrabalho | Arquivos de colisão em sequência; quatro trilhas que não se cruzam |
| Sessão com modelo simples sair do desenho | Tela diferente da referência | Regras curtas, roteiro por tela, teste de estrutura e conferência visual em todo PR; as issues delicadas estão marcadas |
| Implementar antes de o dono aprovar as referências | Quebra a regra do repositório | R5-00 é a primeira issue e nada começa antes dela |
| A `main` andar enquanto a rodada espera (a 0.1.90 entrou em 23/12/2026, com o SDK 131) | Conflito em arquivos de colisão, como o manifesto e o plano | Cada issue parte da `main` do dia; nenhuma issue da rodada mexe no manifesto nem sobe `versao` |

---

## 13. O que o dono precisa fazer

| | O quê | Situação |
|---|---|---|
| 1 | Olhar as telas (`specs/telas/rodada5/README.md`) | **Feito:** aprovadas na conversa de 23/12/2026 |
| 2 | Mandar criar as issues | **Feito:** guarda-chuva #468 e #445 a #467 |
| 3 | Mergear o PR de documentos (#444) | **Feito:** ordem do dono em 23/12/2026. As referências R5 valem e as issues podem começar |
| 4 | Mandar abrir o PR do Estado da Arte (#445; as onze trocas estão na seção 10) e mergear ou recusar | Falta. Não trava as outras issues |
| 5 | Dizer quando as sessões de implementação começam | Falta |

Nada disso tem prazo. Cada tela continua como está (rodada 4) até a issue dela entrar na `main`.

### 13.1 Como continuar em outra sessão

Cada passo abaixo é uma sessão nova. O texto entre aspas pode ser colado como está; a sessão lê a issue e segue.

| Passo | Quando | O que dizer à sessão |
|---|---|---|
| 1. Entrar com os documentos | Feito em 23/12/2026 | PR #444 na `main` |
| 2. Estado da Arte | Depois do passo 1 | "Implemente a issue #445." O dono mergeia ou recusa o PR que ela abrir |
| 3. Base | Depois do passo 1 | "Implemente a issue #446." Depois #447, e então #448 e #449 |
| 3, em paralelo | Depois do passo 1 | As quatro rotas, cada uma numa sessão: #450, #451, #452 (modelo forte) e #453 |
| 4. Telas | Depois do passo 3 | Quatro trilhas ao mesmo tempo, uma issue de cada vez na trilha: A #454 → #455 → #456 · B #457 → #458 → #459 → #460 · C #461 → #462 → #463 · D #464 → #465 → #466 |
| 3 e 4, em lote | Opcional, no lugar dos passos 3 e 4 | "Use a skill orquestrar na issue #468, seguindo a ordem de `specs/plano_rodada5.md` § 11.3." |
| 5. Fechar | Depois da última tela | "Implemente a issue #467." Depois, a conferência na instância e, por ordem do dono, a release |

A frase de cada sessão é sempre a mesma: **"Implemente a issue #N da rodada 5. Leia antes `specs/plano_rodada5.md` §
11.1 e o que a issue manda ler."** Cada issue já traz no corpo a ficha da tela e os links das referências.

Regras que valem em todos os passos: merge, release e `versao` só com ordem do dono; cada PR de tela traz a
conferência visual contra a referência `R5-*` (`specs/layout/README.md` § 8.4); a fase 0 vem antes de qualquer tela,
e as quatro rotas da fase 1 podem andar em paralelo com ela.

---

## 14. Como este plano foi conferido

- As 36 telas do código foram lidas uma a uma (blocos, botões, rotas, estados, celular, CSS).
- A documentação dos componentes foi comparada entre o SDK 118 (instalado na época do levantamento) e o 131 (o de hoje, desde a 0.1.90): os componentes são os mesmos.
- As quatro novidades foram conferidas no código: a regra `combina` (`comum/imoveis.ts`), a rota de tarefas
  (`POST /atividades`, `backend/crm.ts`), o ditado (`POST /imoveis/ia`, `backend/imoveis.ts`), os sinais da Página
  (`sinais_pagina` em `schema.json`) e o fuso (`comum/fuso.ts`).
- Todas as telas do mockup foram montadas com os componentes reais na homologação, no computador (1440 px) e no
  celular (390 px), no tema padrão da plataforma (`urbiverso`, escuro); as medidas de cada uma estão nos `.layout.json`.
- Conferência de conjunto (23/12/2026): todas as telas foram olhadas no computador e no celular, no escuro, e uma de cada
  grupo no claro (`specs/telas/rodada5/claro-computador.png` e `claro-celular.png`). Os desvios entre os
  desenhos e o roteiro foram decididos um a um; a tabela está em `specs/telas/rodada5/README.md` ("Desvios do
  roteiro: decididos"). Três deles foram conferidos no código para o desenho não prometer o que o app não faz: as
  regras de aviso (`comum/automacao.ts`, cinco), o lembrete de visita (um campo só, `lembrete_visita_horas`) e os
  campos do Novo imóvel (`telas/novo-imovel.ts`).
- Nada foi gravado na instância e nenhum arquivo de `apps/` foi alterado.
- **Conferência do fluxo e do Estado da Arte contra as telas (23/12/2026, pedida pelo dono ao aprovar as telas):**
  ver § 15.

---

## 15. O fluxo de negócio bate com as telas? (conferência de 23/12/2026)

**Resposta curta:** a estrutura das telas bate com o fluxo de negócio, com o app de hoje e com o Estado da Arte. O
roteiro, do jeito que estava, **não** batia em tudo: ele deixava funções de hoje sem lugar e alguns exemplos do
mockup prometiam o que o código não faz. Tudo o que foi achado está corrigido no mockup, no roteiro e no texto das
issues antes de as issues serem criadas. Nenhuma correção mudou a estrutura que o dono aprovou.

**Como foi feito.** Quatro leituras independentes, cada uma comparando o roteiro e os fontes do mockup com uma
fonte diferente: (1) o Estado da Arte; (2) `specs/fluxo_de_negocio.md` e as regras no código; (3) e (4) cada tela do
app de hoje, função por função (cerca de 185 funções de tela, 37 endereços e as teclas de atalho). Cada achado foi
conferido no código antes de virar correção.

**O que foi achado, por tipo**

| Tipo | Quantos | Exemplos | Como ficou |
|---|---|---|---|
| Regra de negócio que o desenho mudava sem querer | 3 | "Aceitar e enviar" no Negócio (o aceite sempre passa pelo proprietário); "sem autorização de venda: aviso, nunca bloqueio" (hoje bloqueia publicar e aprovar peça); o agente "confirmando" visita | Tela e roteiro corrigidos; a regra de hoje vale (roteiro § 12.3) |
| Função de hoje sem lugar no roteiro | cerca de 30 | Novo negócio e Editar valores; a decisão do proprietário; Pedir sugestão e "Fazer agora"; Combinar próximo passo; retorno da visita; Revogar seleção; cartão Conta; "Copiar a descrição" da arte; quem conduz as negociações novas | Cada uma ganhou lugar na ficha da tela (quase sempre um menu); regra geral no roteiro § 12.1 |
| O mockup mostrava o que nenhuma rota devolve | cerca de 20 | chave e limite do Mensageiro; Desfazer de ligação marcada; "Pedido em…, pelo portal" nos documentos; números de 90 dias no imóvel; período e origem nos números da Página; três frases em "O que melhorar" | Exemplo trocado pelo que a rota devolve; onde valia a pena, a leitura entrou numa issue de fluxo (N2 e F1); regra geral no roteiro § 12.2 |
| Endereço de hoje sem destino | 14 | a volta do Instagram em `/ajustes/conexoes`; `/desempenho`; `?secao=` da ficha | Tabela no roteiro § 12.4; a R5-03 implementa |
| Texto do Estado da Arte que a rodada muda e não estava na lista | 5 | colunas; lista única do Início; visibilidade do imóvel | § 10 (onze trocas no lugar de seis) |

**O que mudou no fluxo por causa disso** (continua sem mudança no banco e sem regra nova):

- **N2** cresceu: de "horários das visitas" para "números da Página por período" (os três números, o mapa e as
  visitas por fonte numa leitura só).
- **R5-F1** (#453) ganhou duas leituras pequenas: o prazo do próximo passo no quadro do Funil e a validade da proposta na
  lista de negociações.
- A ficha do cliente passa a usar as rotas de **documentos do negócio**, que já existiam sem tela.
- Tudo o mais foi resolvido mudando o desenho para o que o código já faz.

**O que ficou de fora, de propósito:** a trilha completa dos agentes na ficha do cliente (precisa ler `acoes_agente`
por cliente, que é do bloco B8 da frente de fluxo); Desfazer para os verbos que o código ainda não desfaz; "Primeiros
passos" dispensável; contatos por fonte nos números da Página; a barra de cinco etapas na ficha.

**Limite desta conferência.** Ela leu código e documentos; não rodou o app com dados reais. Por isso as regras do
roteiro § 12.1 e § 12.2 valem em toda issue: a sessão que implementa confere de novo a tela de hoje antes de mexer,
e o que achar a mais entra no menu mais próximo e é listado no PR.

