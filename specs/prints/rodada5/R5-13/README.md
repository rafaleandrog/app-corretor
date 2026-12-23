# R5-13 (#457): Clientes (Lista, Funil e Negociações), conferência visual

Feita na homologação (`pinguim`, conta demo, só leitura), com o frontend desta branch servido só no navegador do teste
(`capturar.mjs … --frontend`). Nada foi instalado nem gravado. Arquivos: `R5-Clientes[-funil|-negociacoes][-computador]-<escuro|claro>.png`,
contra `specs/layout/png/R5-Clientes*.png`.

Medidas iguais às da referência, em x e largura: abas 24 e 1392, tabela e quadro 40 e 1360 no computador; abas 4 e 382,
lista e quadro 20 e 350 no celular.

| Diferença | Causa | Decisão |
|---|---|---|
| Tudo começa 12 px mais baixo no computador (4 px no celular) e há um seletor **Conta** no cabeçalho | Quem captura atende várias contas; o corretor com uma conta não vê o seletor | Nenhuma |
| Rótulo "Buscar cliente" acima do campo de busca; na Lista, os filtros descem cerca de 18 px | Todo campo tem rótulo (#192; decidido na R5-05) | Mantido |
| Último contato igual em todos, "O que procura" e "Próximo passo" com "—", nenhum prazo no Funil nem em Negociações | A conta demo não tem perfil de busca, próximo passo nem validade de proposta | Nenhuma; os casos com dado estão no teste `clientes-chromium` |
| Sete etapas em andamento no Funil, com rolagem para o lado; a referência tem quatro | São as etapas da conta | Mantido |
| Contagem da etapa com a comissão ("2 · comissão R$ 50.000"), que quebra em até três linhas na coluna estreita | O roteiro pede a comissão somada no título da etapa; a imagem não a mostra, e o `urbi-kanban` só aceita texto em `contagem` | Mantida; etapa vazia mostra só "0" |
| Linha "5 negócios em andamento · Role o quadro para o lado: Ganho e Perdido ficam no fim" acima do quadro do Funil; a referência não a tem | Informações da tela de antes que não estão em "Sai" (roteiro § 12.1) | Mantida; o quadro começa cerca de 20 px mais baixo |
| Contagem nos atalhos do Funil ("Compra (5)") | Já existia; saiu da coluna de filtros | Mantida |
| Cartão do Funil com o último sinal e o selo "Abordagem atrasada" | São informações de hoje que a imagem não mostra | Mantidas |
| Título do cartão "Compra — Nome" no lugar do imóvel | O quadro devolve só o título do negócio | Sem rota nova: ver o PR |
| Quente em vermelho e Morno em âmbar; na imagem, âmbar e cinza | Cores do chip de temperatura de todo o app (`visual.ts`); a cor da imagem não é normativa | Mantidas |
| "Negociador IA" na coluna Quem negocia; na imagem, "Negociador" | O nome usado no resto do app, que o separa do negociador humano | Mantido |
| "há 46 dias" ao lado da rodada | O tempo desde a última rodada existia na tabela de antes | Mantido |
