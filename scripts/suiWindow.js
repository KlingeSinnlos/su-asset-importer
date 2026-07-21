/** The importer window: pick a type, paste text, preview, and import. */

import * as C from './suiConfig.js'
import { parse, isActorType } from './suiParser.js'
import { importItem } from './suiItem.js'
import { importActor } from './suiActor.js'
import { resolveItem } from './suiLookup.js'
import { escapeHtml } from './suiUtils.js'

export class SUIWindow extends Application {
  constructor(defaultType = 'mech', options = {}) {
    super(options)
    this.state = { type: defaultType, text: '' }
    this.parsed = null
    this.previewHtml = ''
  }

  static get defaultOptions() {
    return foundry.utils.mergeObject(super.defaultOptions, {
      id: 'salvage-union-importer',
      title: 'Salvage Union Asset Importer',
      template: `modules/${C.MODULE_ID}/templates/suiWindow.hbs`,
      classes: ['salvage-union-importer'],
      width: 640,
      height: 720,
      resizable: true,
    })
  }

  /** Open (or bring to top) the importer window. */
  static show(defaultType = 'mech') {
    if (!SUIWindow._instance || SUIWindow._instance._state === Application.RENDER_STATES.CLOSED) {
      SUIWindow._instance = new SUIWindow(defaultType)
    } else {
      SUIWindow._instance.state.type = defaultType
    }
    SUIWindow._instance.render(true)
    return SUIWindow._instance
  }

  getData() {
    const actorOptions = C.ACTOR_TYPES.map((t) => ({
      value: t,
      label: C.TYPE_LABELS[t],
      selected: t === this.state.type,
    }))
    const itemOptions = C.ITEM_TYPES.map((t) => ({
      value: t,
      label: C.TYPE_LABELS[t],
      selected: t === this.state.type,
    }))
    return {
      actorOptions,
      itemOptions,
      text: this.state.text,
      previewHtml: this.previewHtml,
      hasPreview: !!this.parsed,
    }
  }

  activateListeners(html) {
    super.activateListeners(html)
    const root = html instanceof jQuery ? html[0] : html

    root.querySelector('.sui-type')?.addEventListener('change', (ev) => {
      this.state.type = ev.target.value
      this.parsed = null
      this.previewHtml = ''
    })
    root.querySelector('.sui-text')?.addEventListener('input', (ev) => {
      this.state.text = ev.target.value
    })
    root.querySelector('.sui-parse')?.addEventListener('click', () => this._onParse())
    root.querySelector('.sui-import')?.addEventListener('click', () => this._onImport())
  }

  /** Sync the current form values into state before acting on them. */
  _syncFromForm() {
    const root = this.element instanceof jQuery ? this.element[0] : this.element
    if (!root) return
    const sel = root.querySelector('.sui-type')
    const txt = root.querySelector('.sui-text')
    if (sel) this.state.type = sel.value
    if (txt) this.state.text = txt.value
  }

  async _onParse() {
    this._syncFromForm()
    this.parsed = parse(this.state.type, this.state.text)
    this.previewHtml = await this._buildPreview(this.parsed)
    this.render(false)
  }

  async _onImport() {
    this._syncFromForm()
    if (!this.parsed || this.parsed.type !== this.state.type) {
      this.parsed = parse(this.state.type, this.state.text)
    }
    if (!this.parsed.name) {
      ui.notifications.error('Salvage Union Importer: no name found. Check the first line of your text.')
      return
    }

    try {
      let result
      if (isActorType(this.parsed.type)) {
        result = await importActor(this.parsed)
      } else {
        result = await importItem(this.parsed)
      }
      const doc = result.actor ?? result.item
      const issues = result.issues ?? []
      ui.notifications.info(`Salvage Union Importer: created ${C.TYPE_LABELS[this.parsed.type]} "${doc.name}".`)
      if (issues.length) {
        ui.notifications.warn(`Imported with ${issues.length} warning(s). See the preview panel for details.`)
      }
      doc.sheet?.render(true)
      this.previewHtml = this._buildResultSummary(doc, issues)
      this.render(false)
    } catch (err) {
      console.error('Salvage Union Importer | import failed', err)
      ui.notifications.error(`Salvage Union Importer: import failed - ${err.message}`)
    }
  }

