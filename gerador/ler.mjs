// Lê e verifica a pasta de uma pessoa. Nada do que lá está é de confiança: o que não passar aqui não vai para o site.
import { lstat, readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { hashtag } from './hashtags.mjs';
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

const lingua = valor => /^[a-z]{2,3}(-[a-z0-9]{2,8})*$/i.test(valor || '') ? String(valor).toLowerCase().split('-')[0] : null;

// Os ficheiros podem ser escritos em inglês ou em português. Por dentro usam-se os nomes portugueses.
const FICHEIROS = { projeto: ['project.json', 'projeto.json'], perfil: ['profile.json', 'perfil.json'] };
const CAMPOS = { publish: 'publicar', name: 'nome', description: 'descricao', language: 'lingua', color: 'cor', colour: 'cor', pattern: 'padrao', font: 'letra', cover: 'capa', repository: 'repositorio', part_of: 'parte_de', people: 'pessoas', role: 'papel', text: 'texto', about: 'sobre' };
const VALORES = { plain: 'liso', stripes: 'riscas', dots: 'bolinhas', gingham: 'xadrez', serif: 'serifa', rounded: 'redonda', mono: 'maquina' };
const comNomes = dados => Object.fromEntries(Object.entries(dados && typeof dados === 'object' ? dados : {}).map(([k, v]) => [Object.hasOwn(CAMPOS, k) ? CAMPOS[k] : k, v]));

/** Um texto simples ou { "en": ..., "pt": ... }. Devolve sempre { língua: texto }. */
function versoes(valor, maximo, base) {
    const pares = valor && typeof valor === 'object' && !Array.isArray(valor) ? Object.entries(valor).map(([l, t]) => [lingua(l), texto(t, maximo)]) : [[base, texto(valor, maximo)]];
    return Object.fromEntries(pares.filter(([l, t]) => l && t).slice(0, 12));
}
const temTexto = v => Object.keys(v).length > 0;
export const primeiro = v => v.en || Object.values(v)[0] || '';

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
    if (f.tamanho > 100_000) return avisar(`${nome} is too big.`, `${nome} é demasiado grande.`), null;
    const cru = (await readFile(f.caminho, 'utf8')).replace(/^\uFEFF/, '');
    try {
        const dados = JSON.parse(cru);
        if (dados && typeof dados === 'object' && !Array.isArray(dados)) return comNomes(dados);
        avisar(`${nome} must start with { and end with }.`, `${nome} tem de começar com { e acabar com }.`);
    } catch (erro) {
        const posicao = Number(/position (\d+)/.exec(erro.message)?.[1]);
        const linha = Number(/line (\d+)/.exec(erro.message)?.[1]) || (posicao >= 0 ? cru.slice(0, posicao).split('\n').length : 0);
        avisar(`${nome} has a typing mistake${linha ? ` near line ${linha}` : ''}. Check that there is a comma between lines, none after the last one, and that every quote is closed.`,
            `${nome} tem um erro de escrita${linha ? ` perto da linha ${linha}` : ''}. Confirma se há vírgulas entre todas as linhas, nenhuma depois da última, e se todas as aspas fecham.`);
    }
    return null;
}

function lerLinks(lista, base, avisar) {
    if (lista === undefined) return [];
    if (!Array.isArray(lista)) return avisar('"links" must be a list, between [ and ].', '"links" tem de ser uma lista, entre [ e ].'), [];
    return lista.slice(0, LIMITES.links).flatMap(cru => {
        const link = comNomes(cru);
        const url = linkSeguro(link.url);
        const rotulo = versoes(link.texto, 40, base);
        if (url && temTexto(rotulo)) return [{ texto: rotulo, url }];
        const qual = texto(primeiro(rotulo) || link.url, 40) || '?';
        avisar(`A link was ignored: it needs a "text" and a "url" starting with https:// (${qual}).`, `Um link foi ignorado: precisa de "texto" e de um "url" que comece por https:// (${qual}).`);
        return [];
    });
}

