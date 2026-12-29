/** Une fiche : la même des deux côtés. Seuls changent le mur, la couleur de l'ombre, et ce qui arrive sur la photo : quelqu'un, ou la lumière. */
import { gsap, aLArrivee, calme, premierePage, trajet } from './mouvement';
import { elan, lampe } from './lumiere';
import { Portee } from './portee';
import { poserBlocs, poserTitre } from './poser';
import { eteindre, ranimer } from './vivant';
import { monterGestes, monterVues } from './vues';

export function monterFiche(page: HTMLElement): () => void {
  const q = <T extends HTMLElement>(s: string) => page.querySelector<T>(s), rangements: (() => void)[] = [], gestes = q('.gestes'), survous = q('.survous'), photo = q('.photo'), vue = q('.fiche__vue')!;
  rangements.push(monterVues(q('.vues')!), achatFixe(q('.fiche__achat')!, q('.achat')!)); if (gestes) rangements.push(monterGestes(gestes)); if (survous) rangements.push(taille(survous));
  if (calme()) return () => rangements.forEach(f => f());
  const blocs = [...page.querySelectorAll<HTMLElement>('.fiche__bloc')];
  const ctx = gsap.context(() => {
    // après un passage, l'ombre en s'éloignant a déjà découvert la page et écrit son titre : on ne fait pas réapparaître ce qu'on vient de voir
    if (trajet.genre !== 'passage' && !premierePage()) {
      gsap.set(blocs, { autoAlpha: 0 });
      aLArrivee(() => { poserTitre(q('h1')!); poserBlocs(blocs, { delai: 0.1 }); gsap.fromTo(vue.querySelector('.objet'), { '--h': 4.5 }, { '--h': 1, duration: 0.9, ease: 'power3.out' }); });
    }
    if (photo) gsap.fromTo(photo, { '--entre': 0 }, { '--entre': 1, ease: 'none', scrollTrigger: { trigger: photo.querySelector('.photo__cadre'), start: 'center 78%', end: 'center 48%', scrub: 0.4 } });   // côté Grain, la lumière entre et touche l'objet
    /* elle montre une fois qu'elle est vivante ; ensuite, c'est à la main */
    const o = vue.querySelector<HTMLElement>('.objet')!; let t: gsap.core.Tween | null = null; aLArrivee(() => { t = gsap.delayedCall(premierePage() ? 1.3 : 0.75, () => { if (scrollY < 80) void ranimer(o, { auto: 2.2 }); }); }); rangements.push(() => { t?.kill(); eteindre(o); });
    rangements.push(elan(vue), lampe(vue));
  }, page);
  return () => { rangements.forEach(f => f()); ctx.revert(); };
}

/** Le bouton reste à portée : dès que celui de la page sort de l'écran, une barre le reprend. */
function achatFixe(bloc: HTMLElement, barre: HTMLElement): () => void {
  const montrer = (la: boolean) => { barre.toggleAttribute('data-la', la); barre.inert = !la; };
  const oeil = new IntersectionObserver(([e]) => montrer(!e.isIntersecting && e.boundingClientRect.top < innerHeight / 2)); oeil.observe(bloc);
  return () => { oeil.disconnect(); montrer(false); };
}

/** « Votre taille » : l'ombre grandit ou rapetisse, la pièce garde sa taille. Le réglage suit d'une fiche à l'autre, le temps de la visite. */
function taille(el: HTMLElement): () => void {
  const CLE = 'filgrain:taille', curseur = el.querySelector('input')!, dit = el.querySelector('output')!, photo = new Portee(el.querySelector<HTMLElement>('[data-photo]')!), abort = new AbortController(); let choisie: number | null = null, arrivee = false;
  const ecrire = (cm: number) => { const t = `${Math.floor(cm / 100)} m ${String(cm % 100).padStart(2, '0')}`; dit.textContent = t; curseur.setAttribute('aria-valuetext', t); };
  try { choisie = Number(sessionStorage.getItem(CLE)) || null; } catch { /* tant pis */ }
  if (choisie) { curseur.value = String(choisie); ecrire(choisie); void photo.grandeur(choisie).then(() => { if (!calme() && !arrivee) photo.vider(); }); } else if (!calme()) photo.vider();
  curseur.addEventListener('input', () => { choisie = Number(curseur.value); arrivee = true; ecrire(choisie); void photo.grandeur(choisie); try { sessionStorage.setItem(CLE, String(choisie)); } catch { /* tant pis */ } }, { signal: abort.signal });
  const oeil = new IntersectionObserver(([e]) => { if (!e.isIntersecting || arrivee) return; arrivee = true; oeil.disconnect(); if (!calme()) void photo.aller(0, 1.5); }, { threshold: 0.45 }); oeil.observe(photo.el);
  return () => { abort.abort(); oeil.disconnect(); photo.ranger(); };
}
