/*
  scenes/jeu.js — l'écran principal : la pièce, le chat, les jauges, les actions.

  Disposition (coordonnées de la zone garantie, z = haut de la zone) :
    en haut de l'écran   les 4 jauges
    sol                  y = 220 dans l'image de la pièce (pattes du chat)
    à gauche / à droite  la gamelle / la litière
    en bas de l'écran    la barre d'actions : nourrir, brosser, jouer, lumière
                         (quand on nourrit, elle est remplacée par les 3 repas)

  Interactions :
    glisser sur le chat   caresse (tête, dos, ventre… attention au ventre !)
    mode brosse           la caresse devient un brossage (propreté)
    taper la litière      nettoie un petit tas
    lumière               éteint / allume (dodo)
    jouer                 mini-jeu du pointeur laser (scenes/laser.js)
    taper la pelote       elle roule (et il court parfois après) ; déroulée, on la rembobine
    en haut à droite      album, coffre (accessoires, jouets), réglages (son)

  Vie et charme (jalon 3) : bulles de pensée selon l'humeur, sons, le chat
  joue avec sa pelote et suit parfois le doigt du regard.

  Progression (jalon 4) : jours ensemble, cadeaux qui se débloquent, déco dans
  la pièce, accessoires portés, jouets au choix, et souvenirs pris en photo
  automatiquement pour l'album.

  Noël et secrets (jalon 5) : fêtes datées (CONFIG.evenements) avec leur pièce,
  la neige, les confettis, un paquet à ouvrir sous le sapin, les lettres de
  Kilian (content/messages.json) ; et trois secrets (CONFIG.secrets).
*/

import { CONFIG } from '../config.js';
import { police } from '../police.js';
import { horloge } from '../horloge.js';
import { audio } from '../audio.js';
import { chargerChat } from '../sprites.js';
import { chargerVisuels, dessiner as dessinerVisuel, visuelObjet } from '../visuels.js';
import { avancer, humeur, dort, ajouter, cleJour } from '../simulation.js';
import { Chat } from '../cat.js';
import { Bouton, GroupeBoutons, Particules, dessinerPiece, bulleTexte, bullePensee, jauge, panneau, reperes } from '../ui.js';
import { SceneLaser } from './laser.js';
import { SceneAlbum } from './album.js';
import { PanneauCadeau, PanneauCoffre, PanneauLettre } from '../panneaux.js';
import { evenementsActifs, saison, anneeAffichee, paquetArrive, Neige, Confettis } from '../evenements.js';
import { lettre } from '../contenu.js';
import * as sauvegarde from '../state.js';
import {
  joursEnsemble, verifierDeblocages, souvenirsDuJour, aSouvenir, ajouterSouvenir, estDebloque, objetsDeType,
} from '../progression.js';

const C = CONFIG.couleurs;
const CP = CONFIG.pelote;
const CB = CONFIG.bulles;
const hasard = (a, b) => a + Math.random() * (b - a);
const MARGE_PIECE = (CONFIG.ecran.hauteurMax - CONFIG.ecran.hauteurMin) / 2; // 32
const SOL_PIECE = 220; // y du sol du chat dans l'image de la pièce

// Humeur → icône de la bulle de pensée (les besoins)
const BULLE_BESOIN = {
  affame: 'bulle_faim', triste: 'bulle_triste', sale: 'bulle_sale', fatigue: 'bulle_fatigue',
};

const TUTO = [
  'Voici {nom} ! Bienvenue à la maison.',
  'Glisse le doigt sur {nom} pour un câlin. Attention au ventre…',
  'En bas : manger, brosser, jouer, et la lumière pour dormir.',
  'Le temps passe même appli fermée. Reviens le voir 2 ou 3 fois par jour !',
];

const JAUGES = [
  ['faim', 'jauge_faim'],
  ['bonheur', 'jauge_bonheur'],
  ['proprete', 'jauge_proprete'],
  ['energie', 'jauge_energie'],
];

export class SceneJeu {
  /**
   * @param arrivee true = première fois (séquence du carton)
   * @param chatX   position du chat à reprendre (retour du mini-jeu, de l'album)
   * @param apresLaser true au retour du mini-jeu (souvenir « première chasse »)
   */
  constructor({ arrivee = false, chatX = null, apresLaser = false } = {}) {
    this.arrivee = arrivee;
    this.chatX = chatX;
    this.apresLaser = apresLaser;
  }

  async entrer(jeu) {
    this.jeu = jeu;
    this.etat = jeu.etat;
    this.ecran = jeu.ecran;
    this.ecran.definirFond(C.bandes);

    await chargerVisuels();
    this.chat = new Chat(await chargerChat(this.etat.chat.race));
    this.particules = new Particules();
    this.calque = document.createElement('canvas'); // pour teinter chat + objets la nuit

    this.menu = null;          // menu des repas ouvert ?
    this.brosse = false;       // mode brosse
    this.brosseInactif = 0;
    this.caresse = null;       // caresse en cours
    this.repasEnCours = false;
    this.minuteurZ = 0;
    this.minuteurCroque = 0;
    this.reglagesOuverts = false;
    // Pelote : position sauvegardée dans etat.pelote ; ici, juste son mouvement
    this.peloteV = 0;          // vitesse (px/ms, signée)
    this.peloteDist = 0;       // distance roulée (pour l'animation)
    // Bulles de pensée
    this.bulle = null;         // { icone, reste }
    this.prochaineBulle = 3000;
    this.humeurBulle = null;
    this.suitDoigt = false;    // ce coup-ci, suit-il le doigt du regard ?
    // Jalon 4
    this.panneau = null;       // panneau ouvert par-dessus (cadeau, coffre)
    this.cadeaux = [];         // objets débloqués à présenter
    this.souvenirsEnAttente = []; // { id, delai } : photos à prendre
    this.flash = 0;            // petit flash blanc de l'appareil photo (ms)
    this.verifDeblocage = 0;   // minuteur de vérification des déblocages
    this.photo = document.createElement('canvas'); // pour composer les photos
    // Jalon 5
    this.aMontrer = [];        // file de panneaux à ouvrir l'un après l'autre (fonctions qui les créent)
    this.enCours = new Set();  // moments de fête / secrets déjà mis dans la file (cette visite)
    this.neige = null;         // flocons derrière la vitre (Noël)
    this.confettis = null;     // confettis (Nouvel An)
    this.paquet = null;        // paquet à ouvrir sous le sapin : { x, y, objet, lettre, cle, evenement, annee }
    this.ouverture = null;     // { t } pendant que le paquet s'ouvre
    this.minuteurPaquet = 0;   // petites étincelles autour du paquet
    this.tapsDecor = 0;        // secret du tableau : taps rapprochés
    this.dernierTapDecor = 0;

    this.creerBoutons();
    this.redimensionne();
    this.chat.lieux.gamelle = this.gamelleX;
    this.chat.pelote = () => this.peloteDispo();
    this.chat.surPelote = (sens) => this.lancerPelote(sens, true);
    this.chat.surPerche = () => this.prendreSouvenir('perche', 600);
    this.majLieux();
    this.majAccessoires();
    this.chat.x = this.chatX !== null
      ? Math.max(32, Math.min(100, this.chatX))   // retour du laser : pas sur la gamelle ni la litière
      : Math.round(hasard(CONFIG.chat.zoneMin, CONFIG.chat.zoneMax));

    // Temps écoulé depuis la dernière visite
    const retour = avancer(this.etat, horloge.maintenant());

    if (this.arrivee) {
      this.intro = { t: 0, dy: 18, cartonVisible: true };
      this.chat.x = this.centreX;
    } else if (!this.etat.tutoFait) {
      this.tuto = 0;
    } else {
      this.verifierRetour(retour);
    }

    // Progression : cadeaux arrivés depuis la dernière visite, souvenirs du jour
    this.cadeaux = verifierDeblocages(this.etat, horloge.date());
    this.majLieux();
    if (this.etat.tutoFait && !aSouvenir(this.etat, 'adoption')) this.prendreSouvenir('adoption', 1500);
    souvenirsDuJour(this.etat, horloge.date()).forEach((id, i) => this.prendreSouvenir(id, 2500 + i * 1500));
    if (this.apresLaser) this.prendreSouvenir('premier_laser', 400);
    this.verifierFetes();
    this.verifierSecrets();
    jeu.sauvegarder();
  }

