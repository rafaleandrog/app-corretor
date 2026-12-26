# Conferência visual do #497: página do Negócio

Capturas com `capturar.mjs pinguim … R5-Negocio= --frontend --esquema escuro`, conta de demonstração, só leitura
(nada foi instalado nem gravado). O estado é **simulado no navegador da captura** (`SIMULAR`): a negociação em
`aguardando_corretor` com uma oferta registrada à mão; por isso o cabeçalho ainda diz "Rodada 2". As de
`negociador-*` usam um compilado local, fora da branch, com a tela forçada ao papel do negociador humano.

| Diferença contra a tela de hoje | Causa | Decisão |
|---|---|---|
| Selo "só você e o corretor veem" e a frase abaixo do mandato (negociador humano) | passo 4 da issue | cabe nos dois tamanhos, sem passar da borda |
| Com o Negociador IA conduzindo, a oferta à mão diz "Aceitar a oferta…", não "O Negociador parou aqui" | o estado agora é `aguardando_corretor` | mantém a frase de hoje |
| O negociador humano, com o Negociador IA conduzindo, lê "a vez é do corretor", "A oferta espera o corretor" e "Espera o corretor" | a vez só é dele quando é ele quem conduz | igual à tela de hoje |
