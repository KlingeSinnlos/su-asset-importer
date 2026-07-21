/** Builds and creates d20 rollable tables linked to imported items. */

import { DEFAULT_IMG } from './suiConfig.js'

/** The numeric constant for a text table result, with a v11-safe fallback. */
function textResultType() {
  return globalThis.CONST?.TABLE_RESULT_TYPES?.TEXT ?? 0
}

/**
 * Build a RollTable creation payload from a parsed rollable-table spec.
 * The table shares the item's name and description, always rolls 1d20, and
 * draws with replacement while displaying the roll formula in chat.
 *
 * @param {object} opts
 * @param {string} opts.name         item name (shared with the table)
 * @param {string} opts.description  item description HTML (shared with table)
 * @param {object} opts.spec         { results: [{low, high, text}] }
 * @param {string} [opts.img]        icon for the table
 */
export function buildRollTableData({ name, description, spec, img }) {
  const results = spec.results.map((r) => ({
    type: textResultType(),
    text: r.text,
    range: [r.low, r.high],
    weight: 1,
    drawn: false,
  }))

  return {
    name,
    description: description ?? '',
    formula: '1d20',
    replacement: true,
    displayRoll: true,
    img: img ?? 'icons/svg/d20-grey.svg',
    results,
  }
}

/**
 * Create a world RollTable for a parsed item and return its UUID (suitable for
 * the item's `system.table_id`, which the system resolves via `fromUuid`).
 *
 * @returns {Promise<string|null>} the table UUID, or null if nothing to create
 */
export async function createLinkedRollTable(parsedItem, { folderId } = {}) {
  if (!parsedItem?.rollTable) return null

  const data = buildRollTableData({
    name: parsedItem.name,
    description: parsedItem.description,
    spec: parsedItem.rollTable,
    img: DEFAULT_IMG[parsedItem.type],
  })
  if (folderId) data.folder = folderId

  const table = await RollTable.create(data)
  return table?.uuid ?? null
}
