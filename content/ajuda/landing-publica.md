---
title: Landing pública (o que o convidado vê)
summary: As telas de resgate, cadastro, consentimento e confirmação, e as mensagens de erro.
category: modulos
order: 150
keywords: landing, página do convidado, resgate, cadastro, consentimento, política de privacidade, confirmação, qr code, endereço, mensagens de erro
---
O convidado chega pelo QR Code ou pelo endereço impresso na arte (`/c/<identificador>` da campanha).

## Etapa 1: código

Campo para digitar o código `HC-XXXX-XXXX` (aceita minúsculas e sem hífens). Mensagens possíveis: código não reconhecido, já resgatado, não disponível (cancelado), resgates encerrados, prazo encerrado, muitas tentativas.

## Etapa 2: cadastro

Nome completo, e-mail, telefone e nome do acompanhante (quando o código dá direito a mais de uma pessoa). Caixa de **consentimento** com link para a política de privacidade, obrigatória. A etapa tem tempo limitado; expirado, o convidado volta ao código.

## Etapa 3: confirmação

Mensagem de confirmação com o título da campanha. **Data, horário e local só aparecem se a campanha tiver "Divulgar" marcado.**

## Política de privacidade

Página `/privacidade` com a razão social e o canal do encarregado definidos em Marca.

## Restrições e proteções

- Cada código é de uso único, mesmo com cliques simultâneos.
- Tentativas repetidas de adivinhar códigos são bloqueadas temporariamente.
- A landing usa a marca da empresa dona da campanha.

Veja também: [Mensagens da landing](/admin/ajuda/artigo/mensagens-da-landing).
