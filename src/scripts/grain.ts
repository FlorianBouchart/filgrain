/** GRAIN, le café : six tasses qu'on ressert en passant dessus. */
import { gsap, calme } from './mouvement';
import { Tasse } from './lait';

export function monterGrain(page: HTMLElement): () => void {
  if (calme()) return () => {}; const abort = new AbortController(); verser(page.querySelector<HTMLElement>('.carte-cafe')!, abort.signal); return () => abort.abort();
}

/** Les six tasses, avec le même lait que la grande. Elles se servent l'une après l'autre ; au survol, on ressert et on peut dessiner dedans. */
function verser(el: HTMLElement, signal: AbortSignal) {
  const T = [...el.querySelectorAll<HTMLCanvasElement>('canvas[data-recette]')].map(c => ({ c, t: new Tasse(c, Number(c.dataset.k)), servie: false, attente: 0, vive: true })); el.classList.add('vif'); let vu = false; T.forEach(x => x.t.dessiner());
  const oeil = new IntersectionObserver(es => es.forEach(e => { const x = T.find(y => y.c === e.target)!; if (e.isIntersecting && !x.servie) { x.servie = true; x.attente = 0.15 + T.indexOf(x) * 0.16; } }), { threshold: 0.5 }), zone = new IntersectionObserver(([e]) => { vu = e.isIntersecting; }); T.forEach(x => oeil.observe(x.c)); zone.observe(el);
  const pas = (_t: number, ms: number) => { if (!vu) return; const dt = Math.min(ms, 34) / 1000; for (const x of T) { if (x.attente > 0 && (x.attente -= dt) <= 0) { x.t.resservir(x.c.dataset.recette); x.vive = true; } if (!x.vive) continue; x.vive = x.t.occupee; x.t.pas(dt); x.t.dessiner(); } }; gsap.ticker.add(pas);
  for (const x of T) {
    const l = x.c.closest<HTMLElement>('.cafe')!; l.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse' && !x.t.occupee) { x.t.resservir(x.c.dataset.recette); x.vive = true; } }, { signal }); l.addEventListener('click', () => { x.t.resservir(x.c.dataset.recette); x.vive = true; }, { signal });
    x.c.addEventListener('pointermove', e => { if (e.pointerType !== 'mouse' || (x.t.occupee && !x.c.dataset.main)) return; const b = x.c.getBoundingClientRect(), O = Tasse.O, R = O.r * b.width * x.t.k; x.c.dataset.main = ''; x.t.verser((e.clientX - b.left - O.x * b.width) / R, (e.clientY - b.top - O.y * b.width) / R); x.vive = true; }, { signal, passive: true }); x.c.addEventListener('pointerleave', () => { delete x.c.dataset.main; x.t.arreter(); x.vive = true; }, { signal });
  }
  signal.addEventListener('abort', () => { oeil.disconnect(); zone.disconnect(); gsap.ticker.remove(pas); el.classList.remove('vif'); });
}
