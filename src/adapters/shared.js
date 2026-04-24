function metric(status, message, value, source) {
  return {
    status,
    message,
    value: value ?? null,
    source: source ?? null,
  };
}

function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max);
}

module.exports = { metric, clamp };
