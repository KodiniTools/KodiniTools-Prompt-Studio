import { describe, expect, it } from 'vitest'
import { categories, getCategory, validateCategory } from '../../src/categories'
import { blenderMajor, isVertical, parseFps } from '../../src/categories/blender-animation'
import { defaultValues, makeBrief, resolveLimit } from '../../src/categories/helpers'
import { cleanForSpeech, parsePronunciations } from '../../src/categories/text-to-speech'
import type { CategoryDef, Values } from '../../src/types'

function cat(id: string): CategoryDef {
  const c = getCategory(id)
  if (!c) throw new Error(`Kategorie ${id} fehlt`)
  return c
}

function values(id: string, patch: Values = {}): Values {
  return { ...defaultValues(cat(id)), ...patch }
}

describe('Registry', () => {
  it('lädt die Kategorien in fester Reihenfolge', () => {
    expect(categories.map((c) => c.id)).toEqual([
      'stock-photo',
      'video-motion',
      'blender-animation',
      'suno-music',
      'text-to-speech',
      'coding-xml',
      'text-writing',
      'universal',
    ])
  })

  it('jede Kategorie ist gültig, rein und liefert alle Ausgabe-Keys', () => {
    for (const c of categories) {
      expect(() => validateCategory(c)).not.toThrow()
      const v = defaultValues(c)
      const first = c.build(v)
      expect(c.build(v)).toEqual(first)
      for (const o of c.outputs) expect(typeof first[o.key]).toBe('string')
      expect(c.ai.system.length).toBeGreaterThan(50)
    }
  })

  it('lehnt doppelte Feld-IDs und ungültige Ausgabe-Keys ab', () => {
    const base = cat('universal')
    expect(() => validateCategory({ ...base, fields: [...base.fields, base.fields[0]!] })).toThrow(
      /doppelt/,
    )
    expect(() => validateCategory({ ...base, outputs: [{ key: 'Bad Key', label: 'x' }] })).toThrow(
      /Ausgabe-Key/,
    )
  })
})

describe('Stock & KI-Foto', () => {
  const c = cat('stock-photo')

  it('bleibt leer ohne Motiv', () => {
    expect(c.build(values('stock-photo', { subject: '' })).prompt).toBe('')
  })

  it('baut Prompt mit Motiv, Copy Space, Seitenverhältnis und Stock-Zusätzen', () => {
    const out = c.build(
      values('stock-photo', {
        subject: 'carpenter sanding an oak table',
        copySpace: 'links',
        aspect: '16:9',
      }),
    )
    expect(out.prompt).toMatch(/^carpenter sanding an oak table, photorealistic photograph/)
    expect(out.prompt).toContain('generous empty copy space on the left')
    expect(out.prompt).toMatch(/Aspect ratio 16:9\.$/)
    expect(out.prompt).not.toMatch(/,\s*,|\.\./)
    expect(out.negative).toContain('logos')
  })

  it('lässt Stock-Zusätze weg, wenn der Schalter aus ist', () => {
    const out = c.build(values('stock-photo', { subject: 'a cat', stockSafe: false }))
    expect(out.prompt).not.toContain('commercial stock photography')
    expect(out.negative).not.toContain('logos')
  })

  it('Batch liefert 5 unterschiedliche Varianten, die erste entspricht dem Sofort-Prompt', () => {
    const v = values('stock-photo', { subject: 'a cat on a sofa', lighting: 'eigenes Licht' })
    const batch = c.batch?.(v) ?? []
    expect(batch).toHaveLength(5)
    expect(new Set(batch.map((b) => b.outputs.prompt)).size).toBe(5)
    expect(batch[0]?.outputs).toEqual(c.build(v))
    expect(c.batch?.(values('stock-photo', { subject: '' }))).toEqual([])
  })
})

