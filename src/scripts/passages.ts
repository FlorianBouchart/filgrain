/**
 * Entre deux pages. Deux matières :
 *   ombre     on est côté accessoires, ou on change de côté : quelqu'un passe devant la lampe, son ombre couvre l'écran
 *   infuser   on reste côté café : le café monte, puis on vide la tasse
 */
import './ombre.js';
import { gsap, calme, defilement } from './mouvement';
import { Corde } from './corde';

export type Changer = () => void | Promise<void>; export type Passage = 'ombre' | 'infuser';
export interface Depart { x: number; y: number; sens: 1 | -1 }
const BRUN = '#2b1a10', CAFE = '#5b4334', GESTES = ['pointerdown', 'keydown', 'wheel'] as const, borne = (x: number) => Math.max(0, Math.min(1, x));
type Peindre = (x: CanvasRenderingContext2D, W: number, H: number, s: { a: number; b: number }, dt: number) => void;
let enCours: gsap.core.Timeline | null = null;

export async function passer(genre: Passage, d: Depart, changer: Changer): Promise<void> {
  if (calme()) return changer(); enCours?.progress(1);
  if (genre === 'ombre') { document.querySelector<HTMLCanvasElement>('canvas.passage')!.dataset.genre = genre; defilement.bloquer(); await window.Ombre.passage({ sens: d.sens, changer }); defilement.liberer(); return; }
  return new Promise(fin => {
    const c = document.querySelector<HTMLCanvasElement>('canvas.passage')!, W = innerWidth, H = Math.max(innerHeight, document.documentElement.clientHeight), k = Math.min(devicePixelRatio || 1, 1.75), x = c.getContext('2d')!; c.width = Math.round(W * k); c.height = Math.round(H * k); c.hidden = false; c.dataset.genre = genre; defilement.bloquer();
    const s = { a: 0, b: 0 }, peindre: Peindre = infusion(W, H, d), [ta, tb] = [0.8, 0.78];
    const dessiner = (_t: number, ms: number) => { x.setTransform(k, 0, 0, k, 0, 0); x.clearRect(0, 0, W, H); peindre(x, W, H, s, Math.min(ms, 40) / 1000); };
    const vite = () => { tl.timeScale(4); }, tl = enCours = gsap.timeline({ onComplete() { GESTES.forEach(g => removeEventListener(g, vite, { capture: true })); gsap.ticker.remove(dessiner); c.hidden = true; enCours = null; defilement.liberer(); fin(); } }); GESTES.forEach(g => addEventListener(g, vite, { capture: true, passive: true })); gsap.ticker.add(dessiner);
    tl.to(s, { a: 1, duration: ta, ease: 'none' }).add(() => { tl.pause(); void Promise.resolve().then(changer).catch(e => console.error(e)).then(() => requestAnimationFrame(() => requestAnimationFrame(() => tl.resume()))); }).to({}, { duration: 0.03 }).to(s, { b: 1, duration: tb, ease: 'none' });
  });
}

