function clamp(v, min, max) {
  return Math.min(Math.max(v, min), max);
}

function buildMetricState(status, message) {
  return {
    status,
    message,
    value: null,
    source: null,
  };
}

function buildBlockedProfitability() {
  return {
    status: "blocked",
    verdict: "No calculable con solo la URL",
    score: null,
    expectedProfit: null,
    roi: null,
    blockers: [
      "Precio real del anuncio no extraido",
      "Comparables vendidos no disponibles",
      "Reseñas de perfil no disponibles",
      "Coste de envio real no disponible",
      "Estado y defectos reales no disponibles",
    ],
  };
}

function buildExtractionPlan(adapter, url) {
  return {
    mode: adapter.status,
    supportsLiveFetch: adapter.supportsLiveFetch,
    parser: adapter.name,
    targetUrl: url,
    requiredFields: adapter.requiredFields,
  };
}

function buildProfitability(metrics) {
  const askingPrice = metrics.askingPrice?.value;
  const soldAverage = metrics.soldAverage?.value;
  const lastSoldPrice = metrics.lastSoldPrice?.value;
  const sellerScore = metrics.sellerTrust?.value ?? null;
  const listingScore = metrics.listingTrust?.value ?? null;

  if (askingPrice == null) return buildBlockedProfitability();

  const referencePrice = soldAverage ?? lastSoldPrice;

  if (referencePrice != null) {
    const profit = Math.round((referencePrice - askingPrice) * 100) / 100;
    const roi = askingPrice > 0 ? Math.round((profit / askingPrice) * 100) : null;
    const marginPct = askingPrice > 0 ? profit / askingPrice : 0;
    const marginScore = clamp(marginPct > 0 ? marginPct * 200 : 0, 0, 50);
    const score = Math.round(clamp(
      marginScore + (sellerScore ?? 50) * 0.25 + (listingScore ?? 50) * 0.25,
      5, 99
    ));
    const verdict =
      profit >= 50 ? "Buena oportunidad" :
      profit >= 15 ? "Margen ajustado" :
      profit >= 0  ? "Sin margen claro" :
      "Precio por encima del mercado";
    return {
      status: "estimated",
      verdict,
      score,
      expectedProfit: profit,
      roi,
      blockers: profit < 0 ? ["El precio pedido supera la media de items reservados"] : [],
    };
  }

  if (sellerScore != null || listingScore != null) {
    const trustScore = Math.round(clamp(
      (sellerScore ?? 50) * 0.6 + (listingScore ?? 50) * 0.4,
      10, 72
    ));
    return {
      status: "partial",
      verdict: "Sin comparables de mercado",
      score: trustScore,
      expectedProfit: null,
      roi: null,
      blockers: ["Comparables vendidos no disponibles — rentabilidad no calculable"],
    };
  }

  return buildBlockedProfitability();
}

module.exports = {
  buildMetricState,
  buildBlockedProfitability,
  buildProfitability,
  buildExtractionPlan,
};
