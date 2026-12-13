/*
  visuels.js — décor, objets et icônes (tout sauf le chat).

  Même principe que pour le chat : pour chaque visuel, on essaie de charger le
  PNG de Kilian ; s'il manque (ou n'a pas la bonne taille), on prend le
  placeholder dessiné en code. Liste et tailles : SPRITES.md §5.
*/

import { CONFIG } from './config.js';

import { GENERATEURS } from './placeholders-decor.js';

// id → [chemin du PNG, largeur d'UNE frame, hauteur]
// (un PNG peut contenir plusieurs frames côte à côte, comme la gamelle vide/pleine)
const LISTE = {
  piece_jour: ['assets/decor/piece_jour.png', 144, 320],
  piece_nuit: ['assets/decor/piece_nuit.png', 144, 320],
  gamelle: ['assets/decor/gamelle.png', 16, 16],
  litiere: ['assets/decor/litiere.png', 32, 16],
  tas: ['assets/decor/tas.png', 8, 8],
  carton: ['assets/decor/carton.png', 32, 32],
  action_nourrir: ['assets/ui/action_nourrir.png', 16, 16],
  action_brosser: ['assets/ui/action_brosser.png', 16, 16],
  action_jouer: ['assets/ui/action_jouer.png', 16, 16],
  action_lumiere: ['assets/ui/action_lumiere.png', 16, 16],
  repas_croquettes: ['assets/ui/repas_croquettes.png', 16, 16],
  repas_patee: ['assets/ui/repas_patee.png', 16, 16],
  repas_friandise: ['assets/ui/repas_friandise.png', 16, 16],
  jauge_faim: ['assets/ui/jauge_faim.png', 8, 8],
  jauge_bonheur: ['assets/ui/jauge_bonheur.png', 8, 8],
  jauge_proprete: ['assets/ui/jauge_proprete.png', 8, 8],
  jauge_energie: ['assets/ui/jauge_energie.png', 8, 8],
  // jalon 3
  pelote: ['assets/decor/pelote.png', 16, 16],
  laser: ['assets/decor/laser.png', 8, 8],
  reglages: ['assets/ui/reglages.png', 12, 12],
  bulle: ['assets/ui/bulle.png', 24, 24],
  bulle_faim: ['assets/ui/bulle_faim.png', 12, 12],
  bulle_triste: ['assets/ui/bulle_triste.png', 12, 12],
  bulle_sale: ['assets/ui/bulle_sale.png', 12, 12],
  bulle_fatigue: ['assets/ui/bulle_fatigue.png', 12, 12],
  bulle_coeur: ['assets/ui/bulle_coeur.png', 12, 12],
  bulle_jouer: ['assets/ui/bulle_jouer.png', 12, 12],
  // jalon 4
  album: ['assets/ui/album.png', 12, 12],
  coffre: ['assets/ui/coffre.png', 12, 12],
  acc_noeud: ['assets/accessoires/noeud.png', 16, 16],
  acc_collier: ['assets/accessoires/collier.png', 16, 16],
  acc_bonnet: ['assets/accessoires/bonnet.png', 16, 16],
  jouet_souris: ['assets/decor/jouet_souris.png', 16, 16],
  jouet_balle: ['assets/decor/jouet_balle.png', 16, 16],
  jouet_plume: ['assets/decor/jouet_plume.png', 16, 16],
  deco_coussin: ['assets/decor/deco_coussin.png', 32, 16],
  deco_plante: ['assets/decor/deco_plante.png', 16, 32],
  deco_arbre: ['assets/decor/deco_arbre.png', 32, 64],
  // jalon 5
  piece_noel_jour: ['assets/decor/piece_noel_jour.png', 144, 320],
  piece_noel_nuit: ['assets/decor/piece_noel_nuit.png', 144, 320],
  cadeau_noel: ['assets/decor/cadeau_noel.png', 16, 16],
  acc_renne: ['assets/accessoires/renne.png', 16, 16],
  acc_chapeau: ['assets/accessoires/chapeau.png', 16, 16],
};

/**
 * Identifiant de visuel d'un objet de CONFIG.objets
 * (accessoire → acc_<id>, jouet → jouet_<id> sauf la pelote, déco → deco_<id>).
 */
export function visuelObjet(id, type) {
  if (type === 'accessoire') return 'acc_' + id;
  if (type === 'deco') return 'deco_' + id;
  return id === 'pelote' ? 'pelote' : 'jouet_' + id;
}

const charges = new Map(); // id → { image, l, h, frames, source }
let promesse = null;

function chargerImage(src) {
  if (!CONFIG.fichiersPerso) return Promise.resolve(null); // pas de fichiers perso : on ne cherche rien
  return new Promise((ok) => {
    const img = new Image();
    img.onload = () => ok(img);
    img.onerror = () => ok(null);
    img.src = src;
  });
}

/** Charge tous les visuels (une seule fois). */
export function chargerVisuels() {
  if (!promesse) {
    promesse = Promise.all(Object.entries(LISTE).map(async ([id, [chemin, l, h]]) => {
      const img = await chargerImage(chemin);
      if (img && img.height === h && img.width % l === 0 && img.width > 0) {
        charges.set(id, { image: img, l, h, frames: img.width / l, source: 'png' });
      } else {
        if (img) console.warn(`[visuels] ${chemin} ignoré : attendu ${l} px de large (ou un multiple) × ${h} px de haut.`);
        const cv = GENERATEURS[id]();
        charges.set(id, { image: cv, l, h, frames: cv.width / l, source: 'placeholder' });
      }
    }));
  }
  return promesse;
}

/** Infos d'un visuel chargé. */
export function visuel(id) {
  return charges.get(id);
}

/** Dessine un visuel, coin haut-gauche en (x, y). */
export function dessiner(ctx, id, x, y, frame = 0) {
  const v = charges.get(id);
  if (!v) return;
  const f = Math.min(frame, v.frames - 1);
  ctx.drawImage(v.image, f * v.l, 0, v.l, v.h, Math.round(x), Math.round(y), v.l, v.h);
}
