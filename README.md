# Build By Us

O site onde mostramos os projetos que fazemos.

### [▶ Ver o site](https://buildbyus.github.io) · [Participar](https://buildbyus.github.io/join/)

Cada pessoa tem um repositório nesta organização, com uma pasta por projeto. Este junta-os todos e publica o site.

*Want to take part? [Ask for access](https://buildbyus.github.io/join/). The rest of this page is for whoever runs the site.*

## Gerir pessoas

Escreve num [pedido](https://github.com/buildbyus/buildbyus.github.io/issues), até na app do GitHub:

| Escreves | O que acontece |
|---|---|
| `/aprovar` | Aceita quem fez o pedido: cria o repositório, convida e publica |
| `/aprovar @nome` | Aceita outra pessoa |
| `/convite @nome` | Diz se já aceitou o convite e, se não, envia outro |
| `/remover @nome` | Tira-a do site, sem apagar o repositório |

Para recusar, fecha o pedido. Só os administradores podem dar estas ordens.

## Esconder uma página

Também num pedido:

| Escreves | O que acontece |
|---|---|
| `/esconder` | Numa denúncia, tira do site a página denunciada |
| `/esconder nome/pasta` | Tira outra página. Também podes colar o link dela |
| `/mostrar nome/pasta` | Volta a pô-la |

**Alguém não quer ser mencionado?** Junta o nome a `nao_mencionar`, no [`aprovados.json`](aprovados.json).

## Várias páginas do mesmo projeto

Se houver mais do que uma página do mesmo projeto, da mesma pessoa ou de pessoas diferentes, ficam num monte: um quadradinho, com todas as páginas lá dentro. São o mesmo projeto quando têm o mesmo **link principal**, que é o do primeiro botão. À frente fica a que foi publicada primeiro. A deslizar, passa-se por todas as de uma pessoa antes das da seguinte.

Se alguém se juntar a um projeto que não é seu, esconde a página com `/esconder`.

## Subferramentas

Um projeto que faz parte de outro diz isso no `projeto.json`, com o nome da pasta do principal: `"parte_de": "easy-templates"`. Aparece sozinho numa secção na página do principal, e na dele aparece o quadradinho do principal. Só vale entre projetos da mesma pessoa.

## Quando se atualiza

Sozinho, de 15 em 15 minutos, se alguém tiver mudado alguma coisa. Para atualizar já: [Publicar](https://github.com/buildbyus/buildbyus.github.io/actions/workflows/publicar.yml), **Run workflow**.

Chaves, relógio, código e problemas: [MANUTENCAO.md](MANUTENCAO.md).
