/*
  panneaux.js — panneaux qui s'ouvrent par-dessus la pièce :
    PanneauCadeau  « Nouveau ! » quand un objet se débloque (jalon 4)
    PanneauCoffre  choisir les accessoires portés et le jouet posé par terre (jalon 4)
    PanneauLettre  une lettre de Kilian, en plusieurs pages si besoin (jalon 5)

  Chaque panneau a : dessiner(ctx), surAppui(p), relacher(), surTap(p), un
  drapeau « ferme » que la scène surveille, et éventuellement apres() : ce qu'il
  faut faire une fois fermé (ouvrir la lettre après le cadeau…).
*/

import { CONFIG } from './config.js';
import { police } from './police.js';
import { dessiner as dessinerVisuel, visuel, visuelObjet } from './visuels.js';
import { objetsDeType, estDebloque } from './progression.js';
import { Bouton, GroupeBoutons, panneau } from './ui.js';
import { audio } from './audio.js';

const C = CONFIG.couleurs;

const TYPES = { accessoire: 'un accessoire', jouet: 'un jouet', deco: 'pour la pièce' };

/** Dessine un visuel agrandi d'un facteur entier pour tenir dans (lMax × hMax). */
function dessinerAgrandi(ctx, id, cx, haut, lMax, hMax) {
  const v = visuel(id);
  if (!v) return 0;
  const f = Math.max(1, Math.min(Math.floor(lMax / v.l), Math.floor(hMax / v.h)));
  const w = v.l * f, h = v.h * f;
  ctx.drawImage(v.image, 0, 0, v.l, v.h, Math.round(cx - w / 2), haut + Math.round((hMax - h) / 2), w, h);
  return h;
}

// ------------------------------------------------------------------

export class PanneauCadeau {
  /**
   * @param id     objet débloqué
   * @param scene  la scène de jeu (pour porter / choisir le jouet)
   * @param titre  en haut du panneau (« Joyeux Noël ! » pour un cadeau de fête)
   * @param apres  appelé une fois le panneau fermé
   */
  constructor(id, scene, { titre = 'Nouveau !', apres = null } = {}) {
    this.id = id;
    this.objet = CONFIG.objets[id];
    this.scene = scene;
    this.titre = titre;
    this.apres = apres;
    this.ferme = false;
    const z = scene.ecran.hautZone;
    this.y = z + 40;
    const fermer = () => { this.ferme = true; };
    const boutons = [];
    if (this.objet.type === 'accessoire') {
      boutons.push(new Bouton({ texte: 'Le mettre !', action: () => { scene.porter(id, true); fermer(); } }));
      boutons.push(new Bouton({ texte: 'Plus tard', discret: true, action: fermer }));
    } else if (this.objet.type === 'jouet') {
      boutons.push(new Bouton({ texte: 'Essayer !', action: () => { scene.choisirJouet(id); fermer(); } }));
      boutons.push(new Bouton({ texte: 'Plus tard', discret: true, action: fermer }));
    } else {
      boutons.push(new Bouton({ texte: 'Super !', action: fermer }));
    }
    boutons.forEach((b, i) => b.placer(22, this.y + 102 + i * 24, 100, 20));
    this.boutons = new GroupeBoutons(boutons);
    audio.jouer('jingle');
  }

  dessiner(ctx) {
    const { L, H } = this.scene.ecran;
    ctx.fillStyle = 'rgba(30, 24, 36, 0.45)';
    ctx.fillRect(0, 0, L, H);
    const n = this.boutons.boutons.length;
    panneau(ctx, 12, this.y, 120, 104 + n * 24);
    const cx = L / 2;
    police.ecrire(ctx, this.titre, cx, this.y + 6, { couleur: C.accentSombre, align: 'centre' });
    // l'objet en grand sur un petit fond
    panneau(ctx, 40, this.y + 20, 64, 52, C.papierSombre, C.guide);
    dessinerAgrandi(ctx, visuelObjet(this.id, this.objet.type), cx, this.y + 22, 60, 48);
    police.ecrire(ctx, this.objet.nom, cx, this.y + 77, { couleur: C.encre, align: 'centre' });
    police.ecrire(ctx, TYPES[this.objet.type] || '', cx, this.y + 88, { couleur: C.encreDouce, align: 'centre' });
    this.boutons.dessiner(ctx);
  }

  surAppui(p) { this.boutons.surAppui(p); }
  relacher() { this.boutons.relacher(); }
  surTap(p) { this.boutons.surTap(p); }
}

// ------------------------------------------------------------------

const CASE = 20; // taille d'une case du coffre

export class PanneauCoffre {
  constructor(scene) {
    this.scene = scene;
    this.etat = scene.etat;
    this.ferme = false;
    this.info = 'Touche un objet';
    this.bFermer = new Bouton({ texte: 'Fermer', action: () => { this.ferme = true; } });
    this.boutons = new GroupeBoutons([this.bFermer]);
    this.redimensionne();
  }

  redimensionne() {
    const z = this.scene.ecran.hautZone;
    this.y = z + 8;
    // Deux rangées : accessoires, puis jouets
    this.rangees = [
      { titre: 'Accessoires', type: 'accessoire', y: this.y + 30, objets: objetsDeType('accessoire') },
      { titre: 'Jouets', type: 'jouet', y: this.y + 66, objets: objetsDeType('jouet') },
    ];
    for (const r of this.rangees) {
      const total = r.objets.length * (CASE + 2) - 2;
      const x0 = Math.round(this.scene.ecran.L / 2 - total / 2);
      r.objets.forEach((o, i) => { o.rect = { x: x0 + i * (CASE + 2), y: r.y, w: CASE, h: CASE }; });
    }
    this.bFermer.placer(32, this.y + 104, 80, 18);
  }

