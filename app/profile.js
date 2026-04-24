/* ════════════════════════════════════════════════════════════════════════
   profile.js — lógica de la página de perfil
 ════════════════════════════════════════════════════════════════════════ */

let _cachedStats = null;

/* ── API helper ─────────────────────────────────────────────────────────── */
async function apiProfile(method, path, body) {
  const token = getToken();
  if (!token) throw new Error("No autenticado");
  const opts = {
    method,
    headers: { "Authorization": `Bearer ${token}` },
  };
  if (body !== undefined) {
    opts.headers["Content-Type"] = "application/json";
    opts.body = JSON.stringify(body);
  }
  const res = await fetch(path, opts);
  return res.json();
}

/* ── Toast ──────────────────────────────────────────────────────────────── */
let _toastTimer = null;

function showToast(msg, type = "success") {
  const el = document.getElementById("profile-toast");
  if (!el) return;
  el.textContent = msg;
  el.className = `profile-toast profile-toast--${type}`;
  el.hidden = false;
  if (_toastTimer) clearTimeout(_toastTimer);
  _toastTimer = setTimeout(() => { el.hidden = true; }, 3500);
}

/* ── Inline form message ────────────────────────────────────────────────── */
function showFormMsg(el, msg, type = "error") {
  if (!el) return;
  el.textContent = msg;
  el.className = `form-msg form-msg--${type}`;
  el.hidden = false;
}

function clearFormMsg(el) {
  if (!el) return;
  el.hidden = true;
  el.textContent = "";
}

/* ── Avatar rendering ───────────────────────────────────────────────────── */
function getInitials(name) {
  return (name || "?")
    .split(" ").map(w => w[0]).filter(Boolean).slice(0, 2)
    .join("").toUpperCase();
}

function renderBigAvatar(user) {
  const el = document.getElementById("profile-avatar-lg");
  if (!el) return;
  if (user.avatar) {
    const img = document.createElement("img");
    img.alt = user.name;
    img.addEventListener("error", () => {
      el.textContent = getInitials(user.name);
    });
    img.src = user.avatar;
    el.innerHTML = "";
    el.appendChild(img);
  } else {
    el.textContent = getInitials(user.name);
  }
}

/* ── Hero ───────────────────────────────────────────────────────────────── */
function renderHero(user, stats) {
  document.getElementById("profile-hero-name").textContent  = user.name  || "--";
  document.getElementById("profile-hero-email").textContent = user.email || "--";

  const joinedAt = stats?.joined_at || null;
  const metaEl   = document.getElementById("profile-hero-meta");
  if (metaEl && joinedAt) {
    const date = new Date(joinedAt).toLocaleDateString("es-ES", {
      day: "numeric", month: "long", year: "numeric",
    });
    metaEl.textContent = `Miembro desde ${date}`;
  }

  renderBigAvatar(user);
}

/* ── Stats ──────────────────────────────────────────────────────────────── */
function renderStats(stats) {
  if (!stats) return;
  const set = (id, val) => {
    const el = document.getElementById(id);
    if (el) el.textContent = val ?? "--";
  };
  set("stat-analyses",  stats.analyses_count  ?? 0);
  set("stat-favorites", stats.favorites_count ?? 0);
  set("stat-alerts",    stats.alerts_count    ?? 0);

  if (stats.joined_at) {
    const days = Math.floor((Date.now() - new Date(stats.joined_at).getTime()) / 86_400_000);
    set("stat-member-days", days);
  }
}

/* ── Recent analyses ────────────────────────────────────────────────────── */
function renderRecentAnalyses(items) {
  const el = document.getElementById("recent-analyses");
  if (!el) return;

  if (!items || items.length === 0) {
    el.innerHTML = `<p class="panel-empty">Aún no has hecho ningún análisis.</p>`;
    return;
  }

  el.innerHTML = items.slice(0, 8).map(item => {
    const name  = item.title || item.product_name || item.url || "Análisis sin título";
    const mktpl = item.marketplace || "";
    const date  = item.analyzed_at
      ? new Date(item.analyzed_at).toLocaleDateString("es-ES", {
          day: "numeric", month: "short", year: "numeric",
        })
      : "";

    let profitHtml = "";
    if (item.profit != null) {
      const pos = item.profit >= 0;
      profitHtml = `<span class="recent-profit ${pos ? "recent-profit--pos" : "recent-profit--neg"}">${pos ? "+" : ""}${Math.round(item.profit)}€</span>`;
    }

    return `
      <div class="recent-item">
        <div class="recent-item-main">
          <span class="recent-item-title">${name}</span>
          ${mktpl ? `<span class="chip">${mktpl}</span>` : ""}
        </div>
        <div class="recent-item-right">
          ${profitHtml}
          <span class="recent-item-date">${date}</span>
        </div>
      </div>`;
  }).join("");
}

