/**
 * Resolves referenced items (by name) to existing documents.
 *
 * Search order, per the design:
 *   1. Salvage Union system compendium packs (Item type).
 *   2. World Items (the Items sidebar tab).
 *
 * Compendium Folders inserts placeholder entries named "#[CF_tempEntity]";
 * those are skipped so this stays compatible with that module.
 */

import { SYSTEM_ID } from './suiConfig.js'
import { normalizeName, similarity } from './suiUtils.js'

const FUZZY_THRESHOLD = 0.82

function isCompendiumFolderPlaceholder(name) {
  return /^#\[CF_/.test(String(name ?? ''))
}

/** Item compendium packs belonging to the Salvage Union system. */
function systemItemPacks() {
  return game.packs.filter(
    (p) =>
      p.metadata.type === 'Item' &&
      (p.metadata.packageName === SYSTEM_ID || p.metadata.system === SYSTEM_ID),
  )
}

/**
 * Pick the best candidate for `name` among `candidates`.
 * @param {Array<{name:string}>} candidates
 * @returns {{doc:object, exact:boolean}|null}
 */
function pickBest(name, type, candidates) {
  const target = normalizeName(name)
  let best = null
  let bestScore = -1

  for (const cand of candidates) {
    if (isCompendiumFolderPlaceholder(cand.name)) continue
    if (type && cand.type && cand.type !== type) continue

    const candNorm = normalizeName(cand.name)
    if (candNorm === target) {
      return { doc: cand, exact: true }
    }
    const score = similarity(target, candNorm)
    if (score > bestScore) {
      bestScore = score
      best = cand
    }
  }

  if (best && bestScore >= FUZZY_THRESHOLD) {
    return { doc: best, exact: false }
  }
  return null
}

/**
 * Resolve a referenced item to embeddable item data.
 *
 * @param {string} name      referenced name
 * @param {string} type      expected item type (equipment, system, ...)
 * @returns {Promise<{data:object, source:string, exact:boolean, matchedName:string}|null>}
 */
export async function resolveItem(name, type) {
  if (!name) return null

  // 1) Compendium packs.
  for (const pack of systemItemPacks()) {
    const index = await pack.getIndex({ fields: ['type'] })
    const candidates = index.contents.map((e) => ({
      name: e.name,
      type: e.type,
      _id: e._id,
    }))
    const match = pickBest(name, type, candidates)
    if (match) {
      const doc = await pack.getDocument(match.doc._id)
      const data = doc.toObject()
      foundry.utils.setProperty(data, 'flags.core.sourceId', doc.uuid)
      return {
        data,
        source: `compendium (${pack.metadata.label})`,
        exact: match.exact,
        matchedName: doc.name,
      }
    }
  }

  // 2) World items.
  const worldCandidates = game.items.contents.map((i) => ({
    name: i.name,
    type: i.type,
    doc: i,
  }))
  const worldMatch = pickBest(name, type, worldCandidates)
  if (worldMatch) {
    const doc = worldMatch.doc.doc
    const data = doc.toObject()
    foundry.utils.setProperty(data, 'flags.core.sourceId', doc.uuid)
    return {
      data,
      source: 'world Items',
      exact: worldMatch.exact,
      matchedName: doc.name,
    }
  }

  return null
}
