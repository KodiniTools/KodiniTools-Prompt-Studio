import type { CategoryDef, Values } from '../types'
import { lines, list, num, str } from './helpers'

/**
 * Auswahlwerte stehen deutsch im Formular. Für einen englischen Prompt werden bekannte
 * Werte übersetzt; eigene Eingaben bleiben unverändert.
 */
type Pair = readonly [de: string, en: string]

const TEXT_TYPES: readonly Pair[] = [
  ['Blogartikel', 'blog article'],
  ['Ratgeber / How-to', 'how-to guide'],
  ['Analyse', 'analysis'],
  ['Kommentar / Meinungsbeitrag', 'opinion piece'],
  ['Zusammenfassung', 'summary'],
  ['Newsletter', 'newsletter'],
  ['Pressemitteilung', 'press release'],
  ['LinkedIn-Post', 'LinkedIn post'],
  ['Instagram-Caption', 'Instagram caption'],
  ['X-Thread', 'X thread'],
  ['Facebook-Post', 'Facebook post'],
  ['YouTube-Videobeschreibung', 'YouTube video description'],
  ['Video-Skript', 'video script'],
  ['Produktbeschreibung', 'product description'],
  ['Landingpage-Text', 'landing page copy'],
  ['Werbeanzeige', 'ad copy'],
  ['E-Mail', 'email'],
  ['FAQ', 'FAQ'],
  ['Tool-Anleitung', 'step-by-step tool tutorial'],
  ['Rede', 'speech'],
  ['Kurzgeschichte', 'short story'],
]

const PURPOSES: readonly Pair[] = [
  ['informieren', 'inform'],
  ['erklären', 'explain'],
  ['überzeugen', 'persuade'],
  ['verkaufen', 'sell'],
  ['unterhalten', 'entertain'],
  ['Interaktion auslösen', 'drive engagement'],
  ['Vertrauen aufbauen', 'build trust'],
  ['zum Nachdenken anregen', 'provoke thought'],
]

const LEVELS: readonly Pair[] = [
  ['Einsteiger ohne Vorwissen', 'beginners with no prior knowledge'],
  ['Interessierte mit Grundwissen', 'interested readers with basic knowledge'],
  ['Fachpublikum', 'expert audience'],
]

const TONES: readonly Pair[] = [
  ['sachlich', 'factual'],
  ['locker', 'casual'],
  ['freundlich', 'friendly'],
  ['professionell', 'professional'],
  ['humorvoll', 'humorous'],
  ['inspirierend', 'inspiring'],
  ['selbstbewusst', 'confident'],
  ['einfühlsam', 'empathetic'],
  ['kritisch', 'critical'],
  ['emotional', 'emotional'],
  ['provokant', 'provocative'],
  ['journalistisch-neutral', 'journalistically neutral'],
  ['erzählerisch', 'narrative'],
  ['direkt und knapp', 'direct and concise'],
]

const ADDRESSES: readonly Pair[] = [
  ['Du', 'informal second person'],
  ['Sie', 'formal second person'],
  ['Ihr (Gruppe)', 'second person plural'],
  ['keine direkte Anrede', 'no direct address'],
]

const PERSPECTIVES: readonly Pair[] = [
  ['Ich-Perspektive', 'first person singular'],
  ['Wir-Perspektive (Marke, Team)', 'first person plural (brand, team)'],
  ['neutrale dritte Person', 'neutral third person'],
]

const LENGTHS: readonly Pair[] = [
  ['höchstens 280 Zeichen', 'at most 280 characters'],
  ['rund 50 Wörter', 'about 50 words'],
  ['rund 150 Wörter', 'about 150 words'],
  ['rund 300 Wörter', 'about 300 words'],
  ['rund 600 Wörter', 'about 600 words'],
  ['rund 1000 Wörter', 'about 1000 words'],
  ['rund 1500 Wörter', 'about 1500 words'],
  ['rund 2500 Wörter', 'about 2500 words'],
  ['höchstens 2200 Zeichen', 'at most 2200 characters'],
  ['Sprechzeit rund 60 Sekunden', 'about 60 seconds of speaking time'],
]

