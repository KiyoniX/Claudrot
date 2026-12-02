import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register, Timer } from 'claude-code'

import type { Game, Kind, Obstacle } from '../types'

const PANE = 'rail-rush'
const TITLE = 'Rail Rush'
const H = 13 // rows of track drawn
const P = 11 // the runner's row
const LANE_W = 7
const TICK_MS = 80
const ACT_TICKS = 6 // how long a jump or a slide lasts
const DODGE_BONUS = 25 // points for jumping a barrier or sliding under a beam
const FLASH_TICKS = 8

const fresh = (best = 0): Game => ({
  status: 'ready',
  lane: 1,
  jump: 0,
  duck: 0,
  tick: 0,
  dist: 0,
  score: 0,
  coins: 0,
  bonus: 0,
  flash: 0,
  best,
  nextSpawn: 6,
  obs: [],
})

const game = atom({ plugin: 'rail-rush', key: 'game' } as const, fresh(), {
  shape: 'game-2',
})

const speedOf = (g: Game) => Math.min(1, 0.45 + g.tick / 1500)
const top = (o: Obstacle) => Math.floor(o.y) - (o.kind === 'wall' ? 2 : 0)
const covers = (o: Obstacle, row: number) =>
  row <= Math.floor(o.y) && row >= top(o)
const scoreOf = (g: Game) => Math.floor(g.dist) + g.coins * 10 + g.bonus

const die = (g: Game): Game => ({
  ...g,
  status: 'dead',
  best: Math.max(g.best, scoreOf(g)),
  score: scoreOf(g),
})

const spawnRow = (dist: number): Obstacle[] => {
  const lanes = [0, 1, 2].sort(() => Math.random() - 0.5)
  const count = Math.random() < 0.3 + Math.min(0.4, dist / 2000) ? 2 : 1
  const row: Obstacle[] = []
  for (const lane of lanes.slice(0, count)) {
    const r = Math.random()
    const kind: Kind = r < 0.4 ? 'wall' : r < 0.7 ? 'low' : 'high'
    row.push({ lane, y: -1, kind })
  }
  const free = lanes[count]
  if (free !== undefined && Math.random() < 0.55) {
    row.push({ lane: free, y: -1, kind: 'coin' })
    row.push({ lane: free, y: -3, kind: 'coin' })
  }

  return row
}

const step = (g: Game): Game => {
  if (g.status !== 'run') return g
  const speed = speedOf(g)
  let obs = g.obs
    .map(o => ({ ...o, y: o.y + speed }))
    .filter(o => top(o) < H)
  let next: Game = {
    ...g,
    tick: g.tick + 1,
    dist: g.dist + speed,
    jump: Math.max(0, g.jump - 1),
    duck: Math.max(0, g.duck - 1),
    flash: Math.max(0, g.flash - 1),
  }
  let coins = g.coins
  let bonus = g.bonus
  let flash = next.flash
  for (const o of obs) {
    if (o.lane !== g.lane || !covers(o, P)) continue
    if (o.kind === 'coin') coins += 1
    else if (o.kind === 'wall') return die({ ...next, obs })
    else if (o.kind === 'low' && g.jump === 0) return die({ ...next, obs })
    else if (o.kind === 'high' && g.duck === 0) return die({ ...next, obs })
    else if (!o.dodged) {
      // cleared a barrier or a beam: paid once per obstacle
      o.dodged = true
      bonus += DODGE_BONUS
      flash = FLASH_TICKS
    }
  }
  obs = obs.filter(o => !(o.kind === 'coin' && o.lane === g.lane && covers(o, P)))
  let nextSpawn = g.nextSpawn
  if (next.dist >= nextSpawn) {
    obs = [...obs, ...spawnRow(next.dist)]
    const gap = Math.max(4, 7 - next.dist / 400)
    nextSpawn = next.dist + gap + Math.random() * 3
  }
  next = { ...next, obs, coins, bonus, flash, nextSpawn }

  return { ...next, score: scoreOf(next) }
}

const move = (g: Game, dir: -1 | 1): Game => {
  if (g.status !== 'run') return g
  const lane = Math.max(0, Math.min(2, g.lane + dir))
  const hit = g.obs.some(o => o.lane === lane && o.kind === 'wall' && covers(o, P))

  return hit ? die({ ...g, lane }) : { ...g, lane }
}

// The loop lives in the module: a reload starts it over, the game state stays.
let loop: Timer | undefined
let isOpen = false

const stopLoop = () => {
  loop?.cancel()
  loop = undefined
}

