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
            .replace(/`([^`]+)`/g, (_, codigo) => guardar(`<code>${escapar(codigo)}</code>`))
            .replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, (_, alt, caminho) => guardar(figura(alt, caminho)))
            .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, rotulo, endereco) => {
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
            .replace(/\*\*(?=\S)(.+?)(?<=\S)\*\*/g, '<strong>$1</strong>')
            .replace(/(^|[^\w*])\*(?=\S)([^*]+?)(?<=\S)\*(?![\w*])/g, '$1<em>$2</em>');
    }

    const linhas = String(texto).replace(/\u0000/g, '').replace(/\r\n?/g, '\n').split('\n');
    const saida = [];
    let i = 0;
    const especial = l => /^(#{1,6}\s|>|```|\s*[-*]\s|\s*\d+[.)]\s|(-{3,}|\*{3,})\s*$)/.test(l);
    const soImagens = l => /^(!\[[^\]]*\]\([^)\s]+\)\s*)+$/.test(l);
    while (i < linhas.length) {
        const linha = linhas[i];
        if (!linha.trim()) { i++; continue; }
        if (linha.startsWith('```')) {
            const codigo = [];
            for (i++; i < linhas.length && !linhas[i].startsWith('```'); i++) codigo.push(linhas[i]);
            i++;
            saida.push(`<pre><code>${escapar(codigo.join('\n'))}</code></pre>`);
            continue;
        }
        const titulo = /^(#{1,6})\s+(.*)$/.exec(linha);
        if (titulo) {
            const nivel = Math.min(titulo[1].length + 1, 4); // o h1 é o nome do projeto
            saida.push(`<h${nivel}>${emLinha(titulo[2])}</h${nivel}>`);
            i++;
            continue;
        }
        if (/^(-{3,}|\*{3,})\s*$/.test(linha)) { saida.push('<hr>'); i++; continue; }
        if (linha.startsWith('>')) {
            const citacao = [];
            for (; i < linhas.length && linhas[i].startsWith('>'); i++) citacao.push(linhas[i].replace(/^>\s?/, ''));
            saida.push(`<blockquote><p>${emLinha(citacao.join('\n')).replace(/\n/g, '<br>')}</p></blockquote>`);
            continue;
        }
        const lista = /^\s*([-*]|\d+[.)])\s/.exec(linha);
        if (lista) {
            const numerada = /\d/.test(lista[1]);
            const item = numerada ? /^\s*\d+[.)]\s+(.*)$/ : /^\s*[-*]\s+(.*)$/;
            const itens = [];
            for (let m; i < linhas.length && (m = item.exec(linhas[i])); i++) itens.push(`<li>${emLinha(m[1])}</li>`);
            if (itens.length) { saida.push(`<${numerada ? 'ol' : 'ul'}>${itens.join('')}</${numerada ? 'ol' : 'ul'}>`); continue; }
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
        for (i++; i < linhas.length && linhas[i].trim() && !especial(linhas[i]) && !soImagens(linhas[i]) && !youtube(linhas[i].trim()); i++) paragrafo.push(linhas[i]);
        saida.push(`<p>${emLinha(paragrafo.join('\n')).replace(/\n/g, '<br>')}</p>`);
    }
    return repor(saida.join('\n'));
}
