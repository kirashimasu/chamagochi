/*
  simulation.js — l'évolution des jauges avec le temps.

  Le temps passe EN VRAI, même appli fermée. On garde dans la sauvegarde
  l'heure du dernier calcul (etat.derniereMaj). À chaque frame, et à chaque
  réouverture, on calcule le temps écoulé depuis et on fait évoluer les jauges.

  Deux régimes :
  - en jeu (petits pas de temps) : les jauges peuvent descendre jusqu'à 0 ;
  - hors ligne (gros trou, appli fermée ou en arrière-plan) : on compte au
    maximum 12 h, et l'absence ne fait jamais descendre une jauge sous le
    plancher (30). Après un week-end, le chat est juste un peu boudeur.
*/

import { CONFIG } from './config.js';

const J = CONFIG.jauges;
const H = 3600 * 1000; // une heure en ms

const borner = (v) => Math.max(0, Math.min(100, v));

/** Le chat dort-il ? (lumière éteinte ou sieste spontanée) */
export function dort(etat) {
  return !etat.lumiere || etat.dortSeul;
}

/** Fait évoluer l'état sur une durée (en heures), sans plancher. */
function evoluer(etat, h) {
  const g = etat.jauges;
  const b = J.baisseParHeure;
  const s = J.sommeil;
  const enSommeil = dort(etat);

  g.faim = borner(g.faim - b.faim * h * (enSommeil ? s.facteurFaim : 1));
  g.bonheur = borner(g.bonheur - b.bonheur * h * (enSommeil ? s.facteurBonheur : 1));
  g.proprete = borner(g.proprete - (b.proprete + etat.tas * CONFIG.litiere.baisseParTas) * h);

  if (!etat.lumiere) g.energie = borner(g.energie + s.recupParHeure * h);
  else if (etat.dortSeul) g.energie = borner(g.energie + s.recupSieste * h);
  else g.energie = borner(g.energie - b.energie * h);

  // Sieste spontanée (avec un écart entre endormissement et réveil, pour ne pas clignoter)
  if (!etat.dortSeul && etat.lumiere && g.energie < s.siesteSous) etat.dortSeul = true;
  if (etat.dortSeul && g.energie >= s.reveilSieste) etat.dortSeul = false;

  // Petits tas dans la litière
  const L = CONFIG.litiere;
  etat.tasCompteur += h;
  while (etat.tasCompteur >= L.intervalleHeures && etat.tas < L.max) {
    etat.tas += 1;
    etat.tasCompteur -= L.intervalleHeures;
  }
  if (etat.tas >= L.max) etat.tasCompteur = Math.min(etat.tasCompteur, L.intervalleHeures);
}

/**
 * Avance l'état jusqu'à l'heure « maintenant » (ms).
 * @returns {{ horsLigne: boolean, heures: number }} ce qui s'est passé
 */
export function avancer(etat, maintenant) {
  const ecart = maintenant - etat.derniereMaj;
  etat.derniereMaj = maintenant;
  // Écart négatif : l'horloge a reculé (debug « heure réelle »). On ignore.
  if (!(ecart > 0)) return { horsLigne: false, heures: 0 };

  const heures = ecart / H;
  const horsLigne = ecart > J.horsLigne.seuilMinutes * 60 * 1000;

  if (!horsLigne) {
    evoluer(etat, heures);
    return { horsLigne, heures };
  }

  // --- Hors ligne : durée plafonnée, et plancher pour chaque jauge ---
  const avant = { ...etat.jauges };
  let reste = Math.min(heures, J.horsLigne.maxHeures);
  while (reste > 0) {            // par tranches de 15 min, pour que siestes et tas
    const pas = Math.min(reste, 0.25); // tombent au bon moment
    evoluer(etat, pas);
    reste -= pas;
  }
  for (const k of Object.keys(etat.jauges)) {
    const plancher = Math.min(avant[k], J.horsLigne.plancher);
    etat.jauges[k] = Math.max(etat.jauges[k], plancher);
  }
  return { horsLigne, heures };
}

/** Humeur du chat, déduite des jauges (dans l'ordre de priorité). */
export function humeur(etat) {
  const g = etat.jauges;
  const s = J.seuils;
  if (dort(etat)) return 'dort';
  if (g.faim < s.affame) return 'affame';
  if (g.energie < s.fatigue) return 'fatigue';
  if (g.proprete < s.sale) return 'sale';
  if (g.bonheur < s.triste) return 'triste';
  return 'content';
}

/** Clé du jour (heure du jeu), ex. « 2026-12-24 ». */
export function cleJour(date) {
  const z = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${z(date.getMonth() + 1)}-${z(date.getDate())}`;
}

/** Ajoute à une jauge, borné entre 0 et 100. */
export function ajouter(etat, jauge, valeur) {
  etat.jauges[jauge] = borner(etat.jauges[jauge] + valeur);
}
