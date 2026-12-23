"""Collect the runtime package notices after npm ci and pip install."""

import importlib.metadata as meta
import json
from pathlib import Path

root = Path(__file__).resolve().parents[1]
docs = root / "docs"
with (docs / "THIRD_PARTY.txt").open("w", encoding="utf8") as out:
    for name, info in json.loads((root / "package-lock.json").read_text())[
        "packages"
    ].items():
        if not name or info.get("dev"):
            continue
        path = root / name
        print(
            f"\n----- {name} {info.get('version')} · {info.get('license')} -----\n",
            file=out,
        )
        for f in sorted(path.iterdir()) if path.is_dir() else []:
            if (
                f.name.lower().startswith(("license", "copying", "authors", "notice"))
                and f.is_file()
            ):
                print(f.read_text(errors="replace"), file=out)
    for pkg in [
        "fastapi",
        "chess",
        "python-chess",
        "uvicorn",
        "starlette",
        "httpx",
        "httpcore",
        "psutil",
        "pydantic",
        "pydantic-core",
        "annotated-types",
        "h11",
        "anyio",
        "typing-extensions",
        "click",
        "certifi",
        "idna",
    ]:
        dist = meta.distribution(pkg)
        print(f"\n----- {pkg} {dist.version} -----\n", file=out)
        for f in dist.files or []:
            if (
                f.name.lower().startswith(("license", "copying", "notice"))
                and f.locate().is_file()
            ):
                print(f.read_text(), file=out)
