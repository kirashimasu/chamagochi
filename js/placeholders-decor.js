/*
  placeholders-decor.js — décor, objets et icônes provisoires, dessinés en code.
  Mêmes dimensions que les PNG attendus (voir SPRITES.md §5).
  Dès qu'un PNG existe, son placeholder n'est plus utilisé.
*/

/** Crée un canvas l × h et renvoie [canvas, contexte]. */
function toile(l, h) {
  const cv = document.createElement('canvas');
  cv.width = l;
  cv.height = h;
  return [cv, cv.getContext('2d')];
}

function rect(c, couleur, x, y, l, h) {
  c.fillStyle = couleur;
  c.fillRect(x, y, l, h);
}

/**
 * Dessine un petit dessin ASCII. palette : caractère → couleur. '.' = transparent.
 */
function ascii(c, lignes, palette, ox = 0, oy = 0) {
  lignes.forEach((ligne, y) => {
    for (let x = 0; x < ligne.length; x++) {
      const coul = palette[ligne[x]];
      if (coul) rect(c, coul, ox + x, oy + y, 1, 1);
    }
  });
}

const K = '#3b2f3a'; // contour commun des icônes

/** Mélange deux couleurs '#rrggbb' (t = 0 → a, t = 1 → b). */
function melange(a, b, t) {
  const A = parseInt(a.slice(1), 16), B = parseInt(b.slice(1), 16);
  const canal = (d) => Math.round(((A >> d) & 255) + (((B >> d) & 255) - ((A >> d) & 255)) * t);
  return '#' + [16, 8, 0].map((d) => canal(d).toString(16).padStart(2, '0')).join('');
}

/** Petit hasard « figé » : toujours le même résultat pour les mêmes nombres. */
function bruit(a, b = 0) {
  const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return s - Math.floor(s);
}

/**
 * Éclaircit (ou teinte) les pixels d'une zone, déjà dessinés : pour les taches
 * de lumière (soleil ou lune par la fenêtre). dedans(x, y) → true si le pixel est éclairé.
 */
function eclairer(c, x0, y0, l, h, dedans, couleur, t) {
  const img = c.getImageData(x0, y0, l, h);
  const [r, g, b] = [16, 8, 0].map((d) => (parseInt(couleur.slice(1), 16) >> d) & 255);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < l; x++) {
      if (!dedans(x0 + x, y0 + y)) continue;
      const i = (y * l + x) * 4;
      img.data[i] += (r - img.data[i]) * t;
      img.data[i + 1] += (g - img.data[i + 1]) * t;
      img.data[i + 2] += (b - img.data[i + 2]) * t;
    }
  }
  c.putImageData(img, x0, y0);
}

// ------------------------------------------------------------------
// Pièce (144 × 320) — le sol du chat (ses pattes) est à y = 220 de l'image.
// Repères à garder (voir SPRITES.md §5) : vitre x 53 → 91, y 75 → 113 (la
// neige y tombe) ; petit tableau x 10 → 32, y 98 → 117 (il cache un secret).
// ------------------------------------------------------------------

// Couleurs de jour. La nuit, tout est mélangé à un bleu nuit (sauf le ciel).
const PIECE = {
  mur: '#f4dcc0', fleur: '#ecc9a8', fleurCoeur: '#e8b4a0',
  lambris: '#d8a982', lambrisClair: '#e6bd98', lambrisSombre: '#b98a64',
  moulure: '#f6e6d2', moulureSombre: '#b98a64',
  plinthe: '#a8724e', plintheClair: '#c48c64',
  lames: ['#d9a877', '#d29f6d', '#ddb083', '#cf9a68'], joint: '#a8764c', veine: '#c4905f',
  tapis: '#e8a49a', tapisBord: '#c87870', tapisMotif: '#f6d0c4',
  rideau: '#7aa4a0', rideauPli: '#5e8884', rideauClair: '#9cc0bc', tringle: '#6a4a3a',
  cadre: '#b88a64', cadreClair: '#d2a67e', cadreSombre: '#8a6044',
  doré: '#d8a648', doréClair: '#f2d07a',
};

/** La nuit : chaque couleur est « multipliée » par un bleu (comme un filtre en étalonnage). */
function deNuit(coul) {
  const n = parseInt(coul.slice(1), 16);
  const r = ((n >> 16) & 255) * 0.32 + 8, g = ((n >> 8) & 255) * 0.36 + 10, b = (n & 255) * 0.52 + 32;
  return '#' + [r, g, b].map((v) => Math.round(Math.min(255, v)).toString(16).padStart(2, '0')).join('');
}

