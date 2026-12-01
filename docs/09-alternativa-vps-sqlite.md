# Alternativa: servidor próprio (VPS) com SQLite

> A configuração oficial é GitHub + Supabase + Vercel (docs/03). Este documento descreve a publicação em servidor Linux próprio, com SQLite, para o caso de a TI da empresa preferir infraestrutura própria. Nesse cenário defina `ALLOW_SQLITE_IN_PRODUCTION=1` no `.env` ou, melhor, aponte `DATABASE_URL` para um PostgreSQL.

**Como usar este book.** Este documento é o roteiro completo para colocar no ar, no domínio da empresa, a landing page de resgate de convites e o painel administrativo da plataforma Convite VIP. Os dois fazem parte do mesmo programa e sobem juntos, em um único subdomínio. Siga os capítulos na ordem: cada um termina com uma verificação. Os trechos marcados com `<ASSIM>` são valores que a equipe a empresa precisa fornecer ou decidir; não há nada aqui que presuma infraestrutura já existente. Leitores experientes podem ir direto ao capítulo 14, "Resumo em 15 comandos", e voltar aos capítulos conforme necessário.

---

## 1. Visão geral e pré-requisitos



### 1.1 O que é a aplicação

| Item | Valor |
|---|---|
| Linguagem / runtime | Node.js **>= 22.13** (recomendado **Node 24 LTS**) |
| Framework | Express 4 + EJS (páginas renderizadas no servidor) |
| Banco de dados | SQLite, via módulo nativo `node:sqlite` (não precisa compilar nada) |
| Dependências npm | `express`, `ejs`, `qrcode` — só isso |
| Etapa de build | **Nenhuma.** `npm install --omit=dev` e depois `npm start` |
| Processo | Um único processo Node atende tudo |
| Rotas | `/` landing page pública · `/admin` painel · `/saude` verificação de saúde (JSON) |
| Porta interna | 3800 (configurável) |
| Subdomínio sugerido | `convites.suaempresa.com.br` |

A landing page e o painel **são o mesmo programa**. Não há dois deploys, dois bancos ou dois subdomínios. Um Nginx na frente faz HTTPS e repassa as requisições ao Node.

### 1.2 O que a equipe a empresa precisa decidir ou fornecer antes de começar

| Decisão | Quem decide | Observação |
|---|---|---|
| Subdomínio | Marketing / TI | Sugestão: `convites.suaempresa.com.br`. Pode ser outro, mas deve ser definido antes do DNS e do `.env`. |
| Onde hospedar | TI | Ver tabela 1.3. |
| Quem é o administrador inicial | Gestor da campanha | Nome, e-mail corporativo e senha forte (mínimo 10 caracteres, letras e números). |
| E-mail para avisos do certificado SSL | TI | Let's Encrypt envia avisos de expiração para esse e-mail. |
| Quem acessa o servidor (SSH) | TI | Chave pública SSH de cada pessoa. |
| Onde guardar os segredos | TI / Segurança | O arquivo `.env` contém três chaves que, se perdidas, tornam todos os códigos de convite irrecuperáveis. Precisa de um cofre (1Password, Bitwarden, Vault ou equivalente). |
| Destino dos backups fora do servidor | TI | Bucket S3, Google Drive corporativo, NAS, outro servidor. |
| Restringir `/admin` por IP? | TI / Segurança | Opcional. Se sim, lista dos IPs fixos do escritório/VPN. |

### 1.3 Opções de hospedagem

| Opção | Custo aproximado | Prós | Contras |
|---|---|---|---|
| **VPS Linux contratada** (Hetzner, DigitalOcean, Vultr, Contabo, Locaweb, Hostinger etc.) | Baixo (menor plano, 1 vCPU / 1 GB / 20 GB) | Controle total, simples, barato, backups fáceis, Chrome instalável para gerar PNG | Exige alguém que administre Linux básico |
| Nuvem gerenciada (Railway, Render, Fly.io) | Baixo a médio | Deploy por Docker, sem administrar SO | **Exige volume persistente** (SQLite); apenas 1 instância; geração de PNG precisa de imagem com Chromium |
| Servidor on-premise da empresa | Já existente | Dados dentro de casa | Precisa de IP público fixo ou túnel, abertura das portas 80/443, energia/rede estáveis |

**Recomendação clara:** uma VPS com **Ubuntu Server 24.04 LTS, 1 vCPU, 1 GB de RAM e 20 GB de disco** é suficiente para dezenas de milhares de convites. Todo o restante deste book assume essa escolha. O capítulo 11 cobre a alternativa em nuvem gerenciada.

### 1.4 Pré-requisitos na sua máquina

- Cliente SSH e `rsync` (ou `scp`).
- A pasta `convite-vip` do projeto (sem `node_modules`, sem `data/`, sem `.env` de desenvolvimento).
- Acesso ao painel de DNS do domínio `suaempresa.com.br` (ou contato de quem o administra).

---

## 2. DNS no domínio suaempresa.com.br

### 2.1 Registros a criar

Depois de contratar o servidor, você terá um IP público IPv4 (`<IP-DO-SERVIDOR>`) e, opcionalmente, um IPv6 (`<IPV6-DO-SERVIDOR>`).

| Tipo | Nome (host) | Valor | TTL |
|---|---|---|---|
| A | `experienciacarioca` | `<IP-DO-SERVIDOR>` | 300 |
| AAAA | `experienciacarioca` | `<IPV6-DO-SERVIDOR>` | 300 |

Observações:

1. Use TTL baixo (300 segundos = 5 minutos) na publicação. Depois que tudo estiver estável, pode subir para 3600.
2. **Não** crie CNAME se o subdomínio for a raiz do site; A/AAAA é o correto aqui.
3. Não aponte o subdomínio para proxy de CDN (Cloudflare "nuvem laranja") antes de emitir o certificado. Faça isso depois, se quiser.
4. Se o servidor não tiver IPv6, não crie o registro AAAA.

### 2.2 Se o DNS for administrado por terceiros

Envie este texto à agência ou provedor que administra o DNS:

> Solicito a criação, na zona **suaempresa.com.br**, do registro **A** com host **experienciacarioca** apontando para o IP **<IP-DO-SERVIDOR>**, TTL 300. Caso o servidor tenha IPv6, criar também o registro **AAAA** com host **experienciacarioca** apontando para **<IPV6-DO-SERVIDOR>**. Não ativar proxy/CDN para este host. Favor confirmar quando publicado.

### 2.3 Validação

Aguarde alguns minutos e, da sua máquina:

