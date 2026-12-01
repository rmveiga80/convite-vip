# Arquitetura, banco de dados e manutenção

## 1. Tecnologias recomendadas (e adotadas)

| Camada | Escolha | Por quê |
|---|---|---|
| Runtime | Node.js 24 LTS | Estável, longo suporte, SQLite embutido (`node:sqlite`) sem compilação nativa |
| Servidor web | Express 4 | Maduro, simples de manter, sem build |
| Templates | EJS (server-side rendering) | Páginas leves e rápidas no celular; sem framework de front, sem bundler |
| Banco | PostgreSQL (Supabase) em produção; SQLite local apenas para desenvolvimento e testes (mesmo modelo, driver escolhido por `DATABASE_URL`) | SQLite: zero administração em VPS própria. MySQL: hospedagens gerenciadas sem disco persistente (o provedor de DNS Node.js Hosting). Camada de dados assíncrona com transações nos dois |
| QR Code | pacote `qrcode` | Gera data-URL embutido na arte |
| Arte do convite | HTML/CSS → PNG via Chrome headless | Mesma identidade da landing, personalização automática por nome e código |
| Fontes | Cormorant Garamond + Manrope auto-hospedadas | Nenhuma chamada a terceiros a partir da landing (privacidade) |
| Hospedagem | Vercel (função serverless + estáticos) | Deploy automático a cada push no GitHub, HTTPS e CDN incluídos |
| Código | GitHub (repositório privado) | Histórico, revisão e CI (testes a cada push) |

Total de dependências de produção: 4 pacotes (`express`, `ejs`, `qrcode`, `pg`). Isso reduz superfície de ataque e custo de manutenção.

## 2. Arquitetura

```
 Convidado (celular)            Equipe a empresa (desktop)
        │ HTTPS                         │ HTTPS
        ▼                               ▼
 ┌──────────────── Nginx (443) ─────────────────┐
 │  TLS, gzip, cache de estáticos, X-Forwarded-* │
 └───────────────────┬──────────────────────────┘
                     │ http://127.0.0.1:3800
 ┌───────────────────▼──────────────────────────┐
 │ Node.js / Express  (um único processo)        │
 │  /            landing (etapas A, B, C)        │
 │  /c/:slug     landing de uma campanha         │
 │  /admin/...   painel (sessão + CSRF + perfis) │
 │  /saude       health check                    │
 │  lib/: codes · invites · auth · ratelimit ·   │
 │        audit · invite-art                     │
 └───────────────────┬──────────────────────────┘
                     │ node:sqlite (WAL)
            data/experiencia.sqlite
```

Front end e back end vivem no mesmo processo (renderização no servidor). Não há API pública; todas as mutações passam por formulários com token CSRF (painel) ou por tokens assinados de curta duração (landing).

### Fluxo de resgate (etapas)

1. **Etapa A** — `POST /resgatar`: rate limit por IP + freio global → `normalizeCode` → busca por `HMAC(código)` → classifica: inexistente / utilizado / cancelado / indisponível / prazo / válido. Se válido, responde a etapa B com um **token assinado** (`id.expiração.assinatura`, 30 min) que identifica o código sem expô-lo.
2. **Etapa B** — `POST /confirmar`: verifica o token, valida os campos, e chama `redeem()` dentro de `BEGIN IMMEDIATE`: `UPDATE codes SET status='resgatado' WHERE id=? AND status IN ('disponivel','enviado')`. Se `changes ≠ 1`, outra requisição chegou antes → rollback e mensagem "já resgatado". Em seguida grava `guests`, `companions` e `audit_log`, e faz `COMMIT`.
3. **Etapa C** — redirecionamento 303 para `/confirmado?t=…` (token de 24h) → tela de confirmação. Atualizar a página não repete o envio.

## 3. Estrutura do banco de dados

```
companies ──< company_settings
companies ──< admin_users (operador/leitura) ──< sessions
companies ──< campaigns ──< batches ──< codes ──1 guests ──< companions
                             │
codes.replaces_id / replaced_by_id (auto-relacionamento: reemissão)
audit_log (actor, action, entity, entity_id, details, ip)
rate_events (bucket, key, created_at)
```