function piece(nuit) {
  const [cv, c] = toile(144, 320);
  // couleur du moment (jour, ou assombrie en bleu la nuit)
  const k = (coul) => (nuit ? deNuit(coul) : coul);
  const R = (coul, x, y, l, h) => rect(c, k(coul), x, y, l, h);

  // ---- Mur : papier peint à petites fleurs
  R(PIECE.mur, 0, 0, 144, 141);
  for (let y = 4; y < 138; y += 10) {
    for (let x = ((y / 10) % 2 ? 6 : 1); x < 144; x += 10) {
      R(PIECE.fleur, x, y - 1, 1, 1); R(PIECE.fleur, x - 1, y, 1, 1); R(PIECE.fleur, x + 1, y, 1, 1); R(PIECE.fleur, x, y + 1, 1, 1);
      R(PIECE.fleurCoeur, x, y, 1, 1);
    }
  }
  // ---- Moulure (cimaise) puis lambris en panneaux
  R(PIECE.moulure, 0, 141, 144, 2);
  R(PIECE.moulureSombre, 0, 143, 144, 1);
  R(PIECE.lambris, 0, 144, 144, 52);
  for (let x = 2; x < 144; x += 24) {
    // un panneau en creux : bord sombre en haut/gauche, clair en bas/droite
    R(PIECE.lambrisSombre, x, 149, 20, 1); R(PIECE.lambrisSombre, x, 149, 1, 42);
    R(PIECE.lambrisClair, x + 1, 190, 20, 1); R(PIECE.lambrisClair, x + 20, 150, 1, 41);
  }
  // ---- Plinthe
  R(PIECE.plinthe, 0, 196, 144, 4);
  R(PIECE.plintheClair, 0, 196, 144, 1);

  // ---- Parquet : lames de 10 px, teinte un peu différente pour chaque lame
  for (let rang = 0; rang < 12; rang++) {
    const y = 200 + rang * 10;
    const dec = (rang * 17) % 48;
    for (let x = -dec; x < 144; x += 48) {
      const teinte = PIECE.lames[Math.floor(bruit(rang, x) * 4)];
      R(teinte, Math.max(0, x), y, Math.min(48, 144 - x, x + 48), 10);
      R(PIECE.joint, Math.max(0, x), y, 1, 10);              // joint entre deux lames
      // veines du bois
      for (let v = 0; v < 2; v++) {
        const vx = x + 6 + Math.floor(bruit(rang + v, x + 3) * 30);
        const vy = y + 3 + v * 3;
        if (vx >= 0 && vx + 8 < 144) R(PIECE.veine, vx, vy, 8, 1);
      }
    }
    R(PIECE.joint, 0, y + 9, 144, 1);
  }
  // ombre douce au pied du mur
  R(PIECE.joint, 0, 200, 144, 1);
  rect(c, melange(k(PIECE.lames[0]), k(PIECE.joint), 0.5), 0, 201, 144, 1);

  // ---- Tapis ovale (le chat se tient dessus : y = 220)
  const tapis = (rx, ry, coul) => {
    for (let y = -ry; y <= ry; y++) {
      const l = Math.round(rx * Math.sqrt(1 - (y / (ry + 0.5)) ** 2));
      R(coul, 72 - l, 220 + y, l * 2, 1);
    }
  };
  tapis(39, 8, PIECE.tapisBord);
  tapis(37, 7, PIECE.tapis);
  tapis(31, 5, PIECE.tapisBord);
  tapis(30, 4, PIECE.tapis);
  for (let x = 46; x < 100; x += 6) R(PIECE.tapisMotif, x, 220, 2, 1);
  R(PIECE.tapisMotif, 70, 218, 4, 1); R(PIECE.tapisMotif, 70, 222, 4, 1);

  // ---- Fenêtre : ciel, collines au loin, cadre, rebord
  const ciel = nuit ? ['#141a38', '#1c2448', '#26305a'] : ['#a8d8f0', '#bfe3f4', '#d6eef8'];
  for (let i = 0; i < 3; i++) rect(c, ciel[i], 53, 75 + i * 13, 38, 13);
  // limite douce entre deux bandes de ciel (tramage d'un pixel sur deux)
  for (const yb of [88, 101]) for (let x = 53; x < 91; x += 2) rect(c, ciel[yb === 88 ? 0 : 1], x + ((yb / 13) % 2), yb, 1, 1);
  if (nuit) {
    // lune et étoiles
    rect(c, '#f4f0d0', 79, 79, 6, 6); rect(c, '#f4f0d0', 78, 80, 8, 4);
    rect(c, ciel[0], 81, 79, 4, 3); rect(c, ciel[0], 82, 82, 3, 1);
    for (const [x, y] of [[57, 80], [65, 86], [58, 98], [87, 92], [68, 78], [76, 95], [62, 92]]) rect(c, '#f4f0d0', x, y, 1, 1);
  } else {
    // soleil voilé et nuages
    for (const [x, y, l] of [[57, 81, 10], [59, 79, 5], [76, 96, 12], [78, 94, 6], [80, 84, 6]]) rect(c, '#ffffff', x, y, l, 2);
  }
  // collines et un arbre au loin
  const colline = nuit ? ['#26364a', '#1e2c3e'] : ['#9cc890', '#84b47a'];
  for (let x = 53; x < 91; x++) {
    const h1 = Math.round(6 + 3 * Math.sin((x - 53) / 7));
    const h2 = Math.round(3 + 2 * Math.sin((x - 40) / 5));
    rect(c, colline[0], x, 113 - h1, 1, h1);
    rect(c, colline[1], x, 113 - h2, 1, h2);
  }
  rect(c, nuit ? '#1a2636' : '#5e9058', 60, 100, 5, 5); rect(c, nuit ? '#1a2636' : '#5e9058', 61, 98, 3, 2);
  rect(c, nuit ? '#141e2a' : '#7a5a40', 62, 105, 1, 3);
  // reflets sur la vitre (le jour)
  if (!nuit) {
    for (let i = 0; i < 5; i++) { rect(c, '#eaf8ff', 56 + i, 90 - i, 1, 1); rect(c, '#eaf8ff', 75 + i, 111 - i, 1, 1); }
  }
  // cadre, croisillons, rebord
  R(PIECE.cadre, 50, 72, 44, 3); R(PIECE.cadre, 50, 113, 44, 3);
  R(PIECE.cadre, 50, 72, 3, 44); R(PIECE.cadre, 91, 72, 3, 44);
  R(PIECE.cadre, 71, 75, 2, 38); R(PIECE.cadre, 53, 93, 38, 2);
  R(PIECE.cadreClair, 50, 72, 44, 1); R(PIECE.cadreClair, 50, 72, 1, 44);
  R(PIECE.cadreSombre, 53, 75, 38, 1); R(PIECE.cadreSombre, 53, 75, 1, 38);
  R(PIECE.cadreClair, 46, 116, 52, 2); R(PIECE.cadreSombre, 46, 118, 52, 2);
  R(PIECE.cadreSombre, 48, 120, 48, 1);

  // ---- Rideaux de part et d'autre (ils laissent la vitre dégagée)
  R(PIECE.tringle, 36, 66, 72, 1);
  R(PIECE.tringle, 35, 65, 2, 3); R(PIECE.tringle, 107, 65, 2, 3);
  for (const [x0, sens] of [[39, 1], [94, -1]]) {
    for (let y = 67; y < 128; y++) {
      // le rideau s'évase un peu vers le bas
      const l = 11 + Math.floor((y - 67) / 20);
      for (let i = 0; i < l; i++) {
        const x = sens > 0 ? x0 + i - Math.floor((y - 67) / 20) : x0 + i;
        const pli = i % 4;
        R(pli === 0 ? PIECE.rideauPli : pli === 2 ? PIECE.rideauClair : PIECE.rideau, x, y, 1, 1);
      }
    }
    R(PIECE.rideauPli, sens > 0 ? x0 - 3 : x0, 127, 14, 1); // ourlet
    for (let x = (sens > 0 ? x0 : x0 + 1); x < (sens > 0 ? x0 + 11 : x0 + 12); x += 3) R(PIECE.tringle, x, 67, 1, 1); // anneaux
  }

  // ---- Petit tableau (cadre doré, paysage) : il cache un secret, ne pas le déplacer
  R(PIECE.doré, 11, 99, 20, 17);
  R(PIECE.doréClair, 11, 99, 20, 1); R(PIECE.doréClair, 11, 99, 1, 17);
  R(PIECE.cadreSombre, 12, 115, 19, 1); R(PIECE.cadreSombre, 30, 100, 1, 16);
  rect(c, nuit ? '#3a4a6a' : '#bfe3f0', 13, 101, 16, 13);
  rect(c, nuit ? '#e8e0b0' : '#f2d060', 23, 103, 3, 3);
  rect(c, nuit ? '#2e4a3a' : '#7ab070', 13, 109, 16, 5);
  rect(c, nuit ? '#264032' : '#5e9a5a', 13, 111, 9, 3);
  R(PIECE.cadreSombre, 20, 96, 2, 3); // le clou et la ficelle
  rect(c, k(PIECE.cadreSombre), 17, 98, 8, 1);

  // ---- Lumière qui entre par la fenêtre et tombe sur le parquet
  const tache = (x, y) => {
    const t = (y - 202) / 46;                  // 0 en haut, 1 en bas de la tache
    if (t < 0 || t > 1) return false;
    const g = 56 + t * 14, d = 90 + t * 18;  // elle s'élargit et file vers la droite
    return x >= g && x <= d && !((x + y) % 2 && (t > 0.85 || x < g + 1 || x > d - 1)); // bords tramés
  };
  eclairer(c, 50, 200, 70, 50, tache, nuit ? '#a8b8f0' : '#fff4d8', nuit ? 0.16 : 0.28);

  return cv;
}