```bash
dig +short convites.suaempresa.com.br A
```

```bash
dig +short convites.suaempresa.com.br AAAA
```

No Windows, sem `dig`:

```bash
nslookup convites.suaempresa.com.br
```

O resultado deve ser exatamente o IP do servidor. Só avance ao capítulo 6 (SSL) quando o DNS estiver respondendo corretamente de fora da sua rede (teste também pelo celular no 4G ou por `https://dnschecker.org`).

---

## 3. Preparação do servidor Ubuntu

Tudo neste capítulo é executado **como root** (ou com `sudo`) no servidor, via SSH.

### 3.1 Atualizar o sistema

```bash
apt update && apt upgrade -y
```

```bash
apt install -y curl ca-certificates gnupg ufw unzip rsync
```

Se o kernel foi atualizado, reinicie:

```bash
reboot
```

### 3.2 Criar o usuário de serviço

A aplicação roda com um usuário sem senha e sem shell de login. Isso limita o estrago em caso de falha de segurança.

```bash
useradd --system --home /opt/empresa --shell /usr/sbin/nologin --create-home empresa
```

```bash
mkdir -p /opt/empresa && chown empresa:empresa /opt/empresa
```

### 3.3 Firewall

Libere somente SSH, HTTP e HTTPS. A porta 3800 do Node **não** é exposta: ela só escuta em `127.0.0.1` e o Nginx faz o repasse.

```bash
ufw default deny incoming
```

```bash
ufw default allow outgoing
```

```bash
ufw allow 22/tcp
```

```bash
ufw allow 80/tcp
```

```bash
ufw allow 443/tcp
```

```bash
ufw --force enable
```

```bash
ufw status verbose
```

Se o provedor tiver firewall próprio no painel (grupo de segurança), libere as mesmas três portas lá também.

### 3.4 Instalar Node.js 24 LTS (NodeSource)

```bash
curl -fsSL https://deb.nodesource.com/setup_24.x | bash -
```

```bash
apt install -y nodejs
```

```bash
node -v && npm -v
```

A primeira linha deve mostrar `v24.x.x`. Qualquer versão a partir de 22.13 funciona, mas padronize em 24.

### 3.5 Instalar Chromium (geração de PNG do convite)

O painel gera a arte do convite em HTML sempre; o PNG (para enviar no WhatsApp) é renderizado pelo Chrome/Chromium no servidor. Sem ele, o botão "Baixar PNG" exibe erro e o restante funciona.

Opção A — Chromium dos repositórios Ubuntu (snap):

```bash
apt install -y chromium-browser
```

```bash
which chromium-browser chromium
```

Opção B — Google Chrome estável (pacote .deb oficial):

```bash
curl -fsSL https://dl.google.com/linux/direct/google-chrome-stable_current_amd64.deb -o /tmp/chrome.deb && apt install -y /tmp/chrome.deb
```

```bash
which google-chrome google-chrome-stable
```

Anote o caminho resultante (por exemplo `/usr/bin/google-chrome-stable` ou `/snap/bin/chromium`). Ele vai no `CHROME_PATH` do `.env`. Teste o headless com o usuário de serviço:

```bash
sudo -u empresa /usr/bin/google-chrome-stable --headless=new --disable-gpu --no-sandbox --screenshot=/tmp/teste.png --window-size=400,300 about:blank && ls -la /tmp/teste.png
```

Se aparecer o arquivo `teste.png`, está funcionando.

### 3.6 fail2ban (opcional, recomendado)

Protege o SSH contra força bruta. A aplicação já tem limite de tentativas próprio no login do painel.

```bash
apt install -y fail2ban && systemctl enable --now fail2ban
```

### 3.7 Verificação do capítulo

```bash
node -v; ufw status | head -5; id empresa
```

---

## 4. Instalação da aplicação

### 4.1 Copiar os arquivos para o servidor

Na **sua máquina**, a partir da pasta que contém `convite-vip`:

```bash
rsync -avz --exclude node_modules --exclude data --exclude backups --exclude .env convite-vip/ root@<IP-DO-SERVIDOR>:/opt/empresa/convite-vip/
```

Alternativa com `scp` (compacte antes):

```bash
tar --exclude=node_modules --exclude=data --exclude=backups --exclude=.env -czf convite-vip.tgz convite-vip && scp convite-vip.tgz root@<IP-DO-SERVIDOR>:/opt/empresa/
```

E no servidor:

```bash
cd /opt/empresa && tar xzf convite-vip.tgz && rm convite-vip.tgz
```

Se o projeto estiver em um repositório Git da empresa, `git clone <URL> /opt/empresa/convite-vip` substitui os comandos acima.

### 4.2 Instalar dependências

No servidor, como root:

```bash
cd /opt/empresa/convite-vip && npm install --omit=dev
```

```bash
mkdir -p data backups public/img/capas
```

```bash
chown -R empresa:empresa /opt/empresa/convite-vip
```

### 4.3 Criar o `.env` de produção

O programa gera um `.env` com segredos aleatórios se não encontrar um. Em produção, **crie o arquivo você mesmo**, com os valores corretos de domínio, para não precisar editar depois.

Gere três segredos (rode três vezes, copie cada saída):

```bash
openssl rand -hex 32
```

Crie o arquivo:

```bash
nano /opt/empresa/convite-vip/.env
```

Conteúdo completo (substitua os `<...>`):

```ini
# Convite VIP — configuração de PRODUÇÃO
# Este arquivo contém segredos. Guarde uma cópia no cofre da TI.

NODE_ENV=production
PORT=3800
HOST=127.0.0.1

# Endereço público (usado nos QR Codes e nos links de resgate). Sem barra no final.
BASE_URL=https://convites.suaempresa.com.br
# Endereço impresso na arte do convite
PUBLIC_HOST=convites.suaempresa.com.br

# Banco de dados (caminho relativo à pasta do projeto)
DB_PATH=./data/experiencia.sqlite

# Segredos (cada um com 64 caracteres hexadecimais, gerados com: openssl rand -hex 32)
SESSION_SECRET=<SEGREDO-1>
CODE_SECRET=<SEGREDO-2>
CODE_ENC_KEY=<SEGREDO-3>

# Atrás do Nginx: 1 para registrar o IP real do visitante (rate limit e auditoria)
TRUST_PROXY=1

# Kit Adobe Fonts da arte do convite (vazio = só fontes auto-hospedadas, sem acesso externo)
INVITE_FONT_KIT=

# Caminho do Chrome/Chromium para gerar o PNG do convite (vazio = só HTML)
CHROME_PATH=/usr/bin/google-chrome-stable
```

