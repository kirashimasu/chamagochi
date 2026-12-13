/*
  debug.js — panneau de développement, activé par ?debug dans l'adresse.
  - FPS
  - accélération du temps (×1, ×60, ×3600)
  - forçage de la date (tester Noël)
  - réglage manuel des jauges
  - export / import / reset de la sauvegarde
  - infos écran (résolution, safe areas, mode)

  C'est un outil de dev : il est en HTML simple, pas en pixel art.
*/

import { CONFIG } from './config.js';
import { horloge } from './horloge.js';
import { estStandalone, estIOS } from './plateforme.js';
import * as sauvegarde from './state.js';

/** Petit utilitaire de création d'éléments HTML. */
function el(tag, attrs = {}, ...enfants) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'class') e.className = v;
    else e.setAttribute(k, v);
  }
  for (const c of enfants) e.append(c);
  return e;
}

/** Date au format attendu par <input type="datetime-local"> (heure locale). */
function versChampDate(d) {
  const z = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}T${z(d.getHours())}:${z(d.getMinutes())}`;
}

export class Debug {
  constructor(jeu) {
    this.jeu = jeu;
    this.frames = 0;
    this.tempsFps = 0;

    this.fps = el('div', { class: 'dbg-fps' }, '-- fps');
    this.bouton = el('button', { class: 'dbg-bouton', onclick: () => this.basculer() }, 'debug');
    this.panneau = this.construirePanneau();
    this.panneau.hidden = true;
    document.body.append(this.fps, this.bouton, this.panneau);

    setInterval(() => this.rafraichir(), 250);
  }

  basculer() {
    this.panneau.hidden = !this.panneau.hidden;
    if (!this.panneau.hidden) this.rafraichir(true);
  }

  construirePanneau() {
    const jeu = this.jeu;

    // --- Temps ---
    this.boutonsEchelle = [1, 60, 3600].map((e) => el('button', {
      onclick: () => { horloge.definirEchelle(e); this.rafraichir(); },
    }, '×' + e));
    this.dateJeu = el('div', { class: 'dbg-infos' });

    // --- Date forcée ---
    this.champDate = el('input', { type: 'datetime-local' });
    const raccourci = (texte, mois, jour, heure = 10) => el('button', {
      onclick: () => {
        const an = horloge.date().getFullYear();
        horloge.forcerDate(new Date(an, mois - 1, jour, heure, 0).getTime());
        this.rafraichir(true);
      },
    }, texte);

    // --- Jauges ---
    this.curseurs = {};
    const lignesJauges = ['faim', 'bonheur', 'proprete', 'energie'].map((nom) => {
      const valeur = el('span');
      const curseur = el('input', {
        type: 'range', min: 0, max: 100, step: 1,
        oninput: () => {
          jeu.etat.jauges[nom] = Number(curseur.value);
          valeur.textContent = curseur.value;
          jeu.sauvegarder();
        },
      });
      this.curseurs[nom] = { curseur, valeur };
      return el('div', { class: 'dbg-ligne' }, el('label', {}, nom), curseur, valeur);
    });

    // --- Sauvegarde ---
    this.zoneCode = el('textarea', { placeholder: 'code de sauvegarde…' });
    this.infos = el('div', { class: 'dbg-infos' });

    return el('div', { class: 'dbg-panneau' },
      el('h3', {}, 'Temps'),
      ...this.boutonsEchelle,
      this.dateJeu,

      el('h3', {}, 'Forcer la date'),
      this.champDate,
      el('div', {},
        el('button', {
          onclick: () => {
            if (!this.champDate.value) return;
            horloge.forcerDate(new Date(this.champDate.value).getTime());
            this.rafraichir(true);
          },
        }, 'Appliquer'),
        el('button', { onclick: () => { horloge.reinitialiser(); this.rafraichir(true); } }, 'Heure réelle'),
      ),
      el('div', {},
        raccourci('1er déc', 12, 1),
        raccourci('24 déc', 12, 24),
        raccourci('25 déc', 12, 25),
        raccourci('31 déc 23h59', 12, 31, 23),
        el('button', {
          onclick: () => { // aujourd'hui, 23h59 : minuit sonne dans une minute
            const d = horloge.date();
            d.setHours(23, 59, 0, 0);
            horloge.forcerDate(d.getTime());
            this.rafraichir(true);
          },
        }, 'presque minuit'),
      ),

      el('h3', {}, 'Fêtes et secrets'),
      el('div', {},
        el('button', {
          onclick: () => { jeu.etat.stats.caresses = 49; jeu.sauvegarder(); }, // le prochain câlin révèle le secret
        }, 'caresses : 49'),
        el('button', {
          onclick: () => {
            // pour tout retester : on oublie les fêtes, les secrets, leurs objets et leurs photos
            const e = jeu.etat;
            const objetsDeFete = Object.entries(CONFIG.objets).filter(([, o]) => o.evenement).map(([id]) => id);
            e.fetes = [];
            e.secrets = [];
            e.debloques = e.debloques.filter((id) => !objetsDeFete.includes(id));
            for (const place of Object.keys(e.porte)) if (objetsDeFete.includes(e.porte[place])) e.porte[place] = null;
            e.souvenirs = e.souvenirs.filter((s) => !s.lettre && !objetsDeFete.some((id) => s.id === 'porte_' + id));
            jeu.sauvegarder();
            location.reload();
          },
        }, 'oublier fêtes + secrets'),
      ),

      el('h3', {}, 'Jauges'),
      ...lignesJauges,

      el('h3', {}, 'Sauvegarde'),
      el('div', {},
        el('button', {
          onclick: () => {
            this.zoneCode.value = sauvegarde.exporter(jeu.etat);
            this.zoneCode.select();
          },
        }, 'Exporter'),
        el('button', {
          onclick: () => {
            try {
              jeu.etat = sauvegarde.importer(this.zoneCode.value);
              jeu.sauvegarder();
              location.reload();
            } catch (err) {
              alert(err.message);
            }
          },
        }, 'Importer'),
        el('button', {
          onclick: () => {
            if (!confirm('Effacer la sauvegarde ? Le chat repart de zéro.')) return;
            jeu.bloquerSauvegarde = true; // sinon la sauvegarde de sortie la réécrirait
            sauvegarde.effacer();
            location.reload();
          },
        }, 'Reset'),
      ),
      this.zoneCode,

      el('h3', {}, 'Infos'),
      this.infos,
    );
  }

  /** À appeler à chaque frame (compte les FPS). */
  frame(dt) {
    this.frames++;
    this.tempsFps += dt;
    if (this.tempsFps >= 500) {
      this.fps.textContent = Math.round(this.frames * 1000 / this.tempsFps) + ' fps';
      this.frames = 0;
      this.tempsFps = 0;
    }
  }

  /** Met à jour l'affichage du panneau. complet = aussi les champs éditables. */
  rafraichir(complet = false) {
    if (this.panneau.hidden) return;
    const jeu = this.jeu;
    const d = horloge.date();

    this.boutonsEchelle.forEach((b, i) => b.classList.toggle('actif', [1, 60, 3600][i] === horloge.echelle));
    this.dateJeu.textContent = 'heure du jeu : ' + d.toLocaleString('fr-FR');
    if (complet) this.champDate.value = versChampDate(d);

    for (const [nom, { curseur, valeur }] of Object.entries(this.curseurs)) {
      const v = Math.round(jeu.etat.jauges[nom]);
      if (document.activeElement !== curseur) curseur.value = v;
      valeur.textContent = v;
    }

    const e = jeu.ecran;
    const s = e.safe;
    this.infos.textContent = [
      `logique : ${e.L}×${e.H}, facteur ×${e.facteur}, dpr ${e.dpr}`,
      `fenêtre : ${innerWidth}×${innerHeight} px CSS`,
      `safe areas : haut ${s.haut} · bas ${s.bas} · g ${s.gauche} · d ${s.droite}`,
      `mode : ${estStandalone() ? "écran d'accueil" : 'navigateur'}${estIOS() ? ' (iOS)' : ''}`,
      `service worker : ${navigator.serviceWorker && navigator.serviceWorker.controller ? 'actif' : 'inactif'}`,
      `sauvegarde v${jeu.etat.version}, ${JSON.stringify(jeu.etat).length} octets`,
    ].join('\n');
  }
}
