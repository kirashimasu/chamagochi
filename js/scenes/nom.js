/*
  scenes/nom.js — donner un prénom au chat.

  Astuce iPhone : pour faire apparaître le clavier, il faut un vrai champ
  <input>. On en pose un, invisible, exactement par-dessus le champ dessiné
  dans le canvas. La joueuse tape dedans ; le texte, lui, est dessiné en
  police pixel dans le canvas.
*/

import { CONFIG } from '../config.js';
import { police } from '../police.js';
import { horloge } from '../horloge.js';
import { chargerChat, Animateur } from '../sprites.js';
import { Bouton, GroupeBoutons, dessinerPiece, panneau, reperes } from '../ui.js';
import { SceneRace } from './race.js';
import { SceneJeu } from './jeu.js';

const C = CONFIG.couleurs;
const LONGUEUR_MAX = 12;

/** Garde lettres (accents compris), espaces, tirets et apostrophes. */
function nettoyer(texte) {
  return texte.replace(/[^\p{L}\s'’-]/gu, '').replace(/\s+/g, ' ').slice(0, LONGUEUR_MAX);
}

export class SceneNom {
  constructor(race) {
    this.race = race;
  }

  async entrer(jeu) {
    this.jeu = jeu;
    this.ecran = jeu.ecran;
    this.nom = '';
    this.clignote = 0;
    this.animateur = new Animateur(await chargerChat(this.race));
    this.animateur.jouer('ronron');

    // Le vrai champ de saisie, invisible
    const champ = document.createElement('input');
    Object.assign(champ, {
      type: 'text', maxLength: LONGUEUR_MAX, autocomplete: 'off', spellcheck: false,
      className: 'saisie-cachee',
    });
    champ.setAttribute('autocapitalize', 'words');
    champ.setAttribute('autocorrect', 'off');
    champ.setAttribute('enterkeyhint', 'done');
    champ.setAttribute('aria-label', 'Prénom du chat');
    champ.addEventListener('input', () => {
      const net = nettoyer(champ.value);
      if (net !== champ.value) champ.value = net;
      this.nom = net;
      this.majBoutons();
    });
    champ.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { champ.blur(); this.valider(); }
    });
    document.body.append(champ);
    this.champ = champ;

    // Boutons : retour, suggestions, valider
    this.retour = new Bouton({ texte: '<', action: () => jeu.changerScene(new SceneRace(this.race)) });
    this.ok = new Bouton({ texte: "C'est parti !", action: () => this.valider() });
    this.suggestions = CONFIG.prenomsSuggeres.map((p) => new Bouton({
      texte: p,
      action: () => { this.champ.value = p; this.nom = p; this.majBoutons(); },
    }));
    this.boutons = new GroupeBoutons([this.retour, this.ok, ...this.suggestions]);
    this.majBoutons();
    this.redimensionne();
  }

  sortir() {
    this.champ.remove();
  }

  majBoutons() {
    this.ok.actif = this.nom.trim().length > 0;
  }

  redimensionne() {
    const z = this.ecran.hautZone;
    const r = reperes(this.ecran);
    const cx = this.ecran.L / 2;
    this.panneauY = z + 12;
    this.champRect = { x: 14, y: z + 28, w: 116, h: 18 };
    this.solY = r.sol;

    // Suggestions : en lignes centrées
    let ligne = [];
    let y = z + 54;
    const placerLigne = () => {
      const total = ligne.reduce((s, b) => s + b.w, 0) + (ligne.length - 1) * 4;
      let x = Math.round(cx - total / 2);
      for (const b of ligne) { b.placer(x, y, b.w, 14); x += b.w + 4; }
      ligne = [];
      y += 18;
    };
    for (const b of this.suggestions) {
      b.w = police.mesurer(b.texte) + 8;
      const largeurLigne = ligne.reduce((s, x) => s + x.w + 4, 0) + b.w;
      if (largeurLigne > 132) placerLigne();
      ligne.push(b);
    }
    if (ligne.length) placerLigne();
    this.panneauH = y - this.panneauY + 4;

    this.retour.placer(6, r.bas, 20, 20);
    this.ok.placer(32, r.bas, 90, 20);
    this.placerChamp();
  }

  /** Pose le <input> HTML pile sur le champ dessiné (conversion pixels de jeu → px CSS). */
  placerChamp() {
    const r = this.ecran.canvas.getBoundingClientRect();
    const k = r.width / this.ecran.L;
    const { x, y, w, h } = this.champRect;
    Object.assign(this.champ.style, {
      left: r.left + x * k + 'px',
      top: r.top + y * k + 'px',
      width: w * k + 'px',
      height: h * k + 'px',
    });
  }

  valider() {
    const nom = this.nom.trim();
    if (!nom) return;
    const jeu = this.jeu;
    const maintenant = horloge.maintenant();
    Object.assign(jeu.etat, {
      chat: { race: this.race, nom, adopteLe: maintenant },
      jauges: { ...CONFIG.jauges.initiales },
      derniereMaj: maintenant,
      lumiere: true,
      dortSeul: false,
      tas: 0,
      tasCompteur: 0,
      tutoFait: false,
    });
    jeu.sauvegarder();
    jeu.changerScene(new SceneJeu({ arrivee: true }));
  }

  maj(dt) {
    this.animateur.maj(dt);
    this.clignote = (this.clignote + dt) % 1000;
  }

  dessiner(ctx) {
    dessinerPiece(ctx, this.ecran);
    const cx = this.ecran.L / 2;
    panneau(ctx, 2, this.panneauY, 140, this.panneauH);
    police.ecrire(ctx, 'Son petit nom ?', cx, this.panneauY + 5, { couleur: C.encre, align: 'centre' });

    // Champ dessiné
    const { x, y, w, h } = this.champRect;
    const actif = document.activeElement === this.champ;
    panneau(ctx, x, y, w, h, '#ffffff', actif ? C.accent : C.encre);
    if (this.nom) {
      police.ecrire(ctx, this.nom, x + w / 2, y + 4, { couleur: C.encre, align: 'centre' });
    } else if (!actif) {
      police.ecrire(ctx, 'touche ici', x + w / 2, y + 4, { couleur: C.encreDouce, align: 'centre' });
    }
    if (actif && this.clignote < 500) { // curseur
      const fin = x + w / 2 + police.mesurer(this.nom) / 2 + 1;
      ctx.fillStyle = C.accent;
      ctx.fillRect(Math.round(fin), y + 4, 1, 9);
    }

    this.animateur.dessiner(ctx, cx, this.solY);
    this.boutons.dessiner(ctx);
  }

  surAppui(p) {
    this.boutons.surAppui(p);
    // taper ailleurs que sur le champ ferme le clavier
    if (document.activeElement === this.champ) this.champ.blur();
  }
  surRelache() { this.boutons.relacher(); }
  surGlisse() { this.boutons.relacher(); }
  surTap(p) { this.boutons.surTap(p); }
}
