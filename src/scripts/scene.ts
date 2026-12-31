/**
 * La boutique, vivante. Un décor sans personne ; par-dessus, un canvas où tout ce qui fait de l'ombre est redessiné à chaque image :
 * les pièces, les lettres, la lampe, l'heure, les gens. Le canvas multiplie le mur : son grain et sa lumière restent.
 * Une carte (lumiere-*.webp) dit où le mur est éclairé : une ombre ne se pose jamais sur un meuble, ni deux fois au même endroit.
 *
 * L'ombre qui suit la souris, c'est le visiteur. Elle marche le long du mur, s'arrête devant les pièces, tend la main ; elle repart avec un sac.
 */
import { gsap, calme, defilement } from './mouvement';
import { Assise, Cliente, Comptoir, Passant, SOL, lireMarche, lireScene, type Acteur, type Oeil } from './gens';
import { CADRES, COURSE, DECOR, PLACES, type Cote, type Ou } from './plan';
import { fichier, lien } from './adresse';
import { piece as fichePiece, prix } from './pieces';
import { ranimer, reposer } from './vivant';
import { accorder, nombre } from './panier';

const large = () => innerWidth >= 900, borne = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x));
/** 27 79 182 posé sur le mur 231 224 214, en mode produit. */
const ENCRE = 'rgb(33 93 219)';
interface Cam { x: number; y: number; s: number }
interface Forme { c: HTMLCanvasElement; k: number }
interface Vitrine { id: string; li: HTMLElement; o: HTMLElement; forme: Forme | null; x: number; y: number; l: number; h: number; pivot: readonly [number, number] | null; loin: number; a: number; v: number; saut: number }
const image = (src: string) => new Promise<HTMLImageElement>((ok, non) => { const i = new Image(); i.onload = () => ok(i); i.onerror = non; i.src = src; });
/** La silhouette d'une image, remplie d'encre. */
function decouper(i: HTMLImageElement, l: number, h: number): Forme { const k = Math.min(1, 420 / Math.max(l, h)), c = document.createElement('canvas'), x = c.getContext('2d')!; c.width = Math.ceil(l * k); c.height = Math.ceil(h * k); x.drawImage(i, 0, 0, c.width, c.height); x.globalCompositeOperation = 'source-in'; x.fillStyle = ENCRE; x.fillRect(0, 0, c.width, c.height); return { c, k }; }

