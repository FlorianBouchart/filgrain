// Les images de la fiche « de près », recadrées dans les photos du dossier de marque : node outils/images.mjs <dossier filgrain-ii>
// Les photos d'Instagram portent un titre en haut ; on ne garde que la partie sans texte.
import sharp from 'sharp';
const D = process.argv[2]; if (!D) { console.error('Donnez le dossier filgrain-ii.'); process.exit(1); }
const I = D + '/instagram/Filgrain_', M = D + '/marque/photos/Filgrain_', S = 'src/assets/gestes/';
// nom : [source, gauche, haut, largeur, hauteur], en parts de l'image
const R = {
  'carre-cou': [I + '06_Le_Carre_2.jpg', 0, .31, 1, .64], 'carre-anse': [I + '06_Le_Carre_3.jpg', 0, .31, 1, .64], 'carre-poche': [I + '06_Le_Carre_4.jpg', 0, .31, 1, .64],
  'plisse-profil': [I + '04_Le_Plisse_1.jpg', 0, .36, 1, .64], 'plisse-face': [I + '04_Le_Plisse_2.jpg', 0, .36, 1, .64],
  'parapluie-rue': [I + '08_Le_Parapluie_2.jpg', 0, .36, 1, .64], 'parapluie-dessous': [I + '08_Le_Parapluie_1.jpg', 0, .36, 1, .64],
  'double-derriere': [I + '02_Le_Double_3.jpg', .0, .42, .967, .58], 'double-pres': [M + 'Le_Double_detail.jpg', 0, .14, 1, .64],
  'foulard-brun': [M + 'Le_Foulard.jpg', .38, .12, .6, .384], 'foulard-bleu': [M + 'Le_Foulard.jpg', .3, .45, .6, .384],
  'echarpe-col': [M + 'L_Echarpe.jpg', .14, .22, .62, .397], 'echarpe-pans': [M + 'L_Echarpe.jpg', .14, .6, .62, .397],
  'gants-pres': [M + 'Les_Gants_detail.jpg', 0, .1, 1, .64], 'gants-fente': [M + 'Les_Gants_detail.jpg', .2, .1, .55, .352], 'lunettes-pres': [M + 'Les_Lunettes_detail.jpg', 0, .2, 1, .64], 'lunettes-coin': [M + 'Les_Lunettes_detail.jpg', .04, .24, .5, .32],
  'tasse-dessus': [M + 'La_Tasse.jpg', 0, .16, 1, .64], 'cafe-table': [M + 'Le_Cafe.jpg', 0, 0, 1, 1], 'cafe-ordi': [I + '03_Au_cafe_1.jpg', .015, .42, .967, .58], 'cafe-deux': [I + '03_Au_cafe_4.jpg', .015, .42, .967, .58]
};
await Promise.all(Object.entries(R).map(async ([n, [f, x, y, l, h]]) => {
  const m = await sharp(f).metadata(), z = { left: Math.round(x * m.width), top: Math.round(y * m.height), width: Math.floor(l * m.width), height: Math.floor(h * m.height) };
  await sharp(f).extract(z).jpeg({ quality: 92 }).toFile(S + n + '.jpg'); console.log(n, z.width + '×' + z.height);
}));
// La boutique en grand et l'image de partage
await sharp(M + 'La_Boutique.jpg').jpeg({ quality: 88 }).toFile('src/assets/boutique.jpg');
await sharp(D + '/images/Filgrain_les_deux_portes.jpg').resize(1200, 630, { fit: 'cover', position: 'center' }).jpeg({ quality: 88 }).toFile('public/img/partage.jpg');
// Le même mur, à l'ombre : le grain du mur, reporté sur le bleu de la marque
{ const { data, info } = await sharp('public/img/mur.webp').removeAlpha().raw().toBuffer({ resolveWithObject: true }), m = [230, 224, 215], B = [27, 79, 182], out = Buffer.alloc(data.length);
  for (let i = 0; i < data.length; i += 3) { const d = (data[i] - m[0] + data[i + 1] - m[1] + data[i + 2] - m[2]) / 3; for (let k = 0; k < 3; k++) out[i + k] = Math.max(0, Math.min(255, Math.round(B[k] + d * .7))); }
  await sharp(out, { raw: { width: info.width, height: info.height, channels: 3 } }).webp({ quality: 94, smartSubsample: true }).toFile('public/img/mur-ombre.webp'); }
