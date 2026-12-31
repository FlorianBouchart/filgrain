/**
 * Un fil tendu, avec une vraie physique de corde : chaque point tire sur ses deux voisins.
 * On le pince, il se tend en triangle ; on le lâche, l'onde part vers les deux bouts, revient, et s'éteint.
 */
const T = 21000, RAPPEL = 34, FROTTEMENT = 2.6, PAS = 1 / 240;

export class Corde {
  readonly d: Float32Array; private readonly v: Float32Array; private reste = 0; /** point tenu par la souris, ou -1 */ tenu = -1; private ou = 0;
  constructor(readonly n = 34) { this.d = new Float32Array(n + 1); this.v = new Float32Array(n + 1); }
  /** Avance de dt secondes. Rend faux quand le fil ne bouge plus. */
  pas(dt: number): boolean {
    const { d, v, n } = this; this.reste = Math.min(this.reste + dt, 0.05);
    while (this.reste >= PAS) {
      this.reste -= PAS;
      for (let i = 1; i < n; i++) v[i] += (T * (d[i - 1] + d[i + 1] - 2 * d[i]) - RAPPEL * d[i] - FROTTEMENT * v[i]) * PAS;
      for (let i = 1; i < n; i++) d[i] += v[i] * PAS;
      if (this.tenu >= 0) this.tendre();
    }
    let e = 0; for (let i = 1; i < n; i++) e = Math.max(e, Math.abs(d[i]), Math.abs(v[i]) * 0.02);
    if (e < 0.06 && this.tenu < 0) { d.fill(0); v.fill(0); return false; } return true;
  }
  private tendre() { const { d, v, n, tenu, ou } = this; for (let i = 1; i < n; i++) { d[i] = ou * (i < tenu ? i / tenu : (n - i) / (n - tenu)); v[i] = 0; } }
  /** a : place le long du fil, de 0 à 1. ecart : de combien on l'écarte. */
  pincer(a: number, ecart: number) { this.tenu = Math.max(2, Math.min(this.n - 2, Math.round(a * this.n))); this.ou = ecart; this.tendre(); }
  lacher() { this.tenu = -1; }
  /** Le fil avance d'un coup : ses bouts suivent, son milieu reste en arrière. */
  trainer(delta: number, prise = 0.5) { const { d, n } = this; for (let i = 1; i < n; i++) d[i] -= delta * prise * Math.sin((Math.PI * i) / n); }
  choc(a: number, force: number, large = 0.1) { const { v, n } = this; for (let i = 1; i < n; i++) v[i] += force * Math.exp(-(((i / n - a) / large) ** 2)); }
}
