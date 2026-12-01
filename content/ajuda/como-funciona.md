---
title: Como funciona, do convite ao evento
summary: O ciclo campanha → lote → convite → resgate → acompanhamento.
category: apresentacao
order: 20
keywords: fluxo, ciclo, etapas, campanha, lote, convite, resgate, acompanhamento, como funciona
---
O sistema segue sempre o mesmo ciclo, em cinco etapas.

1. **Campanha.** Crie a campanha do evento em **Campanhas → Nova campanha**: nome, textos que o convidado verá, convites por código (normalmente 2: convidado + acompanhante), prazo de resgate e status. Deixe em *Rascunho* enquanto prepara; só campanhas *Ativas* aceitam resgates.
2. **Lote.** Em **Lotes → Gerar lote**, escolha a campanha e cole a lista de destinatários (uma linha por convite) ou informe só a quantidade. Cada linha vira um código `HC-XXXX-XXXX`.
3. **Convite.** Em **Convites**, abra o código e clique em **Baixar PNG**: a arte sai personalizada com nome, código e QR Code. Envie pelo WhatsApp e clique em **Marcar enviado**.
4. **Resgate.** O convidado abre o QR Code ou o endereço impresso, digita o código, aceita a política de privacidade e informa nome, e-mail, telefone e acompanhante. O código passa a *Resgatado* e não pode ser reutilizado.
5. **Acompanhamento.** O **Painel** mostra gerados, enviados, resgatados, confirmados e conversão, por campanha, lote, responsável comercial e período. **Convidados** lista quem confirmou; **Exportar CSV** gera a lista para a portaria.

## Regras que valem em todo o ciclo

- A landing **nunca mostra data, horário ou local** enquanto a campanha não tiver a opção *Divulgar* marcada.
- Um código perdido é **reemitido** (o antigo deixa de valer); um convite indevido é **cancelado**. Nos dois casos o histórico é preservado.
- Tudo o que a equipe faz fica registrado na **Auditoria**.

Veja também: [Checklist da primeira campanha](/admin/ajuda/artigo/checklist-primeira-campanha).
