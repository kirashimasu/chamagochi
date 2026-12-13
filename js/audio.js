/*
  audio.js — les petits sons 8-bit.

  Même principe que pour les sprites :
  - chaque son est SYNTHÉTISÉ en code (Web Audio) : aucun fichier nécessaire ;
  - si Kilian dépose assets/sounds/<id>.wav (ou .mp3), son fichier remplace le
    son synthétisé, sans toucher au code. Liste des id : voir SONS plus bas
    (et le README).

  Contraintes iPhone :
  - le son ne peut démarrer qu'après un premier geste (tap) : on « débloque »
    l'audio au premier contact avec l'écran ;
  - en mode silencieux (bouton sur le côté de l'iPhone), le jeu est muet : c'est
    voulu (type de session « ambient », comme la plupart des jeux) ;
  - le son peut être coupé dans les Réglages (sauvegardé dans etat.reglages.son).
*/

import { CONFIG } from './config.js';

// ------------------------------------------------------------------
// Petits outils de synthèse
// ------------------------------------------------------------------

/** Une note : oscillateur + enveloppe. f = fréquence (Hz) ou liste de [temps, Hz]. */
function note(ctx, sortie, { t = 0, f = 440, duree = 0.1, type = 'square', vol = 0.2, attaque = 0.005 }) {
  const t0 = ctx.currentTime + t;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  if (Array.isArray(f)) {
    osc.frequency.setValueAtTime(f[0][1], t0);
    for (const [dt, hz] of f.slice(1)) osc.frequency.linearRampToValueAtTime(hz, t0 + dt);
  } else {
    osc.frequency.setValueAtTime(f, t0);
  }
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(vol, t0 + attaque);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + duree);
  osc.connect(g).connect(sortie);
  osc.start(t0);
  osc.stop(t0 + duree + 0.02);
}

/** Un souffle de bruit filtré (croquette, griffe…). */
function bruit(ctx, sortie, { t = 0, duree = 0.08, vol = 0.2, filtre = 'bandpass', freq = 2000, freqFin = null, q = 1 }) {
  const t0 = ctx.currentTime + t;
  const src = ctx.createBufferSource();
  src.buffer = tamponBruit(ctx);
  const fl = ctx.createBiquadFilter();
  fl.type = filtre;
  fl.frequency.setValueAtTime(freq, t0);
  if (freqFin) fl.frequency.exponentialRampToValueAtTime(freqFin, t0 + duree);
  fl.Q.value = q;
  const g = ctx.createGain();
  g.gain.setValueAtTime(vol, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + duree);
  src.connect(fl).connect(g).connect(sortie);
  src.start(t0);
  src.stop(t0 + duree + 0.02);
}

let _bruit = null;
function tamponBruit(ctx) {
  if (!_bruit) {
    _bruit = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); // 1 s de bruit blanc
    const d = _bruit.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  return _bruit;
}

// ------------------------------------------------------------------
// Les sons du jeu. Chaque entrée = la recette synthétisée.
// Pour la remplacer : assets/sounds/<id>.wav (ou .mp3).
// ------------------------------------------------------------------

