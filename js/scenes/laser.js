/*
  scenes/laser.js — mini-jeu du pointeur laser (~25 s).

  Le doigt promène un point rouge sur le parquet ; le chat lui court après.
  Quand il le rattrape après une vraie course (CONFIG.laser.chasseMin px), il
  bondit dessus : « attrapé ! ». Lever le doigt éteint le laser.
  À la fin : bonheur gagné (selon le nombre de prises), un peu d'énergie et de
  faim dépensées. Tous les réglages sont dans CONFIG.laser.
*/

import { CONFIG } from '../config.js';
import { police } from '../police.js';
import { horloge } from '../horloge.js';
import { audio } from '../audio.js';
import { chargerChat } from '../sprites.js';
import { chargerVisuels, dessiner as dessinerVisuel, visuelObjet } from '../visuels.js';
import { avancer, ajouter } from '../simulation.js';
import { Chat } from '../cat.js';
import { Bouton, GroupeBoutons, Particules, dessinerPiece, bulleTexte, panneau, reperes } from '../ui.js';
import { SceneJeu } from './jeu.js';

const C = CONFIG.couleurs;
const CL = CONFIG.laser;
const DUREE_BOND = 540; // ms : l'animation « bondir » (6 frames × 90 ms)

export class SceneLaser {
  constructor({ chatX = 72 } = {}) {
    this.chatX = chatX;
  }

  async entrer(jeu) {
    this.jeu = jeu;
    this.etat = jeu.etat;
    this.ecran = jeu.ecran;
    await chargerVisuels();
    this.chat = new Chat(await chargerChat(this.etat.chat.race));
    this.chat.x = this.chatX;
    // il garde ses accessoires pour jouer
    this.chat.accessoires = Object.entries(this.etat.porte)
      .filter(([, id]) => id)
      .map(([place, id]) => ({ place, visuel: visuelObjet(id, 'accessoire') }));
    this.particules = new Particules();

    this.point = null;        // position du laser (null = éteint)
    this.reste = CL.duree;    // temps restant (ms)
    this.demarre = false;     // le chrono part au premier contact
    this.prises = 0;
    this.chasse = 0;          // distance courue depuis la dernière prise
    this.bond = null;         // { t } pendant un bond
    this.fin = null;          // { gain } quand la partie est finie
    this.tPoint = 0;          // pour faire « pulser » le point

    this.bQuitter = new Bouton({ texte: 'x', discret: true, action: () => this.terminer() });
    this.bRetour = new Bouton({ texte: 'Retour', action: () => this.jeu.changerScene(new SceneJeu({ chatX: this.chat.x, apresLaser: true })) });
    this.boutons = new GroupeBoutons([this.bQuitter]);
    this.boutonsFin = new GroupeBoutons([this.bRetour]);
    this.redimensionne();
    audio.jouer('miaou');
  }

  redimensionne() {
    const { L, H } = this.ecran;
    this.solY = reperes(this.ecran).sol;
    this.bQuitter.placer(L - 18, 3, 16, 14);
    this.finY = this.ecran.hautZone + 60;
    this.bRetour.placer(27, this.finY + 58, 90, 20);
    this.basPoint = H - 10;
  }

  /** Le point suit le doigt, mais reste sur le parquet (un peu au-dessus du doigt pour le voir). */
  placerPoint(p) {
    this.point = {
      x: Math.max(8, Math.min(this.ecran.L - 8, p.x)),
      y: Math.max(this.solY - 6, Math.min(this.basPoint, p.y - 14)),
    };
  }

  // ------------------------------------------------------------------

