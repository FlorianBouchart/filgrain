/** Une pièce vit sous la main : son image fixe laisse la place à sa matière, exactement au même endroit. Une seule à la fois ; quand on s'en va, elle se calme et l'image revient. */
import { gsap, calme } from './mouvement';
import { Etoffe, aMatiere } from './etoffe';
import { Comptoir, aGeste } from './comptoir';
import { fichier } from './adresse';

type Moteur = Etoffe | Comptoir;
let tissu: Etoffe | null = null, comptoir: Comptoir | null = null, ici: { o: HTMLElement; m: Moteur; l: number; zoom: number; fin: number; auto: number } | null = null, demande = 0, voulue: HTMLElement | null = null;
/** La place de l'image dans son bloc, sans les transformations : object-fit: contain, calé en haut, au centre ou en bas. */
function cadre(o: HTMLElement) { const i = o.querySelector('img')!, r = Number(i.getAttribute('width')) / Number(i.getAttribute('height')), W = o.offsetWidth, H = o.offsetHeight, l = Math.min(W, H * r), h = l / r, v = parseFloat(getComputedStyle(i).objectPosition.split(' ')[1]) / 100 || 0; return { x: (W - l) / 2, y: (H - h) * v, l, h }; }
const battre = (_t: number, ms: number) => {
  if (!ici) return; const { m, o } = ici, dt = Math.min(ms, 34) / 1000; if (!o.isConnected) { eteindre(); return; }
  if (ici.auto > 0) { ici.auto -= dt; m.souffle = Math.min(0.75, ici.auto); if (ici.auto <= 0) reposer(o); }
  m.pas(dt); m.dessiner(ici.l, ici.zoom); if (ici.fin > 0 && (ici.fin -= dt) <= 0) eteindre();
};
export function eteindre(o?: HTMLElement) { voulue = null; demande++; if (!ici || (o && ici.o !== o)) return; ici.o.classList.remove('en-vie'); ici.m.c.remove(); ici = null; gsap.ticker.remove(battre); }
/** auto : en secondes, elle vit seule un instant, puis se calme. */
export async function ranimer(o: HTMLElement, { zoom = 1, auto = 0 } = {}) {
  const id = o.dataset.piece!; if (calme() || !(aMatiere(id) || aGeste(id))) return; if (ici?.o === o && (ici.fin > 0 || ici.auto > 0)) { ici.fin = 0; ici.auto = auto; ici.m.vie = 1; ici.m.souffle = 1; ici.m.entrer(); return; } if (ici?.o === o || voulue === o) return;
  const n = ++demande; voulue = o; const m: Moteur = aMatiere(id) ? (tissu ??= new Etoffe()) : (comptoir ??= new Comptoir()); if (!m.ok) return;
  const oui = await m.prendre(id, fichier(`/img/${id}.webp`), () => n === demande && o.isConnected); if (!oui) return;
  if (ici) { ici.o.classList.remove('en-vie'); ici.m.c.remove(); } else gsap.ticker.add(battre); const c = cadre(o), g = m.marge; voulue = null;
  Object.assign(m.c.style, { position: 'absolute', left: `${c.x - c.l * g}px`, top: `${c.y - c.l * g}px`, width: `${c.l * (1 + 2 * g)}px`, height: `${c.h + 2 * g * c.l}px`, maxWidth: 'none', pointerEvents: 'none' });
  ici = { o, m, l: c.l, zoom, fin: 0, auto }; m.souffle = auto ? 0 : 1; if (m instanceof Etoffe && o.closest('[data-monde="grain"]')) m.encre = [0.07, 0.208, 0.49]; if (m instanceof Comptoir) m.ombre = o.classList.contains('objet--pose') ? [0.06 * o.offsetWidth / c.l, -0.02 * o.offsetHeight / c.l] : [0.05 * o.offsetWidth / c.l, 0.034 * o.offsetHeight / c.l]; m.dessiner(c.l, zoom); o.append(m.c); o.classList.add('en-vie'); m.entrer();
}
export function reposer(o: HTMLElement) { if (voulue === o) { voulue = null; demande++; } if (ici?.o !== o || ici.fin > 0) return; ici.m.vie = 0; ici.m.souffle = 0; ici.auto = 0; ici.fin = 0.55; }

/* ---- la main, partout où une pièce est posée dans un bloc qui la montre */
const ZONES = '.suspendu, .autres li, .fiche__vue, .pose, .comptoir li, .carte', de = (e: Event) => (e.target as Element | null)?.closest?.<HTMLElement>(ZONES) ?? null, piece = (z: HTMLElement) => z.querySelector<HTMLElement>('.objet[data-piece]');
export function brancherVivants() {
  let zone: HTMLElement | null = null, x0 = 0, y0 = 0;
  const quitter = () => { const p = zone && !zone.matches('.carte') && piece(zone); zone = null; if (p) reposer(p); };
  document.addEventListener('pointerover', e => { if (e.pointerType !== 'mouse') return; const z = de(e); if (z === zone) return; quitter(); zone = z; x0 = e.clientX; y0 = e.clientY; if (z && !z.matches('.carte')) { const p = piece(z); if (p) void ranimer(p); } }, { passive: true });
  document.documentElement.addEventListener('pointerleave', quitter);
  document.addEventListener('pointermove', e => { if (!ici || ici.fin > 0) return; const b = ici.o.querySelector('img')!.getBoundingClientRect(), c = cadre(ici.o), k = b.width / ici.o.offsetWidth || 1, l = c.l * k; ici.m.main((e.clientX - b.left - c.x * k) / l, (e.clientY - b.top - c.y * k) / l, (e.clientX - x0) / l, (e.clientY - y0) / l); x0 = e.clientX; y0 = e.clientY; }, { passive: true });
  /* au doigt : seulement sur la fiche et au comptoir, là où toucher veut dire regarder */
  document.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse') return; const z = (e.target as Element).closest<HTMLElement>('.fiche__vue, .pose'), p = z && piece(z); if (!p) return; x0 = e.clientX; y0 = e.clientY; void ranimer(p, { auto: 2.4 }); }, { passive: true });
}
