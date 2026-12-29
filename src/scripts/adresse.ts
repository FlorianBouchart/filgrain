/** Où le site est posé. À la racine sur l'ordinateur ; dans /filgrain/ sur GitHub Pages (variable BASE au moment de construire).
    Dans les pages, on écrit toujours les liens depuis la racine : src/middleware.ts ajoute le dossier. Dans les scripts, on passe par ici. */
export const BASE = import.meta.env.BASE_URL.replace(/\/$/, '');
/** Un fichier : /img/carre.webp */
export const fichier = (p: string) => BASE + p;
/** Une page. En ligne, la barre finale évite un aller-retour au serveur. */
export const lien = (p: string) => (BASE ? `${BASE}${p.replace(/\/$/, '')}/` : p);
/** Le chemin d'une adresse, sans le dossier ni la barre finale : /fil/carre ; vide pour l'accueil. */
export const chemin = (u: URL) => { const c = u.pathname.replace(/\/$/, ''); return BASE && (c === BASE || c.startsWith(BASE + '/')) ? c.slice(BASE.length) : c; };
