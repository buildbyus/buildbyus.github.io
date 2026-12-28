// Gera o site todo para a pasta publico/, a partir de repos/, aprovados.json e dados/estado.json.
import { createHash } from 'node:crypto';
import { cp, mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import sharp from 'sharp';
import { chaveVisitas, CONTADOR, juntar, lerAprovados } from './comum.mjs';
import { formasDe, grupoDe, nomeEm, textosDas } from './hashtags.mjs';
import { lerPessoa, primeiro } from './ler.mjs';
import { formatar, LINGUAS, TEXTOS } from './linguas.mjs';
import { escapar as e, markdown } from './markdown.mjs';

const SITE = 'https://buildbyus.github.io';
const PRINCIPAL = 'https://github.com/buildbyus/buildbyus.github.io';

// O HTML sai em inglês, e cada texto leva a sua chave para o lingua.js o trocar pela língua de quem visita.
const ingles = (chave, vars) => formatar(TEXTOS.en[chave], 'en', vars);
const comVars = vars => vars ? ` data-vars="${e(JSON.stringify(vars))}"` : '';
const t = (etiqueta, chave, vars, atributos = '') => `<${etiqueta}${atributos && ` ${atributos}`} data-t="${chave}"${comVars(vars)}>${e(ingles(chave, vars))}</${etiqueta}>`;
const rotulo = (chave, vars) => `aria-label="${e(ingles(chave, vars))}" data-t-rotulo="${chave}"${comVars(vars)}`;
const nomeTag = id => `#<span${nomeEm(id, 'pt') !== id || nomeEm(id, 'en') !== id || grupoDe(id) !== 'outras' ? ` data-t="tag:${e(id)}"` : ''} translate="no">${e(nomeEm(id, 'en'))}</span>`;
/** Texto escrito por uma pessoa, em uma ou mais línguas. Sem JavaScript aparece em inglês, se houver. */
function versoes(textos, etiqueta = 'span', formato = e) {
    const pares = Object.entries(textos);
    const um = ([lingua, texto], escondida) => `<${etiqueta} lang="${lingua}"${escondida ? ' hidden' : ''}>${formato(texto)}</${etiqueta}>`;
    if (pares.length < 2) return pares.map(p => um(p)).join('');
    const mostrar = textos.en ? 'en' : pares[0][0];
    return `<${etiqueta} data-versoes>${pares.map(p => um(p, p[0] !== mostrar)).join('')}</${etiqueta}>`;
}
const simples = t => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
// Vai no endereço: quem tem a versão antiga guardada no browser não a pode juntar a uma página nova.
const ENDERECOS = { css: '', lingua: '' };
const versao = texto => createHash('sha256').update(texto).digest('hex').slice(0, 10);
const foto = (github, tamanho) => `https://github.com/${encodeURIComponent(github)}.png?size=${tamanho}`;

/** Preto ou branco, o que se ler melhor por cima da cor. */
export function tinta(cor) {
    const [r, g, b] = [1, 3, 5].map(i => parseInt(cor.slice(i, i + 2), 16) / 255).map(v => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
    const luz = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    return 1.05 / (luz + 0.05) >= (luz + 0.05) / 0.05 ? '#ffffff' : '#000000';
}
const corDe = nome => ['#8f2f3b', '#2e6f57', '#2f5d8a', '#6a4c93', '#1f6b7a', '#8a4f2a'][[...nome.toLowerCase()].reduce((soma, c) => soma + c.codePointAt(0), 0) % 6];
const estilo = p => `--cor:${p.cor};--tinta:${tinta(p.cor)}${tinta(p.cor) === '#000000' ? ';--ponto:#00000099' : ''}`;

const ICONES = {inicio: 'M4 11l8-7 8 7v9h-5.5v-6h-5v6H4z', projetos: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z', pessoas: 'M12 11.5a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 20.5c.6-4 3.800-6 8-6s7.400 2 8 6z', participar: 'M12 4v16M4 12h16'};

/** titulo é uma chave dos textos; nome é um título que não se traduz. */
function pagina({ titulo, nome, descricao, caminho, corpo, atual = '', imagem = '/og.jpg', classe = '' }) {
    const nav = [['/', 'inicio'], ['/projects/', 'projetos'], ['/people/', 'pessoas'], ['/join/', 'participar']];
    const completo = titulo || nome ? `${nome || ingles(titulo)} | Build By Us` : 'Build By Us';
    return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' https://github.com https://avatars.githubusercontent.com; font-src 'self'; connect-src 'self' ${CONTADOR}; frame-src https://www.youtube-nocookie.com; base-uri 'none'; form-action 'self'">
<title${titulo ? ` data-titulo="${titulo}"` : ''}>${e(completo)}</title>
<meta name="description" content="${e(descricao)}">
<meta property="og:title" content="${e(completo)}">
<meta property="og:description" content="${e(descricao)}">
<meta property="og:image" content="${SITE}${imagem}">
<meta property="og:url" content="${SITE}${caminho}">
<meta property="og:type" content="website">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#1e3550">
<link rel="icon" href="/icone.svg" type="image/svg+xml">
<link rel="preload" href="/fontes/bricolage-grotesque-latin-opsz-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/site.css?v=${ENDERECOS.css}">
<link rel="expect" href="#fim" blocking="render">
<script src="/lingua.js?v=${ENDERECOS.lingua}"></script>
<script src="/passagem.js"></script>
<script src="/site.js" type="module"></script>
</head>
<body${classe ? ` class="${classe}"` : ''}>
${t('a', 'saltar', null, 'class="saltar" href="#conteudo"')}
<header class="topo">
<a class="marca" href="/" translate="no"><img src="/icone.svg" alt="" width="32" height="32"> Build By Us</a>
<nav ${rotulo('principal')}>${nav.map(([url, chave]) => `<a href="${url}"${chave === atual ? ' aria-current="page"' : ''}><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="${ICONES[chave]}"/></svg>${t('span', chave)}</a>`).join('')}</nav>
</header>
<main id="conteudo">
${corpo}
</main>
<footer class="rodape">
${t('p', 'de_quem_fez')}
<p>${t('a', 'codigo_site', null, `href="${PRINCIPAL}"`)} ${t('a', 'denunciar', null, `href="${PRINCIPAL}/issues/new?template=denunciar.yml"`)} ${t('a', 'avisos', null, 'href="/notices/"')}</p>
<label class="lingua">${t('span', 'lingua')} <select id="lingua">${t('option', 'automatica', null, 'value=""')}${Object.entries(LINGUAS).map(([codigo, nome]) => `<option value="${codigo}" lang="${codigo}" translate="no">${nome}</option>`).join('')}</select></label>
</footer>
<fim-da-pagina id="fim"></fim-da-pagina>
</body>
</html>
`;
}

/** Os endereços antigos, em português, continuam a funcionar. */
const desvio = para => `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="robots" content="noindex"><meta http-equiv="refresh" content="0; url=${para}"><title>Build By Us</title></head><body><a href="${para}">Build By Us</a></body></html>\n`;

export async function gerar({ repos = 'repos', saida = 'publico', aprovados = 'aprovados.json', estado = 'dados/estado.json' } = {}) {
    const { pessoas: aprovadas, bloqueados, naoMencionar } = await lerAprovados(aprovados);
    const numeros = JSON.parse(await readFile(estado, 'utf8')).projetos;
    await rm(saida, { recursive: true, force: true });
    await cp('site', saida, { recursive: true });
    const escrever = async (caminho, html) => {
        const ficheiro = path.join(saida, caminho, caminho.endsWith('.html') ? '' : 'index.html');
        await mkdir(path.dirname(ficheiro), { recursive: true });
        await writeFile(ficheiro, html);
    };

    // ---------- ler ----------
    const pessoas = new Map(); // chave em minúsculas -> { github, nome, perfil, criou, entrou }
    const pessoa = github => {
        const chave = github.toLowerCase();
        if (!pessoas.has(chave)) pessoas.set(chave, { github, perfil: null, projetos: new Set() });
        return pessoas.get(chave);
    };
    const paginas = [], avisos = [];
    const pastas = await readdir(repos).catch(() => []);
    for (const aprovada of aprovadas) {
        const pasta = pastas.find(p => p.toLowerCase() === aprovada.toLowerCase());
        if (!pasta) { avisos.push({ dono: aprovada, onde: 'repo', mensagem: { en: 'There is no public repository with this name yet.', pt: 'Ainda não há um repo público com este nome.' } }); continue; }
        const lida = await lerPessoa(path.join(repos, pasta), pasta);
        avisos.push(...lida.avisos.map(a => ({ dono: pasta, ...a })));
        Object.assign(pessoa(pasta), { github: pasta, perfil: lida.perfil });
        for (const p of lida.projetos) {
            p.id = `${pasta.toLowerCase()}/${p.slug}`;
            const { desde = '', visitas = 0, aberturas = 0, downloads = null, contador = p.id, antigos = [] } = numeros[p.id] || {};
            if ([p.id, ...antigos].some(id => bloqueados.has(id))) continue; // mudar o nome da pasta não a volta a mostrar
            p.url = `/p/${p.id}/`;
            Object.assign(p, { desde, visitas, aberturas, downloads, contador, antigos });
            p.pessoas = p.pessoas.filter(x => !naoMencionar.has((x.github || x.nome).toLowerCase()));
            paginas.push(p);
        }
    }
    // Uma subferramenta diz, em parte_de, a pasta do projeto a que pertence. Só vale entre projetos da mesma pessoa.
    for (const p of paginas) {
        p.partes ??= [];
        if (!p.parteDe) continue;
        const mae = paginas.find(x => x !== p && x.dono === p.dono && (x.slug === p.parteDe || x.antigos.includes(`${p.dono.toLowerCase()}/${p.parteDe}`)));
        if (mae) { p.mae = mae; (mae.partes ??= []).push(p); }
        else avisos.push({ dono: p.dono, onde: p.slug, mensagem: { en: `"part_of" must be the name of another of your folders. There is no "${p.parteDe}".`, pt: `"parte_de" tem de ser o nome de outra pasta tua. Não há "${p.parteDe}".` } });
    }
    const projetos = juntar(paginas); // cada projeto tem uma página, ou várias se mais do que uma pessoa o publicou
    for (const p of paginas) for (const x of p.pessoas) if (x.github) pessoa(x.github).projetos.add(p.projeto);
    const dasTags = textosDas([...new Set(paginas.flatMap(p => p.tags))]);
    const textos = Object.fromEntries(Object.entries(TEXTOS).map(([l, x]) => [l, { ...x, ...dasTags[l] }]));
    const lingua = (await readFile(new URL('./lingua.js', import.meta.url), 'utf8')).replace('__LINGUAS__', () => JSON.stringify(LINGUAS)).replace('__TEXTOS__', () => JSON.stringify(textos));
    await writeFile(path.join(saida, 'lingua.js'), lingua);
    ENDERECOS.lingua = versao(lingua);
    ENDERECOS.css = versao(await readFile(new URL('../site/site.css', import.meta.url)));
    const nomeDe = x => x.nome || pessoas.get(x.github?.toLowerCase())?.perfil?.nome || x.github;
    const paginaDe = github => `/people/${github.toLowerCase()}/`;
    const mencao = nome => {
        if (naoMencionar.has(nome.toLowerCase())) return t('span', 'alguem');
        const conhecida = pessoas.get(nome.toLowerCase());
        return conhecida ? `<a href="${paginaDe(nome)}" translate="no">@${e(conhecida.github)}</a>` : `<a href="https://github.com/${e(nome)}" rel="noopener nofollow ugc" translate="no">@${e(nome)}</a>`;
    };

    // ---------- imagens ----------
    // São todas refeitas: ficam leves, sem a localização das fotos, e nada passa disfarçado de imagem.
    for (const p of paginas) {
        const destino = path.join(saida, 'p', p.id);
        await mkdir(destino, { recursive: true });
        p.prontas = new Map();
        let n = 0;
        for (const [nome, ficheiro] of p.imagens) {
            try {
                const base = `${++n}.webp`;
                const { pages = 1, width, pageHeight } = await sharp(ficheiro, { animated: true, limitInputPixels: false }).metadata();
                // Uma animação enorme fica só com a primeira imagem, para não prender a publicação de toda a gente.
                const animada = pages > 1 && pages * width * pageHeight <= 700e6;
                if (pages > 1 && !animada) avisos.push({ dono: p.dono, onde: p.slug, mensagem: { en: `The animation "${nome}" is too long or too big, so it appears still. A YouTube video works better.`, pt: `A animação "${nome}" é demasiado longa ou grande, por isso aparece parada. Um vídeo no YouTube resulta melhor.` } });
                const imagem = sharp(ficheiro, { animated: animada, limitInputPixels: animada ? 700e6 : 120e6 });
                const info = await (animada ? imagem.resize({ width: 900, withoutEnlargement: true }).webp({ quality: 60, effort: 2 }) : imagem.rotate().resize(1600, 1600, { fit: 'inside', withoutEnlargement: true }).webp({ quality: 80 })).toFile(path.join(destino, base));
                p.prontas.set(nome, { src: p.url + base, largura: info.width, altura: info.pageHeight || info.height });
            } catch {
                avisos.push({ dono: p.dono, onde: p.slug, mensagem: { en: `Image "${nome}" is broken or is not really an image.`, pt: `A imagem "${nome}" está estragada ou não é mesmo uma imagem.` } });
            }
        }
        if (p.capa && p.prontas.has(p.capa)) {
            const original = p.imagens.get(p.capa);
            await sharp(original, { limitInputPixels: 120e6 }).rotate().resize(640, 480, { fit: 'cover' }).webp({ quality: 78 }).toFile(path.join(destino, 'quadrado.webp'));
            await sharp(original, { limitInputPixels: 120e6 }).rotate().flatten({ background: p.cor }).resize(1200, 630, { fit: 'cover' }).jpeg({ quality: 80 }).toFile(path.join(destino, 'partilha.jpg'));
        } else p.capa = null;
    }

    // ---------- quadradinhos ----------
    const caras = lista => {
        const mostrar = lista.slice(0, 3);
        const resto = lista.length - mostrar.length;
        return `<span class="caras">${mostrar.map(x => x.github ? `<img src="${foto(x.github, 48)}" alt="${e(nomeDe(x))}" width="24" height="24" loading="lazy">` : `<span class="cara" role="img" aria-label="${e(x.nome)}">${e([...x.nome][0].toUpperCase())}</span>`).join('')}${resto > 0 ? `<span class="mais" role="img" ${rotulo('e_mais', { n: resto })}>+${resto}</span>` : ''}</span>`;
    };
    const contas = x => {
        const suas = Array.isArray(x.paginas) ? x.paginas : [x]; // as de um projeto, ou só uma página
        return `<span class="contas">${t('span', 'visitas', { n: x.visitas }, `data-visitas="${suas.map(p => e(chaveVisitas(p.contador))).join(' ')}" data-n="${suas.map(p => p.visitas).join(' ')}"`)}${x.downloads === null ? '' : ` ${t('span', 'downloads', { n: x.downloads })}`}</span>`;
    };
    // Quantas vezes se carregou no botão principal, que é o primeiro. Só aparece na página do projeto.
    const chaveAbrir = p => e(chaveVisitas(`${p.contador}.open`));
    const aberturas = p => p.links.length ? t('span', p.tags.includes('game') ? 'jogado' : 'aberto', { n: p.aberturas }, `data-aberturas="${chaveAbrir(p)}" data-n="${p.aberturas}"`) : '';
    const coracao = (p, dentro = '') => `<button type="button" class="${dentro ? 'ligacao ' : ''}coracao" data-favorito="${e(p.id)}"${p.antigos.length ? ` data-antigos="${e(p.antigos.join(' '))}"` : ''} aria-pressed="false" ${rotulo('guardar', { nome: p.nome })} hidden><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M12 20.5C5.5 15.8 2.5 12.3 2.5 8.6 2.5 5.8 4.7 3.7 7.3 3.7c1.9 0 3.6 1 4.7 2.8 1.1-1.8 2.8-2.8 4.7-2.8 2.6 0 4.8 2.1 4.8 4.9 0 3.7-3 7.2-9.5 11.9z"/></svg>${dentro}</button>`;
    const doProjeto = (g, p) => `data-visitas-total="${g.visitas}" data-desde="${e(p.desde)}" data-nome="${e(simples(p.nome))}"`;
    const folha = (g, p, etiqueta, atributos) => `<${etiqueta} class="retalho projeto letra-${p.letra}" style="${estilo(p)}" ${atributos} data-tags="${e(p.tags.join(' '))}" data-principal="${e(simples([p.nome, p.dono, nomeDe({ github: p.dono })].join(' ')))}" data-procura="${e(simples([p.nome, ...Object.values(p.descricao), ...p.pessoas.flatMap(x => [x.github || '', nomeDe(x)])].join(' ')))}">
<a href="${p.url}">
${p.capa ? `<img class="capa" src="${p.url}quadrado.webp" alt="" width="640" height="480" loading="lazy">` : `<span class="capa inicial padrao-${p.padrao}" aria-hidden="true">${e([...p.nome][0].toUpperCase())}</span>`}
<span class="legenda"><strong translate="no">${e(p.nome)}</strong>${contas(g)}${caras(g.pessoas)}</span>
</a>${coracao(p)}</${etiqueta}>`;
    /** Um projeto no menu. Com várias páginas é um monte: todas lá estão, e o site.js troca a da frente. primeira obriga uma a ficar à frente. */
    const quadrado = (g, primeira) => {
        if (g.paginas.length < 2) return folha(g, g.paginas[0], 'li', doProjeto(g, g.paginas[0]));
        const frente = g.paginas.includes(primeira) ? primeira : g.paginas[0];
        const lista = [frente, ...g.paginas.filter(p => p !== frente)];
        return `<li class="monte${lista.length > 2 ? ' alto' : ''}" ${doProjeto(g, g.paginas[0])}${primeira ? ' data-fixo' : ''}>
${lista.map((p, i) => folha(g, p, 'div', `data-ordem="${g.paginas.indexOf(p)}" data-nome="${e(simples(p.nome))}"${i ? ' inert' : ''}`)).join('\n')}
${t('span', 'n_paginas', { n: lista.length }, 'class="etiqueta"')}</li>`;
    };
    const TECIDOS = [['riscas', '#f2b134'], ['bolinhas', '#b23a48'], ['xadrez', '#2e6f57'], ['liso', '#8fb3d1'], ['riscas', '#6a4c93'], ['xadrez', '#2f5d8a']];
    const enchimento = (quantos, inicio = 0) => Array.from({ length: quantos }, (_, i) => TECIDOS[(i + inicio) % TECIDOS.length]).map(([padrao, cor]) => `<li class="retalho tecido padrao-${padrao}" style="--cor:${cor}" aria-hidden="true"></li>`).join('');
    const convite = `<li class="retalho vazio"><a href="/join/">${t('strong', 'convite')}${t('span', 'juntar')}</a></li>`;

    // ---------- início ----------
    // Mostra os favoritos de quem visita (guardados no browser dela) ou, se não tiver, os mais visitados.
    const maisRecente = (a, b) => b.paginas[0].desde.localeCompare(a.paginas[0].desde) || a.paginas[0].nome.localeCompare(b.paginas[0].nome, 'pt');
    const populares = [...projetos].sort((a, b) => b.visitas - a.visitas || maisRecente(a, b)).slice(0, 4);
    await escrever('/', pagina({
        atual: 'inicio', caminho: '/', descricao: 'Games, sites, tools and other projects, shown by the people who made them.',
        corpo: `<div class="abertura">
<section class="retalho entrada">${t('h1', 'inicio_titulo')}
${t('p', 'inicio_texto')}
<p class="botoes">${t('a', 'ver_todos', null, 'class="botao" href="/projects/"')} ${t('a', 'juntar', null, 'href="/join/"')}</p></section>
<div class="tecidos" aria-hidden="true">${[['bolinhas', '#b23a48'], ['riscas', '#f2b134'], ['xadrez', '#2e6f57'], ['riscas', '#6a4c93']].map(([padrao, cor]) => `<span class="retalho padrao-${padrao}" style="--cor:${cor}"></span>`).join('')}</div>
</div>
<section id="favoritos">${t('h2', 'mais_visitados')}
${t('p', 'dica', null, 'class="apagado" id="dica" hidden')}
<ul class="manta">${populares.map(g => quadrado(g)).join('') || convite}</ul></section>`
    }));

    // ---------- todos os projetos ----------
    const recentes = [...projetos].sort(maisRecente);
    const contagem = new Map();
    for (const p of projetos) for (const t of p.tags) contagem.set(t, (contagem.get(t) || 0) + 1);
    const tags = [...contagem].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'pt'));
    await escrever('/projects/', pagina({
        titulo: 'todos_titulo', atual: 'projetos', caminho: '/projects/', descricao: 'Search every project on Build By Us.',
        corpo: `${t('h1', 'todos_titulo')}
<form class="procurar" role="search" id="procurar">
<fieldset class="modos"><legend class="so-leitor" data-t="procurar_por">${ingles('procurar_por')}</legend>
<label><input type="radio" name="modo" value="nome" checked>${t('span', 'por_nome')}</label><label><input type="radio" name="modo" value="tags">${t('span', 'hashtags')}</label></fieldset>
<label class="ordem">${t('span', 'ordenar', null, 'class="so-leitor"')}<select name="ordem">${t('option', 'recentes', null, 'value="recentes"')}${t('option', 'mais_visitados', null, 'value="visitas"')}${t('option', 'alfabetica', null, 'value="nome"')}</select></label>
<input type="search" name="q" ${rotulo('procurar_nome')} placeholder="${e(ingles('procurar_nome'))}" data-t-placeholder="procurar_nome" autocomplete="off" enterkeyhint="search">
</form>
<div class="hashtags" id="hashtags" hidden>${['tipo', 'plataforma', 'tecnologia', 'tema', 'outras'].map(grupo => {
            const doGrupo = tags.filter(([id]) => grupoDe(id) === grupo);
            return doGrupo.length ? `<section role="group" ${rotulo(`g_${grupo}`)}>${t('h2', `g_${grupo}`)}<div>${doGrupo.map(([id, n]) => `<button type="button" data-tag="${e(id)}" data-formas="${e(formasDe(id).join(' '))}" aria-pressed="false">${nomeTag(id)} <span>${n}</span></button>`).join('')}</div></section>` : '';
        }).join('')}
${t('p', 'nenhuma_tag', null, 'class="apagado" id="nenhuma-tag" hidden')}</div>
<p class="resultado"><span id="resultado" role="status"></span> ${t('button', 'limpar', null, 'type="button" class="ligacao" id="limpar" hidden')}</p>
<ul class="manta" id="manta">
${recentes.map(g => quadrado(g)).join('\n')}
${convite}${enchimento((4 - (projetos.length + 1) % 4) % 4)}
</ul>`
    }));

    // ---------- mini páginas ----------
    // Primeiro os que têm mais hashtags em comum, depois os mais recentes.
    const partesDe = p => [...new Set(p.projeto.paginas.flatMap(x => x.partes).map(x => x.projeto))].filter(g => g !== p.projeto);
    const maeDe = p => p.mae && p.mae.projeto !== p.projeto ? p.mae.projeto : null;
    const vizinhos = p => {
        const comuns = g => g.tags.filter(tag => p.tags.includes(tag)).length;
        return recentes.filter(g => g !== p.projeto && g !== maeDe(p) && !partesDe(p).includes(g)).sort((a, b) => comuns(b) - comuns(a)).slice(0, 4);
    };
    // Em cima, as pessoas; por baixo, as páginas da pessoa que se está a ver, se alguma tiver mais do que uma.
    const separadores = (p, irmas) => {
        const donos = [...new Set(irmas.map(x => x.dono))];
        const deCada = dono => irmas.filter(x => x.dono === dono);
        return `<div class="barra">${donos.length > 1 ? `<nav class="separadores" ${rotulo('pessoas')}>${donos.map(dono => `<a href="${deCada(dono)[0].url}" data-dono="${e(dono)}"${dono === p.dono ? ' aria-current="true"' : ''}><img src="${foto(dono, 64)}" alt="" width="30" height="30"><span translate="no">${e(nomeDe({ github: dono }))}</span></a>`).join('')}</nav>` : ''}
<nav class="folhas" ${rotulo('paginas_do_projeto', { n: irmas.length })}${donos.length === irmas.length ? ' hidden' : ''}>${donos.map(dono => `<div data-dono="${e(dono)}"${dono === p.dono ? '' : ' hidden'}>${deCada(dono).map(x => `<a href="${x.url}"${x === p ? ' aria-current="page"' : ''} translate="no">${e(x.nome)}</a>`).join('')}</div>`).join('')}</nav></div>`;
    };
    for (const p of paginas) {
        const cartao = x => {
            const dentro = `${x.github ? `<img src="${foto(x.github, 96)}" alt="" width="44" height="44" loading="lazy">` : `<span class="cara" aria-hidden="true">${e([...x.nome][0].toUpperCase())}</span>`}<span><strong translate="no">${e(nomeDe(x))}</strong>${versoes(x.papel)}</span>`;
            return `<li>${x.github ? `<a href="${paginaDe(x.github)}">${dentro}</a>` : x.link ? `<a href="${e(x.link)}" rel="noopener nofollow ugc">${dentro}</a>` : `<span>${dentro}</span>`}</li>`;
        };
        const irmas = p.projeto.paginas;
        const texto = versoes(p.paginas, 'div', md => markdown(md, { imagem: c => p.prontas.get(c) || null, mencao, ampliar: (img, nome) => `<button type="button" class="ampliar" ${rotulo('ampliar', { nome })}>${img}</button>` }));
        await escrever(p.url, pagina({
            nome: p.nome, atual: 'projetos', caminho: p.url, descricao: primeiro(p.descricao) || `A project by ${nomeDe({ github: p.dono })}.`,
            imagem: p.capa ? `${p.url}partilha.jpg` : undefined, classe: 'pagina-projeto',
            corpo: `${irmas.length > 1 ? `${separadores(p, irmas)}
<div class="paginas">` : ''}<article class="atual letra-${p.letra}" style="${estilo(p)}" data-projeto="${e(chaveVisitas(p.contador))}" data-caminho="${p.url}">
<header class="retalho frente padrao-${p.padrao}${p.capa ? '' : ' sem-capa'}">
<div class="apresentacao"><h1 translate="no">${e(p.nome)}</h1>
${Object.keys(p.descricao).length ? `<p>${versoes(p.descricao)}</p>` : ''}
${p.links.length ? `<p class="botoes">${p.links.map((l, i) => `<a class="botao" href="${e(l.url)}"${i ? '' : ` data-abrir="${chaveAbrir(p)}"`} rel="noopener nofollow ugc">${versoes(l.texto)}</a>`).join('')}</p>` : ''}</div>
${p.capa ? `<img class="capa" src="${p.prontas.get(p.capa).src}" alt="" width="${p.prontas.get(p.capa).largura}" height="${p.prontas.get(p.capa).altura}">` : ''}
</header>
<div class="colunas">
<div class="texto">${texto || t('p', 'sem_texto', null, 'class="apagado"')}</div>
<aside>
<section>${t('h2', 'quem_fez')}<ul class="equipa">${p.pessoas.map(cartao).join('')}</ul></section>
<section>${t('h2', 'numeros')}<p class="numeros">${contas(p)}${aberturas(p)}</p></section>
${p.tags.length ? `<section>${t('h2', 'hashtags')}<p class="etiquetas" translate="no">${p.tags.map(tag => `<a href="/projects/?tag=${encodeURIComponent(tag)}">${nomeTag(tag)}</a>`).join(' ')}</p></section>` : ''}
<section class="acoes">${coracao(p, t('span', 'favorito'))}${p.repositorio ? t('a', 'ver_codigo', null, `href="https://github.com/${e(p.repositorio)}" rel="noopener"`) : ''}
${t('button', 'partilhar', null, 'type="button" class="ligacao" data-partilhar hidden')}
${t('a', 'denunciar', null, `href="${PRINCIPAL}/issues/new?template=denunciar.yml&amp;projeto=${encodeURIComponent(p.id)}"`)}</section>
</aside>
</div>
</article>${irmas.length > 1 ? '</div>' : ''}
${maeDe(p) ? `<section class="vizinhos">${t('h2', 'faz_parte')}<ul class="manta">${quadrado(maeDe(p), p.mae)}</ul></section>
` : ''}${partesDe(p).length ? `<section class="vizinhos">${t('h2', 'subferramentas')}<ul class="manta">${partesDe(p).map(g => quadrado(g)).join('')}</ul></section>
` : ''}${vizinhos(p).length ? `<section class="vizinhos">${t('h2', 'mais_projetos')}<ul class="manta">${vizinhos(p).map(g => quadrado(g)).join('')}</ul></section>` : ''}`
        }));
    }

    // ---------- pessoas ----------
    const visiveis = [...pessoas.values()].filter(x => x.projetos.size || x.perfil).sort((a, b) => nomeDe(a).localeCompare(nomeDe(b), 'pt'));
    await escrever('/people/', pagina({
        titulo: 'pessoas', atual: 'pessoas', caminho: '/people/', descricao: 'The people behind the projects on Build By Us.',
        corpo: `${t('h1', 'pessoas')}
<ul class="manta gente">${visiveis.map(x => `<li class="retalho" style="--cor:${corDe(x.github)}"><a href="${paginaDe(x.github)}"><img src="${foto(x.github, 240)}" alt="" width="112" height="112" loading="lazy"><strong translate="no">${e(nomeDe(x))}</strong>${t('span', 'n_projetos', { n: x.projetos.size })}</a></li>`).join('')}</ul>`
    }));
    for (const x of visiveis) {
        // Aqui a página que está à frente é a desta pessoa, se ela tiver uma.
        const sua = g => g.paginas.find(p => p.dono.toLowerCase() === x.github.toLowerCase());
        const meus = [...x.projetos].filter(sua), outros = [...x.projetos].filter(g => !sua(g));
        const manta = lista => `<ul class="manta">${lista.map(g => quadrado(g, sua(g))).join('')}</ul>`;
        await escrever(paginaDe(x.github), pagina({
            nome: nomeDe(x), atual: 'pessoas', caminho: paginaDe(x.github), descricao: primeiro(x.perfil?.sobre || {}) || `Projects by ${nomeDe(x)} on Build By Us.`,
            corpo: `<header class="retalho perfil" style="--cor:${corDe(x.github)}"><img src="${foto(x.github, 240)}" alt="" width="112" height="112">
<div><h1 translate="no">${e(nomeDe(x))}</h1>${Object.keys(x.perfil?.sobre || {}).length ? `<p>${versoes(x.perfil.sobre)}</p>` : ''}
<p class="etiquetas"><a href="https://github.com/${e(x.github)}" rel="noopener">GitHub</a> ${(x.perfil?.links || []).map(l => `<a href="${e(l.url)}" rel="noopener nofollow ugc">${versoes(l.texto)}</a>`).join(' ')}</p></div></header>
${meus.length ? `${t('h2', 'projetos')}${manta(meus)}` : ''}${outros.length ? `${t('h2', 'tambem')}${manta(outros)}` : ''}${x.projetos.size ? '' : t('p', 'sem_projetos', null, 'class="apagado"')}`
        }));
    }

    // ---------- resto ----------
    const passo = (n, extra = '') => `<li>${t('h2', `p${n}`)}${t('p', `p${n}_texto`)}${extra}</li>`;
    const lista = chaves => `<ul>${chaves.map(chave => t('li', chave)).join('')}</ul>`;
    await escrever('/join/', pagina({
        titulo: 'participar', atual: 'participar', caminho: '/join/', descricao: 'How to show your project on Build By Us.',
        corpo: `<div class="texto estreito">${t('h1', 'p_titulo')}
${t('p', 'p_texto')}
<p>${t('a', 'p_conta', null, 'href="https://github.com/signup"')}</p>
<ol class="passos">
${passo(1, `<p>${t('a', 'p1_botao', null, `class="botao" href="${PRINCIPAL}/issues/new?template=pedir-acesso.yml"`)}</p>`)}
${passo(2)}${passo(3)}${passo(4)}
</ol>
${t('h2', 'p_mudar')}${lista(['p_m1', 'p_m2', 'p_m3', 'p_m4', 'p_m5'])}
${t('h2', 'p_regras')}${lista(['p_r1', 'p_r2', 'p_r3'])}
<p>${t('span', 'p_sair')} ${t('a', 'p_sair_botao', null, `href="${PRINCIPAL}/issues/new?template=nao-mencionar.yml"`)}</p></div>`
    }));
    await escrever('/notices/', pagina({
        titulo: 'avisos', caminho: '/notices/', descricao: 'Problems found in the projects.',
        corpo: `<div class="texto estreito">${t('h1', 'avisos')}${avisos.length ? `${t('p', 'avisos_texto')}<ul>${avisos.map(a => `<li><strong translate="no">${e(a.dono)}/${e(a.onde)}</strong>: ${versoes(a.mensagem)}</li>`).join('')}</ul>` : t('p', 'avisos_nada')}</div>`
    }));
    await escrever('/404.html', pagina({ titulo: 'nao_ha', caminho: '/404.html', descricao: 'This page does not exist.', corpo: `<div class="texto estreito">${t('h1', 'nao_ha')}${t('p', 'nao_ha_texto')}<p>${t('a', 'ver_todos', null, 'class="botao" href="/projects/"')}</p></div>` }));
    for (const p of paginas) for (const antigo of p.antigos) await escrever(`/p/${antigo}/`, desvio(p.url)); // a pasta mudou de nome
    for (const [antigo, novo] of [['/projetos/', '/projects/'], ['/pessoas/', '/people/'], ['/participar/', '/join/'], ['/avisos/', '/notices/'], ...visiveis.map(x => [paginaDe(x.github).replace('people', 'pessoas'), paginaDe(x.github)])]) await escrever(antigo, desvio(novo));
    await writeFile(path.join(saida, '.nojekyll'), '');
    return { projetos, paginas, avisos };
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
    const { projetos, avisos } = await gerar();
    console.log(`${projetos.length} projetos, ${avisos.length} avisos.`);
    for (const a of avisos) console.log(`- ${a.dono}/${a.onde}: ${a.mensagem.pt}`.replace(/[\r\n]/g, ' '));
}