/* ── Avatar live preview ────────────────────────────────────────────────── */
function initAvatarPreview(user) {
  const field = document.getElementById("field-avatar");
  if (!field) return;

  field.addEventListener("blur", () => {
    const url = field.value.trim();
    const el  = document.getElementById("profile-avatar-lg");
    if (!el) return;
    if (url) {
      const img = document.createElement("img");
      img.alt = user.name;
      img.addEventListener("error", () => { el.textContent = getInitials(user.name); });
      img.src = url;
      el.innerHTML = "";
      el.appendChild(img);
    } else {
      el.textContent = getInitials(user.name);
    }
  });

  document.getElementById("clear-avatar-btn")?.addEventListener("click", () => {
    field.value = "";
    document.getElementById("profile-avatar-lg").textContent = getInitials(user.name);
  });

  document.getElementById("profile-avatar-edit-btn")?.addEventListener("click", () => {
    field.scrollIntoView({ behavior: "smooth", block: "center" });
    setTimeout(() => field.focus(), 350);
  });
}

/* ── Profile form ───────────────────────────────────────────────────────── */
function initProfileForm(user) {
  const nameEl   = document.getElementById("field-name");
  const emailEl  = document.getElementById("field-email");
  const avatarEl = document.getElementById("field-avatar");
  if (nameEl)   nameEl.value   = user.name   || "";
  if (emailEl)  emailEl.value  = user.email  || "";
  if (avatarEl) avatarEl.value = user.avatar || "";

  const form = document.getElementById("profile-form");
  const msg  = document.getElementById("profile-form-msg");
  const btn  = document.getElementById("profile-save-btn");

  form?.addEventListener("submit", async (e) => {
    e.preventDefault();
    clearFormMsg(msg);

    const fd     = new FormData(e.target);
    const name   = fd.get("name")?.trim();
    const email  = fd.get("email")?.trim();
    const avatar = fd.get("avatar")?.trim() || null;

    if (!name)  { showFormMsg(msg, "El nombre no puede estar vacío.");  return; }
    if (!email) { showFormMsg(msg, "El email no puede estar vacío."); return; }

    btn.disabled    = true;
    btn.textContent = "Guardando…";
    try {
      const res = await apiProfile("PATCH", "/api/auth/profile", { name, email, avatar });
      if (!res.ok) { showFormMsg(msg, res.error || "Error al guardar los cambios."); return; }

      const updated = { ...getUser(), name: res.user.name, email: res.user.email, avatar: res.user.avatar };
      setSession(getToken(), updated);
      renderHero(updated, _cachedStats);
      renderHeader();
      if (nameEl)   nameEl.value   = res.user.name   || "";
      if (emailEl)  emailEl.value  = res.user.email  || "";
      if (avatarEl) avatarEl.value = res.user.avatar || "";
      showToast("Perfil actualizado correctamente.");
    } catch {
      showFormMsg(msg, "Error de red. Inténtalo de nuevo.");
    } finally {
      btn.disabled    = false;
      btn.textContent = "Guardar cambios";
    }
  });
}

/* ── Password strength indicator ───────────────────────────────────────── */
function initPasswordStrength() {
  const input = document.getElementById("field-new-password");
  const wrap  = document.getElementById("password-strength-wrap");
  const fill  = document.getElementById("password-strength-fill");
  const label = document.getElementById("password-strength-label");
  if (!input || !wrap || !fill || !label) return;

  input.addEventListener("input", () => {
    const val = input.value;
    if (!val) { wrap.hidden = true; return; }
    wrap.hidden = false;

    let score = 0;
    if (val.length >= 8)  score++;
    if (val.length >= 12) score++;
    if (/[A-Z]/.test(val) && /[a-z]/.test(val)) score++;
    if (/\d/.test(val)) score++;
    if (/[^A-Za-z0-9]/.test(val)) score++;

    const levels = ["", "weak", "fair", "good", "strong", "strong"];
    const names  = ["", "Débil", "Regular", "Buena", "Fuerte", "Fuerte"];
    const lvl    = Math.min(score, 4);
    fill.className  = `password-strength-fill ${levels[lvl]}`;
    label.textContent = names[lvl];
  });
}

/* ── Password form ──────────────────────────────────────────────────────── */
function initPasswordForm() {
  const form = document.getElementById("password-form");
  const msg  = document.getElementById("password-form-msg");
  const btn  = document.getElementById("password-save-btn");

  form?.addEventListener("submit", async (e) => {
    e.preventDefault();
    clearFormMsg(msg);

    const fd      = new FormData(e.target);
    const current = fd.get("currentPassword");
    const next    = fd.get("newPassword");
    const confirm = fd.get("confirmPassword");

    if (!current) { showFormMsg(msg, "Introduce tu contraseña actual."); return; }
    if (next.length < 8) { showFormMsg(msg, "La nueva contraseña debe tener al menos 8 caracteres."); return; }
    if (next !== confirm) { showFormMsg(msg, "Las contraseñas nuevas no coinciden."); return; }

    btn.disabled    = true;
    btn.textContent = "Cambiando…";
    try {
      const res = await apiProfile("POST", "/api/auth/change-password", {
        currentPassword: current,
        newPassword:     next,
      });
      if (!res.ok) { showFormMsg(msg, res.error || "Error al cambiar la contraseña."); return; }
      form.reset();
      const wrap = document.getElementById("password-strength-wrap");
      if (wrap) wrap.hidden = true;
      showFormMsg(msg, "Contraseña cambiada correctamente.", "success");
      showToast("Contraseña actualizada.");
    } catch {
      showFormMsg(msg, "Error de red. Inténtalo de nuevo.");
    } finally {
      btn.disabled    = false;
      btn.textContent = "Cambiar contraseña";
    }
  });
}

