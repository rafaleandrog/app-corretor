# #524: "Abrir a negociação" no Início, antes e depois

Feita na homologação (conta demo, só leitura: só GET passou), com o frontend servido no lugar do instalado
(`capturar.mjs … R5-Inicio= --frontend`): o da `main` no "antes", o da branch no "depois". Nada foi instalado nem gravado.

**Dados simulados.** `GET /inicio` e `GET /para-voce` foram respondidos só no navegador (`SIMULAR`), com nomes e valores
inventados, para as quatro situações aparecerem juntas:

| Linha | Quem conduz | Antes | Depois |
|---|---|---|---|
| Decidir o preço com Fábio (decisão e passagem da mesma negociação) | O corretor | **Abrir a negociação**, com **Assumir** no ⋯ | **Abrir a negociação**, uma vez só; o ⋯ fica com **Abrir em Para você** |
| Juliana Prado | O corretor | **Assumir** | **Abrir a negociação** |
| Bruno Lima | O Negociador IA | **Assumir** | **Assumir** |
| Carla Dias | Um negociador humano | **Assumir** | **Assumir** |

O conteúdo do ⋯ fechado não aparece na imagem: quem o confere é `testes/inicio-tela.test.ts`.

| Diferença para a referência `R5-Inicio*` | Causa | Decisão |
|---|---|---|
| Seletor de conta no cabeçalho | A pessoa da captura atende várias contas | Nada a fazer |
| Linhas, números e agenda | Dados simulados | Nada a fazer |
| "Assumir" e "Abrir a negociação" nas linhas de negociação | Ações que o Início já tinha (conferência da R5-10) e o pedido da #524 | Mantido |
