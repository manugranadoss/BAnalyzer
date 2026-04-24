const { metric, clamp } = require("../shared");
const { extractFirst, parseNumber } = require("../../lib/parse");
const { normalizeDescription, normalizeCondition } = require("./helpers");

function extractWallapopData(html, product, seller, item, deliveryInfo, sellerCompactMatch) {
  const title =
    (item && typeof item.title === "string" && item.title) ||
    (item && item.title?.original) ||
    (product && product.name) ||
    extractFirst(html, /<title>([^<]+)<\/title>/i);

  const price =
    (item && parseNumber(item.price?.cash?.amount)) ||
    (item && parseNumber(item.price?.amount)) ||
    (product && product.offers && parseNumber(product.offers.price)) ||
    parseNumber(extractFirst(html, /€\s*([\d.,]+)/i)) ||
    parseNumber(extractFirst(html, /([\d.,]+)\s*EUR/i));

  const condition =
    normalizeCondition(item && item.condition) ||
    normalizeCondition(extractFirst(html, /"itemCondition"\s*:\s*"([^"]+)"/i)) ||
    extractFirst(html, /estado[^<:]*[:\s]+([^<]{2,60})/i);

  const sellerName =
    (seller && seller.microName) ||
    extractFirst(html, /"micro_name":"([^"]+)"/i) ||
    extractFirst(html, /"name":"([^"]+)","image"/i) ||
    (sellerCompactMatch ? extractFirst(sellerCompactMatch[1], /(.+)/) : null);

  const sellerRating =
    parseNumber(seller?.stats?.ratings?.average) ||
    parseNumber(seller?.stats?.average_rating) ||
    parseNumber(seller?.rating) ||
    parseNumber(extractFirst(html, /"rating_average":\s*([0-9.]+)/i)) ||
    parseNumber(extractFirst(html, /"average_rating":\s*([0-9.]+)/i)) ||
    parseNumber(extractFirst(html, /"score":\s*([0-5][.,]\d{1,2})/i)) ||
    parseNumber(extractFirst(html, /([0-5][.,]\d{1,2})\s*\(/i)) ||
    (sellerCompactMatch ? parseNumber(sellerCompactMatch[2]) : null);

  const sellerReviewCount =
    parseNumber(seller?.stats?.ratings?.reviews) ||
    parseNumber(seller?.stats?.ratings?.reviews_count) ||
    parseNumber(seller?.stats?.ratings?.count) ||
    parseNumber(seller?.stats?.counters?.reviews) ||
    parseNumber(seller?.reviewsCount) ||
    parseNumber(extractFirst(html, /"received_reviews_count":\s*(\d+)/i)) ||
    parseNumber(extractFirst(html, /"reviews_count":\s*(\d+)/i)) ||
    parseNumber(extractFirst(html, /"num_reviews":\s*(\d+)/i)) ||
    parseNumber(extractFirst(html, /\((\d+)\)\s*rese/i)) ||
    parseNumber(extractFirst(html, /\((\d+)\)\s*reviews/i)) ||
    (sellerCompactMatch ? parseNumber(sellerCompactMatch[3]) : null);

  // Use ?? to avoid dropping a valid 0; parse nullish coalescing across known keys
  const _soldRaw = seller?.stats?.counters?.sold ?? seller?.stats?.counters?.sells ?? seller?.stats?.sells ?? null;
  const salesCount =
    parseNumber(_soldRaw) ||
    parseNumber(seller?.stats?.counters?.products_sold) ||
    parseNumber(extractFirst(html, /"sold_products_count":\s*(\d+)/i)) ||
    parseNumber(extractFirst(html, /"sells":\s*(\d+)/i)) ||
    parseNumber(extractFirst(html, /"sold":\s*(\d+)/i)) ||
    parseNumber(extractFirst(html, /(\d+)\s+ventas/i)) ||
    parseNumber(extractFirst(html, /(\d+)\s+vendidos/i)) ||
    parseNumber(extractFirst(html, /(\d+)\s+products?\s+sold/i)) ||
    parseNumber(extractFirst(html, /(\d+)\s+sales/i));

  const sellerCity = seller?.location ? seller.location.city : null;
  const sellerProfileUrl = (seller && seller.urlShare) || null;

  // item.shipping (SSR) uses isItemShippable / isShippingAllowedByUser
  const itemShipping = item?.shipping ?? null;
  const shippingAllowed =
    deliveryInfo?.shippingAllowed ??
    (itemShipping != null ? (itemShipping.isItemShippable && itemShipping.isShippingAllowedByUser) : null);

  const shippingCostAmount =
    parseNumber(deliveryInfo?.shippingCost?.amount) ||
    parseNumber(deliveryInfo?.price?.amount) ||
    parseNumber(deliveryInfo?.cost) ||
    parseNumber(extractFirst(html, /env[ií]o[^€\d]*([\d,.]+)\s*€/i)) ||
    parseNumber(extractFirst(html, /€\s*([\d,.]+)[^<]{0,30}env[ií]o/i));

  const shippingMessage =
    (shippingCostAmount != null && `Envio: ${shippingCostAmount} €`) ||
    (shippingAllowed === true && "Envio disponible en el anuncio.") ||
    (shippingAllowed === false && "No aparece envio habilitado en el anuncio.") ||
    extractFirst(html, /(env[ií]o[^.]{0,120}\.)/i) ||
    extractFirst(html, /(shipping[^.]{0,120}\.)/i);

  const photoCount = (item && Array.isArray(item.images) ? item.images.length : null);
  const imageUrls = Array.isArray(item?.images)
    ? item.images.map((img) => img?.urls?.medium || img?.urls?.big || img?.urls?.small || (typeof img === "string" ? img : null)).filter(Boolean)
    : [];
  const description = normalizeDescription(
    (item && (typeof item.description === "string" ? item.description : item.description?.original)) ||
    extractFirst(html, /"description":"([^"]+)"/i)
  );

  return { title, price, condition, sellerName, sellerRating, sellerReviewCount,
           salesCount, sellerCity, sellerProfileUrl, shippingMessage, shippingCostAmount, shippingAllowed, photoCount, imageUrls, description };
}

