# Conferência visual da #504

Homologação (`pinguim`), só leitura, conta "Corretor A (demo)", com o `frontend/index.js` desta branch, contra
`specs/layout/png/R5-Negocio*.png` e `R5-Pagina-conteudo*.png`. O portal segue `specs/paginas_publicas.md`.

A conta demo não tem estes estados: "imóvel removido", "página fora do ar" e a situação do portal foram **simulados na
resposta das leituras, só no navegador da captura** (opção `SIMULAR` do `capturar.mjs`). O nome da conta foi trocado por
"Corretor Demo". As imagens altas foram cortadas no fim da parte que mudou.

| Diferença | Causa | Decisão |
|---|---|---|
| "Sua decisão" traz o motivo e **Encerrar como perdida**, sem "Levar ao proprietário" nem "Nova contraproposta" | imóvel removido: o servidor recusa toda proposta | mantida; só neste caso, a referência é a da negociação comum |
| O cabeçalho ainda diz "a vez é sua" e a oferta, "Espera você" | é o estado gravado da negociação, que segue aberta até ser encerrada | mantida |
| Prévia fora do ar com dois botões, "Mudar o endereço" e "Editar nome e foto" | item 2 da #504 | mantida; no celular ficam um abaixo do outro |
| Portal: a situação é uma frase, sem botões | item acrescentado à #504 | mantida; cores, fontes e cartões não mudaram |
| Seletor "Conta" no cabeçalho | quem captura atende várias contas | não é da tela |
