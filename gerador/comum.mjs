import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { nomeGithub } from './ler.mjs';

export const CONTADOR = 'https://abacus.jasoncameron.dev';

/** O contador só aceita chaves até 64 caracteres. */
export function chaveVisitas(id) {
    const chave = id.replace('/', '.');
    return `buildbyus.github.io/${chave.length <= 64 ? chave : `${chave.slice(0, 50)}-${createHash('sha256').update(chave).digest('hex').slice(0, 12)}`}`;
}

const RASTO = /^(utm_\w+|fbclid|gclid|igshid|si|feature)$/i; // o que as apps juntam aos links quando se partilham

/** O que identifica um projeto é o link principal, o do primeiro botão. Devolve null se não der para comparar. */
export function chaveProjeto(links) {
    if (!links.length) return null;
    const url = new URL(links[0].url);
    const casa = url.host.toLowerCase().replace(/^www\./, '').replace(/\.(?=:|$)/, '');
    if (/(^|\.)(example\.(com|org|net)|localhost)(:\d+)?$/.test(casa)) return null; // o link que vem no modelo
    let caminho = url.pathname.replace(/\/(index\.html?)?$/i, '');
    if (casa === 'github.com') {
        if (!/^\/[^/]+\/[^/]/.test(caminho)) return null; // o perfil de alguém não é um projeto
        caminho = caminho.toLowerCase().replace(/\.git$/, '');
    }
    for (const nome of [...url.searchParams.keys()]) if (RASTO.test(nome)) url.searchParams.delete(nome);
    if (casa === 'youtu.be') return `youtube.com/watch?v=${caminho.slice(1)}`;
    if (/^(m\.)?youtube\.com$/.test(casa) && url.searchParams.get('v')) return `youtube.com/watch?v=${url.searchParams.get('v')}`;
    const procura = url.searchParams.toString();
    return casa + caminho + (procura && `?${procura}`);
}

/**
 * Liga as páginas de agora às que já se conheciam. lidos: [{ id, dono, nome, chave }], com a chave do link principal.
 * - Quem volta em menos de 30 dias não perde o lugar: basta uma vírgula fora do sítio para uma página sair do site.
 * - Se a pasta mudar de nome, a página nova fica com as visitas, o lugar e os favoritos da antiga, e o endereço antigo leva à nova.
 */
export function continuar(estado, lidos, agora) {
    const limite = new Date(Date.parse(agora) - 30 * 86_400_000).toISOString();
    const ids = new Set(lidos.map(p => p.id));
    const fora = Object.entries(estado.ausentes || {}).filter(([id, x]) => !ids.has(id) && x.saiu > limite);
    const sairam = Object.entries(estado.projetos).filter(([id]) => !ids.has(id)).map(([id, x]) => [id, { ...x, saiu: agora }]);
    const ausentes = new Map([...fora, ...sairam]);
    const contadores = new Set([...Object.entries(estado.projetos), ...ausentes].map(([id, x]) => x.contador || id));

    const mudouDeNome = p => {
        const candidatas = [...ausentes].filter(([id]) => id.split('/')[0] === p.id.split('/')[0]).map(([id, x]) => ({ id, x, nome: x.nome === p.nome, link: Boolean(p.chave) && x.chave === p.chave }));
        // Se desapareceu agora mesmo, chega o nome ou o link. Se já tinha saído antes, têm de ser os dois.
        const certa = candidatas.find(c => c.nome && c.link) || candidatas.find(c => c.x.saiu === agora && c.nome) || candidatas.find(c => c.x.saiu === agora && c.link);
        if (!certa) return null;
        ausentes.delete(certa.id);
        return { ...certa.x, contador: certa.x.contador || certa.id, antigos: [...(certa.x.antigos || []), certa.id] };
    };
    const projetos = {};
    for (const p of lidos) {
        const antes = estado.projetos[p.id] || (estado.ausentes?.[p.id]?.saiu > limite ? estado.ausentes[p.id] : null) || mudouDeNome(p);
        // Um nome de pasta que já foi de outra página não pode continuar a contagem dela.
        const contador = antes ? antes.contador || p.id : contadores.has(p.id) ? `${p.id}.${agora.replace(/\D/g, '').slice(0, 14)}` : p.id;
        projetos[p.id] = {
            desde: antes?.desde || agora, visitas: antes?.visitas || 0, aberturas: antes?.aberturas || 0, downloads: antes?.downloads ?? null,
            nome: p.nome, chave: p.chave, ...(contador !== p.id && { contador }), ...(antes?.antigos?.length && { antigos: antes.antigos })
        };
    }
    for (const x of Object.values(projetos)) if (x.antigos) x.antigos = [...new Set(x.antigos)].filter(id => !ids.has(id));
    return { projetos, ausentes: Object.fromEntries(ausentes) };
}

/**
 * Junta as páginas do mesmo projeto. Fica à frente a que foi publicada primeiro.
 * As da mesma pessoa ficam seguidas, e as pessoas pela ordem em que chegaram.
 */
export function juntar(paginas) {
    const porChave = new Map(), projetos = [];
    const ordem = [...paginas].sort((a, b) => a.desde.localeCompare(b.desde)); // com o mesmo dia, fica a ordem do aprovados.json
    for (const p of ordem) {
        const chave = chaveProjeto(p.links);
        const igual = chave && porChave.get(chave);
        if (igual) { igual.paginas.push(p); p.projeto = igual; continue; }
        p.projeto = { paginas: [p] };
        projetos.push(p.projeto);
        if (chave) porChave.set(chave, p.projeto);
    }
    for (const g of projetos) {
        const chegada = [...new Set(g.paginas.map(p => p.dono))];
        g.paginas.sort((a, b) => chegada.indexOf(a.dono) - chegada.indexOf(b.dono));
        g.visitas = g.paginas.reduce((soma, p) => soma + p.visitas, 0);
        // Duas páginas com o mesmo código têm os mesmos downloads: só contam uma vez.
        const porRepo = new Map(g.paginas.filter(p => p.downloads !== null).map(p => [p.repositorio?.toLowerCase(), p.downloads]));
        g.downloads = porRepo.size ? [...porRepo.values()].reduce((a, b) => a + b) : null;
        const vistas = new Set();
        g.pessoas = g.paginas.flatMap(p => p.pessoas).filter(x => {
            const quem = (x.github || x.nome).toLowerCase();
            return !vistas.has(quem) && vistas.add(quem);
        });
        g.tags = [...new Set(g.paginas.flatMap(p => p.tags))];
    }
    return projetos;
}

export async function lerAprovados(caminho = 'aprovados.json') {
    let dados;
    try { dados = JSON.parse(await readFile(caminho, 'utf8')); } catch (erro) { throw new Error(`O aprovados.json tem um erro de escrita: ${erro.message}`); }
    const lista = campo => Array.isArray(dados[campo]) ? dados[campo].filter(x => typeof x === 'string').map(x => x.trim()) : [];
    return {
        pessoas: lista('pessoas').map(nomeGithub).filter(Boolean),
        bloqueados: new Set(lista('projetos_bloqueados').map(x => x.toLowerCase())),
        naoMencionar: new Set(lista('nao_mencionar').map(x => x.replace(/^@/, '').toLowerCase()))
    };
}
