/**
 * Emporter : la pièce qu'on touche reste devant l'ombre. Quelqu'un passe derrière elle, la page change, et elle va se poser sur sa fiche.
 * On ne quitte jamais des yeux ce qu'on vient de choisir. Au retour, elle reprend sa place sur le fil.
 */
import { gsap, calme, trajet } from './mouvement';
import { eteindre } from './vivant';

interface Place { x: number; y: number; l: number; h: number }
export interface Voyage { /** la nouvelle page est en place derrière l'ombre */ deposer(): void; /** la transition est terminée */ finir(): void }

/** La pièce détourée d'une photo : son image arrive au premier regard, pas avant. */
export function preparerPiece(o: HTMLElement) { const u = o.dataset.img; if (!u) return; delete o.dataset.img; o.style.setProperty('--img', `url(${u})`); o.querySelector('img')!.src = u; }
/** La place exacte de l'image à l'écran, sans les marges que laisse object-fit: contain. */
function place(o: HTMLElement): Place {
  const i = o.querySelector('img')!, b = i.getBoundingClientRect(), r = Number(i.getAttribute('width')) / Number(i.getAttribute('height')), l = Math.min(b.width, b.height * r), h = l / r;
  return { x: b.left + (b.width - l) / 2, y: b.top + (o.classList.contains('objet--pose') ? b.height - h : 0), l, h };
}
/** Une pièce suspendue se balance : on la mesure droite. */
function droite<T>(o: HTMLElement, lire: () => T): T { const b = o.closest<HTMLElement>('.suspendu__balancier'); if (b) b.style.rotate = '0deg'; const r = lire(); if (b) b.style.rotate = ''; return r; }
const enVue = ({ x, y, l, h }: Place) => l > 0 && x + l * 0.6 > 0 && x + l * 0.4 < innerWidth && y + h * 0.7 > 0 && y + h * 0.3 < innerHeight;
const trouver = (id: string) => [...document.querySelectorAll<HTMLElement>(`main [data-piece="${id}"]`)].find(o => enVue(place(o)));

/** À appeler au départ. Rend null si la pièce n'est pas à l'écran : la transition se fait alors sans elle. */
export function emporter(id: string | undefined): Voyage | null {
  const o = id && !calme() ? trouver(id) : undefined; if (!o) return null;
  preparerPiece(o); const img = o.querySelector('img')!, balancier = o.closest<HTMLElement>('.suspendu__balancier'), angle = balancier ? parseFloat(getComputedStyle(balancier).getPropertyValue('--balance')) || 0 : 0;
  const [p, b] = droite(o, () => [place(o), balancier?.getBoundingClientRect()] as const), ox = b ? b.left + b.width / 2 - p.x : p.l / 2, oy = b ? b.top - p.y : p.h / 2;   // elle tourne autour du point où son fil est accroché
  const haut = Math.max(0, document.querySelector('.entete')!.getBoundingClientRect().bottom - p.y), tabs = document.querySelector('.mondes a')?.getBoundingClientRect(), bas = tabs && tabs.top > innerHeight / 2 ? Math.max(0, p.y + p.h - tabs.top) : 0;
  const v = img.cloneNode() as HTMLImageElement; v.className = 'emporte'; v.alt = ''; v.loading = 'eager'; v.setAttribute('aria-hidden', 'true');
  v.style.cssText = `left:${p.x}px;top:${p.y}px;width:${p.l}px;height:${p.h}px;transform-origin:${ox}px ${oy}px`; document.documentElement.append(v); eteindre(); img.style.visibility = 'hidden';   // hors de <body>, qu'Astro remplace en changeant de page
  gsap.fromTo(v, { rotation: angle }, { rotation: 0, duration: 0.6, ease: 'power2.out' });                                                     // elle arrête de se balancer
  if (haut || bas) gsap.fromTo(v, { clipPath: `inset(${haut}px 0px ${bas}px 0px)` }, { clipPath: 'inset(0px 0px 0px 0px)', duration: 0.5 });   // elle sort de sous l'en-tête
  let cible: HTMLElement | undefined, vol: gsap.core.Tween | null = null, pose = false;
  const presser = () => gsap.getTweensOf(v).forEach(t => t.timeScale(4)), GESTES = ['pointerdown', 'keydown', 'wheel'] as const; GESTES.forEach(g => addEventListener(g, presser, { passive: true }));
  const poser = () => {
    if (pose) return; pose = true; GESTES.forEach(g => removeEventListener(g, presser)); gsap.killTweensOf(v); v.remove(); img.style.visibility = '';
    if (!cible) return; cible.style.opacity = '';                              // la vraie pièce prend le relais, au même endroit…
    gsap.from(cible.querySelector('.objet__ombre'), { xPercent: -5, yPercent: cible.classList.contains('objet--pose') ? 2 : -3.4, opacity: 0, duration: 0.5, ease: 'power3.out', clearProps: 'transform,opacity' });   // …et son ombre sort de derrière elle
  };
  return {
    deposer() {
      cible = trouver(id!); if (!cible) { gsap.to(v, { opacity: 0, duration: 0.2 }); return; }                                                 // arrivée ailleurs : elle s'efface dans le bleu
      const c = cible, q = droite(c, () => place(c)), k = q.l / p.l; trajet.portee = true; cible.style.opacity = '0';                                                  // jamais deux fois la même pièce à l'écran
      vol = gsap.to(v, { x: q.x - p.x - ox * (1 - k), y: q.y - p.y - oy * (1 - k), scale: k, rotation: 0, duration: 0.62, ease: 'power3.inOut', onComplete: poser });
    },
    finir() { vol?.progress(1); poser(); }
  };
}
