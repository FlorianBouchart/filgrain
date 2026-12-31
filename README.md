# Le site de Filgrain (prototype)

```bash
npm install
npm run dev
```

Puis ouvrir http://localhost:4321.

- `src/content/catalogue.json` : les pièces, leurs textes et leurs mesures. `cales.json` : la place de chaque pièce dans sa photo (celle du Double est réglée à la main : `outils/caler.mjs` l'écraserait).
- `src/pages/` : l'accueil, `fil/`, `grain/`, La maison, l'aide, les pages légales.
- `src/components/` : `Scene` (la boutique), `Fiche` (page produit), `Carte`, `Photo`, `Menu`, `Tasses`, `Signe` et `Nom` (le logo).
- `src/scripts/` : `navigation.ts` (entre les pages), `scene.ts` (la boutique : cloison, lumière, barre du bas), `plan.ts` (où est chaque pièce, ce qu'on cadre), `gens.ts` (les ombres articulées et ceux qui marchent), `semaine.ts` (« Une semaine, un sac »), `etoffe.ts`, `comptoir.ts`, `lait.ts` et `vivant.ts` (les pièces qui vivent), `passages.ts` (les transitions), `grain.ts` (le café), `portee.ts` (la personne et la pièce), `emporter.ts` (la pièce qui reste), `fiche.ts`, `vues.ts`, `cartes.ts`, `panier.ts`.
- `src/styles/` : `filgrain.css` (la base), `scene.css` (la boutique et le café), `boutique.css` (cartes, fiches, menu), `mondes.css` (la maison, les survols).
- `outils/images.mjs` : recadre les images du dossier de marque. `outils/scene.py` sépare « La Boutique » en décor, lumière et pièces ; `outils/gens.py` découpe les personnages (Python, numpy et Pillow).

`npm test` lance 37 contrôles avec le Chrome installé. `npm run test:partout` ajoute les moteurs de Safari et de Firefox, à télécharger d'abord (`npx playwright install`).

Le formulaire n'envoie rien et rien ne se vend : c'est un prototype.

En ligne : https://florianbouchart.github.io/filgrain/. Chaque envoi sur `main` construit et publie le site (`.github/workflows/pages.yml`). Il est alors dans le dossier `/filgrain` : dans les pages, écrire les liens depuis la racine, `src/middleware.ts` ajoute le dossier ; dans les scripts, passer par `src/scripts/adresse.ts`. Pour tester cette version : `BASE=/filgrain`.

Les moteurs de recherche sont priés de ne pas le montrer (`noindex` dans `src/layouts/Mur.astro`) : à retirer le jour de l'ouverture.
