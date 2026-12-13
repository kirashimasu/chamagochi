/*
  progression.js — jours ensemble, déblocages, souvenirs de l'album.

  - Jours ensemble : jour 1 = le jour de l'adoption (jours du calendrier, même
    sans ouvrir l'appli).
  - Déblocages : la liste des objets et leur jour est dans CONFIG.objets.
  - Souvenirs : pris automatiquement à certains moments (premier câlin…).
    La scène de jeu prend la « photo » ; ici on ne garde que les règles.
    Les légendes ci-dessous sont modifiables librement ({nom} = prénom du chat).
*/

import { CONFIG } from './config.js';

export const LEGENDES = {
  adoption: "L'arrivée de {nom} à la maison",
  premier_calin: 'Premier câlin',
  premier_repas: 'Premier repas',
  premiere_friandise: 'Première friandise',
  premier_brossage: 'Premier brossage',
  premiere_griffe: 'Premier coup de griffe (bien mérité)',
  premiere_nuit: 'Première nuit',
  premier_laser: 'Première chasse au laser',
  premiere_betise: 'Première bêtise',
  perche: 'Tout là-haut !',
  jour_7: 'Une semaine ensemble',
  jour_14: 'Deux semaines ensemble',
  jour_30: 'Un mois ensemble',
  jour_100: '100 jours ensemble',
  // porte_<objet> : la première fois qu'il porte un accessoire
  porte: '{nom} essaie : {objet}',
  // deco_<objet> : quand une déco arrive dans la pièce
  deco: 'Nouveau dans la pièce : {objet}',
  // jalon 5 — fêtes (une photo par an : noel_2026, nouvel_an_2027…) et secrets
  noel: 'Noël {annee} avec {nom}',
  nouvel_an: 'Bonne année {annee} !',
  secret: 'Un secret découvert',
};

/** Jours ensemble (1 le jour de l'adoption). */
export function joursEnsemble(etat, date) {
  if (!etat.chat) return 0;
  const a = new Date(etat.chat.adopteLe);
  const debut = new Date(a.getFullYear(), a.getMonth(), a.getDate());
  const auj = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  return Math.round((auj - debut) / 86400000) + 1; // round : changement d'heure été/hiver
}

/** Objets d'un type, dans l'ordre de déblocage. */
export function objetsDeType(type) {
  return Object.entries(CONFIG.objets)
    .filter(([, o]) => o.type === type)
    .sort((a, b) => (a[1].jour ?? 999) - (b[1].jour ?? 999)) // objets de fête (sans jour) à la fin
    .map(([id, o]) => ({ id, ...o }));
}

export function estDebloque(etat, id) {
  return etat.debloques.includes(id);
}

/**
 * Débloque tout ce qui est arrivé à échéance.
 * Renvoie les nouveaux objets à présenter (ceux du jour 1 sont donnés d'office).
 */
export function verifierDeblocages(etat, date) {
  const j = joursEnsemble(etat, date);
  const nouveaux = [];
  for (const [id, o] of Object.entries(CONFIG.objets)) {
    if (o.jour && o.jour <= j && !etat.debloques.includes(id)) { // (pas de jour = objet de fête)
      etat.debloques.push(id);
      if (o.jour > 1) nouveaux.push(id);
    }
  }
  return nouveaux;
}

/** Souvenirs liés au nombre de jours (une semaine, un mois…) à prendre aujourd'hui. */
export function souvenirsDuJour(etat, date) {
  const j = joursEnsemble(etat, date);
  return [7, 14, 30, 100].filter((n) => j >= n && !aSouvenir(etat, `jour_${n}`)).map((n) => `jour_${n}`);
}

export function aSouvenir(etat, id) {
  return etat.souvenirs.some((s) => s.id === id);
}

/**
 * Légende d'un souvenir :
 *   porte_noeud → « Mochi essaie : Nœud rose »
 *   noel_2026   → « Noël 2026 avec Mochi »
 *   secret_minuit → « Un secret découvert »
 */
export function legende(etat, id) {
  let cle = id, objetId = null, annee = '';
  if (id.startsWith('porte_') || id.startsWith('deco_')) [cle, objetId] = id.split(/_(.+)/);
  else if (id.startsWith('secret_')) cle = 'secret';
  else {
    const m = id.match(/^(.+)_(\d{4})$/); // fête : id_année
    if (m) [, cle, annee] = m;
  }
  const modele = LEGENDES[cle] || id;
  const nomObjet = objetId && CONFIG.objets[objetId] ? CONFIG.objets[objetId].nom : '';
  return modele.replaceAll('{nom}', etat.chat ? etat.chat.nom : '')
    .replaceAll('{objet}', nomObjet).replaceAll('{annee}', annee);
}

/**
 * Range un souvenir dans l'album (une seule fois par id).
 * lettre (facultatif) : { cle, annee } du message à relire depuis l'album.
 */
export function ajouterSouvenir(etat, id, photo, date, lettre = null) {
  if (aSouvenir(etat, id)) return false;
  const s = { id, t: date.getTime(), jour: joursEnsemble(etat, date), photo };
  if (lettre) s.lettre = lettre;
  etat.souvenirs.push(s);
  return true;
}
