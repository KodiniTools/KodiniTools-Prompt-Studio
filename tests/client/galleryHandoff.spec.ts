// @vitest-environment jsdom
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { emptyStore } from '../../shared/defaults'
import {
  GALLERY_HANDOFF_KEY,
  GALLERY_HANDOFF_MAX_AGE_MS,
  parseGalleryHandoff,
  takeGalleryHandoff,
} from '../../src/lib/galleryHandoff'
import { useStudioStore } from '../../src/stores/studio'

const NOW = 1_800_000_000_000

function entry(patch: Record<string, unknown> = {}) {
  return JSON.stringify({
    version: 1,
    source: 'bildergalerie',
    title: 'Leuchtturm am Abend',
    description: 'A lighthouse on a rocky coast at dusk',
    keywords: ['Leuchtturm', 'Meer'],
    tool: 'LTX-2.5 (Bildergalerie)',
    image: { dataUrl: 'data:image/jpeg;base64,QUJD', width: 1280, height: 853 },
    sharedAt: NOW,
    ...patch,
  })
}

beforeEach(() => {
  localStorage.clear()
  setActivePinia(createPinia())
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('Übernahme aus der Bildergalerie', () => {
  it('liest Bild, Texte und Zieltool', () => {
    const h = parseGalleryHandoff(entry(), NOW + 1000)
    expect(h).toMatchObject({
      title: 'Leuchtturm am Abend',
      tool: 'LTX-2.5 (Bildergalerie)',
      keywords: ['Leuchtturm', 'Meer'],
      image: { mediaType: 'image/jpeg', data: 'QUJD', width: 1280, height: 853 },
    })
  })

  it('verwirft alte, fremde und kaputte Einträge', () => {
    expect(parseGalleryHandoff(entry(), NOW + GALLERY_HANDOFF_MAX_AGE_MS + 1)).toBeNull()
    expect(parseGalleryHandoff(entry({ source: 'anderes-tool' }), NOW)).toBeNull()
    expect(
      parseGalleryHandoff(entry({ image: { dataUrl: 'data:text/html;base64,QUJD' } }), NOW),
    ).toBeNull()
    expect(parseGalleryHandoff('{kaputt', NOW)).toBeNull()
    expect(parseGalleryHandoff(null, NOW)).toBeNull()
  })

  it('liest nur mit ?handoff=bildergalerie und löscht den Eintrag', () => {
    localStorage.setItem(GALLERY_HANDOFF_KEY, entry({ sharedAt: Date.now() }))
    expect(takeGalleryHandoff({ search: '', pathname: '/', hash: '' } as Location)).toBeNull()
    expect(localStorage.getItem(GALLERY_HANDOFF_KEY)).not.toBeNull()
    const h = takeGalleryHandoff({
      search: '?handoff=bildergalerie',
      pathname: '/promptgenerator/',
      hash: '',
    } as Location)
    expect(h?.title).toBe('Leuchtturm am Abend')
    expect(localStorage.getItem(GALLERY_HANDOFF_KEY)).toBeNull()
  })

  it('öffnet Video & Motion und schickt das Bild im Turbo an den Server', async () => {
    let sent: Record<string, unknown> | undefined
    const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      if (url === 'api/ai/generate')
        sent = JSON.parse(String(init?.body)) as Record<string, unknown>
      const body =
        url === 'api/ai/generate'
          ? {
              variants: [{ label: 'A', outputs: { prompt: 'p', negative: '' } }],
              usage: { inputTokens: 1, outputTokens: 1 },
              warnings: [],
              model: 'm',
            }
          : emptyStore()
      return new Response(JSON.stringify(body), { headers: { 'Content-Type': 'application/json' } })
    })
    vi.stubGlobal('fetch', fetchMock)
    const studio = useStudioStore()
    studio.selectCategory('universal')
    studio.applyGalleryHandoff(parseGalleryHandoff(entry(), NOW)!)
    expect(studio.categoryId).toBe('video-motion')
    expect(studio.values.tool).toBe('LTX-2.5 (Bildergalerie)')
    expect(studio.values.subject).toBe('A lighthouse on a rocky coast at dusk')
    expect(studio.referenceImage?.data).toBe('QUJD')

    await studio.runTurbo()
    expect(sent?.image).toEqual({ mediaType: 'image/jpeg', data: 'QUJD' })

    studio.clearReferenceImage()
    await studio.runTurbo()
    expect(sent?.image).toBeUndefined()
  })

  it('schickt das Bild nicht in anderen Kategorien mit', async () => {
    let sent: Record<string, unknown> | undefined
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: RequestInit) => {
        if (url === 'api/ai/generate')
          sent = JSON.parse(String(init?.body)) as Record<string, unknown>
        return new Response(JSON.stringify(emptyStore()), {
          headers: { 'Content-Type': 'application/json' },
        })
      }),
    )
    const studio = useStudioStore()
    studio.applyGalleryHandoff(parseGalleryHandoff(entry(), NOW)!)
    studio.selectCategory('universal')
    studio.setValue('idea', 'etwas')
    await studio.runTurbo()
    expect(sent).toBeDefined()
    expect(sent?.image).toBeUndefined()
  })
})
