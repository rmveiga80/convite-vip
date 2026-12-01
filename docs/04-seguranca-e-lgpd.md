# Segurança da informação e LGPD

## 1. Controles implementados

| Requisito | Implementação | Onde |
|---|---|---|
| Códigos únicos e não previsíveis | `crypto.randomBytes` com amostragem por rejeição, alfabeto de 31 símbolos sem ambiguidade, 8 posições (≈ 8,5 × 10¹¹ combinações); unicidade garantida por índice único no hash | `src/lib/codes.js` |
| Armazenamento seguro dos códigos | Banco guarda `HMAC-SHA256(CODE_SECRET, código)` para busca e `AES-256-GCM(CODE_ENC_KEY)` para reexibição; o código em claro nunca é persistido; `code_hint` mascarado nas listagens | `src/lib/codes.js`, `src/lib/invites.js` |
| Validação de uso único no servidor | Transação `BEGIN IMMEDIATE` + `UPDATE … WHERE status IN ('disponivel','enviado')` com verificação de `changes = 1`; `guests.code_id` é UNIQUE | `src/lib/invites.js` (`redeem`) |
| Proteção contra adivinhação automatizada | Rate limit por IP (8 tentativas / 15 min), freio global (120/min), honeypot no formulário, resposta idêntica para "inexistente" e "de outra campanha", token assinado de 30 min entre as etapas | `src/lib/ratelimit.js`, `src/routes/public.js` |
| Autenticação administrativa | Senhas com scrypt (N=16384, salt de 128 bits), política mínima de senha, sessões de 256 bits gravadas no banco com expiração de 8h, revogação ao desativar usuário, cookie `HttpOnly` + `SameSite=Lax` + `Secure` em produção, rate limit de login (6 / 15 min) | `src/lib/auth.js` |
| Controle de permissões | Perfis `admin` (tudo), `operador` (convites, lotes, campanhas), `leitura` (consulta e exportação sem códigos em claro) | `requireRole` |
| CSRF | Token por sessão exigido em toda mutação do painel; rejeições registradas em auditoria | `requireCsrf` |
| Registro de logs de operações | `audit_log` com ator, ação, entidade, detalhes, IP e data para: login, lote criado, códigos visualizados/exportados, enviado, editado, cancelado, reemitido, resgate, recusas de código, bloqueios por rate limit, anonimização, backup | `src/lib/audit.js` |
| Cabeçalhos de segurança | CSP restritiva (`default-src 'self'`, sem scripts externos), `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy`, `Permissions-Policy`, HSTS em produção | `src/server.js` |
| Entrada de dados | Saneamento e limites de tamanho em todos os campos, EJS com escape automático, consultas parametrizadas (sem concatenação de SQL com entrada do usuário), corpo limitado a 64 KB | `src/lib/util.js`, rotas |
| Backup e exportação | `npm run backup` (VACUUM INTO), download pelo painel, CSV filtrável | `scripts/backup.js`, `/admin/exportar.csv` |

## 2. Testes de segurança e funcionamento

Suíte automatizada (`npm test`, 23 casos) cobre:

- formato, unicidade e alfabeto dos códigos; normalização de digitação;
- hash determinístico, cifragem com IV aleatório, ausência do código em claro no banco;
- expiração e adulteração do token de etapa;
- resgate de uso único sob chamadas repetidas; isolamento entre campanhas; campanha inativa e prazo vencido;
- fluxo HTTP completo (validação de campos, consentimento obrigatório, confirmação, reutilização de token negada);
- honeypot, rate limit de resgate e de login;
- painel: exigência de login, cookie HttpOnly, rejeição sem CSRF, perfis (leitura não vê códigos nem muta), todas as páginas renderizam, operações administrativas gravam auditoria, exportação com BOM, anonimização LGPD.

Testes manuais realizados nesta entrega: navegação mobile (375 px) da landing nas três etapas, mensagens para código inexistente / já usado / cancelado / reemitido / de campanha em rascunho, painel (dashboard, lista, detalhe, geração de arte HTML e PNG).

Recomendações antes do go-live (não automatizáveis aqui): teste externo de TLS (SSL Labs), varredura de dependências (`npm audit`), revisão do `.env` em cofre, teste de restauração de backup.

## 3. Adequação à LGPD (Lei 13.709/2018)

| Princípio / obrigação | Como a plataforma atende |
|---|---|
| Finalidade e necessidade | Coleta apenas nome, e-mail, telefone e nome do acompanhante — o mínimo para organizar a experiência e enviar as informações |
| Base legal | Consentimento explícito (caixa não pré-marcada) registrado com data/hora, versão da política, IP e navegador; execução de relacionamento comercial |
| Transparência | Política de privacidade acessível na landing (`/privacidade`) e linkada no formulário, em linguagem clara, com razão social e encarregado configurados em Marca |
| Direitos do titular | Painel → Convidados → "Eliminar dados" (perfil admin): anonimiza nome, e-mail, telefone, IP e acompanhante preservando o registro estatístico do resgate; exportação CSV atende portabilidade/acesso |
| Segurança | Controles da seção 1; acesso administrativo nominal e auditado; cifragem em trânsito (HTTPS) |
| Minimização de terceiros | Nenhum script, fonte ou imagem carregado de servidores externos; sem cookies de rastreamento; a landing usa apenas o cookie de sessão do painel (e somente em `/admin`) |
| Retenção | Prazo definido na política; eliminação/anonimização pelo painel ou por SQL; backups seguem a mesma retenção (30 dias) |
| Registro de operações | `audit_log` permite demonstrar quem acessou ou exportou dados pessoais e quando |

Itens que a empresa precisa definir: razão social e canal do encarregado (DPO), preenchidos no painel em Marca; prazo exato de retenção após o evento; e, se compartilhar a lista com o local do evento, formalizar o dever de confidencialidade do fornecedor.

## 4. Segredos e chaves

| Variável | Função | Se trocar |
|---|---|---|
| `SESSION_SECRET` | Assina tokens de etapa e sessões | Invalida sessões e tokens em andamento (sem perda de dados) |
| `CODE_SECRET` | HMAC dos códigos (busca) | **Todos os códigos existentes deixam de ser reconhecidos** |
| `CODE_ENC_KEY` | Cifra os códigos para reexibição | **Códigos existentes não podem mais ser reexibidos nem ter a arte regerada** |

Guarde o `.env` em cofre de senhas da TI. Permissão de arquivo `600`, dono do usuário de serviço.
