/**
 * Une seule page à la fois, une seule scène. Qui fait quoi quand on change d'adresse :
 *   entre l'accueil, /fil et /grain     la cloison de la boutique coulisse (scene.ts)
 *   on reste côté café                  le café monte
 *   partout ailleurs                    quelqu'un passe devant la lampe ; la pièce choisie reste devant son ombre
 */
import './ombre.js';
import type { TransitionBeforeSwapEvent } from 'astro:transitions/client';
import { ScrollTrigger, calme, defilement, reglerLeCalme, surReglage, trajet } from './mouvement';
import { passer } from './passages';
import { Scene } from './scene';
import type { Ou } from './plan';
import { brancherVivants } from './vivant';
import { monterGrain } from './grain';
import { monterFiche } from './fiche';
import { accorder, brancherPanier, dessiner } from './panier';
import { emporter, preparerPiece } from './emporter';
import { brancherLettres, brancherMenu } from './menu';
import { monterCartes } from './cartes';
import { monterSemaine } from './semaine';
import { monterFoule } from './foule';
import type { Monde } from './pieces';
import { chemin, fichier } from './adresse';

type Avant = Event & { loader: () => Promise<void>; direction: string; from: URL; to: URL; sourceElement?: Element };
const D = document, racine = D.documentElement;
const monde = (u: URL): Monde | null => { const m = chemin(u).split('/')[1]; return m === 'fil' || m === 'grain' ? m : null; };
const fiche = (u: URL) => chemin(u).split('/')[2] || undefined;   // /fil/carre : « carre »
const titre = () => D.querySelector<HTMLElement>('main h1');
const attendre = (ms: number) => new Promise<void>(r => setTimeout(r, ms));
/** L'image qu'on verra en premier : on l'attend un peu, pour ne pas découvrir une page à moitié peinte. */
const premiere = () => Promise.race([Promise.resolve(D.querySelector<HTMLImageElement>('main picture:not([hidden]) img, main .scene__fond, main .objet:not(.vive__piece) img')?.decode()).catch(() => {}), attendre(1200)]);

/* ------------------------------------------------------------------ monter, démonter */
let demonter = () => {}, scene: Scene | null = null; const MUR = 'filgrain:mur:';
const ou = (u: URL): Ou | null => { const c = chemin(u); return c === '' ? 'mur' : c === '/fil' ? 'fil' : c === '/grain' ? 'grain' : null; };
const garderPlace = () => { const x = scene?.reglage; if (x != null) try { sessionStorage.setItem(MUR + scene!.ou, String(Math.round(x))); } catch { /* tant pis */ } };
/** La boutique reste en place d'une page à l'autre. On ne la refait que si la page n'en avait pas ; au téléphone, on retrouve l'endroit du mur où l'on était. */
function poserScene() {
  const el = D.querySelector<HTMLElement>('main .scene'), o = ou(new URL(location.href)); if (scene && scene.el !== el) { scene.ranger(); scene = null; } if (!el || !o) return; if (scene) { scene.regler(o); return; }
  el.dataset.ou = o; scene = new Scene(el, o); try { const x = sessionStorage.getItem(MUR + o); if (x) scene.reglage = Number(x); } catch { /* tant pis */ }
}
function monter() {
  const page = D.querySelector<HTMLElement>('main')!, q = (c: string) => page.querySelector<HTMLElement>(c)!;
  if (calme()) defilement.eteindre(); else defilement.allumer(); poserScene(); accorder();
  switch (racine.dataset.page) {
    case 'fil': { const r = [monterCartes(q('.etal')), monterSemaine(q('.semaine'))]; demonter = () => r.forEach(f => f()); break; }
    case 'grain': demonter = monterGrain(page); break;
    case 'fiche': demonter = monterFiche(page); break;
    case 'maison': demonter = monterFoule(page.querySelector<HTMLCanvasElement>('.foule canvas')!); break;
    default: demonter = () => {};
  }
  const avant = demonter, guet = guetter(); demonter = () => { guet(); avant(); };
  ScrollTrigger.refresh();
}
/** L'en-tête prend la couleur de ce qui passe dessous. Devant la boutique, il n'a pas de fond. */
function guetter(): () => void {
  const entete = D.querySelector<HTMLElement>('.entete')!, base = racine.dataset.monde, zones = [...D.querySelectorAll<HTMLElement>('main > [data-monde], .pied')], h = entete.offsetHeight, dessous = new Set<Element>(), bande = { rootMargin: `-${h - 2}px 0px -${Math.max(0, innerHeight - h - 2)}px 0px` };
  const ligne = new IntersectionObserver(es => { es.forEach(e => { if (e.isIntersecting) dessous.add(e.target); else dessous.delete(e.target); }); entete.dataset.monde = (([...dessous].at(-1) as HTMLElement | undefined)?.dataset.monde ?? base)!; }, bande); zones.forEach(z => ligne.observe(z)); entete.dataset.monde = base;
  const s = D.querySelector('main .scene'), o = new IntersectionObserver(([e]) => { racine.toggleAttribute('data-devant', e.isIntersecting); }, bande); if (s) o.observe(s); else delete racine.dataset.devant; return () => { o.disconnect(); ligne.disconnect(); };
}

