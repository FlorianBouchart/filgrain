// Le site construit, dans les cas faciles et dans les cas difficiles. npm test
import { readFileSync } from 'node:fs';
import { expect, test as base, type BrowserContext, type Page } from '@playwright/test';

/* BASE=/filgrain : les mêmes tests, avec le site dans un dossier, comme en ligne. */
const BASE = process.env.BASE ?? '', lien = (p: string) => (BASE && !p.endsWith('.html') ? `${BASE}${p.replace(/\/$/, '')}/` : BASE + p);
const placer = (p: Page) => { const aller = p.goto.bind(p); p.goto = (u, o) => aller(lien(u), o); return p; }, nouvelle = async (c: BrowserContext) => placer(await c.newPage());
const test = base.extend({ page: async ({ page }, suite) => { await suite(placer(page)); } });
const axe = readFileSync(new URL('../node_modules/axe-core/axe.min.js', import.meta.url), 'utf8');
const PAGES = ['/', '/fil', '/grain', '/fil/double', '/fil/plisse', '/fil/carre', '/grain/tasse', '/la-maison', '/questions', '/liste-d-attente', '/mentions-legales', '/404.html'];
/** La page est là et plus rien ne la couvre. */
const pret = (p: Page) => p.waitForFunction(() => document.documentElement.classList.contains('pret') && document.querySelector('canvas.passage')!.hasAttribute('hidden') && !document.querySelector('.scene[data-bouge]') && document.documentElement.dataset.intro === undefined);
const chemin = (p: Page) => new URL(p.url()).pathname.slice(BASE.length).replace(/\/$/, '') || '/';
const cliquer = (p: Page, href: string) => p.evaluate(h => ([...document.querySelectorAll<HTMLElement>(`a[href="${h}"]`)].find(a => a.getClientRects().length) ?? document.querySelector<HTMLElement>(`a[href="${h}"]`)!).click(), lien(href));
const etat = (p: Page) => p.evaluate(() => ({ monde: document.documentElement.dataset.monde, page: document.documentElement.dataset.page, focus: document.activeElement?.tagName, y: Math.round(scrollY), bloque: document.documentElement.classList.contains('bloque') }));
async function arriver(p: Page, ou: string) { await expect.poll(() => chemin(p), { timeout: 15000 }).toBe(ou); await p.waitForTimeout(60); await pret(p); await p.waitForTimeout(80); }
/** Le même, sans délai ajouté : pour mesurer une durée. */
const pret2 = async (p: Page, ou: string) => { await p.waitForFunction(h => location.pathname.replace(/\/$/, '') === h.replace(/\/$/, '') && document.documentElement.classList.contains('pret') && document.querySelector('canvas.passage')!.hasAttribute('hidden'), BASE + ou); };
const erreurs: string[] = [];
test.beforeEach(({ page }) => { erreurs.length = 0; page.on('pageerror', e => erreurs.push(String(e))); page.on('console', m => { if (m.type() === 'error') erreurs.push(m.text()); }); });

