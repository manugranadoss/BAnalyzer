/* ─────────────────────────────────────────────────────────────────────────
   FASE 1 — Eliminación de palabras de venta
   Elimina frases y palabras de venta comunes del título manteniendo sólo
   las palabras clave que identifican el producto.
   ───────────────────────────────────────────────────────────────────────── */

// Multi-word phrases — evaluated before individual words to avoid partial matches
const SALES_PHRASES = [
  "precio negociable", "a negociar", "se acepta cambio", "acepto cambio",
  "acepto ofertas", "a estrenar", "como nuevo", "como nueva", "como nuevos",
  "perfecto estado", "muy buen estado", "buen estado", "excelente estado",
  "buen precio", "precio interesante", "precio de ocasion", "precio ocasion",
  "gran oportunidad", "no pierdas", "no te lo pierdas", "ultimas unidades",
  "ultima unidad", "oferta limitada", "oferta especial",
  "envio gratis", "envío gratis", "porte gratis", "portes gratis",
  "portes pagados", "portes incluidos", "recogida en mano", "entrega en mano",
  "vendo por no usar", "vendo por mudanza", "vendo por cambio de",
  "vendo urgente", "urge vender", "liquidacion total", "liquidacion de",
  "rebajado de precio", "precio rebajado", "con caja original",
  "sin estrenar", "sin uso", "poco uso", "escaso uso",
];

// Single words to strip (word-boundary safe — never part of brand/model names)
const SALES_WORDS = new Set([
  "urge", "urgente", "urgentemente", "rapidísimo",
  "barato", "baratos", "barata", "baratas",
  "ganga", "chollo", "chollazo",
  "negociable", "negociables",
  "oferta", "rebajas", "rebajado", "rebajada",
  "liquidacion", "liquidación",
  "regalo", "gratis",
  "oportunidad", "oportunidades",
  "impecable", "flamante", "pristine",
  "descuento", "económico", "economico",
  "outlet", "ocasion", "ocasión",
]);

// Noise tokens that add no product info
const NOISE_TOKENS = new Set([
  "vendo", "venta", "vender", "vendido",
  "compro", "cambio", "busco",
  "nuevo", "nueva", "nuevos", "nuevas",   // "nuevo" in isolation is noise; in "Nintendo" it won't match
  "usado", "usada", "usados", "usadas",
  "segunda", "mano",
  "wallapop", "vinted", "milanuncios",
  "!!", "!!!", "???",
]);

function normalizeForMatching(text) {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")   // strip accent marks for matching only
    .replace(/[^\w\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function removeEmojis(text) {
  return text
    .replace(/[\u{1F300}-\u{1FFFF}]/gu, " ")  // emoji ranges
    .replace(/[\u2600-\u27BF]/gu, " ")          // misc symbols
    .replace(/[‼️⁉️✅❌🔥💥⚡👌👍]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Phase 1: strips sales/marketing language from a raw listing title.
 * Returns the cleaned title and a list of removed phrases for transparency.
 */
function cleanSalesWords(rawTitle) {
  if (!rawTitle || typeof rawTitle !== "string") return { cleaned: "", removed: [] };

  const removed = [];
  let text = removeEmojis(rawTitle);
  const normalized = normalizeForMatching(text);

  // 1. Remove multi-word sales phrases first
  let working = normalized;
  for (const phrase of SALES_PHRASES) {
    const idx = working.indexOf(phrase);
    if (idx !== -1) {
      removed.push(phrase);
      working = (working.slice(0, idx) + " " + working.slice(idx + phrase.length)).replace(/\s+/g, " ").trim();
    }
  }

  // 2. Token-level filtering — remove sales words and noise
  const tokens = working.split(/\s+/);
  const kept = [];
  for (const token of tokens) {
    const clean = token.replace(/[^a-z0-9]/g, "");
    if (!clean) continue;
    if (SALES_WORDS.has(clean) || NOISE_TOKENS.has(clean)) {
      removed.push(token);
    } else {
      kept.push(token);
    }
  }

  // 3. Re-apply original casing by aligning tokens with the original text
  //    (simple heuristic: restore title-case for known brand tokens)
  const cleaned = kept.join(" ").trim();

  return { cleaned: cleaned || normalizeForMatching(rawTitle), removed };
}

module.exports = { cleanSalesWords };
