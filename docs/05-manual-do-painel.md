# Manual do painel — equipe a empresa

Acesso: `https://<seu-app>/admin` (ou `http://localhost:3800/admin` em testes).

O botão **Ajuda** no menu principal do painel abre a explicação de todos os itens (menus, campos, status, ações e situações comuns), disponível para qualquer perfil.

## Primeiro acesso em hospedagem sem terminal

Se o painel abrir em `/admin/setup`, é o primeiro acesso: informe o token de configuração definido pela TI (`SETUP_TOKEN`), seu nome, e-mail e senha. A página se desativa depois do primeiro administrador criado.

## Empresas

O painel atende várias empresas. Cada uma tem a própria marca, campanhas, lotes, convites, convidados e usuários.

- **Administrador** é global: ao entrar, escolhe com qual empresa vai trabalhar (se houver só uma, entra direto) e pode trocar a qualquer momento pelo seletor no cabeçalho. Em **Empresas** cria, renomeia, ativa/desativa e define a empresa **padrão** (a que responde na página inicial do site quando a URL não traz uma campanha).
- **Operador** e **leitura** pertencem a uma empresa fixa e só veem os dados dela. Ao criar um desses usuários, escolha uma empresa já cadastrada ou marque "Empresa nova" para criá-la na hora.

## Marca

Em **Marca** (perfil admin) ficam nome, razão social, canal do encarregado de dados, logotipo (versão para fundo escuro, até 400 KB), seis cores, textos padrão dos convites e o kit de fontes opcional da empresa ativa. Tudo o que o convidado vê usa esses valores; as campanhas podem sobrescrever os textos.

**Preencher com ajuda de uma IA:** clique em **Gerar JSON para a IA**; o arquivo traz instruções, o esquema dos campos e os valores atuais. Cole-o numa IA (ChatGPT, Claude, Gemini...), responda ao quiz que ela conduzir e copie o JSON final. De volta ao painel, clique em **Importar respostas**, cole o JSON e em **Preencher formulário**: os campos são validados e preenchidos para revisão. Nada é gravado até **Salvar marca**. O logotipo continua sendo enviado pelo campo de arquivo.

## Perfis

| Perfil | Pode |
|---|---|
| **admin** | Tudo: usuários, auditoria, backup, eliminação de dados (LGPD) |
| **operador** | Campanhas, lotes, convites (gerar, enviar, editar, cancelar, reemitir), arte, exportar |
| **leitura** | Consultar painel, listas e exportar CSV (sem ver códigos completos) |

## 1. Criar uma campanha

Campanhas → Nova campanha. Preencha nome, título (frase da landing e do convite), mensagem, convites por código (padrão 2), prazo de resgate (opcional) e status.

- Deixe em **Rascunho** enquanto prepara. Só campanhas **Ativas** aceitam resgates.
- **Data, horário e local** podem ficar em branco. Mesmo preenchidos, só aparecem ao convidado se "Divulgar" estiver marcado.
- Marque **Campanha padrão** para que ela responda no endereço principal. Cada campanha também tem o endereço próprio `/c/<identificador>`.
- Imagem de capa: envie o arquivo JPG para a pasta `public/img/capas/` do servidor (a TI faz isso) e informe o caminho, por exemplo `/img/capas/feijoada.jpg`.

**Preencher com ajuda de uma IA:** na tela da campanha (nova ou existente), clique em **Gerar JSON para a IA**. O arquivo traz instruções, o esquema dos campos, o exemplo, os textos padrão da marca e os valores atuais. Cole-o numa IA, responda ao quiz que ela conduzir (objetivo, experiência, público, convites por código, meta, prazo, dados do evento e se podem ser divulgados) e copie o JSON final. De volta ao painel, clique em **Importar respostas**, cole o JSON e em **Preencher formulário**: os campos são validados (datas, status, identidade visual, identificador já usado) e preenchidos para revisão. Nada é gravado até **Criar campanha** ou **Salvar alterações**.

## 2. Gerar convites (lote)

Lotes → Gerar lote. Escolha a campanha, dê um nome ao lote (ex.: "Clientes Rio – 1ª onda") e:

- informe a **quantidade** para gerar códigos sem destinatário, ou
- cole a **lista de destinatários**, uma linha por convite: `Nome; Empresa; Responsável comercial; Observações` (pode colar direto do Excel).

Os códigos aparecem na tela do lote. Baixe o CSV (código, destinatário, link de resgate) para distribuir.

## 3. Enviar o convite pelo WhatsApp

Na linha do convite, clique **Arte** (abre o convite no navegador) ou **PNG** (baixa a imagem 1080 × 1350 já personalizada com nome, código e QR Code). Envie a imagem pelo WhatsApp do responsável comercial. Depois, clique **Marcar enviado** (registra a data de envio e muda o status para *Enviado*).

Para enviar em massa, a TI pode gerar todos os PNGs de um lote com `npm run invite -- --batch <nº do lote>`.

Arte **matriz** (sem nome e sem código, para uso futuro ou adaptação): Campanhas → abrir a campanha → "Arte matriz".

## 4. Acompanhar

- **Painel**: convites gerados, enviados, resgatados, convidados confirmados (principais + acompanhantes), disponíveis e conversão envio → resgate. Filtre por campanha, lote, status, empresa, responsável e período.
- **Convites**: lista completa com busca por nome, empresa, código ou e-mail do convidado. Clique no código para ver o detalhe, editar destinatário/empresa/responsável/observações e ver o histórico.
- **Convidados**: quem já confirmou, com e-mail, telefone (link para WhatsApp) e acompanhante.
- **Exportar CSV** em qualquer lista (abre direto no Excel).

## 5. Situações comuns

| Situação | O que fazer |
|---|---|
| Convidado perdeu o código | Convites → abrir → **Reemitir código**. O antigo é inativado, o novo herda os dados e o histórico fica guardado. Gere a arte nova e envie. |
| Convite enviado à pessoa errada / cliente saiu da carteira | **Cancelar convite** com o motivo. |
| Convidado diz que o código "já foi usado" | Veja no detalhe quem resgatou e quando (nome, e-mail, IP). Se houver engano, cancele o cadastro via admin (Eliminar dados) e reemita. |
| Convidado quer excluir seus dados (LGPD) | Convidados → **Eliminar dados** (perfil admin). Nome, e-mail e telefone são apagados; o convite continua contado como resgatado. |
| Mudar a quantidade de acompanhantes | Edite "Convites por código" no detalhe do convite (antes do resgate) ou o padrão da campanha. |
| Encerrar os resgates | Campanha → status **Encerrada** (ou defina o prazo de resgate). |

## 6. Boas práticas

- Cada pessoa da equipe com seu próprio usuário; não compartilhe senhas.
- Em Usuários (perfil admin): "Editar" altera nome e e-mail, "Nova senha" redefine a senha, o seletor muda o perfil e "Desativar" bloqueia o acesso. Você não pode alterar o próprio perfil nem se desativar.
- Códigos são pessoais: não publique listas em grupos abertos.
- Antes de divulgar data e local, confirme-os e só então marque "Divulgar" na campanha.
- A auditoria (perfil admin) registra quem viu, exportou, enviou, cancelou ou reemitiu cada convite.
