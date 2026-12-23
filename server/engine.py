"""Local UCI workers. All public evaluations are from White's perspective."""

import asyncio
import math
import os
import random
import shutil
from collections import OrderedDict
from pathlib import Path

import chess
import chess.engine
import chess.syzygy
from pydantic import BaseModel, Field

ROOT = Path(__file__).resolve().parents[1]


class Query(BaseModel):
    fen: str = Field(max_length=150)
    history: list[str] = Field(default_factory=list, max_length=1500)
    depth: int = Field(default=10, ge=3, le=24)
    threads: int = Field(default=1, ge=1, le=8)
    memory: int = Field(default=32, ge=16, le=512)
    lines: int = Field(default=2, ge=1, le=8)
    level: int = Field(default=5, ge=1, le=10)
    style: int = Field(default=0, ge=0, le=7)
    move: str | None = Field(None, max_length=8)
    seconds: float = Field(default=4, gt=0, le=10)


def position(q):
    b = chess.Board(q.fen)
    if not b.is_valid():
        raise ValueError("Invalid chess position")
    for m in q.history:
        if b.is_game_over() or chess.Move.from_uci(m) not in b.legal_moves:
            raise ValueError("Illegal game history")
        b.push_uci(m)
    return b


def command():
    path = os.getenv("STOCKFISH_PATH") or shutil.which("stockfish")
    if path:
        return [path]
    return ["node", str(ROOT / "node_modules/stockfish/src/stockfish-17.1-8e4d048.js")]


def table(b):
    path = os.getenv("SYZYGY_PATH")
    if (
        path
        and Path(path).is_dir()
        and len(b.piece_map()) <= 7
        and not b.castling_rights
    ):
        with chess.syzygy.open_tablebase(path) as tb:
            w = tb.get_wdl(b)
            if w is not None:
                return ["Loss", "Blessed loss", "Draw", "Cursed win", "Win"][w + 2]


class Worker:
    def __init__(self):
        self.lock = asyncio.Lock()
        self.engine = None
        self.cache = OrderedDict()

    def close(self):
        if self.engine:
            self.transport.close()
        self.engine = None

    async def run(
        self, b, q, *, depth=None, n=1, skill=20, root=None, seconds=5, play=False
    ):
        depth = depth or q.depth
        key = (b.fen(), depth, n, root, q.threads, q.memory)
        use_cache = not play and not b.move_stack
        async with self.lock:
            if use_cache and key in self.cache:
                return self.cache[key]
            for attempt in range(2):
                try:
                    async with asyncio.timeout(15):
                        if not self.engine:
                            self.transport, self.engine = await chess.engine.popen_uci(
                                command()
                            )
                        await self.engine.configure(
                            {
                                "Threads": q.threads,
                                "Hash": q.memory,
                                "Skill Level": skill,
                            }
                        )
                        limit = chess.engine.Limit(depth=depth, time=seconds)
                        result = await self.engine.analyse(
                            b, limit, multipv=n, root_moves=[root] if root else None
                        )
                        rows = []
                        for line in result:
                            if not line.get("pv") or "score" not in line:
                                continue
                            score = line["score"].white()
                            pv = line["pv"][:12]
                            rows.append(
                                dict(
                                    cp=score.score(mate_score=100000),
                                    mate=score.mate(),
                                    depth=line.get("depth", 0),
                                    pv=[m.uci() for m in pv],
                                    san=b.variation_san(pv),
                                )
                            )
                        if not rows:
                            raise chess.engine.EngineError("No variation returned")
                        if use_cache:
                            self.cache[key] = rows
                            if len(self.cache) > 2000:
                                self.cache.popitem(last=False)
                        return rows
                except asyncio.CancelledError:
                    self.close()
                    raise
                except (
                    chess.engine.EngineError,
                    TimeoutError,
                    ConnectionError,
                    OSError,
                ):
                    self.close()
                    if attempt:
                        raise


opponent = Worker()
analyst = Worker()


def style_bonus(b, m, style):
    p = b.piece_type_at(m.from_square)
    center = m.to_square in (27, 28, 35, 36)
    capture = b.is_capture(m)
    check = b.gives_check(m)
    castle = b.is_castling(m)
    c = b.copy()
    c.push(m)
    safe = not c.is_attacked_by(c.turn, m.to_square)
    return [
        0,
        38 * check + 14 * capture,
        35 * castle + 15 * safe - 5 * check,
        24 * check + 25 * capture,
        22 * center + 12 * (p in (2, 3)) + 10 * castle,
        42 * (p == 1 and not safe) + 8 * center,
        25 * (p == 6 and len(c.piece_map()) <= 12) + 20 * (capture and p != 1),
        random.uniform(-60, 60),
    ][style]


async def bot(q):
    b = position(q)
    if b.is_game_over():
        raise ValueError("Game over")
    i = q.level - 1
    depth = [3, 4, 5, 6, 7, 8, 10, 12, 15, 24][i]
    skill = [0, 1, 3, 5, 7, 10, 13, 16, 19, 20][i]
    n = [8, 8, 7, 6, 5, 5, 4, 3, 3, 1][i]
    rows = await opponent.run(
        b,
        q,
        depth=depth,
        n=n,
        skill=skill,
        play=True,
        seconds=min(
            q.seconds, [0.18, 0.21, 0.25, 0.3, 0.38, 0.48, 0.62, 0.9, 1.6, 8][i]
        ),
    )

    def weight(line):
        m = chess.Move.from_uci(line["pv"][0])
        val = line["cp"] * (1 if b.turn else -1)
        return val + style_bonus(b, m, q.style)

    # Sample weaker lines and occasional unscreened legal slips at novice strengths.
    if random.random() < [0.57, 0.41, 0.29, 0.18, 0.10, 0.045, 0.012, 0, 0, 0][i]:
        m = random.choice(list(b.legal_moves)).uci()
    else:
        weights = list(map(weight, rows))
        top = max(weights)
        t = [300, 225, 165, 110, 75, 48, 30, 16, 6, 1][i]
        m = random.choices(rows, [math.exp(max(-300, (w - top) / t)) for w in weights])[
            0
        ]["pv"][0]
    return {"move": m, "depth": rows[0]["depth"]}