class Pan {
  readonly monde: NodeListOf<HTMLElement>; readonly toile: HTMLCanvasElement; readonly x: CanvasRenderingContext2D; readonly pieces: Vitrine[]; readonly acteurs: Acteur[] = []; readonly passants: Passant[] = [];
  cam: Cam = { x: 0, y: 0, s: 1 }; carte: HTMLImageElement | null = null; lettres: { f: Forme; x: number; y: number } | null = null; lampe: { li: HTMLElement; f: Forme; a: number; v: number } | null = null; d = 1; W = 0; H = 0;
  constructor(readonly el: HTMLElement, readonly m: Cote) {
    this.monde = el.querySelectorAll<HTMLElement>('.scene__monde'); this.toile = el.querySelector('canvas')!; this.x = this.toile.getContext('2d')!;
    this.pieces = [...el.querySelectorAll<HTMLElement>('[data-vitrine]')].map(li => { const id = li.dataset.vitrine!, p = PLACES[id], i = li.querySelector('img')!, h = p.l * Number(i.getAttribute('height')) / Number(i.getAttribute('width')); return { id, li, o: li.querySelector<HTMLElement>('.objet')!, forme: null, x: p.x, y: p.y, l: p.l, h, pivot: p.pivot ?? null, loin: p.loin ?? 1.15, a: 0, v: 0, saut: 0 }; });
  }
  async charger() {
    const m = this.m, L = m === 'fil' ? { x: 392, y: 86, l: 350, h: 202 } : { x: 2280, y: 86, l: 780, h: 202 };
    await Promise.all([
      image(fichier(`/img/scene/lumiere-${m}.webp`)).then(i => { this.carte = i; }), image(fichier(`/img/scene/lettres-${m}.webp`)).then(i => { this.lettres = { f: decouper(i, L.l, L.h), x: L.x, y: L.y }; }),
      ...this.pieces.map(p => image(fichier(`/img/scene/${p.id}.webp`)).then(i => { p.forme = decouper(i, p.l, p.h); })),
      m === 'grain' ? image(fichier('/img/scene/lampe.webp')).then(i => { this.lampe = { li: this.el.querySelector<HTMLElement>('.scene__lampe')!, f: decouper(i, 188, 660), a: 0, v: 0 }; }) : null
    ].map(p => p?.catch(() => {})));
  }
  mesurer(W: number, H: number) { this.W = W; this.H = H; this.d = Math.min(devicePixelRatio || 1, W > 1500 ? 1.25 : 1.6); this.toile.width = Math.round(W * this.d); this.toile.height = Math.round(H * this.d); }
  cadrer() { const { x, y, s } = this.cam; this.monde.forEach(m => { m.style.transform = `translate3d(${(-x * s).toFixed(2)}px,${(-y * s).toFixed(2)}px,0) scale(${s.toFixed(5)})`; }); }
  /** Des pixels de l'écran à ceux de la scène. */
  la(X: number, Y: number): [number, number] { return [this.cam.x + X / this.cam.s, this.cam.y + Y / this.cam.s]; }
  physique(dt: number, vent: number) {
    for (const p of this.pieces) {
      if (p.pivot) { p.v += (-24 * p.a - 1.5 * p.v + vent * (p.id === 'gants' ? 0.4 : 1)) * dt; p.a += p.v * dt; p.li.style.rotate = `${p.a.toFixed(4)}rad`; }
      else if (p.saut > 0.001 || p.v) { p.v += (-p.saut * 260 - p.v * 12) * dt; p.saut = Math.max(0, p.saut + p.v * dt); if (p.saut < 0.002 && Math.abs(p.v) < 0.02) { p.saut = 0; p.v = 0; } p.li.style.translate = `0 ${(-p.saut * 40).toFixed(2)}px`; }
    }
    const l = this.lampe; if (l) { l.v += (-6.2 * l.a - 0.5 * l.v + vent * 0.35) * dt; l.a += l.v * dt; l.li.style.rotate = `${l.a.toFixed(4)}rad`; }
  }
  /** lx, ly : de combien l'ombre s'écarte de ce qui la fait, pour une distance de 1. */
  peindre(lx: number, ly: number, plus: Acteur[]) {
    const { x, cam, d } = this, k = cam.s * d; x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, this.toile.width, this.toile.height); x.setTransform(k, 0, 0, k, -cam.x * k, -cam.y * k); x.fillStyle = ENCRE; x.strokeStyle = ENCRE;
    const poser = (f: Forme, X: number, Y: number) => x.drawImage(f.c, X, Y, f.c.width / f.k, f.c.height / f.k);
    if (this.lettres) { const { f, x: X, y: Y } = this.lettres; for (let i = 1; i <= 3; i++) poser(f, X + lx * 0.95 * i / 3, Y + ly * 0.95 * i / 3); }
    for (const p of this.pieces) {
      if (!p.forme || p.o.classList.contains('en-vie') || p.li.dataset.parti !== undefined) continue; const X = lx * (p.loin + p.saut * 3), Y = p.pivot ? ly * p.loin : ly * 0.55 * p.loin;
      x.save(); x.translate(X, Y); if (p.pivot) { x.translate(p.pivot[0], p.pivot[1]); x.rotate(p.a); x.translate(-p.pivot[0], -p.pivot[1]); } poser(p.forme, p.x, p.y); x.restore();
    }
    if (this.m === 'fil') { x.fillRect(60 + lx * 1.1, 350 + ly * 1.1, 410, 10); for (const [a, b] of [[930, 470], [1462, 322], [1752, 505], [2025, 352]]) { x.beginPath(); x.arc(a + lx * 0.7, b + ly * 0.7, 13, 0, 7); x.fill(); } }
    else {
      const t = new Date(), min = t.getMinutes() + t.getSeconds() / 60, h = (t.getHours() % 12) + min / 60; x.lineCap = 'round';                    // l'horloge donne l'heure du visiteur
      for (const [a, long, gros] of [[min / 60, 122, 8], [h / 12, 78, 14]]) { const r = a * Math.PI * 2 - Math.PI / 2; x.lineWidth = gros; x.beginPath(); x.moveTo(1424, 330); x.lineTo(1424 + Math.cos(r) * long, 330 + Math.sin(r) * long); x.stroke(); }
      const l = this.lampe; if (l) { x.save(); x.translate(lx * 6, ly * 7.4); x.translate(1762, -360); x.rotate(l.a * 1.15); x.translate(-1762, 360); x.globalAlpha = 0.35; x.fillRect(1760, -400, 4, 1000); x.globalAlpha = 1; x.translate(1762, 600); x.rotate(0.2); x.scale(1.12, 1.18); x.drawImage(l.f.c, 0, 500 * l.f.k, l.f.c.width, 160 * l.f.k, -94, -60, 188, 160); x.restore(); }
    }
    for (const a of [...this.acteurs, ...this.passants, ...plus]) a.dessiner(x);
    if (this.carte) { x.globalCompositeOperation = 'destination-in'; x.drawImage(this.carte, DECOR[this.m].x, DECOR.haut, DECOR[this.m].l, DECOR.h); x.globalCompositeOperation = 'source-over'; }
  }
}

