/*
  ui.js — petits éléments d'interface dessinés dans le canvas :
  boutons, panneaux, bulles de texte, jauges, particules.
  Toutes les couleurs viennent de CONFIG.couleurs.
*/

import { CONFIG } from './config.js';
import { police } from './police.js';
import { dessiner as dessinerVisuel, visuel } from './visuels.js';
import { audio } from './audio.js';
import { horloge } from './horloge.js';
import { varianteDePiece } from './evenements.js';

const C = CONFIG.couleurs;

/**
 * Fond de pièce plein écran (144×320), calé pour que sa zone garantie
 * (y 32 → 288 de l'image) tombe sur la zone garantie de l'écran.
 * Pendant une fête qui a sa pièce (Noël), c'est elle qui est dessinée.
 */
export function dessinerPiece(ctx, ecran, nuit = false) {
  const marge = (CONFIG.ecran.hauteurMax - CONFIG.ecran.hauteurMin) / 2;
  const moment = nuit ? 'nuit' : 'jour';
  const variante = varianteDePiece(horloge.date());
  const id = variante && visuel(`piece_${variante}_${moment}`) ? `piece_${variante}_${moment}` : `piece_${moment}`;
  dessinerVisuel(ctx, id, 0, ecran.hautZone - marge);
}

/**
 * Repères de mise en page communs à toutes les scènes (pixels de jeu).
 * sol  : ligne des pattes du chat (y = 220 dans l'image de la pièce)
 * bas  : haut de la rangée de boutons en bas d'écran
 */
export function reperes(ecran) {
  const marge = (CONFIG.ecran.hauteurMax - CONFIG.ecran.hauteurMin) / 2;
  return {
    sol: ecran.hautZone + 220 - marge,
    bas: ecran.H - 30,
  };
}

/** Panneau aux coins coupés : contour encre + fond. */
export function panneau(ctx, x, y, w, h, fond = C.papier, bord = C.encre) {
  ctx.fillStyle = bord;
  ctx.fillRect(x + 1, y, w - 2, h);
  ctx.fillRect(x, y + 1, w, h - 2);
  ctx.fillStyle = fond;
  ctx.fillRect(x + 1, y + 1, w - 2, h - 2);
}

/**
 * Bouton tactile. Contenu : un texte OU une icône (id de visuel).
 * actif = false → grisé (le tap appelle quand même surRefus, pour un retour visuel).
 */
export class Bouton {
  constructor({ texte = '', icone = null, action = () => {}, surRefus = null, discret = false } = {}) {
    this.texte = texte;
    this.discret = discret; // true = fond clair (petit bouton secondaire, ex. réglages)
    this.icone = icone;
    this.action = action;
    this.surRefus = surRefus;
    this.actif = true;
    this.allume = false;   // état « sélectionné » (ex. mode brosse)
    this.visible = true;
    this.enfonce = false;
    this.x = 0; this.y = 0; this.w = 16; this.h = 14;
  }

  placer(x, y, w, h) { Object.assign(this, { x, y, w, h }); return this; }

  /** Zone de tap un peu plus large que le dessin (doigts !). */
  contient(p, marge = 2) {
    return this.visible &&
      p.x >= this.x - marge && p.x < this.x + this.w + marge &&
      p.y >= this.y - marge && p.y < this.y + this.h + marge;
  }

  dessiner(ctx) {
    if (!this.visible) return;
    const { x, y, w, h } = this;
    const bas = this.enfonce ? 1 : 0;
    let fond = this.actif ? (this.discret ? C.papier : C.accent) : C.papierSombre;
    if (this.allume) fond = C.jaune;
    if (this.enfonce) fond = this.actif && !this.discret ? C.accentSombre : C.papierSombre;
    panneau(ctx, x, y, w, h, fond);
    if (!this.enfonce) { // petite ombre en bas = relief
      ctx.fillStyle = this.actif && !this.discret ? C.accentSombre : C.encreDouce;
      ctx.fillRect(x + 1, y + h - 2, w - 2, 1);
    }
    if (this.icone) {
      ctx.globalAlpha = this.actif ? 1 : 0.4;
      const v = visuel(this.icone);
      const il = v ? v.l : 16, ih = v ? v.h : 16;
      dessinerVisuel(ctx, this.icone, x + Math.floor((w - il) / 2), y + Math.floor((h - ih) / 2) - 1 + bas);
      ctx.globalAlpha = 1;
    }
    if (this.texte) {
      police.ecrire(ctx, this.texte, x + w / 2, y + Math.floor((h - 10) / 2) + bas, {
        couleur: this.actif ? (this.discret ? C.encre : C.papier) : C.encreDouce, align: 'centre',
      });
    }
  }
}

