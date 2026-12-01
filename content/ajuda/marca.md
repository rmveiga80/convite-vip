---
title: Marca
summary: Nome, logotipo, cores, textos padrão, kit de fontes e preenchimento com IA da empresa ativa.
category: modulos
order: 130
screen_key: marca
min_role: admin
keywords: marca, identidade, logotipo, logo, cores, paleta, textos padrão, razão social, encarregado, lgpd, rodapé, kit adobe fonts, ver landing, json, ia, quiz, white-label
tour: {"page": "/admin/marca", "steps": [{"selector": "#brand-form [name=name]", "title": "Identidade", "text": "Nome da marca, nome do painel, razão social, canal do encarregado de dados e texto do rodapé. O nome aparece onde os textos usam {marca}."}, {"selector": "#logo-file", "title": "Logotipo", "text": "PNG, SVG, JPEG ou WebP até 400 KB, na versão para fundo escuro. Sem logotipo, o nome é exibido em texto."}, {"selector": "#palette-preview", "title": "Cores", "text": "Seis cores: fundo, principal e sua variação clara, destaque e sua variação clara, texto. Mantenha contraste de pelo menos 4,5:1 entre texto e fundos."}, {"selector": "[name=default_headline]", "title": "Textos padrão", "text": "Título, mensagem e frase do presente usados quando a campanha não define os seus."}, {"selector": ".pagehead__actions", "title": "IA e landing", "text": "Gerar JSON para a IA e Importar respostas preenchem o formulário com um quiz; Ver landing page abre a landing da empresa ativa."}]}
---
**Finalidade.** Definir a identidade que o convidado vê (landing, convite, política de privacidade) e que o painel usa. Cada empresa tem a sua. Disponível para administradores.

## Identidade

- **Nome da marca**: como aparece para o convidado e nos textos com `{marca}`.
- **Nome do produto / painel**: título do painel administrativo.
- **Razão social** e **Canal do encarregado de dados (LGPD)**: entram na política de privacidade.
- **Texto do rodapé**: opcional.

## Logotipo

PNG, SVG, JPEG ou WebP, até 400 KB, na versão para **fundo escuro**. Sem logotipo, o nome é exibido em texto. **Remover** volta ao nome.

## Cores

Fundo escuro, cor principal e sua variação clara, destaque e sua variação clara, texto sobre escuro. O destaque é usado em botões, filetes e QR Code. Mantenha contraste mínimo de 4,5:1 entre texto e fundos; a amostra abaixo dos campos mostra a paleta.

## Textos padrão

Título, mensagem principal e frase do presente usados quando a campanha não define os seus. `{marca}` é substituído pelo nome.

## Kit Adobe Fonts

Opcional. Identificador do kit para a tipografia do convite; vazio usa as fontes do sistema.

## Botões

- **Salvar marca**.
- **Gerar JSON para a IA** e **Importar respostas**: veja [Preencher Marca ou campanha com a IA](/admin/ajuda/artigo/tutorial-quiz-ia).
- **Ver landing page**: abre a landing da campanha da empresa ativa (ou uma prévia da marca, se ainda não houver campanha).

## Restrições

A importação de JSON não envia logotipo; use o campo de arquivo. Alterações entram em vigor imediatamente para novos acessos.