interface Etat { gx: number; gy: number; /** la cloison */ c: number; bf: number; bg: number; f: Cam; g: Cam }
export class Scene {
  private pans: Record<Cote, Pan>; private W = 0; private H = 0; private e!: Etat; ou: Ou; private vu = false; private abort = new AbortController(); private oeil: IntersectionObserver; private readonly cloison: HTMLElement;
  private X = 0; private Y = 0; private la = false; private lx = 24; private ly = 20; private soleil = { k: 1 }; private vous: Passant | null = null; private vousVont: Cote = 'fil'; private vise: Vitrine | null = null; private attente = 7; private t = 0; private route: gsap.core.Tween | null = null; private pris: { x: number; cam: number; m: Cote; t: number; v: number; bouge: boolean } | null = null; private elan = 0; private pret = false;
  constructor(readonly el: HTMLElement, ou: Ou) {
    this.ou = ou; const c = (m: Cote) => new Pan(el.querySelector<HTMLElement>(`.scene__cote--${m}`)!, m); this.pans = { fil: c('fil'), grain: c('grain') }; this.cloison = el.querySelector('.scene__cloison')!; this.droits(); this.mesurer(); this.poser(this.viser(ou)); el.classList.add('vif');
    this.oeil = new IntersectionObserver(([x]) => { this.vu = x.isIntersecting; }); this.oeil.observe(el); this.brancher(); this.choisir(this.caisse()); void this.peupler();
  }
  private get deux() { return [this.pans.fil, this.pans.grain]; }
  private mesurer() { this.W = this.el.clientWidth; this.H = this.el.clientHeight; const h = this.barre; this.deux.forEach(p => p.mesurer(this.W, this.H - h)); }
  private get barre() { return parseFloat(getComputedStyle(this.el).getPropertyValue('--barre')) || 96; }
  /** Ce que chaque page montre : la place de la cloison, et les deux cadrages. */
  private viser(ou: Ou): Etat {
    const { W, H } = this, g = large(), b = this.barre, C = CADRES[g ? 'large' : 'haut'], pan = (m: Cote, k: 'mur' | 'page'): Cam => {
      const [x0, y0, x1, y1] = C[k][m], w = k === 'mur' && g ? W / 2 : W, h = (k === 'mur' && !g ? H / 2 : H) - b;
      const tete = k !== 'mur' || g ? 0 : m === 'fil' ? 50 : 14;                                    // l'en-tête passe devant : le mot FIL commence dessous
      let s = k === 'page' && !g ? h / (y1 - y0) : Math.min(w / (x1 - x0), (h - tete) / (y1 - y0)); if (k === 'page') s = Math.max(s, W / (DECOR[m].l - 300));
      const x = (x0 + x1) / 2 - w / 2 / s, [a, z] = COURSE[m];
      return { s, x: k === 'page' && !g ? borne(x, a, Math.max(a, z - w / s)) : x, y: y1 - h / s };
    };
    const f = ou === 'fil' ? pan('fil', 'page') : pan('fil', 'mur'), gr = ou === 'grain' ? pan('grain', 'page') : pan('grain', 'mur');
    if (g) return { gx: ou === 'mur' ? W / 2 : ou === 'fil' ? W + 40 : 0, gy: 0, c: ou === 'mur' ? W / 2 : ou === 'fil' ? W + 40 : -40, bf: 0, bg: 0, f, g: gr };
    return { gx: 0, gy: ou === 'mur' ? H / 2 : ou === 'fil' ? H + 40 : 0, c: ou === 'mur' ? H / 2 : ou === 'fil' ? H + 40 : -40, bf: ou === 'fil' ? 0 : -H / 2, bg: ou === 'grain' ? 0 : -H / 2, f, g: gr };
  }
  private poser(e: Etat) {
    this.e = e; const { fil: f, grain: g } = this.pans; f.cam = e.f; g.cam = e.g; f.cadrer(); g.cadrer(); g.el.style.transform = `translate3d(${e.gx.toFixed(2)}px,${e.gy.toFixed(2)}px,0)`;
    f.el.style.setProperty('--b', `${e.bf.toFixed(1)}px`); g.el.style.setProperty('--b', `${e.bg.toFixed(1)}px`); this.cloison.style.transform = large() ? `translate3d(${e.c.toFixed(2)}px,0,0)` : `translate3d(0,${e.c.toFixed(2)}px,0)`;
    f.el.style.visibility = this.ou === 'grain' && !this.route?.isActive() ? 'hidden' : ''; g.el.style.visibility = this.ou === 'fil' && !this.route?.isActive() ? 'hidden' : '';
  }
  /** Sur l'accueil on choisit un côté ; sur un côté on choisit une pièce. Le reste ne se lit pas et ne s'atteint pas au clavier. */
  private droits() { for (const [m, p] of Object.entries(this.pans)) { p.el.querySelector<HTMLElement>('.scene__pieces')!.inert = this.ou !== m; p.el.querySelector<HTMLElement>('.caisse')!.inert = this.ou !== m; const a = p.el.querySelector<HTMLElement>('.scene__porte')!; a.inert = this.ou !== 'mur'; if (this.ou === 'mur') a.removeAttribute('tabindex'); else a.tabIndex = -1; p.el.inert = this.ou !== 'mur' && this.ou !== m; } }
  private get ici(): Pan | null { return this.ou === 'mur' ? null : this.pans[this.ou]; }

