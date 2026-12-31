/** Le moteur : une seule horloge (celle de GSAP), un seul défilement (Lenis), un seul interrupteur (le calme). */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import Lenis from 'lenis';

gsap.registerPlugin(ScrollTrigger, SplitText);
gsap.defaults({ duration: 0.7, ease: 'power3.out' });
ScrollTrigger.config({ ignoreMobileResize: true });      // la barre d'adresse du téléphone ne doit pas tout recalculer
ScrollTrigger.clearScrollMemory('manual');               // sinon ScrollTrigger rend la main au navigateur, et au retour arrière l'ancienne page saute avant que l'ombre l'ait couverte

export { gsap, ScrollTrigger, SplitText };

const reduit = matchMedia('(prefers-reduced-motion: reduce)'), racine = document.documentElement;

/**
 * Le HTML arrive immobile : <html data-mouvement="arrete">. Le site est alors complet, sans JavaScript compris.
 * Ce réglage lève l'arrêt, sauf si l'ordinateur ou le téléphone du visiteur demande de réduire les animations.
 * Le même calcul est fait dans l'en-tête de la page, avant le premier affichage, et après chaque changement de page.
 */
export function reglerLeCalme() { if (reduit.matches) racine.dataset.mouvement = 'arrete'; else delete racine.dataset.mouvement; }
export const calme = () => racine.dataset.mouvement === 'arrete';

let lenis: Lenis | null = null;
const battre = (t: number) => lenis?.raf(t * 1000);      // GSAP compte en secondes, Lenis en millisecondes
const suiveurs = new Set<(vitesse: number) => void>();   // qui veut connaître la vitesse du défilement
const ambiances = new Set<gsap.core.Animation>();        // ce qui bouge tout seul, et qu'on doit pouvoir arrêter

export const defilement = {
  allumer() {
    if (lenis || calme()) return;
    // lerp : 0,12 = vif, sans flottement. Au doigt, le défilement reste celui du téléphone (syncTouch est coupé par défaut).
    lenis = new Lenis({ lerp: 0.12, wheelMultiplier: 1, autoRaf: false });
    lenis.on('scroll', ScrollTrigger.update);
    lenis.on('scroll', ({ velocity }: { velocity: number }) => suiveurs.forEach(f => f(velocity)));
    gsap.ticker.add(battre);
    gsap.ticker.lagSmoothing(0);
  },
  eteindre() {
    gsap.ticker.remove(battre); lenis?.destroy(); lenis = null; suiveurs.forEach(f => f(0));
  },
  bloquer() { lenis?.stop(); document.documentElement.classList.add('bloque'); },
  liberer() { lenis?.start(); document.documentElement.classList.remove('bloque'); },
  enHaut() { if (lenis) lenis.scrollTo(0, { immediate: true, force: true }); else scrollTo(0, 0); },
  aller(y: number) { if (lenis) { lenis.resize(); lenis.scrollTo(y, { immediate: true, force: true }); } else scrollTo(0, y); },
  vers(cible: HTMLElement) { if (lenis) lenis.scrollTo(cible, { offset: -80, duration: 1.1 }); else cible.scrollIntoView(); },
  suivre(f: (vitesse: number) => void) { suiveurs.add(f); return () => { suiveurs.delete(f); }; }
};

/**
 * Le trajet : pendant une transition, la page suivante est déjà là, mais cachée.
 * Ses animations d'entrée attendent qu'on la voie, sinon elles se joueraient derrière le rideau.
 */
export type Genre = 'scene' | 'passage';
export const trajet = {
  genre: null as Genre | null, enRoute: false, /** la pièce touchée fait le voyage : elle n'a pas à se poser une deuxième fois */ portee: false,
  partir(g: Genre) { trajet.genre = g; trajet.enRoute = true; trajet.portee = false; },
  arriver() { trajet.enRoute = false; document.dispatchEvent(new Event('filgrain:arrivee')); trajet.genre = null; trajet.portee = false; }
};
/**
 * La toute première page se pose en CSS, dès le premier affichage (<html data-premiere>). Le script n'y rejoue rien :
 * on n'efface jamais un texte que le visiteur a déjà commencé à lire. L'attribut disparaît au premier changement de page.
 */
export const premierePage = () => racine.hasAttribute('data-premiere');
/** Joue f dès que la page est visible : tout de suite, ou à la fin de la transition en cours. */
export function aLArrivee(f: () => void) {
  if (trajet.enRoute) document.addEventListener('filgrain:arrivee', f, { once: true }); else f();
}

/** Déclare une animation qui tourne toute seule. Elle ne part pas si l'appareil du visiteur demande moins de mouvement. */
export function ambiance<T extends gsap.core.Animation>(a: T): T {
  ambiances.add(a); if (calme()) a.pause(); return a;
}
export function oublier(a: gsap.core.Animation) { ambiances.delete(a); a.kill(); }

/** Le visiteur change le réglage de son appareil pendant la visite : la page suit. */
export const surReglage = (f: () => void) => reduit.addEventListener('change', () => {
  reglerLeCalme(); const a = calme(); ambiances.forEach(x => (a ? x.pause() : x.resume())); if (a) defilement.eteindre(); else defilement.allumer(); f();
});