function buildWallapopMetrics({ price, shippingMessage, shippingCostAmount, comps, sellerName, sellerRating,
                                 sellerReviewCount, condition, photoCount, description, reliability }) {
  return {
    askingPrice: price != null
      ? metric("extracted", "Precio extraido del anuncio publicado.", price, "wallapop-html")
      : metric("missing", "No se ha podido extraer el precio del HTML actual.", null, "wallapop-html"),
    shippingCost: shippingCostAmount != null
      ? metric("extracted", shippingMessage, shippingCostAmount, "wallapop-html")
      : shippingMessage
        ? metric("partial", shippingMessage, null, "wallapop-html")
        : metric("missing", "No se ha encontrado un coste de envio publico en el HTML.", null, "wallapop-html"),
    soldAverage: comps && comps.ok && comps.average != null
      ? metric("extracted", `Media de ${comps.count} item${comps.count !== 1 ? "s" : ""} reservado${comps.count !== 1 ? "s" : ""} similares en Wallapop.`, comps.average, "wallapop-reserved-search")
      : metric("missing", comps ? (comps.reason || "No se han encontrado comparables reservados.") : "Busqueda de comparables no ejecutada.", null, "wallapop-reserved-search"),
    lastSoldPrice: comps && comps.ok && comps.lastPrice != null
      ? metric("extracted", "Precio del item reservado mas relevante encontrado.", comps.lastPrice, "wallapop-reserved-search")
      : metric("missing", "No se ha podido obtener el ultimo precio de item reservado comparable.", null, "wallapop-reserved-search"),
    sellerTrust: sellerName || sellerRating != null || sellerReviewCount != null
      ? metric("partial", `Fiabilidad estimada ${reliability.score}/100: ${reliability.reasons.slice(0, 4).join(" · ")}`, reliability.score, "wallapop-html")
      : metric("missing", "No se han detectado suficientes datos publicos del perfil.", null, "wallapop-html"),
    listingTrust: condition || photoCount
      ? metric("partial", `Señales del anuncio: ${condition || "estado no detectado"}${photoCount ? ` · ${photoCount} imagenes detectadas` : ""}${description ? ` · descripcion ${description.trim().length} caracteres` : ""}`, clamp(Math.round(((photoCount || 0) * 8) + (description ? Math.min(description.trim().length / 12, 28) : 0)), 10, 95), "wallapop-html")
      : metric("missing", "No se han detectado señales publicas suficientes del anuncio.", null, "wallapop-html"),
  };
}

module.exports = { extractWallapopData, buildWallapopMetrics };