  // ------------------------------------------------------------------
  // Mise en place
  // ------------------------------------------------------------------

  creerBoutons() {
    const refus = (b) => this.particules.ajouter({ car: 'z', x: b.x + b.w / 2, y: b.y - 10, couleur: C.encreDouce, vie: 700 });
    this.bNourrir = new Bouton({ icone: 'action_nourrir', action: () => this.ouvrirMenu(), surRefus: refus });
    this.bBrosser = new Bouton({ icone: 'action_brosser', action: () => this.basculerBrosse(), surRefus: refus });
    this.bJouer = new Bouton({
      icone: 'action_jouer',
      action: () => this.lancerLaser(),
      surRefus: (b) => {
        refus(b);
        // trop fatigué pour jouer : il le fait savoir
        if (humeur(this.etat) === 'fatigue') this.montrerBulle('bulle_fatigue');
      },
    });
    this.bLumiere = new Bouton({ icone: 'action_lumiere', action: () => this.basculerLumiere(), surRefus: refus });
    this.barre = new GroupeBoutons([this.bNourrir, this.bBrosser, this.bJouer, this.bLumiere]);

    // Roue des réglages (en haut à droite) et son panneau
    this.bReglages = new Bouton({ icone: 'reglages', discret: true, action: () => { this.reglagesOuverts = true; this.menu = false; } });
    this.bCoffre = new Bouton({ icone: 'coffre', discret: true, action: () => this.ouvrirCoffre() });
    this.bAlbum = new Bouton({ icone: 'album', discret: true, action: () => this.ouvrirAlbum() });
    this.hud = new GroupeBoutons([this.bAlbum, this.bCoffre, this.bReglages]);
    this.bSon = new Bouton({
      texte: '',
      action: () => {
        this.etat.reglages.son = !this.etat.reglages.son;
        if (!this.etat.reglages.son) audio.silence();
        else audio.jouer('tap');
        this.jeu.sauvegarder();
      },
    });
    this.bFermerReglages = new Bouton({ texte: 'Fermer', action: () => { this.reglagesOuverts = false; } });
    // Sauvegarde en code texte : pour passer de Safari à l'appli, ou changer de téléphone
    this.bExporter = new Bouton({ texte: 'Exporter', discret: true, action: () => this.exporterSauvegarde() });
    this.bImporter = new Bouton({ texte: 'Importer', discret: true, action: () => this.importerSauvegarde() });
    this.panneauReglages = new GroupeBoutons([this.bSon, this.bExporter, this.bImporter, this.bFermerReglages]);

    // Menu des repas
    const repas = (type, icone) => new Bouton({ icone, action: () => this.donner(type) });
    this.bCroquettes = repas('croquettes', 'repas_croquettes');
    this.bPatee = repas('patee', 'repas_patee');
    this.bFriandise = repas('friandise', 'repas_friandise');
    this.bFriandise.surRefus = (b) => this.particules.ajouter({ car: 'demain !', x: b.x + b.w / 2, y: b.y - 12, couleur: C.encre, vie: 1200, vy: -0.01 });
    this.bFermer = new Bouton({ texte: 'x', action: () => { this.menu = false; } });
    this.menuBoutons = new GroupeBoutons([this.bCroquettes, this.bPatee, this.bFriandise, this.bFermer]);
  }

  redimensionne() {
    const { H, L } = this.ecran;
    const r = reperes(this.ecran);
    this.solY = r.sol;
    this.centreX = L / 2;
    this.gamelleX = 10;
    this.litiere = { x: 104, y: this.solY - 15 };

    // Barre d'actions : 4 cases de 30 px. Le menu des repas prend les mêmes cases.
    this.barreY = H - 30;
    const cases = (liste) => liste.forEach((b, i) => b.placer(3 + i * 36, this.barreY, 30, 26));
    cases([this.bNourrir, this.bBrosser, this.bJouer, this.bLumiere]);
    cases([this.bCroquettes, this.bPatee, this.bFriandise, this.bFermer]);

    // Réglages : la roue sous la dernière jauge, le panneau au milieu
    const z = this.ecran.hautZone;
    this.bReglages.placer(L - 18, 14, 16, 16);
    this.bCoffre.placer(L - 36, 14, 16, 16);
    this.bAlbum.placer(L - 54, 14, 16, 16);
    if (this.panneau && this.panneau.redimensionne) this.panneau.redimensionne();
    this.reglagesY = z + 70;
    this.bSon.placer(22, this.reglagesY + 24, 100, 20);
    this.bExporter.placer(22, this.reglagesY + 60, 48, 18);
    this.bImporter.placer(74, this.reglagesY + 60, 48, 18);
    this.bFermerReglages.placer(22, this.reglagesY + 86, 100, 20);

    this.calque.width = L;
    this.calque.height = H;
  }

