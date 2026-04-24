/* ═══════════════════════════ CHART HELPERS ════════════════════════════════
   Requires Chart.js to be loaded before this file.
 ═══════════════════════════════════════════════════════════════════════════ */

let _priceChart = null;

function renderPriceChart(askingPrice, average, lastPrice) {
  const canvas  = document.getElementById("price-chart");
  const noData  = document.getElementById("chart-no-data");

  if (askingPrice == null && average == null) {
    canvas.style.display = "none";
    noData.style.display = "flex";
    return;
  }

  canvas.style.display = "block";
  noData.style.display = "none";

  if (_priceChart) { _priceChart.destroy(); _priceChart = null; }

  const labels = [];
  const values = [];
  const colors = [];

  const aboveMarket = average != null && askingPrice != null && askingPrice > average;

  if (askingPrice != null) {
    labels.push("Tu anuncio");
    values.push(askingPrice);
    colors.push(aboveMarket ? "rgba(217,43,43,.7)" : "rgba(10,10,10,.85)");
  }
  if (average != null) {
    labels.push("Media reservados");
    values.push(average);
    colors.push("rgba(10,10,10,.25)");
  }
  if (lastPrice != null && lastPrice !== average) {
    labels.push("Último reservado");
    values.push(lastPrice);
    colors.push("rgba(10,10,10,.15)");
  }

  const fmt = (v) =>
    v != null
      ? v.toLocaleString("es-ES", { style: "currency", currency: "EUR", maximumFractionDigits: 0 })
      : "--";

  _priceChart = new Chart(canvas, {
    type: "bar",
    data: {
      labels,
      datasets: [{
        data: values,
        backgroundColor: colors,
        borderRadius: 8,
        borderSkipped: false,
      }],
    },
    options: {
      indexAxis: "y",
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            label: (ctx) => "  " + fmt(ctx.parsed.x),
          },
        },
      },
      scales: {
        x: {
          beginAtZero: false,
          grid: { color: "rgba(0,0,0,.04)" },
          ticks: {
            callback: (v) => fmt(v),
            font: { family: "'Inter', sans-serif", size: 10 },
            color: "#ABABAB",
            maxTicksLimit: 5,
          },
          border: { display: false },
        },
        y: {
          grid: { display: false },
          ticks: {
            font: { family: "'Inter', sans-serif", size: 12, weight: "500" },
            color: "#717171",
          },
          border: { display: false },
        },
      },
    },
  });
}

function destroyCharts() {
  if (_priceChart) { _priceChart.destroy(); _priceChart = null; }
}
