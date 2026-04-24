/* ════════════════════════════════════════════════════════════════════════
   auth.js — gestión del estado de autenticación del usuario
   Usa la API real (/api/auth/*). El token se guarda en localStorage.
 ════════════════════════════════════════════════════════════════════════ */

const TOKEN_KEY = "banalyzer_token";
const USER_KEY  = "banalyzer_user";

function getToken() {
  return localStorage.getItem(TOKEN_KEY) || null;
}

function getUser() {
  try {
    const raw = localStorage.getItem(USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch { return null; }
}

function setSession(token, user) {
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(USER_KEY, JSON.stringify(user));
}

function clearSession() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
}

/* ── API helpers ───────────────────────────────────────────────────────── */

async function apiPost(path, body) {
  const headers = { "Content-Type": "application/json" };
  const token = getToken();
  if (token) headers["Authorization"] = `Bearer ${token}`;
  const res = await fetch(path, { method: "POST", headers, body: JSON.stringify(body) });
  return res.json();
}

/* ── Modal HTML ────────────────────────────────────────────────────────── */

function injectModal() {
  if (document.getElementById("auth-modal")) return;

  const modal = document.createElement("div");
  modal.id = "auth-modal";
  modal.className = "auth-modal-backdrop";
  modal.setAttribute("aria-modal", "true");
  modal.setAttribute("role", "dialog");
  modal.hidden = true;
  modal.innerHTML = `
    <div class="auth-modal">
      <button class="auth-modal-close" id="auth-modal-close" aria-label="Cerrar">✕</button>

      <div id="auth-panel-login" class="auth-panel">
        <p class="eyebrow">Bienvenido de nuevo</p>
        <h2 class="auth-title">Iniciar sesión</h2>
        <form id="login-form" class="auth-form" novalidate>
          <label class="auth-label">
            Email
            <input type="email" name="email" class="auth-input" placeholder="tu@email.com" required />
          </label>
          <label class="auth-label">
            Contraseña
            <input type="password" name="password" class="auth-input" placeholder="••••••••" required />
          </label>
          <p class="auth-error" id="login-error" hidden></p>
          <button type="submit" class="auth-submit">Entrar</button>
        </form>
        <p class="auth-switch">
          ¿No tienes cuenta?
          <button class="auth-switch-btn" id="go-signup">Crear cuenta</button>
        </p>
      </div>

      <div id="auth-panel-signup" class="auth-panel" hidden>
        <p class="eyebrow">Empieza gratis</p>
        <h2 class="auth-title">Crear cuenta</h2>
        <form id="signup-form" class="auth-form" novalidate>
          <label class="auth-label">
            Nombre
            <input type="text" name="name" class="auth-input" placeholder="Tu nombre" required />
          </label>
          <label class="auth-label">
            Email
            <input type="email" name="email" class="auth-input" placeholder="tu@email.com" required />
          </label>
          <label class="auth-label">
            Contraseña
            <input type="password" name="password" class="auth-input" placeholder="Mínimo 8 caracteres" required />
          </label>
          <p class="auth-error" id="signup-error" hidden></p>
          <button type="submit" class="auth-submit">Crear cuenta</button>
        </form>
        <p class="auth-switch">
          ¿Ya tienes cuenta?
          <button class="auth-switch-btn" id="go-login">Iniciar sesión</button>
        </p>
      </div>
    </div>`;

  document.body.appendChild(modal);

  document.getElementById("auth-modal-close").addEventListener("click", closeModal);
  modal.addEventListener("click", (e) => { if (e.target === modal) closeModal(); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeModal(); });

  document.getElementById("go-signup").addEventListener("click", () => showPanel("signup"));
  document.getElementById("go-login").addEventListener("click",  () => showPanel("login"));

  // Login
  document.getElementById("login-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const fd  = new FormData(e.target);
    const err = document.getElementById("login-error");
    const btn = e.target.querySelector("button[type=submit]");
    btn.disabled = true;
    btn.textContent = "Entrando…";
    try {
      const res = await apiPost("/api/auth/login", {
        email: fd.get("email")?.trim(),
        password: fd.get("password"),
      });
      if (!res.ok) { showError(err, res.error || "Error al iniciar sesión."); return; }
      setSession(res.token, res.user);
      closeModal();
      renderHeader();
      if (typeof window.__afterLogin === "function") window.__afterLogin();
    } catch { showError(err, "Error de red. Inténtalo de nuevo."); }
    finally { btn.disabled = false; btn.textContent = "Entrar"; }
  });

  // Signup
  document.getElementById("signup-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const fd  = new FormData(e.target);
    const err = document.getElementById("signup-error");
    const btn = e.target.querySelector("button[type=submit]");
    btn.disabled = true;
    btn.textContent = "Creando cuenta…";
    try {
      const res = await apiPost("/api/auth/register", {
        name:     fd.get("name")?.trim(),
        email:    fd.get("email")?.trim(),
        password: fd.get("password"),
      });
      if (!res.ok) { showError(err, res.error || "Error al crear cuenta."); return; }
      setSession(res.token, res.user);
      closeModal();
      renderHeader();
      if (typeof window.__afterLogin === "function") window.__afterLogin();
    } catch { showError(err, "Error de red. Inténtalo de nuevo."); }
    finally { btn.disabled = false; btn.textContent = "Crear cuenta"; }
  });
}