  // ------------------------------------------------------------------
  // Actions
  // ------------------------------------------------------------------

  friandisesRestantes() {
    const jour = cleJour(horloge.date());
    if (this.etat.friandises.jour !== jour) this.etat.friandises = { jour, n: 0 };
    return CONFIG.repas.friandise.parJour - this.etat.friandises.n;
  }

  ouvrirMenu() {
    this.menu = !this.menu;
    this.brosse = false;
    this.bFriandise.actif = this.friandisesRestantes() > 0;
  }

  donner(type) {
    this.menu = false;
    if (type === 'friandise') this.etat.friandises.n += 1;
    this.repasEnCours = type;
    this.chat.allerA(this.gamelleX + 24, () => {
      this.chat.miroir = true; // face à la gamelle
      this.chat.faire('manger', {
        duree: CONFIG.repas.duree,
        interruptible: false,
        apres: () => this.finRepas(type),
      });
      this.prendreSouvenir(type === 'friandise' ? 'premiere_friandise' : 'premier_repas', 1200);
    });
  }

  finRepas(type) {
    const r = CONFIG.repas[type];
    ajouter(this.etat, 'faim', r.faim);
    ajouter(this.etat, 'bonheur', r.bonheur);
    this.etat.stats.repas += 1;
    this.repasEnCours = false;
    this.particules.gerbe(type === 'friandise' ? 6 : 3, { car: '♥', x: this.chat.x, y: this.solY - 34, couleur: C.accent, vie: 900 });
    this.jeu.sauvegarder();
  }

  basculerBrosse() {
    this.brosse = !this.brosse;
    this.brosseInactif = 0;
    this.menu = false;
  }

  basculerLumiere() {
    audio.jouer('clic');
    this.etat.lumiere = !this.etat.lumiere;
    if (!this.etat.lumiere) this.prendreSouvenir('premiere_nuit', 3500);
    this.menu = false;
    this.brosse = false;
    this.jeu.sauvegarder();
  }

  nettoyerLitiere() {
    if (this.etat.tas <= 0) return;
    this.etat.tas -= 1;
    ajouter(this.etat, 'proprete', CONFIG.litiere.gainNettoyage);
    this.etat.stats.nettoyages += 1;
    audio.jouer('propre');
    this.particules.gerbe(4, { car: '*', x: this.litiere.x + 16, y: this.litiere.y - 8, couleur: C.jaune, vie: 500 });
    this.jeu.sauvegarder();
  }

  lancerLaser() {
    this.menu = false;
    this.brosse = false;
    audio.silence();
    this.jeu.changerScene(new SceneLaser({ chatX: this.chat.x }));
  }

  ouvrirCoffre() {
    this.menu = false;
    this.brosse = false;
    this.panneau = new PanneauCoffre(this);
    // perché, il serait caché par le coffre : il redescend pour essayer ses affaires
    if (this.chat.hauteur !== 0 && !this.chat.saut) this.chat.descendre();
  }

  ouvrirAlbum() {
    this.menu = false;
    this.brosse = false;
    audio.silence();
    this.jeu.changerScene(new SceneAlbum({ chatX: this.chat.x }));
  }

  // ---------------- Accessoires, jouets, déco ----------------

  /** Met (ou enlève) un accessoire. Renvoie true s'il le porte maintenant. */
  porter(id, forcer = false) {
    const o = CONFIG.objets[id];
    const porte = this.etat.porte;
    porte[o.place] = porte[o.place] === id && !forcer ? null : id;
    this.majAccessoires();
    const met = porte[o.place] === id;
    if (met) {
      this.particules.gerbe(5, { car: '*', x: this.chat.x, y: this.solY + this.chat.elevation - 30, couleur: C.jaune, vie: 600 });
      this.prendreSouvenir('porte_' + id, 700);
    }
    this.jeu.sauvegarder();
    return met;
  }

  majAccessoires() {
    this.chat.accessoires = Object.entries(this.etat.porte)
      .filter(([, id]) => id && CONFIG.objets[id])
      .map(([place, id]) => ({ place, visuel: visuelObjet(id, 'accessoire') }));
  }

  /** Change le jouet posé par terre. */
  choisirJouet(id) {
    if (this.etat.jouet === id) return;
    this.etat.jouet = id;
    this.etat.pelote.deroulee = false;
    this.peloteV = 0;
    this.particules.gerbe(4, { car: '*', x: this.etat.pelote.x, y: this.solY - 10, couleur: C.jaune, vie: 500 });
    this.jeu.sauvegarder();
  }

  jouetCourant() {
    return CONFIG.objets[this.etat.jouet] || CONFIG.objets.pelote;
  }

  /** Déco débloquée, avec sa position à l'écran. */
  decos() {
    const haut = this.ecran.hautZone - MARGE_PIECE; // haut de l'image de la pièce
    return objetsDeType('deco')
      .filter((o) => estDebloque(this.etat, o.id))
      .map((o) => ({ ...o, ex: o.x, ey: haut + o.y }));
  }

  /** Indique au chat où sont le coussin et l'arbre (s'il les a). */
  majLieux() {
    const co = CONFIG.objets.coussin;
    const ar = CONFIG.objets.arbre;
    this.chat.lieux.coussin = estDebloque(this.etat, 'coussin') ? co.x + co.l / 2 : null;
    this.chat.lieux.arbre = estDebloque(this.etat, 'arbre')
      ? { x: ar.x + ar.l / 2, hauteur: ar.y + ar.perchoir - SOL_PIECE }
      : null;
  }

  // ---------------- Souvenirs (album) ----------------

  /**
   * Programme une photo-souvenir (une seule fois par id), dans delai ms.
   * lettre : { cle, annee } si on pourra relire une lettre depuis l'album.
   */
  prendreSouvenir(id, delai = 800, lettre = null) {
    if (aSouvenir(this.etat, id) || this.souvenirsEnAttente.some((s) => s.id === id)) return;
    this.souvenirsEnAttente.push({ id, delai, lettre });
  }

  majSouvenirs(dt) {
    if (!this.souvenirsEnAttente.length) return;
    for (const s of this.souvenirsEnAttente) s.delai -= dt;
    const pret = this.souvenirsEnAttente.find((s) => s.delai <= 0);
    if (!pret) return;
    // On attend que rien ne cache la pièce (panneau, tuto…)
    if (this.bloque || this.panneau || this.reglagesOuverts) { pret.delai = 500; return; }
    this.souvenirsEnAttente = this.souvenirsEnAttente.filter((s) => s !== pret);
    if (ajouterSouvenir(this.etat, pret.id, this.capturer(), horloge.date(), pret.lettre)) {
      this.flash = 220;
      audio.jouer('clic');
      this.particules.ajouter({ car: 'souvenir !', x: this.centreX, y: 36, couleur: C.accentSombre, vie: 1600, vy: 0 });
      this.jeu.sauvegarder();
    }
  }

