# Páginas públicas seguem o padrão Miami — vale em toda sessão deste repositório

Decisão do dono (14/12/2026). A área autenticada segue o Padrão B da plataforma (primitivos `urbi-*`); toda
**página pública** (o que o visitante ou o cliente abre sem login, em `apps/portal_corretor/frontend/publico/`)
segue o padrão Miami descrito em `specs/paginas_publicas.md`.

1. **Página pública nova ou alterada** usa a paleta, as três fontes e os componentes do modelo Miami
   (`frontend/publico/estilo-miami.ts`, a página do corretor redesenhada sobre a skill) e cobre as cinco partes do modelo: cor,
   conteúdo, links, conexões com o app e edição. Não invente outra identidade; outro modelo só por decisão do dono.
2. **Antes do commit**, confira as regras medíveis: a página nova entra no teste `testes/pagina-miami-chromium.test.ts`
   (ou num irmão dele) com as mesmas asserções: fundo escuro, um só brilho, contraste ≥ 4,5:1, ≤ 36 px,
   toque de 44 px, nada passando da borda a 320 e 390 px.
3. **Nunca** cor literal, token do tema da instância, fonte de servidor de terceiros, CSS ou HTML vindo do
   corretor, nem a identidade Miami nas telas autenticadas.
4. Página pública que ainda está clara (Seleção, Portal do Cliente, Atendente) passa ao padrão quando for
   mexida, ou numa issue própria; não de passagem num PR de outro assunto.
