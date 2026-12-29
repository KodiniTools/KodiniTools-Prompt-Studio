import type { CategoryTemplate } from '../../types'

/**
 * Vorlagen für Blender-Animationen. Sie setzen Technik und Look, aber nie Motiv oder Ablauf,
 * damit eigener Text erhalten bleibt. Jede Vorlage setzt dieselben Felder, sonst blieben beim
 * Wechsel Werte der vorherigen Vorlage stehen.
 */
interface Row {
  animation: string
  style: string
  camera: string
  lens: string
  lighting: string
  effects: string[]
  techniques: string[]
  format: string
  duration: number
  loop: boolean
}

const WIDE = '1920 × 1080 (16:9)'
const SHORTS = '1080 × 1920 (9:16)'

const row = (group: string, label: string, values: Row): CategoryTemplate => ({
  group,
  label,
  values: { ...values },
})

export const BLENDER_TEMPLATES: readonly CategoryTemplate[] = [
  row('Technik erklärt (YouTube)', 'Mechanik (z. B. Handbremse)', {
    animation: 'technical explainer, mechanism in operation',
    style: 'clean technical explainer look, neutral background, clear color coding',
    camera: 'from overview to close-up of the mechanism',
    lens: '50 mm, everything in focus',
    lighting: 'three-point lighting with soft area lights',
    effects: [],
    techniques: [
      'cutaway cross-section through the housing',
      'highlight the active part and dim the rest',
      'arrows for force and direction of movement',
      'labels with leader lines',
    ],
    format: WIDE,
    duration: 20,
    loop: false,
  }),
  row('Technik erklärt (YouTube)', 'Hydraulik (z. B. Ventil, Pendelachssperre)', {
    animation: 'technical explainer, mechanism in operation',
    style: 'clean technical explainer look, neutral background, clear color coding',
    camera: 'from overview to close-up of the mechanism',
    lens: '50 mm, everything in focus',
    lighting: 'bright, even studio light on a seamless backdrop',
    effects: [],
    techniques: [
      'cutaway cross-section through the housing',
      'color-coded fluid: red for high pressure, blue for return flow',
      'arrows for force and direction of movement',
      'labels with leader lines',
    ],
    format: WIDE,
    duration: 20,
    loop: false,
  }),
  row('Technik erklärt (YouTube)', 'Elektronik (z. B. Fernbedienung)', {
    animation: 'technical explainer, mechanism in operation',
    style: 'clean technical explainer look, neutral background, clear color coding',
    camera: 'from overview to close-up of the mechanism',
    lens: '50 mm, everything in focus',
    lighting: 'three-point lighting with soft area lights',
    effects: [],
    techniques: [
      'transparent housing with visible inner parts',
      'glowing signal path along the circuit',
      'highlight the active part and dim the rest',
      'labels with leader lines',
    ],
    format: WIDE,
    duration: 20,
    loop: false,
  }),
  row('Technik erklärt (YouTube)', 'Gerät zerlegen', {
    animation: 'exploded view, parts separate and reassemble',
    style: 'clean technical explainer look, neutral background, clear color coding',
    camera: 'orbit around the subject',
    lens: '50 mm, everything in focus',
    lighting: 'bright, even studio light on a seamless backdrop',
    effects: [],
    techniques: ['exploded view with named parts', 'labels with leader lines'],
    format: WIDE,
    duration: 15,
    loop: false,
  }),
  row('Technik erklärt (YouTube)', 'YouTube Short: eine Funktion', {
    animation: 'technical explainer, mechanism in operation',
    style: 'clean technical explainer look, neutral background, clear color coding',
    camera: 'from overview to close-up of the mechanism',
    lens: '50 mm, everything in focus',
    lighting: 'three-point lighting with soft area lights',
    effects: [],
    techniques: [
      'transparent housing with visible inner parts',
      'highlight the active part and dim the rest',
      'slow motion at the key moment',
      'labels with leader lines',
    ],
    format: SHORTS,
    duration: 20,
    loop: false,
  }),
  row('Marke & Produkt', 'Logo-Reveal', {
    animation: 'logo reveal',
    style: 'photorealistic, physically based materials',
    camera: 'slow dolly in',
    lens: '50 mm, everything in focus',
    lighting: 'dark scene with strong rim light',
    effects: ['subtle bloom on bright areas'],
    techniques: [],
    format: WIDE,
    duration: 5,
    loop: false,
  }),
  row('Marke & Produkt', 'Produkt-Drehteller', {
    animation: 'product turntable, constant 360° rotation',
    style: 'clean studio product look',
    camera: 'static camera',
    lens: '85 mm, shallow depth of field on the subject',
    lighting: 'bright, even studio light on a seamless backdrop',
    effects: [],
    techniques: [],
    format: WIDE,
    duration: 8,
    loop: true,
  }),
  row('Marke & Produkt', 'Explosionsansicht', {
    animation: 'exploded view, parts separate and reassemble',
    style: 'clean studio product look',
    camera: 'orbit around the subject',
    lens: '50 mm, everything in focus',
    lighting: 'three-point lighting with soft area lights',
    effects: [],
    techniques: [],
    format: WIDE,
    duration: 10,
    loop: false,
  }),
  row('Motion Graphics', '3D-Text / Titel', {
    animation: 'animated 3D text',
    style: 'minimal motion graphics, bold flat colors',
    camera: 'slow dolly in',
    lens: '35 mm, natural perspective',
    lighting: 'three-point lighting with soft area lights',
    effects: ['motion blur'],
    techniques: [],
    format: WIDE,
    duration: 4,
    loop: false,
  }),
  row('Motion Graphics', 'Abstrakter Loop-Hintergrund', {
    animation: 'abstract motion graphics with procedural geometry',
    style: 'neon cyberpunk, emissive materials',
    camera: 'static camera',
    lens: '35 mm, natural perspective',
    lighting: 'colored neon lights',
    effects: ['procedural noise displacement', 'subtle bloom on bright areas'],
    techniques: [],
    format: WIDE,
    duration: 10,
    loop: true,
  }),
  row('Motion Graphics', 'Diagramm / Infografik', {
    animation: 'animated chart or infographic',
    style: 'minimal motion graphics, bold flat colors',
    camera: 'orthographic isometric view',
    lens: '50 mm, everything in focus',
    lighting: 'bright, even studio light on a seamless backdrop',
    effects: [],
    techniques: [],
    format: WIDE,
    duration: 8,
    loop: false,
  }),
  row('Szene & Figur', 'Kamerafahrt durch eine Szene', {
    animation: 'camera fly-through',
    style: 'photorealistic, physically based materials',
    camera: 'fly-through along a curve path',
    lens: '24 mm wide angle',
    lighting: 'warm low sun, long shadows',
    effects: ['volumetric fog', 'motion blur'],
    techniques: [],
    format: WIDE,
    duration: 12,
    loop: false,
  }),
  row('Szene & Figur', 'Isometrisches Diorama', {
    animation: 'object animation with keyframes',
    style: 'isometric miniature diorama',
    camera: 'orthographic isometric view',
    lens: '50 mm, everything in focus',
    lighting: 'three-point lighting with soft area lights',
    effects: [],
    techniques: [],
    format: WIDE,
    duration: 8,
    loop: true,
  }),
  row('Szene & Figur', 'Einfache Low-Poly-Figur', {
    animation: 'simple character animation',
    style: 'low poly, flat shaded',
    camera: 'tracking shot following the subject',
    lens: '35 mm, natural perspective',
    lighting: 'procedural daylight sky',
    effects: [],
    techniques: [],
    format: WIDE,
    duration: 6,
    loop: false,
  }),
  row('Szene & Figur', 'Physik: fallende Objekte', {
    animation: 'physics simulation',
    style: 'clay render, soft matte materials',
    camera: 'static camera',
    lens: '50 mm, everything in focus',
    lighting: 'three-point lighting with soft area lights',
    effects: ['rigid body physics'],
    techniques: [],
    format: WIDE,
    duration: 6,
    loop: false,
  }),
]
