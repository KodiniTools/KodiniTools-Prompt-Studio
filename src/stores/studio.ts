import { defineStore } from 'pinia'
import { computed, reactive, ref, watch } from 'vue'
import { MAX_SONG_MB } from '../../shared/defaults'
import type {
  GenerateRequest,
  GenerateResponse,
  SavedPrompt,
  SongAnalysis,
  StockMeta,
} from '../../shared/schema'
import { categories, getCategory } from '../categories'
import {
  bool,
  defaultValues,
  lockedKeys,
  makeBrief,
  resolveLimit,
  withDefaults,
} from '../categories/helpers'
import { api } from '../lib/api'
import { fillRequest, fillToValues, topicsRequest } from '../lib/autofill'
import type { GalleryHandoff, ReferenceImage } from '../lib/galleryHandoff'
import { songToValues } from '../lib/songAnalysis'
import { newId } from '../lib/text'
import type { CategoryDef, FieldValue, Outputs, Values, Variant } from '../types'
import { useLibraryStore } from './library'

const DRAFT_KEY = 'prompt-studio.draft.v1'

/** Kategorie, in der ein Bild aus der Bildergalerie an Claude geht. */
export const VIDEO_CATEGORY = 'video-motion'

/** Kategorie, die eine hochgeladene MP3 auswerten kann. */
export const MUSIC_CATEGORY = 'suno-music'

interface Draft {
  categoryId: string
  values: Record<string, Values>
}

export interface VariantTab {
  key: string
  label: string
  title: string
  source: SavedPrompt['source']
}

function readDraft(): Draft | undefined {
  try {
    const raw = localStorage.getItem(DRAFT_KEY)
    if (!raw) return undefined
    const parsed = JSON.parse(raw) as Draft
    if (typeof parsed?.categoryId !== 'string' || typeof parsed?.values !== 'object')
      return undefined
    return parsed
  } catch {
    return undefined // gesperrter oder defekter Speicher: mit Defaults starten
  }
}

function writeDraft(draft: Draft): void {
  try {
    localStorage.setItem(DRAFT_KEY, JSON.stringify(draft))
  } catch {
    /* Entwurf ist nur Komfort; dauerhafte Daten liegen auf dem Server */
  }
}

/**
 * Arbeitszustand des Studios: aktive Kategorie, Formularwerte, Varianten, Turbo.
 * Der Sofort-Prompt ist rein abgeleitet (computed) – es gibt keinen zweiten Speicherort.
 */
