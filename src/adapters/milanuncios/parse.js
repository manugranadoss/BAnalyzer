const { metric, clamp } = require("../shared");
const { extractFirst, parseNumber } = require("../../lib/parse");

function extractMilanunciosData(html, nextData, product) {
  const pageProps = nextData?.props?.pageProps ?? null;
  const item = pageProps?.ad ?? pageProps?.item ?? pageProps?.listing ?? null;

  const title =
    (product && product.name) ||
    (item && item.title) ||
    extractFirst(html, /"adTitle"\s*:\s*"([^"]+)"/i) ||
    extractFirst(html, /<h1[^>]*>([^<]{3,120})<\/h1>/i) ||
    extractFirst(html, /<title>([^<]+)<\/title>/i);

  const price =
    (product && product.offers && parseNumber(product.offers.price)) ||
    (item && parseNumber(item.price)) ||
    parseNumber(extractFirst(html, /"price"\s*:\s*"?([0-9.,]+)"?/i)) ||
    parseNumber(extractFirst(html, /€\s*([\d.,]+)/i)) ||
    parseNumber(extractFirst(html, /([\d.,]+)\s*€/i));

  const description =
    (product && product.description) ||
    (item && item.description) ||
    extractFirst(html, /"description"\s*:\s*"([^"]{10,}?)"/i) ||
    extractFirst(html, /<div[^>]*class="[^"]*description[^"]*"[^>]*>([^<]{10,})</i) ||
    "";

  const condition =
    (product && product.itemCondition) ||
    (item && (item.condition || item.state)) ||
    extractFirst(html, /"itemCondition"\s*:\s*"([^"]+)"/i) ||
    null;

  const photoCount = product && Array.isArray(product.image) ? product.image.length : null;

  const imageUrls = Array.isArray(product?.image)
    ? product.image.map((img) => typeof img === "string" ? img : (img?.url || img?.contentUrl || null)).filter(Boolean).slice(0, 4)
    : [];

  const shippingLabel =
    extractFirst(html, /(env[íi]o[^.<]{0,140}\.)/i) ||
    (html.toLowerCase().includes("envio disponible") ? "Envio disponible en el anuncio." : null) ||
    (html.toLowerCase().includes("recogida en mano") ? "Recogida en mano — sin envio." : null) ||
    "Condiciones de envio no detectadas automaticamente.";

  const sellerName =
    (item && (item.sellerName || item.userName || item.user?.name)) ||
    extractFirst(html, /"sellerName"\s*:\s*"([^"]+)"/i) ||
    extractFirst(html, /"userName"\s*:\s*"([^"]+)"/i) ||
    null;

  const sellerRating =
    parseNumber(item?.sellerRating) ||
    parseNumber(extractFirst(html, /"sellerRating"\s*:\s*([0-9.]+)/i)) ||
    null;

  const sellerReviewCount =
    parseNumber(item?.sellerReviews || item?.reviewCount) ||
    parseNumber(extractFirst(html, /"reviewCount"\s*:\s*(\d+)/i)) ||
    null;

  const isVerified =
    (item && (item.verified === true || item.verified === "true")) ||
    html.toLowerCase().includes('"verified":true') ||
    false;

  return { title, price, description, condition, photoCount, imageUrls, shippingLabel,
           sellerName, sellerRating, sellerReviewCount, isVerified };
}

function buildMilanunciosMetrics({ price, shippingLabel, comps, sellerName, sellerRating,
                                    sellerReviewCount, condition, photoCount, description, reliability }) {
  return {
    askingPrice: price != null
      ? metric("extracted", "Precio extraido del anuncio de Milanuncios.", price, "milanuncios-html")
      : metric("missing", "No se ha podido extraer el precio del anuncio de Milanuncios.", null, "milanuncios-html"),
    shippingCost: metric("partial", shippingLabel, null, "milanuncios-html"),
    soldAverage: comps && comps.ok && comps.average != null
      ? metric("extracted", `Media de ${comps.count} item${comps.count !== 1 ? "s" : ""} reservado${comps.count !== 1 ? "s" : ""} similares en Wallapop.`, comps.average, "wallapop-reserved-search")
      : metric("missing", comps ? (comps.reason || "No se han encontrado comparables reservados.") : "Busqueda no ejecutada.", null, "wallapop-reserved-search"),
    lastSoldPrice: comps && comps.ok && comps.lastPrice != null
      ? metric("extracted", "Precio del item reservado mas relevante encontrado.", comps.lastPrice, "wallapop-reserved-search")
      : metric("missing", "No se ha podido obtener el ultimo precio de item reservado comparable.", null, "wallapop-reserved-search"),
    sellerTrust: sellerName || sellerRating != null || sellerReviewCount != null
      ? metric("partial", `Fiabilidad estimada ${reliability.score}/100: ${reliability.reasons.join(" · ")}`, reliability.score, "milanuncios-html")
      : metric("missing", "No se han detectado datos publicos del vendedor.", null, "milanuncios-html"),
    listingTrust: photoCount || description
      ? metric("partial", `Señales: ${condition || "estado no detectado"}${photoCount ? ` · ${photoCount} imagenes` : ""}${description ? ` · descripcion ${description.trim().length} caracteres` : ""}`, clamp(Math.round((photoCount || 0) * 8 + (description ? Math.min(description.trim().length / 12, 28) : 0)), 10, 95), "milanuncios-html")
      : metric("missing", "No se han detectado señales suficientes del anuncio.", null, "milanuncios-html"),
  };
}

module.exports = { extractMilanunciosData, buildMilanunciosMetrics };
