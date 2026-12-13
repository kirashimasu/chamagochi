/*
  ecran.js — rendu pixel-perfect et mise à l'échelle.

  Principe :
  1. Le jeu dessine dans un petit canvas invisible (le « buffer ») de 144 × H pixels.
  2. À chaque frame, ce buffer est recopié dans le canvas visible, agrandi d'un
     FACTEUR ENTIER, sans lissage. Chaque pixel de jeu devient un carré net de
     facteur × facteur pixels physiques.
  3. Le facteur est calculé en pixels PHYSIQUES (devicePixelRatio). Sur iPhone
     (écran ×3), un facteur 6 = 2 points iOS par pixel de jeu.

  Hauteur variable : la largeur logique est fixe (144), la hauteur logique H est
  choisie entre 256 et 320 pour remplir au mieux l'écran (voir SPRITES.md §1).
*/

import { CONFIG } from './config.js';

export class Ecran {
  constructor(canvas) {
    this.canvas = canvas;                         // canvas visible
    this.ctxAffichage = canvas.getContext('2d');

    this.buffer = document.createElement('canvas'); // canvas logique 144×H
    this.ctx = this.buffer.getContext('2d');

    this.L = CONFIG.ecran.largeur;  // largeur logique
    this.H = CONFIG.ecran.hauteurMin; // hauteur logique (recalculée)
    this.facteur = 1;
    this.dpr = 1;
    this.safe = { haut: 0, droite: 0, bas: 0, gauche: 0 };
    this.surRedimension = null;     // callback(ecran) appelé après un recalcul

    this.sonde = document.getElementById('sonde-safe');

    const recalculer = () => this.recalculer();
    window.addEventListener('resize', recalculer);
    window.addEventListener('orientationchange', () => setTimeout(recalculer, 200));
    if (window.visualViewport) window.visualViewport.addEventListener('resize', recalculer);
    // iOS met parfois à jour les safe areas un peu après le chargement
    setTimeout(recalculer, 300);

    this.recalculer();
  }

  /** Lit les safe areas (en px CSS) via la sonde, dont les paddings valent env(safe-area-inset-*). */
  lireSafeAreas() {
    const s = getComputedStyle(this.sonde);
    return {
      haut: parseFloat(s.paddingTop) || 0,
      droite: parseFloat(s.paddingRight) || 0,
      bas: parseFloat(s.paddingBottom) || 0,
      gauche: parseFloat(s.paddingLeft) || 0,
    };
  }

  recalculer() {
    const { largeur: L, hauteurMin, hauteurMax } = CONFIG.ecran;
    const dpr = window.devicePixelRatio || 1;
    const sa = this.lireSafeAreas();

    // Surface disponible, en pixels PHYSIQUES, hors encoche et barre d'accueil
    const dispoL = Math.floor((window.innerWidth - sa.gauche - sa.droite) * dpr);
    const dispoH = Math.floor((window.innerHeight - sa.haut - sa.bas) * dpr);

    // Plus grand facteur entier qui fait tenir 144 de large ET au moins 256 de haut
    const facteur = Math.max(1, Math.min(
      Math.floor(dispoL / L),
      Math.floor(dispoH / hauteurMin),
    ));

    // Hauteur logique : on remplit la hauteur disponible, bornée à [256, 320]
    const H = Math.min(hauteurMax, Math.max(hauteurMin, Math.floor(dispoH / facteur)));

    this.L = L;
    this.H = H;
    this.facteur = facteur;
    this.dpr = dpr;
    this.safe = sa;

    // Buffer logique
    this.buffer.width = L;
    this.buffer.height = H;
    this.ctx.imageSmoothingEnabled = false;

    // Canvas visible : taille exacte en pixels physiques
    const physL = L * facteur;
    const physH = H * facteur;
    this.canvas.width = physL;
    this.canvas.height = physH;
    this.canvas.style.width = physL / dpr + 'px';
    this.canvas.style.height = physH / dpr + 'px';

    // Centrage dans la zone sûre, calé sur un pixel physique entier (sinon flou)
    const gauche = Math.round(sa.gauche * dpr) + Math.floor((dispoL - physL) / 2);
    const haut = Math.round(sa.haut * dpr) + Math.floor((dispoH - physH) / 2);
    this.canvas.style.left = gauche / dpr + 'px';
    this.canvas.style.top = haut / dpr + 'px';

    this.ctxAffichage.imageSmoothingEnabled = false;

    if (this.surRedimension) this.surRedimension(this);
  }

  /** Haut de la zone garantie 144×256, centrée verticalement dans l'écran logique. */
  get hautZone() {
    return Math.floor((this.H - CONFIG.ecran.hauteurMin) / 2);
  }

  /** Couleur des bandes autour du jeu (et du fond de page). */
  definirFond(couleur) {
    document.documentElement.style.setProperty('--fond', couleur);
  }

  /** Recopie le buffer logique dans le canvas visible, agrandi sans lissage. */
  presenter() {
    const c = this.ctxAffichage;
    c.imageSmoothingEnabled = false;
    c.drawImage(this.buffer, 0, 0, this.canvas.width, this.canvas.height);
  }

  /** Convertit une position écran (px CSS) en coordonnées de jeu. */
  versLogique(clientX, clientY) {
    const r = this.canvas.getBoundingClientRect();
    return {
      x: Math.floor((clientX - r.left) * this.L / r.width),
      y: Math.floor((clientY - r.top) * this.H / r.height),
    };
  }
}
