/**
 * Text parser for Salvage Union stat blocks.
 *
 * Turns pasted text + a target type into a normalized intermediate object:
 *   Item  -> { kind:'item', type, name, fields, description, rollTable, issues }
 *   Actor -> { kind:'actor', type, name, fields, description, sections, issues }
 *
 * The builders in suiItem.js / suiActor.js consume this shape.
 */

import * as C from './suiConfig.js'
import { toInt, parseTraits, parseUses, textToHtml } from './suiUtils.js'

function mapValue(map, raw, fallback) {
  const key = String(raw ?? '').trim().toLowerCase()
  return Object.prototype.hasOwnProperty.call(map, key) ? map[key] : fallback
}

/*
 * Key tables: first token of a line (lowercased) -> setter(fields, restOfLine).
 * Only the keys valid for a given type are recognized during the header phase.
 */

const KEY_SETTERS = {
  techLevel: (f, v) => (f.techLevel = mapValue(C.TECH_MAP, v, 'T1')),
  apCost: (f, v) => (f.ap = String(toInt(v, 0))),
  epCostString: (f, v) => (f.ep = String(toInt(v, 0))),
  epNumber: (f, v) => (f.ep = toInt(v, 0)),
  action: (f, v) => (f.action = mapValue(C.ACTION_MAP, v, '')),
  range: (f, v) => (f.range = mapValue(C.RANGE_MAP, v, '')),
  damage: (f, v) => (f.damage = String(v ?? '').trim()),
  uses: (f, v) => (f.uses = parseUses(v)),
  inventorySlots: (f, v) => (f.inventorySlots = toInt(v, 0)),
  traits: (f, v) => (f.traits = parseTraits(v)),
  level: (f, v) => (f.level = mapValue(C.ABILITY_LEVEL_MAP, v, 'core')),
  sp: (f, v) => (f.sp = toInt(v, 0)),
  heatCap: (f, v) => (f.heat = toInt(v, 0)),
  systemSlots: (f, v) => (f.systemSlots = toInt(v, 0)),
  moduleSlots: (f, v) => (f.moduleSlots = toInt(v, 0)),
  cargo: (f, v) => (f.cargo = toInt(v, 0)),
  salvageValue: (f, v) => (f.salvageValue = toInt(v, 1)),
  slots: (f, v) => (f.slots = toInt(v, 1)),
  healthType: (f, v) => (f.healthType = mapValue(C.HEALTH_TYPE_MAP, v, 'hp')),
  healthAmount: (f, v) => (f.healthAmount = toInt(v, 10)),
}

/** Maps input key tokens (lowercase) to a setter, per item type. */
const ITEM_KEYS = {
  equipment: {
    techlevel: KEY_SETTERS.techLevel,
    costtoactivate: KEY_SETTERS.apCost,
    actiontype: KEY_SETTERS.action,
    range: KEY_SETTERS.range,
    damage: KEY_SETTERS.damage,
    uses: KEY_SETTERS.uses,
    inventory: KEY_SETTERS.inventorySlots,
    traits: KEY_SETTERS.traits,
  },
  ability: {
    abilitylevel: KEY_SETTERS.level,
    costtoactivate: KEY_SETTERS.apCost,
    actiontype: KEY_SETTERS.action,
    range: KEY_SETTERS.range,
    uses: KEY_SETTERS.uses,
    inventory: KEY_SETTERS.inventorySlots,
    traits: KEY_SETTERS.traits,
  },
  'npc-ability': {
    actiontype: KEY_SETTERS.action,
    range: KEY_SETTERS.range,
    damage: KEY_SETTERS.damage,
    uses: KEY_SETTERS.uses,
    traits: KEY_SETTERS.traits,
  },
  chassis: {
    structurepts: KEY_SETTERS.sp,
    energypts: KEY_SETTERS.epNumber,
    heatcap: KEY_SETTERS.heatCap,
    systemslots: KEY_SETTERS.systemSlots,
    moduleslots: KEY_SETTERS.moduleSlots,
    cargocap: KEY_SETTERS.cargo,
    techlevel: KEY_SETTERS.techLevel,
    salvagevalue: KEY_SETTERS.salvageValue,
  },
  system: {
    techlevel: KEY_SETTERS.techLevel,
    energypointcost: KEY_SETTERS.epCostString,
    slotsize: KEY_SETTERS.slots,
    salvagevalue: KEY_SETTERS.salvageValue,
    cargocap: KEY_SETTERS.cargo,
    actiontype: KEY_SETTERS.action,
    range: KEY_SETTERS.range,
    damage: KEY_SETTERS.damage,
    uses: KEY_SETTERS.uses,
    traits: KEY_SETTERS.traits,
  },
  salvage: {
    techlevel: KEY_SETTERS.techLevel,
    salvagevalue: KEY_SETTERS.salvageValue,
  },
}
// module shares the same keys as system.
ITEM_KEYS.module = ITEM_KEYS.system

