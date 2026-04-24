const crypto   = require("node:crypto");
const { getDb } = require("./db");

function getLists(userId) {
  const db = getDb();
  return db.prepare(`
    SELECT l.id, l.name, l.emoji, l.color, l.created_at,
           COUNT(li.id) AS item_count
    FROM lists l
    LEFT JOIN list_items li ON li.list_id = l.id
    WHERE l.user_id = ?
    GROUP BY l.id
    ORDER BY l.created_at ASC
  `).all(userId);
}

function createList(userId, { name, emoji = "📋", color = "#F7F7F7" }) {
  const db = getDb();
  if (!name?.trim()) return { ok: false, error: "El nombre es obligatorio." };
  const id = crypto.randomUUID();
  db.prepare(
    "INSERT INTO lists (id, user_id, name, emoji, color, created_at) VALUES (?, ?, ?, ?, ?, ?)"
  ).run(id, userId, name.trim(), emoji, color, new Date().toISOString());
  return { ok: true, list: { id, name: name.trim(), emoji, color, item_count: 0 } };
}

function updateList(userId, listId, { name, emoji, color }) {
  const db = getDb();
  const list = db.prepare("SELECT id FROM lists WHERE id = ? AND user_id = ?").get(listId, userId);
  if (!list) return { ok: false, error: "Lista no encontrada." };
  const fields = [];
  const vals   = [];
  if (name  !== undefined) { fields.push("name = ?");  vals.push(name.trim()); }
  if (emoji !== undefined) { fields.push("emoji = ?"); vals.push(emoji); }
  if (color !== undefined) { fields.push("color = ?"); vals.push(color); }
  if (fields.length) {
    vals.push(listId, userId);
    db.prepare(`UPDATE lists SET ${fields.join(", ")} WHERE id = ? AND user_id = ?`).run(...vals);
  }
  return { ok: true };
}

function deleteList(userId, listId) {
  getDb().prepare("DELETE FROM lists WHERE id = ? AND user_id = ?").run(listId, userId);
  return { ok: true };
}

function addToList(userId, listId, favoriteId) {
  const db  = getDb();
  const lst = db.prepare("SELECT id FROM lists     WHERE id = ? AND user_id = ?").get(listId,    userId);
  const fav = db.prepare("SELECT id FROM favorites WHERE id = ? AND user_id = ?").get(favoriteId, userId);
  if (!lst) return { ok: false, error: "Lista no encontrada." };
  if (!fav) return { ok: false, error: "Favorito no encontrado." };
  try {
    db.prepare(
      "INSERT INTO list_items (id, list_id, favorite_id, created_at) VALUES (?, ?, ?, ?)"
    ).run(crypto.randomUUID(), listId, favoriteId, new Date().toISOString());
  } catch { /* UNIQUE: already in list */ }
  return { ok: true };
}

function removeFromList(userId, listId, favoriteId) {
  getDb().prepare(`
    DELETE FROM list_items
    WHERE list_id = ? AND favorite_id = ?
      AND list_id IN (SELECT id FROM lists WHERE user_id = ?)
  `).run(listId, favoriteId, userId);
  return { ok: true };
}

module.exports = { getLists, createList, updateList, deleteList, addToList, removeFromList };
