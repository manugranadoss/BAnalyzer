const form          = document.getElementById("analyzer-form");
const urlInput      = document.getElementById("listing-url");
const analyzeButton = document.getElementById("analyze-button");

const LOADING_STEPS = [
  { ms: 0,    text: "Leyendo anuncio…" },
  { ms: 1500, text: "Extrayendo datos…" },
  { ms: 3000, text: "Buscando comparables…" },
  { ms: 6000, text: "Analizando mercado…" },
];

function startLoadingCycle(button) {
  let step = 0;
  button.textContent = LOADING_STEPS[0].text;

  const timers = LOADING_STEPS.slice(1).map(({ ms, text }) =>
    setTimeout(() => { button.textContent = text; }, ms)
  );

  return () => timers.forEach(clearTimeout);
}

async function analyzeUrl(rawUrl) {
  if (window.location.protocol === "file:") {
    throw new Error(
      "Abre la app en http://localhost:3000 — no puedes usar /api/analyze abriendo el HTML directamente."
    );
  }
  const headers = { "Content-Type": "application/json" };
  const token = localStorage.getItem("banalyzer_token");
  if (token) headers["Authorization"] = `Bearer ${token}`;
  const response = await fetch("/api/analyze", {
    method: "POST",
    headers,
    body: JSON.stringify({ url: rawUrl }),
  });
  const payload = await response.json();
  if (!response.ok) {
    throw new Error(payload.details || payload.error || `La API devolvió ${response.status}.`);
  }
  return payload;
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const rawUrl = urlInput.value.trim();
  if (!rawUrl) { urlInput.focus(); return; }

  analyzeButton.disabled = true;
  const stopLoading = startLoadingCycle(analyzeButton);

  try {
    const payload = await analyzeUrl(rawUrl);
    renderAnalysisResponse(payload);
  } catch (error) {
    renderAnalysisResponse({
      ok: false,
      error: error instanceof Error ? error.message : "Error inesperado",
    });
  } finally {
    stopLoading();
    analyzeButton.disabled    = false;
    analyzeButton.textContent = "Analizar";
  }
});
