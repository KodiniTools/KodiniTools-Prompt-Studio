import type { CategoryDef, Values } from '../types'
import { bool, lines, list, num, str } from './helpers'

/**
 * Text zu Sprache: zwei Ausgaben.
 * - `prompt`: Stimm-Anweisung auf Englisch (Voice Design, Instructions-Feld, Style-Prompt).
 * - `script`: der Sprechtext, bereinigt und mit Pausen/Betonung in der Syntax des Zieldienstes.
 *
 * Annahmen zur Syntax der Dienste (bei Änderungen hier anpassen):
 * - ElevenLabs v3: Audio-Tags in eckigen Klammern, z. B. [pause], [calm].
 * - ElevenLabs v2: <break time="0.8s" /> (höchstens 3 Sekunden).
 * - SSML (Azure, Google Cloud, Amazon Polly): <speak>, <break>, <prosody>, <emphasis>, <sub>.
 * - OpenAI TTS, Gemini TTS und andere: reiner Text, die Steuerung liegt in der Stimm-Anweisung.
 */
type Pair = readonly [de: string, en: string]

const TARGETS = {
  eleven3: 'ElevenLabs v3 (Audio-Tags)',
  eleven2: 'ElevenLabs v2 / Multilingual',
  openai: 'OpenAI TTS (Instructions)',
  gemini: 'Gemini TTS',
  ssml: 'SSML (Azure, Google Cloud, Polly)',
  plain: 'beliebiger Dienst (reiner Text)',
} as const

const USE_CASES: readonly Pair[] = [
  ['Voiceover für Erklärvideo', 'explainer video voiceover'],
  ['Tutorial / Anleitung', 'tutorial narration'],
  ['Werbespot', 'commercial'],
  ['Social-Media-Clip', 'short social media clip'],
  ['Podcast-Intro', 'podcast intro'],
  ['Hörbuch / Erzählung', 'audiobook narration'],
  ['Dokumentation', 'documentary narration'],
  ['Nachrichten', 'news read'],
  ['Telefonansage', 'phone system announcement'],
  ['E-Learning', 'e-learning narration'],
  ['Meditation / Entspannung', 'guided meditation'],
  ['Figur / Dialog', 'character voice'],
]

const GENDERS: readonly Pair[] = [
  ['weiblich', 'female'],
  ['männlich', 'male'],
  ['neutral', 'gender-neutral'],
]

const AGES: readonly Pair[] = [
  ['jung (20–30)', 'young adult'],
  ['mittel (30–50)', 'middle-aged'],
  ['reif (50+)', 'mature'],
]

const TIMBRES: readonly Pair[] = [
  ['warm', 'warm'],
  ['klar', 'clear'],
  ['tief', 'deep'],
  ['hell', 'bright'],
  ['weich', 'soft'],
  ['kräftig', 'strong'],
  ['rau', 'raspy'],
  ['samtig', 'velvety'],
  ['natürlich, unaufgeregt', 'natural and unforced'],
]

const TONES: readonly Pair[] = [
  ['ruhig', 'calm'],
  ['freundlich', 'friendly'],
  ['sachlich', 'matter-of-fact'],
  ['begeistert', 'excited'],
  ['seriös', 'serious'],
  ['vertrauensvoll', 'reassuring'],
  ['eindringlich', 'urgent'],
  ['dramatisch', 'dramatic'],
  ['humorvoll', 'playful'],
  ['beruhigend', 'soothing'],
  ['geheimnisvoll', 'mysterious'],
  ['motivierend', 'motivating'],
]

const LANGUAGES: readonly Pair[] = [
  ['Deutsch', 'German'],
  ['Deutsch (Schweizer Hochdeutsch)', 'German (Swiss Standard German)'],
  ['Deutsch (Österreich)', 'German (Austrian)'],
  ['English (US)', 'English (US)'],
  ['English (UK)', 'English (UK)'],
  ['Hrvatski', 'Croatian'],
  ['Bosanski', 'Bosnian'],
  ['Français', 'French'],
  ['Italiano', 'Italian'],
  ['Español', 'Spanish'],
]

