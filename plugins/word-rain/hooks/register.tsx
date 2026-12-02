import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register, Timer } from 'claude-code'

import type { Rain, Word } from '../types'

const PANE = 'word-rain'
const TITLE = 'Pluie de mots'
const W = 32 // columns of the field
const H = 16 // rows of the field
const TICK_MS = 50
const LIVES = 5

const LANGS: { name: string; words: string[] }[] = [
  { name: 'JavaScript', words: 'const let var function return async await import export class extends new this typeof instanceof switch case break continue default try catch finally throw yield delete map filter reduce forEach console Promise null undefined'.split(' ') },
  { name: 'TypeScript', words: 'interface type enum readonly keyof typeof implements extends private public protected abstract namespace declare never unknown any string number boolean void Partial Record Omit Pick as satisfies infer generic'.split(' ') },
  { name: 'Python', words: 'def return lambda import from class self yield async await with as pass break continue elif else while for in not and or None True False try except finally raise global nonlocal print range len dict list tuple'.split(' ') },
  { name: 'Rust', words: 'fn let mut impl trait struct enum match loop while for in pub use mod crate self Self super where async await move ref unsafe dyn Box Vec Option Some None Ok Err String'.split(' ') },
  { name: 'Go', words: 'func var const type struct interface package import return defer go chan select switch case fallthrough range map make append len nil error string int goto'.split(' ') },
  { name: 'C', words: 'int char float double void struct union enum typedef static extern const volatile sizeof return break continue switch case default goto malloc free printf NULL include define unsigned'.split(' ') },
  { name: 'Java', words: 'public private protected static final class interface extends implements new return void abstract synchronized throws throw try catch finally import package super this instanceof String Integer ArrayList'.split(' ') },
  { name: 'PHP', words: 'function echo print array foreach as public private protected static class new return namespace use require include isset empty unset null true false match fn'.split(' ') },
  { name: 'SQL', words: 'SELECT FROM WHERE JOIN INNER LEFT RIGHT GROUP ORDER BY HAVING INSERT INTO VALUES UPDATE SET DELETE CREATE TABLE INDEX PRIMARY KEY FOREIGN NULL DISTINCT LIMIT UNION'.split(' ') },
  { name: 'Lua', words: 'local function end then elseif repeat until nil true false and or not return pairs ipairs table string require self print do while for in break goto'.split(' ') },
]

const fresh = (old?: Rain): Rain => ({
  status: 'menu',
  lang: old?.lang ?? 0,
  cursor: old?.lang ?? 0,
  start: 0,
  pausedAt: 0,
  t: 0,
  words: [],
  nextSpawn: 500,
  buffer: '',
  lives: LIVES,
  score: 0,
  combo: 0,
  typed: 0,
  destroyed: 0,
  errorAt: -1e9,
  hit: { text: '', at: -1e9 },
  best: old?.best ?? {},
})

const game = atom({ plugin: 'word-rain', key: 'game' } as const, fresh(), {
  shape: 'rain-1',
})

let nextId = 1

const yOf = (w: Word, t: number) => ((t - w.born) / 1000) * w.speed
const levelOf = (g: Rain) => Math.floor(g.destroyed / 8)
const multOf = (g: Rain) => Math.min(4, 1 + Math.floor(g.combo / 5))

// The word the buffer is aimed at: the lowest one it is a prefix of.
const targetOf = (g: Rain): Word | undefined => {
  if (!g.buffer) return undefined
  let best: Word | undefined
  for (const w of g.words) {
    if (!w.text.toLowerCase().startsWith(g.buffer)) continue
    if (!best || yOf(w, g.t) > yOf(best, g.t)) best = w
  }

  return best
}

const end = (g: Rain): Rain => {
  const name = LANGS[g.lang]?.name ?? '?'

  return { ...g, status: 'dead', best: { ...g.best, [name]: Math.max(g.best[name] ?? 0, g.score) } }
}

const spawn = (g: Rain): Rain => {
  const pool = LANGS[g.lang]?.words ?? []
  const shown = new Set(g.words.map(w => w.text))
  const free = pool.filter(p => !shown.has(p))
  const text = free[Math.floor(Math.random() * free.length)]
  if (!text) return g
  const near = g.words.filter(w => yOf(w, g.t) < 2)
  let x = 0
  for (let tries = 0; tries < 12; tries++) {
    x = Math.floor(Math.random() * (W - text.length + 1))
    if (!near.some(w => x < w.x + w.text.length + 1 && w.x < x + text.length + 1)) break
  }
  const level = levelOf(g)
  const speed = 0.9 + level * 0.15 + Math.random() * 0.4

  return { ...g, words: [...g.words, { id: nextId++, text, x, born: g.t, speed }] }
}