const SONS = {
  // tap sur un bouton
  tap: (c, s) => note(c, s, { f: 880, duree: 0.05, vol: 0.12 }),

  // interrupteur de la lumière
  clic: (c, s) => {
    note(c, s, { f: 300, duree: 0.03, vol: 0.15 });
    note(c, s, { t: 0.04, f: 180, duree: 0.04, vol: 0.12 });
  },

  // miaou : une note qui monte puis redescend, un peu nasillarde
  miaou: (c, s) => {
    const f = [[0, 520], [0.12, 860], [0.3, 700], [0.5, 430]];
    note(c, s, { f, duree: 0.55, type: 'sawtooth', vol: 0.07, attaque: 0.04 });
    note(c, s, { f: f.map(([t, hz]) => [t, hz * 1.5]), duree: 0.5, type: 'triangle', vol: 0.06, attaque: 0.04 });
  },

  // croquette croquée (joué plusieurs fois pendant le repas)
  croque: (c, s) => {
    bruit(c, s, { duree: 0.05, vol: 0.25, freq: 2500, q: 2 });
    bruit(c, s, { t: 0.07, duree: 0.04, vol: 0.15, freq: 1800, q: 2 });
  },

  // petit coup de griffe : « fffit »
  griffe: (c, s) => bruit(c, s, { duree: 0.22, vol: 0.2, filtre: 'highpass', freq: 1500, freqFin: 6000 }),

  // le laser est attrapé
  attrape: (c, s) => {
    note(c, s, { f: 660, duree: 0.07, vol: 0.12 });
    note(c, s, { t: 0.07, f: 990, duree: 0.1, vol: 0.12 });
  },

  // litière nettoyée : petit « ding »
  propre: (c, s) => {
    note(c, s, { f: 1320, duree: 0.12, type: 'triangle', vol: 0.18 });
    note(c, s, { t: 0.06, f: 1760, duree: 0.18, type: 'triangle', vol: 0.15 });
  },

  // la pelote tapée / qui roule
  pelote: (c, s) => note(c, s, { f: [[0, 240], [0.08, 150]], duree: 0.1, type: 'triangle', vol: 0.25 }),

  // petite fanfare (fin de partie, plus tard : déblocages)
  jingle: (c, s) => {
    [523, 659, 784, 1047].forEach((f, i) => note(c, s, { t: i * 0.1, f, duree: 0.12, vol: 0.1 }));
    note(c, s, { t: 0.4, f: 1047, duree: 0.35, type: 'triangle', vol: 0.15 });
  },
};

// Sons « en boucle » (ils durent tant qu'on ne les arrête pas)
const BOUCLES = {
  // ronron : bruit grave, modulé ~25 fois par seconde, qui « respire »
  ronron: (c, s) => {
    const src = c.createBufferSource();
    src.buffer = tamponBruit(c);
    src.loop = true;
    const fl = c.createBiquadFilter();
    fl.type = 'lowpass';
    fl.frequency.value = 260;
    const ampli = c.createGain();
    ampli.gain.value = 0.5;
    // vibration du ronron
    const lfo = c.createOscillator();
    lfo.frequency.value = 25;
    const lfoG = c.createGain();
    lfoG.gain.value = 0.5;
    lfo.connect(lfoG).connect(ampli.gain);
    // respiration (inspire / expire toutes les 2 s)
    const souffle = c.createOscillator();
    souffle.frequency.value = 0.5;
    const souffleG = c.createGain();
    souffleG.gain.value = 0.2;
    const niveau = c.createGain();
    niveau.gain.value = 0.9;
    souffle.connect(souffleG).connect(niveau.gain);
    src.connect(fl).connect(ampli).connect(niveau).connect(s);
    src.start(); lfo.start(); souffle.start();
    return () => { src.stop(); lfo.stop(); souffle.stop(); };
  },
};

// ------------------------------------------------------------------
// Le lecteur
// ------------------------------------------------------------------

class Lecteur {
  constructor() {
    this.ctx = null;
    this.maitre = null;
    this.fichiers = new Map();   // id → AudioBuffer (tes fichiers)
    this.boucles = new Map();    // id → { gain, arreter }
    this.estActif = () => true;  // branché sur etat.reglages.son par main.js
    this.dernier = new Map();    // id → instant du dernier déclenchement (anti-mitraillage)
  }