/* ------------------------------------------------------------------ côté café : ça monte, puis on vide la tasse */
function infusion(W: number, H: number, d: Depart): Peindre {
  const eau = new Corde(40), monte = gsap.parseEase('power2.inOut'), bulles = Array.from({ length: 34 }, (_, i) => ({ x: (i * 0.618 + 0.1) % 1, ph: (i * 0.7549 + Math.sin(i * 12.9) * 0.21 + 1) % 1, v: 0.5 + ((i * 0.37) % 1), r: 2 + ((i * 7.3) % 9) })); let t = 0, y0 = H + 60, verse = false; const jx = Math.max(W * 0.12, Math.min(W * 0.88, d.x));
  return (x, _W, _H, s, dt) => {
    t += dt; const u = monte(borne((s.a - 0.16) / 0.84)), v = monte(s.b), y = v > 0 ? -60 + (H + 160) * v : H + 50 - (H + 130) * u, pente = v > 0 ? Math.sin(Math.PI * v) * H * 0.2 * d.sens : 0;
    if (s.a > 0.12 && !verse) { verse = true; } if (s.b <= 0 && s.a < 0.86 && s.a > 0.14) eau.choc(jx / W, -900 * dt * 60 * 0.25, 0.05); eau.trainer((y - y0) * 0.22, 0.5); y0 = y; eau.pas(dt);
    const bord = (i: number) => y + eau.d[i] + Math.sin(i * 0.55 + t * 7) * 5 + pente * (i / eau.n - 0.5) * 2, X = (i: number) => (i / eau.n) * W;
    if (s.b <= 0 && s.a < 0.96) { const h = borne(s.a / 0.15), q = borne((s.a - 0.78) / 0.18), w = Math.min(34, W * 0.045); x.beginPath(); for (let i = 0; i <= 24; i++) { const a = q + (h - q) * i / 24; x.lineTo(jx - w * (0.62 - a * 0.2) + Math.sin(a * 11 - t * 17) * 3, a * H); } for (let i = 24; i >= 0; i--) { const a = q + (h - q) * i / 24; x.lineTo(jx + w * (0.62 - a * 0.2) + Math.sin(a * 11 - t * 17 + 0.7) * 3, a * H); } x.fillStyle = BRUN; x.fill(); }
    const nappe = (dy: number, c: string) => { x.beginPath(); x.moveTo(0, H + 10); x.lineTo(0, bord(0) + dy); for (let i = 1; i <= eau.n; i++) { const a = X(i - 1), b = X(i), m = (a + b) / 2; x.quadraticCurveTo(a, bord(i - 1) + dy, m, (bord(i - 1) + bord(i)) / 2 + dy); } x.lineTo(W, bord(eau.n) + dy); x.lineTo(W, H + 10); x.closePath(); x.fillStyle = c; x.fill(); };
    nappe(0, '#a07b5c'); nappe(9, CAFE); nappe(26, BRUN); x.strokeStyle = CAFE; x.lineWidth = 1.6; for (const b of bulles) { const i = Math.round(b.x * eau.n), Y = bord(i) + 40 + ((1 - ((t * b.v * 0.5 + b.ph) % 1)) * H * 0.5); if (Y < H + 20) { x.beginPath(); x.arc(b.x * W + Math.sin(t * 3 + b.r) * 5, Y, b.r, 0, 7); x.stroke(); } }
    if (s.a >= 1 && s.b <= 0) { x.fillStyle = BRUN; x.fillRect(0, 0, W, H); }
  };
}
/** Une image qui arrive dans son cadre. Accessoires : elle se tisse, bande par bande. Café : elle se remplit. */
export function reveler(el: HTMLElement, sens = 1, duree = 0.75): gsap.core.Tween {
  const L = el.clientWidth, H = el.clientHeight, cafe = el.closest('[data-monde="grain"]') !== null, n = 16, s = { u: 0 }, e = gsap.parseEase('power3.inOut'), f = (v: number) => v.toFixed(1), fin = () => { el.style.clipPath = ''; };
  const peindre = () => { let p = ''; if (cafe) { const y = H + 24 - (H + 48) * s.u; p = `M0 ${H}L0 ${f(y)}`; for (let i = 1; i <= 20; i++) p += `L${f(L * i / 20)} ${f(y + Math.sin(i * 0.8 + s.u * 9) * 12 * Math.sin(Math.PI * Math.min(1, s.u * 1.05)))}`; p += `L${L} ${H}Z`; } else for (let i = 0; i < n; i++) { const u = e(borne((s.u - (i % 4) * 0.07) / 0.76)), a = H * i / n - 0.4, b = H * (i + 1) / n + 0.4, g = (i % 2 ? 1 : -1) * sens > 0; p += `M${f(g ? 0 : L)} ${f(a)}L${f(g ? L * u : L - L * u)} ${f(a)}L${f(g ? L * u : L - L * u)} ${f(b)}L${f(g ? 0 : L)} ${f(b)}Z`; } el.style.clipPath = `path("${p}")`; };
  peindre(); return gsap.to(s, { u: 1, duration: duree, ease: cafe ? 'power2.inOut' : 'none', onUpdate: peindre, onComplete: fin, onInterrupt: fin });
}
