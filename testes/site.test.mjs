import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, symlink, writeFile, access } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import sharp from 'sharp';
import { chaveProjeto, chaveVisitas, continuar, juntar } from '../gerador/comum.mjs';
import { gerar, tinta } from '../gerador/gerar.mjs';
import { formasDe, grupoDe, hashtag, nomeEm } from '../gerador/hashtags.mjs';
import { lerPessoa, slug } from '../gerador/ler.mjs';
import { formatar, LINGUAS, TEXTOS } from '../gerador/linguas.mjs';
import { linkSeguro, markdown } from '../gerador/markdown.mjs';

async function criar(ficheiros) {
    const raiz = await mkdtemp(path.join(os.tmpdir(), 'manta-'));
    for (const [nome, conteudo] of Object.entries(ficheiros)) {
        await mkdir(path.dirname(path.join(raiz, nome)), { recursive: true });
        await writeFile(path.join(raiz, nome), typeof conteudo === 'string' || Buffer.isBuffer(conteudo) ? conteudo : JSON.stringify(conteudo));
    }
    return raiz;
}
const png = () => sharp({ create: { width: 60, height: 40, channels: 3, background: '#f00' } }).png().toBuffer();
const existe = f => access(f).then(() => true, () => false);

test('markdown: formatação', () => {
    assert.equal(markdown('# Olá\n\nUm **dois** *três*'), '<h2>Olá</h2>\n<p>Um <strong>dois</strong> <em>três</em></p>');
    assert.equal(markdown('- a\n- b'), '<ul><li>a</li><li>b</li></ul>');
    assert.match(markdown('[site](https://exemplo.pt)'), /<a href="https:\/\/exemplo\.pt\/" rel="[^"]*nofollow[^"]*">site<\/a>/);
    assert.match(markdown('https://youtu.be/dQw4w9WgXcQ'), /youtube-nocookie\.com\/embed\/dQw4w9WgXcQ/);
    assert.match(markdown('Olá @maria, e mail@exemplo.pt', { mencao: n => `[${n}]` }), /Olá \[maria\], e mail@exemplo\.pt/);
    assert.match(markdown('Olá @maria.', { mencao: n => `[${n}]` }), /Olá \[maria\]\./);
});

test('markdown: tabelas', () => {
    assert.equal(markdown('Teclas:\n| PC | Ação |\n| --- | :-: |\n| E | **Usar** |\n| a \\| b |\n\nfim'),
        '<p>Teclas:</p>\n<div class="tabela"><table><thead><tr><th>PC</th><th class="centro">Ação</th></tr></thead><tbody><tr><td>E</td><td class="centro"><strong>Usar</strong></td></tr><tr><td>a | b</td><td class="centro"></td></tr></tbody></table></div>\n<p>fim</p>');
    assert.equal(markdown('a | b\nc | d'), '<p>a | b<br>c | d</p>');
});

test('markdown: o resto do que se usa no GitHub', () => {
    const casos = {
        '- a\n  - b\n    - c\n- d': '<ul><li>a<ul><li>b<ul><li>c</li></ul></li></ul></li><li>d</li></ul>',
        '3. a\n\n4. b': '<ol start="3"><li>a</li><li>b</li></ol>',
        '1. a\n   ```\n   x\n   ```\n2. b': '<ol><li>a<pre><code>x</code></pre></li><li>b</li></ol>',
        '+ [x] feito\n+ [ ] falta': '<ul><li class="tarefa"><input type="checkbox" disabled checked> feito</li><li class="tarefa"><input type="checkbox" disabled> falta</li></ul>',
        '~~não~~ _sim_ __muito__ ***tudo*** nome_de_ficheiro': '<p><del>não</del> <em>sim</em> <strong>muito</strong> <strong><em>tudo</em></strong> nome_de_ficheiro</p>',
        '\\*nada\\* <kbd>E</kbd> a<br>b': '<p>*nada* <kbd>E</kbd> a<br>b</p>',
        'Título\n===\nOutro\n---': '<h2>Título</h2>\n<h3>Outro</h3>',
        '## Fim ##\n<!-- nota -->\n~~~js\n1 < 2\n~~~': '<h3>Fim</h3>\n<pre><code>1 &lt; 2</code></pre>',
        '<details>\n<summary>**Mais**</summary>\n\ntexto\n</details>\nfim': '<details><summary><strong>Mais</strong></summary><p>texto</p></details>\n<p>fim</p>',
        '> [!TIP]\n> - a': '<blockquote><p><strong>Tip</strong></p>\n<ul><li>a</li></ul></blockquote>'
    };
    for (const [md, html] of Object.entries(casos)) assert.equal(markdown(md), html, md);
    assert.match(markdown('[a](https://a.pt "título") <https://b.pt>'), /href="https:\/\/a\.pt\/"[^>]*>a<\/a> <a href="https:\/\/b\.pt\/"/);
    assert.doesNotMatch(markdown('<b onclick=x>a</b> <kbd><script>x</script></kbd> | <img src=x onerror=y>'), /<(b|script|img)/);
});

