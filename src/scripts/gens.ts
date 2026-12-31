/**
 * Les ombres de la boutique. Des marionnettes : chaque membre est un contour découpé dans l'image d'origine (outils/gens.py), qui tourne autour de son articulation.
 *   Passant   quelqu'un qui marche. Ses pas suivent la distance parcourue : les pieds ne glissent jamais.
 *   Cliente, Assise, Comptoir   ceux qui restent : elle touche les gants, elle travaille, ils se passent un café.
 * Tout est en pixels de la scène (3240 x 1440), le sol est à y = 1357.
 */
import { fichier } from './adresse';

export type P = readonly [number, number]; type Contour = P[];
type Pinceau = CanvasRenderingContext2D;
export interface Oeil { x: number; y: number; la: boolean }          // là où est la main du visiteur, en pixels de la scène
export const SOL = 1357, ECHELLE = 0.525;                             // un millimètre de silhouette = 0,525 pixel de scène
const borne = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x)), mel = (a: number, b: number, t: number) => a + (b - a) * t, lisse = (t: number) => { t = borne(t); return t * t * (3 - 2 * t); };
const vers = (a: number, b: number, dt: number, raideur: number) => a + (b - a) * (1 - Math.exp(-dt * raideur));

function remplir(x: Pinceau, c: Contour) { x.beginPath(); c.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b))); x.closePath(); x.fill(); }
function autour(x: Pinceau, [a, b]: P, angle: number, f: () => void) { x.save(); x.translate(a, b); x.rotate(angle); x.translate(-a, -b); f(); x.restore(); }
/** Un bras à deux os : on donne l'épaule et la main, le coude se place tout seul. */
function coude([ex, ey]: P, [mx, my]: P, l1: number, l2: number, sens: number): [P, P] {
  const dx = mx - ex, dy = my - ey, d = borne(Math.hypot(dx, dy), Math.abs(l1 - l2) + 1, l1 + l2 - 0.5), a = Math.atan2(dy, dx), b = Math.acos(borne((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1)) * sens;
  return [[ex + Math.cos(a + b) * l1, ey + Math.sin(a + b) * l1], [ex + Math.cos(a) * d, ey + Math.sin(a) * d]];
}
function os(x: Pinceau, [ax, ay]: P, [bx, by]: P, ra: number, rb: number) {
  const t = Math.atan2(by - ay, bx - ax); x.beginPath(); x.arc(ax, ay, ra, t + Math.PI / 2, t - Math.PI / 2); x.arc(bx, by, rb, t - Math.PI / 2, t + Math.PI / 2); x.closePath(); x.fill();
}
interface Bras { avant: Contour; coude: P; main: P }
function bras(x: Pinceau, b: Bras, epaule: P, main: P, l1: number, sens: number, gros = 1, miroir = false) {
  const l2 = Math.hypot(b.main[0] - b.coude[0], b.main[1] - b.coude[1]) * gros, [c, m] = coude(epaule, main, l1, l2, sens), repos = Math.atan2(b.main[1] - b.coude[1], b.main[0] - b.coude[0]);
  os(x, epaule, c, 33 * gros, 28 * gros); x.save(); x.translate(c[0], c[1]); x.rotate(Math.atan2(m[1] - c[1], m[0] - c[0])); if (miroir) x.scale(1, -1); x.rotate(-repos); x.scale(gros, gros); x.translate(-b.coude[0], -b.coude[1]); remplir(x, b.avant); x.restore(); return m;
}
/** Une suite de positions dans le temps : [seconde, x, y]. Entre deux, on accélère puis on freine. */
const suivre = (k: readonly (readonly [number, number, number])[], t: number): P => { let i = 0; while (i < k.length - 1 && k[i + 1][0] <= t) i++; const a = k[i], b = k[Math.min(i + 1, k.length - 1)], u = b[0] > a[0] ? lisse((t - a[0]) / (b[0] - a[0])) : 0; return [mel(a[1], b[1], u), mel(a[2], b[2], u)]; };
/** De combien une tête se tourne vers la main du visiteur. */
const regard = (o: Oeil, [cx, cy]: P, sens: number) => { const dx = (o.x - cx) * sens, d = Math.hypot(o.x - cx, o.y - cy); return !o.la || dx < 20 || d > 900 ? 0 : borne(Math.atan2(o.y - cy + 60, dx), -0.5, 0.4) * 0.34 * sens; };

interface Corps { corps: Contour; tete: Contour; cou: P }
type Scene = { cliente: Corps & { epaule: P; pieds: P }; assise: Corps & { queue: Contour; attache: P; avant: Contour; coude: P }; client: Corps & Bras & { epaule: P; pieds: P }; barista: Corps & Bras & { epaule: P } };
let scene: Promise<Scene> | null = null;
export const lireScene = () => (scene ??= fetch(fichier('/ombres/scene.json')).then(r => { if (!r.ok) throw new Error('scene'); return r.json() as Promise<Scene>; }).catch(e => { scene = null; throw e; }));
const main = (g: Scene): Bras => ({ avant: g.assise.avant, coude: g.assise.coude, main: [1636, 992] });       // une main ouverte, celle qui tape au clavier

export interface Acteur { pas(dt: number, o: Oeil): void; dessiner(x: Pinceau): void }

/** Devant les gants. De temps en temps elle tend la main, et les gants bougent. */
export class Cliente implements Acteur {
  private t = 0; private tete = 0; private touche = false; constructor(private g: Scene, private toucher: () => void) {}
  pas(dt: number, o: Oeil) { this.t = (this.t + dt) % 11; const g = this.g.cliente; this.tete = vers(this.tete, regard(o, g.cou, -1) + Math.sin(this.t * 0.9) * 0.025 - (this.t > 3 && this.t < 7 ? 0.05 : 0), dt, 4); if (this.t > 4.3 && !this.touche) { this.touche = true; this.toucher(); } if (this.t < 4) this.touche = false; }
  dessiner(x: Pinceau) {
    const g = this.g.cliente, s = Math.sin(this.t * Math.PI * 2 / 5.5), penche = Math.sin(this.t * Math.PI * 2 / 11) * 0.008;
    autour(x, g.pieds, penche, () => {
      remplir(x, g.corps.map(([a, b]) => { const u = borne((b - 880) / 270); return [a + (b < 1163 ? s * 7 * u * u : 0), b] as const; }));           // la robe balance, les jambes non
      autour(x, g.cou, this.tete, () => remplir(x, g.tete));
      bras(x, main(this.g), g.epaule, suivre([[0, 1040, 930], [3, 1040, 930], [4.3, 966, 640], [5.1, 958, 668], [6, 972, 628], [7.4, 1040, 930], [11, 1040, 930]], this.t), 142, 1, 0.94, true);
    });
  }
}
/** À la petite table. Elle tape, elle s'arrête, elle regarde qui passe. Sa queue-de-cheval suit avec un temps de retard. */
export class Assise implements Acteur {
  private t = 0; private tete = 0; private q = 0; private vq = 0; constructor(private g: Scene) {}
  pas(dt: number, o: Oeil) {
    this.t = (this.t + dt) % 13; const g = this.g.assise, avant = this.tete, leve = this.t > 7 && this.t < 9.4 ? -0.16 : 0.03; this.tete = vers(this.tete, (regard(o, g.cou, 1) || leve) + Math.sin(this.t * 3.1) * 0.008, dt, 5);
    this.vq += ((-this.q * 46 - this.vq * 4.2) - ((this.tete - avant) / Math.max(dt, 0.001)) * 9) * dt; this.q = borne(this.q + this.vq * dt, -0.5, 0.5);
  }
  dessiner(x: Pinceau) {
    const g = this.g.assise, tape = this.t < 6.6 || this.t > 9.8 ? Math.max(0, Math.sin(this.t * 17)) * 0.035 + Math.max(0, Math.sin(this.t * 11.3)) * 0.02 : 0.05;
    remplir(x, g.corps); autour(x, g.coude, -tape, () => remplir(x, g.avant)); autour(x, g.cou, this.tete, () => { remplir(x, g.tete); autour(x, g.attache, this.q, () => remplir(x, g.queue)); });
  }
}
/** Le comptoir. Il tend un café, elle ou lui le prend, le boit, repose le gobelet ; il le range et en prépare un autre. Seize secondes, sans raccord. */
const TOUR = 16, L = 2020, V = 380;
const M_BARISTA = [[0, 612, 372], [1, 612, 372], [2.1, 506, 335], [2.9, 506, 335], [3.9, 628, 400], [5, 690, 300], [5.6, 700, 330], [6.2, 688, 298], [6.8, 700, 330], [8, 640, 400], [11.8, 632, 400], [12.8, 492, 455], [13.2, 492, 455], [14.1, 612, 566], [14.8, 612, 566], [15.8, 612, 372], [16, 612, 372]] as const;
const M_CLIENT = [[0, 338, 440], [1.2, 338, 440], [2.4, 438, 340], [2.8, 438, 340], [3.8, 392, 345], [4.6, 392, 345], [5.7, 283, 214], [7.3, 283, 212], [8.4, 392, 345], [9.6, 392, 345], [10.8, 434, 458], [11.2, 434, 458], [12.2, 338, 440], [16, 338, 440]] as const;
const PENCHE_C = [[0, 0, 0], [1.4, 0, 0], [2.4, 0.045, 0], [3.4, 0, 0], [5.2, 0, 0], [5.9, -0.035, 0], [7.2, -0.035, 0], [8, 0, 0], [9.6, 0, 0], [10.8, 0.095, 0], [11.2, 0.095, 0], [12.2, 0, 0], [16, 0, 0]] as const;
const PENCHE_B = [[0, 0, 0], [1, 0, 0], [2.1, -0.05, 0], [3, -0.04, 0], [4, 0.02, 0], [11.8, 0, 0], [12.8, -0.1, 0], [13.2, -0.1, 0], [14.2, 0.03, 0], [15.6, 0, 0], [16, 0, 0]] as const;
export class Comptoir implements Acteur {
  private t = 14.9; private c = 0; private b = 0; constructor(private g: Scene) {}
  pas(dt: number, o: Oeil) { this.t = (this.t + dt) % TOUR; const boit = this.t > 5 && this.t < 7.6 ? -0.2 : 0; this.c = vers(this.c, regard(o, this.g.client.cou, 1) * 0.6 + boit + Math.sin(this.t * 1.6) * 0.012, dt, 5); this.b = vers(this.b, regard(o, this.g.barista.cou, -1) * 0.6 - (this.t > 12 && this.t < 14.6 ? 0.1 : 0) + Math.sin(this.t * 1.1) * 0.016, dt, 5); }
  dessiner(x: Pinceau) {
    const { client: c, barista: b } = this.g, t = this.t, pc = suivre(PENCHE_C, t)[0], pb = suivre(PENCHE_B, t)[0], pivot: P = [L + 750, V + 940], tourne = ([a, d]: P, [ox, oy]: P, r: number): P => [ox + (a - ox) * Math.cos(r) - (d - oy) * Math.sin(r), oy + (a - ox) * Math.sin(r) + (d - oy) * Math.cos(r)];
    const m = suivre(M_CLIENT, t), n = suivre(M_BARISTA, t);
    autour(x, c.pieds, pc, () => { remplir(x, c.corps); autour(x, c.cou, this.c, () => remplir(x, c.tete)); });
    const mc = bras(x, c, tourne(c.epaule, c.pieds, pc), [m[0] + L, m[1] + V], 124, 1);
    autour(x, pivot, pb, () => { remplir(x, b.corps); autour(x, b.cou, this.b, () => remplir(x, b.tete)); });
    const mb = bras(x, b, tourne(b.epaule, pivot, pb), [n[0] + L, n[1] + V], 124, -1);
    const chez = t < 2.6 || t > 14.4 ? 'b' : t < 11 ? 'c' : t < 13 ? 'pose' : 'b', boit = lisse((t - 4.8) / 0.9) * (1 - lisse((t - 7.3) / 0.9));
    const g: P = chez === 'pose' ? [L + 463, V + 457] : chez === 'c' ? [mc[0] + mel(29, 16, boit), mc[1] - mel(4, 16, boit)] : [mb[0] - 30, mb[1] - 5];
    x.save(); x.translate(g[0], g[1]); x.rotate(-0.95 * boit); x.beginPath(); x.moveTo(-20, -31); x.lineTo(20, -31); x.lineTo(16, 30); x.lineTo(-16, 30); x.closePath(); x.fill(); x.restore();
  }
}

/* ------------------------------------------------------------------ ceux qui marchent */
interface Brut { n: number; foulee: number; taille: number; f: number[][][] }
interface Marche { n: number; foulee: number; taille: number; f: Path2D[]; debout: number }
const marches = new Map<string, Promise<Marche>>();
export function lireMarche(id: string): Promise<Marche> {
  if (!marches.has(id)) marches.set(id, fetch(fichier(`/ombres/${id}.json`)).then(r => { if (!r.ok) throw new Error(id); return r.json() as Promise<Brut>; }).then(j => {
    const large = [] as number[], f = j.f.map(im => { const p = new Path2D(); let a = 1e9, b = -1e9; for (const r of im) { let x = 0, y = 0; for (let i = 0; i < r.length; i += 2) { x += r[i]; y += r[i + 1]; if (i) p.lineTo(x, y); else p.moveTo(x, y); if (y < 260) { a = Math.min(a, x); b = Math.max(b, x); } } p.closePath(); } large.push(b - a); return p; });
    return { n: j.n, foulee: j.foulee * 10, taille: j.taille * 10, f, debout: large.indexOf(Math.min(...large)) };                                   // debout : l'image où les deux pieds sont ensemble
  }).catch(e => { marches.delete(id); throw e; })); return marches.get(id)!;
}
export class Passant implements Acteur {
  x = -400; cible = -400; vmax = 640; v = 0; sac = 0; /** la main tendue, ou rien */ montre: P | null = null; private tend = 0; private bout: P = [0, 900];
  private phase = Math.random(); private tour = 1; private sens = 1; private b = 0; private vb = 0; constructor(readonly m: Marche, private g: Scene | null = null) {}
  get arrive() { return Math.abs(this.cible - this.x) < 2 && Math.abs(this.v) < 12; }
  /** Le mur a bougé sous ses pieds (on fait glisser la boutique) : il fait les pas qu'il faut. */
  deplacer(dx: number) { this.x += dx; this.cible += dx; this.phase += Math.abs(dx) / (this.m.foulee * ECHELLE); if (Math.abs(dx) > 0.6) { this.sens = Math.sign(dx); } }
  pas(dt: number) {
    const e = this.cible - this.x, veut = borne(e * 4.2, -this.vmax, this.vmax); this.v = vers(this.v, Math.abs(e) < 1.5 ? 0 : veut, dt, 7); const dx = this.v * dt; this.x += dx; this.phase += Math.abs(dx) / (this.m.foulee * ECHELLE);
    if (Math.abs(this.v) > 24) this.sens = Math.sign(this.v); else if (this.montre && Math.abs(this.montre[0] - this.x) > 60) this.sens = Math.sign(this.montre[0] - this.x);
    this.tour = borne(this.tour + Math.sign(this.sens - this.tour) * Math.min(Math.abs(this.sens - this.tour), dt * 8), -1, 1); 
    if (Math.abs(this.v) < 70) { const d = this.m.debout / this.m.n, e = d - this.phase; this.phase += (e - Math.round(e * 2) / 2) * (1 - Math.exp(-dt * 7)); }                    // on finit le pas, les pieds se rejoignent
    this.vb += (-this.b * 40 - this.vb * 3 - (this.v - 0) * 0.012 * Math.sin(this.phase * 12.566)) * dt; this.b = borne(this.b + this.vb * dt, -0.4, 0.4);
    const but = this.montre, T = this.m.taille * ECHELLE; this.tend = vers(this.tend, but ? 1 : 0, dt, 6); if (but) this.bout = [vers(this.bout[0], (but[0] - this.x) * this.tour, dt, 9), vers(this.bout[1], but[1], dt, 9)]; else this.bout = [vers(this.bout[0], 24, dt, 5), vers(this.bout[1], SOL - T * 0.46, dt, 5)];
  }
  dessiner(x: Pinceau) {
    const { m } = this, q = ((this.phase % 1) + 1) % 1 * m.n, i = Math.floor(q) % m.n, T = m.taille * ECHELLE, tour = Math.abs(this.tour) < 0.06 ? 0.06 * Math.sign(this.tour || 1) : this.tour;
    x.save(); x.translate(this.x, SOL); x.save(); x.scale(tour * ECHELLE, -ECHELLE);
    x.fill(m.f[i], 'evenodd'); x.restore(); x.scale(tour, 1);
    if (this.g && (this.tend > 0.03 || this.sac > 0)) {
      const ep: P = [6, -T * 0.8], but: P = [this.bout[0], this.bout[1] - SOL], bas: P = this.sac > 0 ? [mel(34, 104, this.sac), -T * 0.44] : [34, -T * 0.45], h: P = [mel(bas[0], but[0], lisse(this.tend)), mel(bas[1], but[1], lisse(this.tend))], b = main(this.g); const bout = bras(x, b, ep, h, 138, h[1] < ep[1] + 40 ? 1 : 1, 0.94, true);
      if (this.sac > 0) sachet(x, this.tend < 0.4 ? bout : [-58, -T * 0.44], this.b, this.sac);
    }
    x.restore();
  }
}
/** Le sac en papier de la boutique. Le signe II est découpé : la lumière du mur passe au travers, même devant la personne. */
function sachet(x: Pinceau, [a, b]: P, angle: number, k: number) {
  x.save(); x.translate(a, b); x.rotate(angle); x.scale(k, k); x.beginPath(); x.arc(0, 32, 26, Math.PI, 0); x.lineWidth = 7; x.strokeStyle = x.fillStyle; x.stroke();
  x.beginPath(); x.moveTo(-62, 30); x.lineTo(62, 30); x.lineTo(66, 196); x.lineTo(-66, 196); x.closePath(); x.fill(); x.globalCompositeOperation = 'destination-out'; x.beginPath();
  for (const c of [-34, 6]) { x.moveTo(c, 70); x.lineTo(c + 6, 113); x.lineTo(c, 156); x.lineTo(c + 28, 156); x.lineTo(c + 22, 113); x.lineTo(c + 28, 70); x.closePath(); }
  x.fill(); x.restore();
}
