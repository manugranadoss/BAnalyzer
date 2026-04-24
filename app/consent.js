(function () {
  const TOKEN_KEY = "banalyzer_token";
  const BANNER_ID = "cookie-banner";

  /* ── Lógica principal ────────────────────────────────────────────────── */

  async function checkConsent() {
    const token = localStorage.getItem(TOKEN_KEY);

    if (!token) {
      // Usuario anónimo: siempre mostrar
      showBanner();
      return;
    }

    try {
      const res = await fetch("/api/auth/me", {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) { showBanner(); return; }
      const { user } = await res.json();
      if (user && user.cookie_consent) {
        hideBanner(); // ya había decidido
      } else {
        showBanner();
      }
    } catch {
      showBanner();
    }
  }

  async function decide(decision) {
    hideBanner();
    const token = localStorage.getItem(TOKEN_KEY);
    if (!token) return; // anónimo: solo cerramos el banner
    try {
      await fetch("/api/consent", {
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ decision }),
      });
    } catch { /* silencioso — el banner ya está oculto */ }
  }

  /* ── DOM ─────────────────────────────────────────────────────────────── */

  function showBanner() {
    if (document.getElementById(BANNER_ID)) return;

    const el = document.createElement("div");
    el.id = BANNER_ID;
    el.className = "cookie-banner";
    el.setAttribute("role", "region");
    el.setAttribute("aria-label", "Aviso de cookies");
    el.innerHTML = `
      <p class="cookie-banner-text">
        Usamos <strong>cookies técnicas esenciales</strong> para el funcionamiento
        del servicio y guardamos tus preferencias en tu navegador.
        Sin cookies de publicidad ni rastreo.
        <a href="/privacidad">Política de privacidad</a>.
      </p>
      <div class="cookie-banner-actions">
        <button class="btn-ghost" id="cookie-reject">Solo esenciales</button>
        <button class="btn-solid" id="cookie-accept">Aceptar todo</button>
      </div>
    `;

    document.body.appendChild(el);
    document.getElementById("cookie-accept").addEventListener("click", () => decide("accepted"));
    document.getElementById("cookie-reject").addEventListener("click", () => decide("rejected"));
  }

  function hideBanner() {
    const el = document.getElementById(BANNER_ID);
    if (el) el.remove();
  }

  /* ── Hook de login/registro ──────────────────────────────────────────── */
  // Cuando auth.js completa el login o registro, re-evaluamos el consentimiento.
  // El nuevo usuario no tendrá cookie_consent, así que el banner aparecerá.
  const prev = window.__afterLogin;
  window.__afterLogin = function () {
    if (typeof prev === "function") prev();
    checkConsent();
  };

  /* ── Arranque ────────────────────────────────────────────────────────── */
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", checkConsent);
  } else {
    checkConsent();
  }
})();
