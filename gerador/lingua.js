// Escolhe a língua antes de a página aparecer. O gerador troca as duas constantes pelos textos do linguas.mjs.
(() => {
    const LINGUAS = __LINGUAS__;
    const TEXTOS = __TEXTOS__;
    const guardado = chave => { try { return localStorage.getItem(chave); } catch { return null; } };
    const raiz = lingua => String(lingua || '').toLowerCase().split('-')[0];
    const escolhida = guardado('lingua') in LINGUAS ? guardado('lingua') : '';
    const preferidas = [...new Set([escolhida, ...(navigator.languages || [navigator.language]).map(raiz)].filter(Boolean))];
    const alvo = preferidas[0] || 'en'; // a língua da pessoa, mesmo que o site não a tenha
    const lingua = preferidas.find(l => l in LINGUAS) || 'en'; // a língua em que o site aparece
    const regiao = lingua === 'pt' ? 'pt-PT' : lingua; // no Brasil diz-se "0 visita"
    const plural = new Intl.PluralRules(regiao);

    function traduzir(chave, vars = {}) {
        const texto = TEXTOS[lingua][chave];
        if (texto === undefined) return ''; // uma versão antiga deste ficheiro pode não ter um texto novo
        const [um, varios = um] = texto.split('|');
        return (plural.select(Number(vars.n)) === 'one' ? um : varios).replace(/\{(\w+)\}/g, (_, nome) => typeof vars[nome] === 'number' ? vars[nome].toLocaleString(regiao) : vars[nome] ?? '');
    }
    function aplicar(zona) {
        const vars = alvo => JSON.parse(alvo.dataset.vars || '{}');
        for (const x of zona.querySelectorAll('[data-t]')) x.textContent = traduzir(x.dataset.t, vars(x)) || x.textContent;
        for (const x of zona.querySelectorAll('[data-t-placeholder]')) x.placeholder = traduzir(x.dataset.tPlaceholder, vars(x)) || x.placeholder;
        for (const x of zona.querySelectorAll('[data-t-rotulo]')) x.setAttribute('aria-label', traduzir(x.dataset.tRotulo, vars(x)) || x.getAttribute('aria-label') || '');
        // Textos que o autor escreveu em várias línguas: mostra a melhor para esta pessoa.
        for (const x of zona.querySelectorAll('[data-versoes]')) {
            const versoes = [...x.children];
            const melhor = [...preferidas, 'en'].map(l => versoes.find(v => v.lang === l)).find(Boolean) || versoes[0];
            for (const v of versoes) v.hidden = v !== melhor;
        }
    }

    window.idioma = { alvo, lingua, escolhida, raiz, traduzir, aplicar };
    document.documentElement.lang = lingua;
    document.documentElement.classList.add('a-escolher');
    // Este elemento vazio está no fim da página: quando o browser lá chega, já há tudo para traduzir e ainda não apareceu nada.
    customElements.define('fim-da-pagina', class extends HTMLElement {
        connectedCallback() {
            try {
                const titulo = document.querySelector('title[data-titulo]'), nome = titulo && traduzir(titulo.dataset.titulo);
                if (nome) document.title = `${nome} | Build By Us`;
                aplicar(document);
            } finally { document.documentElement.classList.remove('a-escolher'); } // aconteça o que acontecer, a página aparece
        }
    });
})();
