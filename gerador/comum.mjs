import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { nomeGithub } from './ler.mjs';

export const CONTADOR = 'https://abacus.jasoncameron.dev';

/** O contador só aceita chaves até 64 caracteres. */
export function chaveVisitas(id) {
    const chave = id.replace('/', '.');
    return `buildbyus.github.io/${chave.length <= 64 ? chave : `${chave.slice(0, 50)}-${createHash('sha256').update(chave).digest('hex').slice(0, 12)}`}`;
}

/** O que identifica um projeto é o link principal, o do primeiro botão. Devolve null se não der para comparar. */
export function chaveProjeto(links) {
    if (!links.length) return null;
    const url = new URL(links[0].url);
    const casa = url.host.toLowerCase().replace(/^www\./, '');
    if (/(^|\.)(example\.(com|org|net)|localhost)(:\d+)?$/.test(casa)) return null; // o link que vem no modelo
    if (casa === 'github.com' && /^\/[^/]*\/?$/.test(url.pathname)) return null; // o perfil de alguém não é um projeto
    return casa + url.pathname.replace(/\/(index\.html?)?$/i, '') + url.search;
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
