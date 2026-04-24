/* ─────────────────────────────────────────────────────────────────────────
   FASE 4 — Base de datos vectorial de productos normalizados
   Almacena nombres normalizados con vectores de trigramas en SQLite.
   ───────────────────────────────────────────────────────────────────────── */

const crypto = require("node:crypto");
const { getDb } = require("../db");

const SIMILARITY_THRESHOLD = 0.82;

// ── Vector helpers ────────────────────────────────────────────────────────

function getNgrams(text, n = 3) {
  const normalized = ` ${text.toLowerCase().replace(/\s+/g, " ").trim()} `;
  const freqs = {};
  for (let i = 0; i <= normalized.length - n; i++) {
    const gram = normalized.slice(i, i + n);
    freqs[gram] = (freqs[gram] || 0) + 1;
  }
  return freqs;
}

function cosineSimilarity(a, b) {
  let dot = 0; let normA = 0; let normB = 0;
  for (const [k, v] of Object.entries(a)) {
    dot += v * (b[k] || 0);
    normA += v * v;
  }
  for (const v of Object.values(b)) normB += v * v;
  return normA > 0 && normB > 0 ? dot / Math.sqrt(normA * normB) : 0;
}

// ── Public API ────────────────────────────────────────────────────────────

function lookup(cleanedTitle) {
  if (!cleanedTitle) return null;
  const db = getDb();
  const rows = db.prepare("SELECT * FROM product_cache").all();
  const queryVec = getNgrams(cleanedTitle);

  let bestScore = 0;
  let bestRow = null;

  for (const row of rows) {
    const vec = JSON.parse(row.vector_json);
    const score = cosineSimilarity(queryVec, vec);
    if (score > bestScore) { bestScore = score; bestRow = row; }
  }

  if (bestScore >= SIMILARITY_THRESHOLD && bestRow) {
    const variant = cleanedTitle.toLowerCase().trim();
    const variants = JSON.parse(bestRow.variants_json || "[]");
    if (!variants.includes(variant)) {
      variants.push(variant);
      db.prepare("UPDATE product_cache SET variants_json = ?, hit_count = hit_count + 1 WHERE id = ?")
        .run(JSON.stringify(variants), bestRow.id);
    }
    return {
      product:    bestRow.normalized_name,
      searchQuery: bestRow.search_query,
      category:   bestRow.category || null,
      confidence: bestRow.confidence || "medium",
      cacheHit:   true,
      cacheScore: Math.round(bestScore * 100) / 100,
    };
  }

  return null;
}

function store(cleanedTitle, productInfo) {
  if (!cleanedTitle || !productInfo?.product) return;

  const db = getDb();
  const vector = getNgrams(cleanedTitle);
  const variant = cleanedTitle.toLowerCase().trim();
  const rows = db.prepare("SELECT * FROM product_cache").all();

  for (const row of rows) {
    const vec = JSON.parse(row.vector_json);
    const score = cosineSimilarity(vector, vec);
    if (score >= SIMILARITY_THRESHOLD) {
      const variants = JSON.parse(row.variants_json || "[]");
      if (!variants.includes(variant)) variants.push(variant);
      db.prepare(`
        UPDATE product_cache
        SET variants_json = ?, hit_count = hit_count + 1,
            normalized_name = ?, search_query = ?, confidence = ?
        WHERE id = ?
      `).run(JSON.stringify(variants), productInfo.product, productInfo.searchQuery || productInfo.product,
             productInfo.confidence || "medium", row.id);
      return;
    }
  }

  db.prepare(`
    INSERT INTO product_cache (id, cleaned_input, normalized_name, search_query, category, confidence, vector_json, variants_json, hit_count, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?)
  `).run(
    crypto.randomUUID(),
    variant,
    productInfo.product,
    productInfo.searchQuery || productInfo.product,
    productInfo.category || null,
    productInfo.confidence || "medium",
    JSON.stringify(vector),
    JSON.stringify([variant]),
    new Date().toISOString(),
  );
}

function stats() {
  const db = getDb();
  const rows = db.prepare("SELECT hit_count, variants_json FROM product_cache").all();
  return {
    totalEntries: rows.length,
    totalVariants: rows.reduce((n, r) => n + JSON.parse(r.variants_json || "[]").length, 0),
    totalHits: rows.reduce((n, r) => n + (r.hit_count || 0), 0),
  };
}

module.exports = { lookup, store, stats };
