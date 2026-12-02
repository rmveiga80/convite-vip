---
title: Enviar o convite pelo WhatsApp e marcar como enviado
summary: Gerar a arte personalizada, enviar e registrar o envio.
category: tutoriais
order: 30
keywords: tutorial, enviar, whatsapp, arte, png, baixar, marcar enviado, qr code
---
**Quem pode:** operador e admin.

1. Em **Convites** (ou na página do lote), clique no código do destinatário.
2. Clique em **Baixar PNG**. A imagem 1080 × 1350 sai com o nome do destinatário, o código, o endereço de resgate e o QR Code.
3. Envie a imagem pelo WhatsApp do responsável comercial, com uma mensagem curta.
4. Volte ao painel e clique em **Marcar enviado** (no detalhe ou direto na lista). A data de envio é registrada e o status passa a *Enviado*.
5. Acompanhe em **Painel → Por responsável comercial** quem ainda não enviou.

**Envio em massa:** a TI pode gerar todos os PNGs de um lote de uma vez com o script `npm run invite -- --batch <nº do lote>` (veja a referência técnica).

**Arte matriz:** para peças sem nome e sem código, use **Arte matriz** na campanha.

**Restrições:** a arte só é gerada para códigos ativos; perfis de leitura não veem a arte. Cada geração fica registrada na Auditoria.
