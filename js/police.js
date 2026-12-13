/*
  police.js — police pixel (bitmap), sans aucun anti-aliasing.

  Comment ça marche :
  - Tous les glyphes sont rangés dans une « planche » : une bande de cellules
    8×10 px, dans l'ordre de CHARSET (voir SPRITES.md §4).
  - Si assets/ui/police.png existe, c'est elle qui est utilisée. Sinon on
    fabrique la planche à partir des dessins ASCII ci-dessous (placeholder).
  - Les glyphes sont blancs ; pour écrire en couleur, on garde en cache une
    copie teintée de la planche par couleur.
*/

import { CONFIG } from './config.js';

const CELL_L = 8;
const CELL_H = 10;
const INTERLIGNE = 11;
const LARGEUR_ESPACE = 3;

export const CHARSET =
  ' !"\'(),-./:;?+%*=<>_«»…♥×·0123456789' +
  'ABCDEFGHIJKLMNOPQRSTUVWXYZ' +
  'abcdefghijklmnopqrstuvwxyz' +
  'àâçéèêëîïôùûüœÀÉÈÊÇ';

/*
  Glyphes placeholder : [rangée de départ, ...lignes]. '#' = pixel allumé.
  Rangées : 0 accent majuscule · 1-7 majuscules · 3-7 minuscules · 0-2 accents
  des minuscules · 8-9 jambages.
*/
const G = {
  '!': [1, '#', '#', '#', '#', '#', '.', '#'],
  '"': [1, '#.#', '#.#'],
  "'": [1, '#', '#'],
  '(': [1, '.#', '#.', '#.', '#.', '#.', '#.', '.#'],
  ')': [1, '#.', '.#', '.#', '.#', '.#', '.#', '#.'],
  ',': [7, '.#', '#.'],
  '-': [5, '###'],
  '.': [7, '#'],
  '/': [1, '...#', '...#', '..#.', '.#..', '.#..', '#...', '#...'],
  ':': [4, '#', '.', '.', '#'],
  ';': [4, '.#', '..', '..', '.#', '#.'],
  '?': [1, '.##.', '#..#', '...#', '..#.', '.#..', '....', '.#..'],
  '+': [3, '.#.', '.#.', '###', '.#.', '.#.'],
  '%': [1, '##.#', '##.#', '..#.', '.#..', '.#..', '#.##', '#.##'],
  '*': [2, '#.#', '.#.', '#.#'],
  '=': [4, '###', '...', '###'],
  '<': [3, '..#', '.#.', '#..', '.#.', '..#'],
  '>': [3, '#..', '.#.', '..#', '.#.', '#..'],
  '_': [8, '####'],
  '«': [4, '.#.#', '#.#.', '.#.#'],
  '»': [4, '#.#.', '.#.#', '#.#.'],
  '…': [7, '#.#.#'],
  '♥': [2, '.#.#.', '#####', '#####', '.###.', '..#..'],
  '×': [4, '#.#', '.#.', '#.#'],
  '·': [5, '#'],

  '0': [1, '.##.', '#..#', '#.##', '##.#', '#..#', '#..#', '.##.'],
  '1': [1, '.#.', '##.', '.#.', '.#.', '.#.', '.#.', '###'],
  '2': [1, '.##.', '#..#', '...#', '..#.', '.#..', '#...', '####'],
  '3': [1, '###.', '...#', '...#', '.##.', '...#', '...#', '###.'],
  '4': [1, '#..#', '#..#', '#..#', '####', '...#', '...#', '...#'],
  '5': [1, '####', '#...', '#...', '###.', '...#', '...#', '###.'],
  '6': [1, '.##.', '#...', '#...', '###.', '#..#', '#..#', '.##.'],
  '7': [1, '####', '...#', '...#', '..#.', '.#..', '.#..', '.#..'],
  '8': [1, '.##.', '#..#', '#..#', '.##.', '#..#', '#..#', '.##.'],
  '9': [1, '.##.', '#..#', '#..#', '.###', '...#', '...#', '.##.'],

  A: [1, '.##.', '#..#', '#..#', '####', '#..#', '#..#', '#..#'],
  B: [1, '###.', '#..#', '#..#', '###.', '#..#', '#..#', '###.'],
  C: [1, '.##.', '#..#', '#...', '#...', '#...', '#..#', '.##.'],
  D: [1, '###.', '#..#', '#..#', '#..#', '#..#', '#..#', '###.'],
  E: [1, '####', '#...', '#...', '###.', '#...', '#...', '####'],
  F: [1, '####', '#...', '#...', '###.', '#...', '#...', '#...'],
  G: [1, '.##.', '#..#', '#...', '#.##', '#..#', '#..#', '.###'],
  H: [1, '#..#', '#..#', '#..#', '####', '#..#', '#..#', '#..#'],
  I: [1, '###', '.#.', '.#.', '.#.', '.#.', '.#.', '###'],
  J: [1, '..##', '...#', '...#', '...#', '#..#', '#..#', '.##.'],
  K: [1, '#..#', '#..#', '#.#.', '##..', '#.#.', '#..#', '#..#'],
  L: [1, '#...', '#...', '#...', '#...', '#...', '#...', '####'],
  M: [1, '#...#', '##.##', '#.#.#', '#.#.#', '#...#', '#...#', '#...#'],
  N: [1, '#..#', '##.#', '##.#', '#.##', '#.##', '#..#', '#..#'],
  O: [1, '.##.', '#..#', '#..#', '#..#', '#..#', '#..#', '.##.'],
  P: [1, '###.', '#..#', '#..#', '###.', '#...', '#...', '#...'],
  Q: [1, '.##.', '#..#', '#..#', '#..#', '#..#', '#.#.', '.#.#'],
  R: [1, '###.', '#..#', '#..#', '###.', '#.#.', '#..#', '#..#'],
  S: [1, '.###', '#...', '#...', '.##.', '...#', '...#', '###.'],
  T: [1, '#####', '..#..', '..#..', '..#..', '..#..', '..#..', '..#..'],
  U: [1, '#..#', '#..#', '#..#', '#..#', '#..#', '#..#', '.##.'],
  V: [1, '#...#', '#...#', '#...#', '.#.#.', '.#.#.', '..#..', '..#..'],
  W: [1, '#...#', '#...#', '#...#', '#.#.#', '#.#.#', '##.##', '#...#'],
  X: [1, '#...#', '.#.#.', '.#.#.', '..#..', '.#.#.', '.#.#.', '#...#'],
  Y: [1, '#...#', '#...#', '.#.#.', '..#..', '..#..', '..#..', '..#..'],
  Z: [1, '####', '...#', '...#', '..#.', '.#..', '#...', '####'],

  a: [3, '.##.', '...#', '.###', '#..#', '.###'],
  b: [1, '#...', '#...', '###.', '#..#', '#..#', '#..#', '###.'],
  c: [3, '.###', '#...', '#...', '#...', '.###'],
  d: [1, '...#', '...#', '.###', '#..#', '#..#', '#..#', '.###'],
  e: [3, '.##.', '#..#', '####', '#...', '.###'],
  f: [1, '..#', '.#.', '###', '.#.', '.#.', '.#.', '.#.'],
  g: [3, '.###', '#..#', '#..#', '#..#', '.###', '...#', '.##.'],
  h: [1, '#...', '#...', '###.', '#..#', '#..#', '#..#', '#..#'],
  i: [1, '#', '.', '#', '#', '#', '#', '#'],
  j: [1, '.#', '..', '.#', '.#', '.#', '.#', '.#', '.#', '#.'],
  k: [1, '#...', '#...', '#..#', '#.#.', '##..', '#.#.', '#..#'],
  l: [1, '#.', '#.', '#.', '#.', '#.', '#.', '.#'],
  m: [3, '####.', '#.#.#', '#.#.#', '#.#.#', '#.#.#'],
  n: [3, '###.', '#..#', '#..#', '#..#', '#..#'],
  o: [3, '.##.', '#..#', '#..#', '#..#', '.##.'],
  p: [3, '###.', '#..#', '#..#', '#..#', '###.', '#...', '#...'],
  q: [3, '.###', '#..#', '#..#', '#..#', '.###', '...#', '...#'],
  r: [3, '#.#', '##.', '#..', '#..', '#..'],
  s: [3, '.###', '#...', '.##.', '...#', '###.'],
  t: [1, '.#.', '.#.', '###', '.#.', '.#.', '.#.', '..#'],
  u: [3, '#..#', '#..#', '#..#', '#..#', '.###'],
  v: [3, '#...#', '#...#', '.#.#.', '.#.#.', '..#..'],
  w: [3, '#...#', '#...#', '#.#.#', '#.#.#', '.#.#.'],
  x: [3, '#...#', '.#.#.', '..#..', '.#.#.', '#...#'],
  y: [3, '#..#', '#..#', '#..#', '#..#', '.###', '...#', '.##.'],
  z: [3, '####', '..#.', '.#..', '#...', '####'],

  'î': [1, '.#.', '#.#', '.#.', '.#.', '.#.', '.#.', '.#.'],
  'ï': [2, '#.#', '.#.', '.#.', '.#.', '.#.', '.#.'],
  'œ': [3, '.##.##.', '#..#..#', '#..####', '#..#...', '.##.###'],
};