  /**
   * « Photo » de la scène (sans l'interface), cadrée sur le chat : 112 × 84.
   * Renvoie une image PNG sous forme de texte (data URL), rangée dans la sauvegarde.
   */
  capturer() {
    const { L, H } = this.ecran;
    const cv = this.photo;
    cv.width = L;
    cv.height = H;
    const ctx = cv.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    this.dessinerScene(ctx);
    const w = 112, h = 84;
    const x = Math.max(0, Math.min(L - w, Math.round(this.chat.x - w / 2)));
    const y = Math.max(0, Math.min(H - h, Math.round(this.solY + this.chat.elevation - 62)));
    const crop = document.createElement('canvas');
    crop.width = w;
    crop.height = h;
    crop.getContext('2d').drawImage(cv, x, y, w, h, 0, 0, w, h);
    return crop.toDataURL('image/png');
  }

  // ---------------- Fêtes (jalon 5) ----------------

  /** Le moment de fête « cle » a-t-il déjà été vécu (ou est-il dans la file) ? */
  dejaFete(cle) {
    return this.etat.fetes.includes(cle) || this.enCours.has(cle);
  }

  marquerFete(cle) {
    if (!this.etat.fetes.includes(cle)) this.etat.fetes.push(cle);
    this.jeu.sauvegarder();
  }

  /** Une lettre de Kilian à ouvrir dès que possible (puis apres()). */
  montrerLettre(cle, vars, apres) {
    this.aMontrer.push(() => new PanneauLettre(this.ecran, lettre(cle, vars), { apres }));
  }

  /**
   * Un objet offert, présenté dès que possible. Il n'est débloqué qu'au moment où
   * son panneau s'ouvre : si l'appli se ferme avant, le cadeau sera offert la fois suivante.
   */
  offrir(id, titre) {
    const cle = 'cadeau_' + id;
    if (this.enCours.has(cle)) return;
    this.enCours.add(cle);
    this.aMontrer.push(() => {
      if (!estDebloque(this.etat, id)) this.etat.debloques.push(id);
      this.jeu.sauvegarder();
      return new PanneauCadeau(id, this, { titre });
    });
  }

  /**
   * Regarde les fêtes du jour : effets (neige, confettis), paquet sous le sapin,
   * cadeau et lettre de la première visite. Appelé à l'entrée et toutes les 5 s.
   */
  verifierFetes() {
    if (!this.etat.tutoFait) return; // pas pendant l'arrivée du chat
    const date = horloge.date();
    const actifs = evenementsActifs(date);
    const avecNeige = actifs.find((e) => e.neige);
    this.neige = avecNeige ? (this.neige || new Neige(avecNeige.neige)) : null;
    this.confettis = actifs.some((e) => e.confettis) ? (this.confettis || new Confettis()) : null;

    let paquet = null;
    for (const e of actifs) {
      const an = saison(e.id, date);
      const annee = anneeAffichee(e.id, date);
      const vars = { nom: this.etat.chat.nom, annee };

      // Paquet à ouvrir (Noël) : il contient l'objet et la lettre
      const clePaquet = `paquet_${e.id}_${an}`;
      if (e.paquet && paquetArrive(e.id, date) && !this.dejaFete(clePaquet)) {
        paquet = { ...e.paquet, evenement: e.id, cle: clePaquet, annee, vars };
      }

      // Cadeau offert à la première visite (Nouvel An : le chapeau), après la lettre
      const cleLettre = `lettre_${e.id}_${an}`;
      if (e.lettre && !e.paquet && !this.dejaFete(cleLettre)) {
        this.enCours.add(cleLettre);
        this.montrerLettre(e.lettre, vars, () => {
          this.marquerFete(cleLettre);
          this.prendreSouvenir(`${e.id}_${annee}`, 600, { cle: e.lettre, annee });
        });
      }
      if (e.cadeau && !estDebloque(this.etat, e.cadeau)) this.offrir(e.cadeau, 'Cadeau !');
    }
    // (pendant l'ouverture, le paquet reste à l'écran)
    if (!this.ouverture) this.paquet = paquet;
  }

  /** Le doigt touche-t-il le paquet ? */
  touchePaquet(p) {
    const pq = this.paquet;
    if (!pq) return false;
    const y = this.ecran.hautZone - MARGE_PIECE + pq.y;
    return p.x >= pq.x - 3 && p.x < pq.x + 19 && p.y >= y - 3 && p.y < y + 19;
  }

  /** On ouvre le paquet : il tremble, puis l'objet, puis la lettre, puis la photo. */
  ouvrirPaquet() {
    if (this.ouverture) return;
    this.menu = false;
    this.brosse = false;
    this.ouverture = { t: 0 };
    this.enCours.add(this.paquet.cle);
    audio.jouer('pelote');
  }

  majPaquet(dt) {
    const pq = this.paquet;
    if (!pq) return;
    const y = this.ecran.hautZone - MARGE_PIECE + pq.y;
    if (!this.ouverture) {
      // de temps en temps, une étincelle pour attirer l'œil
      this.minuteurPaquet -= dt;
      if (this.minuteurPaquet <= 0) {
        this.minuteurPaquet = hasard(1500, 3000);
        this.particules.ajouter({ car: '*', x: pq.x + hasard(2, 14), y: y - 6, couleur: C.jaune, vie: 700, vy: -0.01 });
      }
      return;
    }
    this.ouverture.t += dt;
    if (this.ouverture.t < 700) return;
    // Ouvert !
    this.ouverture = null;
    this.paquet = null;
    this.particules.gerbe(8, { car: '*', x: pq.x + 8, y: y - 4, couleur: C.jaune, vie: 800 });
    const titre = lettre(pq.lettre, pq.vars).titre || 'Cadeau !';
    if (pq.objet && !estDebloque(this.etat, pq.objet)) this.offrir(pq.objet, titre);
    else audio.jouer('jingle');
    this.montrerLettre(pq.lettre, pq.vars, () => {
      this.marquerFete(pq.cle);
      this.prendreSouvenir(`${pq.evenement}_${pq.annee}`, 600, { cle: pq.lettre, annee: pq.annee });
    });
    this.jeu.sauvegarder();
  }

