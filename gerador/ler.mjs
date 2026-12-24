// Lê e verifica a pasta de uma pessoa. Nada do que lá está é de confiança: o que não passar aqui não vai para o site.
import { lstat, readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { linkSeguro } from './markdown.mjs';

export const PADROES = ['liso', 'riscas', 'bolinhas', 'xadrez'];
export const LETRAS = ['normal', 'serifa', 'redonda', 'maquina'];
export const LIMITES = { projetos: 50, nome: 50, descricao: 140, tags: 6, tag: 24, links: 8, pessoas: 40, pagina: 50_000, imagem: 8 * 1024 * 1024, imagens: 20 };
const IMAGENS = /\.(png|jpe?g|webp|gif|avif)$/i;
const CORES = ['#b23a48', '#2e6f57', '#2f5d8a', '#c8791b', '#6a4c93', '#1f7a8c', '#8a4f2a'];

export const slug = texto => String(texto).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40).replace(/-+$/, '');
export const nomeGithub = nome => typeof nome === 'string' && /^@?[a-z0-9](?:[a-z0-9-]{0,38})$/i.test(nome.trim()) ? nome.trim().replace(/^@/, '') : null;
const texto = (valor, maximo) => typeof valor === 'string' || typeof valor === 'number' ? String(valor).replace(/[\u0000-\u001f\u007f\u200e\u200f\u202a-\u202e\u2066-\u2069]+/g, ' ').trim().slice(0, maximo) : '';
const corDe = nome => CORES[[...nome].reduce((soma, c) => soma + c.codePointAt(0), 0) % CORES.length];