// Accents composés : lettre de base + marque. [rangée, ...lignes de la marque]
const MARQUES_MIN = {
  aigu: [1, '..#.', '.#..'],
  grave: [1, '.#..', '..#.'],
  circ: [0, '.##.', '#..#'],  // un cran plus haut, sinon « â » ressemble à un 3
  trema: [1, '#..#'],
  cedille: [8, '..#.', '.#..'],
};
const MARQUES_MAJ = {
  aigu: [0, '..#.'],
  grave: [0, '.#..'],
  circ: [0, '.##.'],
  cedille: [8, '..#.', '.#..'],
};
const COMPOSES = {
  'à': ['a', MARQUES_MIN.grave], 'â': ['a', MARQUES_MIN.circ],
  'ç': ['c', MARQUES_MIN.cedille],
  'é': ['e', MARQUES_MIN.aigu], 'è': ['e', MARQUES_MIN.grave],
  'ê': ['e', MARQUES_MIN.circ], 'ë': ['e', MARQUES_MIN.trema],
  'ô': ['o', MARQUES_MIN.circ],
  'ù': ['u', MARQUES_MIN.grave], 'û': ['u', MARQUES_MIN.circ], 'ü': ['u', MARQUES_MIN.trema],
  'À': ['A', MARQUES_MAJ.grave], 'É': ['E', MARQUES_MAJ.aigu],
  'È': ['E', MARQUES_MAJ.grave], 'Ê': ['E', MARQUES_MAJ.circ],
  'Ç': ['C', MARQUES_MAJ.cedille],
};

