/*
  plateforme.js — détection de l'environnement (iPhone, Safari / écran d'accueil, debug).
*/

/** Vrai si le jeu tourne lancé depuis l'écran d'accueil (PWA plein écran). */
export function estStandalone() {
  // navigator.standalone : propriété propre à iOS.
  // display-mode : standard, utilisé par les autres navigateurs (et iOS récents).
  return window.navigator.standalone === true ||
    window.matchMedia('(display-mode: standalone)').matches;
}

/** Vrai sur iPhone / iPad (les iPad récents se déclarent « Mac » mais ont du tactile). */
export function estIOS() {
  const ua = navigator.userAgent;
  return /iPhone|iPad|iPod/.test(ua) ||
    (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
}

/** Mode debug : ajouter ?debug à l'adresse. */
export const estDebug = new URLSearchParams(location.search).has('debug');

/**
 * Demande au navigateur de ne pas effacer notre stockage.
 * (Sur iOS, la web app de l'écran d'accueil est déjà protégée ; ailleurs ça aide.)
 */
export function demanderStockagePersistant() {
  if (navigator.storage && navigator.storage.persist) {
    navigator.storage.persist().catch(() => {});
  }
}

/**
 * Bloque les gestes natifs qui feraient bouger la page :
 * pinch (gesturestart sur iOS), double-tap zoom, scroll.
 */
export function bloquerGestesNatifs() {
  const stop = (e) => e.preventDefault();
  // Pinch-zoom iOS
  document.addEventListener('gesturestart', stop, { passive: false });
  document.addEventListener('gesturechange', stop, { passive: false });
  // Scroll / rebond — sauf dans le panneau de debug, qui doit pouvoir défiler
  document.addEventListener('touchmove', (e) => {
    if (!e.target.closest('.dbg-panneau')) e.preventDefault();
  }, { passive: false });
  // Double-tap zoom
  document.addEventListener('dblclick', stop, { passive: false });
}