/* ------------------------------------------------------------------ le trajet entre deux pages */
let couvert: Promise<void> | null = null;           // tenue quand l'écran est entièrement couvert ; null quand la page est changée
let fini: Promise<unknown> = Promise.resolve();     // tenue quand la nouvelle page est entièrement visible
let geste = false;                                  // retour par glissement du doigt : le téléphone montre déjà sa propre animation
addEventListener('popstate', e => { geste = (e as PopStateEvent & { hasUAVisualTransition?: boolean }).hasUAVisualTransition === true; }, { capture: true });
const economie = () => (navigator as { connection?: { saveData?: boolean } }).connection?.saveData === true;

/** D'où part la transition : du doigt, sinon du lien. */
let touche = { x: innerWidth / 2, y: innerHeight / 2, t: 0 }; addEventListener('pointerdown', e => { touche = { x: e.clientX, y: e.clientY, t: performance.now() }; }, { passive: true, capture: true });
function depart(source: Element | undefined) { if (performance.now() - touche.t < 900) return touche; const r = source?.getBoundingClientRect(); return r?.width ? { x: r.left + r.width / 2, y: Math.max(0, Math.min(innerHeight, r.top + r.height / 2)) } : { x: innerWidth / 2, y: innerHeight / 2 }; }
/** Au retour, on retombe parfois plus bas dans la page : la boutique n'est alors pas à l'écran. */
const plusBas = (e: Avant) => e.direction === 'back' && ((history.state as { scrollY?: number } | null)?.scrollY ?? 0) > innerHeight * 0.5;
function lancer(e: Avant): Promise<void> {
  const de = monde(e.from), vers = monde(e.to), ouv = ou(e.to), direct = scene !== null && ouv !== null && scene.enVue && !plusBas(e);
  couvert = new Promise<void>(tenue => {
    const changer = async () => {
      const affichee = new Promise<void>(r => D.addEventListener('astro:page-load', () => r(), { once: true }));
      tenue();                                      // l'écran est couvert : Astro peut remplacer la page
      await affichee; couvert = null; await premiere(); piece?.deposer();
    };
    const sens = e.direction === 'back' ? -1 : 1, piece = !direct && !(de && vers && de !== vers) ? emporter(fiche(e.to) ?? fiche(e.from)) : null;   // la pièce choisie reste devant ; au retour, elle reprend sa place
    trajet.partir(direct ? 'scene' : 'passage');
    fini = (direct ? scene!.aller(ouv!).then(changer) : passer(de === 'grain' && vers === 'grain' ? 'infuser' : 'ombre', { ...depart(e.sourceElement), sens }, changer)).then(() => { piece?.finir(); trajet.arriver(); titre()?.focus({ preventScroll: true }); });
  });
  return couvert;
}

D.addEventListener('astro:before-preparation', ev => {
  const e = ev as Avant, charger = e.loader;
  if (geste || calme() || economie()) { geste = false; return; }     // pas de transition : Astro change la page, et c'est tout
  e.loader = async () => {
    const page = charger(); page.catch(() => {});                     // le téléchargement commence dès le clic
    if (!couvert) await fini;                                         // une transition se termine : on la laisse finir
    await (couvert ?? lancer(e));                                     // deuxième clic pendant l'entrée : même rideau, nouvelle page
    await page;                                                       // Astro remplace la page derrière le rideau
  };
});
D.addEventListener('astro:before-swap', ev => {
  garderPlace(); demonter(); demonter = () => {}; defilement.eteindre();
  /* Le HTML arrive toujours immobile, et Astro recopie les attributs de <html>. On pose donc le réglage du visiteur sur la page
     qui arrive, avant l'échange : sinon la hauteur des scènes changerait juste après, et le retour arrière perdrait sa position. */
  const r = (ev as TransitionBeforeSwapEvent).newDocument.documentElement; if (!calme()) r.removeAttribute('data-mouvement'); if (['accueil', 'fil', 'grain'].includes(r.dataset.page!)) r.dataset.devant = '';
});
D.addEventListener('astro:after-swap', () => { dessiner(); if (scene && D.contains(scene.el)) poserScene(); });

surReglage(() => { demonter(); scene?.ranger(); scene = null; monter(); });
/* un lien vers un endroit de la même page */
D.addEventListener('click', e => { const a = (e.target as Element).closest<HTMLElement>('a[data-cible]'), c = a && D.querySelector<HTMLElement>(a.dataset.cible!); if (c) { e.preventDefault(); defilement.vers(c); } });

/* ------------------------------------------------------------------ première page, puis les suivantes */
async function demarrer() {
  window.Ombre.dossier = fichier('/ombres/'); reglerLeCalme(); brancherPanier(); brancherMenu(); brancherLettres(); brancherVivants();
  await Promise.race([D.fonts.ready, attendre(1200)]);                // une police lente ne bloque jamais la page
  monter(); racine.classList.add('pret');
  (window.requestIdleCallback ?? setTimeout)(() => { if (!calme()) void window.Ombre.preparer(); });
}
let premierePage = true;
D.addEventListener('astro:page-load', () => { if (premierePage) { premierePage = false; void demarrer(); } else { monter(); racine.classList.add('pret'); } });

/* La pièce détourée d'une carte ne se télécharge que lorsqu'on la vise : elle sera prête quand on cliquera. */
const viser = (e: Event) => { const o = (e.target as Element).closest?.('.carte, .fiche__portee, [data-prendre]')?.querySelector<HTMLElement>('.vive__piece[data-img]'); if (o) preparerPiece(o); };
for (const ev of ['pointerover', 'pointerdown', 'focusin']) D.addEventListener(ev, viser, { passive: true });