Regras sobre os segredos:

- `SESSION_SECRET`: se trocar, todos os administradores são deslogados. Sem outro efeito.
- `CODE_SECRET` e `CODE_ENC_KEY`: **nunca** trocar depois que existirem códigos gerados. Trocar qualquer um deles **invalida todos os convites** já distribuídos. Perder o arquivo `.env` sem cópia no cofre significa que os códigos não poderão mais ser lidos nem validados.
- Cada valor precisa ter pelo menos 32 caracteres; o programa se recusa a subir com valores curtos.

Permissões:

```bash
chown empresa:empresa /opt/empresa/convite-vip/.env && chmod 600 /opt/empresa/convite-vip/.env
```

Copie o conteúdo do `.env` para o cofre de senhas da empresa **agora**, antes de continuar.

### 4.4 Criar o administrador inicial

Rode como o usuário de serviço, para que o banco seja criado com o dono correto:

```bash
cd /opt/empresa/convite-vip && sudo -u empresa npm run create-admin -- --name "<NOME-DO-ADMIN>" --email <ADMIN>@suaempresa.com.br --password "<SENHA-FORTE>"
```

A senha precisa ter pelo menos 10 caracteres com letras e números. Este comando cria o banco `data/experiencia.sqlite` se ele ainda não existir. Depois do primeiro acesso, troque a senha pelo painel e apague a linha do histórico do shell:

```bash
history -c
```

### 4.5 Nunca rodar o seed em produção

O comando `npm run seed` cria campanhas, lotes, códigos e convidados **fictícios** para demonstração. Ele existe para testes locais. **Não execute em produção.** Se for executado por engano, pare o serviço, apague `data/experiencia.sqlite` e refaça o passo 4.4.

### 4.6 Teste manual antes do systemd

```bash
cd /opt/empresa/convite-vip && sudo -u empresa NODE_ENV=production node src/server.js
```

Em outro terminal SSH:

```bash
curl -s http://127.0.0.1:3800/saude
```

Resposta esperada:

```json
{"ok":true,"time":"2026-..."}
```

Volte ao primeiro terminal e pare com `Ctrl+C`.

---

## 5. Serviço systemd

O systemd mantém a aplicação no ar, reinicia em caso de falha e sobe junto com o servidor.

### 5.1 Unit file

```bash
nano /etc/systemd/system/empresa-experiencia.service
```

Conteúdo completo:

```ini
[Unit]
Description=a empresa | Experiencia Carioca (landing page + painel)
Documentation=file:///opt/empresa/convite-vip/docs/03-book-de-publicacao.md
After=network-online.target
Wants=network-online.target

[Service]
Type=simple
User=empresa
Group=empresa
WorkingDirectory=/opt/empresa/convite-vip
Environment=NODE_ENV=production
ExecStart=/usr/bin/node src/server.js
Restart=always
RestartSec=3
KillSignal=SIGTERM
TimeoutStopSec=15

# Hardening básico
NoNewPrivileges=true
ProtectSystem=full
ProtectHome=true
PrivateTmp=false
ReadWritePaths=/opt/empresa/convite-vip/data /opt/empresa/convite-vip/backups /opt/empresa/convite-vip/public/img/capas

# Logs vão para o journal
StandardOutput=journal
StandardError=journal
SyslogIdentifier=empresa-experiencia

[Install]
WantedBy=multi-user.target
```

Observações:

- `PrivateTmp=false` é proposital: a geração de PNG usa um diretório temporário e o Chrome headless precisa enxergá-lo.
- Se o Chromium for o pacote snap, o hardening pode bloqueá-lo. Nesse caso, prefira o Google Chrome .deb (3.5, opção B) ou remova `ProtectSystem=full`.

### 5.2 Ativar e iniciar

```bash
systemctl daemon-reload
```

```bash
systemctl enable --now empresa-experiencia
```

```bash
systemctl status empresa-experiencia --no-pager
```

```bash
curl -s http://127.0.0.1:3800/saude
```

### 5.3 Comandos do dia a dia

| Ação | Comando |
|---|---|
| Ver status | `systemctl status empresa-experiencia` |
| Reiniciar | `systemctl restart empresa-experiencia` |
| Parar | `systemctl stop empresa-experiencia` |
| Logs ao vivo | `journalctl -u empresa-experiencia -f` |
| Logs das últimas 2 horas | `journalctl -u empresa-experiencia --since "2 hours ago"` |
| Logs de hoje | `journalctl -u empresa-experiencia --since today` |

---

## 6. Nginx como proxy reverso e SSL com Let's Encrypt

### 6.1 Instalar

```bash
apt install -y nginx certbot python3-certbot-nginx
```

```bash
rm -f /etc/nginx/sites-enabled/default
```

### 6.2 Server block (HTTP, antes do certificado)

```bash
nano /etc/nginx/sites-available/convites.suaempresa.com.br
```

Conteúdo completo:

```nginx
# a empresa | Experiencia Carioca — proxy reverso
# O certbot adiciona o bloco HTTPS automaticamente (capitulo 6.4).

upstream empresa_experiencia {
    server 127.0.0.1:3800;
    keepalive 16;
}

server {
    listen 80;
    listen [::]:80;
    server_name convites.suaempresa.com.br;

    # Tamanho maximo de requisicao (formularios pequenos; sem upload publico)
    client_max_body_size 1m;

    # Compressao
    gzip on;
    gzip_types text/plain text/css application/json application/javascript text/javascript image/svg+xml;
    gzip_min_length 1024;

    # Arquivos estaticos: cache longo no navegador (a aplicacao tambem envia ETag)
    location ~ ^/(css|js|fonts|img)/ {
        proxy_pass http://empresa_experiencia;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        expires 7d;
        add_header Cache-Control "public, max-age=604800";
    }

    # Painel administrativo
    # Para restringir por IP, descomente as linhas "allow"/"deny" e informe os IPs da empresa.
    location /admin {
        # allow <IP-DO-ESCRITORIO>;
        # allow <IP-DA-VPN>;
        # deny all;
        proxy_pass http://empresa_experiencia;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_read_timeout 120s;   # geracao de PNG pode levar alguns segundos
    }

    # Landing page e demais rotas
    location / {
        proxy_pass http://empresa_experiencia;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_read_timeout 60s;
    }

    access_log /var/log/nginx/experienciacarioca.access.log;
    error_log  /var/log/nginx/experienciacarioca.error.log;
}
```

Ativar e testar a sintaxe:

