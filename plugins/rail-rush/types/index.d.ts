export type Kind = 'wall' | 'low' | 'high' | 'coin'
export type Obstacle = { lane: number; y: number; kind: Kind; dodged?: boolean }
export type Game = {
  status: 'ready' | 'run' | 'pause' | 'dead'
  lane: number
  jump: number
  duck: number
  tick: number
  dist: number
  score: number
  coins: number
  bonus: number
  flash: number
  best: number
  nextSpawn: number
  obs: Obstacle[]
}

declare module 'claude-code' {
  interface PluginState {
    'rail-rush': { game: Shaped<Game> }
  }
}
