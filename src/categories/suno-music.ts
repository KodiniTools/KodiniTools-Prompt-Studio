import type { CategoryDef, Values } from '../types'
import { bool, commaJoin, list, num, sections, str } from './helpers'
import {
  EMOTIONS,
  GENRE_PROFILES,
  GENRES,
  INSTRUMENTS,
  PRODUCTIONS,
  TRAITS,
  VOCALS,
} from './tables/suno-genres'

/** Bisherige Auswahlwerte bleiben erhalten, damit gespeicherte Presets weiter passen. */
function merged(first: readonly string[], more: readonly string[]): string[] {
  return [...new Set([...first, ...more])]
}

/** Zeichenlimit des Style-Felds: 200 (ältere Suno-Modelle) oder 1000 (neuere). */
const STYLE_LIMITS = ['1000', '200'] as const

/**
 * Annahme: Lyrics-Limit 5000 Zeichen. Suno hat das Limit je Modell geändert –
 * bei Bedarf hier anpassen.
 */
const LYRICS_LIMIT = 5000

const TAGS = [
  '[Intro]',
  '[Verse]',
  '[Verse 1]',
  '[Verse 2]',
  '[Verse 3]',
  '[Pre-Chorus]',
  '[Chorus]',
  '[Post-Chorus]',
  '[Bridge]',
  '[Guitar Solo]',
  '[Instrumental Break]',
  '[Interlude]',
  '[Breakdown]',
  '[Build]',
  '[Final Chorus]',
  '[Outro]',
  '[End]',
] as const

/** Eigene Lyrics genau wie eingegeben; leer, wenn das Feld nur Leerraum enthält. */
function ownLyrics(values: Values): string {
  const v = values.ownLyrics
  return typeof v === 'string' && v.trim() !== '' ? v : ''
}

function isInstrumental(values: Values): boolean {
  return str(values, 'language') === 'Instrumental'
}

/** Eigener Songtext im Feld „Eigene Lyrics“ oder im Lyrics-Gerüst. */
export function hasOwnLyrics(values: Values): boolean {
  return ownLyrics(values) !== '' || sections(values, 'structure').some((s) => s.text.trim() !== '')
}

/** Freitext auf eine Zeile bringen, damit er in die Komma-Liste des Style-Prompts passt. */
function inline(text: string): string {
  return commaJoin(text.split('\n').map((line) => line.trim().replace(/[.,;\s]+$/, '')))
}

