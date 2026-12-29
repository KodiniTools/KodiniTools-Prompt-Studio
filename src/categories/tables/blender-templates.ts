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
  duration: number
  loop: boolean
}

const row = (group: string, label: string, values: Row): CategoryTemplate => ({
  group,
  label,
  values: { ...values },
})

export const BLENDER_TEMPLATES: readonly CategoryTemplate[] = [
  row('Marke & Produkt', 'Logo-Reveal', {
    animation: 'logo reveal',
    style: 'photorealistic, physically based materials',
    camera: 'slow dolly in',
    lens: '50 mm, everything in focus',
    lighting: 'dark scene with strong rim light',
    effects: ['subtle bloom on bright areas'],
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
    duration: 6,
    loop: false,
  }),
]
