/* ─────────────────────────────────────────────────────────────────────────
   FASE 3 — Verificación visual con Claude Vision
   Compara el nombre de producto obtenido en las fases 1-2 con lo que
   aparece realmente en las fotos del anuncio.
   ───────────────────────────────────────────────────────────────────────── */

const Anthropic = require("@anthropic-ai/sdk");

let _client = null;
function getClient() {
  if (!process.env.ANTHROPIC_API_KEY) return null;
  if (!_client) _client = new Anthropic();
  return _client;
}

const PROMPT = (candidateName) =>
  `You are a product model identifier for a Spanish resale marketplace tool.

The listing title suggests the product is: "${candidateName}"

Your PRIMARY goal is to extract the most specific model identifier possible from the image(s).
Look for ANY of the following, in order of precision:

1. Model number printed/engraved on the device or box (e.g. CFI-2016A, SM-S928B, A3293, NX-S, MTM-L96)
2. Storage/RAM capacity shown on device, box label, or boot screen (e.g. 256GB, 512GB, 16GB RAM)
3. Hardware revision visible from physical design:
   - Console: chassis shape, disc drive presence/absence, port layout, size vs known reference
   - Phone: camera module count and arrangement, notch/punch-hole/Dynamic Island shape
   - Laptop: keyboard layout, port count, screen bezels
4. Edition or color variant on packaging (e.g. Midnight, Starlight, Volcanic Red, Limited Edition)

Critical model-separation rules:
- PS5 Slim ≠ PS5 Standard (chassis size and shape differ)
- PS5 Disc ≠ PS5 Digital (disc drive slot visible or absent)
- iPhone 15 Pro ≠ iPhone 15 (triple vs dual camera, titanium frame)
- Galaxy S24 Ultra ≠ S24+ (S-Pen slot, size)

If no images provided or product not clearly visible, set "visuallyVerified": false and use title info only.

Reply with ONLY valid JSON, no markdown:
{
  "product": "official product name including variant (e.g. PlayStation 5 Slim, iPhone 15 Pro)",
  "model": "most specific identifier found in photos — model number > storage > edition > null",
  "modelSource": "model_number | storage | edition | design | title_only | unknown",
  "category": "product category in Spanish (Consola, Smartphone, Portátil, Zapatillas…)",
  "searchQuery": "2-4 word query uniquely identifying this variant, lowercase, no punctuation",
  "confidence": "high | medium | low",
  "visuallyVerified": true | false,
  "titleMatchesPhoto": true | false,
  "notes": "what you saw in the image that determined the model, or why it was uncertain"
}`;

/**
 * Phase 3: verifies the candidate product name against listing photos.
 * Returns enriched product info or falls back to text-only result.
 */
async function verifyWithVision(candidateName, imageUrls = []) {
  const client = getClient();
  if (!client) {
    return {
      product: candidateName,
      model: null,
      modelSource: "unknown",
      category: null,
      searchQuery: candidateName.toLowerCase(),
      confidence: "low",
      visuallyVerified: false,
      titleMatchesPhoto: null,
      notes: "API no disponible",
    };
  }

  const imageBlocks = imageUrls
    .slice(0, 3)
    .map((url) => ({ type: "image", source: { type: "url", url } }));

  try {
    const response = await client.messages.create({
      model: "claude-haiku-4-5-20251001",
      max_tokens: 300,
      messages: [
        {
          role: "user",
          content: [
            ...imageBlocks,
            { type: "text", text: PROMPT(candidateName) },
          ],
        },
      ],
    });

    const raw = response.content[0]?.text?.trim() ?? "";
    const match = raw.match(/\{[\s\S]+\}/);
    if (!match) {
      return {
        product: candidateName,
        model: null,
        modelSource: "unknown",
        category: null,
        searchQuery: candidateName.toLowerCase(),
        confidence: "low",
        visuallyVerified: false,
        titleMatchesPhoto: null,
        notes: "Respuesta no parseable",
      };
    }

    return JSON.parse(match[0]);
  } catch {
    return {
      product: candidateName,
      model: null,
      modelSource: "unknown",
      category: null,
      searchQuery: candidateName.toLowerCase(),
      confidence: "low",
      visuallyVerified: false,
      titleMatchesPhoto: null,
      notes: "Error en verificación visual",
    };
  }
}

module.exports = { verifyWithVision };
