/** Builds Foundry Actor create-data (with embedded items) from a parsed actor. */

import { DEFAULT_IMG } from './suiConfig.js'
import { buildItemData } from './suiItem.js'
import { createLinkedRollTable } from './suiRollTable.js'
import { resolveItem } from './suiLookup.js'

/** Base `system` data per actor type, mirroring the SU system's template.json. */
function defaultSystem(type) {
  switch (type) {
    case 'mech':
      return {
        sp: { value: 10, max: 10 },
        description: '',
        quirk: '',
        appearance: '',
        'energy-points': { value: 10, max: 10 },
        heat: { value: 0, max: 10 },
        'system-slots': 0,
        'module-slots': 0,
      }
    case 'npc':
      return {
        hp: { value: 10, max: 10 },
        description: '',
        traits: [],
        healthType: 'hp',
      }
    case 'bio-titan':
      return {
        sp: { value: 10, max: 10 },
        description: '',
      }
    case 'vehicle':
      return {
        sp: { value: 10, max: 10 },
        description: '',
        techLevel: 1,
        salvageValue: 1,
        traits: [],
      }
    default:
      return { description: '' }
  }
}

/** Convert a "T#" tech string to the integer the vehicle actor stores. */
function techStringToInt(value) {
  const m = String(value ?? '').match(/(\d+)/)
  return m ? parseInt(m[1], 10) : 1
}

/**
 * Resolve one section entry to embeddable item data.
 * @returns {Promise<{data:object|null, issue:string|null}>}
 */
async function resolveEntry(itemType, entry) {
  if (entry.isReference) {
    const match = await resolveItem(entry.name, itemType)
    if (!match) {
      return {
        data: null,
        issue: `Could not find a ${itemType} named "${entry.name}" in the compendiums or world Items. It was skipped.`,
      }
    }
    const data = match.data
    delete data._id
    delete data.folder
    delete data.sort
    let issue = null
    if (!match.exact) {
      issue = `"${entry.name}" was matched to "${match.matchedName}" from ${match.source} (not an exact match). Please verify.`
    }
    return { data, issue }
  }

  // Inline custom item: create its table (if any), then build data.
  let tableUuid = null
  if (entry.parsed?.rollTable) {
    tableUuid = await createLinkedRollTable(entry.parsed)
  }
  const data = buildItemData(entry.parsed, tableUuid)
  const issue = (entry.parsed.issues ?? []).length
    ? `Custom ${itemType} "${data.name}": ${entry.parsed.issues.join(' ')}`
    : null
  return { data, issue }
}

/**
 * Create an Actor (with embedded items and their rollable tables).
 * @returns {Promise<{actor:Actor, issues:string[]}>}
 */
export async function importActor(parsed, { folderId } = {}) {
  const issues = [...(parsed.issues ?? [])]
  const system = defaultSystem(parsed.type)

  // Scalar/description fields from the header.
  const fields = { ...parsed.fields }
  const healthAmount = fields.healthAmount
  delete fields.healthAmount

  Object.assign(system, fields)
  system.description = parsed.description ?? ''

  // NPC health lands in the hp track regardless of the (re)label in healthType.
  if (parsed.type === 'npc' && healthAmount != null) {
    system.hp = { value: healthAmount, max: healthAmount }
  }
  // bio-titan / vehicle structure points.
  if ((parsed.type === 'bio-titan' || parsed.type === 'vehicle') && fields.sp != null) {
    system.sp = { value: fields.sp, max: fields.sp }
  }
  if (parsed.type === 'vehicle' && fields.techLevel != null) {
    system.techLevel = techStringToInt(fields.techLevel)
  }

  // Resolve and collect embedded items.
  const items = []
  let chassisData = null
  for (const section of parsed.sections ?? []) {
    for (const entry of section.entries) {
      const { data, issue } = await resolveEntry(section.itemType, entry)
      if (issue) issues.push(issue)
      if (data) {
        items.push(data)
        if (section.itemType === 'chassis') chassisData = data
      }
    }
  }

  // Mechs seed current SP/EP/Heat from the embedded chassis (maxes are derived
  // by the system from the chassis at prepare time).
  if (parsed.type === 'mech' && chassisData) {
    const cs = chassisData.system ?? {}
    system.sp = { value: Number(cs.sp) || 0, max: Number(cs.sp) || 0 }
    system['energy-points'] = {
      value: Number(cs.ep) || 0,
      max: Number(cs.ep) || 0,
    }
    system.heat = { value: 0, max: Number(cs.heat) || 0 }
  }

  const data = {
    name: parsed.name || `New ${parsed.type}`,
    type: parsed.type,
    img: DEFAULT_IMG[parsed.type],
    system,
    items,
  }
  if (folderId) data.folder = folderId

  const actor = await Actor.create(data)
  return { actor, issues }
}
