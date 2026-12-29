/** Le catalogue. Une entrée = une pièce, une fiche, une place au portant ou dans le rai. Un champ absent ne s'affiche pas. */
import { defineCollection } from 'astro:content';
import { file } from 'astro/loaders';
import { z } from 'astro/zod';

const part = z.number().min(0).max(1);
export const collections = {
  catalogue: defineCollection({
    loader: file('src/content/catalogue.json'),
    schema: z.object({
      monde: z.enum(['fil', 'grain']),
      ordre: z.number().int(),
      nom: z.string(), accroche: z.string(), texte: z.string(),
      quoi: z.string(),                                              // ce que c'est, en clair : « Cartable en cuir »
      faits: z.array(z.string()).length(3),                          // trois choses qu'on peut vérifier, juste sous le bouton
      ordi: z.object({ plein: z.array(z.enum(['13', '14', '15'])), conseil: z.string().nullable() }).nullable(),   // les ordinateurs qui rentrent, et le sac à prendre sinon
      avec: z.array(z.string()),                                     // ce qui va avec, dans l'ordre
      gestes: z.object({ titre: z.string(), mode: z.enum(['suite', 'bascule']), vues: z.array(z.object({ image: z.string(), alt: z.string(), titre: z.string(), texte: z.string() })).min(2) }).nullable(),
      mesures: z.string().nullable(),
      prix_ttc: z.number().positive().nullable(),                    // null : « Prix à venir ». Ne jamais mettre un prix d'exemple.
      disponible: z.boolean(),
      poids: part,                                                   // 1 = lourd : se balance peu
      fils: z.array(z.tuple([part, part])),                          // points d'accroche du fil sur l'image
      image: z.object({ largeur: z.number().int(), hauteur: z.number().int() }),
      photo: z.object({ alt: z.string() }).nullable()               // img/photo/<id>-avant.webp et -apres.webp, 4 / 5, même cadrage au pixel près
    })
  })
};
