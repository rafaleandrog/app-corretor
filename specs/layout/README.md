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
