/* ombre.js : le moteur des ombres Filgrain.
   Aucune dépendance. Les silhouettes sont dans ombres/<id>.json : 24 images d'un cycle de marche,
   en millimètres, y vers le haut, pieds à y = 0, regard vers la droite.

   Ce que le fichier fournit :
   Ombre.passage(o)  la transition entre deux pages : quelqu'un passe devant la lampe, l'écran devient bleu
   Ombre.foule(c,o)  la foule qui marche en bas de page
   Ombre.attente(c)  une personne qui marche sur place, pour les chargements
   Ombre.soleil(el)  l'ombre du logo tourne avec l'heure du visiteur */
(function () {
  let BLEU = '#1b4fb6'; const CRAIE = '#efe9dd';

  // Le casting. La répartition est une règle de la marque : 50 % africains, 35 % caucasiens, 15 % autres origines.
  const CAST = {
    a: ['a1', 'a2', 'a3', 'a4', 'a5', 'a6', 'a7', 'a8', 'a9', 'a10'],
    c: ['c1', 'c2', 'c3', 'c4', 'c5', 'c6', 'c7'],
    o: ['o1', 'o2', 'o3']
  };
  const POIDS = [['a', .50], ['c', .35], ['o', .15]];
  const TOUS = [...CAST.a, ...CAST.c, ...CAST.o];

  const calme = matchMedia('(prefers-reduced-motion: reduce)');
  const borne = (x, a, b) => Math.min(b, Math.max(a, x));
  const mel = (a, b, t) => a + (b - a) * t;
  const memoire = new Map();
  let dossier = 'ombres/';

  // Une silhouette : contours en entiers relatifs -> Path2D prêts à dessiner
  function tracer(anneaux) {
    const p = new Path2D();
    for (const r of anneaux) {
      let x = r[0], y = r[1];
      p.moveTo(x, y);
      for (let i = 2; i < r.length; i += 2) { x += r[i]; y += r[i + 1]; p.lineTo(x, y); }
      p.closePath();
    }
    return p;
  }
  function charger(id) {
    if (!memoire.has(id)) memoire.set(id, fetch(dossier + id + '.json')
      .then(r => { if (!r.ok) throw new Error(id); return r.json(); })
      .then(j => ({ id, n: j.n, foulee: j.foulee * 10, taille: j.taille * 10, f: j.f.map(tracer) }))
      .catch(e => { memoire.delete(id); throw e; }));
    return memoire.get(id);
  }

  // Tire n personnes différentes en respectant la répartition
  function tirer(n, sauf = []) {
    const pris = new Set(sauf), out = [];
    while (out.length < n && pris.size < TOUS.length) {
      let r = Math.random(), g = 'a';
      for (const [k, p] of POIDS) { g = k; if ((r -= p) < 0) break; }
      const libre = CAST[g].filter(i => !pris.has(i));
      const id = (libre.length ? libre : TOUS.filter(i => !pris.has(i)))[Math.floor(Math.random() * (libre.length || TOUS.length - pris.size))];
      pris.add(id); out.push(id);
    }
    return out;
  }

  // Prépare un canvas net sur les écrans denses (2 au plus, pour rester fluide)
  function ajuster(c) {
    const d = Math.min(devicePixelRatio || 1, 2), w = c.clientWidth, h = c.clientHeight;
    if (c.width !== Math.round(w * d) || c.height !== Math.round(h * d)) { c.width = Math.round(w * d); c.height = Math.round(h * d); }
    const x = c.getContext('2d'); x.setTransform(d, 0, 0, d, 0, 0); return [x, w, h];
  }
  function poser(x, perso, image, X, Y, k, sens = 1) {
    x.save(); x.translate(X, Y); x.scale(k * sens, -k); x.fill(perso.f[((image % perso.n) + perso.n) % perso.n], 'evenodd'); x.restore();
  }

  /* ------------------------------------------------------------------ le passage
     Quelqu'un entre par le côté, s'approche de la lampe : son ombre grandit jusqu'à couvrir l'écran.
     Tout est bleu : on change la page. Puis la personne s'éloigne et découvre la nouvelle page.
     Sur téléphone une personne suffit ; sur un écran large elles passent à plusieurs, côte à côte. */
  const CADENCE = 1080;            // un cycle de marche, en ms
  const ENTREE = 780, PLEIN = 120, SORTIE = 840;   // 1,7 s les trois premières fois, puis plus vite
  const ATTENTE_MAX = 8000;        // le bleu ne tient jamais plus longtemps, même si la page ne répond pas
  const PATIENCE = 500;            // au-delà, une petite personne en craie marche sur le bleu : on sait que ça charge
  const PRESSE = .68;              // à partir du quatrième passage de la visite
  const FENETRE = 540;             // hauteur du buste (mm) qui doit remplir la hauteur de l'écran
  const LARGEUR = 265;             // largeur utile d'un buste (mm)
  let toile, occupe = false, equipe = null, compte = 0, vitesse = 1;
  // on touche l'écran ou une touche pendant le passage : il se termine tout de suite
  for (const e of ['pointerdown', 'keydown', 'wheel']) addEventListener(e, () => { if (occupe) vitesse = 4; }, { capture: true, passive: true });

  function preparer() {            // à appeler quand la page est au repos : les prochains passants sont prêts
    const n = combien(); if (equipe && equipe.length === n) return equipe.p;
    const ids = tirer(n); equipe = ids; equipe.p = Promise.all(ids.map(charger)).catch(() => null); return equipe.p;
  }
  const combien = () => borne(Math.ceil((innerWidth / innerHeight * FENETRE - 40) / LARGEUR), 1, 7);

  // Les mots d'un titre, à leur place exacte : ils sont redessinés en craie là où l'ombre les couvre
  function mots(el) {
    if (!el) return [];
    const out = [], st = getComputedStyle(el), police = `${st.fontStyle} ${st.fontWeight} ${st.fontSize} ${st.fontFamily}`;
    const it = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    for (let n; (n = it.nextNode());) {
      const re = /\S+/g; let m;
      while ((m = re.exec(n.data))) {
        const r = document.createRange(); r.setStart(n, m.index); r.setEnd(n, m.index + m[0].length);
        const b = r.getBoundingClientRect(); if (b.width) out.push({ t: st.textTransform === 'uppercase' ? m[0].toUpperCase() : m[0], x: b.left, y: b.top, police });
      }
    }
    return out;
  }
  function ecrire(x, liste, alpha) {
    if (!liste.length || alpha <= 0) return;
    x.save(); x.globalCompositeOperation = 'source-atop'; x.globalAlpha = alpha; x.fillStyle = CRAIE; x.textBaseline = 'alphabetic';
    for (const m of liste) { x.font = m.police; const a = x.measureText(m.t).fontBoundingBoxAscent || parseFloat(m.police.match(/([\d.]+)px/)[1]) * .8; x.fillText(m.t, m.x, m.y + a); }
    x.restore();
  }

  async function passage({ sens = 1, changer, avant = null, apres = null } = {}) {
    if (occupe) return false;
    occupe = true;
    toile = document.querySelector('canvas.passage');                 // déjà dans la page (mise en page persistante) ou créée ici
    if (!toile) { toile = document.createElement('canvas'); toile.className = 'passage'; toile.setAttribute('aria-hidden', 'true'); document.body.append(toile); }
    vitesse = 1;
    const gens = calme.matches ? null : await preparer();
    toile.hidden = false;
    if (!gens) {                   // mouvement réduit, ou silhouettes absentes : un simple fondu bleu
      toile.style.cssText = `background:${BLEU};opacity:0;transition:opacity .16s`; void toile.offsetWidth; toile.style.opacity = 1;
      await pause(180); await changer(); toile.style.opacity = 0; await pause(180); fin(); return true;
    }
    toile.style.cssText = '';
    const n = gens.length, t0 = performance.now(), titre0 = mots(avant && avant()), v = ++compte > 3 ? PRESSE : 1;
    const scene = (p, dehors, titre, alphaTitre, now) => {
      const [x, W, H] = ajuster(toile);
      // de loin on voit la personne entière ; de près son buste remplit l'écran
      const k0 = Math.min(H * .88, W * 1.6) / 1800, k1 = Math.max(H / FENETRE, W / (n * LARGEUR)) * 1.04;
      const g = Math.pow(p, 2.7), k = k0 * Math.pow(k1 / k0, g);
      const bas = H / 2 + mel(H / 2 / k0, 1115, Math.min(1, g * 1.6)) * k;      // d'abord les pieds au sol, puis le buste au centre
      const ecart = mel(620, LARGEUR, g), large = ((n - 1) / 2 * ecart + 560) * k0, dir = dehors ? sens : -sens;
      const cx = W / 2 + dir * (W / 2 + large) * (1 - Math.pow(p, .92));
      x.clearRect(0, 0, W, H); x.fillStyle = BLEU;
      const img = (now - t0) / CADENCE;
      gens.forEach((m, i) => { const d = (i - (n - 1) / 2) * ecart * k, ph = img + i * .37; poser(x, m, Math.floor(ph * m.n), cx + d, bas + (i % 2 ? 26 : 0) * k, k, sens); });
      if (p > .93) { x.globalAlpha = borne((p - .93) / .06, 0, 1); x.fillRect(0, 0, W, H); x.globalAlpha = 1; }
      ecrire(x, titre, alphaTitre);
    };
    // 1. elle s'approche de la lampe
    await animer(ENTREE * v, (u, now) => scene(u, false, titre0, 1 - borne((u - .82) / .16, 0, 1), now));
    // 2. tout est bleu : on change la page, on attend qu'elle soit prête
    let pret = false, fini = false; const t1 = performance.now();
    Promise.race([Promise.resolve().then(changer).then(() => { pret = true; }), pause(ATTENTE_MAX)]).catch(() => {}).then(() => { fini = true; });
    const attend = (now, a) => {   // en craie, au milieu du bleu : la première des personnes qui viennent de passer
      a *= borne((now - t1 - PATIENCE) / 260, 0, 1); if (a <= 0) return;
      const [x, W, H] = ajuster(toile), k = H * .2 / 1800; x.save(); x.globalAlpha = a; x.fillStyle = CRAIE; poser(x, gens[0], Math.floor((now - t0) / CADENCE * gens[0].n), W / 2, H * .6, k, sens); x.restore();
    };
    await new Promise(r => { const pas = now => { if (fini) return r(); scene(1, true, [], 0, now); attend(now, 1); requestAnimationFrame(pas); }; requestAnimationFrame(pas); });
    const titre1 = mots(apres && apres()), t2 = performance.now();
    await animer(PLEIN * v, (u, now) => { scene(1, true, titre1, u, now); if (t2 - t1 > PATIENCE) attend(now, 1 - u); });
    // 3. elle s'éloigne et découvre la nouvelle page
    await animer(SORTIE * v, (u, now) => scene(1 - u, true, titre1, 1, now));
    fin(); return pret;
  }
  function fin() { toile.hidden = true; occupe = false; equipe = null; (window.requestIdleCallback || setTimeout)(() => { if (!calme.matches) preparer(); }); }
  const pause = ms => new Promise(r => setTimeout(r, ms));
  function animer(duree, f) {
    return new Promise(r => { let av, u = 0; const pas = t => { u = borne(u + (t - (av ?? t)) / duree * vitesse, 0, 1); av = t; f(u, performance.now()); u < 1 ? requestAnimationFrame(pas) : r(); }; requestAnimationFrame(pas); });
  }

  /* ------------------------------------------------------------------ la foule
     Les vingt personnes du casting se croisent. Dessinée seulement quand elle est visible. */
  async function foule(c, { rythme = 1, serre = 1 } = {}) {
    const gens = (await Promise.all(melanger(TOUS).map(i => charger(i).catch(() => null)))).filter(Boolean); if (!gens.length) return;
    let vu = false, t = 0, av = 0, marche = true;
    const P = gens.map((m, i) => ({ m, s: i % 3 === 1 ? -1 : 1, x: i, ph: Math.random(), pas: .9 + Math.random() * .22 }));
    const dess = () => {
      const [x, W, H] = ajuster(c), k = H * .93 / 1900, tour = Math.max(W / k + 1500, gens.length * 560 / serre); x.clearRect(0, 0, W, H); x.fillStyle = BLEU;
      for (const p of P) {
        const v = p.m.foulee / CADENCE * p.pas, X = ((p.x * tour / P.length + p.s * v * t) % tour + tour) % tour - 750;
        if (X * k > W + 700 * k) continue; poser(x, p.m, Math.floor((p.ph + t / CADENCE * p.pas) * p.m.n), X * k, H * .985, k, p.s);
      }
    };
    const pas = now => { if (!vu || !marche) return; t += Math.min(now - (av || now), 60) * rythme; av = now; dess(); requestAnimationFrame(pas); };
    const oeil = new IntersectionObserver(e => { const v = e[0].isIntersecting; const part = v && !vu; vu = v; if (part && marche && !calme.matches) { av = 0; requestAnimationFrame(pas); } if (v) dess(); }); oeil.observe(c);
    addEventListener('resize', dess); t = 4000; dess();
    return { marcher(o) { const part = o && !marche; marche = o; if (part && vu) { av = 0; requestAnimationFrame(pas); } } };   // pour le bouton « Arrêter la foule »
  }
  const melanger = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

  /* ------------------------------------------------------------------ l'attente : elle marche sur place */
  async function attente(c, id = tirer(1)[0]) {
    const m = await charger(id); let on = true;
    const pas = now => { if (!on || !c.isConnected) return; const [x, W, H] = ajuster(c); x.clearRect(0, 0, W, H); x.fillStyle = BLEU; poser(x, m, calme.matches ? 4 : Math.floor(now / CADENCE * m.n), W / 2, H * .985, H * .95 / 1900); if (!calme.matches) requestAnimationFrame(pas); };
    requestAnimationFrame(pas); return () => { on = false; };
  }

  /* ------------------------------------------------------------------ le soleil
     L'ombre du logo suit l'heure du visiteur : longue vers la droite le matin, courte à midi, longue vers la gauche le soir. */
  function soleil(el, h = new Date().getHours() + new Date().getMinutes() / 60) {
    const nuit = h < 7 || h > 21, u = nuit ? 0 : (h - 7) / 14;                  // la nuit, c'est la lampe : l'angle de la marque
    const angle = nuit ? -38 : mel(-50, 50, u), haut = nuit ? 0 : Math.sin(Math.PI * borne(u, .04, .96));
    const long = nuit ? .8 : mel(1.45, .42, Math.pow(haut, .8));
    el.style.setProperty('--ombre-angle', angle.toFixed(1) + 'deg');            // ombre au sol : inclinaison
    el.style.setProperty('--ombre-long', long.toFixed(3));                       // ombre au sol : longueur
    el.style.setProperty('--ombre-x', (nuit ? .8 : -Math.sin(angle * Math.PI / 180) * 1.25).toFixed(3));   // ombre au mur : décalage
    el.style.setProperty('--ombre-y', (nuit ? .68 : mel(.5, 1, haut)).toFixed(3));
  }

  window.Ombre = { passage, foule, attente, soleil, preparer, charger, tirer, CAST, POIDS, get occupe() { return occupe; }, set dossier(d) { dossier = d; }, set couleur(c) { BLEU = c; } };
})();