const ELEMENTS: readonly Pair[] = [
  ['Titel', 'a title'],
  ['Hook im ersten Satz', 'a hook in the first sentence'],
  ['Einleitung, die das Thema einordnet', 'an introduction that frames the topic'],
  ['Zwischenüberschriften', 'subheadings'],
  ['Aufzählungen, wo sie helfen', 'bullet lists where they help'],
  ['konkrete Beispiele', 'concrete examples'],
  ['Zahlen und Belege aus dem Material', 'figures and evidence from the material'],
  ['Tabelle', 'a table'],
  ['Fazit', 'a conclusion'],
  ['Call-to-Action am Schluss', 'a call to action at the end'],
  ['FAQ-Block', 'an FAQ block'],
  ['Hashtags', 'hashtags'],
  ['Emojis, sparsam', 'emojis, used sparingly'],
  ['Meta-Titel und Meta-Description', 'a meta title and meta description'],
  ['Quellenangaben', 'source references'],
]

const QUALITY: readonly Pair[] = [
  [
    'Erfinde keine Fakten, Zahlen, Zitate oder Quellen',
    'Do not invent facts, figures, quotes or sources',
  ],
  [
    'Kennzeichne Annahmen und fehlende Angaben als Platzhalter in eckigen Klammern',
    'Mark assumptions and missing details as placeholders in square brackets',
  ],
  [
    'Schreibe aktiv und in kurzen, klaren Sätzen',
    'Write in the active voice with short, clear sentences',
  ],
  ['Verzichte auf Floskeln und Füllwörter', 'Leave out clichés and filler words'],
  [
    'Vermeide typische KI-Formulierungen und Gedankenstriche als Stilmittel',
    'Avoid typical AI phrasing and em dashes as a stylistic device',
  ],
  ['Erkläre Fachbegriffe beim ersten Auftreten', 'Explain technical terms when they first appear'],
  [
    'Jeder Absatz bringt einen neuen Gedanken, keine Wiederholungen',
    'Each paragraph adds a new thought, no repetition',
  ],
  ['Bleib nah am gelieferten Material', 'Stay close to the supplied material'],
  [
    'Prüfe den Text vor der Ausgabe auf Widersprüche und Tippfehler',
    'Check the text for contradictions and typos before you return it',
  ],
]

