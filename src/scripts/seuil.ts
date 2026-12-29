/**
 * Le seuil : un mur, un fil au milieu. À gauche les accessoires, à droite le café (au téléphone : au-dessus, au-dessous).
 * p est la place du fil, de 0 à 1. Le même bloc sert aux trois pages et reste en place quand l'adresse change :
 * entrer d'un côté, c'est tirer le fil jusqu'au bout.
 */
import { gsap, aLArrivee, calme, defilement } from './mouvement';
import { Corde, pinceur, tracer } from './corde';
import { Etoffe } from './etoffe';
import { Tasse } from './lait';
import { poserTitre } from './poser';
import { fichier } from './adresse';

export type Ou = 'mur' | 'fil' | 'grain'; const large = () => innerWidth >= 900, borne = (x: number) => Math.max(0, Math.min(1, x));
export const place = (ou: Ou) => (large() ? { mur: 0.5, fil: 0.965, grain: 0.035 } : { mur: 0.52, fil: 1, grain: 0 })[ou];

export class Seuil {
  private s = { p: 0.5 }; private corde = new Corde(); private pince = pinceur(this.corde, () => (large() ? 96 : 60)); private soie: Etoffe | null = null; private tasse: Tasse; private visible = false; private W = 0; private H = 0; private sale = true; private abort = new AbortController(); private oeil: IntersectionObserver;
  private t = 0; private repos = 0; private recette = 0; private x0 = 0; private y0 = 0; private glisse = 0; private souffle = 0.2; private dernier = 0; ou: Ou; private readonly objet: HTMLElement; private readonly grain: HTMLElement; private readonly traits: SVGPathElement[]; private readonly toile: HTMLCanvasElement; private versee = false;
  constructor(readonly el: HTMLElement, ou: Ou, intro: boolean) {
    const q = <T extends Element>(c: string) => el.querySelector<T>(c)!, signal = this.abort.signal; this.ou = ou; this.objet = q('.seuil__soie .objet'); this.grain = q('.seuil__cote--grain'); this.traits = [q('.seuil__fil-ombre'), q('.seuil__fil-trait')]; this.toile = q('.seuil__tasse canvas'); this.tasse = new Tasse(this.toile);
    this.s.p = this.dernier = place(ou); this.mesurer(); this.oeil = new IntersectionObserver(([e]) => { this.visible = e.isIntersecting; }); this.oeil.observe(el);
    if (calme()) { this.figer(); return; }
    el.classList.add('vif'); if (intro) { this.s.p = this.dernier = 1.02; } this.peindre(); gsap.ticker.add(this.battre);
    const demarrer = async () => { const m = new Etoffe(); if (!m.ok || !(await m.prendre('carre', fichier('/img/carre.webp'), () => !signal.aborted))) return; this.soie = m; const g = m.marge; Object.assign(m.c.style, { position: 'absolute', left: `${-g * 100}%`, top: `${-g / m.haut * 100}%`, width: `${(1 + 2 * g) * 100}%`, height: `${(1 + 2 * g / m.haut) * 100}%`, maxWidth: 'none', pointerEvents: 'none' }); m.dessiner(this.objet.offsetWidth); this.objet.append(m.c); this.objet.classList.add('en-vie'); }; void demarrer();
    el.addEventListener('pointermove', e => this.bouger(e), { signal, passive: true }); el.addEventListener('pointerleave', () => { this.pince.sortir(); this.tasse.arreter(); this.soie?.lacher(); this.viser(null); }, { signal });
    el.addEventListener('pointerdown', e => { this.glisse = 0; this.x0 = e.clientX; this.y0 = e.clientY; if (this.surSoie(e)) { const [x, y] = this.dansSoie(e); if (x > 0 && x < 1 && y > 0 && y < 1.05) this.soie?.saisir(x, y); } }, { signal });
    for (const n of ['pointerup', 'pointercancel'] as const) addEventListener(n, () => { this.soie?.lacher(); this.tasse.arreter(); }, { signal });
    el.addEventListener('click', e => { if (this.glisse > 10 && (e.target as Element).closest('.seuil__lien')) { e.preventDefault(); e.stopPropagation(); } }, { signal, capture: true });   // on a tiré la soie : ce n'était pas un clic
    el.addEventListener('dragstart', e => e.preventDefault(), { signal });
    for (const [c, v] of [['fil', 'fil'], ['grain', 'grain']] as const) { const a = q<HTMLElement>(`.seuil__cote--${c} .seuil__lien`); a.addEventListener('focus', () => { if (a.matches(':focus-visible')) this.viser(v); }, { signal }); a.addEventListener('blur', () => this.viser(null), { signal }); }
    let l0 = innerWidth, h0 = innerHeight; addEventListener('resize', () => { if (innerWidth === l0 && Math.abs(innerHeight - h0) < 120) return; l0 = innerWidth; h0 = innerHeight; gsap.killTweensOf(this.s); this.s.p = this.dernier = place(this.ou); this.mesurer(); this.peindre(); this.tasse.dessiner(); }, { signal });
    if (intro) this.ouvrir(); else { this.servir(0.25); if (ou !== 'mur') aLArrivee(() => this.nommer()); }
  }
  private mesurer() { this.W = this.el.clientWidth; this.H = this.el.clientHeight; this.sale = true; }
  private figer() { this.tasse.resservir('flatwhite'); this.tasse.finir(); this.tasse.dessiner(); this.peindre(true); }
  private servir(delai = 0) { gsap.delayedCall(delai, () => { if (!this.abort.signal.aborted) { this.tasse.resservir(['flatwhite', 'cappuccino', 'latte'][this.recette++ % 3]); this.versee = true; } }); }
  private nommer() { const n = this.el.querySelector<HTMLElement>(`.seuil__cote--${this.ou === 'grain' ? 'grain' : 'fil'} .seuil__nom`)!; poserTitre(n); }

