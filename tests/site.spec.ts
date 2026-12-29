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
const pret = (p: Page) => p.waitForFunction(() => document.documentElement.classList.contains('pret') && document.querySelector('canvas.passage')!.hasAttribute('hidden') && document.documentElement.dataset.tirage === undefined && document.documentElement.dataset.intro === undefined);
const chemin = (p: Page) => new URL(p.url()).pathname.slice(BASE.length).replace(/\/$/, '') || '/';
const cliquer = (p: Page, href: string) => p.evaluate(h => ([...document.querySelectorAll<HTMLElement>(`a[href="${h}"]`)].find(a => a.getClientRects().length) ?? document.querySelector<HTMLElement>(`a[href="${h}"]`)!).click(), lien(href));
const etat = (p: Page) => p.evaluate(() => ({ monde: document.documentElement.dataset.monde, page: document.documentElement.dataset.page, focus: document.activeElement?.tagName, y: Math.round(scrollY), bloque: document.documentElement.classList.contains('bloque') }));
async function arriver(p: Page, ou: string) { await expect.poll(() => chemin(p), { timeout: 15000 }).toBe(ou); await p.waitForTimeout(60); await pret(p); await p.waitForTimeout(80); }
/** Le même, sans délai ajouté : pour mesurer une durée. */
const pret2 = async (p: Page, ou: string) => { await p.waitForFunction(h => location.pathname.replace(/\/$/, '') === h.replace(/\/$/, '') && document.documentElement.classList.contains('pret') && document.querySelector('canvas.passage')!.hasAttribute('hidden') && document.documentElement.dataset.tirage === undefined, BASE + ou); };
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
  const y = await page.evaluate(() => { const p = document.querySelector<HTMLElement>('.portant')!; return Math.round(p.offsetTop + 700); });
  await page.evaluate(v => scrollTo(0, v), y); await page.waitForTimeout(900); await cliquer(page, '/fil/gants'); await arriver(page, '/fil/gants');
  await page.goBack(); await arriver(page, '/fil'); await page.waitForTimeout(500); expect(Math.abs((await etat(page)).y - y)).toBeLessThan(4);
});
test('la pièce touchée reste devant la transition, puis se pose exactement à sa place', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 760 }); await page.goto('/fil'); await pret(page);
  await page.evaluate(() => { const r = document.querySelector<HTMLElement>('.portant__rail')!; scrollTo(0, document.querySelector<HTMLElement>('.portant')!.offsetTop + 60); r.scrollLeft = 640; }); await page.waitForTimeout(900);
  // à chaque image : la pièce qui voyage, et l'écran est-il couvert ?
  await page.evaluate(() => { const S: { x: number; y: number; l: number }[] = []; (window as unknown as { S: typeof S }).S = S; const pas = () => { const v = document.querySelector('.emporte'); if (v) { const b = v.getBoundingClientRect(); S.push({ x: b.x, y: b.y, l: b.width }); } requestAnimationFrame(pas); }; pas(); });
  await cliquer(page, '/fil/carre'); await arriver(page, '/fil/carre'); await page.waitForTimeout(900);
  const r = await page.evaluate(() => { const S = (window as unknown as { S: { x: number; y: number; l: number }[] }).S, o = document.querySelector<HTMLElement>('.fiche__vue .objet')!, b = o.querySelector('img')!.getBoundingClientRect(), f = S.at(-1)!; return { n: S.length, reste: document.querySelectorAll('.emporte').length, opacite: getComputedStyle(o).opacity, ecart: Math.hypot(f.x - b.x, f.y - b.y) + Math.abs(f.l - b.width) }; });
  expect(r.n).toBeGreaterThan(20); expect(r.reste).toBe(0); expect(r.opacite).toBe('1'); expect(r.ecart).toBeLessThan(2);
});
test('le portant au clavier : chaque pièce vient à l’écran, le cadre ne se décale pas', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 }); await page.goto('/fil'); await pret(page); await page.locator('.portant__rail').focus();
  for (let i = 0; i < 8; i++) {
    await page.keyboard.press('Tab'); await page.waitForTimeout(250);
    const r = await page.evaluate(() => { const b = document.activeElement!.getBoundingClientRect(); return { classe: document.activeElement!.closest('.suspendu') !== null, dedans: b.left > -40 && b.right < innerWidth + 40, decale: document.querySelector('.portant__cadre')!.scrollLeft }; });
    expect(r, `pièce ${i + 1}`).toEqual({ classe: true, dedans: true, decale: 0 });
  }
});
test('un geste pendant le trajet le termine quatre fois plus vite', async ({ page }) => {
  await page.goto('/fil'); await pret(page); const duree = async (vite: boolean, href: string) => { const t = Date.now(); await cliquer(page, href); if (vite) { await page.waitForTimeout(90); await page.keyboard.press('Shift'); } await pret2(page, href); return Date.now() - t; };
  const lent = await duree(false, '/grain'); await page.waitForTimeout(300); const vite = await duree(true, '/fil'); expect(vite).toBeLessThan(lent - 300);
});
test('au téléphone, on retrouve le portant là où on l’avait laissé', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 760 }); await page.goto('/fil'); await pret(page);
  await page.evaluate(() => { scrollTo(0, document.querySelector<HTMLElement>('.portant')!.offsetTop); document.querySelector<HTMLElement>('.portant__rail')!.scrollLeft = 1200; }); await page.waitForTimeout(900);
  const x = await page.evaluate(() => document.querySelector<HTMLElement>('.portant__rail')!.scrollLeft); await cliquer(page, '/fil/echarpe'); await arriver(page, '/fil/echarpe'); await page.goBack(); await arriver(page, '/fil'); await page.waitForTimeout(500);
  expect(Math.abs(await page.evaluate(() => document.querySelector<HTMLElement>('.portant__rail')!.scrollLeft) - x)).toBeLessThan(3);
});
test('retour arrière : l’ancienne page ne saute pas avant d’être couverte', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 }); await page.goto('/fil'); await pret(page); await page.evaluate(() => scrollTo(0, document.querySelector<HTMLElement>('.portant')!.offsetTop + 700)); await page.waitForTimeout(900);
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
    expect(await page.evaluate(() => document.querySelector('.fiche__achat')!.getBoundingClientRect().bottom - document.querySelector('.mondes a')!.getBoundingClientRect().top), `${p} ${width}x${height}`).toBeLessThan(0);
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
test('page lente : l’écran reste couvert, l’ancienne page ne réapparaît pas', async ({ page }) => {
  await page.goto('/fil'); await pret(page); await page.route(/\/grain\/?(\?.*)?$/, async r => { await new Promise(f => setTimeout(f, 2200)); await r.continue(); });
  await cliquer(page, '/grain'); await page.waitForTimeout(1700); await expect(page.locator('html[data-tirage] .seuil')).toBeVisible(); expect(chemin(page)).toBe('/fil'); await arriver(page, '/grain');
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
  await page.goto('/grain'); await pret(page); await page.evaluate(() => scrollTo(0, document.querySelector<HTMLElement>('.rai')!.offsetTop + innerHeight * 1.4)); await page.waitForTimeout(1000);
  await page.click('.rai__texte[data-actif] .bouton'); await expect(page.locator('.envol')).toHaveCount(1); await expect(page.locator('.panier-nombre')).toHaveText('1'); await expect(page.locator('.envol')).toHaveCount(0);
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
  const c = await browser.newContext({ reducedMotion: 'reduce', viewport: { width: 390, height: 760 } }), p = await nouvelle(c); await p.goto('/fil'); await pret(p); await expect(p.locator('.seuil__cote--fil .seuil__long')).toBeVisible();
  const a = await p.screenshot(); await p.waitForTimeout(900); expect(a.equals(await p.screenshot())).toBe(true); await cliquer(p, '/grain'); await arriver(p, '/grain'); await c.close();
});
test('sans JavaScript : tout est là', async ({ browser }) => {
  const c = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 390, height: 760 } }), p = await nouvelle(c); await p.goto('/');
  await expect(p.locator('.seuil__cote--fil .seuil__court')).toBeVisible(); await p.mouse.click(60, 600); await expect.poll(() => chemin(p)).toBe('/grain'); await expect(p.locator('.rai__texte').nth(2)).toBeVisible(); await p.goto('/fil'); await expect(p.locator('.seuil__cote--fil .seuil__long')).toBeVisible(); await expect(p.locator('.suspendu')).toHaveCount(8); await p.goto('/fil/double'); await expect(p.locator('.survous .vive__portee')).toBeVisible(); await expect(p.locator('.autres li')).toHaveCount(4); await c.close();
});
test('accessibilité : aucune erreur axe', async ({ page }) => {
  for (const p of PAGES) {
    await page.goto(p); await pret(page); await page.waitForTimeout(p === '/' ? 2600 : 1200); await page.evaluate(axe);
    // au seuil, le côté café est un calque plein écran découpé le long du fil : axe ne voit pas la découpe et croit les mots posés sur le mauvais mur. Craie sur bleu : 6,3:1 ; brun sur craie : 13:1.
    const v = await page.evaluate(sauf => (window as unknown as { axe: { run: (c: unknown, o: unknown) => Promise<{ violations: { id: string; nodes: { html: string }[] }[] }> } }).axe.run({ exclude: sauf ? [['.entete'], ['.seuil']] : [] }, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] }).then(r => r.violations.map(x => `${x.id} ${x.nodes[0].html.slice(0, 120)}`)), ['/', '/fil', '/grain'].includes(p));
    expect(v, p).toEqual([]);
  }
});
test('depuis une carte de l’accueil : la fiche s’ouvre, et le retour nous rend notre place', async ({ page }) => {
  for (const viewport of [{ width: 390, height: 760 }, { width: 1440, height: 900 }]) {
    await page.setViewportSize(viewport); await page.goto('/'); await pret(page); await page.waitForTimeout(2600);
    await page.evaluate(() => scrollTo(0, document.querySelector<HTMLElement>('.etal')!.getBoundingClientRect().top + scrollY + 40)); await page.waitForTimeout(1500); await page.locator(`.carte a[href="${lien('/fil/carre')}"]`).scrollIntoViewIfNeeded(); await page.waitForTimeout(900); const y = (await etat(page)).y;
    await page.locator(`.carte a[href="${lien('/fil/carre')}"]`).click(); await arriver(page, '/fil/carre'); expect((await etat(page)).focus).toBe('H1'); expect(await page.locator('.emporte').count()).toBe(0);
    await page.goBack(); await arriver(page, '/'); await page.waitForTimeout(600); expect(Math.abs((await etat(page)).y - y)).toBeLessThan(4);
  }
  expect(erreurs).toEqual([]);
});
test('la semaine : trois personnes passent, le sac finit en grand, le bouton marche', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 }); await page.goto('/'); await pret(page); await page.waitForTimeout(2600); const vu = new Set<string>();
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
test('le café : la lumière et les objets ne passent jamais derrière un mot', async ({ page }) => {
  for (const viewport of [{ width: 390, height: 760 }, { width: 1024, height: 700 }, { width: 1280, height: 680 }, { width: 1440, height: 900 }, { width: 1920, height: 1000 }]) {
    await page.setViewportSize(viewport); await page.goto('/grain'); await pret(page);
    await page.evaluate(() => scrollTo(0, document.querySelector<HTMLElement>('.rai')!.getBoundingClientRect().top + scrollY + 4)); await page.waitForTimeout(1200);
    const r = await page.evaluate(() => { const b = (s: string) => document.querySelector(s)!.getBoundingClientRect(); return { titre: b('.rai__titre').bottom, lumiere: b('.rai__lumiere').top, objet: b('.pose .objet').bottom, texte: b('.rai__texte[data-actif]').top }; });
    expect(r.titre, `titre ${viewport.width}`).toBeLessThanOrEqual(r.lumiere); expect(r.objet, `légende ${viewport.width}`).toBeLessThanOrEqual(r.texte + 1);
  }
});
test('casting des passants : 50 / 35 / 15, à trois points près', async ({ page }) => {
  await page.goto('/'); const r = await page.evaluate(() => { const n: Record<string, number> = { a: 0, c: 0, o: 0 }; for (let i = 0; i < 4000; i++) n[window.Ombre.tirer(1)[0][0]]++; return n; });
  expect(Math.abs(r.a / 40 - 50)).toBeLessThan(3); expect(Math.abs(r.c / 40 - 35)).toBeLessThan(3); expect(Math.abs(r.o / 40 - 15)).toBeLessThan(3);
});

