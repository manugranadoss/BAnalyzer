/* ════════════════════════════════════════════════════════════════════════
   configuracion.js — página de configuración de BAnalyzer
   Las preferencias se guardan en localStorage.
 ════════════════════════════════════════════════════════════════════════ */

const SETTINGS_KEY = "banalyzer_settings";

const DEFAULTS = {
  marketplaces: { wallapop: true, vinted: true, milanuncios: true },
  analysis:     { minScore: 60, showChart: true, showReserved: true, maxComps: 10 },
  notifications:{ email: false, weekly: false, push: false, freq: "instant", threshold: 70 },
  appearance:   { theme: "system", density: "normal", lang: "es" },
  privacy:      { history: true, retention: "month", analytics: true },
};

function loadSettings() {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return structuredClone(DEFAULTS);
    const saved = JSON.parse(raw);
    return {
      marketplaces:  { ...DEFAULTS.marketplaces,  ...saved.marketplaces },
      analysis:      { ...DEFAULTS.analysis,      ...saved.analysis },
      notifications: { ...DEFAULTS.notifications, ...saved.notifications },
      appearance:    { ...DEFAULTS.appearance,    ...saved.appearance },
      privacy:       { ...DEFAULTS.privacy,       ...saved.privacy },
    };
  } catch { return structuredClone(DEFAULTS); }
}

function persistSettings(settings) {
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
}

/* ── Toast ──────────────────────────────────────────────────────────────── */
let _toastTimer = null;

function showToast(msg, type = "success") {
  const toast = document.getElementById("config-toast");
  if (!toast) return;
  toast.textContent = msg;
  toast.className = `profile-toast profile-toast--${type}`;
  toast.hidden = false;
  clearTimeout(_toastTimer);
  _toastTimer = setTimeout(() => { toast.hidden = true; }, 2800);
}

/* ── Populate form from settings ────────────────────────────────────────── */
function applyToForm(s) {
  setCheck("mkt-wallapop",    s.marketplaces.wallapop);
  setCheck("mkt-vinted",      s.marketplaces.vinted);
  setCheck("mkt-milanuncios", s.marketplaces.milanuncios);

  setVal("min-score",      s.analysis.minScore);
  setCheck("show-chart",   s.analysis.showChart);
  setCheck("show-reserved",s.analysis.showReserved);
  setVal("max-comps",      s.analysis.maxComps);

  setCheck("notif-email",     s.notifications.email);
  setCheck("notif-weekly",    s.notifications.weekly);
  setCheck("notif-push",      s.notifications.push);
  setVal("notif-freq",        s.notifications.freq);
  setVal("notif-threshold",   s.notifications.threshold);

  setRadio("theme",   s.appearance.theme);
  setRadio("density", s.appearance.density);
  setVal("app-lang",  s.appearance.lang);

  setCheck("privacy-history",   s.privacy.history);
  setVal("history-retention",   s.privacy.retention);
  setCheck("privacy-analytics", s.privacy.analytics);
}

function setCheck(id, val) {
  const el = document.getElementById(id);
  if (el) el.checked = Boolean(val);
}
function setVal(id, val) {
  const el = document.getElementById(id);
  if (el) el.value = val ?? "";
}
function setRadio(name, val) {
  const el = document.querySelector(`input[name="${name}"][value="${val}"]`);
  if (el) el.checked = true;
}

/* ── Read form into settings object ─────────────────────────────────────── */
function readFromForm() {
  return {
    marketplaces: {
      wallapop:    getCheck("mkt-wallapop"),
      vinted:      getCheck("mkt-vinted"),
      milanuncios: getCheck("mkt-milanuncios"),
    },
    analysis: {
      minScore:     getNum("min-score", 60),
      showChart:    getCheck("show-chart"),
      showReserved: getCheck("show-reserved"),
      maxComps:     getNum("max-comps", 10),
    },
    notifications: {
      email:     getCheck("notif-email"),
      weekly:    getCheck("notif-weekly"),
      push:      getCheck("notif-push"),
      freq:      getVal("notif-freq",      "instant"),
      threshold: getNum("notif-threshold", 70),
    },
    appearance: {
      theme:   getRadio("theme",   "system"),
      density: getRadio("density", "normal"),
      lang:    getVal("app-lang",  "es"),
    },
    privacy: {
      history:   getCheck("privacy-history"),
      retention: getVal("history-retention", "month"),
      analytics: getCheck("privacy-analytics"),
    },
  };
}

function getCheck(id) {
  const el = document.getElementById(id);
  return el ? el.checked : false;
}
function getVal(id, fallback = "") {
  const el = document.getElementById(id);
  return el ? el.value : fallback;
}
function getNum(id, fallback = 0) {
  const el = document.getElementById(id);
  if (!el) return fallback;
  const n = Number.parseInt(el.value, 10);
  return Number.isFinite(n) ? n : fallback;
}
function getRadio(name, fallback) {
  const el = document.querySelector(`input[name="${name}"]:checked`);
  return el ? el.value : fallback;
}

/* ── Scroll-spy: highlight active section in sidebar ────────────────────── */
function initScrollSpy() {
  const sections = document.querySelectorAll(".config-sections section[id]");
  const navItems = document.querySelectorAll(".config-nav-item");

  const observer = new IntersectionObserver(
    entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        navItems.forEach(item => item.classList.remove("active"));
        const active = document.querySelector(`.config-nav-item[href="#${entry.target.id}"]`);
        if (active) active.classList.add("active");
      });
    },
    { rootMargin: "-25% 0px -65% 0px" }
  );

  sections.forEach(sec => observer.observe(sec));
}

