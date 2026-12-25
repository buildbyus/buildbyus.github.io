// Os movimentos do site. Nada aqui é preciso para o usar: quem pede menos movimento, ou tem um browser antigo, vê tudo parado.
const calmo = matchMedia('(prefers-reduced-motion: reduce)');
const SVG = 'http://www.w3.org/2000/svg';
const criar = (nome, atributos) => {
    const x = document.createElementNS(SVG, nome);
    for (const [k, v] of Object.entries(atributos)) x.setAttribute(k, v);
    return x;
};

// ---------- a agulha que cose o retalho principal ----------
function coser(retalho, duracao) {
    if (calmo.matches || !retalho.animate || !CSS.supports('offset-path', 'path("M0 0H1")')) return;
    const L = retalho.clientWidth, A = retalho.clientHeight, m = 7;
    if (!L || !A) return;
    const caminho = `M${m} ${m}H${L - m}V${A - m}H${m}Z`;
    const comprimento = 2 * (L + A - 4 * m);
    const desenho = criar('svg', { class: 'costura', width: L, height: A, viewBox: `0 0 ${L} ${A}`, 'aria-hidden': 'true' });
    const mascara = criar('mask', { id: 'linha-cosida', maskUnits: 'userSpaceOnUse', x: 0, y: 0, width: L, height: A });
    const cosido = criar('path', { d: caminho, fill: 'none', stroke: '#fff', 'stroke-width': 8, 'stroke-dasharray': comprimento, 'stroke-dashoffset': comprimento });
    mascara.append(cosido);
    desenho.append(mascara, criar('path', { d: caminho, fill: 'none', class: 'pontos', 'stroke-width': 2, 'stroke-dasharray': '9 6', mask: 'url(#linha-cosida)' }));
    const agulha = criar('svg', { class: 'agulha', width: 46, height: 10, viewBox: '0 0 46 10', 'aria-hidden': 'true' });
    agulha.append(criar('path', { d: 'M0 5C0 2.6 2 1.6 5 1.6 18 1.6 34 3.4 46 5 34 6.6 18 8.4 5 8.4 2 8.4 0 7.4 0 5ZM3 5C3 5.8 4 6.2 6 6.2H10C11 6.2 11.4 5.8 11.4 5S11 3.8 10 3.8H6C4 3.8 3 4.2 3 5Z', 'fill-rule': 'evenodd' }));
    agulha.style.offsetPath = `path("${caminho}")`;
    retalho.classList.add('a-coser');
    retalho.append(desenho, agulha);
    const tempo = { duration: duracao, easing: 'cubic-bezier(.5, .05, .3, 1)', fill: 'forwards' };
    agulha.animate([{ offsetDistance: '0%' }, { offsetDistance: '100%' }], tempo);
    agulha.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 250, delay: duracao - 150, fill: 'forwards' });
    cosido.animate([{ strokeDashoffset: comprimento }, { strokeDashoffset: 0 }], tempo).finished.catch(() => {}).then(() => {
        retalho.classList.remove('a-coser');
        desenho.remove();
        agulha.remove();
    });
}
const principal = document.querySelector('.entrada, .frente');
if (principal) {
    // Na página inicial só cose uma vez por visita: à segunda já cansava.
    let jaCoseu = false;
    if (principal.matches('.entrada')) try { jaCoseu = Boolean(sessionStorage.getItem('coseu')); sessionStorage.setItem('coseu', '1'); } catch { /* cose sempre */ }
    if (!jaCoseu) requestAnimationFrame(() => coser(principal, principal.matches('.entrada') ? 2200 : 1300));
}

// ---------- mudar a página com uma transição, onde o browser souber ----------
export function transicao(mudar, antes, depois) {
    if (calmo.matches || !document.startViewTransition) { mudar(); return; }
    antes?.();
    document.documentElement.classList.add('a-arrumar');
    const t = document.startViewTransition(mudar);
    t.ready.catch(() => {});
    t.finished.catch(() => {}).then(() => {
        document.documentElement.classList.remove('a-arrumar');
        depois?.();
    });
}

/** Os quadradinhos deslizam para o lugar novo. Com muitos à vista muda logo, para não ficar lento. */
export function arrumar(projetos, mudar) {
    const perto = projetos.filter(p => !p.hidden && p.getBoundingClientRect().top < innerHeight * 2);
    if (perto.length > 40) { mudar(); return; }
    transicao(mudar, () => projetos.slice(0, 80).forEach((p, i) => { p.style.viewTransitionName = `retalho-${i}`; }), () => projetos.forEach(p => { p.style.viewTransitionName = ''; }));
}