/* ------------------------------------------------------------------ les deux mondes et leur fil */
const fil = (p: Page) => p.evaluate(() => Number(document.querySelector<HTMLElement>('.seuil')!.style.getPropertyValue('--p')));
test('le seuil : un seul bloc pour trois pages, le fil passe d’un bord à l’autre', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 }); await page.goto('/'); await pret(page); await page.waitForTimeout(3200); expect(await fil(page)).toBeCloseTo(0.5, 2);
  await page.evaluate(() => { (document.querySelector('.seuil') as unknown as { marque: number }).marque = 7; });
  await page.mouse.move(300, 450); await page.waitForTimeout(1000); expect(await fil(page)).toBeGreaterThan(0.58); await page.mouse.move(1100, 450, { steps: 6 }); await page.waitForTimeout(1000); expect(await fil(page)).toBeLessThan(0.42);
  await page.mouse.click(80, 420); await arriver(page, '/fil'); expect(await fil(page)).toBeGreaterThan(0.9); await page.mouse.click(1425, 640); await arriver(page, '/grain'); await page.waitForTimeout(300); expect(await fil(page)).toBeLessThan(0.1);
  expect(await page.evaluate(() => (document.querySelector('.seuil') as unknown as { marque: number }).marque)).toBe(7); await page.goBack(); await arriver(page, '/fil'); await page.goBack(); await arriver(page, '/'); expect(erreurs).toEqual([]);
});
test('tirer la soie n’ouvre pas la page, cliquer dessus l’ouvre', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 }); await page.goto('/'); await pret(page); await page.waitForTimeout(3200); const b = (await page.locator('.seuil__soie').boundingBox())!, x = b.x + b.width / 2, y = b.y + b.height / 2;
  await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x + 90, y + 60, { steps: 12 }); await page.mouse.up(); await page.waitForTimeout(900); expect(chemin(page)).toBe('/'); await page.mouse.click(x, y); await arriver(page, '/fil');
});
test('on verse le lait : le dessin de la tasse suit la souris', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 }); await page.goto('/grain'); await pret(page); await page.waitForTimeout(4200); const lire = () => page.evaluate(() => document.querySelector<HTMLCanvasElement>('.seuil__tasse canvas')!.toDataURL().length), a = await lire(), b = (await page.locator('.seuil__tasse canvas').boundingBox())!;
  for (let i = 0; i < 30; i++) { await page.mouse.move(b.x + b.width * (0.36 + 0.12 * Math.sin(i / 4)), b.y + b.height * (0.42 + 0.12 * Math.cos(i / 6))); await page.waitForTimeout(16); } expect(Math.abs((await lire()) - a)).toBeGreaterThan(200); expect(chemin(page)).toBe('/grain');
});
test('chaque pièce vit sous la souris, une seule à la fois, puis redevient une image', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 }); await page.goto('/'); await pret(page); await page.waitForTimeout(3000);
  for (const s of [...Array.from({ length: 8 }, (_, i) => `.carte:nth-child(${i + 1})`), ...Array.from({ length: 3 }, (_, i) => `.comptoir li:nth-child(${i + 1})`)]) {
    await page.locator(s).scrollIntoViewIfNeeded(); await page.waitForTimeout(700); await page.locator(`${s} a`).hover(); await expect(page.locator(`${s} .objet.en-vie canvas`), s).toHaveCount(1); expect(await page.locator('main > :not(.seuil) .objet.en-vie').count(), s).toBe(1);
  }
  await page.mouse.move(4, 500); await expect(page.locator('main > :not(.seuil) .objet.en-vie')).toHaveCount(0); expect(await page.locator('main > :not(.seuil) .objet canvas').count()).toBe(0); expect(erreurs).toEqual([]);
});
test('trois passages : on tisse côté accessoires, on infuse côté café, on tire le fil entre les deux', async ({ page }) => {
  await page.goto('/fil/carre'); await pret(page); for (const [href, genre] of [['/fil/gants', 'tisser'], ['/grain', 'tirer'], ['/grain/tasse', 'infuser'], ['/fil', 'tirer']]) { await cliquer(page, href); await arriver(page, href); expect(await page.evaluate(() => document.querySelector<HTMLElement>('canvas.passage')!.dataset.genre), href).toBe(genre); }
});
test('les deux mondes ne se mélangent pas : chaque côté ne montre que ses pièces, l’onglet dit où l’on est', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  for (const [ou, autre] of [['/fil', 'grain'], ['/grain', 'fil']]) { await page.goto(ou); await pret(page); expect(await page.locator(`main > :not(.seuil):not(.voisine) a[href^="${BASE}/${autre}/"]`).count(), ou).toBe(0); await expect(page.locator('.mondes a[aria-current]')).toHaveText(ou === '/fil' ? 'Accessoires' : 'Café'); }
  await page.goto('/'); await pret(page); for (const [s, ici] of [['.etal', 'fil'], ['.comptoir', 'grain'], ['.lettre-bloc', 'maison']]) { await page.evaluate(c => { const e = document.querySelector(c)!; scrollTo({ top: e.getBoundingClientRect().top + scrollY + 120, behavior: 'instant' }); }, s); await expect(page.locator('.entete'), s).toHaveAttribute('data-ici', ici); }
});
