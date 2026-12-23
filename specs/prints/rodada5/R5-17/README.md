# R5-17 (#461): Imóveis, conferência visual

Feita na homologação (`pinguim`, conta demo, só leitura), com o frontend da branch servido no lugar do instalado
(`scripts/conferencia-visual/capturar.mjs … --frontend`). Nada foi instalado nem gravado. A ficha é a do imóvel
publicado da conta demo (IM-0001): o script abre o primeiro da lista, que é um rascunho quase vazio, então as capturas
saíram de uma cópia local dele com a busca por esse código.

Arquivos: `R5-<tela>[-computador][-claro].png`, contra `specs/layout/png/R5-<tela>*.png`.

| Diferença | Causa | Decisão |
|---|---|---|
| Seletor de conta no cabeçalho | A pessoa da captura atende várias contas; a referência é de uma conta só | Nada a fazer |
| Rótulo "Buscar" acima da busca e "Fotos, vídeos e documentos" acima da área de soltar | Todo campo do app tem rótulo (#192) | Mantido, como no R5-05 |
| Números · 30 dias: três números (visitas marcadas, enviado a, cliques nos envios), e não "Visitas à ficha" e "Contatos" | `GET /imoveis/:id/contexto` não devolve esses dois em 30 dias, e a rota não muda nesta issue | Mostra os que existem |
| Proprietário só com o nome | A rota da ficha não devolve telefone nem e-mail | "Abrir o contato" leva a eles |
| Arquivos sem formato nem tamanho; no lugar, a data do envio (no celular, só nos documentos) | A rota não devolve formato nem tamanho | Mantido |
| Botão "Ver" em cada arquivo, fora do ⋯ | O visualizador da plataforma só abre pelo botão dele | Mantido |
| Autorização com "Preço autorizado" e "O proprietário permite"; datas em 07/04/2027 | Dados que a ficha de hoje mostra e que a imagem não tem | Mantidos: nada de hoje some |
| "Editar descrição" ao lado de "Melhorar com IA"; ⋯ em "O que o proprietário aceita" (Editar mandato) | Ações que existem hoje | Mantidas |
| Código do imóvel no fim da frase do alto e na tabela; cidade em "O imóvel" | Dados de hoje que a imagem não tem | Mantidos |
| Tabela: taxa de contato embaixo dos interessados e, no rascunho, o que falta; as colunas ficam mais estreitas | Informação de hoje (#385) | Mantida |
| Contagens nos títulos de "Enviado a", "Visitas" e "Negócios" e, embaixo da tabela, a nota dos 90 dias e do percentual | Dados de hoje que a imagem não tem (roteiro § 12.1); entraram depois destas capturas | Mantidos |
| Qualidade em 100, nenhum cliente que combina, um documento, zeros nos números de 30 dias | Dados da conta demo; os zeros vêm da rota | Nada a fazer |

No claro, só as cores do tema mudam.
