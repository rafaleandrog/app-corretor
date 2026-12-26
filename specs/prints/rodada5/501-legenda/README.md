# #501: a legenda com o contador

Capturas de 26/12/2026 na `pinguim` (homologação), conta de demonstração, só leitura, com o frontend desta branch
(`capturar.mjs --frontend`). A legenda longa é **simulada** (`SIMULAR`): o `GET /estudio/pecas` volta, só no navegador
da captura, com a legenda da primeira peça no tamanho pedido. Nada foi gravado na instância nem publicado.

| Captura | O que mostra |
|---|---|
| [computador-contador.png](computador-contador.png) | 2.050 caracteres: o contador, contando as hashtags |
| [computador-passou.png](computador-passou.png) | 2.230: o campo marcado e quanto tirar |
| [computador-passou-claro.png](computador-passou-claro.png) | o mesmo no esquema claro |
| [celular-contador.png](celular-contador.png) | 2.050 a 390 px |
| [celular-passou.png](celular-passou.png) | 2.230 a 390 px |

## Contra a `R5-Estudio-computador.png`

| Diferença | Causa | Decisão |
|---|---|---|
| Linha do contador abaixo do campo da legenda | #501 | pedida pela issue; só a partir de 2.000 caracteres |
| Borda e frase de erro no campo acima de 2.200 | #501 | é o `erro` do `urbi-textarea` |
| Sem arte, sem agendamento, Instagram desconectado | dados da conta demo | igual à tela de hoje |
