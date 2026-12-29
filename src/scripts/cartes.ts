/** Les cartes : quelqu'un arrive et porte la pièce. Avec la souris, la personne s'efface, la pièce sort de son cadre et répond à la main. */
import { calme } from './mouvement';
import { Portee, lirePoses } from './portee';
import { preparerPiece } from './emporter';
import { eteindre, ranimer, reposer } from './vivant';

export function monterCartes(zone: HTMLElement): () => void {
  if (calme()) return () => {};
  const cartes = [...zone.querySelectorAll<HTMLElement>('.carte')].map(el => ({ el, photo: new Portee(el.querySelector<HTMLElement>('[data-photo]')!), piece: el.querySelector<HTMLElement>('.vive__piece')!, vue: false, dessus: false }));
  const abort = new AbortController(), signal = abort.signal, minuteurs = new Set<number>(); let rang = 0;
  for (const c of cartes) c.photo.vider();
  const oeil = new IntersectionObserver(es => { for (const e of es) { const c = cartes.find(x => x.el === e.target)!; if (!e.isIntersecting || c.vue) continue; c.vue = true; oeil.unobserve(c.el); const t = window.setTimeout(() => { minuteurs.delete(t); rang = Math.max(0, rang - 1); void c.photo.aller(0); }, 90 + rang++ * 130); minuteurs.add(t); } }, { threshold: 0.45 });
  void lirePoses().catch(() => {}).then(() => { if (!signal.aborted) cartes.forEach(c => oeil.observe(c.el)); });
  if (matchMedia('(hover: hover) and (pointer: fine)').matches) for (const c of cartes) {
    let t = 0; const zoom = Number(c.piece.closest<HTMLElement>('.vive')!.style.getPropertyValue('--zoom')) || 1;
    const dedans = () => { if (c.dessus) return; c.dessus = true; clearTimeout(t); preparerPiece(c.piece); void ranimer(c.piece, { zoom }).then(() => { if (c.dessus && c.piece.classList.contains('en-vie')) c.el.classList.add('pres', 'sortie'); }); };
    const dehors = () => { if (!c.dessus) return; c.dessus = false; c.el.classList.remove('pres'); reposer(c.piece); t = window.setTimeout(() => { if (!c.dessus) c.el.classList.remove('sortie'); }, 520); };
    c.el.addEventListener('pointerenter', dedans, { signal }); c.el.addEventListener('pointerleave', () => { if (!c.el.querySelector(':focus-visible')) dehors(); }, { signal });
    c.el.addEventListener('focusin', e => { if ((e.target as HTMLElement).matches(':focus-visible')) dedans(); }, { signal }); c.el.addEventListener('focusout', () => { if (!c.el.matches(':hover')) dehors(); }, { signal }); signal.addEventListener('abort', () => clearTimeout(t));
  }
  return () => { abort.abort(); oeil.disconnect(); minuteurs.forEach(clearTimeout); cartes.forEach(c => { eteindre(c.piece); c.el.classList.remove('pres', 'sortie'); c.photo.ranger(); }); };
}
