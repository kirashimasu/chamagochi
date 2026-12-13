/*
  cat.js — le comportement du chat à l'écran.

  Le chat a un « mode » :
    libre    il vit sa vie selon son humeur (se promène, se couche, fait sa toilette…)
    marche   il va vers un point, puis enchaîne sur une suite (ex. manger)
    occupe   il joue une animation précise (manger, griffer, s'étirer…)
    caresse  il ronronne tant qu'on le caresse

  L'humeur (calculée dans simulation.js) choisit l'animation de repos :
    dort → dormir · affame → affame · fatigue → idle_couche
    sale / triste → boude · content → idle_assis ou idle_couche (+ promenades)

  Vie autonome (jalon 3) : il se promène, change de pose, fait sa toilette,
  s'étire, va taper dans sa pelote (qui roule et peut se dérouler), et suit
  parfois le doigt du regard.

  Jalon 4 : il porte ses accessoires, dort sur son coussin (s'il l'a) et grimpe
  parfois sur l'arbre à chat. « hauteur » = de combien il est au-dessus du sol
  (négatif = plus haut), utilisé pour le perchoir.
*/

import { CONFIG } from './config.js';
import { Animateur } from './sprites.js';

const CC = CONFIG.chat;
const hasard = (a, b) => a + Math.random() * (b - a);

export class Chat {
  /** @param sprite chat chargé par chargerChat() */
  constructor(sprite) {
    this.anim = new Animateur(sprite);
    this.x = 90;
    this.miroir = false;    // true = regarde à gauche
    this.mode = 'libre';
    this.cible = null;
    this.apres = null;
    this.duree = null;
    this.idee = hasard(...CC.pause); // ms avant la prochaine idée de promenade
    this.pose = 'idle_assis';         // pose de repos quand il est content
    this.humeur = null;
    this.lieux = { gamelle: 40 };     // positions utiles, fournies par la scène
    this.dy = 0;                      // petit décalage vertical (sauts du mini-jeu)
    this.hauteur = 0;                 // 0 = au sol ; négatif = perché sur l'arbre
    this.saut = null;                 // saut en cours vers/depuis le perchoir
    this.perchReste = 0;              // ms avant de redescendre
    this.accessoires = [];            // [{ place, visuel }] fournis par la scène
    // lieux.coussin = x du coussin (ou null) ; lieux.arbre = { x, hauteur } (ou null)
    this.lieux.coussin = null;
    this.lieux.arbre = null;
    this.surPerche = () => {};        // appelé la 1re fois qu'il arrive là-haut (souvenir)
    // Fournis par la scène : où est la pelote (x, ou null si indisponible),
    // et que faire quand il la tape (sens = +1 vers la droite, -1 vers la gauche)
    this.pelote = () => null;
    this.surPelote = () => {};
  }

  // ---------------- Commandes ----------------

  /** Marcher jusqu'à x, puis appeler apres(). */
  allerA(x, apres = null) {
    // perché ? il redescend d'abord
    if (this.hauteur !== 0 && !this.saut) {
      this.descendre(() => this.allerA(x, apres));
      return;
    }
    this.mode = 'marche';
    this.cible = Math.round(x);
    this.apres = apres;
    if (Math.abs(this.cible - this.x) >= 1) {
      this.miroir = this.cible < this.x;
      this.anim.jouer('marche');
    }
  }

  /**
   * Jouer une animation. duree en ms (sinon : jusqu'à la fin d'une anim sans boucle).
   * apres() est appelée à la fin, puis le chat redevient libre.
   */
  faire(animId, { duree = null, apres = null, interruptible = true } = {}) {
    this.mode = 'occupe';
    this.duree = duree;
    this.apres = apres;
    this.interruptible = interruptible; // une caresse peut-elle l'interrompre ?
    this.anim.jouer(animId, { forcer: true });
  }

  /** Appelé à chaque coup de caresse. Renvoie false s'il est trop occupé (il mange…). */
  caresser() {
    if (this.mode === 'occupe' && !this.interruptible) return false;
    if (this.mode === 'marche' && this.apres) return false; // il va quelque part exprès
    this.mode = 'caresse';
    this.finCaresse = 700;
    this.anim.jouer(this.humeur === 'dort' ? 'dormir' : 'ronron');
    return true;
  }

