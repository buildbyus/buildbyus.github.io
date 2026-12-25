import { arrumar } from './movimento.js';
import { prepararPaginas } from './paginas.js';

const { traduzir } = window.idioma;
const CONTADOR = 'https://abacus.jasoncameron.dev';
const noSite = location.hostname === 'buildbyus.github.io';
const simples = t => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
const sessao = {
    ler(chave) { try { return sessionStorage.getItem(chave); } catch { return null; } },
    guardar(chave, valor) { try { sessionStorage.setItem(chave, valor); } catch { /* sem memória, conta outra vez */ } }
};

// ---------- favoritos ----------
// Ficam só neste browser. A lista vai do mais recente para o mais antigo.
const favoritos = {
    ler() { try { const l = JSON.parse(localStorage.getItem('favoritos')); return Array.isArray(l) ? l.filter(x => typeof x === 'string') : []; } catch { return []; } },
    guardar(lista) { try { localStorage.setItem('favoritos', JSON.stringify(lista)); return true; } catch { return false; } }
};
/** Uma pasta que mudou de nome continua a ser favorita. */
function atualizarFavoritos(zona) {
    const lista = favoritos.ler();
    const novos = new Map([...zona.querySelectorAll('[data-antigos]')].flatMap(b => b.dataset.antigos.split(' ').map(antigo => [antigo, b.dataset.favorito])));
    if (lista.some(id => novos.has(id))) favoritos.guardar([...new Set(lista.map(id => novos.get(id) || id))]);
}
atualizarFavoritos(document);

// ---------- um projeto com várias páginas é um monte, e a da frente é a primeira que lá está ----------
const paginasDe = item => item.matches('.monte') ? [...item.querySelectorAll(':scope > .projeto')].sort((a, b) => a.dataset.ordem - b.dataset.ordem) : [item];
const idDe = pagina => pagina.querySelector('[data-favorito]').dataset.favorito;
/** Sem pesquisa, fica à frente a favorita de quem visita ou, se não houver, a que foi publicada primeiro. */
function daFrente(monte) {
    const paginas = paginasDe(monte), lista = favoritos.ler();
    return 'fixo' in monte.dataset ? monte.querySelector('.projeto') : paginas.find(p => lista.includes(idDe(p))) || paginas[0];
}
function porAFrente(monte, frente = daFrente(monte)) {
    if (monte.firstElementChild === frente) return;
    monte.prepend(frente, ...paginasDe(monte).filter(p => p !== frente));
    for (const p of paginasDe(monte)) p.inert = p !== frente;
}
const montes = () => [...document.querySelectorAll('.monte')];

function pintarCoracoes() {
    const lista = favoritos.ler();
    for (const b of document.querySelectorAll('[data-favorito]')) {
        b.hidden = false;
        b.setAttribute('aria-pressed', lista.includes(b.dataset.favorito));
    }
}
document.addEventListener('click', evento => {
    const id = evento.target.closest('[data-favorito]')?.dataset.favorito;
    if (!id) return;
    const lista = favoritos.ler();
    const guardou = !lista.includes(id);
    if (!favoritos.guardar(guardou ? [id, ...lista] : lista.filter(x => x !== id))) return;
    pintarCoracoes();
    const botao = evento.target.closest('[data-favorito]');
    botao.classList.toggle('acabou-de-guardar', guardou);
    // Na página inicial, o que deixa de ser favorito sai da manta.
    const quadrado = botao.closest('#favoritos .os-meus > li');
    if (quadrado && !paginasDe(quadrado).some(p => favoritos.ler().includes(idDe(p)))) {
        const manta = quadrado.parentElement;
        arrumar([...manta.children], () => {
            quadrado.remove();
            if (!manta.children.length) location.reload();
        });
        return;
    }
    // Num monte, a favorita passa para a frente; se deixar de o ser, volta a primeira.
    const monte = botao.closest('.monte');
    if (monte) setTimeout(() => arrumar([monte], () => refazerMontes()), guardou ? 0 : 250);
});
/** A pesquisa, quando existe, decide ela qual fica à frente. */
let refazerMontes = () => montes().forEach(m => porAFrente(m));
const favoritosMudaram = () => { pintarCoracoes(); refazerMontes(); };
addEventListener('storage', favoritosMudaram);
addEventListener('pageshow', evento => { if (evento.persisted) favoritosMudaram(); }); // ao voltar atrás

