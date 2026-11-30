<script setup lang="ts">
import { computed, ref } from 'vue'
import type { SavedPrompt } from '../../shared/schema'
import { getCategory } from '../categories'
import { buildExport, downloadFile, exportFileName, type ExportFormat } from '../lib/export'
import { notify } from '../lib/notice'
import { copyText, formatDate } from '../lib/text'
import { sendResultMessage, sendToTextEditor } from '../lib/textEditor'
import { useLibraryStore } from '../stores/library'
import { useStudioStore } from '../stores/studio'

defineEmits<{ close: [] }>()

const studio = useStudioStore()
const library = useLibraryStore()

const tab = ref<'favorites' | 'history'>('favorites')
const query = ref('')
const confirmClear = ref(false)

const entries = computed(() => {
  const source = tab.value === 'favorites' ? library.doc.favorites : library.doc.history
  const q = query.value.trim().toLowerCase()
  if (q === '') return source
  return source.filter((e) =>
    Object.values(e.outputs).some((text) => text.toLowerCase().includes(q)),
  )
})

function categoryLabel(entry: SavedPrompt): string {
  return getCategory(entry.categoryId)?.label ?? entry.categoryId
}

function mainText(entry: SavedPrompt): string {
  const category = getCategory(entry.categoryId)
  const key = category?.outputs.find((o) => o.primary)?.key ?? category?.outputs[0]?.key
  return (key ? entry.outputs[key] : undefined) ?? Object.values(entry.outputs)[0] ?? ''
}

async function copy(entry: SavedPrompt): Promise<void> {
  if (await copyText(mainText(entry))) notify('Kopiert')
}

/** Übergibt einen gespeicherten Prompt an den Text-Editor (KI-Panel). */
function sendToEditor(entry: SavedPrompt): void {
  const result = sendToTextEditor(mainText(entry), entry.title)
  notify(sendResultMessage(result), result === 'blocked' ? 4000 : undefined)
}

/** Lädt alle Einträge der aktuellen Liste herunter (bei aktiver Suche nur die Treffer). */
function download(format: ExportFormat): void {
  if (entries.value.length === 0) return
  try {
    const { content, mime } = buildExport(entries.value, format)
    const scope = tab.value === 'favorites' ? 'favoriten' : 'verlauf'
    downloadFile(exportFileName(scope, format), content, mime)
    notify(`${entries.value.length} Prompts als ${format.toUpperCase()} gespeichert`)
  } catch (err) {
    notify(`Download fehlgeschlagen: ${(err as Error).message}`, 5000)
  }
}

function clearHistory(): void {
  if (!confirmClear.value) {
    confirmClear.value = true
    setTimeout(() => (confirmClear.value = false), 4000)
    return
  }
  library.clearHistory()
  confirmClear.value = false
}
</script>

<template>
  <aside
    class="border-line bg-panel fixed top-0 right-0 z-20 flex h-full w-[min(520px,100vw)] flex-col border-l shadow-2xl"
    aria-label="Favoriten und Verlauf"
  >
    <header class="border-line flex items-center gap-2 border-b px-4 py-2.5">
      <button
        type="button"
        class="chip"
        :aria-pressed="tab === 'favorites'"
        @click="tab = 'favorites'"
      >
        Favoriten ({{ library.doc.favorites.length }})
      </button>
      <button type="button" class="chip" :aria-pressed="tab === 'history'" @click="tab = 'history'">
        Verlauf ({{ library.doc.history.length }})
      </button>
      <button type="button" class="btn btn-quiet ml-auto" @click="$emit('close')">
        Schliessen
      </button>
    </header>

    <div class="flex gap-2 px-4 py-2.5">
      <input
        v-model="query"
        class="field"
        type="search"
        placeholder="Suchen …"
        aria-label="Suchen"
      />
      <button
        v-if="tab === 'history' && library.doc.history.length > 0"
        type="button"
        class="btn"
        :class="{ '!border-bad !text-bad': confirmClear }"
        @click="clearHistory"
      >
        {{ confirmClear ? 'Wirklich leeren?' : 'Leeren' }}
      </button>
    </div>

    <div v-if="entries.length > 0" class="flex items-center gap-1.5 px-4 pb-2.5">
      <span class="text-faint text-xs">
        {{ query.trim() ? `${entries.length} Treffer` : `Alle ${entries.length}` }} herunterladen:
      </span>
      <button
        type="button"
        class="btn"
        title="Reiner Text. Seitenvorschub zwischen den Prompts, keine Schriftgrösse."
        @click="download('txt')"
      >
        TXT
      </button>
      <button
        type="button"
        class="btn"
        title="Für Word, LibreOffice, WordPad: Schriftgrösse 12, ein Prompt pro Seite."
        @click="download('rtf')"
      >
        Word (RTF)
      </button>
      <button
        type="button"
        class="btn"
        title="Tabelle für Excel/LibreOffice: eine Zeile pro Prompt, Spalten für Titel, Prompt und Negative Prompt."
        @click="download('csv')"
      >
        CSV (Excel)
      </button>
    </div>

    <ul class="scroll flex-1 space-y-2 px-4 pb-4">
      <li v-for="entry in entries" :key="entry.id" class="border-line rounded-md border p-2.5">
        <div class="text-faint mb-1 flex items-center gap-2 text-xs">
          <span class="text-accent">{{ categoryLabel(entry) }}</span>
          <span>{{
            entry.source === 'turbo' ? 'Turbo' : entry.source === 'batch' ? 'Batch' : 'Sofort'
          }}</span>
          <span class="ml-auto">{{ formatDate(entry.createdAt) }}</span>
        </div>
        <p class="line-clamp-3 font-mono text-xs break-words whitespace-pre-wrap">
          {{ mainText(entry) }}
        </p>
        <div class="mt-2 flex gap-1.5">
          <button type="button" class="btn" @click="(studio.restore(entry), $emit('close'))">
            Laden
          </button>
          <button type="button" class="btn" @click="copy(entry)">Kopieren</button>
          <button
            type="button"
            class="btn"
            title="Prompt im Text-Editor (KI) als Anweisung öffnen"
            @click="sendToEditor(entry)"
          >
            An Texteditor-KI
          </button>
          <button
            v-if="tab === 'favorites'"
            type="button"
            class="btn btn-quiet ml-auto"
            @click="library.removeFavorite(entry.id)"
          >
            Entfernen
          </button>
        </div>
      </li>
      <li v-if="entries.length === 0" class="text-faint py-6 text-center text-xs">
        {{
          query
            ? 'Keine Treffer.'
            : tab === 'favorites'
              ? 'Noch keine Favoriten. Der Stern in der Vorschau speichert den aktuellen Prompt.'
              : 'Der Verlauf füllt sich beim Kopieren und bei jedem Turbo-Lauf.'
        }}
      </li>
    </ul>
  </aside>
</template>
