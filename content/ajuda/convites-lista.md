---
title: Convites (lista)
summary: Todos os códigos da empresa ativa, com busca, filtros e os cinco status.
category: modulos
order: 70
screen_key: convites.lista
keywords: convites, códigos, lista, busca, filtros, status, disponível, enviado, resgatado, cancelado, reemitido, marcar enviado
tour: {"page": "/admin/convites", "steps": [{"selector": ".filters", "title": "Busca e filtros", "text": "Busque por nome, empresa, código ou e-mail do convidado. Filtre por campanha, lote, status, empresa, responsável e período."}, {"selector": ".table", "title": "Lista", "text": "Cada linha é um código. Clique no código para abrir o detalhe; Marcar enviado registra o envio na hora."}, {"selector": ".pagehead__actions", "title": "Exportar", "text": "Exportar CSV baixa a lista com os filtros atuais."}]}
---
**Finalidade.** Localizar qualquer convite e acompanhar seu status.

## Busca e filtros

Campo de busca por **nome do destinatário, empresa, código ou e-mail do convidado**, mais os filtros de campanha, lote, status, empresa, responsável e período.

## Status de um convite

- **Disponível**: gerado, ainda não enviado.
- **Enviado**: marcado como enviado ao destinatário (com data).
- **Resgatado**: confirmado pelo convidado; não pode ser usado de novo.
- **Cancelado**: inativado com motivo; não aceita resgate.
- **Reemitido**: substituído por um código novo; o antigo deixa de valer.

## Colunas e ações

Código, destinatário, empresa, responsável, lote, status, data de envio e convidado (quando resgatado). **Marcar enviado** aparece nas linhas ainda não enviadas. Clique no código para o detalhe.

## Botões

- **Gerar convites**: abre a criação de lote.
- **Exportar CSV**: lista com os filtros atuais.

## Restrições

Perfis de leitura veem o código parcialmente oculto e não executam ações.

Veja também: [Convite (detalhe)](/admin/ajuda/artigo/convite-detalhe).
