/*
  state.js — l'état du jeu et sa sauvegarde (localStorage).

  - Le schéma porte un numéro de VERSION. Si un jour on change sa forme, on
    incrémente VERSION et on ajoute une fonction dans MIGRATIONS qui transforme
    une vieille sauvegarde en nouvelle : l'amie ne perd jamais son chat.
  - Export / import : la sauvegarde entière en « code texte » à copier-coller
    (filet de sécurité, car sur iOS Safari et l'écran d'accueil ont des
    stockages séparés).

  Le calcul du temps hors ligne (baisse des jauges) arrive au jalon 2.
*/

import { CONFIG } from './config.js';
import { horloge } from './horloge.js';

export const VERSION = 1;

/** Un état tout neuf (première ouverture). */
export function etatInitial() {
  const t = horloge.maintenant();
  return {
    version: VERSION,
    creeLe: t,
    derniereMaj: t,     // horodatage du dernier calcul des jauges
    chat: null,         // { race, nom, adopteLe } après l'adoption
    jauges: { ...CONFIG.jauges.initiales },
    lumiere: true,      // false = lumière éteinte (le chat dort, l'énergie remonte)
    dortSeul: false,    // sieste spontanée quand l'énergie est très basse
    tas: 0,             // petits tas dans la litière
    tasCompteur: 0,     // heures écoulées depuis le dernier tas
    friandises: { jour: '', n: 0 }, // friandises données aujourd'hui
    tutoFait: false,
    reglages: { son: true },
    pelote: { x: CONFIG.pelote.xDepart, deroulee: false }, // le jouet posé par terre
    jouet: 'pelote',    // quel jouet est par terre (choisi dans le coffre)
    porte: { tete: null, cou: null }, // accessoires portés (id d'objet)
    stats: { ouvertures: 0, caresses: 0, repas: 0, nettoyages: 0, griffes: 0, brossages: 0,
             parties: 0, recordLaser: 0, pelotes: 0 },
    souvenirs: [],      // album : { id, t, jour, legende, photo (image PNG en texte) }
    debloques: ['pelote'], // objets débloqués (id de CONFIG.objets)
    secrets: [],        // secrets trouvés (jalon 5) : caresses_50, minuit, objet_decor
    fetes: [],          // moments de fête déjà vécus, par année (ex. « noel_2026 », « cadeau_nouvel_an_2027 »)
  };
}

/**
 * MIGRATIONS[n] transforme une sauvegarde de version n en version n+1.
 * Exemple pour plus tard :
 *   1: (s) => { s.chat.accessoire = null; return s; },
 */
const MIGRATIONS = {};

/** Complète récursivement les clés manquantes avec les valeurs par défaut. */
function completer(cible, defauts) {
  for (const k of Object.keys(defauts)) {
    const d = defauts[k];
    if (!(k in cible)) {
      cible[k] = structuredClone(d);
    } else if (d && typeof d === 'object' && !Array.isArray(d) &&
               cible[k] && typeof cible[k] === 'object') {
      completer(cible[k], d);
    }
  }
  return cible;
}

/** Applique les migrations successives, puis complète les clés manquantes. */
function migrer(s) {
  if (typeof s.version !== 'number') throw new Error('sauvegarde sans version');
  if (s.version > VERSION) throw new Error('sauvegarde plus récente que le jeu');
  while (s.version < VERSION) {
    const m = MIGRATIONS[s.version];
    if (!m) throw new Error('migration manquante depuis v' + s.version);
    s = m(s);
    s.version += 1;
  }
  return completer(s, etatInitial());
}

/** Charge la sauvegarde (ou crée un état neuf). Ne plante jamais. */
export function charger() {
  try {
    const brut = localStorage.getItem(CONFIG.sauvegarde.cle);
    if (!brut) return etatInitial();
    return migrer(JSON.parse(brut));
  } catch (err) {
    console.warn('[sauvegarde] illisible, on repart à zéro :', err);
    // On garde une copie de secours de la sauvegarde abîmée, au cas où.
    try {
      const brut = localStorage.getItem(CONFIG.sauvegarde.cle);
      if (brut) localStorage.setItem(CONFIG.sauvegarde.cle + '.secours', brut);
    } catch { /* rien */ }
    return etatInitial();
  }
}

/** Écrit la sauvegarde. Renvoie false si le stockage est plein ou bloqué. */
export function sauvegarder(etat) {
  try {
    localStorage.setItem(CONFIG.sauvegarde.cle, JSON.stringify(etat));
    return true;
  } catch (err) {
    console.warn('[sauvegarde] impossible d\'écrire :', err);
    return false;
  }
}

/** Efface la sauvegarde (debug, ou réglages avec confirmation). */
export function effacer() {
  localStorage.removeItem(CONFIG.sauvegarde.cle);
}

// ---------------- Export / import en code texte ----------------
// Base64 de l'UTF-8 (les prénoms peuvent avoir des accents).

function versBase64(texte) {
  const octets = new TextEncoder().encode(texte);
  let bin = '';
  for (const o of octets) bin += String.fromCharCode(o);
  return btoa(bin);
}

function depuisBase64(b64) {
  const bin = atob(b64);
  const octets = Uint8Array.from(bin, (c) => c.charCodeAt(0));
  return new TextDecoder().decode(octets);
}

/** Renvoie un code du genre « MIAOU1-eyJ2ZXJza… ». */
export function exporter(etat) {
  return CONFIG.sauvegarde.prefixeExport + versBase64(JSON.stringify(etat));
}

/** Lit un code exporté. Renvoie l'état, ou lève une erreur lisible. */
export function importer(code) {
  const net = String(code).replace(/\s+/g, '');
  const prefixe = CONFIG.sauvegarde.prefixeExport;
  if (!net.startsWith(prefixe)) throw new Error('Ce code ne ressemble pas à une sauvegarde.');
  let s;
  try {
    s = JSON.parse(depuisBase64(net.slice(prefixe.length)));
  } catch {
    throw new Error('Code incomplet ou abîmé (copie-le en entier).');
  }
  return migrer(s);
}
