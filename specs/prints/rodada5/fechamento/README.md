# Rodada 5 (#467): conferência visual de todas as telas

Feita em 24/12/2026 na homologação (`pinguim`, conta demo 7, só leitura: só GET passou), com o frontend da branch
servido no lugar do instalado (`scripts/conferencia-visual/capturar.mjs … --frontend`), no computador (1440) e no
celular (390), nos esquemas escuro e claro. Nada foi instalado, gravado nem enviado. Aberta a aba Conversa da ficha, o
app pede por GET a mensagem sugerida, o que pode consultar a IA da homologação.

**Como foi feito o que a conta demo não alcança:**

- **Nomes:** o nome de pessoa real que a conta demo mostra na Página foi trocado por "Corretor Exemplo" (e as iniciais
  por "CE") só no navegador da captura (`TROCAR`). Os demais nomes, telefones e valores são os fictícios da conta demo.
- **Negociador humano** (`…-sim-negociador-…`): uma cópia do frontend compilada para se apresentar só com o papel
  `negociador`, e a resposta das negociações trocada no navegador (`SIMULAR`) para "conduzida por" um nome fictício. O
  que barra de verdade é o backend, coberto por teste.
- **Carregando, erro e vazio** (`R5-Estado-…-sim-…`): a resposta de `GET /contatos` retida, trocada por erro 500 ou por
  lista vazia, sobre a tela Clientes.

**Conferido em toda tela:** nada passa da borda a 390 px (medido pelo script, fora das rolagens próprias: quadro do
Funil e abas da ficha); um título só; nenhum erro no console. As duas exceções esperadas: na Página no computador a
prévia tem o título da própria página pública dentro dela (não é um segundo título da tela); no estado de erro
simulado o app registra o erro no console. A aba Conversa pede a mensagem sugerida e recebe 404 `SEM_ABORDAGEM` quando
o contato não tem negócio aberto; a tela trata em silêncio.

**Defeito achado e consertado aqui:** em Ajustes › Agentes, o atalho "Ver em Para você", ao lado de "1 negociação
esperando você", podia levar a uma tela vazia: o número conta toda negociação que espera o corretor, e Para você só tem
a decisão quando o Negociador conectado passou a decisão a você. O atalho agora é **Ver nas Negociações** e, com alguma
esperando, abre a lista no filtro **Aguardando você**.

**Fora das capturas:** `R5-Conversas` é recurso congelado (o endereço leva a Clientes). `R5-Assistente` mostra a
conversa vazia: a referência tem uma ação proposta pela IA, que só nasce de um envio (bloqueado na captura).

**Capturas das pastas de cada issue:** foram refeitas aqui as telas que a conta demo alcança (entre elas Início,
Tarefas e agenda, Conversão, Novo cliente, Importar sem arquivo, Negócio, Estúdio, Agentes e Negociador). Não foram
refeitos, e continuam valendo os das pastas antigas:

- o primeiro uso de conta vazia (`R5-10/`), porque a conta demo não é nova; a captura de lá é simulada;
- Para você com decisões (`R5-12/`), porque a conta demo não tem decisão;
- a prévia e o relatório do Importar (`R5-15/`), porque a captura não envia arquivo; são anteriores a dois ajustes da
  revisão (a frase que cita o Google Planilhas e, no celular, a prévia sem os rótulos "Contato" e "O que acontece");
- os estados simulados do Negócio (`R5-16/`; a visão do negociador humano foi capturada aqui) e do Estúdio
  (`R5-19/`), anteriores aos ajustes da revisão de cada PR.

Dez capturas de `R5-20/`, três de `R5-21/` e duas de `R5-14/` mostravam nome de pessoa real e foram trocadas, com o
mesmo nome de arquivo, pela captura equivalente desta pasta (conta de exemplo).

**Diferenças gerais (valem para todas):** o cabeçalho tem o seletor **Conta**, porque quem capturou atende várias
contas, e por isso tudo começa cerca de 12 px mais baixo; os dados são os da conta demo, sem os números, fotos e
histórico que a referência inventa; a captura do computador tem a altura da janela, com o espaço vazio embaixo.


## Início

### Início · Hoje

Primeiros passos 3 de 5 e sem visitas medidas na conta demo; agenda vazia.

| | Referência R5 | Escuro | Claro |
|---|---|---|---|
| Computador | <a href="../../../layout/png/R5-Inicio-computador.png"><img src="../../../layout/png/R5-Inicio-computador.png" width="300"></a> | <a href="R5-Inicio-computador-escuro.png"><img src="R5-Inicio-computador-escuro.png" width="300"></a> | <a href="R5-Inicio-computador-claro.png"><img src="R5-Inicio-computador-claro.png" width="300"></a> |
| Celular | <a href="../../../layout/png/R5-Inicio.png"><img src="../../../layout/png/R5-Inicio.png" width="160"></a> | <a href="R5-Inicio-escuro.png"><img src="R5-Inicio-escuro.png" width="160"></a> | <a href="R5-Inicio-claro.png"><img src="R5-Inicio-claro.png" width="160"></a> |

### Início · primeiro uso

A conta demo não é nova: é a mesma tela do Início (o primeiro uso de conta vazia está em `R5-10/`).

| | Referência R5 | Escuro | Claro |
|---|---|---|---|
| Computador | <a href="../../../layout/png/R5-Inicio-primeiro-uso-computador.png"><img src="../../../layout/png/R5-Inicio-primeiro-uso-computador.png" width="300"></a> | <a href="R5-Inicio-primeiro-uso-computador-escuro.png"><img src="R5-Inicio-primeiro-uso-computador-escuro.png" width="300"></a> | <a href="R5-Inicio-primeiro-uso-computador-claro.png"><img src="R5-Inicio-primeiro-uso-computador-claro.png" width="300"></a> |
| Celular | <a href="../../../layout/png/R5-Inicio-primeiro-uso.png"><img src="../../../layout/png/R5-Inicio-primeiro-uso.png" width="160"></a> | <a href="R5-Inicio-primeiro-uso-escuro.png"><img src="R5-Inicio-primeiro-uso-escuro.png" width="160"></a> | <a href="R5-Inicio-primeiro-uso-claro.png"><img src="R5-Inicio-primeiro-uso-claro.png" width="160"></a> |

### Início · Tarefas e agenda

As tarefas da conta demo estão todas atrasadas; sem os grupos Hoje, Amanhã e Depois.

| | Referência R5 | Escuro | Claro |
|---|---|---|---|
| Computador | <a href="../../../layout/png/R5-Inicio-tarefas-computador.png"><img src="../../../layout/png/R5-Inicio-tarefas-computador.png" width="300"></a> | <a href="R5-Inicio-tarefas-computador-escuro.png"><img src="R5-Inicio-tarefas-computador-escuro.png" width="300"></a> | <a href="R5-Inicio-tarefas-computador-claro.png"><img src="R5-Inicio-tarefas-computador-claro.png" width="300"></a> |
| Celular | <a href="../../../layout/png/R5-Inicio-tarefas.png"><img src="../../../layout/png/R5-Inicio-tarefas.png" width="160"></a> | <a href="R5-Inicio-tarefas-escuro.png"><img src="R5-Inicio-tarefas-escuro.png" width="160"></a> | <a href="R5-Inicio-tarefas-claro.png"><img src="R5-Inicio-tarefas-claro.png" width="160"></a> |

### Início · Conversão

"poucos casos" no lugar das porcentagens (poucos dados); o gráfico semanal não filtra por imóvel nem tipo (pendência R5-11).

| | Referência R5 | Escuro | Claro |
|---|---|---|---|
| Computador | <a href="../../../layout/png/R5-Inicio-conversao-computador.png"><img src="../../../layout/png/R5-Inicio-conversao-computador.png" width="300"></a> | <a href="R5-Inicio-conversao-computador-escuro.png"><img src="R5-Inicio-conversao-computador-escuro.png" width="300"></a> | <a href="R5-Inicio-conversao-computador-claro.png"><img src="R5-Inicio-conversao-computador-claro.png" width="300"></a> |
| Celular | <a href="../../../layout/png/R5-Inicio-conversao.png"><img src="../../../layout/png/R5-Inicio-conversao.png" width="160"></a> | <a href="R5-Inicio-conversao-escuro.png"><img src="R5-Inicio-conversao-escuro.png" width="160"></a> | <a href="R5-Inicio-conversao-claro.png"><img src="R5-Inicio-conversao-claro.png" width="160"></a> |