function lerPessoas(lista, base, avisar) {
    if (lista === undefined) return [];
    if (!Array.isArray(lista)) return avisar('"people" must be a list, between [ and ].', '"pessoas" tem de ser uma lista, entre [ e ].'), [];
    if (lista.length > LIMITES.pessoas) avisar(`Only the first ${LIMITES.pessoas} people are shown.`, `Só se mostram as primeiras ${LIMITES.pessoas} pessoas.`);
    return lista.slice(0, LIMITES.pessoas).flatMap(pessoa => {
        const dados = typeof pessoa === 'string' ? { github: pessoa } : comNomes(pessoa);
        const github = nomeGithub(dados.github);
        const nome = texto(dados.nome, 50);
        if (!github && !nome) return avisar('A person was ignored: they need "github" or "name".', 'Uma pessoa foi ignorada: precisa de "github" ou de "nome".'), [];
        return [{ github, nome, papel: versoes(dados.papel, 40, base), link: github ? null : linkSeguro(dados.link) }];
    });
}

async function lerProjeto(pasta, nomePasta, dono, json, avisar) {
    const dados = await lerJson(pasta, json, avisar);
    if (!dados) return null;
    if (dados.publicar === false) return null;
    const base = lingua(dados.lingua) || (json === 'project.json' ? 'en' : 'pt');
    if (dados.lingua && !lingua(dados.lingua)) avisar('"language" must be a code such as "en" or "pt".', '"lingua" tem de ser um código, como "pt" ou "en".');
    const nome = texto(dados.nome, LIMITES.nome);
    if (!nome) return avisar(`"name" is missing in ${json}.`, `Falta o "nome" no ${json}.`), null;

    const imagens = new Map();
    const juntarImagem = async caminho => {
        if (imagens.has(caminho)) return true;
        const curto = texto(caminho, 80);
        const f = IMAGENS.test(caminho) ? await ficheiro(pasta, caminho) : null;
        if (!f) return avisar(`Image "${curto}" not found. Check the name, including capital letters. It can be png, jpg, webp, gif or avif.`, `Não encontrei a imagem "${curto}". Confirma o nome, com maiúsculas e minúsculas iguais. Servem png, jpg, webp, gif e avif.`), false;
        if (f.tamanho > LIMITES.imagem) return avisar(`Image "${curto}" is over 8 MB.`, `A imagem "${curto}" passa dos 8 MB.`), false;
        if (imagens.size >= LIMITES.imagens) return avisar(`Only the first ${LIMITES.imagens} images are used.`, `Só se usam as primeiras ${LIMITES.imagens} imagens.`), false;
        imagens.set(caminho, f.caminho);
        return true;
    };

    const capa = dados.capa && await juntarImagem(String(dados.capa)) ? String(dados.capa) : null;
    // page.md está na língua do projeto; page.fr.md, por exemplo, é a versão em francês.
    const paginas = {};
    for (const { name } of (await readdir(pasta, { withFileTypes: true })).filter(x => x.isFile()).slice(0, 200)) {
        const m = /^(page|pagina)(?:\.([a-z]{2,3}))?\.md$/.exec(name);
        const codigo = m && (m[2] || base);
        if (!m || paginas[codigo] || Object.keys(paginas).length >= 12) continue;
        const f = await ficheiro(pasta, name);
        if (f?.tamanho > LIMITES.pagina) { avisar(`${name} is too big (50 KB at most).`, `O ${name} é demasiado grande (máximo 50 KB).`); continue; }
        const conteudo = f ? await readFile(f.caminho, 'utf8') : '';
        if (conteudo.trim()) paginas[codigo] = conteudo;
        for (const x of conteudo.matchAll(/!\[[^\]]*\]\(([^)\s]+)\)/g)) await juntarImagem(x[1]);
    }

    const cor = /^#[0-9a-f]{6}$/i.test(dados.cor) ? dados.cor.toLowerCase() : corDe(nome);
    if (dados.cor && cor !== String(dados.cor).toLowerCase()) avisar('"color" must look like #1f7a8c. Another one was used.', '"cor" tem de ser do tipo #1f7a8c. Usei outra.');
    const escolher = (campo, ingles, opcoes) => {
        const valor = Object.hasOwn(VALORES, String(dados[campo])) ? VALORES[dados[campo]] : dados[campo];
        if (!valor) return opcoes[0];
        if (opcoes.includes(valor)) return valor;
        const traduzidas = opcoes.map(o => Object.keys(VALORES).find(k => VALORES[k] === o) || o);
        avisar(`"${ingles}" can only be: ${traduzidas.join(', ')}.`, `"${campo}" só pode ser: ${opcoes.join(', ')}.`);
        return opcoes[0];
    };
    const repositorio = /^[a-z0-9-]{1,39}\/[\w.-]{1,100}$/i.test(dados.repositorio || '') ? dados.repositorio : null;
    if (dados.repositorio && !repositorio) avisar('"repository" must look like owner/name, without https://github.com/.', '"repositorio" tem de ser do tipo dono/nome, sem https://github.com/.');

    const pessoas = lerPessoas(dados.pessoas, base, avisar);
    if (!pessoas.some(p => p.github?.toLowerCase() === dono.toLowerCase())) pessoas.unshift({ github: dono, nome: '', papel: {}, link: null });
    const tags = Array.isArray(dados.tags) ? [...new Set(dados.tags.map(t => hashtag(texto(t, LIMITES.tag))).filter(Boolean))].slice(0, LIMITES.tags) : [];

    return {
        dono, slug: slug(nomePasta), nome, lingua: base, descricao: versoes(dados.descricao, LIMITES.descricao, base), tags, cor,
        padrao: escolher('padrao', 'pattern', PADROES), letra: escolher('letra', 'font', LETRAS),
        links: lerLinks(dados.links, base, avisar), parteDe: typeof dados.parte_de === 'string' && slug(dados.parte_de) || null, repositorio, pessoas, capa, paginas, imagens
    };
}

