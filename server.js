require("dotenv").config();
const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const { analyzeListingUrl } = require("./src/analyze");
const { register, login, logout, getSession, extractToken, updateProfile, changePassword, deleteAccount, getUserStats, saveConsent } = require("./src/lib/auth-service");
const { saveAnalysis, getHistory, getAnalysis } = require("./src/lib/history-service");
const { addFavorite, removeFavorite, getFavorites, updateFavorite, isFavorited } = require("./src/lib/favorites-service");
const { getLists, createList, updateList, deleteList, addToList, removeFromList } = require("./src/lib/lists-service");
const { createAlert, getAlerts, deleteAlert, toggleAlert } = require("./src/lib/alerts-service");
const { notifyListingInterest, getNotifications, markAllRead } = require("./src/lib/notifications-service");

const PORT = Number.parseInt(process.env.PORT || "3000", 10);
const ROOT = __dirname;

// ── Rate limiting ──────────────────────────────────────────────────────────
const RATE_LIMIT_MAX = Number.parseInt(process.env.RATE_LIMIT_MAX || "10", 10);
const RATE_LIMIT_WINDOW_MS = 60_000; // 1 minute
const _rateLimitMap = new Map(); // ip → { count, resetAt }

setInterval(() => {
  const now = Date.now();
  for (const [ip, entry] of _rateLimitMap) {
    if (now > entry.resetAt) _rateLimitMap.delete(ip);
  }
}, 5 * 60_000).unref();

function checkRateLimit(ip) {
  const now = Date.now();
  const entry = _rateLimitMap.get(ip);
  if (!entry || now > entry.resetAt) {
    _rateLimitMap.set(ip, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
    return true;
  }
  if (entry.count >= RATE_LIMIT_MAX) return false;
  entry.count++;
  return true;
}

function getClientIp(request) {
  const forwarded = request.headers["x-forwarded-for"];
  if (forwarded) return forwarded.split(",")[0].trim();
  return request.socket?.remoteAddress || "unknown";
}

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
};

function sendJson(response, statusCode, payload) {
  response.writeHead(statusCode, { "Content-Type": MIME_TYPES[".json"] });
  response.end(JSON.stringify(payload));
}

function sendFile(response, filePath) {
  const ext = path.extname(filePath);
  const type = MIME_TYPES[ext] || "application/octet-stream";

  fs.readFile(filePath, (error, data) => {
    if (error) {
      sendJson(response, 404, { error: "File not found" });
      return;
    }

    response.writeHead(200, { "Content-Type": type });
    response.end(data);
  });
}

function normalizeStaticPath(urlPath) {
  if (urlPath === "/") {
    return path.join(ROOT, "landing.html");
  }
  if (urlPath === "/app" || urlPath === "/app/") {
    return path.join(ROOT, "index.html");
  }
  if (urlPath === "/perfil" || urlPath === "/perfil/") {
    return path.join(ROOT, "profile.html");
  }
  if (urlPath === "/favoritos" || urlPath === "/favoritos/") {
    return path.join(ROOT, "favoritos.html");
  }
  if (urlPath === "/configuracion" || urlPath === "/configuracion/") {
    return path.join(ROOT, "configuracion.html");
  }
  if (urlPath === "/privacidad" || urlPath === "/privacidad/") {
    return path.join(ROOT, "privacidad.html");
  }

  const safePath = path.normalize(urlPath).replace(/^(\.\.[/\\])+/, "");
  return path.join(ROOT, safePath);
}

function collectBody(request) {
  return new Promise((resolve, reject) => {
    let raw = "";
    request.on("data", (chunk) => {
      raw += chunk;
      if (raw.length > 1_000_000) {
        reject(new Error("Payload too large"));
      }
    });
    request.on("end", () => resolve(raw));
    request.on("error", reject);
  });
}

