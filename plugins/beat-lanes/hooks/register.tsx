import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register, Timer } from 'claude-code'

import type { Beat, Note } from '../types'

const PANE = 'beat-lanes'
const TITLE = 'Beat Lanes'
const ROWS = 14 // rows of track above the hit line
const MS_PER_ROW = 60 // scroll speed: a note shows ROWS * MS_PER_ROW ms ahead
const LOOKAHEAD = ROWS * MS_PER_ROW + 200
const TICK_MS = 33
const PERFECT = 45
const GREAT = 90
const GOOD = 150
const LANES = 4
const KEYS = ['D', 'F', 'J', 'K']
const ARROWS = ['◄', '▼', '▲', '►']
const HOLLOW = ['◁', '▽', '△', '▷']
const COLORS = ['#b197fc', '#66d9e8', '#f783ac', '#ffa94d']
const LANE_OF: Record<string, number> = { d: 0, f: 1, j: 2, k: 3, left: 0, down: 1, up: 2, right: 3 }

const fresh = (best = 0): Beat => ({
  status: 'ready',
  start: 0,
  pausedAt: 0,
  t: 0,
  notes: [],
  nextStep: 1500,
  step: 0,
  bpm: 100,
  lastLane: 0,
  score: 0,
  combo: 0,
  maxCombo: 0,
  health: 100,
  judge: { text: '', at: -1e9, color: '#ffffff' },
  press: [-1e9, -1e9, -1e9, -1e9],
  perfect: 0,
  great: 0,
  good: 0,
  miss: 0,
  best,
})

const game = atom({ plugin: 'beat-lanes', key: 'game' } as const, fresh(), {
  shape: 'beat-1',
})

let nextId = 1

const pickLane = (last: number, avoid = -1) => {
  for (;;) {
    const lane = Math.floor(Math.random() * LANES)
    if (lane === avoid) continue
    if (lane === last && Math.random() < 0.7) continue

    return lane
  }
}

// Writes the chart ahead of the player, one eighth note at a time.
const compose = (g: Beat, until: number): Beat => {
  let { nextStep, step, bpm, lastLane } = g
  const notes = [...g.notes]
  while (nextStep < until) {
    const inBar = step % 8
    const push = Math.min(0.3, step / 600)
    const chance = inBar === 0 ? 1 : step % 2 === 0 ? 0.5 + push : 0.15 + push
    if (Math.random() < chance) {
      const lane = pickLane(lastLane)
      notes.push({ id: nextId++, lane, time: nextStep })
      if (Math.random() < 0.08 + push / 3) notes.push({ id: nextId++, lane: pickLane(-1, lane), time: nextStep })
      lastLane = lane
    }
    step += 1
    bpm = Math.min(170, 100 + Math.floor(step / 64) * 6)
    nextStep += 60000 / bpm / 2
  }

  return { ...g, notes, nextStep, step, bpm, lastLane }
}

const advance = (g: Beat, now: number): Beat => {
  if (g.status !== 'run') return g
  const t = now - g.start
  let next = compose({ ...g, t }, t + LOOKAHEAD)
  const missed = next.notes.filter(n => n.time < t - GOOD)
  if (missed.length > 0) {
    const health = next.health - 8 * missed.length
    next = {
      ...next,
      notes: next.notes.filter(n => n.time >= t - GOOD),
      combo: 0,
      miss: next.miss + missed.length,
      health,
      judge: { text: 'RATÉ', at: t, color: '#ff6b6b' },
    }
    if (health <= 0) return { ...next, health: 0, status: 'dead', best: Math.max(next.best, next.score) }
  }

  return next
}

const hit = (g: Beat, lane: number, now: number): Beat => {
  if (g.status !== 'run') return g
  const t = now - g.start
  const press = g.press.map((p, i) => (i === lane ? t : p))
  let target: Note | undefined
  for (const n of g.notes) {
    if (n.lane !== lane) continue
    if (!target || Math.abs(n.time - t) < Math.abs(target.time - t)) target = n
  }
  if (!target || Math.abs(target.time - t) > GOOD) return { ...g, press }
  const off = Math.abs(target.time - t)
  const [text, pts, color, kind] =
    off <= PERFECT
      ? (['PARFAIT', 300, '#69db7c', 'perfect'] as const)
      : off <= GREAT
        ? (['BIEN', 200, '#74c0fc', 'great'] as const)
        : (['OK', 100, '#ffd43b', 'good'] as const)
  const combo = g.combo + 1
  const mult = Math.min(4, 1 + Math.floor(g.combo / 10))

  return {
    ...g,
    press,
    notes: g.notes.filter(n => n.id !== target.id),
    score: g.score + pts * mult,
    combo,
    maxCombo: Math.max(g.maxCombo, combo),
    health: Math.min(100, g.health + 2),
    judge: { text, at: t, color },
    [kind]: g[kind] + 1,
  }
}

let loop: Timer | undefined
let isOpen = false

const stopLoop = () => {
  loop?.cancel()
  loop = undefined
}