function showError(el, msg) {
  el.textContent = msg;
  el.hidden = false;
}

function openModal(panel = "login") {
  injectModal();
  showPanel(panel);
  document.getElementById("auth-modal").hidden = false;
  document.body.style.overflow = "hidden";
}

function closeModal() {
  const m = document.getElementById("auth-modal");
  if (m) m.hidden = true;
  document.body.style.overflow = "";
}

function showPanel(name) {
  document.getElementById("auth-panel-login").hidden  = name !== "login";
  document.getElementById("auth-panel-signup").hidden = name !== "signup";
  ["login-error", "signup-error"].forEach((id) => {
    const el = document.getElementById(id);
    if (el) { el.hidden = true; el.textContent = ""; }
  });
}

/* ── Header rendering ──────────────────────────────────────────────────── */

function renderHeader() {
  const nav = document.getElementById("header-nav");
  if (!nav) return;

  const user = getUser();
  if (user) {
    const initials = user.name
      .split(" ")
      .map((w) => w[0])
      .slice(0, 2)
      .join("")
      .toUpperCase();

    nav.innerHTML = `
      <div class="user-menu" id="user-menu-trigger">
        <div class="user-avatar">${user.avatar ? `<img src="${user.avatar}" alt="${user.name}" />` : initials}</div>
        <span class="user-name">${user.name.split(" ")[0]}</span>
        <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true">
          <path d="M2 4l4 4 4-4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
        </svg>
        <div class="user-dropdown" id="user-dropdown" hidden>
          <a class="dropdown-item" href="/perfil">Perfil</a>
          <a class="dropdown-item" href="/favoritos">Listas de favoritos</a>
          <a class="dropdown-item" href="/configuracion">Configuración</a>
          <hr class="dropdown-divider" />
          <a class="dropdown-item" href="/asistencia">Asistencia</a>
          <a class="dropdown-item" href="/privacidad">Política de privacidad</a>
          <hr class="dropdown-divider" />
          <button class="dropdown-item dropdown-item--danger" id="btn-logout">Cerrar sesión</button>
        </div>
      </div>
      <div class="notif-wrap">
        <button class="notif-btn" id="notif-btn" aria-label="Notificaciones">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/>
            <path d="M13.73 21a2 2 0 0 1-3.46 0"/>
          </svg>
          <span class="notif-badge" id="notif-badge" hidden></span>
        </button>
        <div class="notif-dropdown" id="notif-dropdown" hidden>
          <div class="notif-dropdown-header">
            <span class="notif-dropdown-title">Notificaciones</span>
          </div>
          <div id="notif-list" class="notif-list">
            <p class="panel-empty">Sin notificaciones nuevas.</p>
          </div>
        </div>
      </div>`;

    document.getElementById("user-menu-trigger").addEventListener("click", (e) => {
      e.stopPropagation();
      const dd = document.getElementById("user-dropdown");
      const nd = document.getElementById("notif-dropdown");
      if (nd) nd.hidden = true;
      dd.hidden = !dd.hidden;
    });

    document.getElementById("notif-btn").addEventListener("click", (e) => {
      e.stopPropagation();
      const nd = document.getElementById("notif-dropdown");
      const dd = document.getElementById("user-dropdown");
      if (dd) dd.hidden = true;
      const wasHidden = nd.hidden;
      nd.hidden = !nd.hidden;
      if (wasHidden) loadNotifications();
    });

    document.addEventListener("click", () => {
      const dd = document.getElementById("user-dropdown");
      const nd = document.getElementById("notif-dropdown");
      if (dd) dd.hidden = true;
      if (nd) nd.hidden = true;
    });

    document.getElementById("btn-logout").addEventListener("click", async () => {
      const token = getToken();
      if (token) {
        await fetch("/api/auth/logout", {
          method: "POST",
          headers: { "Authorization": `Bearer ${token}` },
        }).catch(() => {});
      }
      clearSession();
      renderHeader();
      if (typeof window.__afterLogout === "function") window.__afterLogout();
    });
  } else {
    nav.innerHTML = `
      <button class="btn-ghost" id="btn-login">Iniciar sesión</button>
      <button class="btn-solid" id="btn-signup">Crear cuenta</button>`;

    document.getElementById("btn-login").addEventListener("click",  () => openModal("login"));
    document.getElementById("btn-signup").addEventListener("click", () => openModal("signup"));
  }
}