  maj(dt) {
    avancer(this.etat, horloge.maintenant()); // le temps continue de passer
    this.tPoint += dt;
    this.particules.maj(dt);
    const chat = this.chat;
    const a = chat.anim;

    if (this.fin) {
      chat.dy = 0;
      a.jouer('ronron');
      a.maj(dt);
      return;
    }

    if (this.demarre) {
      this.reste -= dt;
      if (this.reste <= 0) { this.terminer(); return; }
    }

    if (this.bond) {
      // en plein bond : petit arc de cercle
      this.bond.t += dt;
      const u = Math.min(1, this.bond.t / DUREE_BOND);
      chat.dy = -Math.round(9 * Math.sin(Math.PI * u));
      if (u >= 1) {
        this.bond = null;
        chat.dy = 0;
        this.prises += 1;
        this.chasse = 0;
        audio.jouer('attrape');
        this.particules.gerbe(5, { car: '*', x: chat.x + (chat.miroir ? -8 : 8), y: this.solY - 8, couleur: C.jaune, vie: 600 });
      }
      a.maj(dt);
      return;
    }

    const pt = this.point;
    if (!pt) {
      // laser éteint : il attend, assis, en regardant où il était
      a.jouer('idle_assis');
      a.maj(dt);
      return;
    }

    const d = pt.x - chat.x;
    if (Math.abs(d) > 3) {
      // il court (animation de marche jouée 2,5× plus vite)
      const pas = Math.min(Math.abs(d), CL.vitesse * dt);
      chat.x += Math.sign(d) * pas;
      chat.miroir = d < 0;
      this.chasse += pas;
      a.jouer('marche');
      a.maj(dt * 2.5);
    } else if (this.chasse >= CL.chasseMin) {
      // rattrapé après une vraie course : il bondit dessus
      this.bond = { t: 0 };
      a.jouer('bondir', { forcer: true });
      a.maj(dt);
    } else {
      // le point ne bouge pas assez : il le fixe, prêt à bondir
      a.jouer('idle_couche');
      a.maj(dt);
    }
  }

  terminer() {
    if (this.fin) return;
    this.point = null;
    this.bond = null;
    const gain = Math.min(CL.bonheurMax, CL.bonheurBase + this.prises * CL.bonheurParPrise);
    ajouter(this.etat, 'bonheur', gain);
    ajouter(this.etat, 'energie', -CL.energie);
    ajouter(this.etat, 'faim', -CL.faim);
    const s = this.etat.stats;
    s.parties += 1;
    const record = this.prises > s.recordLaser;
    if (record) s.recordLaser = this.prises;
    this.fin = { gain, record: record && this.prises > 0 };
    audio.jouer('jingle');
    this.particules.gerbe(6, { car: '♥', x: this.chat.x, y: this.solY - 34, couleur: C.accent, vie: 1200 });
    this.jeu.sauvegarder();
  }

  // ------------------------------------------------------------------

  dessiner(ctx) {
    const { L } = this.ecran;
    dessinerPiece(ctx, this.ecran);

    // Le point laser est sous le chat (il est sur le parquet)
    if (this.point) {
      const f = Math.floor(this.tPoint / 150) % 2;
      dessinerVisuel(ctx, 'laser', this.point.x - 4, this.point.y - 4, f);
    }
    this.chat.dessiner(ctx, this.solY);
    this.particules.dessiner(ctx);

    if (this.fin) {
      this.dessinerFin(ctx);
      return;
    }

    // Haut d'écran : temps restant et prises
    panneau(ctx, 2, 2, 84, 16);
    const s = Math.ceil(this.reste / 1000);
    police.ecrire(ctx, `${s} s · ${this.prises} ♥`, 44, 5, { couleur: C.encre, align: 'centre' });
    this.boutons.dessiner(ctx);

    if (!this.demarre) {
      const nom = this.etat.chat.nom;
      bulleTexte(ctx, `Glisse le doigt sur le parquet : ${nom} va chasser le point rouge !`, L / 2, this.ecran.hautZone + 28, 136);
    }
  }

  dessinerFin(ctx) {
    const y = this.finY;
    const cx = this.ecran.L / 2;
    panneau(ctx, 12, y, 120, 84);
    const nom = this.etat.chat.nom;
    const n = this.prises;
    police.ecrire(ctx, n > 0 ? 'Bravo !' : 'Fini !', cx, y + 7, { couleur: C.encre, align: 'centre' });
    police.ecrire(ctx, n === 0 ? `${nom} a bien couru.` : `Attrapé ${n} fois`, cx, y + 21, { couleur: C.encreDouce, align: 'centre' });
    police.ecrire(ctx, `♥ +${this.fin.gain}`, cx, y + 34, { couleur: C.accent, align: 'centre' });
    if (this.fin.record) police.ecrire(ctx, 'record !', cx, y + 45, { couleur: C.accentSombre, align: 'centre' });
    this.boutonsFin.dessiner(ctx);
  }

  // ------------------------------------------------------------------

  groupe() { return this.fin ? this.boutonsFin : this.boutons; }

  surAppui(p) {
    const g = this.groupe();
    g.surAppui(p);
    if (this.fin || g.boutons.some((b) => b.contient(p))) return;
    this.demarre = true;
    this.placerPoint(p);
  }

  surGlisse(p) {
    this.groupe().relacher();
    if (this.fin || !this.demarre) return;
    this.placerPoint(p);
  }

  surRelache() {
    this.groupe().relacher();
    this.point = null; // laser éteint
  }

  surTap(p) {
    this.groupe().surTap(p);
  }
}
