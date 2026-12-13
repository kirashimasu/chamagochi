/*
  horloge.js — LA source de l'heure pour tout le jeu.

  Règle : aucun fichier n'appelle Date.now() directement, tout passe par
  horloge.maintenant(). C'est ce qui permet au mode debug :
   - d'accélérer le temps (×60, ×3600) ;
   - de forcer une date (tester Noël en novembre).

  Fonctionnement : heure du jeu = heure réelle + décalage.
  En accéléré, le décalage grandit à chaque frame.
  Hors mode debug, le décalage reste à 0 : c'est l'heure réelle.
*/

import { CONFIG } from './config.js';
import { estDebug } from './plateforme.js';

let decalage = 0;   // ms ajoutées à l'heure réelle
let echelle = 1;    // vitesse du temps
let dernierReel = Date.now();

// En debug, on retrouve les réglages de la session précédente
if (estDebug) {
  try {
    const d = JSON.parse(localStorage.getItem(CONFIG.sauvegarde.cleDebug) || '{}');
    decalage = d.decalage || 0;
    echelle = d.echelle || 1;
  } catch { /* rien */ }
}

function memoriser() {
  if (!estDebug) return;
  try {
    localStorage.setItem(CONFIG.sauvegarde.cleDebug, JSON.stringify({ decalage, echelle }));
  } catch { /* rien */ }
}

export const horloge = {
  /** Heure du jeu, en ms (comme Date.now()). */
  maintenant() {
    return Date.now() + decalage;
  },

  /** Date du jeu (objet Date). */
  date() {
    return new Date(this.maintenant());
  },

  /** À appeler à chaque frame : fait avancer le temps accéléré. */
  tic() {
    const reel = Date.now();
    const dt = reel - dernierReel;
    dernierReel = reel;
    if (echelle !== 1) decalage += dt * (echelle - 1);
  },

  get echelle() { return echelle; },

  /** Debug : vitesse du temps (1, 60, 3600…). */
  definirEchelle(e) {
    echelle = e;
    memoriser();
  },

  /** Debug : saute à une date précise (ms). */
  forcerDate(ms) {
    decalage = ms - Date.now();
    memoriser();
  },

  /** Debug : retour à l'heure réelle. */
  reinitialiser() {
    decalage = 0;
    echelle = 1;
    memoriser();
  },

  /** Sauvegarde périodique des réglages debug (le décalage bouge en accéléré). */
  memoriser,
};
