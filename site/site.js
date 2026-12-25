import { arrumar } from './movimento.js';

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
    const quadrado = botao.closest('#favoritos .os-meus .projeto');
    if (quadrado && !guardou) {
        const manta = quadrado.parentElement;
        arrumar([...manta.children], () => {
            quadrado.remove();
            if (!manta.children.length) location.reload();
        });
    }
});
addEventListener('storage', pintarCoracoes);

const zona = document.getElementById('favoritos');
if (zona) {
    const lista = favoritos.ler();
    document.getElementById('dica').hidden = lista.length > 0;
    if (lista.length) {
        try {
            const pagina = new DOMParser().parseFromString(await (await fetch('/projects/')).text(), 'text/html');
            const quadrados = lista.map(id => pagina.querySelector(`[data-favorito="${CSS.escape(id)}"]`)?.closest('.projeto')).filter(Boolean);
            if (quadrados.length) {
                zona.querySelector('h2').textContent = traduzir('favoritos');
                zona.querySelector('.manta').classList.add('os-meus');
                zona.querySelector('.manta').replaceChildren(...quadrados);
                window.idioma.aplicar(zona.querySelector('.manta'));
            }
        } catch { /* ficam os mais visitados */ }
    }
}
pintarCoracoes();

// ---------- procurar por nome ou por hashtags ----------
const manta = document.getElementById('manta');
if (manta) {
    const form = document.getElementById('procurar');
    const painel = document.getElementById('hashtags');
    const botoes = [...painel.querySelectorAll('button')];
    const projetos = [...manta.querySelectorAll('.projeto')];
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
    /** Mostra em cada hashtag quantos projetos sobram se for escolhida, e esconde as que não servem para nada. */
    const pintarHashtags = visiveis => {
        const procurada = simples(form.q.value).replace(/^#/, '');
        let algumaServe = false;
        for (const grupo of painel.querySelectorAll('section')) {
            const servem = [...grupo.querySelectorAll('button[data-tag]')].filter(b => {
                const quantos = visiveis.filter(p => tagsDe(p).includes(b.dataset.tag)).length;
                const escolhida = escolhidas.has(b.dataset.tag);
                b.querySelector('span:last-child').textContent = quantos;
                b.setAttribute('aria-pressed', escolhida);
                b.hidden = !escolhida && (!quantos || !b.dataset.formas.split(' ').some(f => f.includes(procurada)));
                return !b.hidden;
            });
            const cabem = procurada || abertos.has(grupo) ? Infinity : MOSTRAR;
            if (servem.length > cabem + 1) servem.filter(b => !escolhidas.has(b.dataset.tag)).slice(cabem).forEach(b => { b.hidden = true; });
            const escondidas = servem.filter(b => b.hidden).length;
            grupo.querySelector('.ver-mais')?.remove();
            if (escondidas) {
                const mais = Object.assign(document.createElement('button'), { type: 'button', className: 'ligacao ver-mais', textContent: traduzir('ver_mais', { n: escondidas }) });
                mais.addEventListener('click', () => { abertos.add(grupo); mostrar(); });
                grupo.lastElementChild.append(mais);
            }
            grupo.hidden = !servem.length;
            algumaServe ||= servem.length > 0;
        }
        document.getElementById('nenhuma-tag').hidden = algumaServe;
    };
    const mostrar = () => {
        const porTags = form.modo.value === 'tags';
        escrito[form.modo.value] = form.q.value;
        const palavras = porTags ? [] : simples(form.q.value).split(/\s+/).filter(Boolean);
        const aFiltrar = porTags ? escolhidas.size > 0 : palavras.length > 0;
        for (const p of projetos) p.hidden = porTags ? ![...escolhidas].every(x => tagsDe(p).includes(x)) : !palavras.every(x => p.dataset.procura.includes(x));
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
}

// ---------- visitas ----------
const escrever = (chave, valor) => {
    for (const alvo of document.querySelectorAll(`[data-visitas="${CSS.escape(chave)}"]`)) {
        alvo.textContent = traduzir('visitas', { n: valor });
        const quadrado = alvo.closest('.projeto');
        if (quadrado) quadrado.dataset.visitasTotal = valor;
    }
    for (const alvo of document.querySelectorAll(`[data-aberturas="${CSS.escape(chave)}"]`)) alvo.textContent = traduzir(alvo.dataset.t, { n: valor });
};
async function contador(acao, chave) {
    try {
        const r = await fetch(`${CONTADOR}/${acao}/${chave}`, { credentials: 'omit', referrerPolicy: 'no-referrer', keepalive: true });
        const { value } = await r.json();
        if (r.ok && Number.isInteger(value)) { escrever(chave, value); return true; }
    } catch { /* fica o número da última atualização do site */ }
    return false;
}
if (noSite) {
    const projeto = document.querySelector('[data-projeto]')?.dataset.projeto;
    if (projeto) {
        const vista = `visto:${projeto}`;
        contador(sessao.ler(vista) ? 'get' : 'hit', projeto).then(contou => { if (contou) sessao.guardar(vista, '1'); });
        // O botão principal (jogar, abrir, experimentar) conta uma vez por sessão, como as visitas.
        const principal = document.querySelector('[data-abrir]');
        if (principal) {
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
    } else {
        // O contador só deixa fazer 30 pedidos por cada 10 segundos: chegam os quadradinhos que se veem.
        let restam = 20;
        const olho = new IntersectionObserver(entradas => {
            for (const { isIntersecting, target } of entradas) {
                if (!isIntersecting) continue;
                olho.unobserve(target);
                if (restam-- > 0) contador('get', target.dataset.visitas);
            }
        });
        for (const alvo of document.querySelectorAll('[data-visitas]')) olho.observe(alvo);
    }
}

// ---------- partilhar ----------
const partilhar = document.querySelector('[data-partilhar]');
if (partilhar && (navigator.share || navigator.clipboard)) {
    partilhar.hidden = false;
    partilhar.addEventListener('click', async () => {
        const url = location.origin + location.pathname;
        try {
            if (navigator.share) await navigator.share({ title: document.querySelector('h1').textContent, url });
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
        return !no.data.trim() || !/\p{L}/u.test(no.data) || pai.closest('script, style, code, pre, svg, [translate=no], [hidden], .traducao, [aria-hidden=true], .caras') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT;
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
    const nos = porTraduzir();
    if (!nos.size || location.hostname.endsWith('.translate.goog')) return;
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
    const comecar = async () => {
        barra.textContent = traduzir('a_traduzir');
        try {
            await Promise.race([traduzirPagina(porTraduzir()), new Promise((_, falha) => setTimeout(falha, 90_000))]);
            lembrar('sim');
            barra.replaceChildren(`${traduzir('traduzido')} `, botao('original', () => { lembrar('nao'); location.reload(); }));
        } catch { pelaGoogle(); }
    };
    document.querySelector('main').prepend(barra);
    pelaGoogle(); // enquanto não se sabe se o browser traduz: há browsers em que a pergunta fica sem resposta
    const estados = 'Translator' in self ? await Promise.all([...nos.keys()].map(l => self.Translator.availability({ sourceLanguage: l, targetLanguage: alvo }).catch(() => 'unavailable'))) : ['unavailable'];
    if (estados.includes('unavailable')) return;
    if (querSempre() && estados.every(x => x === 'available')) comecar();
    else barra.replaceChildren(botao('traduzir', comecar));
}
oferecerTraducao();