test('markdown: nada passa como código', () => {
    for (const mau of ['<script>alert(1)</script>', '<img src=x onerror=alert(1)>', '[x](javascript:alert(1))', '[x](data:text/html,<script>1</script>)', '![x" onerror="alert(1)](a.png)', '`<script>`', '[<img src=x onerror=1>](https://a.pt/"onmouseover="1)', '```\n</code><script>1</script>\n```', '@a"><script>', '\u00000\u0000 \u000099\u0000', 'https://a.pt/"><script>1</script>']) {
        const html = markdown(mau, { imagem: () => ({ src: '/1.webp', largura: 1, altura: 1 }) });
        assert.doesNotMatch(html, /<script|<[^>]*\son\w+\s*=(?![^<]*&quot;)|href="(?!https?:)|\u0000/i, `${mau} -> ${html}`);
        for (const [etiqueta] of html.matchAll(/<[^>]+>/g)) assert.doesNotMatch(etiqueta.replace(/"[^"]*"/g, '""'), /\son\w+/i, etiqueta);
    }
});

test('markdown: textos estranhos não o prendem', () => {
    for (const t of ['- ', '1. ', '*'.repeat(5000), '['.repeat(5000), '`'.repeat(5000), '@'.repeat(5000), '>\n>\n', '```', '#', '-\t']) {
        const inicio = Date.now();
        markdown(t);
        assert.ok(Date.now() - inicio < 1000, t.slice(0, 10));
    }
});

test('links, nomes e cores', () => {
    assert.equal(linkSeguro('javascript:alert(1)'), null);
    assert.equal(linkSeguro('exemplo.pt'), null);
    assert.equal(slug('O Meu Jogo: Ação!'), 'o-meu-jogo-acao');
    assert.equal(tinta('#ffffff'), '#000000');
    assert.equal(tinta('#1e3550'), '#ffffff');
    assert.ok(chaveVisitas(`${'a'.repeat(39)}/${'b'.repeat(40)}`).split('/')[1].length <= 64);
});

test('erros de escrita dão avisos claros e não estragam o resto', async () => {
    const pasta = await criar({
        'bom/projeto.json': { nome: 'Bom' },
        'virgula/projeto.json': '{\n  "nome": "X",\n  "tags": ["a"],\n}',
        'semnome/projeto.json': { descricao: 'x' },
        'escondido/projeto.json': { nome: 'E', publicar: false },
        'estranho/projeto.json': { nome: 'S', tags: 'a', links: [{ texto: 'x', url: 'javascript:1' }], pessoas: [{}, 'maria', { nome: 'Zé' }], cor: 'azul', padrao: 'veludo', capa: 'nao-ha.png', repositorio: 'https://github.com/a/b' },
        'documentos/ler.txt': 'x'
    });
    const { projetos, avisos } = await lerPessoa(pasta, 'dono');
    assert.deepEqual(projetos.map(p => p.nome), ['Bom', 'S']);
    assert.match(avisos.find(a => a.onde === 'virgula').mensagem.pt, /linha 4/);
    assert.match(avisos.find(a => a.onde === 'virgula').mensagem.en, /line 4/);
    assert.deepEqual(projetos[1].pessoas.map(p => p.github || p.nome), ['dono', 'maria', 'Zé']);
    assert.equal(avisos.filter(a => a.onde === 'estranho').length, 6);
});

test('não se consegue ler ficheiros de fora da pasta', async () => {
    const pasta = await criar({ 'segredo.png': await png(), 'p/projeto.json': { nome: 'P', capa: '../segredo.png' }, 'p/pagina.md': '![a](/etc/passwd) ![b](atalho.png) ![c](pasta/segredo.png)' });
    await symlink(path.join(pasta, 'segredo.png'), path.join(pasta, 'p/atalho.png'));
    await symlink(pasta, path.join(pasta, 'p/pasta'));
    const { projetos } = await lerPessoa(pasta, 'dono');
    assert.equal(projetos[0].capa, null);
    assert.equal(projetos[0].imagens.size, 0);
});

test('site completo: menções, bloqueios e quem não quer aparecer', async () => {
    const mau = '"><script>alert(1)</script>';
    const raiz = await criar({
        'repos/Ana/perfil.json': { nome: 'Ana Silva' },
        'repos/Ana/jogo/projeto.json': { nome: `Jogo ${mau}`, descricao: mau, capa: 'c.png', tags: ['jogo', mau], links: [{ texto: 'Jogar', url: 'https://example.com/' }, { texto: 'Outro', url: 'https://example.org/' }], pessoas: [{ github: 'rui', papel: mau }, { github: 'eva' }, { nome: 'Zé' }] },
        'repos/Ana/jogo/pagina.md': 'Com @Rui e @eva ![x](falsa.png)',
        'repos/Ana/jogo/c.png': await png(),
        'repos/Ana/jogo/falsa.png': '<svg onload="alert(1)">',
        'repos/Ana/mau/projeto.json': { nome: 'Bloqueado' },
        'repos/intruso/x/projeto.json': { nome: 'Intruso' },
        'aprovados.json': { pessoas: ['ana', 'falta'], projetos_bloqueados: ['Ana/mau'], nao_mencionar: ['@Eva'] },
        'estado.json': { repos: {}, projetos: { 'ana/jogo': { desde: '2026-01-01', visitas: 1234, aberturas: 7, downloads: 5 } } }
    });
    const f = n => path.join(raiz, n);
    const { projetos, avisos } = await gerar({ repos: f('repos'), saida: f('fora'), aprovados: f('aprovados.json'), estado: f('estado.json') });
    assert.equal(projetos.length, 1);
    assert.equal(avisos.length, 2);
    const inicio = await readFile(f('fora/index.html'), 'utf8');
    const jogo = await readFile(f('fora/p/ana/jogo/index.html'), 'utf8');
    const todos = await readFile(f('fora/projects/index.html'), 'utf8');
    assert.match(todos, /data-favorito="ana\/jogo"/);
    for (const html of [inicio, todos, jogo]) {
        assert.doesNotMatch(html, /<script>|eva/i);
        assert.doesNotMatch(html, /Bloqueado|Intruso/);
    }
    assert.match(jogo, /href="\/people\/rui\/" translate="no">@rui/);
    assert.match(jogo, /data-t="alguem">someone/);
    assert.match(jogo, /5 downloads/);
    assert.equal(jogo.match(/data-abrir="buildbyus\.github\.io\/ana\.jogo\.open"/g).length, 1, 'só o primeiro botão conta');
    assert.match(jogo, /played 7 times/);
    assert.ok(await existe(f('fora/people/rui/index.html')));
    assert.ok(!await existe(f('fora/people/eva/index.html')));
    assert.ok(await existe(f('fora/p/ana/jogo/quadrado.webp')));
});

test('todas as línguas têm todos os textos, com as mesmas variáveis', () => {
    const variaveis = t => [...new Set(t.match(/\{\w+\}/g) || [])].sort().join();
    for (const lingua of Object.keys(LINGUAS)) for (const [chave, texto] of Object.entries(TEXTOS[lingua])) {
        assert.ok(texto, `${lingua} ${chave}`);
        assert.equal(variaveis(texto), variaveis(TEXTOS.en[chave]), `${lingua} ${chave}`);
        assert.equal(texto.includes('|'), TEXTOS.en[chave].includes('|'), `${lingua} ${chave}`);
    }
    assert.equal(formatar(TEXTOS.en.visitas, 'en', { n: 1 }), '1 visit');
    assert.equal(formatar(TEXTOS.pt.visitas, 'pt', { n: 2 }), '2 visitas');
    assert.equal(formatar(TEXTOS.pt.visitas, 'pt', { n: 0 }), '0 visitas');
});

test('ficheiros em inglês e textos em várias línguas', async () => {
    const pasta = await criar({
        'profile.json': { name: 'Ana', about: { en: 'Hi', pt: 'Olá' } },
        'game/project.json': { publish: true, name: 'Game', description: { en: 'Fun', pt: 'Giro', '"><script>': 'x' }, pattern: 'dots', font: 'mono', color: '#112233', links: [{ text: 'Play', url: 'https://a.pt' }], people: [{ name: 'Zé', role: { en: 'Art', fr: 'Dessin' } }] },
        'game/page.md': 'Hello', 'game/page.pt.md': 'Olá', 'game/page.x.md': 'não', 'game/notes.md': 'não'
    });
    const { perfil, projetos: [p], avisos } = await lerPessoa(pasta, 'ana');
    assert.deepEqual(avisos, []);
    assert.deepEqual(perfil.sobre, { en: 'Hi', pt: 'Olá' });
    assert.deepEqual([p.lingua, p.padrao, p.letra, p.cor], ['en', 'bolinhas', 'maquina', '#112233']);
    assert.deepEqual(p.descricao, { en: 'Fun', pt: 'Giro' });
    assert.deepEqual(p.paginas, { en: 'Hello', pt: 'Olá' });
    assert.deepEqual(p.links[0].texto, { en: 'Play' });
    assert.deepEqual(p.pessoas[1].papel, { en: 'Art', fr: 'Dessin' });
});

test('hashtags iguais em línguas diferentes contam como a mesma', () => {
    for (const forma of ['jogo', 'Jogos', '#game', 'GAME', 'jeu', 'Spiel']) assert.equal(hashtag(forma), 'game');
    assert.equal(hashtag('Robótica'), 'robotics');
    assert.equal(hashtag('C++'), 'cpp');
    assert.equal(hashtag('c#'), 'csharp');
    assert.equal(hashtag('Inteligência Artificial'), 'ai');
    assert.equal(hashtag('Pão de Ló!'), 'pão-de-ló');
    assert.equal(grupoDe('game'), 'tipo');
    assert.equal(grupoDe('pão-de-ló'), 'outras');
    assert.equal(nomeEm('game', 'pt'), 'jogo');
    assert.ok(formasDe('game').includes('juego'));
    assert.deepEqual(formasDe('pão-de-ló'), ['pao-de-lo']);
});

test('o link principal diz se é o mesmo projeto', () => {
    const chave = url => chaveProjeto([{ url }, { url: 'https://outro.pt/' }]);
    for (const url of ['http://www.jogo.pt', 'https://JOGO.pt/', 'https://jogo.pt/index.html', 'https://jogo.pt/#topo']) assert.equal(chave(url), chave('https://jogo.pt/'), url);
    assert.notEqual(chave('https://jogo.pt/a'), chave('https://jogo.pt/b'));
    assert.notEqual(chave('https://youtube.com/watch?v=1'), chave('https://youtube.com/watch?v=2'));
    for (const url of ['https://example.com', 'https://www.example.com/x', 'http://localhost:8080/', 'https://github.com/ana', 'https://github.com/ana/']) assert.equal(chave(url), null, url);
    assert.ok(chave('https://github.com/ana/jogo'));
    for (const url of ['https://github.com/Ana/Jogo/', 'https://github.com/ana/jogo.git']) assert.equal(chave(url), chave('https://github.com/ana/jogo'), url);
    assert.equal(chave('https://jogo.pt/?utm_source=whatsapp&fbclid=x'), chave('https://jogo.pt'));
    assert.notEqual(chave('https://jogo.pt/?nivel=1'), chave('https://jogo.pt/?nivel=2'));
    for (const url of ['https://youtu.be/abc?si=x', 'https://m.youtube.com/watch?feature=share&v=abc']) assert.equal(chave(url), chave('https://www.youtube.com/watch?v=abc'), url);
    assert.equal(chaveProjeto([]), null);
});

test('páginas do mesmo projeto ficam juntas, pela ordem em que foram publicadas', () => {
    const p = (dono, desde, url, extra = {}) => ({ dono, desde, links: url ? [{ url }] : [], visitas: 2, downloads: null, repositorio: null, tags: [], pessoas: [{ github: dono }], ...extra });
    const codigo = { repositorio: 'ana/jogo', downloads: 5 };
    const [ana, rui, eva, outro, semLink] = [p('ana', '2026-02-02T10:00:00Z', 'https://jogo.pt', codigo), p('rui', '2026-02-01', 'http://jogo.pt/', { ...codigo, repositorio: 'Ana/Jogo' }), p('eva', '2026-02-02T09:00:00Z', 'https://jogo.pt', { downloads: 3, repositorio: 'eva/x', pessoas: [{ github: 'eva' }, { github: 'Ana' }] }), p('rui', '2026-02-05', 'https://jogo.pt'), p('ana', '2026-01-01')];
    const juntos = juntar([ana, rui, eva, outro, semLink]);
    const jogo = juntos.find(g => g.paginas.length > 1);
    assert.deepEqual(jogo.paginas, [rui, outro, eva, ana], 'as duas do rui ficam seguidas');
    assert.equal(juntos.length, 2, 'a que não tem link fica sozinha');
    assert.equal(jogo.visitas, 8);
    assert.equal(jogo.downloads, 8, 'o mesmo código só conta uma vez');
    assert.deepEqual(jogo.pessoas.map(x => x.github), ['rui', 'eva', 'Ana']);
});

test('as subferramentas aparecem na página do projeto a que pertencem', async () => {
    const raiz = await criar({
        'repos/ana/base/projeto.json': { nome: 'Base', links: [{ texto: 'Abrir', url: 'https://base.pt' }] },
        'repos/ana/extra/project.json': { name: 'Extra', part_of: 'base' },
        'repos/ana/perdida/projeto.json': { nome: 'Perdida', parte_de: 'nada' },
        'repos/rui/alheia/projeto.json': { nome: 'Alheia', parte_de: 'base' },
        'aprovados.json': { pessoas: ['ana', 'rui'] }, 'estado.json': { projetos: {} }
    });
    const { avisos } = await gerar({ repos: path.join(raiz, 'repos'), saida: path.join(raiz, 'site'), aprovados: path.join(raiz, 'aprovados.json'), estado: path.join(raiz, 'estado.json') });
    const ler = id => readFile(path.join(raiz, 'site/p', id, 'index.html'), 'utf8');
    const [base, extra, alheia] = await Promise.all(['ana/base', 'ana/extra', 'rui/alheia'].map(ler));
    const seccao = base.split('data-t="subferramentas"')[1].split('</section>')[0];
    assert.match(seccao, /Extra/);
    assert.doesNotMatch(seccao, /Alheia|Perdida/, 'ninguém se junta ao projeto de outra pessoa');
    assert.equal(base.split('href="/p/ana/extra/"').length, 2, 'não se repete em Mais projetos');
    assert.match(extra.split('data-t="faz_parte"')[1].split('</section>')[0], /class="retalho projeto[^]*href="\/p\/ana\/base\/"/);
    assert.equal(extra.split('href="/p/ana/base/"').length, 2, 'nem o principal se repete');
    assert.doesNotMatch(extra + alheia, /data-t="subferramentas"/);
    assert.deepEqual(avisos.map(a => a.onde).sort(), ['alheia', 'perdida']);
});

test('menu e páginas de um projeto com duas páginas', async () => {
    const projeto = (nome, mais) => ({ publish: true, name: nome, links: [{ text: 'Play', url: 'https://jogo.pt' }], ...mais });
    const raiz = await criar({
        'repos/ana/jogo/project.json': projeto('Primeiro'), 'repos/rui/som/project.json': projeto('Segundo'), 'repos/rui/so/project.json': { publish: true, name: 'Sozinho' },
        'aprovados.json': { pessoas: ['rui', 'ana'] },
        'estado.json': { repos: {}, projetos: { 'ana/jogo': { desde: '2026-01-01', visitas: 3 }, 'rui/som': { desde: '2026-01-02', visitas: 4 } } }
    });
    const f = n => path.join(raiz, n);
    const { projetos, paginas } = await gerar({ repos: f('repos'), saida: f('fora'), aprovados: f('aprovados.json'), estado: f('estado.json') });
    assert.deepEqual([projetos.length, paginas.length], [2, 3]);
    const ler = n => readFile(f(`fora/${n}index.html`), 'utf8');
    const [menu, rui, so] = [await ler('projects/'), await ler('p/rui/som/'), await ler('p/rui/so/')];
    assert.equal(menu.match(/class="monte/g).length, 1);
    assert.ok(menu.indexOf('/p/ana/jogo/') < menu.indexOf('/p/rui/som/'));
    assert.match(menu, /data-visitas="buildbyus\.github\.io\/ana\.jogo buildbyus\.github\.io\/rui\.som" data-n="3 4"[^>]*>7 visits/);
    assert.match(rui, /<a href="\/p\/rui\/som\/" aria-current="page"/);
    assert.match(rui, /class="numeros">[^]*?4 visits/, 'na página, só as visitas dela');
    assert.doesNotMatch(so, /separadores|class="paginas"/);
    const pessoa = await ler('people/rui/');
    assert.ok(pessoa.indexOf('/p/rui/som/') < pessoa.indexOf('/p/ana/jogo/'), 'na página de uma pessoa, a dela está à frente');
});

test('quem desaparece por engano, ou muda o nome da pasta, não perde nada', () => {
    const agora = '2026-03-01T10:00:00.000Z', p = (id, nome, chave = null) => ({ id, nome, chave });
    const jogo = { desde: '2026-01-01', visitas: 9, aberturas: 4, downloads: 2, nome: 'Jogo', chave: 'jogo.pt' };
    const som = { desde: '2026-01-02', visitas: 5, aberturas: 0, downloads: null, nome: 'Som', chave: null };
    const estado = { projetos: { 'ana/jogo': jogo, 'rui/som': som } };

    let r = continuar(estado, [p('rui/som', 'Som')], agora);
    assert.deepEqual(r.ausentes, { 'ana/jogo': { ...jogo, saiu: agora } });
    const depois = continuar(r, [p('rui/som', 'Som'), p('ana/jogo', 'Jogo', 'jogo.pt')], '2026-03-20T10:00:00.000Z');
    assert.deepEqual([depois.projetos['ana/jogo'], depois.ausentes], [jogo, {}]);
    const tarde = continuar(r, [p('ana/jogo', 'Jogo', 'jogo.pt')], '2026-05-20T10:00:00.000Z');
    assert.equal(tarde.projetos['ana/jogo'].desde, '2026-05-20T10:00:00.000Z', 'ao fim de 30 dias começa de novo');

    // Mudou a pasta, e depois outra vez
    r = continuar(estado, [p('ana/jogo-novo', 'Outro nome', 'jogo.pt'), p('rui/musica', 'Som')], agora);
    assert.deepEqual(r.projetos['ana/jogo-novo'], { ...jogo, nome: 'Outro nome', contador: 'ana/jogo', antigos: ['ana/jogo'] });
    assert.deepEqual([r.projetos['rui/musica'].visitas, r.projetos['rui/musica'].contador], [5, 'rui/som']);
    assert.deepEqual(r.ausentes, {});
    const outra = continuar(r, [p('ana/final', 'Outro nome', 'jogo.pt'), p('ana/jogo', 'Coisa nova')], agora);
    assert.deepEqual([outra.projetos['ana/final'].contador, outra.projetos['ana/final'].antigos], ['ana/jogo', ['ana/jogo-novo']], 'o nome antigo já é de outra página');
    assert.deepEqual([outra.projetos['ana/jogo'].visitas, outra.projetos['ana/jogo'].contador], [0, 'ana/jogo.20260301100000'], 'e essa não herda a contagem');

    // Coisas diferentes, ou de pessoas diferentes, não se confundem
    r = continuar(estado, [p('rui/jogo', 'Jogo', 'jogo.pt'), p('ana/outro', 'Outro', 'outro.pt')], agora);
    assert.deepEqual([r.projetos['rui/jogo'].visitas, r.projetos['ana/outro'].visitas, Object.keys(r.ausentes).length], [0, 0, 2]);
});

test('uma pasta que mudou de nome leva a página, os favoritos e o bloqueio', async () => {
    const mudou = { desde: '2026-01-01', visitas: 9, contador: 'ana/velho', antigos: ['ana/velho'] };
    const fazer = async projetos_bloqueados => {
        const raiz = await criar({ 'repos/ana/novo/project.json': { publish: true, name: 'Jogo' }, 'aprovados.json': { pessoas: ['ana'], projetos_bloqueados }, 'estado.json': { repos: {}, projetos: { 'ana/novo': mudou } } });
        const f = n => path.join(raiz, n);
        return { f, ...await gerar({ repos: f('repos'), saida: f('fora'), aprovados: f('aprovados.json'), estado: f('estado.json') }) };
    };
    const { f } = await fazer([]);
    assert.match(await readFile(f('fora/p/ana/velho/index.html'), 'utf8'), /url=\/p\/ana\/novo\//);
    const menu = await readFile(f('fora/projects/index.html'), 'utf8');
    assert.match(menu, /data-favorito="ana\/novo" data-antigos="ana\/velho"/);
    assert.match(menu, /data-visitas="buildbyus\.github\.io\/ana\.velho" data-n="9"/);
    assert.equal((await fazer(['ana/velho'])).paginas.length, 0);
});