function startLoop($: EngineInterface) {
  if (loop) return
  loop = $.clock.every(TICK_MS, () => {
    void update($, game, step).then(async () => {
      const g = await read($, game)
      if (g.status !== 'run') stopLoop()
    })
  })
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await $.command.register({
      name: 'rush',
      description: 'Affiche ou masque Rail Rush, le mini runner à 3 voies',
    })

    return next(e)
  })

  on('command.run', { command: 'rush' }, async $ => {
    if (isOpen) {
      await $.ui.close({ id: PANE })

      return { text: 'Rail Rush masqué.' }
    }
    isOpen = true
    await update($, game, (g): Game => (g.status === 'run' ? { ...g, status: 'pause' } : g))
    await $.ui.open({ id: PANE, title: TITLE, focus: true, closeOnEscape: true, rows: H + 5, columns: 34 })

    return { text: 'Rail Rush ouvert : Espace pour lancer, Échap pour fermer.' }
  })

  on('ui.close', async ($, e, next) => {
    if (e.id === PANE) {
      isOpen = false
      stopLoop()
      try {
        await update($, game, (g): Game => (g.status === 'run' ? { ...g, status: 'pause' } : g))
      } catch {
        // the close goes on even if the pause could not be saved
      }
    }

    return next(e)
  })

  on(
    'ui.key',
    {
      component: 'Pane',
      requestId: PANE,
      key: ['left', 'right', 'up', 'down', 'space', ' ', 'q', 'a', 'd', 'z', 'w', 's', 'r', 'p'],
    },
    async ($, e) => {
      const k = e.key
      const g = await read($, game)
      if (k === 'r' || ((k === 'space' || k === ' ' || k === 'up') && (g.status === 'ready' || g.status === 'dead'))) {
        await update($, game, (old): Game => ({ ...fresh(Math.max(old.best, scoreOf(old))), status: 'run' }))
        startLoop($)

        return {}
      }
      if (k === 'p' || ((k === 'space' || k === ' ') && g.status === 'pause')) {
        if (g.status === 'run') {
          stopLoop()
          await update($, game, (old): Game => ({ ...old, status: 'pause' }))
        } else if (g.status === 'pause') {
          await update($, game, (old): Game => ({ ...old, status: 'run' }))
          startLoop($)
        }

        return {}
      }
      if (k === 'left' || k === 'q' || k === 'a') await update($, game, old => move(old, -1))
      else if (k === 'right' || k === 'd') await update($, game, old => move(old, 1))
      else if (k === 'up' || k === 'z' || k === 'w' || k === 'space' || k === ' ')
        await update($, game, (old): Game => (old.status === 'run' && old.jump === 0 ? { ...old, jump: ACT_TICKS, duck: 0 } : old))
      else if (k === 'down' || k === 's')
        await update($, game, (old): Game => (old.status === 'run' ? { ...old, duck: ACT_TICKS, jump: 0 } : old))

      return {}
    },
  )

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const { Box, Text } = $.ui.resolve(e)
    const g = await read($, game)

    const cell = (row: number, lane: number) => {
      if (row === P && lane === g.lane) {
        if (g.status === 'dead') return <Text mono color="#ff5555" bold>{'  ✖✖✖  '}</Text>
        if (g.jump > 0) return <Text mono color="#ffd866" bold>{' \\(o)/ '}</Text>
        if (g.duck > 0) return <Text mono color="#ffd866" bold>{'  _o_  '}</Text>

        return <Text mono color="#ffd866" bold>{'  ˚O˚  '}</Text>
      }
      const o = g.obs.find(x => x.lane === lane && covers(x, row))
      if (o?.kind === 'wall') {
        const face = row === Math.floor(o.y) ? '▙▄▄▄▄▄▟' : row === top(o) ? '▛▀▀▀▀▀▜' : '█ ▣ ▣ █'

        return <Text mono color="#ff6b6b">{face}</Text>
      }
      if (o?.kind === 'low') return <Text mono color="#ffa94d">{'╤═╤═╤═╤'}</Text>
      if (o?.kind === 'high') return <Text mono color="#74c0fc">{'▀▀▀▀▀▀▀'}</Text>
      if (o?.kind === 'coin') return <Text mono color="#ffe066" bold>{'   ◆   '}</Text>
      const tie = (row - Math.floor(g.dist)) % 3 === 0

      return <Text mono dimColor>{tie ? '  ─ ─  ' : '       '}</Text>
    }

    const rows = Array.from({ length: H }, (_, row) => (
      <Box key={`r${row}`} flexDirection="row">
        <Text mono dimColor>│</Text>
        {cell(row, 0)}
        <Text mono dimColor>│</Text>
        {cell(row, 1)}
        <Text mono dimColor>│</Text>
        {cell(row, 2)}
        <Text mono dimColor>│</Text>
      </Box>
    ))

    const banner =
      g.status === 'ready'
        ? 'Espace : partir'
        : g.status === 'pause'
          ? 'Pause : Espace pour reprendre'
          : g.status === 'dead'
            ? `Perdu ! Score ${g.score}. Espace : rejouer`
            : g.flash > 0
              ? `+${DODGE_BONUS} ! Bien esquivé`
              : `vitesse ${Math.round(speedOf(g) * 100)} %`

    return (
      <Box flexDirection="column">
        <Text mono>
          <Text mono bold>Score {scoreOf(g)}</Text>
          <Text mono dimColor>{'  '}◆ {g.coins}  record {Math.max(g.best, g.status === 'dead' ? g.score : 0)}</Text>
        </Text>
        {rows}
        <Text mono dimColor>{'└' + '─'.repeat(LANE_W) + '┴' + '─'.repeat(LANE_W) + '┴' + '─'.repeat(LANE_W) + '┘'}</Text>
        <Text mono color={g.status === 'dead' ? '#ff6b6b' : g.status === 'run' && g.flash > 0 ? '#69db7c' : undefined} bold={g.status !== 'run' || g.flash > 0}>{banner}</Text>
        <Text mono dimColor>←→/QD voie · ↑/Z saut · ↓/S glisse · P pause</Text>
        <Text mono dimColor>▛█▜ train : change de voie · ╤═╤ barrière : saute · ▀▀▀ poutre : glisse · esquive = +{DODGE_BONUS}</Text>
      </Box>
    )
  })
}
