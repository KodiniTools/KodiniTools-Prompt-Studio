import type { GenerateRequest } from '../../shared/schema'
import { defaultValue, str } from '../categories/helpers'
import type { CategoryDef, FieldDef, Outputs, Values } from '../types'

/**
 * „Claude füllt alles aus“: Aus einem kurzen Thema entstehen die Formularwerte einer Kategorie.
 * Jedes Feld ist eine eigene Ausgabe der vorhandenen Route `api/ai/generate`.
 */

export const TOPIC_COUNT = 6

/** So viele frühere Themen gehen mit, damit Claude sich nicht wiederholt. */
const AVOID_LIMIT = 30

function fillFields(category: CategoryDef): FieldDef[] {
  const wanted = category.autofill?.fields ?? []
  return category.fields.filter((f) => wanted.includes(f.id))
}

function formatRule(field: FieldDef): string {
  switch (field.type) {
    case 'combo':
      return `one line. Prefer one of these values, copied exactly:\n${field.options.map((o) => `  - ${o}`).join('\n')}`
    case 'chips':
      return `one value per line, or empty. Choose from these values, copied exactly:\n${field.options.map((o) => `  - ${o}`).join('\n')}`
    case 'slider':
      return `only a number from ${field.min} to ${field.max}${field.unit ? ` (${field.unit})` : ''}`
    case 'toggle':
      return 'only "yes" or "no"'
    case 'text':
      return 'one line of text'
    default:
      return 'text, one item per line where it is a list'
  }
}

function context(category: CategoryDef, values: Values, avoid: readonly string[]): string[] {
  const about = category.autofill?.contextField
  const background = about ? str(values, about) : ''
  const used = [...new Set(avoid.map((a) => a.trim().slice(0, 200)).filter(Boolean))].slice(
    0,
    AVOID_LIMIT,
  )
  return [
    ...(background ? ['# Who this is for', background, ''] : []),
    ...(used.length > 0
      ? ['# Already used, do not suggest again', ...used.map((u) => `- ${u}`), '']
      : []),
  ]
}

export function fillRequest(
  category: CategoryDef,
  values: Values,
  topic: string,
  avoid: readonly string[],
): GenerateRequest {
  const choice = category.autofill?.choice
  const fixed = choice ? str(values, choice.field) : ''
  const wanted = topic.trim()
  return {
    categoryId: category.id,
    system: [
      'You fill in a form for the user, so that they do not have to write anything themselves.',
      category.autofill?.guide ?? '',
      'Every output is one form field. Follow the format given for each field. Make every decision yourself and never ask back or leave placeholders. The fields must fit together.',
    ].join('\n'),
    brief: [
      '# Topic',
      wanted || 'The user left this open. Choose one specific, interesting topic yourself.',
      '',
      ...(fixed ? ['# Already decided', fixed, ''] : []),
      ...context(category, values, wanted ? [] : avoid),
      '# Fields',
      ...fillFields(category).map((f) => `## ${f.id} (${f.label})\nFormat: ${formatRule(f)}`),
    ].join('\n'),
    outputs: fillFields(category).map((f) => ({ key: f.id, label: f.label.slice(0, 60) })),
    variantCount: 1,
    stockSeller: false,
  }
}

export function topicsRequest(
  category: CategoryDef,
  values: Values,
  avoid: readonly string[],
): GenerateRequest {
  return {
    categoryId: category.id,
    system: [
      'You suggest topics to the user, so that they only have to pick one.',
      category.autofill?.guide ?? '',
      `Each output is one topic in German, at most 60 characters, without numbering or quotation marks. The ${TOPIC_COUNT} topics cover different areas and are concrete enough to start right away.`,
    ].join('\n'),
    brief: [...context(category, values, avoid), `Suggest ${TOPIC_COUNT} topics.`].join('\n'),
    outputs: Array.from({ length: TOPIC_COUNT }, (_, i) => ({
      key: `topic${i + 1}`,
      label: `Thema ${i + 1}`,
    })),
    variantCount: 1,
    stockSeller: false,
  }
}

function items(text: string): string[] {
  return [
    ...new Set(
      text
        .split('\n')
        .map((line) => line.replace(/^\s*[-*•]\s+/, '').trim())
        .filter(Boolean),
    ),
  ]
}

function toValue(field: FieldDef, text: string): Values[string] {
  const clean = text.trim()
  switch (field.type) {
    case 'text':
    case 'textarea':
      return clean
    case 'combo':
      return items(clean)[0] ?? defaultValue(field)
    case 'chips':
      return items(clean).map(
        (item) => field.options.find((o) => o.toLowerCase() === item.toLowerCase()) ?? item,
      )
    case 'slider': {
      const number = Number(/-?\d+(?:[.,]\d+)?/.exec(clean)?.[0].replace(',', '.'))
      if (!Number.isFinite(number)) return defaultValue(field)
      const stepped = field.min + Math.round((number - field.min) / field.step) * field.step
      return Math.min(field.max, Math.max(field.min, stepped))
    }
    case 'toggle':
      return /^(yes|ja|true)\b/i.test(clean)
    case 'sections':
      return defaultValue(field)
  }
}

/**
 * Formularwerte aus Claudes Antwort. Leere Textfelder werden geleert statt behalten, sonst
 * bliebe Text des vorherigen Themas stehen. Fehlt eine Ausgabe ganz, bleibt das Feld, wie es ist.
 */
export function fillToValues(category: CategoryDef, outputs: Outputs): Values {
  const patch: Values = {}
  for (const field of fillFields(category)) {
    const text = outputs[field.id]
    if (text !== undefined) patch[field.id] = toValue(field, text)
  }
  return patch
}
