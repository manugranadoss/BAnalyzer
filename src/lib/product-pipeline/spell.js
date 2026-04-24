/* ─────────────────────────────────────────────────────────────────────────
   FASE 2 — Corrección ortográfica y normalización del nombre del producto
   Usa Claude Haiku para corregir errores tipográficos manteniendo intacto
   el nombre comercial del producto.
   ───────────────────────────────────────────────────────────────────────── */

const Anthropic = require("@anthropic-ai/sdk");

let _client = null;
function getClient() {
  if (!process.env.ANTHROPIC_API_KEY) return null;
  if (!_client) _client = new Anthropic();
  return _client;
}

const PROMPT = (title) =>
  `You are a product name corrector for a Spanish second-hand marketplace tool.

Fix ONLY spelling mistakes in the product title below. Rules:
- Correct typos and phonetic misspellings (e.g. "playstation" → "PlayStation", "iphon" → "iPhone")
- Expand common abbreviations to their official brand name (e.g. "ps5" → "PS5", "ns" → "Nintendo Switch")
- Preserve the model variant exactly (Slim, Pro, Digital, Ultra, Mini, Plus, v2, etc.)
- Do NOT add, remove, or reorder words
- Return ONLY the corrected title — no explanation, no quotes

Title: ${title}`;

/**
 * Phase 2: fixes spelling mistakes in the cleaned title.
 * Returns the corrected title or the original if the API is unavailable.
 */
async function fixSpelling(cleanedTitle) {
  const client = getClient();
  if (!client || !cleanedTitle) return { corrected: cleanedTitle, changed: false };

  try {
    const response = await client.messages.create({
      model: "claude-haiku-4-5-20251001",
      max_tokens: 80,
      messages: [{ role: "user", content: PROMPT(cleanedTitle) }],
    });

    const corrected = response.content[0]?.text?.trim() || cleanedTitle;
    return { corrected, changed: corrected !== cleanedTitle };
  } catch {
    return { corrected: cleanedTitle, changed: false };
  }
}

module.exports = { fixSpelling };
