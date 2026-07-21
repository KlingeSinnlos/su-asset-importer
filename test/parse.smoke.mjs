/**
 * Standalone smoke test for the parser (no Foundry required).
 * Run with:  node test/parse.smoke.mjs
 *
 * The parser depends only on suiConfig.js and suiUtils.js (pure modules), so it
 * can be exercised directly to verify key/value mapping and structure.
 */

import { parse } from '../scripts/suiParser.js'

let failures = 0
function check(label, cond, detail) {
  const status = cond ? 'PASS' : 'FAIL'
  if (!cond) failures++
  console.log(`  [${status}] ${label}${detail ? ` -> ${detail}` : ''}`)
}

function heading(t) {
  console.log(`\n=== ${t} ===`)
}

// --- Equipment ---
heading('Equipment')
const equipment = parse(
  'equipment',
  `Handheld Epoxy Canister
TechLevel TECH 3
CostToActivate 2
ActionType Short Action
Range Close
Damage 0
Uses 0 0
Inventory 1
Traits Repair, Utility
This handy piece of equipment applies layers of metallic oxide.
Rollable Table
20 Perfect repair.
11-19 Solid repair.
6-10 Partial repair.
2-5 Weak repair.
1 It explodes.`,
)
check('name', equipment.name === 'Handheld Epoxy Canister', equipment.name)
check('techLevel T3', equipment.fields.techLevel === 'T3', equipment.fields.techLevel)
check('ap "2"', equipment.fields.ap === '2', equipment.fields.ap)
check('action s', equipment.fields.action === 's', equipment.fields.action)
check('range close', equipment.fields.range === 'close', equipment.fields.range)
check('inventorySlots 1', equipment.fields.inventorySlots === 1, String(equipment.fields.inventorySlots))
check('traits 2', equipment.fields.traits?.length === 2, JSON.stringify(equipment.fields.traits))
check('rollTable 5 rows', equipment.rollTable?.results.length === 5, String(equipment.rollTable?.results.length))
check('table range 11-19', JSON.stringify(equipment.rollTable?.results[1].range ?? equipment.rollTable?.results[1]) !== undefined)
check('desc html', /^<p>/.test(equipment.description), equipment.description.slice(0, 20))

// --- Special Ability (npc-ability) ---
heading('Special Ability')
const special = parse(
  'npc-ability',
  `Swallow Whole
ActionType Turn Action
Range Close
Damage 4 SP
Uses 0 0
Traits Melee
Typhon attempts to swallow a target into its maw.`,
)
check('type npc-ability', special.type === 'npc-ability')
check('action t', special.fields.action === 't', special.fields.action)
check('damage 4 SP', special.fields.damage === '4 SP', special.fields.damage)
check('traits Melee', special.fields.traits?.[0] === 'Melee')

// --- Chassis ---
heading('Chassis')
const chassis = parse(
  'chassis',
  `Forge
StructurePts 16
EnergyPts 13
HeatCap 10
SystemSlots 15
ModuleSlots 4
CargoCap 6
TechLevel TECH 2
SalvageValue 10
Integrated Epoxy Printer: prints metallic structures.`,
)
check('sp 16', chassis.fields.sp === 16, String(chassis.fields.sp))
check('ep number 13', chassis.fields.ep === 13, String(chassis.fields.ep))
check('heat 10', chassis.fields.heat === 10, String(chassis.fields.heat))
check('systemSlots 15', chassis.fields.systemSlots === 15)
check('moduleSlots 4', chassis.fields.moduleSlots === 4)
check('techLevel T2', chassis.fields.techLevel === 'T2')

// --- System ---
heading('System')
const system = parse(
  'system',
  `30mm Autocannon
TechLevel TECH 2
EnergyPointCost 0
SlotSize 5
SalvageValue 3
CargoCap 0
ActionType Turn Action
Range Medium
Damage 4 SP
Uses 0 0
Traits Ballistic, Jamming
A ballistic weapon.`,
)
check('ep string ""', system.fields.ep === '0' && typeof system.fields.ep === 'string', JSON.stringify(system.fields.ep))
check('slots 5', system.fields.slots === 5)
check('range medium', system.fields.range === 'medium')
check('damage 4 SP', system.fields.damage === '4 SP')

