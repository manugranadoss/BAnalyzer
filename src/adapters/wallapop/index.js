const { fetchPage } = require("../../lib/fetch-page");
const { extractJsonLdBlocks, extractNextData, findProductNode } = require("../../lib/parse");
const { searchReservedComps } = require("../../lib/wallapop-search");
const { identifyProduct } = require("../../lib/identify-product");
const { buildSellerReliability } = require("./helpers");
const { extractWallapopData, buildWallapopMetrics } = require("./parse");

async function extractWallapopListing(url) {
  const page = await fetchPage(url);
  const jsonLdBlocks = extractJsonLdBlocks(page.html);
  const nextData = extractNextData(page.html);
  const product = findProductNode(jsonLdBlocks);
  const pageProps = nextData?.props?.pageProps ?? null;
  const seller = pageProps?.itemSeller ?? null;
  const item = pageProps?.item ?? null;
  const deliveryInfo = pageProps?.itemDeliveryInfo ?? null;
  const sellerCompactMatch = page.html.match(/([A-ZÁÉÍÓÚÑ][\w .&-]{1,60})\s*([0-5][.,]\d)\s*\((\d{1,5})\)/i);

  const data = extractWallapopData(page.html, product, seller, item, deliveryInfo, sellerCompactMatch);

  const reliability = buildSellerReliability({
    sellerRating: data.sellerRating,
    sellerReviewCount: data.sellerReviewCount,
    salesCount: data.salesCount,
    registerDate: seller?.registerDate ?? null,
    shippingAllowed: data.shippingAllowed ?? data.shippingCostAmount != null,
    photoCount: data.photoCount,
    description: data.description,
    isTopProfile: seller?.isTopProfile ?? item?.isTopProfile ?? false,
    listingProtected: seller?.listingProtected ?? false,
  });

  let productInfo = null;
  let comps = null;

  if (data.title) {
    const failedComps = (err) => ({
      ok: false,
      reason: `Busqueda de comparables fallida: ${err instanceof Error ? err.message : "error desconocido"}.`,
      items: [], available: [], average: null, lastPrice: null, count: 0,
    });

    // Identify the exact product model first so the search query is model-specific.
    productInfo = await identifyProduct(data.title, data.imageUrls).catch(() => null);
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
      salesCount: data.salesCount,
      city: data.sellerCity || null,
      profileUrl: data.sellerProfileUrl,
      reliabilityScore: reliability.score,
    },
    metrics: buildWallapopMetrics({ ...data, comps, reliability }),
    comps,
  };
}

const wallapopAdapter = {
  key: "wallapop",
  name: "wallapop-adapter",
  status: "live-fetch",
  supportsLiveFetch: true,
  requiredFields: ["listingPrice", "shippingCost", "title", "description", "sellerRating", "sellerReviews", "listingPhotos"],
  nextSteps: [
    "Robustecer el parser de Wallapop con snapshots HTML reales.",
    "Mapear mejor estado, localizacion y protecciones de compra.",
    "Conectar comparables vendidos reales del mismo modelo.",
  ],
  extractListing: extractWallapopListing,
};

module.exports = { wallapopAdapter };
