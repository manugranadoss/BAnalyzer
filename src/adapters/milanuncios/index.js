const { fetchPage } = require("../../lib/fetch-page");
const { extractJsonLdBlocks, extractNextData, findProductNode } = require("../../lib/parse");
const { searchReservedComps } = require("../../lib/wallapop-search");
const { identifyProduct } = require("../../lib/identify-product");
const { buildMilanunciosSellerReliability } = require("./helpers");
const { extractMilanunciosData, buildMilanunciosMetrics } = require("./parse");

async function extractMilanunciosListing(url) {
  const page = await fetchPage(url);
  const jsonLdBlocks = extractJsonLdBlocks(page.html);
  const nextData = extractNextData(page.html);
  const product = findProductNode(jsonLdBlocks);

  const data = extractMilanunciosData(page.html, nextData, product);

  const reliability = buildMilanunciosSellerReliability({
    rating: data.sellerRating,
    reviewCount: data.sellerReviewCount,
    isVerified: data.isVerified,
  });

  let productInfo = null;
  let comps = null;
  if (data.title) {
    const failedComps = (err) => ({
      ok: false,
      reason: `Busqueda de comparables fallida: ${err instanceof Error ? err.message : "error desconocido"}.`,
      items: [], available: [], average: null, lastPrice: null, count: 0,
    });

    productInfo = await identifyProduct(data.title, data.imageUrls ?? []).catch(() => null);
    const searchQuery = productInfo?.searchQuery || data.title;
    comps = await searchReservedComps(searchQuery).catch(failedComps);
  }

  return {
    title: data.title,
    productInfo: productInfo || null,
    sellerProfile: {
      name: data.sellerName || null,
      rating: data.sellerRating,
      reviewCount: data.sellerReviewCount,
      salesCount: null,
      reliabilityScore: reliability.score,
      profileUrl: null,
      city: null,
    },
    metrics: buildMilanunciosMetrics({ ...data, comps, reliability }),
    comps,
  };
}

const milanunciosAdapter = {
  key: "milanuncios",
  name: "milanuncios-adapter",
  status: "live-fetch",
  supportsLiveFetch: true,
  requiredFields: ["listingPrice", "shippingAvailability", "title", "description", "sellerProfile", "sellerReviews"],
  nextSteps: [
    "Verificar estructura JSON-LD real en paginas de Milanuncios.",
    "Confirmar campos de vendedor disponibles publicamente.",
    "Ajustar patrones de extraccion con HTML real.",
  ],
  extractListing: extractMilanunciosListing,
};

module.exports = { milanunciosAdapter };
