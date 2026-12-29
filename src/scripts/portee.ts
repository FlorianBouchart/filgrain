/**
 * Une photo vivante. La pièce est seule sur le mur ; quelqu'un entre, la porte, change de taille ou s'en va.
 * L'ombre est dessinée sur un canvas posé sur la photo « seule », en mode produit : le grain du mur reste visible dessous.
 * La pièce est découpée du canvas, elle passe donc toujours devant. Quand l'ombre est exactement à sa place, la vraie photo prend le relais.
 */
import { gsap, calme } from './mouvement';
import { fichier } from './adresse';

interface Pose { personne: Path2D; piece: Path2D | null; encre: string; prise: [number, number]; taille: number }
interface Brute { personne: number[][]; piece: number[][]; teinte: [number, number, number]; prise: [number, number]; taille: number }
const LARGE = 1120, MUR = [231, 224, 214];
const tracer = (anneaux: number[][]) => { const p = new Path2D(); for (const r of anneaux) { let x = r[0], y = r[1]; p.moveTo(x, y); for (let i = 2; i < r.length; i += 2) { x += r[i]; y += r[i + 1]; p.lineTo(x, y); } p.closePath(); } return p; };
let poses: Promise<Record<string, Pose>> | null = null;
export function lirePoses() {
  poses ??= fetch(fichier('/ombres/poses.json')).then(r => { if (!r.ok) throw new Error('poses'); return r.json() as Promise<Record<string, Brute>>; })
    .then(j => Object.fromEntries(Object.entries(j).map(([id, v]) => {
      const encre = v.piece.length ? v.teinte.map((c, i) => Math.round((c / MUR[i]) * 255)) : v.teinte;   // en mode produit, l'encre compense la couleur du mur
      return [id, { personne: tracer(v.personne), piece: v.piece.length ? tracer(v.piece) : null, encre: `rgb(${encre.join(' ')})`, prise: v.prise, taille: v.taille }];
    }))).catch(e => { poses = null; throw e; });
  return poses;
}

export class Portee {
  /** u = -1 : pas encore là. 0 : elle porte la pièce. 1 : déjà passée. Loin du mur, elle est près de la lampe : son ombre est plus grande. */
  private s = { u: 0 }; private taille: number | null = null; private pose: Pose | null = null; private c: HTMLCanvasElement | null = null; private marche: gsap.core.Tween | null = null;
  private readonly apres: HTMLElement; private readonly id: string;
  constructor(readonly el: HTMLElement) { this.id = el.dataset.photo!; this.apres = el.querySelector('[data-portee]')!; }
  get la() { return this.s.u === 0; }
  vider() { this.marche?.kill(); this.s.u = -1; this.el.classList.add('vide'); this.rendre(); }
  async aller(cible: -1 | 0 | 1, duree = cible === 0 ? 1.25 : 0.8) {
    this.pose ??= (await lirePoses().catch(() => null))?.[this.id] ?? null; if (!this.el.isConnected) return;
    this.marche?.kill(); if (cible === 0 && this.s.u > 0.98) this.s.u = -1;                      // déjà passée : elle revient par où elle était arrivée
    if (!this.pose || calme()) { this.s.u = cible; this.rendre(); return; }
    await (this.marche = gsap.to(this.s, { u: cible, duration: duree * Math.max(0.35, Math.abs(cible - this.s.u)), ease: cible === 0 ? 'power2.out' : 'power1.in', onUpdate: this.rendre }));
  }
  async grandeur(cm: number | null) { this.taille = cm; this.pose ??= (await lirePoses().catch(() => null))?.[this.id] ?? null; if (this.marche?.isActive()) return; this.s.u = 0; this.rendre(); }
  get naturelle() { return this.pose?.taille ?? null; }
  private rendre = () => {
    const { u } = this.s, p = this.pose, juste = u === 0 && (this.taille === null || !p || Math.abs(this.taille - p.taille) < 0.5);
    this.el.classList.toggle('vide', !juste); if (!p) return;
    if (!this.c) { this.c = document.createElement('canvas'); this.c.setAttribute('aria-hidden', 'true'); this.apres.before(this.c); }
    const c = this.c, d = Math.min(devicePixelRatio || 1, 2), W = c.clientWidth, H = c.clientHeight, w = Math.round(W * d), h = Math.round(H * d); if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    const x = c.getContext('2d')!; x.setTransform(d, 0, 0, d, 0, 0); x.clearRect(0, 0, W, H); if (Math.abs(u) >= 1 || juste) return;
    const e = W / LARGE, a = Math.abs(u), k = Math.exp(a ** 1.7 * 1.15), t = (this.taille ?? p.taille) / p.taille, [px, py] = p.prise, pas = Math.sin(a * Math.PI * 5) ** 2 * Math.min(1, a * 3) * 16;   // le pas : le buste monte et descend
    c.style.mixBlendMode = p.piece ? 'multiply' : 'darken'; x.fillStyle = p.encre;
    x.save(); x.translate(px * e + u * (W * 0.62 + LARGE * e * 0.62 * k), (py + pas) * e); x.scale(e * k * t, e * k * t); x.translate(-px, -py); x.fill(p.personne, 'evenodd'); x.restore();
    if (p.piece) { x.save(); x.globalCompositeOperation = 'destination-out'; x.scale(e, e); x.fill(p.piece, 'evenodd'); x.restore(); }
  };
  ranger() { this.marche?.kill(); this.c?.remove(); this.c = null; this.el.classList.remove('vide'); }
}
