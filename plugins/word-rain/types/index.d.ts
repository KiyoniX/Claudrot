export type Word = { id: number; text: string; x: number; born: number; speed: number }
export type Rain = {
  status: 'menu' | 'run' | 'pause' | 'dead'
  lang: number
  cursor: number
  start: number
  pausedAt: number
  t: number
  words: Word[]
  nextSpawn: number
  buffer: string
  lives: number
  score: number
  combo: number
  typed: number
  destroyed: number
  errorAt: number
  hit: { text: string; at: number }
  best: Record<string, number>
}

declare module 'claude-code' {
  interface PluginState {
    'word-rain': { game: Shaped<Rain> }
  }
}
