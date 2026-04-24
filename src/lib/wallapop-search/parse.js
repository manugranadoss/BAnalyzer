const { parseNumber } = require("../parse");

/* ─────────────────────────────────────────────────────────────────────────
   QUALITY FILTER
   Comparables are only used if their listing quality AND seller profile
   meet minimum trust thresholds, preventing fraudulent or poor-quality
   listings from skewing the price estimates.
   ───────────────────────────────────────────────────────────────────────── */

const COMP_LISTING_MIN = 30;
const COMP_SELLER_MIN  = 30;

function scoreCompListing(item) {
  const photoCount = Array.isArray(item.images) ? item.images.length : 0;
  const raw = item.description;
  const desc = typeof raw === "string" ? raw : (raw?.original ?? "");
  return Math.min(
    Math.max(Math.round(photoCount * 8 + Math.min(desc.trim().length / 12, 28)), 10),
    95
  );
}

function scoreCompSeller(item) {
  const user = item.user || item.seller || {};
  const rating  = parseNumber(user.score_avg)             ?? parseNumber(user.rating)                      ?? null;
  const reviews = parseNumber(user.reviews_count)         ?? parseNumber(user.counters?.reviews)            ?? parseNumber(user.stats?.ratings?.reviews) ?? null;
  const sells   = parseNumber(user.counters?.sells)       ?? parseNumber(user.counters?.sold)               ?? parseNumber(user.stats?.counters?.sold)   ?? null;

  const hasData = rating != null || reviews != null || sells != null;
  if (!hasData) return { score: null, hasData: false };

  let score = 15;
  if (rating  != null) score += (rating / 5) * 35;
  if (reviews != null) score += Math.min(Math.log10(reviews + 1) / Math.log10(151) * 15, 15);
  if (sells   != null) score += Math.min(Math.log10(sells   + 1) / Math.log10(201) * 25, 25);

  return { score: Math.min(Math.max(Math.round(score), 10), 98), hasData: true };
}

function passesQualityFilter(item) {
  if (scoreCompListing(item) < COMP_LISTING_MIN) return false;
  const { score, hasData } = scoreCompSeller(item);
  if (hasData && score < COMP_SELLER_MIN) return false;
  return true;
}

const NOISE_WORDS = new Set([
  "wallapop", "vinted", "milanuncios", "item", "items", "anuncio", "vendo",
  "venta", "vender", "comprar", "segunda", "mano", "usado", "usada",
  "es", "com", "https", "http", "www", "app", "search",
]);

/* ─────────────────────────────────────────────────────────────────────────
   ACCESSORY FILTER
   Items whose title leads with an accessory keyword are NOT the product
   being searched — they are accessories for it. Filter them out so that
   "funda New Nintendo 3DS XL" never pollutes comparables for the console.
   ───────────────────────────────────────────────────────────────────────── */

const ACCESSORY_WORDS = new Set([
  // Fundas y protección física
  "funda", "fundas", "carcasa", "carcasas", "estuche", "estuches",
  "bolsa", "bolsas", "mochila", "mochilas", "forro", "forros",
  "protector", "protectores", "bumper",
  // Pantalla
  "cristal", "templado", "lamina", "laminas", "pelicula", "peliculas",
  // Cables y alimentación
  "cargador", "cargadores", "cable", "cables", "adaptador", "adaptadores",
  "alimentador", "bateria", "baterias", "pila", "pilas",
  // Soportes
  "soporte", "soportes", "base", "bases", "dock", "docking",
  // Mandos / periféricos sueltos
  "mando", "mandos", "joystick", "joysticks", "auriculares", "cascos",
  "auricular", "headset",
  // Cosméticos / decoración
  "correa", "correas", "stylus", "lapiz", "lapices",
  "pegatina", "pegatinas", "vinilo", "vinilos", "skin", "skins",
  "tapa", "tapas", "cubierta", "cubiertas",
  // Repuestos / recambios
  "repuesto", "repuestos", "recambio", "recambios", "pantalla",
  // Accesorios explícitos
  "accesorio", "accesorios", "kit",
]);

// Palabras de inicio de título que NO clasifican como accesorio
const SKIP_LEAD_WORDS = new Set([
  "el", "la", "los", "las", "un", "una", "unos", "unas",
  "de", "para", "con", "y", "e", "o", "a", "se", "en",
  "vendo", "venta", "nuevo", "nueva", "nuevos", "nuevas",
]);

