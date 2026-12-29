/** La maison : les vingt personnes de la marque passent dans la rue. Chacune à son pas ; les pieds suivent la distance, ils ne glissent jamais. */
import './ombre.js';
import { gsap, ambiance, calme, oublier } from './mouvement';
interface Qui { m: { n: number; foulee: number; f: Path2D[] }; x: number; sens: 1 | -1; v: number }

export function monterFoule(c: HTMLCanvasElement): () => void {
  const x = c.getContext('2d')!; let vivant = true, L = 0, H = 0, k = 0, d = 1, visible = true; const gens: Qui[] = []; let horloge: gsap.core.Tween | null = null;
  const mesurer = () => { L = c.clientWidth; H = c.clientHeight; d = Math.min(devicePixelRatio || 1, 2); c.width = L * d; c.height = H * d; k = (H - 6) / 2150; peindre(); };
  const peindre = () => { x.setTransform(d, 0, 0, d, 0, 0); x.clearRect(0, 0, L, H); x.fillStyle = '#1b4fb6'; for (const g of gens) { const pas = Math.floor((g.x / g.m.foulee) * g.m.n), i = ((pas % g.m.n) + g.m.n) % g.m.n, X = g.sens > 0 ? g.x * k : L - g.x * k; x.save(); x.translate(X, H - 4); x.scale(k * g.sens, -k); x.fill(g.m.f[i], 'evenodd'); x.restore(); } };
  void (async () => {
    mesurer(); const large = L / k, n = Math.max(3, Math.min(11, Math.round(large / 1150))), ids = window.Ombre.tirer(n), lus = await Promise.all(ids.map(i => window.Ombre.charger(i).catch(() => null))); if (!vivant) return;
    lus.forEach((m, i) => { if (m) gens.push({ m, x: ((i + 0.5) / n) * large + gsap.utils.random(-160, 160), sens: i % 3 === 1 ? -1 : 1, v: gsap.utils.random(0.9, 1.08) }); }); peindre();
    const tour = { t: 0 }; let avant = performance.now(); horloge = ambiance(gsap.to(tour, { t: 1, duration: 60, repeat: -1, ease: 'none', onUpdate() { const t = performance.now(), dt = Math.min(50, t - avant) / 1000; avant = t; if (!visible) return; const bout = L / k + 700; for (const g of gens) { g.x += (g.m.foulee / 1.08) * g.v * dt; if (g.x > bout) g.x = -700; } peindre(); } })); if (calme()) horloge.pause();
  })();
  const oeil = new IntersectionObserver(([e]) => { visible = e.isIntersecting; }); oeil.observe(c); addEventListener('resize', mesurer);
  return () => { vivant = false; oeil.disconnect(); removeEventListener('resize', mesurer); if (horloge) oublier(horloge); };
}
