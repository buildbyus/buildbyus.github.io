// Gera o site todo para a pasta publico/, a partir de repos/, aprovados.json e dados/estado.json.
import { cp, mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import sharp from 'sharp';
import { chaveVisitas, CONTADOR, lerAprovados } from './comum.mjs';
import { lerPessoa } from './ler.mjs';
import { escapar as e, markdown } from './markdown.mjs';

const SITE = 'https://buildbyus.github.io';
const PRINCIPAL = 'https://github.com/buildbyus/buildbyus.github.io';
const numero = n => n.toLocaleString('pt-PT');
const plural = (n, um, varios) => `${numero(n)} ${n === 1 ? um : varios}`;
const simples = t => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const foto = (github, tamanho) => `https://github.com/${encodeURIComponent(github)}.png?size=${tamanho}`;

/** Preto ou branco, o que se ler melhor por cima da cor. */
export function tinta(cor) {
    const [r, g, b] = [1, 3, 5].map(i => parseInt(cor.slice(i, i + 2), 16) / 255).map(v => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
    const luz = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    return 1.05 / (luz + 0.05) >= (luz + 0.05) / 0.05 ? '#ffffff' : '#000000';
}
const estilo = p => `--cor:${p.cor};--tinta:${tinta(p.cor)}${tinta(p.cor) === '#000000' ? ';--ponto:#00000099' : ''}`;

function pagina({ titulo, descricao, caminho, corpo, atual = '', imagem = '/og.jpg', classe = '' }) {
    const nav = [['/projetos/', 'Projetos', 'projetos'], ['/pessoas/', 'Pessoas', 'pessoas'], ['/participar/', 'Participar', 'participar']];
    return `<!DOCTYPE html>
<html lang="pt-PT">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' https://github.com https://avatars.githubusercontent.com; font-src 'self'; connect-src 'self' ${CONTADOR}; frame-src https://www.youtube-nocookie.com; base-uri 'none'; form-action 'self'">
<title>${e(titulo)}</title>
<meta name="description" content="${e(descricao)}">
<meta property="og:title" content="${e(titulo)}">
<meta property="og:description" content="${e(descricao)}">
<meta property="og:image" content="${SITE}${imagem}">
<meta property="og:url" content="${SITE}${caminho}">
<meta property="og:type" content="website">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#1e3550">
<link rel="icon" href="/icone.svg" type="image/svg+xml">
<link rel="preload" href="/fontes/bricolage-grotesque-latin-opsz-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/site.css">
<script src="/site.js" type="module"></script>
</head>
<body${classe ? ` class="${classe}"` : ''}>
<a class="saltar" href="#conteudo">Saltar para o conteúdo</a>
<header class="topo">
<a class="marca" href="/"><img src="/icone.svg" alt="" width="32" height="32"> Build By Us</a>
<nav aria-label="Principal">${nav.map(([url, nome, id]) => `<a href="${url}"${id === atual ? ' aria-current="page"' : ''}>${nome}</a>`).join('')}</nav>
</header>
<main id="conteudo">
${corpo}
</main>
<footer class="rodape">
<p>Cada projeto pertence a quem o fez.</p>
<p><a href="${PRINCIPAL}">Código do site</a> <a href="${PRINCIPAL}/issues/new?template=denunciar.yml">Denunciar</a> <a href="/avisos/">Avisos</a></p>
</footer>
</body>
</html>
`;
}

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
        if (!pessoas.has(chave)) pessoas.set(chave, { github, perfil: null, projetos: [] });
        return pessoas.get(chave);
    };
    const projetos = [], avisos = [];
    const pastas = await readdir(repos).catch(() => []);
    for (const aprovada of aprovadas) {
        const pasta = pastas.find(p => p.toLowerCase() === aprovada.toLowerCase());
        if (!pasta) { avisos.push({ dono: aprovada, onde: 'repo', mensagem: 'Ainda não há um repo público com este nome.' }); continue; }
        const lida = await lerPessoa(path.join(repos, pasta), pasta);
        avisos.push(...lida.avisos.map(a => ({ dono: pasta, ...a })));
        Object.assign(pessoa(pasta), { github: pasta, perfil: lida.perfil });
        for (const p of lida.projetos) {
            p.id = `${pasta.toLowerCase()}/${p.slug}`;
            if (bloqueados.has(p.id)) continue;
            p.url = `/p/${p.id}/`;
            Object.assign(p, { visitas: 0, downloads: null, desde: '' }, numeros[p.id]);
            p.pessoas = p.pessoas.filter(x => !naoMencionar.has((x.github || x.nome).toLowerCase()));
            projetos.push(p);
        }
    }
    for (const p of projetos) for (const x of p.pessoas) if (x.github) pessoa(x.github).projetos.push({ projeto: p, papel: x.papel });
    const nomeDe = x => x.nome || pessoas.get(x.github?.toLowerCase())?.perfil?.nome || x.github;
    const paginaDe = github => `/pessoas/${github.toLowerCase()}/`;
    const mencao = nome => {
        if (naoMencionar.has(nome.toLowerCase())) return 'alguém';
        const conhecida = pessoas.get(nome.toLowerCase());
        return conhecida ? `<a href="${paginaDe(nome)}">@${e(conhecida.github)}</a>` : `<a href="https://github.com/${e(nome)}" rel="noopener nofollow ugc">@${e(nome)}</a>`;
    };

    // ---------- imagens ----------
    // São todas refeitas: ficam leves, sem a localização das fotos, e nada passa disfarçado de imagem.
    for (const p of projetos) {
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
                if (pages > 1 && !animada) avisos.push({ dono: p.dono, onde: p.slug, mensagem: `A animação "${nome}" é demasiado longa ou grande, por isso aparece parada. Um vídeo no YouTube resulta melhor.` });
                const imagem = sharp(ficheiro, { animated: animada, limitInputPixels: animada ? 700e6 : 120e6 });
                const info = await (animada ? imagem.resize({ width: 900, withoutEnlargement: true }).webp({ quality: 60, effort: 2 }) : imagem.rotate().resize(1600, 1600, { fit: 'inside', withoutEnlargement: true }).webp({ quality: 80 })).toFile(path.join(destino, base));
                p.prontas.set(nome, { src: p.url + base, largura: info.width, altura: info.pageHeight || info.height });
            } catch {
                avisos.push({ dono: p.dono, onde: p.slug, mensagem: `A imagem "${nome}" está estragada ou não é mesmo uma imagem.` });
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
        return `<span class="caras">${mostrar.map(x => x.github ? `<img src="${foto(x.github, 48)}" alt="${e(nomeDe(x))}" width="24" height="24" loading="lazy">` : `<span class="cara" role="img" aria-label="${e(x.nome)}">${e([...x.nome][0].toUpperCase())}</span>`).join('')}${resto > 0 ? `<span class="mais" aria-label="e mais ${resto}">+${resto}</span>` : ''}</span>`;
    };
    const contas = p => `<span class="contas"><span data-visitas="${e(chaveVisitas(p.id))}">${plural(p.visitas, 'visita', 'visitas')}</span>${p.downloads === null ? '' : ` <span>${plural(p.downloads, 'download', 'downloads')}</span>`}</span>`;
    const coracao = (p, rotulo = '') => `<button type="button" class="${rotulo ? 'ligacao ' : ''}coracao" data-favorito="${e(p.id)}" aria-pressed="false" aria-label="Guardar ${e(p.nome)} nos favoritos" hidden><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M12 20.5C5.5 15.8 2.5 12.3 2.5 8.6 2.5 5.8 4.7 3.7 7.3 3.7c1.9 0 3.6 1 4.7 2.8 1.1-1.8 2.8-2.8 4.7-2.8 2.6 0 4.8 2.1 4.8 4.9 0 3.7-3 7.2-9.5 11.9z"/></svg>${rotulo}</button>`;
    const quadrado = p => `<li class="retalho projeto letra-${p.letra}" style="${estilo(p)}" data-tags="${e(p.tags.join(' '))}" data-visitas-total="${p.visitas}" data-desde="${e(p.desde)}" data-nome="${e(simples(p.nome))}" data-procura="${e(simples([p.nome, p.descricao, ...p.tags.map(t => `#${t}`), ...p.pessoas.flatMap(x => [x.github || '', nomeDe(x)])].join(' ')))}">
<a href="${p.url}">
${p.capa ? `<img class="capa" src="${p.url}quadrado.webp" alt="" width="640" height="480" loading="lazy">` : `<span class="capa inicial padrao-${p.padrao}" aria-hidden="true">${e([...p.nome][0].toUpperCase())}</span>`}
<span class="legenda"><strong>${e(p.nome)}</strong>${contas(p)}${caras(p.pessoas)}</span>
</a>${coracao(p)}</li>`;
    const TECIDOS = [['riscas', '#f2b134'], ['bolinhas', '#b23a48'], ['xadrez', '#2e6f57'], ['liso', '#8fb3d1'], ['riscas', '#6a4c93'], ['xadrez', '#2f5d8a']];
    const enchimento = (quantos, inicio = 0) => Array.from({ length: quantos }, (_, i) => TECIDOS[(i + inicio) % TECIDOS.length]).map(([padrao, cor]) => `<li class="retalho tecido padrao-${padrao}" style="--cor:${cor}" aria-hidden="true"></li>`).join('');
    const convite = '<li class="retalho vazio"><a href="/participar/"><strong>O teu projeto cabe aqui</strong><span>Juntar o meu</span></a></li>';

    // ---------- início ----------
    // Mostra os favoritos de quem visita (guardados no browser dela) ou, se não tiver, os mais visitados.
    const populares = [...projetos].sort((a, b) => b.visitas - a.visitas || b.desde.localeCompare(a.desde) || a.nome.localeCompare(b.nome, 'pt')).slice(0, 4);
    await escrever('/', pagina({
        titulo: 'Build By Us', caminho: '/', descricao: 'Jogos, sites, ferramentas e outros projetos, mostrados por quem os fez.',
        corpo: `<div class="abertura">
<section class="retalho entrada"><h1>Projetos feitos por nós</h1>
<p>Jogos, sites, ferramentas e o que mais nos apetecer fazer.</p>
<p class="botoes"><a class="botao" href="/projetos/">Ver todos os projetos</a> <a href="/participar/">Juntar o meu</a></p></section>
<div class="tecidos" aria-hidden="true">${[['bolinhas', '#b23a48'], ['riscas', '#f2b134'], ['xadrez', '#2e6f57'], ['riscas', '#6a4c93']].map(([padrao, cor]) => `<span class="retalho padrao-${padrao}" style="--cor:${cor}"></span>`).join('')}</div>
</div>
<section id="favoritos"><h2>Mais visitados</h2>
<p class="apagado" id="dica" hidden>Carrega no coração de um projeto para o guardares aqui.</p>
<ul class="manta">${populares.map(quadrado).join('') || convite}</ul></section>`
    }));

    // ---------- todos os projetos ----------
    const recentes = [...projetos].sort((a, b) => b.desde.localeCompare(a.desde) || a.nome.localeCompare(b.nome, 'pt'));
    const contagem = new Map();
    for (const p of projetos) for (const t of p.tags) contagem.set(t, (contagem.get(t) || 0) + 1);
    const tags = [...contagem].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'pt')).slice(0, 24);
    await escrever('/projetos/', pagina({
        titulo: 'Todos os projetos | Build By Us', atual: 'projetos', caminho: '/projetos/', descricao: 'Procura entre todos os projetos do Build By Us.',
        corpo: `<h1>Todos os projetos</h1>
<form class="procurar" role="search" id="procurar">
<label class="campo"><span>Procurar</span><input type="search" name="q" placeholder="Nome, pessoa ou #hashtag" autocomplete="off"></label>
<label class="campo ordem"><span>Ordenar</span><select name="ordem"><option value="recentes">Mais recentes</option><option value="visitas">Mais visitados</option><option value="nome">De A a Z</option></select></label>
</form>
${tags.length ? `<div class="filtros" id="filtros" role="group" aria-label="Hashtags">${tags.map(([t, n]) => `<button type="button" data-tag="${e(t)}" aria-pressed="false">#${e(t)} <span>${n}</span></button>`).join('')}</div>` : ''}
<p class="resultado" id="resultado" role="status"></p>
<ul class="manta" id="manta">
${recentes.map(quadrado).join('\n')}
${convite}${enchimento((4 - (projetos.length + 1) % 4) % 4)}
</ul>`
    }));

    // ---------- mini páginas ----------
    for (const p of projetos) {
        const cartao = x => {
            const dentro = `${x.github ? `<img src="${foto(x.github, 96)}" alt="" width="44" height="44" loading="lazy">` : `<span class="cara" aria-hidden="true">${e([...x.nome][0].toUpperCase())}</span>`}<span><strong>${e(nomeDe(x))}</strong>${x.papel ? `<span>${e(x.papel)}</span>` : ''}</span>`;
            return `<li>${x.github ? `<a href="${paginaDe(x.github)}">${dentro}</a>` : x.link ? `<a href="${e(x.link)}" rel="noopener nofollow ugc">${dentro}</a>` : `<span>${dentro}</span>`}</li>`;
        };
        const texto = markdown(p.pagina, { imagem: c => p.prontas.get(c) || null, mencao });
        await escrever(p.url, pagina({
            titulo: `${p.nome} | Build By Us`, atual: 'projetos', caminho: p.url, descricao: p.descricao || `Um projeto de ${nomeDe({ github: p.dono })}.`,
            imagem: p.capa ? `${p.url}partilha.jpg` : undefined, classe: `pagina-projeto letra-${p.letra}`,
            corpo: `<article style="${estilo(p)}" data-projeto="${e(chaveVisitas(p.id))}">
<header class="retalho frente padrao-${p.padrao}${p.capa ? '' : ' sem-capa'}">
<div class="apresentacao"><h1>${e(p.nome)}</h1>
${p.descricao ? `<p>${e(p.descricao)}</p>` : ''}
${p.links.length ? `<p class="botoes">${p.links.map(l => `<a class="botao" href="${e(l.url)}" rel="noopener nofollow ugc">${e(l.texto)}</a>`).join('')}</p>` : ''}</div>
${p.capa ? `<img class="capa" src="${p.prontas.get(p.capa).src}" alt="" width="${p.prontas.get(p.capa).largura}" height="${p.prontas.get(p.capa).altura}">` : ''}
</header>
<div class="colunas">
<div class="texto">${texto || '<p class="apagado">Ainda não há mais nada escrito sobre este projeto.</p>'}</div>
<aside>
<section><h2>Quem fez</h2><ul class="equipa">${p.pessoas.map(cartao).join('')}</ul></section>
<section><h2>Números</h2><p class="numeros">${contas(p)}</p></section>
${p.tags.length ? `<section><h2>Hashtags</h2><p class="etiquetas">${p.tags.map(t => `<a href="/projetos/?tag=${encodeURIComponent(t)}">#${e(t)}</a>`).join(' ')}</p></section>` : ''}
<section class="acoes">${coracao(p, '<span>Favorito</span>')}${p.repositorio ? `<a href="https://github.com/${e(p.repositorio)}" rel="noopener">Ver o código</a>` : ''}
<button type="button" class="ligacao" data-partilhar hidden>Partilhar</button>
<a href="${PRINCIPAL}/issues/new?template=denunciar.yml&amp;projeto=${encodeURIComponent(p.id)}">Denunciar</a></section>
</aside>
</div>
</article>`
        }));
    }

    // ---------- pessoas ----------
    const visiveis = [...pessoas.values()].filter(x => x.projetos.length || x.perfil).sort((a, b) => nomeDe(a).localeCompare(nomeDe(b), 'pt'));
    await escrever('/pessoas/', pagina({
        titulo: 'Pessoas | Build By Us', atual: 'pessoas', caminho: '/pessoas/', descricao: 'Quem faz os projetos do Build By Us.',
        corpo: `<h1>Pessoas</h1>
<ul class="gente">${visiveis.map(x => `<li><a href="${paginaDe(x.github)}"><img src="${foto(x.github, 160)}" alt="" width="72" height="72" loading="lazy"><strong>${e(nomeDe(x))}</strong><span>${plural(x.projetos.length, 'projeto', 'projetos')}</span></a></li>`).join('')}</ul>`
    }));
    for (const x of visiveis) {
        const meus = x.projetos.filter(({ projeto }) => projeto.dono.toLowerCase() === x.github.toLowerCase()).map(y => y.projeto);
        const outros = x.projetos.filter(({ projeto }) => projeto.dono.toLowerCase() !== x.github.toLowerCase()).map(y => y.projeto);
        const manta = lista => `<ul class="manta">${lista.map(quadrado).join('')}</ul>`;
        await escrever(paginaDe(x.github), pagina({
            titulo: `${nomeDe(x)} | Build By Us`, atual: 'pessoas', caminho: paginaDe(x.github), descricao: x.perfil?.sobre || `Projetos de ${nomeDe(x)} no Build By Us.`,
            corpo: `<header class="perfil"><img src="${foto(x.github, 240)}" alt="" width="112" height="112">
<div><h1>${e(nomeDe(x))}</h1>${x.perfil?.sobre ? `<p>${e(x.perfil.sobre)}</p>` : ''}
<p class="etiquetas"><a href="https://github.com/${e(x.github)}" rel="noopener">GitHub</a> ${(x.perfil?.links || []).map(l => `<a href="${e(l.url)}" rel="noopener nofollow ugc">${e(l.texto)}</a>`).join(' ')}</p></div></header>
${meus.length ? `<h2>Projetos</h2>${manta(meus)}` : ''}${outros.length ? `<h2>Também participou em</h2>${manta(outros)}` : ''}${x.projetos.length ? '' : '<p class="apagado">Ainda não tem projetos publicados.</p>'}`
        }));
    }

    // ---------- resto ----------
    await escrever('/participar/', pagina({
        titulo: 'Participar | Build By Us', atual: 'participar', caminho: '/participar/', descricao: 'Como mostrar o teu projeto no Build By Us.',
        corpo: `<div class="texto estreito"><h1>Juntar o meu projeto</h1>
<p>Serve qualquer coisa que tenhas feito: um jogo, um site, uma app, uma música, um robô. Só precisas de uma conta gratuita no <a href="https://github.com/signup">GitHub</a>, e dá para fazer tudo pelo telemóvel.</p>
<ol class="passos">
<li><h2>Pede acesso</h2><p>Conta em duas linhas o que queres mostrar. O pedido fica público no GitHub.</p><p><a class="botao" href="${PRINCIPAL}/issues/new?template=pedir-acesso.yml">Pedir acesso</a></p></li>
<li><h2>Recebe o teu espaço</h2><p>Se o pedido for aceite, recebes um convite por email para um repositório só teu, com o teu nome.</p></li>
<li><h2>Preenche a pasta do projeto</h2><p>Lá dentro há uma pasta de exemplo com três ficheiros: as informações, a capa e o texto da página. Muda-os para os teus.</p></li>
<li><h2>Espera uns minutos</h2><p>O site atualiza-se sozinho, normalmente em 10 a 15 minutos. Podes ter vários projetos: é uma pasta para cada um.</p></li>
</ol>
<h2>O que podes personalizar</h2>
<ul><li>Capa, cor, padrão do tecido e tipo de letra</li><li>Botões para onde quiseres: o projeto, a loja, as redes</li><li>Texto, fotografias e vídeos do YouTube</li><li>Hashtags e todas as pessoas que ajudaram</li></ul>
<h2>Regras</h2>
<ul><li>Mostra só projetos teus, ou em que participaste.</li><li>Nada de conteúdo ofensivo, ilegal ou enganador.</li><li>Pergunta às pessoas antes de as mencionares.</li></ul>
<p>Alguém te mencionou e não queres aparecer? <a href="${PRINCIPAL}/issues/new?template=nao-mencionar.yml">Pede para sair</a>.</p></div>`
    }));
    await escrever('/avisos/', pagina({
        titulo: 'Avisos | Build By Us', caminho: '/avisos/', descricao: 'Problemas encontrados nos projetos.',
        corpo: `<div class="texto estreito"><h1>Avisos</h1>${avisos.length ? `<p>Coisas a corrigir nas pastas dos projetos:</p><ul>${avisos.map(a => `<li><strong>${e(a.dono)}/${e(a.onde)}</strong>: ${e(a.mensagem)}</li>`).join('')}</ul>` : '<p>Está tudo em ordem.</p>'}</div>`
    }));
    await escrever('/404.html', pagina({ titulo: 'Página não encontrada | Build By Us', caminho: '/404.html', descricao: 'Esta página não existe.', corpo: '<div class="texto estreito"><h1>Este retalho não existe</h1><p>O projeto pode ter mudado de nome ou saído do site.</p><p><a class="botao" href="/projetos/">Ver todos os projetos</a></p></div>' }));
    await writeFile(path.join(saida, '.nojekyll'), '');
    return { projetos, avisos };
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
    const { projetos, avisos } = await gerar();
    console.log(`${projetos.length} projetos, ${avisos.length} avisos.`);
    for (const a of avisos) console.log(`- ${a.dono}/${a.onde}: ${a.mensagem}`.replace(/[\r\n]/g, ' '));
}
