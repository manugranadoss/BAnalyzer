const MARKETPLACES = [
  { key: "wallapop", match: "wallapop.", label: "Wallapop" },
  { key: "vinted", match: "vinted.", label: "Vinted" },
  { key: "milanuncios", match: "milanuncios.", label: "Milanuncios" },
];

const CATEGORY_RULES = [
  { category: "Smartphone", keywords: ["iphone", "samsung", "pixel", "xiaomi", "redmi", "galaxy"] },
  { category: "Consola", keywords: ["ps5", "playstation", "xbox", "switch", "nintendo"] },
  { category: "Sneakers", keywords: ["nike", "adidas", "yeezy", "jordan", "new balance"] },
  { category: "Electrodomestico", keywords: ["dyson", "roomba", "aspirador", "thermomix"] },
  { category: "Mueble", keywords: ["ikea", "malm", "mesa", "sofa", "comoda", "cajonera"] },
  { category: "Moda", keywords: ["zara", "chaqueta", "camiseta", "sudadera", "bolso"] },
];

function normalizeListingUrl(rawUrl) {
  try {
    const parsed = new URL(rawUrl);
    return {
      isValid: true,
      url: parsed.toString(),
      slug: `${parsed.pathname} ${parsed.search}`
        .toLowerCase()
        .replace(/[-_/=?&.%]+/g, " ")
        .replace(/\s+/g, " ")
        .trim(),
    };
  } catch {
    return {
      isValid: false,
      url: "",
      slug: "",
    };
  }
}

function detectMarketplace(rawUrl) {
  try {
    const hostname = new URL(rawUrl).hostname.toLowerCase();
    const match = MARKETPLACES.find((item) => hostname.includes(item.match));
    return match || { key: "unknown", label: "Marketplace no soportado" };
  } catch {
    return { key: "invalid", label: "URL invalida" };
  }
}

function inferCategory(slug) {
  const match = CATEGORY_RULES.find((rule) =>
    rule.keywords.some((keyword) => slug.includes(keyword))
  );
  return match ? match.category : "Categoria sin confirmar";
}

function inferListingTitle(slug) {
  const cleaned = slug
    .replace(/\b(item|items|producto|anuncio|es|com)\b/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (!cleaned) {
    return "No se ha podido inferir el titulo";
  }

  return cleaned
    .split(" ")
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ")
    .slice(0, 80);
}

module.exports = {
  detectMarketplace,
  normalizeListingUrl,
  inferCategory,
  inferListingTitle,
};
