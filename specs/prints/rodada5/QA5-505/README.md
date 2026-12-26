# QA da rodada 5, #505 (PR 1): girar o tablet não apaga o que está digitado

Feita em 26/12/2026 na homologação (`pinguim`, conta demo 7, só leitura: nenhuma escrita passou), com o frontend da branch
servido no lugar do instalado. Em cada tela, o texto "Asa Sul, perto do parque" foi digitado em 1440 px, a janela passou
a 820 px e voltou a 1440 px, sem recarregar. O nome de pessoa real da conta demo foi trocado por "Corretor Exemplo" só no
navegador da captura; os demais nomes e telefones são os fictícios da conta demo.

**Antes e depois:** a mesma tela aberta com o frontend da `main` e com o da branch, em 16 telas × 1440, 820 e 390 px,
comparada pixel a pixel: iguais, fora o contador de avisos do shell e o ícone girando de "Pensando numa sugestão".

| Tela (campo) | Referência | 1440, digitado | 820, depois de girar | 1440, de volta | 390 | Referência do celular |
|---|---|---|---|---|---|---|
| Novo imóvel (Bairro) | <a href="../../../layout/png/R5-Novo-imovel-computador.png"><img src="../../../layout/png/R5-Novo-imovel-computador.png" width="240"></a> | <a href="R5-Novo-imovel-1440-digitado-escuro.png"><img src="R5-Novo-imovel-1440-digitado-escuro.png" width="240"></a> | <a href="R5-Novo-imovel-820-girado-escuro.png"><img src="R5-Novo-imovel-820-girado-escuro.png" width="160"></a> | <a href="R5-Novo-imovel-1440-de-volta-escuro.png"><img src="R5-Novo-imovel-1440-de-volta-escuro.png" width="240"></a> | <a href="R5-Novo-imovel-390-escuro.png"><img src="R5-Novo-imovel-390-escuro.png" width="120"></a> | <a href="../../../layout/png/R5-Novo-imovel.png"><img src="../../../layout/png/R5-Novo-imovel.png" width="120"></a> |
| Conversa da ficha (mensagem) | <a href="../../../layout/png/R5-Cliente-conversa-computador.png"><img src="../../../layout/png/R5-Cliente-conversa-computador.png" width="240"></a> | <a href="R5-Cliente-conversa-1440-digitado-escuro.png"><img src="R5-Cliente-conversa-1440-digitado-escuro.png" width="240"></a> | <a href="R5-Cliente-conversa-820-girado-escuro.png"><img src="R5-Cliente-conversa-820-girado-escuro.png" width="160"></a> | <a href="R5-Cliente-conversa-1440-de-volta-escuro.png"><img src="R5-Cliente-conversa-1440-de-volta-escuro.png" width="240"></a> | <a href="R5-Cliente-conversa-390-escuro.png"><img src="R5-Cliente-conversa-390-escuro.png" width="120"></a> | <a href="../../../layout/png/R5-Cliente-conversa.png"><img src="../../../layout/png/R5-Cliente-conversa.png" width="120"></a> |
| Ajustes › Seu perfil (Regiões que atende) | sem imagem de computador | <a href="R5-Ajustes-perfil-1440-digitado-escuro.png"><img src="R5-Ajustes-perfil-1440-digitado-escuro.png" width="240"></a> | <a href="R5-Ajustes-perfil-820-girado-escuro.png"><img src="R5-Ajustes-perfil-820-girado-escuro.png" width="160"></a> | <a href="R5-Ajustes-perfil-1440-de-volta-escuro.png"><img src="R5-Ajustes-perfil-1440-de-volta-escuro.png" width="240"></a> | <a href="R5-Ajustes-perfil-390-escuro.png"><img src="R5-Ajustes-perfil-390-escuro.png" width="120"></a> | <a href="../../../layout/png/R5-Ajustes-perfil.png"><img src="../../../layout/png/R5-Ajustes-perfil.png" width="120"></a> |
| Ficha › Atividade (Registrar um contato) | <a href="../../../layout/png/R5-Cliente-atividade-computador.png"><img src="../../../layout/png/R5-Cliente-atividade-computador.png" width="240"></a> | <a href="R5-Cliente-atividade-1440-digitado-escuro.png"><img src="R5-Cliente-atividade-1440-digitado-escuro.png" width="240"></a> | <a href="R5-Cliente-atividade-820-girado-escuro.png"><img src="R5-Cliente-atividade-820-girado-escuro.png" width="160"></a> | <a href="R5-Cliente-atividade-1440-de-volta-escuro.png"><img src="R5-Cliente-atividade-1440-de-volta-escuro.png" width="240"></a> | <a href="R5-Cliente-atividade-390-escuro.png"><img src="R5-Cliente-atividade-390-escuro.png" width="120"></a> | <a href="../../../layout/png/R5-Cliente-atividade.png"><img src="../../../layout/png/R5-Cliente-atividade.png" width="120"></a> |
| Ficha (Nova tarefa) | <a href="../../../layout/png/R5-Cliente-computador.png"><img src="../../../layout/png/R5-Cliente-computador.png" width="240"></a> | <a href="R5-Cliente-1440-digitado-escuro.png"><img src="R5-Cliente-1440-digitado-escuro.png" width="240"></a> | <a href="R5-Cliente-820-girado-escuro.png"><img src="R5-Cliente-820-girado-escuro.png" width="160"></a> | <a href="R5-Cliente-1440-de-volta-escuro.png"><img src="R5-Cliente-1440-de-volta-escuro.png" width="240"></a> | <a href="R5-Cliente-390-escuro.png"><img src="R5-Cliente-390-escuro.png" width="120"></a> | <a href="../../../layout/png/R5-Cliente.png"><img src="../../../layout/png/R5-Cliente.png" width="120"></a> |

Esquema claro, 820 px depois de girar:

<a href="R5-Novo-imovel-820-girado-claro.png"><img src="R5-Novo-imovel-820-girado-claro.png" width="240"></a>

| Diferença | Causa | Decisão |
|---|---|---|
| Seletor **Conta** no cabeçalho, e tudo um pouco mais baixo | quem capturou atende várias contas | igual à `main`; mantida |
| Dados diferentes dos da referência | são os da conta demo | mantida |
| Na Conversa, de volta a 1440 px, a coluna abre no topo e o campo fica abaixo da dobra | em 820 px quem rola é a página, não a coluna; na `main` a coluna também voltava ao topo | mantida; o texto e o foco continuam |
| Depois de girar, o campo de uma linha segue com o foco e aceita digitação, mas sem o contorno até ser tocado de novo | o Chromium perde o `:focus-within` quando a coluna muda de lugar na moldura | mantida: refazer o foco dispararia os eventos de saída do campo; na `main` o foco se perdia |