for (const [nom, viewport] of [['téléphone', { width: 390, height: 760 }], ['ordinateur', { width: 1440, height: 900 }]] as const) {
  test.describe(nom, () => {
    test.use({ viewport });
    test('les trois trajets mènent à la bonne page, titre focalisé, page libre', async ({ page }) => {
      await page.goto('/'); await pret(page); await page.waitForTimeout(2600);
      await cliquer(page, '/fil'); await arriver(page, '/fil'); expect(await etat(page)).toEqual({ monde: 'fil', page: 'fil', focus: 'H1', y: 0, bloque: false });
      await cliquer(page, '/fil/carre'); await arriver(page, '/fil/carre'); expect(await etat(page)).toMatchObject({ monde: 'fil', page: 'fiche', focus: 'H1', bloque: false });
      await cliquer(page, '/grain'); await arriver(page, '/grain'); expect(await etat(page)).toEqual({ monde: 'grain', page: 'grain', focus: 'H1', y: 0, bloque: false });
      await cliquer(page, '/'); await arriver(page, '/'); expect(await etat(page)).toMatchObject({ monde: 'mur', page: 'accueil', focus: 'H1', bloque: false });
      expect(erreurs).toEqual([]);
    });
    test('rien ne déborde', async ({ page }) => {
      for (const p of PAGES) { await page.goto(p); await pret(page); expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), p).toBeLessThanOrEqual(0); }
    });
  });
}
test('retour arrière : la bonne page, au bon endroit', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 }); await page.goto('/fil'); await pret(page);
  const y = await page.evaluate(() => { const p = document.querySelector<HTMLElement>('.etal')!; return Math.round(p.offsetTop + 300); });
  await page.evaluate(v => scrollTo(0, v), y); await page.waitForTimeout(900); await cliquer(page, '/fil/gants'); await arriver(page, '/fil/gants');
  await page.goBack(); await arriver(page, '/fil'); await page.waitForTimeout(500); expect(Math.abs((await etat(page)).y - y)).toBeLessThan(4);
});
test('la pièce touchée reste devant la transition, puis se pose exactement à sa place', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 760 }); await page.goto('/fil'); await pret(page);
  await page.waitForTimeout(900);
  // à chaque image : la pièce qui voyage, et l'écran est-il couvert ?
  await page.evaluate(() => { const S: { x: number; y: number; l: number }[] = []; (window as unknown as { S: typeof S }).S = S; const pas = () => { const v = document.querySelector('.emporte'); if (v) { const b = v.getBoundingClientRect(); S.push({ x: b.x, y: b.y, l: b.width }); } requestAnimationFrame(pas); }; pas(); });
  await cliquer(page, '/fil/carre'); await arriver(page, '/fil/carre'); await page.waitForTimeout(900);
  const r = await page.evaluate(() => { const S = (window as unknown as { S: { x: number; y: number; l: number }[] }).S, o = document.querySelector<HTMLElement>('.fiche__vue .objet')!, b = o.querySelector('img')!.getBoundingClientRect(), f = S.at(-1)!; return { n: S.length, reste: document.querySelectorAll('.emporte').length, opacite: getComputedStyle(o).opacity, ecart: Math.hypot(f.x - b.x, f.y - b.y) + Math.abs(f.l - b.width) }; });
  expect(r.n).toBeGreaterThan(20); expect(r.reste).toBe(0); expect(r.opacite).toBe('1'); expect(r.ecart).toBeLessThan(2);
});
test('le mur au clavier : chaque pièce vient à l’écran, et la barre du bas la nomme', async ({ page }) => {
  for (const viewport of [{ width: 1440, height: 900 }, { width: 390, height: 760 }]) for (const [ou, n] of [['/fil', 8], ['/grain', 3]] as const) {
    await page.setViewportSize(viewport); await page.goto(ou); await pret(page); const c = `.scene__cote--${ou.slice(1)}`; await page.waitForTimeout(500);
    for (let i = 0; i < n; i++) {
      if (i) await page.keyboard.press('Tab'); else { await page.locator(`${c} .vitrine a`).first().focus(); await page.keyboard.press('Shift+Tab'); await page.keyboard.press('Tab'); } await page.waitForTimeout(750);
      const r = await page.evaluate(q => { const a = document.activeElement!, b = a.getBoundingClientRect(), v = a.closest<HTMLElement>('.vitrine'); return { piece: v?.dataset.vitrine, choisie: document.querySelector<HTMLElement>(`${q} [data-ajouter]`)!.dataset.ajouter, dedans: (b.left + b.right) / 2 > 0 && (b.left + b.right) / 2 < innerWidth }; }, c);
      expect(r.piece, `${ou} ${i}`).toBeTruthy(); expect(r, `${ou} ${i}`).toEqual({ piece: r.piece, choisie: r.piece, dedans: true });
    }
  }
});
test('un geste pendant le trajet le termine quatre fois plus vite', async ({ page }) => {
  await page.goto('/fil'); await pret(page); const duree = async (vite: boolean, href: string) => { const t = Date.now(); await cliquer(page, href); if (vite) { await page.waitForTimeout(90); await page.keyboard.press('Shift'); } await pret2(page, href); return Date.now() - t; };
  const lent = await duree(false, '/grain'); await page.waitForTimeout(300); const vite = await duree(true, '/fil'); expect(vite).toBeLessThan(lent - 300);
});
const glisser = async (p: Page, dx: number) => { const c = await p.context().newCDPSession(p), x0 = 195 - dx / 2, y = 330; await c.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x0, y }] }); for (let i = 1; i <= 12; i++) { await c.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x0 + dx * i / 12, y }] }); await p.waitForTimeout(16); } await c.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await p.waitForTimeout(1600); };
const mur = (p: Page, m: string) => p.evaluate(q => new DOMMatrix(getComputedStyle(document.querySelector(`.scene__cote--${q} .scene__decor`)!).transform).e, m);
test('au téléphone : on longe le mur du doigt, la barre suit, un appui ajoute, et on retrouve sa place', async ({ browser }) => {
  const c = await browser.newContext({ viewport: { width: 390, height: 760 }, isMobile: true, hasTouch: true }), p = await nouvelle(c); await p.goto('/fil'); await pret(p); await p.waitForTimeout(600); const a = await mur(p, 'fil'), avant = await p.locator('.scene__cote--fil .caisse__nom b').textContent();
  await glisser(p, -280); const x = await mur(p, 'fil'); expect(x).toBeLessThan(a - 200); expect(chemin(p)).toBe('/fil'); const nom = (await p.locator('.scene__cote--fil .caisse__nom b').textContent())!; expect(nom).not.toBe(avant);
  const b = p.locator('.scene__cote--fil .caisse button'); await b.tap(); await expect(p.locator('.panier-nombre')).toHaveText('1'); await expect(b).toHaveText('Voir le panier');
  await p.locator('.scene__cote--fil .caisse__nom').tap(); await expect.poll(() => chemin(p)).not.toBe('/fil'); await arriver(p, chemin(p)); await expect(p.locator('main h1')).toHaveText(nom); await p.goBack(); await arriver(p, '/fil'); await p.waitForTimeout(400); expect(Math.abs((await mur(p, 'fil')) - x)).toBeLessThan(3); await c.close();
});
test('retour arrière : l’ancienne page ne saute pas avant d’être couverte', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 }); await page.goto('/fil'); await pret(page); await page.evaluate(() => scrollTo(0, document.querySelector<HTMLElement>('.etal')!.offsetTop + 300)); await page.waitForTimeout(900);
  await cliquer(page, '/fil/gants'); await arriver(page, '/fil/gants');
  await page.evaluate(() => { const w = window as unknown as { sauts: number }; w.sauts = 0; const f = () => { w.sauts++; }; addEventListener('scroll', f); document.addEventListener('astro:before-swap', () => removeEventListener('scroll', f), { once: true }); });
  await page.goBack(); await arriver(page, '/fil'); expect(await page.evaluate(() => (window as unknown as { sauts: number }).sauts)).toBe(0);
});
test('première page : un texte déjà montré ne disparaît jamais, et rien n’élargit la page', async ({ page, browserName }) => {
  await page.setViewportSize({ width: 390, height: 760 }); if (browserName === 'chromium') await (await page.context().newCDPSession(page)).send('Emulation.setCPUThrottlingRate', { rate: 4 });
  await page.addInitScript(() => { const w = window as unknown as { R: { chute: number; large: number } }; w.R = { chute: 0, large: 0 }; const vu = new Map<Element, number>(); const pas = () => { document.querySelectorAll('.fiche h1, .fiche__bloc').forEach(e => { const o = Number(getComputedStyle(e).opacity); w.R.chute = Math.max(w.R.chute, (vu.get(e) ?? 0) - o); vu.set(e, Math.max(vu.get(e) ?? 0, o)); }); if (document.documentElement) w.R.large = Math.max(w.R.large, document.documentElement.scrollWidth - innerWidth); requestAnimationFrame(pas); }; requestAnimationFrame(pas); });
  await page.goto('/fil/double'); await pret(page); await page.waitForTimeout(1800); expect(await page.evaluate(() => (window as unknown as { R: { chute: number; large: number } }).R)).toEqual({ chute: 0, large: 0 });
});
test('au téléphone, le prix et le bouton se voient sans défiler', async ({ page }) => {
  for (const [width, height] of [[360, 740], [390, 760], [430, 860]]) for (const p of ['/fil/double', '/fil/carre', '/fil/lunettes', '/fil/echarpe', '/grain/tasse', '/grain/boite']) {
    await page.setViewportSize({ width, height }); await page.goto(p); await pret(page); await page.waitForTimeout(700);
    expect(await page.evaluate(() => document.querySelector('.fiche__achat')!.getBoundingClientRect().bottom - innerHeight), `${p} ${width}x${height}`).toBeLessThan(0);
  }
});
test('deux liens touchés à 200 ms : le deuxième gagne', async ({ page }) => {
  await page.goto('/fil'); await pret(page); await cliquer(page, '/fil/carre'); await page.waitForTimeout(200); await cliquer(page, '/fil/gants');
  await arriver(page, '/fil/gants'); await expect(page.locator('main h1')).toHaveText('Les Gants');
});
test('un lien touché pendant la fin de la transition', async ({ page }) => {
  await page.goto('/fil'); await pret(page); await cliquer(page, '/grain'); await expect.poll(() => chemin(page)).toBe('/grain'); await page.waitForTimeout(30); await cliquer(page, '/fil');
  await arriver(page, '/fil'); expect((await etat(page)).monde).toBe('fil');
});
test('page lente : la cloison a déjà coulissé, la boutique reste à l’écran', async ({ page }) => {
  await page.goto('/fil'); await pret(page); await page.route(/\/grain\/?(\?.*)?$/, async r => { await new Promise(f => setTimeout(f, 2200)); await r.continue(); });
  await cliquer(page, '/grain'); await page.waitForTimeout(1700); await expect(page.locator('.scene')).toBeVisible(); expect(chemin(page)).toBe('/fil'); await arriver(page, '/grain');
});
test('le téléchargement échoue : on arrive quand même', async ({ page }) => {
  await page.goto('/fil'); await pret(page); let n = 0; await page.route(/\/grain\/?(\?.*)?$/, r => (++n === 1 ? r.abort() : r.continue())); await cliquer(page, '/grain'); await arriver(page, '/grain');
});
test('dix allers-retours : aucune animation ni aucun défilement oublié', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 }); await page.goto('/fil'); await pret(page); await page.waitForTimeout(400); const compter = () => page.evaluate(() => document.querySelectorAll('.pin-spacer').length + document.querySelectorAll('.lettre').length + document.querySelectorAll('.envol').length);
  for (let i = 0; i < 5; i++) { await cliquer(page, '/grain'); await arriver(page, '/grain'); await cliquer(page, '/fil'); await arriver(page, '/fil'); }
  await page.waitForTimeout(1200); expect(await compter()).toBe(0); expect(erreurs).toEqual([]);
});
test('ajouter au panier : l’ombre part de la pièce qu’on voit, des deux côtés', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 760 });
  await page.goto('/grain'); await pret(page); await page.waitForTimeout(700); await page.click('.scene__cote--grain .caisse .bouton'); await expect(page.locator('.envol')).toHaveCount(1); await expect(page.locator('.panier-nombre')).toHaveText('1'); await expect(page.locator('.envol')).toHaveCount(0);
  await page.goto('/fil/carre'); await pret(page); await page.click('.fiche [data-ajouter]'); await expect(page.locator('.envol')).toHaveCount(1); await expect(page.locator('.panier-nombre')).toHaveText('2');
});
test('le panier garde les pièces des deux côtés, au clavier aussi', async ({ page }) => {
  await page.goto('/fil/plisse'); await pret(page); await page.click('.fiche [data-ajouter]'); await expect(page.locator('.panier-nombre')).toHaveText('1');
  await cliquer(page, '/grain'); await arriver(page, '/grain'); await expect(page.locator('.panier-nombre')).toHaveText('1');
  await page.goto('/grain/tasse'); await pret(page); await page.click('.fiche [data-ajouter]'); await expect(page.locator('.panier-nombre')).toHaveText('2');
  await page.locator('.panier-bouton').focus(); await page.keyboard.press('Enter'); await expect(page.locator('dialog.panier')).toBeVisible(); await expect(page.locator('.panier__cote--fil li')).toHaveCount(1); await expect(page.locator('.panier__cote--grain li')).toHaveCount(1);
  await page.keyboard.press('Escape'); await expect(page.locator('dialog.panier')).toBeHidden(); await expect(page.locator('.panier-bouton')).toBeFocused();
});
test('aucun bouton n’arrête les animations, et un ancien choix « Pause » ne compte plus', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('filgrain:mouvement', 'arrete'));
  for (const p of ['/', '/fil', '/grain', '/fil/double']) { await page.goto(p); await pret(page); expect(await page.evaluate(() => [...document.querySelectorAll('button')].filter(b => /pause|reprendre|animation/i.test(b.textContent + (b.getAttribute('aria-label') ?? ''))).length), p).toBe(0); expect(await page.evaluate(() => document.documentElement.dataset.mouvement), p).toBeUndefined(); }
});
test('mouvement réduit : bonne page, texte visible, rien ne bouge', async ({ browser }) => {
  const c = await browser.newContext({ reducedMotion: 'reduce', viewport: { width: 390, height: 760 } }), p = await nouvelle(c); await p.goto('/fil'); await pret(p); await expect(p.locator('.scene__cote--fil .caisse')).toBeVisible(); await p.waitForTimeout(700);
  const a = await p.screenshot(); await p.waitForTimeout(900); expect(a.equals(await p.screenshot())).toBe(true); await cliquer(p, '/grain'); await arriver(p, '/grain'); await c.close();
});
test('sans JavaScript : tout est là', async ({ browser }) => {
  const c = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 390, height: 760 } }), p = await nouvelle(c); await p.goto('/');
  await expect(p.locator('.scene__cote--fil .porte')).toBeVisible(); await p.mouse.click(60, 600); await expect.poll(() => chemin(p)).toBe('/grain'); await expect(p.locator('.scene__cote--grain .caisse')).toBeVisible(); await expect(p.locator('.rayon li')).toHaveCount(3); await p.goto('/fil'); await expect(p.locator('.scene__cote--fil .vitrine a')).toHaveCount(8); await expect(p.locator('.scene__cote--fil .caisse')).toBeVisible(); await expect(p.locator('.carte')).toHaveCount(8); await p.goto('/fil/double'); await expect(p.locator('.survous .vive__portee')).toBeVisible(); await expect(p.locator('.autres li')).toHaveCount(4); await c.close();
});
test('accessibilité : aucune erreur axe', async ({ page }) => {
  for (const p of PAGES) {
    await page.goto(p); await pret(page); await page.waitForTimeout(p === '/' ? 2600 : 1200); await page.evaluate(axe);
    // les deux côtés sont superposés pendant que la cloison coulisse : axe ne voit pas lequel est devant. Brun sur craie : 13:1 ; craie sur bois : 9:1 au moins.
    const v = await page.evaluate(sauf => (window as unknown as { axe: { run: (c: unknown, o: unknown) => Promise<{ violations: { id: string; nodes: { html: string }[] }[] }> } }).axe.run({ exclude: sauf ? [['.scene']] : [] }, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] }).then(r => r.violations.map(x => `${x.id} ${x.nodes[0].html.slice(0, 120)}`)), false);
    expect(v, p).toEqual([]);
  }
});
test('depuis une carte : la fiche s’ouvre, et le retour nous rend notre place', async ({ page }) => {
  for (const viewport of [{ width: 390, height: 760 }, { width: 1440, height: 900 }]) {
    await page.setViewportSize(viewport); await page.goto('/fil'); await pret(page); await page.waitForTimeout(700);
    await page.evaluate(() => scrollTo(0, document.querySelector<HTMLElement>('.etal')!.getBoundingClientRect().top + scrollY + 40)); await page.waitForTimeout(1500); await page.locator(`.carte a[href="${lien('/fil/carre')}"]`).scrollIntoViewIfNeeded(); await page.waitForTimeout(900); const y = (await etat(page)).y;
    await page.locator(`.carte a[href="${lien('/fil/carre')}"]`).click(); await arriver(page, '/fil/carre'); expect((await etat(page)).focus).toBe('H1'); expect(await page.locator('.emporte').count()).toBe(0);
    await page.goBack(); await arriver(page, '/fil'); await page.waitForTimeout(600); expect(Math.abs((await etat(page)).y - y)).toBeLessThan(4);
  }
  expect(erreurs).toEqual([]);
});
test('la semaine : trois personnes passent, le sac finit en grand, le bouton marche', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 }); await page.goto('/fil'); await pret(page); await page.waitForTimeout(700); const vu = new Set<string>();
  for (let i = 0; i <= 20; i++) { await page.evaluate(k => { const s = document.querySelector<HTMLElement>('.semaine')!; scrollTo(0, s.offsetTop + (s.offsetHeight - innerHeight) * k); }, i / 20); await page.waitForTimeout(330); for (const t of await page.evaluate(() => [...document.querySelectorAll<HTMLElement>('.semaine__etat')].filter(e => Number(getComputedStyle(e).opacity) > 0.9 && getComputedStyle(e).visibility === 'visible').map(e => e.querySelector('h2,h3')!.textContent!))) vu.add(t); }
  expect([...vu]).toEqual(['Une semaine, un sac', 'Mardi', 'Vendredi', 'Dimanche', 'Le Double']); await page.click('.semaine__fin .bouton'); await arriver(page, '/fil/double');
});
test('le menu : au clavier, il s’ouvre, se ferme, et mène à la pièce', async ({ page }) => {
  await page.goto('/fil'); await pret(page); await page.locator('.menu-bouton').focus(); await page.keyboard.press('Enter'); await expect(page.locator('dialog.menu')).toBeVisible(); await page.waitForTimeout(700); await page.keyboard.press('Escape'); await expect(page.locator('dialog.menu')).toBeHidden(); await expect(page.locator('.menu-bouton')).toBeFocused();
  await page.keyboard.press('Enter'); await page.waitForTimeout(700); await page.click(`.menu a[href="${lien('/fil/gants')}"]`); await arriver(page, '/fil/gants'); expect((await etat(page)).bloque).toBe(false); await page.click('.menu-bouton'); await expect(page.locator('dialog.menu')).toBeVisible(); expect(erreurs).toEqual([]);
});
test('la fiche : vues, taille, ordinateur, barre d’achat', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 760 }); await page.goto('/fil/double'); await pret(page);
  await page.click('.vues__choix button:nth-child(3)'); await expect(page.locator('.vues__vue').nth(2)).toHaveAttribute('data-la', ''); await page.waitForTimeout(900); await expect(page.locator('.vues__vue[data-la]')).toHaveCount(1);
  await page.locator('.ordi label').nth(2).click(); await expect(page.locator('[data-reponse="15"]')).toBeVisible(); await expect(page.locator('[data-reponse="13"]')).toBeHidden(); await expect(page.locator('[data-reponse="15"] a')).toHaveAttribute('href', lien('/fil/plisse'));
  await page.locator('.taille input').scrollIntoViewIfNeeded(); await page.locator('.taille input').fill('165'); await expect(page.locator('.taille output')).toHaveText('1 m 65'); await expect(page.locator('.achat')).toHaveAttribute('data-la', ''); await page.click('.achat .bouton'); await expect(page.locator('.panier-nombre')).toHaveText('1');
  await cliquer(page, '/fil/plisse'); await arriver(page, '/fil/plisse'); await expect(page.locator('.taille output')).toHaveText('1 m 65'); await page.locator('.gestes button').nth(1).click(); await expect(page.locator('.geste').nth(1)).toHaveAttribute('data-la', ''); expect(erreurs).toEqual([]);
});
test('l’inscription dit ce qui manque, et n’envoie rien', async ({ page }) => {
  const envois: string[] = []; page.on('request', r => { if (r.method() !== 'GET') envois.push(r.url()); }); await page.goto('/liste-d-attente'); await pret(page); const i = page.locator('main input[type="email"]'); await i.fill('nom@'); await page.click('main .inscription .bouton'); await expect(i).toHaveAttribute('aria-invalid', 'true'); await i.fill('nom@exemple.fr'); await expect(i).not.toHaveAttribute('aria-invalid', 'true'); await page.click('main .inscription .bouton'); await expect(page.locator('main [role="status"]')).toContainText('n’a pas été envoyée'); expect(envois).toEqual([]); expect(page.url()).not.toContain('exemple');
});
test('de 320 à 2560 pixels, rien ne déborde', async ({ page }) => {
  for (const width of [320, 360, 768, 899, 900, 1024, 1920, 2560]) { await page.setViewportSize({ width, height: 800 }); for (const p of ['/', '/fil', '/grain', '/fil/echarpe', '/la-maison']) { await page.goto(p); await pret(page); expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${p} ${width}`).toBeLessThanOrEqual(0); } }
});
test('casting des passants : 50 / 35 / 15, à trois points près', async ({ page }) => {
  await page.goto('/'); const r = await page.evaluate(() => { const n: Record<string, number> = { a: 0, c: 0, o: 0 }; for (let i = 0; i < 4000; i++) n[window.Ombre.tirer(1)[0][0]]++; return n; });
  expect(Math.abs(r.a / 40 - 50)).toBeLessThan(3); expect(Math.abs(r.c / 40 - 35)).toBeLessThan(3); expect(Math.abs(r.o / 40 - 15)).toBeLessThan(3);
});

/* ------------------------------------------------------------------ la boutique */
const cloison = (p: Page) => p.evaluate(() => { const m = new DOMMatrix(getComputedStyle(document.querySelector('.scene__cloison')!).transform); return innerWidth >= 900 ? m.e / innerWidth : m.f / innerHeight; });
test('une seule scène pour trois pages : la cloison coulisse, le décor ne se recharge pas', async ({ page }) => {
  for (const viewport of [{ width: 1440, height: 900 }, { width: 390, height: 760 }]) {
    await page.setViewportSize(viewport); await page.goto('/'); await pret(page); await page.waitForTimeout(500); expect(await cloison(page)).toBeCloseTo(0.5, 2); await page.evaluate(() => { (document.querySelector('.scene') as unknown as { marque: number }).marque = 7; });
    await page.click('.scene__cote--fil .scene__porte'); await arriver(page, '/fil'); expect(await cloison(page)).toBeGreaterThan(1); await cliquer(page, '/grain'); await arriver(page, '/grain'); expect(await cloison(page)).toBeLessThan(0);
    expect(await page.evaluate(() => (document.querySelector('.scene') as unknown as { marque: number }).marque)).toBe(7); await page.goBack(); await arriver(page, '/fil'); await page.goBack(); await arriver(page, '/'); expect(await cloison(page)).toBeCloseTo(0.5, 2);
  }
  expect(erreurs).toEqual([]);
});
test('les ombres vivent, et s’arrêtent quand on ne les voit plus', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 }); await page.goto('/grain'); await pret(page); await page.waitForTimeout(2500);
  const lire = () => page.evaluate(() => { const c = document.querySelector<HTMLCanvasElement>('.scene__cote--grain .scene__ombres')!, d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data; let n = 0, h = 0; for (let i = 3; i < d.length; i += 64) if (d[i] > 40) { n++; h = (h * 31 + i) | 0; } return { n, h }; });
  const a = await lire(); expect(a.n).toBeGreaterThan(2000); await page.waitForTimeout(700); expect((await lire()).h).not.toBe(a.h); await page.evaluate(() => scrollTo(0, innerHeight * 1.5)); await page.waitForTimeout(500); const b = await lire(); await page.waitForTimeout(500); expect((await lire()).h).toBe(b.h); expect(erreurs).toEqual([]);
});
test('de l’accueil au panier : trois clics, tout en bas de l’écran', async ({ page }) => {
  for (const viewport of [{ width: 1440, height: 900 }, { width: 390, height: 760 }, { width: 360, height: 640 }]) for (const m of ['fil', 'grain']) {
    await page.setViewportSize(viewport); await page.goto('/'); await page.evaluate(() => localStorage.clear()); await page.reload(); await pret(page); await page.waitForTimeout(400); await page.click(`.scene__cote--${m} .scene__porte`); await arriver(page, `/${m}`);
    const b = page.locator(`.scene__cote--${m} .caisse button`); const r = (await b.boundingBox())!; expect(r.y + r.height, `${m} ${viewport.width}`).toBeLessThan(viewport.height); await b.click(); await expect(b).toHaveText('Voir le panier'); await b.click(); await expect(page.locator('dialog.panier')).toBeVisible(); await expect(page.locator('.panier li[data-id]')).toHaveCount(1);
  }
});
test('viser une pièce : la barre la nomme, son étiquette sort, et le clic mène à sa page', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 }); await page.goto('/fil'); await pret(page); await page.waitForTimeout(500);
  for (const [id, nom] of [['parapluie', 'Le Parapluie'], ['lunettes', 'Les Lunettes'], ['carre', 'Le Carré']]) { await page.locator(`[data-vitrine="${id}"] a`).hover(); await expect(page.locator('.scene__cote--fil .caisse__nom b')).toHaveText(nom); await expect(page.locator('.scene__cote--fil .caisse button')).toHaveAttribute('data-ajouter', id); await expect(page.locator('.vitrine[data-vise]')).toHaveCount(1); }
  await page.locator('[data-vitrine="carre"] a').click(); await arriver(page, '/fil/carre');
});
test('chaque pièce vit sous la souris, une seule à la fois, puis redevient une image', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 }); for (const [ou, S] of [['/fil', Array.from({ length: 8 }, (_, i) => `.carte:nth-child(${i + 1})`)], ['/grain', Array.from({ length: 3 }, (_, i) => `.rayon li:nth-child(${i + 1})`)]] as const) { await page.goto(ou); await pret(page); await page.waitForTimeout(700); for (const s of S) {
    await page.locator(s).scrollIntoViewIfNeeded(); await page.waitForTimeout(700); await page.locator(`${s} a`).hover(); await expect(page.locator(`${s} .objet.en-vie canvas`), s).toHaveCount(1); expect(await page.locator('main > :not(.scene) .objet.en-vie').count(), s).toBe(1);
  } }
  await page.mouse.move(4, 500); await expect(page.locator('main > :not(.scene) .objet.en-vie')).toHaveCount(0); expect(await page.locator('main > :not(.scene) .objet canvas').count()).toBe(0); expect(erreurs).toEqual([]);
});
test('deux passages : quelqu’un passe devant la lampe, ou le café monte', async ({ page }) => {
  await page.goto('/fil/carre'); await pret(page); for (const [href, genre] of [['/fil/gants', 'ombre'], ['/grain', 'ombre'], ['/grain/tasse', 'infuser'], ['/fil', 'ombre']]) { await cliquer(page, href); await arriver(page, href); expect(await page.evaluate(() => document.querySelector<HTMLElement>('canvas.passage')!.dataset.genre), href).toBe(genre); }
});
test('les deux boutiques ne se mélangent pas : ni dans la page, ni dans le menu, ni dans le pied', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  for (const [ou, autre, nom] of [['/fil', 'grain', 'Fil'], ['/fil/gants', 'grain', 'Fil'], ['/grain', 'fil', 'Grain'], ['/grain/tasse', 'fil', 'Grain']]) {
    await page.goto(ou); await pret(page); await page.waitForTimeout(300); expect(await page.evaluate(h => [...document.querySelectorAll<HTMLElement>(`a[href^="${h}"]`)].filter(a => !a.closest('[inert]')).length, `${BASE}/${autre}/`), ou).toBe(BASE ? await page.evaluate(h => [...document.querySelectorAll<HTMLElement>(`a[href="${h}"]`)].filter(a => !a.closest('[inert]')).length, `${BASE}/${autre}/`) : 0);
    await expect(page.locator('.enseigne__nom')).toHaveText(nom); await expect(page.locator('.autre-cote')).toBeVisible();
  }
});
