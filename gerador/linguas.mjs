// Os textos do site. A ordem é sempre: inglês, português, espanhol, francês, alemão.
// Para acrescentar uma língua, junta-a a LINGUAS e um texto no fim de cada linha.
// "um|vários" escolhe conforme o {n}.
export const LINGUAS = { en: 'English', pt: 'Português', es: 'Español', fr: 'Français', de: 'Deutsch' };

const LINHAS = {
    saltar: ['Skip to content', 'Saltar para o conteúdo', 'Saltar al contenido', 'Aller au contenu', 'Zum Inhalt springen'],
    principal: ['Main', 'Principal', 'Principal', 'Principal', 'Hauptmenü'],
    inicio: ['Home', 'Início', 'Inicio', 'Accueil', 'Start'],
    projetos: ['Projects', 'Projetos', 'Proyectos', 'Projets', 'Projekte'],
    pessoas: ['People', 'Pessoas', 'Personas', 'Personnes', 'Leute'],
    participar: ['Join', 'Participar', 'Participar', 'Participer', 'Mitmachen'],
    de_quem_fez: ['Every project belongs to the people who made it.', 'Cada projeto pertence a quem o fez.', 'Cada proyecto pertenece a quien lo hizo.', 'Chaque projet appartient à celles et ceux qui l’ont fait.', 'Jedes Projekt gehört denen, die es gemacht haben.'],
    codigo_site: ['Site code', 'Código do site', 'Código del sitio', 'Code du site', 'Code der Website'],
    denunciar: ['Report', 'Denunciar', 'Denunciar', 'Signaler', 'Melden'],
    avisos: ['Notices', 'Avisos', 'Avisos', 'Avis', 'Hinweise'],
    lingua: ['Language', 'Língua', 'Idioma', 'Langue', 'Sprache'],
    automatica: ['Automatic', 'Automática', 'Automático', 'Automatique', 'Automatisch'],

    inicio_titulo: ['Projects made by us', 'Projetos feitos por nós', 'Proyectos hechos por nosotros', 'Des projets faits par nous', 'Projekte von uns'],
    inicio_texto: ['Games, sites, tools and whatever else we feel like making.', 'Jogos, sites, ferramentas e o que mais nos apetecer fazer.', 'Juegos, sitios, herramientas y todo lo que nos apetezca hacer.', 'Des jeux, des sites, des outils et tout ce qu’on a envie de faire.', 'Spiele, Websites, Werkzeuge und alles, worauf wir Lust haben.'],
    ver_todos: ['See all projects', 'Ver todos os projetos', 'Ver todos los proyectos', 'Voir tous les projets', 'Alle Projekte ansehen'],
    juntar: ['Add mine', 'Juntar o meu', 'Añadir el mío', 'Ajouter le mien', 'Meins hinzufügen'],
    mais_visitados: ['Most visited', 'Mais visitados', 'Más visitados', 'Les plus visités', 'Meistbesucht'],
    favoritos: ['Your favourites', 'Os teus favoritos', 'Tus favoritos', 'Tes favoris', 'Deine Favoriten'],
    dica: ['Tap the heart on a project to keep it here.', 'Carrega no coração de um projeto para o guardares aqui.', 'Toca el corazón de un proyecto para guardarlo aquí.', 'Touche le cœur d’un projet pour le garder ici.', 'Tippe auf das Herz eines Projekts, um es hier zu behalten.'],

    todos_titulo: ['All projects', 'Todos os projetos', 'Todos los proyectos', 'Tous les projets', 'Alle Projekte'],
    procurar_por: ['Search by', 'Procurar por', 'Buscar por', 'Rechercher par', 'Suchen nach'],
    por_nome: ['Name', 'Nome', 'Nombre', 'Nom', 'Name'],
    procurar_nome: ['Project or person', 'Projeto ou pessoa', 'Proyecto o persona', 'Projet ou personne', 'Projekt oder Person'],
    procurar_tag: ['Find a hashtag', 'Encontrar uma hashtag', 'Encontrar un hashtag', 'Trouver un hashtag', 'Hashtag finden'],
    g_tipo: ['Type', 'Tipo', 'Tipo', 'Type', 'Art'],
    g_plataforma: ['Platform', 'Plataforma', 'Plataforma', 'Plateforme', 'Plattform'],
    g_tecnologia: ['Technology', 'Tecnologia', 'Tecnología', 'Technologie', 'Technik'],
    g_tema: ['Theme', 'Tema', 'Tema', 'Thème', 'Thema'],
    g_outras: ['Other', 'Outras', 'Otros', 'Autres', 'Weitere'],
    ver_mais: ['Show {n} more', 'Mostrar mais {n}', 'Mostrar {n} más', 'Afficher {n} de plus', '{n} weitere anzeigen'],
    limpar: ['Clear', 'Limpar', 'Borrar', 'Effacer', 'Zurücksetzen'],
    nenhuma_tag: ['No hashtag with that name.', 'Nenhuma hashtag com esse nome.', 'Ningún hashtag con ese nombre.', 'Aucun hashtag à ce nom.', 'Kein Hashtag mit diesem Namen.'],
    ordenar: ['Sort', 'Ordenar', 'Ordenar', 'Trier', 'Sortieren'],
    recentes: ['Newest', 'Mais recentes', 'Más recientes', 'Plus récents', 'Neueste'],
    alfabetica: ['A to Z', 'De A a Z', 'De la A a la Z', 'De A à Z', 'A bis Z'],
    hashtags: ['Hashtags', 'Hashtags', 'Hashtags', 'Hashtags', 'Hashtags'],
    convite: ['Your project fits here', 'O teu projeto cabe aqui', 'Tu proyecto cabe aquí', 'Ton projet a sa place ici', 'Hier passt dein Projekt hin'],
    nenhum: ['No projects found. Try another word.', 'Nenhum projeto encontrado. Experimenta outra palavra.', 'Ningún proyecto encontrado. Prueba con otra palabra.', 'Aucun projet trouvé. Essaie un autre mot.', 'Kein Projekt gefunden. Versuch ein anderes Wort.'],
    n_projetos: ['{n} project|{n} projects', '{n} projeto|{n} projetos', '{n} proyecto|{n} proyectos', '{n} projet|{n} projets', '{n} Projekt|{n} Projekte'],
    visitas: ['{n} visit|{n} visits', '{n} visita|{n} visitas', '{n} visita|{n} visitas', '{n} visite|{n} visites', '{n} Besuch|{n} Besuche'],
    aberto: ['opened {n} time|opened {n} times', 'aberto {n} vez|aberto {n} vezes', 'abierto {n} vez|abierto {n} veces', 'ouvert {n} fois|ouvert {n} fois', '{n}-mal geöffnet|{n}-mal geöffnet'],
    jogado: ['played {n} time|played {n} times', 'jogado {n} vez|jogado {n} vezes', 'jugado {n} vez|jugado {n} veces', 'joué {n} fois|joué {n} fois', '{n}-mal gespielt|{n}-mal gespielt'],
    downloads: ['{n} download|{n} downloads', '{n} download|{n} downloads', '{n} descarga|{n} descargas', '{n} téléchargement|{n} téléchargements', '{n} Download|{n} Downloads'],
    n_paginas: ['{n} page|{n} pages', '{n} página|{n} páginas', '{n} página|{n} páginas', '{n} page|{n} pages', '{n} Seite|{n} Seiten'],
    paginas_do_projeto: ['{n} page about this project|{n} pages about this project', '{n} página sobre este projeto|{n} páginas sobre este projeto', '{n} página sobre este proyecto|{n} páginas sobre este proyecto', '{n} page sur ce projet|{n} pages sur ce projet', '{n} Seite über dieses Projekt|{n} Seiten über dieses Projekt'],
    guardar: ['Add {nome} to favourites', 'Guardar {nome} nos favoritos', 'Guardar {nome} en favoritos', 'Ajouter {nome} aux favoris', '{nome} zu den Favoriten hinzufügen'],
    e_mais: ['and {n} more', 'e mais {n}', 'y {n} más', 'et {n} de plus', 'und {n} weitere'],

    quem_fez: ['Made by', 'Quem fez', 'Hecho por', 'Fait par', 'Gemacht von'],
    numeros: ['Numbers', 'Números', 'Números', 'Chiffres', 'Zahlen'],
    favorito: ['Favourite', 'Favorito', 'Favorito', 'Favori', 'Favorit'],
    ver_codigo: ['See the code', 'Ver o código', 'Ver el código', 'Voir le code', 'Code ansehen'],
    partilhar: ['Share', 'Partilhar', 'Compartir', 'Partager', 'Teilen'],
    copiado: ['Link copied', 'Link copiado', 'Enlace copiado', 'Lien copié', 'Link kopiert'],
    sem_texto: ['Nothing else has been written about this project yet.', 'Ainda não há mais nada escrito sobre este projeto.', 'Todavía no hay nada más escrito sobre este proyecto.', 'Rien d’autre n’a encore été écrit sur ce projet.', 'Über dieses Projekt wurde noch nichts weiter geschrieben.'],
    subferramentas: ['Sub-tools', 'Subferramentas', 'Subherramientas', 'Sous-outils', 'Unterwerkzeuge'],
    faz_parte: ['Part of', 'Faz parte de', 'Forma parte de', 'Fait partie de', 'Teil von'],
    mais_projetos: ['More projects', 'Mais projetos', 'Más proyectos', 'Plus de projets', 'Weitere Projekte'],
    ampliar: ['Enlarge image: {nome}', 'Ampliar imagem: {nome}', 'Ampliar imagen: {nome}', 'Agrandir l’image : {nome}', 'Bild vergrößern: {nome}'],
    imagens: ['Images', 'Imagens', 'Imágenes', 'Images', 'Bilder'],
    fechar: ['Close', 'Fechar', 'Cerrar', 'Fermer', 'Schließen'],
    anterior: ['Previous', 'Anterior', 'Anterior', 'Précédente', 'Zurück'],
    seguinte: ['Next', 'Seguinte', 'Siguiente', 'Suivante', 'Weiter'],
    alguem: ['someone', 'alguém', 'alguien', 'quelqu’un', 'jemand'],
    tambem: ['Also took part in', 'Também participou em', 'También participó en', 'A aussi participé à', 'Hat auch mitgemacht bei'],
    sem_projetos: ['No published projects yet.', 'Ainda não tem projetos publicados.', 'Todavía no tiene proyectos publicados.', 'Pas encore de projets publiés.', 'Noch keine veröffentlichten Projekte.'],

    p_titulo: ['Add my project', 'Juntar o meu projeto', 'Añadir mi proyecto', 'Ajouter mon projet', 'Mein Projekt hinzufügen'],
    p_texto: ['Anything you made counts: a game, a site, an app, a song, a robot. You only need a free GitHub account, and you can do it all on your phone.', 'Serve qualquer coisa que tenhas feito: um jogo, um site, uma app, uma música, um robô. Só precisas de uma conta gratuita no GitHub, e dá para fazer tudo pelo telemóvel.', 'Vale cualquier cosa que hayas hecho: un juego, un sitio, una app, una canción, un robot. Solo necesitas una cuenta gratuita de GitHub, y puedes hacerlo todo desde el móvil.', 'Tout ce que tu as fait compte : un jeu, un site, une appli, une chanson, un robot. Il te faut juste un compte GitHub gratuit, et tout peut se faire sur téléphone.', 'Alles, was du gemacht hast, zählt: ein Spiel, eine Website, eine App, ein Lied, ein Roboter. Du brauchst nur ein kostenloses GitHub-Konto, und alles geht am Handy.'],
    p_conta: ['Create a GitHub account', 'Criar conta no GitHub', 'Crear una cuenta de GitHub', 'Créer un compte GitHub', 'GitHub-Konto erstellen'],
    p1: ['Ask for access', 'Pede acesso', 'Pide acceso', 'Demande l’accès', 'Bitte um Zugang'],
    p1_texto: ['Tell us in two lines what you want to show. The request is public on GitHub.', 'Conta em duas linhas o que queres mostrar. O pedido fica público no GitHub.', 'Cuenta en dos líneas qué quieres mostrar. La solicitud es pública en GitHub.', 'Dis en deux lignes ce que tu veux montrer. La demande est publique sur GitHub.', 'Sag in zwei Zeilen, was du zeigen willst. Die Anfrage ist auf GitHub öffentlich.'],
    p1_botao: ['Ask for access', 'Pedir acesso', 'Pedir acceso', 'Demander l’accès', 'Zugang anfragen'],
    p2: ['Get your space', 'Recebe o teu espaço', 'Recibe tu espacio', 'Reçois ton espace', 'Erhalte deinen Bereich'],
    p2_texto: ['If your request is accepted, you get an email invite to a repository of your own, with your name.', 'Se o pedido for aceite, recebes um convite por email para um repositório só teu, com o teu nome.', 'Si se acepta tu solicitud, recibes por correo una invitación a un repositorio solo tuyo, con tu nombre.', 'Si ta demande est acceptée, tu reçois par e-mail une invitation à un dépôt rien qu’à toi, à ton nom.', 'Wird deine Anfrage angenommen, bekommst du per E-Mail eine Einladung zu einem eigenen Repository mit deinem Namen.'],
    p3: ['Fill in the project folder', 'Preenche a pasta do projeto', 'Rellena la carpeta del proyecto', 'Remplis le dossier du projet', 'Fülle den Projektordner aus'],
    p3_texto: ['Inside there is an example folder with three files: the details, the cover and the page text. Replace them with yours.', 'Lá dentro há uma pasta de exemplo com três ficheiros: as informações, a capa e o texto da página. Muda-os para os teus.', 'Dentro hay una carpeta de ejemplo con tres archivos: los datos, la portada y el texto de la página. Cámbialos por los tuyos.', 'Il contient un dossier d’exemple avec trois fichiers : les informations, la couverture et le texte de la page. Remplace-les par les tiens.', 'Darin liegt ein Beispielordner mit drei Dateien: die Angaben, das Titelbild und der Seitentext. Ersetze sie durch deine.'],
    p4: ['Wait a few minutes', 'Espera uns minutos', 'Espera unos minutos', 'Attends quelques minutes', 'Warte ein paar Minuten'],
    p4_texto: ['The site updates itself, usually within 20 minutes. You can have several projects: one folder each.', 'O site atualiza-se sozinho, normalmente em menos de 20 minutos. Podes ter vários projetos: é uma pasta para cada um.', 'El sitio se actualiza solo, normalmente en menos de 20 minutos. Puedes tener varios proyectos: una carpeta para cada uno.', 'Le site se met à jour tout seul, en général en moins de 20 minutes. Tu peux avoir plusieurs projets : un dossier pour chacun.', 'Die Website aktualisiert sich von selbst, meist in weniger als 20 Minuten. Du kannst mehrere Projekte haben: je einen Ordner.'],
    p_mudar: ['What you can customise', 'O que podes personalizar', 'Qué puedes personalizar', 'Ce que tu peux personnaliser', 'Was du anpassen kannst'],
    p_m1: ['Cover, colour, fabric pattern and font', 'Capa, cor, padrão do tecido e tipo de letra', 'Portada, color, estampado y tipo de letra', 'Couverture, couleur, motif du tissu et police', 'Titelbild, Farbe, Stoffmuster und Schrift'],
    p_m2: ['Buttons to wherever you like: the project, a shop, your socials', 'Botões para onde quiseres: o projeto, a loja, as redes', 'Botones a donde quieras: el proyecto, la tienda, las redes', 'Des boutons vers où tu veux : le projet, la boutique, les réseaux', 'Buttons, wohin du willst: zum Projekt, Shop oder zu deinen Netzwerken'],
    p_m3: ['Text, photos and YouTube videos', 'Texto, fotografias e vídeos do YouTube', 'Texto, fotos y vídeos de YouTube', 'Du texte, des photos et des vidéos YouTube', 'Text, Fotos und YouTube-Videos'],
    p_m4: ['Hashtags and everyone who helped', 'Hashtags e todas as pessoas que ajudaram', 'Hashtags y todas las personas que ayudaron', 'Des hashtags et toutes les personnes qui ont aidé', 'Hashtags und alle, die geholfen haben'],
    p_m5: ['Your text in more than one language', 'O teu texto em mais do que uma língua', 'Tu texto en más de un idioma', 'Ton texte en plusieurs langues', 'Dein Text in mehreren Sprachen'],
    p_regras: ['Rules', 'Regras', 'Reglas', 'Règles', 'Regeln'],
    p_r1: ['Only show projects you made or took part in.', 'Mostra só projetos teus, ou em que participaste.', 'Muestra solo proyectos tuyos o en los que participaste.', 'Montre seulement des projets que tu as faits ou auxquels tu as participé.', 'Zeig nur Projekte, die du gemacht hast oder an denen du beteiligt warst.'],
    p_r2: ['Nothing offensive, illegal or misleading.', 'Nada de conteúdo ofensivo, ilegal ou enganador.', 'Nada ofensivo, ilegal ni engañoso.', 'Rien d’offensant, d’illégal ou de trompeur.', 'Nichts Beleidigendes, Illegales oder Irreführendes.'],
    p_r3: ['Ask people before you mention them.', 'Pergunta às pessoas antes de as mencionares.', 'Pregunta a las personas antes de mencionarlas.', 'Demande aux gens avant de les mentionner.', 'Frag die Leute, bevor du sie erwähnst.'],
    p_sair: ['Someone mentioned you and you’d rather not appear?', 'Alguém te mencionou e não queres aparecer?', '¿Alguien te mencionó y no quieres aparecer?', 'Quelqu’un t’a mentionné et tu ne veux pas apparaître ?', 'Jemand hat dich erwähnt und du möchtest nicht erscheinen?'],
    p_sair_botao: ['Ask to be removed', 'Pede para sair', 'Pide que te quiten', 'Demande à être retiré', 'Entfernung anfragen'],

    avisos_texto: ['Things to fix in the project folders:', 'Coisas a corrigir nas pastas dos projetos:', 'Cosas que corregir en las carpetas de los proyectos:', 'À corriger dans les dossiers des projets :', 'In den Projektordnern zu korrigieren:'],
    avisos_nada: ['Everything is in order.', 'Está tudo em ordem.', 'Todo está en orden.', 'Tout est en ordre.', 'Alles in Ordnung.'],
    nao_ha: ['This patch doesn’t exist', 'Este retalho não existe', 'Este retal no existe', 'Ce morceau n’existe pas', 'Diesen Flicken gibt es nicht'],
    nao_ha_texto: ['The project may have changed its name or left the site.', 'O projeto pode ter mudado de nome ou saído do site.', 'Puede que el proyecto haya cambiado de nombre o salido del sitio.', 'Le projet a peut-être changé de nom ou quitté le site.', 'Das Projekt wurde vielleicht umbenannt oder von der Website entfernt.'],

    traduzir: ['Translate this page', 'Traduzir esta página', 'Traducir esta página', 'Traduire cette page', 'Diese Seite übersetzen'],
    a_traduzir: ['Translating…', 'A traduzir…', 'Traduciendo…', 'Traduction en cours…', 'Wird übersetzt…'],
    traduzido: ['Translated automatically.', 'Traduzido automaticamente.', 'Traducido automáticamente.', 'Traduit automatiquement.', 'Automatisch übersetzt.'],
    original: ['See original', 'Ver original', 'Ver original', 'Voir l’original', 'Original ansehen']
};

/** { en: { chave: texto }, pt: ... } */
export const TEXTOS = Object.fromEntries(Object.keys(LINGUAS).map((lingua, i) => [lingua, Object.fromEntries(Object.entries(LINHAS).map(([chave, textos]) => {
    if (textos.length !== Object.keys(LINGUAS).length) throw new Error(`Faltam traduções em "${chave}".`);
    return [chave, textos[i]];
}))]));

export function formatar(texto, lingua, vars) {
    vars ??= {};
    if (lingua === 'pt') lingua = 'pt-PT'; // no Brasil diz-se "0 visita"
    const [um, varios = um] = texto.split('|');
    const escolhido = new Intl.PluralRules(lingua).select(Number(vars.n)) === 'one' ? um : varios;
    return escolhido.replace(/\{(\w+)\}/g, (_, nome) => typeof vars[nome] === 'number' ? vars[nome].toLocaleString(lingua) : vars[nome] ?? '');
}
