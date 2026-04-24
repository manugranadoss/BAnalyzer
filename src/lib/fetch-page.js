const { execFile } = require("node:child_process");
const { promisify } = require("node:util");
const { newPage } = require("./browser-pool");

const execFileAsync = promisify(execFile);

function looksLikeBotChallenge(html) {
  if (html.length < 8_000) return true;
  if (html.includes("cf-browser-verification")) return true;
  if (html.includes("challenge-running")) return true;
  if (html.includes("Just a moment") && html.includes("DDoS")) return true;
  // Wallapop and some other SPAs omit JSON-LD; don't penalise them
  const hasUsefulContent = html.includes("__NEXT_DATA__") || html.includes("application/ld+json") || html.includes("application/json");
  if (!hasUsefulContent) return true;
  return false;
}

async function fetchWithPuppeteer(url) {
  const page = await newPage();
  try {
    await page.goto(url, { waitUntil: "domcontentloaded", timeout: 20_000 });
    await page.waitForFunction(
      () => document.querySelector('script[type="application/ld+json"]') !== null ||
            document.getElementById("__NEXT_DATA__") !== null,
      { timeout: 6_000 }
    ).catch(() => {});
    const html = await page.content();
    return { url, status: 200, html };
  } finally {
    await page.close().catch(() => {});
  }
}

async function fetchWithNode(url) {
  const response = await fetch(url, {
    headers: {
      "user-agent":
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
      "accept-language": "es-ES,es;q=0.9,en;q=0.8",
      accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
      pragma: "no-cache",
      "cache-control": "no-cache",
    },
  });

  if (!response.ok) {
    throw new Error(`Remote fetch failed with status ${response.status}`);
  }

  return {
    url: response.url,
    status: response.status,
    html: await response.text(),
  };
}

async function fetchWithCurl(url) {
  const { stdout } = await execFileAsync("curl", [
    "-L",
    "--compressed",
    "-A",
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
    "-H",
    "Accept-Language: es-ES,es;q=0.9,en;q=0.8",
    url,
  ], {
    maxBuffer: 8 * 1024 * 1024,
  });

  return {
    url,
    status: 200,
    html: stdout,
  };
}

async function fetchPage(url) {
  // Try fast path first; fall back to Puppeteer if blocked by anti-bot
  try {
    const result = await fetchWithNode(url);
    if (!looksLikeBotChallenge(result.html)) return result;
  } catch { /* fall through */ }

  try {
    const result = await fetchWithCurl(url);
    if (!looksLikeBotChallenge(result.html)) return result;
  } catch { /* fall through */ }

  return fetchWithPuppeteer(url);
}

module.exports = { fetchPage };
