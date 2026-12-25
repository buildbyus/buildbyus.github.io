// Vê que repos mudaram e, se for preciso, vai buscá-los todos para a pasta repos/.
//   node gerador/buscar.mjs          só vai buscar se houver alterações
//   node gerador/buscar.mjs --tudo   vai buscar sempre e atualiza as visitas e os downloads
import { execFile } from 'node:child_process';
import { appendFile, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { promisify } from 'node:util';
import { lerPessoa } from './ler.mjs';
import { chaveProjeto, chaveVisitas, continuar, CONTADOR, lerAprovados } from './comum.mjs';

const ORGANIZACAO = 'buildbyus';
const executar = promisify(execFile);
const espera = ms => new Promise(r => setTimeout(r, ms));

async function github(caminho) {
    const cabecalhos = { Accept: 'application/vnd.github+json', 'User-Agent': ORGANIZACAO };
    if (process.env.GITHUB_TOKEN) cabecalhos.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
    const r = await fetch(`https://api.github.com/${caminho}`, { headers: cabecalhos, signal: AbortSignal.timeout(30_000) });
    if (!r.ok) throw Object.assign(new Error(`GitHub respondeu ${r.status} a ${caminho}`), { status: r.status });
    return r.json();
}

const { pessoas } = await lerAprovados();
const estado = JSON.parse(await readFile('dados/estado.json', 'utf8'));
const agora = new Date().toISOString(); // com a hora, para se saber quem publicou primeiro
// O agendamento diário do GitHub às vezes não corre: ao fim de um dia, a primeira verificação atualiza tudo.
const tudo = process.argv.includes('--tudo') || !(Date.parse(agora) - Date.parse(estado.completo) < 86_400_000);

const publicos = new Map();
for (let pagina = 1; ; pagina++) {
    const lista = await github(`orgs/${ORGANIZACAO}/repos?type=public&per_page=100&page=${pagina}`);
    for (const repo of lista) publicos.set(repo.name.toLowerCase(), repo);
    if (lista.length < 100) break;
}
const repos = {};
for (const pessoa of pessoas) {
    const repo = publicos.get(pessoa.toLowerCase());
    if (repo?.size > 300_000) console.log(`::warning::O repo ${pessoa} passa dos 300 MB e ficou de fora.`);
    else if (repo) repos[repo.name] = repo.pushed_at;
    else console.log(`::warning::Não há nenhum repo público chamado ${pessoa}.`);
}

const mudou = tudo || JSON.stringify(repos) !== JSON.stringify(estado.repos);
if (process.env.GITHUB_OUTPUT) await appendFile(process.env.GITHUB_OUTPUT, `mudou=${mudou}\n`);
console.log(mudou ? 'Há alterações.' : 'Nada mudou.');

if (mudou) {
    await rm('repos', { recursive: true, force: true });
    await mkdir('repos');
    for (const nome of Object.keys(repos)) {
        await executar('git', ['-c', 'core.symlinks=false', 'clone', '--quiet', '--depth', '1', `https://github.com/${ORGANIZACAO}/${nome}.git`, `repos/${nome}`], { timeout: 120_000, env: { ...process.env, GIT_TERMINAL_PROMPT: '0', GIT_LFS_SKIP_SMUDGE: '1' } });
    }

    const lidos = [];
    for (const nome of Object.keys(repos)) {
        for (const projeto of (await lerPessoa(`repos/${nome}`, nome)).projetos) {
            lidos.push({ id: `${nome.toLowerCase()}/${projeto.slug}`, nome: projeto.nome, chave: chaveProjeto(projeto.links), projeto });
        }
    }
    const { projetos, ausentes } = continuar(estado, lidos, agora);
    for (const { id, projeto } of lidos) {
        const p = projetos[id];
        if (!projeto.repositorio) p.downloads = null;
        if (!tudo && estado.projetos[id]) continue;
        const contador = p.contador || id;
        if (projeto.repositorio) p.downloads = await downloads(projeto.repositorio, p.downloads);
        p.visitas = await contagem(contador, p.visitas);
        if (projeto.links.length) p.aberturas = await contagem(`${contador}.open`, p.aberturas);
    }
    await writeFile('dados/estado.json', `${JSON.stringify({ completo: tudo ? agora : estado.completo, repos, projetos, ausentes }, null, 2)}\n`);
}

/** Soma dos downloads dos ficheiros anexados às releases. null se não houver nenhum. */
async function downloads(repositorio, anterior) {
    try {
        let total = 0, ficheiros = 0;
        for (let pagina = 1; pagina <= 5; pagina++) {
            const releases = await github(`repos/${repositorio}/releases?per_page=100&page=${pagina}`);
            for (const { assets } of releases) for (const a of assets) { total += a.download_count; ficheiros++; }
            if (releases.length < 100) break;
        }
        return ficheiros ? total : null;
    } catch (erro) {
        console.log(`::warning::Downloads de ${repositorio}: ${erro.message}`);
        return erro.status === 404 ? null : anterior;
    }
}

/** Se o contador falhar, ou recomeçar do zero, fica o número que já tínhamos. */
async function contagem(id, anterior) {
    await espera(400); // o contador aceita 30 pedidos por cada 10 segundos
    try {
        const r = await fetch(`${CONTADOR}/get/${chaveVisitas(id)}`, { signal: AbortSignal.timeout(10_000) });
        const { value } = await r.json();
        return r.ok && Number.isInteger(value) ? Math.max(value, anterior) : anterior;
    } catch { return anterior; }
}