/** Formregeln je Textart; Schlüssel ist der deutsche Auswahlwert. */
const TYPE_HINTS: Readonly<Record<string, Pair>> = {
  Blogartikel: [
    'Ein Titel, eine Einleitung, die das Problem der Leser benennt, Abschnitte mit Zwischenüberschriften und ein Fazit mit nächstem Schritt.',
    'One title, an introduction that names the reader’s problem, sections with subheadings and a conclusion with a next step.',
  ],
  'Ratgeber / How-to': [
    'Nummerierte Schritte in der Reihenfolge der Ausführung. Jeder Schritt nennt die Handlung und das erwartete Ergebnis.',
    'Numbered steps in the order they are carried out. Each step states the action and the expected result.',
  ],
  Analyse: [
    'Beginne mit der Kernaussage. Trenne Beobachtung, Deutung und Empfehlung. Nenne Gegenargumente und die Grenzen der Datenlage.',
    'Open with the key finding. Separate observation, interpretation and recommendation. Name counterarguments and the limits of the evidence.',
  ],
  'Kommentar / Meinungsbeitrag': [
    'Eine klare These am Anfang, zwei bis drei Argumente mit Belegen, ein ernst genommener Einwand und ein pointierter Schluss.',
    'A clear thesis up front, two or three arguments with evidence, one objection taken seriously and a pointed ending.',
  ],
  Zusammenfassung: [
    'Das Wichtigste zuerst. Gib nur wieder, was im Material steht, ohne eigene Wertung.',
    'Most important point first. Report only what is in the material, without your own judgement.',
  ],
  Newsletter: [
    'Liefere zusätzlich eine Betreffzeile (höchstens 50 Zeichen) und einen Vorschautext. Ein Hauptthema, ein klarer Link-Anlass.',
    'Also provide a subject line (at most 50 characters) and a preview text. One main topic, one clear reason to click.',
  ],
  Pressemitteilung: [
    'Umgekehrte Pyramide: wer, was, wann, wo, warum im ersten Absatz. Zitate nur als Platzhalter, wenn keine geliefert sind. Am Schluss Kontakt und Kurzporträt als Platzhalter.',
    'Inverted pyramid: who, what, when, where, why in the first paragraph. Quotes only as placeholders unless supplied. End with contact and boilerplate placeholders.',
  ],
  'LinkedIn-Post': [
    'Die ersten zwei Zeilen müssen zum Weiterlesen bewegen. Kurze Absätze mit Leerzeilen, eine Frage oder Handlungsaufforderung am Schluss, drei bis fünf Hashtags am Ende.',
    'The first two lines must earn the click on “see more”. Short paragraphs with blank lines, a question or call to action at the end, three to five hashtags last.',
  ],
  'Instagram-Caption': [
    'Die erste Zeile ist der Hook, weil der Rest abgeschnitten wird. Kurze Absätze, Handlungsaufforderung, Hashtags gesammelt am Ende.',
    'The first line is the hook because the rest is truncated. Short paragraphs, a call to action, hashtags grouped at the end.',
  ],
  'X-Thread': [
    'Nummeriere die Beiträge. Jeder Beitrag hat höchstens 280 Zeichen und ist für sich verständlich. Der erste Beitrag nennt den Nutzen des Threads.',
    'Number the posts. Each post has at most 280 characters and makes sense on its own. The first post states what the reader gains from the thread.',
  ],
  'Facebook-Post': [
    'Persönlicher Einstieg, ein Gedanke pro Absatz, eine Frage am Schluss, die zum Kommentieren einlädt.',
    'A personal opening, one thought per paragraph, a closing question that invites comments.',
  ],
  'YouTube-Videobeschreibung': [
    'Die ersten zwei Zeilen fassen das Video zusammen und enthalten das Haupt-Keyword. Danach Kapitelmarken als Platzhalter, Links und Hashtags.',
    'The first two lines summarise the video and contain the main keyword. Then chapter markers as placeholders, links and hashtags.',
  ],
  'Video-Skript': [
    'Gesprochene Sprache. Hook in den ersten fünf Sekunden. Gliedere in Szenen mit Sprechtext und kurzer Regieanweisung in eckigen Klammern.',
    'Spoken language. Hook within the first five seconds. Split into scenes with voice-over text and a short direction in square brackets.',
  ],
  Produktbeschreibung: [
    'Nutzen vor Merkmalen. Ein Satz zum Kernnutzen, dann die wichtigsten Eigenschaften als Liste, dann für wen es sich eignet.',
    'Benefits before features. One sentence on the core benefit, then the key properties as a list, then who it is for.',
  ],
  'Landingpage-Text': [
    'Liefere Abschnitte: Überschrift mit Nutzenversprechen, Unterzeile, drei Vorteile, Einwandbehandlung, Handlungsaufforderung.',
    'Deliver sections: headline with the value proposition, subline, three benefits, objection handling, call to action.',
  ],
  Werbeanzeige: [
    'Liefere Überschrift, Anzeigentext und Handlungsaufforderung getrennt. Ein Versprechen, ein Beleg, kein Superlativ ohne Nachweis.',
    'Deliver headline, body and call to action separately. One promise, one proof, no superlative without evidence.',
  ],
  'E-Mail': [
    'Liefere eine Betreffzeile. Das Anliegen steht im ersten Satz, die gewünschte Reaktion des Empfängers im letzten.',
    'Provide a subject line. The request is in the first sentence, the response you want from the recipient in the last.',
  ],
  FAQ: [
    'Formuliere Fragen so, wie Nutzer sie stellen würden. Jede Antwort beginnt mit der direkten Antwort, dann folgen Details.',
    'Phrase questions the way users would ask them. Each answer starts with the direct answer, details follow.',
  ],
  'Tool-Anleitung': [
    'Kurz erklären, wofür das Tool gut ist, dann nummerierte Schritte mit den genauen Namen der Bedienelemente, am Schluss häufige Fehler und ihre Lösung.',
    'Briefly explain what the tool is for, then numbered steps with the exact names of the controls, and finally common mistakes with their fixes.',
  ],
  Rede: [
    'Für das Ohr schreiben: kurze Sätze, Wiederholungen als Stilmittel, ein Leitmotiv, ein Schluss, der den Einstieg aufgreift.',
    'Write for the ear: short sentences, deliberate repetition, one recurring motif, an ending that returns to the opening.',
  ],
  Kurzgeschichte: [
    'Eine Hauptfigur mit einem Wunsch und einem Hindernis. Zeigen statt erklären, konkrete Sinneseindrücke, ein Schluss, der nachwirkt.',
    'One main character with a desire and an obstacle. Show rather than explain, concrete sensory detail, an ending that lingers.',
  ],
}

