/** Un seul panier pour les deux côtés. L'ombre de la pièce s'en va dans le panier, la pièce reste au mur. */
import { gsap, calme, defilement } from './mouvement';
import { fichier, lien } from './adresse';
import { preparerPiece } from './emporter';
import { catalogue, piece, prix, type Piece } from './pieces';

const CLE = 'filgrain:panier'; type Ligne = { id: string; n: number };
let lignes: Ligne[] = []; try { lignes = JSON.parse(localStorage.getItem(CLE) ?? '[]'); } catch { lignes = []; }
const garder = () => { try { localStorage.setItem(CLE, JSON.stringify(lignes)); } catch { /* tant pis */ } };
const total = () => lignes.reduce((s, l) => s + l.n, 0); export const nombre = total;
/** L'ombre du visiteur le sait : elle repart avec un sac, ou le repose. */
const dire = (plus: boolean) => { document.dispatchEvent(new CustomEvent('filgrain:panier', { detail: { n: total(), plus } })); setTimeout(accorder, plus && !calme() ? 520 : 0); };
/** Le même bouton mène jusqu'au bout : « Ajouter », puis, une fois la pièce dedans, « Voir le panier ». */
export function accorder() {
  for (const b of document.querySelectorAll<HTMLElement>('main button[data-ajouter], .achat button[data-ajouter]')) {
    const p = piece(b.dataset.ajouter!)!, dedans = lignes.some(l => l.id === p.id), avant = (b.dataset.texte ??= b.textContent!.trim()), t = dedans ? 'Voir le panier' : avant; if (b.textContent !== t) b.textContent = t; b.toggleAttribute('data-dedans', dedans);
    if (dedans) b.setAttribute('aria-label', `Voir le panier : ${p.nom} y est`); else b.setAttribute('aria-label', `${avant} : ${p.nom}`);
  }
}
const D = document, boite = () => D.querySelector<HTMLDialogElement>('dialog.panier')!, bouton = () => D.querySelector<HTMLElement>('.panier-bouton')!, annonce = (t: string) => { D.querySelector('.annonce')!.textContent = t; };

