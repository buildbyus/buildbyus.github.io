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
    if (favoritos.guardar(lista.includes(id) ? lista.filter(x => x !== id) : [id, ...lista])) pintarCoracoes();
});
addEventListener('storage', pintarCoracoes);

const zona = document.getElementById('favoritos');
if (zona) {
    const lista = favoritos.ler();
    document.getElementById('dica').hidden = lista.length > 0;
    if (lista.length) {
        try {
            const pagina = new DOMParser().parseFromString(await (await fetch('/projetos/')).text(), 'text/html');
            const quadrados = lista.map(id => pagina.querySelector(`[data-favorito="${CSS.escape(id)}"]`)?.closest('.projeto')).filter(Boolean);
            if (quadrados.length) {
                zona.querySelector('h2').textContent = 'Os teus favoritos';
                zona.querySelector('.manta').replaceChildren(...quadrados);
            }
        } catch { /* ficam os mais visitados */ }
    }
}
pintarCoracoes();

// ---------- procurar, hashtags e ordem ----------
const manta = document.getElementById('manta');
if (manta) {
    const form = document.getElementById('procurar');
    const botoes = [...document.querySelectorAll('#filtros button')];
    const projetos = [...manta.querySelectorAll('.projeto')];
    const aSeguir = manta.querySelector('.vazio');
    const endereco = new URL(location.href);
    let tag = endereco.searchParams.get('tag') || '';
    form.q.value = endereco.searchParams.get('q') || '';
    if ([...form.ordem.options].some(o => o.value === endereco.searchParams.get('ordem'))) form.ordem.value = endereco.searchParams.get('ordem');

    const ordens = {
        recentes: (a, b) => b.dataset.desde.localeCompare(a.dataset.desde),
        visitas: (a, b) => b.dataset.visitasTotal - a.dataset.visitasTotal,
        nome: () => 0
    };
    const mostrar = () => {
        const palavras = simples(form.q.value).split(/\s+/).filter(Boolean);
        const aFiltrar = Boolean(tag || palavras.length);
        let quantos = 0;
        for (const p of projetos) {
            const serve = (!tag || p.dataset.tags.split(' ').includes(tag)) && palavras.every(x => p.dataset.procura.includes(x));
            p.hidden = !serve;
            quantos += serve;
        }
        projetos.sort((a, b) => ordens[form.ordem.value](a, b) || a.dataset.nome.localeCompare(b.dataset.nome, 'pt'));
        for (const p of projetos) manta.insertBefore(p, aSeguir);
        manta.classList.toggle('a-filtrar', aFiltrar);
        for (const b of botoes) b.setAttribute('aria-pressed', b.dataset.tag === tag);
        document.getElementById('resultado').textContent = !aFiltrar ? '' : quantos ? `${quantos} ${quantos === 1 ? 'projeto' : 'projetos'}${tag ? ` com #${tag}` : ''}` : 'Nenhum projeto encontrado. Experimenta outra palavra ou tira a hashtag.';
        for (const [nome, valor] of [['q', form.q.value.trim()], ['tag', tag], ['ordem', form.ordem.value === 'recentes' ? '' : form.ordem.value]]) valor ? endereco.searchParams.set(nome, valor) : endereco.searchParams.delete(nome);
        history.replaceState(null, '', endereco);
    };
    form.addEventListener('input', mostrar);
    form.addEventListener('submit', evento => { evento.preventDefault(); mostrar(); });
    for (const b of botoes) b.addEventListener('click', () => { tag = tag === b.dataset.tag ? '' : b.dataset.tag; mostrar(); });
    mostrar();
}

// ---------- visitas ----------
const escrever = (chave, valor) => {
    for (const alvo of document.querySelectorAll(`[data-visitas="${CSS.escape(chave)}"]`)) {
        alvo.textContent = `${valor.toLocaleString('pt-PT')} ${valor === 1 ? 'visita' : 'visitas'}`;
        const quadrado = alvo.closest('.projeto');
        if (quadrado) quadrado.dataset.visitasTotal = valor;
    }
};
async function contador(acao, chave) {
    try {
        const r = await fetch(`${CONTADOR}/${acao}/${chave}`, { credentials: 'omit', referrerPolicy: 'no-referrer' });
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
            else { await navigator.clipboard.writeText(url); partilhar.textContent = 'Link copiado'; }
        } catch { /* a pessoa desistiu */ }
    });
}
