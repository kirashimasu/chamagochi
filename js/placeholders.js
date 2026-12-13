/*
  placeholders.js — les chats dessinés par le code.

  Ils respectent EXACTEMENT la spec de SPRITES.md : frames 32×32, chat tourné
  vers la droite, pattes sur la ligne y = 31, une bande par animation.
  Si un jour un vrai PNG existe, il remplace le dessin de cette animation.

  Méthode, en trois temps :
  1. On « peint » chaque frame dans une petite grille : chaque case reçoit une
     PARTIE du corps (corps, tête, oreille, patte…), sa position dans cette
     partie (pour que les motifs suivent le corps quand il bouge) et un numéro
     de « calque » (ce qui est devant / derrière).
  2. On colorie chaque case selon la race (couleur, rayures, taches, masque
     du siamois…), avec une lumière venue du haut : le haut des formes est plus
     clair, le bas plus sombre.
  3. On ajoute les traits : un contour autour du chat, et un trait plus doux
     là où une partie passe devant une autre (le menton sur le poitrail…).
*/

const T = 32; // taille d'une frame

// Parties du corps (codes dans la grille)
const P = {
  VIDE: 0, CORPS: 1, TETE: 2, OREILLE: 3, PATTE: 4, QUEUE: 5, MUSEAU: 6, VENTRE: 7,
  PATTE_LOIN: 8, YEUX: 9, PUPILLE: 10, REFLET: 11, NEZ: 12, BOUCHE: 13, GRIFFE: 14,
  INT_OREILLE: 15, PAUPIERE: 16, JOUE: 17, TOUFFE: 18,
};
// Les parties « en fourrure » reçoivent motifs, lumière et ombre
const FOURRURE = new Set([P.CORPS, P.TETE, P.OREILLE, P.PATTE, P.QUEUE, P.MUSEAU, P.VENTRE, P.PATTE_LOIN]);

// ------------------------------------------------------------------
// Races : couleurs et particularités (modifiables librement)
//   base      couleur principale du pelage
//   motif     'uni' · 'rayures' (tigré) · 'points' (siamois) · 'taches' (calico)
//   rayure    couleur des rayures / des extrémités du siamois
//   ventre    poitrail, museau (null = comme le pelage)
//   lumiere / ombre : vers quoi tirent les reflets et les ombres
// ------------------------------------------------------------------
const PALETTES = {
  tigre_roux: {
    motif: 'rayures', base: '#e8954a', rayure: '#b9612a', ventre: '#f9e0bf',
    yeux: '#86b83c', nez: '#e98a8e', intOreille: '#f3a7a0', contour: '#5c2d14',
    lumiere: '#fff1c8', ombre: '#7a3020',
  },
  noir: {
    motif: 'uni', base: '#46414f', ventre: null,
    yeux: '#f2cf3c', nez: '#7a5060', intOreille: '#7c5464', contour: '#141118',
    lumiere: '#8a86a8', ombre: '#0c0a12',
  },
  siamois: {
    motif: 'points', base: '#f2e6d2', rayure: '#5e4234', ventre: '#fbf5ea',
    yeux: '#5aa6f2', nez: '#3a2820', intOreille: '#7a5a4a', contour: '#5a4032',
    lumiere: '#fffaf0', ombre: '#9a7458',
  },
  calico: {
    motif: 'taches', base: '#fbf6ee', roux: '#e8944a', noir: '#3e383d', ventre: '#ffffff',
    yeux: '#a6b23a', nez: '#f2a0a6', intOreille: '#f3a7a0', contour: '#5e524c',
    lumiere: '#ffffff', ombre: '#8a7a74',
  },
  persan_blanc: {
    motif: 'uni', base: '#fbfaf5', ventre: '#ffffff', petitesOreilles: true, touffu: true,
    yeux: '#e8963a', nez: '#f2a8b2', intOreille: '#f4b8c2', contour: '#a49c94',
    lumiere: '#ffffff', ombre: '#9c94a8',
  },
  maine_coon: {
    motif: 'rayures', base: '#9a9da6', rayure: '#5c5f68', ventre: '#e2e4e8', touffes: true, touffu: true,
    queueEpaisse: true, yeux: '#d9a83e', nez: '#a87c80', intOreille: '#c8a4a4', contour: '#2e3036',
    lumiere: '#eef2ff', ombre: '#2a2c38',
  },
};