export function dessiner() {
  const n = total(), c = bouton().querySelector('.panier-nombre')!; c.textContent = String(n); bouton().setAttribute('aria-label', n ? `Panier, ${n} article${n > 1 ? 's' : ''}` : 'Panier, vide');
  const groupe = (m: 'fil' | 'grain') => { const L = lignes.filter(l => piece(l.id)?.monde === m); return L.length ? `<section class="panier__cote panier__cote--${m}"><h3>${m === 'fil' ? 'Accessoires' : 'Café'}</h3><ul>${L.map(l => ligne(piece(l.id)!, l.n)).join('')}</ul></section>` : ''; };
  const ligne = (p: Piece, k: number) => `<li data-id="${p.id}"><img src="${fichier(`/img/${p.id}.webp`)}" alt="" width="72" height="90"><div><b>${p.nom}</b><span>${prix(p)}</span><div class="quantite"><button type="button" data-moins aria-label="Retirer un exemplaire de ${p.nom}">−</button><output>${k}</output><button type="button" data-plus aria-label="Ajouter un exemplaire de ${p.nom}">+</button></div></div></li>`;
  boite().querySelector('.panier__corps')!.innerHTML = n ? groupe('fil') + groupe('grain') : `<p class="panier__vide">Rien pour l’instant.</p><p class="panier__portes"><a class="bouton" href="${lien('/fil')}">Voir les accessoires</a><a class="bouton" href="${lien('/grain')}">Voir le café</a></p>`;
  boite().querySelector<HTMLElement>('.panier__pied')!.hidden = !n;
}
/** La pièce telle qu'on la voit en ce moment, dans une scène ou sur sa fiche : c'est de là que part son ombre. */
const montree = (id: string) => [...D.querySelectorAll<HTMLElement>(`main [data-piece="${id}"]`)].find(o => { const r = o.getBoundingClientRect(); return o.checkVisibility({ visibilityProperty: true }) && r.width > 0 && r.bottom > 0 && r.top < innerHeight; });
export function ajouter(id: string) {
  const l = lignes.find(x => x.id === id); if (l) l.n++; else lignes.push({ id, n: 1 }); garder(); dire(true); annonce(`${piece(id)!.nom} est dans le panier.`);
  const o = montree(id); if (o) preparerPiece(o); const ombre = o?.querySelector<HTMLElement>('.objet__ombre');
  if (!o || !ombre || calme()) { dessiner(); return; }
  const r = ombre.getBoundingClientRect(), b = bouton().getBoundingClientRect(), v = ombre.cloneNode() as HTMLElement, st = getComputedStyle(ombre), forme = st.getPropertyValue('--img'), pos = st.getPropertyValue('--pos');
  v.className = 'envol'; v.style.cssText = `left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px;background:${st.backgroundColor}`; D.body.append(v);
  /* L'ombre sort de derrière la pièce, elle ne passe jamais devant : tant qu'elles se chevauchent, on retire de l'ombre la forme de la pièce. */
  const i = o.querySelector('img')!, a = i.getBoundingClientRect(), k0 = Number(i.getAttribute('width')) / Number(i.getAttribute('height')), il = Math.min(a.width, a.height * k0), ih = il / k0;
  const ix = a.left + (a.width - il) / 2 - r.left, iy = a.top + (o.classList.contains('objet--pose') ? a.height - ih : 0) - r.top, cx = r.width / 2, cy = r.height / 2, s = { x: 0, y: 0, k: 1 };
  const peindre = () => {
    v.style.transform = `translate3d(${s.x.toFixed(1)}px,${s.y.toFixed(1)}px,0) scale(${s.k.toFixed(4)})`;
    const X = cx + (ix - cx - s.x) / s.k, Y = cy + (iy - cy - s.y) / s.k, L = il / s.k, H = ih / s.k, loin = X > r.width || X + L < 0 || Y > r.height || Y + H < 0;   // la pièce, vue depuis l'ombre qui s'en va
    v.style.mask = loin ? `${forme} ${pos} / contain no-repeat` : `${forme} ${pos} / contain no-repeat subtract, ${forme} ${X.toFixed(1)}px ${Y.toFixed(1)}px / ${L.toFixed(1)}px ${H.toFixed(1)}px no-repeat`;
  };
  peindre();
  gsap.timeline({ onUpdate: peindre, onComplete() { v.remove(); dessiner(); gsap.fromTo(bouton().querySelector('.panier-nombre'), { y: -9, scale: 1.5 }, { y: 0, scale: 1, duration: 0.45, ease: 'back.out(3)' }); } })
    .to(s, { x: b.left + b.width / 2 - (r.left + cx), duration: 0.72, ease: 'power1.inOut' }, 0).to(s, { y: b.top + b.height / 2 - (r.top + cy), duration: 0.72, ease: 'power2.in' }, 0).to(s, { k: 30 / Math.max(r.width, r.height), duration: 0.72, ease: 'power2.in' }, 0)
    .fromTo(ombre, { scale: 0.86, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.5, ease: 'power3.out', clearProps: 'scale,opacity' }, 0.34);   // une nouvelle ombre se forme derrière la pièce
}
/** À appeler une seule fois : la boîte reste dans la page d'une adresse à l'autre. */
export function brancherPanier() {
  const d = boite();
  const ouvrir = () => { dessiner(); d.showModal(); defilement.bloquer(); if (!calme()) gsap.fromTo(d, { xPercent: 104 }, { xPercent: 0, duration: 0.5, ease: 'power3.out' }); };
  const fermer = () => { const f = () => { d.close(); }; if (calme()) f(); else gsap.to(d, { xPercent: 104, duration: 0.32, ease: 'power2.in', onComplete: f }); };
  d.addEventListener('close', () => defilement.liberer()); d.addEventListener('cancel', e => { e.preventDefault(); fermer(); });
  D.addEventListener('click', e => { if ((e.target as HTMLElement).closest('.panier-bouton')) ouvrir(); });
  d.addEventListener('click', e => {
    const t = e.target as HTMLElement; if (t === d || t.closest('[data-fermer]')) return fermer(); if (t.closest('a')) return fermer();
    const li = t.closest<HTMLElement>('li[data-id]'); if (!li) return; const l = lignes.find(x => x.id === li.dataset.id)!;
    if (t.closest('[data-plus]')) l.n++; else if (t.closest('[data-moins]')) l.n--; else return; lignes = lignes.filter(x => x.n > 0); garder(); dire(false); dessiner();
  });
  D.addEventListener('click', e => { const b = (e.target as HTMLElement).closest<HTMLElement>('[data-ajouter]'); if (!b) return; if (b.dataset.dedans !== undefined) ouvrir(); else if (!lignes.some(l => l.id === b.dataset.ajouter)) ajouter(b.dataset.ajouter!); });   // deux clics de suite n'en ajoutent pas deux
  lignes = lignes.filter(l => catalogue().some(p => p.id === l.id)); dessiner(); accorder();
}
