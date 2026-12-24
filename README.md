# Build By Us

O site onde cada pessoa mostra os projetos que fez: https://buildbyus.github.io

Cada pessoa tem um repositório nesta organização, com uma pasta por projeto. Este repositório vai buscá-los todos e gera o site. Queres participar? [Pede acesso](https://buildbyus.github.io/participar/).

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

1. [Cria o repositório dela a partir do modelo](https://github.com/new?template_owner=buildbyus&template_name=modelo&owner=buildbyus&visibility=public). O nome tem de ser **igual ao nome dela no GitHub**, e tem de ser público.
2. Nesse repositório, em **Settings** e **Collaborators and teams**, convida-a com a permissão **Write**. Nunca **Admin**.
3. Acrescenta o nome a `pessoas`, no `aprovados.json`.
4. Responde ao pedido e fecha-o.

Não a convides para a organização: basta o acesso ao repositório dela.

### Tirar do site

| O quê | Como |
|---|---|
| Um projeto | Põe `pessoa/pasta` em `projetos_bloqueados` |
| Uma pessoa | Tira-a de `pessoas` e, se for preciso, tira-lhe o acesso ao repositório |
| Uma menção | Põe o nome em `nao_mencionar` |

## Favoritos

Cada visitante guarda os seus com o coração, e aparecem na página inicial. Ficam só no browser dele. Quem ainda não tem vê os quatro projetos mais visitados.

## Quando se atualiza

- De 10 em 10 minutos, vê se algum repositório mudou. Se não mudou, não faz nada.
- Uma vez por dia, atualiza os downloads e a cópia das visitas.
- Para atualizar já: **Actions**, **Publicar**, **Run workflow**.

As visitas são contadas pelo [Abacus](https://v2.jasoncameron.dev/abacus/), um serviço externo gratuito, uma por sessão. É fácil inflacioná-las, por isso são só uma indicação. Os downloads são os dos ficheiros anexados às releases do GitHub.

## Segurança

O conteúdo das pessoas nunca corre como código: o texto é escapado, só passam links `http` e `https`, e as imagens são todas refeitas. Os problemas encontrados aparecem em https://buildbyus.github.io/avisos/

## Correr no computador

Precisas do Node 22 ou mais recente.

```bash
npm ci
npm run buscar
npm run gerar
npm test
```

O site fica na pasta `publico/`. A letra é a [Bricolage Grotesque](https://github.com/ateliertriay/bricolage), com licença OFL.
