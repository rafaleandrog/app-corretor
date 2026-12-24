# R5-22 (#466): Agentes e Negociador, conferência visual

Feita na homologação (`pinguim`, conta demo, só leitura: só GET passou), com o frontend da branch servido no lugar
do instalado (`scripts/conferencia-visual/capturar.mjs … --frontend`). Nada foi instalado, gravado nem enviado:
nenhum agente foi ligado, desligado ou conectado, e a IA da instância não foi chamada.

Oito telas contra `specs/layout/png/R5-Ajustes-agente*.png` e `R5-Ajustes-negociador*.png`, no computador
(`-computador`) e no celular, mais `R5-Ajustes-agentes-computador-claro.png`. O comportamento é conferido em
`testes/agentes-chromium.test.ts` e `testes/ajustes-chromium.test.ts`.

Agentes, o agente aberto e o Negociador (computador e celular) foram recapturados depois dos consertos da revisão, do
mesmo modo. A tela de Agentes termina em cerca de 690 px no computador: cabe sem rolar.

| Diferença | Causa | Decisão |
|---|---|---|
| Seletor de conta no cabeçalho | A pessoa da captura atende várias contas | Nada a fazer |
| Números, estados, nomes e histórico | Dados da conta demo (Atendente desligado e sem conversas, Mensageiro sem permissão ligada) | Nada a fazer |
| Selo "Sem sinal" ou "Conectado" ao lado do estado | Pedido no roteiro § 7.2, item 2 | Mantido |
| Linha com as negociações esperando você e "Ver em Para você", abaixo dos números | Onde ficou o "Precisa de você" da lateral antiga, sem virar cartão (roteiro § 12.1) | Mantida |
| O aviso de custo é mais longo | O texto inteiro de hoje, por decisão do dono | Mantido |
| O agente aberto mostra "Hoje: …" e o motivo de estar parado | Já existiam no cartão antigo | Mantidos |
| Atendente do site com a aba "Ajustes" | Roteiro § 7.2: saudação, perguntas e teste | Mantida |
| Ícone do Atendente é o fone, e não o robô | O robô já é o do Meu agente | Mantido |
| Textos das permissões um pouco diferentes | Vêm da rota (`GET /agentes`), que não muda aqui | Mantidos |
| Negociador, "Quando entra": cartões da permissão e do limite, além dos momentos | Pedido na issue: a permissão e o limite ficam nessa aba | Mantidos |
| Botão "Salvar o limite" e a linha de tokens e custo | O limite só grava com clique, como hoje; a linha já existia | Mantidos |
| Negociador, "Quando entra": quem conduz as negociações novas e o atalho "Mudar em Equipe" | A escolha passou para Equipe; a frase diz o que vale e o atalho leva até lá | Mantidos |
| Negociador: parágrafo de apoio no fim da seção e a linha do custo por rodada em "Este mês" | O app já mostrava os dois (o parágrafo, no bloco "O que é o Negociador") | Mantidos |
| Negociador: "O cliente reage" em vez de "O cliente toca em" no terceiro momento | Texto do app | Mantido |
| Frase da seção sem "12 rodadas este mês" | O número está no cartão, na mesma tela; na frase, seria mais uma leitura por abertura de Ajustes | Mantida |
| Regras fixas mais longas | São as de `REGRAS_FIXAS`, palavra por palavra as que o Negociador recebe | Mantidas |
| Cartões de estilo com alturas diferentes | O seletor compartilhado do app não estica os cartões | Mantido |
| Testar: caixa de texto e pergunta sugerida, com o cartão "Valores do teste" abaixo da conversa | Campos de hoje | Mantidos |
| Selo "não revelou o recuo" | Texto de hoje | Mantido |
