# R5-11 — Início · Tarefas e agenda e Conversão (#455)

Capturas do frontend desta branch servido na instância `pinguim` (só leitura, conta "(demo)"; nada foi instalado),
com `scripts/conferencia-visual/capturar.mjs … "R5-Inicio-tarefas=,R5-Inicio-conversao=" --frontend`, no escuro e no
claro. `computador` é 1440 de largura; sem o sufixo, 390.

## Diferenças para a referência

| Diferença | Causa | Decisão |
|---|---|---|
| Sem o nome na saudação, sem "N decisões e N compromissos" e com o seletor "Conta" | Identidade e dados da captura por token (como em R5-10) | Fica |
| Tarefas: rótulo "Nova tarefa" acima do campo | Todo campo tem rótulo (#192) | Fica |
| Tarefas: só o grupo "Atrasadas" e a semana "livre" | A conta demo só tem pendências vencidas; os outros grupos são cobertos pelos testes com relógio fixo | Fica |
| Tarefas: apoio sem o imóvel em várias linhas | A atividade da conta demo não tem imóvel | Fica |
| Conversão: "Passaram adiante" aparece alinhada à direita nas imagens | Capturas tiradas antes do ajuste; hoje a coluna é à esquerda, em texto secundário, como a referência | Imagens não refeitas |
| Conversão: botão "Filtros" ao lado dos períodos | Os filtros de imóvel, origem, tipo e "Comparar" continuam | Fica |
| Conversão: três linhas sob as taxas (a frase do traço, a comparação e o primeiro contato) | Taxa sem caso vira traço e frase; a comparação e o tempo até o primeiro contato são de hoje | Fica: nada de hoje some |
| Conversão: "poucos casos" no lugar de porcentagens | Dados da conta demo | Fica |
| Conversão: "Por origem" com as propostas e o contato vira venda sob o nome | A referência tem quatro colunas; os dois números são de hoje | Fica |
| Conversão: ⋯ no cabeçalho | "Exportar CSV" | Fica |
| Conversão: sem "Ver os N clientes" | A leitura da conta demo não tem motivo de perda; o botão aparece quando há (teste) | Fica |
