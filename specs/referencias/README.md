# Referências de mercado mapeadas na prática (Verta e Neutto)

Insumo para o comparativo e para propor mudanças ao Estado da Arte. **Não é spec**: onde divergir da spec ou do código, vale a spec. Nada aqui altera `.claude/estado-da-arte/estado-da-arte.md` (só PR que o dono mergeia).

| Arquivo | Para quê |
|---|---|
| `prompt-extensao-chrome.md` | Prompt para a extensão do Claude no Chrome mapear o produto logado |
| `_modelo/mapa.md` | Formato do mapa de cada produto |
| `roteiro-captura.md` + `scripts/capturar-referencia.mjs` | Prints e inventário automáticos no seu computador |
| `verta/`, `neutto/` | `mapa.md`, `telas.json`, `png/`, `dados/` de cada produto |
| `comparativo.md` | (a criar numa sessão Code) matriz função × produto × nosso app × lacuna |

Fluxo: extensão mapeia (texto) → script fotografa (PNG e dados) → commit → sessão Code consolida.
Regras: só a sua conta, só leitura, dados pessoais mascarados, funcionalidade e fluxo (não marca, texto de marketing nem código).