```bash
ln -s /etc/nginx/sites-available/convites.suaempresa.com.br /etc/nginx/sites-enabled/
```

```bash
nginx -t && systemctl reload nginx
```

Teste em HTTP (ainda sem SSL) — deve devolver o JSON de saúde:

```bash
curl -s http://convites.suaempresa.com.br/saude
```

### 6.3 Confirmar `TRUST_PROXY=1`

Com o Nginx na frente, a aplicação só vê o IP `127.0.0.1` a menos que `TRUST_PROXY=1` esteja no `.env` (passo 4.3). Sem isso, o limite de tentativas valeria para todos os visitantes juntos e a auditoria registraria sempre o mesmo IP. Confira:

```bash
grep TRUST_PROXY /opt/empresa/convite-vip/.env
```

Se precisou alterar: `systemctl restart empresa-experiencia`.

### 6.4 Emitir o certificado (Let's Encrypt)

O DNS precisa estar propagado (capítulo 2.3) e a porta 80 aberta.

```bash
certbot --nginx -d convites.suaempresa.com.br --email <EMAIL-TI>@suaempresa.com.br --agree-tos --no-eff-email --redirect
```

O `--redirect` faz o certbot reescrever o server block para forçar HTTPS. Verifique:

```bash
nginx -t && systemctl reload nginx
```

```bash
curl -sI https://convites.suaempresa.com.br/ | head -15
```

Você deve ver `HTTP/2 200` (ou `HTTP/1.1 200`), e os cabeçalhos `strict-transport-security`, `content-security-policy` e `x-frame-options: DENY` enviados pela aplicação.

### 6.5 Renovação automática

O pacote `certbot` instala um timer do systemd que renova sozinho. Confira e simule:

```bash
systemctl list-timers | grep certbot
```

```bash
certbot renew --dry-run
```

### 6.6 Teste externo de SSL

Abra `https://www.ssllabs.com/ssltest/analyze.html?d=convites.suaempresa.com.br` e aguarde. A nota esperada é **A** ou **A+**. Se vier abaixo de A, verifique se o Nginx está com os parâmetros padrão do certbot (`/etc/letsencrypt/options-ssl-nginx.conf`).

### 6.7 Restringir `/admin` por IP (opcional)

Se a empresa tiver IP fixo no escritório ou VPN, edite o bloco `location /admin` (6.2), descomente as linhas `allow` com os IPs e `deny all;`. Recarregue com `nginx -t && systemctl reload nginx`. A landing page continua pública. Quem estiver fora da lista recebe erro 403 ao abrir o painel.

---

## 7. Primeiro acesso e configuração da campanha

### 7.1 Entrar no painel

1. Abra `https://convites.suaempresa.com.br/admin/login`.
2. Entre com o e-mail e a senha criados no passo 4.4.
3. Vá em **Usuários**, localize o seu usuário, abra "Nova senha" e defina uma senha definitiva, diferente da usada no comando.

### 7.2 Criar os usuários da equipe

Em **Usuários → Novo usuário**, cadastre cada pessoa com um perfil:

| Perfil | Pode |
|---|---|
| `admin` | Tudo: usuários, auditoria, backup, eliminação de dados (LGPD) |
| `operador` | Criar campanhas e lotes, ver códigos, marcar enviado, cancelar, reemitir, gerar artes, exportar |
| `leitura` | Apenas consultar listas e exportar (não vê os códigos em claro) |

Oriente cada pessoa a trocar a senha no primeiro acesso. Nunca compartilhe um usuário entre duas pessoas: a auditoria registra quem fez cada ação.

### 7.3 Criar a campanha

1. **Campanhas → Nova campanha.**
2. Preencha o nome (ex.: "Feijoada Carioca 2027"), o identificador (gera a URL `/c/<identificador>`), o título e a mensagem principal. Em branco, usa os textos padrão da Convite VIP.
3. Convites por código: 2 (padrão).
4. Prazo de resgate: opcional.
5. **Data, horário e local do evento: deixe em branco** ou preencha sem marcar "Divulgar". Enquanto "Divulgar" estiver desmarcado, o convidado **não vê** essas informações.
6. Status: **Ativa**. Só campanhas ativas aceitam resgates.
7. Salve e, na tela da campanha, marque **"Campanha padrão da página inicial"** e salve de novo. É ela que aparece quando alguém abre o endereço raiz.

### 7.4 Imagem de capa (fotografia gastronômica)

1. Prepare a foto em JPG, cerca de 1600×1200 px, abaixo de 400 KB.
2. Envie ao servidor:

```bash
scp feijoada.jpg root@<IP-DO-SERVIDOR>:/opt/empresa/convite-vip/public/img/capas/
```

```bash
chown empresa:empresa /opt/empresa/convite-vip/public/img/capas/feijoada.jpg
```

3. Na campanha, campo **Imagem de capa**, informe `/img/capas/feijoada.jpg` e salve. A landing e a arte do convite passam a usar a foto.

### 7.5 Lote de teste

1. **Lotes → Gerar lote.** Escolha a campanha, nome "TESTE – apagar", quantidade 2.
2. Na tela do lote, abra **Arte** (HTML) e **PNG** de um dos códigos. Confira logo, nome, código, QR Code e endereço.
3. Em um **celular**, leia o QR Code ou abra `https://convites.suaempresa.com.br`, digite o código e conclua o cadastro com dados fictícios, aceitando a política.
4. Confira a tela "Seu convite está confirmado!" **sem data, local ou horário**.
5. No painel, **Convidados** deve listar o cadastro; **Painel** deve mostrar 1 resgatado.
6. Tente usar o mesmo código de novo: deve aparecer "Este convite já foi resgatado".
7. Digite um código inválido: deve aparecer "Código não reconhecido".

### 7.6 Limpar o teste

1. Em **Convidados**, use **Eliminar dados** (perfil admin) no cadastro de teste. O convite permanece como resgatado, mas sem dados pessoais.
2. Em **Convites**, abra o segundo código do lote de teste e **cancele** com o motivo "teste de publicação".
3. Opcionalmente, mantenha o lote para histórico. Os números do painel podem ser filtrados por lote para excluí-lo das métricas.

---

## 8. Rotina de backup e restauração

### 8.1 O que precisa ser salvo

| Item | Caminho | Por quê |
|---|---|---|
| Banco de dados | `data/experiencia.sqlite` | Todos os códigos, convidados, campanhas e auditoria |
| Segredos | `.env` | Sem `CODE_SECRET` e `CODE_ENC_KEY` o banco é inútil |
| Capas | `public/img/capas/` | Imagens enviadas manualmente |

