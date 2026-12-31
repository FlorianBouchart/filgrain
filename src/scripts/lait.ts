/**
 * Verser le lait. C'est la vraie géométrie du latte art : une goutte ne recouvre pas les autres, elle les pousse.
 *   une goutte de rayon r tombe en c : chaque point p s'écarte, p' = c + (p - c) * racine(1 + r² / |p - c|²)     (l'aire est conservée)
 *   le pichet tire un trait : les points proches suivent le geste, les autres presque pas
 * Tout est dessiné en contours : aucun flou, à n'importe quelle taille.
 */
const LAIT = '#efe9dd', CAFE = '#5b4334', FONCE = '#3a1d10';
interface Goutte { p: number[]; c: string; x: number; y: number; r: number; but: number }
type Geste = [quand: number, x: number, y: number, r: number, c?: string] | [quand: number, 'tirer', x0: number, y0: number, x1: number, y1: number, force: number];
/** Les six cafés de la carte. y va vers le bas, la tasse a un rayon de 1. */
export const RECETTES: Record<string, Geste[]> = {
  espresso: [[0, -0.2, -0.1, 0.5, '#6b5140'], [0.25, 0.25, 0.2, 0.4, '#6b5140'], [0.5, 0.05, -0.25, 0.12, FONCE]],
  noisette: [[0, 0, 0.05, 0.34]],
  cortado: [[0, 0, 0.05, 0.3], [0.18, 0, 0.05, 0.42], [0.5, 0, 0.05, 0.16, CAFE], [0.65, 0, 0.05, 0.22]],
  flatwhite: [...Array.from({ length: 7 }, (_, i) => [[i * 0.13, 0, 0.3 - i * 0.05, 0.3 - i * 0.012], [i * 0.13 + 0.06, 0, 0.3 - i * 0.05, 0.15, CAFE]] as Geste[]).flat(), [0.95, 0, -0.08, 0.2], [1.25, 'tirer', 0, -0.95, 0, 0.98, 0.52]],
  cappuccino: [[0, 0, -0.08, 0.34], [0.14, 0, -0.08, 0.4], [0.3, 0, -0.08, 0.34], [0.75, 'tirer', 0, -0.8, 0, 0.75, 0.5]],
  latte: [[0, 0, 0.42, 0.34], [0.1, 0, 0.36, 0.2], [0.34, 0, 0.12, 0.12, CAFE], [0.4, 0, 0.1, 0.32], [0.74, 0, -0.2, 0.12, CAFE], [0.8, 0, -0.22, 0.28], [1.15, 'tirer', 0, -0.75, 0, 0.92, 0.42]]
};