/** Maps input key tokens to a setter, per actor type. */
const ACTOR_KEYS = {
  mech: {},
  npc: {
    healthtype: KEY_SETTERS.healthType,
    healthamount: KEY_SETTERS.healthAmount,
    traits: KEY_SETTERS.traits,
  },
  'bio-titan': {
    structurepts: KEY_SETTERS.sp,
  },
  vehicle: {
    structurepts: KEY_SETTERS.sp,
    techlevel: KEY_SETTERS.techLevel,
    salvagevalue: KEY_SETTERS.salvageValue,
    traits: KEY_SETTERS.traits,
  },
}

export function isActorType(type) {
  return C.ACTOR_TYPES.includes(type)
}

/** First whitespace-delimited token of a line, lowercased. */
function firstToken(line) {
  return line.trim().split(/\s+/)[0]?.toLowerCase() ?? ''
}

/** Everything after the first token. */
function restOfLine(line) {
  const trimmed = line.trim()
  const idx = trimmed.search(/\s/)
  return idx === -1 ? '' : trimmed.slice(idx + 1).trim()
}

function isKeyLine(line, keyTable) {
  return Object.prototype.hasOwnProperty.call(keyTable, firstToken(line))
}

/** True when a trimmed line marks the start of a rollable table section. */
function isRollableTableMarker(line) {
  return /^rollable\s+table\b/i.test(line.trim())
}

/**
 * Split body lines (everything after the header keys) into a description
 * portion and an optional rollable-table portion.
 */
function splitBody(bodyLines) {
  const markerIdx = bodyLines.findIndex(isRollableTableMarker)
  if (markerIdx === -1) {
    return { descLines: bodyLines, tableLines: [] }
  }
  return {
    descLines: bodyLines.slice(0, markerIdx),
    tableLines: bodyLines.slice(markerIdx + 1),
  }
}

/** Parse rollable-table rows ("20 text", "11-19 text") into result specs. */
function parseRollTableLines(tableLines) {
  const results = []
  for (const line of tableLines) {
    const trimmed = line.trim()
    if (!trimmed) continue
    const m = trimmed.match(/^(\d+)(?:\s*-\s*(\d+))?\s+(.+)$/)
    if (!m) continue
    const low = toInt(m[1])
    const high = m[2] ? toInt(m[2]) : low
    results.push({
      low: Math.min(low, high),
      high: Math.max(low, high),
      text: m[3].trim(),
    })
  }
  return results.length ? { results } : null
}

/**
 * Parse a single item block.
 * @param {string} type       item type (equipment, system, ...)
 * @param {string[]} lines     lines of the block
 * @param {boolean} expectName whether the first line is the item name
 */
export function parseItemBlock(type, lines, expectName = true) {
  const keyTable = ITEM_KEYS[type] ?? {}
  const issues = []
  const fields = {}

  const cleaned = [...lines]
  let name = ''
  if (expectName) {
    name = (cleaned.shift() ?? '').trim()
  }

  // Header phase: consume recognized key lines.
  let i = 0
  while (i < cleaned.length) {
    const line = cleaned[i]
    if (line.trim() === '') {
      i++
      continue
    }
    if (isKeyLine(line, keyTable)) {
      keyTable[firstToken(line)](fields, restOfLine(line))
      i++
    } else {
      break
    }
  }

  const body = cleaned.slice(i)
  const { descLines, tableLines } = splitBody(body)
  const description = textToHtml(descLines.join('\n'))

  let rollTable = null
  if (tableLines.length) {
    if (C.ITEMS_WITH_TABLE.includes(type)) {
      rollTable = parseRollTableLines(tableLines)
      if (!rollTable) {
        issues.push('A Rollable Table section was found but no valid rows were parsed.')
      }
    } else {
      issues.push(`${C.TYPE_LABELS[type]} items do not support rollable tables; the table was ignored.`)
    }
  }

  return { kind: 'item', type, name, fields, description, rollTable, issues }
}

/**
 * Parse an inline custom item defined inside an actor's [ ] block.
 * The name is taken from the block's inner first line when that line isn't a
 * recognized key; otherwise it falls back to the label before the bracket.
 */
function parseInlineItem(type, label, innerLines) {
  const keyTable = ITEM_KEYS[type] ?? {}
  const firstMeaningful = innerLines.find((l) => l.trim() !== '')
  const innerHasName = firstMeaningful && !isKeyLine(firstMeaningful, keyTable)

  const parsed = parseItemBlock(type, innerLines, innerHasName)
  if (!parsed.name) {
    parsed.name = label || `Custom ${C.TYPE_LABELS[type]}`
  }
  return parsed
}

/** Recognized standalone section headers (item lists). */
const LIST_SECTIONS = new Set(['systems', 'modules', 'equipment', 'abilities'])

function isSectionStart(line) {
  const token = firstToken(line)
  if (token === 'chassis') return true
  const trimmedLower = line.trim().toLowerCase()
  return LIST_SECTIONS.has(trimmedLower)
}

