/** Entry point: register the API and inject launch buttons into the sidebar. */

import { MODULE_ID, SYSTEM_ID } from './suiConfig.js'
import { parse, isActorType } from './suiParser.js'
import { importItem } from './suiItem.js'
import { importActor } from './suiActor.js'
import { SUIWindow } from './suiWindow.js'

/**
 * Public API, available at
 * `game.modules.get('salvage-union-importer').api`.
 */
const api = {
  /** Parse text of a given type into the intermediate object. */
  parse,
  /** Open the importer window (optionally with a default type). */
  open: (defaultType = 'mech') => SUIWindow.show(defaultType),
  /**
   * Parse + import in one call.
   * @returns {Promise<{actor?:Actor, item?:Item, issues:string[]}>}
   */
  import: async (type, text, options = {}) => {
    const parsed = parse(type, text)
    return isActorType(type) ? importActor(parsed, options) : importItem(parsed, options)
  },
}

Hooks.once('init', () => {
  console.log(`${MODULE_ID} | initializing`)
})

Hooks.once('ready', () => {
  const module = game.modules.get(MODULE_ID)
  if (module) module.api = api

  if (game.system.id !== SYSTEM_ID) {
    console.warn(`${MODULE_ID} | active system is "${game.system.id}", expected "${SYSTEM_ID}". The importer may not work correctly.`)
  }
})

/** Add a launch button to the Actors and Items directory footers. */
function injectButton(html, defaultType) {
  const root = html instanceof jQuery ? html[0] : html
  if (!root || root.querySelector('.sui-launch')) return

  const button = document.createElement('button')
  button.type = 'button'
  button.className = 'sui-launch'
  button.innerHTML = '<i class="fas fa-file-import"></i> SU Import'
  button.addEventListener('click', () => SUIWindow.show(defaultType))

  const footer = root.querySelector('.directory-footer') || root.querySelector('.action-buttons')
  if (footer) {
    footer.appendChild(button)
  } else {
    root.appendChild(button)
  }
}

Hooks.on('renderActorDirectory', (app, html) => {
  if (game.system.id === SYSTEM_ID) injectButton(html, 'mech')
})

Hooks.on('renderItemDirectory', (app, html) => {
  if (game.system.id === SYSTEM_ID) injectButton(html, 'equipment')
})
