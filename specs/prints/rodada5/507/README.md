# QA #507: dados que faltavam nas telas, conferência visual

Feita na homologação (`pinguim`, conta demo, só leitura: só GET passou), com o frontend da branch servido no lugar do
instalado (`capturar.mjs … --frontend`). Nada foi instalado nem gravado.

**Dados simulados.** As rotas instaladas são de uma versão anterior e ainda não devolvem os campos novos. O nome do imóvel
nos cartões do Funil e os números "Visitas à ficha" (42) e "Contatos" (3) da ficha foram postos na resposta só no
navegador (`SIMULAR`); o resto é da conta demo. O cartão do Carlos Menezes ficou sem imóvel de propósito.

Em `Numeros-funil-filtrado*`, "6 contatos" no alto com "Ainda sem contatos neste período" no cartão do gráfico é a **rota
antiga**: ela filtra só o gráfico. A rota desta branch filtra os dois (`testes/dados-das-telas.test.ts`).

Referências: `R5-Clientes-funil*` e `R5-Imovel*`. O relatório de Números não tem referência R5 própria.

| Diferença | Causa | Decisão |
|---|---|---|
| Seletor de conta no cabeçalho | A pessoa da captura atende várias contas | Nada a fazer |
| Etapas, comissão na coluna, selo "Abordagem atrasada" e último sinal | Dados da conta demo e o que o Funil já mostrava | Não mexido |
| Negócio sem imóvel mostra o título do negócio, e não "Procura: …" | Pedido: o título de hoje continua | Mantido |
| Ficha: quinto número, "Visitas marcadas" | Já existia; a referência traz quatro | Mantido, por último |
| Ficha: "Cliques nos envios" em vez de "Cliques" | Texto de hoje | Mantido |
| Números: botão "Filtros" na linha de baixo | A fileira já tem período, Comparar e Origem, e quebra a linha | Mantido |
