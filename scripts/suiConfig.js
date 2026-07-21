/**
 * Static configuration for the Salvage Union Asset Importer.
 * Encodings here mirror the `salvage-union` system's config.js so the data we
 * write lands in exactly the shape the system's sheets expect.
 */

export const MODULE_ID = 'salvage-union-importer'
export const SYSTEM_ID = 'salvage-union'

/** Actor types this importer supports, in UI order. */
export const ACTOR_TYPES = ['mech', 'npc', 'bio-titan', 'vehicle']

/** Item types this importer supports, in UI order. */
export const ITEM_TYPES = [
  'equipment',
  'ability',
  'npc-ability',
  'chassis',
  'system',
  'module',
  'salvage',
]

/** Human-facing labels for the type selector. */
export const TYPE_LABELS = {
  mech: 'Mech',
  npc: 'NPC',
  'bio-titan': 'Bio-Titan',
  vehicle: 'Vehicle',
  equipment: 'Equipment',
  ability: 'Ability',
  'npc-ability': 'Special Ability',
  chassis: 'Chassis',
  system: 'System',
  module: 'Module',
  salvage: 'Salvage',
}

/** ActionType label -> stored single-letter code. */
export const ACTION_MAP = {
  passive: 'p',
  'free action': 'f',
  reaction: 'r',
  'turn action': 't',
  'short action': 's',
  'long action': 'l',
  'downtime action': 'd',
}

/** Range label -> stored lowercase value. */
export const RANGE_MAP = {
  close: 'close',
  medium: 'medium',
  long: 'long',
  far: 'far',
}

/** TechLevel label -> stored code. */
export const TECH_MAP = {
  'tech 1': 'T1',
  'tech 2': 'T2',
  'tech 3': 'T3',
  'tech 4': 'T4',
  'tech 5': 'T5',
  'tech 6': 'T6',
  biotech: 'TB',
  nanite: 'N',
}

/** AbilityLevel label -> stored value. */
export const ABILITY_LEVEL_MAP = {
  core: 'core',
  advanced: 'advanced',
  legendary: 'legendary',
}

/** NPC HealthType label -> stored value. */
export const HEALTH_TYPE_MAP = {
  health: 'hp',
  'structure pts': 'sp',
  'structure points': 'sp',
  structure: 'sp',
}

/**
 * Default `actor-types` array written onto custom items, keyed by item type.
 * Matches the values seen on published system items.
 */
export const DEFAULT_ACTOR_TYPES = {
  equipment: ['pilot', 'npc'],
  ability: ['pilot'],
  'npc-ability': ['npc', 'npc-mech', 'bio-titan'],
  chassis: ['mech', 'npc-mech', 'vehicle'],
  system: ['mech', 'npc-mech', 'vehicle', 'union-crawler'],
  module: ['mech', 'npc-mech', 'vehicle'],
  salvage: [],
}

/** Default token/icon images per document type (system defaults). */
export const DEFAULT_IMG = {
  mech: `systems/${SYSTEM_ID}/images/tokens/mech.webp`,
  npc: `systems/${SYSTEM_ID}/images/tokens/npc.webp`,
  'bio-titan': `systems/${SYSTEM_ID}/images/tokens/bio-titan.webp`,
  vehicle: `systems/${SYSTEM_ID}/images/tokens/vehicle.webp`,
  ability: `systems/${SYSTEM_ID}/images/tokens/ability.webp`,
  'npc-ability': `systems/${SYSTEM_ID}/images/tokens/ability.webp`,
  chassis: `systems/${SYSTEM_ID}/images/tokens/chassis.webp`,
  equipment: `systems/${SYSTEM_ID}/images/tokens/equipment.webp`,
  module: `systems/${SYSTEM_ID}/images/tokens/module.webp`,
  salvage: `systems/${SYSTEM_ID}/images/tokens/salvage.webp`,
  system: `systems/${SYSTEM_ID}/images/tokens/system.webp`,
}

/** Item types that support a linked rollable table (from system config). */
export const ITEMS_WITH_TABLE = [
  'ability',
  'chassis',
  'equipment',
  'module',
  'npc-ability',
  'system',
]

/**
 * Actor section headers -> the item type each section contains.
 * Used when parsing embedded item lists in an actor block.
 */
export const ACTOR_SECTIONS = {
  chassis: 'chassis',
  systems: 'system',
  modules: 'module',
  equipment: 'equipment',
  abilities: 'npc-ability',
}