O comando `npm run backup` gera uma cópia consistente do banco em `backups/experiencia-AAAA-MM-DD-HH-mm-ss.sqlite` (usa `VACUUM INTO`, seguro mesmo com o serviço no ar). O painel também oferece **Auditoria → Baixar backup do banco** para o perfil admin.

### 8.2 Script de backup diário

```bash
nano /opt/empresa/backup.sh
```

Conteúdo completo:

```bash
#!/usr/bin/env bash
# Backup diário — a empresa | Experiencia Carioca
set -euo pipefail

APP=/opt/empresa/convite-vip
DEST=/opt/empresa/backup-externo      # ponto de montagem ou pasta de staging
RETENCAO_DIAS=30
HOJE=$(date +%F)

# 1. Cópia consistente do banco (gera backups/experiencia-<data>.sqlite)
cd "$APP"
sudo -u empresa npm run --silent backup

# 2. Pacote do dia: último backup do banco + .env + capas
mkdir -p "$DEST"
ULTIMO=$(ls -t "$APP"/backups/experiencia-*.sqlite | head -1)
tar -czf "$DEST/empresa-experiencia-$HOJE.tgz" \
    -C "$APP" ".env" "public/img/capas" \
    -C "$(dirname "$ULTIMO")" "$(basename "$ULTIMO")"

# 3. Enviar para fora do servidor (escolha UMA opção e ajuste)
# rsync -az "$DEST/empresa-experiencia-$HOJE.tgz" backup@<SERVIDOR-DE-BACKUP>:/backups/empresa/
# rclone copy "$DEST/empresa-experiencia-$HOJE.tgz" <REMOTO-RCLONE>:empresa-experiencia/

# 4. Retenção local
find "$APP/backups" -name 'experiencia-*.sqlite' -mtime +$RETENCAO_DIAS -delete
find "$DEST" -name 'empresa-experiencia-*.tgz' -mtime +$RETENCAO_DIAS -delete

echo "OK $HOJE $(du -h "$DEST/empresa-experiencia-$HOJE.tgz" | cut -f1)"
```

```bash
chmod 700 /opt/empresa/backup.sh
```

Rode uma vez manualmente:

```bash
/opt/empresa/backup.sh
```

### 8.3 Agendar (cron)

```bash
crontab -e
```

Adicione (todo dia às 03:15, com log):

```cron
15 3 * * * /opt/empresa/backup.sh >> /var/log/empresa-backup.log 2>&1
```

### 8.4 Enviar para fora do servidor

Um backup só no próprio servidor não é backup. Escolha um destino e descomente a linha correspondente no script:

- **rsync** para outro servidor da empresa (chave SSH sem senha, usuário restrito).
- **rclone** para um bucket (S3, Backblaze B2, Google Drive corporativo). Instale com `apt install rclone` e configure com `rclone config`.

O pacote `.tgz` contém o `.env` com os segredos. Trate o destino com a mesma confidencialidade do cofre de senhas (bucket privado, criptografado).

### 8.5 Restauração passo a passo

1. Pare o serviço:

```bash
systemctl stop empresa-experiencia
```

2. Guarde o banco atual, por segurança:

```bash
mv /opt/empresa/convite-vip/data/experiencia.sqlite /opt/empresa/convite-vip/data/experiencia.sqlite.antes-restauracao
```

3. Extraia o pacote escolhido em uma pasta temporária e copie o banco:

```bash
mkdir -p /tmp/restauracao && tar -xzf /opt/empresa/backup-externo/empresa-experiencia-<DATA>.tgz -C /tmp/restauracao
```

```bash
cp /tmp/restauracao/experiencia-*.sqlite /opt/empresa/convite-vip/data/experiencia.sqlite
```

4. Se o `.env` também foi perdido, restaure-o do pacote (ou do cofre):

```bash
cp /tmp/restauracao/.env /opt/empresa/convite-vip/.env
```

5. Se necessário, restaure as capas:

```bash
cp -r /tmp/restauracao/public/img/capas/. /opt/empresa/convite-vip/public/img/capas/
```

6. Ajuste dono e permissões, inicie e verifique:

```bash
chown -R empresa:empresa /opt/empresa/convite-vip/data /opt/empresa/convite-vip/.env /opt/empresa/convite-vip/public/img/capas && chmod 600 /opt/empresa/convite-vip/.env
```

```bash
systemctl start empresa-experiencia && curl -s http://127.0.0.1:3800/saude
```

7. Entre no painel e confira o total de convites e o último registro da auditoria.

8. Apague `/tmp/restauracao`.

### 8.6 Testar a restauração mensalmente

Uma vez por mês, restaure o backup mais recente em uma pasta separada (ou em uma VM) e abra o banco para confirmar que ele está íntegro:

```bash
node -e "const {DatabaseSync}=require('node:sqlite');const d=new DatabaseSync('/tmp/restauracao/experiencia-<DATA>.sqlite',{readOnly:true});console.log(d.prepare('SELECT COUNT(*) n FROM codes').get(), d.prepare('PRAGMA integrity_check').get())"
```

A saída deve mostrar a contagem de códigos e `integrity_check: 'ok'`.

### 8.7 Se o `.env` for perdido

- Com cópia no cofre ou no backup: restaure o arquivo e pronto.
- Sem cópia: os códigos existentes **não podem ser recuperados** (o banco guarda só hash e versão cifrada). Será preciso gerar um `.env` novo, cancelar todas as campanhas antigas e reemitir convites. Por isso o passo 4.3 exige a cópia no cofre.

---

## 9. Atualização da aplicação

1. Faça backup (8.2):

```bash
/opt/empresa/backup.sh
```

2. Da sua máquina, envie a nova versão **preservando** `.env`, `data/`, `backups/` e `public/img/capas/`:

```bash
rsync -avz --delete --exclude node_modules --exclude data --exclude backups --exclude .env --exclude 'public/img/capas' convite-vip/ root@<IP-DO-SERVIDOR>:/opt/empresa/convite-vip/
```

3. No servidor, atualize dependências e reinicie:

```bash
cd /opt/empresa/convite-vip && npm install --omit=dev && chown -R empresa:empresa . && systemctl restart empresa-experiencia
```

4. Verifique:

```bash
sleep 2 && curl -s http://127.0.0.1:3800/saude && journalctl -u empresa-experiencia -n 20 --no-pager
```

5. Abra a landing e o painel no navegador e confira uma listagem.

### 9.1 Rollback

