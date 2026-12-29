/**
 * Entre deux pages. Trois matières, trois sens :
 *   tisser    on reste côté accessoires : des centaines de fils se croisent, l'écran est tissé, puis on tire les fils
 *   infuser   on reste côté café : le café monte, puis on vide la tasse
 *   tirer     on change de côté : le fil traverse l'écran et amène le mur d'en face
 */
import { gsap, calme, defilement } from './mouvement';
import { Corde } from './corde';
import { fichier } from './adresse';

export type Changer = () => void | Promise<void>; export type Passage = 'tisser' | 'infuser' | 'tirer';
export interface Depart { x: number; y: number; sens: 1 | -1; vers: 'fil' | 'grain' | null }
const BRUN = '#2b1a10', CUIR = '#3a1d10', BLEU = '#1b4fb6', NUIT = '#12357d', CRAIE = '#efe9dd', MUR = '#e6e0d7', CAFE = '#5b4334', GESTES = ['pointerdown', 'keydown', 'wheel'] as const, borne = (x: number) => Math.max(0, Math.min(1, x));
const murs = new Map<string, HTMLImageElement>(); export const preparerMurs = () => { for (const n of ['mur', 'mur-ombre']) if (!murs.has(n)) { const i = new Image(); i.src = fichier(`/img/${n}.webp`); murs.set(n, i); } };
type Peindre = (x: CanvasRenderingContext2D, W: number, H: number, s: { a: number; b: number }, dt: number) => void;
let enCours: gsap.core.Timeline | null = null;

export function passer(genre: Passage, d: Depart, changer: Changer): Promise<void> {
  if (calme()) return Promise.resolve(changer()); enCours?.progress(1);
  return new Promise(fin => {
    const c = document.querySelector<HTMLCanvasElement>('canvas.passage')!, W = innerWidth, H = Math.max(innerHeight, document.documentElement.clientHeight), k = Math.min(devicePixelRatio || 1, 1.75), x = c.getContext('2d')!; c.width = Math.round(W * k); c.height = Math.round(H * k); c.hidden = false; c.dataset.genre = genre; defilement.bloquer();
    const s = { a: 0, b: 0 }, peindre: Peindre = (genre === 'tisser' ? tissage : genre === 'infuser' ? infusion : traverse)(W, H, d), [ta, tb] = genre === 'tisser' ? [0.78, 0.72] : genre === 'infuser' ? [0.8, 0.78] : [0.78, 0.8];
    const dessiner = (_t: number, ms: number) => { x.setTransform(k, 0, 0, k, 0, 0); x.clearRect(0, 0, W, H); peindre(x, W, H, s, Math.min(ms, 40) / 1000); };
    const vite = () => { tl.timeScale(4); }, tl = enCours = gsap.timeline({ onComplete() { GESTES.forEach(g => removeEventListener(g, vite, { capture: true })); gsap.ticker.remove(dessiner); c.hidden = true; enCours = null; defilement.liberer(); fin(); } }); GESTES.forEach(g => addEventListener(g, vite, { capture: true, passive: true })); gsap.ticker.add(dessiner);
    tl.to(s, { a: 1, duration: ta, ease: 'none' }).add(() => { tl.pause(); void Promise.resolve().then(changer).catch(e => console.error(e)).then(() => requestAnimationFrame(() => requestAnimationFrame(() => tl.resume()))); }).to({}, { duration: 0.03 }).to(s, { b: 1, duration: tb, ease: 'none' });
  });
}

