// As hashtags conhecidas, por grupos. Cada uma aparece na língua de quem visita, e as variantes contam como a mesma:
// quem escrever "jogo", "jogos" ou "game" fica em #jogo. As que não estão aqui também funcionam, no grupo "Outras".
//   id: ['inglês', 'português', 'espanhol', 'francês', 'alemão', ...outras formas de a escrever]
//   id: 'texto'  (igual em todas as línguas)
import { LINGUAS } from './linguas.mjs';

export const GRUPOS = {
    tipo: {
        game: ['game', 'jogo', 'juego', 'jeu', 'spiel', 'games', 'jogos', 'videogame', 'videojogo'],
        site: ['website', 'site', 'sitio', 'site', 'website', 'websites', 'sites', 'pagina'],
        app: ['app', 'app', 'app', 'appli', 'app', 'apps', 'aplicacao', 'aplicação', 'application'],
        tool: ['tool', 'ferramenta', 'herramienta', 'outil', 'werkzeug', 'tools', 'ferramentas', 'utilitario'],
        extension: ['extension', 'extensão', 'extensión', 'extension', 'erweiterung', 'extensions', 'extensões', 'plugin', 'plugins', 'addon', 'add-on', 'subferramenta', 'subferramentas'],
        library: ['library', 'biblioteca', 'biblioteca', 'bibliothèque', 'bibliothek', 'lib', 'package', 'framework'],
        bot: ['bot', 'bot', 'bot', 'bot', 'bot', 'bots', 'chatbot'],
        music: ['music', 'música', 'música', 'musique', 'musik', 'song', 'som', 'audio'],
        art: ['art', 'arte', 'arte', 'art', 'kunst', 'desenho', 'drawing', 'ilustracao', 'illustration'],
        design: ['design', 'design', 'diseño', 'design', 'design'],
        video: ['video', 'vídeo', 'vídeo', 'vidéo', 'video', 'videos', 'filme', 'film', 'animacao', 'animation'],
        photo: ['photography', 'fotografia', 'fotografía', 'photographie', 'fotografie', 'foto', 'fotos', 'photo', 'photos'],
        writing: ['writing', 'escrita', 'escritura', 'écriture', 'text', 'livro', 'book', 'blog', 'historia'],
        robotics: ['robotics', 'robótica', 'robótica', 'robotique', 'robotik', 'robo', 'robot'],
        hardware: ['hardware', 'hardware', 'hardware', 'hardware', 'hardware', 'eletronica', 'electronics'],
        print3d: ['3d-printing', 'impressão-3d', 'impresión-3d', 'impression-3d', '3d-druck', '3dprinting', '3dprint']
    },
    plataforma: {
        web: ['web', 'web', 'web', 'web', 'web', 'browser', 'navegador', 'online'],
        windows: 'windows', macos: ['macos', 'macos', 'macos', 'macos', 'macos', 'mac'], linux: 'linux', android: 'android',
        ios: ['ios', 'ios', 'ios', 'ios', 'ios', 'iphone', 'ipad'],
        mobile: ['mobile', 'telemóvel', 'móvil', 'mobile', 'handy', 'celular', 'phone'],
        console: ['console', 'consola', 'consola', 'console', 'konsole', 'playstation', 'xbox', 'nintendo-switch'],
        vr: ['vr', 'vr', 'vr', 'vr', 'vr', 'realidade-virtual', 'virtual-reality']
    },
    tecnologia: {
        python: 'python', javascript: ['javascript', 'javascript', 'javascript', 'javascript', 'javascript', 'js'], typescript: ['typescript', 'typescript', 'typescript', 'typescript', 'typescript', 'ts'],
        java: 'java', kotlin: 'kotlin', swift: 'swift', c: 'c', cpp: ['cpp', 'cpp', 'cpp', 'cpp', 'cpp', 'c++'], csharp: ['csharp', 'csharp', 'csharp', 'csharp', 'csharp', 'c#'],
        rust: 'rust', go: ['go', 'go', 'go', 'go', 'go', 'golang'], php: 'php', html: 'html', css: 'css', node: ['node', 'node', 'node', 'node', 'node', 'nodejs', 'node-js'], react: 'react',
        godot: 'godot', unity: 'unity', unreal: 'unreal', roblox: 'roblox', scratch: 'scratch', pygame: 'pygame', arduino: 'arduino',
        ai: ['ai', 'ia', 'ia', 'ia', 'ki', 'inteligencia-artificial', 'inteligência-artificial', 'artificial-intelligence', 'machine-learning']
    },
    tema: {
        multiplayer: ['multiplayer', 'multijogador', 'multijugador', 'multijoueur', 'mehrspieler'],
        action: ['action', 'ação', 'acción', 'action', 'action'],
        puzzle: ['puzzle', 'puzzle', 'puzle', 'puzzle', 'rätsel', 'quebra-cabecas'],
        adventure: ['adventure', 'aventura', 'aventura', 'aventure', 'abenteuer'],
        horror: ['horror', 'terror', 'terror', 'horreur', 'horror'],
        medieval: ['medieval', 'medieval', 'medieval', 'médiéval', 'mittelalter'],
        fantasy: ['fantasy', 'fantasia', 'fantasía', 'fantasy', 'fantasy'],
        space: ['space', 'espaço', 'espacio', 'espace', 'weltraum'],
        education: ['education', 'educação', 'educación', 'éducation', 'bildung', 'aprender', 'learning'],
        school: ['school', 'escola', 'escuela', 'école', 'schule', 'universidade', 'university'],
        science: ['science', 'ciência', 'ciencia', 'science', 'wissenschaft'],
        nature: ['nature', 'natureza', 'naturaleza', 'nature', 'natur', 'ambiente'],
        sport: ['sport', 'desporto', 'deporte', 'sport', 'sport', 'sports', 'futebol', 'football'],
        productivity: ['productivity', 'produtividade', 'productividad', 'productivité', 'produktivität', 'organizacao'],
        maps: ['maps', 'mapas', 'mapas', 'cartes', 'karten', 'mapa', 'map', 'viagens', 'travel'],
        opensource: ['open-source', 'código-aberto', 'código-abierto', 'open-source', 'open-source', 'opensource']
    }
};