// ------------------------------------------------------------------
// Pièce de Noël (jalon 5) : la pièce habituelle + neige à la fenêtre,
// guirlande, sapin sous la fenêtre. Ton PNG la remplacera en entier.
// ------------------------------------------------------------------
function pieceNoel(nuit) {
  const cv = piece(nuit);
  const c = cv.getContext('2d');
  const blanc = nuit ? '#c8cce4' : '#ffffff';

  // Neige sur le bas de la vitre et sur le rebord
  rect(c, blanc, 53, 111, 18, 2);
  rect(c, blanc, 73, 111, 18, 2);
  rect(c, blanc, 54, 110, 6, 1);
  rect(c, blanc, 80, 110, 8, 1);
  rect(c, blanc, 47, 115, 50, 1);
  rect(c, blanc, 49, 114, 12, 1);
  rect(c, blanc, 76, 114, 14, 1);

  // Guirlande qui pend en festons sous le plafond (au-dessus de la fenêtre)
  const lumieres = ['#e05050', '#f2d060', '#6aa8e8', '#8cd08c'];
  for (let x = 0; x < 144; x++) {
    const y = 58 + Math.round(4 * Math.sin((x % 24) / 24 * Math.PI));
    rect(c, nuit ? '#2c4a3a' : '#3f7a50', x, y, 1, 2);
    if (x % 8 === 4) {
      const coul = lumieres[(x / 8 | 0) % 4];
      rect(c, coul, x, y + 2, 1, 2);
      if (nuit) { // la nuit, les ampoules brillent
        c.globalAlpha = 0.35;
        rect(c, coul, x - 1, y + 1, 3, 4);
        c.globalAlpha = 1;
      }
    }
  }

  // Sapin sous la fenêtre (centre x = 72, pied posé sur le parquet en y = 200)
  const vert = nuit ? '#2c5a44' : '#3f8a5a';
  const bord = nuit ? '#1e3e30' : '#2c6640';
  const etages = [[140, 160, 2, 9], [152, 176, 4, 13], [166, 194, 6, 16]]; // haut, bas, demi-largeur haut, bas
  for (const [haut, bas, l0, l1] of etages) {
    for (let y = haut; y < bas; y++) {
      const l = Math.round(l0 + (l1 - l0) * (y - haut) / (bas - haut));
      rect(c, bord, 72 - l, y, l * 2, 1);
      rect(c, vert, 72 - l + 1, y, l * 2 - 2, 1);
    }
  }
  rect(c, '#7a5038', 69, 194, 6, 4);           // tronc
  rect(c, '#b85a48', 65, 196, 14, 4);          // pot
  rect(c, '#d07a60', 66, 196, 12, 1);
  // Étoile
  rect(c, '#f2d060', 71, 134, 2, 6);
  rect(c, '#f2d060', 69, 136, 6, 2);
  // Boules et lumières
  const boules = [[68, 150, '#e05050'], [75, 156, '#f2d060'], [64, 166, '#6aa8e8'], [79, 170, '#e05050'],
                  [71, 175, '#f2d060'], [60, 184, '#e05050'], [83, 186, '#6aa8e8'], [70, 189, '#c890e0']];
  for (const [x, y, coul] of boules) {
    rect(c, coul, x, y, 2, 2);
    if (nuit) {
      c.globalAlpha = 0.3;
      rect(c, coul, x - 1, y - 1, 4, 4);
      c.globalAlpha = 1;
    }
  }
  return cv;
}

