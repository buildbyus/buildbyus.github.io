// A capa cresce do quadradinho para a página do projeto, e volta ao lugar quando se anda para trás.
// Corre antes de a página aparecer. Onde o browser não souber fazer isto, a página muda normalmente.
(() => {
    const nome = (img, valor) => { if (img) img.style.viewTransitionName = valor; };
    const capaDe = endereco => {
        const caminho = new URL(endereco, location.href).pathname;
        const quadrado = caminho.startsWith('/p/') && document.querySelector(`.projeto > a[href="${CSS.escape(caminho)}"]`)?.parentElement;
        // Num monte só se vê a página da frente, e pode não ser a mesma.
        return quadrado ? (quadrado.closest('.monte') || quadrado).querySelector('a > img.capa') : null;
    };
    let marcada = null;
    addEventListener('pageswap', evento => {
        evento.viewTransition?.ready?.catch(() => {}); // se o browser desistir da transição, a página muda na mesma
        if (!evento.viewTransition || !evento.activation?.entry?.url) return;
        nome(marcada = capaDe(evento.activation.entry.url), 'capa');
        // A página do projeto já tem uma capa: ao passar daí para outro projeto, só pode haver uma com este nome.
        if (marcada) nome(document.querySelector('.atual .frente .capa'), 'none');
    });
    addEventListener('pagereveal', evento => {
        evento.viewTransition?.ready?.catch(() => {});
        nome(marcada, '');
        nome(document.querySelector('.atual .frente .capa'), '');
        const de = self.navigation?.activation?.from?.url;
        if (!evento.viewTransition || !de) return;
        document.documentElement.classList.add('sem-entrada');
        if (document.querySelector('.atual .frente .capa')) return;
        const capa = capaDe(de);
        nome(capa, 'capa');
        evento.viewTransition.finished.catch(() => {}).then(() => nome(capa, ''));
    });
})();
