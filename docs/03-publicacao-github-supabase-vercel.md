# Publicação: GitHub + Supabase + Vercel (configuração oficial)

Fluxo: o código fica no **GitHub**; o banco PostgreSQL fica no **Supabase**; a **Vercel** importa o repositório e publica a landing e o painel na mesma URL (as rotas passam por uma função serverless que roda o app Express). Cada `git push` na branch `main` gera um deploy novo.

> O driver PostgreSQL foi escrito e testado quanto à tradução das consultas, mas não foi executado contra um servidor Postgres durante o desenvolvimento. O primeiro deploy no Supabase é o teste real: confira `/saude`, o `/admin/setup`, um lote e um resgate antes de enviar convites.

## 0. O que você precisa ter

- Conta no GitHub, no Supabase e na Vercel (as três têm plano gratuito suficiente para validar).
- Git instalado no seu computador (o repositório local já existe, com commits).
- Três segredos de 64 caracteres hexadecimais (`openssl rand -hex 32`, três vezes). Se já gerou para a o provedor de DNS, **não reutilize**: cada ambiente tem os seus.

## 1. GitHub

1. Em github.com → **New repository**: nome `convite-vip`, **Private**, sem README, sem .gitignore, sem licença (o projeto já tem os seus).
2. No terminal, dentro da pasta do projeto:

```bash
cd "/media/rmveiga/rmveiga 1810 GB/a empresa/convite-vip"
```

```bash
git remote add origin https://github.com/rmveiga80/convite-vip.git
```

```bash
git push -u origin main
```

Na primeira vez o Git pede login: use seu usuário do GitHub e, como senha, um **Personal Access Token** (GitHub → Settings → Developer settings → Tokens, com permissão `repo`). O `.gitignore` já impede que `.env`, banco, backups e `node_modules` subam.

Para publicar mudanças futuras:

```bash
git add -A && git commit -m "descreva a mudança" && git push
```

## 2. Supabase (banco PostgreSQL)

1. supabase.com → **New project**: nome `empresa-experiencia`, região **South America (São Paulo)**, defina e guarde a senha do banco.
2. Depois de criado, clique em **Connect** (topo do painel) → aba **ORMs** ou **Connection string** → escolha **Transaction pooler** (porta 6543). Copie a URI, que tem o formato:

```text
postgresql://postgres.<ref>:<SENHA>@aws-0-sa-east-1.pooler.supabase.com:6543/postgres
```

Substitua `<SENHA>` pela senha do banco. Essa URI é a variável `DATABASE_URL`. O pooler em modo transação é o correto para a Vercel (muitas conexões curtas); o app usa SSL automaticamente.

3. Não precisa criar tabelas: o app cria o esquema no primeiro start. Para conferir depois, use **Table Editor** no Supabase.

## 3. Vercel

1. vercel.com → **Add New → Project** → **Import** o repositório `convite-vip` do GitHub.
2. Em **Framework Preset** deixe **Other**. Build e install já estão no `vercel.json`, assim como a região da função (`regions`): use a mesma região do banco Supabase, por exemplo `gru1` para São Paulo (`sa-east-1`) ou `pdx1` para Oregon (`us-west-2`).
3. Em **Environment Variables**, adicione (todas para Production e Preview):

| Variável | Valor |
|---|---|
| `DATABASE_URL` | a URI do Supabase (passo 2) |
| `NODE_ENV` | `production` |
| `TRUST_PROXY` | `1` |
| `SESSION_SECRET` | 64 hex |
| `CODE_SECRET` | 64 hex — nunca mais altere |
| `CODE_ENC_KEY` | 64 hex — nunca mais altere |
| `SETUP_TOKEN` | senha longa de uso único (remova depois do primeiro admin) |
| `INVITE_FONT_KIT` | `<kit>` |
| `BASE_URL` | deixe **vazio** por enquanto (o app usa a URL pela qual foi acessado) |
| `PUBLIC_HOST` | deixe **vazio** por enquanto |

4. **Deploy**. Ao terminar, a Vercel mostra a URL `https://convite-vip-<algo>.vercel.app`.
5. Abra `https://<sua-url>/saude`: deve responder `{"ok":true,"db":"postgres"}`.
6. Abra `/admin/setup`, informe o `SETUP_TOKEN` e crie o primeiro administrador. Depois apague `SETUP_TOKEN` nas variáveis e faça **Redeploy**.

## 4. Domínio próprio (opcional, quando a TI liberar)

Vercel → projeto → **Settings → Domains** → adicione `convites.suaempresa.com.br` (ou o subdomínio que preferir). A Vercel mostra o registro **CNAME** (`cname.vercel-dns.com`) para criar no painel de DNS do seu provedor de domínio. SSL é automático. Depois, defina `BASE_URL=https://convites.suaempresa.com.br` e `PUBLIC_HOST=convites.suaempresa.com.br` nas variáveis e faça Redeploy, para fixar o endereço nos QR Codes.

## 5. O que muda na operação (serverless)

| Tema | Na Vercel |
|---|---|
| Arte em PNG | não há Chrome: o painel mostra a arte em HTML; o PNG é gerado no seu computador com `npm run invite` apontando para o Supabase (`DATABASE_URL` no `.env` local, mesmos `CODE_SECRET`/`CODE_ENC_KEY`), ou pelo Adobe Express |
| Backup | Auditoria → "Baixar backup do banco" gera um JSON (gravado em `/tmp` da função e enviado na hora). O Supabase também tem backups diários no plano Pro e exportação pelo painel |
| Primeiro admin | `/admin/setup` com `SETUP_TOKEN` |
| Imagem de capa da campanha | commit do arquivo em `public/img/capas/` e `git push` (o sistema de arquivos da Vercel é somente leitura) |
| Limpeza automática de sessões e tentativas | roda quando a função está ativa; em períodos sem acesso, nada acumula |
| Tempo de resposta | o primeiro acesso após inatividade pode levar 1–2 s (cold start) |

## 6. Testes locais contra o Supabase

No `.env` local, defina `DATABASE_URL` com a mesma URI e rode `npm test`: a suíte executa contra o Postgres (apaga e recria os dados de teste, então use um projeto Supabase de teste, nunca o de produção).

## 7. Checklist de go-live

- [ ] `/saude` responde `db: postgres`
- [ ] Primeiro admin criado e `SETUP_TOKEN` removido
- [ ] Usuários da equipe criados com senha forte
- [ ] Campanha oficial **Ativa** e **padrão**; campanha de teste encerrada
- [ ] Resgate testado no celular: código válido, inválido, já usado
- [ ] Data e local não aparecem ao convidado
- [ ] Política de privacidade com nome do encarregado de dados
- [ ] `CODE_SECRET` e `CODE_ENC_KEY` guardados em cofre
- [ ] Domínio conectado e `BASE_URL`/`PUBLIC_HOST` definidos antes de gerar as artes definitivas
