# R5-18 (#462): Novo imóvel, conferência visual

Feita na homologação (`pinguim`, conta demo, só leitura: só GET passou), com o frontend da branch servido no lugar
do instalado (`scripts/conferencia-visual/capturar.mjs … --frontend`). Nada foi instalado, gravado nem enviado, e a IA
da instância não foi chamada.

Há dois jogos de capturas. No formulário preenchido, as respostas do link, do rascunho e das fotos foram simuladas no
navegador. No formulário em branco, as capturas são de antes dos consertos da revisão (um texto do cartão 3 mudou
depois). A referência mostra um formulário preenchido em parte. O comportamento é conferido em
`testes/novo-imovel-chromium.test.ts`.

Arquivos, contra `specs/layout/png/R5-Novo-imovel*.png`:

- em branco: `R5-Novo-imovel[-computador][-claro].png`;
- preenchido: `R5-Novo-imovel-preenchido.png` (celular) e `R5-Novo-imovel-preenchido-computador[-claro].png`.

| Diferença | Causa | Decisão |
|---|---|---|
| Seletor de conta no cabeçalho | A pessoa da captura atende várias contas | Nada a fazer |
| Frase do alto não é "Rascunho salvo há 1 min". Em branco, "Leva cerca de 3 minutos…"; com rascunho, "IM-0007 · alterações ainda não salvas" | A frase diz o estado real; com rascunho, mostra o código e se está salvo ou não | Mantida |
| Rótulos "Link do anúncio", "Fotos do imóvel" e "Anexar o documento assinado" | Todo campo do app tem rótulo (#192) | Mantidos |
| Botão "Tirar fotos ou escolher da galeria" e a frase da leitura pela IA | Texto de hoje | Mantido |
| Obrigatório também em "Tipo" | Regra de hoje (tipo e cidade) | Mantido |
| "Características (separe por vírgula)" em caixa de texto, antes do título | Campo de hoje; lista longa não cabe numa linha | Mantida a caixa |
| "Ditar o resto" é a caixa com microfone da plataforma, e não um campo com "Passar para os campos" | O campo de hoje grava áudio; um `urbi-input` perderia o microfone | Mantido o `urbi-redator` |
| "Publicar pede a autorização…" embaixo dos botões | Diz por que a rota pode recusar (409 `SEM_AUTORIZACAO`) | Acrescentada |
| Aviso de autorização com "Registrar autorização" e o passo a passo; "Anexar o documento assinado" embaixo | Ações de hoje | Mantidas |
| Prévia sem preço: "sob consulta" e não "Preço a definir" (no preenchido, aparece o preço) | É o que o app mostra sem preço | Mantido |
| Cartão 2 abre com uma frase: "Confira e complete…" ou, com fotos lidas, "A IA leu as fotos…" | Já era assim na main | Mantida |
| "Condomínio (R$)" e não "Condomínio (R$, opcional)" | Já era assim na main | Mantido |
| Exemplos: condomínio "1.200" (e não "850"); código "Em branco: IM-0001, IM-0002…" (e não "Ex.: JB-014") | Já eram assim na main; o do código diz o que acontece se ficar vazio | Mantidos |
| "Seu código" some depois que o rascunho existe | O código só vai na criação e não muda por esta tela; já era assim na main | Mantido |
| Rótulos com "· preenchido pela IA" | Spec 11 pede a marca em cada campo que a IA preencheu; na main já havia, no ditado e nas fotos | Mantido |
| "Preço (R$) · confira" e o aviso "Confira o preço: ele veio do anúncio." | O plano da rodada 5 § 5.4 (N4) pede o "confira" no preço | Mantido |
| Cartão 1: a dica "Envie as fotos de uma vez…" e o aviso "A IA já entendeu: …" | Já eram assim na main | Mantidos |
| Menu "mais" em cada foto, e não "toque numa foto" (na capa, ele cai embaixo do selo) | Na main eram botões à vista sob a foto; agora as mesmas ações ficam no menu (menos é mais, spec 2.6) | Mantido o menu |
| Menu "mais" no cartão 1 ("Refazer a leitura das fotos") e em "Para publicar" ("Pacote de lançamento", com rascunho) | O roteiro § 4.3 põe o "Refazer" no menu do cartão; os dois eram botões na main | Mantidos |
| Lista com o nome dos arquivos enviados, embaixo da área de soltar | É do seletor de arquivo da plataforma; a main usava o mesmo, com vários arquivos | Mantida |
| A frase de "Quem vê" é outra, mais longa | Diz a regra real: publicar pede autorização vigente; fora da Página, só vai em seleção o imóvel ativo ou reservado, com autorização | Mantida |

No claro, só as cores do tema mudam.