const de = (pairs: readonly Pair[]): string[] => pairs.map((p) => p[0])

const DICTIONARY = new Map<string, string>(
  [TEXT_TYPES, PURPOSES, LEVELS, TONES, ADDRESSES, PERSPECTIVES, LENGTHS, ELEMENTS, QUALITY]
    .flat()
    .map(([german, english]) => [german, english]),
)

function section(title: string, body: string): string {
  const content = body.trim()
  return content === '' ? '' : `# ${title}\n${content}`
}

function bullets(items: readonly string[]): string {
  return items.map((item) => `- ${item}`).join('\n')
}

const LABELS = {
  de: {
    role: 'Rolle',
    task: 'Aufgabe',
    audience: 'Zielgruppe',
    style: 'Ton und Stil',
    scope: 'Umfang und Sprache',
    form: 'Form und Aufbau',
    points: 'Kernaussagen',
    material: 'Material',
    seo: 'SEO',
    cta: 'Handlungsaufforderung',
    quality: 'Qualitätsregeln',
    avoid: 'Vermeiden',
    output: 'Ausgabe',
    defaultRole: (type: string) => `Du bist eine erfahrene Fachperson für das Format „${type}“.`,
    customRole: (role: string) => `Du bist ${role}.`,
    write: (type: string) => `Schreibe den unten beschriebenen Text.\nTextart: ${type}`,
    topic: 'Thema',
    purpose: 'Ziel des Textes',
    knowledge: 'Vorwissen',
    tone: 'Ton',
    address: 'Anrede',
    perspective: 'Perspektive',
    reference: 'Orientiere dich im Stil an diesem Beispiel, ohne Inhalte daraus zu übernehmen',
    length: 'Länge',
    language: 'Sprache des Textes',
    include: 'Der Text enthält',
    pointsIntro: 'Diese Aussagen müssen vorkommen:',
    materialIntro: 'Nutze ausschliesslich diese Angaben als Faktenbasis:',
    seoMain: 'Haupt-Keyword',
    seoMore: 'Weitere Keywords',
    seoRule: 'Setze Keywords natürlich ein, das Haupt-Keyword im Titel und im ersten Absatz.',
    ctaIntro: 'Der Text führt zu dieser Handlung',
    variants: (n: number) =>
      `Liefere ${n} deutlich unterschiedliche Fassungen, nummeriert, damit ich vergleichen kann.`,
    only: 'Gib nur den fertigen Text aus, ohne Vorbemerkung und ohne Erklärung danach.',
    ask: 'Fehlt eine wesentliche Information, frag nach, bevor du schreibst.',
  },
  en: {
    role: 'Role',
    task: 'Task',
    audience: 'Audience',
    style: 'Tone and style',
    scope: 'Length and language',
    form: 'Form and structure',
    points: 'Key messages',
    material: 'Material',
    seo: 'SEO',
    cta: 'Call to action',
    quality: 'Quality rules',
    avoid: 'Avoid',
    output: 'Output',
    defaultRole: (type: string) => `You are an experienced specialist in the format “${type}”.`,
    customRole: (role: string) => `You are ${role}.`,
    write: (type: string) => `Write the text described below.\nText type: ${type}`,
    topic: 'Topic',
    purpose: 'Purpose of the text',
    knowledge: 'Prior knowledge',
    tone: 'Tone',
    address: 'Form of address',
    perspective: 'Point of view',
    reference: 'Follow the style of this sample without reusing its content',
    length: 'Length',
    language: 'Language of the text',
    include: 'The text contains',
    pointsIntro: 'These messages must appear:',
    materialIntro: 'Use only this information as your factual basis:',
    seoMain: 'Main keyword',
    seoMore: 'Further keywords',
    seoRule: 'Use keywords naturally, with the main keyword in the title and the first paragraph.',
    ctaIntro: 'The text leads to this action',
    variants: (n: number) =>
      `Deliver ${n} clearly different versions, numbered, so that I can compare them.`,
    only: 'Return only the finished text, with no preamble and no explanation afterwards.',
    ask: 'If essential information is missing, ask before you write.',
  },
} as const

function pair(label: string, value: string): string {
  return value === '' ? '' : `${label}: ${value}`
}

