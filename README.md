# Build By Us

*The site where people show the projects they made: https://buildbyus.github.io. Want to take part? [Ask for access](https://buildbyus.github.io/join/). The rest of this page is in Portuguese.*

O site onde cada pessoa mostra os projetos que fez: https://buildbyus.github.io

Cada pessoa tem um repositório nesta organização, com uma pasta por projeto. Este repositório vai buscá-los todos e gera o site. Queres participar? [Pede acesso](https://buildbyus.github.io/join/).

## Gerir

Tudo se decide no [`aprovados.json`](aprovados.json). Assim que o alteras, o site é publicado outra vez.

```json
{
  "pessoas": ["goncalo-floro", "maria"],
  "projetos_bloqueados": ["maria/nome-da-pasta"],
  "nao_mencionar": ["joao"]
}
```

### Aceitar uma pessoa

Responde **`/aprovar`** no [pedido dela](https://github.com/buildbyus/buildbyus.github.io/issues). O repositório é criado, o convite enviado, a pessoa entra na lista e o pedido fecha-se sozinho.

- Para alguém que não fez o pedido: `/aprovar @nome`, em qualquer pedido.
- Para recusar, fecha o pedido.
- Só obedece a administradores deste repositório.

### A chave

Para isto funcionar, o segredo `GESTAO_TOKEN` tem de ter uma chave do GitHub que possa criar repositórios na organização:

1. [Cria a chave](https://github.com/settings/personal-access-tokens/new?name=Build+By+Us&target_name=buildbyus&expires_in=366&administration=write&contents=write). Em **Resource owner** escolhe `buildbyus`, e em **Repository access** escolhe **All repositories**. As permissões são **Administration** e **Contents**, em **Read and write**.
2. [Guarda-a como segredo](https://github.com/buildbyus/buildbyus.github.io/settings/secrets/actions/new) com o nome `GESTAO_TOKEN`.
3. Para confirmar que ficou bem: **Actions**, **Testar chave**, **Run workflow**. Se ficar verde, está certa.

A chave manda em toda a organização: não a mostres a ninguém nem a escrevas noutro sítio. Dura um ano. Quando expirar, o pedido responde a avisar.

### Aceitar à mão

1. [Cria o repositório dela a partir do modelo](https://github.com/new?template_owner=buildbyus&template_name=modelo&owner=buildbyus&visibility=public). O nome tem de ser **igual ao nome dela no GitHub**, e tem de ser público.
2. Nesse repositório, em **Settings** e **Collaborators and teams**, convida-a com a permissão **Write**. Nunca **Admin**.
3. Acrescenta o nome a `pessoas`, no `aprovados.json`.

Não a convides para a organização: basta o acesso ao repositório dela.

Se alguém não recebeu o convite, escreve `/convite @nome` em qualquer pedido. A resposta diz se a pessoa já o aceitou e, se não, envia-lhe um novo.

### Tirar do site

| O quê | Como |
|---|---|
| Um projeto | Põe `pessoa/pasta` em `projetos_bloqueados` |
| Uma pessoa | Escreve `/remover @nome` em qualquer pedido. O repositório dela não é apagado |
| Uma menção | Põe o nome em `nao_mencionar` |

## Línguas

O site está em inglês, português, espanhol, francês e alemão, e escolhe sozinho pela língua do browser. No fundo da página dá para mudar. Os textos estão todos em [`gerador/linguas.mjs`](gerador/linguas.mjs).

O que as pessoas escrevem aparece na língua em que o escreveram, ou nas versões que tiverem feito. Para o resto há um botão de tradução, que usa o tradutor do próprio browser ou, se não o tiver, o Google Tradutor.

## Movimento

As animações estão em [`site/movimento.js`](site/movimento.js) e [`site/passagem.js`](site/passagem.js). Quem tiver o telemóvel ou o computador configurado para menos movimento vê o site parado.

## Hashtags

Na página dos projetos procura-se por nome ou por hashtags, que aparecem por grupos: tipo, plataforma, tecnologia e tema. As conhecidas estão em [`gerador/hashtags.mjs`](gerador/hashtags.mjs), com o nome em cada língua e as variantes que contam como a mesma. As outras ficam em "Outras". Para arrumar uma nova, basta juntá-la à lista.

## Favoritos

Cada visitante guarda os seus com o coração, e aparecem na página inicial. Ficam só no browser dele. Quem ainda não tem vê os quatro projetos mais visitados.

## Quando se atualiza

- De 15 em 15 minutos, vê se algum repositório mudou. Se não mudou, não faz nada.
- Uma vez por dia, atualiza os downloads e a cópia das visitas.
- Para atualizar já: **Actions**, **Publicar**, **Run workflow**.

Nas definições do repositório, em **Pages**, a opção **Source** tem de estar em **GitHub Actions**. Com **Deploy from a branch**, o GitHub publica este README no lugar do site.

Na página de cada projeto aparece também quantas vezes se carregou no botão principal, que é o primeiro da lista `links`: "jogado" se tiver a hashtag `jogo`, "aberto" nos outros. Conta uma vez por sessão.

As visitas são contadas pelo [Abacus](https://v2.jasoncameron.dev/abacus/), um serviço externo gratuito, uma por sessão. É fácil inflacioná-las, por isso são só uma indicação. Os downloads são os dos ficheiros anexados às releases do GitHub.

O agendamento do GitHub falha muito, por isso quem dá a ordem de 15 em 15 minutos é o [cron-job.org](https://console.cron-job.org), com um `POST` para:

- **URL:** `https://api.github.com/repos/buildbyus/buildbyus.github.io/actions/workflows/publicar.yml/dispatches`
- **Cabeçalhos:** `Authorization: Bearer <chave>` e `Accept: application/vnd.github+json`
- **Corpo:** `{"ref":"main","inputs":{"so_mudancas":"true"}}`

A chave é só para isto: apenas o repositório `buildbyus.github.io` e apenas **Actions** em **Read and write**. Dura um ano. Não uses aqui a `GESTAO_TOKEN`.

## Segurança

O conteúdo das pessoas nunca corre como código: o texto é escapado, só passam links `http` e `https`, e as imagens são todas refeitas. Os problemas encontrados aparecem em https://buildbyus.github.io/notices/

## Correr no computador

Precisas do Node 22 ou mais recente.

```bash
npm ci
npm run buscar
npm run gerar
npm test
```

O site fica na pasta `publico/`. A letra é a [Bricolage Grotesque](https://github.com/ateliertriay/bricolage), com licença OFL.
