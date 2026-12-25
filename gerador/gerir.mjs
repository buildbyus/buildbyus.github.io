// Trata dos pedidos de acesso. Corre quando alguém abre um pedido ou lhe responde.
//   /aprovar            cria o repo de quem pediu, convida-a e mostra-a no site
//   /aprovar @maria     o mesmo, para outra pessoa
//   /convite @maria     diz se já aceitou o convite e, se não, envia-lhe um novo
//   /esconder maria/jogo   tira uma página do site; numa denúncia chega /esconder
//   /mostrar maria/jogo    volta a pô-la
//   /remover @maria     tira-a do site e tira-lhe o acesso (o repo não é apagado)
// Só obedece a quem é administrador deste repositório.
import { appendFile, readFile, writeFile } from 'node:fs/promises';
import { nomeGithub } from './ler.mjs';

const API = process.env.API_GITHUB || 'https://api.github.com';
const ORGANIZACAO = 'buildbyus';
const PRINCIPAL = `${ORGANIZACAO}/buildbyus.github.io`;
const RESERVADOS = new Set(['modelo', 'buildbyus.github.io', '.github', ORGANIZACAO]);
const espera = ms => new Promise(r => setTimeout(r, process.env.API_GITHUB ? 1 : ms));

class Aviso extends Error {}

async function github(metodo, caminho, { chave = process.env.GITHUB_TOKEN, corpo, aceitar = [] } = {}) {
    const r = await fetch(`${API}/${caminho}`, {
        method: metodo, signal: AbortSignal.timeout(30_000),
        headers: { Accept: 'application/vnd.github+json', 'User-Agent': ORGANIZACAO, Authorization: `Bearer ${chave}`, ...(corpo && { 'Content-Type': 'application/json' }) },
        body: corpo && JSON.stringify(corpo)
    });
    const dados = await r.json().catch(() => null);
    if (!r.ok && !aceitar.includes(r.status)) {
        console.log(`${metodo} ${caminho}: ${r.status} ${dados?.message || ''}`);
        if (r.status === 401) throw new Aviso('A chave `GESTAO_TOKEN` não é válida ou já expirou. Cria uma nova e troca-a.');
        if (r.status === 403) throw new Aviso(`A chave \`GESTAO_TOKEN\` não tem permissão para isto (${metodo} ${caminho.split('/')[0]}). Precisa de **Administration** e **Contents** em modo **Read and write**, para **All repositories**.`);
        throw new Aviso(`O GitHub respondeu ${r.status} a \`${metodo} ${caminho}\`: ${dados?.message || 'sem explicação'}.`);
    }
    return { estado: r.status, dados };
}