  /* ---- l'ouverture, une fois par visite : le nom, puis le fil passe et le partage en deux */
  private ouvrir() {
    const noms = [...this.el.querySelectorAll<HTMLElement>('.seuil__nom')], dits = this.el.querySelectorAll('.seuil__court, .seuil__cote .bouton'), mots = [...this.el.querySelectorAll<HTMLElement>('.intro')], lettres = mots.map(m => [...m.querySelectorAll<SVGPathElement>('path')]), racine = document.documentElement;
    const tl = gsap.timeline(), presser = () => { tl.timeScale(4); }, G = ['pointerdown', 'keydown', 'wheel'] as const; G.forEach(g => addEventListener(g, presser, { once: true, passive: true })); gsap.set([...noms, ...dits], { autoAlpha: 0 }); gsap.set([this.objet.parentElement, this.toile], { autoAlpha: 0 }); mots.forEach(m => { m.style.display = 'grid'; });
    const jouer = () => { delete racine.dataset.intro; delete racine.dataset.premiere; tl.play(); };
    tl.pause().to(this.s, { p: place('mur'), duration: 1.15, ease: 'power3.inOut' }, 0.1).to([lettres[0].slice(0, 3), lettres[1].slice(0, 3)], { x: -1400, duration: 0.7, stagger: 0.03, ease: 'power3.in' }, 1.12).to([lettres[0].slice(3), lettres[1].slice(3)], { x: 1600, duration: 0.7, stagger: 0.03, ease: 'power3.in' }, 1.12)
      .set([this.objet.parentElement, this.toile], { autoAlpha: 1 }, 1.5).fromTo(this.objet.parentElement, { '--chute': -1 }, { '--chute': 0, duration: 0.9, ease: 'back.out(1.1)' }, 1.5).add(() => { this.soie?.entrer(); this.souffle = 1.1; this.servir(); }, 1.5)
      .add(() => { noms.forEach((n, i) => { gsap.set(n, { autoAlpha: 1 }); poserTitre(n, { delai: i * 0.1 }); }); }, 1.75).to(dits, { autoAlpha: 1, duration: 0.5 }, 2.1).add(() => { mots.forEach(m => { m.style.display = ''; }); gsap.set(lettres.flat(), { clearProps: 'all' }); G.forEach(g => removeEventListener(g, presser)); });
    void Promise.all(mots[0].getAnimations({ subtree: true }).filter(a => (a.effect as KeyframeEffect).target !== mots[0]).map(a => a.finished)).catch(() => {}).then(() => { if (!this.abort.signal.aborted) jouer(); }); this.abort.signal.addEventListener('abort', () => { tl.progress(1).kill(); delete racine.dataset.intro; });
  }
  /* ---- la main */
  private surSoie(e: PointerEvent) { return large() ? e.clientX < this.s.p * this.W : e.clientY + scrollY < this.s.p * this.H; }
  private dansSoie(e: PointerEvent): [number, number] { const b = this.objet.getBoundingClientRect(); return [(e.clientX - b.left) / b.width, (e.clientY - b.top) / b.width]; }
  private bouger(e: PointerEvent) {
    const b = this.el.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top, dx = e.clientX - this.x0, dy = e.clientY - this.y0; this.glisse += Math.abs(dx) + Math.abs(dy); this.x0 = e.clientX; this.y0 = e.clientY;
    if (e.pointerType === 'mouse') { const ecart = large() ? x - this.s.p * this.W : y - this.s.p * this.H; this.pince.bouger(ecart, large() ? y / this.H : x / this.W); this.viser(ecart < 0 ? 'fil' : 'grain'); }
    if (this.surSoie(e)) { const [u, v] = this.dansSoie(e), l = this.objet.getBoundingClientRect().width; this.soie?.main(u, v, dx / l, dy / l); this.tasse.arreter(); }
    else { const t = this.toile.getBoundingClientRect(), O = Tasse.O, R = O.r * t.width, u = (e.clientX - t.left - O.x * t.width) / R, v = (e.clientY - t.top - O.y * t.width) / R; if (Math.hypot(u, v) < 1.02) { this.repos = 0; this.tasse.verser(u, v); } else this.tasse.arreter(); }
  }
  private vise: Ou | null = null;
  /** Le côté qu'on regarde prend de la place. Sur une page, la bande d'en face s'entrouvre. */
  private viser(v: 'fil' | 'grain' | null) {
    if (!large() || this.enRoute) return; const cible = this.ou === 'mur' ? v : v === this.ou ? null : v; if (cible === this.vise) return; this.vise = cible; const b = place(this.ou), p = cible === null ? b : this.ou === 'mur' ? b + (cible === 'fil' ? 0.1 : -0.1) : b + (cible === 'fil' ? 0.04 : -0.04);
    gsap.to(this.s, { p, duration: 0.75, ease: 'power3.out', overwrite: true });
  }
  private enRoute = false;
  /** On tire le fil jusqu'à sa nouvelle place. */
  async aller(ou: Ou) {
    this.enRoute = true; this.vise = null; this.soie?.lacher(); this.tasse.arreter(); this.el.dataset.ou = ou; this.ou = ou; this.pince.sortir(); if (scrollY > 2) defilement.vers(this.el); const t = gsap.to(this.s, { p: place(ou), duration: 0.95, ease: 'power3.inOut', overwrite: true }); const vite = () => { t.timeScale(4); }, G = ['pointerdown', 'keydown', 'wheel'] as const; G.forEach(g => addEventListener(g, vite, { passive: true, capture: true })); this.souffle = 0.9; await t; G.forEach(g => removeEventListener(g, vite, { capture: true })); this.enRoute = false; if (ou !== 'fil') this.servir();
  }
  regler(ou: Ou) { if (ou === this.ou && this.el.dataset.ou === ou && !calme()) return; this.ou = ou; this.el.dataset.ou = ou; gsap.killTweensOf(this.s); this.s.p = this.dernier = place(ou); this.mesurer(); this.peindre(calme()); this.tasse.dessiner(); }
  get enVue() { const b = this.el.getBoundingClientRect(); return b.bottom > innerHeight * 0.45; }
  /* ---- à chaque image */
  private battre = (_t: number, ms: number) => {
    if (!this.visible) return; const dt = Math.min(ms, 34) / 1000; this.t += dt; const { s } = this, C = large() ? this.W : this.H; if (s.p !== this.dernier) { this.corde.trainer((s.p - this.dernier) * C, 0.55); this.dernier = s.p; this.sale = true; }
    if (this.corde.pas(dt) || this.sale) { this.peindre(); this.sale = false; }
    if (this.soie && (large() ? s.p > 0.07 : s.p > 0.02)) { const rafale = Math.max(0, Math.sin(this.t * 0.62)) ** 6; this.souffle += (0.16 + rafale * 0.6 - this.souffle) * Math.min(1, dt * 1.3); this.soie.souffle = this.souffle; this.soie.pas(dt); this.soie.dessiner(this.objet.offsetWidth); }
    if (s.p < (large() ? 0.93 : 0.98)) { this.repos += dt; const o = this.tasse.occupee || this.versee; if (o || this.repos < 0.4) { this.tasse.pas(dt); this.tasse.dessiner(); this.versee = this.tasse.occupee; } if (this.repos > 9 && !this.tasse.occupee) { this.repos = 0; this.servir(); } }
  };
  private peindre(fixe = false) {
    const { el, s, W, H } = this, d = large(), p = s.p, r = (a: number, b: number) => borne((p - a) / (b - a)).toFixed(4); el.style.setProperty('--p', p.toFixed(5)); const ef = d ? r(0.5, 0.965) : r(0.52, 1), eg = d ? r(0.5, 0.035) : r(0.52, 0), tete = document.querySelector<HTMLElement>('.entete')!; for (const x of [el, tete]) { x.style.setProperty('--ef', ef); x.style.setProperty('--eg', eg); }
    const racine = document.documentElement; racine.toggleAttribute('data-bascule', p < (d ? 0.505 : 0.05)); const bout = p > 0.92 && d ? 'fil' : p < (d ? 0.075 : 0.05) ? 'grain' : ''; if (racine.dataset.bout !== bout) racine.dataset.bout = bout;
    if (fixe) { ['--p', '--ef', '--eg'].forEach(v => el.style.removeProperty(v)); this.grain.style.clipPath = ''; this.traits.forEach(t => t.removeAttribute('d')); return; }
    const t = tracer(this.corde, p * (d ? W : H), d ? H : W, d); this.grain.style.clipPath = p >= 1 && !d ? 'inset(100% 0 0 0)' : `path("${t}L${W + 200} ${H + 200}${d ? `L${W + 200} -200` : `L-200 ${H + 200}`}Z")`; this.traits[1].setAttribute('d', t); this.traits[0].setAttribute('d', t);
  }
  ranger() { this.abort.abort(); this.oeil.disconnect(); gsap.ticker.remove(this.battre); gsap.killTweensOf(this.s); this.soie?.ranger(); this.objet.classList.remove('en-vie'); this.el.classList.remove('vif'); this.grain.style.clipPath = ''; ['--p', '--ef', '--eg'].forEach(v => this.el.style.removeProperty(v)); this.traits.forEach(t => t.removeAttribute('d')); document.documentElement.removeAttribute('data-bascule'); delete document.documentElement.dataset.bout; }
}

