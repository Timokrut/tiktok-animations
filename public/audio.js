export const sampleRate = 44100
export function tone(e, p) {
  const loud = e.type !== 'bounce',
    pop = p.sound === 'pop',
    piano = p.sound === 'piano'
  const freq =
    (pop ? 310 : piano ? 262 : 523) * 2 ** (([0, 2, 4, 7, 9, 12, 14, 16][e.id % 8] + (loud ? 0 : -12)) / 12)
  const length = pop ? 0.13 : piano ? 0.51 : 0.34
  const samples = new Float32Array(Math.floor(sampleRate * length))
  const gain = ((loud ? 0.45 : 0.2) * p.volume) / 100
  for (let i = 0; i < samples.length; i++) {
    const t = i / sampleRate,
      u = t / length,
      phase = Math.PI * 2 * freq * t * (pop ? 1.4 - u * 0.55 : 1)
    samples[i] =
      gain *
      Math.min(1, t * 400) *
      Math.exp(-6 * u) *
      (Math.sin(phase) + 0.24 * Math.sin(phase * (piano ? 2 : 2.51)))
  }
  return samples
}
