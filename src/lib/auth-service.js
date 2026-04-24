const crypto = require("node:crypto");
const { getDb } = require("./db");

const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(password, salt, 64).toString("hex");
  return { hash, salt };
}

function verifyPassword(password, hash, salt) {
  try {
    const check = crypto.scryptSync(password, salt, 64).toString("hex");
    return crypto.timingSafeEqual(Buffer.from(hash, "hex"), Buffer.from(check, "hex"));
  } catch {
    return false;
  }
}

function generateToken() {
  return crypto.randomBytes(32).toString("hex");
}

function register({ name, email, password }) {
  const db = getDb();
  if (!name?.trim() || !email?.trim() || !password) {
    return { ok: false, error: "Faltan campos obligatorios." };
  }
  const existing = db.prepare("SELECT id FROM users WHERE email = ?").get(email.toLowerCase());
  if (existing) return { ok: false, error: "Ya existe una cuenta con ese email." };

  const { hash, salt } = hashPassword(password);
  const id = crypto.randomUUID();
  db.prepare(`
    INSERT INTO users (id, name, email, password_hash, password_salt, created_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(id, name.trim(), email.toLowerCase(), hash, salt, new Date().toISOString());

  const token = createSession(id);
  return { ok: true, token, user: { id, name: name.trim(), email: email.toLowerCase() } };
}

function login({ email, password }) {
  const db = getDb();
  if (!email?.trim() || !password) {
    return { ok: false, error: "Faltan campos obligatorios." };
  }
  const user = db.prepare("SELECT * FROM users WHERE email = ?").get(email.toLowerCase());
  if (!user || !verifyPassword(password, user.password_hash, user.password_salt)) {
    return { ok: false, error: "Email o contraseña incorrectos." };
  }

  const token = createSession(user.id);
  return { ok: true, token, user: { id: user.id, name: user.name, email: user.email, avatar: user.avatar } };
}

function createSession(userId) {
  const db    = getDb();
  const token = generateToken();
  const exp   = new Date(Date.now() + SESSION_TTL_MS).toISOString();
  db.prepare("INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, ?)").run(token, userId, exp);
  return token;
}

function getSession(token) {
  if (!token) return null;
  const db  = getDb();
  const row = db.prepare(`
    SELECT s.token, s.expires_at, u.id, u.name, u.email, u.avatar, u.cookie_consent
    FROM sessions s JOIN users u ON s.user_id = u.id
    WHERE s.token = ?
  `).get(token);
  if (!row) return null;
  if (new Date(row.expires_at) < new Date()) {
    db.prepare("DELETE FROM sessions WHERE token = ?").run(token);
    return null;
  }
  return { id: row.id, name: row.name, email: row.email, avatar: row.avatar, cookie_consent: row.cookie_consent || null };
}

function saveConsent(userId, decision) {
  getDb()
    .prepare("UPDATE users SET cookie_consent = ?, cookie_consent_at = ? WHERE id = ?")
    .run(decision, new Date().toISOString(), userId);
  return { ok: true };
}

function logout(token) {
  getDb().prepare("DELETE FROM sessions WHERE token = ?").run(token);
}

function extractToken(request) {
  const auth = request.headers["authorization"] || "";
  if (auth.startsWith("Bearer ")) return auth.slice(7).trim();
  return null;
}

function updateProfile(userId, { name, email, avatar }) {
  const db = getDb();
  if (!name?.trim() || !email?.trim()) {
    return { ok: false, error: "Nombre y email son obligatorios." };
  }
  const existing = db.prepare("SELECT id FROM users WHERE email = ? AND id != ?").get(email.toLowerCase(), userId);
  if (existing) return { ok: false, error: "Ya existe una cuenta con ese email." };

  db.prepare("UPDATE users SET name = ?, email = ?, avatar = ? WHERE id = ?")
    .run(name.trim(), email.toLowerCase().trim(), avatar || null, userId);

  const updated = db.prepare("SELECT id, name, email, avatar FROM users WHERE id = ?").get(userId);
  return { ok: true, user: updated };
}

function changePassword(userId, { currentPassword, newPassword }) {
  const db = getDb();
  if (!currentPassword || !newPassword) {
    return { ok: false, error: "Faltan campos obligatorios." };
  }
  if (newPassword.length < 8) {
    return { ok: false, error: "La nueva contraseña debe tener al menos 8 caracteres." };
  }
  const user = db.prepare("SELECT password_hash, password_salt FROM users WHERE id = ?").get(userId);
  if (!user) return { ok: false, error: "Usuario no encontrado." };
  if (!verifyPassword(currentPassword, user.password_hash, user.password_salt)) {
    return { ok: false, error: "La contraseña actual no es correcta." };
  }
  const { hash, salt } = hashPassword(newPassword);
  db.prepare("UPDATE users SET password_hash = ?, password_salt = ? WHERE id = ?").run(hash, salt, userId);
  return { ok: true };
}

function deleteAccount(userId) {
  getDb().prepare("DELETE FROM users WHERE id = ?").run(userId);
  return { ok: true };
}

function getUserStats(userId) {
  const db   = getDb();
  const user = db.prepare("SELECT created_at FROM users WHERE id = ?").get(userId);
  if (!user) return null;

  const analyses_count  = db.prepare("SELECT COUNT(*) AS n FROM analyses     WHERE user_id = ?").get(userId).n;
  const favorites_count = db.prepare("SELECT COUNT(*) AS n FROM favorites    WHERE user_id = ?").get(userId).n;
  const alerts_count    = db.prepare("SELECT COUNT(*) AS n FROM price_alerts WHERE user_id = ?").get(userId).n;

  return { ok: true, analyses_count, favorites_count, alerts_count, joined_at: user.created_at };
}

module.exports = {
  register, login, logout, getSession, extractToken,
  updateProfile, changePassword, deleteAccount, getUserStats, saveConsent,
};
