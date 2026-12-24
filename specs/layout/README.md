# Contrato de layout das telas — Portal do Corretor (Padrão B) · versão 2

**Versão 2 (moldura do shell).** As referências foram regeneradas para a moldura real da app dentro do shell do UrbiVerso e para os tamanhos dos primitivos da plataforma, conforme as decisões da etapa 3 (`specs/decisoes_etapa3.md`). Elas substituem a versão 1 inteira. Esta pasta complementa `specs/portal_corretor.md` (seção 11: comportamento, comandos, rotas, eventos) e `specs/telas_padrao_b.md` (componentes e wireframes).

## 1. O que é obrigatório

| Aspecto | Status | Como aplicar |
|---|---|---|
| Estrutura: colunas, ordem e presença de cada elemento, o que fica em cada coluna | **Normativo** | Igual ao PNG e ao JSON de cada tela |
| Larguras, alturas, espaçamentos, raios, tamanhos e pesos de fonte | **Normativo**, tolerância de ±4 px | Valores da seção 3 e do JSON. Se um primitivo `urbi-*` impuser outro valor, usar o primitivo e registrar no PR |
| Cores | **Por papel** | Token do tema (seção 4); nunca o hex do mockup |
| Fonte | **Por papel** | Fonte do tema, com a escala de tamanhos e pesos (peso máximo 700) |
| Textos de rótulos e botões | **Normativo** | Iguais aos do mockup, salvo correção registrada na spec |
| Dados (nomes, valores, imóveis) | Exemplo | Semente de demonstração (`telas_padrao_b.md`, seção 5) |

Ordem de autoridade: SDK instalado > spec seção 11 (comportamento) > **este contrato (forma)** > mockups HTML.

## 2. Arquivos

