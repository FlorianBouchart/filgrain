/**
 * « Le sac, lui, ne change pas. » Le Double reste au milieu ; on défile, trois personnes viennent le porter l'une après l'autre.
 * Chaque personne efface le jour d'avant et laisse le sien derrière elle : c'est son ombre qui tourne la page.
 * Tout est calculé à partir d'un seul nombre, la progression : on peut remonter, s'arrêter, repartir. Les pas suivent la distance parcourue, les pieds ne glissent jamais.
 */
import { gsap, calme } from './mouvement';

interface Marcheur { n: number; foulee: number; f: Path2D[] }
interface Mot { t: string; x: number; y: number; police: string }
/** main : là où la main tient la poignée, en millimètres, sur la première image du pas */
const GENS = [{ id: 'c2', main: [214, 806] }, { id: 'a7', main: [296, 838] }, { id: 'a5', main: [-206, 806] }] as const;
const DEBUT = 0.05, ECART = 0.205, DUREE = 0.285, ENTREE = 0.37, SORTIE = 0.63;      // chaque passage : entrer, tenir, sortir
const ZOOM = [0.72, 0.9] as const, MM = 839 / 410, POIGNEE = [408, 112] as const;     // l'image du sac : 839 px pour 41 cm, la poignée à (408, 112) sur 1100
const borne = gsap.utils.clamp(0, 1), doux = gsap.parseEase('sine.inOut'), pose = gsap.parseEase('power2.inOut');

