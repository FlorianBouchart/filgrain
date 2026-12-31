/** Le menu et les deux petits formulaires. Le menu glisse depuis la gauche, comme le panier depuis la droite : une planche, et son ombre franche. */
import { gsap, calme, defilement } from './mouvement';
const D = document;

export function brancherMenu() {
  let bouton: HTMLElement | null = null;
  const boite = () => D.querySelector<HTMLDialogElement>('dialog.menu')!;
  const viser = (id: string | null) => boite().querySelectorAll<HTMLElement>('[data-vue]').forEach(v => v.toggleAttribute('data-la', v.dataset.vue === id));
  const ouvrir = () => {
    const d = boite(); d.showModal(); defilement.bloquer(); viser(d.querySelector<HTMLElement>('[data-vise][aria-current]')?.dataset.vise ?? d.querySelector<HTMLElement>('[data-vise]')!.dataset.vise!);
    if (calme()) return; const f = innerWidth < 900 ? -104 : -102;
    gsap.fromTo(d, { xPercent: f }, { xPercent: 0, duration: 0.55, ease: 'power3.out' }); gsap.fromTo(d.querySelectorAll('.menu__cote li, .menu__cote h2, .menu__tous, .menu__reste li'), { x: -26, autoAlpha: 0 }, { x: 0, autoAlpha: 1, duration: 0.45, delay: 0.12, stagger: 0.018, ease: 'power3.out', clearProps: 'all' });
  };
  const fermer = () => { const d = boite(); if (!d.open) return; const f = () => { gsap.killTweensOf(d); d.removeAttribute('style'); d.close(); }; if (calme()) f(); else gsap.to(d, { xPercent: -104, duration: 0.3, ease: 'power2.in', onComplete: f }); };
  D.addEventListener('click', e => {
    const t = e.target as HTMLElement, b = t.closest<HTMLElement>('.menu-bouton'); if (b) { bouton = b; ouvrir(); return; }
    if (t.closest('[data-fermer-menu]') || t === boite() || t.closest('.menu a')) fermer();
  });
  D.addEventListener('cancel', e => { if (e.target === boite()) { e.preventDefault(); fermer(); } }, true);
  D.addEventListener('close', e => { if (e.target === boite()) { defilement.liberer(); bouton?.focus({ preventScroll: true }); } }, true);
  for (const ev of ['pointerover', 'focusin'] as const) D.addEventListener(ev, e => { const a = (e.target as Element).closest?.<HTMLElement>('[data-vise]'); if (a) viser(a.dataset.vise!); });
}

/** L'inscription : on dit exactement ce qui manque, et on dit que le prototype n'envoie rien. */
export function brancherLettres() {
  const bon = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim());
  D.addEventListener('submit', e => {
    const f = (e.target as Element).closest<HTMLFormElement>('[data-inscription]'); if (!f) return; e.preventDefault();
    const i = f.querySelector('input')!, m = f.querySelector<HTMLElement>('[role="status"]')!;
    if (!bon(i.value)) { i.setAttribute('aria-invalid', 'true'); m.textContent = 'Il manque quelque chose. Vérifiez le @ et la fin de l’adresse.'; i.focus(); return; }
    i.removeAttribute('aria-invalid'); m.textContent = 'Le formulaire marche. Ce site est un essai : votre adresse n’a pas été envoyée.';
  }, true);   // en capture : avant Astro, qui sinon ouvrirait la page avec l'adresse e-mail écrite dans son URL
  D.addEventListener('input', e => { const i = e.target as HTMLInputElement; if (i.matches?.('[data-inscription] input[aria-invalid]') && bon(i.value)) { i.removeAttribute('aria-invalid'); i.closest('form')!.querySelector('[role="status"]')!.textContent = ''; } });
}
