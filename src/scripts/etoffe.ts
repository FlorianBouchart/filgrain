/**
 * La matière. Chaque accessoire est posé sur un filet de points, dessiné en WebGL avec sa photo.
 * Le tissu est simulé (fils qui résistent, points d'accroche, vent, main) ; le cuir se balance ; le parapluie se rouvre.
 * L'ombre est le même filet, projeté sur le mur : plus un pli s'éloigne du mur, plus son ombre s'éloigne de lui.
 */
type Trois = [number, number, number];
interface Tissu { epingle: (u: number, v: number) => boolean; rappel: number; vent: number; onde: number; rythme: number; sens: [number, number] }
interface Rigide { a: number; va: number; g: number; tg: number; o: number; vo: number; w: number; f: number }
interface Matiere { nx: number; marge: number; tissu?: Tissu; rigide?: { w: number; f: number; prise: number; entree: (s: Rigide) => void; poser: (s: Rigide, u: number, v: number, h: number) => Trois }; eclat?: boolean; /** la photo contient déjà une ombre : la nôtre reste derrière */ ombre?: number }

const tourner = (x: number, y: number, cx: number, cy: number, a: number): [number, number] => { const c = Math.cos(a), s = Math.sin(a), dx = x - cx, dy = y - cy; return [cx + dx * c - dy * s, cy + dx * s + dy * c]; };
const MATIERES: Record<string, Matiere> = {
  carre: { nx: 20, marge: 0.24, tissu: { epingle: (u, v) => v < 0.09 && (u < 0.09 || u > 0.91), rappel: 26, vent: 5.2, onde: 7, rythme: 5.4, sens: [0.15, 1] } },
  foulard: { nx: 22, marge: 0.26, tissu: { epingle: (u, v) => u < 0.2 && v > 0.42 && v < 0.66, rappel: 30, vent: 8.5, onde: 9, rythme: 8.4, sens: [1, 0.1] } },
  echarpe: { nx: 12, marge: 0.4, tissu: { epingle: (_u, v) => v < 0.13, rappel: 15, vent: 5, onde: 5, rythme: 4.2, sens: [0.2, 1] } },
  gants: { nx: 12, marge: 0.4, ombre: 0.5, rigide: { w: 9, f: 2.6, prise: 1.9, entree: s => { s.va += 4.2; }, poser: (s, u, v, h) => { const k = Math.max(0, (v - 0.26) / 0.74); const [x, y] = tourner(u, v * h, 0.5, 0.28 * h, s.a * k ** 1.25 * 1.15); return [x, y, 0.05 * k * Math.abs(s.a) * 2]; } } },
  double: { nx: 8, marge: 0.44, ombre: 0.25, rigide: { w: 5.2, f: 1.5, prise: 0.85, entree: s => { s.va += 1.0; s.vo -= 1.6; }, poser: (s, u, v, h) => { const [x, y] = tourner(u, v * h, 0.42, 0.03 * h, s.a); return [x + (x - 0.42) * s.g * 0.05, y - 0.03, 0.05 + (u - 0.42) * s.g * 0.34]; } } },
  plisse: { nx: 14, marge: 0.62, rigide: { w: 5.8, f: 1.5, prise: 0.95, entree: s => { s.va += 0.9; s.vo += 3.4; }, poser: (s, u, v, h) => { const b = Math.max(0, (v - 0.42) / 0.58), e = (s.o - 1) * 0.42 * b, [x, y] = tourner(0.5 + (u - 0.5) * (1 + e), v * h - 0.02 - Math.abs(e) * 0.05, 0.6, 0.02 * h, s.a); return [x, y, 0.04 + (u - 0.6) * s.g * 0.3 + Math.sin(u * 44) * 0.012 * e * 8]; } } },
  parapluie: { nx: 34, marge: 0.24, rigide: { w: 7.2, f: 1.7, prise: 2.4, entree: s => { s.o = 0.16; s.vo = 0; s.a -= 0.9; }, poser: (s, u, v, h) => { const cx = 0.532, cy = 0.452 * h, dx = u - cx, dy = v * h - cy, r = Math.hypot(dx, dy), t = Math.atan2(dy, dx), o = s.o, creux = 0.55 + 0.45 * Math.abs(Math.cos(4 * (t - 0.4))), k = o + (1 - o) * 0.22 * creux; const f = r * (o < 1 ? k * (1 - (1 - o) * 0.35 * (1 - creux)) : 1 + (o - 1) * 0.5); return [cx + Math.cos(t + s.a) * f, cy + Math.sin(t + s.a) * f, 0.03 + (1 - o) * 0.05]; } } },
  lunettes: { nx: 14, marge: 0.24, eclat: true, rigide: { w: 8, f: 3, prise: 0.5, entree: s => { s.vo += 2; }, poser: (s, u, v, h) => { const [x, y] = tourner(u, v * h, 0.5, 0.5 * h, s.a * 0.4), z = (u - 0.5) * s.g * 0.7; return [0.5 + (x - 0.5) * (1 - Math.abs(s.g) * 0.1), y - 0.02, 0.06 + z]; } } }
};
export const aMatiere = (id: string) => id in MATIERES;

