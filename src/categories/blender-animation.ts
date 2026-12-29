import type { CategoryDef, Values } from '../types'
import { bool, list, num, sentence, str } from './helpers'
import { BLENDER_TEMPLATES } from './tables/blender-templates'

/** Startwert, im Formular änderbar. */
const CHANNEL =
  'YouTube-Kanal „Technik einfach erklärt“: kurze, verständliche 3D-Erklärvideos und Shorts für neugierige Laien, Technik-Fans und Handwerker. Themen: Fahrzeugtechnik (Handbremse, Zentralverriegelung, Sensoren), Baumaschinen und Hydraulik (Pendelachssperre, Ventile, Antriebe), Elektronik und Alltag (Fernbedienung, Schaltungen, Haushaltsgeräte).'

const SCRIPT_MODE = 'Python-Skript (bpy) zum Einfügen'
const MCP_MODE = 'Claude steuert Blender direkt (MCP)'

const DEFAULT_FPS = 30

/** Hauptversion aus „5.3“, „4.5 LTS“, „Blender 5.2“; null, wenn keine erkennbar ist. */
export function blenderMajor(version: string): number | null {
  const match = /(\d+)(?:\.\d+)?/.exec(version)
  return match ? Number(match[1]) : null
}

/** Bildrate aus Freitext („30“, „29,97 fps“); ungültige Werte fallen auf 30 zurück. */
export function parseFps(text: string): number {
  const fps = Number(/\d+(?:[.,]\d+)?/.exec(text)?.[0].replace(',', '.'))
  return fps > 0 ? fps : DEFAULT_FPS
}

/** Zeilen des Ablaufs. Anders als `lines()` bleiben Zeitangaben wie „1.5 s“ unangetastet. */
function beats(text: string): string[] {
  return text
    .split('\n')
    .map((line) => line.replace(/^\s*(?:[-*•]|\d+[.)])\s+/, '').trim())
    .filter(Boolean)
}

function section(title: string, items: ReadonlyArray<string | false>): string {
  const body = items.filter(Boolean)
  return body.length === 0 ? '' : `# ${title}\n${body.join('\n')}`
}

/**
 * Regeln zur Python-Schnittstelle. Blender 5.0 hat mehrere Aufrufe entfernt, die in älterem
 * Beispielcode noch überall stehen. Geprüft mit bpy 4.5.18 und 5.3.1.
 */
function apiRules(major: number | null, format: string): string[] {
  const video = /mp4|h\.?26|mov|webm|mkv|video/i.test(format)
  const modern = [
    'EEVEE is called "BLENDER_EEVEE".',
    'Action.fcurves no longer exists. Read F-curves with bpy_extras.anim_utils.action_get_channelbag_for_slot(action, animation_data.action_slot).fcurves.',
    'Scene.node_tree no longer exists. The compositor uses scene.compositing_node_group.',
    `Set render.image_settings.media_type to ${video ? '"VIDEO" before file_format = "FFMPEG"' : '"IMAGE" before choosing file_format'}.`,
  ]
  const legacy = [
    'EEVEE is called "BLENDER_EEVEE_NEXT" in 4.2 to 4.5 and "BLENDER_EEVEE" before 4.2.',
    'Read F-curves with action.fcurves. The compositor uses scene.use_nodes and scene.node_tree.',
    `render.image_settings.media_type does not exist yet; set ${video ? 'file_format = "FFMPEG"' : 'file_format'} directly.`,
  ]
  if (major === null) {
    return [
      'Check bpy.app.version and support both API generations:',
      ...modern.map((rule) => `Blender 5.0 and newer: ${rule}`),
      ...legacy.map((rule) => `Blender 4.x: ${rule}`),
    ]
  }
  return major >= 5 ? modern : legacy
}

/** Regeln für technische Erklärvideos; leer, wenn keines der Erklär-Felder gesetzt ist. */
function explainerRules(values: Values): string[] {
  const principle = beats(str(values, 'principle'))
  const techniques = list(values, 'techniques')
  const labels = beats(str(values, 'labels'))
  if (principle.length + techniques.length + labels.length === 0) return []
  return [
    principle.length > 0 && `What the viewer should understand: ${principle.join('; ')}`,
    techniques.length > 0 && `Show it with: ${techniques.join(', ')}`,
    labels.length > 0 &&
      `Text labels, spelled exactly like this: ${labels.map((label) => `"${label}"`).join(', ')}. They face the camera, stay readable on a phone and appear only while their part is being explained.`,
    'The mechanism must work correctly: connect moving parts with parents, constraints or drivers so that one movement causes the next, with correct pivot points, directions and ratios. Parts must not pass through each other.',
    'Simplify shapes where it helps, but not the working principle. If you are unsure how the real part is built, tell me instead of inventing it.',
    'Explain one step at a time, keep each part in the same color throughout and pause briefly after each key moment.',
  ].filter((rule): rule is string => typeof rule === 'string')
}

