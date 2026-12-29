/** Typographie française : pas de « ? » ni de « : » seul en début de ligne. On ne touche qu'au texte visible. */
import { defineMiddleware } from 'astro:middleware';
import { BASE, fichier, lien } from './scripts/adresse';
/* En ligne, le site est dans un dossier : on l'ajoute devant chaque lien, image et adresse complète. Sur l'ordinateur, rien ne change. */
const page = (p: string) => !/\.\w+$/.test(p);
const placer = (html: string, site?: URL) => { if (!BASE) return html; const deja = `(?!${BASE.slice(1)}(?:/|"|$))`;
  const s = html.replace(new RegExp(`(\\s(?:href|src|poster|data-img)=")/(?!/)${deja}([^"#?]*)`, 'g'), (_, a: string, p: string) => a + (page(p) ? lien('/' + p) : fichier('/' + p))).replace(new RegExp(`url\\(/(?!/)${deja}`, 'g'), `url(${BASE}/`);
  return site ? s.replace(new RegExp(`${site.origin}/${deja}`, 'g'), `${site.origin}${BASE}/`) : s; };
export const onRequest = defineMiddleware(async (ici, suite) => {
  const r = await suite(); if (!r.headers.get('content-type')?.includes('text/html')) return r;
  let brut = false; const t = (await r.text()).split(/(<[^>]*>)/).map(m => { if (m[0] === '<') { if (/^<(script|style|title)\b/i.test(m)) brut = true; if (/^<\/(script|style|title)/i.test(m)) brut = false; return m; } return brut ? m : m.replace(/ ([?!:;»€])/g, '\u00a0$1').replace(/ × /g, '\u00a0×\u00a0').replace(/« /g, '«\u00a0').replace(/(\d) (?=(cm|m|cl|pouces|jours|h)\b)/g, '$1\u00a0'); }).join('');
  return new Response(placer(t, ici.site), { status: r.status, headers: r.headers });
});
