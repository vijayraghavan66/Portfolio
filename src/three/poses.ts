import { bays } from './server'

/** One shot per section, framed like a product catalogue: straight on, centred, one subject.
 *  Angles in degrees. d is distance. sx/sy move the picture by a share of the screen. veil darkens the left (1) or right (-1), low the bottom.
 *  open lifts the lid away, cap floats it above, up separates the parts, sink > 1 clears the coolers out of frame, mem raises the memory. env scales what metal reflects. go carries the portrait's dots onto the server (1), alive brings its light up. */
const base = { az: 0, el: 6, d: 13, x: 0, y: 0, z: 0, sx: 0, sy: 0, open: 0, cap: 0, up: 0, sink: 0, mem: 0, cable: 0, wide: 0, veil: 0, low: 0, flow: 0, key: 1, env: 1, pull: 0, go: 1, alive: 1, bay: [0, 0, 0, 0, 0, 0] }
export type Pose = typeof base

/** Distance at which `w` units fill the width of the screen. */
const span = (w: number) => w / (0.4802 * Math.min(2.3, Math.max(1.45, innerWidth / innerHeight)))

export function pose(name: string, phone: boolean): Pose {
  const n = Number(name.split('-')[1] ?? 0) % 6, bay = base.bay.map((_, i) => (i === n ? 1 : 0)), p = (o: Partial<Pose>): Pose => ({ ...base, ...o })
  const shut = (o: Partial<Pose>) => p(phone ? { az: 30, el: 22, d: 15.4, sy: -0.06, ...o } : { el: 6, d: span(5.5), z: 2.75, sy: -0.03, ...o })
  const macro = { open: 1, sink: 2, flow: 1, key: 0.62, low: 1, sy: phone ? -0.14 : -0.075, wide: 3 }
  if (name.startsWith('drive') || name.startsWith('open')) return p({ az: 0, el: 56, d: phone ? 5.4 : span(3.7), x: bays[n].x, y: bays[n].y, z: 3.5, sx: phone ? 0 : 0.24, sy: phone ? (name[0] === 'o' ? -0.29 : 0.12) : 0, bay, veil: phone ? 0 : 1 })
  switch (name) {
    case 'exploded': return p({ az: 32, el: 19, d: phone ? (innerHeight < 700 ? 18 : 15.4) : 17, y: 1.25, z: -0.1, sy: phone ? -0.15 : 0.02, cap: 1, up: 1, sink: 1, flow: 1, key: 0.95, bay: [0.4, 0.4, 0.4, 0.4, 0.4, 0.4] })
    case 'rest': return p({ az: 180, el: 3, d: phone ? 6.3 : span(3.6), x: -0.5, y: -0.05, z: -2.72, sy: phone ? -0.14 : -0.06, low: 1, cable: 1, key: 0.8, wide: 5 })
    case 'sql': return p({ ...macro, az: 76, el: 13, env: 0.6, d: phone ? 4 : 2.4, x: 0.42, y: 1.03, z: -1.15, mem: 1, wide: 4 })
    case 'java': return p({ ...macro, el: 89, env: 0.16, key: 0.5, d: phone ? 3.6 : 2.25, x: -1.18, y: -0.25, z: -1.15 })
    case 'ai': return p({ ...macro, el: 89, env: 0.16, key: 0.5, d: phone ? 3.6 : 2.25, x: 1.18, y: -0.25, z: -1.15 })
    case 'rack': return p({ el: phone ? 18 : 21, env: 0.75, d: phone ? 10.6 : span(5.6), z: 2.75, sy: phone ? -0.145 : -0.11, pull: 1 })
    case 'land': return shut({ low: phone ? 1 : 0.9 })
    case 'away': return p({ az: 0, el: 12, d: 14, sy: 1.3 })
    case 'rear': return p({ az: 180, el: 7, d: phone ? 9.9 : span(5.5), x: 0, z: -2.72, sy: phone ? -0.06 : -0.05, cable: 1, low: 0.9 })
    case 'lost': return p({ az: 24, el: 24, d: 13, sx: phone ? 0 : 0.08, sy: phone ? 0.05 : 0.16, bay: [1, 0.5, 0.8, 0, 0.7, 0.35] })
    default: return shut({ go: 0, alive: 0 })
  }
}
export function mix(a: Pose, b: Pose, t: number): Pose {
  const o = { ...a, bay: a.bay.map((v, i) => v + (b.bay[i] - v) * t) }
  for (const k of Object.keys(base) as (keyof Pose)[]) if (k !== 'bay') o[k] = (a[k] as number) + ((b[k] as number) - (a[k] as number)) * t
  return o
}