Se algo quebrou:

1. Reenvie a pasta da versão anterior com o mesmo `rsync` do passo 2.
2. `npm install --omit=dev` e `systemctl restart empresa-experiencia`.
3. Se a nova versão tiver alterado o esquema do banco de forma incompatível (o changelog da versão dirá), restaure o banco do backup feito no passo 1 (8.5).

Mantenha a versão anterior em `/opt/empresa/convite-vip.anterior` por alguns dias para agilizar:

```bash
cp -a /opt/empresa/convite-vip /opt/empresa/convite-vip.anterior
```

---

## 10. Monitoramento e operação

### 10.1 Verificação de saúde externa

A rota `https://convites.suaempresa.com.br/saude` responde `{"ok":true,...}` enquanto o serviço estiver no ar. Cadastre-a em um monitor externo gratuito (UptimeRobot, Better Stack, Hetrix ou similar) com intervalo de 5 minutos e alerta por e-mail/WhatsApp para a TI.

### 10.2 Logs

| O quê | Onde |
|---|---|
| Aplicação (erros, inicialização) | `journalctl -u empresa-experiencia -f` |
| Acessos HTTP | `/var/log/nginx/experienciacarioca.access.log` |
| Erros do Nginx | `/var/log/nginx/experienciacarioca.error.log` |
| Backup | `/var/log/empresa-backup.log` |
| Ações de negócio (quem gerou, cancelou, resgatou, exportou, entrou) | Painel → **Auditoria** |

A auditoria do painel registra também tentativas bloqueadas por excesso (`resgate.bloqueado_rate_limit`, `login.bloqueado_rate_limit`) e falhas de login. Se aparecerem muitas em sequência de um mesmo IP, considere bloqueá-lo no `ufw`.

### 10.3 Manutenção automática

A própria aplicação, a cada 10 minutos, apaga sessões expiradas e registros antigos da tabela de controle de tentativas (`rate_events`). Não há tarefa manual.

### 10.4 Espaço em disco

O banco cresce pouco (algumas dezenas de MB para dezenas de milhares de convites). O que cresce são os backups locais; o script de 8.2 mantém 30 dias. Confira mensalmente:

```bash
df -h / && du -sh /opt/empresa/convite-vip/data /opt/empresa/convite-vip/backups
```

### 10.5 Atualizações do sistema operacional

Mensalmente, ou após aviso de segurança:

```bash
apt update && apt upgrade -y && systemctl restart empresa-experiencia
```

Ative atualizações automáticas de segurança:

```bash
apt install -y unattended-upgrades && dpkg-reconfigure -plow unattended-upgrades
```

---

## 11. Publicação em nuvem gerenciada (alternativa)

Use este capítulo **em vez** dos capítulos 3 a 6 se a empresa preferir Railway, Render, Fly.io ou outro serviço que execute contêineres. Os capítulos 7, 8, 10 e 12 continuam valendo.

### 11.1 Restrições que não podem ser ignoradas

- O banco é SQLite em arquivo. É **obrigatório** um **volume persistente** montado em `/app/data` (e, idealmente, `/app/backups`). Sem volume, cada reinício apaga tudo.
- Rode **exatamente 1 instância**. Não escale horizontalmente.
- Para gerar PNG, a imagem precisa ter Chromium. O Dockerfile abaixo já instala.
- O serviço precisa terminar TLS e enviar `X-Forwarded-Proto`/`X-Forwarded-For` (todos os citados fazem isso). Defina `TRUST_PROXY=1`.

### 11.2 Dockerfile

Crie na raiz de `convite-vip`:

```dockerfile
FROM node:24-bookworm-slim

# Chromium e fontes para a geracao do PNG do convite
RUN apt-get update && apt-get install -y --no-install-recommends \
    chromium fonts-liberation ca-certificates \
 && rm -rf /var/lib/apt/lists/*

WORKDIR /app
COPY package*.json ./
RUN npm install --omit=dev
COPY . .

RUN mkdir -p /app/data /app/backups /app/public/img/capas \
 && chown -R node:node /app
USER node

ENV NODE_ENV=production \
    HOST=0.0.0.0 \
    PORT=3800 \
    DB_PATH=/app/data/experiencia.sqlite \
    CHROME_PATH=/usr/bin/chromium \
    TRUST_PROXY=1

EXPOSE 3800
HEALTHCHECK --interval=30s --timeout=5s CMD node -e "fetch('http://127.0.0.1:3800/saude').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "src/server.js"]
```

E um `.dockerignore`:

```text
node_modules
data
backups
.env
```

### 11.3 docker-compose (servidor próprio com Docker)

```yaml
services:
  experiencia:
    build: .
    container_name: empresa-experiencia
    restart: unless-stopped
    ports:
      - "127.0.0.1:3800:3800"      # exposto so localmente; Nginx/Caddy faz o HTTPS
    environment:
      NODE_ENV: production
      HOST: 0.0.0.0
      PORT: 3800
      BASE_URL: https://convites.suaempresa.com.br
      PUBLIC_HOST: convites.suaempresa.com.br
      DB_PATH: /app/data/experiencia.sqlite
      TRUST_PROXY: "1"
      CHROME_PATH: /usr/bin/chromium
      SESSION_SECRET: ${SESSION_SECRET}
      CODE_SECRET: ${CODE_SECRET}
      CODE_ENC_KEY: ${CODE_ENC_KEY}
    volumes:
      - ./data:/app/data
      - ./backups:/app/backups
      - ./public/img/capas:/app/public/img/capas
```

Os três segredos vêm de um arquivo `.env` ao lado do `docker-compose.yml` (o Compose lê automaticamente). Gere com `openssl rand -hex 32`. Comandos:

```bash
docker compose up -d --build
```

```bash
docker compose exec experiencia npm run create-admin -- --name "<NOME>" --email <ADMIN>@suaempresa.com.br --password "<SENHA-FORTE>"
```

```bash
docker compose exec experiencia npm run backup
```

### 11.4 Notas por provedor

| Provedor | Volume persistente | Segredos | Observação |
|---|---|---|---|
| Railway | Adicionar "Volume" ao serviço, mount path `/app/data` | Aba Variables | Definir `BASE_URL` com o domínio custom depois de configurar o CNAME |
| Render | "Disk" no Web Service, mount `/app/data`, tamanho 1 GB | Environment | Planos gratuitos não têm disco persistente; use plano pago |
| Fly.io | `fly volumes create data --size 1` e `[mounts]` para `/app/data` no `fly.toml` | `fly secrets set` | Manter `min_machines_running = 1` e 1 máquina apenas |

