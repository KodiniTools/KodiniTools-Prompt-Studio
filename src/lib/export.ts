/**
 * Export gespeicherter Prompts als Datei.
 *
 * - TXT: reiner Text (UTF-8 mit BOM, CRLF). Zwischen zwei Prompts steht ein
 *   Seitenvorschub (Form Feed, U+000C). Word und LibreOffice beginnen dort eine neue
 *   Seite; einfache Editoren zeigen nur ein Sonderzeichen. Eine Schriftgrösse kann
 *   eine TXT-Datei nicht speichern.
 * - RTF: öffnet in Word, LibreOffice und WordPad mit Schriftgrösse 12 und einem
 *   echten Seitenumbruch nach jedem Prompt.
 * - CSV: eine Zeile pro Prompt, Semikolon als Trenner (Excel in DE/CH), UTF-8 mit
 *   BOM, CRLF, Quoting nach RFC 4180. Spalten: Nr, Kategorie, Quelle, Datum, Titel
 *   und danach jede Ausgabe (z. B. Prompt, Negative Prompt) als eigene Spalte.
 */
import type { SavedPrompt } from '../../shared/schema'
import { getCategory } from '../categories'

export type ExportFormat = 'txt' | 'rtf' | 'csv'

/** Ein Prompt in darstellbarer Form, unabhängig vom Dateiformat. */
export interface ExportEntry {
  /** Kopfzeile: Kategorie, Quelle, Datum. */
  heading: string
  title: string
  /** Nicht leere Ausgaben in der Reihenfolge der Kategorie. */
  parts: Array<{ label: string; text: string }>
}

const FORM_FEED = '\f'
const SOURCE_LABEL: Record<SavedPrompt['source'], string> = {
  instant: 'Sofort',
  batch: 'Batch',
  turbo: 'Turbo',
}

function formatDateTime(timestamp: number): string {
  return new Date(timestamp).toLocaleString('de-CH', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

/** Zeilenenden vereinheitlichen und Steuerzeichen entfernen, die den Seitenaufbau stören würden. */
function clean(text: string): string {
  return text
    .replace(/\r\n?/g, '\n')
    .replace(/[\f\v\0]/g, '')
    .trim()
}

/** Bereitet einen gespeicherten Prompt auf. Unbekannte Kategorien und Ausgaben bleiben erhalten. */
export function toExportEntry(
  entry: SavedPrompt,
  formatDate: (timestamp: number) => string = formatDateTime,
): ExportEntry {
  const category = getCategory(entry.categoryId)
  const parts: ExportEntry['parts'] = []
  const seen = new Set<string>()

  for (const output of category?.outputs ?? []) {
    seen.add(output.key)
    const text = clean(entry.outputs[output.key] ?? '')
    if (text !== '') parts.push({ label: output.label, text })
  }
  // Ausgaben, die die Kategorie (nicht mehr) kennt, gehen nicht verloren.
  for (const [key, raw] of Object.entries(entry.outputs)) {
    if (seen.has(key)) continue
    const text = clean(raw)
    if (text !== '') parts.push({ label: key, text })
  }
  if (entry.stock) {
    parts.push({ label: 'Stock-Titel', text: clean(entry.stock.title) })
    if (entry.stock.keywords.length > 0) {
      parts.push({
        label: `Keywords (${entry.stock.keywords.length})`,
        text: entry.stock.keywords.map((k) => clean(k.keyword)).join(', '),
      })
    }
  }

  const heading = [
    category?.label ?? entry.categoryId,
    SOURCE_LABEL[entry.source],
    formatDate(entry.createdAt),
  ].join(' · ')
  return { heading, title: clean(entry.title), parts }
}

export function buildTxt(entries: readonly ExportEntry[]): string {
  const pages = entries.map((entry, index) => {
    const lines = [`Prompt ${index + 1} von ${entries.length}`, entry.heading]
    if (entry.title !== '') lines.push(entry.title)
    for (const part of entry.parts) lines.push('', `--- ${part.label} ---`, part.text)
    return lines.join('\n')
  })
  // Seitenvorschub auf eigener Zeile zwischen den Prompts, nicht nach dem letzten.
  return pages.join(`\n${FORM_FEED}\n`).replace(/\n/g, '\r\n') + '\r\n'
}

/** Maskiert Text für RTF: Steuerzeichen der Sprache, Zeilenumbrüche und alles ausserhalb von ASCII. */
export function escapeRtf(text: string): string {
  let out = ''
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i)
    const char = text[i] as string
    if (char === '\\' || char === '{' || char === '}') out += `\\${char}`
    else if (char === '\n') out += '\\line\n'
    else if (char === '\t') out += '\\tab '
    else if (code < 32) continue
    else if (code < 128) out += char
    // \uN erwartet eine vorzeichenbehaftete 16-Bit-Zahl; "?" ist der Ersatz für alte Leser.
    else out += `\\u${code > 32767 ? code - 65536 : code}?`
  }
  return out
}

