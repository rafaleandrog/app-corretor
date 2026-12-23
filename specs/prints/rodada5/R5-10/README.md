# R5-10 — Início · Hoje e primeiro uso (#454)

Capturas do frontend desta branch servido na instância `pinguim` (só leitura, conta "(demo)"; nada foi instalado),
com `scripts/conferencia-visual/capturar.mjs … R5-Inicio= --frontend`.

| Arquivo | O que é |
|---|---|
| `R5-Inicio-computador-escuro.png`, `R5-Inicio-escuro.png` | Hoje, dados da conta demo |
| `R5-Inicio-computador-claro.png`, `R5-Inicio-claro.png` | Hoje, esquema claro |
| `R5-Inicio-primeiro-uso-computador-escuro.png`, `R5-Inicio-primeiro-uso-escuro.png` | Primeiro uso. **A conta demo não alcança este estado:** as três leituras do Início (`/inicio`, `/para-voce`, `/numeros`) foram respondidas dentro do navegador com uma conta vazia (tela de teste), com os componentes e o tema da instância |

## Diferenças para a referência

| Diferença | Causa | Decisão |
|---|---|---|
| Sem o nome na saudação ("Boa noite." em vez de "Boa noite, Rafael.") | A identidade usada pela captura por token não traz o nome | Fica; o teste de tela cobre o nome |
| Sem "N decisões e N compromissos" no cabeçalho | A conta demo não tem decisão nem compromisso hoje | Fica |
| Seletor "Conta" no cabeçalho | Quem captura atende várias contas | Fica (cabeçalho, R5-03) |
| Linhas, horários e números diferentes; linha de temperatura ("Quente", "Frio"); "Assumir" | Dados da conta demo; a fila e as passagens de hoje entram na lista com as ações que já tinham | Fica: nada de hoje some |
| "Primeiros passos" aparece na conta demo | A conta demo tem 3 de 5 passos | Fica |
| Avatar sem a cor do agente | `urbi-avatar` não recebe cor por agente | Fica: o ícone diz quem é |
| Rótulo visível "Nova tarefa para hoje" acima do campo | O campo precisa de rótulo (teste de rótulos) | Fica, como o "Buscar" de outras telas |
| Aviso abaixo dos números ("Visitas à Página: ainda sem dados…") | Ausência é traço e frase, nunca zero | Fica |
| Nas capturas, números no celular em três cartões | As capturas são de antes do ajuste. Hoje são pílulas: o `urbi-kpi` vira pílula sozinho até 900 px | Ajustado; capturas do celular não refeitas |
| Passos com "Feito" e "Fazer", sem marca de seleção nem seta | Primitivos usados; a lista é a de hoje com barra de progresso | Fica |
| Primeiro uso: "Cadastrar um cliente" primário, cartão "Exemplo" e agenda com vazio ilustrado | Vazios de hoje (#283), que continuam | Fica |
| Nas capturas do primeiro uso, "Nada feito sozinho hoje." | As capturas são de antes do ajuste. Hoje, com todos os agentes desligados, a tela diz "Os agentes ainda estão desligados…"; com algum ligado, ou sem ler o estado, "Nada feito sozinho hoje." | Ajustado; capturas do primeiro uso não refeitas |
| Primeiro uso no computador: aviso da conta de teste só na coluna principal, e o do CRECI junto | A moldura não tem faixa de largura toda | Fica |