  // ---------------- Secrets (jalon 5) ----------------

  /** Secrets qui dépendent de l'état : 50 caresses, minuit. */
  verifierSecrets() {
    if (!this.etat.tutoFait) return;
    const cs = CONFIG.secrets;
    if (this.etat.stats.caresses >= cs.caresses) this.reveler('caresses_50');
    const d = horloge.date();
    if (d.getHours() === 0 && d.getMinutes() < cs.minuit.minutes) this.reveler('minuit');
  }

  /** Un secret trouvé : sa lettre, puis une photo pour l'album. Une seule fois. */
  reveler(id) {
    const cle = 'secret_' + id;
    if (this.etat.secrets.includes(id) || this.enCours.has(cle)) return;
    this.enCours.add(cle);
    const vars = { nom: this.etat.chat.nom, annee: horloge.date().getFullYear() };
    this.aMontrer.push(() => {
      audio.jouer('jingle');
      return new PanneauLettre(this.ecran, lettre('secrets.' + id, vars), {
        apres: () => {
          if (!this.etat.secrets.includes(id)) this.etat.secrets.push(id);
          this.prendreSouvenir(cle, 500, { cle: 'secrets.' + id });
          this.jeu.sauvegarder();
        },
      });
    });
  }

  /** Secret du tableau : plusieurs taps rapprochés dessus. Renvoie true si le tap était sur lui. */
  tapDecor(p) {
    const d = CONFIG.secrets.decor;
    const haut = this.ecran.hautZone - MARGE_PIECE;
    if (p.x < d.x || p.x >= d.x + d.l || p.y < haut + d.y || p.y >= haut + d.y + d.h) return false;
    const t = performance.now();
    this.tapsDecor = t - this.dernierTapDecor < d.delai ? this.tapsDecor + 1 : 1;
    this.dernierTapDecor = t;
    // un petit signe qu'il se passe quelque chose…
    audio.jouer('tap');
    this.particules.ajouter({ car: this.tapsDecor >= d.taps - 2 ? '?' : '·', x: p.x, y: p.y - 10, couleur: C.encreDouce, vie: 500, vy: -0.02 });
    if (this.tapsDecor >= d.taps) {
      this.tapsDecor = 0;
      this.reveler('objet_decor');
    }
    return true;
  }

  // ---------------- Pelote ----------------

  /** x de la pelote si le chat peut aller jouer avec (posée, pas déroulée), sinon null. */
  peloteDispo() {
    const pl = this.etat.pelote;
    return !pl.deroulee && this.peloteV === 0 ? pl.x : null;
  }

  /** La pelote part en roulant. parLeChat = c'est lui qui l'a tapée. */
  lancerPelote(sens, parLeChat) {
    const j = this.jouetCourant();
    this.peloteV = sens * j.elan;
    this.peloteDist = 0;
    this.peloteDeroulera = parLeChat && j.desordre && Math.random() < CP.chanceDeroulee;
    // Si c'est toi qui la lances, il a souvent envie de courir après
    this.peloteChasse = !parLeChat && humeur(this.etat) === 'content' && Math.random() < CP.chanceChasse;
    if (parLeChat) this.etat.stats.pelotes += 1;
    audio.jouer('pelote');
  }

  majPelote(dt) {
    if (!this.peloteV) return;
    const pl = this.etat.pelote;
    pl.x += this.peloteV * dt;
    this.peloteDist += Math.abs(this.peloteV * dt);
    // petits rebonds sur les bords
    if (pl.x < CP.min || pl.x > CP.max) {
      pl.x = Math.max(CP.min, Math.min(CP.max, pl.x));
      this.peloteV = -this.peloteV * 0.4;
      audio.jouer('pelote');
    }
    const v = Math.abs(this.peloteV) - this.jouetCourant().freinage * dt;
    if (v > 0) {
      this.peloteV = Math.sign(this.peloteV) * v;
      return;
    }
    // Arrêt
    this.peloteV = 0;
    pl.x = Math.round(pl.x);
    if (this.peloteDeroulera) {
      pl.deroulee = true;
      this.prendreSouvenir('premiere_betise', 300);
    }
    if (this.peloteChasse && this.chat.mode === 'libre') this.chat.allerJouerPelote();
    this.jeu.sauvegarder();
  }

  /** Le doigt touche-t-il la pelote ? (zone généreuse, au ras du sol) */
  touchePelote(p) {
    const pl = this.etat.pelote;
    return Math.abs(p.x - pl.x) <= 10 && p.y >= this.solY - 14 && p.y <= this.solY + 6;
  }

  tapPelote(p) {
    const pl = this.etat.pelote;
    if (this.peloteV) return;
    if (pl.deroulee) {
      // on la rembobine
      pl.deroulee = false;
      audio.jouer('propre');
      this.particules.gerbe(4, { car: '*', x: pl.x, y: this.solY - 10, couleur: C.jaune, vie: 500 });
      this.jeu.sauvegarder();
    } else {
      this.lancerPelote(p.x < pl.x ? 1 : -1, false);
    }
  }

  // ---------------- Bulles de pensée ----------------

  montrerBulle(icone) {
    this.bulle = { icone, reste: CB.duree };
  }

  majBulles(dt) {
    if (this.bulle) {
      this.bulle.reste -= dt;
      if (this.bulle.reste <= 0) this.bulle = null;
      return;
    }
    const h = humeur(this.etat);
    const besoin = BULLE_BESOIN[h];
    // Un nouveau besoin apparaît → bulle presque tout de suite
    if (besoin && h !== this.humeurBulle) this.prochaineBulle = Math.min(this.prochaineBulle, 800);
    this.humeurBulle = h;

    this.prochaineBulle -= dt;
    if (this.prochaineBulle > 0) return;
    // Pas de bulle s'il dort, mange, se fait caresser…
    if (h === 'dort' || this.chat.mode === 'caresse' || this.chat.mode === 'occupe') {
      this.prochaineBulle = 2000;
      return;
    }
    let icone = besoin;
    if (!icone) {
      const j = this.etat.jauges;
      if (j.bonheur >= 80) icone = 'bulle_coeur';
      else if (j.energie >= 50 && Math.random() < 0.6) icone = 'bulle_jouer';
    }
    this.prochaineBulle = hasard(...(besoin ? CB.pause : CB.pauseContent));
    if (!icone) return;
    this.montrerBulle(icone);
    if (h === 'affame' || h === 'triste') audio.jouer('miaou', { ecart: 4000 });
  }

