const crypto  = require("node:crypto");
const { getDb } = require("./db");

/* ── Crear/actualizar notificación de interés en un anuncio ─────────────────
   Se llama después de guardar un análisis. Busca usuarios que tengan ese
   anuncio en favoritos y les crea (o actualiza) una notificación. */
function notifyListingInterest(triggeringUserId, url, listingTitle) {
  const db = getDb();

  // Usuarios que tienen este URL en favoritos (excluye al que acaba de analizar)
  const interested = db.prepare(`
    SELECT DISTINCT f.user_id
    FROM   favorites f
    JOIN   analyses  a ON f.analysis_id = a.id
    WHERE  a.url     = ?
      AND  f.user_id != ?
  `).all(url, triggeringUserId || "");

  if (!interested.length) return;

  const productLabel = listingTitle
    ? `"${listingTitle.slice(0, 60)}${listingTitle.length > 60 ? "…" : ""}"`
    : "un anuncio que tienes guardado";

  const now = new Date().toISOString();

  for (const { user_id } of interested) {
    // ¿Ya existe una notificación para este URL y usuario?
    const existing = db.prepare(`
      SELECT id, body FROM notifications
      WHERE user_id = ? AND url = ? AND type = 'listing_interest'
      LIMIT 1
    `).get(user_id, url);

    if (existing) {
      // Incrementa el contador en el body y vuelve a marcar como no leída
      const prev  = parseCount(existing.body);
      const total = prev + 1;
      const body  = buildBody(total, productLabel);
      db.prepare(`
        UPDATE notifications
        SET body = ?, read = 0, updated_at = ?
        WHERE id = ?
      `).run(body, now, existing.id);
    } else {
      db.prepare(`
        INSERT INTO notifications (id, user_id, type, title, body, url, read, created_at, updated_at)
        VALUES (?, ?, 'listing_interest', ?, ?, ?, 0, ?, ?)
      `).run(
        crypto.randomUUID(),
        user_id,
        "Interés en un anuncio guardado",
        buildBody(1, productLabel),
        url,
        now,
        now,
      );
    }
  }
}

/* ── Obtener notificaciones del usuario (últimas 30) ──────────────────────── */
function getNotifications(userId) {
  const rows = getDb().prepare(`
    SELECT id, type, title, body, url, read, updated_at AS date
    FROM   notifications
    WHERE  user_id = ?
    ORDER  BY updated_at DESC
    LIMIT  30
  `).all(userId);

  const unread = rows.filter(r => !r.read).length;
  return { items: rows, unread };
}

/* ── Marcar todas como leídas ─────────────────────────────────────────────── */
function markAllRead(userId) {
  getDb().prepare(`
    UPDATE notifications SET read = 1 WHERE user_id = ? AND read = 0
  `).run(userId);
  return { ok: true };
}

/* ── Helpers ──────────────────────────────────────────────────────────────── */
function buildBody(count, productLabel) {
  if (count === 1) return `Otra persona ha analizado ${productLabel}.`;
  return `${count} personas han analizado ${productLabel}.`;
}

function parseCount(body) {
  const m = body.match(/^(\d+) personas/);
  if (m) return parseInt(m[1], 10);
  return 1; // "Otra persona" → ya era 1, ahora serán 2
}

module.exports = { notifyListingInterest, getNotifications, markAllRead };
