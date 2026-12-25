# Manutenção

Para o dia a dia chega o [README](README.md). Isto é o que só se faz uma vez, ou quando algo avaria.

## A chave das aprovações

Para isto funcionar, o segredo `GESTAO_TOKEN` tem de ter uma chave do GitHub que possa criar repositórios na organização:

1. [Cria a chave](https://github.com/settings/personal-access-tokens/new?name=Build+By+Us&target_name=buildbyus&expires_in=366&administration=write&contents=write). Em **Resource owner** escolhe `buildbyus`, e em **Repository access** escolhe **All repositories**. As permissões são **Administration** e **Contents**, em **Read and write**.
2. [Guarda-a como segredo](https://github.com/buildbyus/buildbyus.github.io/settings/secrets/actions/new) com o nome `GESTAO_TOKEN`.
3. Para confirmar que ficou bem: **Actions**, **Testar chave**, **Run workflow**. Se ficar verde, está certa.

A chave manda em toda a organização: não a mostres a ninguém nem a escrevas noutro sítio. Dura um ano. Quando expirar, o pedido responde a avisar.

## O relógio

O agendamento do GitHub falha muito, por isso quem dá a ordem de 15 em 15 minutos é o [cron-job.org](https://console.cron-job.org), com um `POST` para:

- **URL:** `https://api.github.com/repos/buildbyus/buildbyus.github.io/actions/workflows/publicar.yml/dispatches`
- **Cabeçalhos:** `Authorization: Bearer <chave>` e `Accept: application/vnd.github+json`
- **Corpo:** `{"ref":"main","inputs":{"so_mudancas":"true"}}`

A chave é só para isto: apenas o repositório `buildbyus.github.io` e apenas **Actions** em **Read and write**. Dura um ano. Não uses aqui a `GESTAO_TOKEN`.

## Aceitar uma pessoa à mão

1. [Cria o repositório dela a partir do modelo](https://github.com/new?template_owner=buildbyus&template_name=modelo&owner=buildbyus&visibility=public). O nome tem de ser **igual ao nome dela no GitHub**, e tem de ser público.
2. Nesse repositório, em **Settings** e **Collaborators and teams**, convida-a com a permissão **Write**. Nunca **Admin**.
3. Acrescenta o nome a `pessoas`, no `aprovados.json`.

Não a convides para a organização: basta o acesso ao repositório dela.

## Publicação

Nas definições do repositório, em **Pages**, a opção **Source** tem de estar em **GitHub Actions**. Com **Deploy from a branch**, o GitHub publica o README no lugar do site.

Uma vez por dia, o site atualiza também os downloads e a cópia das visitas.

## Onde está cada coisa

| | |
|---|---|
| Textos do site, nas cinco línguas | [`gerador/linguas.mjs`](gerador/linguas.mjs) |
| Hashtags e os seus grupos | [`gerador/hashtags.mjs`](gerador/hashtags.mjs). As que não estão lá ficam em "Outras" |
| Animações | [`site/movimento.js`](site/movimento.js) e [`site/passagem.js`](site/passagem.js) |
| Aprovações | [`gerador/gerir.mjs`](gerador/gerir.mjs) |

## Números

Visitas e cliques no botão principal são contados pelo [Abacus](https://v2.jasoncameron.dev/abacus/), um serviço gratuito, uma vez por sessão. É fácil inflacioná-los, por isso são só uma indicação. O botão principal é o primeiro da lista `links` do projeto. Os downloads são os das releases do GitHub.

Os números nunca descem: se o serviço falhar ou recomeçar do zero, fica o último valor guardado em `dados/estado.json`.

## Pastas que mudam de nome

Se alguém mudar o nome de uma pasta, a página fica com as visitas, os favoritos e o lugar, e o link antigo leva ao novo. Para ser reconhecida, tem de manter o nome do projeto ou o link principal. Quem desaparece do site e volta em menos de 30 dias também não perde nada.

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

Para experimentar com o dedo, num Android e num iPhone emulados, corre **Telemóveis** no separador **Actions**.

O site fica na pasta `publico/`. A letra é a [Bricolage Grotesque](https://github.com/ateliertriay/bricolage), com licença OFL.
