/* ════════════ DOM ELEMENT REGISTRY ════════════════════════════════════════ */
const ui = {
  /* Header / form */
  analyzeButton:      document.getElementById("analyze-button"),
  listingUrl:         document.getElementById("listing-url"),

  /* Sections */
  heroSection:        document.getElementById("hero-section"),
  resultsSection:     document.getElementById("results-section"),

  /* Summary bar */
  marketplacePill:    document.getElementById("marketplace-pill"),
  verdictTitle:       document.getElementById("verdict-title"),
  verdictBadge:       document.getElementById("verdict-badge"),
  productPill:        document.getElementById("product-pill"),

  /* Score card */
  scoreRing:          document.getElementById("score-ring"),
  scoreValue:         document.getElementById("score-value"),
  confidencePill:     document.getElementById("confidence-pill"),
  summaryLine:        document.getElementById("summary-line"),

  /* KPI metrics */
  visualPrice:        document.getElementById("visual-price"),
  profitValue:        document.getElementById("profit-value"),
  profitNote:         document.getElementById("profit-note"),
  roiValue:           document.getElementById("roi-value"),
  avgSoldValue:       document.getElementById("avg-sold-value"),
  avgSoldNote:        document.getElementById("avg-sold-note"),
  lastSoldValue:      document.getElementById("last-sold-value"),
  lastSoldNote:       document.getElementById("last-sold-note"),
  shippingValue:      document.getElementById("shipping-value"),

  /* Comparables stat strip */
  soldAverageStat:    document.getElementById("sold-average-stat"),
  soldLastStat:       document.getElementById("sold-last-stat"),
  soldSampleStat:     document.getElementById("sold-sample-stat"),

  /* Comp lists */
  soldComps:          document.getElementById("sold-comps"),
  availableComps:     document.getElementById("available-comps"),
  availableCountPill: document.getElementById("available-count-pill"),

  /* Seller card */
  listingTitle:       document.getElementById("listing-title"),
  profileScore:       document.getElementById("profile-score"),
  profileCaption:     document.getElementById("profile-caption"),
  sellerBreakdown:    document.getElementById("seller-breakdown"),

  /* Quality card */
  listingScore:       document.getElementById("listing-score"),
  listingCaption:     document.getElementById("listing-caption"),
  barSeller:          document.getElementById("bar-seller"),
  barListing:         document.getElementById("bar-listing"),
  barListingVal:      document.getElementById("bar-listing-val"),
  marketScore:        document.getElementById("market-score"),

  /* Pills lists */
  reasonsList:        document.getElementById("reasons-list"),
  flagsList:          document.getElementById("flags-list"),

  /* Product identification */
  productIdSection:   document.getElementById("product-id-section"),
  productIdName:      document.getElementById("product-id-name"),
  productIdConfidence:document.getElementById("product-id-confidence"),
  productIdVision:    document.getElementById("product-id-vision"),
  productIdCache:     document.getElementById("product-id-cache"),

  /* Technical details */
  categoryTag:        document.getElementById("category-tag"),
  listingBreakdown:   document.getElementById("listing-breakdown"),
  economicsBreakdown: document.getElementById("economics-breakdown"),

  /* Compat stubs (elements hidden in HTML, used by render.js) */
  visualName:         document.getElementById("visual-name"),
  marketCaption:      document.getElementById("market-caption"),
  repairTitle:        document.getElementById("repair-title"),
  repairSummary:      document.getElementById("repair-summary"),
  asIsProfit:         document.getElementById("as-is-profit"),
  fixedProfit:        document.getElementById("fixed-profit"),
};

/* ════════════ LIST RENDER HELPERS ══════════════════════════════════════════ */
function renderDefinitionList(target, rows) {
  if (!target) return;
  target.innerHTML = "";
  rows.forEach(([label, value]) => {
    const dt = document.createElement("dt");
    dt.textContent = label;
    const dd = document.createElement("dd");
    dd.textContent = value;
    target.append(dt, dd);
  });
}

function renderPills(target, items) {
  if (!target) return;
  target.innerHTML = "";
  (items || []).forEach((item) => {
    const li = document.createElement("li");
    li.textContent = item;
    target.appendChild(li);
  });
}