const PACES = [
  { de: 'sehr langsam', en: 'very slow, with long pauses', ssml: 'x-slow' },
  { de: 'langsam', en: 'slow and deliberate', ssml: 'slow' },
  { de: 'normal', en: 'moderate, natural conversational pace', ssml: 'medium' },
  { de: 'zügig', en: 'brisk', ssml: 'fast' },
  { de: 'sehr schnell', en: 'very fast', ssml: 'x-fast' },
] as const

const DICTIONARY = new Map<string, string>(
  [USE_CASES, GENDERS, AGES, TIMBRES, TONES, LANGUAGES].flat().map(([d, e]) => [d, e]),
)
const en = (value: string): string => DICTIONARY.get(value) ?? value
const de = (pairs: readonly Pair[]): string[] => pairs.map((p) => p[0])

function pace(values: Values): (typeof PACES)[number] {
  const index = Math.min(PACES.length, Math.max(1, Math.round(num(values, 'pace', 3)))) - 1
  return PACES[index] ?? PACES[2]
}

/** „Wort = Aussprache“ pro Zeile; auch „Wort → Aussprache“ und „Wort: Aussprache“. */
export function parsePronunciations(text: string): Array<{ word: string; say: string }> {
  const result: Array<{ word: string; say: string }> = []
  for (const line of lines(text)) {
    const match = /^(.+?)\s*(?:=|→|->|:)\s*(.+)$/.exec(line)
    const word = match?.[1]?.trim() ?? ''
    const say = match?.[2]?.trim() ?? ''
    if (word !== '' && say !== '') result.push({ word, say })
  }
  return result
}

