# R5-19 (#463): Estúdio, conferência visual

Feita na homologação (`pinguim`, conta demo, só leitura: só GET passou), com o frontend da branch servido no lugar do
instalado (`scripts/conferencia-visual/capturar.mjs … --frontend`). Nada foi instalado, criado, aprovado, publicado nem
enviado, e a IA da instância não foi chamada.

A conta demo tem duas peças sem arte e nenhum Instagram. Os estados que ela não alcança (peça com arte, agendada,
publicada, Instagram conectado, números pelo link) foram **simulados no navegador**: as respostas das rotas foram
trocadas por dados inventados, e as imagens da arte são quadrados de cor. O comportamento é conferido em
`testes/estudio-chromium.test.ts` e `testes/estudio-lista.test.ts`.

**As capturas são anteriores à revisão do PR** e não foram refeitas. Nos textos, a tela de hoje difere delas assim:

- os selos dizem "Agendada" e "Publicada" (nas imagens, "Agendado" e "Publicado");
- com o Instagram conectado, o pé da lista mostra "Instagram: @conta conectado.";
- na peça sem arte e sem conexão, o aviso diz "Envie a arte e aprove a peça. Para publicar, baixe…";
- datas e horas seguem o fuso da conta (nas capturas, o do navegador).

Arquivos, contra `specs/layout/png/R5-Estudio*.png` e `R5-Nova-peca*.png`:

- conta demo, escuro: `R5-Estudio[-computador].png`, `R5-Estudio-peca.png`, `R5-Nova-peca[-computador].png`;
- conta demo, claro: `R5-Estudio-computador-claro.png`;
- simulado: `R5-Estudio-simulado-computador[-claro].png` e `R5-Estudio-peca-simulado.png`.

| Diferença | Causa | Decisão |
|---|---|---|
| Seletor de conta e **⋯** no cabeçalho | A pessoa da captura atende várias contas; "Nova peça" é a ação do **⋯** (roteiro § 12.1) | Mantidos |
| A frase do alto termina com os contatos pelo link das peças | Número de hoje, que não está em "Sai" | Mantido |
| Filtros com a contagem ("Esperam você 2") | Contagem de hoje | Mantida |
| Sem "pronta desde ontem" e "há 3 dias" na situação | Nenhuma rota diz desde quando a peça espera | Não mostrado |
| Imóvel como "Casa 4 quartos" (o título cadastrado), sem o bairro à parte | A rota entrega o título e o código do imóvel | Mantido |
| Linha da lista com "legenda pronta · escrita pela IA" e, na publicada, visitas e contatos | Informações de hoje | Mantidas |
| "Post retrato" na lista e "Post (4:5)" / "Post quadrado" na Nova peça | São dois formatos diferentes no app | Mantidos os quatro chips |
| Peça com o selo "Escrita pela IA" e o objetivo na linha de apoio | Já eram mostrados na main | Mantidos |
| "5 imagens · feita no Canva" (e não "Carrossel com 5 imagens, feito no Canva") | O formato já está na linha de apoio | Mantido |
| "Copiar a legenda" no cartão Legenda | Ação de hoje | Mantida |
| "Link da peça já leva a campanha…" no cartão Publicação | Informação de hoje | Mantida |
| "Contatos que vieram desta peça" só na publicada | A tela mostra os números pelo link só na peça publicada, como a anterior. O link já existe antes (com a Página publicada) e as visitas por ele são contadas, mas não aparecem até a publicação | Mantido |
| Dia e hora preenchidos com amanhã às 9 h | A referência traz um dado de exemplo | Escolha registrada no PR |
| Data no formato "12/25/2026, 09:00 AM" | Idioma do navegador da captura; o campo segue o do aparelho | Nada a fazer |
| Sem o Instagram: "Quando: ainda sem data", o aviso, a pendência da arte e **Aprovar** desabilitado | A referência mostra o Instagram conectado | Regra de hoje |
| Linha "Instagram não conectado." no pé da lista | O estado que antes ficava no alto | Mantida no pé: diz a conta conectada, que é preciso reconectar ou que não há conexão |
| Arte que falta: texto, botões e área de envio no cartão | A referência mostra a peça com arte | Ações de hoje |
| Nova peça: "Imóvel" com rótulo e campo vazio; "O que destacar" como caixa de texto | Todo campo tem rótulo (#192); a referência mostra um imóvel já escolhido | Mantido |

No claro, só as cores do tema mudam.
