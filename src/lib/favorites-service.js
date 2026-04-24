const crypto   = require("node:crypto");
const { getDb } = require("./db");

function addFavorite(userId, analysisId) {
  const db = getDb();
  const existing = db.prepare(
    "SELECT id FROM favorites WHERE user_id = ? AND analysis_id = ?"
  ).get(userId, analysisId);
  if (existing) return existing.id;

  const id = crypto.randomUUID();
  db.prepare(
    "INSERT INTO favorites (id, user_id, analysis_id, created_at) VALUES (?, ?, ?, ?)"
  ).run(id, userId, analysisId, new Date().toISOString());
  return id;
}

function removeFavorite(userId, favoriteId) {
  getDb().prepare("DELETE FROM favorites WHERE id = ? AND user_id = ?").run(favoriteId, userId);
}

function getFavorites(userId) {
  const db    = getDb();
  const items = db.prepare(`
    SELECT f.id AS favorite_id, a.id AS analysis_id,
           a.url, a.marketplace, a.title, a.product_name,
           a.asking_price, a.market_avg, a.profit, a.score, a.analyzed_at,
           f.created_at AS saved_at, f.notes, f.status
    FROM favorites f
    JOIN analyses a ON f.analysis_id = a.id
    WHERE f.user_id = ?
    ORDER BY f.created_at DESC
  `).all(userId);

  if (items.length === 0) return [];

  const listStmt = db.prepare(`
    SELECT l.id, l.name, l.emoji, l.color
    FROM list_items li
    JOIN lists l ON l.id = li.list_id
    WHERE li.favorite_id = ? AND l.user_id = ?
    ORDER BY l.created_at ASC
  `);

  return items.map(item => ({ ...item, lists: listStmt.all(item.favorite_id, userId) }));
}

function updateFavorite(userId, favoriteId, { notes, status }) {
  const db  = getDb();
  const fav = db.prepare("SELECT id FROM favorites WHERE id = ? AND user_id = ?").get(favoriteId, userId);
  if (!fav) return { ok: false, error: "Favorito no encontrado." };
  const fields = [];
  const vals   = [];
  if (notes  !== undefined) { fields.push("notes = ?");  vals.push(notes ?? null); }
  if (status !== undefined) { fields.push("status = ?"); vals.push(status); }
  if (fields.length) {
    vals.push(favoriteId, userId);
    db.prepare(`UPDATE favorites SET ${fields.join(", ")} WHERE id = ? AND user_id = ?`).run(...vals);
  }
  return { ok: true };
}

function isFavorited(userId, analysisId) {
  return !!getDb().prepare(
    "SELECT 1 FROM favorites WHERE user_id = ? AND analysis_id = ?"
  ).get(userId, analysisId);
}

module.exports = { addFavorite, removeFavorite, getFavorites, updateFavorite, isFavorited };
