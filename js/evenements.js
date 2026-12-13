/*
  evenements.js — les fêtes datées (Noël, Nouvel An…) : règles de dates et
  petits effets animés (neige derrière la vitre, confettis).

  Les fêtes elles-mêmes sont décrites dans CONFIG.evenements (dates, pièce,
  paquet, cadeau, lettre…). Ici, aucune date n'est écrite en dur.

  « Saison » : l'année où la fête commence. Noël 2026 dure du 1er décembre 2026
  au 6 janvier 2027 : le 3 janvier 2027, on est encore dans la saison 2026.
  C'est ce qui permet de ne montrer la lettre qu'une fois par an.
*/

import { CONFIG } from './config.js';

/** 'MM-JJ' → nombre MMJJ (ex. '12-24' → 1224), pour comparer facilement. */
function mmjj(texte) {
  const [m, j] = texte.split('-').map(Number);
  return m * 100 + j;
}

function mmjjDe(date) {
  return (date.getMonth() + 1) * 100 + date.getDate();
}

/** La date est-elle entre du et au (inclus) ? Gère le passage du 1er janvier. */
function dansPeriode(date, du, au) {
  const d = mmjj(du), a = mmjj(au), x = mmjjDe(date);
  return d <= a ? x >= d && x <= a : x >= d || x <= a;
}

/** La fête id est-elle en cours à cette date ? */
export function estActif(id, date) {
  const e = CONFIG.evenements[id];
  return !!e && dansPeriode(date, e.du, e.au);
}

/** Les fêtes en cours : [{ id, ...config }]. */
export function evenementsActifs(date) {
  return Object.entries(CONFIG.evenements)
    .filter(([id]) => estActif(id, date))
    .map(([id, e]) => ({ id, ...e }));
}

/** Année où la fête en cours a commencé (voir « saison » en haut du fichier). */
export function saison(id, date) {
  const e = CONFIG.evenements[id];
  const an = date.getFullYear();
  // fête à cheval sur deux années, et on est déjà en janvier : elle a commencé l'an dernier
  return mmjj(e.du) > mmjj(e.au) && mmjjDe(date) <= mmjj(e.au) ? an - 1 : an;
}

/** Année à afficher pour {annee} (Nouvel An : l'année qui commence). */
export function anneeAffichee(id, date) {
  return saison(id, date) + (CONFIG.evenements[id].anneeSuivante ? 1 : 0);
}

/** Le paquet de la fête est-il là (on a passé son jour « des ») ? */
export function paquetArrive(id, date) {
  const e = CONFIG.evenements[id];
  if (!e || !e.paquet || !estActif(id, date)) return false;
  // du jour « des » jusqu'à la fin de la fête
  return dansPeriode(date, e.paquet.des, e.au);
}

/** Variante de pièce du moment ('noel'…) ou null pour la pièce habituelle. */
export function varianteDePiece(date) {
  const e = evenementsActifs(date).find((ev) => ev.piece);
  return e ? e.piece : null;
}

// ------------------------------------------------------------------
// Effets animés
// ------------------------------------------------------------------

/**
 * Flocons de neige qui tombent dans un rectangle (la vitre de la fenêtre).
 * Coordonnées de la zone : dans l'image de la pièce ; haut = y de l'image à l'écran.
 */
export class Neige {
  constructor(zone) {
    this.zone = zone;
    this.flocons = Array.from({ length: zone.flocons }, () => this.nouveau(true));
  }

  nouveau(partout) {
    const z = this.zone;
    return {
      x: Math.random() * z.l,
      y: partout ? Math.random() * z.h : -1,
      v: 0.006 + Math.random() * 0.008,       // px/ms : ça tombe doucement
      phase: Math.random() * Math.PI * 2,     // petit balancement
      gros: Math.random() < 0.25,             // quelques flocons de 2 px
    };
  }

  maj(dt) {
    for (const f of this.flocons) {
      f.y += f.v * dt;
      f.phase += dt * 0.002;
      if (f.y > this.zone.h) Object.assign(f, this.nouveau(false));
    }
  }

  dessiner(ctx, hautPiece, nuit) {
    const z = this.zone;
    ctx.fillStyle = nuit ? '#d8dcf0' : '#ffffff';
    for (const f of this.flocons) {
      const x = Math.round(z.x + f.x + Math.sin(f.phase) * 1.5);
      const y = Math.round(hautPiece + z.y + f.y);
      const t = f.gros ? 2 : 1;
      // on ne dépasse pas de la vitre
      if (x < z.x || x + t > z.x + z.l || y < hautPiece + z.y || y + t > hautPiece + z.y + z.h) continue;
      ctx.fillRect(x, y, t, t);
    }
  }
}

const COULEURS_CONFETTIS = ['#e8826a', '#e8c060', '#8cc084', '#7ab0e0', '#c890e0', '#f6ead8'];

/** Confettis qui tombent du haut de l'écran en tournoyant. */
export class Confettis {
  constructor() {
    this.liste = [];
    this.minuteur = 0;
  }

  maj(dt, largeur, hauteur) {
    this.minuteur -= dt;
    if (this.minuteur <= 0) {
      this.minuteur = 180 + Math.random() * 220;
      this.liste.push({
        x: Math.random() * largeur,
        y: -3,
        vx: (Math.random() - 0.5) * 0.01,
        vy: 0.012 + Math.random() * 0.012,
        t: Math.random() * 1000,
        couleur: COULEURS_CONFETTIS[Math.floor(Math.random() * COULEURS_CONFETTIS.length)],
      });
    }
    for (const c of this.liste) {
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      c.t += dt;
    }
    this.liste = this.liste.filter((c) => c.y < hauteur);
  }

  /** Une « bande de papier » qui tourne : 2×1, puis 1×1, puis 1×2… */
  dessiner(ctx) {
    for (const c of this.liste) {
      const f = Math.floor(c.t / 160) % 4;
      ctx.fillStyle = c.couleur;
      const [w, h] = [[2, 1], [1, 1], [1, 2], [1, 1]][f];
      ctx.fillRect(Math.round(c.x), Math.round(c.y), w, h);
    }
  }
}
