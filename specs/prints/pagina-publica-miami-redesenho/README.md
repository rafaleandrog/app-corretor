# Página pública redesenhada no Miami (15/12/2026)

Capturas locais do `pc-pagina-publica` redesenhado sobre a skill `miami-design` (Chromium, montagem pelo
esbuild com a rota da vitrine simulada), para conferência até o dono aprovar a referência em `specs/layout/`.

| Arquivo | O que mostra |
|---|---|
| `real-390.png`, `real-1280.png` | Os dados reais da conta demo da homolog (sem foto, sem telefone, sem formulário no ar, 3 imóveis) |
| `completo-390.png`, `completo-1280.png` | A mesma página com foto (desenho genérico), WhatsApp, bairros, Instagram, formulário e 6 imóveis com capas de teste |
| `ficha-390.png`, `ficha-1280.png` | A ficha de um imóvel (página interna, 2fr 1fr no computador) |

As regras medidas (contraste, toque de 44 px, um só brilho, dois cartões tingidos, nada passando da borda a
320 e 390 px, prévia de 300 px com a forma de celular) estão no teste `testes/pagina-miami-chromium.test.ts`.