/** Paquet de Noël (16×16) : posé sous le sapin. */
function cadeauNoel() {
  const [cv, c] = toile(16, 16);
  ascii(c, [
    '................',
    '................',
    '.....yy..yy.....',
    '....y..yy..y....',
    '.....yyyyyy.....',
    '..kkkkkyykkkkk..',
    '..krrrryyrrrrk..',
    '..kyyyyyyyyyyk..',
    '..kkkkkyykkkkk..',
    '...krrryyrrrk...',
    '...krrryyrrrk...',
    '...kRRRyyRRRk...',
    '...krrryyrrrk...',
    '...kRRRyyRRRk...',
    '...kkkkkkkkkk...',
    '................',
  ], { k: K, r: '#d04848', R: '#b03a3a', y: '#f2d060' });
  return cv;
}

// ------------------------------------------------------------------
// Objets
// ------------------------------------------------------------------

/** Gamelle : 2 frames de 16×16 (vide, pleine). */
function gamelle() {
  const [cv, c] = toile(32, 16);
  const bleu = '#6a92c8', bleuClair = '#a2c2ec', bleuSombre = '#4a6aa0';
  for (const f of [0, 1]) {
    const ox = f * 16;
    // ombre au sol
    rect(c, 'rgba(90, 50, 30, 0.25)', ox + 2, 15, 12, 1);
    // bol : contour, flanc dégradé, rebord clair
    rect(c, K, ox + 1, 9, 14, 1);
    rect(c, K, ox + 0, 10, 1, 2); rect(c, K, ox + 15, 10, 1, 2);
    rect(c, K, ox + 1, 12, 1, 2); rect(c, K, ox + 14, 12, 1, 2);
    rect(c, K, ox + 2, 14, 12, 1);
    rect(c, bleu, ox + 1, 10, 14, 2);
    rect(c, bleu, ox + 2, 12, 12, 2);
    rect(c, bleuSombre, ox + 2, 13, 12, 1);
    rect(c, bleuClair, ox + 1, 10, 14, 1);
    rect(c, '#ffffff', ox + 3, 11, 2, 1);           // reflet
    rect(c, '#f2d060', ox + 9, 12, 2, 1);           // petite empreinte dorée
    if (f === 0) {
      rect(c, bleuSombre, ox + 2, 9, 12, 1);        // l'intérieur vide
    } else {
      // tas de croquettes de deux couleurs
      const cr = ['#b07a4a', '#d9a066', '#8a5a34'];
      [[3, 8], [5, 7], [7, 7], [9, 7], [11, 8], [4, 9], [6, 8], [8, 8], [10, 9], [12, 9], [7, 6], [9, 6]]
        .forEach(([x, y], i) => rect(c, cr[i % 3], ox + x, y, 2, 1));
      rect(c, K, ox + 6, 5, 4, 1);
    }
  }
  return cv;
}

/** Litière : 32×16. */
function litiere() {
  const [cv, c] = toile(32, 16);
  const bac = '#8fb8a4', bacClair = '#b4d6c4', bacSombre = '#6a9682';
  rect(c, 'rgba(90, 50, 30, 0.25)', 1, 15, 30, 1);
  // bac (un peu plus large en haut)
  rect(c, K, 0, 4, 32, 1);
  rect(c, K, 0, 4, 1, 10); rect(c, K, 31, 4, 1, 10);
  rect(c, K, 1, 14, 30, 1);
  rect(c, bac, 1, 5, 30, 9);
  rect(c, bacClair, 1, 5, 30, 1);
  rect(c, bacSombre, 1, 12, 30, 2);
  // sable, avec un creux d'ombre sous le rebord
  rect(c, '#ece0c4', 2, 6, 28, 3);
  rect(c, '#d8c8a6', 2, 6, 28, 1);
  for (const [x, y] of [[5, 8], [9, 7], [14, 8], [19, 7], [23, 8], [27, 7], [11, 8], [25, 7]]) rect(c, '#cbb994', x, y, 1, 1);
  // petite pelle posée sur le bord
  rect(c, '#e8826a', 26, 2, 1, 3); rect(c, '#e8826a', 25, 1, 3, 1);
  return cv;
}

/** Petit tas : 8×8. */
function tas() {
  const [cv, c] = toile(8, 8);
  ascii(c, [
    '........',
    '...kk...',
    '..kmmk..',
    '..kmmk..',
    '.kmmmmk.',
    'kmmlmmmk',
    'kmmmmlmk',
    '.kkkkkk.',
  ], { k: '#4a3020', m: '#8a6040', l: '#a87a50' });
  return cv;
}

/** Carton d'arrivée : 2 frames 32×32 (fermé, ouvert). */
function carton() {
  const [cv, c] = toile(64, 32);
  const brun = '#c8955c', fonce = '#9a6a3a', scotch = '#e8d0a0';
  for (const f of [0, 1]) {
    const ox = f * 32;
    // caisse
    rect(c, K, ox + 3, 14, 26, 18);
    rect(c, brun, ox + 4, 15, 24, 16);
    rect(c, fonce, ox + 4, 15, 24, 2);
    rect(c, fonce, ox + 15, 17, 2, 14);
    if (f === 0) {
      // couvercle fermé
      rect(c, K, ox + 2, 11, 28, 4);
      rect(c, brun, ox + 3, 12, 26, 2);
      rect(c, scotch, ox + 14, 11, 4, 4);
    } else {
      // rabats ouverts de chaque côté
      rect(c, K, ox, 8, 5, 7);
      rect(c, brun, ox + 1, 9, 3, 5);
      rect(c, K, ox + 27, 8, 5, 7);
      rect(c, brun, ox + 28, 9, 3, 5);
    }
  }
  return cv;
}