/** Gère l'état « enfoncé » d'une liste de boutons et déclenche l'action au tap. */
export class GroupeBoutons {
  constructor(boutons = []) { this.boutons = boutons; }
  ajouter(...b) { this.boutons.push(...b); return this; }
  surAppui(p) { for (const b of this.boutons) b.enfonce = b.contient(p); }
  relacher() { for (const b of this.boutons) b.enfonce = false; }
  /** Renvoie true si un bouton a été tapé. */
  surTap(p) {
    const b = this.boutons.find((b) => b.contient(p));
    if (!b) return false;
    audio.jouer('tap');
    if (b.actif) b.action(b);
    else if (b.surRefus) b.surRefus(b);
    return true;
  }
  dessiner(ctx) { for (const b of this.boutons) b.dessiner(ctx); }
}

/**
 * Bulle de texte (tutoriel). Centrée horizontalement en cx, haut en y.
 * Renvoie la hauteur dessinée.
 */
export function bulleTexte(ctx, texte, cx, y, largeur = 150, pied = '') {
  const lignes = police.decouper(texte, largeur - 12);
  const h = lignes.length * police.interligne + 10 + (pied ? 12 : 0);
  const x = Math.round(cx - largeur / 2);
  panneau(ctx, x, y, largeur, h);
  lignes.forEach((l, i) => police.ecrire(ctx, l, cx, y + 6 + i * police.interligne, { couleur: C.encre, align: 'centre' }));
  if (pied) police.ecrire(ctx, pied, x + largeur - 6, y + h - 14, { couleur: C.encreDouce, align: 'droite' });
  return h;
}

/**
 * Bulle de pensée (cadre 24×24 + icône 12×12). (tx, ty) = pointe de la queue,
 * qui doit toucher la tête du chat. La bulle reste dans l'écran.
 */
export function bullePensee(ctx, icone, tx, ty, largeurEcran) {
  let x = Math.round(tx - 2);
  x = Math.max(1, Math.min(largeurEcran - 24, x));
  const y = Math.round(ty - 24);
  dessinerVisuel(ctx, 'bulle', x, y);
  dessinerVisuel(ctx, icone, x + 6, y + 3);
}

/** Une jauge : icône 8×8 + barre. Largeur totale = 8 + 2 + lBarre. */
export function jauge(ctx, icone, valeur, x, y, lBarre = 26) {
  dessinerVisuel(ctx, icone, x, y);
  const bx = x + 10;
  ctx.fillStyle = C.encre;
  ctx.fillRect(bx, y + 1, lBarre, 6);
  ctx.fillStyle = C.papierSombre;
  ctx.fillRect(bx + 1, y + 2, lBarre - 2, 4);
  const plein = Math.round((lBarre - 2) * Math.max(0, Math.min(100, valeur)) / 100);
  ctx.fillStyle = valeur >= 50 ? C.vert : valeur >= 25 ? C.jaune : C.accent;
  ctx.fillRect(bx + 1, y + 2, plein, 4);
}

/** Petites particules : cœurs, étincelles, « z », poils… (des caractères de la police). */
export class Particules {
  constructor() { this.liste = []; }

  ajouter({ car = '♥', x, y, vx = 0, vy = -0.03, vie = 900, couleur = C.accent }) {
    this.liste.push({ car, x, y, vx, vy, vie, couleur });
  }

  /** Petite gerbe de n particules dispersées. */
  gerbe(n, options) {
    for (let i = 0; i < n; i++) {
      this.ajouter({
        ...options,
        vx: (Math.random() - 0.5) * 0.08,
        vy: (Math.random() - 0.7) * 0.08,
      });
    }
  }

  maj(dt) {
    for (const p of this.liste) {
      p.vie -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
    this.liste = this.liste.filter((p) => p.vie > 0);
  }

  dessiner(ctx) {
    for (const p of this.liste) {
      police.ecrire(ctx, p.car, p.x, p.y, { couleur: p.couleur, align: 'centre' });
    }
  }
}
