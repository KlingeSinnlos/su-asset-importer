/** Shared helpers: text normalization, fuzzy matching, and value coercion. */

/** Trim, collapse whitespace, lowercase, and strip punctuation for matching. */
export function normalizeName(str) {
  return String(str ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

/** Classic Levenshtein edit distance between two strings. */
export function levenshtein(a, b) {
  a = String(a ?? '')
  b = String(b ?? '')
  if (a === b) return 0
  if (!a.length) return b.length
  if (!b.length) return a.length

  let prev = new Array(b.length + 1)
  for (let j = 0; j <= b.length; j++) prev[j] = j

  for (let i = 1; i <= a.length; i++) {
    const curr = [i]
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost)
    }
    prev = curr
  }
  return prev[b.length]
}

/**
 * Similarity ratio in [0, 1] based on edit distance over the longer string.
 */
export function similarity(a, b) {
  const na = normalizeName(a)
  const nb = normalizeName(b)
  if (!na.length && !nb.length) return 1
  const dist = levenshtein(na, nb)
  const maxLen = Math.max(na.length, nb.length)
  return maxLen === 0 ? 1 : 1 - dist / maxLen
}

/** Parse an integer from a token, returning `fallback` when it isn't numeric. */
export function toInt(value, fallback = 0) {
  const n = parseInt(String(value ?? '').trim(), 10)
  return Number.isFinite(n) ? n : fallback
}

/**
 * Convert pasted plain-text (possibly multi-line) into simple HTML paragraphs.
 * Each non-empty line becomes its own <p>. Empty input yields an empty string.
 */
export function textToHtml(text) {
  const trimmed = String(text ?? '').trim()
  if (!trimmed) return ''
  return trimmed
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0)
    .map((line) => `<p>${escapeHtml(line)}</p>`)
    .join('\n')
}

/** Minimal HTML escaping for text pulled from the paste box. */
export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
}

/** Split a comma-separated traits string into a clean array. */
export function parseTraits(value) {
  return String(value ?? '')
    .split(',')
    .map((t) => t.trim())
    .filter((t) => t.length > 0)
}

/**
 * Parse a "value max" uses string (e.g. "0 0", "5 5") into {value, max}.
 * Falls back to zeros when tokens are missing or non-numeric.
 */
export function parseUses(value) {
  const parts = String(value ?? '').trim().split(/\s+/)
  return {
    value: toInt(parts[0], 0),
    max: toInt(parts[1], 0),
  }
}
