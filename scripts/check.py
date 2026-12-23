import asyncio
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import chess

from server.engine import Query, analyse, analyst
from server.main import connect


async def check():
    connect().close()
    try:
        r = await analyse(Query(fen=chess.STARTING_FEN, depth=6))
        print("Local engine ready:", analyst.engine.id["name"], r["best"])
    finally:
        analyst.close()
        await asyncio.sleep(0.2)


if __name__ == "__main__":
    asyncio.run(check())
