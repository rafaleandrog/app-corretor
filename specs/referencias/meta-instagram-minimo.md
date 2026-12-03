# Instagram/Meta: conexão mínima para o MVP (03/12/2026)

**Já existe no app (0.1.67):** Conectar Instagram (login do próprio Instagram, sem página do Facebook), testar publicação, publicar agora, agendar no app (`eventos.agendar`), baixar pacote para agendar por fora, renovação do acesso de 60 dias por rotina diária. Docs: `apps/portal_corretor/docs/conexoes.md`; spec 9.2.

**O que falta para funcionar de verdade (não é código):**
1. Criar o app na Meta com "API do Instagram com login do Instagram" e deixá-lo em **modo de desenvolvimento**.
2. Gravar `meta_app_id` e `meta_app_secret` nos parâmetros da instância (issue #30, pendente do dono).
3. Adicionar as contas dos pilotos como **testadoras**. Em modo de desenvolvimento só elas conectam; basta para o MVP.
4. Fase 2 (corretores reais): P-26, verificação da empresa e revisão do app pela Meta.

**Continua bloqueado:** WhatsApp, DMs e comentários, porque precisam de verificação GET e corpo bruto do webhook (P-31 e P-32); não constam nos docs do SDK 108 (confirmar com a equipe da plataforma).

**Dificuldade do mínimo:** baixa no código (pronto), média na burocracia (Meta). Entra no MVP como "Publicar no Instagram" com contas de teste; "baixar pacote" é o plano B sempre disponível.
