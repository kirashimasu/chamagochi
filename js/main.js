/*
  main.js — point d'entrée : démarrage, boucle de jeu, sauvegarde automatique.

  La boucle tourne à la fréquence de l'écran (requestAnimationFrame) :
    1. avancer l'horloge (accélérée en debug) ;
    2. mettre à jour la scène (maj) ;
    3. dessiner la scène dans le buffer 144×H ;
    4. recopier le buffer agrandi à l'écran.
*/

import { CONFIG } from './config.js';
import { Ecran } from './ecran.js';
import { Entrees } from './entrees.js';
import { horloge } from './horloge.js';
import { police } from './police.js';
import { audio } from './audio.js';
import { chargerContenu } from './contenu.js';
import * as sauvegarde from './state.js';
import { estDebug, estStandalone, estIOS, bloquerGestesNatifs, demanderStockagePersistant } from './plateforme.js';
import { SceneSocle } from './scenes/socle.js';
import { SceneTitre } from './scenes/titre.js';
import { SceneJeu } from './scenes/jeu.js';
import { SceneAccueil } from './scenes/accueil.js';

bloquerGestesNatifs();

const canvas = document.getElementById('jeu');
const ecran = new Ecran(canvas);

/** L'objet « jeu » est partagé avec toutes les scènes. */
const jeu = {
  ecran,
  horloge,
  etat: sauvegarde.charger(),
  scene: null,
  debug: null,
  bloquerSauvegarde: false,

  sauvegarder() {
    if (!this.bloquerSauvegarde) sauvegarde.sauvegarder(this.etat);
  },

  async changerScene(scene) {
    if (this.scene && this.scene.sortir) this.scene.sortir();
    // La scène ne devient active qu'une fois prête (chargements terminés) :
    // sinon la boucle la dessinerait à moitié initialisée.
    this.scene = null;
    await scene.entrer(this);
    this.scene = scene;
  },
};

ecran.surRedimension = () => {
  if (jeu.scene && jeu.scene.redimensionne) jeu.scene.redimensionne(ecran);
};

new Entrees(canvas, ecran, () => jeu.scene, () => audio.debloquer());

// Le son suit le réglage sauvegardé (Réglages → Son)
audio.estActif = () => jeu.etat.reglages.son;
jeu.audio = audio;

// ---------------- Sauvegarde automatique ----------------
// iOS peut tuer l'appli à tout moment en arrière-plan : on sauvegarde dès
// qu'elle est masquée, et régulièrement.
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') jeu.sauvegarder();
});
window.addEventListener('pagehide', () => jeu.sauvegarder());
setInterval(() => {
  jeu.sauvegarder();
  horloge.memoriser();
}, CONFIG.sauvegarde.intervalleAuto);

// ---------------- Boucle ----------------
let avant = performance.now();
function boucle(t) {
  // dt plafonné : après une mise en veille, on ne veut pas un saut énorme
  const dt = Math.min(100, t - avant);
  avant = t;

  horloge.tic();
  const s = jeu.scene;
  if (s) {
    if (s.maj) s.maj(dt);
    if (s.dessiner) s.dessiner(ecran.ctx);
  } else {
    // pendant un chargement : fond uni et petits points
    ecran.ctx.fillStyle = CONFIG.couleurs.bandes;
    ecran.ctx.fillRect(0, 0, ecran.L, ecran.H);
    if (police.planche) {
      const points = '.'.repeat(1 + Math.floor(t / 300) % 3);
      police.ecrire(ecran.ctx, points, ecran.L / 2 - 4, ecran.H / 2 - 5, { couleur: CONFIG.couleurs.papier });
    }
  }
  ecran.presenter();
  if (jeu.debug) jeu.debug.frame(dt);

  requestAnimationFrame(boucle);
}

// ---------------- Démarrage ----------------
async function demarrer() {
  await Promise.all([police.charger(), chargerContenu()]); // police pixel + textes de Kilian

  jeu.etat.stats.ouvertures += 1;
  jeu.sauvegarder();

  if (estStandalone()) demanderStockagePersistant();

  if (estDebug) {
    const { Debug } = await import('./debug.js');
    jeu.debug = new Debug(jeu);
  }

  requestAnimationFrame(boucle);

  // Quelle scène au démarrage ?
  //  ?socle        → écran de test des sprites (pratique pour vérifier tes dessins)
  //  chat adopté   → directement la pièce
  //  sinon         → écran titre (première partie)
  // Et avant tout ça, dans Safari sur iPhone : « Installe-moi ! » (?accueil pour le voir ailleurs)
  const params = new URLSearchParams(location.search);
  let scene;
  if (params.has('socle')) scene = new SceneSocle();
  else if (jeu.etat.chat) scene = new SceneJeu();
  else scene = new SceneTitre();
  if (params.has('accueil') || (estIOS() && !estStandalone() && !estDebug)) scene = new SceneAccueil(scene);
  await jeu.changerScene(scene);
}

demarrer();

// ---------------- Service worker (mode hors ligne) ----------------
// Il n'est autorisé qu'en HTTPS ou sur localhost. Depuis l'iPhone en Wi-Fi
// (http://192.168…) il ne s'active donc pas : c'est normal.
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
  navigator.serviceWorker.register('sw.js').catch((err) => console.warn('[sw]', err));
}

// Accès console pour bidouiller : tapez « jeu » dans la console du navigateur.
window.jeu = jeu;
