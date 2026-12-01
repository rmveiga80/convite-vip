# Identidade visual e personalização da marca

O produto é white-label: a marca que o convidado vê é configurada no painel administrativo, em **Marca**, sem mexer em código. Este documento descreve o sistema visual que a plataforma oferece e como adaptá-lo.

## O que é configurável no painel

| Campo | Onde aparece |
|---|---|
| Nome da marca | cabeçalho e rodapé da landing, convite, política de privacidade, textos padrão (`{marca}`) |
| Nome do produto | título e cabeçalho do painel administrativo |
| Razão social e canal do encarregado (LGPD) | política de privacidade |
| Logotipo (PNG, SVG, JPEG ou WebP, até 400 KB, versão para fundo escuro) | landing, painel, login, convite |
| Seis cores | fundo escuro, cor principal e sua variação clara, destaque e sua variação clara, texto sobre escuro |
| Textos padrão | título, mensagem principal e frase do presente, usados quando a campanha não define os seus |
| Kit Adobe Fonts (opcional) | tipografia do convite |

Sem logotipo enviado, o nome da marca é exibido em texto. Sem configuração, vale a paleta padrão abaixo. Cada empresa cadastrada tem a própria marca; a landing de uma campanha usa a marca da empresa dona da campanha.

**Quiz com IA:** o botão "Gerar JSON para a IA" na página Marca exporta instruções, esquema e valores atuais; a IA entrevista o responsável e devolve um JSON que o painel importa e valida (cores em #RRGGBB, limites de texto), preenchendo o formulário para revisão antes de salvar.

## Paleta padrão

| Variável CSS | Cor | Hex | Uso |
|---|---|---|---|
| `--noite` | Fundo escuro | `#0C0F0E` | Fundo principal |
| `--mata` | Cor principal | `#0F2E27` | Blocos, cartões, hero, cabeçalho do painel |
| `--mata-2` | Cor principal clara | `#17463A` | Gradientes, hover |
| `--ouro` | Destaque | `#C9A45C` | Títulos secundários, filetes, botões, QR Code |
| `--ouro-claro` | Destaque claro | `#E8D4A2` | Realces, texto em destaque |
| `--areia` | Texto sobre escuro | `#EDE3D1` | Texto corrido |

As variáveis são injetadas em `:root` a partir da marca salva, depois das folhas de estilo, então qualquer paleta funciona sem editar CSS. Mantenha contraste mínimo de 4,5:1 entre texto e fundo (os valores padrão ficam entre 8:1 e 17:1).

## Tipografia

- **Display:** Cormorant Garamond (500/600, itálico 500) para títulos, nomes e números dos convites.
- **Texto e interface:** Manrope (variável) para corpo, formulários e painel.
- Ambas auto-hospedadas em `public/fonts/`: a landing não faz chamadas a servidores de terceiros.
- Opcional: um kit do Adobe Fonts pode ser informado na marca; o convite tenta `adobe-garamond-pro` e `acumin-pro` e cai nas fontes locais se o kit não carregar.

## Sistema gráfico

- Filete fino na cor de destaque separando blocos e emoldurando cartões.
- Ondulação sutil (SVG) a baixa opacidade no hero e no convite.
- Selo circular com o número de convites.
- Granulado leve sobre os fundos escuros.
- Ícone decorativo por tema de campanha (`carioca`, `jantar`, `carnaval`, `noite`); temas são apenas variações de ícone e podem ganhar CSS próprio em `public/css/app.css` (`body.theme-<nome>`).
- Fotografia: o campo "Imagem de capa" da campanha aceita um caminho em `public/img/capas/` ou uma URL https; a imagem entra no hero da landing e no fundo do convite.

## Tom de voz dos textos padrão

Trata o convidado como pessoa especial, frases curtas e calorosas, sem antecipar informações não confirmadas (local, data, horário). Os textos podem ser reescritos na marca ou por campanha.

## Convite digital (WhatsApp)

Formato 1080 × 1350 px (4:5), gerado por `invite/template.ejs` com logotipo, cores e textos da marca, nome do convidado, código individual, endereço de resgate e QR Code. A versão matriz (sem nome e sem código) serve para adaptações manuais em ferramentas de design.