/** Entfernt Markdown und Aufzählungszeichen, die ein Sprachmodell sonst mitlesen würde. */
export function cleanForSpeech(text: string): string[] {
  return text
    .replace(/\r\n?/g, '\n')
    .split(/\n\s*\n/)
    .map((paragraph) =>
      paragraph
        .split('\n')
        .map((line) =>
          line
            .replace(/^\s*#{1,6}\s+/, '')
            .replace(/^\s*(?:[-*•]|\d+[.)])\s+/, '')
            .replace(/(\*\*|__|\*|_|`)(?=\S)(.+?)(?<=\S)\1/g, '$2')
            .replace(/\[([^\]]+)\]\((?:[^)]+)\)/g, '$1')
            .trim(),
        )
        .filter((line) => line !== '')
        .join(' ')
        .replace(/\s{2,}/g, ' '),
    )
    .filter((paragraph) => paragraph !== '')
}

function escapeXml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

type Markup = 'ssml' | 'caps' | 'none'

/**
 * Ersetzt Aussprache-Wörter und markiert Betonungen in einem Durchgang, damit eine
 * Ersetzung nie in bereits eingefügtes Markup greift.
 */
function applyWords(
  text: string,
  pronunciations: ReadonlyArray<{ word: string; say: string }>,
  emphasis: readonly string[],
  markup: Markup,
): string {
  const say = new Map(pronunciations.map((p) => [p.word.toLowerCase(), p.say]))
  const stressed = new Set(markup === 'none' ? [] : emphasis.map((w) => w.toLowerCase()))
  const words = [...new Set([...say.keys(), ...stressed])].sort((a, b) => b.length - a.length)
  if (words.length === 0) return markup === 'ssml' ? escapeXml(text) : text

  const pattern = new RegExp(
    `(?<![\\p{L}\\p{N}])(${words.map(escapeRegExp).join('|')})(?![\\p{L}\\p{N}])`,
    'giu',
  )
  let out = ''
  let last = 0
  for (const match of text.matchAll(pattern)) {
    const found = match[0]
    const key = found.toLowerCase()
    const between = text.slice(last, match.index)
    out += markup === 'ssml' ? escapeXml(between) : between
    last = match.index + found.length

    const alias = say.get(key)
    if (markup === 'ssml') {
      const inner = alias
        ? `<sub alias="${escapeXml(alias)}">${escapeXml(found)}</sub>`
        : escapeXml(found)
      out += stressed.has(key) ? `<emphasis level="moderate">${inner}</emphasis>` : inner
    } else {
      const spoken = alias ?? found
      out += stressed.has(key) ? spoken.toUpperCase() : spoken
    }
  }
  const rest = text.slice(last)
  return out + (markup === 'ssml' ? escapeXml(rest) : rest)
}

function buildScript(values: Values): string {
  const paragraphs = cleanForSpeech(str(values, 'text'))
  if (paragraphs.length === 0) return ''

  const target = str(values, 'target')
  const pauses = bool(values, 'pauses')
  const pronunciations = parsePronunciations(str(values, 'pronunciation'))
  const emphasis = str(values, 'emphasis')
    .split(/[,;\n]/)
    .map((w) => w.trim())
    .filter(Boolean)
  const tone = list(values, 'tone')[0]

  if (target === TARGETS.ssml) {
    const body = paragraphs
      .map((p) => `<p>${applyWords(p, pronunciations, emphasis, 'ssml')}</p>`)
      .join(pauses ? '\n<break time="700ms"/>\n' : '\n')
    return `<speak>\n<prosody rate="${pace(values).ssml}">\n${body}\n</prosody>\n</speak>`
  }
  if (target === TARGETS.eleven3) {
    const body = paragraphs
      .map((p) => applyWords(p, pronunciations, emphasis, 'caps'))
      .join(pauses ? '\n\n[pause]\n\n' : '\n\n')
    return tone ? `[${en(tone)}] ${body}` : body
  }
  if (target === TARGETS.eleven2) {
    return paragraphs
      .map((p) => applyWords(p, pronunciations, emphasis, 'caps'))
      .join(pauses ? ' <break time="0.8s" />\n\n' : '\n\n')
  }
  // Reiner Text: Absätze bleiben als Leerzeile, Betonung steht in der Stimm-Anweisung.
  return paragraphs.map((p) => applyWords(p, pronunciations, emphasis, 'none')).join('\n\n')
}

function buildDirection(values: Values): string {
  const voice = [en(str(values, 'gender')), en(str(values, 'age'))].filter(Boolean).join(', ')
  const timbre = list(values, 'timbre').map(en).join(', ')
  const emphasis = str(values, 'emphasis')
    .split(/[,;\n]/)
    .map((w) => w.trim())
    .filter(Boolean)
  const accent = str(values, 'accent')
  const language = en(str(values, 'language'))

  const delivery = [
    bool(values, 'pauses') ? 'Pause briefly between paragraphs and breathe naturally.' : '',
    emphasis.length > 0 ? `Stress these words: ${emphasis.join(', ')}.` : '',
    'Read numbers, dates and abbreviations the way a native speaker would say them.',
  ]
    .filter(Boolean)
    .join(' ')

  const rows: Array<[string, string]> = [
    ['Voice', [voice, timbre].filter(Boolean).join('; ')],
    ['Use case', en(str(values, 'useCase'))],
    ['Tone', list(values, 'tone').map(en).join(', ')],
    ['Pacing', pace(values).en],
    ['Language', [language, accent && `accent: ${accent}`].filter(Boolean).join(', ')],
    ['Delivery', delivery],
    // Die Aussprache steht nicht hier: Sie ist im Sprechtext schon umgesetzt (ersetzt oder als <sub>).
    ['Target length', str(values, 'duration')],
    ['Character', str(values, 'character')],
    ['Avoid', lines(str(values, 'avoid')).join('; ')],
  ]
  return rows
    .filter(([, value]) => value !== '')
    .map(([label, value]) => `${label}: ${value}`)
    .join('\n')
}

const category: CategoryDef = {
  id: 'text-to-speech',
  label: 'Sprache & Voiceover',
  description: 'Text zu Sprache – Stimm-Anweisung und Sprechtext getrennt',
  order: 35,
  fields: [
    {
      id: 'text',
      type: 'textarea',
      label: 'Text, der gesprochen wird',
      rows: 6,
      placeholder: 'Text einfügen. Leerzeilen trennen Absätze und werden zu Pausen.',
    },
    {
      id: 'target',
      type: 'combo',
      label: 'Zieldienst',
      half: true,
      default: TARGETS.eleven3,
      options: Object.values(TARGETS),
      hint: 'Bestimmt die Schreibweise von Pausen und Betonung.',
    },
    {
      id: 'useCase',
      type: 'combo',
      label: 'Einsatz',
      half: true,
      default: 'Voiceover für Erklärvideo',
      options: de(USE_CASES),
    },
    {
      id: 'gender',
      type: 'combo',
      label: 'Stimme',
      half: true,
      default: 'weiblich',
      options: de(GENDERS),
    },
    {
      id: 'age',
      type: 'combo',
      label: 'Alter',
      half: true,
      default: 'mittel (30–50)',
      options: de(AGES),
    },
    {
      id: 'timbre',
      type: 'chips',
      label: 'Klang',
      default: ['warm', 'klar'],
      options: de(TIMBRES),
    },
    {
      id: 'tone',
      type: 'chips',
      label: 'Ton / Emotion',
      default: ['ruhig', 'freundlich'],
      options: de(TONES),
      hint: 'Der erste Ton wird bei ElevenLabs v3 als Audio-Tag vorangestellt.',
    },
    {
      id: 'pace',
      type: 'slider',
      label: 'Sprechtempo',
      min: 1,
      max: 5,
      step: 1,
      default: 3,
      format: (n) => PACES[Math.min(5, Math.max(1, Math.round(n))) - 1]?.de ?? '',
    },
    {
      id: 'language',
      type: 'combo',
      label: 'Sprache',
      half: true,
      default: 'Deutsch',
      options: de(LANGUAGES),
    },
    {
      id: 'accent',
      type: 'text',
      label: 'Akzent / Dialekt',
      half: true,
      placeholder: 'optional, z. B. leichter Wiener Einschlag',
    },
    {
      id: 'pauses',
      type: 'toggle',
      label: 'Pausen zwischen Absätzen markieren',
      default: true,
    },
    {
      id: 'emphasis',
      type: 'text',
      label: 'Betonen',
      placeholder: 'Wörter mit Komma getrennt',
    },
    {
      id: 'pronunciation',
      type: 'textarea',
      label: 'Aussprache',
      rows: 2,
      placeholder: 'Eine Zeile pro Wort: KodiniTools = Kodini Tuhls',
    },
    {
      id: 'duration',
      type: 'text',
      label: 'Ziel-Länge',
      half: true,
      placeholder: 'z. B. 30 Sekunden',
    },
    {
      id: 'character',
      type: 'text',
      label: 'Figur / Persona',
      half: true,
      placeholder: 'optional, z. B. geduldige Lehrerin',
    },
    {
      id: 'avoid',
      type: 'textarea',
      label: 'Vermeiden',
      rows: 2,
      placeholder: 'z. B. Werbestimme, übertriebene Betonung',
    },
  ],
  outputs: [
    { key: 'prompt', label: 'Stimm-Anweisung', primary: true },
    { key: 'script', label: 'Sprechtext' },
  ],
  build: (values) => {
    const script = buildScript(values)
    if (script === '') return { prompt: '', script: '' }
    return { prompt: buildDirection(values), script }
  },
  ai: {
    system: [
      'You prepare material for text-to-speech services. You return two outputs: "prompt" is the voice direction, "script" is the text to be spoken.',
      'Voice direction: write it in English as short labelled lines (Voice, Use case, Tone, Pacing, Language, Delivery, and where relevant Target length, Character, Avoid). Describe how it should sound in concrete terms a voice model can act on; keep every parameter the user set.',
      'Script: keep the language and the meaning of the user’s text. Rewrite it for the ear: short sentences, one idea per sentence, numbers, dates, units and abbreviations written the way they are spoken, no markdown, no headings, no bullet characters. Do not add facts.',
      'Use only the markup of the target service named in the parameters: ElevenLabs v3 takes audio tags in square brackets such as [pause] or [calm]; ElevenLabs v2 takes <break time="0.8s" /> with at most 3 seconds; SSML targets take a complete <speak> document with <break>, <prosody>, <emphasis> and <sub>; all other targets take plain text with blank lines between paragraphs. Use markup sparingly. Apply the user’s pronunciation rules inside the script (respelled, or as <sub> in SSML), not in the voice direction.',
      'If a target length is given, fit the script to it at roughly 150 spoken words per minute, adjusted for the pacing.',
      'Variants should differ in delivery or phrasing for the ear, not in content.',
    ].join('\n'),
  },
}

export default category
