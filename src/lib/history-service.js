const crypto   = require("node:crypto");
const { getDb } = require("./db");

function saveAnalysis(userId, url, result) {
  const db      = getDb();
  const id      = crypto.randomUUID();
  const listing = result.listing || {};
  const metrics = result.metrics || {};
  const profit  = result.profitability || {};

  db.prepare(`
    INSERT INTO analyses
      (id, user_id, url, marketplace, title, product_name, asking_price, market_avg, profit, score, result_json, analyzed_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    userId || null,
    url,
    listing.marketplace || null,
    listing.titleCandidate || null,
    listing.productInfo?.product || null,
    metrics.askingPrice?.value ?? null,
    metrics.soldAverage?.value ?? null,
    profit.expectedProfit ?? null,
    profit.score ?? null,
    JSON.stringify(result),
    new Date().toISOString(),
  );

  return id;
}

function getHistory(userId, limit = 30) {
  return getDb().prepare(`
    SELECT id, url, marketplace, title, product_name, asking_price, market_avg, profit, score, analyzed_at
    FROM analyses
    WHERE user_id = ?
    ORDER BY analyzed_at DESC
    LIMIT ?
  `).all(userId, limit);
}

function getAnalysis(id) {
  const row = getDb().prepare("SELECT result_json FROM analyses WHERE id = ?").get(id);
  return row ? JSON.parse(row.result_json) : null;
}

module.exports = { saveAnalysis, getHistory, getAnalysis };
