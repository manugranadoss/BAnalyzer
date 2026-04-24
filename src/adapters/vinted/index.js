const { fetchPage } = require("../../lib/fetch-page");
const { extractJsonLdBlocks, extractNextData, findProductNode } = require("../../lib/parse");
const { searchReservedComps } = require("../../lib/wallapop-search");
const { identifyProduct } = require("../../lib/identify-product");
const { reputationToRating, buildVintedSellerReliability } = require("./helpers");
const { extractVintedData, buildVintedMetrics } = require("./parse");

async function extractVintedListing(url) {
  const page = await fetchPage(url);
  const nextData = extractNextData(page.html);
  const jsonLdBlocks = extractJsonLdBlocks(page.html);
  const product = findProductNode(jsonLdBlocks);

  const data = extractVintedData(page.html, nextData, jsonLdBlocks, product);

  const sellerRating = reputationToRating(data.feedbackReputation);
  const reliability = buildVintedSellerReliability({
    feedbackReputation: data.feedbackReputation,
    reviewCount: data.sellerReviewCount,
    sellerType: data.sellerType,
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
      rating: sellerRating,
      reviewCount: data.sellerReviewCount,
      salesCount: data.sellerSalesCount,
      reliabilityScore: reliability.score,
      profileUrl: data.sellerProfileUrl,
      city: null,
    },
    metrics: buildVintedMetrics({ ...data, comps, sellerRating, reliability }),
    comps,
  };
}

const vintedAdapter = {
  key: "vinted",
  name: "vinted-adapter",
  status: "live-fetch",
  supportsLiveFetch: true,
  requiredFields: ["listingPrice", "buyerProtection", "shippingCost", "title", "description", "sellerRating", "sellerReviews"],
  nextSteps: [
    "Verificar estructura real de __NEXT_DATA__ en paginas de Vinted ES.",
    "Mapear tarifa de servicio y proteccion del comprador con precision.",
    "Cruzar con historico real de vendidos comparables.",
  ],
  extractListing: extractVintedListing,
};

module.exports = { vintedAdapter };