export class Tasse {
  private g: Goutte[] = []; private suite: { a: number; g: Geste }[] = []; private t = 0; private trait: { x0: number; y0: number; x1: number; y1: number; f: number; u: number } | null = null; private dernier: [number, number] | null = null; private jet: { x: number; y: number; a: number } | null = null;
  /** la taille de la tasse dans son dessin : 1 pour la plus grande */ constructor(readonly c: HTMLCanvasElement, readonly k = 1, private readonly nuit = '#1b4fb6') {}
  get servie() { return this.g.length > 0 || this.suite.length > 0; } get occupee() { return this.suite.length > 0 || this.trait !== null || this.jet !== null || this.g.some(q => q.r < q.but - 0.002); }
  goutte(x: number, y: number, r: number, c = LAIT) { if (this.g.length > 70) this.g.splice(0, 1); this.g.push({ p: Array.from({ length: 56 }, (_, i) => [Math.cos(i / 56 * 6.2832), Math.sin(i / 56 * 6.2832)]).flat().map((v, i) => (i % 2 ? y : x) + v * 0.004), c, x, y, r: 0.004, but: r }); }
  private pousser(G: Goutte, r2: number) { const d2 = r2 * r2 - G.r * G.r; if (d2 <= 0) return; for (const q of this.g) { const p = q.p; for (let i = 0; i < p.length; i += 2) { const dx = p[i] - G.x, dy = p[i + 1] - G.y, n = dx * dx + dy * dy || 1e-9, f = Math.sqrt(1 + d2 / n); p[i] = G.x + dx * f; p[i + 1] = G.y + dy * f; } if (q !== G) { const dx = q.x - G.x, dy = q.y - G.y, n = dx * dx + dy * dy; if (n > 1e-6) { const f = Math.sqrt(1 + d2 / n); q.x = G.x + dx * f; q.y = G.y + dy * f; } } } G.r = r2; }
  /** Le geste : on tire de (x, y) d'une petite distance. */
  tirer(x: number, y: number, dx: number, dy: number, f = 0.5, large = 0.17) { for (const q of this.g) for (let p = q.p, i = 0; i < p.length; i += 2) { const a = p[i] - x, b = p[i + 1] - y, e = Math.exp(-(a * a + b * b) / (large * large)) * f; p[i] += dx * e; p[i + 1] += dy * e; } }
  /** On ressert : une grande goutte de café chasse l'ancien dessin jusqu'au bord. */
  resservir(nom?: string) { this.suite = []; this.trait = null; const vide = this.g.length === 0; if (!vide) { this.g = this.g.filter(q => q.r > 0.02); this.goutte(0, 0.02, 1.7, CAFE); } if (nom) { const a = this.t + (vide ? 0 : 0.5); this.suite = RECETTES[nom].map(g => ({ a: a + g[0], g })); } }
  /** La souris verse : une goutte à chaque petit chemin parcouru, et la matière suit la main. */
  verser(x: number, y: number) { const r = Math.hypot(x, y); if (r > 0.93) { this.dernier = null; this.jet = null; return; } this.jet = { x, y, a: 1 }; const d = this.dernier; if (!d) { this.dernier = [x, y]; this.goutte(x, y, 0.1); return; } const dx = x - d[0], dy = y - d[1], l = Math.hypot(dx, dy); if (l < 0.012) return; this.tirer(d[0], d[1], dx, dy, 0.85, 0.2); if (l > 0.085) { this.goutte(x, y, 0.07 + Math.min(0.05, l * 0.25), this.g.length % 3 === 2 ? CAFE : LAIT); this.dernier = [x, y]; } }
  arreter() { this.jet = null; this.dernier = null; }
  pas(dt: number) {
    this.t += dt; while (this.suite.length && this.suite[0].a <= this.t) { const g = this.suite.shift()!.g; if (g[1] === 'tirer') this.trait = { x0: g[2], y0: g[3], x1: g[4], y1: g[5], f: g[6], u: 0 }; else this.goutte(g[1], g[2], g[3], g[4]); }
    for (const q of this.g) if (q.r < q.but) this.pousser(q, Math.min(q.but, q.r + Math.max(0.0015, (q.but - q.r) * Math.min(1, dt * (q.but > 1 ? 5 : 11)))));
    if (this.trait) { const T = this.trait, u = Math.min(1, T.u + dt / 0.42), x = T.x0 + (T.x1 - T.x0) * T.u, y = T.y0 + (T.y1 - T.y0) * T.u; this.tirer(x, y, (T.x1 - T.x0) * (u - T.u), (T.y1 - T.y0) * (u - T.u), T.f, 0.13); this.jet = { x, y, a: 1 }; T.u = u; if (u >= 1) { this.trait = null; this.jet = null; } }
    if (this.g.length > 1) { const i = this.g.findLastIndex(q => q.but > 1.5 && q.r > 1.6); if (i > 0) this.g.splice(0, i); }      // ce qui a passé le bord n'existe plus
    for (const q of this.g) this.lisser(q);
  }
  private lisser(q: Goutte) { const p = q.p; if (p.length > 900) return; for (let i = 0; i < p.length; i += 2) { const j = (i + 2) % p.length, dx = p[j] - p[i], dy = p[j + 1] - p[i + 1]; if (dx * dx + dy * dy > 0.0036 && Math.abs(p[i]) < 1.3 && Math.abs(p[i + 1]) < 1.3) { p.splice(i + 2, 0, p[i] + dx / 2, p[i + 1] + dy / 2); i += 2; } } }
  /** Pour l'image fixe : tout jouer d'un coup. */
  finir() { for (let i = 0; i < 260 && (i < 2 || this.occupee); i++) this.pas(1 / 60); }
  /** Le centre et le rayon du café, en part de la largeur du dessin. */
  static readonly O = { x: 0.36, y: 0.42, r: 0.27 };
  dessiner() {
    const c = this.c, d = Math.min(devicePixelRatio || 1, 2), W = Math.round(c.clientWidth * d); if (!W) return; if (c.width !== W || c.height !== W) c.width = c.height = W; const x = c.getContext('2d')!, O = Tasse.O, R = O.r * W * this.k, cx = O.x * W, cy = O.y * W; x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, W, W);
    const rond = (a: number, b: number, r: number, f: string) => { x.beginPath(); x.arc(a, b, r, 0, 7); x.fillStyle = f; x.fill(); }, anse = (a: number, b: number, f: string) => { x.beginPath(); x.moveTo(a + R * 0.76, b - R * 0.84); x.bezierCurveTo(a + R * 1.35, b - R * 1.62, a + R * 1.98, b - R * 0.9, a + R * 1.1, b - R * 0.3); x.lineWidth = R * 0.25; x.strokeStyle = f; x.stroke(); };
    /* l'ombre sur la table : la tasse, étirée en bas à droite */
    const n = 22, ox = R * 0.62, oy = R * 0.53; x.fillStyle = this.nuit; for (let i = 0; i <= n; i++) { x.beginPath(); x.arc(cx + ox * i / n, cy + oy * i / n, R * 1.13, 0, 7); x.fill(); } anse(cx + ox, cy + oy, this.nuit);
    anse(cx, cy, '#2b1a10'); rond(cx, cy, R * 1.13, '#2b1a10'); x.beginPath(); x.arc(cx, cy, R * 1.085, 2.7, 4.9); x.lineWidth = R * 0.022; x.strokeStyle = '#7a5b46'; x.stroke(); rond(cx, cy, R * 1.05, LAIT);
    x.save(); x.beginPath(); x.arc(cx, cy, R, 0, 7); x.clip(); x.fillStyle = CAFE; x.fillRect(cx - R, cy - R, 2 * R, 2 * R);
    for (const q of this.g) { const p = q.p, m = p.length; x.beginPath(); x.moveTo(cx + (p[m - 2] + p[0]) / 2 * R, cy + (p[m - 1] + p[1]) / 2 * R); for (let i = 0; i < m; i += 2) { const j = (i + 2) % m; x.quadraticCurveTo(cx + p[i] * R, cy + p[i + 1] * R, cx + (p[i] + p[j]) / 2 * R, cy + (p[i + 1] + p[j + 1]) / 2 * R); } x.fillStyle = q.c; x.fill(); }
    /* l'ombre du bord, nette, en haut à gauche : la lampe est là */
    x.beginPath(); x.arc(cx, cy, R * 1.02, 0, 7); x.arc(cx + R * 0.075, cy + R * 0.065, R * 0.985, 0, 7, true); x.fillStyle = FONCE; x.fill('evenodd'); x.restore();
    if (this.jet) { const a = cx + this.jet.x * R, b = cy + this.jet.y * R, l = R * 0.035; x.beginPath(); x.moveTo(a + R * 0.55 - l, b - W); x.quadraticCurveTo(a - l * 0.6, b - R * 0.8, a - l * 0.7, b); x.arc(a, b, l * 0.7, Math.PI, 0, true); x.quadraticCurveTo(a + l * 1.6, b - R * 0.8, a + R * 0.55 + l * 2, b - W); x.fillStyle = LAIT; x.fill(); }
  }
}