/** Ficheiro normal dentro da pasta. Recusa atalhos (symlinks), que podiam apontar para fora dela. */
async function ficheiro(pasta, caminho) {
    const partes = String(caminho).replace(/^\.\//, '').split('/');
    if (partes.some(p => !p || p === '..' || p === '.' || p.includes('\\') || p.includes('\0'))) return null;
    let atual = pasta;
    for (const [n, parte] of partes.entries()) {
        atual = path.join(atual, parte);
        const info = await lstat(atual).catch(() => null);
        if (!info || info.isSymbolicLink() || (n === partes.length - 1 ? !info.isFile() : !info.isDirectory())) return null;
        if (n === partes.length - 1) return { caminho: atual, tamanho: info.size };
    }
    return null;
}

async function lerJson(pasta, nome, avisar) {
    const f = await ficheiro(pasta, nome);
    if (!f) return null;
    if (f.tamanho > 100_000) return avisar(`${nome} é demasiado grande.`), null;
    const cru = (await readFile(f.caminho, 'utf8')).replace(/^\uFEFF/, '');
    try {
        const dados = JSON.parse(cru);
        if (dados && typeof dados === 'object' && !Array.isArray(dados)) return dados;
        avisar(`${nome} tem de começar com { e acabar com }.`);
    } catch (erro) {
        const posicao = Number(/position (\d+)/.exec(erro.message)?.[1]);
        const linha = Number(/line (\d+)/.exec(erro.message)?.[1]) || (posicao >= 0 ? cru.slice(0, posicao).split('\n').length : 0);
        avisar(`${nome} tem um erro de escrita${linha ? ` perto da linha ${linha}` : ''}. Confirma se há vírgulas entre todas as linhas, nenhuma depois da última, e se todas as aspas fecham.`);
    }
    return null;
}

function lerLinks(lista, avisar) {
    if (lista === undefined) return [];
    if (!Array.isArray(lista)) return avisar('"links" tem de ser uma lista, entre [ e ].'), [];
    return lista.slice(0, LIMITES.links).flatMap(link => {
        const url = linkSeguro(link?.url);
        const rotulo = texto(link?.texto, 40);
        if (url && rotulo) return [{ texto: rotulo, url }];
        avisar(`Um link foi ignorado: precisa de "texto" e de um "url" que comece por https:// (${texto(link?.texto || link?.url, 40) || 'vazio'}).`);
        return [];
    });
}

function lerPessoas(lista, avisar) {
    if (lista === undefined) return [];
    if (!Array.isArray(lista)) return avisar('"pessoas" tem de ser uma lista, entre [ e ].'), [];
    if (lista.length > LIMITES.pessoas) avisar(`Só se mostram as primeiras ${LIMITES.pessoas} pessoas.`);
    return lista.slice(0, LIMITES.pessoas).flatMap(pessoa => {
        const dados = typeof pessoa === 'string' ? { github: pessoa } : pessoa || {};
        const github = nomeGithub(dados.github);
        const nome = texto(dados.nome, 50);
        if (!github && !nome) return avisar('Uma pessoa foi ignorada: precisa de "github" ou de "nome".'), [];
        return [{ github, nome, papel: texto(dados.papel, 40), link: github ? null : linkSeguro(dados.link) }];
    });
}

async function lerProjeto(pasta, nomePasta, dono, avisar) {
    const dados = await lerJson(pasta, 'projeto.json', avisar);
    if (!dados) return null;
    if (dados.publicar === false) return null;
    const nome = texto(dados.nome, LIMITES.nome);
    if (!nome) return avisar('Falta o "nome" no projeto.json.'), null;

    const imagens = new Map();
    const juntarImagem = async caminho => {
        if (imagens.has(caminho)) return true;
        const f = IMAGENS.test(caminho) ? await ficheiro(pasta, caminho) : null;
        if (!f) return avisar(`Não encontrei a imagem "${texto(caminho, 80)}". Confirma o nome, com maiúsculas e minúsculas iguais. Servem png, jpg, webp, gif e avif.`), false;
        if (f.tamanho > LIMITES.imagem) return avisar(`A imagem "${caminho}" passa dos 8 MB.`), false;
        if (imagens.size >= LIMITES.imagens) return avisar(`Só se usam as primeiras ${LIMITES.imagens} imagens.`), false;
        imagens.set(caminho, f.caminho);
        return true;
    };

    const capa = dados.capa && await juntarImagem(String(dados.capa)) ? String(dados.capa) : null;
    let pagina = '';
    const f = await ficheiro(pasta, 'pagina.md');
    if (f && f.tamanho > LIMITES.pagina) avisar('O pagina.md é demasiado grande (máximo 50 KB).');
    else if (f) pagina = await readFile(f.caminho, 'utf8');
    for (const m of pagina.matchAll(/!\[[^\]]*\]\(([^)\s]+)\)/g)) await juntarImagem(m[1]);

    const cor = /^#[0-9a-f]{6}$/i.test(dados.cor) ? dados.cor.toLowerCase() : corDe(nome);
    if (dados.cor && cor !== String(dados.cor).toLowerCase()) avisar('"cor" tem de ser do tipo #1f7a8c. Usei outra.');
    const escolher = (campo, opcoes) => {
        if (dados[campo] === undefined || opcoes.includes(dados[campo])) return dados[campo] || opcoes[0];
        avisar(`"${campo}" só pode ser: ${opcoes.join(', ')}.`);
        return opcoes[0];
    };
    const repositorio = /^[a-z0-9-]{1,39}\/[\w.-]{1,100}$/i.test(dados.repositorio || '') ? dados.repositorio : null;
    if (dados.repositorio && !repositorio) avisar('"repositorio" tem de ser do tipo dono/nome, sem https://github.com/.');

    const pessoas = lerPessoas(dados.pessoas, avisar);
    if (!pessoas.some(p => p.github?.toLowerCase() === dono.toLowerCase())) pessoas.unshift({ github: dono, nome: '', papel: '', link: null });
    const tags = Array.isArray(dados.tags) ? [...new Set(dados.tags.map(t => texto(t, LIMITES.tag).normalize('NFC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '')).filter(Boolean))].slice(0, LIMITES.tags) : [];

    return {
        dono, slug: slug(nomePasta), nome, descricao: texto(dados.descricao, LIMITES.descricao), tags, cor,
        padrao: escolher('padrao', PADROES), letra: escolher('letra', LETRAS),
        links: lerLinks(dados.links, avisar), repositorio, pessoas, capa, pagina, imagens
    };
}

/** Devolve { perfil, projetos, avisos }. dono é o nome no GitHub, que é também o nome do repo. */
export async function lerPessoa(pasta, dono) {
    const avisos = [];
    const perfilCru = await lerJson(pasta, 'perfil.json', m => avisos.push({ onde: 'perfil.json', mensagem: m })) || {};
    const perfil = {
        github: dono, nome: texto(perfilCru.nome, 50), sobre: texto(perfilCru.sobre, 300),
        links: lerLinks(perfilCru.links, m => avisos.push({ onde: 'perfil.json', mensagem: m }))
    };
    const projetos = [];
    const pastas = (await readdir(pasta, { withFileTypes: true })).filter(e => e.isDirectory() && !/^[._]/.test(e.name)).map(e => e.name).sort();
    for (const nome of pastas) {
        const avisar = mensagem => { avisos.push({ onde: nome, mensagem }); };
        if (!await ficheiro(path.join(pasta, nome), 'projeto.json')) continue;
        if (!slug(nome)) { avisar('O nome da pasta precisa de letras ou números.'); continue; }
        if (projetos.length >= LIMITES.projetos) { avisar(`Só se mostram ${LIMITES.projetos} projetos por pessoa.`); break; }
        const projeto = await lerProjeto(path.join(pasta, nome), nome, dono, avisar);
        if (!projeto) continue;
        if (projetos.some(p => p.slug === projeto.slug)) { avisar('Já há outra pasta com um nome quase igual.'); continue; }
        projetos.push(projeto);
    }
    return { perfil, projetos, avisos };
}
