---
title: Referência técnica (TI)
summary: Variáveis de ambiente, publicação, backup, scripts e onde está a documentação técnica.
category: referencia-tecnica
order: 10
min_role: admin
keywords: técnica, ti, variáveis de ambiente, base_url, public_host, setup_token, publicação, vercel, supabase, backup, scripts, invite, seed, saude
---
Resumo para administradores. A documentação completa está na pasta `docs/` do repositório.

## Variáveis de ambiente principais

- `DATABASE_URL`: conexão com o PostgreSQL (Supabase). Sem ela, SQLite local (só desenvolvimento).
- `SESSION_SECRET`, `CODE_SECRET`, `CODE_ENC_KEY`: segredos; **nunca** mudam depois de gerados códigos.
- `SETUP_TOKEN`: token da configuração inicial (`/admin/setup`).
- `BASE_URL` e `PUBLIC_HOST`: endereço impresso nos convites e no QR Code; sem eles, o sistema usa o domínio da requisição.
- `BRAND_NAME`: nome inicial da marca antes da configuração no painel.
- `ANTHROPIC_API_KEY` (opcional): ativa o modo com IA do assistente da Central de Ajuda.

## Páginas e scripts

- `/saude`: estado do banco e versão publicada.
- `npm run invite -- --batch <nº>`: gera os PNGs de um lote (exige Chrome no computador e as mesmas chaves do ambiente).
- `npm run create-admin`: cria um administrador pelo terminal.
- `npm run backup`: cópia do banco; o painel também oferece **Baixar backup** em Auditoria.
- `npm run seed -- --force`: dados fictícios de demonstração; **nunca em produção**.

## Documentos

- `docs/01` identidade visual e personalização; `docs/02` arquitetura e banco; `docs/03` publicação GitHub + Supabase + Vercel; `docs/04` segurança e LGPD; `docs/05` manual do painel (gerado desta Wiki); `docs/09` alternativa em VPS com SQLite.
