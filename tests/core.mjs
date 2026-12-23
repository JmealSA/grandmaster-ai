import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Chess } from 'chess.js'
import { strategy, endings, masters, sequence } from '../src/lessons.ts'
import { openings } from '../src/openings.ts'
import {
  START,
  acc,
  elo,
  rating,
  empty,
  plan,
  prating,
  replay,
  record,
  mastery,
  day,
  streak,
  nextCard,
  identify,
  cards,
  masterHist,
} from '../src/core.ts'
test('all opening lines are legal strict SAN with distinct alternatives', () => {
  assert.ok(openings.length >= 50)
  for (const o of openings) {
    assert.notDeepEqual(o.lines[0], o.lines[1], o.name)
    for (const seq of o.lines) {
      let b = new Chess()
      seq.forEach((m) => b.move(m, { strict: true }))
      assert.deepEqual(b.history(), seq)
    }
  }
  assert.equal(identify(openings[0].lines[0]).name, 'Italian Game')
})
test('strategy tasks, puzzles, master scores and endgame starts', () => {
  assert.equal(strategy.length, 40)
  assert.equal(endings.length, 15)
  for (const x of [...strategy, ...cards, ...endings]) {
    const b = new Chess(x.fen)
    assert(!b.isGameOver(), x.name)
    if (x.move) b.move(x.move, { strict: true })
  }
  for (const m of masters) assert(sequence(m.pgn).isCheckmate())
})
test('legal move tree through depth 3 and special moves', () => {
  const b = new Chess()
  assert.equal(b.perft(3), 8902)
  assert.throws(() => b.move('e5'))
  const c = replay(START, ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'O-O'])
  assert.equal(c.get('f1').type, 'r')
  assert(replay(START, ['e4', 'a6', 'e5', 'd5', 'exd6']).get('d6'))
  for (const p of 'qrbn')
    assert.equal(replay('7k/P7/8/8/8/8/8/K7 w - - 0 1', ['a7a8' + p]).get('a8').type, p)
  assert(replay(START, ['Nf3', 'Nf6', 'Ng1', 'Ng8', 'Nf3', 'Nf6', 'Ng1', 'Ng8']).isThreefoldRepetition())
  assert(new Chess('7k/5K2/6Q1/8/8/8/8/8 b - - 0 1').isStalemate())
  assert(new Chess('7k/5K2/8/8/8/8/8/8 w - - 0 1').isInsufficientMaterial())
  assert(new Chess('7k/5K2/8/8/8/8/8/R7 w - - 100 80').isDrawByFiftyMoves())
})
test('PGN with nonstandard FEN, mating game and result roundtrip', () => {
  const b = replay('7k/5K2/6Q1/8/8/8/8/8 w - - 0 1', ['Qg7#'])
  b.header('Result', '1-0')
  assert(sequence(b.pgn()).isCheckmate())
  assert.equal(sequence(b.pgn()).getHeaders().Result, '1-0')
})
test('local rating, uncertainty factors, mastery and daily scheduling', () => {
  const p = empty()
  assert.equal(rating(p), 1200)
  assert.equal(prating(p), 1000)
  assert.equal(elo(1200, 1200, 1, 0), 1224)
  assert.equal(elo(1200, 1200, 0, 10), 1188)
  assert.equal(acc({ loss: 0 }), 100)
  assert(acc({ loss: 240 }) < 50)
  for (const d of [1, 5, 15, 30, 45, 60, 79]) {
    p.settings.duration = d
    assert.equal(
      plan(p).reduce((n, t) => n + t.minutes, 0),
      d,
    )
  }
  let c = nextCard(p)
  for (let i = 0; i < 4; i++) record(p, c.key, true, c.rating)
  assert.equal(mastery(p, c.key), 100)
  assert.equal(streak(p), 1)
  assert.notEqual(nextCard(p).key, c.key)
  assert(p.records[c.key].due > Date.now())
  p.cards.push({ ...c, key: 'p:game:test', source: 'X' })
  assert.equal(nextCard(p).key, 'p:game:test')
  assert.equal(plan(p)[0].type, 'Review')
})
import { puzzleCSV } from '../src/core.ts'
test('local Lichess CSV verifies setup move and continuations', () => {
  const row = 'A01,' + START + ',e2e4 e7e5 g1f3,1500,90,3,18,opening,https://lichess.org/,'
  assert.equal(puzzleCSV(row + '\n' + row)[0].fen, replay(START, ['e4']).fen())
  assert.equal(puzzleCSV(row + '\n' + row).length, 1)
  assert.throws(() => puzzleCSV(row.replace('e7e5', 'g8g4')))
})
test('ambiguous prefixes and changing custom session length', () => {
  assert.equal(identify(['e4', 'e5', 'Nf3']).name, 'Shared opening line')
  const p = empty()
  p.settings.duration = 1
  p.plans[day()] = plan(p).map((t) => t.type)
  p.settings.duration = 30
  assert.deepEqual(
    plan(p).map((t) => t.minutes),
    [5, 10, 5, 10],
  )
})
