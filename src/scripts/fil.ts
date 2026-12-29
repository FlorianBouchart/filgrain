/** FIL, côté soleil. Les pièces pendent à un fil, Le Double montre son ombre. */
import { gsap, calme, defilement } from './mouvement';
import { elan, lampe } from './lumiere';

type Ranger = () => void;
const trouver = (r: ParentNode) => <T extends HTMLElement>(s: string) => r.querySelector<T>(s)!;

/* Au doigt, on retrouve le portant là où on l'avait laissé. Le navigateur ne le fait que pour la page, pas pour un bloc qui défile dedans. */
const PLACE = 'filgrain:portant';
const garder = (rail: HTMLElement) => { try { sessionStorage.setItem(PLACE, String(Math.round(rail.scrollLeft))); } catch { /* tant pis */ } };
const retrouver = (rail: HTMLElement) => { try { rail.scrollLeft = Number(sessionStorage.getItem(PLACE)) || 0; } catch { /* tant pis */ } };

export function monterFil(page: HTMLElement): Ranger {
  const rangements: Ranger[] = [], q = trouver(page), rail = q('.portant__rail'); retrouver(rail);
  if (calme()) return () => garder(rail);                // immobile : la feuille de style montre la fin de chaque scène
  const ctx = gsap.context(() => {
    rangements.push(portant(q('.portant')), dedouble(q('.dedouble')), elan(q('.portant__rail')), lampe(q('.portant__cadre')));
  }, page);
  return () => { garder(rail); rangements.forEach(f => f()); ctx.revert(); };
}

/* 1. Le portant. Sur ordinateur, le défilement vertical fait glisser le rail ; au doigt, on le pousse soi-même. */
function portant(el: HTMLElement): Ranger {
  const rail = el.querySelector<HTMLElement>('.portant__rail')!, mm = gsap.matchMedia();
  let vitesse = 0, avant: number | null = null, t0 = performance.now();
  const relever = (x: number) => { const t = performance.now(), dt = Math.max(8, t - t0) / 1000; if (avant !== null) vitesse = (avant - x) / dt; avant = x; t0 = t; };   // le premier relevé ne compte pas : au retour, le rail saute à sa place
  mm.add('(min-width: 900px)', () => {
    const course = () => Math.max(0, rail.scrollWidth - innerWidth);
    gsap.to(rail, { x: () => -course(), ease: 'none', scrollTrigger: { trigger: el, start: 'top top', end: 'bottom bottom', scrub: true, invalidateOnRefresh: true, onUpdate: s => relever(s.progress * course()) } });
    /* Au clavier : le navigateur ne sait pas montrer une pièce déplacée par une transformation. On fait défiler la page jusqu'à elle. */
    const montrer = (e: FocusEvent) => {
      const a = e.target as HTMLElement, p = a.matches(':focus-visible') ? a.closest<HTMLElement>('.suspendu') : null; if (!p) return;
      defilement.aller(el.getBoundingClientRect().top + scrollY + gsap.utils.clamp(0, course(), p.offsetLeft + p.offsetWidth / 2 - innerWidth / 2));
    };
    rail.addEventListener('focusin', montrer); return () => rail.removeEventListener('focusin', montrer);
  });
  mm.add('(max-width: 899px)', () => {
    const f = () => relever(rail.scrollLeft); rail.addEventListener('scroll', f, { passive: true }); return () => rail.removeEventListener('scroll', f);
  });
  const arreter = pendules(el, [...rail.querySelectorAll<HTMLElement>('.suspendu')], () => { const v = vitesse; vitesse *= 0.8; return v; });
  return () => { arreter(); mm.revert(); };
}

/* Un vrai pendule par pièce. Le rail accélère : la pièce reste en arrière. Il s'arrête : elle revient, puis se calme.
      a'' = -w² a - f a' - (accélération du rail) × prise ; une pièce lourde a moins de prise. */
function pendules(zone: HTMLElement, els: HTMLElement[], lireVitesse: () => number): Ranger {
  const FROTTEMENT = 1.5, PRISE = 0.0145, MAX = 11;       // degrés
  const P = els.map((el, i) => ({ el, a: 0, v: 0, prise: PRISE * (1.15 - Number(el.dataset.poids)), w: 5.4 + (i * 1.7) % 2.2 }));   // chacun son rythme
  let visible = false, v = 0;
  const pas = (_t: number, ms: number) => {
    if (!visible) return;
    const dt = Math.min(ms, 34) / 1000, avant = v; v += (gsap.utils.clamp(-2600, 2600, lireVitesse()) - v) * Math.min(1, dt * 14);
    const acc = (v - avant) / dt;
    for (const p of P) {
      p.v += (-p.w * p.w * p.a - FROTTEMENT * p.v - acc * p.prise) * dt; p.a = gsap.utils.clamp(-MAX, MAX, p.a + p.v * dt);
      if (Math.abs(p.a) + Math.abs(p.v) > 0.02) p.el.style.setProperty('--balance', p.a.toFixed(3) + 'deg');
    }
  };
  const oeil = new IntersectionObserver(e => { visible = e[0].isIntersecting; }, { rootMargin: '10%' }); oeil.observe(zone); gsap.ticker.add(pas);
  const pousser = (e: PointerEvent) => { const p = P.find(x => x.el === e.currentTarget); if (p && e.pointerType === 'mouse') p.v += (gsap.utils.clamp(-26, 26, e.movementX * 3.2) || 9) * (1.15 - Number(p.el.dataset.poids)); };
  els.forEach(o => o.addEventListener('pointerenter', pousser));
  return () => { oeil.disconnect(); gsap.ticker.remove(pas); els.forEach(o => { o.removeEventListener('pointerenter', pousser); o.style.removeProperty('--balance'); }); };
}

/* 2. Le Double. Le sac est seul ; on défile, son ombre sort de derrière lui et se pose. */
function dedouble(el: HTMLElement): Ranger {
  const q = trouver(el);
  gsap.timeline({ defaults: { ease: 'none' }, scrollTrigger: { trigger: el, start: 'top top', end: 'bottom bottom', scrub: true } })
    .fromTo(q('.dedouble__bleu'), { xPercent: -10.2, yPercent: -6.4 }, { xPercent: 0, yPercent: 0, duration: 0.5, ease: 'power2.inOut' }, 0.08)
    .fromTo(q('.dedouble__scene'), { scale: 0.9 }, { scale: 1, duration: 0.6, ease: 'power1.out' }, 0)
    .fromTo([...el.querySelectorAll('.dedouble__note')], { autoAlpha: 0, x: -10, y: -12 }, { autoAlpha: 1, x: 0, y: 0, duration: 0.12, stagger: 0.13, ease: 'power2.out' }, 0.5);
  return () => {};
}