/** Hochformat (Shorts, Reels), erkannt an den Pixelmassen oder am Seitenverhältnis. */
export function isVertical(format: string): boolean {
  const size = /(\d+)\s*[×x:]\s*(\d+)/i.exec(format)
  return size !== null && Number(size[1]) / Number(size[2]) < 0.7
}

function motionRules(values: Values, frames: number): string[] {
  return [
    `Use frames 1 to ${frames} (frame_start = 1, frame_end = ${frames}) and derive every keyframe from the frame rate, not from hard-coded numbers.`,
    'Choose the interpolation of every keyframe on purpose: linear for constant rotation, eased for starts and stops.',
    bool(values, 'loop') &&
      `Seamless loop: the pose on frame ${frames + 1} must equal frame 1, so key the closing pose on frame ${frames + 1} and render only up to frame ${frames}.`,
  ].filter((rule): rule is string => typeof rule === 'string')
}

const category: CategoryDef = {
  id: 'blender-animation',
  label: 'Blender-Animation',
  description: 'Aufträge, mit denen Claude 3D-Animationen in Blender baut',
  order: 25,
  templateLabel: 'Animations-Vorlage',
  templates: BLENDER_TEMPLATES,
  fields: [
    {
      id: 'mode',
      type: 'combo',
      label: 'Umsetzung',
      half: true,
      default: SCRIPT_MODE,
      options: [SCRIPT_MODE, MCP_MODE],
      hint: 'Skript: in Blender unter „Scripting“ einfügen. MCP: Claude ist mit Blender verbunden.',
    },
    {
      id: 'version',
      type: 'combo',
      label: 'Blender-Version',
      half: true,
      default: '5.3',
      options: ['5.3', '5.2 LTS', '4.5 LTS', '4.2 LTS'],
      hint: 'Steht beim Start von Blender im Begrüssungsfenster. Wichtig, weil alte Skripte in 5.x abbrechen.',
    },
    {
      id: 'idea',
      type: 'textarea',
      label: 'Motiv & Szene',
      rows: 3,
      placeholder: 'z. B. goldenes Logo „KodiniTools“ über einer dunkelblauen, spiegelnden Fläche',
    },
    {
      id: 'timeline',
      type: 'textarea',
      label: 'Ablauf',
      rows: 4,
      placeholder:
        'Ein Schritt pro Zeile, gern mit Zeit:\n0–2 s: Logo dreht sich ins Bild\n2–4 s: Licht streift über die Kanten',
      hint: 'Leer lassen = Claude schlägt einen passenden Ablauf vor.',
    },
    {
      id: 'principle',
      type: 'textarea',
      label: 'Funktionsprinzip (für Erklärvideos)',
      rows: 3,
      placeholder:
        'Was löst was aus? Ein Schritt pro Zeile:\nHebel wird gezogen\nSeilzug spannt sich\nBremsbacken drücken gegen die Trommel',
      hint: 'Je genauer die Wirkungskette, desto eher stimmt die Technik. Prüfe das Ergebnis fachlich.',
    },
    {
      id: 'techniques',
      type: 'chips',
      label: 'Erklärtechniken',
      options: [
        'cutaway cross-section through the housing',
        'transparent housing with visible inner parts',
        'exploded view with named parts',
        'highlight the active part and dim the rest',
        'arrows for force and direction of movement',
        'color-coded fluid: red for high pressure, blue for return flow',
        'glowing signal path along the circuit',
        'slow motion at the key moment',
        'labels with leader lines',
      ],
    },
    {
      id: 'labels',
      type: 'textarea',
      label: 'Beschriftungen im Bild',
      rows: 2,
      placeholder: 'Ein Begriff pro Zeile, z. B.\nSeilzug\nBremsbacke',
      hint: 'Erscheinen genau in dieser Schreibweise im Video.',
    },
    {
      id: 'animation',
      type: 'combo',
      label: 'Animationsart',
      default: 'object animation with keyframes',
      options: [
        'object animation with keyframes',
        'technical explainer, mechanism in operation',
        'logo reveal',
        'product turntable, constant 360° rotation',
        'animated 3D text',
        'exploded view, parts separate and reassemble',
        'camera fly-through',
        'abstract motion graphics with procedural geometry',
        'simple character animation',
        'animated chart or infographic',
        'physics simulation',
      ],
    },
    {
      id: 'style',
      type: 'combo',
      label: 'Stil / Look',
      default: 'photorealistic, physically based materials',
      options: [
        'photorealistic, physically based materials',
        'clean studio product look',
        'clean technical explainer look, neutral background, clear color coding',
        'low poly, flat shaded',
        'clay render, soft matte materials',
        'stylized cartoon with toon shading',
        'minimal motion graphics, bold flat colors',
        'neon cyberpunk, emissive materials',
        'isometric miniature diorama',
      ],
    },
    {
      id: 'materials',
      type: 'textarea',
      label: 'Materialien & Farben',
      rows: 2,
      placeholder: 'z. B. gebürstetes Gold (#C9A227), Hintergrund Navy (#0B1B3A)',
    },
    {
      id: 'camera',
      type: 'combo',
      label: 'Kamera',
      half: true,
      default: 'slow dolly in',
      options: [
        'static camera',
        'slow dolly in',
        'slow dolly out',
        'orbit around the subject',
        'from overview to close-up of the mechanism',
        'low angle, rising crane move',
        'tracking shot following the subject',
        'fly-through along a curve path',
        'top-down view',
        'orthographic isometric view',
      ],
    },
    {
      id: 'lens',
      type: 'combo',
      label: 'Objektiv & Schärfe',
      half: true,
      default: '50 mm, everything in focus',
      options: [
        '50 mm, everything in focus',
        '85 mm, shallow depth of field on the subject',
        '35 mm, natural perspective',
        '24 mm wide angle',
        '100 mm macro, shallow depth of field',
      ],
    },
    {
      id: 'lighting',
      type: 'combo',
      label: 'Licht',
      default: 'three-point lighting with soft area lights',
      options: [
        'three-point lighting with soft area lights',
        'bright, even studio light on a seamless backdrop',
        'dark scene with strong rim light',
        'warm low sun, long shadows',
        'procedural daylight sky',
        'colored neon lights',
      ],
    },
    {
      id: 'effects',
      type: 'chips',
      label: 'Effekte & Simulation',
      options: [
        'motion blur',
        'subtle bloom on bright areas',
        'volumetric fog',
        'particles',
        'rigid body physics',
        'cloth simulation',
        'smoke or fire',
        'fluid simulation',
        'procedural noise displacement',
      ],
      hint: 'Simulationen brauchen Zeit zum Berechnen, Rauch und Flüssigkeit am meisten.',
    },
    {
      id: 'duration',
      type: 'slider',
      label: 'Dauer',
      half: true,
      min: 1,
      max: 60,
      step: 1,
      default: 6,
      unit: 'Sekunden',
      hint: 'Längeres Video: pro Szene einen eigenen Auftrag erstellen.',
    },
    {
      id: 'fps',
      type: 'combo',
      label: 'Bilder pro Sekunde',
      half: true,
      default: '30',
      options: ['24', '25', '30', '60'],
    },
    {
      id: 'format',
      type: 'combo',
      label: 'Bildformat',
      half: true,
      default: '1920 × 1080 (16:9)',
      options: [
        '1920 × 1080 (16:9)',
        '3840 × 2160 (16:9, 4K)',
        '1080 × 1920 (9:16)',
        '1080 × 1080 (1:1)',
        '1080 × 1350 (4:5)',
      ],
    },
    {
      id: 'engine',
      type: 'combo',
      label: 'Render-Engine',
      half: true,
      default: 'EEVEE',
      options: ['EEVEE', 'Cycles'],
      hint: 'EEVEE rendert schnell, Cycles realistischer und deutlich langsamer.',
    },
    {
      id: 'output',
      type: 'combo',
      label: 'Ausgabe',
      default: 'MP4 (H.264)',
      options: ['MP4 (H.264)', 'PNG sequence', 'PNG sequence with transparent background'],
      hint: 'PNG-Sequenz: Ein abgebrochenes Rendering lässt sich fortsetzen.',
    },
    {
      id: 'loop',
      type: 'toggle',
      label: 'Nahtlose Schleife',
      default: false,
      hint: 'Das letzte Bild geht ohne Sprung ins erste über.',
    },
    {
      id: 'assets',
      type: 'textarea',
      label: 'Eigene Dateien',
      rows: 2,
      placeholder: 'Ein Pfad pro Zeile, z. B. C:\\Projekte\\logo.svg',
      hint: 'Modelle, Logos, Texturen oder Schriften, die Claude laden soll.',
    },
    {
      id: 'rules',
      type: 'chips',
      label: 'Vorgaben an Claude',
      default: [
        'Put all adjustable values (colors, timing, sizes) at the top of the script',
        'Do not start the final render automatically',
      ],
      options: [
        'Put all adjustable values (colors, timing, sizes) at the top of the script',
        'Do not start the final render automatically',
        'Write code comments in German',
        'Ask me before you start if something important is unclear',
        'Keep the scene light enough for a laptop without a dedicated GPU',
        'Keep existing objects in my file untouched',
      ],
    },
    {
      id: 'channel',
      type: 'textarea',
      label: 'Kanal & Zielgruppe',
      rows: 4,
      default: CHANNEL,
      hint: 'Daran richtet Claude Themenvorschläge und das Ausfüllen aus. Steht nicht im Auftrag.',
      inBrief: () => false,
    },
    {
      id: 'extra',
      type: 'textarea',
      label: 'Weitere Wünsche',
      rows: 2,
      placeholder: 'Was sonst noch wichtig ist oder vermieden werden soll.',
    },
  ],
  autofill: {
    fields: [
      'idea',
      'timeline',
      'principle',
      'techniques',
      'labels',
      'animation',
      'style',
      'materials',
      'camera',
      'lens',
      'lighting',
      'effects',
      'duration',
      'loop',
    ],
    contextField: 'channel',
    placeholder: 'z. B. Zentralverriegelung (oder leer lassen)',
    choice: {
      field: 'format',
      label: 'Bildformat',
      options: [
        { label: 'Video (16:9)', value: '1920 × 1080 (16:9)' },
        { label: 'Short (9:16)', value: '1080 × 1920 (9:16)' },
      ],
    },
    guide: [
      'The form describes one 3D animation that is built in Blender from simple geometry by a script. Think like an engineer and a director of explainer videos.',
      'Topics are single mechanisms or devices whose working principle can be shown by visible movement or flow. Leave out anything that needs realistic people or animals.',
      'Technical correctness comes first: describe how the device really works, name the common design if there are several, and leave out details you are not sure of.',
      'Write idea, timeline, principle, labels and materials in German with Swiss spelling (ss instead of ß). Copy listed values in English exactly as given.',
      'idea: two or three sentences on what is visible, its parts, and from which side. timeline: one beat per line in the form "0–4 s: …", covering the whole duration. principle: the chain of cause and effect, one step per line. labels: three to six short part names, one per line. materials: one color with hex code per functional part.',
      'If the topic is not a technical one (for example a logo or a title), leave principle, techniques and labels empty.',
      'duration: 15 to 30 seconds for explainers, shorter for logos and titles. effects: only if the topic needs them. loop: "yes" only if the user asks for it.',
    ].join('\n'),
  },
  outputs: [{ key: 'prompt', label: 'Auftrag für Claude', primary: true }],
  build: (values) => {
    const idea = str(values, 'idea')
    if (idea === '') return { prompt: '' }

    const mode = str(values, 'mode')
    const version = str(values, 'version').replace(/^blender\s*/i, '')
    const blender = version ? `Blender ${version}` : 'Blender'
    const steps = beats(str(values, 'timeline'))
    const assets = beats(str(values, 'assets'))
    const effects = list(values, 'effects')
    const seconds = num(values, 'duration', 6)
    const fps = parseFps(str(values, 'fps'))
    const frames = Math.max(1, Math.round(seconds * fps))
    const output = str(values, 'output')
    const line = (label: string, value: string): string | false =>
      value !== '' && `- ${label}: ${value}`
    const bullet = (text: string): string => `- ${text}`

    const task =
      mode === MCP_MODE
        ? `Build this animation directly in ${blender} through the connected Blender tools.`
        : mode === SCRIPT_MODE || mode === ''
          ? `Write one complete Python script (bpy) that builds this animation in ${blender}.`
          : `Create this animation in ${blender}. How to deliver it: ${sentence(mode)}`

    const delivery =
      mode === MCP_MODE
        ? [
            'Work in small steps: scene and materials, light and camera, animation, render settings.',
            'After each step, check the result with a viewport image if your tools allow it, and fix problems before you go on.',
            'At the end, tell me what you built and how I start the render.',
          ]
        : [
            'Return the script in a single code block, complete and without placeholders.',
            'It must run from the Text Editor in the Scripting workspace without extra add-ons, and running it twice must not create duplicates.',
            'After the script, explain in a few short steps how I run it, preview it and start the render.',
          ]

    const parts = [
      section('Task', [task]),
      section('Scene', [
        idea,
        line('Type of animation', str(values, 'animation')),
        line('Style', str(values, 'style')),
        line('Materials and colors', beats(str(values, 'materials')).join('; ')),
        line('Lighting', str(values, 'lighting')),
        line('Effects', effects.join(', ')),
      ]),
      section('How it works', explainerRules(values).map(bullet)),
      section(
        'Timeline',
        steps.length > 0
          ? steps.map((step, i) => `${i + 1}. ${step}`)
          : [
              bool(values, 'loop')
                ? `Plan one continuous movement over the ${seconds} seconds, without an opening or a resting final pose, so that it can loop.`
                : `Plan a clear sequence for the ${seconds} seconds: opening, main movement, resting final pose.`,
            ],
      ),
      section('Camera', [
        line('Movement', str(values, 'camera')),
        line('Lens', str(values, 'lens')),
        '- Keep the subject fully in frame unless the timeline says otherwise.',
        isVertical(str(values, 'format')) &&
          '- Vertical video: fill the height, and keep labels and key parts away from the right edge and the bottom quarter, where the Shorts buttons and title cover the picture.',
      ]),
      section('Render settings', [
        `- Length: ${seconds} seconds at ${fps} fps = ${frames} frames`,
        line('Resolution', str(values, 'format')),
        line('Engine', str(values, 'engine')),
        line('Output', output),
        '- Save to a "render" folder next to the .blend file. If the file has not been saved yet, use a folder in the home directory and print the full path.',
      ]),
      section('My files', assets.map(bullet)),
      section('Animation rules', motionRules(values, frames).map(bullet)),
      section('Blender Python API', [
        ...apiRules(blenderMajor(version), output).map(bullet),
        '- Prefer bpy.data and direct properties over bpy.ops where possible, because operators depend on the current context.',
      ]),
      section(
        'Requirements',
        [...list(values, 'rules'), ...beats(str(values, 'extra'))].map(bullet),
      ),
      section('Delivery', delivery.map(bullet)),
    ]
    return { prompt: parts.filter(Boolean).join('\n\n') }
  },
  ai: {
    system: [
      'You are a senior Blender technical artist. You write prompts that a user gives to Claude, which then builds a 3D animation in Blender, either by writing a Python script (bpy) or by controlling Blender through connected tools (MCP).',
      'Your output is the prompt, never the script itself. Do not include Python code beyond the names of properties and functions.',
      'Write the prompt in English, whatever language the user used. Keep names, text that appears in the animation, file paths and color values exactly as given.',
      'Keep the heading structure of the draft (# Task, # Scene, # Timeline, # Camera, # Render settings, # Animation rules, # Blender Python API, # Requirements, # Delivery, plus # How it works and # My files if present).',
      'Make the scene buildable: describe each object by its shape, approximate size in meters, position, material values (base color, metallic, roughness, emission) and how it can be made from primitives, curves, text objects, modifiers or Geometry Nodes. Avoid anything that needs hand sculpting or external assets the user did not list.',
      'Turn the timeline into beats with start and end times and the matching frame numbers. Beats must cover the whole length without exceeding it. For each beat say what moves, along which axis, from which value to which value, and with which easing.',
      'If the draft contains "# How it works", this is a technical explainer. Turn the working principle into a cause-and-effect chain that matches the timeline: for each step name the driving part, the driven part, the type of joint or link, the axis and the direction. Assign one color per part or function. Keep the labels exactly as written and do not translate them. Correct obvious technical errors openly in the prompt, and mark anything about the real construction that you are not sure of as "to be confirmed" instead of inventing it.',
      'For vertical videos, show the most interesting movement within the first two seconds.',
      'Apply animation principles where they fit: anticipation, overlap, settling, one clear focus at a time. The camera and the subject should not compete.',
      'Keep length, frame rate, frame count, resolution, engine, output, loop and all requirements exactly as set. Keep every rule under "Blender Python API" with its exact identifiers; do not add API claims you are not sure about.',
      'If several variants are requested, vary the staging, the timing and the camera work, not the subject or the technical settings.',
    ].join('\n'),
  },
}

export default category