function build(values: Values): { prompt: string } {
  const topic = str(values, 'topic')
  if (topic === '') return { prompt: '' }

  const english = str(values, 'promptLanguage') === 'English'
  const t = english ? LABELS.en : LABELS.de
  const tr = (value: string): string => (english ? (DICTIONARY.get(value) ?? value) : value)

  const typeRaw = str(values, 'textType')
  const type = tr(typeRaw) || (english ? 'text' : 'Text')
  const role = str(values, 'role')
  const hint = TYPE_HINTS[typeRaw]
  const elements = list(values, 'elements').map(tr)
  const keywords = str(values, 'keywords')
    .split(/[,;\n]/)
    .map((k) => k.trim())
    .filter(Boolean)
  const reference = str(values, 'reference')
  const variants = Math.round(num(values, 'variants', 1))

  const parts = [
    section(t.role, role ? t.customRole(role) : t.defaultRole(type)),
    section(
      t.task,
      [t.write(type), pair(t.topic, topic), pair(t.purpose, tr(str(values, 'purpose')))]
        .filter(Boolean)
        .join('\n'),
    ),
    section(
      t.audience,
      [str(values, 'audience'), pair(t.knowledge, tr(str(values, 'level')))]
        .filter(Boolean)
        .join('\n'),
    ),
    section(
      t.style,
      [
        pair(t.tone, list(values, 'tone').map(tr).join(', ')),
        pair(t.address, tr(str(values, 'address'))),
        pair(t.perspective, tr(str(values, 'perspective'))),
        reference && `${t.reference}:\n"""\n${reference}\n"""`,
      ]
        .filter(Boolean)
        .join('\n'),
    ),
    section(
      t.scope,
      [pair(t.length, tr(str(values, 'length'))), pair(t.language, str(values, 'language'))]
        .filter(Boolean)
        .join('\n'),
    ),
    section(
      t.form,
      [
        hint ? hint[english ? 1 : 0] : '',
        elements.length > 0 ? `${t.include}:\n${bullets(elements)}` : '',
      ]
        .filter(Boolean)
        .join('\n\n'),
    ),
    section(
      t.points,
      lines(str(values, 'points')).length > 0
        ? `${t.pointsIntro}\n${bullets(lines(str(values, 'points')))}`
        : '',
    ),
    section(
      t.material,
      str(values, 'material') && `${t.materialIntro}\n${str(values, 'material')}`,
    ),
    section(
      t.seo,
      keywords.length > 0
        ? [
            pair(t.seoMain, keywords[0] ?? ''),
            pair(t.seoMore, keywords.slice(1).join(', ')),
            t.seoRule,
          ]
            .filter(Boolean)
            .join('\n')
        : '',
    ),
    section(t.cta, pair(t.ctaIntro, str(values, 'cta'))),
    section(t.quality, bullets(list(values, 'quality').map(tr))),
    section(t.avoid, bullets(lines(str(values, 'avoid')))),
    section(
      t.output,
      [variants > 1 ? t.variants(variants) : '', t.only].filter(Boolean).join('\n'),
    ),
    t.ask,
  ]
  return { prompt: parts.filter(Boolean).join('\n\n') }
}

