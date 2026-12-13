/*
  config.js — TOUS les réglages du jeu au même endroit.
  Les réglages d'équilibrage (taux de baisse des jauges, etc.) arriveront
  ici au jalon 2. Rien d'autre dans le code ne doit contenir de « chiffre magique ».
*/

export const CONFIG = {
  // Nom affiché (le changer aussi dans manifest.webmanifest et index.html)
  nomDuJeu: 'Chamagochi',

  // ---- Tes fichiers (dessins PNG, police, sons) ----
  // false : le jeu ne cherche AUCUN fichier dans assets/ et utilise directement les
  // dessins et sons faits en code. Démarrage instantané en ligne (sinon ~150 fichiers
  // absents à demander au serveur, un par un : une quinzaine de secondes en 4G).
  // Mets true dès que tu ajoutes un PNG ou un son dans assets/.
  fichiersPerso: false,

  // ---- Écran (voir SPRITES.md §1) ----
  ecran: {
    largeur: 144,      // largeur logique fixe, en pixels de jeu (iPhone : 1 pixel de jeu ≈ 2,7 pt)
    hauteurMin: 256,   // hauteur de la zone garantie (144 × 256 = 9:16)
    hauteurMax: 320,   // hauteur des décors plein écran
  },

  // ---- Sprites (voir SPRITES.md §2) ----
  sprites: {
    taille: 32,                           // une frame de chat = 32×32
    dossier: 'assets/sprites',
    description: 'assets/sprites/chat.json',
  },

  races: [
    { id: 'tigre_roux',   nom: 'Européen tigré' },
    { id: 'noir',         nom: 'Chat noir' },
    { id: 'siamois',      nom: 'Siamois' },
    { id: 'calico',       nom: 'Calico' },
    { id: 'persan_blanc', nom: 'Persan blanc' },
    { id: 'maine_coon',   nom: 'Maine coon' },
  ],

  // ---- Couleurs de l'interface (placeholder, à ajuster librement) ----
  couleurs: {
    bandes: '#2a2530',      // autour du jeu (bords d'écran)
    papier: '#f6ead8',      // fond clair des panneaux
    papierSombre: '#e6d3bb',
    encre: '#3b2f3a',       // texte principal
    encreDouce: '#8a7480',  // texte secondaire
    accent: '#e8826a',      // boutons, cœurs
    accentSombre: '#b85a48',
    vert: '#8cc084',
    jaune: '#e8c060',
    nuit: '#1d2236',
    // couleurs de l'écran de test du jalon 1
    marge: '#d9c7b0',
    zone: '#efe0cb',
    guide: '#c4a98c',
  },

  // ================================================================
  // ÉQUILIBRAGE — c'est ici qu'on règle la difficulté.
  // Objectif : 2 ou 3 visites par jour suffisent pour un chat heureux.
  // Toutes les jauges vont de 0 à 100.
  // ================================================================
  jauges: {
    // Valeurs à l'adoption
    initiales: { faim: 65, bonheur: 70, proprete: 90, energie: 80 },

    // Baisse par heure, chat éveillé
    //   faim 6/h     → ~7 h pour passer de 100 à 58
    //   bonheur 4/h  → les câlins de 2-3 visites suffisent
    //   propreté 2/h → lent (+ les tas dans la litière, voir plus bas)
    //   énergie 5/h  → une journée éveillée (16 h) la vide presque
    baisseParHeure: { faim: 6, bonheur: 4, proprete: 2, energie: 5 },

    sommeil: {
      recupParHeure: 12,   // énergie regagnée par heure, lumière éteinte (8 h ≈ plein)
      recupSieste: 8,      // énergie regagnée en sieste spontanée (lumière allumée)
      facteurFaim: 0.5,    // en dormant, la faim baisse 2× moins vite
      facteurBonheur: 0.3, // et le bonheur presque pas
      siesteSous: 10,      // sous ce niveau d'énergie, il s'endort tout seul
      reveilSieste: 40,    // et se réveille de sa sieste à ce niveau
    },

    // Temps passé appli fermée
    horsLigne: {
      seuilMinutes: 2,  // au-delà de ce trou, on applique les règles « hors ligne »
      maxHeures: 12,    // on ne compte jamais plus de 12 h d'absence
      plancher: 25,     // l'absence ne fait jamais descendre une jauge sous 25
    },

    // Seuils des humeurs (en dessous → humeur correspondante).
    // Réglés avec le plancher : après une longue absence, le bonheur tombe à 25,
    // sous le seuil « triste » (35) → il boude un peu, mais rien de grave.
    seuils: { affame: 25, fatigue: 20, sale: 25, triste: 35 },
  },

  litiere: {
    intervalleHeures: 6,  // un petit tas toutes les 6 h
    max: 3,               // 3 tas au maximum
    baisseParTas: 1.5,    // chaque tas présent : -1,5 de propreté par heure en plus
    gainNettoyage: 8,     // propreté gagnée par tas nettoyé
  },

  repas: {
    croquettes: { faim: 30, bonheur: 2 },
    patee: { faim: 45, bonheur: 6 },
    friandise: { faim: 5, bonheur: 18, parJour: 3 },
    duree: 3000,          // ms passées à manger
  },

  caresses: {
    pxParGain: 8,                               // tous les 8 px de caresse → un gain
    gain: { tete: 1.5, dos: 1, ventre: 1 },     // bonheur par gain selon la zone
    brosse: 1.2,                                // propreté par gain en mode brosse
    griffeApres: [3, 7],                        // le ventre griffe après 3 à 7 gains
  },

  chat: {
    vitesse: 0.03,            // px par ms (30 px/s) en marchant
    pause: [3000, 8000],      // ms entre deux idées de promenade
    zoneMin: 44,              // il se promène entre ces deux x
    zoneMax: 92,
    retourJoieHeures: 4,      // après 4 h d'absence, il fait la fête au retour
    chancePelote: 0.15,       // à chaque « idée », 15 % de chances d'aller taper son jouet
    chanceArbre: 0.12,        // … et 12 % de grimper sur l'arbre à chat (s'il l'a)
    dureePerche: [10000, 25000], // ms passées là-haut
  },

  // ---- Vie et charme (jalon 3) ----
  // Le jouet posé par terre (la pelote au début, puis celui choisi dans le coffre).
  // Sa vitesse (elan, freinage) dépend du jouet : voir « objets » plus bas.
  pelote: {
    xDepart: 60,              // position de départ (centre du jouet)
    min: 34, max: 96,         // il roule entre ces deux x (rebondit aux bords)
    chanceDeroulee: 0.35,     // quand le chat le tape : 35 % de chances qu'il se « dérange »
    chanceChasse: 0.6,        // quand TU la lances : 60 % de chances qu'il coure après
  },

  bulles: {
    duree: 2600,              // ms d'affichage d'une bulle de pensée
    pause: [7000, 14000],     // ms entre deux bulles quand il a un besoin
    pauseContent: [15000, 30000], // … et quand tout va bien (cœur ou envie de jouer)
  },

  laser: {
    duree: 25000,             // durée d'une partie (ms)
    vitesse: 0.075,           // le chat court à 75 px/s
    chasseMin: 20,            // il faut l'avoir fait courir 20 px pour qu'il l'attrape
    bonheurBase: 4,           // bonheur gagné rien qu'en jouant
    bonheurParPrise: 3,       // + par point attrapé
    bonheurMax: 25,           // plafond par partie
    energie: 8,               // énergie dépensée par partie
    faim: 4,                  // ça creuse
  },

  // ================================================================
  // PROGRESSION (jalon 4) — les objets et le jour où ils se débloquent.
  // « jour » = jours ensemble : jour 1 = le jour de l'adoption, et ça compte
  // même sans ouvrir l'appli (ce qui se débloque pendant une absence attend
  // simplement la prochaine visite). Tout est débloqué au jour 21.
  //
  //   type accessoire : se porte sur la tête ou au cou (place), un par place.
  //                     Image : assets/accessoires/<id>.png (16×16)
  //   type jouet      : remplace la pelote (choix dans le coffre).
  //                     Image : assets/decor/jouet_<id>.png (4 frames de 16×16)
  //                     elan/freinage : comment il roule ; desordre : peut-il se
  //                     « déranger » (frame 3) quand le chat le tape ?
  //   type deco       : apparaît à sa place dans la pièce (x, y = coin haut-gauche
  //                     dans l'image de la pièce 144×320).
  //                     Image : assets/decor/deco_<id>.png
  // ================================================================
  objets: {
    pelote:  { type: 'jouet', nom: 'Pelote', jour: 1, elan: 0.12, freinage: 0.00015, desordre: true },
    noeud:   { type: 'accessoire', nom: 'Nœud rose', jour: 2, place: 'tete' },
    souris:  { type: 'jouet', nom: 'Souris', jour: 3, elan: 0.14, freinage: 0.0002, desordre: true },
    coussin: { type: 'deco', nom: 'Coussin', jour: 5, x: 40, y: 206, l: 32, h: 16 },
    collier: { type: 'accessoire', nom: 'Collier à grelot', jour: 7, place: 'cou' },
    balle:   { type: 'jouet', nom: 'Balle', jour: 9, elan: 0.17, freinage: 0.00012, desordre: false },
    plante:  { type: 'deco', nom: 'Plante', jour: 11, x: 24, y: 168, l: 16, h: 32 },
    bonnet:  { type: 'accessoire', nom: 'Bonnet', jour: 14, place: 'tete' },
    plume:   { type: 'jouet', nom: 'Plume', jour: 17, elan: 0.09, freinage: 0.00012, desordre: true },
    arbre:   { type: 'deco', nom: 'Arbre à chat', jour: 21, x: 106, y: 140, l: 32, h: 64,
               perchoir: 12 },  // y (dans l'image de l'arbre) de la plateforme où il se couche

    // Objets d'événement (jalon 5) : pas de jour, ils sont offerts par une fête
    // (voir « evenements » plus bas). Dans le coffre, ils restent un « ? » avant.
    renne:   { type: 'accessoire', nom: 'Bois de renne', place: 'tete', evenement: 'noel' },
    chapeau: { type: 'accessoire', nom: 'Chapeau de fête', place: 'tete', evenement: 'nouvel_an' },
  },

  // ================================================================
  // ÉVÉNEMENTS DATÉS (jalon 5)
  //   du / au   : 'MM-JJ', jours inclus. Peut enjamber le 1er janvier.
  //   piece     : variante de la pièce pendant l'événement
  //               (images assets/decor/piece_<piece>_jour.png et _nuit.png)
  //   neige     : flocons animés derrière la vitre (rectangle dans l'image de la pièce)
  //   paquet    : un paquet à ouvrir, posé à (x, y) dans la pièce, à partir du jour « des ».
  //               Il contient un objet et une lettre (texte dans content/messages.json).
  //   cadeau    : objet offert à la première visite pendant l'événement
  //   lettre    : clé du message dans content/messages.json, montré une fois par an
  //   confettis : il en tombe pendant tout l'événement
  //   anneeSuivante : {annee} = l'année qui commence (Nouvel An)
  // Le message et la photo de l'album reviennent chaque année ; les objets, une seule fois.
  // Pour ajouter une fête (anniversaire…) : une entrée ici + son texte dans messages.json.
  // ================================================================
  evenements: {
    noel: {
      du: '12-01', au: '01-06',
      piece: 'noel',
      neige: { x: 53, y: 75, l: 38, h: 38, flocons: 14 },
      paquet: { des: '12-24', objet: 'renne', lettre: 'noel', x: 88, y: 197 },
    },
    nouvel_an: {
      du: '12-31', au: '01-01',
      cadeau: 'chapeau',
      lettre: 'nouvel_an',
      confettis: true,
      anneeSuivante: true,
    },
  },

  // ---- Secrets (jalon 5) : textes dans content/messages.json, rubrique « secrets » ----
  secrets: {
    caresses: 50,                 // caresses_50 : au bout de 50 câlins (au total)
    minuit: { minutes: 15 },      // minuit : jeu ouvert entre 0 h 00 et 0 h 14
    // objet_decor : taper plusieurs fois le petit tableau (rectangle dans l'image de la pièce)
    decor: { x: 10, y: 98, l: 22, h: 19, taps: 5, delai: 1500 },
  },

  // Prénoms proposés à l'adoption
  prenomsSuggeres: ['Mochi', 'Caramel', 'Pistache', 'Biscotte', 'Noisette', 'Filou', 'Praline', 'Ficelle'],

  // ---- Interactions tactiles ----
  tactile: {
    seuilGlisser: 3,       // en pixels de jeu : au-delà, ce n'est plus un tap
    dureeTapMax: 350,      // ms
    dureeAppuiLong: 500,   // ms
  },

  // ---- Sauvegarde ----
  sauvegarde: {
    cle: 'petitchat.sauvegarde',
    cleDebug: 'petitchat.debug',
    prefixeExport: 'MIAOU1-',
    intervalleAuto: 15000, // sauvegarde automatique toutes les 15 s (ms)
  },
};
