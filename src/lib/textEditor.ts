/**
 * Übergabe eines Prompts an den KodiniTools Text-Editor (KI-Installation).
 *
 * Beide Tools laufen unter kodinitools.com, teilen sich also den localStorage.
 * Der Prompt wird unter HANDOFF_STORAGE_KEY abgelegt und der Editor in einem
 * neuen Tab mit `?source=prompt-studio` geöffnet. Der Editor liest den Eintrag
 * beim Start genau einmal und öffnet sein KI-Panel mit dem Prompt als Anweisung
 * (`mode: 'ai-instruction'`). Ohne KI-Funktionen landet der Text als Dokument.
 *
 * Gegenstück im Text-Editor: src/utils/handoff.ts
 */

export const HANDOFF_STORAGE_KEY = 'kodinitools-texteditor-handoff-v1'
export const HANDOFF_SOURCE = 'prompt-studio'

/** Ziel-URL des Editors; überschreibbar per VITE_TEXTEDITOR_URL (z. B. lokal). */
export const TEXT_EDITOR_URL: string =
  (import.meta.env.VITE_TEXTEDITOR_URL as string | undefined)?.trim() || '/texteditor-ki/app'

export interface HandoffEntry {
  version: 1
  source: typeof HANDOFF_SOURCE
  name: string
  content: string
  mimeType: 'text/plain'
  sharedAt: number
  mode: 'ai-instruction'
}

/** Baut den localStorage-Eintrag; der Name ist die erste Zeile (max. 80 Zeichen). */
export function buildHandoffEntry(text: string, title = '', now = Date.now()): HandoffEntry {
  const firstLine = (title.trim() || text.trim().split('\n')[0] || 'Prompt').trim()
  return {
    version: 1,
    source: HANDOFF_SOURCE,
    name: firstLine.slice(0, 80),
    content: text,
    mimeType: 'text/plain',
    sharedAt: now,
    mode: 'ai-instruction',
  }
}

/** URL zum Öffnen des Editors mit Quellenhinweis. */
export function textEditorOpenUrl(base: string = TEXT_EDITOR_URL): string {
  return `${base}${base.includes('?') ? '&' : '?'}source=${HANDOFF_SOURCE}`
}

export type SendResult = 'opened' | 'blocked' | 'empty' | 'storage'

/**
 * Legt den Prompt ab und öffnet den Editor in einem neuen Tab.
 * 'blocked': Popup verhindert, der Eintrag liegt aber bereit (Editor manuell öffnen).
 * 'storage': localStorage nicht verfügbar (z. B. blockiert), nichts übergeben.
 */
export function sendToTextEditor(text: string, title = ''): SendResult {
  if (text.trim() === '') return 'empty'
  try {
    localStorage.setItem(HANDOFF_STORAGE_KEY, JSON.stringify(buildHandoffEntry(text, title)))
  } catch {
    return 'storage'
  }
  const win = window.open(textEditorOpenUrl(), '_blank', 'noopener')
  return win === null ? 'blocked' : 'opened'
}

/** Rückmeldung für die Oberfläche. */
export function sendResultMessage(result: SendResult): string {
  switch (result) {
    case 'opened':
      return 'An Texteditor-KI übergeben'
    case 'blocked':
      return 'Popup blockiert – Texteditor-KI bitte selbst öffnen, der Prompt liegt bereit'
    case 'empty':
      return 'Kein Prompt zum Übergeben'
    case 'storage':
      return 'Übergabe nicht möglich (Browser-Speicher blockiert)'
  }
}
