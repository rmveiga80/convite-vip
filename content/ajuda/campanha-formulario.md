---
title: Campanha (formulário)
summary: Cada campo da campanha, os quatro status, campanha padrão, arte matriz e preenchimento com IA.
category: modulos
order: 30
screen_key: campanhas.form
keywords: campanha, formulário, criar campanha, editar campanha, identificador, slug, status, rascunho, ativa, encerrada, arquivada, título, mensagem, frase do presente, tema, identidade visual, imagem de capa, convites por código, meta, prazo de resgate, data, horário, local, divulgar, campanha padrão, arte matriz, json, ia
tour: {"page": "/admin/campanhas/nova", "steps": [{"selector": "[name=name]", "title": "Nome e identificador", "text": "O nome é interno. O identificador vira o endereço da campanha (/c/identificador) e é impresso nos convites; em branco, é gerado a partir do nome."}, {"selector": "[name=status]", "title": "Status", "text": "Comece em Rascunho. Só campanhas Ativas aceitam resgates. Encerrada bloqueia novos resgates; Arquivada some da landing."}, {"selector": "[name=headline]", "title": "Textos do convidado", "text": "Título, mensagem principal e frase do presente aparecem na landing e na arte. Em branco, valem os textos padrão definidos em Marca."}, {"selector": "[name=seats_per_code]", "title": "Convites por código", "text": "Quantas pessoas cada código dá direito. 2 = convidado + acompanhante."}, {"selector": "[name=event_date]", "title": "Dados do evento", "text": "Data, horário e local são opcionais e só aparecem ao convidado se Divulgar estiver marcado."}, {"selector": ".pagehead__actions", "title": "Preencher com a IA", "text": "Gerar JSON para a IA exporta um quiz; Importar respostas cola o JSON devolvido e preenche o formulário para revisão."}]}
---
**Finalidade.** Criar ou editar a campanha de um evento: textos que o convidado verá, regras de resgate e dados do evento.

## Campos

- **Nome** (obrigatório, mínimo 3 caracteres): nome interno.
- **Identificador (URL)**: endereço próprio da campanha, `/c/<identificador>`, impresso nos convites e no QR Code. Em branco, é gerado a partir do nome. Só letras minúsculas, números e hífens; não pode repetir o de outra campanha.
- **Status**: **Rascunho** (em preparação), **Ativa** (a única que aceita resgates), **Encerrada** (resgates bloqueados, dados mantidos), **Arquivada** (some da landing).
- **Descrição interna**: não aparece ao convidado.
- **Título na landing e no convite**: frase principal. Em branco usa o título padrão da marca.
- **Mensagem principal**: texto da landing e do convite. Em branco usa a mensagem padrão da marca.
- **Frase do presente**: texto ao lado do selo com o número de convites, na arte.
- **Identidade visual**: ícone decorativo do convite: carioca, carnaval, noite ou jantar.
- **Imagem de capa**: caminho em `/img/capas/...` (arquivo colocado no servidor pela TI) ou URL `https`. Entra no fundo da landing e do convite.
- **Convites por código**: de 1 a 20. Quantas pessoas cada código dá direito (2 = convidado + acompanhante). Pode ser ajustado por convite antes do resgate.
- **Quantidade total de convites (meta)**: apenas referência.
- **Prazo de resgate**: data e hora depois das quais o código não é mais aceito.
- **Dados do evento** (data, horário, local): opcionais. Só aparecem ao convidado, na página de confirmação, se **Divulgar** estiver marcado.
- **Campanha padrão da página inicial** (só ao editar): a campanha que responde no endereço raiz do site para esta empresa.

## Botões

- **Criar campanha** / **Salvar alterações**.
- **Gerar convites** (campanha salva): abre a criação de um lote já com esta campanha.
- **Arte matriz (HTML)** e **Arte matriz (PNG)**: o convite sem nome e sem código, para adaptações manuais em ferramentas de design.
- **Gerar JSON para a IA** e **Importar respostas**: preenchimento com ajuda de uma IA. Veja [Preencher Marca ou campanha com a IA](/admin/ajuda/artigo/tutorial-quiz-ia).

## Indicadores e lotes

Na campanha salva, o topo mostra gerados, enviados, resgatados, convidados e conversão da própria campanha, e o fim da página lista os lotes dela.

## Restrições

- Perfil de leitura só consulta.
- Mudar o identificador depois de enviar convites quebra os links já impressos. Evite.
- Mudar *Convites por código* não altera códigos já gerados; ajuste-os no detalhe do convite.

Veja também: [Criar uma campanha](/admin/ajuda/artigo/tutorial-criar-campanha).