const simples = t => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim().replace(/^#/, '').replace(/[\s_]+/g, '-');
const linguas = Object.keys(LINGUAS);
const conhecidas = new Map(); // forma escrita -> id
const detalhes = new Map(); // id -> { grupo, nomes: { en, pt, ... } }
for (const [grupo, tags] of Object.entries(GRUPOS)) for (const [id, textos] of Object.entries(tags)) {
    const lista = typeof textos === 'string' ? linguas.map(() => textos) : textos;
    detalhes.set(id, { grupo, nomes: Object.fromEntries(linguas.map((l, i) => [l, lista[i]])) });
    for (const forma of [id, ...lista]) {
        const chave = simples(forma);
        if (conhecidas.has(chave) && conhecidas.get(chave) !== id) throw new Error(`A hashtag "${forma}" está em ${conhecidas.get(chave)} e em ${id}.`);
        conhecidas.set(chave, id);
    }
}

/** O id de uma hashtag conhecida, ou o texto limpo de uma nova. */
export function hashtag(texto) {
    const conhecida = conhecidas.get(simples(texto));
    return conhecida || texto.normalize('NFC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '');
}
export const grupoDe = id => detalhes.get(id)?.grupo || 'outras';
export const nomeEm = (id, lingua) => detalhes.get(id)?.nomes[lingua] || id;
/** Todas as formas de escrever uma hashtag, para a pesquisa a encontrar em qualquer língua. */
export const formasDe = id => detalhes.has(id) ? [...conhecidas].filter(([, x]) => x === id).map(([forma]) => forma) : [simples(id)];
/** Os textos para o lingua.js: { en: { 'tag:game': 'game' }, ... } */
export const textosDas = ids => Object.fromEntries(linguas.map(l => [l, Object.fromEntries(ids.filter(id => detalhes.has(id)).map(id => [`tag:${id}`, nomeEm(id, l)]))]));
