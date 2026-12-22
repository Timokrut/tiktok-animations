import { dimensions, splitHeight } from './engine.js'
import { sampleRate } from './audio.js'

export function exportSettings(p, total) {
  const [width, height] = dimensions(p)
  const top = splitHeight(p, height)
  const frames = p.format === 'png' ? 1 : Math.max(2, Math.round(total * p.fps))
  const alpha = !top && p.transparent && ['png', 'mov', 'webm'].includes(p.format)
  return { width, height, top, frames, alpha }
}

// Approximate bytes, calibrated on local exports of both scene types. CRF
// encoders vary with motion and detail, so this is not a target bitrate.
export function estimateBytes(p, timing) {
  const { width, height, top, frames, alpha } = exportSettings(p, timing.total)
  const animation = width * (height - top)
  const video = width * top
  const fight = p.mode === 'fight'
  const seconds = frames / p.fps

  // Stills, GIF and ProRes store each frame independently.
  if (p.format === 'png') return (fight ? 55000 : 129000) * (animation / 230400) ** 0.58 + video * 1.35
  if (p.format === 'gif') return frames * (animation * (fight ? 0.1 : 0.23) + video * 0.45)

  const voice = top > 0 && p.sourceVolume > 0
  const sound = voice || (p.sound !== 'off' && p.volume > 0)
  const audio = sound ? seconds * (voice ? 2 : 1) * (p.format === 'mov' ? sampleRate * 2 : 8000) : 0
  if (p.format === 'mov') {
    const perFrame = (fight ? 62000 : 90000) * (animation / 230400) ** 0.7
    return frames * (perFrame + (alpha ? animation * (fight ? 0.34 : 1.15) : video * 0.45)) + audio
  }

  // H.264 and VP9 reuse neighboring frames. Slower motion and a static
  // winner hold cost fewer bytes. A recording has its own motion rate.
  const vp9 = p.format === 'webm'
  const quality = { standard: 0.55, high: 1, max: 1.65 }[p.quality]
  const speed = Math.min(1, (2 / timing.duration) ** (vp9 ? 0.2 : 0.32))
  const active = timing.duration + (timing.total - timing.duration) * 0.08
  const base = (fight ? 112000 : 200000) * Math.sqrt(animation / 518400)
  const motion = base * speed * active * (p.fps / 30) ** (vp9 ? 0.86 : 0.38)
  const recording = video * 0.5 * seconds * (p.fps / 30) ** 0.12
  return (motion * (alpha ? 1.45 : 1) + recording) * quality + audio
}

export function fileSize(bytes) {
  const units = ['Б', 'КБ', 'МБ', 'ГБ', 'ТБ']
  let unit = 0
  while (bytes >= 1000 && unit < units.length - 1) {
    bytes /= 1000
    unit++
  }
  return bytes.toLocaleString('ru-RU', { maximumFractionDigits: bytes < 100 ? 1 : 0 }) + ' ' + units[unit]
}
