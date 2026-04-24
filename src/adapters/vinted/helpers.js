const { clamp } = require("../shared");

function reputationToRating(rep) {
  if (rep == null) return null;
  return Math.round(rep * 5 * 10) / 10;
}

function buildVintedSellerReliability({ feedbackReputation, reviewCount, sellerType }) {
  let score = 30;
  const parts = [];

  if (feedbackReputation != null) {
    score += Math.round(feedbackReputation * 40);
    parts.push(`reputacion ${Math.round(feedbackReputation * 100)}%`);
  }
  if (reviewCount != null) {
    score += clamp(reviewCount, 0, 100) * 0.22;
    parts.push(`${reviewCount} valoraciones`);
  }
  if (sellerType === "business" || sellerType === "pro") {
    score += 10;
    parts.push("vendedor profesional");
  }

  return { score: Math.round(clamp(score, 10, 98)), reasons: parts };
}

module.exports = { reputationToRating, buildVintedSellerReliability };
