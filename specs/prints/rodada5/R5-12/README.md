# R5-12 — Para você (#456): conferência visual

Capturas do `frontend/index.js` desta branch na homologação `pinguim`, só leitura, conta "(demo)".
A conta demo não tem decisão pendente (`real-conta-demo-computador.png`, com as respostas reais). Para as três
referências, `GET /para-voce` foi **simulado dentro do navegador** com dados de exemplo; nada foi gravado.

| Referência | Computador | Celular |
|---|---|---|
| `R5-Para-voce` | `R5-Para-voce-computador.png` | `R5-Para-voce.png` |
| `R5-Para-voce-feito` | `R5-Para-voce-feito-computador.png` | `R5-Para-voce-feito.png` |
| `R5-Para-voce-decisao` | — | `R5-Para-voce-decisao.png` |
| claro | `claro-computador.png` | `claro-celular.png` |

| Diferença | Causa | Decisão |
|---|---|---|
| Sem "Ana escreveu: …" citado no cartão | a rota não devolve a fala do cliente | não aparece; o texto pronto do agente, quando há, aparece entre aspas |
| Trilha com o texto curto da rota ("Classificou negociar · certeza alta") | `trilha[].texto` é o que há | usa o da rota |
| Passos dos agentes sem hora | a rota só guarda `em` na chegada e na regra (R5-F1) | passo sem hora aparece sem hora |
| Sem "há 12 min" na linha | a rota não dá a chegada da decisão fora da trilha | mostra o prazo (`prazo_ate`) |
| Selo do assunto ("decidir preço") no cartão | já existe hoje | continua |
| Linha do feito diz o verbo ("lembrou") | já existe hoje (etiqueta do verbo) | continua, no apoio |
| "Sugere R$ 1.390.000,00" | já existe hoje (com centavos) | continua |
| Seletor "Conta" no cabeçalho | o usuário da captura atende várias contas | do app |
| Cores | tema da plataforma (D-173) | não normativo |