  /* ---- les gens */
  private async peupler() {
    const { fil, grain } = this.pans, vif = () => !this.abort.signal.aborted; await Promise.all(this.deux.map(p => p.charger())); if (!vif()) return; this.pret = true;
    const g = await lireScene().catch(() => null); if (!vif()) return;
    if (g) { const gants = fil.pieces.find(p => p.id === 'gants')!; fil.acteurs.push(new Cliente(g, () => { gants.v += 0.9; })); grain.acteurs.push(new Assise(g), new Comptoir(g)); }
    if (calme()) { this.battre(0, 0); return; }
    if (!calme()) { gsap.fromTo(this.soleil, { k: 2.6 }, { k: 1, duration: 1.5, ease: 'power3.out' }); gsap.ticker.add(this.battre); }                                          // le jour se lève : les ombres sont longues, puis se resserrent
    const id = ['a3', 'c5', 'a7', 'c4', 'a8'][Math.floor(Math.random() * 5)], m = await lireMarche(id).catch(() => null); if (!m || !vif()) return;
    const v = this.vous = new Passant(m, g); v.sac = nombre() ? 1 : 0; this.vousVont = this.ou === 'grain' ? 'grain' : 'fil'; const p = this.pans[this.vousVont]; v.x = v.cible = p.cam.x - 260; if (!this.la) v.cible = this.place(p);
  }
  /** Où l'on se tient quand personne ne touche à rien. */
  private place(p: Pan) { return p.cam.x + (p === this.ici && !large() ? 0.36 : this.ou === 'mur' ? 0.3 : p.m === 'fil' ? 0.485 : 0.24) * (this.ou === 'mur' && large() ? p.W / 2 : p.W) / p.cam.s; }
  /** De temps en temps, quelqu'un d'autre traverse. */
  private async passer() {
    const vus = this.ou === 'mur' ? this.deux : [this.ici!], p = vus[Math.floor(Math.random() * vus.length)], id = window.Ombre.tirer(1, ['a3', 'c5', 'a7', 'c4', 'a8'])[0], m = await lireMarche(id).catch(() => null); if (!m || this.abort.signal.aborted || p.passants.length) return;
    const q = new Passant(m), droite = Math.random() < 0.5, a = p.cam.x - 300, b = p.cam.x + (this.ou === 'mur' && large() ? p.W / 2 : p.W) / p.cam.s + 300; q.vmax = 300 + Math.random() * 90; q.x = droite ? a : b; q.cible = droite ? b : a; p.passants.push(q);
  }