/**
 * Returns true when the item title is clearly an accessory/peripheral FOR
 * the searched product rather than the product itself.
 * Strategy: inspect the first 2 meaningful words (skip articles/prepositions).
 */
function isAccessoryItem(itemTitle) {
  if (!itemTitle || typeof itemTitle !== "string") return false;

  const words = itemTitle
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\w\s]/g, " ")
    .split(/\s+/)
    .filter(Boolean);

  let checked = 0;
  for (const w of words) {
    if (SKIP_LEAD_WORDS.has(w)) continue;
    if (ACCESSORY_WORDS.has(w)) return true;
    checked++;
    if (checked >= 2) break;
  }
  return false;
}

/* ─────────────────────────────────────────────────────────────────────────
   KEYWORD BUILDER
   ───────────────────────────────────────────────────────────────────────── */

function extractApiSearchItems(json) {
  if (!json) return [];
  // Wallapop v3 section/component API shapes
  if (Array.isArray(json.data?.section?.payload?.items)) return json.data.section.payload.items;
  if (Array.isArray(json.data?.section?.items)) return json.data.section.items;
  if (Array.isArray(json.data?.components)) {
    const items = [];
    for (const c of json.data.components) {
      if (Array.isArray(c?.data?.items)) items.push(...c.data.items);
      else if (Array.isArray(c?.items)) items.push(...c.items);
    }
    if (items.length > 0) return items;
  }
  // General search / listing shapes
  if (Array.isArray(json.search_objects)) return json.search_objects;
  if (Array.isArray(json.data?.search_objects)) return json.data.search_objects;
  if (Array.isArray(json.data?.items)) return json.data.items;
  if (Array.isArray(json.items)) return json.items;
  if (Array.isArray(json.results)) return json.results;
  // Nested data.data
  if (json.data && typeof json.data === "object") return extractApiSearchItems(json.data);
  return [];
}

/**
 * When a title describes a bundle ("PS5 + DualSense", "Switch 2 - Caja y Accesorios"),
 * extract only the primary product (before the separator) so that the search stays
 * focused on the main item rather than mixing in accessory names.
 */
function extractPrimaryProduct(title) {
  for (const sep of [" + ", " & "]) {
    const idx = title.indexOf(sep);
    if (idx > 2) return title.slice(0, idx).trim();
  }
  const dashIdx = title.indexOf(" - ");
  if (dashIdx > 2) return title.slice(0, dashIdx).trim();
  const softMatch = title.match(/ (con |más |y accesorios|y funda|y cargador)/i);
  if (softMatch && softMatch.index > 3) return title.slice(0, softMatch.index).trim();
  return title;
}

function buildSearchKeywords(title) {
  if (!title || typeof title !== "string") return "";
  const primary = extractPrimaryProduct(title);
  return primary
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\w\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 0 && !NOISE_WORDS.has(w) && (w.length > 1 || /^\d+$/.test(w)))
    .slice(0, 4)
    .join(" ")
    .trim();
}

function extractSearchItems(nextData) {
  if (!nextData) return [];
  const props = nextData?.props?.pageProps;
  if (!props) return [];
  for (const key of ["searchObjects", "initialItems", "items", "results", "searchItems", "listingItems"]) {
    const candidate = props[key];
    if (Array.isArray(candidate) && candidate.length > 0) return candidate;
  }
  if (props.section?.payload?.items) return props.section.payload.items;
  return [];
}

function extractItemPrice(item) {
  return (
    parseNumber(item?.price?.amount) ||
    parseNumber(item?.price) ||
    parseNumber(item?.salePrice?.amount) ||
    parseNumber(item?.sale_price?.amount) ||
    null
  );
}

function isReserved(item) {
  return (
    item?.reserved?.flag === true ||
    item?.flags?.reserved === true ||
    item?.reserved === true ||
    item?.status === "reserved" ||
    item?.state === "reserved"
  );
}

module.exports = {
  buildSearchKeywords,
  extractApiSearchItems,
  extractSearchItems,
  extractItemPrice,
  isReserved,
  isAccessoryItem,
  passesQualityFilter,
};