const category: CategoryDef = {
  id: 'suno-music',
  label: 'Musik & Songwriting',
  description: 'Suno AI – Style-Prompt und Lyrics getrennt',
  order: 30,
  fields: [
    { id: 'title', type: 'text', label: 'Songtitel', half: true, placeholder: 'optional' },
    {
      id: 'language',
      type: 'combo',
      label: 'Sprache',
      half: true,
      default: 'English',
      options: ['English', 'Deutsch', 'Hrvatski', 'Bosanski', 'Instrumental'],
    },
    {
      id: 'description',
      type: 'textarea',
      label: 'Eigene Musikbeschreibung',
      rows: 3,
      placeholder: 'z. B. ruhiger Anfang nur mit Klavier, dann grosser Refrain mit Chor',
      hint: 'Steht am Anfang des Style-Prompts. Claude formuliert sie beim Verfeinern aus.',
    },
    {
      id: 'ownLyrics',
      type: 'textarea',
      label: 'Eigene Lyrics',
      rows: 8,
      placeholder: '[Verse 1]\nDein Text …\n\n[Chorus]\nDein Refrain …',
      hint: 'Ersetzt das Lyrics-Gerüst unten. Bei Sprache „Instrumental“ ohne Wirkung.',
      inBrief: () => false, // steht bereits als Lyrics-Ausgabe im Auftrag
    },
    {
      id: 'keepLyrics',
      type: 'toggle',
      label: 'Eigene Lyrics nicht verändern',
      default: true,
      hint: 'Claude verfeinert nur Style-Prompt und Titel. Gilt auch für Text im Lyrics-Gerüst.',
      inBrief: () => false,
    },
    {
      id: 'genres',
      type: 'chips',
      label: 'Genre / Fusion',
      default: ['Classic Rock'],
      options: merged(
        [
          'Classic Rock',
          'Hard Rock',
          'Balkan Sevdah',
          'Folk-Rock',
          'Cinematic',
          'Blues Rock',
          'Southern Rock',
          'Acoustic Ballad',
          'Balkan Brass',
          'Progressive Rock',
          'Heavy Metal',
          'Americana',
          'Orchestral',
          'Singer-Songwriter',
        ],
        GENRES,
      ),
      collapse: 14,
      hint: 'Zwei bis drei Genres ergeben eine Fusion. Die Genre-Vorlage oben setzt passende Instrumente und Stil.',
    },
    {
      id: 'bpm',
      type: 'slider',
      label: 'Tempo',
      half: true,
      min: 50,
      max: 200,
      step: 2,
      default: 110,
      unit: 'BPM',
    },
    {
      id: 'key',
      type: 'combo',
      label: 'Tonart',
      half: true,
      default: '',
      placeholder: 'offen',
      options: [
        'A minor',
        'E minor',
        'D minor',
        'G major',
        'C major',
        'D major',
        'E major',
        'B minor',
      ],
    },
    {
      id: 'instruments',
      type: 'chips',
      label: 'Instrumentierung',
      default: ['electric guitar', 'bass', 'drums'],
      options: merged(
        [
          'electric guitar',
          'acoustic guitar',
          'bass',
          'drums',
          'Hammond organ',
          'piano',
          'strings',
          'accordion',
          'saz',
          'violin',
          'brass section',
          'harmonica',
          'tamburica',
          'clarinet',
          'synth pads',
          'choir',
        ],
        INSTRUMENTS,
      ),
      collapse: 16,
    },
    {
      id: 'traits',
      type: 'chips',
      label: 'Stil-Merkmale',
      default: [],
      options: TRAITS,
      collapse: 10,
      hint: 'Typische Spielweisen und Arrangement-Elemente des Genres.',
    },
    {
      id: 'vocals',
      type: 'combo',
      label: 'Gesangsstil / Stimmfarbe',
      default: 'raspy male vocals',
      options: merged(
        [
          'raspy male vocals',
          'powerful male tenor',
          'deep baritone male vocals',
          'warm female alto',
          'soaring female vocals',
          'melancholic sevdah vocals with ornamentation',
          'gritty rock vocals',
          'soft intimate vocals',
          'male and female duet',
          'gang vocals in the chorus',
        ],
        VOCALS,
      ),
    },
    {
      id: 'emotions',
      type: 'chips',
      label: 'Emotion',
      default: ['nostalgic'],
      options: merged(
        [
          'nostalgic',
          'melancholic',
          'triumphant',
          'defiant',
          'longing',
          'hopeful',
          'bittersweet',
          'dark',
          'euphoric',
          'tender',
          'rebellious',
        ],
        EMOTIONS,
      ),
      collapse: 11,
    },
    {
      id: 'production',
      type: 'combo',
      label: 'Produktions-Qualität',
      default: 'warm analog production, wide stereo mix',
      options: merged(
        [
          'warm analog production, wide stereo mix',
          '70s vintage tape sound',
          'modern polished studio production',
          'raw live-in-the-room recording',
          'big arena sound with reverb',
          'intimate lo-fi recording',
          'epic cinematic mix',
        ],
        PRODUCTIONS,
      ),
    },
    {
      id: 'styleLimit',
      type: 'combo',
      label: 'Limit Style-Prompt',
      half: true,
      default: STYLE_LIMITS[0],
      options: STYLE_LIMITS,
      hint: '200 für ältere Suno-Modelle, 1000 für neuere.',
    },
    {
      id: 'theme',
      type: 'textarea',
      label: 'Thema / Story',
      rows: 2,
      placeholder: 'Worum geht der Song? Nur für den Turbo-Modus (Claude schreibt die Lyrics).',
    },
    {
      id: 'structure',
      type: 'sections',
      label: 'Lyrics-Gerüst',
      tags: TAGS,
      default: [
        { tag: '[Intro]', text: '' },
        { tag: '[Verse 1]', text: '' },
        { tag: '[Chorus]', text: '' },
        { tag: '[Verse 2]', text: '' },
        { tag: '[Chorus]', text: '' },
        { tag: '[Guitar Solo]', text: '' },
        { tag: '[Bridge]', text: '' },
        { tag: '[Chorus]', text: '' },
        { tag: '[Outro]', text: '' },
      ],
      hint: 'Tags stehen allein in einer Zeile, der Text darunter. Gilt nur, wenn „Eigene Lyrics“ leer ist.',
      inBrief: (values) => isInstrumental(values) || ownLyrics(values) === '',
    },
  ],
  outputs: [
    {
      key: 'style',
      label: 'Style-Prompt',
      primary: true,
      limit: (values) => {
        const n = Number(str(values, 'styleLimit'))
        return Number.isInteger(n) && n > 0 ? n : 1000
      },
    },
    { key: 'lyrics', label: 'Lyrics', limit: LYRICS_LIMIT },
    { key: 'title', label: 'Titel' },
  ],
  templateLabel: 'Genre-Vorlage',
  templates: GENRE_PROFILES.map((p) => ({
    label: p.genre,
    group: p.group,
    values: {
      genres: [p.genre],
      bpm: p.bpm,
      instruments: [...p.instruments],
      traits: [...p.traits],
      vocals: p.vocals,
      emotions: [...p.emotions],
      production: p.production,
    },
  })),
  lockedOutputs: (values) => {
    if (!bool(values, 'keepLyrics') || isInstrumental(values)) return []
    return hasOwnLyrics(values) ? ['lyrics'] : []
  },
  build: (values) => {
    const instrumental = isInstrumental(values)
    const language = str(values, 'language')

    const style = commaJoin([
      inline(str(values, 'description')),
      list(values, 'genres').join(' / '),
      `${num(values, 'bpm', 110)} BPM`,
      str(values, 'key'),
      list(values, 'instruments').join(', '),
      list(values, 'traits').join(', '),
      instrumental ? 'instrumental' : str(values, 'vocals'),
      !instrumental && language && language !== 'English' && `sung in ${language}`,
      list(values, 'emotions').join(', '),
      str(values, 'production'),
    ])

    const scaffold = sections(values, 'structure')
      .map((s) => {
        const tag = s.tag.trim()
        const text = instrumental ? '' : s.text.trim()
        return text ? `${tag}\n${text}` : tag
      })
      .filter((block) => block !== '')
      .join('\n\n')
    const lyrics = (instrumental ? '' : ownLyrics(values)) || scaffold

    return { style, lyrics, title: str(values, 'title') }
  },
  ai: {
    system: [
      'You are a songwriter and producer writing for Suno AI.',
      'The "style" output is a comma-separated list of musical descriptors only: genres, tempo, instruments, playing style and arrangement traits, vocal character, mood, production. No song title, no artist names, no lyrics.',
      'If the user gives their own music description ("Eigene Musikbeschreibung", any language), it is the main guide for the "style" output: turn it into precise English descriptors, keep every idea in it, and let it win over the other parameters where they contradict each other.',
      'The "lyrics" output uses Suno metatags, each alone on its own line in square brackets (for example [Intro], [Verse 1], [Chorus], [Guitar Solo], [Outro]), followed by the sung lines. Keep the section order given in the parameters.',
      'Write lyrics in the requested language with natural rhythm and singable lines of similar length; give the chorus a memorable hook that repeats. Instrumental sections contain only the tag.',
      'If the language is Instrumental, return only tags in the lyrics. The "title" output is a short song title.',
      'Balkan genres such as sevdah deserve idiomatic imagery and phrasing, not literal translation from English.',
    ].join('\n'),
  },
}

export default category
