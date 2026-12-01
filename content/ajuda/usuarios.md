---
title: Usuários
summary: Criar, editar, redefinir senha e desativar usuários; vincular operadores a uma empresa.
category: modulos
order: 110
screen_key: usuarios
min_role: admin
keywords: usuários, equipe, criar usuário, perfil, senha, redefinir senha, desativar, editar e-mail, empresa do usuário, empresa nova
---
**Finalidade.** Gerenciar quem acessa o painel. Disponível para administradores.

## Equipe

Tabela com nome, e-mail, perfil, empresa, ativo e último acesso. Por linha:

- **Editar**: altera nome e e-mail.
- **Perfil** (seletor): admin, operador ou leitura. Ao virar operador/leitura, o usuário precisa de uma empresa.
- **Nova senha → Redefinir**: define uma senha nova (mínimo 10 caracteres, com letras e números).
- **Desativar / Ativar**: bloqueia ou libera o acesso sem apagar o histórico.

Você não pode alterar o próprio perfil nem se desativar.

## Novo usuário

Nome, e-mail, senha inicial e perfil. Para **operador** e **leitura**, escolha a **empresa**: uma já cadastrada ou **Empresa nova** (criada na hora com o nome informado). Administradores são globais e não têm empresa fixa.

## Restrições

E-mails são únicos. Senhas fracas são recusadas. Todas as ações ficam na Auditoria.

Veja também: [Perfis de acesso e empresa ativa](/admin/ajuda/artigo/perfis-e-empresa-ativa).
