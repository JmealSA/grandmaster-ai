import { Chess, DEFAULT_POSITION, type Color } from 'chess.js'
import { openings } from './openings.ts'
import { masters, sequence, strategy, endings } from './lessons.ts'
export const START = DEFAULT_POSITION
export const levels = [
  'Beginner',
  'Novice',
  'Apprentice',
  'Amateur',
  'Intermediate',
  'Advanced',
  'Expert',
  'Master',
  'Grandmaster',
  'Engine Maximum',
]
export const ratings = [400, 600, 800, 1000, 1200, 1500, 1800, 2100, 2500, 3300]
export const styles = [
  'Balanced opponent',
  'Aggressive attacker',
  'Defensive specialist',
  'Tactical genius',
  'Positional player',
  'Gambit enthusiast',
  'Endgame specialist',
  'Unpredictable opponent',
]
export const pages = [
  'Dashboard',
  'Play AI',
  'AI Personal Coach',
  'Opening Academy',
  'Strategy Academy',
  'Tactics Trainer',
  'Endgame Academy',
  'Training Plan',
  'Opening Repertoire',
  'Game Analysis',
  'Performance Analytics',
  'Game Library',
  'Settings',
]
export const defaults = {
  name: 'Player',
  theme: 'Dark',
  board: 'Walnut',
  sound: true,
  coords: true,
  depth: 10,
  threads: 1,
  memory: 32,
  mode: 'Intermediate',
  socratic: false,
  model: '',
  duration: 30,
  goal: 15,
  style: 0,
}
export type Settings = typeof defaults
export type Line = { cp: number; mate: number | null; pv: string[]; san: string; depth: number }
export type Review = {
  lines: Line[]
  actual: Line
  label: string
  loss: number
  theme: string
  best: string
  why: string
  playedWhy: string
  overview: string
  hint: string
  table: string | null
}
export type Game = {
  id: string
  name: string
  start: string
  moves: string[]
  side: Color
  level: number
  style: number
  minutes: number
  inc: number
  times: number[]
  spent?: number
  date: string
  result: string
  reason: string
  reviews: Review[]
  rating?: number
  lesson?: string
  goal?: string
  round?: number
  imported?: boolean
}
export type Card = { key: string; fen: string; name: string; rating: number; source?: string }
export type RecordItem = { count: number; win: number; chain: number; due: number }
export type Rep = { name: string; side: Color; lines: string[][]; favorite: boolean }
export type Profile = {
  settings: Settings
  live?: Game
  games: Game[]
  records: Record<string, RecordItem>
  cards: Card[]
  sessions: { date: string; key: string; ok: boolean; at: number; rating?: number }[]
  chats: { fen: string; q: string; a: string }[]
  rep: Rep[]
  plans: Record<string, string[]>
  tour?: { round: number; points: number }
  draft?: { fen: string; moves: string[] }
}
export function empty(): Profile {
  return {
    settings: { ...defaults },
    games: [],
    records: {},
    sessions: [],
    chats: [],
    rep: [],
    cards: [],
    plans: {},
  }
}
export function day(offset = 0) {
  let d = new Date()
  d.setDate(d.getDate() + offset)
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, '0'),
    String(d.getDate()).padStart(2, '0'),
  ].join('-')
}
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7)
export function replay(start: string, moves: string[], n = moves.length) {
  let b = new Chess(start)
  for (const m of moves.slice(0, n)) b.move(m)
  return b
}
export const pct = (n: number, t: number) => (t ? Math.round((100 * n) / t) : 0)
export function elo(r: number, o: number, score: number, n: number) {
  return Math.max(100, Math.round(r + (n < 10 ? 48 : 24) * (score - 1 / (1 + 10 ** ((o - r) / 400)))))
}
export const rated = (p: Profile) => p.games.filter((g) => g.rating != null)
export const rating = (p: Profile) => rated(p).at(-1)?.rating ?? 1200
export const puzzles = (p: Profile) => p.sessions.filter((s) => s.rating != null)
export const prating = (p: Profile) => puzzles(p).at(-1)?.rating ?? 1000
export const mastery = (p: Profile, k: string) => Math.min(100, (p.records[k]?.chain || 0) * 25)
export function record(p: Profile, key: string, ok: boolean, challenge?: number) {
  const r = p.records[key] ?? { count: 0, win: 0, chain: 0, due: 0 }
  r.count++
  if (ok) r.win++
  r.chain = ok ? r.chain + 1 : 0
  r.due = Date.now() + (ok ? Math.min(30, 2 ** (r.chain - 1)) * 86400000 : 600000)
  p.records[key] = r
  const rating = challenge ? elo(prating(p), challenge, +ok, puzzles(p).length) : undefined
  p.sessions.push({ date: day(), key, ok, at: Date.now(), rating })
}
export function streak(p: Profile) {
  const dates = new Set(p.sessions.map((s) => s.date))
  let i = dates.has(day()) ? 0 : 1,
    n = 0
  while (dates.has(day(-i++))) n++
  return n
}
export function turn(g: Game, i: number) {
  return (g.start.split(' ')[1] === 'w') === (i % 2 === 0) ? 'w' : 'b'
}
export const acc = (r: Review) => 100 * Math.exp(-Math.min(1000, r.loss) / 260)
export function phase(fen: string) {
  let pieces = fen.split(' ')[0].replace(/[^qrbn]/gi, '').length
  return pieces <= 5 ? 'Endgame' : +fen.split(' ')[5] <= 10 ? 'Opening' : 'Middlegame'
}
export function myRows(g: Game) {
  const hist = replay(g.start, g.moves).history({ verbose: true })
  return g.reviews.flatMap((r, i) =>
    turn(g, i) === g.side
      ? [{ ...r, i, fen: hist[i].before, phase: phase(hist[i].before), move: hist[i].san }]
      : [],
  )
}
export const mean = (a: number[]) => (a.length ? Math.round(a.reduce((x, y) => x + y, 0) / a.length) : 0)
export function weaknesses(p: Profile) {
  let map: Record<string, number> = {}
  for (const g of p.games)
    for (const r of g.reviews.filter((r, i) => r.loss > 40 && turn(g, i) === g.side))
      map[r.theme] = (map[r.theme] || 0) + 1
  return Object.entries(map).sort((a, b) => b[1] - a[1])
}
export function identify(seq: string[]) {
  const ranked = openings
    .map((o, i) => ({
      name: o.name,
      i,
      n: Math.max(
        ...o.lines.map((line) => {
          let j = 0
          while (j < line.length && line[j] === seq[j]) j++
          return j
        }),
      ),
    }))
    .sort((a, b) => b.n - a.n)
  const best = ranked[0]
  // Avoid naming an opening from a prefix shared by unrelated openings.
  if (best.n === ranked[1].n && !openings[best.i].lines.some((l) => l.length === best.n)) {
    const shared = ranked.filter((x) => x.n === best.n).map((x) => x.name)
    if (shared.every((x) => x.startsWith('Sicilian'))) return { ...best, name: 'Sicilian Defense' }
    return { ...best, name: 'Shared opening line' }
  }
  return best
}
export function recommended(p: Profile) {
  const style = p.settings.style
  return openings.findIndex(
    (o) =>
      o.name ===
      (weaknesses(p)[0]?.[0] === 'King safety'
        ? 'London System'
        : [
            'Italian Game',
            "King's Gambit",
            'Caro-Kann Defense',
            'Scotch Gambit',
            'Catalan Opening',
            'Evans Gambit',
            "Queen's Gambit · Exchange",
            'Vienna Game',
          ][style]),
  )
}
export function plan(p: Profile) {
  const d = day(),
    mist = p.cards.some((c) => c.source && (!p.records[c.key] || p.records[c.key].due <= Date.now()))
  const weak = weaknesses(p)[0]?.[0]
  const endDue = Object.keys(p.records).some((k) => k.startsWith('e:') && p.records[k].due <= Date.now())
  const rows = p.games.slice(-5).flatMap(myRows)
  const needsEndgame =
    endDue ||
    rows.some((r) => r.phase === 'Endgame' && r.loss > 90) ||
    p.sessions.filter((s) => (s.key.startsWith('s:') || s.key.startsWith('e:')) && s.ok).length % 4 === 3
  const groups = ['Opening', 'Tactics', mist ? 'Review' : needsEndgame ? 'Endgame' : 'Strategy', 'Play']
  const order =
    p.plans[d]?.length === 4
      ? p.plans[d]
      : mist || weak
        ? [groups[2], groups[1], groups[0], groups[3]]
        : groups
  const minutes = p.settings.duration,
    weights = order.map((x) => (x === 'Play' || x === 'Tactics' ? 2 : 1))
  const times = weights.map((w) => Math.floor((w * minutes) / 6))
  for (let i = 0; times.reduce((a, b) => a + b, 0) < minutes; i++) times[i % 4]++
  return order
    .map((type, i) => ({
      type,
      minutes: times[i],
      done: p.sessions.some(
        (s) =>
          s.date === d &&
          s.ok &&
          !(type === 'Tactics' && order.includes('Review') && s.key.startsWith('p:game:')) &&
          s.key.startsWith(
            (
              {
                Opening: 'o:',
                Tactics: 'p:',
                Strategy: 's:',
                Endgame: 'e:',
                Review: 'p:game:',
                Play: 'g:',
              } as any
            )[type],
          ),
      ),
    }))
    .filter((x) => x.minutes)
}
export const masterHist = masters.map((m) => sequence(m.pgn).history({ verbose: true }))
export const cards: Card[] = [
  ['Mate in one', 0, 1, 650],
  ['Material gain', 0, 13, 1150],
  ['Mate in two', 0, 3, 1250],
  ['Mate in three', 1, 5, 1700],
  ['Defense', 1, 7, 1550],
  ['Piece activity', 0, 7, 1450],
  ['Positional play', 0, 11, 1400],
  ['Queen sacrifice', 1, 3, 1500],
  ['King hunt', 1, 1, 900],
  ['Blunder prevention', 1, 6, 1850],
].map(([name, g, i, r], n) => ({
  key: 'p:' + n,
  name: String(name),
  fen: masterHist[+g].at(-Number(i))!.before,
  rating: +r,
}))
cards.push(
  {
    name: 'Opening trap',
    key: 'p:trap',
    fen: sequence('1. e4 e5 2. Bc4 Nc6 3. Qh5 Nf6').fen(),
    rating: 600,
  },
  ...endings
    .slice(0, 3)
    .map((e, i) => ({ name: e.name, key: 'p:e' + i, fen: e.fen, rating: 1000 + i * 250 })),
  ...strategy
    .filter((x) =>
      ['Forks', 'Skewers', 'Smothered mates', 'Tactical combinations', 'Back-rank mates'].includes(
        x.name,
      ),
    )
    .map((x, i) => ({ name: x.name, key: 'p:t' + i, fen: x.fen, rating: 750 + i * 120 })),
)
export const daily = () => cards[[0, 2, 3, 8, 1, 7, 10][new Date().getDay()]]
export function nextCard(p: Profile, skip = '') {
  let all = [...p.cards, ...cards].filter((c) => c.key !== skip)
  const priority = (c: Card) => {
    let r = p.records[c.key]
    return (
      (r ? (r.due <= Date.now() ? -3000 : 4000) : 0) +
      (c.source ? -1000 : 0) +
      Math.abs(c.rating - prating(p))
    )
  }
  return all.sort((a, b) => priority(a) - priority(b))[0]
}
export function lossText(r: Review) {
  if (r.lines[0].mate != null || r.actual.mate != null)
    return score(r.lines[0]) + ' → ' + score(r.actual)
  return r.loss + ' cp loss'
}
export function score(l: Line) {
  return l.mate != null ? 'M' + l.mate : (l.cp > 0 ? '+' : '') + (l.cp / 100).toFixed(2)
}
export function clock(g: Game, color: Color) {
  return g.minutes * 60 - g.times.reduce((sum, t, i) => sum + (turn(g, i) === color ? t - g.inc : 0), 0)
}
export function download(name: string, data: string) {
  let a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([data], { type: 'text/plain' }))
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 2000)
}

// Read the documented Lichess puzzle CSV format. The first UCI move sets up
// the diagram, and the solver plays the second. Validate every supplied move.
export function puzzleCSV(text: string): Card[] {
  const found = new Map<string, Card>()
  for (const raw of text.split(/\r?\n/)) {
    if (!raw.trim() || raw.startsWith('PuzzleId,')) continue
    const [id, fen, moves, rating, , , , themes] = raw.split(',')
    if (!id || !moves || !themes || !Number.isInteger(+rating) || +rating < 1)
      throw Error('Expected a Lichess puzzle CSV with a rating and themes.')
    const seq = moves.trim().split(' '),
      b = new Chess(fen)
    if (seq.length < 2) throw Error('No puzzle continuation for ' + id)
    b.move(seq[0])
    const start = b.fen()
    if (b.isGameOver()) throw Error('Invalid starting position for ' + id)
    for (const u of seq.slice(1)) b.move(u)
    const name = themes.split(' ').slice(0, 3).join(' · ')
    found.set(id, { key: 'p:lichess:' + id, fen: start, name, rating: +rating })
  }
  if (!found.size) throw Error('No puzzle rows found.')
  return Array.from(found.values())
}