const SOMMET = `#version 300 es
in vec3 p; in vec2 uv; in float s; uniform vec4 cadre; uniform vec3 ombre; uniform float mi; out vec2 t; out float l;
void main(){ vec2 q = vec2(mi + (p.x - mi) * (1. + p.z * .5), p.y + p.z * .12); q += ombre.xy * (1. + max(0., p.z) * ombre.z) * step(.0001, ombre.z); t = uv; l = s; gl_Position = vec4((q.x + cadre.x) * cadre.z * 2. - 1., 1. - (q.y + cadre.y) * cadre.w * 2., 0., 1.); }`;
const COULEUR = `#version 300 es
precision mediump float; in vec2 t; in float l; uniform sampler2D img; uniform vec4 plat; uniform float eclat; out vec4 c;
void main(){ vec4 k = texture(img, t); if (plat.a > .5) { c = vec4(plat.rgb, 1.) * k.a; return; }
  vec3 r = k.rgb * min(l, 1.) + k.a * vec3(.937, .914, .867) * max(0., l - 1.) * .55;
  if (eclat > -1.) { float g = max(r.r, max(r.g, r.b)), m = min(r.r, min(r.g, r.b)), verre = step(g, .5) * step(.95, k.a) * step(min(length((t - vec2(.248, .5)) / vec2(.118, .27)), length((t - vec2(.742, .5)) / vec2(.118, .27))), 1.), d = t.x + t.y * .16 - eclat; float b = step(abs(d), .035) + step(abs(d - .075), .012); r = mix(r, vec3(.937, .914, .867), verre * min(1., b) * .92); }
  c = vec4(r, k.a); }`;
const images = new Map<string, Promise<HTMLImageElement>>();
const lire = (u: string) => { let p = images.get(u); if (!p) { const i = new Image(); i.src = u; p = i.decode().then(() => i); p.catch(() => images.delete(u)); images.set(u, p); } return p; };

