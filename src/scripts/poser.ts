/** Poser : une chose descend vers le mur, son ombre se resserre, elle est là. C'est la seule façon d'apparaître. */
import { gsap, SplitText, calme, premierePage } from './mouvement';

/** Un titre, lettre par lettre. À la fin, SplitText remet le texte d'origine : rien ne reste dans la page. */
export function poserTitre(el: HTMLElement, { delai = 0, depuis = 7 } = {}): gsap.core.Tween | null {
  if (calme() || premierePage()) return null;
  const s = SplitText.create(el, { type: 'words,chars', charsClass: 'lettre', aria: 'auto' });
  return gsap.fromTo(s.chars, { '--h': depuis, autoAlpha: 0 },
    { '--h': 1, autoAlpha: 1, delay: delai, duration: 0.85, ease: 'power3.out', stagger: { each: 0.045 }, onComplete: () => s.revert(), onInterrupt: () => s.revert() });
}

/** Des blocs, l'un après l'autre. */
export function poserBlocs(els: Element[] | NodeListOf<Element>, { delai = 0, pas = 0.08 } = {}): gsap.core.Tween | null {
  if (calme() || premierePage()) return null;
  return gsap.fromTo(els, { x: -10, y: -14, autoAlpha: 0 }, { x: 0, y: 0, autoAlpha: 1, delay: delai, duration: 0.6, stagger: pas, clearProps: 'transform,opacity,visibility' });
}