const category: CategoryDef = {
  id: 'text-writing',
  label: 'Texte & Content',
  description: 'Prompts für Blog, Analyse, Social Media, Newsletter und mehr',
  order: 45,
  fields: [
    {
      id: 'topic',
      type: 'textarea',
      label: 'Thema / Inhalt',
      rows: 4,
      placeholder: 'Worüber soll der Text gehen? Stichworte genügen.',
    },
    {
      id: 'textType',
      type: 'combo',
      label: 'Textart',
      half: true,
      default: 'Blogartikel',
      options: de(TEXT_TYPES),
      hint: 'Legt die Formregeln fest. Eigene Eingabe möglich.',
    },
    {
      id: 'purpose',
      type: 'combo',
      label: 'Ziel',
      half: true,
      default: 'informieren',
      options: de(PURPOSES),
    },
    {
      id: 'audience',
      type: 'text',
      label: 'Zielgruppe',
      half: true,
      placeholder: 'z. B. Hobby-Musiker, 25–45',
    },
    {
      id: 'level',
      type: 'combo',
      label: 'Vorwissen',
      half: true,
      default: '',
      placeholder: 'frei',
      options: de(LEVELS),
    },
    {
      id: 'tone',
      type: 'chips',
      label: 'Ton',
      default: ['sachlich', 'freundlich'],
      options: de(TONES),
      hint: 'Zwei bis drei Töne ergeben das klarste Ergebnis.',
    },
    {
      id: 'address',
      type: 'combo',
      label: 'Anrede',
      half: true,
      default: 'Du',
      options: de(ADDRESSES),
    },
    {
      id: 'perspective',
      type: 'combo',
      label: 'Perspektive',
      half: true,
      default: '',
      placeholder: 'frei',
      options: de(PERSPECTIVES),
    },
    {
      id: 'length',
      type: 'combo',
      label: 'Länge',
      half: true,
      default: 'rund 600 Wörter',
      options: de(LENGTHS),
      hint: 'Wörter, Zeichen oder Sprechzeit.',
    },
    {
      id: 'language',
      type: 'combo',
      label: 'Sprache des Textes',
      half: true,
      default: 'Deutsch',
      options: [
        'Deutsch',
        'Deutsch (Schweiz, ss statt ß)',
        'English (US)',
        'English (UK)',
        'Hrvatski',
        'Français',
        'Italiano',
        'Español',
      ],
    },
    {
      id: 'elements',
      type: 'chips',
      label: 'Bausteine',
      default: ['Titel', 'Zwischenüberschriften', 'Fazit'],
      options: de(ELEMENTS),
    },
    {
      id: 'points',
      type: 'textarea',
      label: 'Kernaussagen',
      rows: 3,
      placeholder: 'Eine Aussage pro Zeile.',
    },
    {
      id: 'material',
      type: 'textarea',
      label: 'Material & Fakten',
      rows: 3,
      placeholder: 'Zahlen, Quellen, Notizen, vorhandene Texte.',
    },
    {
      id: 'keywords',
      type: 'text',
      label: 'SEO-Keywords',
      half: true,
      placeholder: 'Haupt-Keyword zuerst, mit Komma getrennt',
    },
    {
      id: 'cta',
      type: 'text',
      label: 'Call-to-Action',
      half: true,
      placeholder: 'z. B. Tool kostenlos testen',
    },
    {
      id: 'reference',
      type: 'textarea',
      label: 'Stilvorbild',
      rows: 2,
      placeholder: 'Ein eigener Beispieltext, dessen Stil getroffen werden soll.',
    },
    {
      id: 'quality',
      type: 'chips',
      label: 'Qualitätsregeln',
      default: [
        'Erfinde keine Fakten, Zahlen, Zitate oder Quellen',
        'Schreibe aktiv und in kurzen, klaren Sätzen',
        'Verzichte auf Floskeln und Füllwörter',
      ],
      options: de(QUALITY),
    },
    {
      id: 'avoid',
      type: 'textarea',
      label: 'Vermeiden',
      rows: 2,
      placeholder: 'Wörter, Themen oder Stilmittel, die nicht vorkommen sollen.',
    },
    {
      id: 'role',
      type: 'text',
      label: 'Rolle',
      half: true,
      placeholder: 'leer = passend zur Textart',
    },
    {
      id: 'promptLanguage',
      type: 'combo',
      label: 'Sprache des Prompts',
      half: true,
      default: 'Deutsch',
      options: ['Deutsch', 'English'],
    },
    {
      id: 'variants',
      type: 'slider',
      label: 'Fassungen im Ergebnis',
      min: 1,
      max: 5,
      step: 1,
      default: 1,
      format: (n) => (n === 1 ? 'eine Fassung' : `${n} Fassungen zum Vergleichen`),
    },
  ],
  outputs: [{ key: 'prompt', label: 'Prompt', primary: true }],
  build,
  ai: {
    system: [
      'You are an expert prompt engineer for AI writing assistants. Turn the parameters and the draft into a prompt that makes a language model write the requested text well on the first attempt.',
      'A strong writing prompt states the role, the exact text type, topic and purpose, the audience and what they already know, tone and form of address, length, language, structure, the facts to use and what to avoid. Explain the purpose behind constraints where it helps the model decide.',
      'Apply the conventions of the text type and platform (for example hook and line breaks for social posts, subject line for emails and newsletters, inverted pyramid for press releases, thesis and evidence for analyses).',
      'Never invent facts about the topic. Where the user gave no material, instruct the writing model to use placeholders in square brackets or to ask.',
      'Keep every parameter the user set. Write the prompt in the prompt language named in the parameters; the text language may differ and must be stated inside the prompt.',
      'Do not write the text itself; write the prompt. Variants should differ in angle or structure, not only in wording.',
    ].join('\n'),
  },
}

export default category