export class Etoffe {
  readonly c: HTMLCanvasElement; readonly ok: boolean; private gl: WebGL2RenderingContext | null; private prog!: WebGLProgram; private lieux!: Record<string, WebGLUniformLocation | null>;
  private textures = new Map<string, WebGLTexture>(); private tampon!: WebGLBuffer; private indices!: WebGLBuffer; private nI = 0;
  private m: Matiere = MATIERES.carre; private h = 1; private nx = 1; private ny = 1; private P = new Float32Array(0); private Q = new Float32Array(0); private R = new Float32Array(0); private S = new Float32Array(0); private libre = new Float32Array(0); private loin = new Float32Array(0); private D = new Float32Array(0); private L: number[] = [];
  private r: Rigide = { a: 0, va: 0, g: 0, tg: 0, o: 1, vo: 0, w: 5, f: 1.5 }; private lent = 0; private t = 0; private eclat = -1; private tex: WebGLTexture | null = null; private pris: { x: number; y: number; ox: number; oy: number } | null = null;
  /** 0 : à plat, comme sur la photo. 1 : vent plein. */ souffle = 0; /** 1 : libre. 0 : tout revient à sa place. */ vie = 1; /** la couleur de l'ombre */ encre: Trois = [0.106, 0.31, 0.714]; id = '';
  constructor(c = document.createElement('canvas')) {
    this.c = c; c.setAttribute('aria-hidden', 'true'); this.gl = c.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: true }); const gl = this.gl; this.ok = false; if (!gl) return;
    const faire = (type: number, src: string) => { const s = gl.createShader(type)!; gl.shaderSource(s, src); gl.compileShader(s); return s; };
    const p = this.prog = gl.createProgram()!; gl.attachShader(p, faire(gl.VERTEX_SHADER, SOMMET)); gl.attachShader(p, faire(gl.FRAGMENT_SHADER, COULEUR)); ['p', 'uv', 's'].forEach((a, i) => gl.bindAttribLocation(p, i, a)); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) return;
    this.lieux = Object.fromEntries(['cadre', 'ombre', 'plat', 'eclat', 'mi'].map(n => [n, gl.getUniformLocation(p, n)])); this.tampon = gl.createBuffer()!; this.indices = gl.createBuffer()!; gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); this.ok = true;
  }
  get marge() { return this.m.marge; } get haut() { return this.h; }
  /** Prend une pièce : sa photo, sa matière. Rend faux si ce n'est plus la peine. */
  async prendre(id: string, url: string, encore: () => boolean = () => true): Promise<boolean> {
    if (!this.ok || !this.gl) return false; const img = await lire(url).catch(() => null); if (!img || !encore()) return false; const gl = this.gl; let x = this.textures.get(id);
    if (!x) { x = gl.createTexture()!; gl.bindTexture(gl.TEXTURE_2D, x); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); this.textures.set(id, x); }
    this.tex = x; this.id = id; this.m = MATIERES[id]; this.h = img.naturalHeight / img.naturalWidth; this.filet(); return true;
  }
  private filet() {
    const { m, h } = this, nx = this.nx = m.nx, ny = this.ny = Math.max(6, Math.min(34, Math.round(m.nx * h))), N = (nx + 1) * (ny + 1); this.P = new Float32Array(N * 3); this.R = new Float32Array(N * 3); this.S = new Float32Array(N).fill(1); this.libre = new Float32Array(N); this.loin = new Float32Array(N); this.D = new Float32Array(N * 6);
    const pins: [number, number][] = [];
    for (let j = 0, i = 0; j <= ny; j++) for (let k = 0; k <= nx; k++, i++) { const u = k / nx, v = j / ny; this.R[i * 3] = u; this.R[i * 3 + 1] = v * h; const e = m.tissu?.epingle(u, v) ?? false; this.libre[i] = e ? 0 : 1; if (e) pins.push([u, v * h]); }
    for (let i = 0; i < N; i++) { let d = 9; for (const [x, y] of pins) d = Math.min(d, Math.hypot(this.R[i * 3] - x, this.R[i * 3 + 1] - y)); this.loin[i] = pins.length ? d : 0; }
    this.P.set(this.R); this.Q = this.P.slice(); this.L = []; const lier = (a: number, b: number) => { const dx = this.R[a * 3] - this.R[b * 3], dy = this.R[a * 3 + 1] - this.R[b * 3 + 1]; this.L.push(a, b, Math.hypot(dx, dy)); };
    const id: number[] = []; for (let j = 0; j <= ny; j++) for (let k = 0; k <= nx; k++) { const i = j * (nx + 1) + k; if (k < nx) lier(i, i + 1); if (j < ny) lier(i, i + nx + 1); if (k < nx && j < ny) { lier(i, i + nx + 2); lier(i + 1, i + nx + 1); id.push(i, i + 1, i + nx + 1, i + 1, i + nx + 2, i + nx + 1); } }
    const gl = this.gl!; gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.indices); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(id), gl.STATIC_DRAW); this.nI = id.length;
    this.r = { a: 0, va: 0, g: 0, tg: 0, o: 1, vo: 0, w: m.rigide?.w ?? 5, f: m.rigide?.f ?? 1.5 }; this.lent = 0; this.t = 0; this.eclat = -1; this.vie = 1; this.pris = null; this.poser();
  }
  /** La souris arrive : une bourrasque, une poussée, un éclat. */
  entrer() { this.m.rigide?.entree(this.r); if (this.m.eclat) this.eclat = -0.15; }
  /** La main passe, en unités de largeur de la pièce. */
  private reste = 0.06;
  main(x: number, y: number, dx: number, dy: number) {
    const v = Math.hypot(dx, dy), l = Math.min(v, this.reste); this.reste -= l; if (v) { dx *= l / v; dy *= l / v; }   // un geste brusque ne déchire pas la soie : la main a une force bornée par image
    const s = Math.min(0.12, Math.hypot(dx, dy)), k = s / (Math.hypot(dx, dy) || 1); dx *= k; dy *= k;
    if (this.m.rigide) { this.r.va = Math.max(-2.6, Math.min(2.6, this.r.va + dx * this.m.rigide.prise * 5)); this.r.tg = Math.max(-1, Math.min(1, (x - 0.5) * 1.7)); if (this.m.eclat) this.eclat = x - 0.05 + dx; return; }
    if (this.pris) { this.pris.x = x; this.pris.y = y; return; }
    const r = 0.42, { P, libre } = this; for (let i = 0, n = libre.length; i < n; i++) { const d = Math.hypot(P[i * 3] - x, P[i * 3 + 1] - y); if (d > r || !libre[i]) continue; const u = 1 - d / r, f = u * u * (3 - 2 * u); P[i * 3] += dx * f * 0.16; P[i * 3 + 1] += dy * f * 0.16; P[i * 3 + 2] += s * f * 0.34; }
  }
  saisir(x: number, y: number) { if (this.m.tissu) this.pris = { x, y, ox: x, oy: y }; } lacher() { this.pris = null; }
  get tenue() { return this.pris !== null; }
  pas(dt: number) { this.reste = 0.06;
    this.t += dt; const { r, m } = this;
    if (m.rigide) {
      r.va += (-r.w * r.w * r.a - r.f * r.va + Math.sin(this.t * 2.1) * 0.5 * this.souffle) * dt; r.a += r.va * dt; if (Math.abs(r.a) > 0.32) { r.a = Math.sign(r.a) * 0.32; r.va *= -0.3; } r.vo += (-150 * (r.o - 1) - 9 * r.vo) * dt; r.o = Math.max(0.1, r.o + r.vo * dt); r.g += (r.tg * this.vie - r.g) * Math.min(1, dt * 6); this.lent += (r.a - this.lent) * Math.min(1, dt * 9);
      if (this.vie < 1) { const k = Math.exp(-dt * 9); r.a *= k; r.va *= k; r.o = 1 + (r.o - 1) * k; } if (this.eclat > -0.9) { this.eclat += dt * 1.1; if (this.eclat > 1.4) this.eclat = -1; } this.poser(); return;
    }
    const T = m.tissu!, { P, Q, R, libre, loin, L } = this, n = libre.length, N = 2, h = Math.min(dt, 0.034) / N, h2 = h * h, amorti = Math.exp(-h * 2.4);
    for (let s = 0; s < N; s++) {
      for (let i = 0; i < n; i++) {
        const a = i * 3; if (!libre[i]) continue; const d = loin[i], w = this.souffle * T.vent * Math.min(1, d * 1.5) * Math.sin(this.t * T.rythme - d * T.onde + R[a] * 2.3 * T.sens[1]), w2 = this.souffle * T.vent * 0.4 * d * Math.sin(this.t * T.rythme * 0.53 - d * T.onde * 0.6), k = T.rappel * (this.vie < 1 ? 4 : 1);
        const ax = (R[a] - P[a]) * k + w2 * T.sens[1], ay = (R[a + 1] - P[a + 1]) * k + w2 * T.sens[0], az = (0.012 - P[a + 2]) * k * 0.8 + w;
        for (let j = 0; j < 3; j++) { const p = P[a + j]; P[a + j] = p + (p - Q[a + j]) * amorti * (this.vie < 1 ? 0.96 : 1) + (j === 0 ? ax : j === 1 ? ay : az) * h2; Q[a + j] = p; }
        if (P[a + 2] < 0) P[a + 2] = 0; else if (P[a + 2] > 0.2) P[a + 2] = 0.2;                                   // le mur est derrière
      }
      if (this.pris) { const g = this.pris; for (let i = 0; i < n; i++) { const d = Math.hypot(R[i * 3] - g.ox, R[i * 3 + 1] - g.oy); if (d > 0.2 || !libre[i]) continue; const f = (1 - d / 0.2) ** 0.7 * 0.55; P[i * 3] += (R[i * 3] + g.x - g.ox - P[i * 3]) * f; P[i * 3 + 1] += (R[i * 3 + 1] + g.y - g.oy - P[i * 3 + 1]) * f; P[i * 3 + 2] += (0.14 - P[i * 3 + 2]) * f; } }
      for (let q = 0; q < 3; q++) for (let l = 0; l < L.length; l += 3) {
        const a = L[l] * 3, b = L[l + 1] * 3, wa = libre[L[l]], wb = libre[L[l + 1]], som = wa + wb; if (!som) continue; const dx = P[b] - P[a], dy = P[b + 1] - P[a + 1], dz = P[b + 2] - P[a + 2], d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6, e = (d - L[l + 2]) / d / som * 0.8;
        P[a] += dx * e * wa; P[a + 1] += dy * e * wa; P[a + 2] += dz * e * wa; P[b] -= dx * e * wb; P[b + 1] -= dy * e * wb; P[b + 2] -= dz * e * wb;
      }
      this.assouplir();
    }
    this.eclairer();
  }
  /** La raideur au pli : chaque point suit un peu ses voisins, et personne ne part trop loin. Sans elle, la soie se froisse comme du papier. */
  private assouplir() {
    const { P, Q, R, libre, loin, nx, ny } = this, w = nx + 1;
    for (let j = 0, i = 0; j <= ny; j++) for (let k = 0; k < w; k++, i++) {
      if (!libre[i]) continue; const a = i * 3, large = k > 0 && k < nx, haut = j > 0 && j < ny; if (!large && !haut) continue;
      for (let c = 0; c < 3; c++) { const e = a + c, d = P[e] - R[e]; let m = 0, n = 0; if (large) { m += P[e - 3] - R[e - 3] + P[e + 3] - R[e + 3]; n += 2; } if (haut) { m += P[e - w * 3] - R[e - w * 3] + P[e + w * 3] - R[e + w * 3]; n += 2; } const v = (m / n - d) * 0.32; P[e] += v; Q[e] += v; }
      if (this.pris) continue; const x = P[a] - R[a], y = P[a + 1] - R[a + 1], l = Math.hypot(x, y), max = Math.min(0.13, loin[i] * 0.4 + 0.004); if (l > max) { P[a] = R[a] + x / l * max; P[a + 1] = R[a + 1] + y / l * max; }
    }
  }
  private poser() { const g = this.m.rigide; if (g) { const n = this.libre.length, w = this.nx + 1; for (let i = 0; i < n; i++) { const [x, y, z] = g.poser(this.r, (i % w) / this.nx, Math.floor(i / w) / this.ny, this.h); this.P[i * 3] = x; this.P[i * 3 + 1] = y; this.P[i * 3 + 2] = z; } } this.eclairer(); }
  /** La lampe est en haut à gauche : chaque pli prend plus ou moins de lumière. */
  private eclairer() {
    const { P, S, nx, ny } = this, w = nx + 1, C = 0.66;
    for (let j = 0, i = 0; j <= ny; j++) for (let k = 0; k < w; k++, i++) {
      const a = (k > 0 ? i - 1 : i) * 3, b = (k < nx ? i + 1 : i) * 3, c = (j > 0 ? i - w : i) * 3, d = (j < ny ? i + w : i) * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[d] - P[c], vy = P[d + 1] - P[c + 1], vz = P[d + 2] - P[c + 2];
      const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, l = Math.sqrt(x * x + y * y + z * z) || 1; S[i] = Math.max(0.42, Math.min(1.5, 1 + ((-0.52 * x - 0.54 * y + C * Math.abs(z)) / l - C) * 1.05));
    }
  }
  /** px : largeur de la pièce à l'écran, en pixels. */
  dessiner(px: number, zoom = 1) {
    const gl = this.gl; if (!gl || !this.tex || gl.isContextLost()) return; const g = this.m.marge, dpr = Math.min(devicePixelRatio || 1, 2) * zoom, W = Math.min(2200, Math.round(px * (1 + 2 * g) * dpr)), H = Math.round(W * (this.h + 2 * g) / (1 + 2 * g)); if (this.c.width !== W || this.c.height !== H) { this.c.width = W; this.c.height = H; }
    const { P, S, D, nx, ny } = this, n = S.length, w = nx + 1; for (let i = 0; i < n; i++) { D[i * 6] = P[i * 3]; D[i * 6 + 1] = P[i * 3 + 1]; D[i * 6 + 2] = P[i * 3 + 2]; D[i * 6 + 3] = (i % w) / nx; D[i * 6 + 4] = Math.floor(i / w) / ny; D[i * 6 + 5] = S[i]; }
    gl.viewport(0, 0, W, H); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.useProgram(this.prog); gl.bindTexture(gl.TEXTURE_2D, this.tex); gl.bindBuffer(gl.ARRAY_BUFFER, this.tampon); gl.bufferData(gl.ARRAY_BUFFER, D, gl.DYNAMIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.indices);
    [[3, 0], [2, 12], [1, 20]].forEach(([t, o], i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, t, gl.FLOAT, false, 24, o); });
    const u = this.lieux, tri = () => gl.drawElements(gl.TRIANGLES, this.nI, gl.UNSIGNED_SHORT, 0); gl.uniform4f(u.cadre, g, g, 1 / (1 + 2 * g), 1 / (this.h + 2 * g)); gl.uniform1f(u.mi, 0.5);
    const retard = Math.max(-0.05, Math.min(0.05, (this.r.a - this.lent) * 0.24)), pose = this.m.ombre ?? 1; gl.uniform3f(u.ombre, 0.05 * pose - retard, 0.034 * this.h * pose, 9); gl.uniform4f(u.plat, ...this.encre, 1); gl.uniform1f(u.eclat, -1); tri();
    gl.uniform3f(u.ombre, 0, 0, 0); gl.uniform4f(u.plat, 0, 0, 0, 0); gl.uniform1f(u.eclat, this.eclat); tri();
  }
  ranger() { this.c.remove(); this.gl?.getExtension('WEBGL_lose_context')?.loseContext(); this.gl = null; }
}
