/**
 * Les gestes du café, sous la souris. La boîte s'ouvre et les grains sautent ; on sert la tasse ; le gobelet perd son couvercle.
 * Même contrat qu'Etoffe : prendre, entrer, main, pas, dessiner.
 */
interface Grain { x: number; y: number; vx: number; vy: number; a: number; va: number; r: number; sol: number; c: string }
const borne = (x: number) => Math.max(0, Math.min(1, x)), BRUNS = ['#2b1a10', '#3a1d10', '#5b4334'], CAFE = '#5b4334', LAIT = '#efe9dd';
/** couvercle : où couper l'image ; bouche : l'ouverture, centre et rayons, en part de la largeur */
const FORMES: Record<string, { coupe: number; bouche: [number, number, number, number]; dedans: string }> = { boite: { coupe: 0.147, bouche: [0.5, 0.246, 0.462, 0.05], dedans: '#2b1a10' }, gobelet: { coupe: 0.116, bouche: [0.5, 0.176, 0.438, 0.045], dedans: CAFE }, tasse: { coupe: 0, bouche: [0.315, 0.096, 0.236, 0.05], dedans: CAFE } };
export const aGeste = (id: string) => id in FORMES;

export class Comptoir {
  readonly c = document.createElement('canvas'); readonly ok = true; readonly marge = 0.62; /** où tombe l'ombre, en part de la largeur */ ombre: [number, number] = [0.06, -0.02]; private noire = document.createElement('canvas'); souffle = 0; vie = 1; id = ''; haut = 1; private img: HTMLImageElement | null = null; private t = 0; private lit = 0; private o = 0; private vo = 0; private pli = 0; private grains: Grain[] = []; private dus = 0; private niveau = 0; private jet = 0;
  constructor() { this.c.setAttribute('aria-hidden', 'true'); }
  async prendre(id: string, url: string, encore: () => boolean = () => true) { const i = new Image(); i.src = url; await i.decode().catch(() => {}); if (!i.naturalWidth || !encore()) return false; this.img = i; const n = this.noire, q = n.getContext('2d')!; n.width = i.naturalWidth; n.height = i.naturalHeight; q.drawImage(i, 0, 0); q.globalCompositeOperation = 'source-in'; q.fillStyle = '#12357d'; q.fillRect(0, 0, n.width, n.height); this.id = id; this.haut = i.naturalHeight / i.naturalWidth; this.grains = []; this.o = this.vo = this.pli = this.t = this.dus = this.niveau = this.jet = 0; this.vie = 1; return true; }
  entrer() { this.vo = 5.2; this.dus = this.id === 'boite' ? 34 : this.id === 'gobelet' ? 12 : 0; }
  main(_x: number, _y: number, dx: number, dy: number) { this.lit = Math.max(-0.05, Math.min(0.14, this.lit - dx)); if (this.id === 'boite' && Math.hypot(dx, dy) > 0.03 && this.dus < 6 && this.grains.length < 90) this.dus += 2; for (const g of this.grains) if (g.sol) { g.vx += dx * 3; g.vy -= Math.abs(dx) * 5; g.sol = 0; } }
  pas(dt: number) {
    this.t += dt; const but = this.vie < 1 ? 0 : 1; this.vo += (-95 * (this.o - but) - 9.5 * this.vo) * dt; this.o += this.vo * dt; this.lit *= Math.exp(-dt * 5); this.pli += (this.o * 0.15 + this.lit - this.pli) * Math.min(1, dt * 10);
    const F = FORMES[this.id], [bx, by, rx] = F.bouche; if (this.id === 'tasse') { this.jet = borne(this.jet + (this.vie < 1 ? -4 : 3.6) * dt); if (this.jet >= 1) this.niveau = borne(this.niveau + dt * 0.8); if (this.jet >= 1 && Math.random() < dt * 14) this.grains.push({ x: bx + 0.02, y: by, vx: (Math.random() - 0.5) * 0.7, vy: -0.5 - Math.random() * 0.6, a: 0, va: 0, r: 0.007 + Math.random() * 0.007, sol: 0, c: CAFE }); }
    const n = Math.min(this.dus, this.o > 0.4 ? Math.ceil(dt * 130) : 0); this.dus -= n;
    for (let i = 0; i < n; i++) { const g = this.id === 'boite'; this.grains.push({ x: bx + (Math.random() - 0.5) * rx * 1.4, y: by + 0.02, vx: (Math.random() - 0.42) * 1.5, vy: -1.6 - Math.random() * 1.5, a: Math.random() * 6, va: (Math.random() - 0.5) * 16, r: g ? 0.034 + Math.random() * 0.01 : 0.01 + Math.random() * 0.012, sol: 0, c: g ? BRUNS[Math.floor(Math.random() * 3)] : CAFE }); }
    const sol = this.haut - 0.012; for (const g of this.grains) { g.vy += 6.4 * dt; g.x += g.vx * dt; g.y += g.vy * dt; g.a += g.va * dt; const fond = this.id === 'boite' ? sol + (g.r * 97 % 1) * 0.09 : by + 0.012; if (this.id !== 'boite') { if (g.y > fond && g.vy > 0 && Math.abs(g.x - bx) < rx) g.r = 0; } else if (g.y > fond && g.vy > 0) { g.y = fond; g.vy *= -0.36; g.vx *= 0.72; g.va = g.vx / g.r; if (Math.abs(g.vy) < 0.24) { g.vy = 0; g.sol = 1; } } }
    this.grains = this.grains.filter(g => g.r > 0 && g.y < this.haut + 0.6);
  }
  dessiner(px: number, zoom = 1) {
    const { c, img, marge: m, haut: h } = this; if (!img) return; const d = Math.min(devicePixelRatio || 1, 2) * zoom, u = px * d, W = Math.round(u * (1 + 2 * m)), H = Math.round(u * (h + 2 * m)); if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
    const x = c.getContext('2d')!; x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, W, H); x.setTransform(u, 0, 0, u, m * u, m * u); const F = FORMES[this.id], [bx, by, rx, ry] = F.bouche, iw = img.naturalWidth, ih = img.naturalHeight, k = F.coupe, o = this.o;
    const bouche = (f: string, e = 1) => { x.beginPath(); x.ellipse(bx, by, rx * e, ry * e, 0, 0, 7); x.fillStyle = f; x.fill(); }, tete = (g: Grain) => { x.save(); x.translate(g.x, g.y); x.rotate(g.a); if (this.id === 'boite') { x.beginPath(); x.ellipse(0, 0, g.r, g.r * 0.66, 0, 0, 7); x.fillStyle = g.c; x.fill(); x.beginPath(); x.moveTo(-g.r * 0.8, 0); x.bezierCurveTo(-g.r * 0.3, -g.r * 0.42, g.r * 0.3, g.r * 0.42, g.r * 0.8, 0); x.lineWidth = g.r * 0.17; x.strokeStyle = '#a07b5c'; x.stroke(); } else { x.beginPath(); x.arc(0, 0, g.r, 0, 7); x.fillStyle = g.c; x.fill(); } x.restore(); };
    const [sx, sy] = this.ombre; if (this.id === 'tasse') {
      x.drawImage(this.noire, sx, sy, 1, h); x.drawImage(img, 0, 0, 1, h); if (this.niveau > 0) { x.save(); x.beginPath(); x.ellipse(bx, by, rx, ry, 0, 0, 7); x.clip(); bouche(CAFE, this.niveau); x.lineWidth = 0.004; x.strokeStyle = '#a07b5c'; for (let i = 0; i < 3; i++) { const e = (this.t * 1.3 + i / 3) % 1; x.beginPath(); x.ellipse(bx + 0.02, by, rx * e * this.niveau, ry * e * this.niveau, 0, 0, 7); x.stroke(); } x.restore(); }
      if (this.jet > 0) { const a = this.vie < 1 ? 1 - this.jet : 0, b = this.vie < 1 ? 1 : this.jet, y0 = -m, y1 = by, w = 0.017; x.beginPath(); for (let i = 0; i <= 20; i++) { const v = a + (b - a) * i / 20, y = y0 + (y1 - y0) * v; x.lineTo(bx + 0.02 - w * (1.25 - v * 0.4) + Math.sin(v * 9 - this.t * 13) * 0.004, y); } for (let i = 20; i >= 0; i--) { const v = a + (b - a) * i / 20, y = y0 + (y1 - y0) * v; x.lineTo(bx + 0.02 + w * (1.25 - v * 0.4) + Math.sin(v * 9 - this.t * 13 + 0.8) * 0.004, y); } x.fillStyle = CAFE; x.fill(); }
      this.grains.forEach(tete); return;
    }
    const lever = Math.max(0, o), coiffe = (quoi: CanvasImageSource, dx: number, dy: number) => { x.save(); x.translate(0.92 + dx, h * k + dy); x.rotate(this.pli * 1.5); x.translate(-0.92 + 0.03 * lever, -h * k - lever * 0.13); x.drawImage(quoi, 0, 0, iw, ih * k, 0, 0, 1, h * k); x.restore(); };
    x.drawImage(this.noire, 0, ih * k, iw, ih * (1 - k), sx, h * k + sy, 1, h * (1 - k)); coiffe(this.noire, sx + 0.03 * lever, sy + 0.03 * lever); x.drawImage(img, 0, ih * k, iw, ih * (1 - k), 0, h * k, 1, h * (1 - k));
    if (lever > 0.02) { bouche(this.id === 'boite' ? '#5b4334' : '#cfc8bb', 1.06); bouche(F.dedans); if (this.id === 'boite') { x.save(); x.beginPath(); x.ellipse(bx, by, rx, ry, 0, 0, 7); x.clip(); for (let i = 0; i < 26; i++) tete({ x: bx + Math.sin(i * 2.4) * rx * Math.sqrt(i / 26), y: by + Math.cos(i * 2.4) * ry * Math.sqrt(i / 26) + 0.012, vx: 0, vy: 0, va: 0, a: i * 1.7, r: 0.04, sol: 1, c: BRUNS[1 + i % 2] }); x.restore(); } else { x.beginPath(); x.ellipse(bx, by + 0.004, rx * 0.9, ry * 0.72, 0, 0, 7); x.lineWidth = 0.007; x.strokeStyle = LAIT; x.stroke(); } }
    this.grains.forEach(tete);
    coiffe(img, 0, 0);
  }
  ranger() { this.c.remove(); }
}
