import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { generateRequestSchema, type GenerateRequest } from '../../shared/schema'
import { categories, getCategory, validateCategory } from '../../src/categories'
import { defaultValues } from '../../src/categories/helpers'
import { fillRequest, fillToValues, TOPIC_COUNT, topicsRequest } from '../../src/lib/autofill'
import { useStudioStore } from '../../src/stores/studio'
import type { Outputs } from '../../src/types'

const c = getCategory('blender-animation')!

const answer: Outputs = {
  idea: 'Schnitt durch eine Autotür mit Schloss.',
  timeline: '0–4 s: Tür von aussen\n4–12 s: Stellmotor dreht',
  principle: 'Signal kommt an\nStellmotor dreht',
  techniques: '- Labels with leader lines\ncutaway cross-section through the housing',
  labels: 'Stellmotor\nSperrklinke',
  animation: 'technical explainer, mechanism in operation',
  style: 'clean technical explainer look, neutral background, clear color coding',
  materials: 'Stellmotor Blau (#2F6FDE)',
  camera: 'from overview to close-up of the mechanism',
  lens: '',
  lighting: 'three-point lighting with soft area lights',
  effects: '',
  duration: '24 Sekunden',
  loop: 'no',
}

function reply(outputs: Outputs, status = 200) {
  const sent: GenerateRequest[] = []
  const fn = vi.fn(async (_url: string, init?: RequestInit) => {
    sent.push(JSON.parse(String(init?.body)) as GenerateRequest)
    const body =
      status === 200
        ? {
            variants: [{ label: 'a', outputs }],
            usage: { inputTokens: 1, outputTokens: 1 },
            warnings: [],
            model: 'm',
          }
        : { error: 'Claude kaputt' }
    return new Response(JSON.stringify(body), { status })
  })
  vi.stubGlobal('fetch', fn)
  return sent
}

beforeEach(() => {
  setActivePinia(createPinia())
})
afterEach(() => vi.unstubAllGlobals())

describe('Autofill: Anfrage und Antwort', () => {
  it('jede Anfrage besteht die Prüfung des Servers', () => {
    for (const cat of categories.filter((x) => x.autofill)) {
      const v = defaultValues(cat)
      const used = Array.from({ length: 200 }, (_, i) => `Thema ${i} ${'x'.repeat(2000)}`)
      for (const request of [
        fillRequest(cat, v, 'Handbremse', []),
        fillRequest(cat, v, '', used),
        topicsRequest(cat, v, used),
      ])
        expect(generateRequestSchema.safeParse(request).error).toBeUndefined()
    }
  })

  it('nennt Thema, Kanal, Bildformat und die erlaubten Werte', () => {
    const { brief, outputs } = fillRequest(c, defaultValues(c), 'Handbremse', ['Fernbedienung'])
    expect(brief).toContain('# Topic\nHandbremse')
    expect(brief).toContain('Technik einfach erklärt')
    expect(brief).toContain('# Already decided\n1920 × 1080 (16:9)')
    expect(brief).toContain('  - logo reveal')
    expect(brief).not.toContain('Already used')
    expect(outputs.map((o) => o.key)).not.toContain('format')
    expect(fillRequest(c, defaultValues(c), ' ', ['Fernbedienung']).brief).toContain(
      'suggest again\n- Fernbedienung',
    )
  })

  it('wandelt Text in Feldwerte um und fällt bei Unbrauchbarem auf Standardwerte zurück', () => {
    expect(fillToValues(c, answer)).toMatchObject({
      techniques: ['labels with leader lines', 'cutaway cross-section through the housing'],
      lens: '50 mm, everything in focus',
      effects: [],
      duration: 24,
      loop: false,
    })
    expect(fillToValues(c, { duration: '900' })).toEqual({ duration: 60 })
    expect(fillToValues(c, { duration: 'lang', loop: 'Yes' })).toEqual({ duration: 6, loop: true })
    expect(fillToValues(c, { format: 'x', mode: 'x' })).toEqual({})
  })

  it('Registry lehnt unbekannte Felder in autofill ab', () => {
    const autofill = { ...c.autofill!, fields: ['gibtEsNicht'] }
    expect(() => validateCategory({ ...c, autofill })).toThrow(/gibtEsNicht/)
  })
})

describe('Autofill: Studio', () => {
  it('ein Thema genügt für den fertigen Auftrag, Rückgängig stellt alles wieder her', async () => {
    const sent = reply(answer)
    const studio = useStudioStore()
    studio.selectCategory('blender-animation')
    studio.setValue('version', '4.5 LTS')
    const before = JSON.parse(JSON.stringify(studio.values))
    expect(studio.outputs.prompt).toBe('')
    studio.topic = 'Zentralverriegelung'
    expect(await studio.fillFromTopic()).toBe(true)
    expect(sent[0]?.brief).toContain('Zentralverriegelung')
    expect(studio.outputs.prompt).toContain('Schnitt durch eine Autotür')
    expect(studio.outputs.prompt).toContain('"Stellmotor", "Sperrklinke"')
    expect(studio.outputs.prompt).toContain('24 seconds at 30 fps = 720 frames')
    expect(studio.values.version).toBe('4.5 LTS')
    studio.undoFill()
    expect(studio.values).toEqual(before)
    expect(studio.canUndoFill).toBe(false)
  })

  it('schlägt Themen vor und schliesst sie beim nächsten Mal aus', async () => {
    const outputs = Object.fromEntries(
      Array.from({ length: TOPIC_COUNT }, (_, i) => [`topic${i + 1}`, `Thema ${i}`]),
    )
    const sent = reply(outputs)
    const studio = useStudioStore()
    studio.selectCategory('blender-animation')
    await studio.suggestTopics()
    expect(studio.topics).toHaveLength(TOPIC_COUNT)
    expect(studio.values.idea).toBe('')
    await studio.suggestTopics()
    expect(sent[1]?.brief).toContain('- Thema 3')
  })

  it('lässt die Felder bei Fehler oder leerer Antwort unverändert', async () => {
    const studio = useStudioStore()
    studio.selectCategory('blender-animation')
    studio.setValue('idea', 'mein Text')
    reply({}, 502)
    expect(await studio.fillFromTopic()).toBe(false)
    expect(studio.fillError).toBe('Claude kaputt')
    reply({ ...answer, idea: '' })
    expect(await studio.fillFromTopic()).toBe(false)
    expect(studio.values.idea).toBe('mein Text')
    expect(studio.filling).toBeNull()
  })

  it('macht in Kategorien ohne Autofill nichts', async () => {
    const sent = reply(answer)
    const studio = useStudioStore()
    studio.selectCategory('universal')
    expect(await studio.fillFromTopic()).toBe(false)
    await studio.suggestTopics()
    expect(sent).toHaveLength(0)
  })
})
