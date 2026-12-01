# Central de Ajuda — plano de execução

Documento de análise e proposta, apresentado antes do desenvolvimento, conforme solicitado. Nada do que está aqui foi implementado ainda, exceto a página "Ajuda" estática já existente em `/admin/ajuda`, que servirá de conteúdo inicial.

## 1. Diagnóstico da estrutura atual

**Stack.** Node.js ≥ 20 (24 em desenvolvimento), Express 4, EJS renderizado no servidor, sem framework de front-end e sem etapa de build. CSS e JavaScript simples em `public/`. Banco PostgreSQL (Supabase) em produção e SQLite em desenvolvimento/testes, com um único dialeto SQL traduzido em `src/db.js`. Publicação na Vercel como função serverless (sistema de arquivos somente leitura em produção; qualquer conteúdo editável pelo painel precisa ficar no banco). Dependências de produção: `express`, `ejs`, `pg`, `qrcode`. Testes com `node --test` (31 casos), CI no GitHub Actions, deploy automático a cada push.

**Modelo de dados.** `companies`, `company_settings`, `admin_users`, `sessions`, `campaigns`, `batches`, `codes`, `guests`, `companions`, `audit_log`, `rate_events`. Esquema declarado em `TABLES` (`src/db.js`), com `MIGRATIONS` leves para novas colunas e criação automática de tabelas ausentes.

**Navegação e permissões.** Painel em `/admin`, protegido por sessão (cookie HttpOnly, CSRF por sessão). Três perfis: `admin` (global, escolhe a empresa ativa), `operador` e `leitura` (presos a uma empresa). Menu principal em `src/views/partials/admin-head.ejs`: Painel, Campanhas, Lotes, Convites, Convidados e, para admin, Usuários, Empresas, Marca, Auditoria; mais "? Ajuda". Rodapé em `admin-foot.ejs`. `res.locals` já carrega `user`, `company`, `brand`, `companies`, `path`, `landingUrl` em todas as páginas do painel. Layout responsivo: menu quebra em linhas, tabelas rolam horizontalmente, formulários em uma coluna abaixo de 760 px.

**Experiência atual de ajuda.** Página única `/admin/ajuda` com sumário fixo e 16 seções, conteúdo no código (`help.ejs`), sem busca, sem edição pelo painel e sem vínculo com as telas.

## 2. Inventário do que deve ser documentado

| Módulo | Telas / rotas | Perfil mínimo | Campos, botões e filtros |
|---|---|---|---|
| Acesso | `/admin/setup`, `/admin/login`, `/admin/empresa` | público / qualquer | token de configuração, e-mail, senha, escolha ou criação de empresa |
| Cabeçalho | todas | qualquer | seletor de empresa ativa (admin), perfil, sair |
| Painel | `/admin` | leitura | 6 indicadores, filtros (campanha, lote, status, empresa, responsável, período), gráficos por dia, por responsável, por empresa, últimos resgates, Exportar CSV |
| Campanhas | `/admin/campanhas`, `/nova`, `/:id`, `/:id/matriz`, `quiz.json`, `validar` | leitura (ver) / operador (editar) | 17 campos do formulário, 4 status, campanha padrão, arte matriz HTML/PNG, Gerar JSON para a IA, Importar respostas |
| Lotes | `/admin/lotes`, `/novo`, `/:id`, `/:id/codigos.csv` | leitura / operador | campanha, nome, quantidade, convites por código, descrição, lista de destinatários; CSV; marcar enviado |
| Convites | `/admin/convites`, `/:id`, `/enviado`, `/cancelar`, `/reemitir`, `/arte`, `/arte.png` | leitura / operador | busca, filtros, 5 status, dados do destinatário, convidado, reemissão, cancelamento, histórico, arte e PNG |
| Convidados | `/admin/convidados`, `/:id/anonimizar` | leitura / admin (eliminar) | lista, contato, Exportar CSV, Eliminar dados (LGPD) |
| Exportação | `/admin/exportar.csv` (`tipo=convites|convidados`) | leitura | respeita filtros; códigos em claro só admin/operador |
| Usuários | `/admin/usuarios`, `POST /:id` | admin | equipe, editar nome/e-mail, perfil, nova senha, desativar, novo usuário com empresa existente ou nova |
| Empresas | `/admin/empresas`, `POST /:id` | admin | criar, renomear, trabalhar nela, tornar padrão, ativar/desativar |
| Marca | `/admin/marca`, `/previa`, `quiz.json`, `validar` | admin | identidade, logotipo, 6 cores, textos padrão, kit de fontes, quiz com IA, ver landing |
| Auditoria e backup | `/admin/auditoria`, `/admin/backup` | admin | filtro por ação, colunas, download do backup |
| Landing pública | `/`, `/c/:slug`, `/resgatar`, `/confirmar`, `/confirmado`, `/privacidade` | — | o que o convidado vê: código, cadastro, consentimento, confirmação, mensagens de erro (código não reconhecido, já resgatado, cancelado, encerrado, prazo, muitas tentativas) |
| Operação técnica | `/saude`, scripts `seed`, `create-admin`, `invite`, `backup`, variáveis de ambiente | admin (referência) | apontar para docs/02, 03, 04 e 09 sem duplicar |

