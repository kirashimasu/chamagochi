/*
  scenes/album.js — l'album de souvenirs.

  Une page par souvenir : la « photo » prise automatiquement (112 × 84), sa
  légende, la date et le jour ensemble. On tourne les pages avec < > ou en
  glissant le doigt. Les légendes sont dans progression.js (LEGENDES).
  Les souvenirs de fête et de secret ont un bouton « Lire » : on relit la lettre.
*/

import { CONFIG } from '../config.js';
import { police } from '../police.js';
import { chargerVisuels } from '../visuels.js';
import { legende } from '../progression.js';
import { lettre } from '../contenu.js';
import { PanneauLettre } from '../panneaux.js';
import { Bouton, GroupeBoutons, dessinerPiece, panneau, reperes } from '../ui.js';
import { SceneJeu } from './jeu.js';

const C = CONFIG.couleurs;
const MOIS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];

function chargerImage(src) {
  return new Promise((ok) => {
    const img = new Image();
    img.onload = () => ok(img);
    img.onerror = () => ok(null);
    img.src = src;
  });
}

export class SceneAlbum {
  constructor({ chatX = null } = {}) {
    this.chatX = chatX;
  }

  async entrer(jeu) {
    this.jeu = jeu;
    this.etat = jeu.etat;
    this.ecran = jeu.ecran;
    await chargerVisuels();
    // Les souvenirs dans l'ordre où ils ont été pris ; on ouvre sur le plus récent
    this.pages = [...this.etat.souvenirs].sort((a, b) => a.t - b.t);
    this.images = await Promise.all(this.pages.map((s) => (s.photo ? chargerImage(s.photo) : null)));
    this.page = Math.max(0, this.pages.length - 1);
    this.glisse = null;

    this.bPrec = new Bouton({ texte: '<', action: () => this.tourner(-1) });
    this.bSuiv = new Bouton({ texte: '>', action: () => this.tourner(+1) });
    this.bRetour = new Bouton({ texte: 'Retour', action: () => this.jeu.changerScene(new SceneJeu({ chatX: this.chatX })) });
    this.bLire = new Bouton({ texte: 'Lire', action: () => this.lire() });
    this.boutons = new GroupeBoutons([this.bPrec, this.bSuiv, this.bLire, this.bRetour]);
    this.panneau = null; // la lettre ouverte
    this.redimensionne();
  }

  redimensionne() {
    const z = this.ecran.hautZone;
    const L = this.ecran.L;
    this.y = z + 14;
    this.bPrec.placer(4, this.y + 150, 24, 20);
    this.bSuiv.placer(L - 28, this.y + 150, 24, 20);
    this.bLire.placer(46, this.y + 150, 52, 20);
    if (this.panneau) this.panneau.redimensionne();
    this.bRetour.placer(32, reperes(this.ecran).bas, 80, 20);
  }

  tourner(sens) {
    const n = this.pages.length;
    if (!n) return;
    this.page = Math.max(0, Math.min(n - 1, this.page + sens));
  }

  /** Relit la lettre attachée au souvenir affiché. */
  lire() {
    const s = this.pages[this.page];
    if (!s || !s.lettre) return;
    const vars = { nom: this.etat.chat ? this.etat.chat.nom : '', annee: s.lettre.annee || '' };
    this.panneau = new PanneauLettre(this.ecran, lettre(s.lettre.cle, vars));
  }

  maj() {
    if (this.panneau && this.panneau.ferme) this.panneau = null;
    const n = this.pages.length;
    this.bPrec.visible = n > 0;
    this.bSuiv.visible = n > 0;
    this.bPrec.actif = this.page > 0;
    this.bSuiv.actif = this.page < n - 1;
    this.bLire.visible = n > 0 && !!this.pages[this.page].lettre;
  }

  dessiner(ctx) {
    const { L, H } = this.ecran;
    const cx = L / 2;
    dessinerPiece(ctx, this.ecran);
    ctx.fillStyle = 'rgba(30, 24, 36, 0.35)';
    ctx.fillRect(0, 0, L, H);

    const y = this.y;
    const nom = this.etat.chat ? this.etat.chat.nom : '';
    panneau(ctx, 4, y - 10, 136, 16);
    police.ecrire(ctx, `L'album de ${nom}`, cx, y - 7, { couleur: C.encre, align: 'centre' });

    if (!this.pages.length) {
      panneau(ctx, 12, y + 30, 120, 60);
      police.decouper('Pas encore de souvenirs. Ils se prennent tout seuls !', 108)
        .forEach((l, i) => police.ecrire(ctx, l, cx, y + 40 + i * police.interligne, { couleur: C.encreDouce, align: 'centre' }));
      this.boutons.dessiner(ctx);
      return;
    }

    // Le « polaroid » : cadre clair, photo, légende
    const s = this.pages[this.page];
    const img = this.images[this.page];
    panneau(ctx, 12, y + 12, 120, 132, '#fffaf2');
    ctx.fillStyle = C.encre;
    ctx.fillRect(15, y + 15, 114, 86);
    if (img) ctx.drawImage(img, 16, y + 16);
    const lignes = police.decouper(legende(this.etat, s.id), 112);
    lignes.slice(0, 2).forEach((l, i) => police.ecrire(ctx, l, cx, y + 106 + i * police.interligne, { couleur: C.encre, align: 'centre' }));
    const d = new Date(s.t);
    police.ecrire(ctx, `${d.getDate()} ${MOIS[d.getMonth()]} ${d.getFullYear()} · jour ${s.jour}`, cx, y + 130, { couleur: C.encreDouce, align: 'centre' });

    // Numéro de page entre les flèches (sous le bouton « Lire » s'il y en a un)
    const yNum = this.bLire.visible ? y + 176 : y + 155;
    police.ecrire(ctx, `${this.page + 1} / ${this.pages.length}`, cx, yNum, { couleur: C.papier, align: 'centre' });
    this.boutons.dessiner(ctx);
    if (this.panneau) this.panneau.dessiner(ctx);
  }

  // ---------------- Tactile : boutons, ou glisser pour tourner ----------------

  surAppui(p) {
    if (this.panneau) { this.panneau.surAppui(p); return; }
    this.boutons.surAppui(p);
    this.glisse = { x: p.x };
  }

  surGlisse() {
    this.boutons.relacher();
    if (this.panneau) this.panneau.relacher();
  }

  surRelache(p) {
    this.boutons.relacher();
    if (this.panneau) { this.panneau.relacher(); this.glisse = null; return; }
    if (this.glisse && p) {
      const dx = p.x - this.glisse.x;
      if (Math.abs(dx) > 24) this.tourner(dx < 0 ? +1 : -1);
    }
    this.glisse = null;
  }

  surTap(p) {
    if (this.panneau) { this.panneau.surTap(p); return; }
    this.boutons.surTap(p);
  }
}
