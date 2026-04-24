const { fetchPage } = require("../fetch-page");
const { extractNextData } = require("../parse");
const { headlessSearchWallapop } = require("../fetch-headless");
const { buildSearchKeywords, extractApiSearchItems, extractSearchItems, extractItemPrice, isReserved, isAccessoryItem, passesQualityFilter } = require("./parse");

/**
 * Search Wallapop for items similar to `title` and return those with
 * "reservado" status as price comparables.
 */
async function searchReservedComps(title, options = {}) {
  const { maxItems = 20 } = options;

  const keywords = buildSearchKeywords(title);
  if (!keywords) {
    return {
      ok: false,
      reason: "No se han podido extraer palabras clave del titulo.",
      keywords: "",
      items: [],
      average: null,
      lastPrice: null,
      count: 0,
    };
  }

  let allItems = [];
  try {
    allItems = await headlessSearchWallapop(keywords);
  } catch (err) {
    return {
      ok: false,
      reason: `Error al buscar comparables: ${err instanceof Error ? err.message : "error desconocido"}.`,
      keywords,
      items: [],
      average: null,
      lastPrice: null,
      count: 0,
    };
  }

  // Drop accessories (fundas, cargadores, protectores…) so they never
  // contaminate price comparables for the main product.
  const productItems = allItems.filter((i) => !isAccessoryItem(i.title));

  const reserved = productItems.filter(isReserved).slice(0, maxItems);
  const available = productItems.filter((i) => !isReserved(i));

  // Drop low-quality or potentially fraudulent items (listing score < 60 OR
  // seller score < 60 when seller data is available).
  const qualityReserved = reserved.filter(passesQualityFilter);
  const qualityAvailable = available.filter(passesQualityFilter);

  // Drop price outliers: filter quality-reserved to ±60% of their own median
  const rawPrices = qualityReserved.map(extractItemPrice).filter((p) => p != null && p >= 5);
  const median = rawPrices.length > 0
    ? rawPrices.slice().sort((a, b) => a - b)[Math.floor(rawPrices.length / 2)]
    : null;
  const filteredReserved = median
    ? qualityReserved.filter((item) => {
        const p = extractItemPrice(item);
        return p != null && p >= median * 0.4 && p <= median * 1.6;
      })
    : qualityReserved;

  const toComp = (item) => ({
    title: item.title || "Sin titulo",
    price: extractItemPrice(item),
    id: item.id || null,
    url: (item.web_slug || item.webSlug)
      ? `https://es.wallapop.com/item/${item.web_slug || item.webSlug}`
      : null,
  });

  if (qualityReserved.length === 0) {
    const availableBelow = qualityAvailable
      .map(toComp)
      .filter((i) => i.price != null && i.price > 0)
      .sort((a, b) => a.price - b.price)
      .slice(0, 12);

    return {
      ok: true,
      reason: allItems.length === 0
        ? "La busqueda no devolvio resultados parseables."
        : reserved.length === 0
          ? `Se encontraron ${allItems.length} items pero ninguno esta reservado.`
          : `Se encontraron ${reserved.length} reservados pero ninguno supera los umbrales de calidad (anuncio ≥60, vendedor ≥60).`,
      keywords,
      items: [],
      available: availableBelow,
      average: null,
      lastPrice: null,
      count: 0,
    };
  }

  const prices = filteredReserved.map(extractItemPrice).filter((p) => p != null && p >= 5);
  const average = prices.length > 0
    ? Math.round((prices.reduce((a, b) => a + b, 0) / prices.length) * 100) / 100
    : null;
  const lastPrice = prices.length > 0 ? prices[0] : null;

  const comps = filteredReserved.map(toComp);

  const availableBelow = qualityAvailable
    .map(toComp)
    .filter((i) => i.price != null && i.price > 0 && (average == null || i.price < average))
    .sort((a, b) => a.price - b.price)
    .slice(0, 12);

  return {
    ok: true,
    keywords,
    items: comps,
    available: availableBelow,
    average,
    lastPrice,
    count: prices.length,
    source: "wallapop-reserved-search",
  };
}

module.exports = { searchReservedComps, buildSearchKeywords };
