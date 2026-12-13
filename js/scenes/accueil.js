/*
  scenes/accueil.js — « Ajoute-moi à ton écran d'accueil ! »

  Affiché quand le jeu est ouvert dans Safari sur iPhone (pas depuis l'icône).
  Pourquoi : sur iOS, l'appli de l'écran d'accueil a son PROPRE stockage, séparé
  de Safari, et elle s'ouvre en plein écran. On veut donc qu'on y joue là.
  « Jouer quand même » permet de passer (le jeu marche aussi dans Safari).

  Pour le voir sur l'ordinateur : ajouter ?accueil à l'adresse.
*/

import { CONFIG } from '../config.js';
import { police } from '../police.js';
import { chargerChat, Animateur } from '../sprites.js';
import { chargerVisuels } from '../visuels.js';
import { Bouton, GroupeBoutons, dessinerPiece, panneau, reperes } from '../ui.js';

const C = CONFIG.couleurs;

/** Petite icône « Partager » d'iOS (carré ouvert + flèche vers le haut), 9 × 11. */
function iconePartager(ctx, x, y, couleur) {
  ctx.fillStyle = couleur;
  const px = (a, b, w = 1, h = 1) => ctx.fillRect(x + a, y + b, w, h);
  px(4, 0); px(3, 1, 3); px(2, 2); px(6, 2); px(4, 1, 1, 7); // flèche
  px(0, 4, 3); px(6, 4, 3);                                  // haut du carré
  px(0, 4, 1, 7); px(8, 4, 1, 7); px(0, 10, 9);              // côtés et bas
}

/** Petite icône « Sur l'écran d'accueil » (carré avec un +), 9 × 9. */
function iconeAjouter(ctx, x, y, couleur) {
  ctx.fillStyle = couleur;
  const px = (a, b, w = 1, h = 1) => ctx.fillRect(x + a, y + b, w, h);
  px(0, 0, 9); px(0, 8, 9); px(0, 0, 1, 9); px(8, 0, 1, 9);
  px(2, 4, 5); px(4, 2, 1, 5);
}

export class SceneAccueil {
  /** @param suite la scène à lancer si on choisit « Jouer quand même » */
  constructor(suite) { this.suite = suite; }

  async entrer(jeu) {
    this.jeu = jeu;
    this.ecran = jeu.ecran;
    this.ecran.definirFond(C.bandes);
    await chargerVisuels();
    const race = jeu.etat.chat ? jeu.etat.chat.race : 'tigre_roux';
    this.animateur = new Animateur(await chargerChat(race));
    this.animateur.jouer('idle_assis');
    this.temps = 0;
    this.boutons = new GroupeBoutons([
      new Bouton({ texte: 'Jouer quand même', discret: true, action: () => jeu.changerScene(this.suite) }),
    ]);
    this.redimensionne();
  }

  redimensionne() {
    const r = reperes(this.ecran);
    this.solY = r.sol;
    this.boutons.boutons[0].placer(22, r.bas, 100, 20);
  }

  maj(dt) {
    this.temps += dt;
    this.animateur.maj(dt);
  }

  dessiner(ctx) {
    const z = this.ecran.hautZone;
    const L = this.ecran.L;
    dessinerPiece(ctx, this.ecran);

    // Le texte d'abord découpé en lignes, pour connaître la hauteur du panneau
    const x = 8, y = z + 8, w = L - 16;
    const il = police.interligne;
    const etapes = [
      ['Touche Partager', iconePartager],
      ["Sur l'écran d'accueil", iconeAjouter],
      ["Ouvre l'icône", null],
    ].map(([t, icone]) => ({ lignes: police.decouper(t, w - 44), icone }));
    const note = this.jeu.etat.chat
      ? police.decouper('Ton chat est ici : Exporter (Réglages), puis Importer dans l\'appli.', w - 12) : [];
    let h = 36;
    for (const e of etapes) h += Math.max(14, e.lignes.length * il) + 6;
    if (note.length) h += note.length * il + 6;
    panneau(ctx, x, y, w, h);
    police.ecrire(ctx, 'Installe-moi !', L / 2, y + 7, { couleur: C.encre, align: 'centre' });
    police.ecrire(ctx, "sur ton écran d'accueil", L / 2, y + 19, { couleur: C.encreDouce, align: 'centre' });

    // Étapes numérotées, avec les petites icônes d'iOS
    let ly = y + 36;
    etapes.forEach((e, i) => {
      panneau(ctx, x + 6, ly - 2, 13, 13, C.accent);
      police.ecrire(ctx, String(i + 1), x + 12, ly + 1, { couleur: C.papier, align: 'centre' });
      e.lignes.forEach((t, j) => police.ecrire(ctx, t, x + 24, ly + j * il, { couleur: C.encre }));
      if (e.icone) e.icone(ctx, x + w - 15, ly, C.accentSombre);
      ly += Math.max(14, e.lignes.length * il) + 6;
    });

    // Un chat existe déjà dans Safari : il faut l'emporter (stockages séparés)
    note.forEach((t, j) => police.ecrire(ctx, t, L / 2, ly + j * il, { couleur: C.encreDouce, align: 'centre' }));

    // Le chat
    this.animateur.dessiner(ctx, L / 2, this.solY);
    this.boutons.dessiner(ctx);
  }

  surAppui(p) { this.boutons.surAppui(p); }
  surRelache() { this.boutons.relacher(); }
  surGlisse() { this.boutons.relacher(); }
  surTap(p) { this.boutons.surTap(p); }
}