  /** Saut vers le perchoir (haut = true) ou vers le sol, puis apres(). */
  sauter(haut, apres = null) {
    const arbre = this.lieux.arbre;
    if (haut && !arbre) return;
    this.mode = 'occupe';
    this.duree = 540;
    this.interruptible = false;
    this.saut = { t: 0, de: this.hauteur, a: haut ? arbre.hauteur : 0 };
    this.apres = () => {
      this.hauteur = this.saut.a;
      this.saut = null;
      if (haut) {
        this.perchReste = hasard(...CC.dureePerche);
        this.pose = 'idle_couche';
        this.surPerche();
      }
      if (apres) apres();
    };
    this.anim.jouer('bondir', { forcer: true });
  }

  monterArbre() {
    const arbre = this.lieux.arbre;
    if (!arbre || this.hauteur !== 0) return false;
    this.allerA(arbre.x, () => { this.miroir = false; this.sauter(true); });
    return true;
  }

  descendre(apres = null) {
    if (this.hauteur === 0) { if (apres) apres(); return; }
    this.miroir = true; // il saute vers la gauche, côté pièce
    this.sauter(false, apres);
  }

  /** Revenir au comportement libre tout de suite. */
  liberer() {
    this.mode = 'libre';
    this.apres = null;
    this.idee = hasard(...CC.pause);
  }

  /** Tourne la tête vers x (s'il est libre et réveillé). */
  regarder(x) {
    if (this.mode !== 'libre' || this.humeur === 'dort') return;
    if (Math.abs(x - this.x) < 4) return;
    this.miroir = x < this.x;
    this.idee = Math.max(this.idee, 1500); // il reste à regarder, pas de promenade tout de suite
  }

  /** Va taper dans la pelote (si elle est là). Renvoie false sinon. */
  allerJouerPelote() {
    const px = this.pelote();
    if (px === null) return false;
    const sens = this.x <= px ? 1 : -1;              // il la pousse en s'éloignant de lui
    const place = Math.max(16, Math.min(128, px - sens * 12));
    this.allerA(place, () => {
      this.miroir = sens < 0;
      this.faire('griffe', {
        apres: () => {
          // la pelote a peut-être bougé entre-temps
          const ici = this.pelote();
          if (ici !== null && Math.abs(ici - this.x) <= 16) this.surPelote(sens);
        },
      });
    });
    return true;
  }

  get occupe() {
    return this.mode === 'occupe' || this.mode === 'marche';
  }

  // ---------------- Boucle ----------------

  maj(dt, humeur) {
    // Changements d'humeur importants : s'endormir / se réveiller
    if (humeur !== this.humeur) {
      const avant = this.humeur;
      this.humeur = humeur;
      if (humeur === 'dort' && avant !== null) {
        this.liberer();
        // il va se coucher sur son coussin (sauf s'il est perché : il dort là-haut)
        const c = this.lieux.coussin;
        if (c !== null && this.hauteur === 0 && Math.abs(this.x - c) > 2) this.allerA(c);
      } else if (avant === 'dort' && !this.occupe) {
        this.faire('etirer'); // réveil
      }
    }

    switch (this.mode) {
      case 'marche': {
        const d = this.cible - this.x;
        const pas = CC.vitesse * dt;
        if (Math.abs(d) <= pas) {
          this.x = this.cible;
          const suite = this.apres;
          this.liberer();
          if (suite) suite();
        } else {
          this.x += Math.sign(d) * pas;
        }
        break;
      }
      case 'occupe': {
        if (this.saut) {
          // saut en arc de cercle entre le sol et le perchoir
          const sa = this.saut;
          sa.t += dt;
          const u = Math.min(1, sa.t / 540);
          this.hauteur = Math.round(sa.de + (sa.a - sa.de) * u - 10 * Math.sin(Math.PI * u));
        }
        let fini = false;
        if (this.duree !== null) {
          this.duree -= dt;
          fini = this.duree <= 0;
        } else {
          fini = this.anim.fini;
        }
        if (fini) {
          const suite = this.apres;
          this.liberer();
          if (suite) suite();
        }
        break;
      }
      case 'caresse':
        this.finCaresse -= dt;
        if (this.finCaresse <= 0) this.liberer();
        break;
      default:
        this.vieLibre(dt);
    }

    this.anim.maj(dt);
  }

