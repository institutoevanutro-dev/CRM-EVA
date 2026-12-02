---
impacto: capacidade_nova
secao: corrigido
titulo: O WAHA passa a buscar sozinho a versão atual do WhatsApp Web ao ligar
---

O WAHA traz embutida uma versão do WhatsApp Web, e o WhatsApp para de aceitar as antigas sem aviso: foi o que derrubou as conexões por QR Code na noite de 30/11/2026. Agora o compose repassa ao WAHA a variável `WAHA_NOWEB_WA_VERSION`, que vale `auto-web` quando não está no `.env`: ao ligar, o WAHA busca a versão atual do WhatsApp Web e, se a busca falhar, segue com a embutida. Na próxima vez que o WhatsApp subir o mínimo, basta reiniciar o contêiner do WAHA, sem esperar uma versão nova do CRM. Quem precisar fixar uma versão põe `WAHA_NOWEB_WA_VERSION=2.3000.x` no `.env` (e `WAHA_NOWEB_WA_VERSION_FORCE=true` para usá-la mesmo se for mais antiga que a embutida). Um `.env` antigo, sem as duas variáveis, não precisa de edição. Portado do projeto original (DeskcommCRM PR #5549, de @Jutaosorio, que inclui o PR #5529, de @lebaneseforas-byte).