/* ── Delete account ─────────────────────────────────────────────────────── */
function initDeleteAccount(user) {
  const openBtn    = document.getElementById("delete-account-btn");
  const modal      = document.getElementById("delete-modal");
  const closeBtn   = document.getElementById("delete-modal-close");
  const hintEl     = document.getElementById("confirm-email-hint");
  const form       = document.getElementById("delete-confirm-form");
  const errorEl    = document.getElementById("delete-error");
  const confirmBtn = document.getElementById("delete-confirm-btn");

  if (hintEl) hintEl.textContent = user.email;

  const closeModal = () => {
    if (modal) modal.hidden = true;
    document.body.style.overflow = "";
    if (errorEl) { errorEl.hidden = true; errorEl.textContent = ""; }
    form?.reset();
  };

  openBtn?.addEventListener("click", () => {
    if (modal) modal.hidden = false;
    document.body.style.overflow = "hidden";
    setTimeout(() => document.getElementById("delete-confirm-email")?.focus(), 100);
  });
  closeBtn?.addEventListener("click", closeModal);
  modal?.addEventListener("click", (e) => { if (e.target === modal) closeModal(); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && modal && !modal.hidden) closeModal(); });

  form?.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (errorEl) { errorEl.hidden = true; errorEl.textContent = ""; }

    const fd    = new FormData(e.target);
    const input = fd.get("confirmEmail")?.trim().toLowerCase();
    if (input !== user.email.toLowerCase()) {
      errorEl.textContent = "El email introducido no coincide con tu cuenta.";
      errorEl.hidden = false;
      return;
    }

    confirmBtn.disabled    = true;
    confirmBtn.textContent = "Eliminando…";
    try {
      const res = await apiProfile("DELETE", "/api/auth/account");
      if (!res.ok) {
        errorEl.textContent = res.error || "Error al eliminar la cuenta.";
        errorEl.hidden = false;
        return;
      }
      clearSession();
      window.location.href = "/";
    } catch {
      errorEl.textContent = "Error de red. Inténtalo de nuevo.";
      errorEl.hidden = false;
    } finally {
      confirmBtn.disabled    = false;
      confirmBtn.textContent = "Sí, eliminar mi cuenta";
    }
  });
}

/* ── Init ───────────────────────────────────────────────────────────────── */
async function loadProfile() {
  const loading = document.getElementById("profile-loading");
  const noAuth  = document.getElementById("profile-no-auth");
  const content = document.getElementById("profile-content");

  noAuth.hidden   = true;
  content.hidden  = true;
  loading.hidden  = false;

  const showNoAuth = () => {
    loading.hidden = true;
    content.hidden = true;
    noAuth.hidden  = false;
    const btn = document.getElementById("go-login-btn");
    if (btn) btn.onclick = () => openModal("login");
    window.__afterLogin = () => {
      window.__afterLogin = null;
      loadProfile();
    };
  };

  if (!getUser()) { showNoAuth(); return; }

  try {
    const meRes = await fetch("/api/auth/me", {
      headers: { "Authorization": `Bearer ${getToken()}` },
    }).then(r => r.json());

    if (!meRes.ok) { clearSession(); showNoAuth(); return; }

    const freshUser = meRes.user;
    setSession(getToken(), freshUser);

    const headers = { "Authorization": `Bearer ${getToken()}` };
    const [statsRes, historyRes] = await Promise.all([
      fetch("/api/auth/stats",  { headers }).then(r => r.json()).catch(() => ({})),
      fetch("/api/history",     { headers }).then(r => r.json()).catch(() => ({ items: [] })),
    ]);

    _cachedStats = statsRes.ok ? statsRes : null;

    loading.hidden = true;
    content.hidden = false;
    window.__afterLogout = () => {
      window.__afterLogout = null;
      loadProfile();
    };

    renderHero(freshUser, _cachedStats);
    renderStats(_cachedStats);
    renderRecentAnalyses(historyRes.items || []);
    initAvatarPreview(freshUser);
    initProfileForm(freshUser);
    initPasswordStrength();
    initPasswordForm();
    initDeleteAccount(freshUser);
    renderHeader();
  } catch {
    loading.hidden = true;
    noAuth.hidden  = false;
  }
}

document.addEventListener("DOMContentLoaded", loadProfile);