  /** À appeler lors d'un geste de l'utilisateur. Sans effet après la 1re fois. */
  debloquer() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    if (!this.ctx) {
      try {
        // iOS 17+ : respecte le bouton silencieux et laisse jouer la musique de l'amie
        if (navigator.audioSession) navigator.audioSession.type = 'ambient';
      } catch { /* pas grave */ }
      this.ctx = new AC();
      this.maitre = this.ctx.createGain();
      this.maitre.gain.value = 0.6;
      this.maitre.connect(this.ctx.destination);
      // Un son vide joué pendant le geste : c'est ce qui débloque iOS
      const vide = this.ctx.createBuffer(1, 1, 22050);
      const src = this.ctx.createBufferSource();
      src.buffer = vide;
      src.connect(this.ctx.destination);
      src.start(0);
      this.chargerFichiers();
    }
    if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {});
  }

  /** Cherche tes fichiers dans assets/sounds/ (en silence s'ils n'existent pas). */
  async chargerFichiers() {
    if (!CONFIG.fichiersPerso) return; // pas de fichiers perso : sons synthétisés
    const ids = [...Object.keys(SONS), ...Object.keys(BOUCLES)];
    await Promise.all(ids.map(async (id) => {
      for (const ext of ['wav', 'mp3']) {
        try {
          const rep = await fetch(`assets/sounds/${id}.${ext}`);
          if (!rep.ok) continue;
          const buf = await this.ctx.decodeAudioData(await rep.arrayBuffer());
          this.fichiers.set(id, buf);
          return;
        } catch { /* fichier absent ou illisible : on garde le son synthétisé */ }
      }
    }));
  }

  get pret() {
    return this.ctx && this.ctx.state === 'running' && this.estActif();
  }

  /** Joue un son ponctuel. ecart = délai minimal (ms) entre deux mêmes sons. */
  jouer(id, { ecart = 40 } = {}) {
    if (!this.pret) return;
    const t = performance.now();
    if (t - (this.dernier.get(id) || 0) < ecart) return;
    this.dernier.set(id, t);
    const buf = this.fichiers.get(id);
    if (buf) {
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      src.connect(this.maitre);
      src.start();
    } else if (SONS[id]) {
      SONS[id](this.ctx, this.maitre);
    }
  }

  /** Démarre (oui = true) ou arrête une boucle, avec un petit fondu. */
  boucle(id, oui) {
    const en = this.boucles.get(id);
    if (oui && !en && this.pret) {
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0, this.ctx.currentTime);
      gain.gain.linearRampToValueAtTime(1, this.ctx.currentTime + 0.15);
      gain.connect(this.maitre);
      let arreter;
      const buf = this.fichiers.get(id);
      if (buf) {
        const src = this.ctx.createBufferSource();
        src.buffer = buf;
        src.loop = true;
        src.connect(gain);
        src.start();
        arreter = () => src.stop();
      } else {
        arreter = BOUCLES[id](this.ctx, gain);
      }
      this.boucles.set(id, { gain, arreter });
    } else if (!oui && en) {
      const fin = this.ctx.currentTime + 0.25;
      en.gain.gain.cancelScheduledValues(this.ctx.currentTime);
      en.gain.gain.setValueAtTime(en.gain.gain.value, this.ctx.currentTime);
      en.gain.gain.linearRampToValueAtTime(0, fin);
      setTimeout(() => { try { en.arreter(); } catch { /* déjà arrêté */ } en.gain.disconnect(); }, 300);
      this.boucles.delete(id);
    }
  }

  /** Coupe tout ce qui tourne (son désactivé, appli masquée…). */
  silence() {
    for (const id of [...this.boucles.keys()]) this.boucle(id, false);
  }
}

export const audio = new Lecteur();

// Appli masquée → on coupe les boucles et on met l'audio en pause (batterie)
document.addEventListener('visibilitychange', () => {
  if (!audio.ctx) return;
  if (document.visibilityState === 'hidden') {
    audio.silence();
    audio.ctx.suspend().catch(() => {});
  } else {
    audio.ctx.resume().catch(() => {});
  }
});

// iOS débloque parfois seulement au « relâché » du doigt : on essaie aux deux moments
for (const ev of ['pointerdown', 'pointerup', 'touchend']) {
  document.addEventListener(ev, () => audio.debloquer(), { passive: true });
}