// Caractères absents de la planche → remplaçants
const EQUIVALENTS = {
  '’': "'", '‘': "'", '“': '"', '”': '"', '–': '-', '—': '-', ' ': ' ',
  'Â': 'A', 'Ë': 'E', 'Î': 'I', 'Ï': 'I', 'Ô': 'O', 'Ù': 'U', 'Û': 'U', 'Ü': 'U', 'Œ': 'OE',
};

/** Dessine un glyphe ASCII dans la cellule n° i de la planche. */
function tracer(ctx, i, def) {
  const [haut, ...lignes] = def;
  lignes.forEach((ligne, r) => {
    for (let c = 0; c < ligne.length; c++) {
      if (ligne[c] === '#') ctx.fillRect(i * CELL_L + c, haut + r, 1, 1);
    }
  });
}

/** Fabrique la planche placeholder à partir des dessins ci-dessus. */
function planchePlaceholder() {
  const cv = document.createElement('canvas');
  cv.width = CHARSET.length * CELL_L;
  cv.height = CELL_H;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = '#fff';
  [...CHARSET].forEach((ch, i) => {
    if (G[ch]) tracer(ctx, i, G[ch]);
    else if (COMPOSES[ch]) {
      const [base, marque] = COMPOSES[ch];
      tracer(ctx, i, G[base]);
      tracer(ctx, i, marque);
    }
  });
  return cv;
}

/** Charge une image ; renvoie null si elle n'existe pas. */
function chargerImage(src) {
  if (!CONFIG.fichiersPerso) return Promise.resolve(null); // pas de fichiers perso : on ne cherche rien
  return new Promise((ok) => {
    const img = new Image();
    img.onload = () => ok(img);
    img.onerror = () => ok(null);
    img.src = src;
  });
}

class Police {
  constructor() {
    this.planche = null;      // canvas blanc
    this.largeurs = new Map(); // caractère → largeur en px
    this.index = new Map();    // caractère → n° de cellule
    this.teintes = new Map();  // couleur → canvas teinté
    this.source = 'placeholder';
    this.hauteur = CELL_H;
    this.interligne = INTERLIGNE;
  }