const server = http.createServer(async (request, response) => {
  const method = request.method || "GET";
  const url = new URL(request.url || "/", `http://${request.headers.host || "localhost"}`);
  const p = url.pathname;

  // ── Auth routes ────────────────────────────────────────────────────────
  if (method === "POST" && p === "/api/auth/register") {
    try {
      const body = JSON.parse(await collectBody(request));
      const result = register(body);
      sendJson(response, result.ok ? 200 : 400, result);
    } catch { sendJson(response, 400, { ok: false, error: "Bad request" }); }
    return;
  }

  if (method === "POST" && p === "/api/auth/login") {
    try {
      const body = JSON.parse(await collectBody(request));
      const result = login(body);
      sendJson(response, result.ok ? 200 : 401, result);
    } catch { sendJson(response, 400, { ok: false, error: "Bad request" }); }
    return;
  }

  if (method === "POST" && p === "/api/auth/logout") {
    const token = extractToken(request);
    if (token) logout(token);
    sendJson(response, 200, { ok: true });
    return;
  }

  if (method === "GET" && p === "/api/auth/me") {
    const token = extractToken(request);
    const user = token ? getSession(token) : null;
    if (!user) { sendJson(response, 401, { ok: false, error: "No autenticado" }); return; }
    sendJson(response, 200, { ok: true, user });
    return;
  }

  if (method === "PATCH" && p === "/api/auth/profile") {
    const token = extractToken(request);
    const user = token ? getSession(token) : null;
    if (!user) { sendJson(response, 401, { ok: false, error: "No autenticado" }); return; }
    try {
      const body = JSON.parse(await collectBody(request));
      const result = updateProfile(user.id, body);
      sendJson(response, result.ok ? 200 : 400, result);
    } catch { sendJson(response, 400, { ok: false, error: "Bad request" }); }
    return;
  }

  if (method === "POST" && p === "/api/auth/change-password") {
    const token = extractToken(request);
    const user = token ? getSession(token) : null;
    if (!user) { sendJson(response, 401, { ok: false, error: "No autenticado" }); return; }
    try {
      const body = JSON.parse(await collectBody(request));
      const result = changePassword(user.id, body);
      sendJson(response, result.ok ? 200 : 400, result);
    } catch { sendJson(response, 400, { ok: false, error: "Bad request" }); }
    return;
  }

  if (method === "DELETE" && p === "/api/auth/account") {
    const token = extractToken(request);
    const user = token ? getSession(token) : null;
    if (!user) { sendJson(response, 401, { ok: false, error: "No autenticado" }); return; }
    const result = deleteAccount(user.id);
    sendJson(response, 200, result);
    return;
  }

  if (method === "PATCH" && p === "/api/consent") {
    const token = extractToken(request);
    const user = token ? getSession(token) : null;
    if (!user) { sendJson(response, 401, { ok: false, error: "No autenticado" }); return; }
    try {
      const { decision } = JSON.parse(await collectBody(request));
      if (decision !== "accepted" && decision !== "rejected") {
        sendJson(response, 400, { ok: false, error: "Decisión inválida" }); return;
      }
      sendJson(response, 200, saveConsent(user.id, decision));
    } catch { sendJson(response, 400, { ok: false, error: "Bad request" }); }
    return;
  }

  if (method === "GET" && p === "/api/auth/stats") {
    const token = extractToken(request);
    const user = token ? getSession(token) : null;
    if (!user) { sendJson(response, 401, { ok: false, error: "No autenticado" }); return; }
    const stats = getUserStats(user.id);
    sendJson(response, stats ? 200 : 404, stats ?? { ok: false, error: "No encontrado" });
    return;
  }

  // ── Analyze ────────────────────────────────────────────────────────────
  if (method === "POST" && p === "/api/analyze") {
    const ip = getClientIp(request);
    if (!checkRateLimit(ip)) {
      sendJson(response, 429, { error: "Demasiadas solicitudes. Espera un minuto." });
      return;
    }
    try {
      const rawBody = await collectBody(request);
      const body = rawBody ? JSON.parse(rawBody) : {};
      const token = extractToken(request);
      const user = token ? getSession(token) : null;
      const result = await analyzeListingUrl(body.url || "");
      if (result.ok && user) {
        const analysisId = saveAnalysis(user.id, body.url || "", result);
        result.analysisId = analysisId;
        result.favorited = false;
        // Notificar a otros usuarios que tienen este anuncio en favoritos
        const title = result.listing?.titleCandidate || result.listing?.productInfo?.product || null;
        notifyListingInterest(user.id, body.url || "", title);
      }
      sendJson(response, 200, result);
      return;
    } catch (error) {
      sendJson(response, 400, {
        error: "Invalid analyze request",
        details: error instanceof Error ? error.message : "Unknown error",
      });
      return;
    }
  }

  // ── History ────────────────────────────────────────────────────────────
  if (method === "GET" && p === "/api/history") {
    const token = extractToken(request);
    const user = token ? getSession(token) : null;
    if (!user) { sendJson(response, 401, { ok: false, error: "No autenticado" }); return; }
    sendJson(response, 200, { ok: true, items: getHistory(user.id) });
    return;
  }

  if (method === "GET" && p.startsWith("/api/history/")) {
    const analysisId = p.slice("/api/history/".length);
    const data = getAnalysis(analysisId);
    if (!data) { sendJson(response, 404, { ok: false, error: "No encontrado" }); return; }
    sendJson(response, 200, { ok: true, result: data });
    return;
  }

  // ── Favorites ──────────────────────────────────────────────────────────
  if (p === "/api/favorites") {
    const token = extractToken(request);
    const user = token ? getSession(token) : null;
    if (!user) { sendJson(response, 401, { ok: false, error: "No autenticado" }); return; }

    if (method === "GET") {
      sendJson(response, 200, { ok: true, items: getFavorites(user.id) });
      return;
    }
    if (method === "POST") {
      try {
        const body = JSON.parse(await collectBody(request));
        const id = addFavorite(user.id, body.analysisId);
        sendJson(response, 200, { ok: true, favoriteId: id });
      } catch { sendJson(response, 400, { ok: false, error: "Bad request" }); }
      return;
    }
  }

  if (method === "PATCH" && p.startsWith("/api/favorites/")) {
    const token = extractToken(request);
    const user = token ? getSession(token) : null;
    if (!user) { sendJson(response, 401, { ok: false, error: "No autenticado" }); return; }
    try {
      const favoriteId = p.slice("/api/favorites/".length);
      const body = JSON.parse(await collectBody(request));
      const result = updateFavorite(user.id, favoriteId, body);
      sendJson(response, result.ok ? 200 : 400, result);
    } catch { sendJson(response, 400, { ok: false, error: "Bad request" }); }
    return;
  }

  if (method === "DELETE" && p.startsWith("/api/favorites/")) {
    const token = extractToken(request);
    const user = token ? getSession(token) : null;
    if (!user) { sendJson(response, 401, { ok: false, error: "No autenticado" }); return; }
    const favoriteId = p.slice("/api/favorites/".length);
    removeFavorite(user.id, favoriteId);
    sendJson(response, 200, { ok: true });
    return;
  }

  // ── Lists ──────────────────────────────────────────────────────────────
  if (p === "/api/lists") {
    const token = extractToken(request);
    const user  = token ? getSession(token) : null;
    if (!user) { sendJson(response, 401, { ok: false, error: "No autenticado" }); return; }
    if (method === "GET") {
      sendJson(response, 200, { ok: true, items: getLists(user.id) });
      return;
    }
    if (method === "POST") {
      try {
        const body = JSON.parse(await collectBody(request));
        const result = createList(user.id, body);
        sendJson(response, result.ok ? 200 : 400, result);
      } catch { sendJson(response, 400, { ok: false, error: "Bad request" }); }
      return;
    }
  }

  if (p.startsWith("/api/lists/") && p.includes("/items/")) {
    const token = extractToken(request);
    const user  = token ? getSession(token) : null;
    if (!user) { sendJson(response, 401, { ok: false, error: "No autenticado" }); return; }
    const [listId, favoriteId] = p.slice("/api/lists/".length).split("/items/");
    if (method === "POST") {
      const result = addToList(user.id, listId, favoriteId);
      sendJson(response, result.ok ? 200 : 400, result);
      return;
    }
    if (method === "DELETE") {
      const result = removeFromList(user.id, listId, favoriteId);
      sendJson(response, 200, result);
      return;
    }
  }

  if (p.startsWith("/api/lists/") && p.endsWith("/items")) {
    const token = extractToken(request);
    const user  = token ? getSession(token) : null;
    if (!user) { sendJson(response, 401, { ok: false, error: "No autenticado" }); return; }
    if (method === "POST") {
      try {
        const listId = p.slice("/api/lists/".length, -"/items".length);
        const body   = JSON.parse(await collectBody(request));
        const result = addToList(user.id, listId, body.favoriteId);
        sendJson(response, result.ok ? 200 : 400, result);
      } catch { sendJson(response, 400, { ok: false, error: "Bad request" }); }
      return;
    }
  }

  if (p.startsWith("/api/lists/") && !p.includes("/items")) {
    const token = extractToken(request);
    const user  = token ? getSession(token) : null;
    if (!user) { sendJson(response, 401, { ok: false, error: "No autenticado" }); return; }
    const listId = p.slice("/api/lists/".length);
    if (method === "PATCH") {
      try {
        const body = JSON.parse(await collectBody(request));
        const result = updateList(user.id, listId, body);
        sendJson(response, result.ok ? 200 : 400, result);
      } catch { sendJson(response, 400, { ok: false, error: "Bad request" }); }
      return;
    }
    if (method === "DELETE") {
      const result = deleteList(user.id, listId);
      sendJson(response, 200, result);
      return;
    }
  }

  // ── Price alerts ───────────────────────────────────────────────────────
  if (p === "/api/alerts") {
    const token = extractToken(request);
    const user = token ? getSession(token) : null;
    if (!user) { sendJson(response, 401, { ok: false, error: "No autenticado" }); return; }

    if (method === "GET") {
      sendJson(response, 200, { ok: true, items: getAlerts(user.id) });
      return;
    }
    if (method === "POST") {
      try {
        const body = JSON.parse(await collectBody(request));
        const result = createAlert({ userId: user.id, ...body });
        sendJson(response, result.ok ? 200 : 400, result);
      } catch { sendJson(response, 400, { ok: false, error: "Bad request" }); }
      return;
    }
  }

  if (p.startsWith("/api/alerts/")) {
    const token = extractToken(request);
    const user = token ? getSession(token) : null;
    if (!user) { sendJson(response, 401, { ok: false, error: "No autenticado" }); return; }
    const alertId = p.slice("/api/alerts/".length);

    if (method === "DELETE") {
      deleteAlert(user.id, alertId);
      sendJson(response, 200, { ok: true });
      return;
    }
    if (method === "PATCH") {
      toggleAlert(user.id, alertId);
      sendJson(response, 200, { ok: true });
      return;
    }
  }

  // ── Notifications ──────────────────────────────────────────────────────
  if (method === "GET" && p === "/api/notifications") {
    const token = extractToken(request);
    const user = token ? getSession(token) : null;
    if (!user) { sendJson(response, 401, { ok: false, error: "No autenticado" }); return; }
    sendJson(response, 200, getNotifications(user.id));
    return;
  }

  if (method === "PATCH" && p === "/api/notifications/read") {
    const token = extractToken(request);
    const user = token ? getSession(token) : null;
    if (!user) { sendJson(response, 401, { ok: false, error: "No autenticado" }); return; }
    sendJson(response, 200, markAllRead(user.id));
    return;
  }

  // ── Static files ───────────────────────────────────────────────────────
  if (method === "GET") {
    const filePath = normalizeStaticPath(url.pathname);
    sendFile(response, filePath);
    return;
  }

  sendJson(response, 405, { error: "Method not allowed" });
});

server.listen(PORT, () => {
  console.log(`BAnalyzer listening on http://localhost:${PORT}`);
});
