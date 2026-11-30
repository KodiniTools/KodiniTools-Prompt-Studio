import { describe, expect, it } from 'vitest'
import type { SavedPrompt } from '../../shared/schema'
import { categories } from '../../src/categories'
import {
  buildCsv,
  buildExport,
  buildRtf,
  buildTxt,
  csvField,
  escapeRtf,
  exportFileName,
  toExportEntry,
} from '../../src/lib/export'

const category = categories[0]!
const firstKey = category.outputs[0]!.key

function saved(overrides: Partial<SavedPrompt> = {}): SavedPrompt {
  return {
    id: 'a',
    categoryId: category.id,
    title: '',
    outputs: { [firstKey]: 'Ein Prompt mit Umlaut ä' },
    values: {},
    source: 'instant',
    createdAt: 0,
    ...overrides,
  }
}

const fixedDate = (): string => 'DATUM'

describe('toExportEntry', () => {
  it('nutzt die Beschriftungen der Kategorie und lässt leere Ausgaben weg', () => {
    const entry = toExportEntry(
      saved({ outputs: { [firstKey]: ' Text ', leer: '   ' } }),
      fixedDate,
    )
    expect(entry.heading).toBe(`${category.label} · Sofort · DATUM`)
    expect(entry.parts).toEqual([{ label: category.outputs[0]!.label, text: 'Text' }])
  })

  it('behält Ausgaben unbekannter Kategorien und hängt Stock-Daten an', () => {
    const entry = toExportEntry(
      saved({
        categoryId: 'gibt-es-nicht',
        outputs: { prompt: 'P' },
        source: 'turbo',
        stock: {
          title: 'Titel',
          keywords: [
            { keyword: 'eins', weight: 9 },
            { keyword: 'zwei', weight: 5 },
          ],
        },
      }),
      fixedDate,
    )
    expect(entry.heading).toBe('gibt-es-nicht · Turbo · DATUM')
    expect(entry.parts).toEqual([
      { label: 'prompt', text: 'P' },
      { label: 'Stock-Titel', text: 'Titel' },
      { label: 'Keywords (2)', text: 'eins, zwei' },
    ])
  })

  it('entfernt Seitenvorschübe aus dem Inhalt', () => {
    const entry = toExportEntry(saved({ outputs: { [firstKey]: 'a\fb\r\nc' } }), fixedDate)
    expect(entry.parts[0]!.text).toBe('ab\nc')
  })
})

describe('buildTxt', () => {
  const entries = [saved(), saved({ id: 'b' }), saved({ id: 'c' })].map((e) =>
    toExportEntry(e, fixedDate),
  )

  it('trennt Prompts mit genau einem Seitenvorschub, keinem am Ende', () => {
    const txt = buildTxt(entries)
    expect(txt.split('\f')).toHaveLength(3)
    expect(txt.endsWith('\f')).toBe(false)
    expect(txt).toContain('Prompt 2 von 3')
  })

  it('schreibt durchgehend CRLF', () => {
    expect(buildTxt(entries).replace(/\r\n/g, '')).not.toMatch(/[\r\n]/)
  })

  it('liefert für eine leere Liste nur ein Zeilenende', () => {
    expect(buildTxt([])).toBe('\r\n')
  })
})

describe('RTF', () => {
  it('maskiert Sonderzeichen, Umlaute, Emoji und Zeilenumbrüche', () => {
    expect(escapeRtf('a\\b{c}')).toBe('a\\\\b\\{c\\}')
    expect(escapeRtf('ä')).toBe('\\u228?')
    expect(escapeRtf('😀')).toBe('\\u-10179?\\u-8704?')
    expect(escapeRtf('x\ny')).toBe('x\\line\ny')
  })

  it('setzt Schriftgrösse 12 und einen Seitenumbruch zwischen den Prompts', () => {
    const rtf = buildRtf([saved(), saved({ id: 'b' })].map((e) => toExportEntry(e, fixedDate)))
    expect(rtf.startsWith('{\\rtf1')).toBe(true)
    expect(rtf).toContain('\\fs24')
    expect(rtf.match(/\\page\b/g)).toHaveLength(1)
    expect(rtf.trimEnd().endsWith('}')).toBe(true)
    // Nur ASCII: unabhängig von der Zeichenkodierung des Lesers.
    expect([...rtf].every((char) => char.charCodeAt(0) < 128)).toBe(true)
  })

  it('bleibt bei geschweiften Klammern im Inhalt ausgeglichen', () => {
    const rtf = buildRtf([toExportEntry(saved({ outputs: { [firstKey]: '}{ {{x' } }), fixedDate)])
    const unescaped = rtf.replace(/\\[\\{}]/g, '')
    expect(unescaped.split('{').length).toBe(unescaped.split('}').length)
  })
})

describe('buildExport und Dateiname', () => {
  it('stellt der TXT-Datei ein BOM voran und wählt den passenden Typ', () => {
    const txt = buildExport([saved()], 'txt')
    expect(txt.content.charCodeAt(0)).toBe(0xfeff)
    expect(txt.mime).toBe('text/plain;charset=utf-8')
    expect(txt.content).toContain('Umlaut ä')
    expect(buildExport([saved()], 'rtf').mime).toBe('application/rtf')
  })

  it('bildet den Dateinamen aus Liste, Datum und Format', () => {
    expect(exportFileName('favoriten', 'rtf', new Date(2026, 10, 8))).toBe(
      'prompt-studio-favoriten-2026-11-08.rtf',
    )
  })
})

describe('buildCsv', () => {
  it('maskiert Felder nur bei Trenner, Quote oder Umbruch', () => {
    expect(csvField('einfach')).toBe('einfach')
    expect(csvField('a;b')).toBe('"a;b"')
    expect(csvField('er sagte "hi"')).toBe('"er sagte ""hi"""')
    expect(csvField('zwei\nZeilen')).toBe('"zwei\nZeilen"')
  })

  it('schreibt Kopfzeile, Nr und eine Spalte je Ausgabe-Label', () => {
    const entries = [
      toExportEntry(saved({ title: 'Erster', outputs: { [firstKey]: 'Prompt; A' } }), fixedDate),
      toExportEntry(saved({ outputs: { [firstKey]: 'Prompt B', extra: 'Zusatz' } }), fixedDate),
    ]
    const lines = buildCsv(entries).split('\r\n')
    const firstLabel = category.outputs[0]!.label
    expect(lines[0]).toBe(`Nr;Kategorie;Quelle;Datum;Titel;${firstLabel};extra`)
    expect(lines[1]).toBe(`1;${category.label};Sofort;DATUM;Erster;"Prompt; A";`)
    expect(lines[2]).toBe(`2;${category.label};Sofort;DATUM;;Prompt B;Zusatz`)
    expect(lines[3]).toBe('')
  })

  it('stellt der CSV-Datei ein BOM voran und setzt den CSV-Typ', () => {
    const csv = buildExport([saved()], 'csv')
    expect(csv.content.charCodeAt(0)).toBe(0xfeff)
    expect(csv.mime).toBe('text/csv;charset=utf-8')
    expect(csv.content).toContain('Umlaut ä')
  })
})