const zona = document.getElementById('favoritos');
if (zona) {
    const lista = favoritos.ler();
    document.getElementById('dica').hidden = lista.length > 0;
    if (lista.length) {
        try {
            const pagina = new DOMParser().parseFromString(await (await fetch('/projects/')).text(), 'text/html');
            atualizarFavoritos(pagina);
            // Um projeto com duas páginas favoritas aparece uma só vez.
            const quadrados = [...new Set(favoritos.ler().map(id => pagina.querySelector(`[data-favorito="${CSS.escape(id)}"]`)?.closest('li')).filter(Boolean))];
            if (quadrados.length) {
                zona.querySelector('h2').textContent = traduzir('favoritos');
                zona.querySelector('.manta').classList.add('os-meus');
                zona.querySelector('.manta').replaceChildren(...quadrados);
                window.idioma.aplicar(zona.querySelector('.manta'));
            }
        } catch { /* ficam os mais visitados */ }
    }
}
favoritosMudaram();

// ---------- procurar por nome ou por hashtags ----------
const manta = document.getElementById('manta');
if (manta) {
    const form = document.getElementById('procurar');
    const painel = document.getElementById('hashtags');
    const botoes = [...painel.querySelectorAll('button')];
    const projetos = [...manta.querySelectorAll(':scope > [data-visitas-total]')];
    const aSeguir = manta.querySelector('.vazio');
    const limpar = document.getElementById('limpar');
    const endereco = new URL(location.href);
    const MOSTRAR = matchMedia('(max-width: 640px)').matches ? 5 : 10; // hashtags por grupo, antes do "mostrar mais"
    const abertos = new Set();
    const escolhidas = new Set();
    const escrito = { nome: endereco.searchParams.get('q') || '', tags: '' }; // cada modo lembra-se do que lá se escreveu
    const tagsDe = p => p.dataset.tags.split(' ');

    // Um link antigo pode trazer a hashtag noutra língua (?tag=jogo).
    for (const pedida of (endereco.searchParams.get('tag') || '').split(',').map(simples).filter(Boolean)) {
        const b = botoes.find(x => x.dataset.tag === pedida || x.dataset.formas.split(' ').includes(pedida));
        if (b) escolhidas.add(b.dataset.tag);
    }
    form.modo.value = endereco.searchParams.has('tag') ? 'tags' : 'nome';
    if ([...form.ordem.options].some(o => o.value === endereco.searchParams.get('ordem'))) form.ordem.value = endereco.searchParams.get('ordem');

    const ordens = {
        recentes: (a, b) => b.dataset.desde.localeCompare(a.dataset.desde),
        visitas: (a, b) => b.dataset.visitasTotal - a.dataset.visitasTotal,
        nome: () => 0
    };
    const mudarModo = () => {
        const modo = form.modo.value;
        form.q.value = escrito[modo];
        form.q.placeholder = traduzir(modo === 'tags' ? 'procurar_tag' : 'procurar_nome');
        form.q.setAttribute('aria-label', form.q.placeholder);
        painel.hidden = modo !== 'tags';
    };
    /** As páginas do projeto que respondem ao que se procura, as melhores primeiro. */
    let servem = new Map();
    const procurar = (item, palavras, tags) => {
        const paginas = paginasDe(item).filter(p => tags ? [...tags].every(x => tagsDe(p).includes(x)) : palavras.every(x => p.dataset.procura.includes(x) || p.dataset.principal.includes(x)));
        const peloNome = tags ? [] : paginas.filter(p => palavras.every(x => p.dataset.principal.includes(x))); // o nome da página ou de quem a fez vale mais
        return peloNome.length ? peloNome : paginas;
    };
    /** Mostra em cada hashtag quantos projetos sobram se for escolhida, e esconde as que não servem para nada. */
    const pintarHashtags = visiveis => {
        const procurada = simples(form.q.value).replace(/^#/, '');
        let algumaServe = false;
        for (const grupo of painel.querySelectorAll('section')) {
            const uteis = [...grupo.querySelectorAll('button[data-tag]')].filter(b => {
                const quantos = visiveis.filter(p => servem.get(p).some(x => tagsDe(x).includes(b.dataset.tag))).length;
                const escolhida = escolhidas.has(b.dataset.tag);
                b.querySelector('span:last-child').textContent = quantos;
                b.setAttribute('aria-pressed', escolhida);
                b.hidden = !escolhida && (!quantos || !b.dataset.formas.split(' ').some(f => f.includes(procurada)));
                return !b.hidden;
            });
            const cabem = procurada || abertos.has(grupo) ? Infinity : MOSTRAR;
            if (uteis.length > cabem + 1) uteis.filter(b => !escolhidas.has(b.dataset.tag)).slice(cabem).forEach(b => { b.hidden = true; });
            const escondidas = uteis.filter(b => b.hidden).length;
            grupo.querySelector('.ver-mais')?.remove();
            if (escondidas) {
                const mais = Object.assign(document.createElement('button'), { type: 'button', className: 'ligacao ver-mais', textContent: traduzir('ver_mais', { n: escondidas }) });
                mais.addEventListener('click', () => { abertos.add(grupo); mostrar(); });
                grupo.lastElementChild.append(mais);
            }
            grupo.hidden = !uteis.length;
            algumaServe ||= uteis.length > 0;
        }
        document.getElementById('nenhuma-tag').hidden = algumaServe;
    };
    const mostrar = () => {
        const porTags = form.modo.value === 'tags';
        escrito[form.modo.value] = form.q.value;
        const palavras = porTags ? [] : simples(form.q.value).split(/\s+/).filter(Boolean);
        const aFiltrar = porTags ? escolhidas.size > 0 : palavras.length > 0;
        servem = new Map(projetos.map(p => [p, procurar(p, palavras, porTags && escolhidas)]));
        for (const p of projetos) {
            const paginas = servem.get(p);
            p.hidden = !paginas.length;
            if (!p.matches('.monte') || p.hidden) continue;
            const favorita = daFrente(p);
            porAFrente(p, !aFiltrar || paginas.includes(favorita) ? favorita : paginas[0]);
        }
        const visiveis = projetos.filter(p => !p.hidden);
        projetos.sort((a, b) => ordens[form.ordem.value](a, b) || a.dataset.nome.localeCompare(b.dataset.nome, 'pt'));
        for (const p of projetos) manta.insertBefore(p, aSeguir);
        manta.classList.toggle('a-filtrar', aFiltrar);
        if (porTags) pintarHashtags(visiveis);
        document.getElementById('resultado').textContent = !aFiltrar ? '' : visiveis.length ? traduzir('n_projetos', { n: visiveis.length }) : traduzir('nenhum');
        limpar.hidden = !aFiltrar;
        for (const [nome, valor] of [['q', porTags ? '' : form.q.value.trim()], ['tag', porTags ? [...escolhidas].join(',') : ''], ['ordem', form.ordem.value === 'recentes' ? '' : form.ordem.value]]) valor ? endereco.searchParams.set(nome, valor) : endereco.searchParams.delete(nome);
        history.replaceState(null, '', endereco);
    };
    const mostrarArrumando = () => arrumar(projetos, mostrar);

    form.q.addEventListener('input', () => {
        // Quem escreve #jogo na pesquisa por nome quer uma hashtag.
        if (form.modo.value === 'nome' && form.q.value.startsWith('#')) {
            escrito.nome = '';
            escolhidas.clear();
            escrito.tags = form.q.value.slice(1);
            form.modo.value = 'tags';
            mudarModo();
        }
        mostrar(); // a escrever, a resposta tem de ser imediata
    });
    for (const radio of form.modo) radio.addEventListener('change', () => { mudarModo(); mostrarArrumando(); });
    form.ordem.addEventListener('change', mostrarArrumando);
    form.addEventListener('submit', evento => {
        evento.preventDefault();
        if (form.modo.value !== 'tags' || !form.q.value.trim()) return;
        const primeira = botoes.find(b => !b.hidden && !escolhidas.has(b.dataset.tag)); // Enter escolhe a primeira que aparece
        primeira?.click();
    });
    for (const b of botoes) b.addEventListener('click', () => {
        const { tag } = b.dataset;
        if (!escolhidas.delete(tag)) escolhidas.add(tag);
        form.q.value = '';
        mostrarArrumando();
    });
    limpar.addEventListener('click', () => {
        escolhidas.clear();
        form.q.value = '';
        mostrarArrumando();
        form.q.focus({ preventScroll: true });
    });
    mudarModo();
    mostrar();
    refazerMontes = mostrar;
}

// ---------- visitas ----------
const escrever = (chave, valor) => {
    for (const alvo of document.querySelectorAll(`[data-visitas~="${CSS.escape(chave)}"]`)) {
        // No menu, um projeto com várias páginas mostra a soma de todas.
        const n = alvo.dataset.n.split(' ');
        const i = alvo.dataset.visitas.split(' ').indexOf(chave);
        n[i] = Math.max(valor, n[i]); // se o contador recomeçar do zero, fica o que já tínhamos
        alvo.dataset.n = n.join(' ');
        const total = n.reduce((soma, x) => soma + Number(x), 0);
        alvo.textContent = traduzir('visitas', { n: total });
        const quadrado = alvo.closest('[data-visitas-total]');
        if (quadrado) quadrado.dataset.visitasTotal = total;
    }
    for (const alvo of document.querySelectorAll(`[data-aberturas="${CSS.escape(chave)}"]`)) alvo.textContent = traduzir(alvo.dataset.t, { n: Math.max(valor, alvo.dataset.n) });
};
async function contador(acao, chave) {
    try {
        const r = await fetch(`${CONTADOR}/${acao}/${chave}`, { credentials: 'omit', referrerPolicy: 'no-referrer', keepalive: true });
        const { value } = await r.json();
        if (r.ok && Number.isInteger(value)) { escrever(chave, value); return true; }
    } catch { /* fica o número da última atualização do site */ }
    return false;
}
/** Conta a visita à página que se está a ver, e prepara o botão principal dela (jogar, abrir, experimentar). */
function contarPagina(artigo) {
    if (!noSite || artigo.dataset.contada) return;
    artigo.dataset.contada = 'sim';
    const { projeto } = artigo.dataset, vista = `visto:${projeto}`;
    contador(sessao.ler(vista) ? 'get' : 'hit', projeto).then(contou => { if (contou) sessao.guardar(vista, '1'); });
    const principal = artigo.querySelector('[data-abrir]');
    if (!principal) return;
    // Conta uma vez por sessão, como as visitas.
    const { abrir } = principal.dataset, aberto = `aberto:${abrir}`;
    contador('get', abrir);
    const contar = evento => {
        if (evento.button > 1 || sessao.ler(aberto)) return;
        sessao.guardar(aberto, '1'); // antes da resposta: a página pode já não estar cá
        contador('hit', abrir);
    };
    principal.addEventListener('click', contar);
    principal.addEventListener('auxclick', contar); // o botão do meio abre noutro separador
}
const artigo = document.querySelector('[data-projeto]');
if (artigo) contarPagina(artigo);
if (noSite && !artigo) {
    // O contador só deixa fazer 30 pedidos por cada 10 segundos: chegam os quadradinhos que se veem.
    let restam = 20;
    const pedidas = new Set();
    const olho = new IntersectionObserver(entradas => {
        for (const { isIntersecting, target } of entradas) {
            if (!isIntersecting) continue;
            olho.unobserve(target);
            for (const chave of target.dataset.visitas.split(' ')) {
                if (pedidas.has(chave) || restam-- <= 0) continue;
                pedidas.add(chave);
                contador('get', chave);
            }
        }
    });
    for (const alvo of document.querySelectorAll('[data-visitas]')) olho.observe(alvo);
}

// ---------- partilhar ----------
if (navigator.share || navigator.clipboard) {
    const mostrarBotoes = () => { for (const b of document.querySelectorAll('[data-partilhar]')) b.hidden = false; };
    mostrarBotoes();
    addEventListener('paginas', mostrarBotoes);
    document.addEventListener('click', async ({ target }) => {
        const partilhar = target.closest('[data-partilhar]');
        if (!partilhar) return;
        const url = location.origin + location.pathname;
        try {
            if (navigator.share) await navigator.share({ title: partilhar.closest('article').querySelector('h1').textContent, url });
            else { await navigator.clipboard.writeText(url); partilhar.textContent = traduzir('copiado'); }
        } catch { /* a pessoa desistiu */ }
    });
}

// ---------- língua ----------
const escolha = document.getElementById('lingua');
escolha.value = window.idioma.escolhida;
escolha.addEventListener('change', () => {
    try { escolha.value ? localStorage.setItem('lingua', escolha.value) : localStorage.removeItem('lingua'); } catch { return; }
    location.reload();
});

// O que estiver noutra língua pode ser traduzido pelo próprio browser (Chrome e Edge) ou pelo Google Tradutor.
// Quem carregar uma vez em "Traduzir" passa a ter as páginas seguintes traduzidas sem carregar em nada.
const { alvo, raiz } = window.idioma;
const porTraduzir = () => {
    const nos = new Map(); // língua de origem -> pedaços de texto
    const passeio = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, no => {
        const pai = no.parentElement;
        return !no.data.trim() || !/\p{L}/u.test(no.data) || pai.closest('script, style, code, pre, svg, [translate=no], [hidden], article[inert], article[data-traduzido], .traducao, [aria-hidden=true], .caras') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT;
    });
    while (passeio.nextNode()) {
        const lingua = raiz(passeio.currentNode.parentElement.closest('[lang]').lang);
        if (lingua !== alvo) nos.set(lingua, [...(nos.get(lingua) || []), passeio.currentNode]);
    }
    return nos;
};
const lembrar = valor => { try { localStorage.setItem('traduzir', valor); } catch { /* pergunta outra vez */ } };
const querSempre = () => { try { return localStorage.getItem('traduzir') === 'sim'; } catch { return false; } };

