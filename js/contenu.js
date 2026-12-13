/*
  contenu.js — les textes personnels de Kilian (content/messages.json).

  Le fichier est chargé une fois au démarrage. Les textes peuvent contenir :
    {nom}    le prénom du chat
    {annee}  l'année de la fête (Nouvel An : l'année qui commence)
    \n       un retour à la ligne (\n\n = une ligne vide)
  Les caractères que la police connaît sont listés dans le README.
*/

let contenu = {};

export async function chargerContenu() {
  try {
    const r = await fetch('content/messages.json', { cache: 'no-cache' });
    if (r.ok) contenu = await r.json();
  } catch (err) {
    console.warn('[contenu] messages.json illisible :', err);
  }
  return contenu;
}

/**
 * Texte rangé sous un chemin « rubrique.cle » (ex. 'noel.message', 'secrets.minuit').
 * Renvoie '' s'il n'existe pas.
 */
export function texte(chemin, vars = {}) {
  let v = contenu;
  for (const morceau of chemin.split('.')) v = v && typeof v === 'object' ? v[morceau] : undefined;
  if (typeof v !== 'string') {
    console.warn(`[contenu] texte manquant dans messages.json : ${chemin}`);
    return '';
  }
  for (const [k, val] of Object.entries(vars)) v = v.replaceAll(`{${k}}`, String(val));
  return v;
}

/**
 * Une lettre complète : { titre, message } d'après sa clé.
 *   'noel'            → noel.titre, noel.message
 *   'secrets.minuit'  → secrets.titre, secrets.minuit
 */
export function lettre(cle, vars = {}) {
  if (cle.startsWith('secrets.')) return { titre: texte('secrets.titre', vars), message: texte(cle, vars) };
  return { titre: texte(cle + '.titre', vars), message: texte(cle + '.message', vars) };
}