export function monterSemaine(el: HTMLElement): () => void {
  if (calme()) return () => {};
  const q = <T extends HTMLElement>(s: string) => el.querySelector<T>(s)!, cadre = q('.semaine__cadre'), toile = q<HTMLCanvasElement>('canvas'), sac = q('.semaine__sac'), bleu = q('.semaine__bleu'), textes = [...el.querySelectorAll<HTMLElement>('.semaine__etat')], repere = q('.semaine__repere'), x = toile.getContext('2d')!;
  let L = 0, H = 0, d = 1, k = 0, bx = 0, by = 0, K = 0, BX = 0, BY = 0, base = 1, mots: Mot[][] = [], gens: (Marcheur | null)[] = [], vivant = true, tenu = -1;
  const s = { p: 0, angle: 0 };
  const mesurer = () => {
    L = cadre.clientWidth; H = cadre.clientHeight; d = Math.min(devicePixelRatio || 1, 2); toile.width = Math.round(L * d); toile.height = Math.round(H * d);
    const c = cadre.getBoundingClientRect(), z = repere.getBoundingClientRect(), etroit = L < 900, haut = etroit ? 64 : 84, bas = etroit ? 74 : 26;
    k = (H - haut - bas) / 1440; bx = etroit ? L * 0.6 : L * 0.66; by = haut + 1040 * k;                                                // de loin : la tête sous l'en-tête, le bas du sac au bas de l'écran
    K = Math.min(z.width / 500, z.height / 440); BX = z.left - c.left + z.width / 2 - 26 * K; BY = z.top - c.top + (z.height - 430 * K) / 2;   // de près : le sac remplit sa place
    base = (1100 / MM) * Math.max(K, k); sac.style.width = sac.style.height = base + 'px'; sac.style.transformOrigin = `${(POIGNEE[0] / 11).toFixed(2)}% ${(POIGNEE[1] / 11).toFixed(2)}%`;
    mots = textes.map(t => lireMots(t, c)); dessiner();
  };
  const dessiner = () => {
    const z = pose(borne((s.p - ZOOM[0]) / (ZOOM[1] - ZOOM[0]))), kk = k + (K - k) * z, hx = bx + (BX - bx) * z, hy = by + (BY - by) * z;
    sac.style.transform = `translate3d(${(hx - base * POIGNEE[0] / 1100).toFixed(2)}px,${(hy - base * POIGNEE[1] / 1100).toFixed(2)}px,0) rotate(${s.angle.toFixed(2)}deg) scale(${(kk / Math.max(K, k)).toFixed(4)})`;
    bleu.style.transform = `translate3d(${(Math.sin(z * Math.PI) * 4.2).toFixed(2)}%,${(Math.sin(z * Math.PI) * 2.8).toFixed(2)}%,0)`;       // en s'approchant, le compartiment bleu sort un peu, puis revient
    x.setTransform(d, 0, 0, d, 0, 0); x.clearRect(0, 0, L, H); x.fillStyle = '#1b4fb6';
    let etat = 0, couture = -1e4, prend = -1;
    GENS.forEach((g, i) => {
      const t = (s.p - DEBUT - i * ECART) / DUREE; if (t >= ENTREE) etat = i + 1; if (t <= 0 || t >= 1) return;
      const u = t < ENTREE ? -(1 - doux(t / ENTREE)) : t < SORTIE ? 0 : doux((t - SORTIE) / (1 - SORTIE)), large = 560 * k, va = u < 0 ? u * (bx + large) : u * (L - bx + large), X = bx - g.main[0] * k + va, m = gens[i];
      if (t < ENTREE) { etat = i + 1; couture = X; } if (u === 0) prend = i;
      if (!m) return; const pas = Math.floor((va / (m.foulee * k)) * m.n), f = m.f[((pas % m.n) + m.n) % m.n];
      x.save(); x.translate(X, by + g.main[1] * k); x.scale(k, -k); x.fill(f, 'evenodd'); x.restore();
    });
    if (prend !== tenu) { if (Math.abs(prend - tenu) === 1 || prend === -1 || tenu === -1) gsap.fromTo(s, { angle: prend === -1 ? -2.4 : 2.4 }, { angle: 0, duration: 1.3, ease: 'elastic.out(1.1, .38)', overwrite: 'auto', onUpdate: dessinerSac }); tenu = prend; }   // on prend le sac, on le repose : il balance un instant
    const fin = borne((s.p - 0.8) / 0.08), entre = couture > -9e3;
    textes.forEach((t, i) => {
      const derniere = i === textes.length - 1, a = derniere ? fin : i === etat ? 1 - borne((s.p - 0.72) / 0.05) : entre && i === etat - 1 ? 1 : 0, g = t.offsetLeft;
      t.style.opacity = a.toFixed(3); t.style.visibility = a > 0 ? 'visible' : 'hidden'; t.inert = derniere ? fin < 0.5 : false; if (derniere) t.style.transform = `translate3d(${(-14 * (1 - fin)).toFixed(1)}px,${(-12 * (1 - fin)).toFixed(1)}px,0)`;
      t.style.clipPath = !entre || derniere ? '' : i === etat ? `inset(-20px ${Math.max(-20, t.offsetWidth - (couture - g)).toFixed(1)}px -20px -20px)` : `inset(-20px -20px -20px ${Math.max(-20, couture - g).toFixed(1)}px)`;
      if (a > 0 && !derniere) ecrire(mots[i], a, !entre ? null : i === etat ? [-20, couture] : [couture, L]);
    });
  };
  const dessinerSac = () => dessiner();
  /** Les mots, en craie, là où l'ombre les couvre. */
  const ecrire = (liste: Mot[] | undefined, a: number, coupe: [number, number] | null) => {
    if (!liste) return; x.save(); x.globalCompositeOperation = 'source-atop'; x.globalAlpha = a; x.fillStyle = '#efe9dd'; x.textBaseline = 'alphabetic';
    if (coupe) { x.beginPath(); x.rect(coupe[0], 0, Math.max(0, coupe[1] - coupe[0]), H); x.clip(); }
    for (const m of liste) { x.font = m.police; x.fillText(m.t, m.x, m.y); } x.restore();
  };
  mesurer();
  const ctx = gsap.context(() => { gsap.fromTo(s, { p: 0 }, { p: 1, ease: 'none', immediateRender: false, scrollTrigger: { trigger: el, start: 'top top', end: 'bottom bottom', scrub: 0.25 }, onUpdate: dessiner }); }, el);
  /* les trois personnes se chargent quand on approche */
  const oeil = new IntersectionObserver(([e]) => { if (!e.isIntersecting) return; oeil.disconnect(); void (async () => { for (const [i, g] of GENS.entries()) { const m = await window.Ombre.charger(g.id).catch(() => null); if (!vivant) return; gens[i] = m; await new Promise(r => setTimeout(r, 60)); } dessiner(); })(); }, { rootMargin: '140% 0px' }); oeil.observe(el);
  let l0 = innerWidth, h0 = innerHeight; const taille = () => { if (innerWidth === l0 && Math.abs(innerHeight - h0) < 120) return; l0 = innerWidth; h0 = innerHeight; mesurer(); }; addEventListener('resize', taille); void document.fonts.ready.then(() => { if (vivant) mesurer(); });
  return () => { vivant = false; oeil.disconnect(); removeEventListener('resize', taille); gsap.killTweensOf(s); ctx.revert(); textes.forEach(t => { t.removeAttribute('style'); t.inert = false; }); sac.removeAttribute('style'); bleu.removeAttribute('style'); };
}

/** La place exacte de chaque mot dans le cadre, au repos. */
function lireMots(el: HTMLElement, cadre: DOMRect): Mot[] {
  const out: Mot[] = [], it = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), mesure = document.createElement('canvas').getContext('2d')!, avant = [el.style.transform, el.style.clipPath]; el.style.transform = '';
  for (let n: Node | null; (n = it.nextNode());) {
    const p = n.parentElement!, st = getComputedStyle(p), police = `${st.fontWeight} ${st.fontSize} ${st.fontFamily}`, re = /\S+/g; let m: RegExpExecArray | null; mesure.font = police;
    while ((m = re.exec((n as Text).data))) { const r = document.createRange(); r.setStart(n, m.index); r.setEnd(n, m.index + m[0].length); const b = r.getBoundingClientRect(); if (!b.width) continue; const t = st.textTransform === 'uppercase' ? m[0].toUpperCase() : m[0], f = mesure.measureText(t); out.push({ t, x: b.left - cadre.left, y: b.top - cadre.top + (b.height - f.fontBoundingBoxAscent - f.fontBoundingBoxDescent) / 2 + f.fontBoundingBoxAscent, police }); }
  }
  [el.style.transform, el.style.clipPath] = avant; return out;
}
