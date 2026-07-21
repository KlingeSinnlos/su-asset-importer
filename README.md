# Salvage Union Asset Importer

A [Foundry VTT](https://foundryvtt.com/) module for the unofficial
[Salvage Union](https://gitlab.com/pacosgrove1/salvage-union-foundry-vtt-unofficial)
system. Paste a formatted stat block, pick a type, and the importer builds the
actor or item for you - including linked d20 rollable tables and references to
existing Chassis / Systems / Modules / Equipment / Abilities.

## Features

- Import **actors**: Mech, NPC, Bio-Titan, Vehicle.
- Import **items**: Equipment, Ability, Special Ability, Chassis, System, Module, Salvage.
- **Rollable tables**: any item block may include a `Rollable Table` section. A
  linked d20 `RollTable` is created (draw with replacement + show formula on),
  sharing the item's name and description.
- **Reference resolution**: for actor sub-items you can list a name (e.g.
  `Chassis Mule`) instead of full stats. The importer looks it up:
  1. in the Salvage Union **compendium packs**, then
  2. in your **world Items** tab.
  Matching is case- and punctuation-insensitive, with fuzzy fallback; anything
  that is not an exact match is flagged in the preview.
- **Compendium Folders compatible**: the `#[CF_tempEntity]` placeholder entries
  used by [Compendium Folders](https://github.com/earlSt1/vtt-compendium-folders)
  are ignored during lookups.
- **Preview before import**: parse first to see recognized fields, resolved
  references, and warnings.

## Installation

1. Copy this folder into `{userData}/Data/modules/salvage-union-importer`, or
   install via manifest URL once published.
2. Launch a world using the Salvage Union system.
3. Enable **Salvage Union Asset Importer** in *Manage Modules*.

## Usage

- Open the **Actors** or **Items** sidebar tab and click the **SU Import**
  button in the footer (or call `game.modules.get('salvage-union-importer').api.open()`).
- Choose the type, paste the text, click **Parse / Preview**, then **Import**.

### API

```js
const api = game.modules.get('salvage-union-importer').api

// Parse only (returns the intermediate object):
const parsed = api.parse('mech', pastedText)

// Parse + import (creates the document):
const { actor, item, issues } = await api.import('equipment', pastedText)
```

## Input formats

See [`ImportFormats.txt`](ImportFormats.txt) for the full specification. In
short, each block is:

```
Name
Key Value
Key Value
...
Free-text description (may span multiple lines)
Rollable Table
20 Top result
11-19 Middle result
1 Bottom result
```

Constrained values:

- **ActionType**: Passive, Free Action, Reaction, Turn Action, Short Action, Long Action, Downtime Action
- **Range**: Close, Medium, Long, Far
- **TechLevel**: TECH 1 - TECH 6, BIOTECH, NANITE
- **AbilityLevel**: Core, Advanced, Legendary

### Actor sub-items

Actors reference items either by name or with an inline custom definition in
`[ ... ]`:

```
Systems
Locomotion System           <- resolved from compendium / world Items
Custom Blaster[             <- inline custom item
Custom Blaster
TechLevel TECH 2
...
]
```

Note on inline naming: the item name is taken from the first line inside the
`[ ]` block when that line is not a recognized key (matching the standalone
format). For blocks that begin directly with stats (e.g. an inline Chassis), the
name is taken from the label before the `[`.

## Development

The parser has no Foundry dependencies, so it can be tested standalone:

```bash
node test/parse.smoke.mjs
```

## Compatibility

- Foundry VTT v11 - v13.
- Salvage Union system v1.2.0+.

## Notes / assumptions

- `action` is stored as the system's single-letter codes (`p/f/r/t/s/l/d`),
  `range` lowercase, and `techLevel` as `T1`..`T6` / `TB` / `N`.
- Mech SP/EP/Heat maximums are derived by the system from the embedded chassis;
  the importer seeds current values from the chassis on creation.
- Vehicle `techLevel` is stored as an integer (the vehicle actor uses a numeric
  tech level), while items use the `T#` string form.
