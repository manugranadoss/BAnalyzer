function decodeHtml(value) {
  return value
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">");
}

function cleanText(value) {
  return decodeHtml(value.replace(/<[^>]*>/g, " "))
    .replace(/\s+/g, " ")
    .trim();
}

function extractFirst(html, pattern) {
  const match = html.match(pattern);
  return match ? cleanText(match[1]) : null;
}

function extractJsonLdBlocks(html) {
  return [...html.matchAll(/<script[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi)]
    .map((match) => match[1].trim())
    .filter(Boolean)
    .map((raw) => {
      try {
        return JSON.parse(raw);
      } catch {
        return null;
      }
    })
    .filter(Boolean);
}

function extractNextData(html) {
  const match = html.match(/<script id="__NEXT_DATA__" type="application\/json">([\s\S]*?)<\/script>/i);
  if (!match) {
    return null;
  }

  try {
    return JSON.parse(match[1]);
  } catch {
    return null;
  }
}

function findProductNode(jsonLdBlocks) {
  for (const block of jsonLdBlocks) {
    if (Array.isArray(block)) {
      const found = block.find((item) => item && item["@type"] === "Product");
      if (found) {
        return found;
      }
    }

    if (block["@type"] === "Product") {
      return block;
    }

    if (Array.isArray(block["@graph"])) {
      const found = block["@graph"].find((item) => item && item["@type"] === "Product");
      if (found) {
        return found;
      }
    }
  }

  return null;
}

function parseNumber(raw) {
  if (raw === null || raw === undefined || raw === "") {
    return null;
  }

  // Already a JS number (e.g. from JSON-LD / __NEXT_DATA__)
  if (typeof raw === "number") {
    return Number.isFinite(raw) ? raw : null;
  }

  // Strip everything except digits, comma, dot and minus
  const str = String(raw).replace(/[^\d,.-]/g, "");

  const lastDot = str.lastIndexOf(".");
  const lastComma = str.lastIndexOf(",");

  let normalized;
  if (lastComma > lastDot) {
    // European decimal comma: "379,99"  or  "1.379,99"
    normalized = str.replace(/\./g, "").replace(",", ".");
  } else if (lastDot > lastComma) {
    // Standard decimal dot: "379.99"  or  "1,379.99"
    normalized = str.replace(/,/g, "");
  } else {
    // No separator or ambiguous — treat as integer string
    normalized = str;
  }

  const parsed = Number.parseFloat(normalized);
  return Number.isFinite(parsed) ? parsed : null;
}

module.exports = {
  cleanText,
  extractFirst,
  extractJsonLdBlocks,
  extractNextData,
  findProductNode,
  parseNumber,
};
