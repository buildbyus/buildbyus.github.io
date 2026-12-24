import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { nomeGithub } from './ler.mjs';

export const CONTADOR = 'https://abacus.jasoncameron.dev';

/** O contador só aceita chaves até 64 caracteres. */
export function chaveVisitas(id) {
    const chave = id.replace('/', '.');
    return `buildbyus.github.io/${chave.length <= 64 ? chave : `${chave.slice(0, 50)}-${createHash('sha256').update(chave).digest('hex').slice(0, 12)}`}`;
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
