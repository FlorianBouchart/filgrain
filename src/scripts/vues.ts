/** Les photos d'une fiche. On touche une vignette, on glisse du doigt : la nouvelle vue se tisse (accessoires) ou se remplit (café). */
import { gsap, calme } from './mouvement';
import { Portee } from './portee';
import { reveler } from './passages';

export function monterVues(el: HTMLElement): () => void {
  const vues = [...el.querySelectorAll<HTMLElement>('.vues__vue')], choix = [...el.querySelectorAll<HTMLButtonElement>('.vues__choix button')], scene = el.querySelector<HTMLElement>('.vues__scene')!, abort = new AbortController(), signal = abort.signal;
  const place = el.querySelector<HTMLElement>('[data-photo]'), photo = place && !calme() ? new Portee(place) : null; let ici = 0, z = 1, marche: gsap.core.Tween | null = null;
  const aller = (i: number) => {
    i = gsap.utils.wrap(0, vues.length, i); if (i === ici) return; const avant = vues[ici], v = vues[i], sens = i > ici ? 1 : -1; marche?.progress(1); ici = i;
    choix.forEach((b, j) => b.setAttribute('aria-pressed', String(j === i))); vues.forEach((x, j) => { x.inert = j !== i; }); v.style.zIndex = String(++z); v.setAttribute('data-la', '');
    const fini = () => { vues.forEach((x, j) => { if (j !== ici) x.removeAttribute('data-la'); }); };
    if (calme()) { fini(); return; }
    if (photo && v.contains(photo.el)) { photo.vider(); gsap.delayedCall(0.28, () => { if (ici === i) void photo.aller(0); }); }   // la pièce est au mur, puis quelqu'un la prend
    void avant; marche = reveler(v, sens); marche.eventCallback('onComplete', () => { v.style.clipPath = ''; fini(); });
  };
  choix.forEach((b, i) => b.addEventListener('click', () => aller(i), { signal }));
  let x0 = 0, y0 = 0; scene.addEventListener('touchstart', e => { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }, { passive: true, signal });
  scene.addEventListener('touchend', e => { const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0; if (vues.length > 1 && Math.abs(dx) > 44 && Math.abs(dx) > Math.abs(dy) * 1.6) aller(ici + (dx < 0 ? 1 : -1)); }, { passive: true, signal });
  return () => { abort.abort(); marche?.progress(1); photo?.ranger(); };
}

/** Les gestes. « suite » : les images s'ouvrent l'une après l'autre quand on arrive dessus. « bascule » : on tourne la pièce soi-même. */
export function monterGestes(el: HTMLElement): () => void {
  const abort = new AbortController(), signal = abort.signal, figures = [...el.querySelectorAll<HTMLElement>('.geste')]; let oeil: IntersectionObserver | null = null;
  if (el.classList.contains('gestes--bascule')) {
    let z = 1; const montrer = (i: number) => {
      if (figures[i].hasAttribute('data-la')) return; figures.forEach((f, j) => { f.toggleAttribute('data-la', j === i); f.querySelector('button')!.setAttribute('aria-pressed', String(j === i)); });
      const im = figures[i].querySelector<HTMLElement>('.geste__image')!; im.style.zIndex = String(++z); if (!calme()) reveler(im, i ? 1 : -1, 0.7);
    };
    figures.forEach((f, i) => { f.querySelector('button')!.addEventListener('click', () => montrer(i), { signal }); f.querySelector('.geste__image')!.addEventListener('click', () => montrer((figures.findIndex(x => x.hasAttribute('data-la')) + 1) % figures.length), { signal }); });
  } else if (!calme()) {
    const images = figures.map(f => f.querySelector<HTMLElement>('.geste__image')!); images.forEach(i => { i.style.clipPath = 'inset(0 50% 0 50%)'; });
    let rang = 0; oeil = new IntersectionObserver(es => es.forEach(e => { if (!e.isIntersecting) return; oeil!.unobserve(e.target); const i = (e.target as HTMLElement).querySelector<HTMLElement>('.geste__image')!; gsap.delayedCall(0.12 * rang++, () => { if (!signal.aborted) reveler(i, 1, 0.85); rang--; }); }), { threshold: 0.3 });
    figures.forEach(f => oeil!.observe(f)); signal.addEventListener('abort', () => images.forEach(i => { i.style.clipPath = ''; }));
  }
  return () => { abort.abort(); oeil?.disconnect(); };
}
