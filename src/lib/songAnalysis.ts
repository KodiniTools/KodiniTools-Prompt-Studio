import type { SongAnalysis } from '../../shared/schema'
import { hasOwnLyrics } from '../categories/suno-music'
import type { Values } from '../types'

const BPM_MIN = 50
const BPM_MAX = 200

/** Tempo auf den Regler (50–200, Schritt 2) bringen; 0 heisst „nicht erkannt“. */
function toBpm(bpm: number): number | undefined {
  if (bpm <= 0) return undefined
  return Math.min(BPM_MAX, Math.max(BPM_MIN, Math.round(bpm / 2) * 2))
}

function clean(items: readonly string[]): string[] {
  return [...new Set(items.map((x) => x.trim()).filter(Boolean))]
}

/**
 * Formularwerte aus der Höranalyse. Was Gemini nicht erkannt hat, fehlt im Ergebnis,
 * das Feld bleibt dann wie es ist. Eigene Lyrics werden nie angefasst: Sind welche da,
 * bleibt auch die Sprache stehen, weil „Instrumental“ sie ausblenden würde.
 */
export function songToValues(song: SongAnalysis, current: Values): Values {
  const patch: Values = {}
  const texts = {
    description: song.description,
    key: song.key,
    vocals: song.vocals,
    production: song.production,
    language: hasOwnLyrics(current) ? '' : song.language,
  }
  for (const [id, value] of Object.entries(texts)) if (value.trim()) patch[id] = value.trim()

  const lists = { genres: song.genres, instruments: song.instruments, emotions: song.emotions }
  for (const [id, value] of Object.entries(lists)) {
    const items = clean(value)
    if (items.length > 0) patch[id] = items
  }
  // Stil-Merkmale gehören zum vorherigen Genre und passen sonst nicht mehr zum Song.
  patch.traits = clean(song.traits)

  const bpm = toBpm(song.bpm)
  if (bpm !== undefined) patch.bpm = bpm
  return patch
}
