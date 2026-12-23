import os
import subprocess
import sys
import tempfile
import time
import urllib.request
from pathlib import Path

root = Path(__file__).resolve().parents[1]
os.chdir(root)
python = root / ".venv" / ("Scripts/python.exe" if os.name == "nt" else "bin/python")
with tempfile.TemporaryDirectory() as d:
    env = {
        **os.environ,
        "GM_DB": str(Path(d) / "test.sqlite"),
        "TEST_URL": "http://127.0.0.1:3152",
    }
    with open(Path(d) / "app.log", "w+") as log:
        server = subprocess.Popen(
            [str(python), "-m", "uvicorn", "server.main:app", "--port", "3152"],
            env=env,
            stdout=log,
            stderr=log,
        )
        try:
            for attempt in range(60):
                time.sleep(0.2)
                assert server.poll() is None, "Test server failed to bind"
                try:
                    urllib.request.urlopen(env["TEST_URL"] + "/api/profile").read()
                    break
                except OSError:
                    pass
            subprocess.run([sys.executable, "tests/browser.py"], check=True, env=env)
            log.seek(0)
            assert "ERROR:" not in log.read()
        finally:
            server.terminate()
            server.wait(10)