describe('Video & Motion', () => {
  const c = cat('video-motion')

  it('beschreibt Start- und End-Frame als durchgehenden Übergang', () => {
    const out = c.build(
      values('video-motion', {
        subject: 'a fisherman on a boat',
        action: 'pulls in a net',
        camera: 'dolly in',
        intensity: 4,
        startFrame: 'wide view of the lake',
        endFrame: 'close-up of his hands',
      }),
    )
    expect(out.prompt).toContain('Camera: dolly in, dynamic motion.')
    expect(out.prompt).toContain('Starts on: wide view of the lake.')
    expect(out.prompt).toContain('Ends on: close-up of his hands.')
    expect(out.prompt).toContain('smooth transition')
  })

  it('LTX für die Bildergalerie: ohne Dauer, mit Ton, ohne Negative Prompt, Limit 1500', () => {
    const v = values('video-motion', {
      tool: 'LTX-2.5 (Bildergalerie)',
      subject: 'a lighthouse at dusk',
      action: 'waves crash against the rocks',
      camera: 'dolly in',
      audio: 'waves, distant seagulls',
    })
    const out = c.build(v)
    expect(out.prompt).toMatch(/^a lighthouse at dusk, waves crash against the rocks\./)
    expect(out.prompt).toContain('The camera performs a dolly in with gentle motion.')
    expect(out.prompt).toContain('Audio: waves, distant seagulls.')
    expect(out.prompt).not.toContain('Duration')
    expect(out.negative).toBe('')
    expect(resolveLimit(c.outputs[0]!, v)).toBe(1500)
  })

  it('Wan für die Bildergalerie: Negative Prompt bleibt, Ton fällt weg', () => {
    const out = c.build(
      values('video-motion', {
        tool: 'Wan 2.2 (Bildergalerie)',
        subject: 'a fox',
        action: 'runs through snow',
        audio: 'crunching snow',
      }),
    )
    expect(out.prompt).toContain('Static camera, gentle motion within the frame.')
    expect(out.prompt).not.toContain('Audio')
    expect(out.negative).toContain('morphing')
  })

  it('Kling bleibt unverändert mit Dauer und ohne Limit', () => {
    const v = values('video-motion', { subject: 'a fox', action: 'runs through snow' })
    expect(c.build(v).prompt).toContain('Duration: 5 seconds.')
    expect(resolveLimit(c.outputs[0]!, v)).toBeUndefined()
  })

  it('kommt ohne Frames aus', () => {
    const out = c.build(values('video-motion', { subject: 'a fox', action: 'runs through snow' }))
    expect(out.prompt).toMatch(/^a fox, runs through snow\./)
    expect(out.prompt).not.toContain('Starts on')
  })
})

