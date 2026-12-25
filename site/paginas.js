// Um projeto pode ter várias páginas, feitas por pessoas diferentes. Cada uma tem o seu endereço e funciona sozinha:
// aqui vão-se buscar as outras e põem-se ao lado, para se passar de uma para a outra a deslizar.
const calmo = matchMedia('(prefers-reduced-motion: reduce)');

export async function prepararPaginas({ aoMudar, aoJuntar }) {
    const fila = document.querySelector('.paginas');
    const separadores = [...document.querySelectorAll('.separadores a')];
    let atual = fila.firstElementChild;

    // Sem alguma delas, os separadores continuam a ser links normais.
    const buscar = async ({ href }) => {
        if (new URL(href).pathname === atual.dataset.caminho) return atual;
        const r = await fetch(href, { signal: AbortSignal.timeout(8000) });
        const pagina = new DOMParser().parseFromString(await r.text(), 'text/html');
        const artigo = document.adoptNode(pagina.querySelector('article[data-caminho]'));
        artigo.dataset.titulo = pagina.title;
        window.idioma.aplicar(artigo);
        artigo.classList.remove('atual');
        artigo.inert = true;
        return artigo;
    };
    let artigos;
    try { artigos = await Promise.all(separadores.map(buscar)); } catch { return; }
    atual.dataset.titulo = document.title;

    const passo = () => artigos[1].offsetLeft - artigos[0].offsetLeft;
    const onde = () => fila.scrollLeft / passo();
    const ir = (n, comportamento = calmo.matches ? 'instant' : 'smooth') => fila.scrollTo({ left: n * passo(), behavior: comportamento });
    /** A altura é a da página que se vê; a meio do caminho, a da maior das duas. */
    const medir = () => {
        const n = onde();
        fila.style.height = `${Math.max(artigos[Math.max(0, Math.floor(n + 0.02))].offsetHeight, artigos[Math.min(artigos.length - 1, Math.ceil(n - 0.02))].offsetHeight)}px`;
    };
    const marcar = () => {
        for (const [i, a] of separadores.entries()) artigos[i] === atual ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current');
        const s = separadores[artigos.indexOf(atual)], nav = s.parentElement;
        nav.scrollTo({ left: s.offsetLeft - (nav.clientWidth - s.offsetWidth) / 2, behavior: calmo.matches ? 'instant' : 'smooth' });
    };

    fila.replaceChildren(...artigos);
    fila.classList.add('prontas');
    ir(artigos.indexOf(atual), 'instant');
    medir();
    aoJuntar();
    marcar();

    const parou = () => {
        medir();
        const nova = artigos[Math.round(onde())];
        if (nova === atual) return;
        atual.classList.remove('atual');
        atual.inert = true;
        atual = nova;
        atual.classList.add('atual');
        atual.inert = false;
        document.title = atual.dataset.titulo;
        // Troca o endereço sem juntar um passo ao histórico: voltar atrás leva ao menu, e não à página anterior.
        history.replaceState(history.state, '', atual.dataset.caminho);
        marcar();
        const topo = separadores[0].parentElement.getBoundingClientRect().top + scrollY;
        if (scrollY > fila.offsetTop) scrollTo({ top: Math.min(topo, fila.offsetTop - 70), behavior: calmo.matches ? 'instant' : 'smooth' });
        aoMudar(atual);
    };
    let espera;
    fila.addEventListener('scroll', () => {
        medir();
        // O separador muda logo que a página passa do meio, e o resto quando ela pára.
        const perto = Math.round(onde());
        for (const [i, a] of separadores.entries()) i === perto ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current');
        clearTimeout(espera);
        espera = setTimeout(parou, 130);
    }, { passive: true });
    for (const [i, a] of separadores.entries()) a.addEventListener('click', evento => {
        if (evento.ctrlKey || evento.metaKey || evento.shiftKey || evento.altKey) return;
        evento.preventDefault();
        ir(i);
    });
    const olho = new ResizeObserver(medir);
    for (const a of artigos) olho.observe(a);
    let largura = innerWidth;
    addEventListener('resize', () => {
        if (innerWidth === largura) return; // no telemóvel, a barra do browser também muda a altura
        largura = innerWidth;
        ir(artigos.indexOf(atual), 'instant');
        medir();
    });
}