| Tabela | Campos principais | Observações |
|---|---|---|
| `companies` | slug (único), name, is_default, active | Uma linha por empresa (multiempresa) |
| `company_settings` | company_id + key (chave composta), value | Marca da empresa: nome, razão social, DPO, logotipo (data URL), cores, textos, kit de fontes |
| `admin_users` | name, email (único), password_hash (scrypt), role (admin/operador/leitura), company_id (nulo para admin), active, last_login_at | Admin é global; demais pertencem a uma empresa |
| `sessions` | id (aleatório 256 bits), user_id, company_id (empresa ativa), csrf, ip, user_agent, expires_at | Sessões revogáveis no servidor |
| `campaigns` | company_id, slug (único), name, description, headline, message, gift_text, theme, cover_image, event_date/time/location, reveal_details, seats_per_code, total_invites, redeem_deadline, status (rascunho/ativa/encerrada/arquivada), is_default | Data/local opcionais e ocultos até `reveal_details=1` |
| `batches` | campaign_id, name, description, quantity, created_by | |
| `codes` | campaign_id, batch_id, **code_hash** (HMAC-SHA256, único), **code_enc** (AES-256-GCM), code_hint (`HC-XXXX-••••`), seats, recipient_name, company, sales_rep, sent_at, notes, status (disponivel/enviado/resgatado/cancelado/reemitido), redeemed_at, cancelled_at, cancel_reason, replaces_id, replaced_by_id, created_by | O código em claro nunca é gravado |
| `guests` | code_id (único), campaign_id, full_name, email, phone, consent_at, consent_version, consent_ip, user_agent | Um convidado por código |
| `companions` | guest_id, full_name | Preparado para mais de um acompanhante |
| `audit_log` | company_id, actor_type (admin/publico/sistema), actor_id, actor_label, action, entity, entity_id, details (JSON), ip, created_at | Imutável por aplicação (sem rota de edição) |
| `rate_events` | bucket, key, created_at | Limpeza automática a cada 10 min (>24h) |

Máquina de estados do código:

```
disponivel ──(marcar enviado)──▶ enviado ──(resgate)──▶ resgatado
    │                              │
    ├──(cancelar)──▶ cancelado ◀───┤
    └──(reemitir)──▶ reemitido ◀───┘   (gera novo código "disponivel" com replaces_id)
```

### PostgreSQL (Supabase)

Com `DATABASE_URL` definido, `src/db.js` usa um pool `pg` com SSL, horários em UTC e tradução automática das consultas: placeholders `?` → `$n`, `datetime('now')` → `(now() at time zone 'utc')`, `LIKE` → `ILIKE`, `GROUP_CONCAT` → `STRING_AGG`. Inserções recebem `RETURNING id`. Na Vercel, o app roda como função serverless (`api/index.js` + `vercel.json`).

### Migração para PostgreSQL (se um dia for necessário)

O esquema usa apenas tipos e funções portáveis. Passos: (1) criar as tabelas em Postgres trocando `INTEGER PRIMARY KEY AUTOINCREMENT` por `SERIAL`/`IDENTITY` e `datetime('now')` por `now()`; (2) substituir `src/db.js` por um adaptador com `pg` expondo as mesmas funções `q.get/all/run` e `transaction` (assíncronas); (3) tornar as rotas `async`. A lógica de negócio em `lib/` não depende do SQLite.

## 4. Estratégia de hospedagem

**Configuração final:** GitHub → Vercel (app) + Supabase (PostgreSQL). Passo a passo em [docs/03](03-publicacao-github-supabase-vercel.md). A publicação em servidor próprio com SQLite permanece documentada como alternativa em [docs/09](09-alternativa-vps-sqlite.md).


## 5. Domínio e SSL

Subdomínio sugerido `convites.suaempresa.com.br` → registro A para o IP do servidor → `certbot --nginx` emite e renova o certificado. `BASE_URL` e `PUBLIC_HOST` no `.env` devem refletir o endereço final (entram nos QR Codes e na arte). Campanhas futuras podem usar o mesmo subdomínio com `/c/<slug>` ou um novo subdomínio apontando para o mesmo servidor.

## 6. Rotina de backup

- `npm run backup` → `VACUUM INTO backups/experiencia-<data>.sqlite` (cópia consistente mesmo com o sistema no ar), retenção de 30 arquivos.
- Cron diário + cópia para fora do servidor (rsync/rclone) conforme o book.
- O backup completo = banco + `.env` (sem `CODE_SECRET`/`CODE_ENC_KEY` os códigos são irrecuperáveis) + `public/img/capas/`.
- Também disponível no painel: Auditoria → "Baixar backup do banco" (perfil admin).

## 7. Documentação para manutenção

| Tarefa | Onde |
|---|---|
| Mudar textos da landing/convite por campanha | Painel → Campanhas (título, mensagem, capa) |
| Mudar textos fixos (política de privacidade, mensagens de erro) | `src/views/public/privacy.ejs`, `src/routes/public.js` (`REASONS`) — ao alterar a política, incremente `privacyPolicyVersion` em `src/config.js` |
| Ajustar limites de tentativas | `src/config.js` → `rateLimit` |
| Ajustar layout da arte | `invite/template.ejs` (1080×1350) |
| Adicionar campo ao cadastro | `src/db.js` (ALTER TABLE), `src/routes/public.js`, `src/views/public/register.ejs`, exportação em `src/routes/admin.js` |
| Nova identidade (tema) de campanha | adicionar classe `theme-<nome>` em `public/css/app.css` e o nome na lista de temas em `src/routes/admin.js` |
| Atualizar dependências | `npm outdated` → `npm update` → `npm test` |