describe('Musik & Songwriting', () => {
  const c = cat('suno-music')

  it('trennt Style-Prompt und Lyrics mit Metatags', () => {
    const out = c.build(
      values('suno-music', {
        genres: ['Hard Rock', 'Balkan Sevdah'],
        bpm: 96,
        title: 'Rijeka',
        structure: [
          { tag: '[Intro]', text: '' },
          { tag: '[Verse 1]', text: 'Line one\nLine two' },
          { tag: '[Guitar Solo]', text: '' },
        ],
      }),
    )
    expect(out.style).toMatch(/^Hard Rock \/ Balkan Sevdah, 96 BPM/)
    expect(out.style).not.toContain('Rijeka')
    expect(out.lyrics).toBe('[Intro]\n\n[Verse 1]\nLine one\nLine two\n\n[Guitar Solo]')
    expect(out.title).toBe('Rijeka')
  })

  it('Instrumental: keine Gesangsangabe, nur Tags', () => {
    const out = c.build(
      values('suno-music', {
        language: 'Instrumental',
        structure: [{ tag: '[Intro]', text: 'la la' }],
      }),
    )
    expect(out.style).toContain('instrumental')
    expect(out.style).not.toContain('vocals')
    expect(out.lyrics).toBe('[Intro]')
  })

  it('stellt die eigene Musikbeschreibung einzeilig an den Anfang des Style-Prompts', () => {
    const out = c.build(
      values('suno-music', { description: 'Ruhiger Anfang.\n\nGrosser Refrain mit Chor.' }),
    )
    expect(out.style).toMatch(/^Ruhiger Anfang, Grosser Refrain mit Chor, Classic Rock, 110 BPM/)
  })

  it('übernimmt eigene Lyrics Zeichen für Zeichen statt des Gerüsts', () => {
    const own = '  [Verse 1]\nZeile  eins,,\n\n\nzeile zwei \n'
    expect(c.build(values('suno-music', { ownLyrics: own })).lyrics).toBe(own)
    expect(c.build(values('suno-music', { ownLyrics: ' \n ' })).lyrics).toMatch(/^\[Intro\]/)
    expect(
      c.build(values('suno-music', { ownLyrics: own, language: 'Instrumental' })).lyrics,
    ).toMatch(/^\[Intro\]/)
  })

  it('sperrt Lyrics nur bei eigenem Text, aktivem Schalter und mit Gesang', () => {
    const locked = (patch: Values) => c.lockedOutputs?.(values('suno-music', patch))
    expect(locked({})).toEqual([])
    expect(locked({ ownLyrics: 'la' })).toEqual(['lyrics'])
    expect(locked({ structure: [{ tag: '[Verse]', text: 'la' }] })).toEqual(['lyrics'])
    expect(locked({ ownLyrics: 'la', keepLyrics: false })).toEqual([])
    expect(locked({ ownLyrics: 'la', language: 'Instrumental' })).toEqual([])
  })

  it('Auftrag nennt gesperrte Lyrics genau einmal, als fertigen Text', () => {
    const v = values('suno-music', { ownLyrics: '[Verse]\nMeine Zeile', description: 'ruhig' })
    const brief = makeBrief(c, v, c.build(v))
    expect(brief.split('Meine Zeile')).toHaveLength(2)
    expect(brief.indexOf('Meine Zeile')).toBeGreaterThan(brief.indexOf('# Final text'))
    expect(brief).toContain('- Eigene Musikbeschreibung: ruhig')
    expect(brief).not.toContain('Lyrics-Gerüst')
    const open = values('suno-music')
    expect(makeBrief(c, open, c.build(open))).not.toContain('# Final text')
  })

  it('Style-Limit folgt der Auswahl 200/1000', () => {
    const style = c.outputs.find((o) => o.key === 'style')!
    expect(resolveLimit(style, values('suno-music'))).toBe(1000)
    expect(resolveLimit(style, values('suno-music', { styleLimit: '200' }))).toBe(200)
    expect(resolveLimit(style, values('suno-music', { styleLimit: 'abc' }))).toBe(1000)
  })
})

describe('Coding & Architektur', () => {
  const c = cat('coding-xml')

  it('erzeugt XML-Blöcke und nummeriert Anforderungen', () => {
    const out = c.build(
      values('coding-xml', {
        taskType: 'Bugfix',
        goal: 'Upload bricht bei 2 GB ab.',
        requirements: '- Limit prüfen\n2) Fehlermeldung zeigen',
        acceptance: 'Upload mit 2 GB läuft durch',
      }),
    )
    expect(out.prompt).toContain('<auftrag typ="Bugfix">\nUpload bricht bei 2 GB ab.\n</auftrag>')
    expect(out.prompt).toContain(
      '<anforderungen>\n1. Limit prüfen\n2. Fehlermeldung zeigen\n</anforderungen>',
    )
    expect(out.prompt).toContain('<tech_stack>')
    expect(out.prompt).toContain(
      '<akzeptanzkriterien>\n- Upload mit 2 GB läuft durch\n</akzeptanzkriterien>',
    )
  })

  it('lässt leere Blöcke weg und bleibt ohne Ziel leer', () => {
    expect(c.build(values('coding-xml')).prompt).toBe('')
    const out = c.build(values('coding-xml', { goal: 'X', constraints: [], stack: [] }))
    expect(out.prompt).not.toContain('<constraints>')
    expect(out.prompt).not.toContain('<kontext>')
  })
})

