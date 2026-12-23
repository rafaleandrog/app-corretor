# R5-18 (#462): Novo imóvel, conferência visual

Feita na homologação (`pinguim`, conta demo, só leitura), com o frontend da branch servido no lugar do instalado
(`scripts/conferencia-visual/capturar.mjs … --frontend`). Nada foi instalado, gravado nem enviado, e a IA não foi
chamada: o preenchimento pelo link, as fotos e o rascunho retomado são conferidos com resposta simulada em
`testes/novo-imovel-chromium.test.ts`. As capturas são do formulário em branco; a referência mostra um preenchido.

Arquivos: `R5-Novo-imovel[-computador][-claro].png`, contra `specs/layout/png/R5-Novo-imovel*.png`.

| Diferença | Causa | Decisão |
|---|---|---|
| Seletor de conta no cabeçalho | A pessoa da captura atende várias contas | Nada a fazer |
| Frase do alto: "Leva cerca de 3 minutos…" e não "Rascunho salvo há 1 min" | Sem rascunho ainda; com ele, a frase é a da referência, com o código | Mantida a frase de hoje |
| Rótulos "Link do anúncio", "Fotos do imóvel" e "Anexar o documento assinado" | Todo campo do app tem rótulo (#192) | Mantidos |
| Botão "Tirar fotos ou escolher da galeria" e a frase da leitura pela IA | Texto de hoje | Mantido |
| Obrigatório também em "Tipo" | Regra de hoje (tipo e cidade) | Mantido |
| "Características (separe por vírgula)" em caixa de texto, antes do título | Campo de hoje; lista longa não cabe numa linha | Mantida a caixa |
| "Ditar o resto" é a caixa com microfone da plataforma, e não um campo com "Passar para os campos" | O campo de hoje grava áudio; um `urbi-input` perderia o microfone | Mantido o `urbi-redator` |
| "Publicar pede a autorização…" embaixo dos botões | Diz por que a rota pode recusar (409 `SEM_AUTORIZACAO`) | Acrescentada |
| Aviso de autorização com "Registrar autorização" e o passo a passo; "Anexar o documento assinado" embaixo | Ações de hoje | Mantidas |
| Prévia: "sob consulta" e não "Preço a definir" | É o que o app mostra sem preço | Mantido |

No claro, só as cores do tema mudam.