// ---------- os tecidos da página inicial mudam quando se carrega neles ----------
const PADROES = ['riscas', 'bolinhas', 'xadrez', 'liso'];
const CORES = ['#b23a48', '#f2b134', '#2e6f57', '#6a4c93', '#2f5d8a', '#c8602b', '#1f7a8c'];
const sortear = (lista, menos) => { const outros = lista.filter(x => x !== menos); return outros[Math.floor(Math.random() * outros.length)]; };
document.querySelector('.tecidos')?.addEventListener('click', ({ target }) => {
    if (!target.matches('.retalho')) return;
    const trocar = () => {
        const padrao = PADROES.find(p => target.classList.contains(`padrao-${p}`));
        target.classList.replace(`padrao-${padrao}`, `padrao-${sortear(PADROES, padrao)}`);
        target.style.setProperty('--cor', sortear(CORES, target.style.getPropertyValue('--cor').trim()));
    };
    if (calmo.matches) return trocar();
    target.animate([{ transform: 'rotateY(0)' }, { transform: 'rotateY(90deg)' }], { duration: 130, easing: 'ease-in' }).finished.then(() => {
        trocar();
        target.animate([{ transform: 'rotateY(-90deg)' }, { transform: 'rotateY(0)' }], { duration: 260, easing: 'cubic-bezier(.2, 1.4, .4, 1)' });
    }).catch(() => {});
});

// ---------- fotografias em ecrã inteiro ----------
const { traduzir } = window.idioma;
document.addEventListener('click', ({ target }) => {
    const miniatura = target.closest('.ampliar');
    if (!miniatura) return;
    const todas = [...(miniatura.closest('article') || document).querySelectorAll('.ampliar')].filter(x => x.offsetParent);
    const janela = document.createElement('dialog');
    janela.className = 'fotos';
    janela.setAttribute('aria-label', traduzir('imagens'));
    const fila = Object.assign(document.createElement('div'), { className: 'fila', tabIndex: 0 });
    for (const x of todas) {
        const foto = x.querySelector('img').cloneNode();
        foto.removeAttribute('loading');
        const lugar = document.createElement('div');
        lugar.append(foto);
        fila.append(lugar);
    }
    const botao = (classe, chave, desenho, fazer) => {
        const b = Object.assign(document.createElement('button'), { type: 'button', className: classe });
        b.setAttribute('aria-label', traduzir(chave));
        const s = criar('svg', { viewBox: '0 0 24 24', width: 26, height: 26, 'aria-hidden': 'true' });
        s.append(criar('path', { d: desenho }));
        b.append(s);
        b.addEventListener('click', fazer);
        return b;
    };
    const atual = () => Math.round(fila.scrollLeft / fila.clientWidth);
    const ir = (n, comportamento = calmo.matches ? 'auto' : 'smooth') => fila.scrollTo({ left: n * fila.clientWidth, behavior: comportamento });
    const fechar = () => {
        const origem = todas[atual()] || miniatura;
        const grande = fila.children[atual()]?.firstChild;
        transicao(() => {
            janela.close();
            origem.firstElementChild.style.viewTransitionName = 'foto';
        }, () => { if (grande) grande.style.viewTransitionName = 'foto'; }, () => { origem.firstElementChild.style.viewTransitionName = ''; });
        origem.focus({ preventScroll: true });
    };
    janela.append(fila, botao('fechar', 'fechar', 'M5 5l14 14M19 5L5 19', fechar));
    if (todas.length > 1) {
        const anterior = botao('anterior', 'anterior', 'M15 4l-8 8 8 8', () => ir(atual() - 1));
        const seguinte = botao('seguinte', 'seguinte', 'M9 4l8 8-8 8', () => ir(atual() + 1));
        janela.append(anterior, seguinte);
        const ver = () => { anterior.disabled = atual() <= 0; seguinte.disabled = atual() >= todas.length - 1; };
        fila.addEventListener('scroll', ver, { passive: true });
        janela.addEventListener('keydown', e => {
            if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); ir(atual() + (e.key === 'ArrowLeft' ? -1 : 1)); }
        });
        requestAnimationFrame(ver);
    }
    janela.addEventListener('cancel', e => { e.preventDefault(); fechar(); });
    janela.addEventListener('close', () => janela.remove());
    fila.addEventListener('click', e => { if (!e.target.closest('img')) fechar(); });
    document.body.append(janela);
    const n = todas.indexOf(miniatura);
    transicao(() => {
        miniatura.firstElementChild.style.viewTransitionName = '';
        janela.showModal();
        ir(n, 'instant');
        fila.children[n].firstChild.style.viewTransitionName = 'foto';
    }, () => { miniatura.firstElementChild.style.viewTransitionName = 'foto'; }, () => { if (fila.children[n]) fila.children[n].firstChild.style.viewTransitionName = ''; });
});

// Os retalhos só são pousados ao abrir a página: a pesquisar, têm de aparecer logo.
setTimeout(() => document.documentElement.classList.add('sem-entrada'), 1000);
