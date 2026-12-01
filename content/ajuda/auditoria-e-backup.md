---
title: Auditoria e backup
summary: O registro de quem fez o quê e a cópia completa dos dados.
category: modulos
order: 140
screen_key: auditoria
min_role: admin
keywords: auditoria, log, histórico, quem fez, ip, backup, cópia de segurança, baixar backup
---
**Finalidade.** Rastrear as ações da equipe e guardar uma cópia dos dados. Disponível para administradores.

## Auditoria

Registro de login, visualização de código, envio, cancelamento, reemissão, exportação, alterações de campanha, marca, usuários, empresas e Central de Ajuda, além de resgates e bloqueios na landing. Colunas: número, quando, ator, ação, entidade, IP e detalhes. Filtre por **Ação contém** (ex.: `cancel`, `export`, `login`).

## Backup

**Baixar backup do banco** gera uma cópia completa (em produção, um arquivo JSON com todas as tabelas). Guarde-o em local seguro: contém dados pessoais de convidados. A restauração é feita pela TI conforme a documentação técnica.
