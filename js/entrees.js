/*
  entrees.js — gestion du tactile (et de la souris sur ordinateur).

  On utilise les « Pointer Events » : un seul code pour le doigt et la souris.
  Pas de survol (hover) : tout passe par tap, appui long et glisser.

  La scène courante reçoit (méthodes toutes optionnelles) :
    surAppui(p)            doigt posé
    surGlisse(p, depart)   doigt qui bouge (après le seuil de glisser)
    surRelache(p)          doigt levé
    surTap(p)              appui court sans bouger
    surAppuiLong(p)        doigt immobile pendant ~0,5 s
  p = { x, y } en pixels de jeu.
*/

import { CONFIG } from './config.js';

export class Entrees {
  /**
   * @param {HTMLCanvasElement} canvas
   * @param {import('./ecran.js').Ecran} ecran
   * @param {() => object} sceneCourante  fonction qui renvoie la scène active
   * @param {() => void} [surPremiereInteraction]  utile pour débloquer l'audio (jalon 3)
   */
  constructor(canvas, ecran, sceneCourante, surPremiereInteraction) {
    this.ecran = ecran;
    this.scene = sceneCourante;
    this.premiere = surPremiereInteraction;
    this.actif = null; // le doigt suivi (on ignore les autres doigts)

    canvas.addEventListener('pointerdown', (e) => this.appui(e));
    canvas.addEventListener('pointermove', (e) => this.bouge(e));
    canvas.addEventListener('pointerup', (e) => this.relache(e));
    canvas.addEventListener('pointercancel', () => this.annule());
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  appeler(nom, ...args) {
    const s = this.scene();
    if (s && typeof s[nom] === 'function') s[nom](...args);
  }

  appui(e) {
    if (this.premiere) { this.premiere(); this.premiere = null; }
    if (this.actif) return; // un seul doigt à la fois
    e.preventDefault();
    e.target.setPointerCapture(e.pointerId);

    const p = this.ecran.versLogique(e.clientX, e.clientY);
    this.actif = {
      id: e.pointerId,
      depart: p,
      dernier: p,
      t0: performance.now(),
      glisse: false,
      long: false,
    };
    // Minuteur d'appui long
    this.actif.minuteur = setTimeout(() => {
      if (this.actif && !this.actif.glisse) {
        this.actif.long = true;
        this.appeler('surAppuiLong', this.actif.dernier);
      }
    }, CONFIG.tactile.dureeAppuiLong);

    this.appeler('surAppui', p);
  }

  bouge(e) {
    const a = this.actif;
    if (!a || e.pointerId !== a.id) return;
    const p = this.ecran.versLogique(e.clientX, e.clientY);
    a.dernier = p;
    if (!a.glisse) {
      const d = Math.hypot(p.x - a.depart.x, p.y - a.depart.y);
      if (d >= CONFIG.tactile.seuilGlisser) {
        a.glisse = true;
        clearTimeout(a.minuteur);
      }
    }
    if (a.glisse) this.appeler('surGlisse', p, a.depart);
  }

  relache(e) {
    const a = this.actif;
    if (!a || e.pointerId !== a.id) return;
    clearTimeout(a.minuteur);
    const p = this.ecran.versLogique(e.clientX, e.clientY);
    const duree = performance.now() - a.t0;
    if (!a.glisse && !a.long && duree <= CONFIG.tactile.dureeTapMax) {
      this.appeler('surTap', p);
    }
    this.appeler('surRelache', p);
    this.actif = null;
  }

  annule() {
    if (this.actif) clearTimeout(this.actif.minuteur);
    this.actif = null;
  }
}
