/*
  sprites.js — chargement des sprites du chat + animation.

  Pour chaque race et chaque animation, on essaie de charger
    assets/sprites/<race>/<animation>.png
  - s'il existe (et fait 32 px de haut) : on l'utilise, nombre de frames = largeur / 32 ;
  - sinon : on génère le placeholder (placeholders.js).
  Aucun code à changer quand Kilian livre un PNG.

  Ancres des accessoires (SPRITES.md §3) — pour chaque frame, deux points :
  « tete » (haut du crâne) et « cou ». Ordre de priorité :
    1. assets/sprites/<race>/ancres.json   exceptions propres à une race
    2. assets/sprites/ancres.json          ancres communes à toutes les races
    3. ancres calculées par le placeholder (secours, tant que rien n'est placé)
  Un placeholder utilise toujours ses propres ancres (calculées).
  Les deux fichiers sont écrits par l'outil visuel : tools/ancres.html.
*/

import { CONFIG } from './config.js';
import { genererBande } from './placeholders.js';
import { dessiner as dessinerVisuel } from './visuels.js';

const T = CONFIG.sprites.taille;
let description = null; // contenu de chat.json, chargé une fois

/** Charge chat.json (durées, boucles, nombre de frames prévu). */
export async function chargerDescription() {
  if (!description) {
    const rep = await fetch(CONFIG.sprites.description);
    description = await rep.json();
  }
  return description;
}

function chargerImage(src) {
  if (!CONFIG.fichiersPerso) return Promise.resolve(null); // pas de fichiers perso : on ne cherche rien
  return new Promise((ok) => {
    const img = new Image();
    img.onload = () => ok(img);
    img.onerror = () => ok(null);
    img.src = src;
  });
}

/** Lit un JSON (null s'il n'existe pas ou est illisible). */
export async function lireJson(url) {
  if (!CONFIG.fichiersPerso) return null;
  try {
    const rep = await fetch(url, { cache: 'no-cache' });
    if (!rep.ok) return null;
    return await rep.json();
  } catch {
    return null;
  }
}

let ancresCommunes = null;
/** Ancres communes (assets/sprites/ancres.json), chargées une fois. */
export function chargerAncresCommunes() {
  if (!ancresCommunes) ancresCommunes = lireJson(`${CONFIG.sprites.dossier}/ancres.json`).then((j) => j || {});
  return ancresCommunes;
}

/**
 * Ancres d'une animation, frame par frame.
 * @param exceptions  ancres de la race (ou {})  @param communes  ancres communes (ou {})
 * @param secours     ancres calculées par le placeholder (une par frame)
 */
export function resoudreAncres(animId, frames, exceptions, communes, secours) {
  const liste = [];
  for (let i = 0; i < frames; i++) {
    const r = (exceptions[animId] || [])[i] || {};
    const c = (communes[animId] || [])[i] || {};
    const s = secours[i % secours.length] || {};
    liste.push({ tete: r.tete || c.tete || s.tete, cou: r.cou || c.cou || s.cou });
  }
  return liste;
}

const cacheRaces = new Map();

/**
 * Charge toutes les animations d'une race.
 * @returns {Promise<{race: string, anims: Map<string, object>}>}
 */
export async function chargerChat(race) {
  if (cacheRaces.has(race)) return cacheRaces.get(race);
  const promesse = (async () => {
    const desc = await chargerDescription();
    const communes = await chargerAncresCommunes();
    const exceptions = (await lireJson(`${CONFIG.sprites.dossier}/${race}/ancres.json`)) || {};
    const anims = new Map();
    await Promise.all(desc.animations.map(async (a) => {
      const img = await chargerImage(`${CONFIG.sprites.dossier}/${race}/${a.id}.png`);
      let image, frames, source, ancres;
      if (img && img.height === T && img.width % T === 0 && img.width > 0) {
        image = img;
        frames = img.width / T;
        source = 'png';
        const secours = genererBande(race, a.id, a.frames).ancres;
        ancres = resoudreAncres(a.id, frames, exceptions, communes, secours);
      } else {
        if (img) console.warn(`[sprites] ${race}/${a.id}.png ignoré : il doit faire ${T} px de haut et une largeur multiple de ${T}.`);
        frames = a.frames;
        image = genererBande(race, a.id, frames);
        source = 'placeholder';
        ancres = image.ancres;
      }
      // Durée par frame : un nombre, ou une liste (complétée avec la dernière valeur)
      const d = Array.isArray(a.duree) ? a.duree : [a.duree];
      const durees = Array.from({ length: frames }, (_, i) => d[Math.min(i, d.length - 1)] || 150);
      anims.set(a.id, { id: a.id, image, frames, durees, boucle: !!a.boucle, source, ancres });
    }));
    return { race, anims };
  })();
  cacheRaces.set(race, promesse);
  return promesse;
}

/**
 * Joue les animations d'un chat chargé.
 * Usage : const a = new Animateur(chat); a.jouer('marche'); a.maj(dt); a.dessiner(ctx, x, y, miroir);
 */
export class Animateur {
  constructor(chat) {
    this.chat = chat;
    this.jouer('idle_assis');
  }

  /**
   * Lance une animation. Si elle tourne déjà, ne la relance pas (sauf forcer).
   * surFin : appelée à la fin d'une animation sans boucle.
   */
  jouer(id, { forcer = false, surFin = null } = {}) {
    if (!forcer && this.id === id) return;
    this.id = id;
    this.anim = this.chat.anims.get(id) || this.chat.anims.get('idle_assis');
    this.frame = 0;
    this.temps = 0;
    this.fini = false;
    this.surFin = surFin;
  }

  maj(dt) {
    const a = this.anim;
    if (this.fini) return;
    this.temps += dt;
    while (this.temps >= a.durees[this.frame]) {
      this.temps -= a.durees[this.frame];
      if (this.frame + 1 < a.frames) {
        this.frame++;
      } else if (a.boucle) {
        this.frame = 0;
      } else {
        this.fini = true;
        this.temps = 0;
        if (this.surFin) this.surFin(this);
        break;
      }
    }
  }

  /**
   * Dessine le chat. (x, y) = point de référence : milieu du bas de la frame (les pattes).
   * miroir = true → le chat regarde à gauche (accessoires compris).
   * accessoires = [{ place: 'tete' | 'cou', visuel: 'acc_noeud' }, …] : le centre (8, 8)
   * de l'image de l'accessoire (16×16) est posé sur l'ancre de la frame.
   */
  dessiner(ctx, x, y, miroir = false, accessoires = null) {
    const a = this.anim;
    const sx = this.frame * T;
    x = Math.round(x);
    y = Math.round(y);
    // On dessine toujours « tourné vers la droite » autour de x ; le miroir retourne le tout.
    ctx.save();
    ctx.translate(x, 0);
    if (miroir) ctx.scale(-1, 1);
    ctx.drawImage(a.image, sx, 0, T, T, -T / 2, y - T, T, T);
    if (accessoires && a.ancres) {
      const anc = a.ancres[this.frame] || a.ancres[0];
      for (const acc of accessoires) {
        const p = anc && anc[acc.place];
        if (p) dessinerVisuel(ctx, acc.visuel, -T / 2 + p[0] - 8, y - T + p[1] - 8);
      }
    }
    ctx.restore();
  }
}
