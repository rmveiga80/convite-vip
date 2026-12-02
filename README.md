# Convite VIP

Plataforma web white-label para presentear clientes com convites VIP. O painel gera códigos únicos por campanha, acompanha envios e resgates e exporta dados; a landing valida o código, cadastra o convidado com aceite LGPD e confirma. Inclui a arte do convite para WhatsApp com QR Code e a marca (nome, logotipo, cores, textos) configurável pelo painel.

**Stack:** Node.js + Express + EJS · PostgreSQL (Supabase) · Vercel · GitHub Actions. Licença MIT.

## Funcionalidades

- **Campanhas** independentes (feijoada, jantar, carnaval, happy hour...), cada uma com textos, tema, imagem de capa, convites por código, prazo de resgate e status.
- **Lotes de códigos** únicos e imprevisíveis (`HC-XXXX-XXXX`), com destinatário, empresa, responsável comercial, data de envio e observações; cancelamento e reemissão com histórico.
- **Landing mobile-first** em duas etapas: código → cadastro (nome, e-mail, telefone, acompanhante, consentimento LGPD) → confirmação. Sem revelar data e local até a campanha autorizar.
- **Resgate de uso único** em transação, rate limit por IP, honeypot, tokens assinados entre as etapas.
- **Painel** com dashboard (gerados, enviados, resgatados, convidados, conversão), filtros, busca, exportação CSV, usuários com perfis, auditoria, backup e eliminação de dados (LGPD).
- **Multiempresa**: cada empresa tem marca, campanhas, convites e usuários próprios. Administradores são globais e escolhem a empresa ao entrar (e trocam pelo cabeçalho); operadores e leitura ficam atrelados a uma empresa, que pode ser criada na hora do cadastro do usuário.
- **Marca configurável por empresa**: nome, razão social, encarregado de dados, logotipo, seis cores, textos padrão, kit de fontes.
- **Central de Ajuda**: wiki integrada ao painel (artigos de fábrica versionados em `content/ajuda/`, editáveis no painel com imagens, histórico e categorias), busca com sinônimos, ajuda contextual em cada tela, tours guiados sobre a interface, relatório de cobertura e assistente que responde só com base na documentação (modo Wiki, ou com IA se `ANTHROPIC_API_KEY` for definida).
- **Quiz com IA**: o painel gera um JSON com instruções e esquema para uma IA entrevistar o responsável (identidade da marca ou dados de uma campanha); o JSON respondido é colado de volta e preenche o formulário para revisão.
- **Arte do convite** 1080 × 1350 com nome, código, endereço e QR Code; versão matriz sem nome.

## Rodar localmente

Requisitos: Node.js 22.13+ (recomendado 24). Sem `DATABASE_URL` o app usa SQLite local, só para desenvolvimento. Para PNG do convite, Chrome ou Chromium instalado.

```bash
npm install
```

```bash
npm run seed
```

```bash
npm start
```

Landing em `http://localhost:3800`, painel em `http://localhost:3800/admin`. O seed cria uma marca e dados **fictícios** e imprime usuários e códigos de teste. Nunca use o seed em produção.

Na primeira execução um `.env` de desenvolvimento é criado com segredos aleatórios.

## Publicar

Guia completo em [docs/03-publicacao-github-supabase-vercel.md](docs/03-publicacao-github-supabase-vercel.md). Resumo: repositório no GitHub → projeto no Supabase (copiar `DATABASE_URL` do transaction pooler) → importar na Vercel com as variáveis de `.env.example` → abrir `/admin/setup` com o `SETUP_TOKEN` para criar a primeira empresa e o primeiro administrador → configurar a marca em **Marca** (ou gerar o JSON do quiz para uma IA e importar as respostas).

Alternativa em servidor próprio: [docs/09](docs/09-alternativa-vps-sqlite.md).

## Comandos

| Comando | O que faz |
|---|---|
| `npm start` / `npm run dev` | Servidor local (com reinício automático no `dev`) |
| `npm run seed` | Dados fictícios de demonstração (recusa em produção) |
| `npm run create-admin -- --name "Nome" --email e@x.com --password "Senha123forte"` | Administrador pela linha de comando (em produção use `/admin/setup`) |
| `npm run invite -- --code HC-XXXX-XXXX --out convite.png` | Arte do convite de um código |
| `npm run invite -- --batch 3 --out ./convites/` | Um PNG por código do lote |
| `npm run invite -- --campaign <slug> --matriz --out matriz.png` | Arte matriz |
| `npm run backup` | Cópia do banco (`.sqlite` local ou `.json` no Postgres) |
| `npm test` | Testes funcionais e de segurança |

## Estrutura

```
├── api/index.js             # entrada serverless (Vercel): reexporta o app Express
├── vercel.json              # roteamento e arquivos incluídos na função
├── src/
│   ├── server.js            # Express: segurança, cookies, marca, rotas
│   ├── config.js            # variáveis de ambiente e políticas
│   ├── db.js                # camada de dados: PostgreSQL (prod) / SQLite (dev), esquema, transações
│   ├── lib/                 # brand, companies, codes, invites, auth, ratelimit, audit, invite-art, util
│   ├── routes/              # public.js (landing) · admin.js (painel, setup, empresas, marca)
│   └── views/               # EJS
├── public/                  # CSS, JS, fontes auto-hospedadas, capas de campanha
├── invite/template.ejs      # arte do convite 1080×1350
├── scripts/                 # seed, create-admin, backup, gen-invite
├── tests/                   # node:test (SQLite local; com DATABASE_URL roda no Postgres)
├── .github/workflows/       # CI: testes a cada push
└── docs/                    # identidade, arquitetura, publicação, segurança/LGPD, manual
```

## Documentação

| Documento | Conteúdo |
|---|---|
| [docs/01](docs/01-identidade-visual.md) | Sistema visual e personalização da marca |
| [docs/02](docs/02-arquitetura-e-banco.md) | Arquitetura, banco de dados, manutenção |
| [docs/03](docs/03-publicacao-github-supabase-vercel.md) | Publicação: GitHub + Supabase + Vercel |
| [docs/04](docs/04-seguranca-e-lgpd.md) | Segurança da informação e LGPD |
| [docs/05](docs/05-manual-do-painel.md) | Manual da equipe que opera o painel |
| [docs/09](docs/09-alternativa-vps-sqlite.md) | Alternativa: servidor próprio com SQLite |

## Contribuir

Pull requests são bem-vindos. Rode `npm test` antes de enviar. Não inclua dados reais de convidados, logotipos de terceiros ou segredos em commits.
