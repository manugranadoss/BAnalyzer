const { clamp } = require("../shared");

function buildMilanunciosSellerReliability({ rating, reviewCount, isVerified }) {
  let score = 25;
  const parts = [];

  if (rating != null) {
    score += (rating / 5) * 30;
    parts.push(`rating ${rating}/5`);
  }
  if (reviewCount != null) {
    score += clamp(reviewCount, 0, 80) * 0.3;
    parts.push(`${reviewCount} valoraciones`);
  }
  if (isVerified === true) {
    score += 12;
    parts.push("perfil verificado");
  }

  return { score: Math.round(clamp(score, 10, 98)), reasons: parts };
}

module.exports = { buildMilanunciosSellerReliability };
