"""Les gens de la boutique, découpés en membres (théâtre d'ombres). Contours en pixels de la scène d'origine -> public/ombres/scene.json
   python3 outils/gens.py"""
import json, math
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
im = np.asarray(Image.open('src/assets/boutique.jpg').convert('RGB')).astype(np.float32); H, W = im.shape[:2]
bleu = (im[..., 2] - im[..., 0]) > 62
def poly(pts):
    m = Image.new('L', (W, H), 0); ImageDraw.Draw(m).polygon([tuple(p) for p in pts], fill=255); return np.asarray(m) > 127
def contour(m):
    """Le bord le plus long d'un masque, lissé puis allégé."""
    m = np.pad(np.asarray(Image.fromarray((m * 255).astype(np.uint8)).filter(ImageFilter.MedianFilter(5)).filter(ImageFilter.GaussianBlur(1.4))) > 127, 1); suite = {}
    h = np.argwhere(m[1:] != m[:-1]); v = np.argwhere(m[:, 1:] != m[:, :-1])
    for y, x in h: a, b = ((x, y + 1), (x + 1, y + 1)); (a, b) = (a, b) if m[y + 1, x] else (b, a); suite.setdefault(a, []).append(b)
    for y, x in v: a, b = ((x + 1, y), (x + 1, y + 1)); (a, b) = (b, a) if m[y, x + 1] else (a, b); suite.setdefault(a, []).append(b)
    boucles = []
    while suite:
        a = d = next(iter(suite)); r = []
        while True:
            r.append(a); n = suite[a].pop(); 
            if not suite[a]: del suite[a]
            a = n
            if a == d or a not in suite: break
        boucles.append(r)
    r = np.array(max(boucles, key=len), float) - 1; k = np.exp(-np.arange(-6, 7) ** 2 / 8.); k /= k.sum(); r = np.stack([np.convolve(np.r_[r[-6:, i], r[:, i], r[:6, i]], k, 'valid') for i in (0, 1)], 1)
    def dp(p, e):
        if len(p) < 3: return p
        a, b = p[0], p[-1]; d = b - a; n = np.hypot(*d); q = np.abs(d[0] * (p[:, 1] - a[1]) - d[1] * (p[:, 0] - a[0])) / n if n > 1e-6 else np.hypot(*(p - a).T); i = int(q.argmax()); return np.vstack([dp(p[:i + 1], e)[:-1], dp(p[i:], e)]) if q[i] > e else np.array([a, b])
    j = len(r) // 2; return [[round(float(x), 1), round(float(y), 1)] for x, y in np.vstack([dp(r[:j + 1], .55)[:-1], dp(np.vstack([r[j:], r[:1]]), .55)[:-1]])]
import sys; sys.setrecursionlimit(9999)
def piece(o, zone, plus=(), moins=()):
    m = bleu & poly([(x + o[0], y + o[1]) for x, y in zone])
    for p in plus: m = m | poly([(x + o[0], y + o[1]) for x, y in p])
    for p in moins: m = m & ~poly([(x + o[0], y + o[1]) for x, y in p])
    return contour(m)
A, C = (900, 380), (2020, 380); at = lambda o, x, y: [x + o[0], y + o[1]]
rond = lambda x, y, r: [(x + r * math.cos(t), y + r * math.sin(t)) for t in np.linspace(0, 6.283, 40)]
gens = {
  'cliente': { 'corps': piece(A, [(40, 196), (285, 196), (285, 985), (108, 985), (108, 920), (130, 915), (130, 800), (40, 800)]), 'tete': piece(A, [(80, 30), (275, 30), (275, 215), (215, 240), (130, 240), (80, 215)]),
    'cou': at(A, 164, 218), 'epaule': at(A, 158, 300), 'pieds': at(A, 180, 975) },
  'assise': { 'corps': piece(A, [(440, 425), (612, 425), (612, 1000), (760, 1000), (765, 640), (586, 640), (612, 560), (612, 425)][:0] or [(440, 420), (640, 420), (600, 588), (588, 640), (600, 686), (765, 686), (765, 900), (852, 930), (852, 978), (690, 978), (668, 900), (668, 700), (440, 800)], plus=[[(468, 740), (640, 740), (672, 800), (672, 812), (480, 812)], [(560, 700), (740, 700), (748, 800), (700, 850), (672, 830), (672, 790), (560, 790)]]),
    'tete': piece(A, [(503, 320), (610, 320), (610, 442), (575, 465), (508, 440)]), 'queue': piece(A, [(440, 330), (506, 330), (506, 372), (490, 480), (440, 480)], plus=[rond(503, 352, 11)]),
    'avant': piece(A, [(584, 580), (742, 580), (742, 650), (584, 650)], plus=[rond(596, 619, 25)]), 'cou': at(A, 540, 440), 'attache': at(A, 506, 350), 'coude': at(A, 596, 619) },
  'client': { 'corps': piece(C, [(110, 215), (300, 215), (303, 420), (310, 570), (310, 978), (150, 978), (150, 940), (131, 850), (110, 700)]), 'tete': piece(C, [(140, 75), (300, 75), (300, 225), (262, 245), (180, 235), (140, 210)]),
    'avant': piece(C, [(296, 300), (402, 300), (398, 390), (296, 425)], plus=[rond(296, 392, 29)]), 'cou': at(C, 226, 222), 'epaule': at(C, 222, 296), 'coude': at(C, 296, 392), 'main': at(C, 392, 345), 'pieds': at(C, 200, 975) },
  'barista': { 'corps': piece(C, [(648, 215), (862, 215), (862, 486), (653, 486)], plus=[[(736, 250), (836, 262), (846, 486), (736, 486)], [(653, 440), (850, 440), (856, 700), (653, 700)], [(720, 232), (792, 226), (820, 252), (838, 300), (720, 300)]]), 'tete': piece(C, [(675, 75), (812, 75), (812, 215), (790, 240), (712, 240), (675, 215)]),
    'avant': piece(C, [(550, 300), (655, 300), (655, 418), (550, 385)], plus=[rond(655, 385, 29)]), 'cou': at(C, 748, 222), 'epaule': at(C, 730, 300), 'coude': at(C, 655, 385), 'main': at(C, 560, 342) },
}
# la tasse que se passent les deux mains : un gobelet de 36 sur 60, tenu par le milieu
json.dump(gens, open('public/ombres/scene.json', 'w'), separators=(',', ':'))
for k, g in gens.items(): print(k, {a: len(b) for a, b in g.items() if isinstance(b[0], list)})
q = Image.new('RGB', (W, H), (231, 224, 214)); d = ImageDraw.Draw(q, 'RGBA')
for g in gens.values():
    for (k, v), c in zip([(k, v) for k, v in g.items() if isinstance(v[0], list)], [(27, 79, 182, 150), (182, 60, 40, 150), (40, 150, 80, 150), (150, 80, 180, 150)]): d.polygon([tuple(p) for p in v], fill=c)
    for k, v in g.items():
        if not isinstance(v[0], list): d.ellipse((v[0] - 6, v[1] - 6, v[0] + 6, v[1] + 6), fill=(0, 0, 0, 255))
if len(sys.argv) > 1: q.crop((900, 400, 2950, 1400)).save(sys.argv[1], quality=88)
