---
title: Primeiro acesso (configuração inicial)
summary: A tela /admin/setup cria a primeira empresa e o primeiro administrador.
category: primeiros-passos
order: 10
screen_key: setup
keywords: setup, primeiro acesso, token, configuração inicial, instalação, criar administrador
---
Se o painel abrir em `/admin/setup`, é o primeiro acesso: ainda não existe nenhum usuário.

## Como usar

1. Informe o **token de configuração** (`SETUP_TOKEN`), definido pela TI nas variáveis de ambiente da hospedagem.
2. Informe o **nome da empresa** (a primeira empresa do painel; outras podem ser criadas depois).
3. Informe seu **nome**, **e-mail** e uma **senha** forte (a tela indica os requisitos).
4. Clique em **Criar administrador**.

A página se desativa depois do primeiro administrador criado. Os próximos usuários são criados em **Usuários**.

## Restrições

- Sem o token correto a página recusa o cadastro; tentativas repetidas são bloqueadas por alguns minutos.
- Guarde a senha: ela só pode ser redefinida por outro administrador.

Veja também: [Entrar e escolher a empresa](/admin/ajuda/artigo/entrar-e-escolher-empresa).