// ------------------------------------------------------------------
// Icônes d'action (16×16) et de repas (16×16)
// ------------------------------------------------------------------

function icone(lignes, palette) {
  const [cv, c] = toile(16, 16);
  ascii(c, lignes, { k: K, ...palette });
  return cv;
}

const ICONES = {
  action_nourrir: () => icone([
    '', '', '', '',
    '.....kkkkkk',
    '....kbbcbbbk',
    '...kbcbbbcbbk',
    '..kkkkkkkkkkkk',
    '..kwwwwwwwwwwk',
    '...kwwwwwwwwk',
    '....kwwwwwwk',
    '.....kkkkkk',
  ], { b: '#b07a4a', c: '#d9a066', w: '#6a8fc0' }),

  action_brosser: () => icone([
    '', '', '', '',
    '...kkkkkkkkkk',
    '..khhhhhhhhhhk',
    '..khhhhhhhhhhk',
    '..kkkkkkkkkkkk',
    '..kwkwkwkwkwkk',
    '..kwkwkwkwkwk',
    '..kwkwkwkwkwk',
    '...k.k.k.k.k',
  ], { h: '#c8955c', w: '#f0e6d0' }),

  action_jouer: () => icone([
    '', '',
    '.....kkkk',
    '....kppppk',
    '...kpqppqpk',
    '...kppqqppk',
    '...kpqppqpk',
    '...kppqqppk',
    '....kppppk',
    '.....kkkk.k',
    '..........k',
    '...........k',
    '..........k',
  ], { p: '#e88aa0', q: '#c0607a' }),

  action_lumiere: () => icone([
    '', '',
    '......kkkk',
    '.....kyyyyk',
    '....kyywyyyk',
    '....kywyyyyk',
    '....kyyyyyyk',
    '.....kyyyyk',
    '......kyyk',
    '......kggk',
    '......kggk',
    '.......kk',
  ], { y: '#f2d060', w: '#fff8d0', g: '#9a9aa8' }),

  repas_croquettes: () => icone([
    '', '', '', '',
    '....kk....kk',
    '...kcck..kcck',
    '...kcbk..kcbk',
    '....kk.kk.kk',
    '......kcck',
    '......kcbk',
    '.......kk',
  ], { b: '#b07a4a', c: '#d9a066' }),

  repas_patee: () => icone([
    '', '', '',
    '....kkkkkkkk',
    '...kggggggggk',
    '...kkkkkkkkkk',
    '...krrrrrrrrk',
    '...krwwwwwwrk',
    '...krwwwwwwrk',
    '...krrrrrrrrk',
    '...kggggggggk',
    '....kkkkkkkk',
  ], { g: '#b8b8c4', r: '#d06060', w: '#fff0e0' }),

  repas_friandise: () => icone([
    '', '', '', '',
    '....kkkk...kk',
    '...kooook.kok',
    '..kowooookook',
    '..kooooooook',
    '..kooooooook',
    '...kooook.kok',
    '....kkkk...kk',
  ], { o: '#f0a060', w: '#3b2f3a' }),
};

// ------------------------------------------------------------------
// Icônes des jauges (8×8)
// ------------------------------------------------------------------
const JAUGES = {
  jauge_faim: [
    '........',
    '.kkkk..k',
    'kowoookk',
    'kooooook',
    'koooookk',
    '.kkkk..k',
    '........',
    '........',
  ],
  jauge_bonheur: [
    '........',
    '.kk.kk..',
    'kppkppk.',
    'kpppppk.',
    '.kpppk..',
    '..kpk...',
    '...k....',
    '........',
  ],
  jauge_proprete: [
    '...k....',
    '..kbk...',
    '.kbbbk..',
    'kbwbbbk.',
    'kbbbbbk.',
    'kbbbbbk.',
    '.kbbbk..',
    '..kkk...',
  ],
  jauge_energie: [
    '....kk..',
    '...kyk..',
    '..kyk...',
    '.kyyyyk.',
    '..kkyk..',
    '..kyk...',
    '.kyk....',
    '.kk.....',
  ],
};
const PAL_JAUGES = { k: K, o: '#f0a060', w: '#fff', p: '#e8826a', b: '#7ab8e0', y: '#f2d060' };

// ------------------------------------------------------------------
// Jalon 3 : pelote, bulles de pensée, réglages, point laser
// ------------------------------------------------------------------

/**
 * Pelote : 4 frames de 16×16 (64×16). La pelote est posée en bas de la frame.
 * 0 = au repos · 1 et 2 = elle roule (alternées) · 3 = déroulée (le fil traîne)
 */
function pelote() {
  const [cv, c] = toile(64, 16);
  const pal = { k: K, p: '#e88aa0', q: '#c0607a', f: '#c0607a' };
  const boule = (ox, motif) => ascii(c, [
    '..kkkk..',
    '.k' + motif[0] + 'k.',
    'k' + motif[1] + 'k',
    'k' + motif[2] + 'k',
    'k' + motif[3] + 'k',
    'k' + motif[4] + 'k',
    '.k' + motif[5] + 'k.',
    '..kkkk..',
  ], pal, ox + 4, 8);
  // fils dessinés différemment selon la frame (impression de rotation)
  boule(0, ['pqpp', 'ppqqpp', 'pqppqp', 'ppqqpp', 'pqppqp', 'ppqp']);
  boule(16, ['qppq', 'pqppqp', 'qppqpp', 'pqppqp', 'qppqpp', 'pqpp']);
  boule(32, ['ppqp', 'qppqpp', 'pqqppq', 'qppqpp', 'pqqppq', 'qppp']);
  // déroulée : une pelote plus petite + un fil qui serpente vers la gauche
  ascii(c, [
    '..........kkk...',
    '.........kpqpk..',
    '.........kqppk..',
    '.ff..ff..kpqpk..',
    'f..ff..fff.kkk..',
  ], pal, 48, 11);
  return cv;
}