Domínio custom: cada provedor fornece um CNAME ou IP para o subdomínio; crie o registro no DNS da empresa (capítulo 2) conforme a instrução do provedor e emita o certificado pelo painel dele. Backups: o `npm run backup` grava no volume; copie para fora com o próprio CLI do provedor ou com `rclone` executado dentro do contêiner, em um cron job do provedor.

---

## 12. Checklist de go-live

Preencha a coluna "OK" antes de liberar o envio dos convites.

| # | Item | Como verificar | OK |
|---|---|---|---|
| 1 | DNS aponta para o servidor | `dig +short convites.suaempresa.com.br` devolve o IP correto | ☐ |
| 2 | HTTPS válido | Cadeado no navegador; `curl -sI https://convites.suaempresa.com.br/ \| head -3` mostra 200 | ☐ |
| 3 | HTTP redireciona para HTTPS | `curl -sI http://convites.suaempresa.com.br/` mostra `301` com `Location: https://...` | ☐ |
| 4 | HSTS ativo | Cabeçalho `strict-transport-security` presente no `curl -sI` da URL https | ☐ |
| 5 | Nota SSL Labs A ou A+ | ssllabs.com/ssltest | ☐ |
| 6 | `NODE_ENV=production` | `grep NODE_ENV /opt/empresa/convite-vip/.env` | ☐ |
| 7 | `TRUST_PROXY=1` | `grep TRUST_PROXY .env`; na Auditoria, o IP do seu login é o seu IP real, não 127.0.0.1 | ☐ |
| 8 | Segredos guardados no cofre | Cópia do `.env` conferida no cofre da TI por duas pessoas | ☐ |
| 9 | `.env` com permissão 600 e dono empresa | `ls -l /opt/empresa/convite-vip/.env` | ☐ |
| 10 | Seed **não** executado | Painel → Campanhas não mostra campanhas de demonstração; Convidados vazio (ou só o teste do 7.5) | ☐ |
| 11 | `/admin` exige login | Abrir `/admin` em aba anônima redireciona para `/admin/login` | ☐ |
| 12 | Restrição de IP em `/admin` (se adotada) | Abrir `/admin` pelo 4G devolve 403 | ☐ |
| 13 | Usuários da equipe criados com senha forte e perfil correto | Painel → Usuários | ☐ |
| 14 | Senha do admin inicial trocada | Confirmar com o admin | ☐ |
| 15 | Campanha criada, **ativa** e marcada como **padrão** | Painel → Campanhas mostra a tag "padrão" e status "Ativa" | ☐ |
| 16 | Data, horário e local **não** aparecem ao convidado | Página de confirmação do teste (7.5) sem esses dados; "Divulgar" desmarcado | ☐ |
| 17 | Imagem de capa carrega | Landing e arte do convite mostram a foto | ☐ |
| 18 | Código inválido mostra mensagem | Digitar `HC-AAAA-AAAA` na landing → "Código não reconhecido" | ☐ |
| 19 | Código já usado mostra mensagem | Reutilizar o código do teste → "Este convite já foi resgatado" | ☐ |
| 20 | Resgate completo funciona em celular | Fluxo do 7.5 feito em iPhone e Android reais | ☐ |
| 21 | QR Code abre a landing com o código preenchido | Ler o QR do PNG com a câmera do celular | ☐ |
| 22 | PNG do convite é gerado | Painel → convite → "Baixar PNG" devolve a imagem 1080×1350 | ☐ |
| 23 | Política de privacidade acessível | `https://convites.suaempresa.com.br/privacidade` abre | ☐ |
| 24 | Rate limit funciona | 9 códigos inválidos seguidos do mesmo IP → "Muitas tentativas" na 9ª; aguardar 15 min ou ver 13.6 | ☐ |
| 25 | Backup diário agendado e executado | `/var/log/empresa-backup.log` tem linha "OK" de hoje; arquivo chegou no destino externo | ☐ |
| 26 | Restauração testada | Passos 8.5/8.6 executados uma vez com sucesso | ☐ |
| 27 | Monitor externo de `/saude` ativo | Alerta de teste recebido | ☐ |
| 28 | Serviço sobe sozinho após reboot | `reboot` e, em seguida, `/saude` responde | ☐ |
| 29 | Dados de teste eliminados/cancelados | Passo 7.6 feito | ☐ |
| 30 | Exportação CSV abre no Excel com acentos corretos | Painel → Convites → Exportar CSV | ☐ |

---

## 13. Perguntas frequentes e problemas comuns

**13.1 "EADDRINUSE: address already in use :::3800" ao iniciar.**
Outro processo ocupa a porta. Veja qual: `ss -ltnp | grep 3800`. Se for uma execução manual antiga, encerre-a (`kill <PID>`). Se a porta for usada por outro sistema, mude `PORT` no `.env` e o `upstream` do Nginx para o mesmo número, depois `systemctl restart empresa-experiencia && systemctl reload nginx`.

**13.2 "Chrome/Chromium não encontrado" ao baixar o PNG.**
`CHROME_PATH` está vazio ou errado. Rode `which google-chrome-stable chromium chromium-browser`, coloque o caminho em `CHROME_PATH` e reinicie o serviço. Se o Chromium for snap, use o Google Chrome .deb (3.5, opção B) ou remova `ProtectSystem=full` do unit file. Teste o headless como usuário `empresa` (comando em 3.5). Enquanto isso, a opção **Arte** (HTML) funciona: abra-a no navegador e imprima em PDF ou tire captura em 1080×1350.

**13.3 "SQLITE_CANTOPEN" ou "EACCES" em `data/`.**
Dono ou permissão errados. `chown -R empresa:empresa /opt/empresa/convite-vip/data` e confira que `ReadWritePaths` no unit file inclui `data/`. Depois `systemctl restart empresa-experiencia`.

**13.4 Na Auditoria todos os IPs são 127.0.0.1.**
Falta `TRUST_PROXY=1` no `.env` (ou o Nginx não envia `X-Forwarded-For`). Corrija e reinicie. Consequência de não corrigir: o limite de tentativas valerá para todos os visitantes juntos e pode bloquear convidados legítimos.

**13.5 Faço login e sou devolvido para a tela de login.**
Em `NODE_ENV=production` o cookie de sessão é marcado como `Secure` e só funciona por **HTTPS**. Acessando por `http://` ou pelo IP direto, o navegador descarta o cookie. Use a URL https. Para testes locais sem HTTPS, use `NODE_ENV=development` (nunca em produção).