  async charger() {
    const img = await chargerImage('assets/ui/police.png');
    let cv;
    if (img && img.height === CELL_H) {
      cv = document.createElement('canvas');
      cv.width = img.width;
      cv.height = img.height;
      cv.getContext('2d').drawImage(img, 0, 0);
      this.source = 'png';
    } else {
      if (img) console.warn('[police] police.png ignorée : hauteur attendue', CELL_H);
      cv = planchePlaceholder();
    }
    this.planche = cv;
    this.mesurerGlyphes();
  }

  /** Largeur de chaque glyphe = dernière colonne non vide + 1. */
  mesurerGlyphes() {
    const cv = this.planche;
    const data = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data;
    const nb = Math.min(CHARSET.length, Math.floor(cv.width / CELL_L));
    for (let i = 0; i < nb; i++) {
      let largeur = 0;
      for (let c = 0; c < CELL_L; c++) {
        for (let r = 0; r < CELL_H; r++) {
          if (data[(r * cv.width + i * CELL_L + c) * 4 + 3] > 127) { largeur = c + 1; break; }
        }
      }
      const ch = CHARSET[i];
      this.index.set(ch, i);
      this.largeurs.set(ch, ch === ' ' ? LARGEUR_ESPACE : largeur);
    }
  }

  /** Normalise un texte : remplace les caractères absents. */
  normaliser(texte) {
    let s = '';
    for (const ch of String(texte)) {
      if (ch === '\n' || this.index.has(ch)) s += ch;
      else if (EQUIVALENTS[ch]) s += EQUIVALENTS[ch];
      else if (this.index.has(ch.toLowerCase())) s += ch.toLowerCase();
      else s += '?';
    }
    return s;
  }

  /** Planche teintée dans une couleur (mise en cache). */
  teinte(couleur) {
    let cv = this.teintes.get(couleur);
    if (!cv) {
      cv = document.createElement('canvas');
      cv.width = this.planche.width;
      cv.height = this.planche.height;
      const c = cv.getContext('2d');
      c.drawImage(this.planche, 0, 0);
      c.globalCompositeOperation = 'source-in'; // ne colorie que les pixels allumés
      c.fillStyle = couleur;
      c.fillRect(0, 0, cv.width, cv.height);
      this.teintes.set(couleur, cv);
    }
    return cv;
  }

  /** Largeur en pixels d'une ligne de texte (echelle : agrandissement entier). */
  mesurer(texte, echelle = 1) {
    let l = 0;
    for (const ch of this.normaliser(texte)) l += this.largeurs.get(ch) + 1;
    return Math.max(0, l - 1) * echelle;
  }

  /**
   * Écrit du texte. (x, y) = coin haut-gauche de la ligne (rangée 0 de la cellule).
   * options : couleur, align ('gauche' | 'centre' | 'droite'),
   *           echelle (1, 2… : gros texte, toujours net). Gère les \n.
   */
  ecrire(ctx, texte, x, y, { couleur = '#000', align = 'gauche', echelle = 1 } = {}) {
    const planche = this.teinte(couleur);
    const e = Math.max(1, Math.round(echelle));
    const lignes = this.normaliser(texte).split('\n');
    lignes.forEach((ligne, n) => {
      let cx = Math.round(x);
      const l = this.mesurer(ligne, e);
      if (align === 'centre') cx = Math.round(x - l / 2);
      else if (align === 'droite') cx = Math.round(x - l);
      const cy = Math.round(y + n * this.interligne * e);
      for (const ch of ligne) {
        const w = this.largeurs.get(ch);
        if (w > 0 && ch !== ' ') {
          ctx.drawImage(planche, this.index.get(ch) * CELL_L, 0, w, CELL_H, cx, cy, w * e, CELL_H * e);
        }
        cx += (w + 1) * e;
      }
    });
  }

  /** Coupe un texte en lignes qui tiennent dans largeurMax pixels. */
  decouper(texte, largeurMax) {
    const lignes = [];
    for (const para of String(texte).split('\n')) {
      let ligne = '';
      for (const mot of para.split(' ')) {
        const essai = ligne ? ligne + ' ' + mot : mot;
        if (ligne && this.mesurer(essai) > largeurMax) {
          lignes.push(ligne);
          ligne = mot;
        } else ligne = essai;
      }
      lignes.push(ligne);
    }
    return lignes;
  }
}

export const police = new Police();