  /* ---- la main */
  private brancher() {
    const { el } = this, signal = this.abort.signal;
    el.addEventListener('pointermove', e => this.bouger(e), { signal, passive: true });
    el.addEventListener('pointerleave', () => { this.la = false; this.regarder(null); }, { signal });
    el.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse' || large() || !this.ici || !(e.target as Element).closest('.scene__pieces, .scene__cote')|| (e.target as Element).closest('.scene__barre')) return; this.pris = { x: e.clientX, cam: this.ici.cam.x, m: this.ici.m, t: performance.now(), v: 0, bouge: false }; this.elan = 0; }, { signal, passive: true });
    for (const n of ['pointerup', 'pointercancel'] as const) addEventListener(n, () => { if (!this.pris) return; this.elan = this.pris.bouge ? this.pris.v : 0; if (this.pris.bouge) setTimeout(() => { this.pris = null; }, 0); else this.pris = null; }, { signal });
    el.addEventListener('click', e => { if (this.pris?.bouge) { e.preventDefault(); e.stopPropagation(); } }, { signal, capture: true });                  // on a fait glisser le mur : ce n'était pas un clic
    el.addEventListener('dragstart', e => e.preventDefault(), { signal });
    el.addEventListener('wheel', e => { if (large() || !this.ici || Math.abs(e.deltaX) < Math.abs(e.deltaY)) return; e.preventDefault(); this.glisser(this.ici, this.ici.cam.x + e.deltaX / this.ici.cam.s); }, { signal, passive: false });
    for (const p of this.deux) for (const v of p.pieces) {
      v.li.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') this.regarder(v); }, { signal }); v.li.addEventListener('pointerleave', () => { if (this.vise === v) this.regarder(null); }, { signal });
      const a = v.li.querySelector('a')!; a.addEventListener('focus', () => { if (!a.matches(':focus-visible')) return; if (!large()) this.montrer(p, v); this.regarder(v); }, { signal }); a.addEventListener('blur', () => { if (this.vise === v) this.regarder(null); }, { signal });
    }
    for (const p of this.deux) { const a = p.el.querySelector<HTMLElement>('.scene__porte')!, dire = (o: boolean) => p.el.toggleAttribute('data-vise', o); a.addEventListener('pointerenter', e => dire(e.pointerType === 'mouse'), { signal }); a.addEventListener('pointerleave', () => dire(false), { signal }); a.addEventListener('focus', () => dire(true), { signal }); a.addEventListener('blur', () => dire(false), { signal }); }
    let l0 = innerWidth, h0 = innerHeight; addEventListener('resize', () => { if (innerWidth === l0 && Math.abs(innerHeight - h0) < 120) return; l0 = innerWidth; h0 = innerHeight; this.route?.kill(); this.mesurer(); this.poser(this.viser(this.ou)); if (calme()) this.battre(0, 0); }, { signal });
    document.addEventListener('filgrain:panier', e => { const { n, plus } = (e as CustomEvent<{ n: number; plus: boolean }>).detail; if (this.vous) gsap.to(this.vous, { sac: n ? 1 : 0, duration: 0.5, delay: plus ? 0.5 : 0, ease: 'back.out(1.8)' }); }, { signal });
  }
  private bouger(e: PointerEvent) {
    const b = this.el.getBoundingClientRect(), X = e.clientX - b.left, Y = e.clientY - b.top, dx = X - this.X; this.X = X; this.Y = Y; this.la = e.pointerType === 'mouse';
    if (this.pris && this.ici && !large()) { const d = e.clientX - this.pris.x; if (Math.abs(d) > 7) this.pris.bouge = true; if (this.pris.bouge) { const t = performance.now(); this.pris.v = -(dx / this.ici.cam.s) / Math.max(4, t - this.pris.t) * 1000; this.pris.t = t; this.glisser(this.ici, this.pris.cam - d / this.ici.cam.s); } return; }
    if (!this.la) return; const p = this.sous(X, Y), [u, v] = p.la(X - (p.m === 'grain' ? this.e.gx : 0), Y - (p.m === 'grain' ? this.e.gy : 0));
    for (const q of p.pieces) if (q.pivot && u > q.x && u < q.x + q.l && v > q.y && v < q.y + q.h) q.v += borne(dx / p.cam.s, -30, 30) * 0.012;                       // on frôle, ça balance
    const l = p.lampe; if (l && Math.abs(u - 1762) < 100 && v > 480 && v < 670) l.v += borne(dx / p.cam.s, -40, 40) * 0.006;
  }
  private sous(X: number, Y: number): Pan { return this.ou !== 'mur' ? this.ici! : (large() ? X >= this.e.gx : Y >= this.e.gy) ? this.pans.grain : this.pans.fil; }
  /** Au téléphone : on longe le mur. */
  private glisser(p: Pan, x: number) { const [a, b] = COURSE[p.m], fin = Math.max(a, b - p.W / p.cam.s), avant = p.cam.x; p.cam.x = borne(x, a, fin); const dx = p.cam.x - avant; if (!dx) { this.elan = 0; return; } p.cadrer(); this.vous?.deplacer(dx); for (const q of p.pieces) if (q.pivot) q.v -= borne(dx, -30, 30) * 0.004; if (p.lampe) p.lampe.v -= borne(dx, -30, 30) * 0.0016; this.centrer(p); }
  private centrer(p: Pan) { const c = p.cam.x + p.W / 2 / p.cam.s; let m = p.pieces[0], d = 1e9; for (const q of p.pieces) { const e = Math.abs(q.x + q.l / 2 - c) - q.l * 0.1; if (e < d) { d = e; m = q; } } this.choisir(m); }
  private montrer(p: Pan, v: Vitrine) { const s = { x: p.cam.x }, but = v.x + v.l / 2 - p.W / 2 / p.cam.s; if (calme()) { this.glisser(p, but); return; } gsap.to(s, { x: but, duration: 0.5, ease: 'power3.out', onUpdate: () => this.glisser(p, s.x) }); }
  private regarder(v: Vitrine | null) {
    if (this.vise === v) return; if (this.vise) { reposer(this.vise.o); this.vise.li.removeAttribute('data-vise'); } this.vise = v; if (!v) return; v.li.setAttribute('data-vise', ''); this.choisir(v); if (calme()) return;
    if (v.pivot) v.v += 0.5; else v.v += 3.2; const s = this.pans[this.ou === 'grain' ? 'grain' : 'fil'].cam.s; if (v.pivot && v.id !== 'gants') void ranimer(v.o, { zoom: s });
  }
  private caisse() { const p = this.ici; return p ? p.pieces.find(q => q.id === p.el.querySelector<HTMLElement>('.caisse')!.dataset.pieceChoisie) ?? p.pieces[0] : null; }
  /** La barre du bas : la pièce devant laquelle on est, son prix, et un seul bouton. */
  private choisir(v: Vitrine | null) {
    if (!v) return; const p = this.pans[fichePiece(v.id)!.monde], c = p.el.querySelector<HTMLElement>('.caisse')!, d = fichePiece(v.id)!; p.pieces.forEach(q => q.li.toggleAttribute('data-choisie', q === v)); if (c.dataset.pieceChoisie === v.id && c.dataset.vue !== undefined) return; c.dataset.pieceChoisie = v.id; c.dataset.vue = '';
    const a = c.querySelector<HTMLAnchorElement>('.caisse__nom')!, b = c.querySelector<HTMLElement>('[data-ajouter]')!; a.href = lien(`/${d.monde}/${d.id}`); a.querySelector('b')!.textContent = d.nom; a.querySelector('span')!.textContent = d.quoi; c.querySelector('.caisse__prix')!.textContent = prix(d); b.dataset.ajouter = d.id; accorder();
    if (!calme()) gsap.fromTo([a.querySelector('b'), a.querySelector('span')], { x: -12, opacity: 0 }, { x: 0, opacity: 1, duration: 0.3, stagger: 0.04, ease: 'power3.out', overwrite: true });
  }

