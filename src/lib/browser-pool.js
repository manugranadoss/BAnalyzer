const puppeteer = require("puppeteer");

const ARGS = [
  "--no-sandbox", "--disable-setuid-sandbox",
  "--disable-dev-shm-usage", "--disable-gpu",
  "--disable-blink-features=AutomationControlled",
  "--window-size=1280,800",
];

let _browser = null;
let _launching = null;

async function getBrowser() {
  if (_browser?.isConnected()) return _browser;

  // Deduplicate concurrent launch calls
  if (_launching) return _launching;

  _launching = puppeteer
    .launch({ headless: true, args: ARGS })
    .then((b) => {
      _browser = b;
      _launching = null;
      b.on("disconnected", () => {
        _browser = null;
        _launching = null;
      });
      return b;
    })
    .catch((err) => {
      _launching = null;
      throw err;
    });

  return _launching;
}

async function newPage() {
  const browser = await getBrowser();
  const page = await browser.newPage();
  await page.setUserAgent(
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36"
  );
  await page.evaluateOnNewDocument(() => {
    Object.defineProperty(navigator, "webdriver", { get: () => false });
  });
  await page.setViewport({ width: 1280, height: 800 });
  return page;
}

module.exports = { getBrowser, newPage };
