<script setup lang="ts">
import { ref } from 'vue'
import { notify } from '../lib/notice'
import { useStudioStore } from '../stores/studio'

const studio = useStudioStore()
const input = ref<HTMLInputElement | null>(null)

async function onFile(event: Event): Promise<void> {
  const target = event.target as HTMLInputElement
  const file = target.files?.[0]
  target.value = '' // dieselbe Datei erneut wählbar machen
  if (!file) return
  if (await studio.analyzeSong(file))
    notify('Felder aus dem Song gefüllt. Kurz prüfen, dann „Mit Claude verfeinern“', 4500)
}
</script>

<template>
  <section
    class="border-line bg-panel space-y-2 rounded-md border p-3"
    aria-label="Song als Vorlage"
  >
    <div class="flex items-center gap-3">
      <p class="min-w-0 flex-1 truncate" aria-live="polite">
        <template v-if="studio.listening">Gemini hört den Song an …</template>
        <template v-else-if="studio.song">{{ studio.song.name }}</template>
        <template v-else>Song als Vorlage</template>
      </p>
      <button
        v-if="studio.listening"
        type="button"
        class="btn shrink-0"
        @click="studio.cancelSong()"
      >
        Abbrechen
      </button>
      <template v-else>
        <button
          v-if="studio.song"
          type="button"
          class="btn btn-quiet shrink-0"
          title="Felder auf den Stand vor dem Song zurücksetzen"
          @click="studio.undoSong()"
        >
          Rückgängig
        </button>
        <button
          type="button"
          class="btn shrink-0"
          :disabled="!studio.listenConfigured"
          @click="input?.click()"
        >
          MP3 hochladen
        </button>
      </template>
      <input
        ref="input"
        class="hidden"
        type="file"
        accept="audio/mpeg,.mp3"
        aria-label="MP3-Datei"
        @change="onFile"
      />
    </div>
    <p v-if="studio.songError" class="text-bad text-xs" role="alert">{{ studio.songError }}</p>
    <p v-if="!studio.listenConfigured" class="text-faint text-xs">
      Aus: GEMINI_API_KEY fehlt in der .env.
    </p>
    <p v-else class="text-faint text-xs">
      Die Datei geht zur Analyse an Google Gemini. Beschreibung, Genre, Tempo und Klang werden
      ausgefüllt, deine Lyrics bleiben unverändert. Tempo und Tonart sind geschätzt.
    </p>
  </section>
</template>