/** O primeiro destes ficheiros que exista na pasta. */
async function qual(pasta, nomes) {
    for (const nome of nomes) if (await ficheiro(pasta, nome)) return nome;
    return null;
}

/** Devolve { perfil, projetos, avisos }. dono é o nome no GitHub, que é também o nome do repo. */
export async function lerPessoa(pasta, dono) {
    const avisos = [];
    const avisarDe = onde => (en, pt) => { avisos.push({ onde, mensagem: { en, pt } }); };
    const jsonPerfil = await qual(pasta, FICHEIROS.perfil) || FICHEIROS.perfil[0];
    const perfilCru = await lerJson(pasta, jsonPerfil, avisarDe(jsonPerfil)) || {};
    const base = lingua(perfilCru.lingua) || (jsonPerfil === 'profile.json' ? 'en' : 'pt');
    const perfil = { github: dono, nome: texto(perfilCru.nome, 50), sobre: versoes(perfilCru.sobre, 300, base), links: lerLinks(perfilCru.links, base, avisarDe(jsonPerfil)) };
    const projetos = [];
    const pastas = (await readdir(pasta, { withFileTypes: true })).filter(e => e.isDirectory() && !/^[._]/.test(e.name)).map(e => e.name).sort();
    for (const nome of pastas) {
        const avisar = avisarDe(nome);
        const json = await qual(path.join(pasta, nome), FICHEIROS.projeto);
        if (!json) continue;
        if (!slug(nome)) { avisar('The folder name needs letters or numbers.', 'O nome da pasta precisa de letras ou números.'); continue; }
        if (projetos.length >= LIMITES.projetos) { avisar(`Only ${LIMITES.projetos} projects per person are shown.`, `Só se mostram ${LIMITES.projetos} projetos por pessoa.`); break; }
        const projeto = await lerProjeto(path.join(pasta, nome), nome, dono, json, avisar);
        if (!projeto) continue;
        if (projetos.some(p => p.slug === projeto.slug)) { avisar('Another folder has almost the same name.', 'Já há outra pasta com um nome quase igual.'); continue; }
        projetos.push(projeto);
    }
    return { perfil, projetos, avisos };
}
