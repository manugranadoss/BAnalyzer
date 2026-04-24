const { wallapopAdapter } = require("./wallapop");
const { vintedAdapter } = require("./vinted");
const { milanunciosAdapter } = require("./milanuncios");

const fallbackAdapter = {
  key: "unknown",
  name: "unknown-adapter",
  status: "scaffolded",
  supportsLiveFetch: false,
  requiredFields: ["listingPrice", "shippingCost", "description", "sellerProfile"],
  nextSteps: [
    "Crear adaptador especifico del marketplace.",
    "Definir extraccion de precio, envio, estado y perfil.",
    "Conectar comparables vendidos desde una fuente real.",
  ],
};

function getMarketplaceAdapter(key) {
  switch (key) {
    case "wallapop":
      return wallapopAdapter;
    case "vinted":
      return vintedAdapter;
    case "milanuncios":
      return milanunciosAdapter;
    default:
      return fallbackAdapter;
  }
}

module.exports = { getMarketplaceAdapter };
