function formatEur(value) {
  if (value == null) return "--";
  return new Intl.NumberFormat("es-ES", {
    style: "currency",
    currency: "EUR",
    maximumFractionDigits: 2,
  }).format(value);
}

function readMetric(metric, emptyText) {
  if (!metric || metric.value == null) return emptyText;
  return String(metric.value);
}

function formatMetricValue(metric) {
  if (!metric || metric.value == null) return "--";
  if (typeof metric.value === "number") {
    return new Intl.NumberFormat("es-ES", {
      style: "currency",
      currency: "EUR",
      maximumFractionDigits: 2,
    }).format(metric.value);
  }
  return String(metric.value);
}

function formatProfileScore(profile) {
  if (!profile) return "--";
  if (profile.reliabilityScore != null) return `${profile.reliabilityScore}/100`;
  if (profile.rating != null) return `${Math.round((profile.rating / 5) * 100)}/100`;
  return "--";
}

function formatProfileCaption(profile, fallbackMessage) {
  if (!profile || (!profile.name && profile.rating == null && profile.reviewCount == null && profile.salesCount == null)) {
    return fallbackMessage;
  }
  const parts = [];
  if (profile.name) parts.push(profile.name);
  if (profile.rating != null) parts.push(`rating ${profile.rating}`);
  if (profile.reviewCount != null) parts.push(`${profile.reviewCount} reseñas`);
  if (profile.salesCount != null) parts.push(`${profile.salesCount} ventas`);
  return parts.join(" · ");
}

function sellerValue(value, fallback = "No disponible") {
  return value == null || value === "" ? fallback : String(value);
}