| Tela | Título | Área (px) | Imagem | Medidas | Mockup |
|---|---|---|---|---|---|
| P01-Hoje | Hoje — substituída por `P01-Hoje-resultados` (MVP v2) | 1289 × 870 | `png/P01-Hoje.png` | `P01-Hoje.layout.json` | `../telas/P01-Hoje.html` |
| P02-Conversas | Conversas | 1289 × 1285 | `png/P02-Conversas.png` | `P02-Conversas.layout.json` | `../telas/P02-Conversas.html` |
| P03-Funil | Clientes · Funil — substituída por `P03-Funil-comissao` (MVP v2) | 1289 × 870 | `png/P03-Funil.png` | `P03-Funil.layout.json` | `../telas/P03-Funil.html` |
| P04-Cliente | Clientes · Lista e ficha — substituída por `P04-Cliente-estados`, `P04-Cliente-negocio-edicao` e `P04-Cliente-conversa` (MVP v2) | 1289 × 870 | `png/P04-Cliente.png` | `P04-Cliente.layout.json` | `../telas/P04-Cliente.html` |
| P05-Assistente | Assistente aberto | 1289 × 870 | `png/P05-Assistente.png` | `P05-Assistente.layout.json` | `../telas/P05-Assistente.html` |
| P06-Imoveis | Imóveis · Carteira e ficha — substituída por `P06-Imoveis-sem-empreendimentos` (MVP v2) | 1289 × 870 | `png/P06-Imoveis.png` | `P06-Imoveis.layout.json` | `../telas/P06-Imoveis.html` |
| P07-Novo-imovel | Imóveis · Novo imóvel | 1289 × 870 | `png/P07-Novo-imovel.png` | `P07-Novo-imovel.layout.json` | `../telas/P07-Novo-imovel.html` |
| P08-Estudio | Estúdio | 1289 × 870 | `png/P08-Estudio.png` | `P08-Estudio.layout.json` | `../telas/P08-Estudio.html` |
| P09-Pagina | Página · substituída por P09b a partir de 0.1.68 (MVP v2; o arquivo antigo fica como histórico) | 1289 × 870 | `png/P09-Pagina.png` | `P09-Pagina.layout.json` | `../telas/P09-Pagina.html` |
| P10-Numeros | Números | 1289 × 870 | `png/P10-Numeros.png` | `P10-Numeros.layout.json` | `../telas/P10-Numeros.html` |
| P11-Mensageiro | Ajustes · Mensageiro | 1289 × 1045 | `png/P11-Mensageiro.png` | `P11-Mensageiro.layout.json` | `../telas/P11-Mensageiro.html` |
| P12-Conexoes | Ajustes · Conexões | 1289 × 870 | `png/P12-Conexoes.png` | `P12-Conexoes.layout.json` | `../telas/P12-Conexoes.html` |
| P13-Conta | Ajustes · Conta, marca e plano | 1289 × 870 | `png/P13-Conta.png` | `P13-Conta.layout.json` | `../telas/P13-Conta.html` |
| P14-Importar | Clientes · Importar | 1289 × 870 | `png/P14-Importar.png` | `P14-Importar.layout.json` | `../telas/P14-Importar.html` |
| P15-Negociacoes | Clientes · Negociações | 1289 × 914 | `png/P15-Negociacoes.png` | `P15-Negociacoes.layout.json` | `../telas/P15-Negociacoes.html` |
| P16-Mandato | Mandato de negociação | 1289 × 1418 | `png/P16-Mandato.png` | `P16-Mandato.layout.json` | `../telas/P16-Mandato.html` |
| P17-Negociador | Ajustes · Negociador | 1289 × 1236 | `png/P17-Negociador.png` | `P17-Negociador.layout.json` | `../telas/P17-Negociador.html` |
| M1-Hoje | Celular · Hoje — substituída por `M1-Hoje-sem-conversas` (MVP v2) | 390 × 844 | `png/M1-Hoje.png` | `M1-Hoje.layout.json` | `../telas/M1-Hoje.html` |
| M2-Conversa | Celular · Conversa | 390 × 844 | `png/M2-Conversa.png` | `M2-Conversa.layout.json` | `../telas/M2-Conversa.html` |
| M3-Novo-imovel | Celular · Novo imóvel | 390 × 844 | `png/M3-Novo-imovel.png` | `M3-Novo-imovel.layout.json` | `../telas/M3-Novo-imovel.html` |
| M4-Portal | Cliente · Portal (conversa) | 390 × 844 | `png/M4-Portal.png` | `M4-Portal.layout.json` | `../telas/M4-Portal.html` |
| M5-Portal-imoveis | Cliente · Portal (imóveis) | 390 × 844 | `png/M5-Portal-imoveis.png` | `M5-Portal-imoveis.layout.json` | `../telas/M5-Portal-imoveis.html` |
| M6-Pagina-publica | Visitante · Minha Página · substituída por M6b–M6g e D1 a partir de 0.1.68 (MVP v2; o arquivo antigo fica como histórico) | 390 × 844 | `png/M6-Pagina-publica.png` | `M6-Pagina-publica.layout.json` | `../telas/M6-Pagina-publica.html` |
| M7-Proprietario | Proprietário · Portal (fase 3) | 390 × 844 | `png/M7-Proprietario.png` | `M7-Proprietario.layout.json` | `../telas/M7-Proprietario.html` |
| M8-Aprovar-negociacao | Celular · Aprovar negociação | 390 × 844 | `png/M8-Aprovar-negociacao.png` | `M8-Aprovar-negociacao.layout.json` | `../telas/M8-Aprovar-negociacao.html` |
| M6b-Pagina-publica-classico | Visitante · Minha Página · tema Clássico (MVP v2) | 390 × 3578 | `png/M6b-Pagina-publica-classico.png` | `M6b-Pagina-publica-classico.layout.json` | `../telas/M6b-Pagina-publica-classico.html` |
| M6c-Pagina-publica-moderno | Visitante · Minha Página · tema Moderno, sem CRECI (MVP v2) | 390 × 3418 | `png/M6c-Pagina-publica-moderno.png` | `M6c-Pagina-publica-moderno.layout.json` | `../telas/M6c-Pagina-publica-moderno.html` |
| M6d-Pagina-publica-minimalista | Visitante · Minha Página · tema Minimalista (MVP v2) | 390 × 4020 | `png/M6d-Pagina-publica-minimalista.png` | `M6d-Pagina-publica-minimalista.layout.json` | `../telas/M6d-Pagina-publica-minimalista.html` |
| M6e-Pagina-publica-vitrine | Visitante · Minha Página · tema Vitrine (MVP v2) | 390 × 2184 | `png/M6e-Pagina-publica-vitrine.png` | `M6e-Pagina-publica-vitrine.layout.json` | `../telas/M6e-Pagina-publica-vitrine.html` |
| M6f-Pagina-publica-busca-vazia | Visitante · Minha Página · busca sem resultado (MVP v2) | 390 × 844 | `png/M6f-Pagina-publica-busca-vazia.png` | `M6f-Pagina-publica-busca-vazia.layout.json` | `../telas/M6f-Pagina-publica-busca-vazia.html` |
| M6g-Pagina-publica-atendente | Visitante · Minha Página · Atendente do site, fechado e aberto (MVP v2) | 390 × 1712 | `png/M6g-Pagina-publica-atendente.png` | `M6g-Pagina-publica-atendente.layout.json` | `../telas/M6g-Pagina-publica-atendente.html` |
| D1-Pagina-publica-computador | Visitante · Minha Página · computador (MVP v2) | 1440 × 2337 | `png/D1-Pagina-publica-computador.png` | `D1-Pagina-publica-computador.layout.json` | `../telas/D1-Pagina-publica-computador.html` |
| P09b-Pagina | Página · Aparência e Últimos 30 dias (MVP v2) | 1289 × 910 | `png/P09b-Pagina.png` | `P09b-Pagina.layout.json` | `../telas/P09b-Pagina.html` |
| P01-Hoje-automatico | Hoje · tarefa automática na fila (MVP v2, #284) | 1289 × 1006 | `png/P01-Hoje-automatico.png` | `P01-Hoje-automatico.layout.json` | `../telas/P01-Hoje-automatico.html` |
| P01-Hoje-resultados | Hoje · Resultados (atual do computador) (MVP v2, #285) | 1289 × 1007 | `png/P01-Hoje-resultados.png` | `P01-Hoje-resultados.layout.json` | `../telas/P01-Hoje-resultados.html` |
| P01-Hoje-vazio | Hoje · conta nova (MVP v2, #283) | 1289 × 870 | `png/P01-Hoje-vazio.png` | `P01-Hoje-vazio.layout.json` | `../telas/P01-Hoje-vazio.html` |
| P03-Funil-5etapas | Clientes · Funil com 4 etapas abertas (MVP v2, #281) | 1289 × 870 | `png/P03-Funil-5etapas.png` | `P03-Funil-5etapas.layout.json` | `../telas/P03-Funil-5etapas.html` |
| P03-Funil-comissao | Clientes · Funil com comissão prevista (atual) (MVP v2, #282) | 1289 × 870 | `png/P03-Funil-comissao.png` | `P03-Funil-comissao.layout.json` | `../telas/P03-Funil-comissao.html` |
| P03-Funil-vazio | Clientes · Funil sem negócios (MVP v2, #283) | 1289 × 870 | `png/P03-Funil-vazio.png` | `P03-Funil-vazio.layout.json` | `../telas/P03-Funil-vazio.html` |
| P04-Cliente-estados | Clientes · Lista com estado do lead (MVP v2, #281) | 1289 × 870 | `png/P04-Cliente-estados.png` | `P04-Cliente-estados.layout.json` | `../telas/P04-Cliente-estados.html` |
| P04-Cliente-negocio-edicao | Clientes · Ficha, editar valores do negócio (MVP v2, #282) | 1289 × 870 | `png/P04-Cliente-negocio-edicao.png` | `P04-Cliente-negocio-edicao.layout.json` | `../telas/P04-Cliente-negocio-edicao.html` |
| P04-Cliente-conversa | Clientes · Ficha, aba Conversa (MVP v2, #286) | 1289 × 870 | `png/P04-Cliente-conversa.png` | `P04-Cliente-conversa.layout.json` | `../telas/P04-Cliente-conversa.html` |
| P04-Cliente-vazio | Clientes · conta nova (MVP v2, #283) | 1289 × 870 | `png/P04-Cliente-vazio.png` | `P04-Cliente-vazio.layout.json` | `../telas/P04-Cliente-vazio.html` |
| P04-Cliente-vazio-novo | Clientes · Novo cliente com aviso de LGPD (MVP v2, #283) | 1289 × 870 | `png/P04-Cliente-vazio-novo.png` | `P04-Cliente-vazio-novo.layout.json` | `../telas/P04-Cliente-vazio-novo.html` |
| P06-Imoveis-vazio | Imóveis · sem imóveis (MVP v2, #283) | 1289 × 870 | `png/P06-Imoveis-vazio.png` | `P06-Imoveis-vazio.layout.json` | `../telas/P06-Imoveis-vazio.html` |
| P06-Imoveis-sem-empreendimentos | Imóveis · sem a aba Empreendimentos (atual) (MVP v2, #287) | 1289 × 870 | `png/P06-Imoveis-sem-empreendimentos.png` | `P06-Imoveis-sem-empreendimentos.layout.json` | `../telas/P06-Imoveis-sem-empreendimentos.html` |
| P08-Estudio-vazio | Estúdio · sem peças (MVP v2, #283) | 1289 × 870 | `png/P08-Estudio-vazio.png` | `P08-Estudio-vazio.layout.json` | `../telas/P08-Estudio-vazio.html` |
| P09-Pagina-nao-publicada | Página · ainda não publicada (MVP v2, #283) | 1289 × 870 | `png/P09-Pagina-nao-publicada.png` | `P09-Pagina-nao-publicada.layout.json` | `../telas/P09-Pagina-nao-publicada.html` |
| P20-Ajustes-Funil-etapas | Ajustes · Funil e abordagens, etapas (MVP v2, #281) — substituída por `P21b-Ajustes-Funil` | 1289 × 870 | `png/P20-Ajustes-Funil-etapas.png` | `P20-Ajustes-Funil-etapas.layout.json` | `../telas/P20-Ajustes-Funil-etapas.html` |
| P21-Ajustes-Regras-prontas | Ajustes · Funil e abordagens, regras prontas (MVP v2, #284) — substituída por `P21b-Ajustes-Funil` | 1289 × 870 | `png/P21-Ajustes-Regras-prontas.png` | `P21-Ajustes-Regras-prontas.layout.json` | `../telas/P21-Ajustes-Regras-prontas.html` |
| P21b-Ajustes-Funil | Ajustes · Funil e abordagens: as etapas editáveis na própria tela (um quadro por funil) e as Regras prontas abaixo, sem o cartão "Editar etapas". Captura da tela real (decisão do dono 07/12/2026, #338: vale a tela, não a P21; as anteriores ficam como histórico) | 1164 × 1219 | `png/P21b-Ajustes-Funil.png` | `P21b-Ajustes-Funil.layout.json` | — |
| M1-Hoje-resultados | Celular · Hoje com Resultados (rolagem) (MVP v2, #285) | 390 × 1370 | `png/M1-Hoje-resultados.png` | `M1-Hoje-resultados.layout.json` | `../telas/M1-Hoje-resultados.html` |
| M1-Hoje-sem-conversas | Celular · Hoje sem o atalho Conversas (atual; rolagem) (MVP v2, #287) | 390 × 1370 | `png/M1-Hoje-sem-conversas.png` | `M1-Hoje-sem-conversas.layout.json` | `../telas/M1-Hoje-sem-conversas.html` |
| M2-Conversa-ficha | Celular · Ficha, aba Conversa (MVP v2, #286) | 390 × 844 | `png/M2-Conversa-ficha.png` | `M2-Conversa-ficha.layout.json` | `../telas/M2-Conversa-ficha.html` |
| P18-Agentes | Ajustes · Agentes | 1289 × 1606 | `png/P18-Agentes.png` | `P18-Agentes.layout.json` | `../telas/P18-Agentes.html` |
| P19-Conectar-agente | Ajustes · Agentes · Meu agente | 1289 × 2073 | `png/P19-Conectar-agente.png` | `P19-Conectar-agente.layout.json` | `../telas/P19-Conectar-agente.html` |
| P08b-Estudio-simplificado | Estúdio simplificado (sem Instagram: Baixar principal) | 1289 × 870 | `png/P08b-Estudio-simplificado.png` | `P08b-Estudio-simplificado.layout.json` | `../telas/P08b-Estudio-simplificado.html` |
| P08c-Estudio-conectado | Estúdio simplificado (Instagram conectado: Publicar + Baixar) | 1289 × 870 | `png/P08c-Estudio-conectado.png` | `P08c-Estudio-conectado.layout.json` | `../telas/P08c-Estudio-conectado.html` |

**MVP v2 (03/12/2026, issues #281 a #287).** As linhas marcadas "(MVP v2)" somam referências; nenhuma imagem anterior foi apagada. Quando há encadeamento, cada imagem já traz a anterior: `P01-Hoje-automatico` → `P01-Hoje-resultados`; `P03-Funil-5etapas` → `P03-Funil-comissao`; `P03-Funil-vazio` traz só o cabeçalho de `P03-Funil-5etapas` (título, contador e as quatro taxas, estas com «—»), sem o quadro de etapas nem as colunas Ganho e Perdido, que dão lugar ao estado vazio; `M1-Hoje-resultados` → `M1-Hoje-sem-conversas`; `P04-Cliente-vazio` → `P04-Cliente-vazio-novo`. `P04-Cliente-negocio-edicao` e `P04-Cliente-conversa` partem de `P04-Cliente` (a lista à esquerda segue `P04-Cliente-estados` quando a #281 já estiver na `main`). `P20` e `P21` são duas seções da mesma tela (Ajustes › Funil e abordagens): etapas em cima, regras prontas embaixo. Nos estados vazios, o cartão tracejado com o selo **Exemplo** nunca é clicável nem gravado. O menu de 6 itens (#287) é do shell (`nav` do manifesto) e não tem imagem da área da app; a conferência dele é pelo `nav`.

## 3. Constantes de layout (versão 2)

**Moldura no computador (viewport de 1440 px).** A app vive dentro da página do shell: barra do shell, cabeçalho do shell com o botão **Criar** e margem de 24 px. Isso ocupa cerca de 130 px acima da área da app. **As imagens e os JSONs mostram só a área da app**, com 1289 px de largura; a conferência mede a partir do canto superior esquerdo dessa área.

| Elemento | Medida |
|---|---|
| Menu principal | É o menu do shell (`nav` do manifesto). **A app não desenha trilho próprio** |
| Criar | No cabeçalho do shell |
| Assistente | Botão de 34 × 34 px, raio 10, fundo IA claro, ícone de brilho, no fim do cabeçalho da coluna esquerda de toda tela |
| Coluna esquerda (lista) | **360 px fixos**; borda direita 1 px |
| Coluna central (foco) | **Flexível** (589 px em viewport de 1440) |
| Coluna direita (contexto) | **340 px fixos**; padding 18 px 16 px; gap 14 px |
| Gaveta (Mandato) | 760 px, alinhada à direita, sobre o conteúdo esmaecido |
| Cabeçalho de coluna | padding 18 px 16 px 12 px; título 22 px/700; subtítulo 13 px |
| Título de seção da lista | 12 px/700, caixa alta; padding 14 px 16 px 6 px |
| Item de lista | padding 12 px 16 px; avatar 36 px; nome 14 px/700; linha secundária 12 px |
| Busca e campos | **altura 36 px**; raio 10 px; padding 0 12 px; 14 px |
| Botão | **altura 34 px**; padding 0 16 px (pequeno: 0 12 px); raio 10 px; 14 px/700 (pequeno 13 px) |
| Botão de ícone | 34 × 34 px |
| Chips | padding 3 px 9 px; raio 999 px; 12 px/700; gap 6 px |
| Cartão | padding 16–20 px; **raio 12 px**; borda 1 px |
| Texto base | 14 px; linha 1,45–1,5 |
| KPI | rótulo 12 px/700 caixa alta; valor 28 px/700 (22 px em contexto) |
| Bolha de mensagem | máx. 72% da largura; padding 10 px 12 px; raio 12 px |
| Gap entre cartões | 12 px |
| Peso de fonte | **máximo 700** (o peso 800 não existe na fonte do tema) |

**Celular (390 × 844):** abaixo do cabeçalho do shell; conteúdo com padding 16 px e gap 12 px; botões com 34 px de altura e campos com 36 px (primitivos da plataforma); atalhos do dia no rodapé da página.

## 4. Cores do mockup → papel → token

| Hex no mockup | Papel | Token (confirmar o nome no SDK) |
|---|---|---|
| `#F4F3EF` | fundo da página | fundo base |
| `#FFFFFF` | superfície | superfície |
| `#E2E0D8` | linha | borda |
| `#1B2330` / `#4F5968` | texto / secundário | texto / texto suave |
| `#0B6B6F` / `#E3F1F1` | ação principal / seleção | primária / primária suave |
| `#5B3FB8` / `#EFEAFB` | IA | acento (ou exceção nomeada "ia") |
| `#B3261E` / `#FBE6E4` | quente, urgente | perigo |
| `#7A5000` / `#FBF1DC` | morno, aguardando | aviso |
| `#2F5DA8` / `#E6EEFA` | frio, informação | informação |
| `#1E6B3A` / `#E4F3E8` | sucesso, validado | sucesso |

## 5. Como ler o JSON

Cada arquivo tem `viewport` (largura da área e altura do conteúdo) e `nos`: elementos com `box` (x, y, largura, altura em px, relativos ao canto superior esquerdo da área da app), `parent` (árvore), `label` (`aria-label`), `text` e `style` (`display`, `direction`, `gap`, `columns`, `padding`, `bg`, `border`, `radius`, `font` tamanho/peso, `color`). Medido com Manrope; com a fonte do tema, larguras de texto variam alguns pixels, mas **posições de blocos e tamanhos de componentes não devem variar além de ±4 px**.

## 6. Conferência visual (obrigatória em todo PR de tela)

1. Abrir a tela da app na instância de teste com a conta "(demo)" e a semente, em viewport de 1440 px de largura (celular: 390 × 844).
2. Capturar **só a área da app** (sem a barra e o cabeçalho do shell) e colocar lado a lado com `png/<tela>.png`.
3. Conferir: (a) colunas e larguras 360 · flexível · 340; (b) presença e ordem de cada bloco e controle; (c) tamanhos pelo `box` do JSON; (d) espaçamentos e fontes; (e) papéis de cor.
4. No PR, tabela "diferença · causa · decisão" para tudo fora da tolerância e as duas capturas anexadas.

Uma tela só está pronta sem diferença estrutural (bloco faltando, fora de ordem ou na coluna errada).

## 7. Versão 3 (rodada 4) — referências novas, ao lado da versão 2

**Rodada 4 (18/12/2026, I1, #380).** As referências abaixo vêm do mockup da rodada 4 (`specs/telas/rodada4/`), aprovado pelo dono como desenho (D-155, D-158), com as correções mockup × fluxo de `specs/fluxo_de_negocio.md` § 13.1 já aplicadas. **Elas somam; nenhuma referência da versão 2 foi apagada ou trocada.** Todas estão aprovadas (aprovado pelo dono em 18/12/2026 (vale o mockup da rodada 4), registrado pela coordenadora do arco #360; correções e telas de um tamanho só ficam vetáveis; `APROVACAO-rodada4.md`) e valem para as fases I2 a I10 no lugar das telas da versão 2 que revêem. O nome final dos arquivos é do dono.

### 7.1 Arquivos

| Tela | Título | Fase | Área (px) | Imagem | Medidas | Mockup |
|---|---|---|---|---|---|---|
| R4-Menu | Celular · menu no nome do app (barra do shell) | I2 | 390 × 844 | `png/R4-Menu.png` | `R4-Menu.layout.json` | `../telas/rodada4/R4Menu.html` |
| R4-Criar | Celular · Criar no cabeçalho da página. **Substituída pela R5:** `R5-Criar` | I2 | 390 × 844 | `png/R4-Criar.png` | `R4-Criar.layout.json` | `../telas/rodada4/R4Criar.html` |
| R4-Inicio | Celular · Início. **Substituída pela R5:** `R5-Inicio` | I3 | 390 × 844 | `png/R4-Inicio.png` | `R4-Inicio.layout.json` | `../telas/rodada4/R4Inicio.html` |
| R4-Inicio-computador | Computador · Início. **Substituída pela R5:** `R5-Inicio` | I2, I3 | 1289 × 579 | `png/R4-Inicio-computador.png` | `R4-Inicio-computador.layout.json` | `../telas/rodada4/R4DInicio.html` |
| R4-Conversao | Celular · Conversão. **Substituída pela R5:** `R5-Inicio-conversao` | I3 | 390 × 1080 | `png/R4-Conversao.png` | `R4-Conversao.layout.json` | `../telas/rodada4/R4Conversao.html` |
| R4-Conversao-computador | Computador · Conversão. **Substituída pela R5:** `R5-Inicio-conversao` | I3 | 1289 × 908 | `png/R4-Conversao-computador.png` | `R4-Conversao-computador.layout.json` | `../telas/rodada4/R4DConversao.html` |
| R4-Para-voce | Celular · Para você. **Substituída pela R5:** `R5-Para-voce` e `R5-Para-voce-decisao` | I4 | 390 × 1010 | `png/R4-Para-voce.png` | `R4-Para-voce.layout.json` | `../telas/rodada4/R4ParaVoce.html` |
| R4-Para-voce-computador | Computador · Para você (lista e decisão). **Substituída pela R5:** `R5-Para-voce` | I4 | 1289 × 581 | `png/R4-Para-voce-computador.png` | `R4-Para-voce-computador.layout.json` | `../telas/rodada4/R4DParaVoce.html` |
| R4-Agentes | Celular · Agentes. **Substituída pela R5:** `R5-Ajustes-agentes` e `R5-Para-voce-feito` | I4 | 390 × 1020 | `png/R4-Agentes.png` | `R4-Agentes.layout.json` | `../telas/rodada4/R4Agentes.html` |
| R4-Agentes-computador | Computador · Agentes. **Substituída pela R5:** `R5-Ajustes-agentes` e `R5-Para-voce-feito` | I4 | 1289 × 787 | `png/R4-Agentes-computador.png` | `R4-Agentes-computador.layout.json` | `../telas/rodada4/R4DAgentes.html` |
| R4-Cliente | Celular · Cliente (classificação e pendências). **Substituída pela R5:** `R5-Cliente` | I5 | 390 × 900 | `png/R4-Cliente.png` | `R4-Cliente.layout.json` | `../telas/rodada4/R4Cliente.html` |
| R4-Clientes-computador | Computador · Clientes (lista e ficha). **Substituída pela R5:** `R5-Clientes` e `R5-Cliente` | I5 | 1289 × 753 | `png/R4-Clientes-computador.png` | `R4-Clientes-computador.layout.json` | `../telas/rodada4/R4DClientes.html` |
| R4-Novo-cliente | Celular · Novo cliente (rápido). **Substituída pela R5:** `R5-Novo-cliente` | I5 | 390 × 844 | `png/R4-Novo-cliente.png` | `R4-Novo-cliente.layout.json` | `../telas/rodada4/R4NovoCliente.html` |
| R4-Cliente-da-pagina | Celular · o contato da Página já está no app. **Substituída pela R5:** `R5-Cliente`; a R5 não tem imagem própria para o contato que veio da Página | I5 | 390 × 1230 | `png/R4-Cliente-da-pagina.png` | `R4-Cliente-da-pagina.layout.json` | `../telas/rodada4/R4NovoContato.html` |
| R4-Negocio | Celular · Negócio (proposta e decisão). **Substituída pela R5:** `R5-Negocio` | I5 | 390 × 1330 | `png/R4-Negocio.png` | `R4-Negocio.layout.json` | `../telas/rodada4/R4Negocio.html` |
| R4-Negocio-computador | Computador · Negócio (proposta, mandato e rodadas). **Substituída pela R5:** `R5-Negocio` | I5 | 1289 × 642 | `png/R4-Negocio-computador.png` | `R4-Negocio-computador.layout.json` | `../telas/rodada4/R4DNegocio.html` |
| R4-Imoveis | Celular · Imóveis. **Substituída pela R5:** `R5-Imoveis` | I6 | 390 × 900 | `png/R4-Imoveis.png` | `R4-Imoveis.layout.json` | `../telas/rodada4/R4Imoveis.html` |
| R4-Imoveis-computador | Computador · Imóveis (lista com números). **Substituída pela R5:** `R5-Imoveis` | I6 | 1289 × 511 | `png/R4-Imoveis-computador.png` | `R4-Imoveis-computador.layout.json` | `../telas/rodada4/R4DImoveis.html` |
| R4-Imovel-computador | Computador · Imóvel (ficha, números e interessados). **Substituída pela R5:** `R5-Imovel` | I6 | 1289 × 873 | `png/R4-Imovel-computador.png` | `R4-Imovel-computador.layout.json` | `../telas/rodada4/R4DImovelFicha.html` |
| R4-Novo-imovel-computador | Computador · Novo imóvel. **Substituída pela R5:** `R5-Novo-imovel` | I6 | 1289 × 994 | `png/R4-Novo-imovel-computador.png` | `R4-Novo-imovel-computador.layout.json` | `../telas/rodada4/R4DImovel.html` |
| R4-Estudio | Celular · Estúdio. **Substituída pela R5:** `R5-Estudio` | I7 | 390 × 844 | `png/R4-Estudio.png` | `R4-Estudio.layout.json` | `../telas/rodada4/R4Estudio.html` |
| R4-Peca | Celular · Estúdio · Peça. **Substituída pela R5:** `R5-Estudio-peca` | I7 | 390 × 1160 | `png/R4-Peca.png` | `R4-Peca.layout.json` | `../telas/rodada4/R4Peca.html` |
| R4-Nova-peca | Celular · Estúdio · Nova peça. **Substituída pela R5:** `R5-Nova-peca` | I7 | 390 × 700 | `png/R4-Nova-peca.png` | `R4-Nova-peca.layout.json` | `../telas/rodada4/R4NovaPeca.html` |
| R4-Pagina-computador | Computador · Configurar a Página. **Substituída pela R5:** `R5-Pagina-aparencia`, `-conteudo`, `-endereco` e `-numeros` | I8 | 1289 × 841 | `png/R4-Pagina-computador.png` | `R4-Pagina-computador.layout.json` | `../telas/rodada4/R4DPagina.html` |
| R4-Pagina-publica | Página pública · o visitante vê os imóveis (Miami) | I8 | 390 × 1180 | `png/R4-Pagina-publica.png` | `R4-Pagina-publica.layout.json` | `../telas/rodada4/R4PubPagina.html` |
| R4-Pagina-publica-formulario | Página pública · o interessado deixa o contato (Miami) | I8 | 390 × 870 | `png/R4-Pagina-publica-formulario.png` | `R4-Pagina-publica-formulario.layout.json` | `../telas/rodada4/R4PubForm.html` |
| R4-Pagina-publica-confirmacao | Página pública · confirmação na hora (Miami) | I8 | 390 × 844 | `png/R4-Pagina-publica-confirmacao.png` | `R4-Pagina-publica-confirmacao.layout.json` | `../telas/rodada4/R4PubOk.html` |
| R4-Pagina-publica-computador | Página pública no computador (Miami) | I8 | 1440 × 1240 | `png/R4-Pagina-publica-computador.png` | `R4-Pagina-publica-computador.layout.json` | `../telas/rodada4/R4DPublica.html` |
| R4-Portal | Portal do Cliente · entrada pelo link (Miami) | I9 | 390 × 760 | `png/R4-Portal.png` | `R4-Portal.layout.json` | `../telas/rodada4/R4Portal.html` |
| R4-Portal-selecao | Portal do Cliente · seleção de imóveis (Miami) | I9 | 390 × 1056 | `png/R4-Portal-selecao.png` | `R4-Portal-selecao.layout.json` | `../telas/rodada4/R4PortalSelecao.html` |
| R4-Portal-proposta | Portal do Cliente · proposta e resposta (Miami) | I9 | 390 × 1010 | `png/R4-Portal-proposta.png` | `R4-Portal-proposta.layout.json` | `../telas/rodada4/R4PortalProposta.html` |
| R4-Ajustes-computador | Computador · Ajustes. **Substituída pela R5:** `R5-Ajustes` | I10 | 1289 × 431 | `png/R4-Ajustes-computador.png` | `R4-Ajustes-computador.layout.json` | `../telas/rodada4/R4DAjustes.html` |
| R4-Ajustes-perfil | Celular · Ajustes · Seu perfil. **Substituída pela R5:** `R5-Ajustes-perfil` | I10 | 390 × 844 | `png/R4-Ajustes-perfil.png` | `R4-Ajustes-perfil.layout.json` | `../telas/rodada4/R4Perfil.html` |
| R4-Ajustes-whatsapp | Celular · Ajustes · WhatsApp. **Substituída pela R5:** `R5-Ajustes-whatsapp` | I10 | 390 × 760 | `png/R4-Ajustes-whatsapp.png` | `R4-Ajustes-whatsapp.layout.json` | `../telas/rodada4/R4WhatsApp.html` |
| R4-Ajustes-instagram | Celular · Ajustes · Instagram e Canva. **Substituída pela R5:** `R5-Ajustes-instagram` | I10 | 390 × 560 | `png/R4-Ajustes-instagram.png` | `R4-Ajustes-instagram.layout.json` | `../telas/rodada4/R4Instagram.html` |
| R4-Ajustes-equipe | Celular · Ajustes · Equipe. **Substituída pela R5:** `R5-Ajustes-equipe` | I10 | 390 × 640 | `png/R4-Ajustes-equipe.png` | `R4-Ajustes-equipe.layout.json` | `../telas/rodada4/R4Equipe.html` |
| R4-Ajustes-avisos | Celular · Ajustes · Avisos. **Substituída pela R5:** `R5-Ajustes-avisos` | I10 | 390 × 640 | `png/R4-Ajustes-avisos.png` | `R4-Ajustes-avisos.layout.json` | `../telas/rodada4/R4Avisos.html` |

`R4Mapa.html` (mapa de telas) e `R4DPendencias.html` (pendências visuais) não são telas do app e não geram referência. Conversa (depende do WhatsApp) e a conversa do Portal não têm desenho na rodada 4.

### 7.2 Constantes de layout (versão 3)

**Moldura no computador.** Como na versão 2, a imagem e o JSON mostram **só a área da app**, com 1289 px de largura (viewport de 1440), sem a barra e a margem do shell. Mudam:

| Elemento | Versão 3 |
|---|---|
| Menu principal | **No nome do app** (barra do shell, `nav` do manifesto), seis itens: Início · Clientes · Imóveis · Estúdio · Página · Ajustes; Conversas como sétimo quando o WhatsApp chegar (D-154). Sem trilho e sem coluna de menu fixo na área da app (D-155; a coluna da D-140 não aparece na rodada 4) |
| Criar | **No cabeçalho da página**, à direita do título, com o período em chips quando a tela tem período (`R4-Inicio-computador`, `R4-Criar`) |
| Colunas | **Duas**, no lugar de 360 · flexível · 340: a principal (mais larga, `flex: 1 1 420px` no mockup) e a lateral (`flex: 1 1 160px`), com 16 px entre elas; as larguras medidas estão no JSON de cada tela. No celular, uma coluna só, a lateral abaixo |
| Assistente | Não aparece na rodada 4; o lugar dele segue a versão 2 até o dono decidir |
| Cartão | raio 12 px, borda 1 px, padding 16 px (o véu cinza do `urbi-card`, sem cartão branco) |
| Texto | maior texto 20 px, fora o valor do KPI (28 px no computador) |
| Celular | 390 px de largura, abaixo do cabeçalho do shell, conteúdo com padding 16 px; `R4-Menu` e `R4-Criar` mostram a barra do shell de propósito |
| Páginas públicas e Portal | Padrão Miami (`specs/paginas_publicas.md`), sem shell: 390 px no celular e 1440 px no computador; fundo escuro, um só brilho, texto até 36 px, toque de 44 px. O JSON de cada uma traz `conferencia_miami` (vazio = passou nas três regras medíveis) |

### 7.3 Como as referências foram geradas

`apps/portal_corretor/scripts/conferencia-visual/gerar-referencias-rodada4.mjs` abre cada mockup no Chromium (Playwright pré-instalado), com as correções aplicadas numa cópia temporária (o mockup não muda). Na tela autenticada tira a barra do topo (é a barra do shell) e, no computador, a margem do shell e o limite de 1200 px do mockup: a área da app passa a 1289 px, e o conteúdo do mockup (desenhado em 1280 com 24 px de margem) se estica nessa largura. Mede os nós no formato da seção 5 e anota em cada um o **primitivo `urbi-*` previsto** (campo `primitivo`; tabela de `specs/fluxo_de_negocio.md` § 13): o HTML imita o primitivo com estilo em linha, e **onde a medida do primitivo real diferir, vale o primitivo** (seção 1) e a diferença vai ao PR da tela. Fontes do mockup (Montserrat, Inter, Fraunces, JetBrains Mono) carregadas dos pacotes `@fontsource` (o Google Fonts não é alcançável daqui); o JSON lista as que carregaram. Cada JSON traz também `correcoes_aplicadas`.

**Pendências visuais.** As referências mostram o substituto, não o desejo (spec 11.9; o SDK 118 não resolve nenhuma): fotos em lista ou na grade de exceção, dinheiro com "(R$)" no rótulo, variação em texto abaixo do KPI, a fração sob o valor do KPI (`R4-Inicio-computador` desenha "2 de 38" abaixo de "5,3%"; o `urbi-kpi` não tem linha secundária, `specs/fluxo_de_negocio.md` § 13), cartões numerados no lugar de passos, `urbi-feed` no lugar de trilho, tabela com `urbi-barra-progresso` no lugar do funil. O campo `primitivo` do interruptor (`button` com `role="switch"`, 40×22 px, em `R4-Ajustes-whatsapp`) sai como `urbi-botao (só ícone)`, porque o gerador só lê a tag: o primitivo correto é `urbi-toggle` (fluxo § 13), e vale sobre o campo.

### 7.4 Conferência visual na versão 3 (complementa a seção 6)

Para tela da fase I2 em diante, aprovada na versão 3, o item (a) da seção 6 passa a ser: **(a) duas colunas — a principal e a lateral — com as larguras do JSON da tela; no celular, uma coluna**. Os itens (b) a (e) não mudam. Tela que o dono vetar volta a ser conferida contra a versão 2 até a nova referência.

## 8. Versão 4 (rodada 5) — ao lado das versões 2 e 3

**Rodada 5 (23/12/2026). O dono aprovou as telas na conversa de 23/12/2026; a versão 4 passa a valer com o merge do PR #444.** As referências `R5-*` abaixo vêm do mockup da
rodada 5 (`specs/telas/rodada5/`), descrito em `specs/plano_rodada5.md`. **Elas somam; nenhuma referência das versões
2 e 3 foi apagada ou trocada.** Até o PR #444 entrar na `main`, as telas autenticadas continuam sendo
conferidas contra a versão 3 (`R4-*`). Com o merge, as `R4-*` das telas autenticadas passam a "substituída pela
R5" (decisão D-159) e as `R4-*` das páginas públicas (Página, Seleção, Portal do Cliente) continuam valendo.

**O PR #444 entrou na `main` e a marca está na tabela da seção 7.1** (R5-30, #467): cada `R4-*` autenticada diz
qual `R5-*` entrou no lugar. As imagens continuam no repositório, como histórico. **Seguem valendo** as que não têm
substituta: `R4-Menu` (a R5 não refez o menu no nome do app, que não mudou), `R4-Pagina-publica`,
`R4-Pagina-publica-formulario`, `R4-Pagina-publica-confirmacao`, `R4-Pagina-publica-computador`, `R4-Portal`,
`R4-Portal-selecao` e `R4-Portal-proposta`.

### 8.1 Arquivos

61 telas e variações, 119 imagens. Cada `.layout.json` traz `aprovacao`, `tema` (o tema e o esquema da plataforma em que a
imagem foi capturada; a cor não é normativa), `mockup` (o fonte da tela) e `roteiro`.

| Referência | Tela | Computador | Celular | Medidas |
|---|---|---|---|---|
| **Início** | | | | |
| `R5-Inicio` | Início · Hoje | [1440 × 612](png/R5-Inicio-computador.png) | [390 × 1505](png/R5-Inicio.png) | `R5-Inicio-computador.layout.json` · `R5-Inicio.layout.json` |
| `R5-Inicio-conversao` | Início · Conversão | [1440 × 852](png/R5-Inicio-conversao-computador.png) | [390 × 1411](png/R5-Inicio-conversao.png) | `R5-Inicio-conversao-computador.layout.json` · `R5-Inicio-conversao.layout.json` |
| `R5-Inicio-primeiro-uso` | Início · primeiro uso | [1440 × 665](png/R5-Inicio-primeiro-uso-computador.png) | [390 × 1280](png/R5-Inicio-primeiro-uso.png) | `R5-Inicio-primeiro-uso-computador.layout.json` · `R5-Inicio-primeiro-uso.layout.json` |
| `R5-Inicio-tarefas` | Início · Tarefas e agenda | [1440 × 1112](png/R5-Inicio-tarefas-computador.png) | [390 × 1985](png/R5-Inicio-tarefas.png) | `R5-Inicio-tarefas-computador.layout.json` · `R5-Inicio-tarefas.layout.json` |
| **Para você** | | | | |
| `R5-Para-voce` | Para você · decisão escolhida | [1440 × 705](png/R5-Para-voce-computador.png) | [390 × 1025](png/R5-Para-voce.png) | `R5-Para-voce-computador.layout.json` · `R5-Para-voce.layout.json` |
| `R5-Para-voce-decisao` | Para você · a decisão aberta (celular) | — | [390 × 920](png/R5-Para-voce-decisao.png) | `R5-Para-voce-decisao.layout.json` |
| `R5-Para-voce-feito` | Para você · feito por um agente, com Desfazer | [1440 × 705](png/R5-Para-voce-feito-computador.png) | [390 × 437](png/R5-Para-voce-feito.png) | `R5-Para-voce-feito-computador.layout.json` · `R5-Para-voce-feito.layout.json` |
| **Clientes** | | | | |
| `R5-Cliente` | Ficha do cliente · Visão geral | [1440 × 838](png/R5-Cliente-computador.png) | [390 × 1877](png/R5-Cliente.png) | `R5-Cliente-computador.layout.json` · `R5-Cliente.layout.json` |
| `R5-Cliente-atividade` | Ficha do cliente · Atividade | [1440 × 911](png/R5-Cliente-atividade-computador.png) | [390 × 1668](png/R5-Cliente-atividade.png) | `R5-Cliente-atividade-computador.layout.json` · `R5-Cliente-atividade.layout.json` |
| `R5-Cliente-conversa` | Ficha do cliente · Conversa | [1440 × 859](png/R5-Cliente-conversa-computador.png) | [390 × 1596](png/R5-Cliente-conversa.png) | `R5-Cliente-conversa-computador.layout.json` · `R5-Cliente-conversa.layout.json` |
| `R5-Cliente-dados` | Ficha do cliente · Dados | [1440 × 1055](png/R5-Cliente-dados-computador.png) | [390 × 2277](png/R5-Cliente-dados.png) | `R5-Cliente-dados-computador.layout.json` · `R5-Cliente-dados.layout.json` |
| `R5-Cliente-imoveis` | Ficha do cliente · Imóveis | [1440 × 887](png/R5-Cliente-imoveis-computador.png) | [390 × 1818](png/R5-Cliente-imoveis.png) | `R5-Cliente-imoveis-computador.layout.json` · `R5-Cliente-imoveis.layout.json` |
| `R5-Cliente-negocio` | Ficha do cliente · Negócio | [1440 × 1126](png/R5-Cliente-negocio-computador.png) | [390 × 2284](png/R5-Cliente-negocio.png) | `R5-Cliente-negocio-computador.layout.json` · `R5-Cliente-negocio.layout.json` |
| `R5-Clientes` | Clientes · Lista | [1440 × 640](png/R5-Clientes-computador.png) | [390 × 846](png/R5-Clientes.png) | `R5-Clientes-computador.layout.json` · `R5-Clientes.layout.json` |
| `R5-Clientes-funil` | Clientes · Funil | [1440 × 524](png/R5-Clientes-funil-computador.png) | [390 × 583](png/R5-Clientes-funil.png) | `R5-Clientes-funil-computador.layout.json` · `R5-Clientes-funil.layout.json` |
| `R5-Clientes-negociacoes` | Clientes · Negociações | [1440 × 437](png/R5-Clientes-negociacoes-computador.png) | [390 × 533](png/R5-Clientes-negociacoes.png) | `R5-Clientes-negociacoes-computador.layout.json` · `R5-Clientes-negociacoes.layout.json` |
| `R5-Importar` | Importar clientes | [1440 × 1200](png/R5-Importar-computador.png) | [390 × 1888](png/R5-Importar.png) | `R5-Importar-computador.layout.json` · `R5-Importar.layout.json` |
| `R5-Negocio` | Negócio | [1440 × 716](png/R5-Negocio-computador.png) | [390 × 1531](png/R5-Negocio.png) | `R5-Negocio-computador.layout.json` · `R5-Negocio.layout.json` |
| **Imóveis** | | | | |
| `R5-Imoveis` | Imóveis · carteira | [1440 × 477](png/R5-Imoveis-computador.png) | [390 × 476](png/R5-Imoveis.png) | `R5-Imoveis-computador.layout.json` · `R5-Imoveis.layout.json` |
| `R5-Imovel` | Ficha do imóvel · Visão geral | [1440 × 751](png/R5-Imovel-computador.png) | [390 × 2077](png/R5-Imovel.png) | `R5-Imovel-computador.layout.json` · `R5-Imovel.layout.json` |
| `R5-Imovel-arquivos` | Ficha do imóvel · Arquivos | [1440 × 1280](png/R5-Imovel-arquivos-computador.png) | [390 × 2194](png/R5-Imovel-arquivos.png) | `R5-Imovel-arquivos-computador.layout.json` · `R5-Imovel-arquivos.layout.json` |
| `R5-Imovel-interessados` | Ficha do imóvel · Interessados | [1440 × 878](png/R5-Imovel-interessados-computador.png) | [390 × 1997](png/R5-Imovel-interessados.png) | `R5-Imovel-interessados-computador.layout.json` · `R5-Imovel-interessados.layout.json` |
| `R5-Imovel-reservado` | Ficha do imóvel · Reservado | [1440 × 746](png/R5-Imovel-reservado-computador.png) | [390 × 2003](png/R5-Imovel-reservado.png) | `R5-Imovel-reservado-computador.layout.json` · `R5-Imovel-reservado.layout.json` |
| `R5-Novo-imovel` | Novo imóvel | [1440 × 1628](png/R5-Novo-imovel-computador.png) | [390 × 2925](png/R5-Novo-imovel.png) | `R5-Novo-imovel-computador.layout.json` · `R5-Novo-imovel.layout.json` |
| **Estúdio** | | | | |
| `R5-Estudio` | Estúdio · peças e a peça escolhida | [1440 × 904](png/R5-Estudio-computador.png) | [390 × 944](png/R5-Estudio.png) | `R5-Estudio-computador.layout.json` · `R5-Estudio.layout.json` |
| `R5-Estudio-peca` | Estúdio · a peça aberta (celular) | — | [390 × 1143](png/R5-Estudio-peca.png) | `R5-Estudio-peca.layout.json` |
| `R5-Nova-peca` | Estúdio · Nova peça | [1440 × 584](png/R5-Nova-peca-computador.png) | [390 × 545](png/R5-Nova-peca.png) | `R5-Nova-peca-computador.layout.json` · `R5-Nova-peca.layout.json` |
| **Página** | | | | |
| `R5-Pagina-aparencia` | Página · Aparência | [1440 × 1182](png/R5-Pagina-aparencia-computador.png) | [390 × 1100](png/R5-Pagina-aparencia.png) | `R5-Pagina-aparencia-computador.layout.json` · `R5-Pagina-aparencia.layout.json` |
| `R5-Pagina-conteudo` | Página · Conteúdo | [1440 × 1182](png/R5-Pagina-conteudo-computador.png) | [390 × 936](png/R5-Pagina-conteudo.png) | `R5-Pagina-conteudo-computador.layout.json` · `R5-Pagina-conteudo.layout.json` |
| `R5-Pagina-endereco` | Página · Endereço | [1440 × 1182](png/R5-Pagina-endereco-computador.png) | [390 × 800](png/R5-Pagina-endereco.png) | `R5-Pagina-endereco-computador.layout.json` · `R5-Pagina-endereco.layout.json` |
| `R5-Pagina-numeros` | Página · Números | [1440 × 1182](png/R5-Pagina-numeros-computador.png) | [390 × 1081](png/R5-Pagina-numeros.png) | `R5-Pagina-numeros-computador.layout.json` · `R5-Pagina-numeros.layout.json` |
| **Ajustes** | | | | |
| `R5-Ajustes` | Ajustes · Seu perfil (no celular, só o menu) | [1440 × 1363](png/R5-Ajustes-computador.png) | [390 × 797](png/R5-Ajustes.png) | `R5-Ajustes-computador.layout.json` · `R5-Ajustes.layout.json` |
| `R5-Ajustes-agente` | Ajustes · Mensageiro (só as permissões) | [1440 × 956](png/R5-Ajustes-agente-computador.png) | [390 × 1508](png/R5-Ajustes-agente.png) | `R5-Ajustes-agente-computador.layout.json` · `R5-Ajustes-agente.layout.json` |
| `R5-Ajustes-agente-historico` | Ajustes · Atendente do site · Histórico | [1440 × 762](png/R5-Ajustes-agente-historico-computador.png) | [390 × 922](png/R5-Ajustes-agente-historico.png) | `R5-Ajustes-agente-historico-computador.layout.json` · `R5-Ajustes-agente-historico.layout.json` |
| `R5-Ajustes-agente-o-que-faz` | Ajustes · Atendente do site · O que faz | [1440 × 762](png/R5-Ajustes-agente-o-que-faz-computador.png) | [390 × 1036](png/R5-Ajustes-agente-o-que-faz.png) | `R5-Ajustes-agente-o-que-faz-computador.layout.json` · `R5-Ajustes-agente-o-que-faz.layout.json` |
| `R5-Ajustes-agentes` | Ajustes · Agentes | [1440 × 762](png/R5-Ajustes-agentes-computador.png) | [390 × 1193](png/R5-Ajustes-agentes.png) | `R5-Ajustes-agentes-computador.layout.json` · `R5-Ajustes-agentes.layout.json` |
| `R5-Ajustes-avisos` | Ajustes · Avisos | [1440 × 762](png/R5-Ajustes-avisos-computador.png) | [390 × 750](png/R5-Ajustes-avisos.png) | `R5-Ajustes-avisos-computador.layout.json` · `R5-Ajustes-avisos.layout.json` |
| `R5-Ajustes-equipe` | Ajustes · Equipe | [1440 × 762](png/R5-Ajustes-equipe-computador.png) | [390 × 725](png/R5-Ajustes-equipe.png) | `R5-Ajustes-equipe-computador.layout.json` · `R5-Ajustes-equipe.layout.json` |
| `R5-Ajustes-funil` | Ajustes · Funil e abordagens · Compra | [1440 × 762](png/R5-Ajustes-funil-computador.png) | [390 × 721](png/R5-Ajustes-funil.png) | `R5-Ajustes-funil-computador.layout.json` · `R5-Ajustes-funil.layout.json` |
| `R5-Ajustes-funil-abordagens` | Ajustes · Funil e abordagens · Abordagens | [1440 × 762](png/R5-Ajustes-funil-abordagens-computador.png) | [390 × 762](png/R5-Ajustes-funil-abordagens.png) | `R5-Ajustes-funil-abordagens-computador.layout.json` · `R5-Ajustes-funil-abordagens.layout.json` |
| `R5-Ajustes-funil-venda` | Ajustes · Funil e abordagens · Venda e captação | [1440 × 762](png/R5-Ajustes-funil-venda-computador.png) | [390 × 738](png/R5-Ajustes-funil-venda.png) | `R5-Ajustes-funil-venda-computador.layout.json` · `R5-Ajustes-funil-venda.layout.json` |
| `R5-Ajustes-horario` | Ajustes · Horário de atendimento | [1440 × 762](png/R5-Ajustes-horario-computador.png) | [390 × 440](png/R5-Ajustes-horario.png) | `R5-Ajustes-horario-computador.layout.json` · `R5-Ajustes-horario.layout.json` |
| `R5-Ajustes-instagram` | Ajustes · Instagram e Canva | [1440 × 762](png/R5-Ajustes-instagram-computador.png) | [390 × 578](png/R5-Ajustes-instagram.png) | `R5-Ajustes-instagram-computador.layout.json` · `R5-Ajustes-instagram.layout.json` |
| `R5-Ajustes-negociador` | Ajustes · Negociador · Quando entra | [1440 × 762](png/R5-Ajustes-negociador-computador.png) | [390 × 713](png/R5-Ajustes-negociador.png) | `R5-Ajustes-negociador-computador.layout.json` · `R5-Ajustes-negociador.layout.json` |
| `R5-Ajustes-negociador-estilo` | Ajustes · Negociador · Estilo e regras | [1440 × 904](png/R5-Ajustes-negociador-estilo-computador.png) | [390 × 1398](png/R5-Ajustes-negociador-estilo.png) | `R5-Ajustes-negociador-estilo-computador.layout.json` · `R5-Ajustes-negociador-estilo.layout.json` |
| `R5-Ajustes-negociador-instrucoes` | Ajustes · Negociador · Instruções e objeções | [1440 × 1084](png/R5-Ajustes-negociador-instrucoes-computador.png) | [390 × 1469](png/R5-Ajustes-negociador-instrucoes.png) | `R5-Ajustes-negociador-instrucoes-computador.layout.json` · `R5-Ajustes-negociador-instrucoes.layout.json` |
| `R5-Ajustes-negociador-testar` | Ajustes · Negociador · Testar | [1440 × 921](png/R5-Ajustes-negociador-testar-computador.png) | [390 × 1271](png/R5-Ajustes-negociador-testar.png) | `R5-Ajustes-negociador-testar-computador.layout.json` · `R5-Ajustes-negociador-testar.layout.json` |
| `R5-Ajustes-perfil` | Ajustes · Seu perfil (página do celular) | — | [390 × 1829](png/R5-Ajustes-perfil.png) | `R5-Ajustes-perfil.layout.json` |
| `R5-Ajustes-privacidade` | Ajustes · Privacidade | [1440 × 762](png/R5-Ajustes-privacidade-computador.png) | [390 × 548](png/R5-Ajustes-privacidade.png) | `R5-Ajustes-privacidade-computador.layout.json` · `R5-Ajustes-privacidade.layout.json` |
| `R5-Ajustes-whatsapp` | Ajustes · WhatsApp | [1440 × 762](png/R5-Ajustes-whatsapp-computador.png) | [390 × 511](png/R5-Ajustes-whatsapp.png) | `R5-Ajustes-whatsapp-computador.layout.json` · `R5-Ajustes-whatsapp.layout.json` |
| **Janelas** | | | | |
| `R5-Assistente` | Assistente · conversa com ação proposta | [1440 × 900](png/R5-Assistente-computador.png) | [390 × 844](png/R5-Assistente.png) | `R5-Assistente-computador.layout.json` · `R5-Assistente.layout.json` |
| `R5-Assistente-vazio` | Assistente · conversa vazia | [1440 × 900](png/R5-Assistente-vazio-computador.png) | [390 × 844](png/R5-Assistente-vazio.png) | `R5-Assistente-vazio-computador.layout.json` · `R5-Assistente-vazio.layout.json` |
| `R5-Buscar` | Buscar | [1440 × 900](png/R5-Buscar-computador.png) | [390 × 844](png/R5-Buscar.png) | `R5-Buscar-computador.layout.json` · `R5-Buscar.layout.json` |
| `R5-Criar` | Criar · menu aberto | [1440 × 900](png/R5-Criar-computador.png) | [390 × 844](png/R5-Criar.png) | `R5-Criar-computador.layout.json` · `R5-Criar.layout.json` |
| `R5-Nova-tarefa` | Nova tarefa | [1440 × 900](png/R5-Nova-tarefa-computador.png) | [390 × 844](png/R5-Nova-tarefa.png) | `R5-Nova-tarefa-computador.layout.json` · `R5-Nova-tarefa.layout.json` |
| `R5-Nova-visita` | Nova visita | [1440 × 900](png/R5-Nova-visita-computador.png) | [390 × 844](png/R5-Nova-visita.png) | `R5-Nova-visita-computador.layout.json` · `R5-Nova-visita.layout.json` |
| `R5-Novo-cliente` | Novo cliente | [1440 × 900](png/R5-Novo-cliente-computador.png) | [390 × 844](png/R5-Novo-cliente.png) | `R5-Novo-cliente-computador.layout.json` · `R5-Novo-cliente.layout.json` |
| **Estados** | | | | |
| `R5-Estado-carregando` | Estado · carregando | [1440 × 261](png/R5-Estado-carregando-computador.png) | [390 × 376](png/R5-Estado-carregando.png) | `R5-Estado-carregando-computador.layout.json` · `R5-Estado-carregando.layout.json` |
| `R5-Estado-erro` | Estado · erro | [1440 × 200](png/R5-Estado-erro-computador.png) | [390 × 234](png/R5-Estado-erro.png) | `R5-Estado-erro-computador.layout.json` · `R5-Estado-erro.layout.json` |
| `R5-Estado-vazio` | Estado · vazio | [1440 × 389](png/R5-Estado-vazio-computador.png) | [390 × 448](png/R5-Estado-vazio.png) | `R5-Estado-vazio-computador.layout.json` · `R5-Estado-vazio.layout.json` |
| **Conversas** | | | | |
| `R5-Conversas` | Conversas (futuro) | [1440 × 757](png/R5-Conversas-computador.png) | [390 × 897](png/R5-Conversas.png) | `R5-Conversas-computador.layout.json` · `R5-Conversas.layout.json` |

### 8.2 Constantes de layout (versão 4)

| Elemento | Versão 4 |
|---|---|
| Área capturada | Só a área da app, com **1440 px** de largura no computador e **390 px** no celular, a partir do topo da área da app. As telas com janela ou modal (`R5-Assistente`, `R5-Buscar`, `R5-Criar`, `R5-Nova-*`, `R5-Novo-cliente`) mostram a janela inteira do navegador, com a barra do shell |
| Menu principal | No nome do app, seis itens (como na versão 3) |
| Cabeçalho da página | Título, uma frase de estado e, à direita: ações da tela · Buscar · Assistente · Criar. No celular, Buscar e Assistente só com ícone e as ações da tela no menu dos três pontos |
| Colunas | Duas, em quatro formas: `principal-lateral` (67 e 33), `lista-foco` (43 e 57), `menu-foco` (26 e 74) e `meio` (50 e 50), com 8 px entre elas. No celular, uma coluna: primeiro o cartão de destaque, depois a principal, depois a lateral |
| Assistente e Buscar | Em janela (`urbi-janela`), por cima da tela |
| Cores | Tema padrão da plataforma (`urbiverso`), esquema escuro. O app **não tem tema próprio** (D-173): cada pessoa vê as telas no tema e no esquema que escolheu. **A cor das imagens não é normativa**; a estrutura e as medidas são |
| Primitivos | As telas foram montadas com os primitivos `urbi-*` reais; cada nó do JSON traz o campo `primitivo` |

### 8.3 Como as referências foram geradas

`specs/telas/rodada5/montar.mjs` junta os fontes de `specs/telas/rodada5/telas/`, abre a homologação pelo Playwright,
monta cada tela dentro da área da app com os componentes da plataforma, no tema padrão dela (`urbiverso`, escuro), e grava a imagem e as medidas
(`--referencias`). É só leitura: as chamadas que gravariam algo na instância são barradas. As pendências visuais
(o que a plataforma não tem e o substituto usado) estão em `specs/plano_rodada5.md` § 9 e em
`specs/telas/rodada5/README.md`.

### 8.4 Conferência visual na versão 4 (complementa a seção 6)

Para tela implementada pela rodada 5, depois da aprovação: (a) as duas colunas na forma indicada no roteiro da tela,
com as larguras do JSON; no celular, uma coluna na ordem destaque, principal, lateral; (b) a (e) como na seção 6; e
mais (f) o cabeçalho com Buscar, Assistente e Criar; (g) no máximo uma fileira de filtros, quatro cartões na coluna principal e três na lateral;
(h) uma captura no esquema claro.

**Como capturar.** `apps/portal_corretor/scripts/conferencia-visual/capturar.mjs` tem a lista das telas `R5-*` (nome da
referência e endereço), nos dois tamanhos, salvo as de um tamanho só; as `R5-Estado-*` são puladas. Com `--frontend`, ele abre a homologação com o `frontend/index.js` compilado
da sua branch no lugar do instalado, só dentro do navegador da captura: nada é instalado, e toda chamada do navegador à
`/api/` que não seja GET ou HEAD é barrada (service workers ficam bloqueados). GET não é barrado, e há leitura que grava:
as etapas e abordagens padrão do funil numa conta que não as tem, a lista de documentos de um negócio ainda sem ela e a
consulta à IA da mensagem sugerida. Por isso use uma conta de demonstração já preparada. As
rotas são as da versão instalada: tela que depende de rota nova da mesma branch não se confere assim.

    cd apps/portal_corretor && pnpm build
    CONTA=<id da conta demo> node scripts/conferencia-visual/capturar.mjs pinguim <pasta> R5-Clientes= --frontend --esquema escuro
