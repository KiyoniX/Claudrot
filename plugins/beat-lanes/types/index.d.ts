export type Note = { id: number; lane: number; time: number }
export type Judge = { text: string; at: number; color: string }
export type Beat = {
  status: 'ready' | 'run' | 'pause' | 'dead'
  start: number
  pausedAt: number
  t: number
  notes: Note[]
  nextStep: number
  step: number
  bpm: number
  lastLane: number
  score: number
  combo: number
  maxCombo: number
  health: number
  judge: Judge
  press: number[]
  perfect: number
  great: number
  good: number
  miss: number
  best: number
}

declare module 'claude-code' {
  interface PluginState {
    'beat-lanes': { game: Shaped<Beat> }
  }
}
