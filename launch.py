"""Launch a local-only production server and open the browser once it responds."""

import os
import socket
import threading
import time
import urllib.request
import webbrowser
from pathlib import Path

import uvicorn

if __name__ == "__main__":
    os.chdir(Path(__file__).resolve().parent)
    port = int(os.getenv("GM_PORT", 3000))
    url = f"http://127.0.0.1:{port}/"
    with socket.socket() as sock:
        try:
            sock.bind(("127.0.0.1", port))
        except OSError:
            raise SystemExit(
                f"Port {port} is busy. Close the other instance or set GM_PORT."
            )

    def open_local():
        for _ in range(40):
            try:
                with urllib.request.build_opener(urllib.request.ProxyHandler({})).open(
                    url, timeout=1
                ) as req:
                    if req.status == 200:
                        webbrowser.open(url)
                return
            except OSError:
                time.sleep(0.25)

    threading.Thread(target=open_local, daemon=True).start()
    print(f"Grandmaster AI - {url} - Press Ctrl+C to stop.")
    # asyncio.run uses ProactorEventLoop on Windows, required for UCI subprocesses.
    import asyncio

    from server.main import app

    asyncio.run(
        uvicorn.Server(uvicorn.Config(app, host="127.0.0.1", port=port)).serve()
    )