  /** Ce que fait le chat quand personne ne lui demande rien. */
  vieLibre(dt) {
    const h = this.humeur;
    const repos = {
      dort: 'dormir', affame: 'affame', fatigue: 'idle_couche',
      sale: 'boude', triste: 'boude', content: this.pose,
    }[h] || 'idle_assis';
    this.anim.jouer(repos);

    if (h === 'dort' || h === 'fatigue') return; // il ne bouge pas

    // Perché : il reste là-haut un moment, puis redescend (tout de suite s'il a un besoin)
    if (this.hauteur !== 0) {
      this.perchReste -= dt;
      if (this.perchReste <= 0 || h !== 'content') this.descendre();
      return;
    }

    this.idee -= dt;
    if (this.idee > 0) return;
    this.idee = hasard(...CC.pause);

    if (h === 'affame') {
      // il va réclamer à côté de sa gamelle
      if (Math.random() < 0.5) this.allerA(this.lieux.gamelle + 20, () => { this.miroir = true; });
      return;
    }
    if (h !== 'content') {
      // boudeur : il change juste de place de temps en temps
      if (Math.random() < 0.3) this.allerA(hasard(CC.zoneMin, CC.zoneMax));
      return;
    }

    const r = Math.random();
    if (r < CC.chancePelote && this.allerJouerPelote()) return;
    if (r > 1 - CC.chanceArbre && this.monterArbre()) return;
    if (r < 0.45) this.allerA(hasard(CC.zoneMin, CC.zoneMax));
    else if (r < 0.65) this.pose = this.pose === 'idle_assis' ? 'idle_couche' : 'idle_assis';
    else if (r < 0.85) { this.pose = 'idle_assis'; this.faire('toilette', { duree: 2400 }); }
    else this.faire('etirer');
  }

  // ---------------- Affichage et contact ----------------

  /** solY = ligne du sol (là où sont ses pattes). */
  /** Décalage vertical total : saut, perchoir, et un peu enfoncé dans son coussin. */
  get elevation() {
    const c = this.lieux.coussin;
    const surCoussin = c !== null && this.hauteur === 0 && Math.abs(this.x - c) <= 2 &&
      (this.anim.id === 'dormir' || this.anim.id === 'idle_couche');
    return this.dy + this.hauteur + (surCoussin ? -3 : 0);
  }

  dessiner(ctx, solY) {
    this.anim.dessiner(ctx, this.x, solY + this.elevation, this.miroir, this.accessoires);
  }

  /** Position de sa tête (pour poser une bulle de pensée au-dessus). */
  tete(solY) {
    return { x: this.x + (this.miroir ? -8 : 8), y: solY + this.elevation - 26 };
  }

  /** Le point p touche-t-il le chat ? (zone un peu large pour le doigt) */
  contient(p, solY) {
    const y = solY + this.elevation;
    return Math.abs(p.x - this.x) <= 15 && p.y <= y + 2 && p.y >= y - 30;
  }

  /**
   * Zone caressée : 'tete', 'dos' ou 'ventre'.
   * On raisonne dans la frame 32×32 « tournée vers la droite » : la tête est
   * en haut à droite, le ventre en bas à droite, le dos au milieu / à gauche.
   * (Approximation commune à toutes les poses.)
   */
  zone(p, solY) {
    let lx = Math.floor(p.x - (this.x - 16));
    const ly = Math.floor(p.y - (solY + this.elevation - 32));
    if (this.miroir) lx = 31 - lx;
    if (ly < 17 && lx >= 13) return 'tete';
    if (ly >= 23 && lx >= 15) return 'ventre';
    return 'dos';
  }
}
