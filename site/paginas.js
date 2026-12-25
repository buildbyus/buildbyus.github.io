// Um projeto pode ter várias páginas, feitas por pessoas diferentes. Cada uma tem o seu endereço e funciona sozinha:
// aqui vão-se buscar as outras e põem-se ao lado, para se passar de uma para a outra a deslizar.
const calmo = matchMedia('(prefers-reduced-motion: reduce)');

export async function prepararPaginas({ aoMudar, aoJuntar }) {
    const fila = document.querySelector('.paginas');
    const barra = document.querySelector('.barra');
    const pessoas = [...barra.querySelectorAll('.separadores a')];
    const grupos = [...barra.querySelectorAll('.folhas > div')]; // as páginas de cada pessoa
    const folhas = [...barra.querySelectorAll('.folhas a')]; // todas, pela ordem em que se desliza
    let atual = fila.firstElementChild;

    // Sem alguma delas, os nomes em cima continuam a ser links normais.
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
    try { artigos = await Promise.all(folhas.map(buscar)); } catch { return; }
    atual.dataset.titulo = document.title;

    const passo = () => artigos[1].offsetLeft - artigos[0].offsetLeft;
    const onde = () => fila.scrollLeft / passo();
    const ir = (n, comportamento = calmo.matches ? 'instant' : 'smooth') => fila.scrollTo({ left: n * passo(), behavior: comportamento });
    /** A altura é a da página que se vê; a meio do caminho, a da maior das duas. */
    const medir = () => {
        const n = onde();
        fila.style.height = `${Math.max(artigos[Math.max(0, Math.floor(n + 0.02))].offsetHeight, artigos[Math.min(artigos.length - 1, Math.ceil(n - 0.02))].offsetHeight)}px`;
    };
    const aoMeio = alvo => alvo?.parentElement.scrollTo({ left: alvo.offsetLeft - (alvo.parentElement.clientWidth - alvo.offsetWidth) / 2, behavior: calmo.matches ? 'instant' : 'smooth' });
    /** Mostra em cima de quem é a página e, se essa pessoa tiver várias, qual delas é. */
    const marcar = n => {
        const grupo = folhas[n].parentElement;
        for (const f of folhas) f === folhas[n] ? f.setAttribute('aria-current', 'page') : f.removeAttribute('aria-current');
        for (const g of grupos) g.hidden = g !== grupo;
        for (const p of pessoas) p.dataset.dono === grupo.dataset.dono ? p.setAttribute('aria-current', 'true') : p.removeAttribute('aria-current');
    };
    const centrar = n => {
        aoMeio(pessoas.find(p => p.dataset.dono === folhas[n].parentElement.dataset.dono));
        aoMeio(folhas[n]);
    };

    fila.replaceChildren(...artigos);
    fila.classList.add('prontas');
    ir(artigos.indexOf(atual), 'instant');
    medir();
    aoJuntar();
    centrar(artigos.indexOf(atual));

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
        centrar(artigos.indexOf(atual));
        if (scrollY > fila.offsetTop) scrollTo({ top: fila.offsetTop - barra.offsetHeight - 12, behavior: calmo.matches ? 'instant' : 'smooth' });
        aoMudar(atual);
    };
    let espera;
    fila.addEventListener('scroll', () => {
        medir();
        marcar(Math.max(0, Math.min(artigos.length - 1, Math.round(onde())))); // muda logo que a página passa do meio; o resto, quando ela pára
        clearTimeout(espera);
        espera = setTimeout(parou, 130);
    }, { passive: true });
    // Carregar numa pessoa leva à primeira página dela.
    for (const a of [...pessoas, ...folhas]) a.addEventListener('click', evento => {
        if (evento.ctrlKey || evento.metaKey || evento.shiftKey || evento.altKey) return;
        evento.preventDefault();
        ir(folhas.findIndex(f => f.href === a.href));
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
