/* ════════════════════════════════════════════════════════════════════════
   render.js — maps API response → DOM
 ════════════════════════════════════════════════════════════════════════ */

function renderCompRow(item, badge) {
  const priceText = formatEur(item.price);
  const titleHtml = item.url
    ? `<a href="${item.url}" target="_blank" rel="noopener noreferrer" class="comp-link">${item.title}</a>`
    : `<span class="comp-link-plain">${item.title}</span>`;
  return `<article class="comp-row">${titleHtml}<span>${badge}</span><strong>${priceText}</strong></article>`;
}

function renderSoldComps(comps) {
  if (!comps || !comps.ok || !comps.items || comps.items.length === 0) {
    const reason = comps?.reason || "No se han encontrado comparables reservados.";
    ui.soldComps.innerHTML = `
      <article class="comp-row comp-row--empty">
        <strong>Sin comparables reservados</strong>
        <span>${reason}</span>
      </article>`;
    return;
  }
  ui.soldComps.innerHTML = comps.items.map((i) => renderCompRow(i, "Reservado")).join("");
}

function renderAvailableComps(comps) {
  const items = comps?.available ?? [];
  if (items.length === 0) {
    ui.availableCountPill.textContent = "Sin resultados";
    ui.availableComps.innerHTML = `
      <article class="comp-row comp-row--empty">
        <strong>Sin anuncios disponibles bajo el precio medio</strong>
        <span>No se encontraron anuncios activos por debajo de la media de reservados.</span>
      </article>`;
    return;
  }
  ui.availableCountPill.textContent = `${items.length} anuncio${items.length !== 1 ? "s" : ""}`;
  ui.availableComps.innerHTML = items.map((i) => renderCompRow(i, "Disponible")).join("");
}

function updateScoreRing(score) {
  const empty = "conic-gradient(var(--surface-dim) 360deg, var(--surface-dim) 360deg)";
  if (score == null) {
    ui.scoreRing.style.background =
      `radial-gradient(circle at center, var(--surface) 47%, transparent 48%),${empty}`;
    return;
  }
  const deg = Math.round((score / 100) * 360);
  ui.scoreRing.style.background =
    `radial-gradient(circle at center, var(--surface) 47%, transparent 48%),` +
    `conic-gradient(var(--accent) ${deg}deg, var(--surface-dim) ${deg}deg)`;
}

