# Referências de mercado mapeadas na prática (Verta e Neutto)

Insumo para o comparativo e para propor mudanças ao Estado da Arte. **Não é spec**: onde divergir da spec ou do código, vale a spec. Nada aqui altera `.claude/estado-da-arte/estado-da-arte.md` (só PR que o dono mergeia).

| Arquivo | Para quê |
|---|---|
| `prompt-extensao-chrome.md` | Prompt para a extensão do Claude no Chrome mapear o produto logado |
| `_modelo/mapa.md` | Formato do mapa de cada produto |
| `roteiro-captura.md` + `scripts/capturar-referencia.mjs` | Prints e inventário automáticos no seu computador |
| `verta/`, `neutto/` | `mapa.md`, `telas.json`, `png/`, `dados/` de cada produto |
| `verta/`, `neutto/mapa.md` | Mapa de cada produto, feito separado |
| `fluxo-alvo-crm-conteudo.md`, `plataforma-urbiverso.md`, `comparativo-verta-neutto-nosso.md`, `DIARIO.md` | Análise, limites da plataforma, comparação (sem o Neutto ainda) e registro do estudo |
| `sintese-verta-neutto-nosso.md` | Junção: comum, diferente, aproveitar, princípios do app enxuto |
| `proposta-estado-da-arte-v2.md` | Rascunho do Estado da Arte v2 (MVP garantido, spikes, ondas); vira PR depois da aprovação do dono |
| `issues-propostas.md` | Issues em rascunho e decisões que as bloqueiam (nada publicado) |

Fluxo: extensão mapeia (texto) → script fotografa (PNG e dados) → commit → sessão Code consolida.
Regras: só a sua conta, só leitura, dados pessoais mascarados, funcionalidade e fluxo (não marca, texto de marketing nem código).
- `fabianoculler/analise.md` e `meta-instagram-minimo.md` (rodada 3)