async function traduzirPagina(nos) {
    const tradutores = [];
    for (const lingua of nos.keys()) tradutores.push([lingua, await self.Translator.create({ sourceLanguage: lingua, targetLanguage: alvo })]);
    for (const [lingua, tradutor] of tradutores) {
        for (const no of nos.get(lingua)) {
            const [, antes, meio, depois] = /^(\s*)([^]*?)(\s*)$/.exec(no.data);
            no.data = antes + await tradutor.translate(meio) + depois;
        }
        tradutor.destroy?.();
    }
}
async function oferecerTraducao() {
    document.querySelector('.traducao')?.remove(); // a da página de onde se veio
    const nos = porTraduzir();
    const jaTraduzida = document.querySelector('article.atual[data-traduzido]');
    if (!nos.size && !jaTraduzida || location.hostname.endsWith('.translate.goog')) return;
    const barra = document.createElement('p');
    barra.className = 'traducao';
    barra.setAttribute('role', 'status');
    const botao = (chave, fazer) => {
        const b = Object.assign(document.createElement('button'), { type: 'button', className: 'ligacao', textContent: traduzir(chave) });
        b.addEventListener('click', fazer);
        return b;
    };
    const pelaGoogle = () => {
        const a = Object.assign(document.createElement('a'), { textContent: traduzir('traduzir'), rel: 'noopener' });
        a.href = `https://translate.google.com/translate?sl=auto&tl=${encodeURIComponent(alvo)}&u=${encodeURIComponent(location.href)}`;
        barra.replaceChildren(a);
    };
    const verOriginal = () => barra.replaceChildren(`${traduzir('traduzido')} `, botao('original', () => { lembrar('nao'); location.reload(); }));
    const comecar = async () => {
        barra.textContent = traduzir('a_traduzir');
        try {
            const artigo = document.querySelector('article.atual');
            await Promise.race([traduzirPagina(porTraduzir()), new Promise((_, falha) => setTimeout(falha, 90_000))]);
            if (artigo) artigo.dataset.traduzido = 'sim';
            lembrar('sim');
            verOriginal();
        } catch { pelaGoogle(); }
    };
    document.querySelector('main').prepend(barra);
    if (jaTraduzida) return verOriginal();
    pelaGoogle(); // enquanto não se sabe se o browser traduz: há browsers em que a pergunta fica sem resposta
    const estados = 'Translator' in self ? await Promise.all([...nos.keys()].map(l => self.Translator.availability({ sourceLanguage: l, targetLanguage: alvo }).catch(() => 'unavailable'))) : ['unavailable'];
    if (estados.includes('unavailable')) return;
    if (querSempre() && estados.every(x => x === 'available')) comecar();
    else barra.replaceChildren(botao('traduzir', comecar));
}
oferecerTraducao();

// ---------- as outras páginas do mesmo projeto, ao lado desta ----------
if (document.querySelector('.paginas')) prepararPaginas({
    aoJuntar() {
        pintarCoracoes();
        dispatchEvent(new Event('paginas'));
    },
    aoMudar(artigo) {
        contarPagina(artigo);
        oferecerTraducao();
    }
});