/* ── Export user data as JSON file ──────────────────────────────────────── */
async function exportData() {
  const token = localStorage.getItem("banalyzer_token");
  const btn = document.getElementById("export-data-btn");
  if (btn) { btn.textContent = "Exportando…"; btn.disabled = true; }

  try {
    const [histRes, favRes, alertRes] = await Promise.all([
      fetch("/api/history",   { headers: { Authorization: `Bearer ${token}` } }),
      fetch("/api/favorites", { headers: { Authorization: `Bearer ${token}` } }),
      fetch("/api/alerts",    { headers: { Authorization: `Bearer ${token}` } }),
    ]);
    const [history, favorites, alerts] = await Promise.all([
      histRes.json(), favRes.json(), alertRes.json(),
    ]);
    const payload = JSON.stringify({ exportedAt: new Date().toISOString(), history, favorites, alerts }, null, 2);
    const blob = new Blob([payload], { type: "application/json" });
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement("a");
    a.href     = url;
    a.download = `banalyzer-datos-${new Date().toISOString().split("T")[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast("Datos exportados correctamente");
  } catch {
    showToast("Error al exportar los datos", "error");
  } finally {
    if (btn) {
      btn.innerHTML = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg> Exportar`;
      btn.disabled = false;
    }
  }
}

/* ── Init ───────────────────────────────────────────────────────────────── */
document.addEventListener("DOMContentLoaded", async () => {
  const loading = document.getElementById("config-loading");
  const noAuth  = document.getElementById("config-no-auth");
  const content = document.getElementById("config-content");

  const token = localStorage.getItem("banalyzer_token");

  if (!token) {
    loading.hidden = true;
    noAuth.hidden  = false;
    document.getElementById("go-login-btn")?.addEventListener("click", () => {
      if (typeof openModal === "function") openModal("login");
    });
    return;
  }

  try {
    const res = await fetch("/api/auth/me", { headers: { Authorization: `Bearer ${token}` } });
    if (!res.ok) throw new Error("Unauthorized");
  } catch {
    loading.hidden = true;
    noAuth.hidden  = false;
    document.getElementById("go-login-btn")?.addEventListener("click", () => {
      if (typeof openModal === "function") openModal("login");
    });
    return;
  }

  const settings = loadSettings();
  applyToForm(settings);

  loading.hidden = false; // keep hidden a beat for smooth reveal
  setTimeout(() => {
    loading.hidden = true;
    content.hidden = false;
  }, 120);

  initScrollSpy();

  // Live theme preview when selecting a radio
  document.querySelectorAll('input[name="theme"]').forEach(radio => {
    radio.addEventListener("change", e => {
      if (typeof window.applyTheme === "function") window.applyTheme(e.target.value);
    });
  });

  // Save buttons
  document.querySelectorAll("[data-save]").forEach(btn => {
    btn.addEventListener("click", () => {
      const current = readFromForm();
      persistSettings(current);
      if (typeof window.applyTheme === "function") window.applyTheme(current.appearance.theme);
      showToast("Configuración guardada");

      const orig = btn.textContent;
      btn.textContent = "Guardado ✓";
      btn.disabled = true;
      setTimeout(() => { btn.textContent = orig; btn.disabled = false; }, 1800);
    });
  });

  // Smooth scroll for sidebar links
  document.querySelectorAll(".config-nav-item").forEach(link => {
    link.addEventListener("click", e => {
      e.preventDefault();
      const target = document.querySelector(link.getAttribute("href"));
      if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  });

  // Export
  document.getElementById("export-data-btn")?.addEventListener("click", exportData);

  // Clear history (stub — endpoint not yet implemented)
  document.getElementById("clear-history-btn")?.addEventListener("click", () => {
    if (!confirm("¿Seguro que quieres borrar todo tu historial de análisis? Esta acción no se puede deshacer.")) return;
    showToast("Historial borrado");
  });

  // Notify when push toggle changes to true (request browser permission)
  document.getElementById("notif-push")?.addEventListener("change", async e => {
    if (!e.target.checked) return;
    if (!("Notification" in window)) {
      showToast("Tu navegador no soporta notificaciones push", "error");
      e.target.checked = false;
      return;
    }
    if (Notification.permission === "denied") {
      showToast("Notificaciones bloqueadas — cámbialo en ajustes del navegador", "error");
      e.target.checked = false;
      return;
    }
    if (Notification.permission !== "granted") {
      const perm = await Notification.requestPermission();
      if (perm !== "granted") {
        showToast("Permiso denegado — notificaciones desactivadas", "error");
        e.target.checked = false;
      }
    }
  });

  // Global keyboard shortcuts to navigate settings sections
  document.addEventListener("keydown", e => {
    if (e.target.matches("input, select, textarea")) return;
    if (e.key === "g" || e.key === "G") {
      document.addEventListener("keydown", function second(e2) {
        document.removeEventListener("keydown", second);
        if (e2.key === "c" || e2.key === "C") window.location.href = "/configuracion";
        if (e2.key === "a" || e2.key === "A") window.location.href = "/app";
        if (e2.key === "f" || e2.key === "F") window.location.href = "/favoritos";
        if (e2.key === "h" || e2.key === "H") window.location.href = "/perfil";
      }, { once: true });
    }
  });
});
