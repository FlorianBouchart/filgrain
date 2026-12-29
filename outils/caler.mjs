// Où est la pièce détourée dans sa photo ? On cherche l'échelle et la place qui donnent le moins d'écart, pour que la pièce puisse sortir de la photo sans saut.
// node outils/caler.mjs → src/content/cales.json : { id: [x, y, largeur] } en pixels d'une photo de 1120 × 1400
import sharp from 'sharp'; import { readFileSync, writeFileSync } from 'node:fs';
const poses = JSON.parse(readFileSync('public/ombres/poses.json')), out = {};
const lire = async (f, w, h, a = 3) => (a === 4 ? sharp(f).resize(w, h, { fit: 'fill' }).ensureAlpha() : sharp(f).resize(w, h, { fit: 'fill' }).removeAlpha()).raw().toBuffer();
await Promise.all(Object.keys(poses).map(async id => {
  const f = `public/img/${id}.webp`, m = await sharp(f).metadata(), r = m.height / m.width, [bx0, by0, bx1, by1] = poses[id].boite; let best = [9e9, 0, 0, 0];
  for (const [z, etendue, pasL] of [[10, null, .03], [4, 16, .01], [2, 6, .004], [1, 2, .0015]]) {
    const W = 1120 / z, H = 1400 / z, P = await lire(`src/assets/photos/${id}-seul.jpg`, W, H), l0 = best[3] || (bx1 - bx0) * .8, [cx, cy] = [best[1], best[2]]; const ech = etendue ? [-3, -2, -1, 0, 1, 2, 3].map(k => l0 * (1 + k * pasL)) : Array.from({ length: 26 }, (_, k) => (bx1 - bx0) * (.62 + k * .02));
    best = [9e9, 0, 0, 0];
    for (const l of ech) {
      const w = Math.round(l / z), h = Math.round(l * r / z); if (w < 6 || h < 4) continue; const D = await lire(f, w, h, 4), pts = []; const saut = Math.max(1, Math.round(Math.sqrt(w * h / 1500)));
      for (let y = 0; y < h; y += saut) for (let x = 0; x < w; x += saut) { const i = (y * w + x) * 4; if (D[i + 3] > 240) pts.push([x, y, D[i], D[i + 1], D[i + 2]]); }
      const X0 = etendue ? Math.round(cx / z - etendue / z * 2) : Math.floor(bx0 / z) - 6, X1 = etendue ? Math.round(cx / z + etendue / z * 2) : Math.ceil(bx1 / z) - Math.round(w * .6), Y0 = etendue ? Math.round(cy / z - etendue / z * 2) : Math.floor(by0 / z) - 6, Y1 = etendue ? Math.round(cy / z + etendue / z * 2) : Math.ceil(by1 / z) - Math.round(h * .6);
      for (let y = Y0; y <= Y1; y++) for (let x = X0; x <= X1; x++) { let s = 0, n = 0; for (const [a, b, R, G, B] of pts) { const u = x + a, v = y + b; if (u < 0 || v < 0 || u >= W || v >= H) { s += 200; n++; continue; } const i = (v * W + u) * 3; s += Math.min(90, Math.abs(P[i] - R) + Math.abs(P[i + 1] - G) + Math.abs(P[i + 2] - B)); n++; if (n > 200 && s / n > best[0] * 1.6) break; } const e = s / n; if (e < best[0]) best = [e, x * z, y * z, w * z]; }
    }
  }
  out[id] = best.slice(1).map(Math.round); console.log(id, 'écart', best[0].toFixed(1), out[id], 'boîte', poses[id].boite.join());
}));
writeFileSync('src/content/cales.json', JSON.stringify(Object.fromEntries(Object.keys(poses).map(k => [k, out[k]]))) + '\n');