  /** Après une longue absence : il fait la fête (s'il ne dort pas). */
  verifierRetour(retour) {
    if (!retour.horsLigne || retour.heures < CONFIG.chat.retourJoieHeures) return;
    if (dort(this.etat) || this.chat.occupe) return;
    audio.jouer('miaou');
    this.chat.faire('bondir', { interruptible: false });
    this.particules.gerbe(6, { car: '♥', x: this.chat.x, y: this.solY - 34, couleur: C.accent, vie: 1100 });
  }

  /** Un « coup » de caresse ou de brosse (tous les 8 px parcourus sur le chat). */
  coupDeCaresse(p) {
    const endormi = dort(this.etat);
    // Une caresse arrête une promenade
    if (this.chat.mode === 'marche' && !this.chat.apres) this.chat.liberer();
    if (!this.chat.caresser()) return;

    if (this.brosse) {
      ajouter(this.etat, 'proprete', CONFIG.caresses.brosse);
      this.brosseInactif = 0;
      this.caresse.brosse = true;
      this.particules.ajouter({ car: '*', x: p.x, y: p.y - 6, couleur: C.papier, vie: 500, vx: hasard(-0.03, 0.03), vy: 0.02 });
      return;
    }

    const zone = this.chat.zone(p, this.solY);
    ajouter(this.etat, 'bonheur', CONFIG.caresses.gain[zone] * (endormi ? 0.5 : 1));
    this.particules.ajouter({ car: '♥', x: p.x, y: p.y - 10, couleur: C.accent, vie: 900, vx: hasard(-0.01, 0.01) });

    // Le ventre, c'est risqué…
    if (zone === 'ventre' && !endormi) {
      this.caresse.ventre += 1;
      if (this.caresse.ventre >= this.caresse.seuilGriffe) {
        this.caresse.griffe = true;
        this.chat.miroir = p.x < this.chat.x;
        this.chat.faire('griffe', { interruptible: false });
        audio.jouer('griffe');
        this.prendreSouvenir('premiere_griffe', 150);
        this.etat.stats.griffes += 1;
        this.particules.ajouter({ car: '!', x: this.chat.x, y: this.solY - 40, couleur: C.accentSombre, vie: 700, vy: -0.02 });
      }
    }
  }

  // ------------------------------------------------------------------
  // Boucle
  // ------------------------------------------------------------------

  maj(dt) {
    // Les jauges évoluent avec le temps (accéléré en debug)
    const retour = avancer(this.etat, horloge.maintenant());
    if (retour.horsLigne && !this.intro && this.tuto === undefined) this.verifierRetour(retour);

    if (this.intro) this.majIntro(dt);
    else this.chat.maj(dt, humeur(this.etat));

    // État des boutons
    const endormi = dort(this.etat);
    this.bNourrir.actif = !endormi && !this.repasEnCours;
    this.bBrosser.actif = !endormi;
    this.bBrosser.allume = this.brosse;
    this.bJouer.actif = !endormi && !this.repasEnCours && humeur(this.etat) !== 'fatigue';
    this.bLumiere.actif = !this.repasEnCours;
    this.bSon.texte = this.etat.reglages.son ? 'Son : oui' : 'Son : non';
    if (endormi) { this.menu = false; this.brosse = false; }

    // Sons qui dépendent de ce que fait le chat
    const animId = this.chat.anim.id;
    audio.boucle('ronron', this.chat.mode === 'caresse' && animId === 'ronron');
    if (animId === 'manger' && !this.intro) {
      this.minuteurCroque -= dt;
      if (this.minuteurCroque <= 0) { this.minuteurCroque = 450; audio.jouer('croque'); }
    } else {
      this.minuteurCroque = 0;
    }

    this.majPelote(dt);
    if (!this.bloque) this.majBulles(dt);

    // Progression : un panneau fermé → le suivant ; nouveaux cadeaux ?
    if (this.panneau && this.panneau.ferme) {
      const p = this.panneau;
      this.panneau = null;
      if (p instanceof PanneauCadeau && p.objet.type === 'deco') this.prendreSouvenir('deco_' + p.id, 500);
      if (p.apres) p.apres();
    }
    this.verifDeblocage -= dt;
    if (this.verifDeblocage <= 0) {
      this.verifDeblocage = 5000; // (le jour peut changer appli ouverte, ou en debug)
      const nouveaux = verifierDeblocages(this.etat, horloge.date());
      if (nouveaux.length) { this.cadeaux.push(...nouveaux); this.jeu.sauvegarder(); }
      souvenirsDuJour(this.etat, horloge.date()).forEach((id) => this.prendreSouvenir(id, 1500));
      this.verifierFetes();
      this.verifierSecrets();
    }
    const libre = !this.panneau && !this.bloque && !this.reglagesOuverts && !this.chat.saut && !this.ouverture;
    if (libre && this.cadeaux.length) {
      this.menu = false;
      this.brosse = false;
      this.panneau = new PanneauCadeau(this.cadeaux.shift(), this);
      this.majLieux(); // une déco (coussin, arbre) peut changer ses habitudes
    } else if (libre && this.aMontrer.length) {
      // lettres, cadeaux de fête, secrets : l'un après l'autre
      this.menu = false;
      this.brosse = false;
      if (this.chat.hauteur !== 0) this.chat.descendre();
      this.panneau = this.aMontrer.shift()();
    }
    this.majPaquet(dt);
    if (this.neige) this.neige.maj(dt);
    if (this.confettis) this.confettis.maj(dt, this.ecran.L, this.ecran.H);
    this.majSouvenirs(dt);
    if (this.flash > 0) this.flash -= dt;

    // Le mode brosse se coupe tout seul après 6 s sans brosser
    if (this.brosse) {
      this.brosseInactif += dt;
      if (this.brosseInactif > 6000) this.brosse = false;
    }

    // Des « z » quand il dort
    if (endormi && !this.intro) {
      this.minuteurZ -= dt;
      if (this.minuteurZ <= 0) {
        this.minuteurZ = 1400;
        this.particules.ajouter({ car: 'z', x: this.chat.x + (this.chat.miroir ? -6 : 6), y: this.solY + this.chat.elevation - 24, couleur: C.papier, vie: 1600, vx: 0.008, vy: -0.015 });
      }
    }

    this.particules.maj(dt);
  }