**13.6 "Muitas tentativas" durante os testes.**
O limite é 8 tentativas de código por IP a cada 15 minutos (e 6 logins). Aguarde 15 minutos ou, em ambiente de teste, apague os registros:

```bash
cd /opt/empresa/convite-vip && sudo -u empresa node -e "const {DatabaseSync}=require('node:sqlite');const d=new DatabaseSync('data/experiencia.sqlite');console.log(d.prepare('DELETE FROM rate_events').run())"
```

**13.7 O QR Code abre `http://localhost:3800`.**
`BASE_URL` no `.env` ficou com o valor de desenvolvimento. Corrija para `https://convites.suaempresa.com.br`, reinicie e gere as artes de novo (as já baixadas estão erradas).

**13.8 O certbot falhou com "Challenge failed".**
DNS ainda não propagado, porta 80 fechada no firewall ou no painel do provedor, ou outro serviço na porta 80. Confira `dig`, `ufw status` e `ss -ltnp | grep :80`, corrija e repita o comando de 6.4.

**13.9 Mudei o `CODE_SECRET` e nenhum código funciona mais.**
Esperado: os códigos são validados por HMAC com esse segredo. Restaure o valor anterior a partir do cofre e reinicie. Se o valor anterior foi perdido, todos os convites precisam ser reemitidos.

**13.10 Quero outro subdomínio depois de publicado.**
Crie o novo registro DNS, altere `server_name` no Nginx, emita novo certificado (`certbot --nginx -d <novo>`), ajuste `BASE_URL` e `PUBLIC_HOST` no `.env`, reinicie. Artes já enviadas continuam com o endereço antigo: mantenha o antigo redirecionando para o novo no Nginx.

**13.11 O painel está lento ao gerar PNG em lote.**
Cada PNG abre um Chrome headless (2–5 s). Para muitos convites, gere pelo servidor com `npm run invite -- --code HC-XXXX-XXXX --out arquivo.png` em um loop, fora do horário de pico, ou use o CSV do lote e um gerador externo com a matriz.

**13.12 Posso rodar duas instâncias para redundância?**
Não com SQLite. Uma instância atende com folga. Para alta disponibilidade real, a migração para PostgreSQL está descrita em `docs/04-arquitetura-e-publicacao.md`.

---

## 14. Resumo em 15 comandos

Para quem já conhece Ubuntu, Nginx e Node. Executar como root, substituindo os `<...>`.

```bash
apt update && apt upgrade -y && apt install -y curl ufw rsync nginx certbot python3-certbot-nginx
```

```bash
ufw default deny incoming && ufw allow 22/tcp && ufw allow 80/tcp && ufw allow 443/tcp && ufw --force enable
```

```bash
curl -fsSL https://deb.nodesource.com/setup_24.x | bash - && apt install -y nodejs
```

```bash
curl -fsSL https://dl.google.com/linux/direct/google-chrome-stable_current_amd64.deb -o /tmp/chrome.deb && apt install -y /tmp/chrome.deb
```

```bash
useradd --system --home /opt/empresa --shell /usr/sbin/nologin --create-home empresa
```

```bash
rsync -avz --exclude node_modules --exclude data --exclude backups --exclude .env convite-vip/ root@<IP-DO-SERVIDOR>:/opt/empresa/convite-vip/
```

```bash
cd /opt/empresa/convite-vip && npm install --omit=dev && mkdir -p data backups public/img/capas
```

```bash
printf 'NODE_ENV=production\nPORT=3800\nHOST=127.0.0.1\nBASE_URL=https://convites.suaempresa.com.br\nPUBLIC_HOST=convites.suaempresa.com.br\nDB_PATH=./data/experiencia.sqlite\nSESSION_SECRET=%s\nCODE_SECRET=%s\nCODE_ENC_KEY=%s\nTRUST_PROXY=1\nCHROME_PATH=/usr/bin/google-chrome-stable\n' "$(openssl rand -hex 32)" "$(openssl rand -hex 32)" "$(openssl rand -hex 32)" > .env && chmod 600 .env && chown -R empresa:empresa /opt/empresa/convite-vip && cat .env
```

(Copie a saída do `cat .env` para o cofre agora.)

```bash
sudo -u empresa npm run create-admin -- --name "<NOME>" --email <ADMIN>@suaempresa.com.br --password "<SENHA-FORTE>"
```

```bash
cat > /etc/systemd/system/empresa-experiencia.service <<'EOF'
[Unit]
Description=a empresa | Experiencia Carioca
After=network-online.target
Wants=network-online.target
[Service]
User=empresa
Group=empresa
WorkingDirectory=/opt/empresa/convite-vip
Environment=NODE_ENV=production
ExecStart=/usr/bin/node src/server.js
Restart=always
RestartSec=3
NoNewPrivileges=true
ProtectSystem=full
ProtectHome=true
ReadWritePaths=/opt/empresa/convite-vip/data /opt/empresa/convite-vip/backups /opt/empresa/convite-vip/public/img/capas
[Install]
WantedBy=multi-user.target
EOF
systemctl daemon-reload && systemctl enable --now empresa-experiencia && curl -s http://127.0.0.1:3800/saude
```

```bash
cat > /etc/nginx/sites-available/convites.suaempresa.com.br <<'EOF'
server {
    listen 80; listen [::]:80;
    server_name convites.suaempresa.com.br;
    client_max_body_size 1m;
    gzip on; gzip_types text/plain text/css application/json application/javascript image/svg+xml;
    location / {
        proxy_pass http://127.0.0.1:3800;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_read_timeout 120s;
    }
}
EOF
rm -f /etc/nginx/sites-enabled/default && ln -sf /etc/nginx/sites-available/convites.suaempresa.com.br /etc/nginx/sites-enabled/ && nginx -t && systemctl reload nginx
```

```bash
certbot --nginx -d convites.suaempresa.com.br --email <EMAIL-TI>@suaempresa.com.br --agree-tos --no-eff-email --redirect
```

```bash
curl -sI https://convites.suaempresa.com.br/ | head -12
```

```bash
(crontab -l 2>/dev/null; echo '15 3 * * * cd /opt/empresa/convite-vip && sudo -u empresa npm run --silent backup >> /var/log/empresa-backup.log 2>&1') | crontab -
```

```bash
sudo -u empresa npm run backup && ls -la /opt/empresa/convite-vip/backups/
```

Depois: capítulo 7 (primeiro acesso e campanha), capítulo 8.4 (copiar backups para fora do servidor) e capítulo 12 (checklist).