describe('Universal & Meta', () => {
  const c = cat('universal')

  it('gliedert die Idee und wechselt die Überschriften mit der Sprache', () => {
    const de = c.build(values('universal', { idea: 'Newsletter schreiben', role: 'Texter' }))
    expect(de.prompt).toContain('# Rolle\nDu bist Texter.')
    expect(de.prompt).toContain('# Aufgabe\nNewsletter schreiben')
    const en = c.build(values('universal', { idea: 'Write a newsletter', language: 'English' }))
    expect(en.prompt).toContain('# Task\nWrite a newsletter')
    expect(en.prompt).not.toContain('# Rolle')
  })
})

describe('makeBrief', () => {
  it('enthält gesetzte Parameter und den Entwurf, aber keine leeren Felder', () => {
    const c = cat('stock-photo')
    const v = values('stock-photo', { subject: 'a red bicycle', palette: '' })
    const brief = makeBrief(c, v, c.build(v))
    expect(brief).toContain('- Hauptmotiv: a red bicycle')
    expect(brief).toContain('(key: prompt)')
    expect(brief).not.toContain('- Farbpalette:')
  })
})

describe('Texte & Content', () => {
  const c = cat('text-writing')

  it('bleibt leer ohne Thema', () => {
    expect(c.build(values('text-writing')).prompt).toBe('')
  })

  it('baut mit den Standardwerten einen gegliederten deutschen Prompt', () => {
    const out = c.build(values('text-writing', { topic: 'MP3 in WAV umwandeln' })).prompt!
    expect(out).toMatch(
      /^# Rolle\nDu bist eine erfahrene Fachperson für das Format „Blogartikel“\./,
    )
    expect(out).toContain('Thema: MP3 in WAV umwandeln')
    expect(out).toContain('Ton: sachlich, freundlich')
    expect(out).toContain('Länge: rund 600 Wörter')
    expect(out).toContain('Abschnitte mit Zwischenüberschriften') // Formregel der Textart
    expect(out).toContain('- Erfinde keine Fakten, Zahlen, Zitate oder Quellen')
    expect(out).not.toContain('# SEO')
    expect(out).not.toContain('# Material')
    expect(out).not.toMatch(/\n{3,}/)
    expect(out.endsWith('frag nach, bevor du schreibst.')).toBe(true)
  })

  it('nimmt Zielgruppe, Kernaussagen, Keywords, CTA und Fassungen auf', () => {
    const out = c.build(
      values('text-writing', {
        topic: 'Neues Tool',
        textType: 'LinkedIn-Post',
        audience: 'Podcaster',
        points: '- schnell\n2. kostenlos',
        keywords: 'audio konverter, mp3; wav',
        cta: 'Jetzt testen',
        variants: 3,
      }),
    ).prompt!
    expect(out).toContain('Die ersten zwei Zeilen müssen zum Weiterlesen bewegen')
    expect(out).toContain('# Zielgruppe\nPodcaster')
    expect(out).toContain('- schnell\n- kostenlos')
    expect(out).toContain('Haupt-Keyword: audio konverter\nWeitere Keywords: mp3, wav')
    expect(out).toContain('Der Text führt zu dieser Handlung: Jetzt testen')
    expect(out).toContain('Liefere 3 deutlich unterschiedliche Fassungen')
  })

  it('übersetzt bekannte Auswahlwerte für einen englischen Prompt, eigene bleiben stehen', () => {
    const out = c.build(
      values('text-writing', {
        topic: 'Launch',
        promptLanguage: 'English',
        textType: 'Analyse',
        tone: ['kritisch', 'trocken'],
        language: 'English (UK)',
      }),
    ).prompt!
    expect(out).toMatch(/^# Role\nYou are an experienced specialist in the format “analysis”\./)
    expect(out).toContain('Tone: critical, trocken')
    expect(out).toContain('Open with the key finding.')
    expect(out).toContain('Language of the text: English (UK)')
    expect(out).toContain('- Do not invent facts, figures, quotes or sources')
    expect(out).not.toMatch(/Rolle|Aufgabe|Länge/)
  })

  it('kommt mit eigener Textart und leeren Listen zurecht', () => {
    const out = c.build(
      values('text-writing', {
        topic: 'x',
        textType: 'Grusskarte',
        role: 'Werbetexterin',
        tone: [],
        elements: [],
        quality: [],
        address: '',
        length: '',
        language: '',
      }),
    ).prompt!
    expect(out).toContain('Du bist Werbetexterin.')
    expect(out).toContain('Textart: Grusskarte')
    for (const heading of ['Ton und Stil', 'Form und Aufbau', 'Qualitätsregeln', 'Umfang'])
      expect(out).not.toContain(`# ${heading}`)
  })

  it('jede angebotene Textart hat eine Formregel in beiden Sprachen', () => {
    const field = c.fields.find((f) => f.id === 'textType')
    if (field?.type !== 'combo') throw new Error('Feld textType fehlt')
    for (const option of field.options) {
      const german = c.build(values('text-writing', { topic: 'x', textType: option })).prompt!
      const english = c.build(
        values('text-writing', { topic: 'x', textType: option, promptLanguage: 'English' }),
      ).prompt!
      expect(german, option).toContain('# Form und Aufbau')
      expect(english, option).toContain('# Form and structure')
    }
  })
})

describe('Sprache & Voiceover', () => {
  const c = cat('text-to-speech')
  const text =
    '# Titel\n\nErster **wichtiger** Absatz mit KodiniTools.\n- Punkt eins\n\nZweiter Absatz & Schluss.'

  it('bleibt leer ohne Text', () => {
    expect(c.build(values('text-to-speech'))).toEqual({ prompt: '', script: '' })
  })

  it('bereinigt Markdown und trennt Absätze', () => {
    expect(cleanForSpeech(text)).toEqual([
      'Titel',
      'Erster wichtiger Absatz mit KodiniTools. Punkt eins',
      'Zweiter Absatz & Schluss.',
    ])
    expect(cleanForSpeech('  \n\n ')).toEqual([])
  })

  it('liest Aussprache-Zeilen in mehreren Schreibweisen', () => {
    expect(parsePronunciations('A = a\nB → b\n- C: c\nohne Trenner\n= leer')).toEqual([
      { word: 'A', say: 'a' },
      { word: 'B', say: 'b' },
      { word: 'C', say: 'c' },
    ])
  })

  it('schreibt die Stimm-Anweisung englisch mit allen gesetzten Parametern', () => {
    const out = c.build(
      values('text-to-speech', {
        text,
        emphasis: 'wichtiger',
        pronunciation: 'KodiniTools = Kodini Tuhls',
        accent: 'Wien',
        duration: '30 Sekunden',
        pace: 2,
      }),
    )
    expect(out.prompt).toMatch(/^Voice: female, middle-aged; warm, clear\n/)
    expect(out.prompt).toContain('Use case: explainer video voiceover')
    expect(out.prompt).toContain('Tone: calm, friendly')
    expect(out.prompt).toContain('Pacing: slow and deliberate')
    expect(out.prompt).toContain('Language: German, accent: Wien')
    expect(out.prompt).toContain('Stress these words: wichtiger.')
    expect(out.prompt).not.toContain('Kodini Tuhls') // steht bereits im Sprechtext
    expect(out.prompt).toContain('Target length: 30 Sekunden')
    expect(out.prompt).not.toContain('Avoid:')
  })

  it('ElevenLabs v3: Ton-Tag, [pause], ersetzte Aussprache und Betonung in Grossbuchstaben', () => {
    const out = c.build(
      values('text-to-speech', {
        text,
        emphasis: 'wichtiger',
        pronunciation: 'KodiniTools = Kodini Tuhls',
      }),
    )
    expect(out.script).toBe(
      '[calm] Titel\n\n[pause]\n\nErster WICHTIGER Absatz mit Kodini Tuhls. Punkt eins\n\n[pause]\n\nZweiter Absatz & Schluss.',
    )
  })

  it('ElevenLabs v2 nutzt break-Tags, ohne Pausen bleiben nur Leerzeilen', () => {
    const target = 'ElevenLabs v2 / Multilingual'
    expect(c.build(values('text-to-speech', { text, target })).script).toContain(
      'Titel <break time="0.8s" />\n\nErster',
    )
    const plain = c.build(values('text-to-speech', { text, target, pauses: false })).script!
    expect(plain).not.toContain('<break')
    expect(plain.split('\n\n')).toHaveLength(3)
  })

  it('SSML ist wohlgeformt, maskiert Sonderzeichen und verschachtelt sub in emphasis', () => {
    const out = c.build(
      values('text-to-speech', {
        text: 'A & B < C mit KodiniTools.\n\nEnde "hier".',
        target: 'SSML (Azure, Google Cloud, Polly)',
        emphasis: 'kodinitools',
        pronunciation: 'KodiniTools = Kodini "Tuhls"',
        pace: 4,
      }),
    )
    expect(out.script).toBe(
      [
        '<speak>',
        '<prosody rate="fast">',
        '<p>A &amp; B &lt; C mit <emphasis level="moderate"><sub alias="Kodini &quot;Tuhls&quot;">KodiniTools</sub></emphasis>.</p>',
        '<break time="700ms"/>',
        '<p>Ende &quot;hier&quot;.</p>',
        '</prosody>',
        '</speak>',
      ].join('\n'),
    )
    expect(out.prompt).not.toContain('Pronunciation:')
  })

  it('reiner Text: keine Markierungen, Betonung nur in der Anweisung, Teilwörter bleiben', () => {
    const out = c.build(
      values('text-to-speech', {
        text: 'Der Ton und die Tonne.',
        target: 'OpenAI TTS (Instructions)',
        emphasis: 'Ton',
        pronunciation: 'Ton = Tohn',
      }),
    )
    expect(out.script).toBe('Der Tohn und die Tonne.')
    expect(out.prompt).toContain('Stress these words: Ton.')
  })

  it('kommt mit Sonderzeichen in Betonungswörtern und leeren Listen zurecht', () => {
    const out = c.build(
      values('text-to-speech', {
        text: 'C++ (neu) ist da.',
        emphasis: 'C++, (neu), ',
        tone: [],
        timbre: [],
        gender: '',
        age: '',
        pace: 99,
      }),
    )
    expect(out.script).toBe('C++ (NEU) ist da.')
    expect(out.prompt).not.toContain('Voice:')
    expect(out.prompt).not.toContain('Tone:')
    expect(out.prompt).toContain('Pacing: very fast')
  })
})

describe('Musik: Genre-Vorlagen', () => {
  const c = cat('suno-music')
  const field = (id: string) => {
    const f = c.fields.find((x) => x.id === id)
    if (!f || (f.type !== 'chips' && f.type !== 'combo')) throw new Error(`Feld ${id} fehlt`)
    return f
  }

  it('bietet die gewünschten Genres an, jedes genau einmal', () => {
    const genres = field('genres').options
    for (const wanted of ['House', 'Techno', 'Reggae', 'Indie Rock', 'Indie Pop', 'Classic Rock'])
      expect(genres).toContain(wanted)
    expect(new Set(genres).size).toBe(genres.length)
    expect(c.templates!.length).toBeGreaterThanOrEqual(50)
    expect(new Set(c.templates!.map((t) => t.label)).size).toBe(c.templates!.length)
  })

  it('jede Vorlage nutzt nur bekannte Felder, Optionen und ein Tempo im Reglerbereich', () => {
    const bpm = c.fields.find((f) => f.id === 'bpm')
    if (bpm?.type !== 'slider') throw new Error('Feld bpm fehlt')
    const ids = new Set(c.fields.map((f) => f.id))
    for (const t of c.templates!) {
      for (const key of Object.keys(t.values)) expect(ids.has(key), `${t.label}: ${key}`).toBe(true)
      for (const id of ['genres', 'instruments', 'traits', 'emotions']) {
        const chosen = t.values[id] as string[]
        expect(chosen.length, `${t.label}: ${id}`).toBeGreaterThan(0)
        for (const value of chosen)
          expect(field(id).options, `${t.label}: ${value}`).toContain(value)
      }
      expect(field('vocals').options).toContain(t.values.vocals)
      expect(field('production').options).toContain(t.values.production)
      const tempo = t.values.bpm as number
      expect(tempo).toBeGreaterThanOrEqual(bpm.min)
      expect(tempo).toBeLessThanOrEqual(bpm.max)
      expect((tempo - bpm.min) % bpm.step, `${t.label}: BPM-Raster`).toBe(0)
    }
  })

  it('eine Vorlage ergibt einen stimmigen Style-Prompt innerhalb des Limits', () => {
    const style = c.outputs.find((o) => o.key === 'style')!
    for (const t of c.templates!) {
      const v = values('suno-music', t.values)
      const out = c.build(v).style!
      expect(out.startsWith(`${t.label}, ${String(t.values.bpm)} BPM`), t.label).toBe(true)
      expect(out.length, t.label).toBeLessThanOrEqual(resolveLimit(style, v)!)
      expect(out, t.label).not.toMatch(/,\s*,/)
    }
    const house = c.templates!.find((t) => t.label === 'House')!
    const out = c.build(values('suno-music', house.values)).style!
    expect(out).toContain('four-on-the-floor kick')
    expect(out).not.toContain('electric guitar')
  })

  it('bisherige Auswahlwerte bleiben erhalten', () => {
    expect(field('instruments').options).toEqual(
      expect.arrayContaining(['saz', 'tamburica', 'Hammond organ', 'synth pads']),
    )
    expect(field('vocals').options).toContain('male and female duet')
    expect(field('production').options).toContain('70s vintage tape sound')
  })
})

describe('Blender-Animation', () => {
  const c = cat('blender-animation')
  const build = (patch: Values = {}) =>
    c.build(values('blender-animation', { idea: 'goldenes Logo', ...patch })).prompt!

  it('bleibt leer ohne Motiv', () => {
    expect(c.build(values('blender-animation')).prompt).toBe('')
  })

  it('verlangt standardmässig ein Skript und rechnet Dauer in Bilder um', () => {
    const out = build({ duration: 5, fps: '24' })
    expect(out).toMatch(/^# Task\nWrite one complete Python script \(bpy\).*Blender 5\.3\.\n/)
    expect(out).toContain('# Scene\ngoldenes Logo')
    expect(out).toContain('5 seconds at 24 fps = 120 frames')
    expect(out).toContain('Return the script in a single code block')
    expect(out).toContain('Plan a clear sequence')
    expect(out).not.toContain('Seamless loop')
    expect(out).not.toContain('# My files')
    expect(out).not.toMatch(/\n{3,}|false|undefined/)
  })

  it('MCP-Modus: Claude baut direkt in Blender statt ein Skript zu liefern', () => {
    const out = build({ mode: 'Claude steuert Blender direkt (MCP)' })
    expect(out).toContain('through the connected Blender tools')
    expect(out).not.toContain('single code block')
  })

  it('Schleife: Schlusspose liegt ein Bild hinter dem letzten gerenderten', () => {
    const out = build({ duration: 4, fps: '25', loop: true })
    expect(out).toContain('key the closing pose on frame 101 and render only up to frame 100')
    expect(out).toContain('Plan one continuous movement')
    expect(out).not.toContain('resting final pose.')
  })

  it('nennt nur die API-Regeln der gewählten Blender-Version', () => {
    const modern = build({ version: '5.2 LTS' })
    expect(modern).toContain('media_type to "VIDEO" before file_format = "FFMPEG"')
    expect(modern).toContain('action_get_channelbag_for_slot')
    expect(modern).not.toContain('BLENDER_EEVEE_NEXT')
    const legacy = build({ version: 'Blender 4.5 LTS' })
    expect(legacy).toContain('in Blender 4.5 LTS.')
    expect(legacy).toContain('BLENDER_EEVEE_NEXT')
    expect(legacy).not.toContain('compositing_node_group')
    const unknown = build({ version: '' })
    expect(unknown).toContain('Check bpy.app.version')
    expect(unknown).toContain('BLENDER_EEVEE_NEXT')
    expect(unknown).toContain('compositing_node_group')
    expect(build({ output: 'PNG sequence' })).toContain('media_type to "IMAGE"')
  })

  it('nummeriert den Ablauf und lässt Zeitangaben stehen', () => {
    const out = build({
      timeline: '- 0-1.5 s: Logo fällt\n\n1.5 s: Licht\n2. Ruhe',
      assets: 'C:\\logo.svg',
    })
    expect(out).toContain('# Timeline\n1. 0-1.5 s: Logo fällt\n2. 1.5 s: Licht\n3. Ruhe')
    expect(out).toContain('# My files\n- C:\\logo.svg')
  })

  it('liest Version und Bildrate aus freien Eingaben', () => {
    expect(blenderMajor('Blender 5.2')).toBe(5)
    expect(blenderMajor('4.5 LTS')).toBe(4)
    expect(blenderMajor('neueste')).toBeNull()
    expect(parseFps('29,97 fps')).toBe(29.97)
    for (const bad of ['', 'schnell', '0']) expect(parseFps(bad)).toBe(30)
  })

  it('Vorlagen nutzen nur bekannte Optionen und setzen alle dieselben Felder ausser Motiv', () => {
    const keys = Object.keys(c.templates![0]!.values)
    for (const t of c.templates!) {
      expect(Object.keys(t.values), t.label).toEqual(keys)
      for (const [id, value] of Object.entries(t.values)) {
        const field = c.fields.find((f) => f.id === id)
        if (!field) throw new Error(`${t.label}: Feld ${id} fehlt`)
        if (field.type === 'combo') expect(field.options, t.label).toContain(value)
        if (field.type === 'chips')
          for (const v of value as string[]) expect(field.options, t.label).toContain(v)
      }
    }
    expect(keys).not.toContain('idea')
    for (const own of ['timeline', 'principle', 'labels']) expect(keys).not.toContain(own)
  })

  it('Erklärvideo: Wirkungskette, Techniken und Beschriftungen stehen im Auftrag', () => {
    const out = build({
      principle: 'Hebel ziehen\nSeilzug spannt',
      labels: 'Seilzug\nBremsbacke',
      techniques: ['labels with leader lines'],
    })
    expect(out).toContain('should understand: Hebel ziehen; Seilzug spannt')
    expect(out).toContain('spelled exactly like this: "Seilzug", "Bremsbacke".')
    expect(out).toContain('Show it with: labels with leader lines')
    expect(out).toContain('The mechanism must work correctly')
    expect(build()).not.toContain('# How it works')
  })

  it('Hochformat bekommt den Hinweis auf verdeckte Bereiche, Querformat nicht', () => {
    expect(build({ format: '1080 × 1920 (9:16)' })).toContain('Vertical video')
    expect(build()).not.toContain('Vertical video')
    expect(isVertical('9:16')).toBe(true)
    for (const f of ['1080 × 1080 (1:1)', '1080 × 1350 (4:5)', '16:9', '']) {
      expect(isVertical(f), f).toBe(false)
    }
  })

  it('hält den System-Prompt innerhalb des Server-Limits', () => {
    expect(c.ai.system.length).toBeLessThanOrEqual(8000)
  })
})