/* ── Side panels (history / favorites / alerts) ────────────────────────── */

function openPanel(type) {
  injectSidePanel();
  const panel = document.getElementById("side-panel");
  panel.hidden = false;
  document.body.style.overflow = "hidden";
  loadPanelContent(type);
}

function injectSidePanel() {
  if (document.getElementById("side-panel")) return;
  const el = document.createElement("div");
  el.id = "side-panel";
  el.className = "side-panel-backdrop";
  el.hidden = true;
  el.innerHTML = `
    <div class="side-panel">
      <div class="side-panel-header">
        <h3 id="side-panel-title" class="side-panel-title"></h3>
        <button id="side-panel-close" class="side-panel-close" aria-label="Cerrar">✕</button>
      </div>
      <div id="side-panel-body" class="side-panel-body"></div>
    </div>`;
  document.body.appendChild(el);
  document.getElementById("side-panel-close").addEventListener("click", closePanel);
  el.addEventListener("click", (e) => { if (e.target === el) closePanel(); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") closePanel(); });
}

function closePanel() {
  const p = document.getElementById("side-panel");
  if (p) p.hidden = true;
  document.body.style.overflow = "";
}

async function loadPanelContent(type) {
  const title = document.getElementById("side-panel-title");
  const body  = document.getElementById("side-panel-body");
  body.innerHTML = `<p class="panel-loading">Cargando…</p>`;

  const token = getToken();
  const headers = { "Authorization": `Bearer ${token}` };

  try {
    if (type === "history") {
      title.textContent = "Mi historial";
      const res = await fetch("/api/history", { headers }).then(r => r.json());
      if (!res.ok || !res.items.length) { body.innerHTML = `<p class="panel-empty">No hay análisis guardados.</p>`; return; }
      body.innerHTML = res.items.map(item => `
        <div class="panel-item">
          <div class="panel-item-title">${item.title || item.product_name || item.url}</div>
          <div class="panel-item-meta">${item.marketplace || ""} · ${fmtDate(item.analyzed_at)}</div>
          ${item.profit != null ? `<div class="panel-item-stat">${item.profit > 0 ? "+" : ""}${Math.round(item.profit)}€ beneficio</div>` : ""}
        </div>`).join("");

    } else if (type === "favorites") {
      title.textContent = "Favoritos";
      const res = await fetch("/api/favorites", { headers }).then(r => r.json());
      if (!res.ok || !res.items.length) { body.innerHTML = `<p class="panel-empty">No tienes favoritos guardados.</p>`; return; }
      body.innerHTML = res.items.map(item => `
        <div class="panel-item">
          <div class="panel-item-title">${item.title || item.product_name || item.url}</div>
          <div class="panel-item-meta">${item.marketplace || ""} · Guardado ${fmtDate(item.saved_at)}</div>
          ${item.profit != null ? `<div class="panel-item-stat">${item.profit > 0 ? "+" : ""}${Math.round(item.profit)}€ beneficio</div>` : ""}
          <button class="panel-item-remove" data-id="${item.favorite_id}">Quitar</button>
        </div>`).join("");
      body.querySelectorAll(".panel-item-remove").forEach(btn => {
        btn.addEventListener("click", async () => {
          await fetch(`/api/favorites/${btn.dataset.id}`, { method: "DELETE", headers });
          loadPanelContent("favorites");
        });
      });

    } else if (type === "alerts") {
      title.textContent = "Alertas de precio";
      const res = await fetch("/api/alerts", { headers }).then(r => r.json());
      body.innerHTML = `
        <form id="alert-form" class="alert-form">
          <input name="productQuery" class="auth-input" placeholder="Ej: iPhone 13" required />
          <input name="targetPrice" type="number" class="auth-input" placeholder="Precio objetivo (€)" required />
          <select name="marketplace" class="auth-input">
            <option value="">Todos los marketplaces</option>
            <option value="wallapop">Wallapop</option>
            <option value="vinted">Vinted</option>
            <option value="milanuncios">Milanuncios</option>
          </select>
          <button type="submit" class="auth-submit">Crear alerta</button>
        </form>
        <div id="alerts-list">${renderAlertsList(res.items || [])}</div>`;

      document.getElementById("alert-form").addEventListener("submit", async (e) => {
        e.preventDefault();
        const fd = new FormData(e.target);
        const r = await fetch("/api/alerts", {
          method: "POST", headers: { ...headers, "Content-Type": "application/json" },
          body: JSON.stringify({ productQuery: fd.get("productQuery"), targetPrice: Number(fd.get("targetPrice")), marketplace: fd.get("marketplace") || null }),
        }).then(r => r.json());
        if (r.ok) loadPanelContent("alerts");
      });

      body.querySelectorAll(".alert-toggle").forEach(btn => {
        btn.addEventListener("click", async () => {
          await fetch(`/api/alerts/${btn.dataset.id}`, { method: "PATCH", headers });
          loadPanelContent("alerts");
        });
      });
      body.querySelectorAll(".alert-remove").forEach(btn => {
        btn.addEventListener("click", async () => {
          await fetch(`/api/alerts/${btn.dataset.id}`, { method: "DELETE", headers });
          loadPanelContent("alerts");
        });
      });
    }
  } catch { body.innerHTML = `<p class="panel-empty">Error al cargar datos.</p>`; }
}

function renderAlertsList(items) {
  if (!items.length) return `<p class="panel-empty">No hay alertas activas.</p>`;
  return items.map(a => `
    <div class="panel-item">
      <div class="panel-item-title">${a.product_query}</div>
      <div class="panel-item-meta">${a.target_price}€ · ${a.marketplace || "todos"} · ${a.active ? "Activa" : "Pausada"}</div>
      <div class="panel-item-actions">
        <button class="panel-item-btn alert-toggle" data-id="${a.id}">${a.active ? "Pausar" : "Activar"}</button>
        <button class="panel-item-btn alert-remove" data-id="${a.id}">Eliminar</button>
      </div>
    </div>`).join("");
}

function fmtDate(iso) {
  if (!iso) return "";
  try { return new Date(iso).toLocaleDateString("es-ES", { day: "numeric", month: "short", year: "numeric" }); }
  catch { return iso; }
}

/* ── Notifications ─────────────────────────────────────────────────────── */

async function refreshBadge() {
  const token = getToken();
  if (!token) return;
  try {
    const { unread } = await fetch("/api/notifications", {
      headers: { Authorization: `Bearer ${token}` },
    }).then(r => r.json());
    const badge = document.getElementById("notif-badge");
    if (badge) { badge.hidden = !unread; badge.textContent = unread > 9 ? "9+" : unread; }
  } catch {}
}

async function loadNotifications() {
  const list = document.getElementById("notif-list");
  if (!list) return;
  list.innerHTML = `<p class="panel-empty">Cargando…</p>`;
  const token = getToken();
  try {
    const { items = [] } = await fetch("/api/notifications", {
      headers: { Authorization: `Bearer ${token}` },
    }).then(r => r.json());

    if (!items.length) {
      list.innerHTML = `<p class="panel-empty">Sin notificaciones nuevas.</p>`;
    } else {
      list.innerHTML = items.map(n => `
        <div class="notif-item${n.read ? "" : " notif-item--unread"}">
          <div class="notif-item-title">${n.title}</div>
          <div class="notif-item-meta">${n.body}</div>
          ${n.url ? `<a class="notif-item-link" href="${n.url}" target="_blank" rel="noopener">Ver anuncio →</a>` : ""}
        </div>`).join("");
    }

    // Marcar todas como leídas y limpiar el badge
    await fetch("/api/notifications/read", {
      method: "PATCH",
      headers: { Authorization: `Bearer ${token}` },
    });
    const badge = document.getElementById("notif-badge");
    if (badge) badge.hidden = true;
  } catch {
    list.innerHTML = `<p class="panel-empty">Sin notificaciones nuevas.</p>`;
  }
}

/* ── Init ──────────────────────────────────────────────────────────────── */
document.addEventListener("DOMContentLoaded", () => {
  injectModal();
  renderHeader();
  // Cargar el badge de notificaciones al arrancar (si hay sesión activa)
  if (getToken()) refreshBadge();
});
