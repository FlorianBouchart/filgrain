"""La boutique, démontée. À partir de src/assets/boutique.jpg (la scène d'origine, 3240 x 1440) :
  1. le décor sans personne et sans les pièces, prolongé : un mur pour les accessoires, un comptoir pour le café ;
  2. la lumière : où l'ombre a le droit de se poser (le mur éclairé), et où elle n'a rien à faire (les meubles, les ombres déjà là) ;
  3. les gens, découpés en membres, comme des marionnettes de théâtre d'ombres.
À relancer seulement si l'image change :  python3 outils/scene.py   (demande numpy et Pillow)"""
import json, math, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
SRC, HAUT = 'src/assets/boutique.jpg', 360           # HAUT : le mur ajouté au-dessus
im = np.asarray(Image.open(SRC).convert('RGB')).astype(np.float32); H, W = im.shape[:2]
BLEU = np.array([30, 82, 184], np.float32)
def poly(pts, w=W, h=H, flou=0):
    m = Image.new('L', (w, h), 0); ImageDraw.Draw(m).polygon([tuple(p) for p in pts], fill=255)
    if flou: m = m.filter(ImageFilter.GaussianBlur(flou))
    return np.asarray(m).astype(np.float32) / 255
def boite(x0, y0, x1, y1): return poly([(x0, y0), (x1, y0), (x1, y1), (x0, y1)])
G1 = lambda *p: [(x + 2020, y + 380) for x, y in p]; G2 = lambda *p: [(x + 900, y + 380) for x, y in p]; DR = lambda *p: [(2700 + x * .54, 360 + y * .54) for x, y in p]
def dilate(m, n): return np.asarray(Image.fromarray((m * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(2 * n + 1))) > 127
def erode(m, n): return np.asarray(Image.fromarray((m * 255).astype(np.uint8)).filter(ImageFilter.MinFilter(2 * n + 1))) > 127

# ---- le mur : une lumière douce (un polynôme) + son grain
Y, X = np.mgrid[0:H, 0:W]; R, G, B = im[..., 0], im[..., 1], im[..., 2]
clair = (R > 205) & (G > 195) & (B > 175) & (np.abs(R - G - 7) < 9) & (Y < 1340)
meubles = np.zeros((H, W), bool)
for p in [G1((430, 484), (900, 484), (900, 1040), (430, 1040)), DR((300, 480), (1010, 480), (1010, 1000), (300, 1000)), G2((660, 520), (1000, 520), (1000, 690), (660, 690))]: meubles |= poly(p) > .5
meubles |= boite(0, 330, 500, 790) > .5
sur = erode(clair & ~meubles, 4)
def base(x, y): u, v = np.clip(x, 0, W) / W * 2 - 1, np.clip(y, 0, 1356) / 1356 * 2 - 1; return np.stack([u ** i * v ** j for i in range(6) for j in range(6 - i)], -1)
ys, xs = np.nonzero(sur); pick = np.random.default_rng(1).choice(len(ys), 60000, replace=False); A = base(xs[pick].astype(float), ys[pick].astype(float)); coef = np.linalg.lstsq(A, im[ys[pick], xs[pick]], rcond=None)[0]
def lumiere(x, y): return (base(x.astype(np.float64), y.astype(np.float64)) @ coef).astype(np.float32)
L = lumiere(X, Y); grain = im - L
# un carré de grain propre, sans raccord visible
ok = None
for x0, y0 in [(1080, 100), (780, 100), (1900, 60), (560, 780), (1960, 100)]:
    if sur[y0:y0 + 300, x0:x0 + 300].mean() > .985: ok = (x0, y0); break
print('grain', ok); x0, y0 = ok; T = 300; t = grain[y0:y0 + T, x0:x0 + T]; t = t - (np.asarray(Image.fromarray((t + 128).clip(0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(30))).astype(np.float32) - 128); f = 40; r = np.linspace(0, 1, f)[None, :, None]
t2 = t[:, :T - f].copy(); t2[:, :f] = (t[:, :f] * r + t[:, T - f:] * (1 - r)) / np.sqrt(r * r + (1 - r) ** 2); r = r.transpose(1, 0, 2); t3 = t2[:T - f].copy(); t3[:f] = (t2[:f] * r + t2[T - f:] * (1 - r)) / np.sqrt(r * r + (1 - r) ** 2); P = T - f
def mur(x, y): return lumiere(x, y) + t3[y.astype(int) % P, x.astype(int) % P]
M0 = mur(X, Y)

# ---- où est quoi : 0 = plein bleu, 1 = mur éclairé ; ecart = loin des deux, donc un objet
def analyse(img, l):
    d = l - BLEU; m = ((img - BLEU) * d).sum(-1) / (d * d).sum(-1); e = np.abs(img - (BLEU + m[..., None] * d)).max(-1); return m, e
m, ecart = analyse(im, L); froid = B - R; objet = np.clip((ecart - 26) / 34, 0, 1) * (m < .93) * np.clip((14 - froid) / 20, 0, 1); bleu = (froid > 2) & (m < .97)
brun = np.clip((R / np.maximum(B, 1) - .75) / .5, 0, 1) * np.clip((165 - R) / 40, 0, 1)

# ---- les objets qu'on garde, avant de repeindre
def detourer(x0, y0, x1, y1):
    a = np.clip((np.asarray(Image.fromarray((brun[y0:y1, x0:x1] * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(2.2))).astype(np.float32) / 255 - .5) * 3 + .42, 0, 1); c = im[y0:y1, x0:x1]; return np.dstack([c, a * 255]).clip(0, 255).astype(np.uint8)
lettres = {'fil': (392, 86, 742, 288), 'grain': (2280, 86, 3060, 288)}; L_im = {k: detourer(*v) for k, v in lettres.items()}
L_im['grain'][:, 2612 - 2280:2625 - 2280, 3] = 0
lampe = detourer(1668, 0, 1856, 660)

# ---- repeindre
sol = 1357; net = im.copy()
def peindre(masque, ou=None):
    a = np.asarray(Image.fromarray((masque * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.1))).astype(np.float32)[..., None] / 255 if masque.dtype == bool else masque[..., None]
    global net; net = net * (1 - a) + M0 * a
def force(p): peindre(poly(p) > .5)
def efface(p, n=5): peindre(dilate(bleu & (poly(p) > .5), n) & (poly(p) > .5) & (objet < .5) & (Y < sol))
force([(-5, -5), (1200, -5), (1200, 1296), (1030, 1296), (946, 1173), (905, 1173), (888, 1152), (-5, 1152)])                         # tout le mur de gauche, au-dessus du banc
force([(1034, 1280), (1200, 1280), (1200, 1356), (968, 1356), (968, 1301), (1034, 1301)])                                            # ses chaussures
gauche, droite = im[1152:1176, 84:116].mean(1), im[1152:1176, 834:862].mean(1); veine = im[1177:1195, 100:850]; veine = (veine - veine.mean(1, keepdims=True)).mean(-1)      # le dessus du banc, refait d'un bout à l'autre : la teinte des deux bouts, le veinage de la tranche
for y in range(24): u = np.linspace(0, 1, 750)[:, None]; net[1152 + y, 100:850] = gauche[y] * (1 - u) + droite[y] * u + (veine[int(y * .7)] * .55)[:, None]
net[1146:1152, 100:860] = M0[1146:1152, 100:860]
force([(1640, -5), (2020, -5), (2020, 850), (1640, 850)])                                                                             # la lampe et son ombre
efface([(1405, 318), (1540, 318), (1540, 432), (1405, 432)])                                                                          # l'aiguille
efface([(1235, 690), (1700, 690), (1700, 980), (1665, 1060), (1665, 1160), (1690, 1180), (1690, 1210), (1760, 1215), (1760, 1358), (1235, 1358)])
efface([(2130, 440), (2475, 440), (2475, 1358), (2075, 1358), (2075, 1180), (2130, 1180)])
verre = poly(DR((108, 528), (288, 528), (252, 688), (145, 688))) > .5; bleu &= ~verre
efface(G1((500, 70), (864, 70), (864, 488), (500, 488)))
force([(2262, 76), (3075, 76), (3075, 300), (2262, 300)])
axe = lambda y0, y1: float((np.clip(L[y0:y1, 2600:2640, 0] - im[y0:y1, 2600:2640, 0], 0, 200).sum(0) * np.arange(2600, 2640)).sum() / np.clip(L[y0:y1, 2600:2640, 0] - im[y0:y1, 2600:2640, 0], 0, 200).sum())
a0, a1 = axe(20, 70), axe(310, 360); print('fil de la lampe', a0, a1)
for y in range(-0, 310):
    c = a0 + (a1 - a0) * (y - 45) / 290; q = np.clip(1.7 - np.abs(np.arange(2606, 2632) - c), 0, 1)[:, None] * .92; net[y, 2606:2632] = M0[y, 2606:2632] * (1 - q) + np.array([48, 32, 24]) * q
# l'ombre des deux tabourets, qu'il a fallu effacer avec les gens
encre = lambda l, g: (l + g) * (BLEU / np.array([231, 224, 214], np.float32)) * .97
def ombrer(a):
    global net; a = a * (Y < sol + 2); s = (M0 * (BLEU / np.array([231, 224, 214], np.float32))); net = net * (1 - a[..., None]) + s * a[..., None]
for cx0 in (900 + 551, 900 + 1141):
    im2 = Image.new('L', (W * 2, H * 2), 0); d = ImageDraw.Draw(im2); c = (cx0 + 118) * 2, (380 + 852) * 2
    e = [(c[0] + 2 * 84 * math.cos(q) , c[1] + 2 * (30 * math.sin(q) + 9 * math.cos(q))) for q in np.linspace(0, 2 * math.pi, 80)]; d.polygon(e, fill=255)
    for a, b in ((-40, -72), (0, 0), (40, 74)): d.line([(c[0] + a * 2, c[1] + 20), (c[0] + b * 2, c[1] + 2 * 190)], fill=255, width=20)
    a = np.asarray(im2.resize((W, H), Image.LANCZOS).filter(ImageFilter.GaussianBlur(1.2))).astype(np.float32) / 255; ombrer(a * (1 - np.clip(dilate(objet > .4, 1), 0, 1)))

# ---- les deux murs, plus grands que l'image
def vide(x0, x1):
    y, x = np.mgrid[-HAUT:H, x0:x1]; p = mur(x + 5 * P, y + 5 * P) if False else lumiere(x, y) + t3[(y % P), (x % P)]
    return p
def solcopie(dst, x0, x1, src0, large):                                                                                                # le sol, recopié en miroir
    for x in range(x0, x1):
        k = (x - x0) % (2 * large); k = k if k < large else 2 * large - 1 - k; dst[HAUT + sol - 3:, x - x0 if False else x - ORI] = im[sol - 3:, src0 + k]
FX, GX = (-320, 2760), (880, 4260)
ORI = FX[0]; F = vide(*FX); F[HAUT:, 0 - ORI:1180 - ORI] = net[:, 0:1180]; solcopie(F, FX[0], 0, 1080, 90); solcopie(F, 1180, FX[1], 1080, 90)
ORI = GX[0]; g = vide(*GX); g[HAUT:, 1180 - ORI:W - ORI] = net[:, 1180:W]; solcopie(g, GX[0], 1180, 1080, 90)
# les fils des lampes montent
for x0, x1 in ((2606, 2632),): q = np.clip(1.7 - np.abs(np.arange(x0, x1)[None] - (a0 + (a1 - a0) * (np.arange(-HAUT, 0)[:, None] - 45) / 290)), 0, 1)[..., None] * .92; z = g[:HAUT, x0 - ORI:x1 - ORI]; z[:] = z * (1 - q) + np.array([48, 32, 24]) * q
# le comptoir continue vers la droite : neuf planches de plus, puis encore
dst = lambda x: x - ORI
for x in range(3236, GX[1]):
    s = 2560 + (x - 2560) % 600; g[HAUT + 890:, dst(x)] = im[890:, s]                                                                  # les planches et le bord du plateau
    g[HAUT + 870:HAUT + 890, dst(x)] = im[870:890, 2654 + min((x - 3236) % 180, 179 - (x - 3236) % 180)]                              # le dessus du plateau
# l'étagère continue aussi : la troisième boîte entière, puis trois tasses et trois boîtes
et = slice(388, 552)
for x in range(3196, 3250): g[HAUT + 388:HAUT + 487, dst(x)] = im[388:487, x - 52] if x - 52 < W else g[HAUT + 388:HAUT + 487, dst(x)]
for x in range(3240, GX[1]): g[HAUT + 484:HAUT + 552, dst(x)] = im[484:552, 3000 + min((x - 3240) % 200, 199 - (x - 3240) % 200)]
def recopier(s0, s1, vers, y0=388, y1=487):
    a = np.clip(np.maximum(objet, (m < .9) * 1.0)[y0:y1, s0:s1], 0, 1)[..., None]; z = g[HAUT + y0:HAUT + y1, dst(vers):dst(vers) + s1 - s0]; z[:] = z * (1 - a) + im[y0:y1, s0:s1] * a
recopier(2898, 3092, 3330); recopier(3094, 3198, 3590); recopier(3094, 3198, 3694); recopier(2898, 3092, 3860); recopier(3094, 3198, 4110)
# l'ombre de la machine se termine
def ombre_g(pts, img, ori, w):
    a = poly([(x - ori, y + HAUT) for x, y in pts], w, H + HAUT, .9)[..., None]; y, x = np.mgrid[-HAUT:H, ori:ori + w]; s = (lumiere(x, y) + t3[y % P, x % P]) * (BLEU / np.array([231, 224, 214], np.float32)); img[:] = img * (1 - a) + s * a
ombre_g([(3238, 746), (3292, 746), (3292, 866), (3238, 866)], g, GX[0], GX[1] - GX[0])
# côté accessoires : la barre du carré, une étagère pour les lunettes, des patères
barre = im[349:362, 60:470]; bo = np.clip(objet[349:362, 60:470] * 1.3, 0, 1)
def coller(img, ori, c, a, x, y): h, w = a.shape; z = img[HAUT + y:HAUT + y + h, x - ori:x - ori + w]; z[:] = z * (1 - a[..., None]) + c * a[..., None]
coller(F, FX[0], barre, bo, 60, 349)
pl = Image.fromarray(net[1152:1197, 30:890].clip(0, 255).astype(np.uint8)).resize((272, 34), Image.LANCZOS); pa = Image.fromarray((np.clip(1.6 * (230 - net[1152:1197, 30:890, 0]) / 100, 0, 1) * 255).astype(np.uint8)).resize((272, 34), Image.LANCZOS)
ombre_g([(606, 640), (840, 610), (900, 676), (672, 676)], F, FX[0], FX[1] - FX[0]); coller(F, FX[0], np.asarray(pl).astype(np.float32), np.asarray(pa).astype(np.float32) / 255, 580, 602)
def patere(x, y):
    n = 4; q = Image.new('RGBA', (40 * n, 40 * n), (43, 26, 16, 0)); d = ImageDraw.Draw(q); d.ellipse((6 * n, 6 * n, 34 * n, 34 * n), fill=(43, 26, 16, 255)); d.ellipse((9 * n, 8 * n, 27 * n, 26 * n), fill=(74, 42, 28, 255)); d.ellipse((13 * n, 11 * n, 19 * n, 17 * n), fill=(140, 104, 84, 255)); q = np.asarray(q.resize((40, 40), Image.LANCZOS)).astype(np.float32); coller(F, FX[0], q[..., :3], q[..., 3] / 255, x - 20, y - 20)
PATERES = [(930, 470), (1462, 322), (1752, 505), (2025, 352)]
for p in PATERES: patere(*p)
for k, (x0, y0, x1, y1) in lettres.items():
    q = L_im[k].astype(np.float32); coller(F if k == 'fil' else g, FX[0] if k == 'fil' else GX[0], q[..., :3], q[..., 3] / 255, x0, y0)

import os; os.makedirs('public/img/scene', exist_ok=True)
sauver = lambda a: Image.fromarray(a.clip(0, 255).astype(np.uint8))
sauver(F).save('src/assets/scene-fil.jpg', quality=92, subsampling=0); sauver(g).save('src/assets/scene-grain.jpg', quality=92, subsampling=0)

# ---- la lumière : là où une ombre peut se poser
def carte(img, x0, x1, interdits, nom):
    y, x = np.mgrid[-HAUT:H, x0:x1]; l = lumiere(x, y); mm, e = analyse(img, l); a = np.clip((mm - .12) / .8, 0, 1) * (1 - np.clip((e - 22) / 30, 0, 1)) * (y < sol)
    for p in interdits: a *= 1 - poly([(u - x0, v + HAUT) for u, v in p], x1 - x0, H + HAUT, .6)
    a = (1 - 27 / (27 + 204 * a)) / (1 - 27 / 231)                                                                                    # au bord d'une ombre déjà là : juste ce qu'il manque pour arriver au même bleu
    q = Image.fromarray((a * 255).astype(np.uint8)).resize(((x1 - x0) // 2, (H + HAUT) // 2), Image.LANCZOS); z = Image.new('L', q.size, 255); Image.merge('RGBA', (z, z, z, q)).save(f'public/img/scene/{nom}.webp', quality=60, alpha_quality=70, method=6)
carte(F, *FX, [[(40, 1150), (890, 1150), (890, 1200), (40, 1200)]], 'lumiere-fil')
carte(g, *GX, [[(2456, 866), (4260, 866), (4260, 1440), (2456, 1440)], G2((664, 646), (690, 630), (760, 626), (830, 618), (858, 530), (938, 540), (930, 612), (980, 636), (998, 650), (980, 668), (900, 676), (760, 676), (680, 664)), DR((100, 500), (295, 500), (255, 690), (262, 935), (280, 945), (280, 1000), (105, 1000), (105, 940), (135, 930), (132, 690)), DR((312, 520), (326, 485), (985, 485), (1000, 560), (985, 840), (985, 965), (316, 965), (316, 880), (330, 870), (330, 600))], 'lumiere-grain')
for k in lettres:
    q = Image.fromarray(L_im[k][..., 3]); z = Image.new('L', q.size, 0); Image.merge('RGBA', (z, z, z, q)).save(f'public/img/scene/lettres-{k}.webp', quality=60, alpha_quality=80, method=6)
Image.fromarray(lampe).save('public/img/scene/lampe.webp', quality=86, method=6)
for n in ('src/assets/scene-fil.jpg', 'src/assets/scene-grain.jpg', 'public/img/scene/lumiere-fil.webp', 'public/img/scene/lumiere-grain.webp', 'public/img/scene/lampe.webp'): print(n, Image.open(n).size, os.path.getsize(n) // 1024, 'Ko')

# ---- les pièces, à la taille de la boutique. Trois d'entre elles portent un reste d'ombre dans leur image : ici l'ombre est vivante, on l'enlève
NU = {'double': lambda x, y: (x > .44) & (x < .77) & (y > .34) & (y < .5), 'gants': lambda x, y: (x > .68) & (x < .78) & (y < .18), 'lunettes': lambda x, y: x < 0}
for n, large in (('carre', 760), ('foulard', 820), ('echarpe', 580), ('parapluie', 1040), ('plisse', 440), ('double', 600), ('gants', 300), ('lunettes', 340), ('boite', 420), ('tasse', 500), ('gobelet', 380)):
    q = np.asarray(Image.open(f'public/img/{n}.webp').convert('RGBA')).astype(np.float32); h, w = q.shape[:2]; y, x = np.mgrid[0:h, 0:w]
    if n in NU:
        f = np.clip((q[..., 2] - q[..., 0] - 18) / 30, 0, 1) * ~NU[n](x / w, y / h); f = np.asarray(Image.fromarray((f * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(5)).filter(ImageFilter.GaussianBlur(.8))).astype(np.float32) / 255; q[..., 3] *= 1 - f
    large = min(large, w); Image.fromarray(q.clip(0, 255).astype(np.uint8)).resize((large, round(h * large / w)), Image.LANCZOS).save(f'public/img/scene/{n}.webp', quality=62 if large > 500 else 78, alpha_quality=88, method=6); print(n, w, '->', large, os.path.getsize(f'public/img/scene/{n}.webp') // 1024, 'Ko')

# ---- le bois du comptoir, en papier peint : c'est le fond du café
b = np.asarray(Image.open('src/assets/scene-grain.jpg').convert('RGB')).astype(np.float32)[360 + 960:360 + 1310, 2660 - 880:3260 - 880]; b = b - b.mean(1, keepdims=True) + b.mean((0, 1)); b = np.concatenate([b, b[::-1]]) * .62 + np.array([43, 26, 16]) * .30
Image.fromarray(b.clip(0, 255).astype(np.uint8)).save('public/img/scene/bois.webp', quality=62, method=6)
