---
title: Painel (indicadores e filtros)
summary: O que cada número do Painel mede e como filtrar por campanha, lote, status, empresa, responsável e período.
category: modulos
order: 10
screen_key: painel
keywords: painel, dashboard, indicadores, kpi, conversão, filtros, relatório, gráfico, resgates por dia, por responsável
tour: {"page": "/admin", "steps": [{"selector": ".filters", "title": "Filtros", "text": "Campanha, lote, status, empresa do destinatário, responsável comercial e período. Os seletores aplicam o filtro na hora; o período usa os campos De e Até."}, {"selector": ".kpis", "title": "Indicadores", "text": "Gerados, Enviados, Resgatados, Convidados confirmados, Disponíveis e Conversão envio → resgate. Todos respeitam os filtros."}, {"selector": ".pagehead__actions", "title": "Gerar convites e Exportar CSV", "text": "Gerar convites abre a criação de um lote. Exportar CSV baixa a lista de convites com os filtros atuais."}]}
---
**Finalidade.** Visão geral da empresa ativa: quantos convites existem, quantos foram enviados e resgatados, e como está a conversão.

## Indicadores

- **Convites gerados**: códigos criados, sem contar cancelados e reemitidos.
- **Enviados**: códigos marcados como enviados ao destinatário.
- **Resgatados**: códigos já confirmados pelo convidado na landing.
- **Convidados confirmados**: pessoas confirmadas, somando convidado principal e acompanhantes informados.
- **Disponíveis**: códigos ainda não resgatados (status *Disponível* ou *Enviado*).
- **Conversão envio → resgate**: resgatados ÷ enviados, em porcentagem.

## Filtros

**Campanha**, **Lote**, **Status**, **Empresa** (do destinatário), **Responsável** (comercial) e período **De / Até** (data de criação do convite). Os seletores aplicam o filtro ao mudar; as datas, ao sair do campo. Os mesmos filtros valem para o botão **Exportar CSV**.

## Blocos

- **Resgates por dia**: evolução das confirmações no período.
- **Por responsável comercial**: gerados, enviados, resgatados e conversão de cada responsável. Útil para cobrar envios.
- **Por empresa**: gerados e resgatados por empresa do destinatário.
- **Últimos resgates**: as confirmações mais recentes, com convidado, empresa e quando.

## Botões

- **Gerar convites**: abre Lotes → Gerar lote.
- **Exportar CSV**: baixa a lista de convites com os filtros atuais, para abrir no Excel.

## Restrições

Perfis de leitura veem os mesmos números, mas sem códigos completos na exportação.

Veja também: [Convites](/admin/ajuda/artigo/convites-lista), [Exportar CSV](/admin/ajuda/artigo/exportar-csv).