/**
 * Read an inline [ ] block starting at `startIdx` (a line ending with '[').
 * Returns { label, innerLines, nextIdx }.
 */
function readInlineBlock(lines, startIdx) {
  const openLine = lines[startIdx].trim()
  const label = openLine.slice(0, openLine.lastIndexOf('[')).trim()
  const innerLines = []
  let i = startIdx + 1
  for (; i < lines.length; i++) {
    if (lines[i].trim() === ']') {
      i++
      break
    }
    innerLines.push(lines[i])
  }
  return { label, innerLines, nextIdx: i }
}

/** Parse the entries of a list section into reference/inline sub-items. */
function parseListSection(itemType, lines, startIdx, issues) {
  const entries = []
  let i = startIdx
  while (i < lines.length) {
    const raw = lines[i]
    const line = raw.trim()
    if (line === '') {
      i++
      continue
    }
    if (isSectionStart(raw)) break

    if (line.endsWith('[')) {
      const block = readInlineBlock(lines, i)
      entries.push({
        isReference: false,
        name: '',
        parsed: parseInlineItem(itemType, stripKeyword(block.label), block.innerLines),
      })
      i = block.nextIdx
    } else {
      entries.push({ isReference: true, name: line, parsed: null })
      i++
    }
  }
  return { entries, nextIdx: i }
}

/** Remove a leading section keyword (e.g. "Chassis Mule" -> "Mule"). */
function stripKeyword(label) {
  const parts = label.trim().split(/\s+/)
  if (parts.length && LIST_SECTIONS_KEYWORDS.has(parts[0].toLowerCase())) {
    return parts.slice(1).join(' ').trim()
  }
  return label.trim()
}

const LIST_SECTIONS_KEYWORDS = new Set([
  'systems',
  'modules',
  'equipment',
  'abilities',
  'chassis',
])

/** Parse a full actor block. */
export function parseActorBlock(type, lines) {
  const keyTable = ACTOR_KEYS[type] ?? {}
  const issues = []
  const fields = {}

  const cleaned = [...lines]
  const name = (cleaned.shift() ?? '').trim()

  // Header phase.
  let i = 0
  while (i < cleaned.length) {
    const line = cleaned[i]
    if (line.trim() === '') {
      i++
      continue
    }
    if (isSectionStart(line)) break
    if (isKeyLine(line, keyTable)) {
      keyTable[firstToken(line)](fields, restOfLine(line))
      i++
    } else {
      break
    }
  }

  // Description phase: everything until the first section header.
  const descLines = []
  while (i < cleaned.length && !isSectionStart(cleaned[i])) {
    descLines.push(cleaned[i])
    i++
  }
  const description = textToHtml(descLines.join('\n'))

  // Section phase.
  const sections = []
  while (i < cleaned.length) {
    const line = cleaned[i]
    if (line.trim() === '') {
      i++
      continue
    }
    const token = firstToken(line)

    if (token === 'chassis') {
      const { entry, nextIdx } = parseChassisSection(cleaned, i, issues)
      sections.push({ itemType: 'chassis', entries: [entry] })
      i = nextIdx
    } else if (LIST_SECTIONS.has(line.trim().toLowerCase())) {
      const itemType = C.ACTOR_SECTIONS[line.trim().toLowerCase()]
      const { entries, nextIdx } = parseListSection(itemType, cleaned, i + 1, issues)
      sections.push({ itemType, entries })
      i = nextIdx
    } else {
      i++
    }
  }

  return { kind: 'actor', type, name, fields, description, sections, issues }
}

/** Parse the single Chassis entry of a mech ("Chassis Mule" or "Chassis[..."). */
function parseChassisSection(lines, idx, issues) {
  const line = lines[idx].trim()
  if (line.endsWith('[')) {
    const block = readInlineBlock(lines, idx)
    return {
      entry: {
        isReference: false,
        name: '',
        parsed: parseInlineItem('chassis', stripKeyword(block.label), block.innerLines),
      },
      nextIdx: block.nextIdx,
    }
  }
  // Reference form: "Chassis <name>".
  const name = stripKeyword(line)
  if (!name) {
    issues.push('A Chassis line was found but no chassis name was provided.')
  }
  return {
    entry: { isReference: true, name, parsed: null },
    nextIdx: idx + 1,
  }
}

/**
 * Top-level entry point.
 * @param {string} type target actor/item type
 * @param {string} text pasted text
 */
export function parse(type, text) {
  const lines = String(text ?? '').replace(/\r\n/g, '\n').split('\n')
  // Trim leading/trailing blank lines but preserve internal blanks.
  while (lines.length && lines[0].trim() === '') lines.shift()
  while (lines.length && lines[lines.length - 1].trim() === '') lines.pop()

  if (!lines.length) {
    return { kind: isActorType(type) ? 'actor' : 'item', type, name: '', issues: ['No text was provided.'] }
  }

  return isActorType(type)
    ? parseActorBlock(type, lines)
    : parseItemBlock(type, lines, true)
}