function startLoop($: EngineInterface) {
  if (loop) return
  loop = $.clock.every(TICK_MS, () => {
    void $.clock
      .now()
      .then(now => update($, game, (g): Beat => advance(g, now)))
      .then(async () => {
        const g = await read($, game)
        if (g.status !== 'run') stopLoop()
      })
  })
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await $.command.register({
      name: 'beat',
      description: 'Affiche ou masque Beat Lanes, le mini jeu de rythme',
    })

    return next(e)
  })

  on('command.run', { command: 'beat' }, async $ => {
    if (isOpen) {
      await $.ui.close({ id: PANE })

      return { text: 'Beat Lanes masqué.' }
    }
    isOpen = true
    const now = await $.clock.now()
    await update($, game, (g): Beat => (g.status === 'run' ? { ...g, status: 'pause', pausedAt: now } : g))
    await $.ui.open({ id: PANE, title: TITLE, focus: true, closeOnEscape: true, rows: ROWS + 10, columns: 34 })

    return { text: 'Beat Lanes ouvert : Espace pour lancer, Échap pour fermer.' }
  })

  on('ui.close', async ($, e, next) => {
    if (e.id === PANE) {
      isOpen = false
      stopLoop()
      try {
        const now = await $.clock.now()
        await update($, game, (g): Beat => (g.status === 'run' ? { ...g, status: 'pause', pausedAt: now } : g))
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
      key: ['d', 'f', 'j', 'k', 'left', 'down', 'up', 'right', 'space', ' ', 'p', 'r'],
    },
    async ($, e) => {
      const now = await $.clock.now()
      const k = e.key
      const lane = LANE_OF[k]
      if (lane !== undefined) {
        await update($, game, (g): Beat => hit(g, lane, now))

        return {}
      }
      const g = await read($, game)
      const isSpace = k === 'space' || k === ' '
      if (k === 'r' || (isSpace && (g.status === 'ready' || g.status === 'dead'))) {
        await update($, game, (old): Beat => ({ ...fresh(Math.max(old.best, old.score)), status: 'run', start: now }))
        startLoop($)
      } else if (k === 'p' || isSpace) {
        if (g.status === 'run') {
          stopLoop()
          await update($, game, (old): Beat => ({ ...old, status: 'pause', pausedAt: now }))
        } else if (g.status === 'pause') {
          await update($, game, (old): Beat => ({ ...old, status: 'run', start: old.start + (now - old.pausedAt) }))
          startLoop($)
        }
      }

      return {}
    },
  )

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const { Box, Text } = $.ui.resolve(e)
    const g = await read($, game)
    const W = 5

    const at = (row: number, lane: number) =>
      g.notes.find(n => n.lane === lane && Math.round((n.time - g.t) / MS_PER_ROW) === ROWS - row)

    const rows = Array.from({ length: ROWS + 1 }, (_, row) => {
      const isLine = row === ROWS
      const cells = Array.from({ length: LANES }, (_, lane) => {
        const note = at(row, lane)
        if (note) return <Text mono key={`c${lane}`} color={COLORS[lane]} bold>{`  ${ARROWS[lane]}  `}</Text>
        if (isLine) {
          const lit = g.t - (g.press[lane] ?? -1e9) < 120

          return <Text mono key={`c${lane}`} color={COLORS[lane]} bold={lit} dimColor={!lit}>{lit ? `━ ${ARROWS[lane]} ━` : `━ ${HOLLOW[lane]} ━`}</Text>
        }

        return <Text mono key={`c${lane}`} dimColor>{row % 4 === 3 ? '  ·  ' : '     '}</Text>
      })

      return (
        <Text mono key={`r${row}`}>
          <Text mono dimColor>{isLine ? '╞' : '│'}</Text>
          {cells.flatMap((c, i) => [c, <Text mono key={`s${i}`} dimColor>{isLine ? (i === LANES - 1 ? '╡' : '╪') : '│'}</Text>])}
        </Text>
      )
    })

    const labels = KEYS.map(k => `  ${k}  `).join(' ')
    const arrowKeys = ['←', '↓', '↑', '→'].map(k => `  ${k}  `).join(' ')
    const showJudge = g.t - g.judge.at < 400
    const mult = Math.min(4, 1 + Math.floor(g.combo / 10))
    const hp = Math.round(g.health / 10)
    const banner =
      g.status === 'ready'
        ? 'Espace : lancer la musique'
        : g.status === 'pause'
          ? 'Pause : Espace pour reprendre'
          : g.status === 'dead'
            ? `Fini ! ${g.score} pts · combo max ${g.maxCombo}`
            : `${g.bpm} BPM`

    return (
      <Box flexDirection="column">
        <Text mono>
          <Text mono bold>{`${g.score}`.padStart(7, ' ')} pts</Text>
          <Text mono dimColor>{`  x${mult}  record ${Math.max(g.best, g.score)}`}</Text>
        </Text>
        <Text mono>
          <Text mono color={g.health > 30 ? '#69db7c' : '#ff6b6b'}>{'♥ ' + '█'.repeat(hp) + '░'.repeat(10 - hp)}</Text>
          <Text mono dimColor>{`  combo ${g.combo}`}</Text>
        </Text>
        {rows}
        <Text mono dimColor>{' ' + labels}</Text>
        <Text mono dimColor>{' ' + arrowKeys}</Text>
        <Text mono color={showJudge ? g.judge.color : undefined} bold>{showJudge ? `  ${g.judge.text}` : ' '}</Text>
        <Text mono color={g.status === 'dead' ? '#ff6b6b' : undefined} bold={g.status !== 'run'}>{banner}</Text>
        <Text mono dimColor>{`✓${g.perfect} ~${g.great} ·${g.good} ✗${g.miss}`}</Text>
        <Text mono dimColor>D F J K ou ←↓↑→ · P pause · R rejouer</Text>
      </Box>
    )
  })
}