## Para você

### Para você

A conta demo não tem decisão de agente: estado vazio. Com decisões, a tela é a conferida em `R5-12/`.

| | Referência R5 | Escuro | Claro |
|---|---|---|---|
| Computador | <a href="../../../layout/png/R5-Para-voce-computador.png"><img src="../../../layout/png/R5-Para-voce-computador.png" width="300"></a> | <a href="R5-Para-voce-computador-escuro.png"><img src="R5-Para-voce-computador-escuro.png" width="300"></a> | <a href="R5-Para-voce-computador-claro.png"><img src="R5-Para-voce-computador-claro.png" width="300"></a> |
| Celular | <a href="../../../layout/png/R5-Para-voce.png"><img src="../../../layout/png/R5-Para-voce.png" width="160"></a> | <a href="R5-Para-voce-escuro.png"><img src="R5-Para-voce-escuro.png" width="160"></a> | <a href="R5-Para-voce-claro.png"><img src="R5-Para-voce-claro.png" width="160"></a> |

### Para você · a decisão (celular)

Idem.

| | Referência R5 | Escuro | Claro |
|---|---|---|---|
| Celular | <a href="../../../layout/png/R5-Para-voce-decisao.png"><img src="../../../layout/png/R5-Para-voce-decisao.png" width="160"></a> | <a href="R5-Para-voce-decisao-escuro.png"><img src="R5-Para-voce-decisao-escuro.png" width="160"></a> | <a href="R5-Para-voce-decisao-claro.png"><img src="R5-Para-voce-decisao-claro.png" width="160"></a> |

### Para você · feito

Idem.

| | Referência R5 | Escuro | Claro |
|---|---|---|---|
| Computador | <a href="../../../layout/png/R5-Para-voce-feito-computador.png"><img src="../../../layout/png/R5-Para-voce-feito-computador.png" width="300"></a> | <a href="R5-Para-voce-feito-computador-escuro.png"><img src="R5-Para-voce-feito-computador-escuro.png" width="300"></a> | <a href="R5-Para-voce-feito-computador-claro.png"><img src="R5-Para-voce-feito-computador-claro.png" width="300"></a> |
| Celular | <a href="../../../layout/png/R5-Para-voce-feito.png"><img src="../../../layout/png/R5-Para-voce-feito.png" width="160"></a> | <a href="R5-Para-voce-feito-escuro.png"><img src="R5-Para-voce-feito-escuro.png" width="160"></a> | <a href="R5-Para-voce-feito-claro.png"><img src="R5-Para-voce-feito-claro.png" width="160"></a> |


## Clientes

### Lista

