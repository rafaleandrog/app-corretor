# Conferência visual do #493: remover o imóvel em negociação e "Imóvel removido"

Capturas com `capturar.mjs pinguim … --frontend`, conta de demonstração, só leitura (nada foi instalado nem gravado). Os
dois estados são **simulados no navegador da captura** (`SIMULAR`): a primeira negociação com o imóvel removido e a recusa
409 da remoção. Nas de `recusa-*`, um compilado local, fora da branch, aciona o Remover sozinho.

| Diferença contra a tela de hoje | Causa | Decisão |
|---|---|---|
| A recusa ao remover o imóvel traz "Agora não" e "Abrir a negociação" (antes a remoção passava) | passo 3 da issue | janela de confirmação da plataforma, sem componente novo; cabe a 390 px. O cliente em negociação usa a mesma |
| "Imóvel removido" no lugar do código, na lista e no cabeçalho da negociação | passo 4 da issue | mesma linha e mesmo estilo do nome do imóvel |
| Na negociação órfã, os botões de proposta continuam à vista e respondem 409 com a frase | a issue pede a recusa no servidor | mantidos: mexer neles é da tela da #497, que acabou de mudar |

A frase nova da confirmação de "Remover contato" (o que é cancelado, arquivado e revogado) é só texto na mesma janela.