const advance = (g: Rain, now: number): Rain => {
  if (g.status !== 'run') return g
  let next: Rain = { ...g, t: now - g.start }
  if (next.t >= next.nextSpawn) {
    next = spawn(next)
    next = { ...next, nextSpawn: next.t + Math.max(650, 2300 - levelOf(next) * 150) }
  }
  const landed = next.words.filter(w => yOf(w, next.t) >= H)
  if (landed.length > 0) {
    next = { ...next, words: next.words.filter(w => yOf(w, next.t) < H), lives: next.lives - landed.length, combo: 0 }
    if (!targetOf(next)) next = { ...next, buffer: '' }
    if (next.lives <= 0) return end({ ...next, lives: 0 })
  }

  return next
}

const type = (g: Rain, ch: string): Rain => {
  if (g.status !== 'run') return g
  const buffer = g.buffer + ch.toLowerCase()
  const aimed = targetOf({ ...g, buffer })
  if (!aimed) return { ...g, errorAt: g.t, combo: 0 }
  if (aimed.text.toLowerCase() !== buffer) return { ...g, buffer }
  const mult = multOf(g)

  return {
    ...g,
    buffer: '',
    words: g.words.filter(w => w.id !== aimed.id),
    score: g.score + aimed.text.length * 10 * mult,
    combo: g.combo + 1,
    typed: g.typed + aimed.text.length,
    destroyed: g.destroyed + 1,
    hit: { text: aimed.text, at: g.t },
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
      .then(now => update($, game, (g): Rain => advance(g, now)))
      .then(async () => {
        const g = await read($, game)
        if (g.status !== 'run') stopLoop()
      })
  })
}