Mensagens de erro e validações a documentar: as do formulário de campanha, lote, usuários, marca, importação de JSON, login (bloqueio por tentativas), e as 6 mensagens da landing.

## 3. Arquitetura proposta

Tudo reaproveita a infraestrutura existente: Express, EJS, a camada `q`/`TABLES`/`MIGRATIONS` do banco, `requireRole`, CSRF, auditoria e o CSS do painel. Uma única dependência nova: `marked` (renderizador Markdown, sem dependências transitivas). Nenhum serviço externo obrigatório.

**Banco (novas tabelas, criadas automaticamente pelo mecanismo atual):**

- `help_categories` — id, slug, título, descrição, ordem, categoria pai (sub-categorias), perfil mínimo.
- `help_articles` — id, slug, título, resumo, categoria, corpo em Markdown, HTML renderizado em cache, perfil mínimo (`leitura`/`operador`/`admin`), status (`rascunho`/`publicado`), `screen_key` (tela à qual o artigo dá ajuda contextual), `tour_json` (passos do tour guiado), ordem, palavras-chave/sinônimos, criado/atualizado por e quando, versão.
- `help_article_versions` — histórico de cada edição (quem, quando, corpo anterior), com restauração.
- `help_feedback` — "Este artigo ajudou?" por artigo (sim/não e comentário opcional), para orientar a manutenção.
- `help_assets` — imagens e capturas enviadas pelo painel (até 400 KB cada, como o logotipo), servidas em `/admin/ajuda/arquivo/:id`; vídeos entram por URL (YouTube/Vimeo) como embed.

A Wiki é **global** (não por empresa): ela documenta o software, não dados de uma empresa. Artigos podem citar `{marca}` e `{produto}` para exibir o nome da empresa ativa.

**Conteúdo inicial versionado.** Os artigos de fábrica ficam em `content/ajuda/**/*.md` no repositório (front matter com slug, categoria, perfil, `screen_key`, palavras-chave, tour). Na inicialização, artigos ainda inexistentes no banco são importados; artigos já editados no painel nunca são sobrescritos. Um botão "Restaurar versão de fábrica" permite recuperar o original de um artigo. Assim a documentação acompanha o código (cada nova funcionalidade chega com o seu `.md`) e continua editável sem mexer em código.

**Módulo `src/lib/help.js`:** carregamento, renderização Markdown segura (apenas tags permitidas; HTML bruto é escapado), índice de busca em memória, substituição de `{marca}`, cobertura.

**Busca.** Corpus pequeno (dezenas de artigos), então a busca roda em memória, igual nos dois bancos: normalização de acentos e caixa, tokenização, pesos (título × 4, palavras-chave × 3, resumo × 2, corpo × 1), prefixos e um dicionário de sinônimos do domínio (ex.: "cupom/voucher" → código; "cliente" → convidado/destinatário; "logo" → logotipo; "relatório" → painel/exportar). Resultado ordenado por relevância com trechos destacados. Índice reconstruído ao publicar.