  /* ---- à chaque image */
  private battre = (_t: number, ms: number) => {
    if (!this.vu && ms) return; const dt = Math.min(ms, 34) / 1000; this.t += dt; const { e, W, H } = this;
    if (this.elan && !this.pris && this.ici) { this.glisser(this.ici, this.ici.cam.x + this.elan * dt); this.elan *= Math.exp(-dt * 3.4); if (Math.abs(this.elan) < 12) this.elan = 0; }
    /* la lampe est en haut à gauche ; elle suit la main d'un rien, dans l'autre sens que l'ombre */
    const px = this.la ? this.X / W * 2 - 1 : Math.sin(this.t * 0.23) * 0.35, py = this.la ? this.Y / H * 2 - 1 : 0, k = this.soleil.k, f = 1 - Math.exp(-dt * 4); this.lx += (24 * k * (1 - 0.62 * px) - this.lx) * (ms ? f : 1); this.ly += (20 * k * (1 - 0.45 * py) - this.ly) * (ms ? f : 1);
    const vent = Math.sin(this.t * 0.7) * 0.07 + Math.max(0, Math.sin(this.t * 0.31)) ** 8 * 0.5 * Math.sin(this.t * 2.1); const v = this.vous;
    if (v) {
      const p = this.la ? this.sous(this.X, this.Y) : this.pans[this.ou === 'mur' ? this.vousVont : this.ou]; if (p.m !== this.vousVont) { const a = this.pans[this.vousVont]; const X = (v.x - a.cam.x) * a.cam.s + (a.m === 'grain' ? e.gx : 0) - (p.m === 'grain' ? e.gx : 0); v.x = p.cam.x + X / p.cam.s; v.cible = v.x; this.vousVont = p.m; }
      const o = this.oeilDe(p), q = this.vise; if (q && p.pieces.includes(q)) { const cx = q.x + q.l / 2, g = v.x < cx ? -1 : 1; v.cible = cx + g * Math.max(150, q.l * 0.5 + 96); v.montre = Math.abs(v.cible - v.x) < 90 ? [cx - g * -1 * q.l * 0.36, borne(q.y + q.h * 0.42, SOL - 860, SOL - 200)] : null; }
      else if (this.la) { v.montre = null; if (Math.abs(o.x - v.x) > 70) v.cible = o.x; } else { v.montre = null; if (this.ou === 'mur' || large()) v.cible = this.place(p); }
      if (!q && this.la && p.m === 'fil' && this.ou !== 'mur' && Math.hypot(o.x - v.x, (o.y - (SOL - 700)) * 0.8) < 330 && v.arrive) v.montre = [o.x, o.y];
      v.vmax = this.route?.isActive() ? 1500 : 640; v.pas(dt);
    }
    if ((this.attente -= dt) < 0 && v && ms) { this.attente = 13 + Math.random() * 9; void this.passer(); }
    for (const p of this.deux) {
      if ((p.m === 'fil' && this.ou === 'grain' || p.m === 'grain' && this.ou === 'fil') && !this.route?.isActive()) continue; const o = this.oeilDe(p); p.physique(dt, vent); p.acteurs.forEach(a => a.pas(dt, o)); p.passants.forEach(a => a.pas(dt)); for (let i = p.passants.length; i--;) if (p.passants[i].arrive) p.passants.splice(i, 1);
      const vous: Acteur[] = []; if (v) { if (p.m === this.vousVont) vous.push(v); else if (this.ou === 'mur' && large()) { const a = this.pans[this.vousVont], X = (v.x - a.cam.x) * a.cam.s + (a.m === 'grain' ? e.gx : 0) - (p.m === 'grain' ? e.gx : 0), garde = v.x; vous.push({ pas() {}, dessiner(x) { v.x = p.cam.x + X / p.cam.s; v.dessiner(x); v.x = garde; } }); } }   // elle passe d'un côté à l'autre : on la voit des deux
      if (this.pret) p.peindre(this.lx, this.ly, vous);
    }
  };
  private oeilDe(p: Pan): Oeil { const [x, y] = p.la(this.X - (p.m === 'grain' ? this.e.gx : 0), this.Y - (p.m === 'grain' ? this.e.gy : 0)); return { x, y, la: this.la }; }

