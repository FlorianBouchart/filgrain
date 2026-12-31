/** Le moteur des silhouettes n'exporte rien : il pose window.Ombre. */
interface Perso { id: string; n: number; foulee: number; f: Path2D[] }
declare global { interface Window { Ombre: { dossier: string; couleur: string; tirer(n: number, sauf?: string[]): string[]; charger(id: string): Promise<Perso>; preparer(): Promise<unknown>; passage(o: { sens: 1 | -1; changer: () => void | Promise<void> }): Promise<boolean> } } }
export {};