def facts(b, m):
    name = chess.piece_name(b.piece_type_at(m.from_square))
    sq = chess.square_name(m.to_square)
    c = b.copy()
    c.push(m)
    targets = [
        chess.piece_name(c.piece_type_at(s)) + " on " + chess.square_name(s)
        for s in c.attacks(m.to_square)
        if c.color_at(s) == c.turn
    ]
    if c.is_checkmate():
        return "Checkmate", "This gives check and leaves the king no legal escape."
    if b.is_castling(m):
        return (
            "King safety",
            "Castling moves the king away from the center and activates a rook.",
        )
    if m.promotion:
        return "Promotion", "The pawn becomes a " + chess.piece_name(m.promotion) + "."
    if len(targets) > 1:
        return (
            "Double attack",
            "The "
            + name
            + " on "
            + sq
            + " attacks the "
            + " and the ".join(targets)
            + ".",
        )
    if c.is_check():
        return (
            "Check",
            "The opponent must answer the check before pursuing another plan.",
        )
    if b.is_capture(m):
        return "Capture", "The " + name + " takes a " + chess.piece_name(
            b.piece_type_at(m.to_square) or 1
        ) + " and lands on " + sq + "."
    if targets:
        return "Pressure", "The " + name + " attacks the " + targets[
            0
        ] + ". Check whether it is defended."
    centers = [
        chess.square_name(s) for s in c.attacks(m.to_square) if s in [27, 28, 35, 36]
    ]
    if centers:
        return (
            "Center control",
            "From " + sq + " the " + name + " controls " + " and ".join(centers) + ".",
        )
    return "Piece placement", "On " + sq + " the " + name + " covers " + str(
        len(c.attacks(m.to_square))
    ) + " squares. Compare the opponent’s forcing replies."


def overview(b):
    out = []
    for col in (b.turn, not b.turn):
        loose = []
        pinned = []
        control = []
        for s, p in b.piece_map().items():
            if p.color != col or p.piece_type == 6:
                continue
            if b.is_pinned(col, s):
                pinned.append(chess.square_name(s))
            if b.is_attacked_by(not col, s) and not b.is_attacked_by(col, s):
                loose.append(chess.square_name(s))
        for s in [27, 28, 35, 36]:
            if b.is_attacked_by(col, s):
                control.append(chess.square_name(s))
        out.append(
            ("White" if col else "Black")
            + " covers "
            + (", ".join(control) or "none")
            + " of the four central squares."
            + (
                " Attacked with no direct defender: " + ", ".join(loose) + "."
                if loose
                else ""
            )
            + (" Pinned to the king: " + ", ".join(pinned) + "." if pinned else "")
        )
    return " ".join(out)


async def analyse(q):
    b = position(q)
    if b.is_game_over():
        raise ValueError("This position has ended")
    played = b.parse_uci(q.move) if q.move else None
    if q.move and not played:
        raise ValueError("Null move")
    rows = await analyst.run(b, q, n=q.lines)
    first = rows[0]
    m = b.parse_uci(first["pv"][0])
    theme, why = facts(b, m)
    data = dict(
        lines=rows,
        best=b.san(m),
        theme=theme,
        why=why,
        overview=overview(b),
        table=table(b),
        hint="Look for a "
        + chess.piece_name(b.piece_type_at(m.from_square))
        + " move. "
        + (
            "Can you force a reply with check?"
            if b.gives_check(m)
            else "What changes if you move it from "
            + chess.square_name(m.from_square)
            + "?"
        ),
    )
    if played:
        actual = next((r for r in rows if r["pv"][0] == q.move), None)
        c = b.copy()
        c.push(played)
        if c.is_game_over():
            actual = dict(
                cp=(100000 if b.turn else -100000) if c.is_checkmate() else 0,
                mate=(1 if b.turn else -1) if c.is_checkmate() else None,
                depth=0,
                pv=[q.move],
                san=b.san(played),
            )
        if not actual:
            actual = (await analyst.run(b, q, root=played))[0]
        sign = 1 if b.turn else -1
        loss = max(0, (first["cp"] - actual["cp"]) * sign)
        label = (
            "Best"
            if q.move == first["pv"][0]
            else "Excellent"
            if loss <= 15
            else "Good"
            if loss <= 40
            else "Inaccuracy"
            if loss <= 90
            else "Mistake"
            if loss <= 200
            else "Blunder"
        )
        explanation = facts(b, played)[1]
        if loss > 40 and len(actual["pv"]) > 1:
            reply = c.parse_uci(actual["pv"][1])
            explanation += (
                " The reply " + c.san(reply) + " is a problem. " + facts(c, reply)[1]
            )
            if c.gives_check(reply) and c.is_capture(reply):
                data["theme"] = "Forcing moves"
            if (actual["mate"] or 0) * sign < 0 and not (first["mate"] or 0) * sign < 0:
                data["theme"] = "King safety"
        data.update(actual=actual, loss=loss, label=label, playedWhy=explanation)
    return data
