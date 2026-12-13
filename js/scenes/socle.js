/*
  scenes/socle.js — écran de test du jalon 1.

  Il sert à vérifier sur iPhone :
  - la mise à l'échelle (pixels nets, hauteur variable, zone garantie) ;
  - les safe areas (rien sous l'encoche ni sous la barre d'accueil) ;
  - le tactile : tap, appui long, glisser ;
  - les sprites : les 13 animations × 6 races, et si chacune vient d'un PNG ou d'un placeholder ;
  - la police pixel (accents compris) ;
  - la sauvegarde (compteur d'ouvertures).

  Il sera remplacé par l'écran titre au jalon 2.
*/

import { CONFIG } from '../config.js';
import { police } from '../police.js';
import { chargerChat, chargerDescription, Animateur } from '../sprites.js';
import { estStandalone } from '../plateforme.js';

const C = CONFIG.couleurs;

/** Petit bouton dessiné dans le canvas. */
class Bouton {
  constructor(texte, action) {
    this.texte = texte;
    this.action = action;
    this.x = 0; this.y = 0; this.w = 16; this.h = 14;
    this.enfonce = false;
  }
  placer(x, y, w, h) { Object.assign(this, { x, y, w, h }); return this; }
  contient(p) { return p.x >= this.x && p.x < this.x + this.w && p.y >= this.y && p.y < this.y + this.h; }
  dessiner(ctx) {
    const { x, y, w, h } = this;
    ctx.fillStyle = C.encre;
    ctx.fillRect(x + 1, y, w - 2, h);   // contour aux coins coupés
    ctx.fillRect(x, y + 1, w, h - 2);
    ctx.fillStyle = this.enfonce ? C.accentSombre : C.accent;
    ctx.fillRect(x + 1, y + 1, w - 2, h - 2);
    if (!this.enfonce) { ctx.fillStyle = C.accentSombre; ctx.fillRect(x + 1, y + h - 2, w - 2, 1); }
    police.ecrire(ctx, this.texte, x + w / 2, y + Math.floor((h - 10) / 2) + (this.enfonce ? 1 : 0), { couleur: C.papier, align: 'centre' });
  }
}

export class SceneSocle {
  async entrer(jeu) {
    this.jeu = jeu;
    this.ecran = jeu.ecran;
    this.ecran.definirFond(C.bandes);

    this.desc = await chargerDescription();
    this.iRace = 0;
    this.iAnim = 0;
    this.miroir = false;
    this.chatX = CONFIG.ecran.largeur / 2;
    this.vitesse = 0.025;   // px par ms quand il marche
    this.particules = [];
    this.dernierCoeur = null;

    this.boutons = [
      new Bouton('<', () => this.changerRace(-1)),
      new Bouton('>', () => this.changerRace(+1)),
      new Bouton('<', () => this.changerAnim(-1)),
      new Bouton('>', () => this.changerAnim(+1)),
    ];
    this.redimensionne();
    await this.chargerRace();
  }

  get race() { return CONFIG.races[this.iRace]; }
  get animId() { return this.desc.animations[this.iAnim].id; }

  async chargerRace() {
    const chat = await chargerChat(this.race.id);
    this.animateur = new Animateur(chat);
    this.lancerAnim();
  }

  lancerAnim() {
    if (!this.animateur) return;
    // Les animations sans boucle sont rejouées après une petite pause, pour les voir
    this.animateur.jouer(this.animId, {
      forcer: true,
      surFin: () => { this.pause = 700; },
    });
  }

  changerRace(sens) {
    const n = CONFIG.races.length;
    this.iRace = (this.iRace + sens + n) % n;
    this.chargerRace();
  }

  changerAnim(sens) {
    const n = this.desc.animations.length;
    this.iAnim = (this.iAnim + sens + n) % n;
    this.lancerAnim();
  }

  /** Recalcule les positions quand la hauteur logique change. */
  redimensionne() {
    const z = this.ecran.hautZone;
    const L = this.ecran.L;
    this.solY = z + 160;
    const [rG, rD, aG, aD] = this.boutons;
    rG.placer(4, z + 200, 18, 14);
    rD.placer(L - 22, z + 200, 18, 14);
    aG.placer(4, z + 220, 18, 14);
    aD.placer(L - 22, z + 220, 18, 14);
  }

  // ---------------- Boucle ----------------

  maj(dt) {
    if (!this.animateur) return;
    if (this.pause > 0) {
      this.pause -= dt;
      if (this.pause <= 0) this.lancerAnim();
    }
    this.animateur.maj(dt);

    // En marche, le chat fait des allers-retours
    if (this.animId === 'marche') {
      this.chatX += (this.miroir ? -1 : 1) * this.vitesse * dt;
      const L = this.ecran.L;
      if (this.chatX > L - 24) { this.chatX = L - 24; this.miroir = true; }
      if (this.chatX < 24) { this.chatX = 24; this.miroir = false; }
    }

    // Particules (cœurs, étincelles)
    for (const p of this.particules) {
      p.vie -= dt;
      p.y += p.vy * dt;
      p.x += p.vx * dt;
    }
    this.particules = this.particules.filter((p) => p.vie > 0);
  }

