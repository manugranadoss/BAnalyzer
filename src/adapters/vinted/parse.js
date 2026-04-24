const { metric, clamp } = require("../shared");
const { extractFirst, parseNumber } = require("../../lib/parse");

function extractVintedData(html, nextData, jsonLdBlocks, product) {
  const pageProps = nextData?.props?.pageProps ?? null;
  const item = pageProps?.item ?? pageProps?.initialState?.item ?? pageProps?.product ?? null;
  const user = item?.user ?? pageProps?.user ?? pageProps?.seller ?? null;

  const title =
    (item && item.title) ||
    (product && product.name) ||
    extractFirst(html, /"title":"([^"]{3,100})"/i) ||
    extractFirst(html, /<title>([^<]+)<\/title>/i);

  const price =
    parseNumber(item?.price_numeric) ||
    parseNumber(item?.price) ||
    parseNumber(item?.total_item_price?.amount) ||
    (product && product.offers && parseNumber(product.offers.price)) ||
    parseNumber(extractFirst(html, /"price_numeric":\s*"?([0-9.]+)"?/i)) ||
    parseNumber(extractFirst(html, /€\s*([\d.,]+)/i));

  const serviceFee =
    parseNumber(item?.service_fee) ||
    parseNumber(item?.buyer_fee?.amount) ||
    null;

  const description =
    (item && item.description) ||
    extractFirst(html, /"description":"([^"]{10,}?)"/i) ||
    "";

  const photoCount =
    (item && Array.isArray(item.photos) ? item.photos.length : null) ??
    (product?.image
      ? (Array.isArray(product.image) ? product.image.length : 1)
      : null);

  const imageUrls = Array.isArray(item?.photos)
    ? item.photos.map((p) => p?.full_size_url || p?.url || p?.thumbnail || (typeof p === "string" ? p : null)).filter(Boolean).slice(0, 4)
    : Array.isArray(product?.image)
      ? product.image.map((img) => typeof img === "string" ? img : (img?.url || img?.contentUrl || null)).filter(Boolean).slice(0, 4)
      : [];

  const CONDITION_MAP = {
    NewCondition: "Nuevo", UsedCondition: "Usado",
    RefurbishedCondition: "Reacondicionado", DamagedCondition: "Con daños",
  };
  const rawCondition =
    item?.condition_title || item?.status_value || item?.status ||
    product?.offers?.itemCondition ||
    extractFirst(html, /"condition_title":"([^"]+)"/i) || null;
  const condition = rawCondition ? (CONDITION_MAP[rawCondition] || rawCondition) : null;

  const feedbackReputation = user?.feedback_reputation != null
    ? parseNumber(user.feedback_reputation) : null;

  const sellerName = user?.login || user?.name || extractFirst(html, /"login":"([^"]+)"/i);
  const sellerReviewCount =
    parseNumber(user?.positive_feedback_count) ||
    parseNumber(user?.feedback_count) ||
    parseNumber(extractFirst(html, /"positive_feedback_count":\s*(\d+)/i));
  const sellerSalesCount =
    parseNumber(user?.sold_items_count) ||
    parseNumber(extractFirst(html, /"sold_items_count":\s*(\d+)/i));
  const sellerType = user?.business === true ? "business" : (user?.pro === true ? "pro" : "private");
  const sellerProfileUrl = user?.id ? `https://www.vinted.es/member/${user.id}` : null;

  return { title, price, serviceFee, description, photoCount, imageUrls, condition,
           feedbackReputation, sellerName, sellerReviewCount, sellerSalesCount,
           sellerType, sellerProfileUrl };
}

function buildVintedMetrics({ price, serviceFee, comps, sellerName, feedbackReputation,
                               sellerReviewCount, condition, photoCount, description, reliability }) {
  const shippingLabel = serviceFee != null
    ? `Vinted cobra tarifa de servicio de ${serviceFee} EUR ademas del precio base.`
    : "Vinted aplica tarifas de servicio y envio al precio base — ver detalle en el anuncio.";

  return {
    askingPrice: price != null
      ? metric("extracted", "Precio base extraido del anuncio de Vinted.", price, "vinted-html")
      : metric("missing", "No se ha podido extraer el precio del anuncio de Vinted.", null, "vinted-html"),
    shippingCost: metric("partial", shippingLabel, serviceFee, "vinted-html"),
    soldAverage: comps && comps.ok && comps.average != null
      ? metric("extracted", `Media de ${comps.count} item${comps.count !== 1 ? "s" : ""} reservado${comps.count !== 1 ? "s" : ""} similares en Wallapop.`, comps.average, "wallapop-reserved-search")
      : metric("missing", comps ? (comps.reason || "No se han encontrado comparables reservados.") : "Busqueda no ejecutada.", null, "wallapop-reserved-search"),
    lastSoldPrice: comps && comps.ok && comps.lastPrice != null
      ? metric("extracted", "Precio del item reservado mas relevante encontrado.", comps.lastPrice, "wallapop-reserved-search")
      : metric("missing", "No se ha podido obtener el ultimo precio de item reservado comparable.", null, "wallapop-reserved-search"),
    sellerTrust: sellerName || feedbackReputation != null || sellerReviewCount != null
      ? metric("partial", `Fiabilidad estimada ${reliability.score}/100: ${reliability.reasons.join(" · ")}`, reliability.score, "vinted-html")
      : metric("missing", "No se han detectado datos publicos del vendedor de Vinted.", null, "vinted-html"),
    listingTrust: photoCount || description
      ? metric("partial", `Señales: ${condition || "estado no detectado"}${photoCount ? ` · ${photoCount} imagenes` : ""}${description ? ` · descripcion ${description.trim().length} caracteres` : ""}`, clamp(Math.round((photoCount || 0) * 8 + (description ? Math.min(description.trim().length / 12, 28) : 0)), 10, 95), "vinted-html")
      : metric("missing", "No se han detectado señales suficientes del anuncio.", null, "vinted-html"),
  };
}

module.exports = { extractVintedData, buildVintedMetrics };
