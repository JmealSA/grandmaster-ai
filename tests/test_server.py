import json
import subprocess

import chess
import pytest
from fastapi.testclient import TestClient

from server import main
from server.engine import opponent

START = chess.STARTING_FEN


@pytest.fixture(scope="module")
def client(tmp_path_factory):
    main.DB = tmp_path_factory.mktemp("gm") / "local.sqlite"
    with TestClient(main.app) as c:
        yield c


def post(c, path, fen=START, **options):
    r = c.post("/api/" + path, json=dict(fen=fen, **options))
    assert r.status_code == 200, r.text
    return r.json()


def test_storage_after_restart_and_conflict(tmp_path):
    code = "from server.main import read,write,Save; "
    import os

    env = dict(os.environ, GM_DB=str(tmp_path / "isolated.sqlite"))
    subprocess.run(
        [os.sys.executable, "-c", code + "write(Save(data={'games':[1]},rev=0))"],
        env=env,
        check=True,
    )
    subprocess.run(
        [
            os.sys.executable,
            "-c",
            code + "assert read()=={'rev':1,'data':{'games':[1]}}",
        ],
        env=env,
        check=True,
    )


def test_revision(client):
    for status in (200, 409):
        assert (
            client.post(
                "/api/profile", json={"rev": 0, "data": {"name": "test"}}
            ).status_code
            == status
        )
    assert client.post("/api/profile", json={"rev": 1, "data": {}}).status_code == 200
    assert client.get("/api/profile").json()["data"] == {}


def test_no_model(client):
    assert client.post(
        "/api/coach", json={"model": "not-installed", "question": "Why?", "options": []}
    ).json() == {"indices": []}
    assert client.get("/api/system").json()["ram"] > 0


@pytest.mark.parametrize("level", range(1, 11))
def test_level(client, level):
    r = post(client, "bot", style=level % 8, level=level, seconds=0.2)
    assert (
        chess.Move.from_uci(r["move"]) in chess.Board().legal_moves and r["depth"] > 0
    )


def test_endgame_complete(client):
    b = chess.Board("8/7k/8/4K3/8/8/R7/8 w - - 0 1")
    for i in range(22):
        if b.is_game_over():
            break
        r = post(client, "bot", b.fen(), level=10, seconds=0.22)
        b.push_uci(r["move"])
    assert b.is_checkmate()


def test_multiple_solutions(client):
    fen = "7k/5K2/6Q1/8/8/8/8/8 w - - 0 1"
    for move in ("g6g7", "g6h6"):
        r = post(client, "analysis", fen, move=move, lines=4)
        assert r["theme"] == "Checkmate" and r["loss"] == 0 and r["actual"]["mate"] == 1


def test_mistake_and_coaching(client):
    b = chess.Board()
    for san in ["f3", "e5"]:
        b.push_san(san)
    r = post(client, "analysis", b.fen(), move="g2g4")
    assert r["label"] == "Blunder" and r["actual"]["mate"] == -1
    assert r["best"] in [b.san(m) for m in b.legal_moves]
    assert r["hint"] and r["overview"] and r["why"]
    for l in r["lines"]:
        c = b.copy()
        for m in l["pv"]:
            c.push_uci(m)


def test_crash_restart(client):
    post(client, "bot", level=1)
    old = opponent.transport
    old.kill()
    post(client, "bot", level=1)
    assert old is not opponent.transport


def test_invalid_requests(client):
    for obj in [
        dict(fen="x"),
        dict(fen=START, move="h1h8"),
        dict(fen=START, history=["0000"]),
        dict(fen=START, threads=99),
    ]:
        assert client.post("/api/analysis", json=obj).status_code in (400, 422)
    assert (
        client.post(
            "/api/profile", headers={"Origin": "https://example.org"}, json={}
        ).status_code
        == 403
    )


def test_positions():
    script = """import {strategy,endings} from './src/lessons.ts';import {cards} from './src/core.ts';
    console.log(JSON.stringify([...strategy,...endings,...cards]))"""
    data = json.loads(
        subprocess.check_output(["node", "--input-type=module", "-e", script])
    )
    for x in data:
        b = chess.Board(x["fen"])
        assert b.is_valid() and not b.is_game_over(), x["name"]
        if "move" in x:
            assert b.parse_san(x["move"]) in b.legal_moves
