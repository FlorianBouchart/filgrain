/** Les pièces, telles que la page les donne aux scripts (balise #catalogue). La source est content/catalogue.json. */
export type Monde = 'fil' | 'grain';
export interface Piece { id: string; monde: Monde; nom: string; quoi: string; accroche: string; texte: string; mesures: string | null; prix_ttc: number | null; image: { largeur: number; hauteur: number }; photo: { alt: string } | null }
let cache: Piece[] | null = null;
export const catalogue = (): Piece[] => (cache ??= JSON.parse(document.getElementById('catalogue')!.textContent!) as Piece[]);
export const piece = (id: string) => catalogue().find(p => p.id === id);
/** Un prix absent se dit, il ne s'invente pas. */
export const prix = (p: Pick<Piece, 'prix_ttc'>) => (p.prix_ttc === null ? 'Prix à venir' : p.prix_ttc.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' }));
