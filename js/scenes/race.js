/*
  scenes/race.js — choix de la race : grille de 6 chats animés.
  Le chat sélectionné ronronne ; « Celui-là ! » passe au choix du prénom.
*/

import { CONFIG } from '../config.js';
import { police } from '../police.js';
import { chargerChat, Animateur } from '../sprites.js';
import { Bouton, GroupeBoutons, dessinerPiece, panneau, reperes } from '../ui.js';
import { SceneNom } from './nom.js';

const C = CONFIG.couleurs;
const CELL_L = 44;
const CELL_H = 48;

export class SceneRace {
  /** @param {string|null} raceInitiale race déjà choisie (retour depuis le prénom) */
  constructor(raceInitiale = null) {
    this.raceInitiale = raceInitiale;
  }

  async entrer(jeu) {
    this.jeu = jeu;
    this.ecran = jeu.ecran;
    const chats = await Promise.all(CONFIG.races.map((r) => chargerChat(r.id)));
    this.animateurs = chats.map((c) => {
      const a = new Animateur(c);
      a.temps = Math.random() * 250; // pour qu'ils ne respirent pas tous en même temps
      return a;
    });
    this.choix = CONFIG.races.findIndex((r) => r.id === this.raceInitiale);
    if (this.choix >= 0) this.animateurs[this.choix].jouer('ronron');

    this.valider = new Bouton({
      texte: 'Celui-là !',
      action: () => jeu.changerScene(new SceneNom(CONFIG.races[this.choix].id)),
    });
    this.valider.actif = this.choix >= 0;
    this.boutons = new GroupeBoutons([this.valider]);
    this.redimensionne();
  }

  redimensionne() {
    const z = this.ecran.hautZone;
    this.panneauY = z + 12;
    this.grilleY = z + 30;
    this.valider.placer(27, reperes(this.ecran).bas, 90, 20);
  }

  /** Rectangle de la case n° i. */
  caseRect(i) {
    const col = i % 3;
    const lig = Math.floor(i / 3);
    return { x: 4 + col * (CELL_L + 2), y: this.grilleY + lig * (CELL_H + 2), w: CELL_L, h: CELL_H };
  }

  maj(dt) {
    for (const a of this.animateurs) a.maj(dt);
  }

  dessiner(ctx) {
    dessinerPiece(ctx, this.ecran);
    const py = this.panneauY;
    const cx = this.ecran.L / 2;
    panneau(ctx, 2, py, 140, 138);
    police.ecrire(ctx, 'Choisis ton chat', cx, py + 5, { couleur: C.encre, align: 'centre' });

    this.animateurs.forEach((a, i) => {
      const r = this.caseRect(i);
      const choisi = i === this.choix;
      panneau(ctx, r.x, r.y, r.w, r.h, choisi ? C.jaune : C.papierSombre, choisi ? C.encre : C.guide);
      a.dessiner(ctx, r.x + r.w / 2, r.y + r.h - 5);
    });

    const texte = this.choix >= 0 ? CONFIG.races[this.choix].nom : 'touche un chat';
    police.ecrire(ctx, texte, cx, py + 123, {
      couleur: this.choix >= 0 ? C.encre : C.encreDouce, align: 'centre',
    });
    this.boutons.dessiner(ctx);
  }

  surAppui(p) { this.boutons.surAppui(p); }
  surRelache() { this.boutons.relacher(); }
  surGlisse() { this.boutons.relacher(); }

  surTap(p) {
    if (this.boutons.surTap(p)) return;
    for (let i = 0; i < 6; i++) {
      const r = this.caseRect(i);
      if (p.x >= r.x && p.x < r.x + r.w && p.y >= r.y && p.y < r.y + r.h) {
        if (this.choix >= 0) this.animateurs[this.choix].jouer('idle_assis');
        this.choix = i;
        this.animateurs[i].jouer('surpris', { surFin: (a) => a.jouer('ronron') });
        this.valider.actif = true;
      }
    }
  }
}
