// Transforma o pagina.md em HTML. Escapa sempre o texto primeiro, por isso o que as pessoas escrevem
// nunca chega ao site como código: só sai daqui o HTML que este ficheiro escreve.
export const escapar = texto => String(texto).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

/** Só http e https. Devolve null para tudo o resto (javascript:, data:, ...). */
export function linkSeguro(endereco) {
    try {
        const url = new URL(String(endereco).trim());
        return ['http:', 'https:'].includes(url.protocol) ? url.href : null;
    } catch { return null; }
}

const youtube = linha => /^https:\/\/(?:www\.|m\.)?(?:youtube\.com\/(?:watch\?(?:[^\s]*&)?v=|shorts\/)|youtu\.be\/)([\w-]{11})(?:[?&][^\s]*)?$/.exec(linha)?.[1];

/**
 * opcoes.imagem(caminho) devolve { src, largura, altura } ou null
 * opcoes.ampliar(imagem, descrição) envolve as imagens das galerias num botão
 * opcoes.mencao(nome) devolve o HTML de uma menção
 */
export function markdown(texto, { imagem = () => null, ampliar = html => html, mencao = nome => `@${nome}` } = {}) {
    const guardados = [];
    const guardar = html => `\u0000${guardados.push(html) - 1}\u0000`;
    const repor = html => {
        while (/\u0000\d+\u0000/.test(html)) html = html.replace(/\u0000(\d+)\u0000/g, (_, n) => guardados[n]);
        return html;
    };

    const figura = (alt, caminho) => {
        const img = imagem(caminho);
        return img ? `<img src="${escapar(img.src)}" alt="${escapar(alt)}" width="${img.largura}" height="${img.altura}" loading="lazy">` : '';
    };

    function emLinha(cru) {
        let s = cru
            .replace(/(`+)(?!`)(.+?)(?<!`)\1(?!`)/g, (_, aspas, codigo) => guardar(`<code>${escapar(aspas.length > 1 ? codigo.trim() : codigo)}</code>`))
            .replace(/\\([!-/:-@[-`{-~])/g, (_, sinal) => guardar(escapar(sinal)))
            .replace(/<br\s*\/?>/gi, () => guardar('<br>'))
            .replace(/<(kbd|sub|sup|b|i|u|s|em|strong|mark)>([^<>]*)<\/\1>/gi, (_, tag, dentro) => guardar(`<${tag.toLowerCase()}>`) + dentro + guardar(`</${tag.toLowerCase()}>`))
            .replace(/<(https?:\/\/[^\s<>]+)>/g, '$1')
            .replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, (_, alt, caminho) => guardar(figura(alt, caminho)))
            .replace(/\[([^\]]+)\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g, (_, rotulo, endereco) => {
                const url = linkSeguro(endereco);
                return url ? guardar(`<a href="${escapar(url)}" rel="noopener nofollow ugc">${formatar(rotulo)}</a>`) : rotulo;
            })
            .replace(/https?:\/\/[^\s<>()\u0000]+[^\s<>().,;:!?\u0000]/g, endereco => {
                const url = linkSeguro(endereco);
                return url ? guardar(`<a href="${escapar(url)}" rel="noopener nofollow ugc">${escapar(endereco)}</a>`) : endereco;
            })
            .replace(/(^|[^\w@/.])@([a-zA-Z0-9](?:[a-zA-Z0-9-]{0,38}))(?![\w@])/g, (_, antes, nome) => antes + guardar(mencao(nome)));
        return formatar(s);
    }
    function formatar(s) {
        return escapar(s)
            .replace(/\*\*\*(?=\S)([^*]+?)(?<=\S)\*\*\*/g, '<strong><em>$1</em></strong>')
            .replace(/(?<![\p{L}\p{N}_])__(?=\S)([^_]+?)(?<=\S)__(?![\p{L}\p{N}_])/gu, '<strong>$1</strong>')
            .replace(/(?<![\p{L}\p{N}_])_(?=\S)([^_]+?)(?<=\S)_(?![\p{L}\p{N}_])/gu, '<em>$1</em>')
            .replace(/~~(?=\S)([^~]+?)(?<=\S)~~/g, '<del>$1</del>')
            .replace(/\*\*(?=\S)(.+?)(?<=\S)\*\*/g, '<strong>$1</strong>')
            .replace(/(^|[^\w*])\*(?=\S)([^*]+?)(?<=\S)\*(?![\w*])/g, '$1<em>$2</em>');
    }

    const MARCA = /^(\s*)([-*+]|\d{1,9}[.)])(\s+|$)/;
    const RISCO = /^ {0,3}([-*_])(\s*\1){2,}\s*$/;
    const CERCA = /^ {0,3}(`{3,}|~{3,})/;
    const especial = l => /^(#{1,6}\s|>)/.test(l) || /^\s*([-*+]|\d{1,9}[.)])\s/.test(l) || CERCA.test(l) || RISCO.test(l);
    const soImagens = l => /^(!\[[^\]]*\]\([^)\s]+\)\s*)+$/.test(l);
    const celulas = l => l.trim().replace(/^\|/, '').replace(/(?<!\\)\|$/, '').split(/(?<!\\)\|/).map(c => c.trim().replace(/\\\|/g, '|'));
    /** O alinhamento de cada coluna, se nesta linha começar uma tabela. */
    const tabela = (linhas, i) => {
        if (!linhas[i].includes('|') || !linhas[i + 1]?.includes('-') || !/^[\s|:-]+$/.test(linhas[i + 1])) return null;
        const riscos = celulas(linhas[i + 1]);
        if (riscos.length !== celulas(linhas[i]).length || !riscos.every(c => /^:?-+:?$/.test(c))) return null;
        return riscos.map(c => c.endsWith(':') ? (c.startsWith(':') ? 'centro' : 'direita') : '');
    };

    function blocos(linhas, fundo = 0) {
        const saida = [];
        let i = 0;
        while (i < linhas.length) {
            const linha = linhas[i];
            if (!linha.trim()) { i++; continue; }
            const cerca = CERCA.exec(linha)?.[1];
            if (cerca) {
                const codigo = [];
                const fim = l => l.trim().startsWith(cerca) && !l.trim().replaceAll(cerca[0], '');
                for (i++; i < linhas.length && !fim(linhas[i]); i++) codigo.push(linhas[i]);
                i++;
                saida.push(`<pre><code>${escapar(codigo.join('\n'))}</code></pre>`);
                continue;
            }
            if (linha.startsWith('<!--')) { // um comentário não aparece
                while (i < linhas.length && !linhas[i].includes('-->')) i++;
                i++;
                continue;
            }
            if (/^<details( open)?>\s*$/i.test(linha) && fundo < 8) {
                const dentro = [];
                for (let abertos = 1; ++i < linhas.length;) {
                    if (/^<details\b/i.test(linhas[i])) abertos++;
                    if (/^<\/details>/i.test(linhas[i]) && !--abertos) break;
                    dentro.push(linhas[i]);
                }
                i++;
                const resumo = /^\s*<summary>(.*?)<\/summary>\s*$/i.exec(dentro[0] || '');
                if (resumo) dentro.shift();
                saida.push(`<details><summary>${resumo ? emLinha(resumo[1]) : '…'}</summary>${blocos(dentro, fundo + 1)}</details>`);
                continue;
            }
            const titulo = /^(#{1,6})\s+(.*)$/.exec(linha);
            if (titulo) {
                const nivel = Math.min(titulo[1].length + 1, 4); // o h1 é o nome do projeto
                saida.push(`<h${nivel}>${emLinha(titulo[2].trimEnd().replace(/(?<=\s)#+$/, '').trimEnd())}</h${nivel}>`);
                i++;
                continue;
            }
            if (RISCO.test(linha)) { saida.push('<hr>'); i++; continue; }
            if (linha.startsWith('>') && fundo < 8) {
                const citacao = [];
                for (; i < linhas.length && linhas[i].startsWith('>'); i++) citacao.push(linhas[i].replace(/^>\s?/, ''));
                const aviso = /^\[!(note|tip|important|warning|caution)\]\s*$/i.exec(citacao[0])?.[1];
                if (aviso) citacao[0] = `**${aviso[0].toUpperCase()}${aviso.slice(1).toLowerCase()}**`;
                saida.push(`<blockquote>${blocos(citacao, fundo + 1)}</blockquote>`);
                continue;
            }
            const alinhar = tabela(linhas, i);
            if (alinhar) {
                const fila = (l, tag) => {
                    const c = celulas(l);
                    return `<tr>${alinhar.map((a, n) => `<${tag}${a && ` class="${a}"`}>${emLinha(c[n] || '')}</${tag}>`).join('')}</tr>`;
                };
                const cabeca = fila(linha, 'th');
                const corpo = [];
                for (i += 2; i < linhas.length && linhas[i].trim() && !especial(linhas[i]); i++) corpo.push(fila(linhas[i], 'td'));
                saida.push(`<div class="tabela"><table><thead>${cabeca}</thead>${corpo.length ? `<tbody>${corpo.join('')}</tbody>` : ''}</table></div>`);
                continue;
            }
            const marca = MARCA.exec(linha);
            if (marca && marca[3] && fundo < 8) {
                const margem = marca[1].length;
                const tipo = m => /\d/.test(m[2]) ? 'ol' : 'ul';
                const lista = tipo(marca);
                const itens = [];
                let recuo = 0;
                for (; i < linhas.length; i++) {
                    const l = linhas[i];
                    const m = MARCA.exec(l);
                    const dentro = l.search(/\S/);
                    if (!l.trim()) {
                        // Uma linha vazia só continua a lista se a seguir vier mais dela.
                        let j = i;
                        while (j < linhas.length && !linhas[j].trim()) j++;
                        const seguinte = j < linhas.length && MARCA.exec(linhas[j]);
                        const mais = j < linhas.length && (linhas[j].search(/\S/) >= margem + 2 || (seguinte && seguinte[1].length >= margem && tipo(seguinte) === lista && !RISCO.test(linhas[j])));
                        if (!mais) break;
                        itens.at(-1).push('');
                    } else if (m && dentro < margem + 2) {
                        if (dentro < margem || tipo(m) !== lista || RISCO.test(l)) break;
                        recuo = m[0].length;
                        itens.push([l.slice(recuo)]);
                    } else if (dentro >= margem + 2) itens.at(-1).push(l.slice(Math.min(dentro, recuo)));
                    else if (especial(l) || tabela(linhas, i) || !linhas[i - 1].trim()) break;
                    else itens.at(-1).push(l);
                }
                const html = itens.map(item => {
                    const tarefa = /^\[([ xX])\]\s+/.exec(item[0]);
                    if (tarefa) item[0] = item[0].slice(tarefa[0].length);
                    // O texto do ponto fica sem parágrafo, a não ser que haja vários.
                    let dentro = blocos(item, fundo + 1);
                    if ((dentro.match(/<p>/g) || []).length === 1) dentro = dentro.replace(/^<p>([\s\S]*?)<\/p>\n?/, '$1');
                    return tarefa ? `<li class="tarefa"><input type="checkbox" disabled${tarefa[1] === ' ' ? '' : ' checked'}> ${dentro}</li>` : `<li>${dentro}</li>`;
                });
                const inicio = lista === 'ol' ? parseInt(marca[2], 10) : 1;
                saida.push(`<${lista}${inicio === 1 ? '' : ` start="${inicio}"`}>${html.join('')}</${lista}>`);
                continue;
            }
            const video = youtube(linha.trim());
            if (video) {
                saida.push(`<div class="video"><iframe src="https://www.youtube-nocookie.com/embed/${video}" title="Vídeo" loading="lazy" allow="fullscreen; picture-in-picture" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe></div>`);
                i++;
                continue;
            }
            if (soImagens(linha)) {
                const fotos = [];
                for (; i < linhas.length && soImagens(linhas[i]); i++) for (const m of linhas[i].matchAll(/!\[([^\]]*)\]\(([^)\s]+)\)/g)) fotos.push(figura(m[1], m[2]) && ampliar(figura(m[1], m[2]), m[1]));
                const boas = fotos.filter(Boolean);
                if (boas.length) saida.push(`<div class="galeria">${boas.join('')}</div>`);
                continue;
            }
            const paragrafo = [linha];
            let sublinhado = null;
            for (i++; i < linhas.length && linhas[i].trim(); i++) {
                sublinhado = /^ {0,3}(=+|-{2,})\s*$/.exec(linhas[i])?.[1][0]; // "Título" com ==== ou ---- por baixo
                if (sublinhado) { i++; break; }
                if (especial(linhas[i]) || soImagens(linhas[i]) || youtube(linhas[i].trim()) || tabela(linhas, i)) break;
                paragrafo.push(linhas[i]);
            }
            const html = emLinha(paragrafo.map(l => l.trim().replace(/\\$/, '')).join('\n')).replace(/\n/g, '<br>');
            saida.push(sublinhado ? `<h${sublinhado === '=' ? 2 : 3}>${html}</h${sublinhado === '=' ? 2 : 3}>` : `<p>${html}</p>`);
        }
        return saida.join('\n');
    }
    const linhas = String(texto).replace(/\u0000/g, '').replace(/\r\n?/g, '\n').split('\n').map(l => l.replace(/^[ \t]+/, m => m.replace(/\t/g, '    ')));
    return repor(blocos(linhas));
}
