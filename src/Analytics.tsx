import {
  AreaChart,
  Area,
  ResponsiveContainer,
  Tooltip,
  YAxis,
  PolarGrid,
  PolarAngleAxis,
  RadarChart,
  Radar,
  PolarRadiusAxis,
} from 'recharts'
import { Trophy } from 'lucide-react'
import { useApp, go } from './store'
import {
  rating,
  rated,
  prating,
  puzzles,
  acc,
  myRows,
  mean,
  streak,
  weaknesses,
  day,
  turn,
  mastery,
} from './core'
import { Progress } from './ui'
export default function Analytics() {
  const { p } = useApp(),
    gs = rated(p),
    ps = puzzles(p),
    rows = p.games.flatMap(myRows),
    weekly = p.sessions.filter((s) => s.date >= day(-6)),
    st = streak(p)
  const groups = ['Opening', 'Middlegame', 'Endgame'].map((ph) =>
    rows.filter((r) => r.phase === ph).map(acc),
  )
  const practice = (key: string) =>
    p.sessions.filter((s) => s.key.startsWith(key)).map((s) => (s.ok ? 100 : 0))
  const skill: Record<string, number[]> = {
    Overall: rows.map(acc),
    Openings: [...groups[0], ...practice('o:')],
    Middlegame: groups[1],
    Endgame: [...groups[2], ...practice('e:')],
    Tactics: rows
      .filter((r) => ['Double attack', 'Check', 'Checkmate', 'Capture'].includes(r.theme))
      .map(acc),
    Positional: [
      ...rows
        .filter((r) => ['Center control', 'Piece placement', 'Pressure'].includes(r.theme))
        .map(acc),
      ...practice('s:'),
    ],
    Calculation: rows.filter((r) => r.lines[0].pv.length >= 5).map(acc),
    Defense: rows.filter((r) => r.lines[0].cp * (r.fen.includes(' w ') ? 1 : -1) < -50).map(acc),
    Attack: rows.filter((r) => r.lines[0].cp * (r.fen.includes(' w ') ? 1 : -1) > 50).map(acc),
    Puzzles: practice('p:'),
    Time: p.games
      .filter((g) => g.minutes)
      .flatMap((g) =>
        g.times
          .filter((_, i) => turn(g, i) === g.side)
          .map((t) =>
            Math.max(0, 100 - (100 * Math.max(0, t - g.inc - g.minutes * 2)) / (g.minutes * 6)),
          ),
      ),
  }
  const data = Object.entries(skill).map(([name, v]) => ({ name, score: mean(v), n: v.length })),
    sorted = data.filter((x) => x.n).sort((a, b) => b.score - a.score)
  const earned = Object.keys(p.records).filter((k) => mastery(p, k) === 100).length
  const weekGames = weekly.filter((x) => x.key.startsWith('g:')).length
  const badges = [
    ['First game', gs.length, 1],
    ['Problem solver', ps.filter((x) => x.ok).length, 10],
    ['Consistent', st, 7],
    ['Lesson mastery', earned, 1],
    ['Local 1400', rating(p), 1400],
  ] as const
  return (
    <div className="stack">
      <section className="panel stack">
        <h2>Weekly report</h2>
        <p>
          {weekly.length} activities · {weekGames} {weekGames === 1 ? 'game' : 'games'} ·{' '}
          {weekly.filter((x) => x.rating && x.ok).length} puzzles solved in the past seven days
        </p>
        <h3>
          Local rating {rating(p)} · Puzzle rating {prating(p)}
        </h3>
        <p>
          {gs.length < 10
            ? 'Provisional · high uncertainty until 10 games.'
            : 'Estimated from local games only.'}{' '}
          {gs.length} rated {gs.length === 1 ? 'game' : 'games'}. These estimates are not official
          ratings.
        </p>
        {gs.length > 0 && (
          <div className="h-52">
            <ResponsiveContainer>
              <AreaChart data={[{ rating: 1200 }, ...gs.map((g) => ({ rating: g.rating }))]}>
                <YAxis domain={['auto', 'auto']} />
                <Tooltip labelFormatter={(i) => 'Game ' + String(i)} />
                <Area type="linear" dataKey="rating" stroke="#efbf69" fill="#efbf6933" dot />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
      </section>
      <div className="twocol">
        <section className="panel stack">
          <h2>Skill profile</h2>
          {sorted.length ? (
            <div className="h-80">
              <ResponsiveContainer>
                <RadarChart data={data} outerRadius="62%">
                  <PolarGrid />
                  <PolarAngleAxis dataKey="name" tick={{ fontSize: 11, fill: 'var(--muted)' }} />
                  <PolarRadiusAxis domain={[0, 100]} tick={false} />
                  <Radar dataKey="score" fill="#efbf69" fillOpacity={0.32} stroke="#efbf69" />
                </RadarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <p>Complete a lesson or game to see your radar chart.</p>
          )}
          {data.map((x) => (
            <div key={x.name} className="row">
              <span className="w-24">{x.name}</span>
              <Progress value={x.score} />
              <small>{x.n ? x.score + '% · ' + x.n : 'No data'}</small>
            </div>
          ))}
          <small>
            Unobserved skills are shown at the center. Scores are training proxies. See README for
            definitions.
          </small>
        </section>
        <div className="stack">
          <section className="panel stack">
            <h2>Strengths</h2>
            <p>
              {sorted
                .slice(0, Math.min(5, Math.ceil(sorted.length / 2)))
                .map((x) => x.name + ' ' + x.score + '%')
                .join(' · ') || 'Awaiting evidence'}
            </p>
            <h2>Areas to improve</h2>
            <p>
              {sorted
                .slice()
                .reverse()
                .slice(0, Math.min(5, Math.floor(sorted.length / 2)))
                .map((x) => x.name + ' ' + x.score + '%')
                .join(' · ') || 'Awaiting evidence'}
            </p>
            {weaknesses(p)
              .slice(0, 5)
              .map(([k, n]) => (
                <button key={k} onClick={() => go(5, { mode: 'Mistake Notebook' })}>
                  {k} · {n} misses
                </button>
              ))}
          </section>
          <section className="panel stack">
            <h2>Achievements</h2>
            {badges.map(([name, count, target]) => (
              <div key={name} className="row">
                <Trophy size={18} className={count >= target ? 'gold' : 'opacity-30'} />
                {name}
                <small>
                  {Math.min(count, target)} / {target}
                </small>
              </div>
            ))}
          </section>
        </div>
      </div>
    </div>
  )
}
