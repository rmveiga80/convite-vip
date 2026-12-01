---
title: Gerar lote
summary: Como gerar códigos com ou sem destinatário, inclusive colando a lista do Excel.
category: modulos
order: 50
screen_key: lotes.form
keywords: gerar lote, criar lote, quantidade, destinatários, lista, excel, colar, responsável comercial, convites por código
tour: {"page": "/admin/lotes/novo", "steps": [{"selector": "[name=campaign_id]", "title": "Campanha", "text": "Os códigos pertencem a esta campanha e só valem na landing dela."}, {"selector": "[name=quantity]", "title": "Quantidade", "text": "Gera códigos sem destinatário (reserva). É ignorada quando você cola a lista de destinatários."}, {"selector": "[name=recipients]", "title": "Destinatários", "text": "Uma linha por convite: Nome; Empresa; Responsável comercial; Observações. Pode colar direto do Excel."}]}
---
**Finalidade.** Criar um conjunto de códigos para uma campanha.

## Campos

- **Campanha**: dona dos códigos. Um código só vale na landing da própria campanha.
- **Nome do lote**: ex.: "Clientes Rio – 1ª onda".
- **Quantidade** (1 a 5000): gera códigos **sem destinatário** (reserva técnica). Ignorada se houver lista de destinatários.
- **Convites por código**: herdado da campanha; pode ser alterado para este lote.
- **Descrição / observações**: anotação interna.
- **Destinatários (opcional)**: uma linha por convite, no formato `Nome; Empresa; Responsável comercial; Observações`. Pode colar direto do Excel (as colunas viram `;` ou tabulações). Só o nome é obrigatório.

## Como usar

1. Escolha a campanha e dê um nome ao lote.
2. Cole a lista de destinatários **ou** informe a quantidade.
3. Clique em **Gerar lote**. Os códigos aparecem na página do lote.

## Restrições

- Perfil de leitura não gera lotes.
- Um lote não pode ser apagado; códigos indevidos são cancelados individualmente.

Veja também: [Gerar um lote a partir do Excel](/admin/ajuda/artigo/tutorial-gerar-lote-excel).
