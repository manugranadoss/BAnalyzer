const { clamp } = require("../shared");

function monthsSince(timestamp) {
  if (!timestamp) return null;
  const diff = Date.now() - timestamp;
  return diff > 0 ? diff / (1000 * 60 * 60 * 24 * 30.4) : null;
}

function normalizeDescription(value) {
  if (typeof value === "string") return value;
  if (Array.isArray(value)) return value.join(" ");
  if (value && typeof value === "object") return JSON.stringify(value);
  return "";
}

const SCHEMA_CONDITIONS = {
  "usedcondition": "Segunda mano",
  "newcondition": "Nuevo",
  "refurbishedcondition": "Reacondicionado",
  "damagedcondition": "Con defectos",
};

function normalizeCondition(value) {
  if (typeof value === "string") {
    const key = value.toLowerCase().replace(/.*\//, "");
    if (SCHEMA_CONDITIONS[key]) return SCHEMA_CONDITIONS[key];
    return value;
  }
  if (value && typeof value === "object") {
    // Wallapop SSR: {text, iconText, value, title}
    if (typeof value.text === "string" && value.text) return value.text;
    if (typeof value.iconText === "string" && value.iconText) return value.iconText;
    if (typeof value.label === "string" && value.label) return value.label;
    if (typeof value.name === "string" && value.name) return value.name;
    if (typeof value.value === "string") {
      const key = value.value.toLowerCase();
      if (SCHEMA_CONDITIONS[key]) return SCHEMA_CONDITIONS[key];
      return value.value;
    }
    if (typeof value.key === "string") {
      const key = value.key.toLowerCase().replace(/.*\//, "");
      if (SCHEMA_CONDITIONS[key]) return SCHEMA_CONDITIONS[key];
      return value.key;
    }
  }
  return null;
}

/**
 * Score the seller's trustworthiness (0–100).
 *
 * Weighting priorities (as requested):
 *   1. Stars / rating  → up to 35 pts  (most visible trust signal)
 *   2. Number of sales → up to 25 pts
 *   3. Reviews count   → up to 15 pts
 *   4. Account age     → up to 12 pts
 *   5. Badges / other  → up to 11 pts
 * Base score: 15 (unknown seller is assumed low-trust)
 */
function buildSellerReliability({
  sellerRating, sellerReviewCount, salesCount, registerDate,
  shippingAllowed, photoCount, description, isTopProfile, listingProtected,
}) {
  const reasons = [];
  let score = 15;

  // ── 1. STARS (0–5) — primary trust signal ─────────────────────────────
  if (sellerRating != null) {
    const pts = (sellerRating / 5) * 35;
    score += pts;
    const full  = Math.round(sellerRating);
    const stars = "★".repeat(full) + "☆".repeat(5 - full);
    reasons.push(`${stars} ${sellerRating.toFixed(1)}/5 estrellas`);
  }

  // ── 2. SALES COUNT ─────────────────────────────────────────────────────
  if (salesCount != null) {
    // logarithmic: 10 sales ≈ 12 pts, 50 ≈ 19 pts, 200 ≈ 25 pts
    const pts = Math.min(Math.log10(salesCount + 1) / Math.log10(201) * 25, 25);
    score += pts;
    reasons.push(`${salesCount} ventas realizadas`);
  }

  // ── 3. REVIEWS COUNT ──────────────────────────────────────────────────
  if (sellerReviewCount != null) {
    const pts = Math.min(Math.log10(sellerReviewCount + 1) / Math.log10(151) * 15, 15);
    score += pts;
    reasons.push(`${sellerReviewCount} reseñas`);
  }

  // ── 4. ACCOUNT AGE ────────────────────────────────────────────────────
  const sellerAgeMonths = monthsSince(registerDate);
  if (sellerAgeMonths != null) {
    const pts = clamp(sellerAgeMonths, 0, 48) / 48 * 12;
    score += pts;
    reasons.push(`${Math.round(sellerAgeMonths)} meses en Wallapop`);
  }

  // ── 5. TRUST BADGES ───────────────────────────────────────────────────
  if (isTopProfile === true)    { score += 5; reasons.push("perfil destacado"); }
  if (listingProtected === true){ score += 4; reasons.push("compra protegida"); }
  if (shippingAllowed === true) { score += 2; reasons.push("envío disponible"); }

  return { score: Math.round(clamp(score, 10, 98)), reasons };
}

module.exports = { monthsSince, normalizeDescription, normalizeCondition, buildSellerReliability };
