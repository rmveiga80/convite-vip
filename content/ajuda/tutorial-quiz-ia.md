---
title: Preencher Marca ou campanha com a IA
summary: Gerar o quiz em JSON, responder numa IA e importar as respostas no formulário.
category: tutoriais
order: 90
keywords: tutorial, ia, inteligência artificial, chatgpt, claude, gemini, json, quiz, importar respostas, preencher formulário, gerar json
---
Funciona em **Marca** (admin) e na tela de **campanha** (operador e admin).

1. Clique em **Gerar JSON para a IA**. Um arquivo é baixado com instruções, o esquema dos campos, um exemplo e os valores atuais.
2. Abra uma IA (ChatGPT, Claude, Gemini...) e cole o conteúdo do arquivo. Ela conduz um quiz, uma pergunta por vez.
3. Ao final, copie o **JSON** que a IA devolver (pode vir dentro de um bloco de código; o painel aceita).
4. No painel, clique em **Importar respostas**, cole o JSON e em **Preencher formulário**.
5. Os campos são validados (cores em `#RRGGBB`, datas, status, identificador já usado...) e preenchidos. A linha de status indica quantos campos entraram e o que precisa de revisão.
6. Revise e clique em **Salvar marca**, **Criar campanha** ou **Salvar alterações**. Nada é gravado antes disso.

**Restrições:** o JSON não envia logotipo nem imagem de capa; use os campos próprios. Campos inválidos ficam em branco para você corrigir.