  /** Arrivée : le carton tremble, s'ouvre, le chat sort et saute dehors. */
  majIntro(dt) {
    const it = this.intro;
    const avant = it.t;
    it.t += dt;
    const passe = (ms) => avant < ms && it.t >= ms;
    const a = this.chat.anim;

    if (passe(1500)) { a.jouer('surpris', { forcer: true }); audio.jouer('miaou'); }
    if (it.t >= 1500 && it.t < 1900) it.dy = Math.round(18 * (1 - (it.t - 1500) / 400));
    if (passe(1900)) it.dy = 0;
    if (passe(2600)) { this.chat.miroir = true; a.jouer('bondir', { forcer: true }); }
    if (it.t >= 2600 && it.t < 3140) {
      const u = (it.t - 2600) / 540;
      this.chat.x = this.centreX - 26 * u; // il saute vers la gauche
      it.dy = -Math.round(10 * Math.sin(Math.PI * u));
    }
    if (passe(3140)) { this.chat.x = this.centreX - 26; this.chat.miroir = false; it.dy = 0; a.jouer('idle_assis'); }
    if (passe(3300)) {
      it.cartonVisible = false;
      this.particules.gerbe(6, { car: "*", x: this.centreX, y: this.solY - 20, couleur: C.papierSombre, vie: 500 });
    }
    if (it.t >= 3800) {
      this.intro = null;
      this.tuto = 0;
    }
    a.maj(dt);
  }

  /** La pièce, les objets, le chat et les particules (sans l'interface) : sert aussi aux photos. */
  dessinerScene(ctx) {
    const nuit = !this.etat.lumiere;
    dessinerPiece(ctx, this.ecran, nuit);
    if (this.neige) this.neige.dessiner(ctx, this.ecran.hautZone - MARGE_PIECE, nuit);

    // Objets et chat sur un calque, pour pouvoir les assombrir la nuit
    // (sans toucher aux couleurs du décor de nuit dessiné par Kilian)
    const c = this.calque.getContext('2d');
    c.clearRect(0, 0, this.calque.width, this.calque.height);
    this.dessinerObjets(c);
    this.dessinerChat(c);
    if (nuit) {
      c.globalCompositeOperation = 'source-atop';
      c.fillStyle = 'rgba(20, 24, 60, 0.45)';
      c.fillRect(0, 0, this.calque.width, this.calque.height);
      c.globalCompositeOperation = 'source-over';
    }
    ctx.drawImage(this.calque, 0, 0);
    this.particules.dessiner(ctx);
    if (this.confettis) this.confettis.dessiner(ctx);
  }

  dessiner(ctx) {
    this.dessinerScene(ctx);
    if (this.bulle && !this.intro && !this.panneau) {
      const t = this.chat.tete(this.solY);
      bullePensee(ctx, this.bulle.icone, t.x, t.y, this.ecran.L);
    }
    this.dessinerHud(ctx);
    if (this.menu) {
      this.menuBoutons.dessiner(ctx);
      const n = this.friandisesRestantes();
      const b = this.bFriandise;
      police.ecrire(ctx, `${n}/${CONFIG.repas.friandise.parJour}`, b.x + b.w / 2, b.y - 11, { couleur: C.encre, align: 'centre' });
    } else {
      this.barre.dessiner(ctx);
    }

    if (this.tuto !== undefined) {
      const texte = TUTO[this.tuto].replaceAll('{nom}', this.etat.chat.nom);
      const dernier = this.tuto === TUTO.length - 1;
      bulleTexte(ctx, texte, this.centreX, this.ecran.hautZone + 28, 136, dernier ? 'ok !' : 'suite >');
    }

    if (this.reglagesOuverts) this.dessinerReglages(ctx);
    if (this.panneau) this.panneau.dessiner(ctx);
    if (this.flash > 0) {
      ctx.fillStyle = `rgba(255, 255, 255, ${(this.flash / 220) * 0.6})`;
      ctx.fillRect(0, 0, this.ecran.L, this.ecran.H);
    }
  }