export function lerOrdem(texto) {
    // Aceita maria/jogo, @maria/jogo ou o link da página.
    const p = /^\s*\/(esconder|hide|mostrar|show)(?:\s+(\S+))?\s*$/im.exec(texto || '');
    if (p) {
        const pagina = p[2]?.toLowerCase().replace(/^https:\/\/buildbyus\.github\.io\/p\//, '').replace(/^@|[/?#]+$/g, '') || null;
        return { acao: /^[eh]/i.test(p[1]) ? 'esconder' : 'mostrar', pagina, invalido: Boolean(pagina) && !/^[a-z0-9-]+\/[a-z0-9-]+$/.test(pagina) };
    }
    const m = /^\s*\/(aprovar|approve|remover|remove|convite|invite)(?:\s+(@?[\w-]+))?\s*$/im.exec(texto || '');
    if (!m) return null;
    return { acao: /^a/i.test(m[1]) ? 'aprovar' : /^r/i.test(m[1]) ? 'remover' : 'convite', nome: m[2] ? nomeGithub(m[2]) : null, invalido: Boolean(m[2]) && !nomeGithub(m[2]) };
}

async function mudarAprovados(mudar, campo = 'pessoas') {
    const dados = JSON.parse(await readFile('aprovados.json', 'utf8'));
    dados[campo] = mudar(Array.isArray(dados[campo]) ? dados[campo] : []);
    // O mesmo aspeto do ficheiro escrito à mão: uma lista por linha.
    await writeFile('aprovados.json', `{\n${Object.entries(dados).map(([k, v]) => `  ${JSON.stringify(k)}: ${Array.isArray(v) ? `[${v.map(x => JSON.stringify(x)).join(', ')}]` : JSON.stringify(v)}`).join(',\n')}\n}\n`);
    if (process.env.GITHUB_OUTPUT) await appendFile(process.env.GITHUB_OUTPUT, 'mudou=true\n');
}

/** As caras que aparecem em github.com/buildbyus, cada uma com link para o perfil da pessoa no GitHub. */
export const caras = pessoas => pessoas.map(p => `<a href="https://github.com/${p}"><img src="https://github.com/${p}.png?size=128" width="64" height="64" alt="${p}" title="${p}"></a>`).join('\n');

/** Atualiza as caras na página da organização. Se falhar, a aprovação vale na mesma. */
async function atualizarPagina(chave) {
    const caminho = `repos/${ORGANIZACAO}/.github/contents/profile/README.md`;
    try {
        const { pessoas } = JSON.parse(await readFile('aprovados.json', 'utf8'));
        const { dados } = await github('GET', caminho, { chave });
        const antes = Buffer.from(dados.content, 'base64').toString();
        const depois = antes.replace(/(<!-- pessoas -->)[\s\S]*?(<!-- \/pessoas -->)/, (_, a, b) => `${a}\n${caras(pessoas)}\n${b}`);
        if (antes !== depois) await github('PUT', caminho, { chave, corpo: { message: 'Atualiza as pessoas', content: Buffer.from(depois).toString('base64'), sha: dados.sha } });
    } catch (erro) { console.log(`::warning::A página da organização não foi atualizada: ${erro.message}`); }
}

/** Põe o nome da pessoa no exemplo, para ela já ter uma coisa a menos para mudar. */
async function personalizar(nome, chave) {
    for (const ficheiro of ['my-project/project.json', 'my-project/page.md']) {
        const caminho = `repos/${ORGANIZACAO}/${nome}/contents/${ficheiro}`;
        for (let vez = 0; vez < 10; vez++) {
            const { estado, dados } = await github('GET', caminho, { chave, aceitar: [404, 409] });
            if (estado !== 200) { await espera(2000); continue; } // o GitHub ainda está a copiar o modelo
            const antes = Buffer.from(dados.content, 'base64').toString();
            const depois = antes.replaceAll('your-name', nome);
            if (antes !== depois) await github('PUT', caminho, { chave, corpo: { message: 'Your name in the example', content: Buffer.from(depois).toString('base64'), sha: dados.sha } });
            break;
        }
    }
}

async function aprovar(pedido, chave) {
    const { estado, dados: pessoa } = await github('GET', `users/${pedido}`, { aceitar: [404] });
    if (estado === 404 || pessoa.type !== 'User') throw new Aviso(`Não há nenhuma pessoa chamada \`${pedido}\` no GitHub.`);
    const nome = pessoa.login;
    if (RESERVADOS.has(nome.toLowerCase())) throw new Aviso(`O nome \`${nome}\` já é usado pelo site. Este caso tem de ser tratado à mão.`);

    const repo = await github('GET', `repos/${ORGANIZACAO}/${nome}`, { chave, aceitar: [404] });
    if (repo.estado === 404) {
        await github('POST', `repos/${ORGANIZACAO}/modelo/generate`, { chave, corpo: { owner: ORGANIZACAO, name: nome, description: `${nome} on Build By Us`, private: false } });
        await personalizar(nome, chave);
    }
    const convite = await github('PUT', `repos/${ORGANIZACAO}/${nome}/collaborators/${nome}`, { chave, corpo: { permission: 'push' } });
    await mudarAprovados(pessoas => pessoas.some(p => p.toLowerCase() === nome.toLowerCase()) ? pessoas : [...pessoas, nome]);
    await atualizarPagina(chave);
    const url = `https://github.com/${ORGANIZACAO}/${nome}`;
    return `Welcome, @${nome}! 🎉

${convite.estado === 201 ? `1. **[Accept the invite](${url}/invitations)** (you also got it by email).\n2. Open` : '1. Open'} **[your space](${url})** and follow the instructions there.

Your project shows up on the site a few minutes after you change \`"publish"\` to \`true\`.

---

Bem-vindo(a)! ${convite.estado === 201 ? `Aceita o [convite](${url}/invitations) e depois abre` : 'Abre'} o [teu espaço](${url}). As instruções em português estão [aqui](${url}/blob/main/README.pt.md).`;
}

/** Diz em que ponto está o convite. Se ainda não foi aceite, troca-o por um novo, que chega outra vez por email. */
async function convidar(pedido, chave) {
    const { pessoas } = JSON.parse(await readFile('aprovados.json', 'utf8'));
    const nome = pessoas.find(p => p.toLowerCase() === pedido.toLowerCase());
    if (!nome) throw new Aviso(`\`${pedido}\` ainda não foi aprovado(a). Usa \`/aprovar @${pedido}\`.`);
    const repo = `repos/${ORGANIZACAO}/${nome}`;
    const url = `https://github.com/${ORGANIZACAO}/${nome}`;
    const acesso = await github('GET', `${repo}/collaborators/${nome}/permission`, { chave, aceitar: [404] });
    if (acesso.estado === 200 && ['admin', 'write'].includes(acesso.dados.permission)) {
        return `✅ @${nome} already has access and can edit [this space](${url}).\n\n---\n\n@${nome} já aceitou o convite e pode editar o [seu espaço](${url}). Se não conseguir, está provavelmente com outra conta.`;
    }
    const { dados } = await github('GET', `${repo}/invitations?per_page=100`, { chave });
    const antigos = dados.filter(c => c.invitee?.login?.toLowerCase() === nome.toLowerCase());
    for (const c of antigos) await github('DELETE', `${repo}/invitations/${c.id}`, { chave, aceitar: [404] });
    const novo = await github('PUT', `${repo}/collaborators/${nome}`, { chave, corpo: { permission: 'push' } });
    if (novo.estado !== 201) return `@${nome} can edit [this space](${url}) now. / @${nome} já pode editar o [seu espaço](${url}).`;
    const antes = antigos.length ? `O convite anterior existia (${antigos[0].created_at?.slice(0, 10) || 'sem data'}${antigos[0].expired ? ', já expirado' : ''}), mas não tinha sido aceite.` : 'Não havia nenhum convite à espera.';
    return `✉️ @${nome}, here is a new invite: **[accept it here](${url}/invitations)**, signed in as \`${nome}\`. You don't need the email.

---

${antes} Enviei um novo: @${nome}, **[aceita-o aqui](${url}/invitations)**, com a conta \`${nome}\`. Não precisas do email.`;
}

async function remover(nome, chave) {
    const antes = JSON.parse(await readFile('aprovados.json', 'utf8')).pessoas;
    const certo = antes.find(p => p.toLowerCase() === nome.toLowerCase());
    if (!certo) throw new Aviso(`\`${nome}\` não está na lista de pessoas aprovadas.`);
    await mudarAprovados(pessoas => pessoas.filter(p => p !== certo));
    await atualizarPagina(chave);
    await github('DELETE', `repos/${ORGANIZACAO}/${certo}/collaborators/${certo}`, { chave, aceitar: [404] });
    // Um convite que ainda não foi aceite também deixa de valer.
    const { estado, dados } = await github('GET', `repos/${ORGANIZACAO}/${certo}/invitations`, { chave, aceitar: [404] });
    if (estado === 200) for (const c of dados) if (c.invitee?.login?.toLowerCase() === certo.toLowerCase()) await github('DELETE', `repos/${ORGANIZACAO}/${certo}/invitations/${c.id}`, { chave, aceitar: [404] });
    return `\`${certo}\` saiu do site e deixou de ter acesso. O repositório continua em https://github.com/${ORGANIZACAO}/${certo}. Se quiseres mesmo apagá-lo, é nas definições dele.`;
}

/** Esconde uma página, ou volta a mostrá-la. O repositório da pessoa não muda. */
async function mudarPagina(acao, pedida, denuncia) {
    const { projetos } = JSON.parse(await readFile('dados/estado.json', 'utf8'));
    const escondidas = JSON.parse(await readFile('aprovados.json', 'utf8')).projetos_bloqueados || [];
    // Numa denúncia, a página é a que lá vem escrita.
    const id = pedida || [...(denuncia || '').toLowerCase().matchAll(/[a-z0-9-]+\/[a-z0-9-]+/g)].map(m => m[0]).find(x => Object.hasOwn(projetos, x) || escondidas.includes(x));
    if (!id) throw new Aviso(`Diz qual é a página, por exemplo \`/${acao} maria/nome-da-pasta\`. Também podes colar o link dela.`);
    const nomes = [id, ...(projetos[id]?.antigos || [])];
    const estava = escondidas.filter(x => nomes.includes(x.toLowerCase()));
    const url = `https://buildbyus.github.io/p/${id}/`;
    if (acao === 'esconder') {
        if (!Object.hasOwn(projetos, id)) throw new Aviso(`Não há nenhuma página \`${id}\` no site. O nome é o que aparece no link, depois de \`/p/\`.`);
        if (estava.length) return `\`${id}\` já estava escondida.`;
        await mudarAprovados(lista => [...lista, id], 'projetos_bloqueados');
        return `\`${id}\` sai do site dentro de um ou dois minutos. O que a pessoa fez continua no repositório dela, e ela não recebe nenhum aviso.\n\nPara a voltar a mostrar: \`/mostrar ${id}\``;
    }
    if (!estava.length) throw new Aviso(`\`${id}\` não está escondida.`);
    await mudarAprovados(lista => lista.filter(x => !estava.includes(x)), 'projetos_bloqueados');
    return `\`${id}\` volta a aparecer dentro de um ou dois minutos: ${url}`;
}

export async function tratar({ evento, acao, numero, corpoDoPedido, autorDoPedido, titulo, quemEscreveu, texto, chave }) {
    const issue = `repos/${PRINCIPAL}/issues/${numero}`;
    const responder = corpo => github('POST', `${issue}/comments`, { corpo: { body: corpo } });

    if (evento === 'issues' && acao === 'opened') {
        if (!/^access request/i.test(titulo || '')) return 'nada';
        await responder(`Thanks! Your request will be looked at soon. You'll get an answer here. / Obrigado! O teu pedido vai ser visto em breve, e a resposta aparece aqui.

<sub>Para aprovar, um administrador responde \`/aprovar\`. Para recusar, basta fechar o pedido.</sub>`);
        return 'recebido';
    }
    if (evento !== 'issue_comment') return 'nada';
    const ordem = lerOrdem(texto);
    if (!ordem) return 'nada';
    const { estado, dados } = await github('GET', `repos/${PRINCIPAL}/collaborators/${quemEscreveu}/permission`, { aceitar: [403, 404] });
    if (estado !== 200 || dados.permission !== 'admin') { console.log(`${quemEscreveu} não é administrador.`); return 'sem permissão'; }

    try {
        if ('pagina' in ordem) {
            if (ordem.invalido) throw new Aviso(`Não percebi qual é a página. Escreve, por exemplo, \`/${ordem.acao} maria/nome-da-pasta\`.`);
            await responder(await mudarPagina(ordem.acao, ordem.pagina, corpoDoPedido));
            return ordem.acao;
        }
        if (!chave) throw new Aviso('Falta a chave `GESTAO_TOKEN` nos segredos deste repositório. Os passos estão [aqui](https://github.com/buildbyus/buildbyus.github.io/blob/main/MANUTENCAO.md#a-chave-das-aprovações).');
        if (ordem.invalido || (ordem.acao === 'remover' && !ordem.nome)) throw new Aviso('Escreve o nome no GitHub, por exemplo `/remover @maria`.');
        const nome = ordem.nome || autorDoPedido;
        await responder(await { aprovar, convite: convidar, remover }[ordem.acao](nome, chave));
        if (ordem.acao === 'aprovar') await github('PATCH', issue, { corpo: { state: 'closed', state_reason: 'completed' } });
        return ordem.acao;
    } catch (erro) {
        await responder(`⚠️ ${erro instanceof Aviso ? erro.message : 'Correu mal, e não sei porquê. Os pormenores estão no separador Actions.'}`);
        if (!(erro instanceof Aviso)) throw erro;
        process.exitCode = 1;
        return 'erro';
    }
}

if (process.env.GITHUB_EVENT_PATH && process.argv[1]?.endsWith('gerir.mjs')) {
    const e = JSON.parse(await readFile(process.env.GITHUB_EVENT_PATH, 'utf8'));
    console.log(await tratar({
        evento: process.env.GITHUB_EVENT_NAME, acao: e.action, numero: e.issue.number, titulo: e.issue.title, corpoDoPedido: e.issue.body, autorDoPedido: e.issue.user.login,
        quemEscreveu: e.sender.login, texto: e.comment?.body, chave: process.env.GESTAO_TOKEN
    }));
}
