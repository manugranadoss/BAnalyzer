const { detectMarketplace, normalizeListingUrl, inferCategory, inferListingTitle } = require("./lib/marketplaces");
const { buildMetricState, buildBlockedProfitability, buildProfitability, buildExtractionPlan } = require("./lib/report");
const { getMarketplaceAdapter } = require("./adapters");

async function analyzeListingUrl(rawUrl) {
  const cleanedUrl = typeof rawUrl === "string" ? rawUrl.trim() : "";
  const normalized = normalizeListingUrl(cleanedUrl);

  if (!normalized.isValid) {
    return {
      ok: false,
      error: "La URL no es valida.",
      request: { url: cleanedUrl || "" },
    };
  }

  const marketplace = detectMarketplace(normalized.url);
  const adapter = getMarketplaceAdapter(marketplace.key);
  const category = inferCategory(normalized.slug);
  let title = inferListingTitle(normalized.slug);
  const extractionPlan = buildExtractionPlan(adapter, normalized.url);
  const sellerProfile = {
    name: null,
    rating: null,
    reviewCount: null,
    salesCount: null,
  };
  const metrics = {
    askingPrice: buildMetricState("missing", "Requiere leer la pagina del anuncio."),
    shippingCost: buildMetricState("missing", "Requiere leer las condiciones de envio del anuncio."),
    soldAverage: buildMetricState("missing", "Requiere una fuente real de ventas cerradas comparables."),
    lastSoldPrice: buildMetricState("missing", "Requiere historico real del ultimo vendido comparable."),
    sellerTrust: buildMetricState("missing", "Requiere perfil real, rating y reseñas verificadas."),
    listingTrust: buildMetricState("missing", "Requiere fotos, descripcion y estado reales del anuncio."),
    repairDecision: buildMetricState("blocked", "Requiere detectar defectos reales y coste estimado de arreglo."),
  };

  const notes = [
    `Marketplace detectado: ${marketplace.label}.`,
    category === "Categoria sin confirmar"
      ? "La categoria no puede confirmarse solo con la URL."
      : `Categoria inferida desde la URL: ${category}.`,
  ];

  let comps = null;
  let productInfo = null;

  if (typeof adapter.extractListing === "function") {
    try {
      const extracted = await adapter.extractListing(normalized.url);
      Object.assign(metrics, extracted.metrics);
      if (extracted.title) title = extracted.title;
      if (extracted.sellerProfile) Object.assign(sellerProfile, extracted.sellerProfile);
      if (extracted.comps) comps = extracted.comps;
      if (extracted.productInfo) productInfo = extracted.productInfo;
      notes.push("Se han extraido señales publicas reales del anuncio.");
      if (productInfo) {
        notes.push(`Producto identificado: ${productInfo.product}${productInfo.model ? " · " + productInfo.model : ""} (confianza: ${productInfo.confidence}).`);
      }
      if (comps && comps.ok && comps.count > 0) {
        notes.push(`Se han encontrado ${comps.count} comparables reservados en Wallapop (keywords: "${comps.keywords}").`);
      }
    } catch (error) {
      notes.push(
        `La extraccion live ha fallado: ${error instanceof Error ? error.message : "error desconocido"}.`
      );
    }
  } else {
    notes.push("El marketplace detectado aun no tiene extractor live implementado.");
  }

  return {
    ok: true,
    request: {
      url: normalized.url,
      analyzedAt: new Date().toISOString(),
    },
    listing: {
      marketplace: marketplace.label,
      marketplaceKey: marketplace.key,
      adapterStatus: adapter.status,
      categoryCandidate: productInfo?.category || category,
      titleCandidate: title,
      productInfo: productInfo || null,
      slug: normalized.slug,
      extractionPlan,
      sellerProfile,
    },
    metrics,
    comps,
    profitability: buildProfitability(metrics),
    notes: [...notes, "No se devuelve ninguna cifra inventada cuando no existe una fuente verificable."],
    nextSteps: adapter.nextSteps,
  };
}

module.exports = { analyzeListingUrl };
