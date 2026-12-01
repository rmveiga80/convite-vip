---
title: Empresas
summary: Cadastrar empresas, trocar a empresa ativa, definir a padrão e ativar ou desativar.
category: modulos
order: 120
screen_key: empresas
min_role: admin
keywords: empresas, multiempresa, criar empresa, empresa padrão, tornar padrão, trabalhar nela, ativar, desativar, renomear
---
**Finalidade.** Gerenciar as empresas atendidas pelo painel. Disponível para administradores.

## Cadastradas

Tabela com empresa, campanhas, usuários e status. Por linha:

- **Trabalhar nela**: troca a empresa ativa (o mesmo que o seletor do cabeçalho).
- **Tornar padrão**: define a empresa que responde no endereço raiz do site.
- **Nome → Salvar**: renomeia.
- **Desativar / Ativar**: empresa inativa some dos seletores e do site; os dados ficam guardados.

## Nova empresa

Informe o nome e clique em **Criar empresa**. A empresa nasce com a marca padrão; ajuste em **Marca** depois de trocar para ela.

## Restrições

Cada campanha tem endereço próprio `/c/<identificador>`, que não depende da empresa padrão.