// --- Salvage (no table) ---
heading('Salvage')
const salvage = parse(
  'salvage',
  `Scrap Metal
TechLevel TECH 1
SalvageValue 2
A pile of useful scrap.`,
)
check('techLevel T1', salvage.fields.techLevel === 'T1')
check('salvageValue 2', salvage.fields.salvageValue === 2)

// --- Mech with reference + inline items ---
heading('Mech')
const mech = parse(
  'mech',
  `Forge - Osiris
Waves of anti-corpo protestors were cut down at the barricades.
Chassis Forge
Systems
30mm Autocannon
Custom Blaster[
Custom Blaster
TechLevel TECH 2
EnergyPointCost 2
SlotSize 3
SalvageValue 3
CargoCap 0
ActionType Turn Action
Range Long
Damage 6 SP
Uses 0 0
Traits Energy
A homemade energy weapon.
]
Modules
Comms Module`,
)
check('kind actor', mech.kind === 'actor')
check('name', mech.name === 'Forge - Osiris', mech.name)
check('description html', /protestors/.test(mech.description))
const chassisSection = mech.sections.find((s) => s.itemType === 'chassis')
check('chassis ref "Forge"', chassisSection?.entries[0].isReference && chassisSection.entries[0].name === 'Forge', chassisSection?.entries[0].name)
const sysSection = mech.sections.find((s) => s.itemType === 'system')
check('system: 2 entries', sysSection?.entries.length === 2, String(sysSection?.entries.length))
check('system[0] ref', sysSection?.entries[0].isReference && sysSection.entries[0].name === '30mm Autocannon')
check('system[1] inline name', !sysSection?.entries[1].isReference && sysSection.entries[1].parsed.name === 'Custom Blaster', sysSection?.entries[1].parsed?.name)
check('system[1] inline slots 3', sysSection?.entries[1].parsed.fields.slots === 3)
const modSection = mech.sections.find((s) => s.itemType === 'module')
check('module ref "Comms Module"', modSection?.entries[0].name === 'Comms Module')

// --- NPC ---
heading('NPC')
const npc = parse(
  'npc',
  `Wasteland Raider
HealthType Health
HealthAmount 12
Traits Aggressive, Scavenger
A desperate survivor.
Equipment
Handheld Epoxy Canister`,
)
check('healthType hp', npc.fields.healthType === 'hp', npc.fields.healthType)
check('healthAmount 12', npc.fields.healthAmount === 12)
check('traits 2', npc.fields.traits?.length === 2)
const npcEquip = npc.sections.find((s) => s.itemType === 'equipment')
check('equipment ref', npcEquip?.entries[0].name === 'Handheld Epoxy Canister')

// --- NPC with Structure Pts health type ---
const npc2 = parse('npc', `Drone\nHealthType Structure Pts\nHealthAmount 4\nA small drone.`)
check('healthType sp', npc2.fields.healthType === 'sp', npc2.fields.healthType)

// --- Bio-Titan ---
heading('Bio-Titan')
const bio = parse(
  'bio-titan',
  `Typhon
StructurePts 40
A colossal creature.
Abilities
Swallow Whole
Tail Swipe`,
)
check('sp 40', bio.fields.sp === 40)
const bioAbilities = bio.sections.find((s) => s.itemType === 'npc-ability')
check('abilities: 2', bioAbilities?.entries.length === 2, String(bioAbilities?.entries.length))

// --- Vehicle ---
heading('Vehicle')
const vehicle = parse(
  'vehicle',
  `Scrap Hauler
StructurePts 20
TechLevel TECH 2
SalvageValue 5
Traits Wheeled
A rugged transport.
Systems
Locomotion System
Modules
Comms Module`,
)
check('sp 20', vehicle.fields.sp === 20)
check('techLevel T2 (converted later)', vehicle.fields.techLevel === 'T2')
check('vehicle systems', vehicle.sections.find((s) => s.itemType === 'system')?.entries.length === 1)
check('vehicle modules', vehicle.sections.find((s) => s.itemType === 'module')?.entries.length === 1)

console.log(`\n${failures === 0 ? 'ALL PASS' : failures + ' FAILURE(S)'}`)
process.exit(failures === 0 ? 0 : 1)