  dessiner(ctx) {
    const { L, H, facteur } = this.ecran;
    const z = this.ecran.hautZone;

    // Fond : marges (zones qui peuvent être coupées) + zone garantie 144×256
    ctx.fillStyle = C.marge;
    ctx.fillRect(0, 0, L, H);
    ctx.fillStyle = C.zone;
    ctx.fillRect(0, z, L, CONFIG.ecran.hauteurMin);
    // Guides pointillés aux limites de la zone garantie
    ctx.fillStyle = C.guide;
    for (let x = 0; x < L; x += 4) {
      ctx.fillRect(x, z, 2, 1);
      ctx.fillRect(x, z + CONFIG.ecran.hauteurMin - 1, 2, 1);
    }
    if (z >= 11) {
      police.ecrire(ctx, 'marge', L / 2, Math.floor((z - 10) / 2), { couleur: C.guide, align: 'centre' });
      police.ecrire(ctx, 'marge', L / 2, H - z + Math.floor((z - 10) / 2), { couleur: C.guide, align: 'centre' });
    }

    // Textes d'info
    const e = (t, y, couleur = C.encre) => police.ecrire(ctx, t, L / 2, y, { couleur, align: 'centre' });
    e(CONFIG.nomDuJeu, z + 6);
    e('test des sprites', z + 18, C.encreDouce);
    e(`écran ${L}×${H} · pixel ×${facteur}`, z + 32, C.encreDouce);
    e(estStandalone() ? "mode : écran d'accueil" : 'mode : navigateur', z + 44, C.encreDouce);
    e('tape le chat = animation', z + 62, C.encreDouce);
    e('appui long = miroir', z + 74, C.encreDouce);
    e('glisse le doigt = cœurs', z + 86, C.encreDouce);

    // Sol + chat
    ctx.fillStyle = C.guide;
    ctx.fillRect(12, this.solY, L - 24, 1);
    if (this.animateur) {
      this.animateur.dessiner(ctx, this.chatX, this.solY, this.miroir);
      const a = this.animateur.anim;
      e(`${a.id}  ${this.animateur.frame + 1}/${a.frames}`, this.solY + 12);
      e(`source : ${a.source}`, this.solY + 24, a.source === 'png' ? C.vert : C.encreDouce);
    } else {
      e('chargement…', this.solY - 20);
    }

    // Sélecteurs race / animation
    e(this.race.nom, z + 202);
    e('animation', z + 222, C.encreDouce);
    for (const b of this.boutons) b.dessiner(ctx);

    // Test de la police
    e('Câlins, pâtée, cœur ♥ !', z + 240);

    // Particules
    for (const p of this.particules) {
      police.ecrire(ctx, p.car, p.x, p.y, { couleur: p.couleur, align: 'centre' });
    }
  }

  // ---------------- Tactile ----------------

  chatContient(p) {
    return Math.abs(p.x - this.chatX) <= 16 && p.y <= this.solY && p.y >= this.solY - 32;
  }

  surAppui(p) {
    for (const b of this.boutons) b.enfonce = b.contient(p);
    this.dernierCoeur = p;
  }

  surRelache() {
    for (const b of this.boutons) b.enfonce = false;
  }

  surTap(p) {
    const b = this.boutons.find((b) => b.contient(p));
    if (b) { b.action(); return; }
    if (this.chatContient(p)) { this.changerAnim(+1); return; }
    // ailleurs : petites étincelles
    for (let i = 0; i < 4; i++) {
      this.particules.push({
        car: '*', x: p.x, y: p.y - 5, couleur: C.jaune, vie: 400,
        vx: (Math.random() - 0.5) * 0.08, vy: (Math.random() - 0.5) * 0.08,
      });
    }
  }

  surAppuiLong(p) {
    if (this.chatContient(p)) this.miroir = !this.miroir;
  }

  surGlisse(p) {
    for (const b of this.boutons) b.enfonce = false;
    // un cœur tous les 6 px parcourus
    const d = this.dernierCoeur;
    if (!d || Math.hypot(p.x - d.x, p.y - d.y) >= 6) {
      this.particules.push({
        car: '♥', x: p.x, y: p.y - 8, couleur: C.accent, vie: 900,
        vx: (Math.random() - 0.5) * 0.02, vy: -0.03,
      });
      this.dernierCoeur = p;
    }
  }
}
