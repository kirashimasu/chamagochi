/*
  scenes/titre.js — écran titre (première partie uniquement).
  Le nom du jeu, un chat qui change de race, et « Commencer ».
*/

import { CONFIG } from '../config.js';
import { police } from '../police.js';
import { chargerChat, Animateur } from '../sprites.js';
import { chargerVisuels } from '../visuels.js';
import { Bouton, GroupeBoutons, dessinerPiece, panneau, reperes } from '../ui.js';
import { SceneRace } from './race.js';

const C = CONFIG.couleurs;

export class SceneTitre {
  async entrer(jeu) {
    this.jeu = jeu;
    this.ecran = jeu.ecran;
    this.ecran.definirFond(C.bandes);
    await chargerVisuels();

    // On charge les 6 races (elles serviront aussi à l'écran suivant)
    this.chats = await Promise.all(CONFIG.races.map((r) => chargerChat(r.id)));
    this.iRace = 0;
    this.animateur = new Animateur(this.chats[0]);
    this.temps = 0;

    this.boutons = new GroupeBoutons([
      new Bouton({ texte: 'Commencer', action: () => jeu.changerScene(new SceneRace()) }),
    ]);
    this.redimensionne();
  }

  redimensionne() {
    const r = reperes(this.ecran);
    this.solY = r.sol;
    this.boutons.boutons[0].placer(32, r.bas, 80, 20);
  }

  maj(dt) {
    this.temps += dt;
    // Toutes les 2,5 s, un autre chat (petit saut de surprise au changement)
    if (this.temps > 2500) {
      this.temps = 0;
      this.iRace = (this.iRace + 1) % this.chats.length;
      this.animateur = new Animateur(this.chats[this.iRace]);
      this.animateur.jouer('surpris', { surFin: (a) => a.jouer('idle_assis') });
    }
    this.animateur.maj(dt);
  }

  dessiner(ctx) {
    const z = this.ecran.hautZone;
    dessinerPiece(ctx, this.ecran);

    // Titre en gros (police ×2) sur un panneau — en ×1 si le nom est trop long
    const titre = CONFIG.nomDuJeu;
    const cx = this.ecran.L / 2;
    const e = police.mesurer(titre, 2) + 16 <= this.ecran.L - 4 ? 2 : 1;
    const l = police.mesurer(titre, e);
    panneau(ctx, Math.round(cx - l / 2 - 8), z + 24, l + 16, 10 * e + 12);
    police.ecrire(ctx, titre, cx, z + 30, { couleur: C.encre, align: 'centre', echelle: e });

    this.animateur.dessiner(ctx, cx, this.solY);
    this.boutons.dessiner(ctx);
  }

  surAppui(p) { this.boutons.surAppui(p); }
  surRelache() { this.boutons.relacher(); }
  surGlisse() { this.boutons.relacher(); }
  surTap(p) { this.boutons.surTap(p); }
}