export function buildRtf(entries: readonly ExportEntry[]): string {
  const pages = entries.map((entry, index) => {
    const blocks = [
      `{\\b ${escapeRtf(`Prompt ${index + 1} von ${entries.length}`)}}\\par`,
      `${escapeRtf(entry.heading)}\\par`,
    ]
    if (entry.title !== '') blocks.push(`${escapeRtf(entry.title)}\\par`)
    for (const part of entry.parts) {
      blocks.push('\\par', `{\\b ${escapeRtf(part.label)}}\\par`, `${escapeRtf(part.text)}\\par`)
    }
    return blocks.join('\n')
  })
  // \fs24 = 12 Punkt (Angabe in halben Punkten). A4 mit 2,5 cm Rand (Angaben in Twips).
  const head =
    '{\\rtf1\\ansi\\ansicpg1252\\deff0\\uc1' +
    '{\\fonttbl{\\f0\\fswiss\\fcharset0 Arial;}}' +
    '\\paperw11906\\paperh16838\\margl1417\\margr1417\\margt1417\\margb1417' +
    '\\pard\\f0\\fs24\\sa120\n'
  return `${head}${pages.join('\n\\page\n')}\n}\n`
}

/** Maskiert ein CSV-Feld: Anf\u00FChrungszeichen nur, wenn Trenner, Quote oder Umbruch vorkommen. */
export function csvField(text: string): string {
  return /[;"\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}

const CSV_FIXED = ['Nr', 'Kategorie', 'Quelle', 'Datum', 'Titel'] as const

/**
 * Baut die CSV-Tabelle. Die Ausgabe-Spalten sind die Vereinigung aller
 * Ausgabe-Labels in der Reihenfolge ihres ersten Auftretens, damit Listen aus
 * mehreren Kategorien in einer Datei landen k\u00F6nnen.
 */
export function buildCsv(entries: readonly ExportEntry[]): string {
  const labels: string[] = []
  for (const entry of entries) {
    for (const part of entry.parts) if (!labels.includes(part.label)) labels.push(part.label)
  }
  const rows = [[...CSV_FIXED, ...labels]]
  entries.forEach((entry, index) => {
    const [categoryLabel = '', source = '', date = ''] = entry.heading.split(' \u00B7 ')
    const byLabel = new Map(entry.parts.map((p) => [p.label, p.text]))
    rows.push([
      String(index + 1),
      categoryLabel,
      source,
      date,
      entry.title,
      ...labels.map((label) => byLabel.get(label) ?? ''),
    ])
  })
  return rows.map((row) => row.map(csvField).join(';')).join('\r\n') + '\r\n'
}

export function buildExport(
  saved: readonly SavedPrompt[],
  format: ExportFormat,
): { content: string; mime: string } {
  const entries = saved.map((entry) => toExportEntry(entry))
  switch (format) {
    case 'rtf':
      return { content: buildRtf(entries), mime: 'application/rtf' }
    case 'csv':
      // BOM: Excel erkennt so UTF-8 (Umlaute) und nimmt das Semikolon als Trenner.
      return { content: `\uFEFF${buildCsv(entries)}`, mime: 'text/csv;charset=utf-8' }
    case 'txt':
      // BOM: Windows-Editoren und Word erkennen so UTF-8 (Umlaute).
      return { content: `\uFEFF${buildTxt(entries)}`, mime: 'text/plain;charset=utf-8' }
  }
}

export function exportFileName(scope: string, format: ExportFormat, now = new Date()): string {
  const pad = (n: number): string => String(n).padStart(2, '0')
  const stamp = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
  return `prompt-studio-${scope}-${stamp}.${format}`
}

/** Löst den Download im Browser aus. */
export function downloadFile(name: string, content: string, mime: string): void {
  const url = URL.createObjectURL(new Blob([content], { type: mime }))
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.style.display = 'none'
  document.body.appendChild(link)
  link.click()
  link.remove()
  // Verzögert freigeben: manche Browser starten den Download erst nach dem Klick-Handler.
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
