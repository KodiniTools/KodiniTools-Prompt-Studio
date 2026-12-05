/**
 * Übernahme eines Bildes aus der KodiniTools Bildergalerie (Video-Test, nur Admin).
 *
 * Beide Tools laufen unter kodinitools.com und teilen sich den localStorage.
 * Die Bildergalerie legt den Eintrag unter GALLERY_HANDOFF_KEY ab und öffnet
 * `/promptgenerator/?handoff=bildergalerie`. Das Studio liest ihn beim Start genau
 * einmal, löscht ihn und öffnet „Video & Motion“ mit dem Bild als Start-Frame für Claude.
 *
 * Gegenstück in der Bildergalerie: src/lib/video.ts (sendToPromptStudio)
 */

export const GALLERY_HANDOFF_KEY = 'kodinitools-prompt-studio-handoff-v1'
export const GALLERY_HANDOFF_PARAM = 'bildergalerie'

/** Ältere Einträge gelten als liegen geblieben und werden verworfen. */
export const GALLERY_HANDOFF_MAX_AGE_MS = 10 * 60 * 1000

/** Grenze für die Bilddaten (Base64); der Server nimmt höchstens 4 MB JSON an. */
export const GALLERY_IMAGE_MAX_CHARS = 3_000_000

export type ImageMediaType = 'image/jpeg' | 'image/png' | 'image/webp'

export interface ReferenceImage {
  name: string
  mediaType: ImageMediaType
  /** Base64 ohne `data:`-Präfix */
  data: string
  width: number
  height: number
}

export interface GalleryHandoff {
  title: string
  description: string
  keywords: string[]
  /** Zieltool im Prompt-Studio, z. B. „LTX-2.5 (Bildergalerie)“ */
  tool: string
  image: ReferenceImage
}

const DATA_URL = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/

function text(value: unknown, max: number): string {
  return typeof value === 'string' ? value.trim().slice(0, max) : ''
}

/** Prüft einen Eintrag; gibt null zurück, wenn er fehlt, kaputt oder zu alt ist. */
export function parseGalleryHandoff(raw: string | null, now = Date.now()): GalleryHandoff | null {
  if (!raw) return null
  let entry: Record<string, unknown>
  try {
    entry = JSON.parse(raw) as Record<string, unknown>
  } catch {
    return null
  }
  if (typeof entry !== 'object' || entry === null) return null
  if (entry.version !== 1 || entry.source !== 'bildergalerie') return null
  const sharedAt = entry.sharedAt
  if (typeof sharedAt !== 'number' || now - sharedAt > GALLERY_HANDOFF_MAX_AGE_MS) return null

  const image = entry.image as Record<string, unknown> | undefined
  const dataUrl = typeof image?.dataUrl === 'string' ? image.dataUrl : ''
  if (dataUrl.length > GALLERY_IMAGE_MAX_CHARS + 40) return null
  const match = DATA_URL.exec(dataUrl)
  if (!match) return null

  const keywords = Array.isArray(entry.keywords)
    ? entry.keywords
        .filter((k): k is string => typeof k === 'string')
        .map((k) => k.trim().slice(0, 60))
        .filter(Boolean)
        .slice(0, 30)
    : []

  return {
    title: text(entry.title, 200),
    description: text(entry.description, 2000),
    keywords,
    tool: text(entry.tool, 60),
    image: {
      name: text(entry.title, 200) || 'Bild aus der Bildergalerie',
      mediaType: match[1] as ImageMediaType,
      data: match[2] as string,
      width: typeof image?.width === 'number' ? image.width : 0,
      height: typeof image?.height === 'number' ? image.height : 0,
    },
  }
}

/**
 * Liest und löscht den Eintrag, aber nur, wenn die Seite mit `?handoff=bildergalerie`
 * geöffnet wurde. Entfernt den Parameter aus der Adresszeile, damit ein Neuladen nichts wiederholt.
 */
export function takeGalleryHandoff(location: Location = window.location): GalleryHandoff | null {
  const params = new URLSearchParams(location.search)
  if (params.get('handoff') !== GALLERY_HANDOFF_PARAM) return null
  params.delete('handoff')
  const query = params.toString()
  try {
    history.replaceState(
      null,
      '',
      `${location.pathname}${query ? `?${query}` : ''}${location.hash}`,
    )
  } catch {
    /* nur Kosmetik */
  }
  let raw: string | null
  try {
    raw = localStorage.getItem(GALLERY_HANDOFF_KEY)
    localStorage.removeItem(GALLERY_HANDOFF_KEY)
  } catch {
    return null
  }
  return parseGalleryHandoff(raw)
}
