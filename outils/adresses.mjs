/** En ligne, le site est dans un dossier. À la fin de la construction : on ajoute le dossier là où Vite l'aurait oublié dans le CSS, puis on vérifie que chaque lien, image et police existe. S'il en manque, la construction échoue et rien n'est publié.
    Attention aux majuscules des noms de fichiers : le Mac les ignore, le serveur non. */
import { readdir, readFile, stat, writeFile } from 'node:fs/promises'; import { join } from 'node:path'; import { fileURLToPath } from 'node:url';
const la = p => stat(p).then(s => s.isFile(), () => false);
export const adresses = (base = '') => ({ name: 'adresses', hooks: { 'astro:build:done': async ({ dir, logger }) => {
  const R = fileURLToPath(dir), casses = new Set(); let n = 0;
  for (const f of (await readdir(R, { recursive: true })).filter(f => /\.(html|css)$/.test(f))) {
    let t = await readFile(join(R, f), 'utf8');
    if (base && f.endsWith('.css')) { const u = t.replace(/url\((["']?)\/(?!\/)([^)]*)\)/g, (m, g, p) => (`/${p}`.startsWith(base + '/') ? m : `url(${g}${base}/${p})`)); if (u !== t) { t = u; await writeFile(join(R, f), t); logger.info('dossier ajouté dans ' + f); } }
    for (const [, a, b] of t.matchAll(/(?:\s(?:href|src|poster|data-img)="(\/(?!\/)[^"#?]*))|url\(["']?(\/(?!\/)[^)"'#?]*)/g)) { const u = a ?? b; n++; const p = !base ? u : u.startsWith(base + '/') ? u.slice(base.length) : null; if (p === null || !(await la(join(R, p)) || await la(join(R, p, 'index.html')))) casses.add(`${u} (${f})`); }
  }
  if (casses.size) throw new Error('Adresses cassées :\n' + [...casses].join('\n')); logger.info(`${n} adresses vérifiées`);
} } });
