/** GRAIN, le café. Un rai de lumière va d'un objet à l'autre ; plus bas, six tasses qu'on ressert en passant dessus. */
import { gsap, calme } from './mouvement';
import { Tasse } from './lait';

export function monterGrain(page: HTMLElement): () => void {
  if (calme()) return () => {}; const q = <T extends HTMLElement>(s: string) => page.querySelector<T>(s)!, abort = new AbortController();
  const ctx = gsap.context(() => { rai(q('.rai')); }, page); verser(q('.carte-cafe'), abort.signal);
  return () => { abort.abort(); ctx.revert(); page.querySelectorAll<HTMLElement>('.rai__texte').forEach(t => { t.inert = false; }); };
}

/* --u est la place du rai : 0 devant le premier objet, 1 devant le deuxième… --jour est la lumière reçue par chaque objet, de 0 à 1.
   Sur ordinateur, le rai se déplace ; sur téléphone, il reste au milieu et ce sont les objets qui passent. C'est la feuille de style qui choisit. */
function rai(el: HTMLElement) {
  const objets = [...el.querySelectorAll<HTMLElement>('.pose')], textes = [...el.querySelectorAll<HTMLElement>('.rai__texte')], s = { u: 0 };
  let actif = -1;
  const eclairer = () => {
    el.style.setProperty('--u', s.u.toFixed(4));
    objets.forEach((o, i) => o.style.setProperty('--jour', Math.max(0, 1 - Math.abs(s.u - i) / 0.55).toFixed(3)));
    const i = Math.round(s.u); if (i === actif) return; actif = i;
    textes.forEach((t, j) => { t.toggleAttribute('data-actif', j === i); t.inert = j !== i; });     // les textes cachés ne se lisent pas au clavier
  };
  // il s'arrête devant chaque objet, puis il repart : l'arrêt est dans la timeline, on ne force jamais la position du défilement
  const tl = gsap.timeline({ scrollTrigger: { trigger: el, start: 'top top', end: 'bottom bottom', scrub: 0.35 }, onUpdate: eclairer });
  for (let i = 1; i < objets.length; i++) tl.to({}, { duration: 0.55 }).to(s, { u: i, duration: 0.6, ease: 'power2.inOut' });
  tl.to({}, { duration: 0.55 }); eclairer();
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
