const crypto   = require("node:crypto");
const { getDb } = require("./db");

function createAlert({ userId, productQuery, targetPrice, marketplace }) {
  if (!productQuery?.trim() || !targetPrice || targetPrice <= 0) {
    return { ok: false, error: "Producto y precio objetivo son obligatorios." };
  }
  const id = crypto.randomUUID();
  getDb().prepare(`
    INSERT INTO price_alerts (id, user_id, product_query, target_price, marketplace, active, created_at)
    VALUES (?, ?, ?, ?, ?, 1, ?)
  `).run(id, userId, productQuery.trim(), Number(targetPrice), marketplace || null, new Date().toISOString());
  return { ok: true, id };
}

function getAlerts(userId) {
  return getDb().prepare(`
    SELECT id, product_query, target_price, marketplace, active, created_at
    FROM price_alerts
    WHERE user_id = ?
    ORDER BY created_at DESC
  `).all(userId);
}

function deleteAlert(userId, alertId) {
  getDb().prepare("DELETE FROM price_alerts WHERE id = ? AND user_id = ?").run(alertId, userId);
}

function toggleAlert(userId, alertId) {
  getDb().prepare(`
    UPDATE price_alerts SET active = 1 - active WHERE id = ? AND user_id = ?
  `).run(alertId, userId);
}

module.exports = { createAlert, getAlerts, deleteAlert, toggleAlert };
