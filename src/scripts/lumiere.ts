/** Les deux forces qui bougent les ombres toutes seules : la vitesse du défilement, et la souris. Elles ne touchent que des nombres, sur le plus petit bloc possible. */
import { gsap, defilement } from './mouvement';
type Ranger = () => void;

/* L'élan : on défile vite, les pièces se décollent du mur et leurs ombres s'éloignent ; on s'arrête, tout se repose. Le signe pause, en acte.
      La variable est posée sur le plus petit bloc possible : le navigateur ne recalcule que ses pièces, et seulement si on les voit. */
export function elan(bloc: HTMLElement): Ranger {
  const s = { e: 0 }; let visible = false;
  const ecrire = () => { if (visible) bloc.style.setProperty('--elan', s.e.toFixed(3)); };
  const oeil = new IntersectionObserver(e => { visible = e[0].isIntersecting; ecrire(); }); oeil.observe(bloc);
  const vers = gsap.quickTo(s, 'e', { duration: 0.55, ease: 'power3.out', onUpdate: ecrire });
  const lacher = defilement.suivre(v => vers(Math.min(1, Math.abs(v) / 55)));
  return () => { lacher(); oeil.disconnect(); bloc.style.removeProperty('--elan'); };
}

/* La lampe suit la souris, d'un rien. Elle reste en haut à gauche : l'ombre s'allonge ou se serre, elle ne change jamais de côté. */
export function lampe(bloc: HTMLElement): Ranger {
  if (!matchMedia('(hover: hover) and (pointer: fine)').matches) return () => {};
  const s = { x: 1, y: 1 }, ecrire = () => { bloc.style.setProperty('--sx', s.x.toFixed(3)); bloc.style.setProperty('--sy', s.y.toFixed(3)); };
  const x = gsap.quickTo(s, 'x', { duration: 0.7, ease: 'power3.out', onUpdate: ecrire }), y = gsap.quickTo(s, 'y', { duration: 0.7, ease: 'power3.out' });
  const bouger = (e: PointerEvent) => { if (e.pointerType !== 'mouse') return; x(1.4 - 0.8 * e.clientX / innerWidth); y(1.4 - 0.8 * e.clientY / innerHeight); };
  bloc.addEventListener('pointermove', bouger, { passive: true });
  return () => { bloc.removeEventListener('pointermove', bouger); bloc.style.removeProperty('--sx'); bloc.style.removeProperty('--sy'); };
}