/** Cadre de bulle de pensée : 24×24. L'icône (12×12) se pose en (6, 3). Queue en bas à gauche. */
function bulle() {
  const [cv, c] = toile(24, 24);
  ascii(c, [
    '...kkkkkkkkkkkkkkkkk....',
    '..kwwwwwwwwwwwwwwwwwk...',
    '.kwwwwwwwwwwwwwwwwwwwk..',
    'kwwwwwwwwwwwwwwwwwwwwwk.',
    'kwwwwwwwwwwwwwwwwwwwwwk.',
    'kwwwwwwwwwwwwwwwwwwwwwk.',
    'kwwwwwwwwwwwwwwwwwwwwwk.',
    'kwwwwwwwwwwwwwwwwwwwwwk.',
    'kwwwwwwwwwwwwwwwwwwwwwk.',
    'kwwwwwwwwwwwwwwwwwwwwwk.',
    'kwwwwwwwwwwwwwwwwwwwwwk.',
    'kwwwwwwwwwwwwwwwwwwwwwk.',
    'kwwwwwwwwwwwwwwwwwwwwwk.',
    'kwwwwwwwwwwwwwwwwwwwwwk.',
    'kwwwwwwwwwwwwwwwwwwwwwk.',
    '.kwwwwwwwwwwwwwwwwwwwk..',
    '..kwwwwwwwwwwwwwwwwwk...',
    '...kkkkkkkkkkkkkkkkk....',
    '...kkk..................',
    '..kwwwk.................',
    '...kkk..................',
    '.kk.....................',
    'kwwk....................',
    '.kk.....................',
  ], { k: K, w: '#fffaf0' });
  return cv;
}

/** Icônes des bulles : 12×12. */
const BULLES = {
  bulle_faim: [ // un petit poisson
    '', '', '',
    '..kkkk....k.',
    '.kooowk..kk.',
    'kokooook.kok',
    'koooooookook',
    '.kooooook.kk',
    '..kkkkk...k.',
  ],
  bulle_triste: [ // petit nuage gris qui pleut
    '', '',
    '....kkk.....',
    '..kkgggkk...',
    '.kgggggggkk.',
    'kgggggggggk.',
    '.kkkkkkkkk..',
    '..b...b..b..',
    '....b...b...',
    '..b...b.....',
  ],
  bulle_sale: [ // nuage d'odeur et une mouche
    '........kk..',
    '.......kwwk.',
    '..v.....kk..',
    '...v..v.....',
    '..v..v..v...',
    '...v..v..v..',
    '..v..v..v...',
    '.....v..v...',
    '........v...',
  ],
  bulle_fatigue: [ // croissant de lune
    '', '',
    '.....kkk....',
    '...kkyyk....',
    '..kyyyk.....',
    '..kyyk......',
    '..kyyk......',
    '..kyyyk.....',
    '...kkyyk....',
    '.....kkk....',
  ],
  bulle_coeur: [
    '', '',
    '..kk...kk...',
    '.kppk.kppk..',
    'kppwpkppppk.',
    'kpwpppppppk.',
    '.kppppppk...',
    '..kpppppk...',
    '...kpppk....',
    '....kpk.....',
    '.....k......',
  ],
  bulle_jouer: [ // une pelote
    '', '',
    '....kkkk....',
    '...kpqppk...',
    '..kppqqppk..',
    '..kqppqppk..',
    '..kppqqppk..',
    '..kpqppqpk..',
    '...kppqpk...',
    '....kkkk.qq.',
  ],
};
const PAL_BULLES = { k: K, o: '#f0a060', w: '#fff', g: '#a8a8b8', b: '#6a8fc0', v: '#8cb070', y: '#f2d060', p: '#e8826a', q: '#c0607a' };

/** Roue des réglages : 12×12. */
function reglages() {
  const [cv, c] = toile(12, 12);
  ascii(c, [
    '.....kk.....',
    '..k.kggk.k..',
    '.kgkggggkgk.',
    '..kggkkggk..',
    '.kggk..kggk.',
    'kggk....kggk',
    'kggk....kggk',
    '.kggk..kggk.',
    '..kggkkggk..',
    '.kgkggggkgk.',
    '..k.kggk.k..',
    '.....kk.....',
  ], { k: K, g: '#a89080' });
  return cv;
}

/** Point du laser : 2 frames de 8×8 (il « pulse »). */
function laser() {
  const [cv, c] = toile(16, 8);
  const pal = { r: '#ff2a3a', h: '#ff8a90', w: '#fff0f0' };
  ascii(c, ['', '', '...hh', '..hrrh', '..hrwh', '...hh'], pal, 0, 0);
  ascii(c, ['', '..hhh', '.hhrrh', '.hrrwrh', '.hrrrrh', '..hrrh', '...hh'], pal, 8, 0);
  return cv;
}

// ------------------------------------------------------------------
// Jalon 4 : accessoires (16×16, centre (8,8) posé sur l'ancre), jouets, déco, icônes
// ------------------------------------------------------------------

function dessin16(lignes, palette) {
  const [cv, c] = toile(16, 16);
  ascii(c, lignes, { k: K, ...palette });
  return cv;
}