  /* ---- changer de page */
  get enVue() { return this.el.getBoundingClientRect().bottom > innerHeight * 0.45; }
  /** La cloison coulisse, le reste du mur apparaît, et l'on avance jusqu'à sa place. */
  async aller(ou: Ou) {
    this.regarder(null); this.pris = null; this.elan = 0; const de = this.e; this.ou = ou; this.el.dataset.ou = ou; this.el.dataset.bouge = ''; if (scrollY > 2) defilement.vers(this.el); const b = this.viser(ou), s = { u: 0 }, m = (x: number, y: number) => x + (y - x) * s.u, cam = (x: Cam, y: Cam): Cam => ({ x: m(x.x, y.x), y: m(x.y, y.y), s: m(x.s, y.s) }); this.droits();
    const t = this.route = gsap.to(s, { u: 1, duration: 1.25, ease: 'power3.inOut', onUpdate: () => this.poser({ gx: m(de.gx, b.gx), gy: m(de.gy, b.gy), c: m(de.c, b.c), bf: m(de.bf, b.bf), bg: m(de.bg, b.bg), f: cam(de.f, b.f), g: cam(de.g, b.g) }) });
    const vite = () => { t.timeScale(4); }, G = ['pointerdown', 'keydown', 'wheel'] as const; G.forEach(g => addEventListener(g, vite, { capture: true, passive: true })); await t; G.forEach(g => removeEventListener(g, vite, { capture: true })); this.route = null; delete this.el.dataset.bouge; this.poser(b); this.choisir(this.caisse());
  }
  regler(ou: Ou) { this.droits(); if (ou === this.ou && this.el.dataset.ou === ou) return; this.route?.kill(); this.route = null; delete this.el.dataset.bouge; this.ou = ou; this.el.dataset.ou = ou; this.droits(); this.mesurer(); this.poser(this.viser(ou)); this.choisir(this.caisse()); if (calme()) this.battre(0, 0); }
  /** La place le long du mur, pour y revenir après une fiche. */
  get reglage() { return this.ici && !large() ? this.ici.cam.x : null; } set reglage(x: number | null) { if (x !== null && this.ici && !large()) this.glisser(this.ici, x); }
  ranger() { this.abort.abort(); this.oeil.disconnect(); gsap.ticker.remove(this.battre); this.route?.kill(); gsap.killTweensOf(this.soleil); this.el.classList.remove('vif'); for (const p of this.deux) { p.monde.forEach(m => m.removeAttribute('style')); p.el.removeAttribute('style'); p.el.inert = false; p.pieces.forEach(q => { q.li.style.rotate = q.li.style.translate = ''; }); if (p.lampe) p.lampe.li.style.rotate = ''; } this.cloison.removeAttribute('style'); }
}
