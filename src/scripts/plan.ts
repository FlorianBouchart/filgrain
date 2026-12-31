/** Le plan de la boutique, en pixels de la scène : où est chaque pièce, et ce qu'on cadre selon la page. Lu par Scene.astro et par scene.ts. */
export type Ou = 'mur' | 'fil' | 'grain'; export type Cote = 'fil' | 'grain';
export interface Place { /** gauche, haut, largeur */ x: number; y: number; l: number; /** suspendue à une patère : elle se balance autour de ce point */ pivot?: readonly [number, number]; /** distance au mur : 1, l'ombre est tout près */ loin?: number }
export const PLACES: Record<string, Place> = {
  carre: { x: 78, y: 354, l: 372, pivot: [264, 350] },
  lunettes: { x: 641, y: 554, l: 146, loin: 0.8 },
  gants: { x: 875, y: 476, l: 112, pivot: [930, 470] },
  plisse: { x: 142, y: 848, l: 208, loin: 2.6 },
  double: { x: 520, y: 912, l: 292, loin: 2 },
  echarpe: { x: 1322, y: 320, l: 282, pivot: [1462, 322] },
  foulard: { x: 1682, y: 350, l: 410, pivot: [1890, 352] },
  parapluie: { x: 1960, y: 866, l: 560, loin: 2.4 },
  boite: { x: 3336, y: 586, l: 184, loin: 2 },
  tasse: { x: 3564, y: 690, l: 224, loin: 1.4 },
  gobelet: { x: 3826, y: 640, l: 166, loin: 2 }
};
/** Le décor : x, largeur. Il commence 360 px au-dessus de la scène et fait 1800 px de haut. */
export const DECOR = { fil: { x: -320, l: 3080 }, grain: { x: 880, l: 3380 }, haut: -360, h: 1800 } as const;
/** Ce qu'on doit voir : x0, y0, x1, y1. Au téléphone, sur un côté, la hauteur commande : on ne donne que le milieu. */
export const CADRES = {
  large: { mur: { fil: [15, -46, 1235, 1440], grain: [2020, -46, 3240, 1440] }, page: { fil: [-20, -46, 2580, 1440], grain: [1230, -46, 4040, 1440] } },
  haut: { mur: { fil: [40, 70, 1190, 1215], grain: [2010, 40, 3240, 1215] }, page: { fil: [430, -90, 430, 1420], grain: [3450, -90, 3450, 1420] } }
} as const;
/** Au téléphone, jusqu'où l'on peut faire glisser le mur. */
export const COURSE = { fil: [-20, 2570], grain: [1240, 4060] } as const;