/* ------------------------------------------------------------------ côté accessoires : le métier à tisser */
const TRAME = [BLEU, BLEU, NUIT, BLEU, BLEU, BRUN, BLEU, BLEU, CRAIE, BLEU, BLEU, NUIT, BLEU, CUIR, BLEU, BLEU];
function tissage(W: number, H: number, d: Depart): Peindre {
  const pas = Math.max(7, Math.min(11, H / 96)), n = Math.ceil(H / pas) + 1, F = Array.from({ length: n }, (_, i) => { const y = (i + 0.5) * pas, loin = Math.abs(y - d.y) / H, h = Math.sin(i * 127.1) * 43758.5; return { y, c: TRAME[i % TRAME.length], s: (i % 2 ? 1 : -1) * d.sens, r: borne(loin * 0.42 + (h - Math.floor(h)) * 0.16), ph: h }; });
  const ease = gsap.parseEase('power3.inOut'), fini = gsap.parseEase('power2.in');
  return (x, _W, _H, s) => {
    const gros = borne((s.a - 0.62) / 0.36) * (1 - borne(s.b / 0.3)), plein = s.a >= 1 && s.b <= 0; if (plein) { x.fillStyle = BLEU; x.fillRect(0, 0, W, H); }
    x.lineCap = 'butt'; const large = 1.4 + (pas + 0.9 - 1.4) * gros;
    for (const f of F) {
      const u = ease(borne((s.a - f.r * 0.9) / 0.44)), v = fini(borne((s.b - 0.16 - f.r * 0.8) / 0.42)); if (u <= 0 || v >= 1) continue; const L = W + 40, tete = -20 + L * u, queue = -20 + L * v, a = f.s > 0 ? queue : W - tete, b = f.s > 0 ? tete : W - queue, onde = (1 - gros) * (5 + 9 * (1 - u) + 10 * v);
      x.beginPath(); for (let i = 0; i <= 12; i++) { const X = a + (b - a) * i / 12, Y = f.y + Math.sin(X * 0.011 + f.ph + (s.a + s.b) * 9 * f.s) * onde; if (i) x.lineTo(X, Y); else x.moveTo(X, Y); } x.lineWidth = large; x.strokeStyle = f.c; x.stroke();
    }
  };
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
/* ------------------------------------------------------------------ d'un côté à l'autre : le fil tire le mur d'en face */
function traverse(W: number, H: number, d: Depart): Peindre {
  const debout = W >= 900, L = debout ? H : W, C = debout ? W : H, grain = d.vers === 'grain', avant = new Corde(), apres = new Corde(), e = gsap.parseEase('power3.inOut'); let p0 = 0, q0 = 0; const mot = grain ? 'CAFÉ' : 'ACCESSOIRES', img = murs.get(grain ? 'mur-ombre' : 'mur'), taille = Math.min(W * (grain ? 0.3 : 0.135), H * 0.3);
  /* le mur et le mot sont peints une seule fois ; à chaque image, on ne découpe que le bord */
  let papier: CanvasPattern | null = null; const decor = (() => {
    const c = document.createElement('canvas'), k = Math.min(devicePixelRatio || 1, 1.5), y = c.getContext('2d')!; c.width = Math.round(W * k); c.height = Math.round(H * k); y.scale(c.width / W, c.height / H); y.fillStyle = grain ? BLEU : MUR; y.fillRect(0, 0, W, H); if (img?.complete && img.naturalWidth) { y.fillStyle = y.createPattern(img, 'repeat')!; y.fillRect(0, 0, W, H); }
    y.font = `400 ${taille}px Filgrain`; y.textAlign = 'center'; y.textBaseline = 'middle'; y.fillStyle = grain ? NUIT : BLEU; y.fillText(mot, W / 2 + taille * 0.05, H / 2 + taille * 0.043); y.fillStyle = grain ? CRAIE : BRUN; y.fillText(mot, W / 2, H / 2); return c;
  })();
  return (x, _W, _H, s, dt) => {
    const p = e(s.a) * (C + 160), q = e(s.b) * (C + 160); avant.trainer((p - p0) * 0.62); apres.trainer((q - q0) * 0.62); p0 = p; q0 = q; avant.pas(dt); apres.pas(dt);
    /* le mur du café vient de la droite (ou du bas), celui des accessoires de la gauche (ou du haut) */
    const pt = (c: Corde, b: number, i: number): [number, number] => { const v = b - 80 + c.d[i], z = grain ? C - v : v, l = (i / c.n) * L; return debout ? [z, l] : [l, z]; }, trait = (c: Corde, b: number, dep: boolean) => { for (let i = 0; i <= c.n; i++) { const [X, Y] = pt(c, b, dep ? i : c.n - i); if (i === 0 && dep) x.moveTo(X, Y); else x.lineTo(X, Y); } };
    if (!papier) { papier = x.createPattern(decor, 'no-repeat')!; papier.setTransform(new DOMMatrix().scale(W / decor.width)); } x.beginPath(); trait(avant, p, true); trait(apres, q, false); x.closePath(); x.fillStyle = papier; x.fill();
    x.lineWidth = 3; x.strokeStyle = BRUN; for (const [c, b] of [[avant, p], [apres, q]] as const) { if (b <= 0 && c === apres) continue; x.beginPath(); trait(c, b, true); x.stroke(); }
  };
}
/** Une image qui arrive dans son cadre. Accessoires : elle se tisse, bande par bande. Café : elle se remplit. */
export function reveler(el: HTMLElement, sens = 1, duree = 0.75): gsap.core.Tween {
  const L = el.clientWidth, H = el.clientHeight, cafe = el.closest('[data-monde="grain"]') !== null, n = 16, s = { u: 0 }, e = gsap.parseEase('power3.inOut'), f = (v: number) => v.toFixed(1), fin = () => { el.style.clipPath = ''; };
  const peindre = () => { let p = ''; if (cafe) { const y = H + 24 - (H + 48) * s.u; p = `M0 ${H}L0 ${f(y)}`; for (let i = 1; i <= 20; i++) p += `L${f(L * i / 20)} ${f(y + Math.sin(i * 0.8 + s.u * 9) * 12 * Math.sin(Math.PI * Math.min(1, s.u * 1.05)))}`; p += `L${L} ${H}Z`; } else for (let i = 0; i < n; i++) { const u = e(borne((s.u - (i % 4) * 0.07) / 0.76)), a = H * i / n - 0.4, b = H * (i + 1) / n + 0.4, g = (i % 2 ? 1 : -1) * sens > 0; p += `M${f(g ? 0 : L)} ${f(a)}L${f(g ? L * u : L - L * u)} ${f(a)}L${f(g ? L * u : L - L * u)} ${f(b)}L${f(g ? 0 : L)} ${f(b)}Z`; } el.style.clipPath = `path("${p}")`; };
  peindre(); return gsap.to(s, { u: 1, duration: duree, ease: cafe ? 'power2.inOut' : 'none', onUpdate: peindre, onComplete: fin, onInterrupt: fin });
}