const ACCESSOIRES = {
  // posé sur l'ancre « tete » (haut du crâne)
  acc_noeud: () => dessin16([
    '', '', '', '', '',
    '...kkk.....kkk..',
    '..kpppk...kpppk.',
    '..kppppkkkppppk.',
    '..kpppqkqkqpppk.',
    '..kppppkkkppppk.',
    '..kpppk...kpppk.',
    '...kkk.....kkk..',
  ], { p: '#f2a0c0', q: '#d0608a' }),
  // posé sur l'ancre « cou »
  acc_collier: () => dessin16([
    '', '', '', '', '', '', '',
    '...kkkkkkkkkkk..',
    '...krrrrrrrrrk..',
    '...kkkkkkykkkk..',
    '.......kyyk.....',
    '......kyyyyk....',
    '.......kkkk.....',
  ], { r: '#d04848', y: '#f2d060' }),
  // posé sur l'ancre « tete » : le bord du bonnet descend un peu sous le crâne
  acc_bonnet: () => dessin16([
    '',
    '.......kk.......',
    '......kwwk......',
    '.......kk.......',
    '.....kkkkkk.....',
    '....krrrrrrk....',
    '...krrrrrrrrk...',
    '...krrrrrrrrk...',
    '..krrrrrrrrrrk..',
    '..kwwwwwwwwwwk..',
    '..kwwwwwwwwwwk..',
    '..kkkkkkkkkkkk..',
  ], { r: '#d04848', w: '#f6f0e6' }),
  // jalon 5 — sur l'ancre « tete » : les bois partent du haut du crâne (ligne 8-9)
  acc_renne: () => dessin16([
    '',
    '..k.k......k.k..',
    '..kbk.k..k.kbk..',
    '...kbkbk.kbkbk..',
    '....kbbk.kbbk...',
    '...kbbk...kbbk..',
    '...kbk.....kbk..',
    '...kbk.....kbk..',
    '....k.......k...',
  ], { b: '#a07048' }),
  // jalon 5 — chapeau pointu de Nouvel An, posé sur la tête
  acc_chapeau: () => dessin16([
    '.......ww.......',
    '......wwww......',
    '.......kk.......',
    '......kbbk......',
    '......kyyk......',
    '.....kbbbbk.....',
    '.....kyyyyk.....',
    '....kbbbbbbk....',
    '....kyyyyyyk....',
    '...kkkkkkkkkk...',
  ], { b: '#6aa8e8', y: '#f2d060', w: '#e8826a' }),
};

/** Jouet : 4 frames de 16×16 (posé, roule A, roule B, dérangé). Lignes calées en bas. */
function jouet(frames, palette) {
  const [cv, c] = toile(64, 16);
  frames.forEach((lignes, f) => ascii(c, lignes, { k: K, ...palette }, f * 16, 16 - lignes.length));
  return cv;
}

const JOUETS = {
  jouet_souris: () => jouet([
    ['....kk......', '...kpk......', '..kggggk...', '.kgggggkk..', 'kgggggggkrr', '.kkkkkkk..r'],
    ['....kk......', '...kpk......', '..kggggk..r', '.kgggggkkr.', 'kgggggggk..', '.kkkkkkk...'],
    ['....kk......', '...kpk......', '..kggggk...', '.kgggggkk..', 'kgggggggkr.', '.kkkkkkk.rr'],
    // dérangée : sur le dos, les pattes en l'air
    ['..k.k.k.....', '.kgggggk....', 'kgggggggkrr.', '.kpgggkk..r.', '..kkkk......'],
  ].map((f) => f.map((l) => '..' + l)), { g: '#a8a8b8', p: '#f2a0b0', r: '#e88a9a' }),

  jouet_balle: () => jouet([
    ['...kkkk', '..krrrrk', '.krwwrrrk', '.krrwwrrk', '.krrrwwrk', '..krrrrk', '...kkkk'],
    ['...kkkk', '..krwwrk', '.krrwwrrk', '.krrrrrrk', '.kwwrrrrk', '..krrrrk', '...kkkk'],
    ['...kkkk', '..krrrrk', '.krrrrwwk', '.krrrwwrk', '.krrrrrrk', '..kwwrrk', '...kkkk'],
    ['...kkkk', '..krrrrk', '.krwwrrrk', '.krrwwrrk', '.krrrwwrk', '..krrrrk', '...kkkk'],
  ].map((f) => f.map((l) => '....' + l)), { r: '#e05050', w: '#f6f0e6' }),

  jouet_plume: () => jouet([
    ['.........bb.', '........bbbb', '.......bbbb.', '..kkkkkbbb..', 'kkk.........'],
    ['........bb..', '.......bbbb.', '.......bbb..', '..kkkkkbbb..', 'kkk.........'],
    ['..........b.', '........bbbb', '.......bbbbb', '..kkkkkbb...', 'kkk.........'],
    // dérangée : plumes éparpillées
    ['..b.....b...', '.......b..b.', '..kkkkk.....', 'kkk...b..b..'],
  ].map((f) => f.map((l) => '..' + l)), { b: '#6ab0e0' }),
};

