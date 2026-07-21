/** Builds Foundry Item create-data from a parsed item block. */

import { DEFAULT_IMG, DEFAULT_ACTOR_TYPES } from './suiConfig.js'
import { createLinkedRollTable } from './suiRollTable.js'

/** Base `system` data per item type, mirroring the SU system's template.json. */
function defaultSystem(type) {
  const actorTypes = [...(DEFAULT_ACTOR_TYPES[type] ?? [])]
  switch (type) {
    case 'equipment':
      return {
        ap: '',
        inventorySlots: 1,
        description: '',
        table_id: '',
        traits: [],
        visible: true,
        uses: { value: 0, max: 0 },
        range: '',
        action: '',
        damage: '',
        inventorySlot: true,
        'actor-types': actorTypes,
        techLevel: 'T1',
      }
    case 'ability':
      return {
        ap: '',
        inventorySlots: 0,
        level: 'core',
        range: '',
        action: '',
        description: '',
        table_id: '',
        traits: [],
        visible: true,
        uses: { value: 0, max: 0 },
        'actor-types': actorTypes,
      }
    case 'npc-ability':
      return {
        description: '',
        table_id: '',
        traits: [],
        visible: true,
        uses: { value: 0, max: 0 },
        range: '',
        action: '',
        damage: '',
        status: 0,
        'actor-types': actorTypes,
      }
    case 'chassis':
      return {
        description: '',
        table_id: '',
        techLevel: 'T1',
        ep: 0,
        heat: 10,
        slots: 0,
        cargo: 0,
        salvageValue: 1,
        status: 0,
        visible: true,
        size: 'standard',
        displayName: '',
        sp: 0,
        systemSlots: 0,
        moduleSlots: 0,
        'actor-types': actorTypes,
      }
    case 'system':
    case 'module':
      return {
        techLevel: 'T1',
        ep: '',
        heat: 0,
        slots: 1,
        cargo: 0,
        salvageValue: 1,
        status: 0,
        description: '',
        table_id: '',
        traits: [],
        visible: true,
        uses: { value: 0, max: 0 },
        range: '',
        action: '',
        damage: '',
        'actor-types': actorTypes,
      }
    case 'salvage':
      return {
        description: '',
        salvageValue: 1,
        techLevel: 'T1',
      }
    default:
      return { description: '' }
  }
}

/**
 * Build item create-data (no DB writes).
 * @param {object} parsed    parsed item block
 * @param {string} [tableUuid] UUID of a linked rollable table (system.table_id)
 */
export function buildItemData(parsed, tableUuid = null) {
  const system = defaultSystem(parsed.type)
  Object.assign(system, parsed.fields)
  system.description = parsed.description ?? ''
  if (tableUuid && Object.prototype.hasOwnProperty.call(system, 'table_id')) {
    system.table_id = tableUuid
  }

  return {
    name: parsed.name || `New ${parsed.type}`,
    type: parsed.type,
    img: DEFAULT_IMG[parsed.type],
    system,
  }
}

/**
 * Create a standalone Item (plus its linked rollable table, if any).
 * @returns {Promise<{item:Item, issues:string[]}>}
 */
export async function importItem(parsed, { folderId } = {}) {
  const issues = [...(parsed.issues ?? [])]

  let tableUuid = null
  if (parsed.rollTable) {
    tableUuid = await createLinkedRollTable(parsed, { folderId })
  }

  const data = buildItemData(parsed, tableUuid)
  if (folderId) data.folder = folderId

  const item = await Item.create(data)
  return { item, issues }
}