**Ajuda contextual.** Cada rota do painel recebe uma `screen_key` (ex.: `campanhas.form`, `convites.detalhe`). O cabeçalho de toda página ganha um ícone "?" que abre um painel lateral (sem sair da tela) com o artigo vinculado: finalidade, como usar, etapas, exemplos, restrições. Vanilla JS, carregando `/admin/ajuda/api/tela/:key`. Se não houver artigo, o ícone leva à busca e a tela entra no relatório de cobertura.

**Tours guiados.** Motor próprio em `public/js/tour.js` (sem biblioteca): passos com seletor CSS, título e texto; máscara de destaque, balão posicionado, botões Anterior/Próximo/Pular/Concluir; progresso em `localStorage` por usuário e tour; "Refazer" na Central e no painel contextual. Tours iniciais: primeiro acesso (menu e empresa ativa), criar campanha, gerar lote, enviar e marcar convite, acompanhar no painel, configurar marca (admin). Os passos ficam no `tour_json` do artigo, editáveis no painel.

**Gerenciamento (admin).** `/admin/ajuda/gerenciar`: lista por categoria com status e cobertura; editor Markdown com barra de ferramentas simples, pré-visualização, upload de imagem, campos de categoria, perfil mínimo, `screen_key`, palavras-chave, passos do tour; publicar/despublicar; histórico de versões; restaurar de fábrica; categorias (criar, ordenar, aninhar). Toda alteração vai para `audit_log`.

**Cobertura.** Relatório em `/admin/ajuda/gerenciar/cobertura`: lista de `screen_key` registradas no código versus artigos publicados; artigos sem tela; artigos não atualizados há mais de N dias; feedback negativo acumulado. Teste automatizado falha se uma tela registrada não tiver artigo de fábrica.

**Assistente virtual.** Dois modos, ambos restritos à Wiki:

1. *Sem IA externa (padrão, sem custo e sem dependência):* a pergunta passa pela busca; o assistente responde com o trecho mais relevante, o artigo correspondente e, quando o artigo tem `screen_key`, um botão "Ir para a tela". Perguntas sem correspondência recebem sugestões de artigos próximos e um atalho para sugerir um artigo ao administrador.
2. *Com IA (opcional, ativado por `ANTHROPIC_API_KEY`):* mesma recuperação, mas os 3 a 5 artigos mais relevantes são enviados ao modelo com instrução estrita de responder apenas com base neles, em português, citando os artigos e indicando onde clicar; sem artigo relevante, responde que a Wiki não cobre o assunto. Histórico da conversa fica só na sessão do navegador; perguntas são registradas anonimamente (sem dados pessoais) para alimentar a cobertura. Modelo e limites configuráveis por variável de ambiente.

**Controle de acesso.** Perfil mínimo por categoria e por artigo; busca, contextual, tours e assistente só devolvem o que o perfil pode ver. Gestão restrita a admin. Imagens da Wiki exigem sessão.

## 4. Estrutura hierárquica da Wiki (inicial)

1. **Apresentação** — o que é o sistema; como funciona (campanha → lote → convite → resgate → acompanhamento); perfis e empresa ativa.
2. **Primeiros passos** — primeiro acesso e setup; entrar e escolher empresa; tour do painel; checklist para a primeira campanha.
3. **Módulos** (um artigo por tela, com campos, botões e filtros)
   - Painel; Campanhas (lista, formulário, status, arte matriz); Lotes (lista, gerar lote, página do lote); Convites (lista, detalhe, arte); Convidados; Exportação CSV; Usuários; Empresas; Marca; Auditoria e backup; Landing pública (o que o convidado vê).
4. **Tutoriais passo a passo** — criar campanha; gerar lote com lista do Excel; enviar convite pelo WhatsApp e marcar enviado; reemitir código perdido; cancelar convite; encerrar resgates; atender pedido LGPD; configurar a marca; preencher Marca ou campanha com a IA; criar usuário e empresa.
5. **Fluxos e boas práticas** — ciclo completo de um evento; divisão por responsável comercial; quando divulgar data e local; segurança dos códigos.
6. **Perguntas frequentes** — por que o convidado não consegue resgatar; a landing abre outra empresa; a arte mostra endereço antigo; diferença entre cancelar e reemitir; diferença entre rascunho, ativa, encerrada e arquivada; o que a conversão mede.
7. **Problemas e mensagens** — cada mensagem de erro do painel e da landing, causa e solução; bloqueios por tentativas; "Erro interno".
8. **Glossário** — campanha, lote, código, convite, resgate, destinatário, convidado, acompanhante, responsável comercial, empresa ativa, marca, campanha padrão, identificador (slug), matriz, conversão, LGPD, encarregado, auditoria.
9. **Referência técnica** (admin) — variáveis de ambiente, publicação, backup, scripts; links para docs/02, 03, 04, 09.