const DECO = {
  // 32×16, posé sur le parquet ; le chat dort dessus
  deco_coussin: () => {
    const [cv, c] = toile(32, 16);
    const tissu = '#7ab0a0', clair = '#a2d0c0', sombre = '#5a8e80', passepoil = '#f2d060';
    rect(c, 'rgba(90, 50, 30, 0.25)', 3, 15, 26, 1);
    // coussin bombé : ovale avec contour
    for (let y = 0; y < 11; y++) {
      const t = (y - 5) / 5.5;
      const l = Math.round(15 * Math.sqrt(1 - t * t * 0.55));
      rect(c, K, 16 - l - 1, 4 + y, l * 2 + 2, 1);
      rect(c, y < 3 ? clair : y > 7 ? sombre : tissu, 16 - l, 4 + y, l * 2, 1);
    }
    rect(c, K, 4, 3, 24, 1);
    // passepoil doré tout autour du dessus, et boutons capitonnés
    rect(c, passepoil, 3, 9, 26, 1);
    for (const x of [9, 16, 23]) { rect(c, sombre, x - 1, 6, 3, 1); rect(c, '#3e6a5e', x, 6, 1, 1); }
    // pompons aux coins
    rect(c, passepoil, 0, 8, 2, 2); rect(c, passepoil, 30, 8, 2, 2);
    return cv;
  },
  // 16×32, contre le mur
  deco_plante: () => {
    const [cv, c] = toile(16, 32);
    ascii(c, [
      '......kk........',
      '.....kllk...kk..',
      '..kk.kglk..kllk.',
      '.kllkkgglk.kglk.',
      '.kglkkggglkkggk.',
      '..kggkkgggkkgk..',
      '...kgggkggggk.kk',
      '.kk.kggggggk.kllk',
      'klgk.kgggddkkglk',
      'kggdk.kgddddggk.',
      '.kgdddkgdddggk..',
      '..kkdddddddkk...',
      '....kkddddk.....',
      '......kdk.......',
      '......kdk.......',
      '......kdk.......',
    ], { k: K, l: '#9ad07e', g: '#6aa860', d: '#4a8448' }, 0, 6);
    // pot en terre cuite : rebord, dégradé, ombre à droite
    rect(c, K, 2, 21, 12, 1);
    rect(c, K, 1, 22, 14, 3);
    rect(c, '#e0956a', 2, 22, 12, 2);
    rect(c, '#f2b08a', 2, 22, 12, 1);
    rect(c, '#5a3a28', 3, 21, 10, 1);                  // la terre
    rect(c, K, 2, 25, 12, 7);
    rect(c, '#c8784a', 3, 25, 10, 6);
    rect(c, '#d88a5c', 3, 25, 3, 6);                   // lumière à gauche
    rect(c, '#a85e38', 11, 25, 2, 6);                  // ombre à droite
    rect(c, '#a85e38', 3, 30, 10, 1);
    return cv;
  },
  // 32×64, contre le mur ; plateforme du haut : ligne 12 = là où se posent ses pattes
  deco_arbre: () => {
    const [cv, c] = toile(32, 64);
    const sisal = '#d8c090', sisalF = '#b89c68', sisalC = '#ecd8aa';
    const moquette = '#a88cc0', moqC = '#c4aad8', moqF = '#866aa2';
    // poteau en corde : spires en biais
    rect(c, K, 12, 12, 8, 47);
    rect(c, sisal, 13, 12, 6, 47);
    for (let y = 12; y < 59; y++) {
      rect(c, sisalF, 13 + ((y * 2) % 6), y, 1, 1);
      if (y % 3 === 0) rect(c, sisalF, 13, y, 6, 1);
    }
    rect(c, sisalC, 13, 12, 1, 47);
    rect(c, sisalF, 18, 12, 1, 47);
    // une plateforme de moquette : dessus clair, tranche sombre, contour
    const plateau = (x, y, l, h) => {
      rect(c, K, x, y, l, h);
      rect(c, moquette, x + 1, y + 1, l - 2, h - 2);
      rect(c, moqC, x + 1, y, l - 2, 1);
      rect(c, moqF, x + 1, y + h - 2, l - 2, 1);
      for (let i = x + 2; i < x + l - 2; i += 3) rect(c, moqC, i, y + 1, 1, 1); // poils
    };
    plateau(1, 57, 30, 7);     // socle
    plateau(16, 34, 15, 5);    // plateforme du milieu
    plateau(2, 12, 28, 6);     // perchoir (ligne 12 = le dessus)
    // petit pompon qui pend
    rect(c, K, 26, 18, 1, 8);
    rect(c, K, 24, 25, 5, 5);
    rect(c, '#e88aa0', 25, 26, 3, 3);
    rect(c, '#f6b8c8', 25, 26, 1, 1);
    return cv;
  },
};

const ICONES_J4 = {
  // livre (album)
  album: [
    '............',
    '.kkkkkkkkkk.',
    '.kppppppppk.',
    '.kpkkkkkkpk.',
    '.kpkwwwwkpk.',
    '.kpkwwwwkpk.',
    '.kpkkkkkkpk.',
    '.kppppppppk.',
    '.kppppppppk.',
    '.kpppppppkk.',
    '.kkkkkkkkk..',
    '............',
  ],
  // coffre
  coffre: [
    '............',
    '..kkkkkkkk..',
    '.kbbbbbbbbk.',
    '.kbbbbbbbbk.',
    'kkkkkyykkkkk',
    'kbbbbyybbbbk',
    'kbbbbkkbbbbk',
    'kbbbbbbbbbbk',
    'kbbbbbbbbbbk',
    'kkkkkkkkkkkk',
    '............',
    '............',
  ],
};
const PAL_ICONES_J4 = { k: K, p: '#e8826a', w: '#f6ead8', b: '#b8885a', y: '#f2d060' };

/** Tous les générateurs, par identifiant de visuel. */
export const GENERATEURS = {
  piece_jour: () => piece(false),
  piece_nuit: () => piece(true),
  piece_noel_jour: () => pieceNoel(false),
  piece_noel_nuit: () => pieceNoel(true),
  cadeau_noel: cadeauNoel,
  gamelle,
  litiere,
  tas,
  carton,
  pelote,
  bulle,
  reglages,
  laser,
  ...ACCESSOIRES,
  ...JOUETS,
  ...DECO,
  ...Object.fromEntries(Object.entries(ICONES_J4).map(([id, lignes]) => [id, () => {
    const [cv, c] = toile(12, 12);
    ascii(c, lignes, PAL_ICONES_J4);
    return cv;
  }])),
  ...ICONES,
  ...Object.fromEntries(Object.entries(BULLES).map(([id, lignes]) => [id, () => {
    const [cv, c] = toile(12, 12);
    ascii(c, lignes, PAL_BULLES);
    return cv;
  }])),
  ...Object.fromEntries(Object.entries(JAUGES).map(([id, lignes]) => [id, () => {
    const [cv, c] = toile(8, 8);
    ascii(c, lignes, PAL_JAUGES);
    return cv;
  }])),
};