// ------------------------------------------------------------------
// Couleurs : petits outils
// ------------------------------------------------------------------
function hex(c) {
  const n = parseInt(c.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function versHex([r, g, b]) {
  return '#' + [r, g, b].map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('');
}
/** Mélange a et b (t = 0 → a, t = 1 → b). */
function melange(a, b, t) {
  const A = hex(a), B = hex(b);
  return versHex(A.map((v, i) => v + (B[i] - v) * t));
}

// ------------------------------------------------------------------
// Grille de peinture
// ------------------------------------------------------------------
class Grille {
  constructor() {
    const n = T * T;
    this.c = new Uint8Array(n);   // partie
    this.u = new Int16Array(n);   // position dans la partie (colonne)
    this.v = new Int16Array(n);   // position dans la partie (ligne)
    this.w = new Uint8Array(n);   // taille de la partie (pour les motifs)
    this.h = new Uint8Array(n);
    this.k = new Uint8Array(n);   // calque : plus grand = plus devant
    this.oy = 0;                  // décalage vertical global (saut)
    this.calque = 1;
    this.forme = { x: 0, y: 0, w: 1, h: 1 }; // la forme en cours (repère des motifs)
  }

  /** Les formes dessinées ensuite sont dans un nouveau calque (devant). */
  devant() { this.calque += 1; return this; }

  set(x, y, p, u = null, v = null) {
    y += this.oy;
    if (x < 0 || x >= T || y < 0 || y >= T) return;
    const i = y * T + x;
    const f = this.forme;
    this.c[i] = p;
    this.u[i] = u === null ? x - f.x : u;
    this.v[i] = v === null ? y - this.oy - f.y : v;
    this.w[i] = f.w;
    this.h[i] = f.h;
    this.k[i] = this.calque;
  }

  get(x, y) {
    return x >= 0 && x < T && y >= 0 && y < T ? this.c[y * T + x] : P.VIDE;
  }

  /** Change la partie d'une case déjà peinte (garde sa position dans la forme). */
  changer(x, y, p) {
    y += this.oy;
    if (x >= 0 && x < T && y >= 0 && y < T && this.c[y * T + x]) this.c[y * T + x] = p;
  }

  rect(x, y, w, h, p) {
    this.forme = { x, y, w, h };
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, p);
  }

  /** Ovale plein de w × h, coin haut-gauche (x, y). */
  ovale(x, y, w, h, p) {
    this.forme = { x, y, w, h };
    for (let j = 0; j < h; j++) {
      for (let i = 0; i < w; i++) {
        const dx = (i + 0.5 - w / 2) / (w / 2);
        const dy = (j + 0.5 - h / 2) / (h / 2);
        if (dx * dx + dy * dy <= 1.08) this.set(x + i, y + j, p);
      }
    }
  }

  /** Forme décrite ligne par ligne : [[debut, fin], …] relatifs à (x, y). */
  lignes(x, y, def, p) {
    const w = Math.max(...def.map(([, b]) => b + 1));
    this.forme = { x, y, w, h: def.length };
    def.forEach(([a, b], j) => { for (let i = a; i <= b; i++) this.set(x + i, y + j, p); });
  }

  /** Les cases d'une partie qui vérifient test(x, y) deviennent la partie p. */
  marquer(partie, p, test) {
    for (let y = 0; y < T; y++) {
      for (let x = 0; x < T; x++) {
        const i = y * T + x;
        if (this.c[i] === partie && test(x, y - this.oy)) this.c[i] = p;
      }
    }
  }
}

// ------------------------------------------------------------------
// Morceaux de chat
// ------------------------------------------------------------------

// Tête de face, 12 × 10 : joues larges, front plat (silhouette « chaton »)
const FORME_TETE = [[3, 8], [1, 10], [0, 11], [0, 11], [0, 11], [0, 11], [0, 11], [0, 11], [1, 10], [3, 8]];

/**
 * Tête (avec oreilles et visage), coin haut-gauche (hx, hy).
 * yeux : 'ouverts' · 'fermes' · 'content' (^^) · 'grands' · 'mi'
 */
function tete(g, pal, hx, hy, { oreilles = 'haut', yeux = 'ouverts', bouche = false } = {}) {
  // Ancres des accessoires (SPRITES.md §3) : haut du crâne, et juste sous la tête
  g.ancre = { tete: [hx + 6, hy + g.oy], cou: [hx + 6, hy + 10 + g.oy] };

  // Oreilles (dessinées avant la tête : elles sont derrière son bord)
  g.forme = { x: hx, y: hy - 5, w: 12, h: 5 };
  if (oreilles === 'haut') {
    const n = pal.petitesOreilles ? 2 : 4; // hauteur des oreilles
    for (let j = 1; j <= n; j++) {
      const l = pal.petitesOreilles ? 3 - j : 5 - j; // largeur de la rangée
      for (let i = 0; i < l; i++) {
        g.set(hx + 1 + i, hy - j, P.OREILLE);       // gauche
        g.set(hx + 10 - i, hy - j, P.OREILLE);      // droite
      }
    }
    // intérieur rose
    g.set(hx + 2, hy - 1, P.INT_OREILLE); g.set(hx + 9, hy - 1, P.INT_OREILLE);
    if (!pal.petitesOreilles) {
      g.set(hx + 3, hy - 1, P.INT_OREILLE); g.set(hx + 8, hy - 1, P.INT_OREILLE);
      g.set(hx + 2, hy - 2, P.INT_OREILLE); g.set(hx + 9, hy - 2, P.INT_OREILLE);
    }
    if (pal.touffes) { g.set(hx + 1, hy - 5, P.TOUFFE); g.set(hx + 10, hy - 5, P.TOUFFE); }
  } else { // oreilles couchées sur les côtés (il boude, il a peur)
    for (const [x, y] of [[-1, 1], [-2, 1], [-1, 2], [0, 0], [12, 1], [13, 1], [12, 2], [11, 0]]) g.set(hx + x, hy + y, P.OREILLE);
  }

  g.lignes(hx, hy, FORME_TETE, P.TETE);

  // Museau clair et joues
  g.marquer(P.TETE, P.MUSEAU, (x, y) => y >= hy + 6 && y <= hy + 8 && x >= hx + 3 && x <= hx + 8);
  g.set(hx + 1, hy + 6, P.JOUE, 1, 6);
  g.set(hx + 10, hy + 6, P.JOUE, 10, 6);

  // Yeux : xg / xd = colonne gauche de chaque œil, sur les rangées hy+3 → hy+5
  const ey = hy + 3;
  for (const ex of [hx + 2, hx + 8]) {
    if (yeux === 'ouverts') {
      g.set(ex, ey, P.REFLET); g.set(ex + 1, ey, P.PUPILLE);
      g.set(ex, ey + 1, P.PUPILLE); g.set(ex + 1, ey + 1, P.PUPILLE);
      g.set(ex, ey + 2, P.YEUX); g.set(ex + 1, ey + 2, P.YEUX);
    } else if (yeux === 'grands') {
      g.set(ex, ey - 1, P.YEUX); g.set(ex + 1, ey - 1, P.YEUX);
      g.set(ex, ey, P.REFLET); g.set(ex + 1, ey, P.YEUX);
      g.set(ex, ey + 1, P.YEUX); g.set(ex + 1, ey + 1, P.PUPILLE);
      g.set(ex, ey + 2, P.YEUX); g.set(ex + 1, ey + 2, P.YEUX);
    } else if (yeux === 'mi') {
      g.set(ex, ey + 1, P.PAUPIERE); g.set(ex + 1, ey + 1, P.PAUPIERE);
      g.set(ex, ey + 2, P.PUPILLE); g.set(ex + 1, ey + 2, P.YEUX);
    } else if (yeux === 'content') { // ^ ^
      const d = ex === hx + 2 ? -1 : 0;
      g.set(ex + d, ey + 2, P.PAUPIERE); g.set(ex + d + 1, ey + 1, P.PAUPIERE); g.set(ex + d + 2, ey + 2, P.PAUPIERE);
    } else { // fermés : petit trait courbé vers le bas
      g.set(ex - (ex === hx + 2 ? 1 : 0), ey + 1, P.PAUPIERE);
      g.set(ex, ey + 2, P.PAUPIERE); g.set(ex + 1, ey + 2, P.PAUPIERE);
      g.set(ex + 1 + (ex === hx + 8 ? 1 : 0), ey + 1, P.PAUPIERE);
    }
  }

  // Nez, bouche
  g.set(hx + 5, hy + 6, P.NEZ); g.set(hx + 6, hy + 6, P.NEZ);
  if (bouche) {
    g.set(hx + 5, hy + 7, P.BOUCHE); g.set(hx + 6, hy + 7, P.BOUCHE);
    g.set(hx + 5, hy + 8, P.BOUCHE); g.set(hx + 6, hy + 8, P.BOUCHE);
  } else { // petit « w »
    g.set(hx + 4, hy + 7, P.PAUPIERE); g.set(hx + 7, hy + 7, P.PAUPIERE);
  }
}

/**
 * Queue : une ligne qui passe par les points donnés, épaisse de ep pixels.
 * La position le long de la queue sert aux anneaux du tigré.
 */
function queue(g, pal, points, ep = null) {
  const e = ep || (pal.queueEpaisse ? 3 : 2);
  g.forme = { x: 0, y: 0, w: 40, h: 1 };
  let n = 0;
  for (let k = 0; k < points.length - 1; k++) {
    const [x0, y0] = points[k];
    const [x1, y1] = points[k + 1];
    const pas = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
    for (let s = 0; s < pas; s++) {
      const x = Math.round(x0 + ((x1 - x0) * s) / pas);
      const y = Math.round(y0 + ((y1 - y0) * s) / pas);
      for (let j = 0; j < e; j++) for (let i = 0; i < e; i++) g.set(x + i - 1, y + j - 1, P.QUEUE, n, j);
      n++;
    }
  }
  // le bout de la queue
  const [xb, yb] = points[points.length - 1];
  for (let j = 0; j < e; j++) for (let i = 0; i < e; i++) g.set(xb + i - 1, yb + j - 1, P.QUEUE, n, j);
}

/** Une patte : colonne de largeur 3, avec le pied un peu plus large devant. */
function patte(g, x, haut, bas, p = P.PATTE) {
  const h = Math.max(1, bas - haut + 1);
  g.forme = { x, y: haut, w: 3, h };
  for (let j = 0; j < h; j++) for (let i = 0; i < 3; i++) g.set(x + i, haut + j, p);
  if (h >= 2) g.set(x + 3, bas, p, 3, h - 1);
}

/** Chat assis (de trois quarts, la tête de face). */
function assis(g, pal, o = {}) {
  const { dy = 0, sq = 0, hdy = 0, hdx = 0, q = 0, yeux = 'ouverts', oreilles = 'haut', bouche = false, pattes = 2 } = o;
  const gros = pal.touffu ? 1 : 0;
  // Queue enroulée au sol, sur la gauche ; son bout bouge selon q
  const tw = [0, -1, 0, 1][q % 4];
  queue(g, pal, [[12, 30], [8, 30], [5, 29], [4, 27], [4 + tw, 25], [5 + tw, 23]]);
  // Corps en poire
  g.devant();
  g.ovale(9 - gros, 17 + dy - sq, 14 + gros * 2 + sq, 15 - dy + sq, P.CORPS);
  // poitrail clair, en ovale sous le menton
  if (pal.ventre) g.marquer(P.CORPS, P.VENTRE, (x, y) => ((x - 17.5) / 4.2) ** 2 + ((y - 22 - dy) / 6) ** 2 < 1);
  // Pattes avant (de face, en bas)
  g.devant();
  g.ovale(14, 29, 4, 3, P.PATTE);
  if (pattes === 2) g.ovale(18, 29, 4, 3, P.PATTE);
  // Tête
  g.devant();
  tete(g, pal, 12 + hdx, 8 + dy + hdy, { yeux, oreilles, bouche });
}

/** Chat couché (ou roulé en boule pour dormir). b = respiration. */
function couche(g, pal, o = {}) {
  const { b = 0, q = 0, yeux = 'ouverts', boule = false } = o;
  const tw = [0, -1, 0, 1][q % 4];
  if (boule) {
    g.ovale(4, 20 + b, 23, 12 - b, P.CORPS);
    g.devant();
    tete(g, pal, 15, 18 + b, { yeux: 'fermes' });
    // la queue fait le tour par devant, son bout près du nez
    g.devant();
    queue(g, pal, [[6, 30], [11, 31], [17, 31], [22, 30], [25 + (q % 2), 28]]);
    return;
  }
  queue(g, pal, [[7, 30], [4, 30], [2, 29], [2 + tw, 27]]);
  g.devant();
  g.ovale(3, 22 + b, 21, 10 - b, P.CORPS);
  if (pal.ventre) g.marquer(P.CORPS, P.VENTRE, (x, y) => x >= 17 && y >= 25 + b);
  // Pattes avant allongées devant
  g.devant();
  g.ovale(19, 28, 9, 4, P.PATTE);
  g.devant();
  tete(g, pal, 15, 14 + b, { yeux });
}

/**
 * Chat debout, de profil (base de marche, manger, bondir, surpris, griffe).
 * lev = [arrière loin, arrière près, avant loin, avant près] : de combien chaque patte est levée.
 * avance = décalage horizontal de chaque patte (le pas).
 */
function debout(g, pal, o = {}) {
  const {
    dy = 0, lev = [0, 0, 0, 0], avance = [0, 0, 0, 0], q = 0, tete: tt = {},
    hx = 17, hy = 8, gonfle = false, queueDroite = false,
  } = o;
  const tw = [0, 1, 0, -1][q % 4];
  // Queue
  if (queueDroite) queue(g, pal, [[8, 18], [6, 14], [6, 10], [6, 6], [7, 3]], 3);
  else queue(g, pal, [[9, 19 + dy], [6, 17 + dy], [4, 14 + dy], [4, 11 + dy], [5 + tw, 8 + dy]]);

  // Pattes du côté loin (plus sombres)
  const haut = 23 + dy;
  const xs = [8, 11, 18, 21];
  g.devant();
  [0, 2].forEach((i) => patte(g, xs[i] + avance[i], haut, 31 - lev[i], P.PATTE_LOIN));
  // Corps (+ la cuisse arrière)
  g.devant();
  if (gonfle) g.ovale(5, 13 + dy, 20, 13, P.CORPS);
  else {
    g.ovale(6, 15 + dy, 18, 11, P.CORPS);
    g.ovale(6, 16 + dy, 9, 10, P.CORPS);
  }
  if (pal.ventre) g.marquer(P.CORPS, P.VENTRE, (x, y) => ((x - 21.5) / 3.5) ** 2 + ((y - 21 - dy) / 4.5) ** 2 < 1);
  // Pattes du côté près
  g.devant();
  [1, 3].forEach((i) => patte(g, xs[i] + avance[i], haut, 31 - lev[i]));
  // Tête
  g.devant();
  tete(g, pal, hx, hy + dy, tt);
}

// ------------------------------------------------------------------
// Les 13 animations : f = n° de frame
// ------------------------------------------------------------------
const ANIMS = {
  idle_assis: (g, pal, f) => assis(g, pal, { q: f, sq: f === 1 || f === 2 ? 1 : 0, yeux: f === 3 ? 'fermes' : 'ouverts' }),

  idle_couche: (g, pal, f) => couche(g, pal, { b: [0, 0, 1, 1][f % 4], q: f, yeux: f === 2 ? 'fermes' : 'ouverts' }),

  marche: (g, pal, f) => {
    const lev = [[2, 0, 0, 2], [1, 0, 0, 1], [0, 0, 0, 0], [0, 2, 2, 0], [0, 1, 1, 0], [0, 0, 0, 0]][f % 6];
    const avance = [[1, -1, -1, 1], [1, 0, 0, 1], [0, 0, 0, 0], [-1, 1, 1, -1], [0, 1, 1, 0], [0, 0, 0, 0]][f % 6];
    debout(g, pal, { lev, avance, dy: [0, 0, 1, 0, 0, 1][f % 6], q: f });
  },

  manger: (g, pal, f) => debout(g, pal, {
    hx: 19, hy: 15 + [0, 1, 0, 1][f % 4], q: f, tete: { yeux: 'fermes', bouche: f % 2 === 1 },
  }),

  ronron: (g, pal, f) => assis(g, pal, { sq: [0, 1, 1, 0][f % 4], hdy: [0, 0, 1, 1][f % 4], q: f, yeux: 'content' }),

  bondir: (g, pal, f) => {
    const etapes = [
      { dy: 2, yeux: 'grands' },
      { dy: 3, yeux: 'grands' },
      { dy: -1, yeux: 'grands', lev: [0, 0, 2, 2] },
      { dy: 0, oy: -5, lev: [3, 3, 3, 3], avance: [-1, -1, 1, 1], yeux: 'ouverts' },
      { dy: 0, oy: -2, lev: [1, 1, 0, 0], yeux: 'ouverts' },
      { dy: 2, yeux: 'content' },
    ];
    const e = etapes[f % 6];
    g.oy = e.oy || 0;
    debout(g, pal, { dy: e.dy, lev: e.lev, avance: e.avance, q: f, tete: { yeux: e.yeux } });
  },

  dormir: (g, pal, f) => couche(g, pal, { boule: true, b: [0, 0, 1, 1][f % 4], q: f }),

  boude: (g, pal, f) => assis(g, pal, { hdy: 1, hdx: -1, q: f % 2 ? 1 : 3, yeux: 'mi', oreilles: 'bas' }),

  affame: (g, pal, f) => assis(g, pal, { hdy: [0, -1, -1, 0][f % 4], q: f, yeux: f === 1 || f === 2 ? 'fermes' : 'grands', bouche: f === 1 || f === 2 }),

  toilette: (g, pal, f) => {
    const t = [1, 0, 0, 0, 0, 1][f % 6];
    assis(g, pal, { hdy: t, hdx: -1, q: 0, yeux: 'fermes', pattes: 1 });
    // une patte levée qui frotte le museau
    const [px, py] = [[0, 3], [0, 1], [1, 0], [0, 1], [1, 0], [0, 3]][f % 6];
    g.devant();
    g.rect(16, 19 + py, 3, 10 - py, P.PATTE);
    g.ovale(14 + px, 15 + py, 5, 4, P.PATTE);
  },

  etirer: (g, pal, f) => {
    const t = [0, 1, 2, 2, 1, 0][f % 6];
    // l'arrière monte, l'avant s'allonge et s'abaisse
    queue(g, pal, [[8, 17 - t], [5, 14 - t], [4, 11 - t], [5, 8 - t]]);
    g.devant();
    patte(g, 8, 24 - t, 31, P.PATTE_LOIN);
    patte(g, 19 + t * 2, 25 + t, 31, P.PATTE_LOIN);
    g.devant();
    g.ovale(5, 15 - t, 12, 11, P.CORPS);
    g.ovale(12, 17 + t, 12 + t, 9 - t, P.CORPS);
    if (pal.ventre) g.marquer(P.CORPS, P.VENTRE, (x, y) => x >= 17 && y >= 21 + t);
    g.devant();
    patte(g, 11, 24 - t, 31);
    g.rect(22 + t * 2, 28, 4 + t, 3, P.PATTE);
    g.devant();
    tete(g, pal, 18 + t, 9 + t * 4, { yeux: t >= 2 ? 'content' : 'ouverts', bouche: t >= 2 });
  },

  surpris: (g, pal, f) => {
    const e = [{ oy: 0, gonfle: false, yeux: 'grands' }, { oy: -3, gonfle: true, yeux: 'grands' }, { oy: 0, gonfle: true, yeux: 'grands' }][f % 3];
    g.oy = e.oy;
    debout(g, pal, { gonfle: e.gonfle, queueDroite: e.gonfle, tete: { yeux: e.yeux } });
  },

  griffe: (g, pal, f) => {
    const e = [
      { lev: [0, 0, 0, 5], patte: [24, 19], yeux: 'ouverts', oreilles: 'haut' },
      { lev: [0, 0, 0, 8], patte: [27, 16], yeux: 'grands', oreilles: 'bas', griffes: true },
      { lev: [0, 0, 0, 8], patte: [27, 21], yeux: 'mi', oreilles: 'bas' },
      { lev: [0, 0, 0, 0], patte: null, yeux: 'ouverts', oreilles: 'haut' },
    ][f % 4];
    debout(g, pal, { lev: e.lev, tete: { yeux: e.yeux, oreilles: e.oreilles } });
    if (e.patte) {
      const [px, py] = e.patte;
      g.devant();
      g.ovale(px, py, 4, 3, P.PATTE);
      if (e.griffes) { g.set(px + 4, py - 1, P.GRIFFE); g.set(px + 4, py + 1, P.GRIFFE); g.set(px + 4, py + 3, P.GRIFFE); }
    }
  },
};

// ------------------------------------------------------------------
// Coloriage
// ------------------------------------------------------------------

/** Couleur « à plat » d'une case de fourrure selon le motif de la race. */
function couleurFourrure(pal, p, u, v, w, h) {
  const motif = pal.motif;
  if (p === P.VENTRE || p === P.MUSEAU) {
    if (motif === 'points' && p === P.MUSEAU) return pal.rayure;
    return pal.ventre || pal.base;
  }

  if (motif === 'rayures') {
    if (p === P.CORPS) return (u + Math.floor(v / 3)) % 5 === 0 && v < h - 2 ? pal.rayure : pal.base;
    if (p === P.QUEUE) return u % 4 === 3 ? pal.rayure : pal.base;
    if (p === P.TETE) {
      // le « M » sur le front, et deux traits sur les joues
      if ((v === 0 && (u === 5 || u === 6)) || (v === 1 && (u === 4 || u === 7)) || (v === 2 && (u === 5 || u === 6))) return pal.rayure;
      if ((v === 4 || v === 6) && (u === 0 || u === 11)) return pal.rayure;
    }
    if (p === P.PATTE || p === P.PATTE_LOIN) return v % 3 === 1 && v < h - 1 ? pal.rayure : pal.base;
    return pal.base;
  }

  if (motif === 'points') {
    // siamois : extrémités foncées, en dégradé
    if (p === P.OREILLE || p === P.QUEUE) return melange(pal.base, pal.rayure, p === P.QUEUE ? Math.min(1, 0.45 + u / 14) : 1);
    if (p === P.PATTE || p === P.PATTE_LOIN) return melange(pal.base, pal.rayure, Math.min(1, Math.max(0, (v - 1) / Math.max(2, h - 2))));
    if (p === P.TETE) {
      const d = ((u - 5.5) / 4.6) ** 2 + ((v - 6.5) / 3.6) ** 2; // masque autour du museau
      return d < 1 ? melange(pal.rayure, pal.base, Math.max(0, d - 0.55) * 2) : pal.base;
    }
    return pal.base;
  }

  if (motif === 'taches') {
    // calico : taches rousses et noires, en coordonnées de la forme (elles suivent le corps)
    const fu = u / Math.max(1, w), fv = v / Math.max(1, h);
    const dans = (cx, cy, r) => (fu - cx) ** 2 + ((fv - cy) * 0.9) ** 2 < r * r;
    if (p === P.CORPS) {
      if (dans(0.25, 0.35, 0.26) || dans(0.68, 0.8, 0.17)) return pal.roux;
      if (dans(0.62, 0.22, 0.2)) return pal.noir;
      return pal.base;
    }
    if (p === P.TETE) {
      if (u <= 4 && v <= 4 && u + v <= 7) return pal.roux;
      if (u >= 8 && v <= 3 && (u - 8) + v <= 5) return pal.noir;
      return pal.base;
    }
    if (p === P.OREILLE) return u < 6 ? pal.roux : pal.noir;
    if (p === P.QUEUE) return u % 7 < 3 ? pal.roux : u % 7 < 5 ? pal.noir : pal.base;
    return pal.base;
  }

  return pal.base;
}

/** Couleur d'une case qui n'est pas de la fourrure (yeux, nez…). */
function couleurDetail(pal, p, fond) {
  switch (p) {
    case P.YEUX: return pal.yeux;
    case P.PUPILLE: return '#1d1822';
    case P.REFLET: return '#ffffff';
    case P.NEZ: return pal.nez;
    case P.BOUCHE: return '#8a3a4a';
    case P.GRIFFE: return '#ffffff';
    case P.INT_OREILLE: return pal.intOreille;
    case P.PAUPIERE: return melange(pal.contour, fond, 0.15);
    case P.JOUE: return melange(fond, '#ff8a9a', 0.45);
    case P.TOUFFE: return pal.contour;
    default: return null;
  }
}

/** Peint la grille dans l'ImageData, à la colonne de frame donnée. */
function peindre(img, largeurImg, g, pal, frame) {
  const ox = frame * T;
  const ecrire = (x, y, coul) => {
    const [r, gg, b] = hex(coul);
    const i = (y * largeurImg + ox + x) * 4;
    img[i] = r; img[i + 1] = gg; img[i + 2] = b; img[i + 3] = 255;
  };
  const fond = pal.base;

  for (let y = 0; y < T; y++) {
    for (let x = 0; x < T; x++) {
      const i = y * T + x;
      const p = g.c[i];

      if (p === P.VIDE) {
        // case vide qui touche le chat → contour
        if (g.get(x - 1, y) || g.get(x + 1, y) || g.get(x, y - 1) || g.get(x, y + 1)) ecrire(x, y, pal.contour);
        continue;
      }

      if (!FOURRURE.has(p)) {
        ecrire(x, y, couleurDetail(pal, p, fond));
        continue;
      }

      let c = couleurFourrure(pal, p, g.u[i], g.v[i], g.w[i], g.h[i]);
      if (p === P.PATTE_LOIN) c = melange(c, pal.ombre, 0.28);

      // Lumière venue du haut : bord supérieur clair, bord inférieur sombre
      const dessus = g.get(x, y - 1);
      const dessous = g.get(x, y + 1);
      if (!dessus) c = melange(c, pal.lumiere, 0.3);
      else if (!dessous && p !== P.PATTE && p !== P.PATTE_LOIN) c = melange(c, pal.ombre, 0.22);
      else if (g.h[i] > 4 && g.v[i] >= g.h[i] - 2 && (p === P.CORPS || p === P.VENTRE)) c = melange(c, pal.ombre, 0.14);

      // Trait doux là où cette partie passe devant une autre (calque plus bas)
      const voisins = [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]];
      for (const [vx, vy] of voisins) {
        if (vx < 0 || vx >= T || vy < 0 || vy >= T) continue;
        const j = vy * T + vx;
        if (g.c[j] && FOURRURE.has(g.c[j]) && g.k[j] < g.k[i]) {
          c = melange(c, pal.contour, 0.45);
          break;
        }
      }
      ecrire(x, y, c);
    }
  }
}

/**
 * Fabrique la bande d'une animation pour une race.
 * @returns {HTMLCanvasElement} canvas de (32 × n) × 32, avec .ancres = une ancre par frame
 */
export function genererBande(race, animId, n) {
  const pal = PALETTES[race] || PALETTES.tigre_roux;
  const dessin = ANIMS[animId] || ANIMS.idle_assis;
  const cv = document.createElement('canvas');
  cv.width = T * n;
  cv.height = T;
  const ctx = cv.getContext('2d');
  const image = ctx.createImageData(cv.width, cv.height);
  cv.ancres = [];
  for (let f = 0; f < n; f++) {
    const g = new Grille();
    dessin(g, pal, f, n);
    peindre(image.data, cv.width, g, pal, f);
    cv.ancres.push(g.ancre || { tete: [18, 8], cou: [18, 18] });
  }
  ctx.putImageData(image, 0, 0);
  return cv;
}