/** Le bord horizontal entre deux mondes, plus bas dans les pages. */
export function monterLisieres(page: HTMLElement): () => void {
  const svgs = [...page.querySelectorAll<SVGSVGElement>('.lisiere')]; if (calme() || !svgs.length) return () => {};
  const abort = new AbortController(), L = svgs.map(el => ({ el, c: new Corde(), p: null as ReturnType<typeof pinceur> | null, vu: false, traits: [...el.querySelectorAll<SVGPathElement>(':scope > path')] })); let v = 0;
  const lacher = defilement.suivre(x => { v = x; }), oeil = new IntersectionObserver(es => es.forEach(e => { L.find(l => l.el === e.target)!.vu = e.isIntersecting; })); L.forEach(l => { l.el.classList.add('vif'); l.p = pinceur(l.c, () => 64); oeil.observe(l.el); });
  const peindre = (l: (typeof L)[number]) => { const W = l.el.clientWidth, t = tracer(l.c, 80, W, false); l.traits[0].setAttribute('d', `${t}L${W} 161L0 161Z`); l.traits[1].setAttribute('d', t); l.traits[2].setAttribute('d', t); }; L.forEach(peindre);
  const pas = (_t: number, ms: number) => { for (const l of L) if (l.vu) { if (Math.abs(v) > 0.4) l.c.trainer(gsap.utils.clamp(-70, 70, v) * 0.16, 0.7); if (l.c.pas(Math.min(ms, 34) / 1000)) peindre(l); } }; gsap.ticker.add(pas);
  addEventListener('pointermove', e => { if (e.pointerType !== 'mouse') return; for (const l of L) if (l.vu) { const b = l.el.getBoundingClientRect(); l.p!.bouger(e.clientY - b.top - 80, (e.clientX - b.left) / b.width); } }, { passive: true, signal: abort.signal }); addEventListener('resize', () => L.forEach(peindre), { signal: abort.signal });
  return () => { abort.abort(); lacher(); oeil.disconnect(); gsap.ticker.remove(pas); L.forEach(l => { l.el.classList.remove('vif'); l.traits.forEach(t => t.removeAttribute('d')); }); };
}