## 5. Interface e navegação

- Item **Central de Ajuda** no menu principal (substitui "? Ajuda"), presente em todas as páginas e no rodapé; no celular continua visível na linha do menu.
- Página inicial da Central: campo de busca em destaque, atalhos (Primeiros passos, Tutoriais, FAQ, Tours), categorias em cartões, artigos mais vistos.
- Artigo: sumário lateral, conteúdo, "Abrir esta tela", "Iniciar tour", artigos relacionados, "Este artigo ajudou?", data e autor da última atualização; para admin, botão Editar.
- Busca: resultados com trecho destacado, categoria e perfil; sem resultado, sugestões.
- Ajuda contextual: ícone "?" ao lado do título de cada página; painel lateral deslizante com o artigo da tela, botões "Ver na Central" e "Iniciar tour"; fecha com Esc.
- Assistente: botão flutuante no canto inferior direito do painel; janela de conversa com resposta, artigos citados e "Ir para a tela".
- Identidade visual: mesmas variáveis de cor da marca, tipografia e componentes (`panel`, `btn`, `table`) já usados pelo painel.

## 6. Manutenção e atualização

- Cada funcionalidade nova chega com seu artigo em `content/ajuda/` e sua `screen_key` registrada na rota; o teste de cobertura impede tela sem artigo.
- Artigos editados no painel têm versão, autor e data; "Restaurar de fábrica" quando o original mudar.
- Relatório de cobertura e feedback negativo apontam o que revisar; perguntas sem resposta do assistente viram sugestões de artigo.
- Convenção de escrita nos artigos: Finalidade → Como usar → Passo a passo → Exemplos → Restrições → Veja também.
- docs/05 (manual em Markdown no repositório) passa a ser gerado a partir dos artigos de fábrica, para não manter dois textos.

## 7. Dependências e impactos

- **Nova dependência:** `marked` (Markdown → HTML; HTML bruto é escapado, só tags de texto, listas, tabelas, links, imagens e embeds permitidos). Nenhuma outra. Assistente com IA é opcional e usa `fetch` nativo, sem SDK.
- **Banco:** 5 tabelas novas, criadas automaticamente na inicialização (sem migração manual). Imagens em `help_assets` limitadas a 400 KB; recomenda-se usar capturas leves.
- **Serverless:** conteúdo e imagens no banco, nunca no disco; o índice de busca é reconstruído na primeira requisição de cada instância (corpus pequeno, custo desprezível).
- **Rotas:** tudo sob `/admin/ajuda/*`; as rotas atuais não mudam. `screen_key` entra como uma linha por rota (`res.locals.helpKey`).
- **Views:** cabeçalho ganha o ícone contextual e o item do menu; rodapé ganha o link; demais telas não mudam.
- **Testes:** novos casos para Wiki (CRUD, permissões, busca, contextual, cobertura, assistente sem IA); suite atual permanece.
- **Risco:** editor Markdown com imagens aumenta o tamanho de página do banco; mitigado pelo limite por arquivo e pelo cache de HTML. Sem impacto na landing pública.

## 8. Ordem de implementação

1. Auditoria (este documento) e registro de `screen_key` nas rotas.
2. Estrutura da Wiki: tabelas, `help.js`, importação de fábrica, páginas de leitura, categorias e busca, migração do conteúdo atual para artigos.
3. Item permanente "Central de Ajuda" no menu e no rodapé; remoção da página estática.
4. Ajuda contextual (ícone e painel lateral) em todas as telas.
5. Gerenciamento: editor, imagens, versões, cobertura, feedback.
6. Tours guiados.
7. Assistente virtual (modo Wiki; modo IA opcional).
8. Testes, docs/05 gerado, publicação.
