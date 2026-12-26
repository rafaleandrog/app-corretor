# Conferência visual da #500

Homologação (`pinguim`), só leitura, conta "Corretor A (demo)", com o `frontend/index.js` desta branch. Lista de Imóveis
no escuro (contra `specs/layout/png/R5-Imoveis*.png`); campo de proprietário no claro.

| Diferença | Causa | Decisão |
|---|---|---|
| "Ativos" no atalho e "3 ativos." na frase, onde a referência diz "Publicados" | item 3 da #500 | mantida (o dono pode vetar; commit separado) |
| O selo da linha e da ficha segue "Publicado" | diz a visibilidade real (está na Página), não a situação | mantido |
| Proprietário é campo de busca (lupa, "Nome ou telefone"), não lista suspensa | item 1 da #500: primitivo `urbi-seletor-objeto` | mantida |
| Com o campo em foco, o texto some e a lista aparece; o X mostra que há escolha | comportamento do primitivo | aceito |
| Sem a opção "Sem proprietário" na lista | o X do campo limpa a escolha | aceito |
