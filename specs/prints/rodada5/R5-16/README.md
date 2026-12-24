# R5-16 (#460): Negócio, conferência visual

Feita na homologação (`pinguim`, conta demo, só leitura), com o frontend desta branch servido só no navegador do teste
(`capturar.mjs … R5-Negocio= --frontend`). Nada foi instalado, decidido, enviado nem encerrado. Contra
`specs/layout/png/R5-Negocio-computador.png` e `R5-Negocio.png`.

- `R5-Negocio[-computador]-escuro.png` e `…-claro.png`: a negociação da conta demo, com alvo, mínimo e BATNA escondidos.
- `R5-Negocio[-computador]-sim-<estado>-escuro.png`: os estados que a conta demo não tem hoje. **São simulados**: a
  resposta de `GET /negociacoes/:id` e a do mandato foram trocadas no navegador por valores fictícios (oferta com prazo e
  condições, sugestão, sugestão bloqueada, com o proprietário, sem mandato, negociador humano e encerrada).

Iguais à referência: as duas colunas, a ordem dos quatro cartões, um botão principal só, o selo "só você vê" e, no
celular, a mesma ordem numa coluna, com o selo da rodada embaixo do texto. Nada passa da borda a 390 px em nenhum estado.

| Diferença | Causa | Decisão |
|---|---|---|
| Tudo começa cerca de 12 px mais baixo e há um seletor **Conta** no cabeçalho | Quem captura atende várias contas | Nenhuma |
| Sem "Está dentro do que o proprietário aceita" no cartão Sua decisão | A frase situa o mínimo fora do cartão do mandato | O equivalente fica dentro de "O que o proprietário aceita" e só com os valores à mostra |
| "disse que é o limite dela" não entra no texto da decisão | Nenhuma rota devolve essa conclusão | A fala do cliente aparece na rodada dela; no lugar, a diferença para o preço pedido |
| Negociador (autonomia) e BATNA do vendedor a mais no cartão do mandato | Já existiam na tela, e nada some | Mantidos; a BATNA com "mostrar" próprio |
| Concessões com a contrapartida, e validade com o ano quando não é o corrente | Dado de hoje | Mantidos |
| Código da negociação e do imóvel no Resumo | Ficava no cabeçalho antigo | Mantido |
| ⋯ ao lado de Assumir | Atribuir, Trocar e Retirar o negociador humano | Mantido |
| "Você respondeu", sem "pelo proprietário" | A proposta não guarda em nome de quem foi | Fora |
| Leitura do comprador montada com objeções, interesses e teto | A rota não devolve um texto corrido | Dado de hoje |
| Canal e validade na linha da rodada; hora como "8h12" | Dados da escada de hoje e o formato de `comum/prazo.ts` | Mantidos |
| Botões das linhas com 34 px e com ícone; 8 px entre cartões da mesma coluna | D-128 e o `urbi-stack` da plataforma | Aceito, como na R5-14 |
| "R$ 1.390 mil" na comissão simulada | Texto fictício da simulação; o real vem pronto da rota ("5% de R$ 1,45 mi") | Nenhuma |
