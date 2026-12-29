// Läser ut vad en webbläsare hämtar ur en HTML-sida. Används av både k6.js och jamfor.mjs (som kontrollerar den mot Chrome).
// skarm: { bredd: CSS-pixlar, tathet: skärmens pixeltäthet, lata: ta med loading="lazy" }

export function resurserI(html, skarm) {
  const ut = [];
  for (const [t] of html.matchAll(/<script\b[^>]*>/gi)) if (attr(t, 'src') && !/\snomodule/i.test(t)) ut.push(attr(t, 'src'));
  for (const [t] of html.matchAll(/<link\b[^>]*>/gi)) if (/^(stylesheet|preload)$/i.test(attr(t, 'rel')) && !/^image$/i.test(attr(t, 'as'))) ut.push(attr(t, 'href'));
  return [...ut, ...bilderI(html, skarm)].filter(Boolean);
}

export function bilderI(html, skarm) {
  // <noscript> innehåller reservbilder som en webbläsare med JavaScript aldrig hämtar
  const synlig = html.replace(/<noscript\b[\s\S]*?<\/noscript>/gi, '');
  return [...synlig.matchAll(/<img\b[^>]*>/gi)].map((m) => m[0])
    .filter((t) => skarm.lata || !/loading="lazy"/i.test(t))
    .map((t) => valjBild(attr(t, 'src'), attr(t, 'srcset'), attr(t, 'sizes'), skarm))
    .filter((u) => u && !u.startsWith('data:'));
}

const attr = (tagg, namn) => ((tagg.match(new RegExp(`\\s${namn}="([^"]*)"`, 'i')) || [])[1] || '').replace(/&amp;/g, '&');

// Samma regler som Chrome: räkna om varje kandidat till pixeltäthet och välj efter skärmens täthet
function valjBild(src, srcset, sizes, { bredd, tathet }) {
  const plats = platsbredd(sizes, bredd);
  const val = srcset.split(/,\s+/).map((v) => v.trim().split(/\s+/)).filter((v) => v[0])
    .map(([u, d = '1x']) => ({ u, d: d.endsWith('w') ? parseFloat(d) / plats : parseFloat(d) }));
  if (!val.length) return src;
  if (!/\d+w(,|\s*$)/.test(srcset) && src && !val.some((v) => v.d === 1)) val.push({ u: src, d: 1 });
  val.sort((a, b) => a.d - b.d);
  for (let i = 0; i < val.length - 1; i++) {
    const denna = val[i].d, nasta = val[i + 1].d;
    if (nasta < tathet) continue;
    return (tathet <= 1 && tathet > denna) || tathet >= Math.sqrt(denna * nasta) ? val[i + 1].u : val[i].u;
  }
  return val[val.length - 1].u;
}

// Hur bred bilden blir på sidan enligt sizes-attributet, i CSS-pixlar
function platsbredd(sizes, bredd) {
  const px = (t) => { const m = t.match(/([\d.]+)(px|vw|rem|em)/); return m ? Number(m[1]) * { px: 1, vw: bredd / 100, rem: 16, em: 16 }[m[2]] : bredd; };
  for (const del of sizes.split(/,(?![^(]*\))/).map((d) => d.trim()).filter(Boolean)) {
    const villkor = [...del.matchAll(/\((min|max)-width:\s*([\d.]+(?:px|rem|em))\)/g)];
    if (villkor.every(([, typ, v]) => (typ === 'min' ? bredd >= px(v) : bredd <= px(v)))) return px(del.replace(/\((?:min|max)-width:[^)]*\)/g, ''));
  }
  return bredd;
}
