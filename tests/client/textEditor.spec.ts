import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  HANDOFF_STORAGE_KEY,
  buildHandoffEntry,
  sendResultMessage,
  sendToTextEditor,
  textEditorOpenUrl,
} from '../../src/lib/textEditor'

function fakeStorage(): Storage & { data: Map<string, string> } {
  const data = new Map<string, string>()
  return {
    data,
    get length() {
      return data.size
    },
    clear: () => data.clear(),
    getItem: (k: string) => data.get(k) ?? null,
    key: (i: number) => [...data.keys()][i] ?? null,
    removeItem: (k: string) => void data.delete(k),
    setItem: (k: string, v: string) => void data.set(k, v),
  }
}

afterEach(() => vi.unstubAllGlobals())

describe('buildHandoffEntry', () => {
  it('nutzt den Titel als Namen, sonst die erste Zeile, und markiert den Eintrag als KI-Anweisung', () => {
    const e = buildHandoffEntry('Zeile 1\nZeile 2', 'Mein Titel', 5)
    expect(e).toEqual({
      version: 1,
      source: 'prompt-studio',
      name: 'Mein Titel',
      content: 'Zeile 1\nZeile 2',
      mimeType: 'text/plain',
      sharedAt: 5,
      mode: 'ai-instruction',
    })
    expect(buildHandoffEntry('  Erste Zeile  \nRest', '', 1).name).toBe('Erste Zeile')
    expect(buildHandoffEntry('x'.repeat(100), '', 1).name).toHaveLength(80)
  })
})

describe('textEditorOpenUrl', () => {
  it('haengt source an, mit ? oder &', () => {
    expect(textEditorOpenUrl('/texteditor-ki/app')).toBe('/texteditor-ki/app?source=prompt-studio')
    expect(textEditorOpenUrl('/app?x=1')).toBe('/app?x=1&source=prompt-studio')
  })
})

describe('sendToTextEditor', () => {
  it('legt den Eintrag ab und oeffnet den Editor in einem neuen Tab', () => {
    const storage = fakeStorage()
    const open = vi.fn(() => ({}) as Window)
    vi.stubGlobal('localStorage', storage)
    vi.stubGlobal('window', { open })
    expect(sendToTextEditor('Ein Prompt', 'Titel')).toBe('opened')
    const stored = JSON.parse(storage.data.get(HANDOFF_STORAGE_KEY) ?? 'null')
    expect(stored.content).toBe('Ein Prompt')
    expect(stored.mode).toBe('ai-instruction')
    expect(open).toHaveBeenCalledWith(
      '/texteditor-ki/app?source=prompt-studio',
      '_blank',
      'noopener',
    )
  })

  it('meldet blockierte Popups, laesst den Eintrag aber liegen', () => {
    const storage = fakeStorage()
    vi.stubGlobal('localStorage', storage)
    vi.stubGlobal('window', { open: () => null })
    expect(sendToTextEditor('Prompt')).toBe('blocked')
    expect(storage.data.has(HANDOFF_STORAGE_KEY)).toBe(true)
  })

  it('uebergibt nichts bei leerem Text oder blockiertem Speicher', () => {
    const open = vi.fn()
    vi.stubGlobal('window', { open })
    expect(sendToTextEditor('   ')).toBe('empty')
    vi.stubGlobal('localStorage', {
      setItem: () => {
        throw new Error('blocked')
      },
    })
    expect(sendToTextEditor('Prompt')).toBe('storage')
    expect(open).not.toHaveBeenCalled()
  })

  it('hat fuer jedes Ergebnis eine Meldung', () => {
    for (const r of ['opened', 'blocked', 'empty', 'storage'] as const) {
      expect(sendResultMessage(r)).not.toBe('')
    }
  })
})
