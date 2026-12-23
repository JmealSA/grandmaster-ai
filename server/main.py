import asyncio
import contextlib
import json
import os
import sqlite3
from pathlib import Path
from urllib.parse import urlparse

import httpx
import psutil
from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

from .engine import ROOT, Query, analyse, analyst, bot, command, opponent, position

DB = Path(os.getenv("GM_DB", ROOT / "grandmaster.sqlite"))


def connect():
    con = sqlite3.connect(DB)
    con.execute("PRAGMA secure_delete=ON")
    con.execute(
        "CREATE TABLE IF NOT EXISTS profile (id INTEGER PRIMARY KEY, revision INTEGER NOT NULL, data TEXT NOT NULL)"
    )
    con.execute("INSERT OR IGNORE INTO profile VALUES(1,0,'{}')")
    con.commit()
    return con


@contextlib.asynccontextmanager
async def lifespan(app):
    connect().close()
    yield
    for worker in (opponent, analyst):
        worker.close()


app = FastAPI(lifespan=lifespan, docs_url=None, redoc_url=None)


@app.middleware("http")
async def same_site(req: Request, call_next):
    origin = req.headers.get("origin")
    local = {"localhost", "127.0.0.1", "::1"}
    host = req.url.hostname or ""
    if (
        host not in local
        and host != "testserver"
        and host != os.getenv("CODEX_PREVIEW_HOST")
        and not host.replace(".", "").isdigit()
    ):
        return JSONResponse({"detail": "Unknown host"}, 403)
    if (
        origin
        and urlparse(origin).hostname != host
        and not (host in local and urlparse(origin).hostname in local)
    ):
        return JSONResponse({"detail": "Cross-site access blocked"}, 403)
    if req.method == "POST" and not req.headers.get("content-type", "").startswith(
        "application/json"
    ):
        return JSONResponse({"detail": "Use JSON"}, 415)
    return await call_next(req)


@app.get("/api/profile")
def read():
    with contextlib.closing(connect()) as db:
        rev, data = db.execute(
            "SELECT revision,data FROM profile WHERE id=1"
        ).fetchone()
        return dict(rev=rev, data=json.loads(data))


class Save(BaseModel):
    rev: int
    data: dict


@app.post("/api/profile")
def write(s: Save):
    with contextlib.closing(connect()) as db, db:
        if not db.execute(
            "UPDATE profile SET revision=revision+1,data=? WHERE id=1 AND revision=?",
            (json.dumps(s.data), s.rev),
        ).rowcount:
            raise HTTPException(
                409, "Another window saved changes. Export a backup before reloading."
            )
    if not s.data:
        analyst.cache.clear()
    return {"rev": s.rev + 1}


async def models():
    try:
        async with httpx.AsyncClient(trust_env=False, timeout=1) as client:
            r = await client.get("http://127.0.0.1:11434/api/tags")
            return [
                m["name"]
                for m in r.json()["models"]
                if m["name"].startswith(("qwen", "llama")) and "cloud" not in m["name"]
            ]
    except Exception:
        return []


@app.get("/api/system")
async def system():
    ram = psutil.virtual_memory().total
    limit = Path("/sys/fs/cgroup/memory.max")
    if limit.is_file() and limit.read_text().strip().isdigit():
        ram = min(ram, int(limit.read_text()))
    gb = round(ram / 2**30)
    return dict(
        ram=gb,
        model="qwen2.5:7b"
        if gb >= 16
        else "qwen2.5:1.5b"
        if gb >= 6
        else "qwen2.5:0.5b",
        models=await models(),
        engine="Stockfish 17.1 WASM" if command()[0] == "node" else "Native Stockfish",
        syzygy=bool(os.getenv("SYZYGY_PATH")),
    )


class Ask(BaseModel):
    model: str
    question: str = Field(max_length=500)
    options: list[str] = Field(max_length=10)


@app.post("/api/coach")
async def coach(a: Ask):
    # The model may select verified observations, never invent moves or scores.
    if a.model not in await models():
        return {"indices": []}
    try:
        async with httpx.AsyncClient(trust_env=False, timeout=25) as client:
            r = await client.post(
                "http://127.0.0.1:11434/api/generate",
                json=dict(
                    model=a.model,
                    stream=False,
                    format="json",
                    options={"temperature": 0, "num_predict": 65},
                    prompt='Choose the 1-3 most relevant chess facts to answer this question. Return JSON {"indices":[0,1]} using zero-based indices. Question: '
                    + a.question
                    + " Facts: "
                    + json.dumps(dict(enumerate(a.options))),
                ),
            )
            indices = json.loads(r.json()["response"])["indices"]
            return {
                "indices": [
                    i for i in indices if type(i) == int and 0 <= i < len(a.options)
                ][:3]
            }
    except Exception:
        return {"indices": []}


@app.post("/api/{action}")
async def run(action: str, q: Query, request: Request):
    if action == "validate":
        try:
            return {"fen": position(q).fen()}
        except ValueError as e:
            raise HTTPException(400, str(e))
    if action not in ("analysis", "bot"):
        raise HTTPException(404)
    task = asyncio.create_task((analyse if action == "analysis" else bot)(q))
    try:
        while not task.done():
            await asyncio.wait([task], timeout=0.15)
            if await request.is_disconnected():
                task.cancel()
                return
        return await task
    except ValueError as e:
        raise HTTPException(400, str(e))
    except Exception as e:
        raise HTTPException(
            503, "Stockfish unavailable. Check Node or STOCKFISH_PATH. " + str(e)[:160]
        )
    finally:
        if not task.done():
            task.cancel()


if (ROOT / "dist").exists():
    app.mount("/", StaticFiles(directory=ROOT / "dist", html=True))
