const { newPage } = require("./browser-pool");
const { extractApiSearchItems } = require("./wallapop-search/parse");
const { extractNextData } = require("./parse");
const { extractSearchItems } = require("./wallapop-search/parse");

const SEARCH_TIMEOUT_MS = 18_000;

// Matches any Wallapop API endpoint that might contain search results
function isSearchResponse(url) {
  if (!url.includes("wallapop.com")) return false;
  return (
    url.includes("search") ||
    url.includes("/items") ||
    url.includes("general-search") ||
    url.includes("section") ||
    url.includes("component")
  );
}

async function headlessSearchWallapop(keywords) {
  const page = await newPage();

  try {
    let resolved = false;
    const collectedItems = [];

    const itemsPromise = new Promise((resolve) => {
      const timer = setTimeout(() => {
        if (!resolved) {
          resolved = true;
          resolve(collectedItems);
        }
      }, SEARCH_TIMEOUT_MS);

      page.on("response", async (response) => {
        const url = response.url();
        if (!isSearchResponse(url)) return;
        if (!response.headers()["content-type"]?.includes("json")) return;
        try {
          const json = await response.json();
          const items = extractApiSearchItems(json);
          if (items.length > 0) {
            collectedItems.push(...items);
            // Resolve early once we have a good batch
            if (!resolved && collectedItems.length >= 10) {
              clearTimeout(timer);
              resolved = true;
              resolve(collectedItems);
            }
          }
        } catch {
          // ignore parse errors
        }
      });
    });

    const searchUrl =
      `https://es.wallapop.com/app/search?keywords=${encodeURIComponent(keywords)}` +
      `&filters_source=default_filters&order_by=most_relevance`;

    await page.goto(searchUrl, { waitUntil: "networkidle2", timeout: SEARCH_TIMEOUT_MS }).catch(() => {});

    // If we still don't have items from API interception, try __NEXT_DATA__ from DOM
    if (!resolved || collectedItems.length === 0) {
      try {
        const html = await page.content();
        const nextData = extractNextData(html);
        const domItems = extractSearchItems(nextData);
        if (domItems.length > 0) {
          collectedItems.push(...domItems);
        }
      } catch {
        // ignore
      }
    }

    const result = await itemsPromise;
    return result.length > 0 ? result : collectedItems;
  } catch (err) {
    throw new Error(`Headless search failed: ${err.message}`);
  } finally {
    await page.close().catch(() => {});
  }
}

module.exports = { headlessSearchWallapop };
