# Conferência visual da R5-15 (#459)

Homologação `pinguim`, só leitura, conta demo 7, com o frontend desta branch servido no navegador.
Nada foi cadastrado nem importado: nos estados preenchidos os dados são fictícios e a resposta de
`POST /contatos/importar` (prévia e relatório) foi simulada no navegador. A 390 px a página mede 390 px de largura.

Capturas: `R5-Novo-cliente*` e `R5-Importar*` (computador e celular; `-preenchido`, `-relatorio` e `-claro`).

| Diferença para a referência | Causa | Decisão |
|---|---|---|
| Seletor "Conta" no cabeçalho | o usuário da captura atende várias contas | fica |
| "Buscar cliente" acima da busca da Lista, atrás da janela | rótulo do primitivo (#192) | fica |
| Frase sobre o Mensageiro embaixo do "Colar uma conversa" | aviso que a janela já mostrava; não está em "Sai" | fica |
| No celular, "Cancelar" e "Salvar cliente" à esquerda | a linha quebra e o primitivo alinha o que sobra à esquerda | fica; sem CSS |
| Importar: não há "39 novos e 3 que já existem" | a prévia só confere as cinco primeiras linhas; o total não vem de rota nenhuma | não mostra |
| Importar: "Pular" marcado (a imagem marca "Completar") | o padrão de hoje | fica |
| Importar: botão do seletor diz "Selecionar arquivo" e o arquivo aparece numa linha do primitivo | `urbi-seletor-arquivo` | fica |
| Importar: rótulo "Arquivo da planilha" | todo campo tem rótulo (#192) | fica |
| Importar: "Vem de outro CRM?…" e "Cancelar" | existem hoje e não estão em "Sai" | ficam |
| Importar, prévia no celular: cada linha traz e-mail e observações e o nome das colunas; a imagem mostra só nome, telefone e selo (à direita). A captura é anterior ao ajuste que tira os rótulos "Contato" e "O que acontece" | `urbi-tabela` em `multiline`; observações vêm do arquivo; telefone e observações não se explicam sozinhos | mantém os dados e os rótulos "Telefone" e "Observações"; sem CSS |