const LETTERS = 'abcdefghijklmnopqrstuvwxyz'
const KEYS = [
  ...LETTERS.split(''),
  ...LETTERS.toUpperCase().split(''),
  ...'0123456789'.split(''),
  '_',
  'space',
  ' ',
  'return',
  'backspace',
  'up',
  'down',
]

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await $.command.register({
      name: 'rain',
      description: 'Affiche ou masque Pluie de mots, le jeu de frappe de mots-clés',
    })

    return next(e)
  })

  on('command.run', { command: 'rain' }, async $ => {
    if (isOpen) {
      await $.ui.close({ id: PANE })

      return { text: 'Pluie de mots masqué.' }
    }
    isOpen = true
    const now = await $.clock.now()
    await update($, game, (g): Rain => (g.status === 'run' ? { ...g, status: 'pause', pausedAt: now } : g))
    await $.ui.open({ id: PANE, title: TITLE, focus: true, closeOnEscape: true, rows: H + 8, columns: W + 4 })

    return { text: 'Pluie de mots ouvert : choisis ton langage, Échap pour fermer.' }
  })

  on('ui.close', async ($, e, next) => {
    if (e.id === PANE) {
      isOpen = false
      stopLoop()
      try {
        const now = await $.clock.now()
        await update($, game, (g): Rain => (g.status === 'run' ? { ...g, status: 'pause', pausedAt: now } : g))
      } catch {
        // the close goes on even if the pause could not be saved
      }
    }

    return next(e)
  })

  on('ui.key', { component: 'Pane', requestId: PANE, key: KEYS }, async ($, e) => {
    const now = await $.clock.now()
    const k = e.key
    const g = await read($, game)
    const isSpace = k === 'space' || k === ' '

    if (g.status === 'menu') {
      const n = LANGS.length
      let pick: number | undefined
      if (k === 'up') await update($, game, (old): Rain => ({ ...old, cursor: (old.cursor + n - 1) % n }))
      else if (k === 'down') await update($, game, (old): Rain => ({ ...old, cursor: (old.cursor + 1) % n }))
      else if (k === 'return' || isSpace) pick = g.cursor
      else if (/^[0-9]$/.test(k)) pick = k === '0' ? 9 : Number(k) - 1
      if (pick !== undefined && pick < n) {
        const lang = pick
        await update($, game, (old): Rain => ({ ...fresh(old), lang, cursor: lang, status: 'run', start: now }))
        startLoop($)
      }

      return {}
    }

    if (g.status === 'dead') {
      if (isSpace) {
        await update($, game, (old): Rain => ({ ...fresh(old), status: 'run', start: now }))
        startLoop($)
      } else if (k === 'return') await update($, game, (old): Rain => fresh(old))

      return {}
    }

    if (isSpace) {
      if (g.status === 'run') {
        stopLoop()
        await update($, game, (old): Rain => ({ ...old, status: 'pause', pausedAt: now }))
      } else {
        await update($, game, (old): Rain => ({ ...old, status: 'run', start: old.start + (now - old.pausedAt) }))
        startLoop($)
      }

      return {}
    }
    if (g.status !== 'run') return {}
    if (k === 'backspace') await update($, game, (old): Rain => ({ ...old, buffer: old.buffer.slice(0, -1) }))
    else if (k === 'return') await update($, game, (old): Rain => ({ ...old, buffer: '' }))
    else if (k.length === 1) await update($, game, (old): Rain => type(old, k))

    return {}
  })

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const { Box, Text } = $.ui.resolve(e)
    const g = await read($, game)
    const lang = LANGS[g.lang]?.name ?? '?'

    if (g.status === 'menu') {
      return (
        <Box flexDirection="column">
          <Text mono bold>Pluie de mots</Text>
          <Text mono dimColor>Choisis ton langage :</Text>
          <Text mono> </Text>
          {LANGS.map((l, i) => {
            const isOn = i === g.cursor
            const best = g.best[l.name]

            return (
              <Text mono key={`l${i}`} color={isOn ? '#69db7c' : undefined} bold={isOn}>
                {`${isOn ? '▶' : ' '} ${(i + 1) % 10}. ${l.name.padEnd(11, ' ')}`}
                <Text mono dimColor>{best ? ` record ${best}` : ''}</Text>
              </Text>
            )
          })}
          <Text mono> </Text>
          <Text mono dimColor>↑↓ puis Entrée, ou tape le chiffre</Text>
        </Box>
      )
    }

    const aimed = targetOf(g)
    const isError = g.t - g.errorAt < 250
    const rows = Array.from({ length: H }, (_, row) => {
      const inRow = g.words
        .filter(w => Math.floor(yOf(w, g.t)) === row)
        .sort((a, b) => a.x - b.x)
      const parts: ReturnType<typeof Text>[] = []
      let pos = 0
      for (const w of inRow) {
        const x = Math.max(w.x, pos)
        if (x + w.text.length > W) continue
        if (x > pos) parts.push(<Text mono key={`g${w.id}`}>{' '.repeat(x - pos)}</Text>)
        const danger = row >= H - 4
        if (w.id === aimed?.id) {
          const n = g.buffer.length
          parts.push(<Text mono key={`a${w.id}`} color="#69db7c" bold>{w.text.slice(0, n)}</Text>)
          parts.push(<Text mono key={`b${w.id}`} color="#ffffff" bold>{w.text.slice(n)}</Text>)
        } else {
          parts.push(<Text mono key={`w${w.id}`} color={danger ? '#ff6b6b' : '#a5d8ff'}>{w.text}</Text>)
        }
        pos = x + w.text.length
      }
      if (pos < W) parts.push(<Text mono key="pad">{' '.repeat(W - pos)}</Text>)

      return (
        <Text mono key={`r${row}`}>
          <Text mono dimColor>│</Text>
          {parts}
          <Text mono dimColor>│</Text>
        </Text>
      )
    })

    const minutes = Math.max(g.t / 60000, 1 / 60)
    const wpm = Math.round(g.typed / 5 / minutes)
    const sawHit = g.t - g.hit.at < 500
    const banner =
      g.status === 'pause'
        ? 'Pause : Espace pour reprendre'
        : g.status === 'dead'
          ? `Fini ! ${g.score} pts · ${wpm} mots/min · Espace : rejouer · Entrée : menu`
          : sawHit
            ? `✓ ${g.hit.text}  +${g.hit.text.length * 10}`
            : `niveau ${levelOf(g) + 1}`

    return (
      <Box flexDirection="column">
        <Text mono>
          <Text mono bold>{`${g.score} pts`}</Text>
          <Text mono dimColor>{`  x${multOf(g)}  ${lang}  record ${Math.max(g.best[lang] ?? 0, g.score)}`}</Text>
        </Text>
        <Text mono>
          <Text mono color="#ff6b6b">{'♥'.repeat(g.lives)}</Text>
          <Text mono dimColor>{'♡'.repeat(LIVES - g.lives) + `  ${wpm} mots/min`}</Text>
        </Text>
        {rows}
        <Text mono dimColor>{'└' + '─'.repeat(W) + '┘'}</Text>
        <Text mono>
          <Text mono dimColor>{'> '}</Text>
          <Text mono color={isError ? '#ff6b6b' : '#69db7c'} bold>{g.buffer + (isError ? '✗' : '_')}</Text>
        </Text>
        <Text mono color={g.status === 'dead' ? '#ff6b6b' : sawHit ? '#69db7c' : undefined} bold={g.status !== 'run' || sawHit}>{banner}</Text>
        <Text mono dimColor>Tape les mots · ⌫ corrige · Entrée efface · Espace pause</Text>
      </Box>
    )
  })
}