function renderAnalysisResponse(payload) {
  /* ── Show results (hero stays visible with the form) ────────────── */
  ui.resultsSection.hidden = false;
  requestAnimationFrame(() => {
    ui.resultsSection.scrollIntoView({ behavior: "smooth", block: "start" });
  });

  /* ── Error state ────────────────────────────────────────────────── */
  if (!payload.ok) {
    ui.marketplacePill.textContent = "Error";
    ui.verdictTitle.textContent    = payload.error || "No se ha podido analizar la URL";
    ui.verdictBadge.textContent    = "Error";
    ui.verdictBadge.className      = "badge badge-bad";
    ui.scoreValue.textContent      = "--";
    ui.confidencePill.textContent  = "Sin datos";
    updateScoreRing(null);
    return;
  }

  const listing      = payload.listing;
  const metrics      = payload.metrics;
  const profitability = payload.profitability;
  const seller       = listing.sellerProfile || {};
  const comps        = payload.comps || null;
  const productInfo  = listing.productInfo || null;

  const hasEstimate = profitability?.status === "estimated";
  const profitNum   = profitability?.expectedProfit;

  /* ── Score ring ─────────────────────────────────────────────────── */
  const score = profitability?.score ?? null;
  ui.scoreValue.textContent     = score != null ? String(score) : "--";
  ui.confidencePill.textContent = score != null
    ? (hasEstimate ? "Confianza: estimada" : "Confianza: parcial")
    : "Confianza: sin datos";
  updateScoreRing(score);

  /* ── Summary line ────────────────────────────────────────────────── */
  if (hasEstimate && profitNum != null) {
    ui.summaryLine.textContent = profitNum > 0
      ? `Margen potencial de ${formatEur(profitNum)} sobre precio de mercado (${profitability.roi}% ROI).`
      : `El precio pedido está ${formatEur(Math.abs(profitNum))} por encima de la media del mercado.`;
  } else {
    ui.summaryLine.textContent =
      `Fiabilidad del vendedor: ${seller.reliabilityScore ?? "--"}/100. ` +
      (productInfo ? `Identificado como ${productInfo.product}.` : "Comparables no disponibles aún.");
  }

  /* ── KPI metrics ─────────────────────────────────────────────────── */
  const askVal = metrics.askingPrice?.value;
  ui.visualPrice.textContent   = askVal != null ? formatEur(askVal) : "--";
  ui.profitValue.textContent   = profitNum != null ? formatEur(profitNum) : "--";
  ui.profitNote.textContent    = profitability.verdict;
  ui.roiValue.textContent      = profitability.roi != null ? `${profitability.roi}%` : "--";

  const avgVal  = metrics.soldAverage?.value;
  const lastVal = metrics.lastSoldPrice?.value;
  ui.avgSoldValue.textContent  = avgVal  != null ? formatEur(avgVal)  : "--";
  ui.lastSoldValue.textContent = lastVal != null ? formatEur(lastVal) : "--";
  ui.avgSoldNote.textContent   = metrics.soldAverage?.message    || "--";
  ui.lastSoldNote.textContent  = metrics.lastSoldPrice?.message  || "--";

  const shipVal = metrics.shippingCost?.value;
  ui.shippingValue.textContent = shipVal != null
    ? formatEur(shipVal)
    : (metrics.shippingCost?.message || "--");

  /* ── Comparables stat strip ─────────────────────────────────────── */
  ui.soldAverageStat.textContent = comps?.average  != null ? formatEur(comps.average)   : "--";
  ui.soldLastStat.textContent    = comps?.lastPrice != null ? formatEur(comps.lastPrice) : "--";
  ui.soldSampleStat.textContent  = comps?.count > 0         ? `${comps.count}`           : "--";

  /* ── Price chart ─────────────────────────────────────────────────── */
  renderPriceChart(askVal, avgVal, lastVal);

  /* ── Seller card ─────────────────────────────────────────────────── */
  ui.listingTitle.textContent  = listing.titleCandidate || "--";
  ui.profileScore.textContent  = seller.reliabilityScore != null ? `${seller.reliabilityScore}/100` : "--";
  ui.profileCaption.textContent =
    [seller.name, seller.city].filter(Boolean).join(" · ") ||
    metrics.sellerTrust?.message || "";

  renderDefinitionList(ui.sellerBreakdown, [
    ["Nombre",      sellerValue(seller.name)],
    ["Ciudad",      sellerValue(seller.city)],
    ["Rating",      sellerValue(seller.rating)],
    ["Reseñas",     sellerValue(seller.reviewCount)],
    ["Ventas",      sellerValue(seller.salesCount)],
    ["Fiabilidad",  seller.reliabilityScore != null ? `${seller.reliabilityScore}/100` : "No disponible"],
  ]);

  /* ── Quality card ────────────────────────────────────────────────── */
  const lstScore = metrics.listingTrust?.value;
  const selScore = seller.reliabilityScore;
  ui.listingScore.textContent   = lstScore != null ? `${lstScore}/100` : "--";
  ui.listingCaption.textContent = metrics.listingTrust?.message || "--";
  ui.marketScore.textContent    = selScore != null ? `${selScore}/100` : "--";
  ui.barListingVal.textContent  = lstScore != null ? `${lstScore}/100` : "--";

  if (ui.barSeller)  ui.barSeller.style.width  = selScore != null ? `${selScore}%`  : "0%";
  if (ui.barListing) ui.barListing.style.width = lstScore != null ? `${lstScore}%`  : "0%";

  renderPills(ui.reasonsList, payload.notes);
  renderPills(ui.flagsList,   profitability.blockers);

  /* ── Technical details ───────────────────────────────────────────── */
  ui.categoryTag.textContent = listing.categoryCandidate;
  renderDefinitionList(ui.listingBreakdown, [
    ["Marketplace",     listing.marketplace],
    ["Categoría",       listing.categoryCandidate],
    ["Producto (IA)",   productInfo ? `${productInfo.product}${productInfo.model ? " · " + productInfo.model : ""}` : "No identificado"],
    ["Modelo detectado", productInfo?.model || "No detectado"],
    ["Fuente del modelo", (() => {
      const src = productInfo?.modelSource;
      const labels = { model_number: "Nº de modelo", storage: "Capacidad", edition: "Edición", design: "Diseño físico", title_only: "Título", unknown: "Desconocida" };
      return src ? (labels[src] || src) : "n/a";
    })()],
    ["Confianza IA",    productInfo?.confidence || "n/a"],
    ["Adapter",         listing.extractionPlan?.parser || "--"],
    ["Estado adapter",  listing.adapterStatus],
    ["Precio anuncio",  askVal != null ? formatEur(askVal) : metrics.askingPrice?.message || "--"],
  ]);
  renderDefinitionList(ui.economicsBreakdown, [
    ["Media mercado",   avgVal  != null ? formatEur(avgVal)  : metrics.soldAverage?.message   || "--"],
    ["Último reservado",lastVal != null ? formatEur(lastVal) : metrics.lastSoldPrice?.message || "--"],
    ["Coste de envío",  shipVal != null ? formatEur(shipVal) : metrics.shippingCost?.message  || "--"],
    ["Confianza vendedor", metrics.sellerTrust?.message  || "--"],
    ["Calidad anuncio", metrics.listingTrust?.message    || "--"],
  ]);

  /* ── Comp lists ──────────────────────────────────────────────────── */
  renderSoldComps(comps);
  renderAvailableComps(comps);

  /* ── Favorite button ─────────────────────────────────────────────── */
  renderFavoriteButton(payload.analysisId, payload.favorited);
}

function renderFavoriteButton(analysisId, favorited) {
  let btn = document.getElementById("fav-btn");
  if (!analysisId) { if (btn) btn.remove(); return; }

  if (!btn) {
    btn = document.createElement("button");
    btn.id = "fav-btn";
    btn.className = "fav-btn";
    const anchor = document.getElementById("summary-line");
    if (anchor?.parentNode) anchor.parentNode.insertBefore(btn, anchor.nextSibling);
  }

  const setFaved = (isFaved) => {
    btn.textContent = isFaved ? "✓ En favoritos" : "Guardar en favoritos";
    btn.classList.toggle("fav-btn--saved", isFaved);
    btn.dataset.saved = isFaved ? "1" : "0";
  };

  setFaved(!!favorited);

  btn.onclick = async () => {
    const token = localStorage.getItem("banalyzer_token");
    if (!token) { alert("Inicia sesión para guardar favoritos."); return; }
    const isSaved = btn.dataset.saved === "1";
    if (isSaved) return;
    try {
      const res = await fetch("/api/favorites", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Authorization": `Bearer ${token}` },
        body: JSON.stringify({ analysisId }),
      }).then(r => r.json());
      if (res.ok) setFaved(true);
    } catch {}
  };
}
