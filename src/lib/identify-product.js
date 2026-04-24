const { runProductPipeline } = require("./product-pipeline");

/**
 * Identifies a product using the 5-phase pipeline.
 * Drop-in replacement for the previous single-prompt approach.
 */
async function identifyProduct(title, imageUrls = []) {
  try {
    return await runProductPipeline(title, imageUrls);
  } catch {
    return null;
  }
}

module.exports = { identifyProduct };