  /**
   * Exporter : copie la sauvegarde (un long code texte) dans le presse-papiers.
   * Si le téléphone refuse, on l'affiche dans une fenêtre où on peut la copier.
   */
  exporterSauvegarde() {
    this.jeu.sauvegarder();
    const code = sauvegarde.exporter(this.etat);
    const montrer = () => window.prompt('Copie ce code et garde-le (Notes, message…) :', code);
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(code)
        .then(() => window.alert('Code de sauvegarde copié ! Colle-le dans Notes pour le garder, puis Importer dans l\'appli.'))
        .catch(montrer);
    } else {
      montrer();
    }
  }

  /** Importer : colle un code, confirme, remplace la sauvegarde et relance le jeu. */
  importerSauvegarde() {
    const code = window.prompt('Colle ici ton code de sauvegarde :');
    if (!code) return;
    let nouvel;
    try {
      nouvel = sauvegarde.importer(code);
    } catch (e) {
      window.alert(e.message);
      return;
    }
    const nom = nouvel.chat ? nouvel.chat.nom : 'ce chat';
    if (!window.confirm(`Remplacer la partie actuelle par celle de ${nom} ?`)) return;
    this.jeu.bloquerSauvegarde = true; // sinon la sauvegarde auto écraserait l'import
    sauvegarde.sauvegarder(nouvel);
    location.reload();
  }

  dessinerReglages(ctx) {
    // voile sombre derrière le panneau
    ctx.fillStyle = 'rgba(30, 24, 36, 0.45)';
    ctx.fillRect(0, 0, this.ecran.L, this.ecran.H);
    const y = this.reglagesY;
    panneau(ctx, 12, y, 120, 116);
    police.ecrire(ctx, 'Réglages', this.centreX, y + 7, { couleur: C.encre, align: 'centre' });
    police.ecrire(ctx, 'Sauvegarde', this.centreX, y + 48, { couleur: C.encreDouce, align: 'centre' });
    this.panneauReglages.dessiner(ctx);
  }

  dessinerObjets(ctx) {
    // La déco débloquée, à sa place (contre le mur ou sur le parquet, derrière le chat)
    for (const d of this.decos()) dessinerVisuel(ctx, visuelObjet(d.id, 'deco'), d.ex, d.ey);

    // Le paquet de Noël sous le sapin (il tremble quand on l'ouvre)
    if (this.paquet) {
      const o = this.ouverture;
      const tremble = o ? (Math.floor(o.t / 60) % 2 ? 1 : -1) : 0;
      const saute = o && o.t > 450 ? -2 : 0;
      dessinerVisuel(ctx, 'cadeau_noel', this.paquet.x + tremble, this.ecran.hautZone - MARGE_PIECE + this.paquet.y + saute);
    }

    dessinerVisuel(ctx, 'gamelle', this.gamelleX, this.solY - 15, this.repasEnCours ? 1 : 0);
    const { x, y } = this.litiere;
    dessinerVisuel(ctx, 'litiere', x, y);
    for (let i = 0; i < this.etat.tas; i++) dessinerVisuel(ctx, 'tas', x + 3 + i * 9, y);

    if (this.intro && this.intro.cartonVisible) {
      const it = this.intro;
      const ouvert = it.t >= 1500;
      const tremble = !ouvert && it.t > 500 ? (Math.floor(it.t / 80) % 2 ? 1 : -1) : 0;
      // le carton est dessiné APRÈS le chat (voir dessinerChat), ici rien
      this.carton = { x: this.centreX - 16 + tremble, frame: ouvert ? 1 : 0 };
    }
  }

  dessinerChat(ctx) {
    const it = this.intro;
    if (it) {
      if (it.t >= 1500) this.chat.anim.dessiner(ctx, this.chat.x, this.solY + it.dy, this.chat.miroir);
      if (it.cartonVisible) dessinerVisuel(ctx, 'carton', this.carton.x, this.solY - 31, this.carton.frame);
      return;
    }
    this.chat.dessiner(ctx, this.solY);

    // Le jouet, devant le chat (à ses pieds) : 0 posé · 1-2 roule · 3 dérangé
    const pl = this.etat.pelote;
    const frame = pl.deroulee ? 3 : this.peloteV ? 1 + (Math.floor(this.peloteDist / 4) % 2) : 0;
    dessinerVisuel(ctx, visuelObjet(this.etat.jouet, 'jouet'), pl.x - 8, this.solY - 14, frame);
  }

  dessinerHud(ctx) {
    JAUGES.forEach(([nom, icone], i) => jauge(ctx, icone, this.etat.jauges[nom], 3 + i * 36, 3, 20));
    if (!this.bloque) this.hud.dessiner(ctx);
    // Jours ensemble
    police.ecrire(ctx, `jour ${joursEnsemble(this.etat, horloge.date())}`, 3, 16, { couleur: C.encreDouce });
    if (this.jeu.debug) {
      police.ecrire(ctx, `${humeur(this.etat)} · tas ${this.etat.tas}`, 3, 27, { couleur: C.encreDouce });
    }
  }

  // ------------------------------------------------------------------
  // Tactile
  // ------------------------------------------------------------------

  get bloque() {
    return !!this.intro || this.tuto !== undefined;
  }

  surAppui(p) {
    if (this.bloque) return;
    if (this.panneau) { this.panneau.surAppui(p); return; }
    if (this.reglagesOuverts) { this.panneauReglages.surAppui(p); return; }
    if (this.menu) { this.menuBoutons.surAppui(p); return; }
    this.barre.surAppui(p);
    this.hud.surAppui(p);
    if (this.chat.contient(p, this.solY) && p.y < this.barreY) {
      const [a, b] = CONFIG.caresses.griffeApres;
      this.caresse = { dernier: p, dist: 0, acc: 0, ventre: 0, seuilGriffe: Math.round(hasard(a, b)), griffe: false, brosse: false };
    } else if (p.y < this.barreY) {
      // Parfois (une fois sur deux), il suit le doigt du regard
      this.suitDoigt = Math.random() < 0.5;
      if (this.suitDoigt) this.chat.regarder(p.x);
    }
  }

  surGlisse(p) {
    this.barre.relacher();
    this.menuBoutons.relacher();
    this.panneauReglages.relacher();
    this.hud.relacher();
    if (this.panneau) this.panneau.relacher();
    if (this.suitDoigt && !this.caresse) this.chat.regarder(p.x);
    const cr = this.caresse;
    if (!cr || cr.griffe) return;
    const d = Math.hypot(p.x - cr.dernier.x, p.y - cr.dernier.y);
    cr.dernier = p;
    if (!this.chat.contient(p, this.solY)) return; // le doigt a quitté le chat
    cr.dist += d;
    cr.acc += d;
    while (cr.acc >= CONFIG.caresses.pxParGain && !cr.griffe) {
      cr.acc -= CONFIG.caresses.pxParGain;
      this.coupDeCaresse(p);
    }
  }

  surRelache() {
    this.barre.relacher();
    this.menuBoutons.relacher();
    this.panneauReglages.relacher();
    this.hud.relacher();
    if (this.panneau) this.panneau.relacher();
    this.suitDoigt = false;
    const cr = this.caresse;
    if (cr && cr.dist > 16) {
      if (cr.brosse) this.etat.stats.brossages += 1;
      else this.etat.stats.caresses += 1;
      this.prendreSouvenir(cr.brosse ? 'premier_brossage' : 'premier_calin', 0);
      this.verifierSecrets(); // 50 caresses ?
      this.jeu.sauvegarder();
    }
    this.caresse = null;
  }

  surTap(p) {
    if (this.intro) return;
    if (this.tuto !== undefined) {
      this.tuto += 1;
      if (this.tuto >= TUTO.length) {
        this.tuto = undefined;
        this.etat.tutoFait = true;
        this.prendreSouvenir('adoption', 600);
        this.jeu.sauvegarder();
      }
      return;
    }
    if (this.panneau) { this.panneau.surTap(p); return; }
    if (this.reglagesOuverts) {
      if (!this.panneauReglages.surTap(p)) this.reglagesOuverts = false; // tap à côté = fermer
      return;
    }
    if (this.menu) {
      if (!this.menuBoutons.surTap(p)) this.menu = false;
      return;
    }
    if (this.barre.surTap(p)) return;
    if (this.hud.surTap(p)) return;

    // Paquet sous le sapin (avant la pelote : il peut être juste derrière)
    if (this.touchePaquet(p)) {
      this.ouvrirPaquet();
      return;
    }

    // Pelote (avant le chat : elle est à ses pieds)
    if (this.touchePelote(p)) {
      this.tapPelote(p);
      return;
    }

    // Litière (zone de tap généreuse)
    const { x, y } = this.litiere;
    if (p.x >= x - 4 && p.x < x + 38 && p.y >= y - 10 && p.y < y + 20 && this.etat.tas > 0) {
      this.nettoyerLitiere();
      return;
    }

    // Le petit tableau du mur cache un secret
    if (this.tapDecor(p)) return;

    // Petit tap sur le chat : il sursaute (s'il est éveillé et disponible)
    if (this.chat.contient(p, this.solY) && !dort(this.etat) && this.chat.mode === 'libre') {
      this.chat.faire('surpris');
      if (Math.random() < 0.5) audio.jouer('miaou', { ecart: 1500 });
    }
  }

  sortir() {
    audio.silence();
  }
}