"O que procura" e "Próximo passo" vazios (conta demo); rótulo "Buscar cliente" visível (regra do #192).

| | Referência R5 | Escuro | Claro |
|---|---|---|---|
| Computador | <a href="../../../layout/png/R5-Clientes-computador.png"><img src="../../../layout/png/R5-Clientes-computador.png" width="300"></a> | <a href="R5-Clientes-computador-escuro.png"><img src="R5-Clientes-computador-escuro.png" width="300"></a> | <a href="R5-Clientes-computador-claro.png"><img src="R5-Clientes-computador-claro.png" width="300"></a> |
| Celular | <a href="../../../layout/png/R5-Clientes.png"><img src="../../../layout/png/R5-Clientes.png" width="160"></a> | <a href="R5-Clientes-escuro.png"><img src="R5-Clientes-escuro.png" width="160"></a> | <a href="R5-Clientes-claro.png"><img src="R5-Clientes-claro.png" width="160"></a> |

### Funil

O cartão mostra o título do negócio, não o imóvel (rota, pendência R5-13).

| | Referência R5 | Escuro | Claro |
|---|---|---|---|
| Computador | <a href="../../../layout/png/R5-Clientes-funil-computador.png"><img src="../../../layout/png/R5-Clientes-funil-computador.png" width="300"></a> | <a href="R5-Clientes-funil-computador-escuro.png"><img src="R5-Clientes-funil-computador-escuro.png" width="300"></a> | <a href="R5-Clientes-funil-computador-claro.png"><img src="R5-Clientes-funil-computador-claro.png" width="300"></a> |
| Celular | <a href="../../../layout/png/R5-Clientes-funil.png"><img src="../../../layout/png/R5-Clientes-funil.png" width="160"></a> | <a href="R5-Clientes-funil-escuro.png"><img src="R5-Clientes-funil-escuro.png" width="160"></a> | <a href="R5-Clientes-funil-claro.png"><img src="R5-Clientes-funil-claro.png" width="160"></a> |

### Negociações

Sem prazo nas linhas (dado).

| | Referência R5 | Escuro | Claro |
|---|---|---|---|
| Computador | <a href="../../../layout/png/R5-Clientes-negociacoes-computador.png"><img src="../../../layout/png/R5-Clientes-negociacoes-computador.png" width="300"></a> | <a href="R5-Clientes-negociacoes-computador-escuro.png"><img src="R5-Clientes-negociacoes-computador-escuro.png" width="300"></a> | <a href="R5-Clientes-negociacoes-computador-claro.png"><img src="R5-Clientes-negociacoes-computador-claro.png" width="300"></a> |
| Celular | <a href="../../../layout/png/R5-Clientes-negociacoes.png"><img src="../../../layout/png/R5-Clientes-negociacoes.png" width="160"></a> | <a href="R5-Clientes-negociacoes-escuro.png"><img src="R5-Clientes-negociacoes-escuro.png" width="160"></a> | <a href="R5-Clientes-negociacoes-claro.png"><img src="R5-Clientes-negociacoes-claro.png" width="160"></a> |

### Importar

Sem arquivo escolhido (a captura não envia arquivo); a prévia está em `testes/` e em `R5-15/`.

| | Referência R5 | Escuro | Claro |
|---|---|---|---|
| Computador | <a href="../../../layout/png/R5-Importar-computador.png"><img src="../../../layout/png/R5-Importar-computador.png" width="300"></a> | <a href="R5-Importar-computador-escuro.png"><img src="R5-Importar-computador-escuro.png" width="300"></a> | <a href="R5-Importar-computador-claro.png"><img src="R5-Importar-computador-claro.png" width="300"></a> |
| Celular | <a href="../../../layout/png/R5-Importar.png"><img src="../../../layout/png/R5-Importar.png" width="160"></a> | <a href="R5-Importar-escuro.png"><img src="R5-Importar-escuro.png" width="160"></a> | <a href="R5-Importar-claro.png"><img src="R5-Importar-claro.png" width="160"></a> |


## Ficha e Negócio

### Ficha · Visão geral

Sem "o que procura", imóvel em foco e próxima visita (dado).

| | Referência R5 | Escuro | Claro |
|---|---|---|---|
| Computador | <a href="../../../layout/png/R5-Cliente-computador.png"><img src="../../../layout/png/R5-Cliente-computador.png" width="300"></a> | <a href="R5-Cliente-computador-escuro.png"><img src="R5-Cliente-computador-escuro.png" width="300"></a> | <a href="R5-Cliente-computador-claro.png"><img src="R5-Cliente-computador-claro.png" width="300"></a> |
| Celular | <a href="../../../layout/png/R5-Cliente.png"><img src="../../../layout/png/R5-Cliente.png" width="160"></a> | <a href="R5-Cliente-escuro.png"><img src="R5-Cliente-escuro.png" width="160"></a> | <a href="R5-Cliente-claro.png"><img src="R5-Cliente-claro.png" width="160"></a> |

### Ficha · Atividade

Dado.

| | Referência R5 | Escuro | Claro |
|---|---|---|---|
| Computador | <a href="../../../layout/png/R5-Cliente-atividade-computador.png"><img src="../../../layout/png/R5-Cliente-atividade-computador.png" width="300"></a> | <a href="R5-Cliente-atividade-computador-escuro.png"><img src="R5-Cliente-atividade-computador-escuro.png" width="300"></a> | <a href="R5-Cliente-atividade-computador-claro.png"><img src="R5-Cliente-atividade-computador-claro.png" width="300"></a> |
| Celular | <a href="../../../layout/png/R5-Cliente-atividade.png"><img src="../../../layout/png/R5-Cliente-atividade.png" width="160"></a> | <a href="R5-Cliente-atividade-escuro.png"><img src="R5-Cliente-atividade-escuro.png" width="160"></a> | <a href="R5-Cliente-atividade-claro.png"><img src="R5-Cliente-atividade-claro.png" width="160"></a> |

### Ficha · Conversa

WhatsApp não conectado: aviso no alto e envio pelo celular.

| | Referência R5 | Escuro | Claro |
|---|---|---|---|
| Computador | <a href="../../../layout/png/R5-Cliente-conversa-computador.png"><img src="../../../layout/png/R5-Cliente-conversa-computador.png" width="300"></a> | <a href="R5-Cliente-conversa-computador-escuro.png"><img src="R5-Cliente-conversa-computador-escuro.png" width="300"></a> | <a href="R5-Cliente-conversa-computador-claro.png"><img src="R5-Cliente-conversa-computador-claro.png" width="300"></a> |
| Celular | <a href="../../../layout/png/R5-Cliente-conversa.png"><img src="../../../layout/png/R5-Cliente-conversa.png" width="160"></a> | <a href="R5-Cliente-conversa-escuro.png"><img src="R5-Cliente-conversa-escuro.png" width="160"></a> | <a href="R5-Cliente-conversa-claro.png"><img src="R5-Cliente-conversa-claro.png" width="160"></a> |

### Ficha · Dados

Dado.

| | Referência R5 | Escuro | Claro |
|---|---|---|---|
| Computador | <a href="../../../layout/png/R5-Cliente-dados-computador.png"><img src="../../../layout/png/R5-Cliente-dados-computador.png" width="300"></a> | <a href="R5-Cliente-dados-computador-escuro.png"><img src="R5-Cliente-dados-computador-escuro.png" width="300"></a> | <a href="R5-Cliente-dados-computador-claro.png"><img src="R5-Cliente-dados-computador-claro.png" width="300"></a> |
| Celular | <a href="../../../layout/png/R5-Cliente-dados.png"><img src="../../../layout/png/R5-Cliente-dados.png" width="160"></a> | <a href="R5-Cliente-dados-escuro.png"><img src="R5-Cliente-dados-escuro.png" width="160"></a> | <a href="R5-Cliente-dados-claro.png"><img src="R5-Cliente-dados-claro.png" width="160"></a> |

### Ficha · Imóveis

Sem perfil de busca, "combinam" fica vazio.

| | Referência R5 | Escuro | Claro |
|---|---|---|---|
| Computador | <a href="../../../layout/png/R5-Cliente-imoveis-computador.png"><img src="../../../layout/png/R5-Cliente-imoveis-computador.png" width="300"></a> | <a href="R5-Cliente-imoveis-computador-escuro.png"><img src="R5-Cliente-imoveis-computador-escuro.png" width="300"></a> | <a href="R5-Cliente-imoveis-computador-claro.png"><img src="R5-Cliente-imoveis-computador-claro.png" width="300"></a> |
| Celular | <a href="../../../layout/png/R5-Cliente-imoveis.png"><img src="../../../layout/png/R5-Cliente-imoveis.png" width="160"></a> | <a href="R5-Cliente-imoveis-escuro.png"><img src="R5-Cliente-imoveis-escuro.png" width="160"></a> | <a href="R5-Cliente-imoveis-claro.png"><img src="R5-Cliente-imoveis-claro.png" width="160"></a> |

### Ficha · Negócio

Dado.

| | Referência R5 | Escuro | Claro |
|---|---|---|---|
| Computador | <a href="../../../layout/png/R5-Cliente-negocio-computador.png"><img src="../../../layout/png/R5-Cliente-negocio-computador.png" width="300"></a> | <a href="R5-Cliente-negocio-computador-escuro.png"><img src="R5-Cliente-negocio-computador-escuro.png" width="300"></a> | <a href="R5-Cliente-negocio-computador-claro.png"><img src="R5-Cliente-negocio-computador-claro.png" width="300"></a> |
| Celular | <a href="../../../layout/png/R5-Cliente-negocio.png"><img src="../../../layout/png/R5-Cliente-negocio.png" width="160"></a> | <a href="R5-Cliente-negocio-escuro.png"><img src="R5-Cliente-negocio-escuro.png" width="160"></a> | <a href="R5-Cliente-negocio-claro.png"><img src="R5-Cliente-negocio-claro.png" width="160"></a> |

### Negócio

Alvo, mínimo e BATNA escondidos; diferenças já registradas em `R5-16/`.

| | Referência R5 | Escuro | Claro |
|---|---|---|---|
| Computador | <a href="../../../layout/png/R5-Negocio-computador.png"><img src="../../../layout/png/R5-Negocio-computador.png" width="300"></a> | <a href="R5-Negocio-computador-escuro.png"><img src="R5-Negocio-computador-escuro.png" width="300"></a> | <a href="R5-Negocio-computador-claro.png"><img src="R5-Negocio-computador-claro.png" width="300"></a> |
| Celular | <a href="../../../layout/png/R5-Negocio.png"><img src="../../../layout/png/R5-Negocio.png" width="160"></a> | <a href="R5-Negocio-escuro.png"><img src="R5-Negocio-escuro.png" width="160"></a> | <a href="R5-Negocio-claro.png"><img src="R5-Negocio-claro.png" width="160"></a> |


## Imóveis

### Carteira

Sem fotos nem visitas na conta demo; miniatura depende da plataforma (pedido 44).

| | Referência R5 | Escuro | Claro |
|---|---|---|---|
| Computador | <a href="../../../layout/png/R5-Imoveis-computador.png"><img src="../../../layout/png/R5-Imoveis-computador.png" width="300"></a> | <a href="R5-Imoveis-computador-escuro.png"><img src="R5-Imoveis-computador-escuro.png" width="300"></a> | <a href="R5-Imoveis-computador-claro.png"><img src="R5-Imoveis-computador-claro.png" width="300"></a> |
| Celular | <a href="../../../layout/png/R5-Imoveis.png"><img src="../../../layout/png/R5-Imoveis.png" width="160"></a> | <a href="R5-Imoveis-escuro.png"><img src="R5-Imoveis-escuro.png" width="160"></a> | <a href="R5-Imoveis-claro.png"><img src="R5-Imoveis-claro.png" width="160"></a> |

### Ficha do imóvel

Aberto um rascunho sem fotos; "Visitas à ficha" e "Contatos" dependem de rota (pendência R5-17).

| | Referência R5 | Escuro | Claro |
|---|---|---|---|
| Computador | <a href="../../../layout/png/R5-Imovel-computador.png"><img src="../../../layout/png/R5-Imovel-computador.png" width="300"></a> | <a href="R5-Imovel-computador-escuro.png"><img src="R5-Imovel-computador-escuro.png" width="300"></a> | <a href="R5-Imovel-computador-claro.png"><img src="R5-Imovel-computador-claro.png" width="300"></a> |
| Celular | <a href="../../../layout/png/R5-Imovel.png"><img src="../../../layout/png/R5-Imovel.png" width="160"></a> | <a href="R5-Imovel-escuro.png"><img src="R5-Imovel-escuro.png" width="160"></a> | <a href="R5-Imovel-claro.png"><img src="R5-Imovel-claro.png" width="160"></a> |

### Ficha · Arquivos

Sem arquivos (dado).

| | Referência R5 | Escuro | Claro |
|---|---|---|---|
| Computador | <a href="../../../layout/png/R5-Imovel-arquivos-computador.png"><img src="../../../layout/png/R5-Imovel-arquivos-computador.png" width="300"></a> | <a href="R5-Imovel-arquivos-computador-escuro.png"><img src="R5-Imovel-arquivos-computador-escuro.png" width="300"></a> | <a href="R5-Imovel-arquivos-computador-claro.png"><img src="R5-Imovel-arquivos-computador-claro.png" width="300"></a> |
| Celular | <a href="../../../layout/png/R5-Imovel-arquivos.png"><img src="../../../layout/png/R5-Imovel-arquivos.png" width="160"></a> | <a href="R5-Imovel-arquivos-escuro.png"><img src="R5-Imovel-arquivos-escuro.png" width="160"></a> | <a href="R5-Imovel-arquivos-claro.png"><img src="R5-Imovel-arquivos-claro.png" width="160"></a> |

### Ficha · Interessados

Sem interessados (dado).

| | Referência R5 | Escuro | Claro |
|---|---|---|---|
| Computador | <a href="../../../layout/png/R5-Imovel-interessados-computador.png"><img src="../../../layout/png/R5-Imovel-interessados-computador.png" width="300"></a> | <a href="R5-Imovel-interessados-computador-escuro.png"><img src="R5-Imovel-interessados-computador-escuro.png" width="300"></a> | <a href="R5-Imovel-interessados-computador-claro.png"><img src="R5-Imovel-interessados-computador-claro.png" width="300"></a> |
| Celular | <a href="../../../layout/png/R5-Imovel-interessados.png"><img src="../../../layout/png/R5-Imovel-interessados.png" width="160"></a> | <a href="R5-Imovel-interessados-escuro.png"><img src="R5-Imovel-interessados-escuro.png" width="160"></a> | <a href="R5-Imovel-interessados-claro.png"><img src="R5-Imovel-interessados-claro.png" width="160"></a> |

### Ficha · Reservado

Sem proprietário nem autorização (dado).

| | Referência R5 | Escuro | Claro |
|---|---|---|---|
| Computador | <a href="../../../layout/png/R5-Imovel-reservado-computador.png"><img src="../../../layout/png/R5-Imovel-reservado-computador.png" width="300"></a> | <a href="R5-Imovel-reservado-computador-escuro.png"><img src="R5-Imovel-reservado-computador-escuro.png" width="300"></a> | <a href="R5-Imovel-reservado-computador-claro.png"><img src="R5-Imovel-reservado-computador-claro.png" width="300"></a> |
| Celular | <a href="../../../layout/png/R5-Imovel-reservado.png"><img src="../../../layout/png/R5-Imovel-reservado.png" width="160"></a> | <a href="R5-Imovel-reservado-escuro.png"><img src="R5-Imovel-reservado-escuro.png" width="160"></a> | <a href="R5-Imovel-reservado-claro.png"><img src="R5-Imovel-reservado-claro.png" width="160"></a> |

### Novo imóvel

Formulário em branco; a referência mostra um preenchido.

| | Referência R5 | Escuro | Claro |
|---|---|---|---|
| Computador | <a href="../../../layout/png/R5-Novo-imovel-computador.png"><img src="../../../layout/png/R5-Novo-imovel-computador.png" width="300"></a> | <a href="R5-Novo-imovel-computador-escuro.png"><img src="R5-Novo-imovel-computador-escuro.png" width="300"></a> | <a href="R5-Novo-imovel-computador-claro.png"><img src="R5-Novo-imovel-computador-claro.png" width="300"></a> |
| Celular | <a href="../../../layout/png/R5-Novo-imovel.png"><img src="../../../layout/png/R5-Novo-imovel.png" width="160"></a> | <a href="R5-Novo-imovel-escuro.png"><img src="R5-Novo-imovel-escuro.png" width="160"></a> | <a href="R5-Novo-imovel-claro.png"><img src="R5-Novo-imovel-claro.png" width="160"></a> |


## Estúdio e Página

### Estúdio

Nenhuma peça escolhida ("Escolha uma peça na lista"); a referência mostra uma aberta.

| | Referência R5 | Escuro | Claro |
|---|---|---|---|
| Computador | <a href="../../../layout/png/R5-Estudio-computador.png"><img src="../../../layout/png/R5-Estudio-computador.png" width="300"></a> | <a href="R5-Estudio-computador-escuro.png"><img src="R5-Estudio-computador-escuro.png" width="300"></a> | <a href="R5-Estudio-computador-claro.png"><img src="R5-Estudio-computador-claro.png" width="300"></a> |
| Celular | <a href="../../../layout/png/R5-Estudio.png"><img src="../../../layout/png/R5-Estudio.png" width="160"></a> | <a href="R5-Estudio-escuro.png"><img src="R5-Estudio-escuro.png" width="160"></a> | <a href="R5-Estudio-claro.png"><img src="R5-Estudio-claro.png" width="160"></a> |

### Peça aberta (celular)

Peça sem arte; Instagram não conectado.

| | Referência R5 | Escuro | Claro |
|---|---|---|---|
| Celular | <a href="../../../layout/png/R5-Estudio-peca.png"><img src="../../../layout/png/R5-Estudio-peca.png" width="160"></a> | <a href="R5-Estudio-peca-escuro.png"><img src="R5-Estudio-peca-escuro.png" width="160"></a> | <a href="R5-Estudio-peca-claro.png"><img src="R5-Estudio-peca-claro.png" width="160"></a> |

### Nova peça

Sem imóvel escolhido.

| | Referência R5 | Escuro | Claro |
|---|---|---|---|
| Computador | <a href="../../../layout/png/R5-Nova-peca-computador.png"><img src="../../../layout/png/R5-Nova-peca-computador.png" width="300"></a> | <a href="R5-Nova-peca-computador-escuro.png"><img src="R5-Nova-peca-computador-escuro.png" width="300"></a> | <a href="R5-Nova-peca-computador-claro.png"><img src="R5-Nova-peca-computador-claro.png" width="300"></a> |
| Celular | <a href="../../../layout/png/R5-Nova-peca.png"><img src="../../../layout/png/R5-Nova-peca.png" width="160"></a> | <a href="R5-Nova-peca-escuro.png"><img src="R5-Nova-peca-escuro.png" width="160"></a> | <a href="R5-Nova-peca-claro.png"><img src="R5-Nova-peca-claro.png" width="160"></a> |

### Página · Conteúdo

A prévia usa o visual que a conta demo escolheu (claro), não o Miami da referência.

| | Referência R5 | Escuro | Claro |
|---|---|---|---|
| Computador | <a href="../../../layout/png/R5-Pagina-conteudo-computador.png"><img src="../../../layout/png/R5-Pagina-conteudo-computador.png" width="300"></a> | <a href="R5-Pagina-conteudo-computador-escuro.png"><img src="R5-Pagina-conteudo-computador-escuro.png" width="300"></a> | <a href="R5-Pagina-conteudo-computador-claro.png"><img src="R5-Pagina-conteudo-computador-claro.png" width="300"></a> |
| Celular | <a href="../../../layout/png/R5-Pagina-conteudo.png"><img src="../../../layout/png/R5-Pagina-conteudo.png" width="160"></a> | <a href="R5-Pagina-conteudo-escuro.png"><img src="R5-Pagina-conteudo-escuro.png" width="160"></a> | <a href="R5-Pagina-conteudo-claro.png"><img src="R5-Pagina-conteudo-claro.png" width="160"></a> |

### Página · Aparência

Idem.

| | Referência R5 | Escuro | Claro |
|---|---|---|---|
| Computador | <a href="../../../layout/png/R5-Pagina-aparencia-computador.png"><img src="../../../layout/png/R5-Pagina-aparencia-computador.png" width="300"></a> | <a href="R5-Pagina-aparencia-computador-escuro.png"><img src="R5-Pagina-aparencia-computador-escuro.png" width="300"></a> | <a href="R5-Pagina-aparencia-computador-claro.png"><img src="R5-Pagina-aparencia-computador-claro.png" width="300"></a> |
| Celular | <a href="../../../layout/png/R5-Pagina-aparencia.png"><img src="../../../layout/png/R5-Pagina-aparencia.png" width="160"></a> | <a href="R5-Pagina-aparencia-escuro.png"><img src="R5-Pagina-aparencia-escuro.png" width="160"></a> | <a href="R5-Pagina-aparencia-claro.png"><img src="R5-Pagina-aparencia-claro.png" width="160"></a> |

### Página · Números

Sem visitas medidas: sem mapa de horários nem fontes.

| | Referência R5 | Escuro | Claro |
|---|---|---|---|
| Computador | <a href="../../../layout/png/R5-Pagina-numeros-computador.png"><img src="../../../layout/png/R5-Pagina-numeros-computador.png" width="300"></a> | <a href="R5-Pagina-numeros-computador-escuro.png"><img src="R5-Pagina-numeros-computador-escuro.png" width="300"></a> | <a href="R5-Pagina-numeros-computador-claro.png"><img src="R5-Pagina-numeros-computador-claro.png" width="300"></a> |
| Celular | <a href="../../../layout/png/R5-Pagina-numeros.png"><img src="../../../layout/png/R5-Pagina-numeros.png" width="160"></a> | <a href="R5-Pagina-numeros-escuro.png"><img src="R5-Pagina-numeros-escuro.png" width="160"></a> | <a href="R5-Pagina-numeros-claro.png"><img src="R5-Pagina-numeros-claro.png" width="160"></a> |

### Página · Endereço

Dado.

| | Referência R5 | Escuro | Claro |
|---|---|---|---|
| Computador | <a href="../../../layout/png/R5-Pagina-endereco-computador.png"><img src="../../../layout/png/R5-Pagina-endereco-computador.png" width="300"></a> | <a href="R5-Pagina-endereco-computador-escuro.png"><img src="R5-Pagina-endereco-computador-escuro.png" width="300"></a> | <a href="R5-Pagina-endereco-computador-claro.png"><img src="R5-Pagina-endereco-computador-claro.png" width="300"></a> |
| Celular | <a href="../../../layout/png/R5-Pagina-endereco.png"><img src="../../../layout/png/R5-Pagina-endereco.png" width="160"></a> | <a href="R5-Pagina-endereco-escuro.png"><img src="R5-Pagina-endereco-escuro.png" width="160"></a> | <a href="R5-Pagina-endereco-claro.png"><img src="R5-Pagina-endereco-claro.png" width="160"></a> |


## Ajustes

### Ajustes · Seu perfil (no celular, o menu)

Dado; a conta demo não tem foto nem logo.

| | Referência R5 | Escuro | Claro |
|---|---|---|---|
| Computador | <a href="../../../layout/png/R5-Ajustes-computador.png"><img src="../../../layout/png/R5-Ajustes-computador.png" width="300"></a> | <a href="R5-Ajustes-computador-escuro.png"><img src="R5-Ajustes-computador-escuro.png" width="300"></a> | <a href="R5-Ajustes-computador-claro.png"><img src="R5-Ajustes-computador-claro.png" width="300"></a> |
| Celular | <a href="../../../layout/png/R5-Ajustes.png"><img src="../../../layout/png/R5-Ajustes.png" width="160"></a> | <a href="R5-Ajustes-escuro.png"><img src="R5-Ajustes-escuro.png" width="160"></a> | <a href="R5-Ajustes-claro.png"><img src="R5-Ajustes-claro.png" width="160"></a> |

### Seu perfil (celular)

Dado.

| | Referência R5 | Escuro | Claro |
|---|---|---|---|
| Celular | <a href="../../../layout/png/R5-Ajustes-perfil.png"><img src="../../../layout/png/R5-Ajustes-perfil.png" width="160"></a> | <a href="R5-Ajustes-perfil-escuro.png"><img src="R5-Ajustes-perfil-escuro.png" width="160"></a> | <a href="R5-Ajustes-perfil-claro.png"><img src="R5-Ajustes-perfil-claro.png" width="160"></a> |

### Horário

Dado.

| | Referência R5 | Escuro | Claro |
|---|---|---|---|
| Computador | <a href="../../../layout/png/R5-Ajustes-horario-computador.png"><img src="../../../layout/png/R5-Ajustes-horario-computador.png" width="300"></a> | <a href="R5-Ajustes-horario-computador-escuro.png"><img src="R5-Ajustes-horario-computador-escuro.png" width="300"></a> | <a href="R5-Ajustes-horario-computador-claro.png"><img src="R5-Ajustes-horario-computador-claro.png" width="300"></a> |
| Celular | <a href="../../../layout/png/R5-Ajustes-horario.png"><img src="../../../layout/png/R5-Ajustes-horario.png" width="160"></a> | <a href="R5-Ajustes-horario-escuro.png"><img src="R5-Ajustes-horario-escuro.png" width="160"></a> | <a href="R5-Ajustes-horario-claro.png"><img src="R5-Ajustes-horario-claro.png" width="160"></a> |

### Privacidade

Dado.

| | Referência R5 | Escuro | Claro |
|---|---|---|---|
| Computador | <a href="../../../layout/png/R5-Ajustes-privacidade-computador.png"><img src="../../../layout/png/R5-Ajustes-privacidade-computador.png" width="300"></a> | <a href="R5-Ajustes-privacidade-computador-escuro.png"><img src="R5-Ajustes-privacidade-computador-escuro.png" width="300"></a> | <a href="R5-Ajustes-privacidade-computador-claro.png"><img src="R5-Ajustes-privacidade-computador-claro.png" width="300"></a> |
| Celular | <a href="../../../layout/png/R5-Ajustes-privacidade.png"><img src="../../../layout/png/R5-Ajustes-privacidade.png" width="160"></a> | <a href="R5-Ajustes-privacidade-escuro.png"><img src="R5-Ajustes-privacidade-escuro.png" width="160"></a> | <a href="R5-Ajustes-privacidade-claro.png"><img src="R5-Ajustes-privacidade-claro.png" width="160"></a> |

### Agentes

Estados da conta demo; o atalho virou "Ver nas Negociações" (ver acima).

| | Referência R5 | Escuro | Claro |
|---|---|---|---|
| Computador | <a href="../../../layout/png/R5-Ajustes-agentes-computador.png"><img src="../../../layout/png/R5-Ajustes-agentes-computador.png" width="300"></a> | <a href="R5-Ajustes-agentes-computador-escuro.png"><img src="R5-Ajustes-agentes-computador-escuro.png" width="300"></a> | <a href="R5-Ajustes-agentes-computador-claro.png"><img src="R5-Ajustes-agentes-computador-claro.png" width="300"></a> |
| Celular | <a href="../../../layout/png/R5-Ajustes-agentes.png"><img src="../../../layout/png/R5-Ajustes-agentes.png" width="160"></a> | <a href="R5-Ajustes-agentes-escuro.png"><img src="R5-Ajustes-agentes-escuro.png" width="160"></a> | <a href="R5-Ajustes-agentes-claro.png"><img src="R5-Ajustes-agentes-claro.png" width="160"></a> |

### Agente · permissões

Como em `R5-22/`.

| | Referência R5 | Escuro | Claro |
|---|---|---|---|
| Computador | <a href="../../../layout/png/R5-Ajustes-agente-computador.png"><img src="../../../layout/png/R5-Ajustes-agente-computador.png" width="300"></a> | <a href="R5-Ajustes-agente-computador-escuro.png"><img src="R5-Ajustes-agente-computador-escuro.png" width="300"></a> | <a href="R5-Ajustes-agente-computador-claro.png"><img src="R5-Ajustes-agente-computador-claro.png" width="300"></a> |
| Celular | <a href="../../../layout/png/R5-Ajustes-agente.png"><img src="../../../layout/png/R5-Ajustes-agente.png" width="160"></a> | <a href="R5-Ajustes-agente-escuro.png"><img src="R5-Ajustes-agente-escuro.png" width="160"></a> | <a href="R5-Ajustes-agente-claro.png"><img src="R5-Ajustes-agente-claro.png" width="160"></a> |

### Agente · O que faz

Como em `R5-22/`.

| | Referência R5 | Escuro | Claro |
|---|---|---|---|
| Computador | <a href="../../../layout/png/R5-Ajustes-agente-o-que-faz-computador.png"><img src="../../../layout/png/R5-Ajustes-agente-o-que-faz-computador.png" width="300"></a> | <a href="R5-Ajustes-agente-o-que-faz-computador-escuro.png"><img src="R5-Ajustes-agente-o-que-faz-computador-escuro.png" width="300"></a> | <a href="R5-Ajustes-agente-o-que-faz-computador-claro.png"><img src="R5-Ajustes-agente-o-que-faz-computador-claro.png" width="300"></a> |
| Celular | <a href="../../../layout/png/R5-Ajustes-agente-o-que-faz.png"><img src="../../../layout/png/R5-Ajustes-agente-o-que-faz.png" width="160"></a> | <a href="R5-Ajustes-agente-o-que-faz-escuro.png"><img src="R5-Ajustes-agente-o-que-faz-escuro.png" width="160"></a> | <a href="R5-Ajustes-agente-o-que-faz-claro.png"><img src="R5-Ajustes-agente-o-que-faz-claro.png" width="160"></a> |

### Agente · Histórico

Sem conversas (dado).

| | Referência R5 | Escuro | Claro |
|---|---|---|---|
| Computador | <a href="../../../layout/png/R5-Ajustes-agente-historico-computador.png"><img src="../../../layout/png/R5-Ajustes-agente-historico-computador.png" width="300"></a> | <a href="R5-Ajustes-agente-historico-computador-escuro.png"><img src="R5-Ajustes-agente-historico-computador-escuro.png" width="300"></a> | <a href="R5-Ajustes-agente-historico-computador-claro.png"><img src="R5-Ajustes-agente-historico-computador-claro.png" width="300"></a> |
| Celular | <a href="../../../layout/png/R5-Ajustes-agente-historico.png"><img src="../../../layout/png/R5-Ajustes-agente-historico.png" width="160"></a> | <a href="R5-Ajustes-agente-historico-escuro.png"><img src="R5-Ajustes-agente-historico-escuro.png" width="160"></a> | <a href="R5-Ajustes-agente-historico-claro.png"><img src="R5-Ajustes-agente-historico-claro.png" width="160"></a> |

### Negociador · Quando entra

Cartões da permissão e do limite, como em `R5-22/`.

| | Referência R5 | Escuro | Claro |
|---|---|---|---|
| Computador | <a href="../../../layout/png/R5-Ajustes-negociador-computador.png"><img src="../../../layout/png/R5-Ajustes-negociador-computador.png" width="300"></a> | <a href="R5-Ajustes-negociador-computador-escuro.png"><img src="R5-Ajustes-negociador-computador-escuro.png" width="300"></a> | <a href="R5-Ajustes-negociador-computador-claro.png"><img src="R5-Ajustes-negociador-computador-claro.png" width="300"></a> |
| Celular | <a href="../../../layout/png/R5-Ajustes-negociador.png"><img src="../../../layout/png/R5-Ajustes-negociador.png" width="160"></a> | <a href="R5-Ajustes-negociador-escuro.png"><img src="R5-Ajustes-negociador-escuro.png" width="160"></a> | <a href="R5-Ajustes-negociador-claro.png"><img src="R5-Ajustes-negociador-claro.png" width="160"></a> |

### Negociador · Estilo

Cartões de estilo com alturas diferentes (seletor compartilhado).

| | Referência R5 | Escuro | Claro |
|---|---|---|---|
| Computador | <a href="../../../layout/png/R5-Ajustes-negociador-estilo-computador.png"><img src="../../../layout/png/R5-Ajustes-negociador-estilo-computador.png" width="300"></a> | <a href="R5-Ajustes-negociador-estilo-computador-escuro.png"><img src="R5-Ajustes-negociador-estilo-computador-escuro.png" width="300"></a> | <a href="R5-Ajustes-negociador-estilo-computador-claro.png"><img src="R5-Ajustes-negociador-estilo-computador-claro.png" width="300"></a> |
| Celular | <a href="../../../layout/png/R5-Ajustes-negociador-estilo.png"><img src="../../../layout/png/R5-Ajustes-negociador-estilo.png" width="160"></a> | <a href="R5-Ajustes-negociador-estilo-escuro.png"><img src="R5-Ajustes-negociador-estilo-escuro.png" width="160"></a> | <a href="R5-Ajustes-negociador-estilo-claro.png"><img src="R5-Ajustes-negociador-estilo-claro.png" width="160"></a> |

### Negociador · Instruções

Como em `R5-22/`.

| | Referência R5 | Escuro | Claro |
|---|---|---|---|
| Computador | <a href="../../../layout/png/R5-Ajustes-negociador-instrucoes-computador.png"><img src="../../../layout/png/R5-Ajustes-negociador-instrucoes-computador.png" width="300"></a> | <a href="R5-Ajustes-negociador-instrucoes-computador-escuro.png"><img src="R5-Ajustes-negociador-instrucoes-computador-escuro.png" width="300"></a> | <a href="R5-Ajustes-negociador-instrucoes-computador-claro.png"><img src="R5-Ajustes-negociador-instrucoes-computador-claro.png" width="300"></a> |
| Celular | <a href="../../../layout/png/R5-Ajustes-negociador-instrucoes.png"><img src="../../../layout/png/R5-Ajustes-negociador-instrucoes.png" width="160"></a> | <a href="R5-Ajustes-negociador-instrucoes-escuro.png"><img src="R5-Ajustes-negociador-instrucoes-escuro.png" width="160"></a> | <a href="R5-Ajustes-negociador-instrucoes-claro.png"><img src="R5-Ajustes-negociador-instrucoes-claro.png" width="160"></a> |

### Negociador · Testar

Sem conversa de teste (a captura não envia).

| | Referência R5 | Escuro | Claro |
|---|---|---|---|
| Computador | <a href="../../../layout/png/R5-Ajustes-negociador-testar-computador.png"><img src="../../../layout/png/R5-Ajustes-negociador-testar-computador.png" width="300"></a> | <a href="R5-Ajustes-negociador-testar-computador-escuro.png"><img src="R5-Ajustes-negociador-testar-computador-escuro.png" width="300"></a> | <a href="R5-Ajustes-negociador-testar-computador-claro.png"><img src="R5-Ajustes-negociador-testar-computador-claro.png" width="300"></a> |
| Celular | <a href="../../../layout/png/R5-Ajustes-negociador-testar.png"><img src="../../../layout/png/R5-Ajustes-negociador-testar.png" width="160"></a> | <a href="R5-Ajustes-negociador-testar-escuro.png"><img src="R5-Ajustes-negociador-testar-escuro.png" width="160"></a> | <a href="R5-Ajustes-negociador-testar-claro.png"><img src="R5-Ajustes-negociador-testar-claro.png" width="160"></a> |

### Equipe

Sem negociador convidado.

| | Referência R5 | Escuro | Claro |
|---|---|---|---|
| Computador | <a href="../../../layout/png/R5-Ajustes-equipe-computador.png"><img src="../../../layout/png/R5-Ajustes-equipe-computador.png" width="300"></a> | <a href="R5-Ajustes-equipe-computador-escuro.png"><img src="R5-Ajustes-equipe-computador-escuro.png" width="300"></a> | <a href="R5-Ajustes-equipe-computador-claro.png"><img src="R5-Ajustes-equipe-computador-claro.png" width="300"></a> |
| Celular | <a href="../../../layout/png/R5-Ajustes-equipe.png"><img src="../../../layout/png/R5-Ajustes-equipe.png" width="160"></a> | <a href="R5-Ajustes-equipe-escuro.png"><img src="R5-Ajustes-equipe-escuro.png" width="160"></a> | <a href="R5-Ajustes-equipe-claro.png"><img src="R5-Ajustes-equipe-claro.png" width="160"></a> |

### WhatsApp

Não conectado.

| | Referência R5 | Escuro | Claro |
|---|---|---|---|
| Computador | <a href="../../../layout/png/R5-Ajustes-whatsapp-computador.png"><img src="../../../layout/png/R5-Ajustes-whatsapp-computador.png" width="300"></a> | <a href="R5-Ajustes-whatsapp-computador-escuro.png"><img src="R5-Ajustes-whatsapp-computador-escuro.png" width="300"></a> | <a href="R5-Ajustes-whatsapp-computador-claro.png"><img src="R5-Ajustes-whatsapp-computador-claro.png" width="300"></a> |
| Celular | <a href="../../../layout/png/R5-Ajustes-whatsapp.png"><img src="../../../layout/png/R5-Ajustes-whatsapp.png" width="160"></a> | <a href="R5-Ajustes-whatsapp-escuro.png"><img src="R5-Ajustes-whatsapp-escuro.png" width="160"></a> | <a href="R5-Ajustes-whatsapp-claro.png"><img src="R5-Ajustes-whatsapp-claro.png" width="160"></a> |

### Instagram e Canva

Instagram indisponível nesta instância.

| | Referência R5 | Escuro | Claro |
|---|---|---|---|
| Computador | <a href="../../../layout/png/R5-Ajustes-instagram-computador.png"><img src="../../../layout/png/R5-Ajustes-instagram-computador.png" width="300"></a> | <a href="R5-Ajustes-instagram-computador-escuro.png"><img src="R5-Ajustes-instagram-computador-escuro.png" width="300"></a> | <a href="R5-Ajustes-instagram-computador-claro.png"><img src="R5-Ajustes-instagram-computador-claro.png" width="300"></a> |
| Celular | <a href="../../../layout/png/R5-Ajustes-instagram.png"><img src="../../../layout/png/R5-Ajustes-instagram.png" width="160"></a> | <a href="R5-Ajustes-instagram-escuro.png"><img src="R5-Ajustes-instagram-escuro.png" width="160"></a> | <a href="R5-Ajustes-instagram-claro.png"><img src="R5-Ajustes-instagram-claro.png" width="160"></a> |

### Avisos

Dado.

| | Referência R5 | Escuro | Claro |
|---|---|---|---|
| Computador | <a href="../../../layout/png/R5-Ajustes-avisos-computador.png"><img src="../../../layout/png/R5-Ajustes-avisos-computador.png" width="300"></a> | <a href="R5-Ajustes-avisos-computador-escuro.png"><img src="R5-Ajustes-avisos-computador-escuro.png" width="300"></a> | <a href="R5-Ajustes-avisos-computador-claro.png"><img src="R5-Ajustes-avisos-computador-claro.png" width="300"></a> |
| Celular | <a href="../../../layout/png/R5-Ajustes-avisos.png"><img src="../../../layout/png/R5-Ajustes-avisos.png" width="160"></a> | <a href="R5-Ajustes-avisos-escuro.png"><img src="R5-Ajustes-avisos-escuro.png" width="160"></a> | <a href="R5-Ajustes-avisos-claro.png"><img src="R5-Ajustes-avisos-claro.png" width="160"></a> |

### Funil · Compra

As etapas da conta demo (sete).

| | Referência R5 | Escuro | Claro |
|---|---|---|---|
| Computador | <a href="../../../layout/png/R5-Ajustes-funil-computador.png"><img src="../../../layout/png/R5-Ajustes-funil-computador.png" width="300"></a> | <a href="R5-Ajustes-funil-computador-escuro.png"><img src="R5-Ajustes-funil-computador-escuro.png" width="300"></a> | <a href="R5-Ajustes-funil-computador-claro.png"><img src="R5-Ajustes-funil-computador-claro.png" width="300"></a> |
| Celular | <a href="../../../layout/png/R5-Ajustes-funil.png"><img src="../../../layout/png/R5-Ajustes-funil.png" width="160"></a> | <a href="R5-Ajustes-funil-escuro.png"><img src="R5-Ajustes-funil-escuro.png" width="160"></a> | <a href="R5-Ajustes-funil-claro.png"><img src="R5-Ajustes-funil-claro.png" width="160"></a> |

### Funil · Venda e captação

Dado.

| | Referência R5 | Escuro | Claro |
|---|---|---|---|
| Computador | <a href="../../../layout/png/R5-Ajustes-funil-venda-computador.png"><img src="../../../layout/png/R5-Ajustes-funil-venda-computador.png" width="300"></a> | <a href="R5-Ajustes-funil-venda-computador-escuro.png"><img src="R5-Ajustes-funil-venda-computador-escuro.png" width="300"></a> | <a href="R5-Ajustes-funil-venda-computador-claro.png"><img src="R5-Ajustes-funil-venda-computador-claro.png" width="300"></a> |
| Celular | <a href="../../../layout/png/R5-Ajustes-funil-venda.png"><img src="../../../layout/png/R5-Ajustes-funil-venda.png" width="160"></a> | <a href="R5-Ajustes-funil-venda-escuro.png"><img src="R5-Ajustes-funil-venda-escuro.png" width="160"></a> | <a href="R5-Ajustes-funil-venda-claro.png"><img src="R5-Ajustes-funil-venda-claro.png" width="160"></a> |

### Funil · Abordagens

Dado.

| | Referência R5 | Escuro | Claro |
|---|---|---|---|
| Computador | <a href="../../../layout/png/R5-Ajustes-funil-abordagens-computador.png"><img src="../../../layout/png/R5-Ajustes-funil-abordagens-computador.png" width="300"></a> | <a href="R5-Ajustes-funil-abordagens-computador-escuro.png"><img src="R5-Ajustes-funil-abordagens-computador-escuro.png" width="300"></a> | <a href="R5-Ajustes-funil-abordagens-computador-claro.png"><img src="R5-Ajustes-funil-abordagens-computador-claro.png" width="300"></a> |
| Celular | <a href="../../../layout/png/R5-Ajustes-funil-abordagens.png"><img src="../../../layout/png/R5-Ajustes-funil-abordagens.png" width="160"></a> | <a href="R5-Ajustes-funil-abordagens-escuro.png"><img src="R5-Ajustes-funil-abordagens-escuro.png" width="160"></a> | <a href="R5-Ajustes-funil-abordagens-claro.png"><img src="R5-Ajustes-funil-abordagens-claro.png" width="160"></a> |


## Janelas

### Assistente

Conversa vazia (ver acima).

| | Referência R5 | Escuro | Claro |
|---|---|---|---|
| Computador | <a href="../../../layout/png/R5-Assistente-computador.png"><img src="../../../layout/png/R5-Assistente-computador.png" width="300"></a> | <a href="R5-Assistente-computador-escuro.png"><img src="R5-Assistente-computador-escuro.png" width="300"></a> | <a href="R5-Assistente-computador-claro.png"><img src="R5-Assistente-computador-claro.png" width="300"></a> |
| Celular | <a href="../../../layout/png/R5-Assistente.png"><img src="../../../layout/png/R5-Assistente.png" width="160"></a> | <a href="R5-Assistente-escuro.png"><img src="R5-Assistente-escuro.png" width="160"></a> | <a href="R5-Assistente-claro.png"><img src="R5-Assistente-claro.png" width="160"></a> |

### Assistente · vazio

Sem diferença de estrutura.

| | Referência R5 | Escuro | Claro |
|---|---|---|---|
| Computador | <a href="../../../layout/png/R5-Assistente-vazio-computador.png"><img src="../../../layout/png/R5-Assistente-vazio-computador.png" width="300"></a> | <a href="R5-Assistente-vazio-computador-escuro.png"><img src="R5-Assistente-vazio-computador-escuro.png" width="300"></a> | <a href="R5-Assistente-vazio-computador-claro.png"><img src="R5-Assistente-vazio-computador-claro.png" width="300"></a> |
| Celular | <a href="../../../layout/png/R5-Assistente-vazio.png"><img src="../../../layout/png/R5-Assistente-vazio.png" width="160"></a> | <a href="R5-Assistente-vazio-escuro.png"><img src="R5-Assistente-vazio-escuro.png" width="160"></a> | <a href="R5-Assistente-vazio-claro.png"><img src="R5-Assistente-vazio-claro.png" width="160"></a> |

### Buscar

Antes de digitar.

| | Referência R5 | Escuro | Claro |
|---|---|---|---|
| Computador | <a href="../../../layout/png/R5-Buscar-computador.png"><img src="../../../layout/png/R5-Buscar-computador.png" width="300"></a> | <a href="R5-Buscar-computador-escuro.png"><img src="R5-Buscar-computador-escuro.png" width="300"></a> | <a href="R5-Buscar-computador-claro.png"><img src="R5-Buscar-computador-claro.png" width="300"></a> |
| Celular | <a href="../../../layout/png/R5-Buscar.png"><img src="../../../layout/png/R5-Buscar.png" width="160"></a> | <a href="R5-Buscar-escuro.png"><img src="R5-Buscar-escuro.png" width="160"></a> | <a href="R5-Buscar-claro.png"><img src="R5-Buscar-claro.png" width="160"></a> |

### Criar

Sem diferença de estrutura.

| | Referência R5 | Escuro | Claro |
|---|---|---|---|
| Computador | <a href="../../../layout/png/R5-Criar-computador.png"><img src="../../../layout/png/R5-Criar-computador.png" width="300"></a> | <a href="R5-Criar-computador-escuro.png"><img src="R5-Criar-computador-escuro.png" width="300"></a> | <a href="R5-Criar-computador-claro.png"><img src="R5-Criar-computador-claro.png" width="300"></a> |
| Celular | <a href="../../../layout/png/R5-Criar.png"><img src="../../../layout/png/R5-Criar.png" width="160"></a> | <a href="R5-Criar-escuro.png"><img src="R5-Criar-escuro.png" width="160"></a> | <a href="R5-Criar-claro.png"><img src="R5-Criar-claro.png" width="160"></a> |

### Novo cliente

Formulário em branco.

| | Referência R5 | Escuro | Claro |
|---|---|---|---|
| Computador | <a href="../../../layout/png/R5-Novo-cliente-computador.png"><img src="../../../layout/png/R5-Novo-cliente-computador.png" width="300"></a> | <a href="R5-Novo-cliente-computador-escuro.png"><img src="R5-Novo-cliente-computador-escuro.png" width="300"></a> | <a href="R5-Novo-cliente-computador-claro.png"><img src="R5-Novo-cliente-computador-claro.png" width="300"></a> |
| Celular | <a href="../../../layout/png/R5-Novo-cliente.png"><img src="../../../layout/png/R5-Novo-cliente.png" width="160"></a> | <a href="R5-Novo-cliente-escuro.png"><img src="R5-Novo-cliente-escuro.png" width="160"></a> | <a href="R5-Novo-cliente-claro.png"><img src="R5-Novo-cliente-claro.png" width="160"></a> |

### Nova tarefa

Sem foco no primeiro campo (pedido 49).

| | Referência R5 | Escuro | Claro |
|---|---|---|---|
| Computador | <a href="../../../layout/png/R5-Nova-tarefa-computador.png"><img src="../../../layout/png/R5-Nova-tarefa-computador.png" width="300"></a> | <a href="R5-Nova-tarefa-computador-escuro.png"><img src="R5-Nova-tarefa-computador-escuro.png" width="300"></a> | <a href="R5-Nova-tarefa-computador-claro.png"><img src="R5-Nova-tarefa-computador-claro.png" width="300"></a> |
| Celular | <a href="../../../layout/png/R5-Nova-tarefa.png"><img src="../../../layout/png/R5-Nova-tarefa.png" width="160"></a> | <a href="R5-Nova-tarefa-escuro.png"><img src="R5-Nova-tarefa-escuro.png" width="160"></a> | <a href="R5-Nova-tarefa-claro.png"><img src="R5-Nova-tarefa-claro.png" width="160"></a> |

### Nova visita

A data no formato do navegador da captura (inglês); idem pedido 49.

| | Referência R5 | Escuro | Claro |
|---|---|---|---|
| Computador | <a href="../../../layout/png/R5-Nova-visita-computador.png"><img src="../../../layout/png/R5-Nova-visita-computador.png" width="300"></a> | <a href="R5-Nova-visita-computador-escuro.png"><img src="R5-Nova-visita-computador-escuro.png" width="300"></a> | <a href="R5-Nova-visita-computador-claro.png"><img src="R5-Nova-visita-computador-claro.png" width="300"></a> |
| Celular | <a href="../../../layout/png/R5-Nova-visita.png"><img src="../../../layout/png/R5-Nova-visita.png" width="160"></a> | <a href="R5-Nova-visita-escuro.png"><img src="R5-Nova-visita-escuro.png" width="160"></a> | <a href="R5-Nova-visita-claro.png"><img src="R5-Nova-visita-claro.png" width="160"></a> |


## Simulados

| Captura | Imagem |
|---|---|
| `R5-Clientes-negociacoes-computador-sim-negociador-claro` | <a href="R5-Clientes-negociacoes-computador-sim-negociador-claro.png"><img src="R5-Clientes-negociacoes-computador-sim-negociador-claro.png" width="300"></a> |
| `R5-Clientes-negociacoes-computador-sim-negociador-escuro` | <a href="R5-Clientes-negociacoes-computador-sim-negociador-escuro.png"><img src="R5-Clientes-negociacoes-computador-sim-negociador-escuro.png" width="300"></a> |
| `R5-Clientes-negociacoes-sim-negociador-claro` | <a href="R5-Clientes-negociacoes-sim-negociador-claro.png"><img src="R5-Clientes-negociacoes-sim-negociador-claro.png" width="160"></a> |
| `R5-Clientes-negociacoes-sim-negociador-escuro` | <a href="R5-Clientes-negociacoes-sim-negociador-escuro.png"><img src="R5-Clientes-negociacoes-sim-negociador-escuro.png" width="160"></a> |
| `R5-Estado-carregando-computador-sim-claro` | <a href="R5-Estado-carregando-computador-sim-claro.png"><img src="R5-Estado-carregando-computador-sim-claro.png" width="300"></a> |
| `R5-Estado-carregando-computador-sim-escuro` | <a href="R5-Estado-carregando-computador-sim-escuro.png"><img src="R5-Estado-carregando-computador-sim-escuro.png" width="300"></a> |
| `R5-Estado-carregando-sim-claro` | <a href="R5-Estado-carregando-sim-claro.png"><img src="R5-Estado-carregando-sim-claro.png" width="160"></a> |
| `R5-Estado-carregando-sim-escuro` | <a href="R5-Estado-carregando-sim-escuro.png"><img src="R5-Estado-carregando-sim-escuro.png" width="160"></a> |
| `R5-Estado-erro-computador-sim-claro` | <a href="R5-Estado-erro-computador-sim-claro.png"><img src="R5-Estado-erro-computador-sim-claro.png" width="300"></a> |
| `R5-Estado-erro-computador-sim-escuro` | <a href="R5-Estado-erro-computador-sim-escuro.png"><img src="R5-Estado-erro-computador-sim-escuro.png" width="300"></a> |
| `R5-Estado-erro-sim-claro` | <a href="R5-Estado-erro-sim-claro.png"><img src="R5-Estado-erro-sim-claro.png" width="160"></a> |
| `R5-Estado-erro-sim-escuro` | <a href="R5-Estado-erro-sim-escuro.png"><img src="R5-Estado-erro-sim-escuro.png" width="160"></a> |
| `R5-Estado-vazio-computador-sim-claro` | <a href="R5-Estado-vazio-computador-sim-claro.png"><img src="R5-Estado-vazio-computador-sim-claro.png" width="300"></a> |
| `R5-Estado-vazio-computador-sim-escuro` | <a href="R5-Estado-vazio-computador-sim-escuro.png"><img src="R5-Estado-vazio-computador-sim-escuro.png" width="300"></a> |
| `R5-Estado-vazio-sim-claro` | <a href="R5-Estado-vazio-sim-claro.png"><img src="R5-Estado-vazio-sim-claro.png" width="160"></a> |
| `R5-Estado-vazio-sim-escuro` | <a href="R5-Estado-vazio-sim-escuro.png"><img src="R5-Estado-vazio-sim-escuro.png" width="160"></a> |
| `R5-Negocio-computador-sim-negociador-claro` | <a href="R5-Negocio-computador-sim-negociador-claro.png"><img src="R5-Negocio-computador-sim-negociador-claro.png" width="300"></a> |
| `R5-Negocio-computador-sim-negociador-escuro` | <a href="R5-Negocio-computador-sim-negociador-escuro.png"><img src="R5-Negocio-computador-sim-negociador-escuro.png" width="300"></a> |
| `R5-Negocio-sim-negociador-claro` | <a href="R5-Negocio-sim-negociador-claro.png"><img src="R5-Negocio-sim-negociador-claro.png" width="160"></a> |
| `R5-Negocio-sim-negociador-escuro` | <a href="R5-Negocio-sim-negociador-escuro.png"><img src="R5-Negocio-sim-negociador-escuro.png" width="160"></a> |