  /** L'objet est-il « actif » (porté, ou jouet posé par terre) ? */
  actif(o) {
    if (o.type === 'accessoire') return this.etat.porte[o.place] === o.id;
    return this.etat.jouet === o.id;
  }

  dessiner(ctx) {
    const cx = this.scene.ecran.L / 2;
    panneau(ctx, 4, this.y, 136, 128);
    police.ecrire(ctx, 'Coffre', cx, this.y + 5, { couleur: C.encre, align: 'centre' });
    for (const r of this.rangees) {
      police.ecrire(ctx, r.titre, 10, r.y - 11, { couleur: C.encreDouce });
      for (const o of r.objets) {
        const { x, y, w, h } = o.rect;
        const ok = estDebloque(this.etat, o.id);
        panneau(ctx, x, y, w, h, ok && this.actif(o) ? C.jaune : C.papierSombre, ok ? C.encre : C.guide);
        if (ok) {
          dessinerVisuel(ctx, visuelObjet(o.id, o.type), x + 2, y + 2);
        } else {
          // pas encore là : le jour où il arrive (ou « ? » pour un objet de fête)
          police.ecrire(ctx, o.jour ? `j${o.jour}` : '?', x + w / 2, y + 5, { couleur: C.encreDouce, align: 'centre' });
        }
      }
    }
    police.ecrire(ctx, this.info, cx, this.y + 91, { couleur: C.encre, align: 'centre' });
    this.boutons.dessiner(ctx);
  }

  surAppui(p) { this.boutons.surAppui(p); }
  relacher() { this.boutons.relacher(); }

  surTap(p) {
    if (this.boutons.surTap(p)) return;
    for (const r of this.rangees) {
      for (const o of r.objets) {
        const { x, y, w, h } = o.rect;
        if (p.x < x - 1 || p.x >= x + w + 1 || p.y < y - 1 || p.y >= y + h + 1) continue;
        if (!estDebloque(this.etat, o.id)) {
          this.info = o.jour ? `Bientôt : jour ${o.jour}` : 'Surprise…';
          return;
        }
        audio.jouer('tap');
        if (o.type === 'accessoire') {
          const met = this.scene.porter(o.id);
          this.info = met ? o.nom : 'Enlevé';
        } else {
          this.scene.choisirJouet(o.id);
          this.info = o.nom;
        }
        return;
      }
    }
    // tap hors du panneau : on ferme
    if (p.y > this.y + 128) this.ferme = true;
  }
}

// ------------------------------------------------------------------

/**
 * Une lettre : titre + message, coupé en pages qui tiennent dans le panneau.
 * Bouton du bas : « suite > » tant qu'il reste des pages, puis « Fermer ».
 */
export class PanneauLettre {
  /**
   * @param ecran   l'écran (pour la mise en page)
   * @param titre, message  le texte (voir contenu.js)
   * @param apres   appelé une fois la lettre fermée
   */
  constructor(ecran, { titre = '', message = '' }, { apres = null } = {}) {
    this.ecran = ecran;
    this.titre = titre;
    this.apres = apres;
    this.ferme = false;
    this.lignes = police.decouper(message || '…', 108);
    this.bPrec = new Bouton({ texte: '<', discret: true, action: () => { this.page -= 1; } });
    this.bSuite = new Bouton({ texte: '', action: () => this.suite() });
    this.boutons = new GroupeBoutons([this.bPrec, this.bSuite]);
    this.page = 0;
    this.redimensionne();
  }

  redimensionne() {
    const z = this.ecran.hautZone;
    this.y = z + 8;
    this.h = 236;
    this.parPage = Math.floor((this.h - 24 - 34) / police.interligne);
    this.pages = Math.max(1, Math.ceil(this.lignes.length / this.parPage));
    this.page = Math.min(this.page, this.pages - 1);
    const bas = this.y + this.h - 26;
    this.bPrec.placer(14, bas, 20, 18);
    this.bSuite.placer(44, bas, 56, 18);
  }

  suite() {
    if (this.page < this.pages - 1) this.page += 1;
    else this.ferme = true;
  }

  dessiner(ctx) {
    const { L, H } = this.ecran;
    ctx.fillStyle = 'rgba(30, 24, 36, 0.5)';
    ctx.fillRect(0, 0, L, H);
    const cx = L / 2;
    const y = this.y;
    panneau(ctx, 6, y, 132, this.h, '#fffaf2');
    police.ecrire(ctx, this.titre, cx, y + 7, { couleur: C.accentSombre, align: 'centre' });
    ctx.fillStyle = C.papierSombre;
    ctx.fillRect(14, y + 20, 116, 1);
    const debut = this.page * this.parPage;
    this.lignes.slice(debut, debut + this.parPage)
      .forEach((l, i) => police.ecrire(ctx, l, 14, y + 25 + i * police.interligne, { couleur: C.encre }));

    const dernier = this.page === this.pages - 1;
    this.bSuite.texte = dernier ? 'Fermer' : 'suite >';
    this.bPrec.visible = this.page > 0;
    if (this.pages > 1) {
      police.ecrire(ctx, `${this.page + 1}/${this.pages}`, 128, this.bSuite.y + 4, { couleur: C.encreDouce, align: 'droite' });
    }
    if (dernier) police.ecrire(ctx, '♥', 116, this.bSuite.y - 13, { couleur: C.accent, align: 'centre' });
    this.boutons.dessiner(ctx);
  }

  surAppui(p) { this.boutons.surAppui(p); }
  relacher() { this.boutons.relacher(); }
  surTap(p) { this.boutons.surTap(p); }
}