export const useStudioStore = defineStore('studio', () => {
  const library = useLibraryStore()
  const first = categories[0]
  if (!first) throw new Error('Keine Kategorie gefunden (src/categories ist leer).')

  const draft = readDraft()
  const categoryId = ref(draft && getCategory(draft.categoryId) ? draft.categoryId : first.id)
  const valuesByCategory = reactive<Record<string, Values>>({})
  for (const c of categories) valuesByCategory[c.id] = withDefaults(c, draft?.values[c.id])

  const turboByCategory = reactive<Record<string, GenerateResponse | undefined>>({})
  const selectedByCategory = reactive<Record<string, string>>({})
  const stockSeller = ref(false)
  const busy = ref(false)
  const error = ref('')
  const aiConfigured = ref(false)
  const model = ref('')
  const focusedField = ref<string | null>(null)
  /** Bild aus der Bildergalerie; geht im Turbo-Modus der Kategorie VIDEO_CATEGORY an Claude. */
  const referenceImage = ref<ReferenceImage | null>(null)
  let controller: AbortController | undefined

  const listenConfigured = ref(false)
  const listening = ref(false)
  const songError = ref('')
  /** Zuletzt ausgewerteter Song mit den überschriebenen Werten für „Rückgängig“. */
  const song = ref<{ name: string; previous: Values } | null>(null)
  let songController: AbortController | undefined

  /** Thema, Vorschläge und Stand vor dem Ausfüllen, je Kategorie. */
  const topicByCategory = reactive<Record<string, string>>({})
  const topicsByCategory = reactive<Record<string, string[]>>({})
  const beforeFill = reactive<Record<string, Values | undefined>>({})
  const filling = ref<'fields' | 'topics' | null>(null)
  const fillError = ref('')
  let fillController: AbortController | undefined

  const category = computed<CategoryDef>(() => getCategory(categoryId.value) ?? first)
  const values = computed<Values>(
    () => valuesByCategory[category.value.id] ?? defaultValues(category.value),
  )

  const instant = computed<Outputs>(() => category.value.build(values.value))
  const batchVariants = computed<Variant[]>(() =>
    category.value.batch && bool(values.value, 'batch') ? category.value.batch(values.value) : [],
  )
  const turbo = computed(() => turboByCategory[category.value.id])

  const tabs = computed<VariantTab[]>(() => {
    const out: VariantTab[] = [
      { key: 'instant', label: 'Sofort', title: 'Deterministischer Prompt', source: 'instant' },
    ]
    batchVariants.value.forEach((v, i) =>
      out.push({ key: `batch:${i}`, label: `B${i + 1}`, title: v.label, source: 'batch' }),
    )
    turbo.value?.variants.forEach((v, i) =>
      out.push({ key: `turbo:${i}`, label: `T${i + 1}`, title: v.label, source: 'turbo' }),
    )
    return out
  })

  const activeKey = computed(() => {
    const wanted = selectedByCategory[category.value.id] ?? 'instant'
    return tabs.value.some((t) => t.key === wanted) ? wanted : 'instant'
  })
  const activeTab = computed<VariantTab>(
    () => tabs.value.find((t) => t.key === activeKey.value) ?? (tabs.value[0] as VariantTab),
  )

  const outputs = computed<Outputs>(() => {
    const [kind, index] = activeKey.value.split(':')
    const i = Number(index)
    if (kind === 'batch') return batchVariants.value[i]?.outputs ?? instant.value
    if (kind === 'turbo') return turbo.value?.variants[i]?.outputs ?? instant.value
    return instant.value
  })

  /** Titel und Keywords gehören zum Turbo-Ergebnis als Ganzem. */
  const stock = computed<StockMeta | undefined>(() => turbo.value?.stock)

  const outputSpecs = computed(() =>
    category.value.outputs.map((o) => ({
      key: o.key,
      label: o.label,
      primary: o.primary === true,
      limit: resolveLimit(o, values.value),
      locked: lockedKeys(category.value, values.value).includes(o.key),
    })),
  )

  const primaryText = computed(() => {
    const spec = outputSpecs.value.find((o) => o.primary) ?? outputSpecs.value[0]
    return spec ? (outputs.value[spec.key] ?? '') : ''
  })

  /** Massgeblich ist die Hauptausgabe: Ein gefüllter Negative Prompt allein zählt nicht. */
  const hasContent = computed(() => primaryText.value.trim() !== '')

  /* ---------- Formular ---------- */

  function selectCategory(id: string): void {
    if (!getCategory(id)) return
    categoryId.value = id
    error.value = ''
    fillError.value = ''
    focusedField.value = null
  }

  function setValue(fieldId: string, value: FieldValue): void {
    const current = valuesByCategory[category.value.id]
    if (current) current[fieldId] = value
  }

  function applyValues(next: Values): void {
    valuesByCategory[category.value.id] = withDefaults(
      category.value,
      JSON.parse(JSON.stringify(next)) as Values,
    )
    selectedByCategory[category.value.id] = 'instant'
  }

  /** Übernimmt die Felder einer Vorlage; nicht genannte Felder bleiben unverändert. */
  function applyTemplate(patch: Values): void {
    const known = new Set(category.value.fields.map((f) => f.id))
    const next: Values = { ...values.value }
    for (const [key, value] of Object.entries(patch)) {
      if (known.has(key)) next[key] = JSON.parse(JSON.stringify(value)) as FieldValue
    }
    valuesByCategory[category.value.id] = next
    selectedByCategory[category.value.id] = 'instant'
  }

  function resetCategory(): void {
    valuesByCategory[category.value.id] = defaultValues(category.value)
    turboByCategory[category.value.id] = undefined
    selectedByCategory[category.value.id] = 'instant'
    error.value = ''
    fillController?.abort()
    fillError.value = ''
    topicByCategory[category.value.id] = ''
    beforeFill[category.value.id] = undefined
    if (category.value.id === MUSIC_CATEGORY) {
      songController?.abort()
      song.value = null
      songError.value = ''
    }
  }

  function selectVariant(key: string): void {
    selectedByCategory[category.value.id] = key
  }

  /**
   * Fügt einen Baustein in das zuletzt fokussierte Textfeld ein.
   * Gibt false zurück, wenn kein passendes Feld aktiv ist.
   */
  function insertBlock(text: string): boolean {
    const field = category.value.fields.find((f) => f.id === focusedField.value)
    if (!field || (field.type !== 'text' && field.type !== 'textarea' && field.type !== 'combo'))
      return false
    const current = values.value[field.id]
    const base = typeof current === 'string' ? current.trimEnd() : ''
    const separator =
      base === '' ? '' : field.type === 'textarea' && base.includes('\n') ? '\n' : ', '
    setValue(field.id, `${base}${separator}${text}`)
    return true
  }

  /* ---------- Bild aus der Bildergalerie ---------- */

  /**
   * Öffnet „Video & Motion“ mit dem übergebenen Bild: Zieltool und Motiv werden gesetzt,
   * Bewegung und Kamera bleiben, wie sie sind. Die alten Turbo-Varianten passen nicht mehr.
   */
  function applyGalleryHandoff(handoff: GalleryHandoff): void {
    const target = getCategory(VIDEO_CATEGORY)
    if (!target) return
    categoryId.value = target.id
    const next: Values = { ...(valuesByCategory[target.id] ?? defaultValues(target)) }
    if (handoff.tool) next.tool = handoff.tool
    next.subject = handoff.description || handoff.title
    next.startFrame = ''
    next.endFrame = ''
    valuesByCategory[target.id] = next
    turboByCategory[target.id] = undefined
    selectedByCategory[target.id] = 'instant'
    referenceImage.value = handoff.image
    error.value = ''
  }

  function clearReferenceImage(): void {
    referenceImage.value = null
  }

  /* ---------- Song als Vorlage (MP3) ---------- */

  function patchMusic(patch: Values): void {
    valuesByCategory[MUSIC_CATEGORY] = { ...valuesByCategory[MUSIC_CATEGORY], ...patch }
    selectedByCategory[MUSIC_CATEGORY] = 'instant'
  }

  /** Lässt Gemini die MP3 anhören und füllt die Musikfelder. Gibt true bei Erfolg zurück. */
  async function analyzeSong(file: File): Promise<boolean> {
    if (listening.value) return false
    songError.value = ''
    if (!/\.mp3$/i.test(file.name) && !/^audio\/(mpeg|mp3)$/.test(file.type)) {
      songError.value = 'Bitte eine MP3-Datei wählen.'
      return false
    }
    if (file.size > MAX_SONG_MB * 1024 * 1024) {
      songError.value = `Die Datei ist zu gross (höchstens ${MAX_SONG_MB} MB).`
      return false
    }

    listening.value = true
    const current = new AbortController()
    songController = current
    try {
      const result = await api<SongAnalysis>('api/ai/listen', {
        method: 'POST',
        body: new Blob([file], { type: 'audio/mpeg' }),
        timeoutMs: 180_000,
        signal: current.signal,
      })
      if (current.signal.aborted) return false
      const before = valuesByCategory[MUSIC_CATEGORY] ?? {}
      const patch = songToValues(result, before)
      const previous = Object.fromEntries(
        Object.keys(patch).flatMap((k) => (before[k] === undefined ? [] : [[k, before[k]]])),
      ) as Values
      patchMusic(patch)
      song.value = { name: file.name, previous }
      return true
    } catch (err) {
      if (!current.signal.aborted) songError.value = (err as Error).message
      return false
    } finally {
      listening.value = false
      songController = undefined
    }
  }

  function cancelSong(): void {
    songController?.abort()
  }

  function undoSong(): void {
    if (!song.value) return
    patchMusic(song.value.previous)
    song.value = null
  }

  /* ---------- Thema: Claude füllt alles aus ---------- */

  const topic = computed({
    get: () => topicByCategory[category.value.id] ?? '',
    set: (value: string) => {
      topicByCategory[category.value.id] = value
    },
  })
  const topics = computed(() => topicsByCategory[category.value.id] ?? [])
  const canUndoFill = computed(() => beforeFill[category.value.id] !== undefined)

  /** Motive aus Verlauf und Favoriten sowie letzte Vorschläge, damit nichts doppelt kommt. */
  function usedTopics(cat: CategoryDef): string[] {
    const main = cat.autofill?.fields[0] ?? ''
    const saved = [...library.doc.history, ...library.doc.favorites]
      .filter((e) => e.categoryId === cat.id)
      .map((e) => e.values[main])
    return [...(topicsByCategory[cat.id] ?? []), ...saved].filter(
      (x): x is string => typeof x === 'string',
    )
  }

  /** Gemeinsamer Ablauf für Ausfüllen und Vorschläge; null bei Fehler oder Abbruch. */
  async function askFill(
    kind: 'fields' | 'topics',
    cat: CategoryDef,
    request: GenerateRequest,
  ): Promise<Outputs | null> {
    filling.value = kind
    fillError.value = ''
    const current = new AbortController()
    fillController = current
    try {
      const result = await api<GenerateResponse>('api/ai/generate', {
        method: 'POST',
        body: request,
        timeoutMs: 180_000,
        signal: current.signal,
      })
      return current.signal.aborted ? null : (result.variants[0]?.outputs ?? {})
    } catch (err) {
      if (!current.signal.aborted && categoryId.value === cat.id)
        fillError.value = (err as Error).message
      return null
    } finally {
      filling.value = null
      fillController = undefined
    }
  }

  /** Füllt das Formular aus dem Thema; ohne Thema wählt Claude eines. Gibt true bei Erfolg zurück. */
  async function fillFromTopic(): Promise<boolean> {
    const cat = category.value
    const main = cat.autofill?.fields[0]
    if (filling.value || !main) return false
    const request = fillRequest(cat, values.value, topic.value, usedTopics(cat))
    const outputs = await askFill('fields', cat, request)
    if (!outputs) return false
    const patch = fillToValues(cat, outputs)
    if (!patch[main]) {
      fillError.value = 'Claude hat nichts Verwertbares geliefert. Bitte erneut versuchen.'
      return false
    }
    const before = valuesByCategory[cat.id] ?? defaultValues(cat)
    beforeFill[cat.id] = JSON.parse(JSON.stringify(before)) as Values
    valuesByCategory[cat.id] = { ...before, ...patch }
    turboByCategory[cat.id] = undefined // gehört zum vorherigen Thema
    selectedByCategory[cat.id] = 'instant'
    return true
  }

  async function suggestTopics(): Promise<void> {
    const cat = category.value
    if (filling.value || !cat.autofill) return
    const request = topicsRequest(cat, values.value, usedTopics(cat))
    const outputs = await askFill('topics', cat, request)
    if (!outputs) return
    const found = [...new Set(Object.values(outputs).map((t) => t.trim()))].filter(Boolean)
    if (found.length > 0) topicsByCategory[cat.id] = found
    else fillError.value = 'Claude hat keine Themen geliefert. Bitte erneut versuchen.'
  }

  function cancelFill(): void {
    fillController?.abort()
  }

  function undoFill(): void {
    const id = category.value.id
    const previous = beforeFill[id]
    if (!previous) return
    valuesByCategory[id] = previous
    beforeFill[id] = undefined
    selectedByCategory[id] = 'instant'
  }

  /* ---------- Verlauf / Favoriten ---------- */

  function snapshot(): SavedPrompt {
    return {
      id: newId(),
      categoryId: category.value.id,
      title: (primaryText.value.split('\n')[0] ?? '').slice(0, 120),
      outputs: { ...outputs.value },
      values: JSON.parse(JSON.stringify(values.value)) as Values,
      source: activeTab.value.source,
      stock: activeTab.value.source === 'turbo' ? stock.value : undefined,
      createdAt: Date.now(),
    }
  }

  function restore(entry: SavedPrompt): void {
    const target = getCategory(entry.categoryId)
    if (!target) return
    categoryId.value = target.id
    valuesByCategory[target.id] = withDefaults(
      target,
      JSON.parse(JSON.stringify(entry.values)) as Values,
    )
    if (entry.source === 'instant') {
      selectedByCategory[target.id] = 'instant'
      return
    }
    // Batch- und Turbo-Ergebnisse lassen sich nicht aus den Werten neu ableiten:
    // die gespeicherte Ausgabe wird deshalb als eigene Variante gezeigt.
    turboByCategory[target.id] = {
      variants: [{ label: 'Gespeichert', outputs: { ...entry.outputs } }],
      stock: entry.stock,
      usage: { inputTokens: 0, outputTokens: 0 },
      warnings: [],
      model: '',
    }
    selectedByCategory[target.id] = 'turbo:0'
  }

  /* ---------- Turbo ---------- */

  async function loadStatus(): Promise<void> {
    try {
      const status = await api<{
        aiConfigured: boolean
        model: string
        listenConfigured: boolean
      }>('api/status')
      aiConfigured.value = status.aiConfigured
      model.value = status.model
      listenConfigured.value = status.listenConfigured
    } catch {
      aiConfigured.value = false
    }
  }

  async function runTurbo(): Promise<void> {
    if (busy.value) return
    const cat = category.value
    if (!hasInstantContent()) {
      error.value = 'Erst ein Motiv oder eine Idee eingeben.'
      return
    }
    // Gesperrte Ausgaben gehen nicht durch das Modell. Stand beim Absenden festhalten,
    // damit Änderungen während der Anfrage nicht in das Ergebnis geraten.
    const draft = instant.value
    const fixed: Outputs = {}
    for (const o of outputSpecs.value) if (o.locked) fixed[o.key] = draft[o.key] ?? ''
    const request: GenerateRequest = {
      categoryId: cat.id,
      system: cat.ai.system,
      brief: makeBrief(cat, values.value, draft),
      outputs: outputSpecs.value
        .filter((o) => !o.locked)
        .map((o) => ({ key: o.key, label: o.label, limit: o.limit })),
      variantCount: library.doc.settings.variantCount,
      stockSeller: cat.stockSeller === true && stockSeller.value,
    }
    if (cat.id === VIDEO_CATEGORY && referenceImage.value) {
      request.image = { mediaType: referenceImage.value.mediaType, data: referenceImage.value.data }
    }

    busy.value = true
    error.value = ''
    controller = new AbortController()
    try {
      const result = await api<GenerateResponse>('api/ai/generate', {
        method: 'POST',
        body: request,
        timeoutMs: 180_000,
        signal: controller.signal,
      })
      turboByCategory[cat.id] = {
        ...result,
        variants: result.variants.map((v) => ({ ...v, outputs: { ...v.outputs, ...fixed } })),
      }
      selectedByCategory[cat.id] = 'turbo:0'
      if (categoryId.value === cat.id) library.pushHistory(snapshot())
    } catch (err) {
      error.value = (err as Error).message
    } finally {
      busy.value = false
      controller = undefined
    }
  }

  function hasInstantContent(): boolean {
    const spec = outputSpecs.value.find((o) => o.primary) ?? outputSpecs.value[0]
    return spec !== undefined && (instant.value[spec.key] ?? '').trim() !== ''
  }

  function cancelTurbo(): void {
    controller?.abort()
  }

  watch(
    [categoryId, valuesByCategory],
    () => writeDraft({ categoryId: categoryId.value, values: { ...valuesByCategory } }),
    { deep: true },
  )

  return {
    categoryId,
    category,
    values,
    instant,
    batchVariants,
    turbo,
    tabs,
    activeKey,
    activeTab,
    outputs,
    outputSpecs,
    primaryText,
    hasContent,
    stock,
    stockSeller,
    busy,
    error,
    aiConfigured,
    model,
    focusedField,
    referenceImage,
    listenConfigured,
    listening,
    song,
    songError,
    topic,
    topics,
    filling,
    fillError,
    canUndoFill,
    fillFromTopic,
    suggestTopics,
    cancelFill,
    undoFill,
    analyzeSong,
    cancelSong,
    undoSong,
    applyGalleryHandoff,
    clearReferenceImage,
    selectCategory,
    setValue,
    applyValues,
    applyTemplate,
    resetCategory,
    selectVariant,
    insertBlock,
    snapshot,
    restore,
    loadStatus,
    runTurbo,
    cancelTurbo,
  }
})
