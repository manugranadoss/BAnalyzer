/* ─────────────────────────────────────────────────────────────────────────
   PIPELINE DE IDENTIFICACIÓN DE PRODUCTO — 5 fases
   ───────────────────────────────────────────────────────────────────────── */

const { cleanSalesWords }  = require("./clean");
const { fixSpelling }      = require("./spell");
const { verifyWithVision } = require("./vision");
const cache                = require("./cache");

/**
 * Runs the 5-phase product identification pipeline.
 *
 * Phase 1 — Sales word removal  (synchronous, deterministic)
 * Phase 2 — Spell correction    (Claude Haiku, text-only)
 * Phase 3 — Vision verification (Claude Haiku, images)
 * Phase 4 — Vector cache        (trigram cosine similarity, JSON file)
 * Phase 5 — Result returned to the frontend via the API response
 *
 * @param {string}   rawTitle   Raw listing title
 * @param {string[]} imageUrls  Listing photo URLs (0-4)
 * @returns {object} ProductInfo with pipeline metadata
 */
async function runProductPipeline(rawTitle, imageUrls = []) {
  const stages = {};

  // ── Phase 1: Clean sales words ────────────────────────────────────────
  const { cleaned, removed } = cleanSalesWords(rawTitle);
  stages.clean = { input: rawTitle, output: cleaned, removed };

  // ── Phase 4 (early): Cache lookup before calling Claude ───────────────
  const cached = cache.lookup(cleaned);
  if (cached) {
    stages.spell  = { skipped: true, reason: "cache hit" };
    stages.vision = { skipped: true, reason: "cache hit" };
    stages.cache  = { hit: true, score: cached.cacheScore };
    return { ...cached, stages };
  }
  stages.cache = { hit: false };

  // ── Phase 2: Spell correction ─────────────────────────────────────────
  const { corrected, changed } = await fixSpelling(cleaned);
  stages.spell = { input: cleaned, output: corrected, changed };

  // ── Phase 3: Vision verification ─────────────────────────────────────
  const productInfo = await verifyWithVision(corrected, imageUrls);
  stages.vision = {
    visuallyVerified: productInfo.visuallyVerified,
    titleMatchesPhoto: productInfo.titleMatchesPhoto,
    confidence: productInfo.confidence,
  };

  // ── Phase 4 (store): Save to vector cache ─────────────────────────────
  try {
    cache.store(cleaned, productInfo);
    stages.cache.stored = true;
  } catch {
    stages.cache.stored = false;
  }

  return { ...productInfo, stages };
}

module.exports = { runProductPipeline };
