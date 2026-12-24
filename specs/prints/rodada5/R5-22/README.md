# R5-22 (#466): Agentes e Negociador, conferência visual

Feita na homologação (`pinguim`, conta demo, só leitura: só GET passou), com o frontend da branch servido no lugar
do instalado (`scripts/conferencia-visual/capturar.mjs … --frontend`). Nada foi instalado, gravado nem enviado:
nenhum agente foi ligado, desligado ou conectado, e a IA da instância não foi chamada.

Oito telas contra `specs/layout/png/R5-Ajustes-agente*.png` e `R5-Ajustes-negociador*.png`, no computador
(`-computador`) e no celular, mais `R5-Ajustes-agentes-computador-claro.png`. O comportamento é conferido em
`testes/agentes-chromium.test.ts` e `testes/ajustes-chromium.test.ts`.

A tela de Agentes termina em cerca de 660 px no computador: cabe sem rolar.

| Diferença | Causa | Decisão |
|---|---|---|
| Seletor de conta no cabeçalho | A pessoa da captura atende várias contas | Nada a fazer |
| Números, estados, nomes e histórico | Dados da conta demo (Atendente desligado e sem conversas, Mensageiro sem permissão ligada) | Nada a fazer |
| Selo "Sem sinal" ou "Conectado" ao lado do estado | Pedido no roteiro § 7.2, item 2 | Mantido |
| Sexto cartão, "Para você", na grade dos agentes | Onde ficou o "Precisa de você" da lateral antiga (negociações esperando você e o atalho) | Mantido |
| O aviso de custo é mais longo | O texto inteiro de hoje, por decisão do dono | Mantido |
| O agente aberto mostra "Hoje: …" e o motivo de estar parado | Já existiam no cartão antigo | Mantidos |
| Atendente do site com a aba "Ajustes" | Roteiro § 7.2: saudação, perguntas e teste | Mantida |
| Ícone do Atendente é o fone, e não o robô | O robô já é o do Meu agente | Mantido |
| Textos das permissões um pouco diferentes | Vêm da rota (`GET /agentes`), que não muda aqui | Mantidos |
| Negociador, "Quando entra": cartões da permissão e do limite, além dos momentos | Pedido na issue: a permissão e o limite ficam nessa aba | Mantidos |
| Botão "Salvar o limite" e a linha de tokens e custo | O limite só grava com clique, como hoje; a linha já existia | Mantidos |
| Frase da seção sem "12 rodadas este mês" | O número está no cartão, na mesma tela; na frase, seria mais uma leitura por abertura de Ajustes | Mantida |
| Regras fixas mais longas | São as de `REGRAS_FIXAS`, palavra por palavra as que o Negociador recebe | Mantidas |
| Cartões de estilo com alturas diferentes | O seletor compartilhado do app não estica os cartões | Mantido |
| Testar: caixa de texto e pergunta sugerida, com "Valores do teste" ao lado | Campos de hoje | Mantidos |
| Selo "não revelou o recuo" | Texto de hoje | Mantido |
