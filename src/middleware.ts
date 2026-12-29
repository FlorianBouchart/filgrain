/** Typographie française : pas de « ? » ni de « : » seul en début de ligne. On ne touche qu'au texte visible. */
import { defineMiddleware } from 'astro:middleware';
export const onRequest = defineMiddleware(async (_, suite) => {
  const r = await suite(); if (!r.headers.get('content-type')?.includes('text/html')) return r;
  let brut = false; const t = (await r.text()).split(/(<[^>]*>)/).map(m => { if (m[0] === '<') { if (/^<(script|style|title)\b/i.test(m)) brut = true; if (/^<\/(script|style|title)/i.test(m)) brut = false; return m; } return brut ? m : m.replace(/ ([?!:;»€])/g, '\u00a0$1').replace(/ × /g, '\u00a0×\u00a0').replace(/« /g, '«\u00a0').replace(/(\d) (?=(cm|m|cl|pouces|jours|h)\b)/g, '$1\u00a0'); }).join('');
  return new Response(t, { status: r.status, headers: r.headers });
});
