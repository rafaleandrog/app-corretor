# R5-14 (#458): ficha do cliente, conferência visual

Feita na homologação (`pinguim`, conta demo, só leitura), com o frontend desta branch servido só no navegador do teste
(`capturar.mjs … --frontend`). Nada foi instalado; o frontend não gravou nada. Arquivos:
`R5-Cliente[-<aba>][-computador]-escuro.png` (a tela e as cinco abas), `R5-Cliente-negocio…-claro.png` e
`…-em-andamento-escuro.png` (outro cliente da conta, com negócio aberto), contra `specs/layout/png/R5-Cliente*.png`.

As duas capturas da aba Conversa em esquema escuro mostravam nome de pessoa real e foram trocadas, com o mesmo nome de
arquivo, pelas equivalentes de `../fechamento/` (conta de exemplo).

Iguais à referência: as duas colunas, a faixa, as abas e o recuo do conteúdo delas, a ordem dos cartões e, no celular, o
Próximo passo no alto e a faixa só na Visão geral.

| Diferença | Causa | Decisão |
|---|---|---|
| Tudo começa cerca de 12 px mais baixo e há um seletor **Conta** no cabeçalho | Quem captura atende várias contas | Nenhuma |
| Rótulos "Nova tarefa" e "Registrar um contato" acima dos campos | Todo campo tem rótulo (#192) | Mantidos |
| Botões das linhas com 34 px; na imagem, menores | D-128 proíbe `pequeno` nestas telas (teste `grupo2`) | Mantidos |
| Botão principal do Próximo passo é "Mensagem sugerida" ou "Combinar próximo passo"; na imagem, "Decidir" | As capturas são de antes: agora o botão é "Decidir" quando há decisão pendente na negociação do cliente | Resolvido depois das capturas |
| Menu ⋯ no Próximo passo, nas visitas, nos documentos e nas seleções, e ícone Agendar em Tarefas | Ações de hoje que a imagem não mostra e o roteiro manda manter | Mantidos |
| Cartão Negócio com o nome, o imóvel, a chance da etapa e o aviso da comissão, sem as etapas passadas em selos | Dados de hoje; a rota não devolve a lista das etapas passadas. Cada mudança feita no funil ou na ficha fica na linha do tempo (`negocio.etapa_mudou`, "título: Visita → Proposta"), entre os 50 registros mais recentes | Mantido |
| "Nova proposta", o imóvel e a diferença para o pedido no cartão Negociação (a diferença entrou depois das capturas) | Já existiam na ficha; o imóvel separa quando há mais de uma | Mantidos |
| Imóvel em foco pelo código quando não há visita nem envio dele | O negócio só traz o código | Sem rota nova: ver o PR |
| Sem "aberta 4 vezes", "Viu", validade do link do portal e "Financiamento aprovado" | Nenhuma rota devolve | Fora: ver o PR |
| "Combinam" vazio e "O que procura" com "—" | Nenhum cliente da conta demo tem perfil de busca | Os casos com dado estão no teste `ficha-cliente-chromium` |
| Vão entre Tarefas e Contato 4 px menor | Dentro da coluna, os dois cartões ficam num `urbi-stack` | Aceito |
| Aba Conversa com o painel de hoje (topo, atalhos e balões) | O painel é o mesmo da tela Conversas, e o roteiro diz "como hoje" | Mantido |
