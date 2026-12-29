<script setup lang="ts">
import { computed } from 'vue'
import { notify } from '../lib/notice'
import { useStudioStore } from '../stores/studio'

const studio = useStudioStore()
const autofill = computed(() => studio.category.autofill)
const choice = computed(() => autofill.value?.choice)
const working = computed(() => studio.filling !== null)

async function fill(topic?: string): Promise<void> {
  if (topic !== undefined) studio.topic = topic
  if (await studio.fillFromTopic())
    notify('Fertig ausgefüllt. Der Auftrag steht rechts zum Kopieren bereit.', 4500)
}
</script>

<template>
  <section
    v-if="autofill"
    class="border-accent bg-panel space-y-3 rounded-md border p-3"
    aria-label="Thema"
  >
    <div>
      <label class="label" for="topic">Thema</label>
      <input
        id="topic"
        v-model="studio.topic"
        class="field"
        type="text"
        maxlength="300"
        :placeholder="autofill.placeholder"
        @keydown.enter.exact.prevent="studio.aiConfigured && !working && fill()"
      />
    </div>

    <div v-if="choice" class="flex flex-wrap gap-1.5" role="group" :aria-label="choice.label">
      <button
        v-for="option in choice.options"
        :key="option.value"
        type="button"
        class="chip"
        :aria-pressed="studio.values[choice.field] === option.value"
        @click="studio.setValue(choice.field, option.value)"
      >
        {{ option.label }}
      </button>
    </div>

    <div class="flex flex-wrap items-center gap-2">
      <template v-if="working">
        <p class="min-w-0 flex-1" aria-live="polite">
          {{ studio.filling === 'topics' ? 'Claude sucht Themen …' : 'Claude füllt alles aus …' }}
        </p>
        <button type="button" class="btn" @click="studio.cancelFill()">Abbrechen</button>
      </template>
      <template v-else>
        <button
          type="button"
          class="btn btn-accent"
          :disabled="!studio.aiConfigured"
          @click="fill()"
        >
          Claude füllt alles aus
        </button>
        <button
          type="button"
          class="btn"
          :disabled="!studio.aiConfigured"
          @click="studio.suggestTopics()"
        >
          Themen vorschlagen
        </button>
        <button
          v-if="studio.canUndoFill"
          type="button"
          class="btn btn-quiet"
          title="Felder auf den Stand vor dem Ausfüllen zurücksetzen"
          @click="studio.undoFill()"
        >
          Rückgängig
        </button>
      </template>
    </div>

    <div v-if="studio.topics.length > 0 && !working" class="flex flex-wrap gap-1.5">
      <button
        v-for="topic in studio.topics"
        :key="topic"
        type="button"
        class="chip"
        :title="`„${topic}“ übernehmen und alles ausfüllen`"
        @click="fill(topic)"
      >
        {{ topic }}
      </button>
    </div>

    <p v-if="studio.fillError" class="text-bad text-xs" role="alert">{{ studio.fillError }}</p>
    <p v-if="!studio.aiConfigured" class="text-faint text-xs">
      Aus: ANTHROPIC_API_KEY fehlt in der .env.
    </p>
    <p v-else class="text-faint text-xs">
      Ein Stichwort genügt. Ohne Thema wählt Claude selbst eines. Alle Felder unten werden
      ausgefüllt, du kannst sie danach ändern.
    </p>
  </section>
</template>
