---
title: Mensagens e validações do painel
summary: O que cada aviso do painel significa e como resolver.
category: problemas
order: 10
keywords: mensagens, erro, validação, aviso, não consigo salvar, não consigo concluir, cadastro
---
| Mensagem | Causa | O que fazer |
|---|---|---|
| Informe o nome da campanha. | Nome com menos de 3 caracteres. | Escreva o nome completo. |
| Já existe uma campanha com este identificador. | Identificador repetido. | Use outro identificador ou deixe em branco para gerar. |
| Identificador inválido. | Caracteres não permitidos no JSON importado. | Use letras minúsculas, números e hífens. |
| Entre 1 e 20. / Convites por código deve ser entre 1 e 20. | Valor fora da faixa. | Ajuste o número. |
| Use um caminho em /img/... ou uma URL https. | Imagem de capa inválida. | Informe o caminho no servidor ou uma URL https. |
| Quantidade deve ser entre 1 e 5000. | Lote grande demais ou vazio. | Divida em lotes menores. |
| Campanha arquivada não recebe novos convites. | Lote para campanha arquivada. | Mude o status da campanha. |
| Convite já resgatado não pode ser reemitido / cancelado. | Código já confirmado. | Veja o convidado no detalhe; se indevido, admin elimina os dados e a equipe gera um código novo. |
| Este convite já foi reemitido. / Convite já está inativo. | Código já substituído ou cancelado. | Trabalhe com o código novo. |
| A senha deve ter pelo menos 10 caracteres / combinar letras e números. | Senha fraca. | Escolha outra senha. |
| Já existe usuário com este e-mail. | E-mail repetido. | Use outro e-mail ou edite o usuário existente. |
| Informe o nome da empresa. | Empresa nova sem nome. | Preencha o nome. |
| Cor inválida (#RRGGBB). | Cor fora do formato. | Use seis dígitos hexadecimais, ex.: `#A03523`. |
| Logotipo acima de 400 KB. | Arquivo grande. | Reduza a imagem. |
| JSON inválido. | Texto colado não é um JSON. | Copie apenas o JSON devolvido pela IA. |
| Campos preenchidos... Revise: ... | Importação com campos inválidos. | Corrija os campos indicados antes de salvar. |
| Sessão expirada / página de login | Sessão de 8 horas terminou ou CSRF inválido. | Entre novamente e repita a ação. |