  /** Build the preview HTML for a parsed block (resolving references). */
  async _buildPreview(parsed) {
    if (!parsed) return ''
    const parts = []
    parts.push(`<h2>${escapeHtml(parsed.name || '(no name)')} <span class="sui-tag">${escapeHtml(C.TYPE_LABELS[parsed.type] ?? parsed.type)}</span></h2>`)

    const fields = parsed.fields ?? {}
    const fieldKeys = Object.keys(fields).filter((k) => k !== 'healthAmount')
    if (fieldKeys.length || fields.healthAmount != null) {
      parts.push('<div class="sui-fields"><strong>Fields</strong><ul>')
      for (const k of fieldKeys) {
        parts.push(`<li>${escapeHtml(k)}: <code>${escapeHtml(formatFieldValue(fields[k]))}</code></li>`)
      }
      if (fields.healthAmount != null) {
        parts.push(`<li>health: <code>${escapeHtml(String(fields.healthAmount))}</code></li>`)
      }
      parts.push('</ul></div>')
    }

    if (parsed.description) {
      parts.push('<div class="sui-desc"><strong>Description</strong>' + parsed.description + '</div>')
    }

    if (parsed.rollTable) {
      parts.push(`<div class="sui-table"><strong>Rollable Table</strong> - ${parsed.rollTable.results.length} result(s)</div>`)
    }

    const warnings = [...(parsed.issues ?? [])]

    // Actor sub-items with resolution status.
    if (parsed.kind === 'actor' && parsed.sections?.length) {
      parts.push('<div class="sui-sections"><strong>Items</strong>')
      for (const section of parsed.sections) {
        parts.push(`<div class="sui-section"><em>${escapeHtml(C.TYPE_LABELS[section.itemType] ?? section.itemType)}</em><ul>`)
        for (const entry of section.entries) {
          if (entry.isReference) {
            const match = await resolveItem(entry.name, section.itemType)
            if (!match) {
              parts.push(`<li class="sui-miss">${escapeHtml(entry.name)} - not found</li>`)
              warnings.push(`Could not find a ${section.itemType} named "${entry.name}".`)
            } else if (match.exact) {
              parts.push(`<li class="sui-ok">${escapeHtml(entry.name)} - ${escapeHtml(match.source)}</li>`)
            } else {
              parts.push(`<li class="sui-fuzzy">${escapeHtml(entry.name)} &rarr; ${escapeHtml(match.matchedName)} (fuzzy, ${escapeHtml(match.source)})</li>`)
              warnings.push(`"${entry.name}" fuzzy-matched to "${match.matchedName}".`)
            }
          } else {
            parts.push(`<li class="sui-custom">${escapeHtml(entry.parsed.name)} - custom (inline)</li>`)
            warnings.push(...(entry.parsed.issues ?? []))
          }
        }
        parts.push('</ul></div>')
      }
      parts.push('</div>')
    }

    if (warnings.length) {
      parts.push('<div class="sui-warnings"><strong>Warnings</strong><ul>')
      for (const w of warnings) parts.push(`<li>${escapeHtml(w)}</li>`)
      parts.push('</ul></div>')
    }

    return parts.join('\n')
  }

  _buildResultSummary(doc, issues) {
    const parts = []
    parts.push(`<h2 class="sui-ok">Imported: ${escapeHtml(doc.name)}</h2>`)
    parts.push(`<p>Opened its sheet. ${issues.length ? issues.length + ' warning(s):' : 'No warnings.'}</p>`)
    if (issues.length) {
      parts.push('<ul class="sui-warnings">')
      for (const w of issues) parts.push(`<li>${escapeHtml(w)}</li>`)
      parts.push('</ul>')
    }
    return parts.join('\n')
  }
}

function formatFieldValue(v) {
  if (Array.isArray(v)) return v.join(', ')
  if (v && typeof v === 'object') return JSON.stringify(v)
  return String(v)
}
