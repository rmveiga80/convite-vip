# Manual do painel

> Gerado automaticamente a partir dos artigos da Central de Ajuda (`content/ajuda/`). Edite os artigos, não este arquivo. Dentro do painel, o mesmo conteúdo está em **Central de Ajuda**, com busca, ajuda contextual, tours guiados e assistente.

## Sumário

- **Apresentação**: [O que é o sistema](#o-que-e-o-sistema) · [Como funciona, do convite ao evento](#como-funciona) · [Perfis de acesso e empresa ativa](#perfis-e-empresa-ativa)
- **Primeiros passos**: [Primeiro acesso (configuração inicial)](#primeiro-acesso) · [Entrar e escolher a empresa](#entrar-e-escolher-empresa) · [Escolher a empresa ativa](#escolher-empresa) · [Conheça o painel (tour guiado)](#tour-do-painel) · [Checklist da primeira campanha](#checklist-primeira-campanha)
- **Módulos e telas**: [Painel (indicadores e filtros)](#painel) · [Campanhas (lista)](#campanhas-lista) · [Campanha (formulário)](#campanha-formulario) · [Lotes (lista)](#lotes-lista) · [Gerar lote](#gerar-lote) · [Página do lote](#pagina-do-lote) · [Convites (lista)](#convites-lista) · [Convite (detalhe)](#convite-detalhe) · [Convidados](#convidados) · [Exportar CSV](#exportar-csv) · [Usuários](#usuarios) · [Empresas](#empresas) · [Marca](#marca) · [Auditoria e backup](#auditoria-e-backup) · [Landing pública (o que o convidado vê)](#landing-publica) · [Central de Ajuda (como usar)](#central-de-ajuda)
- **Tutoriais passo a passo**: [Criar uma campanha](#tutorial-criar-campanha) · [Gerar um lote a partir do Excel](#tutorial-gerar-lote-excel) · [Enviar o convite pelo WhatsApp e marcar como enviado](#tutorial-enviar-whatsapp) · [Reemitir um código perdido](#tutorial-reemitir-codigo) · [Cancelar um convite](#tutorial-cancelar-convite) · [Encerrar os resgates de uma campanha](#tutorial-encerrar-resgates) · [Atender um pedido de exclusão de dados (LGPD)](#tutorial-lgpd-eliminar-dados) · [Configurar a marca](#tutorial-configurar-marca) · [Preencher Marca ou campanha com a IA](#tutorial-quiz-ia) · [Criar usuário e empresa](#tutorial-usuario-e-empresa)
- **Fluxos e boas práticas**: [Ciclo completo de um evento](#ciclo-de-um-evento) · [Organizar por responsável comercial](#responsavel-comercial) · [Quando divulgar data, horário e local](#quando-divulgar-data-e-local) · [Segurança dos códigos e boas práticas](#seguranca-dos-codigos)
- **Perguntas frequentes**: [Perguntas frequentes](#perguntas-frequentes)
- **Problemas e mensagens**: [Mensagens e validações do painel](#mensagens-do-painel) · [Mensagens da landing (o que o convidado vê)](#mensagens-da-landing) · [Erro interno, bloqueios e indisponibilidade](#erro-interno-e-bloqueios)
- **Glossário**: [Glossário](#glossario)
- **Referência técnica** (admin): [Referência técnica (TI)](#referencia-tecnica)

## Apresentação

O que é o sistema, como funciona e quem usa.

<a id="o-que-e-o-sistema"></a>

### O que é o sistema

*Plataforma de convites VIP com código individual, resgate pelo convidado e acompanhamento no painel.*

O **Convite VIP** é a plataforma que a a empresa usa para presentear clientes e parceiros com convites para experiências especiais (uma feijoada, um jantar, uma festa).

Cada convidado recebe, pelo WhatsApp, uma arte personalizada com o nome dele, um **código individual** no formato `HC-XXXX-XXXX` e um QR Code. Ao abrir a landing page e digitar o código, a pessoa confirma a presença, aceita a política de privacidade e informa seus dados. O código é de uso único.

A equipe acompanha tudo no painel: quantos convites foram gerados, enviados e resgatados, quem confirmou, quem enviou cada convite e a conversão.

##### O que o sistema faz

- Organiza **campanhas** (cada evento ou experiência) com textos, identidade visual e regras de resgate.
- Gera **lotes** de códigos, com ou sem destinatário definido, a partir de uma lista colada do Excel.
- Produz a **arte do convite** (imagem 1080 × 1350, formato 4:5) pronta para o WhatsApp, com QR Code que leva direto à landing.
- Registra o **resgate** do convidado com consentimento LGPD, sem revelar data e local enquanto a campanha não autorizar.
- Permite **cancelar** e **reemitir** códigos, com histórico e motivo.
- Mostra indicadores no **Painel** e exporta tudo em **CSV**.
- Atende **várias empresas** no mesmo painel, cada uma com a própria marca.

##### O que o sistema não faz

- Não envia mensagens de WhatsApp automaticamente: a equipe envia a arte pelo aparelho ou ferramenta de sua preferência e marca o convite como enviado.
- Não controla a entrada no evento: a lista de confirmados pode ser exportada em CSV para a portaria.
- Não armazena o código em claro no banco: ele fica cifrado e só é exibido no painel a quem tem permissão.

Veja também: [Como funciona](#como-funciona) e [Perfis e empresa ativa](#perfis-e-empresa-ativa).

<a id="como-funciona"></a>

### Como funciona, do convite ao evento

*O ciclo campanha → lote → convite → resgate → acompanhamento.*

O sistema segue sempre o mesmo ciclo, em cinco etapas.

1. **Campanha.** Crie a campanha do evento em **Campanhas → Nova campanha**: nome, textos que o convidado verá, convites por código (normalmente 2: convidado + acompanhante), prazo de resgate e status. Deixe em *Rascunho* enquanto prepara; só campanhas *Ativas* aceitam resgates.
2. **Lote.** Em **Lotes → Gerar lote**, escolha a campanha e cole a lista de destinatários (uma linha por convite) ou informe só a quantidade. Cada linha vira um código `HC-XXXX-XXXX`.
3. **Convite.** Em **Convites**, abra o código e clique em **Baixar PNG**: a arte sai personalizada com nome, código e QR Code. Envie pelo WhatsApp e clique em **Marcar enviado**.
4. **Resgate.** O convidado abre o QR Code ou o endereço impresso, digita o código, aceita a política de privacidade e informa nome, e-mail, telefone e acompanhante. O código passa a *Resgatado* e não pode ser reutilizado.
5. **Acompanhamento.** O **Painel** mostra gerados, enviados, resgatados, confirmados e conversão, por campanha, lote, responsável comercial e período. **Convidados** lista quem confirmou; **Exportar CSV** gera a lista para a portaria.

##### Regras que valem em todo o ciclo

- A landing **nunca mostra data, horário ou local** enquanto a campanha não tiver a opção *Divulgar* marcada.
- Um código perdido é **reemitido** (o antigo deixa de valer); um convite indevido é **cancelado**. Nos dois casos o histórico é preservado.
- Tudo o que a equipe faz fica registrado na **Auditoria**.

Veja também: [Checklist da primeira campanha](#checklist-primeira-campanha).

<a id="perfis-e-empresa-ativa"></a>

### Perfis de acesso e empresa ativa

*O que cada perfil pode fazer e como funciona o painel com várias empresas.*

##### Perfis

| Perfil | Pode |
|---|---|
| **admin** | Tudo, em qualquer empresa: usuários, empresas, marca, auditoria, backup, eliminação de dados (LGPD) e gerenciamento da Central de Ajuda. |
| **operador** | Na sua empresa: campanhas, lotes, convites (gerar, enviar, editar, cancelar, reemitir), arte e exportação. |
| **leitura** | Na sua empresa: consultar painel e listas e exportar CSV, sem ver códigos completos nem executar ações. |

Cada pessoa da equipe deve ter o próprio usuário. Senhas não devem ser compartilhadas.

##### Empresa ativa

O painel atende várias empresas. Cada uma tem marca, campanhas, lotes, convites, convidados e usuários próprios.

- O **administrador** é global. Ao entrar, escolhe com qual empresa vai trabalhar (se houver só uma, entra direto) e pode trocar a qualquer momento no **seletor do cabeçalho**. Tudo o que ele vê e cria pertence à empresa ativa.
- **Operador** e **leitura** pertencem a uma empresa fixa, definida no cadastro do usuário, e só veem os dados dela. O nome da empresa aparece no cabeçalho, sem seletor.

A empresa marcada como **padrão** (em Empresas) é a que responde no endereço raiz do site. Cada campanha tem também o endereço próprio `/c/<identificador>`, que não depende da empresa padrão.

Veja também: [Usuários](#usuarios) e [Empresas](#empresas).

## Primeiros passos

Primeiro acesso, entrada no painel e a primeira campanha.

<a id="primeiro-acesso"></a>

### Primeiro acesso (configuração inicial)

*A tela /admin/setup cria a primeira empresa e o primeiro administrador.*

Se o painel abrir em `/admin/setup`, é o primeiro acesso: ainda não existe nenhum usuário.

##### Como usar

1. Informe o **token de configuração** (`SETUP_TOKEN`), definido pela TI nas variáveis de ambiente da hospedagem.
2. Informe o **nome da empresa** (a primeira empresa do painel; outras podem ser criadas depois).
3. Informe seu **nome**, **e-mail** e uma **senha** forte (a tela indica os requisitos).
4. Clique em **Criar administrador**.

A página se desativa depois do primeiro administrador criado. Os próximos usuários são criados em **Usuários**.

##### Restrições

- Sem o token correto a página recusa o cadastro; tentativas repetidas são bloqueadas por alguns minutos.
- Guarde a senha: ela só pode ser redefinida por outro administrador.

Veja também: [Entrar e escolher a empresa](#entrar-e-escolher-empresa).

<a id="entrar-e-escolher-empresa"></a>

### Entrar e escolher a empresa

*Login, escolha da empresa ativa e troca pelo cabeçalho.*

##### Entrar

1. Abra `/admin` e informe **e-mail** e **senha**.
2. Tentativas erradas repetidas bloqueiam o acesso por alguns minutos.
3. Esqueceu a senha? Peça a um administrador para redefini-la em **Usuários → Nova senha**.

##### Escolher a empresa

- Se você é **administrador** e há mais de uma empresa cadastrada, a tela **Escolher empresa** aparece logo após o login. Marque a empresa e clique em **Continuar**, ou informe o nome de uma **empresa nova** para criá-la na hora.
- Para trocar de empresa depois, use o **seletor no cabeçalho** (ao lado do seu nome).
- **Operadores** e perfis de **leitura** entram direto na empresa deles.

##### Sair

Clique em **Sair** no cabeçalho. A sessão expira sozinha depois de 8 horas.

Veja também: [Perfis de acesso e empresa ativa](#perfis-e-empresa-ativa).

<a id="escolher-empresa"></a>

### Escolher a empresa ativa

*A tela que aparece ao administrador quando há mais de uma empresa cadastrada.*

**Finalidade.** Definir com qual empresa o administrador vai trabalhar nesta sessão. Aparece logo após o login quando há mais de uma empresa cadastrada, ou quando se clica no seletor do cabeçalho.

##### Como usar

1. Marque a empresa desejada e clique em **Continuar**.
2. Para criar uma empresa na hora, escreva o nome em **Nome da nova empresa** e clique em **Continuar**: a empresa nasce com a marca padrão e já fica ativa.
3. Depois de entrar, o nome da empresa aparece no cabeçalho; o seletor permite trocar sem sair.

##### Restrições

- Só administradores escolhem empresa; operadores e perfis de leitura entram direto na empresa deles.
- Empresas desativadas (em Empresas) não aparecem na lista.
- Tudo o que você cria (campanhas, lotes, convites) pertence à empresa ativa no momento.

Veja também: [Empresas](#empresas) e [Perfis de acesso e empresa ativa](#perfis-e-empresa-ativa).

<a id="tour-do-painel"></a>

### Conheça o painel (tour guiado)

*Um passeio pelos elementos principais: menu, empresa ativa, indicadores e filtros.*

Este artigo acompanha o **tour guiado** do painel. Clique em **Iniciar tour** para ver as orientações sobre a própria interface; você pode avançar, voltar, interromper e refazer quando quiser.

##### O que o tour mostra

1. **Menu principal**: Painel, Campanhas, Lotes, Convites, Convidados e, para administradores, Usuários, Empresas, Marca e Auditoria. A **Central de Ajuda** é o último item e está em todas as páginas.
2. **Empresa ativa e usuário**: a empresa com a qual você está trabalhando, seu nome, seu perfil e o botão Sair.
3. **Indicadores** do Painel: gerados, enviados, resgatados, convidados confirmados, disponíveis e conversão.
4. **Ações rápidas**: Gerar convites e Exportar CSV.
5. **Ajuda contextual**: o ícone "?" ao lado do título de cada tela abre a explicação daquela tela.

Depois do tour, siga o [Checklist da primeira campanha](#checklist-primeira-campanha).

<a id="checklist-primeira-campanha"></a>

### Checklist da primeira campanha

*Da configuração da marca ao primeiro convite enviado, na ordem certa.*

Siga esta ordem na primeira vez. Cada item aponta para o tutorial correspondente.

1. **Marca** (administrador): nome, logotipo para fundo escuro, cores e textos padrão em **Marca**. É o que o convidado vê. → [Configurar a marca](#tutorial-configurar-marca)
2. **Usuários** (administrador): um usuário por pessoa da equipe, com o perfil certo. → [Criar usuário e empresa](#tutorial-usuario-e-empresa)
3. **Campanha**: crie em *Rascunho*, revise os textos e deixe *Ativa* quando estiver pronta para receber resgates. → [Criar uma campanha](#tutorial-criar-campanha)
4. **Lote**: cole a lista de destinatários do Excel. → [Gerar um lote a partir do Excel](#tutorial-gerar-lote-excel)
5. **Teste**: baixe o PNG de um convite, abra o QR Code no celular e faça um resgate de teste com seus próprios dados. Depois cancele esse convite com o motivo "teste".
6. **Envio**: envie as artes pelo WhatsApp e marque cada convite como enviado. → [Enviar pelo WhatsApp](#tutorial-enviar-whatsapp)
7. **Acompanhe** no Painel e em Convidados. → [Painel](#painel)

Antes de divulgar data e local aos convidados, confirme-os e só então marque **Divulgar** na campanha.

## Módulos e telas

Cada tela do painel: campos, botões, filtros e restrições.

<a id="painel"></a>

### Painel (indicadores e filtros)

*O que cada número do Painel mede e como filtrar por campanha, lote, status, empresa, responsável e período.*

**Finalidade.** Visão geral da empresa ativa: quantos convites existem, quantos foram enviados e resgatados, e como está a conversão.

##### Indicadores

- **Convites gerados**: códigos criados, sem contar cancelados e reemitidos.
- **Enviados**: códigos marcados como enviados ao destinatário.
- **Resgatados**: códigos já confirmados pelo convidado na landing.
- **Convidados confirmados**: pessoas confirmadas, somando convidado principal e acompanhantes informados.
- **Disponíveis**: códigos ainda não resgatados (status *Disponível* ou *Enviado*).
- **Conversão envio → resgate**: resgatados ÷ enviados, em porcentagem.

##### Filtros

**Campanha**, **Lote**, **Status**, **Empresa** (do destinatário), **Responsável** (comercial) e período **De / Até** (data de criação do convite). Os seletores aplicam o filtro ao mudar; as datas, ao sair do campo. Os mesmos filtros valem para o botão **Exportar CSV**.

##### Blocos

- **Resgates por dia**: evolução das confirmações no período.
- **Por responsável comercial**: gerados, enviados, resgatados e conversão de cada responsável. Útil para cobrar envios.
- **Por empresa**: gerados e resgatados por empresa do destinatário.
- **Últimos resgates**: as confirmações mais recentes, com convidado, empresa e quando.

##### Botões

- **Gerar convites**: abre Lotes → Gerar lote.
- **Exportar CSV**: baixa a lista de convites com os filtros atuais, para abrir no Excel.

##### Restrições

Perfis de leitura veem os mesmos números, mas sem códigos completos na exportação.

Veja também: [Convites](#convites-lista), [Exportar CSV](#exportar-csv).

<a id="campanhas-lista"></a>

### Campanhas (lista)

*A lista de campanhas da empresa ativa, com totais e status.*

**Finalidade.** Ver todas as campanhas da empresa ativa e abrir cada uma para editar.

##### Colunas

- **Campanha** e identificador (endereço `/c/<identificador>`).
- **Status**: Rascunho, Ativa, Encerrada ou Arquivada.
- **Códigos** gerados e **resgatados**.
- **Padrão**: a campanha que responde no endereço raiz do site para esta empresa.

##### Botões

- **Nova campanha**: abre o formulário (perfis operador e admin).
- Clique no nome para abrir a campanha.

Veja também: [Campanha (formulário)](#campanha-formulario).

<a id="campanha-formulario"></a>

### Campanha (formulário)

*Cada campo da campanha, os quatro status, campanha padrão, arte matriz e preenchimento com IA.*

**Finalidade.** Criar ou editar a campanha de um evento: textos que o convidado verá, regras de resgate e dados do evento.

##### Campos

- **Nome** (obrigatório, mínimo 3 caracteres): nome interno.
- **Identificador (URL)**: endereço próprio da campanha, `/c/<identificador>`, impresso nos convites e no QR Code. Em branco, é gerado a partir do nome. Só letras minúsculas, números e hífens; não pode repetir o de outra campanha.
- **Status**: **Rascunho** (em preparação), **Ativa** (a única que aceita resgates), **Encerrada** (resgates bloqueados, dados mantidos), **Arquivada** (some da landing).
- **Descrição interna**: não aparece ao convidado.
- **Título na landing e no convite**: frase principal. Em branco usa o título padrão da marca.
- **Mensagem principal**: texto da landing e do convite. Em branco usa a mensagem padrão da marca.
- **Frase do presente**: texto ao lado do selo com o número de convites, na arte.
- **Identidade visual**: ícone decorativo do convite: carioca, carnaval, noite ou jantar.
- **Imagem de capa**: caminho em `/img/capas/...` (arquivo colocado no servidor pela TI) ou URL `https`. Entra no fundo da landing e do convite.
- **Convites por código**: de 1 a 20. Quantas pessoas cada código dá direito (2 = convidado + acompanhante). Pode ser ajustado por convite antes do resgate.
- **Quantidade total de convites (meta)**: apenas referência.
- **Prazo de resgate**: data e hora depois das quais o código não é mais aceito.
- **Dados do evento** (data, horário, local): opcionais. Só aparecem ao convidado, na página de confirmação, se **Divulgar** estiver marcado.
- **Campanha padrão da página inicial** (só ao editar): a campanha que responde no endereço raiz do site para esta empresa.

##### Botões

- **Criar campanha** / **Salvar alterações**.
- **Gerar convites** (campanha salva): abre a criação de um lote já com esta campanha.
- **Arte matriz (HTML)** e **Arte matriz (PNG)**: o convite sem nome e sem código, para adaptações manuais em ferramentas de design.
- **Gerar JSON para a IA** e **Importar respostas**: preenchimento com ajuda de uma IA. Veja [Preencher Marca ou campanha com a IA](#tutorial-quiz-ia).

##### Indicadores e lotes

Na campanha salva, o topo mostra gerados, enviados, resgatados, convidados e conversão da própria campanha, e o fim da página lista os lotes dela.

##### Restrições

- Perfil de leitura só consulta.
- Mudar o identificador depois de enviar convites quebra os links já impressos. Evite.
- Mudar *Convites por código* não altera códigos já gerados; ajuste-os no detalhe do convite.

Veja também: [Criar uma campanha](#tutorial-criar-campanha).

<a id="lotes-lista"></a>

### Lotes (lista)

*Os lotes de códigos gerados, por campanha.*

**Finalidade.** Ver os lotes de códigos da empresa ativa e abrir cada um.

##### Colunas

Lote, campanha, quantidade de códigos, resgatados, quem criou e quando.

##### Botões

- **Gerar lote**: abre o formulário (operador e admin).
- Clique no nome do lote para ver os códigos.

Veja também: [Gerar lote](#gerar-lote) e [Página do lote](#pagina-do-lote).

<a id="gerar-lote"></a>

### Gerar lote

*Como gerar códigos com ou sem destinatário, inclusive colando a lista do Excel.*

**Finalidade.** Criar um conjunto de códigos para uma campanha.

##### Campos

- **Campanha**: dona dos códigos. Um código só vale na landing da própria campanha.
- **Nome do lote**: ex.: "Clientes Rio – 1ª onda".
- **Quantidade** (1 a 5000): gera códigos **sem destinatário** (reserva técnica). Ignorada se houver lista de destinatários.
- **Convites por código**: herdado da campanha; pode ser alterado para este lote.
- **Descrição / observações**: anotação interna.
- **Destinatários (opcional)**: uma linha por convite, no formato `Nome; Empresa; Responsável comercial; Observações`. Pode colar direto do Excel (as colunas viram `;` ou tabulações). Só o nome é obrigatório.

##### Como usar

1. Escolha a campanha e dê um nome ao lote.
2. Cole a lista de destinatários **ou** informe a quantidade.
3. Clique em **Gerar lote**. Os códigos aparecem na página do lote.

##### Restrições

- Perfil de leitura não gera lotes.
- Um lote não pode ser apagado; códigos indevidos são cancelados individualmente.

Veja também: [Gerar um lote a partir do Excel](#tutorial-gerar-lote-excel).

<a id="pagina-do-lote"></a>

### Página do lote

*Os códigos do lote, o CSV para distribuição e a marcação de envio.*

**Finalidade.** Ver os códigos de um lote, baixar a lista para distribuição e marcar envios.

##### Conteúdo

Tabela com código, destinatário, empresa, responsável, status e ações.

##### Botões

- **Baixar códigos (CSV)**: código, destinatário e link de resgate de cada convite (perfis operador e admin).
- **Ver na lista de convites**: abre Convites já filtrado por este lote.
- **Marcar enviado** (por linha): registra a data de envio e muda o status para *Enviado*.
- Clique no código para abrir o detalhe do convite.

Veja também: [Convite (detalhe)](#convite-detalhe).

<a id="convites-lista"></a>

### Convites (lista)

*Todos os códigos da empresa ativa, com busca, filtros e os cinco status.*

**Finalidade.** Localizar qualquer convite e acompanhar seu status.

##### Busca e filtros

Campo de busca por **nome do destinatário, empresa, código ou e-mail do convidado**, mais os filtros de campanha, lote, status, empresa, responsável e período.

##### Status de um convite

- **Disponível**: gerado, ainda não enviado.
- **Enviado**: marcado como enviado ao destinatário (com data).
- **Resgatado**: confirmado pelo convidado; não pode ser usado de novo.
- **Cancelado**: inativado com motivo; não aceita resgate.
- **Reemitido**: substituído por um código novo; o antigo deixa de valer.

##### Colunas e ações

Código, destinatário, empresa, responsável, lote, status, data de envio e convidado (quando resgatado). **Marcar enviado** aparece nas linhas ainda não enviadas. Clique no código para o detalhe.

##### Botões

- **Gerar convites**: abre a criação de lote.
- **Exportar CSV**: lista com os filtros atuais.

##### Restrições

Perfis de leitura veem o código parcialmente oculto e não executam ações.

Veja também: [Convite (detalhe)](#convite-detalhe).

<a id="convite-detalhe"></a>

### Convite (detalhe)

*Arte, dados do destinatário, convidado, reemissão, cancelamento e histórico de um código.*

**Finalidade.** Tudo sobre um código: gerar a arte, registrar o envio, ver quem resgatou, reemitir ou cancelar.

##### Botões do topo

- **Ver arte**: abre o convite personalizado no navegador.
- **Baixar PNG**: imagem 1080 × 1350 (4:5) pronta para o WhatsApp, com nome, código e QR Code.
- **Lote**: volta ao lote de origem.

##### Dados do destinatário

Destinatário, empresa, responsável comercial, data de envio, convites por código e observações internas. Clique em **Salvar** depois de editar. **Marcar enviado** registra a data de envio agora.

##### Convidado

Quando o código foi resgatado: nome, e-mail, telefone (abre o WhatsApp), acompanhante, data e hora, IP e versão da política de privacidade aceita.

##### Operações

- **Reemitir código**: informe o motivo. O código atual passa a *Reemitido* e um **novo código** é criado com os mesmos dados de destinatário e o histórico ligado. Gere a arte nova e envie.
- **Cancelar convite**: informe o motivo. O código passa a *Cancelado* definitivamente.

##### Histórico

Linha a linha: quando, quem, ação e detalhes (criação, envio, edição, resgate, reemissão, cancelamento, visualização da arte).

##### Restrições

- Perfis de leitura veem o código parcialmente oculto e não editam nem reemitem.
- Códigos *Resgatados* não podem ser reemitidos nem cancelados. Se o resgate foi indevido, um administrador elimina os dados do convidado em Convidados (o código continua contado como resgatado) e a equipe gera um código novo em um lote.
- *Convites por código* só pode ser alterado antes do resgate.

Veja também: [Reemitir um código perdido](#tutorial-reemitir-codigo), [Cancelar um convite](#tutorial-cancelar-convite).

<a id="convidados"></a>

### Convidados

*Quem já confirmou, com contato, acompanhante e a eliminação de dados por LGPD.*

**Finalidade.** Lista das pessoas que confirmaram presença.

##### Colunas

Convidado, acompanhante, contato (e-mail e telefone; o telefone abre o WhatsApp), empresa / responsável comercial do destinatário, campanha e data da confirmação.

##### Filtros

Os mesmos do Painel (campanha, lote, empresa, responsável, período).

##### Botões

- **Exportar CSV**: lista dos confirmados, por exemplo para a portaria.
- **Eliminar dados** (administradores): atende a um pedido de exclusão do titular (LGPD). Nome, e-mail, telefone e acompanhante são apagados de forma irreversível; o convite continua contado como *Resgatado*, sem dados pessoais.

Veja também: [Atender um pedido LGPD](#tutorial-lgpd-eliminar-dados).

<a id="exportar-csv"></a>

### Exportar CSV

*Onde exportar, o que vai no arquivo e como abrir no Excel.*

**Onde.** No Painel, em Convites, em Convidados e em cada lote (Baixar códigos).

**O que vai.** A lista da tela com os **filtros atuais**. Em Convites e no Painel: código, destinatário, empresa, responsável, lote, campanha, status, datas e convidado. Em Convidados: convidado, acompanhante, contato, empresa, campanha e data. No lote: código, destinatário e link de resgate.

**Formato.** Separador ponto-e-vírgula e codificação com BOM, para abrir direto no Excel em português com acentos corretos.

**Restrições.** O CSV de códigos do lote (com link de resgate) só está disponível para perfis operador e admin. Toda exportação fica registrada na Auditoria.

<a id="usuarios"></a>

### Usuários (admin)

*Criar, editar, redefinir senha e desativar usuários; vincular operadores a uma empresa.*

**Finalidade.** Gerenciar quem acessa o painel. Disponível para administradores.

##### Equipe

Tabela com nome, e-mail, perfil, empresa, ativo e último acesso. Por linha:

- **Editar**: altera nome e e-mail.
- **Perfil** (seletor): admin, operador ou leitura. Ao virar operador/leitura, o usuário precisa de uma empresa.
- **Nova senha → Redefinir**: define uma senha nova (mínimo 10 caracteres, com letras e números).
- **Desativar / Ativar**: bloqueia ou libera o acesso sem apagar o histórico.

Você não pode alterar o próprio perfil nem se desativar.

##### Novo usuário

Nome, e-mail, senha inicial e perfil. Para **operador** e **leitura**, escolha a **empresa**: uma já cadastrada ou **Empresa nova** (criada na hora com o nome informado). Administradores são globais e não têm empresa fixa.

##### Restrições

E-mails são únicos. Senhas fracas são recusadas. Todas as ações ficam na Auditoria.

Veja também: [Perfis de acesso e empresa ativa](#perfis-e-empresa-ativa).

<a id="empresas"></a>

### Empresas (admin)

*Cadastrar empresas, trocar a empresa ativa, definir a padrão e ativar ou desativar.*

**Finalidade.** Gerenciar as empresas atendidas pelo painel. Disponível para administradores.

##### Cadastradas

Tabela com empresa, campanhas, usuários e status. Por linha:

- **Trabalhar nela**: troca a empresa ativa (o mesmo que o seletor do cabeçalho).
- **Tornar padrão**: define a empresa que responde no endereço raiz do site.
- **Nome → Salvar**: renomeia.
- **Desativar / Ativar**: empresa inativa some dos seletores e do site; os dados ficam guardados.

##### Nova empresa

Informe o nome e clique em **Criar empresa**. A empresa nasce com a marca padrão; ajuste em **Marca** depois de trocar para ela.

##### Restrições

Cada campanha tem endereço próprio `/c/<identificador>`, que não depende da empresa padrão.

<a id="marca"></a>

### Marca (admin)

*Nome, logotipo, cores, textos padrão, kit de fontes e preenchimento com IA da empresa ativa.*

**Finalidade.** Definir a identidade que o convidado vê (landing, convite, política de privacidade) e que o painel usa. Cada empresa tem a sua. Disponível para administradores.

##### Identidade

- **Nome da marca**: como aparece para o convidado e nos textos com `a empresa`.
- **Nome do produto / painel**: título do painel administrativo.
- **Razão social** e **Canal do encarregado de dados (LGPD)**: entram na política de privacidade.
- **Texto do rodapé**: opcional.

##### Logotipo

PNG, SVG, JPEG ou WebP, até 400 KB, na versão para **fundo escuro**. Sem logotipo, o nome é exibido em texto. **Remover** volta ao nome.

##### Cores

Fundo escuro, cor principal e sua variação clara, destaque e sua variação clara, texto sobre escuro. O destaque é usado em botões, filetes e QR Code. Mantenha contraste mínimo de 4,5:1 entre texto e fundos; a amostra abaixo dos campos mostra a paleta.

##### Textos padrão

Título, mensagem principal e frase do presente usados quando a campanha não define os seus. `a empresa` é substituído pelo nome.

##### Kit Adobe Fonts

Opcional. Identificador do kit para a tipografia do convite; vazio usa as fontes do sistema.

##### Botões

- **Salvar marca**.
- **Gerar JSON para a IA** e **Importar respostas**: veja [Preencher Marca ou campanha com a IA](#tutorial-quiz-ia).
- **Ver landing page**: abre a landing da campanha da empresa ativa (ou uma prévia da marca, se ainda não houver campanha).

##### Restrições

A importação de JSON não envia logotipo; use o campo de arquivo. Alterações entram em vigor imediatamente para novos acessos.

<a id="auditoria-e-backup"></a>

### Auditoria e backup (admin)

*O registro de quem fez o quê e a cópia completa dos dados.*

**Finalidade.** Rastrear as ações da equipe e guardar uma cópia dos dados. Disponível para administradores.

##### Auditoria

Registro de login, visualização de código, envio, cancelamento, reemissão, exportação, alterações de campanha, marca, usuários, empresas e Central de Ajuda, além de resgates e bloqueios na landing. Colunas: número, quando, ator, ação, entidade, IP e detalhes. Filtre por **Ação contém** (ex.: `cancel`, `export`, `login`).

##### Backup

**Baixar backup do banco** gera uma cópia completa (em produção, um arquivo JSON com todas as tabelas). Guarde-o em local seguro: contém dados pessoais de convidados. A restauração é feita pela TI conforme a documentação técnica.

<a id="landing-publica"></a>

### Landing pública (o que o convidado vê)

*As telas de resgate, cadastro, consentimento e confirmação, e as mensagens de erro.*

O convidado chega pelo QR Code ou pelo endereço impresso na arte (`/c/<identificador>` da campanha).

##### Etapa 1: código

Campo para digitar o código `HC-XXXX-XXXX` (aceita minúsculas e sem hífens). Mensagens possíveis: código não reconhecido, já resgatado, não disponível (cancelado), resgates encerrados, prazo encerrado, muitas tentativas.

##### Etapa 2: cadastro

Nome completo, e-mail, telefone e nome do acompanhante (quando o código dá direito a mais de uma pessoa). Caixa de **consentimento** com link para a política de privacidade, obrigatória. A etapa tem tempo limitado; expirado, o convidado volta ao código.

##### Etapa 3: confirmação

Mensagem de confirmação com o título da campanha. **Data, horário e local só aparecem se a campanha tiver "Divulgar" marcado.**

##### Política de privacidade

Página `/privacidade` com a razão social e o canal do encarregado definidos em Marca.

##### Restrições e proteções

- Cada código é de uso único, mesmo com cliques simultâneos.
- Tentativas repetidas de adivinhar códigos são bloqueadas temporariamente.
- A landing usa a marca da empresa dona da campanha.

Veja também: [Mensagens da landing](#mensagens-da-landing).

<a id="central-de-ajuda"></a>

### Central de Ajuda (como usar)

*Busca, artigos, ajuda contextual, tours guiados e assistente.*

**Finalidade.** Documentação viva do sistema, disponível em todas as páginas pelo item **Central de Ajuda** do menu.

- **Busca**: digite palavras-chave (ex.: "reemitir", "conversão", "logo"). A busca cobre título, resumo, palavras-chave e texto de todos os artigos que o seu perfil pode ver, e entende sinônimos comuns (cupom → código, cliente → convidado).
- **Categorias**: apresentação, primeiros passos, módulos, tutoriais, fluxos, FAQ, problemas, glossário e referência técnica.
- **Ajuda contextual**: o ícone **?** ao lado do título de cada tela abre, sem sair da tela, o artigo daquela funcionalidade.
- **Tours guiados**: artigos com **Iniciar tour** mostram orientações sobre a própria interface. Avance, volte, pule ou refaça quando quiser.
- **Assistente**: faça uma pergunta em linguagem natural; a resposta vem da própria documentação, com o artigo citado e, quando possível, o botão para ir à tela.
- **Este artigo ajudou?**: sua resposta orienta a revisão dos textos.

Administradores podem **editar, criar e organizar** os artigos em **Gerenciar**, sem mexer em código, com imagens, histórico de versões e relatório de cobertura.

## Tutoriais passo a passo

Tarefas do dia a dia, do início ao fim.

<a id="tutorial-criar-campanha"></a>

### Criar uma campanha

*Do rascunho à campanha ativa, com os textos revisados.*

**Quem pode:** operador e admin. **Onde:** Campanhas → Nova campanha.

1. Preencha o **Nome** (ex.: "Feijoada de Confraternização 2027").
2. Deixe o **Identificador** em branco para gerá-lo a partir do nome, ou escreva um curto (ex.: `feijoada`). Ele vai nos convites: `/c/feijoada`.
3. Mantenha o **Status** em *Rascunho*.
4. Escreva o **Título**, a **Mensagem principal** e a **Frase do presente**, ou deixe em branco para usar os textos padrão da marca. Não cite data nem local.
5. Escolha a **Identidade visual** e, se houver, a **Imagem de capa**.
6. Confirme **Convites por código** (2 para convidado + acompanhante) e, se quiser, a **meta** e o **Prazo de resgate**.
7. Preencha **Data, horário e local** só se já souber; deixe **Divulgar** desmarcado até a confirmação oficial.
8. Clique em **Criar campanha**.
9. Abra **Arte matriz (HTML)** para conferir os textos na arte.
10. Quando estiver tudo certo, edite a campanha, mude o **Status** para *Ativa* e salve. A partir daí os códigos dela aceitam resgate.

**Exemplo:** campanha "Jantar de Fim de Ano", identificador `jantar`, 2 convites por código, prazo de resgate 30/11 às 23:59, dados do evento preenchidos mas sem Divulgar.

**Dica:** prefira preencher com a IA pelo botão **Gerar JSON para a IA**. Veja [Preencher Marca ou campanha com a IA](#tutorial-quiz-ia).

Veja também: [Campanha (formulário)](#campanha-formulario).

<a id="tutorial-gerar-lote-excel"></a>

### Gerar um lote a partir do Excel

*Colar a lista de destinatários e obter um código por linha.*

**Quem pode:** operador e admin. **Onde:** Lotes → Gerar lote.

1. No Excel, monte quatro colunas na ordem **Nome | Empresa | Responsável comercial | Observações** (só o nome é obrigatório).
2. Selecione as linhas (sem o cabeçalho), copie e cole no campo **Destinatários**. As colunas viram tabulações ou `;`, os dois formatos são aceitos.
3. Escolha a **Campanha**, dê um **Nome do lote** (ex.: "Clientes Rio – 1ª onda") e confira **Convites por código**.
4. Clique em **Gerar lote**. A página do lote mostra um código por linha.
5. Clique em **Baixar códigos (CSV)** para ter código, destinatário e link de resgate numa planilha, útil para distribuir entre os responsáveis comerciais.

**Sem lista:** informe só a **Quantidade** para criar códigos sem destinatário (reserva técnica). Preencha o destinatário depois, no detalhe do convite.

**Restrições:** até 5000 códigos por lote; convites por código entre 1 e 20; campanha arquivada não recebe lotes.

Veja também: [Gerar lote](#gerar-lote), [Página do lote](#pagina-do-lote).

<a id="tutorial-enviar-whatsapp"></a>

### Enviar o convite pelo WhatsApp e marcar como enviado

*Gerar a arte personalizada, enviar e registrar o envio.*

**Quem pode:** operador e admin.

1. Em **Convites** (ou na página do lote), clique no código do destinatário.
2. Clique em **Baixar PNG**. A imagem 1080 × 1350 sai com o nome do destinatário, o código, o endereço de resgate e o QR Code.
3. Envie a imagem pelo WhatsApp do responsável comercial, com uma mensagem curta.
4. Volte ao painel e clique em **Marcar enviado** (no detalhe ou direto na lista). A data de envio é registrada e o status passa a *Enviado*.
5. Acompanhe em **Painel → Por responsável comercial** quem ainda não enviou.

**Envio em massa:** a TI pode gerar todos os PNGs de um lote de uma vez com o script `npm run invite -- --batch <nº do lote>` (veja a referência técnica).

**Arte matriz:** para peças sem nome e sem código, use **Arte matriz** na campanha.

**Restrições:** a arte só é gerada para códigos ativos; perfis de leitura não veem a arte. Cada geração fica registrada na Auditoria.

<a id="tutorial-reemitir-codigo"></a>

### Reemitir um código perdido

*Substituir um código extraviado sem perder o histórico.*

**Quando usar:** o convidado perdeu a mensagem, apagou a imagem ou o código foi enviado por engano a outra pessoa e você quer um código novo para o mesmo destinatário.

1. Em **Convites**, localize o código (busque pelo nome do destinatário).
2. Abra o detalhe e, em **Operações**, escreva o **Motivo da reemissão** (ex.: "Convidado perdeu o código").
3. Clique em **Reemitir código**. O código antigo passa a *Reemitido* e deixa de valer; um **código novo** aparece, com os mesmos dados de destinatário e o histórico ligado.
4. No código novo, clique em **Baixar PNG**, envie e **marque como enviado**.

**Restrições:** não é possível reemitir um código já *Resgatado* nem um já *Reemitido*. Perfis de leitura não reemitem.

Veja também: [Cancelar um convite](#tutorial-cancelar-convite).

<a id="tutorial-cancelar-convite"></a>

### Cancelar um convite

*Inativar um código que não deve mais ser usado.*

**Quando usar:** o cliente saiu da carteira, o convite foi enviado à pessoa errada ou a cota de convites mudou.

1. Em **Convites**, abra o código.
2. Em **Operações**, escreva o **Motivo do cancelamento**.
3. Clique em **Cancelar convite**. O status passa a *Cancelado* e a landing recusa o código com a mensagem "Convite não disponível".

**Diferença para reemitir:** cancelar encerra o convite; reemitir cria um novo para o mesmo destinatário.

**Restrições:** um código *Resgatado* não pode ser cancelado. Se o resgate foi indevido, um administrador elimina os dados do convidado em Convidados.

<a id="tutorial-encerrar-resgates"></a>

### Encerrar os resgates de uma campanha

*Bloquear novas confirmações mantendo os dados.*

Duas formas, que podem ser combinadas:

- **Prazo de resgate**: na campanha, defina a data e a hora limite. Depois disso os códigos recebem "Prazo de resgate encerrado".
- **Status Encerrada**: edite a campanha e mude o status. A landing responde "Resgates encerrados". Os dados ficam intactos e o Painel continua mostrando os números.

Para tirar a campanha da landing por completo, use o status **Arquivada**. Para reabrir, volte o status para *Ativa*.

<a id="tutorial-lgpd-eliminar-dados"></a>

### Atender um pedido de exclusão de dados (LGPD) (admin)

*Apagar os dados pessoais de um convidado sem perder a contagem do resgate.*

**Quem pode:** admin. **Onde:** Convidados.

1. Localize o convidado (filtre pela campanha ou busque em Convites pelo e-mail).
2. Clique em **Eliminar dados** e confirme.
3. Nome, e-mail, telefone e acompanhante são apagados de forma **irreversível**. O convite continua como *Resgatado*, sem dados pessoais, e a ação fica na Auditoria.

Se a pessoa ainda for ao evento, gere um código novo em um lote e envie novamente.

A política de privacidade exibida ao convidado usa a razão social e o canal do encarregado definidos em **Marca**; mantenha-os atualizados.

<a id="tutorial-configurar-marca"></a>

### Configurar a marca (admin)

*Nome, logotipo, cores e textos padrão da empresa ativa.*

**Quem pode:** admin. **Onde:** Marca (com a empresa certa selecionada no cabeçalho).

1. Preencha **Nome da marca**, **Nome do produto / painel**, **Razão social** e o **Canal do encarregado de dados**.
2. Envie o **Logotipo** na versão para fundo escuro (até 400 KB).
3. Defina as seis **cores**. Confira a amostra e o contraste entre o texto e os fundos (mínimo 4,5:1).
4. Ajuste os **Textos padrão**; use `a empresa` para inserir o nome.
5. Opcional: informe o **Kit Adobe Fonts**.
6. Clique em **Salvar marca** e depois em **Ver landing page** para conferir.

**Atalho:** gere o quiz pelo botão **Gerar JSON para a IA** e importe as respostas; veja [Preencher Marca ou campanha com a IA](#tutorial-quiz-ia).

**Restrições:** cada empresa tem a própria marca; a landing de uma campanha usa a marca da empresa dona da campanha.

<a id="tutorial-quiz-ia"></a>

### Preencher Marca ou campanha com a IA

*Gerar o quiz em JSON, responder numa IA e importar as respostas no formulário.*

Funciona em **Marca** (admin) e na tela de **campanha** (operador e admin).

1. Clique em **Gerar JSON para a IA**. Um arquivo é baixado com instruções, o esquema dos campos, um exemplo e os valores atuais.
2. Abra uma IA (ChatGPT, Claude, Gemini...) e cole o conteúdo do arquivo. Ela conduz um quiz, uma pergunta por vez.
3. Ao final, copie o **JSON** que a IA devolver (pode vir dentro de um bloco de código; o painel aceita).
4. No painel, clique em **Importar respostas**, cole o JSON e em **Preencher formulário**.
5. Os campos são validados (cores em `#RRGGBB`, datas, status, identificador já usado...) e preenchidos. A linha de status indica quantos campos entraram e o que precisa de revisão.
6. Revise e clique em **Salvar marca**, **Criar campanha** ou **Salvar alterações**. Nada é gravado antes disso.

**Restrições:** o JSON não envia logotipo nem imagem de capa; use os campos próprios. Campos inválidos ficam em branco para você corrigir.

<a id="tutorial-usuario-e-empresa"></a>

### Criar usuário e empresa (admin)

*Cadastrar a equipe com o perfil certo e vincular operadores a uma empresa.*

**Quem pode:** admin. **Onde:** Usuários.

1. Em **Novo usuário**, informe nome, e-mail, senha inicial (mínimo 10 caracteres, letras e números) e o **perfil**.
2. Para **operador** ou **leitura**, escolha a **empresa**: marque uma já cadastrada ou **Empresa nova** e escreva o nome. A empresa é criada junto com o usuário.
3. Clique em **Criar usuário** e informe a senha inicial à pessoa por um canal seguro; peça que a troque pedindo a um admin uma nova, se necessário.

Para criar empresas sem usuário, use **Empresas → Nova empresa**. Para configurar a marca da empresa nova, selecione-a no cabeçalho e abra **Marca**.

## Fluxos e boas práticas

Como organizar um evento de ponta a ponta.

<a id="ciclo-de-um-evento"></a>

### Ciclo completo de um evento

*Linha do tempo recomendada, da criação da campanha à lista para a portaria.*

1. **6 a 8 semanas antes**: marca revisada; campanha em *Rascunho* com textos aprovados; lista de destinatários consolidada no Excel por responsável comercial.
2. **5 semanas antes**: campanha *Ativa*; lotes gerados por onda (ex.: "1ª onda", "reserva"); teste de resgate feito e cancelado.
3. **4 semanas antes**: envio das artes pelo WhatsApp; cada envio marcado no painel. Acompanhar *Por responsável comercial* no Painel.
4. **2 a 3 semanas antes**: reforço com quem está *Enviado* sem resgate; reemissões e cancelamentos conforme retorno.
5. **1 semana antes**: data, horário e local confirmados; marcar **Divulgar** na campanha para que os confirmados vejam os dados na página de confirmação; definir o **Prazo de resgate**.
6. **Véspera**: exportar **Convidados** em CSV para a portaria; status *Encerrada* após o prazo.
7. **Depois**: Painel e Auditoria para o balanço; pedidos de exclusão atendidos em Convidados.

<a id="responsavel-comercial"></a>

### Organizar por responsável comercial

*Como usar o campo Responsável para distribuir e cobrar envios.*

O campo **Responsável comercial** de cada convite indica quem vai enviar e acompanhar aquele convidado.

- Preencha-o já na lista colada no lote (terceira coluna) ou depois, no detalhe do convite.
- No **Painel**, o bloco **Por responsável comercial** mostra gerados, enviados, resgatados e conversão de cada um.
- Filtre **Convites** por responsável e exporte o CSV para entregar a cada um a sua lista com os links de resgate.
- Cobre os envios pelo status: quem tem muitos *Disponíveis* ainda não enviou.

<a id="quando-divulgar-data-e-local"></a>

### Quando divulgar data, horário e local

*A regra de não antecipar informações não confirmadas e como liberá-las.*

Os convites e a landing **nunca** mostram data, horário e local enquanto a opção **Divulgar** da campanha estiver desmarcada, mesmo que os campos estejam preenchidos. Isso evita divulgar informações que ainda podem mudar.

Quando confirmar os dados:

1. Edite a campanha, confira **Data**, **Horário** e **Local**.
2. Marque **Divulgar data, horário e local na página de confirmação** e salve.
3. A partir daí, quem resgata vê os dados na confirmação. Quem já resgatou antes não recebe aviso automático: comunique pelo WhatsApp.

A arte do convite não muda com essa opção; ela não traz data nem local.

<a id="seguranca-dos-codigos"></a>

### Segurança dos códigos e boas práticas

*Como os códigos são protegidos e o que a equipe deve observar.*

- Códigos têm o formato `HC-XXXX-XXXX`, com um alfabeto sem letras ambíguas (0/O, 1/I/L). O convidado pode digitar com ou sem hífens, em maiúsculas ou minúsculas.
- Cada código é de **uso único**, mesmo com cliques simultâneos.
- No banco os códigos ficam cifrados; o painel só os exibe a perfis operador e admin, e cada visualização fica na Auditoria.
- Tentativas repetidas de adivinhar códigos são bloqueadas por alguns minutos (por endereço e no total).
- Não publique listas de códigos em grupos abertos; distribua por responsável.
- Um usuário por pessoa; senhas com pelo menos 10 caracteres, letras e números; sessão expira em 8 horas.
- Faça o teste de resgate com seus próprios dados e cancele o convite de teste depois.

## Perguntas frequentes

Dúvidas comuns e diferenças entre opções.

<a id="perguntas-frequentes"></a>

### Perguntas frequentes

*Dúvidas comuns e diferenças entre opções parecidas.*

##### Por que o convidado não consegue resgatar?

Veja a mensagem que ele recebe. *Código não reconhecido*: digitação errada ou código de outra campanha (o código só vale na landing da própria campanha). *Já resgatado*: alguém já confirmou; confira no detalhe. *Convite não disponível*: código cancelado ou reemitido; envie o novo. *Resgates encerrados*: a campanha não está *Ativa*. *Prazo encerrado*: passou o prazo de resgate. *Muitas tentativas*: aguardar alguns minutos.

##### Qual a diferença entre cancelar e reemitir?

**Cancelar** encerra o convite. **Reemitir** inativa o código atual e cria um novo para o mesmo destinatário, com histórico ligado.

##### Qual a diferença entre Rascunho, Ativa, Encerrada e Arquivada?

*Rascunho*: em preparação, não aceita resgates. *Ativa*: aceita resgates. *Encerrada*: resgates bloqueados, dados e números mantidos. *Arquivada*: some da landing e não recebe novos lotes.

##### O que a conversão mede?

Resgatados ÷ enviados. Códigos *Disponíveis* (não enviados) não entram no denominador.

##### Por que a landing abre com outra empresa?

O endereço raiz mostra a campanha padrão da **empresa padrão** (Empresas → Tornar padrão). Cada campanha tem o endereço próprio `/c/<identificador>`, que é o impresso nos convites.

##### A arte mostra um endereço antigo. Como corrigir?

O endereço impresso vem do domínio em uso. A TI pode fixá-lo nas variáveis `BASE_URL` e `PUBLIC_HOST`. Gere a arte novamente depois da alteração.

##### Posso mudar o identificador da campanha depois de enviar convites?

Evite: os links e QR Codes já enviados apontam para o identificador antigo.

##### Onde vejo quem enviou cada convite?

No detalhe do convite, no **Histórico**, e no Painel, em **Por responsável comercial**.

##### Onde encontro os relatórios?

No **Painel** (indicadores e blocos) e em **Exportar CSV** em qualquer lista, com os filtros aplicados.

##### Posso apagar um lote ou uma campanha?

Não. Cancele os códigos indevidos e arquive a campanha.

##### O sistema envia o WhatsApp sozinho?

Não. A equipe envia a arte e marca o convite como enviado.

## Problemas e mensagens

O que cada mensagem significa e como resolver.

<a id="mensagens-do-painel"></a>

### Mensagens e validações do painel

*O que cada aviso do painel significa e como resolver.*

| Mensagem | Causa | O que fazer |
|---|---|---|
| Informe o nome da campanha. | Nome com menos de 3 caracteres. | Escreva o nome completo. |
| Já existe uma campanha com este identificador. | Identificador repetido. | Use outro identificador ou deixe em branco para gerar. |
| Identificador inválido. | Caracteres não permitidos no JSON importado. | Use letras minúsculas, números e hífens. |
| Entre 1 e 20. / Convites por código deve ser entre 1 e 20. | Valor fora da faixa. | Ajuste o número. |
| Use um caminho em /img/... ou uma URL https. | Imagem de capa inválida. | Informe o caminho no servidor ou uma URL https. |
| Quantidade deve ser entre 1 e 5000. | Lote grande demais ou vazio. | Divida em lotes menores. |
| Campanha arquivada não recebe novos convites. | Lote para campanha arquivada. | Mude o status da campanha. |
| Convite já resgatado não pode ser reemitido / cancelado. | Código já confirmado. | Veja o convidado no detalhe; se indevido, admin elimina os dados e a equipe gera um código novo. |
| Este convite já foi reemitido. / Convite já está inativo. | Código já substituído ou cancelado. | Trabalhe com o código novo. |
| A senha deve ter pelo menos 10 caracteres / combinar letras e números. | Senha fraca. | Escolha outra senha. |
| Já existe usuário com este e-mail. | E-mail repetido. | Use outro e-mail ou edite o usuário existente. |
| Informe o nome da empresa. | Empresa nova sem nome. | Preencha o nome. |
| Cor inválida (#RRGGBB). | Cor fora do formato. | Use seis dígitos hexadecimais, ex.: `#A03523`. |
| Logotipo acima de 400 KB. | Arquivo grande. | Reduza a imagem. |
| JSON inválido. | Texto colado não é um JSON. | Copie apenas o JSON devolvido pela IA. |
| Campos preenchidos... Revise: ... | Importação com campos inválidos. | Corrija os campos indicados antes de salvar. |
| Sessão expirada / página de login | Sessão de 8 horas terminou ou CSRF inválido. | Entre novamente e repita a ação. |

<a id="mensagens-da-landing"></a>

### Mensagens da landing (o que o convidado vê)

*Cada mensagem de erro do resgate, a causa e a solução.*

| Mensagem | Causa | O que a equipe faz |
|---|---|---|
| Código não reconhecido | Digitação errada ou código de outra campanha (o código só vale na landing da própria campanha). | Confirme o código no painel e envie o link `/c/<identificador>` correto. |
| Este convite já foi resgatado | Código já confirmado. | Veja no detalhe quem resgatou. Se indevido, admin elimina os dados; gere código novo. |
| Convite não disponível | Código cancelado ou reemitido. | Envie o código novo. |
| Resgates encerrados | Campanha não está *Ativa* (rascunho, encerrada ou arquivada). | Ative a campanha, se for o caso. |
| Prazo de resgate encerrado | Passou o prazo definido na campanha. | Estenda o prazo ou informe o convidado. |
| Muitas tentativas | Bloqueio por tentativas repetidas no mesmo endereço ou no total. | Pedir para aguardar alguns minutos. |
| Campanha não encontrada | Link errado ou campanha arquivada. | Envie o link correto. |
| Sessão expirada | O cadastro demorou mais de 30 minutos. | Pedir para informar o código de novo. |
| Informe nome e sobrenome / e-mail válido / telefone com DDD / aceitar a política | Campos do cadastro inválidos. | Orientar o preenchimento. |

<a id="erro-interno-e-bloqueios"></a>

### Erro interno, bloqueios e indisponibilidade

*O que fazer diante de "Erro interno", bloqueio de login ou site fora do ar.*

- **"Erro interno. Ocorreu um erro inesperado."**: falha não prevista. Repita a ação; se persistir, anote a hora e o que estava fazendo e avise a TI. A página `/saude` do site informa se o banco responde e qual versão está publicada.
- **Login bloqueado** ("muitas tentativas"): tentativas erradas repetidas no mesmo endereço. Aguarde alguns minutos; se esqueceu a senha, peça a um admin uma nova em Usuários.
- **Página não encontrada**: o endereço não existe ou o registro pertence a outra empresa (troque a empresa ativa no cabeçalho).
- **Acesso negado**: seu perfil não permite a ação (perfil de leitura) ou a sessão expirou. Entre novamente.
- **Site fora do ar**: avise a TI; o guia de publicação descreve como verificar a hospedagem e o banco.

## Glossário

Os termos usados no sistema.

<a id="glossario"></a>

### Glossário

*Os termos usados no sistema.*

- **Campanha**: o evento ou experiência para o qual os convites são emitidos; define textos, regras e status.
- **Lote**: conjunto de códigos gerado de uma vez para uma campanha.
- **Código**: identificador único `HC-XXXX-XXXX` de um convite; de uso único.
- **Convite**: o código com seus dados (destinatário, status, histórico) e a arte correspondente.
- **Arte / PNG**: imagem 1080 × 1350 personalizada com nome, código e QR Code.
- **Arte matriz**: a mesma arte sem nome e sem código.
- **Destinatário**: a pessoa a quem o convite é enviado (preenchido pela equipe).
- **Convidado**: a pessoa que resgatou o código na landing (preenchido pelo próprio).
- **Acompanhante**: pessoa adicional informada no resgate, quando o código dá direito a mais de um convite.
- **Convites por código**: quantas pessoas um código admite (ex.: 2).
- **Responsável comercial**: quem envia e acompanha o convite.
- **Resgate**: confirmação do convidado na landing, com consentimento.
- **Status do convite**: Disponível, Enviado, Resgatado, Cancelado, Reemitido.
- **Status da campanha**: Rascunho, Ativa, Encerrada, Arquivada.
- **Reemissão**: substituição de um código por outro, para o mesmo destinatário.
- **Identificador (slug)**: parte final do endereço da campanha, `/c/<identificador>`.
- **Campanha padrão**: a que responde no endereço raiz do site para a empresa.
- **Empresa ativa**: a empresa com a qual o painel está trabalhando no momento.
- **Empresa padrão**: a que responde no endereço raiz do site.
- **Marca**: identidade (nome, logotipo, cores, textos) de uma empresa.
- **Conversão**: resgatados ÷ enviados.
- **Divulgar**: opção da campanha que libera data, horário e local na confirmação.
- **LGPD / Encarregado**: lei de proteção de dados e o canal de contato para pedidos de titulares.
- **Auditoria**: registro de quem fez o quê, quando e de onde.
- **Landing**: a página pública onde o convidado resgata o código.

## Referência técnica

Variáveis, publicação, backup e scripts (administradores).

<a id="referencia-tecnica"></a>

### Referência técnica (TI) (admin)

*Variáveis de ambiente, publicação, backup, scripts e onde está a documentação técnica.*

Resumo para administradores. A documentação completa está na pasta `docs/` do repositório.

##### Variáveis de ambiente principais

- `DATABASE_URL`: conexão com o PostgreSQL (Supabase). Sem ela, SQLite local (só desenvolvimento).
- `SESSION_SECRET`, `CODE_SECRET`, `CODE_ENC_KEY`: segredos; **nunca** mudam depois de gerados códigos.
- `SETUP_TOKEN`: token da configuração inicial (`/admin/setup`).
- `BASE_URL` e `PUBLIC_HOST`: endereço impresso nos convites e no QR Code; sem eles, o sistema usa o domínio da requisição.
- `BRAND_NAME`: nome inicial da marca antes da configuração no painel.
- `ANTHROPIC_API_KEY` (opcional): ativa o modo com IA do assistente da Central de Ajuda.

##### Páginas e scripts

- `/saude`: estado do banco e versão publicada.
- `npm run invite -- --batch <nº>`: gera os PNGs de um lote (exige Chrome no computador e as mesmas chaves do ambiente).
- `npm run create-admin`: cria um administrador pelo terminal.
- `npm run backup`: cópia do banco; o painel também oferece **Baixar backup** em Auditoria.
- `npm run seed -- --force`: dados fictícios de demonstração; **nunca em produção**.

##### Documentos

- `docs/01` identidade visual e personalização; `docs/02` arquitetura e banco; `docs/03` publicação GitHub + Supabase + Vercel; `docs/04` segurança e LGPD; `docs/05` manual do painel (gerado desta Wiki); `docs/09` alternativa em VPS com SQLite.
